// v1.28.5 forearm clearance for a dancer on a particular take (Amber, 2026-12-14: Michelle's forearm sank into her chest
// on the cross-body move of Hip-Hop 3).
//
// Checked before changing anything: the same take on Miwa stays clear, and Michelle's other dances (Hip-Hop 1) keep her
// hands at least ~9 cm in front of the chest bone. Only this pairing crosses the forearm right at bust height, about
// 4-5 cm in front of the chest bone, which is inside her chest. So the rig and weights stay as they are and this only
// corrects this take: after the take is posed each frame, if a forearm (elbow-to-wrist) or hand is in front of the torso
// at chest height but closer than the clearance, the shoulder swings that arm forward just enough to clear it, and the
// elbow opens a little so the hand doesn't drop into the waist instead. The correction fades in and out with the
// overlap, so nothing pops; outside the overlap the take plays exactly as authored.
//
// Coordinates are in the chest bone's own space (the same space the numbers above were measured in): +x forward,
// +y up, z across the body.
import * as THREE from 'three';

const RULES = {
  michelle: { hip_hop_dancing_2: { clear: .105, yMin: -.035, yMax: .145, zMax: .14, elbow: .35 } },
};

const _inv = new THREE.Matrix4(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _w = new THREE.Quaternion();
const _worst = new THREE.Vector3(), _fwd = new THREE.Vector3(), _arm = new THREE.Vector3();
const _axis = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3();

export const report = { pre: {}, post: {}, ang: {} };   // QA: the last frame's numbers
let enabled = true; export function setClearance(on) { enabled = !!on; }   // QA: before / after comparisons
export function hasClearance(id, clip) { return !!(RULES[id] && RULES[id][clip]); }

// deficit of one arm: how far (chest units) the worst sample sits inside the clearance zone, weighted by how deep in
// the chest-height band it is
function deficit(B, s, R) {
  const fa = B['fa' + s], h = B['hand' + s]; if (!fa || !h) return 0;
  fa.getWorldPosition(_e); h.getWorldPosition(_h);
  let worst = 0;
  for (const t of [.35, .6, .85, 1]) {
    _p.copy(_e).lerp(_h, t).applyMatrix4(_inv);
    if (Math.abs(_p.z) > R.zMax || _p.x < -.03) continue;
    const band = Math.min(1, Math.max(0, (_p.y - R.yMin) / .03), Math.max(0, (R.yMax - _p.y) / .03));
    const lat = Math.min(1, Math.max(0, (R.zMax - Math.abs(_p.z)) / .03));
    const v = (R.clear - _p.x) * band * lat;
    if (v > worst) { worst = v; _worst.copy(_e).lerp(_h, t); }
  }
  return worst;
}

// rotate a bone by `angle` around a world-space axis (keeps the bone's parent chain untouched)
function rotateWorld(bone, axisWorld, angle) {
  bone.parent.getWorldQuaternion(_pq);
  _w.setFromAxisAngle(axisWorld, angle);
  _q.copy(_pq).invert().multiply(_w).multiply(_pq);
  bone.quaternion.premultiply(_q);
  bone.updateMatrixWorld(true);
}

export function applyClearance(model, id, clip) {
  const R = enabled && RULES[id] && RULES[id][clip]; if (!R) return;
  const B = model.userData.glb && model.userData.glb.B; if (!B || !B.chest) return;
  model.updateMatrixWorld(true);
  _inv.copy(B.chest.matrixWorld).invert();
  for (const s of ['L', 'R']) {
    const ua = B['ua' + s], fa = B['fa' + s]; if (!ua || !fa) continue;
    let d = deficit(B, s, R); report.pre[s] = d; report.post[s] = d; report.ang[s] = 0; if (d <= 0) continue;
    // swing the upper arm so the worst point moves straight forward (chest +x): the axis is perpendicular to the
    // shoulder->point line and the chest's forward direction. A few small re-measured steps, since the point moves on
    // an arc around the shoulder; a step that doesn't help is undone and the loop stops.
    const scale = B.chest.matrixWorld.getMaxScaleOnAxis();   // chest units -> world
    _fwd.set(1, 0, 0).transformDirection(B.chest.matrixWorld).normalize();
    let ang = 0;
    for (let it = 0; it < 5 && d > .002; it++) {
      ua.getWorldPosition(_s); _arm.copy(_worst).sub(_s); const lever = Math.max(.05, _arm.length());
      _axis.crossVectors(_arm, _fwd); if (_axis.lengthSq() < 1e-8) break; _axis.normalize();
      const step = Math.min(.25, (d * scale + .006 * scale) / lever);
      rotateWorld(ua, _axis, step); model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert();
      const after = deficit(B, s, R);
      if (after >= d) { rotateWorld(ua, _axis, -step); model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert(); deficit(B, s, R); break; }
      ang += step; d = after;
      if (ang > .6) break;
    }
    report.post[s] = d; report.ang[s] = ang;
    // the elbow opens a little in proportion, so the forearm comes away from the body instead of the hand tucking in
    if (R.elbow && ang > .02) {
      _a.set(0, 1, 0).transformDirection(B.chest.matrixWorld).normalize();
      ua.getWorldPosition(_s); fa.getWorldPosition(_e); B['hand' + s].getWorldPosition(_h);
      const bend = _axis.clone().crossVectors(_e.clone().sub(_s), _h.clone().sub(_e)).normalize();
      if (bend.lengthSq() > .5) {
        const before = deficit(B, s, R);
        rotateWorld(fa, bend, -ang * R.elbow);
        model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert();
        if (deficit(B, s, R) > before) { rotateWorld(fa, bend, 2 * ang * R.elbow); model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert(); }
      }
    }
  }
}
