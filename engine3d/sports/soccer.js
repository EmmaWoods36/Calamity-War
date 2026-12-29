// Calamity Sports: Soccer (v1.16 prototype) - Badge Trials, Chapter 44: 3v3.
//
// Brief (Shun's UAT): a small, complete player-vs-CPU match first - movement with and without the ball, possession
// changes, passing to a teammate, shooting, defending, goals, a result and a rematch. FIFA for the feel (the player you
// control switches to whoever gets the ball, a quick ground pass, a charged shot, a standing tackle and a slide), with
// original presentation and approved characters only. Reuses the sports screen, controls help, pause and results
// patterns of Basketball and Tennis; the rules live here and nowhere else.
//
// Canon (data/sports_canon.json, Aaron's Ch. 44): 3v3, first to 5 goals or the higher score after 30 minutes.
// Red: Diego #9, Michelle #7, Nikki #11. Blue: Nico #10, Miwa #7, Rikku #11 (the assignment board lists Bluo / Mani /
// Miwa instead - open question for Aaron). Positions are not canon: here the third player on each side minds the goal
// (prototype). Miwa has no rig yet, so she plays as the engine's stand-in figure, labelled as such. Kits are not
// recoloured rigs (one rig per character): each player wears a team ring and a shirt number over the head instead.
//
// Pitch: an enclosed arena (boards all round, the ball stays in play) 36 m x 22 m, long axis x. You attack +x (right).
import { makeSportsCam } from './sportscam.js';
import { setFits, THREE, POSES, lerpPose, applyPose, meshIndexReady, makeAthlete, loadAthlete, readKeys, makeRenderer, el, updateGLB, stepCourtLocs, gait } from './common.js';
import { makeChaos } from './chaos.js';
import { makePowers, powerFor } from './powers.js';
import { makeForms, makeCaller, superKeys } from './forms.js';
import { AnimGraph, preloadFor } from '../animlib.js';
import { makeVenueAudio, makeCrowd } from './crowd.js';
import { textTex, pennant, bottle, towel, flag, bench, bigBoard, drawBoard, exitSign } from './venue.js';
import { makeBallMesh, BALL_RADIUS } from './balls.js';

const F = { L: 18, W: 11, goalW: 2.5, goalH: 2.1, board: .9, box: 4.2 };       // half-length, half-width, half goal width
const RULES = { goals: 5, minutes: 30, speedup: 10 };                          // 30 game minutes = 3 real minutes (prototype clock)
const DT = 1 / 60, G = 9.8, R = BALL_RADIUS.soccer * 1.6;                       // ball drawn a little big so it reads from the sideline
const CANON = {
  red: [{ id: 'diego', n: 9 }, { id: 'michelle', n: 7 }, { id: 'nikki', n: 11 }],
  blue: [{ id: 'rikku', n: 11 }, { id: 'nico', n: 10 }, { id: 'miwa', n: 7 }]   // canon roles: Rikku forward, Nico midfielder, Miwa defender
};
const TEAM_COL = ['#e2382c', '#2f6cff'];
const STR_EN = {
  title: 'BADGE TRIALS · SOCCER', sub: 'RED TEAM vs BLUE TEAM · 3v3',
  proto: 'Prototype rules: 3v3, first to 5 goals or the higher score after 30 minutes (the clock runs 10x). Enclosed pitch: the ball stays in play.',
  controls: 'WASD move · Shift sprint · J pass (toward a teammate in the direction you hold) · K shoot (hold to power up, release to strike; hold W / S to aim high / low) · Defending: J tackle, K slide, Q switch player',
  kickoff: 'KICK-OFF', goal: 'GOAL!', scorer: '{name} SCORES', saved: 'SAVED!', tackle: 'TACKLE!', steal: 'WON IT', red: 'RED', blue: 'BLUE',
  wins: '{name} WIN THE TRIAL', draw: 'DRAW', score: '{a} – {b}', rematch: 'Rematch', exit: 'Sports Menu', paused: 'PAUSED', resume: 'Resume', restart: 'Restart',
  loading: 'LOADING {name}', howToPlay: 'How to Play', htpRules: 'Rules', htpKeyboard: 'Keyboard', htpPad: 'Controller', htpTouch: 'Touch', back: '← Back', you: 'YOU', cpu: 'CPU',
  fulltime: 'FULL TIME', standin: '{name} (stand-in: rig not delivered yet)'
};
let S = STR_EN;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
let ctx = null;

// ------------------------------------------------------------------ setup
function roster(team, lead) {
  // your pick leads the side; the rest of that side's Ch. 44 roster fills in (a pick from outside the roster takes slot 1)
  const base = CANON[team].map(x => ({ ...x }));
  if (!lead) return base;
  const at = base.findIndex(x => x.id === lead);
  if (at > 0) { const [p] = base.splice(at, 1); base.unshift(p); }
  else if (at < 0) base[0] = { id: lead, n: base[0].n };
  return base;
}
import { setOutfit, setTexCap, SMALL_DEVICE, closeGL } from '../mesh3d.js';
export function start(root, opts = {}) {
  stop();
  setTexCap(SMALL_DEVICE ? 512 : 1024); setOutfit('sports'); setFits(opts.fits);   // v1.28 fix: after stop() - stop() puts the fighting outfits back, so this used to be undone at once
  S = Object.assign({}, STR_EN, opts.strings || {});
  root.classList.add('cwb-root');
  const renderer = makeRenderer(root);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
  const env = buildPitch(scene);
  const teams = [roster('red', opts.p1 || 'diego'), roster('blue', opts.p2 || 'rikku')];
  const pl = [];
  teams.forEach((tm, side) => tm.forEach((x, k) => {
    const a = makeAthlete(scene, x.id, side); a.team = side; a.num = x.n; a.slot = k; a.role = k === 2 ? 'gk' : k === 0 ? 'fwd' : 'mid';
    const hk = THREE.MathUtils.clamp((a.H - 1.6) / .9, -.4, 1); a.speed = 5.4 * (1 - hk * .15); a.kickPow = 1 + hk * .12;
    a.ring = teamRing(scene, side); a.cool = 0; a.act = null; a.stun = 0;
    pl.push(a);
  }));
  const ball = makeBall(scene);
  const hud = makeHud(root, pl);
  ctx = { root, renderer, scene, camera, env, pl, ball, hud, opts, keys: new Set(), pressed: new Set(), released: new Set(), score: [0, 0], clock: 0,
    phase: 'loading', phaseT: 0, t: 0, acc: 0, last: performance.now(), raf: 0, paused: false, over: false, user: null, charge: -1, camX: 0, kickoffTeam: 0 };
  ctx.onKeyDown = e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if ((ctx.paused || ctx.over) && ['enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'tab'].includes(k)) {
      if ((k === 'enter' || k === ' ') && !e.repeat && document.activeElement && document.activeElement.closest('.cwb-pause, .cwb-results')) { e.preventDefault(); document.activeElement.click(); }
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'j', 'k', 'q', 'e', 'r', 'shift', 'escape', 'enter'].includes(k) && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (k === 'escape') { if (!ctx.over) togglePause(); return; }
    ctx.cam.key(k, true);
    if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !ctx.paused && !ctx.over) { ctx.cam.next(); return; }   // camera view
    if (e.repeat) return; if (!ctx.keys.has(k)) ctx.pressed.add(k); ctx.keys.add(k);
  };
  ctx.onKeyUp = e => { const k = e.key.toLowerCase(); ctx.cam.key(k, false); ctx.keys.delete(k); ctx.released.add(k); };
  ctx.onResize = () => resize();
  // v1.20 crowd on/off (setup): fans fill the main stand (off: empty seats, quiet room)
  ctx.crowd = makeCrowd(scene, standSeats(), { on: opts.crowd !== false });
  ctx.audio = makeVenueAudio({ crowd: opts.crowd !== false, volume: opts.volume, mute: opts.mute });
  const resumeAudio = () => ctx && ctx.audio && ctx.audio.resume(); addEventListener('keydown', resumeAudio, { once: true });
  // v1.32.0 powers and transformations for all six players, yours and the CPU's
  const powersOn = opts.powers !== false, ooh = a => { ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); };
  ctx.chaos = makeChaos(scene, { root: hud.root, crowd: ctx.crowd, field: { x0: -F.L, x1: F.L, z0: -F.W, z1: F.W }, athletes: pl, demo: !!opts.demo, rate: powersOn ? (opts.demo === 'qa' ? 2.4 : .8) : 0, volume: opts.volume, mute: opts.mute, ground: '#3a4a26', user: () => ctx.user });
  if (!powersOn) hud.root.classList.add('cw-no-powers');
  ctx.call = makeCaller(hud.root, a => ctx.cam.place(a, _w.set(a.p.x, a.H + .9, a.p.z), ctx.camera, root.clientWidth, root.clientHeight));
  ctx.powers = makePowers(scene, ctx.chaos, powerAdapter(), { on: powersOn, onUse: ooh });
  ctx.forms = makeForms(scene, ctx.chaos, pl, { on: powersOn, colourOf: a => a.teamColor || (a.team ? 'blue' : 'red'), onUse: ooh });
  addEventListener('keydown', ctx.onKeyDown, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  ctx.cam = makeSportsCam({ sport: 'soccer', root: hud.root, canvas: renderer.domElement, room: [26, -19, 27, 36], roof: 13, S: () => S, me: () => ctx.user || ctx.pl[0], ball: () => ctx.ball.p, steer: true, fov: port => port ? 60 : 38,
    // POV: on the ball you face their goal (+x), off it you face the ball
    look: (me, b, was) => { const own = ctx.ball.owner === me, tx = (own ? F.L : b.x) - me.p.x, tz = (own ? 0 : b.z) - me.p.z; return Math.hypot(tx, tz) > 1 ? Math.atan2(tx, tz) : was; },
    frame: (view, me, b, port) => { const x = THREE.MathUtils.clamp(b.x, -F.L + 7, F.L - 7);
      return view === 'bird' ? { pos: [x * .8, port ? 34 : 27, 3], at: [x * .8, 0, .4], fov: port ? 56 : 44 }
        : { pos: [(b.x + me.p.x) / 2, 4.2, Math.max(b.z, me.p.z) + (port ? 10 : 7.6)], at: [(b.x + me.p.x) / 2, .8, (b.z + me.p.z) / 2], fov: port ? 60 : 42 }; } });
  resize();
  hud.banner(fmt('loading', { name: pl.map(a => a.name).join(' · ') }), 99);
  // the soccer takes load with the rigs, so the first touch, pass and shot already have their motion
  meshIndexReady.then(() => Promise.all([...pl.map(loadAthlete), preloadFor('sports_soccer').catch(() => {})])).then(() => {
    if (!ctx) return;
    pl.forEach(a => { if (a.noRig) a.standin = true; a.sg = a.noRig ? null : new AnimGraph(a.model, 'sports_soccer', {}); });
    const si = pl.filter(a => a.standin); if (si.length) setTimeout(() => ctx && ctx.hud.toast(si.map(a => fmt('standin', { name: a.name })).join(' · '), 5), 5200);
    newMatch(); ctx.forms.load();
  });
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}
export function stop() {
  setOutfit(null); setTexCap(1024);
  if (!ctx) return; cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKeyDown, true); removeEventListener('keyup', ctx.onKeyUp, true); removeEventListener('resize', ctx.onResize);
  if (ctx.audio) ctx.audio.stop(); ctx.forms.stop();
  closeGL(ctx.renderer, ctx.scene); ctx.hud.root.remove(); ctx.root.classList.remove('cwb-root'); ctx = null;
}
export const debug = () => ctx;
export function debugAdvance(n, keys = []) {
  if (!ctx) return null; ctx.manual = true; const held = new Set(keys.map(k => k.toLowerCase()));
  for (const k of held) if (!ctx.keys.has(k)) ctx.pressed.add(k); for (const k of ctx.keys) if (!held.has(k)) ctx.released.add(k); ctx.keys = held;
  for (let i = 0; i < n; i++) { if (ctx.phase !== 'loading') step(); ctx.pressed.clear(); ctx.released.clear(); }
  draw(n * DT); return { phase: ctx.phase, score: ctx.score.slice(), clock: ctx.clock, owner: ctx.ball.owner ? ctx.ball.owner.name : null, ball: [+ctx.ball.p.x.toFixed(1), +ctx.ball.p.z.toFixed(1)] };
}
function resize() {
  const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight;
  ctx.renderer.setSize(w, h, false); ctx.renderer.domElement.style.width = '100%'; ctx.renderer.domElement.style.height = '100%';
  ctx.camera.aspect = w / h; ctx.camera.fov = w / h < 1 ? 60 : 38; ctx.camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ pitch (original: an enclosed trial arena at dusk)
function pitchTex() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1280; const g = c.getContext('2d');
  const X = x => (x + F.L + 2) / (2 * F.L + 4) * 2048, Z = z => (z + F.W + 2) / (2 * F.W + 4) * 1280, M = v => v / (2 * F.L + 4) * 2048;
  g.fillStyle = '#1d4a24'; g.fillRect(0, 0, 2048, 1280);
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#24572b' : '#1f4f26'; g.fillRect(X(-F.L + i * F.L / 6), Z(-F.W), M(F.L / 6) + 1, Z(F.W) - Z(-F.W)); }   // mown stripes
  g.globalAlpha = .06; for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#bfe8a8' : '#0a2410'; g.fillRect(Math.random() * 2048, Math.random() * 1280, 2, 2); } g.globalAlpha = 1;
  g.strokeStyle = '#f2f4ea'; g.lineWidth = 6;
  g.strokeRect(X(-F.L), Z(-F.W), M(2 * F.L), Z(F.W) - Z(-F.W));
  g.beginPath(); g.moveTo(X(0), Z(-F.W)); g.lineTo(X(0), Z(F.W)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(0), M(3), 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f2f4ea'; g.beginPath(); g.arc(X(0), Z(0), 7, 0, Math.PI * 2); g.fill();
  [-1, 1].forEach(s => { const x0 = X(s * F.L), x1 = X(s * (F.L - F.box)); g.strokeRect(Math.min(x0, x1), Z(-F.box * 1.3), Math.abs(x1 - x0), Z(F.box * 1.3) - Z(-F.box * 1.3));
    g.beginPath(); g.arc(X(s * (F.L - 3)), Z(0), 6, 0, Math.PI * 2); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buildPitch(scene) {
  scene.background = new THREE.Color('#1a1630'); scene.fog = new THREE.Fog('#241c3a', 60, 150);
  scene.add(new THREE.HemisphereLight('#d8d0ff', '#1a2418', 1.1));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.3); sun.position.set(-10, 24, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 16, bottom: -16, near: 1, far: 70 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * F.L + 4, 2 * F.W + 4), new THREE.MeshStandardMaterial({ map: pitchTex(), roughness: .9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(140, 100), new THREE.MeshStandardMaterial({ color: '#23202c', roughness: 1 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -.01; apron.receiveShadow = true; scene.add(apron);
  // boards: dark panels with a gold rail (Super Sports Arena)
  const boardM = new THREE.MeshStandardMaterial({ color: '#14121c', roughness: .6 }), railM = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: .6, roughness: .35 });
  const wall = (x, z, w, ry) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, F.board, .18), boardM); b.position.set(x, F.board / 2, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; scene.add(b);
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, .06, .24), railM); r.position.set(x, F.board + .02, z); r.rotation.y = ry; scene.add(r); };
  wall(0, -F.W - .1, 2 * F.L + .4, 0); wall(0, F.W + .1, 2 * F.L + .4, 0);
  [-1, 1].forEach(s => { const len = F.W - F.goalW; wall(s * (F.L + .1), -(F.goalW + len / 2), len, Math.PI / 2); wall(s * (F.L + .1), F.goalW + len / 2, len, Math.PI / 2); buildGoal(scene, s); });
  // floodlights and stands (simple tiers) so the arena reads as a venue
  const poleM = new THREE.MeshStandardMaterial({ color: '#2a2834', metalness: .5, roughness: .5 });
  [[-F.L - 3, -F.W - 3], [F.L + 3, -F.W - 3], [-F.L - 3, F.W + 3], [F.L + 3, F.W + 3]].forEach(([x, z]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.18, .24, 16, 8), poleM); p.position.set(x, 8, z); scene.add(p);
    const h = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, .3), new THREE.MeshBasicMaterial({ color: '#fff8e4' })); h.position.set(x, 16.3, z); h.lookAt(0, 0, 0); scene.add(h); });
  const tierM = new THREE.MeshStandardMaterial({ color: '#3a3646', roughness: .9 }), seatM = [new THREE.MeshStandardMaterial({ color: '#8a1e1e' }), new THREE.MeshStandardMaterial({ color: '#1e3a8a' })];
  for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(2 * F.L + 6, .6, 1.2), tierM); t.position.set(0, .3 + k * .6, -F.W - 2.4 - k * 1.2); scene.add(t);
    [-1, 1].forEach((s, i) => { const se = new THREE.Mesh(new THREE.BoxGeometry(F.L, .3, .5), seatM[i]); se.position.set(s * F.L / 2, .75 + k * .6, -F.W - 2.2 - k * 1.2); scene.add(se); }); }
  dressPitch(scene, boardM);
  return {};
}
// v1.20 detail pass: LED ad boards with the event name on the far boards, a cantilever roof over the stand, a big
// scoreboard on top of it, dugouts with benches, bottles and towels, waving corner flags, pennants, a stand-end tunnel
function dressPitch(scene, boardM) {
  const u = scene.userData, gold = '#c9a24a';
  const ads = [textTex('CALAMITY SPORTS', { w: 1024, h: 128, bg: '#0a0c16', fg: gold, size: .7 }), textTex('BADGE TRIALS', { w: 1024, h: 128, bg: '#16060a', fg: '#ff6a5a', size: .7 }), textTex('SUPER SPORTS ARENA', { w: 1024, h: 128, bg: '#060c1a', fg: '#7ab0ff', size: .65 })];
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, F.board * .8), new THREE.MeshStandardMaterial({ map: ads[k % 3], emissive: '#ffffff', emissiveMap: ads[k % 3], emissiveIntensity: .55, roughness: .5 }));
    m.position.set(-F.L + 3 + k * 6, F.board / 2, -F.W - .005); scene.add(m); }
  // roof: dark canopy on steel columns, a gold fascia, and the scoreboard on the fascia
  const steel = new THREE.MeshStandardMaterial({ color: '#2a2834', metalness: .6, roughness: .45 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * F.L + 8, .3, 9), new THREE.MeshStandardMaterial({ color: '#1a1822', roughness: .7 })); roof.position.set(0, 7.6, -F.W - 6.3); roof.rotation.x = -.1; scene.add(roof);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(2 * F.L + 8, .5, .12), new THREE.MeshStandardMaterial({ color: gold, metalness: .6, roughness: .35 })); fascia.position.set(0, 7.25, -F.W - 1.9); scene.add(fascia);
  for (let x = -F.L - 2; x <= F.L + 2; x += 9.5) { const c = new THREE.Mesh(new THREE.BoxGeometry(.3, 7.6, .3), steel); c.position.set(x, 3.8, -F.W - 9.6); scene.add(c); }
  u.board = bigBoard(scene, new THREE.Vector3(0, 9.2, -F.W - 4), 0, 6.5, 2.4, false); u.boardKey = '';
  // dugouts in front of the stand, either side of halfway
  [-1, 1].forEach((sd, i) => { const x = sd * 7; const shell = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, .1), new THREE.MeshStandardMaterial({ color: '#7fa6d8', transparent: true, opacity: .35, roughness: .1 })); shell.position.set(x, 1.05, -F.W - 1.85); scene.add(shell);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.3, .08, 1), steel); top.position.set(x, 1.8, -F.W - 1.4); scene.add(top);
    bench(scene, new THREE.Vector3(x, 0, -F.W - 1.6), 0, 3.6, i ? '#1e3a8a' : '#8a1e1e');
    towel(scene, new THREE.Vector3(x - 1, .52, -F.W - 1.55), 0); bottle(scene, new THREE.Vector3(x + 1.2, 0, -F.W - .7), i ? '#3a8ae0' : '#e05a3a'); bottle(scene, new THREE.Vector3(x + 1.32, 0, -F.W - .72), '#f2f2ee'); });
  // corner flags (they wave) and halfway pennants on the fascia
  u.flags = [[-F.L, -F.W], [F.L, -F.W], [-F.L, F.W], [F.L, F.W]].map(([x, z], k) => flag(scene, new THREE.Vector3(x + (x < 0 ? .25 : -.25), 0, z + (z < 0 ? .25 : -.25)), k % 2 ? '#2a58c8' : '#c8302c', 1.5, .45, .32));
  [-12, 12].forEach(x => pennant(scene, ['CALAMITY', 'SPORTS'], new THREE.Vector3(x, 5.8, -F.W - 1.95), 0, '#1a2340', gold));
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, .2), new THREE.MeshStandardMaterial({ color: '#06060a' })); tunnel.position.set(0, 1.2, -F.W - 2.25); scene.add(tunnel);
  exitSign(scene, new THREE.Vector3(0, 2.7, -F.W - 2.1), 0);
}
// the stand: 6 tiers behind the far touchline, seats face the pitch (+z); gaps so it reads as a crowd
function standSeats() {
  const seats = []; let n = 0;
  for (let k = 0; k < 6; k++) for (let x = -F.L + .4; x <= F.L - .4; x += .62) { n++; if ((n * 37 + k * 11) % 9 < 2 || (k < 2 && Math.abs(x) < 1.6) || (k === 0 && Math.abs(Math.abs(x) - 7) < 2.3)) continue;
    seats.push({ x: x + ((n * 13) % 5 - 2) * .04, y: .9 + k * .6, z: -F.W - 2.2 - k * 1.2 - .02, yaw: 0 }); }
  return seats;
}
function venueTick(dt) {
  const c = ctx, u = c.scene.userData; c.vt = (c.vt || 0) + dt;
  if (c.crowd) c.crowd.update(dt);
  if (u.flags) u.flags.forEach(f => f.update(c.vt));
  if (u.board) { const key = c.score.join('-'); if (key !== u.boardKey) { u.boardKey = key; drawBoard(u.board, 'CALAMITY SPORTS · FOOTBALL', fmt('red'), fmt('blue'), c.score[0], c.score[1], `FIRST TO ${RULES.goals}`); } }
}
function buildGoal(scene, s) {
  const postM = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: .4 }), x = s * F.L, d = 1.2;
  [-F.goalW, F.goalW].forEach(z => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, F.goalH, 10), postM); p.position.set(x, F.goalH / 2, z); p.castShadow = true; scene.add(p); });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2 * F.goalW, 10), postM); bar.rotation.x = Math.PI / 2; bar.position.set(x, F.goalH, 0); scene.add(bar);
  const netM = new THREE.MeshBasicMaterial({ color: '#e8e8e8', wireframe: true, transparent: true, opacity: .35 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2 * F.goalW, F.goalH, 12, 6), netM); back.position.set(x + s * d, F.goalH / 2, 0); back.rotation.y = Math.PI / 2; scene.add(back);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(d, 2 * F.goalW, 3, 12), netM); top.rotation.x = -Math.PI / 2; top.position.set(x + s * d / 2, F.goalH, 0); scene.add(top);
  [-F.goalW, F.goalW].forEach(z => { const sd = new THREE.Mesh(new THREE.PlaneGeometry(d, F.goalH, 3, 6), netM); sd.position.set(x + s * d / 2, F.goalH / 2, z); scene.add(sd); });
}
function teamRing(scene, side) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.42, .52, 32), new THREE.MeshBasicMaterial({ color: TEAM_COL[side], transparent: true, opacity: .8, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .015; scene.add(m); return m;
}
function makeBall(scene) {
  const m = makeBallMesh('soccer', R, 28); m.castShadow = true; scene.add(m);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(R * 1.1, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .45, depthWrite: false })); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  return { mesh: m, shadow: sh, p: new THREE.Vector3(), v: new THREE.Vector3(), owner: null, lastKick: null, kickT: 0, intended: null, shot: false, spin: 0 };
}

// ------------------------------------------------------------------ match flow
function newMatch() {
  ctx.pl.forEach(p => { p.celebrating = false; p.cele = null; }); ctx.score = [0, 0]; ctx.clock = 0; ctx.over = false; ctx.hud.hideResults(); ctx.forms.reset(); ctx.chaos.reset(); ctx.powers.reset();
  ctx.hud.banner(fmt('title'), 2.2, fmt('sub')); setTimeout(() => ctx && ctx.hud.toast(fmt('proto'), 5), 1400);
  kickoff(0);
}
function kickoff(team) {
  ctx.chaos.endPower();
  ctx.kickoffTeam = team;
  const spots = [[-3.5, 0], [-7, 3.5], [-F.L + .9, 0]];          // fwd, mid, gk (for the side attacking +x)
  ctx.pl.forEach(a => { const dir = a.team === 0 ? 1 : -1, [x, z] = spots[a.slot]; a.p.set(x * dir, 0, z * (a.slot === 1 ? dir : 1)); a.v.set(0, 0, 0); a.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2; a.act = null; a.stun = 0; a.cool = 0; });
  const taker = ctx.pl.find(a => a.team === team && a.slot === 0); taker.p.set(team === 0 ? -.5 : .5, 0, 0);
  const bl = ctx.ball; bl.p.set(0, R, 0); bl.v.set(0, 0, 0); bl.owner = null; bl.lastKick = null; bl.intended = null; bl.shot = false;
  ctx.user = ctx.pl.find(a => a.team === 0 && a.slot === 0);
  ctx.phase = 'kickoff'; ctx.phaseT = 0; ctx.charge = -1;
  ctx.hud.setScore(); ctx.hud.banner(fmt('kickoff'), 1.2);
}
function goal(team) {
  if (ctx.phase !== 'live') return;
  ctx.score[team]++; const by = ctx.ball.lastKick;
  if (ctx.crowd) ctx.crowd.react('cheer', ctx.ball.p);
  if (ctx.audio) ctx.audio.cheer(1);   // v1.17 crowd on: the goal roar (crowd off: the room stays quiet)
  ctx.hud.setScore(); ctx.hud.flash(`${fmt('goal')}  ·  ${by && by.team === team ? fmt('scorer', { name: by.name }) : fmt(team ? 'blue' : 'red')}`, team);
  ctx.phase = 'goal'; ctx.phaseT = 0; ctx.goalBy = team; ctx.chaos.endPower(); ctx.pl.forEach(a => ctx.chaos.gain(a, a.team === team ? 6 : 22));   // being scored on fires a team up
  if (ctx.score[team] >= RULES.goals) finish();
}
function finish() {
  const [a, b] = ctx.score; ctx.winner = a === b ? -1 : a > b ? 0 : 1;
  ctx.phase = 'over'; ctx.phaseT = 0;
  ctx.pl.forEach(p => { p.celebrating = p.team === ctx.winner; p.cele = null; });
}

// ------------------------------------------------------------------ simulation
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function step() {
  ctx.t += DT; ctx.phaseT += DT;
  const inp = ctx.cam.turn(readKeys(ctx)); inp.q = ctx.pressed.has('q') || padBtn(4);
  if (ctx.phase === 'kickoff') { if (ctx.phaseT > 1.1) ctx.phase = 'live'; else { ballStep(); return; } }
  if (ctx.phase === 'goal') { if (ctx.phaseT > 2.2) kickoff(1 - ctx.goalBy); ballStep(); ctx.pl.forEach(a => moveTo(a, a.p, .2)); return; }
  if (ctx.phase === 'over') {
    ctx.pl.forEach(a => { a.v.multiplyScalar(.9); });
    if (ctx.phaseT > 1.8 && !ctx.over) { ctx.over = true; ctx.hud.results(ctx.winner, { rematch: newMatch, exit: () => ctx.opts.onExit && ctx.opts.onExit() });
      ctx.opts.onResult && ctx.opts.onResult({ score: ctx.score.slice(), names: [fmt('red'), fmt('blue')], winner: ctx.winner }); }
    return;
  }
  // clock: 30 game minutes at 10x; at full time the higher score wins (a draw is a draw - prototype)
  ctx.clock += DT * RULES.speedup;
  if (ctx.clock >= RULES.minutes * 60) { ctx.clock = RULES.minutes * 60; ctx.hud.flash(fmt('fulltime'), -1); finish(); return; }
  for (const a of ctx.pl) { a.cool = Math.max(0, a.cool - DT); a.stun = Math.max(0, a.stun - DT); if (a.pending && (a.pending.t -= DT) <= 0) { const go = a.pending.go; a.pending = null; go(); } }
  // the player you control: the ball carrier when Red has it, Q (or a lost ball) switches to whoever is nearest the ball
  const bl = ctx.ball;
  if (bl.owner && bl.owner.team === 0 && bl.owner !== ctx.user) ctx.user = bl.owner;
  if (inp.q && !(bl.owner && bl.owner.team === 0)) switchUser();
  if (bl.intended && bl.intended.team === 0 && !bl.owner && ctx.user !== bl.intended) ctx.user = bl.intended;   // pass receiver
  for (const a of ctx.pl) { if (a === ctx.user && !ctx.opts.demo) userControl(a, inp); else think(a); }   // demo: the CPU plays both sides (watch mode / QA videos)
  supers(inp.q ? { power: false, form: false } : superKeys(ctx));
  ctx.chaos.step(DT); ctx.powers.step(DT); ctx.forms.step(DT);
  for (const a of ctx.pl) integrate(a);
  separate();
  ballStep();
}
function padBtn(i) { const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!pad) return false; const now = !!(pad.buttons[i] && pad.buttons[i].pressed), was = ctx.padQ; ctx.padQ = now; return now && !was; }
function switchUser() {
  const bl = ctx.ball, mates = ctx.pl.filter(a => a.team === 0 && a !== ctx.user && a.role !== 'gk');
  const pick = mates.sort((a, b) => a.p.distanceTo(bl.p) - b.p.distanceTo(bl.p))[0];
  if (pick) ctx.user = pick;
}
// desired velocity in; acceleration-limited; facing follows movement (or the ball when standing)
function drive(a, dx, dz, sprint) {
  if (a.stun > 0 || a.snapT > 0 || ctx.chaos.isDown(a)) { dx = dz = 0; } else if (a.slowT > 0) { dx *= .4; dz *= .4; }
  const m = Math.hypot(dx, dz), top = a.speed * (sprint ? 1.3 : 1) * (ctx.ball.owner === a ? .86 : 1);
  const tx = m > .05 ? dx / Math.max(1, m) * top : 0, tz = m > .05 ? dz / Math.max(1, m) * top : 0;
  const acc = (a.act && a.act.kind === 'slide') ? 0 : 26 * DT;
  a.v.x += THREE.MathUtils.clamp(tx - a.v.x, -acc, acc); a.v.z += THREE.MathUtils.clamp(tz - a.v.z, -acc, acc);
}
function moveTo(a, target, stopAt = .3, sprint = false) {
  const dx = target.x - a.p.x, dz = target.z - a.p.z, d = Math.hypot(dx, dz);
  if (d < stopAt) drive(a, 0, 0); else drive(a, dx / d * Math.min(1, d / 1.2), dz / d * Math.min(1, d / 1.2), sprint);
}
function integrate(a) {
  if (a.act) { a.act.t += DT; if (a.act.kind === 'slide') { if (a.act.t > .55) { a.act = null; a.stun = .45; } } else if (a.act.t > a.act.len) a.act = null; }
  a.p.addScaledVector(a.v, DT);
  a.p.x = THREE.MathUtils.clamp(a.p.x, -F.L + .3, F.L - .3); a.p.z = THREE.MathUtils.clamp(a.p.z, -F.W + .3, F.W - .3);
  const spd = Math.hypot(a.v.x, a.v.z);
  let want = a.yaw;
  if (a.act && a.act.face != null) want = a.act.face;
  else if (spd > .4) want = Math.atan2(a.v.x, a.v.z);
  else { const bl = ctx.ball; want = Math.atan2(bl.p.x - a.p.x, bl.p.z - a.p.z); }
  let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, DT * 12);
}
function separate() {
  const P = ctx.pl;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j], dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, d = Math.hypot(dx, dz), min = .62;
    if (d > 0 && d < min) { const k = (min - d) / 2 / d; a.p.x -= dx * k; a.p.z -= dz * k; b.p.x += dx * k; b.p.z += dz * k; }
  }
}
function userControl(a, inp) {
  const bl = ctx.ball;
  drive(a, inp.x, inp.z, inp.run);
  if (bl.owner === a && !a.pending) {
    // pass on J; shot on K (hold to charge up to 0.9 s, release to strike)
    if (inp.aDown) passFrom(a, inp.x, inp.z);
    if (inp.bDown) ctx.charge = 0;
    if (ctx.charge >= 0) { ctx.charge = Math.min(.9, ctx.charge + DT); ctx.hud.power(ctx.charge / .9); if (!inp.b) { shoot(a, ctx.charge / .9, inp.z); ctx.charge = -1; ctx.hud.power(-1); } }
  } else {
    if (ctx.charge >= 0) { ctx.charge = -1; ctx.hud.power(-1); }
    if (inp.aDown) tackle(a);
    if (inp.bDown) slide(a, inp.x, inp.z);
  }
}
// ------------------------------------------------------------------ powers and transformations (v1.32.0)
// E on the ball: a power strike at goal. E off the ball: the fighter's power goes off around them and rocks the carrier. R: transform.
function supers(k) {
  const u = ctx.user, demo = ctx.opts.demo;
  if (!demo && u && !ctx.chaos.isDown(u)) { if (k.form) ctx.forms.go(u); if (k.power) useSuper(u); }
  for (const a of ctx.pl) {
    if ((a === u && !demo) || a.stun > 0 || ctx.chaos.isDown(a) || ctx.forms.cpu(a, DT) || ctx.forms.plan(a) !== 'power') continue;
    const o = ctx.ball.owner, goalX = (a.team === 0 ? 1 : -1) * F.L;
    if (o === a) { if (!a.pending && Math.abs(goalX - a.p.x) < 17 && Math.abs(a.p.z) < 8 && Math.random() < 1.6 * DT) powerShot(a); }
    else if (o && o.team !== a.team && o.p.distanceTo(a.p) < 1.9 && Math.random() < 2.2 * DT) useSuper(a);
  }
}
function useSuper(a) {
  if (!ctx.chaos.ready(a) || a.stun > 0 || a.pending) return;
  if (ctx.ball.owner === a && powerFor(a.id).kind === 'burst') return powerShot(a);
  const foes = ctx.pl.filter(o => o.team !== a.team).sort((x, y) => x.p.distanceTo(a.p) - y.p.distanceTo(a.p)); ctx.powers.use(a, ctx.ball.owner && ctx.ball.owner.team !== a.team ? ctx.ball.owner : foes[0]);
}
function powerShot(a) {
  const gx = (a.team === 0 ? 1 : -1) * F.L, gk = ctx.pl.find(o => o.team !== a.team && o.role === 'gk'), tz = (gk && gk.p.z > 0 ? -1 : 1) * F.goalW * (.35 + Math.random() * .35), name = powerFor(a.id).name;
  const sp = 36 * Math.min(1.25, a.kickPow), dx = gx - a.p.x, dz = tz - a.p.z, L = Math.hypot(dx, dz) || 1, T = L / sp, vy = (.55 + Math.random() * .7 - R + .5 * G * T * T) / T;
  ctx.chaos.spend(a); ctx.call(name, a, a.auraCol); kickBall(a, dx / L * sp, vy, dz / L * sp, null, true, () => ctx.chaos.powerBall(ctx.ball, a, { label: name + '!', hits: 3, life: 1.5, power: .9 }));
}
function powerAdapter() {
  const loose = (f, by, sp) => { if (ctx.ball.owner === f) { if (f.pending) f.pending = null; looseBall(by, sp); } };
  return {
    all: () => ctx.pl, opponentsOf: a => ctx.pl.filter(o => o.team !== a.team), floorY: 0, canDodge: f => !!(f.act && f.act.kind === 'slide'),   // a slide goes under a burst
    onSnare: (f, c) => loose(f, c, 1), onTrap: (f, c) => { f.stun = Math.max(f.stun, .9); loose(f, c, 3); },
    onBurst: (f, c, at) => { const dx = f.p.x - at.x, dz = f.p.z - at.z, L = Math.hypot(dx, dz) || 1; loose(f, c, 5); ctx.chaos.knock(f, new THREE.Vector3(dx / L, 0, dz / L), .35); },
    call: (text, a, col, warn) => ctx.call(text, a, col, warn)
  };
}
// ------------------------------------------------------------------ actions
// a pass or shot winds up first: the ball leaves the foot on the take's contact frame (pass 0.4 s at 1.4x = 0.29 s,
// strike 0.37 s), so the kick you see is the kick that moves the ball. A tackle during the windup still wins it.
const WINDUP = { pass: .4 / 1.4, shoot: .37 };
function kickBall(a, vx, vy, vz, intended = null, shot = false, then = null) {
  const kind = shot ? 'shoot' : 'pass';
  a.act = { kind, t: 0, len: WINDUP[kind] + .4, face: Math.atan2(vx, vz) };
  a.pending = { t: WINDUP[kind], go: () => {
    const bl = ctx.ball; if (bl.owner !== a) return;
    bl.owner = null; bl.v.set(vx, vy, vz); bl.lastKick = a; bl.kickT = ctx.t; bl.intended = intended; bl.shot = shot; a.cool = .3; ctx.chaos.endPower(); ctx.chaos.gain(a, shot ? 10 : 5); if (then) then();
  } };
}
function passFrom(a, ix, iz) {
  const mates = ctx.pl.filter(m => m.team === a.team && m !== a);
  const dir = Math.hypot(ix, iz) > .2 ? _v.set(ix, 0, iz).normalize() : _v.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
  let best = null, bs = -9;
  for (const m of mates) { const dx = m.p.x - a.p.x, dz = m.p.z - a.p.z, d = Math.hypot(dx, dz) || 1, al = (dx * dir.x + dz * dir.z) / d;
    const open = Math.min(...ctx.pl.filter(o => o.team !== a.team).map(o => o.p.distanceTo(m.p))); const s = al * 2 + Math.min(open, 4) * .25 - d * .03 - (m.role === 'gk' ? .6 : 0); if (s > bs) { bs = s; best = m; } }
  if (!best) return;
  const d = a.p.distanceTo(best.p), sp = THREE.MathUtils.clamp(7 + d * .75, 9, 19), T = d / sp;
  const tx = best.p.x + best.v.x * T * .8, tz = best.p.z + best.v.z * T * .8, dx = tx - a.p.x, dz = tz - a.p.z, L = Math.hypot(dx, dz) || 1;
  kickBall(a, dx / L * sp, d > 14 ? 2.4 : .4, dz / L * sp, best);
}
function shoot(a, pow, iz) {
  const gx = (a.team === 0 ? 1 : -1) * F.L, power = .35 + pow * .65;
  // aim: the far side of the keeper, nudged by W / S (up / down on screen = far / near post); weak timing sprays wider
  const gk = ctx.pl.find(o => o.team !== a.team && o.role === 'gk');
  let tz = gk ? (gk.p.z > 0 ? -1 : 1) * F.goalW * .62 : 0; tz += (iz || 0) * F.goalW * .5; tz += (Math.random() - .5) * (1.6 - pow) * 1.4;
  const sp = (15 + power * 15) * a.kickPow, dx = gx - a.p.x, dz = tz - a.p.z, L = Math.hypot(dx, dz) || 1, T = L / sp;
  const ty = .25 + pow * pow * 1.9 + Math.random() * .3;   // a full-power strike rises - over the bar if you overcook it
  const vy = (ty - R + .5 * G * T * T) / T;
  kickBall(a, dx / L * sp, vy, dz / L * sp, null, true);
}
function tackle(a) {
  if (a.act || a.stun || ctx.chaos.isDown(a)) return;
  const bl = ctx.ball, o = bl.owner; a.act = { kind: 'tackle', t: 0, len: .35, face: Math.atan2(bl.p.x - a.p.x, bl.p.z - a.p.z) };
  if (!o || o.team === a.team || a.p.distanceTo(bl.p) > 1.15) return;
  const front = Math.cos(Math.atan2(a.p.x - o.p.x, a.p.z - o.p.z) - o.yaw);   // 1 = from in front
  if (o.untouchT > 0) { a.stun = .3; return; }   // Akira's untouchable aura
  if (Math.random() < .5 + front * .2) { ctx.chaos.gain(a, 12); looseBall(a, 3.5); ctx.hud.flash(fmt('tackle'), a.team); }
  else a.stun = .4;
}
function slide(a, ix, iz) {
  if (a.act || a.stun) return;
  const dir = Math.hypot(ix, iz) > .2 ? Math.atan2(ix, iz) : a.yaw;
  a.act = { kind: 'slide', t: 0, len: .55, face: dir }; a.v.set(Math.sin(dir) * 8, 0, Math.cos(dir) * 8);
}
function looseBall(by, sp) {
  ctx.chaos.endPower();
  const bl = ctx.ball, ang = Math.atan2(bl.p.x - by.p.x, bl.p.z - by.p.z) + (Math.random() - .5) * .8;
  bl.owner = null; bl.v.set(Math.sin(ang) * sp, 1.2, Math.cos(ang) * sp); bl.lastKick = by; bl.intended = null; bl.shot = false; by.cool = .05;
}

// ------------------------------------------------------------------ AI (CPU team and your two teammates)
function think(a) {
  const bl = ctx.ball, own = a.team === 0 ? -F.L : F.L, opp = -own, dir = Math.sign(opp);
  if (a.stun > 0) { drive(a, 0, 0); return; }
  if (a.role === 'gk') return keeper(a, own);
  const haveBall = bl.owner && bl.owner.team === a.team;
  if (bl.owner === a) return a.pending ? drive(a, 0, 0) : carry(a, opp);
  // a pass coming my way: go meet it
  if (bl.intended === a && !bl.owner) { const T = Math.min(1.2, a.p.distanceTo(bl.p) / Math.max(4, bl.v.length())); _v.set(bl.p.x + bl.v.x * T, 0, bl.p.z + bl.v.z * T); return moveTo(a, _v, .2, true); }
  if (haveBall) {   // support: get ahead of the ball into open space, away from the carrier's line
    const c = bl.owner, lane = a.slot === 0 ? (c.p.z > 0 ? -4 : 4) : (c.p.z > 0 ? 3 : -3);
    _v.set(THREE.MathUtils.clamp(c.p.x + dir * (a.slot === 0 ? 7 : 2), -F.L + 3, F.L - 3), 0, lane); return moveTo(a, _v, .5);
  }
  // defending or loose ball: the nearest outfield player presses the ball, the other marks
  const team = ctx.pl.filter(m => m.team === a.team && m.role !== 'gk');
  const presser = team.sort((x, y) => x.p.distanceTo(bl.p) - y.p.distanceTo(bl.p))[0];
  if (presser === a) {
    moveTo(a, bl.p, .1, a.p.distanceTo(bl.p) > 3);
    if (bl.owner && bl.owner.team !== a.team && a.p.distanceTo(bl.p) < 1.05 && Math.random() < (a.team ? 1.2 : .9) * DT) tackle(a);
    return;
  }
  // mark: stand goal-side of the most dangerous opponent without the ball
  const threats = ctx.pl.filter(o => o.team !== a.team && o.role !== 'gk' && o !== bl.owner);
  const t = threats.sort((x, y) => Math.abs(x.p.x - own) - Math.abs(y.p.x - own))[0];
  if (t) { _v.set(t.p.x + (own - t.p.x) * .18, 0, t.p.z * .85); moveTo(a, _v, .4); } else drive(a, 0, 0);
}
function carry(a, opp) {
  const dir = Math.sign(opp), bl = ctx.ball, toGoal = Math.abs(opp - a.p.x);
  const foes = ctx.pl.filter(o => o.team !== a.team), near = foes.reduce((m, o) => Math.min(m, o.p.distanceTo(a.p)), 99);
  a.thinkT = (a.thinkT || 0) - DT;
  if (toGoal < 13 && Math.abs(a.p.z) < 7 && a.cool <= 0 && a.thinkT <= 0) { a.thinkT = .5; if (Math.random() < .55) return shoot(a, .45 + Math.random() * .5, (Math.random() - .5) * 1.4); }
  if (near < 1.7 && a.cool <= 0 && a.thinkT <= 0) { a.thinkT = .6; if (Math.random() < .55) { const mate = ctx.pl.find(m => m.team === a.team && m !== a && m.role !== 'gk'); if (mate) return passFrom(a, mate.p.x - a.p.x, mate.p.z - a.p.z); } }
  // dribble at goal, bending away from the nearest defender
  const nf = foes.filter(o => o.role !== 'gk').sort((x, y) => x.p.distanceTo(a.p) - y.p.distanceTo(a.p))[0];
  let zSteer = -a.p.z * .08; if (nf && nf.p.distanceTo(a.p) < 4) zSteer += (a.p.z >= nf.p.z ? 1 : -1) * .8;
  drive(a, dir, THREE.MathUtils.clamp(zSteer, -1, 1), toGoal > 10);
}
function keeper(a, own) {
  const bl = ctx.ball, sgn = Math.sign(own), home = own - sgn * 1.1;
  if (bl.owner === a) {   // keeper's ball: hold a moment, then roll it out to a teammate
    a.holdT = (a.holdT || 0) + DT; drive(a, 0, 0);
    if (a.holdT > .9) { a.holdT = 0; const mate = ctx.pl.filter(m => m.team === a.team && m !== a).sort((x, y) => Math.abs(x.p.z) - Math.abs(y.p.z))[0]; if (mate) passFrom(a, mate.p.x - a.p.x, mate.p.z - a.p.z); }
    return;
  }
  // a shot on goal: get across to where it crosses the line
  if (bl.shot && Math.sign(bl.v.x) === sgn && !bl.owner) {
    const T = (own - bl.p.x) / (bl.v.x || 1e-3), z = bl.p.z + bl.v.z * T;
    _v.set(home, 0, THREE.MathUtils.clamp(z, -F.goalW, F.goalW)); moveTo(a, _v, .05, true);
    return;
  }
  // otherwise: on the line between the ball and the goal centre, a step off the line; rush a loose ball in the box
  if (!bl.owner && Math.abs(bl.p.x - own) < F.box && Math.abs(bl.p.z) < F.box * 1.3 && bl.v.length() < 6) return moveTo(a, bl.p, .1, true);
  const k = THREE.MathUtils.clamp(1.3 / Math.max(1, Math.abs(bl.p.x - own)) * 3, .1, .5);
  _v.set(home, 0, THREE.MathUtils.clamp(bl.p.z * k, -F.goalW + .3, F.goalW - .3)); moveTo(a, _v, .1);
}

// ------------------------------------------------------------------ ball
function ballStep() {
  const bl = ctx.ball;
  if (bl.owner) {   // dribbling: the ball runs a touch ahead of the carrier's feet
    const a = bl.owner, ahead = .45 + Math.min(.35, Math.hypot(a.v.x, a.v.z) * .05), tx = a.p.x + Math.sin(a.yaw) * ahead, tz = a.p.z + Math.cos(a.yaw) * ahead;
    bl.v.set((tx - bl.p.x) / DT * .35, 0, (tz - bl.p.z) / DT * .35); bl.p.x += bl.v.x * DT; bl.p.z += bl.v.z * DT; bl.p.y = R;
    bl.spin += Math.hypot(a.v.x, a.v.z) * DT / R;
    return;
  }
  const px = bl.p.x;
  bl.v.y -= G * DT; bl.p.addScaledVector(bl.v, DT);
  if (bl.p.y <= R) { bl.p.y = R; if (bl.v.y < -1.2) bl.v.y *= -.5; else bl.v.y = 0; }
  if (bl.p.y <= R + .01) { const f = Math.max(0, 1 - 1.15 * DT); bl.v.x *= f; bl.v.z *= f; }   // rolling friction
  bl.spin += bl.v.length() * DT / R;
  // goal line: in the mouth and under the bar = goal; otherwise the end boards
  for (const s of [-1, 1]) {
    const line = s * F.L;
    if ((px - line) * (bl.p.x - line) <= 0 && px !== bl.p.x) {
      if (Math.abs(bl.p.z) < F.goalW - R && bl.p.y < F.goalH - R) { if (ctx.phase === 'live') goal(s > 0 ? 0 : 1); bl.v.multiplyScalar(.2); bl.p.x = line + s * .4; bl.owner = null; return; }
      if (Math.abs(Math.abs(bl.p.z) - F.goalW) < R + .06 && bl.p.y < F.goalH) { bl.p.x = px; bl.v.x *= -.6; }              // post
      else if (Math.abs(bl.p.z) < F.goalW + .1 && Math.abs(bl.p.y - F.goalH) < R + .06) { bl.p.x = px; bl.v.y = Math.abs(bl.v.y) * .5; bl.v.x *= -.5; }   // bar
      else if (bl.p.y < F.board + .3 || Math.abs(bl.p.z) >= F.goalW) { bl.p.x = px; bl.v.x *= -.6; if (bl.shot) bl.shot = false; }
    }
  }
  // side boards
  if (Math.abs(bl.p.z) > F.W - R && bl.p.y < F.board + .3) { bl.p.z = Math.sign(bl.p.z) * (F.W - R); bl.v.z *= -.6; }
  if (Math.abs(bl.p.x) > F.L + 1.2) { bl.p.x = Math.sign(bl.p.x) * (F.L + 1.2); bl.v.x *= -.4; }
  if (Math.abs(bl.p.z) > F.W + .5) { bl.p.z = Math.sign(bl.p.z) * (F.W - R); bl.v.z *= -.5; }
  if (ctx.phase !== 'live') return;
  // keeper saves: a shot reaching the keeper inside his reach is caught (slow) or parried (fast)
  for (const a of ctx.pl) {
    if (a.role !== 'gk' || bl.shot !== true || bl.lastKick === a || ctx.chaos.isDown(a)) continue;
    const reach = .8 + a.H * .25, dx = bl.p.x - a.p.x, dz = bl.p.z - a.p.z, dy = bl.p.y - a.H * .5;
    if (Math.hypot(dx, dz) < reach && Math.abs(dy) < a.H * .75) {
      const sp = bl.v.length(), chance = bl.powered ? (a.form ? .5 : .3) : THREE.MathUtils.clamp(1.15 - sp / 32 - Math.hypot(dx, dz) / reach * .35 + (a.form ? .1 : 0), .15, .95);
      a.act = { kind: 'save', t: 0, len: .6, face: a.yaw };
      if (ctx.chaos.isDown(a)) continue;
      if (Math.random() < chance) { ctx.chaos.endPower(); ctx.chaos.gain(a, 16);
        if (sp < 21) { bl.owner = a; bl.shot = false; a.holdT = 0; ctx.hud.flash(fmt('saved'), a.team); }
        else { bl.v.set(-bl.v.x * .35, 2.5, bl.v.z * .4 + (Math.random() - .5) * 4); bl.shot = false; bl.lastKick = a; ctx.hud.flash(fmt('saved'), a.team); }
        return;
      }
      bl.shot = 'beaten';
    }
  }
  // pick-ups: a loose ball at foot height is controlled by whoever reaches it (not the kicker for a moment)
  if (!bl.owner && bl.p.y < .55) {
    let best = null, bd = .62;
    for (const a of ctx.pl) { if (a.cool > 0 || a.stun > 0 || bl.powered || ctx.chaos.isDown(a)) continue; const d = Math.hypot(bl.p.x - a.p.x, bl.p.z - a.p.z); const rel = Math.hypot(bl.v.x - a.v.x, bl.v.z - a.v.z);
      if (d < bd && (rel < 13 || bl.intended === a)) { bd = d; best = a; } }
    // a slide that reaches the ball knocks it away instead
    const sl = ctx.pl.find(a => a.act && a.act.kind === 'slide' && Math.hypot(bl.p.x - a.p.x, bl.p.z - a.p.z) < .85);
    if (sl && (!best || best.team !== sl.team)) { looseBall(sl, 6); return; }
    if (best) { const prevTeam = bl.lastKick ? bl.lastKick.team : null; bl.owner = best; bl.intended = null; bl.shot = false; best.act = { kind: 'trap', t: 0, len: .3, face: null };
      if (prevTeam != null && prevTeam !== best.team && best.team === 0 && bl.lastKick.role !== 'gk') ctx.hud.flash(fmt('steal'), 0); }
  } else if (bl.owner) { /* handled above */ }
  // a slide into the carrier knocks the ball loose
  if (bl.owner) { const sl = ctx.pl.find(a => a.act && a.act.kind === 'slide' && a.team !== bl.owner.team && Math.hypot(bl.p.x - a.p.x, bl.p.z - a.p.z) < .9); if (sl) { looseBall(sl, 6); ctx.hud.flash(fmt('tackle'), sl.team); } }
}

// ------------------------------------------------------------------ animation (Amber's soccer pack; procedural for the rest)
const READY = lerpPose(POSES.crouch, POSES.stance, .8);
Object.assign(READY, { uaR: [.1, 0, -.18], faR: [-.4, 0, 0], uaL: [.1, 0, .18], faL: [-.4, 0, 0] });
function animate(a, dt) {
  const rig = a.model.userData.rig;
  const spd = Math.hypot(a.v.x, a.v.z), act = a.act, own = ctx.ball.owner === a;
  let st = 'pose', rate = 1;
  if (a.celebrating) { (a.cele || (a.cele = new AnimGraph(a.model, 'sports_celebrate', {}))).update({ state: 'stand' }, dt, null, { state: 'victory', curl: 'relaxed' }); return; }
  if (act) { st = act.kind === 'slide' ? 'tackle' : act.kind === 'tackle' ? 'defend' : act.kind === 'save' ? 'gk_dive' : act.kind === 'shoot' ? 'shoot' : act.kind === 'pass' ? 'pass' : act.kind === 'trap' ? 'trap' : 'pose'; rate = act.kind === 'pass' ? 1.4 : act.kind === 'tackle' ? 1.6 : 1; }
  else if (own && spd > .6 && spd < 4) { st = 'dribble'; rate = THREE.MathUtils.clamp(spd / 2.8, .6, 1.8); }
  else if (spd > .45) { const g = gait(a, spd); st = g.state; rate = g.rate; }
  else if (a.role === 'gk') st = 'gk_idle';
  applyPose(rig, READY, .35, a.H / 1.78);
  a.model.position.set(a.p.x, 0, a.p.z); a.model.rotation.y = a.yaw; a.model.updateMatrixWorld(true);
  if (!a.sg) { if (a.model.userData.glb) updateGLB(a.model); return; }
  a.sg.update({ state: 'stand' }, dt, null, { state: st === 'pose' ? 'sport_pose' : st, rate, procedural: st === 'pose', curl: act && act.kind === 'save' ? 'open' : 'relaxed' });
}

// ------------------------------------------------------------------ loop / draw
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.phase === 'loading') { draw(dt); return; }
  if (ctx.manual) return;
  if (!ctx.paused) { ctx.acc += dt; let n = 0; while (ctx.acc >= DT && n < 6) { ctx.acc -= DT; step(); ctx.pressed.clear(); ctx.released.clear(); n++; }   // v1.32.0 a key press counts once: one J used to pass the ball again every time you got it back
   }
  draw(dt);
}
function draw(dt) {
  const c = ctx, bl = c.ball;
  c.pl.forEach(a => {
    animate(a, Math.min(dt, .1));
    if (!c.paused) stepCourtLocs(a, dt);
    a.ring.position.set(a.p.x, .015, a.p.z);
    const me = a === c.user, has = bl.owner === a; a.ring.material.opacity = me ? 1 : has ? .9 : .55; a.ring.scale.setScalar(me ? 1.25 : 1);
  });
  bl.mesh.position.copy(bl.p); bl.mesh.rotation.set(bl.spin, Math.atan2(bl.v.x, bl.v.z), 0);
  bl.shadow.position.set(bl.p.x, .01, bl.p.z); const sc = Math.max(.5, 1.3 - bl.p.y * .25); bl.shadow.scale.set(sc, sc, sc);
  // broadcast camera on the near touchline: follows the ball along the pitch, eases ahead of play
  const port = c.camera.aspect < 1, lead = THREE.MathUtils.clamp(bl.p.x + bl.v.x * .25, -F.L + 8, F.L - 8);
  c.camX += (lead - c.camX) * Math.min(1, dt * 2.4);
  c.camera.position.set(c.camX, port ? 21 : 12, port ? 26 : 18.5); c.camera.lookAt(c.camX, 0, bl.p.z * .3 + (port ? 0 : 1.2));
  c.cam.apply(c.camera, dt);
  if (c.phase !== 'loading') { c.powers.draw(); c.chaos.draw(c.paused ? 0 : dt, c.camera); }
  venueTick(dt);
  c.hud.update(dt); c.cam.render(c.renderer, c.scene, c.camera);
  c.hud.tags(c.pl.map(a => { const [x, y] = c.cam.place(a, _w.set(a.p.x, a.H + .45, a.p.z), c.camera, c.root.clientWidth, c.root.clientHeight); return { x, y, me: a === c.user, team: a.team, num: a.num, name: a.name }; }));
}
function togglePause() { if (!ctx) return; ctx.paused = !ctx.paused; ctx.hud.pause(ctx.paused, { resume: togglePause, restart: () => { togglePause(); newMatch(); }, exit: () => ctx.opts.onExit && ctx.opts.onExit() }); }

// ------------------------------------------------------------------ HUD (the basketball / tennis HUD styles)
function makeHud(root, pl) {
  const R0 = el('div', 'cwb-hud cws-hud', root), board = el('div', 'cwb-board', R0);
  const sides = [0, 1].map(i => { const s = el('div', 'cwb-team s' + i, board); const n = el('b', 'nm', s); const sc = el('strong', 'sc', s, '0'); el('i', 'poss', s); return { n, sc, box: s }; });
  const mid = el('div', 'cwb-mid', board); const midT = el('span', '', mid);
  const banner = el('div', 'cwb-banner', R0), bT = el('b', '', banner), bS = el('small', '', banner);
  const toast = el('div', 'cwb-toast', R0), flash = el('div', 'cwb-flash', R0), help = el('div', 'cwb-help', R0);
  const pw = el('div', 'cws-power', R0), pwF = el('i', '', pw);
  const tagBox = el('div', 'cws-tags', R0), tagEls = pl.map(a => { const t = el('div', 'cws-tag t' + a.team, tagBox); el('b', '', t, String(a.num)); return t; });
  const pauseEl = el('div', 'cwb-pause hidden', R0), resEl = el('div', 'cwb-results hidden', R0);
  let bT0 = 0, tT = 0, fT = 0;
  const howTo = (host, cb) => {
    host.innerHTML = ''; const p = el('div', 'panel cwb-howto', host); el('h2', '', p, fmt('howToPlay'));
    [['htpRules', S.rules || S.proto], ['htpKeyboard', S.controls + (S.camHelp ? ' · ' + S.camHelp : '')], ['htpPad', S.padControls], ['htpTouch', S.touchControls]].forEach(([h, txt]) => {
      if (!txt) return; el('h3', '', p, fmt(h)); const ul = el('ul', '', p); String(txt).split(' · ').forEach(line => el('li', '', ul, line));
    });
    const b = el('button', '', p, fmt('back')); b.type = 'button'; b.onclick = () => H.pause(true, cb); b.focus();
  };
  const H = {
    root: R0,
    setScore() { if (!ctx) return; sides.forEach((x, i) => { x.n.textContent = fmt(i ? 'blue' : 'red') + ' · P' + (i + 1); x.sc.textContent = ctx.score[i]; }); },
    banner(t, s, sub = '') { bT.textContent = t; bS.textContent = sub; banner.classList.add('on'); bT0 = s; },
    toast(t, s) { toast.textContent = t; toast.classList.add('on'); tT = s; },
    flash(t, side) { flash.textContent = t; flash.className = 'cwb-flash on s' + side; fT = 1.4; },
    power(k) { pw.classList.toggle('on', k >= 0); pwF.style.width = Math.max(0, k) * 100 + '%'; },
    tags(list) { list.forEach((p, i) => { const t = tagEls[i]; t.style.left = p.x + 'px'; t.style.top = p.y + 'px'; t.classList.toggle('me', p.me); }); },
    update(dt) {
      if ((bT0 -= dt) <= 0) banner.classList.remove('on'); if ((tT -= dt) <= 0) toast.classList.remove('on'); if ((fT -= dt) <= 0) flash.classList.remove('on');
      if (!ctx) return; const s = Math.floor(ctx.clock), m = Math.floor(s / 60);
      midT.textContent = `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      const o = ctx.ball.owner; sides.forEach((x, i) => x.box.querySelector('.poss').classList.toggle('on', !!o && o.team === i && ctx.phase === 'live'));
    },
    pause(on, cb) { pauseEl.classList.toggle('hidden', !on); if (!on) return; pauseEl.innerHTML = ''; const p = el('div', 'panel', pauseEl); el('h2', '', p, fmt('paused')); [['resume', cb.resume], ['howToPlay', () => howTo(pauseEl, cb)], ['camera', null], ['restart', cb.restart], ['exit', cb.exit]].forEach(([k, f]) => { const b = el('button', '', p, fmt(k)); b.type = 'button'; if (f) b.onclick = f; else ctx.cam.menuButton(b); }); p.querySelector('button').focus(); },
    results(w, cb) {
      resEl.classList.remove('hidden'); resEl.innerHTML = ''; const p = el('div', 'panel', resEl); el('div', 'kicker', p, fmt('title'));
      el('h1', '', p, w < 0 ? fmt('draw') : fmt('wins', { name: fmt(w ? 'blue' : 'red') })); el('p', '', p, `${fmt('red')} ${fmt('score', { a: ctx.score[0], b: ctx.score[1] })} ${fmt('blue')}`);
      const row = el('div', 'acts', p), armed = performance.now() + 700;
      [['rematch', cb.rematch], ['exit', cb.exit]].forEach(([k, f], i) => { const b = el('button', i ? '' : 'sel', row, fmt(k)); b.type = 'button'; b.onclick = () => { if (performance.now() > armed) f(); }; });
      row.firstChild.focus(); resEl.onkeydown = e => { const bs = [...row.children], i = bs.indexOf(document.activeElement); if (/arrow/i.test(e.key)) { e.preventDefault(); bs[(i + 1) % 2].focus(); bs.forEach(x => x.classList.toggle('sel', x === document.activeElement)); } };
    },
    hideResults() { resEl.classList.add('hidden'); }
  };
  help.textContent = fmt('controls');
  return H;
}
