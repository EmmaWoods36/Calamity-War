// Calamity War — CPU brain. Produces the same input object a human would.
import { blankInput } from './sim.js';

const LEVELS = {
  easy:    { react: 24, block: .18, combo: .3, think: 22, special: .1, aggr: .45 },
  normal:  { react: 14, block: .45, combo: .6, think: 14, special: .18, aggr: .6 },
  hard:    { react: 8, block: .72, combo: .85, think: 9, special: .25, aggr: .75 },
  extreme: { react: 4, block: .9, combo: .97, think: 5, special: .3, aggr: .88 }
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

export class Brain {
  constructor(level = 'normal', mode = 'fight') {
    this.L = LEVELS[level] || LEVELS.normal; this.mode = mode;
    this.plan = []; this.wait = 0; this.hold = {}; this.cool = 0; this.seen = 0; this.lastOppState = null;
  }
  think(sim, side) {
    const inp = blankInput();
    const me = sim.f(side), op = sim.f(1 - side);
    if (sim.phase !== 'fight' || me.state === 'out' || me.state === 'ko') return inp;
    if (this.mode === 'idle') return inp;
    const dx = op.x - me.x, dz = op.z - me.z, dist = Math.hypot(dx, dz);
    const L = this.L;
    // react window: notice opponent's attack after `react` frames
    const opAttacking = op.state === 'attack' && op.mf <= (op.moves[op.move]?.s || 0) + (op.moves[op.move]?.a || 0);
    if (opAttacking) this.seen++; else this.seen = 0;
    const projIncoming = sim.projectiles.some(p => p.side !== side && Math.hypot(p.x - me.x, p.z - me.z) < 6 && ((me.x - p.x) * p.vx + (me.z - p.z) * p.vz) > 0);
    const beamIncoming = !!sim.beams[1 - side];

    if (this.mode === 'block') { inp.guard = 1; if (opAttacking && op.moves[op.move]?.h === 'low') inp.down = 1; return inp; }

    // Defensive layer
    if ((me.state === 'stand' || me.state === 'block') && (opAttacking && this.seen >= L.react && dist < 3.2 || projIncoming || beamIncoming)) {
      if ((projIncoming || beamIncoming) && Math.random() < L.block * .5 && me.state === 'stand') { inp.side = Math.random() < .5 ? 1 : -1; this.plan = []; return inp; }
      if (Math.random() < L.block * (beamIncoming ? .6 : 1)) {
        inp.guard = 1; const mv = op.moves[op.move]; if (mv && mv.h === 'low') inp.down = 1;
        this.plan = [];
        return inp;
      }
    }
    // Vanish counter when getting comboed (hard+)
    if ((me.state === 'hit') && me.ki >= 33 && Math.random() < (L.block - .4) * .08) { inp.guard = 1; inp.special = 1; return inp; }
    // Quick rise
    if (me.state === 'down' && Math.random() < L.combo * .2) { inp.light = 1; return inp; }

    // Execute plan
    if (this.plan.length) {
      if (this.wait > 0) { this.wait--; return inp; }
      const step = this.plan.shift();
      if (typeof step === 'number') { this.wait = step; return inp; }
      for (const k of step) inp[k] = 1;
      // drop combos when they stop making sense
      if (me.state !== 'attack' && me.state !== 'stand' && me.state !== 'air' && !step.includes('up')) this.plan = [];
      return inp;
    }
    if (this.cool > 0) { this.cool--; return this.footsies(inp, me, op, dist); }

    // Chase launched opponents
    if (op.state === 'launched' && me.chaseWin > 0 && me.ki >= 10 && Math.random() < L.combo) { this.plan = [['up'], 10, ['light'], 8, ['light'], 8, ['heavy']]; return inp; }

    this.cool = L.think + Math.floor(Math.random() * L.think);
    // Ultimate
    if (me.ki >= 100 && dist < 14 && Math.random() < L.special * 1.6) { inp.ult = 1; return inp; }
    // Low on HP and far → charge
    if (dist > 5 && me.ki < 60 && Math.random() < .35) { this.plan = [['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge'], ['charge']]; return inp; }
    if (dist > 4 && me.ki >= 25 && Math.random() < L.special * 2) { inp.special = 1; return inp; }
    if (dist > 2.2 && dist < 5 && me.ki >= 25 && Math.random() < L.special) { inp.special = 1; inp.fwd = 1; return inp; }
    // Punish whiffs / recovery
    const opRecovering = op.state === 'attack' && op.mf > (op.moves[op.move]?.s || 0) + (op.moves[op.move]?.a || 0);
    if (dist < 2.0 && (opRecovering || Math.random() < L.aggr)) {
      const pool = Math.random() < L.combo ? COMBOS : COMBOS.slice(0, 1);
      this.plan = JSON.parse(JSON.stringify(pool[Math.floor(Math.random() * pool.length)]));
      if (Math.random() > L.combo) this.plan = this.plan.slice(0, 3);
      return inp;
    }
    if (dist < 1.6 && op.state === 'stand' && op.guarding && Math.random() < .5) { inp.throw = 1; return inp; }
    return this.footsies(inp, me, op, dist);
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
