// Calamity Sports: Kickball (v1.47) - Aaron: "6v6, normal rules plus superpowers". Red's canon six are the Badge Trials list
// (data/sports_canon.json): Rikku, Shinichi, Yuta, Daisuke, Pierre, Rose.
// Rules: 3 innings (level after 3: up to 5), 3 outs a side, 3 strikes (a foul counts as one) is an out, 4 balls is a walk. Outs: a caught fly,
// the ball at the base ahead of a forced runner, a tag, or a thrown ball that hits a runner between bases. Over the fence is a home run.
// 7 runs ends a half. You (team 0) kick first.
// Field: home at the origin, the outfield runs toward -z; first base is on the right (+x).
import { makeSportsCam } from './sportscam.js';
import { THREE, POSES, lerpPose, applyPose, meshIndexReady, makeAthlete, loadAthlete, readKeys, makeRenderer, el, updateGLB, stepCourtLocs, handWorld } from './common.js';
import { makeChaos } from './chaos.js';
import { makePowers, powerFor } from './powers.js';
import { makeForms, makeCaller, superKeys } from './forms.js';
import { AnimGraph, preloadFor } from '../animlib.js';
import { makeVenueAudio, makeCrowd } from './crowd.js';
import { textTex, flag, bench, bottle, bigBoard, drawBoard } from './venue.js';
import { makeBallMesh, BALL_RADIUS } from './balls.js';
import { setOutfit, setTexCap } from '../mesh3d.js';

const DT = 1 / 60, G = 9.8, R = BALL_RADIUS.kickball * 1.5, B = 8.5, FENCE = 30, N = 6;
const BASE = [[0, 0], [B, -B], [0, -2 * B], [-B, -B], [0, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)), LEG = B * Math.SQRT2;
const SPOT = [[0, -9.5], [B + .9, -B - 1.6], [3.4, -2 * B + .6], [-B - .9, -B - 1.6], [-9.5, -21.5], [9.5, -21.5]].map(([x, z]) => new THREE.Vector3(x, 0, z));   // P 1B 2B 3B LF RF
const RULES = { innings: 3, max: 5, runs: 7 };
export const RED = ['rikku', 'shinichi', 'yuta', 'daisuke', 'pierre', 'rose'], BLUE = ['akira', 'nico', 'michelle', 'diego', 'mani', 'nikki'];
const TEAM_COL = { red: '#e2382c', blue: '#2f6cff', green: '#2fae5a', purple: '#8b4bdc' };
const PITCHES = ['straight', 'curve', 'bounce'];
const STR_EN = {
  title: 'CALAMITY KICKBALL', sub: '6 v 6', proto: '3 innings · 3 outs · 3 strikes (a foul counts) · 4 balls is a walk',
  controls: 'Kicking: A / D step sideways, hold J to load up, let go as the ball reaches the ring (early pulls it left, late pushes it right), hold W for a high ball or S for a grounder · Running: J go for the next base, K go back · Pitching: A / D aim, hold J for speed, K changes the pitch · Fielding: WASD run, J throw to the base you point at (right 1st, up 2nd, left 3rd, down home), K throw at the runner, Q switch player · E power · R transform · Esc pause',
  rules: '', top: 'TOP {n}', bottom: 'BOTTOM {n}', outs: 'OUTS', strikes: 'STRIKES', ballsC: 'BALLS', out: 'OUT!', strike: 'STRIKE {n}', strikeout: 'STRUCK OUT!', ball: 'BALL {n}', walk: 'WALK', foul: 'FOUL', homer: 'HOME RUN!', grand: 'GRAND SLAM!',
  caught: 'CAUGHT!', force: 'OUT AT {b}!', tag: 'TAGGED OUT!', peg: 'PEGGED!', safe: 'SAFE!', run: '{name} SCORES!', perfect: 'PERFECT!', early: 'EARLY', late: 'LATE', miss: 'MISSED!', change: 'SWITCH SIDES', youKick: 'YOU KICK', youField: 'YOU FIELD',
  b1: '1ST', b2: '2ND', b3: '3RD', b4: 'HOME', straight: 'STRAIGHT', curve: 'CURVE', bounce: 'BOUNCER', red: 'RED', blue: 'BLUE', wins: '{name} WIN', draw: 'DRAW', score: '{a} – {b}', extra: 'EXTRA INNING',
  tipKick: 'Hold J, let go when the ball reaches the ring', tipRun: 'J: next base · K: go back', tipPitch: 'A / D aim · hold J to pitch · K: {p}', tipField: 'J throw to a base · K throw at the runner', tipWait: 'Get ready…',
  rematch: 'Rematch', exit: 'Sports Menu', paused: 'PAUSED', resume: 'Resume', restart: 'Restart', loading: 'LOADING {name}', howToPlay: 'How to Play', htpRules: 'Rules', htpKeyboard: 'Keyboard', htpPad: 'Controller', htpTouch: 'Touch', back: '← Back'
};
let S = STR_EN, ctx = null;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
const clamp = THREE.MathUtils.clamp, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1;   // -1..1, middle-heavy
const batSide = () => ctx.half, fieldSide = () => 1 - ctx.half, team = s => ctx.pl.filter(a => a.team === s);
const human = s => s === 0 && !ctx.opts.demo;

// ------------------------------------------------------------------ setup
export function setStrings(s) { S = Object.assign({}, STR_EN, s || {}); }
export function start(root, opts = {}) {
  stop(); setOutfit('sports'); setTexCap(512); setStrings(opts.strings); root.classList.add('cwb-root');
  const renderer = makeRenderer(root), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 16 / 9, .1, 220);
  buildField(scene);
  const fill = (t, d, lead) => { const ids = (t && t.length ? t : lead ? [lead, ...d.filter(x => x !== lead)] : d).slice(0, N); for (const x of [...d, ...RED, ...BLUE]) if (ids.length < N && !ids.includes(x)) ids.push(x); return ids; };
  const teams = [fill(opts.team1, RED, opts.p1), fill(opts.team2, BLUE, opts.p2)], cols = opts.colors || ['red', 'blue'], pl = [];
  teams.forEach((ids, side) => ids.forEach((id, k) => {
    const a = makeAthlete(scene, id, side); a.team = side; a.slot = k; a.teamColor = cols[side]; const hk = clamp((a.H - 1.6) / .9, -.4, 1);
    a.speed = 5.4 * (1 - hk * .1); a.kickPow = 1 + hk * .1; a.stun = 0; a.act = null; a.onField = false; a.home = new THREE.Vector3();
    a.ring = new THREE.Mesh(new THREE.RingGeometry(.42, .52, 32), new THREE.MeshBasicMaterial({ color: TEAM_COL[cols[side]] || '#fff', transparent: true, opacity: .8, depthWrite: false })); a.ring.rotation.x = -Math.PI / 2; a.ring.position.y = .02; scene.add(a.ring);
    pl.push(a);
  }));
  const ball = makeBall(scene), hud = makeHud(root, cols);
  const mark = (r0, r1, col, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.visible = false; scene.add(m); return m; };
  ctx = { root, renderer, scene, camera, pl, ball, hud, opts, keys: new Set(), pressed: new Set(), released: new Set(), score: [0, 0], lines: [[], []], inning: 1, half: 0, outs: 0, strikes: 0, balls: 0, up: [0, 0], runners: [], phase: 'loading', phaseT: 0, t: 0, acc: 0, last: performance.now(), raf: 0,
    paused: false, over: false, user: null, load: -1, aim: 0, kind: 0, tip: '', land: mark(.5, .62, '#ffe27a', .9), hit: mark(.52, .6, '#ffffff', .8), zone: mark(.42, .5, '#7affa8', .95), aimM: mark(.14, .24, '#ffb14a', .95), camP: new THREE.Vector3(0, 3.4, 6.6), camA: new THREE.Vector3(0, .9, -8) };
  ctx.onKeyDown = e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
    if ((ctx.paused || ctx.over) && ['enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'tab'].includes(k)) {
      if ((k === 'enter' || k === ' ') && !e.repeat && document.activeElement && document.activeElement.closest('.cwb-pause, .cwb-results')) { e.preventDefault(); document.activeElement.click(); } return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'j', 'k', 'l', 'q', 'e', 'r', 'shift', 'escape', 'enter'].includes(k) && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (k === 'escape') { if (!ctx.over) togglePause(); return; }
    ctx.cam.key(k, true); if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !ctx.paused && !ctx.over) { ctx.cam.next(); return; }
    if (e.repeat) return; if (!ctx.keys.has(k)) ctx.pressed.add(k); ctx.keys.add(k);
  };
  ctx.onKeyUp = e => { const k = e.key.toLowerCase(); ctx.cam.key(k, false); ctx.keys.delete(k); ctx.released.add(k); };
  ctx.onResize = resize;
  ctx.crowd = makeCrowd(scene, seats(), { on: opts.crowd !== false }); ctx.audio = makeVenueAudio({ crowd: opts.crowd !== false, volume: opts.volume, mute: opts.mute });
  addEventListener('keydown', () => ctx && ctx.audio && ctx.audio.resume(), { once: true });
  const on = opts.powers !== false, ooh = a => { ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); };
  ctx.powersOn = on;
  ctx.chaos = makeChaos(scene, { root: hud.root, crowd: ctx.crowd, field: { x0: -24, x1: 24, z0: -34, z1: 8 }, athletes: pl, demo: !!opts.demo, rate: on ? .8 : 0, volume: opts.volume, mute: opts.mute, ground: '#3a4a26', user: () => ctx.user });
  if (!on) hud.root.classList.add('cw-no-powers');
  ctx.call = makeCaller(hud.root, a => ctx.cam.place(a, _w.set(a.p.x, a.H + .9, a.p.z), ctx.camera, root.clientWidth, root.clientHeight));
  ctx.powers = makePowers(scene, ctx.chaos, { all: () => pl.filter(a => a.onField), opponentsOf: a => pl.filter(o => o.team !== a.team && o.onField), floorY: 0, canDodge: () => false, onSnare: f => { f.stun = Math.max(f.stun, .8); }, onTrap: f => { f.stun = Math.max(f.stun, .9); },
    onBurst: (f, c, at) => { const dx = f.p.x - at.x, dz = f.p.z - at.z, L = Math.hypot(dx, dz) || 1; if (ball.holder === f) drop(f, 4); ctx.chaos.knock(f, new THREE.Vector3(dx / L, 0, dz / L), .3); }, call: (...z) => ctx.call(...z) }, { on, onUse: ooh });
  ctx.forms = makeForms(scene, ctx.chaos, pl, { on, colourOf: a => a.teamColor, onUse: ooh });
  addEventListener('keydown', ctx.onKeyDown, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  ctx.cam = makeSportsCam({ sport: 'kickball', root: hud.root, canvas: renderer.domElement, room: [30, -34, 26, 34], roof: 14, S: () => S, me: () => ctx.user || pl[0], ball: () => ball.p, steer: true, fov: port => port ? 62 : 46,
    look: (me, b, was) => { const dx = b.x - me.p.x, dz = b.z - me.p.z; return Math.hypot(dx, dz) > 1 ? Math.atan2(dx, dz) : was; },
    frame: (view, me, b, port) => view === 'bird' ? { pos: [0, port ? 40 : 30, -9], at: [0, 0, -11], fov: port ? 62 : 54 } : { pos: [me.p.x * .8, 3.4, me.p.z + (port ? 8 : 5.6)], at: [(b.x + me.p.x) / 2, .9, Math.min(me.p.z - 3, b.z)], fov: port ? 62 : 48 } });
  resize(); hud.banner(fmt('loading', { name: teams.flat().length + ' / ' + teams.flat().length }), 99);
  let n = 0; const tick = p => p.then(() => { if (ctx) ctx.hud.banner(fmt('loading', { name: ++n + ' / ' + pl.length }), 99); });
  // four at a time: twelve bodies at once would be too much for a phone
  meshIndexReady.then(async () => { preloadFor('sports_soccer').catch(() => {}); const q = pl.slice(), me = ctx; const lane = async () => { while (q.length && ctx === me) await tick(loadAthlete(q.shift())); }; await Promise.all([lane(), lane(), lane()]); await preloadFor('sports_soccer').catch(() => {}); }).then(() => {
    if (!ctx || ctx.root !== root || ctx.pl !== pl) return; pl.forEach(a => { a.sg = a.noRig ? null : new AnimGraph(a.model, 'sports_soccer', {}); }); newMatch(); if (!opts.lite) ctx.forms.load();
  });
  ctx.raf = requestAnimationFrame(loop); return ctx;
}
export function stop() {
  setOutfit(null); setTexCap(1024); if (!ctx) return; cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKeyDown, true); removeEventListener('keyup', ctx.onKeyUp, true); removeEventListener('resize', ctx.onResize);
  if (ctx.audio) ctx.audio.stop(); ctx.forms.stop(); ctx.renderer.dispose(); ctx.renderer.domElement.remove(); ctx.hud.root.remove(); ctx.root.classList.remove('cwb-root'); ctx = null;
}
export const debug = () => ctx;
export function debugAdvance(n, keys = [], paint = true) {
  if (!ctx) return null; ctx.manual = true; const held = new Set(keys.map(k => k.toLowerCase()));
  for (const k of held) if (!ctx.keys.has(k)) ctx.pressed.add(k); for (const k of ctx.keys) if (!held.has(k)) ctx.released.add(k); ctx.keys = held;
  for (let i = 0; i < n; i++) { if (ctx.phase !== 'loading') step(); ctx.pressed.clear(); ctx.released.clear(); }
  if (paint) draw(Math.min(.1, n * DT)); const b = ctx.ball;
  return { phase: ctx.phase, score: ctx.score.slice(), inning: ctx.inning, half: ctx.half, outs: ctx.outs, strikes: ctx.strikes, balls: ctx.balls, state: b.state, ball: [+b.p.x.toFixed(1), +b.p.y.toFixed(1), +b.p.z.toFixed(1)], runners: ctx.runners.map(r => [r.a.name, +r.u.toFixed(2), r.goal]) };
}
function resize() { const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight; ctx.renderer.setSize(w, h, false); Object.assign(ctx.renderer.domElement.style, { width: '100%', height: '100%' }); ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); }

// ------------------------------------------------------------------ the kickball field: a sunny late-afternoon diamond in the sports park
function groundTex() {
  const W = 1536, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), k = W / 76, X = x => (x + 38) * k, Z = z => (z + 52) * k;
  g.fillStyle = '#3f7a35'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 26; i++) { g.save(); g.translate(X(0), Z(0)); g.rotate(-Math.PI / 4); g.fillStyle = i % 2 ? '#478840' : '#3b7433'; g.fillRect((-2 + i * 3) * k, -78 * k, 3 * k + 1, 90 * k); g.restore(); }
  g.fillStyle = '#6b4a30'; g.beginPath(); g.arc(X(0), Z(0), (FENCE + 2.2) * k, 0, 7); g.arc(X(0), Z(0), (FENCE - 1.6) * k, 0, 7, true); g.fill();   // warning track
  g.fillStyle = '#b98352'; g.beginPath(); g.moveTo(X(0), Z(3.4)); g.arc(X(0), Z(-9), 15.2 * k, Math.PI * .2, Math.PI * .8, true); g.closePath(); g.fill(); g.beginPath(); g.arc(X(0), Z(0), 3.6 * k, 0, 7); g.fill();
  g.fillStyle = '#458640'; g.beginPath(); g.moveTo(X(0), Z(-1.9)); g.lineTo(X(B - 1.9), Z(-B)); g.lineTo(X(0), Z(-2 * B + 1.9)); g.lineTo(X(-B + 1.9), Z(-B)); g.closePath(); g.fill();
  g.fillStyle = '#b98352'; g.beginPath(); g.arc(X(0), Z(-9.5), 1.5 * k, 0, 7); g.fill();
  g.globalAlpha = .07; for (let i = 0; i < 30000; i++) { g.fillStyle = i % 2 ? '#fff2cc' : '#1a2410'; g.fillRect(Math.random() * W, Math.random() * W, 2, 2); } g.globalAlpha = 1;
  g.strokeStyle = '#fbf6ea'; g.lineWidth = .13 * k; g.beginPath(); g.moveTo(X(-FENCE * .707), Z(-FENCE * .707)); g.lineTo(X(0), Z(0)); g.lineTo(X(FENCE * .707), Z(-FENCE * .707)); g.stroke();
  [-1, 1].forEach(s => g.strokeRect(X(s * 1.25 - .6), Z(-1), 1.2 * k, 2.2 * k)); g.strokeRect(X(-.7), Z(-9.6), 1.4 * k, .2 * k);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buildField(scene) {
  const sky = document.createElement('canvas'); sky.width = 16; sky.height = 256; const q = sky.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3f78c4'); gr.addColorStop(.5, '#9cc4e6'); gr.addColorStop(.72, '#ffe0b0'); gr.addColorStop(1, '#e8b98a'); q.fillStyle = gr; q.fillRect(0, 0, 16, 256);
  const st = new THREE.CanvasTexture(sky); st.colorSpace = THREE.SRGBColorSpace; scene.background = st; scene.fog = new THREE.Fog('#d8c8b0', 70, 170);
  scene.add(new THREE.HemisphereLight('#e6f0ff', '#5a6a3a', 1.25));
  const sun = new THREE.DirectionalLight('#ffe6bf', 2.5); sun.position.set(-18, 26, 12); sun.target.position.set(0, 0, -12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); scene.add(sun, sun.target);
  const add = (geo, mat, x, y, z, ry = 0, sh = false) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = sh; m.receiveShadow = true; scene.add(m); return m; }, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
  const f = add(new THREE.PlaneGeometry(76, 76), std('#fff', { map: groundTex(), roughness: .95 }), 0, 0, -14); f.rotation.x = -Math.PI / 2;
  const far = add(new THREE.PlaneGeometry(320, 320), std('#4a7a3c', { roughness: 1 }), 0, -.02, -20); far.rotation.x = -Math.PI / 2;
  const white = std('#fdfbf4', { roughness: .5 }); [1, 2, 3].forEach(i => add(new THREE.BoxGeometry(.6, .1, .6), white, BASE[i].x, .05, BASE[i].z, i === 2 ? Math.PI / 4 : Math.PI / 4, true));
  const plate = add(new THREE.CylinderGeometry(.42, .42, .04, 5), white, 0, .02, 0, Math.PI);
  // outfield fence with sponsor boards, foul poles, bleachers and trees behind it
  const ads = [['CALAMITY SPORTS', '#0a0c16', '#c9a24a'], ['BADGE TRIALS', '#5a1016', '#ffd0b0'], ['SUPER SPORTS ARENA', '#0c2348', '#a8d0ff']].map(([t, bg, fg]) => textTex(t, { w: 1024, h: 192, bg, fg, size: .6 }));
  const n = 12, seg = Math.PI / 2 / n, w = 2 * FENCE * Math.tan(seg / 2) + .06, rail = std('#e8c24a', { metalness: .4, roughness: .4 }), tier = std('#6a6470'), seat = [std('#b8402c'), std('#2c5aa8')];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 4 + (i + .5) * seg, x = Math.sin(a), z = -Math.cos(a), r = FENCE + .25;
    add(new THREE.BoxGeometry(w, 1.7, .16), std('#fff', { map: ads[i % 3], roughness: .7 }), x * r, .85, z * r, -a, true); add(new THREE.BoxGeometry(w, .09, .24), rail, x * r, 1.74, z * r, -a);
    if (Math.abs(i - (n - 1) / 2) > .9) for (let k = 0; k < 4; k++) { add(new THREE.BoxGeometry(w * 1.12 + k * .2, .7, 1.2), tier, x * (r + 3 + k * 1.2), .9 + k * .7, z * (r + 3 + k * 1.2), -a); add(new THREE.BoxGeometry(w * 1.08 + k * .2, .16, .5), seat[i % 2], x * (r + 3.05 + k * 1.2), 1.32 + k * .7, z * (r + 3.05 + k * 1.2), -a); } }
  [-1, 1].forEach(s => { const x = s * (FENCE + .2) * .707, z = -(FENCE + .2) * .707; add(new THREE.CylinderGeometry(.09, .09, 7, 8), std('#ffd23a'), x, 3.5, z, 0, true); });
  const trunk = std('#5a4030'), leaf = [std('#3f7a3a'), std('#4f8c3f'), std('#356a38')]; for (let i = 0; i < 22; i++) { const a = -1.35 + i * .13, r = 48 + (i * 7) % 9; const x = Math.sin(a) * r, z = -Math.cos(a) * r, h = 4 + (i * 5) % 4; add(new THREE.CylinderGeometry(.3, .45, h, 6), trunk, x, h / 2, z); add(new THREE.IcosahedronGeometry(2.8 + (i % 3) * .5, 1), leaf[i % 3], x, h + 1.6, z); }
  // the two team benches along the foul lines
  [-1, 1].forEach((s, i) => { for (let k = 0; k < 2; k++) bench(scene, new THREE.Vector3(s * (7.2 + k * 2.9), 0, 1.2 - k * 2.9), s * -Math.PI / 4, 3, i ? '#1e3a8a' : '#8a1e1e'); bottle(scene, new THREE.Vector3(s * 5.4, 0, 2.6), i ? '#3a8ae0' : '#e05a3a'); });
  const u = scene.userData; u.board = bigBoard(scene, new THREE.Vector3(0, 6.4, -FENCE - 5), 0, 8, 3, false); add(new THREE.BoxGeometry(.3, 5, .3), std('#3a3844'), -2.6, 2.5, -FENCE - 5.3); add(new THREE.BoxGeometry(.3, 5, .3), std('#3a3844'), 2.6, 2.5, -FENCE - 5.3); u.key = '';
  u.flags = [-1, 1].map((s, k) => flag(scene, new THREE.Vector3(s * 6.4, 0, -FENCE - 2.4), k ? '#2a58c8' : '#c8302c', 5.5, 1.6, 1));
}
function seats() { const out = []; const n = 12, seg = Math.PI / 2 / n; let c = 0; for (let i = 0; i < n; i++) { if (Math.abs(i - (n - 1) / 2) <= .9) continue; for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) { c++; if ((c * 37 + k * 11) % 9 < 3) continue; const a = -Math.PI / 4 + (i + (j + .5) / 6) * seg, r = FENCE + 3.3 + k * 1.2; out.push({ x: Math.sin(a) * r, y: 1.42 + k * .7, z: -Math.cos(a) * r, yaw: -a }); } } return out; }
function makeBall(scene) {
  const m = makeBallMesh('kickball', R, 28); m.castShadow = true; scene.add(m);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(R * 1.1, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  return { mesh: m, shadow: sh, p: new THREE.Vector3(), v: new THREE.Vector3(), holder: null, state: 'hold', spin: 0, bounced: false, to: 0, peg: false, curve: 0, path: [], thrower: null };
}

// ------------------------------------------------------------------ match flow
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function newMatch() {
  Object.assign(ctx, { score: [0, 0], lines: [[], []], inning: 1, half: 0, up: [0, 0], over: false }); ctx.pl.forEach(p => { p.celebrating = false; p.cele = null; }); ctx.hud.hideResults(); ctx.forms.reset(); ctx.chaos.reset(); ctx.powers.reset();
  ctx.hud.banner(fmt('title'), 2.4, fmt('sub')); ctx.hud.toast(fmt('proto'), 5); startHalf(true);
}
function startHalf(first) {
  ctx.outs = 0; ctx.runners = []; ctx.lines[ctx.half][ctx.inning - 1] = 0; ctx.chaos.endPower();
  const f = team(fieldSide()), b = team(batSide()); f.forEach((a, k) => { a.job = k; a.spot = SPOT[k]; a.onField = true; }); b.forEach(a => { a.job = -1; a.onField = false; });
  ctx.pl.forEach(a => { a.act = null; a.stun = 0; if (first) { place(a, spotOf(a)); } });
  if (!first) { ctx.hud.banner(fmt('change'), 2, fmt(human(batSide()) ? 'youKick' : human(fieldSide()) ? 'youField' : 'sub')); }
  ctx.phase = 'swap'; ctx.phaseT = 0; ctx.swapLen = first ? 2.4 : 2.8; ctx.batter = null; takeBall(f[0]); nextUp(true);
}
function place(a, v) { a.p.set(v.x, 0, v.z); a.v.set(0, 0, 0); a.yaw = Math.atan2(-a.p.x, -a.p.z || -1); }
function spotOf(a) {   // fielders at their positions, the kicking team by its bench, the next one up near the plate
  if (a.team === fieldSide()) return a.spot; const s = a.team ? 1 : -1, at = (a.slot - ctx.up[a.team] % N + N) % N; return a.home.set(s * (4.6 + at * .95), 0, 3.2 - at * .95 + (at % 2) * .5);
}
function count0() { ctx.strikes = 0; ctx.balls = 0; ctx.hud.score(); }
function nextUp(quiet) {
  const s = batSide(), t = team(s); ctx.batter = t[ctx.up[s] % N]; ctx.batter.onField = true; ctx.batter.act = null; count0(); ctx.newBatter = true; if (!quiet) toPitch();
}
function toPitch() {
  ctx.phase = 'set'; ctx.phaseT = 0; ctx.load = -1; ctx.swing = null; ctx.pitchT = 0; ctx.fair = false; ctx.caughtFly = false; ctx.play = null; ctx.chaos.endPower();
  team(fieldSide()).forEach(a => { a.chase = false; a.cover = 0; }); ctx.runners.forEach(r => { r.u = Math.round(r.u); r.goal = r.start = r.u; r.back = false; r.dash = 0; });
  ctx.cpuPitch = { x: rnd() * .85, sp: .35 + Math.random() * .55, kind: Math.random() < .5 ? 0 : 1 + (Math.random() * 2 | 0), wait: .7 + Math.random() * .7 }; ctx.aim = 0; ctx.stand = 0; ctx.powerPitch = false; ctx.powerKick = false;
  ctx.kick = { err: rnd() * .24, load: .35 + Math.random() * .65, z: Math.random() < .42 ? -1 : Math.random() < .5 ? 1 : 0, x: rnd() };
  ctx.hud.score();
}
function takeBall(a) { const b = ctx.ball; b.holder = a; b.state = 'hold'; b.v.set(0, 0, 0); b.to = 0; b.peg = false; b.live = false; a.holdT = 0; }
function out(r, why, v = {}) {
  ctx.outs++; if (r) { ctx.runners = ctx.runners.filter(x => x !== r); r.a.onField = false; r.a.leaving = true; }
  ctx.hud.flash(fmt(why, v), fieldSide()); ctx.hud.score(); if (r && r.a) { r.a.whoops = 1.4; } if (ctx.audio) (ctx.audio.ooh || ctx.audio.gasp).call(ctx.audio); ctx.crowd.react('ooh', ctx.ball.p);
  if (ctx.outs >= 3 && ctx.phase === 'live') endPlay(1.6);
}
function score1(r) {
  const s = batSide(); if (ctx.outs >= 3) return; ctx.runners = ctx.runners.filter(x => x !== r); r.a.onField = false; r.a.leaving = true; ctx.score[s]++; ctx.lines[s][ctx.inning - 1]++;
  ctx.hud.flash(fmt('run', { name: r.a.name }), s); ctx.hud.score(); ctx.crowd.react('cheer', r.a.p); if (ctx.audio) ctx.audio.cheer(.8); ctx.chaos.gain(r.a, 14);
}
function endPlay(wait = 1) { if (ctx.phase === 'dead') return; ctx.phase = 'dead'; ctx.phaseT = 0; ctx.deadLen = wait; ctx.land.visible = false; }
function afterPlay() {   // what comes next once a play is dead
  const s = batSide(), lead = ctx.score[s] > ctx.score[1 - s];
  const walkOff = s === 1 && ctx.inning >= RULES.innings && lead;
  if (walkOff) return finish();
  if (ctx.outs >= 3 || ctx.lines[s][ctx.inning - 1] >= RULES.runs) {
    ctx.up[s]++;
    if (s === 0 && ctx.inning >= RULES.innings && ctx.score[1] > ctx.score[0]) return finish();
    if (s === 1) { if (ctx.inning >= RULES.innings && ctx.score[0] !== ctx.score[1] || ctx.inning >= RULES.max) return finish(); ctx.inning++; if (ctx.inning > RULES.innings) ctx.hud.toast(fmt('extra'), 3); }
    ctx.half = 1 - s; return startHalf(false);
  }
  if (ctx.batDone) { ctx.up[s]++; ctx.batDone = false; ctx.phase = 'swap'; ctx.phaseT = 0; ctx.swapLen = 1.1; const p = team(fieldSide())[0]; if (ctx.ball.holder !== p) { ctx.ball.return = p; } nextUp(true); }
  else { ctx.phase = 'swap'; ctx.phaseT = 0; ctx.swapLen = .7; ctx.ball.return = team(fieldSide())[0]; }
}
function finish() { const [a, b] = ctx.score; ctx.winner = a === b ? -1 : a > b ? 0 : 1; ctx.phase = 'over'; ctx.phaseT = 0; ctx.pl.forEach(p => { p.celebrating = p.team === ctx.winner; p.cele = null; }); if (ctx.audio) ctx.audio.cheer(1); ctx.crowd.react('cheer', ctx.ball.p); }

// ------------------------------------------------------------------ one tick
function step() {
  ctx.t += DT; ctx.phaseT += DT; const raw = readKeys(ctx), k = superKeys(ctx), pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null, lb = !!(pad && pad.buttons[4] && pad.buttons[4].pressed);
  const inp = { ...raw, q: ctx.pressed.has('q') || ctx.pressed.has('l') || (lb && !ctx.lbWas) }; ctx.lbWas = lb;
  for (const a of ctx.pl) { a.stun = Math.max(0, a.stun - DT); if (a.whoops) a.whoops = Math.max(0, a.whoops - DT); if (a.act && (a.act.t += DT) > a.act.len) a.act = null; if (a.dash) a.dash = Math.max(0, a.dash - DT); }
  ctx.tip = '';
  if (ctx.phase === 'over') { ctx.pl.forEach(a => a.v.multiplyScalar(.85)); if (ctx.phaseT > 2 && !ctx.over) { ctx.over = true; ctx.hud.results(ctx.winner, { rematch: newMatch, exit: () => ctx.opts.onExit && ctx.opts.onExit() }); ctx.opts.onResult && ctx.opts.onResult({ score: ctx.score.slice(), names: [fmt('red'), fmt('blue')], winner: ctx.winner }); } return; }
  if (ctx.phase === 'swap') swapStep();
  else if (ctx.phase === 'set') setStep(inp);
  else if (ctx.phase === 'pitch') pitchStep(inp);
  else if (ctx.phase === 'live') liveStep(inp);
  else if (ctx.phase === 'dead') { ballFly(); ctx.runners.forEach(r => runTo(r)); team(fieldSide()).forEach(a => stand(a)); if (ctx.phaseT > ctx.deadLen) afterPlay(); }
  bench6(); supers(k); ctx.chaos.step(DT); ctx.powers.step(DT); ctx.forms.step(DT);
  for (const a of ctx.pl) move(a);
}
function bench6() { for (const a of team(batSide())) if (!a.onField) { const t = spotOf(a); go(a, t, .25, flat(a.p, t) > 6); if (flat(a.p, t) < .5) a.leaving = false; } }
function swapStep() {
  const b = ctx.ball, f = team(fieldSide()); f.forEach(a => go(a, a.spot, .25, true)); ctx.runners.forEach(r => runTo(r)); if (ctx.batter) go(ctx.batter, batSpot(), .15, true);
  if (b.return) { const h = b.holder; if (h && h !== b.return && ctx.phaseT > .15) { lob(h, b.return); b.return = null; } else if (!h || h === b.return) { if (!h) takeBall(b.return); b.return = null; } }
  ballFly(); if (ctx.phaseT > ctx.swapLen) { const near = ctx.batter && flat(ctx.batter.p, batSpot()) < .8 && f.every(a => flat(a.p, a.spot) < 1.6); if (near || ctx.phaseT > ctx.swapLen + 3.5) { f.forEach(a => { if (flat(a.p, a.spot) > 3) place(a, a.spot); }); if (flat(ctx.batter.p, batSpot()) > .8) place(ctx.batter, batSpot()); takeBall(f[0]); toPitch(); } }
}
const batSpot = () => _v.set((ctx.stand || 0) - .22, 0, .75).clone();
const pitcher = () => team(fieldSide())[0];
function setStep(inp) {
  const P = pitcher(), c = ctx.cpuPitch, mine = human(fieldSide()); ctx.user = mine ? P : human(batSide()) ? ctx.batter : null;
  team(fieldSide()).forEach(a => stand(a)); ctx.runners.forEach(r => runTo(r)); batterStep(inp, false); ballFly();
  if (mine) {
    ctx.tip = fmt('tipPitch', { p: fmt(PITCHES[ctx.kind]) }); ctx.aim = clamp(ctx.aim + inp.x * DT * 1.3, -.95, .95); if (inp.bDown) ctx.kind = (ctx.kind + 1) % 3;
    if (inp.aDown) ctx.load = 0; if (ctx.load >= 0) { ctx.load = Math.min(1, ctx.load + DT * 1.15); ctx.hud.power(ctx.load); if (!inp.a) return pitch(ctx.aim, ctx.load, ctx.kind); }
    if (ctx.phaseT > 9) pitch(ctx.aim, .5, ctx.kind);
  } else { if (human(batSide())) ctx.tip = fmt('tipKick'); if (ctx.phaseT > c.wait + (ctx.newBatter ? .6 : 0)) pitch(c.x, c.sp, c.kind); }
}
function pitch(x, sp, kind) {
  ctx.newBatter = false; ctx.hud.power(-1); ctx.load = -1; const P = pitcher(), b = ctx.ball, wild = Math.max(0, sp - .85) * 1.6, v = (7.2 + sp * 5.8) * (P.form ? 1.12 : 1) * (ctx.powerPitch ? 1.3 : 1), tx = x + rnd() * (.06 + wild);
  P.act = { kind: 'bowl', t: 0, len: .7, face: 0 }; b.holder = null; b.state = 'pitch'; b.kind = kind; b.p.set(P.p.x + .2, .45, P.p.z + .7); const T = -b.p.z / v;
  b.curve = kind === 1 ? (Math.random() < .5 ? -1 : 1) * (2.4 + (ctx.powerPitch ? 2 : 0)) : 0; b.v.set((tx - b.p.x - .5 * b.curve * T * T) / T, kind === 2 ? 2.6 : .2, v); b.aimX = tx; b.bounced = false; b.live = true;
  if (ctx.powerPitch) { ctx.chaos.powerBall(b, P, { what: 'PITCH', hits: 1, life: 1.6, power: .5 }); }
  ctx.phase = 'pitch'; ctx.phaseT = 0; if (ctx.audio && ctx.audio.whoosh) ctx.audio.whoosh();
}
const IDEAL = .17;   // the leg takes this long to come through
function batterStep(inp, rolling) {
  const a = ctx.batter; if (!a) return; const b = ctx.ball, mine = human(batSide()), tl = rolling ? -b.p.z / b.v.z : 9;
  if (mine) {
    ctx.user = a; if (!ctx.swing) { ctx.stand = clamp((ctx.stand || 0) + inp.x * DT * 1.5, -.75, .75); if (rolling) ctx.tip = fmt('tipKick'); }
    if (inp.aDown && !ctx.swing) ctx.load = 0; if (ctx.load >= 0 && !ctx.swing) { ctx.load += DT; ctx.hud.power(Math.min(1, ctx.load / .75)); if (!inp.a) { if (rolling && tl < .75) swing(Math.min(1, ctx.load / .75), tl - IDEAL, inp.x, inp.z); else { ctx.load = -1; ctx.hud.power(-1); } } }
  } else if (rolling && !ctx.swing) {
    const x = b.aimX, K = ctx.kick; if (K.go == null) { const strike = Math.abs(x) < .55; K.go = Math.random() < (strike ? .93 : ctx.strikes === 2 ? .5 : .24); }
    if (K.go) { ctx.stand += clamp(x - ctx.stand, -DT * 1.2, DT * 1.2); if (tl - IDEAL <= K.err + (ctx.powerPitch ? .04 : 0)) swing(K.load, tl - IDEAL, K.x, K.z); }
  }
  if (!ctx.swing) { const t = batSpot(); go(a, t, .04); a.faceB = true; }
}
function swing(pow, err, ix, iz) { ctx.swing = { t: 0, pow, err, ix, iz, done: false }; ctx.load = -1; ctx.hud.power(-1); ctx.batter.act = { kind: 'kick', t: 0, len: .62, face: Math.PI }; }
function pitchStep(inp) {
  const b = ctx.ball, sw = ctx.swing; team(fieldSide()).forEach(a => stand(a)); ctx.runners.forEach(r => runTo(r)); batterStep(inp, true);
  b.v.x += b.curve * DT; b.v.y -= G * DT; b.p.addScaledVector(b.v, DT); if (b.p.y < R) { b.p.y = R; b.v.y = b.kind === 2 && Math.abs(b.v.y) > 1 ? -b.v.y * .82 : 0; } b.spin += b.v.length() * DT / R;
  if (sw && !sw.done) { sw.t += DT; if (sw.t >= IDEAL) { sw.done = true; const off = b.p.x - ctx.stand, late = Math.abs(sw.err); if (late < .25 && Math.abs(off) < .62 && b.p.y < 1) return contact(sw, off); ctx.hud.flash(fmt('miss') + '  ' + fmt(sw.err > 0 ? 'early' : 'late'), fieldSide()); } }
  if (b.p.z > 1.7) { const strike = !!sw || Math.abs(b.aimX) < .55; ctx.chaos.endPower(); b.v.multiplyScalar(.3);
    if (strike) strike1(false); else { ctx.balls++; ctx.hud.score(); if (ctx.balls >= 4) { ctx.hud.flash(fmt('walk'), batSide()); walk(); } else ctx.hud.flash(fmt('ball', { n: ctx.balls }), batSide()); endPlay(.8); } }
}
function strike1(foul) { ctx.strikes++; ctx.hud.score(); if (ctx.strikes >= 3) { ctx.batDone = true; const a = ctx.batter; ctx.batter = null; a.onField = false; a.leaving = true; out(null, 'strikeout'); endPlay(1.3); } else { ctx.hud.flash(foul ? fmt('foul') : fmt('strike', { n: ctx.strikes }), fieldSide()); endPlay(foul ? 1.1 : .8); } }
function walk() {   // the kicker takes first; only runners with nowhere to stand move up
  const s = new Set(ctx.runners.map(r => r.goal)); let n = 1; while (s.has(n)) n++; ctx.runners.forEach(r => { if (r.goal < n) { r.goal++; r.start = r.goal; } }); addRunner(1); ctx.batDone = true;
}
function addRunner(goal) { const a = ctx.batter, r = { a, u: 0, goal, start: 0, back: false, forced: true, think: 0 }; a.act = null; a.faceB = false; ctx.runners.push(r); ctx.batter = null; return r; }
function contact(sw, off) {
  const b = ctx.ball, a = ctx.batter, q = clamp(1 - Math.max(0, Math.abs(sw.err) - .035) / .215, 0, 1), pw = ctx.powerKick, per = Math.abs(sw.err) < .045;
  const ang = -sw.err * 5 + sw.ix * .3 + off * .55 + rnd() * .05, loft = clamp((sw.iz < -.3 ? .6 : sw.iz > .3 ? .05 : .3) + (1 - q) * rnd() * .35, .02, 1.05), sp = (8 + sw.pow * 12.6) * (.55 + .45 * q) * a.kickPow * (per ? 1.06 : 1) * (pw ? 1.22 : 1);
  b.v.set(Math.sin(ang) * Math.cos(loft) * sp, Math.sin(loft) * sp, -Math.cos(ang) * Math.cos(loft) * sp); b.p.y = Math.max(b.p.y, R + .02); b.state = 'kicked'; b.holder = null; b.bounced = false; b.curve = 0; b.live = true; b.kicker = a; b.free = 0; ctx.pl.forEach(x => { x.tryT = -9; });
  ctx.chaos.endPower(); if (pw) { ctx.chaos.powerBall(b, a, { label: powerFor(a.id).name + '!', hits: 2, life: 2.2, power: .9 }); ctx.powerKick = false; }
  if (ctx.audio && ctx.audio.kick) ctx.audio.kick(sw.pow); else if (ctx.audio && ctx.audio.thud) ctx.audio.thud(sw.pow); ctx.chaos.impact(_w.set(b.p.x, .2, b.p.z), per ? .25 : .08, '#ffe6b0', { noKnock: true });
  ctx.hud.flash(per ? fmt('perfect') : sw.err > .09 ? fmt('early') : sw.err < -.09 ? fmt('late') : '', batSide()); if (per) ctx.chaos.gain(a, 16); ctx.chaos.gain(a, 8);
  ctx.phase = 'live'; ctx.phaseT = 0; ctx.stillT = 0; ctx.fair = Math.abs(ang) < Math.PI / 4 ? 'maybe' : false; ctx.batDone = true; ctx.homer = false; ctx.first = null; predict();
  if (Math.abs(ang) > Math.PI / 4) { ctx.foulT = 0; ctx.fair = false; ctx.pendingBat = a; ctx.batDone = false; return; }
  ctx.fly = b.path.hang > .75; const r0 = addRunner(1); r0.kicker = true; r0.wind = .3;
  forceFlags(); ctx.runners.forEach(r => { if (r.forced && !r.kicker) { if (ctx.fly) r.wait = true; else advance(r); } else if (!r.kicker && ctx.fly) r.wait = true; });
}
function forceFlags() { const s = new Set(ctx.runners.map(r => r.start)); ctx.runners.forEach(r => { r.forced = !ctx.caughtFly; for (let i = 0; i < r.start; i++) if (!s.has(i)) r.forced = false; }); }

// ------------------------------------------------------------------ ball in play
function fly1(p, v, dt) { const s = v.length(), d = .013 * s; v.x -= v.x * d * dt; v.y -= (G + v.y * d) * dt; v.z -= v.z * d * dt; p.addScaledVector(v, dt); let hop = false; if (p.y < R) { p.y = R; hop = true; if (v.y < -1.4) { v.y *= -.52; v.x *= .8; v.z *= .8; } else v.y = 0; } if (p.y <= R + .01) { const f = Math.max(0, 1 - 1.3 * dt); v.x *= f; v.z *= f; }
  const r = Math.hypot(p.x, p.z); if (r > FENCE - R && p.y < 1.75 && p.z < 0) { const nx = p.x / r, nz = p.z / r, d2 = v.x * nx + v.z * nz; if (d2 > 0) { v.x -= 1.5 * d2 * nx; v.z -= 1.5 * d2 * nz; p.x = nx * (FENCE - R); p.z = nz * (FENCE - R); } } return hop; }
function predict() { const b = ctx.ball, p = b.p.clone(), v = b.v.clone(), out = []; let hang = 0; for (let i = 0; i < 300; i++) { const h = fly1(p, v, DT); if (h && !hang && !b.bounced) { hang = i * DT; out.land = p.clone(); } if (i % 6 === 0) out.push(p.clone()); } out.hang = b.bounced ? 0 : hang || 5; b.path = out; b.pathT = 0; }
function ballFly() {
  const b = ctx.ball; if (b.holder) { const a = b.holder; a.holdT = (a.holdT || 0) + DT; return; } b.pathT += DT; b.spin += b.v.length() * DT / R;
  const hop = fly1(b.p, b.v, DT); if (hop && b.state === 'kicked') b.bounced = true;
  if (b.state === 'throw' && b.recv && (ctx.phase === 'swap' || ctx.phase === 'dead') && flat(b.p, b.recv.p) < 1) takeBall(b.recv);
}
function lob(a, to) { const b = ctx.ball; a.act = { kind: 'throw', t: 0, len: .5, face: null }; b.holder = null; b.state = 'throw'; b.live = false; b.peg = false; b.recv = to; b.p.set(a.p.x, a.H * .8, a.p.z); const d = flat(a.p, to.p), T = Math.max(.35, d / 13); b.v.set((to.p.x - b.p.x) / T, (1.1 - b.p.y + .5 * G * T * T) / T, (to.p.z - b.p.z) / T); }
function drop(a, sp) { const b = ctx.ball; b.holder = null; b.state = 'loose'; b.live = true; b.peg = false; b.recv = null; b.to = 0; const g = Math.random() * 6.3; b.v.set(Math.sin(g) * sp, 3, Math.cos(g) * sp); a.stun = Math.max(a.stun, .5); predict(); }
function throwTo(a, base) {
  const b = ctx.ball, t = BASE[base], rc = coverOf(base, a); if (!rc) return; a.act = { kind: 'throw', t: 0, len: .5, face: Math.atan2(t.x - a.p.x, t.z - a.p.z) };
  b.holder = null; b.state = 'throw'; b.live = true; b.peg = false; b.to = base; b.recv = rc; b.thrower = a; b.free = 0; b.p.set(a.p.x, a.H * .85, a.p.z); const d = flat(b.p, t), sp = 20 * (a.form ? 1.15 : 1), T = Math.max(.18, d / sp), er = d * .014; b.v.set((t.x + rnd() * er - b.p.x) / T, (1.15 - b.p.y + .5 * G * T * T) / T, (t.z + rnd() * er - b.p.z) / T); predict();
}
function pegAt(a, r) {
  const b = ctx.ball, t = r.a.p, d = flat(a.p, t), sp = 18.5 * (a.form ? 1.15 : 1), T = Math.max(.12, d / sp), er = .1 + d * .055; a.act = { kind: 'throw', t: 0, len: .5, face: Math.atan2(t.x - a.p.x, t.z - a.p.z) };
  b.holder = null; b.state = 'throw'; b.live = true; b.peg = true; b.to = 0; b.recv = null; b.thrower = a; b.free = 0; b.p.set(a.p.x, a.H * .8, a.p.z); b.v.set((t.x + r.a.v.x * T + rnd() * er - b.p.x) / T, (.95 - b.p.y + .5 * G * T * T) / T, (t.z + r.a.v.z * T + rnd() * er - b.p.z) / T); predict();
}
function coverOf(base, not) { const p = BASE[base]; return team(fieldSide()).filter(a => a !== not && !ctx.chaos.isDown(a)).sort((x, y) => (x.cover === base ? -99 : 0) + flat(x.p, p) - ((y.cover === base ? -99 : 0) + flat(y.p, p)))[0]; }
function reachT(a, b = ctx.ball) { const path = b.path, i0 = Math.floor(b.pathT * 10); let best = 9; for (let i = i0; i < path.length; i++) { const t = (i - i0) * .1, p = path[i]; if (p.y > a.H * 1.12) continue; if (Math.max(0, flat(p, a.p) - .5) / (a.speed * 1.12) <= t) { a.meet = p; return t; } best = t + flat(p, a.p) / a.speed; a.meet = p; } return best; }
function assign() {   // who chases the ball, who stands on which base
  const f = team(fieldSide()), b = ctx.ball; f.forEach(a => { a.cover = 0; a.chase = false; });
  let ch = b.holder; if (!ch) { if (b.state === 'throw' && !b.peg && b.recv && !ctx.chaos.isDown(b.recv)) { ch = null; b.recv.cover = b.to; } else { f.forEach(a => { a.rt = ctx.chaos.isDown(a) ? 20 : reachT(a) + (a === ctx.chaser ? -.12 : 0); }); ch = f.slice().sort((x, y) => x.rt - y.rt)[0]; ch.chase = true; } } ctx.chaser = ch;
  const want = [[1, [1, 0, 2]], [2, [2, 1, 3]], [3, [3, 0, 4]], [4, [0, 1, 3]]]; for (const [bs, jobs] of want) { if (f.some(a => a.cover === bs)) continue; const free = f.filter(a => a !== ch && !a.cover); const pick = jobs.map(j => free.find(a => a.job === j)).find(Boolean) || free.sort((x, y) => flat(x.p, BASE[bs]) - flat(y.p, BASE[bs]))[0]; if (pick) pick.cover = bs; }
}
const runT = (r, base) => Math.max(0, r.wind || 0) + Math.max(0, base - r.u) * LEG / (r.a.speed * (r.a.dash ? 1.45 : 1));
function ballT(base) {   // how soon the ball could be at a base
  const b = ctx.ball, t = BASE[base]; if (b.holder) return Math.min(flat(b.holder.p, t) / 20 + .32, flat(b.holder.p, t) / b.holder.speed); if (b.state === 'throw' && b.to) return flat(b.p, t) / 20 + (b.to === base ? 0 : flat(BASE[b.to], t) / 20 + .5);
  const c = ctx.chaser; return c ? (c.rt ?? 1) + .5 + flat(c.meet || c.p, t) / 20 : 3;
}
function advance(r) { const n = Math.min(4, (r.u >= r.goal - .001 ? r.goal : Math.max(r.goal - 1, Math.floor(r.u))) + 1); if (r.u < r.goal - .001 && !r.back) return; const ah = ctx.runners.find(o => o !== r && o.goal === n && n < 4); if (ah) { advance(ah); if (ah.goal === n) return; } r.goal = n; r.back = false; r.wait = false; }
function retreat(r) { if (r.u >= r.goal - .001 || r.kicker && r.goal === 1) return; const n = Math.floor(r.u); if (n < 1 || r.forced && n <= r.start || ctx.runners.some(o => o !== r && o.goal === n)) return; r.goal = n; r.back = true; }
function liveStep(inp0) {
  const b = ctx.ball, inp = ctx.cam.turn({ ...inp0 }), f = team(fieldSide()), hb = human(batSide()), hf = human(fieldSide());
  ballFly();
  if (ctx.pendingBat) { stand(ctx.batter); f.forEach(a => stand(a)); ctx.foulT += DT; if (ctx.foulT > .75) { ctx.pendingBat = null; if (ctx.strikes >= 2) strike1(true); else strike1(true); } return; }
  // fair or foul is settled where it lands (a ball that lands foul before the bases is dead)
  if (ctx.fair === 'maybe' && b.bounced) ctx.fair = true;
  if (!ctx.homer && b.state === 'kicked' && !b.bounced && Math.hypot(b.p.x, b.p.z) > FENCE + .2 && b.p.y > 1.5 && b.p.z < 0) { ctx.homer = true; ctx.homers = (ctx.homers || 0) + 1; const n = ctx.runners.length; ctx.hud.banner(fmt(n > 3 ? 'grand' : 'homer'), 2.6, ctx.runners.find(r => r.kicker).a.name); ctx.crowd.react('cheer', b.p); if (ctx.audio) ctx.audio.cheer(1); ctx.runners.forEach(r => { r.goal = 4; r.wait = r.back = false; ctx.chaos.gain(r.a, 20); }); }
  assignT -= DT; if (assignT <= 0) { assignT = .15; assign(); }
  if (!ctx.homer) { catches(); if (ctx.phase !== 'live') return; }
  // runners
  let go1 = false; if (hb && !ctx.homer) { ctx.tip = fmt('tipRun'); if (inp.aDown) { [...ctx.runners].sort((x, y) => y.u - x.u).forEach(r => { r.wait = false; advance(r); }); go1 = true; } if (inp.bDown) ctx.runners.slice().sort((x, y) => x.u - y.u).forEach(retreat); }
  for (const r of ctx.runners.slice().sort((x, y) => y.u - x.u)) { cpuRun(r, hb && !go1); runTo(r); if (r.u >= 4 - .001) score1(r); }
  if (ctx.phase !== 'live') return;
  // fielders
  const u = hf && !ctx.homer ? fieldUser(inp) : null; for (const a of f) if (a !== u) fieldCpu(a); if (hb) { const L = ctx.runners.find(r => r.kicker) || ctx.runners[0]; ctx.user = L ? L.a : ctx.user; }
  if (!ctx.homer) outsAt(); if (ctx.phase !== 'live') return;
  const settled = ctx.runners.every(r => Math.abs(r.u - r.goal) < .001 && !r.wait); if (settled && (b.holder || ctx.homer)) ctx.stillT += DT; else ctx.stillT = 0;
  if (ctx.stillT > (ctx.homer ? .6 : .9) || ctx.phaseT > 24) { if (ctx.phaseT > 24) ctx.runners.forEach(r => { r.u = r.goal = Math.round(r.u); }); endPlay(.6); }
}
let assignT = 0;
function catches() {
  const b = ctx.ball; b.free = (b.free || 0) + DT; if (b.holder) return; const f = team(fieldSide());
  if (b.state === 'throw' && b.peg) { for (const r of ctx.runners) if (Math.abs(r.u - Math.round(r.u)) > .03 && flat(b.p, r.a.p) < .5 && b.p.y < r.a.H) { ctx.chaos.knock(r.a, _v.copy(b.v).setY(0).normalize(), .12); ctx.chaos.gain(b.thrower, 14); b.peg = false; b.state = 'loose'; b.v.multiplyScalar(-.25); b.v.y = 2; predict(); out(r, 'peg'); return; } if (b.p.y <= R + .02) { b.peg = false; b.state = 'loose'; } }
  for (const a of f) { if (a.stun > 0 || ctx.chaos.isDown(a) || (a === b.thrower && b.free < .4)) continue; const reach = a === ctx.user ? 1.05 : .85, d = flat(b.p, a.p); if (d > reach || b.p.y > a.H * 1.18) continue;
    const air = b.state === 'kicked' && !b.bounced, sp = b.v.length(); if (air && b.free < .12) continue;
    if (b.powered) { ctx.chaos.knock(a, _v.copy(b.v).setY(0).normalize(), .35); ctx.chaos.endPower(); b.v.multiplyScalar(.45); b.v.y = 3; b.bounced = true; b.state = 'loose'; predict(); return; }   // a power kick bowls the first fielder over
    if (air && !(a.tryT > b.free - .5)) { a.tryT = b.free; const p = clamp(1.12 - sp / 60 - d * .12 + (a.form ? .1 : 0), .55, .98); if (Math.random() > p) { b.v.multiplyScalar(.25); b.v.y = 2; b.bounced = true; b.state = 'loose'; a.stun = .35; a.act = { kind: 'scoop', t: 0, len: .5 }; predict(); continue; } }
    else if (air) continue;
    a.act = { kind: b.p.y > .9 ? 'catch' : 'scoop', t: 0, len: b.p.y > .9 ? .35 : .4 }; const was = b.thrower; takeBall(a); b.live = true; if (air) flyOut(a); if (ctx.user && ctx.user.team === a.team) ctx.user = a; assignT = 0; void was; return; }
}
function flyOut(a) { ctx.caughtFly = true; ctx.chaos.gain(a, 18); const r = ctx.runners.find(x => x.kicker); if (r) out(r, 'caught'); if (ctx.phase !== 'live') return; ctx.runners.forEach(x => { x.forced = false; x.wait = false; x.hold = .3; if (x.u > x.start + .02) { x.goal = x.start; x.back = true; x.retouch = true; } else x.goal = x.start; }); }
function outsAt() {
  const b = ctx.ball, h = b.holder; if (!h) return;
  for (const r of ctx.runners.slice()) { const off = Math.abs(r.u - Math.round(r.u)) > .02; if (!off) { r.retouch = false; continue; }
    if (r.forced && !r.back && r.goal === r.start + 1 && flat(h.p, BASE[r.goal]) < .95) { ctx.chaos.gain(h, 8); out(r, 'force', { b: fmt('b' + r.goal) }); forceFlags(); }
    else if (r.retouch && r.back && flat(h.p, BASE[r.goal]) < .95) { out(r, 'force', { b: fmt('b' + r.goal) }); }
    else if (flat(h.p, r.a.p) < .95) { ctx.chaos.gain(h, 12); out(r, 'tag'); forceFlags(); } if (ctx.phase !== 'live') return; }
}
function cpuRun(r, auto) {   // the computer's runners; yours only hold, wait on a fly and take a forced base by themselves
  if (ctx.homer) return; if (r.hold > 0) { r.hold -= DT; return; } if (r.wait) { if (ctx.ball.bounced || ctx.ball.holder) { r.wait = false; if (r.forced && !ctx.caughtFly) advance(r); } return; }
  if (human(batSide())) return; r.think = (r.think || 0) - DT; if (r.think > 0) return; r.think = .18; const at = Math.abs(r.u - r.goal) < .001;
  if (at && r.goal < 4) { const n = r.goal + 1, ah = ctx.runners.find(o => o !== r && o.goal === n && n < 4); if (ah) return; const need = n === 4 ? .22 : .42; if (runT(r, n) < ballT(n) - need + rnd() * .12) advance(r); }
  else if (!at && !r.back && !(r.forced && r.goal === r.start + 1) && r.u - Math.floor(r.u) < .55 && ctx.ball.holder && ballT(r.goal) < runT(r, r.goal) - .25) retreat(r);
  void auto;
}
function runTo(r) {
  const a = r.a, d = r.goal - r.u; if (a.stun > 0 || ctx.chaos.isDown(a)) { a.v.set(0, 0, 0); return; }
  if (r.wind > 0) { r.wind -= DT; a.v.set(0, 0, 0); return; }   // the follow-through before the first step
  const seg = clamp(Math.floor(r.u + (d < 0 ? -1e-4 : 0)), 0, 3), sp = a.speed * (a.dash ? 1.45 : 1), adv = sp * DT / LEG; if (!r.pace) r.pace = 0; r.pace = Math.abs(d) < .001 ? 0 : Math.min(1, r.pace + DT * 4);
  if (Math.abs(d) <= adv) r.u = r.goal; else r.u += Math.sign(d) * adv * r.pace; const A = BASE[seg], C = BASE[seg + 1], t = r.u - seg; _v.set(A.x + (C.x - A.x) * t, 0, A.z + (C.z - A.z) * t);
  const px = a.p.x, pz = a.p.z, k = r.u < .25 && r.kicker ? .16 : .4; a.p.x += (_v.x - px) * k; a.p.z += (_v.z - pz) * k; a.v.set((a.p.x - px) / DT, 0, (a.p.z - pz) / DT); a.rail = true; if (Math.abs(d) < .001 && a.v.length() < .8) { a.v.set(0, 0, 0); }
}
// ------------------------------------------------------------------ fielding
function stand(a) { if (!a) return; if (a.team === fieldSide()) { if (ctx.phase === 'dead') go(a, a.p, 1); else go(a, a.spot, .3, false); } else a.v.set(0, 0, 0); }
function smart(h) {   // the best base to throw to: the furthest-on runner who can still be beaten, forced ones first
  let best = 0, bs = -9; for (const r of ctx.runners) { if (Math.abs(r.u - r.goal) < .001) continue; const t = runT(r, r.goal), k = r.back ? (r.u - r.goal) * LEG / r.a.speed : t, bt = ballT(r.goal), m = k - bt; if (m < .02) continue; const s = r.goal * .6 + (r.forced || r.retouch ? 1.2 : 0) + Math.min(m, .6); if (s > bs) { bs = s; best = r.goal; } } return best;
}
function toBase(h, base) { if (flat(h.p, BASE[base]) < 3.2) { h.runB = base; return; } throwTo(h, base); }
function fieldCpu(a) {
  const b = ctx.ball; if (a.stun > 0 || ctx.chaos.isDown(a)) return go(a, a.p, 1); if (ctx.homer) return go(a, a.p, 1);
  if (b.holder === a) {
    if (a.runB) { go(a, BASE[a.runB], .1, true); const r = ctx.runners.find(x => x.goal === a.runB && Math.abs(x.u - x.goal) > .001); if (!r) a.runB = 0; return; }
    const slow = .28 + (ctx.kick ? Math.abs(ctx.kick.x) * .22 : 0); if (a.holdT < slow) return go(a, a.p, 1);
    const near = ctx.runners.filter(r => Math.abs(r.u - r.goal) > .03).sort((x, y) => flat(x.a.p, a.p) - flat(y.a.p, a.p))[0], bs = smart(a);
    if (bs) return toBase(a, bs); if (near) { const d = flat(near.a.p, a.p); if (d < 3) return go(a, near.a.p, 0, true); if (d < 9 && Math.random() < DT * 2.2) return pegAt(a, near); }
    if (!near && a.job > 3 && ctx.runners.some(r => r.goal < 4) && a.holdT > .5 && !ctx.runners.some(r => r.wait)) { const l = Math.min(4, Math.max(...ctx.runners.map(r => r.goal)) + 1); return throwTo(a, l === 4 ? 2 : l); }
    return go(a, a.p, 1);
  }
  a.runB = 0; if (a.chase) { reachT(a); return go(a, b.path.hang && !b.bounced && b.path.land && b.pathT < b.path.hang && flat(a.meet, b.path.land) < 3 ? b.path.land : a.meet, .05, true); }
  if (a.cover) { const at = b.state === 'throw' && b.recv === a && flat(b.p, a.p) < 6 ? _w.copy(BASE[a.cover]).lerp(b.p, .12).setY(0) : BASE[a.cover]; return go(a, at, .12, true); }
  const back = _w.copy(b.p).setY(0).lerp(a.spot, .55); go(a, back, .8);
}
function fieldUser(inp) {
  const b = ctx.ball, f = team(0); let u = ctx.user; if (!u || u.team !== 0 || !u.onField) u = ctx.chaser || f[0];
  if (b.holder && b.holder.team === 0) u = b.holder; else if (b.state === 'throw' && b.recv && b.recv.team === 0 && b.free < .05) u = b.recv; else if (ctx.swUntil == null || ctx.t > ctx.swUntil) { if (ctx.chaser && ctx.chaser.team === 0 && u !== ctx.chaser && !(Math.hypot(inp.x, inp.z) > .2 && (u.rt ?? 9) < (ctx.chaser.rt ?? 0) + 1)) u = ctx.chaser; }
  if (inp.q && !b.holder) { const o = f.filter(a => a !== u && !ctx.chaos.isDown(a)).sort((x, y) => flat(x.p, b.p) - flat(y.p, b.p)); if (o[0]) { u = o[0]; ctx.swUntil = ctx.t + 2; } }
  ctx.user = u; ctx.tip = fmt('tipField'); const mv = Math.hypot(inp.x, inp.z);
  if (b.holder === u) { u.runB = 0;
    if (inp.aDown) { const bs = mv > .3 ? (Math.abs(inp.x) > Math.abs(inp.z) ? (inp.x > 0 ? 1 : 3) : inp.z < 0 ? 2 : 4) : smart(u) || leadBase(); if (flat(u.p, BASE[bs]) > 1) throwTo(u, bs); return u; }
    if (inp.bDown) { const r = ctx.runners.filter(x => Math.abs(x.u - Math.round(x.u)) > .03).sort((x, y) => flat(x.a.p, u.p) - flat(y.a.p, u.p))[0]; if (r) pegAt(u, r); return u; } }
  if (mv > .15) { drive(u, inp.x, inp.z, true); return u; }
  if (b.holder === u) { go(u, u.p, 1); return u; } fieldCpu(u); return u;
}
const leadBase = () => { const m = Math.max(0, ...ctx.runners.map(r => r.goal)); return Math.min(4, m + 1) === 4 && m < 3 ? 4 : Math.min(4, m + 1); };
function drive(a, dx, dz, run) { if (a.stun > 0 || ctx.chaos.isDown(a)) dx = dz = 0; const m = Math.hypot(dx, dz), top = a.speed * (run ? 1.12 : .8) * (a.dash ? 1.4 : 1), tx = m > .05 ? dx / Math.max(1, m) * top : 0, tz = m > .05 ? dz / Math.max(1, m) * top : 0, ac = 30 * DT; a.v.x += clamp(tx - a.v.x, -ac, ac); a.v.z += clamp(tz - a.v.z, -ac, ac); }
function go(a, t, stopAt = .3, run = false) { const dx = t.x - a.p.x, dz = t.z - a.p.z, d = Math.hypot(dx, dz); if (d <= stopAt) drive(a, 0, 0); else { const k = Math.min(1, d / .7); drive(a, dx / d * k, dz / d * k, run); } }
function move(a) {
  if (a.rail) a.rail = false; else a.p.addScaledVector(a.v, DT); const r = Math.hypot(a.p.x, a.p.z); if (r > FENCE - .5 && a.p.z < 0) { a.p.x *= (FENCE - .5) / r; a.p.z *= (FENCE - .5) / r; }
  const sp = Math.hypot(a.v.x, a.v.z), b = ctx.ball; let w = a.yaw; if (a.act && a.act.face != null) w = a.act.face; else if (sp > .6) w = Math.atan2(a.v.x, a.v.z); else if (flat(b.p, a.p) > .7 && b.holder !== a) w = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z); else if (b.holder === a) w = Math.atan2(-a.p.x, -a.p.z);
  const d = Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw)); a.yaw += d * Math.min(1, DT * 13);
}
// ------------------------------------------------------------------ powers: E on a full Kani meter
// at the plate: a power kick · on the mound: a power pitch · on the bases: a burst of speed · in the field: the fighter's own power
function useSuper(a) {
  if (!a || !ctx.powersOn || !ctx.chaos.ready(a) || a.stun > 0) return false; const say = n => { ctx.chaos.spend(a); ctx.call(n, a, a.auraCol); ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); return true; };
  if (a === ctx.batter && (ctx.phase === 'set' || ctx.phase === 'pitch') && !ctx.powerKick) { ctx.powerKick = true; return say(powerFor(a.id).name); }
  if (a === pitcher() && ctx.phase === 'set' && !ctx.powerPitch) { ctx.powerPitch = true; return say(powerFor(a.id).name); }
  if (ctx.phase !== 'live') return false; const r = ctx.runners.find(x => x.a === a); if (r) { if (Math.abs(r.u - r.goal) < .01) return false; a.dash = 2.2; return say(powerFor(a.id).name); }
  if (a.team === fieldSide()) { const t = ctx.runners.filter(x => Math.abs(x.u - x.goal) > .02).sort((x, y) => flat(x.a.p, a.p) - flat(y.a.p, a.p))[0]; if (!t || flat(t.a.p, a.p) > 7) return false; ctx.powers.use(a, t.a); return true; } return false;
}
function supers(k) {
  const u = ctx.user, demo = ctx.opts.demo; if (!demo && u && u.team === 0) { if (k.form) ctx.forms.go(u); if (k.power) { if (!useSuper(u) && ctx.phase === 'live' && ctx.half === 0) { const r = ctx.runners.find(x => ctx.chaos.ready(x.a) && Math.abs(x.u - x.goal) > .02); if (r) useSuper(r.a); } } }
  for (const a of ctx.pl) { if (!a.onField || (a.team === 0 && !demo) || a.stun > 0 || !ctx.chaos.ready(a)) continue; if (ctx.forms.cpu(a, DT) || ctx.forms.plan(a) !== 'power') continue; if (Math.random() < 1.2 * DT) useSuper(a); }
}

// ------------------------------------------------------------------ animation
const READY = lerpPose(POSES.crouch, POSES.stance, .8); Object.assign(READY, { uaR: [.1, 0, -.18], faR: [-.4, 0, 0], uaL: [.1, 0, .18], faL: [-.4, 0, 0] });
const ACT = { kick: ['shoot', 1], bowl: ['gk_place', 1.6], throw: ['gk_throw', 1.8], catch: ['gk_catch', 1.5], scoop: ['gk_scoop', 1.7] };
function animate(a, dt) {
  const rig = a.model.userData.rig, sp = Math.hypot(a.v.x, a.v.z), act = a.act; let st = 'pose', rate = 1;
  if (a.celebrating) { (a.cele || (a.cele = new AnimGraph(a.model, 'sports_celebrate', {}))).update({ state: 'stand' }, dt, null, { state: 'victory', curl: 'relaxed' }); a.model.position.set(a.p.x, 0, a.p.z); return; }
  const A = act && ACT[act.kind], ok = A && a.sg && a.sg.man !== undefined; void ok;
  if (A) { st = A[0]; rate = A[1]; } else if (sp > 3) { st = 'run'; rate = clamp(sp / 4.75, .7, 1.6); } else if (sp > .5) { st = 'walk'; rate = clamp(sp / 1.8, .6, 1.7); } else if (a.team === fieldSide() && a.onField && ctx.phase !== 'swap') st = 'gk_idle';
  applyPose(rig, READY, .35, a.H / 1.78); a.model.position.set(a.p.x, 0, a.p.z); a.model.rotation.y = a.yaw; a.model.updateMatrixWorld(true);
  if (!a.sg) { if (a.model.userData.glb) updateGLB(a.model); return; }
  const o = { state: st === 'pose' ? 'sport_pose' : st, rate, procedural: st === 'pose', curl: act && act.kind === 'catch' ? 'open' : 'relaxed' };
  if (act && act.kind === 'kick') o.time = act.t < IDEAL ? .37 * (.25 + .75 * act.t / IDEAL) : .37 + (act.t - IDEAL) * 1.1;   // the foot meets the ball exactly on contact
  a.sg.update({ state: 'stand' }, dt, null, o);
}
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now; if (ctx.phase === 'loading') return draw(dt); if (ctx.manual) return;
  if (!ctx.paused) { ctx.acc += dt; let n = 0; while (ctx.acc >= DT && n < 6) { ctx.acc -= DT; step(); ctx.pressed.clear(); ctx.released.clear(); n++; } } draw(dt);
}
function draw(dt) {
  const c = ctx, b = c.ball; c.pl.forEach(a => { animate(a, Math.min(dt, .1)); if (!c.paused) stepCourtLocs(a, dt); const me = a === c.user && c.phase !== 'swap'; a.ring.position.set(a.p.x, .02, a.p.z); a.ring.material.opacity = me ? 1 : a.onField ? .5 : .18; a.ring.scale.setScalar(me ? 1.25 : 1); a.ring.visible = c.phase !== 'loading'; });
  if (b.holder) { const a = b.holder; if (a.ready && !a.noRig) { handWorld(a, 'R', b.p); b.p.y = Math.max(R, b.p.y - .06); b.p.x += Math.sin(a.yaw) * .14; b.p.z += Math.cos(a.yaw) * .14; } else b.p.set(a.p.x + Math.sin(a.yaw) * .35, 1, a.p.z + Math.cos(a.yaw) * .35); }
  b.mesh.position.copy(b.p); b.mesh.rotation.set(b.spin, Math.atan2(b.v.x, b.v.z), 0); b.shadow.position.set(b.p.x, .025, b.p.z); const sc = clamp(1.3 - b.p.y * .08, .5, 1.3); b.shadow.scale.set(sc, sc, sc); b.mesh.visible = b.shadow.visible = c.phase !== 'loading';
  // help on the ground: the timing ring at the plate, the pitch aim, where a fly ball comes down
  const mb = c.phase === 'pitch' && !c.swing && human(batSide()); c.hit.visible = c.zone.visible = mb; if (mb) { const tl = Math.max(0, -b.p.z / b.v.z - IDEAL), k = .9 + tl * 2.6; c.hit.scale.setScalar(k); c.hit.position.set(b.aimX, .035, 0); c.zone.position.set(b.aimX, .03, 0); c.hit.material.color.set(tl < .07 ? '#7affa8' : '#ffffff'); }
  c.aimM.visible = c.phase === 'set' && human(fieldSide()); c.aimM.position.set(c.aim, .035, 0); if (!c.aimM.visible && mb === false && c.phase === 'set') c.zone.visible = false;
  const la = b.path.land; c.land.visible = c.phase === 'live' && b.state === 'kicked' && !b.bounced && !!la && !c.homer && !c.pendingBat; if (c.land.visible) { c.land.position.set(la.x, .035, la.z); c.land.scale.setScalar(1 + .3 * Math.sin(c.t * 9)); }
  // behind the plate for the pitch; up and back once the ball is in play
  const port = c.camera.aspect < 1, live = (c.phase === 'live' || c.phase === 'dead' && c.camLive) && !c.pendingBat; c.camLive = live; const far = clamp(-b.p.z, 0, 30), k = 1 - Math.exp(-dt * (live ? 2.6 : 3.2));
  if (c.homer && live) { _v.set(b.p.x * .25, 9, 9); _w.set(b.p.x * .8, 3, -24); if (c.phaseT > 3) _w.set(0, 0, -8); }
  else if (live) { _v.set(b.p.x * .38, port ? 15 + far * .3 : 8.5 + far * .22, port ? 13 : 10 - far * .12); _w.set(b.p.x * .55, 0, -5 - far * .5); } else if (c.phase === 'swap') { _v.set(0, port ? 9 : 5.2, port ? 13 : 10); _w.set(0, .6, -8); } else { _v.set(.9, port ? 3.9 : 2.7, port ? 7.6 : 5.6); _w.set(0, port ? .4 : .7, -7); }
  c.camP.lerp(_v, k); c.camA.lerp(_w, k); c.camera.position.copy(c.camP); c.camera.lookAt(c.camA); c.cam.apply(c.camera, dt);
  if (c.phase !== 'loading') { c.powers.draw(); c.chaos.draw(c.paused ? 0 : dt, c.camera); } c.crowd.update(dt); const u = c.scene.userData; c.vt = (c.vt || 0) + dt; u.flags.forEach(f => f.update(c.vt)); const key = c.score.join('-') + c.inning + c.half + c.outs; if (key !== u.key) { u.key = key; drawBoard(u.board, 'CALAMITY SPORTS · KICKBALL', fmt('red'), fmt('blue'), c.score[0], c.score[1], fmt(c.half ? 'bottom' : 'top', { n: c.inning })); }
  c.hud.update(dt); c.cam.render(c.renderer, c.scene, c.camera);
}
function togglePause() { if (!ctx) return; ctx.paused = !ctx.paused; ctx.hud.pause(ctx.paused, { resume: togglePause, restart: () => { togglePause(); newMatch(); }, exit: () => ctx.opts.onExit && ctx.opts.onExit() }); }

// ------------------------------------------------------------------ HUD
function makeHud(root) {
  const R0 = el('div', 'cwb-hud cws-hud cwk-hud', root), board = el('div', 'cwb-board', R0), sides = [0, 1].map(i => { const s = el('div', 'cwb-team s' + i, board), n = el('b', 'nm', s), sc = el('strong', 'sc', s, '0'); el('i', 'poss', s); return { n, sc, box: s }; });
  const mid = el('div', 'cwb-mid', board), inn = el('span', '', mid), box = el('div', 'cwk-box', R0), dia = el('div', 'cwk-dia', box), bs = [1, 2, 3].map(i => el('i', 'b' + i, dia)), cnt = el('div', 'cwk-cnt', box);
  const row = k => { const r = el('span', 'cwk-' + k, cnt); el('b', '', r, fmt(k)); return Array.from({ length: k === 'ballsC' ? 3 : 2 }, () => el('i', '', r)); }, dots = { ballsC: row('ballsC'), strikes: row('strikes'), outs: row('outs') };
  const banner = el('div', 'cwb-banner', R0), bT = el('b', '', banner), bS = el('small', '', banner), toast = el('div', 'cwb-toast', R0), flash = el('div', 'cwb-flash', R0), tip = el('div', 'cwk-tip', R0), pw = el('div', 'cws-power', R0), pwF = el('i', '', pw), pauseEl = el('div', 'cwb-pause hidden', R0), resEl = el('div', 'cwb-results hidden', R0); let t0 = 0, tT = 0, fT = 0, tipWas = '';
  const howTo = (host, cb) => { host.innerHTML = ''; const p = el('div', 'panel cwb-howto', host); el('h2', '', p, fmt('howToPlay')); [['htpRules', S.rules || S.proto], ['htpKeyboard', S.controls + (S.camHelp ? ' · ' + S.camHelp : '')], ['htpPad', S.padControls], ['htpTouch', S.touchControls]].forEach(([h, x]) => { if (!x) return; el('h3', '', p, fmt(h)); const ul = el('ul', '', p); String(x).split(' · ').forEach(l => el('li', '', ul, l)); }); const b = el('button', '', p, fmt('back')); b.type = 'button'; b.onclick = () => H.pause(true, cb); b.focus(); };
  const H = { root: R0,
    score() { sides.forEach((x, i) => { x.n.textContent = fmt(i ? 'blue' : 'red'); x.sc.textContent = ctx.score[i]; x.box.querySelector('.poss').classList.toggle('on', ctx.half === i); }); inn.textContent = fmt(ctx.half ? 'bottom' : 'top', { n: ctx.inning }); [['ballsC', ctx.balls], ['strikes', ctx.strikes], ['outs', ctx.outs]].forEach(([k, n]) => dots[k].forEach((d, i) => d.classList.toggle('on', i < n))); },
    banner(t, s, sub = '') { bT.textContent = t; bS.textContent = sub; banner.classList.add('on'); t0 = s; }, toast(t, s) { toast.textContent = t; toast.classList.add('on'); tT = s; }, flash(t, side) { if (!t) return; flash.textContent = t; flash.className = 'cwb-flash on s' + side; fT = 1.5; }, power(k) { pw.classList.toggle('on', k >= 0); pwF.style.width = Math.max(0, k) * 100 + '%'; },
    update(dt) { if ((t0 -= dt) <= 0) banner.classList.remove('on'); if ((tT -= dt) <= 0) toast.classList.remove('on'); if ((fT -= dt) <= 0) flash.classList.remove('on'); if (!ctx) return; if (ctx.tip !== tipWas) { tipWas = ctx.tip; tip.textContent = tipWas; tip.classList.toggle('on', !!tipWas); } bs.forEach((e, i) => e.classList.toggle('on', ctx.runners.some(r => Math.abs(r.u - i - 1) < .3))); },
    pause(on, cb) { pauseEl.classList.toggle('hidden', !on); if (!on) return; pauseEl.innerHTML = ''; const p = el('div', 'panel', pauseEl); el('h2', '', p, fmt('paused')); [['resume', cb.resume], ['howToPlay', () => howTo(pauseEl, cb)], ['camera', null], ['restart', cb.restart], ['exit', cb.exit]].forEach(([k, f]) => { const b = el('button', '', p, fmt(k)); b.type = 'button'; if (f) b.onclick = f; else ctx.cam.menuButton(b); }); p.querySelector('button').focus(); },
    results(w, cb) { resEl.classList.remove('hidden'); resEl.innerHTML = ''; const p = el('div', 'panel', resEl); el('div', 'kicker', p, fmt('title')); el('h1', '', p, w < 0 ? fmt('draw') : fmt('wins', { name: fmt(w ? 'blue' : 'red') })); const tb = el('table', 'cwk-line', p); [0, 1].forEach(s => { const r = el('tr', '', tb); el('th', '', r, fmt(s ? 'blue' : 'red')); for (let i = 0; i < Math.max(ctx.lines[0].length, ctx.lines[1].length); i++) el('td', '', r, ctx.lines[s][i] == null ? '–' : String(ctx.lines[s][i])); el('td', 'tot', r, String(ctx.score[s])); });
      const row = el('div', 'acts', p), armed = performance.now() + 700; [['rematch', cb.rematch], ['exit', cb.exit]].forEach(([k, f], i) => { const b = el('button', i ? '' : 'sel', row, fmt(k)); b.type = 'button'; b.onclick = () => { if (performance.now() > armed) f(); }; }); row.firstChild.focus(); resEl.onkeydown = e => { const q = [...row.children], i = q.indexOf(document.activeElement); if (/arrow/i.test(e.key)) { e.preventDefault(); q[(i + 1) % 2].focus(); q.forEach(x => x.classList.toggle('sel', x === document.activeElement)); } }; },
    hideResults() { resEl.classList.add('hidden'); } };
  return H;
}
