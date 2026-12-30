// v1.58 (Amber: "Arms should not go through boobs"): keeps the arms outside the front of the body.
// clearance.js took one bone direction as "forward" (true for Michelle, not for newer models), tested only the forearm, and gave every arm one thickness.
// This one reads the model itself, in its bind pose: how far the chest reaches forward and to the side at each height, and how thick each arm is along its length
// (sleeves and gauntlets included). Where an arm would sink in, elbow and wrist move out just far enough; bone lengths and the hand's own angle stay.
import * as THREE from 'three';
const ARM = /arm|elbow|hand|wrist|finger|thumb|index|middle|ring|pinky/i, SKIP = /hair|head|neck|jaw|eye|loc_|braid|pony|band|acc_|cloth|leg|foot|toe|wing|tail/i;
export const GUARDED = new Set(['semuda', 'baburu', 'esther', 'mahje']);
let on = true; export function setArmGuard(v) { on = !!v; }
export const guardReport = { L: 0, R: 0 };
const V = () => new THREE.Vector3(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), S = V(), E = V(), H = V(), E0 = V(), H0 = V(), P = V(), Q = V(), N = V(), D1 = V(), D2 = V(), W = V(), hq = new THREE.Quaternion(), pq = new THREE.Quaternion(), dq = new THREE.Quaternion();
const KS = [[0, .5], [0, .62], [0, .74], [0, .86], [0, 1], [1, .15], [1, .3], [1, .45], [1, .6], [1, .75], [1, .9], [1, 1.05]];
const FINGER = /(Index|Middle|Pinky|Thumb)(\d)$/i;   // the hand can hang or bend back, so its real finger joints are tested, not a line on from the forearm
function fingers(M, s, ha) { if (!M.fing) M.fing = {}; if (!M.fing[s]) { const o = []; ha.traverse(b => { const m = b.isBone && FINGER.exec(b.name); if (m && (+m[2] === 1 || +m[2] >= 3)) o.push(b); }); M.fing[s] = o; } return M.fing[s]; }

function build(G) {
  const B = G.B, meshes = []; let sk = null, ci = -1;
  G.g.traverse(o => { if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) { const i = o.skeleton.bones.indexOf(B.chest); if (i >= 0) { meshes.push(o); if (!sk) { sk = o.skeleton; ci = i; } } } });
  if (!sk || !B.hips || !B.neck) return null;
  const at = b => { const i = sk.bones.indexOf(b); return i < 0 ? null : V().setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert()); };
  const hip = at(B.hips), neck = at(B.neck), J = {}; for (const s of ['L', 'R']) J[s] = [at(B['ua' + s]), at(B['fa' + s]), at(B['hand' + s])];
  if (!hip || !neck || [...J.L, ...J.R].some(x => !x)) return null;
  const up = neck.clone().sub(hip), span = up.length(); up.divideScalar(span); const left = J.L[0].clone().sub(J.R[0]); left.addScaledVector(up, -left.dot(up)).normalize(); const fwd = left.clone().cross(up).normalize();
  const c = span * .024, NY = 60, NX = 61, NZ = 50, y0 = span * .3, front = new Float32Array(NY * NX).fill(-1e9), rad = { L: new Float32Array(KS.length), R: new Float32Array(KS.length) }, bag = { L: KS.map(() => []), R: KS.map(() => []) }, pts = [];
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, a = o.skeleton.bones.map(b => ARM.test(b.name) ? (/Left|L$|_L/.test(b.name) ? 1 : 2) : SKIP.test(b.name) ? 3 : 0), n = pos.count, X = new Float32Array(n * 3), T = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const w = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) w[a[si.getComponent(i, k)] || 0] += sw.getComponent(i, k);
      P.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); const arm = w[1] > .75 ? 'L' : w[2] > .75 ? 'R' : null;
      if (arm) { const A = J[arm]; for (let k = 0; k < KS.length; k++) { const [sg, t] = KS[k], p = A[sg], q = A[sg + 1]; D1.copy(q).sub(p); const L = D1.length(); D1.divideScalar(L); D2.copy(P).sub(p); const u = D2.dot(D1) / L; if (Math.abs(u - t) < .07) bag[arm][k].push(D2.addScaledVector(D1, -u * L).length()); } }
      P.sub(hip); X[i * 3] = P.dot(left); X[i * 3 + 1] = P.dot(up); X[i * 3 + 2] = P.dot(fwd); T[i] = w[0] > .7 ? 1 : 0; }
    const ix = g.index, M = ix ? ix.count : n; for (let t = 0; t + 2 < M; t += 3) { const A = ix ? ix.getX(t) : t, C = ix ? ix.getX(t + 1) : t + 1, D = ix ? ix.getX(t + 2) : t + 2; if (!T[A] || !T[C] || !T[D] || X[A * 3 + 1] < y0) continue;
      let e = 0; for (let k = 0; k < 3; k++) e = Math.max(e, Math.abs(X[A * 3 + k] - X[C * 3 + k]), Math.abs(X[A * 3 + k] - X[D * 3 + k])); const s = Math.min(12, Math.ceil(e / c));
      for (let u = 0; u <= s; u++) for (let v = 0; u + v <= s; v++) { const f = s ? u / s : 0, h = s ? v / s : 0, r = 1 - f - h; pts.push(X[A * 3] * r + X[C * 3] * f + X[D * 3] * h, X[A * 3 + 1] * r + X[C * 3 + 1] * f + X[D * 3 + 1] * h, X[A * 3 + 2] * r + X[C * 3 + 2] * f + X[D * 3 + 2] * h); if (!s) break; } }
  }
  if (pts.length < 600) return null;
  for (const s of ['L', 'R']) for (let k = 0; k < KS.length; k++) { const b = bag[s][k].sort((x, y) => x - y); rad[s][k] = b.length > 5 ? Math.min(span * .16, b[Math.floor(b.length * .8)]) : span * .07; }
  // the front, one cell bigger to each side and two up and down (the chest moves), then how wide the body is at each depth
  const side = new Float32Array(NY * NZ).fill(-1e9);
  for (let i = 0; i < pts.length; i += 3) { const y = Math.round((pts[i + 1] - y0) / c), x = Math.round(pts[i] / c) + 30, z = Math.min(NZ - 1, Math.floor(pts[i + 2] / c)); if (x < 1 || x >= NX - 1) continue;
    for (let j = -2; j <= 2; j++) { const yy = y + j; if (yy < 0 || yy >= NY) continue; for (let d = -1; d <= 1; d++) { const q = yy * NX + x + d; if (pts[i + 2] > front[q]) front[q] = pts[i + 2]; }
      const ax = Math.abs(pts[i]); for (let k = 0; k <= z; k++) if (ax > side[yy * NZ + k]) side[yy * NZ + k] = ax; } }
  return { inv: sk.boneInverses[ci], hip, up, left, fwd, span, c, y0, NY, NX, NZ, front, side, rad, len: Object.fromEntries(['L', 'R'].map(s => [s, [J[s][0].distanceTo(J[s][1]), J[s][1].distanceTo(J[s][2])]])) };
}
const bil = (A, w, h, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0; let s = 0, n = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const a = A[Y * w + X]; if (a < -1e8) continue; const k = (i ? u : 1 - u) * (j ? v : 1 - v) + 1e-6; s += a * k; n += k; } return n > .3 ? s / n : -1e9; };
// how far this point has to move, and which way (N): out to the front or out to its own side, whichever is nearer
function depth(M, sg, p, r) {
  Q.copy(p).sub(M.hip); const x = Q.dot(M.left), y = Q.dot(M.up), z = Q.dot(M.fwd), yy = (y - M.y0) / M.c; if (yy < 0 || yy > M.NY - 1 || z < -M.span * .02) return 0;
  const f = bil(M.front, M.NX, M.NY, x / M.c + 30, yy); if (f < -1e8) return 0; const df = f + r - z; if (df <= 0) return 0;
  const w = bil(M.side, M.NZ, M.NY, Math.max(0, z) / M.c, yy), dl = w < -1e8 ? 1e-4 : w + r - sg * x; if (dl <= 0) return 0;
  const h = Math.hypot(df, dl); N.copy(M.fwd).multiplyScalar(dl / h).addScaledVector(M.left, sg * df / h); return df * dl / h * Math.min(1, (z + M.span * .02) / (M.span * .06));
}
function aimTo(bone, from, now, to) {   // turn a bone in the world so that its child direction goes from `now` to `to`
  D1.copy(now).sub(from).normalize(); D2.copy(to).sub(from).normalize(); dq.setFromUnitVectors(D1, D2); bone.parent.getWorldQuaternion(pq); bone.quaternion.premultiply(pq.clone().invert().multiply(dq).multiply(pq)).normalize(); bone.updateMatrixWorld(true);
}
export function guardArms(model, id) {
  const G = model.userData.glb; if (!on || !G || !G.g || !G.B || !GUARDED.has(String(id).split(':')[0].replace(/_(street|ponytail)$/, ''))) return false;
  if (G.armGuard === undefined) { try { G.armGuard = build(G); } catch (e) { G.armGuard = null; console.warn('[CW3D] arm guard', id, e.message); } }
  const M = G.armGuard, B = G.B; if (!M) return false; let moved = false;
  B.chest.updateWorldMatrix(true, false); _m.multiplyMatrices(B.chest.matrixWorld, M.inv); _i.copy(_m).invert(); const pad = M.span * .012;
  for (const s of ['L', 'R']) {
    const ua = B['ua' + s], fa = B['fa' + s], ha = B['hand' + s], sg = s === 'L' ? 1 : -1, R = M.rad[s]; ua.updateWorldMatrix(true, true);
    S.setFromMatrixPosition(ua.matrixWorld).applyMatrix4(_i); E.setFromMatrixPosition(fa.matrixWorld).applyMatrix4(_i); H.setFromMatrixPosition(ha.matrixWorld).applyMatrix4(_i); const tips = fingers(M, s, ha).map(b => V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(_i).sub(H)), fr = M.span * .042; E0.copy(E); H0.copy(H); const L1 = E.distanceTo(S), L2 = H.distanceTo(E); let worst = 0;
    for (let it = 0; it < 14; it++) { let bd = 0, bk = -1;
      for (let k = 0; k < KS.length; k++) { const [q, t] = KS[k]; if (q) P.copy(E).lerp(H, t); else P.copy(S).lerp(E, t); const d = depth(M, sg, P, R[k] + pad); if (d > bd) { bd = d; bk = k; W.copy(N); } }
      for (let k = 0; k < tips.length; k++) { const d = depth(M, sg, P.copy(H).add(tips[k]), fr); if (d > bd) { bd = d; bk = 100; W.copy(N); } }
      if (!it) worst = bd; if (bd < M.span * .002) break; const [q, t] = bk === 100 ? [1, 1] : KS[bk];
      if (!q) E.addScaledVector(W, bd / t); else { const u = Math.min(1, t), w = (1 - u) * (1 - u) + u * u; E.addScaledVector(W, bd * (1 - u) / w); H.addScaledVector(W, bd * u / w); }
      E.sub(S).setLength(L1).add(S); H.sub(E).setLength(L2).add(E); }
    guardReport[s] = worst;
    // eased: on a fast swing the way out can flip in one picture, so the correction itself moves at most a few centimetres a picture
    { const now = performance.now(), m = M.mem || (M.mem = {}), k = m[s] || (m[s] = { e: V(), h: V(), t: 0 }), cap = M.span * .055, fresh = now - k.t > 400; k.t = now;
      for (const [o, a, b] of [[k.e, E, E0], [k.h, H, H0]]) { D1.copy(a).sub(b); if (!fresh) { D1.sub(o); const l = D1.length(); if (l > cap) D1.multiplyScalar(cap / l); D1.add(o); } o.copy(D1); a.copy(b).add(D1); }
      E.sub(S).setLength(L1).add(S); H.sub(E).setLength(L2).add(E); }
    if (E.distanceToSquared(E0) + H.distanceToSquared(H0) < 1e-10 * M.span * M.span) continue;
    ha.getWorldQuaternion(hq); const sw = S.clone().applyMatrix4(_m), ew = E.clone().applyMatrix4(_m), hw = H.clone().applyMatrix4(_m); aimTo(ua, sw, E0.clone().applyMatrix4(_m), ew);
    aimTo(fa, V().setFromMatrixPosition(fa.matrixWorld), V().setFromMatrixPosition(ha.matrixWorld), hw); ha.parent.getWorldQuaternion(pq); ha.quaternion.copy(pq.invert().multiply(hq)); ha.updateMatrixWorld(true); moved = true;
  }
  return moved;
}
