// =====================================================================================================
// Facial shape keys (v1.28.17 groundwork for Shun's morph-target audit).
//
// A fighter GLB that ships face morph targets (blend shapes) gets a FaceRig: blinking, a grimace when hit, a shout on
// attacks, eyes shut when knocked down, a grin on a win. Nothing changes for models without face morphs.
//
// Safety rules:
//   - only morph targets whose NAME matches a face expression below are ever touched. Other shape keys (Semuda's
//     garment morphs, anything a future pack adds for clothing or bodies) keep whatever drives them now.
//   - morphs blend on top of the skeleton (three.js applies morphs before skinning), so skeletal animation, hair /
//     cloth physics and transformation forms are unaffected; each form model gets its own FaceRig (or none).
//   - weights ease in and out (no popping) and are capped below 1 so stacked expressions can't break the mesh.
//
// Recognised names (case-insensitive; ARKit, VRM / VRoid "Fcl_" and common Blender names):
//   blink     eyeBlink_L / eyeBlink_R / eyeBlinkLeft / blink / eyesClosed / Fcl_EYE_Close
//   jaw       jawOpen / mouthOpen / A / aa / Fcl_MTH_A
//   smile     mouthSmile(_L/_R) / smile / joy / Fcl_ALL_Joy / Fcl_MTH_Joy
//   angry     browDown(_L/_R) / angry / Fcl_ALL_Angry / Fcl_BRW_Angry
//   pain      eyeSquint(_L/_R) / mouthFrown / pain / sorrow / Fcl_ALL_Sorrow
//   surprise  browInnerUp / eyeWide / surprised / Fcl_ALL_Surprised
// To support another naming scheme, add its pattern to ALIASES - no other code changes.
// =====================================================================================================

const ALIASES = {
  blink: /^(eye_?blink(_?l|_?r|left|right)?|blink(_?l|_?r)?|eyes?_?closed?|fcl_eye_close(_l|_r)?)$/i,
  jaw: /^(jaw_?open|mouth_?open|a|aa|fcl_mth_a)$/i,
  smile: /^(mouth_?smile(_?l|_?r|left|right)?|smile|joy|fcl_all_joy|fcl_mth_joy)$/i,
  angry: /^(brow_?down(_?l|_?r|left|right)?|angry|anger|fcl_all_angry|fcl_brw_angry)$/i,
  pain: /^(eye_?squint(_?l|_?r|left|right)?|mouth_?frown(_?l|_?r|left|right)?|pain|sorrow|sad|fcl_all_sorrow)$/i,
  surprise: /^(brow_?inner_?up|eye_?wide(_?l|_?r|left|right)?|surprised?|fcl_all_surprised)$/i
};
const CAP = { blink: 1, jaw: .7, smile: .8, angry: .85, pain: .8, surprise: .75 };

export function faceTargets(root) {
  const slots = [];   // { mesh, index, expr }
  root.traverse(o => {
    if (!o.isMesh || !o.morphTargetDictionary || !o.morphTargetInfluences) return;
    for (const [name, index] of Object.entries(o.morphTargetDictionary)) {
      const clean = String(name).replace(/^.*[.:|]/, '').trim();
      for (const [expr, re] of Object.entries(ALIASES)) if (re.test(clean)) { slots.push({ mesh: o, index, expr }); break; }
    }
  });
  return slots;
}

export class FaceRig {
  constructor(root) {
    this.slots = faceTargets(root);
    this.active = this.slots.length > 0;
    this.has = new Set(this.slots.map(s => s.expr));
    this.w = { blink: 0, jaw: 0, smile: 0, angry: 0, pain: 0, surprise: 0 };
    this.blinkT = 2 + Math.random() * 2; this.blinkK = 0; this.t = 0;
  }
  // f: the sim fighter (state, move, flash...). Optional extra: { win, transforming }
  update(dt, f, extra = {}) {
    if (!this.active) return;
    this.t += dt;
    const st = (f && f.state) || 'stand', want = { blink: 0, jaw: 0, smile: 0, angry: 0, pain: 0, surprise: 0 };
    const down = /down|ko|dead/.test(st) || (f && f.dead);
    if (down) want.blink = 1;
    else if (/hit|launched|thrown|stagger/.test(st)) { want.pain = .8; want.jaw = .25; }
    else if (st === 'attack' || st === 'rushing' || st === 'throw') { want.angry = .7; want.jaw = .45; }
    else if (st === 'block') { want.angry = .45; }
    if (extra.transforming) { want.angry = 1; want.jaw = .6; }
    if (extra.win) { want.smile = .8; want.angry = 0; }
    // blinking (skipped while the eyes are already shut)
    if (!down) { this.blinkT -= dt; if (this.blinkT <= 0) { this.blinkK = .16; this.blinkT = 2.2 + Math.random() * 3.2; } }
    if (this.blinkK > 0) { this.blinkK -= dt; want.blink = Math.max(want.blink, Math.sin(Math.max(0, this.blinkK) / .16 * Math.PI)); }
    for (const k in this.w) {
      const target = Math.min(CAP[k], want[k]), rate = k === 'blink' ? 30 : 9;
      this.w[k] += (target - this.w[k]) * Math.min(1, dt * rate);
    }
    for (const s of this.slots) s.mesh.morphTargetInfluences[s.index] = this.w[s.expr];
  }
  reset() { for (const k in this.w) this.w[k] = 0; for (const s of this.slots) s.mesh.morphTargetInfluences[s.index] = 0; }
  report() { return { active: this.active, expressions: [...this.has], targets: this.slots.length }; }
}
