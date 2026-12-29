// Calamity War — CPU brain. Produces the same input object a human would.
import { blankInput } from './sim.js';

const LEVELS = {
  easy:    { react: 24, block: .18, combo: .3, think: 22, special: .1, aggr: .45 },
  normal:  { react: 14, block: .45, combo: .6, think: 14, special: .18, aggr: .6 },
  hard:    { react: 8, block: .72, combo: .85, think: 9, special: .25, aggr: .75 },
  extreme: { react: 4, block: .9, combo: .97, think: 5, special: .3, aggr: .88 },
  crazy:   { react: 2, block: .97, combo: 1, think: 3, special: .36, aggr: .98 }   // v1.46.1 "Crazy ahh mf"
};

const COMBOS = [
  [['light'], 6, ['light'], 6, ['light'], 6, ['heavy']],                    // jab, cross, hook, power
  [['light'], 6, ['light'], 6, ['heavy'], 14, ['up'], 10, ['light'], 8, ['light'], 8, ['heavy']], // launcher → chase → air
  [['light'], 6, ['heavy']],                                                // jab → roundhouse
  [['down', 'light'], 6, ['down', 'light'], 6, ['down', 'heavy']],         // low string → sweep
  [['back', 'heavy'], 18, ['up'], 10, ['light'], 8, ['heavy']],             // launcher → chase
  [['light'], 6, ['light'], 8, ['special', 'fwd']],                          // string → rush
  [['throw']]
];

// Sort a character's kit into what the CPU can use where (cached per character).
const KIT_CACHE = new Map();
function kitInfo(me) {
  if (!me.kit) return null;
  if (KIT_CACHE.has(me.id)) return KIT_CACHE.get(me.id);
  const info = { far: [], mid: [], near: [], counter: [], util: [] };
  for (const [slot, name] of Object.entries(me.kit.specials)) {
    const m = me.kit.moves[name]; if (!m || m.needGauge || m.install === 'mirror') continue;
    if (m.counter || m.ward) info.counter.push(slot);
    else if (m.burst) (m.burst.ahead + m.burst.radius > 3.4 ? info.mid : info.near).push(slot);
    else if (m.proj || m.beam || m.meteor || m.pull || m.crush || m.crushHit || m.trap || m.zone || m.gaze) info.far.push(slot);
    else if (m.buff || m.heal || m.install || m.wall || m.orbit || m.decoy || m.cleanse) info.util.push(slot);
    else if (m.dmg && (m.step > 4 || m.leap || m.flankFirst || m.aboveFirst || m.rush || (m.reach || 0) > 1.8)) info.mid.push(slot);
    else if (m.dmg || m.grab || m.push) info.near.push(slot);
  }
  KIT_CACHE.set(me.id, info); return info;
}
const pick = a => a[Math.floor(Math.random() * a.length)];

export class Brain {
  constructor(level = 'normal', mode = 'fight') {
    this.L = LEVELS[level] || LEVELS.normal; this.mode = mode; this.kind = level === 'easy' || level === 'normal' || !LEVELS[level];
    this.plan = []; this.wait = 0; this.hold = {}; this.cool = 0; this.seen = 0; this.lastOppState = null;
  }
  // Easy and Normal keep their supers and transformations back for the first 20 seconds of a fight, so somebody new gets to find the
  // buttons first (playtester and Amber, Dec 26 2026). Hard and up play as before.
  think(sim, side) {
    const inp = this.decide(sim, side); if (sim.phase === 'fight') this.fought = (this.fought || 0) + 1;
    if (this.kind && !sim.training && sim.round === 1 && (this.fought || 0) < 1200 && inp.ult) { inp.ult = 0; delete inp.kslot; }
    return inp;
  }
  decide(sim, side) {
    const inp = blankInput();
    const me = sim.f(side), op = sim.f(1 - side);
    if (sim.phase !== 'fight' || me.state === 'out' || me.state === 'ko') return inp;
    if (this.mode === 'idle') return inp;
    const dx = op.x - me.x, dz = op.z - me.z, dist = Math.hypot(dx, dz);
    const L = this.L;
    if (op.ro || me.ro) { this.plan = []; return inp; }   // v1.30 somebody is out of the ring: wait for them
    // react window: notice opponent's attack after `react` frames
    const opAttacking = op.state === 'attack' && op.mf <= (op.moves[op.move]?.s || 0) + (op.moves[op.move]?.a || 0);
    if (opAttacking) this.seen++; else this.seen = 0;
    const projIncoming = sim.projectiles.some(p => p.side !== side && Math.hypot(p.x - me.x, p.z - me.z) < 6 && ((me.x - p.x) * p.vx + (me.z - p.z) * p.vz) > 0);
    const beamIncoming = !!sim.beams[1 - side];

    if (this.mode === 'block') { inp.guard = 1; if (opAttacking && op.moves[op.move]?.h === 'low') inp.down = 1; return inp; }

    // v1.54 Malachai's parry is for what is already coming at him: always worth it against an ultimate or a super, now and then against the rest
    const pu = me.kit && me.moves[me.kit.supers.ult];
    if (pu && pu.parryAll && me.state === 'stand' && me.ki >= pu.cost) {
      const om = opAttacking ? op.moves[op.move] : null, big = om && om.super && om.buff !== 'transform' && (dist < 4 || om.beam || om.crushHit || om.orb), k = big || beamIncoming ? .16 + L.block * .3 : (om && om.dmg >= (L.ultFirst ? 45 : 60) && dist < 2.6 || projIncoming) ? L.block * (L.ultFirst ? .12 : .02) : L.ultFirst && om && om.dmg && dist < 2.4 ? .035 : 0;
      if (k && Math.random() < k) { inp.ult = 1; inp.kslot = 'ult'; this.plan = []; this.spent = 480; return inp; }
    }
    // Defensive layer (skipped while a committed movement plan - roll, teleport - plays out)
    if (this.lock > 0) this.lock--;
    if (!this.lock && (me.state === 'stand' || me.state === 'block') && (opAttacking && this.seen >= L.react && dist < 3.2 || projIncoming || beamIncoming)) {
      // v1.02: time a guard to deflect a shot back, or roll out of the way of a strike
      const shotClose = sim.projectiles.some(p => p.side !== side && Math.hypot(p.x - me.x, p.z - me.z) < 1.8 && ((me.x - p.x) * p.vx + (me.z - p.z) * p.vz) > 0);
      if (shotClose && me.state === 'stand' && !me.prev.guard && Math.random() < L.block * .45) { inp.guard = 1; this.plan = []; return inp; }
      if (opAttacking && me.state === 'stand' && dist < 2.8 && op.mf < (op.moves[op.move]?.s || 0) && Math.random() < L.block * .3) { const sd = Math.random() < .5 ? 1 : -1; this.plan = [['guard'], ['guard', 'side'], 20]; this.plan[1].sideDir = sd; this.lock = 6; inp.guard = 1; return inp; }
      if ((projIncoming || beamIncoming) && Math.random() < L.block * .5 && me.state === 'stand') { inp.side = Math.random() < .5 ? 1 : -1; this.plan = []; return inp; }
      if (Math.random() < L.block * (beamIncoming ? .6 : 1)) {
        inp.guard = 1; const mv = op.moves[op.move]; if (mv && mv.h === 'low') inp.down = 1;
        this.plan = [];
        return inp;
      }
    }
    // Counter stances (Hyper Awareness, Stop Hit, Perfect Response…) instead of guarding, sometimes
    const K = kitInfo(me);
    const saving = L.ultFirst && !this.spent;
    if (K && !saving && K.counter.length && me.state === 'stand' && me.ki >= 10 && dist < 2.4 && op.state === 'attack' && op.mf < (op.moves[op.move]?.s || 0) && Math.random() < L.block * .35) { inp.special = 1; inp.kslot = pick(K.counter); this.plan = []; return inp; }
    // Vanish counter when getting comboed (hard+)
    if ((me.state === 'hit') && !saving && me.ki >= 33 && Math.random() < (L.block - .4) * .08) { inp.guard = 1; inp.special = 1; return inp; }
    // Quick rise
    if (me.state === 'down' && Math.random() < L.combo * .2) { inp.light = 1; return inp; }

    // v1.49 Mahje's barriers: only an ultimate gets through, so use it, or step off and build Kani until the barrier is gone
    if (sim.barrierUp && sim.barrierUp(op)) this.saw = (this.saw || 0) + 1; else this.saw = 0;
    if (this.saw > L.react + 12 && (me.state === 'stand' || me.state === 'charge')) {
      this.plan = []; const u = me.kit ? me.kit.moves[me.kit.supers.ult] : null, cost = u && u.cost || 100;
      if (me.state === 'stand' && me.ki >= cost && dist < 5 && Math.random() < L.special * .12) { inp.ult = 1; if (me.kit) inp.kslot = 'ult'; return inp; }
      if (dist < 3) inp.back = 1; else if (me.ki < me.maxKi) inp.charge = 1; return inp;
    }
    // Execute plan
    if (this.plan.length) {
      if (this.wait > 0) { this.wait--; return inp; }
      const step = this.plan.shift();
      if (typeof step === 'number') { this.wait = step; return inp; }
      for (const k of step) inp[k] = 1;
      if (step.sideDir) inp.side = step.sideDir;
      // drop combos when they stop making sense
      if (me.state !== 'attack' && me.state !== 'stand' && me.state !== 'air' && me.state !== 'charge' && me.state !== 'teleport' && !step.includes('up')) this.plan = [];
      return inp;
    }
    if (this.cool > 0) { this.cool--; return this.footsies(inp, me, op, dist); }

    // Chase launched opponents
    if (op.state === 'launched' && me.chaseWin > 0 && me.ki >= 10 && Math.random() < L.combo) { this.plan = [['up'], 10, ['light'], 8, ['light'], 8, ['heavy']]; return inp; }

    this.cool = L.think + Math.floor(Math.random() * L.think);
    if (K && (L.ultFirst || Math.random() < .75)) { const k = this.kitChoice(me, op, dist, K); if (k) return Object.assign(inp, k); }
    // Ultimate (characters without a kit)
    if (!K && me.ki >= 100 && dist < 14 && Math.random() < L.special * 1.6) { inp.ult = 1; return inp; }
    if (L.ultFirst && !this.spent && me.ki >= 24) { if (dist < 2 && Math.random() < L.aggr) { this.plan = JSON.parse(JSON.stringify(COMBOS[Math.floor(Math.random() * COMBOS.length)])); return inp; } return this.footsies(inp, me, op, dist); }
    // Low on HP and far → charge
    if (dist > 5 && me.ki < 60 && Math.random() < .35) { this.plan = [['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge']]; return inp; }
    if (!K && dist > 4 && me.ki >= 25 && Math.random() < L.special * 2) { inp.special = 1; return inp; }
    if (!K && dist > 2.2 && dist < 5 && me.ki >= 25 && Math.random() < L.special) { inp.special = 1; inp.fwd = 1; return inp; }
    // Punish whiffs / recovery
    const opRecovering = op.state === 'attack' && op.mf > (op.moves[op.move]?.s || 0) + (op.moves[op.move]?.a || 0);
    // v1.02: teleport behind a fighter stuck in recovery, or pepper from range with Kani Shots
    if (opRecovering && dist < 4.5 && me.ki >= 30 && Math.random() < L.combo * .35) { this.plan = [['guard'], ['guard', 'up'], 16, ['light'], 6, ['light'], 6, ['heavy']]; this.lock = 20; return inp; }
    if (dist < 3.4 && me.ki >= 30 && op.state === 'stand' && Math.random() < L.special * .25) { this.plan = [['guard'], ['guard', 'up'], 16, ['heavy']]; this.lock = 20; return inp; }
    if (dist > 3.8 && me.ki >= 24 && Math.random() < L.special * 1.6) { this.plan = [['charge'], ['charge'], ['charge', 'light'], 14, ['charge'], ['charge', 'light']]; return inp; }
    if (dist < 2.0 && (opRecovering || Math.random() < L.aggr)) {
      const pool = Math.random() < L.combo ? COMBOS : COMBOS.slice(0, 1);
      this.plan = JSON.parse(JSON.stringify(pool[Math.floor(Math.random() * pool.length)]));
      if (Math.random() > L.combo) this.plan = this.plan.slice(0, 3);
      return inp;
    }
    if (dist < 1.6 && op.state === 'stand' && op.guarding && Math.random() < .5) { inp.throw = 1; return inp; }
    return this.footsies(inp, me, op, dist);
  }
  kitChoice(me, op, dist, K) {
    const L = this.L, su = me.kit.supers, r = Math.random;
    // v1.54 a secret boss saves his Kani for the Ultimatum (tune.ultFirst), then fights with everything for a while, then saves again
    if (L.ultFirst) { if (me.frame > 0 && me.move && me.move === su.ult) this.spent = 480; this.spent = Math.max(0, (this.spent || 0) - 12);
      if (!this.spent && me.ki < 100) { if (dist > 3.2 && r() < .55) this.plan = Array(26).fill(['charge']); return this.plan.length ? {} : null; }
      if (me.ki >= 100 && !(me.moves[su.ult] || {}).parryAll) { if (dist < 3.4 && op.state !== 'down' && op.state !== 'getup' && op.state !== 'launched') { this.spent = 480; return { ult: 1, kslot: su.l3 && (me.moves[su.l3] || {}).gravity && r() < .45 ? 'l3' : 'ult' }; } return null; }
      if (me.ki >= 100) return null; }
    if (op.state === 'down' || op.state === 'getup') return null;
    if (su.transform && me.tfNext && me.ki >= 50 && (dist > 3 || me.hp / me.maxHp < .6) && r() < L.special * 1.4) return { ult: 1, kslot: 'transform' };
    if (me.ki >= 100 && dist < 2.4 && r() < L.special * 1.6 && !(me.moves[su.ult] || {}).parryAll) return { ult: 1, kslot: su.ult ? 'ult' : su.l3 ? 'l3' : 'l1' };
    if (me.ki >= 75 && su.l2 && dist < 2.4 && r() < L.special) return { ult: 1, kslot: 'l2' };
    // v1.29.0 long-range supers (Void Calamity, Light Judgment, Vengeance Cannon, Concentrate) are used at range
    if (dist > 2.6 && r() < L.special * .8) for (const sl of ['l3', 'l2', 'l1']) { const m = su[sl] && me.moves[su[sl]]; if (m && (m.orb || m.beam || m.burst) && me.ki >= m.cost && (!m.burst || dist < m.burst.ahead + m.burst.radius)) return { ult: 1, kslot: sl }; }
    if (me.ki >= 50 && su.l1 && dist < 2.4 && r() < L.special) return { ult: 1, kslot: 'l1' };
    if (me.ki < 25) return null;
    // v1.30.3 the CPU knows telekinesis is wasted on Nico
    const far = op.id === 'nico' ? K.far.filter(s => !(me.kit.moves[me.kit.specials[s]] || {}).tk) : K.far;
    if (far.length && dist > 3 && r() < L.special * 2) return { special: 1, kslot: pick(far) };
    if (K.mid.length && dist > 1.6 && dist < 4.5 && r() < L.special * 1.3) return { special: 1, kslot: pick(K.mid) };
    if (K.near.length && dist < 1.8 && r() < L.special) return { special: 1, kslot: pick(K.near) };
    if (K.util.length && r() < L.special * .35) return { special: 1, kslot: pick(K.util) };
    return null;
  }
  footsies(inp, me, op, dist) {
    if (me.state !== 'stand') return inp;
    if (dist > 2.6) { inp.fwd = 1; if (dist > 5 && Math.random() < .04) { this.plan = [['fwd'], 1, [], 1, ['fwd']]; } }
    else if (dist < 1.1 && Math.random() < .3) inp.back = 1;
    else if (Math.random() < .03) inp.side = Math.random() < .5 ? 1 : -1;
    else if (Math.random() < .5) inp.fwd = 1;
    return inp;
  }
}
