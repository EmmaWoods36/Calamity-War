// v1.28.5 forearm clearance for a dancer (Amber, 2026-12-14: Michelle's forearms went through her chest on Hip-Hop 3).
//
// First pass (bone-based, Hip-Hop 3 only) wasn't enough: Amber still saw the arms going through. So this version measures
// the body itself. When a dancer with a rule is first posed, her torso surface is sampled from the skinned mesh (every
// vertex that isn't driven by an arm), in the chest bone's space, into a small height map: for each (height, across)
// cell, how far forward the front of the body reaches and how far back the back does. Each frame, points along each
// forearm and hand are tested against that map with the forearm's own thickness; any point inside (or touching) the
// body pushes the shoulder forward, a few re-measured steps, just far enough to clear it. Outside an overlap nothing
// changes, and the correction grows and shrinks with the overlap, so there is no pop.
//
// Scope: per dancer, per take. Michelle's dances are all checked (the map tells us where she actually overlaps); the
// rig and skin weights are untouched.
//
// Chest-bone space: +x forward, +y up, z across the body (measured on Michelle, Miwa and Rai).
import * as THREE from 'three';

const RULES = {
  michelle: { '*': { radius: .045, margin: .012, maxAng: 1.0 } },
};
// v1.28.19 (Amber: "everybody who moves their arms ... their arms go through their boobs"): every dancer gets the same
// check Michelle has. It measures each body's own torso, so it only acts where a forearm actually sinks into the front of
// that body; anyone with nothing in the way is untouched.
const DEFAULT_RULE = { '*': { radius: .045, margin: .012, maxAng: 1.0 } };

const ARM = /arm|elbow|hand|wrist|finger|thumb|index|middle|ring|pinky|clav|shoulder/i;
const CELL = .02;   // chest units
const _inv = new THREE.Matrix4(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _w = new THREE.Quaternion();
const _axis = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3(), _tip = new THREE.Vector3();
const _worst = new THREE.Vector3(), _fwd = new THREE.Vector3(), _arm = new THREE.Vector3();

export const report = { pre: {}, post: {}, ang: {} };   // QA: the last frame's numbers (world metres)
let enabled = true; export function setClearance(on) { enabled = !!on; }   // QA: before / after comparisons
export function ruleFor(id, clip) { const r = RULES[id] || (id ? DEFAULT_RULE : null); return r ? (r[clip] || r['*'] || null) : null; }

// the torso map, built once per model from the skinned mesh in its current pose
function buildMap(model, B) {
  const map = new Map(), rows = new Map(); let n = 0;
  model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert();
  model.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible || !o.geometry || !o.geometry.attributes.skinIndex) return;
    const g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    const armBone = bones.map(b => ARM.test(b.name || ''));
    const step = pos.count > 60000 ? 2 : 1;
    for (let i = 0; i < pos.count; i += step) {
      let wArm = 0; for (let k = 0; k < 4; k++) if (armBone[si.getComponent(i, k)]) wArm += sw.getComponent(i, k);
      if (wArm > .2) continue;
      o.getVertexPosition(i, _v); _v.applyMatrix4(o.matrixWorld).applyMatrix4(_inv);
      if (_v.y < -.2 || _v.y > .32 || Math.abs(_v.z) > .35) continue;   // chest and belly (arms at the hips are left alone)
      const key = Math.round(_v.y / CELL) * 1000 + Math.round(_v.z / CELL);
      const c = map.get(key); if (!c) map.set(key, [_v.x, _v.x]); else { if (_v.x > c[0]) c[0] = _v.x; if (_v.x < c[1]) c[1] = _v.x; }
      const ry = Math.round(_v.y / CELL), w = rows.get(ry); if (!w) rows.set(ry, [_v.z, _v.z]); else { if (_v.z < w[0]) w[0] = _v.z; if (_v.z > w[1]) w[1] = _v.z; }
      n++;
    }
  });
  map.rows = rows;
  return n > 200 ? map : null;
}
function cellAt(map, p) {   // front / back of the body at this height and position across (the cell and the ones above / below)
  const y0 = Math.round(p.y / CELL), z0 = Math.round(p.z / CELL); let f = -Infinity, b = Infinity;
  for (let dy = -1; dy <= 1; dy++) { const c = map.get((y0 + dy) * 1000 + z0); if (c) { if (c[0] > f) f = c[0]; if (c[1] < b) b = c[1]; } }
  return f > -Infinity ? [f, b] : null;
}
// how deep (chest units) the deepest forearm / hand point is inside the body, including the forearm's thickness
function deficit(B, s, R, map, scale) {
  const fa = B['fa' + s], h = B['hand' + s]; if (!fa || !h) return 0;
  fa.getWorldPosition(_e); h.getWorldPosition(_h); _tip.copy(_h).sub(_e).multiplyScalar(.45).add(_h);   // fingers past the wrist
  const r = (R.radius + R.margin) / scale;
  let worst = 0;
  for (const t of [.15, .3, .45, .6, .75, .9, 1, 1.25, 1.45]) {
    if (t <= 1) _p.copy(_e).lerp(_h, t); else _p.copy(_h).lerp(_tip, (t - 1) / .45);
    _v.copy(_p).applyMatrix4(_inv);
    const c = cellAt(map, _v); if (!c) continue;
    const [front, back] = c;
    // only the front of the body: a forearm beside the ribs or behind the back is not what shows as "through her chest"
    const w = map.rows.get(Math.round(_v.y / CELL)); if (!w || _v.z < w[0] + r || _v.z > w[1] - r) continue;
    if (_v.x < back + (front - back) * .55) continue;
    const d = front + r - _v.x;                         // > 0: inside, or closer to the front than the forearm is thick
    if (d > worst) { worst = d; _worst.copy(_p); }
  }
  return worst;
}
function rotateWorld(bone, axisWorld, angle) {
  bone.parent.getWorldQuaternion(_pq);
  _w.setFromAxisAngle(axisWorld, angle);
  _q.copy(_pq).invert().multiply(_w).multiply(_pq);
  bone.quaternion.premultiply(_q);
  bone.updateMatrixWorld(true);
}

export function applyClearance(model, id, clip) {
  const R = enabled && ruleFor(id, clip); if (!R) return false;
  const B = model.userData.glb && model.userData.glb.B; if (!B || !B.chest) return false;
  const G = model.userData.glb;   // one torso map per body (a transformation's model gets its own)
  if (G.torsoMap === undefined) G.torsoMap = buildMap(model, B);
  const map = G.torsoMap; if (!map) return false;
  model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert();
  const scale = B.chest.matrixWorld.getMaxScaleOnAxis();
  _fwd.set(1, 0, 0).transformDirection(B.chest.matrixWorld).normalize();
  let moved = false;
  for (const s of ['L', 'R']) {
    const ua = B['ua' + s]; if (!ua || !B['fa' + s]) continue;
    let d = deficit(B, s, R, map, scale); report.pre[s] = d * scale; report.post[s] = d * scale; report.ang[s] = 0; if (d <= 0) continue;
    // swing the upper arm so the deepest point moves straight forward (axis: perpendicular to shoulder->point and the
    // chest's forward); small re-measured steps since the point moves on an arc; a step that doesn't help is undone
    let ang = 0;
    for (let it = 0; it < 10 && d > .001; it++) {
      ua.getWorldPosition(_s); _arm.copy(_worst).sub(_s); const lever = Math.max(.05, _arm.length());
      _axis.crossVectors(_arm, _fwd); if (_axis.lengthSq() < 1e-8) break; _axis.normalize();
      const step = Math.min(.2, (d * scale + .004) / lever);
      rotateWorld(ua, _axis, step); model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert();
      const after = deficit(B, s, R, map, scale);
      if (after >= d) { rotateWorld(ua, _axis, -step); model.updateMatrixWorld(true); _inv.copy(B.chest.matrixWorld).invert(); deficit(B, s, R, map, scale); break; }
      ang += step; d = after;
      if (ang > R.maxAng) break;
    }
    report.post[s] = d * scale; report.ang[s] = ang; if (ang > 0) moved = true;
  }
  return moved;
}
export function hasClearance(id, clip) { return !!ruleFor(id, clip); }
