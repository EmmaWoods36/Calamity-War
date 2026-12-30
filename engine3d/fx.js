// Calamity War — VFX: pooled particles, blood, shockwaves, impact lights, trails, auras, projectiles, beams.
import * as THREE from 'three';
// v1.28.17 flash: brighter at the rim than the middle, so a fighter inside the burst stays readable
const _white = new THREE.Color('#ffffff'), _v2 = new THREE.Vector3();
const FLASH_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FLASH_FS = `uniform vec3 color; uniform float opacity; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.3); gl_FragColor = vec4(color, opacity * (.22 + .78 * f)); }`;

// v1.28.19 beam tube: brightest along the line of sight through the middle, fading to nothing at the silhouette. The old
// solid core read as a flat white bar with hard edges once the bloom was capped ("it looks weird in the after").
const BEAM_FS = `uniform vec3 color; uniform float opacity; uniform float power; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), power); gl_FragColor = vec4(color * f * opacity, 1.0); }`;
const _v = new THREE.Vector3();

// ---------------------------------------------------------------------------
// GPU point particles (one draw call per system)
// ---------------------------------------------------------------------------
class Particles {
  constructor(scene, cap, additive) {
    this.cap = cap; this.n = 0; this.density = 1;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.s0 = new Float32Array(cap);
    this.kind = new Uint8Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.kindF = new Float32Array(cap); g.setAttribute('pkind', new THREE.BufferAttribute(this.kindF, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute float psize; attribute float palpha; attribute float pkind; attribute vec3 color; varying vec3 vC; varying float vA; varying float vK; uniform float scale;
        void main(){ vC=color; vA=palpha; vK=pkind; vec4 mv = modelViewMatrix*vec4(position,1.0); vA *= smoothstep(.25, 1.1, -mv.z); gl_PointSize = psize*scale/-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: additive
        ? `varying vec3 vC; varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); if(r>.5) discard; float f = smoothstep(.5,0.,r); gl_FragColor=vec4(vC*(f*f*1.6+f*.4), vA*f); }`
        : `varying vec3 vC; varying float vA; varying float vK; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); if(r>.5) discard;
          if (vK > 1.5) { // dust / smoke: a soft, ragged puff (v0.92 - no more solid discs)
            float a2 = atan(d.y, d.x); float edge = .5 - .1 * (.5 + .5 * sin(a2 * 5. + vC.r * 40.)) * (.5 + .5 * sin(a2 * 3. - vC.g * 30.));
            float f = smoothstep(edge, 0., r); f = f * f; gl_FragColor = vec4(vC * (.8 + .3 * (1. - r * 2.)), vA * f * .42); return; }
          float f = smoothstep(.5,.32,r); gl_FragColor=vec4(vC*(.75+.25*(1.-r*2.)), vA*f); }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false
    });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 20 : 10;
    scene.add(this.points);
    this.onLand = null;
  }
  spawn(p, v, color, size, life, grav = 0, drag = 0, kind = 0) {
    if (this.density < 1 && Math.random() > this.density) return;   // graphics preset (perf.js fxFor)
    let i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap);
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.col.set([color.r, color.g, color.b], i * 3);
    this.size[i] = size; this.s0[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.drag[i] = drag; this.alpha[i] = 1; this.kind[i] = kind; this.kindF[i] = kind;
  }
  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this._kill(i, --n); i--; continue; }
      const k = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k] *= d; this.vel[k + 2] *= d; this.vel[k + 1] = this.vel[k + 1] * d - this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < .01 && this.grav[i] > 0) {
        if (this.kind[i] === 1 && this.onLand) this.onLand(this.pos[k], this.pos[k + 2], this.s0[i], this.vel[k], this.vel[k + 2]);
        if (this.kind[i] === 1) { this.life[i] = 0; continue; }
        this.pos[k + 1] = .01; this.vel[k + 1] *= -.3; this.vel[k] *= .6; this.vel[k + 2] *= .6;
      }
      const t = this.life[i] / this.max[i];
      this.alpha[i] = this.kind[i] === 2 ? Math.min(1, (1 - t) * 6) * Math.min(1, t * 1.6) : Math.min(1, t * 2.2);
      if (this.kind[i] === 2) this.size[i] = this.s0[i] * (2.4 - t * 1.6); // dust / smoke billows out
      else if (this.kind[i] !== 1) this.size[i] = this.s0[i] * (.35 + t * .65);
    }
    this.n = n;
    this.geo.setDrawRange(0, n);
    for (const a of ['position', 'color', 'psize', 'palpha', 'pkind']) this.geo.attributes[a].needsUpdate = true;
  }
  _kill(i, last) {
    if (i !== last) {
      this.pos.copyWithin(i * 3, last * 3, last * 3 + 3); this.vel.copyWithin(i * 3, last * 3, last * 3 + 3); this.col.copyWithin(i * 3, last * 3, last * 3 + 3);
      for (const a of [this.size, this.alpha, this.life, this.max, this.grav, this.drag, this.s0, this.kind, this.kindF]) a[i] = a[last];
    }
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------------------
// Fresnel aura shell shader (DBZ power-up glow)
// ---------------------------------------------------------------------------
// v0.85: shockwaves are layered, organic energy instead of a flat geometric ring:
// a noisy, breaking-up front with wisps, a soft inner glow, and a hot core that burns out first.
const SHOCK_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHOCK_FS = `
uniform vec3 color; uniform float k; uniform float seed; uniform float thick; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed * 17.0) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .55; for (int i = 0; i < 4; i++) { v += a * n(p); p *= 2.07; a *= .5; } return v; }
void main(){
  vec2 q = vUv * 2. - 1.; float r = length(q); if (r > 1.) discard;
  float ang = atan(q.y, q.x);
  float N = fbm(vec2(ang * 2.2 + seed, r * 3. - k * 2.5));
  float W = fbm(vec2(ang * 7.0 - seed, k * 4.0));
  float r0 = mix(.25, .92, sqrt(k));
  float w = (.07 + thick * .08) * (.55 + N);
  float front = exp(-pow((r - r0 + (N - .5) * .09) / w, 2.));
  float wisps = smoothstep(.55, .95, W) * smoothstep(r0 + .02, r0 - .3, r) * smoothstep(0., .4, r);
  float inner = (1. - smoothstep(0., r0, r)) * .35 * (1. - k);
  float core = exp(-r * r * 30.) * (1. - smoothstep(0., .35, k)) * .9;
  float a = (front * (.55 + .9 * N) + wisps * .5 + inner + core) * pow(1. - k, 1.25);
  vec3 c = mix(color, vec3(1.), clamp(front * .55 + core, 0., 1.));
  gl_FragColor = vec4(c * 1.35 * a, a);
}`;
function auraMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, time: { value: 0 }, power: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY; uniform float time;
      void main(){ vec3 p = position; float w = sin(p.y*9.0 - time*14.0 + atan(p.x,p.z)*5.0)*0.04; p += normal*(w + max(0.0,p.y)*0.06*sin(time*20.0+p.x*12.0));
        vec4 mv = modelViewMatrix*vec4(p,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying float vY; uniform vec3 color; uniform float power; uniform float time;
      void main(){ float f = pow(1.0 - abs(dot(vN,vV)), 2.2); float flick = .75 + .25*sin(time*30.0 + vY*20.0); float a = f*power*flick*smoothstep(-1.0,-.3,vY)*smoothstep(1.0,.35,vY)*.8;
        gl_FragColor = vec4(color*(1.0+f*1.6), a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
  });
}

// ---------------------------------------------------------------------------
// FX manager
// ---------------------------------------------------------------------------
// Vertical streak texture for energy pillars (alpha fades to the top, scrolls upward)
let streakTex = null;
function streakTexture() {
  if (streakTex) return streakTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 256, 0, 0); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.6, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-out'; // thin out random columns (only inside each column)
  for (let x = 0; x < 64; x += 2) { g.fillStyle = `rgba(0,0,0,${Math.random() * .7})`; g.fillRect(x, 0, 2, 256); }
  streakTex = new THREE.CanvasTexture(c); streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping;
  return streakTex;
}

function splatTexture(i) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  let seed = i * 9301 + 49297; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dir = i >= 4, cx = dir ? S * .4 : S / 2, cy = S / 2;
  const blob = (x, y, R, a = 1) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); const n = 18; for (let k = 0; k <= n; k++) { const t = k / n * 6.28, rr = R * (.78 + r() * .34); g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); } g.fill(); };
  blob(cx, cy, S * (dir ? .2 : .26));
  if (dir) { for (let k = 0; k < 5; k++) blob(cx + S * (.14 + k * .08), cy + (r() - .5) * S * .06, S * (.1 - k * .014));   // splash tail
    g.strokeStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 4; k++) { g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + S * (.3 + r() * .2), cy + (r() - .5) * S * .3); g.stroke(); } }
  for (let k = 0; k < 14; k++) { const a = r() * 6.28, d = S * (.24 + r() * .22) * (dir && Math.cos(a) > 0 ? 1.25 : 1); blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + r() * 4, .95); }   // satellite drops
  // darker rim where the blood pools, lighter middle (alpha encodes thickness; the material colours it)
  const im = g.getImageData(0, 0, S, S), D = im.data;
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const j = (y * S + x) * 4; if (!D[j + 3]) continue; const edge = D[j + 3 - 4] === 0 || D[j + 3 + 4] === 0 || D[j + 3 - S * 4] === 0 || D[j + 3 + S * 4] === 0; const v = edge ? 150 : 230 + r() * 25; D[j] = D[j + 1] = D[j + 2] = v; D[j + 3] = edge ? 255 : 225; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// v1.29.0 a thin bright edge with a clear middle, and an explosion front: torn, burning away from the inside as it spreads
const RIM_FS = `uniform vec3 color; uniform float opacity; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(color, opacity * (.05 + .95 * pow(f, 2.8))); }`;
const BLAST_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const BLAST_FS = `uniform vec3 color; uniform float opacity; uniform float k; uniform float seed; varying vec3 vN; varying vec3 vV; varying vec3 vP;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); vec3 q = vP * 3.2 + seed; float c = n(q + vec3(0., -k * 2., 0.)) * .6 + n(q * 2.3) * .3 + n(q * 4.7) * .1;
  float tear = smoothstep(k * .95 - .12, k * .95 + .16, c); float hot = smoothstep(.55, .9, c) * (1. - k);
  gl_FragColor = vec4(mix(color, vec3(1.35), hot * .7), opacity * tear * (.16 + .84 * pow(f, 1.6) + hot * .35)); }`;
// Vasta's flames: core colour, stretch, glow, particles a frame, how far the tail trails, puff size and life
const VFLAME = {
  vflame: { core: '#e6c4ff', long: 1, op: .6, n: 8, tail: .35, puff: .95, life: .32, pal: ['#a63cff', '#6a1ae0', '#d58aff'] },
  comet: { core: '#f4e6ff', hot: 2, long: 3.2, op: .6, n: 14, tail: 1.8, puff: .9, life: .26, pal: ['#e8ccff', '#b45aff', '#7a2aff'] },
  phantom: { core: '', long: 1, op: .22, n: 8, tail: .3, puff: .85, life: .42, pal: ['#6a1ae0', '#8a3aff', '#4a12a0'] },
  emberDark: { core: '', long: 1.4, op: .3, n: 1, tail: .2, puff: .6, life: .2, pal: ['#5a18b0'] },
  melt: { core: '#ffffff', hot: 2.2, long: 1.15, op: .8, rim: 1, n: 14, tail: .7, puff: .75, life: .3, pal: ['#ffffff', '#e0b0ff', '#a63cff'] }
};
const WARM_KINDS = ['kani', 'explosive', 'breath', 'debris', 'voidCalamity', 'lightJudgment', 'blackSun', 'fire', 'vflame', 'shadow', 'glass', 'shock', 'wind', 'cross', 'spike', 'bullet'];   // one of every look projectile() can draw
export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = new Particles(scene, 4000, true);
    this.norm = new Particles(scene, 2500, false);
    this.blood = true;
    this.decals = [];
    this.arcs = []; this.rings = []; this.flashes = []; this.lights = []; this.trails = new Map(); this.auras = new Map(); this.projMeshes = new Map(); this.beams = new Map();
    this.time = 0;
    this.norm.onLand = (x, z, s, vx, vz) => { if (Math.random() < .28) this.splat(x, z, s, vx, vz); };   // a few drops mark the ground, not every one
    // decal resources
    // v0.94 blood stains: 8 painted splatter shapes (round pools, directional splashes with satellite drops), glossy
    // when fresh, drying darker and matte; thinner on wet floors
    this.decalGeo = new THREE.PlaneGeometry(2, 2);
    this.splatTex = Array.from({ length: 8 }, (_, i) => splatTexture(i));
    const mk = (t, fresh) => new THREE.MeshStandardMaterial({ map: t, color: fresh ? '#8a0a10' : '#3a0a08', roughness: fresh ? .22 : .85, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, alphaTest: .02 });
    this.decalFresh = this.splatTex.map(t => mk(t, true)); this.decalDry = this.splatTex.map(t => mk(t, false));
    this.wetFloor = false;
    this.ringGeo = new THREE.PlaneGeometry(2, 2);
    this.flashGeo = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#fff', 0, 9, 1.6); scene.add(l); this.lights.push({ l, t: 0 }); }
    // v1.27.16 (Aaron: lag) - projectiles and beams used to ADD a light to the scene and remove it afterwards. Every change
    // in the number of lights makes three.js recompile every lit material in the fight (fighters, stage, props): a freeze of
    // a fraction of a second to seconds on each fireball / beam / transformation. They now borrow from a fixed pool that is
    // always in the scene (intensity 0 when free), so the light count never changes during a match.
    this.follow = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#fff', 0, 6, 1.5); scene.add(l); this.follow.push({ l, owner: null, at: 0 }); }
  }
  // v1.29.0 graphics preset: particle density and how many pooled lights are on. three.js lights every pixel of every lit surface
  // by every visible light, so this is the biggest saving on an old graphics chip. Set at the start of a fight or on a tier change.
  setQuality(q) {
    this.add.density = this.norm.density = q.density;
    // v1.30.3 'dark': the lamps still keep their places, but none of them is worked out on every pixel
    this.lights.forEach((s, i) => { s.on = i < q.flash; s.l.visible = s.on && !q.dark; }); this.follow.forEach((s, i) => { s.on = i < q.follow; s.l.visible = s.on && !q.dark; });
  }
  grabLight(owner, color, intensity, distance, decay) {
    const pool = this.follow.filter(x => x.on !== false);
    let s = pool.find(x => x.owner === owner) || pool.find(x => !x.owner) || pool.reduce((a, b) => (a.at < b.at ? a : b));
    s.owner = owner; s.at = performance.now(); s.l.color.set(color); s.l.intensity = intensity; s.l.distance = distance; s.l.decay = decay; return s;
  }
  dropLight(owner) { const s = this.follow.find(x => x.owner === owner); if (s) { s.owner = null; s.l.intensity = 0; } }
  color(c) { return c instanceof THREE.Color ? c : new THREE.Color(c); }
  light(pos, color, intensity = 30, dur = .18) {
    const slot = this.lights.filter(s => s.on !== false).reduce((a, b) => (a.t < b.t ? a : b));
    slot.l.position.copy(pos); slot.l.color.set(color); slot.l.intensity = intensity; slot.max = intensity; slot.t = dur; slot.dur = dur;
  }
  ring(pos, color, size = 1.6, dur = .3, normal = null, thick = false) {
    const mat = new THREE.ShaderMaterial({ uniforms: { color: { value: this.color(color).clone() }, k: { value: 0 }, seed: { value: Math.random() * 50 }, thick: { value: thick ? 1 : 0 } },
      vertexShader: SHOCK_VS, fragmentShader: SHOCK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const m = new THREE.Mesh(this.ringGeo, mat);
    m.position.copy(pos); if (normal) m.lookAt(_v.copy(pos).add(normal)); else m.userData.billboard = true;
    m.rotation.z += Math.random() * 6.28;
    this.scene.add(m); this.rings.push({ m, t: 0, dur: dur * 1.35, size: Math.min(size, 2.6) * .55 });
  }
  // v1.28.17 VFX refinement ("cap the combined brightness ... make sure the fighters remain visible"): a flash is a bright
  // rim with a see-through middle instead of a solid white ball, its size is capped, and every new flash, beam glow and
  // energy pillar is scaled by a shared glare budget (glareScale) so stacked effects can't white the screen out.
  flash(pos, color, size = .5, dur = .12) {
    size = Math.min(size, 1.05);
    const op = .85 * (this.glareScale ?? 1);
    const m = new THREE.Mesh(this.flashGeo, new THREE.ShaderMaterial({ uniforms: { color: { value: this.color(color).clone().multiplyScalar(1.7) }, opacity: { value: op } },
      vertexShader: FLASH_VS, fragmentShader: FLASH_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.position.copy(pos); m.scale.setScalar(size * .3); this.scene.add(m); this.flashes.push({ m, t: 0, dur, size, op });
  }
  // v1.54 a blade's crescent: swept from high behind the shoulder down to the floor in front, then it thins out and goes
  crescent(x, y, z, yaw, R, color, dur = .42) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw - Math.PI / 2;
    for (const [r0, r1, c, o] of [[.62, 1, color, .8], [.9, 1.02, '#fff4d8', .95]]) {
      const n = 48, q = new THREE.RingGeometry(R * r0, R * r1, n, 1, -.62, 2.75), P = q.attributes.position, C = new Float32Array(P.count * 3), col = this.color(c);
      for (let i = 0; i < P.count; i++) { const inner = i <= n, u = (i % (n + 1)) / n, k = (inner ? 0 : 1) * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** .5; C[i * 3] = col.r * k; C[i * 3 + 1] = col.g * k; C[i * 3 + 2] = col.b * k; }
      q.setAttribute('color', new THREE.BufferAttribute(C, 3));
      const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.userData.o = o; m.renderOrder = 5; m.frustumCulled = false; g.add(m);
    }
    g.children.forEach(m => { m.rotation.x = .16; }); this.scene.add(g); this.arcs.push({ g, t: 0, dur });
  }
  // A hit: sparks + mana + optional blood + ring + light.
  hit(pos, dir, color, power = 1, blocked = false, blood = true) {
    const c = this.color(color);
    const white = new THREE.Color(blocked ? '#9fd4ff' : '#fff6e0');
    const n = Math.round((blocked ? 14 : 26) * power);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - .5, Math.random() - .3, Math.random() - .5).normalize().multiplyScalar(4 + Math.random() * 9 * power);
      v.addScaledVector(dir, 3 * power);
      this.add.spawn(pos, v, i % 3 ? white : c, .06 + Math.random() * .08, .18 + Math.random() * .22, 6, 4);
    }
    // mana / ki burst in attacker colour (swirling, slower, bigger)
    for (let i = 0; i < Math.round(18 * power); i++) {
      const v = new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(1.5 + Math.random() * 3.5);
      this.add.spawn(_v.copy(pos).add(new THREE.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .3, (Math.random() - .5) * .3)), v, c, .12 + Math.random() * .16, .35 + Math.random() * .4, -1.5, 2.5);
    }
    this.flash(pos, blocked ? '#7ac4ff' : c, .22 * power + .12, .08 + .04 * power);
    this.ring(pos, blocked ? '#8ccfff' : c, .45 + power * .55, .2 + power * .06);
    if (power > 1.3) this.ring(pos, '#ffffff', .35 + power * .4, .14);
    this.light(pos, blocked ? '#7ac4ff' : c, 10 + 14 * power, .12 + .05 * power);
    if (!blocked && blood && this.blood) this.bleed(pos, dir, power);
  }
  // ---- v0.92 readable impacts: what hit, and how it landed, is visible at a glance under the fight camera
  // blade: a cut line + metal sparks along it; fist: a radial burst + compression ring; guard: shield flash and sparks
  // thrown back at the attacker (never blood); heavy: ground shockwave, debris, big light. Blood only backs up a solid hit.
  impact(pos, dir, color, o = {}) {   // v1.39 lights turned down to a third: they stay lit through the hit freeze and washed the strike itself out to white
    const P = o.power || 1, c = this.color(color);
    if (o.blocked) return this.guard(pos, dir, c, P, o.blade);
    const yaw = Math.atan2(dir.x, dir.z);
    const side = _v.set(Math.cos(yaw), 0, -Math.sin(yaw)).clone();   // across the body, perpendicular to the blow
    if (o.blade) {
      const tilt = (Math.random() - .5) * 1.5;
      this.slashArc(pos, yaw + Math.PI / 2, c, .6 + .28 * P, tilt, .14, .7);
      this.slashArc(pos, yaw + Math.PI / 2, '#ffffff', .48 + .22 * P, tilt, .07, .6);
      const hot = new THREE.Color('#fff2c8'), warm = new THREE.Color('#ffb04a');
      for (let i = 0; i < 12 + 10 * P; i++) {   // metal sparks along the cut
        const sg = Math.random() < .5 ? -1 : 1, v = side.clone().multiplyScalar(sg * (5 + Math.random() * 8)).add(new THREE.Vector3((Math.random() - .5) * 3, Math.random() * 4, (Math.random() - .5) * 3)).addScaledVector(dir, 2);
        this.add.spawn(pos, v, i % 3 ? hot : warm, .035 + Math.random() * .03, .16 + Math.random() * .2, 14, 1.5);
      }
      this.flash(pos, new THREE.Color(.5, .5, .5), .12 + .05 * P, .05);
      this.light(pos, '#fff0d8', 1.6 + 1.4 * P, .07);
      if (o.blood && this.blood) this.bleed(pos, side.clone().multiplyScalar(Math.random() < .5 ? -1 : 1).addScaledVector(dir, .6).normalize(), P * .7);
    } else {
      const white = new THREE.Color('#fff6e0');
      // impact star: very fast, very short streaks in the plane facing the blow
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < 12 + 8 * P; i++) { const a = Math.random() * 6.28; const v = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).multiplyScalar(9 + Math.random() * 8 * P).addScaledVector(dir, 3); this.add.spawn(pos, v, i % 4 ? white : c, .05 + Math.random() * .04, .07 + Math.random() * .07, 0, 6); }
      this.ring(pos, new THREE.Color(.4, .4, .4), .4 + .32 * P, .1);
      this.ring(pos, c.clone().multiplyScalar(.5), .55 + .45 * P, .16);
      this.flash(pos, c.clone().multiplyScalar(.6), .16 + .06 * P, .05);
      for (let i = 0; i < Math.round(8 * P); i++) { const v = new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(1.5 + Math.random() * 3); this.add.spawn(pos, v, c, .1 + Math.random() * .12, .3 + Math.random() * .3, -1.5, 2.5); }
      this.light(pos, c, 3.5 + 3 * P, .1);
      if (o.blood && this.blood && P >= 1.25) this.bleed(pos, dir, P * .55);
    }
    if (o.heavy) {   // heavy damage: the floor answers too
      const ground = new THREE.Vector3(pos.x, .05, pos.z);
      this.ring(ground, c.clone().multiplyScalar(.45), 1.4 + P * .5, .26, new THREE.Vector3(0, 1, 0), true);   // flat ground ring only (the upright 'pulse' read as a dome over everything)
      
      const rockC = new THREE.Color('#6a5a4a');
      for (let i = 0; i < 10 * P; i++) { const a = Math.random() * 6.28; this.norm.spawn(ground, new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 3), 2 + Math.random() * 4, Math.sin(a) * (1 + Math.random() * 3)), rockC, .05 + Math.random() * .06, .9, 14, .3); }
      this.dust(ground, .8 * P);
      this.light(pos, '#fff4e0', 4 + 2.5 * P, .1);
    }
  }
  guard(pos, dir, c, P = 1, blade = false) {
    if (!this._hexGeo) { this._hexGeo = new THREE.RingGeometry(.62, 1, 6, 1); this._hexFill = new THREE.CircleGeometry(.62, 6); }
    const m = new THREE.Mesh(this._hexGeo, this.glowMat('#7ac8ff', .85, 2.2));
    const fill = new THREE.Mesh(this._hexFill, this.glowMat('#4a9aff', .25, 1.6)); m.add(fill);
    m.position.copy(pos).addScaledVector(dir, -.12); m.lookAt(_v.copy(m.position).sub(dir)); m.rotation.z += Math.PI / 6;
    m.userData.billboard = true; m.scale.setScalar(.24 + .08 * P); this.scene.add(m); (this._shields || (this._shields = [])).push({ m, t: 0, dur: .18, size: .24 + .08 * P });
    const k1 = new THREE.Color(blade ? '#ffd27a' : '#bfe4ff'), k2 = new THREE.Color(blade ? '#ffffff' : '#7ac4ff');
    for (let i = 0; i < (blade ? 16 : 9) * P; i++) {   // deflected back toward the attacker
      const v = dir.clone().multiplyScalar(-(3 + Math.random() * 5)).add(new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 3.5, (Math.random() - .5) * 5));
      this.add.spawn(pos, v, i % 2 ? k1 : k2, .03 + Math.random() * .03, .14 + Math.random() * .16, blade ? 12 : 4, 2);
    }
    this.light(pos, '#7ac4ff', 8 + 6 * P, .1);
  }
  whiff(pos, dir, color, blade = false, heavy = false) {
    const yaw = Math.atan2(dir.x, dir.z);
    if (blade) this.slashArc(pos, yaw + Math.PI / 2, color, heavy ? .8 : .6, (Math.random() - .5) * 1.2, .16, .32);
    else { this.ring(pos, '#dfe8ff', heavy ? .5 : .32, .14); const w = new THREE.Color('#dfe8ff'); for (let i = 0; i < 5; i++) this.add.spawn(pos, dir.clone().multiplyScalar(6 + Math.random() * 4).add(new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5))), w, .025, .1, 0, 8); }
  }
  bleed(pos, dir, power = 1) {
    const deep = new THREE.Color('#8a0008'), bright = new THREE.Color('#c0101a');
    const n = Math.round(10 + 22 * power);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - .5) * 1.2, Math.random() * 1.1 + .2, (Math.random() - .5) * 1.2).addScaledVector(dir, 1.4 + Math.random() * 2.5).multiplyScalar(1.6 + Math.random() * 2.4 * power);
      this.norm.spawn(pos, v, i % 2 ? deep : bright, .035 + Math.random() * .05 * power, 1.4, 14, .4, 1);
    }
  }
  splat(x, z, s, vx = 0, vz = 0) {
    if (this.decals.length > 140) { const d = this.decals.shift(); this.scene.remove(d.m); }
    const sp = Math.hypot(vx, vz), dirn = sp > 1.2;   // fast drops leave stretched splashes pointing where they flew
    const k = dirn ? 4 + Math.floor(Math.random() * 4) : Math.floor(Math.random() * 4);
    const m = new THREE.Mesh(this.decalGeo, this.decalFresh[k]); m.userData.k = k;
    m.rotation.x = -Math.PI / 2; m.position.set(x, .014 + Math.random() * .006, z);
    const r = s * (1.6 + Math.random() * 2.2) * (this.wetFloor ? 1.5 : 1), stretch = dirn ? 1 + Math.min(1.6, sp * .12) : 1;
    m.scale.set(r * stretch, r, 1); m.rotation.z = dirn ? -Math.atan2(vz, vx) : Math.random() * 6.28;
    this.scene.add(m); this.decals.push({ m, t: 0 });
  }
  dust(pos, power = 1, color = '#a89a88') {
    const c = this.color(color);
    for (let i = 0; i < 9 * power; i++) {
      const a = Math.random() * 6.28, k = c.clone().multiplyScalar(.75 + Math.random() * .35);
      this.norm.spawn(_v.set(pos.x + Math.cos(a) * .2, .12 + Math.random() * .1, pos.z + Math.sin(a) * .2), new THREE.Vector3(Math.cos(a) * (1.2 + Math.random() * 2.2) * power, .25 + Math.random() * .6, Math.sin(a) * (1.2 + Math.random() * 2.2) * power), k, .3 + Math.random() * .3, .6 + Math.random() * .5, .15, 2.6, 2);
    }
  }
  // v0.81: footsteps / landings use the stage's ground: kicked-up leaves, splashes on wet stone, sparks on metal, ash, dust
  footstep(pos, power = 1, foot = null) {
    const kind = foot ? foot.kind : 'dust', base = foot ? foot.color : '#a89a88';
    if (kind === 'leaves') {
      const cols = ['#6a4a22', '#8a5a26', '#4a5a22', '#a06a2a'].map(c => this.color(c));
      for (let i = 0; i < 9 * power; i++) { const a = Math.random() * 6.28; this.norm.spawn(_v.set(pos.x + (Math.random() - .5) * .4, .06, pos.z + (Math.random() - .5) * .4), new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 2) * power, 1.2 + Math.random() * 1.8 * power, Math.sin(a) * (1 + Math.random() * 2) * power), cols[i % 4], .09 + Math.random() * .08, 1 + Math.random() * .7, 2.2, 1.6, 2); }
      this.dust(pos, power * .4, '#5a4a36');
    } else if (kind === 'splash') {
      const c = this.color(base);
      for (let i = 0; i < 12 * power; i++) { const a = Math.random() * 6.28; this.norm.spawn(_v.set(pos.x, .05, pos.z), new THREE.Vector3(Math.cos(a) * (.6 + Math.random() * 1.6) * power, 1.6 + Math.random() * 2.2 * power, Math.sin(a) * (.6 + Math.random() * 1.6) * power), c, .05 + Math.random() * .05, .45 + Math.random() * .25, 9, .4, 2); }
      this.ring(_v.set(pos.x, .03, pos.z), '#c8d8ff', .9 * power, .45, new THREE.Vector3(0, 1, 0));
    } else if (kind === 'sparks') {
      const c = this.color(base).clone().multiplyScalar(2);
      for (let i = 0; i < 8 * power; i++) { const a = Math.random() * 6.28; this.add.spawn(_v.set(pos.x, .05, pos.z), new THREE.Vector3(Math.cos(a) * (2 + Math.random() * 3) * power, .8 + Math.random() * 1.6, Math.sin(a) * (2 + Math.random() * 3) * power), c, .04 + Math.random() * .03, .25 + Math.random() * .2, 7, .5); }
      this.dust(pos, power * .4, '#6a6a70');
    } else if (kind === 'ash') {
      this.dust(pos, power, base);
      const e = this.color('#ff5a2a').clone().multiplyScalar(1.6);
      for (let i = 0; i < 5 * power; i++) this.add.spawn(_v.set(pos.x + (Math.random() - .5) * .6, .1, pos.z + (Math.random() - .5) * .6), new THREE.Vector3((Math.random() - .5) * .8, .8 + Math.random() * 1.2, (Math.random() - .5) * .8), e, .04, .9 + Math.random() * .6, -.2, .6);
    } else this.dust(pos, power, base);
  }
  // ambient life for the stage: drifting leaves in forests, dust motes in daylight, embers elsewhere
  ambient(center, stage) {
    const k = stage.foot ? stage.foot.kind : 'dust';
    if (k === 'leaves') { if (Math.random() < .25) { const c = this.color(['#6a4a22', '#8a5a26', '#4a5a22'][Math.floor(Math.random() * 3)]); this.norm.spawn(_v.set(center.x + (Math.random() - .5) * 18, 7 + Math.random() * 3, center.z + (Math.random() - .5) * 18), new THREE.Vector3(.4 + Math.random() * .4, -.6, (Math.random() - .5) * .4), c, .1, 9, .05, .4, 2); } }
    else if (stage.biome && /day|sunset/.test(stage.biome.light)) { if (Math.random() < .2) this.add.spawn(_v.set(center.x + (Math.random() - .5) * 14, .5 + Math.random() * 4, center.z + (Math.random() - .5) * 14), new THREE.Vector3((Math.random() - .5) * .15, .05, (Math.random() - .5) * .15), this.color('#fff0c8'), .025, 4, 0, .2); }
    else if (Math.random() < .5) this.embers(_v.set(center.x, 0, center.z), 12, stage.ambientColor, 1, .6);
  }
  embers(center, radius, color, count, upward = 1.2) {
    const c = this.color(color);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.28, r = Math.random() * radius;
      this.add.spawn(_v.set(center.x + Math.cos(a) * r, center.y + Math.random() * 3, center.z + Math.sin(a) * r), new THREE.Vector3((Math.random() - .5) * .3, upward * (.3 + Math.random()), (Math.random() - .5) * .3), c, .04 + Math.random() * .05, 2 + Math.random() * 2, -.05, .2);
    }
  }
  // Ki aura flames emitted around a fighter's body.
  auraEmit(fpos, height, color, intensity = 1) {
    const c = this.color(color);
    const n = Math.round(4 * intensity);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = .25 + Math.random() * .3;
      this.add.spawn(_v.set(fpos.x + Math.cos(a) * r, fpos.y + Math.random() * height * .9, fpos.z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * .3, 2 + Math.random() * 3 * intensity, Math.sin(a) * .3), i % 4 ? c : new THREE.Color('#ffffff'), .12 + Math.random() * .2, .3 + Math.random() * .3, -2, 1);
    }
  }
  setAura(key, parent, color, height, power) {
    let a = this.auras.get(key);
    if (!a) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), auraMaterial(color));
      mesh.renderOrder = 25; this.scene.add(mesh); a = { mesh }; this.auras.set(key, a);
    }
    a.mesh.material.uniforms.color.value.set(color);
    a.mesh.material.uniforms.power.value += (power - a.mesh.material.uniforms.power.value) * .2;
    a.mesh.material.uniforms.time.value = this.time;
    a.mesh.visible = a.mesh.material.uniforms.power.value > .02;
    a.mesh.position.set(parent.x, parent.y + height * .5, parent.z);
    a.mesh.scale.set(height * .34, height * .66, height * .34);
  }
  // Weapon / limb trails: ribbon from recorded base/tip pairs
  trail(key, base, tip, color, active) {
    let t = this.trails.get(key);
    if (!t) {
      const N = 12; const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 2 * 3); const alpha = new Float32Array(N * 2);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
      const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(color) } }, vertexShader: `attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}`, fragmentShader: `uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color*1.7, vA); }`, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; this.scene.add(mesh);
      t = { mesh, hist: [], N }; this.trails.set(key, t);
    }
    t.mesh.material.uniforms.color.value.set(color);
    if (active) t.hist.unshift([base.clone(), tip.clone()]); else if (t.hist.length) t.hist.pop();
    if (t.hist.length > t.N) t.hist.length = t.N;
    const pos = t.mesh.geometry.attributes.position.array, al = t.mesh.geometry.attributes.alpha.array;
    for (let i = 0; i < t.N; i++) {
      const h = t.hist[Math.min(i, t.hist.length - 1)];
      if (!h) { al[i * 2] = al[i * 2 + 1] = 0; continue; }
      pos.set([h[0].x, h[0].y, h[0].z], i * 6); pos.set([h[1].x, h[1].y, h[1].z], i * 6 + 3);
      // v1.09: a thinner, quicker-fading smear (strongest at the striking end) instead of a solid slab
      const u = i / t.N, a = i < t.hist.length ? (1 - u) * (1 - u) * .5 : 0; al[i * 2] = 0; al[i * 2 + 1] = a;
    }
    t.mesh.geometry.attributes.position.needsUpdate = true; t.mesh.geometry.attributes.alpha.needsUpdate = true;
    t.mesh.visible = t.hist.length > 1;
  }
  // v1.29.0 shapes made for one effect leave the graphics card with it (a long team fight used to keep every one)
  freeGeo(g) { g.traverse(x => { const q = x.geometry; if (q && q !== this.flashGeo && q !== this.ringGeo && q !== this._arcGeo && q !== this._hexGeo && q !== this._hexFill && !q.userData.shared) q.dispose(); }); }
  // Projectile visual — shaped by style (blade crescent, spike, shadow orb, fire, glass, ground shock, bullet, default KANI orb)
  projectile(id, p, color, size, alive, style = 'kani', vx = 0, vz = 1) {
    let o = this.projMeshes.get(id);
    if (!alive) { if (o) { this.scene.remove(o.g); this.freeGeo(o.g); this.projMeshes.delete(id); this.dropLight('p' + id); } return; }
    const kind = ['blade', 'wind', 'cross', 'cuts', 'slash'].includes(style) ? 'arc' : ['spike', 'knife', 'thread', 'needle'].includes(style) ? 'spike' : style === 'bullet' ? 'bullet'
      : ['shadow', 'flood', 'dark', 'void', 'chain'].includes(style) ? 'shadow' : style === 'voidCalamity' || style === 'lightJudgment' || style === 'blackSun' || style === 'blackFlame' ? 'giant' : VFLAME[style] ? 'vfire' : style === 'explosive' ? 'baku' : style === 'breath' ? 'breath' : style === 'debris' || style === 'meteor' ? 'rock' : style === 'fire' ? 'fire' : ['glass', 'crystal'].includes(style) ? 'glass' : style === 'shock' ? 'shock' : 'orb';
    if (!o) {
      const g = new THREE.Group(), c = this.color(color);
      const glow = (col, op, mul) => new THREE.MeshBasicMaterial({ color: this.color(col).clone().multiplyScalar(mul), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      let spin = null;
      if (kind === 'giant') { const b = this.giantBall(style, color); b.scale.setScalar(size); g.add(b); spin = b; }
      else if (kind === 'rock') {   // real rubble, lit like the rest of the arena; a thin violet rim only when telekinesis is holding it
        const r = new THREE.Mesh(this.rockGeo(), this.rockMat || (this.rockMat = new THREE.MeshStandardMaterial({ color: '#857a6c', roughness: .95, metalness: 0, flatShading: true }))); r.scale.set(size * 1.25, size, size * 1.1); r.castShadow = true; r.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(r); spin = r;
        if (style === 'debris') { const sh = new THREE.Mesh(this.flashGeo, this.rimMat(color, .9)); sh.scale.setScalar(size * 1.3); g.add(sh); }
      } else if (kind === 'baku') {   // Bakuhatsu: a hard blue-white point in a tight blue shell
        const core = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#dff0ff').multiplyScalar(3), toneMapped: false })); core.scale.setScalar(size * .42); g.add(core);
        const sh = new THREE.Mesh(this.flashGeo, glow('#2a86ff', .6, 2.6)); sh.scale.setScalar(size); g.add(sh); spin = sh;
      } else if (kind === 'breath') {   // Durga's Breath: a purple blast
        const core = new THREE.Mesh(this.flashGeo, glow('#c86aff', .8, 2.2)); core.scale.setScalar(size * .62); g.add(core);
        const sh = new THREE.Mesh(this.flashGeo, this.rimMat('#8a2aff', .95)); sh.scale.set(size, size, size * 1.35); g.add(sh); spin = core;
      } else if (kind === 'vfire') {   // Vasta: violet flame. The hotter it is, the whiter the middle
        const V = VFLAME[style];
        if (V.core) { const core = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(V.core).multiplyScalar(V.hot || 1.5), transparent: true, opacity: .9, toneMapped: false })); core.scale.set(size * .34, size * .34, size * .34 * V.long); g.add(core); }
        const sh = new THREE.Mesh(this.flashGeo, this.rimMat(color, V.op * 1.3)); sh.scale.set(size, size, size * V.long); g.add(sh);
        if (V.rim) { const r = new THREE.Mesh(this.flashGeo, this.rimMat('#8a2aff', .9)); r.scale.set(size * 1.5, size * 1.5, size * 1.5 * V.long); g.add(r); }
      } else if (kind === 'arc') {
        const geo = new THREE.TorusGeometry(size * 2.2, size * .32, 4, 24, Math.PI * .9);
        const a = new THREE.Mesh(geo, glow(color, .9, 2.6)); a.rotation.set(Math.PI / 2, 0, Math.PI * .55); const core = new THREE.Mesh(geo, glow('#ffffff', .9, 2.8)); core.scale.set(1, 1, .35); a.add(core); g.add(a);
        if (style === 'cross') { const b = a.clone(); b.rotation.z += Math.PI / 2; b.rotation.x += .9; g.add(b); }
      } else if (kind === 'bullet') {   // v1.41 a laser bolt: long white-hot core in a coloured sheath
        const L = .5 + size * 2, r = .006 + size * .05, bar = (rad, len, mat) => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 3, 8), mat); b.rotation.x = Math.PI / 2; b.position.y = .24; g.add(b); };   // raised to the barrel
        bar(r, L, glow('#ff8a8a', .8, .9)); bar(r * 2.6, L * 1.06, glow(color, .55, .95));
      } else if (kind === 'spike') {
        const len = size * 5;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(size * .45, len, 6), new THREE.MeshToonMaterial({ color: new THREE.Color(style === 'spike' ? '#1a1012' : '#d8dde6') }));
        sp.rotation.x = Math.PI / 2; g.add(sp);
        const sh = new THREE.Mesh(this.flashGeo, glow(color, .5, 2.2)); sh.scale.set(size * .7, size * .7, len * .6); g.add(sh);
      } else if (kind === 'shadow') {
        const core = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: '#06020a' })); core.scale.setScalar(size * .8); g.add(core);
        const sh = new THREE.Mesh(this.flashGeo, glow(color, .55, 2.4)); sh.scale.setScalar(size * 1.25); g.add(sh); spin = sh;
      } else if (kind === 'glass') {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(size * 1.1, 0), glow('#e8fbff', .85, 2.2)); cr.scale.set(1, 1.5, 1); g.add(cr); spin = cr;
        const sh = new THREE.Mesh(this.flashGeo, glow(color, .35, 2)); sh.scale.setScalar(size * 1.4); g.add(sh);
      } else if (kind === 'shock') {
        const r = new THREE.Mesh(new THREE.RingGeometry(size * .6, size * 1.4, 24), glow(color, .85, 2.4)); r.rotation.x = -Math.PI / 2; r.position.y = -p.y + .05; g.add(r); spin = r;
      } else {
        const core = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(kind === 'fire' ? '#fff0c0' : '#ffffff').multiplyScalar(3), toneMapped: false })); core.scale.setScalar(size * .55); g.add(core);
        const sh = new THREE.Mesh(this.flashGeo, glow(kind === 'fire' ? '#ff6a1a' : color, .55, 2.5)); sh.scale.setScalar(size); g.add(sh); spin = sh;
      }
      this.scene.add(g); o = { g, color: c, kind, spin, size }; this.projMeshes.set(id, o);
      if (kind !== 'spike' && kind !== 'bullet') o.lit = [kind === 'shadow' ? '#7a2aff' : color, 12 * Math.min(1, size / .26) ** 2];   // small shots light less (pooled light, see grabLight)
    }
    o.g.position.copy(p);
    if (o.lit) this.grabLight('p' + id, o.lit[0], o.lit[1], 6, 1.5).l.position.copy(p);
    if (Math.abs(vx) + Math.abs(vz) > .01) o.g.rotation.y = Math.atan2(vx, vz);
    if (o.spin) { if (o.kind === 'giant') { o.spin.material.uniforms.time.value = this.time; } else if (o.kind === 'rock') { o.spin.rotation.x += .09; o.spin.rotation.z += .06; } else if (o.kind === 'breath') o.spin.scale.setScalar(o.size * (.62 + Math.sin(this.time * 30) * .06)); else if (o.kind === 'glass') { o.spin.rotation.y += .3; o.spin.rotation.x += .17; } else if (o.kind === 'shock') { o.spin.scale.setScalar(1 + Math.sin(this.time * 30) * .15); } else o.spin.scale.setScalar(o.size * (o.kind === 'shadow' ? 1.25 : 1) * (1 + Math.sin(this.time * 40) * .12)); }
    // trails by kind
    if (style === 'blackFlame') { for (let i = 0; i < 2; i++) this.norm.spawn(p, new THREE.Vector3((Math.random() - .5) * .8, .6 + Math.random() * .9, (Math.random() - .5) * .8), new THREE.Color('#07020c'), size * 1.1, .5, -.6, 1.2, 2); this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 1.4, .8 + Math.random(), (Math.random() - .5) * 1.4), this.color('#7a30e0'), size * .5, .35, -.5, 2); }   // v1.54.4 Nox: a black ball of fire with violet edges
    if (o.kind === 'shadow') { if (Math.random() < .35) this.norm.spawn(p, new THREE.Vector3((Math.random() - .5) * .6, .3 + Math.random() * .5, (Math.random() - .5) * .6), new THREE.Color('#1a0828'), o.size * .45, .35, -.4, 1.5, 2); this.add.spawn(p, new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)), o.color, o.size * .6, .25, 0, 3); }
    else if (o.kind === 'fire') { for (let i = 0; i < 3; i++) this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 1.2, .8 + Math.random() * 1.6, (Math.random() - .5) * 1.2), new THREE.Color(i % 2 ? '#ff6a1a' : '#ffd24a'), o.size * .7, .3, -2, 2); }
    else if (o.kind === 'vfire') { const V = VFLAME[style] || VFLAME.vflame, sp = Math.hypot(vx, vz) || 1; for (let i = 0; i < V.n; i++) this.add.spawn(_v.set(p.x - vx / sp * Math.random() * V.tail, p.y + (Math.random() - .5) * o.size * .6, p.z - vz / sp * Math.random() * V.tail), new THREE.Vector3((Math.random() - .5) * .9 - vx * .06, .7 + Math.random() * 1.5, (Math.random() - .5) * .9 - vz * .06), new THREE.Color(V.pal[i % V.pal.length]), o.size * V.puff, V.life, -2, 2); }
    else if (o.kind === 'baku') { for (let i = 0; i < 3; i++) this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2), new THREE.Color(i % 3 ? '#3a9aff' : '#dff0ff'), o.size * .7, .24, 0, 3); }
    else if (o.kind === 'breath') { for (let i = 0; i < 5; i++) this.add.spawn(_v.set(p.x + (Math.random() - .5) * o.size, p.y + (Math.random() - .5) * o.size, p.z + (Math.random() - .5) * o.size), new THREE.Vector3((Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6), new THREE.Color(i % 2 ? '#c45aff' : '#8a2aff'), o.size * .5, .34, -.3, 2); }
    else if (o.kind === 'rock') { if (Math.random() < .5) this.norm.spawn(p, new THREE.Vector3((Math.random() - .5) * .8, .3, (Math.random() - .5) * .8), new THREE.Color('#8a8074'), o.size * .5, .5, 1, 1, 2); }
    else if (o.kind === 'glass') { if (Math.random() < .6) this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2), new THREE.Color('#e8fbff'), .05, .35, 2, 1); }
    else if (o.kind === 'shock') { if (Math.random() < .6) this.dust(_v.set(p.x, 0, p.z), .25); }
    else if (o.kind === 'bullet') { if (Math.random() < .5) this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * .8, (Math.random() - .5) * .8, (Math.random() - .5) * .8), o.color, .035, .16, 0, 3); }
    else if (o.kind === 'arc') { this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5), o.color, o.size * .5, .18, 0, 4); }
    else if (o.kind === 'orb') { for (let i = 0; i < 3; i++) this.add.spawn(p, new THREE.Vector3((Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5), o.color, o.size * .9, .25, 0, 3); }
  }
  // ---------------------------------------------------------------- v1.29.0 visuals for Aaron's Battle Development Reference
  rimMat(color, op) { return new THREE.ShaderMaterial({ uniforms: { color: { value: this.color(color).clone().multiplyScalar(1.7) }, opacity: { value: op } }, vertexShader: FLASH_VS, fragmentShader: RIM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); }
  rockGeo() {
    if (!this._rocks) this._rocks = [1, 2, 3].map(n => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .8 + .28 * Math.abs(Math.sin(x * 5.1 * n + y * 3.7) * Math.cos(z * 4.3 + y * n)); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); g.userData.shared = true; return g; });
    return this._rocks[Math.floor(Math.random() * 3)];
  }
  // the two giant spheres: Void Calamity (black, violet veins and edge), Light Judgment (white-gold)
  giantBall(style, tint = null) {   // tint: a gold sun for Seccla instead of Daisuke's white one
    const gold = tint === '#ffc24a';
    if (!this._ballGeo) { this._ballGeo = new THREE.SphereGeometry(1, 40, 28); this._ballGeo.userData.shared = true; }
    const dark = style === 'voidCalamity' || style === 'blackSun' || style === 'blackFlame', sun = style === 'blackSun';
    const m = new THREE.ShaderMaterial({ uniforms: { time: { value: this.time }, opacity: { value: 1 }, a: { value: new THREE.Color(dark ? '#050109' : gold ? '#a85400' : '#ffe9a8') }, b: { value: new THREE.Color(sun ? '#c070ff' : dark ? '#8a3aff' : gold ? '#ffb428' : '#fffaf0') } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float time; uniform float opacity; uniform vec3 a; uniform vec3 b; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float w(vec3 p){ return sin(p.x * 5. + sin(p.y * 4. + time * 1.7) * 1.6) * sin(p.z * 5. - time * 1.1 + sin(p.x * 3.) * 1.4) * .5 + .5; }
        void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); float n = w(vP * 1.3 + vec3(0., time * .35, 0.)) * .6 + w(vP * 2.9 - vec3(time * .3, 0., 0.)) * .4;
          ${dark ? 'float v = pow(n, 5.) * 1.7 + pow(f, 2.2) * 1.5; gl_FragColor = vec4(mix(a, b, clamp(v, 0., 1.)) + b * max(0., v - 1.) * .6, opacity * .96);'
            : 'float v = .45 + .35 * n + pow(f, 2.) * .9; gl_FragColor = vec4(mix(a, b, clamp(v, 0., 1.)) * (.62 + .5 * v), opacity * (.55 + .4 * f));'} }`,
      transparent: true, depthWrite: dark, toneMapped: false });
    const s = new THREE.Mesh(this._ballGeo, m); s.renderOrder = 8;
    if (sun) for (const [k, col, op] of [[1.2, '#d9a6ff', .6], [1.55, '#8a2aff', .8]]) { const c = new THREE.Mesh(this._ballGeo, this.rimMat(col, op)); c.scale.setScalar(k); c.renderOrder = 9; s.add(c); }   // the corona
    return s;
  }
  // named persistent bits (a fingertip point, a barrier, a swelling rock...): call every frame it should exist; gone the frame it isn't
  keep(key, make) { const K = this._kept || (this._kept = new Map()); let e = K.get(key); if (!e) { e = { m: make() }; this.scene.add(e.m); K.set(key, e); } e.on = this.time; e.hit = true; return e.m; }
  sweepKept() { if (this._kept) for (const [k, e] of this._kept) { if (!e.hit) { this.scene.remove(e.m); this.freeGeo(e.m); this._kept.delete(k); } e.hit = false; } }
  bead(key, p, color, size) {
    const g = this.keep(key, () => { const q = new THREE.Group(); q.add(new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: this.color(color).clone().lerp(_white, .75).multiplyScalar(3), toneMapped: false })), new THREE.Mesh(this.flashGeo, this.glowMat(color, .55, 2.6))); q.children[1].scale.setScalar(2.1); return q; });
    g.position.copy(p); g.scale.setScalar(size * (1 + Math.sin(this.time * 45) * .12));
  }
  dome(key, p, color, r, k) {
    const g = this.keep(key, () => { const q = new THREE.Group(), geo = new THREE.SphereGeometry(1, 36, 22); q.add(new THREE.Mesh(geo, this.rimMat(color, .9)), new THREE.Mesh(new THREE.IcosahedronGeometry(1.005, 2), new THREE.MeshBasicMaterial({ color: this.color(color).clone().multiplyScalar(1.8), wireframe: true, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); return q; });
    g.position.copy(p); g.scale.setScalar(r * (.35 + .65 * k)); g.rotation.y = this.time * .5; g.children[0].material.uniforms.opacity.value = .95 * k; g.children[1].material.opacity = .17 * k;
  }
  swellRock(key, p, size, heat) {
    const g = this.keep(key, () => { const q = new THREE.Group(); q.add(new THREE.Mesh(this.rockGeo(), new THREE.MeshStandardMaterial({ color: '#857a6c', roughness: .95, flatShading: true, emissive: '#ff4a08', emissiveIntensity: 0 })), new THREE.Mesh(this.flashGeo, this.rimMat('#9a5aff', .6))); q.children[1].scale.setScalar(1.2); return q; });
    g.position.copy(p); g.scale.setScalar(size); g.rotation.y = this.time * 2; g.children[0].material.emissiveIntensity = heat * heat * .85;
  }
  sheen(key, a, b, color) {
    const m = this.keep(key, () => new THREE.Mesh(this.flashGeo, this.glowMat(color, .5, 2))); const L = a.distanceTo(b);
    m.position.copy(a).lerp(b, .5); m.lookAt(b); m.scale.set(.045, .045, L * .55); m.material.opacity = .42 + Math.sin(this.time * 9) * .1;
  }
  loadSword() { if (!this._swordTex) { this._swordTex = new THREE.TextureLoader().load(new URL('../assets/weapons/vasta_flame_sword.webp', import.meta.url).href); this._swordTex.colorSpace = THREE.SRGBColorSpace; this._swordGeo = new THREE.PlaneGeometry(1, .375, 1, 1).translate(.4, .01, 0); this._swordGeo.userData.shared = true; } }   // called when Vasta walks in, so the first swing already has its picture
  // Vasta's Flame Sword: Aaron's own painting of it, alive. One card along the blade that always turns its flat side to the camera, held at
  // the grip. show 0..1 = how much of it has burned into being, from the hand out; gone 0..1 = burning away
  flameSword(key, hand, dir, len, show, gone, op, cam) {
    const m = this.keep(key, () => {
      this.loadSword();
      const q = new THREE.Mesh(this._swordGeo, new THREE.ShaderMaterial({ uniforms: { map: { value: this._swordTex }, time: { value: 0 }, show: { value: 0 }, gone: { value: 0 }, op: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D map; uniform float time, show, gone, op; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
          void main(){ float t = time, a = n(vec2(vUv.x * 9. - t * 7., vUv.y * 5.)), b = n(vec2(vUv.x * 21. - t * 12., vUv.y * 11. + 7.));
            float edge = abs(vUv.y - .5) * 2.; vec2 q = vUv + vec2((a - .5) * -.05, ((a - .5) * .09 + (b - .5) * .04) * (.35 + edge)) * smoothstep(.05, .3, vUv.x);
            vec3 c = texture2D(map, clamp(q, .004, .996)).rgb; float grow = smoothstep(0., .1, show * 1.12 - vUv.x + (b - .5) * .06), burn = smoothstep(0., .16, (a * .6 + b * .4) * .9 + .12 - gone * 1.15);
            c += vec3(.75, .35, 1.) * smoothstep(.16, .0, abs(show * 1.12 - .05 - vUv.x)) * step(show, .98) * c.b; gl_FragColor = vec4(c * 1.55 * grow * burn * op, 1.); }` })); q.frustumCulled = false; q.renderOrder = 9; return q; });
    const u = m.material.uniforms; u.time.value = this.time; u.show.value = show; u.gone.value = gone; u.op.value = op;
    const x = _v.copy(dir).normalize(), z = _v2.copy(cam.position).sub(hand); z.addScaledVector(x, -z.dot(x)); if (z.lengthSq() < 1e-5) z.set(0, 1, 0); z.normalize(); const y = new THREE.Vector3().crossVectors(z, x); m.matrixAutoUpdate = false; const L = len / .86; m.matrix.makeBasis(x.clone().multiplyScalar(L), y.multiplyScalar(L), z.clone()); m.matrix.setPosition(hand); m.matrixWorldNeedsUpdate = true;
  }
  giantGrow(key, p, style, r, tint = null) { const b = this.keep(key, () => this.giantBall(style, tint)); b.position.copy(p); b.scale.setScalar(Math.max(.01, r)); b.material.uniforms.time.value = this.time; }
  // Salon: ropes of her own hair from her head to where they are working. kind: strike (a lash), bind (winds round the body),
  // shield (combs down into a hard, metallic screen in front of her). u 0..1 is how far out it is
  hair(key, root, tip, u, kind, color, fwd) {
    const N = kind === 'shield' ? 15 : 9, S = 15, RAD = 5;
    const m = this.keep(key, () => { const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * S * RAD * 3), 3).setUsage(THREE.DynamicDrawUsage));
      for (let n = 0; n < N; n++) for (let i = 0; i < S - 1; i++) for (let j = 0; j < RAD; j++) { const a = (n * S + i) * RAD + j, b = (n * S + i) * RAD + (j + 1) % RAD; idx.push(a, a + RAD, b, b, a + RAD, b + RAD); }
      g.setIndex(idx); const hard = kind === 'shield', q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: hard ? this.color(color).clone().lerp(new THREE.Color('#c8ced8'), .45) : color, roughness: hard ? .22 : .5, metalness: hard ? .9 : .05, side: THREE.DoubleSide })); q.frustumCulled = false; q.castShadow = true; return q; });
    const P = m.geometry.attributes.position.array, dir = _v2.copy(tip).sub(root); const L = dir.length() || 1; dir.divideScalar(L); const sx = fwd.z, sz = -fwd.x;
    let w = 0; const c = [0, 0, 0], prev = [0, 0, 0];
    for (let n = 0; n < N; n++) {
      const q = N > 1 ? n / (N - 1) * 2 - 1 : 0, ph = n * 2.4;
      for (let i = 0; i < S; i++) {
        const t = i / (S - 1) * u, sag = Math.sin(t * Math.PI);
        if (kind === 'shield') { const lat = q * 1.0 * Math.min(1, t * 2.2), dn = Math.max(0, t - .25) / .75; c[0] = root.x + sx * lat + fwd.x * .75 * Math.min(1, t * 3); c[1] = root.y + .22 * Math.sin(Math.min(1, t * 2) * Math.PI) - dn * (root.y - .04); c[2] = root.z + sz * lat + fwd.z * .75 * Math.min(1, t * 3); }
        else {
          const wr = kind === 'bind' ? Math.max(0, t - .68) / .32 : 0, go = kind === 'bind' ? Math.min(1, t / .68) : t, fan = sag * .3 * (kind === 'strike' ? 1 : .8);
          c[0] = root.x + dir.x * L * go + sx * Math.sin(ph) * fan; c[1] = root.y + dir.y * L * go + Math.cos(ph) * fan * .8 + sag * .28 + Math.sin(this.time * 14 + ph + t * 7) * .03 * t; c[2] = root.z + dir.z * L * go + sz * Math.sin(ph) * fan;
          if (wr > 0) { const an = wr * 7.5 + ph, rr = .27 * Math.min(1, wr * 4); c[0] = tip.x + Math.sin(an) * rr; c[1] = tip.y + q * .42 * Math.min(1, wr * 3); c[2] = tip.z + Math.cos(an) * rr; }
        }
        const th = (kind === 'shield' ? .062 : .04) * (1 - .8 * Math.pow(i / (S - 1), 3)) * (i ? 1 : .6);
        const tx = i ? c[0] - prev[0] : dir.x, ty = i ? c[1] - prev[1] : dir.y, tz = i ? c[2] - prev[2] : dir.z; const tl = Math.hypot(tx, ty, tz) || 1;
        // two directions across the strand
        let ax = -tz / tl, ay = 0, az = tx / tl; let al = Math.hypot(ax, az); if (al < .05) { ax = 1; az = 0; al = 1; } ax /= al; az /= al; const bx = (ty * az) / tl, by = (tz * ax - tx * az) / tl, bz = -(ty * ax) / tl;
        for (let j = 0; j < RAD; j++) { const an = j / RAD * 6.2832, ca = Math.cos(an) * th, sa = Math.sin(an) * th; P[w++] = c[0] + ax * ca + bx * sa; P[w++] = c[1] + by * sa; P[w++] = c[2] + az * ca + bz * sa; }
        prev[0] = c[0]; prev[1] = c[1]; prev[2] = c[2];
      }
    }
    m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  // a real explosion volume (Concentrate, Infinite, Vulcan, the giant spheres): swells to its true reach, hollow so fighters stay visible
  blast(pos, color, r, dur = .45, ground = false) {
    if (!this._ballGeo) this.giantBall('voidCalamity');
    const m = new THREE.Mesh(this._ballGeo, new THREE.ShaderMaterial({ uniforms: { color: { value: this.color(color).clone().multiplyScalar(1.6) }, opacity: { value: 0 }, k: { value: 0 }, seed: { value: Math.random() * 40 } }, vertexShader: BLAST_VS, fragmentShader: BLAST_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    m.position.copy(pos); if (ground) m.position.y = 0; this.scene.add(m); this.flashes.push({ m, t: 0, dur, size: r, op: .8, out: true });
    this.ring(_v.set(pos.x, .05, pos.z), color, Math.min(2.6, r), dur, new THREE.Vector3(0, 1, 0), true);
    const c = this.color(color), n = Math.round(26 + r * 16);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = ground ? Math.random() * 1.2 : Math.random() * 3 - 1.1, v = r / dur * (.45 + Math.random() * .55); this.add.spawn(pos, new THREE.Vector3(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + .5, Math.sin(a) * Math.cos(e) * v), i % 4 ? c : new THREE.Color('#ffffff'), .09 + Math.random() * .12, dur * (.7 + Math.random() * .6), ground ? 5 : 0, 1.6); }
    this.light(pos, color, 26 + r * 4, dur);
  }
  // v1.27.16: effect materials are no longer disposed when an effect ends. Disposing the last user of a shader program
  // makes three.js delete the program, so the NEXT hit or ring compiled it from scratch again - a hitch on every hit
  // (Aaron's lag). Ended effects are just removed; their programs stay cached for the whole fight.
  // Beam visual (ultimate)
  beam(id, from, dir, len, width, color, alive, look = null) {
    let b = this.beams.get(id);
    if (!alive) { if (b) { this.scene.remove(b.g); this.freeGeo(b.g); this.beams.delete(id); this.dropLight('b' + id); } return; }
    if (!b) {
      const g = new THREE.Group();
      const geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); geo.translate(0, .5, 0); geo.rotateX(Math.PI / 2);
      const tube = (col, op, pw) => new THREE.ShaderMaterial({ uniforms: { color: { value: col }, opacity: { value: op }, power: { value: pw } }, vertexShader: FLASH_VS, fragmentShader: BEAM_FS,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const outer = new THREE.Mesh(geo, tube(this.color(color).clone().multiplyScalar(2.6), .55, .9));   // coloured glow, soft rim
      const inner = new THREE.Mesh(geo, tube(new THREE.Color('#ffffff').multiplyScalar(3.2), 1, 2.2));    // hot core, fades to the edges
      const head = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: this.color(color).clone().multiplyScalar(2.6), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      // v1.54.4 Awar's Vengeance Cannon: deep red all the way through with only a thread of white in the middle, red arcs jumping off it
      if (look === 'vengeance') { outer.material.uniforms.color.value.set('#ff0010').multiplyScalar(.95); outer.material.uniforms.opacity.value = .6;   /* kept under 1 in all: past that the tone mapping bleaches red to white */ inner.material.uniforms.color.value.set('#ff1004').multiplyScalar(.6); inner.material.uniforms.opacity.value = .6; head.material.color.set('#c00010').multiplyScalar(1.2); head.material.opacity = .35;
        const core = new THREE.Mesh(geo, tube(new THREE.Color('#ffb090').multiplyScalar(1.5), .9, 3)); g.add(core); g.userData.core = core; }
      g.add(outer, inner, head); this.scene.add(g); b = { g, outer, inner, head, color: this.color(color) }; this.beams.set(id, b);
    }
    b.g.position.copy(from); b.g.lookAt(_v.copy(from).add(dir));
    const wob = 1 + Math.sin(this.time * 50) * .08;
    b.w = width; b.from = (b.from || new THREE.Vector3()).copy(from); b.dir = (b.dir || new THREE.Vector3()).copy(dir); b.len = len; b.outer.scale.set(width * wob, width * wob, len); b.inner.scale.set(width * .55, width * .55, len); if (b.g.userData.core) { b.g.userData.core.scale.set(width * .15 * wob, width * .15 * wob, len); for (let i = 0; i < 2; i++) { const t = Math.random() * len * .8, a = Math.random() * 6.28; this.bolt(_v.copy(from).addScaledVector(dir, t).clone(), _v.copy(from).addScaledVector(dir, t + 1.5 + Math.random() * 2).add(new THREE.Vector3(Math.cos(a) * width * 1.5, Math.sin(a) * width * 1.5, 0)).clone(), '#ff2a20', .12, .3); } }
    b.head.scale.setScalar(width * 1.15 * wob); b.head.position.set(0, 0, 0);   // v1.28.17 smaller muzzle ball so the caster stays visible
    this.grabLight('b' + id, color, 60 * (.45 + .55 * (this.glareScale ?? 1)), 18, 1.2).l.position.copy(from).addScaledVector(dir, Math.min(len, 6));
    for (let i = 0; i < 6; i++) { const t = Math.random() * len; this.add.spawn(_v.copy(from).addScaledVector(dir, t).add(new THREE.Vector3((Math.random() - .5) * width * 2, (Math.random() - .5) * width * 2, (Math.random() - .5) * width * 2)), new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5) * 3, (Math.random() - .5) * 3), b.color, .15, .3, 0, 2); }
  }
  // ---- transformation / special-move effects (v0.72)
  // Persistent energy pillar (transformation column). power 0 hides it.
  pillar(key, pos, color, height, radius, power) {
    if (!this._pillars) this._pillars = new Map();
    let p = this._pillars.get(key);
    if (!p) {
      const tex = streakTexture().clone(); tex.needsUpdate = true;
      const mk = (r, op) => new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.25, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: this.color(color).clone().multiplyScalar(2.2), map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      const g = new THREE.Group(); const outer = mk(1, .3), inner = mk(.4, .35); g.add(outer, inner); this.scene.add(g);
      p = { g, outer, inner, tex, pw: 0 }; this._pillars.set(key, p);
    }
    p.pw += (power - p.pw) * .18;
    p.g.visible = p.pw > .02;
    if (!p.g.visible) return;
    p.outer.material.color.set(color).multiplyScalar(1.6); p.inner.material.color.set('#ffffff').lerp(this.color(color), .6).multiplyScalar(1.6);
    p.tex.offset.y -= .045; p.tex.offset.x += .01;
    const wob = 1 + Math.sin(this.time * 38) * .06;
    p.g.position.set(pos.x, pos.y + height * p.pw / 2, pos.z);
    p.g.scale.set(radius * wob * (.4 + p.pw * .6), height * p.pw, radius * wob * (.4 + p.pw * .6));
    const gs = .6 + .4 * (this.glareScale ?? 1); p.outer.material.opacity = .3 * Math.min(1, p.pw) * gs; p.inner.material.opacity = .35 * Math.min(1, p.pw) * gs;
  }
  // Jagged lightning bolt between two points (short-lived line, glows through bloom)
  bolt(from, to, color, life = .12, jag = .25) {
    const pts = [], n = 8;
    for (let i = 0; i <= n; i++) { const t = i / n; const q = new THREE.Vector3().lerpVectors(from, to, t); if (i && i < n) q.add(new THREE.Vector3((Math.random() - .5) * jag, (Math.random() - .5) * jag, (Math.random() - .5) * jag)); pts.push(q); }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: this.color(color).clone().multiplyScalar(3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const line = new THREE.Line(geo, mat); this.scene.add(line);
    const line2 = new THREE.Line(geo, mat); line2.position.set(.01, .01, 0); this.scene.add(line2);
    (this._bolts || (this._bolts = [])).push({ m: [line, line2], t: 0, dur: life, geo, mat });
  }
  // Energy sucked inward toward a point
  converge(center, color, n = 12, radius = 2, life = .45, size = .1) {
    const c = this.color(color);
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(Math.random() - .5, (Math.random() - .3) * .8, Math.random() - .5).normalize();
      const r = radius * (.6 + Math.random() * .4), L = life * (.7 + Math.random() * .3);
      this.add.spawn(_v.copy(center).addScaledVector(d, r), d.clone().multiplyScalar(-r / L), i % 4 ? c : new THREE.Color('#ffffff'), size * (.6 + Math.random() * .8), L, 0, 0);
    }
  }
  // Crescent slash arc in front of a fighter (blade specials, kicks)
  slashArc(pos, yaw, color, size = 1.4, tilt = 0, dur = .22, alpha = 1) {   // v1.39 dimmer: during the hit freeze the full-strength arc hid the sword and both fighters
    if (!this._arcGeo) { this._arcGeo = new THREE.TorusGeometry(1, .055, 4, 32, Math.PI * .95); }
    const m = new THREE.Mesh(this._arcGeo, this.glowMat(color, .5 * alpha, 1.25));
    const core = new THREE.Mesh(this._arcGeo, this.glowMat('#ffffff', .38 * alpha, 1.3)); core.scale.set(1, 1, .4); m.add(core);
    m.position.copy(pos); m.rotation.set(Math.PI / 2 + tilt, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = yaw; m.rotation.z = Math.PI * .02;
    m.scale.setScalar(size); this.scene.add(m);
    (this._arcs || (this._arcs = [])).push({ m, t: 0, dur, size, alpha });
  }
  // Glowing crack ring on the ground under a powering-up fighter
  crack(pos, color, size = 2.4, dur = .9) { this.ring(_v.set(pos.x, .03, pos.z), color, size, dur, new THREE.Vector3(0, 1, 0), true); this.ring(_v.set(pos.x, .03, pos.z), '#ffffff', size * .55, dur * .7, new THREE.Vector3(0, 1, 0), true); }
  // ---- battlefield objects (v0.71): one mesh per sim object id, created on first sight, removed when gone
  syncObjects(kind, list, make, update) {
    const key = '_' + kind; if (!this[key]) this[key] = new Map();
    const map = this[key], alive = new Set();
    for (const o of list) { alive.add(o.id); let m = map.get(o.id); if (!m) { m = make.call(this, o); this.scene.add(m); map.set(o.id, m); } update.call(this, m, o); }
    for (const [id, m] of map) if (!alive.has(id)) { this.scene.remove(m); if (kind !== 'decoys') this.freeGeo(m); map.delete(id); }
  }
  glowMat(color, opacity = .5, mul = 1.8) { return new THREE.MeshBasicMaterial({ color: this.color(color).clone().multiplyScalar(mul), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); }
  // v1.58 a real cloud for Michelle's mists (they were only a ring on the floor): soft puffs that roll slowly inside the circle
  mistPuffs(color) {
    if (!this._puffTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.random() * 30, q = 14 + Math.random() * 22, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } this._puffTex = new THREE.CanvasTexture(c); }
    const out = []; for (let i = 0; i < 24; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._puffTex, color: this.color(color).clone().multiplyScalar(i % 3 ? .5 : .85), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, rotation: Math.random() * 6.28 })); m.renderOrder = 7; m.userData.q = { a: i * 2.4, r: Math.sqrt((i + .5) / 24) * .86, y: .22 + (i * .618 % 1) * .85, s: 1.15 + (i * .37 % 1) * .7, w: (i % 2 ? 1 : -1) * (.1 + (i * .29 % 1) * .14), o: .42 + (i * .43 % 1) * .2 }; out.push(m); } return out;
  }
  zones(list) {
    this.syncObjects('zones', list, function (z) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.glowMat(z.color, .16, 1.2)); disc.rotation.x = -Math.PI / 2; disc.position.y = .02;
      const edge = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 64), this.glowMat(z.color, .7, 2)); edge.rotation.x = -Math.PI / 2; edge.position.y = .03;
      g.add(disc, edge);
      if (z.effect === 'prison') { const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), this.rimMat(z.color, .9)); dome.position.y = .75; g.add(dome); g.userData.dome = dome; }
      if (z.effect === 'poison' || z.effect === 'heal') { g.userData.puffs = this.mistPuffs(z.effect === 'poison' ? '#58d82a' : z.color); g.add(...g.userData.puffs); }
      g.userData.edge = edge; return g;
    }, function (g, z) {
      g.position.set(z.x, 0, z.z); g.scale.set(z.r, z.effect === 'prison' ? z.r * .8 : 1, z.r);
      const life = Math.min(1, z.t / 30, (z.max - z.t + 1) / 12);
      g.userData.edge.material.opacity = .7 * life * (.75 + Math.sin(this.time * 6) * .25);
      g.children[0].material.opacity = .16 * life;
      if (z.effect === 'heat') for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * z.r; this.add.spawn(_v.set(z.x + Math.cos(a) * r, .05, z.z + Math.sin(a) * r), new THREE.Vector3((Math.random() - .5) * .3, 1.4 + Math.random() * 1.8, (Math.random() - .5) * .3), new THREE.Color(i % 2 ? '#a63cff' : i ? '#5a18d0' : '#e0b0ff'), .13 + Math.random() * .14, .55, -1.2, 1); }   // Overheat Zone: the ground itself is burning
      if (g.userData.puffs) for (const m of g.userData.puffs) { const q = m.userData.q, a = q.a + this.time * q.w, up = Math.min(1, (z.max - z.t + 1) / 26); m.position.set(Math.cos(a) * q.r * up, q.y * up + Math.sin(this.time * .9 + q.a) * .07, Math.sin(a) * q.r * up); m.scale.set(q.s / z.r, q.s, 1); m.material.rotation += q.w * .012; m.material.opacity = q.o * (z.effect === 'heal' ? .5 : 1) * Math.min(1, z.t / 40) * up; }
      g.userData.edge.rotation.z = this.time * (z.effect === 'pull' ? 2 : .4);
      if (Math.random() < .35) { const a = Math.random() * 6.28, r = Math.random() * z.r; this.add.spawn(_v.set(z.x + Math.cos(a) * r, .05, z.z + Math.sin(a) * r), new THREE.Vector3(0, z.effect === 'poison' ? .4 : z.effect === 'heal' ? 1.2 : .7, 0), this.color(z.color), .1, .9, -.2, .3); }
    });
  }
  traps(list) {
    this.syncObjects('traps', list, function (t) {
      const c = t.style === 'shadow' || t.style === 'cuts' ? '#a040ff' : '#ff5a3a';
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 6), this.glowMat(c, .8, 2.2)); ring.rotation.x = -Math.PI / 2; ring.position.y = .03;
      const inner = new THREE.Mesh(new THREE.RingGeometry(.35, .45, 3), this.glowMat(c, .8, 2.2)); inner.rotation.x = -Math.PI / 2; inner.position.y = .03;
      g.add(ring, inner); g.userData = { ring, inner }; return g;
    }, function (g, t) {
      g.position.set(t.x, 0, t.z); g.scale.setScalar(t.radius || 1);
      g.userData.ring.rotation.z = this.time * 1.5; g.userData.inner.rotation.z = -this.time * 3;
      const warn = t.delay > 0 && t.delay < 20 ? .5 + Math.sin(this.time * 40) * .5 : .7; g.userData.ring.material.opacity = warn;
    });
  }
  // a soap-bubble barrier: bright pink rim, clear middle, two highlights sliding over it. k 0..1 = how blown up it is
  bubble(key, p, color, r, k) {
    const g = this.keep(key, () => { const q = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 26), hi = new THREE.SphereGeometry(1.004, 20, 8, 0, .8, .55, .32), hi2 = new THREE.SphereGeometry(1.004, 14, 6, 0, .3, 1.0, .14);
      q.add(new THREE.Mesh(geo, this.rimMat(color, .9)), new THREE.Mesh(geo, this.glowMat(color, .1, 1.1)), new THREE.Mesh(hi, this.glowMat('#ffe6f6', .5, 1.6)), new THREE.Mesh(hi2, this.glowMat('#ffe6f6', .5, 1.6))); q.children[1].material.side = THREE.FrontSide; for (const c of [2, 3]) q.children[c].material.side = THREE.FrontSide; return q; });
    const w = Math.sin(this.time * 5) * .018; g.position.copy(p); g.scale.set(r * k * (1 + w), r * k * (1 - w), r * k * (1 + w));
    const v = this.viewer; g.rotation.y = (v ? Math.atan2(v.x - p.x, v.z - p.z) : 0) + .15 + Math.sin(this.time * .8) * .12;
    g.children[0].material.uniforms.opacity.value = Math.min(1, k); g.children[1].material.opacity = .1 * k; g.children[2].material.opacity = g.children[3].material.opacity = .5 * k;
  }
  walls(list) {
    for (const w of list) if (w.b) { if (w.t > (w.t0 || 0)) w.t0 = w.t; const age = w.t0 - w.t, k = Math.min(1, age / 10) * Math.min(1, w.t / 10); this.bubble('bub' + w.id, _v.set(w.x, w.b * .82, w.z), '#ff6ec7', w.b, .15 + .85 * k); }
    this.syncObjects('walls', list.filter(w => !w.b), function () {
      const g = new THREE.Group();
      // a glowing slab with real thickness so it reads from the side camera, not just head-on
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1, 1, .14), this.glowMat('#b070ff', .22, 1.6));
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, .14)), new THREE.LineBasicMaterial({ color: new THREE.Color('#d8a8ff').multiplyScalar(2), transparent: true, opacity: .8, toneMapped: false }));
      g.add(pane, frame); return g;
    }, function (g, w) {
      g.position.set(w.x, 1.3, w.z); g.rotation.y = Math.atan2(w.nx, w.nz); g.scale.set(w.w, 2.6, 2.5);
      g.children[0].material.opacity = (w.t < 30 ? w.t / 30 : 1) * (.18 + Math.sin(this.time * 5) * .05);
    });
  }
  orbits(list, ownerPos) {
    this.syncObjects('orbits', list, function (o) {
      const g = new THREE.Group();
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(.05, .55, 4), this.glowMat(o.both ? '#c070ff' : '#d0d8ff', .9, 2.2)); b.rotation.z = Math.PI / 2; const piv = new THREE.Group(); piv.add(b); b.position.x = 1; piv.rotation.y = i / 6 * Math.PI * 2; g.add(piv); }
      return g;
    }, function (g, o) {
      const p = ownerPos(o.side); g.position.set(p.x, p.y + 1.0, p.z); g.rotation.y = o.ang; g.scale.setScalar(o.radius);
      g.children.forEach((piv, i) => { piv.position.y = Math.sin(this.time * 4 + i) * .15; });
    });
  }
  decoys(list, makeGhost) {
    this.syncObjects('decoys', list, function (d) { return makeGhost(d); }, function (g, d) {
      g.position.set(d.x, 0, d.z); g.rotation.y = d.yaw;
      g.traverse(x => { if (x.material && x.material.opacity !== undefined) x.material.opacity = Math.min(.45, d.t / 40) * (.8 + Math.sin(this.time * 12) * .2); });
    });
  }
  // ---- one-shot effects
  pulse(pos, color, radius = 3, dur = .5) { // expanding ground shockwave
    this.ring(_v.set(pos.x, .05, pos.z), color, radius * 2, dur, new THREE.Vector3(0, 1, 0), true);
    this.ring(_v.set(pos.x, pos.y || 1, pos.z), color, radius * 1.2, dur * .7);
    this.light(_v.set(pos.x, 1, pos.z), color, 40, dur * .6);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; this.add.spawn(_v.set(pos.x, .2, pos.z), new THREE.Vector3(Math.cos(a) * radius * 3, .5 + Math.random(), Math.sin(a) * radius * 3), this.color(color), .14, .35, 0, 3); }
  }
  sparkle(pos, color, n = 20, up = 2) {
    const c = this.color(color);
    for (let i = 0; i < n; i++) this.add.spawn(_v.set(pos.x + (Math.random() - .5) * .6, pos.y + (Math.random() - .5) * 1.2, pos.z + (Math.random() - .5) * .6), new THREE.Vector3((Math.random() - .5), up * (.5 + Math.random()), (Math.random() - .5)), c, .08 + Math.random() * .08, .6 + Math.random() * .5, -1, 1);
  }
  smoke(pos, color, n = 16) {
    const c = this.color(color);
    for (let i = 0; i < n; i++) this.norm.spawn(_v.set(pos.x + (Math.random() - .5) * .8, pos.y + Math.random() * 1.5, pos.z + (Math.random() - .5) * .8), new THREE.Vector3((Math.random() - .5) * .8, .3 + Math.random() * .6, (Math.random() - .5) * .8), c, .35 + Math.random() * .3, .8 + Math.random() * .6, -.3, 1.2, 2);
  }
  explosion(pos, color, power = 1) {
    this.hit(pos, new THREE.Vector3(0, 1, 0), color, power * 1.4, false, false);
    this.ring(pos, color, 3 * power, .45, new THREE.Vector3(0, 1, 0));
    this.ring(pos, '#ffffff', 2 * power, .3);
    this.dust(pos, power * 1.4);
    this.light(pos, color, 80 * power, .4);
  }
  update(dt, camera, real = dt) {   // real: v1.39 the bright parts of a hit fade in real time, so they are gone while the pose is still frozen
    const lit = Math.max(dt, real);
    this.time += dt;
    this.add.update(dt); this.norm.update(dt); this.sweepKept();
    for (let i = this.arcs.length - 1; i >= 0; i--) { const a = this.arcs[i]; a.t += lit; const k = a.t / a.dur; if (k >= 1) { this.scene.remove(a.g); a.g.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); this.arcs.splice(i, 1); continue; } a.g.children.forEach(m => { m.material.opacity = m.userData.o * (1 - k) ** 1.4; }); a.g.scale.setScalar(1 + k * .06); }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += lit; const k = r.t / r.dur;
      if (k >= 1) { this.scene.remove(r.m); this.rings.splice(i, 1); continue; }
      r.m.scale.setScalar(r.size); r.m.material.uniforms.k.value = k;
      if (r.m.userData.billboard) r.m.quaternion.copy(camera.quaternion);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]; f.t += lit; const k = f.t / f.dur;
      if (k >= 1) { this.scene.remove(f.m); this.flashes.splice(i, 1); continue; }
      f.m.scale.setScalar(f.out ? f.size * Math.min(1, .12 + 1 - (1 - k) ** 3) : f.size * (.3 + k * .7)); f.m.material.uniforms.opacity.value = f.op * (f.out ? Math.min(1, (1 - k) * 2) : 1 - k); if (f.out) f.m.material.uniforms.k.value = k;
    }
    // glare budget for the next frame: how much bright additive light is on screen right now
    let G = 0; for (const f of this.flashes) G += Math.min(1.6, f.size) * (1 - f.t / f.dur);
    for (const b of this.beams.values()) G += 4 * (b.w || 1);   // a beam is the brightest thing in the game: it spends most of the budget
    if (this._pillars) for (const pl of this._pillars.values()) G += pl.g.visible ? pl.pw * .8 : 0;
    this.glare = G; this.glareScale = Math.max(.45, Math.min(1, 1.5 / (1 + G * .55)));
    // the core keeps a hot centre but carries the beam's colour instead of pure white x3.2 (which the bloom turned into a
    // full-screen white-out: measured 61% of the screen on Charm Nebula, 99.6% on Oblivion)
    for (const b of this.beams.values()) {
      // a beam right beside the camera (super close-ups) fills the screen: thin its glow by how close the lens is to it
      let near = 1; if (camera && b.from) { const t = Math.max(0, Math.min(b.len || 0, _v2.copy(camera.position).sub(b.from).dot(b.dir))), d = _v2.copy(b.from).addScaledVector(b.dir, t).distanceTo(camera.position); near = Math.max(.3, Math.min(1, (d - b.w * 1.5) / (b.w * 7))); }
      const op = .62 * (.6 + .4 * this.glareScale) * near; if (b.g.userData.core) { b.outer.material.uniforms.opacity.value = .85 * (.5 + .5 * near); b.inner.material.uniforms.opacity.value = .75 * (.5 + .5 * near); b.head.material.opacity = .3 * near; continue; }   // Vengeance Cannon keeps its own red
      b.outer.material.uniforms.opacity.value = op; b.head.material.opacity = op;
      b.inner.material.uniforms.color.value.copy(b.color).lerp(_white, .7).multiplyScalar((1.6 + .8 * this.glareScale) * (.6 + .4 * near)); }
    if (this._bolts) for (let i = this._bolts.length - 1; i >= 0; i--) { const b = this._bolts[i]; b.t += dt; if (b.t >= b.dur) { b.m.forEach(x => this.scene.remove(x)); b.geo.dispose(); this._bolts.splice(i, 1); } else b.mat.opacity = 1 - b.t / b.dur; }
    if (this._arcs) for (let i = this._arcs.length - 1; i >= 0; i--) { const a = this._arcs[i]; a.t += lit; const k = a.t / a.dur; if (k >= 1) { this.scene.remove(a.m); this._arcs.splice(i, 1); continue; } a.m.scale.setScalar(a.size * (.75 + k * .45)); a.m.material.opacity = .5 * (a.alpha ?? 1) * (1 - k); a.m.children[0].material.opacity = Math.max(0, .35 * (a.alpha ?? 1) * (1 - k * 1.4)); }
    if (this._shields) for (let i = this._shields.length - 1; i >= 0; i--) { const a = this._shields[i]; a.t += dt; const k = a.t / a.dur; if (k >= 1) { this.scene.remove(a.m); this._shields.splice(i, 1); continue; } a.m.scale.setScalar(a.size * (1 + k * .35)); if (camera) { a.m.quaternion.copy(camera.quaternion); a.m.rotateZ(Math.PI / 6); } a.m.material.opacity = .85 * (1 - k * k); a.m.children[0].material.opacity = .25 * (1 - k); }
    for (const s of this.lights) { if (s.t > 0) { s.t -= lit; s.l.intensity = Math.max(0, (s.t / s.dur)) * s.max; } else s.l.intensity = 0; }
    for (let i = this.decals.length - 1; i >= 0; i--) { const d = this.decals[i]; d.t += dt; if (!d.dry && d.t > 14) { d.dry = true; d.m.material = this.decalDry[d.m.userData.k]; } }   // stains dry and stay for the match
  }
  // v1.27.16 (Aaron: lag) - compile every effect's shader during the VS intro instead of on the first hit / first
  // fireball / first transformation of the fight. Each effect is fired once far below the floor, drawn once by
  // renderer.compile(), then cleared; nothing is visible and the programs stay cached (effects no longer dispose them).
  prewarm(compile, camera) {
    const P = new THREE.Vector3(0, -60, 0), D = new THREE.Vector3(1, 0, 0), c = '#ff4a2a';
    const tries = [() => this.ring(P, c), () => this.ring(P, c, 1.6, .3, null, true), () => this.flash(P, c), () => this.hit(P, D, c, 1, false, false), () => this.hit(P, D, c, 1, true, false),
      () => this.impact(P, D, c, {}), () => this.guard(P, D, c), () => this.whiff(P, D, c, true, true), () => this.dust(P), () => this.slashArc(P, 0, c), () => this.bolt(P, P.clone().add(D), c),
      () => this.converge(P, c), () => this.pulse(P, c), () => this.sparkle(P, c), () => this.smoke(P, c), () => this.explosion(P, c), () => this.crack(P, c), () => this.blast(P, c, 2), () => this.bead('w1', P, c, .1), () => this.dome('w2', P, c, 1, 1), () => this.swellRock('w3', P, 1, 1), () => this.sheen('w4', P, P.clone().add(D), c),
      () => this.hair('w5', P, P.clone().add(D), 1, 'strike', c, D), () => this.hair('w6', P, P.clone().add(D), 1, 'shield', c, D), () => this.setAura('warm', P, c, 1, 1), () => { for (let i = 0; i < 3; i++) this.trail('warm', P, P.clone().add(D), c, true); }];
    for (const k of WARM_KINDS) tries.push(() => this.projectile('warm_' + k, P, c, .3, true, k));
    if (this._swordTex) tries.push(() => this.flameSword('w9', P, D, 1, 1, 0, 1, camera));
    tries.push(() => this.beam('warm', P, D, 4, .4, c, true), () => this.pillar('warm', P, c, 4, 1, 1));
    for (const f of tries) { try { f(); } catch (e) { /* an effect that needs a live fighter just skips */ } }
    try { compile(this.scene); } catch (e) {}
    for (const k of WARM_KINDS) try { this.projectile('warm_' + k, null, null, 0, false); } catch (e) {}
    try { this.beam('warm', null, null, 0, 0, null, false); this.pillar('warm', P, c, 0, 0, 0); } catch (e) {}
    { const a = this.auras.get('warm'); if (a) { this.scene.remove(a.mesh); this.auras.delete('warm'); } const t = this.trails.get('warm'); if (t) { this.scene.remove(t.mesh); this.trails.delete('warm'); } }
    this.update(10, camera); this.update(.001, camera); this.clearAll(true);
  }
  clearDecals() { for (const d of this.decals) this.scene.remove(d.m); this.decals = []; }
  clearAll(keepDecals = false) {
    if (!keepDecals) this.clearDecals(); this.add.clear(); this.norm.clear();
    for (const [k] of this.projMeshes) this.projectile(k, null, null, 0, false);
    for (const [k] of this.beams) this.beam(k, null, null, 0, 0, null, false);
    for (const [, t] of this.trails) { t.hist.length = 0; t.mesh.visible = false; }
  }
}
