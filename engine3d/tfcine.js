// v1.44.0 transformations as a whole sequence (Amber: "more intense, they should have a whole sequence", then "the manga shows how their
// individual transformations should go"). Every form is shot panel by panel from Aaron's pages: tfboards.js holds the panels, this plays them:
// the camera cut for each, the ink storm behind, the darkness over the body, his lettering, one silent held breath, the change, the title.
// Looks only: the fight is held while it plays. Beats of q (fight3d updateTfScene): 0 quiet, 1 build (its last q.T.hush seconds are the silence), 2 new form
import * as THREE from 'three';
import { SpikeRig } from './spikes.js';
import { setDark, FIGHTER_LOOK } from './mesh3d.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => (x = cl(x)) * x * (3 - 2 * x), rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const CALM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// rocks: what lifts off the ground; pool: a black pool spreads and limbs of shadow climb out of it; orbs: elements that circle in
export const EXTRA = {
  overflow1: { rocks: 'stone', n: 18 }, darkImpulse: { rocks: 'ember', n: 30 }, darkEsplanade: { rocks: 'boulder', n: 26 }, liberation: { rocks: 'ember', n: 34, halo: 1 }, pitchBlack: { rocks: 'boulder', n: 26 },
  elementalBlack: { rocks: 'boulder', n: 24, orbs: ['#ff5a1a', '#3ab4ff', '#b8864a', '#9affc8'] }, rogerOverflow: { rocks: 'stone', n: 14, spikes: true, arms: 1 }, tengOverflow: { rocks: 'stone', n: 14 },
  semudaOverflow: { rocks: 'glass', n: 40, dust: 1 }, dammoOverflow: { rocks: 'stone', n: 12, pool: true, arms: 1 }, chimeraForm: { rocks: 'boulder', n: 34 }
};
const ROCK = { stone: ['#4a443c', .9, 1], boulder: ['#3a3340', .9, 1.7], ember: ['#2a0c08', .8, .8], glass: ['#ffc8ee', .08, .8] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _w = new THREE.Vector3(), _k = new THREE.Vector3(), _t = new THREE.Vector3(), _h = new THREE.Vector3(), _col = new THREE.Color();
// the ink storm of Aaron's pages: black smoke with a burning edge, rising (or turning, v = 1) round whoever stands in the middle of the picture
const ST_V = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const ST_F = `uniform vec3 c0, c1, c2, c3, rt, up, fw; uniform float o, t, v, hot; varying vec3 vD;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .15 + n(p * 8.7) * .07; }
void main(){ vec3 d = normalize(vD); float z = dot(d, fw); vec2 p = vec2(dot(d, rt), dot(d, up)) / (.75 + .35 * max(z, 0.)); float r = length(p), a = atan(p.y, p.x);
  float tw = v * (1.5 / (r + .22) - t * .9); vec2 q = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * p; q = mix(q * vec2(3.4, 2.5) - vec2(0., t * .55), q * vec2(2.1, 6.) , v);
  vec2 w = vec2(fb(q + t * .12), fb(q + 5.2 - t * .1)); float f = fb(q + w * 2.4), e = pow(1. - abs(2. * f - 1.), 9.), b = smoothstep(.46, .74, f), g = smoothstep(.3, .62, fb(q * .55 + 11.));
  float k = a - t * .25 * v; vec4 s = pow(max(vec4(0.), .5 + .5 * cos(vec4(k, k - 1.5708, k - 3.1416, k + 1.5708))), vec4(3.)); s /= s.x + s.y + s.z + s.w; vec3 c = c0 * s.x + c1 * s.y + c2 * s.z + c3 * s.w;
  float near = smoothstep(1.25, .15, r); vec3 col = vec3(.004, .003, .008) + c * b * (.03 + .13 * near) * (.35 + .65 * g) + c * c * near * .1 + (c * .95 + .06) * e * (.1 + .62 * near) * (.25 + .75 * g) * (1. + hot); gl_FragColor = vec4(col, o); }`;
const el = (c, p, h) => { const d = document.createElement('div'); d.className = c; if (h) d.innerHTML = h; p.appendChild(d); return d; };
function sigilTex(bar) { const c = document.createElement('canvas'); c.width = 96; c.height = 192; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.lineWidth = 7; g.beginPath(); g.moveTo(48, 12); g.lineTo(48, 180); g.stroke(); g.beginPath(); g.arc(48, 84, 28, 0, 7); g.stroke(); g.beginPath(); g.arc(48, 84, 7, 0, 7); g.fill(); if (bar) { g.beginPath(); g.moveTo(24, 146); g.lineTo(72, 146); g.stroke(); } return new THREE.CanvasTexture(c); }

export class TfCine {
  constructor(c, q) {
    this.c = c; this.q = q; this.X = EXTRA[q.id] || { rocks: 'stone', n: 16 }; this.t = 0; this.calm = CALM(); const S = this.S = new THREE.Group(), f = c.sim.f(q.s), X = this.X; c.scene.add(S);
    this.P = new THREE.Vector3(f.x, 0, f.z); this.H = f.H || 1.7; this.f = f; this.foe = c.sim.f(1 - q.s); this.foeHid = !!this.foe.hideCine; this.L = q.bd.pre.concat(q.bd.post); this.nPre = q.bd.pre.length; this.rim = FIGHTER_LOOK.rim.clone(); this.cur = [0, 1, 2, 3].map(() => new THREE.Color('#1a1428')); this.kk = 0; this.ov = 0; this.vv = 0;
    const U = this.U = { c0: { value: this.cur[0] }, c1: { value: this.cur[1] }, c2: { value: this.cur[2] }, c3: { value: this.cur[3] }, rt: { value: new THREE.Vector3(1, 0, 0) }, up: { value: new THREE.Vector3(0, 1, 0) }, fw: { value: new THREE.Vector3(0, 0, 1) }, o: { value: 0 }, t: { value: 0 }, v: { value: 0 }, hot: { value: 0 } };
    this.storm = new THREE.Mesh(new THREE.SphereGeometry(7.4, 40, 24), new THREE.ShaderMaterial({ uniforms: U, vertexShader: ST_V, fragmentShader: ST_F, side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false })); this.storm.renderOrder = -2; this.storm.position.set(f.x, this.H * .62, f.z); S.add(this.storm);
    { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(120,120,120,1)'); gr.addColorStop(.14, 'rgba(60,60,60,1)'); gr.addColorStop(.34, 'rgba(14,14,14,.85)'); gr.addColorStop(.6, 'rgba(4,4,4,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      this.floor = new THREE.Mesh(new THREE.CircleGeometry(6.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false })); this.floor.renderOrder = 1; S.add(this.floor); }
    const R = ROCK[X.rocks], glass = X.rocks === 'glass'; this.rock = new THREE.InstancedMesh(glass ? new THREE.OctahedronGeometry(1, 0).scale(.45, 1.5, .3) : new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: R[0], roughness: R[1], metalness: glass ? .3 : 0, flatShading: true, transparent: glass, opacity: glass ? .72 : 1, emissive: q.aura, emissiveIntensity: X.rocks === 'ember' ? .4 : glass ? .35 : .05 }), X.n); this.rock.frustumCulled = false; S.add(this.rock); this.rs = R[2];
    if (X.pool) { this.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#020104', transparent: true, opacity: .94, depthWrite: false })); this.pool.renderOrder = 2; S.add(this.pool); }
    if (X.arms) this.arms = new SpikeRig(S);
    if (X.orbs) this.orbs = X.orbs.map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(k).multiplyScalar(2), toneMapped: false, transparent: true })); S.add(m); return m; });
    if (X.halo) { this.halo = new THREE.Mesh(new THREE.TorusGeometry(1, .012, 6, 96), new THREE.MeshBasicMaterial({ color: '#ff3a3a', toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); S.add(this.halo); }
    if (this.L.some(x => x.g)) { this.sig = new THREE.Sprite(new THREE.SpriteMaterial({ map: sigilTex(q.id === 'pitchBlack'), color: new THREE.Color('#c9a0ff').multiplyScalar(1.6), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.sig.renderOrder = 21; S.add(this.sig); }
    // the arena is behind the storm: its scenery is not drawn while the storm is whole (lights stay, so nothing has to be rebuilt)
    this.hid = []; for (const g of [c.stage && c.stage.group, c.detail && c.detail.group]) if (g) for (const o of g.children) { let lit = false; o.traverse(x => { if (x.isLight) lit = true; }); if (!lit) this.hid.push([o, o.visible]); }
    const d = this.dom = el('cw3d-tfc ' + (q.bd.B.css || ''), c.root, '<i class="b t"></i><i class="b u"></i><i class="p"></i><div class="tx"></div><i class="w"></i><span></span>'); d.lastChild.textContent = matchMedia && matchMedia('(pointer: coarse)').matches ? 'TAP TO SKIP' : 'J / K TO SKIP'; d.style.setProperty('--a', q.aura); this.tx = d.querySelector('.tx');
    requestAnimationFrame(() => d.classList.add('on')); d.addEventListener('pointerdown', ev => { ev.stopPropagation(); if (q.t < q.burst - .05) q.t = q.burst; });
    this.cv = c.renderer.domElement; this.hb = 0; this.idx = -1; this.pa = this.pb = 'stand'; this.pt = 9;
  }
  // which panel is up, and how far through it is
  at(q) {
    const B = q.bd, hush = q.beat === 1 && q.t >= q.burst - q.T.hush; let t = q.beat === 2 ? q.t - q.burst : q.t, i = q.beat === 2 ? this.nPre : 0; const end = q.beat === 2 ? this.L.length : this.nPre;
    while (i < end - 1 && t >= this.L[i].d) t -= this.L[i++].d; return { i, u: cl(t / this.L[i].d), t, hush };
  }
  letter(p, i) {
    this.tx.innerHTML = ''; const B = this.q.bd.B;
    if (p.t) for (const [k, s, w] of p.t) { const b = el(`ln ${k} ${w}`, this.tx); b.appendChild(document.createElement('b')).textContent = s; }
    if (p.x) { const x = el(`sx ${p.x[1]}`, this.tx); x.textContent = p.x[0]; if (p.x[2]) x.style.color = p.x[2]; }
    if (p.n) { const n = el('ti', this.tx); if (B.kan) el('kj', n).textContent = B.kan; el('nm', n).textContent = B.title; if (B.sub) el('sb', n).textContent = B.sub; }
  }
  // the camera of the panel. Fills target / look, returns the follow strength (99 = cut)
  shot(q, f, o, bones, target, look, ob = {}) {
    const { i, u, hush } = this.at(q), p = this.L[i], H = f.H, sd = f.side ? -1 : 1, fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), port = this.c.camera.aspect < 1, C = hush ? 'hush' : p.c, hy = bones.head ? bones.head.getWorldPosition(_t).y + H * .045 : f.y + H * .9, hx = bones.head ? _t.x : f.x, hz = bones.head ? _t.z : f.z, ps = 1 - .1 * ss(u);
    const D = { bust: [.62 + H * .36, -.06, -.12], face: [.4 + H * .24, -.05, -.03], eye: [.28 + H * .18, -.05, -.005], side: [.42 + H * .25, 0, -.03], hush: [.34 + H * .19, -.03, -.02], hand: [.66 + H * .42, -.2, -.17] }[C];
    const cx = D ? hx : f.x, cz = D ? hz : f.z; let a = (p.a === undefined ? (C === 'side' ? 1.25 : C === 'hand' ? -.28 : .22) : p.a) * sd, d, y, ly;
    if (C === 'foe' && o && o.hp > 0) { const h = ob.head ? ob.head.getWorldPosition(_t) : _t.set(o.x, (o.y || 0) + o.H * .88, o.z), dx = f.x - o.x, dz = f.z - o.z, L = Math.max(.01, Math.hypot(dx, dz)), an = -.45 * sd, nx = (dx * Math.cos(an) - dz * Math.sin(an)) / L, nz = (dx * Math.sin(an) + dz * Math.cos(an)) / L; d = (.5 + o.H * .27) * ps * (port ? 1.25 : 1); look.set(h.x, h.y + .04, h.z); target.set(h.x + nx * d, h.y - .06, h.z + nz * d); }
    else {
      if (D) { d = D[0]; y = hy + D[1] * H; ly = hy + D[2] * H; } else if (C === 'top') { d = 1.25 + H * .5; y = H * .42; ly = H * .3; } else if (C === 'wide') { d = 1.5 + H * 1.05; y = .5; ly = H * .56; } else { d = 1.05 + H * .92; y = .2; ly = H * .6; }
      d *= C === 'low' || C === 'wide' ? 1.06 - .1 * ss(u) : ps; if (port) d *= D ? 1.3 : 1.45; a += (u - .5) * .1 * sd;
      const nx = fx * Math.cos(a) - fz * Math.sin(a), nz = fx * Math.sin(a) + fz * Math.cos(a); target.set(cx + nx * d, Math.max(.1, y), cz + nz * d); look.set(cx, ly, cz);
      // room for the words: he stands off centre, away from his bubble
      const w = p.t && p.t[0][2][0]; if (w && !port && !hush) { const m = (w === 'l' ? -1 : 1) * d * .13; target.x += nz * m; target.z -= nx * m; look.x += nz * m; look.z -= nx * m; }
    }
    const id = C + i, cut = this.sid !== id; this.sid = id; return cut ? 99 : .5;
  }
  update(q, dt, f, bones, m, face) {
    const c = this.c, fx = c.fx, X = this.X, H = this.H, P = this.P; this.t += dt; const t = this.t; if (q.beat < 2) P.set(f.x, 0, f.z);
    const { i, u: pu, t: pt, hush } = this.at(q), p = this.L[i], r = q.beat === 2 ? q.t - q.burst : -1, bl = q.T.build - q.T.hush, u = q.beat === 0 ? 0 : cl((q.t - q.T.stir) / Math.max(.1, bl));
    q.hushed = hush; q.u = u;
    if (i !== this.idx) { // a new panel
      this.idx = i; this.letter(p, i); this.pa = this.pb; this.pb = p.p || 'stand'; this.pt = 0; this.k0 = this.kk; this.wipe = 1; this.zap = 0;
      if (i) { c.audio.play('swingHeavy', .35, .7); if (p.x) c.audio.play(p.x[2] ? 'heavy' : 'rumble', .9, 1.1); } if (p.el) { const h = bones.handR || bones.handL; if (h) fx.light(h.getWorldPosition(_v), p.el, 26, p.d); }
    }
    this.pt += dt; q.cin = { a: this.pa, b: this.pb, m: ss(this.pt / (r >= 0 && i === this.nPre ? .16 : .34)), tr: hush ? 0 : r >= 0 ? .02 * Math.max(0, 1 - r) : (.004 + .03 * u), t };
    if (hush && !this.hs) { this.hs = true; this.tx.innerHTML = ''; this.pa = this.pb; this.pb = 'stand'; this.pt = .1; }
    // the lettering runs on the scene's own clock (a CSS animation could stall on a busy phone and leave a panel without its words)
    for (const e of this.tx.children) { const sx = e.classList.contains('sx'), ti = e.classList.contains('ti'), k = this.calm ? 1 : cl((pt - (sx ? .05 : .1)) / (sx ? .2 : ti ? .3 : .14)), b = 1 + (1 - k) * (sx ? .9 : ti ? .35 : -.2) + (sx || ti ? 0 : .06 * Math.sin(k * Math.PI)); e.style.opacity = Math.min(1, k * 1.6); e.style.transform = (sx ? 'rotate(-11deg) skewX(-10deg) ' : '') + `scale(${b.toFixed(3)})`; }
    // ---- the storm. Colours run into each other from panel to panel
    const s = p.s || ['#5a3a8a'], tc = n => s[n % s.length]; for (let n = 0; n < 4; n++) this.cur[n].lerp(_col.set(s.length === 1 ? s[0] : s.length === 2 ? s[n % 2] : tc(n)), Math.min(1, dt * 9)); const ou = c.camera.matrixWorld.elements, U = this.U; U.rt.value.set(ou[0], ou[1], ou[2]); U.up.value.set(ou[4], ou[5], ou[6]); U.fw.value.set(-ou[8], -ou[9], -ou[10]);
    const foeUp = p.c === 'foe' && !hush, last = i === this.L.length - 1, wantO = foeUp ? 0 : hush ? 1 : last ? 1 - ss((pu - .82) / .18) : p.o === undefined ? 1 : p.o + (1 - p.o) * ss(pu * .7); this.ov += (wantO - this.ov) * Math.min(1, dt * (foeUp ? 60 : 12)); this.vv += ((p.v || 0) - this.vv) * Math.min(1, dt * 4);
    U.o.value = this.ov; U.t.value = hush ? U.t.value : U.t.value + dt * (.7 + u * .9 + (r >= 0 ? .8 * Math.max(0, 1 - r) : 0)); U.v.value = this.vv; U.hot.value = r >= 0 ? 1.6 * Math.max(0, 1 - r / .7) : u * .35; this.storm.visible = this.ov > .01; this.storm.position.set(P.x, H * .62, P.z);
    this.floor.position.set(P.x, .018, P.z); this.floor.material.opacity = this.ov; this.floor.material.color.copy(this.cur[0]).lerp(this.cur[2], .5).multiplyScalar(.55).addScalar(.05); const gone = this.ov > .985; if (gone !== this.gone) { this.gone = gone; for (const [o, v] of this.hid) o.visible = gone ? false : v; }
    FIGHTER_LOOK.rim.copy(this.rim).lerp(_col.copy(this.cur[1]).multiplyScalar(hush ? 2.2 : 1.1 - .5 * this.kk), this.ov); this.foe.hideCine = foeUp ? this.foeHid : true;
    // ---- the darkness takes the body
    const k = p.k || 0; this.kk = this.k0 + (k - this.k0) * ss(pu * 1.5); if (r >= 0 && i === this.nPre && pt < dt * 1.5) this.kk = this.k0 = 1; const hd = _h.copy(P).setY(H * .9); if (bones.head) bones.head.getWorldPosition(hd); const sd = f.side ? -1 : 1; _w.set(Math.cos(f.yaw), 0, -Math.sin(f.yaw)).multiplyScalar(sd * 1.6 / H * 1.2); if (m) setDark(m, hush ? .42 : this.kk, hush ? 0 : p.h || 0, this.cur[1], hd, _w);
    if (this.sig) { const F = p.g && r < 0 && face && face(); this.sig.visible = !!F && !hush; if (F) { const a = Math.min(1.3, p.g) * (.85 + .15 * Math.sin(t * 9)); this.sig.position.copy(F.p).addScaledVector(F.u, F.L * .12); this.sig.scale.set(F.L * .1, F.L * .2, 1); this.sig.material.opacity = Math.min(1, a) * cl((F.front - .25) / .3); this.sig.material.rotation = 0; } }
    // ---- the ground lets go: pieces lift, circle and stop dead in the silence; the blast throws them
    const lift = q.beat === 0 ? .1 * ss(q.t / Math.max(.1, q.T.stir)) : 1, spin = hush ? 0 : dt * (.5 + u * 2 + this.vv * 1.5); this.ph = (this.ph || 0) + spin; this.up = r < 0 ? Math.max(this.up || 0, lift * (.12 + .88 * ss(u))) : this.up || 0;
    for (let i = 0; i < X.n; i++) {
      const a = i * 2.39996 + this.ph * (.6 + .5 * rnd(i, 1)), rad = 1.05 + 2.1 * rnd(i, 2), y = this.up * (.25 + 2.7 * rnd(i, 3)) + (hush ? 0 : Math.sin(t * 3 + i) * .04 * this.up), sz = (.035 + .085 * rnd(i, 4)) * this.rs * cl(this.up * 5);
      _v.set(P.x + Math.cos(a) * rad, y, P.z + Math.sin(a) * rad); if (r > 0) { const k = r * (2.4 + 3 * rnd(i, 5)); _v.x += Math.cos(a) * k; _v.z += Math.sin(a) * k; _v.y = Math.max(.04, y + r * (3 + 3 * rnd(i, 6)) - 4 * r * r); }
      _m.compose(_v, _q.setFromEuler(_e.set(a * 2 + i, a * 1.3, i + r * 6 * (r > 0 ? 1 : 0))), _s.setScalar(foeUp || r > 2.2 ? 0 : sz * ss((_v.distanceTo(c.camera.position) - .9) / .9))); this.rock.setMatrixAt(i, _m);
    } this.rock.instanceMatrix.needsUpdate = true;
    // ---- things only this form has
    if (X.spikes) f._tfSpike = r < 0 ? 0 : last ? 1 - ss((pu - .7) / .3) : 1;
    f._tfApart = p.ap ? p.ap * (last ? 0 : Math.min(ss(pu * 3), ss((1 - pu) * 5))) : 0;
    if (this.pool) { const s = r < 0 ? .3 + 2.4 * ss(u * 1.4) : 2.7 * Math.max(0, 1 - r * .35); this.pool.scale.set(s, 1, s); this.pool.position.set(P.x, .024, P.z); }
    if (this.arms) { this.arms.cone.count = this.arms.seg.count = 0; const g = foeUp ? 0 : r < 0 ? ss((u - .12) / .6) : Math.max(0, 1 - Math.max(0, r - 1) * 1.2);
      if (g > .02) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, wob = hush ? 0 : Math.sin(t * 2.4 + i * 1.7) * .2, R0 = 1.25 + .5 * rnd(i, 1), h = (1.3 + 1.2 * rnd(i, 2)) * g; _v.set(P.x + Math.cos(a) * R0 * .5, 0, P.z + Math.sin(a) * R0 * .5); if (Math.sin(a) * Math.cos(f.yaw) + Math.cos(a) * Math.sin(f.yaw) > .25) continue; _w.set(P.x + Math.cos(a + wob) * R0, h * .7, P.z + Math.sin(a + wob) * R0); _k.set(P.x + Math.cos(a + wob * 2.4) * R0 * .75, h * 1.15, P.z + Math.sin(a + wob * 2.4) * R0 * .75); this.arms.leg(_v.clone(), _w.clone(), _k.clone(), .05 * g, 8); }
      for (const x of [this.arms.cone, this.arms.seg]) { x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; } }
    if (this.orbs) this.orbs.forEach((m, i) => { const a = i * Math.PI / 2 + t * (2 + u * 4), R0 = hush ? .3 : 1.7 - .7 * u * u; m.visible = r < 0 && !foeUp && i > -1 && (p.v > 0 || hush); m.position.set(P.x + Math.cos(a) * R0, H * (.6 + .16 * Math.sin(t * 3 + i)), P.z + Math.sin(a) * R0); m.scale.setScalar(.7 * ss((m.position.distanceTo(c.camera.position) - .8) / 1.2) + .001); if (m.visible && Math.random() < .6) fx.add.spawn(m.position, _v.set(0, .3, 0), m.material.color, .14, .35, 0, .4); });
    if (this.halo) { const g = r < 0 ? 0 : ss(r / .3) * (last ? 1 - ss((pu - .75) / .25) : 1); this.halo.visible = g > .01; this.halo.scale.setScalar(H * .62 * (.7 + .3 * g)); this.halo.position.set(P.x - Math.sin(f.yaw) * .55, H * .72, P.z - Math.cos(f.yaw) * .55); this.halo.rotation.y = f.yaw; this.halo.material.opacity = g; }
    // ---- the hand that holds an element, black dust coming off the skin
    if (p.el) { const h = bones.handR || bones.handL; if (h) { h.getWorldPosition(_v); _v.y += .05; for (let n = 0; n < 3; n++) fx.add.spawn(_w.copy(_v).add(_k.set((Math.random() - .5) * .16, Math.random() * .1, (Math.random() - .5) * .16)), _k.set((Math.random() - .5) * .5, .5 + Math.random() * .8, (Math.random() - .5) * .5), _col.set(p.el), .035 + Math.random() * .04, .4, 0, .4); if (Math.random() < .3) fx.bolt(_v.clone(), _w.set(_v.x + (Math.random() - .5) * .7, _v.y + Math.random() * .5, _v.z + (Math.random() - .5) * .7).clone(), p.el, .05, .16); } }
    if (X.dust && r < 0 && !hush && !foeUp) for (let n = 0; n < 2; n++) { const b = bones[['chest', 'spine', 'head', 'handL', 'handR', 'uaL', 'uaR'][Math.floor(Math.random() * 7)]]; if (b) { b.getWorldPosition(_v); fx.norm.spawn(_v.add(_k.set((Math.random() - .5) * .3, Math.random() * .2, (Math.random() - .5) * .3)), _k.set((Math.random() - .5) * .3, .5 + Math.random() * .7, (Math.random() - .5) * .3), _col.set('#07040a'), .03 + Math.random() * .05, 1.1, 0, .5, 2); } }
    // ---- lightning crawling over him where Aaron drew it (z), and at the change
    const z = p.z || (r >= 0 && r < .8 ? 2 : 0); this.zap -= dt; if (z && !hush && !foeUp && this.zap <= 0) { this.zap = z > 1 ? .05 : .1; const b = bones[['chest', 'spine', 'head', 'handL', 'handR', 'faL', 'faR', 'uaL', 'uaR'][Math.floor(Math.random() * 9)]]; if (b) { b.getWorldPosition(_v); _w.set(_v.x + (Math.random() - .5) * 1.1, Math.max(.05, _v.y + (Math.random() - .4) * .9), _v.z + (Math.random() - .5) * 1.1); fx.bolt(_v.clone(), _w.clone(), '#' + _col.copy(this.cur[1]).lerp(_s.set(1, 1, 1) && new THREE.Color('#ffffff'), .35).getHexString(), .1, .22); } }
    if (r >= 0) { for (const [k, at] of [[0, .02], [1, .16], [2, .34]]) if (!(this.wv & 1 << k) && r > at) { this.wv |= 1 << k; fx.pulse(_v.set(P.x, .05, P.z).clone(), k === 1 ? '#ffffff' : q.aura, 3.5 + k * 1.6, .7 + k * .15); if (k) { c.camShake = Math.max(c.camShake, .22); c.audio.play('heavy', .8, .5); } } }
    // ---- heartbeat, faster and faster, then nothing
    if (r < 0 && !hush) { this.hb -= dt; if (this.hb <= 0) { this.hb = q.beat === 0 ? .82 : .66 - u * .34; c.audio.play('heart', q.beat === 0 ? 1 : .8, 1 + u * .12); this.dom.classList.remove('beat'); void this.dom.offsetWidth; this.dom.classList.add('beat'); } }
    if (q.beat === 1 && !hush) { this.rb = (this.rb || 0) - dt; if (this.rb <= 0) { this.rb = .38; c.audio.play('rumble', .2 + .6 * u, .8 + u * .7); } }
    if (r >= 0 && !this.bl) { this.bl = true; c.audio.play('tfBlast', 1, 1); }
    if (hush && !this.hd) { this.hd = true; window.dispatchEvent(new CustomEvent('cw-duck', { detail: { level: 0, ms: (q.T.hush + .1) * 1000 } })); }
    if (!this.dk) { this.dk = true; window.dispatchEvent(new CustomEvent('cw-duck', { detail: { level: .22, ms: (q.end) * 1000 } })); }
    // ---- the picture itself: the held breath in black and white, one inverted frame at the change
    this.cv.style.filter = this.calm ? '' : hush ? 'grayscale(1) contrast(1.35) brightness(1.25)' : r >= 0 && r < .075 ? 'invert(1) grayscale(1) contrast(2)' : '';
    this.dom.classList.toggle('late', r >= 0); this.dom.classList.toggle('open', last && pu > .84);
  }
  end() {
    const c = this.c, f = this.f; f._tfSpike = f._tfApart = 0; this.foe.hideCine = this.foeHid; FIGHTER_LOOK.rim.copy(this.rim); for (const [o, v] of this.hid) o.visible = v; for (const T of c.models || []) for (const m of T) setDark(m, 0); this.cv.style.filter = ''; const d = this.dom; d.classList.remove('on'); setTimeout(() => d.remove(), 450);
    if (this.arms) this.arms.dispose(); c.scene.remove(this.S); this.S.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
}
