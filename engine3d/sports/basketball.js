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
import { buildFighterModel, lookFor } from '../characters3d.js';
import { meshIndexReady, glbEntry, loadGLB, glbNow, attachGLB, updateGLB } from '../mesh3d.js';
import { POSES, applyPose, lerpPose } from '../poses.js';

// ------------------------------------------------------------------ court (meters; baseline at z = 0, court runs to +z)
const COURT = { halfW: 7.5, depth: 14, rimY: 3.05, rimZ: 1.575, rimR: .225, boardZ: 1.2, boardHalfW: .9, boardY0: 2.9, boardY1: 3.95, arcR: 6.0, laneHalfW: 2.45, ftZ: 5.8 };
const BALL_R = .12, G = 9.8, WIN = 7, FPS = 60, DT = 1 / FPS;
const STR_EN = {
  title: 'CALAMITY BASKETBALL', firstTo: 'FIRST TO {n}', rules: 'Inside the arc 1 · outside 2 · after a steal or defensive rebound, take it back past the arc',
  controls: 'WASD move · Shift drive · J hold & release to shoot (contest on D) · K crossover (steal on D) · Esc pause',
  check: 'CHECK BALL', make: 'BUCKET!', makeTwo: 'FROM DEEP!', miss: 'MISS', steal: 'STEAL!', block: 'BLOCKED!', out: 'OUT OF BOUNDS', takeBack: 'TAKE IT BACK',
  perfect: 'PERFECT RELEASE', good: 'GOOD RELEASE', early: 'EARLY', late: 'LATE', contested: 'CONTESTED', open: 'OPEN', rebound: 'REBOUND',
  youBall: 'YOUR BALL', cpuBall: "CPU'S BALL", wins: '{name} WINS', score: '{a} – {b}', rematch: 'Rematch', exit: 'Sports Menu', paused: 'PAUSED', resume: 'Resume', restart: 'Restart',
  loading: 'LOADING {name}', cleared: 'CLEARED', you: 'YOU', cpu: 'CPU'
};
let S = STR_EN;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');

// ------------------------------------------------------------------ module state
let ctx = null;

export function start(root, opts = {}) {
  stop();
  S = Object.assign({}, STR_EN, opts.strings || {});
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  root.innerHTML = ''; root.classList.add('cwb-root'); root.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0a12'); scene.fog = new THREE.Fog('#0b0a12', 22, 40);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, .1, 80);
  buildArena(scene);
  const hud = makeHud(root);
  const ball = makeBall(scene);
  const ids = [opts.p1 || 'rai', opts.p2 || 'goro'];
  const players = ids.map((id, i) => makePlayer(scene, id, i));
  ctx = { root, renderer, scene, camera, hud, ball, players, opts, t: 0, acc: 0, last: performance.now(), keys: new Set(), pressed: new Set(), released: new Set(),
    score: [0, 0], poss: 0, phase: 'loading', phaseT: 0, msgQueue: [], raf: 0, needClear: false, lastTouch: 0, paused: false, over: false, camX: 0 };
  ctx.onKeyDown = e => {
    const k = e.key.toLowerCase();
    // menus (pause / results) take Enter, Space and arrows themselves
    if ((ctx.paused || ctx.over) && ['enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'tab'].includes(k)) {
      if ((k === 'enter' || k === ' ') && !e.repeat && document.activeElement && document.activeElement.closest('.cwb-pause, .cwb-results')) { e.preventDefault(); document.activeElement.click(); }
      return;
    }
    if (e.repeat && k !== 'shift') return;
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'j', 'k', 'shift', 'escape', 'enter'].includes(k)) e.preventDefault();
    if (k === 'escape') { if (!ctx.over) togglePause(); return; }
    if (!ctx.keys.has(k)) ctx.pressed.add(k); ctx.keys.add(k);
  };
  ctx.onKeyUp = e => { const k = e.key.toLowerCase(); ctx.keys.delete(k); ctx.released.add(k); };
  ctx.onResize = () => resize();
  addEventListener('keydown', ctx.onKeyDown, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  resize();
  // load both rigs (labelled loading state, never a silent stand-in)
  hud.banner(fmt('loading', { name: players.map(p => p.name).join(' · ') }), 0);
  meshIndexReady.then(() => Promise.all(players.map(loadRig))).then(() => { if (!ctx) return; newGame(); });
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}

export function stop() {
  if (!ctx) return;
  cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKeyDown, true); removeEventListener('keyup', ctx.onKeyUp, true); removeEventListener('resize', ctx.onResize);
  ctx.renderer.dispose(); ctx.renderer.domElement.remove(); ctx.hud.root.remove(); ctx.root.classList.remove('cwb-root');
  ctx = null;
}
export function setStrings(o) { S = Object.assign({}, STR_EN, o || {}); if (ctx) ctx.hud.refresh(); }
export const debug = () => ctx;
// capture hook (tools/qa): stop real-time stepping and advance exactly n sim frames, then draw one frame, so a recorded
// clip plays at true game speed even on a slow machine. keys: the held keys for those frames.
export function debugAdvance(n, keys = []) {
  if (!ctx) return null; ctx.manual = true;
  const held = new Set(keys.map(k => k.toLowerCase()));
  for (const k of held) if (!ctx.keys.has(k)) ctx.pressed.add(k);
  for (const k of ctx.keys) if (!held.has(k)) ctx.released.add(k);
  ctx.keys = held;
  for (let i = 0; i < n; i++) { if (ctx.phase !== 'loading' && ctx.phase !== 'pre') step(); ctx.pressed.clear(); ctx.released.clear(); }
  ctx.players.forEach(animate);
  const b = ctx.ball; b.mesh.position.copy(b.p); b.shadow.position.set(b.p.x, .006, b.p.z);
  updateCamera(); ctx.hud.update(n * DT); render();
  return { phase: ctx.phase, score: ctx.score.slice(), poss: ctx.poss, ball: b.state };
}

function resize() {
  const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight;
  ctx.renderer.setSize(w, h, false); ctx.renderer.domElement.style.width = '100%'; ctx.renderer.domElement.style.height = '100%';
  ctx.camera.aspect = w / h; ctx.camera.fov = w / h < 1 ? 58 : 42; ctx.camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ arena
function courtTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  // maple boards
  for (let i = 0; i < 64; i++) { const v = 150 + ((i * 37) % 23); g.fillStyle = `rgb(${v + 40},${v - 10},${v - 70})`; g.fillRect(i * 16, 0, 16, 1024); }
  g.globalAlpha = .08; for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(Math.random() * 1024, Math.random() * 1024, 16, 2 + Math.random() * 60); } g.globalAlpha = 1;
  // painted lane (Calamity red) and lines; texture spans x -7.5..7.5, z 0..15
  const X = x => (x + 7.5) / 15 * 1024, Z = z => z / 15 * 1024;
  g.fillStyle = 'rgba(150,20,30,.78)'; g.fillRect(X(-COURT.laneHalfW), Z(0), X(COURT.laneHalfW) - X(-COURT.laneHalfW), Z(COURT.ftZ));
  g.strokeStyle = '#f4efe6'; g.lineWidth = 6;
  g.strokeRect(X(-COURT.laneHalfW), Z(0), X(COURT.laneHalfW) - X(-COURT.laneHalfW), Z(COURT.ftZ));
  g.beginPath(); g.arc(X(0), Z(COURT.ftZ), X(1.8) - X(0), 0, Math.PI); g.stroke();
  // the arc (straight corners, like a real three-point line)
  const cz = COURT.rimZ, r = COURT.arcR, sx = 6.6, cornerZ = cz + Math.sqrt(Math.max(0, r * r - sx * sx));
  g.beginPath(); g.moveTo(X(-sx), Z(0)); g.lineTo(X(-sx), Z(cornerZ));
  const a0 = Math.atan2(cornerZ - cz, -sx), a1 = Math.atan2(cornerZ - cz, sx);
  g.arc(X(0), Z(cz), X(r) - X(0), a0, a1, true); g.lineTo(X(sx), Z(0)); g.stroke();
  g.strokeRect(X(-7.5) + 3, Z(0) + 3, 1018, Z(14) - 3);
  g.beginPath(); g.arc(X(0), Z(14), X(1.8) - X(0), Math.PI, 0); g.stroke();
  // centre crest
  g.globalAlpha = .25; g.fillStyle = '#1a1a2a'; g.beginPath(); g.arc(X(0), Z(14), X(1.75) - X(0), Math.PI, 0); g.fill(); g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buildArena(scene) {
  scene.add(new THREE.HemisphereLight('#ffe9d0', '#201828', .9));
  const key = new THREE.DirectionalLight('#fff2e0', 2.2); key.position.set(4, 12, 10); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); scene.add(key);
  const red = new THREE.PointLight('#ff3a2a', 18, 18); red.position.set(-9, 4, 6); scene.add(red);
  const blue = new THREE.PointLight('#3a78ff', 18, 18); blue.position.set(9, 4, 6); scene.add(blue);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: .42, metalness: .05 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 7.5); floor.receiveShadow = true; scene.add(floor);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#17121c', roughness: .9 }));
  apron.rotation.x = -Math.PI / 2; apron.position.set(0, -.01, 8); apron.receiveShadow = true; scene.add(apron);
  // back wall with red / blue banners
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshStandardMaterial({ color: '#1c1624', roughness: .95 })); wall.position.set(0, 7, -3); scene.add(wall);
  [[-6, '#7a0f18'], [6, '#0f2c7a']].forEach(([x, c]) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35 })); b.position.set(x, 6.5, -2.95); scene.add(b); });
  // hoop: pole, arm, glass, rim, net
  const steel = new THREE.MeshStandardMaterial({ color: '#2a2a32', metalness: .6, roughness: .4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, 4.2, 16), steel); pole.position.set(0, 2.1, -1.1); pole.castShadow = true; scene.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.18, .18, 2.3), steel); arm.position.set(0, 3.7, .05); scene.add(arm);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(COURT.boardHalfW * 2, COURT.boardY1 - COURT.boardY0),
    new THREE.MeshBasicMaterial({ color: '#bcd6f0', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(0, (COURT.boardY0 + COURT.boardY1) / 2, COURT.boardZ); scene.add(glass);
  const frame = new THREE.Mesh(new THREE.EdgesGeometry(new THREE.BoxGeometry(COURT.boardHalfW * 2, COURT.boardY1 - COURT.boardY0, .04)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
  frame.position.copy(glass.position); scene.add(frame);
  const box = new THREE.Mesh(new THREE.EdgesGeometry(new THREE.PlaneGeometry(.59, .45)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
  box.position.set(0, COURT.rimY + .2, COURT.boardZ + .025); scene.add(box);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(COURT.rimR, .012, 8, 40), new THREE.MeshStandardMaterial({ color: '#ff5a1a', metalness: .4, roughness: .35, emissive: '#5a1400' }));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, COURT.rimY, COURT.rimZ); rim.castShadow = true; scene.add(rim);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(COURT.rimR, COURT.rimR * .62, .42, 16, 4, true),
    new THREE.MeshBasicMaterial({ color: '#f4f4f4', wireframe: true, transparent: true, opacity: .75 }));
  net.position.set(0, COURT.rimY - .21, COURT.rimZ); scene.add(net);
  scene.userData.net = net;
  // atmosphere: stands with a dim crowd on three sides, light shafts from the rig, and a Calamity crest on the wall,
  // all kept dark and soft so the court, the players and the ball stay the brightest things on screen
  const crowdTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#0d0a12'; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 420; i++) { const x = Math.random() * 512, y = 20 + Math.random() * 100, r = 3 + Math.random() * 3;
      g.fillStyle = ['#2a1c2c', '#1e1a2e', '#33202a', '#22262e'][i % 4]; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.fillRect(x - r, y + r * .6, r * 2, r * 2.4); }
    for (let i = 0; i < 26; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,240,200,.85)' : 'rgba(170,210,255,.8)'; g.fillRect(Math.random() * 512, 24 + Math.random() * 90, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; })();
  const standMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 1, emissive: '#ffffff', emissiveMap: crowdTex, emissiveIntensity: .12 });
  [[-10.5, 7, Math.PI / 2], [10.5, 7, -Math.PI / 2], [0, 18.5, Math.PI]].forEach(([x, z, ry]) => {
    for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(22, .9, 1.2), standMat); st.position.set(x + (ry === Math.PI ? 0 : Math.sign(x) * k * 1.1), .45 + k * .9, z + (ry === Math.PI ? k * 1.1 : 0)); st.rotation.y = ry; scene.add(st); }
  });
  const shaftMat = new THREE.MeshBasicMaterial({ color: '#ffe6c0', transparent: true, opacity: .045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  [[-4, 4], [4, 4], [-4, 11], [4, 11]].forEach(([x, z]) => { const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 14, 24, 1, true), shaftMat); cone.position.set(x, 7, z); scene.add(cone); });
  const crest = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.25, 6), new THREE.MeshBasicMaterial({ color: '#c9a24a', transparent: true, opacity: .55 }));
  crest.position.set(0, 9.5, -2.9); scene.add(crest);
  const crest2 = new THREE.Mesh(new THREE.RingGeometry(.6, .7, 3), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: .5 })); crest2.position.set(0, 9.5, -2.88); scene.add(crest2);
}
function makeBall(scene) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d4621c'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#2a1206'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(192, 0); g.lineTo(192, 128); g.stroke();
  g.beginPath(); g.ellipse(128, 64, 40, 64, 0, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
  m.castShadow = true; scene.add(m);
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
  return { id, side, model, H, L, name: id.replace(/_.*/, '').toUpperCase(), ring,
    speed: 3.6 * (1 - k * .16), drive: 5.7 * (1 - k * .14), accel: 22 * (1 - k * .2), reach: H * 1.28 + .2 * (1 + k), jumpV: 3.9 - k * .45,
    p: new THREE.Vector3(side ? .6 : -.6, 0, 8), v: new THREE.Vector3(), yaw: Math.PI, y: 0, vy: 0, state: 'idle', t: 0, dribT: Math.random(),
    shot: null, stealCD: 0, crossT: 0, contestT: 0, ai: { t: 0, target: new THREE.Vector3(), plan: null, react: 0 }, pose: lerpPose(POSES.stance, POSES.stance, 0), ready: false };
}
function loadRig(pl) {
  const e = glbEntry(pl.id);
  if (!e) { pl.ready = true; pl.noRig = true; pl.model.visible = true; return Promise.resolve(); }   // labelled below
  return loadGLB(pl.id, e, 10).then(g => { attachGLB(pl.model, g, e, pl.H); hideWeapons(pl); pl.ready = true; pl.model.visible = true; })
    .catch(err => { console.error('[CWB] rig failed', pl.id, err); pl.ready = true; pl.noRig = true; pl.model.visible = true; });
}
function hideWeapons(pl) {
  const rig = pl.model.userData.rig; (rig.weapons || []).forEach(w => { w.visible = false; w.traverse(o => o.visible = false); });
  pl.model.traverse(o => { if (/weapon|blade|club|sword|staff|scythe|gun/i.test(o.name || '')) o.visible = false; });
}
function handWorld(pl, side = 'R', out = new THREE.Vector3()) {
  const G2 = pl.model.userData.glb; const b = G2 && G2.B && G2.B['hand' + side];
  (b || pl.model.userData.rig.all['hand' + side]).getWorldPosition(out); return out;
}

// ------------------------------------------------------------------ game flow
function newGame() {
  ctx.score = [0, 0]; ctx.over = false; ctx.hud.hideResults(); ctx.hud.setScore(ctx.score, ctx.players);
  ctx.hud.banner(fmt('title'), 1.6, fmt('firstTo', { n: WIN }));
  setTimeout(() => ctx && ctx.hud.toast(fmt('rules'), 3.5), 900);
  checkBall(Math.random() < .5 ? 0 : 1, true);
}
function checkBall(side, first) {
  const [o, d] = side === 0 ? ctx.players : [ctx.players[1], ctx.players[0]];
  o.p.set(-.5, 0, 9.4); o.v.set(0, 0, 0); o.y = 0; o.vy = 0; o.state = 'idle'; o.shot = null;
  d.p.set(.45, 0, 7.5); d.v.set(0, 0, 0); d.y = 0; d.vy = 0; d.state = 'idle'; d.shot = null;
  ctx.poss = side; ctx.needClear = false; ctx.lastTouch = side;
  const b = ctx.ball; b.state = 'held'; b.holder = side; b.flight = null;
  ctx.phase = 'check'; ctx.phaseT = first ? -1.2 : 0;
  ctx.hud.banner(fmt('check'), 1.1, side === 0 ? fmt('youBall') : fmt('cpuBall'));
}
function gainPossession(side, why) {
  const changed = side !== ctx.poss; ctx.poss = side; ctx.lastTouch = side;
  const b = ctx.ball; b.state = 'held'; b.holder = side; b.flight = null; b.v.set(0, 0, 0);
  // a defensive rebound or steal has to be taken back past the arc before it can be shot
  if (changed && (why === 'steal' || why === 'rebound')) { ctx.needClear = true; ctx.hud.toast(fmt('takeBack'), 1.6); }
  if (why === 'rebound') ctx.hud.flash(fmt('rebound'), side);
}
function scored(side, pts) {
  ctx.score[side] += pts;
  ctx.hud.flash(pts === 2 ? fmt('makeTwo') : fmt('make'), side, pts);
  ctx.hud.setScore(ctx.score, ctx.players);
  if (ctx.score[side] >= WIN) { ctx.phase = 'over'; ctx.phaseT = 0; ctx.winner = side; return; }
  ctx.phase = 'dead'; ctx.phaseT = 0; ctx.nextCheck = 1 - side;
}

// ------------------------------------------------------------------ input
function readInput(pl) {
  const K = ctx.keys, P = ctx.pressed, R = ctx.released;
  let x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
  let z = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
  let shoot = K.has('j') || K.has(' '), shootDown = P.has('j') || P.has(' '), shootUp = R.has('j') || R.has(' ');
  let act = P.has('k'), drive = K.has('shift');
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (pad) {
    const ax = pad.axes[0] || 0, az = pad.axes[1] || 0; if (Math.hypot(ax, az) > .25) { x = ax; z = az; }
    const b = i => !!(pad.buttons[i] && pad.buttons[i].pressed);
    const was = ctx.padPrev || {}; const now = { a: b(0) || b(7), x: b(2), rb: b(5) || b(6), start: b(9) };
    if (now.a) shoot = true; if (now.a && !was.a) shootDown = true; if (!now.a && was.a) shootUp = true;
    if (now.x && !was.x) act = true; if (now.rb) drive = true; if (now.start && !was.start) togglePause();
    ctx.padPrev = now;
  }
  const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
  return { x, z, shoot, shootDown, shootUp, act, drive };
}

// ------------------------------------------------------------------ simulation
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), HOOP = new THREE.Vector3(0, COURT.rimY, COURT.rimZ);
function distToHoop(p) { return Math.hypot(p.x - HOOP.x, p.z - HOOP.z); }
function outOfBounds(p, pad = 0) { return Math.abs(p.x) > COURT.halfW + pad || p.z < -pad || p.z > COURT.depth + pad; }

function step() {
  const [me, cpu] = ctx.players, b = ctx.ball;
  ctx.t += DT; ctx.phaseT += DT;
  const inp = readInput(me), aiInp = cpuThink(cpu, me);
  if (ctx.phase === 'check') {
    // a short check: both stand at the top, then live
    me.v.set(0, 0, 0); cpu.v.set(0, 0, 0);
    if (ctx.phaseT > .9) ctx.phase = 'live';
  } else if (ctx.phase === 'live') {
    movePlayer(me, inp); movePlayer(cpu, aiInp);
    actions(me, inp, cpu); actions(cpu, aiInp, me);
  } else if (ctx.phase === 'dead') {
    movePlayer(me, { x: 0, z: 0 }); movePlayer(cpu, { x: 0, z: 0 });
    if (ctx.phaseT > 1.4) checkBall(ctx.nextCheck);
  } else if (ctx.phase === 'over') {
    movePlayer(me, { x: 0, z: 0 }); movePlayer(cpu, { x: 0, z: 0 });
    if (ctx.phaseT > 1.6 && !ctx.over) { ctx.over = true; ctx.hud.results(ctx.winner, ctx.score, ctx.players, { rematch: () => newGame(), exit: () => ctx.opts.onExit && ctx.opts.onExit() }); }
  }
  ballStep(b);
  // clear the arc after a change of possession
  if (ctx.needClear && b.state === 'held' && distToHoop(ctx.players[b.holder].p) > COURT.arcR + .25) { ctx.needClear = false; ctx.hud.toast(fmt('cleared'), .8); }
  ctx.pressed.clear(); ctx.released.clear();
}

function movePlayer(pl, inp) {
  const busy = pl.state === 'shoot' || pl.state === 'layup';
  // camera looks toward the hoop (-z); W = toward the hoop, A/D = across
  const tgt = tmp.set(inp.x, 0, inp.z);
  const top = inp.drive && ctx.ball.holder === pl.side && ctx.ball.state === 'held' ? pl.drive : inp.drive ? pl.speed * 1.18 : pl.speed;
  tgt.multiplyScalar(busy ? 0 : top);
  if (pl.crossT > 0) { pl.crossT -= DT; tgt.add(tmp2.copy(pl.crossDir).multiplyScalar(4.2)); }
  // acceleration toward the stick (plants feet on stops and cuts instead of sliding at full speed)
  const dv = tmp2.copy(tgt).sub(pl.v), max = pl.accel * DT * (pl.y > 0 ? .25 : 1);
  if (dv.length() > max) dv.setLength(max);
  pl.v.add(dv); pl.p.addScaledVector(pl.v, DT);
  pl.p.x = THREE.MathUtils.clamp(pl.p.x, -COURT.halfW - 1, COURT.halfW + 1); pl.p.z = THREE.MathUtils.clamp(pl.p.z, -.6, COURT.depth + 1);
  // keep the two bodies apart (big bodies push more)
  const o = ctx.players[1 - pl.side], d = Math.hypot(pl.p.x - o.p.x, pl.p.z - o.p.z), minD = .42 + (pl.H + o.H) * .1;
  if (d < minD && d > 1e-4) { const push = (minD - d) * (o.H / (pl.H + o.H)); pl.p.x += (pl.p.x - o.p.x) / d * push; pl.p.z += (pl.p.z - o.p.z) / d * push; }
  // jump
  if (pl.y > 0 || pl.vy > 0) { pl.vy -= G * DT; pl.y += pl.vy * DT; if (pl.y <= 0) { pl.y = 0; pl.vy = 0; if (pl.state === 'contest') pl.state = 'idle'; } }
  // facing: handler faces travel (or the hoop when slow); defender faces the handler
  const hasBall = ctx.ball.state === 'held' && ctx.ball.holder === pl.side;
  let face;
  if (pl.state === 'shoot' || pl.state === 'layup') face = Math.atan2(HOOP.x - pl.p.x, HOOP.z - pl.p.z);
  else if (!hasBall && ctx.ball.state === 'held') face = Math.atan2(o.p.x - pl.p.x, o.p.z - pl.p.z);
  else if (pl.v.lengthSq() > .4) face = Math.atan2(pl.v.x, pl.v.z);
  else face = Math.atan2(HOOP.x - pl.p.x, HOOP.z - pl.p.z);
  let dy = face - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); pl.yaw += dy * Math.min(1, DT * 12);
  pl.t += DT;
  // out of bounds with the ball
  if (hasBall && outOfBounds(pl.p, .05) && ctx.phase === 'live') { ctx.hud.flash(fmt('out'), 1 - pl.side); ctx.phase = 'dead'; ctx.phaseT = .4; ctx.nextCheck = 1 - pl.side; }
}

function actions(pl, inp, opp) {
  const b = ctx.ball, hasBall = b.state === 'held' && b.holder === pl.side;
  pl.stealCD = Math.max(0, pl.stealCD - DT);
  if (hasBall) {
    // shoot: press to gather, hold through the rise, release at the top of the meter
    if (inp.shootDown && pl.state !== 'shoot' && pl.state !== 'layup' && pl.y === 0) {
      if (ctx.needClear) { if (pl.side === 0) ctx.hud.toast(fmt('takeBack'), 1.2); }
      else beginShot(pl, opp);
    }
    if (pl.shot) {
      pl.shot.t += DT; const m = pl.shot.t / pl.shot.fill;
      if (pl.side === 0) ctx.hud.meter(m, pl.shot.win);
      if (pl.shot.t >= pl.shot.gather && !pl.shot.jumped) { pl.shot.jumped = true; pl.vy = pl.shot.layup ? pl.jumpV * 1.05 : pl.jumpV * .82; pl.y = .001; if (pl.shot.layup) pl.v.multiplyScalar(.6); }
      if ((inp.shootUp && pl.shot.jumped) || m >= 1.12) release(pl, opp, Math.min(m, 1.12));
    }
    // crossover: a quick side burst with the ball switching hands (beats a reaching defender)
    if (inp.act && pl.crossT <= 0 && !pl.shot) { const s = Math.sign(pl.p.x - opp.p.x) || 1; pl.crossDir = new THREE.Vector3(-s, 0, 0); pl.crossT = .22; pl.dribHand = pl.dribHand === 'L' ? 'R' : 'L'; }
  }
  if (!hasBall) {
    // defense: J = contest (jump with a hand up), K = poke at the ball
    if (inp.shootDown && pl.y === 0) { pl.vy = pl.jumpV * .95; pl.y = .001; pl.state = 'contest'; pl.contestT = 0; }
    if (pl.state === 'contest') pl.contestT += DT;
    if (inp.act && pl.stealCD <= 0 && b.state === 'held' && b.holder !== pl.side) trySteal(pl, opp);
    // loose ball: whoever gets a hand to it
    if (b.state === 'loose' || b.state === 'flight') {
      const hp = tmp.set(pl.p.x, pl.y + pl.reach * .82, pl.p.z), d = hp.distanceTo(b.p), dGround = Math.hypot(b.p.x - pl.p.x, b.p.z - pl.p.z);
      const canTouch = b.state === 'loose' ? (dGround < .55 && b.p.y < pl.y + pl.reach) : false;
      if (canTouch && !(b.flight && b.flight.shooter === pl.side && ctx.t - b.flight.t0 < .3)) { gainPossession(pl.side, pl.side === ctx.poss ? 'offrebound' : ctx.poked === pl.side ? 'steal' : 'rebound'); ctx.poked = -1; }
      // block: a contesting hand meets the ball early in its flight, before it starts down
      if (b.state === 'flight' && b.flight.shooter !== pl.side && pl.state === 'contest' && b.v.y > 0 && d < .45 && ctx.t - b.flight.t0 < .4) {
        b.state = 'loose'; b.v.set((b.p.x - pl.p.x) * 3, 1.2, Math.abs(b.v.z) * .4 + 2.2); ctx.lastTouch = pl.side; ctx.hud.flash(fmt('block'), pl.side);
      }
    }
  }
}
function trySteal(pl, h) {
  pl.stealCD = .9; pl.reachT = .3;
  const d = Math.hypot(pl.p.x - h.p.x, pl.p.z - h.p.z);
  if (d > 1.25 || h.shot) return;
  // easier on the side the ball is dribbled on, much harder against a crossover
  const handSide = (h.dribHand || 'R') === 'R' ? 1 : -1, rel = Math.sign((pl.p.x - h.p.x) * Math.cos(h.yaw) - (pl.p.z - h.p.z) * Math.sin(h.yaw));
  let ch = .26 + (rel === handSide ? .14 : -.08) - (h.crossT > 0 ? .2 : 0) - h.v.length() * .015;
  if (Math.random() < ch) {
    const b = ctx.ball; b.state = 'loose'; handWorld(h, h.dribHand || 'R', b.p); b.p.y = Math.max(.4, b.p.y - .3);
    b.v.set((pl.p.x - h.p.x) * -1.5 + (Math.random() - .5) * 2, 1.4, (pl.p.z - h.p.z) * -1.5 + 1); ctx.lastTouch = pl.side; ctx.poked = pl.side; ctx.hud.flash(fmt('steal'), pl.side);
  } else pl.v.multiplyScalar(.3);   // a missed reach costs a step
}
function beginShot(pl, opp) {
  const d = distToHoop(pl.p), moving = pl.v.length() > 2.2, layup = d < 2.9 && moving;
  // the meter: fills over the gather and rise; the green window is forgiving on purpose (brief: start forgiving)
  pl.shot = { t: 0, layup, gather: layup ? .16 : .2, fill: layup ? .5 : .66, win: layup ? [.62, .95] : [.74, .92], jumped: false, two: d > COURT.arcR };
  // the CPU aims for the green window but isn't perfect (normal difficulty)
  if (pl.side === 1) pl.shot.relAt = (pl.shot.win[0] + pl.shot.win[1]) / 2 + (Math.random() - .5) * .28;
  pl.state = layup ? 'layup' : 'shoot';
}
function release(pl, opp, m) {
  const s = pl.shot; pl.shot = null; if (pl.side === 0) ctx.hud.meter(-1);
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
  b.state = 'flight'; b.flight = { shooter: pl.side, t0: ctx.t, two: s.two, scored: false, missFlagged: false }; b.rimHits = 0; ctx.lastTouch = pl.side;
  const fb = Math.abs(e) < .25 ? 'perfect' : Math.abs(e) < .55 ? 'good' : e < 0 ? 'early' : 'late';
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
    h.dribPhase = ph; return;
  }
  // flight / loose: ballistic with rim, glass, floor and net
  const prevY = b.p.y;
  b.v.y -= G * DT; b.p.addScaledVector(b.v, DT);
  // rim: closest point on the ring
  const rx = b.p.x - HOOP.x, rz = b.p.z - HOOP.z, rr = Math.hypot(rx, rz) || 1e-6;
  const cp = tmp.set(HOOP.x + rx / rr * COURT.rimR, COURT.rimY, HOOP.z + rz / rr * COURT.rimR);
  const n = tmp2.copy(b.p).sub(cp), nd = n.length();
  if (nd < BALL_R + .012) {
    n.divideScalar(nd || 1); b.p.copy(cp).addScaledVector(n, BALL_R + .013);
    const vn = b.v.dot(n); if (vn < 0) { b.v.addScaledVector(n, -(1 + .52) * vn); b.v.multiplyScalar(.86); }
    b.rimHits++;
  }
  // glass
  if (b.p.z - BALL_R < COURT.boardZ + .02 && b.p.z > COURT.boardZ - .3 && Math.abs(b.p.x) < COURT.boardHalfW && b.p.y > COURT.boardY0 && b.p.y < COURT.boardY1 && b.v.z < 0) {
    b.p.z = COURT.boardZ + .02 + BALL_R; b.v.z *= -.62; b.v.x *= .9; b.v.y *= .92;
  }
  // through the hoop: crossing the rim plane downward, inside the ring
  if (b.flight && !b.flight.scored && prevY > COURT.rimY && b.p.y <= COURT.rimY && b.v.y < 0 && Math.hypot(b.p.x - HOOP.x, b.p.z - HOOP.z) < COURT.rimR - BALL_R * .35) {
    b.flight.scored = true; const pts = b.flight.two ? 2 : 1; ctx.scene.userData.net.scale.set(1, 1.25, 1); setTimeout(() => ctx && ctx.scene.userData.net.scale.set(1, 1, 1), 250);
    scored(b.flight.shooter, pts);
  }
  // the net slows a ball dropping through
  if (b.p.y < COURT.rimY && b.p.y > COURT.rimY - .42 && Math.hypot(b.p.x - HOOP.x, b.p.z - HOOP.z) < COURT.rimR) { b.v.x *= .9; b.v.z *= .9; }
  // floor
  if (b.p.y < BALL_R) { b.p.y = BALL_R; if (b.v.y < 0) b.v.y *= -.72; b.v.x *= .9; b.v.z *= .9; if (b.state === 'flight') { b.state = 'loose'; if (b.flight && !b.flight.scored && !b.flight.missFlagged) { b.flight.missFlagged = true; ctx.hud.flash(fmt('miss'), -1); } } }
  // a shot that comes off the rim and starts down without going in is a live rebound
  if (b.state === 'flight' && b.v.y < 0 && b.p.y < COURT.rimY - .3 && !b.flight.scored) { b.state = 'loose'; if (!b.flight.missFlagged) { b.flight.missFlagged = true; ctx.hud.flash(fmt('miss'), -1); } }
  // out of bounds (loose ball): the side that didn't touch it last
  if (b.state === 'loose' && ctx.phase === 'live' && outOfBounds(b.p, .1) && !(b.flight && b.flight.scored)) { ctx.hud.flash(fmt('out'), 1 - ctx.lastTouch); ctx.phase = 'dead'; ctx.phaseT = .4; ctx.nextCheck = 1 - ctx.lastTouch; }
  b.spin.set(b.v.z * 6, 0, -b.v.x * 6);
}

// ------------------------------------------------------------------ CPU
function cpuThink(c, opp) {
  const b = ctx.ball, out = { x: 0, z: 0, shoot: false, shootDown: false, shootUp: false, act: false, drive: false };
  if (ctx.phase !== 'live') return out;
  const A = c.ai; A.t -= DT;
  const go = (x, z, slack = .25) => { const dx = x - c.p.x, dz = z - c.p.z, d = Math.hypot(dx, dz); if (d > slack) { out.x = dx / d; out.z = dz / d; } return d; };
  if (b.state === 'held' && b.holder === c.side) {
    // offense: clear if needed, pick a spot, shoot when open, drive when the lane is there
    if (c.shot) { out.shoot = true; if (c.shot.t / c.shot.fill >= c.shot.relAt) out.shootUp = true; return out; }
    if (ctx.needClear) { go(c.p.x * .7, COURT.rimZ + COURT.arcR + 1.2); out.drive = true; return out; }
    if (A.t <= 0 || !A.plan) { A.t = .8 + Math.random() * .9; A.plan = Math.random() < .45 ? 'drive' : 'spot'; const a = (Math.random() - .5) * 2.2, r = Math.random() < .5 ? COURT.arcR + .5 : 3.8 + Math.random(); A.target.set(Math.sin(a) * r, 0, COURT.rimZ + Math.cos(a) * r); }
    const dHoop = distToHoop(c.p), dd = Math.hypot(opp.p.x - c.p.x, opp.p.z - c.p.z);
    const toHoopX = -c.p.x / (dHoop || 1), blocked = dd < 1.2;
    if (A.plan === 'drive') { go(HOOP.x + toHoopX * .3, COURT.rimZ + 1.1); out.drive = true; if (blocked && Math.random() < .03) out.act = true; if (dHoop < 2.6) startCpuShot(c, out); }
    else { const d = go(A.target.x, A.target.z); if (d < .5 && (dd > 1.8 || Math.random() < .015)) startCpuShot(c, out); }
    return out;
  }
  if (b.state === 'held') {
    // defense: between the handler and the hoop, closer when they're near; contest shots after a human reaction delay
    const h = opp, dh = distToHoop(h.p), gap = THREE.MathUtils.clamp(.9 + (dh - 3) * .12, .8, 1.6);
    const dir = tmp.set(HOOP.x - h.p.x, 0, HOOP.z - h.p.z).normalize();
    go(h.p.x + dir.x * gap, h.p.z + dir.z * gap, .15);
    if (h.shot) { A.react = (A.react || 0) + DT; if (A.react > .16 + Math.random() * .1 && c.y === 0 && c.state !== 'contest') out.shootDown = true; } else A.react = 0;
    if (!h.shot && Math.hypot(h.p.x - c.p.x, h.p.z - c.p.z) < 1.05 && Math.random() < .012) out.act = true;
    return out;
  }
  // loose ball / shot in the air: go get it (after the ball starts down)
  if (b.state === 'loose' || (b.state === 'flight' && b.v.y < 0)) { go(b.p.x + b.v.x * .25, b.p.z + b.v.z * .25, .1); out.drive = true; }
  else go(c.p.x * .8, COURT.rimZ + 2.2);
  return out;
}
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
const work = lerpPose(POSES.stance, POSES.stance, 0);

function animate(pl) {
  const b = ctx.ball, hasBall = b.state === 'held' && b.holder === pl.side, spd = Math.hypot(pl.v.x, pl.v.z);
  let base;
  if (pl.shot) base = pl.shot.t < pl.shot.gather ? GATHER : SHOOT;
  else if (pl.state === 'contest') base = CONTEST;
  else if (pl.reachT > 0) { pl.reachT -= DT; base = REACH; }
  else if (!hasBall && b.state === 'held') base = POSE.defend;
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
  const rig = pl.model.userData.rig; applyPose(rig, p, .35, pl.H / 1.78);
  pl.model.position.set(pl.p.x, pl.y, pl.p.z); pl.model.rotation.y = pl.yaw;
  pl.model.updateMatrixWorld(true); if (pl.model.userData.glb) updateGLB(pl.model);
  pl.ring.position.set(pl.p.x, .012, pl.p.z); pl.ring.visible = hasBall; pl.ring.material.opacity = .55 + .3 * Math.sin(ctx.t * 6);
}

// ------------------------------------------------------------------ camera: steady, angled from behind the top of the key
function updateCamera() {
  const b = ctx.ball; const tx = THREE.MathUtils.clamp(b.p.x * .35, -2.2, 2.2);
  ctx.camX += (tx - ctx.camX) * .06;
  // high enough that the defender never hides the ball handler, angled a little off-centre so bodies separate on screen
  const wide = ctx.camera.aspect < 1 ? 1.3 : 1;
  ctx.camera.position.set(4.2 + ctx.camX * .5, 7.0 * wide, 15.4 * wide);
  ctx.camera.lookAt(ctx.camX * .6 - .4, 1.5, 5.9);
}

// ------------------------------------------------------------------ loop
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.phase === 'loading') { if (ctx.players.every(p => p.ready)) ctx.phase = 'pre'; updateCamera(); ctx.hud.update(0); render(); return; }
  if (ctx.manual) return;
  if (!ctx.paused) { ctx.acc += dt; let n = 0; while (ctx.acc >= DT && n < 6) { ctx.acc -= DT; step(); n++; } }
  ctx.players.forEach(animate);
  const b = ctx.ball; b.mesh.position.copy(b.p); b.mesh.rotation.x += b.spin.x * dt; b.mesh.rotation.z += b.spin.z * dt;
  b.shadow.position.set(b.p.x, .006, b.p.z); const s = Math.max(.4, 1.4 - b.p.y * .25); b.shadow.scale.set(s, s, s);
  updateCamera(); ctx.hud.update(dt); render();
}
function render() {
  const c = ctx; c.renderer.render(c.scene, c.camera);
  // meter follows the shooter on screen
  const me = c.players[0]; const v = tmp.set(me.p.x, me.y + me.H + .45, me.p.z).project(c.camera);
  c.hud.placeMeter((v.x * .5 + .5) * c.root.clientWidth, (-v.y * .5 + .5) * c.root.clientHeight);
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
  const tags = [el('div', 'cwb-tag', R), el('div', 'cwb-tag', R)];
  const pauseEl = el('div', 'cwb-pause hidden', R); const resEl = el('div', 'cwb-results hidden', R);
  let bannerT = 0, toastT = 0, flashT = 0, relT = 0;
  const H = {
    root: R,
    refresh() { help.textContent = fmt('controls'); mid.firstChild.textContent = fmt('firstTo', { n: WIN }); if (ctx) H.setScore(ctx.score, ctx.players); },
    setScore(sc, pl) { sides.forEach((x, i) => { x.n.textContent = pl[i].name + (i === 0 ? ' · ' + fmt('you') : ' · ' + fmt('cpu')); x.sc.textContent = sc[i]; }); },
    banner(t, secs, sub = '') { bT.textContent = t; bS.textContent = sub; banner.classList.add('on'); bannerT = secs || 999; },
    toast(t, secs) { toast.textContent = t; toast.classList.add('on'); toastT = secs; },
    flash(t, side, pts) { flash.textContent = t + (pts ? `  +${pts}` : ''); flash.className = 'cwb-flash on s' + side; flashT = 1.1; },
    meter(m, win) { if (m < 0) { meter.classList.remove('on'); return; } meter.classList.add('on'); mFill.style.height = Math.min(100, m * 100 / 1.12) + '%'; if (win) { mWin.style.bottom = (win[0] * 100 / 1.12) + '%'; mWin.style.height = ((win[1] - win[0]) * 100 / 1.12) + '%'; } meter.classList.toggle('green', win && m >= win[0] && m <= win[1]); },
    placeMeter(x, y) { meter.style.left = x + 34 + 'px'; meter.style.top = y - 40 + 'px'; rel.style.left = x + 'px'; rel.style.top = y - 70 + 'px'; },
    release(t, kind, extra, side) { rel.innerHTML = ''; el('b', kind, rel, t); if (extra) el('small', '', rel, extra); rel.className = 'cwb-release on s' + side; relT = 1.2; },
    tagAt(i, x, y, t) { tags[i].textContent = t; tags[i].style.left = x + 'px'; tags[i].style.top = y + 'px'; tags[i].classList.add('on'); },
    update(dt) {
      if ((bannerT -= dt) <= 0) banner.classList.remove('on'); if ((toastT -= dt) <= 0) toast.classList.remove('on');
      if ((flashT -= dt) <= 0) flash.classList.remove('on'); if ((relT -= dt) <= 0) rel.classList.remove('on');
      if (ctx) sides.forEach((x, i) => x.poss.classList.toggle('on', ctx.poss === i && ctx.phase !== 'over'));
    },
    pause(on, cb) {
      pauseEl.classList.toggle('hidden', !on); if (!on) return; pauseEl.innerHTML = '';
      const p = el('div', 'panel', pauseEl); el('h2', '', p, fmt('paused'));
      [['resume', cb.resume], ['restart', cb.restart], ['exit', cb.exit]].forEach(([k, f]) => { const b = el('button', '', p, fmt(k)); b.type = 'button'; b.onclick = f; });
      p.querySelector('button').focus();
    },
    results(w, sc, pl, cb) {
      resEl.classList.remove('hidden'); resEl.innerHTML = '';
      const p = el('div', 'panel', resEl); el('div', 'kicker', p, fmt('title'));
      el('h1', '', p, fmt('wins', { name: pl[w].name })); el('p', '', p, `${pl[0].name} ${fmt('score', { a: sc[0], b: sc[1] })} ${pl[1].name}`);
      const row = el('div', 'acts', p); const armed = performance.now() + 700;
      [['rematch', cb.rematch], ['exit', cb.exit]].forEach(([k, f], i) => { const b = el('button', i ? '' : 'sel', row, fmt(k)); b.type = 'button'; b.onclick = () => { if (performance.now() > armed) f(); }; });
      row.firstChild.focus();
      resEl.onkeydown = e => { const bs = [...row.children], i = bs.indexOf(document.activeElement); if (/arrow(left|right|up|down)/i.test(e.key)) { e.preventDefault(); bs[(i + 1) % 2].focus(); bs.forEach(x => x.classList.toggle('sel', x === document.activeElement)); } };
    },
    hideResults() { resEl.classList.add('hidden'); }
  };
  H.refresh();
  return H;
}
