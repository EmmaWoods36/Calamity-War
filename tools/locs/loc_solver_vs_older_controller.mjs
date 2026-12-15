// The older full-loc controller and the solver, on the same made-up skeleton WITH per-loc tunes (cwLocProfile): same rotations?
import * as THREE from 'three'; import fs from 'node:fs';
const R = (process.argv[2] || '../../engine3d').replace(/\/?$/, '/');   // usage: node loc_solver_vs_older_controller.mjs <path to engine3d>
fs.writeFileSync(new URL('./_a.mjs', import.meta.url), fs.readFileSync(R + 'semudaDanglingLocs.js', 'utf8')); fs.writeFileSync(new URL('./_b.mjs', import.meta.url), fs.readFileSync(R + 'fullLocMotion.js', 'utf8'));
const { createSemudaDanglingLocs: neu } = await import('./_a.mjs'), { createFullLocMotion: old } = await import('./_b.mjs');
const two = k => String(k).padStart(2, '0');
function build(N, K, H, tagged, profiles) { const s = H / 1.57, root = new THREE.Group(), mk = (n, p, x, y, z) => { const b = new THREE.Bone(); b.name = n; b.position.set(x * s, y * s, z * s); p.add(b); return b; };
  const hips = mk('Hips', root, 0, .95, 0), spine = mk('Spine', hips, 0, .12, 0), chest = mk('Chest', spine, 0, .14, 0), neck = mk('Neck', chest, 0, .17, 0), head = mk('Head', neck, 0, .08, 0);
  const uaL = mk('uaL', chest, .17, .12, 0), faL = mk('faL', uaL, .26, 0, 0), handL = mk('handL', faL, .24, 0, 0), uaR = mk('uaR', chest, -.17, .12, 0), faR = mk('faR', uaR, -.26, 0, 0), handR = mk('handR', faR, -.24, 0, 0);
  const B = { hips, spine, chest, neck, head, uaL, uaR, faL, faR, handL, handR }, joints = [], bones = [hips, spine, chest, neck, head, uaL, faL, handL, uaR, faR, handR], pos = [], si = [], sw = [];
  for (let k = 1; k <= N; k++) { const ang = (k / N) * Math.PI * 2, link = .06; let parent = head;
    for (let i = 1; i <= K; i++) { const b = mk(`SM_Hair_TrueLoc_${two(k)}_${two(i)}`, parent, i === 1 ? Math.cos(ang) * .09 : 0, i === 1 ? .10 : -link, i === 1 ? Math.sin(ang) * .09 : 0);
      if (i === 1) { if (tagged) { b.userData.cwLocRig = 'free_locs_v1'; b.userData.cwLocChains = N; } if (profiles) b.userData.cwLocProfile = { gain: .9 + .28 * (k % 4) / 3, arc: .72 + .28 * (k % 3) / 2 }; if (k === 2) b.userData.trueLocFront = true; }
      b.userData.trueLocTail = [0, -link * s, 0];
      joints.push({ bone: b, kind: 'hair', restQ: b.quaternion.clone(), tailLocal: new THREE.Vector3(0, -.04, 0) }); bones.push(b); pos.push(0, 0, 0); si.push(bones.length - 1, 0, 0, 0); sw.push(1, 0, 0, 0); parent = b; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); return { root, B, joints, s }; }
let fail = 0;
for (const [N, K, H, prof] of [[9, 4, 1.6, true], [9, 4, 1.6, false], [39, 3, 1.49, true], [50, 3, 1.49, false]]) {
  const a = build(N, K, H, true, prof), b = build(N, K, H, false, prof), sa = neu('shanti', a.B, a.joints, H, a.root), sb = old('shanti', b.B, b.joints, H, b.root); let mx = 0, moved = 0;
  for (let f = 0; f < 300; f++) { const t = f / 60; for (const m of [a, b]) { m.B.hips.position.x = Math.sin(t * 5) * .25 * m.s; m.B.head.rotation.set(Math.sin(t * 6) * .35, Math.sin(t * 4) * .5, 0); m.B.uaL.rotation.z = Math.sin(t * 3) * 1.2; m.root.updateMatrixWorld(true); }
    sa.step(1 / 60, 1); sb.step(1 / 60, 1);
    a.joints.forEach((j, i) => { const p = j.bone.quaternion, q = b.joints[i].bone.quaternion; mx = Math.max(mx, Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z), Math.abs(p.w - q.w)); moved = Math.max(moved, j.bone.quaternion.angleTo(j.restQ)); }); }
  console.log(`${N} locs x ${K} joints, height ${H}, per-loc tunes ${prof ? 'ON' : 'off'}: largest difference in any rotation value over 300 frames = ${mx}  (hair moved up to ${(moved * 180 / Math.PI).toFixed(0)} deg)`); if (mx > 1e-12) fail++;
}
fs.unlinkSync(new URL('./_a.mjs', import.meta.url)); fs.unlinkSync(new URL('./_b.mjs', import.meta.url)); process.exit(fail ? 1 : 0);
