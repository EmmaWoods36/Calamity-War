// v1.33.0 Tenganisha comes apart (Aaron: "everything comes apart, just like Buggy"; manga Ch. 12: "my Kekku ability allows me to
// separate any and all body parts at will"). Visual only: hits, reach and damage stay in the sim, so online play is unchanged.
// For each of his bodies a second copy of the skin is made once, cut at the joints: every point follows only the bones of its own
// piece (head, chest, lower body, upper arms, forearms with hands, thighs, shins with feet), and triangles that bridged two pieces are
// left out. That copy is shown only while a piece is away; the pieces are then moved and turned in world space after the pose is done.
import * as THREE from 'three';

export const PIECES_FOR = new Set(['tenganisha']);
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
  const idx = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), keep = [];
  for (let t = 0; t < idx.length; t += 3) { const a = vs[idx[t]]; if (vs[idx[t + 1]] === a && vs[idx[t + 2]] === a) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
  const g2 = g.clone(); g2.setAttribute('skinIndex', new THREE.Float32BufferAttribute(I, 4)); g2.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g2.setIndex(keep);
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
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
// f, o: sim fighters; mv: the move; time: seconds
export function piecesFor(G, f, o, mv, time) {
  const st = f.state, name = f.move;
  if (!mv || !name || !(st === 'attack' || st === 'rushing' || st === 'counter' || st === 'parry')) return null;
  const fs = f.fs || [mv.s, mv.a, mv.r], mf = f.mf || 0, W = {}, H = f.H || 1.75;
  const dx = o ? o.x - f.x : Math.sin(f.yaw), dz = o ? o.z - f.z : Math.cos(f.yaw), L = Math.hypot(dx, dz) || 1, fwd = new THREE.Vector3(dx / L, 0, dz / L), side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const at = (k, v) => pieceWorld(G, k, v), here = new THREE.Vector3();
  const target = o ? new THREE.Vector3(o.x, (o.y || 0) + (o.H || 1.7) * .62, o.z) : new THREE.Vector3(f.x, H * .6, f.z).addScaledVector(fwd, 2.5);
  const spinOf = (k, ang, i) => new THREE.Quaternion().setFromAxisAngle(_ax.set(rnd(i, 1) - .5, rnd(i, 2) - .5, rnd(i, 3) - .5).normalize(), ang);
  if (name === 'phantomArm') {   // the right forearm and fist fly out to punch, then zip back
    const e = env(mf, fs[0], fs[1], fs[2]); if (e < .01 || !at('faR', here)) return null;
    const want = target.clone().addScaledVector(fwd, -.35).sub(here).multiplyScalar(e); want.y += Math.sin(e * Math.PI) * .15;
    want.addScaledVector(side, Math.sin(e * Math.PI) * .45 * (1 - e)).y += Math.sin(time * 14) * .05 * e;   // snakes in, then straight at the face
    W.faR = { off: want, spin: new THREE.Quaternion().setFromAxisAngle(fwd, e * Math.PI * 3).multiply(twitch(1, time, .6 * e)) }; return W;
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
    W.head = { off: new THREE.Vector3(0, .12 * e, 0).addScaledVector(fwd, .2 * e), spin: twitch(4, time, .9 * e) }; W.uaL = { off: side.clone().multiplyScalar(-.15 * e), spin: twitch(5, time, .8 * e) }; W.uaR = { off: side.clone().multiplyScalar(.15 * e), spin: twitch(6, time, .8 * e) }; return W;
  }
  if (name === 'falseOpening') {   // the blow goes through a gap: head and arms jump apart, then snap back
    const e = Math.sin(Math.min(1, mf / Math.max(8, fs[0] + fs[1])) * Math.PI); if (e < .02) return null;
    W.upper = { off: new THREE.Vector3(0, .3 * e, 0).addScaledVector(side, .12 * e) }; W.head = { off: new THREE.Vector3(0, .5 * e, 0).addScaledVector(fwd, .15 * e), spin: new THREE.Quaternion().setFromAxisAngle(fwd, e * 2.6).multiply(twitch(7, time, .5 * e)) };   // the head tips right over
    W.uaL = { off: side.clone().multiplyScalar(-.45 * e).add(new THREE.Vector3(0, .3 * e, 0)) }; W.uaR = { off: side.clone().multiplyScalar(.45 * e).add(new THREE.Vector3(0, .3 * e, 0)) }; return W;
  }
  if (name === 'secondTornado' || name === 'tornadoUlt' || (st === 'rushing' && name === 'tengOverflow')) {   // every part goes spinning
    const big = name === 'tornadoUlt', len = st === 'rushing' ? 60 : fs[0] + fs[1] + fs[2], t = st === 'rushing' ? (f.rushT || 0) : mf;
    const e = st === 'rushing' ? Math.min(1, t / 8) : env(t, fs[0], fs[1], fs[2], 4); if (e < .01) return null;
    const c = new THREE.Vector3(f.x, (f.y || 0) + H * .5, f.z);
    ALL.forEach((k, i) => {
      if (!at(k, here)) return; const rel = here.clone().sub(c), a = time * (big ? 9 : 12) * (i % 2 ? 1 : -1) * .35, R = (big ? 1.1 : .65) * e * (.6 + rnd(i, 4) * .8);
      const out = new THREE.Vector3(rel.x, 0, rel.z); if (out.lengthSq() < 1e-4) out.set(Math.cos(i * 2.4), 0, Math.sin(i * 2.4)); out.normalize();
      const p = rel.clone().applyAxisAngle(_ax.set(0, 1, 0), a * e).addScaledVector(out.applyAxisAngle(_ax, a * e), R); p.y += Math.sin(time * 6 + i) * .22 * e + (k === 'head' ? .25 * e : 0);
      W[k] = { off: p.add(c).sub(here), spin: spinOf(k, time * 11 * e * (.5 + rnd(i, 5)), i).multiply(twitch(i, time, .7 * e)) };
    });
    return W;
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
