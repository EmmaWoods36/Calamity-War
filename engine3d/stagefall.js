// v1.30 falls and fly-throughs (Amber, Dec 19). When the floor goes, both fighters FALL - arms windmilling, legs kicking - hit
// the ground below, and get back up. When someone is smashed through to the next area, the camera rides beside them while they are
// carried through the air (whoosh, whoosh), they crash and skid, and the other fighter leaps in after them.
// The game rules are held for the whole sequence; at the end both fighters are put down at a fair distance, standing.
import * as THREE from 'three';
import { POSES, lerpPose } from './poses.js';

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
  if (kind === 'grab' || kind === 'held') return { p: keyed(kind === 'held' ? HELD : THROWER[f.grabKind || 'collar'], f.grabT || 0, out), alpha: .55, rootRx: f.pitch || 0, rootRz: 0, pivot: false };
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
  // 'blown' (Amber's pose diagram, Dec 19): a seated straddle in mid-air. Torso upright, both knees straight, the legs fanned into a wide
  // V, and each arm reaching along the leg on its own side. Only a small tremble from the wind: nothing bends, tucks or flies overhead
  const q = time * 27, fl = (k, a = .025) => S(q + k) * a, A = -.74, W = .92;
  p.hips = [0, 0, 0]; p.spine = [.03, 0, 0]; p.chest = [.03, 0, 0]; p.neck = [0, 0, 0]; p.head = [.02 + fl(2), fl(3), 0]; p.hy = 0;
  p.uaL = [A + fl(0), 0, W + fl(1)]; p.uaR = [A + fl(3), 0, -W + fl(4)]; p.faL = p.faR = [-.03, 0, 0]; p.handL = p.handR = [0, 0, 0];
  p.thL = [A + fl(2.2), 0, W]; p.thR = [A + fl(4.4), 0, -W]; p.shL = p.shR = [.02, 0, 0]; p.ftL = p.ftR = [.35, 0, 0];
  const g = leadOf(f); return { p, alpha: g > 0 ? .5 : .9, rootRx: (f.pitch || 0) * (1 - g) - 1.4 * g, rootRz: 0, pivot: true, lift: LIE * f.H * g };
}

// ---------------------------------------------------------------------------------------------- the throw itself
// Three ways of getting hold of someone, picked from the fighter's own moves: 'legs' (Rai's MMA double-leg), 'bear' (lift-and-slam grabs:
// Goro's Bear Hug, Mammon's Chimera Crush) and 'collar' (everyone's standard throw). All end in the same two-handed heave.
export function throwKind(f) {
  const st = f.transformT && f.tf && 'throwStyle' in f.tf ? f.tf.throwStyle : f.kit && f.kit.throwStyle; if (st === 'takedown') return { kind: 'legs', label: 'DOUBLE-LEG THROW' };
  const own = Object.values(f.moves || {}).filter(m => m && m.grab && m.label && m.grab.style);
  const bear = own.find(m => m.grab.style === 'slams'), any = bear || own[0]; return { kind: bear ? 'bear' : 'collar', label: any ? any.label.toUpperCase() : 'THROW' };
}
const GT = { reach: .2, hold: .5, load: .78, go: .98, end: 1.06 };   // seconds: hands on, the hold, the wind-up, the heave, release
const BOTH = (u, f, l = 0) => ({ uaL: u, faL: [f, 0, l], uaR: [u[0], u[1], -u[2]], faR: [f, 0, -l] });
const HEAVE = { hy: 0, spine: [-.1, -.1, 0], chest: [-.1, -.1, 0], head: [-.12, 0, 0], ...BOTH([-2.2, 0, .16], -.12), thL: [-.5, 0, .1], shL: [.4, 0, 0], thR: [.38, 0, -.1], shR: [.25, 0, 0] };
const THROWER = {
  collar: [{ hy: -.06, spine: [.2, .1, 0], chest: [.08, 0, 0], head: [-.15, 0, 0], ...BOTH([-1.45, 0, .12], -.2), thL: [-.6, 0, .08], shL: [.6, 0, 0], thR: [.3, 0, -.08], shR: [.4, 0, 0] },
    { hy: -.1, spine: [.12, .1, 0], chest: [.06, 0, 0], head: [-.05, 0, 0], ...BOTH([-1.25, 0, .12], -.75), thL: [-.55, 0, .14], shL: [.75, 0, 0], thR: [.05, 0, -.14], shR: [.5, 0, 0] },
    { hy: -.24, spine: [.18, .45, 0], chest: [.05, .4, 0], head: [0, -.5, 0], ...BOTH([-1.35, 0, .1], -.95), thL: [-.85, 0, .2], shL: [1.15, 0, 0], thR: [-.35, 0, -.2], shR: [1, 0, 0] }, HEAVE],
  legs: [{ hy: -.34, spine: [.6, 0, 0], chest: [.2, 0, 0], head: [-.5, 0, 0], ...BOTH([-1.2, 0, .3], -.3), thL: [-1.25, 0, .15], shL: [1.35, 0, 0], thR: [.05, 0, -.1], shR: [1.1, 0, 0] },
    { hy: -.32, spine: [.5, 0, 0], chest: [.15, 0, 0], head: [-.4, .3, 0], ...BOTH([-.95, 0, .3], -1.1, -.3), thL: [-1.2, 0, .18], shL: [1.35, 0, 0], thR: [-.2, 0, -.14], shR: [1.2, 0, 0] },
    { hy: -.12, spine: [.05, .15, 0], chest: [-.02, .1, 0], head: [-.1, 0, 0], ...BOTH([-1.45, 0, .2], -1.05, -.2), thL: [-.6, 0, .2], shL: [.8, 0, 0], thR: [-.2, 0, -.2], shR: [.65, 0, 0] }, HEAVE],
  bear: [{ hy: -.1, spine: [.2, 0, 0], chest: [.08, 0, 0], head: [-.1, 0, 0], ...BOTH([-1.25, 0, .6], -.2), thL: [-.6, 0, .12], shL: [.65, 0, 0], thR: [.2, 0, -.12], shR: [.45, 0, 0] },
    { hy: -.16, spine: [.15, 0, 0], chest: [.08, 0, 0], head: [-.05, .25, 0], ...BOTH([-1.1, 0, .3], -.85, -.6), thL: [-.6, 0, .25], shL: [.9, 0, 0], thR: [-.3, 0, -.25], shR: [.8, 0, 0] },
    { hy: -.05, spine: [-.16, .1, 0], chest: [-.12, .1, 0], head: [.05, .2, 0], ...BOTH([-1.45, 0, .3], -.8, -.5), thL: [-.35, 0, .25], shL: [.5, 0, 0], thR: [-.2, 0, -.25], shR: [.4, 0, 0] }, HEAVE]
};
const HELD = [{ hy: -.04, spine: [.1, 0, 0], chest: [.05, 0, 0], head: [.15, 0, 0], ...BOTH([-.5, 0, .5], -.9), thL: [-.2, 0, .1], shL: [.3, 0, 0], thR: [.1, 0, -.1], shR: [.2, 0, 0] },
  { hy: -.02, spine: [.22, 0, 0], chest: [.12, 0, 0], head: [.1, .2, 0], ...BOTH([-1, 0, .28], -1.05), thL: [-.15, 0, .12], shL: [.25, 0, 0], thR: [.12, 0, -.12], shR: [.2, 0, 0] },
  { hy: 0, spine: [.2, 0, 0], chest: [.1, 0, 0], head: [-.1, .2, 0], ...BOTH([-1.1, 0, .35], -.8), thL: [-.5, 0, .3], shL: [.6, 0, 0], thR: [-.25, 0, -.3], shR: [.7, 0, 0] },
  { hy: 0, spine: [.04, 0, 0], chest: [.03, 0, 0], head: [.05, 0, 0], ...BOTH([-.8, 0, .7], -.2), thL: [-.7, 0, .65], shL: [.15, 0, 0], thR: [-.7, 0, -.65], shR: [.15, 0, 0] }];
function keyed(K, t, out) {
  const T = [GT.reach, GT.hold, GT.load, GT.go], p = lerpPose(POSES.fall, POSES.fall, 0, out); let i = 0; while (i < 2 && t > T[i + 1]) i++;
  let u = clamp((t - T[i]) / (T[i + 1] - T[i]), 0, 1); u = i === 2 ? u * u : smooth(u); const a = K[i], b = K[i + 1];
  for (const j of JN) { const x = a[j] || [0, 0, 0], y = b[j] || [0, 0, 0]; p[j] = [0, 1, 2].map(k => x[k] + (y[k] - x[k]) * u); }
  p.hy = a.hy + (b.hy - a.hy) * u; p.hx = p.hz = 0; return p;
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
const FLY = { pov: .85, smash: .3, air: 1.15, skid: .55, lie: .45, up: .55, leapAt: 1.3, leap: .62 };
const TAN = Math.tan(19 * Math.PI / 180);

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
  const S = { kind: 'side', phase: 'grab', t: 0, wind: makeWind(c.scene), victim, beats: 0, landed: [false, false], dust: 0, dir: D, smash, style: k };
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
  const v = c.sim.f(S.victim), as = c.camera.aspect, e = 1 - Math.pow(1 - clamp(u / 1.45, 0, 1), 1.7), reach = Math.min(1, as * .72);
  const along = (-.3 + .78 * e) * reach, sx = S.lr * (along + .42 * reach * .9), sy = along + .06, near = Math.max(3.1, 1.2 / (TAN * as)) * v.H / 1.7, d = near + (3.6 * u + 1.5 * u * u) * Math.max(1, near / 4.5);
  const th = .09 + .15 * smooth(clamp(u / 1.45, 0, 1)), F = _a.copy(S.dir).multiplyScalar(Math.cos(th)); F.y = Math.sin(th);
  const U = _b.copy(S.dir).multiplyScalar(-Math.sin(th)); U.y = Math.cos(th); S.F = (S.F || new THREE.Vector3()).copy(F);
  return out.copy(S.eye).addScaledVector(F, d).addScaledVector(S.R, sx * TAN * d).addScaledVector(U, sy * TAN * d);
}
// centre the body on a point, face and chest square to the camera
function flyTo(f, P, eye) { put(f, P.x, P.y - f.H * .52, P.z, Math.atan2(eye.x - P.x, eye.z - P.z), 'blown'); f.pitch = Math.atan2(P.y - eye.y, Math.hypot(P.x - eye.x, P.z - eye.z)); }
const _P = new THREE.Vector3(), _Q = new THREE.Vector3(), _V = new THREE.Vector3(), _W = new THREE.Vector3();
function whoosh(c, S, v, P, per) { const beat = 1 + Math.floor(S.t / per); if (beat > S.beats) { S.beats = beat; c.audio.play('whoosh', .95, .8 + beat * .06); } }

function updateThrow(c, S, F) {
  const v = F[S.victim], o = F[1 - S.victim], D = S.dir, t = S.t, yo = S.yaw[1 - S.victim], yv = S.yaw[S.victim];
  if (S.phase === 'grab') {
    const k = o.H / 1.7, u = smooth(clamp(t / GT.reach, 0, 1)), gap = (v.radius + o.radius) * .78 + .14, low = o.grabKind !== 'collar';
    // how far in front, how high and how far to the side the held fighter is: gripped, dragged in and lifted, then flung out
    const K = [[0, gap + .12, 0, 0], [GT.reach, gap, 0, 0], [GT.hold, gap - .06, .03, 0], [GT.load, gap - .1, (low ? .55 : .3) * k, low ? 0 : .2], [GT.go, gap + .3, 1.02 * k, 0], [GT.end, gap + .62, 1.22 * k, 0]];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; let q = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); if (i < 3) q = smooth(q); else if (i === 3) q = q * q;
    const d = a[1] + (b[1] - a[1]) * q, y = a[2] + (b[2] - a[2]) * q, w = a[3] + (b[3] - a[3]) * q, hx = S.hold.x, hz = S.hold.z, ox = hx - D.x * gap, oz = hz - D.z * gap;
    put(o, S.from.o[0] + (ox - S.from.o[0]) * u, 0, S.from.o[1] + (oz - S.from.o[1]) * u, yo, 'grab'); o.grabT = v.grabT = t;
    put(v, S.from.v[0] + (ox + D.x * d + S.R.x * w - S.from.v[0]) * u, S.from.v[1] * (1 - u) + y, S.from.v[2] + (oz + D.z * d + S.R.z * w - S.from.v[2]) * u, yv, 'held');
    v.pitch = -.35 * smooth(clamp((t - GT.load) / (GT.end - GT.load), 0, 1));
    if (S.beats < 1 && t >= GT.reach) { S.beats = 1; c.audio.play('heavy', .6, 1.3); c.fx.ring(_a.set(v.x, v.H * .7, v.z).clone(), '#ffffff', 1, .22, D.clone()); c.camShake = Math.max(c.camShake, .07); }
    if (S.beats < 2 && t >= GT.load) { S.beats = 2; c.audio.play('whoosh', .8, .7); }
    if (t < GT.end) return;
    // let go: from here on we look out of the thrower's eyes
    S.phase = 'pov'; S.t = 0; S.beats = 0; S.eye = new THREE.Vector3(o.x + D.x * .1, o.H * .93, o.z + D.z * .1); v.pitch = 0;
    c.audio.play('heavy', 1, 1.1); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); return updateThrow(c, S, F);
  }
  if (S.phase === 'pov') {
    if (S.swapWait) return;   // under the flash, while the next arena builds
    const u = Math.min(t, FLY.pov) ; povPoint(c, S, u + .02, _Q); povPoint(c, S, u, _P); _V.copy(_Q).sub(_P).divideScalar(.02); S.V = (S.V || new THREE.Vector3()).copy(_V);
    flyTo(v, _P, S.eye); v.vx = _V.x; v.vy = 0; v.vz = _V.z; S.wind.at(_P, _W.copy(_V).normalize(), t * 1.3, Math.min(1, .35 + t * 3), S.eye); o.hideCine = true;   // we are the thrower
    whoosh(c, S, v, _P, .42);
    if (!S.smashed && t >= FLY.smash) { S.smashed = true; S.smash(); c.hud.speed.classList.add('on'); clearTimeout(c.speedT); c.camShake = Math.min(c.camShake, .1); }
    if (t >= FLY.pov || c.breakSwapped) { S.swapWait = true; S.uEnd = u; }
    return;
  }
  // the next arena: the same body, at the same place on the screen, still going the same way; then gravity wins
  const T = FLY, u = clamp(t / T.air, 0, 1), sv = S.spot[S.victim], so = S.spot[1 - S.victim], skid = 2.2;
  if (u < 1) {
    const L = _Q.set(sv[0] - D.x * skid, v.H * .5, sv[1] - D.z * skid), h = T.air, V1 = _W.copy(D).multiplyScalar(5).addScaledVector(S.R, S.lr * 1.2); V1.y = -8.5;
    const a = u * u, b = a * u; _P.copy(S.P0).multiplyScalar(2 * b - 3 * a + 1).addScaledVector(S.V, (b - 2 * a + u) * h).addScaledVector(L, 3 * a - 2 * b).addScaledVector(V1, (b - a) * h);
    flyTo(v, _P, c.camPos); v.lead = smooth(clamp((u - .84) / .16, 0, 1)); const g = v.lead; v.y = v.y * (1 - g) + g * Math.max(0, _P.y - v.H * .5);
    v.vx = D.x * 9; v.vz = D.z * 9; S.wind.at(_P, _W.copy(S.V).normalize(), t * 1.3 + 1, 1 - clamp((u - .7) / .25, 0, 1), c.camPos); whoosh(c, S, v, _P, .4);
  } else {
    S.wind.at(_a, UP, 0, 0); const tl = t - T.air, us = clamp(tl / T.skid, 0, 1), e = 1 - (1 - us) ** 2, d = skid * (1 - e), x = sv[0] - D.x * d, z = sv[1] - D.z * d;
    if (!S.landed[S.victim]) { S.landed[S.victim] = true; slam(c, x, z, 1.1); c.hud.speed.classList.remove('on'); }
    if (us < 1 && (S.dust += .016) > .035) { S.dust = 0; c.fx.dust(_a.set(x, .05, z), .9); }
    const ts = tl - T.skid; v.lead = undefined; v.pitch = 0; v.crashT = tl;
    put(v, x, 0, z, yv, S.ko[S.victim] || ts < T.lie ? 'crash' : 'rise', riseT(ts - T.lie, T.up));
  }
  // the thrower jumps in after them, from where we were looking
  const ul = clamp((t - T.leapAt) / T.leap, 0, 1), back = 11 * (1 - ul);
  if (t < T.leapAt) { o.hideCine = true; put(o, so[0] - D.x * 11, 5, so[1] - D.z * 11, yo, 'air'); return; }
  if (o.hideCine) { o.hideCine = false; c.audio.play('jump', .8, .9); c.audio.play('whoosh', .7, 1.1); }
  const tl = t - T.leapAt - T.leap;
  put(o, so[0] - D.x * back, ul < 1 ? 4.6 * (1 - ul) + Math.sin(ul * Math.PI) * 1.9 : 0, so[1] - D.z * back, yo, ul < 1 ? 'leap' : tl < .2 ? 'land' : null);
  if (ul >= 1 && !S.landed[1 - S.victim]) { S.landed[1 - S.victim] = true; c.fx.dust(_a.set(o.x, .05, o.z), 1.4); c.fx.ring(_a.set(o.x, .05, o.z), '#e8d8c0', 2.2, .3, UP); c.audio.play('land', .9, 1); c.camShake = Math.max(c.camShake, .14); }
}
// the new arena is up: rebuild the thrower's view so the body sits exactly where it was on the screen
export function afterSwap(c) {
  const S = c.fall, v = c.sim.f(S.victim), D = S.dir, sv = S.spot[S.victim];
  povPoint(c, S, S.uEnd || FLY.pov, _P); const rel = _Q.copy(_P).sub(S.eye), fw = rel.dot(D), rt = rel.dot(S.R);
  // land about seven metres further on, a little further to the same side
  const bx = sv[0] - D.x * (2.2 + 7.5 + fw) - S.R.x * (rt + S.lr * 1.3), bz = sv[1] - D.z * (2.2 + 7.5 + fw) - S.R.z * (rt + S.lr * 1.3);
  S.eye.set(bx, S.eye.y, bz); S.P0 = povPoint(c, S, S.uEnd || FLY.pov, new THREE.Vector3()); S.F0 = S.F.clone(); S.phase = 'arrive'; S.t = 0; S.beats = 0; S.swapWait = false;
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
  const S = c.fall, sim = c.sim; S.t += dt; const t = S.t, F = [sim.f(0), sim.f(1)];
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
  } else { updateThrow(c, S, F); if (S.phase !== 'arrive') return; }
  if (t >= S.end) endSequence(c);
}

// hand the fight back: both on their feet, facing each other, nothing carried over from the blow that started it
export function endSequence(c) {
  const S = c.fall; if (!S) return; const sim = c.sim;
  for (let s = 0; s < 2; s++) {
    const f = sim.f(s); f.cine = null; f.lead = f.crashT = f.pitch = f.grabT = undefined; f.hideCine = false; f.x = S.spot[s][0]; f.z = S.spot[s][1]; f.y = 0; f.yaw = S.yaw[s]; f.vx = f.vy = f.vz = 0; f._p = null;
    if (S.ko[s]) { f.state = 'ko'; continue; }
    if (f.state !== 'victory') { f.state = 'stand'; f.t = 0; f.move = null; f.mf = 0; f.hitstun = 0; f.juggles = 0; f.bounce = false; f.rushScript = null; f.assault = null; f.charging = false; f.inv = 18; f.buf = {}; }
  }
  sim.hitstop = 0; S.wind.dispose(); c.hud.speed.classList.remove('on'); c.fall = null; c.dropY = 0; c.root.classList.remove('cw3d-thrown'); c.camShot = { type: 'breakLand', t: 0, dur: .7 };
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
    const g = smooth(clamp(S.t / GT.end, 0, 1)), mx = (v.x + o.x) / 2, mz = (v.z + o.z) / 2, d = (3.1 + Hm * .5) * (port > 1 ? 1.35 : 1);
    target.copy(S.side).multiplyScalar(d * (.92 - .2 * g)).addScaledVector(D, -d * (.3 + .25 * g)).add(_a.set(mx, 1.25, mz)); look.set(mx, .98 + v.y * .5 + (Hm - 1.7) * .4, mz); const k = S.t < .05 ? .25 : .2; return k;
  }
  if (S.phase === 'pov') { target.copy(S.eye); look.copy(S.eye).addScaledVector(S.F, 10); return 99; }   // the thrower's eyes: standing still, tilting up after them
  const u = clamp(S.t / FLY.air, 0, 1), L = S.spot[S.victim];
  if (S.t < FLY.leapAt) {   // still behind the throw: hold the line for a moment, then follow them down
    const w = smooth(clamp((S.t - .12) / .75, 0, 1)), m = smooth(u); target.copy(S.eye).lerp(_a.set(L[0] - D.x * (2.2 + 5.6 * port), 1.75, L[1] - D.z * (2.2 + 5.6 * port)), m);
    look.copy(S.eye).addScaledVector(S.F0, 10).lerp(_b.set(v.x, u < 1 ? v.y + v.H * .5 : .5, v.z), w);
    look.y = Math.min(look.y, target.y + .25 * Math.hypot(look.x - target.x, look.z - target.z)); return 99;   // never past the top of the painted sky
  }
  c.root.classList.remove('cw3d-thrown'); const d = (5.2 + Hm * .8) * port; target.copy(S.side).multiplyScalar(d).add(_a.set(D.x * .9, 1.5, D.z * .9)); look.set(D.x * .9, .95, D.z * .9); return .07;   // swing round to the fight
}
