// Calamity War — character movesets ("kits"). Source: Amber's character sheets (2026-12-07).
// Data-driven: each kit maps inputs to moves; sim.js implements the building blocks
// (strikes, projectiles, dash strikes, counters, traps, zones, pull/push, grabs, beams, buffs, debuffs, gauges, cinematic supers).
//
// INPUTS (L = KANI special, I = super; P2 uses 3 / 6):
//   L: neutral · → · ← · ↓ · ↑ (press ↑+L together) · Guard+L
//   motions: qcf ↓↘→ · qcb ↓↙← · dp →↓↘ · du ↓↑ · charge (hold ← ½s, then →+L)
//   command normals: →+J (fwdLight) · →↓↘+J (dpLight) · →+K (fwdHeavy) · ↓↘→+K (qcfHeavy)
//   I = Level 1 · →+I = Level 2 · ↓+I = Transformation · ↑+I = Level 3 / signature buff · ←+I = Ultimate
// COSTS (KANI, bars of 25): specials 25 unless noted · L1 50 · L2 75 · Transformation 50 · Ultimate 100
// Characters without a kit keep the shared archetype moveset + beam ultimate.

export const ELEMENTS = [
  { id: 'fire', label: 'FIRE', color: '#ff5a1a' },
  { id: 'water', label: 'WATER', color: '#3ab4ff' },
  { id: 'earth', label: 'EARTH', color: '#b8864a' },
  { id: 'wind', label: 'WIND', color: '#9affc8' }
];
export const FORMULAS = [
  { id: 'poison', label: 'POISON', color: '#7dff4a' },
  { id: 'remedy', label: 'REMEDY', color: '#7affd8' },
  { id: 'stimulant', label: 'STIMULANT', color: '#ffd24a' },
  { id: 'pheromone', label: 'PHEROMONE', color: '#ff7ad0' }
];

// ---------------------------------------------------------------- builders (keep kits compact)
const S = (label, anim, s, a, r, dmg, reach, extra = {}) => ({ label, anim, s, a, r, dmg, reach, h: 'mid', hs: 22, bs: 13, push: 2, eff: 'none', pow: 1.1, ki: 5, limb: 'handR', ...extra });
const P = (label, anim, kinds, extra = {}) => ({ label, anim, s: 12, a: 2, r: 15, cost: 25, proj: true, pow: 1.1, projKinds: kinds, ...extra });
const K = (size, speed, dmg, style, color, extra = {}) => ({ size, speed, dmg, eff: 'stagger', h: 'mid', style, color, ...extra });
const R = (label, anim, cost, level, script, extra = {}) => ({ label, anim, s: level === 3 ? 52 : 9, a: level === 3 ? 14 : 18, r: level === 3 ? 30 : 20, cost, super: level, dmg: level === 3 ? 40 : 28, reach: 1.3, h: 'mid', hs: 50, bs: 18, push: 1, eff: 'none', step: 12, limb: 'handR', pow: 1.3, rush: script, ...extra });
const SCRIPT = (hits, every, dmg, style, fin, finisher, extra = {}) => ({ hits, every, dmg, style, fin: { eff: 'blow', pow: 2.2, ...fin }, finisher, ...extra });
const CINE = (hits, every, dmg, style, finDmg, finisher, extra = {}) => SCRIPT(hits, every, dmg, style, { dmg: finDmg, pow: 2.9 }, finisher, { cinematic: true, ...extra });
const B = (label, cost, level, def, extra = {}) => ({ label, anim: 'install', s: level >= 2 ? 26 : 16, a: 1, r: 10, cost, super: level || 0, buff: def.id, buffDef: def, ...extra });
// Transformation: ~1.1 s cutscene (opponent frozen, transformer invulnerable), see sim.startMove + fight3d transformFX
// v1.28 (Amber: "you have to build up your stat"): a transformation takes a full Kani bar, and part of it has to be won in the
// fight (sim.js: f.earned) - charging alone can't get you there. Story-mode CPU opponents are exempt.
const TF = (label) => ({ label, anim: 'transform', s: 66, a: 1, r: 14, cost: 100, super: 2, buff: 'transform', inv: [1, 72], earn: 40 });
const C = (label, trigger, strike, extra = {}) => ({ label, anim: 'parry', s: 2, a: 22, r: 14, cost: 10, counter: { from: 2, to: 24, trigger, strike }, ...extra });
const M = (label, mobility, extra = {}) => ({ label, anim: 'step', s: 2, a: 10, r: 6, cost: 10, mobility, ...extra });
// v1.29.0 building blocks for Aaron's Battle Development Reference (2026-12-18), run by sim.js:
// BURST  a Kani blast that swells out from a point (Bakuhatsu: Concentrate, Bakuhatsu: Infinite, Vulcan Strike)
// ORB    a giant sphere that travels and can collide with another giant sphere (Void Calamity, Light Judgment)
// WARD   a barrier that absorbs everything while it is up (Durga's Grace, Salon's hair shield)
const BURST = (label, anim, cost, s, a, r, dmg, burst, extra = {}) => ({ label, anim, s, a, r, cost, pow: 2, kani: true, burst: { dmg, eff: 'blow', color: '#3a9aff', ...burst }, ...extra });
const ORB = (label, anim, s, a, r, orb, extra = {}) => ({ label, anim, s, a, r, pow: 2.4, orb, ...extra });
const WARD = (label, s, a, r, ward, extra = {}) => ({ label, anim: 'parry', s, a, r, cost: 15, ward, ...extra });
const G = (label, dmg, extra = {}) => ({ label, anim:'grab', s:6, a:4, r:30, cost:25, dmg:0, reach:1.2, h:'throw', pow:1.7, ...extra, grab:{ dmg, ...(extra.grab || {}) } });

// Kani profile (1–10). Used for Qahr contests. Lore: Akila has the highest Kani output in the series;
// Diego has extremely low reserves/output (vulnerable to Qahr even in Dark Esplanade); Nico "extremely high".
export const KANI = {
  akila: 10, raijin: 9, malachai: 9, mahje: 8, nico: 8, pierre: 7, rai: 7, akira: 7, adrian: 7, dante_aries: 7, shinichi: 6, awar_aries: 6,
  diego: 2, default: 5
};
export const kaniOf = id => KANI[id] ?? KANI.default;

export const KITS = {
  // =================================================================== RAI
  rai: {
    kekku: ['mimicry', 'darkImpulse', 'darkFang', 'overflow2'],
    style: 'Balanced Rushdown', identity: 'Learns your techniques',
    throwStyle: 'takedown',   // fights MMA (Amber, 2026-12-11): his throw is a double-leg takedown
    specials: { neutral: 'bakuhatsu', back: 'risingBakuhatsu', down: 'risingBakuhatsu', dp: 'risingBakuhatsu', guard: 'hyperAwareness', fwd: 'mimicry', qcf: 'bakuhatsuConcentrate', charge: 'bakuhatsuConcentrate', qcb: 'voidCalamity' },
    supers: { l1: 'bakuhatsuInfinite', l2: 'darkFang', transform: 'darkImpulse', ult: 'overflow2' },
    kiBlast: 'bakuhatsuConcentrate',   // Aaron (Dec 19): his ki blast (down-forward + J, Charge + K) IS Bakuhatsu: Concentrate; up + I stays Bakuhatsu: Infinite
    gauge: { kind: 'mimic', label: 'MIMICRY' },
    overflowNotKani: true,   // Aaron: "Overflow Levels 1-2 amplify abilities other than Kani; do not treat Overflow as a Kani boost"
    // v1.28 (Amber / Aaron's pages, Ch.34-37): Rai carries a katana at the hip and fights with it - drawn only for sword
    // moves, back in the sheath for his MMA. Katana Draw (down-forward + K) chains into a return cut on J.
    normals: { qcfHeavy: 'katanaDraw' },
    // three Rais (per Amber + Aaron's transformation pages): base (blue aura) -> Overflow Level 1 (red eyes, cracked skin,
    // purple-black darkness; same black gi) -> press again in Level 1 -> Overflow Level 2: Dark Impulse (black body, red gi
    // and headband ties, red aura). v1.18 (Aaron: forms amplify strength, speed, durability): Level 1 = +15% power, +10% speed,
    // takes 80% damage; Dark Impulse = +30% / +20% / takes 68%. Placeholder numbers until Aaron sets exact ones.
    transform: { overflow: 'natural', id: 'overflow1', label: 'OVERFLOW LEVEL 1', dur: 720, powr: 1.15, spd: 1.1, defense: .8, walkMul: .85, visual: { eyes: '#ff2a2a', marks: '#120818', vapor: '#140a20', aura: '#5a3a8a' } },
    transformStages: [
      // walkMul (v1.16, Shun's UAT): each form moves differently - Level 1 advances braced and heavy, Dark Impulse stalks.
      // Only the walk is slower; strikes, dashes and the rest keep the form's speed boost. All forms keep the paired
      // double-leg takedown: tested against the shoulder throw and the slam, it is the one whose hands stay on the opponent.
      { overflow: 'natural', id: 'overflow1', label: 'OVERFLOW LEVEL 1', dur: 720, powr: 1.15, spd: 1.1, defense: .8, walkMul: .85, visual: { eyes: '#ff2a2a', marks: '#120818', vapor: '#140a20', aura: '#5a3a8a' } },
      { overflow: 'natural', id: 'darkImpulse', label: 'OVERFLOW LEVEL 2: DARK IMPULSE', dur: 720, powr: 1.3, spd: 1.2, defense: .68, walkMul: .7, visual: { eyes: '#ff1a1a', marks: '#120006', vapor: '#14000a', aura: '#b0102a' } }
    ],
    moves: {
      katanaDraw: S('Katana Draw', 'slash2', 6, 4, 18, 82, 1.45, { hs: 26, push: 3, eff: 'stagger', blade: true, limb: 'blade', pow: 1.35, chain: { light: 'returnCut' } }),
      returnCut: S('Return Cut', 'slash', 4, 4, 16, 60, 1.4, { hs: 24, push: 4, blade: true, limb: 'blade', pow: 1.2 }),
      // Aaron: blue Kani gathered at the fingertips, then an explosion (it was an orange fireball)
      bakuhatsu: P('Bakuhatsu', 'blast', [K(.2, 17, 70, 'explosive', '#3a9aff')], { s: 11, fingertip: '#3a9aff', kani: true }),
      // a focused point at one fingertip, then one big explosion. Charge time and reach are placeholders: Aaron hasn't set them
      bakuhatsuConcentrate: BURST('Bakuhatsu: Concentrate', 'fingertip', 50, 30, 10, 26, 150, { radius: 2.7, ahead: 2.1, overwhelm: true }, { fingertip: '#3a9aff', super: 1 }),
      // Aaron (Dec 19): Void Calamity is a deflect / defensive move. The sphere stands in front of him: shots go back, beams, blows
      // and Light Judgment break on it (sim.js wards, updateOrb)
      voidCalamity: WARD('Void Calamity', 6, 40, 18, { kind: 'void', color: '#8a3aff', push: 6 }, { cost: 25, deflect: { radius: 2, reflect: true } }),
      risingBakuhatsu: { ...S('Rising Bakuhatsu', 'rising', 5, 9, 26, 100, 1.05, { cost: 25, kani: true, hs: 30, eff: 'launch', pow: 1.6, inv: [1, 10], rise: 7, vfx: 'explode' }), kaniFx: 1.2 },
      hyperAwareness: C('Hyper Awareness', 'hit', 'awarenessStrike'),
      awarenessStrike: S('Hyper Awareness', 'power', 2, 5, 16, 95, 1.45, { push: 5, eff: 'blow', track: true, pow: 1.6, vfx: 'explode' }),
      mimicry: { label: 'Mimicry', anim: 'install', s: 10, a: 2, r: 14, cost: 25, install: 'mimicry' },
      // a blue eruption in every direction that fills the space around him so it can't miss (it can be blocked), and costs him:
      // his Kani empties and he is left slow ("leaves Rai severely exhausted")
      bakuhatsuInfinite: BURST('Bakuhatsu: Infinite', 'install', 50, 24, 16, 44, 200, { radius: 9, ahead: 0 }, { super: 1, fingertip: '#3a9aff', exhaust: 210 }),
      darkFang: R('Dark Fang', 'slash', 75, 2, SCRIPT(8, 4, 22, 'dark', { dmg: 120, blade: true, anim: 'slash2' }, 'void', { blade: true }), { blade: true, limb: 'blade', step: 11 }),
      darkImpulse: TF('Overflow'),   // Level 1 first, Level 2 (Dark Impulse) from inside Level 1
      overflow2: R('Overflow Level 2', 'power', 100, 3, CINE(10, 5, 30, 'void', 170, 'void', { blade: true, teleport: true }), { overflow: true })
    }
  },
  // =================================================================== KEKKUSHIN (v1.28, Shun's brief; name pending Amber + Aaron)
  kekkushin: {
    kekku: ['maliceSwarm'],
    style: 'Swarm / Shadow', identity: 'Every shadow is one of them',
    specials: { neutral: 'blast', fwd: 'rush', back: 'rising', down: 'rising' },
    // I or →+I: Malice Swarm (Level 2 cost, 75 KANI). Tell: a 0.2 s super flash, then ~0.55 s of stillness, a head tilt and one low laugh before the
    // lunge - guard, step or hit it out. Only a clean hit starts the swarm; on block or whiff it is a long, punishable
    // recovery. ~27% of a standard 1000 HP bar before the usual damage scaling.
    supers: { l1: 'maliceSwarm', l2: 'maliceSwarm', ult: 'ultimate' },
    moves: {
      maliceSwarm: R('Kekkushin: Malice Swarm', 'dash', 75, 2, {
        hits: 0, every: 1, dmg: 0, style: 'shadow', fin: {}, finisher: 'shadow', cinematic: false,
        swarm: { radius: 1.35, angles: [0, 1.75, 3.2, 4.6], firstHit: 40, every: 12, order: [1, 3, 2, 0, 2, 1], heights: ['high', 'mid', 'low', 'mid', 'high', 'mid'],
          dmg: 27, pow: 1.15, finGap: 10, fin: { dmg: 135, pow: 2.6 }, release: 16 }
      }, { s: 44, a: 7, r: 40, step: 14, reach: 1.35, dmg: 30, tell: 'malice', freeze: 12 })
    }
  },
  // =================================================================== NICO
  nico: {
    // v1.41 (Aaron: he looked like Wolverine): both katanas stay in his hands the whole fight, as on his combat sheet. The
    // v1.22 pop-out blades are off; bring them back with retractable: true here and grip.drawn: true in characters3d.js
    kekku: ['cancel', 'predatorsHunt'],
    style: 'Rushdown / Duelist', identity: 'Shuts down your techniques',
    specials: { neutral: 'bathynomus', fwd: 'vulcanStrike', back: 'capoeira', down: 'capoeira', dp: 'capoeira', guard: 'cancel' },
    supers: { l1: 'vulcanBarrage', l2: 'predatorsHunt', ult: 'twinFang' },
    gauge: { kind: 'pressure', label: 'PRESSURE', color: '#5aa8ff', onHit: 12, decayAfter: 180, decay: .25 },
    moves: {
      // rapid separate slices, each letting go a beam of light (beam colour and count to be confirmed on Aaron's panels)
      bathynomus: P('Bathynomous Slice', 'slash', [K(.2, 22, 25, 'slash', '#4aa4ff', { eff: 'none' })], { s: 8, a: 20, r: 15, blade: true, limb: 'blade', volley: { every: 6, count: 4 }, sliceFx: true, gaugeBoost: 'pressure' }),
      // bright green explosive Kani: the blade comes down and the ground around it erupts
      vulcanStrike: BURST('Vulcan Strike', 'overhead', 25, 12, 8, 20, 92, { radius: 2.0, ahead: 1.0, color: '#14e044', eff: 'stagger', ground: true }, { step: 11, blade: true, limb: 'blade', fingertip: '#14e044', tipAt: 'blade', armor: 1, pow: 1.5, gaugeBoost: 'pressure' }),
      capoeira: S('Capoeira Kick', 'capoeira', 6, 8, 24, 80, 1.15, { cost: 25, hs: 30, eff: 'launch', limb: 'ftR', pow: 1.4, inv: [1, 6] }),
      cancel: { label: 'Cancel', anim: 'install', s: 8, a: 2, r: 16, cost: 25, install: 'cancel', cooldown: 1200, radius: 3.4, dur: 360 },
      vulcanBarrage: R('Vulcan Barrage', 'rush', 50, 1, SCRIPT(7, 4, 20, 'slash', { dmg: 85, blade: true, anim: 'slash' }, 'cross', { blade: true }), { blade: true, limb: 'blade', step: 13 }),
      predatorsHunt: R("Predator's Hunt", 'rush', 75, 2, SCRIPT(10, 4, 20, 'slash', { dmg: 105, blade: true, anim: 'slash2' }, 'cross', { blade: true, teleport: true }), { blade: true, limb: 'blade', step: 13, apply: { suppress: 300 } }),
      twinFang: R('Twin Fang Execution', 'slash', 100, 3, CINE(12, 4, 26, 'slash', 175, 'cross', { blade: true, kicks: true, teleport: true }), { blade: true, limb: 'blade', step: 13 })
    }
  },
  // =================================================================== SHANTI (hands & feet)
  shanti: {
    kekku: ['salonStrike', 'salonBind', 'salonShield'],   // Salon (her hair) is her Kekku; Durga's techniques are Kani
    style: 'Control / Counter-Attacker', identity: 'Defends against your techniques',
    specials: { neutral: 'durgasBreath', guard: 'durgasGrace', down: 'lotusSweep', fwd: 'sacredStep', back: 'sacredStepBack', up: 'salonStrike', qcf: 'salonBind', qcb: 'salonShield' },
    supers: { l1: 'durgasJudgment', l2: 'divineGrace', ult: 'durgasFinal' },
    gauge: { kind: 'discipline', label: 'DISCIPLINE', color: '#ff5ab4', onCounter: 34, onPerfect: 15 },
    moves: {
      // the preparation is hidden inside defensive palm blocks (they really block), then a purple blast (Aaron, Dec 19)
      durgasBreath: P("Durga's Breath", 'palms', [K(.46, 13, 98, 'breath', '#9a3aff')], { s: 19, pow: 1.4, palmBlock: true, gaugeBoost: 'discipline' }),
      // a large purple barrier: nothing gets through while it stands, and whoever is pressed against it is pushed off
      durgasGrace: WARD("Durga's Grace", 4, 42, 14, { kind: 'grace', color: '#9a3aff', push: 6 }),
      // Salon: her own hair strikes, holds and hardens. First versions - the exact shapes aren't confirmed yet
      salonStrike: S('Salon: Hair Strike', 'blast', 10, 6, 20, 74, 2.9, { cost: 25, narrow: true, push: 3, eff: 'stagger', limb: null, hair: 'strike' }),
      salonBind: S('Salon: Hair Bind', 'blast', 13, 5, 22, 22, 3.1, { cost: 25, narrow: true, push: -1.2, hs: 52, eff: 'none', limb: null, hair: 'bind', apply: { slow: 60 } }),
      salonShield: WARD('Salon: Hair Shield', 3, 34, 14, { kind: 'hair', color: '#d8dde6', push: 2 }, { hair: 'shield' }),
      lotusSweep: S('Lotus Sweep', 'lotus', 9, 14, 20, 45, 1.5, { cost: 25, push: 4.5, eff: 'stagger', track: true, limb: 'ftR', multihit: { every: 7, count: 2 }, spin: 1 }),
      sacredStep: M('Sacred Step', { speed: 9, dir: 1, inv: [1, 10] }, { gaugeBoost: 'discipline', a: 12 }),
      sacredStepBack: M('Sacred Step', { speed: 9, dir: -1, inv: [1, 10] }, { gaugeBoost: 'discipline', a: 12 }),
      durgasJudgment: R("Durga's Judgment", 'blast', 50, 1, SCRIPT(2, 10, 55, 'kani', { dmg: 95, anim: 'roundhouse' }, 'explosion'), { reach: 1.5, step: 9 }),
      divineGrace: { label: 'Divine Grace', anim: 'parry', s: 4, a: 40, r: 26, cost: 75, super: 2, counter: { from: 4, to: 44, trigger: 'hit', script: SCRIPT(6, 5, 28, 'kani', { dmg: 125, anim: 'roundhouse' }, 'explosion', { kicks: true }) } },
      durgasFinal: R("Durga's Final Judgment", 'roundhouse', 100, 3, CINE(8, 5, 28, 'kani', 180, 'beam', { kicks: true }), { reach: 1.5, step: 10, limb: 'ftR' })
    }
  },
  // =================================================================== ADRIAN
  adrian: {
    kekku: ['elementalStrike', 'fourSeasons', 'elementalBlack', 'fourRealms'],
    style: 'Master Swordsman / All-Rounder', identity: 'Few weaknesses',
    specials: { neutral: 'durgaCutter', fwd: 'swiftDraw', back: 'windStep', guard: 'hyperAwareness', down: 'elementalStrike', qcf: 'elementalStrike' },
    supers: { l1: 'fourSeasons', l2: 'mastersLesson', transform: 'elementalBlack', ult: 'fourRealms' },
    gauge: { kind: 'element', label: 'ELEMENT' },
    transform: { overflow: 'attained', id: 'elementalBlack', label: 'ELEMENTAL BLACK', dur: 720, spd: 1.18, kaniDmg: 1.3, elementBoost: 1.5, visual: { skin: '#08070a', hairGlow: '#b46aff', orbit: true, aura: '#7e43ff' } },
    moves: {
      hyperAwareness: C('Hyper Awareness', 'hit', 'awarenessStrike'),   // v1.33.0 Aaron: Adrian is a Hyper Awareness user (his guard slot was a spare Wind Step)
      awarenessStrike: S('Hyper Awareness', 'power', 2, 5, 16, 95, 1.45, { push: 5, eff: 'blow', track: true, pow: 1.6 }),
      durgaCutter: P('Durga Cutter', 'slash', [K(.32, 18, 82, 'blade', '#b07aff')], { s: 10, blade: true, pow: 1.2 }),
      swiftDraw: S('Swift Draw', 'slash2', 5, 9, 18, 88, 1.45, { cost: 25, push: 3, eff: 'stagger', step: 15, blade: true, limb: 'blade', pow: 1.4 }),
      windStep: M('Wind Step', { speed: 10, dir: -1, inv: [1, 9], behindIfClose: 2.2 }),
      elementalStrike: S('Elemental Strike', 'slash', 9, 4, 18, 90, 1.45, { cost: 25, push: 3, eff: 'stagger', blade: true, limb: 'blade', pow: 1.5, elemental: true }),
      fourSeasons: R('Four Seasons Slash', 'slash', 50, 1, SCRIPT(4, 8, 34, 'elements', { dmg: 100, blade: true, anim: 'slash2' }, 'elements', { blade: true }), { blade: true, limb: 'blade' }),
      mastersLesson: R("Master's Lesson", 'slash2', 75, 2, SCRIPT(9, 4, 22, 'slash', { dmg: 125, blade: true, anim: 'slash' }, 'cross', { blade: true, teleport: true, vanish: true }), { blade: true, limb: 'blade', step: 15 }),
      elementalBlack: TF('Elemental Black'),
      fourRealms: R('Elemental Black: Four Realms', 'slash', 100, 3, CINE(4, 12, 55, 'elements', 170, 'elements', { blade: true, endBehind: true }), { blade: true, limb: 'blade', overflow: true })
    }
  },
  // =================================================================== DIEGO
  diego: {
    kekku: ['tkPull', 'tkPush', 'gravitySlam', 'bladeOrbit', 'tkCrush', 'huntingGround', 'darkPredator', 'darkEsplanade', 'esplanadeUlt'],
    style: 'Rushdown / Telekinetic Brawler', identity: 'More dangerous when cornered',
    specials: { neutral: 'crossFang', fwd: 'tkPull', qcf: 'tkPull', back: 'tkPush', qcb: 'tkPush', down: 'gravitySlam', up: 'bladeOrbit', du: 'bladeOrbit', dp: 'tkCrush', guard: 'huntingGround' },
    normals: { fwdLight: 'twinFangD', dpLight: 'risingPredator' },
    supers: { l1: 'tagAssault', l2: 'darkPredator', transform: 'darkEsplanade', ult: 'esplanadeUlt' },
    gauge: { kind: 'instinct', label: 'PREDATOR INSTINCT' },
    passive: { lowHp: { below: .3, spd: 1.18, startup: -1 } }, dashMul: 1.3,
    transform: { overflow: 'natural', id: 'darkEsplanade', label: 'OVERFLOW LEVEL 2: DARK ESPLANADE', dur: 780, spd: 1.3, tkBoost: 1.6, visual: { skin: '#141018', eyes: '#c070ff', vapor: '#1a0828', aura: '#7c39ff', floatHair: true, field: '#9a5aff' } },
    moves: {
      twinFangD: S('Twin Fang', 'slash', 5, 4, 12, 34, 1.25, { hs: 20, push: 1, blade: true, limb: 'blade', pow: .9, multihit: { every: 5, count: 2 }, chain: { light: 'jab', heavy: 'launcher' } }),
      risingPredator: S('Rising Predator', 'uppercut', 5, 8, 24, 90, 1.2, { hs: 30, eff: 'launch', blade: true, limb: 'blade', pow: 1.4, inv: [1, 8], rise: 6 }),
      crossFang: P('Cross Fang', 'slash2', [K(.36, 15, 85, 'cross', '#9a5aff')], { s: 11, blade: true }),
      // Aaron: telekinesis moves objects, never people, and may expand, contract or combust them. Same inputs, same jobs:
      // Pull drags rubble in from behind them (it knocks them toward him), Push hurls it, Slam drops it, Crush swells one and blows it up
      tkPull: P('Telekinetic Pull', 'install', [K(.34, 17, 48, 'debris', '#9a5aff', { from: 'behind' })], { s: 10, a: 4, r: 16, tk: true }),
      tkPush: P('Telekinetic Push', 'blast', [K(.4, 19, 66, 'debris', '#9a5aff', { eff: 'blow' })], { s: 9, a: 4, r: 18, pow: 1.3, tk: true }),
      gravitySlam: P('Gravity Slam', 'install', [K(.55, 15, 78, 'debris', '#9a5aff', { eff: 'launch', h: 'over', from: 'above' })], { s: 10, a: 4, r: 20, pow: 1.4, tk: true }),
      bladeOrbit: { label: 'Blade Orbit', anim: 'install', s: 8, a: 2, r: 12, cost: 25, orbit: { dur: 300, dmg: 26, every: 18, radius: 1.3 } },
      tkCrush: { label: 'Telekinetic Crush', anim: 'install', s: 28, a: 3, r: 18, cost: 25, crush: { range: 8, dmg: 135, eff: 'stagger' }, pow: 1.7, tk: true, vfx: 'combust' },
      huntingGround: { label: 'Hunting Ground', anim: 'install', s: 10, a: 2, r: 12, cost: 25, zone: { radius: 2.4, dur: 420, effect: 'slow', strength: .55, color: '#9a5aff', at: 'opponent' } },
      // creator confirmed: so fast it looks like teleporting, but he really runs - face, back, shin, hamstring, from a new side
      // every time. sim.js updateRush moves him around the target step by step; he never disappears.
      tagAssault: R('Tag Assault', 'dash', 50, 1, SCRIPT(10, 6, 17, 'assault', { dmg: 95, anim: 'power' }, 'assault', { assault: [
        ['cross', 'handR', 'high', .1], ['frontkick', 'ftR', 'mid', 2.9], ['sweep', 'ftR', 'low', 1.5], ['hook', 'handL', 'low', 3.5], ['hook', 'handL', 'high', -.9],
        ['roundhouse', 'ftR', 'mid', -2.4], ['cross', 'handR', 'mid', 1.2], ['sweep', 'ftR', 'low', 2.7], ['uppercut', 'handR', 'high', .4], ['roundhouse', 'ftR', 'high', -1.6]] }), { step: 15 }),
      darkPredator: B('Dark Predator', 75, 2, { id: 'darkPredator', label: 'DARK PREDATOR', dur: 540, spd: 1.2, startup: -1, tkBoost: 1.3, visual: { field: '#7c39ff', debris: true } }),
      darkEsplanade: TF('Overflow: Dark Esplanade'),
      esplanadeUlt: R('Overflow: Dark Esplanade', 'install', 100, 3, CINE(12, 4, 26, 'dark', 175, 'tk', { blade: true, teleport: true, debris: true }), { overflow: true, reach: 2.5, track: true, step: 15 })
    }
  },
  // =================================================================== ROGER
  roger: {
    kekku: ['spikeShot', 'spikeRain', 'spikeCharge', 'spikeBurst', 'thousandSpikes', 'predatorsRampage', 'rogerOverflow', 'impalerKing'],
    style: 'Berserker / Aggression', identity: 'Predictable — but brutal',
    specials: { neutral: 'spikeShot', fwd: 'spikeCharge', down: 'spikeBurst', guard: 'spikeBurst', back: 'savageLeap', up: 'spikeRain', qcf: 'spikeRain' },
    supers: { l1: 'thousandSpikes', l2: 'predatorsRampage', transform: 'rogerOverflow', ult: 'impalerKing' },
    gauge: { kind: 'bloodlust', label: 'BLOODLUST', color: '#e0202a', onHit: 8, onHurt: 6, decayAfter: 240, decay: .2 },
    transform: { overflow: 'artificial', id: 'rogerOverflow', label: 'ARTIFICIAL OVERFLOW', dur: 720, powr: 1.2, spd: 1.12, gaugeMul: 2, visual: { skin: '#0c0a0a', eyes: '#ff1a1a', vapor: '#140404', aura: '#a01010', spikes: 1.6 } },
    moves: {
      spikeShot: P('Spike Shot', 'blast', [-.14, -.05, .05, .14].map(spread => K(.12, 19, 26, 'spike', '#6a35b8', { eff: 'none', spread })), { spikes: true }),
      spikeCharge: S('Spike Charge', 'dash', 9, 14, 20, 100, 1.25, { cost: 25, push: 5, eff: 'blow', step: 11, armor: 1, pow: 1.6, spikes: true }),
      // v1.43 Aaron's video: spikes stab down out of the air where the opponent stands; the dust gives it away, so step off the spot
      spikeRain: { label: 'Spike Rain', anim: 'install', s: 12, a: 2, r: 20, cost: 25, spikes: true, trap: { delay: 22, radius: .95, dmg: 90, eff: 'launch', style: 'spikes' } },
      spikeBurst: { label: 'Spike Burst', anim: 'charge', s: 7, a: 6, r: 22, cost: 25, push: { radius: 2.3, dmg: 75, eff: 'blow' }, inv: [1, 7], pow: 1.4, spikes: true },
      savageLeap: S('Savage Leap', 'overhead', 6, 22, 18, 110, 1.4, { cost: 25, leap: { vy: 8.5, speed: 7 }, h: 'over', eff: 'trip', track: true, pow: 1.7, spikes: true }),
      thousandSpikes: P('Thousand Spikes', 'charge', [-.2, -.07, .07, .2].map(spread => K(.13, 20, 14, 'spike', '#6a35b8', { eff: 'none', spread })), { s: 14, a: 30, r: 20, cost: 50, super: 1, volley: { every: 3, count: 10 }, spikes: true }),
      predatorsRampage: R("Predator's Rampage", 'dash', 75, 2, SCRIPT(7, 6, 30, 'spikes', { dmg: 130 }, 'spikes'), { armor: 2, spikes: true }),
      rogerOverflow: TF('Artificial Overflow'),
      impalerKing: R('Overflow: Impaler King', 'dash', 100, 3, CINE(10, 5, 30, 'spikes', 180, 'spikes'), { overflow: true, spikes: true })
    }
  },
  // =================================================================== TENGANISHA
  tenganisha: {
    kekku: ['phantomArm', 'creepingHand', 'twistedKick', 'detachedRush', 'unnaturalAssault', 'secondTornado', 'tengOverflow', 'tornadoUlt'],
    style: 'Trickster / Mix-Up', identity: 'Nothing he does is safe to read',
    specials: { neutral: 'phantomArm', down: 'creepingHand', qcf: 'creepingHand', back: 'twistedKick', up: 'twistedKick', fwd: 'detachedRush', guard: 'falseOpening' },
    supers: { l1: 'unnaturalAssault', l2: 'secondTornado', transform: 'tengOverflow', ult: 'tornadoUlt' },
    transform: { overflow: 'artificial', id: 'tengOverflow', label: 'ARTIFICIAL OVERFLOW', dur: 720, powr: 1.2, spd: 1.12, startup: -2, reachMul: 1.3, visual: { skin: '#0c0a10', eyes: '#ff1a1a', vapor: '#100410', aura: '#6a3ad0', jitter: true } },
    moves: {
      phantomArm: S('Phantom Arm', 'cross', 10, 5, 18, 70, 3.2, { cost: 25, eff: 'stagger', pow: 1.2 }),
      // v1.43 Aaron's video: a loose hand crawls across the floor and pulls the opponent's feet away (blocked low)
      creepingHand: S('Creeping Hand', 'blast', 18, 5, 22, 65, 4.2, { cost: 25, h: 'low', hs: 30, push: -.6, eff: 'trip', track: true, limb: 'handL', pow: 1.2 }),
      twistedKick: S('Twisted Kick', 'roundhouse', 12, 5, 18, 78, 1.4, { cost: 25, h: 'over', eff: 'stagger', behind: true, track: true, limb: 'ftR', pow: 1.3, spin: 1, hop: 4 }),
      detachedRush: S('Detached Rush', 'dash', 6, 14, 18, 80, 1.25, { cost: 25, push: 2.5, eff: 'stagger', step: 11, curve: 1, pow: 1.3 }),
      falseOpening: { ...C('False Opening', 'hit', 'falseStrike'), anim: 'hurtMid', a: 24 },
      falseStrike: S('False Opening', 'roundhouse', 2, 5, 16, 92, 1.6, { push: 5, eff: 'blow', track: true, behind: true, limb: 'ftR', pow: 1.6, spin: 1 }),
      unnaturalAssault: R('Unnatural Assault', 'dash', 50, 1, SCRIPT(7, 6, 24, 'dark', { dmg: 90 }, 'void', { teleport: true, kicks: true }), { s: 22 }),
      secondTornado: S('Second Tornado', 'spinSlash', 10, 30, 22, 22, 1.7, { cost: 75, super: 2, hs: 24, push: .6, track: true, limb: 'ftR', multihit: { every: 4, count: 7 }, spin: 3, suck: 3.5, finisherHit: { dmg: 110, eff: 'blow', pow: 2.4 } }),
      tengOverflow: TF('Artificial Overflow'),
      tornadoUlt: R('Overflow: Second Tornado', 'spinSlash', 100, 3, CINE(12, 4, 26, 'tornado', 175, 'tornado', { teleport: true, kicks: true, spin: true }), { overflow: true, reach: 1.8, track: true, spin: 2, step: 6 })
    }
  },
  // =================================================================== SEMUDA
  semuda: {
    kekku: ['glassGaze', 'fracturePalm', 'crystalBurst', 'blackDust', 'phantomStep', 'hallOfGlass', 'failedExperiment', 'semudaOverflow', 'fallenStar'], kekkuPassive: true,
    style: 'Hybrid Fighter / Energy Controller', identity: 'Turns you to glass',
    specials: { neutral: 'glassGaze', fwd: 'fracturePalm', qcf: 'meteorShower', down: 'meteorShower', charge: 'charmNebula', back: 'charmNebula', guard: 'crystalBurst', up: 'blackDust', dp: 'phantomStep', qcb: 'phantomStep' },
    supers: { l1: 'hallOfGlass', l2: 'oblivion', l3: 'failedExperiment', transform: 'semudaOverflow', ult: 'fallenStar' },
    gauge: { kind: 'gaze', label: 'GLASS STARE' },
    passive: { regen: { perSec: .0035, delay: 120 } },
    transform: { overflow: 'artificial', id: 'semudaOverflow', label: 'ARTIFICIAL OVERFLOW', dur: 720, regenMul: 3, kaniDmg: 1.3, gazeMul: 1.5, visual: { marks: '#16051c', eyes: '#d080ff', vapor: '#140418', aura: '#b03aff', floatHair: true } },
    moves: {
      glassGaze: { label: 'Glass Stare', anim: 'install', s: 10, a: 16, r: 14, cost: 25, gaze: { range: 6, perFrame: 2.2 } },
      fracturePalm: S('Fracture Palm', 'jab', 4, 3, 12, 45, 1.1, { hs: 18, push: 1, limb: 'handL', pow: 1.0, apply: { gaze: 22 } }),
      meteorShower: P('Meteor Shower', 'install', [K(.24, 0, 20, 'meteor', '#b8a898', { eff: 'none', h: 'over' })], { s: 14, r: 18, meteor: { count: 9, spread: 2.4 } }),
      charmNebula: { label: 'Charm Nebula Blast', anim: 'beam', s: 26, a: 34, r: 22, cost: 25, beam: { len: 20, w: .6, dmg: 18, every: 5, color: '#ff4ab8' } },   // pink (Aaron)
      blackDust: { label: 'Black Dust Regeneration', anim: 'charge', s: 10, a: 40, r: 10, cost: 50, heal: .16, healFx: 'blackDust' },
      crystalBurst: { label: 'Crystal Burst', anim: 'charge', s: 5, a: 6, r: 20, cost: 25, push: { radius: 2.3, dmg: 55, eff: 'blow' }, inv: [1, 6], pow: 1.3, apply: { gaze: 15 }, vfx: 'glass' },
      phantomStep: M('Phantom Step', { speed: 0, teleport: 3.2, inv: [1, 10] }, { s: 3, a: 8 }),
      hallOfGlass: B('Hall of Glass', 50, 1, { id: 'hallOfGlass', label: 'HALL OF GLASS', dur: 720, gazeMul: 2, meteorBonus: 6, visual: { field: '#c8f0ff', glassFloor: true } }),
      oblivion: { label: 'Charm Nebula: Oblivion', anim: 'beam', s: 44, a: 46, r: 26, cost: 75, super: 2, beam: { len: 26, w: 1.0, dmg: 34, every: 5, color: '#ff4ab8', cancelProj: true } },
      failedExperiment: B('Failed Experiment', 100, 2, { id: 'failedExperiment', label: 'FAILED EXPERIMENT', dur: 720, powr: 1.45, noGuard: true, regenMul: 4, visual: { marks: '#16051c', eyes: '#e0a0ff', floatHair: true, aura: '#b03aff', vapor: '#140418' } }),
      semudaOverflow: TF('Artificial Overflow'),
      fallenStar: R('Overflow: Fallen Star', 'install', 100, 3, CINE(12, 4, 26, 'meteor', 180, 'nebula', { ranged: true }), { overflow: true, reach: 9, track: true, step: 0, crushHit: true })
    }
  },
  // =================================================================== DAMMO
  dammo: {
    kekku: ['shadowSpike', 'shadowGrasp', 'shadowRush', 'shadowForm', 'blackFlood', 'labNightmare', 'dammoOverflow', 'endlessDarkness'],
    style: 'Pressure / Trap', identity: 'Arena control — hard to approach',
    specials: { neutral: 'shadowSpike', down: 'shadowGrasp', qcf: 'shadowGrasp', fwd: 'shadowRush', guard: 'shadowForm', back: 'shadowForm' },
    supers: { l1: 'blackFlood', l2: 'labNightmare', transform: 'dammoOverflow', ult: 'endlessDarkness' },
    gauge: { kind: 'corruption', label: 'CORRUPTION', color: '#7a2aff' },
    transform: { overflow: 'artificial', id: 'dammoOverflow', label: 'ARTIFICIAL OVERFLOW', dur: 720, powr: 1.2, reachMul: 1.25, startup: -2, visual: { skin: '#0e0c10', eyes: '#ff1a1a', vapor: '#0a0410', aura: '#4a1a8a' } },
    moves: {
      shadowSpike: P('Shadow Spike', 'blast', [K(.26, 15, 75, 'shadow', '#5a1aa8', { apply: { corruption: 18 } })], { shadow: true }),
      shadowGrasp: { label: 'Shadow Grasp', anim: 'install', s: 10, a: 2, r: 18, cost: 25, shadow: true, trap: { delay: 22, radius: .9, dmg: 80, eff: 'launch', style: 'hand', apply: { corruption: 20 } } },
      shadowRush: S('Shadow Rush', 'dash', 8, 12, 18, 85, 1.25, { cost: 25, push: 3, eff: 'stagger', step: 12, pow: 1.3, inv: [4, 14], shadow: true, apply: { corruption: 18 } }),
      shadowForm: M('Shadow Form', { speed: 3, dir: -1, inv: [1, 22] }, { cost: 15, a: 22, shadow: true }),
      blackFlood: P('Black Flood', 'charge', [K(1.1, 11, 120, 'flood', '#2a0a4a', { eff: 'trip', h: 'low', ground: true, apply: { corruption: 30 } })], { s: 14, r: 20, cost: 50, super: 1, pow: 1.5, shadow: true }),
      labNightmare: { label: 'Laboratory Nightmare', anim: 'install', s: 12, a: 2, r: 22, cost: 75, super: 2, shadow: true, trap: { delay: 14, radius: 1.4, dmg: 30, eff: 'none', style: 'hand', apply: { corruption: 40 }, script: SCRIPT(8, 5, 22, 'shadow', { dmg: 120 }, 'shadow', { ranged: true }) } },
      dammoOverflow: TF('Artificial Overflow'),
      endlessDarkness: R('Artificial Overflow: Endless Darkness', 'install', 100, 3, CINE(12, 4, 26, 'shadow', 180, 'shadow', { ranged: true }), { overflow: true, reach: 9, track: true, step: 0, crushHit: true, shadow: true })
    }
  },
  // =================================================================== AKILA
  akila: {
    style: 'Pressure Fighter / Footsies Master', identity: 'Overpowers your techniques',
    specials: { neutral: 'kaniBurst', guard: 'intercept', down: 'monkeySweep', back: 'skybreaker', dp: 'skybreaker', fwd: 'flowStep', up: 'vault', qcf: 'fiveOpenings', qcb: 'whirlwindStaff', du: 'crushingPole', charge: 'stopHit' },
    normals: { fwdLight: 'straightLead', qcfHeavy: 'sideKick' },
    supers: { l1: 'eightWinds', l2: 'masterFundamentals', l3: 'infiniteLesson', ult: 'durgasPole', transform: 'hyperAwarenessA' },
    passive: { recovery: .72, spd: 1.06 },
    poleReach: 1.6, poleHold: 2.6,   // v1.28.6 Power Pole (25 s after Crushing Pole): staff strikes reach 1.6x, the pole stays out (extend 2.6 = ~1.7 m)
    moves: {
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),   // v1.33.0 Aaron's Hyper Awareness users
      straightLead: S('Straight Lead', 'jab', 3, 3, 8, 40, 1.15, { hs: 16, push: .8, limb: 'handL', pow: .8, chain: { light: 'cross', heavy: 'roundhouse' } }),
      sideKick: S('Side Kick', 'frontkick', 8, 4, 16, 80, 1.65, { push: 4, eff: 'stagger', limb: 'ftR', pow: 1.3 }),
      kaniBurst: { label: 'Kani Burst', anim: 'blast', s: 7, a: 4, r: 14, cost: 25, push: { radius: 2.2, dmg: 70, eff: 'blow' }, pow: 1.4 },
      intercept: C('Intercept', 'startup', 'interceptStrike', { a: 18 }),
      interceptStrike: S('Intercept', 'jab', 1, 4, 12, 80, 1.6, { push: 3, eff: 'stagger', pow: 1.4 }),
      monkeySweep: S('Monkey Sweep', 'sweep', 8, 5, 18, 70, 1.7, { cost: 25, h: 'low', eff: 'trip', track: true, blade: true, limb: 'blade' }),
      skybreaker: S('Skybreaker', 'uppercut', 6, 8, 22, 85, 1.5, { cost: 25, hs: 30, eff: 'launch', blade: true, limb: 'blade', pow: 1.4, inv: [1, 7], rise: 4 }),
      flowStep: M('Flow Step', { speed: 8, dir: 1, inv: [1, 4], cancel: true }, { cost: 0, a: 8 }),
      vault: S('Vault', 'jump', 4, 20, 10, 0, 0, { cost: 10, leap: { vy: 8, speed: 8, over: true } }),
      fiveOpenings: R('Five Openings', 'jab', 25, 0, SCRIPT(4, 6, 24, 'kani', { dmg: 70, anim: 'frontkick' }, 'explosion', { kicks: true }), { s: 6, a: 10, r: 16, step: 8 }),
      whirlwindStaff: S('Whirlwind Staff', 'spinSlash', 8, 20, 16, 30, 1.6, { cost: 25, track: true, blade: true, limb: 'blade', multihit: { every: 6, count: 3 }, spin: 2, deflect: { radius: 2.2 } }),
      crushingPole: S('Crushing Pole', 'overhead', 20, 5, 22, 140, 3.1, { cost: 25, h: 'over', push: 2, eff: 'trip', blade: true, limb: 'blade', pow: 1.9, vfx: 'explode', extend: 3.6, polePower: 1500 }),   /* v1.28.5 longer; v1.28.6 also switches the Power Pole on for 25 s */   // v1.28 (Amber): the pole EXTENDS (Shun's staff: 1.2 -> 2.1 m) - reach 1.7 -> 2.5
      stopHit: C('Stop Hit', 'advance', 'stopHitStrike', { a: 30 }),
      stopHitStrike: S('Stop Hit', 'frontkick', 1, 5, 14, 130, 1.8, { push: 5, eff: 'blow', limb: 'ftR', pow: 1.9 }),
      eightWinds: R('Eight Winds', 'jab', 50, 1, SCRIPT(8, 5, 22, 'kani', { dmg: 100 }, 'explosion', { kicks: true, blade: true })),
      masterFundamentals: B('Master of Fundamentals', 75, 2, { id: 'fundamentals', label: 'MASTER OF FUNDAMENTALS', dur: 600, spd: 1.15, powr: 1.2, startup: -1, kaniDmg: 1.3 }),
      infiniteLesson: B('Infinite Lesson', 50, 1, { id: 'infiniteLesson', label: 'INFINITE LESSON', dur: 360, spd: 1.12, recovery: .7, counterMul: 1.5 }),
      durgasPole: { label: "Durga's Pole", anim: 'cross', s: 40, a: 4, r: 40, cost: 100, super: 3, dmg: 320, reach: 4.4, extend: 6.2, h: 'mid', hs: 40, bs: 30, push: 9, eff: 'blow', blade: true, limb: 'blade', pow: 3, quiet: true, vfx: 'pole' }
    }
  },
  // =================================================================== DIASTRE
  diastre: {
    kekku: ['fearPulse', 'nightmareStrike', 'hallOfFear', 'liberation', 'apexPredatorD', 'fearIncarnate', 'beastKingsGrip', 'predatorFrenzy'], kekkuPassive: true,
    style: 'Juggernaut Brawler / Fear Fighter', identity: 'Fear makes you weaker',
    specials: { neutral: 'tyrantFist', qcf: 'tyrantFist', fwd: 'predatorRush', back: 'savageUppercut', dp: 'savageUppercut', down: 'crushingGrip', qcb: 'crushingGrip', guard: 'fearPulse', up: 'kingsWrath', du: 'nightmareStrike' },
    normals: { fwdLight: 'predatorsClaw' },
    supers: { l1: 'dreadDominion', l2: 'hallOfFear', transform: 'liberation', ult: 'apexPredatorD' },
    gauge: { kind: 'fear', label: 'FEAR' },
    passive: { aura: { debuff: 'fear', radius: 3.5, perFrame: .22 } }, dashMul: 1.4,
    transform: { overflow: 'valore', id: 'liberation', label: 'LIBERATION: VALORE LV.3', dur: 780, spd: 1.15, powr: 1.2, auraMul: 3, grabMul: 1.5, visual: { eyes: '#ff1a1a', marks: '#1a0004', vapor: '#200004', aura: '#c01020', claws: true, floatHair: true },
      specialsOverride: { fwd: 'fearIncarnate', down: 'beastKingsGrip', neutral: 'predatorFrenzy' } },
    moves: {
      predatorsClaw: S("Predator's Claw", 'slash', 3, 3, 10, 40, 1.1, { pow: .9, apply: { fear: 6 }, chain: { light: 'cross', heavy: 'roundhouse' } }),
      tyrantFist: S('Tyrant Fist', 'cross', 9, 4, 16, 105, 1.3, { cost: 25, push: 4, eff: 'stagger', pow: 1.6 }),
      predatorRush: S('Predator Rush', 'dash', 9, 14, 20, 100, 1.3, { cost: 25, push: 5, eff: 'blow', step: 11, armor: 1, pow: 1.6 }),
      savageUppercut: S('Savage Uppercut', 'uppercut', 7, 8, 24, 100, 1.2, { cost: 25, hs: 30, eff: 'launch', pow: 1.6, inv: [1, 7], rise: 5 }),
      crushingGrip: G('Crushing Grip', 150),
      fearPulse: { label: 'Fear Pulse', anim: 'charge', s: 10, a: 6, r: 16, cost: 25, push: { radius: 4, dmg: 20, eff: 'stagger' }, apply: { fear: 35 }, pow: 1.2, vfx: 'fear' },
      kingsWrath: { label: "King's Wrath", anim: 'overhead', s: 16, a: 5, r: 22, cost: 25, push: { radius: 2.8, dmg: 95, eff: 'trip' }, pow: 1.8, vfx: 'explode' },
      nightmareStrike: S('Nightmare Strike', 'power', 18, 5, 18, 95, 1.4, { cost: 25, h: 'over', push: 4, eff: 'stagger', feint: true, pow: 1.5, apply: { fear: 15 } }),
      fearIncarnate: S('Fear Incarnate', 'dash', 7, 12, 18, 105, 1.4, { cost: 25, push: 4, eff: 'blow', step: 13, pow: 1.7, apply: { fear: 25 }, claws: true }),
      beastKingsGrip: G("Beast King's Grip", 240),
      predatorFrenzy: R('Predator Frenzy', 'slash', 25, 0, SCRIPT(6, 4, 22, 'claw', { dmg: 70 }, 'fear'), { s: 7, a: 12, r: 18, claws: true }),
      dreadDominion: R('Dread Dominion', 'rush', 50, 1, SCRIPT(7, 5, 26, 'claw', { dmg: 100 }, 'fear', { kicks: true }), { apply: { fear: 40 } }),
      hallOfFear: R('Valore: Hall of Fear', 'power', 75, 2, SCRIPT(9, 5, 24, 'fear', { dmg: 120 }, 'fear', { teleport: true, illusions: true }), { apply: { fear: 100 } }),
      liberation: TF('Liberation: Valore Level 3'),
      apexPredatorD: R('Valore Level 3: Apex Predator', 'power', 100, 3, CINE(12, 4, 26, 'claw', 180, 'slam', { illusions: true, kicks: true }), { overflow: true, apply: { fear: 100 } })
    }
  },
  // =================================================================== AWAR ARIES
  awar_aries: {
    kekku: ['perfectResponse'], kekkuPassive: true,
    style: 'Adaptive Weapon Master', identity: 'Adapts to your techniques',
    specials: { neutral: 'eclipseShot', qcf: 'eclipseBarrage', qcb: 'executionRound', fwd: 'tyrantCutter', down: 'bladeAndBullet', dp: 'uprisingKick', back: 'uprisingKick', up: 'omegaLeap', guard: 'perfectResponse', charge: 'noKing' },
    normals: { fwdHeavy: 'kingsKnee' },
    supers: { l1: 'rebellionsEdge', l2: 'eclipseRain', l3: 'vengeanceCannon', ult: 'rejectedProdigy' },
    gauge: { kind: 'counterData', label: 'COUNTER DATA', color: '#c41e30' },
    passive: { counterData: true }, dashMul: 1.25,
    moves: {
      kingsKnee: S("King's Knee", 'frontkick', 9, 4, 16, 75, 1.1, { push: 3, eff: 'stagger', limb: 'ftR', pow: 1.3, guardBreak: true }),
      eclipseShot: P('Eclipse Shot', 'cross', [K(.1, 30, 60, 'bullet', '#ff3a4a')], { s: 8, cost: 15, gun: true }),
      eclipseBarrage: P('Eclipse Barrage', 'cross', [K(.1, 30, 30, 'bullet', '#ff3a4a', { eff: 'none' })], { s: 8, a: 14, volley: { every: 5, count: 3 }, gun: true }),
      executionRound: P('Execution Round', 'cross', [K(.22, 13, 110, 'bullet', '#ff2a3a', { eff: 'blow' })], { s: 18, gun: true, pow: 1.5 }),
      tyrantCutter: S('Tyrant Cutter', 'slash2', 8, 8, 18, 90, 1.7, { cost: 25, push: 3, eff: 'stagger', step: 10, blade: true, limb: 'blade', pow: 1.4 }),
      bladeAndBullet: S('Blade & Bullet', 'slash', 7, 4, 18, 70, 1.4, { cost: 25, push: 2, eff: 'stagger', blade: true, gun: true, limb: 'blade', followShot: K(.1, 30, 45, 'bullet', '#ff3a4a') }),
      uprisingKick: S('Uprising Kick', 'capoeira', 6, 8, 24, 85, 1.15, { cost: 25, hs: 30, eff: 'launch', limb: 'ftR', pow: 1.4, inv: [1, 6] }),
      omegaLeap: S('Omega Leap', 'jump', 4, 22, 10, 0, 0, { cost: 10, leap: { vy: 9, speed: 9 } }),
      perfectResponse: { ...C('Perfect Response', 'any', 'responseStrike', { a: 26 }), cost: 0, needGauge: 50, projCounter: true },
      responseStrike: S('Perfect Response', 'slash2', 1, 5, 14, 105, 1.6, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.7, followShot: K(.1, 30, 40, 'bullet', '#ff3a4a') }),
      noKing: R('No King', 'slash', 25, 0, SCRIPT(1, 8, 50, 'slash', { dmg: 70, anim: 'cross' }, 'cross', { endBehind: true, teleport: true }), { s: 7, a: 12, r: 18, blade: true, limb: 'blade', step: 14 }),
      rebellionsEdge: R("Rebellion's Edge", 'slash', 50, 1, SCRIPT(7, 5, 24, 'slash', { dmg: 110, blade: true, anim: 'slash2' }, 'cross', { blade: true }), { blade: true, limb: 'blade' }),
      // v1.54.4 (Aaron: Nikki's basic beam hit harder than this and looked the same, "he needs that love also"): bigger, really red, and the hardest beam in the game
      vengeanceCannon: { label: 'Vengeance Cannon', anim: 'cross', s: 52, a: 56, r: 30, cost: 100, super: 3, gun: true, pow: 2.6, beam: { len: 26, w: 1.35, dmg: 41, every: 5, color: '#ff0a12', cancelProj: true, look: 'vengeance' } },
      eclipseRain: P('Eclipse Rain', 'cross', [-.18, -.06, .06, .18].map(spread => K(.11, 28, 16, 'bullet', '#ff3a4a', { eff: 'none', spread })), { s: 12, a: 40, r: 20, cost: 75, super: 2, volley: { every: 4, count: 10 }, backstep: 6, gun: true }),
      rejectedProdigy: R('The Rejected Prodigy', 'slash', 100, 3, CINE(12, 4, 26, 'slash', 180, 'cross', { blade: true, kicks: true, teleport: true, gunFinish: true }), { blade: true, limb: 'blade', inv: [1, 52] })
    }
  },
  // =================================================================== AKIRA
  akira: {
    kekku: ['replaceStep', 'phantomPressure', 'blindSpot', 'replaceBarrage', 'hojukosFinest'], kekkuPassive: true,
    style: 'MMA Prodigy / Pressure Fighter', identity: 'Never lets you use your techniques',
    specials: { neutral: 'bakuhatsuStrike', fwd: 'bakuhatsuRush', back: 'bakuhatsuUpper', dp: 'bakuhatsuUpper', down: 'bakuhatsuDrop', guard: 'interceptA', up: 'replaceStep', qcb: 'replaceStep', qcf: 'phantomPressure', du: 'clinchKnee', charge: 'blindSpot' },
    normals: { fwdLight: 'crossfire', fwdHeavy: 'liverShot', backLight: 'fingerJab' },
    supers: { l1: 'bakuhatsuCombo', l2: 'bakuhatsuConcentrateA', l3: 'hyperAwarenessA', ult: 'hojukosFinest' },
    gauge: { kind: 'clones', label: 'REPLACE CLONES', color: '#9fd4ff' },
    passive: { clones: 30 }, dashMul: 1.2,
    moves: {
      // v1.25 (Aaron): Akira knows Jeet Kune Do - his hands are as dangerous as his aura. Straight Lead (J) is the fastest
      // jab in the game; tap J again for the Straight Blast chain punches; back+J Finger Jab; Intercept stays on guard.
      jab: S('Straight Lead', 'jab', 3, 3, 9, 34, 1.2, { h: 'high', hs: 16, bs: 9, push: .6, step: 1.6, limb: 'handL', pow: .75, chain: { light: 'straightBlast', heavy: 'roundhouse' } }),
      straightBlast: S('Straight Blast', 'chainpunch', 3, 16, 12, 17, 1.1, { h: 'high', hs: 12, push: .5, step: 3, multihit: { every: 3, count: 5 }, limb: 'handR', pow: .8, chain: { heavy: 'liverShot' } }),
      fingerJab: S('Finger Jab', 'jab', 3, 2, 11, 24, 1.3, { h: 'high', hs: 28, push: .4, eff: 'stagger', limb: 'handL', pow: .6 }),
      crossfire: S('Crossfire', 'cross', 4, 6, 10, 32, 1.05, { hs: 18, push: .8, multihit: { every: 4, count: 2 }, pow: .9, chain: { light: 'hook', heavy: 'launcher' } }),
      liverShot: S('Liver Shot', 'hook', 8, 4, 14, 60, 1.0, { hs: 38, push: 1, pow: 1.2 }),
      bakuhatsuStrike: { ...S('Bakuhatsu', 'cross', 6, 4, 14, 85, 1.25, { cost: 25, push: 4, eff: 'stagger', pow: 1.5, vfx: 'explode' }), kaniFx: 1.15 },
      bakuhatsuRush: { ...R('Bakuhatsu Rush', 'rush', 25, 0, SCRIPT(4, 5, 22, 'explosive', { dmg: 60, anim: 'cross' }, 'explosion'), { s: 6, a: 12, r: 16, step: 10 }), kaniFx: 0.8 },
      bakuhatsuUpper: { ...S('Bakuhatsu Upper', 'uppercut', 5, 8, 24, 95, 1.1, { cost: 25, hs: 30, eff: 'launch', pow: 1.6, inv: [1, 7], rise: 6, vfx: 'explode' }), kaniFx: 1.2 },
      bakuhatsuDrop: { ...S('Bakuhatsu Drop', 'overhead', 14, 5, 18, 90, 1.3, { cost: 25, h: 'over', push: 3, eff: 'trip', pow: 1.6, vfx: 'explode' }), kaniFx: 1.3 },
      interceptA: C('Intercepting Fist', 'startup', 'interceptAStrike', { a: 16 }),
      interceptAStrike: { ...S('Intercepting Fist', 'cross', 1, 4, 12, 85, 1.5, { push: 3, eff: 'stagger', pow: 1.4 }), kaniFx: 0.9 },
      replaceStep: M('Replace Step', { teleport: 0, flank: true, inv: [1, 10] }, { cost: 10, clone: true }),
      phantomPressure: { ...P('Phantom Pressure', 'dash', [-.25, 0, .25].map(spread => K(.3, 12, 30, 'clone', '#9fd4ff', { eff: 'none', spread })), { s: 10, clone: true }), kaniFx: 0.7 },
      clinchKnee: G('Clinch Knee', 110, { grab: { style: 'knee' } }),
      blindSpot: { ...S('Blind Spot', 'hook', 3, 4, 14, 80, 1.3, { cost: 25, push: 3, eff: 'stagger', flankFirst: true, pow: 1.4, clone: true }), kaniFx: 0.9 },
      bakuhatsuCombo: { ...R('Bakuhatsu Combination', 'rush', 50, 1, SCRIPT(7, 5, 24, 'explosive', { dmg: 105, anim: 'uppercut' }, 'explosion', { kicks: true })), kaniFx: 0.95 },
      // a tiny blue point at one fingertip that becomes an enormous explosion; it overwhelms Awar's Vengeance Cannon
      bakuhatsuConcentrateA: BURST('Bakuhatsu: Concentrate', 'fingertip', 75, 34, 12, 28, 235, { radius: 4.2, ahead: 3.2, overwhelm: true }, { fingertip: '#3a9aff', super: 2 }),
      replaceBarrage: { ...R('Replace Barrage', 'rush', 75, 2, SCRIPT(10, 4, 22, 'clone', { dmg: 110 }, 'explosion', { teleport: true, clones: true, kicks: true }), { clone: true }), kaniFx: 0.9 },
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),
      hojukosFinest: { ...R("Hojuko's Finest", 'rush', 100, 3, CINE(10, 5, 28, 'clone', 180, 'explosion', { teleport: true, clones: true, kicks: true }), { inv: [1, 52] }), kaniFx: 1.1 }
    }
  },
  // =================================================================== RIKKU
  // v1.27.21 rebuilt from Aaron's Calamity War Encyclopedia (Dec 2026): Rikku, 12, tanto. Kekku: FACSIMILE - she takes on
  // an enemy-like form and the enemy's abilities, with double strength for 10 minutes, then a 5-minute cooldown. In a
  // round that becomes 10 seconds of Facsimile and a 5-second cooldown after it ends. Copying techniques (Mimicry) is
  // Rai's Kekku, not hers, so the old copy-cat moves are gone. Her other moves are plain tanto and footwork - the
  // encyclopedia lists her techniques as unknown, so none of them is a power.
  rikku: {
    kekku: ['facsimile', 'facsimileArt', 'facsimileForm'], kekkuPassive: false,
    style: 'Tanto / Facsimile', identity: 'Becomes her enemy - at double strength',
    specials: { neutral: 'quickDraw', fwd: 'silentFang', down: 'shinobiSweep', dp: 'crescentSlice', back: 'wallLeap', guard: 'sideStep', up: 'facsimile', qcf: 'facsimileArt', qcb: 'tantoThrust', charge: 'predatorStrike' },
    supers: { l1: 'shadowHunt', l2: 'thousandCuts', ult: 'facsimileForm' },
    gauge: { kind: 'facsimile', label: 'FACSIMILE' },
    dashMul: 1.3,
    moves: {
      quickDraw: S('Quick Draw', 'slash', 5, 4, 14, 55, 1.2, { cost: 10, push: 2, blade: true, limb: 'blade', step: 6 }),
      silentFang: S('Silent Fang', 'slash', 3, 4, 16, 75, 1.2, { cost: 25, push: 2, eff: 'stagger', flankFirst: true, blade: true, limb: 'blade', pow: 1.3 }),
      shinobiSweep: S('Shinobi Sweep', 'sweep', 7, 5, 18, 60, 1.35, { cost: 15, h: 'low', eff: 'trip', track: true, limb: 'ftR' }),
      crescentSlice: S('Crescent Slice', 'uppercut', 5, 8, 22, 80, 1.15, { cost: 25, hs: 30, eff: 'launch', blade: true, limb: 'blade', pow: 1.4, inv: [1, 6], rise: 5 }),
      wallLeap: S('Wall Leap', 'jump', 3, 18, 8, 0, 0, { cost: 10, leap: { vy: 8, speed: -8 } }),
      sideStep: M('Side Step', { teleport: 0, flank: true, inv: [1, 8] }, { cost: 15 }),
      tantoThrust: S('Tanto Thrust', 'cross', 8, 4, 18, 85, 1.3, { cost: 25, push: 3, eff: 'stagger', step: 9, blade: true, limb: 'blade', pow: 1.3 }),
      predatorStrike: S('Predator Strike', 'cross', 10, 4, 18, 115, 1.35, { cost: 25, push: 4, eff: 'blow', blade: true, limb: 'blade', pow: 1.7 }),
      // Kekku: Facsimile - 10 s of the enemy's form and abilities at double strength; 5 s cooldown after it ends
      facsimile: { label: 'Facsimile', anim: 'install', s: 10, a: 2, r: 14, cost: 25, install: 'facsimile', dur: 600, cooldown: 900 },
      // while in Facsimile: use the enemy's own Kekku ability (the copy is taken when the form starts)
      facsimileArt: { label: 'Facsimile Ability', anim: 'install', s: 4, a: 1, r: 8, cost: 0, install: 'facsimileArt' },
      shadowHunt: R('Tanto Rush', 'slash', 50, 1, SCRIPT(6, 6, 24, 'slash', { dmg: 95, blade: true }, 'cross', { blade: true }), { blade: true, limb: 'blade', step: 14 }),
      thousandCuts: R('Thousand Cuts', 'slash2', 75, 2, SCRIPT(14, 3, 16, 'slash', { dmg: 110, blade: true }, 'cross', { blade: true }), { blade: true, limb: 'blade', step: 14 }),
      // level-3: she takes the enemy's form (Facsimile starts or refreshes) and opens with a full-strength tanto barrage
      facsimileForm: R('Facsimile: Full Form', 'slash', 100, 3, CINE(10, 5, 26, 'slash', 180, 'kaniSlash', { blade: true }), { blade: true, limb: 'blade', install: 'facsimile', dur: 600 })
    }
  },
  // =================================================================== MICHELLE
  michelle: {
    kekku: ['chemicalPalm', 'cycleFormula', 'toxicMist', 'remedyMist', 'sedativeTouch', 'adrenalSurge', 'heartSnare', 'neurotoxin', 'antidote', 'chemicalCatastrophe', 'perfectFormula', 'chemicalImbalance'],
    style: 'Chemist / Status Controller', identity: 'Wins with status effects',
    specials: { neutral: 'chemicalPalm', guard: 'cycleFormula', down: 'toxicMist', back: 'remedyMist', fwd: 'sedativeTouch', up: 'adrenalSurge', qcf: 'heartSnare', qcb: 'neurotoxin', dp: 'antidote' },
    supers: { l1: 'chemicalCatastrophe', l2: 'perfectFormula', ult: 'chemicalImbalance' },
    gauge: { kind: 'formula', label: 'FORMULA' },
    moves: {
      chemicalPalm: S('Chemical Palm', 'jab', 6, 4, 14, 55, 1.15, { cost: 15, push: 2, eff: 'stagger', limb: 'handL', formula: true }),
      cycleFormula: { label: 'Cycle Formula', anim: 'install', s: 4, a: 1, r: 8, cost: 0, install: 'formula' },
      toxicMist: { label: 'Toxic Mist', anim: 'blast', s: 10, a: 2, r: 16, cost: 25, zone: { radius: 2.2, dur: 360, effect: 'poison', strength: 1, color: '#7dff4a', at: 'front' } },
      remedyMist: { label: 'Remedy Mist', anim: 'install', s: 10, a: 2, r: 14, cost: 25, zone: { radius: 2.0, dur: 300, effect: 'heal', strength: 1, color: '#7affd8', at: 'self' } },
      sedativeTouch: S('Sedative Touch', 'jab', 5, 4, 14, 45, 1.1, { cost: 25, push: 1, apply: { slow: 240 }, limb: 'handL' }),
      adrenalSurge: B('Adrenal Surge', 25, 0, { id: 'adrenal', label: 'ADRENAL SURGE', dur: 420, spd: 1.15, powr: 1.1, startup: -1 }),
      heartSnare: P('Heart Snare', 'blast', [K(.2, 14, 25, 'pheromone', '#ff7ad0', { eff: 'none', apply: { confuse: 120 } })], { s: 12 }),
      neurotoxin: S('Neurotoxin', 'cross', 10, 4, 16, 50, 1.2, { cost: 25, push: 2, eff: 'stagger', apply: { poison: 420 }, pow: 1.2 }),
      antidote: { label: 'Antidote', anim: 'charge', s: 8, a: 10, r: 10, cost: 25, heal: .05, cleanse: true },
      chemicalCatastrophe: R('Chemical Catastrophe', 'jab', 50, 1, SCRIPT(6, 5, 20, 'chemical', { dmg: 80 }, 'chemical', { kicks: true }), { apply: { poison: 360, slow: 240, confuse: 90 } }),
      perfectFormula: B('Perfect Formula', 75, 2, { id: 'perfectFormula', label: 'PERFECT FORMULA', dur: 600, allFormulas: true, spd: 1.1 }),
      chemicalImbalance: R('Chemical Imbalance', 'blast', 100, 3, CINE(8, 5, 24, 'chemical', 180, 'chemical', { ranged: true }), { reach: 6, track: true, step: 0, crushHit: true, apply: { poison: 480, confuse: 120 } })
    }
  },
  // =================================================================== MALACHAI
  malachai: {
    kekku: ['slowField', 'temporalPalm', 'dragonsDomain', 'timeLock', 'slowCollapse', 'pitchBlack', 'pitchBlackUlt'],
    style: 'Master Martial Artist / Boss', identity: 'Fighting someone far above your level',
    specials: { neutral: 'kaniBurstM', fwd: 'dragonPalm', back: 'skyDragon', dp: 'skyDragon', down: 'slowField', guard: 'dragonsLesson', up: 'temporalPalm', qcf: 'blackImpact', qcb: 'dragonsDomain', du: 'timeLock', charge: 'qahrM' },
    normals: { fwdLight: 'chainPunch' },
    supers: { l1: 'dragonKing', l2: 'slowCollapse', transform: 'pitchBlack', ult: 'pitchBlackUlt', l3: 'hyperAwarenessA' },   // v1.28 Amber: Malachai DOES transform in fights (Pitch Black)
    gauge: { kind: 'presence', label: "DRAGON'S PRESENCE" },
    passive: { onHitDebuff: { debuff: 'pressure', n: 6 } },
    transform: { overflow: 'attained', id: 'pitchBlack', label: 'OVERFLOW LEVEL 3: PITCH BLACK', dur: 780, spd: 1.3, kaniDmg: 1.3, powr: 1.15, slowMul: 1.5, counterMul: 1.5, visual: { skin: '#050405', hair: '#f4f4f8', hairGlow: '#ffffff', aura: '#202028', vapor: '#050505', avatar: true } },
    moves: {
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),   // v1.33.0 Aaron's Hyper Awareness users
      chainPunch: S('Chain Punch', 'jab', 3, 10, 10, 18, 1.1, { hs: 16, push: .5, multihit: { every: 3, count: 4 }, limb: 'handL', pow: .7, chain: { light: 'cross', heavy: 'roundhouse' } }),
      kaniBurstM: { label: 'Kani Burst', anim: 'blast', s: 8, a: 4, r: 14, cost: 25, push: { radius: 2.2, dmg: 75, eff: 'blow' }, pow: 1.4 },
      dragonPalm: S('Dragon Palm', 'blast', 8, 4, 16, 90, 1.2, { cost: 25, push: 6, eff: 'blow', pow: 1.6 }),
      skyDragon: S('Sky Dragon', 'uppercut', 5, 8, 24, 90, 1.1, { cost: 25, hs: 30, eff: 'launch', pow: 1.5, inv: [1, 7], rise: 5 }),
      slowField: { label: 'Slow Field', anim: 'install', s: 10, a: 2, r: 14, cost: 25, zone: { radius: 2.0, dur: 360, effect: 'slow', strength: .55, color: '#8ab4ff', at: 'opponent' } },
      dragonsLesson: C("Dragon's Lesson", 'hit', 'lessonStrike'),
      lessonStrike: S("Dragon's Lesson", 'blast', 2, 5, 16, 100, 1.5, { push: 6, eff: 'blow', pow: 1.7 }),
      temporalPalm: S('Temporal Palm', 'blast', 7, 4, 14, 60, 1.15, { cost: 25, push: 2, apply: { slow: 240 } }),
      blackImpact: S('Black Impact', 'power', 14, 5, 20, 130, 1.3, { cost: 25, push: 5, eff: 'blow', pow: 1.8, vfx: 'explode' }),
      dragonsDomain: { label: "Dragon's Domain", anim: 'install', s: 14, a: 2, r: 16, cost: 50, zone: { radius: 3.4, dur: 480, effect: 'slow', strength: .45, color: '#8ab4ff', at: 'self' } },
      timeLock: { label: 'Time Lock', anim: 'install', s: 10, a: 2, r: 14, cost: 25, crush: { range: 6, dmg: 20, eff: 'none', requireDebuff: 'slow', stun: 50 } },
      qahrM: S('Qahr', 'blast', 9, 4, 18, 50, 1.1, { cost: 25, hs: 55, push: .5, pow: 1.3, qahr: true }),
      dragonKing: R('Dragon King', 'jab', 50, 1, SCRIPT(10, 3, 16, 'kani', { dmg: 110, anim: 'blast' }, 'explosion')),
      slowCollapse: { label: 'Slow Collapse', anim: 'install', s: 20, a: 2, r: 20, cost: 75, super: 2, zone: { radius: 6, dur: 480, effect: 'slow', strength: .3, color: '#8ab4ff', at: 'self' }, crush: { range: 6, dmg: 110, eff: 'blow' } },
      pitchBlack: TF('Overflow: Pitch Black'),
      // v1.54 (Aaron: "an Ult that parries anything including Kani and ults. He takes no damage and instead inflicts the damage he would've
      // taken onto his opponent"): a stance, not an attack. The opponent is held for the first 24 frames of it, so 1.3 s of it is live
      pitchBlackUlt: { label: 'Overflow: Pitch Black', anim: 'parry', s: 6, a: 98, r: 24, cost: 100, super: 3, freeze: 24, overflow: true, parryAll: { from: 1, to: 104 } }
    }
  },
  // =================================================================== SHINICHI
  shinichi: {
    kekku: [], kekkuPassive: true,
    style: 'Iaido / Taekwondo', identity: 'Pain means nothing',
    specials: { neutral: 'indigoFlash', fwd: 'voidStep', down: 'crescentDivide', dp: 'skyBreakerS', back: 'skyBreakerS', guard: 'measuredStrike', up: 'fallingStar', qcf: 'silentDraw', qcb: 'breathOfSteel', charge: 'precisionDecides', du: 'kenEnhancement' },
    normals: { fwdLight: 'precisionCut' },
    supers: { l1: 'firstChallenge', l2: 'silenceSharpens', ult: 'setTheStandard' },
    gauge: { kind: 'injury', label: 'INJURY', color: '#c04040' },
    passive: { numb: true },
    moves: {
      precisionCut: S('Precision Cut', 'slash', 5, 3, 11, 40, 1.35, { hs: 16, push: .8, blade: true, limb: 'blade', pow: .9, chain: { light: 'cross', heavy: 'roundhouse' } }),
      indigoFlash: P('Indigo Flash', 'slash', [K(.3, 19, 80, 'blade', '#5a6aff')], { s: 10, blade: true }),
      voidStep: S('Void Step', 'slash2', 6, 6, 18, 85, 1.4, { cost: 25, push: 3, eff: 'stagger', flankFirst: 'behind', blade: true, limb: 'blade', pow: 1.4 }),
      crescentDivide: S('Crescent Divide', 'slash', 9, 5, 18, 80, 1.6, { cost: 25, push: 3, eff: 'stagger', track: true, blade: true, limb: 'blade', pow: 1.3 }),
      skyBreakerS: S('Sky Breaker', 'capoeira', 6, 8, 24, 85, 1.15, { cost: 25, hs: 30, eff: 'launch', limb: 'ftR', pow: 1.4, inv: [1, 6], rise: 5 }),
      measuredStrike: C('Measured Strike', 'whiff', 'measuredDraw', { a: 26 }),
      measuredDraw: S('Measured Strike', 'slash2', 1, 4, 14, 100, 1.8, { push: 4, eff: 'blow', blade: true, limb: 'blade', pow: 1.6 }),
      fallingStar: S('Falling Star', 'overhead', 8, 18, 18, 95, 1.3, { cost: 25, h: 'over', leap: { vy: 7, speed: 4 }, eff: 'trip', limb: 'ftR', pow: 1.6, guardBreak: true }),
      silentDraw: S('Silent Draw', 'slash2', 3, 3, 16, 75, 1.6, { cost: 25, push: 3, eff: 'stagger', blade: true, limb: 'blade', pow: 1.4 }),
      breathOfSteel: { label: 'Breath of Steel', anim: 'blast', s: 5, a: 4, r: 16, cost: 25, push: { radius: 2.2, dmg: 45, eff: 'blow' }, pow: 1.2 },
      precisionDecides: S('Precision Decides', 'cross', 14, 3, 22, 170, 1.7, { cost: 25, push: 6, eff: 'blow', narrow: true, blade: true, limb: 'blade', pow: 2 }),
      kenEnhancement: B('Ken Enhancement', 25, 0, { id: 'ken', label: 'KEN ENHANCEMENT', dur: 480, spd: 1.12, bladeDmg: 1.25, startup: -1 }),
      firstChallenge: R('First Challenge', 'slash2', 50, 1, SCRIPT(3, 8, 40, 'slash', { dmg: 100, blade: true, anim: 'slash' }, 'cross', { blade: true, teleport: true }), { blade: true, limb: 'blade', step: 14 }),
      silenceSharpens: R('Silence Sharpens', 'slash', 75, 2, SCRIPT(10, 4, 20, 'slash', { dmg: 130, blade: true, anim: 'cross' }, 'cross', { blade: true, kicks: true }), { blade: true, limb: 'blade' }),
      setTheStandard: R('Set the Standard', 'slash2', 100, 3, CINE(10, 4, 26, 'slash', 190, 'cross', { blade: true, teleport: true, invisibleCuts: true }), { blade: true, limb: 'blade', armor: 99 })
    }
  },
  // =================================================================== PIERRE
  pierre: {
    kekku: ['blindside', 'withdrawal', 'deadAngle', 'phantomStepP', 'blink', 'shadowStrategist', 'warEquation', 'pathOpens'],
    // v1.27.20 Aaron: guns are Awar Aries' alone - Pierre's four gun specials are now sword cuts (same inputs and roles).
    style: 'Tactical Assassin / Teleport Specialist', identity: 'Dismantles one target at a time',
    specials: { neutral: 'doubleTap', fwd: 'blindside', back: 'withdrawal', up: 'deadAngle', guard: 'phantomStepP', down: 'crimsonArc', qcf: 'eclipseShotP', qcb: 'suppressionFire', dp: 'qahr', charge: 'executionLine', du: 'blink' },
    normals: { fwdLight: 'tacticalDraw' },
    supers: { l1: 'shadowStrategist', l2: 'warEquation', ult: 'pathOpens' },
    gauge: { kind: 'mark', label: 'MARKED' },
    passive: { mark: true, freeChase: true },
    moves: {
      tacticalDraw: S('Tactical Draw', 'slash', 6, 4, 14, 45, 1.35, { push: 1, blade: true, limb: 'blade' }),
      doubleTap: S('Double Cut', 'slash2', 6, 4, 14, 60, 1.3, { cost: 10, push: 2, blade: true, limb: 'blade' }),
      blindside: S('Blindside', 'slash2', 6, 4, 16, 85, 1.35, { cost: 25, push: 3, eff: 'stagger', flankFirst: 'behind', blade: true, limb: 'blade', pow: 1.4, markBonus: true }),
      withdrawal: M('Strategic Withdrawal', { teleport: -3.5, inv: [1, 8] }, { cost: 10 }),
      deadAngle: S('Dead Angle', 'overhead', 10, 5, 18, 85, 1.35, { cost: 25, h: 'over', push: 3, eff: 'trip', aboveFirst: true, blade: true, limb: 'blade', markBonus: true }),
      phantomStepP: { ...C('Phantom Step', 'hit', 'phantomCut'), anim: 'side' },
      phantomCut: S('Phantom Step', 'slash2', 1, 4, 14, 90, 1.6, { push: 4, eff: 'blow', blade: true, limb: 'blade', pow: 1.6, markBonus: true, flankFirst: true }),
      crimsonArc: S('Crimson Arc', 'slash', 9, 5, 18, 80, 1.6, { cost: 25, push: 3, eff: 'stagger', track: true, blade: true, limb: 'blade', pow: 1.3 }),
      eclipseShotP: S('Eclipse Cut', 'slash', 8, 4, 18, 90, 1.4, { cost: 25, push: 4, eff: 'stagger', step: 10, blade: true, limb: 'blade' }),
      suppressionFire: S('Suppression Cuts', 'spinSlash', 8, 18, 16, 28, 1.3, { cost: 25, track: true, blade: true, limb: 'blade', multihit: { every: 6, count: 3 }, spin: 1 }),
      qahr: S('Qahr', 'blast', 8, 4, 18, 55, 1.1, { cost: 25, hs: 60, push: .5, pow: 1.4, qahr: true, markBonus: true }),
      executionLine: S('Execution Line', 'cross', 12, 4, 20, 120, 1.9, { cost: 25, push: 5, eff: 'blow', step: 9, guardBreak: true, blade: true, limb: 'blade', pow: 1.7 }),
      blink: M('Blink', { teleport: 3, inv: [1, 6], cancel: true }, { cost: 10, a: 6 }),
      shadowStrategist: R('Shadow Strategist', 'slash', 50, 1, SCRIPT(4, 8, 30, 'slash', { dmg: 95, anim: 'blast' }, 'qahr', { blade: true, teleport: true }), { blade: true, limb: 'blade', step: 14 }),
      warEquation: R('War Equation', 'slash2', 75, 2, SCRIPT(10, 4, 22, 'slash', { dmg: 120, blade: true, anim: 'cross' }, 'cross', { blade: true, teleport: true, vanish: true }), { blade: true, limb: 'blade', step: 14 }),
      pathOpens: R('The Path Opens', 'slash', 100, 3, CINE(12, 4, 24, 'slash', 190, 'qahr', { blade: true, teleport: true, invisibleCuts: true }), { blade: true, limb: 'blade', markBonus: true })
    }
  },
  // =================================================================== MIWA
  miwa: {
    kekku: ['windBlade', 'airSever', 'windStepM', 'crosswind', 'cycloneGuard', 'featherCutter', 'steelAndWind', 'windAndSteel', 'tempestFang', 'loyaltyWeapon', 'tempestDash', 'fukai'],
    style: 'Technical Duelist / Wind Swordswoman', identity: 'Patiently creates openings',
    specials: { neutral: 'windBlade', fwd: 'blueFang', back: 'tempestDash', down: 'airSever', dp: 'airSever', up: 'windStepM', guard: 'trueLoyalty', qcf: 'crosswind', qcb: 'cycloneGuard', charge: 'featherCutter', du: 'spiritBlade' },
    supers: { l1: 'windAndSteel', l2: 'fukai', l3: 'tempestFang', ult: 'loyaltyWeapon' },
    gauge: { kind: 'focus', label: 'FOCUS', color: '#7ad8ff', onBlock: 12, onCounter: 30 },
    moves: {
      windBlade: P('Wind Blade', 'slash', [K(.3, 17, 78, 'wind', '#9affe0')], { s: 10, blade: true }),
      blueFang: S('Blue Fang', 'cross', 9, 4, 16, 85, 1.75, { cost: 25, push: 3, eff: 'stagger', step: 6, blade: true, limb: 'blade', pow: 1.4 }),
      tempestDash: M('Tempest Dash', { speed: 10, dir: -1, inv: [1, 8] }),
      airSever: S('Air Sever', 'uppercut', 6, 8, 24, 85, 1.6, { cost: 25, hs: 30, eff: 'launch', blade: true, limb: 'blade', pow: 1.4, rise: 4 }),
      windStepM: M('Wind Step', { teleport: 3, inv: [1, 8], cancel: true }),
      trueLoyalty: C('True Loyalty', 'hit', 'loyaltySlash', { gaugeOnCounter: 'focus' }),
      loyaltySlash: S('True Loyalty', 'slash2', 2, 5, 16, 100, 1.7, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.6 }),
      crosswind: P('Crosswind', 'slash2', [K(.26, 16, 50, 'wind', '#9affe0', { spread: -.22 }), K(.26, 16, 50, 'wind', '#9affe0', { spread: .22 })], { s: 11, blade: true }),
      cycloneGuard: S('Cyclone Guard', 'spinSlash', 6, 22, 14, 20, 1.3, { cost: 25, track: true, blade: true, limb: 'blade', multihit: { every: 7, count: 3 }, spin: 2, deflect: { radius: 2.4 } }),
      featherCutter: P('Feather Cutter', 'slash', [-.2, -.1, 0, .1, .2].map(spread => K(.14, 20, 18, 'wind', '#9affe0', { eff: 'none', spread })), { s: 9, blade: true }),
      // Kani focused into her sword: it bites harder and cuts shots out of the air. Glow colour is a neutral stand-in until confirmed
      spiritBlade: B('Kani: Spirit-Blade Concealment', 25, 0, { id: 'spiritBlade', label: 'SPIRIT-BLADE', dur: 540, bladeDmg: 1.22, cutShots: true }),
      // takes the air away around them: flames die out, they can't breathe or gather Kani, and she has time to strike
      fukai: { label: 'F\u016bkai', anim: 'install', s: 14, a: 4, r: 16, cost: 75, super: 1, crush: { range: 10, dmg: 55, eff: 'none', stun: 46 }, zone: { radius: 3.2, dur: 270, effect: 'airless', strength: .6, color: '#cfeee6', at: 'opponent' }, pow: 1, vfx: 'fukai' },
      windAndSteel: R('Wind and Steel', 'slash', 50, 1, SCRIPT(6, 5, 24, 'wind', { dmg: 100, blade: true }, 'wind', { blade: true }), { blade: true, limb: 'blade' }),
      tempestFang: R('Tempest Fang', 'slash2', 75, 2, SCRIPT(9, 5, 22, 'wind', { dmg: 120, anim: 'cross', blade: true }, 'wind', { blade: true, ranged: true }), { blade: true, limb: 'blade', reach: 3, track: true }),
      loyaltyWeapon: { label: 'Loyalty Is A Weapon', anim: 'parry', s: 6, a: 40, r: 26, cost: 100, super: 3, counter: { from: 6, to: 46, trigger: 'any', fallback: true, script: CINE(12, 4, 24, 'wind', 185, 'wind', { blade: true, teleport: true, invisibleCuts: true }) } }
    }
  },
  // =================================================================== DANTE ARIES
  dante_aries: {
    kekku: ['gravityPress', 'exile', 'floatD', 'ironThrone', 'planetPull', 'judgmentD', 'kneel', 'cataclysm', 'warlordsJudgment', 'weightOfKingdom'],
    style: 'Boss / Battlefield Controller', identity: 'Decides whether you may fight at all',
    specials: { neutral: 'gravityPress', fwd: 'conquerorRush', back: 'exile', down: 'lionCrusher', up: 'floatD', guard: 'sovereignWill', qcf: 'ironThrone', qcb: 'planetPull', dp: 'judgmentD', charge: 'kneel', du: 'royalAura' },
    normals: { fwdHeavy: 'kingsElbow' },
    supers: { l1: 'cataclysm', l2: 'warlordsJudgment', l3: 'weightOfKingdom', ult: 'ultimatum' },
    gauge: { kind: 'domain', label: "KING'S DOMAIN" },
    passive: { aura: { debuff: 'pressure', radius: 4, perFrame: .18 } },
    moves: {
      kingsElbow: S("King's Elbow", 'hook', 9, 4, 16, 80, 1.15, { push: 3, eff: 'stagger', hs: 28, pow: 1.4 }),
      gravityPress: { label: 'Gravity Press', anim: 'install', s: 12, a: 3, r: 16, cost: 25, crush: { range: 7, dmg: 40, eff: 'none', stun: 20 }, apply: { slow: 180, pressure: 25 }, vfx: 'gravity' },
      conquerorRush: S('Conqueror Rush', 'dash', 10, 14, 20, 110, 1.4, { cost: 25, push: 5, eff: 'blow', step: 10, armor: 2, pow: 1.7 }),
      exile: { label: 'Exile', anim: 'blast', s: 8, a: 4, r: 18, cost: 25, push: { radius: 3, dmg: 70, eff: 'blow' }, pow: 1.5, vfx: 'gravity' },
      lionCrusher: G('Lion Crusher', 170),
      floatD: { label: 'Float', anim: 'install', s: 12, a: 3, r: 16, cost: 25, crush: { range: 6, dmg: 30, eff: 'launch' }, vfx: 'gravity' },
      sovereignWill: { label: 'Sovereign Will', anim: 'charge', s: 6, a: 10, r: 10, cost: 25, cleanse: true, inv: [1, 10] },
      ironThrone: { label: 'Iron Throne', anim: 'install', s: 12, a: 2, r: 14, cost: 25, zone: { radius: 3.2, dur: 360, effect: 'pull', strength: 2.2, color: '#d0a050', at: 'self' } },
      planetPull: { label: 'Planet Pull', anim: 'install', s: 10, a: 4, r: 16, cost: 25, pull: { range: 11, speed: 9 }, vfx: 'gravity' },
      judgmentD: { label: 'Judgment', anim: 'overhead', s: 10, a: 3, r: 18, cost: 25, crush: { range: 9, dmg: 150, eff: 'spike', requireAir: true }, vfx: 'gravity' },
      kneel: { label: 'Kneel', anim: 'install', s: 16, a: 3, r: 18, cost: 25, crush: { range: 5, dmg: 50, eff: 'none', stun: 55, forceCrouch: true }, apply: { pressure: 40 }, vfx: 'gravity' },
      royalAura: B('Royal Aura', 25, 0, { id: 'royalAura', label: 'ROYAL AURA', dur: 480, powr: 1.15, defense: .85, auraMul: 2 }),
      cataclysm: R('Force: Cataclysm', 'power', 50, 1, SCRIPT(6, 6, 28, 'gravity', { dmg: 110, eff: 'spike' }, 'gravity'), { pull: { range: 8, speed: 10 }, reach: 1.6 }),
      warlordsJudgment: R("Warlord's Judgment", 'power', 75, 2, SCRIPT(5, 9, 34, 'gravity', { dmg: 130, eff: 'spike' }, 'gravity', { slams: true }), { reach: 6, track: true, step: 0, crushHit: true }),
      // v1.54 (Aaron: "an Ultimatum that takes a full health bar with a single slash"): one swing of the greatsword; if it lands clean it takes
      // exactly one of the bars under the name (oneBar, sim.js), whatever the target's defense. It can be blocked, sidestepped or parried
      // named by Aaron, Dec 28
      ultimatum: { label: 'Diagon Death', anim: 'overhead', s: 54, a: 8, r: 34, cost: 100, super: 3, dmg: 300, oneBar: true, reach: 3, h: 'mid', hs: 50, bs: 34, push: 9, eff: 'blow', step: 9, blade: true, limb: 'blade', pow: 2.9, overflow: true, style: 'gravity' },
      // v1.54.3 (Aaron: "a separate Ult that uses gravity and the opponent is just stunned or moves really slowly for 5 seconds"): both. Driven to
      // the floor for the first second, then barely able to move for the other four: no jump, dash, sidestep or teleport, slower attacks
      weightOfKingdom: { label: 'The Weight of a Kingdom', anim: 'install', s: 50, a: 4, r: 22, cost: 100, super: 3, overflow: true, vfx: 'gravity', gravity: { range: 9, dur: 300, stun: 60, dmg: 60 } }
    }
  },
  // =================================================================== MAMMON
  mammon: {
    kekku: ['beastClaw', 'partialShift', 'chimeraForm', 'chimeraKing', 'apexOfViolence', 'chimeraFang'],
    style: 'Bruiser / Transformation Powerhouse', identity: 'The weaker you get, the worse it gets',
    specials: { neutral: 'beastClaw', fwd: 'hornBreaker', up: 'predatorLeap', back: 'wingRush', guard: 'savageRoar', qcf: 'chimeraFang', qcb: 'feast', dp: 'skyHunter', charge: 'chimeraCrush', du: 'partialShift' },
    normals: { fwdLight: 'hornJab', fwdHeavy: 'predatorKick' },
    supers: { l1: 'beastmansWrath', l2: 'chimeraKing', transform: 'chimeraForm', ult: 'apexOfViolence' },
    passive: { lowHpTarget: { below: .5, dmg: 1.2 } },
    transform: { kekkuForm: true, id: 'chimeraForm', label: 'HORNED BEAST', dur: 780, powr: 1.25, defense: .85, scale: 1.12, grabMul: 1.4, visual: { horns: true, wings: true, claws: true, eyes: '#ffb020', aura: '#d0943a', vapor: '#1a1008' } },
    moves: {
      hornJab: S('Horn Jab', 'jab', 4, 3, 10, 40, 1.0, { push: 1, pow: .9, chain: { light: 'cross', heavy: 'roundhouse' } }),
      predatorKick: S('Predator Kick', 'frontkick', 10, 4, 16, 85, 1.4, { push: 5, eff: 'blow', limb: 'ftR', pow: 1.4 }),
      beastClaw: S('Beast Claw', 'slash', 8, 4, 16, 90, 1.3, { cost: 25, push: 3, eff: 'stagger', pow: 1.5, claws: true }),
      hornBreaker: S('Horn Breaker', 'dash', 9, 12, 20, 95, 1.3, { cost: 25, push: 5, eff: 'blow', step: 11, guardBreak: true, pow: 1.6 }),
      predatorLeap: S('Predator Leap', 'overhead', 6, 22, 18, 100, 1.4, { cost: 25, h: 'over', leap: { vy: 9, speed: 8 }, eff: 'trip', track: true, pow: 1.6 }),
      wingRush: S('Wing Rush', 'dash', 6, 14, 14, 70, 1.3, { cost: 25, push: 3, eff: 'stagger', step: 13, pow: 1.3 }),
      savageRoar: { label: 'Savage Roar', anim: 'charge', s: 10, a: 5, r: 18, cost: 25, push: { radius: 2.6, dmg: 20, eff: 'none', stun: 40 }, pow: 1.2, vfx: 'roar' },
      chimeraFang: R('Chimera Fang', 'slash', 25, 0, SCRIPT(4, 5, 24, 'claw', { dmg: 70 }, 'explosion'), { s: 8, a: 12, r: 18, claws: true }),
      feast: G('Feast', 120, { grab: { heal: .08 } }),
      skyHunter: G('Sky Hunter', 160, { grab: { style: 'air' } }),
      chimeraCrush: G('Chimera Crush', 180, { grab: { style: 'slams' } }),
      partialShift: B('Partial Shift', 25, 0, { id: 'partialShift', label: 'PARTIAL SHIFT', dur: 480, powr: 1.12, spd: 1.12, jump: 1.15, visual: { claws: true } }),
      beastmansWrath: R("Beastman's Wrath", 'slash', 50, 1, SCRIPT(5, 6, 28, 'claw', { dmg: 110, eff: 'spike' }, 'explosion')),
      chimeraKing: R('Chimera King', 'power', 75, 2, SCRIPT(8, 5, 26, 'claw', { dmg: 130, eff: 'spike' }, 'explosion', { aerial: true }), { autoTransform: true }),
      chimeraForm: TF('Horned Beast'),
      apexOfViolence: R('Apex of Violence', 'dash', 100, 3, CINE(10, 5, 28, 'claw', 195, 'crater', { aerial: true }), { overflow: true, autoTransform: true })
    }
  },
  // =================================================================== ROSE
  rose: {
    kekku: ['twinFate', 'sharedBurden', 'fateSever', 'roseGarden', 'burdenOfOne', 'thornedDestiny', 'shieldOfAwar', 'oneFate'],
    style: 'Technical Controller / Fate Manipulator', identity: 'Every decision has consequences',
    specials: { neutral: 'goldenLance', fwd: 'thornRush', down: 'imperialCrescent', guard: 'silentShield', up: 'burdenOfOne', qcf: 'twinFate', qcb: 'sharedBurden', charge: 'fateSever', du: 'roseGarden', back: 'roseThrustBack' },
    supers: { l1: 'thornedDestiny', l2: 'shieldOfAwar', ult: 'oneFate' },
    gauge: { kind: 'link', label: 'LINK' },
    passive: { link: true },
    moves: {
      goldenLance: S('Golden Lance', 'cross', 11, 4, 18, 80, 3.0, { cost: 25, push: 3, eff: 'stagger', narrow: true, blade: true, limb: 'blade', pow: 1.4 }),
      thornRush: S('Thorn Rush', 'slash2', 6, 10, 18, 40, 1.3, { cost: 25, step: 14, passThrough: true, blade: true, limb: 'blade', delayedCuts: { delay: 18, hits: 3, dmg: 25 } }),
      imperialCrescent: S('Imperial Crescent', 'slash', 9, 5, 18, 80, 1.6, { cost: 25, push: 3, eff: 'stagger', track: true, blade: true, limb: 'blade', pow: 1.3 }),
      silentShield: C('Silent Shield', 'hit', 'shieldStrike'),
      shieldStrike: S('Silent Shield', 'slash2', 2, 5, 16, 95, 1.6, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.6 }),
      burdenOfOne: B('Burden of One', 25, 0, { id: 'burden', label: 'BURDEN OF ONE', dur: 360, reflect: .5 }),
      twinFate: P('Twin Fate', 'cross', [K(.18, 18, 20, 'chain', '#ffd24a', { eff: 'none', apply: { link: 600 } })], { s: 10 }),
      sharedBurden: P('Shared Burden', 'cross', [K(.18, 16, 20, 'chain', '#ffd24a', { eff: 'none', apply: { slow: 240 } })], { s: 10 }),
      fateSever: S('Fate Sever', 'slash2', 12, 4, 18, 70, 1.6, { cost: 25, push: 4, eff: 'blow', blade: true, limb: 'blade', pow: 1.8, fateSever: true }),
      roseGarden: { label: 'Rose Garden', anim: 'install', s: 12, a: 2, r: 14, cost: 25, zone: { radius: 2.8, dur: 480, effect: 'link', strength: 1, color: '#ffd24a', at: 'self' } },
      roseThrustBack: M('Tactical Footwork', { speed: 9, dir: -1, inv: [1, 6] }),
      thornedDestiny: R('Thorned Destiny', 'slash', 50, 1, SCRIPT(7, 5, 24, 'slash', { dmg: 105, blade: true }, 'fate', { blade: true }), { blade: true, limb: 'blade', apply: { link: 600 } }),
      shieldOfAwar: { label: 'Silent Shield of Awar', anim: 'parry', s: 4, a: 40, r: 26, cost: 75, super: 2, counter: { from: 4, to: 44, trigger: 'hit', reflect: 2, script: SCRIPT(4, 6, 30, 'slash', { dmg: 110 }, 'fate', { blade: true }) } },
      oneFate: R('One Fate', 'cross', 100, 3, CINE(6, 6, 30, 'fate', 200, 'fate', { walk: true, blade: true }), { blade: true, limb: 'blade', reach: 9, track: true, step: 0, crushHit: true, apply: { link: 900 } })
    }
  },
  // v1.46 (Aaron: "Mahje is supposed to make a pink bubble not a pink wall"): barrierWall is now a bubble around her that moves with her
  // =================================================================== MAHJE (The Qahri) — Rai's aunt; she/her
  mahje: {
    style: 'Defensive Specialist / Counter / Zone Control', identity: 'Barriers and Qahr',
    specials: { neutral: 'barrierWall', fwd: 'purpleFlash', down: 'barrierPrison', up: 'barrierDome', guard: 'silentJudgment', qcf: 'qahrMahje', qcb: 'rejectionField', dp: 'qahrChain', charge: 'boundaryCollapse', du: 'calmMind' },
    normals: { fwdLight: 'barrierPalm' },
    supers: { l1: 'purpleJudgment', l2: 'fortressQahri', ult: 'domainOfMahje', l3: 'hyperAwarenessA' },
    gauge: { kind: 'boundary', label: 'ABSOLUTE BOUNDARY', color: '#b56cff' },
    passive: { stationaryDR: { max: .3, frames: 90 } },
    kekku: ['barrierWall', 'barrierPrison', 'barrierDome', 'silentJudgment', 'rejectionField', 'boundaryCollapse', 'purpleJudgment', 'fortressQahri', 'domainOfMahje'], kekkuPassive: true,
    moves: {
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),   // v1.33.0 Aaron's Hyper Awareness users
      barrierPalm: S('Barrier Palm', 'blast', 5, 3, 12, 42, 1.1, { push: 1.2, pow: .9, chain: { light: 'cross', heavy: 'roundhouse' } }),
      barrierWall: { label: 'Barrier Bubble', anim: 'blast', s: 8, a: 2, r: 14, cost: 25, cooldown: 480, barrier: true, wall: { dur: 240, bubble: 1.2 } },   // v1.49 nothing but an ultimate gets through (sim.barrierUp); all three share one 4 s recharge after they end
      purpleFlash: S('Purple Flash', 'blast', 5, 8, 16, 75, 1.2, { cost: 25, push: 3, eff: 'stagger', step: 13, pow: 1.3 }),
      barrierPrison: { label: 'Barrier Prison', anim: 'install', s: 12, a: 2, r: 16, cost: 25, zone: { radius: 1.6, dur: 300, effect: 'prison', strength: .25, color: '#ff6ec7', at: 'opponent' } },
      barrierDome: B('Barrier Dome', 25, 0, { id: 'dome', label: 'BARRIER DOME', dur: 200, defense: .4, deflect: true, visual: { dome: '#ff6ec7' } }, { cooldown: 440, barrier: true }),
      silentJudgment: { ...C('Silent Judgment', 'any', 'judgmentPalm'), projCounter: true },
      judgmentPalm: S('Silent Judgment', 'blast', 2, 4, 14, 80, 1.5, { push: 5, eff: 'blow', pow: 1.5 }),
      qahrMahje: S('Qahr', 'blast', 7, 4, 18, 60, 1.15, { cost: 25, hs: 60, push: .5, pow: 1.5, qahr: true }),
      qahrChain: R('Qahr Chain', 'blast', 50, 0, SCRIPT(1, 20, 40, 'kani', { dmg: 70, eff: 'stagger', qahr: true }, 'qahr'), { s: 7, a: 6, r: 22, step: 6, qahr: true }),
      rejectionField: { label: 'Rejection Field', anim: 'blast', s: 8, a: 4, r: 18, cost: 25, push: { radius: 3, dmg: 40, eff: 'blow' }, pow: 1.3, vfx: 'barrier' },
      boundaryCollapse: { label: 'Boundary Collapse', anim: 'charge', s: 14, a: 4, r: 20, cost: 50, push: { radius: 3.6, dmg: 110, eff: 'blow' }, pow: 1.8, vfx: 'barrier' },
      calmMind: B('Calm Mind', 0, 0, { id: 'calmMind', label: 'CALM MIND', dur: 360, kaniRegen: .25, qahrMul: 1.4 }),
      purpleJudgment: R('Purple Judgment', 'blast', 50, 1, SCRIPT(8, 5, 20, 'barrier', { dmg: 95, qahr: true }, 'qahr'), { reach: 1.4 }),
      fortressQahri: B('Fortress of the Qahri', 75, 2, { id: 'fortress', label: 'FORTRESS OF THE QAHRI', dur: 600, defense: .55, enemyDmg: .7, visual: { dome: '#ff6ec7' } }, { cooldown: 840, barrier: true }),
      domainOfMahje: R('Domain of Mahje', 'install', 100, 3, CINE(10, 5, 24, 'barrier', 190, 'qahr', { walk: true, qahr: true }), { overflow: true, reach: 9, track: true, step: 0, crushHit: true })
    }
  },
  // =================================================================== MACHAI (The Iron Instructor)
  machai: {
    style: 'Juggernaut / Brawler-Swordsman', identity: 'Walks through your offense',
    specials: { neutral: 'heavyDraw', fwd: 'ironRush', back: 'ironUppercut', dp: 'ironUppercut', down: 'ironPulse', guard: 'dragonsStudent', up: 'ironSkin', qcf: 'impactBurst', qcb: 'steelbreaker', charge: 'executionLineM', du: 'unbreakable' },
    supers: { l1: 'ironhideRampage', l2: 'unyieldingWarrior', ult: 'temperedByWar', l3: 'hyperAwarenessA' },
    gauge: { kind: 'ironhide', label: 'IRONHIDE', color: '#b8bcc8' },
    passive: { ironhide: { base: .88, low: .7 } },
    kekku: ['ironSkin', 'unbreakable', 'dragonsStudent', 'unyieldingWarrior'], kekkuPassive: true,
    moves: {
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),   // v1.33.0 Aaron's Hyper Awareness users
      heavyDraw: S('Heavy Draw', 'slash2', 6, 4, 16, 80, 1.5, { cost: 15, push: 3, eff: 'stagger', blade: true, limb: 'blade', pow: 1.4 }),
      ironRush: S('Iron Rush', 'dash', 9, 14, 20, 100, 1.4, { cost: 25, push: 5, eff: 'blow', step: 10, armor: 3, blade: true, limb: 'blade', pow: 1.6 }),
      ironUppercut: S('Iron Uppercut', 'uppercut', 6, 8, 24, 90, 1.1, { cost: 25, hs: 30, eff: 'launch', pow: 1.5, inv: [1, 6], rise: 5 }),
      ironPulse: { label: 'Iron Pulse', anim: 'overhead', s: 9, a: 4, r: 18, cost: 25, push: { radius: 2.4, dmg: 55, eff: 'blow' }, pow: 1.4, vfx: 'explode' },
      dragonsStudent: { ...C("Dragon's Student", 'hit', 'studentStrike'), armorCounter: true },
      studentStrike: S("Dragon's Student", 'hook', 2, 5, 16, 100, 1.5, { push: 5, eff: 'blow', pow: 1.6 }),
      ironSkin: B('Iron Skin', 25, 0, { id: 'ironSkin', label: 'IRON SKIN', dur: 300, defense: .6, visual: { metal: true } }),
      impactBurst: S('Impact Burst', 'cross', 10, 4, 16, 90, 1.2, { cost: 25, hs: 40, push: 2, eff: 'stagger', pow: 1.6, vfx: 'explode' }),
      steelbreaker: R('Steelbreaker', 'slash', 25, 0, SCRIPT(2, 8, 30, 'slash', { dmg: 60, anim: 'cross' }, 'explosion', { blade: true }), { s: 8, a: 10, r: 18, guardBreak: true, blade: true, limb: 'blade' }),
      executionLineM: S('Execution Line', 'cross', 12, 4, 20, 115, 1.8, { cost: 25, push: 5, eff: 'blow', step: 9, blade: true, limb: 'blade', pow: 1.7 }),
      unbreakable: B('Unbreakable', 25, 0, { id: 'unbreakable', label: 'UNBREAKABLE', dur: 240, armor: 99 }),
      ironhideRampage: R('Ironhide Rampage', 'rush', 50, 1, SCRIPT(7, 5, 26, 'slash', { dmg: 110, anim: 'uppercut', eff: 'launch' }, 'explosion', { blade: true }), { armor: 3 }),
      unyieldingWarrior: B('Unyielding Warrior', 75, 2, { id: 'unyielding', label: 'UNYIELDING WARRIOR', dur: 600, defense: .6, armor: 99, powr: 1.2, visual: { metal: true } }),
      temperedByWar: R('Tempered By War', 'dash', 100, 3, CINE(6, 7, 34, 'slash', 200, 'cross', { blade: true, walk: true }), { armor: 99, overflow: false })
    }
  },
  // =================================================================== RAIJIN (The Warlord Killer)
  raijin: {
    style: 'Grandmaster / All-Rounder Boss', identity: 'Experience is undefeated',
    specials: { neutral: 'kingsFistR', fwd: 'predatorRushR', back: 'thunderKnee', dp: 'thunderKnee', down: 'veteranSweep', guard: 'veteransLesson', up: 'oneStepAhead', qcf: 'hundredBattleFist', qcb: 'warlordCrusher', charge: 'perfectTimingR', du: 'ironSpirit' },
    normals: { fwdLight: 'warlordJab' },
    supers: { l1: 'lionOfKemet', l2: 'veteranSupreme', ult: 'endedWarlords', l3: 'hyperAwarenessA' },
    gauge: { kind: 'veteran', label: 'VETERAN' },
    passive: { veteran: { every: 600, step: .03, max: .2 } },
    moves: {
      hyperAwarenessA: B('Hyper Awareness', 50, 1, { id: 'hyperAwareness', label: 'HYPER AWARENESS', dur: 480, spd: 1.15, recovery: .75, counterMul: 1.5 }),   // v1.33.0 Aaron's Hyper Awareness users
      warlordJab: S('Warlord Jab', 'jab', 3, 3, 8, 38, 1.1, { push: .8, limb: 'handL', pow: .8, chain: { light: 'cross', heavy: 'roundhouse' } }),
      kingsFistR: S("King's Fist", 'cross', 9, 4, 16, 105, 1.3, { cost: 25, push: 5, eff: 'blow', pow: 1.6 }),
      predatorRushR: R('Predator Rush', 'rush', 25, 0, SCRIPT(4, 6, 24, 'kani', { dmg: 65, anim: 'frontkick' }, 'explosion', { kicks: true }), { s: 7, a: 12, r: 18, step: 10 }),
      thunderKnee: S('Thunder Knee', 'capoeira', 6, 8, 24, 95, 1.15, { cost: 25, hs: 30, eff: 'launch', limb: 'ftR', pow: 1.5, inv: [1, 6], rise: 6 }),
      veteranSweep: S('Veteran Sweep', 'sweep', 8, 5, 18, 70, 1.35, { cost: 15, h: 'low', eff: 'trip', track: true, limb: 'ftR' }),
      veteransLesson: C("Veteran's Lesson", 'hit', 'lessonPalm'),
      lessonPalm: S("Veteran's Lesson", 'blast', 2, 5, 16, 100, 1.5, { push: 6, eff: 'blow', pow: 1.7 }),
      oneStepAhead: M('One Step Ahead', { teleport: 0, flank: true, inv: [1, 12] }),
      hundredBattleFist: R('Hundred Battle Fist', 'jab', 25, 0, SCRIPT(6, 4, 18, 'kani', { dmg: 60 }, 'explosion'), { s: 6, a: 10, r: 16, step: 8 }),
      warlordCrusher: G('Warlord Crusher', 160),
      perfectTimingR: C('Perfect Timing', 'startup', 'timingPalm', { a: 18 }),
      timingPalm: S('Perfect Timing', 'blast', 1, 4, 14, 110, 1.5, { push: 5, eff: 'blow', pow: 1.7 }),
      ironSpirit: { label: 'Iron Spirit', anim: 'charge', s: 6, a: 8, r: 10, cost: 25, cleanse: true, buffDef: { id: 'ironSpirit', label: 'IRON SPIRIT', dur: 300, armor: 1 }, buff: 'ironSpirit' },
      lionOfKemet: R('Lion of Kemet', 'jab', 50, 1, SCRIPT(8, 4, 22, 'kani', { dmg: 110, anim: 'blast' }, 'explosion', { kicks: true })),
      veteranSupreme: B('Veteran Supreme', 75, 2, { id: 'veteranSupreme', label: 'VETERAN SUPREME', dur: 600, spd: 1.2, startup: -1, kaniDmg: 1.3, counterMul: 1.6 }),
      endedWarlords: { label: 'The Man Who Ended Warlords', anim: 'parry', s: 6, a: 40, r: 26, cost: 100, super: 3, counter: { from: 6, to: 46, trigger: 'any', fallback: true, script: CINE(5, 9, 40, 'kani', 200, 'explosion', { teleport: true, kicks: true, waitAtLanding: true }) } }
    }
  },
  // =================================================================== DANPEN (The Shadowbound) — both presentations
  danpen_tokei: {
    style: 'Trickster / Assassin / Battlefield Manipulator', identity: 'Every direction is a dead end',
    specials: { neutral: 'shadowMarkD', fwd: 'betweenBreaths', down: 'snareOfNight', back: 'blackVeil', guard: 'perfectAmbush', up: 'falsePosition', qcf: 'deadEndD', qcb: 'misdirection', charge: 'phantomPalmD', du: 'hallOfShadows' },
    normals: { fwdLight: 'shadowKnife' },
    supers: { l1: 'trapBetweenBreaths', l2: 'shadowbound', ult: 'neverHere' },
    passive: { unseen: true },
    kekku: ['shadowMarkD', 'snareOfNight', 'blackVeil', 'falsePosition', 'deadEndD', 'misdirection', 'hallOfShadows', 'trapBetweenBreaths', 'shadowbound', 'neverHere'],
    moves: {
      shadowKnife: S('Shadow Knife', 'slash', 3, 3, 9, 36, 1.1, { push: .8, blade: true, limb: 'blade', pow: .8, chain: { light: 'cross', heavy: 'roundhouse' } }),
      shadowMarkD: { label: 'Shadow Mark', anim: 'install', s: 8, a: 2, r: 12, cost: 15, trap: { delay: 70, radius: 1.0, dmg: 85, eff: 'launch', style: 'seal', hidden: true } },
      betweenBreaths: S('Between Breaths', 'slash2', 4, 4, 16, 85, 1.3, { cost: 25, push: 3, eff: 'stagger', flankFirst: 'behind', blade: true, limb: 'blade', pow: 1.4 }),
      snareOfNight: { label: 'Snare of Night', anim: 'install', s: 10, a: 2, r: 16, cost: 25, trap: { delay: 20, radius: 1.0, dmg: 40, eff: 'none', stun: 60, style: 'chains' } },
      blackVeil: M('Black Veil', { speed: 4, dir: -1, inv: [1, 24], stealth: 120 }, { cost: 25, a: 20 }),
      perfectAmbush: C('Perfect Ambush', 'hit', 'ambushStrike'),
      ambushStrike: S('Perfect Ambush', 'slash2', 2, 4, 14, 95, 1.6, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.6, flankFirst: 'behind' }),
      falsePosition: { label: 'False Position', anim: 'install', s: 6, a: 2, r: 10, cost: 15, decoy: { dur: 240 } },
      deadEndD: { label: 'Dead End', anim: 'install', s: 10, a: 2, r: 14, cost: 25, trap: { delay: 10, radius: 1.1, dmg: 70, eff: 'launch', style: 'seal', behindTarget: true, hidden: true, arm: 999, triggerOnRetreat: true } },
      misdirection: P('Misdirection', 'blast', [K(.2, 15, 15, 'shadow', '#c0287a', { eff: 'none', apply: { confuse: 90 } })], { s: 10 }),
      phantomPalmD: S('Phantom Palm', 'blast', 5, 4, 14, 60, 1.1, { cost: 15, push: 3, eff: 'stagger', pow: 1.2 }),
      hallOfShadows: { label: 'Hall of Shadows', anim: 'install', s: 10, a: 2, r: 12, cost: 25, decoy: { dur: 300, count: 3 } },
      trapBetweenBreaths: { label: 'The Trap Between Breaths', anim: 'install', s: 12, a: 2, r: 18, cost: 50, super: 1, trap: { delay: 16, radius: 1.0, dmg: 45, eff: 'launch', style: 'seal', count: 4, spread: 1.6 } },
      shadowbound: B('Shadowbound', 75, 2, { id: 'shadowbound', label: 'SHADOWBOUND', dur: 600, spd: 1.2, trapBoost: 1.5, visual: { vapor: '#120410', aura: '#c0287a' } }),
      neverHere: R('We Were Never Here', 'slash', 100, 3, CINE(12, 4, 24, 'shadow', 190, 'shadow', { teleport: true, illusions: true, blade: true, endBehind: true }), { blade: true, limb: 'blade', reach: 9, track: true, step: 0, crushHit: true })
    }
  },
  // =================================================================== VASTA (Hathor mercenary; Aaron's sheet, Dec 28 2026)
  // One flame, four concentrations: low follows you, medium goes off, high goes through you, maximum melts steel. He carries no sword;
  // he makes one out of fire for a single cut and lets it burn away (Aaron), and it grows as he swings it (Amber: "cuz anime")
  vasta: {
    style: 'Ranged Combat / Energy Manipulation', identity: 'The rules don\u2019t protect you. Strategy does.',
    specials: { neutral: 'willOWisp', fwd: 'explosiveBurst', down: 'searingComet', qcf: 'searingComet', charge: 'searingComet', back: 'phantomFlame', qcb: 'phantomFlame', up: 'infernalOrbit', guard: 'flameSword', dp: 'flameSword' },
    supers: { l1: 'steelMelt', l2: 'overheatZone', l3: 'infernoReaver', ult: 'blackSun' },
    kekku: ['willOWisp', 'explosiveBurst', 'searingComet', 'phantomFlame', 'infernalOrbit', 'steelMelt', 'overheatZone', 'flameSword', 'infernoReaver', 'blackSun'],
    moves: {
      willOWisp: P('Will-o\u2019-the-Wisp', 'blast', [-.55, 0, .55].map((spread, i) => K(.15, 7.5, 26, 'vflame', '#b45aff', { eff: 'none', spread, home: 3.2, life: 170, delay: i * 5 })), { s: 11, r: 16, quiet: true }),
      explosiveBurst: P('Explosive Burst', 'blast', [K(.27, 13, 78, 'vflame', '#a63cff', { eff: 'blow', boom: 1.5 })], { s: 14, r: 20, pow: 1.4 }),
      searingComet: P('Searing Comet', 'blast', [K(.17, 30, 88, 'comet', '#d9a6ff', { pierce: true, smash: true, life: 70 })], { s: 19, r: 20, pow: 1.4 }),
      // the big flame is a lie: it does nothing. The real one is small, dark and right behind it
      phantomFlame: P('Phantom Flame', 'blast', [K(.5, 10, 0, 'phantom', '#8a3aff', { fake: true, life: 80 }), K(.13, 17, 84, 'emberDark', '#7a2ad0', { delay: 20, home: 1.2, eff: 'trip' })], { s: 10, r: 18 }),
      infernalOrbit: P('Infernal Orbit', 'install', [0, 1, 2, 3, 4].map(i => K(.16, 14, 32, 'vflame', '#a63cff', { circ: { i, n: 5, r: 1.15, wait: 34 + i * 17 }, home: 1.6, life: 260 })), { s: 12, r: 12, quiet: true }),
      steelMelt: P('Steel-Melt', 'blast', [K(.36, 11, 185, 'melt', '#f0d8ff', { eff: 'blow', smash: true, guardBreak: true, melt: true, life: 110 })], { s: 26, r: 26, cost: 50, super: 1, pow: 2 }),
      overheatZone: { label: 'Overheat Zone', anim: 'install', s: 18, a: 2, r: 16, cost: 75, super: 2, zone: { radius: 3.4, dur: 420, effect: 'heat', strength: 1, color: '#a63cff', at: 'self' } },
      flameSword: S('Flame Sword', 'slash2', 14, 8, 22, 112, 2.9, { cost: 25, hs: 28, push: 4, eff: 'blow', track: true, pow: 1.6, style: 'vflame', flame: { from: 1.15, to: 3.1, plane: 'side' } }),
      infernoReaver: S('Flame Sword: Inferno Reaver', 'overhead', 40, 8, 36, 235, 6.4, { cost: 50, super: 1, hs: 34, bs: 24, push: 6, eff: 'blow', guardBreak: true, pow: 2.4, style: 'melt', flame: { from: 1.3, to: 7.4, plane: 'down' } }),
      blackSun: ORB('Black Sun', 'overhead', 62, 8, 40, { kind: 'blackSun', radius: .62, speed: 8, dmg: 400, hitR: 5, near: 1.5, blast: 5, color: '#a63cff' }, { cost: 100, super: 3, pow: 3 })
    }
  },
  // =================================================================== BABURU (The Crimson Saint)
  baburu: {
    style: 'Support Duelist / Regeneration Tank', identity: 'I fight so my people may rise again',
    specials: { neutral: 'burningArc', fwd: 'knightsPursuit', down: 'royalExecution', guard: 'guardiansOath', up: 'recoveryB', qcf: 'crimsonDance', qcb: 'purify', dp: 'burningThrust', charge: 'secondWind', du: 'lionheart' },
    supers: { l1: 'crimsonSanctuary', l2: 'spearAndShield', ult: 'fireNeverDies' },
    gauge: { kind: 'restoration', label: 'RESTORATION', color: '#ff7a4a' },
    passive: { regen: { perSec: .003, delay: 90, lowBoost: 2.5 }, refuseDefeat: true },
    kekku: ['recoveryB', 'purify', 'secondWind', 'guardiansOath', 'crimsonSanctuary', 'fireNeverDies'], kekkuPassive: true,
    moves: {
      burningArc: S('Burning Arc', 'slash', 9, 5, 18, 80, 1.6, { cost: 25, push: 3, eff: 'stagger', track: true, blade: true, limb: 'blade', pow: 1.3 }),
      knightsPursuit: S("Knight's Pursuit", 'slash2', 7, 10, 18, 80, 1.3, { cost: 25, push: 3, eff: 'stagger', step: 12, blade: true, limb: 'blade', pow: 1.3 }),
      royalExecution: S('Royal Execution', 'overhead', 16, 5, 22, 130, 1.5, { cost: 25, h: 'over', push: 3, eff: 'trip', blade: true, limb: 'blade', pow: 1.8 }),
      guardiansOath: { ...C("Guardian's Oath", 'hit', 'oathStrike'), healOnCounter: .06 },
      oathStrike: S("Guardian's Oath", 'slash2', 2, 5, 16, 90, 1.5, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.5 }),
      recoveryB: { label: 'Recovery', anim: 'charge', s: 10, a: 30, r: 10, cost: 50, heal: .12, teamHeal: .1 },
      crimsonDance: R('Crimson Dance', 'slash', 25, 0, SCRIPT(4, 5, 22, 'slash', { dmg: 60, blade: true }, 'cross', { blade: true }), { s: 7, a: 12, r: 18, blade: true, limb: 'blade', step: 8 }),
      purify: { label: 'Purify', anim: 'charge', s: 6, a: 8, r: 10, cost: 25, cleanse: true },
      burningThrust: S('Burning Thrust', 'cross', 9, 4, 18, 90, 1.5, { cost: 25, push: 4, eff: 'stagger', guardBreak: true, blade: true, limb: 'blade', pow: 1.5 }),
      secondWind: { label: 'Second Wind', anim: 'charge', s: 6, a: 10, r: 10, cost: 25, heal: .25, oncePerRound: true },
      lionheart: B('Lionheart', 25, 0, { id: 'lionheart', label: 'LIONHEART', dur: 300, armor: 99 }),
      crimsonSanctuary: { label: 'Crimson Sanctuary', anim: 'install', s: 14, a: 2, r: 14, cost: 50, super: 1, zone: { radius: 2.6, dur: 480, effect: 'heal', strength: 1.6, color: '#ff7a4a', at: 'self' } },
      spearAndShield: B('Spear and Shield', 75, 2, { id: 'spearShield', label: 'SPEAR AND SHIELD', dur: 600, defense: .7, powr: 1.2, regenMul: 2.5 }),
      fireNeverDies: { label: 'The Fire That Never Dies', anim: 'install', s: 52, a: 1, r: 20, cost: 100, super: 3, overflow: true, heal: .4, teamHeal: .4, revive: .3, buff: 'fireNeverDies', buffDef: { id: 'fireNeverDies', label: 'THE FIRE THAT NEVER DIES', dur: 720, defense: .7, powr: 1.25, visual: { aura: '#ffb04a', vapor: '#ff7a2a' } }, cineBuff: true }
    }
  },
  // =================================================================== MANI (The Elastic Blade)
  mani: {
    style: 'Range Manipulator / Technical Duelist', identity: 'Attacks from angles that should not exist',
    specials: { neutral: 'stretchBlade', fwd: 'elasticPursuit', back: 'whipEdge', down: 'spiralFang', up: 'twistedMoon', guard: 'flexibleGuard', qcf: 'serpentSlash', qcb: 'ribbonCutter', dp: 'coilingDragon', charge: 'impossibleAngle', du: 'flexibleReality' },
    supers: { l1: 'dancingSerpent', l2: 'yogaMastery', ult: 'infinityCoil' },
    kekku: ['stretchBlade', 'whipEdge', 'spiralFang', 'twistedMoon', 'flexibleGuard', 'serpentSlash', 'ribbonCutter', 'coilingDragon', 'impossibleAngle', 'flexibleReality', 'dancingSerpent', 'yogaMastery', 'infinityCoil'],
    moves: {
      stretchBlade: S('Stretch Blade', 'cross', 9, 5, 16, 70, 3.0, { cost: 15, push: 2, eff: 'stagger', narrow: true, blade: true, limb: 'blade', stretchBlade: 2.6 }),
      elasticPursuit: S('Elastic Pursuit', 'dash', 5, 10, 16, 70, 1.3, { cost: 25, push: 3, eff: 'stagger', step: 15, blade: true, limb: 'blade', pow: 1.3 }),
      whipEdge: S('Whip Edge', 'slash', 10, 5, 18, 60, 2.4, { cost: 25, push: 2, eff: 'stagger', track: true, blade: true, limb: 'blade', chipMul: 4, stretchBlade: 2 }),
      spiralFang: S('Spiral Fang', 'spinSlash', 9, 18, 18, 26, 2.0, { cost: 25, track: true, blade: true, limb: 'blade', multihit: { every: 6, count: 3 }, spin: 2, suck: 3, stretchBlade: 1.8 }),
      twistedMoon: S('Twisted Moon', 'slash', 11, 6, 20, 85, 2.6, { cost: 25, push: 3, eff: 'stagger', track: true, blade: true, limb: 'blade', pow: 1.4, stretchBlade: 2.2 }),
      flexibleGuard: C('Flexible Guard', 'hit', 'flexStrike'),
      flexStrike: S('Flexible Guard', 'slash2', 2, 5, 16, 85, 2.2, { push: 5, eff: 'blow', blade: true, limb: 'blade', pow: 1.5, stretchBlade: 2 }),
      serpentSlash: S('Serpent Slash', 'slash2', 8, 16, 18, 24, 2.2, { cost: 25, track: true, blade: true, limb: 'blade', multihit: { every: 5, count: 4 }, stretchBlade: 2 }),
      ribbonCutter: R('Ribbon Cutter', 'slash', 25, 0, SCRIPT(5, 4, 20, 'slash', { dmg: 60, blade: true }, 'cross', { blade: true, ranged: true }), { s: 7, a: 10, r: 18, reach: 2.4, step: 0, blade: true, limb: 'blade', stretchBlade: 2 }),
      coilingDragon: G('Coiling Dragon', 140, { reach: 2.4, grab: { style: 'coil' } }),
      impossibleAngle: S('Impossible Angle', 'slash', 12, 4, 18, 70, 2.4, { cost: 25, push: 2, eff: 'stagger', blade: true, limb: 'blade', unblockableChip: .45, stretchBlade: 2 }),
      flexibleReality: B('Flexible Reality', 25, 0, { id: 'flexReality', label: 'FLEXIBLE REALITY', dur: 480, reachMul: 1.35 }),
      dancingSerpent: R('Dancing Serpent', 'slash', 50, 1, SCRIPT(8, 4, 22, 'slash', { dmg: 100, blade: true, anim: 'cross' }, 'cross', { blade: true, ranged: true }), { reach: 2.6, step: 0, track: true, blade: true, limb: 'blade', stretchBlade: 2.4 }),
      yogaMastery: B('Yoga Mastery', 75, 2, { id: 'yogaMastery', label: 'YOGA MASTERY', dur: 600, reachMul: 1.4, recovery: .75 }),
      infinityCoil: R('Infinity Coil', 'cross', 100, 3, CINE(12, 4, 24, 'slash', 190, 'cross', { blade: true, ranged: true, coil: true }), { blade: true, limb: 'blade', reach: 9, track: true, step: 0, crushHit: true, stretchBlade: 4 })
    }
  },
  // =================================================================== DAISUKE TEN'NO — lightning + martial arts (per the author: "a strict lightning bender")
  daisuke: {
    // Author: Daisuke's lightning is Kekku (Cancel suppresses it, Mimicry can copy it); his martial arts are technique.
    kekku: ['lightningBolt', 'thunderclapPalm', 'risingThunder', 'groundCurrent', 'skyStrike', 'redirectLightning', 'chainLightning', 'lightningStep', 'overcharge', 'stormKicks', 'thousandVolts', 'lightJudgment', 'heavensWrath'],
    style: 'Lightning Martial Artist', identity: 'Strikes at the speed of lightning',
    specials: { neutral: 'lightningBolt', fwd: 'thunderclapPalm', back: 'risingThunder', dp: 'risingThunder', down: 'groundCurrent', up: 'skyStrike', guard: 'redirectLightning', qcf: 'chainLightning', qcb: 'lightningStep', charge: 'overcharge', du: 'stormKicks' },
    normals: { fwdLight: 'flashJab', qcfHeavy: 'splitBlade' },
    supers: { l1: 'thousandVolts', l2: 'lightJudgment', ult: 'heavensWrath' },
    gauge: { kind: 'static', label: 'STATIC CHARGE', color: '#9fd8ff', onHit: 9, onHurt: 3, decayAfter: 240, decay: .2 },
    moves: {
      flashJab: S('Flash Jab', 'jab', 3, 3, 8, 36, 1.05, { push: .8, limb: 'handL', pow: .8, apply: { slow: 12 }, chain: { light: 'cross', heavy: 'roundhouse' } }),
      lightningBolt: P('Lightning Bolt', 'blast', [K(.14, 30, 70, 'kani', '#bfe6ff', { apply: { slow: 40 } })], { s: 9, gaugeBoost: 'pressure' }),
      thunderclapPalm: S('Thunderclap Palm', 'cross', 6, 6, 18, 80, 1.2, { cost: 25, step: 13, push: 4, eff: 'stagger', pow: 1.4, apply: { slow: 45 }, gaugeBoost: 'pressure' }),
      risingThunder: S('Rising Thunder', 'uppercut', 5, 8, 26, 95, 1.1, { cost: 25, hs: 30, eff: 'launch', pow: 1.5, inv: [1, 9], rise: 6, apply: { slow: 30 } }),
      groundCurrent: P('Ground Current', 'blast', [K(.4, 16, 70, 'shock', '#9fd8ff', { ground: true, h: 'low', eff: 'trip', apply: { slow: 40 } })], { s: 12 }),
      skyStrike: { label: 'Sky Strike', anim: 'blast', s: 16, a: 4, r: 20, cost: 25, crush: { range: 7, dmg: 85, eff: 'launchSmall', stun: 24 }, apply: { slow: 50 }, pow: 1.5, vfx: 'lightning' },
      redirectLightning: { ...C('Redirect Lightning', 'any', 'redirectBlast', { a: 20 }), projCounter: true, counter: { from: 2, to: 22, trigger: 'any', strike: 'redirectBlast', reflect: .6 } },
      redirectBlast: S('Redirect Lightning', 'blast', 2, 5, 16, 95, 1.8, { push: 5, eff: 'blow', pow: 1.7, apply: { slow: 60 } }),
      chainLightning: P('Chain Lightning', 'blast', [K(.12, 28, 34, 'kani', '#bfe6ff', { eff: 'none', apply: { slow: 25 } })], { s: 10, volley: { every: 6, count: 3 } }),
      lightningStep: M('Lightning Step', { teleport: 3.2, inv: [1, 10] }, { cost: 15 }),
      overcharge: B('Overcharge', 25, 0, { id: 'overcharge', label: 'OVERCHARGE', dur: 420, kaniDmg: 1.3, spd: 1.1, visual: { aura: '#bfe6ff' } }),
      stormKicks: S('Storm Kicks', 'roundhouse', 7, 15, 18, 30, 1.25, { cost: 25, limb: 'ftR', multihit: { every: 5, count: 3 }, track: true, apply: { slow: 20 } }),
      thousandVolts: R('Thousand Volts', 'rush', 50, 1, SCRIPT(9, 4, 22, 'kani', { dmg: 100, anim: 'frontkick' }, 'explosion', { kicks: true }), { step: 13 }),
      // his sword comes apart into several blades and throws them
      splitBlade: P('Blade Separation', 'slash2', [-.24, -.12, 0, .12, .24].map(spread => K(.15, 23, 22, 'knife', '#e8eef8', { eff: 'none', spread })), { s: 12, r: 18, blade: true, limb: 'blade' }),
      // an enormous sphere of light, nine times his height across (it was a thin beam)
      lightJudgment: ORB('Light Judgment', 'overhead', 50, 8, 34, { kind: 'lightJudgment', heights: 9, speed: 11, dmg: 250, hitR: 4.4, color: '#fff2c0', overhead: true }, { cost: 75, super: 2 }),
      heavensWrath: R("Heaven's Wrath", 'rising', 100, 3, CINE(12, 4, 24, 'kani', 210, 'explosion', { teleport: true, kicks: true, aerial: true }), { reach: 9, track: true, step: 0, crushHit: true })
    }
  },
  // =================================================================== YUTA TEN'NO — twin daggers + enhanced speed (per the author; his abilities are Kani, not Kekku)
  yuta: {
    style: 'Speed Assassin / Dagger Rushdown', identity: 'Too fast to follow',
    specials: { neutral: 'daggerToss', fwd: 'flashLunge', back: 'afterimageStep', down: 'ankleCutter', up: 'vaultStrike', guard: 'blurCounter', qcf: 'hundredCuts', qcb: 'blindSpotY', dp: 'risingFang', charge: 'overdrive', du: 'phantomRush' },
    normals: { fwdLight: 'quickStab' },
    supers: { l1: 'twinPurgatory', l2: 'overdriveMax', ult: 'zeroSecond' },
    gauge: { kind: 'pressure', label: 'MOMENTUM', color: '#ffd27a', onHit: 11, decayAfter: 120, decay: .5 },
    passive: { spd: 1.15 }, dashMul: 1.3,
    moves: {
      quickStab: S('Quick Stab', 'slash', 3, 2, 8, 30, 1.0, { push: .6, blade: true, limb: 'blade', pow: .7, chain: { light: 'cross', heavy: 'roundhouse' } }),
      daggerToss: P('Dagger Toss', 'blast', [-.1, 0, .1].map(spread => K(.12, 26, 26, 'knife', '#ffe8b0', { eff: 'none', h: 'high', spread })), { s: 7, r: 12, cost: 15 }),
      flashLunge: S('Flash Lunge', 'slash2', 4, 7, 16, 70, 1.2, { cost: 25, step: 17, passThrough: true, push: 3, eff: 'stagger', blade: true, limb: 'blade', pow: 1.3, gaugeBoost: 'pressure' }),
      afterimageStep: M('Afterimage Step', { speed: 7, dir: -1, inv: [1, 14] }),
      ankleCutter: S('Ankle Cutter', 'sweep', 6, 8, 16, 30, 1.3, { cost: 15, h: 'low', eff: 'trip', blade: true, limb: 'blade', multihit: { every: 4, count: 2 }, track: true }),
      vaultStrike: S('Vault Strike', 'airkick', 6, 10, 16, 75, 1.2, { cost: 25, h: 'over', leap: { vy: 7, speed: 5.5, over: true }, eff: 'stagger', blade: true, limb: 'blade', pow: 1.3 }),
      blurCounter: C('Blur Counter', 'hit', 'blurStrike'),
      blurStrike: S('Blur Counter', 'slash2', 1, 4, 14, 85, 1.4, { push: 4, eff: 'blow', blade: true, limb: 'blade', pow: 1.5, flankFirst: 'behind' }),
      hundredCuts: S('Hundred Cuts', 'slash', 6, 20, 18, 14, 1.25, { cost: 25, blade: true, limb: 'blade', multihit: { every: 3, count: 6 }, track: true, gaugeBoost: 'pressure' }),
      blindSpotY: M('Blind Spot', { flank: true, inv: [1, 10] }, { cost: 15 }),
      risingFang: S('Rising Fang', 'rising', 5, 8, 24, 85, 1.1, { cost: 25, hs: 28, eff: 'launch', blade: true, limb: 'blade', pow: 1.4, inv: [1, 8], rise: 6 }),
      overdrive: B('Overdrive', 25, 0, { id: 'overdrive', label: 'OVERDRIVE', dur: 300, spd: 1.3, recovery: .8, visual: { aura: '#ffe08a' } }),
      phantomRush: R('Phantom Rush', 'rush', 25, 0, SCRIPT(4, 5, 20, 'slash', { dmg: 55, blade: true }, 'cross', { blade: true, teleport: true }), { s: 6, a: 10, r: 16, step: 14, blade: true, limb: 'blade' }),
      twinPurgatory: R('Twin Purgatory', 'slash', 50, 1, SCRIPT(10, 3, 16, 'slash', { dmg: 95, blade: true, anim: 'slash2' }, 'cross', { blade: true, teleport: true }), { step: 15, blade: true, limb: 'blade' }),
      overdriveMax: B('Overdrive: Limit Break', 75, 2, { id: 'overdriveMax', label: 'LIMIT BREAK', dur: 600, spd: 1.4, recovery: .7, startup: -2, visual: { aura: '#fff0b0', floatHair: true } }),
      zeroSecond: R('Zero Second', 'slash2', 100, 3, CINE(16, 3, 14, 'slash', 190, 'cross', { teleport: true, blade: true, endBehind: true }), { blade: true, limb: 'blade', reach: 9, track: true, step: 0, crushHit: true })
    }
  },
  // =================================================================== GORO VOSS — big, strong, not bright; spiked club (per the author)
  goro: {
    style: 'Brute / Club Smasher', identity: 'Hits it until it stops moving',
    specials: { neutral: 'clubSwing', fwd: 'bullCharge', back: 'upperSmash', dp: 'upperSmash', down: 'groundPound', up: 'bellyFlop', guard: 'notEvenHurt', qcf: 'earthquakeSlam', qcb: 'bearHug', charge: 'spinToWin', du: 'rageRoar' },
    supers: { l1: 'judgmentG', l2: 'unstoppable', ult: 'clubOfJudgment' },
    gauge: { kind: 'bloodlust', label: 'RAGE', color: '#e0402a', onHit: 7, onHurt: 9, decayAfter: 300, decay: .15 },
    moves: {
      clubSwing: S('Club Swing', 'overhead', 14, 5, 22, 115, 1.6, { cost: 15, push: 5, eff: 'blow', armor: 1, pow: 1.8, vfx: 'explode' }),
      bullCharge: S('Bull Charge', 'dash', 10, 14, 22, 100, 1.3, { cost: 25, step: 12, armor: 2, push: 5, eff: 'blow', pow: 1.7 }),
      upperSmash: S('Upper Smash', 'uppercut', 8, 6, 26, 100, 1.3, { cost: 25, hs: 30, eff: 'launch', pow: 1.6, armor: 1 }),
      groundPound: { label: 'Ground Pound', anim: 'overhead', s: 14, a: 4, r: 22, cost: 25, push: { radius: 2.6, dmg: 70, eff: 'trip' }, pow: 1.6, vfx: 'explode' },
      bellyFlop: S('Belly Flop', 'airkick', 8, 12, 22, 120, 1.3, { cost: 25, h: 'over', leap: { vy: 8, speed: 5 }, eff: 'trip', pow: 1.8 }),
      notEvenHurt: { ...C('Not Even Hurt', 'hit', 'clubBonk'), armorCounter: true },
      clubBonk: S('Not Even Hurt', 'overhead', 4, 5, 18, 120, 1.6, { push: 6, eff: 'blow', pow: 1.9 }),
      earthquakeSlam: P('Earthquake Slam', 'overhead', [K(.55, 11, 95, 'shock', '#c8a070', { ground: true, h: 'low', eff: 'trip' })], { s: 16, r: 20 }),
      bearHug: G('Bear Hug', 150, { grab: { style: 'slams' } }),
      spinToWin: S('Spin to Win', 'spinSlash', 10, 22, 26, 34, 1.5, { cost: 25, spin: 3, multihit: { every: 6, count: 4 }, armor: 1, track: true, pow: 1.3 }),
      rageRoar: B('Rage Roar', 25, 0, { id: 'rageRoar', label: 'RAGE', dur: 300, armor: 99, powr: 1.15, visual: { aura: '#ff5a3a' } }),
      judgmentG: R('Judgment', 'overhead', 50, 1, SCRIPT(5, 7, 34, 'kani', { dmg: 120, anim: 'overhead', eff: 'trip' }, 'slam'), { armor: 2, step: 10 }),
      unstoppable: B('Unstoppable', 75, 2, { id: 'unstoppable', label: 'UNSTOPPABLE', dur: 600, armor: 99, powr: 1.25, spd: 1.1, visual: { aura: '#ff3a1a', vapor: '#2a0804' } }),
      clubOfJudgment: R('Club of Judgment', 'overhead', 100, 3, CINE(6, 8, 40, 'kani', 230, 'crater', { walk: true }), { armor: 99, reach: 9, track: true, step: 0, crushHit: true })
    }
  }
};
KITS.danpen_shikake = KITS.danpen_tokei;
KITS.handler = KITS.tenganisha;   // v1.43 the story calls him 'handler'; he had been fighting there without any of his own moves

// v1.54.4 (Aaron: "I'd honestly just make them fight similarly to their father and brother, maybe a combo"): Awar's older brothers. Neither carries a
// weapon, so they take Dante's gravity and heavy blows and Awar's kicks, counter and rapid fire. Moves they share keep the family's names; Eclipse Orb,
// Golden Sigil and Black Flame come from their own profiles
{
  const D = KITS.dante_aries.moves, A = KITS.awar_aries.moves, take = (m, x = {}) => Object.assign(JSON.parse(JSON.stringify(m)), x);
  const answer = (label, extra) => ({ perfectResponse: { ...C('Perfect Response', 'any', 'responseStrike', { a: 24 }), cost: 25, projCounter: true }, responseStrike: S('Perfect Response', 'cross', 1, 5, 14, 95, 1.5, { push: 5, eff: 'blow', pow: 1.6 }) });
  KITS.nox_aries = {
    kekku: ['gravityPress', 'exile', 'floatD', 'planetPull', 'kneel', 'cataclysm', 'eclipseOrb'],
    style: 'Void / Gravity', identity: 'His father’s gravity, his brother’s speed',
    specials: { neutral: 'gravityPress', fwd: 'conquerorRush', back: 'exile', down: 'uprisingKick', dp: 'uprisingKick', up: 'floatD', guard: 'perfectResponse', qcf: 'planetPull', qcb: 'kneel', charge: 'kneel', du: 'omegaLeap' },
    normals: { fwdHeavy: 'kingsKnee' }, dashMul: 1.15,
    supers: { l1: 'cataclysm', l2: 'blackFlame', ult: 'eclipseOrb' },
    passive: { aura: { debuff: 'pressure', radius: 2.6, perFrame: .1 } },
    moves: {
      gravityPress: take(D.gravityPress), conquerorRush: take(D.conquerorRush, { s: 9, armor: 0, dmg: 95 }), exile: take(D.exile), floatD: take(D.floatD), planetPull: take(D.planetPull), kneel: take(D.kneel, { crush: { range: 4, dmg: 45, eff: 'none', stun: 45, forceCrouch: true } }),
      uprisingKick: take(A.uprisingKick), omegaLeap: take(A.omegaLeap), kingsKnee: take(A.kingsKnee), ...answer(),
      cataclysm: take(D.cataclysm),
      blackFlame: P('Black Flame', 'blast', [-.12, 0, .12].map(spread => K(.34, 15, 46, 'blackFlame', '#5a1cc0', { eff: 'stagger', home: .6, spread })), { s: 40, a: 22, r: 22, cost: 75, super: 2, volley: { every: 7, count: 3 }, pow: 1.4 }),
      eclipseOrb: ORB('Eclipse Orb', 'overhead', 62, 8, 40, { kind: 'voidCalamity', radius: 1, speed: 8, dmg: 370, hitR: 4.4, near: 1.5, blast: 4.4, color: '#5f28d6' }, { cost: 100, super: 3, pow: 3, overflow: true })
    }
  };
  const bolt = (size, speed, dmg, extra) => K(size, speed, dmg, 'kani', '#ffc24a', extra);
  KITS.seccla_aries = {
    kekku: ['sigilBolt', 'sigilVolley', 'ironThrone', 'gravityPress', 'judgmentD', 'sigilRain', 'warlordsJudgment', 'goldenSigil'],
    style: 'Magic / Sigils', identity: 'His brother’s rapid fire, his father’s authority',
    specials: { neutral: 'sigilBolt', qcf: 'sigilVolley', fwd: 'conquerorRush', back: 'uprisingKick', dp: 'judgmentD', down: 'ironThrone', qcb: 'ironThrone', up: 'gravityPress', guard: 'perfectResponse', charge: 'lionCrusher', du: 'royalAura' },
    normals: { fwdHeavy: 'kingsElbow' },
    supers: { l1: 'sigilRain', l2: 'warlordsJudgment', ult: 'goldenSigil' },
    moves: {
      sigilBolt: P('Sigil Bolt', 'blast', [bolt(.16, 22, 62)], { s: 9, cost: 15 }),
      sigilVolley: P('Sigil Volley', 'blast', [bolt(.13, 22, 32, { eff: 'none' })], { s: 9, a: 14, volley: { every: 5, count: 3 } }),
      conquerorRush: take(D.conquerorRush, { armor: 1, dmg: 100 }), uprisingKick: take(A.uprisingKick), judgmentD: take(D.judgmentD, { crush: { range: 8, dmg: 130, eff: 'spike', requireAir: true } }), ironThrone: take(D.ironThrone), gravityPress: take(D.gravityPress), lionCrusher: take(D.lionCrusher), royalAura: take(D.royalAura), kingsElbow: take(D.kingsElbow), ...answer(),
      sigilRain: P('Sigil Rain', 'blast', [-.18, -.06, .06, .18].map(spread => bolt(.13, 22, 19, { eff: 'none', spread })), { s: 12, a: 32, r: 20, cost: 50, super: 1, volley: { every: 4, count: 8 }, backstep: 5 }),
      warlordsJudgment: take(D.warlordsJudgment),
      goldenSigil: ORB('Golden Sigil', 'overhead', 60, 8, 36, { kind: 'lightJudgment', heights: 6, speed: 11, dmg: 370, hitR: 4.4, color: '#ffc24a', overhead: true }, { cost: 100, super: 3, pow: 3, overflow: true })
    }
  };
}

// ---------------------------------------------------------------- pause-menu move list
export function kitMoveList(id) {
  const k = KITS[id]; if (!k) return null;
  const sp = k.specials, su = k.supers, m = k.moves;
  const rows = [];
  const add = (input, name) => { if (name && m[name]) rows.push([input, m[name].label]); };
  if (k.normals) { add('→ + J', k.normals.fwdLight); add('→↓↘ + J', k.normals.dpLight); add('→ + K', k.normals.fwdHeavy); add('↓↘→ + K', k.normals.qcfHeavy); }
  add('L', sp.neutral); add('→ + L', sp.fwd); add('← + L', sp.back); add('↓ + L', sp.down); add('↑ + L', sp.up); add('Guard + L', sp.guard);
  add('↓↘→ + L', sp.qcf); add('↓↙← + L', sp.qcb); add('→↓↘ + L', sp.dp); add('↓ ↑ + L', sp.du); add('hold ← then → + L', sp.charge);
  const seen = new Set(); const uniq = rows.filter(r => { const key = r[1]; if (seen.has(key)) return false; seen.add(key); return true; });
  const supers = [['I', su.l1], ['→ + I', su.l2], ['↓ + I', su.transform], ['↑ + I', su.l3], ['← + I', su.ult]].filter(([, n]) => n && m[n]).map(([i, n]) => [i, m[n].label, m[n].cost]);
  const tr = k.transform && k.transform.specialsOverride ? Object.entries(k.transform.specialsOverride).map(([slot, n]) => [slot, m[n].label]) : [];
  return { style: k.style, identity: k.identity, specials: uniq, supers, gauge: k.gauge?.label, transformMoves: tr };
}
