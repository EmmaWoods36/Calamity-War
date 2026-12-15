// v1.17 automatic hair chains (Shun: "Pilot secondary motion on Nico's locks and Semuda's hair on the existing rigs").
//
// The Tripo rigs have no hair bones: every hair vertex is skinned to the Head, so the hair moves like a helmet. This adds
// a fan of short bone chains under the head, named with the SM_Hair_ contract so engine3d/secondary.js simulates them
// like any authored hair (springs, gravity, collision with the head and shoulders, shoves on hits / landings / dashes),
// and re-skins the hair vertices to them: weight grows with distance from the scalp, so the roots stay put and the ends
// follow turns with a slight delay, then settle. No mesh or texture is changed; nothing is exported. Armour, clothing
// and the face are untouched (only Head-weighted vertices outside the scalp radius are moved, and only behind / beside
// the face). Per-character shape below; anyone not listed keeps a rigid head.
import * as THREE from 'three';

// arc: degrees around the head, 0 = straight back; len: chain length as a fraction of height; drop: how far below the
// head centre the hair falls (fraction of height); scalp / full: weight ramp as percentiles of the head vertices' radii
const LONG  = { chains: 7, arc: 170, segs: 3, len: .22, drop: .10, scalp: .32, full: .78, front: .22 };   // past the shoulders
const CURLY = { chains: 7, arc: 200, segs: 2, len: .12, drop: .05, scalp: .35, full: .80, front: .22 };   // full curls / volume
const MANE  = { chains: 9, arc: 220, segs: 2, len: .14, drop: .06, scalp: .34, full: .80, front: .24 };   // a mane round the head
export const HAIR = {
  nico:   { chains: 7, arc: 150, segs: 3, len: .17, drop: .06, scalp: .35, full: .8, front: .25 },   // shoulder-length locs
  semuda: { chains: 7, arc: 170, segs: 3, len: .30, drop: .14, scalp: .30, full: .75, front: .2 },   // long hair down the back
  // v1.28.17 transformation models are keyed 'fighter:form'. Dark Adrian's mane was weighted to a generic bun template
  // (48 joints, a third of them empty) so it swung in a few big clumps; 'absorb' hands those weights back to the head
  // first, then the mane gets its own chains like any other loose hair. Replaced when Shun's Elemental Black loc pass lands.
  'adrian:elementalBlack': { chains: 11, arc: 250, segs: 3, len: .20, drop: .06, scalp: .28, full: .78, front: .24, absorb: /^SM_Hair_/i },
  // v1.28.19 (Amber: "other people's hair needs to move, too") - everyone with long, curly or full hair and no authored
  // strands. Same contract as above: only Head-weighted vertices behind / beside the face, roots stay on the scalp.
  // Short cuts (Akira, Rai, Diego, Yuta, Daisuke, Roger, Dammo, Akila's afro, Adrian's bun) keep moving with the head.
  shinichi:     LONG, pierre: LONG, nox_aries: LONG, seccla_aries: LONG, awar_aries: LONG, tenganisha: LONG,
  miwa:         CURLY, nikki: CURLY, rose: CURLY, baburu: CURLY, esther: CURLY,
  mammon:       MANE, dante_aries: MANE
};

export function autoHair(id, G, H) {
  const P = HAIR[id]; if (!P || !G || !G.B || !G.B.head) return 0;
  let mesh = null; G.g.traverse(o => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh || mesh.userData.autoHair) return 0;
  // v1.28: a model with authored hair (weighted SM_Hair_Loc_* joints) keeps its own strands - never stack procedural chains on it
  // (every skinned part is checked: separated loc tails come as their own meshes)
  if (!P.absorb) { let authored = false; G.g.traverse(o => { if (authored || !o.isSkinnedMesh) return;
      const locs = new Set(o.skeleton.bones.map((b, i) => /^SM_Hair_(?:Loc_|TrueLoc_|MichelleStrand_)/i.test(b.name) ? i : -1).filter(i => i >= 0)); if (!locs.size) return;
      const si0 = o.geometry.attributes.skinIndex, sw0 = o.geometry.attributes.skinWeight;
      for (let i = 0; i < si0.count && !authored; i++) for (let k = 0; k < 4; k++) if (sw0.getComponent(i, k) > 0 && locs.has(si0.getComponent(i, k))) { authored = true; break; } });
    if (authored) return 0; }
  const sk = mesh.skeleton, head = G.B.head, hi = sk.bones.indexOf(head); if (hi < 0) return 0;
  // own copy of the geometry: clones of the same character share it (a mirror match must not re-skin twice)
  mesh.geometry = mesh.geometry.clone();
  const geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  if (P.absorb) {   // fold a template's hair-joint weights back into the head, merging duplicate head slots
    const ab = new Set(sk.bones.map((b, i) => P.absorb.test(b.name) ? i : -1).filter(i => i >= 0));
    for (let i = 0; i < si.count; i++) { let wh = 0, any = false;
      for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (ab.has(j) || j === hi) { if (ab.has(j)) any = true; wh += w; sw.setComponent(i, k, 0); } }
      if (!any) { for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi && wh > 0) { sw.setComponent(i, k, wh); wh = 0; } continue; }
      let slot = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) < sw.getComponent(i, slot)) slot = k;
      si.setComponent(i, slot, hi); sw.setComponent(i, slot, wh); }
    si.needsUpdate = sw.needsUpdate = true;
    for (const j of ab) { const b = sk.bones[j]; b.name = 'Retired_' + b.name; }   // the rig no longer simulates the old clumps
  }
  const Xh = sk.boneInverses[hi], headBind = new THREE.Matrix4().copy(Xh).invert();   // head's world matrix at bind
  const c = new THREE.Vector3().setFromMatrixPosition(headBind), bind = mesh.bindMatrix;
  // body height in bind space (the export's own units), so the shape numbers are fractions of the real figure
  let y0 = 1e9, y1 = -1e9; { const t = new THREE.Vector3(); for (let i = 0; i < pos.count; i += 7) { t.fromBufferAttribute(pos, i).applyMatrix4(bind); y0 = Math.min(y0, t.y); y1 = Math.max(y1, t.y); } }
  H = y1 - y0;
  // the head vertices (mostly Head-weighted), in bind-world space
  const v = new THREE.Vector3(), idx = [], rad = [];
  for (let i = 0; i < pos.count; i++) {
    let wh = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) wh += sw.getComponent(i, k);
    if (wh < .6) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(bind); idx.push(i); rad.push(v.distanceTo(c));
  }
  if (idx.length < 50) return 0;
  const sorted = rad.slice().sort((a, b) => a - b), pct = q => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const r0 = pct(P.scalp), r1 = Math.max(r0 + 1e-3, pct(P.full));
  // facing: the model faces +z at bind (index yaw 0); "back" is -z
  // chains: roots on the back / sides of the skull, each falling down and slightly out
  const bones = [], inv = [], segPts = [];
  const len = P.len * H / P.segs, headLocal = (wp) => wp.clone().applyMatrix4(Xh);   // a bind-world point in head space
  for (let n = 0; n < P.chains; n++) {
    const a = THREE.MathUtils.degToRad((n / Math.max(1, P.chains - 1) - .5) * P.arc), dir = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
    let parent = head, parentBind = headBind, p = c.clone().addScaledVector(dir, r0 * .9);
    for (let sgi = 0; sgi < P.segs; sgi++) {
      const b = new THREE.Bone(); b.name = `SM_Hair_A${n}_0${sgi + 1}`;
      const local = p.clone().applyMatrix4(new THREE.Matrix4().copy(parentBind).invert());
      b.position.copy(local); parent.add(b);
      const myBind = new THREE.Matrix4().multiplyMatrices(parentBind, new THREE.Matrix4().makeTranslation(local.x, local.y, local.z));
      bones.push(b); inv.push(new THREE.Matrix4().copy(myBind).invert()); segPts.push({ p: p.clone(), chain: n, seg: sgi, bone: sk.bones.length + bones.length - 1 });
      parent = b; parentBind = myBind;
      p = p.clone().addScaledVector(dir, len * .25).add(new THREE.Vector3(0, -len - P.drop * H / P.segs, 0));
    }
    // a stub tip so the last joint has a direction (secondary.js uses the child bone as the tail)
    const tip = new THREE.Bone(); tip.name = `SM_Hair_A${n}_0${P.segs + 1}`; tip.position.set(0, -len * .6, 0); parent.add(tip);
    bones.push(tip); const tipBind = new THREE.Matrix4().multiplyMatrices(parentBind, new THREE.Matrix4().makeTranslation(0, -len * .6, 0)); inv.push(tipBind.invert());
  }
  // re-skin: each hair vertex hands part of its Head weight to the nearest chain joint (by bind position)
  let moved = 0;
  for (let j = 0; j < idx.length; j++) {
    const i = idx[j], r = rad[j]; if (r <= r0) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(bind);
    const rel = v.clone().sub(c); if (rel.z > P.front * r1 && rel.y > -P.drop * H * .5) continue;   // the face and fringe stay on the head
    let best = null, bd = 1e9; for (const s of segPts) { const d = s.p.distanceToSquared(v); if (d < bd) { bd = d; best = s; } }
    const t = THREE.MathUtils.smoothstep(r, r0, r1) * (best.seg === 0 ? .6 : 1);
    // slot: replace the smallest weight, scale the rest
    let lo = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) < sw.getComponent(i, lo)) lo = k;
    const keep = 1 - sw.getComponent(i, lo); let sum = 0;
    for (let k = 0; k < 4; k++) if (k !== lo) { const w = sw.getComponent(i, k) / Math.max(1e-6, keep) * (1 - t); sw.setComponent(i, k, w); sum += w; }
    si.setComponent(i, lo, best.bone); sw.setComponent(i, lo, t);
    moved++;
  }
  si.needsUpdate = sw.needsUpdate = true;
  // the skeleton gets the new joints, appended in creation order (the indices used above), with binds that match the
  // original export - so at rest nothing moves
  mesh.bind(new THREE.Skeleton(sk.bones.concat(bones), sk.boneInverses.concat(inv)), mesh.bindMatrix);
  mesh.userData.autoHair = moved;
  return moved;
}
