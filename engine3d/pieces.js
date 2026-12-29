// v1.33.0 Tenganisha comes apart (Aaron: "everything comes apart, just like Buggy"; manga Ch. 12: "my Kekku ability allows me to
// separate any and all body parts at will"). Visual only: hits, reach and damage stay in the sim, so online play is unchanged.
// For each of his bodies a second copy of the skin is made once, cut at the joints: every point follows only the bones of its own
// piece (head, chest, lower body, upper arms, forearms with hands, thighs, shins with feet), and triangles that bridged two pieces are
// left out. That copy is shown only while a piece is away; the pieces are then moved and turned in world space after the pose is done.
import * as THREE from 'three';

export const PIECES_FOR = new Set(['tenganisha', 'handler']);
const SEG = n => {
  n = n.replace(/^mixamorig[:_]?/i, '');
  if (/^(neck|head)/i.test(n) || /hair|eye|jaw|tongue|teeth/i.test(n)) return 'head';
  for (const s of ['Left', 'Right']) {
    const k = s[0];
    if (n === s + 'Arm') return 'ua' + k;
    if (n.startsWith(s + 'ForeArm') || n.startsWith(s + 'Hand')) return 'fa' + k;
    if (n === s + 'UpLeg') return 'th' + k;
    if (n.startsWith(s + 'Leg') || n.startsWith(s + 'Foot') || n.startsWith(s + 'Toe')) return 'sh' + k;
  }
  if (/^(spine1|spine2|leftshoulder|rightshoulder)$/i.test(n)) return 'upper';
  return 'lower';
};
const ROOT = { head: 'Neck', upper: 'Spine1', uaL: 'LeftArm', faL: 'LeftForeArm', thL: 'LeftUpLeg', shL: 'LeftLeg', uaR: 'RightArm', faR: 'RightForeArm', thR: 'RightUpLeg', shR: 'RightLeg' };
const ORDER = ['upper', 'head', 'uaL', 'uaR', 'faL', 'faR', 'thL', 'thR', 'shL', 'shR'];   // parents before children
export const ALL = ORDER;

function cutCopy(sm) {
  const g = sm.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = sm.skeleton.bones, seg = bones.map(b => SEG(b.name));
  const n = si.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4), vs = new Array(n);
  for (let v = 0; v < n; v++) {
    const tot = {}; for (let k = 0; k < 4; k++) { const w = sw.getComponent(v, k); if (w > 0) { const s = seg[si.getComponent(v, k)]; tot[s] = (tot[s] || 0) + w; } }
    let best = 'lower', bw = -1; for (const s in tot) if (tot[s] > bw) { bw = tot[s]; best = s; } vs[v] = best;
    let sum = 0; for (let k = 0; k < 4; k++) { const b = si.getComponent(v, k), w = seg[b] === best ? sw.getComponent(v, k) : 0; I[v * 4 + k] = b; W[v * 4 + k] = w; sum += w; }
    for (let k = 0; k < 4; k++) W[v * 4 + k] /= sum || 1;
  }
  // v1.55.1 triangles that bridge two pieces used to be left out, which showed as gaps at the elbows and knees of a joint that was still together.
  // Now the piece that owns most of the triangle keeps it: its far corners are copied and ride on that piece.
  const idx = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), keep = [], from = [], as = [], made = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const T = [idx[t], idx[t + 1], idx[t + 2]], s = T.map(v => vs[v]); if (s[1] === s[0] && s[2] === s[0]) { keep.push(...T); continue; }
    const own = s[1] === s[2] ? 1 : 0, lead = T[own];
    for (let k = 0; k < 3; k++) { if (s[k] === s[own]) { keep.push(T[k]); continue; } const key = T[k] + ':' + s[own]; let v = made.get(key); if (v === undefined) { v = n + from.length; from.push(T[k]); as.push(lead); made.set(key, v); } keep.push(v); }
  }
  const N = n + from.length, grow = at => { const z = at.itemSize, A = new at.array.constructor(N * z), src = at.isInterleavedBufferAttribute ? null : at.array; if (src) A.set(src.subarray(0, n * z)); else for (let v = 0; v < n; v++) for (let c = 0; c < z; c++) A[v * z + c] = at.data.array[v * at.data.stride + at.offset + c];
    from.forEach((v, i) => { for (let c = 0; c < z; c++) A[(n + i) * z + c] = A[v * z + c]; }); return new THREE.BufferAttribute(A, z, at.normalized); };
  const g2 = g.clone(); for (const k in g2.attributes) if (k !== 'skinIndex' && k !== 'skinWeight') g2.setAttribute(k, grow(g.attributes[k])); for (const k in g2.morphAttributes) g2.morphAttributes[k] = g.morphAttributes[k].map(grow);
  const I2 = new Float32Array(N * 4), W2 = new Float32Array(N * 4); I2.set(I); W2.set(W); as.forEach((v, i) => { for (let k = 0; k < 4; k++) { I2[(n + i) * 4 + k] = I[v * 4 + k]; W2[(n + i) * 4 + k] = W[v * 4 + k]; } });
  g2.setAttribute('skinIndex', new THREE.Float32BufferAttribute(I2, 4)); g2.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W2, 4)); g2.setIndex(keep);
  const mats = Array.isArray(sm.material) ? sm.material : [sm.material];
  const mat2 = mats.map(m => { const c = m.clone(); c.side = THREE.DoubleSide; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = m.userData; return c; });   // the inside shows at a cut
  const c = new THREE.SkinnedMesh(g2, Array.isArray(sm.material) ? mat2 : mat2[0]); c.name = sm.name + '_pieces';
  c.bind(sm.skeleton, sm.bindMatrix); c.castShadow = true; c.frustumCulled = false; c.visible = false; c.layers.mask = sm.layers.mask; sm.parent.add(c); c.position.copy(sm.position); c.quaternion.copy(sm.quaternion); c.scale.copy(sm.scale);
  return c;
}
function prepare(G) {
  if (G.pieces) return G.pieces;
  const meshes = []; G.g.traverse(o => { if (o.isSkinnedMesh && !/_pieces$/.test(o.name)) meshes.push(o); });
  const bone = {}; G.g.traverse(o => { if (o.isBone) bone[o.name.replace(/^mixamorig[:_]?/i, '')] = o; });
  const P = { meshes, cut: meshes.map(cutCopy), root: {}, rest: {}, set: {}, pose: {}, on: false };
  for (const k of ORDER) { const b = bone[ROOT[k]]; if (b) { P.root[k] = b; P.rest[k] = b.position.clone(); } }
  return G.pieces = P;
}
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _o = new THREE.Vector3(), _ax = new THREE.Vector3(), _e = new THREE.Euler();
// want: { piece: { off: Vector3 (world), spin: Quaternion (world, optional) } }
export function applyPieces(G, want) {
  const P = prepare(G), any = !!want && Object.keys(want).length > 0;
  // last frame's turns: if the pose didn't overwrite a bone, start again from the pose it had
  for (const k in P.root) { const b = P.root[k]; if (P.set[k] && b.quaternion.equals(P.set[k])) b.quaternion.copy(P.pose[k]); P.set[k] = null; b.position.copy(P.rest[k]); }
  if (any !== P.on) { P.on = any; P.meshes.forEach(m => { m.visible = !any; }); P.cut.forEach(m => { m.visible = any; }); }
  if (!any) { G.g.updateMatrixWorld(true); return; }
  G.g.updateMatrixWorld(true);
  const tgt = {};
  for (const k of ORDER) { const b = P.root[k], w = want[k]; if (!b || !w) continue; b.getWorldPosition(_p); b.getWorldQuaternion(_q); tgt[k] = { p: _p.clone().add(w.off || _o.set(0, 0, 0)), q: w.spin ? w.spin.clone().multiply(_q) : _q.clone() }; }
  for (const k of ORDER) {
    const t = tgt[k]; if (!t) continue; const b = P.root[k]; b.parent.updateMatrixWorld(true);
    P.pose[k] = b.quaternion.clone(); b.parent.getWorldQuaternion(_pq); b.quaternion.copy(_pq.invert().multiply(t.q)); P.set[k] = b.quaternion.clone();
    b.position.copy(b.parent.worldToLocal(t.p.clone())); b.updateMatrixWorld(true);
  }
  G.g.updateMatrixWorld(true);
}
export function pieceWorld(G, k, v) { const P = prepare(G), b = P.root[k]; return b ? b.getWorldPosition(v) : null; }

// ------------------------------------------------------------------ choreography, from sim state only
// v1.33.0 (Aaron: "like Buggy but more malicious"): pieces lunge out fast with a little overshoot and creep back
const env = (mf, s, a, r, lead = 2) => { if (mf < s - lead) { const u = Math.max(0, mf / Math.max(1, s - lead)); return u < .55 ? (u / .55) ** 2.2 * .15 : .15 + .97 * (1 - (1 - (u - .55) / .45) ** 3); } return mf <= s + a ? 1 : Math.max(0, 1 - (mf - s - a) / Math.max(1, r * .8)) ** 1.8; };
// jerky twitches: the angle jumps a few times a second instead of turning smoothly
const twitch = (i, time, amp) => { const k = Math.floor(time * 11 + i * 3.1); return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rnd(k, i) - .5, rnd(k, i + 7) - .5, rnd(k, i + 13) - .5).normalize(), (rnd(k, i + 21) - .5) * amp); };
const clampU = x => Math.max(0, Math.min(1, x));
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
// f, o: sim fighters; mv: the move; time: seconds
export function piecesFor(G, f, o, mv, time, fin = false) {
  const st = f.state, name = f.move;
  if (st === 'block' && (f.t || 0) <= 2 && o && o.move && o.moves && o.moves[o.move]) { G.blockBy = o.moves[o.move]; G.blockF = 0; }
  if (G.blockBy && (G.blockF = (G.blockF || 0) + 1) > 24) G.blockBy = null;   // the gap plays out over 24 frames, past the short block itself
  if (G.blockBy && (st === 'block' || st === 'stand' || st === 'walk' || st === 'idle')) {   // v1.33.3 (Aaron: he moves and separates his body to block too) a heavy blow
    // goes through a gap he opens where it lands, then the gap closes; light blows he guards normally, so he fights both whole and in pieces
    const om = G.blockBy; if ((om.pow || 1) < 1) return null;
    const e = Math.sin(Math.min(1, G.blockF / 24) * Math.PI) ** .6; if (e < .02) return null;
    const W = {}, fx = o ? o.x - f.x : Math.sin(f.yaw), fz = o ? o.z - f.z : Math.cos(f.yaw), L = Math.hypot(fx, fz) || 1, fw = new THREE.Vector3(fx / L, 0, fz / L), sd = new THREE.Vector3(fw.z, 0, -fw.x);
    if (om.h === 'low') { W.thL = { off: sd.clone().multiplyScalar(-.3 * e).add(new THREE.Vector3(0, .4 * e, 0)), spin: twitch(31, time, .5 * e) }; W.thR = { off: sd.clone().multiplyScalar(.3 * e).add(new THREE.Vector3(0, .4 * e, 0)), spin: twitch(32, time, .5 * e) }; }
    else if (om.h === 'high' || om.h === 'over') { W.head = { off: new THREE.Vector3(0, .42 * e, 0).addScaledVector(fw, -.18 * e), spin: twitch(33, time, .7 * e) }; W.uaL = { off: sd.clone().multiplyScalar(-.3 * e), spin: twitch(34, time, .5 * e) }; W.uaR = { off: sd.clone().multiplyScalar(.3 * e), spin: twitch(35, time, .5 * e) }; }
    else { W.upper = { off: new THREE.Vector3(0, .38 * e, 0).addScaledVector(fw, -.12 * e), spin: twitch(36, time, .4 * e) }; W.uaL = { off: sd.clone().multiplyScalar(-.22 * e), spin: twitch(37, time, .5 * e) }; W.uaR = { off: sd.clone().multiplyScalar(.22 * e), spin: twitch(38, time, .5 * e) }; }
    return W;
  }
  if (f._tfApart > .01) {   // v1.44 the transformation: he drifts to pieces, hangs there, and slams back together changed
    const e = f._tfApart, W = {}, H = f.H || 1.75, h = new THREE.Vector3(), c = new THREE.Vector3(f.x, (f.y || 0) + H * .55, f.z);
    ALL.forEach((k, i) => { if (!pieceWorld(G, k, h)) return; const o2 = h.clone().sub(c); o2.y *= .8; if (o2.lengthSq() < 1e-4) o2.set(0, 1, 0); o2.normalize(); const a = Math.sin(time * 1.4 + i) * .3; o2.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      W[k] = { off: o2.multiplyScalar((.32 + .3 * rnd(i, 8)) * e).add(new THREE.Vector3(0, .22 * e, 0)), spin: twitch(i, time, .9 * e) }; });
    return W;
  }
  if (!mv || !name || !(st === 'attack' || st === 'rushing' || st === 'counter' || st === 'parry')) return null;
  const fs = f.fs || [mv.s, mv.a, mv.r], mf = f.mf || 0, W = {}, H = f.H || 1.75;
  const dx = o ? o.x - f.x : Math.sin(f.yaw), dz = o ? o.z - f.z : Math.cos(f.yaw), L = Math.hypot(dx, dz) || 1, fwd = new THREE.Vector3(dx / L, 0, dz / L), side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const at = (k, v) => pieceWorld(G, k, v), here = new THREE.Vector3();
  const target = o ? new THREE.Vector3(o.x, (o.y || 0) + (o.H || 1.7) * .62, o.z) : new THREE.Vector3(f.x, H * .6, f.z).addScaledVector(fwd, 2.5);
  const spinOf = (k, ang, i) => new THREE.Quaternion().setFromAxisAngle(_ax.set(rnd(i, 1) - .5, rnd(i, 2) - .5, rnd(i, 3) - .5).normalize(), ang);
  if (fin) {   // v1.33.2 (Aaron: "whole body can come apart for combo finisher"): the last hit of a chain blows him apart - every piece
    // bursts out from the body and twitches, the hand or foot that strikes flies into the opponent, then it all snaps back together
    const e = env(mf, fs[0], fs[1], fs[2], 1); if (e < .01) return null;
    const hit = { handL: 'faL', handR: 'faR', ftL: 'shL', ftR: 'shR' }[mv.limb] || 'faR', c = new THREE.Vector3(f.x, (f.y || 0) + H * .55, f.z);
    ALL.forEach((k, i) => {
      if (!at(k, here)) return;
      if (k === hit) { const p = target.clone().addScaledVector(fwd, -.3).sub(here).multiplyScalar(e); W[k] = { off: p, spin: spinOf(k, e * Math.PI * 2, i).multiply(twitch(i, time, .5 * e)) }; return; }
      const out = here.clone().sub(c); out.y *= .6; if (out.lengthSq() < 1e-4) out.set(0, 1, 0); out.normalize();
      W[k] = { off: out.multiplyScalar((.22 + rnd(i, 8) * .2) * e).addScaledVector(fwd, .25 * e), spin: twitch(i + 3, time, .8 * e) };
    });
    return W;
  }
  if (name === 'phantomArm') {   // the right forearm and fist fly out to punch, then zip back
    const e = env(mf, fs[0], fs[1], fs[2]); if (e < .01 || !at('faR', here)) return null;
    const want = target.clone().addScaledVector(fwd, -.35).sub(here).multiplyScalar(e); want.y += Math.sin(e * Math.PI) * .15;
    want.addScaledVector(side, Math.sin(e * Math.PI) * .45 * (1 - e)).y += Math.sin(time * 14) * .05 * e;   // snakes in, then straight at the face
    W.faR = { off: want, spin: new THREE.Quaternion().setFromAxisAngle(fwd, e * Math.PI * 3).multiply(twitch(1, time, .6 * e)) }; return W;
  }
  if (name === 'creepingHand') {   // v1.43 Aaron's video: the hand drops off, scuttles along the floor and takes hold of an ankle
    const e = env(mf, fs[0], fs[1], fs[2], 1); if (e < .01 || !at('faL', here)) return null;
    const gy = (o ? Math.min(o.y || 0, .02) : 0) + .1, foot = new THREE.Vector3(target.x, gy + .06, target.z).addScaledVector(fwd, -.12), drop = clampU(mf / Math.max(1, fs[0] * .35)), run = clampU((mf - fs[0] * .3) / Math.max(1, fs[0] * .7));
    const p = here.clone().lerp(new THREE.Vector3(here.x, gy, here.z), drop); if (run > 0) p.lerp(foot, Math.pow(run, 1.5)); p.y += run > 0 && run < 1 ? Math.abs(Math.sin(mf * 1.5)) * .06 : 0; p.addScaledVector(side, Math.sin(mf * 1.1) * .07 * (1 - run));
    const back = mf > fs[0] + fs[1] ? e : 1;
    W.faL = { off: p.sub(here).multiplyScalar(back), spin: twitch(11, time, .7 * drop * back) }; return W;
  }
  if (name === 'unnaturalAssault' && st === 'attack') {   // v1.43 Aaron's video: he claps his hands and bursts into a ring of limbs, all tied to him by smoke
    const u = mf / Math.max(1, fs[0]), e = u < .28 ? 0 : 1 - (1 - clampU((u - .28) / .24)) ** 3; if (e < .01) return null;
    const c = new THREE.Vector3(f.x, (f.y || 0) + H * .62, f.z), RING = { faR: [35, 1.05], faL: [145, 1.05], uaR: [8, .78], uaL: [172, .78], thR: [-30, .72], thL: [-150, .72], shR: [-48, 1.12], shL: [-132, 1.12], head: [90, .78] };
    for (const k in RING) { if (!at(k, here)) continue; const a = (RING[k][0] + Math.sin(time * 5 + RING[k][0]) * 7) * Math.PI / 180, r = RING[k][1] * H * .62, p = c.clone().addScaledVector(fwd, Math.cos(a) * r); p.y += Math.sin(a) * r;
      W[k] = { off: p.sub(here).multiplyScalar(e), spin: twitch(RING[k][0], time, .35 * e) }; }
    return W;
  }
  if (name === 'twistedKick' || name === 'falseStrike') {   // the right leg comes off, swings round the opponent and kicks from behind
    const e = env(mf, fs[0], fs[1], fs[2]); if (e < .01 || !at('thR', here)) return null;
    const behind = target.clone().addScaledVector(fwd, .55); behind.y = (o ? o.y || 0 : 0) + H * .62;
    const p = here.clone().lerp(behind, e).addScaledVector(side, Math.sin(e * Math.PI) * 1.1); p.y += Math.sin(e * Math.PI) * .4;
    W.thR = { off: p.sub(here), spin: new THREE.Quaternion().setFromAxisAngle(_ax.set(0, 1, 0), e * Math.PI * 2.2).multiply(twitch(2, time, .5 * e)) }; return W;
  }
  if (name === 'detachedRush') {   // splits at the waist: the top half charges in ahead of his legs
    const e = env(mf, fs[0], fs[1], fs[2], 0); if (e < .01) return null;
    W.upper = { off: fwd.clone().multiplyScalar(e * Math.min(1.5, L * .5)).addScaledVector(side, Math.sin(mf * .9) * .14 * e).add(new THREE.Vector3(0, .1 * e, 0)), spin: twitch(3, time, .5 * e) };
    return W;   // v1.33.2 (Aaron: only his big moves take the whole body apart) the top half goes in one piece, head and arms still on it
  }
  if (name === 'falseOpening') {   // the blow goes through a gap: head and arms jump apart, then snap back
    const e = Math.sin(Math.min(1, mf / Math.max(8, fs[0] + fs[1])) * Math.PI); if (e < .02) return null;
    // v1.33.2 (Aaron: one part at a time outside his big moves) only the head comes off: it hops up and tips right over
    W.head = { off: new THREE.Vector3(0, .72 * e, 0).addScaledVector(fwd, .3 * e).addScaledVector(side, Math.sin(time * 5) * .16 * e), spin: new THREE.Quaternion().setFromAxisAngle(fwd, e * .7).multiply(twitch(7, time, .5 * e)) }; return W;
  }
  if (name === 'secondTornado' || name === 'tornadoUlt' || (st === 'rushing' && name === 'tengOverflow')) {   // every part goes spinning
    // v1.33.2 (Aaron, manga: "a tornado of body parts ... swish, swish, swish"): one funnel, not a scatter. Every piece circles the same
    // upright axis in the same direction, stacked by height (shins at the bottom, head at the top), wider at the top like a twister,
    // and each one is turned to face along its path, so they read as a ring of parts whipping round. The trails are added in fight3d.
    const big = name === 'tornadoUlt', t = st === 'rushing' ? (f.rushT || 0) : mf;
    const e = st === 'rushing' ? Math.min(1, t / 6) : env(t, fs[0], fs[1], fs[2], 4); if (e < .01) return null;
    const c = new THREE.Vector3(f.x, f.y || 0, f.z), w = big ? .48 : .42, up = _ax.set(0, 1, 0);   // turn per game frame (about four turns a second: swish, swish, swish)
    const lift = { shL: .28, shR: .34, thL: .62, thR: .70, upper: 1.0, uaL: 1.22, uaR: 1.30, faL: 1.46, faR: 1.54, head: 1.80 };
    ALL.forEach((k, i) => {
      if (!at(k, here)) return; const hgt = lift[k] * H / 1.8, ph = t * w + i * 2.39996;   // golden-angle spacing: no two pieces side by side
      const r = (k === 'upper' ? .18 : (.28 + .42 * hgt / H)) * (big ? 1.45 : 1) * e, y = hgt * (1 + .12 * e) + Math.sin(time * 9 + i * 1.7) * .05 * e;
      const p = new THREE.Vector3(c.x + Math.cos(ph) * r, c.y + y, c.z + Math.sin(ph) * r);
      const face = new THREE.Quaternion().setFromAxisAngle(up, -(ph - i * 2.39996) - Math.PI / 2 * e);   // turned along the path
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(ph), 0, Math.sin(ph)), -.5 * e);   // leaning into the spin
      W[k] = { off: here.clone().lerp(p, e).sub(here), spin: tilt.multiply(face).multiply(twitch(i, time, .25 * e)) };
    });
    W.swirl = { c: c.clone(), e, big }; return W;
  }
  if (st === 'rushing' && (name === 'unnaturalAssault' || name === 'tornadoUlt')) {   // arms and legs come at the opponent from every side
    const t = f.rushT || 0, e = Math.min(1, t / 6); if (!o) return null;
    ['faL', 'faR', 'shL', 'shR', 'head'].forEach((k, i) => {
      if (!at(k, here)) return; const ph = time * 6 + i * 1.257, rad = k === 'head' ? .9 : .75 - .55 * Math.max(0, Math.sin(time * 10 + i * 2)) ** 6;   // circle, then stab in
      const p = target.clone().add(new THREE.Vector3(Math.cos(ph) * rad, Math.sin(time * 4 + i) * .35 + (k === 'head' ? .5 : 0), Math.sin(ph) * rad));
      W[k] = { off: p.sub(here).multiplyScalar(e), spin: spinOf(k, time * 6, i).multiply(twitch(i + 9, time, .6)) };
    });
    return W;
  }
  return null;
}
