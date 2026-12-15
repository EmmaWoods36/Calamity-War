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
import { createFullLocMotion } from './fullLocMotion.js';
import { createMichelleLocInertia } from './michelleLocInertia.js';
const REVIEWED_LOC_IDS = new Set(['rikku', 'shanti', 'nico', 'mani']);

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

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _head = new THREE.Vector3(), _rest = new THREE.Vector3(), _next = new THREE.Vector3(), _vel = new THREE.Vector3();
const _w1 = new THREE.Vector3(), _w2 = new THREE.Vector3();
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
    const allowChest = chestPhysicsAllowed(String(id).split(':')[0]) && C.chest !== false;
    this.found = { hair: 0, cloth: 0, acc: 0, chest: 0 }; this.blockedChest = 0;
    const bones = []; root.traverse(b => { if (b.isBone) bones.push(b); });
    for (const b of bones) {
      const k = kindOf(b.name); if (!k) continue;
      if (k === 'chest' && !allowChest) { this.blockedChest++; continue; }   // the gate: no joint is ever created
      const p = Object.assign({}, D, KIND_PARAMS[k], (CFG.kinds || {})[k] || {}, C[k] && typeof C[k] === 'object' ? C[k] : {}, (C.bones || {})[b.name] || {});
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
    this.joints.sort((a, b) => depth(a.bone) - depth(b.bone));
    // v1.28 Shun's rebuilt per-loc ponytail (Semuda's ponytail outfit): only the reconstructed locks and the three face-framing
    // strands move. The older hair bones stay in the file for bind compatibility, not motion - running all 124 at the generic
    // authored tune stacked their swings (Amber: "her hair is looking a little crazy"). Tunes from his semudaLocMotion.js.
    // v1.28.11 Shun's rebased runtime: Michelle keeps her dedicated solver; the full-strand controller runs only for the four
    // reviewed fighters (Rikku, Shanti, Nico, Mani). Anyone else - or a partly weighted rig - never runs it.
    this.locMotion = createMichelleLocInertia(id,B,this.joints,H); this.fullReviewedLocs = false;
    if (!this.locMotion && REVIEWED_LOC_IDS.has(id)) { this.locMotion = createFullLocMotion(id,B,this.joints,H,root); this.fullReviewedLocs = !!this.locMotion; }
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
    const R = Object.assign({}, C.colliders || {});
    for (const [a, b, r, up] of CAPSULES) if (B[a]) this.caps.push({ a: B[a], b: b && B[b], r: (R[a] ?? r) * sc, up: (up || 0) * sc, pa: new THREE.Vector3(), pb: new THREE.Vector3() });
    // v1.28.22 (Amber, Mammon's Horned Beast: "his hair is just over the wings ... if his wings move, his hair should also be moving"):
    // a winged form's wings carry the hair. Each wing is sampled as a sheet of points that ride with its bones; a lock that ends up
    // under one of them is eased out onto the wing's back, so the hair lies over the wings and moves when they do.
    this.wingPts = []; this.wingRoots = []; this.backDir = new THREE.Vector3(); this.chestBone = B.chest || B.neck || null; this.wingReach = .26 * sc;   // only a wing that comes this close behind a lock takes it along; a wing further back is just drawn behind the hair
    { const W = {}; root.traverse(b => { if (b.isBone && /^CW_Wing_[LR]_(Root|Mid)$/.test(b.name)) W[b.name] = b; });
      this.wingRoots = Object.keys(W).filter(k => /_Root$/.test(k)).map(k => W[k]);
      if (this.wingRoots.length === 2 && this.chestBone) root.traverse(o => { if (!o.isSkinnedMesh) return;
        const sk = o.skeleton, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, pos = o.geometry.attributes.position;
        const bindOf = bn => { const k = sk.bones.indexOf(bn); return k < 0 ? null : new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[k]).invert()); };
        const cb = bindOf(this.chestBone), hb0 = bindOf(B.head), hp0 = bindOf(B.hips); const reach = cb && hb0 && hp0 ? hb0.distanceTo(hp0) * 1.5 : Infinity;
        for (const nm in W) { const bi = sk.bones.indexOf(W[nm]); if (bi < 0) continue; const pts = [], vb = new THREE.Vector3();
          for (let i = 0; i < pos.count; i += 3) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === bi) w += sw.getComponent(i, k); if (w < .5) continue;
            vb.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); if (cb && vb.distanceTo(cb) > reach) continue;
            pts.push(vb.clone().applyMatrix4(sk.boneInverses[bi])); }
          const pick = []; if (pts.length) { pick.push(pts[0]);
            while (pick.length < 26 && pick.length < pts.length) { let best = null, bd = -1; for (const q of pts) { let d = 1e9; for (const u of pick) d = Math.min(d, q.distanceToSquared(u)); if (d > bd) { bd = d; best = q; } } pick.push(best); } }
          for (const q of pick) this.wingPts.push({ bone: W[nm], local: q, r: .12 * sc, rl: .15 * sc, pa: new THREE.Vector3() }); } }); }
    this.kickV = new THREE.Vector3();
  }
  get active() { return this.joints.length > 0; }
  // extra shove (landing, dash, attack, hit). v: world velocity in m/s
  kick(v, mult = 1) { this.kickV.addScaledVector(v, mult); }
  update(dt) {
    const K = settings.intensity; if (!this.joints.length) return;
    if (K <= 0 || dt <= 0) { this.locMotion?.reset(); for (const j of this.joints) { j.bone.quaternion.copy(j.restQ); j.init = false; } return; }
    for (const c of this.caps) {
      c.a.getWorldPosition(c.pa); if (c.b) c.b.getWorldPosition(c.pb); else c.pb.copy(c.pa);
      if (c.up) { c.pa.y += c.up; c.pb.y += c.up; }
    }
    if (this.wingPts.length) {   // where the wing sheets are now, and which way is "behind him" (chest -> middle of the two wing roots)
      for (const w of this.wingPts) w.pa.copy(w.local).applyMatrix4(w.bone.matrixWorld);
      this.chestBone.getWorldPosition(_w1); this.backDir.set(0, 0, 0); for (const wr of this.wingRoots) this.backDir.add(wr.getWorldPosition(_w2));
      this.backDir.multiplyScalar(.5).sub(_w1); this.backDir.y = 0; if (this.backDir.lengthSq() > 1e-8) this.backDir.normalize(); }
    const steps = Math.min(4, Math.max(1, Math.round(dt * 120))), h = Math.min(dt, .05) / steps;
    for (let s = 0; s < steps; s++) for (const j of this.joints) if (!this.locMotion || j.kind !== 'hair') this.step(j, h, K, s === 0);
    this.locMotion?.step(dt,K);
    this.kickV.set(0, 0, 0);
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
    if (P.radius > 0) for (const c of this.caps) {
      if (c.a === b) continue;
      closestOnSeg(_next, c.pa, c.pb, _cp);
      const r = c.r + P.radius; _v.copy(_next).sub(_cp); const dl = _v.length();
      if (dl < r && dl > 1e-6) { _next.copy(_cp).addScaledVector(_v, r / dl); _next.sub(_head).setLength(j.len).add(_head); }
    }
    // wings carry the hair: a lock that is under a wing sheet is eased out behind it (a third of the way each step, so it glides)
    let lifted = false;
    if (j.kind === 'hair' && this.wingPts.length && this.backDir.lengthSq() > .5) { const bd = this.backDir; let need = 0;
      for (const w of this.wingPts) { _w1.copy(_next).sub(w.pa); const along = _w1.dot(bd); if (along > w.r * .5 || along < -this.wingReach) continue;
        _w1.addScaledVector(bd, -along); if (_w1.lengthSq() > w.rl * w.rl) continue; need = Math.max(need, w.r * .5 - along); }
      if (need > 0) { _next.addScaledVector(bd, need * .28); _next.sub(_head).setLength(j.len).add(_head); lifted = true; } }
    // swing limit around rest
    _rd.copy(_rest).sub(_head).normalize(); _nd.copy(_next).sub(_head).normalize();
    const ang = _rd.angleTo(_nd), maxA = THREE.MathUtils.degToRad(P.maxAngle) * Math.min(1.25, .6 + K * .45) * (lifted ? 1.6 : 1);
    if (ang > maxA) { _nd.copy(_rd).lerp(_nd, maxA / ang).normalize(); _next.copy(_head).addScaledVector(_nd, j.len); }
    j.prev.copy(j.tail); j.tail.copy(_next);
    // turn the bone toward the simulated tail
    _q.setFromUnitVectors(_rd, _nd);
    b.getWorldQuaternion(_q2); _q2.premultiply(_q);
    _pq.identity(); if (b.parent) b.parent.getWorldQuaternion(_pq);
    b.quaternion.copy(_pq.invert().multiply(_q2)); b.updateMatrixWorld(true);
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
  const fwd = _fwd.set(Math.sin(f.yaw || 0), 0, Math.cos(f.yaw || 0));
  const p = prev;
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
