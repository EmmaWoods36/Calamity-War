// Calamity War — procedural animation: named poses + keyframed move animations.
// Rotations are Euler XYZ radians per joint. Character faces +Z.
// thigh.x < 0 = leg forward, shin.x > 0 = knee bend, upperArm.x < 0 = arm forward,
// forearm.x < 0 = elbow flex, upperArm.z > 0 (L) / < 0 (R) = arm out to side.
// hy = hip height offset as a fraction of leg length; hx/hz = hip shift (meters, scaled).

const Z = [0, 0, 0];
export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'handL', 'uaR', 'faR', 'handR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];

function P(o) { // fill defaults
  const p = { hy: 0, hz: 0, hx: 0 };
  for (const j of JOINTS) p[j] = o[j] ? o[j].slice() : Z.slice();
  if (o.hy !== undefined) p.hy = o.hy;
  if (o.hz !== undefined) p.hz = o.hz;
  if (o.hx !== undefined) p.hx = o.hx;
  if (o.lie) p.lie = o.lie;
  return p;
}

export const POSES = {
  stance: P({ hy: -.07, hips: [0, -.45, 0], spine: [.08, .15, 0], chest: [.04, .12, 0], head: [-.04, .18, 0],
    uaL: [-1.0, 0, .3], faL: [-1.85, 0, 0], uaR: [-.55, 0, -.42], faR: [-2.05, 0, 0],
    thL: [-.45, .3, .12], shL: [.55, 0, 0], ftL: [-.1, 0, 0], thR: [.3, .3, -.14], shR: [.5, 0, 0], ftR: [-.35, 0, 0] }),
  stanceBlade: P({ hy: -.08, hips: [0, -.55, 0], spine: [.1, .2, 0], chest: [.05, .15, 0], head: [-.04, .2, 0],
    uaL: [-.6, 0, .25], faL: [-1.4, 0, 0], uaR: [-.9, 0, -.15], faR: [-1.2, 0, 0], handR: [.4, 0, 0],
    thL: [-.5, .3, .12], shL: [.6, 0, 0], thR: [.35, .3, -.14], shR: [.55, 0, 0], ftR: [-.4, 0, 0] }),
  stanceBrute: P({ hy: -.05, hips: [0, -.25, 0], spine: [.15, .1, 0], chest: [.1, .05, 0], head: [-.1, .1, 0],
    uaL: [-.5, 0, .55], faL: [-1.3, 0, 0], uaR: [-.4, 0, -.55], faR: [-1.4, 0, 0],
    thL: [-.3, .2, .2], shL: [.4, 0, 0], thR: [.25, .2, -.2], shR: [.4, 0, 0] }),
  stanceMystic: P({ hy: -.05, hips: [0, -.4, 0], spine: [.05, .12, 0], chest: [0, .12, 0], head: [-.02, .16, 0],
    uaL: [-.9, 0, .5], faL: [-1.2, 0, 0], handL: [0, 0, .6], uaR: [-.4, 0, -.6], faR: [-1.5, 0, 0], handR: [0, 0, -.6],
    thL: [-.35, .3, .12], shL: [.45, 0, 0], thR: [.25, .3, -.12], shR: [.4, 0, 0] }),
  crouch: P({ hy: -.36, hips: [0, -.4, 0], spine: [.35, .1, 0], chest: [.1, .1, 0], head: [-.35, .15, 0],
    uaL: [-1.1, 0, .3], faL: [-1.8, 0, 0], uaR: [-.8, 0, -.35], faR: [-2.0, 0, 0],
    thL: [-1.45, .2, .2], shL: [1.9, 0, 0], ftL: [-.35, 0, 0], thR: [-.7, .2, -.2], shR: [2.2, 0, 0], ftR: [-1.0, 0, 0] }),
  guard: P({ hy: -.09, hips: [0, -.3, 0], spine: [.15, .05, 0], chest: [.05, .05, 0], head: [.15, .1, 0],
    uaL: [-1.35, 0, -.15], faL: [-1.95, 0, 0], uaR: [-1.25, 0, .15], faR: [-1.95, 0, 0],
    thL: [-.45, .2, .12], shL: [.6, 0, 0], thR: [.3, .2, -.14], shR: [.55, 0, 0], ftR: [-.35, 0, 0] }),
  crouchGuard: P({ hy: -.36, hips: [0, -.3, 0], spine: [.4, 0, 0], chest: [.1, 0, 0], head: [-.1, 0, 0],
    uaL: [-1.5, 0, -.1], faL: [-1.9, 0, 0], uaR: [-1.4, 0, .1], faR: [-1.9, 0, 0],
    thL: [-1.45, .2, .2], shL: [1.9, 0, 0], ftL: [-.35, 0, 0], thR: [-.7, .2, -.2], shR: [2.2, 0, 0], ftR: [-1.0, 0, 0] }),
  jump: P({ hy: 0, spine: [.1, 0, 0], uaL: [-1.2, 0, .5], faL: [-1.4, 0, 0], uaR: [-.9, 0, -.5], faR: [-1.6, 0, 0],
    thL: [-1.3, 0, .1], shL: [1.7, 0, 0], thR: [-.5, 0, -.1], shR: [1.3, 0, 0] }),
  fall: P({ hy: 0, spine: [-.05, 0, 0], uaL: [-.6, 0, .9], faL: [-.6, 0, 0], uaR: [-.6, 0, -.9], faR: [-.6, 0, 0],
    thL: [-.6, 0, .1], shL: [.8, 0, 0], thR: [-.2, 0, -.1], shR: [.5, 0, 0] }),
  dash: P({ hy: -.1, hz: .05, spine: [.55, 0, 0], chest: [.15, 0, 0], head: [-.5, 0, 0], uaL: [.9, 0, .25], faL: [-.3, 0, 0], uaR: [.9, 0, -.25], faR: [-.3, 0, 0],
    thL: [-1.1, 0, 0], shL: [1.2, 0, 0], thR: [.6, 0, 0], shR: [.9, 0, 0] }),
  backdash: P({ hy: -.06, spine: [-.2, 0, 0], uaL: [-.4, 0, .6], faL: [-1.2, 0, 0], uaR: [-.4, 0, -.6], faR: [-1.2, 0, 0],
    thL: [-.7, 0, .1], shL: [1.0, 0, 0], thR: [-.1, 0, -.1], shR: [.4, 0, 0] }),
  side: P({ hy: -.12, hips: [0, -.2, 0], spine: [.2, 0, .25], uaL: [-.8, 0, .6], faL: [-1.6, 0, 0], uaR: [-.6, 0, -.6], faR: [-1.8, 0, 0],
    thL: [-.6, 0, .45], shL: [.9, 0, 0], thR: [-.2, 0, -.45], shR: [.7, 0, 0] }),
  hurtHigh: P({ hy: -.08, hz: -.06, spine: [-.35, 0, .1], chest: [-.25, .2, 0], head: [-.5, .3, 0], uaL: [.2, 0, .7], faL: [-.8, 0, 0], uaR: [-.1, 0, -.8], faR: [-.9, 0, 0],
    thL: [-.3, 0, .1], shL: [.5, 0, 0], thR: [.3, 0, -.1], shR: [.45, 0, 0] }),
  hurtMid: P({ hy: -.12, hz: -.04, spine: [.55, 0, 0], chest: [.25, 0, 0], head: [.2, 0, 0], uaL: [-.6, 0, .4], faL: [-1.4, 0, 0], uaR: [-.6, 0, -.4], faR: [-1.4, 0, 0],
    thL: [-.5, 0, .1], shL: [.7, 0, 0], thR: [.3, 0, -.1], shR: [.6, 0, 0] }),
  airHurt: P({ hy: 0, spine: [-.5, 0, 0], chest: [-.3, 0, 0], head: [-.6, 0, 0], uaL: [.6, 0, 1.2], faL: [-.4, 0, 0], uaR: [.6, 0, -1.2], faR: [-.4, 0, 0],
    thL: [-.4, 0, .2], shL: [.8, 0, 0], thR: [-.9, 0, -.2], shR: [1.2, 0, 0] }),
  lie: P({ lie: true, hips: [-1.52, 0, 0], head: [.3, .4, 0], uaL: [.2, 0, 1.0], faL: [-.4, 0, 0], uaR: [.1, 0, -1.2], faR: [-.3, 0, 0],
    thL: [-.15, 0, .15], shL: [.3, 0, 0], thR: [.05, 0, -.12], shR: [.1, 0, 0] }),
  getup: P({ hy: -.4, spine: [.6, 0, 0], head: [-.3, 0, 0], uaL: [.2, 0, .4], faL: [-.6, 0, 0], uaR: [-.2, 0, -.4], faR: [-.8, 0, 0],
    thL: [-1.6, 0, .15], shL: [2.1, 0, 0], thR: [-.4, 0, -.2], shR: [2.2, 0, 0] }),
  charge: P({ hy: -.16, hips: [0, 0, 0], spine: [-.1, 0, 0], chest: [-.25, 0, 0], head: [-.35, 0, 0],
    uaL: [.15, 0, .5], faL: [-.7, 0, 0], uaR: [.15, 0, -.5], faR: [-.7, 0, 0],
    thL: [-.3, 0, .4], shL: [.6, 0, 0], thR: [-.3, 0, -.4], shR: [.6, 0, 0] }),
  victory: P({ hy: -.02, hips: [0, -.2, 0], chest: [-.15, .1, 0], head: [-.3, .2, 0], uaL: [-.2, 0, .35], faL: [-1.9, 0, 0], uaR: [-3.0, 0, -.25], faR: [-.25, 0, 0],
    thL: [-.15, 0, .15], shL: [.15, 0, 0], thR: [.1, 0, -.15], shR: [.1, 0, 0] }),
  // victory / intro variants (from the reference pack's combat-pose sheets)
  victoryShoulder: P({ hy: -.02, hips: [0, -.25, 0], chest: [-.12, .2, 0], head: [-.15, .25, .1], uaR: [-2.7, 0, -.55], faR: [-1.95, 0, 0], handR: [.4, 0, 0], uaL: [.15, 0, .55], faL: [-1.7, 0, 0],
    thL: [-.2, .2, .15], shL: [.2, 0, 0], thR: [.15, .2, -.15], shR: [.15, 0, 0] }),
  victoryCross: P({ hy: -.01, chest: [-.12, 0, 0], head: [-.28, .15, 0], uaL: [-1.05, .45, -.25], faL: [-2.3, 0, 0], uaR: [-1.05, -.45, .25], faR: [-2.3, 0, 0],
    thL: [-.1, 0, .2], shL: [.1, 0, 0], thR: [.1, 0, -.2], shR: [.1, 0, 0] }),
  introBow: P({ hy: -.04, spine: [.35, 0, 0], chest: [.15, 0, 0], head: [.25, 0, 0], uaL: [-1.25, 0, -.35], faL: [-1.55, 0, 0], handL: [0, 0, .3], uaR: [-1.25, 0, .35], faR: [-1.55, 0, 0], handR: [0, 0, -.3],
    thL: [-.1, 0, .15], shL: [.15, 0, 0], thR: [.1, 0, -.15], shR: [.15, 0, 0] }),
  introPoint: P({ hy: -.04, hips: [0, -.35, 0], chest: [0, .35, 0], head: [-.1, -.2, 0], uaR: [-1.55, 0, .05], faR: [-.1, 0, 0], uaL: [.15, 0, .5], faL: [-1.6, 0, 0],
    thL: [-.35, .2, .12], shL: [.4, 0, 0], thR: [.25, .2, -.14], shR: [.35, 0, 0] }),
  taunt: P({ hy: -.03, chest: [-.1, -.3, 0], head: [-.1, -.3, 0], uaL: [-.4, 0, .2], faL: [-2.1, 0, 0], uaR: [.1, 0, -.3], faR: [-.3, 0, 0], thL: [-.2, 0, .15], shL: [.2, 0, 0], thR: [.1, 0, -.12], shR: [.1, 0, 0] }),
  defeated: P({ hy: -.55, spine: [.7, 0, 0], head: [.5, 0, 0], uaL: [-.3, 0, .2], faL: [-.4, 0, 0], uaR: [-.3, 0, -.2], faR: [-.4, 0, 0], thL: [-1.6, 0, .2], shL: [2.4, 0, 0], thR: [-.1, 0, -.1], shR: [2.4, 0, 0], ftR: [.6, 0, 0] })
};

// Helper to override a base pose
function V(base, o) { const p = JSON.parse(JSON.stringify(POSES[base] || base)); for (const k in o) p[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; return p; }

// Move animations: keys at normalized time [0..1] across the whole move duration.
export const ANIMS = {
  jab: [[0, V('stance', {})], [.25, V('stance', { chest: [.05, -.45, 0], uaL: [-1.55, 0, .08], faL: [-.1, 0, 0], hz: .06 })], [.55, V('stance', { chest: [.05, -.45, 0], uaL: [-1.55, 0, .08], faL: [-.1, 0, 0], hz: .06 })], [1, V('stance', {})]],
  cross: [[0, V('stance', {})], [.3, V('stance', { hips: [0, .25, 0], chest: [.1, .55, 0], head: [-.04, -.3, 0], uaR: [-1.6, 0, .05], faR: [-.1, 0, 0], thR: [.2, .3, -.14], hz: .1 })], [.55, V('stance', { hips: [0, .25, 0], chest: [.1, .55, 0], head: [-.04, -.3, 0], uaR: [-1.6, 0, .05], faR: [-.1, 0, 0], hz: .1 })], [1, V('stance', {})]],
  hook: [[0, V('stance', {})], [.3, V('stance', { chest: [.05, .6, 0], uaL: [-.6, 0, 1.3], faL: [-1.4, 0, 0] })], [.45, V('stance', { hips: [0, -.9, 0], chest: [.1, -.65, 0], head: [0, .5, 0], uaL: [-1.4, 0, .7], faL: [-1.2, 0, 0], hz: .08 })], [.7, V('stance', { hips: [0, -.9, 0], chest: [.1, -.65, 0], uaL: [-1.4, 0, .7], faL: [-1.2, 0, 0], hz: .08 })], [1, V('stance', {})]],
  // v1.18 headbutt (fallback pose for rigs without the motion-capture clip): rear back, then drive the forehead forward
  headbutt: [[0, V('stance', {})], [.3, V('stance', { spine: [-.25, 0, 0], head: [-.3, 0, 0], hz: -.04 })], [.5, V('stance', { hz: .12, spine: [.4, 0, 0], chest: [.15, 0, 0], head: [.45, 0, 0], uaL: [-.7, 0, .45], uaR: [-.7, 0, -.45], faL: [-1.2, 0, 0], faR: [-1.2, 0, 0] })], [.72, V('stance', { hz: .1, spine: [.35, 0, 0], head: [.35, 0, 0] })], [1, V('stance', {})]],
  uppercut: [[0, V('stance', {})], [.3, V('crouch', { uaR: [-.2, 0, -.2], faR: [-2.2, 0, 0], chest: [.2, -.4, 0] })], [.45, V('stance', { hy: .03, hips: [0, .3, 0], spine: [-.2, 0, 0], chest: [-.2, .4, 0], head: [-.3, -.2, 0], uaR: [-2.8, 0, -.15], faR: [-.5, 0, 0], thR: [-.1, 0, -.1], shR: [.2, 0, 0], thL: [-.2, 0, .1], shL: [.3, 0, 0] })], [.7, V('stance', { hy: .03, hips: [0, .3, 0], spine: [-.2, 0, 0], chest: [-.2, .4, 0], uaR: [-2.8, 0, -.15], faR: [-.5, 0, 0] })], [1, V('stance', {})]],
  roundhouse: [[0, V('stance', {})], [.25, V('stance', { hips: [0, .3, 0], thR: [-.7, 0, -.3], shR: [1.6, 0, 0] })], [.45, V('stance', { hy: -.02, hips: [0, 1.25, .35], spine: [-.1, 0, -.35], chest: [0, -.3, 0], head: [0, -.6, .2], thR: [-1.55, 0, -.25], shR: [.15, 0, 0], ftR: [.5, 0, 0], thL: [0, 0, .05], shL: [.2, 0, 0], uaL: [-.5, 0, .9], faL: [-1.2, 0, 0], uaR: [.3, 0, -.6] })], [.7, V('stance', { hy: -.02, hips: [0, 1.25, .35], spine: [-.1, 0, -.35], head: [0, -.6, .2], thR: [-1.55, 0, -.25], shR: [.15, 0, 0], thL: [0, 0, .05], shL: [.2, 0, 0] })], [1, V('stance', {})]],
  frontkick: [[0, V('stance', {})], [.3, V('stance', { thR: [-1.4, 0, 0], shR: [1.9, 0, 0], spine: [-.15, 0, 0] })], [.5, V('stance', { hz: .1, spine: [-.35, 0, 0], chest: [-.1, 0, 0], thR: [-1.65, 0, 0], shR: [.05, 0, 0], ftR: [-.6, 0, 0], thL: [.1, 0, .05], shL: [.25, 0, 0], uaL: [-.3, 0, .8], uaR: [.4, 0, -.6] })], [.72, V('stance', { hz: .1, spine: [-.35, 0, 0], thR: [-1.65, 0, 0], shR: [.05, 0, 0], thL: [.1, 0, .05], shL: [.25, 0, 0] })], [1, V('stance', {})]],
  sweep: [[0, V('stance', {})], [.3, V('crouch', { hy: -.5, hips: [0, -.6, 0] })], [.5, V('crouch', { hy: -.52, hips: [0, 1.6, 0], spine: [.55, 0, -.3], uaL: [.4, 0, 1.2], uaR: [-.2, 0, -1.2], thR: [-1.5, 0, -.9], shR: [.1, 0, 0], thL: [-1.6, 0, .4], shL: [2.3, 0, 0] })], [.75, V('crouch', { hy: -.52, hips: [0, 2.4, 0], spine: [.55, 0, -.3], thR: [-1.5, 0, -.9], shR: [.1, 0, 0], thL: [-1.6, 0, .4], shL: [2.3, 0, 0] })], [1, V('crouch', {})]],
  lowjab: [[0, V('crouch', {})], [.3, V('crouch', { uaL: [-1.6, 0, .05], faL: [-.1, 0, 0], chest: [.1, -.4, 0] })], [.6, V('crouch', { uaL: [-1.6, 0, .05], faL: [-.1, 0, 0], chest: [.1, -.4, 0] })], [1, V('crouch', {})]],
  power: [[0, V('stance', {})], [.35, V('stance', { hz: -.08, hips: [0, -.9, 0], chest: [0, -.7, 0], uaR: [.3, 0, -.5], faR: [-2.2, 0, 0], thR: [.5, 0, -.2] })], [.5, V('stance', { hz: .22, hy: -.12, hips: [0, .5, 0], spine: [.3, 0, 0], chest: [.1, .6, 0], head: [-.3, -.4, 0], uaR: [-1.6, 0, 0], faR: [0, 0, 0], thL: [-.9, 0, .1], shL: [.6, 0, 0], thR: [.7, 0, -.1], shR: [.2, 0, 0] })], [.75, V('stance', { hz: .22, hy: -.12, hips: [0, .5, 0], spine: [.3, 0, 0], chest: [.1, .6, 0], uaR: [-1.6, 0, 0], faR: [0, 0, 0], thL: [-.9, 0, .1], thR: [.7, 0, -.1] })], [1, V('stance', {})]],
  slash: [[0, V('stanceBlade', {})], [.3, V('stanceBlade', { chest: [0, -.6, 0], uaR: [-2.9, 0, -.7], faR: [-.6, 0, 0], handR: [.6, 0, 0] })], [.48, V('stanceBlade', { hz: .08, hips: [0, .4, 0], chest: [.15, .7, 0], uaR: [-.7, 0, .5], faR: [-.15, 0, 0], handR: [-.4, 0, 0] })], [.7, V('stanceBlade', { hz: .08, hips: [0, .4, 0], chest: [.15, .7, 0], uaR: [-.7, 0, .5], faR: [-.15, 0, 0] })], [1, V('stanceBlade', {})]],
  slash2: [[0, V('stanceBlade', {})], [.3, V('stanceBlade', { chest: [0, .7, 0], uaR: [-1.4, 0, .9], faR: [-1.2, 0, 0] })], [.48, V('stanceBlade', { hz: .1, hips: [0, -.6, 0], chest: [.1, -.8, 0], uaR: [-1.5, 0, -1.2], faR: [-.1, 0, 0], handR: [0, 0, -.5] })], [.7, V('stanceBlade', { hz: .1, hips: [0, -.6, 0], chest: [.1, -.8, 0], uaR: [-1.5, 0, -1.2], faR: [-.1, 0, 0] })], [1, V('stanceBlade', {})]],
  overhead: [[0, V('stanceBrute', {})], [.4, V('stanceBrute', { hy: .02, spine: [-.35, 0, 0], chest: [-.2, 0, 0], uaL: [-3.0, 0, -.2], faL: [-.6, 0, 0], uaR: [-3.0, 0, .2], faR: [-.6, 0, 0] })], [.55, V('stanceBrute', { hy: -.2, hz: .12, spine: [.6, 0, 0], chest: [.25, 0, 0], head: [-.4, 0, 0], uaL: [-1.2, 0, -.2], faL: [-.2, 0, 0], uaR: [-1.2, 0, .2], faR: [-.2, 0, 0], thL: [-.9, 0, .1], shL: [.9, 0, 0], thR: [.5, 0, -.1], shR: [.5, 0, 0] })], [.8, V('stanceBrute', { hy: -.2, hz: .12, spine: [.6, 0, 0], chest: [.25, 0, 0], uaL: [-1.2, 0, -.2], faL: [-.2, 0, 0], uaR: [-1.2, 0, .2], faR: [-.2, 0, 0], thL: [-.9, 0, .1], shL: [.9, 0, 0] })], [1, V('stanceBrute', {})]],
  airpunch: [[0, POSES.jump], [.3, V('jump', { chest: [.3, -.3, 0], uaL: [-1.2, 0, .1], faL: [-.1, 0, 0] })], [.7, V('jump', { chest: [.3, -.3, 0], uaL: [-1.2, 0, .1], faL: [-.1, 0, 0] })], [1, POSES.jump]],
  airkick: [[0, POSES.jump], [.3, V('jump', { spine: [-.3, 0, 0], thR: [-1.0, 0, 0], shR: [.1, 0, 0], ftR: [-.5, 0, 0], thL: [-1.4, 0, 0], shL: [2.0, 0, 0] })], [.75, V('jump', { spine: [-.3, 0, 0], thR: [-1.0, 0, 0], shR: [.1, 0, 0], thL: [-1.4, 0, 0], shL: [2.0, 0, 0] })], [1, POSES.fall]],
  blast: [[0, V('stance', {})], [.45, V('stance', { hips: [0, -.9, 0], chest: [0, -.4, 0], uaL: [.2, 0, -.6], faL: [-1.6, 0, 0], uaR: [.1, 0, -.3], faR: [-1.7, 0, 0], handL: [0, 0, 1.2], handR: [0, 0, -1.2] })], [.55, V('stance', { hz: .06, hips: [0, 0, 0], chest: [.05, 0, 0], uaL: [-1.55, 0, -.12], faL: [-.05, 0, 0], uaR: [-1.55, 0, .12], faR: [-.05, 0, 0], handL: [-1.2, 0, 0], handR: [-1.2, 0, 0], thL: [-.6, 0, .15], shL: [.6, 0, 0] })], [.8, V('stance', { hz: .06, hips: [0, 0, 0], uaL: [-1.55, 0, -.12], faL: [-.05, 0, 0], uaR: [-1.55, 0, .12], faR: [-.05, 0, 0], handL: [-1.2, 0, 0], handR: [-1.2, 0, 0] })], [1, V('stance', {})]],
  rush: [[0, V('stance', {})], [.25, POSES.dash], [.5, V('dash', { uaR: [-1.6, 0, 0], faR: [0, 0, 0], uaL: [.6, 0, .3] })], [.75, V('dash', { uaL: [-1.6, 0, 0], faL: [0, 0, 0], uaR: [.6, 0, -.3] })], [1, V('stance', {})]],
  rising: [[0, V('crouch', {})], [.25, V('crouch', { uaR: [-.3, 0, -.2], faR: [-2.1, 0, 0] })], [.45, V('stance', { hy: .25, spine: [-.3, 0, 0], chest: [-.2, .3, 0], head: [-.5, 0, 0], uaR: [-3.05, 0, -.1], faR: [-.1, 0, 0], uaL: [-.3, 0, .8], thL: [-1.3, 0, 0], shL: [1.8, 0, 0], thR: [.1, 0, 0], shR: [.2, 0, 0] })], [.75, V('stance', { hy: .25, spine: [-.3, 0, 0], uaR: [-3.05, 0, -.1], faR: [-.1, 0, 0], thL: [-1.3, 0, 0], shL: [1.8, 0, 0] })], [1, V('stance', {})]],
  beam: [[0, V('stance', {})], [.35, V('charge', { hips: [0, -1.1, 0], chest: [.1, -.5, 0], head: [0, .9, 0], uaL: [.4, 0, -.7], faL: [-1.5, 0, 0], uaR: [.35, 0, -.4], faR: [-1.6, 0, 0], handL: [0, 0, 1.3], handR: [0, 0, -1.3] })], [.42, V('stance', { hz: .05, hy: -.12, hips: [0, .1, 0], chest: [.05, 0, 0], uaL: [-1.55, 0, -.14], faL: [-.05, 0, 0], uaR: [-1.55, 0, .14], faR: [-.05, 0, 0], handL: [-1.3, 0, 0], handR: [-1.3, 0, 0], thL: [-.7, 0, .2], shL: [.7, 0, 0], thR: [.4, 0, -.2], shR: [.4, 0, 0] })], [.92, V('stance', { hz: .05, hy: -.12, hips: [0, .1, 0], uaL: [-1.55, 0, -.14], faL: [-.05, 0, 0], uaR: [-1.55, 0, .14], faR: [-.05, 0, 0], handL: [-1.3, 0, 0], handR: [-1.3, 0, 0], thL: [-.7, 0, .2], shL: [.7, 0, 0], thR: [.4, 0, -.2], shR: [.4, 0, 0] })], [1, V('stance', {})]],
  grab: [[0, V('stance', {})], [.25, V('stance', { hz: .08, uaL: [-1.5, 0, .3], faL: [-.5, 0, 0], uaR: [-1.5, 0, -.3], faR: [-.5, 0, 0] })], [.5, V('stance', { hz: .08, uaL: [-1.4, 0, .1], faL: [-1.0, 0, 0], uaR: [-1.4, 0, -.1], faR: [-1.0, 0, 0] })], [1, V('stance', {})]],
  throwSlam: [[0, V('stance', { uaL: [-1.4, 0, .1], faL: [-1.0, 0, 0], uaR: [-1.4, 0, -.1], faR: [-1.0, 0, 0] })], [.35, V('stance', { hy: .02, spine: [-.4, 0, 0], chest: [-.2, 0, 0], uaL: [-2.9, 0, .2], faL: [-.4, 0, 0], uaR: [-2.9, 0, -.2], faR: [-.4, 0, 0] })], [.6, V('stance', { hy: -.25, spine: [.8, 0, 0], chest: [.3, 0, 0], uaL: [-.9, 0, .2], faL: [-.2, 0, 0], uaR: [-.9, 0, -.2], faR: [-.2, 0, 0], thL: [-1.0, 0, .1], shL: [1.0, 0, 0] })], [1, V('stance', {})]],
  vanish: [[0, POSES.dash], [1, V('stance', {})]],
  // --- kit animations (v0.71)
  // Parry / counter stance: open-hand catch held through the active window
  // v1.29.0 Bakuhatsu: Concentrate - one arm out, one fingertip leading, held still while the point gathers, then the kick of it
  fingertip: [[0, V('stance', {})], [.2, V('stance', { hips: [0, -.5, 0], chest: [0, -.35, 0], head: [0, .7, 0], uaR: [-1.5, 0, .12], faR: [-.12, 0, 0], uaL: [.35, 0, .5], faL: [-1.5, 0, 0], hy: -.05 })], [.42, V('stance', { hips: [0, -.5, 0], chest: [0, -.4, 0], head: [0, .75, 0], uaR: [-1.55, 0, .12], faR: [-.05, 0, 0], uaL: [.4, 0, .55], faL: [-1.6, 0, 0], hy: -.08 })], [.5, V('stance', { hz: -.08, hips: [0, -.4, 0], chest: [-.2, -.3, 0], head: [.1, .6, 0], uaR: [-1.75, 0, .2], faR: [-.25, 0, 0], uaL: [.5, 0, .7], faL: [-1.2, 0, 0], hy: -.1 })], [.8, V('stance', { hz: -.06, hips: [0, -.4, 0], chest: [-.12, -.3, 0], head: [.05, .6, 0], uaR: [-1.6, 0, .2], faR: [-.2, 0, 0], uaL: [.45, 0, .6], faL: [-1.3, 0, 0], hy: -.08 })], [1, V('stance', {})]],
  // v1.29.0 Durga's Breath - two palm blocks that hide the gathering, then both palms drive forward
  palms: [[0, V('stance', {})], [.12, V('guard', { chest: [0, -.4, 0], uaL: [-1.5, 0, .3], faL: [-.8, 0, 0], handL: [-1.1, 0, 0], uaR: [-.6, 0, -.3], faR: [-1.9, 0, 0] })], [.26, V('guard', { chest: [0, .4, 0], uaR: [-1.5, 0, -.3], faR: [-.8, 0, 0], handR: [-1.1, 0, 0], uaL: [-.6, 0, .3], faL: [-1.9, 0, 0] })], [.4, V('guard', { hz: -.05, chest: [.05, 0, 0], uaL: [-.5, 0, .1], faL: [-2.0, 0, 0], handL: [-1.1, 0, 0], uaR: [-.5, 0, -.1], faR: [-2.0, 0, 0], handR: [-1.1, 0, 0], hy: -.1 })], [.5, V('stance', { hz: .1, hips: [0, 0, 0], chest: [.1, 0, 0], uaL: [-1.55, 0, -.1], faL: [-.05, 0, 0], handL: [-1.3, 0, 0], uaR: [-1.55, 0, .1], faR: [-.05, 0, 0], handR: [-1.3, 0, 0], thL: [-.6, 0, .15], shL: [.6, 0, 0] })], [.8, V('stance', { hz: .08, hips: [0, 0, 0], chest: [.08, 0, 0], uaL: [-1.5, 0, -.1], faL: [-.1, 0, 0], handL: [-1.3, 0, 0], uaR: [-1.5, 0, .1], faR: [-.1, 0, 0], handR: [-1.3, 0, 0] })], [1, V('stance', {})]],
  parry: [[0, V('stance', {})], [.12, V('guard', { hz: -.04, chest: [-.05, -.35, 0], uaL: [-1.6, 0, .25], faL: [-.9, 0, 0], handL: [0, 0, .5], uaR: [-.7, 0, -.4], faR: [-1.9, 0, 0] })], [.85, V('guard', { hz: -.04, chest: [-.05, -.35, 0], uaL: [-1.6, 0, .25], faL: [-.9, 0, 0], handL: [0, 0, .5], uaR: [-.7, 0, -.4], faR: [-1.9, 0, 0] })], [1, V('stance', {})]],
  // Install / power-up / transformation: crouch-gather then explode upward, arms flung wide
  install: [[0, V('stance', {})], [.3, V('charge', { hy: -.22, spine: [.4, 0, 0], chest: [.2, 0, 0], head: [.3, 0, 0], uaL: [-.4, 0, .2], faL: [-2.0, 0, 0], uaR: [-.4, 0, -.2], faR: [-2.0, 0, 0] })], [.5, V('charge', { hy: -.02, spine: [-.25, 0, 0], chest: [-.35, 0, 0], head: [-.55, 0, 0], uaL: [-.3, 0, 1.6], faL: [-.3, 0, 0], uaR: [-.3, 0, -1.6], faR: [-.3, 0, 0] })], [.85, V('charge', { hy: -.02, spine: [-.25, 0, 0], chest: [-.35, 0, 0], head: [-.55, 0, 0], uaL: [-.3, 0, 1.6], faL: [-.3, 0, 0], uaR: [-.3, 0, -1.6], faR: [-.3, 0, 0] })], [1, V('stance', {})]],
  // Transformation: hunch and clench (building), then head back, arms flung wide (release at the activation frame)
  transform: [[0, V('stance', {})],
    [.1, V('charge', { hy: -.2, spine: [.55, 0, 0], chest: [.3, 0, 0], head: [.35, 0, 0], uaL: [-.2, 0, .55], faL: [-1.9, 0, 0], handL: [0, 0, .4], uaR: [-.2, 0, -.55], faR: [-1.9, 0, 0], handR: [0, 0, -.4], thL: [-.55, 0, .45], shL: [.95, 0, 0], thR: [-.55, 0, -.45], shR: [.95, 0, 0] })],
    [.36, V('charge', { hy: -.26, spine: [.7, 0, 0], chest: [.35, 0, 0], head: [.45, 0, 0], uaL: [.05, 0, .7], faL: [-2.1, 0, 0], handL: [0, 0, .5], uaR: [.05, 0, -.7], faR: [-2.1, 0, 0], handR: [0, 0, -.5], thL: [-.7, 0, .5], shL: [1.15, 0, 0], thR: [-.7, 0, -.5], shR: [1.15, 0, 0] })],
    [.44, V('charge', { hy: -.1, spine: [-.35, 0, 0], chest: [-.4, 0, 0], head: [-.7, 0, 0], uaL: [-.6, 0, 1.75], faL: [-.15, 0, 0], handL: [0, 0, .2], uaR: [-.6, 0, -1.75], faR: [-.15, 0, 0], handR: [0, 0, -.2], thL: [-.5, 0, .5], shL: [.7, 0, 0], thR: [-.5, 0, -.5], shR: [.7, 0, 0] })],
    [.8, V('charge', { hy: -.1, spine: [-.3, 0, 0], chest: [-.35, 0, 0], head: [-.6, 0, 0], uaL: [-.6, 0, 1.7], faL: [-.2, 0, 0], uaR: [-.6, 0, -1.7], faR: [-.2, 0, 0], thL: [-.5, 0, .5], shL: [.7, 0, 0], thR: [-.5, 0, -.5], shR: [.7, 0, 0] })],
    [1, V('stance', {})]],
  // Step / evasive slide
  step: [[0, V('stance', {})], [.3, V('dash', { spine: [.3, 0, .2], uaL: [-1.0, 0, .6], uaR: [-.8, 0, -.6] })], [.7, V('dash', { spine: [.3, 0, -.15], uaL: [-1.0, 0, .6], uaR: [-.8, 0, -.6] })], [1, V('stance', {})]],
  // Spinning blade: full-body turn with blade extended (model spin is added by the renderer)
  spinSlash: [[0, V('stanceBlade', {})], [.3, V('stanceBlade', { hy: -.12, chest: [.1, .8, 0], uaR: [-1.5, 0, .9], faR: [-.3, 0, 0], uaL: [-1.3, 0, -.6] })], [.45, V('stanceBlade', { hy: -.1, chest: [.05, -.2, 0], uaR: [-1.55, 0, -1.4], faR: [0, 0, 0], uaL: [-1.4, 0, 1.3], faL: [0, 0, 0], thL: [-.5, 0, .3], thR: [.4, 0, -.3] })], [.75, V('stanceBlade', { hy: -.1, chest: [.05, -.2, 0], uaR: [-1.55, 0, -1.4], faR: [0, 0, 0], uaL: [-1.4, 0, 1.3], faL: [0, 0, 0] })], [1, V('stanceBlade', {})]],
  // Capoeira: hand-plant inverted kick (meia lua / armada feel)
  capoeira: [[0, V('stance', {})], [.25, V('crouch', { spine: [.8, 0, .4], uaL: [-1.1, 0, .2], faL: [0, 0, 0], uaR: [-1.0, 0, -.3], faR: [-.2, 0, 0] })], [.45, V('crouch', { hy: -.25, hips: [0, 1.4, .6], spine: [1.0, 0, .6], chest: [.2, 0, 0], head: [.4, 0, 0], uaL: [-1.4, 0, .1], faL: [0, 0, 0], uaR: [-1.3, 0, -.1], faR: [0, 0, 0], thR: [-2.4, 0, -.6], shR: [.1, 0, 0], ftR: [.6, 0, 0], thL: [-1.3, 0, .5], shL: [.6, 0, 0] })], [.72, V('crouch', { hy: -.25, hips: [0, 2.6, .6], spine: [1.0, 0, .6], uaL: [-1.4, 0, .1], faL: [0, 0, 0], uaR: [-1.3, 0, -.1], faR: [0, 0, 0], thR: [-2.4, 0, -.6], shR: [.1, 0, 0], thL: [-1.3, 0, .5], shL: [.6, 0, 0] })], [1, V('stance', {})]],
  // Lotus / meditative stillness: settled, palms joined (Baburu's restoration, Akila's grace)
  lotus: [[0, V('stance', {})], [.3, V('stance', { hy: -.2, spine: [-.05, 0, 0], chest: [-.1, 0, 0], head: [.15, 0, 0], uaL: [-.9, 0, -.25], faL: [-1.9, 0, 0], handL: [0, 0, .3], uaR: [-.9, 0, .25], faR: [-1.9, 0, 0], handR: [0, 0, -.3], thL: [-.6, .3, .3], shL: [.9, 0, 0], thR: [-.6, -.3, -.3], shR: [.9, 0, 0] })], [.85, V('stance', { hy: -.2, spine: [-.05, 0, 0], chest: [-.1, 0, 0], head: [.15, 0, 0], uaL: [-.9, 0, -.25], faL: [-1.9, 0, 0], handL: [0, 0, .3], uaR: [-.9, 0, .25], faR: [-1.9, 0, 0], handR: [0, 0, -.3], thL: [-.6, .3, .3], shL: [.9, 0, 0], thR: [-.6, -.3, -.3], shR: [.9, 0, 0] })], [1, V('stance', {})]]
};

export function lerpPose(a, b, t, out) {
  out = out || P({});
  for (const j of JOINTS) { const x = a[j], y = b[j], o = out[j]; o[0] = x[0] + (y[0] - x[0]) * t; o[1] = x[1] + (y[1] - x[1]) * t; o[2] = x[2] + (y[2] - x[2]) * t; }
  out.hy = a.hy + (b.hy - a.hy) * t; out.hz = a.hz + (b.hz - a.hz) * t; out.hx = (a.hx || 0) + ((b.hx || 0) - (a.hx || 0)) * t;
  out.lie = t < .5 ? a.lie : b.lie;
  return out;
}
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export function sampleAnim(name, t, out) {
  const keys = ANIMS[name];
  if (!keys) return POSES.stance;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, pa] = keys[i], [tb, pb] = keys[i + 1];
    if (t <= tb) return lerpPose(pa, pb, ease((t - ta) / Math.max(1e-4, tb - ta)), out);
  }
  return keys[keys.length - 1][1];
}

// Walk cycle layered on stance
export function walkPose(base, phase, dir, out) {
  out = lerpPose(base, base, 0, out);
  const s = Math.sin(phase), c = Math.cos(phase);
  out.thL[0] += s * .45 * dir; out.thR[0] -= s * .45 * dir;
  out.shL[0] += Math.max(0, -c) * .6; out.shR[0] += Math.max(0, c) * .6;
  out.hy += Math.abs(c) * .025 - .02;
  out.uaL[0] += -s * .15; out.uaR[0] += s * .15;
  return out;
}
export function sidePose(base, phase, out) {
  out = lerpPose(base, POSES.side, .7, out);
  const s = Math.sin(phase);
  out.thL[2] += s * .25; out.thR[2] += s * .25;
  return out;
}

// Apply a pose to a rig with exponential smoothing (alpha 0..1, 1 = snap)
export function applyPose(rig, pose, alpha, scaleH = 1) {
  for (const j of JOINTS) {
    const o = rig.all[j]; if (!o) continue;
    const r = pose[j];
    o.rotation.x += (r[0] - o.rotation.x) * alpha;
    o.rotation.y += (r[1] - o.rotation.y) * alpha;
    o.rotation.z += (r[2] - o.rotation.z) * alpha;
  }
  const targetY = pose.lie ? .16 : rig.restHipY * (1 + pose.hy);
  rig.hips.position.y += (targetY - rig.hips.position.y) * alpha;
  rig.hips.position.z += ((pose.hz || 0) * scaleH - rig.hips.position.z) * alpha;
  rig.hips.position.x += ((pose.hx || 0) * scaleH - rig.hips.position.x) * alpha;
}

// ---------------------------------------------------------------------------
// v1.02 universal movement: style stances, rolls, glide, teleport, Kani Shot, deflect
// ---------------------------------------------------------------------------
Object.assign(POSES, {
  // orthodox kickboxing (Akira): lead left side, both fists up at the cheekbones, chin tucked, rear heel up.
  // v1.28.17 (Aaron: "AkiRa fights like he legit has a disability"): the old guard folded the forearms so far (-2.35/-2.5)
  // with the elbows pinned in that the fists sank into his chest, the spine, neck and head all leaned forward (hunched) and
  // both thighs turned in (knees caving). Now: upright torso, elbows a hand's width off the ribs, fists at cheek height and
  // out in front of the face, knees tracking over the toes.
  stanceKick: P({ hy: -.06, hips: [0, -.36, 0], spine: [.04, .12, 0], chest: [.02, .1, 0], neck: [.02, 0, 0], head: [-.02, .2, 0],
    uaL: [-.82, 0, .3], faL: [-2.22, 0, 0], handL: [0, 0, 0], uaR: [-.62, 0, -.32], faR: [-2.32, 0, 0], handR: [0, 0, 0],
    thL: [-.4, .12, .16], shL: [.5, 0, 0], ftL: [-.1, 0, 0], thR: [.32, .14, -.18], shR: [.5, 0, 0], ftR: [-.42, 0, 0] }),
  // iaido (Shinichi): side-on and low, left hand on the scabbard at the hip, right hand across the body near the hilt
  stanceIaido: P({ hy: -.14, hips: [0, -.72, 0], spine: [.16, .22, 0], chest: [.1, .18, 0], head: [-.1, .58, 0],
    uaL: [-.2, 0, .14], faL: [-1.25, 0, 0], handL: [.1, 0, 0], uaR: [-.75, 0, .48], faR: [-1.55, 0, 0], handR: [.3, 0, 0],
    thL: [-.62, .3, .16], shL: [.82, 0, 0], ftL: [-.1, 0, 0], thR: [.46, .3, -.2], shR: [.72, 0, 0], ftR: [-.42, 0, 0] }),
  // staff (Akila): both hands forward holding the staff across the body, weight low and springy
  stanceStaff: P({ hy: -.1, hips: [0, -.5, 0], spine: [.12, .14, 0], chest: [.06, .12, 0], head: [-.06, .3, 0],
    uaL: [-.92, 0, .16], faL: [-1.05, 0, 0], uaR: [-.5, 0, -.34], faR: [-1.6, 0, 0],
    thL: [-.5, .3, .14], shL: [.62, 0, 0], thR: [.36, .3, -.14], shR: [.56, 0, 0], ftR: [-.36, 0, 0] }),
  // tucked ball for rolls and flips: chin down, knees to chest, arms wrapped
  tuck: P({ hy: -.42, spine: [.95, 0, 0], chest: [.45, 0, 0], neck: [.3, 0, 0], head: [.35, 0, 0],
    uaL: [-1.15, 0, .28], faL: [-2.25, 0, 0], uaR: [-1.15, 0, -.28], faR: [-2.25, 0, 0],
    thL: [-2.05, 0, .12], shL: [2.4, 0, 0], ftL: [.3, 0, 0], thR: [-2.05, 0, -.12], shR: [2.4, 0, 0], ftR: [.3, 0, 0] }),
  // low slide (heavy and mercenary rolls): lead leg out, trailing knee bent, torso back, one hand to the floor
  slide: P({ hy: -.58, spine: [-.45, 0, 0], chest: [-.1, 0, 0], head: [.25, 0, 0],
    uaL: [.3, 0, .7], faL: [-.3, 0, 0], uaR: [-.6, 0, -.6], faR: [-1.4, 0, 0],
    thL: [-1.35, 0, .08], shL: [.25, 0, 0], ftL: [-.3, 0, 0], thR: [-.25, 0, -.1], shR: [1.7, 0, 0], ftR: [.2, 0, 0] }),
  // low coiled step before a teleport / shadow step
  vanish: P({ hy: -.26, spine: [.42, 0, 0], chest: [.2, 0, 0], head: [-.32, 0, 0],
    uaL: [-.35, 0, .32], faL: [-1.8, 0, 0], uaR: [-.35, 0, -.32], faR: [-1.8, 0, 0],
    thL: [-.85, 0, .1], shL: [1.25, 0, 0], thR: [.42, 0, -.1], shR: [.95, 0, 0], ftR: [-.45, 0, 0] }),
  // glide: body flat and forward, arms swept back (or spread wide), legs trailing
  glideBack: P({ hy: 0, spine: [.55, 0, 0], chest: [.12, 0, 0], neck: [-.2, 0, 0], head: [-.55, 0, 0],
    uaL: [.65, 0, .42], faL: [-.15, 0, 0], handL: [.3, 0, 0], uaR: [.65, 0, -.42], faR: [-.15, 0, 0], handR: [.3, 0, 0],
    thL: [.28, 0, .06], shL: [.55, 0, 0], ftL: [.4, 0, 0], thR: [.12, 0, -.06], shR: [.3, 0, 0], ftR: [.4, 0, 0] }),
  glideOut: P({ hy: 0, spine: [.35, 0, 0], chest: [.05, 0, 0], head: [-.42, 0, 0],
    uaL: [-.15, 0, 1.3], faL: [-.12, 0, 0], uaR: [-.15, 0, -1.3], faR: [-.12, 0, 0],
    thL: [.32, 0, .12], shL: [.6, 0, 0], ftL: [.35, 0, 0], thR: [.1, 0, -.12], shR: [.35, 0, 0], ftR: [.35, 0, 0] })
});
Object.assign(ANIMS, {
  // Kani Shot: quick open-palm thrust from the lead hand, shoulder turned in
  shot: [[0, V('stance', {})], [.42, V('stance', { chest: [.05, -.55, 0], head: [-.04, .3, 0], uaL: [-1.62, 0, .04], faL: [-.06, 0, 0], handL: [-.95, 0, 0], hz: .05 })],
    [.72, V('stance', { chest: [.05, -.5, 0], head: [-.04, .28, 0], uaL: [-1.55, 0, .06], faL: [-.12, 0, 0], handL: [-.8, 0, 0], hz: .04 })], [1, V('stance', {})]],
  // deflect: rear hand winds across the chest, then a backhand swat out to the side
  deflect: [[0, V('guard', {})], [.3, V('stance', { chest: [0, .55, 0], uaR: [-1.3, 0, .55], faR: [-1.45, 0, 0], handR: [.3, 0, 0] })],
    [.55, V('stance', { hips: [0, -.2, 0], chest: [0, -.55, 0], uaR: [-1.25, 0, -1.25], faR: [-.2, 0, 0], handR: [-.5, 0, 0] })],
    [.75, V('stance', { chest: [0, -.4, 0], uaR: [-1.1, 0, -1.1], faR: [-.4, 0, 0] })], [1, V('guard', {})]]
});
// v1.52.6 the second kick of the string, for bodies without the motion captures (Vasta until his model is in): it had no pose, so he
// just stood there while the hit landed. The roundhouse, off the other leg.
ANIMS.roundhouse2 = ANIMS.roundhouse.map(([t, p], i, all) => {
  if (!i || i === all.length - 1) return [t, p]; const o = {};
  for (const k in p) { const v = p[k], to = /L$/.test(k) ? k.slice(0, -1) + 'R' : /R$/.test(k) ? k.slice(0, -1) + 'L' : k; o[to] = Array.isArray(v) ? [v[0], -v[1], -v[2]] : k === 'hx' ? -v : v; }
  return [t, o];
});
