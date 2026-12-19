// v1.30 falls and fly-throughs (Amber, Dec 19). When the floor goes, both fighters FALL - arms windmilling, legs kicking - hit
// the ground below, and get back up. When someone is smashed through to the next area, the camera rides beside them while they are
// carried through the air (whoosh, whoosh), they crash and skid, and the other fighter leaps in after them.
// The game rules are held for the whole sequence; at the end both fighters are put down at a fair distance, standing.
import * as THREE from 'three';
import { POSES, lerpPose } from './poses.js';
import { CineSound } from './cineSound.js';

export const RINGS = {   // raised tournament rings: the stone's real edge, how far down the floor is, how far out a body can land
  badgeTrials: { shape: 'square', r: 10.45, drop: 1.7, far: 17 },
  finalArena: { shape: 'circle', r: 10.6, drop: 1.3, far: 11.75 }
};
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = u => u * u * (3 - 2 * u);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// the animation a fighter plays instead of their game state (null = play the game state)
export const cineOf = f => f.cine || (f.ro ? f.ro.phase === 'fall' ? 'panic' : f.ro.phase === 'floor' && (f.dead || f.ro.t < 26) ? 'crash' : null : null);

// the crash (Amber: "the collapse felt awkward"): it used to snap into a curled-up ball. Now the back hits first and the arms and legs are
// flung up, one loose bounce, then they drop and the body comes to rest sprawled on its back, one knee up, head rolled aside
const LIE = .37;   // how far the body centre comes down from standing to lying, as a fraction of height
const leadOf = f => f.lead !== undefined && f.cine ? f.lead : f.ro ? smooth(clamp(1 - (f.y + f.ro.drop) / 1.5, 0, 1)) : 0;
const CRASH = [
  [0, { spine: [-.2, 0, 0], chest: [-.16, 0, 0], neck: [.1, 0, 0], head: [.35, 0, 0], uaL: [-1.7, 0, .75], faL: [-.5, 0, 0], uaR: [-1.45, 0, -.9], faR: [-.7, 0, 0], thL: [-1.15, 0, .25], shL: [.75, 0, 0], thR: [-.85, 0, -.28], shR: [1.1, 0, 0] }],
  [.17, { spine: [.12, .06, 0], chest: [.1, .05, 0], neck: [-.1, 0, 0], head: [-.3, .15, 0], uaL: [-1.1, 0, 1.15], faL: [-.75, 0, 0], uaR: [-.8, 0, -1.2], faR: [-.9, 0, 0], thL: [-.6, 0, .32], shL: [.85, 0, 0], thR: [-.95, 0, -.3], shR: [1.25, 0, 0] }],
  [.36, { spine: [-.1, .04, 0], chest: [-.08, .04, 0], neck: [0, .1, 0], head: [.1, .35, 0], uaL: [-.45, 0, 1.4], faL: [-.35, 0, 0], uaR: [-.5, 0, -1.15], faR: [-1, 0, 0], thL: [-.2, 0, .34], shL: [.3, 0, 0], thR: [-.8, 0, -.28], shR: [1.35, 0, 0] }],
  [.62, { spine: [0, .03, 0], chest: [0, .03, 0], neck: [0, .2, 0], head: [.05, .55, .05], uaL: [.12, 0, 1.3], faL: [-.3, 0, 0], uaR: [.05, 0, -.85], faR: [-1.05, 0, 0], thL: [-.04, .1, .3], shL: [.12, 0, 0], thR: [-.68, 0, -.2], shR: [1.3, 0, 0] }]
];
const JN = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'handL', 'uaR', 'faR', 'handR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
function crashPose(f, out) {
  const t = f.ro && !f.cine ? f.ro.t / 60 : f.crashT || 0, p = lerpPose(POSES.fall, POSES.fall, 0, out);
  let i = 0; while (i < CRASH.length - 2 && t > CRASH[i + 1][0]) i++;
  const [t0, a] = CRASH[i], [t1, b] = CRASH[i + 1], u = smooth(clamp((t - t0) / (t1 - t0), 0, 1));
  for (const j of JN) { const x = a[j] || [0, 0, 0], y = b[j] || [0, 0, 0]; p[j] = [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u]; }
  p.hy = 0; const hop = t < .34 ? Math.sin(t / .34 * Math.PI) * .26 : t < .5 ? Math.sin((t - .34) / .16 * Math.PI) * .05 : 0;
  return { p, alpha: t < .05 ? .75 : .55, rootRx: -1.4 - .12 * smooth(clamp(t / .4, 0, 1)) + (t < .34 ? Math.sin(t / .34 * Math.PI) * .2 : 0), rootRz: 0, pivot: true, lift: LIE * f.H - hop };
}

// hand-keyed on the rig: { p, alpha, rootRx, rootRz, pivot } like poseFor's own result
export function cinePose(kind, f, time, out) {
  if (kind === 'crash') return crashPose(f, out);
  if (kind === 'held') return { p: keyed(HELD[f.grabKind || 'collar'], f.grabT || 0, out, .34), alpha: .75, rootRx: f.pitch || 0, rootRz: f.roll || 0, pivot: true };
  if (kind === 'grab') {
    const t = f.grabT || 0, p = keyed(THROWER[f.grabKind || 'collar'], t, out);
    if (f.grabKind !== 'bear' && t > GT.swing && t < GT.go) { const st = Math.sin(f.yaw * 2); p.thL[0] -= Math.max(0, st) * .5; p.shL[0] += Math.max(0, st) * .5; p.thR[0] -= Math.max(0, -st) * .5; p.shR[0] += Math.max(0, -st) * .5; }   // quick steps round
    return { p, alpha: t > GT.end ? 1 : .75, rootRx: f.pitch || 0, rootRz: 0, pivot: false };
  }
  const n = f.side ? 1 : 0, sp = n ? 12.5 : 14, w = time * sp + n * 1.9, S = Math.sin, p = lerpPose(POSES.fall, POSES.fall, 0, out);
  if (kind === 'panic') {
    // big alternating arm circles over the head, bicycle legs, the head whipping round; one falls upright, the other half on their back
    const lift = k => -2.25 + S(w + k) * .95, wide = k => .95 + S(w + k + 1.2) * .55;
    p.uaL = [lift(0), 0, wide(0)]; p.uaR = [lift(Math.PI), 0, -wide(Math.PI)]; p.faL = [-.35 - .35 * S(w + .8), 0, 0]; p.faR = [-.35 + .35 * S(w + .8), 0, 0];
    const l = w * .82; p.thL = [-.75 + S(l) * .75, 0, .42]; p.thR = [-.75 - S(l) * .75, 0, -.42]; p.shL = [1 + S(l - 1.1) * .7, 0, 0]; p.shR = [1 - S(l - 1.1) * .7, 0, 0];
    p.spine = [-.12 + S(w * .5) * .16, S(w * .5 + 1) * .25, 0]; p.chest = [-.14, S(w * .5) * .2, 0]; p.neck = [.12, 0, 0]; p.head = [.28, S(w * .7) * .45, 0]; p.hy = 0;
    const rx = (n ? -.7 : -.2) + S(time * 3.1 + n) * .3, rz = S(time * 2.6 + n * 2) * .42, g = leadOf(f);   // tipping onto the back just before the ground
    return { p, alpha: .62, rootRx: rx + (-1.4 - rx) * g, rootRz: rz * (1 - g), pivot: true, lift: LIE * f.H * g };
  }
  // 'blown' (Amber's pose diagram, Dec 19, then "lean into a cinematic anime throw"): the airborne straddle is the signature shot. The legs
  // SNAP open past the V and settle into it, the chest arches, the head whips back and comes up again, the arms beat at the air beside
  // the legs and the body rolls slowly. f.air is the throw's own clock, so all of it slows down with the slow motion
  const n2 = f.air || 0, q = n2 * 25, A = -.74, W = .92, open = n2 < .16 ? 1.2 * smooth(n2 / .16) : 1 + .2 * Math.exp(-(n2 - .16) * 9) * Math.cos((n2 - .16) * 22), flail = smooth(clamp((n2 - .06) / .14, 0, 1)), arch = smooth(clamp(n2 / .12, 0, 1)), whip = Math.exp(-((n2 - .16) ** 2) / .008);
  p.hips = [0, 0, 0]; p.spine = [-.2 * arch + S(q * .5) * .08, S(q * .55) * .2 * flail, S(q * .5 + 1) * .08 * flail]; p.chest = [-.17 * arch, S(q * .55 + .5) * .14 * flail, 0]; p.neck = [.1, 0, 0]; p.head = [.2 - .75 * whip + S(q * .8 + 2) * .1 * flail, S(q * .6) * .22 * flail, S(q * .7) * .1 * flail]; p.hy = 0;
  p.uaL = [A * open - .1 * flail + S(q) * .7 * flail, 0, (W + .1) * open + S(q + 1.4) * .3 * flail]; p.uaR = [A * open - .1 * flail - S(q + .5) * .7 * flail, 0, -(W + .1) * open + S(q + 2.1) * .3 * flail];
  p.faL = [-.05 - Math.max(0, S(q + 1.2)) * .6 * flail, 0, 0]; p.faR = [-.05 - Math.max(0, -S(q + 1.7)) * .6 * flail, 0, 0]; p.handL = [-.2 + S(q * 1.3) * .3, 0, 0]; p.handR = [-.2 - S(q * 1.3) * .3, 0, 0];
  p.thL = [A * open + S(q * .8 + .6) * .26 * flail, 0, .2 + (W - .12) * open + S(q * .8) * .08 * flail]; p.thR = [A * open - S(q * .8 + .6) * .26 * flail, 0, -.2 - (W - .12) * open + S(q * .8 + 1) * .08 * flail];
  p.shL = [.04 + .9 * (1 - Math.min(1, open)) + Math.max(0, S(q * .8 + 1.8)) * .25 * flail, 0, 0]; p.shR = [.04 + .9 * (1 - Math.min(1, open)) + Math.max(0, -S(q * .8 + 1.8)) * .25 * flail, 0, 0]; p.ftL = p.ftR = [.4, 0, 0];
  const g = leadOf(f); return { p, alpha: g > 0 ? .55 : .9, rootRx: (f.pitch || 0) * (1 - g) - 1.4 * g, rootRz: (f.roll || 0) * (1 - g), pivot: true, lift: LIE * f.H * g };
}

// ---------------------------------------------------------------------------------------------- the throw itself
// Three ways of getting hold of someone, picked from the fighter's own moves: 'legs' (Rai's MMA double-leg), 'bear' (lift-and-slam grabs:
// Goro's Bear Hug, Mammon's Chimera Crush) and 'collar' (everyone's standard throw). All end in the same two-handed heave.
export function throwKind(f) {
  const st = f.transformT && f.tf && 'throwStyle' in f.tf ? f.tf.throwStyle : f.kit && f.kit.throwStyle; if (st === 'takedown') return { kind: 'legs', label: 'DOUBLE-LEG THROW' };
  const own = Object.values(f.moves || {}).filter(m => m && m.grab && m.label && m.grab.style);
  const bear = own.find(m => m.grab.style === 'slams'), any = bear || own[0]; return { kind: bear ? 'bear' : 'collar', label: any ? any.label.toUpperCase() : 'THROW' };
}
// (Amber: "it looks like someone giving Peter Pan a boost") so now it is a fight: a lunge, a snatch that jolts both of them, the victim is
// ripped off their feet and hits the floor, then a full turn at the end of the thrower's arms, faster and faster, and let go.
// The heavy grabs crush, hoist overhead and hurl overhand instead
const GT = { hit: .13, jolt: .2, crack: .84, yank: 1.0, swing: 1.08, go: 1.6, end: 1.7 };   // seconds. jolt to crack is the struggle
const BOTH = (u, f, l = 0) => ({ uaL: u, faL: [f, 0, l], uaR: [u[0], u[1], -u[2]], faR: [f, 0, -l] });
const LUNGE = { hy: -.16, spine: [.45, -.2, 0], chest: [.15, -.15, 0], head: [-.4, .2, 0], ...BOTH([-1.35, 0, .12], -.1), thL: [-1.05, 0, .1], shL: [.8, 0, 0], thR: [.65, 0, -.1], shR: [.35, 0, 0] };
const COIL = { hy: -.3, spine: [.2, -.75, 0], chest: [.1, -.45, 0], head: [-.1, .8, 0], ...BOTH([-1.3, 0, .06], -.35), thL: [-1.25, 0, .3], shL: [1.5, 0, 0], thR: [-.55, 0, -.4], shR: [1.45, 0, 0] };   // feet planted, knees bent, the whole torso wound up
const HURL = { hy: .02, spine: [.28, .5, 0], chest: [.12, .35, 0], head: [-.35, -.6, 0], ...BOTH([-1.95, 0, .05], 0), thL: [-.75, 0, .14], shL: [.2, 0, 0], thR: [.75, 0, -.12], shR: [.05, 0, 0], ftR: [.6, 0, 0] };   // everything straightens at once, up onto the back toes
const FOLLOW = { hy: 0, spine: [.05, 0, 0], chest: [.05, 0, 0], head: [0, 0, 0], ...BOTH([-1.46, 0, .3], -.06), thL: [-.5, 0, .1], shL: [.3, 0, 0], thR: [.4, 0, -.1], shR: [.2, 0, 0] };   // seen from inside: both hands still reaching after them
const SWING = { hy: -.14, spine: [-.05, 0, 0], chest: [-.05, 0, 0], head: [.1, 0, 0], ...BOTH([-1.42, 0, .06], -.04), thL: [-.75, 0, .32], shL: [.95, 0, 0], thR: [-.45, 0, -.32], shR: [.85, 0, 0] };
const THROWER = {
  collar: [[0, LUNGE], [GT.hit, LUNGE], [GT.jolt, { ...LUNGE, hy: -.12, spine: [.2, 0, 0], ...BOTH([-1.35, 0, .1], -.5) }], [.72, { ...LUNGE, hy: -.1, spine: [-.3, 0, 0], chest: [-.15, 0, 0], head: [-.45, 0, 0], ...BOTH([-1.1, 0, .14], -1.1), thL: [-.7, 0, .15], shL: [.8, 0, 0], thR: [.3, 0, -.15], shR: [.4, 0, 0] }],
    [GT.crack, { ...LUNGE, hy: -.14, spine: [.5, 0, 0], chest: [.25, 0, 0], head: [.45, 0, 0], ...BOTH([-1, 0, .14], -1.25), thL: [-.8, 0, .15], shL: [.9, 0, 0], thR: [.4, 0, -.15], shR: [.4, 0, 0] }],
    [GT.yank, { hy: -.2, spine: [.3, .5, 0], chest: [.1, .4, 0], head: [-.1, -.5, 0], ...BOTH([-.75, 0, .12], -1.15), thL: [-.5, 0, .25], shL: [1, 0, 0], thR: [-.5, 0, -.3], shR: [.7, 0, 0] }], [GT.swing + .08, SWING], [GT.go - .2, SWING], [GT.go - .02, COIL], [GT.end - .04, HURL], [GT.end, HURL]],
  legs: [[0, { ...LUNGE, hy: -.3, spine: [.75, 0, 0] }], [GT.hit, { ...LUNGE, hy: -.36, spine: [.75, 0, 0], chest: [.2, 0, 0], head: [-.7, 0, 0], ...BOTH([-1, 0, .3], -.3), thL: [-1.4, 0, .15], shL: [1.4, 0, 0], thR: [.35, 0, -.1], shR: [.9, 0, 0] }],
    [GT.jolt, { ...LUNGE, hy: -.34, spine: [.65, 0, 0], chest: [.2, 0, 0], head: [-.6, .2, 0], ...BOTH([-.85, 0, .2], -.8, -.3), thL: [-1.4, 0, .15], shL: [1.4, 0, 0], thR: [.1, 0, -.1], shR: [1, 0, 0] }], [GT.crack, { ...LUNGE, hy: -.3, spine: [.6, 0, 0], chest: [.2, 0, 0], head: [-.6, -.2, 0], ...BOTH([-.85, 0, .2], -.95, -.3), thL: [-1.3, 0, .15], shL: [1.3, 0, 0], thR: [.2, 0, -.1], shR: [.9, 0, 0] }],
    [GT.yank, { hy: -.2, spine: [.15, 0, 0], chest: [.05, 0, 0], head: [.1, 0, 0], ...BOTH([-.95, 0, .14], -.75), thL: [-.8, 0, .25], shL: [1.1, 0, 0], thR: [-.2, 0, -.25], shR: [.8, 0, 0] }], [GT.swing + .08, SWING], [GT.go - .2, SWING], [GT.go - .02, COIL], [GT.end - .04, HURL], [GT.end, HURL]],
  bear: [[0, { ...LUNGE, ...BOTH([-1.3, 0, .75], -.15) }], [GT.hit, { ...LUNGE, ...BOTH([-1.3, 0, .6], -.2) }], [GT.jolt, { hy: -.12, spine: [.2, 0, 0], chest: [.1, 0, 0], head: [-.1, .2, 0], ...BOTH([-1.15, 0, .2], -.95, -.6), thL: [-.6, 0, .28], shL: [.8, 0, 0], thR: [-.2, 0, -.28], shR: [.6, 0, 0] }],
    [GT.crack, { hy: -.14, spine: [-.22, 0, 0], chest: [-.12, 0, 0], head: [.2, .2, 0], ...BOTH([-1.2, 0, .16], -1.1, -.7), thL: [-.5, 0, .3], shL: [.8, 0, 0], thR: [-.3, 0, -.3], shR: [.7, 0, 0] }],
    [1.14, { hy: 0, spine: [-.2, 0, 0], chest: [-.15, 0, 0], head: [-.1, 0, 0], ...BOTH([-3, 0, .18], -.12), thL: [-.3, 0, .2], shL: [.3, 0, 0], thR: [.15, 0, -.2], shR: [.3, 0, 0] }],
    [1.38, { hy: -.08, spine: [-.4, 0, 0], chest: [-.25, 0, 0], head: [.1, 0, 0], ...BOTH([-3.25, 0, .18], -.55), thL: [-.85, 0, .15], shL: [.5, 0, 0], thR: [.1, 0, -.2], shR: [.6, 0, 0] }], [GT.go, { ...HURL, ...BOTH([-2, 0, .12], -.05) }], [GT.end, { ...HURL, spine: [.6, 0, 0], ...BOTH([-1.2, 0, .1], -.05) }]]
};
const LIMP = { hy: 0, spine: [-.12, 0, 0], chest: [-.1, 0, 0], head: [.35, 0, 0], ...BOTH([-.55, 0, .6], -.5), thL: [-.25, 0, .22], shL: [.45, 0, 0], thR: [.15, 0, -.25], shR: [.6, 0, 0] };
const FIGHT = { hy: -.08, spine: [.1, 0, 0], chest: [.05, 0, 0], head: [-.1, 0, 0], ...BOTH([-1.2, 0, .3], -.9), thL: [-.75, 0, .28], shL: [.6, 0, 0], thR: [.05, 0, -.3], shR: [.55, 0, 0] };
const STUN = { hy: 0, spine: [-.35, 0, 0], chest: [-.25, 0, 0], head: [-.65, .2, 0], ...BOTH([-.35, 0, .8], -.4), thL: [-.3, 0, .2], shL: [.5, 0, 0], thR: [.1, 0, -.2], shR: [.6, 0, 0] };
const HELD = {
  collar: [[0, LIMP], [GT.hit, LIMP], [GT.jolt, { hy: 0, spine: [-.3, 0, 0], chest: [-.2, 0, 0], head: [-.5, .2, 0], ...BOTH([-.9, 0, .7], -.6), thL: [-.4, 0, .15], shL: [.5, 0, 0], thR: [.2, 0, -.15], shR: [.4, 0, 0] }], [.32, FIGHT], [GT.crack - .03, FIGHT], [GT.crack + .05, STUN],
    [GT.yank, { hy: 0, spine: [.45, 0, 0], chest: [.3, 0, 0], head: [.5, .2, 0], ...BOTH([-1.3, 0, .5], -.6), thL: [-.9, 0, .2], shL: [1.4, 0, 0], thR: [-.3, 0, -.2], shR: [1.2, 0, 0] }],
    [GT.swing + .12, { hy: 0, spine: [-.1, 0, 0], chest: [-.1, 0, 0], head: [-.35, .2, 0], ...BOTH([.15, 0, .75], -.35), thL: [.15, 0, .2], shL: [.35, 0, 0], thR: [-.1, 0, -.28], shR: [.5, 0, 0] }], [GT.end, { hy: 0, spine: [-.1, 0, 0], chest: [-.05, 0, 0], head: [-.3, 0, 0], ...BOTH([-.2, 0, .9], -.15), thL: [-.1, 0, .6], shL: [.2, 0, 0], thR: [-.1, 0, -.6], shR: [.2, 0, 0] }]],
  legs: [[0, LIMP], [GT.hit, LIMP], [GT.jolt, { hy: 0, spine: [.5, 0, 0], chest: [.3, 0, 0], head: [.3, 0, 0], ...BOTH([-1.2, 0, .5], -.4), thL: [-.5, 0, .15], shL: [.3, 0, 0], thR: [-.4, 0, -.15], shR: [.3, 0, 0] }], [.32, { ...FIGHT, spine: [.5, 0, 0], chest: [.25, 0, 0], head: [.2, 0, 0], ...BOTH([-1.5, 0, .35], -.7) }], [GT.crack, { ...FIGHT, spine: [.45, 0, 0], chest: [.2, 0, 0], ...BOTH([-1.5, 0, .35], -.7) }],
    [GT.yank, { hy: 0, spine: [.1, 0, 0], chest: [.05, 0, 0], head: [.4, .2, 0], ...BOTH([-1.1, 0, 1.2], -.5), thL: [-.5, 0, .12], shL: [.15, 0, 0], thR: [-.5, 0, -.12], shR: [.15, 0, 0] }],
    [GT.swing + .12, { hy: 0, spine: [-.12, .1, 0], chest: [-.1, .1, 0], head: [-.35, .3, 0], ...BOTH([-2.5, 0, .5], -.4), thL: [-.05, 0, .07], shL: [.05, 0, 0], thR: [-.05, 0, -.07], shR: [.05, 0, 0] }], [GT.end, { hy: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [-.2, 0, 0], ...BOTH([-1.8, 0, .8], -.3), thL: [-.3, 0, .4], shL: [.1, 0, 0], thR: [-.3, 0, -.4], shR: [.1, 0, 0] }]],
  bear: [[0, LIMP], [GT.hit, LIMP], [GT.jolt, { ...LIMP, spine: [.3, 0, 0], head: [.1, 0, 0] }], [.34, { ...FIGHT, hy: 0, ...BOTH([-1.9, 0, .45], -.8), thL: [-.4, 0, .25], thR: [-.1, 0, -.25] }], [GT.crack - .05, { ...FIGHT, hy: 0, ...BOTH([-1.9, 0, .45], -.8), thL: [-.4, 0, .25], thR: [-.1, 0, -.25] }], [GT.crack + .05, { hy: 0, spine: [-.4, 0, 0], chest: [-.3, 0, 0], head: [-.6, .2, 0], ...BOTH([-.4, 0, 1.3], -.5), thL: [.1, 0, .2], shL: [.9, 0, 0], thR: [.2, 0, -.2], shR: [.6, 0, 0] }],
    [1.14, { hy: 0, spine: [-.3, 0, 0], chest: [-.2, 0, 0], head: [-.4, .3, 0], ...BOTH([-1.8, 0, 1], -.5), thL: [.3, 0, .2], shL: [.9, 0, 0], thR: [.1, 0, -.3], shR: [.5, 0, 0] }], [GT.end, { hy: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [-.2, 0, 0], ...BOTH([-1.1, 0, .9], -.2), thL: [-.6, 0, .6], shL: [.2, 0, 0], thR: [-.6, 0, -.6], shR: [.2, 0, 0] }]]
};
const struggle = t => smooth(clamp((t - GT.jolt) / .1, 0, 1)) * (1 - smooth(clamp((t - GT.crack + .08) / .08, 0, 1)));   // 0..1: how hard they are fighting right now
function keyed(K, t, out, shake = 0) {
  const p = lerpPose(POSES.fall, POSES.fall, 0, out); let i = 0;
  if (!shake && t > GT.end) { const d = smooth(clamp((t - GT.end - .2) / .34, 0, 1)); for (const j of JN) p[j] = (FOLLOW[j] || [0, 0, 0]).slice(); p.uaL[0] += d * 1.1; p.uaR[0] += d * 1.1; p.uaL[2] += d * .3; p.uaR[2] -= d * .3; p.hy = p.hx = p.hz = 0; return p; }
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], q = clamp((t - t0) / (t1 - t0), 0, 1), u = 1 - (1 - q) ** 2;   // every move snaps to its pose
  for (const j of JN) { const x = a[j] || [0, 0, 0], y = b[j] || [0, 0, 0]; p[j] = [0, 1, 2].map(k => x[k] + (y[k] - x[k]) * u); }
  if (shake) for (const [j, k] of [['shL', 0], ['shR', 2.4], ['faL', 4], ['faR', 5.6], ['head', 1], ['thL', 1], ['thR', 4.1], ['uaL', 2], ['uaR', 5]]) p[j][0] += Math.sin(t * 24 + k) * shake * (t > GT.yank ? 1 : .3);
  p.hy = a.hy + (b.hy - a.hy) * u; p.hx = p.hz = 0;
  const w = struggle(t), q1 = t * 21, S = Math.sin;
  if (w > 0 && shake) {   // the one being held: twisting, shoving, hammering with one arm then the other, kicking for their footing
    p.spine[1] += S(q1 * .62) * .55 * w; p.chest[1] += S(q1 * .62 + .4) * .4 * w; p.head[1] += S(q1 * .9) * .5 * w; p.head[0] += S(q1 * .7) * .25 * w;
    p.uaL[0] -= Math.max(0, S(q1)) * 1 * w; p.faL[0] -= Math.max(0, -S(q1)) * .9 * w; p.uaR[0] -= Math.max(0, -S(q1)) * 1 * w; p.faR[0] -= Math.max(0, S(q1)) * .9 * w;
    p.thL[0] += S(q1 * .8) * .5 * w; p.thR[0] -= S(q1 * .8) * .5 * w; p.shL[0] += Math.max(0, S(q1 * .8 + 1)) * .6 * w; p.shR[0] += Math.max(0, -S(q1 * .8 + 1)) * .6 * w;
  } else if (w > 0) {   // the one holding: wrenching them about, feet stamping for grip
    p.spine[1] -= S(q1 * .62 + .5) * .4 * w; p.chest[1] -= S(q1 * .62 + .7) * .3 * w; p.uaL[0] += S(q1 * .62) * .3 * w; p.uaR[0] -= S(q1 * .62) * .3 * w; p.faL[0] -= Math.abs(S(q1 * .62)) * .4 * w; p.faR[0] -= Math.abs(S(q1 * .62)) * .4 * w;
    p.thL[0] += S(q1 * .5) * .25 * w; p.thR[0] -= S(q1 * .5) * .25 * w; p.head[1] += S(q1 * .5) * .2 * w;
  }
  return p;
}

// wind: long thin streaks streaming past the body
function makeWind(scene) {
  const N = 80, g = new THREE.BoxGeometry(.012, .012, 1), m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.InstancedMesh(g, m, N); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const s = Array.from({ length: N }, (_, i) => ({ a: i * 2.399, r: .8 + (i * 7 % 23) / 23 * 1.9, o: (i * 5 % 17) / 17, l: 1.1 + (i * 3 % 7) * .5, v: 1.5 + (i % 5) * .25 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), U = new THREE.Vector3(), V = new THREE.Vector3();
  return {
    // dir: the way the body moves; the streaks run the other way through a tube 14 m long around it
    at(c, dir, t, k, eye) {   // eye: streaks that would cross right in front of the lens are left out
      mesh.visible = k > .02; if (!mesh.visible) return; m.opacity = .5 * k; Q.setFromUnitVectors(Z, dir);
      U.set(dir.z, 0, -dir.x); if (U.lengthSq() < .01) U.set(1, 0, 0); U.normalize(); V.crossVectors(dir, U);
      s.forEach((q, i) => { const z = 7 - ((q.o + t * q.v) % 1) * 14; P.copy(c).addScaledVector(U, Math.cos(q.a) * q.r).addScaledVector(V, Math.sin(q.a) * q.r).addScaledVector(dir, z); const near = eye && P.distanceTo(eye) < 2.4 + q.l * .5; M.compose(P, Q, near ? SC.set(0, 0, 0) : SC.set(1, 1, q.l)); mesh.setMatrixAt(i, M); });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); g.dispose(); m.dispose(); }
  };
}

// ------------------------------------------------------------------------------------------------ the sequence
const FALL = { drop: 1.5, h: 14, lie: .6, up: .55 };
// the throw: grab and release in the old arena, then the thrower's own eyes. 'pov' seconds of flight before the flash, 'air' after it
// After it: 'rise' carries on up, 'hang' is the money shot (slow motion), 'drop' is the violent part, then the skid
const FLY = { pov: .72, smash: .2, rise: .4, hang: .17, drop: .2, skid: .8, lie: .4, up: .55, leap: .62 };
FLY.air = FLY.rise + FLY.hang + FLY.drop; FLY.leapAt = FLY.air + .62;
const tanOf = c => Math.tan(c.camera.fov * Math.PI / 360);
const tempo = S => S.phase === 'arrive' && S.t >= FLY.rise - .03 && S.t < FLY.rise + FLY.hang ? .2 : S.phase === 'pov' && S.t > .1 && S.t < .2 ? .55 : 1;

// kind 'below': from = null. kind 'side': dir = the way they were travelling when they hit the wall, victim = side index
export function startSequence(c, kind, dir, victim) {
  const sim = c.sim, a = sim.f(0), b = sim.f(1), L = Math.hypot(b.x - a.x, b.z - a.z);
  const S = { kind, t: 0, wind: makeWind(c.scene), victim, beats: 0, landed: [false, false], dust: 0, cam: [c.camPos.x, c.camPos.z] };
  sim.projectiles = []; sim.beams = [null, null]; sim.zones = []; sim.traps = []; sim.walls = [];   // what belonged to the old place stays there
  const ko = f => f.dead || f.hp <= 0; S.ko = [ko(a), ko(b)];
  [a, b].forEach((f, s) => { if (!S.ko[s] && f.state !== 'victory') { f.state = 'stand'; f.move = null; f.mf = 0; f.t = 0; } });
  if (kind === 'below') {
    // keep them where they were, pulled in from the rim and never on top of each other
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot(mx, mz), q = d > 4 ? 4 / d : 1, ux = L > .2 ? (b.x - a.x) / L : 1, uz = L > .2 ? (b.z - a.z) / L : 0, g = clamp(L, 2.3, 2.9) / 2;
    S.spot = [[mx * q - ux * g, mz * q - uz * g], [mx * q + ux * g, mz * q + uz * g]];
    S.end = FALL.drop + FALL.lie + FALL.up; S.yaw = [Math.atan2(ux, uz), Math.atan2(-ux, -uz)];
  }
  c.fall = S; c.dropY = 0; c.hud.speed.classList.add('on'); clearTimeout(c.speedT);
  updateSequence(c, 0);
}

// ------------------------------------------------------------------------------------------------ thrown into the next area
// smash(): called when the body goes through the wall (debris, the flash, the arena swap). afterSwap() carries on in the new arena
export function startThrow(c, dir, victim, smash) {
  const sim = c.sim, v = sim.f(victim), o = sim.f(1 - victim), D = new THREE.Vector3(dir.x, 0, dir.z).normalize(), k = throwKind(o);
  const S = { kind: 'side', phase: 'grab', t: 0, freeze: 0, air: 0, fov: 38, rollK: 0, shock: 0, snd: c.cineSnd || (c.cineSnd = new CineSound(c.audio)), wind: makeWind(c.scene), victim, beats: 0, landed: [false, false], dust: 0, dir: D, smash, style: k };
  sim.projectiles = []; sim.beams = [null, null]; sim.zones = []; sim.traps = []; sim.walls = [];
  S.ko = [0, 1].map(s => { const f = sim.f(s); return f.dead || f.hp <= 0; });
  [v, o].forEach(f => { f.state = 'stand'; f.move = null; f.mf = 0; f.t = 0; });
  S.R = new THREE.Vector3(-D.z, 0, D.x);   // the thrower's right hand side
  S.lr = victim === 0 ? 1 : -1;            // Player 1 is thrown up and to the right, Player 2 up and to the left
  const r = Math.min(6.6, Math.hypot(v.x, v.z)); S.hold = new THREE.Vector3(D.x * r, 0, D.z * r); S.from = { v: [v.x, v.y, v.z], o: [o.x, o.z] };
  S.side = S.R.clone(); if (S.side.x * (c.camPos.x - v.x) + S.side.z * (c.camPos.z - v.z) < 0) S.side.negate();   // the grab is filmed from the side the camera was on
  S.spot = []; S.spot[victim] = [D.x * 2.6, D.z * 2.6]; S.spot[1 - victim] = [-D.x * .9, -D.z * .9];
  S.yaw = []; S.yaw[victim] = Math.atan2(-D.x, -D.z); S.yaw[1 - victim] = Math.atan2(D.x, D.z);
  o.grabKind = k.kind; c.fall = S; c.dropY = 0; c.root.classList.add('cw3d-thrown'); c.hud.say(k.label + '!', false, 50);   // the bars step aside: nothing covers the face
  updateSequence(c, 0);
}
// where the body is on the thrower's screen: always on the same 45 degree line, shrinking as it goes. u = seconds since release / POV
function povPoint(c, S, u, out) {
  const v = c.sim.f(S.victim), T = tanOf(c), as = c.camera.aspect, e = 1 - Math.pow(1 - clamp(u / 1.45, 0, 1), 2.1), reach = Math.min(1, as * .72);
  const along = (-.28 + .74 * e) * reach, ox = S.lr * (along + .38 * reach * .9), oy = along + .08, near = Math.max(1.28, 1.2 / as) * v.H / 1.7 / T, d = near + (5 * u - u * u) * Math.max(1, near / 3);
  const th = .02 + .08 * smooth(clamp(u / 1.45, 0, 1)), F = _a.copy(S.dir).multiplyScalar(Math.cos(th)); F.y = Math.sin(th);
  const U = _b.copy(S.dir).multiplyScalar(-Math.sin(th)); U.y = Math.cos(th); S.F = (S.F || new THREE.Vector3()).copy(F);
  const cr = Math.cos(S.rollK), sr = Math.sin(S.rollK), sx = ox * cr - oy * sr, sy = ox * sr + oy * cr;   // the camera is tilted: undo it, so the path stays at 45 degrees on the screen
  return out.copy(S.eye).addScaledVector(F, d).addScaledVector(S.R, sx * T * d).addScaledVector(U, sy * T * d);
}
// centre the body on a point, face and chest square to the camera
function flyTo(f, P, eye) { put(f, P.x, P.y - f.H * .52, P.z, Math.atan2(eye.x - P.x, eye.z - P.z), 'blown'); f.pitch = Math.atan2(P.y - eye.y, Math.hypot(P.x - eye.x, P.z - eye.z)); }
const _P = new THREE.Vector3(), _Q = new THREE.Vector3(), _V = new THREE.Vector3(), _W = new THREE.Vector3();
// the head of the fighter we are looking out of is folded away, so their own hair and face never block the view
function headOff(c, side, off) { const f = c.sim.f(side), m = c.models[side][c.sim.sides[side].active], G = m && m.userData.glb, h = G && G.B && G.B.head; if (h) h.scale.setScalar(off ? .001 : 1); }
const jolt = (c, side, x, y, z) => { const m = c.models[side][c.sim.sides[side].active], s = m && m.userData.sec; if (s && s.active && s.kick) s.kick(_c.set(x, y, z)); };   // hair, coat and headband feel it
// weapons rattle about while their owner is thrown; put back exactly at the end
function rattle(c, S, side, k) {
  const m = c.models[side][c.sim.sides[side].active], W = m && m.userData.rig && m.userData.rig.weapons; if (!W) return; const M = S.rat || (S.rat = new Map());
  W.forEach((w, i) => { if (!M.has(w)) M.set(w, [w.rotation.x, w.rotation.z]); const b = M.get(w); w.rotation.x = b[0] + Math.sin(S.air * 26 + i * 2) * .3 * k; w.rotation.z = b[1] + Math.sin(S.air * 21 + i) * .38 * k; });
}
const unrattle = S => { if (S.rat) for (const [w, b] of S.rat) { w.rotation.x = b[0]; w.rotation.z = b[1]; } S.rat = null; };
const LEAF = ['#6f8f3a', '#b5532a', '#c98a2b', '#8a3a22', '#4f6f2e'], STONE = ['#6a5a4a', '#8a7a6a', '#4a3a30', '#b0a090'];
function litter(c, p, dir, n, speed, spread, leaves = .6) {   // leaves and broken pieces carried along by the blast
  for (let i = 0; i < n; i++) { const leaf = Math.random() < leaves, r = () => (Math.random() - .5) * 2;
    c.fx.norm.spawn(_a.set(p.x + r() * spread, Math.max(.05, p.y + r() * spread), p.z + r() * spread), _b.copy(dir).multiplyScalar(speed * (.4 + Math.random() * .8)).add(_c.set(r() * 3.5, r() * 2.5 + (leaf ? 1 : 2.5), r() * 3.5)),
      c.fx.color((leaf ? LEAF : STONE)[(Math.random() * 4) | 0]), leaf ? .04 + Math.random() * .05 : .05 + Math.random() * .09, 1 + Math.random() * .9, leaf ? 3 : 14, leaf ? .8 : .2, 0); }
}
// above the painted sky there is a plain dome; give it the painting's own top colour so a steep, wide shot has no black in it
function skyCap(c) {
  const g = c.stage && c.stage.group, sky = g && g.getObjectByName('sky'), dome = g && g.getObjectByName('dome'), im = sky && sky.material.map && sky.material.map.image; if (!im || !dome || !im.width || dome.userData.cap) return; dome.userData.cap = true;
  try { const k = document.createElement('canvas'); k.width = k.height = 1; const x = k.getContext('2d'); x.drawImage(im, 0, 0, im.width, Math.max(1, im.height * .03), 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; dome.material.color.setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace).multiply(sky.material.color); } catch (e) {}
}
function shockwave(c, S, v, k) {   // the ring that bends the picture (fight3d.js warp pass), a burst of their opponent's energy, and the litter
  const P = new THREE.Vector3(v.x, v.y + v.H * .5, v.z), au = c.sim.f(1 - S.victim).aura || '#bcd8ff'; S.shock = .001; S.shockK = k; S.shockP = P.clone(); S.shockC = au;
  c.fx.ring(P.clone().addScaledVector(S.dir, 1.2), au, 8 * k, .42, S.dir.clone()); c.fx.light(P, au, 18 * k, .25);   // behind the body: it frames them, it doesn't hide them
  litter(c, P, S.dir, Math.round(70 * k), 9, 1.5); c.camShake = Math.max(c.camShake, .16 * k); jolt(c, S.victim, S.dir.x * -6, 1, S.dir.z * -6); S.snd.hit('shock', .8 * k);
}
function whoosh(c, S, v, P, per) { const beat = 1 + Math.floor(S.t / per); if (beat > S.beats) { S.beats = beat; c.audio.play('whoosh', .95, .8 + beat * .06); } }

function updateThrow(c, S, F, dt = 0) {
  const v = F[S.victim], o = F[1 - S.victim], D = S.dir, t = S.t, yo = S.yaw[1 - S.victim], yv = S.yaw[S.victim];
  if (S.phase === 'grab') {
    const bear = o.grabKind === 'bear', legs = o.grabKind === 'legs', Ho = o.H, Hv = v.H, gap = (v.radius + o.radius) * .78 + .12, hit = clamp(t / GT.hit, 0, 1), u = hit * hit;
    const hx = S.hold.x, hz = S.hold.z, w = struggle(t), jx = (Math.sin(t * 13) * .2 + Math.sin(t * 29) * .05) * w * (bear ? .4 : 1), push = (legs ? 1.1 : bear ? 0 : .25) * smooth(clamp((t - GT.jolt) / (GT.yank - GT.jolt), 0, 1)),
      ox = hx + D.x * (push - gap) + S.R.x * jx * .35, oz = hz + D.z * (push - gap) + S.R.z * jx * .35, arm = .43 * Ho;
    // the victim's body centre as [seconds, distance in front, height, pitch]; pitch + = face down, head to the thrower, - = on the back
    const K = bear ? [[0, gap, .48 * Hv, 0], [GT.hit, gap, .48 * Hv, 0], [GT.jolt, gap * .72, .5 * Hv, .12], [.34, gap * .72, .48 * Hv + .22, 0], [GT.crack, gap * .68, .48 * Hv + .34, -.3], [1.14, .1, Ho * 1.02 + .3, -1.35], [1.38, -.3, Ho * 1.0 + .3, -1.55], [GT.go, arm + .5, Ho * .95, -.75], [GT.end, arm + 1.5, Ho * 1.02, -.3]]
      : legs ? [[0, gap, .48 * Hv, 0], [GT.hit, gap, .48 * Hv, 0], [GT.jolt, gap * 1.05, .46 * Hv, .2], [GT.crack, gap * 1.05, .46 * Hv, .12], [GT.yank, arm + .36 * Hv, .17 * Hv, -1.5], [GT.swing, arm + .38 * Hv, .24 * Hv, -1.5], [1.26, arm + .4 * Hv, .56 * Ho, -1.5], [GT.go, arm + .42 * Hv, .78 * Ho, -1.62], [GT.end, arm + 1.5, Ho * .98, -1]]
      : [[0, gap, .48 * Hv, 0], [GT.hit, gap, .48 * Hv, 0], [GT.jolt, gap * 1.08, .48 * Hv, -.2], [.4, gap * 1.12, .47 * Hv, -.14], [.62, gap * 1.38, .47 * Hv, -.34], [.74, gap * 1.04, .48 * Hv, 0], [GT.crack, gap * 1.0, .48 * Hv, .05], [.91, gap * 1.15, .47 * Hv, -.4], [GT.yank, arm + .1 * Hv, .34 * Hv, .95], [GT.swing, arm + .24 * Hv, .4 * Ho, 1.15], [1.26, arm + .34 * Hv, .66 * Ho, 1.45], [GT.go, arm + .36 * Hv, .82 * Ho, 1.5], [GT.end, arm + 1.5, Ho * 1.0, .8]];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; let q = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); q = b[0] <= GT.swing ? 1 - (1 - q) ** 2 : q;
    const d = a[1] + (b[1] - a[1]) * q, cy = a[2] + (b[2] - a[2]) * q, pt = a[3] + (b[3] - a[3]) * q;
    // one full turn, winding up speed, ending pointed at the wall; it turns towards the side they will fly to
    const sp = bear ? 0 : clamp((t - GT.swing) / (GT.go - GT.swing), 0, 1), turn = -S.lr * TAU * Math.pow(sp, 1.55), ya = yo + turn, wx = Math.sin(ya), wz = Math.cos(ya);
    put(o, S.from.o[0] + (ox - S.from.o[0]) * u, 0, S.from.o[1] + (oz - S.from.o[1]) * u, ya, 'grab'); o.grabT = v.grabT = t; v.grabKind = o.grabKind; o.pitch = sp > 0 && sp < 1 ? -.28 * Math.min(1, sp * 5) : 0;
    const side = t > GT.go ? S.lr * (t - GT.go) / (GT.end - GT.go) * .5 : jx, tx = ox + wx * d + S.R.x * side, tz = oz + wz * d + S.R.z * side;
    put(v, S.from.v[0] + (tx - S.from.v[0]) * u, S.from.v[1] * (1 - u) + cy - Hv * .48, S.from.v[2] + (tz - S.from.v[2]) * u, ya + Math.PI + Math.sin(t * 13 + .6) * .4 * w, 'held'); v.pitch = pt; v.roll = Math.sin(t * 13 + 1) * .16 * w; o.yaw += Math.sin(t * 13) * .22 * w;
    if (w > .3) { c.camShake = Math.max(c.camShake, .035); if ((S.dust += dt) > .09) { S.dust = 0; c.fx.dust(_a.set(v.x, .05, v.z), .55); } }
    if (bear && t > GT.crack - .2 && t < GT.crack + .05) { v.x += Math.sin(t * 90) * .025; v.z += Math.cos(t * 83) * .025; }   // the crush
    if (sp > 0 && sp < 1) { v.vx = -wz * S.lr * -12; v.vz = wx * S.lr * -12; }
    S.lines = 0; { const r = d + .46 * Hv; c.fx.trail('throwArc', _P.set(ox + wx * (d + .26 * Hv), cy - .05, oz + wz * (d + .26 * Hv)), _Q.set(ox + wx * r, cy, oz + wz * r), '#dfeaff', sp > .12 && sp < 1); }   // the swing leaves one clean arc
    const beat = (n, at, fn) => { if (S.beats < n && t >= at) { S.beats = n; fn(); } };
    beat(1, .01, () => c.audio.play('whoosh', .9, 1.2));
    beat(2, GT.hit, () => { const p = _a.set((o.x + v.x) / 2, Hv * (legs ? .35 : .68), (o.z + v.z) / 2).clone(); c.audio.play('heavy', 1, 1); c.fx.sparkle(p, '#fff2d8', 12, 2); c.fx.ring(p, '#ffffff', 1.3, .18, D.clone()); c.camShake = Math.max(c.camShake, .26); });
    // blows traded in the clinch, then the one that ends the argument (a headbutt; for the heavies, the crush; for Rai, the last drive)
    const knock = (y, k) => { c.audio.play(k > .6 ? 'heavy' : 'light', .5 + k * .5, k > .6 ? .9 : 1.15); const at = _a.set((o.x + v.x) / 2, y, (o.z + v.z) / 2).clone(); c.fx.sparkle(at, '#fff2d8', k > .6 ? 16 : 6, 2); c.fx.ring(at, '#ffffff', .5 + k * 1.2, .16); c.camShake = Math.max(c.camShake, .12 + k * .16); };
    beat(3, .36, () => knock(Hv * .75, .3)); beat(4, .52, () => { knock(Hv * .7, .3); c.audio.play('whoosh', .5, 1.4); }); beat(5, .66, () => knock(Hv * .75, .3));
    beat(6, GT.crack, () => { S.freeze = .06; knock(legs ? Hv * .4 : Math.min(Hv, Ho) * .9, .8); jolt(c, S.victim, D.x * 4, 1, D.z * 4); });
    beat(7, bear ? 1.0 : GT.yank, () => { c.audio.play('land', 1, .9); if (bear) { c.audio.play('whoosh', 1, .7); return; } c.audio.play('heavy', 1, .75); const p = _a.set(v.x, .05, v.z).clone(); c.fx.dust(p, 2.4); c.fx.ring(p, '#e8d8c0', 2.2, .26, UP); if (c.destruction) c.destruction.crack(v.x, v.z, .9); c.camShake = Math.max(c.camShake, .34); });
    beat(8, 1.22, () => c.audio.play('whoosh', 1, .75)); beat(9, 1.42, () => { c.audio.play('whoosh', 1, .95); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); });
    if (sp > .15 && (S.dust += dt) > .05) { S.dust = 0; c.fx.dust(_a.set(o.x + Math.cos(t * 30) * .4, .05, o.z + Math.sin(t * 30) * .4), .7); }
    beat(10, GT.go - .02, () => { S.freeze = .1; c.camShake = Math.max(c.camShake, .2); c.fx.ring(_a.set(o.x, .05, o.z).clone(), '#ffffff', 2.2, .25, UP); c.fx.dust(_b.set(o.x, .05, o.z), 1.8); if (c.destruction) c.destruction.crack(o.x, o.z, 1); S.snd.duck(.25, 2600); });   // the plant: everything holds for a breath
    beat(11, GT.go + .01, () => { S.snd.hit('boom', 1); c.audio.play('heavy', 1, .8); c.camShake = Math.max(c.camShake, .42); c.fx.ring(_a.set(v.x, cy, v.z).clone(), o.aura || '#bcd8ff', 2.4, .2, D.clone()); jolt(c, S.victim, D.x * -5, 0, D.z * -5); jolt(c, 1 - S.victim, D.x * 4, 0, D.z * 4); });
    S.fov = t > GT.go ? 38 + 14 * clamp((t - GT.go) / (GT.end - GT.go), 0, 1) : 38;
    if (t < GT.end) return;
    // let go: from here on we look out of the thrower's eyes
    { const q = c.fx.trails.get('throwArc'); if (q) { q.hist = []; q.mesh.visible = false; } }
    S.phase = 'pov'; S.t = 0; S.air = 0; S.beats = 0; S.eye = new THREE.Vector3(o.x + D.x * .2, o.H * .95, o.z + D.z * .2); v.pitch = o.pitch = v.roll = 0; c.camShake = Math.max(c.camShake, .12); skyCap(c); S.snd.wind(1);
    headOff(c, 1 - S.victim, true); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); return updateThrow(c, S, F);
  }
  if (S.phase === 'pov') {
    if (S.swapWait) return;   // under the flash, while the next arena builds
    S.air += dt; v.air = S.air; S.fov = 74 - 12 * smooth(clamp(t / .5, 0, 1)); S.rollK = S.lr * (-.2 * smooth(clamp(t / .18, 0, 1)) + .07 * smooth(clamp((t - .18) / .5, 0, 1)));   // the lens slams wide and the horizon tips over
    if (Math.abs(c.camera.fov - S.fov) > .01) { c.camera.fov = S.fov; c.camera.updateProjectionMatrix(); }
    const u = Math.min(t, FLY.pov); S.eye.set(o.x + D.x * .2, o.H * .95, o.z + D.z * .2);
    povPoint(c, S, u + .02, _Q); povPoint(c, S, u, _P); _V.copy(_Q).sub(_P).divideScalar(.02); S.V = (S.V || new THREE.Vector3()).copy(_V);
    flyTo(v, _P, S.eye); v.roll = S.lr * (-.04 - .14 * S.air); v.vx = _V.x * 1.4; v.vy = 0; v.vz = _V.z * 1.4; rattle(c, S, S.victim, 1); S.lines = .95 - .35 * smooth(clamp(t / .5, 0, 1));
    o.grabT = GT.end + t; if (t > .42 && !o.hideCine) { o.hideCine = true; headOff(c, 1 - S.victim, false); }   // our own hands, still reaching, then out of the picture
    whoosh(c, S, v, _P, .4);
    if (!S.smashed && t >= FLY.smash) { S.smashed = true; S.smash(); shockwave(c, S, v, 1); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); }
    if (t >= FLY.pov || c.breakSwapped) { S.swapWait = true; S.uEnd = u; }
    return;
  }
  // the next arena: the same body, at the same place on the screen, still climbing. Then it hangs, and then it comes down HARD
  const T = FLY, sv = S.spot[S.victim], so = S.spot[1 - S.victim], skid = SKID, hangEnd = T.rise + T.hang, lx = sv[0] - D.x * skid, lz = sv[1] - D.z * skid, beat = (n, at, fn) => { if (S.beats < n && t >= at) { S.beats = n; fn(); } };
  S.air += dt; v.air = S.air;
  if (t < T.air) {
    if (t < T.rise) {   // easing out of the launch into the top of the arc
      const u = t / T.rise, a = u * u, b = a * u, h = T.rise; _P.copy(S.P0).multiplyScalar(2 * b - 3 * a + 1).addScaledVector(S.V, (b - 2 * a + u) * h).addScaledVector(S.A, 3 * a - 2 * b).addScaledVector(S.V1, (b - a) * h);
    } else if (t < hangEnd) _P.copy(S.A).addScaledVector(S.V1, t - T.rise);
    else { const u = (t - hangEnd) / T.drop, w = u * u * (.35 + .65 * u); _Q.copy(S.A).addScaledVector(S.V1, T.hang); _P.set(lx, v.H * .5, lz).sub(_Q); _P.set(_Q.x + _P.x * u, _Q.y + _P.y * w, _Q.z + _P.z * u); }
    const g = v.lead = smooth(clamp((t - hangEnd) / (T.drop * .7), 0, 1)); flyTo(v, _P, c.camPos); v.y += (Math.max(0, _P.y - v.H * .5) - v.y) * g; v.yaw = v.yaw + Math.sin(S.air * 2.6) * .14 * (1 - g);
    v.roll = S.lr * (-.04 - .14 * S.air) * (1 - g); v.vx = D.x * 9; v.vz = D.z * 9; v.vy = t > hangEnd ? -20 : 0; rattle(c, S, S.victim, 1 - g * .5);
    if (!S.lamp) S.lamp = c.fx.grabLight(S, '#fff0d8', 0, 9, 1.4); if (S.lamp) { const l = S.lamp.isLight ? S.lamp : S.lamp.l; l.intensity = 8.5 * smooth(clamp(t / .25, 0, 1)); l.position.copy(_P).addScaledVector(D, -2.8).addScaledVector(S.R, -S.lr * 1.5); l.position.y += .5; }   // their own light, so the pose reads in a dark arena
    const falling = t > hangEnd, slow = t > T.rise - .03 && !falling; S.lines = falling ? 1 : slow ? .12 : .7;
    beat(1, .05, () => c.audio.play('whoosh', .9, .9)); beat(2, T.rise - .03, () => { S.snd.slow(true); c.hud.speed.classList.remove('on'); litter(c, _P.clone(), S.V1, 26, .6, 2.2, 1); });
    beat(3, hangEnd, () => { S.snd.hush(); S.snd.duck(0, 260); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); jolt(c, S.victim, 0, 9, 0); });   // not a sound on the way down
  } else {
    S.lines = 0; const tl = t - T.air, us = clamp(tl / T.skid, 0, 1), e = 1 - (1 - us) ** 2.4, d = skid * (1 - e), x = sv[0] - D.x * d, z = sv[1] - D.z * d;
    if (!S.landed[S.victim]) { S.landed[S.victim] = true; unrattle(S); if (S.lamp) { c.fx.dropLight(S); S.lamp = null; } brutal(c, S, v, x, z); }
    if (S.ejecta > 0 && us < .85 && (S.dust += dt) > .045) { S.dust = 0; c.fx.dust(_a.set(x - D.x * .8, .05, z - D.z * .8), .55 - us * .3); if (us < .7) { litter(c, _c.set(x, .1, z).clone(), _W.set(D.x * .3, .8, D.z * .3), 4, 5 * (1 - us), .25, .3); if (c.destruction && Math.floor(us * 9) > (S.gouge || 0)) { S.gouge = Math.floor(us * 9); c.destruction.crack(x, z, .55); c.audio.play('land', .5 * (1 - us), .7); } } }
    const ts = tl - T.skid; v.lead = undefined; v.pitch = v.roll = 0; v.crashT = tl;
    put(v, x, 0, z, yv, S.ko[S.victim] || ts < T.lie ? 'crash' : 'rise', riseT(ts - T.lie, T.up)); v.vx = D.x * 8 * (1 - us); v.vz = D.z * 8 * (1 - us);
  }
  // the thrower jumps in after them, from where we were looking
  const ul = clamp((t - T.leapAt) / T.leap, 0, 1), back = 11 * (1 - ul);
  if (t < T.leapAt) { o.hideCine = true; put(o, so[0] - D.x * 11, 5, so[1] - D.z * 11, yo, 'air'); return; }
  if (o.hideCine) { o.hideCine = false; c.audio.play('jump', .8, .9); c.audio.play('whoosh', .7, 1.1); }
  const tl = t - T.leapAt - T.leap;
  put(o, so[0] - D.x * back, ul < 1 ? 4.6 * (1 - ul) + Math.sin(ul * Math.PI) * 1.9 : 0, so[1] - D.z * back, yo, ul < 1 ? 'leap' : tl < .2 ? 'land' : null);
  if (ul >= 1 && !S.landed[1 - S.victim]) { S.landed[1 - S.victim] = true; c.fx.dust(_a.set(o.x, .05, o.z), 1.4); c.fx.ring(_a.set(o.x, .05, o.z), '#e8d8c0', 2.2, .3, UP); c.audio.play('land', .9, 1); c.camShake = Math.max(c.camShake, .14); }
}
const SKID = 3.6;
// the landing (Amber: "BRUTAL"): back first, the picture stops dead for a moment, then everything goes outwards at once
function brutal(c, S, v, x, z) {
  const p = new THREE.Vector3(x, .05, z); S.freeze = .13; S.ejecta = 1; S.snd.hit('slam', 1); S.snd.duck(.3, 900); c.audio.play('heavy', 1, .6); c.audio.play('land', 1, .6);
  c.camShake = Math.max(c.camShake, .62); S.shock = .001; S.shockK = .55; S.shockP = p.clone(); S.shockC = '#fff2d8';
  for (const [r, d] of [[9, .55]]) c.fx.ring(p.clone(), r > 8 ? '#e8d8c0' : '#ffffff', r, d, UP, r > 5); c.fx.light(_a.set(x, 1.4, z), '#fff2d8', 10, .2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.fx.dust(_a.set(x + Math.cos(a) * 1.5, .05, z + Math.sin(a) * 1.5), .5); }   // a ring of dust round the body, not over it
 
  litter(c, p, _W.set(0, 1, 0), 90, 8.5, .7, .25); if (c.destruction) { c.destruction.crater(x, z, 1.5); c.destruction.shockwave(x, z, 4.5, 2); } if (c.grassKick) c.grassKick = [3, 3];
  jolt(c, S.victim, 0, -9, 0); c.hud.speed.classList.remove('on');
}
// the new arena is up: rebuild the thrower's view so the body sits exactly where it was on the screen
export function afterSwap(c) {
  const S = c.fall, v = c.sim.f(S.victim), D = S.dir, sv = S.spot[S.victim];
  const o = c.sim.f(1 - S.victim); headOff(c, 1 - S.victim, false); o.hideCine = true; skyCap(c);
  povPoint(c, S, S.uEnd || FLY.pov, _P); const rel = new THREE.Vector3().copy(_P).sub(S.eye), lift = clamp(_P.y + S.V.y * .34, 3.9, 5.2);
  // the top of the arc: a few metres short of the landing spot and a little to the side they are flying to
  S.A = new THREE.Vector3(sv[0] - D.x * (SKID + 3.1) + S.R.x * S.lr * .9, lift, sv[1] - D.z * (SKID + 3.1) + S.R.z * S.lr * .9); S.V1 = new THREE.Vector3().copy(D).multiplyScalar(1.5).addScaledVector(S.R, S.lr * .9); S.V1.y = .8;
  S.eye.set(S.A.x - rel.x - S.V.x * .34, S.eye.y, S.A.z - rel.z - S.V.z * .34);
  S.P0 = povPoint(c, S, S.uEnd || FLY.pov, new THREE.Vector3()); S.F0 = S.F.clone(); S.fov0 = S.fov; S.roll0 = S.rollK; S.phase = 'arrive'; S.t = 0; S.beats = 0; S.dust = 0; S.swapWait = false; S.ejecta = 0;
  S.shock = .001; S.shockK = .7; S.shockP = S.P0.clone(); litter(c, S.P0, D, 46, 8, 1.8);
  S.end = FLY.air + FLY.skid + FLY.lie + FLY.up; c.hud.speed.classList.add('on'); clearTimeout(c.speedT); updateSequence(c, 0);
}

const riseT = (t, up) => Math.max(0, Math.min(20, t / up * 20));   // the getup clip is spread over 20 of the fighter's own frames
const put = (f, x, y, z, yaw, cine, t) => { f.x = x; f.y = y; f.z = z; f.yaw = yaw; f.cine = cine; f.vx = f.vy = f.vz = 0; if (t !== undefined) f.t = t; };
function rubble(c, x, y, z, vy, n = 1) {
  for (let i = 0; i < n; i++) c.fx.norm.spawn(_a.set(x + (Math.random() - .5) * 4, y + (Math.random() - .3) * 4, z + (Math.random() - .5) * 4), _b.set((Math.random() - .5) * 1.5, vy - Math.random() * 4, (Math.random() - .5) * 1.5),
    c.fx.color(['#6a5a4a', '#8a7a6a', '#4a3a30', '#b0a090'][(Math.random() * 4) | 0]), .08 + Math.random() * .2, 1, 14, .2, 0);
}
function slam(c, x, z, k) {
  const p = _c.set(x, .05, z); c.fx.dust(p, 2.6 * k); c.fx.ring(p, '#e8d8c0', 3.6 * k, .4, UP);
  if (c.destruction) { c.destruction.crater ? c.destruction.crater(x, z, .8 * k) : c.destruction.crack(x, z, 1.4 * k); }
  c.camShake = Math.max(c.camShake, .32 * k); c.audio.play('heavy', k, .85); c.audio.play('land', k, .9);
}

export function updateSequence(c, dt) {
  const S = c.fall, sim = c.sim; if (S.shock > 0) { S.shock += dt / .6; if (S.shock >= 1) S.shock = 0; }
  if (S.freeze > 0) { S.freeze -= dt; dt = 0; } else if (S.phase) dt *= tempo(S);   // hit-stop and slow motion
  S.t += dt; const t = S.t, F = [sim.f(0), sim.f(1)];
  if (S.kind === 'below') {
    const T = FALL, u = clamp(t / T.drop, 0, 1);
    for (let s = 0; s < 2; s++) {
      const f = F[s], late = s * .07, us = clamp((t - late) / T.drop, 0, 1), y = T.h * (1 - (.35 * us + .65 * us * us)), tl = t - late - T.drop;
      if (us < 1) put(f, S.spot[s][0], y, S.spot[s][1], S.yaw[s], 'panic'); if (us < 1) f.vy = -13;   // the hair and cloth stream upward
      else {
        if (!S.landed[s]) { S.landed[s] = true; slam(c, S.spot[s][0], S.spot[s][1], 1); }
        const bounce = tl < .24 ? Math.sin(tl / .24 * Math.PI) * .28 : 0;
        put(f, S.spot[s][0], bounce, S.spot[s][1], S.yaw[s], S.ko[s] || tl < T.lie - s * .05 ? 'splat' : 'rise', riseT(tl - (T.lie - s * .05), T.up));
      }
    }
    if (u < 1) { const y = F[0].y; S.wind.at(_a.set((F[0].x + F[1].x) / 2, y + .8, (F[0].z + F[1].z) / 2).clone(), _b.set(0, -1, 0).clone(), t, .7 * Math.min(1, t * 5) * (1 - clamp((u - .85) / .15, 0, 1))); if (Math.random() < .6) rubble(c, (F[0].x + F[1].x) / 2, y + 1, (F[0].z + F[1].z) / 2, -9);
      const beat = Math.floor(t / .3); if (beat > S.beats || (!S.beats && t > .02)) { S.beats = Math.max(1, beat); c.audio.play('whoosh', .45, .8 + beat * .12); } }
    else S.wind.at(_a, UP, 0, 0);
  } else { updateThrow(c, S, F, dt); if (S.phase !== 'arrive') return; }
  if (t >= S.end) endSequence(c);
}

// hand the fight back: both on their feet, facing each other, nothing carried over from the blow that started it
export function endSequence(c) {
  const S = c.fall; if (!S) return; const sim = c.sim;
  for (let s = 0; s < 2; s++) {
    const f = sim.f(s); f.cine = null; f.lead = f.crashT = f.pitch = f.roll = f.grabT = f.grabKind = f.air = undefined; headOff(c, s, false); f.hideCine = false; f.x = S.spot[s][0]; f.z = S.spot[s][1]; f.y = 0; f.yaw = S.yaw[s]; f.vx = f.vy = f.vz = 0; f._p = null;
    if (S.ko[s]) { f.state = 'ko'; continue; }
    if (f.state !== 'victory') { f.state = 'stand'; f.t = 0; f.move = null; f.mf = 0; f.hitstun = 0; f.juggles = 0; f.bounce = false; f.rushScript = null; f.assault = null; f.charging = false; f.inv = 18; f.buf = {}; }
  }
  sim.hitstop = 0; S.wind.dispose(); unrattle(S); if (S.lamp) c.fx.dropLight(S); if (S.snd) S.snd.hush(); c.hud.speed.classList.remove('on'); c.fall = null; c.dropY = 0; c.root.classList.remove('cw3d-thrown'); c.camShot = { type: 'breakLand', t: 0, dur: .7 };
}

// camera: position and aim for this moment of the sequence. Returns how fast the camera should follow
export function sequenceCamera(c, target, look, px, pz) {
  const S = c.fall, a = c.sim.f(0), b = c.sim.f(1), Hm = Math.max(a.H, b.H), port = c.camera.aspect < 1 ? 1.5 : 1;
  if (S.kind === 'below') {
    const u = clamp(S.t / FALL.drop, 0, 1), mx = (S.spot[0][0] + S.spot[1][0]) / 2, mz = (S.spot[0][1] + S.spot[1][1]) / 2, y = Math.max(a.y, b.y), sep = Math.hypot(a.x - b.x, a.z - b.z);
    const d = (1.9 + sep * .75 + Hm * .6) * port;   // rides down with them, then holds wide for the crash
    target.set(mx + px * d, u < 1 ? Math.max(.7, y + .25) : 1.35, mz + pz * d); look.set(mx, u < 1 ? y + Hm * .62 : .7, mz);
    if (!S.cut) { S.cut = true; return 1; } return u < 1 ? .55 : .12;
  }
  const v = c.sim.f(S.victim), o = c.sim.f(1 - S.victim), D = S.dir;
  if (S.phase === 'grab') {   // close on the hands, three-quarters from behind the thrower, so the cut to their eyes is a small step
    // shot one: low and tight on the snatch. Shot two, from the moment they leave the floor: low and wide, the swing coming past the lens
    const bear = o.grabKind === 'bear', wide = S.t >= (bear ? GT.crack + .08 : GT.swing), t = S.t, mx = (v.x + o.x) / 2, mz = (v.z + o.z) / 2, cut = wide !== !!S.wide; S.wide = wide;
    if (!wide) { const d = (2.5 + Hm * .4) * (port > 1 ? 1.45 : 1); target.copy(S.side).multiplyScalar(d).addScaledVector(D, -d * .35).add(_a.set(mx, .85, mz)); look.set(mx, .5 * Hm + (o.grabKind === 'legs' ? -.1 : .05), mz); return t < .04 || cut ? .5 : .45; }
    const g = clamp((t - GT.swing) / .6, 0, 1), d = (2.9 + Hm * .72) * (port > 1 ? 1.5 : 1) * (1 - .1 * g); target.copy(S.side).multiplyScalar(d * .78).addScaledVector(D, -d * .62).add(_a.set(o.x, .62, o.z)); look.set(o.x + D.x * .25, (bear ? .62 : .5) * o.H + .12, o.z + D.z * .25); return cut ? 99 : .5;
  }
  if (S.phase === 'pov') { c.camRoll = S.rollK; target.copy(S.eye); look.copy(S.eye).addScaledVector(S.F, 10); return 99; }   // the thrower's eyes: standing still, tilting up after them
  const t = S.t, T = FLY, hangEnd = T.rise + T.hang, L = S.spot[S.victim], lx = L[0] - D.x * SKID, lz = L[1] - D.z * SKID;
  if (t < T.leapAt) {   // still behind the throw: rush up close for the slow motion, then drop with them
    const g = smooth(clamp((t - hangEnd) / (T.drop * 1.1), 0, 1)), m = smooth(clamp(t / (T.rise * .95), 0, 1)), near = (2.25 + v.H * .42) * (port > 1 ? 1.45 : 1), off = .42 * S.lr * (port > 1 ? .4 : 1);
    S.fov = t < T.rise ? S.fov0 + (50 - S.fov0) * m : t < hangEnd ? 50 - 5 * (t - T.rise) / T.hang : 45 + 17 * g - 14 * smooth(clamp((t - T.air) / .5, 0, 1));
    c.camRoll = S.roll0 * (1 - m) + S.lr * .13 * m * (1 - g) ;
    const hx = S.A.x + S.V1.x * Math.max(0, t - T.rise) - D.x * near - S.R.x * off, hz = S.A.z + S.V1.z * Math.max(0, t - T.rise) - D.z * near - S.R.z * off, hy = S.A.y - .75;   // low, behind and beside them at the top of the arc
    const us = clamp((t - T.air) / T.skid, 0, 1), e = 1 - (1 - us) ** 2.4;
    target.copy(S.eye).lerp(_a.set(hx, hy, hz), m).lerp(_a.set(lx - D.x * 3.5 * port + D.x * SKID * e * .75 - S.R.x * S.lr * .5, 1.05, lz - D.z * 3.5 * port + D.z * SKID * e * .75 - S.R.z * S.lr * .5), g);
    const mid = clamp((t - .04) / (T.rise * .9), 0, 1), w = smooth(mid); look.copy(S.eye).addScaledVector(S.F0, 8).lerp(_b.set(v.x - S.R.x * off, v.y + v.H * (g > 0 ? .5 - .3 * g : .5), v.z - S.R.z * off), w); return 99;
  }
  S.fov += (38 - S.fov) * .12; c.camRoll = 0;
  c.root.classList.remove('cw3d-thrown'); const d = (5.2 + Hm * .8) * (port > 1 ? 2 : 1); target.copy(S.side).multiplyScalar(d).add(_a.set(D.x * .9, 1.5, D.z * .9)); look.set(D.x * .9, .95, D.z * .9); return .07;   // swing round to the fight
}
