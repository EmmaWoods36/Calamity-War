// The free-loc solver on made-up skeletons: does it switch on from the model's tags alone, for any fighter name, any number of
// locs and any height; does it refuse broken models with a reason; does the hair hang, swing, settle and keep its length.
// usage: node loc_solver_test.mjs <path to engine3d/semudaDanglingLocs.js>
import * as THREE from 'three';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
// the solver imports 'three' by bare name; run a copy from this folder so it resolves to the same module as this test
const src = fs.readFileSync(process.argv[2], 'utf8'); fs.writeFileSync(new URL('./_solver_under_test.mjs', import.meta.url), src);
const mod = await import('./_solver_under_test.mjs?' + Date.now()), create = mod.createSemudaDanglingLocs, lastLocReject = mod.lastLocReject || (() => null);
const two = k => String(k).padStart(2, '0');
function build({ N = 60, K = 6, H = 1.57, ring = .085, tag = { cwLocRig: 'free_locs_v1' }, chainsTag, tailProp = true, breakIt = null }) {
  const s = H / 1.57, root = new THREE.Group(), mk = (n, p, x, y, z) => { const b = new THREE.Bone(); b.name = n; b.position.set(x * s, y * s, z * s); p.add(b); return b; };
  const hips = mk('Hips', root, 0, .95, 0), spine = mk('Spine', hips, 0, .12, 0), chest = mk('Chest', spine, 0, .14, 0), neck = mk('Neck', chest, 0, .17, 0), head = mk('Head', neck, 0, .08, 0);
  const uaL = mk('uaL', chest, .17, .12, 0), faL = mk('faL', uaL, .26, 0, 0), handL = mk('handL', faL, .24, 0, 0), uaR = mk('uaR', chest, -.17, .12, 0), faR = mk('faR', uaR, -.26, 0, 0), handR = mk('handR', faR, -.24, 0, 0);
  const B = { hips, spine, chest, neck, head, uaL, uaR, faL, faR, handL, handR }, joints = [], bones = [hips, spine, chest, neck, head, uaL, faL, handL, uaR, faR, handR], pos = [], si = [], sw = [];
  for (let k = 1; k <= N; k++) {
    const ang = (k / N) * Math.PI * 2, rx = Math.cos(ang) * ring, rz = Math.sin(ang) * ring, link = (.045 + .03 * ((k * 7) % 5) / 4);
    let parent = head;
    for (let i = 1; i <= K; i++) {
      const b = mk(`SM_Hair_TrueLoc_${two(k)}_${two(i)}`, parent, i === 1 ? rx : 0, i === 1 ? .10 : -link, i === 1 ? rz : 0);
      if (i === 1) { Object.assign(b.userData, tag); if (tag.cwLocRig) b.userData.cwLocChains = chainsTag ?? N; else if (tag.semudaStageRig) b.userData.semudaExpectedChains = chainsTag ?? N; if (k <= 2) b.userData.cwLocFront = true; }
      if (i === K && tailProp) b.userData.cwLocTail = [0, -link * s, 0];
      const child = null; joints.push({ bone: b, kind: 'hair', restQ: b.quaternion.clone(), tailLocal: new THREE.Vector3(0, -link * s * .8, 0) });
      bones.push(b); if (!(breakIt === 'unweighted' && k === 3)) { pos.push(0, 0, 0); si.push(bones.length - 1, 0, 0, 0); sw.push(1, 0, 0, 0); }
      parent = b;
    }
  }
  if (breakIt === 'gap') { const b = joints.find(j => j.bone.name === 'SM_Hair_TrueLoc_02_03').bone; b.name = 'SM_Hair_TrueLoc_02_09'; }
  if (breakIt === 'notHead') { const b = joints.find(j => j.bone.name === 'SM_Hair_TrueLoc_01_01').bone; chest.add(b); }
  if (breakIt === 'mixedTags') joints.find(j => j.bone.name === `SM_Hair_TrueLoc_${two(Math.min(N, 2))}_01`).bone.userData.cwLocRig = 'something_else';
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  return { root, B, joints, H, s };
}
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fails++; };
const tipOf = (m, j) => { const v = new THREE.Vector3(...(j.bone.userData.cwLocTail || [0, -.04, 0])); j.bone.updateWorldMatrix(true, false); return v.applyMatrix4(j.bone.matrixWorld); };
function run(m, sol, { frames = 540, moveFrames = 240, move = true, level = 1 } = {}) {
  // the head swings and nods for 4 seconds, then holds still for 5: the hair must swing, then come back to the modelled pose and stop
  const lasts = m.joints.filter(j => /_(\d\d)$/.exec(j.bone.name) && !m.joints.some(o => o.bone.parent === j.bone));
  const rest = lasts.map(j => tipOf(m, j).clone()), restQ = m.joints.map(j => j.bone.quaternion.clone()); let peak = 0, finite = true, worstLen = 0;
  const len0 = m.joints.filter(j => /^SM_Hair/.test(j.bone.parent.name)).map(j => j.bone.position.length());
  for (let f = 0; f < frames; f++) {
    const t = f / 60, on = move && f < moveFrames;
    m.B.hips.position.x = on ? Math.sin(t * 5) * .25 * m.s : 0; m.B.head.rotation.set(on ? Math.sin(t * 6) * .35 : 0, on ? Math.sin(t * 4) * .5 : 0, 0);
    m.root.updateMatrixWorld(true); sol.step(1 / 60, level); m.root.updateMatrixWorld(true);
    for (const j of m.joints) { const q = j.bone.quaternion; if (![q.x, q.y, q.z, q.w].every(Number.isFinite)) finite = false; }
    if (on) { let d = 0; m.joints.forEach((j, i) => { d = Math.max(d, j.bone.quaternion.angleTo(restQ[i])); }); peak = Math.max(peak, d); }
  }
  // after the head stops: how far from the modelled pose the hair comes to lie, and whether it is still moving (drift over 30 more frames)
  let back = 0; m.joints.forEach((j, i) => { back = Math.max(back, j.bone.quaternion.angleTo(restQ[i])); });
  const hold = m.joints.map(j => j.bone.quaternion.clone()); for (let f = 0; f < 30; f++) { m.root.updateMatrixWorld(true); sol.step(1 / 60, level); } let drift = 0; m.joints.forEach((j, i) => { drift = Math.max(drift, j.bone.quaternion.angleTo(hold[i])); });
  m.joints.filter(j => /^SM_Hair/.test(j.bone.parent.name)).forEach((j, i) => { worstLen = Math.max(worstLen, Math.abs(j.bone.position.length() - len0[i])); });
  return { finite, peakDeg: +(peak * 180 / Math.PI).toFixed(1), backDeg: +(back * 180 / Math.PI).toFixed(2), driftDeg: +(drift * 180 / Math.PI).toFixed(3), worstLen };
}
// 1. switches on from the tags alone, whatever the fighter is called, for 1 to 80 locs and 2 to 9 joints a loc
// (roots sit on a ring round the head; the 80-loc case uses a wider ring so neighbours are about 9 mm apart, like the 60-loc cases)
for (const [id, N, K, H, ring = .085] of (process.env.CASES ? JSON.parse(process.env.CASES) : [['nico', 60, 6, 1.78], ['rikku', 6, 4, 1.42], ['anyone_new', 1, 2, 1.7], ['mani', 14, 9, 1.5], ['big_guy', 80, 6, 2.1, .113], ['semuda', 60, 6, 1.57]])) {
  const m = build({ N, K, H, ring }), sol = create(id, m.B, m.joints, H, m.root);
  ok(`${id}: ${N} locs x ${K} joints at height ${H} switches on`, !!sol && sol.count === N, sol ? '' : JSON.stringify(lastLocReject()));
  if (!sol) continue;
  const r = run(m, sol); ok(`   swings (${r.peakDeg} deg at the peak), stays finite, comes back to the modelled pose (${r.backDeg} deg off 5 s after the head stops, still moving ${r.driftDeg} deg), links keep their length`, r.finite && r.peakDeg > 3 && r.backDeg < .5 && r.driftDeg < .05 && r.worstLen < 1e-9);
  const m2 = build({ N, K, H, ring }), sol2 = create(id, m2.B, m2.joints, H, m2.root); const off = run(m2, sol2, { level: 0 }); ok('   Physics Off: every joint stays at rest', off.peakDeg === 0 && off.backDeg === 0);
}
// 2. the same hair at two heights moves the same way (angles), so nothing in the solver is tied to Semuda's size
{ const a = build({ N: 20, K: 6, H: 1.57 }), b = build({ N: 20, K: 6, H: 2.0 }); const ra = run(a, create('a', a.B, a.joints, 1.57, a.root)), rb = run(b, create('b', b.B, b.joints, 2.0, b.root));
  ok(`scale: peak swing ${ra.peakDeg} deg at 1.57 vs ${rb.peakDeg} deg at 2.0`, Math.abs(ra.peakDeg - rb.peakDeg) < 1.0); }
// 3. Semuda's own tag still works and still needs 14+ chains; untagged and broken models are refused with a reason
{ const m = build({ N: 60, tag: { semudaStageRig: 'loose_motion_review_v1' } }); ok("Semuda's own tag still switches on", !!create('semuda', m.B, m.joints, 1.57, m.root)); }
{ const m = build({ N: 6, tag: { semudaStageRig: 'loose_motion_review_v1' } }); ok("Semuda's own tag with 6 chains is still refused (as before)", !create('semuda', m.B, m.joints, 1.57, m.root)); }
for (const [name, opt, want] of [['no tag', { tag: {} }, /no cwLocRig tag/], ['mixed tags', { breakIt: 'mixedTags' }, /different rig tags/], ['chain count disagrees with the tag', { chainsTag: 59 }, /found 60 loc chains, the tag says 59/],
  ['a loc with no weights', { breakIt: 'unweighted' }, /no mesh is weighted to loc 03/], ['a numbering gap', { breakIt: 'gap' }, /loc 02: joints must be numbered/], ['a loc not under the head', { breakIt: 'notHead' }, /loc 01 is not under the head joint/],
  ['10 joints in a loc', { K: 10 }, /has 10 joints/], ['81 locs', { N: 81 }, /whole number from 1 to 80/]]) {
  const m = build({ N: 60, K: 6, ...opt }), sol = create('nico', m.B, m.joints, m.H, m.root), why = lastLocReject();
  ok(`refused: ${name}`, !sol && !!why && want.test(why.why), why ? '"' + why.why + '"' : 'no reason given');
}
{ const m = build({ N: 4 }); m.joints.forEach(j => { j.bone.name = j.bone.name.replace('TrueLoc', 'Loc'); }); const sol = create('nico', m.B, m.joints, m.H, m.root); ok('older partial rigs (SM_Hair_Loc_*) are left alone, no message', !sol && lastLocReject() === null); }
// 4. crowding (information, not pass/fail): roots closer together than the locs are thick can come to rest crossed
for (const [N, ring] of [[60, .085], [70, .085], [80, .085], [80, .100], [80, .113]]) { const m = build({ N, ring }), r = run(m, create('crowd', m.B, m.joints, 1.57, m.root));
  console.log(`INFO ${N} locs, neighbours ${(2 * Math.PI * ring / N * 1000).toFixed(1)} mm apart at 1.57 m: ${r.backDeg} deg off the modelled pose once still`); }
// 5. body width knob
{ const m = build({ N: 20 }); m.joints[0].bone.userData.cwLocBodyScale = 1.3; ok('cwLocBodyScale is accepted', !!create('x', m.B, m.joints, m.H, m.root)); }
fs.unlinkSync(new URL('./_solver_under_test.mjs', import.meta.url));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
