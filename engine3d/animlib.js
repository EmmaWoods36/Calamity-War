// =====================================================================================================================
// Calamity War animation system (v1.01)
//
// One humanoid animation pipeline for every rigged fighter.
//
//  * Pose sources: the procedural rig (the engine's hand-keyed poses, driven by the game's frame data) and authored
//    clips (Mixamo / Tripo / Blender) played on their OWN skeleton. Both are read into the same neutral form, a DirPose:
//    pelvis offset and turn, plus the direction of every limb segment, hand, foot and finger in the fighter's own space.
//  * Retargeting by direction: each model bone is aimed along the source segment. That works across T-pose, A-pose and
//    arms-down rests, across Mixamo and Tripo bind orientations, and at any height, because only directions are copied:
//    a child keeps a child's limb lengths, Diastre keeps his. Root motion is scaled by hip height.
//  * Hands: aimed AND rolled (palm orientation), fingers aimed joint by joint from clips, or curled procedurally
//    (fist / grip / open / relaxed) when the source is the procedural rig, so strikes land with closed fists.
//  * AnimGraph: per fighter, picks the source for each game state (character set, then style set, then default set,
//    then procedural), crossfades between sources with per-transition times, and time-warps attack clips so the
//    clip's contact key lands exactly on the move's first active frame: hitboxes, hit sparks, sound and damage come
//    from the deterministic sim on that frame, so everything stays in sync by construction.
//
// Library: assets/anim/library.json (see docs/ANIMATION_PIPELINE.md). An empty library means every state stays
// procedural, so nothing changes until clips are added.
// =====================================================================================================================
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// ---------------------------------------------------------------------------------------------------------------- names
const MX = {
  hips: 'Hips', spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head', headTop: 'HeadTop_End',
  uaL: 'LeftArm', faL: 'LeftForeArm', handL: 'LeftHand', uaR: 'RightArm', faR: 'RightForeArm', handR: 'RightHand',
  clL: 'LeftShoulder', clR: 'RightShoulder',
  thL: 'LeftUpLeg', shL: 'LeftLeg', ftL: 'LeftFoot', toeL: 'LeftToeBase', thR: 'RightUpLeg', shR: 'RightLeg', ftR: 'RightFoot', toeR: 'RightToeBase'
};
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
for (const s of ['Left', 'Right']) for (const f of FINGERS) for (let i = 1; i <= 4; i++) MX[`${s[0]}${f}${i}`] = `${s}Hand${f}${i}`;
const STAND_TALL = { shinichi: .72 };   // how much of the forward lean goes (0..1)
export const SEGS = [['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['uaL', 'faL'], ['faL', 'handL'], ['uaR', 'faR'], ['faR', 'handR'],
  ['thL', 'shL'], ['shL', 'ftL'], ['thR', 'shR'], ['shR', 'ftR']];
const clean = n => n.replace(/^mixamorig\d*[:_]?|^armature[|_]|^Bip0?1?[ _]|^DEF[-_]/i, '');

// map a skeleton (any Mixamo-named rig: Tripo exports, Mixamo FBX/GLB) to our joint keys
export function boneMap(root) {
  const byName = new Map(); root.traverse(o => { if (o.isBone || o.type === 'Bone') byName.set(clean(o.name), o); });
  const m = {}; for (const [k, n] of Object.entries(MX)) { const b = byName.get(n); if (b) m[k] = b; }
  return m;
}

// ------------------------------------------------------------------------------------------------------------- DirPose
export function newPose() {
  const d = {}; for (const [a] of SEGS) d[a] = new THREE.Vector3(0, 1, 0);
  return { hipsOff: new THREE.Vector3(), hipsQ: new THREE.Quaternion(), dirs: d, headQ: null, headDir: null,
    toe: { L: null, R: null }, hand: { L: null, R: null }, across: { L: null, R: null }, fingers: null, curl: { L: 'relaxed', R: 'relaxed' },
    look: null, sh: null, cl: { L: null, R: null } };   // v1.39 sh: the shoulder line (right to left), cl: collarbones - see applyDirPose
}
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _v1 = V(), _v2 = V(), _v3 = V(), _q1 = Q(), _q2 = Q(), _q3 = Q(), _m1 = new THREE.Matrix4();
function cp(dst, src) { return src ? (dst || V()).copy(src) : null; }

// v1.43 the same take thrown with the other side of the body: left hook / right hook, swing left / swing right
const _mt = new THREE.Vector3(), MIRROR = {};
function flipV(v) { if (v) v.x = -v.x; }
export function mirrorPose(P) {
  P.hipsOff.x = -P.hipsOff.x; P.hipsQ.y = -P.hipsQ.y; P.hipsQ.z = -P.hipsQ.z; if (P.headQ) { P.headQ.y = -P.headQ.y; P.headQ.z = -P.headQ.z; }
  for (const k in P.dirs) flipV(P.dirs[k]);
  for (const k in P.dirs) if (k.endsWith('L')) { const o = k.slice(0, -1) + 'R'; if (P.dirs[o]) { _mt.copy(P.dirs[k]); P.dirs[k].copy(P.dirs[o]); P.dirs[o].copy(_mt); } }
  flipV(P.headDir); flipV(P.look); if (P.sh) { P.sh.y = -P.sh.y; P.sh.z = -P.sh.z; }   // the shoulder line runs right to left, so it also changes direction
  for (const g of ['toe', 'hand', 'across', 'cl', 'curl']) { if (g !== 'curl') { flipV(P[g].L); flipV(P[g].R); } const t = P[g].L; P[g].L = P[g].R; P[g].R = t; }
  if (P.fingers) { const F = P.fingers, out = {}; for (const k in F) { flipV(F[k]); out[(k[0] === 'L' ? 'R' : 'L') + k.slice(1)] = F[k]; } P.fingers = out; }
  return P;
}
// v1.46.2 a take that was recorded facing another way: turn the whole pose (degrees) back to the front
const _tq = new THREE.Quaternion(), _ty = new THREE.Vector3(0, 1, 0);
export function turnPose(P, deg) {
  _tq.setFromAxisAngle(_ty, deg * Math.PI / 180); const v = x => { if (x) x.applyQuaternion(_tq); };
  v(P.hipsOff); P.hipsQ.premultiply(_tq); if (P.headQ) P.headQ.premultiply(_tq); for (const k in P.dirs) v(P.dirs[k]); v(P.headDir); v(P.look); v(P.sh);
  for (const g of ['toe', 'hand', 'across', 'cl']) { v(P[g].L); v(P[g].R); } if (P.fingers) for (const k in P.fingers) v(P.fingers[k]); return P;
}
export function copyPose(src, out = newPose()) {
  out.hipsOff.copy(src.hipsOff); out.hipsQ.copy(src.hipsQ);
  for (const k in src.dirs) out.dirs[k].copy(src.dirs[k]);
  out.headQ = src.headQ ? (out.headQ || Q()).copy(src.headQ) : null; out.headDir = cp(out.headDir, src.headDir);
  for (const s of ['L', 'R']) { out.toe[s] = cp(out.toe[s], src.toe[s]); out.hand[s] = cp(out.hand[s], src.hand[s]); out.across[s] = cp(out.across[s], src.across[s]); out.curl[s] = src.curl[s]; }
  out.look = cp(out.look, src.look); out.sh = cp(out.sh, src.sh); for (const s of ['L', 'R']) out.cl[s] = cp(out.cl[s], src.cl[s]);
  if (src.fingers) { out.fingers = out.fingers || {}; for (const k in src.fingers) out.fingers[k] = cp(out.fingers[k], src.fingers[k]); } else out.fingers = null;
  return out;
}
// blend a -> b by w (directions nlerp, pelvis slerp); optional parts fall back to whichever pose has them
export function blendPose(a, b, w, out = newPose()) {
  out.hipsOff.lerpVectors(a.hipsOff, b.hipsOff, w); out.hipsQ.slerpQuaternions(a.hipsQ, b.hipsQ, w);
  for (const k in a.dirs) out.dirs[k].lerpVectors(a.dirs[k], b.dirs[k], w).normalize();
  const mix = (x, y, o) => x && y ? (o || V()).lerpVectors(x, y, w).normalize() : (x || y) ? (o || V()).copy(w < .5 ? (x || y) : (y || x)) : null;
  out.headDir = mix(a.headDir, b.headDir, out.headDir);
  out.headQ = a.headQ && b.headQ ? (out.headQ || Q()).slerpQuaternions(a.headQ, b.headQ, w) : (w < .5 ? a.headQ : b.headQ);
  if (out.headDir && w > .5 && !b.headDir) out.headDir = null;
  for (const s of ['L', 'R']) { out.toe[s] = mix(a.toe[s], b.toe[s], out.toe[s]); out.hand[s] = mix(a.hand[s], b.hand[s], out.hand[s]); out.across[s] = mix(a.across[s], b.across[s], out.across[s]); out.curl[s] = w < .5 ? a.curl[s] : b.curl[s]; }
  out.look = mix(a.look, b.look, out.look); out.sh = mix(a.sh, b.sh, out.sh); for (const s of ['L', 'R']) out.cl[s] = mix(a.cl[s], b.cl[s], out.cl[s]);
  if (a.fingers && b.fingers) { out.fingers = out.fingers || {}; for (const k in a.fingers) if (b.fingers[k]) out.fingers[k] = (out.fingers[k] || V()).lerpVectors(a.fingers[k], b.fingers[k], w).normalize(); }
  else out.fingers = w < .5 ? a.fingers : b.fingers;
  return out;
}

// read a DirPose from a Mixamo-named skeleton. `space` is the object whose local frame is the character frame
// (+Y up, facing +Z), `rest` the skeleton's own rest snapshot (from captureRest).
const posOf = (b, inv, out) => b.getWorldPosition(out).applyMatrix4(inv);
export function poseFromSkeleton(J, space, rest, out = newPose()) {
  space.updateMatrixWorld(true); const inv = _m1.copy(space.matrixWorld).invert();
  const sq = space.getWorldQuaternion(_q3).invert();
  if (J.hips) {
    posOf(J.hips, inv, out.hipsOff).sub(rest.hipsPos).divideScalar(rest.hipH);
    J.hips.getWorldQuaternion(out.hipsQ).premultiply(sq).multiply(rest.hipsQinv);   // pelvis turn relative to its rest
  }
  for (const [a, b] of SEGS) if (J[a] && J[b]) out.dirs[a].copy(posOf(J[b], inv, _v1)).sub(posOf(J[a], inv, _v2)).normalize();
  out.headQ = null;
  out.headDir = J.head && J.headTop ? (out.headDir || V()).copy(posOf(J.headTop, inv, _v1)).sub(posOf(J.head, inv, _v2)).normalize() : null;
  for (const s of ['L', 'R']) {
    const ft = J['ft' + s], toe = J['toe' + s], h = J['hand' + s], mid = J[s + 'Middle1'], ix = J[s + 'Index1'], pk = J[s + 'Pinky1'];
    out.toe[s] = ft && toe ? (out.toe[s] || V()).copy(posOf(toe, inv, _v1)).sub(posOf(ft, inv, _v2)).normalize() : null;
    out.hand[s] = h && mid ? (out.hand[s] || V()).copy(posOf(mid, inv, _v1)).sub(posOf(h, inv, _v2)).normalize() : null;
    out.across[s] = ix && pk ? (out.across[s] || V()).copy(posOf(pk, inv, _v1)).sub(posOf(ix, inv, _v2)).normalize() : null;
  }
  out.look = J.head && rest.headQinv ? (out.look || V()).set(0, 0, 1).applyQuaternion(J.head.getWorldQuaternion(_q1).premultiply(sq).multiply(rest.headQinv)) : null;   // where the face points
  out.sh = J.uaL && J.uaR ? (out.sh || V()).copy(posOf(J.uaL, inv, _v1)).sub(posOf(J.uaR, inv, _v2)).normalize() : null;
  for (const s of ['L', 'R']) out.cl[s] = J['cl' + s] && J['ua' + s] ? (out.cl[s] || V()).copy(posOf(J['ua' + s], inv, _v1)).sub(posOf(J['cl' + s], inv, _v2)).normalize() : null;
  let any = false; out.fingers = out.fingers || {};
  for (const s of ['L', 'R']) for (const f of FINGERS) for (let i = 1; i <= 2; i++) {
    const a = J[s + f + i], b = J[s + f + (i + 1)];
    if (a && b) { out.fingers[s + f + i] = (out.fingers[s + f + i] || V()).copy(posOf(b, inv, _v1)).sub(posOf(a, inv, _v2)).normalize(); any = true; }
  }
  if (!any) out.fingers = null;
  return out;
}
export function captureRest(J, space) {
  space.updateMatrixWorld(true); const inv = _m1.copy(space.matrixWorld).invert(), sq = space.getWorldQuaternion(Q()).invert();
  const hipsPos = J.hips ? posOf(J.hips, inv, V()) : V();
  const foot = Math.min(...['ftL', 'ftR', 'toeL', 'toeR'].filter(k => J[k]).map(k => posOf(J[k], inv, V()).y));
  return { hipsPos, hipH: Math.max(.05, hipsPos.y - (Number.isFinite(foot) ? foot : 0)), hipsQinv: J.hips ? J.hips.getWorldQuaternion(Q()).premultiply(sq).invert() : Q(), headQinv: J.head ? J.head.getWorldQuaternion(Q()).premultiply(sq).invert() : null };
}

// read a DirPose from the engine's procedural rig (rig.all.*), in the model's frame
export function poseFromRig(model, out = newPose()) {
  const rig = model.userData.rig; if (!rig) return out;
  model.updateWorldMatrix(true, false); const inv = _m1.copy(model.matrixWorld).invert();
  const R = rig.restHipY || 1;
  out.hipsOff.set(rig.hips.position.x / R, (rig.hips.position.y - R) / R, rig.hips.position.z / R);
  out.hipsQ.copy(rig.hips.quaternion);
  for (const [a, b] of SEGS) if (rig.all[a] && rig.all[b]) out.dirs[a].copy(posOf(rig.all[b], inv, _v1)).sub(posOf(rig.all[a], inv, _v2)).normalize();
  rig.neck.getWorldQuaternion(_q1); rig.head.getWorldQuaternion(_q2); out.headQ = (out.headQ || Q()).copy(_q1.invert().multiply(_q2)); out.headDir = null;
  for (const s of ['L', 'R']) { out.toe[s] = null; out.hand[s] = null; out.across[s] = null; }
  out.fingers = null; out.cl.L = out.cl.R = null;
  out.look = (out.look || V()).set(0, 0, 1).applyQuaternion(rig.head.getWorldQuaternion(_q1).premultiply(model.getWorldQuaternion(_q2).invert()));
  out.sh = rig.all.uaL && rig.all.uaR ? (out.sh || V()).copy(posOf(rig.all.uaL, inv, _v1)).sub(posOf(rig.all.uaR, inv, _v2)).normalize() : null;
  return out;
}

// ---------------------------------------------------------------------------------------------------- apply to a model
// aim bone b so its rest direction toward `child` points along world direction d (minimal rotation from rest)
function aim(b, child, d) {
  if (!b || !child || d.lengthSq() < 1e-8) return;
  b.getWorldPosition(_v1); child.getWorldPosition(_v2);
  const cur = _v2.sub(_v1).normalize();
  _q1.setFromUnitVectors(cur, _v3.copy(d).normalize());
  b.getWorldQuaternion(_q2); _q2.premultiply(_q1);
  if (b.parent) b.parent.getWorldQuaternion(_q3); else _q3.identity();
  b.quaternion.copy(_q3.invert().multiply(_q2));
}
// roll bone b about its own aim axis so the vector (p -> q) lines up with world direction `want` (projected)
function roll(b, axisChild, p, q, want) {
  if (!b || !axisChild || !p || !q || !want) return;
  const ax = b.getWorldPosition(V()); ax.subVectors(axisChild.getWorldPosition(_v1), ax).normalize();
  const cur = q.getWorldPosition(V()).sub(p.getWorldPosition(_v1));
  cur.addScaledVector(ax, -cur.dot(ax)); const w = _v2.copy(want).addScaledVector(ax, -want.dot(ax));
  if (cur.lengthSq() < 1e-8 || w.lengthSq() < 1e-8) return;
  cur.normalize(); w.normalize();
  const ang = Math.atan2(_v3.crossVectors(cur, w).dot(ax), cur.dot(w));
  _q1.setFromAxisAngle(ax, ang); b.getWorldQuaternion(_q2).premultiply(_q1);
  if (b.parent) b.parent.getWorldQuaternion(_q3); else _q3.identity();
  b.quaternion.copy(_q3.invert().multiply(_q2));
}
const FIST = [1.6, 3.45, 4.6], THUMB = [.55, .1, -.1];   // how far each finger bone has turned from the hand; where the thumb rests
const FISTS = new Set(['akira']);   // a kickboxer keeps his hands closed; the punch clips' own loose fingers used to win
const CURL = { fist: [1.35, 1.6, 1.25, .55, .75], grip: [1.38, 1.6, 1.2, .7, .95], relaxed: [.35, .45, .35, .15, .25], open: [.06, .08, .06, .05, .05], spread: [-.06, .04, .02, -.05, 0], claw: [.6, .9, .9, .3, .5] };

// target-side data, computed once per model (palm side, finger chains)
function prep(model) {
  const G = model.userData.glb; if (G.T) return G.T;
  const T = G.T = { J: boneMap(G.g), palm: { L: 1, R: 1 } };
  // palms face the body in the rest pose: decide which side of (index -> pinky) x (hand -> middle) is the palm
  model.updateMatrixWorld(true);
  const hips = T.J.hips ? T.J.hips.getWorldPosition(V()) : model.getWorldPosition(V());
  for (const s of ['L', 'R']) {
    const h = T.J['hand' + s], mid = T.J[s + 'Middle1'], ix = T.J[s + 'Index1'], pk = T.J[s + 'Pinky1']; if (!h || !mid || !ix || !pk) continue;
    const hp = h.getWorldPosition(V()), dir = mid.getWorldPosition(V()).sub(hp), acr = pk.getWorldPosition(V()).sub(ix.getWorldPosition(V()));
    const n = V().crossVectors(acr, dir).normalize(), toBody = hips.clone().sub(hp); toBody.y = 0;
    T.palm[s] = n.dot(toBody) >= 0 ? 1 : -1;
  }
  return T;
}
function curlFingers(T, s, kind) {
  if (kind === 'grip') kind = 'fist';   // a hand that really holds something is closed round it afterwards (mesh3d closeHand); the empty one is just a fist
  const k = CURL[kind] || CURL.relaxed, h = T.J['hand' + s], mid = T.J[s + 'Middle1'], ix = T.J[s + 'Index1'], pk = T.J[s + 'Pinky1'];
  if (!h || !mid || !ix || !pk) return;
  const hp = h.getWorldPosition(V()), dir = mid.getWorldPosition(V()).sub(hp).normalize();
  const palmN = V().crossVectors(pk.getWorldPosition(V()).sub(ix.getWorldPosition(_v1)), dir).normalize().multiplyScalar(T.palm[s]);
  const wrap = kind === 'fist' && T.J[s + 'Thumb1'] && T.J[s + 'Thumb2'] && T.J[s + 'Thumb3'];   // a closed fist: the thumb lies across the fingers instead of sticking out
  FINGERS.forEach(f => {
    const thumb = f === 'Thumb'; if (thumb && wrap) return;
    if (kind === 'fist' && !thumb && T.J[s + f + 3]) {   // the same closed fist on every hand, however bent its fingers were modelled
      for (let i = 1; i <= 3; i++) { const b = T.J[s + f + i], nb = T.J[s + f + (i + 1)]; if (b && nb) aim(b, nb, V().addScaledVector(dir, Math.cos(FIST[i - 1])).addScaledVector(palmN, Math.sin(FIST[i - 1]))); }
      return;
    }
    for (let i = 1; i <= 3; i++) {
      const b = T.J[s + f + i]; if (!b) continue;
      const ang = thumb ? k[3 + (i > 1 ? 1 : 0)] : k[i - 1];
      const nb = T.J[s + f + (i + 1)];
      const fd = nb ? nb.getWorldPosition(V()).sub(b.getWorldPosition(_v1)).normalize() : dir;
      const axis = V().crossVectors(fd, palmN); if (!thumb) { const hinge = _v2.crossVectors(dir, palmN).normalize(); if (axis.dot(hinge) < 0) axis.negate(); if (axis.length() < .35) axis.copy(hinge); }   // past a right angle the hinge used to turn over and the finger bent back open
      if (axis.lengthSq() < 1e-6) continue; axis.normalize();
      _q1.setFromAxisAngle(axis, ang); b.getWorldQuaternion(_q2).premultiply(_q1);
      if (b.parent) b.parent.getWorldQuaternion(_q3); else _q3.identity();
      b.quaternion.copy(_q3.invert().multiply(_q2));
      if (kind === 'spread' && i === 1) {   // v1.30.1 fingers splayed: each one fans away from the middle, in the plane of the palm
        const fan = { Index: .22, Middle: .04, Ring: -.16, Pinky: -.36, Thumb: .35 }[f] || 0, side = ix.getWorldPosition(V()).sub(pk.getWorldPosition(_v1)).normalize(), ax = V().crossVectors(dir, side).normalize();
        _q1.setFromAxisAngle(ax, fan); b.getWorldQuaternion(_q2).premultiply(_q1); if (b.parent) b.parent.getWorldQuaternion(_q3); else _q3.identity(); b.quaternion.copy(_q3.invert().multiply(_q2));
      }
    }
  });
  if (wrap) {   // the thumb folds over the first two fingers: its tip is walked onto them joint by joint
    const P = b => b.getWorldPosition(V()), R = P(mid).distanceTo(hp), t3 = T.J[s + 'Thumb3'], t4 = T.J[s + 'Thumb4'], tipOf = () => t4 ? P(t4) : P(t3).add(P(t3).sub(P(T.J[s + 'Thumb2'])).multiplyScalar(.9));
    const i2 = P(T.J[s + 'Index2']), i3 = P(T.J[s + 'Index3']), m2 = P(T.J[s + 'Middle2'] || T.J[s + 'Index2']), m3 = P(T.J[s + 'Middle3'] || T.J[s + 'Index3']);
    const goal = i2.lerp(i3, .45).lerp(m2.lerp(m3, .45), THUMB[0]).addScaledVector(palmN, R * THUMB[1]).addScaledVector(dir, R * THUMB[2]);
    for (let it = 0; it < 5; it++) for (const n of [1, 2, 3]) {
      const b = T.J[s + 'Thumb' + n], o = P(b), u = tipOf().sub(o).normalize(), w = goal.clone().sub(o).normalize(), ax = V().crossVectors(u, w), sn = ax.length(); if (sn < 1e-4) continue;
      _q1.setFromAxisAngle(ax.multiplyScalar(1 / sn), Math.min(n === 1 ? .35 : .3, Math.atan2(sn, u.dot(w)))); b.getWorldQuaternion(_q2).premultiply(_q1); if (b.parent) b.parent.getWorldQuaternion(_q3); else _q3.identity(); b.quaternion.copy(_q3.invert().multiply(_q2));
    }
  }
}

// drive the model's rigged body (model.userData.glb) from a DirPose
const _fw = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: new THREE.Vector3(), r: new THREE.Vector3(), d: new THREE.Vector3(), n: new THREE.Vector3(), t: new THREE.Vector3(), g: new THREE.Vector3(),
  H: new THREE.Vector3(), K: new THREE.Vector3(), A: new THREE.Vector3(), u: new THREE.Vector3(), w: new THREE.Vector3(), ft: new THREE.Vector3() };
// two-bone leg IK: thigh -> shin -> ankle onto T, the knee bending toward `fwd`; the foot keeps its world direction
export function legIK(th, sh, ft, T, fwd) {
  const { H, K, A, u, w } = _fw; th.getWorldPosition(H); sh.getWorldPosition(K); ft.getWorldPosition(A);
  const toe = ft.children.find(o => o.isBone); const toeDir = toe ? toe.getWorldPosition(_fw.ft).sub(A).normalize().clone() : null;
  const l1 = H.distanceTo(K), l2 = K.distanceTo(A); if (l1 < 1e-4 || l2 < 1e-4) return;
  u.copy(T).sub(H); const dist = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, u.length())); u.normalize();
  w.copy(fwd).addScaledVector(u, -fwd.dot(u)); if (w.lengthSq() < 1e-6) w.set(0, 0, 1); w.normalize();
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))), sinA = Math.sqrt(1 - cosA * cosA);
  const knee = K.copy(H).addScaledVector(u, l1 * cosA).addScaledVector(w, l1 * sinA);
  aim(th, sh, A.copy(knee).sub(H)); sh.getWorldPosition(K);
  aim(sh, ft, A.copy(H).addScaledVector(u, dist).sub(K));
  if (toe && toeDir) aim(ft, toe, toeDir);
}
export function applyDirPose(model, P, followWeapons) {
  const G = model.userData.glb; if (!G) return;
  const T = prep(model), J = T.J;
  for (const [b, q] of G.rest) b.quaternion.copy(q);
  G.holder.position.set(P.hipsOff.x * G.hipH, P.hipsOff.y * G.hipH, P.hipsOff.z * G.hipH);
  model.updateWorldMatrix(true, false);
  const mq = model.getWorldQuaternion(Q());
  if (T.headQinv === undefined) { model.updateMatrixWorld(true); T.headQinv = J.head ? J.head.getWorldQuaternion(Q()).premultiply(mq.clone().invert()).invert() : null; }
  if (J.hips) {
    J.hips.getWorldQuaternion(_q2);                                   // rest world orientation
    const want = mq.clone().multiply(P.hipsQ).multiply(mq.clone().invert()).multiply(_q2);
    if (J.hips.parent) J.hips.parent.getWorldQuaternion(_q3); else _q3.identity();
    J.hips.quaternion.copy(_q3.invert().multiply(want));
  }
  const W = d => _v3.copy(d).transformDirection(model.matrixWorld);
  // v1.39 torso twist (Amber: "why does Rai move like a dead cat"). Aiming a bone only sets where it points, not how it
  // turns, so every take lost the shoulder turn that gives a punch its reach. The shoulder line is now copied too: half the
  // turn in the lower spine, the rest in the chest, then the collarbones push the punching shoulder forward.
  const tw = P.sh && P.twist > 0 && J.chest && J.uaL && J.uaR ? P.twist : 0;
  for (const [a, b] of SEGS) {
    aim(J[a], J[b], W(P.dirs[a]).clone());
    if (tw && (a === 'spine' || a === 'chest')) {
      const cur = J.uaL.getWorldPosition(V()).sub(J.uaR.getWorldPosition(_v1)).normalize();
      roll(J[a], J[b], J.uaR, J.uaL, cur.lerp(W(P.sh).clone(), a === 'spine' ? tw * .5 : tw).normalize());
    }
    if (tw && a === 'neck') for (const s of ['L', 'R']) if (P.cl[s] && J['cl' + s]) {
      const now = J['ua' + s].getWorldPosition(V()).sub(J['cl' + s].getWorldPosition(_v1)).normalize();
      aim(J['cl' + s], J['ua' + s], now.lerp(W(P.cl[s]).clone(), .75 * tw));
    }
  }
  if (P.headDir && J.head && J.headTop) aim(J.head, J.headTop, W(P.headDir).clone());
  else if (P.headQ && J.head) J.head.quaternion.multiply(P.headQ);
  if (tw && P.look && T.headQinv && J.head && J.neck) {   // the face turns where the performer looked, not wherever the shoulders went
    const want = W(P.look).clone();
    for (const [b, k] of [[J.neck, .5], [J.head, 1]]) {
      // face direction = (head's turn since rest) applied to the model's forward
      const now = V().set(0, 0, 1).applyQuaternion(mq.clone().multiply(mq.clone().invert().multiply(J.head.getWorldQuaternion(Q())).multiply(T.headQinv)));
      if (Math.hypot(now.x, now.z) < .2 || Math.hypot(want.x, want.z) < .2) break;
      let a = Math.atan2(want.x, want.z) - Math.atan2(now.x, now.z); a = Math.atan2(Math.sin(a), Math.cos(a)) * k * tw;
      _q1.setFromAxisAngle(_v3.set(0, 1, 0), a); b.getWorldQuaternion(_q2).premultiply(_q1); b.parent.getWorldQuaternion(_q3); b.quaternion.copy(_q3.invert().multiply(_q2));
    }
  }
  for (const s of ['L', 'R']) {
    if (P.toe[s]) aim(J['ft' + s], J['toe' + s], W(P.toe[s]).clone());
    if (P.hand[s]) aim(J['hand' + s], J[s + 'Middle1'], W(P.hand[s]).clone());
    if (P.across[s]) roll(J['hand' + s], J[s + 'Middle1'], J[s + 'Index1'], J[s + 'Pinky1'], W(P.across[s]).clone());
    if (P.fingers) { for (const f of FINGERS) for (let i = 1; i <= 2; i++) { const d = P.fingers[s + f + i]; if (d) aim(J[s + f + i], J[s + f + (i + 1)], W(d).clone()); } }
    else curlFingers(T, s, P.curl[s]);
  }
  G.holder.updateMatrixWorld(true);
  if (followWeapons) followWeapons();
}

// ------------------------------------------------------------------------------------------------------------- library
// assets/anim/library.json:
//   { "sources": { "<srcId>": { "file": "assets/anim/clips/x.fbx" } },
//     "clips":   { "<clipId>": { "src": "<srcId>", "clip": "<name in file>", "loop": true,
//                                "keys": { "contact": 0.42, "recover": 0.62 } } },          // attack timing (seconds)
//     "sets":    { "default": { "idle": "<clipId>", ... }, "brawler": { "inherit": "default", ... },
//                  "rai": { "inherit": "blade", "move:voidCalamity": "<clipId>" } } }
// Set resolution for a fighter: its id, then its fighting style (look.arch), then "default". A state with no clip
// anywhere stays procedural.
const fbxLoader = () => import('three/addons/loaders/FBXLoader.js').then(m => new m.FBXLoader());
const gltfLoader = () => import('three/addons/loaders/GLTFLoader.js').then(m => new m.GLTFLoader());
const NO_STRIDE = typeof location !== 'undefined' && /[?&]stride=0/.test(location.search);   // A/B check
export const LIB = { ready: false, man: { sources: {}, clips: {}, sets: {} }, src: new Map(), loading: new Map() };
let libPromise = null;
export function loadLibrary(url) {
  if (libPromise) return libPromise;
  const u = url || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('animlib')) || new URL('../assets/anim/library.json', import.meta.url).href;
  libPromise = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null).then(j => { if (j) { LIB.man = j; LIB.base = new URL('.', new URL(u, location.href)).href; } LIB.ready = true; return LIB; });
  return libPromise;
}
export function setFor(id, arch, style) {
  const S = LIB.man.sets || {}, out = {};
  const chain = []; const add = k => { if (!k || chain.includes(k) || !S[k]) return; chain.push(k); add(S[k].inherit); };
  add(id === 'handler' ? 'tenganisha' : id); add(style); add(arch); add('default');
  for (const k of chain.reverse()) Object.assign(out, S[k]);
  delete out.inherit; return out;
}
// load (once) the skeleton + clips of a source file
export function loadSource(srcId) {
  if (LIB.loading.has(srcId)) return LIB.loading.get(srcId);
  const s = LIB.man.sources[srcId]; if (!s) return Promise.resolve(null);
  const url = new URL(s.file, LIB.base || location.href).href;
  const p = (/\.fbx$/i.test(s.file) ? fbxLoader().then(L => L.loadAsync(url)).then(o => ({ scene: o, animations: o.animations || [] }))
    : gltfLoader().then(L => L.loadAsync(url)))
    .then(g => { const rec = { id: srcId, scene: g.scene, clips: new Map((g.animations || []).map(c => [c.name, c])) }; LIB.src.set(srcId, rec); return rec; })
    .catch(err => { console.error('[CW3D anim] source failed', srcId, url, err); return null; });
  LIB.loading.set(srcId, p); return p;
}
// the named take, or the only take in the file (Mixamo exports are all 'mixamo.com', other packs are not)
function clipOf(rec, C) { return rec.clips.get(C.clip) || (rec.clips.size === 1 ? rec.clips.values().next().value : null); }
// frames (60 fps) for moves whose library clip is marked "timing": "clip": startup = contact key, active = contact..recover
export function clipTimings(id, arch, style) {
  if (!LIB.ready) return null;
  const set = setFor(id, arch, style), out = {};
  for (const [k, cid] of Object.entries(set)) {
    if (!k.startsWith('move:')) continue; const C = LIB.man.clips[cid]; if (!C || C.timing !== 'clip' || !C.keys) continue;
    const rec = LIB.src.get(C.src), clip = rec && clipOf(rec, C); if (!clip) continue;
    const c = C.keys.contact, r = C.keys.recover ?? c + .08, d = clip.duration;
    out[k.slice(5)] = [Math.round(c * 60), Math.max(1, Math.round((r - c) * 60)), Math.max(2, Math.round((d - r) * 60))];
  }
  return Object.keys(out).length ? out : null;
}
// v1.46.1 which source files a fighter moves with, and letting go of the ones the coming match doesn't need (phones)
export function sourcesFor(id, arch, style) {
  const S = LIB.man.sets || {}, forms = Object.keys(S).filter(k => k.startsWith(id + '_')).map(k => S[k]);
  return [setFor(id, arch, style), ...forms].flatMap(o => Object.values(o)).flat().filter(c => typeof c === 'string').map(c => LIB.man.clips[c]?.src).filter(Boolean);
}
export function trimSources(keep) { let n = 0; for (const k of [...LIB.src.keys()]) if (!keep.has(k)) { LIB.src.delete(k); LIB.loading.delete(k); n++; } return n; }
export function preloadFor(id, arch, style) {
  return loadLibrary().then(() => {
    // v1.16 a fighter's form sets (rai_transformed, rai_overflow1, rai_darkImpulse...) load with the rig, so the first
    // transformation already has its stance instead of a beat of the procedural pose
    const S = LIB.man.sets || {}, forms = Object.keys(S).filter(k => k.startsWith(id + '_')).map(k => S[k]);
    const vals = [setFor(id, arch, style), ...forms].flatMap(o => Object.values(o)).flat().filter(c => typeof c === 'string');
    const srcs = new Set(vals.map(c => LIB.man.clips[c]?.src).filter(Boolean)); return Promise.all([...srcs].map(loadSource));
  });
}

// a private copy of a source skeleton for one fighter (clips are sampled on it, then read as a DirPose)
export class SourceRig {
  constructor(rec) {
    this.root = new THREE.Group(); this.obj = cloneSkinned(rec.scene); this.root.add(this.obj);
    this.obj.traverse(o => { if (o.isMesh) o.visible = false; });
    this.J = boneMap(this.obj); this.mixer = new THREE.AnimationMixer(this.obj); this.actions = new Map();
    this.root.updateMatrixWorld(true); this.rest = captureRest(this.J, this.root);
    // face +Z: Mixamo exports face +Z already; correct any other facing from the toes
    const toe = V(); for (const s of ['L', 'R']) if (this.J['ft' + s] && this.J['toe' + s]) toe.add(this.J['toe' + s].getWorldPosition(V()).sub(this.J['ft' + s].getWorldPosition(V())));
    toe.y = 0; if (toe.lengthSq() > 1e-8) { this.root.rotation.y = Math.atan2(-toe.x, toe.z); this.root.updateMatrixWorld(true); this.rest = captureRest(this.J, this.root); }
  }
  sample(clip, t, out) {
    let a = this.actions.get(clip); if (!a) { a = this.mixer.clipAction(clip); a.play(); this.actions.set(clip, a); }
    for (const [c, x] of this.actions) x.weight = c === clip ? 1 : 0;
    a.time = Math.max(0, Math.min(clip.duration, t)); this.mixer.update(0);
    return poseFromSkeleton(this.J, this.root, this.rest, out);
  }
}

// ------------------------------------------------------------------------------------------------------------ AnimGraph
// Game state -> animation state names (also the keys a set may define)
const CINE = { splat: 'down', rise: 'getup', leap: 'jump', air: 'jump', land: 'land' };
export function animState(f) {
  if (f.cine) return CINE[f.cine] || f.cine;   // v1.30 falls and fly-throughs (stagefall.js) play over the game state
  if (f.ro && f.ro.phase === 'fall') return 'panic';
  if (f.ro && f.ro.phase === 'floor' && (f.dead || f.ro.t < 26)) return 'crash';   // the landing, then lying where they fell
  switch (f.state) {
    case 'stand': case 'idle': return f.crouch ? 'crouch' : f.guarding ? 'guard' : f.walk ? (Math.sign(f.walk) > 0 ? 'walk_forward' : 'walk_back') : 'idle';
    case 'walk': return 'walk_forward';
    case 'dash': case 'rushing': return 'dash'; case 'backdash': return 'backdash'; case 'side': return 'sidestep';
    case 'jumpsquat': return 'jump_start'; case 'air': return f.gliding ? 'glide' : f.jumpKind === 'back' && f.t < 40 ? 'backflip' : f.vy > 0 ? 'jump' : 'fall'; case 'land': return 'land';
    case 'roll': return 'roll_' + (f.rollKind || 'fwd'); case 'teleport': return f.vanished ? 'teleport_out' : 'teleport_in';
    case 'block': return f.crouch ? 'crouch_guard' : 'guard';
    case 'hit': return f.hitHeight === 'high' ? 'hit_high' : f.hitHeight === 'low' ? 'hit_low' : 'hit_mid';
    case 'launched': return 'launched'; case 'thrown': return 'thrown'; case 'down': return 'down'; case 'ko': return 'ko'; case 'getup': return 'getup';
    case 'charge': return 'charge'; case 'throwing': return 'throw'; case 'attack': return 'attack';
    case 'victory': return 'victory'; case 'intro': return 'intro';
    default: return f.state || 'idle';
  }
}
// crossfade times (seconds) by destination state; hits cut in fast, recoveries ease out
const FADE = { attack: .075, hit_high: .03, hit_mid: .03, launched: .05, thrown: .05, panic: .12, blown: .05, crash: .05, grab: .06, held: .06, guard: .07, crouch_guard: .07, land: .05, jump: .08, fall: .12,
  idle: .2, walk_forward: .16, walk_back: .16, dash: .08, backdash: .08, getup: .12, down: .1, ko: .1, victory: .25, charge: .12,
  roll_fwd: .04, roll_back: .04, roll_side: .04, backflip: .05, glide: .14, teleport_out: .03, teleport_in: .02 };
// when a set has no clip for a specific state, try the broader one before falling back to the procedural rig
const BROADER = { hit_high: 'hit', hit_mid: 'hit', hit_low: 'hit', crouch_guard: 'crouch', jump: 'air', fall: 'air', backdash: 'dash', jump_start: 'land', select_idle: 'idle',
  roll_fwd: 'roll', roll_back: 'roll', roll_side: 'roll', backflip: 'jump', glide: 'fall', teleport_out: 'teleport', teleport_in: 'teleport' };
const ARMED = /blade|sword|katana|odachi|scythe|spear|staff|bow|dual/i;

// v1.39.0 smoother moves (Aiden): a crossfade used to hold the old pose perfectly still while the new one faded in, so every
// change of move had a tiny stop in it. The old pose now coasts on with the speed it had, dying away as the new one takes over.
// Paired throws keep their exact hand contact.
const TWIST_OFF = typeof location !== 'undefined' && /[?&]notwist/.test(location.search);   // for comparing
const NO_COAST = /^(throw|thrown|held|grab|teleport|panic|crash|blown|hit)/, _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _ci = new THREE.Quaternion();
function poseVelocity(prev, cur, dt, out) {
  out = out || { dirs: {}, off: new THREE.Vector3(), q: new THREE.Quaternion() }; const cap = 14;
  for (const k in cur.dirs) out.dirs[k] = (out.dirs[k] || new THREE.Vector3()).subVectors(cur.dirs[k], prev.dirs[k]).divideScalar(dt).clampLength(0, cap);
  out.off.subVectors(cur.hipsOff, prev.hipsOff).divideScalar(dt).clampLength(0, 3);
  out.q.copy(prev.hipsQ).invert().premultiply(cur.hipsQ); out.dt = dt; out.t = 0; return out;
}
function coast(pose, v, dt) {
  const k = Math.exp(-v.t * 16) * dt; v.t += dt; if (k < 1e-5) return;
  for (const n in v.dirs) if (pose.dirs[n]) pose.dirs[n].addScaledVector(v.dirs[n], k).normalize();
  pose.hipsOff.addScaledVector(v.off, k); pose.hipsQ.premultiply(_cq.copy(_ci).slerp(_cq2.copy(v.q), Math.min(1, k / v.dt)));
}

export class AnimGraph {
  constructor(model, id, look = {}) {
    this.who = id;
    this.model = model; this.id = id; this.arch = look.arch || ''; this.style = look.style2 || ''; this.armed = (model.userData.rig?.weapons || []).length > 0 || ARMED.test(look.style || '');
    this.set = null; this.src = new Map(); this.cur = newPose(); this.from = null; this.fade = 1; this.fadeDur = .12; this.key = ''; this.clock = 0;
    this.levelHead = typeof id === 'string' && !/^(sports_|dance)/.test(id);
    this.nth = {}; this.lastState = ''; this.rate = 1; this.seed = Math.floor(Math.random() * 97);   // cosmetic only: which take of a list plays first
    this.tmp = newPose(); this.rigPose = newPose(); this.clipPose = newPose(); this.blended = newPose();
    loadLibrary().then(() => {
      this.base = this.set = setFor(id, this.arch, this.style);
      // transformed forms move like monsters (Aaron): the 'transformed' set (and an optional '<id>_transformed') sits on top
      const S = LIB.man.sets || {}; this.tfSet = { ...this.base, ...(S.transformed || {}), ...(S[id + '_transformed'] || {}) };
      // v1.28 (Amber: "I thought you stopped doing this?" - the seated slide on a knockdown): clips load on first use, so the
      // first knockdown of a match drew the procedural stand-in pose (half-seated, sliding) until the fall clip arrived.
      // The reaction takes a fight always needs are fetched as soon as the set is known.
      for (const k of ['idle', 'down', 'getup', 'ko', 'hit_high', 'hit_mid', 'hit_low', 'thrown', 'throw', 'guard', 'walk_forward', 'walk_back', 'dash', 'backdash', 'sidestep', 'victory', 'land']) {
        const v = this.base && this.base[k]; for (const cid of (Array.isArray(v) ? v : v ? [v] : [])) { const C = LIB.man.clips[cid]; if (C) { loadSource(C.src); const G = C.legs && LIB.man.clips[C.legs]; if (G) loadSource(G.src); } }
      }
      // v1.39 and so are his strikes: until its take arrived, the first jab or kick of a match fell back to a stiff stand-in pose
      for (const k in this.base || {}) if (/^(anim|move):|^_rush/.test(k)) { const v = this.base[k]; for (const cid of (Array.isArray(v) ? v : v ? [v] : [])) { const C = LIB.man.clips[cid]; if (C) { loadSource(C.src); const G = C.legs && LIB.man.clips[C.legs]; if (G) loadSource(G.src); } } }
    });
  }
  // v1.16 staged forms fight differently (Shun's UAT: Rai's base, Overflow Level 1 and Dark Impulse must read as three
  // fighters, not one boxer with an aura): '<id>_<form id>' (e.g. rai_overflow1, rai_darkImpulse) sits on top of the
  // transformed set for that form only
  formSet(form) {
    if (!form) return this.tfSet;
    const c = this.formSets || (this.formSets = {});
    if (!c[form]) { const S = LIB.man.sets || {}; c[form] = S[this.id + '_' + form] ? { ...this.tfSet, ...S[this.id + '_' + form] } : this.tfSet; }
    return c[form];
  }
  clipFor(state, f) {
    if (!this.set) return null;
    const mv = state === 'attack' ? f.move : null;
    const as = f.assault;   // v1.29.0 Tag Assault: each hit plays its own strike while he runs round the target
    if (as && f.state === 'rushing') { let id = this.set['anim:' + as.anim]; if (Array.isArray(id)) id = id[as.n % id.length]; const C = id && LIB.man.clips[id], rec = C && LIB.src.get(C.src), clip = rec && clipOf(rec, C); if (clip) { let sr = this.src.get(C.src); if (!sr) { sr = new SourceRig(rec); this.src.set(C.src, sr); } return { C, clip, sr, assault: as }; } }
    const rs = state === 'dash' && f.state === 'rushing' && f.rushScript && !f.rushScript.swarm && !as ? rushStrike(this.set, f, this.rushS || (this.rushS = {})) : null;
    if (rs) { const C = LIB.man.clips[rs.id], rec = C && LIB.src.get(C.src), clip = rec && clipOf(rec, C); if (C && !rec) loadSource(C.src);
      if (clip) { let sr = this.src.get(C.src); if (!sr) { sr = new SourceRig(rec); this.src.set(C.src, sr); } this.lastId = rs.id; return { C, clip, sr, shared: !!C.keys, rush: rs }; } }
    // styled grabs (knee, coil, slams, air) keep their own hand-keyed motion; the library throw is the standard one
    // styled throws: a set may give the style its own clip (throw_takedown / thrown_takedown); otherwise hand-keyed
    const gst = state === 'throw' ? f.grab && f.grab.style : state === 'thrown' ? f.thrownStyle : null, styled = gst && this.set[state + '_' + gst];
    if (state === 'throw' && gst && !styled && !(mv && this.set['move:' + mv])) return null;
    // the thrown fighter takes the library clip only for the standard throw (sim sets throwK for it) or a styled one with a clip
    if (state === 'thrown' && !styled && f.throwK == null) return null;
    let id = styled || (mv && (this.set['move:' + mv] || this.set['anim:' + (f.moves?.[mv]?.anim || '')])) || this.set[state] ||
      (state === 'attack' ? this.set[attackClass(f)] : this.set[BROADER[state]]);
    // v1.11: a list means variety - each new entry into the state takes the next clip (hit 1 looks different from hit 2)
    if (Array.isArray(id)) id = id[((this.nth[state] || 0) + this.seed) % id.length];
    this.lastId = id || null;   // audit: the library clip id this state resolved to
    let C = id && LIB.man.clips[id]; if (!C) return null;
    let rec = LIB.src.get(C.src); if (!rec) { loadSource(C.src); this.pendingSrc = true;
      // v1.52.6 (Amber: "plz tell me no one kicks like a dead cat"): a strike whose take has not arrived borrows one that has, instead of the stiff stand-in
      const an = state === 'attack' && !f.y && f.moves?.[mv]?.anim || '', L = /round|kick/.test(an) ? ['mma_kick', 'mma_kick_1', 'side_kick', 'kicking', 'ss_kick', 'gs_kick'] : null, alt = L && L.find(k => LIB.man.clips[k] && LIB.src.has(LIB.man.clips[k].src));
      if (!alt) return null; C = LIB.man.clips[alt]; rec = LIB.src.get(C.src); this.lastId = alt; }
    const clip = clipOf(rec, C); if (!clip) return null;
    let sr = this.src.get(C.src); if (!sr) { sr = new SourceRig(rec); this.src.set(C.src, sr); }
    return { C, clip, sr, shared: !!mv && (!this.set['move:' + mv] || !!C.strike) };
  }
  // clip time for this frame; attacks are warped onto the move's frame data (startup -> contact, active -> recover)
  // v1.28 planted footwork (Shun's combat-walking brief): during a walk the clip keeps the upper body, but the feet are
  // placed by the game - each foot stays nailed to the ground while it carries weight, and steps a compact distance
  // (set._stride = step length as a fraction of height) to its spot in the fighter's own stance once the body has
  // moved past it. Step length and cadence follow the ground the fighter really covers, so there is no skating and no
  // lunge; on release the feet keep their plant and ease back into the stance.
  footwork(stepK, dt) {
    const m = this.model, J = m.userData.glb.T && m.userData.glb.T.J; if (!J || !J.thL || !J.shL || !J.ftL || !J.thR || !J.shR || !J.ftR) return;
    const F = this.feet || (this.feet = { L: { a: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: -1 }, R: { a: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: -1 }, last: new THREE.Vector3(), v: new THREE.Vector3(), ok: false });
    m.updateWorldMatrix(true, true);
    const pos = m.getWorldPosition(_fw.p), q = m.getWorldQuaternion(_fw.q), fwd = _fw.f.set(0, 0, 1).applyQuaternion(q).setY(0).normalize(), rt = _fw.r.set(1, 0, 0).applyQuaternion(q).setY(0).normalize();
    const want = stepK ? 1 : 0; this.footW = Math.max(0, Math.min(1, (this.footW || 0) + (want ? dt / .08 : -dt / .16)));
    if (!F.ok || (stepK && !this.footOn)) {   // entering a walk: the feet start where the stance put them
      for (const s of ['L', 'R']) { const ft = J['ft' + s].getWorldPosition(_fw.t); F[s].a.copy(ft); F[s].t = -1;
        const off = _fw.t.sub(pos); F[s].stance = [off.dot(rt) * .85, off.y, off.dot(fwd) * .62]; }   // a tighter stance on the move: hips stay under the torso
      F.last.copy(pos); F.ok = true;
    }
    this.footOn = !!stepK;
    const H = this.H || 1.6, L = (stepK || .45) * H, lift = .07 * H;
    F.v.copy(pos).sub(F.last).divideScalar(Math.max(dt, 1e-3)).setY(0); F.last.copy(pos);
    const speed = F.v.length(), dir = speed > .05 ? _fw.d.copy(F.v).normalize() : _fw.d.copy(fwd);
    const Ts = Math.min(.22, Math.max(.1, .5 * L / Math.max(speed, .5)));
    for (const s of ['L', 'R']) {
      const o = s === 'L' ? 'R' : 'L', ft = F[s], st = ft.stance;
      const N = _fw.n.copy(pos).addScaledVector(rt, st[0]).addScaledVector(fwd, st[2]); N.y = pos.y + st[1];
      if (ft.t >= 0) { ft.t += dt / Ts; if (ft.t >= 1) { ft.t = -1; ft.a.copy(ft.to); } }
      else {
        // how far this leg can reach along the ground from its hip (a planted foot past that would be dragged)
        const hip = J['th' + s].getWorldPosition(_fw.u), legL = J['th' + s].getWorldPosition(_fw.w).distanceTo(J['sh' + s].getWorldPosition(_fw.H)) + J['sh' + s].getWorldPosition(_fw.H).distanceTo(J['ft' + s].getWorldPosition(_fw.K));
        const reach = Math.sqrt(Math.max(.01, (legL * .97) ** 2 - (hip.y - ft.a.y) ** 2));
        const behind = _fw.t.copy(ft.a).sub(N).dot(dir), far = _fw.t.copy(ft.a).sub(N).setY(0).length(), strain = _fw.t.copy(ft.a).sub(hip).setY(0).length() / reach;
        const otherOk = F[o].t < 0 || F[o].t > .6;
        // a step when the body has carried this foot half a step behind its stance spot, when the leg is near full
        // stretch, or (stopping) when the foot is out of its stance spot
        if (otherOk && ((stepK && speed > .2 && (behind < -L / 2 || strain > .9)) || (!stepK && far > .06 * H) || strain > 1)) {
          ft.from.copy(ft.a);
          let ahead = stepK && speed > .2 ? L / 2 + speed * Ts * .5 : 0;
          ft.to.copy(N).addScaledVector(dir, ahead); ft.to.y = N.y;
          // never land the foot beyond what the leg will reach from where the hip is when it lands
          const land = _fw.n.copy(hip).addScaledVector(dir, speed * Ts); land.y = ft.to.y;
          const off = _fw.t.copy(ft.to).sub(land).setY(0), dl = off.length();
          if (dl > reach * .85) ft.to.copy(land).addScaledVector(off.normalize(), reach * .85).setY(N.y);
          ft.t = 0;
        }
      }
      const T = _fw.g.copy(ft.t >= 0 ? ft.from : ft.a);
      if (ft.t >= 0) { const e = ft.t * ft.t * (3 - 2 * ft.t); T.lerp(ft.to, e); T.y += Math.sin(Math.PI * ft.t) * lift; }
      // blend toward the clip's own foot while the footwork fades in / out
      if (this.footW < 1) T.lerp(J['ft' + s].getWorldPosition(_fw.t), 1 - this.footW);
      (F.tgt || (F.tgt = {}))[s] = (F.tgt[s] || new THREE.Vector3()).copy(T);
    }
    // sink the hips into the stance when a wide stance needs it (a straight leg cannot reach a wide-planted foot)
    let need = 0;
    for (const s of ['L', 'R']) {
      const hip = J['th' + s].getWorldPosition(_fw.u), T = F.tgt[s];
      const legL = hip.distanceTo(J['sh' + s].getWorldPosition(_fw.w)) + J['sh' + s].getWorldPosition(_fw.w).distanceTo(J['ft' + s].getWorldPosition(_fw.K));
      const hd = Math.hypot(T.x - hip.x, T.z - hip.z), vy = Math.sqrt(Math.max(0, (legL * .96) ** 2 - hd * hd));
      need = Math.max(need, (hip.y - T.y) - vy);
    }
    this.hipDrop = (this.hipDrop || 0) + (Math.min(.25 * H, need) * this.footW - (this.hipDrop || 0)) * Math.min(1, dt * 14);
    if (this.hipDrop > .002) { const G = m.userData.glb, sc = m.getWorldScale(_fw.t).y || 1; G.holder.position.y -= this.hipDrop / sc; G.holder.updateMatrixWorld(true); }
    for (const s of ['L', 'R']) legIK(J['th' + s], J['sh' + s], J['ft' + s], F.tgt[s], fwd);
    if (!stepK && this.footW <= 0) F.ok = false;
  }
  clipTime(state, f, c, dt) {
    const d = c.clip.duration;
    if (c.rush) { const r = c.rush, tc = Math.min(d, (c.C.keys && c.C.keys.contact) ?? d * .42), x = r.t - r.at; return Math.max(0, Math.min(d, tc + (x < 0 ? x * Math.min(2.4, Math.max(1, 26 / r.lead)) : x * (r.fin ? 1 : 1.5)) / 60)); }
    if (c.assault) { const tc = Math.min(d, (c.C.keys && c.C.keys.contact) ?? d * .42); return Math.max(0, tc - .16 + .2 * c.assault.k); }
    if (state === 'attack' && f.moves) {
      const m = f.moves[f.move]; const fs = f.fs || (m ? [m.s, m.a, m.r] : [10, 4, 12]);
      const [s, a, r] = fs, mf = f._mf ?? f.mf ?? 0, k = c.C.keys || {};   // _mf: between two game steps on screens that are not 60 Hz
      const tc = Math.min(d, k.contact ?? d * .42), tr = Math.min(d, Math.max(tc, k.recover ?? d * .62));
      // v1.39 the shared strikes play at up to 2.4x the speed they were performed: a jab used to squeeze a second of shuffling
      // into its five start-up frames, so the wind-up was a twitch. Only the part around the strike plays now; same frame data.
      const cut = c.shared && !c.C.whole, t0 = cut ? Math.max(0, tc - s / 60 * 2.4) : 0, t1 = cut ? Math.min(d, k.end ?? d, tr + r / 60 * 1.9) : d;   // keys.end: stop there and ease home
      // _recoverHold > 1: the follow-through is held and then settles late (a deliberate recovery); same frame data
      const ru = Math.min(1, (mf - s - a) / Math.max(1, r)), hold = this.set._recoverHold || 1;
      return mf < s ? t0 + Math.pow(mf / Math.max(1, s), 1.2) * (tc - t0) : mf < s + a ? tc + ((mf - s) / Math.max(1, a)) * (tr - tc) : tr + Math.pow(ru, hold) * (t1 - tr);
    }
    // v1.06 clip options: "hold": seconds (a held pose, e.g. guard), "range": [a, b] (play only that slice),
    // "fit": "hitstun" (spread the slice over this hit's actual stun) or a frame count (spread it over that many frames)
    if (this.forceT != null) return Math.max(0, Math.min(d, this.forceT));   // v1.21 the caller scrubs the clip (tennis strokes)
    const C = c.C, r0 = C.range ? C.range[0] : 0, r1 = C.range ? Math.min(d, C.range[1]) : d;
    if (C.hold !== undefined) return Math.min(d, C.hold);
    if (C.fit === 'hitstun') { const u = Math.min(1, (f.t || 0) / Math.max(1, (f.t || 0) + (f.hitstun || 0))); return r0 + (.1 + .9 * (1 - Math.pow(1 - u, 1.5))) * (r1 - r0); }   // already recoiling on the frame of contact, then a slow settle
    if (typeof C.fit === 'number') return r0 + Math.min(1, (f.t || 0) / C.fit) * (r1 - r0);
    this.clock += dt * (C.speed || 1) * this.rate;
    return C.loop ? r0 + this.clock % (r1 - r0) : Math.min(r0 + this.clock, r1);
  }
  curlFor(state, f) {
    const rg = this.model.userData.rig; if (this.armed && !(rg && rg.grip && rg.grip.drawn && !(rg.bladeExt > .3))) return 'grip';   // retractable blades in: real fists
    if (state === 'attack') { const a = f.moves?.[f.move]?.anim || ''; return /blast|beam|install|charge|parry|lotus/.test(a) ? 'open' : /grab|throw/.test(a) ? 'claw' : 'fist'; }
    if (/guard|crouch_guard|charge/.test(state)) return 'fist';
    if (state === 'blown') return 'spread';
    if (/hit|launched|thrown|down|ko|panic|blown|held/.test(state)) return 'open'; if (state === 'grab') return f.grabT > 1.62 ? 'spread' : 'claw';
    return 'relaxed';
  }
  // v1.43 (Amber + Aaron: the charges "seem kinda off"): a charge used to strike one pose and slide along the ground in it. A clip
  // with "legs" keeps its own arms and shoulders and runs on another clip's legs for as long as the game is moving the fighter.
  runLegs(P, f, c, state) {
    if (!c.C.legs || state !== 'attack') return 0; const m = f.moves && f.moves[f.move]; if (!m || !(m.step > 0)) return 0;
    const C = LIB.man.clips[c.C.legs], rec = C && LIB.src.get(C.src); if (!rec) { if (C) loadSource(C.src); return 0; }
    const clip = clipOf(rec, C); if (!clip) return 0; let sr = this.src.get(C.src); if (!sr) { sr = new SourceRig(rec); this.src.set(C.src, sr); }
    const [s, a, r] = f.fs || [m.s, m.a, m.r], mf = f._mf ?? f.mf ?? 0, u = (mf - s - a) / Math.max(1, r * .45);
    const w = Math.max(0, Math.min(1, (mf - Math.max(0, s - 12)) / 3)) * (u <= 0 ? 1 : Math.max(0, 1 - u)); if (w <= 0) return 0;
    const slow = u > 0 ? 1 - .4 * Math.min(1, u) : 1, R = sr.sample(clip, (mf / 60 * 1.25 * slow) % clip.duration, this.legPose || (this.legPose = newPose()));
    for (const k of ['thL', 'shL', 'thR', 'shR']) if (P.dirs[k] && R.dirs[k]) P.dirs[k].lerp(R.dirs[k], w).normalize();
    for (const k of ['L', 'R']) if (P.toe[k] && R.toe[k]) P.toe[k].lerp(R.toe[k], w).normalize();
    for (const k of ['spine', 'chest']) if (P.dirs[k] && R.dirs[k]) P.dirs[k].lerp(R.dirs[k], w * .45).normalize();   // lean into it
    if (c.C.beast) {   // the whole body runs like an animal, bent low, until he reaches them; then the strike takes over
      const hit = f.hitDone || mf > s + a - 1; if (this.bSer !== f.atkSerial) { this.bSer = f.atkSerial; this.bHit = -1; } if (hit && this.bHit < 0) this.bHit = mf;
      const tk = c.C.tackle && this.bHit >= 0 ? Math.min(1, (mf - this.bHit + 1) / 2) : 0;
      const b = w * (this.bHit < 0 || c.C.tackle ? 1 : Math.max(0, 1 - (mf - this.bHit) / 3)), ln = c.C.beast * w * (this.bHit < 0 ? 1 : .55);
      for (const k in P.dirs) if (R.dirs[k] && !/^(th|sh)[LR]$/.test(k)) P.dirs[k].lerp(R.dirs[k], b).normalize();
      if (P.sh && R.sh) P.sh.lerp(R.sh, b).normalize();
      for (const k of ['spine', 'chest', 'neck']) if (P.dirs[k]) P.dirs[k].applyAxisAngle(_bx, ln * (k === 'neck' ? .35 : 1));
      for (const k of ['uaL', 'uaR', 'faL', 'faR']) if (P.dirs[k]) P.dirs[k].applyAxisAngle(_bx, ln * .35);
      if (tk > 0) {   // shoulder first: the left side turns into them, that arm folded across the chest
        const y = -.95 * tk * w; if (P.sh) P.sh.applyAxisAngle(_by, y); for (const k of ['uaR', 'faR']) if (P.dirs[k]) P.dirs[k].applyAxisAngle(_by, y);
        P.dirs.uaL.lerp(_mt.set(.12, -.55, .82).normalize(), tk * w).normalize(); P.dirs.faL.lerp(_mt.set(-.78, .1, .45).normalize(), tk * w).normalize();
      }
      P.hipsOff.y -= .05 * ln * (this.H || 1.7);
    }
    P.hipsQ.slerp(R.hipsQ, w * .7); P.hipsOff.y += (R.hipsOff.y - P.hipsOff.y) * w; return w;
  }
  // v1.47 (Amber: "they not doing normal walks and runs in Calamity Sports"): a dribble, a hold or any upper-body take on real walking or
  // running legs, played at the speed the player is really moving. opts.legs = { clip, rate, arm: 'L' | 'R' | null (an arm that swings free) }
  sportLegs(P, L, dt) {
    const want = L ? 1 : 0; this.slW = (this.slW || 0) + (want - (this.slW || 0)) * Math.min(1, dt * 11); if (this.slW < .01) return; if (L) this.slL = L; const Q = this.slL;
    const C = LIB.man.clips[Q.clip], rec = C && LIB.src.get(C.src); if (!rec) { if (C) loadSource(C.src); return; } const clip = clipOf(rec, C); if (!clip) return;
    let sr = this.src.get(C.src); if (!sr) { sr = new SourceRig(rec); this.src.set(C.src, sr); }
    if (this.slClip !== Q.clip) { const u = this.slDur ? (this.slT || 0) / this.slDur : 0; this.slClip = Q.clip; this.slDur = clip.duration; this.slT = u * clip.duration; }   // walk to run: the same foot stays in front
    this.slT = ((this.slT || 0) + dt * Q.rate) % clip.duration; const w = this.slW, R = sr.sample(clip, this.slT, this.legPose || (this.legPose = newPose()));
    for (const k of ['thL', 'shL', 'thR', 'shR']) if (P.dirs[k] && R.dirs[k]) P.dirs[k].lerp(R.dirs[k], w).normalize();
    for (const k of ['L', 'R']) if (P.toe[k] && R.toe[k]) P.toe[k].lerp(R.toe[k], w).normalize();
    for (const k of ['spine', 'chest']) if (P.dirs[k] && R.dirs[k]) P.dirs[k].lerp(R.dirs[k], w * .6).normalize();
    if (Q.arm) for (const k of ['ua' + Q.arm, 'fa' + Q.arm]) if (P.dirs[k] && R.dirs[k]) P.dirs[k].lerp(R.dirs[k], w * .75).normalize();
    P.hipsQ.slerp(R.hipsQ, w * .8); P.hipsOff.y += (R.hipsOff.y - P.hipsOff.y) * w;
  }
  // per render frame, after the procedural rig has been posed for this frame
  // v1.28 duration of the clip a state plays (callers that scrub a loop, e.g. the sports side shuffle)
  durOf(state) { const c = this.clipFor(state, { state: 'stand' }); return c && c.clip ? c.clip.duration : 0; }
  update(f, dt, followWeapons, opts = {}) {
    if (this.base) this.set = f.transformT ? this.formSet(f.tf?.form) : this.base;
    const state = opts.state || animState(f);
    this.H = f.H || 1.6;
    if (state !== this.lastState) { this.nth[state] = (this.nth[state] || 0) + 1; this.lastState = state; }
    this.rate = opts.rate || 1; this.forceT = opts.time ?? null;   // sports: locomotion clips play at the athlete's real ground speed
    if (this.set && this.set._rate && this.set._rate[state]) this.rate *= this.set._rate[state];   // a form's own tempo
    this.pendingSrc = false;
    let c = opts.procedural ? null : this.clipFor(state, f);
    // v1.28 (Amber: "they should always be moving"): a take that is still downloading never freezes the body - dance modes
    // ask for the idle to keep playing until it lands (fights keep their procedural fallback)
    if (!c && this.pendingSrc && opts.idleWhileLoading && state !== 'idle') c = this.clipFor('idle', f);
    const holdLast = !c && this.pendingSrc && /^(down|getup|ko)$/.test(state) && this.key;   // a fall still downloading: keep the last pose rather than the stand-in
    // v1.16 no foot skate: a walk clip that knows its own ground speed ("mps", m/s at 1x for a 1.78 m body) plays at the
    // fighter's real speed, scaled by height (a longer stride covers more ground per step)
    if (c && c.C.mps && /^(walk_forward|walk_back|sidestep)$/.test(state)) {
      const v = Math.hypot(f.vx || 0, f.vz || 0), want = v / (c.C.mps * (f.H || 1.78) / 1.78);
      this.walkRate = (this.walkRate || want) + (want - (this.walkRate || want)) * .25;
      this.rate *= Math.min(1.9, Math.max(.45, this.walkRate)) / (c.C.speed || 1);
    }
    const plant = !NO_STRIDE && this.set && this.set._stride && this.set._stride[state];   // v1.28 planted compact footwork (below)
    const key = state + '|' + (state === 'attack' ? f.move + '#' + (f.atkSerial || 0) : f.assault ? 'tag' + f.assault.n : c && c.rush ? 'rush' + c.rush.n : '') + '|' + (c ? c.C.clip : 'rig');
    this.strikeLimb = c && c.C.limb || null;
    if (key !== this.key) {
      if (this.key) { this.from = copyPose(this.cur, this.from || newPose()); this.vel = this.prev && this.pdt > .001 && this.pdt < .06 && !NO_COAST.test(state) && !NO_COAST.test(this.key) ? poseVelocity(this.prev, this.cur, this.pdt, this.vel || undefined) : null; this.fade = 0; this.fadeDur = f.assault ? .045 : c && c.rush ? .07 : FADE[state] ?? .12; }
      if (!this.key || state !== this.key.split('|')[0]) this.clock = 0;
      this.key = key;
    }
    let P;
    if (c) {
      P = c.sr.sample(c.clip, this.clipTime(state, f, c, dt), this.clipPose); if (c.C.yaw) turnPose(P, c.C.yaw); if (!c.C.mirror !== !opts.mirror) mirrorPose(P);
      // the deterministic sim owns where the fighter is: clip root travel is removed (height kept for jumps/crouches)
      if (c.C.root !== 'keep') {
        // v1.39 a strike keeps its weight shift: the hips start behind where they are at contact and drive through it (at
        // contact the body is exactly where the sim says, so reach and hit boxes don't change)
        if (c.shared && c.C.keys && this.levelHead) {
          let h = c.sr.hipsAt && c.sr.hipsAt.get(c.clip);
          if (!h) { (c.sr.hipsAt = c.sr.hipsAt || new Map()).set(c.clip, h = c.sr.sample(c.clip, c.C.keys.contact, this.tmp).hipsOff.clone()); }
          P.hipsOff.x = Math.max(-.18, Math.min(.18, (P.hipsOff.x - h.x) * .7)); P.hipsOff.z = Math.max(-.28, Math.min(.28, (P.hipsOff.z - h.z) * .7));
        } else { P.hipsOff.x = 0; P.hipsOff.z = 0; }
      }
      if (c.C.lift && P.hipsOff.y > 0) P.hipsOff.y *= c.C.lift;   // v1.42 a big leap squeezed into a fighting game's start-up: lower, so it reads as a leap and not a blink
      this.legW = this.runLegs(P, f, c, state);
      if (opts.legs || this.slW > .01) this.sportLegs(P, opts.legs, dt);
      if (c.C.rootY === 'none') P.hipsOff.y = 0;   // v1.21 the game owns the height (mocap jumps on a game jump would double it)
    }
    else P = holdLast ? copyPose(this.cur, this.clipPose || (this.clipPose = newPose())) : poseFromRig(this.model, this.rigPose);
    let curl = opts.curl || this.curlFor(state, f); if (!opts.curl && FISTS.has(this.who) && (curl === 'fist' || (curl === 'relaxed' && f.moves))) { curl = 'fist'; P.fingers = null; }
    P.curl.L = P.curl.R = curl;
    if (this.fade < 1 && this.from) { if (this.vel) coast(this.from, this.vel, dt); this.fade = Math.min(1, this.fade + dt / Math.max(.001, this.fadeDur)); const w = this.fade * this.fade * (3 - 2 * this.fade); P = blendPose(this.from, P, w, this.blended); }
    // the form's body layer eases in and out so a stance change never snaps
    // v1.29.0 (Amber: "why is Rai sinking into the ground while he's charging?"): the next crossfade starts from the pose
    // BEFORE the form layer. It used to start from the finished pose, so a form's crouch was added again on every state change;
    // Rai's stacked up until he was through the floor when the game flipped between charge and stand every frame.
    this.prev = copyPose(this.cur, this.prev || newPose()); this.pdt = dt;
    const layered = opts.surge > 0 || opts.powerUp > 0 || !!opts.cin; if (!layered) copyPose(P, this.cur);
    const fl = this.set && this.set._form, want = fl ? formWeight(state, f) : 0;
    this.formW = (this.formW || 0) + (want - (this.formW || 0)) * Math.min(1, dt * 7);
    if (fl || this.lastForm) { if (fl) this.lastForm = fl; if (this.formW > .005) P = formLayer(P === this.blended ? P : copyPose(P, this.blended), this.lastForm, this.formW, (this.clockT = (this.clockT || 0) + dt)); else if (!fl) this.lastForm = null; }
    // v1.28 (Amber: "hunch to transform, like Dragon Ball Z"): the power-up layer for the transformation build - squared up,
    // knees bent, back rounded forward, elbows bent with clenched fists pulled in at the hips, trembling harder as it builds
    // v1.28 (Amber: "a burst of power going through them" before the stance): the surge at the burst - chest thrown forward
    // with a curve in the back, bent arms driven further back, standing tall - then it lets go into the stance
    if (opts.surge > 0) P = surgeLayer(P === this.blended ? P : copyPose(P, this.blended), Math.min(1, opts.surge), (this.puT = (this.puT || 0) + dt));
    if (opts.powerUp > 0) P = powerUpLayer(P === this.blended ? P : copyPose(P, this.blended), Math.min(1, opts.powerUp), (this.puT = (this.puT || 0) + dt));
    // v1.22 (Amber): heads stay level in a fight - many guard / idle takes hold the head cocked to one side. The sideways
    // part of the neck and head directions is mostly taken out (a nod and a turn stay); hit reactions keep theirs.
    if (this.levelHead && !/^(hit|launched|thrown|down|ko|getup|roll|backflip|panic|blown|crash|grab|held)/.test(state)) {
      for (const d of [P.dirs.neck, P.headDir]) if (d) { d.x *= .12; d.normalize(); }
      // v1.56 (Amber on Shinichi: "his neck looks like hunchback of notredam"): his sword stance bowed the upper back and neck twice as far forward as anyone else's. An iaido swordsman stands tall:
      // most of the lean comes out of the back and neck while he stands, walks and guards, a little of it while he strikes
      const tall = STAND_TALL[f && f.id]; if (tall) { const to = /^(idle|walk|guard|block|crouch|side|taunt|intro|win)/.test(state) ? 1 : .35; this.tallW = (this.tallW ?? to) + (to - (this.tallW ?? to)) * Math.min(1, dt * 8);
        for (const [d, k] of [[P.dirs.spine, .3], [P.dirs.chest, tall], [P.dirs.neck, tall], [P.headDir, tall * .6]]) if (d && d.z > 0) { d.z *= 1 - k * this.tallW; d.normalize(); } 
        // (Amber: "his neck is still slightly cocked") the same stance leaned him sideways with one shoulder up, and the head tipped back the other way: straight up and down, shoulders level
        // (Amber: "he should be able to stand straight") the neck keeps the exact angle to the chest it was modelled with, so neck, collar and jaw line up like in her model
        const R = this.model.userData.glb, J = R && R.B; if (J && J.chest && J.neck && J.head && P.dirs.neck) { if (R.neckLean === undefined) { const n = J.head.position; R.neckLean = Math.atan2(n.z, n.y) || 0; } const w = this.tallW, cz = Math.atan2(P.dirs.chest ? P.dirs.chest.z : 0, P.dirs.chest ? P.dirs.chest.y : 1) * .5, a = Math.atan2(P.dirs.neck.z, P.dirs.neck.y), b = a + (R.neckLean + cz - a) * w; P.dirs.neck.set(P.dirs.neck.x, Math.cos(b), Math.sin(b)).normalize(); }
        const st = .9 * this.tallW; for (const d of [P.dirs.spine, P.dirs.chest, P.dirs.neck, P.headDir]) if (d) { d.x *= 1 - st; d.normalize(); }
        if (P.sh) { P.sh.y *= 1 - st; P.sh.z *= 1 - .8 * this.tallW; P.sh.normalize(); } }   // and his chest turns away no more than the others (19 degrees put his tie beside his chin)
    }
    if (layered) copyPose(P, this.cur);
    if (this.strike) { this.strike.C = c ? c.C : null; this.strike.id = this.lastId; const e = this.model.matrixWorld.elements; this.strike.cam = e[2] >= 0 ? 1 : -1; }
    const drive = this.levelHead && !TWIST_OFF ? strikeLayer(P === this.blended ? P : (P = copyPose(P, this.blended)), f, state, Object.assign(this.strike || (this.strike = { d: new THREE.Vector3(), low: 0 }), { cap: !!c }), dt) : null;
    // paired throws keep their exact hand contact, and the dances and sports were tuned without the twist
    const tw = !this.levelHead || TWIST_OFF || /^(throw|thrown|held|grab|panic|blown|crash)/.test(state) ? 0 : 1; this.tw = (this.tw || 0) + (tw - (this.tw || 0)) * Math.min(1, dt * 14); P.twist = this.tw;
    const rg = this.model.userData.rig; if (rg) rg.cut = c && c.C.sig && c.C.sig.b && state === 'attack' ? sigBlade(f, c.C.sig, this.model, this.cutG || (this.cutG = {})) : c && c.C.cut === 'real' ? realCut(P, f, state, this.model, this.cutR || (this.cutR = {}), c.C) : c && c.C.cut && (state === 'attack' || c.rush) ? swordCut(c.C, c.rush ? c.rush.f : f, _sl.v.set(0, 0, 1).applyQuaternion(this.model.getWorldQuaternion(_sl.q)), this.cutS || (this.cutS = {})) : null; if (rg && rg.cut) rg.cut.off = (rg.grip && rg.grip.off) || 0;
    if (rg && rg.grip && rg.grip.off) twinCarry(rg, state, this.model, dt);
    if (opts.cin) P = cinLayer(P === this.blended ? P : copyPose(P, this.blended), opts.cin);
    if (!opts.cin && GIANT.test(f.id || '') && this.levelHead && !/^(down|ko|thrown|launched|roll|getup)/.test(state)) giantLayer(P === this.blended ? P : (P = copyPose(P, this.blended)), f.id);
    applyDirPose(this.model, P, followWeapons);
    if (drive && !(c && this.legW > .05)) plantFeet(this.model, drive, followWeapons);
    // v1.29.0 charging: the knees of a hand-keyed pose don't always fold as far as the hips drop, so stand him on his soles
    // v1.43 the same for strikes thrown from the ground (Pierre's and Machai's back foot sank), with room for a rolled ankle
    const onFeet = state === 'charge' ? 1 : this.levelHead && !(f.y > .02) && (state === 'attack' || (c && c.rush)) ? .5 : 0;
    if (onFeet) { const G = this.model.userData.glb, J = G && G.T && G.T.J;
      if (J && J.ftL && J.ftR) { if (G.sole === undefined) { const q = new THREE.Vector3(); for (const [b, r] of G.rest) b.quaternion.copy(r); const y = G.holder.position.y; G.holder.position.y = 0; this.model.updateMatrixWorld(true); const my = this.model.getWorldPosition(q).y; G.sole = Math.min(J.ftL.getWorldPosition(q).y, J.ftR.getWorldPosition(q).y) - my; G.holder.position.y = y; applyDirPose(this.model, P, followWeapons); }
        const my = this.model.getWorldPosition(_lh.a).y, low = Math.min(J.ftL.getWorldPosition(_lh.b).y, J.ftR.getWorldPosition(_lh.b).y) - my, sc = this.model.getWorldScale(_lh.a).y || 1;
        if (low < G.sole * onFeet) { G.holder.position.y += (G.sole * onFeet - low) / sc; G.holder.updateMatrixWorld(true); if (followWeapons) followWeapons(); } } }
    if (this.model.userData.glb && (plant || this.footW > 0)) this.footwork(plant, dt);
    if (this.levelHead && !/^(hit|launched|thrown|down|ko|getup|roll|backflip|panic|blown|crash|grab|held)/.test(state)) { levelHeadWorld(this.model); const cid = CHIN_UP[this.model.userData.chinId] !== undefined ? this.model.userData.chinId : f.id, nod = CHIN_UP[cid]; if (nod) chinUp(this.model, state === 'attack' ? nod + 16 : nod, state === 'attack' ? null : cid); }
    if (LOOK_AHEAD[f.id] && this.levelHead) { const on = /^(idle|walk|guard|block|crouch|side|charge|dash|backdash|land|intro)/.test(state) ? 1 : 0; this.gazeW = (this.gazeW ?? on) + (on - (this.gazeW ?? on)) * Math.min(1, dt * 9); if (this.gazeW > .01) { lookAhead(this.model, this.gazeW); levelHeadWorld(this.model); } }
    return !!c;
  }
}
// v1.56 (Amber on Shinichi: "why isn't he looking straight?"): his takes hold the face 16 degrees off to the side with the chin up (Baburu 9). While they stand, walk or guard the face now goes to the opponent:
// a third of the turn in the neck, the rest in the head, so it is a neck turning and not a head on a swivel. Strikes and hit reactions keep the performer's own look.
const LOOK_AHEAD = { shinichi: 1, baburu: 1 };
const _la = { f: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), h: new THREE.Quaternion(), p: new THREE.Quaternion(), i: new THREE.Quaternion() };
function faceAxis(model, head) {   // which way the face points in the head joint's own space, from the bind pose
  let sk = null; model.userData.glb.g.traverse(o => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.includes(head)) sk = o.skeleton; }); if (!sk) return null;
  const at = re => { const i = sk.bones.findIndex(b => re.test(b.name)); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()); };
  const h = at(/Head$/i), p = at(/Hips$/i), l = at(/LeftArm$/i), r = at(/RightArm$/i); if (!h || !p || !l || !r) return null;
  return new THREE.Vector3().crossVectors(l.sub(r), h.sub(p)).normalize().transformDirection(sk.boneInverses[sk.bones.indexOf(head)]);
}
function lookAhead(model, w) {
  const B = model.userData.glb && model.userData.glb.B, head = B && B.head, neck = B && B.neck; if (!head || !neck) return;
  if (head.userData.cwFace === undefined) head.userData.cwFace = faceAxis(model, head); const ax = head.userData.cwFace; if (!ax) return;
  for (const [b, k] of [[neck, .35], [head, 1]]) {
    head.updateWorldMatrix(true, false); _la.f.copy(ax).transformDirection(head.matrixWorld); _la.w.setFromMatrixColumn(model.matrixWorld, 2).normalize(); if (_la.f.dot(_la.w) < .2) return;
    _la.q.setFromUnitVectors(_la.f, _la.w); _la.q.slerp(_la.i.identity(), 1 - k * w); b.getWorldQuaternion(_la.h); b.parent.getWorldQuaternion(_la.p); b.quaternion.copy(_la.p.invert().multiply(_la.q.multiply(_la.h))); b.updateMatrixWorld(true);
  }
}
// v1.44.2 (Amber: "touch up Shinichi's face"): his stance took his chin to his chest (59 degrees), so his bangs hid the whole face. The nod
// (degrees from upright) eases into this limit; hit reactions are skipped like above
// v1.45.0 (Amber: "check other faces"): these stared at the floor too, so their hair covered their faces
const CHIN_UP = { shinichi: 5, semuda: 48, semuda_ponytail: 30, akira: 6, akira_gi: 6, awar_aries: 6, seccla_aries: 3, pierre: 6, esther: 10, yuta: 14, adrian: 16, baburu: 9, baburu_street: 9 };
// v1.46 (Amber: "she needs to look like a baddie"): Semuda's stance tipped her head back and made her look sad; she looks at you from under her lids
const CHIN_DOWN = { semuda: 27, semuda_ponytail: 10 };
function chinUp(model, deg, id) {
  const B = model.userData.glb && model.userData.glb.B, head = B && B.head, top = model.userData.headTopBone; if (!head || !top) return;
  head.updateMatrixWorld(true); head.getWorldPosition(_lh.a); top.getWorldPosition(_lh.b); const up = _lh.up.subVectors(_lh.b, _lh.a); if (up.lengthSq() < 1e-10) return; up.normalize();
  _lh.rt.setFromMatrixColumn(model.matrixWorld, 2).setY(0); if (_lh.rt.lengthSq() < 1e-8) return; _lh.rt.normalize();
  const f = up.dot(_lh.rt), a = Math.atan2(f, up.y), lim = deg * Math.PI / 180; const low = (CHIN_DOWN[id] || 0) * Math.PI / 180, far = lim * .6; if (a <= far && !(low && a < low)) return;
  const to = a < low ? low + (a - low) * .15 : far + lim * .4 * (1 - Math.exp(-(a - far) / (lim * .8)));
  _lh.b.set(0, 1, 0).cross(_lh.rt).normalize(); _lh.q.setFromAxisAngle(_lh.b, to - a); head.getWorldQuaternion(_lh.hq); head.parent.getWorldQuaternion(_lh.pq);
  head.quaternion.copy(_lh.pq.invert().multiply(_lh.q.multiply(_lh.hq))); head.updateMatrixWorld(true);
}
// v1.26 (Amber: "just keep his head straight"): after the pose is on the bones, take out any sideways tilt of the head in
// world space - whatever caused it (the take, the spine lean, a form layer). Nods and turns stay; hit reactions are skipped.
const _lh = { up: new THREE.Vector3(), rt: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), hq: new THREE.Quaternion() };
function levelHeadWorld(model) {
  const B = model.userData.glb && model.userData.glb.B, head = B && B.head; if (!head) return;
  const top = model.userData.headTopBone !== undefined ? model.userData.headTopBone : (model.userData.headTopBone = head.children.find(o => o.isBone && /headtop/i.test(o.name)) || null); if (!top) return;
  head.updateMatrixWorld(true); head.getWorldPosition(_lh.a); top.getWorldPosition(_lh.b);
  const up = _lh.up.subVectors(_lh.b, _lh.a); if (up.lengthSq() < 1e-10) return; up.normalize();
  _lh.rt.setFromMatrixColumn(model.matrixWorld, 0).setY(0); if (_lh.rt.lengthSq() < 1e-8) return; _lh.rt.normalize();
  const side = up.dot(_lh.rt); if (Math.abs(side) < .01) return;
  const want = _lh.b.copy(up).addScaledVector(_lh.rt, -side).normalize();
  _lh.q.setFromUnitVectors(up, want);
  head.getWorldQuaternion(_lh.hq); head.parent.getWorldQuaternion(_lh.pq);
  head.quaternion.copy(_lh.pq.invert().multiply(_lh.q.multiply(_lh.hq))); head.updateMatrixWorld(true);
}
// ---------------------------------------------------------------------------------------------------------------------
// v1.16 form body layer. A set's "_form" reshapes whatever clip is playing, so a form has its own silhouette, weight and
// breathing on top of its clips (character frame: +Y up, facing +Z, the fighter's left is +X). Fields (all optional):
//   upright  0..1  straighten spine/chest/neck toward vertical       chest   lean the chest back (chest out)
//   stare    tip the head forward-down onto the opponent             armsOut / armsDown   upper arms away from the body / lower
//   fore     forearms forward (fists loaded in front)                stance  knees out (wider base)
//   crouch   lower the hips (fraction of hip height)                 breath  [amplitude, rate]   tremor  amplitude
// Full weight while standing, walking, guarding; light during attacks (the strike keeps its shape); off when hit/down.
function formWeight(state, f) {
  if (/^(idle|select_idle|walk_forward|walk_back|sidestep|guard|crouch_guard|crouch|dash|backdash|charge|land|victory|intro)$/.test(state)) return 1;
  if (state === 'throw' || state === 'thrown') return 0;   // paired throws keep their exact hand contact
  // v1.18 (Aaron: Rai's transformed kick looked weaker than his base kick): the form's posture layer (upright, arms out,
  // braced) used to stay at 45% through wind-up and recovery and damped the strike itself; strikes now play almost
  // untouched (5% through the hit, 15% either side) and the form posture comes back only as the recovery finishes
  if (state === 'attack') { const m = f.moves?.[f.move]; const fs = f.fs || (m ? [m.s, m.a, m.r] : [10, 4, 12]); const mf = f.mf || 0; return mf < fs[0] ? .15 : mf < fs[0] + fs[1] ? .05 : .15 + .85 * Math.max(0, (mf - fs[0] - fs[1]) / Math.max(1, fs[2]) - .5) * 2; }
  return 0;
}
// v1.39 (Amber: "should feel like they're fighting, not like a 5 year old playing with action figures"): what an animator adds
// on top of a capture. Every hand or foot strike, for every fighter: load away from the target, drive hips and shoulders
// through it, reach full extension on the frame of contact, hold it through the hit freeze, then settle. The feet stay
// planted (plantFeet), so the hips can drop and lunge without the body sliding. Looks only: reach and frame data are the sim's.
// how far up or down a straight punch points: at the other fighter's chin, whatever the height difference
const aimY = f => f._foeH ? Math.max(-.8, Math.min(.5, (f._foeH * .84 - (f.H || 1.6) * .8) / Math.max(.45, (f._foeD || 1) * .8))) : 0;
// v1.40 where the blade points during a captured cut (mesh3d.js layBlade). a: angle around the body from the forearm (or, for the
// two-handed swing, from straight up); negative = still behind the swing
const _bx = new THREE.Vector3(1, 0, 0), _by = new THREE.Vector3(0, 1, 0);
function swordCut(C, f, fwd, out) {
  const m = f.moves?.[f.move], fs = f.fs || (m ? [m.s, m.a, m.r] : null); if (!fs) return null;
  const mf = f._mf ?? f.mf ?? 0, u = Math.min(1, mf / Math.max(1, fs[0])), v = Math.max(0, mf - fs[0]) / Math.max(1, fs[1] + fs[2] * .45), k = Math.min(1, v), q = 1 - (1 - k) * (1 - k);
  out.fwd = (out.fwd || new THREE.Vector3()).copy(fwd); out.over = C.cut === 'over'; out.w = Math.min(1, mf / 3) * (v <= 1 ? 1 : Math.max(0, 1 - (v - 1) * 2.2));
  if (C.cut === 'plant') { out.over = true; out.tilt = 0; out.face = 0; out.w = Math.min(1, mf / 3) * (v <= 1.6 ? 1 : Math.max(0, 1 - (v - 1.6) * 2)); out.a = u < 1 ? -.35 + 3.3 * Math.pow(u, 2.2) : 2.95; return out; }   // v1.43 Mammon's sheet: straight down into the earth
  if (C.cut === 'stab') { out.over = true; out.a = u < 1 ? 1.15 + .4 * u * u : 1.55; return out; }      // levelled the whole way in
  if (C.cut === 'rise') { out.over = true; out.a = u < 1 ? 2.75 - 1.5 * Math.pow(u, 1.8) : 1.25 - 1.2 * q; return out; }   // from the ground up past the chin
  if (out.over) { out.a = u < 1 ? -.9 + 2.5 * Math.pow(u, 2.4) : 1.6 + .75 * q; out.tilt = 0; out.face = 0; return out; }
  const sg = C.cut === 'back' ? -1 : 1; out.sg = sg;
  out.a = sg * (u < 1 ? -1.5 + 1.4 * Math.pow(u, 2) : -.1 + .95 * q); out.face = .55 * u * (1 - q);
  out.tilt = u < 1 ? .75 * (1 - u) + .06 : .06 - .2 * q; return out;
}
// v1.41 Nico's combat sheet: ready = both katanas low and forward; moving = trailing behind; kicking = swept back and out
const CARRY = { ready: [.3, -.42, .86], move: [.55, .6, .58], kick: [.86, .45, -.24], up: [.42, .86, .3], guard: [-.5, .84, .22] };
function twinCarry(rg, state, model, dt) {
  const k = rg.carry || (rg.carry = { L: new THREE.Vector3(0, 0, 1), R: new THREE.Vector3(0, 0, 1), w: 0, d: new THREE.Vector3(...CARRY.ready) });
  const c = rg.cut ? null : /^(idle|crouch$|stand|select_idle|sidestep|land)/.test(state) ? CARRY.ready : /^(walk|run|dash|jump|fall|air|rushing)/.test(state) ? CARRY.move : state === 'attack' ? CARRY.kick : /^(victory|taunt)/.test(state) ? CARRY.up : /guard/.test(state) ? CARRY.guard : null;
  const e = Math.min(1, dt * 14); if (c) k.d.lerp(_sl.v.set(...c), e).normalize(); k.w += ((c || rg.cut ? 1 : 0) - k.w) * e;
  const q = model.getWorldQuaternion(_sl.q); k.L.copy(k.d).applyQuaternion(q); k.R.set(-k.d.x, k.d.y, k.d.z).applyQuaternion(q);
}
// v1.42 multi-hit supers used to jog on the spot while the hits landed. Now the fighter throws a string of his own strikes, each
// one arriving exactly on a hit, and the finisher arrives on the finisher. Looks only: the script's timing is the sim's.
const RUSH = { blade: ['anim:slash', 'anim:slash2', 'move:hook', 'anim:slash2'], kicks: ['anim:cross', 'anim:roundhouse', 'anim:hook', 'anim:roundhouse'], fists: ['anim:cross', 'anim:hook', 'anim:uppercut', 'anim:jab', 'anim:cross', 'anim:roundhouse'], ranged: ['anim:blast'] };
function rushStrike(set, f, out) {
  const sc = f.rushScript, ev = sc.every || 6, end = (sc.hits || 1) * ev, fin = end + (sc.cinematic ? 12 : 8), t = f.rushT || 0;
  const per = Math.max(1, Math.round(13 / ev)) * ev, N = Math.max(1, Math.floor(end / per)), last = Math.min(end, N * per);
  let n = Math.max(0, Math.floor((t - per * .4) / per)), isFin = t > last + Math.min(5, (fin - last) * .4); if (n > N - 1) n = N - 1;
  const mv = f.moves && f.moves[f.move], blade = sc.blade || (mv && mv.blade && !mv.gun), ranged = sc.ranged && !blade;
  const own = set['move:' + f.move], list = ranged ? RUSH.ranged : blade ? RUSH.blade : sc.kicks ? RUSH.kicks : RUSH.fists;
  let id = isFin ? (sc.fin && sc.fin.anim && set['anim:' + sc.fin.anim]) || (sc.fin && sc.fin.blade || blade ? set['move:power'] || set['anim:power'] : set['anim:power']) : (ranged && own) || set[list[n % list.length]];
  const mine = set['_rush:' + f.move]; if (mine) id = isFin ? mine[mine.length - 1] : mine[n % (mine.length - 1)];   // v1.43 each super is its own string; the last one is the finisher
  else if (!ranged && set._rush) id = isFin && set._rushEnd ? set._rushEnd : set._rush[n % set._rush.length];   // a fighter's own string (greatswords, clubs, beasts)
  if (Array.isArray(id)) id = id[(isFin ? 0 : Math.floor(n / 2)) % id.length]; if (!id) return null;
  out.id = id; out.n = isFin ? 'F' : n; out.fin = isFin; out.t = t; out.at = isFin ? fin : (n + 1) * per; out.lead = Math.max(3, isFin ? fin - last - 4 : n ? per * .6 : per);
  const p = out.f || (out.f = { moves: {}, fs: [1, 4, 10], mf: 0 }); p.fs[0] = Math.round(out.lead); p.mf = Math.max(0, t - out.at + p.fs[0]); return out;
}
// v1.42 the new sword takes were performed with a sword in hand, so the blade goes where the performer's knuckles pointed it:
// little finger to index finger, leaning a little toward the fingertips
function realCut(P, f, state, model, out, C) {
  const attack = state === 'attack', m = attack && f.moves?.[f.move], fs = attack ? f.fs || (m ? [m.s, m.a, m.r] : null) : null, mf = f._mf ?? f.mf ?? 0;
  out.real = out.real || { L: new THREE.Vector3(), R: new THREE.Vector3() }; const q = model.getWorldQuaternion(_sl.q); let ok = false;
  for (const s of ['L', 'R']) { if (!P.across[s] || !P.hand[s]) { out.real[s].set(0, 0, 0); continue; } out.real[s].copy(P.across[s]).multiplyScalar(-1).addScaledVector(P.hand[s], .25).normalize().applyQuaternion(q); ok = true; }
  if (C && C.mirror && out.real.L.lengthSq() > .1) out.real.R.copy(out.real.L);   // a mirrored two-handed swing: the grip that led is now the left one
  out.w = !attack ? 1 : fs ? Math.min(1, mf / 3) * Math.max(0, Math.min(1, 1 - (mf - fs[0] - fs[1] - fs[2] * .7) / Math.max(1, fs[2] * .3))) : 1;
  return ok ? out : null;
}
const _sl = { v: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) };
const NO_REACH = /hook|uppercut|elbow|knee|headbutt|slash|blade|draw|cut|spin|blast|beam|charge|install|parry|lotus|grab|throw|capoeira/, NO_DRIVE = /blast|beam|charge|install|parry|lotus|grab|throw|capoeira|teleport|rush/;
// v1.43 (Amber: "special moves should be unique"): every special has its own shape. A clip's "sig" names where each arm winds up (w)
// and where it ends (h), as [left, right], over the real capture that moves the legs, hips and body. '.' leaves that arm to the
// performer. l lean, t turn, c sink into the knees, b / bw where the blade points at the hit / in the wind-up. tools/signatures.py
// writes them. Directions: +Y up, +Z at the opponent, the fighter's left is +X (written for the left arm, mirrored for the right).
const ARM = {
  F: [[.12, -.16, .98], [-.06, .1, 1]], U: [[.22, .96, .12], [-.06, 1, .06]], V: [[.35, .62, .7], [.1, .75, .65]], O: [[.96, -.12, .22], [.95, .1, .28]], Q: [[.8, .3, .1], [.25, .95, .1]],
  T: [[.7, .7, 0], [.55, .83, .05]], N: [[.3, -.95, .06], [.06, -.98, .2]], M: [[.62, -.74, .1], [.5, -.8, .32]], B: [[.36, -.55, -.75], [.2, -.55, -.8]], H: [[.3, -.6, -.74], [-.1, -.12, .98]],
  C: [[.42, -.8, .42], [-.72, .42, .55]], X: [[.18, -.42, .88], [-.86, .42, .3]], Y: [[.42, .84, .34], [-.62, .74, .24]], E: [[.88, .2, -.3], [-.3, .72, .62]], G: [[.12, -.8, .58], [0, -.95, .3]],
  S: [[.26, -.72, .64], [.02, .52, .85]], A: [[.68, -.7, -.2], [-.66, -.52, .54]], K: [[.28, -.22, .93], [-.3, .9, .3]], W: [[-.32, -.12, .94], [-.82, .04, .56]], L: [[.5, -.62, .6], [.3, .1, .95]],
  J: [[.92, -.05, -.38], [.6, .1, .8]], D: [[.14, -.5, .86], [0, -.52, .86]], R: [[.75, .1, .64], [-.55, .12, .83]], Z: [[.55, .3, -.78], [.1, .85, .5]]
};
const _sg = new THREE.Vector3(), _sb = new THREE.Vector3();
// The fight is seen from the side, where an arm held out sideways disappears into the body. So a wide shape opens the chest toward
// the camera (S.cam: +1 when the camera is on the fighter's left) and those arms turn with it; arms aimed at the opponent stay on him.
const WIDE = { O: 1, T: 1, Q: .9, M: .9, J: .7, U: .5, A: .8, Y: .5, Z: .5, X: .5, B: .4, N: .3, R: .5, C: .35, E: .5, S: .2, K: .15, W: .3, D: .2 };
const openOf = a => a ? ((WIDE[a[0]] || 0) + (WIDE[a[1]] || 0)) * .5 : 0;
function sigLayer(P, f, G, S, t) {
  const m = f.moves?.[f.move]; if (!m) return; const [s, a, r] = f.fs || [m.s, m.a, m.r], mf = f._mf ?? f.mf ?? 0, sm = x => (x = Math.max(0, Math.min(1, x))) * x * (3 - 2 * x);
  const u = mf / Math.max(1, s), v = mf - s - a, out = 1 - sm((v - r * .35) / Math.max(1, r * .55)), w = sm(u / .4) * out, h = sm((u - .58) / .42), kick = u >= 1 ? Math.exp(-(mf - s) / 5) : 0;
  const live = Math.sin(t * 9) * .02 + (a > 14 && u >= 1 && v < 0 ? Math.sin(t * 41) * .018 : 0);
  const oy = (S.cam || 1) * 1.05 * (openOf(G.w) * w * (1 - h) + (G.h ? openOf(G.h) * w * h : 0));
  for (const [q, sx, i] of [['L', 1, 0], ['R', -1, 1]]) for (const [b, j] of [['ua', 0], ['fa', 1]]) {
    const wa = G.w && ARM[G.w[i]], ha = G.h && ARM[G.h[i]], d = P.dirs[b + q]; if (!d || (!wa && !ha)) continue;
    _sg.copy(d); if (wa) _sg.set(wa[j][0] * sx, wa[j][1], wa[j][2]); _sg.normalize();
    if (wa && WIDE[G.w[i]]) _sg.applyAxisAngle(_sl.up, oy);
    if (ha) { _sb.set(ha[j][0] * sx, ha[j][1], ha[j][2]).normalize(); if (WIDE[G.h[i]]) _sb.applyAxisAngle(_sl.up, oy); const dot = _sg.dot(_sb); if (dot < -.3) _sg.x += sx * .5 * h * (1 - h) * 4; _sg.lerp(_sb, h).normalize(); } else if (wa) _sg.lerp(d, h).normalize();
    _sg.y += live * (j ? 1.6 : 1); d.lerp(_sg, ha ? w : w * (1 - h)).normalize();
    if (w > .4 && ha) { P.hand[q] = null; P.across[q] = null; }
  }
  const D = P.dirs, k = w * (h + .35 * kick), wd = w * (1 - h) * .5, L = (G.l || 0) * (G.l > 0 ? 1.6 : .8), l = L * k - L * wd, y = (G.t || 0) * k - (G.t || 0) * wd + oy;
  for (const [n, q] of [['spine', .8], ['chest', 1]]) if (D[n]) { D[n].z += l * q; D[n].normalize(); }
  if (y) { P.hipsQ.premultiply(_sl.q.setFromAxisAngle(_sl.up, y * .6)); if (P.sh) P.sh.applyAxisAngle(_sl.up, y); if (P.look) P.look.lerp(_sg.set(0, 0, 1), w).normalize(); }
  S.d.y -= (G.c || 0) * 2 * (k + wd * .8);
}
// where the blade points in a signature move
function sigBlade(f, G, model, out) {
  const m = f.moves?.[f.move]; if (!m) return null; const [s, a, r] = f.fs || [m.s, m.a, m.r], mf = f._mf ?? f.mf ?? 0, u = Math.min(1, mf / Math.max(1, s)), h = Math.max(0, Math.min(1, (u - .55) / .45)), q = model.getWorldQuaternion(_sl.q);
  out.real = out.real || { L: new THREE.Vector3(), R: new THREE.Vector3() }; const A = G.bw || G.b, B = G.b; _sg.set(A[0] + (B[0] - A[0]) * h, A[1] + (B[1] - A[1]) * h, A[2] + (B[2] - A[2]) * h); if (_sg.lengthSq() < .05) _sg.y += .5;
  out.real.R.copy(_sg).normalize().applyQuaternion(q); out.real.L.set(-_sg.x, _sg.y, _sg.z).normalize().applyQuaternion(q);
  out.w = Math.min(1, mf / 4) * Math.max(0, Math.min(1, 1 - (mf - s - a - r * .4) / Math.max(1, r * .5))); return out;
}
function strikeLayer(P, f, state, S, dt) {
  const D = P.dirs, m = state === 'attack' ? f.moves?.[f.move] : null, CC = S.C || {}, claw = /claw|swipe/.test(S.id || ''), anim = CC.cut ? 'slash' : (m && m.anim) || '', limb = CC.limb || (m && m.limb) || '';   // v1.43 the take decides which arm hits
  S.d.set(0, 0, 0); S.kick = null; let e = 0;
  if (m && !m.air && !f.y && !NO_DRIVE.test(anim)) {
    const fs = f.fs || [m.s, m.a, m.r], mf = f._mf ?? f.mf ?? 0, u = mf / Math.max(1, fs[0]);
    if (u < 1) e = u < .55 ? -Math.sin(u / .55 * Math.PI / 2) * Math.min(1, fs[0] / 9) : -Math.min(1, fs[0] / 9) + (1 + Math.min(1, fs[0] / 9)) * Math.pow((u - .55) / .45, 1.6);
    else { const v = Math.max(0, mf - fs[0] - fs[1]) / Math.max(1, fs[2]); e = Math.max(0, 1 - v * 1.7); e = e * e * (3 - 2 * e); }
  }
  // ready to fight: a little lower and forward at all times, lower still in the strike
  const low = /^(idle|guard|attack|hit_high|hit_mid|hit_low)$/.test(state) && !f.y ? .045 : 0; S.low += (low - S.low) * Math.min(1, dt * 10);
  S.d.y = -S.low;
  // kicks are left exactly as performed (Amber, 2026-12-22: "no one kicks like that in a real fight"): the hip turn, the lean and
  // the follow-through are already in the MMA takes, and anything added on top makes them stiff
  if (m && m.gun && !m.blade) e = 0;   // aiming, not punching
  if (/^(ft|sh|th)/.test(limb) || /kick|sweep|round/.test(anim)) e = 0;
  if (m && CC.sig) { if (CC.sig.h) e = 0; sigLayer(P, f, CC.sig, S, S.clock = (S.clock || 0) + dt); }
  if (e) {
    const k = (S.cap ? .75 : 1) * Math.min(1.35, .75 + .35 * (m.pow || 1)), L = /L$/.test(limb), foot = /^(ft|sh|th)/.test(limb) || /kick|sweep|round/.test(anim), sweep = /sweep|low/.test(anim), side = L ? -1 : 1, on = Math.max(0, e), back = Math.max(0, -e);
    let yaw = S.cap && /slash|overhead/.test(anim) ? 0 : side * (foot ? .16 : .2) * e * k;   // the striking side goes back, then through
    if (on && P.sh) { const turned = side * Math.atan2(-P.sh.z, P.sh.x); yaw *= Math.max(0, Math.min(1, (1.15 - turned) / .6)); }   // a take that already turns this far needs no more
    if (P.look) P.look.lerp(_sl.v.set(0, 0, 1), .75 * Math.abs(e)).normalize();   // eyes on the target
    P.hipsQ.premultiply(_sl.q.setFromAxisAngle(_sl.up, yaw * .8));
    if (P.sh) P.sh.applyAxisAngle(_sl.up, yaw * 1.9);
    const lean = foot ? -.24 * on + .1 * back : (.26 + Math.max(0, -aimY(f)) * .35) * on - .1 * back;   // bends down to a shorter opponent
    for (const [n, a] of [['spine', .8], ['chest', 1]]) if (D[n]) { D[n].z += lean * a * k; if (foot) D[n].x += side * .16 * on; D[n].normalize(); }
    if (D.neck) { D.neck.z += (foot ? .1 : .05) * on; D.neck.normalize(); }
    S.d.z = foot ? .03 * on : (.13 * on - .09 * back) * k; S.d.y -= (foot ? .02 : .05) * Math.abs(e) * k;
    const hs = /R$/.test(limb) ? 'R' : 'L', sx = hs === 'L' ? 1 : -1;
    if (!foot && /^(hand|fa|ua)/.test(limb)) {
      const ua = D['ua' + hs], fa = D['fa' + hs], ot = hs === 'L' ? 'R' : 'L';
      if (back && !CC.cut && !CC.beast && !claw) { ua.z -= .55 * back; ua.x += sx * .15 * back; ua.normalize(); }
      if (on && !NO_REACH.test(anim) && !CC.cut && !CC.beast && !claw) {   // v1.43 a straight arm is for punches: it was bending club swings, claws and tackles out of shape
        const w = on * .8; _sl.v.set(-sx * .12, aimY(f), 1).normalize(); ua.lerp(_sl.v, w).normalize(); fa.lerp(_sl.v, w).normalize(); }
      const fo = D['fa' + ot]; if (on && !NO_REACH.test(anim) && fo) { fo.lerp(_sl.v.set(sx * .35, .75, .55).normalize(), on * .45).normalize(); }   // the other hand snaps back to guard
    } else if (foot) {
      S.kick = hs; const th = D['th' + hs], sh = D['sh' + hs];
      if (back) { sh.z -= .4 * back; sh.normalize(); }
      if (on && !/knee/.test(anim)) sh.lerp(_sl.v.copy(th).normalize(), on * .7).normalize();   // the leg snaps straight
      for (const q of ['L', 'R']) { const ua = D['ua' + q]; if (ua && !sweep) { ua.x += (q === 'L' ? 1 : -1) * .3 * on; ua.z -= .25 * on; ua.normalize(); } }   // arms swing out for balance
    }
  }
  P.hipsOff.add(S.d); return S;
}
// the hips moved by the strike layer: put the standing foot (or feet) back where it was, bending the knees for it
function plantFeet(model, S, followWeapons) {
  if (S.d.lengthSq() < 1e-6) return; const G = model.userData.glb, J = G && G.T && G.T.J; if (!J || !J.thL || !J.shL || !J.ftL || !J.thR || !J.shR || !J.ftR) return;
  const sc = model.getWorldScale(new THREE.Vector3()).y || 1, dw = S.d.clone().multiplyScalar(G.hipH).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(sc), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion())), base = model.getWorldPosition(new THREE.Vector3()).y;
  for (const s of ['L', 'R']) { if (S.kick === s) continue; const T = J['ft' + s].getWorldPosition(new THREE.Vector3()); if (T.y - base > .45 * G.hipH * sc) continue;
    const knee = J['sh' + s].getWorldPosition(new THREE.Vector3()).sub(J['th' + s].getWorldPosition(new THREE.Vector3())), a = J['ft' + s].getWorldPosition(new THREE.Vector3()).sub(J['th' + s].getWorldPosition(new THREE.Vector3())).normalize(); knee.addScaledVector(a, -knee.dot(a)); knee.normalize().addScaledVector(fwd, .6);   // keep the knee bending the way it already does
    legIK(J['th' + s], J['sh' + s], J['ft' + s], T.sub(dw), knee); }
  G.holder.updateMatrixWorld(true); if (followWeapons) followWeapons();
}
const _fu = new THREE.Vector3();
function formLayer(P, F, w, t) {
  const D = P.dirs, br = F.breath ? Math.sin(t * (F.breath[1] || 2)) * F.breath[0] : 0, tr = F.tremor ? (Math.sin(t * 47) * .6 + Math.sin(t * 61 + 1) * .4) * F.tremor : 0;
  const up = (k, u, back = 0) => { if (!D[k]) return; _fu.set(0, 1, -back); _fu.normalize(); D[k].lerp(_fu, u * w).normalize(); };
  if (F.upright) { up('spine', F.upright, 0); up('chest', F.upright, (F.chest || 0) + br); up('neck', F.upright * .8, 0); }
  else if (F.chest || br) { if (D.chest) { D.chest.z -= ((F.chest || 0) + br) * w; D.chest.normalize(); } }
  if (F.stare && D.neck) { D.neck.z += F.stare * w; D.neck.normalize(); }
  if (tr) { for (const k of ['spine', 'neck']) if (D[k]) { D[k].x += tr * w; D[k].normalize(); } }
  const arm = (ua, fa, sx) => {
    if (D[ua]) { D[ua].x += sx * (F.armsOut || 0) * w; D[ua].y -= (F.armsDown || 0) * w; D[ua].normalize(); }
    if (D[fa] && F.fore) { D[fa].z += F.fore * w; D[fa].normalize(); }
  };
  arm('uaL', 'faL', 1); arm('uaR', 'faR', -1);
  if (F.stance) { if (D.thL) { D.thL.x += F.stance * w; D.thL.normalize(); } if (D.thR) { D.thR.x -= F.stance * w; D.thR.normalize(); } }
  if (F.crouch) P.hipsOff.y -= F.crouch * w;
  if (br) P.hipsOff.y += br * .15 * w;
  return P;
}
const _pu = { v: new THREE.Vector3(), id: new THREE.Quaternion() };
const PU = { spine: [0, .9, .44], chest: [0, .76, .65], neck: [0, .95, .28], head: [0, 1, -.04],
  uaL: [.58, -.72, -.38], faL: [-.22, -.62, .75], thL: [.26, -.8, .52], shL: [.06, -.96, -.26], toeL: [.12, -.3, .95] };
// v1.44 the body acts Aaron's panels (engine3d/tfboards.js): each pose is where the bones point, the left arm written out and the right mirrored
// unless it has its own (uaR ...). cin = { a, b, m: how far from pose a to pose b, tr: tremble, t }
const C0 = { sp: [0, 1, .02], ch: [0, 1, 0], nk: [0, .98, .16], hd: [0, 1, .02], ua: [.3, -.95, .02], fa: [.14, -.95, .26], th: [.16, -.985, .05], sh: [.04, -1, -.05], hip: 0, cu: 'fist' };
const CIN = Object.fromEntries(Object.entries({
  stand: {}, stare: { sp: [0, .98, .16], ch: [0, .97, .22], nk: [0, .93, .36], hd: [0, .97, .22] }, down: { ch: [0, .95, .3], nk: [0, .8, .6], hd: [0, .76, .65], sp: [0, .99, .1] },
  back: { ch: [0, .94, -.34], nk: [0, .9, -.4], hd: [0, .78, -.62], ua: [.4, -.9, -.15], cu: 'open' },
  power: { ch: [0, .99, .1], hd: [0, .98, .16], ua: [.62, -.77, .04], fa: [.3, -.86, .42], th: [.3, -.95, .08], sh: [.02, -.99, -.12], hip: -.045 },
  crouch: { sp: [0, .93, .36], ch: [0, .9, .44], nk: [0, .92, .4], hd: [0, .99, .1], ua: [.66, -.7, .26], fa: [.1, -.8, .6], th: [.34, -.86, .38], sh: [.02, -.95, -.3], hip: -.12, cu: 'claw' },
  scream: { sp: [0, .97, -.22], ch: [0, .84, -.52], nk: [0, .97, -.2], hd: [0, .9, -.4], ua: [.66, -.68, -.3], fa: [.36, -.84, .4], th: [.28, -.94, .2], sh: [.02, -.96, -.26], hip: -.05, cu: 'claw' },
  hold: { sp: [0, .97, .24], ch: [0, .9, .42], nk: [0, .8, .6], hd: [0, .8, .6], ua: [.86, .3, .42], fa: [-.6, .78, .02], th: [.24, -.95, .16], sh: [.02, -.97, -.2], hip: -.04, cu: 'claw' },
  reach: { ch: [0, .99, .1], hd: [0, .99, .12], uaR: [-.3, -.5, .81], faR: [.06, .18, .98], cuR: 'claw' },
  swell: { ch: [0, .99, -.1], hd: [0, .99, .1], ua: [.84, -.53, .04], fa: [.72, -.52, .46], th: [.2, -.98, .04], cu: 'spread' },
  blades: { ch: [0, .98, .16], hd: [0, .98, .16], ua: [.56, -.82, .06], fa: [.46, -.86, .22], th: [.3, -.95, .1], sh: [.02, -.98, -.16], hip: -.05, cu: 'claw' },
  shrug: { hd: [0, .99, .12], uaR: [-.5, -.72, .48], faR: [-.74, .3, .6], cuR: 'open', ua: [.34, -.93, .1] },
  throat: { sp: [0, .97, .24], ch: [0, .92, .38], nk: [0, .97, .2], hd: [0, .88, -.46], uaR: [-.4, -.6, .69], faR: [.62, .74, .24], cuR: 'claw', ua: [.6, -.7, .38], fa: [-.2, -.5, .84], cu: 'claw', th: [.24, -.95, .2], sh: [.02, -.96, -.26], hip: -.06 },
  fours: { sp: [0, .52, .85], ch: [0, .16, .99], nk: [0, .1, .99], hd: [0, -.12, .99], ua: [.24, -.96, .12], fa: [.06, -.99, .12], th: [.2, -.97, .16], sh: [.04, -.12, -.99], hip: -.5, cu: 'spread', knee: 1 }
}).map(([k, v]) => [k, Object.assign({}, C0, v)]));
const _cn = { a: new THREE.Vector3(), b: new THREE.Vector3(), id: new THREE.Quaternion() };
function cinLayer(P, q) {
  const A = CIN[q.a] || CIN.stand, B = CIN[q.b] || A, m = q.m, D = P.dirs, tr = q.tr * (Math.sin(q.t * 53) * .6 + Math.sin(q.t * 71 + 1.3) * .4);
  const mix = (d, k, mx, kr) => { if (!d) return; const g = (S, o) => { const own = mx < 0 && S[kr], v = own || S[k]; o.set(v[0] * (own ? 1 : mx), v[1], v[2]).normalize(); }; g(A, _cn.a); g(B, _cn.b); d.copy(_cn.a).lerp(_cn.b, m).normalize(); };
  mix(D.spine, 'sp', 1); mix(D.chest, 'ch', 1); mix(D.neck, 'nk', 1); mix(P.headDir = P.headDir || new THREE.Vector3(), 'hd', 1);
  const br = Math.sin(q.t * 3.4) * .03; if (D.chest) { D.chest.z += br; D.chest.x += tr * .4; D.chest.normalize(); }
  for (const [s, mx] of [['L', 1], ['R', -1]]) { mix(D['ua' + s], 'ua', mx, 'uaR'); mix(D['fa' + s], 'fa', mx, 'faR'); mix(D['th' + s], 'th', mx); mix(D['sh' + s], 'sh', mx);
    P.hand[s] = null; P.across[s] = null; P.curl[s] = (m > .5 ? (mx < 0 && B.cuR) || B.cu : (mx < 0 && A.cuR) || A.cu); if (P.toe[s]) P.toe[s].set(.14 * mx, (m > .5 ? B : A).knee ? -.7 : -.3, (m > .5 ? B : A).knee ? -.7 : .95).normalize(); const u = D['ua' + s]; if (u) { u.x += tr * mx; u.z += tr * .7; u.normalize(); } }
  P.fingers = null; P.look = null; P.sh = null; P.hipsQ.copy(_cn.id); P.hipsOff.set(0, A.hip + (B.hip - A.hip) * m + tr * .1, 0); return P;
}
// v1.44 (Amber: "Mammon and Diastre are too stretchy like squish toys"): the captures come from ordinary people folding in half. On a body
// this thick that reads as rubber, so the trunk of the two giants leans and twists only so far; their arms and legs do the rest
const GIANT = /^(mammon|diastre)$/, _gi = { up: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3() };
function giantLayer(P) {
  const D = P.dirs, cap = (d, deg) => { if (!d) return; const lim = deg * Math.PI / 180, a = d.angleTo(_gi.up); if (a <= lim * .7) return;
    const over = a - lim * .7, to = lim * .7 + lim * .3 * (1 - Math.exp(-over / (lim * .3)));   // eases into the limit, never a hard stop
    _gi.v.copy(d).addScaledVector(_gi.up, -d.y); if (_gi.v.lengthSq() < 1e-8) return; _gi.v.normalize(); d.copy(_gi.v).multiplyScalar(Math.sin(to)); d.y = Math.cos(to); };
  cap(D.spine, 24); cap(D.chest, 33); cap(D.neck, 34); cap(P.headDir, 34);
  if (P.twist) P.twist *= .6;
}
function powerUpLayer(P, k, t) {
  const D = P.dirs, w = k * k * (3 - 2 * k), tr = (.012 + .05 * k * k) * (Math.sin(t * 53) * .6 + Math.sin(t * 71 + 1.3) * .4);
  const to = (d, a, mx = 1) => d && d.lerp(_pu.v.set(a[0] * mx, a[1], a[2]).normalize(), w).normalize();
  to(D.spine, PU.spine); to(D.chest, PU.chest); to(D.neck, PU.neck);
  // the head is held upright from the first frame (Amber: "why is he cocking his head?") - no clip tilt, no nod into the hunch
  P.headDir = (P.headDir || new THREE.Vector3(0, 1, 0)).lerp(_pu.v.set(...PU.head).normalize(), Math.min(1, k * 4)).normalize();
  for (const [s, mx] of [['L', 1], ['R', -1]]) {
    to(D['ua' + s], PU.uaL, mx); to(D['fa' + s], PU.faL, mx); to(D['th' + s], PU.thL, mx); to(D['sh' + s], PU.shL, mx);
    if (P.toe[s]) to(P.toe[s], PU.toeL, mx); P.hand[s] = null; P.across[s] = null; P.curl[s] = 'fist';
    const ua = D['ua' + s]; if (ua) { ua.x += tr * mx; ua.z += tr * .7; ua.normalize(); }
  }
  P.fingers = null;
  if (D.chest) { D.chest.x += tr * .5; D.chest.normalize(); }
  P.hipsQ.slerp(_pu.id, w);                                  // square to the camera, no bladed stance
  P.hipsOff.y += (-.11 - P.hipsOff.y) * w + tr * .15;        // the knee bend (keeps the feet on the floor)
  return P;
}
const SU = { spine: [0, .95, -.3], chest: [0, .8, -.6], neck: [0, .97, .2], head: [0, .95, -.3],
  uaL: [.42, -.5, -.76], faL: [.14, -.74, -.66], thL: [.12, -.99, .02], shL: [.04, -1, 0], toeL: [.12, -.3, .95] };
function surgeLayer(P, k, t) {
  const D = P.dirs, w = k * k * (3 - 2 * k), tr = .035 * k * (Math.sin(t * 59) * .6 + Math.sin(t * 83 + .7) * .4);
  const to = (d, a, mx = 1) => d && d.lerp(_pu.v.set(a[0] * mx, a[1], a[2]).normalize(), w).normalize();
  to(D.spine, SU.spine); to(D.chest, SU.chest); to(D.neck, SU.neck);
  P.headDir = (P.headDir || new THREE.Vector3(0, 1, 0)).lerp(_pu.v.set(...SU.head).normalize(), w).normalize();
  for (const [s, mx] of [['L', 1], ['R', -1]]) {
    to(D['ua' + s], SU.uaL, mx); to(D['fa' + s], SU.faL, mx); to(D['th' + s], SU.thL, mx); to(D['sh' + s], SU.shL, mx);
    if (P.toe[s]) to(P.toe[s], SU.toeL, mx); if (w > .5) { P.hand[s] = null; P.across[s] = null; P.curl[s] = 'fist'; }
    const ua = D['ua' + s]; if (ua) { ua.x += tr * mx; ua.normalize(); }
  }
  if (w > .5) P.fingers = null;
  if (D.chest) { D.chest.x += tr * .6; D.chest.normalize(); }
  P.hipsQ.slerp(_pu.id, w); P.hipsOff.y += (0 - P.hipsOff.y) * w + tr * .1;
  return P;
}
function attackClass(f) {
  const m = f.moves?.[f.move]; if (!m) return 'attack_light';
  if (m.cost || /ult|super/i.test(f.move)) return 'attack_super';
  if (m.proj || /blast|beam/.test(m.anim || '')) return 'attack_special';
  if (m.grab || /grab|throw/.test(m.anim || '')) return 'attack_grab';
  if (m.air) return 'attack_air';
  if ((m.pow || 1) >= 1.3 || (m.dmg || 0) >= 14) return m.limb && /^ft|^sh|^th/.test(m.limb) ? 'attack_heavy_kick' : 'attack_heavy';
  return m.limb && /^ft|^sh|^th/.test(m.limb) ? 'attack_light_kick' : 'attack_light';
}
