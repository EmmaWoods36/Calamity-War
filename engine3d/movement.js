// =====================================================================================================================
// Calamity War: universal combat movement (v1.02)
//
// One shared set of movement mechanics for every fighter, tuned per fighter by a MOVEMENT PROFILE so characters keep
// their own feel. The deterministic sim (sim.js) reads the numbers; the renderer (fight3d.js, poses.js, animlib.js)
// reads the animation hints. Mechanical references: arena 3D fighters (lock-on movement around the opponent, vanish
// counters, energy volleys, deflects, glide). No assets or terminology are taken from them; energy is KANI.
//
// Controls (all on the existing buttons; directions are relative to the opponent):
//   walk            forward / back                       dash / backdash   double-tap forward / back
//   sidestep        Z / X (left stick up/down on pad)     jump              up        back jump   back + up (evasive flip)
//   glide           press up again in the air and hold    block             guard     duck        down
//   dodge roll      guard + tap forward, back or sidestep
//   teleport        guard + up: vanish and reappear behind the opponent (25 KANI)
//   punch / kick    light / heavy                         grab and throw    throw, or light + heavy
//   charge KANI     hold charge                           Kani Shot         hold charge + light (8 KANI)
//   Kani Blast      hold charge + heavy (25 KANI), or the special button  deflect   guard + heavy, or guard just as a shot lands
//
// Frame data (60 fps). Every action has a committed recovery window that can be punished.
// =====================================================================================================================

export const MOVE_FD = {
  roll:      { dur: 24, inv: [2, 13], speed: 6.4 },          // invulnerable 2-13, recovery 14-24
  teleport:  { out: 6, rec: 12, cost: 25, inv: 8, cd: 50 },   // gone 1-6, reappears behind, recovery 7-18 (vulnerable from 15)
  backjump:  { vy: 8.0, back: 3.6, inv: 7 },
  glide:     { max: 150, fall: 1.15, speed: 3.4, land: 8 },    // frames of glide per airtime, terminal fall m/s, drift m/s
  shot:      { cost: 8 },
  deflect:   { window: 8, radius: 1.9, speedUp: 1.2 }          // perfect-guard window (frames since guard pressed)
};

// ---------------------------------------------------------------- movement personalities
// sim:  dash / roll / glide / side / walk multipliers, roll kind
// anim: stance (procedural pose name), rollKind (roll | flip | slide | shadow), glidePose (arms_back | arms_out | cape),
//       teleportFx (flash | shadow | wind | lightning), walkStyle (stalk | bounce | heavy | glide)
export const STYLES = {
  brawler:    { dash: 1.0,  roll: 1.0,  glide: 1.0,  side: 1.0,  walk: 1.0,  rollKind: 'roll',   glidePose: 'arms_back', teleportFx: 'flash',     walkStyle: 'bounce' },
  kickboxer:  { dash: 1.05, roll: .95,  glide: 1.25,  side: 1.1,  walk: 1.05, rollKind: 'roll',   glidePose: 'arms_back', teleportFx: 'wind',      walkStyle: 'bounce', stance: 'stanceKick' },
  blade:      { dash: 1.05, roll: 1.0,  glide: 1.0,  side: 1.05, walk: 1.0,  rollKind: 'roll',   glidePose: 'arms_back', teleportFx: 'flash',     walkStyle: 'stalk' },
  iaido:      { dash: 1.15, roll: .9,   glide: .9,   side: 1.0,  walk: .9,   rollKind: 'shadow', glidePose: 'arms_back', teleportFx: 'shadow',    walkStyle: 'stalk',  stance: 'stanceIaido' },
  dual_blade: { dash: 1.15, roll: 1.1,  glide: 1.05, side: 1.15, walk: 1.1,  rollKind: 'flip',   glidePose: 'arms_back', teleportFx: 'shadow',    walkStyle: 'bounce' },
  staff:      { dash: 1.05, roll: 1.15, glide: 1.15, side: 1.1,  walk: 1.05, rollKind: 'flip',   glidePose: 'arms_out',  teleportFx: 'wind',      walkStyle: 'bounce', stance: 'stanceStaff' },
  saber:      { dash: 1.0,  roll: .95,  glide: 1.0,  side: 1.0,  walk: .95,  rollKind: 'roll',   glidePose: 'cape',      teleportFx: 'wind',      walkStyle: 'stalk' },
  mercenary:  { dash: 1.05, roll: 1.05, glide: 1.0,  side: 1.1,  walk: 1.05, rollKind: 'slide',  glidePose: 'arms_back', teleportFx: 'flash',     walkStyle: 'stalk' },
  agile:      { dash: 1.1,  roll: 1.1,  glide: 1.05, side: 1.15, walk: 1.05, rollKind: 'flip',   glidePose: 'arms_back', teleportFx: 'shadow',    walkStyle: 'bounce' },
  heavy:      { dash: .88,  roll: .8,   glide: .8,   side: .9,   walk: .92,  rollKind: 'slide',  glidePose: 'arms_out',  teleportFx: 'flash',     walkStyle: 'heavy' },
  mystic:     { dash: 1.0,  roll: .95,  glide: 1.2,  side: 1.0,  walk: .95,  rollKind: 'shadow', glidePose: 'arms_out',  teleportFx: 'lightning', walkStyle: 'glide' },
  mma:        { dash: 1.08, roll: 1.0,  glide: 1.0,  side: 1.1,  walk: 1.05, rollKind: 'roll',   glidePose: 'arms_back', teleportFx: 'lightning', walkStyle: 'bounce' },
  dummy:      { dash: 1.0,  roll: 1.0,  glide: 1.0,  side: 1.0,  walk: 1.0,  rollKind: 'roll',   glidePose: 'arms_back', teleportFx: 'flash',     walkStyle: 'bounce' }
};
// fallback by the engine archetype
const BY_ARCH = { striker: 'brawler', blade: 'blade', assassin: 'agile', brute: 'heavy', mystic: 'mystic', dummy: 'dummy' };
// confirmed from Aaron's character sheets (weapon / fighting style); everyone else uses their archetype
export const CHAR_STYLE = {
  shinichi: 'iaido',          // iaido swordsman: precision, restraint, single fast strikes
  yuta: 'dual_blade',         // dual short swords: speed, pressure, unpredictable angles
  nico: 'dual_blade',         // dual blades
  rai: 'mma',                 // MMA (Amber, 2026-12-11): strikes, kicks, double-leg takedown
  akira: 'kickboxer',         // Calamity Kickboxing, orthodox stance
  akila: 'staff',             // bo staff, wind, acrobatics
  rose: 'saber',              // Imperial saber, cape
  miwa: 'saber',              // wind saber
  michelle: 'mercenary',      // Kani-enhanced weapons, close quarters
  nikki: 'mercenary'          // Kani-enhanced blades, evasive footwork
};
export function styleOf(id, arch) { return CHAR_STYLE[id] || BY_ARCH[arch] || 'brawler'; }
export function profileFor(id, arch) { const k = styleOf(id, arch); return Object.assign({ style: k }, STYLES[k] || STYLES.brawler); }

// ---------------------------------------------------------------- shared moves added to every fighter
export const UNIVERSAL_MOVES = {
  kaniShot:   { label: 'Kani Shot', anim: 'shot', s: 7, a: 2, r: 13, cost: MOVE_FD.shot.cost, proj: true, pow: .6, quiet: true,
                projKinds: [{ size: .16, speed: 22, dmg: 26, eff: 'none', h: 'mid', style: 'kani' }] },
  deflectSwat:{ label: 'Deflect', anim: 'deflect', s: 2, a: 10, r: 12, deflect: { radius: MOVE_FD.deflect.radius, reflect: true }, quiet: true }
};
