// =====================================================================================================
// Secondary motion for rigged 3D fighters (v0.91): hair, clothing, accessories and (age-gated) chest physics.
//
// Codex / Blender prepare the bones (naming contract: docs/SECONDARY_MOTION.md). This module finds them, simulates
// each one as a damped spring every frame, keeps them out of the body with collision capsules, and gives them an
// extra shove on landings, dashes, attacks and hits. Per-character tuning lives in assets/models3d/physics.json.
//
// Chest physics is OFF unless the character is a canonically confirmed adult woman. That rule is enforced here in
// code: physics.json cannot switch it on for a minor or for anyone whose age is unconfirmed. To add someone, the
// creator confirms the age and the id goes into CONFIRMED_ADULT_WOMEN below.
// =====================================================================================================
import * as THREE from 'three';
import { Bounce } from './bounce.js';
import { makeWaveBounce } from './waveBounce.js';
import { attachSemudaLooseAdultCloth, updateSemudaLooseAdultCloth } from './semudaLooseAdultClothMotion.js';
import { wholeHair } from './hairBounce.js';
import { createSemudaDanglingLocs, lastLocReject } from './semudaDanglingLocs.js';
import { createFullLocMotion } from './fullLocMotion.js';
import { createMichelleLocInertia } from './michelleLocInertia.js';
import { BandTails } from './bandTails.js';
const REVIEWED_LOC_IDS = new Set(['rikku', 'shanti', 'nico', 'mani']);
// v1.28.26 (Amber, on Semuda's locs: "Her hair moves the right way!!! Is it like that for everyone with dreads now??"): these four
// already have one mesh piece and one full-length joint chain per loc (the *_locs.glb models), built before the cwLocRig tag
// existed. Their chains get the tag at load, so they run semudaDanglingLocs.js like Semuda. The older controller they used
// (fullLocMotion.js) is an earlier copy of the same solver: the motion is the same value for value (checked on Nico, Mani and
// Rikku in a fight, and with per-loc tunes on made-up skeletons); this copy does about half the matrix work.
// Take a name out of this list to put that fighter back on the older controller; ?locs=old does it for everyone (for comparing).
const FREE_LOC_IDS = new Set(['nico', 'mani', 'rikku', 'shanti', 'miwa']);
const OLD_LOCS = typeof location !== 'undefined' && /[?&]locs=old\b/.test(location.search);
const TRUE_LOC = /^SM_Hair_TrueLoc_(\d{2,3})_(\d{2})$/i;
function tagFullLengthLocs(joints) {
  const first = new Map();
  for (const j of joints) {
    const m = TRUE_LOC.exec(j.bone.name); if (!m) continue;
    if (j.bone.userData.cwLocRig || j.bone.userData.semudaStageRig) return 0;   // the file carries its own tags: leave them
    const k = +m[1], cur = first.get(k); if (!cur || +m[2] < cur.seg) first.set(k, { seg: +m[2], bone: j.bone });
  }
  for (const { bone } of first.values()) { bone.userData.cwLocRig = 'free_locs_v1'; bone.userData.cwLocChains = first.size; }
  return first.size;
}

// --- age gate ------------------------------------------------------------------------------------
// Confirmed by Amber 2026-12-11: "Semuda, Baburu, Esther are all adult women"; Mahje is canonically 32. Everyone else waits for Aaron.
// (Ages where a chart gives one; Semuda is confirmed adult without a stated number.)
export const CONFIRMED_ADULT_WOMEN = { semuda: 'adult', baburu: 21, esther: 54, mahje: 32 };   // Mahje: canonically 32 (Amber)
// Unknown or pending creator verification: locked until confirmed.
export const AGE_PENDING = {
  miwa: 'Amber 2026-12-14: Miwa is 21 (the earlier "11" is superseded) - stays locked until her adult model and height are in the game',
  nikki: 'age unknown',
  michelle: 'prototype age 12, unverified'
};
// Minors: never, under any setting or config.
export const MINORS = ['rai', 'nico', 'shanti', 'mani', 'diego', 'akila', 'akira', 'shinichi', 'yuta', 'daisuke', 'michelle', 'awar_aries', 'awar', 'pierre', 'goro', 'machai', 'rikku', 'rose'];   // Rikku: 12 (Aaron's encyclopedia); Rose: 16 (Amber 2026-12-14 - the old chart's 21 was wrong)
export function chestPhysicsAllowed(id) {
  if (!id || MINORS.includes(id) || Object.prototype.hasOwnProperty.call(AGE_PENDING, id)) return false;
  const a = CONFIRMED_ADULT_WOMEN[id];
  return Object.prototype.hasOwnProperty.call(CONFIRMED_ADULT_WOMEN, id) && (a === 'adult' || a >= 18);
}

// --- config -----------------------------------------------------------------------------------------
const BASE = new URL('../assets/models3d/', import.meta.url).href;
let CFG = { defaults: {}, kinds: {}, characters: {} };
export const physicsReady = fetch(BASE + 'physics.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j) CFG = j; return CFG; }).catch(() => CFG);
export function physicsConfig() { return CFG; }
// player setting (Settings > Character physics): 0 off, .55 subtle, 1 normal, 1.35 full
export const settings = { intensity: 1 };
export function setPhysicsIntensity(v) { settings.intensity = Math.max(0, Math.min(1.5, +v || 0)); }

// bone name -> chain kind. The SM_ prefix is the contract; common VRM / Blender names are recognised too.
const KIND_RX = [
  ['chest', /^SM_Chest_[LR]|breast|bust/i],
  ['hair', /^SM_Hair_|^J_Sec_Hair|hair_?\d|ponytail|braid|locs?_?\d|dread/i],
  ['cloth', /^SM_Cloth_|^J_Sec_.*(skirt|coat|cape)|skirt|cape|coat_?tail|tabard|drape|sash|scarf|^SM_Band_/i],
  ['acc', /^SM_Acc_|earring|necklace|tassel|chain_?\d|ribbon|headband_?tail|charm|pendant/i]
];
export function kindOf(name) { for (const [k, rx] of KIND_RX) if (rx.test(name)) return k; return null; }
const BASE_PARAMS = { stiffness: .5, damping: .85, gravity: .4, drag: .35, radius: .025, maxAngle: 70, inertia: 1 };
const KIND_PARAMS = {
  hair: { stiffness: .4, damping: .8, gravity: .6, radius: .02, maxAngle: 60 },
  cloth: { stiffness: .32, damping: .82, gravity: .75, radius: .03, maxAngle: 65 },
  acc: { stiffness: .25, damping: .85, gravity: .9, radius: .01, maxAngle: 55 },
  chest: { stiffness: .82, damping: .78, gravity: .05, radius: 0, maxAngle: 6, inertia: .35 }
};

const EASE = .22;
const _free = new THREE.Vector3(), _corr = new THREE.Vector3();
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _head = new THREE.Vector3(), _rest = new THREE.Vector3(), _next = new THREE.Vector3(), _vel = new THREE.Vector3();
const _rd = new THREE.Vector3(), _nd = new THREE.Vector3(), _ab = new THREE.Vector3(), _ap = new THREE.Vector3(), _cp = new THREE.Vector3();

class Joint {
  constructor(bone, child, kind, p, scale) {
    this.bone = bone; this.kind = kind; this.p = p;
    this.restQ = bone.quaternion.clone();
    const ws = bone.getWorldScale(new THREE.Vector3());
    // tail in the bone's own space: its child, or a short stub along the bone (Blender bones point down +Y)
    if (child) this.tailLocal = child.position.clone();
    else if (bone.parent && kindOf(bone.parent.name) === kind && bone.position.lengthSq() > 1e-10)   // chain end: continue the chain's direction
      this.tailLocal = bone.position.clone().applyQuaternion(bone.quaternion.clone().invert()).multiplyScalar(.8);
    else this.tailLocal = new THREE.Vector3(0, (kind === 'chest' ? .07 : .09) * scale, 0).divide(ws);
    this.len = 0; this.tail = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.init = false;
  }
}

// Collision capsules between body joints (pairs of mapped bones); radius in metres at 1.7 m, scaled to the fighter.
const CAPSULES = [
  ['head', null, .105, .09], ['neck', 'head', .055], ['chest', 'neck', .125], ['spine', 'chest', .12], ['hips', 'spine', .135],
  ['thL', 'shL', .08], ['thR', 'shR', .08], ['shL', 'ftL', .055], ['shR', 'ftR', .055],
  ['uaL', 'faL', .05], ['uaR', 'faR', .05], ['faL', 'handL', .04], ['faR', 'handR', .04]
];

export class SecondaryRig {
  constructor(id, root, B, H = 1.7) {
    this.id = id; this.joints = []; this.caps = []; this.H = H;
    const sc = H / 1.7;
    const D = Object.assign({}, BASE_PARAMS, CFG.defaults || {});
    // v1.28.19 a transformation's model can carry its own physics ('adrian:elementalBlack'); otherwise it uses the fighter's
    const CH = CFG.characters || {}, C = CH[id] || CH[String(id).split(':')[0]] || {};
    const who = String(id).split(':')[0].replace(/_(street|ponytail)$/, '');   // an outfit is the same woman
    const allowChest = chestPhysicsAllowed(who) && C.chest !== false, springs = [];
    this.found = { hair: 0, cloth: 0, acc: 0, chest: 0 }; this.blockedChest = 0;
    const bones = []; root.traverse(b => { if (b.isBone) bones.push(b); });
    for (const b of bones) {
      const k = kindOf(b.name); if (!k) continue;
      if (k === 'chest' && !allowChest) { this.blockedChest++; continue; }   // the gate: no joint is ever created
      if (k === 'chest' && b.userData.CW_Bounce) { springs.push(b); continue; }   // v1.57 bounce.js
      const p = Object.assign({}, D, KIND_PARAMS[k], (CFG.kinds || {})[k] || {}, C[k] && typeof C[k] === 'object' ? C[k] : {}, (B.G && B.G.physics && B.G.physics[k]) || {}, (C.bones || {})[b.name] || {});
      // v1.28 authored hair (Shun's weights + hair pack): SM_Hair_Loc_* joints are hand-weighted strands - start them on the
      // conservative tune from Hair_Integration.md (max 5-8 deg, stiff, light gravity) unless physics.json sets them per bone
      if (/^SM_Hair_Loc_/i.test(b.name) && !(C.bones || {})[b.name] && !(C.hair && C.hair.authored === false)) {
        // v1.28.19 (Amber: "where's all the people whose hair needs to be moving?"): the first conservative tune (14 deg, stiff,
        // gravity .14) read as frozen in play. Half again the swing, a softer spring and some weight - capped so long locs can't fold
        // into a shell over the head when the fighter bends double (tested on Mahje)
        Object.assign(p, { maxAngle: 22, stiffness: .5, damping: .77, gravity: .26, inertia: .65 }, (CFG.kinds || {}).hairAuthored || {}, C.hairAuthored || {});
        // separated loc tips (SM_Hair_Loc_Free_*): Shun's notes say start at 1-2 degrees a link and never swing every tip fully
        if (/^SM_Hair_Loc_Free_/i.test(b.name)) Object.assign(p, { maxAngle: 12, stiffness: .58, gravity: .2 });
      }
      if (k === 'chest') {   // subtle and natural, never exaggerated - hard caps regardless of config
        p.maxAngle = Math.min(p.maxAngle, 8); p.gravity = Math.min(p.gravity, .1); p.stiffness = Math.max(p.stiffness, .7); p.inertia = Math.min(p.inertia, .4);
      }
      p.radius *= sc;
      const child = b.children.find(c => c.isBone && kindOf(c.name) === k) || null;
      this.joints.push(new Joint(b, child, k, p, sc)); this.found[k]++;
    }
    this.bounce = springs.length ? new Bounce(springs, H, (CH[who] || {}).bounce) : null; this.found.chest += springs.length;
    this.joints.sort((a, b) => depth(a.bone) - depth(b.bone));
    const ribbon = BandTails.take(this.joints); if (ribbon) this.joints = this.joints.filter(j => !ribbon.includes(j));   // v1.51 headband tails have their own solver
    // v1.28 Shun's rebuilt per-loc ponytail (Semuda's ponytail outfit): only the reconstructed locks and the three face-framing
    // strands move. The older hair bones stay in the file for bind compatibility, not motion - running all 124 at the generic
    // authored tune stacked their swings (Amber: "her hair is looking a little crazy"). Tunes from his semudaLocMotion.js.
    // v1.28.11 Shun's rebased runtime: Michelle keeps her dedicated solver; the full-strand controller runs only for the four
    // reviewed fighters (Rikku, Shanti, Nico, Mani). Anyone else - or a partly weighted rig - never runs it.
    // v1.28.26 the free-loc solver (Semuda's) now switches on for ANY fighter whose model carries tagged full-length loc chains
    // (docs/LOC_SPEC.md). A model that has such joints but breaks the contract is reported, instead of standing stiff in silence.
    if (!OLD_LOCS && FREE_LOC_IDS.has(String(id).split(':')[0])) tagFullLengthLocs(this.joints);
    this.waveBounce = makeWaveBounce(this.joints, THREE, C.wave); this.locMotion = this.waveBounce || createSemudaDanglingLocs(id,B,this.joints,H,root); this.freeLocs = !!this.locMotion && !this.waveBounce; this.locReject = this.locMotion ? null : lastLocReject();
    this.locMotion = wholeHair(this.locMotion, this.joints, B.head, THREE, H);   // v1.59.3 the whole head of hair bounces, roots included
    this.locMotion = this.locMotion || createMichelleLocInertia(id,B,this.joints,H); this.fullReviewedLocs = false;
    if (!this.locMotion && REVIEWED_LOC_IDS.has(id)) { this.locMotion = createFullLocMotion(id,B,this.joints,H,root); this.fullReviewedLocs = !!this.locMotion; }
    if (this.locReject && !this.locMotion) console.warn('[CW3D] free locs are OFF for ' + id + ': ' + this.locReject.why + ' (see docs/LOC_SPEC.md)');
    if(!this.locMotion) { this.joints=this.joints.filter(j=>!/^SM_Hair_TrueLoc_/i.test(j.bone.name)); this.found.hair=this.joints.filter(j=>j.kind==='hair').length; }
    const PONY = /^SM_Hair_Pony_Full_Loc(\d{2})_(\d{2})$/i, FRONT = /^SM_Hair_Pony_Front_(Sweep_Left|Slim_Left|Temple_Right)_(\d{2})$/i;
    if (!this.locMotion && this.joints.some(j => j.kind === 'hair' && PONY.test(j.bone.name))) {
      this.joints = this.joints.filter(j => j.kind !== 'hair' || PONY.test(j.bone.name) || FRONT.test(j.bone.name));
      for (const j of this.joints) {
        if (j.kind !== 'hair') continue;
        const f = j.bone.name.match(FRONT), m = j.bone.name.match(PONY);
        if (f) { const root = +f[2] === 1, asym = f[1].toLowerCase() === 'temple_right' ? .08 : 0;
          Object.assign(j.p, { stiffness: (root ? .82 : .76) + asym, damping: .83, gravity: .045, inertia: root ? .31 : .28, radius: .0032 * sc, maxAngle: root ? 3.5 : 2.9 }); }
        else if (m) { const root = +m[2] === 1;
          Object.assign(j.p, { stiffness: root ? .65 : .72, damping: .76, gravity: .15, inertia: root ? .55 : .40, radius: .007 * sc, maxAngle: root ? 8 : 5 }); }
      }
      this.found.hair = this.joints.filter(j => j.kind === 'hair').length; this.ponyRebuilt = true;
    }
    const R = Object.assign({}, C.colliders || {}, (B.G && B.G.physics && B.G.physics.colliders) || {});   // an outfit can be bulkier than the fighter (Diastre's suit)
    for (const [a, b, r, up] of CAPSULES) if (B[a]) this.caps.push({ a: B[a], b: b && B[b], r: (R[a] ?? r) * sc, up: (up || 0) * sc, pa: new THREE.Vector3(), pb: new THREE.Vector3() });
    this.kickV = new THREE.Vector3(); this.band = ribbon ? new BandTails(ribbon, this.caps) : null;
    this.looseAdultCloth = attachSemudaLooseAdultCloth(id, { g: root, B }, this);
    this.looseClothRoot = this.looseAdultCloth ? (B.hips || root) : null;
    this.looseClothY = this.looseAdultCloth ? new THREE.Vector3() : null;
  }
  get active() { return this.joints.length > 0 || !!this.band || !!this.bounce; }
  // extra shove (landing, dash, attack, hit). v: world velocity in m/s
  kick(v, mult = 1) { this.kickV.addScaledVector(v, mult); }
  update(dt) {
    const K = settings.intensity; if (!this.active) return;
    if (this.band && K <= 0) this.band.reset();
    if (this.bounce) this.bounce.update(dt, K, this.kickV);
    if (K <= 0 || dt <= 0) { this.locMotion?.reset(); for (const j of this.joints) { j.bone.quaternion.copy(j.restQ); j.init = false; j.lq = null; } this.updateLooseCloth(0); return; }
    for (const c of this.caps) {
      c.a.getWorldPosition(c.pa); if (c.b) c.b.getWorldPosition(c.pb); else c.pb.copy(c.pa);
      if (c.up) { c.pa.y += c.up; c.pb.y += c.up; }
    }
    const steps = Math.min(4, Math.max(1, Math.round(dt * 120))), h = Math.min(dt, .05) / steps;
    for (let s = 0; s < steps; s++) for (const j of this.joints) if (!this.locMotion || j.kind !== 'hair') this.step(j, h, K, s === 0);
    this.locMotion?.step(dt,K);
    if (this.band) { if (this.kickV.lengthSq() > 0) this.band.kick(this.kickV); this.band.update(dt, K); }
    this.updateLooseCloth(dt);
    this.kickV.set(0, 0, 0);
  }
  stepBand(dt) {   // the headband alone (ball sports)
    if (!this.band) return; if (settings.intensity <= 0) { this.band.reset(); return; }
    for (const c of this.caps) { c.a.getWorldPosition(c.pa); if (c.b) c.b.getWorldPosition(c.pb); else c.pb.copy(c.pa); if (c.up) { c.pa.y += c.up; c.pb.y += c.up; } }
    this.band.update(dt, settings.intensity);
  }
  updateLooseCloth(dt) {
    if (!this.looseAdultCloth) return;
    this.looseAdultCloth.o.updateWorldMatrix(true, false);
    updateSemudaLooseAdultCloth(this.looseAdultCloth, { y: this.looseClothRoot.getWorldPosition(this.looseClothY).y }, dt);
  }
  step(j, h, K, first) {
    const b = j.bone, P = j.p;
    // rest target: where the tail would be with the bone's rest rotation under its current (animated) parent
    b.quaternion.copy(j.restQ); b.updateMatrixWorld(true);
    b.getWorldPosition(_head);
    _rest.copy(j.tailLocal).applyMatrix4(b.matrixWorld);
    if (!j.init) { j.tail.copy(_rest); j.prev.copy(_rest); j.len = _head.distanceTo(_rest) || .05; j.init = true; }
    // verlet: carried velocity (damped) + spring back to rest + gravity + one-off shoves
    // damping is "velocity kept per 60 Hz frame"; stiffness is how fast the bone returns to its rest pose (per second)
    _vel.copy(j.tail).sub(j.prev).multiplyScalar(Math.pow(P.damping, h * 60));
    if (first && this.kickV.lengthSq() > 0) _vel.addScaledVector(this.kickV, -h * P.inertia * Math.min(1.3, K));
    const stiff = Math.min(.5, P.stiffness * h * 9 / Math.max(.35, K));
    _next.copy(j.tail).add(_vel).addScaledVector(_v.copy(_rest).sub(j.tail), stiff);
    _next.y -= 9.8 * P.gravity * h * h * 6 * K;
    // keep bone length, stay outside the body
    _next.sub(_head).setLength(j.len).add(_head);
    _free.copy(_next);
    if (P.radius > 0) for (const c of this.caps) {
      if (c.a === b) continue;
      closestOnSeg(_next, c.pa, c.pb, _cp);
      const r = c.r + P.radius; _v.copy(_next).sub(_cp); const dl = _v.length();
      // v1.43 (Amber: "Diastre's hair moves like a glitch"): eased out of the body over a few steps instead of thrown out in one
      if (dl < r && dl > 1e-6) { _next.addScaledVector(_v, Math.min((r - dl) * .3, j.len * .12) / dl); _next.sub(_head).setLength(j.len).add(_head); }
    }
    // swing limit around rest
    _rd.copy(_rest).sub(_head).normalize(); _nd.copy(_next).sub(_head).normalize();
    const ang = _rd.angleTo(_nd), maxA = THREE.MathUtils.degToRad(P.maxAngle) * Math.min(1.25, .6 + K * .45);
    if (ang > maxA) { _nd.copy(_rd).lerp(_nd, maxA / ang).normalize(); _next.copy(_head).addScaledVector(_nd, j.len); }
    // v1.43 being pushed out of the body, or stopped at the swing limit, is a correction, not speed. It used to count as speed, so
    // the two rules threw the strand back and forth forever (up to 70 cm a frame on a fighter standing still)
    _corr.copy(_next).sub(_free); _vel.copy(_free).sub(j.tail); const cl = _corr.lengthSq();
    if (cl > 1e-12) { const into = _vel.dot(_corr); if (into < 0) _vel.addScaledVector(_corr, -into / cl); _vel.multiplyScalar(.9); }
    j.tail.copy(_next); j.prev.copy(_next).sub(_vel);
    // turn the bone toward the simulated tail
    _q.setFromUnitVectors(_rd, _nd);
    b.getWorldQuaternion(_q2); _q2.premultiply(_q);
    _pq.identity(); if (b.parent) b.parent.getWorldQuaternion(_pq);
    b.quaternion.copy(_pq.invert().multiply(_q2));
    // v1.43 hair has weight: a strand eases to where the springs want it instead of snapping there
    if (j.kind === 'hair' || j.kind === 'cloth') { if (!j.lq) j.lq = b.quaternion.clone(); else b.quaternion.copy(j.lq.slerp(b.quaternion, 1 - Math.pow(1 - EASE, h * 120))); }
    b.updateMatrixWorld(true);
  }
  report() {
    const f = this.found;
    const chest = f.chest ? `chest ${f.chest}` : this.blockedChest ? `chest bones present but OFF (age gate)` : chestPhysicsAllowed(String(this.id).split(':')[0]) ? 'chest: no bones in model' : 'chest: off (age gate)';
    return `${this.id}: hair ${f.hair}, cloth ${f.cloth}, accessories ${f.acc}, ${chest}`;
  }
}
function depth(o) { let d = 0; for (let p = o.parent; p; p = p.parent) d++; return d; }
function closestOnSeg(p, a, b, out) {
  _ab.copy(b).sub(a); const l2 = _ab.lengthSq();
  if (l2 < 1e-9) return out.copy(a);
  const t = Math.max(0, Math.min(1, _ap.copy(p).sub(a).dot(_ab) / l2));
  return out.copy(a).addScaledVector(_ab, t);
}

// Reads fighter state each frame and turns events into shoves. kick(v) means "the body was jolted by v", so the
// hanging bones swing the other way. Ordinary running/jumping needs no kick: the verlet tails already carry momentum.
export function driveFromFighter(sec, f, prev, dt) {
  if (!sec || !sec.active) return;
  if (sec.waveBounce) sec.waveBounce.drive(f, dt);
  const fwd = _fwd.set(Math.sin(f.yaw || 0), 0, Math.cos(f.yaw || 0));
  const p = prev;
  if (sec.band) sec.band.up += ((f.state === 'charge' ? 4.2 : 0) - sec.band.up) * Math.min(1, dt * 6);   // powering up: the air rises round him
  if (p.y !== undefined) {
    if (p.y > .08 && f.y <= .02) sec.kick(_k.set(0, Math.min(1.5, .3 + (p.vy || 0) * .12), 0));            // landing: hair/cloth keep falling
    if (f.state === 'attack' && (p.state !== 'attack' || p.move !== f.move)) sec.kick(_k.copy(fwd).multiplyScalar(2.5));   // swing: trails flick back
    if (/hit|launched|thrown/.test(f.state || '') && (f.flash || 0) > (p.flash || 0)) sec.kick(_k.copy(fwd).multiplyScalar(-4).setY(-.8));   // knocked back: hair whips toward the hitter
    if (/dash|rushing|side/.test(f.state || '') && !/dash|rushing|side/.test(p.state || '')) sec.kick(_k.copy(fwd).multiplyScalar(f.state === 'backdash' ? -3 : 3));
  }
  p.vy = dt > 0 && p.y !== undefined ? Math.max(0, (p.y - f.y) / dt) : 0;
  p.y = f.y; p.state = f.state; p.move = f.move; p.flash = f.flash;
}
const _fwd = new THREE.Vector3(), _k = new THREE.Vector3();

// ---- dev check (?smtest=1): add visible test chains to a model that has none, to prove the solver in a real fight
export function devTestChains(g, B, H = 1.7) {
  const k = H / 1.7; g.updateMatrixWorld(true);
  const mk = (name, parent, world) => { const b = new THREE.Bone(); b.name = name; parent.add(b); parent.updateMatrixWorld(true); b.position.copy(parent.worldToLocal(world.clone())); b.updateMatrixWorld(true); return b; };
  const bead = (b, r, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r * k, 10, 8), new THREE.MeshStandardMaterial({ color: c, roughness: .5 })); m.castShadow = true; m.scale.divide(b.getWorldScale(new THREE.Vector3())); b.add(m); };
  const W = (o, x, y, z) => o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(x * k, y * k, z * k));
  if (B.head) for (let s = -1; s <= 1; s++) {      // three locks from the back of the head (model faces +z before the fighter turns)
    let p = mk(`SM_Hair_${s + 2}_01`, B.head, W(B.head, s * .05, .13, -.08)); bead(p, .022, '#2244ff');
    for (let i = 2; i <= 5; i++) { p = mk(`SM_Hair_${s + 2}_0${i}`, p, W(p, 0, -.075, -.01)); bead(p, .02, '#3355ff'); }
  }
  if (B.hips) for (let s = -1; s <= 1; s += 2) {   // two coat tails
    let p = mk(`SM_Cloth_Tail${s < 0 ? 'L' : 'R'}_01`, B.hips, W(B.hips, s * .09, 0, -.13)); bead(p, .03, '#e0c050');
    for (let i = 2; i <= 4; i++) { p = mk(`SM_Cloth_Tail${s < 0 ? 'L' : 'R'}_0${i}`, p, W(p, 0, -.11, -.01)); bead(p, .03, '#f0d060'); }
  }
  g.updateMatrixWorld(true);
}
