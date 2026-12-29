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
// v1.28.20 (Amber: "I want his hair to move too" - Akira): short spiky cuts. Hanging chains suit hair that falls; spikes
// stand up, so with radial:true each chain stands OUT from the scalp along its own direction (two rings: low round the
// back and sides, high over the crown) and springs back to it. One short joint per spike clump, so only the tips sway.
const AFRO  = { chains: 12, arc: 320, segs: 1, len: .06, drop: 0, scalp: .34, full: .88, front: .32, radial: true, rings: [8, 40, 68] };   // a full afro: the outer part of the whole shape gives a little
const SPIKY = { chains: 12, arc: 300, segs: 1, len: .045, drop: 0, scalp: .42, full: .88, front: .30, radial: true, rings: [12, 52], soft: .05, sway: .32 };   // v1.53.2 (Amber: "Daisuke's head and face look crazy af"): a spike was split between two joints that each took nearly all of it, and the crown folded into a lump. Shared softly now, and only a third of it sways
// v1.55.1 (Amber: "Roger... Diego's hair isn't moving"): a mohawk stands along the top of the head, so its chains do too, and the whole height of it gives, not just the tips
const MOHAWK = { chains: 14, arc: 340, segs: 1, len: .085, drop: 0, scalp: .55, full: .97, front: .55, radial: true, rings: [82, 58, 30], soft: .045, sway: .95 };
export const HAIR = {
  nico:   { chains: 7, arc: 150, segs: 3, len: .17, drop: .06, scalp: .35, full: .8, front: .25 },   // shoulder-length locs
  semuda: { chains: 7, arc: 170, segs: 3, len: .30, drop: .14, scalp: .30, full: .75, front: .2 },   // long hair down the back
  // v1.28.17 transformation models are keyed 'fighter:form'. Dark Adrian's mane was weighted to a generic bun template
  // (48 joints, a third of them empty) so it swung in a few big clumps; 'absorb' hands those weights back to the head
  // first, then the mane gets its own chains like any other loose hair. Replaced when Shun's Elemental Black loc pass lands.
  'adrian:elementalBlack': { chains: 11, arc: 250, segs: 3, len: .20, drop: .06, scalp: .28, full: .78, front: .24, absorb: /^SM_Hair_/i },
  // v1.28.19 (Amber: "other people's hair needs to move, too") - everyone with long, curly or full hair and no authored
  // strands. Same contract as above: only Head-weighted vertices behind / beside the face, roots stay on the scalp.
  // Short cuts (Rai, Diego, Yuta, Daisuke, Roger, Dammo, Akila's afro, Adrian's bun) keep moving with the head.
  // Akira's spikes sway at the tips (SPIKY, v1.28.20).
  shinichi:     LONG, pierre: LONG, tenganisha: { ...LONG, segs: 4, len: .20, drop: .04, soft: .045 },   // v1.44.2 his added long locks bend in a curve, not at each joint
  miwa:         CURLY, nikki: CURLY, rose: CURLY, baburu: CURLY, esther: CURLY,
  mammon:       MANE, dante_aries: MANE,
  akira:        SPIKY,
  // v1.28.20 (Amber: "everybody's hair should move"): the short and spiky cuts that used to ride rigid on the head now sway at
  // the tips like Akira's. Awar, Nox and Seccla Aries have short messy hair, not long hair: they move here instead of LONG.
  daisuke: SPIKY, yuta: SPIKY, diego: MOHAWK, roger: MOHAWK, dammo: SPIKY, awar_aries: SPIKY, nox_aries: SPIKY, seccla_aries: SPIKY,
  akila:   AFRO
};

export function autoHair(id, G, H) {
  const P = HAIR[id]; if (!P || !G || !G.B || !G.B.head) return 0;
  // v1.55.1 (Amber: "proof everyone's hair moves correctly"): outfits are several parts and the clothes come first, so the hair of Awar's and
  // Diego's outfits never moved. The part that carries most of the head is the one with the hair.
  const parts = []; G.g.traverse(o => { if (o.isSkinnedMesh) parts.push(o); }); let mesh = parts[0] || null;
  if (parts.length > 1) { let top = -1; for (const o of parts) { if (top >= 50 && mesh === parts[0]) break;   // the first part has a head on it: it has the hair too
    const h = o.skeleton.bones.indexOf(G.B.head), a = o.geometry.attributes.skinIndex, w = o.geometry.attributes.skinWeight; if (h < 0 || !a) continue; const m0 = Array.isArray(o.material) ? o.material[0] : o.material; if (m0 && /^CW_Face/.test(m0.name)) continue;
    let n = 0; for (let i = 0; i < a.count; i++) { let q = 0; for (let k = 0; k < 4; k++) if (a.getComponent(i, k) === h) q += w.getComponent(i, k); if (q >= .6) n++; } if (n > top) { top = n; mesh = o; } } }
  if (!mesh || mesh.userData.autoHair) return 0;
  // v1.28.20 long hair rigged in the model file itself (SM_Hair_R* chains: the whole length of the hair, not just the part on
  // the head) - the file's own chains are used and nothing is stacked on top
  if (mesh.skeleton.bones.some(b => /^SM_Hair_R\d/.test(b.name))) return 0;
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
  // v1.28.20 which way is up and forward in THIS model's bind space. The chain maths below is written for "y up, facing +z",
  // but the Tripo exports are z up, facing -y: on those the chains were lying forward along the face and the points that
  // swayed were the fringe, cheeks and jaw instead of the hair behind the head, and the height came out as the body's depth.
  // FR turns the canonical frame (x right, y up, z forward) into the model's bind space; everything below goes through it.
  const bindPos = re => { const i = sk.bones.findIndex(b => re.test(b.name)); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()); };
  const snapAxis = q => { const a = [Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)], k = a.indexOf(Math.max(...a)); return new THREE.Vector3(k === 0 ? Math.sign(q.x) : 0, k === 1 ? Math.sign(q.y) : 0, k === 2 ? Math.sign(q.z) : 0); };
  let upAxis = new THREE.Vector3(0, 1, 0), fwdAxis = new THREE.Vector3(0, 0, 1);
  { const hips = bindPos(/hips$/i), toe = bindPos(/lefttoebase$/i), foot = bindPos(/leftfoot$/i);
    if (hips && c.distanceTo(hips) > 1e-4) upAxis = snapAxis(c.clone().sub(hips));
    if (toe && foot) { const f = toe.clone().sub(foot); f.addScaledVector(upAxis, -f.dot(upAxis)); if (f.lengthSq() > 1e-8) fwdAxis = snapAxis(f); }
    else if (Math.abs(upAxis.z) > .5) fwdAxis.set(0, -Math.sign(upAxis.z), 0);
    if (Math.abs(fwdAxis.dot(upAxis)) > .5) fwdAxis = Math.abs(upAxis.y) > .5 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, -1, 0); }
  const FR = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(upAxis, fwdAxis), upAxis, fwdAxis), FRi = new THREE.Matrix4().copy(FR).invert();
  const toModel = q => q.applyMatrix4(FR), toCanon = q => q.applyMatrix4(FRi);
  let y0 = 1e9, y1 = -1e9; { const t = new THREE.Vector3(); for (const o of parts) { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i += 7) { const h = t.fromBufferAttribute(q, i).applyMatrix4(o.bindMatrix).dot(upAxis); y0 = Math.min(y0, h); y1 = Math.max(y1, h); } } }   // every part: the hair's own part can be just the head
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
  // facing: in the canonical frame the model faces +z; "back" is -z (FR above maps it onto the model's own axes)
  // chains: roots on the back / sides of the skull, each falling down and slightly out
  const bones = [], inv = [], segPts = [];
  const len = P.len * H / P.segs, headLocal = (wp) => wp.clone().applyMatrix4(Xh);   // a bind-world point in head space
  for (let n = 0; n < P.chains; n++) {
    const a = THREE.MathUtils.degToRad((n / Math.max(1, P.chains - 1) - .5) * P.arc);
    const el = P.radial ? THREE.MathUtils.degToRad(P.rings ? P.rings[n % P.rings.length] : 30) : 0;   // radial: lift the chain off the horizontal
    const dir = toModel(new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)));   // canonical -> this model's space
    let parent = head, parentBind = headBind, p = c.clone().addScaledVector(dir, r0 * .9);
    for (let sgi = 0; sgi < P.segs; sgi++) {
      const b = new THREE.Bone(); b.name = `SM_Hair_A${n}_0${sgi + 1}`;
      const local = p.clone().applyMatrix4(new THREE.Matrix4().copy(parentBind).invert());
      b.position.copy(local); parent.add(b);
      const myBind = new THREE.Matrix4().multiplyMatrices(parentBind, new THREE.Matrix4().makeTranslation(local.x, local.y, local.z));
      bones.push(b); inv.push(new THREE.Matrix4().copy(myBind).invert()); segPts.push({ p: p.clone(), chain: n, seg: sgi, bone: sk.bones.length + bones.length - 1 });
      parent = b; parentBind = myBind;
      p = P.radial ? p.clone().addScaledVector(dir, len) : p.clone().addScaledVector(dir, len * .25).addScaledVector(upAxis, -len - P.drop * H / P.segs);
    }
    // a stub tip so the last joint has a direction (secondary.js uses the child bone as the tail)
    // (radial: the tip points along the spike, expressed in the parent's own frame)
    const tipLocal = (P.radial ? dir.clone() : upAxis.clone().negate()).transformDirection(new THREE.Matrix4().copy(parentBind).invert()).multiplyScalar(len * (P.radial ? .8 : .6));
    const tip = new THREE.Bone(); tip.name = `SM_Hair_A${n}_0${P.segs + 1}`; tip.position.copy(tipLocal); parent.add(tip);
    bones.push(tip); const tipBind = new THREE.Matrix4().multiplyMatrices(parentBind, new THREE.Matrix4().makeTranslation(tipLocal.x, tipLocal.y, tipLocal.z)); inv.push(tipBind.invert());
  }
  // re-skin: each hair vertex hands part of its Head weight to the nearest chain joint (by bind position)
  let moved = 0;
  for (let j = 0; j < idx.length; j++) {
    const i = idx[j], r = rad[j]; if (r <= r0) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(bind);
    const rel = toCanon(v.clone().sub(c)); if (P.radial ? (rel.z > P.front * r1 && rel.y < r1 * .55) : (rel.z > P.front * r1 && rel.y > -P.drop * H * .5)) continue;   // the face and fringe stay on the head
    let best = null, bd = 1e9; for (const s of segPts) { const d = s.p.distanceToSquared(v); if (d < bd) { bd = d; best = s; } }
    const t = THREE.MathUtils.smoothstep(r, r0, r1) * (P.radial ? P.sway ?? .85 : best.seg === 0 ? .6 : 1);
    if (P.soft) {   // soft: share the vertex between the three nearest joints, so a long lock curves instead of kinking
      const near = segPts.map(s => [s, Math.exp(-(s.p.distanceToSquared(v) - bd) / (2 * (P.soft * H) ** 2))]).sort((x, y) => y[1] - x[1]).slice(0, 3), sm = near.reduce((q, x) => q + x[1], 0);
      let other = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) !== hi) other += sw.getComponent(i, k);
      if (other < .02) { si.setComponent(i, 3, hi); sw.setComponent(i, 3, 1 - t); near.forEach(([s, q], k) => { si.setComponent(i, k, s.bone); sw.setComponent(i, k, t * q / sm); }); moved++; continue; }
    }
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
