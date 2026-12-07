// Calamity War — combat simulation (renderer-agnostic, 60 Hz fixed step).
// The online host runs this; the guest only receives snapshots.
import { lookFor } from './characters3d.js';

export const FPS = 60;
const DT = 1 / FPS;
const G = 24;
export const ARENA_R = 9;
const BODY_R = .34;

// ---------------------------------------------------------------------------
// MOVES (frames @60fps). h: high | mid | low | over | throw
// eff: none | stagger | launch | blow | trip | spike
// ---------------------------------------------------------------------------
const BASE_MOVES = {
  jab:      { anim: 'jab', s: 5, a: 3, r: 10, dmg: 38, reach: 1.05, h: 'high', hs: 16, bs: 9, push: .7, step: 1.2, eff: 'none', limb: 'handL', pow: .7, ki: 3, chain: { light: 'cross', heavy: 'roundhouse' } },
  cross:    { anim: 'cross', s: 6, a: 3, r: 12, dmg: 48, reach: 1.1, h: 'high', hs: 18, bs: 10, push: .8, step: 1.6, eff: 'none', limb: 'handR', pow: .8, ki: 4, chain: { light: 'hook', heavy: 'launcher' } },
  hook:     { anim: 'hook', s: 8, a: 4, r: 16, dmg: 66, reach: 1.12, step: 1.8, h: 'mid', hs: 22, bs: 12, push: 3.0, eff: 'stagger', limb: 'handL', pow: 1.0, ki: 6, chain: { heavy: 'power' } },
  roundhouse:{ anim: 'roundhouse', s: 11, a: 4, r: 18, dmg: 90, reach: 1.25, h: 'mid', hs: 24, bs: 13, push: 4.5, eff: 'blow', track: true, limb: 'ftR', pow: 1.3, ki: 7 },
  power:    { anim: 'power', s: 16, a: 5, r: 22, dmg: 125, reach: 1.25, h: 'mid', hs: 26, bs: 16, push: 5, eff: 'blow', step: 3.5, limb: 'handR', pow: 1.7, ki: 8, armor: true },
  sweep:    { anim: 'sweep', s: 10, a: 5, r: 20, dmg: 68, reach: 1.3, h: 'low', hs: 20, bs: 14, push: 1.5, eff: 'trip', track: true, limb: 'ftR', pow: 1.0, ki: 6 },
  launcher: { anim: 'uppercut', s: 12, a: 4, r: 24, dmg: 78, reach: 1.1, step: 1.5, h: 'mid', hs: 30, bs: 14, push: .6, eff: 'launch', limb: 'handR', pow: 1.3, ki: 7 },
  lowjab:   { anim: 'lowjab', s: 5, a: 3, r: 10, dmg: 28, reach: 1.05, h: 'low', hs: 14, bs: 8, push: 1, eff: 'none', limb: 'handL', pow: .6, ki: 3, chain: { light: 'lowjab', heavy: 'sweep' } },
  airL:     { anim: 'airpunch', s: 4, a: 6, r: 8, dmg: 44, reach: 1.0, h: 'over', hs: 18, bs: 10, push: 1.2, eff: 'none', limb: 'handL', pow: .8, ki: 4, air: true, chain: { light: 'airL2', heavy: 'airH' } },
  airL2:    { anim: 'airpunch', s: 4, a: 6, r: 8, dmg: 44, reach: 1.0, h: 'over', hs: 18, bs: 10, push: 1.2, eff: 'none', limb: 'handL', pow: .8, ki: 4, air: true, chain: { heavy: 'airH' } },
  airH:     { anim: 'airkick', s: 7, a: 7, r: 12, dmg: 80, reach: 1.15, h: 'over', hs: 22, bs: 12, push: 3, eff: 'spike', limb: 'ftR', pow: 1.4, ki: 7, air: true },
  throw:    { anim: 'grab', s: 7, a: 3, r: 26, dmg: 120, reach: 1.15, h: 'throw', eff: 'none', limb: 'handR', pow: 1.6, ki: 10 },
  blast:    { anim: 'blast', s: 16, a: 2, r: 16, cost: 25, proj: true, pow: 1.2 },
  rush:     { anim: 'rush', s: 8, a: 22, r: 18, cost: 25, dmg: 30, reach: 1.0, h: 'mid', hs: 40, bs: 18, push: 1, eff: 'none', rush: true, step: 9, limb: 'handR', pow: 1.0, ki: 0 },
  rising:   { anim: 'rising', s: 5, a: 9, r: 28, cost: 25, dmg: 105, reach: 1.05, h: 'mid', hs: 30, bs: 18, push: .8, eff: 'launch', limb: 'handR', pow: 1.6, ki: 0, inv: [1, 12], rise: 7 },
  ultimate: { anim: 'beam', s: 62, a: 52, r: 30, cost: 100, beam: true, dmg: 40, pow: 2.2 }
};

function archMoves(arch) {
  const m = JSON.parse(JSON.stringify(BASE_MOVES));
  const each = fn => Object.values(m).forEach(fn);
  if (arch === 'blade') {
    m.jab.anim = 'slash'; m.cross.anim = 'slash2'; m.hook.anim = 'slash'; m.power.anim = 'slash2';
    for (const k of ['jab', 'cross', 'hook', 'power']) { m[k].reach += .35; m[k].blade = true; m[k].s += 1; m[k].dmg = Math.round(m[k].dmg * 1.08); m[k].limb = 'blade'; }
    m.launcher.blade = true; m.launcher.anim = 'uppercut'; m.launcher.reach += .3; m.launcher.limb = 'blade';
  }
  if (arch === 'brute') {
    each(x => { if (x.dmg) x.dmg = Math.round(x.dmg * 1.22); if (x.s && !x.beam) x.s += 2; if (x.reach) x.reach += .15; if (x.pow) x.pow *= 1.15; });
    m.power.anim = 'overhead'; m.power.h = 'mid'; m.hook.armor = true; m.roundhouse.anim = 'overhead'; m.roundhouse.eff = 'blow'; m.roundhouse.limb = 'handR';
  }
  if (arch === 'assassin') {
    each(x => { if (x.dmg) x.dmg = Math.round(x.dmg * .9); if (x.s > 4 && !x.beam) x.s -= 1; if (x.r > 8) x.r -= 2; });
    m.jab.anim = 'slash'; m.cross.anim = 'slash2'; m.jab.blade = m.cross.blade = true; m.jab.limb = m.cross.limb = 'blade';
    m.hook.chain = { light: 'jab', heavy: 'power' }; // assassins loop strings
  }
  if (arch === 'mystic') {
    m.blast.s = 13; m.roundhouse.anim = 'frontkick'; m.roundhouse.eff = 'blow';
  }
  if (arch === 'striker') {
    m.power.anim = 'frontkick'; m.power.limb = 'ftR';
  }
  if (arch === 'dummy') each(x => { if (x.dmg) x.dmg = 0; });
  return m;
}

const PROJ = {
  striker:  [{ size: .26, speed: 15, dmg: 80, eff: 'stagger', h: 'mid' }],
  mystic:   [{ size: .38, speed: 11, dmg: 100, eff: 'blow', h: 'mid', home: .9 }],
  blade:    [{ size: .3, speed: 18, dmg: 85, eff: 'stagger', h: 'mid', slash: true }],
  assassin: [{ size: .13, speed: 21, dmg: 32, eff: 'none', h: 'high', spread: -.12 }, { size: .13, speed: 21, dmg: 32, eff: 'none', h: 'high', spread: 0 }, { size: .13, speed: 21, dmg: 32, eff: 'none', h: 'high', spread: .12 }],
  brute:    [{ size: .5, speed: 10, dmg: 110, eff: 'trip', h: 'low', ground: true }],
  dummy:    [{ size: .2, speed: 10, dmg: 0, eff: 'none', h: 'mid' }]
};

const NEUTRAL = new Set(['stand', 'land']);
const HURT = new Set(['hit', 'launched', 'down', 'thrown', 'block']);
const BLANK = () => ({ fwd: 0, back: 0, up: 0, down: 0, side: 0, light: 0, heavy: 0, special: 0, throw: 0, ult: 0, charge: 0, guard: 0, tag: 0 });
export const blankInput = BLANK;

let PROJ_ID = 1;

// ---------------------------------------------------------------------------
export class Fighter {
  constructor(id, side, slot, stats) {
    const L = lookFor(id);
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
    this.moves = archMoves(this.arch);
    this.radius = BODY_R * Math.max(.85, Math.min(1.35, this.H / 1.78 * (L.build === 'huge' ? 1.18 : L.build === 'heavy' ? 1.25 : 1)));
    this.reachScale = Math.max(.82, this.H / 1.78);
    this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.x = x; this.y = 0; this.z = z; this.vx = 0; this.vy = 0; this.vz = 0; this.yaw = yaw;
    this.state = 'stand'; this.t = 0; this.move = null; this.mf = 0; this.hitDone = false; this.crouch = false; this.guarding = false;
    this.hitstun = 0; this.juggles = 0; this.bounce = false; this.inv = 0; this.armorUsed = false;
    this.ki = this.god ? 70 : 10; this.combo = 0; this.comboDmg = 0; this.comboShow = 0; this.taken = 0;
    this.prev = BLANK(); this.buf = {}; this.fwdTap = -99; this.backTap = -99; this.frame = 0; this.walk = 0; this.walkPhase = 0; this.sideDir = 0;
    this.chaseWin = 0; this.hover = 0; this.tagCD = 0; this.dead = this.hp <= 0; this.charging = false; this.vanishT = 0; this.flash = 0;
    this.rushT = 0; this.rushHits = 0; this.throwT = 0; this.breakWin = 0; this.lastHitBy = null; this.neutralT = 0;
  }
  get airborne() { return this.y > .02; }
}

// ---------------------------------------------------------------------------
export class Sim {
  constructor(cfg) {
    this.cfg = cfg;
    this.training = !!cfg.training;
    this.roundFrames = cfg.roundSeconds ? Math.round(cfg.roundSeconds * FPS) : Infinity;
    this.winsNeeded = cfg.bestOf3 === false ? 1 : 2;
    this.sides = [0, 1].map(s => ({
      team: (cfg.teams[s] || ['rai']).map((id, i) => new Fighter(id, s, i, Object.assign({}, cfg.stats?.(id) || {}, (cfg.mods && cfg.mods[s]) || {}))),
      active: 0, wins: 0
    }));
    this.round = 1; this.events = []; this.projectiles = []; this.beams = [null, null];
    this.hitstop = 0; this.slowmo = 0; this.frame = 0; this.announce = null;
    this.startRound();
  }
  f(s) { const sd = this.sides[s]; return sd.team[sd.active]; }
  emit(e) { this.events.push(e); }
  startRound() {
    for (const sd of this.sides) { sd.active = sd.team.findIndex(() => true); sd.team.forEach(f => { f.hp = f.maxHp; f.redHp = f.hp; f.dead = false; }); }
    this.f(0).reset(-2.2, 0, Math.PI / 2); this.f(1).reset(2.2, 0, -Math.PI / 2);
    for (const sd of this.sides) sd.team.forEach((f, i) => { if (i !== sd.active) { f.state = 'out'; } });
    this.f(0).state = this.f(1).state = 'intro';
    this.projectiles = []; this.beams = [null, null];
    this.timer = this.roundFrames; this.phase = 'intro'; this.phaseT = 0; this.hitstop = 0; this.slowmo = 0; this.winner = -1;
    this.emit({ t: 'round', n: this.round });
  }
  // ---------------------------------------------------------------- main step
  step(inputs) {
    this.frame++;
    this.phaseT++;
    const a = this.f(0), b = this.f(1);
    if (this.phase === 'intro') {
      if (this.phaseT === 100 && !this.training) this.emit({ t: 'announce', text: this.round === 3 ? 'FINAL ROUND' : `ROUND ${this.round}`, sfx: 'round' });
      if (this.phaseT >= (this.training ? 30 : 170)) { this.phase = 'fight'; this.phaseT = 0; a.state = b.state = 'stand'; this.emit({ t: 'announce', text: 'FIGHT!', sfx: 'fight', big: true }); }
      a.yaw = Math.atan2(b.x - a.x, b.z - a.z); b.yaw = Math.atan2(a.x - b.x, a.z - b.z);
      return;
    }
    if (this.hitstop > 0) { this.hitstop--; this.bufferOnly(inputs); return; }
    if (this.slowmo > 0) { this.slowmo--; if (this.slowmo % 3 !== 0) { this.updateCosmetic(); this.bufferOnly(inputs); this.phaseLogic(); return; } }

    if (this.phase === 'fight' && Number.isFinite(this.timer) && !this.training) {
      this.timer--;
      if (this.timer <= 0) return this.timeUp();
    }
    const fighting = this.phase === 'fight';
    const superFreeze = this.superFreeze > 0;
    if (superFreeze) this.superFreeze--;
    for (let s = 0; s < 2; s++) {
      const f = this.f(s), o = this.f(1 - s);
      const inp = fighting ? (inputs[s] || BLANK()) : BLANK();
      if (superFreeze && this.superOwner !== s) { this.bufferOnly(inputs, s); continue; }
      this.updateFighter(f, o, inp);
    }
    if (!superFreeze) this.updateProjectiles();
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
      for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'tag', 'up']) if (inp[k] && !f.prev[k]) f.buf[k] = 10;
      f.prev = Object.assign({}, inp);
    }
  }
  phaseLogic() {
    // KO / phase handling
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
  // ---------------------------------------------------------------- fighter update
  updateFighter(f, o, inp) {
    f.frame++; f.t++;
    // input edges + buffer
    const pressed = {};
    for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'tag', 'up']) { pressed[k] = inp[k] && !f.prev[k]; if (pressed[k]) f.buf[k] = 10; }
    if (inp.fwd && !f.prev.fwd) { if (f.frame - f.fwdTap < 13) f.buf.dash = 6; f.fwdTap = f.frame; }
    if (inp.back && !f.prev.back) { if (f.frame - f.backTap < 13) f.buf.backdash = 6; f.backTap = f.frame; }
    if (inp.side && !f.prev.side) f.buf.side = 6;
    for (const k in f.buf) if (f.buf[k] > 0) f.buf[k]--;
    f.prev = Object.assign({}, inp);
    const anyPress = pressed.light || pressed.heavy || pressed.special || pressed.throw;
    if (f.inv > 0) f.inv--;
    if (f.tagCD > 0) f.tagCD--;
    if (f.chaseWin > 0) f.chaseWin--;
    if (f.vanishT > 0) f.vanishT--;

    const dx = o.x - f.x, dz = o.z - f.z, dist = Math.hypot(dx, dz) || .001;
    const ux = dx / dist, uz = dz / dist;                  // unit toward opponent
    const faceOpp = () => { f.yaw = Math.atan2(dx, dz); };
    const fwdX = Math.sin(f.yaw), fwdZ = Math.cos(f.yaw);
    const use = k => { if (f.buf[k] > 0) { f.buf[k] = 0; return true; } return false; };

    if (f.state === 'ko' || f.state === 'out' || f.state === 'victory' || f.state === 'intro') { this.physics(f, true); return; }

    // ---- hurt states
    if (f.state === 'hit' || f.state === 'block') {
      // Vanish counter: guard + special during hit/blockstun
      if (inp.guard && pressed.special && f.ki >= 33 && f.t > 2 && o.state !== 'throwing' && o.state !== 'rushing') { this.vanish(f, o); return; }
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
      return; // positioned by thrower
    }
    if (f.state === 'throwing') { this.updateThrow(f, o); return; }
    if (f.state === 'rushing') { this.updateRush(f, o); return; }
    if (f.state === 'vanishRec') { if (f.t >= 10) { f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; } faceOpp(); return; }

    // ---- attack in progress
    if (f.state === 'attack') {
      const m = f.moves[f.move];
      f.mf++;
      const total = m.s + m.a + m.r;
      if (f.mf <= m.s) faceOpp();
      if (m.inv && f.mf >= m.inv[0] && f.mf <= m.inv[1]) f.inv = 2;
      if (m.step && f.mf > m.s - 3 && f.mf <= m.s + m.a) { const sp = m.step * (m.rush ? f.spd : 1); f.vx = fwdX * sp; f.vz = fwdZ * sp; }
      if (m.rise && f.mf === m.s) { f.vy = m.rise; f.y = .02; }
      if (m.proj && f.mf === m.s) this.fireProjectile(f, o);
      if (m.beam) this.updateBeamMove(f, o, m);
      if (!m.proj && !m.beam && !f.hitDone && f.mf > m.s && f.mf <= m.s + m.a) {
        this.tryHit(f, o, m);
        if (m.rush && f.hitDone && o.state === 'hit' && o.lastHitBy === f.side) { f.state = 'rushing'; f.rushT = 0; f.vx = f.vz = 0; this.emit({ t: 'rush', s: f.side }); return; }
        if (m.rush && f.hitDone && o.state === 'block') { f.vx *= .2; f.vz *= .2; }
      }
      // cancels / chains
      if (f.mf > m.s) {
        const canCancel = f.mf <= total - 2;
        const chainBtn = f.buf.light > 0 ? 'light' : f.buf.heavy > 0 ? 'heavy' : null;
        if (canCancel && chainBtn && m.chain && m.chain[chainBtn] && (f.hitDone || f.mf > m.s + m.a)) { f.buf[chainBtn] = 0; return this.startMove(f, m.chain[chainBtn]); }
        if (canCancel && f.hitDone && !m.cost && f.buf.special > 0 && f.ki >= 25) { f.buf.special = 0; return this.startMove(f, this.specialFor(f, inp)); }
        if (canCancel && f.hitDone && f.buf.ult > 0 && f.ki >= 100) { f.buf.ult = 0; return this.startMove(f, 'ultimate'); }
        if (f.hitDone && f.chaseWin > 0 && f.buf.up > 0 && f.ki >= 10 && (o.state === 'launched')) { f.buf.up = 0; return this.chase(f, o); }
      }
      if (f.mf >= total) { f.state = f.y > .05 ? 'air' : 'stand'; f.t = 0; f.move = null; }
      this.physics(f, false, m.air ? 0 : 16, m.air ? .55 : 1);
      if (m.air && f.y <= 0 && f.vy <= 0 && f.mf > 2) { f.state = 'land'; f.t = 0; f.move = null; this.emit({ t: 'land', x: f.x, z: f.z }); }
      return;
    }
    // ---- air
    if (f.state === 'air' || f.state === 'jumpsquat') {
      if (f.state === 'jumpsquat') { if (f.t >= 4) { f.state = 'air'; f.t = 0; f.vy = 8.4; f.y = .02; const h = inp.fwd ? 2.8 : inp.back ? -2.4 : 0; f.vx = fwdX * h; f.vz = fwdZ * h; this.emit({ t: 'jump', s: f.side }); } return; }
      if (use('light')) return this.startMove(f, 'airL');
      if (use('heavy')) return this.startMove(f, 'airH');
      if (use('special') && f.ki >= 25) { return this.startMove(f, 'blast'); }
      this.physics(f, false, 0, f.hover > 0 ? .25 : 1);
      if (f.hover > 0) f.hover--;
      if (f.y <= 0 && f.vy <= 0) { f.state = 'land'; f.t = 0; this.emit({ t: 'land', x: f.x, z: f.z }); }
      return;
    }
    if (f.state === 'land') { if (f.t >= 4) { f.state = 'stand'; f.t = 0; } this.physics(f, false, 20); return; }
    if (f.state === 'dash' || f.state === 'backdash' || f.state === 'side') {
      const dur = f.state === 'dash' ? 16 : f.state === 'backdash' ? 14 : 18;
      if (f.state === 'dash') { const sp = 7.5 * f.spd * (1 - f.t / dur * .5); f.vx = ux * sp; f.vz = uz * sp; faceOpp(); if (use('light')) return this.startMove(f, 'jab'); if (use('heavy')) return this.startMove(f, 'power'); }
      if (f.state === 'backdash') { const sp = -6.2 * (1 - f.t / dur); f.vx = ux * sp; f.vz = uz * sp; if (f.t < 8) f.inv = 1; faceOpp(); }
      if (f.state === 'side') { const px = uz * f.sideDir, pz = -ux * f.sideDir; const sp = 3.8 * (1 - f.t / dur * .4); f.vx = px * sp; f.vz = pz * sp; faceOpp(); }
      f.x += f.vx * DT; f.z += f.vz * DT; this.clampArena(f);
      if (f.state === 'side') f.walkPhase += .35;
      if (f.t >= dur) { f.state = 'stand'; f.t = 0; f.vx = f.vz = 0; }
      return;
    }
    if (f.state === 'charge') {
      faceOpp();
      if (!inp.charge || f.ki >= 100) { f.state = 'stand'; f.t = 0; f.charging = false; }
      else { f.ki = Math.min(f.maxKi, f.ki + .75); f.charging = true; if (f.t % 20 === 1) this.emit({ t: 'charge', s: f.side }); }
      this.physics(f, false, 20); return;
    }

    // ---- neutral (stand)
    faceOpp();
    f.charging = false;
    f.crouch = !!inp.down;
    f.guarding = !!inp.guard || ((!!inp.back || !!inp.down) && this.isThreat(o, f));
    f.neutralT++;
    // Tag out
    if (pressed.tag && f.tagCD === 0) { const next = this.nextTeammate(f.side, inp.tag < 0 ? -1 : 1); if (next >= 0) return this.tagSwap(f.side, next); }
    if (pressed.up && f.chaseWin > 0 && f.ki >= 10 && o.state === 'launched') return this.chase(f, o);
    // Attacks (buffer)
    if (f.buf.ult > 0 && f.ki >= 100) { f.buf.ult = 0; return this.startMove(f, 'ultimate'); }
    if (use('throw') || (f.buf.light > 0 && f.buf.heavy > 0 && (f.buf.light = f.buf.heavy = 0, true))) return this.startMove(f, 'throw');
    if (f.buf.special > 0) { f.buf.special = 0; if (f.ki >= 25) return this.startMove(f, this.specialFor(f, inp)); this.emit({ t: 'noki', s: f.side }); }
    if (use('light')) return this.startMove(f, inp.down ? 'lowjab' : 'jab');
    if (use('heavy')) return this.startMove(f, inp.down ? 'sweep' : inp.back ? 'launcher' : inp.fwd ? 'power' : 'roundhouse');
    if (inp.charge && !inp.guard) { f.state = 'charge'; f.t = 0; return; }
    if (use('dash')) { f.state = 'dash'; f.t = 0; this.emit({ t: 'dash', x: f.x, z: f.z }); return; }
    if (use('backdash')) { f.state = 'backdash'; f.t = 0; this.emit({ t: 'dash', x: f.x, z: f.z }); return; }
    if (f.buf.side > 0 && inp.side) { f.buf.side = 0; f.state = 'side'; f.t = 0; f.sideDir = inp.side; return; }
    if (inp.up && !f.crouch) { f.state = 'jumpsquat'; f.t = 0; return; }
    // Walking
    let walk = 0;
    if (!f.crouch && !inp.guard) { if (inp.fwd) walk = 1; else if (inp.back) walk = -.8; }
    if (walk) { const sp = 2.4 * f.spd * walk; f.vx = ux * sp; f.vz = uz * sp; f.walkPhase += .2 * f.spd * Math.sign(walk); }
    else { f.vx *= .6; f.vz *= .6; }
    f.walk = walk;
    this.physics(f, false, 0);
  }
  isThreat(o, f) {
    if (o.state === 'attack') { const m = o.moves[o.move]; return o.mf <= m.s + m.a + 2; }
    return this.projectiles.some(p => p.side === o.side) || !!this.beams[o.side] || o.state === 'rushing' || o.state === 'dash';
  }
  specialFor(f, inp) { return inp.fwd ? 'rush' : (inp.back || inp.down) ? 'rising' : 'blast'; }
  startMove(f, name) {
    const m = f.moves[name]; if (!m) return;
    if (m.cost) { if (f.ki < m.cost) { this.emit({ t: 'noki', s: f.side }); return; } f.ki -= m.cost; }
    f.state = 'attack'; f.move = name; f.mf = 0; f.t = 0; f.hitDone = false; f.armorUsed = false; f.neutralT = 0;
    if (!m.air && !m.rise) { f.vx *= .3; f.vz *= .3; }
    if (m.cost) this.emit({ t: 'special', s: f.side, move: name });
    if (m.beam) { this.superFreeze = 44; this.superOwner = f.side; this.emit({ t: 'super', s: f.side }); }
    this.emit({ t: 'swing', s: f.side, heavy: (m.pow || 1) > 1.1, blade: !!m.blade });
  }
  // ---------------------------------------------------------------- hit detection
  tryHit(f, o, m) {
    const g = this.geom(f, o);
    if (g.along < -.2) return;
    const reach = m.reach * f.reachScale + o.radius;
    const lat = (m.track ? 1.0 : .42) + o.radius * .6;
    if (g.along > reach || g.lat > lat) return;
    if (Math.abs((f.y + f.H * .5) - (o.y + o.H * .5)) > 1.3 && !(o.state === 'launched')) return;
    if (m.h === 'throw') {
      if (o.airborne || o.state === 'down' || o.state === 'getup' || o.inv > 0 || o.state === 'attack' && o.mf > o.moves[o.move].s || o.state === 'thrown' || o.state === 'throwing') return;
      f.hitDone = true; return this.beginThrow(f, o);
    }
    this.resolveHit(f, o, m, g, false);
  }
  geom(f, o) {
    const dx = o.x - f.x, dz = o.z - f.z;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    return { along: dx * fx + dz * fz, lat: Math.abs(dx * fz - dz * fx), fx, fz, dist: Math.hypot(dx, dz) };
  }
  // Returns true if connected (hit or block)
  resolveHit(f, o, m, g, isProj, projDir) {
    if (o.inv > 0 || o.state === 'ko' || o.state === 'out' || o.state === 'getup' || o.state === 'thrown' || o.state === 'vanishRec') return false;
    if (o.state === 'down' && m.h !== 'low') return false;
    if (o.state === 'launched' && o.juggles >= 7) return false;
    const crouching = (o.crouch && (o.state === 'stand')) || (o.state === 'attack' && ['lowjab', 'sweep'].includes(o.move));
    if (m.h === 'high' && crouching && !o.airborne) { if (!isProj) f.hitDone = true; return false; }
    const dirX = projDir ? projDir.x : g.fx, dirZ = projDir ? projDir.z : g.fz;
    if (!isProj) f.hitDone = true;
    // Blocking
    const canGuard = o.state === 'stand' || o.state === 'block';
    if (canGuard && o.guarding && !o.airborne) {
      let ok = true;
      if (m.h === 'low' && !o.crouch) ok = false;
      if (m.h === 'over' && o.crouch) ok = false;
      if (m.h === 'mid' && o.crouch) ok = false;
      if (ok) {
        const chip = Math.round((m.dmg || 40) * f.powr * (m.cost ? .2 : .06));
        o.hp = Math.max(1, o.hp - chip);
        o.state = 'block'; o.t = 0; o.hitstun = m.bs || 12; o.vx = dirX * (m.push || 1) * .9; o.vz = dirZ * (m.push || 1) * .9;
        o.ki = Math.min(o.maxKi, o.ki + 2); f.ki = Math.min(f.maxKi, f.ki + 1.5);
        this.hitstop = Math.max(this.hitstop, 4);
        this.emit({ t: 'hit', a: f.side, d: o.side, blocked: true, pow: (m.pow || 1) * .8, limb: isProj ? null : m.limb, x: o.x - dirX * o.radius, y: o.y + o.H * (m.h === 'low' ? .2 : .65), z: o.z - dirZ * o.radius, dx: dirX, dz: dirZ, color: f.aura, move: m.anim });
        return true;
      }
    }
    // Super armor (brute power moves)
    if (o.state === 'attack' && o.moves[o.move].armor && !o.armorUsed && o.mf <= o.moves[o.move].s + o.moves[o.move].a) {
      o.armorUsed = true; const dmg = Math.round((m.dmg || 40) * f.powr * .5); o.hp -= dmg; o.flash = 8;
      this.hitstop = 6; this.emit({ t: 'hit', a: f.side, d: o.side, armor: true, pow: 1, x: o.x, y: o.y + o.H * .6, z: o.z, dx: dirX, dz: dirZ, color: '#ffffff', move: m.anim });
      return true;
    }
    // Counter hit: opponent was in startup of their own attack
    const counter = o.state === 'attack' && o.mf <= o.moves[o.move].s;
    // Damage with combo scaling
    const victimInCombo = HURT.has(o.state) && o.state !== 'block';
    if (!victimInCombo) { f.combo = 0; f.comboDmg = 0; }
    const scale = m.noScale ? 1 : Math.max(.3, 1 - .085 * f.combo);
    let dmg = Math.round((m.dmg || 0) * f.powr * scale * (counter ? 1.25 : 1) * (o.state === 'down' ? .5 : 1));
    o.hp -= dmg; f.combo++; f.comboDmg += dmg; f.comboShow = 90; o.lastHitBy = f.side;
    f.ki = Math.min(f.maxKi, f.ki + (m.ki || 4)); o.ki = Math.min(o.maxKi, o.ki + 3);
    o.flash = 6;
    // Effects
    const push = m.push || 1;
    let eff = m.eff || 'none';
    if (o.airborne && eff === 'none') eff = 'pop';
    if (eff === 'spike' && !o.airborne) eff = 'launchSmall';
    o.guarding = false; o.charging = false;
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
    if (o.state !== 'attack') o.move = null;
    o.mf = 0;
    const big = (m.pow || 1);
    if (!m.noStop) this.hitstop = Math.max(this.hitstop, Math.round(3 + big * 4 + (counter ? 3 : 0)));
    this.emit({ t: 'hit', a: f.side, d: o.side, blocked: false, counter, pow: big * (counter ? 1.2 : 1), dmg, combo: f.combo, limb: isProj ? null : m.limb, blood: big >= .9 || f.combo > 3, x: o.x - dirX * o.radius * .8, y: o.y + o.H * (m.h === 'low' ? .2 : m.h === 'high' ? .82 : .62), z: o.z - dirZ * o.radius * .8, dx: dirX, dz: dirZ, color: f.aura, eff, move: m.anim });
    if (o.hp <= 0) { o.hp = 0; }
    return true;
  }
  // ---------------------------------------------------------------- projectiles
  fireProjectile(f, o) {
    const kinds = PROJ[f.arch] || PROJ.striker;
    for (const k of kinds) {
      const yaw = f.yaw + (k.spread || 0);
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      this.projectiles.push({ id: PROJ_ID++, side: f.side, x: f.x + dx * .7, y: k.ground ? .35 : f.y + f.H * .58, z: f.z + dz * .7, vx: dx * k.speed, vy: 0, vz: dz * k.speed, size: k.size, dmg: k.dmg, eff: k.eff, h: k.h, life: 150, color: f.aura, slash: !!k.slash, ground: !!k.ground, home: k.home || 0, pow: k.size > .3 ? 1.4 : 1 });
    }
    this.emit({ t: 'blast', s: f.side, x: f.x, y: f.y + f.H * .58, z: f.z, color: f.aura });
  }
  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const o = this.f(1 - p.side), f = this.f(p.side);
      if (p.home && o.state !== 'out') { // gentle homing
        const tx = o.x - p.x, tz = o.z - p.z, d = Math.hypot(tx, tz) || 1; const sp = Math.hypot(p.vx, p.vz);
        p.vx += (tx / d * sp - p.vx) * .02 * p.home; p.vz += (tz / d * sp - p.vz) * .02 * p.home;
      }
      p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; p.life--;
      let dead = p.life <= 0 || Math.hypot(p.x, p.z) > 30;
      // projectile vs projectile
      for (const q of this.projectiles) if (q !== p && q.side !== p.side && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < p.size + q.size + .1) {
        q.dead = true; dead = true; this.emit({ t: 'clash', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, color: p.color });
      }
      if (!dead && !p.dead) {
        const dx = o.x - p.x, dz = o.z - p.z;
        const yIn = p.y > o.y - .2 && p.y < o.y + o.H * (o.crouch && o.state === 'stand' ? .6 : 1) + .1;
        if (Math.hypot(dx, dz) < o.radius + p.size && yIn) {
          const sp = Math.hypot(p.vx, p.vz) || 1;
          const m = { dmg: p.dmg, h: p.h, eff: p.eff, push: 2.5, hs: 22, bs: 14, pow: p.pow, ki: 5, anim: 'blast' };
          if (this.resolveHit(f, o, m, null, true, { x: p.vx / sp, z: p.vz / sp })) dead = true;
        }
      }
      if (dead || p.dead) { this.emit({ t: 'projEnd', id: p.id, x: p.x, y: p.y, z: p.z, color: p.color, pow: p.pow }); this.projectiles.splice(i, 1); }
    }
  }
  // ---------------------------------------------------------------- ultimate beam
  updateBeamMove(f, o, m) {
    const s = f.side;
    if (f.mf === m.s) { this.beams[s] = { x: f.x + Math.sin(f.yaw) * .55, y: f.y + f.H * .55, z: f.z + Math.cos(f.yaw) * .55, dx: Math.sin(f.yaw), dz: Math.cos(f.yaw), len: 0, w: .55 + f.H * .12, color: f.aura, hits: 0 }; this.emit({ t: 'beamStart', s }); }
    const b = this.beams[s];
    if (!b) return;
    if (f.mf > m.s && f.mf <= m.s + m.a) {
      b.len = Math.min(26, b.len + 2.2);
      // Hit check every 5 frames
      if ((f.mf - m.s) % 5 === 0) {
        const dx = o.x - b.x, dz = o.z - b.z; const along = dx * b.dx + dz * b.dz, lat = Math.abs(dx * b.dz - dz * b.dx);
        if (along > 0 && along < b.len + o.radius && lat < b.w + o.radius && o.y < b.y + 1.2) {
          const last = f.mf + 5 > m.s + m.a;
          const mm = { dmg: m.dmg * (f.god ? 1.15 : 1), h: 'mid', eff: last ? 'blow' : 'none', push: last ? 5 : .8, hs: 24, bs: 18, pow: last ? 2.2 : 1.1, ki: 0, cost: 100, anim: 'beam', noScale: true, noStop: !last };
          f.combo = Math.max(f.combo, 0);
          this.resolveHit(f, o, mm, null, true, { x: b.dx, z: b.dz });
          b.hits++;
          b.len = Math.min(b.len, along);
        }
      }
    }
    if (f.mf > m.s + m.a) { this.beams[s] = null; this.emit({ t: 'beamEnd', s }); }
  }
  updateBeams() { for (let s = 0; s < 2; s++) { const f = this.f(s); if (this.beams[s] && !(f.state === 'attack' && f.move === 'ultimate')) this.beams[s] = null; } }
  // ---------------------------------------------------------------- rush special
  updateRush(f, o) {
    f.rushT++;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    o.x = f.x + fx * (f.radius + o.radius + .25); o.z = f.z + fz * (f.radius + o.radius + .25); o.y = Math.max(0, o.y * .8);
    o.state = 'hit'; o.hitstun = 30;
    if (f.rushT % 6 === 0 && f.rushT <= 30) {
      const m = { dmg: 26, h: 'mid', eff: 'none', push: 0, hs: 30, bs: 10, pow: 1.0, ki: 3, anim: 'rush', limb: f.rushT % 12 ? 'handL' : 'handR' };
      this.resolveHit(f, o, m, this.geom(f, o), true, { x: fx, z: fz });
    }
    if (f.rushT === 38) {
      const m = { dmg: 70, h: 'mid', eff: 'blow', push: 5, hs: 30, bs: 10, pow: 1.9, ki: 4, anim: 'power', limb: 'handR' };
      o.state = 'hit';
      this.resolveHit(f, o, m, this.geom(f, o), true, { x: fx, z: fz }); f.chaseWin = 40;
    }
    if (f.rushT >= 50) { f.state = 'stand'; f.t = 0; f.rushT = 0; f.move = null; }
  }
  // ---------------------------------------------------------------- throws
  beginThrow(f, o) {
    f.state = 'throwing'; f.throwT = 0; f.t = 0; o.state = 'thrown'; o.t = 0; o.breakWin = 12; o.vx = o.vy = o.vz = 0;
    f.throwFrom = { x: o.x, z: o.z }; this.emit({ t: 'grab', a: f.side });
  }
  updateThrow(f, o) {
    f.throwT++;
    if (o.state !== 'thrown') { if (f.throwT > 14) { f.state = 'stand'; f.t = 0; } return; }
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    const k = Math.max(0, Math.min(1, (f.throwT - 8) / 16));
    const front = f.radius + o.radius + .15, back = -(f.radius + o.radius + .6);
    const d = front + (back - front) * k;
    o.x = f.x + fx * d; o.z = f.z + fz * d; o.y = Math.sin(k * Math.PI) * (f.H * .9);
    o.yaw = f.yaw + Math.PI;
    if (f.throwT === 24) {
      o.y = 0; const dmg = Math.round(f.moves.throw.dmg * f.powr); o.hp -= dmg; o.state = 'down'; o.t = 0; o.lastHitBy = f.side;
      f.combo = 1; f.comboDmg = dmg; f.comboShow = 90; f.ki = Math.min(f.maxKi, f.ki + 10);
      this.hitstop = 10;
      this.emit({ t: 'hit', a: f.side, d: o.side, blocked: false, pow: 1.8, dmg, combo: 1, blood: true, x: o.x, y: .3, z: o.z, dx: -fx, dz: -fz, color: f.aura, eff: 'slam', move: 'throw' });
      this.emit({ t: 'land', x: o.x, z: o.z, heavy: true });
    }
    if (f.throwT >= 36) { f.state = 'stand'; f.t = 0; f.move = null; }
  }
  throwBreak(f, o) {
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    f.state = 'hit'; f.hitstun = 14; f.vx = -fx * 3; f.vz = -fz * 3; f.t = 0;
    o.state = 'hit'; o.hitstun = 14; o.vx = fx * 3; o.vz = fz * 3; o.t = 0; o.y = 0;
    this.emit({ t: 'break', x: (f.x + o.x) / 2, y: 1.1, z: (f.z + o.z) / 2 });
  }
  // ---------------------------------------------------------------- DBZ mechanics
  chase(f, o) {
    f.ki -= 10; f.chaseWin = 0;
    const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 1;
    const from = { x: f.x, y: f.y, z: f.z };
    f.x = o.x - dx / d * (f.radius + o.radius + .35); f.z = o.z - dz / d * (f.radius + o.radius + .35);
    f.y = Math.max(.6, o.y + .1); f.vy = 1.5; f.vx = f.vz = 0; f.state = 'air'; f.t = 0; f.hover = 26; f.move = null;
    f.yaw = Math.atan2(dx, dz);
    o.vy = Math.max(o.vy, 2.5); // keep them up for the follow-up
    this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura });
  }
  vanish(f, o) {
    f.ki -= 33;
    const from = { x: f.x, y: f.y, z: f.z };
    const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
    f.x = o.x - ofx * 1.05; f.z = o.z - ofz * 1.05; f.y = 0; f.vx = f.vy = f.vz = 0;
    this.clampArena(f);
    f.state = 'vanishRec'; f.t = 0; f.inv = 14; f.yaw = Math.atan2(o.x - f.x, o.z - f.z);
    if (o.state === 'attack') { o.hitDone = true; }
    this.emit({ t: 'vanish', s: f.side, from, to: { x: f.x, y: f.y, z: f.z }, color: f.aura, counter: true });
  }
  // ---------------------------------------------------------------- physics
  physics(f, frozen, friction = 0, gMul = 1) {
    if (frozen) { if (f.y > 0) { f.vy -= G * DT; f.y = Math.max(0, f.y + f.vy * DT); } return; }
    if (f.y > 0 || f.vy > 0) { f.vy -= G * gMul * DT; }
    f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT;
    if (f.y < 0) { f.y = 0; if (f.vy < 0) f.vy = 0; }
    if (friction && f.y <= 0) { const k = Math.max(0, 1 - friction * DT); f.vx *= k; f.vz *= k; }
    if (f.blown > 0) f.blown--;
    this.clampArena(f);
  }
  clampArena(f) {
    const r = Math.hypot(f.x, f.z);
    if (r > ARENA_R) {
      const k = ARENA_R / r;
      const speed = Math.hypot(f.vx, f.vz);
      f.x *= k; f.z *= k;
      if (f.state === 'launched' && speed > 4) { // wall splat on the energy barrier
        f.vx *= -.25; f.vz *= -.25; f.vy = Math.max(f.vy, 2.5);
        this.emit({ t: 'wall', x: f.x, y: f.y + f.H * .5, z: f.z, color: '#ffd08a' });
        if (f.hp > 0) { const dmg = 25; f.hp = Math.max(f.hp - dmg, 0); }
      } else { const nx = f.x / ARENA_R, nz = f.z / ARENA_R; const vn = f.vx * nx + f.vz * nz; if (vn > 0) { f.vx -= vn * nx; f.vz -= vn * nz; } }
    }
  }
  separate(a, b) {
    if (a.state === 'out' || b.state === 'out' || a.state === 'thrown' || b.state === 'thrown' || a.state === 'down' || b.state === 'down') return;
    if (Math.abs(a.y - b.y) > Math.min(a.H, b.H) * .7) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, min = a.radius + b.radius;
    if (d < min) { const push = (min - d) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push; this.clampArena(a); this.clampArena(b); }
  }
  // ---------------------------------------------------------------- teams / rounds
  nextTeammate(s, dir = 1) {
    const sd = this.sides[s], n = sd.team.length;
    for (let k = 1; k < n; k++) { const i = ((sd.active + k * dir) % n + n) % n; if (sd.team[i].hp > 0) return i; }
    return -1;
  }
  tagSwap(s, next) {
    const sd = this.sides[s]; const cur = sd.team[sd.active], nf = sd.team[next];
    const x = cur.x, z = cur.z, yaw = cur.yaw;
    cur.state = 'out'; sd.active = next;
    const ki = cur.ki;
    nf.reset(x, z, yaw); nf.ki = Math.max(nf.ki, ki * .5); nf.y = 4; nf.vy = -6; nf.state = 'air'; nf.inv = 30; nf.tagCD = 180;
    this.emit({ t: 'tag', s, from: cur.id, to: nf.id, x, z, color: nf.aura });
  }
  onKO(f, s) {
    f.dead = true; f.state = f.airborne ? 'launched' : 'ko'; if (f.state === 'launched') { f.koFalling = true; }
    const sd = this.sides[s];
    const alive = sd.team.some(m => m.hp > 0);
    this.slowmo = alive ? 40 : 110;
    this.emit({ t: 'ko', s, final: !alive, id: f.id, x: f.x, y: f.y, z: f.z });
    if (alive) { this.phase = 'teamswap'; this.phaseT = 0; this.swapSide = s; }
    else { this.phase = 'roundko'; this.phaseT = 0; this.winner = 1 - s; this.sides[1 - s].wins++; this.emit({ t: 'announce', text: 'K.O.', sfx: 'ko', big: true }); }
  }
  handleTeamSwap() {
    const s = this.swapSide, sd = this.sides[s], f = sd.team[sd.active];
    if (f.state === 'launched' && f.y <= 0) f.state = 'ko';
    if (this.phaseT >= 70) {
      const next = this.nextTeammate(s);
      const x = f.x, z = f.z; f.state = 'out';
      sd.active = next; const nf = sd.team[next]; nf.reset(x, z, f.yaw); nf.y = 5; nf.vy = -8; nf.state = 'air'; nf.inv = 40;
      this.emit({ t: 'tag', s, to: nf.id, x, z, color: nf.aura, entrance: true });
      this.emit({ t: 'announce', text: `${nf.name} ENTERS!` });
      this.phase = 'fight'; this.phaseT = 0;
    }
    // keep sim running for the other fighter
  }
  handleRoundKO() {
    const loser = this.f(1 - this.winner), win = this.f(this.winner);
    if (loser.state === 'launched' && loser.y <= 0) loser.state = 'ko';
    if (loser.state !== 'launched' && loser.state !== 'ko') { loser.state = 'ko'; }
    // let winner finish their move, then pose
    if (this.phaseT >= 120 && !this.victoryShown) { this.victoryShown = true; win.state = 'victory'; win.t = 0; win.vx = win.vz = 0; this.emit({ t: 'victory', s: this.winner, id: win.id }); this.emit({ t: 'announce', text: this.sides[this.winner].wins >= this.winsNeeded ? `${win.name} WINS` : `${win.name} WINS THE ROUND`, sfx: 'victory' }); }
    if (this.phaseT >= 280) { this.victoryShown = false;
      if (this.sides[this.winner].wins >= this.winsNeeded) { this.phase = 'matchEnd'; this.emit({ t: 'matchEnd', winner: this.winner }); }
      else { this.round++; this.startRound(); }
    }
  }
  timeUp() {
    const pct = s => { const t = this.sides[s].team; return t.reduce((a, f) => a + Math.max(0, f.hp) / f.maxHp, 0) / t.length; };
    const p0 = pct(0), p1 = pct(1);
    this.emit({ t: 'announce', text: 'TIME!', sfx: 'ko', big: true });
    if (Math.abs(p0 - p1) < .001) { // draw: both get a win, sudden death style
      this.sides[0].wins++; this.sides[1].wins++; this.winner = p0 >= p1 ? 0 : 1;
    } else { this.winner = p0 > p1 ? 0 : 1; this.sides[this.winner].wins++; }
    this.phase = 'roundko'; this.phaseT = 0;
    const l = this.f(1 - this.winner); l.state = 'stand';
  }
  trainingRefill() {
    for (let s = 0; s < 2; s++) {
      const f = this.f(s);
      if (s === 0) f.ki = f.maxKi;
      if (f.state === 'stand' || f.state === 'charge') f.neutralT2 = (f.neutralT2 || 0) + 1; else f.neutralT2 = 0;
      if (f.neutralT2 > 50 && f.hp < f.maxHp) { f.hp = f.maxHp; f.redHp = f.hp; }
      if (f.hp <= 0) { f.hp = 1; }
    }
    if (this.phase !== 'fight') { this.phase = 'fight'; }
  }
  resetPositions() { const a = this.f(0), b = this.f(1); a.reset(-2.2, 0, Math.PI / 2); b.reset(2.2, 0, -Math.PI / 2); this.projectiles = []; this.beams = [null, null]; }

  // ---------------------------------------------------------------- netplay snapshot
  snapshot() {
    const R = v => Math.round(v * 1000) / 1000;
    return {
      fr: this.frame, ph: this.phase, pt: this.phaseT, tm: this.timer === Infinity ? -1 : this.timer, rd: this.round, hs: this.hitstop, sm: this.slowmo, sf: this.superFreeze || 0, so: this.superOwner,
      sd: this.sides.map(sd => ({ a: sd.active, w: sd.wins, t: sd.team.map(f => [R(f.x), R(f.y), R(f.z), R(f.yaw), f.state, f.move, f.mf, f.t, Math.round(f.hp), Math.round(f.redHp), R(f.ki), f.combo, f.comboDmg, f.comboShow, f.crouch ? 1 : 0, f.guarding ? 1 : 0, R(f.walkPhase), f.walk, f.charging ? 1 : 0, f.flash, f.hitHeight || '', f.inv, f.rushT, f.throwT, R(f.vy), f.hover || 0]) })),
      pj: this.projectiles.map(p => [p.id, R(p.x), R(p.y), R(p.z), p.size, p.color, p.slash ? 1 : 0, R(p.vx), R(p.vz)]),
      bm: this.beams.map(b => b && [R(b.x), R(b.y), R(b.z), R(b.dx), R(b.dz), R(b.len), b.w, b.color])
    };
  }
  applySnapshot(s) {
    this.frame = s.fr; this.phase = s.ph; this.phaseT = s.pt; this.timer = s.tm < 0 ? Infinity : s.tm; this.round = s.rd; this.hitstop = s.hs; this.slowmo = s.sm; this.superFreeze = s.sf; this.superOwner = s.so;
    s.sd.forEach((sd, i) => {
      const side = this.sides[i]; side.active = sd.a; side.wins = sd.w;
      sd.t.forEach((v, k) => {
        const f = side.team[k]; if (!f) return;
        [f.x, f.y, f.z, f.yaw, f.state, f.move, f.mf, f.t, f.hp, f.redHp, f.ki, f.combo, f.comboDmg, f.comboShow] = v;
        f.crouch = !!v[14]; f.guarding = !!v[15]; f.walkPhase = v[16]; f.walk = v[17]; f.charging = !!v[18]; f.flash = v[19]; f.hitHeight = v[20]; f.inv = v[21]; f.rushT = v[22]; f.throwT = v[23]; f.vy = v[24]; f.hover = v[25];
        f.dead = f.hp <= 0;
      });
    });
    this.projectiles = s.pj.map(p => ({ id: p[0], x: p[1], y: p[2], z: p[3], size: p[4], color: p[5], slash: !!p[6], vx: p[7], vz: p[8] }));
    this.beams = s.bm.map(b => b && { x: b[0], y: b[1], z: b[2], dx: b[3], dz: b[4], len: b[5], w: b[6], color: b[7] });
  }
}
