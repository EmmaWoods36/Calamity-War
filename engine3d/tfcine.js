// v1.44.0 transformations as a whole sequence (Amber: "more intense, they should have a whole sequence"). fight3d.js keeps the beats, the
// body and the aura; this adds the staging round them: the world goes dark, the ground gives way and lifts, a column of power, camera cuts,
// one silent held breath, then the blast. Every form brings something of its own (EXTRA). Looks only: the fight is held while it plays.
//   beats of q (fight3d updateTfScene): 0 stir, 1 build (its last q.T.hush seconds are the silence), 2 reveal
import * as THREE from 'three';
import { SpikeRig } from './spikes.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => (x = cl(x)) * x * (3 - 2 * x), rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const CALM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// rocks: what lifts off the ground; pool: a black pool spreads and limbs of shadow climb out of it; orbs: things that circle in; grey: colour drains
export const EXTRA = {
  overflow1: { rocks: 'stone', n: 26 }, darkImpulse: { rocks: 'ember', n: 34, grey: .5 }, darkEsplanade: { rocks: 'boulder', n: 40 }, liberation: { rocks: 'ember', n: 30, pulse: '#ff2010' },
  pitchBlack: { rocks: 'stone', n: 26, grey: 1, freeze: true }, elementalBlack: { rocks: 'stone', n: 18, orbs: ['#ff5a1a', '#3ab4ff', '#b8864a', '#9affc8'] },
  rogerOverflow: { rocks: 'stone', n: 22, spikes: true }, tengOverflow: { rocks: 'stone', n: 16, apart: true }, semudaOverflow: { rocks: 'glass', n: 46 }, dammoOverflow: { rocks: 'stone', n: 14, pool: true, grey: .6 },
  chimeraForm: { rocks: 'boulder', n: 30 }
};
const ROCK = { stone: ['#4a443c', .9, 1], boulder: ['#3a3340', .9, 1.9], ember: ['#2a0c08', .8, .9], glass: ['#ffc8ee', .08, .8] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _w = new THREE.Vector3(), _k = new THREE.Vector3(), _t = new THREE.Vector3();
const BEAM_V = 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
const BEAM_F = 'uniform vec3 color; uniform float o; uniform float t; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.4); float s = .72 + .28 * sin(vU.x * 50. + vU.y * 26. - t * 30.) * sin(vU.x * 19. - vU.y * 60. - t * 44.); gl_FragColor = vec4(color * (1. + e * 1.3) * s, o * e * (1. - smoothstep(.55, 1., vU.y))); }';

export class TfCine {
  constructor(c, q) {
    this.c = c; this.q = q; this.X = EXTRA[q.id] || { rocks: 'stone', n: 20 }; this.t = 0; this.calm = CALM(); const S = this.S = new THREE.Group(), f = c.sim.f(q.s), X = this.X; c.scene.add(S);
    this.P = new THREE.Vector3(f.x, 0, f.z); this.H = f.H || 1.7;
    // the dark: a shell round the fighter, so he stands in his own pool of light
    this.dark = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 20), new THREE.MeshBasicMaterial({ color: q.dark ? '#030206' : '#07060c', side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.dark.position.set(f.x, .4, f.z); this.dark.renderOrder = 3; S.add(this.dark);
    { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(4,3,8,.25)'); gr.addColorStop(.3, 'rgba(4,3,8,.9)'); gr.addColorStop(1, 'rgba(4,3,8,1)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);   // ...and the ground goes dark round his feet
      this.floor = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false })); this.floor.renderOrder = 1; S.add(this.floor); }
    const beam = (r, col) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 26, 28, 1, true).translate(0, 13, 0), new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(col).multiplyScalar(1.1) }, o: { value: 0 }, t: { value: 0 } }, vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.copy(this.P); m.frustumCulled = false; S.add(m); return m; };
    this.beam = beam(1, q.aura); this.core = beam(.42, '#ffffff');
    const R = ROCK[X.rocks], glass = X.rocks === 'glass'; this.rock = new THREE.InstancedMesh(glass ? new THREE.OctahedronGeometry(1, 0).scale(.45, 1.5, .3) : new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: R[0], roughness: R[1], metalness: glass ? .3 : 0, flatShading: true, transparent: glass, opacity: glass ? .72 : 1, emissive: q.aura, emissiveIntensity: X.rocks === 'ember' ? .4 : glass ? .35 : .04 }), X.n); this.rock.frustumCulled = false; this.rock.castShadow = !glass; S.add(this.rock); this.rs = R[2];
    if (X.pool) { this.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#020104', transparent: true, opacity: .94, depthWrite: false })); this.pool.position.set(f.x, .022, f.z); this.pool.renderOrder = 2; S.add(this.pool); this.arms = new SpikeRig(S); }
    if (X.orbs) this.orbs = X.orbs.map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(k).multiplyScalar(2), toneMapped: false, transparent: true })); S.add(m); return m; });
    const d = this.dom = document.createElement('div'); d.className = 'cw3d-tfc'; d.innerHTML = `<i class="b t"></i><i class="b u"></i><i class="v"></i><i class="p"></i><span>${matchMedia && matchMedia('(pointer: coarse)').matches ? 'TAP TO SKIP' : 'J / K TO SKIP'}</span>`; d.style.setProperty('--a', q.aura); c.root.appendChild(d);
    requestAnimationFrame(() => d.classList.add('on')); d.addEventListener('pointerdown', ev => { ev.stopPropagation(); if (q.t < q.burst - .05) q.t = q.burst; });
    this.cv = c.renderer.domElement; this.hb = 0;
  }
  // camera: a list of cuts. Fills target / look, returns the follow strength (1 = cut)
  shot(q, f, o, bones, target, look, ob = {}) {
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), sd = f.side ? -1 : 1, H = f.H, u0 = q.t / Math.max(.1, q.T.stir), hy = bones.head ? bones.head.getWorldPosition(_t).y : f.y + H * .9;
    const at = (ang, d, y, ly) => { const a = ang * sd; target.set(f.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, Math.max(.12, y), f.z + (fx * Math.sin(a) + fz * Math.cos(a)) * d); look.set(f.x, ly, f.z); };
    let id, u;
    if (q.beat === 0) {
      if (u0 < .5) { id = 'eyes'; u = u0 / .5; at(.32, (.62 + H * .16) * (1 - u * .16), hy + .02, hy + .01); }
      else if (u0 < .74) { id = 'feet'; u = (u0 - .5) / .24; at(1.15 - u * .15, 1.25, .16, .26 + u * .12); }
      else if (o && o.hp > 0 && Math.hypot(o.x - f.x, o.z - f.z) > 1) { id = 'foe'; u = (u0 - .74) / .26; const dx = f.x - o.x, dz = f.z - o.z, L = Math.hypot(dx, dz), a = .5 * sd, nx = (dx * Math.cos(a) - dz * Math.sin(a)) / L, nz = (dx * Math.sin(a) + dz * Math.cos(a)) / L, d = 1.25 + u * .12; _t.set(o.x, (o.y || 0) + o.H * .84, o.z); if (ob.head) { ob.head.getWorldPosition(_t); _t.y += .06; } look.copy(_t); target.set(_t.x + nx * d, _t.y - .12, _t.z + nz * d); }
      else { id = 'rise'; u = (u0 - .74) / .26; at(.8, 1.5 + H * .4, H * .3, H * .6); }
    } else if (q.beat === 1) {
      const w = q.t - q.T.stir, len = q.T.build - q.T.hush, b = cl(w / Math.max(.1, len));
      if (w >= len) { id = 'hush'; u = (w - len) / Math.max(.05, q.T.hush); at(.12, (.7 + H * .18) - u * .06, hy, hy); }
      else if (!q.T.stir) { id = 'short'; u = b; at(1.35 - u * .55, 1.7 + H * .45 - u * .3, hy - H * .15, hy - H * .2); }
      else if (b < .25) { id = 'low'; u = b / .25; at(.75 - u * .12, 1.5 + H * .5 - u * .35, .2, H * .62); }
      else if (b < .42 && bones.handR) { id = 'fist'; u = (b - .25) / .17; const h = (f.side ? bones.handL || bones.handR : bones.handR).getWorldPosition(_t).clone(); at(1.0, 1, h.y, h.y); target.sub(look).setLength(.62 + H * .1).add(h); target.y = h.y + .05; look.copy(h); }
      else if (b < .64) { id = 'above'; u = (b - .42) / .22; at(1.9 + u * .5, 2.3, 4.6 - u * .5, .5); }
      else { id = 'orbit'; u = (b - .64) / .36; at(-.9 + u * 3.1, 1.75 + H * .5 - u * .35, H * (.35 + u * .25), H * .6); }
    } else {
      const b = cl((q.t - q.burst) / Math.max(.1, q.T.reveal));
      if (q.T.stir && b < .34) { id = 'far'; u = b / .34; at(1.25, 5 + u * .9, .5, 1.5 + u * .2); }
      else if (b < .72 || !q.T.stir) { id = 'hero'; u = (b - .34) / .38; at(1.05 - u * .25, 1.6 + H * .72 + u * .3, .22 + u * .2, H * .62); }
      else { id = 'stare'; u = (b - .72) / .28; at(.36, (.8 + H * .22) * (1 - u * .1), hy - .26, hy + .01); }
    }
    const cut = this.sid !== id; this.sid = id; return cut ? 99 : id === 'orbit' || id === 'above' ? .5 : .28;
  }
  update(q, dt, f, bones) {
    const c = this.c, fx = c.fx, X = this.X, H = this.H; this.t += dt; const t = this.t, P = this.P; if (q.beat < 2) P.set(f.x, 0, f.z);
    const bl = q.T.build - q.T.hush, w = q.t - q.T.stir, u = q.beat === 0 ? 0 : cl(w / Math.max(.1, bl)), hush = q.beat === 1 && w >= bl, r = q.beat === 2 ? q.t - q.burst : -1, stir = q.T.stir ? cl(q.t / (q.T.stir * .8)) : 1;
    q.hushed = hush; q.u = u;
    // ---- light and dark
    this.dark.position.set(P.x, .4, P.z); this.dark.material.opacity = r < 0 ? (hush ? .98 : .8 * ss(stir) + .14 * u) : .95 - .15 * ss((r - q.T.reveal * .55) / (q.T.reveal * .2)) - .8 * ss((r - q.T.reveal * .88) / (q.T.reveal * .12)); this.dark.scale.setScalar(this.sid === 'far' ? 2.4 : this.sid === 'above' ? 1.5 : 1); this.dark.visible = this.dark.material.opacity > .01 && this.sid !== 'foe';
    this.floor.position.set(P.x, .018, P.z); this.floor.material.opacity = this.dark.visible ? this.dark.material.opacity * .8 : 0;
    const B = this.beam.material.uniforms, C = this.core.material.uniforms; B.t.value = C.t.value = t; this.beam.position.copy(P); this.core.position.copy(P);
    if (r < 0) { const k = hush ? 0 : u; B.o.value = k * (.16 + .22 * k) * (.8 + .2 * Math.sin(t * 38)); this.beam.scale.set(.55 + .35 * k, 1, .55 + .35 * k); C.o.value = 0; }
    else { const g = 1 - Math.pow(1 - cl(r / .16), 3), out = 1 - ss((r - q.T.reveal * .34) / (q.T.reveal * .34)); B.o.value = 1.15 * g * out; C.o.value = (r < .3 ? .9 : .55) * g * out; const s = (.7 + 1.1 * g) * (.35 + .65 * out) * (1 + .05 * Math.sin(t * 60)); this.beam.scale.set(s, 1, s); this.core.scale.set(s, 1, s); }
    // ---- the ground lets go: pieces lift, circle and stop dead in the silence; the blast throws them
    const lift = q.beat === 0 ? .1 * ss((q.t / Math.max(.1, q.T.stir) - .45) / .5) : 1, spin = hush || (X.freeze && u > .55) ? 0 : dt * (.5 + u * 2.6); this.ph = (this.ph || 0) + spin; this.up = r < 0 ? Math.max(this.up || 0, lift * (.12 + .88 * ss(u))) : this.up || 0;
    for (let i = 0; i < X.n; i++) {
      const a = i * 2.39996 + this.ph * (.6 + .5 * rnd(i, 1)), rad = .75 + 1.9 * rnd(i, 2), y = this.up * (.25 + 2.7 * rnd(i, 3)) + (hush ? 0 : Math.sin(t * 3 + i) * .04 * this.up), sz = (.035 + .085 * rnd(i, 4)) * this.rs * cl(this.up * 5);
      _v.set(P.x + Math.cos(a) * rad, y, P.z + Math.sin(a) * rad); if (r > 0) { const k = r * (7 + 6 * rnd(i, 5)); _v.x += Math.cos(a) * k; _v.z += Math.sin(a) * k; _v.y = Math.max(.04, y + r * (4 + 3 * rnd(i, 6)) - 7 * r * r); }
      _m.compose(_v, _q.setFromEuler(_e.set(a * 2 + i, a * 1.3, i + r * 6 * (r > 0 ? 1 : 0))), _s.setScalar(r > 1.6 ? 0 : sz * ss((_v.distanceTo(c.camera.position) - .7) / .9))); this.rock.setMatrixAt(i, _m);
    } this.rock.instanceMatrix.needsUpdate = true;
    // ---- things only this form has
    if (X.spikes) f._tfSpike = r < 0 ? (u < .3 || hush ? (hush ? 1 : 0) : ss((u - .3) / .2)) : r < q.T.reveal * .75 ? 1 : 0;
    if (X.apart) f._tfApart = r < 0 ? (hush ? 0 : .62 * ss((u - .12) / .5) * (1 - ss((u - .9) / .1))) : Math.max(0, 1 - r / .12);
    if (this.pool) { const s = r < 0 ? .2 + 2.7 * ss(Math.max(u, stir * .15)) : 2.9 * Math.max(0, 1 - r * .8); this.pool.scale.set(s, 1, s); this.pool.position.set(P.x, .022, P.z); this.arms.cone.count = this.arms.seg.count = 0; const g = r < 0 ? ss((u - .15) / .6) : Math.max(0, 1 - r * 2.2);
      if (g > .02) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, wob = hush ? 0 : Math.sin(t * 2.4 + i * 1.7) * .16, R0 = 1.5 + .5 * rnd(i, 1), h = (1.3 + 1.3 * rnd(i, 2)) * g; _v.set(P.x + Math.cos(a) * R0, 0, P.z + Math.sin(a) * R0); _w.set(P.x + Math.cos(a + wob) * R0 * 1.15, h * .75, P.z + Math.sin(a + wob) * R0 * 1.15); _k.set(P.x + Math.cos(a + wob * 2) * R0 * .45, h, P.z + Math.sin(a + wob * 2) * R0 * .45); this.arms.leg(_v.clone(), _w.clone(), _k.clone(), .07 * g, 8); }
      for (const x of [this.arms.cone, this.arms.seg]) { x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; } }
    if (this.orbs) this.orbs.forEach((m, i) => { const a = i * Math.PI / 2 + t * (2 + u * 5), R0 = hush ? .12 : 1.5 - 1.1 * u * u; m.visible = r < 0 && (u > .03 || hush); m.scale.setScalar(.7 * ss((m.position.distanceTo(c.camera.position) - .8) / 1.2) + .001); m.position.set(P.x + Math.cos(a) * R0, H * (.6 + .16 * Math.sin(t * 3 + i)), P.z + Math.sin(a) * R0); if (m.visible && Math.random() < .7) fx.add.spawn(m.position, _v.set(0, .3, 0), m.material.color, .16, .35, 0, .4); });
    // ---- lightning out of the sky, harder and harder
    if (q.beat === 1 && !hush && u > .3 && Math.random() < dt * (3 + u * 13)) { const a = Math.random() * 6.28, d = 1.1 + Math.random() * 2; _v.set(P.x + Math.cos(a) * d * 1.6, 9, P.z + Math.sin(a) * d * 1.6); _w.set(P.x + Math.cos(a) * d, .03, P.z + Math.sin(a) * d); fx.bolt(_v.clone(), _w.clone(), q.aura, .16, 1.1); fx.light(_w, q.aura, 40, .14); fx.crack(_w, q.aura, .8, .5); if (t - (this.zt || 0) > .28) { this.zt = t; c.audio.play('heavy', .4, .6); } }
    if (r >= 0) { for (const [k, at] of [[0, .02], [1, .16], [2, .34]]) if (!(this.wv & 1 << k) && r > at) { this.wv |= 1 << k; fx.pulse(_v.set(P.x, .05, P.z).clone(), k === 1 ? '#ffffff' : q.aura, 5 + k * 2.5, .7 + k * .15); if (k) { c.camShake = Math.max(c.camShake, .3); c.audio.play('heavy', .8, .5); } }
      if (r < q.T.reveal * .5 && Math.random() < .8) { const a = Math.random() * 6.28; fx.add.spawn(_v.set(P.x + Math.cos(a) * .7, Math.random() * 2, P.z + Math.sin(a) * .7), _w.set(Math.cos(a), 6 + Math.random() * 6, Math.sin(a)), this.beam.material.uniforms.color.value, .1, .6, 0, .2); } }
    // ---- heartbeat, faster and faster, then nothing
    if (r < 0 && !hush) { this.hb -= dt; if (this.hb <= 0) { this.hb = q.beat === 0 ? .82 : .62 - u * .36; c.audio.play('heart', q.beat === 0 ? 1 : .8, 1 + u * .12); this.dom.classList.remove('beat'); void this.dom.offsetWidth; this.dom.classList.add('beat'); } }
    if (q.beat === 1 && !hush) { this.rb = (this.rb || 0) - dt; if (this.rb <= 0) { this.rb = .38; c.audio.play('rumble', .25 + .75 * u, .8 + u * .7); } }
    if (r >= 0 && !this.bl) { this.bl = true; c.audio.play('tfBlast', 1, 1); }
    if (hush && !this.hs) { this.hs = true; window.dispatchEvent(new CustomEvent('cw-duck', { detail: { level: 0, ms: (q.T.hush + .1) * 1000 } })); }
    if (!this.dk) { this.dk = true; window.dispatchEvent(new CustomEvent('cw-duck', { detail: { level: .22, ms: (q.end) * 1000 } })); }
    // ---- the picture itself: colour drains, the held breath, one inverted frame on the blast
    const g = (X.grey || 0) * u; this.cv.style.filter = this.calm ? '' : hush ? 'grayscale(1) contrast(1.35) brightness(.8)' : r >= 0 && r < .075 ? 'invert(1) grayscale(1) contrast(2)' : r < 0 && g > .02 ? `grayscale(${g.toFixed(2)})` : '';
    this.dom.classList.toggle('late', r >= 0);
  }
  end() {
    const f = this.c.sim.f(this.q.s); f._tfSpike = f._tfApart = 0; this.cv.style.filter = ''; const d = this.dom; d.classList.remove('on'); setTimeout(() => d.remove(), 450);
    if (this.arms) this.arms.dispose(); this.c.scene.remove(this.S); this.S.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
}
