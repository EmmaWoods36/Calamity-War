// Calamity Sports: Basketball (v1.08 prototype) - one half court, one human vs one CPU, first to 7.
//
// Brief (Shun / Amber, 2026-12-10): 2K is the feel reference, Tekken Tag bowling the side-mode reference. Prove movement,
// dribble, layup / jumper, a timed release with clear feedback, contest, rebound or possession change, out-of-bounds reset,
// readable score and possession, a short win condition and an immediate rematch. Steady camera with defender, ball and
// hoop together. The ball is real physics: the shot's launch comes from where and when you released it, then it flies,
// hits rim and glass and either drops or doesn't. Nothing is a canned make.
//
// Rules shown in the game (and kept simple on purpose):
//   - First to 7. Inside the arc = 1 point, outside = 2.
//   - After a basket the other player checks the ball at the top of the key.
//   - After a steal or a defensive rebound, take it back past the arc before you can shoot.
//   - Ball or ball handler out of bounds: the other player's ball, checked at the top.
//
// Fighters reuse their approved rigs (same GLB, same height); sport movement is its own procedural set here, not the
// fighting locomotion. Weapons are hidden on court.
import * as THREE from 'three';
import { pixelRatioFor, applyShadows, sportsTier } from '../perf.js';
import { buildFighterModel, lookFor } from '../characters3d.js';
import { meshIndexReady, glbEntry, loadGLB, glbNow, attachGLB, updateGLB } from '../mesh3d.js';
import { POSES, applyPose, lerpPose } from '../poses.js';
import { makeSportsCam } from './sportscam.js';
import { setFits, fitOf, makeEnv, whoops, whoopsPose, placeWhoops, locomote, gait, frameTime, lastFrame, huff, huffPose, stepCourtLocs } from './common.js';
import { makeBallMesh } from './balls.js';
import { makeCrowd, makeVenueAudio, makeBreakInset } from './crowd.js';
import { AnimGraph, preloadFor, LIB } from '../animlib.js';
import { blockTex, textTex, pennant, bottle, towel, wallClock, exitSign, door, bench, sign } from './venue.js';
import { makeChaos } from './chaos.js';
import { makePowers, powerFor } from './powers.js';
import { makeForms, superKeys } from './forms.js';
import { applyTeamColor, TEAM_COLORS } from '../teamcolor.js';

// ------------------------------------------------------------------ court (meters; baseline at z = 0, court runs to +z)
const COURT = { halfW: 7.5, depth: 14, rimY: 3.05, rimZ: 1.575, rimR: .225, boardZ: 1.2, boardHalfW: .9, boardY0: 2.9, boardY1: 3.95, arcR: 6.0, laneHalfW: 2.45, ftZ: 5.8 };
const BALL_R = .12, G = 9.8, WIN = 7, FPS = 60, DT = 1 / FPS;
const STR_EN = {
  title: 'CALAMITY BASKETBALL', firstTo: 'FIRST TO {n}', rules: 'Inside the arc 1 · outside 2 · after a steal or defensive rebound, take it back past the arc',
  controls: 'WASD move · Shift drive · J hold & release to shoot (contest on D) · K crossover (steal on D) · E power (Kani meter full) · Esc pause',
  whistle: 'WHISTLE · BACKBOARD DOWN', restored: 'BACKBOARD REPLACED · SCORE UNCHANGED · PLAY ON', untouch: 'UNTOUCHABLE', loose: 'LOOSE BALL!',
  check: 'CHECK BALL', make: 'BUCKET!', makeTwo: 'FROM DEEP!', miss: 'MISS', steal: 'STEAL!', block: 'BLOCKED!', out: 'OUT OF BOUNDS', takeBack: 'TAKE IT BACK',
  perfect: 'PERFECT RELEASE', good: 'GOOD RELEASE', early: 'EARLY', late: 'LATE', tooHard: 'TOO HARD!', contested: 'CONTESTED', open: 'OPEN', rebound: 'REBOUND',
  pass: 'PASS', picked: 'PICKED OFF!', youBall: 'YOUR BALL', cpuBall: "CPU'S BALL", wins: '{name} WINS', score: '{a} – {b}', rematch: 'Rematch', exit: 'Sports Menu', paused: 'PAUSED', resume: 'Resume', restart: 'Restart',
  loading: 'LOADING {name}', howToPlay: 'How to Play', htpRules: 'Rules', htpKeyboard: 'Keyboard', htpPad: 'Controller', htpTouch: 'Touch', back: '← Back', cleared: 'CLEARED', you: 'YOU', cpu: 'CPU'
};
let S = STR_EN;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');

// ------------------------------------------------------------------ module state
let ctx = null;

import { setOutfit, setTexCap, closeGL } from '../mesh3d.js';
export function start(root, opts = {}) {
  stop();
  setOutfit('sports'); setFits(opts.fits);   // v1.28 fix: after stop() - stop() puts the fighting outfits back, so this used to be undone at once
  S = Object.assign({}, STR_EN, opts.strings || {});
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatioFor(sportsTier())); applyShadows(renderer, null, sportsTier());   // v1.27.10 performance tier
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  root.innerHTML = ''; root.classList.add('cwb-root'); root.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0a12'); scene.fog = new THREE.Fog('#0b0a12', 22, 40);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, .1, 80);
  buildArena(scene);
  const hud = makeHud(root);
  const ball = makeBall(scene);
  // v1.47 (Amber): 1v1 up to 5v5 and anything in between. The first name on each side is its captain; you control whoever has the ball
  const sidesIds = [opts.team1 && opts.team1.length ? opts.team1 : [opts.p1 || 'rai'], opts.team2 && opts.team2.length ? opts.team2 : [opts.p2 || 'goro']].map(t => t.slice(0, 5));
  const players = []; sidesIds.forEach((t, side) => t.forEach((id, k) => { const q = makePlayer(scene, id, side); q.idx = players.length; q.slot = k; q.team = side; players.push(q); }));
  if (players.length > 4) setTexCap(512); else setTexCap(1024);
  ctx = { root, renderer, scene, camera, hud, ball, players, opts, t: 0, acc: 0, last: performance.now(), keys: new Set(), pressed: new Set(), released: new Set(),
    score: [0, 0], poss: 0, phase: 'loading', phaseT: 0, msgQueue: [], raf: 0, needClear: false, lastTouch: 0, paused: false, over: false, camX: 0, userIdx: 0, sizes: sidesIds.map(t => t.length) };
  ctx.onKeyDown = e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;   // typing a name for the scoreboard
    const k = e.key.toLowerCase();
    // menus (pause / results) take Enter, Space and arrows themselves
    if ((ctx.paused || ctx.over) && ['enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'tab'].includes(k)) {
      if ((k === 'enter' || k === ' ') && !e.repeat && document.activeElement && document.activeElement.closest('.cwb-pause, .cwb-results')) { e.preventDefault(); document.activeElement.click(); }
      return;
    }
    if (e.repeat && k !== 'shift') return;
    if (ctx.audio) ctx.audio.resume();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'j', 'k', 'e', 'r', 'l', 'q', 'shift', 'escape', 'enter'].includes(k) && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (k === 'escape') { if (!ctx.over) togglePause(); return; }
    ctx.cam.key(k, true);
    if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !ctx.paused && !ctx.over) { ctx.cam.next(); return; }   // camera view
    if (!ctx.keys.has(k)) ctx.pressed.add(k); ctx.keys.add(k);
  };
  ctx.onKeyUp = e => { const k = e.key.toLowerCase(); ctx.cam.key(k, false); ctx.keys.delete(k); ctx.released.add(k); };
  ctx.onResize = () => resize();
  addEventListener('keydown', ctx.onKeyDown, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  ctx.cam = makeSportsCam({ sport: 'basketball', root: hud.root, canvas: renderer.domElement, room: [9.5, -1.4, 16.5, 19], roof: 6.4, S: () => S, me: () => user(), ball: () => ctx.ball.p, steer: true, fov: port => port ? 58 : 42,
    // POV: attacking you face the hoop, defending you face the ball handler
    look: (me, b, was) => { const own = holder() === me, tx = (own ? HOOP.x : b.x) - me.p.x, tz = (own ? HOOP.z : b.z) - me.p.z; return Math.hypot(tx, tz) > .9 ? Math.atan2(tx, tz) : was; },
    frame: (view, me, b, port) => view === 'bird'
      ? { pos: [b.x * .25, port ? 25 : 20, port ? 8.6 : 6.9], at: [b.x * .25, 0, port ? 6.4 : 4.9], fov: port ? 50 : 42 }
      : { pos: [me.p.x * .8 + 1.1, 2.5 + me.H * .2, Math.max(me.p.z, b.z) + (port ? 5.6 : 4.3)], at: [me.p.x * .7 + HOOP.x * .3, 1.45, Math.max(me.p.z, b.z) - 3.2], fov: port ? 62 : 46 } });
  resize();
  // load both rigs (labelled loading state, never a silent stand-in)
  hud.banner(fmt('loading', { name: players.map(p => p.name).join(' · ') }), 0);
  meshIndexReady.then(() => Promise.all(players.map(loadRig))).then(() => { if (!ctx) return; newGame(); ctx.forms.load(); });
  // whoever last touched the ball owns whatever it breaks
  // v1.17 (Shun): the stray ball -> break -> "!!" is told in three beats: the hit lands in a framed inset of the thing that
  // broke (the main camera stays on play), the crowd gasps and turns, and the !! rises over whoever touched it last.
  scene.userData.env.onBreak = (it, at) => {
    const pl = ctx.players[ctx.lastTouch] || user(); hud.clearRelease(); whoops(pl, hud.root, ctx.t);
    const p = at || it.mesh.getWorldPosition(new THREE.Vector3()), toCourt = new THREE.Vector3(-p.x * .6, 0, 7 - p.z).normalize();
    ctx.inset.show(p, p.clone().addScaledVector(toCourt, 3.4).add(new THREE.Vector3(0, .9, 0)), ctx.t);
    ctx.breaks = (ctx.breaks || 0) + 1; ctx.lastBreak = { kind: it.kind, state: it.state, t: ctx.t, by: ctx.lastTouch };
    if (ctx.audio) { ctx.audio.crash(); ctx.audio.gasp(); } ctx.crowd.react('gasp', p);
  };
  // crowd ON / OFF (setup screen): presentation only - the same court, rules and CPU either way
  ctx.crowd = makeCrowd(scene, bleacherSeats(), { on: opts.crowd !== false });
  ctx.audio = makeVenueAudio({ crowd: opts.crowd !== false, volume: opts.volume, mute: opts.mute });
  ctx.inset = makeBreakInset(hud.root);
  ctx.win = opts.firstTo || WIN;
  // v1.28 sports work order: team colours (palette slot, one rig each), powers with tells, a venue that breaks, crowd gags
  ctx.colors = (opts.colors || ['red', 'blue']).map((c, i) => TEAM_COLORS[c] ? c : i ? 'blue' : 'red');
  players.forEach(p => { p.teamCol = TEAM_COLORS[ctx.colors[p.side]]; p.ring.material.color.set(p.teamCol); });
  hud.teamColors(ctx.colors.map(c => TEAM_COLORS[c]));
  const powersOn = opts.powers !== false;
  ctx.chaos = makeChaos(scene, { root: hud.root, crowd: ctx.crowd, field: { x0: -COURT.halfW - 1.4, x1: COURT.halfW + 1.4, z0: -1, z1: COURT.depth + 1.6 }, athletes: players, demo: !!opts.demo,
    rate: powersOn ? (opts.demo === 'qa' ? 2.4 : 1) : 0, volume: opts.volume, mute: opts.mute, ground: '#7a5530', user: () => user(), onFan: n => fanGag(n) });
  if (!powersOn) hud.root.classList.add('cw-no-powers');
  ctx.powers = makePowers(scene, ctx.chaos, powerAdapter(), { on: powersOn, onUse: a => { stat('powers'); ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); } });
  ctx.forms = makeForms(scene, ctx.chaos, players, { on: powersOn, colourOf: a => ctx.colors[a.side], onUse: a => { stat('forms'); ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); } });   // v1.32.0
  sideProps(scene);
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}

export function stop() {
  setOutfit(null); setTexCap(1024);
  if (!ctx) return;
  cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKeyDown, true); removeEventListener('keyup', ctx.onKeyUp, true); removeEventListener('resize', ctx.onResize);
  if (ctx.audio) ctx.audio.stop();
  closeGL(ctx.renderer, ctx.scene); ctx.hud.root.remove(); ctx.root.classList.remove('cwb-root');
  ctx = null;
}
export function setStrings(o) { S = Object.assign({}, STR_EN, o || {}); if (ctx) ctx.hud.refresh(); }
export const debug = () => ctx;
// capture hook (tools/qa): stop real-time stepping and advance exactly n sim frames, then draw one frame, so a recorded
// clip plays at true game speed even on a slow machine. keys: the held keys for those frames.
export function debugAdvance(n, keys = [], draw = true) {   // draw=false: step only (fast search runs)
  if (!ctx) return null; ctx.manual = true;
  const held = new Set(keys.map(k => k.toLowerCase()));
  for (const k of held) if (!ctx.keys.has(k)) ctx.pressed.add(k);
  for (const k of ctx.keys) if (!held.has(k)) ctx.released.add(k);
  ctx.keys = held;
  for (let i = 0; i < n; i++) { if (ctx.phase !== 'loading' && ctx.phase !== 'pre') step(); ctx.pressed.clear(); ctx.released.clear(); }
  if (!draw) return { phase: ctx.phase };
  frameTime(n * DT); ctx.players.forEach(animate); if (!ctx.paused) ctx.players.forEach(p=>stepCourtLocs(p,n * DT)); ctx.powers.draw();
  const b = ctx.ball; b.mesh.position.copy(b.p); b.shadow.position.set(b.p.x, .006, b.p.z);
  venueFx(n * DT); updateCamera(); ctx.chaos.draw(n * DT, ctx.camera); drawScoreboard(); ctx.hud.update(n * DT); render();
  return { phase: ctx.phase, score: ctx.score.slice(), poss: ctx.poss, ball: b.state };
}

function resize() {
  const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight;
  ctx.renderer.setSize(w, h, false); ctx.renderer.domElement.style.width = '100%'; ctx.renderer.domElement.style.height = '100%';
  ctx.camera.aspect = w / h; ctx.camera.fov = w / h < 1 ? 58 : 42; ctx.camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ arena
// v1.10 arena after Amber's reference (assets/sports/reference/basketball_gym.png): polished maple, navy key with a
// dashed block line, black out-of-bounds band with a gold pinstripe, grey walls with a navy-and-gold stripe, navy pennants,
// navy bleachers, blue padded stanchion, rope net, steel trusses with panel lights and a centre-hung scoreboard.
const NAVY = '#1c2f6e', NAVY2 = '#142251', GOLD = '#c9a24a', WALL = '#8d9098';
function courtTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const g = c.getContext('2d');
  // texture spans x -9..9, z -1.5..16.5 (court plus a 1.5 m black band all round)
  const X = x => (x + 9) / 18 * 2048, Z = z => (z + 1.5) / 18 * 2048, M = v => v / 18 * 2048;
  g.fillStyle = '#0c0c10'; g.fillRect(0, 0, 2048, 2048);
  g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(X(-8.6), Z(-1.1), M(17.2), M(17.4));
  // maple boards: long planks with staggered joints and grain
  const x0 = X(-7.5), x1 = X(7.5), z0 = Z(0), z1 = Z(14 + .6);
  g.fillStyle = '#b97a42'; g.fillRect(x0, z0, x1 - x0, z1 - z0);
  for (let i = 0; x0 + i * 22 < x1; i++) {
    const xx = x0 + i * 22;
    for (let z = z0 - ((i * 97) % 220), n = 0; z < z1; n++) {
      const L = 200 + ((i * 7 + n * 13) % 5) * 30, tone = ((i * 53 + n * 29) % 17) - 8;
      g.fillStyle = `rgb(${190 + tone},${128 + tone},${70 + tone})`; g.fillRect(xx, Math.max(z0, z), 21, Math.min(z1, z + L) - Math.max(z0, z));
      g.fillStyle = 'rgba(70,36,12,.45)'; if (z > z0) g.fillRect(xx, z, 21, 1.5);
      z += L;
    }
    g.fillStyle = 'rgba(70,36,12,.3)'; g.fillRect(xx + 21, z0, 1, z1 - z0);
  }
  g.globalAlpha = .07; for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#3a1c06' : '#fff6dc'; g.fillRect(x0 + Math.random() * (x1 - x0), z0 + Math.random() * (z1 - z0), 1 + Math.random() * 2, 8 + Math.random() * 60); } g.globalAlpha = 1;
  // navy key
  g.fillStyle = NAVY; g.fillRect(X(-COURT.laneHalfW), Z(0), M(COURT.laneHalfW * 2), M(COURT.ftZ));
  g.strokeStyle = '#f4efe6'; g.lineWidth = 7;
  g.strokeRect(X(-COURT.laneHalfW), Z(0), M(COURT.laneHalfW * 2), M(COURT.ftZ));
  g.beginPath(); g.arc(X(0), Z(COURT.ftZ), M(1.8), 0, Math.PI); g.stroke();
  g.setLineDash([26, 22]); g.beginPath(); g.arc(X(0), Z(COURT.ftZ), M(1.8), Math.PI, 0); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(X(0), Z(COURT.rimZ), M(1.25), 0, Math.PI); g.stroke();                       // restricted area
  // the arc with straight corners
  const cz = COURT.rimZ, r = COURT.arcR, sx = 6.6, cornerZ = cz + Math.sqrt(Math.max(0, r * r - sx * sx));
  g.beginPath(); g.moveTo(X(-sx), Z(0)); g.lineTo(X(-sx), Z(cornerZ));
  g.arc(X(0), Z(cz), M(r), Math.atan2(cornerZ - cz, -sx), Math.atan2(cornerZ - cz, sx), true); g.lineTo(X(sx), Z(0)); g.stroke();
  g.lineWidth = 8; g.strokeRect(X(-7.5), Z(0), M(15), M(14));
  // centre circle at half court, black with a gold edge
  g.fillStyle = '#121216'; g.beginPath(); g.arc(X(0), Z(14), M(1.8), Math.PI, 0); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.arc(X(0), Z(14), M(1.8), Math.PI, 0); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function bannerTex(label) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = NAVY2; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 200); g.lineTo(64, 250); g.lineTo(0, 200); g.closePath(); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 8; g.beginPath(); g.moveTo(8, 168); g.lineTo(64, 214); g.lineTo(120, 168); g.stroke();
  g.lineWidth = 4; g.strokeRect(10, 10, 108, 150);
  if (label) { g.fillStyle = GOLD; g.font = '700 30px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.fillText(label, 64, 96); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ropeNet() {
  // a real 3D net: 12 cords from the rim zig-zag down to a narrower ring, crossing their neighbours (diamond mesh)
  const pts = [], N = 12, rows = 4, top = COURT.rimR - .01, bot = COURT.rimR * .58, h = .42;
  for (let i = 0; i < N; i++) for (let r = 0; r < rows; r++) {
    const a0 = (i + (r % 2) * .5) / N * Math.PI * 2, a1 = (i + ((r + 1) % 2) * .5) / N * Math.PI * 2;
    const rr0 = top + (bot - top) * (r / rows), rr1 = top + (bot - top) * ((r + 1) / rows), y0 = -h * r / rows, y1 = -h * (r + 1) / rows;
    pts.push(new THREE.Vector3(Math.cos(a0) * rr0, y0, Math.sin(a0) * rr0), new THREE.Vector3(Math.cos(a1) * rr1, y1, Math.sin(a1) * rr1));
    const a2 = (i + 1 + (r % 2) * .5) / N * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a2) * rr0, y0, Math.sin(a2) * rr0), new THREE.Vector3(Math.cos(a1) * rr1, y1, Math.sin(a1) * rr1));
  }
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#f6f4ee', roughness: .9 });
  for (let k = 0; k < pts.length; k += 2) {
    const a = pts[k], b = pts[k + 1], len = a.distanceTo(b);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, len, 4), mat);
    cyl.position.copy(a).add(b).multiplyScalar(.5); cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(cyl);
  }
  return g;
}
function buildArena(scene) {
  const env = scene.userData.env = makeEnv(scene);
  scene.background = new THREE.Color('#15161c'); scene.fog = new THREE.Fog('#15161c', 30, 60);
  scene.add(new THREE.HemisphereLight('#f2efe8', '#2a2630', 1.0));
  const key = new THREE.DirectionalLight('#fff6ea', 1.9); key.position.set(4, 14, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 }); scene.add(key);
  // the ceiling panels light the floor: a few warm spots give the polished maple its glints
  [[-4, 4], [4, 4], [-4, 11], [4, 11], [0, 7.5]].forEach(([x, z]) => { const sp = new THREE.SpotLight('#fff3df', 9, 22, .7, .6, 1.3); sp.position.set(x, 11, z); sp.target.position.set(x, 0, z); scene.add(sp, sp.target); });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: .32, metalness: .02 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 7.5); floor.receiveShadow = true; scene.add(floor);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: .4 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -.01, 8); outer.receiveShadow = true; scene.add(outer);
  // walls: grey panels, navy band with gold trim, navy wall pads behind the baseline
  const wallTex = blockTex(WALL); wallTex.repeat.set(10, 3);   // v1.20 painted block walls instead of flat grey
  const wallM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: wallTex, roughness: .85 }), navyM = new THREE.MeshStandardMaterial({ color: NAVY, roughness: .7 }), goldM = new THREE.MeshStandardMaterial({ color: GOLD, metalness: .5, roughness: .4, emissive: '#3a2a08' });
  const wall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w, .9), navyM); band.position.set(x, 3.6, z); band.rotation.y = ry; band.translateZ(.01); scene.add(band);
    [3.1, 4.1].forEach(yy => { const tr = new THREE.Mesh(new THREE.PlaneGeometry(w, .08), goldM); tr.position.set(x, yy, z); tr.rotation.y = ry; tr.translateZ(.02); scene.add(tr); }); };
  wall(40, 12, 0, 6, -3.2, 0); wall(40, 12, -13, 6, 8, Math.PI / 2); wall(40, 12, 13, 6, 8, -Math.PI / 2);
  for (let x = -9; x <= 9; x += 2.25) { const pad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, .18), navyM); pad.position.set(x, 1.1, -3.05); scene.add(pad); }
  const bt = bannerTex('CW'); for (let x = -10; x <= 10; x += 5) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), new THREE.MeshStandardMaterial({ map: bt, transparent: true, roughness: .8 })); b.position.set(x, 7.2, -3.15); scene.add(b); }
  // bleachers along the right side: navy seat rows on grey steps, a rail at the front
  const seatM = new THREE.MeshStandardMaterial({ color: NAVY, roughness: .55 }), stepM = new THREE.MeshStandardMaterial({ color: '#6e7079', roughness: .9 });
  for (let k = 0; k < 7; k++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, .45, 26), stepM); step.position.set(10 + k * 1.1, .22 + k * .45, 9); scene.add(step);
    const seats = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, 25), seatM); seats.position.set(9.85 + k * 1.1, .62 + k * .45, 9); scene.add(seats);
  }
  // v1.17 a second, smaller stand on the camera side of the gym (left wall, under the windows), so a crowd is in shot
  for (let k = 0; k < 3; k++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.0, .45, 15.5), stepM); step.position.set(-10.35 - k, .22 + k * .45, 8.2); scene.add(step);
    const seats = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, 15), seatM); seats.position.set(-10.2 - k, .62 + k * .45, 8.2); scene.add(seats);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, 26), new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: .7, roughness: .3 })); rail.position.set(9.2, 1.05, 9); scene.add(rail);
  // v1.17 courtside LED boards along the front of the bleachers: glass screens that crack, then go out, and stay broken
  const ledTex = bannerTex('CW');
  for (let z = .4; z <= 17; z += 2.2) { const led = new THREE.Mesh(new THREE.BoxGeometry(.08, .55, 2.05), new THREE.MeshStandardMaterial({ color: '#10141c', emissive: z % 4.4 < 2.2 ? '#c8302c' : '#2a58c8', emissiveIntensity: .55, emissiveMap: ledTex, roughness: .3 }));
    led.position.set(9.0, .42, z); scene.add(led); env.glass(led, { min: 5.5, hp: 2 }); }
  // sideline: navy folding chairs, scorer's table, a rack of balls
  const chairM = new THREE.MeshStandardMaterial({ color: '#2a4ab0', roughness: .5 });
  for (let k = 0; k < 8; k++) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.45, .9, .45), chairM); ch.position.set(-9.2, .45, 4 + k * .7); ch.castShadow = true; scene.add(ch); env.prop(ch, { mass: .6 }); }
  const table = new THREE.Mesh(new THREE.BoxGeometry(.8, .8, 3.2), new THREE.MeshStandardMaterial({ color: '#202228', roughness: .6 })); table.position.set(-9.4, .4, 11.5); scene.add(table);
  const tstripe = new THREE.Mesh(new THREE.BoxGeometry(.82, .1, 3.22), goldM); tstripe.position.set(-9.4, .6, 11.5); scene.add(tstripe);
  for (let k = 0; k < 6; k++) { const bb = makeBallMesh('basketball', .12, 16); bb.position.set(-9.1 + (k % 3) * .26, .9 + Math.floor(k / 3) * .26, 1.3); scene.add(bb); env.prop(bb, { mass: .25 }); }
  // the scorer's monitors are glass too
  for (let k = 0; k < 3; k++) { const mon = new THREE.Mesh(new THREE.BoxGeometry(.05, .32, .5), new THREE.MeshStandardMaterial({ color: '#3a6ad0', emissive: '#1a3a90', emissiveIntensity: .8 })); mon.position.set(-9.3, .98, 10.6 + k * .9); scene.add(mon); env.glass(mon, { min: 5, hp: 1 }); }
  // ceiling: dark trusses, rows of panel lights, a centre-hung scoreboard
  const trussM = new THREE.MeshStandardMaterial({ color: '#23252b', metalness: .6, roughness: .5 });
  for (let z = -2; z <= 20; z += 4) { const tb = new THREE.Mesh(new THREE.BoxGeometry(30, .3, .3), trussM); tb.position.set(0, 12.5, z); scene.add(tb); }
  const panelM = new THREE.MeshBasicMaterial({ color: '#fff8ea' });
  for (let x = -9; x <= 9; x += 4.5) for (let z = 0; z <= 16; z += 4) { const pl = new THREE.Mesh(new THREE.BoxGeometry(1.4, .12, .5), panelM.clone()); pl.position.set(x, 12.2, z); scene.add(pl); env.light(pl, { min: 7, hp: 1 }); }
  // high windows along the left wall (like the gym in Amber's painting): glass that cracks, then shatters, and stays broken
  const winM = new THREE.MeshStandardMaterial({ color: '#7fa6d8', emissive: '#4a6a9a', emissiveIntensity: .6, transparent: true, opacity: .85, roughness: .1 });
  for (let z = -1; z <= 17; z += 2.4) { const w = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.3, 2.1), winM.clone()); w.position.set(-12.95, 5.6, z); scene.add(w); env.glass(w, { min: 6.5, hp: 2 });
    const fr = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.42, .08), new THREE.MeshStandardMaterial({ color: '#2a2c32' })); fr.position.set(-12.9, 5.6, z + 1.09); scene.add(fr); }
  const sbG = new THREE.Group(); sbG.position.set(0, 9.6, 8);
  const sbBody = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.5, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#111216', metalness: .4, roughness: .5 })); sbG.add(sbBody);
  const sbRing = new THREE.Mesh(new THREE.TorusGeometry(1.8, .04, 6, 8), goldM); sbRing.rotation.x = Math.PI / 2; sbRing.position.y = .7; sbG.add(sbRing);
  const sbCanvas = document.createElement('canvas'); sbCanvas.width = 512; sbCanvas.height = 192; const sbTex = new THREE.CanvasTexture(sbCanvas); sbTex.colorSpace = THREE.SRGBColorSpace;
  for (let k = 0; k < 8; k++) { const face = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .75), new THREE.MeshBasicMaterial({ map: sbTex })); const a = k / 8 * Math.PI * 2 + Math.PI / 8; face.position.set(Math.sin(a) * 1.66, 0, Math.cos(a) * 1.66); face.rotation.y = a; face.rotation.x = -.13; sbG.add(face); }
  scene.add(sbG); scene.userData.scoreboard = { canvas: sbCanvas, tex: sbTex, last: '' };
  // the hoop: blue padded stanchion base, gold-trimmed arm, glass with a white frame and box, orange rim, rope net
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.6), navyM); pad.position.set(0, .65, -1.6); pad.castShadow = true; scene.add(pad);
  const padTrim = new THREE.Mesh(new THREE.BoxGeometry(1.32, .08, 1.62), goldM); padTrim.position.set(0, 1.0, -1.6); scene.add(padTrim);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.35, 2.6, .35), navyM); post.position.set(0, 2.6, -1.6); post.castShadow = true; scene.add(post);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.28, .28, 2.9), new THREE.MeshStandardMaterial({ color: '#e8e8ec', roughness: .5 })); arm.position.set(0, 3.75, -.2); arm.rotation.x = -.12; arm.castShadow = true; scene.add(arm);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(COURT.boardHalfW * 2, COURT.boardY1 - COURT.boardY0),
    new THREE.MeshBasicMaterial({ color: '#cfe0f0', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(0, (COURT.boardY0 + COURT.boardY1) / 2, COURT.boardZ); scene.add(glass); scene.userData.glass = glass;
  const frameM = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: .4 });
  const W2 = COURT.boardHalfW * 2, H2 = COURT.boardY1 - COURT.boardY0, cy = (COURT.boardY0 + COURT.boardY1) / 2;
  [[W2 + .06, .06, 0, H2 / 2], [W2 + .06, .06, 0, -H2 / 2], [.06, H2, -W2 / 2, 0], [.06, H2, W2 / 2, 0]].forEach(([w, h, x, y]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), frameM); f.position.set(x, cy + y, COURT.boardZ); scene.add(f); });
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(.59, .45)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
  box.position.set(0, COURT.rimY + .2, COURT.boardZ + .03); scene.add(box);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(COURT.rimR, .012, 8, 40), new THREE.MeshStandardMaterial({ color: '#ff5a1a', metalness: .4, roughness: .35, emissive: '#5a1400' }));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, COURT.rimY, COURT.rimZ); rim.castShadow = true; scene.add(rim); scene.userData.rim = rim;
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(.12, .04, COURT.rimZ - COURT.boardZ), rim.material); bracket.position.set(0, COURT.rimY, (COURT.rimZ - COURT.rimR + COURT.boardZ) / 2); scene.add(bracket);
  const net = ropeNet(); net.position.set(0, COURT.rimY, COURT.rimZ); scene.add(net);
  scene.userData.net = net;
  dressGym(scene, goldM);
}
// v1.20 detail pass: championship pennants high on the back wall, the event name painted on the wall band, a wall clock,
// exit signs and double doors, a shot-clock-style unit over the backboard, team benches with towels and water bottles,
// a water cooler, a mop bucket in the corner, wall-mounted fire extinguisher boxes, cables under the scorer's table
function dressGym(scene, goldM) {
  const navy = NAVY, red = '#8a1e1e';
  [['CALAMITY', 'CHAMPIONS'], ['BADGE', 'TRIALS'], ['SUPER', 'SPORTS'], ['CALAMITY', 'CUP'], ['HALL OF', 'FAME']].forEach((t, k) => pennant(scene, t, new THREE.Vector3(-9 + k * 4.5, 9.4, -3.15), 0, k % 2 ? red : navy, GOLD));
  sign(scene, 'CALAMITY SPORTS', new THREE.Vector3(12.97, 3.6, 8), -Math.PI / 2, 9, .8, { bg: navy, fg: GOLD, size: .7 });
  sign(scene, 'HOME OF THE BADGE TRIALS', new THREE.Vector3(-12.97, 3.6, 8), Math.PI / 2, 9, .8, { bg: navy, fg: GOLD, size: .62 });
  wallClock(scene, new THREE.Vector3(-6.5, 5.2, -3.17), 0);
  door(scene, new THREE.Vector3(-11.2, 0, -3.15), 0); exitSign(scene, new THREE.Vector3(-11.2, 2.75, -3.14), 0);
  door(scene, new THREE.Vector3(11.2, 0, -3.15), 0); exitSign(scene, new THREE.Vector3(11.2, 2.75, -3.14), 0);
  // shot clock on top of the backboard
  const sc = new THREE.Mesh(new THREE.BoxGeometry(.9, .32, .14), new THREE.MeshStandardMaterial({ color: '#111216', roughness: .5 })); sc.position.set(0, COURT.boardY1 + .24, COURT.boardZ - .05); scene.add(sc);
  const scFace = new THREE.Mesh(new THREE.PlaneGeometry(.8, .24), new THREE.MeshBasicMaterial({ map: textTex('24', { w: 256, h: 80, bg: '#05060a', fg: '#ff3a2a', size: .9 }), toneMapped: false })); scFace.position.set(0, COURT.boardY1 + .24, COURT.boardZ + .025); scene.add(scFace);
  // team benches at the far baseline corners (in front of the wall pads), towels, bottles, a cooler
  [[-6.6, red], [6.6, navy]].forEach(([x, col]) => { bench(scene, new THREE.Vector3(x, 0, -2.4), 0, 3, col);
    towel(scene, new THREE.Vector3(x - .8, .52, -2.4), 0); towel(scene, new THREE.Vector3(x + .5, .52, -2.4), 0, '#e8e2d6');
    for (let k = 0; k < 3; k++) bottle(scene, new THREE.Vector3(x - 1.1 + k * .9, 0, -1.95), k % 2 ? '#f2f2ee' : col === red ? '#e05a3a' : '#3a8ae0'); });
  const cooler = new THREE.Group(); const cb = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .5, 14), new THREE.MeshStandardMaterial({ color: '#e8742a', roughness: .5 })); cb.position.y = .55;
  const cl = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .08, 14), new THREE.MeshStandardMaterial({ color: '#f2f2ee' })); cl.position.y = .84; const st = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .5), new THREE.MeshStandardMaterial({ color: '#2a2c32' })); st.position.y = .15;
  cooler.add(cb, cl, st); cooler.position.set(-4.6, 0, -2.5); scene.add(cooler);
  // mop bucket and extinguisher boxes
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(.22, .18, .35, 12), new THREE.MeshStandardMaterial({ color: '#e8c02a', roughness: .5 })); mb.position.set(-12.4, .18, -2.6); scene.add(mb);
  const mop = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.4, 5), new THREE.MeshStandardMaterial({ color: '#8a6a4a' })); mop.position.set(-12.35, .8, -2.55); mop.rotation.z = .15; scene.add(mop);
  [[-12.95, 1.4, 2], [12.95, 1.4, 14]].forEach(([x, y, z]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.12, .7, .4), new THREE.MeshStandardMaterial({ color: '#c8201a', roughness: .4 })); b.position.set(x, y, z); scene.add(b); });
}
// v1.17 spectators sit on the seat rows of both stands (gaps left, so it reads as a real crowd, not a wall)
function bleacherSeats() {
  const seats = []; let k2 = 0;
  for (let k = 0; k < 7; k++) for (let z = -2.6; z <= 21.4; z += .62) { k2++; if ((k2 * 37 + k * 11) % 9 < 2) continue; seats.push({ x: 9.85 + k * 1.1 + (k2 % 3 - 1) * .05, y: .795 + k * .45, z: z + ((k2 * 13) % 5 - 2) * .04, yaw: -Math.PI / 2 }); }
  for (let k = 0; k < 3; k++) for (let z = .8; z <= 15.6; z += .62) { k2++; if ((k2 * 29 + k * 7) % 9 < 2) continue; seats.push({ x: -10.2 - k + (k2 % 3 - 1) * .05, y: .795 + k * .45, z: z + ((k2 * 11) % 5 - 2) * .04, yaw: Math.PI / 2 }); }
  return seats;
}
// net swish / sway, rim shiver, glass wobble; bodies pushing through the sideline furniture
function venueFx(dt) {
  if (ctx.crowd) ctx.crowd.update(dt);
  const u = ctx.scene.userData, net = u.net, n = ctx.netFx, r = ctx.rimFx, bd = ctx.boardFx;
  if (net) {
    if (n && n.t < 1.6) { n.t += dt; const e = Math.exp(-n.t * 4.5), w = Math.sin(n.t * 18);
      net.scale.set(1 - .12 * n.k * e, 1 + .38 * n.k * e * (1 + w * .25), 1 - .12 * n.k * e); net.rotation.y = .35 * n.k * e * Math.sin(n.t * 11);
      net.position.set(n.sx * e * w, COURT.rimY, COURT.rimZ + n.sz * e * w); }
    else { net.scale.set(1, 1, 1); net.rotation.y = 0; net.position.set(0, COURT.rimY, COURT.rimZ); }
  }
  if (u.rim) { if (r && r.t < .5) { r.t += dt; u.rim.position.y = COURT.rimY + Math.sin(r.t * 70) * .012 * r.k * Math.exp(-r.t * 9); } else u.rim.position.y = COURT.rimY; }
  if (u.glass) { if (bd && bd.t < .5) { bd.t += dt; u.glass.position.z = COURT.boardZ - Math.sin(bd.t * 50) * .01 * bd.k * Math.exp(-bd.t * 8); } }
  const env = u.env; if (env) { ctx.players.forEach(p => env.push(p.p, .3, p.v)); env.update(dt); }
}
// the hanging scoreboard shows the live score
function drawScoreboard() {
  const sb = ctx.scene.userData.scoreboard; if (!sb) return;
  const key = ctx.score.join('-') + ctx.players.map(p => p.name).join(); if (key === sb.last) return; sb.last = key;
  const g = sb.canvas.getContext('2d'); g.fillStyle = '#05060a'; g.fillRect(0, 0, 512, 192);
  g.fillStyle = '#ff4a3a'; g.font = '700 40px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(ctx.players[0].name.slice(0, 8), 18, 56);
  g.fillStyle = '#4a8cff'; g.textAlign = 'right'; g.fillText(ctx.players[1].name.slice(0, 8), 494, 56);
  g.fillStyle = '#ffd24a'; g.font = '800 96px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(ctx.score[0]), 110, 164); g.fillText(String(ctx.score[1]), 402, 164);
  g.fillStyle = '#f2ebe0'; g.font = '700 30px system-ui, sans-serif'; g.fillText('CALAMITY', 256, 120);
  sb.tex.needsUpdate = true;
}
function makeBall(scene) {
  const m = makeBallMesh('basketball', BALL_R);
  scene.add(m);
  // possession ring stays under the handler, the shadow disc under the ball keeps its height readable
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.1, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .006; scene.add(shadow);
  return { mesh: m, shadow, p: new THREE.Vector3(0, 1, 8), v: new THREE.Vector3(), state: 'held', holder: 0, spin: new THREE.Vector3(), flight: null, rimHits: 0, lastY: 0 };
}

// ------------------------------------------------------------------ players
function makePlayer(scene, id, side) {
  const L = lookFor(id); const model = buildFighterModel(id, 0); model.visible = false; scene.add(model);
  const H = (L.h || 170) / 100;
  // size changes the game without deciding it: taller = higher release and reach, but slower feet and first step
  const k = THREE.MathUtils.clamp((H - 1.6) / .9, -.4, 1);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .52, 40), new THREE.MeshBasicMaterial({ color: side === 0 ? '#ff4a3a' : '#4a8cff', transparent: true, opacity: .8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .012; scene.add(ring);
  const name = (L.name || id).toUpperCase ? String(L.name || id).toUpperCase() : id;
  return { id, side, model, H, L, name: (id.startsWith('danpen_') ? id.slice(7) : id.replace(/_.*/, '')).toUpperCase(), ring,
    speed: 3.6 * (1 - k * .16), drive: 5.7 * (1 - k * .14), accel: 22 * (1 - k * .2), reach: H * 1.28 + .2 * (1 + k), jumpV: 3.9 - k * .45,
    p: new THREE.Vector3(side ? .6 : -.6, 0, 8), v: new THREE.Vector3(), yaw: Math.PI, y: 0, vy: 0, state: 'idle', t: 0, dribT: Math.random(),
    shot: null, stealCD: 0, crossT: 0, contestT: 0, ai: { t: 0, target: new THREE.Vector3(), plan: null, react: 0 }, pose: lerpPose(POSES.stance, POSES.stance, 0), ready: false };
}
function loadRig(pl) {
  const gid = pl.glbId = fitOf(pl.id, pl.side) || pl.id, e = glbEntry(gid);
  if (!e) { pl.ready = true; pl.noRig = true; pl.model.visible = true; return Promise.resolve(); }   // labelled below
  return Promise.all([loadGLB(gid, e, 10), preloadFor('sports_basketball').catch(() => {})]).then(([g]) => { attachGLB(pl.model, g, e, pl.H); hideWeapons(pl); if (ctx && ctx.colors && gid === pl.id) pl.teamMask = applyTeamColor(pl.model, pl.id, ctx.colors[pl.side]); pl.bg = new AnimGraph(pl.model, 'sports_basketball', {}); pl.ready = true; pl.model.visible = true; })
    .catch(err => { console.error('[CWB] rig failed', pl.id, err); pl.ready = true; pl.noRig = true; pl.model.visible = true; });
}
function hideWeapons(pl) {
  const rig = pl.model.userData.rig; [...(rig.weapons || []), ...(rig.sheathed || [])].forEach(w => { w.visible = false; w.traverse(o => o.visible = false); });
  pl.model.traverse(o => { if (/weapon|blade|club|sword|staff|scythe|gun/i.test(o.name || '')) o.visible = false; });
}
function handWorld(pl, side = 'R', out = new THREE.Vector3()) {
  const G2 = pl.model.userData.glb; const b = G2 && G2.B && G2.B['hand' + side];
  (b || pl.model.userData.rig.all['hand' + side]).getWorldPosition(out); return out;
}

// ------------------------------------------------------------------ v1.47 teams
const user = () => ctx.players[ctx.userIdx] || ctx.players[0];
const holder = () => ctx.ball.state === 'held' ? ctx.players[ctx.ball.holder] : null;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const matesOf = pl => ctx.players.filter(q => q.side === pl.side && q !== pl), foesOf = pl => ctx.players.filter(q => q.side !== pl.side);
const nearest = (list, p) => list.reduce((m, q) => !m || flat(q.p, p) < flat(m.p, p) ? q : m, null);
const teamName = i => { const t = ctx.players.filter(p => p.side === i); return t.length > 1 ? t[0].name + ' +' + (t.length - 1) : t[0].name; };
function setUser(pl) { if (!pl || pl.side !== 0 || pl.idx === ctx.userIdx) return; ctx.userIdx = pl.idx; ctx.hud.meter(-1); ctx.pressed.clear(); }
// the opponent that matters to this player: with the ball or attacking, whoever is closest; defending, the one they guard
function foeOf(pl) { const h = holder(); if (h && h.side !== pl.side && pl !== user()) return (pl.mark && ctx.players[pl.mark.idx]) || h; return h && h.side !== pl.side ? h : nearest(foesOf(pl), pl.p); }
// man to man: somebody always takes the ball, everybody else the nearest free attacker, leftovers protect the rim
function assignMarks(def) {
  const D = ctx.players.filter(p => p.side === def), h = holder(), A = ctx.players.filter(p => p.side !== def).sort((a, b) => (b === h) - (a === h) || distToHoop(a.p) - distToHoop(b.p)), free = new Set(D);
  for (const a of A) { let best = null, bd = 1e9; for (const d of free) { const c = flat(d.p, a.p) - (d.mark === a ? 1.6 : 0) + (d === user() && !ctx.opts.demo ? .8 : 0); if (c < bd) { bd = c; best = d; } } if (!best) break; best.mark = a; best.help = false; free.delete(best); }
  free.forEach(d => { d.mark = h || A[0]; d.help = true; });
}
// where attackers without the ball stand: wings, corners and the top, whichever is free and not on top of a mate
const SPOTS = [[-5.2, 6.8], [5.2, 6.8], [-6.5, 2.1], [6.5, 2.1], [0, 9.3], [-2.9, 3.2], [2.9, 3.2]];
function layout(o, d, first) {   // o has the ball at the top, everyone else on their spots, defenders between their man and the hoop
  const all = [o, ...matesOf(o)], defs = [d, ...matesOf(d)];
  all.forEach((q, i) => { const s = i ? SPOTS[(i - 1) % 4] : [-.5, 9.4]; q.p.set(s[0], 0, s[1]); q.spot = i ? (i - 1) % 4 : 4; });
  defs.forEach((q, i) => { const a = all[Math.min(i, all.length - 1)], k = i ? .74 : .78; if (i === 0) q.p.set(.45, 0, 7.5); else if (i < all.length) q.p.set(a.p.x * k, 0, HOOP.z + (a.p.z - HOOP.z) * k); else q.p.set((i % 2 ? -1 : 1) * 1.4, 0, 3.4 + (i - all.length) * .9); q.mark = a; q.help = i >= all.length; });
}
// a chest pass to a mate: the way you hold the stick picks who, otherwise the most open one. A hand in the lane takes it
function pass(pl, ix = 0, iz = 0) {
  const M = matesOf(pl), b = ctx.ball; if (!M.length || holder() !== pl || pl.y > .5) return false;
  const m = Math.hypot(ix, iz), open = q => Math.min(...foesOf(pl).map(f => flat(f.p, q.p)), 4);
  const score = q => { const dx = q.p.x - pl.p.x, dz = q.p.z - pl.p.z, L = Math.hypot(dx, dz) || 1; return (m > .3 ? (dx * ix + dz * iz) / L / m * 5 : 0) + open(q) - L * .08; };
  const to = M.reduce((a, q) => !a || score(q) > score(a) ? q : a, null); if (pl.shot) { pl.shot = null; if (pl === user()) ctx.hud.meter(-1); } pl.state = 'idle';
  handWorld(pl, 'R', b.p); const L = flat(pl.p, to.p);
  b.state = 'pass'; b.flight = null; b.pass = { from: pl.idx, to: to.idx, t: 0, T: THREE.MathUtils.clamp(L / 12, .2, .75), p0: b.p.clone(), arc: .12 + L * .035, tried: new Set() }; pl.passT = .32; pl.yaw = Math.atan2(to.p.x - pl.p.x, to.p.z - pl.p.z);
  stat('passes'); if (ctx.audio) ctx.audio.bounce(.3); ctx.passes = (ctx.passes || 0) + 1; if (pl.side === 0 && !ctx.opts.demo) setUser(to); return true;
}
function passStep(b) {
  const q = b.pass, to = ctx.players[q.to]; q.t += DT; const u = Math.min(1, q.t / q.T), ty = to.y + to.H * .68;
  const nx = q.p0.x + (to.p.x - q.p0.x) * u, nz = q.p0.z + (to.p.z - q.p0.z) * u; b.v.set((nx - b.p.x) / DT, 0, (nz - b.p.z) / DT); b.p.set(nx, q.p0.y + (ty - q.p0.y) * u + Math.sin(u * Math.PI) * q.arc, nz);
  if (u > .15 && u < .9) for (const f of foesOf(to)) if (!q.tried.has(f) && flat(f.p, b.p) < .62 && b.p.y < f.y + f.reach) { q.tried.add(f); if (Math.random() < (f === user() ? .55 : .32)) { stat('picks'); ctx.hud.flash(fmt('picked'), f.side); gainPossession(f, 'steal'); return; } }
  if (u >= 1) gainPossession(to, 'pass');
}

// ------------------------------------------------------------------ game flow
function newGame() {
  ctx.players.forEach(p => { p.celebrating = false; });
  ctx.score = [0, 0]; ctx.over = false; ctx.hud.hideResults(); ctx.hud.setScore(ctx.score, ctx.players);
  // rematch = a fresh venue: glass, lights, furniture, floor, backboard, props, meters, powers, ball
  ctx.scene.userData.env.reset(); ctx.forms.reset(); ctx.chaos.reset(); ctx.powers.reset(); restoreBoard(true); ctx.players.forEach(p => { p.slowT = p.snapT = p.untouchT = 0; });
  ctx.hud.refresh(); ctx.hud.banner(fmt('title'), 1.6, fmt('firstTo', { n: ctx.win }));
  setTimeout(() => ctx && ctx.hud.toast(fmt('rules'), 3.5), 900);
  ctx.userIdx = 0; checkBall(Math.random() < .5 ? 0 : 1, true);
}
function checkBall(side, first) {
  const T = i => ctx.players.filter(p => p.side === i), pick = i => i === 0 ? user() : T(1)[Math.floor(Math.random() * T(1).length)], o = pick(side), d = pick(1 - side);
  ctx.players.forEach(p => { p.v.set(0, 0, 0); p.y = 0; p.vy = 0; p.state = 'idle'; p.shot = null; p.passT = 0; }); layout(o, d, first);
  ctx.poss = side; ctx.needClear = false; ctx.lastTouch = o.idx;
  const b = ctx.ball; b.pass = null; b.state = 'held'; b.holder = o.idx; b.flight = null; b.strayed = b.flinched = false; b.mesh.visible = true;
  ctx.phase = 'check'; ctx.phaseT = first ? -1.2 : 0; ctx.possAt = ctx.t + 1;
  ctx.hud.banner(fmt('check'), 1.1, side === 0 ? fmt('youBall') : fmt('cpuBall'));
}
function gainPossession(who, why) {
  if (who.side !== ctx.poss || why !== 'pass') ctx.possAt = ctx.t;
  const side = who.side, changed = side !== ctx.poss; if (changed && ctx.pops && ctx.lastPopT != null && ctx.t - ctx.lastPopT < 3) stat('powerTurnovers'); ctx.poss = side; ctx.lastTouch = who.idx;
  const b = ctx.ball; b.state = 'held'; b.holder = who.idx; b.flight = null; b.pass = null; b.v.set(0, 0, 0); if (side === 0 && !ctx.opts.demo) setUser(who); if (changed) { assignMarks(1 - side); ctx.players.forEach(p => { p.ai.plan = null; }); }
  // a defensive rebound or steal has to be taken back past the arc before it can be shot
  if (changed && (why === 'steal' || why === 'rebound')) { ctx.needClear = true; ctx.hud.toast(fmt('takeBack'), 1.6); }
  if (why === 'rebound') ctx.hud.flash(fmt('rebound'), side);
}
function scored(side, pts) {
  ctx.score[side] += pts;
  ctx.players.forEach(p => ctx.chaos.gain(p, p.side === side ? 8 : 18));
  ctx.hud.flash(pts === 2 ? fmt('makeTwo') : fmt('make'), side, pts);
  if (ctx.audio) ctx.audio.cheer(pts === 2 ? 1 : .7); ctx.crowd && ctx.crowd.react('cheer', null);
  ctx.hud.setScore(ctx.score, ctx.players);
  if (ctx.score[side] >= ctx.win) { ctx.phase = 'over'; ctx.phaseT = 0; ctx.winner = side; ctx.players.forEach(p => { p.celebrating = p.side === side; p.cele = null; }); return; }
  ctx.phase = 'dead'; ctx.phaseT = 0; ctx.nextCheck = 1 - side;
}

// ------------------------------------------------------------------ input
function readInput(pl) {
  const K = ctx.keys, P = ctx.pressed, R = ctx.released;
  let x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
  let z = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
  let shoot = K.has('j') || K.has(' '), shootDown = P.has('j') || P.has(' '), shootUp = R.has('j') || R.has(' ');
  const sup = superKeys(ctx); let swap = P.has('l') || P.has('q'), act = P.has('k'), drive = K.has('shift'), power = sup.power;
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (pad) {
    const ax = pad.axes[0] || 0, az = pad.axes[1] || 0; if (Math.hypot(ax, az) > .25) { x = ax; z = az; }
    const b = i => !!(pad.buttons[i] && pad.buttons[i].pressed);
    const was = ctx.padPrev || {}; const now = { a: b(0) || b(7), x: b(2), rb: b(5) || b(6), start: b(9), y: b(3), b: b(4) };
    if (now.a) shoot = true; if (now.a && !was.a) shootDown = true; if (!now.a && was.a) shootUp = true;
    if (now.b && !was.b) swap = true; if (now.x && !was.x) act = true; if (now.rb) drive = true; if (now.start && !was.start) togglePause();
    ctx.padPrev = now;
  }
  const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
  return { x, z, shoot, shootDown, shootUp, act, drive, power, form: sup.form, swap };
}

// ------------------------------------------------------------------ simulation
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), HOOP = new THREE.Vector3(0, COURT.rimY, COURT.rimZ);
function distToHoop(p) { return Math.hypot(p.x - HOOP.x, p.z - HOOP.z); }
function outOfBounds(p, pad = 0) { return Math.abs(p.x) > COURT.halfW + pad || p.z < -pad || p.z > COURT.depth + pad; }

function step() {
  const P = ctx.players, b = ctx.ball, still = { x: 0, z: 0 };
  ctx.t += DT; ctx.phaseT += DT;
  const h0 = holder(); if (h0 && h0.side === 0 && !ctx.opts.demo) setUser(h0);
  const me = user(), human = ctx.opts.demo ? null : ctx.cam.turn(readInput(me));
  if (ctx.phase === 'check') {
    // a short check: everybody on their spot, then live
    P.forEach(p => p.v.set(0, 0, 0));
    if (ctx.phaseT > .9) ctx.phase = 'live';
  } else if (ctx.phase === 'live') {
    ctx.markT = (ctx.markT || 0) - DT; if (ctx.markT <= 0) { ctx.markT = .5; assignMarks(1 - ctx.poss); }
    if (human && human.swap && P.length > 2) {
      if (holder() === me) { if (pass(me, human.x, human.z)) human.shootDown = human.shootUp = human.act = false; }
      else if (!(b.state === 'pass' && P[b.pass.to].side === 0)) { const to = nearest(matesOf(me), b.p); if (to) { setUser(to); ctx.hud.toast(to.name, .7); } }
    }
    const inp = P.map(p => p === me && human ? human : cpuThink(p, foeOf(p)));
    P.forEach((p, i) => movePlayer(p, inp[i]));
    P.forEach((p, i) => { if (p === user() || p !== me) actions(p, inp[i], foeOf(p)); });
    P.forEach((p, i) => { if (inp[i].power) ctx.powers.use(p, foeOf(p)); if (p === me && human) { if (inp[i].form) ctx.forms.go(p); } else if (ctx.phase === 'live') ctx.forms.cpu(p, DT); });
    ctx.chaos.step(DT); ctx.forms.step(DT);
  } else if (ctx.phase === 'repair') {
    // a break that makes play impossible: the whistle went, the damage is shown, the fixture is put back, same score
    P.forEach(p => movePlayer(p, still));
    if (ctx.phaseT > 2.8) { restoreBoard(); ctx.hud.toast(fmt('restored'), 2.4); checkBall(ctx.repairPoss); }
  } else if (ctx.phase === 'dead') {
    P.forEach(p => movePlayer(p, still));
    if (ctx.phaseT > 1.4) checkBall(ctx.nextCheck);
  } else if (ctx.phase === 'over') {
    P.forEach(p => movePlayer(p, still));
    if (ctx.phaseT > 1.6 && !ctx.over) { ctx.over = true; ctx.hud.results(ctx.winner, ctx.score, ctx.players, { rematch: () => newGame(), exit: () => ctx.opts.onExit && ctx.opts.onExit() }); ctx.opts.onResult && ctx.opts.onResult({ score: ctx.score.slice(), names: [teamName(0), teamName(1)], winner: ctx.winner }); }
  }
  ctx.powers.step(DT);
  ballStep(b);
  // clear the arc after a change of possession
  if (ctx.needClear && b.state === 'held' && distToHoop(ctx.players[b.holder].p) > COURT.arcR + .25) { ctx.needClear = false; ctx.hud.toast(fmt('cleared'), .8); }
  ctx.pressed.clear(); ctx.released.clear();
}

function movePlayer(pl, inp) {
  const busy = pl.state === 'shoot' || pl.state === 'layup';
  // camera looks toward the hoop (-z); W = toward the hoop, A/D = across
  const tgt = tmp.set(inp.x, 0, inp.z);
  const top = inp.drive && holder() === pl ? pl.drive : inp.drive ? pl.speed * 1.18 : pl.speed;
  tgt.multiplyScalar(busy ? 0 : top);
  if (pl.slowT > 0) tgt.multiplyScalar(.4);          // TIME SNARE
  if (pl.snapT > 0) tgt.set(0, 0, 0);                // caught in a TRAP / rocked by a burst (under a second)
  if (pl.crossT > 0) { pl.crossT -= DT; tgt.add(tmp2.copy(pl.crossDir).multiplyScalar(4.2)); }
  // acceleration toward the stick (plants feet on stops and cuts instead of sliding at full speed)
  const dv = tmp2.copy(tgt).sub(pl.v), max = pl.accel * DT * (pl.y > 0 ? .25 : 1);
  if (dv.length() > max) dv.setLength(max);
  if (ctx.audio && pl.y === 0 && dv.length() > max * .95 && pl.v.length() > 3 && dv.dot(pl.v) < 0 && ctx.t - (pl.sqT || 0) > .45) { pl.sqT = ctx.t; ctx.audio.squeak(); }   // sneakers on a hard cut
  pl.v.add(dv); pl.p.addScaledVector(pl.v, DT);
  pl.p.x = THREE.MathUtils.clamp(pl.p.x, -COURT.halfW - 1, COURT.halfW + 1); pl.p.z = THREE.MathUtils.clamp(pl.p.z, -.6, COURT.depth + 1);
  // keep the two bodies apart (big bodies push more)
  for (const o of ctx.players) { if (o === pl) continue; const d = Math.hypot(pl.p.x - o.p.x, pl.p.z - o.p.z), minD = .42 + (pl.H + o.H) * .1;
  if (d < minD && d > 1e-4) { const push = (minD - d) * (o.H / (pl.H + o.H)); pl.p.x += (pl.p.x - o.p.x) / d * push; pl.p.z += (pl.p.z - o.p.z) / d * push; } }
  // jump
  if (pl.y > 0 || pl.vy > 0) { pl.vy -= G * DT; pl.y += pl.vy * DT; if (pl.y <= 0) { pl.y = 0; pl.vy = 0; if (pl.state === 'contest') pl.state = 'idle'; } }
  // facing: handler faces travel (or the hoop when slow); defender faces the handler
  const hasBall = holder() === pl, o = holder() || user(), attack = holder() && holder().side === pl.side;
  let face;
  if (pl.state === 'shoot' || pl.state === 'layup') face = Math.atan2(HOOP.x - pl.p.x, HOOP.z - pl.p.z);
  else if (!hasBall && ctx.ball.state === 'held' && !(attack && pl.v.lengthSq() > 2.5) && !(pl.chasing = pl.v.lengthSq() > (pl.chasing ? 5 : 8))) face = Math.atan2(o.p.x - pl.p.x, o.p.z - pl.p.z);
  else if (pl.v.lengthSq() > .4) face = Math.atan2(pl.v.x, pl.v.z);
  else face = Math.atan2(HOOP.x - pl.p.x, HOOP.z - pl.p.z);
  let dy = face - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); pl.yaw += dy * Math.min(1, DT * 12);
  pl.t += DT;
  // out of bounds with the ball
  if (hasBall && outOfBounds(pl.p, .05) && ctx.phase === 'live') { huff(pl, ctx.hud.root, ctx.t); ctx.hud.flash(fmt('out'), 1 - pl.side); ctx.phase = 'dead'; ctx.phaseT = .4; ctx.nextCheck = 1 - pl.side; }
}

function actions(pl, inp, opp) {
  const b = ctx.ball, hasBall = holder() === pl, mine = pl === user() && !ctx.opts.demo;
  pl.stealCD = Math.max(0, pl.stealCD - DT);
  if (hasBall) {
    // shoot: press to gather, hold through the rise, release at the top of the meter
    if (inp.shootDown && pl.state !== 'shoot' && pl.state !== 'layup' && pl.y === 0) {
      if (ctx.needClear) { if (mine) ctx.hud.toast(fmt('takeBack'), 1.2); }
      else beginShot(pl, opp);
    }
    if (pl.shot) {
      pl.shot.t += DT; const m = pl.shot.t / pl.shot.fill;
      if (pl === user()) ctx.hud.meter(m, pl.shot.win);
      if (pl.shot.t >= pl.shot.gather && !pl.shot.jumped) { pl.shot.jumped = true; pl.vy = pl.shot.layup ? pl.jumpV * 1.05 : pl.jumpV * .82; pl.y = .001; if (pl.shot.layup) pl.v.multiplyScalar(.6); }
      // v1.17 "hit it too hard" (Amber's venue brief): hold J right through the top of the meter and the ball is fired as a
      // flat line drive at the glass instead of a soft long miss - hard enough to crack the backboard. Released anywhere on
      // the meter, the shot is unchanged. (A bot playing only with keys broke nothing in 47,000 frames before this.)
      if ((inp.shootUp && pl.shot.jumped) || m >= 1.12) release(pl, opp, Math.min(m, 1.12), m >= 1.12 && !inp.shootUp);
    }
    // crossover: a quick side burst with the ball switching hands (beats a reaching defender)
    if (inp.act && pl.crossT <= 0 && !pl.shot && !(pl.slowT > 0)) { const s = Math.sign(pl.p.x - opp.p.x) || 1; pl.crossDir = new THREE.Vector3(-s, 0, 0); pl.crossT = .22; pl.dribHand = pl.dribHand === 'L' ? 'R' : 'L'; }
  }
  if (!hasBall) {
    // defense: J = contest (jump with a hand up), K = poke at the ball
    if (inp.shootDown && pl.y === 0 && !(holder() && holder().side === pl.side)) { pl.vy = pl.jumpV * .95; pl.y = .001; pl.state = 'contest'; pl.contestT = 0; }
    if (pl.state === 'contest') pl.contestT += DT;
    if (inp.act && pl.stealCD <= 0 && holder() && holder().side !== pl.side) trySteal(pl, holder());
    // loose ball: whoever gets a hand to it
    if (b.state === 'loose' || b.state === 'flight') {
      const hp = tmp.set(pl.p.x, pl.y + pl.reach * .82, pl.p.z), d = hp.distanceTo(b.p), dGround = Math.hypot(b.p.x - pl.p.x, b.p.z - pl.p.z);
      const canTouch = b.state === 'loose' ? (dGround < .55 && b.p.y < pl.y + pl.reach) : false;
      if (canTouch && !(b.flight && b.flight.shooter === pl.idx && ctx.t - b.flight.t0 < .3)) { gainPossession(pl, pl.side === ctx.poss ? 'offrebound' : ctx.poked === pl.side ? 'steal' : 'rebound'); ctx.poked = -1; return; }
      // block: a contesting hand meets the ball early in its flight, before it starts down
      if (b.state === 'flight' && ctx.players[b.flight.shooter].side !== pl.side && pl.state === 'contest' && b.v.y > 0 && d < .45 && ctx.t - b.flight.t0 < .4) {
        b.state = 'loose'; b.v.set((b.p.x - pl.p.x) * 3, 1.2, Math.abs(b.v.z) * .4 + 2.2); ctx.lastTouch = pl.idx; ctx.hud.flash(fmt('block'), pl.side); ctx.blocks = (ctx.blocks || 0) + 1;
        if (ctx.audio) ctx.audio.ooh(); ctx.crowd && ctx.crowd.react('ooh', null);
      }
    }
  }
}
function trySteal(pl, h) {
  pl.stealCD = .9; pl.reachT = .3;
  const d = Math.hypot(pl.p.x - h.p.x, pl.p.z - h.p.z);
  if (d > 1.25 || h.shot) return;
  if (h.untouchT > 0) { ctx.hud.flash(fmt('untouch'), h.side); pl.v.multiplyScalar(.3); return; }
  // easier on the side the ball is dribbled on, much harder against a crossover
  const handSide = (h.dribHand || 'R') === 'R' ? 1 : -1, rel = Math.sign((pl.p.x - h.p.x) * Math.cos(h.yaw) - (pl.p.z - h.p.z) * Math.sin(h.yaw));
  let ch = .26 + (rel === handSide ? .14 : -.08) - (h.crossT > 0 ? .2 : 0) - h.v.length() * .015 + (h.slowT > 0 ? .22 : 0);
  if (Math.random() < ch) {
    const b = ctx.ball; b.state = 'loose'; handWorld(h, h.dribHand || 'R', b.p); b.p.y = Math.max(.4, b.p.y - .3);
    b.v.set((pl.p.x - h.p.x) * -1.5 + (Math.random() - .5) * 2, 1.4, (pl.p.z - h.p.z) * -1.5 + 1); ctx.lastTouch = pl.idx; ctx.poked = pl.side; ctx.hud.flash(fmt('steal'), pl.side);
  } else pl.v.multiplyScalar(.3);   // a missed reach costs a step
}
function beginShot(pl, opp) {
  const d = distToHoop(pl.p), moving = pl.v.length() > 2.2, layup = d < 2.9 && moving;
  // the meter: fills over the gather and rise; the green window is forgiving on purpose (brief: start forgiving)
  pl.shot = { t: 0, layup, gather: layup ? .16 : .2, fill: layup ? .5 : .66, win: layup ? [.62, .95] : [.74, .92], jumped: false, two: d > COURT.arcR };
  // the CPU aims for the green window but isn't perfect (normal difficulty)
  if (pl !== user() || ctx.opts.demo) pl.shot.relAt = (pl.shot.win[0] + pl.shot.win[1]) / 2 + (Math.random() - .5) * .28;
  if (pl === user() && ctx.opts.demo === 'qa' && Math.random() < .12) pl.shot.relAt = 9;   // QA bot: holds it too long (too hard)
  pl.state = layup ? 'layup' : 'shoot';
}
function release(pl, opp0, m, tooHard = false) {
  const opp = nearest(foesOf(pl), pl.p) || opp0;   // the closest defender is the one who bothers the shot
  const s = pl.shot; pl.shot = null; pl.follow = { t0: ctx.t, state: s.anim || (s.layup ? 'layup' : 'jumpshot') }; if (pl === user()) ctx.hud.meter(-1);
  const b = ctx.ball; handWorld(pl, 'R', b.p); b.p.y = Math.max(b.p.y, pl.y + pl.H * (s.layup ? 1.05 : 1.12));
  const center = (s.win[0] + s.win[1]) / 2, half = (s.win[1] - s.win[0]) / 2, e = THREE.MathUtils.clamp((m - center) / (half * 2.2), -1.6, 1.6);
  // contest: how close the defender is, whether they're between shooter and hoop, and whether the hand is up
  const toHoop = tmp.set(HOOP.x - pl.p.x, 0, HOOP.z - pl.p.z).normalize(), toD = tmp2.set(opp.p.x - pl.p.x, 0, opp.p.z - pl.p.z);
  const dd = toD.length(), front = dd > 1e-3 ? toD.dot(toHoop) / dd : 0;
  const contest = dd < 2 && front > .2 ? (1 - dd / 2) * (opp.state === 'contest' ? 1 : .55) * (.6 + .4 * front) * (opp.H / pl.H) ** .5 : 0;
  const dist = distToHoop(pl.p);
  // aim: the ideal arc to the rim's centre, then the release error moves where it lands
  const long = e * (.16 + dist * .045) + (Math.random() - .5) * .06;                     // early = short, late = long
  const side = (Math.random() - .5) * 2 * (.025 + Math.abs(e) * .05 + contest * .2 + (s.layup ? 0 : dist * .006));
  const aim = new THREE.Vector3(HOOP.x, COURT.rimY, HOOP.z);
  const dir = tmp.set(aim.x - b.p.x, 0, aim.z - b.p.z); const flat = dir.length(); dir.normalize();
  aim.addScaledVector(dir, long + (s.layup ? -.02 : .03)); aim.x += -dir.z * side; aim.z += dir.x * side;
  const apex = Math.max(b.p.y, COURT.rimY) + (s.layup ? .45 : .75 + flat * .11) + contest * .25;
  const vy = Math.sqrt(2 * G * (apex - b.p.y)), tUp = vy / G, tDn = Math.sqrt(2 * (apex - aim.y) / G), T = tUp + tDn;
  b.v.set((aim.x - b.p.x) / T, vy, (aim.z - b.p.z) / T);
  if (tooHard) {   // a flat rocket at the middle of the glass (a little off-line, like a real bad heave)
    const gx = HOOP.x + (Math.random() - .5) * COURT.boardHalfW, gy = COURT.boardY1 - .3 + (Math.random() - .5) * .15, gz = COURT.boardZ + .03;
    const hx = gx - b.p.x, hz = gz - b.p.z, hd = Math.hypot(hx, hz) || 1, sp = THREE.MathUtils.clamp(11.5 / Math.max(.35, Math.abs(hz) / hd), 11.5, 17), Tt = hd / sp;
    b.v.set(hx / Tt, (gy - b.p.y) / Tt + .5 * G * Tt, hz / Tt);
  }
  b.state = 'flight'; b.flight = { shooter: pl.idx, t0: ctx.t, two: s.two, scored: false, missFlagged: false, tooHard }; b.rimHits = 0; ctx.lastTouch = pl.idx;
  const fb = tooHard ? 'tooHard' : Math.abs(e) < .25 ? 'perfect' : Math.abs(e) < .55 ? 'good' : e < 0 ? 'early' : 'late';
  ctx.hud.release(fmt(fb), fb, contest > .35 ? fmt('contested') : contest < .05 ? fmt('open') : '', pl.side);
  b.flight.quality = fb; b.flight.contest = +contest.toFixed(2);
  pl.state = 'idle';
}

function ballStep(b) {
  const P = ctx.players;
  if (b.state === 'held') {
    const h = P[b.holder];
    if (h.shot) {   // ball up in both hands through the gather and rise
      handWorld(h, 'R', b.p); const l = handWorld(h, 'L', tmp2); b.p.lerp(l, .5); b.p.y += .1; return;
    }
    // dribble: from the hand straight down to the floor beside the foot and back. The hand is the rig's real hand.
    const speed = h.v.length(); h.dribT += DT * (1.7 + speed * .28);
    const hand = handWorld(h, h.dribHand || 'R', tmp2), ph = h.dribT % 1;
    const ground = BALL_R, top = Math.max(hand.y - .06, .5);
    const u = ph < .5 ? ph / .5 : (1 - ph) / .5;                 // 0 at the hand, 1 at the floor
    const y = top - (top - ground) * (u * u * (3 - 2 * u));
    b.p.set(hand.x + h.v.x * .04, y, hand.z + h.v.z * .04); b.v.copy(h.v);
    if (ctx.audio && h.dribPhase < .5 && ph >= .5) ctx.audio.bounce(.8);   // the dribble hits the floor
    h.dribPhase = ph; return;
  }
  if (b.state === 'pass') return passStep(b);
  // flight / loose: ballistic with rim, glass, floor and net
  const prevY = b.p.y;
  b.v.y -= G * DT; b.p.addScaledVector(b.v, DT);
  // rim: closest point on the ring
  const rx = b.p.x - HOOP.x, rz = b.p.z - HOOP.z, rr = Math.hypot(rx, rz) || 1e-6;
  const cp = tmp.set(HOOP.x + rx / rr * COURT.rimR, COURT.rimY, HOOP.z + rz / rr * COURT.rimR);
  const n = tmp2.copy(b.p).sub(cp), nd = n.length();
  if (rr > 1e-3 && nd < BALL_R + .012) {   // (a ball dead-centre has no nearest point on the ring: it's clean through)
    n.divideScalar(nd || 1); b.p.copy(cp).addScaledVector(n, BALL_R + .013);
    const vn = b.v.dot(n); if (vn < 0) { b.v.addScaledVector(n, -(1 + .52) * vn); b.v.multiplyScalar(.86); ctx.rimFx = { t: 0, k: Math.min(1, -vn / 6) }; ctx.netFx = ctx.netFx && ctx.netFx.t < .3 ? ctx.netFx : { t: 0, k: .35, sx: -n.x * .1, sz: -n.z * .1 }; }
    b.rimHits++;
  }
  // glass
  if (!boardDown() && b.p.z - BALL_R < COURT.boardZ + .02 && b.p.z > COURT.boardZ - .3 && Math.abs(b.p.x) < COURT.boardHalfW && b.p.y > COURT.boardY0 && b.p.y < COURT.boardY1 && b.v.z < 0) {
    const hard = Math.max(-b.v.z, b.flight && b.flight.tooHard ? b.v.length() : 0); b.p.z = COURT.boardZ + .02 + BALL_R;   // v1.17: a too-hard rocket from the wing still hits the glass hard b.v.z *= -.62; b.v.x *= .9; b.v.y *= .92;
    ctx.boardFx = { t: 0, k: Math.min(1, hard / 9) };
    if (hard > 10) boardDamage(1, b.p.clone().setZ(COURT.boardZ));
  }
  // through the hoop: crossing the rim plane downward, inside the ring
  if (b.flight && !b.flight.scored && prevY > COURT.rimY && b.p.y <= COURT.rimY && b.v.y < 0 && Math.hypot(b.p.x - HOOP.x, b.p.z - HOOP.z) < COURT.rimR - BALL_R * .35) {
    b.flight.scored = true; const pts = b.flight.two ? 2 : 1;
    // swish: the net snaps down and twists, then settles (clean through = bigger snap than a roll-in)
    ctx.netFx = { t: 0, k: b.rimHits ? .6 : 1, sx: b.v.x * .04, sz: b.v.z * .04 };
    scored(P[b.flight.shooter].side, pts);
  }
  // the net slows a ball dropping through
  if (b.p.y < COURT.rimY && b.p.y > COURT.rimY - .42 && Math.hypot(b.p.x - HOOP.x, b.p.z - HOOP.z) < COURT.rimR) { b.v.x *= .9; b.v.z *= .9; }
  // floor
  if (b.p.y < BALL_R) { b.p.y = BALL_R; if (b.v.y < -1.2 && ctx.audio) ctx.audio.bounce(-b.v.y / 6); if (b.v.y < 0) b.v.y *= -.72; b.v.x *= .9; b.v.z *= .9; if (b.state === 'flight') { b.state = 'loose'; if (b.flight && !b.flight.scored && !b.flight.missFlagged) { b.flight.missFlagged = true; ctx.hud.flash(fmt('miss'), -1); } } }
  // a shot that comes off the rim and starts down without going in is a live rebound
  if (b.state === 'flight' && b.v.y < 0 && b.p.y < COURT.rimY - .3 && !b.flight.scored) { b.state = 'loose'; if (!b.flight.missFlagged) { b.flight.missFlagged = true; ctx.hud.flash(fmt('miss'), -1); } }
  // out of bounds (loose ball): the side that didn't touch it last
  if (b.state === 'loose' && ctx.phase === 'live' && outOfBounds(b.p, .1) && !(b.flight && b.flight.scored)) { huff(ctx.players[ctx.lastTouch], ctx.hud.root, ctx.t); const ls = P[ctx.lastTouch].side; ctx.hud.flash(fmt('out'), 1 - ls); ctx.phase = 'dead'; ctx.phaseT = .4; ctx.nextCheck = 1 - ls; }
  b.spin.set(b.v.z * 6, 0, -b.v.x * 6);
  // the venue reacts: a loose or stray ball knocks chairs and racks, and a hard one can break glass and lights
  const env = ctx.scene.userData.env; if (env && (b.state === 'loose' || b.state === 'flight') && (Math.abs(b.p.x) > 7.6 || b.p.y > 6 || b.p.z < -.5 || b.p.z > 14.2)) { env.hitBall(b.p, b.v, BALL_R); ctx.chaos.ballHit(b.p, b.v); }
  if ((b.state === 'loose' || b.state === 'flight') && ctx.crowd.on) {
    const sx = Math.sign(b.p.x);
    if (!b.flinched && Math.abs(b.p.x) > 6.6 && b.v.x * sx > 3) { b.flinched = true; ctx.crowd.react('ooh', b.p); }          // front rows flinch
    if (!b.strayed && Math.abs(b.p.x) > 8.4 && b.v.x * sx > 3.2) {                                                         // it keeps going into the seats
      b.strayed = true; b.mesh.visible = false; ctx.chaos.stray(b.mesh, b.p.clone(), new THREE.Vector3(b.v.x * 1.15, Math.max(b.v.y, 2.2), b.v.z));
    }
  }
}

// ------------------------------------------------------------------ CPU
function cpuThink(c, opp) { const out = cpuThink0(c, opp); powerAI(c, opp, out); return out; }
function cpuThink0(c, opp) {
  const b = ctx.ball, out = { x: 0, z: 0, shoot: false, shootDown: false, shootUp: false, act: false, drive: false };
  if (ctx.phase !== 'live') return out;
  const A = c.ai; A.t -= DT;
  const go = (x, z, slack = .25) => { const dx = x - c.p.x, dz = z - c.p.z, d = Math.hypot(dx, dz); if (d > slack) { out.x = dx / d; out.z = dz / d; } return d; };
  const H = holder(), small = ctx.players.length === 2;
  if (H === c) {
    // offense: clear if needed, pick a spot, shoot when open, drive when the lane is there
    if (c.shot) { out.shoot = true; if (c.shot.t / c.shot.fill >= c.shot.relAt) out.shootUp = true; return out; }
    if (!small && ctx.needClear && A.t <= 0) { A.t = .5; const back = matesOf(c).find(q => distToHoop(q.p) > COURT.arcR + .2 && lane(c, q)); if (back && Math.random() < .6) { pass(c, back.p.x - c.p.x, back.p.z - c.p.z); return out; } }
    if (ctx.needClear) { go(c.p.x * .7, COURT.rimZ + COURT.arcR + 1.2); out.drive = true; return out; }
    if (A.t <= 0 || !A.plan) { A.t = .8 + Math.random() * .9; A.plan = Math.random() < .45 ? 'drive' : 'spot'; const a = (Math.random() - .5) * 2.2, r = Math.random() < .5 ? COURT.arcR + .5 : 3.8 + Math.random(); A.target.set(Math.sin(a) * r, 0, COURT.rimZ + Math.cos(a) * r); }
    const dHoop = distToHoop(c.p), near = nearest(foesOf(c), c.p), dd = near ? flat(near.p, c.p) : 9;
    A.passT = (A.passT || 0) - DT; if (!small && A.passT <= 0 && c.y === 0) { A.passT = .45 + Math.random() * .5;   // a covered handler looks for the open mate, more so when that mate is closer to the hoop
      const best = matesOf(c).filter(q => lane(c, q)).map(q => [q, Math.min(3, flat((nearest(foesOf(c), q.p) || c).p, q.p)) + (dHoop - distToHoop(q.p)) * .25]).sort((x, y) => y[1] - x[1])[0];
      if (best && best[1] > Math.min(3, dd) + (dd < 1.5 ? .1 : 1.1) && Math.random() < .75) { pass(c, best[0].p.x - c.p.x, best[0].p.z - c.p.z); return out; } }
    const toHoopX = -c.p.x / (dHoop || 1), blocked = dd < 1.2;
    if (!small && ctx.t - (ctx.possAt || 0) > 8 && !ctx.needClear && dHoop < 6.8) { startCpuShot(c, out); return out; }   // late in the possession: somebody has to take it
    if (A.plan === 'drive') { go(HOOP.x + toHoopX * .3, COURT.rimZ + 1.1); out.drive = true; if (blocked && Math.random() < .03) out.act = true; if (dHoop < 2.6) startCpuShot(c, out); }
    else { const d = go(A.target.x, A.target.z); if (d < .5 && (dd > 1.8 || Math.random() < .015)) startCpuShot(c, out); }
    return out;
  }
  if ((H && H.side === c.side) || (b.state === 'pass' && ctx.players[b.pass.to].side === c.side)) {   // attacking without the ball: spread out, and cut to the hoop now and then
    if (b.state === 'pass' && ctx.players[b.pass.to] === c) return out;   // stand still for the catch
    if (A.t <= 0 || !A.off) { A.t = 1.6 + Math.random() * 2.2; const taken = matesOf(c).filter(q => q.ai.off).map(q => q.ai.off), h = H || c;
      if (Math.random() < .28) A.off = [(Math.random() - .5) * 2.4, COURT.rimZ + 1.7];
      else A.off = SPOTS.slice(0, 5).filter(q => !taken.some(z => Math.hypot(z[0] - q[0], z[1] - q[1]) < 1.5) && Math.hypot(h.p.x - q[0], h.p.z - q[1]) > 2.6).sort((x, y) => Math.hypot(c.p.x - x[0], c.p.z - x[1]) + Math.random() * 5 - Math.hypot(c.p.x - y[0], c.p.z - y[1]) - Math.random() * 5)[0] || SPOTS[c.slot % 5]; }
    const d = go(A.off[0], A.off[1], .35); out.drive = d > 3; return out;
  }
  if (b.state === 'pass' || (H && c.mark && c.mark !== H && !c.help)) {   // guarding a man without the ball: goal side of him, a step toward the ball
    const m = c.mark || opp, dir = tmp.set(HOOP.x - m.p.x, 0, HOOP.z - m.p.z).normalize(), gap = distToHoop(m.p) > 5 ? 1.5 : .95, bx = b.p.x - m.p.x, bz = b.p.z - m.p.z, bl = Math.hypot(bx, bz) || 1;
    const d = go(m.p.x + dir.x * gap + bx / bl * .7, m.p.z + dir.z * gap + bz / bl * .7, .25); out.drive = d > 2.4; return out;
  }
  if (H && c.help) { const h = H, d = go(h.p.x * .35 + (c.slot % 2 ? .9 : -.9), COURT.rimZ + 2.1, .25); if (h.shot && flat(h.p, c.p) < 2 && c.y === 0 && c.state !== 'contest') out.shootDown = true; out.drive = d > 2.5; return out; }
  if (b.state === 'held') {
    // defense: between the handler and the hoop, closer when they're near; contest shots after a human reaction delay
    const h = H, dh = distToHoop(h.p), gap = THREE.MathUtils.clamp(.9 + (dh - 3) * .12, .8, 1.6);
    const dir = tmp.set(HOOP.x - h.p.x, 0, HOOP.z - h.p.z).normalize();
    go(h.p.x + dir.x * gap, h.p.z + dir.z * gap, .15);
    if (h.shot) { A.react = (A.react || 0) + DT; if (A.react > .16 + Math.random() * .1 && c.y === 0 && c.state !== 'contest') out.shootDown = true; } else A.react = 0;
    if (!h.shot && Math.hypot(h.p.x - c.p.x, h.p.z - c.p.z) < 1.05 && Math.random() < .012) out.act = true;
    return out;
  }
  // loose ball / shot in the air: go get it (after the ball starts down)
  const chase = small || [...matesOf(c), c].sort((x, y) => flat(x.p, b.p) - flat(y.p, b.p)).indexOf(c) < 2;   // two go for the ball, the rest hold the paint
  if (chase && (b.state === 'loose' || (b.state === 'flight' && b.v.y < 0))) { go(b.p.x + b.v.x * .25, b.p.z + b.v.z * .25, .1); out.drive = true; }
  else if (small) go(c.p.x * .8, COURT.rimZ + 2.2); else go(Math.sin(c.idx * 2.1) * 2.8, COURT.rimZ + 1.9 + (c.idx % 3) * .9, .3);
  return out;
}
// nobody standing in the way of a pass
function lane(a, q) { const dx = q.p.x - a.p.x, dz = q.p.z - a.p.z, L2 = dx * dx + dz * dz || 1; return !foesOf(a).some(f => { const u = ((f.p.x - a.p.x) * dx + (f.p.z - a.p.z) * dz) / L2; return u > .12 && u < .95 && Math.hypot(a.p.x + dx * u - f.p.x, a.p.z + dz * u - f.p.z) < .7; }); }
function startCpuShot(c, out) { out.shootDown = true; c.ai.plan = null; }

// ------------------------------------------------------------------ animation (sport set: procedural, its own poses)
const POSE = {
  ready: lerpPose(POSES.stance, POSES.stance, 0),
  defend: Object.assign(lerpPose(POSES.crouch, POSES.stance, .55), {}),
};
// arms wide and low for defense
['uaL', 'uaR'].forEach((j, i) => { POSE.defend[j] = [-.55, 0, i ? -1.05 : 1.05]; }); POSE.defend.faL = [-.5, 0, 0]; POSE.defend.faR = [-.5, 0, 0];
const SHOOT = lerpPose(POSES.stance, POSES.stance, 0);
Object.assign(SHOOT, { hy: -.02, spine: [-.05, 0, 0], chest: [-.05, 0, 0], head: [-.15, 0, 0], uaR: [-2.75, 0, -.1], faR: [-1.2, 0, 0], handR: [-.6, 0, 0], uaL: [-2.4, 0, .25], faL: [-1.5, 0, 0],
  thL: [-.1, 0, .05], shL: [.15, 0, 0], thR: [-.05, 0, -.05], shR: [.1, 0, 0], hips: [0, 0, 0] });
const GATHER = lerpPose(POSES.crouch, SHOOT, .35); GATHER.uaR = [-1.4, 0, -.2]; GATHER.faR = [-1.9, 0, 0]; GATHER.uaL = [-1.3, 0, .2]; GATHER.faL = [-1.9, 0, 0];
const CONTEST = lerpPose(POSES.stance, POSES.stance, 0); Object.assign(CONTEST, { uaR: [-3.0, 0, -.1], faR: [-.2, 0, 0], uaL: [-2.6, 0, .4], faL: [-.4, 0, 0], thL: [-.2, 0, .05], thR: [-.1, 0, -.05], shL: [.3, 0, 0], shR: [.3, 0, 0], hy: 0 });
const REACH = lerpPose(POSES.stance, POSES.stance, 0); Object.assign(REACH, { spine: [.35, 0, 0], uaR: [-1.5, 0, -.1], faR: [-.2, 0, 0], thL: [-.7, 0, .1], shL: [.9, 0, 0], hy: -.12 });
const PASS = lerpPose(POSES.stance, POSES.stance, 0); Object.assign(PASS, { spine: [.2, 0, 0], uaR: [-1.5, 0, -.12], faR: [-.12, 0, 0], uaL: [-1.5, 0, .12], faL: [-.12, 0, 0], handR: [.5, 0, 0], handL: [.5, 0, 0], thL: [-.45, 0, .06], shL: [.5, 0, 0], thR: [.12, 0, -.05], shR: [.25, 0, 0], hy: -.06 });
const work = lerpPose(POSES.stance, POSES.stance, 0);

function clipInfo(pl, state) { const g = pl.bg, id = g && g.set && g.set[state], cid = Array.isArray(id) ? id[((g.nth[state] || 0) + g.seed) % id.length] : id; return (cid && LIB.man.clips[cid]) || null; }
function bballClip(pl, hasBall, spd) {
  const s = pl.shot;
  if (s) {   // gather -> rise -> release: the clip's release frame lands where the meter's sweet spot is
    if (!s.anim) s.anim = s.layup ? (pl.H >= 1.7 || pl.transformT ? 'dunk' : 'layup') : s.two ? 'three' : 'jumpshot';   // grown-ups throw it down
    const st = s.anim, C = clipInfo(pl, st), c = C && C.keys ? C.keys.contact : 1.2;
    const sweet = (s.win[0] + s.win[1]) / 2 * s.fill;
    return { state: st, time: c * Math.min(1.04, s.t / sweet) };
  }
  if (pl.follow) {   // follow-through: the rest of the clip after the release, at real speed
    const C = clipInfo(pl, pl.follow.state), c = C && C.keys ? C.keys.contact : 1.2, dt = ctx.t - pl.follow.t0;
    if (dt < .7) return { state: pl.follow.state, time: c + dt };
    pl.follow = null;
  }
  if (hasBall && pl.y === 0) {   // v1.47 either hand (the left is the same take mirrored), on real walking and running legs   // two bounces per take; the ball rides the real hand
    const st = spd > .6 ? 'dribble' : 'dribble_stand', C = clipInfo(pl, st), len = (C && C.len) || 1.74;
    const L = (pl.dribHand || 'R') === 'L', g = spd > .45 ? gait(pl, spd) : null; return { state: st, time: (((pl.dribT || 0) % 2) / 2) * len, curl: 'open', mirror: L, legs: g && { clip: g.clip, rate: g.rate, arm: L ? 'R' : 'L' } };
  }
  if (pl.state === 'contest') {   // shot block: the clip's hand-highest frame on the top of the contest jump
    const C = clipInfo(pl, 'block'), c = C && C.keys ? C.keys.contact : .9, up = pl.jumpV * .95 / 9.8;
    return { state: 'block', time: Math.max(0, c - up + (pl.contestT || 0)), curl: 'open' };
  }
  const b = ctx.ball;
  if (!hasBall && holder() && holder().side !== pl.side && spd < .8 && pl.y === 0 && !(pl.reachT > 0)) {   // on the ball: real defensive stance
    const C = clipInfo(pl, 'defend'), len = (C && C.len) || 4;
    return { state: 'defend', time: (ctx.t + pl.idx * 1.3) % len, curl: 'open' };
  }
  return null;
}
function animate(pl) {
  const b = ctx.ball, hasBall = holder() === pl, spd = Math.hypot(pl.v.x, pl.v.z);
  let base;
  if (pl.shot) base = pl.shot.t < pl.shot.gather ? GATHER : SHOOT;
  else if (pl.state === 'contest') base = CONTEST;
  else if (pl.passT > 0) { pl.passT -= DT; base = PASS; }
  else if (pl.reachT > 0) { pl.reachT -= DT; base = REACH; }
  else if (!hasBall && holder() && holder().side !== pl.side) base = POSE.defend;
  else base = POSE.ready;
  const p = lerpPose(base, base, 0, work);
  // feet: cadence from the real ground speed so they plant instead of skating; stride shortens when slow
  if (!pl.shot && pl.state !== 'contest' && spd > .2 && pl.y === 0) {
    pl.stride = (pl.stride || 0) + DT * spd / (pl.H * .42) * Math.PI;
    const s = Math.sin(pl.stride), c = Math.cos(pl.stride), amp = Math.min(1, spd / 4.5) * .7;
    p.thL[0] += s * amp; p.thR[0] -= s * amp; p.shL[0] += Math.max(0, -c) * amp * 1.3; p.shR[0] += Math.max(0, c) * amp * 1.3;
    p.spine[0] += Math.min(.35, spd * .05); p.hy += Math.abs(c) * .03 - .03;
    if (!hasBall) { p.uaL[0] += -s * .4 * amp; p.uaR[0] += s * .4 * amp; }
  }
  // dribble arm: the hand rides the ball - pushes down through the first half of the bounce, rises to meet it
  if (hasBall && !pl.shot) {
    const hand = pl.dribHand || 'R', ph = pl.dribPhase || 0, push = ph < .5 ? Math.sin(ph / .5 * Math.PI * .5) : Math.cos((ph - .5) / .5 * Math.PI * .5);
    const ua = 'ua' + hand, fa = 'fa' + hand, out = hand === 'R' ? -1 : 1;
    p[ua] = [-.55 + push * .25, 0, out * .32]; p[fa] = [-.7 + push * .55, 0, 0]; p['hand' + hand] = [.5 + push * .3, 0, 0];
    const other = hand === 'R' ? 'L' : 'R'; p['ua' + other] = [-.75, 0, -out * .35]; p['fa' + other] = [-1.4, 0, 0];   // off arm protects the ball
    p.spine[0] += .12; p.hy -= .05;
  }
  if (pl.y > 0) { p.thL[0] -= .15; p.thR[0] -= .05; p.shL[0] += .25; }
  whoopsPose(pl, p, ctx.t); huffPose(pl, p, ctx.t);
  const rig = pl.model.userData.rig; applyPose(rig, p, .35, pl.H / 1.78);
  pl.model.position.set(pl.p.x, pl.y, pl.p.z); pl.model.rotation.y = pl.yaw;
  pl.model.updateMatrixWorld(true);
  locomote(pl, !hasBall && !pl.shot && pl.state !== 'contest' && !(pl.reachT > 0) && !(pl.passT > 0) && !(ctx.phase === 'dead'));
  // v1.21 mocap (CMU): shots scrubbed onto the release, the follow-through after it, the dribble scrubbed by the bounce
  const mc = pl.bg && !pl.celebrating && pl.whoopsAt == null && pl.huffAt == null ? bballClip(pl, hasBall, spd) : null;
  if (mc) pl.bg.update({ state: 'stand' }, lastFrame(), null, { state: mc.state, time: mc.time, curl: mc.curl || 'open', mirror: mc.mirror, legs: mc.legs });
  pl.ring.position.set(pl.p.x, .012, pl.p.z); const you = pl === user() && !ctx.opts.demo, team = ctx.players.length > 2; pl.ring.visible = hasBall || team; pl.ring.material.opacity = hasBall || you ? .7 + .25 * Math.sin(ctx.t * 6) : .32; pl.ring.scale.setScalar(you && team ? 1.35 : 1);
  if (you && team) { ctx.youArrow || (ctx.youArrow = arrow(ctx.scene)); ctx.youArrow.position.set(pl.p.x, pl.y + pl.H + .42 + Math.sin(ctx.t * 5) * .05, pl.p.z); }
}

function arrow(scene) { const m = new THREE.Mesh(new THREE.ConeGeometry(.13, .24, 4), new THREE.MeshBasicMaterial({ color: '#ffe27a', toneMapped: false })); m.rotation.x = Math.PI; scene.add(m); return m; }
// ------------------------------------------------------------------ camera: steady, angled from behind the top of the key
function updateCamera() {
  const b = ctx.ball; const tx = THREE.MathUtils.clamp(b.p.x * .35, -2.2, 2.2);
  ctx.camX += (tx - ctx.camX) * .06;
  // high enough that the defender never hides the ball handler, angled a little off-centre so bodies separate on screen
  const wide = ctx.camera.aspect < 1 ? 1.3 : 1;
  ctx.camera.position.set(4.2 + ctx.camX * .5, 7.0 * wide, 15.4 * wide);
  ctx.camera.lookAt(ctx.camX * .6 - .4, 1.5, 5.9);
  ctx.cam.apply(ctx.camera, lastFrame());
}

// ------------------------------------------------------------------ loop
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.phase === 'loading') { if (ctx.players.every(p => p.ready)) ctx.phase = 'pre'; updateCamera(); ctx.hud.update(0); render(); return; }
  if (ctx.manual) return;
  if (!ctx.paused) { ctx.acc += dt; let n = 0; while (ctx.acc >= DT && n < 6) { ctx.acc -= DT; step(); n++; } }
  frameTime(ctx.paused ? .001 : dt); ctx.players.forEach(animate); if (!ctx.paused) ctx.players.forEach(p=>stepCourtLocs(p,dt)); ctx.powers.draw();
  venueFx(dt);
  const b = ctx.ball; b.mesh.position.copy(b.p); b.mesh.rotation.x += b.spin.x * dt; b.mesh.rotation.z += b.spin.z * dt;
  b.shadow.position.set(b.p.x, .006, b.p.z); const s = Math.max(.4, 1.4 - b.p.y * .25); b.shadow.scale.set(s, s, s);
  updateCamera(); ctx.chaos.draw(dt, ctx.camera); drawScoreboard(); ctx.hud.update(dt); render();
}
function render() {
  const c = ctx; c.cam.render(c.renderer, c.scene, c.camera);
  if (c.inset) c.inset.render(c.renderer, c.scene, c.t);
  // meter follows the shooter on screen
  c.players.forEach(p => placeWhoops(p, c.camera, c.root));
  c.hud.placeCalls(c.players.map(p => { return c.cam.place(p, tmp2.set(p.p.x, (p.y || 0) + p.H + .75, p.p.z), c.camera, c.root.clientWidth, c.root.clientHeight); }));
  const me = user();
  c.hud.placeMeter(...c.cam.place(me, tmp.set(me.p.x, me.y + me.H + .45, me.p.z), c.camera, c.root.clientWidth, c.root.clientHeight));
  c.players.forEach((p, i) => { if (p.noRig) { const q = tmp.set(p.p.x, p.H + .3, p.p.z).project(c.camera); c.hud.tagAt(i, (q.x * .5 + .5) * c.root.clientWidth, (-q.y * .5 + .5) * c.root.clientHeight, '2D / NO RIG'); } });
}
function togglePause() {
  if (!ctx) return; ctx.paused = !ctx.paused;
  ctx.hud.pause(ctx.paused, { resume: togglePause, restart: () => { togglePause(); newGame(); }, exit: () => ctx.opts.onExit && ctx.opts.onExit() });
}

// ------------------------------------------------------------------ HUD (DOM)
function makeHud(root) {
  const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; };
  const R = el('div', 'cwb-hud', root);
  const board = el('div', 'cwb-board', R);
  const sides = [0, 1].map(i => { const s = el('div', 'cwb-team s' + i, board); const n = el('b', 'nm', s); const sc = el('strong', 'sc', s, '0'); const poss = el('i', 'poss', s); return { s, n, sc, poss }; });
  const mid = el('div', 'cwb-mid', board); el('span', 'to', mid);
  const banner = el('div', 'cwb-banner', R); const bT = el('b', '', banner), bS = el('small', '', banner);
  const toast = el('div', 'cwb-toast', R);
  const flash = el('div', 'cwb-flash', R);
  const meter = el('div', 'cwb-meter', R); const mFill = el('i', 'fill', meter), mWin = el('i', 'win', meter);
  const rel = el('div', 'cwb-release', R);
  const help = el('div', 'cwb-help', R);
  const tags = Array.from({ length: 10 }, () => el('div', 'cwb-tag', R)), calls = Array.from({ length: 10 }, () => el('div', 'cwc-call', R)), ann = el('div', 'cwc-ann', R);
  const pauseEl = el('div', 'cwb-pause hidden', R); const resEl = el('div', 'cwb-results hidden', R);
  let bannerT = 0, toastT = 0, flashT = 0, relT = 0;
  // v1.10 How to Play (pause menu): rules, then keyboard / controller / touch controls, in the current language
  const howTo = (host, cb) => {
    host.innerHTML = ''; const p = el('div', 'panel cwb-howto', host); el('h2', '', p, fmt('howToPlay'));
    [['htpRules', S.rules || S.proto], ['htpKeyboard', S.controls + (S.camHelp ? ' · ' + S.camHelp : '')], ['htpPad', S.padControls], ['htpTouch', S.touchControls]].forEach(([h, txt]) => {
      if (!txt) return; el('h3', '', p, fmt(h)); const ul = el('ul', '', p); String(txt).split(' · ').forEach(line => el('li', '', ul, line));
    });
    const b = el('button', '', p, fmt('back')); b.type = 'button'; b.onclick = () => H.pause(true, cb); b.focus();
  };
  const H = {
    root: R,
    refresh() { help.textContent = fmt('controls'); mid.firstChild.textContent = fmt('firstTo', { n: ctx ? ctx.win : WIN }); if (ctx) H.setScore(ctx.score, ctx.players); },
    setScore(sc, pl) { sides.forEach((x, i) => { x.n.textContent = ctx ? teamName(i) + (ctx.sizes[i] > 1 ? '' : ' · P' + (i + 1)) : pl[i].name; x.sc.textContent = sc[i]; }); },
    banner(t, secs, sub = '') { bT.textContent = t; bS.textContent = sub; banner.classList.add('on'); bannerT = secs || 999; },
    toast(t, secs) { toast.textContent = t; toast.classList.add('on'); toastT = secs; },
    flash(t, side, pts) { flash.textContent = t + (pts ? `  +${pts}` : ''); flash.className = 'cwb-flash on s' + side; flashT = 1.1; },
    meter(m, win) { if (m < 0) { meter.classList.remove('on'); return; } meter.classList.add('on'); mFill.style.height = Math.min(100, m * 100 / 1.12) + '%'; if (win) { mWin.style.bottom = (win[0] * 100 / 1.12) + '%'; mWin.style.height = ((win[1] - win[0]) * 100 / 1.12) + '%'; } meter.classList.toggle('green', win && m >= win[0] && m <= win[1]); },
    placeMeter(x, y) { meter.style.left = x + 34 + 'px'; meter.style.top = y - 40 + 'px'; rel.style.left = x + 'px'; rel.style.top = y - 70 + 'px'; },
    release(t, kind, extra, side) { rel.innerHTML = ''; el('b', kind, rel, t); if (extra) el('small', '', rel, extra); rel.className = 'cwb-release on s' + side; relT = 1.2; },
    clearRelease() { relT = 0; rel.className = 'cwb-release'; },   // the !! of a break takes the space over the head
    tagAt(i, x, y, t) { tags[i].textContent = t; tags[i].style.left = x + 'px'; tags[i].style.top = y + 'px'; tags[i].classList.add('on'); },
    update(dt) {
      if ((bannerT -= dt) <= 0) banner.classList.remove('on'); if ((toastT -= dt) <= 0) toast.classList.remove('on');
      if ((flashT -= dt) <= 0) flash.classList.remove('on'); if ((relT -= dt) <= 0) rel.classList.remove('on');
      if (ctx) sides.forEach((x, i) => x.poss.classList.toggle('on', ctx.poss === i && ctx.phase !== 'over'));
    },
    pause(on, cb) {
      pauseEl.classList.toggle('hidden', !on); if (!on) return; pauseEl.innerHTML = '';
      const p = el('div', 'panel', pauseEl); el('h2', '', p, fmt('paused'));
      [['resume', cb.resume], ['howToPlay', () => howTo(pauseEl, cb)], ['camera', null], ['restart', cb.restart], ['exit', cb.exit]].forEach(([k, f]) => { const b = el('button', '', p, fmt(k)); b.type = 'button'; if (f) b.onclick = f; else ctx.cam.menuButton(b); });
      p.querySelector('button').focus();
    },
    results(w, sc, pl, cb) {
      resEl.classList.remove('hidden'); resEl.innerHTML = '';
      const p = el('div', 'panel', resEl); el('div', 'kicker', p, fmt('title'));
      el('h1', '', p, fmt('wins', { name: teamName(w) })); el('p', '', p, `${teamName(0)} ${fmt('score', { a: sc[0], b: sc[1] })} ${teamName(1)}`);
      const row = el('div', 'acts', p); const armed = performance.now() + 700;
      [['rematch', cb.rematch], ['exit', cb.exit]].forEach(([k, f], i) => { const b = el('button', i ? '' : 'sel', row, fmt(k)); b.type = 'button'; b.onclick = () => { if (performance.now() > armed) f(); }; });
      row.firstChild.focus();
      resEl.onkeydown = e => { const bs = [...row.children], i = bs.indexOf(document.activeElement); if (/arrow(left|right|up|down)/i.test(e.key)) { e.preventDefault(); bs[(i + 1) % 2].focus(); bs.forEach(x => x.classList.toggle('sel', x === document.activeElement)); } };
    },
    hideResults() { resEl.classList.add('hidden'); },
    teamColors(cols) { sides.forEach((x, i) => { x.s.style.boxShadow = `inset 0 -4px 0 ${cols[i]}`; }); },
    call(text, side, col, warn) { const c = calls[side]; if (!c) return; c.textContent = text; c.style.color = col || '#fff'; c.classList.toggle('warn', !!warn); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); },
    placeCalls(pts) { pts.forEach(([x, y], i) => { calls[i].style.left = x + 'px'; calls[i].style.top = y + 'px'; }); },
    announce(text) { ann.textContent = '📣 ' + text; ann.classList.remove('on'); void ann.offsetWidth; ann.classList.add('on'); }
  };
  H.refresh();
  return H;
}

// ------------------------------------------------------------------ v1.28 powers on court (see powers.js for the canon notes)
function powerAdapter() {
  return {
    all: () => ctx.players, opponentsOf: a => foesOf(a), floorY: 0,
    canDodge: f => f.crossT > 0 || f.y > .3,                               // a crossover or a jump goes through a burst
    onTrap: f => { stat('trapSnaps'); popBall(f); },
    // TIME SNARE: the snared handler's dribble stops in time - the ball hangs where it was; whoever gets a hand to it has it
    onSnare: f => { stat('snares'); popBall(f, true); },
    onDodge: () => stat('dodges'),
    onBurst: (f, c, at) => { const dx = f.p.x - at.x, dz = f.p.z - at.z, L = Math.hypot(dx, dz) || 1; f.v.x += dx / L * 6; f.v.z += dz / L * 6; f.snapT = Math.max(f.snapT || 0, .45); popBall(f); },
    afterBurst: (c, at) => { if (Math.hypot(at.x - HOOP.x, at.z - HOOP.z) < 2.6) boardDamage(1, new THREE.Vector3(at.x * .3, (COURT.boardY0 + COURT.boardY1) / 2, COURT.boardZ)); },
    call: (text, a, col, warn) => ctx.hud.call(text, a.idx, col, warn)
  };
}
// a power can knock the ball loose; it never hands it over: whoever gets to it first has it
function stat(k) { const S = ctx.stats || (ctx.stats = {}); S[k] = (S[k] || 0) + 1; }
function popBall(f, frozen) {
  const b = ctx.ball; if (holder() !== f) return;
  if (f.shot) { f.shot = null; f.state = 'idle'; if (f === user()) ctx.hud.meter(-1); }
  b.state = 'loose'; handWorld(f, f.dribHand || 'R', b.p); b.p.y = Math.max(.7, b.p.y);
  if (frozen) b.v.set(0, .6, 0);   // hangs, then drops
  else { const o = nearest(foesOf(f), f.p), dx = f.p.x - o.p.x, dz = f.p.z - o.p.z, L = Math.hypot(dx, dz) || 1, sp = 4 + Math.random() * 3.5;   // knocked away from the caster
    b.v.set(dx / L * sp + (Math.random() - .5) * 2, 2.6, dz / L * sp + (Math.random() - .5) * 2); }
  ctx.lastTouch = f.idx; ctx.hud.flash(fmt('loose'), -1); b.flight = null; ctx.pops = (ctx.pops || 0) + 1; ctx.lastPopT = ctx.t;
}
// the CPU uses its power at sensible moments and reads the human's tells (steps out of a glyph, crosses over a burst)
function powerAI(c, opp, out) {
  if (ctx.phase !== 'live') return;
  const P = ctx.powers, th = P.threatTo(c), b = ctx.ball, mine = holder() === c, theirs = holder() === opp;
  if (th) {
    if (c.dodgeFor !== th) { c.dodgeFor = th; c.dodgeOK = Math.random() < (c.side === 1 ? .6 : .6); }
    if (c.dodgeOK) { const dx = c.p.x - th.at.x, dz = c.p.z - th.at.z, L = Math.hypot(dx, dz) || 1; out.x = dx / L; out.z = dz / L; out.drive = true;
      if (mine && th.def && th.def.kind === 'burst' && c.crossT <= 0) out.act = true; }
  }
  if (!P.canUse(c) || ctx.forms.plan(c) === 'form') return;
  const d = Math.hypot(opp.p.x - c.p.x, opp.p.z - c.p.z), kind = powerFor(c.id).kind, roll = Math.random() < (ctx.opts.demo === 'qa' ? .05 : .02);
  if (!roll) return;
  if (kind === 'untouchable') { if (mine && d < 1.6) out.power = true; return; }
  if (kind === 'trap') { if (theirs && d < 4 && d > 1.6) out.power = true; return; }
  if (kind === 'snare' && theirs && d < 3.2) out.power = true;
  else if (theirs && d < 1.9) out.power = true;                      // defence: rock the handler, ball may come loose
  else if (mine && d < 1.4 && !c.shot) out.power = true;        // offence: clear space for a look
}
// ------------------------------------------------------------------ v1.28 scoring fixture: crack, shatter, whistle, restore
function boardDown() { const it = ctx.scene.userData.boardItem; return !!(it && it.state === 'broken'); }
function boardDamage(k, at) {
  const u = ctx.scene.userData, env = u.env; if (boardDown() || ctx.phase === 'repair') return;
  if (!u.boardItem) u.boardItem = env.glass(u.glass, { min: 0, hp: 99 });
  u.boardHits = (u.boardHits || 0) + k;
  if (u.boardHits < 2) { env.hitBall(at.clone(), new THREE.Vector3(0, 0, -12), 0); return; }
  // second big hit: the glass goes and the rim folds - nobody can score on that
  const it = u.boardItem; it.state = 'broken'; u.glass.visible = false; if (it.crack) it.crack.visible = false; env.burst(at, 44); env.burst(at, 18, '#cfe8ff', 5);
  if (u.rim) u.rim.rotation.x = Math.PI / 2 + .42;
  ctx.chaos.impact(new THREE.Vector3(at.x, .1, COURT.boardZ + .8), .35, '#cfe8ff', { noKnock: true });
  const b = ctx.ball; ctx.repairPoss = b.state === 'held' ? holder().side : b.flight ? ctx.players[b.flight.shooter].side : ctx.poss;
  if (b.flight) b.flight.scored = true;                      // a shot in the air when the glass goes does not count
  ctx.phase = 'repair'; ctx.phaseT = 0; ctx.hud.flash(fmt('whistle'), -1);
  if (ctx.audio) { ctx.audio.crash(); ctx.audio.gasp(); } ctx.crowd.react('gasp', at);
  ctx.inset.show(at, at.clone().add(new THREE.Vector3(1.6, .3, 3.2)), ctx.t);   // the ball is dead: show what broke
  ctx.breaks = (ctx.breaks || 0) + 1; ctx.fixtureBreaks = (ctx.fixtureBreaks || 0) + 1;
}
function restoreBoard(silent) {
  const u = ctx.scene.userData; u.boardHits = 0; u.glass.visible = true; if (u.rim) u.rim.rotation.x = Math.PI / 2;
  const it = u.boardItem; if (it) { it.state = 'ok'; it.hp = 99; if (it.crack) { ctx.scene.remove(it.crack); it.crack = null; } }
}
// ------------------------------------------------------------------ v1.28 side props (dev stand-ins until the venue art lands)
function sideProps(scene) {
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: .7 }), cool = new THREE.MeshStandardMaterial({ color: '#e8762a', roughness: .5 });
  const table = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, 1.6), wood); top.position.y = .76; table.add(top);
  [[-.28, -.7], [.28, -.7], [-.28, .7], [.28, .7]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .72, .06), wood); l.position.set(x, .36, z); table.add(l); });
  const jug = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .42, 14), cool); jug.position.set(0, 1.01, -.3); table.add(jug);
  table.position.set(-8.55, 0, 2.4); table.traverse(o => { o.castShadow = true; }); scene.add(table);
  ctx.chaos.breakable(table, { hp: 2, pieces: 5, pts: 6 });
}
function fanGag(n, at) {
  const lines = ['Heads up in the stands! Somebody get that fan some ice!', 'Oh! Right in the snack tray!', "He's okay, folks! He's okay!", 'Front-row tax, my friends!', 'That one went home with a souvenir!'];
  ctx.hud.announce('ANNOUNCER: ' + lines[(ctx.fanGags = (ctx.fanGags || 0) + 1) % lines.length]);
  ctx.crowd.react('gasp', at || null); if (ctx.audio) ctx.audio.gasp();
  // the camera only goes to the gag once the ball is dead (an inset, never the main camera)
  if (at && ctx.phase !== 'live') ctx.inset.show(at, at.clone().add(new THREE.Vector3(-2.4 * Math.sign(at.x || 1), 1.1, 1.8)), ctx.t);
}
