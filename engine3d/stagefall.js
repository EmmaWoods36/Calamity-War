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
export const cineOf = f => f.cine || (f.ro ? f.ro.phase === 'fall' ? 'panic' : f.ro.phase === 'floor' && f.dead ? 'splat' : null : null);

// hand-keyed on the rig: { p, alpha, rootRx, rootRz, pivot } like poseFor's own result
export function cinePose(kind, f, time, out) {
  const n = f.side ? 1 : 0, sp = n ? 12.5 : 14, w = time * sp + n * 1.9, S = Math.sin, p = lerpPose(POSES.fall, POSES.fall, 0, out);
  if (kind === 'panic') {
    // big alternating arm circles over the head, bicycle legs, the head whipping round; one falls upright, the other half on their back
    const lift = k => -2.25 + S(w + k) * .95, wide = k => .95 + S(w + k + 1.2) * .55;
    p.uaL = [lift(0), 0, wide(0)]; p.uaR = [lift(Math.PI), 0, -wide(Math.PI)]; p.faL = [-.35 - .35 * S(w + .8), 0, 0]; p.faR = [-.35 + .35 * S(w + .8), 0, 0];
    const l = w * .82; p.thL = [-.75 + S(l) * .75, 0, .42]; p.thR = [-.75 - S(l) * .75, 0, -.42]; p.shL = [1 + S(l - 1.1) * .7, 0, 0]; p.shR = [1 - S(l - 1.1) * .7, 0, 0];
    p.spine = [-.12 + S(w * .5) * .16, S(w * .5 + 1) * .25, 0]; p.chest = [-.14, S(w * .5) * .2, 0]; p.neck = [.12, 0, 0]; p.head = [.28, S(w * .7) * .45, 0]; p.hy = 0;
    return { p, alpha: .62, rootRx: (n ? -.7 : -.2) + S(time * 3.1 + n) * .3, rootRz: S(time * 2.6 + n * 2) * .42, pivot: true };
  }
  // 'blown': folded at the waist, back first, arms and legs dragged along behind by the wind
  const q = time * 31, fl = k => S(q + k) * .1;
  p.hips = [0, 0, 0]; p.spine = [.5, 0, 0]; p.chest = [.35, 0, 0]; p.neck = [.25, 0, 0]; p.head = [.3, fl(2), 0]; p.hy = 0;
  p.uaL = [-1.5 + fl(0), 0, .3 + fl(1)]; p.uaR = [-1.35 + fl(3), 0, -.35 + fl(4)]; p.faL = [-.25 + fl(5), 0, 0]; p.faR = [-.3 + fl(6), 0, 0];
  p.thL = [-1.3 + fl(2.2), 0, .14]; p.thR = [-1.05 + fl(4.4), 0, -.16]; p.shL = [.35 + fl(1.5), 0, 0]; p.shR = [.55 + fl(3.3), 0, 0];
  return { p, alpha: .5, rootRx: -.42 + S(time * 9) * .05, rootRz: S(time * 7) * .06, pivot: true };
}

// wind: long thin streaks streaming past the body
function makeWind(scene) {
  const N = 34, g = new THREE.BoxGeometry(.018, .018, 1), m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.InstancedMesh(g, m, N); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const s = Array.from({ length: N }, (_, i) => ({ a: i * 2.399, r: .75 + (i * 7 % 11) / 11 * 2.6, o: (i * 5 % 17) / 17, l: 1.1 + (i * 3 % 7) * .45, v: 1.5 + (i % 5) * .25 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), U = new THREE.Vector3(), V = new THREE.Vector3();
  return {
    // dir: the way the body moves; the streaks run the other way through a tube 14 m long around it
    at(c, dir, t, k) {
      mesh.visible = k > .02; if (!mesh.visible) return; m.opacity = .5 * k; Q.setFromUnitVectors(Z, dir);
      U.set(dir.z, 0, -dir.x); if (U.lengthSq() < .01) U.set(1, 0, 0); U.normalize(); V.crossVectors(dir, U);
      s.forEach((q, i) => { const z = 7 - ((q.o + t * q.v) % 1) * 14; P.copy(c).addScaledVector(U, Math.cos(q.a) * q.r).addScaledVector(V, Math.sin(q.a) * q.r).addScaledVector(dir, z); M.compose(P, Q, SC.set(1, 1, q.l)); mesh.setMatrixAt(i, M); });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); g.dispose(); m.dispose(); }
  };
}

// ------------------------------------------------------------------------------------------------ the sequence
const FALL = { drop: 1.5, h: 14, lie: .6, up: .55 };
const FLY = { air: 1.6, from: 42, high: 5.2, skid: .42, lie: .45, up: .55, leapAt: 1.25, leap: .62 };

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
  } else {
    const D = S.dir = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    S.spot = []; S.spot[victim] = [D.x * 2.6, D.z * 2.6]; S.spot[1 - victim] = [-D.x * .9, -D.z * .9];
    S.yaw = []; S.yaw[victim] = Math.atan2(-D.x, -D.z); S.yaw[1 - victim] = Math.atan2(D.x, D.z);
    // the camera stays on the side it was on
    S.side = new THREE.Vector3(-D.z, 0, D.x); if (S.side.x * c.camPos.x + S.side.z * c.camPos.z < 0) S.side.negate();
    S.end = FLY.air + FLY.skid + FLY.lie + FLY.up;
  }
  c.fall = S; c.dropY = 0; c.hud.speed.classList.add('on'); clearTimeout(c.speedT);
  updateSequence(c, 0);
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
  } else {
    const T = FLY, v = F[S.victim], o = F[1 - S.victim], D = S.dir, sv = S.spot[S.victim], so = S.spot[1 - S.victim], yv = S.yaw[S.victim], yo = S.yaw[1 - S.victim];
    const u = clamp(t / T.air, 0, 1), skid = 2.4;
    if (u < 1) {   // carried through the air, a touch faster at the start, dropping at the end
      const d = (T.from + skid) * (1 - (1.12 * u - .12 * u * u)) , y = T.high * (1 - Math.pow(u, 2.6)) + .1 + Math.sin(t * 11) * .05;
      put(v, sv[0] - D.x * (d + skid * u), y, sv[1] - D.z * (d + skid * u), yv, 'blown'); v.vx = D.x * 15; v.vz = D.z * 15;   // hair and cloth drag behind
      S.wind.at(_a.set(v.x, v.y + v.H * .5, v.z).clone(), D, t * 1.25, Math.min(1, t * 6) * (1 - clamp((u - .9) / .1, 0, 1)));
      const beat = 1 + Math.floor(t / (T.air / 4));   // whoosh, whoosh, whoosh, whoosh
      if (beat > S.beats) { S.beats = beat; c.audio.play('whoosh', .95, .75 + beat * .1); const p = _a.set(v.x, v.y + v.H * .5, v.z); c.fx.ring(p.clone(), '#ffffff', 2.1, .32, D.clone()); c.fx.ring(p.clone(), v.aura || '#bcd8ff', 1.3, .25, D.clone()); c.camShake = Math.max(c.camShake, .05); }
    } else {
      S.wind.at(_a, UP, 0, 0);
      const tl = t - T.air, us = clamp(tl / T.skid, 0, 1), e = 1 - (1 - us) ** 2, d = skid * (1 - e), x = sv[0] - D.x * d, z = sv[1] - D.z * d;
      if (!S.landed[S.victim]) { S.landed[S.victim] = true; slam(c, x, z, 1.1); c.hud.speed.classList.remove('on'); }
      if (us < 1 && (S.dust += dt) > .035) { S.dust = 0; c.fx.dust(_a.set(x, .05, z), .9); }
      const bounce = tl < .26 ? Math.sin(tl / .26 * Math.PI) * .42 : 0, ts = tl - T.skid;
      put(v, x, bounce, z, yv, S.ko[S.victim] || ts < T.lie ? 'splat' : 'rise', riseT(ts - T.lie, T.up));
    }
    // the attacker leaps in after them
    const ul = clamp((t - T.leapAt) / T.leap, 0, 1), back = 15 * (1 - ul);
    if (t < T.leapAt) { o.hideCine = true; put(o, so[0] - D.x * 15, 5, so[1] - D.z * 15, yo, 'air'); }
    else {
      if (o.hideCine) { o.hideCine = false; c.audio.play('jump', .8, .9); c.audio.play('whoosh', .7, 1.1); }
      const tl = t - T.leapAt - T.leap;
      put(o, so[0] - D.x * back, ul < 1 ? 4.6 * (1 - ul) + Math.sin(ul * Math.PI) * 1.9 : 0, so[1] - D.z * back, yo, ul < 1 ? 'leap' : tl < .2 ? 'land' : null);
      if (ul >= 1 && !S.landed[1 - S.victim]) { S.landed[1 - S.victim] = true; c.fx.dust(_a.set(o.x, .05, o.z), 1.4); c.fx.ring(_a.set(o.x, .05, o.z), '#e8d8c0', 2.2, .3, UP); c.audio.play('land', .9, 1); c.camShake = Math.max(c.camShake, .14); if (!S.ko[1 - S.victim]) { o.state = 'stand'; o.move = null; } }
    }
  }
  if (t >= S.end) endSequence(c);
}

// hand the fight back: both on their feet, facing each other, nothing carried over from the blow that started it
export function endSequence(c) {
  const S = c.fall; if (!S) return; const sim = c.sim;
  for (let s = 0; s < 2; s++) {
    const f = sim.f(s); f.cine = null; f.hideCine = false; f.x = S.spot[s][0]; f.z = S.spot[s][1]; f.y = 0; f.yaw = S.yaw[s]; f.vx = f.vy = f.vz = 0; f._p = null;
    if (S.ko[s]) { f.state = 'ko'; continue; }
    if (f.state !== 'victory') { f.state = 'stand'; f.t = 0; f.move = null; f.mf = 0; f.hitstun = 0; f.juggles = 0; f.bounce = false; f.rushScript = null; f.assault = null; f.charging = false; f.inv = 18; f.buf = {}; }
  }
  sim.hitstop = 0; S.wind.dispose(); c.hud.speed.classList.remove('on'); c.fall = null; c.dropY = 0; c.camShot = { type: 'breakLand', t: 0, dur: .7 };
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
  const v = c.sim.f(S.victim), D = S.dir;
  if (S.t < FLY.air) {
    const d = (4.1 + Hm * .7) * port; target.copy(S.side).multiplyScalar(d).add(_a.set(v.x + D.x * 1.1, v.y + Hm * .62, v.z + D.z * 1.1)); look.set(v.x + D.x * .35, v.y + Hm * .5, v.z + D.z * .35);
    if (!S.cut) { S.cut = true; return 1; } return 1;   // locked beside them: the world does the moving
  }
  const d = (5.2 + Hm * .8) * port; target.copy(S.side).multiplyScalar(d).add(_a.set(D.x * .9, 1.5, D.z * .9)); look.set(D.x * .9, .95, D.z * .9); return .13;
}
