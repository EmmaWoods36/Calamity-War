// Calamity War — combat simulation (renderer-agnostic, 60 Hz fixed step).
// The online host runs this; the guest only receives snapshots.
// Character kits (engine3d/kits.js) are data; this file implements their building blocks.
import { lookFor } from './characters3d.js';
import { KITS, ELEMENTS, FORMULAS, kaniOf } from './kits.js';
import { MOVE_FD, UNIVERSAL_MOVES, profileFor } from './movement.js';

export const FPS = 60;
const DT = 1 / FPS;
const G = 24;
export const ARENA_R = 9;
const BODY_R = .34;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = o => JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------------------
// SHARED MOVES (frames @60fps). h: high | mid | low | over | throw
// eff: none | stagger | launch | blow | trip | spike
// ---------------------------------------------------------------------------
const BASE_MOVES = {
  jab:      { anim: 'jab', s: 5, flow: 3, a: 3, r: 10, dmg: 38, reach: 1.05, h: 'high', hs: 16, bs: 9, push: .7, step: 1.2, eff: 'none', limb: 'handL', pow: .7, ki: 3, chain: { light: 'cross', heavy: 'roundhouse' } },
  cross:    { anim: 'cross', s: 6, flow: 4, a: 3, r: 12, dmg: 48, reach: 1.1, h: 'high', hs: 18, bs: 10, push: .8, step: 1.6, eff: 'none', limb: 'handR', pow: .8, ki: 4, chain: { light: 'hook', heavy: 'launcher' } },
  hook:     { anim: 'hook', s: 8, flow: 5, a: 4, r: 16, dmg: 66, reach: 1.12, step: 1.8, h: 'mid', hs: 22, bs: 12, push: 3.0, eff: 'stagger', limb: 'handL', pow: 1.0, ki: 6, chain: { light: 'light4', heavy: 'power' } },
  // v1.43 (Amber: "not like you press the same button and they just do the same thing over"): J J J J and K K K are strings. K used to
  // knock the other fighter away on the first hit, so nothing could follow it; now the third hit does that
  light4:   { anim: 'uppercut', s: 9, a: 4, r: 18, dmg: 62, reach: 1.15, step: 2.4, h: 'mid', hs: 24, bs: 13, push: 4.2, eff: 'blow', limb: 'handR', pow: 1.25, ki: 6 },
  roundhouse:{ anim: 'roundhouse', s: 11, flow: 7, a: 4, r: 18, dmg: 90, reach: 1.25, h: 'mid', hs: 24, bs: 13, push: 1.9, eff: 'stagger', track: true, limb: 'ftR', pow: 1.3, ki: 7, chain: { heavy: 'heavy2' } },
  heavy2:   { anim: 'roundhouse2', s: 10, flow: 7, a: 4, r: 18, dmg: 68, reach: 1.3, step: 3, h: 'mid', hs: 26, bs: 13, push: 1.7, eff: 'stagger', track: true, limb: 'ftL', pow: 1.2, ki: 5, chain: { heavy: 'heavy3' } },
  heavy3:   { anim: 'power', s: 13, a: 5, r: 22, dmg: 95, reach: 1.35, step: 3.6, h: 'mid', hs: 26, bs: 16, push: 5, eff: 'blow', limb: 'handR', pow: 1.7, ki: 7 },
  power:    { anim: 'power', s: 16, a: 5, r: 22, dmg: 125, reach: 1.25, h: 'mid', hs: 26, bs: 16, push: 5, eff: 'blow', step: 3.5, limb: 'handR', pow: 1.7, ki: 8, armor: 1 },
  sweep:    { anim: 'sweep', s: 10, a: 5, r: 20, dmg: 68, reach: 1.3, h: 'low', hs: 20, bs: 14, push: 1.5, eff: 'trip', track: true, limb: 'ftR', pow: 1.0, ki: 6 },
  launcher: { anim: 'uppercut', s: 12, a: 4, r: 24, dmg: 78, reach: 1.1, step: 1.5, h: 'mid', hs: 30, bs: 14, push: .6, eff: 'launch', limb: 'handR', pow: 1.3, ki: 7 },
  // v1.18 (Amber: everyone gets the street-fighter basics): headbutt - close, fast, staggers (back + J)
  headbutt: { label: 'Headbutt', anim: 'headbutt', s: 7, a: 3, r: 16, dmg: 58, reach: .88, step: 1.5, h: 'high', hs: 24, bs: 12, push: 2.2, eff: 'stagger', limb: 'head', pow: .95, ki: 5 },
  lowjab:   { anim: 'lowjab', s: 5, a: 3, r: 10, dmg: 28, reach: 1.05, h: 'low', hs: 14, bs: 8, push: 1, eff: 'none', limb: 'handL', pow: .6, ki: 3, chain: { light: 'lowjab', heavy: 'sweep' } },
  airL:     { anim: 'airpunch', s: 4, a: 6, r: 8, dmg: 44, reach: 1.0, h: 'over', hs: 18, bs: 10, push: 1.2, eff: 'none', limb: 'handL', pow: .8, ki: 4, air: true, chain: { light: 'airL2', heavy: 'airH' } },
  airL2:    { anim: 'airpunch', s: 4, a: 6, r: 8, dmg: 44, reach: 1.0, h: 'over', hs: 18, bs: 10, push: 1.2, eff: 'none', limb: 'handL', pow: .8, ki: 4, air: true, chain: { heavy: 'airH' } },
  airH:     { anim: 'airkick', s: 7, a: 7, r: 12, dmg: 80, reach: 1.15, h: 'over', hs: 22, bs: 12, push: 3, eff: 'spike', limb: 'ftR', pow: 1.4, ki: 7, air: true },
  throw:    { anim: 'grab', s: 7, a: 3, r: 26, dmg: 0, reach: 1.15, h: 'throw', eff: 'none', limb: 'handR', pow: 1.6, ki: 10, grab: { dmg: 120, breakable: true } },
  blast:    { label: 'KANI Blast', anim: 'blast', s: 16, a: 2, r: 16, cost: 25, proj: true, pow: 1.2 },
  rush:     { label: 'Rush', anim: 'rush', s: 8, a: 22, r: 18, cost: 25, dmg: 30, reach: 1.0, h: 'mid', hs: 40, bs: 18, push: 1, eff: 'none', rush: true, step: 9, limb: 'handR', pow: 1.0, ki: 0 },
  rising:   { label: 'Rising Strike', anim: 'rising', s: 5, a: 9, r: 28, cost: 25, dmg: 105, reach: 1.05, h: 'mid', hs: 30, bs: 18, push: .8, eff: 'launch', limb: 'handR', pow: 1.6, ki: 0, inv: [1, 12], rise: 7 },
  ultimate: { label: 'Ultimate', anim: 'beam', s: 62, a: 52, r: 30, cost: 100, beam: true, dmg: 40, pow: 2.2, super: 3 }
};
const DEFAULT_RUSH = { hits: 5, every: 6, dmg: 26, style: 'kani', fin: { dmg: 70, eff: 'blow', pow: 1.9 }, finisher: 'explosion' };
const DEFAULT_BEAM = { len: 26, w: null, dmg: 40, every: 5, final: true };

function archMoves(arch) {
  const m = clone(BASE_MOVES);
  const each = fn => Object.values(m).forEach(fn);
  if (arch === 'blade') {
    m.jab.anim = 'slash'; m.cross.anim = 'slash2'; m.hook.anim = 'slash'; m.power.anim = 'slash2';
    for (const k of ['jab', 'cross', 'hook', 'power']) { m[k].reach += .35; m[k].blade = true; m[k].s += 1; m[k].dmg = Math.round(m[k].dmg * 1.08); m[k].limb = 'blade'; }
    m.launcher.blade = true; m.launcher.reach += .3; m.launcher.limb = 'blade';
    m.light4.anim = 'slash2'; m.heavy2.anim = 'slash'; m.heavy3.anim = 'overhead'; for (const k of ['light4', 'heavy2', 'heavy3']) { m[k].blade = true; m[k].limb = 'blade'; m[k].reach += .3; }
  }
  if (arch === 'brute') {
    each(x => { if (x.dmg) x.dmg = Math.round(x.dmg * 1.22); if (x.s && !x.beam) x.s += 2; if (x.reach) x.reach += .15; if (x.pow) x.pow *= 1.15; if (x.flow) x.flow += 2; if (x.hs) x.hs += 2; });
    m.power.anim = 'overhead'; m.hook.armor = 1; m.roundhouse.anim = 'overhead'; m.roundhouse.limb = 'handR'; m.heavy2.anim = 'hook'; m.heavy2.limb = 'handL'; m.heavy3.anim = 'overhead';
  }
  if (arch === 'assassin') {
    each(x => { if (x.dmg) x.dmg = Math.round(x.dmg * .9); if (x.s > 4 && !x.beam) x.s -= 1; if (x.r > 8) x.r -= 2; });
    m.jab.anim = 'slash'; m.cross.anim = 'slash2'; m.light4.anim = 'slash2'; m.heavy2.anim = 'slash'; m.light4.blade = m.heavy2.blade = true; m.light4.limb = m.heavy2.limb = 'blade'; m.jab.blade = m.cross.blade = true; m.jab.limb = m.cross.limb = 'blade';
    m.hook.chain = { light: 'light4', heavy: 'power' };
  }
  if (arch === 'mystic') { m.blast.s = 13; m.roundhouse.anim = 'frontkick'; }
  if (arch === 'striker') { m.power.anim = 'frontkick'; m.power.limb = 'ftR'; }
  if (arch === 'dummy') each(x => { if (x.dmg) x.dmg = 0; });
  return m;
}

const PROJ = {
  striker:  [{ size: .26, speed: 15, dmg: 80, eff: 'stagger', h: 'mid', style: 'kani' }],
  mystic:   [{ size: .38, speed: 11, dmg: 100, eff: 'blow', h: 'mid', home: .9, style: 'kani' }],
  blade:    [{ size: .3, speed: 18, dmg: 85, eff: 'stagger', h: 'mid', style: 'blade' }],
  assassin: [-.12, 0, .12].map(spread => ({ size: .13, speed: 21, dmg: 32, eff: 'none', h: 'high', spread, style: 'knife' })),
  brute:    [{ size: .5, speed: 10, dmg: 110, eff: 'trip', h: 'low', ground: true, style: 'shock' }],
  dummy:    [{ size: .2, speed: 10, dmg: 0, eff: 'none', h: 'mid' }]
};

const HURT = new Set(['hit', 'launched', 'down', 'thrown', 'block']);
const TAG_CD = 150;   // frames between tags for a side (2.5 s)
const VFIRE = new Set(['vflame', 'comet', 'phantom', 'emberDark', 'melt']);   // Vasta's violet flames
const BLANK = () => ({ fwd: 0, back: 0, up: 0, down: 0, side: 0, light: 0, heavy: 0, special: 0, throw: 0, ult: 0, charge: 0, guard: 0, tag: 0 });
export const blankInput = BLANK;
const DEBUFF_KEYS = ['fear', 'gaze', 'corruption', 'pressure', 'slow', 'poison', 'confuse', 'mark', 'link', 'suppress', 'petrify', 'gravity'];
const newDb = () => ({ fear: 0, gaze: 0, corruption: 0, pressure: 0, slow: 0, slowStr: .55, poison: 0, confuse: 0, mark: 0, link: 0, suppress: 0, petrify: 0, gravity: 0, poisonStr: 1 });

let UID = 1;

// ---------------------------------------------------------------------------
export class Fighter {
  constructor(id, side, slot, stats) {
    const L = lookFor(id); this.sex = L.sex;
    this.id = id; this.side = side; this.slot = slot; this.look = L;
    this.arch = L.arch; this.H = L.h / 100; this.aura = L.aura;
    this.name = stats.name || id.toUpperCase();
    const hpBase = stats.hp || 115;
    this.maxHp = Math.round(1000 * (0.86 + Math.max(0, Math.min(1, (hpBase - 95) / 75)) * .3) * (stats.hpMul || 1));
    this.hp = this.maxHp; this.redHp = this.hp;
    this.spd = Math.max(.78, Math.min(1.18, (stats.speed || 4) / 4.1));
    this.powr = Math.max(.88, Math.min(1.2, .72 + (stats.power || 1.05) * .32)) * (stats.dmgMul || 1);
    this.god = !!L.god;
    this.maxKi = this.god ? 140 : 100;        // KANI meter (Akila: 140 max / 70 start per original prototype)
    this.kit = KITS[id] || null;
    this.kekku = new Set(this.kit?.kekku || []);
    this.moves = archMoves(this.arch === 'dummy' && stats.fights || this.arch);
    Object.assign(this.moves, clone(UNIVERSAL_MOVES));        // v1.02 shared movement/energy moves (kits may override)
    if (this.kit) Object.assign(this.moves, clone(this.kit.moves));
    // v1.22 (Amber): retractable blades - the plain jab is a real punch (blades stay in); fwd+J, specials and supers draw them
    if (this.kit && this.kit.retractable && this.moves.jab) { const j = this.moves.jab, b0 = BASE_MOVES.jab; j.anim = b0.anim; j.blade = false; j.limb = b0.limb; }
    this.prof = profileFor(id, this.arch);                      // movement personality (engine3d/movement.js)
    this.radius = BODY_R * Math.max(.85, Math.min(1.35, this.H / 1.78 * (L.build === 'huge' ? 1.18 : L.build === 'heavy' ? 1.25 : 1)));
    this.reachScale = Math.max(.82, this.H / 1.78);
    this.refuseUsed = false; this.startKi = stats.startKi || 0;   // v1.54 a secret boss walks in charged up
    this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.x = x; this.y = 0; this.z = z; this.vx = 0; this.vy = 0; this.vz = 0; this.yaw = yaw;
    this.state = 'stand'; this.ro = null; this.t = 0; this.move = null; this.mf = 0; this.hitDone = false; this.crouch = false; this.guarding = false;
    this.hitstun = 0; this.juggles = 0; this.bounce = false; this.inv = 0; this.armorHits = 0;
    this.ki = Math.max(this.god ? 70 : 10, this.startKi || 0); this.earned = 0; this.combo = 0; this.comboDmg = 0; this.comboShow = 0;
    this.prev = BLANK(); this.buf = {}; this.fwdTap = -99; this.backTap = -99; this.frame = 0; this.walk = 0; this.walkPhase = 0; this.sideDir = 0;
    this.chaseWin = 0; this.hover = 0; this.tagCD = 0; this.dead = this.hp <= 0; this.charging = false; this.flash = 0;
    this.rushT = 0; this.rushScript = null; this.throwT = 0; this.breakWin = 0; this.lastHitBy = null; this.neutralT = 0;
    this.fs = null; this.hist = []; this.backHeld = 0; this.backRelease = -99; this.lastDir = 5;
    this.db = newDb(); this.buffs = []; this.cd = {};
    // v1.28 Aaron: once a transformation is unlocked, Versus lets you start the match in it (Budokai / Tenkaichi style).
    // The first form is on from the bell for the whole round; further stages still have to be earned in the fight.
    if (this.startForm) { const st = this.kit?.transformStages, nx = (st && st[Math.min(st.length - 1, this.startStage || 0)]) || st?.[0] || this.kit?.transform;   // v1.28.3 story: startStage picks a later form (Dark Impulse)
      if (nx) this.buffs.push({ id: 'transform', t: 1e9, def: Object.assign({}, nx, { id: 'transform', form: nx.id, dur: 1e9 }), kekku: true }); }
    this.g = 0; this.gT = 0; this.element = 0; this.formula = 0; this.injury = 0; this.lastBreathUsed = false;
    this.clones = this.kit?.passive?.clones || 0; this.copy = null; this.mimicKey = ''; this.mimicOf = null; this.mimicUsed = false; this.lastAbility = null; this.abilityAt = 0; this.copyKey = ''; delete this.moves.mimicCopy; delete this.moves.copyMove;
    this.stillT = 0; this.sinceHit = 999; this.vet = 0; this.stealth = 0; this.useMul = 1; this.volley = null; this.counterFired = false;
    this.secondWindUsed = false; this.hitCount = 0; this.ui = null; this.status = '';
    this.glideT = 0; this.gliding = false; this.jumpKind = ''; this.rollDir = null; this.rollKind = ''; this.vanished = false; this.guardHeld = 0;
  }
  get airborne() { return this.y > .02; }
  hasBuff(id) { return this.buffs.some(b => b.id === id); }
  get transformT() { const b = this.buffs.find(b => b.id === 'transform'); return b ? b.t : 0; }
  // v0.97 staged transformations (Rai: Overflow Level 1 -> Level 2 / Dark Impulse). kit.transformStages lists them in
  // order; kit.transform is the single form for everyone else. tf = the form in effect (or the first one), tfNext = what
  // the transformation input does now (null when there's nowhere further to go).
  get tf() { const b = this.buffs.find(b => b.id === 'transform'); return b ? b.def : (this.kit?.transformStages?.[0] || this.kit?.transform || null); }
  get tfNext() {
    const k = this.kit; if (!k) return null; if (this.plotForm) return this.plotForm;   // Plot Armor goes straight to the top form
    const b = this.buffs.find(b => b.id === 'transform'), st = k.transformStages;
    if (!st) return b ? null : (k.transform || null);
    if (!b) return st[0];
    const i = st.findIndex(d => d.id === b.def.form); return i >= 0 ? st[i + 1] || null : null;
  }
}

// ---------------------------------------------------------------------------
export class Sim {
  constructor(cfg) {
    this.cfg = cfg;
    this.training = !!cfg.training;
    this.roundFrames = cfg.roundSeconds ? Math.round(cfg.roundSeconds * FPS) : Infinity;
    // v1.27.14 Aaron: the setting is the TOTAL rounds (best of 1 / 3 / 5): best of 3 = first to 2 round wins
    // v1.46 (Amber): a drawn round goes to nobody; still level after the last round = SUDDEN DEATH: both on a sliver of health, no clock
    this.totalRounds = cfg.bestOf3 === false ? 1 : [1, 3, 5].includes(cfg.rounds) ? cfg.rounds : 3; this.sudden = false; this.draw = false;
    this.winsNeeded = cfg.bestOf3 === false ? 1 : Math.ceil(([1, 3, 5].includes(cfg.rounds) ? cfg.rounds : 3) / 2);
    this.sides = [0, 1].map(s => ({
      team: (cfg.teams[s] || ['rai']).map((id, i) => { const F = new Fighter(id, s, i, Object.assign({}, cfg.stats?.(id) || {}, (cfg.mods && cfg.mods[s]) || {}));
        // v1.28 Aaron's unlocks: cfg.tfLocked = ids whose transformation isn't unlocked yet; cfg.startForm[side] = ids starting transformed
        F.tfLocked = !!(cfg.tfLocked && cfg.tfLocked.includes(id)); F.startForm = !F.tfLocked && !!(cfg.startForm && cfg.startForm[s] && cfg.startForm[s].includes(id));
        F.startStage = (cfg.startStage && cfg.startStage[id]) || 0;
        if (F.startForm) F.reset(0, 0, 0); return F; }),
      active: 0, wins: 0
    }));
    if (cfg.timing) for (const sd of this.sides) for (const f of sd.team) {
      const t = cfg.timing[f.id]; if (!t) continue;
      for (const [mv, fs] of Object.entries(t)) { const m = f.moves[mv]; if (m && Array.isArray(fs) && fs.length === 3) { [m.s, m.a, m.r] = fs.map(v => Math.max(1, Math.round(v))); } }
    }
    // v1.30 (Aaron + Amber: "if you get knocked out of the ring, you lose"): stages with a raised ring. mode 'lose' ends the round
    // (tournaments), 'return' lets the fighter climb back in (everything else). { shape, r: the stone's edge, drop, far, mode }
    this.ring = cfg.ring || null;
    this.round = 1; this.events = []; this.projectiles = []; this.beams = [null, null];
    this.zones = []; this.traps = []; this.walls = []; this.orbits = []; this.decoys = [];
    this.hitstop = 0; this.slowmo = 0; this.frame = 0; this.matchFrame = 0;
    this.startRound();
  }
  f(s) { const sd = this.sides[s]; return sd.team[sd.active]; }
  emit(e) { this.events.push(e); }
  startRound() {
    for (const sd of this.sides) { sd.active = 0; sd.team.forEach(f => { f.hp = f.maxHp; f.redHp = f.hp; f.dead = false; f.secondWindUsed = false; f.plotRolled = false; f.plotForm = null; }); }
    this.f(0).reset(-2.2, 0, Math.PI / 2); this.f(1).reset(2.2, 0, -Math.PI / 2);
    for (const sd of this.sides) sd.team.forEach((f, i) => { if (i !== sd.active) { f.reset(0, 0, 0); f.state = 'out'; } });
    this.f(0).state = this.f(1).state = 'intro';
    this.projectiles = []; this.beams = [null, null]; this.zones = []; this.traps = []; this.walls = []; this.orbits = []; this.decoys = [];
    this.draw = false;
    if (this.sudden) { const all = this.sides.flatMap(sd => sd.team), hp = Math.max(1, Math.round(Math.min(...all.map(f => f.maxHp)) * .08)); for (const f of all) { f.hp = f.redHp = Math.min(f.maxHp, hp); f.secondWindUsed = true; } }
    this.timer = this.sudden ? Infinity : this.roundFrames; this.phase = 'intro'; this.phaseT = 0; this.hitstop = 0; this.slowmo = 0; this.winner = -1; this.superFreeze = 0;
    this.emit({ t: 'round', n: this.round });
  }
  // ================================================================ main step
  step(inputs) {
    this.frame++;
    this.phaseT++;
    const a = this.f(0), b = this.f(1);
    if (this.phase === 'intro') {
      // the VS screen already counted 3-2-1, so round 1 goes straight from the cut to ROUND 1 -> FIGHT! (input and
      // the round timer start on that same FIGHT! frame); later rounds keep the full intro
      // v1.03: round 1 after the VS screen 105 frames (hero shots, then under a second into fight framing); later rounds
      // and rematch rounds are a quick stinger (90); a fight not started from the VS screen keeps the longer intro
      // v1.06: round 1 is 225 frames (3.75 s) so each lead's hero shot holds long enough to read their entry line;
      // any attack button skips straight to the settle shot (skipIntro), so it never feels slower than before
      const introLen = this.introLen = this.training ? 30 : this.round === 1 && this.cfg.quickIntro ? 225 : this.round > 1 ? 90 : 170;
      if (this.phaseT === introLen - (introLen === 225 ? 46 : 70) && !this.training) this.emit({ t: 'announce', text: this.sudden ? 'SUDDEN DEATH' : this.round === this.totalRounds && this.totalRounds > 1 ? 'FINAL ROUND' : `ROUND ${this.round}`, sfx: 'round', big: this.sudden });
      if (this.phaseT >= introLen) { this.phase = 'fight'; this.phaseT = 0; a.state = b.state = 'stand'; if (this.training) this.trainingRefill(); this.emit({ t: 'announce', text: 'FIGHT!', sfx: 'fight', big: true }); }
      a.yaw = Math.atan2(b.x - a.x, b.z - a.z); b.yaw = Math.atan2(a.x - b.x, a.z - b.z);
      return;
    }
    if (this.hitstop > 0) { this.hitstop--; this.bufferOnly(inputs); return; }
    if (this.slowmo > 0) { this.slowmo--; if (this.slowmo % 3 !== 0) { this.updateCosmetic(); this.bufferOnly(inputs); this.phaseLogic(); return; } }

    if (this.phase === 'fight') {
      this.matchFrame++;
      if (Number.isFinite(this.timer) && !this.training) { this.timer--; if (this.timer <= 0) return this.timeUp(); }
    }
    const fighting = this.phase === 'fight';
    const superFreeze = this.superFreeze > 0;
    if (superFreeze) this.superFreeze--;
    for (let s = 0; s < 2; s++) { const f = this.f(s); f.M = this.mods(f); }
    for (let s = 0; s < 2; s++) {
      const f = this.f(s), o = this.f(1 - s);
      let inp = fighting ? (inputs[s] || BLANK()) : BLANK();
      if (superFreeze && this.superOwner !== s) {
        this.bufferOnly(inputs, s);
        // v1.28 (Amber: nobody hangs frozen in mid-air - "this isn't JoJo"): during a transformation / super pause the other
        // fighter can't act, but if they're airborne they keep falling and land; their inputs stay buffered for after
        if (f.y > .001 || f.vy > 0) this.updateFighter(f, o, BLANK());
        continue;
      }
      if (f.db.confuse > 0) { inp = Object.assign({}, inp, { fwd: inp.back, back: inp.fwd }); }
      if (f.db.gravity > 0) { inp = Object.assign({}, inp, { up: 0, side: 0 }); f.buf.up = f.buf.side = f.buf.dash = f.buf.backdash = 0; f.fwdTap = f.backTap = -99; if (f.y > .02) f.vy = Math.min(f.vy, -9); }   // v1.54.3 held down
      this.updateStatus(f, o);
      this.updateFighter(f, o, inp);
    }
    if (!superFreeze) { this.updateProjectiles(); this.updateWorld(); }
    this.updateBeams();
    this.separate(a, b);
    this.updateCosmetic();
    this.phaseLogic();
  }
  bufferOnly(inputs, only) {
    if (this.phase !== 'fight') return;
    for (let s = 0; s < 2; s++) {
      if (only !== undefined && s !== only) continue;
      const f = this.f(s), inp = inputs[s] || BLANK();
      if (inp.tag && !f.prev.tag) f.tagDir = inp.tag;
      for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'tag', 'up']) if (inp[k] && !f.prev[k]) { f.buf[k] = 10; if (k === 'special' || k === 'ult' || k === 'light' || k === 'heavy') f.bufDir = this.dirSnapshot(f, inp); }
      this.recordDir(f, inp);
      f.prev = Object.assign({}, inp);
    }
  }
  phaseLogic() {
    if (this.phase === 'fight') {
      if (!this.training) for (let s = 0; s < 2; s++) { const f = this.f(s); if (f.hp <= 0 && !f.dead) this.onKO(f, s); }
    }
    if (this.phase === 'teamswap') this.handleTeamSwap();
    if (this.phase === 'roundko') this.handleRoundKO();
    if (this.training) this.trainingRefill();
  }
  updateCosmetic() {
    for (const sd of this.sides) for (const f of sd.team) {
      if (f.redHp > f.hp) f.redHp = Math.max(f.hp, f.redHp - f.maxHp * .004);
      if (f.comboShow > 0) f.comboShow--;
      if (f.flash > 0) f.flash--;
    }
  }

  // ================================================================ modifiers (buffs, passives, debuffs)
  mods(f) {
    const M = { spd: 1, powr: 1, defense: 1, kaniDmg: 1, bladeDmg: 1, startup: 0, recovery: 1, reachMul: 1, counterMul: 1, regenMul: 1, armor: 0, noGuard: false,
      slowMul: 1, tkBoost: 1, gazeMul: 1, meteorBonus: 0, auraMul: 1, grabMul: 1, elementBoost: 1, gaugeMul: 1, jump: 1, qahrMul: 1, reflect: 0, enemyDmg: 1, kaniRegen: 0,
      scale: 1, deflect: false, windSlashes: false, allFormulas: false, trapBoost: 1, atkSpd: 1 };
    const suppressed = f.db.suppress > 0;
    for (const b of f.buffs) {
      if (suppressed && b.kekku) continue;            // Cancel suppresses Kekku-based states (Overflow included)
      const d = b.def;
      for (const k of ['spd', 'powr', 'defense', 'kaniDmg', 'bladeDmg', 'recovery', 'reachMul', 'counterMul', 'regenMul', 'slowMul', 'tkBoost', 'gazeMul', 'auraMul', 'grabMul', 'elementBoost', 'gaugeMul', 'jump', 'qahrMul', 'enemyDmg', 'scale', 'trapBoost']) if (d[k] !== undefined) M[k] *= d[k];
      // v1.18 (Aaron: every transformation amplifies strength, speed and durability, and makes the fighter harder to kill):
      // whatever a form lists, it gets at least +15% power, +10% speed (moves AND attacks come out faster) and takes at
      // most 80% damage; forms that already list more keep their own numbers
      if (b.id === 'transform') {
        M.powr *= Math.max(1, 1.15 / (d.powr || 1)); M.spd *= Math.max(1, 1.1 / (d.spd || 1));
        M.defense *= Math.min(1, .8 / (d.defense || 1)); M.atkSpd *= Math.max(1.1, d.spd || 1);
      }
      if (d.startup) M.startup += d.startup;
      if (d.armor) M.armor = Math.max(M.armor, d.armor);
      if (d.noGuard) M.noGuard = true;
      if (d.reflect) M.reflect = Math.max(M.reflect, d.reflect);
      if (d.meteorBonus) M.meteorBonus += d.meteorBonus;
      if (d.kaniRegen) M.kaniRegen += d.kaniRegen;
      if (d.deflect) M.deflect = true;
      if (d.windSlashes) M.windSlashes = true;
      if (d.allFormulas) M.allFormulas = true;
    }
    const P = f.kit?.passive || {};
    const pOn = !(suppressed && f.kit?.kekkuPassive);
    if (P.recovery) M.recovery *= P.recovery;
    if (P.spd) M.spd *= P.spd;
    if (P.lowHp && f.hp / f.maxHp < P.lowHp.below) { M.spd *= P.lowHp.spd; M.startup += P.lowHp.startup || 0; }
    if (P.veteran) { M.powr *= 1 + f.vet; M.defense *= 1 - f.vet * .75; M.counterMul *= 1 + f.vet * 2; }
    if (P.ironhide && pOn) { const k = 1 - f.hp / f.maxHp; M.defense *= P.ironhide.base + (P.ironhide.low - P.ironhide.base) * k; }
    if (P.stationaryDR && pOn) M.defense *= 1 - P.stationaryDR.max * Math.min(1, f.stillT / P.stationaryDR.frames);
    if (P.counterData && pOn) M.defense *= 1 - .2 * f.g / 100;
    if (P.numb && f.injury >= 100) { M.powr *= 1.15; M.spd *= .9; }
    // debuffs
    const db = f.db;
    let sp = 1 - .3 * db.fear / 100;
    sp *= 1 - .35 * db.gaze / 100;
    if (db.corruption >= 100) sp *= .85;
    sp *= 1 - .35 * db.pressure / 100;
    if (db.slow > 0) sp *= db.slowStr;
    M.spd *= Math.max(.25, sp); if (db.gravity > 0) { M.spd = Math.min(M.spd, .25); M.atkSpd *= .6; }
    if (db.pressure > 0) M.jump *= 1 - .3 * db.pressure / 100;
    if (db.fear >= 100) M.powr *= .9;
    return M;
  }
  // per-frame statuses: debuff decay, poison, petrify, passives, gauges, buffs
  // v1.27.16 Aaron: Rai is the main character - plot armor. On the brink of death (15% health or less), half the time he
  // goes straight to OVERFLOW LEVEL 2 (Dark Impulse), skipping Level 1. One roll per round; every mode except Story.
  plotArmor(f) {
    if (f.id !== 'rai' || this.cfg.story || f.tfLocked || f.plotRolled || f.hp <= 0 || f.hp > f.maxHp * .15 || this.phase !== 'fight' || /thrown|out|ko/.test(f.state)) return;
    f.plotRolled = true; if (Math.random() >= .5) return;
    const st = f.kit?.transformStages, top = st && st[st.length - 1]; if (!top) return;
    const b = f.buffs.find(x => x.id === 'transform'); if (b && b.def.form === top.id) return;   // already there
    // v1.58 Aaron: when it kicks in he is fully restored: health, KANI and Kekku (no seal, no cooldown, nothing left on him)
    f.hp = f.redHp = f.maxHp; f.ki = f.maxKi; f.earned = Math.max(f.earned || 0, 100); f.db = newDb(); f.cd = {}; f.g = 100; this.emit({ t: 'heal', s: f.side, x: f.x, y: f.y + f.H * .5, z: f.z });
    // the change itself is a normal transformation (it used to swap the body first and play the scene after)
    const mv = f.kit.supers && f.kit.supers.transform; f.plotForm = top; f.y = Math.max(0, f.y); f.hitstun = 0; f.rushScript = null; f.state = 'stand'; if (mv) this.startMove(f, mv); f.ki = f.maxKi;
    if (f.state !== 'attack') { f.plotForm = null; if (b) f.buffs = f.buffs.filter(x => x !== b); this.addBuff(f, Object.assign({}, top, { id: 'transform', form: top.id }), true); this.emit({ t: 'transform', s: f.side, id: top.id, label: top.label, overflow: top.overflow || null }); }
    this.emit({ t: 'announce', text: 'PLOT ARMOR', big: true });
  }
  updateStatus(f, o) {
    if (f.state === 'attack' && f.move === 'mimicCopy' && f.fs && f.mf >= f.fs[0] - 1) f.mimicUsed = true; else if (f.mimicUsed && !(f.state === 'attack' && (f.move === 'mimicCopy' || f.move === 'mimicStrike')) && !/throw/.test(f.state)) { f.mimicUsed = false; delete f.moves.mimicCopy; delete f.moves.mimicStrike; f.mimicKey = ''; }   // used once, however the move ended
    this.plotArmor(f);
    const db = f.db, P = f.kit?.passive || {};
    db.fear = Math.max(0, db.fear - .12); db.gaze = Math.max(0, db.gaze - .2); db.corruption = Math.max(0, db.corruption - .08); db.pressure = Math.max(0, db.pressure - .15);
    for (const k of ['slow', 'poison', 'confuse', 'mark', 'link', 'suppress', 'petrify', 'gravity']) if (db[k] > 0) db[k]--;
    if (db.poison > 0 && f.hp > 1 && !this.barrierUp(f)) f.hp = Math.max(1, f.hp - f.maxHp * .0006 * (db.poisonStr || 1));
    if (db.gaze >= 99.5 && db.petrify <= 0 && f.state !== 'ko') {
      // (v1.29.0: the meter tops out at 100 and loses .2 just above, so waiting for a full 100 meant nobody ever turned to glass)
      db.gaze = 0; db.petrify = 70; f.state = 'hit'; f.hitstun = 70; f.t = 0; f.move = null; f.vx = f.vz = 0;
      this.emit({ t: 'petrify', s: f.side, x: f.x, y: f.y + f.H * .5, z: f.z });
    }
    f.sinceHit++;
    // buffs tick (paused Kekku buffs still tick down)
    for (const b of f.buffs) b.t--;
    const ended = f.buffs.filter(b => b.t <= 0); f.buffs = f.buffs.filter(b => b.t > 0);
    for (const b of ended) { this.emit({ t: 'buffEnd', s: f.side, id: b.id }); if (b.id === 'lastBreath' && f.kit?.passive?.numb) f.injury = 100; }
    const pOn = !(db.suppress > 0 && f.kit?.kekkuPassive);
    // passives
    if (P.regen && f.sinceHit > P.regen.delay && f.hp > 0 && f.hp < f.maxHp && pOn) {
      let r = P.regen.perSec * (f.M?.regenMul || 1) * (P.regen.lowBoost ? 1 + (P.regen.lowBoost - 1) * (1 - f.hp / f.maxHp) : 1);
      f.hp = Math.min(f.maxHp, f.hp + f.maxHp * r / FPS);
    }
    if (f.M?.regenMul > 1 && !P.regen && f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .002 * (f.M.regenMul - 1) / FPS * 60 / 60);
    if (P.aura && pOn && o.state !== 'out' && o.state !== 'ko') {
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (d < P.aura.radius) o.db[P.aura.debuff] = Math.min(100, o.db[P.aura.debuff] + P.aura.perFrame * (f.M?.auraMul || 1) * (f.transformT ? (f.tf.auraMul || 1) : 1));
    }
    if (P.veteran) f.vet = Math.min(P.veteran.max, Math.floor(this.matchFrame / P.veteran.every) * P.veteran.step);
    if (P.numb && !f.lastBreathUsed && f.hp > 0 && f.hp / f.maxHp < .15) { f.lastBreathUsed = true; this.addBuff(f, { id: 'lastBreath', label: 'LAST BREATH', dur: 360, armor: 99, spd: 1.15, startup: -1 }, false); this.emit({ t: 'announce', text: 'LAST BREATH' }); }
    if (P.stationaryDR) { if (Math.hypot(f.vx, f.vz) < .3 && f.state === 'stand' && !f.walk) f.stillT++; else f.stillT = Math.max(0, f.stillT - 3); }
    if (f.M?.kaniRegen) f.ki = Math.min(f.maxKi, f.ki + f.M.kaniRegen);
    // gauge decay
    const gk = f.kit?.gauge;
    if (gk?.decay && f.frame - f.gT > (gk.decayAfter || 180)) f.g = Math.max(0, f.g - gk.decay);
    f.ui = this.gaugeUI(f, o);
    f.status = DEBUFF_KEYS.filter(k => (k === 'fear' || k === 'gaze' || k === 'corruption' || k === 'pressure') ? db[k] >= 25 : db[k] > 0).join(',');
  }
  gaugeUI(f, o) {
    const gk = f.kit?.gauge; if (!gk) return null;
    const val = v => clamp(v, 0, 1);
    switch (gk.kind) {
      case 'mimic': return { label: gk.label, value: f.moves.mimicCopy ? 1 : 0, text: f.moves.mimicCopy ? f.moves.mimicCopy.label.replace('Mimicry: ', '') : 'EMPTY', color: '#ff3a4a' };
      case 'facsimile': { const b = f.buffs.find(x => x.id === 'facsimile'), cd = f.cd.facsimile || 0;
        return b ? { label: gk.label, value: b.t / (b.def.dur || 600), text: f.facsimileOf ? `AS ${f.facsimileOf}` : 'ACTIVE', color: '#d69c45' }
                 : { label: gk.label, value: cd ? 1 - cd / 900 : 1, text: cd ? 'COOLDOWN' : 'READY', color: cd ? '#6b5a3a' : '#d69c45' }; }
      case 'copy': return { label: gk.label, value: f.copy ? 1 : 0, text: f.copy ? f.copy.label : 'WATCHING…', color: '#d69c45' };
      case 'element': { const e = ELEMENTS[f.element]; return { label: 'NEXT ELEMENT', value: 1, text: e.label, color: e.color }; }
      case 'formula': { const e = FORMULAS[f.formula]; return { label: 'FORMULA', value: 1, text: f.M?.allFormulas ? 'ALL' : e.label, color: e.color }; }
      case 'instinct': return { label: gk.label, value: f.hp / f.maxHp < .3 ? 1 : 0, text: f.hp / f.maxHp < .3 ? 'ACTIVE' : '', color: '#9a5aff' };
      case 'gaze': case 'corruption': case 'fear': return { label: gk.label, value: val(o.db[gk.kind] / 100), text: o.db[gk.kind] >= 100 ? 'MAX' : '', color: gk.kind === 'gaze' ? '#c8f0ff' : gk.kind === 'fear' ? '#ff2a2a' : '#7a2aff' };
      case 'domain': case 'presence': return { label: gk.label, value: val(o.db.pressure / 100), text: '', color: '#d0a050' };
      case 'clones': return { label: gk.label, value: val(f.clones / 30), text: `${f.clones}`, color: gk.color };
      case 'injury': return { label: gk.label, value: val(f.injury / 100), text: f.hasBuff('lastBreath') ? 'LAST BREATH' : f.injury >= 100 ? 'FAILING' : '', color: gk.color };
      case 'mark': return { label: gk.label, value: o.db.mark > 0 ? o.db.mark / 300 : 0, text: o.db.mark > 0 ? 'TARGET' : '', color: '#ff4a3a' };
      case 'link': return { label: gk.label, value: o.db.link > 0 ? Math.min(1, o.db.link / 600) : 0, text: o.db.link > 0 ? 'LINKED' : '', color: '#ffd24a' };
      case 'boundary': return { label: gk.label, value: val(f.stillT / 90), text: '', color: gk.color };
      case 'ironhide': return { label: gk.label, value: val(1 - (f.M?.defense ?? 1)), text: `${Math.round((1 - (f.M?.defense ?? 1)) * 100)}%`, color: gk.color };
      case 'veteran': return { label: gk.label, value: val(f.vet / .2), text: `+${Math.round(f.vet * 100)}%`, color: '#c8d6ff' };
      case 'restoration': return { label: gk.label, value: f.refuseUsed ? 0 : 1, text: f.refuseUsed ? 'SPENT' : 'READY', color: gk.color };
      default: return { label: gk.label, value: val(f.g / 100), text: f.g >= 100 ? 'MAX' : '', color: gk.color || '#ffffff' };
    }
  }
  addGauge(f, n) {
    if (!f.kit?.gauge || n <= 0) return;
    const mul = f.transformT && f.tf?.gaugeMul ? f.tf.gaugeMul : 1;
    f.g = Math.min(100, f.g + n * mul); f.gT = f.frame;
  }
  addBuff(f, def, kekku) {
    f.buffs = f.buffs.filter(b => b.id !== def.id);
    f.buffs.push({ id: def.id, t: def.dur || 600, def, kekku: !!kekku });
    this.emit({ t: 'buff', s: f.side, id: def.id, label: def.label, visual: def.visual || null, transform: def.id === 'transform' });
  }
  applyDebuffs(att, def, apply, mul = 1) {
    if (!apply) return;
    const db = def.db;
    for (const [k, v] of Object.entries(apply)) {
      // Glass Stare turns men to glass; women are untouched (Aaron: "male targets caught by her gaze")
      if (k === 'gaze' && def.sex === 'f') { if (this.frame - (this.noGaze || -999) > 240) { this.noGaze = this.frame; this.emit({ t: 'announce', text: 'GLASS STARE ONLY WORKS ON MEN', quiet: true }); } continue; }
      if (k === 'gaze') db.gaze = Math.min(100, db.gaze + v * (att.M?.gazeMul || 1) * (att.transformT ? (att.tf?.gazeMul || 1) : 1) * mul);
      else if (k === 'fear' || k === 'corruption' || k === 'pressure') db[k] = Math.min(100, db[k] + v * mul);
      else if (k === 'slow') { db.slow = Math.max(db.slow, v); db.slowStr = Math.min(db.slowStr, clamp(.55 / (att.M?.slowMul || 1), .25, .8)); }
      else if (k === 'suppress') { if (def.kekku.size || def.kit?.kekkuPassive) { db.suppress = Math.max(db.suppress, v); this.emit({ t: 'suppress', s: def.side }); } else this.emit({ t: 'noKekku', s: def.side }); }
      else if (DEBUFF_KEYS.includes(k)) { db[k] = Math.max(db[k], v); if (k === 'poison') db.poisonStr = 1; }   // her needles and Neurotoxin are stronger than the mist
    }
  }

  // ================================================================ input helpers
  // v1.06: offline intro skip (round 1 hero shots only): jump to the wide settle shot before FIGHT!
  skipIntro() { if (this.phase === 'intro' && this.round === 1 && this.introLen > 200 && this.phaseT < this.introLen - 48) { this.phaseT = this.introLen - 48; return true; } return false; }
  dirCode(inp) { const v = inp.up ? 1 : inp.down ? -1 : 0, h = inp.fwd ? 1 : inp.back ? -1 : 0; return 5 + h + v * 3; }
  recordDir(f, inp) {
    const d = this.dirCode(inp);
    if (d !== f.lastDir) { f.hist.push([f.frame, d]); if (f.hist.length > 16) f.hist.shift(); f.lastDir = d; }
    if (inp.back) f.backHeld++; else { if (f.backHeld > 0) { if (f.backHeld >= 28) f.backRelease = f.frame; } f.backHeld = 0; }
  }
  motion(f) {
    const recent = f.hist.filter(([fr]) => f.frame - fr <= 18).map(([, d]) => d);
    const has = seq => { let i = 0; for (const d of recent) { if (d === seq[i]) i++; if (i === seq.length) return true; } return false; };
    if (has([6, 2, 3])) return 'dp';
    if (has([2, 3, 6])) return 'qcf';
    if (has([2, 1, 4])) return 'qcb';
    if (has([2, 8]) || has([2, 7]) || has([2, 9])) return 'du';
    if (f.frame - f.backRelease <= 12 && recent.includes(6)) return 'charge';
    return null;
  }
  dirSnapshot(f, inp) { return { fwd: inp.fwd, back: inp.back, up: inp.up, down: inp.down, guard: inp.guard, kslot: inp.kslot, motion: this.motion(f) }; }

  // Resolve a special press into a move name
  specialFor(f, inp) {
    const d = f.bufDir || inp;
    if (!f.kit) return d.fwd ? 'rush' : (d.back || d.down) ? 'rising' : 'blast';
    let sp = f.kit.specials;
    const ov = f.transformT && f.db.suppress <= 0 ? f.tf?.specialsOverride : null;
    const pick = slot => (ov && ov[slot]) || sp[slot];
    let slot = d.kslot || null;
    if (!slot) {
      if (d.guard && sp.guard) slot = 'guard';
      else if (d.motion && sp[d.motion]) slot = d.motion;
      else if (d.up && sp.up) slot = 'up';
      else if (d.fwd) slot = 'fwd';
      else if (d.back) slot = 'back';
      else if (d.down) slot = 'down';
      else slot = 'neutral';
    }
    const fallback = { qcf: 'fwd', qcb: 'back', dp: 'down', du: 'up', charge: 'back', up: 'neutral', guard: 'neutral', fwd: 'neutral', back: 'neutral', down: 'neutral' };
    let name = pick(slot), guard = 0;
    while (!name && slot && guard++ < 4) { slot = fallback[slot]; name = slot && pick(slot); }
    name = name || pick('neutral') || 'blast';
    // Rai: Mimicry slot uses the copied move once it holds one
    if (f.moves[name]?.install === 'mimicry' && f.moves.mimicCopy) return 'mimicCopy';
    // Rikku: in Facsimile her ability slot fires the enemy ability she took on with the form
    if (f.moves[name]?.install === 'facsimileArt' && f.moves.facsimileCopy && f.buffs.some(b => b.id === 'facsimile')) return 'facsimileCopy';
    return name;
  }
  superFor(f, inp) {
    const d = f.bufDir || inp;
    if (!f.kit) return 'ultimate';
    const su = f.kit.supers;
    const want = d.kslot ? su[d.kslot] : d.back ? su.ult : d.fwd ? su.l2 : d.down ? (su.transform || su.l1) : d.up ? (su.l3 || su.l1) : su.l1;
    return want || su.l1 || 'ultimate';
  }
  normalFor(f, btn, inp) {
    const d = f.bufDir || inp, n = f.kit?.normals;
    if (btn === 'light' && d.motion === 'qcf' && !(n && n.qcfLight)) return 'blast';   // v1.18 the fireball beats a kit's →+J (it's a motion, not just →)
    if (n) {
      if (btn === 'light') { if (d.motion === 'dp' && n.dpLight) return n.dpLight; if (d.fwd && !d.down && n.fwdLight) return n.fwdLight; if (d.back && !d.down && n.backLight) return n.backLight; }
      if (btn === 'heavy') { if (d.motion === 'qcf' && n.qcfHeavy) return n.qcfHeavy; if (d.fwd && !d.down && n.fwdHeavy) return n.fwdHeavy; }
    }
    // v1.18 universal command normals (when the kit has no command normal of its own on that input):
    //   down-forward motion + J = KANI Blast (the fireball; same move as Charge + K)  ·  forward + J = right hook (the cross)  ·  back + J = headbutt
    if (btn === 'light') return d.motion === 'qcf' ? 'blast' : d.down ? 'lowjab' : d.fwd ? 'cross' : d.back ? 'headbutt' : 'jab';
    return d.down ? 'sweep' : d.back ? 'launcher' : d.fwd ? 'power' : 'roundhouse';
  }

  // ================================================================ fighter update
  updateFighter(f, o, inp) {
    f.frame++; f.t++;
    const pressed = {};
    // v1.17 (tag test): a tag refused while hit or blocking is refused for good - it used to stay in the 10-frame buffer and
    // go through the moment block-stun ended, right after the screen had said CAN'T TAG. A press during cooldown in any
    // other state (the drop-in itself, an attack) now says how long is left instead of doing nothing silently.
    // v1.18: record this frame's direction BEFORE reading button presses, so a motion finished on the same frame as the
    // button (↓ ↘ then → + J together - how everyone actually does a fireball) counts; it used to miss the last direction
    this.recordDir(f, inp);
    let tagRefused = false;
    if (inp.tag && !f.prev.tag) { f.tagDir = inp.tag; if (this.sides[f.side].team.length > 1 && f.state !== 'stand' && f.state !== 'idle') { const why = f.state === 'hit' || f.state === 'launched' || f.state === 'thrown' || f.state === 'down' ? 'CAN\'T TAG WHILE HIT' : f.state === 'block' ? 'CAN\'T TAG WHILE BLOCKING' : f.tagCD > 0 && this.nextTeammate(f.side) >= 0 ? `TAG READY IN ${(f.tagCD / 60).toFixed(1)}s` : null; if (why) { this.emit({ t: 'tagDenied', s: f.side, why }); tagRefused = true; } } }
    for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'tag', 'up']) { pressed[k] = inp[k] && !f.prev[k]; if (k === 'tag' && tagRefused) { pressed.tag = false; f.buf.tag = 0; continue; } if (pressed[k]) { f.buf[k] = 10; if (k !== 'up' && k !== 'tag') f.bufDir = this.dirSnapshot(f, inp); } }
    if (inp.fwd && !f.prev.fwd) { if (f.frame - f.fwdTap < 13) f.buf.dash = 6; f.fwdTap = f.frame; }
    if (inp.back && !f.prev.back) { if (f.frame - f.backTap < 13) f.buf.backdash = 6; f.backTap = f.frame; }
    if (inp.side && !f.prev.side) f.buf.side = 6;
    for (const k in f.buf) if (f.buf[k] > 0) f.buf[k]--;
    const was = f.prev;
    f.prev = Object.assign({}, inp);
    f.guardHeld = inp.guard ? f.guardHeld + 1 : 0;
    const anyPress = pressed.light || pressed.heavy || pressed.special || pressed.throw;
    if (f.inv > 0) f.inv--;
    if (f.tagCD > 0) f.tagCD--;
    if (f.chaseWin > 0) f.chaseWin--;
    if (f.stealth > 0) f.stealth--;
    for (const k in f.cd) if (f.cd[k] > 0) f.cd[k]--;
    const M = f.M || this.mods(f);

    const dx = o.x - f.x, dz = o.z - f.z, dist = Math.hypot(dx, dz) || .001;
    const ux = dx / dist, uz = dz / dist;
    const faceOpp = () => { f.yaw = Math.atan2(dx, dz); };
    const fwdX = Math.sin(f.yaw), fwdZ = Math.cos(f.yaw);
    const use = k => { if (f.buf[k] > 0) { f.buf[k] = 0; return true; } return false; };

    if (f.ro) { this.updateRingOut(f, o); return; }
    if (f.state === 'ko' || f.state === 'out' || f.state === 'victory' || f.state === 'intro') { this.physics(f, true); return; }

    // ---- hurt states
    if (f.state === 'hit' || f.state === 'block') {
      if (inp.guard && pressed.special && f.ki >= 33 && f.t > 2 && o.state !== 'throwing' && o.state !== 'rushing' && f.db.petrify <= 0 && !(f.db.gravity > 0)) { this.vanish(f, o); return; }
      f.hitstun--; this.physics(f, false, 14);
      if (f.hitstun <= 0) { f.state = 'stand'; f.t = 0; }
      return;
    }
    if (f.state === 'launched') {
      if (f.y <= 0 && f.vy <= 0 && f.t > 2) {
        if (f.bounce) { f.bounce = false; f.vy = 6.5; f.y = .01; this.emit({ t: 'bounce', x: f.x, z: f.z }); }
        else { f.state = 'down'; f.t = 0; f.y = 0; f.vx *= .3; f.vz *= .3; this.emit({ t: 'land', x: f.x, z: f.z, heavy: true }); }
      }
      this.physics(f, false, 0, 1 + f.juggles * .1);
      return;
    }
    if (f.state === 'down') {
      this.physics(f, false, 10);
      if ((f.t > 14 && (anyPress || inp.up)) || f.t > 58) { f.state = 'getup'; f.t = 0; f.inv = 22; f.juggles = 0; }
      return;
    }
    if (f.state === 'getup') { if (f.t >= 20) { f.state = 'stand'; f.t = 0; } this.physics(f, false, 10); return; }
    if (f.state === 'thrown') {
      if (f.breakWin > 0) { f.breakWin--; if (pressed.throw) { this.throwBreak(o, f); return; } }
      return;
    }
    if (f.state === 'throwing') { this.updateThrow(f, o); return; }
    if (f.state === 'rushing') { this.updateRush(f, o); return; }
    if (f.state === 'vanishRec') { if (f.t >= 10) { f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; } faceOpp(); return; }

    // ---- attack in progress
    if (f.state === 'attack') return this.updateAttack(f, o, inp, M, { dx, dz, dist, ux, uz, fwdX, fwdZ, faceOpp });

    // ---- air
    if (f.state === 'air' || f.state === 'jumpsquat') {
      if (f.state === 'jumpsquat') {
        // ↑ + L pressed together = up-slot special (e.g. Semuda's Black Dust, Roger's Savage Leap)
        if (f.buf.special > 0 && f.kit?.specials.up) { f.buf.special = 0; f.bufDir = Object.assign({}, f.bufDir || {}, { up: 1, kslot: 'up' }); return this.trySpecial(f, inp); }
        if (f.buf.ult > 0 && f.kit?.supers.l3) { f.buf.ult = 0; f.bufDir = { kslot: 'l3' }; return this.trySuper(f, inp); }
        if (inp.back) f.jumpBack = true; if (inp.fwd) f.jumpFwd = true;
        if (f.t >= 4) {
          f.state = 'air'; f.t = 0; f.y = .02; f.glideT = 0; f.gliding = false;
          if (f.jumpBack && !f.jumpFwd) {   // back jump: a committed evasive flip away from the opponent
            const B = MOVE_FD.backjump; f.vy = B.vy * M.jump; f.vx = -ux * B.back; f.vz = -uz * B.back; f.inv = Math.max(f.inv, B.inv); f.jumpKind = 'back';
          } else { f.vy = 8.4 * M.jump; const h = f.jumpFwd ? 2.8 : 0; f.vx = fwdX * h; f.vz = fwdZ * h; f.jumpKind = f.jumpFwd ? 'fwd' : 'up'; }
          this.emit({ t: 'jump', s: f.side, kind: f.jumpKind });
        }
        return;
      }
      // v1.17 (tag test): the tag-in drop is an entrance, not a jump - no air attack, Kani blast or glide out of it. The test
      // showed the incoming fighter could swing on the first frames of the drop while still covered by the tag-in
      // invulnerability (a free attack). A press late in the drop stays buffered and comes out on landing as normal.
      if (f.jumpKind === 'tagin') { this.physics(f, false, 0, 1); if (f.y <= 0 && f.vy <= 0) { f.landLag = 4; f.jumpKind = ''; f.state = 'land'; f.t = 0; this.emit({ t: 'land', x: f.x, z: f.z }); } return; }
      if (use('light')) { f.gliding = false; return this.startMove(f, 'airL'); }
      if (use('heavy')) { f.gliding = false; return this.startMove(f, 'airH'); }
      if (use('special') && f.ki >= 25) { f.gliding = false; return this.startMove(f, 'blast'); }
      // glide: press up again in the air and hold; drift relative to the opponent, slow controlled fall
      const GL = MOVE_FD.glide;
      if (!f.gliding && pressed.up && f.vy < 2 && f.glideT < GL.max) { f.gliding = true; this.emit({ t: 'glide', s: f.side }); }
      if (f.gliding && (!inp.up || f.glideT >= GL.max)) f.gliding = false;
      if (f.gliding) {
        f.glideT++; faceOpp();
        const h = inp.fwd ? 1 : inp.back ? -1 : 0, sd = inp.side || 0, sp = GL.speed * (f.prof?.glide || 1);
        const tx = (ux * h + uz * sd) * sp, tz = (uz * h - ux * sd) * sp;
        f.vx += (tx - f.vx) * .12; f.vz += (tz - f.vz) * .12;
        this.physics(f, false, 0, .12); if (f.vy < -GL.fall) f.vy = -GL.fall;
      } else {
        this.physics(f, false, 0, f.hover > 0 ? .25 : 1);
      }
      if (f.hover > 0) f.hover--;
      if (f.y <= 0 && f.vy <= 0) { f.landLag = f.gliding || f.glideT > 20 ? GL.land : 4; f.gliding = false; f.glideT = 0; f.jumpKind = ''; f.state = 'land'; f.t = 0; this.emit({ t: 'land', x: f.x, z: f.z }); }
      return;
    }
    if (f.state === 'land') { if (f.t >= (f.landLag || 4)) { f.state = 'stand'; f.t = 0; f.landLag = 0; } this.physics(f, false, 20); return; }
    // dodge roll: committed, invulnerable early, punishable recovery; direction fixed relative to the opponent at the start
    if (f.state === 'roll') {
      const R = MOVE_FD.roll, k = f.t / R.dur;
      const sp = R.speed * (f.prof?.roll || 1) * Math.max(0, 1 - k * k * 1.1);
      f.vx = f.rollDir.x * sp; f.vz = f.rollDir.z * sp; faceOpp();
      if (f.t >= R.inv[0] && f.t <= R.inv[1]) { f.inv = Math.max(f.inv, 1); if (f.t === R.inv[0]) this.evaded(f); }
      f.x += f.vx * DT; f.z += f.vz * DT; this.clampArena(f);
      if (f.t >= R.dur) { f.state = 'stand'; f.t = 0; f.vx = f.vz = 0; f.rollDir = null; }
      return;
    }
    // teleport behind the opponent: vanish, reappear at their back, short recovery
    if (f.state === 'teleport') {
      const T = MOVE_FD.teleport;
      if (f.t <= T.out) f.inv = Math.max(f.inv, 1);
      if (f.t === T.out) {
        const from = { x: f.x, y: f.y, z: f.z }, bx = Math.sin(o.yaw), bz = Math.cos(o.yaw), d = o.radius + f.radius + .55;
        f.x = o.x - bx * d; f.z = o.z - bz * d; f.y = 0; f.vx = f.vy = f.vz = 0; this.clampArena(f); faceOpp(); f.vanished = false;
        f.inv = T.inv - T.out;
        this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura, teleport: true, fx: f.prof?.teleportFx });
      }
      if (f.t > T.out) faceOpp();
      if (f.t >= T.out + T.rec) { f.state = 'stand'; f.t = 0; }
      return;
    }
    if (f.state === 'dash' || f.state === 'backdash' || f.state === 'side') {
      const dur = f.state === 'dash' ? 16 : f.state === 'backdash' ? 14 : 18;
      const dm = (f.kit?.dashMul || 1) * (1 - .4 * f.db.pressure / 100);
      if (f.state === 'dash') { const sp = 7.5 * f.spd * M.spd * dm * (1 - f.t / dur * .5); f.vx = ux * sp; f.vz = uz * sp; faceOpp(); if (use('light')) return this.startMove(f, this.normalFor(f, 'light', inp)); if (use('heavy')) return this.startMove(f, 'power'); if (f.buf.special > 0) { f.buf.special = 0; return this.trySpecial(f, inp); } }
      if (f.state === 'backdash') { const sp = -6.2 * dm * (1 - f.t / dur); f.vx = ux * sp; f.vz = uz * sp; if (f.t < 8) f.inv = 1; faceOpp(); if (f.t < 8) this.evaded(f); }
      if (f.state === 'side') { const px = uz * f.sideDir, pz = -ux * f.sideDir; const sp = f.t < dur ? 5 * (1 - f.t / dur * .36) : 3.2; f.vx = px * sp; f.vz = pz * sp; faceOpp(); }
      f.x += f.vx * DT; f.z += f.vz * DT; this.clampArena(f);
      if (f.state === 'side') f.walkPhase += .35;
      // v1.46 (Aaron: "those mechanics aren't making him side step on mobile"): hold the button to keep circling; letting go, guarding or attacking ends it
      if (f.state === 'side' && f.t >= dur && inp.side === f.sideDir && !inp.guard && !inp.charge && !inp.up && !(f.buf.light > 0 || f.buf.heavy > 0 || f.buf.special > 0 || f.buf.throw > 0 || f.buf.ult > 0 || f.buf.tag > 0)) { if (f.t > 6000) f.t = dur; return; }
      if (f.t >= dur) { f.state = 'stand'; f.t = 0; f.vx = f.vz = 0; }
      return;
    }
    if (f.state === 'charge') {
      faceOpp();
      if (f.buf.light > 0 && f.ki >= MOVE_FD.shot.cost) { f.buf.light = 0; f.charging = false; return this.startMove(f, 'kaniShot'); }
      if (f.buf.heavy > 0) { f.buf.heavy = 0; f.charging = false; return this.startMove(f, 'blast'); }
      // v1.29.0 holding charge on a full bar keeps the power-up stance (it used to flip charge / stand every frame)
      if (!inp.charge || (f.db.suppress > 0 && f.kekku.size)) { f.state = 'stand'; f.t = 0; f.charging = false; }
      else { f.ki = Math.min(f.maxKi, f.ki + .75); f.charging = true; if (f.t % 20 === 1) this.emit({ t: 'charge', s: f.side }); }
      this.physics(f, false, 20); return;
    }

    // ---- neutral (stand)
    faceOpp();
    f.charging = false;
    f.crouch = !!inp.down;
    if (inp.guard && !f.prev2guard) f.guardStart = f.frame;
    f.prev2guard = !!inp.guard;
    f.guarding = !M.noGuard && (!!inp.guard || ((!!inp.back || !!inp.down) && this.isThreat(o, f)));
    if (f.guarding && !f.wasGuarding) f.guardStart = f.frame;
    f.wasGuarding = f.guarding;
    f.neutralT++;
    // tags: a press buffered during hit-pause still counts; a refused tag says why instead of looking like it worked
    if (pressed.tag || f.buf.tag > 0) {
      const dir = inp.tag < 0 || f.tagDir < 0 ? -1 : 1, next = this.nextTeammate(f.side, dir); f.buf.tag = 0;
      if (this.sides[f.side].team.length > 1) {
        if (next < 0) this.emit({ t: 'tagDenied', s: f.side, why: 'NO TEAMMATE LEFT' });
        else if (f.tagCD > 0) this.emit({ t: 'tagDenied', s: f.side, why: `TAG READY IN ${(f.tagCD / 60).toFixed(1)}s` });
        else return this.tagSwap(f.side, next);
      }
    }
    if (pressed.up && f.chaseWin > 0 && (f.ki >= 10 || f.kit?.passive?.freeChase) && o.state === 'launched') return this.chase(f, o);
    // v1.02 universal movement (engine3d/movement.js)
    if (inp.guard) {
      if (pressed.up) {
        f.buf.up = 0;
        const T = MOVE_FD.teleport;
        if (f.ki < T.cost) { this.emit({ t: 'noki', s: f.side }); return; }
        if ((f.cd.teleport || 0) > 0) return;
        f.ki -= T.cost; f.cd.teleport = T.cd; f.state = 'teleport'; f.t = 0; f.vanished = true; f.inv = T.out + 1;
        this.emit({ t: 'vanishOut', s: f.side, x: f.x, y: f.y, z: f.z, color: f.aura, fx: f.prof?.teleportFx });
        return;
      }
      if (f.buf.heavy > 0 && !f.buf.light) { f.buf.heavy = 0; return this.startMove(f, 'deflectSwat'); }
      if (f.guardHeld > 1 && !f.crouch) {
        const nf = inp.fwd && !was.fwd, nb = inp.back && !was.back, ns = f.buf.side > 0 && inp.side;
        if (nf || nb || ns) {
          let rx, rz;
          if (ns) { rx = uz * inp.side; rz = -ux * inp.side; f.buf.side = 0; } else { const k = nf ? 1 : -1; rx = ux * k; rz = uz * k; }
          f.state = 'roll'; f.t = 0; f.rollDir = { x: rx, z: rz }; f.rollKind = ns ? 'side' : nf ? 'fwd' : 'back'; f.guarding = false;
          this.emit({ t: 'roll', s: f.side, x: f.x, z: f.z, kind: f.rollKind }); return;
        }
      }
    }
    if (inp.charge) {
      if (f.buf.light > 0 && f.ki >= MOVE_FD.shot.cost) { f.buf.light = 0; return this.startMove(f, 'kaniShot'); }
      if (f.buf.heavy > 0) { f.buf.heavy = 0; return this.startMove(f, 'blast'); }
    }
    if (f.buf.ult > 0) { f.buf.ult = 0; return this.trySuper(f, inp); }
    if (use('throw') || (f.buf.light > 0 && f.buf.heavy > 0 && (f.buf.light = f.buf.heavy = 0, true))) return this.startMove(f, 'throw');
    if (f.buf.special > 0) { f.buf.special = 0; return this.trySpecial(f, inp); }
    if (use('light')) return this.startMove(f, this.normalFor(f, 'light', inp));
    if (use('heavy')) return this.startMove(f, this.normalFor(f, 'heavy', inp));
    if (inp.charge && !inp.guard && !(f.db.suppress > 0 && f.kekku.size)) { f.state = 'charge'; f.t = 0; return; }
    if (use('dash')) { f.state = 'dash'; f.t = 0; this.emit({ t: 'dash', x: f.x, z: f.z }); return; }
    if (use('backdash')) { f.state = 'backdash'; f.t = 0; this.emit({ t: 'dash', x: f.x, z: f.z }); return; }
    if (f.buf.side > 0 && inp.side) { f.buf.side = 0; f.state = 'side'; f.t = 0; f.sideDir = inp.side; this.evaded(f); this.emit({ t: 'dash', side: 1, x: f.x, z: f.z }); return; }
    // a back flip needs a fresh press of up: hopping over somebody with the stick held turned 'forward' into 'back' and he flipped away, over and over (playtester, Dec 26 2026)
    if (inp.up && !f.crouch && !(inp.back && !(f.buf.up > 0))) { f.state = 'jumpsquat'; f.t = 0; f.jumpBack = !!inp.back; f.jumpFwd = !!inp.fwd; return; }
    let walk = 0;
    if (!f.crouch && !inp.guard) { if (inp.fwd) walk = 1; else if (inp.back) walk = -.8; }
    // v1.16 a form can stalk (Dark Impulse walks slower; only the walk)
    if (walk) { const sp = 2.4 * f.spd * M.spd * walk * (f.transformT && f.tf?.walkMul || 1); f.vx = ux * sp; f.vz = uz * sp; f.walkPhase += .2 * f.spd * Math.sign(walk); }
    else { f.vx *= .6; f.vz *= .6; }
    f.walk = walk;
    this.physics(f, false, 0);
  }
  trySpecial(f, inp) {
    const name = this.specialFor(f, inp);
    const m = f.moves[name];
    if (!m) return;
    return this.startMove(f, name);
  }
  trySuper(f, inp) { return this.startMove(f, this.superFor(f, inp)); }
  evaded(f) { if (f.kit?.passive?.counterData && f.frame - (f.lastEvade || -99) > 30) { f.lastEvade = f.frame; this.addGauge(f, 5); } }
  isThreat(o, f) {
    if (o.state === 'attack') { const m = o.moves[o.move]; const fs = o.fs || [m.s, m.a, m.r]; return o.mf <= fs[0] + fs[1] + 2; }
    return this.projectiles.some(p => p.side === o.side) || !!this.beams[o.side] || o.state === 'rushing' || o.state === 'dash';
  }
  isKekkuMove(f, name) { return f.kekku.has(name) || name === 'mimicCopy' || name === 'facsimileCopy' || (name === 'transform'); }

  // ================================================================ starting a move
  startMove(f, name) {
    if (name === 'blast' && f.kit?.kiBlast && !f.airborne && f.ki >= (f.moves[f.kit.kiBlast]?.cost ?? 0)) name = f.kit.kiBlast;   // v1.29.4 a fighter's own ki blast on the KANI Blast inputs (Rai: Bakuhatsu: Concentrate)
    const m = f.moves[name]; if (!m) return;
    const o = this.f(1 - f.side);
    if (m.buff === 'transform' && !f.tfNext) return;   // no form, or already at the last stage
    if (m.buff === 'transform' && f.tfLocked) { this.emit({ t: 'announce', text: 'TRANSFORMATION LOCKED', s: f.side, quiet: true }); return; }   // v1.28 unlock it first (Aaron)
    if (f.db.suppress > 0 && (this.isKekkuMove(f, name) || m.buff === 'transform')) { this.emit({ t: 'suppressed', s: f.side }); return; }
    if (m.cooldown && f.cd[name] > 0) { this.emit({ t: 'cooldown', s: f.side }); return; }
    if (m.oncePerRound && f.secondWindUsed) { this.emit({ t: 'noki', s: f.side }); return; }
    if (m.needGauge && f.g < m.needGauge) { this.emit({ t: 'noki', s: f.side }); return; }
    if (m.install === 'mirror' && !f.copy) { this.emit({ t: 'announce', text: 'NOTHING COPIED YET' }); return; }
    // v1.28 transformations must be built up in the fight (a full bar, part of it earned by landing / taking blows), except
    // for a Story-mode CPU opponent - the villain plays by the story's rules
    const storyCpu = this.cfg.story && this.cfg.cpu && this.cfg.cpu[f.side];
    if (m.buff === 'transform' && !storyCpu && (f.earned || 0) < (m.earn || 0)) { this.emit({ t: 'noki', s: f.side }); this.emit({ t: 'announce', text: 'BUILD YOUR KANI IN THE FIGHT', s: f.side, quiet: true }); return; }
    if (m.cost && !(m.buff === 'transform' && storyCpu)) { if (f.ki < m.cost) { this.emit({ t: 'noki', s: f.side }); return; } f.ki -= m.cost; }
    if (m.oncePerRound) f.secondWindUsed = true;
    if (m.cooldown) f.cd[name] = m.cooldown;
    if (m.barrier && f.kit) for (const n in f.kit.moves) if (f.kit.moves[n].barrier) f.cd[n] = Math.max(f.cd[n] || 0, m.cooldown);
    if (m.needGauge) f.g -= m.needGauge;
    // v1.28.6 (Amber: Akila fights with the Power Pole held out for ~25 s, then it pulls back in): a move with polePower
    // switches it on (and refreshes it); while it lasts every staff strike reaches poleReach times further
    if (m.polePower) { this.addBuff(f, { id: 'powerPole', label: 'POWER POLE', dur: m.polePower }, false); this.emit({ t: 'announce', text: 'POWER POLE!', s: f.side, quiet: true }); }
    const M = f.M || this.mods(f);
    const as = m.super || m.beam ? 1 : (M.atkSpd || 1);   // v1.18 transformed fighters attack faster (supers keep their timing)
    const s = Math.max(1, Math.round((m.s + (m.super ? 0 : M.startup)) / as)), a = m.a, r = Math.max(2, Math.round(m.r * M.recovery / as));
    f.fs = [s, a, r];
    if (name === 'mimicCopy' && m.grab) f.mimicUsed = true;   // a copied grab leaves the move the moment it takes hold
    if (m.install !== 'mimicry' && this.abilitiesOf(f).includes(name)) { f.lastAbility = name; f.abilityAt = this.frame || 1; }   // what Mimicry sees
    f.state = 'attack'; f.move = name; f.mf = 0; f.t = 0; f.hitDone = false; f.hitCount = 0; f.neutralT = 0; f.counterFired = false; f.volley = null;
    f.armorHits = Math.max(m.armor || 0, (f.kit?.gauge?.kind === 'bloodlust' && f.g >= 100 && m.armor) ? m.armor + 1 : 0);
    f.useMul = 1;
    // gauge-boosted moves (Pressure / Discipline)
    if (m.gaugeBoost && f.g >= 100) { f.useMul = m.gaugeBoost === 'pressure' ? 1.4 : 1.5; f.boosted = true; if (m.gaugeBoost === 'pressure') f.g = 0; } else f.boosted = false;
    if (!m.air && !m.rise && !m.leap) { f.vx *= .3; f.vz *= .3; }
    if ((m.cost || m.super) && !m.quiet) this.emit({ t: 'special', s: f.side, move: name, label: m.label || name });
    if (m.tell) this.emit({ t: 'tell', s: f.side, kind: m.tell, frames: m.s });   // v1.28 a readable wind-up (Malice Swarm laugh / head tilt)
    if (m.buff === 'transform') { this.superFreeze = s + 18; this.superOwner = f.side; this.emit({ t: 'transformStart', s: f.side, id: f.tfNext.id, label: m.label, overflow: f.tfNext.overflow || null, color: f.tfNext.visual?.aura || f.aura, dur: s }); }
    else if (m.super >= 2 || m.beam && m.super) { this.superFreeze = m.freeze ?? (m.super === 3 ? 44 : 30); this.superOwner = f.side; this.emit({ t: 'super', s: f.side, level: m.super, label: m.label }); }
    else if (m.super === 1) { this.superFreeze = 14; this.superOwner = f.side; this.emit({ t: 'super', s: f.side, level: 1, label: m.label }); }
    if (m.autoTransform && f.tfNext && !f.transformT) this.addBuff(f, Object.assign({}, f.tfNext, { id: 'transform', form: f.tfNext.id }), true);
    // Rikku watches: copy the opponent's special (weaker)
    if (o.kit?.passive?.copycat && (m.cost || 0) > 0 && !m.super && name !== 'mimicCopy' && name !== 'copyMove' && !m.install) {
      const c = clone(m); c.cost = 25; c.label = m.label || name; if (c.dmg) c.dmg = Math.round(c.dmg * o.kit.passive.copycat); if (c.projKinds) c.projKinds.forEach(k => k.dmg = Math.round(k.dmg * o.kit.passive.copycat));
      if (c.counter?.strike) { const st = clone(f.moves[c.counter.strike]); if (st) { o.moves.copyStrike = st; c.counter.strike = 'copyStrike'; } }
      if (!c.projKinds && c.proj) c.projKinds = clone(PROJ[f.arch] || PROJ.striker);
      o.copy = { label: c.label }; o.moves.copyMove = c; o.copyKey = `${f.id}:${name}`;
      this.emit({ t: 'copied', s: o.side, label: c.label });
    }
    this.emit({ t: 'swing', s: f.side, heavy: (m.pow || 1) > 1.1, blade: !!m.blade });
  }

  // ================================================================ attack update
  updateAttack(f, o, inp, M, ctx) {
    const { dist, ux, uz, faceOpp } = ctx;
    const m = f.moves[f.move];
    if (!m) { f.state = 'stand'; return; }
    const [s, a, r] = f.fs || [m.s, m.a, m.r];
    f.mf++;
    const total = s + a + r;
    const fwdX = Math.sin(f.yaw), fwdZ = Math.cos(f.yaw);
    if (f.mf <= s) faceOpp();
    if (m.inv && f.mf >= m.inv[0] && f.mf <= m.inv[1]) { f.inv = 2; }
    // teleport-first strikes
    if (f.mf === 1 && (m.flankFirst || m.aboveFirst)) this.teleportAround(f, o, m.flankFirst === 'behind' ? 'behind' : m.aboveFirst ? 'above' : 'flank');
    if (f.mf === 1 && m.backstep) { f.vx = -fwdX * m.backstep; f.vz = -fwdZ * m.backstep; f.vy = 3; f.y = .05; }
    if (m.mobility) this.updateMobility(f, o, m, s, a);
    if (m.step && f.mf > s - 3 && f.mf <= s + a) {
      const sp = m.step * f.spd * (m.rush ? 1 : 1) * (f.M?.spd || 1) ** .5;
      let vx = fwdX * sp, vz = fwdZ * sp;
      if (m.curve) { const c = Math.sin((f.mf - s) / a * Math.PI) * 6 * m.curve; vx += fwdZ * c; vz -= fwdX * c; }
      if (m.passThrough || dist > f.radius + o.radius + .2) { f.vx = vx; f.vz = vz; } else { f.vx *= .5; f.vz *= .5; }
    }
    if (m.leap && f.mf === s) { const dir = m.leap.over ? 1 : 1; f.vy = m.leap.vy * (f.M?.jump || 1); f.y = .03; const sp = m.leap.speed; f.vx = (m.leap.speed >= 0 ? ux : ux) * sp * dir; f.vz = uz * sp * dir; }
    if (m.hop && f.mf === s) { f.vy = m.hop; f.y = .02; }
    if (m.rise && f.mf === s) { f.vy = m.rise; f.y = .02; }
    if (f.mf === s && (m.super === 3 || (f.kit && f.kit.supers.ult === f.move)) && this.barrierUp(o)) this.breakBarrier(o);
    // activation-frame effects
    if (f.mf === s) this.activate(f, o, m);
    if (m.oneBar && f.mf === s + 3) this.emit({ t: 'kingSlash', s: f.side, x: f.x, y: f.y, z: f.z, yaw: f.yaw, reach: (m.reach + .8) * f.reachScale, h: f.H, color: f.aura });
    if (f.volley && f.volley.left > 0 && (f.mf - s) % f.volley.every === 0 && f.mf > s) { this.fireProjectile(f, o, m); f.volley.left--; }
    if (m.beam) this.updateBeamMove(f, o, m);
    if (m.burst && f.mf >= s) this.updateBurst(f, o, m, s, a);
    if (m.blade && f.mf > s && f.mf <= s + a && f.buffs.some(b => b.def && b.def.cutShots)) this.deflectProjectiles(f, 1.9);   // Spirit-Blade cuts shots
    if (m.gaze && f.mf > s && f.mf <= s + a) {
      const g = this.geom(f, o);
      if (g.along > 0 && g.dist < m.gaze.range && g.lat < 1.2) { this.applyDebuffs(f, o, { gaze: m.gaze.perFrame }); if (f.mf % 6 === 0) this.emit({ t: 'gazeTick', a: f.side, x: o.x, y: o.y + o.H * .8, z: o.z }); }
    }
    if (m.deflect && f.mf > s && f.mf <= s + a) this.deflectProjectiles(f, m.deflect.radius, !!m.deflect.reflect);
    if (m.suck && f.mf > s && f.mf <= s + a && dist < m.suck + 1) { o.vx -= ux * .6; o.vz -= uz * .6; }
    // counter stance triggers that are not "being hit"
    if (m.counter && !f.counterFired && f.mf >= m.counter.from && f.mf <= m.counter.to) this.counterWatch(f, o, m);
    if (m.counter && m.counter.fallback && !f.counterFired && f.mf === m.counter.to + 1) this.counterFallback(f, o, m);
    // strikes
    const strike = m.dmg > 0 && m.reach > 0 && !m.proj && !m.beam && !m.crush && !m.counter && !(m.leap && f.y <= 0 && f.mf > s + 2 && false);
    if (m.multihit && f.hitDone && f.mf > s && f.mf <= s + a && (f.mf - s) % m.multihit.every === 0 && f.hitCount < m.multihit.count + (f.boosted ? 2 : 0)) f.hitDone = false;
    if ((strike || m.h === 'throw') && !f.hitDone && f.mf > s + (m.oneBar ? 3 : 0) && f.mf <= s + a) {
      const res = this.tryHit(f, o, m);
      if (res === 'hit' || res === 'block') f.hitCount++;
      if (m.rush && res === 'hit' && o.lastHitBy === f.side) return this.enterRush(f, o, m.rush === true ? DEFAULT_RUSH : m.rush);
      if (m.rush && res === 'block') { f.vx *= .2; f.vz *= .2; }
      if (res === 'hit' && m.followShot) this.fireProjectile(f, o, { projKinds: [m.followShot], gun: m.gun || m.followShot.style === 'bullet' }, true);
      if (res === 'hit' && m.delayedCuts) this.spawnTrap(f, o, { delay: m.delayedCuts.delay, radius: 1.2, dmg: m.delayedCuts.dmg, eff: 'none', style: 'cuts', count: m.delayedCuts.hits, at: { x: o.x, z: o.z }, spreadT: 6 });
      if (res === 'hit' && m.elemental) this.elementBonus(f, o, m);
    }
    // whiff: the active frames ran out without touching anything (lets the renderer show the miss, not just play a sound)
    if (strike && f.mf === s + a + 1 && !f.hitCount && !f.hitDone) {
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), r = (m.reach || 1) * f.reachScale * .9;
      this.emit({ t: 'whiff', s: f.side, blade: !!m.blade, heavy: (m.pow || 1) > 1.1, limb: m.limb, x: f.x + fx * r, y: f.y + f.H * (m.h === 'low' ? .25 : .62), z: f.z + fz * r, dx: fx, dz: fz });
    }
    // cancels / chains
    if (f.mf > s) {
      const canCancel = f.mf <= total - 2;
      const chainBtn = f.buf.light > 0 ? 'light' : f.buf.heavy > 0 ? 'heavy' : null;
      // v1.43 a string has a beat: the blow lands and carries through before the next one starts (it used to be cut off the frame it hit)
      if (canCancel && chainBtn && m.chain && m.chain[chainBtn] && (f.hitDone || f.mf > s + a) && f.mf >= s + (m.flow || 0)) { f.buf[chainBtn] = 0; return this.startMove(f, m.chain[chainBtn]); }
      if (canCancel && (f.hitDone || m.mobility?.cancel) && !m.super && f.buf.special > 0 && f.move !== this.specialFor(f, inp)) { f.buf.special = 0; return this.trySpecial(f, inp); }
      if (canCancel && m.mobility?.cancel && chainBtn) { f.buf[chainBtn] = 0; return this.startMove(f, this.normalFor(f, chainBtn, inp)); }
      if (canCancel && f.hitDone && f.buf.ult > 0 && !m.super) { f.buf.ult = 0; return this.trySuper(f, inp); }
      if (f.hitDone && f.chaseWin > 0 && f.buf.up > 0 && (f.ki >= 10 || f.kit?.passive?.freeChase) && o.state === 'launched') { f.buf.up = 0; return this.chase(f, o); }
    }
    if (f.mf >= total) {
      f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; f.move = null;
    }
    const airborneMove = m.air || m.leap || m.rise || m.hop || m.aboveFirst || m.backstep;
    this.physics(f, false, airborneMove ? 0 : 16, m.air ? .55 : f.mf > s && m.aboveFirst ? .3 : 1);
    if (airborneMove && f.y <= 0 && f.vy <= 0 && f.mf > s + 2 && f.state === 'attack') {
      if (m.leap && !f.hitDone && m.dmg) { // landing shockwave for leap attacks
        const res = this.tryHit(f, o, Object.assign({}, m, { reach: m.reach + .5, track: true }));
        if (res === 'hit') this.emit({ t: 'land', x: f.x, z: f.z, heavy: true });
      }
      if (m.air || m.leap) { f.state = 'land'; f.t = 0; f.move = null; this.emit({ t: 'land', x: f.x, z: f.z, heavy: !!m.leap }); }
    }
  }
  // Moves that do something on their activation frame
  activate(f, o, m) {
    const M = f.M || this.mods(f);
    const tk = (m.tk ? M.tkBoost * (f.transformT ? (f.tf?.tkBoost || 1) : 1) : 1);
    if (m.orb) this.spawnOrb(f, o, m);
    if (m.proj) { this.fireProjectile(f, o, m); if (m.volley) f.volley = { left: m.volley.count - 1, every: m.volley.every }; }
    if (m.install === 'mimicry') this.doMimicry(f, o, m);
    if (m.install === 'facsimile') this.doFacsimile(f, o, m);
    if (m.install === 'facsimileArt') this.emit({ t: 'announce', text: f.buffs.some(b => b.id === 'facsimile') ? 'NO ENEMY KEKKU TO USE' : 'FACSIMILE NOT ACTIVE' });
    if (m.install === 'mirror') { const c = f.moves.copyMove; if (c) { this.emit({ t: 'announce', text: `MIRROR: ${c.label}` }); const keep = f.copy; f.copy = null; f.ki += 25; this.startMove(f, 'copyMove'); f.copy = null; delete f.copyLabel; } return; }
    if (m.install === 'cancel') {
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      this.emit({ t: 'cancelPulse', s: f.side, x: f.x, z: f.z, r: m.radius });
      if (d <= m.radius) this.applyDebuffs(f, o, { suppress: m.dur });
    }
    if (m.install === 'formula') { f.formula = (f.formula + 1) % FORMULAS.length; this.emit({ t: 'announce', text: `FORMULA: ${FORMULAS[f.formula].label}` }); }
    if (m.buff) {
      const nx = m.buff === 'transform' ? f.tfNext : null; if (m.buff === 'transform' && !nx) return;
      const def = nx ? Object.assign({}, nx, { id: 'transform', form: nx.id }) : m.buffDef;
      if (def) this.addBuff(f, def, m.buff === 'transform' || this.isKekkuMove(f, f.move));
      if (nx) f.plotForm = null;
      if (nx) this.emit({ t: 'transform', s: f.side, id: nx.id, label: nx.label, overflow: nx.overflow || null });
    }
    if (m.heal) { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * m.heal); f.redHp = Math.max(f.redHp, f.hp); this.emit({ t: 'heal', s: f.side, x: f.x, y: f.y + f.H * .5, z: f.z, fx: m.healFx }); }
    if (m.teamHeal) for (const t of this.sides[f.side].team) if (t !== f && t.hp > 0) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * m.teamHeal);
    if (m.revive) for (const t of this.sides[f.side].team) if (t !== f && t.hp <= 0) { t.hp = t.maxHp * m.revive; t.dead = false; this.emit({ t: 'announce', text: `${t.name} RISES AGAIN` }); }
    if (m.cleanse) { f.db = newDb(); this.emit({ t: 'cleanse', s: f.side, x: f.x, y: f.y + f.H * .5, z: f.z }); }
    if (m.zone) this.spawnZone(f, o, m.zone);
    if (m.trap) this.spawnTrap(f, o, m.trap);
    if (m.wall && m.wall.bubble) { this.walls = this.walls.filter(w => !(w.b && w.side === f.side)); this.walls.push({ id: UID++, side: f.side, x: f.x, z: f.z, nx: 0, nz: 1, w: m.wall.bubble * 2, t: m.wall.dur, b: m.wall.bubble, who: f }); }
    else if (m.wall) this.walls.push({ id: UID++, side: f.side, x: f.x + Math.sin(f.yaw) * m.wall.dist, z: f.z + Math.cos(f.yaw) * m.wall.dist, nx: Math.sin(f.yaw), nz: Math.cos(f.yaw), w: m.wall.width, t: m.wall.dur });
    if (m.orbit) this.orbits = this.orbits.filter(x => x.side !== f.side).concat([{ id: UID++, side: f.side, t: m.orbit.dur, dmg: m.orbit.dmg, every: m.orbit.every, radius: m.orbit.radius, both: !!f.transformT, ang: 0 }]);
    if (m.decoy) this.decoys.push({ id: UID++, side: f.side, x: f.x, z: f.z, t: m.decoy.dur, count: m.decoy.count || 1, yaw: f.yaw });
    if (m.pull) {
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (d <= m.pull.range && o.inv <= 0 && o.state !== 'down' && !this.barrierUp(o) && !this.parrying(o)) {
        const sp = m.pull.speed * tk; o.vx = -(o.x - f.x) / d * sp; o.vz = -(o.z - f.z) / d * sp;
        if (o.state === 'stand' || o.state === 'attack') { o.state = 'hit'; o.hitstun = 18; o.t = 0; o.move = null; }
        this.emit({ t: 'pull', a: f.side, x: o.x, y: o.y + o.H * .5, z: o.z, color: f.aura });
      }
    }
    if (m.push && typeof m.push === 'object') {   // a KANI push wave (normals use a plain number for knockback)
      this.emit({ t: 'shock', a: f.side, x: f.x, y: f.y + .4, z: f.z, r: m.push.radius, color: f.aura, style: m.vfx || (m.shadow ? 'shadow' : 'kani') });
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (d <= m.push.radius + o.radius) {
        const dir = { x: (o.x - f.x) / (d || 1), z: (o.z - f.z) / (d || 1) };
        const mm = Object.assign({}, m, { dmg: m.push.dmg * tk, eff: m.push.eff, push: 5, h: 'mid', hs: m.push.stun || 22, bs: 14, anim: 'push' });
        const res = this.resolveHit(f, o, mm, null, true, dir);
        if (res === 'hit' && m.push.stun) o.hitstun = Math.max(o.hitstun, m.push.stun);
      }
    }
    if (m.crush && m.tk && this.cancelsTk(o)) this.emit({ t: 'tkCancel', s: o.side, x: o.x + (f.x - o.x) * .2, y: o.y + o.H * .6, z: o.z + (f.z - o.z) * .2, big: true });   // v1.30.3 nothing to squeeze: Nico cancels it
    else if (m.crush) {
      const d = Math.hypot(o.x - f.x, o.z - f.z), c = m.crush;
      const okAir = !c.requireAir || o.airborne;
      const okDebuff = !c.requireDebuff || o.db[c.requireDebuff] > 0;
      if (d <= c.range && okAir && okDebuff) {
        const dir = { x: (o.x - f.x) / (d || 1), z: (o.z - f.z) / (d || 1) };
        const res = this.resolveHit(f, o, Object.assign({}, m, { dmg: c.dmg * tk, eff: c.eff, h: 'mid', hs: c.stun || 26, bs: 16, push: 1, anim: 'crush' }), null, true, dir);
        if (res === 'hit' && c.stun) { o.state = 'hit'; o.hitstun = Math.max(o.hitstun, c.stun); if (c.forceCrouch) o.crouch = true; }
        this.emit({ t: 'crush', a: f.side, x: o.x, y: o.y + o.H * .5, z: o.z, color: f.aura, hit: res === 'hit', style: m.vfx || 'tk' });
      } else this.emit({ t: 'crush', a: f.side, x: f.x + Math.sin(f.yaw) * 3, y: 1, z: f.z + Math.cos(f.yaw) * 3, color: f.aura, hit: false, style: m.vfx || 'tk' });
    }
    if (m.gravity) {
      const G = m.gravity, d = Math.hypot(o.x - f.x, o.z - f.z), press = (q, by) => { q.db.gravity = G.dur; q.state = 'hit'; q.hitstun = G.stun; q.t = 0; q.move = null; q.rushScript = null; q.crouch = true; q.vx = q.vz = 0; q.guarding = false; this.beams[q.side] = null; this.emit({ t: 'gravityWell', s: by.side, v: q.side, x: q.x, y: q.y, z: q.z, h: q.H, color: '#e0a040' }); };
      if (d <= G.range && !['out', 'ko', 'thrown'].includes(o.state) && !(o.inv > 0)) {
        if (this.parrying(o)) { this.parryAll(o, f, { dmg: G.dmg, h: 'mid', anim: 'crush' }); if (f.hp > 0) press(f, o); }   // Malachai: his own gravity comes down on him
        else { const res = this.resolveHit(f, o, { dmg: G.dmg, h: 'mid', eff: 'none', push: 0, hs: G.stun, bs: 0, pow: 1.6, ki: 0, anim: 'crush', style: 'gravity', noScale: true }, null, true, { x: 0, z: 1 }, { scripted: true, unblockable: true }); if (res && o.hp > 0) press(o, f); }
      } else this.emit({ t: 'crush', a: f.side, x: f.x + Math.sin(f.yaw) * 3, y: 1, z: f.z + Math.cos(f.yaw) * 3, color: f.aura, hit: false, style: 'gravity' });
    }
    if (m.crushHit) { // long-range cinematic openers: hit wherever the opponent is (must not be blocking/invulnerable)
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (d <= (m.reach || 9) * (M.reachMul || 1)) {
        const dir = { x: (o.x - f.x) / (d || 1), z: (o.z - f.z) / (d || 1) };
        const res = this.resolveHit(f, o, m, null, true, dir);
        if (res === 'hit' && m.rush) return this.enterRush(f, o, m.rush);
      }
    }
    if (m.windSlashesTrigger) {}
  }
  updateMobility(f, o, m, s, a) {
    const mo = m.mobility; const fwdX = Math.sin(f.yaw), fwdZ = Math.cos(f.yaw);
    if (f.mf === s) {
      if (mo.flank) this.teleportAround(f, o, 'flank');
      else if (mo.behindIfClose && Math.hypot(o.x - f.x, o.z - f.z) < mo.behindIfClose) this.teleportAround(f, o, 'behind');
      else if (mo.teleport) { const from = { x: f.x, y: f.y, z: f.z }; f.x += fwdX * mo.teleport; f.z += fwdZ * mo.teleport; this.clampArena(f); this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura }); }
      if (mo.stealth) f.stealth = mo.stealth;
      if (m.clone && f.clones > 0) f.clones--;
      this.evaded(f);
    }
    if (mo.speed && f.mf >= s && f.mf <= s + a) { const sp = mo.speed * (f.boosted ? 1.35 : 1) * (mo.dir || 1); f.vx = fwdX * sp; f.vz = fwdZ * sp; }
  }
  teleportAround(f, o, where) {
    const from = { x: f.x, y: f.y, z: f.z };
    const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
    const gap = f.radius + o.radius + .35;
    if (where === 'behind') { f.x = o.x - ofx * gap; f.z = o.z - ofz * gap; }
    else if (where === 'above') { f.x = o.x - ofx * .4; f.z = o.z - ofz * .4; f.y = o.y + 2.6; f.vy = 0; }
    else { const s = Math.random() < .5 ? 1 : -1; f.x = o.x + ofz * gap * s; f.z = o.z - ofx * gap * s; }
    this.clampArena(f);
    f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
    this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura });
  }
  elementBonus(f, o, m) {
    const e = ELEMENTS[f.element].id, boost = (f.M?.elementBoost || 1) * (f.transformT ? (f.tf?.elementBoost || 1) : 1);
    if (e === 'fire') { const extra = Math.round(30 * boost); o.hp -= extra; f.comboDmg += extra; }
    if (e === 'water') { o.state = 'launched'; o.vy = 6.5 * boost; o.y = Math.max(o.y, .05); o.juggles++; f.chaseWin = 40; }
    if (e === 'earth') { o.hitstun += Math.round(14 * boost); o.vx *= 1.6; o.vz *= 1.6; }
    if (e === 'wind') this.addBuff(f, { id: 'windStep', label: 'WIND', dur: 240, spd: 1.15 * boost }, false);
    this.emit({ t: 'element', s: f.side, id: e, color: ELEMENTS[f.element].color, x: o.x, y: o.y + o.H * .6, z: o.z });
    f.element = (f.element + 1) % ELEMENTS.length;
  }
  doFacsimile(f, o, m) {
    // Rikku's Kekku (Aaron's encyclopedia): an enemy-like form and the enemy's abilities, double strength, then a cooldown.
    // The form doubles her power for its duration; if the enemy has a Kekku, its first ordinary Kekku move is hers to use
    // (at full strength - the doubling comes from the form) until the form ends.
    this.addBuff(f, { id: 'facsimile', label: 'FACSIMILE', dur: m.dur || 600, powr: 2 }, true);
    f.cd.facsimile = Math.max(f.cd.facsimile || 0, (m.dur || 600) + 300);
    const src = o.kit ? [...o.kekku].find(n => { const mv = o.moves[n]; return mv && !mv.super && mv.buff !== 'transform' && !['mimicry', 'mirror', 'facsimile', 'facsimileArt'].includes(mv.install); }) : null;
    delete f.moves.facsimileCopy;
    if (src) { const c = clone(o.moves[src]); c.cost = 0; c.label = `Facsimile: ${c.label || src}`; f.moves.facsimileCopy = c; }
    f.facsimileOf = (o.name || o.id).toUpperCase();
    this.emit({ t: 'announce', text: `FACSIMILE: ${f.facsimileOf}` });
  }
  // everything a fighter can do that Rai could take: Kekku first, then the rest of their specials. Supers and transformations stay theirs.
  abilitiesOf(o) {
    const ok = n => { const m = o.moves[n]; return m && !m.super && m.buff !== 'transform' && !['mimicry', 'mirror', 'facsimile', 'facsimileArt', 'formula'].includes(m.install); };
    const all = o.kit ? [...o.kekku, ...Object.values(o.kit.specials || {})] : []; const list = [...new Set(all)].filter(ok);
    return list.length ? list : ['blast'].filter(ok);
  }
  // v1.58 Amber: "He should be able to copy ANYONE's abilities" (it used to take only the first Kekku on their list, and nothing from anyone without one).
  // He takes the ability they used last. If they haven't used one since his last copy, he goes on to the next one on their list.
  doMimicry(f, o, m) {
    const list = this.abilitiesOf(o); if (!list.length) { this.emit({ t: 'announce', text: 'NOTHING TO MIMIC' }); return; }
    if (f.mimicOf !== o.id) { f.mimicOf = o.id; f.mimicAt = -1; f.mimicSeen = 0; }
    const fresh = o.abilityAt > (f.mimicSeen || 0) && list.includes(o.lastAbility); f.mimicSeen = o.abilityAt || 0;
    f.mimicAt = fresh ? list.indexOf(o.lastAbility) : (f.mimicAt + 1) % list.length;
    const src = list[f.mimicAt], c = clone(o.moves[src]);
    c.cost = 0; c.label = `Mimicry: ${c.label || src}`; delete c.needGauge; delete c.gaugeBoost; delete c.cooldown; delete f.cd.mimicCopy;   // the price was the copy; their gauges are not his
    if (c.dmg) c.dmg = Math.round(c.dmg * .8);
    if (c.proj && !c.projKinds) c.projKinds = clone(PROJ[o.arch] || PROJ.striker);
    if (c.projKinds) c.projKinds.forEach(k => k.dmg = Math.round(k.dmg * .8));
    if (c.counter?.strike && o.moves[c.counter.strike]) { f.moves.mimicStrike = clone(o.moves[c.counter.strike]); c.counter.strike = 'mimicStrike'; }
    if (c.chain) for (const k in c.chain) if (!f.moves[c.chain[k]]) delete c.chain[k];
    f.moves.mimicCopy = c; f.mimicKey = `${o.id}:${src}`; f.mimicUsed = false;
    this.emit({ t: 'announce', text: `MIMICRY: ${(o.moves[src].label || src).toUpperCase()}` });
  }

  // ================================================================ counters
  counterWatch(f, o, m) {
    const c = m.counter, d = Math.hypot(o.x - f.x, o.z - f.z);
    const om = o.state === 'attack' ? o.moves[o.move] : null, ofs = o.fs || (om ? [om.s, om.a, om.r] : null);
    const range = 2.6 * (f.M?.counterMul || 1) ** .5;
    let fire = false;
    if ((c.trigger === 'startup' || c.trigger === 'any') && om && o.mf <= ofs[0] && d < range && om.dmg) fire = true;
    if (c.trigger === 'advance' && (o.walk > 0 || o.state === 'dash' || (om && om.step)) && d < range) fire = true;
    if (c.trigger === 'whiff' && om && o.mf > ofs[0] + ofs[1] && !o.hitDone && d < range + .4) fire = true;
    if (fire) this.triggerCounter(f, o, m, null);
  }
  counterFallback(f, o, m) {
    const d = Math.hypot(o.x - f.x, o.z - f.z);
    if (d > 4.5) return;
    this.teleportAround(f, o, 'flank');
    const res = this.resolveHit(f, o, { dmg: 30, h: 'mid', eff: 'none', push: 0, hs: 50, bs: 20, pow: 1.3, anim: 'cross' }, null, true, { x: Math.sin(f.yaw), z: Math.cos(f.yaw) });
    if (res === 'hit') { f.counterFired = true; this.enterRush(f, o, m.counter.script); }
  }
  triggerCounter(def, att, cm, incoming) {
    const c = cm.counter;
    def.counterFired = true;
    if (this.barrierUp(att)) { this.barrierStop(att, Math.sin(def.yaw), Math.cos(def.yaw), true); return; }   // countering her does nothing while a barrier is up
    att.state = 'hit'; att.hitstun = 28; att.t = 0; att.hitDone = true; att.move = null; att.vx = att.vz = 0;
    if (def.kit?.gauge?.kind === 'discipline' || cm.gaugeOnCounter) this.addGauge(def, def.kit.gauge.onCounter || 30);
    if (cm.healOnCounter) def.hp = Math.min(def.maxHp, def.hp + def.maxHp * cm.healOnCounter);
    if (c.reflect && incoming) { const back = Math.round((incoming.dmg || 40) * c.reflect); att.hp -= back; this.emit({ t: 'reflect', s: def.side, x: att.x, y: att.y + att.H * .6, z: att.z }); }
    this.emit({ t: 'counter', s: def.side, x: (def.x + att.x) / 2, y: def.H * .7, z: (def.z + att.z) / 2, color: def.aura, label: cm.label });
    this.hitstop = Math.max(this.hitstop, 8);
    def.yaw = Math.atan2(att.x - def.x, att.z - def.z);
    if (c.script) { att.hitstun = 60; return this.enterRush(def, att, c.script); }
    const strike = def.moves[c.strike];
    if (strike) { // lunge into range so stop-hits and whiff punishes connect
      const d = Math.hypot(att.x - def.x, att.z - def.z), want = def.radius + att.radius + .45;
      if (d > want) { const k = (d - want) / d; def.x += (att.x - def.x) * k; def.z += (att.z - def.z) * k; this.emit({ t: 'dash', x: def.x, z: def.z }); }
    }
    if (strike) { const st = Object.assign({}, strike); def.state = 'attack'; def.move = c.strike; def.mf = 0; def.hitDone = false; def.hitCount = 0; def.fs = [Math.max(1, st.s), st.a, st.r]; def.useMul = 1.15 * (def.M?.counterMul || 1) ** .3; }
  }

  // ================================================================ hit detection
  tryHit(f, o, m) {
    const g = this.geom(f, o);
    const M = f.M || this.mods(f);
    if (g.along < -.2 && !m.behind) return null;
    const reach = (m.reach || 1) * f.reachScale * M.reachMul * (f.transformT ? (f.tf?.reachMul || 1) : 1) * (m.blade && f.kit?.poleReach && f.hasBuff('powerPole') ? f.kit.poleReach : 1) + o.radius;
    const lat = (m.narrow ? .3 : m.track ? 1.0 : .42) + o.radius * .6;
    if (Math.abs(g.along) > reach || g.lat > lat) return null;
    if (Math.abs((f.y + f.H * .5) - (o.y + o.H * .5)) > 1.3 && !(o.state === 'launched')) return null;
    if (m.h === 'throw') {
      if (this.parrying(o)) { f.hitDone = true; return this.parryAll(o, f, m); }
      if (o.airborne || o.state === 'down' || o.state === 'getup' || o.inv > 0 || (o.state === 'attack' && o.mf > (o.fs ? o.fs[0] : 0)) || o.state === 'thrown' || o.state === 'throwing' || o.state === 'rushing') return null;
      if (this.barrierUp(o)) { f.hitDone = true; this.barrierStop(o, Math.sin(f.yaw), Math.cos(f.yaw), true); return 'ward'; }
      f.hitDone = true; this.beginThrow(f, o, m); return 'hit';
    }
    return this.resolveHit(f, o, m, g, false);
  }
  // ================================================================ v1.54 one bar, and the parry that stops everything
  barOf(f) { const L = Math.max(1, Math.min(5, (this.cfg.healthLayers && this.cfg.healthLayers[f.side]) || 3)); return Math.ceil(f.maxHp / L); }
  parrying(o) { if (!o || o.state !== 'attack' || o.counterFired) return false; const p = o.moves[o.move]?.parryAll; return !!p && o.mf >= p.from && o.mf <= p.to; }
  // everything the attack would have done to him from here on, not only the blow that touched him
  fullDamage(f, o, m) {
    const cur = f.state === 'attack' ? f.moves[f.move] : null, FM = f.M || this.mods(f), OM = o.M || this.mods(o);
    const run = sc => { if (!sc || typeof sc !== 'object') return 0; if (sc.swarm) return sc.swarm.dmg * sc.swarm.order.length + sc.swarm.fin.dmg; const fin = Object.assign({ dmg: 70 }, sc.fin); let t = 0; for (let i = 1; i <= sc.hits; i++) t += sc.dmg * Math.max(.6, 1 - .05 * i); return t + fin.dmg * Math.max(.6, 1 - .05 * (sc.hits + 1)); };
    if (m.oneBar) return this.barOf(o);
    let d = m.h === 'throw' ? ((m.grab && m.grab.dmg) || 120) : (m.dmg || 0);
    if (m.beamTotal) d = m.beamTotal; else if (m.multihit) d *= m.multihit.count;
    // a volley: the shots still in the air or in the barrel count too, each a little less, as they would have
    if (m.anim === 'blast' && !m.beamTotal) { let i = 0; const left = this.projectiles.filter(p => p.side === f.side && !p.dead && !p.fake && !p.orb).map(p => p.dmg).slice(1); if (f.volley && f.volley.left > 0) for (let k = 0; k < f.volley.left; k++) left.push(m.dmg || 0); for (const q of left) d += q * Math.max(.3, 1 - .085 * ++i); }
    d += run(m.rush === true ? DEFAULT_RUSH : m.rush) + run(m.script) + (m.counter ? run(m.counter.script) : 0);
    if (cur && cur !== m && cur.counter && cur.counter.fallback && m.anim === 'cross') d += run(cur.counter.script);
    return Math.max(1, Math.round(d * f.powr * FM.powr * (m.blade ? FM.bladeDmg : 1) * OM.defense));
  }
  parryAll(o, f, m) {
    const dmg = this.fullDamage(f, o, m); o.counterFired = true; o.inv = Math.max(o.inv, 40);
    this.beams[f.side] = null; for (const p of this.projectiles) if (p.side === f.side) p.dead = true;
    this.traps = this.traps.filter(t => t.side !== f.side); f.volley = null;
    if (f.state === 'out' || f.state === 'ko') return 'counter';
    this.superFreeze = 0; o.yaw = Math.atan2(f.x - o.x, f.z - o.z); const dx = Math.sin(o.yaw), dz = Math.cos(o.yaw);
    this.emit({ t: 'parryAll', s: o.side, x: o.x + dx * .5, y: o.y + o.H * .65, z: o.z + dz * .5, tx: f.x, ty: f.y + f.H * .55, tz: f.z, color: o.aura, dmg });
    f.inv = 0; f.state = 'hit'; f.hitstun = 40; f.t = 0; f.move = null; f.rushScript = null; f.hitDone = true; f.combo = 0;
    this.resolveHit(o, f, { exact: dmg, dmg, h: 'mid', eff: 'blow', push: 7, hs: 40, bs: 0, pow: 2.6, ki: 0, anim: 'burst', style: 'void', noScale: true }, null, true, { x: dx, z: dz }, { scripted: true, unblockable: true });
    this.hitstop = Math.max(this.hitstop, 14); o.mf = Math.max(o.mf, (o.fs[0] + o.fs[1])); return 'counter';
  }
  geom(f, o) {
    const dx = o.x - f.x, dz = o.z - f.z;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    return { along: dx * fx + dz * fz, lat: Math.abs(dx * fz - dz * fx), fx, fz, dist: Math.hypot(dx, dz) };
  }
  // Returns 'hit' | 'block' | 'armor' | 'counter' | null
  // ================================================================ v1.29.0 bursts, giant orbs, wards (kits.js BURST / ORB / WARD)
  updateBurst(f, o, m, s, a) {
    const B = m.burst, k = f.mf - s;
    if (k === 0) {
      f.burstAt = { x: f.x + Math.sin(f.yaw) * B.ahead, y: B.ground ? .3 : f.y + f.H * .6, z: f.z + Math.cos(f.yaw) * B.ahead };
      this.emit({ t: 'burst', s: f.side, ...f.burstAt, r: B.radius, color: B.color, dur: a, ground: !!B.ground, big: B.radius > 2.4 });
    }
    if (k < 1 || k > a || !f.burstAt) return;
    const c = f.burstAt, r = B.radius * Math.min(1, k / (a * .6));
    for (const p of this.projectiles) if (p.side !== f.side && !p.orb && Math.hypot(p.x - c.x, p.z - c.z) < r) p.dead = true;
    if (B.overwhelm && this.beams[o.side]) { this.beams[o.side] = null; this.emit({ t: 'clash', x: c.x, y: c.y, z: c.z, color: B.color }); }
    const d = Math.hypot(o.x - c.x, o.z - c.z);
    if (!f.hitDone && d < r + o.radius && o.y < c.y + B.radius) {
      const ox = o.x - f.x, oz = o.z - f.z, od = Math.hypot(ox, oz) || 1;
      const res = this.resolveHit(f, o, Object.assign({}, m, { dmg: B.dmg, eff: B.eff, push: 4, h: 'mid', hs: 28, bs: 20, ki: 0, anim: 'burst', style: B.color === '#3a9aff' ? 'explosive' : 'burst' }), null, true, { x: ox / od, z: oz / od });
      if (res) f.hitDone = true;
    }
    if (k === a && m.exhaust) { f.ki = 0; f.db.slow = Math.max(f.db.slow, m.exhaust); f.db.slowStr = .6; this.emit({ t: 'announce', text: 'EXHAUSTED', s: f.side, quiet: true }); }
  }
  spawnOrb(f, o, m) {
    const O = m.orb, R = O.heights ? O.heights * f.H / 2 : O.radius, up = !!O.overhead;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), y = up ? R + f.H + 1.2 : Math.max(R * .8, f.H * .6);
    this.projectiles.push({ id: UID++, side: f.side, orb: true, x: f.x + fx * (up ? 0 : R + .5), y, z: f.z + fz * (up ? 0 : R + .5), vx: fx * O.speed, vy: 0, vz: fz * O.speed, size: R, hitR: O.hitR, near: O.near || 0, blastR: O.blast || 0, dmg: O.dmg, color: O.color, style: O.kind, speed: O.speed, overhead: up, life: 170, pow: 2.6 });
    this.emit({ t: 'orb', s: f.side, kind: O.kind, r: R, x: f.x, y, z: f.z });
  }
  // true when the sphere is spent
  updateOrb(p) {
    const f = this.f(p.side), o = this.f(1 - p.side);
    for (const q of this.projectiles) if (q !== p && q.orb && q.side !== p.side && !q.dead && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < (p.size + q.size) * 1.08) {
      p.dead = q.dead = true; this.emit({ t: 'orbClash', x: (p.x * q.size + q.x * p.size) / (p.size + q.size), y: Math.min(p.y, q.y) + .4, z: (p.z * q.size + q.z * p.size) / (p.size + q.size), a: p.color, b: q.color }); return true;
    }
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (p.overhead) {   // drifts over the target, then comes down on the spot; the spot stops following once it starts to fall
      if (!p.fall) { const st = Math.min(d, p.speed * DT); p.x += dx / d * st; p.z += dz / d * st; if (d < .4 || p.life < 110) p.fall = true; }
      else p.y -= 9 * DT;
      p.vx = p.vz = 0;
    } else { p.x += p.vx * DT; p.z += p.vz * DT; }
    p.life--;
    const landed = p.overhead ? p.y <= p.size : d < (p.near || p.hitR);
    if (landed) {
      let res = null;
      if (d < p.hitR + o.radius) res = this.resolveHit(f, o, { dmg: p.dmg, h: 'mid', eff: 'blow', push: 6, hs: 34, bs: 26, pow: p.pow, ki: 0, cost: 25, anim: 'burst', style: p.style === 'voidCalamity' ? 'void' : 'kani' }, null, true, { x: dx / d, z: dz / d });
      if (res === 'ward' && o.moves[o.move]?.ward?.kind === 'void') { this.emit({ t: 'orbClash', x: o.x, y: o.y + 1.8, z: o.z, a: p.color, b: '#8a3aff' }); return true; }   // Rai's Void Calamity stops Light Judgment
      this.emit({ t: 'orbLand', x: p.x, y: p.overhead ? .3 : p.y, z: p.z, r: p.blastR || p.size, color: p.color, kind: p.style }); return true;
    }
    return p.life <= 0 || Math.hypot(p.x, p.z) > 26;
  }
  // v1.49 (Aaron: "no one should be able to harm her while they're active unless they use their ult"): Mahje's Barrier Bubble, Barrier Dome
  // and Fortress of the Qahri stop everything. An ultimate shatters them the moment it comes out, and then lands as usual
  barrierUp(o) { return !!o && (o.buffs.some(b => b.id === 'dome' || b.id === 'fortress') || this.walls.some(w => w.b && w.who === o)); }
  breakBarrier(o) {
    o.buffs = o.buffs.filter(b => b.id !== 'dome' && b.id !== 'fortress'); this.walls = this.walls.filter(w => !(w.b && w.who === o));
    this.emit({ t: 'bubblePop', x: o.x, y: o.y + o.H * .6, z: o.z }); this.emit({ t: 'announce', text: 'BARRIER BROKEN!' });
  }
  barrierStop(o, x, z, near) {   // what a stopped hit looks like
    if (this.barrierTold !== o || this.frame - (this.barrierAt || -999) > 600) { this.barrierTold = o; this.barrierAt = this.frame; this.emit({ t: 'announce', text: 'ONLY AN ULTIMATE BREAKS THE BARRIER', s: 1 - o.side, quiet: true }); }
    this.emit({ t: 'ward', s: o.side, kind: 'barrier', color: '#ff6ec7', x: o.x - x * .95, y: o.y + o.H * .6, z: o.z - z * .95, dx: x, dz: z });
    if (near) this.hitstop = Math.max(this.hitstop, 3);
  }
  resolveHit(f, o, m, g, isProj, projDir, opts = {}) {
    if (o.state === 'ko' || o.state === 'out' || o.state === 'getup' || o.state === 'thrown' || o.state === 'vanishRec') return null;
    if (!opts.scripted && this.parrying(o)) return this.parryAll(o, f, m);   // v1.54 Malachai
    if (o.inv > 0) { if (o.kit?.passive?.counterData && !opts.scripted) this.evaded(o); return null; }
    if (o.state === 'down' && m.h !== 'low' && !opts.scripted) return null;
    if (o.state === 'launched' && o.juggles >= 7 && !opts.scripted) return null;
    const crouching = (o.crouch && (o.state === 'stand')) || (o.state === 'attack' && ['lowjab', 'sweep'].includes(o.move));
    if (m.h === 'high' && crouching && !o.airborne && !opts.scripted) { if (!isProj) f.hitDone = true; return null; }
    const gx = g ? g.fx : Math.sin(f.yaw), gz = g ? g.fz : Math.cos(f.yaw);
    const dirX = projDir ? projDir.x : gx, dirZ = projDir ? projDir.z : gz;
    if (!isProj) f.hitDone = true;
    if (!opts.scripted && this.barrierUp(o)) { this.barrierStop(o, dirX, dirZ, !isProj); if (!isProj && !f.airborne) { f.vx = -dirX * 1.5; f.vz = -dirZ * 1.5; } return 'ward'; }
    const OM = o.M || this.mods(o), FM = f.M || this.mods(f);
    // ---- v1.29.0 wards and hidden palm blocks: absorbed, no damage, the move carries on
    if (!opts.scripted && o.state === 'attack' && m.h !== 'throw') {
      const om = o.moves[o.move], S0 = o.fs ? o.fs[0] : 0, A0 = o.fs ? o.fs[1] : 0;
      const ward = om?.ward && o.mf >= S0 && o.mf <= S0 + A0 ? om.ward : om?.palmBlock && o.mf <= S0 ? { kind: 'palms', color: '#b07aff', push: 1.5 } : null;
      if (ward) {
        this.emit({ t: 'ward', s: o.side, kind: ward.kind, color: ward.color, x: o.x - dirX * .7, y: o.y + o.H * .6, z: o.z - dirZ * .7, dx: dirX, dz: dirZ });
        const gk = o.kit?.gauge; if (gk?.onCounter && ward.kind !== 'palms') this.addGauge(o, gk.onCounter * .5);
        if (!isProj && !f.airborne) { f.vx = -dirX * ward.push; f.vz = -dirZ * ward.push; if (ward.kind !== 'palms') { f.state = 'hit'; f.hitstun = 16; f.t = 0; f.move = null; f.hitHeight = 'mid'; } }
        this.hitstop = Math.max(this.hitstop, 4);
        return 'ward';
      }
    }
    // ---- counter stances
    if (!opts.scripted && o.state === 'attack' && !o.counterFired) {
      const om = o.moves[o.move];
      if (om?.counter && o.mf >= om.counter.from && o.mf <= om.counter.to + Math.round(6 * ((OM.counterMul || 1) - 1)) && m.h !== 'throw') {
        const tr = om.counter.trigger;
        const canProj = om.projCounter || tr === 'any';
        if (!isProj || canProj) {
          if (om.armorCounter) { o.hp -= Math.round((m.dmg || 40) * .3); }
          this.triggerCounter(o, f, om, m);
          return 'counter';
        }
      }
    }
    // ---- blocking
    const canGuard = (o.state === 'stand' || o.state === 'block') && !OM.noGuard && o.db.petrify <= 0;
    if (canGuard && o.guarding && !o.airborne && !opts.unblockable) {
      let ok = true;
      if (m.h === 'low' && !o.crouch) ok = false;
      if (m.h === 'over' && o.crouch) ok = false;
      if (m.h === 'mid' && o.crouch) ok = false;
      if (ok) {
        const fearK = 1 + o.db.fear / 100;
        let chip = Math.round((m.dmg || 40) * f.powr * (m.cost ? .2 : .06) * fearK * (m.guardBreak ? 3 : 1) * (m.chipMul || 1));
        if (m.unblockableChip) chip = Math.round((m.dmg || 40) * f.powr * m.unblockableChip);
        o.hp = Math.max(1, o.hp - chip * OM.defense);
        o.state = 'block'; o.t = 0; o.hitstun = Math.round((m.bs || 12) + o.db.fear / 10 + (m.guardBreak ? 12 : 0)); o.vx = dirX * (m.push || 1) * .9; o.vz = dirZ * (m.push || 1) * .9;
        o.ki = Math.min(o.maxKi, o.ki + 2); f.ki = Math.min(f.maxKi, f.ki + 1.5); o.earned = (o.earned || 0) + 2; f.earned = (f.earned || 0) + 1.5;
        // perfect block / block gauges
        const perfect = o.guardStart !== undefined && o.frame - o.guardStart <= 8;
        const gk = o.kit?.gauge;
        if (gk?.onPerfect && perfect) { this.addGauge(o, gk.onPerfect); this.emit({ t: 'perfect', s: o.side, x: o.x, y: o.y + o.H * .6, z: o.z }); }
        if (gk?.onBlock) this.addGauge(o, gk.onBlock);
        if (o.kit?.passive?.counterData) this.addGauge(o, 8);
        this.hitstop = Math.max(this.hitstop, 4);
        this.emit({ t: 'hit', a: f.side, d: o.side, blocked: true, pow: (m.pow || 1) * .8, limb: isProj ? null : m.limb, x: o.x - dirX * o.radius, y: o.y + o.H * (m.h === 'low' ? .2 : .65), z: o.z - dirZ * o.radius, dx: dirX, dz: dirZ, color: f.aura, move: m.anim, style: m.style, blade: !isProj && !!m.blade });
        return 'block';
      }
    }
    // ---- armor (move armor / buff armor / Shinichi's Numb against light hits)
    const lightHit = (m.pow || 1) < 1 && !['launch', 'blow', 'spike'].includes(m.eff);
    const numb = o.kit?.passive?.numb && !(o.db.suppress > 0) && lightHit && (o.state === 'attack' || o.state === 'stand');
    const moveArmor = o.state === 'attack' && o.armorHits > 0 && o.mf <= (o.fs ? o.fs[0] + o.fs[1] : 99);
    if (!opts.scripted && m.h !== 'throw' && (moveArmor || OM.armor > 0 || numb) && !(m.qahr) && !m.oneBar) {
      if (moveArmor) o.armorHits--;
      const dmg = Math.round((m.dmg || 40) * f.powr * (numb ? 1 : .5) * OM.defense);
      o.hp -= dmg; o.flash = 8; o.sinceHit = 0;
      if (o.kit?.passive?.numb) o.injury = Math.min(100, o.injury + dmg / 8);
      if (o.kit?.gauge?.onHurt) this.addGauge(o, o.kit.gauge.onHurt);
      this.hitstop = Math.max(this.hitstop, 5);
      this.emit({ t: 'hit', a: f.side, d: o.side, armor: true, pow: 1, x: o.x, y: o.y + o.H * .6, z: o.z, dx: dirX, dz: dirZ, color: '#ffffff', move: m.anim });
      if (o.hp <= 0) this.lethal(o);
      return 'armor';
    }
    // ---- damage
    const counter = o.state === 'attack' && o.mf <= (o.fs ? o.fs[0] : 0);
    const victimInCombo = HURT.has(o.state) && o.state !== 'block';
    if (!victimInCombo) { f.combo = 0; f.comboDmg = 0; }
    const scale = m.noScale ? 1 : Math.max(opts.scripted ? .6 : .3, 1 - (opts.scripted ? .05 : .085) * f.combo);
    let dmg = (m.dmg || 0) * f.powr * FM.powr * scale * (counter ? 1.25 : 1) * (o.state === 'down' ? .5 : 1) * (opts.useMul || f.useMul || 1);
    if (m.blade) dmg *= FM.bladeDmg;
    if (m.kani && f.kit?.overflowNotKani && f.transformT && f.tf) dmg /= Math.max(1.15, f.tf.powr || 1);   // v1.29.0 Rai: Overflow lifts everything except his Kani
    if (isProj || m.push || m.crush) dmg *= FM.kaniDmg * (f.transformT ? (f.tf?.kaniDmg || 1) : 1);
    if (f.kit?.passive?.lowHpTarget && o.hp / o.maxHp < f.kit.passive.lowHpTarget.below) dmg *= f.kit.passive.lowHpTarget.dmg;
    if (m.markBonus && o.db.mark > 0) dmg *= 1.25;
    if ((m.shadow || opts.shadow) && o.db.corruption >= 100) dmg *= 1.25;
    if (f.transformT && f.kit?.transform?.powr) { /* included via buff mods */ }
    if (m.qahr || opts.qahr) { // Qahr: Kani contest (output) decides how hard it lands
      const ratio = clamp(kaniOf(f.id) / kaniOf(o.id) * (FM.qahrMul || 1), .5, 2.2);
      dmg *= ratio;
      if (o.hp / o.maxHp < .2 && ratio >= 1 && !this.training) { dmg = o.hp + 1; this.emit({ t: 'announce', text: 'QAHR — UNCONSCIOUS', big: true }); }
      this.emit({ t: 'qahr', a: f.side, x: o.x, y: o.y + o.H * .85, z: o.z, ratio });
    }
    if (m.fateSever && o.db.link > 0) { dmg *= 2.2; o.db.link = 0; this.emit({ t: 'announce', text: 'FATE SEVER' }); }
    dmg *= OM.defense;
    if (m.oneBar) dmg = this.barOf(o); if (m.exact) dmg = m.exact;   // v1.54 one whole health bar (Dante) / what he would have taken (Malachai)
    if (o.db.link > 0 && !m.fateSever) { // Rose's Link: benched teammates share the wound
      const mates = this.sides[o.side].team.filter(t => t !== o && t.hp > 1);
      if (mates.length) mates.forEach(t => { t.hp = Math.max(1, t.hp - dmg * .35); }); else dmg *= 1.15;
    }
    if (OM.reflect > 0 && !this.barrierUp(f)) { f.hp -= dmg * OM.reflect; this.emit({ t: 'reflect', s: o.side, x: f.x, y: f.y + f.H * .6, z: f.z }); }
    dmg = Math.round(dmg);
    o.hp -= dmg; f.combo++; f.comboDmg += dmg; f.comboShow = 90; o.lastHitBy = f.side; o.sinceHit = 0;
    f.ki = Math.min(f.maxKi, f.ki + (m.ki ?? 4)); o.ki = Math.min(o.maxKi, o.ki + 3); f.earned = (f.earned || 0) + (m.ki ?? 4); o.earned = (o.earned || 0) + 3;
    o.flash = 6;
    // gauges & passives
    if (f.kit?.gauge?.onHit) this.addGauge(f, f.kit.gauge.onHit);
    if (o.kit?.gauge?.onHurt) this.addGauge(o, o.kit.gauge.onHurt);
    if (o.kit?.passive?.counterData && !(o.db.suppress > 0)) this.addGauge(o, 6);
    if (o.kit?.passive?.numb) o.injury = Math.min(100, o.injury + dmg / 8);
    if (f.kit?.passive?.mark) o.db.mark = 300;
    if (f.kit?.passive?.onHitDebuff) this.applyDebuffs(f, o, { [f.kit.passive.onHitDebuff.debuff]: f.kit.passive.onHitDebuff.n });
    this.applyDebuffs(f, o, m.apply);
    if (opts.apply) this.applyDebuffs(f, o, opts.apply);
    if (m.formula) this.applyFormula(f, o);
    if (f.M?.windSlashes && m.blade && !isProj && f.frame - (f.lastWind || -99) > 20) { f.lastWind = f.frame; this.fireProjectile(f, o, { projKinds: [{ size: .22, speed: 17, dmg: 30, eff: 'none', h: 'mid', style: 'wind', color: '#9affe0' }] }, true); }
    // effects
    const push = m.push ?? 1;
    let eff = m.eff || 'none';
    if (o.airborne && eff === 'none') eff = 'pop';
    if (eff === 'spike' && !o.airborne) eff = 'launchSmall';
    if (o.kit?.passive?.ironhide && !(o.db.suppress > 0)) { if (eff === 'blow' && (m.pow || 1) < 1.8) eff = 'stagger'; if (eff === 'launchSmall') eff = 'stagger'; }
    o.guarding = false; o.charging = false;
    // v1.16 (Shun's UAT: facing after side switches): a fighter struck from behind turns to the hit, so the reaction
    // plays toward the attacker instead of a forward flinch with the back to him; the model turns over a few frames
    if (!o.airborne) { const wy = Math.atan2(f.x - o.x, f.z - o.z); let d = wy - o.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) > 1.75) o.yaw = wy; }
    const setVel = (h, v) => { o.vx = dirX * h; o.vz = dirZ * h; o.vy = v; };
    switch (eff) {
      case 'none': case 'stagger':
        o.state = 'hit'; o.t = 0; o.hitstun = (m.hs || 16) + (counter ? 6 : 0); setVel(push * (eff === 'stagger' ? 1.4 : 1), 0); o.move = null; o.hitHeight = m.h; break;
      case 'pop': o.state = 'launched'; o.t = 0; o.juggles++; setVel(push * .6, Math.max(o.vy, 4.6)); break;
      case 'launch': o.state = 'launched'; o.t = 0; o.juggles++; setVel(1.2, o.airborne ? Math.max(o.vy, 7) : 8.8); o.y = Math.max(o.y, .05); f.chaseWin = 45; break;
      case 'launchSmall': o.state = 'launched'; o.t = 0; o.juggles++; setVel(1.5, 6); o.y = .05; break;
      case 'blow': o.state = 'launched'; o.t = 0; o.juggles += 2; setVel(push * 2.1, 4.8); o.y = Math.max(o.y, .05); f.chaseWin = 40; o.blown = 30; break;
      case 'trip': o.state = 'launched'; o.t = 0; o.juggles += 3; setVel(1, 3.2); o.y = .05; break;
      case 'spike': o.state = 'launched'; o.t = 0; o.juggles++; setVel(1.5, -15); o.bounce = true; break;
    }
    if (m.qahr || opts.qahr) { if (o.state === 'hit') o.hitstun = Math.round(Math.max(o.hitstun, m.hs || 50)); }
    if (o.state !== 'attack') o.move = null;
    o.mf = 0;
    const big = (m.pow || 1);
    if (!m.noStop) this.hitstop = Math.max(this.hitstop, Math.round(3 + big * 4 + (big >= 1.4 ? 2 : 0) + (counter ? 4 : 0)));
    this.emit({ t: 'hit', a: f.side, d: o.side, blocked: false, counter, pow: big * (counter ? 1.2 : 1), dmg, combo: f.combo, limb: isProj ? null : m.limb, blood: big >= .9 || f.combo > 3, x: o.x - dirX * o.radius * .8, y: o.y + o.H * (m.h === 'low' ? .2 : m.h === 'high' ? .82 : .62), z: o.z - dirZ * o.radius * .8, dx: dirX, dz: dirZ, color: f.aura, eff, move: m.anim, style: opts.style || m.style || (m.vfx) || null, vfx: m.vfx || null, blade: !isProj && !!m.blade, heavyHit: big >= 1.3 || dmg >= 110 });
    if (o.hp <= 0) this.lethal(o);
    return 'hit';
  }
  lethal(o) {
    if (o.kit?.passive?.refuseDefeat && !o.refuseUsed && !(o.db.suppress > 0)) { o.refuseUsed = true; o.hp = 1; this.emit({ t: 'announce', text: 'REFUSE DEFEAT', big: true }); this.emit({ t: 'heal', s: o.side, x: o.x, y: o.y + o.H * .5, z: o.z }); return; }
    if (o.hp < 0) o.hp = 0;
  }
  applyFormula(f, o) {
    const all = f.M?.allFormulas;
    const run = id => {
      if (id === 'poison') this.applyDebuffs(f, o, { poison: 300 });
      if (id === 'remedy') f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .03);
      if (id === 'stimulant') this.addBuff(f, { id: 'stim', label: 'STIMULANT', dur: 240, spd: 1.12, startup: -1 }, true);
      if (id === 'pheromone') this.applyDebuffs(f, o, { confuse: 90 });
    };
    if (all) FORMULAS.forEach(x => run(x.id)); else run(FORMULAS[f.formula].id);
    this.emit({ t: 'formula', s: f.side, id: all ? 'all' : FORMULAS[f.formula].id, color: all ? '#ffffff' : FORMULAS[f.formula].color, x: o.x, y: o.y + o.H * .6, z: o.z });
  }

  // ================================================================ projectiles
  fireProjectile(f, o, m, extra) {
    const kinds = (m && m.projKinds) || PROJ[f.arch] || PROJ.striker;
    const boost = f.boosted && m && m.gaugeBoost === 'discipline' ? 1.5 : 1;
    if (f.boosted && m && m.gaugeBoost === 'discipline') f.g = 0;
    if (m && m.meteor) { // Meteor Shower: projectiles fall around the opponent
      const n = m.meteor.count + (f.M?.meteorBonus || 0) + (f.transformT ? 3 : 0);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, r = Math.random() * m.meteor.spread;
        const k = kinds[0];
        this.projectiles.push({ id: UID++, side: f.side, x: o.x + Math.cos(a) * r, y: 7 + Math.random() * 4, z: o.z + Math.sin(a) * r, vx: 0, vy: -10 - Math.random() * 4, vz: 0, size: k.size, dmg: k.dmg, eff: k.eff, h: k.h, life: 160, color: k.color || f.aura, style: k.style, delay: Math.floor(i * 3), pow: 1, apply: k.apply });
      }
      this.emit({ t: 'blast', s: f.side, x: f.x, y: f.y + f.H, z: f.z, color: kinds[0].color || f.aura });
      return;
    }
    const above = f.y > 1.5 && m && m.aboveFirst;
    for (const k of kinds) {
      if (k.from) {   // v1.29.0 telekinesis: an object already lying around, not something thrown from his hand
        const tkShot = !!m.tk, M = f.M || this.mods(f), tk = m.tk ? M.tkBoost * (f.transformT ? (f.tf?.tkBoost || 1) : 1) : 1, dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 1, up = k.from === 'above';
        this.projectiles.push({ id: UID++, side: f.side, x: up ? o.x : o.x + dx / d * 2.6, y: up ? o.y + 5.2 : o.y + o.H * .5, z: up ? o.z : o.z + dz / d * 2.6, vx: up ? 0 : -dx / d * k.speed, vy: up ? -k.speed : 0, vz: up ? 0 : -dz / d * k.speed, size: k.size, dmg: Math.round(k.dmg * tk), eff: k.eff, h: k.h, life: up ? 60 : 34, color: k.color, style: k.style, fall: up, pow: 1.3, tk: tkShot });
        continue;
      }
      const yaw = f.yaw + (k.spread || 0);
      let dx = Math.sin(yaw), dz = Math.cos(yaw), dy = 0;
      if (above) { const tx = o.x - f.x, ty = (o.y + o.H * .5) - f.y, tz = o.z - f.z, d = Math.hypot(tx, ty, tz) || 1; dx = tx / d; dy = ty / d; dz = tz / d; }
      const sp = k.speed || 14, kd = (f.transformT && f.tf?.kaniDmg) || 1;
      this.projectiles.push({ tk: !!(m && m.tk), id: UID++, side: f.side, x: f.x + dx * .7, y: k.ground ? .35 : f.y + (above ? 0 : f.H * .58), z: f.z + dz * .7, vx: dx * sp, vy: dy * sp, vz: dz * sp, size: k.size * (boost > 1 ? 1.4 : 1), dmg: Math.round(k.dmg * boost * kd), eff: boost > 1 ? 'blow' : k.eff, h: k.h, life: k.life || 150, color: k.color || f.aura, style: k.style || 'kani', ground: !!k.ground, home: k.home || 0, kani: !!m?.kani, pow: (k.size > .3 ? 1.4 : 1) * boost, apply: k.apply, pierce: !!k.pierce, shadow: m?.shadow, delay: k.delay || 0, fake: !!k.fake, boom: k.boom || 0, smash: !!k.smash, guardBreak: !!k.guardBreak, melt: !!k.melt, circ: k.circ ? { ...k.circ, sp } : null, big: (m && m.cost) || 0 });
    }
    if (!extra || m.gun) this.emit({ t: 'blast', big: (m && m.pow || 1) >= 1.4, s: f.side, x: f.x, y: f.y + f.H * .58, z: f.z, color: kinds[0]?.color || f.aura, gun: !!(m && m.gun), small: !!(m && (m.quiet || m.sliceFx || m.fingertip)) });
  }
  deflectProjectiles(f, radius, reflect = false) {
    for (const p of this.projectiles) if (p.side !== f.side && !p.orb && !p.dead && Math.hypot(p.x - f.x, p.z - f.z) < radius) {
      if (reflect && p.style !== 'meteor') this.reflectProjectile(f, p); else { p.dead = true; this.emit({ t: 'deflect', s: f.side, x: p.x, y: p.y, z: p.z }); }
    }
  }
  // v1.02: send a projectile back at the fighter who threw it (it now belongs to the deflector)
  reflectProjectile(f, p) {
    const tgt = this.f(1 - f.side), sp = Math.hypot(p.vx, p.vy, p.vz) * MOVE_FD.deflect.speedUp || 14;
    const tx = tgt.x - p.x, ty = (tgt.y + tgt.H * .55) - p.y, tz = tgt.z - p.z, d = Math.hypot(tx, ty, tz) || 1;
    p.side = f.side; p.vx = tx / d * sp; p.vy = ty / d * sp * .5; p.vz = tz / d * sp; p.life = 140; p.hitOnce = false; p.home = 0; p.reflected = true;
    if (f.state === 'stand' || f.state === 'block') { f.state = 'stand'; f.t = 0; }
    this.addGauge && this.addGauge(f, 6);
    this.emit({ t: 'deflect', s: f.side, x: p.x, y: p.y, z: p.z, reflect: true, color: p.color });
  }
  cancelsTk(o) { return o.id === 'nico'; }
  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.delay > 0) { p.delay--; continue; }
      if (p.orb) { if (p.dead || this.updateOrb(p)) { p.dead = true; this.emit({ t: 'projEnd', id: p.id, orb: true, x: p.x, y: p.y, z: p.z }); this.projectiles.splice(this.projectiles.indexOf(p), 1); i = Math.min(i, this.projectiles.length); } continue; }
      const o = this.f(1 - p.side), f = this.f(p.side);
      if (p.circ) {   // Vasta, Infernal Orbit: rides round him until its own moment comes, then goes for the other fighter. Knock him down and they go out
        const c = p.circ, a = this.frame * .11 + c.i / c.n * Math.PI * 2; c.wait--;
        if (['launched', 'down', 'ko', 'out', 'thrown', 'grabbed'].includes(f.state)) p.dead = true;
        p.x = f.x + Math.cos(a) * c.r; p.z = f.z + Math.sin(a) * c.r; p.y = f.y + f.H * (.55 + .14 * Math.sin(a * 2 + c.i)); p.vx = p.vy = p.vz = 0;
        if (c.wait <= 0 && o.state !== 'out') { const tx = o.x - p.x, ty = o.y + o.H * .5 - p.y, tz = o.z - p.z, d = Math.hypot(tx, ty, tz) || 1; p.vx = tx / d * c.sp; p.vy = ty / d * c.sp; p.vz = tz / d * c.sp; p.circ = null; this.emit({ t: 'blast', s: f.side, x: p.x, y: p.y, z: p.z, color: p.color, small: true }); }
      }
      if (p.home && !p.circ && o.state !== 'out') {
        const tx = o.x - p.x, tz = o.z - p.z, d = Math.hypot(tx, tz) || 1; const sp = Math.hypot(p.vx, p.vz);
        p.vx += (tx / d * sp - p.vx) * .02 * p.home; p.vz += (tz / d * sp - p.vz) * .02 * p.home;
      }
      p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; p.life--;
      let dead = p.life <= 0 || Math.hypot(p.x, p.z) > 30 || ((p.style === 'meteor' || p.fall) && p.y <= 0)
        || ((p.style === 'fire' || VFIRE.has(p.style)) && this.zones.some(z => z.effect === 'airless' && z.side !== p.side && Math.hypot(p.x - z.x, p.z - z.z) < z.r));   // Fukai: a flame with no air goes out
      // v1.30.3 (Aaron): telekinesis does not work on Nico. His Cancel switches it off: the rubble just drops dead in front of him
      if (p.tk && this.cancelsTk(o) && Math.hypot(p.x - o.x, p.y - o.y - o.H * .5, p.z - o.z) < o.radius + p.size + .75) { dead = true; p.dead = true; this.emit({ t: 'tkCancel', s: o.side, x: p.x, y: p.y, z: p.z }); }
      if (o.M?.deflect && Math.hypot(p.x - o.x, p.z - o.z) < 1.4) { dead = true; this.emit({ t: 'deflect', s: o.side, x: p.x, y: p.y, z: p.z }); }
      for (const w of this.walls) if (w.side !== p.side) { const rx = p.x - w.x, rz = p.z - w.z; if (w.b) { if (Math.hypot(rx, rz) < w.b + p.size && p.y < 2.6) { dead = true; this.emit({ t: 'deflect', s: w.side, x: p.x, y: p.y, z: p.z }); } continue; } const along = rx * w.nx + rz * w.nz, lat = Math.abs(rx * w.nz - rz * w.nx); if (Math.abs(along) < .3 + p.size && lat < w.w / 2) { dead = true; this.emit({ t: 'deflect', s: w.side, x: p.x, y: p.y, z: p.z }); } }
      if (!p.fake) for (const q of this.projectiles) if (q !== p && !q.orb && !q.fake && q.side !== p.side && !q.dead && !(q.delay > 0) && Math.hypot(q.x - p.x, q.z - p.z) < p.size + q.size + .1 && Math.abs(q.y - p.y) < 1) {
        const even = !!p.smash === !!q.smash; if (even || p.smash) q.dead = true; if (even || q.smash) dead = true; this.emit({ t: 'clash', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, color: p.color });
      }
      if (!dead && !p.dead) {
        const dx = o.x - p.x, dz = o.z - p.z;
        const yIn = p.y > o.y - .2 && p.y < o.y + o.H * (o.crouch && o.state === 'stand' ? .6 : 1) + .1;
        const touching = !p.fake && Math.hypot(dx, dz) < o.radius + p.size && yIn && !p.hitOnce;
        if (touching && o.state === 'stand' && o.guarding && o.frame - (o.guardStart ?? -99) <= MOVE_FD.deflect.window && p.style !== 'meteor' && !p.melt) { this.reflectProjectile(o, p); continue; }
        if (touching) {
          const sp = Math.hypot(p.vx, p.vz) || 1;
          const m = { dmg: p.dmg, h: p.h, eff: p.eff, push: 2.5, hs: 22, bs: 14, pow: p.pow, ki: 5, kani: p.kani, anim: 'blast', apply: p.apply, shadow: p.shadow, style: p.style, guardBreak: p.guardBreak };
          const dir = sp > .5 ? { x: p.vx / sp, z: p.vz / sp } : { x: Math.sin(f.yaw), z: Math.cos(f.yaw) };
          const res = this.resolveHit(f, o, m, null, true, dir);
          if (res) { if (p.pierce) p.hitOnce = true; else dead = true; if (p.boom) p.boomHit = true; }
        }
      }
      if (dead && p.boom && !p.dead) {   // Explosive Burst: it goes off wherever it stops, and stepping aside at the last moment is not far enough
        this.emit({ t: 'burst', s: p.side, x: p.x, y: p.y, z: p.z, r: p.boom, color: p.color, dur: 14, ground: false, big: false });
        const ox = o.x - p.x, oz = o.z - p.z, od = Math.hypot(ox, oz) || 1;
        if (!p.boomHit && od < p.boom + o.radius && o.y < p.y + p.boom && o.state !== 'out') this.resolveHit(f, o, { dmg: Math.round(p.dmg * .6), h: 'mid', eff: 'stagger', push: 3, hs: 22, bs: 16, pow: 1.3, ki: 3, kani: p.kani, anim: 'burst', style: p.style }, null, true, { x: ox / od, z: oz / od });
      }
      if (dead || p.dead) { this.emit({ t: 'projEnd', id: p.id, x: p.x, y: p.y, z: p.z, color: p.color, pow: p.pow, style: p.style }); this.projectiles.splice(i, 1); }
    }
  }

  // ================================================================ zones, traps, walls, orbits, decoys
  spawnZone(f, o, z) {
    const at = z.at === 'opponent' ? { x: o.x, z: o.z } : z.at === 'front' ? { x: f.x + Math.sin(f.yaw) * 1.6, z: f.z + Math.cos(f.yaw) * 1.6 } : { x: f.x, z: f.z };
    this.zones.push({ id: UID++, side: f.side, x: at.x, z: at.z, r: z.radius, t: z.dur, max: z.dur, effect: z.effect, strength: z.strength * ((z.effect === 'slow' && f.M?.slowMul) ? 1 : 1), color: z.color, follow: z.at === 'self' && z.effect !== 'heal' });
    this.emit({ t: 'zone', s: f.side, effect: z.effect, color: z.color });
  }
  spawnTrap(f, o, tr) {
    const n = tr.count || 1;
    for (let i = 0; i < n; i++) {
      let x = tr.at ? tr.at.x : o.x, z = tr.at ? tr.at.z : o.z;
      if (tr.behindTarget) { x = o.x - Math.sin(o.yaw) * 1.2; z = o.z - Math.cos(o.yaw) * 1.2; }
      if (n > 1 && tr.spread) { const a = (i / n) * Math.PI * 2; x += Math.cos(a) * tr.spread * (i ? 1 : 0); z += Math.sin(a) * tr.spread * (i ? 1 : 0); }
      this.traps.push({ id: UID++, side: f.side, x, z, delay: (tr.delay || 20) + (tr.spreadT || 0) * i, radius: tr.radius, dmg: tr.dmg * (f.M?.trapBoost || 1), eff: tr.eff, stun: tr.stun || 0, apply: tr.apply, style: tr.style, hidden: !!tr.hidden, arm: tr.hidden ? (tr.arm || 300) : 1, script: tr.script || null });
    }
  }
  updateWorld() {
    // zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t--;
      const owner = this.f(z.side), opp = this.f(1 - z.side);
      if (z.follow) { z.x = owner.x; z.z = owner.z; }
      const inside = (u) => Math.hypot(u.x - z.x, u.z - z.z) < z.r + u.radius * .5;
      if (z.effect === 'heat' && z.t % 12 === 0 && owner.hp > 1 && owner.state !== 'out') owner.hp = Math.max(1, owner.hp - owner.maxHp * .0022);   // Overheat Zone burns the one who lit it too
      if (z.effect === 'heal' && inside(owner) && owner.hp > 0) owner.hp = Math.min(owner.maxHp, owner.hp + owner.maxHp * .0008 * z.strength);
      if (opp.state !== 'out' && inside(opp)) {
        if (z.effect === 'slow') { opp.db.slow = Math.max(opp.db.slow, 8); opp.db.slowStr = Math.min(opp.db.slowStr, z.strength / (owner.M?.slowMul || 1)); }
        if (z.effect === 'airless') { opp.db.slow = Math.max(opp.db.slow, 8); opp.db.slowStr = Math.min(opp.db.slowStr, z.strength); if (opp.state === 'charge') { opp.state = 'stand'; opp.t = 0; opp.charging = false; } }
        if (z.effect === 'heat' && z.t % 12 === 0 && opp.hp > 1 && !this.barrierUp(opp) && !this.parrying(opp)) { opp.hp = Math.max(1, opp.hp - opp.maxHp * .0075 * z.strength); this.emit({ t: 'heat', x: opp.x, y: opp.y + opp.H * .5, z: opp.z, color: z.color }); }
        if (z.effect === 'poison' && opp.db.poison <= 0) { opp.db.poison = 300; opp.db.poisonStr = .55 * z.strength; }   // v1.58 Amber: Michelle's mist poisons on touch, 5 seconds, a slow 2% a second; stay in it (or walk back in) and a new dose starts when the last one is done
        if (z.effect === 'link') opp.db.link = Math.max(opp.db.link, 60);
        if (z.effect === 'pull') { const d = Math.hypot(opp.x - z.x, opp.z - z.z) || 1; opp.x -= (opp.x - z.x) / d * z.strength * DT; opp.z -= (opp.z - z.z) / d * z.strength * DT; }
        if (z.effect === 'prison') { opp.db.slow = Math.max(opp.db.slow, 8); opp.db.slowStr = Math.min(opp.db.slowStr, z.strength); const d = Math.hypot(opp.x - z.x, opp.z - z.z); if (d > z.r * .8) { opp.x = z.x + (opp.x - z.x) / d * z.r * .8; opp.z = z.z + (opp.z - z.z) / d * z.r * .8; } }
      }
      if (z.t <= 0) this.zones.splice(i, 1);
    }
    // traps
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      if (tr.delay > 0) { tr.delay--; if (tr.delay === 0 && !tr.hidden) this.emit({ t: 'trapFire', s: tr.side, x: tr.x, z: tr.z, style: tr.style }); continue; }
      const owner = this.f(tr.side), opp = this.f(1 - tr.side);
      const d = Math.hypot(opp.x - tr.x, opp.z - tr.z);
      if (d < tr.radius + opp.radius && opp.y < 1.2 && opp.state !== 'out') {
        if (tr.hidden) this.emit({ t: 'trapFire', s: tr.side, x: tr.x, z: tr.z, style: tr.style });
        const res = this.resolveHit(owner, opp, { dmg: tr.dmg, h: 'mid', eff: tr.eff, push: 1, hs: tr.stun || 24, bs: 14, pow: 1.3, ki: 3, anim: 'trap', apply: tr.apply, shadow: true, style: tr.style, script: tr.script }, null, true, { x: 0, z: 0 });
        if (res === 'hit' && tr.stun) { opp.state = 'hit'; opp.hitstun = Math.max(opp.hitstun, tr.stun); }
        if (res === 'hit' && tr.script) this.enterRush(owner, opp, tr.script);
        this.traps.splice(i, 1); continue;
      }
      tr.arm--; if (tr.arm <= 0) this.traps.splice(i, 1);
    }
    // walls
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i]; w.t--;
      const opp = this.f(1 - w.side);
      if (w.b) {   // a bubble: stays on its owner, keeps the other fighter outside all the way round, bursts when she is hit or steps out
        const f = this.f(w.side); if (f !== w.who || ['hit', 'launched', 'down', 'ko', 'thrown', 'grabbed', 'stagger', 'crumple'].includes(f.state)) { this.walls.splice(i, 1); this.emit({ t: 'bubblePop', x: w.x, y: 1.1, z: w.z }); continue; }
        w.x = f.x; w.z = f.z; let bx = opp.x - w.x, bz = opp.z - w.z, d = Math.hypot(bx, bz); const R0 = w.b + opp.radius * .5;
        if (d < R0 && opp.y < 2.2) { if (d < .001) { bx = Math.sin(f.yaw); bz = Math.cos(f.yaw); d = 1; } opp.x = w.x + bx / d * R0; opp.z = w.z + bz / d * R0; }
        if (w.t <= 0) this.walls.splice(i, 1); continue;
      }
      const rx = opp.x - w.x, rz = opp.z - w.z; const along = rx * w.nx + rz * w.nz, lat = Math.abs(rx * w.nz - rz * w.nx);
      if (lat < w.w / 2 && Math.abs(along) < opp.radius + .1 && opp.y < 2) { const push = (opp.radius + .1) - along; opp.x += w.nx * push; opp.z += w.nz * push; }
      if (w.t <= 0) this.walls.splice(i, 1);
    }
    // orbiting blades
    for (let i = this.orbits.length - 1; i >= 0; i--) {
      const ob = this.orbits[i]; ob.t--; ob.ang += .18;
      const owner = this.f(ob.side), opp = this.f(1 - ob.side);
      if (ob.t % ob.every === 0 && Math.hypot(opp.x - owner.x, opp.z - owner.z) < ob.radius + opp.radius + .4) {
        this.resolveHit(owner, opp, { dmg: ob.dmg * (ob.both ? 1.6 : 1), h: 'mid', eff: 'none', push: 1.5, hs: 14, bs: 8, pow: .9, ki: 2, anim: 'orbit', blade: true }, null, true, { x: Math.sin(owner.yaw), z: Math.cos(owner.yaw) });
      }
      if (ob.t <= 0 || owner.state === 'out') this.orbits.splice(i, 1);
    }
    for (let i = this.decoys.length - 1; i >= 0; i--) { this.decoys[i].t--; if (this.decoys[i].t <= 0) this.decoys.splice(i, 1); }
  }

  // ================================================================ beams
  updateBeamMove(f, o, m) {
    const s = f.side, cfg = typeof m.beam === 'object' ? m.beam : DEFAULT_BEAM;
    const [fs0, fs1] = f.fs || [m.s, m.a];
    if (f.mf === fs0) { this.beams[s] = { x: f.x + Math.sin(f.yaw) * .55, y: f.y + f.H * .55, z: f.z + Math.cos(f.yaw) * .55, dx: Math.sin(f.yaw), dz: Math.cos(f.yaw), len: 0, w: cfg.w || (.55 + f.H * .12), color: cfg.color || f.aura, look: cfg.look || null, hits: 0, maxLen: cfg.len || 26 }; this.emit({ t: 'beamStart', s }); }
    const b = this.beams[s];
    if (!b) return;
    if (f.mf > fs0 && f.mf <= fs0 + fs1) {
      b.len = Math.min(b.maxLen, b.len + 2.2);
      if (cfg.cancelProj) for (const p of this.projectiles) if (p.side !== s && !p.orb) { const rx = p.x - b.x, rz = p.z - b.z; const al = rx * b.dx + rz * b.dz, lt = Math.abs(rx * b.dz - rz * b.dx); if (al > 0 && al < b.len && lt < b.w + p.size) p.dead = true; }
      if ((f.mf - fs0) % (cfg.every || 5) === 0) {
        const dx = o.x - b.x, dz = o.z - b.z; const along = dx * b.dx + dz * b.dz, lat = Math.abs(dx * b.dz - dz * b.dx);
        if (along > 0 && along < b.len + o.radius && lat < b.w + o.radius && o.y < b.y + 1.2) {
          const last = f.mf + (cfg.every || 5) > fs0 + fs1 && cfg.final !== false;
          // v1.29.0 a Concentrate being charged holds the beam off at the fingertip (AkiRa vs. Awar's Vengeance Cannon)
          const om = o.state === 'attack' ? o.moves[o.move] : null;
          if (om?.burst?.overwhelm && o.mf <= (o.fs ? o.fs[0] : om.s)) { b.len = Math.min(b.len, Math.max(.5, along - .6)); return; }
          const mm = { dmg: (cfg.dmg || m.dmg) * (f.god ? 1.15 : 1), h: 'mid', eff: last ? 'blow' : 'none', push: last ? 5 : .8, hs: 24, bs: 18, pow: last ? 2.2 : 1.1, ki: 0, cost: m.cost || 25, anim: 'beam', noScale: true, noStop: !last, beamTotal: (cfg.dmg || m.dmg) * (f.god ? 1.15 : 1) * Math.max(1, Math.ceil((fs0 + fs1 - f.mf + 1) / (cfg.every || 5))) };
          this.resolveHit(f, o, mm, null, true, { x: b.dx, z: b.dz });
          b.hits++;
          b.len = Math.min(b.len, along);
        }
      }
    }
    if (f.mf > fs0 + fs1) { this.beams[s] = null; this.emit({ t: 'beamEnd', s }); }
  }
  updateBeams() { for (let s = 0; s < 2; s++) { const f = this.f(s); if (this.beams[s] && !(f.state === 'attack' && f.moves[f.move]?.beam)) this.beams[s] = null; } }

  // ================================================================ scripted rush / cinematic supers
  enterRush(f, o, script) {
    f.state = 'rushing'; f.rushT = 0; f.rushScript = script; f.vx = f.vz = 0; f.rushAng = 0;
    o.state = 'hit'; o.hitstun = 60; o.move = null;
    this.emit({ t: 'rush', s: f.side, cinematic: !!script.cinematic, style: script.style, label: f.moves[f.move]?.label || '' });
    if (script.cinematic) this.emit({ t: 'cinematic', s: f.side, style: script.style, finisher: script.finisher });
  }
  // v1.28 Kekkushin: Malice Swarm (Shun's brief). The opener (a clean hit only - a block or whiff takes the normal
  // recovery and spawns nothing) starts a fixed schedule: three shadow doubles + the real Kekkushin form a ring around the
  // victim, the ring holds a beat, then strikes come from around the circle, each turning and knocking the victim a
  // different way, and the real one finishes and launches them out of the ring. The doubles are visuals only: every hit
  // and all the damage belong to this one move, owned by the real Kekkushin; the schedule is frame-counted in the sim, so
  // pause stops it and KO / reset / rematch (state change) end it.
  updateSwarm(f, o, sc) {
    const W = sc.swarm, t = ++f.rushT;
    if (t === 1) {
      // ring centre: the victim, pulled in from the arena edge so no double stands outside the arena or behind geometry
      const R = W.radius, lim = ARENA_R - R - .6, d = Math.hypot(o.x, o.z), k = d > lim ? lim / d : 1;
      const cx = o.x * k, cz = o.z * k, a0 = Math.atan2(f.x - cx, f.z - cz);
      f.swarm = { cx, cz, ring: W.angles.map(a => ({ x: cx + Math.sin(a0 + a) * R, z: cz + Math.cos(a0 + a) * R })), hit: -1, hitT: 0, slot: -1 };
      f.x = f.swarm.ring[0].x; f.z = f.swarm.ring[0].z;
      this.emit({ t: 'swarmRing', s: f.side, ring: f.swarm.ring, cx, cz });
    }
    const S = f.swarm; if (!S) { this.endRush(f); return; }
    if (o.dead || o.state === 'ko' || this.phase !== 'fight') { this.endSwarm(f); return; }
    // the victim is held at the centre, nudged by each hit and drifting back; it turns to look around during the reveal
    S.kx = (S.kx || 0) * .86; S.kz = (S.kz || 0) * .86;
    o.x = S.cx + S.kx; o.z = S.cz + S.kz; o.y = Math.max(0, o.y * .8); o.vx = o.vz = 0;
    if (t < W.firstHit) { const look = Math.min(W.order.length - 1, Math.floor(t / (W.firstHit / 3)) + 1), q = S.ring[look % S.ring.length]; o.yaw = Math.atan2(q.x - o.x, q.z - o.z); }
    if (o.state !== 'hit') { o.state = 'hit'; o.t = 0; } o.hitstun = 30; o.move = null;
    f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
    // the real one stalks its slot; when its turn comes it lunges in and back like the doubles
    const i = Math.floor((t - W.firstHit) / W.every), ph = (t - W.firstHit) % W.every;
    const slot0 = S.ring[0];
    if (t >= W.firstHit && i < W.order.length) {
      const sl = W.order[i];
      S.slot = sl; S.hitT = ph;
      if (sl === 0) { const lunge = ph < 5 ? ph / 5 : Math.max(0, 1 - (ph - 5) / 6); f.x = slot0.x + (o.x - slot0.x) * lunge * .55; f.z = slot0.z + (o.z - slot0.z) * lunge * .55; }
      else { f.x = slot0.x; f.z = slot0.z; }
      if (ph === 5) {
        const q = S.ring[sl], dx = o.x - q.x, dz = o.z - q.z, dl = Math.hypot(dx, dz) || 1;
        const hh = W.heights[i % W.heights.length];
        const m = { dmg: W.dmg, h: hh, eff: 'none', push: 0, hs: 30, bs: 10, pow: W.pow, ki: 3, anim: 'rush', limb: i % 2 ? 'handL' : 'handR', noStop: true };
        this.resolveHit(f, o, m, this.geom(f, o), true, { x: dx / dl, z: dz / dl }, { scripted: true, style: 'shadow', unblockable: true, shadow: true, swarmSlot: sl });
        if (o.dead) { this.endSwarm(f); return; }
        o.hitHeight = hh; o.yaw = Math.atan2(q.x - o.x, q.z - o.z) + (i % 2 ? .5 : -.5);   // turned toward the one that hit, twisted
        S.kx = dx / dl * .34; S.kz = dz / dl * .34;
        this.emit({ t: 'swarmHit', s: f.side, slot: sl, n: i, x: o.x, y: o.y + o.H * (hh === 'high' ? .85 : hh === 'low' ? .3 : .6), z: o.z });
      }
    }
    const finAt = W.firstHit + W.order.length * W.every + W.finGap;
    if (t > finAt - W.finGap && t < finAt) { const k2 = (t - (finAt - W.finGap)) / W.finGap; f.x = slot0.x + (o.x - slot0.x) * k2 * .62; f.z = slot0.z + (o.z - slot0.z) * k2 * .62; }
    if (t === finAt - W.finGap + 1) this.emit({ t: 'swarmFinish', s: f.side });
    if (t === finAt) {
      const fin = W.fin, m = { dmg: fin.dmg, h: 'mid', eff: 'launch', push: 6, hs: 30, bs: 10, pow: fin.pow, ki: 4, anim: 'power', limb: 'handR' };
      o.state = 'hit';
      this.resolveHit(f, o, m, this.geom(f, o), true, { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, { scripted: true, unblockable: true, style: 'shadow' });
      f.chaseWin = 40;
      this.emit({ t: 'finisher', s: f.side, style: 'shadow', x: o.x, y: o.y + o.H * .5, z: o.z, color: f.aura });
    }
    if (t >= finAt + W.release) this.endSwarm(f);
  }
  endSwarm(f) { if (f.swarm) this.emit({ t: 'swarmEnd', s: f.side }); f.swarm = null; this.endRush(f); }
  endRush(f) { f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; f.rushT = 0; f.rushScript = null; f.move = null; }
  updateRush(f, o) {
    const sc = f.rushScript || DEFAULT_RUSH;
    if (sc.swarm) return this.updateSwarm(f, o, sc);
    f.rushT++;
    // v1.29.0 Tag Assault: the target is held where it stands and he runs round it, a real path step by step (no vanishing)
    const A = sc.assault, hits = sc.hits * sc.every;
    if (A) {
      if (f.rushT === 1) { f.hold = { x: o.x, z: o.z }; f.rushA0 = Math.atan2(f.x - o.x, f.z - o.z); f.rushAng = f.rushA0; }
      const n = Math.min(A.length - 1, Math.floor((f.rushT - 1) / sc.every)), ph = ((f.rushT - 1) % sc.every + 1) / sc.every;
      const at = i => f.rushA0 + (i < 0 ? 0 : A[i][3]), from = at(n - 1), to = at(n), e = f.rushT > hits ? 1 : Math.min(1, ph / .7);
      f.rushAng = from + (to - from) * e;
      const r = f.radius + o.radius + .22 + Math.sin(e * Math.PI) * .5;
      o.x = f.hold.x; o.z = f.hold.z; o.y = Math.max(0, o.y * .8);
      f.x = o.x + Math.sin(f.rushAng) * r; f.z = o.z + Math.cos(f.rushAng) * r; f.yaw = Math.atan2(o.x - f.x, o.z - f.z); this.clampArena(f);
      f.assault = { anim: A[n][0], n, k: f.rushT > hits ? 1 : ph };
    }
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    if (!sc.ranged && !A) { // hold victim in front of the attacker
      o.x = f.x + fx * (f.radius + o.radius + .25); o.z = f.z + fz * (f.radius + o.radius + .25);
      o.y = sc.aerial ? Math.min(2.4, o.y + .06) : Math.max(0, o.y * .8);
      if (sc.aerial) f.y = Math.max(f.y, o.y - .1);
    }
    o.state = 'hit'; o.hitstun = 30; o.vx = o.vz = 0;
    const end = sc.hits * sc.every;
    if (f.rushT % sc.every === 0 && f.rushT <= end) {
      if (sc.teleport && f.rushT < end) { // reappear around the target between hits
        f.rushAng += 2.1; const r = f.radius + o.radius + .3;
        const from = { x: f.x, y: f.y, z: f.z };
        f.x = o.x - Math.sin(f.rushAng) * r; f.z = o.z - Math.cos(f.rushAng) * r; f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
        this.clampArena(f);
        this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura, quiet: true });
      }
      const hitN = f.rushT / sc.every;
      const style = sc.style === 'elements' ? ['fire', 'water', 'earth', 'wind'][(hitN - 1) % 4] : sc.style;
      const m = { dmg: sc.dmg, h: 'mid', eff: 'none', push: 0, hs: 30, bs: 10, pow: 1.0, ki: 3, anim: 'rush', blade: !!sc.blade, limb: sc.kicks && hitN % 3 === 0 ? 'ftR' : (hitN % 2 ? 'handL' : 'handR'), noStop: !!sc.cinematic && hitN % 3 !== 0 };
      if (A) { const h = A[(hitN - 1) % A.length]; m.limb = h[1]; m.h = h[2]; m.noStop = hitN % 4 !== 0; }
      this.resolveHit(f, o, m, this.geom(f, o), true, { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, { scripted: true, style, unblockable: true, shadow: sc.style === 'shadow' });
    }
    const finAt = end + (sc.cinematic ? 12 : 8);
    if (f.rushT === finAt) {
      if (sc.fin?.behind || sc.endBehind) this.teleportAround(f, o, 'behind');
      const fin = Object.assign({ dmg: 70, eff: 'blow', pow: 1.9 }, sc.fin);
      const m = { dmg: fin.dmg, h: 'mid', eff: fin.eff, push: 5, hs: 30, bs: 10, pow: fin.pow, ki: 4, anim: fin.anim || 'power', blade: !!fin.blade, limb: 'handR', qahr: !!fin.qahr };
      o.state = 'hit';
      this.resolveHit(f, o, m, this.geom(f, o), true, { x: Math.sin(f.yaw), z: Math.cos(f.yaw) }, { scripted: true, unblockable: true, style: sc.style, qahr: !!fin.qahr });
      f.chaseWin = 40; f.assault = null;
      this.emit({ t: 'finisher', s: f.side, style: sc.finisher || 'explosion', x: o.x, y: o.y + o.H * .5, z: o.z, color: f.aura });
    }
    if (f.rushT >= finAt + 12) { f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; f.rushT = 0; f.rushScript = null; f.move = null; }
  }

  // ================================================================ throws & command grabs
  beginThrow(f, o, m) {
    // a character's universal throw can have its own style (Rai: MMA double-leg takedown, Amber 2026-12-11)
    // v1.16 a form may throw its own way (Rai's Overflow forms: an upright paired throw instead of the MMA shoot)
    const tstyle = f.transformT && f.tf && 'throwStyle' in f.tf ? f.tf.throwStyle : f.kit?.throwStyle;
    const gr = (m && m.grab) || { dmg: 120, breakable: true, style: tstyle };
    o.thrownStyle = gr.style || null;
    f.state = 'throwing'; f.throwT = 0; f.t = 0; o.state = 'thrown'; o.t = 0; o.breakWin = gr.breakable ? 12 : 0; o.vx = o.vy = o.vz = 0;
    f.grab = gr; f.grabLabel = m?.label || 'Throw';
    this.emit({ t: 'grab', a: f.side, label: m?.label, command: !gr.breakable });
  }
  updateThrow(f, o) {
    f.throwT++;
    const gr = f.grab || { dmg: 120 };
    if (o.state !== 'thrown') { if (f.throwT > 14) { f.state = 'stand'; f.t = 0; } return; }
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    const air = gr.style === 'air';
    const k = Math.max(0, Math.min(1, (f.throwT - 8) / 16));
    const front = f.radius + o.radius + .15, back = -(f.radius + o.radius + .6);
    let d = (gr.style === 'knee' || gr.style === 'coil' || gr.style === 'slams') ? front : gr.style === 'takedown' ? front : front + (back - front) * k;
    o.x = f.x + fx * d; o.z = f.z + fz * d; o.y = air ? Math.sin(k * Math.PI) * 3.2 : gr.style === 'knee' ? 0 : Math.sin(k * Math.PI) * (f.H * .9);
    o.throwK = null; o.takedownK = null;
    if (gr.style === 'takedown') {
      // MMA double-leg: level change and shoot (0-6), drive through the hips (6-18) - both travel forward - and finish
      // on top as the opponent's back hits the mat (24). The victim stays on the floor; the clips carry the bodies.
      const T = f.throwT, drive = Math.max(0, Math.min(1, (T - 5) / 14));
      if (T > 5 && T <= 19) { f.x += fx * .03; f.z += fz * .03; }
      d = front - .1 + drive * .45; o.x = f.x + fx * d; o.z = f.z + fz * d; o.y = 0;
      o.takedownK = Math.min(1, T / 24);
    }
    if (!air && !gr.style) {
      // v1.09 standard throw as a real over-the-shoulder throw (Aaron: "the grappling was very AI"): clinch and pull the
      // body in tight (frames 0-7), load (the victim comes off the floor slowly), then over the top and a fast drop onto
      // the back behind the thrower (gravity, not a float). throwK drives the victim's flip in the renderer.
      const T = f.throwT, clinch = Math.min(1, T / 7), u = Math.max(0, Math.min(1, (T - 7) / 17));
      const sh = u < .55 ? (1 - (1 - u / .55) ** 2) * .5 : .5 + ((u - .55) / .45) ** 2 * .5;   // ease out up, ease in down
      const close = front - .22 * clinch;
      d = T < 7 ? close : close + (back - close) * (sh < .5 ? sh * .7 : .35 + (sh - .5) * 1.3);
      o.x = f.x + fx * d; o.z = f.z + fz * d; o.y = T < 7 ? .04 * clinch : Math.sin(sh * Math.PI) * (f.H * .98) * (1 - Math.max(0, sh - .5) * .25);
      o.throwK = T < 7 ? 0 : sh;
    }
    if (air) f.y = Math.max(0, o.y - .3);
    o.yaw = f.yaw + Math.PI;
    if (gr.style === 'slams' && (f.throwT === 12 || f.throwT === 18)) { this.emit({ t: 'land', x: o.x, z: o.z, heavy: true }); this.hitstop = 4; }
    if (f.throwT === 24) {
      o.y = 0; f.y = 0;
      const mul = (f.M?.grabMul || 1) * (f.transformT ? (f.tf?.grabMul || 1) : 1);
      const dmg = Math.round((gr.dmg || 120) * f.powr * (f.M?.powr || 1) * mul * (o.M?.defense || 1));
      o.hp -= dmg; o.state = 'down'; o.t = 0; o.lastHitBy = f.side; o.sinceHit = 0;
      if (gr.heal) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * gr.heal);
      f.combo = 1; f.comboDmg = dmg; f.comboShow = 90; f.ki = Math.min(f.maxKi, f.ki + 10);
      this.hitstop = 10;
      this.emit({ t: 'hit', a: f.side, d: o.side, blocked: false, pow: 1.8, dmg, combo: 1, blood: true, x: o.x, y: .3, z: o.z, dx: -fx, dz: -fz, color: f.aura, eff: 'slam', move: 'throw' });
      this.emit({ t: 'land', x: o.x, z: o.z, heavy: true });
      if (o.hp <= 0) this.lethal(o);
    }
    if (f.throwT >= 36) { f.state = 'stand'; f.t = 0; f.move = null; }
  }
  throwBreak(f, o) {
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    f.state = 'hit'; f.hitstun = 14; f.vx = -fx * 3; f.vz = -fz * 3; f.t = 0;
    o.state = 'hit'; o.hitstun = 14; o.vx = fx * 3; o.vz = fz * 3; o.t = 0; o.y = 0;
    this.emit({ t: 'break', x: (f.x + o.x) / 2, y: 1.1, z: (f.z + o.z) / 2 });
  }
  // ================================================================ DBZ mechanics
  chase(f, o) {
    if (!f.kit?.passive?.freeChase) f.ki -= 10;
    f.chaseWin = 0;
    const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 1;
    const from = { x: f.x, y: f.y, z: f.z };
    f.x = o.x - dx / d * (f.radius + o.radius + .35); f.z = o.z - dz / d * (f.radius + o.radius + .35);
    f.y = Math.max(.6, o.y + .1); f.vy = 1.5; f.vx = f.vz = 0; f.state = 'air'; f.t = 0; f.hover = 26; f.move = null;
    f.yaw = Math.atan2(dx, dz);
    o.vy = Math.max(o.vy, 2.5);
    this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura });
  }
  vanish(f, o) {
    f.ki -= 33;
    const from = { x: f.x, y: f.y, z: f.z };
    const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
    f.x = o.x - ofx * 1.05; f.z = o.z - ofz * 1.05; f.y = 0; f.vx = f.vy = f.vz = 0;
    this.clampArena(f);
    f.state = 'vanishRec'; f.t = 0; f.inv = 14; f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
    if (o.state === 'attack') o.hitDone = true;
    this.evaded(f);
    this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura, counter: true });
  }
  // ================================================================ physics
  physics(f, frozen, friction = 0, gMul = 1) {
    if (frozen) { if (f.y > 0) { f.vy -= G * DT; f.y = Math.max(0, f.y + f.vy * DT); } return; }
    if (f.y > 0 || f.vy > 0) f.vy -= G * gMul * DT;
    f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT;
    if (f.y < 0) { f.y = 0; if (f.vy < 0) f.vy = 0; }
    if (friction && f.y <= 0) { const k = Math.max(0, 1 - friction * DT); f.vx *= k; f.vz *= k; }
    if (f.blown > 0) f.blown--;
    this.clampArena(f);
  }
  // ================================================================ ring out (v1.30)
  ringEdge(f) { const R = this.ring; return (R.shape === 'square' ? Math.max(Math.abs(f.x), Math.abs(f.z)) : Math.hypot(f.x, f.z)) - R.r; }   // > 0: past the edge
  clampRing(f) {
    const R = this.ring;
    if (f.ro) { const d = Math.hypot(f.x, f.z); if (d > R.far) { const k = R.far / d; f.x *= k; f.z *= k; if (Math.hypot(f.vx, f.vz) > 2) this.emit({ t: 'ringBump', x: f.x, y: f.y + f.H * .4, z: f.z }); f.vx *= -.12; f.vz *= -.12; } return; }
    const over = this.ringEdge(f);
    // only a body that has been knocked off its feet goes over; nobody can walk, dash or roll off by accident
    if (f.state === 'launched') { if (over > 0) this.startRingOut(f); return; }
    if (over > -.35) {
      const lim = R.r - .35;
      if (R.shape === 'square') { if (Math.abs(f.x) > lim) { f.x = Math.sign(f.x) * lim; f.vx = 0; } if (Math.abs(f.z) > lim) { f.z = Math.sign(f.z) * lim; f.vz = 0; } }
      else { const d = Math.hypot(f.x, f.z), nx = f.x / d, nz = f.z / d, vn = f.vx * nx + f.vz * nz; f.x = nx * lim; f.z = nz * lim; if (vn > 0) { f.vx -= vn * nx; f.vz -= vn * nz; } }
    }
  }
  startRingOut(f) {
    const s = f.side, sp = Math.hypot(f.vx, f.vz) || 1, d = Math.hypot(f.x, f.z) || 1, k = Math.max(3.2, Math.min(7, sp));
    f.ro = { phase: 'fall', t: 0, drop: this.ring.drop }; f.vx = f.x / d * k; f.vz = f.z / d * k; f.vy = Math.max(f.vy, 2.2); f.bounce = false;   // carried clear of the stone
    const lose = this.ring.mode === 'lose' && this.phase === 'fight';
    this.emit({ t: 'ringOut', s, lose, x: f.x, y: f.y, z: f.z });
    if (!lose) return;
    const sd = this.sides[s];
    if (sd.team.some(m => m !== f && m.hp > 0)) { f.hp = 0; f.dead = true; f.buffs = []; this.phase = 'teamswap'; this.phaseT = 0; this.swapSide = s; }   // a team loses that fighter
    else { f.dead = true; this.phase = 'roundko'; this.phaseT = 0; this.winner = 1 - s; this.sides[1 - s].wins = this.winsNeeded; }   // v1.30.2 (Aaron): "Ring out costs the whole match no more rounds"
    this.slowmo = 40; this.emit({ t: 'announce', text: 'RING OUT!', sfx: 'ko', big: true });
  }
  updateRingOut(f, o) {
    const q = f.ro, drop = this.ring.drop; q.t++; f.inv = Math.max(f.inv, 2);
    if (q.phase === 'fall') {
      f.vy -= G * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; this.clampRing(f);
      if (f.y <= -drop) {
        f.y = -drop; f.vy = 0; f.vx *= .55; f.vz *= .55; q.phase = 'floor'; q.t = 0; f.t = 0; f.juggles = 0; f.state = f.dead ? 'ko' : 'down';
        this.emit({ t: 'ringLand', s: f.side, x: f.x, y: -drop, z: f.z });
        if (this.ring.mode !== 'lose' && f.hp > 0) f.hp = Math.max(1, f.hp - 25);   // the same price as a wall splat, never the last point
      }
    } else if (q.phase === 'floor') {
      if (q.t < 34) { f.x += f.vx * DT; f.z += f.vz * DT; f.vx *= .92; f.vz *= .92; this.clampRing(f); } else f.vx = f.vz = 0;   // slides to a stop on their back
      if (f.dead || this.phase !== 'fight') return;
      if (q.t === 26) { f.state = 'getup'; f.t = 0; }
      if (q.t >= 44) {   // "I'm out of the ring. Now I'm back in the ring": one leap over the edge, away from the opponent's feet
        const d = Math.hypot(f.x, f.z), k = (this.ring.r - 2.2) / d, T = 30;
        q.phase = 'back'; q.t = 0; f.state = 'air'; f.t = 0; f.jumpKind = 'fwd'; f.vx = (f.x * k - f.x) / (T * DT); f.vz = (f.z * k - f.z) / (T * DT); f.vy = drop / (T * DT) + G * T * DT / 2;
        this.emit({ t: 'ringBack', s: f.side, x: f.x, y: f.y, z: f.z });
      }
    } else {
      f.vy -= G * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
      if (f.vy < 0 && f.y <= 0) { f.y = 0; f.vx = f.vy = f.vz = 0; f.ro = null; f.jumpKind = ''; f.state = 'land'; f.landLag = 4; f.t = 0; f.inv = 14; this.emit({ t: 'land', x: f.x, z: f.z, heavy: false }); }
    }
  }
  clampArena(f) {
    if (this.ring) return this.clampRing(f);
    const r = Math.hypot(f.x, f.z);
    if (r > ARENA_R) {
      const k = ARENA_R / r;
      const speed = Math.hypot(f.vx, f.vz);
      f.x *= k; f.z *= k;
      if (f.state === 'launched' && speed > 4) {
        f.vx *= -.25; f.vz *= -.25; f.vy = Math.max(f.vy, 2.5);
        this.emit({ t: 'wall', x: f.x, y: f.y + f.H * .5, z: f.z, color: '#ffd08a' });
        if (f.hp > 0) f.hp = Math.max(f.hp - 25, 0);
      } else { const nx = f.x / ARENA_R, nz = f.z / ARENA_R; const vn = f.vx * nx + f.vz * nz; if (vn > 0) { f.vx -= vn * nx; f.vz -= vn * nz; } }
    }
  }
  separate(a, b) {
    if (a.ro || b.ro) return;
    if (a.state === 'out' || b.state === 'out' || a.state === 'thrown' || b.state === 'thrown' || a.state === 'down' || b.state === 'down') return;
    if (a.state === 'attack' && a.moves[a.move]?.passThrough || b.state === 'attack' && b.moves[b.move]?.passThrough) return;
    if (Math.abs(a.y - b.y) > Math.min(a.H, b.H) * .7) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, min = a.radius * (a.M?.scale || 1) + b.radius * (b.M?.scale || 1);
    if (d < min) { const push = (min - d) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push; this.clampArena(a); this.clampArena(b); }
  }
  // ================================================================ teams / rounds
  nextTeammate(s, dir = 1) {
    const sd = this.sides[s], n = sd.team.length;
    for (let k = 1; k < n; k++) { const i = ((sd.active + k * dir) % n + n) % n; if (sd.team[i].hp > 0) return i; }
    return -1;
  }
  tagSwap(s, next) {
    const sd = this.sides[s]; const cur = sd.team[sd.active], nf = sd.team[next];
    const x = cur.x, z = cur.z, hp = nf.hp;
    cur.state = 'out'; sd.active = next;
    const ki = cur.ki;
    const o = this.f(1 - s); nf.reset(x, z, Math.atan2(o.x - x, o.z - z)); nf.hp = hp; nf.ki = Math.max(nf.ki, ki * .5);   // tag-ins enter facing the opponent
    // v1.04 tag fix: the incoming fighter inherits this frame's input history (a still-held tag key must not read as a fresh
    // press next frame - that re-tagged every frame and cycled the team back), and the whole side gets the tag cooldown.
    // The tag-in drops from a short jump and lands; it can be hit as soon as it lands (no lingering invulnerability).
    nf.prev = Object.assign({}, cur.prev); nf.buf = {}; nf.tagCD = TAG_CD; cur.tagCD = TAG_CD;
    nf.y = 2.6; nf.vy = -3.5; nf.vx = nf.vz = 0; nf.state = 'air'; nf.jumpKind = 'tagin'; nf.inv = 14;
    this.emit({ t: 'tag', s, from: cur.id, to: nf.id, fromIdx: sd.team.indexOf(cur), x, z, color: nf.aura, ox: o.x, oz: o.z });
  }
  onKO(f, s) {
    f.dead = true; f.state = f.airborne ? 'launched' : 'ko';
    f.buffs = [];
    const sd = this.sides[s];
    const alive = sd.team.some(m => m.hp > 0);
    this.slowmo = alive ? 40 : 110;
    this.emit({ t: 'ko', s, final: !alive, id: f.id, x: f.x, y: f.y, z: f.z });
    if (alive) { this.phase = 'teamswap'; this.phaseT = 0; this.swapSide = s; }
    else if (this.phase === 'roundko' && this.phaseT === 0 && !this.draw && this.winner === s) { this.sides[s].wins--; this.draw = true; this.emit({ t: 'announce', text: 'DOUBLE K.O.', sfx: 'ko', big: true }); }   // both fell on the same frame
    else { this.phase = 'roundko'; this.phaseT = 0; this.winner = 1 - s; this.sides[1 - s].wins++; this.emit({ t: 'announce', text: 'K.O.', sfx: 'ko', big: true }); }
  }
  handleTeamSwap() {
    const s = this.swapSide, sd = this.sides[s], f = sd.team[sd.active];
    if (f.state === 'launched' && f.y <= 0 && !f.ro) f.state = 'ko';
    if (this.phaseT >= 70) {
      const next = this.nextTeammate(s);
      const kr = f.ro ? (this.ring.r - 2.5) / Math.max(1, Math.hypot(f.x, f.z)) : 1, x = f.x * kr, z = f.z * kr; f.state = 'out'; f.ro = null;   // v1.30 the next fighter enters inside the ring
      sd.active = next; const nf = sd.team[next]; const hp = nf.hp; const o = this.f(1 - s); nf.reset(x, z, Math.atan2(o.x - x, o.z - z)); nf.hp = hp; nf.y = 5; nf.vy = -8; nf.state = 'air'; nf.jumpKind = 'tagin'; nf.inv = 40;   // v1.17: no attack out of the entrance drop either
      this.emit({ t: 'tag', s, to: nf.id, x, z, color: nf.aura, entrance: true, fromIdx: sd.team.indexOf(f) });   // fromIdx: the KO'd body (render keeps it down)
      this.emit({ t: 'announce', text: `${nf.name} ENTERS!` });
      this.phase = 'fight'; this.phaseT = 0;
    }
  }
  // the match after a round: 'over' (someone has it), 'sudden' (level after the last round) or 'next'
  afterRound() {
    const [a, b] = this.sides.map(sd => sd.wins);
    if (Math.max(a, b) >= this.winsNeeded || (this.sudden && a !== b) || (this.round >= this.totalRounds && a !== b)) { this.winner = a > b ? 0 : 1; return 'over'; }
    return this.round >= this.totalRounds ? 'sudden' : 'next';
  }
  handleRoundKO() {
    if (this.draw) {
      for (let s = 0; s < 2; s++) { const f = this.f(s); if (f.dead && f.state === 'launched' && f.y <= 0 && !f.ro) f.state = 'ko'; }
      if (this.phaseT === 100) this.emit({ t: 'announce', text: 'DRAW', sfx: 'round' });
      if (this.phaseT >= 230) { const r = this.afterRound(); if (r === 'over') { this.phase = 'matchEnd'; this.emit({ t: 'matchEnd', winner: this.winner }); } else { this.sudden = r === 'sudden'; this.round++; this.startRound(); } }
      return;
    }
    const loser = this.f(1 - this.winner), win = this.f(this.winner);
    if (loser.state === 'launched' && loser.y <= 0 && !loser.ro) loser.state = 'ko';
    if (loser.state !== 'launched' && loser.state !== 'ko') loser.state = 'ko';
    if (this.phaseT >= 120 && !this.victoryShown) { this.victoryShown = true; win.state = 'victory'; win.t = 0; win.vx = win.vz = 0; this.emit({ t: 'victory', s: this.winner, id: win.id }); this.emit({ t: 'announce', text: this.wonMatch() ? `${win.name} WINS` : `${win.name} WINS THE ROUND`, sfx: 'victory' }); }
    if (this.phaseT >= 280) {
      this.victoryShown = false;
      const r = this.afterRound();
      if (r === 'over') { this.phase = 'matchEnd'; this.emit({ t: 'matchEnd', winner: this.winner }); }
      else { this.sudden = r === 'sudden'; this.round++; this.startRound(); }
    }
  }
  wonMatch() { const w = this.winner, r = this.afterRound(); const own = this.winner; this.winner = w; return r === 'over' && own === w; }
  timeUp() {
    const pct = s => { const t = this.sides[s].team; return t.reduce((a, f) => a + Math.max(0, f.hp) / f.maxHp, 0) / t.length; };
    const p0 = pct(0), p1 = pct(1);
    this.emit({ t: 'announce', text: 'TIME!', sfx: 'ko', big: true });
    if (Math.abs(p0 - p1) < .001) { this.draw = true; this.winner = 0; this.phase = 'roundko'; this.phaseT = 0; for (let s = 0; s < 2; s++) this.f(s).state = 'stand'; return; }
    else { this.winner = p0 > p1 ? 0 : 1; this.sides[this.winner].wins++; }
    this.phase = 'roundko'; this.phaseT = 0;
    const l = this.f(1 - this.winner); l.state = 'stand';
  }
  trainingRefill() {
    for (let s = 0; s < 2; s++) {
      const f = this.f(s);
      if (s === 0) f.ki = f.maxKi;
      if (f.state === 'stand' || f.state === 'charge') f.neutralT2 = (f.neutralT2 || 0) + 1; else f.neutralT2 = 0;
      if (f.neutralT2 > 50 && f.hp < f.maxHp) { f.hp = f.maxHp; f.redHp = f.hp; }
      if (f.hp <= 0) f.hp = 1;
    }
    if (this.phase !== 'fight') this.phase = 'fight';
  }
  resetPositions() { const a = this.f(0), b = this.f(1); a.reset(-2.2, 0, Math.PI / 2); b.reset(2.2, 0, -Math.PI / 2); this.projectiles = []; this.beams = [null, null]; this.zones = []; this.traps = []; this.walls = []; this.orbits = []; this.decoys = []; }

  // ================================================================ netplay snapshot
  snapshot() {
    const R = v => Math.round(v * 1000) / 1000;
    return {
      fr: this.frame, ph: this.phase, pt: this.phaseT, tm: this.timer === Infinity ? -1 : this.timer, rd: this.round, su: this.sudden ? 1 : 0, hs: this.hitstop, sm: this.slowmo, sf: this.superFreeze || 0, so: this.superOwner,
      sd: this.sides.map(sd => ({ a: sd.active, w: sd.wins, t: sd.team.map(f => [R(f.x), R(f.y), R(f.z), R(f.yaw), f.state, f.move, f.mf, f.t, Math.round(f.hp), Math.round(f.redHp), R(f.ki), f.combo, f.comboDmg, f.comboShow, f.crouch ? 1 : 0, f.guarding ? 1 : 0, R(f.walkPhase), f.walk, f.charging ? 1 : 0, f.flash, f.hitHeight || '', f.inv, f.rushT, f.throwT, R(f.vy), f.hover || 0,
        f.fs, f.buffs.map(b => [b.id, b.t, b.def]), Object.fromEntries(DEBUFF_KEYS.map(k => [k, Math.round(f.db[k])])), f.ui, f.status, f.mimicKey, f.copyKey, f.element, f.formula, Math.round(f.g), f.stealth, f.rushScript ? { style: f.rushScript.style, blade: f.rushScript.blade, cinematic: f.rushScript.cinematic, kicks: f.rushScript.kicks, swarm: f.rushScript.swarm, assault: f.rushScript.assault, every: f.rushScript.every, hits: f.rushScript.hits, ranged: f.rushScript.ranged, fin: f.rushScript.fin ? { anim: f.rushScript.fin.anim, blade: f.rushScript.fin.blade } : undefined } : null, f.injury, f.clones,
        [f.gliding ? 1 : 0, f.jumpKind, f.rollKind, f.vanished ? 1 : 0, f.rollDir ? R(f.rollDir.x) : 0, f.rollDir ? R(f.rollDir.z) : 0, f.glideT]]) })),
      pj: this.projectiles.map(p => [p.id, R(p.x), R(p.y), R(p.z), p.size, p.color, p.style || '', R(p.vx), R(p.vz), p.delay || 0]),
      bm: this.beams.map(b => b && [R(b.x), R(b.y), R(b.z), R(b.dx), R(b.dz), R(b.len), b.w, b.color]),
      zn: this.zones.map(z => [z.id, z.side, R(z.x), R(z.z), z.r, z.t, z.max, z.effect, z.color]),
      tr: this.traps.filter(t => !t.hidden).map(t => [t.id, t.side, R(t.x), R(t.z), t.delay, t.style, t.radius]),
      wl: this.walls.map(w => [w.id, w.side, R(w.x), R(w.z), w.nx, w.nz, w.w, w.t, w.b || 0]),
      ob: this.orbits.map(o => [o.id, o.side, R(o.ang), o.radius, o.both ? 1 : 0, o.t]),
      dc: this.decoys.map(d => [d.id, d.side, R(d.x), R(d.z), d.count, d.t, R(d.yaw)])
    };
  }
  applySnapshot(s) {
    this.frame = s.fr; this.phase = s.ph; this.phaseT = s.pt; this.timer = s.tm < 0 ? Infinity : s.tm; this.round = s.rd; this.sudden = !!s.su; this.hitstop = s.hs; this.slowmo = s.sm; this.superFreeze = s.sf; this.superOwner = s.so;
    s.sd.forEach((sd, i) => {
      const side = this.sides[i]; side.active = sd.a; side.wins = sd.w;
      sd.t.forEach((v, k) => {
        const f = side.team[k]; if (!f) return;
        [f.x, f.y, f.z, f.yaw, f.state, f.move, f.mf, f.t, f.hp, f.redHp, f.ki, f.combo, f.comboDmg, f.comboShow] = v;
        f.crouch = !!v[14]; f.guarding = !!v[15]; f.walkPhase = v[16]; f.walk = v[17]; f.charging = !!v[18]; f.flash = v[19]; f.hitHeight = v[20]; f.inv = v[21]; f.rushT = v[22]; f.throwT = v[23]; f.vy = v[24]; f.hover = v[25];
        f.fs = v[26]; f.buffs = (v[27] || []).map(([id, t, def]) => ({ id, t, def })); Object.assign(f.db, v[28] || {}); f.ui = v[29]; f.status = v[30];
        if (v[31] && v[31] !== f.mimicKey) { const [oid, mv] = v[31].split(':'); const src = KITS[oid]?.moves[mv] || BASE_MOVES[mv]; if (src) { f.moves.mimicCopy = Object.assign(clone(src), { label: `Mimicry: ${src.label || mv}` }); } }
        if (!v[31]) delete f.moves.mimicCopy;
        f.mimicKey = v[31];
        if (v[32] && v[32] !== f.copyKey) { const [oid, mv] = v[32].split(':'); const src = KITS[oid]?.moves[mv] || BASE_MOVES[mv]; if (src) f.moves.copyMove = clone(src); }
        f.copyKey = v[32]; f.element = v[33]; f.formula = v[34]; f.g = v[35]; f.stealth = v[36]; f.rushScript = v[37]; f.injury = v[38]; f.clones = v[39];
        if (v[40]) { const w = v[40]; f.gliding = !!w[0]; f.jumpKind = w[1]; f.rollKind = w[2]; f.vanished = !!w[3]; f.rollDir = w[4] || w[5] ? { x: w[4], z: w[5] } : null; f.glideT = w[6]; }
        f.dead = f.hp <= 0;
      });
    });
    this.projectiles = s.pj.map(p => ({ id: p[0], x: p[1], y: p[2], z: p[3], size: p[4], color: p[5], style: p[6], vx: p[7], vz: p[8], delay: p[9] }));
    this.beams = s.bm.map(b => b && { x: b[0], y: b[1], z: b[2], dx: b[3], dz: b[4], len: b[5], w: b[6], color: b[7] });
    this.zones = (s.zn || []).map(z => ({ id: z[0], side: z[1], x: z[2], z: z[3], r: z[4], t: z[5], max: z[6], effect: z[7], color: z[8] }));
    this.traps = (s.tr || []).map(t => ({ id: t[0], side: t[1], x: t[2], z: t[3], delay: t[4], style: t[5], radius: t[6] }));
    this.walls = (s.wl || []).map(w => ({ id: w[0], side: w[1], x: w[2], z: w[3], nx: w[4], nz: w[5], w: w[6], t: w[7], b: w[8] || 0 }));
    this.orbits = (s.ob || []).map(o => ({ id: o[0], side: o[1], ang: o[2], radius: o[3], both: !!o[4], t: o[5] }));
    this.decoys = (s.dc || []).map(d => ({ id: d[0], side: d[1], x: d[2], z: d[3], count: d[4], t: d[5], yaw: d[6] }));
  }
}
