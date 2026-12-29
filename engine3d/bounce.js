// v1.57 (Amber: "Where are the jiggle physics. Not seeing enough jiggles"): a real spring for the chest of CONFIRMED ADULT WOMEN only.
// The old motion was 1 to 3 mm. This one lags behind the body and settles with a few bounces when she walks, jumps, lands, swings or is hit.
// Never created by itself: secondary.js hands bones over only after chestPhysicsAllowed(), and only bones a model marks with CW_Bounce.
import * as THREE from 'three';
const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _va = new THREE.Vector3(), _at = new THREE.Vector3(), _u = new THREE.Vector3();
export class Bounce {
  constructor(bones, H, opts = {}) {
    this.H = H; this.o = Object.assign({ hz: 2.7, damping: .15, max: .021, gain: .72 }, opts);
    this.b = bones.map((bone, i) => ({ bone, rest: bone.position.clone(), p: new THREE.Vector3(), v: new THREE.Vector3(), last: new THREE.Vector3(), init: false, w: 2 * Math.PI * this.o.hz * (i ? 1.05 : .97), z: this.o.damping * (i ? 1.08 : .96), off: new THREE.Vector3() }));
  }
  reset() { for (const s of this.b) { s.bone.position.copy(s.rest); s.init = false; s.off.set(0, 0, 0); } }
  update(dt, K, kick) {
    if (!(K > 0) || !(dt > 0)) { this.reset(); return; }
    const max = this.o.max * this.H * Math.min(1.35, K), T = Math.min(dt, .05), n = Math.max(1, Math.ceil(T * 180)), h = T / n;
    for (const s of this.b) {
      const b = s.bone; b.position.copy(s.rest); if (b.parent) b.parent.updateWorldMatrix(true, false); b.updateMatrixWorld(true); b.getWorldPosition(_a);
      if (!s.init || _a.distanceTo(s.last) > .7) { s.p.copy(_a); s.v.set(0, 0, 0); s.last.copy(_a); s.init = true; continue; }
      _va.copy(_a).sub(s.last).divideScalar(T); if (kick && kick.lengthSq() > 0) s.v.addScaledVector(kick, -.35);
      for (let i = 1; i <= n; i++) { _at.copy(s.last).lerp(_a, i / n); _d.copy(_at).sub(s.p); s.v.addScaledVector(_d, s.w * s.w * h).addScaledVector(_u.copy(s.v).sub(_va), -Math.min(.9, 2 * s.z * s.w * h)); s.p.addScaledVector(s.v, h);
        _d.copy(s.p).sub(_at); const L = _d.length(), lim = max * 2.2; if (L > lim) { s.p.copy(_at).addScaledVector(_d, lim / L); _d.divideScalar(L); const out = _u.copy(s.v).sub(_va).dot(_d); if (out > 0) s.v.addScaledVector(_d, -out); } }
      s.last.copy(_a); _d.copy(s.p).sub(_a).multiplyScalar(this.o.gain);
      // mostly up and down; less to the sides and front, hardly any into the body
      b.parent.getWorldQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(_q); const y = _d.y; _d.y = 0; const fw = _d.dot(_f); _d.multiplyScalar(.45); if (fw < 0) _d.addScaledVector(_f, -fw * .3); _d.y = y;
      const L = _d.length(); if (L > 1e-7) _d.multiplyScalar(max * Math.tanh(L / max) / L);
      s.off.copy(_d); b.position.copy(b.parent.worldToLocal(_u.copy(_a).add(_d))); b.updateMatrixWorld(true);
    }
  }
}
