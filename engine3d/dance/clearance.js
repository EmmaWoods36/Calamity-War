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
import { guardArms, GUARDED } from '../armGuard.js';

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

// Combat rigs with verified cross-body clipping. Keep the dance surface pass and
// other forms independent until their movements have been checked in context.
const ARM_FITS = {
  // Lateral and front radii as fractions of the hip-to-neck span, including
  // clearance for the arm. Hanging hair and wide coat tails are outside the fit.
  yuta: [.35, .39], diego: [.32, .37], nico: [.39, .39],
  shinichi: [.37, .42], shanti: [.32, .48], semuda: [.39, .47], awar_aries: [.30, .37]
};
const hip = new THREE.Vector3(), up = new THREE.Vector3(), left = new THREE.Vector3();
const skull = new THREE.Vector3(), offset = new THREE.Vector3(), normal = new THREE.Vector3();
const delta = new THREE.Quaternion(), total = new THREE.Quaternion();
const prevE = new THREE.Vector3(), prevH = new THREE.Vector3();
const maxRotation = 1.35; // radians per correction, measured from the authored pose
const armSamples = [.52, .76, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.16];

// 0 = shoulder, 1 = elbow, 2 = wrist. Measure the entire sweep, even when the
// elbow has reached the far half of the torso. Moving the whole chain around
// the shoulder preserves its elbow angle, bone lengths and grip.
function contact(sign, span, width, depth, headRadius) {
  let worst = 0;
  for (const t of armSamples) {
    if (t <= 1) _p.lerpVectors(_s, _e, t);
    else _p.lerpVectors(_e, _h, t - 1);
    offset.subVectors(_p, hip);
    const y = offset.dot(up) / span;
    if (y > -.06 && y < 1.04) {
      // Taper at the pelvis, neck and shoulder socket. Cross-body attacks
      // should travel around the front; trailing arms can pass behind.
      const taper = Math.min(1, (y + .06) / .16, (1.04 - y) / .20, .56 + .44 * t);
      const x = sign * offset.dot(left) / width, z = offset.dot(_fwd) / depth;
      const front = z < -.46 ? -1 : 1;
      // Use signed forward depth on a crossing arm. Near the spine, the
      // nearest surface can otherwise flip from the chest to the back.
      const radial = Math.hypot(x, Math.max(0, z * front));
      const d = (taper - radial + Math.max(0, -z * front) * Math.max(0, 1 - Math.abs(x))) * Math.min(width, depth);
      if (d > worst) {
        const side = THREE.MathUtils.clamp(x, .12, 1);
        normal.copy(left).multiplyScalar(sign * side)
          .addScaledVector(_fwd, front * Math.max(.22, Math.abs(z), 1 - side)).normalize();
        _worst.copy(_p);
        worst = d;
      }
    }
    if (headRadius && y > .7 && t >= 1) {
      offset.subVectors(_p, skull);
      const d = headRadius - offset.length();
      if (d > worst) {
        normal.copy(offset).addScaledVector(_fwd, .15 * headRadius).normalize();
        _worst.copy(_p);
        worst = d;
      }
    }
  }
  return worst;
}

function clearCombatArms(B, fit) {
  B.hips.getWorldPosition(hip);
  B.neck.getWorldPosition(up).sub(hip);
  const span = up.length();
  if (span < 1e-5) return false;
  up.divideScalar(span);
  B.uaL.getWorldPosition(left).sub(B.uaR.getWorldPosition(_v));
  _fwd.crossVectors(left, up);
  if (_fwd.lengthSq() < 1e-10) return false;
  _fwd.normalize();
  left.crossVectors(up, _fwd);
  let radius = 0;
  const top = B.head?.children.find(b => /HeadTop_End$/i.test(b.name));
  if (top) {
    B.head.getWorldPosition(skull);
    top.getWorldPosition(_v);
    radius = skull.distanceTo(_v) * .57;
    skull.lerp(_v, .5);
  }
  const width = span * fit[0], depth = span * fit[1];
  let moved = false;
  for (const side of ['L', 'R']) {
    const ua = B['ua' + side], fa = B['fa' + side], hand = B['hand' + side];
    if (!fa || !hand) continue;
    ua.getWorldPosition(_s);
    fa.getWorldPosition(_e);
    hand.getWorldPosition(_h);
    const sign = side === 'L' ? 1 : -1;
    let d = contact(sign, span, width, depth, radius), angle = 0;
    report.pre[side] = d;
    total.identity();
    // Route a tucked arm around the ribs on the way into a crouch.
    // Ease the guide in with the overlap and the direction of the upper arm.
    _arm.subVectors(_e, _s).normalize();
    const back = -_arm.dot(_fwd);
    const cross = -sign * _arm.dot(left);
    if (back > .14 && cross > .02 && d > .0005) {
      const blend = THREE.MathUtils.smoothstep(back, .14, .21) *
        (1 - THREE.MathUtils.smoothstep(back, .78, 1)) * THREE.MathUtils.smoothstep(cross, .02, .38);
      const trail = .10 - .74 * THREE.MathUtils.smoothstep(back, .35, .8);
      _v.copy(left).multiplyScalar(sign * .36).addScaledVector(up, -1).addScaledVector(_fwd, trail).normalize();
      delta.setFromUnitVectors(_arm, _v);
      const weight = blend * THREE.MathUtils.smoothstep(d / span, 0, .025);
      total.slerp(delta, Math.min(weight, maxRotation / Math.max(.001, total.angleTo(delta))));
      _e.sub(_s).applyQuaternion(total).add(_s);
      _h.sub(_s).applyQuaternion(total).add(_s);
      angle = 2 * Math.acos(THREE.MathUtils.clamp(total.w, -1, 1));
      d = contact(sign, span, width, depth, radius);
    }
    // Solve on temporary endpoints. Only update the bone hierarchy once per arm.
    for (let i = 0; i < 12 && d > .0005 && angle < maxRotation; i++) {
      _arm.subVectors(_worst, _s);
      _axis.crossVectors(_arm, normal);
      if (_axis.lengthSq() < 1e-10) break;
      const lever = Math.max(.08 * span, _axis.length());
      _axis.normalize();
      let step = Math.min(.20, maxRotation - angle, 1.08 * d / lever);
      prevE.copy(_e);
      prevH.copy(_h);
      let accepted = false;
      for (let j = 0; j < 3; j++, step *= .5) {
        delta.setFromAxisAngle(_axis, step);
        _e.subVectors(prevE, _s).applyQuaternion(delta).add(_s);
        _h.subVectors(prevH, _s).applyQuaternion(delta).add(_s);
        const next = contact(sign, span, width, depth, radius);
        if (next >= d) continue;
        total.premultiply(delta);
        angle += step;
        d = next;
        accepted = true;
        break;
      }
      if (!accepted) break;
    }
    if (d > report.pre[side]) { d = report.pre[side]; angle = 0; }
    report.post[side] = d;
    report.ang[side] = angle;
    if (!angle) continue;
    ua.parent.getWorldQuaternion(_pq);
    _q.copy(_pq).invert().multiply(total).multiply(_pq);
    ua.quaternion.premultiply(_q).normalize();
    ua.updateMatrixWorld(true);
    moved = true;
  }
  return moved;
}

export function applyClearance(model, id, clip) {   // v1.58 the women in armGuard.js get its measured pass last (Semuda keeps her fight fit under it)
  const a = GUARDED.has(id) && !ARM_FITS[id] ? false : clearance(model, id, clip); return guardArms(model, id) || a;
}
function clearance(model, id, clip) {
  const R = enabled && ruleFor(id, clip); if (!R) return false;
  const B = model.userData.glb && model.userData.glb.B; if (!B || !B.chest) return false;
  const G = model.userData.glb;   // one torso map per body (a transformation's model gets its own)
  const fit = clip === 'fight' && G === model.userData.glbBase && Object.hasOwn(ARM_FITS, id) && ARM_FITS[id];
  if (fit && B.hips && B.neck && B.uaL && B.uaR) return clearCombatArms(B, fit);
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
