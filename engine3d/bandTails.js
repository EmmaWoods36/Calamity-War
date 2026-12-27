// v1.51 Rai's headband tails (Amber: "Rai and his transformations' headbands should move in the wind… and when he jumps and stuff").
// Each tail is a ribbon of points tied to the knot: gravity, air drag against the wind AND against his own movement, so a breeze lifts it, running
// streams it out behind him, falling throws it up over his head, and it settles down his back when he stands still. It stays outside the head,
// neck and back. Joints: SM_Band_Tail<nn>_<k> (tools/mesh3d/band_tails.py). secondary.js owns it; Settings > Character physics scales or stops it.
import * as THREE from 'three';
const RX = /^SM_Band_Tail(\d+)_(\d+)$/, V = () => new THREE.Vector3();
const _a = V(), _b = V(), _c = V(), _d = V(), _w = V(), _r = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _m = new THREE.Matrix4();
const G = 5.6, DRAG = 3.1, HZ = 1 / 120, BEND = Math.cos(58 * Math.PI / 180);
// one wind for everybody: a breeze that comes and goes and slowly turns
export function wind(out, t) {
  const g = 1.75 + .6 * Math.sin(t * .62) + .4 * Math.sin(t * 1.43 + 1.3) + .25 * Math.sin(t * 3.1 + .4), a = .45 + .5 * Math.sin(t * .21);
  return out.set(Math.cos(a) * g, .12 * g, Math.sin(a) * g);
}
export class BandTails {
  static take(joints) { const own = joints.filter(j => RX.test(j.bone.name)); return own.length ? own : null; }
  constructor(joints, caps) {
    this.caps = caps; this.up = 0; this.t = 0; const by = new Map();
    for (const j of joints) { const m = RX.exec(j.bone.name); if (!by.has(m[1])) by.set(m[1], []); by.get(m[1]).push([+m[2], j]); }
    this.tails = [...by.values()].map((L, i) => { L.sort((x, y) => x[0] - y[0]); const bones = L.map(q => q[1].bone), rest = L.map(q => q[1].restQ.clone()), ends = bones.map((b, k) => { const n = b.children.find(c => RX.test(c.name)) || bones[k + 1]; return n ? n.position.clone() : b.position.clone(); });
      return { i, bones, rest, ends, p: [], v: [], home: [], len: [], root: V(), was: V(), on: false }; });
    this.left = 0;
  }
  reset() { for (const T of this.tails) { T.on = false; T.bones.forEach((b, k) => b.quaternion.copy(T.rest[k])); } }
  start(T) {   // hang it from where the model has it
    T.bones.forEach((b, k) => b.quaternion.copy(T.rest[k])); T.bones[0].updateWorldMatrix(true, true); T.bones[0].getWorldPosition(T.root); T.was.copy(T.root); let q = T.root;
    T.bones.forEach((b, k) => { const e = (T.p[k] = T.p[k] || V()).copy(T.ends[k]).applyMatrix4(b.matrixWorld); T.v[k] = (T.v[k] || V()).set(0, 0, 0); T.home[k] = (T.home[k] || V()).copy(e).applyMatrix4(_m.copy(T.bones[0].parent.matrixWorld).invert()); T.len[k] = q.distanceTo(e) || .04; q = e; }); T.size = T.len.reduce((x, y) => x + y, 0); T.on = true;
  }
  kick(v) { for (const T of this.tails) if (T.on) T.v.forEach((q, k) => q.addScaledVector(v, -.4 * (k + 1) / T.v.length)); }
  update(dt, K) {
    if (dt <= 0) return; this.t += Math.min(.05, dt);
    const n = Math.max(1, Math.min(7, Math.round(Math.min(dt, .06) / HZ))), h = Math.min(dt, .06) / n, head = this.caps[0];
    for (const T of this.tails) {
      if (!T.on) this.start(T);
      T.was.copy(T.root); T.bones[0].getWorldPosition(T.root); _a.subVectors(T.root, T.was); if (_a.length() > 1.2) { T.p.forEach(q => q.add(_a)); T.was.copy(T.root); }   // put somewhere else: the tail comes along
      const hr = head ? Math.min(head.r * 1.25, T.root.distanceTo(head.pa) * .97) : 0, N = T.p.length;
      const at = T.at || (T.at = T.p.map(V)); T.bones[0].parent.updateWorldMatrix(true, false); T.home.forEach((q, k) => at[k].copy(q).applyMatrix4(T.bones[0].parent.matrixWorld));   // where the design has it: a soft pull that keeps the tails apart
      const turn = (T.i - (this.tails.length - 1) / 2) * .55, cs = Math.cos(turn), sn = Math.sin(turn);
      const fw = T.fw || (T.fw = V()); if (head) { fw.subVectors(head.pa, T.root).setY(0); if (fw.lengthSq() > 1e-6) fw.normalize(); }   // from the knot towards his face
      for (let s = 1; s <= n; s++) {
        _r.lerpVectors(T.was, T.root, s / n); const t = this.t - (n - s) * h; wind(_w, t + T.i * .9).multiplyScalar(K); _w.set(_w.x * cs - _w.z * sn, _w.y + this.up, _w.x * sn + _w.z * cs);   // each tail catches it a little differently
        { const f = _w.x * fw.x + _w.z * fw.z; if (f > 0) _w.addScaledVector(fw, -f * 1.25); }   // never across his face: a wind from behind only slides past
        for (let k = 0; k < N; k++) {
          const p = T.p[k], v = T.v[k], ph = t * 8.5 - k * 1.25 + T.i * 2.1; _a.subVectors(_w, v); const air = Math.min(9, _a.length()); _b.set(_a.z, 0, -_a.x); if (_b.lengthSq() > 1e-6) _b.normalize();
          v.addScaledVector(_a, 1 - Math.exp(-DRAG * h)); v.y -= G * h; v.addScaledVector(_b.subVectors(at[k], p), Math.min(.4, 15 * h)); _b.set(_a.z, 0, -_a.x); if (_b.lengthSq() > 1e-6) _b.normalize();
          const fl = (.6 + air * 1.5) * (k + 1) / N * K; v.addScaledVector(_b, Math.sin(ph) * fl * h * 4.2); v.y += Math.sin(ph * .83 + 1.7) * fl * h * 2.6;   // the ripple that runs down a flag, stronger the harder the air pulls
          if (v.lengthSq() > 200) v.setLength(14.1); T['o' + k] = (T['o' + k] || V()).copy(p); p.addScaledVector(v, h);
        }
        for (let it = 0; it < 3; it++) {
          let q = _r; for (let k = 0; k < N; k++) { const p = T.p[k], d = _a.subVectors(p, q), l = d.length() || 1e-6, e = (l - T.len[k]) / l; if (k === 0 || it === 2) p.addScaledVector(d, -e); else { p.addScaledVector(d, -e * .5); q.addScaledVector(d, e * .5); } q = p; }
          for (let k = 0; k < N; k++) this.out(T.p[k], head, hr, T.size);
          if (head) for (let k = 0; k < N; k++) { const f = _b.subVectors(T.p[k], T.root).dot(fw), lim = hr * .75; if (f > lim) T.p[k].addScaledVector(fw, lim - f); }   // behind the ears, whatever he does
        }
        // no sharp folds, then the exact lengths
        let q = _r; _c.set(0, 0, 0); for (let k = 0; k < N; k++) { const p = T.p[k]; _a.subVectors(p, q).normalize(); if (k > 0) { const c = _a.dot(_c); if (c < BEND) { _b.copy(_a).addScaledVector(_c, -c); if (_b.lengthSq() < 1e-6) _b.set(0, -1, 0).addScaledVector(_c, _c.y); _b.normalize(); _a.copy(_c).multiplyScalar(BEND).addScaledVector(_b, Math.sqrt(1 - BEND * BEND)); } } p.copy(q).addScaledVector(_a, T.len[k]); _c.copy(_a); q = p; }
        for (let k = 0; k < N; k++) T.v[k].subVectors(T.p[k], T['o' + k]).multiplyScalar(1 / h);
      }
      // turn the joints along the ribbon
      let from = T.root; for (let k = 0; k < N; k++) { const b = T.bones[k]; b.quaternion.copy(T.rest[k]); b.updateMatrixWorld(true); b.getWorldPosition(_a); _b.copy(T.ends[k]).applyMatrix4(b.matrixWorld).sub(_a).normalize(); _d.subVectors(T.p[k], from).normalize(); _q.setFromUnitVectors(_b, _d); b.getWorldQuaternion(_q2).premultiply(_q); b.parent.getWorldQuaternion(_pq); b.quaternion.copy(_pq.invert().multiply(_q2)); b.updateMatrixWorld(true); from = T.p[k]; }
    }
  }
  out(p, head, hr) {
    for (const c of this.caps) {
      const r = (c === head ? hr : c.r) + .008; _a.subVectors(c.pb, c.pa); const l = _a.lengthSq(), u = l < 1e-9 ? 0 : Math.max(0, Math.min(1, _b.subVectors(p, c.pa).dot(_a) / l)); _b.copy(c.pa).addScaledVector(_a, u); _d.subVectors(p, _b); const d = _d.length(); if (d < r && d > 1e-6) p.addScaledVector(_d, (r - d) / d);
    }
  }
}
