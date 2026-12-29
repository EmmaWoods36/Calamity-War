// Calamity Sports: Tennis (v1.09 prototype) - the Badge Trials match, Akila vs Goro by default.
//
// Brief (Shun / Amber): an authored story match, not a generic exhibition. Prototype one serve, a sustained rally with
// directional returns, a visible bounce / landing, point, score update and reset; responsive movement, a readable camera,
// and input + timing deciding the outcome. Keep Akila's approved look and the size contrast with Goro. Playable POV,
// exact scoring, dialogue and what counts as advancing still need Amber / Aaron, so the rules here are labelled as
// prototype rules and live in one place (RULES) to change later. Match logic is reusable for a future exhibition.
//
// Court: singles, real dimensions (m). Net at z = 0, the human's half is +z (near the camera), the CPU's half -z.
import { makeSportsCam } from './sportscam.js';
import { setFits, THREE, POSES, lerpPose, meshIndexReady, makeAthlete, loadAthlete, poseAthlete, makeRacket, followHand, readKeys, makeRenderer, el, huff, huffPose, placeWhoops, stepCourtLocs, frameTime } from './common.js';
import { makeVenueAudio, makeCrowd } from './crowd.js';
import { textTex, sign, pennant, bottle, towel, plant, flag, bench, bigBoard, drawBoard, exitSign } from './venue.js';
import { makeChaos } from './chaos.js';
import { powerFor } from './powers.js';
import { makeForms, makeCaller, superKeys } from './forms.js';
import { makeBallMesh } from './balls.js';
import { AnimGraph, preloadFor, LIB } from '../animlib.js';

const C = { halfW: 4.115, dblW: 5.485, base: 11.885, svc: 6.4, netY: .914, netPostY: 1.07 };
// v1.27.13 Aaron: real tennis scoring - 0, 15, 30, 40, game; 40-40 is deuce and you win by two (advantage). The match is
// first to RULES.games games (short on purpose for a mini game; a full set would be 6).
const RULES = { games: 3, faultsPerPoint: 2 };
const CALL = ['0', '15', '30', '40'];
const G = 9.8, DT = 1 / 60, BALL_R = .035, DRAW_R = .07;
const STR_EN = {
  title: 'BADGE TRIALS', sub: '{a} vs {b}', proto: 'First to 3 games · regular scoring (15 · 30 · 40 · deuce)',
  controls: 'WASD move · Shift sprint · J swing (time it as the ball reaches you) · aim with A / D while swinging · K lob · on serve: J to toss, J again to hit',
  serve: '{name} TO SERVE', fault: 'FAULT', double: 'DOUBLE FAULT', out: 'OUT', net: 'NET', ace: 'ACE!', winner: 'WINNER!', point: 'POINT {name}',
  early: 'EARLY', late: 'LATE', good: 'GOOD', perfect: 'PERFECT', whiff: 'MISSED',
  wins: '{name} WINS THE TRIAL', score: '{a} – {b}', rematch: 'Rematch', exit: 'Sports Menu', paused: 'PAUSED', resume: 'Resume', restart: 'Restart',
  loading: 'LOADING {name}', howToPlay: 'How to Play', htpRules: 'Rules', htpKeyboard: 'Keyboard', htpPad: 'Controller', htpTouch: 'Touch', back: '← Back', you: 'YOU', cpu: 'CPU', matchPoint: 'MATCH POINT', gamePoint: 'GAME POINT', deuce: 'DEUCE', adv: 'ADVANTAGE {name}', game: 'GAME {name}', games: 'GAMES', firstToGames: 'FIRST TO {n} GAMES'
};
let S = STR_EN;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
let ctx = null;

import { setOutfit, closeGL } from '../mesh3d.js';
export function start(root, opts = {}) {
  stop();
  setOutfit('sports'); setFits(opts.fits);   // v1.28 fix: after stop() - stop() puts the fighting outfits back, so this used to be undone at once
  S = Object.assign({}, STR_EN, opts.strings || {});
  root.classList.add('cwb-root');
  const renderer = makeRenderer(root);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1118'); scene.fog = new THREE.Fog('#0d1118', 30, 60);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, .1, 120);
  buildCourt(scene);
  const ids = [opts.p1 || 'akila', opts.p2 || 'goro'];
  const pl = ids.map((id, i) => { const a = makeAthlete(scene, id, i); a.teamColor = i ? 'red' : 'blue'; a.racket = makeRacket(scene, i ? '#c94a2a' : '#2a7ac9'); return a; });   // kit colour matches the racket
  pl.forEach(a => { const k = THREE.MathUtils.clamp((a.H - 1.6) / .9, -.4, 1); a.speed = 5.6 * (1 - k * .22); a.reach = .62 + a.H * .32; a.power = 1 + k * .25; a.control = 1 - k * .12; a.swing = null; a.lastHit = -1; });
  const ball = makeBall(scene);
  const hud = makeHud(root);
  ctx = { root, renderer, scene, camera, pl, ball, hud, opts, keys: new Set(), pressed: new Set(), released: new Set(), score: [0, 0], phase: 'loading', phaseT: 0, t: 0, acc: 0, last: performance.now(), raf: 0, paused: false, over: false, n: 0, faults: 0 };
  ctx.onKeyDown = e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;   // typing a name for the scoreboard
    const k = e.key.toLowerCase();
    if ((ctx.paused || ctx.over) && ['enter', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'tab'].includes(k)) {
      if ((k === 'enter' || k === ' ') && !e.repeat && document.activeElement && document.activeElement.closest('.cwb-pause, .cwb-results')) { e.preventDefault(); document.activeElement.click(); }
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'j', 'k', 'e', 'r', 'shift', 'escape', 'enter'].includes(k) && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (k === 'escape') { if (!ctx.over) togglePause(); return; }
    ctx.cam.key(k, true);
    if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !ctx.paused && !ctx.over) { ctx.cam.next(); return; }   // camera view
    if (e.repeat) return; if (!ctx.keys.has(k)) ctx.pressed.add(k); ctx.keys.add(k);
  };
  ctx.onKeyUp = e => { const k = e.key.toLowerCase(); ctx.cam.key(k, false); ctx.keys.delete(k); ctx.released.add(k); };
  ctx.onResize = () => resize();
  // v1.20 crowd on/off (setup): fans now sit in the covered stand (off: empty seats, quiet room)
  ctx.crowd = makeCrowd(scene, standSeats(), { on: opts.crowd !== false });
  ctx.audio = makeVenueAudio({ crowd: opts.crowd !== false, volume: opts.volume, mute: opts.mute });
  const resumeAudio = () => ctx && ctx.audio && ctx.audio.resume(); addEventListener('keydown', resumeAudio, { once: true });
  // v1.32.0 powers and transformations: E arms the next shot with the fighter's power, R transforms
  const powersOn = opts.powers !== false, ooh = a => { ctx.crowd.react('ooh', a.p); if (ctx.audio) ctx.audio.ooh(); };
  ctx.chaos = makeChaos(scene, { root: hud.root, crowd: ctx.crowd, field: { x0: -C.dblW - 3, x1: C.dblW + 3, z0: -C.base - 5, z1: C.base + 5 }, athletes: pl, demo: !!opts.demo, rate: powersOn ? (opts.demo === 'qa' ? 2.4 : 1) : 0, volume: opts.volume, mute: opts.mute, ground: '#3a5a78', user: () => ctx.pl[0] });
  if (!powersOn) hud.root.classList.add('cw-no-powers');
  ctx.call = makeCaller(hud.root, a => ctx.cam.place(a, tB.set(a.p.x, a.H + .8, a.p.z), ctx.camera, root.clientWidth, root.clientHeight));
  ctx.forms = makeForms(scene, ctx.chaos, pl, { on: powersOn, colourOf: a => a.teamColor, onUse: ooh }); ctx.ooh = ooh;
  addEventListener('keydown', ctx.onKeyDown, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  ctx.cam = makeSportsCam({ sport: 'tennis', root: hud.root, canvas: renderer.domElement, room: [8.6, -19, 24, 44], roof: 9, limit: .9, S: () => S, me: () => ctx.pl[0], ball: () => ctx.ball.p, steer: false, fov: port => port ? 62 : 40,
    look: () => Math.PI,   // always across the net, so the stick's aim stays left / right / deep / short
    frame: (view, me, b, port) => view === 'bird'
      ? { pos: [0, port ? 42 : 37, 1.6], at: [0, 0, -.9], fov: port ? 46 : 44 }
      : { pos: [me.p.x * .85, 2.5 + me.H * .25, me.p.z + (port ? 5.8 : 4.6)], at: [me.p.x * .35 + b.x * .2, 1, -2], fov: port ? 62 : 46 } });
  resize();
  hud.banner(fmt('loading', { name: pl.map(a => a.name).join(' · ') }), 99);
  // v1.21 mocap strokes (Tennis-MoCap): loaded with the rigs; an athlete without a rig keeps the procedural swing
  meshIndexReady.then(() => Promise.all([...pl.map(loadAthlete), preloadFor('sports_tennis').catch(() => {})])).then(() => {
    if (!ctx) return; pl.forEach(a => { a.tg = a.model.userData.glb && !a.noRig ? new AnimGraph(a.model, 'sports_tennis', {}) : null; }); newMatch(); ctx.forms.load(); });
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}
export function stop() {
  setOutfit(null);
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
  draw(n * DT); return { phase: ctx.phase, score: ctx.score.slice(), n: ctx.n, ball: ctx.ball.state };
}
function resize() {
  const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight;
  ctx.renderer.setSize(w, h, false); ctx.renderer.domElement.style.width = '100%'; ctx.renderer.domElement.style.height = '100%';
  ctx.camera.aspect = w / h; ctx.camera.fov = w / h < 1 ? 62 : 40; ctx.camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------ court
// v1.10 venue after Amber's reference (assets/sports/reference/tennis_court.webp): blue hard court on a black surround
// with gold edging, navy-seat stands under a roof, umpire's chair, benches, light towers, navy-and-gold banners, the
// castle and trees from her painting as the far backdrop, and a real 3D net (mesh, white tape, centre strap, posts).
const NAVY = '#1c2f6e', GOLD = '#c9a24a';
function courtTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d');
  // texture spans x -9..9, z -18..18
  const X = x => (x + 9) / 18 * 1024, Z = z => (z + 18) / 36 * 2048, M = v => v / 18 * 1024;
  g.fillStyle = '#16171b'; g.fillRect(0, 0, 1024, 2048);
  g.globalAlpha = .05; for (let i = 0; i < 6000; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.random() * 1024, Math.random() * 2048, 1.5, 1.5); } g.globalAlpha = 1;
  g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(X(-7.6), Z(-16.6), M(15.2), M(33.2));
  g.fillStyle = '#2f5aa8'; g.fillRect(X(-C.dblW), Z(-C.base), M(C.dblW * 2), M(C.base * 2));
  g.globalAlpha = .08; for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#dfe8ff' : '#0a1a40'; g.fillRect(X(-C.dblW) + Math.random() * M(C.dblW * 2), Z(-C.base) + Math.random() * M(C.base * 2), 1.4, 1.4); } g.globalAlpha = 1;
  g.strokeStyle = '#f4f4f0'; g.lineWidth = 5;
  g.strokeRect(X(-C.dblW), Z(-C.base), M(C.dblW * 2), M(C.base * 2));
  g.beginPath(); [-C.halfW, C.halfW].forEach(x => { g.moveTo(X(x), Z(-C.base)); g.lineTo(X(x), Z(C.base)); });
  [-C.svc, C.svc].forEach(z => { g.moveTo(X(-C.halfW), Z(z)); g.lineTo(X(C.halfW), Z(z)); });
  g.moveTo(X(0), Z(-C.svc)); g.lineTo(X(0), Z(C.svc));
  [-C.base, C.base].forEach(z => { g.moveTo(X(0), Z(z)); g.lineTo(X(0), Z(z) + (z < 0 ? 14 : -14)); });
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function netTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 64); g.strokeStyle = 'rgba(15,15,18,.95)'; g.lineWidth = 1.6;
  for (let x = 0; x <= 512; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  for (let y = 0; y <= 64; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); return t;
}
function buildCourt(scene) {
  scene.background = new THREE.Color('#9cc4ec'); scene.fog = new THREE.Fog('#bcd6ef', 60, 140);
  scene.add(new THREE.HemisphereLight('#eaf3ff', '#2a3040', 1.0));
  const sun = new THREE.DirectionalLight('#fff2dc', 2.4); sun.position.set(-8, 18, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 20, bottom: -20, near: 1, far: 60 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 36), new THREE.MeshStandardMaterial({ map: courtTex(), roughness: .75 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(90, 110), new THREE.MeshStandardMaterial({ color: '#30353a', roughness: .95 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -.01; apron.receiveShadow = true; scene.add(apron);
  // backdrop: Amber's painting (sky, castle, trees) on a wide curved screen far behind the far baseline
  new THREE.TextureLoader().load(new URL('../../assets/sports/tennis_backdrop.webp', import.meta.url).href, tx => {
    tx.colorSpace = THREE.SRGBColorSpace;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 34, 48, 1, true, Math.PI * .72, Math.PI * .56), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false }));
    back.position.set(0, 12, 22); scene.add(back);
  });
  // net: mesh panel, white tape along the top (sagging to the centre strap), centre strap, posts
  const sag = x => C.netY + (C.netPostY - C.netY) * (Math.abs(x) / (C.dblW + .9)) ** 2;
  const netGeo = new THREE.PlaneGeometry((C.dblW + .9) * 2, 1, 48, 1), pos = netGeo.attributes.position;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k); pos.setY(k, pos.getY(k) > 0 ? sag(x) : .02); }
  netGeo.computeVertexNormals();
  const net = new THREE.Mesh(netGeo, new THREE.MeshBasicMaterial({ map: netTex(), transparent: true, alphaTest: .3, side: THREE.DoubleSide })); scene.add(net);
  const tapePts = Array.from({ length: 49 }, (_, k) => { const x = -C.dblW - .9 + k * (C.dblW + .9) * 2 / 48; return new THREE.Vector3(x, sag(x), 0); });
  const tape = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tapePts), 64, .028, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 })); scene.add(tape);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(.05, C.netY, .01), new THREE.MeshStandardMaterial({ color: '#ffffff' })); strap.position.set(0, C.netY / 2, 0); scene.add(strap);
  const postM = new THREE.MeshStandardMaterial({ color: '#1d2230', metalness: .5, roughness: .4 });
  [-C.dblW - .9, C.dblW + .9].forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, C.netPostY + .05, 12), postM); p.position.set(x, (C.netPostY + .05) / 2, 0); p.castShadow = true; scene.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .6, roughness: .3 })); cap.position.set(x, C.netPostY + .06, 0); scene.add(cap); });
  // umpire's chair at the net, navy canopy
  const chairM = new THREE.MeshStandardMaterial({ color: '#2a2e38', metalness: .4, roughness: .5 }), navyM = new THREE.MeshStandardMaterial({ color: NAVY, roughness: .6 }), goldM = new THREE.MeshStandardMaterial({ color: GOLD, metalness: .5, roughness: .4 });
  const ux = -C.dblW - 2.2;
  [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]].forEach(([dx, dz]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.2, .06), chairM); l.position.set(ux + dx, 1.1, dz); scene.add(l); });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.9, .1, .9), navyM); seat.position.set(ux, 2.2, 0); scene.add(seat);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(.8, .45, 4), navyM); canopy.position.set(ux, 3.35, 0); canopy.rotation.y = Math.PI / 4; scene.add(canopy);
  const cpost = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 6), chairM); cpost.position.set(ux, 2.75, 0); scene.add(cpost);
  // benches with towels and coolers
  [[-C.dblW - 2.4, 3], [-C.dblW - 2.4, -3]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, 1.8), navyM); b.position.set(x, .25, z); scene.add(b);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(.55, .04, .4), new THREE.MeshStandardMaterial({ color: '#f2f2ee' })); tw.position.set(x, .52, z + .4); scene.add(tw);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(.45, .4, .5), new THREE.MeshStandardMaterial({ color: '#4a7ac0' })); cl.position.set(x, .2, z + 1.3); scene.add(cl); });
  // fence: black posts with gold caps and dark mesh around the court
  const fenceM = new THREE.MeshBasicMaterial({ color: '#0e1014', transparent: true, opacity: .55 });
  [[0, -17.2, 16.4, 0], [0, 17.2, 16.4, 0], [-8.4, 0, 34.4, Math.PI / 2], [8.4, 0, 34.4, Math.PI / 2]].forEach(([x, z, w, ry]) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.1), fenceM); f.position.set(x, .55, z); f.rotation.y = ry; scene.add(f);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, .06, .06), goldM); top.position.set(x, 1.1, z); top.rotation.y = ry; scene.add(top); });
  // stands on the left under a roof: grey steps, navy seats
  const stepM = new THREE.MeshStandardMaterial({ color: '#8a8e98', roughness: .9 }), seatM = new THREE.MeshStandardMaterial({ color: '#2a4ab0', roughness: .5 });
  for (let k = 0; k < 7; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, 22), stepM); st.position.set(-10.2 - k * 1.1, .25 + k * .5, -2); scene.add(st);
    const se = new THREE.Mesh(new THREE.BoxGeometry(.45, .35, 21), seatM); se.position.set(-10 - k * 1.1, .67 + k * .5, -2); scene.add(se);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(9, .25, 24), new THREE.MeshStandardMaterial({ color: '#2a2c33', roughness: .6 })); roof.position.set(-13.5, 7.2, -2); roof.rotation.z = .12; roof.castShadow = true; scene.add(roof);
  [-12, 0, 8].forEach(z => { const c = new THREE.Mesh(new THREE.BoxGeometry(.2, 7, .2), chairM); c.position.set(-9.6, 3.5, z); scene.add(c); });
  // light towers and banners
  [[-8.6, -16], [8.6, -16], [-8.6, 16], [8.6, 16]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 12, 8), chairM); pole.position.set(x, 6, z); scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, .9, .3), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); head.position.set(x, 12.2, z); head.lookAt(0, 0, 0); scene.add(head);
  });
  const ban = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 320; const g = c.getContext('2d'); g.fillStyle = NAVY; g.fillRect(0, 0, 128, 320);
    g.strokeStyle = GOLD; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 260); g.lineTo(128, 120); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  [[-5, -17.4], [5, -17.4], [9, -8], [9, 8]].forEach(([x, z], k) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.5), new THREE.MeshStandardMaterial({ map: ban, side: THREE.DoubleSide })); b.position.set(x, 3.2, z); if (k > 1) b.rotation.y = -Math.PI / 2; scene.add(b);
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 4.8, 6), chairM); bp.position.set(x + (k > 1 ? 0 : -.55), 2.4, z + (k > 1 ? -.55 : 0)); scene.add(bp); });
  dressCourt(scene);
}
// v1.20 court detail pass: seats for a crowd in the covered stand, ball kids' baskets, player chairs with towels and
// bottles, line judges' chairs, a big scoreboard behind the far baseline, sponsor-free CALAMITY SPORTS / BADGE TRIALS
// boards on the back fence, pennant flags on the roof edge, planters, a court-level wind screen
function dressCourt(scene) {
  const u = scene.userData, navy = '#1a2340', gold = '#c9a24a';
  // wind screens: navy cloth on the back fences with the event name
  const ws = textTex(['CALAMITY SPORTS  ·  BADGE TRIALS'], { w: 2048, h: 128, bg: navy, fg: gold, size: .62, stripe: '#2a3560' });
  [-17.15, 17.15].forEach(z => { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 1.0), new THREE.MeshStandardMaterial({ map: ws, roughness: .9, side: THREE.DoubleSide })); m.position.set(0, .5, z * .998); scene.add(m); });
  // big scoreboard high behind the far baseline
  u.board = bigBoard(scene, new THREE.Vector3(0, 5.2, -19), 0, 7, 2.6); u.boardKey = '';
  // player chairs at the net post with towels and bottles; a ball kid's basket at each end
  [[-C.dblW - 1.4, 1.2], [-C.dblW - 1.4, -1.2]].forEach(([x, z], i) => { bench(scene, new THREE.Vector3(x - .2, 0, z), Math.PI / 2, .7, i ? '#8a1e1e' : '#1e3a8a');
    towel(scene, new THREE.Vector3(x - .05, .52, z), Math.PI / 2); bottle(scene, new THREE.Vector3(x + .35, 0, z + .3), i ? '#e05a3a' : '#3a8ae0'); bottle(scene, new THREE.Vector3(x + .35, 0, z + .42), '#f2f2ee'); });
  const basketM = new THREE.MeshStandardMaterial({ color: '#2a2c32', metalness: .6, roughness: .4, wireframe: true });
  [[C.dblW + 1.6, -15.5], [-C.dblW - 1.6, 15.5], [C.dblW + 1.6, 15.5]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.28, .24, .55, 10, 2, true), basketM); b.position.set(x, .45, z); scene.add(b);
    const legM = new THREE.MeshStandardMaterial({ color: '#2a2c32' }); const l = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 5), legM); l.position.set(x, .1, z); scene.add(l);
    for (let k = 0; k < 7; k++) { const tb = new THREE.Mesh(new THREE.SphereGeometry(.034, 8, 6), new THREE.MeshStandardMaterial({ color: '#d8f04a', roughness: .9 })); tb.position.set(x + Math.cos(k * 2.4) * .14, .55 + (k % 3) * .05, z + Math.sin(k * 2.4) * .14); scene.add(tb); } });
  // line judges: small navy chairs on the baselines and sidelines
  const lj = new THREE.MeshStandardMaterial({ color: navy, roughness: .6 });
  [[C.dblW + 1.2, -10], [C.dblW + 1.2, 10], [-4, -16.6], [4, 16.6]].forEach(([x, z]) => { const c = new THREE.Group(); const s1 = new THREE.Mesh(new THREE.BoxGeometry(.42, .06, .42), lj); s1.position.y = .45; const b = new THREE.Mesh(new THREE.BoxGeometry(.42, .45, .05), lj); b.position.set(0, .68, -.2);
    [-1, 1].forEach(a => [-1, 1].forEach(bz => { const l = new THREE.Mesh(new THREE.BoxGeometry(.03, .45, .03), new THREE.MeshStandardMaterial({ color: '#2a2c32' })); l.position.set(a * .18, .22, bz * .18); c.add(l); })); c.add(s1, b); c.position.set(x, 0, z); c.lookAt(0, 0, z * .3); scene.add(c); });
  // planters along the stand front, pennants on the stand roof edge (waving), exit sign at the stand
  [-12, -6, 0, 6].forEach(z => plant(scene, new THREE.Vector3(-9.3, 0, z + 1)));
  u.flags = [-12, -7, -2, 3, 8].map((z, k) => flag(scene, new THREE.Vector3(-9.4, 7.0, z), k % 2 ? '#c8302c' : gold, 1.6, .6, .38));
  exitSign(scene, new THREE.Vector3(-9.65, 2.8, 9.6), Math.PI / 2);
  pennant(scene, ['BADGE', 'TRIALS'], new THREE.Vector3(-9.62, 5.2, -13), Math.PI / 2, navy, gold);
}
// the covered stand: 7 rows (x -10.2 .. -16.8), seats face the court (+x); gaps so it reads as a crowd, not a wall
function standSeats() {
  const seats = []; let n = 0;
  for (let k = 0; k < 7; k++) for (let z = -12.3; z <= 8.3; z += .62) { n++; if ((n * 37 + k * 11) % 9 < 2) continue;
    seats.push({ x: -10 - k * 1.1 - .06, y: .845 + k * .5, z: z + ((n * 13) % 5 - 2) * .04, yaw: Math.PI / 2 }); }
  return seats;
}
function venueTick(dt) {
  const c = ctx, u = c.scene.userData; c.vt = (c.vt || 0) + dt;
  if (c.crowd) c.crowd.update(dt);
  if (u.flags) u.flags.forEach(f => f.update(c.vt));
  if (u.board) { const key = c.score.join('-') + (c.pts || []).join('-') + c.pl.map(p => p.name).join(); if (key !== u.boardKey) { u.boardKey = key; drawBoard(u.board, 'CALAMITY SPORTS · TENNIS', c.pl[0].name, c.pl[1].name, c.score[0], c.score[1], `${c.pts ? callText() : ''} · ${fmt('firstToGames', { n: RULES.games })}`); } }
}
function makeBall(scene) {
  // drawn a little larger than a real ball so it reads at TV distance; the felt keeps a faint glow so it never gets lost
  const m = makeBallMesh('tennis', DRAW_R, 24); m.material = m.material.clone(); m.material.emissive = new THREE.Color('#3a4600'); scene.add(m);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(DRAW_R * 1.2, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  // bounce marker: a ring that flashes where the ball lands (the readable bounce the brief asks for)
  const mk = new THREE.Mesh(new THREE.RingGeometry(.12, .2, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.position.y = .01; scene.add(mk);
  const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#efffa0', transparent: true, opacity: .22 }));
  trail.frustumCulled = false; scene.add(trail);
  return { mesh: m, shadow: sh, marker: mk, trail, hist: [], p: new THREE.Vector3(), v: new THREE.Vector3(), state: 'held', lastHit: -1, bounces: 0, bounceSide: 0, markT: 0, serve: false };
}

// ------------------------------------------------------------------ match flow
function newMatch() { ctx.forms.reset(); ctx.chaos.reset(); ctx.pl.forEach(p => { p.celebrating = false; p.superT = 0; }); ctx.score = [0, 0]; ctx.pts = [0, 0]; ctx.pn = 0; ctx.gsv = 0; ctx.n = 0; ctx.over = false; ctx.hud.hideResults(); ctx.hud.setScore(); ctx.hud.banner(fmt('title'), 2, fmt('sub', { a: ctx.pl[0].name, b: ctx.pl[1].name })); setTimeout(() => ctx && ctx.hud.toast(fmt('proto'), 4), 1200); setupPoint(); }
function server() { return ctx.gsv; }                         // one player serves a whole game, then the serve changes
function setupPoint() {
  const sv = server(), deuce = ctx.pn % 2 === 0, [a, b] = ctx.pl;   // first point of a game from the deuce (right) court, then alternate
  // near player (+z) faces -z, so their right is +x; the far player faces +z, their right is -x
  const sx = (s) => (deuce ? 1 : -1) * (s === 0 ? 1 : -1);
  a.p.set(sv === 0 ? sx(0) * .9 : -sx(1) * 2.6, 0, C.base + (sv === 0 ? .25 : 1)); b.p.set(sv === 1 ? sx(1) * .9 : -sx(0) * 2.6, 0, -C.base - (sv === 1 ? .25 : 1));
  [a, b].forEach(x => { x.v.set(0, 0, 0); x.swing = null; x.yaw = x.side ? 0 : Math.PI; });
  ctx.chaos.endPower(); const bl = ctx.ball; bl.state = 'held'; bl.holder = sv; bl.serve = true; bl.bounces = 0; bl.lastHit = -1; bl.v.set(0, 0, 0); bl.hist.length = 0;
  ctx.serveBox = { side: 1 - sv, x0: sv === 0 ? (deuce ? -C.halfW : 0) : (deuce ? 0 : -C.halfW), x1: sv === 0 ? (deuce ? 0 : C.halfW) : (deuce ? C.halfW : 0) };
  ctx.phase = 'serve'; ctx.phaseT = 0; ctx.faults = ctx.faults || 0; ctx.tossT = -1;
  ctx.hud.setScore(); ctx.hud.banner(fmt('serve', { name: ctx.pl[sv].name }), 1, isMatchPoint() ? fmt('matchPoint') : isGamePoint() >= 0 ? fmt('gamePoint') : callText());
}
// the umpire's call for the current game: 15-30, DEUCE, ADVANTAGE X (listed P1 - P2)
function callText() {
  const [x, y] = ctx.pts;
  if (x >= 3 && y >= 3) return x === y ? fmt('deuce') : fmt('adv', { name: ctx.pl[x > y ? 0 : 1].name });
  return `${CALL[Math.min(x, 3)]} – ${CALL[Math.min(y, 3)]}`;
}
function isGamePoint() { const [x, y] = ctx.pts; if (x >= 3 && x > y) return 0; if (y >= 3 && y > x) return 1; return -1; }
function isMatchPoint() { const g = isGamePoint(); return g >= 0 && ctx.score[g] >= RULES.games - 1; }
function pointTo(side, why) {
  if (ctx.phase === 'dead' || ctx.phase === 'over') return;
  ctx.pts[side]++; ctx.pn++; ctx.faults = 0; ctx.n++;
  ctx.chaos.gain(ctx.pl[side], 5); ctx.chaos.gain(ctx.pl[1 - side], 14);
  if (why === 'double' || why === 'out' || why === 'net') huff(ctx.pl[1 - side], ctx.hud.root || ctx.root, ctx.t);   // v1.28 lost the point on an error: arms folded, foot stamped
  const [px, py] = ctx.pts, won = Math.max(px, py) >= 4 && Math.abs(px - py) >= 2;
  if (won) { ctx.score[side]++; ctx.pts = [0, 0]; ctx.pn = 0; ctx.gsv = 1 - ctx.gsv; }
  if (ctx.crowd) ctx.crowd.react('cheer', ctx.ball.p);
  if (ctx.audio) ctx.audio.cheer(.75);   // v1.17 crowd on: applause for the point (crowd off: the room stays quiet)
  const call = won ? fmt('game', { name: ctx.pl[side].name }) : callText();
  // v1.28 (Shun's tennis pass): what happened first, then the score - "OUT · POINT AKILA", then "15 – 0"
  ctx.hud.flash(`${fmt(why || 'winner')}  ·  ${fmt('point', { name: ctx.pl[side].name })}`, side);
  ctx.pendingCall = { call, at: ctx.t + .9, side };
  const [x, y] = ctx.score;
  if (won && Math.max(x, y) >= RULES.games) { ctx.phase = 'over'; ctx.phaseT = 0; ctx.winner = x > y ? 0 : 1; ctx.pl.forEach((p, i) => { p.celebrating = i === ctx.winner; p.cele = null; }); return; }
  ctx.phase = 'dead'; ctx.phaseT = 0;
}
function fault(kind) {
  ctx.faults++;
  if (ctx.faults >= RULES.faultsPerPoint) { pointTo(1 - server(), 'double'); return; }
  huff(ctx.pl[server()], ctx.hud.root || ctx.root, ctx.t);   // v1.28 a fault: the server huffs
  ctx.hud.flash(fmt(kind === 'net' ? 'net' : 'fault'), -1); ctx.phase = 'refault'; ctx.phaseT = 0;
}

// ------------------------------------------------------------------ simulation
const tA = new THREE.Vector3(), tB = new THREE.Vector3();
function step() {
  ctx.t += DT; ctx.phaseT += DT;
  const [me, cpu] = ctx.pl, inp = ctx.opts.demo ? demoThink(me) : readKeys(ctx), ai = cpuThink(cpu);   // demo: a CPU plays your side too
  if (ctx.phase === 'serve') { serving(me, inp, cpu, ai); }
  else if (ctx.phase === 'contact') { serveContact(); }
  else if (ctx.phase === 'live') { supers(me, cpu); const still = { x: 0, z: 0 }, d0 = ctx.chaos.isDown(me), d1 = ctx.chaos.isDown(cpu); move(me, d0 ? still : inp); move(cpu, d1 ? still : ai); if (!d0) swing(me, inp); if (!d1) swing(cpu, ai); }
  else if (ctx.phase === 'dead') { move(me, { x: 0, z: 0 }); move(cpu, { x: 0, z: 0 }); if (ctx.phaseT > 2.2) setupPoint(); }
  if (ctx.pendingCall && ctx.t >= ctx.pendingCall.at) { const pc = ctx.pendingCall; ctx.pendingCall = null; ctx.hud.flash(pc.call, pc.side); ctx.hud.setScore(); }
  else if (ctx.phase === 'refault') { if (ctx.phaseT > 1.1) { const f = ctx.faults; setupPoint(); ctx.faults = f; } }
  else if (ctx.phase === 'over') { if (ctx.phaseT > 1.6 && !ctx.over) { ctx.over = true; ctx.hud.results(ctx.winner, { rematch: newMatch, exit: () => ctx.opts.onExit && ctx.opts.onExit() }); ctx.opts.onResult && ctx.opts.onResult({ score: ctx.score.slice(), names: ctx.pl.map(p => p.name), winner: ctx.winner }); } }
  ballStep(); ctx.chaos.step(ctx.phase === 'live' ? DT : DT * .25); ctx.forms.step(ctx.phase === 'live' ? DT : DT * .4);   // timers ease off between points
  ctx.pressed.clear(); ctx.released.clear();
}
function supers(me, cpu) {
  const k = superKeys(ctx), demo = ctx.opts.demo; for (const a of ctx.pl) if (a.superT > 0) { a.superT -= DT; a.flareT = Math.max(a.flareT || 0, .35); }
  if (!demo && !ctx.chaos.isDown(me)) { if (k.form) ctx.forms.go(me); if (k.power) arm(me); }
  for (const a of demo ? ctx.pl : [cpu]) { if (ctx.chaos.isDown(a) || ctx.forms.cpu(a, DT)) continue; if (ctx.forms.plan(a) === 'power' && ctx.ball.state === 'flight' && ctx.ball.lastHit !== a.side && Math.random() < 1.5 * DT) arm(a); }
}
function arm(a) { if (a.superT > 0 || !ctx.chaos.spend(a)) return; a.superT = 5; ctx.call(powerFor(a.id).name, a, a.auraCol); ctx.ooh(a); }
function serving(me, inp, cpu, ai) {
  const sv = server(), s = ctx.pl[sv], bl = ctx.ball, i = sv === 0 ? inp : ai;
  // toss on the first press, hit on the second; the ball's height at contact decides pace and accuracy
  if (ctx.tossT < 0) {
    s.p.x += (sv === 0 ? inp.x : 0) * 1.2 * DT; s.p.x = THREE.MathUtils.clamp(s.p.x, -C.halfW + .3, C.halfW - .3);
    if (Math.sign(s.p.x) !== Math.sign(ctx.serveBox ? (sv === 0 ? (ctx.pn % 2 === 0 ? 1 : -1) : (ctx.pn % 2 === 0 ? -1 : 1)) : 1)) s.p.x = (sv === 0 ? (ctx.pn % 2 === 0 ? 1 : -1) : (ctx.pn % 2 === 0 ? -1 : 1)) * .25;
    // the toss peaks a little above the server's own contact point, so a tall server tosses higher
    if (i.aDown && ctx.phaseT > .6) { ctx.tossT = 0; bl.state = 'toss'; handPos(s, 'L', bl.p); bl.p.y = Math.max(bl.p.y, s.H * .8); bl.v.set(0, Math.sqrt(2 * G * Math.max(.4, s.H * 1.45 + .35 + .3 - bl.p.y)), 0); s.swing = { t: 0, kind: 'serve', hit: false }; }
    else holdBall(s);
    return;
  }
  ctx.tossT += DT;
  if (s.swing && s.swing.kind === 'serve') s.swing.t = Math.min(ctx.tossT / 1.15, .45);
  const contactH = s.H * 1.45 + .35;
  const strike = i.aDown && ctx.tossT > .25;
  if (strike || (bl.p.y < s.H * .9 && bl.v.y < 0)) {
    if (!strike) { fault('fault'); return; }            // let the toss drop = fault
    const q = 1 - Math.min(1, Math.abs(bl.p.y - contactH) / .8);   // 1 = struck at the top of the reach
    const fb = q > .85 ? 'perfect' : q > .55 ? 'good' : bl.p.y > contactH ? 'early' : 'late';
    if (sv === 0) ctx.hud.feedback(fmt(fb), fb);
    const box = ctx.serveBox, aimX = sv === 0 ? THREE.MathUtils.clamp((box.x0 + box.x1) / 2 + inp.x * 1.6, box.x0 + .2, box.x1 - .2) : (box.x0 + box.x1) / 2 + (Math.random() - .5) * 2.4;
    const err = (1 - q) * 1.6 / s.control + .1;
    const tx = aimX + (Math.random() - .5) * err, tz = (sv === 0 ? -1 : 1) * (C.svc - .6 - (Math.random() * err));
    const pace = (17 + q * 9) * s.power;
    // v1.28 (Shun's tennis pass): the racket comes up and meets the ball - launch on that frame, from the strings
    s.swing.pending = { tx, tz, pace, clear: .25 + (1 - q) * .3, t0: s.swing.t }; s.swing.hitAt = ctx.t;
    ctx.phase = 'contact'; ctx.phaseT = 0;
  }
}
// the racket travels from where the strike began to the contact frame (~0.1 s); the ball stays at the top of the toss,
// then leaves from the strings
function serveContact() {
  const sv = server(), s = ctx.pl[sv], bl = ctx.ball, P = s.swing && s.swing.pending; if (!P) { ctx.phase = 'live'; return; }
  const u = Math.min(1, ctx.phaseT / .1); s.swing.t = P.t0 + (.5 - P.t0) * u;
  bl.v.set(0, 0, 0);   // hangs at the top of the toss for that instant
  if (u >= 1) { strings(s, bl.p); launch(bl, s, P.tx, P.tz, P.pace, P.clear); bl.serve = true; s.swing.pending = null; s.swing.done = false; ctx.phase = 'live'; ctx.phaseT = 0; splitStep(1 - sv); }
}
// where the strings are: the middle of the racket head
const _rs = new THREE.Vector3();
function strings(a, out) { if (!a.racket) return out; a.racket.updateMatrixWorld(true); return out.copy(_rs.set(0, .44, 0)).applyMatrix4(a.racket.matrixWorld); }
// the receiver's split step as the opponent strikes: a small hop onto both feet, ready to push either way
function splitStep(side) { const r = ctx.pl[side]; if (r) r.splitAt = ctx.t; }
function holdBall(s) { handPos(s, 'L', ctx.ball.p); ctx.ball.p.y = Math.max(ctx.ball.p.y, .8); }
function handPos(a, side, out) { const G2 = a.model.userData.glb, b = (G2 && G2.B && G2.B['hand' + side]) || a.model.userData.rig.all['hand' + side]; return b.getWorldPosition(out); }

function move(a, inp) {
  const sp = a.speed * (inp.run ? 1.18 : 1) * (a.swing && a.swing.t < .4 ? .35 : 1);
  const tx = inp.x * sp, tz = inp.z * sp * (a.side ? -1 : 1) * (a.side ? -1 : 1);
  a.v.x += THREE.MathUtils.clamp(tx - a.v.x, -28 * DT, 28 * DT); a.v.z += THREE.MathUtils.clamp(tz - a.v.z, -28 * DT, 28 * DT);
  a.p.addScaledVector(a.v, DT);
  a.p.x = THREE.MathUtils.clamp(a.p.x, -C.dblW - 3, C.dblW + 3);
  a.p.z = a.side === 0 ? THREE.MathUtils.clamp(a.p.z, .7, C.base + 5) : THREE.MathUtils.clamp(a.p.z, -C.base - 5, -.7);
  // face the ball when it's coming, the net otherwise
  const bl = ctx.ball, toward = Math.atan2(bl.p.x - a.p.x, bl.p.z - a.p.z), net = a.side ? 0 : Math.PI;
  let want = bl.state === 'flight' ? net + THREE.MathUtils.clamp(Math.atan2(Math.sin(toward - net), Math.cos(toward - net)), -.9, .9) * .6 : net;
  // v1.28 (Amber: they should walk and run): a long chase turns and runs; the player squares up again as the ball arrives
  const spd = Math.hypot(a.v.x, a.v.z), coming = bl.state === 'flight' && bl.lastHit !== a.side, eta = coming ? Math.abs(bl.p.z - a.p.z) / (Math.abs(bl.v.z) || 1) : 9;
  if (spd > 2.4 && eta > .55 && !a.swing) want = Math.atan2(a.v.x, a.v.z);
  let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, DT * 10);
}
// swing: press J (or K for a lob). The racket is in the hitting zone for a short window; contact inside it returns the
// ball, and where in the window you met it decides how clean (early / perfect / late) and so pace and depth.
function swing(a, inp) {
  const bl = ctx.ball;
  if (!a.swing && (inp.aDown || inp.bDown)) {
    const fore = ((bl.p.x - a.p.x) * (a.side ? -1 : 1)) <= 0 ? 'fore' : 'back';   // ball on the racket side = forehand
    a.swing = { t: 0, kind: fore, lob: inp.bDown && !inp.aDown, hit: false, aimX: inp.x };
  }
  if (!a.swing) return;
  const s = a.swing; s.t += DT / .42; if (inp.x) s.aimX = inp.x;
  if (!s.hit && s.t > .18 && s.t < .62 && bl.state === 'flight' && bl.lastHit !== a.side) {
    const off = (s.kind === 'fore' ? -1 : 1) * (a.side ? -1 : 1) * .55, fw = a.side ? 1 : -1;   // forward: toward the net
    // where the racket is at this point of the swing: out in front early (t < .4), level at .4, beside / behind the hip late
    const lead = (.4 - s.t) * 2.2 * fw;
    tA.set(a.p.x + off, Math.min(Math.max(bl.p.y, .3), a.H * 1.2), a.p.z + lead); const d = Math.hypot(bl.p.x - tA.x, bl.p.z - tA.z);
    const reachY = bl.p.y < a.H * 1.35 + .2;
    if (d < a.reach && reachY) {
      s.hit = true;
      const inPower = !!bl.powered; ctx.chaos.endPower(); let q = 1 - Math.min(1, Math.abs(s.t - .4) / .22); if (inPower && !a.form) q *= .6;   // getting a racket on a power shot is hard enough
      const sup = a.superT > 0 && !s.lob; if (sup) q = Math.max(q, .9); ctx.chaos.gain(a, 8 + (q > .8 ? 6 : 0));
      const fb = q > .8 ? 'perfect' : q > .45 ? 'good' : s.t < .4 ? 'early' : 'late';
      if (a.side === 0) ctx.hud.feedback(fmt(fb), fb);
      // aim: stick left / right steers cross-court or down the line; timing sets depth and error
      const dir = a.side ? 1 : -1, early = s.t < .4;
      let tx = (s.aimX || 0) * 3.1 + (early ? -1 : 1) * (1 - q) * 1.2 * (s.kind === 'fore' ? 1 : -1) * -dir;
      if (a.side === 1) tx = (inp.x || 0) * 3.1;
      const depth = s.lob ? C.base - 1.2 : THREE.MathUtils.lerp(C.svc + .3, C.base - .7, q * .8 + .2);
      const err = (1 - q) * 1.4 / a.control + .15;
      tx += (Math.random() - .5) * err; let tz = dir * (depth + (Math.random() - .5) * err * 1.2);
      if (!early && q < .35) tz += dir * 1.2;                     // late and wild: long
      const pace = s.lob ? 12 : (15 + q * 10) * a.power * (sup ? 1.35 : 1);
      s.metAt = s.t; strings(a, bl.p);   // off the strings, on the frame they meet
      launch(bl, a, tx, tz, pace, s.lob ? 3.2 : .35 + (1 - q) * .3);
      if (sup) { a.superT = 0; ctx.chaos.powerBall(bl, a, { label: powerFor(a.id).name + '!', hits: 2, life: 2, power: .7 }); }
      bl.serve = false; splitStep(1 - a.side);
    }
  }
  if (s.t >= 1) { if (!s.hit && a.side === 0 && bl.state === 'flight' && bl.lastHit !== 0 && Math.hypot(bl.p.x - a.p.x, bl.p.z - a.p.z) < 2.5) ctx.hud.feedback(fmt('whiff'), 'late'); a.swing = null; }
}
// launch the ball from where it is to land at (tx, tz), at roughly `pace` m/s along the ground, clearing the net by `clear`
function launch(bl, a, tx, tz, pace, clear) {
  const p0 = bl.p.clone(); if (bl.state === 'held' || p0.y < .2) p0.y = Math.max(p0.y, .9);
  const dx = tx - p0.x, dz = tz - p0.z, dist = Math.hypot(dx, dz);
  let T = Math.max(.35, dist / pace);
  for (let i = 0; i < 30; i++) {                     // lengthen the flight until it clears the net with the margin asked for
    const vy = (BALL_R - p0.y + .5 * G * T * T) / T, tn = Math.abs(p0.z / Math.max(1e-3, Math.abs(dz / T)));
    const yn = p0.y + vy * tn - .5 * G * tn * tn;
    if (tn > T || yn > C.netY + clear) break; T *= 1.06;
  }
  bl.p.copy(p0); bl.v.set(dx / T, (BALL_R - p0.y + .5 * G * T * T) / T, dz / T);
  bl.state = 'flight'; bl.lastHit = a.side; bl.bounces = 0; bl.target = new THREE.Vector3(tx, 0, tz); bl.netChecked = false;
}
function ballStep() {
  const bl = ctx.ball;
  if (bl.state === 'held') { const s = ctx.pl[server()]; if (s) holdBall(s); return; }
  const prevZ = bl.p.z;
  bl.v.y -= G * DT; bl.p.addScaledVector(bl.v, DT);
  // net
  if (Math.sign(prevZ) !== Math.sign(bl.p.z) && prevZ !== 0) {
    const h = C.netY + (C.netPostY - C.netY) * Math.min(1, (Math.abs(bl.p.x) / (C.dblW + .9)) ** 2);
    if (bl.p.y < h + BALL_R && Math.abs(bl.p.x) < C.dblW + .9) {
      bl.p.z = prevZ; bl.v.z *= -.15; bl.v.x *= .3;
      if (ctx.phase === 'live') { if (bl.serve) fault('net'); else pointTo(1 - bl.lastHit, 'net'); }
      bl.state = 'dead';
    }
  }
  // bounce
  if (bl.p.y <= BALL_R && bl.v.y < 0) {
    bl.p.y = BALL_R; bl.v.y *= -.72; bl.v.x *= .8; bl.v.z *= .8; bl.bounces++;
    bl.marker.position.set(bl.p.x, .012, bl.p.z); bl.markT = 1;
    if (ctx.phase === 'live' && bl.state === 'flight') judgeBounce(bl);
  }
  if (bl.state === 'flight' && ctx.phase === 'live' && (Math.abs(bl.p.z) > C.base + 9 || Math.abs(bl.p.x) > C.dblW + 8)) pointTo(bl.bounces ? bl.lastHit : 1 - bl.lastHit);
  // trail
  bl.hist.unshift(bl.p.clone()); if (bl.hist.length > 4) bl.hist.length = 4;   // v1.28 short trail: the ball reads, not the streak
}
function judgeBounce(bl) {
  const hitter = bl.lastHit, oppSide = 1 - hitter, sideOfBounce = bl.p.z > 0 ? 0 : 1;
  if (bl.bounces === 1) {
    if (bl.serve) {
      const box = ctx.serveBox, inBox = sideOfBounce === box.side && bl.p.x >= box.x0 - BALL_R && bl.p.x <= box.x1 + BALL_R && Math.abs(bl.p.z) <= C.svc + BALL_R;
      if (!inBox) { fault('fault'); bl.state = 'dead'; }
      return;
    }
    const inCourt = sideOfBounce === oppSide && Math.abs(bl.p.x) <= C.halfW + BALL_R && Math.abs(bl.p.z) <= C.base + BALL_R;
    if (!inCourt) { pointTo(oppSide === sideOfBounce ? hitter : oppSide, 'out'); bl.state = 'dead'; }
  } else if (bl.bounces === 2) {
    // a second bounce before the receiver got to it: the hitter wins the point (an ace on a serve)
    pointTo(hitter, bl.serve ? 'ace' : 'winner'); bl.state = 'dead';
  }
}

// ------------------------------------------------------------------ CPU
function cpuThink(c) {
  const out = { x: 0, z: 0, a: false, aDown: false, b: false, bDown: false, run: true }, bl = ctx.ball;
  if (ctx.phase === 'serve' && server() === 1) {
    if (ctx.tossT < 0 && ctx.phaseT > 1.2) out.aDown = true;
    else if (ctx.tossT > 0 && bl.v.y < (c.aiServeAt ??= .9 - Math.random() * 2.2)) { out.aDown = true; c.aiServeAt = undefined; }   // near the top of the toss, not perfect every time
    return out;
  }
  if (ctx.phase !== 'live') return out;
  let tx = 0, tz = -C.base - .5;
  if (bl.state === 'flight' && bl.lastHit === 0) {
    // predict where the ball will be at a comfortable hitting height on our side, step there (forehand side)
    const p = bl.p.clone(), v = bl.v.clone(); let b = bl.bounces, best = null;
    for (let i = 0; i < 240; i++) { v.y -= G * DT; p.addScaledVector(v, DT); if (p.y <= BALL_R && v.y < 0) { p.y = BALL_R; v.y *= -.72; v.x *= .8; v.z *= .8; b++; } if (p.z < -1 && b >= 1 && v.y < 0 && p.y < c.H * .8 && p.y > .35) { best = p.clone(); break; } if (b >= 2) break; }
    if (!best) { best = p.clone(); }
    tx = best.x + .55; tz = best.z - .2;
    const d = Math.hypot(bl.p.x - c.p.x - .55, bl.p.z - c.p.z);
    if (!c.swing && d < c.reach + 1.6 + Math.abs(bl.v.z) * .1 && bl.p.z < -.5 && (bl.bounces >= 1 || Math.abs(bl.p.z) > C.svc)) { out.aDown = true; out.x = Math.random() < .5 ? -1 : 1; out.x *= Math.random() < .3 ? 0 : 1; }
  }
  const dx = tx - c.p.x, dz = tz - c.p.z, dd = Math.hypot(dx, dz);
  if (dd > .12) { out.x = out.aDown ? out.x : dx / dd; out.z = -dz / dd; if (out.aDown) out.x = dx / dd; }
  // the CPU's own aim goes in swing(); it reads inp.x at contact
  if (out.aDown) c.aiAim = Math.random() < .5 ? (ctx.pl[0].p.x > 0 ? -1 : 1) : (Math.random() - .5) * 2;
  return out;
}

// demo / watch mode: the near-side player (+z) on autopilot - the CPU logic mirrored to the near half
function demoThink(c) {
  const out = { x: 0, z: 0, a: false, aDown: false, b: false, bDown: false, run: true }, bl = ctx.ball;
  if (ctx.phase === 'serve' && server() === 0) {
    if (ctx.tossT < 0 && ctx.phaseT > 1.2) out.aDown = true;
    else if (ctx.tossT > 0 && bl.v.y < (c.aiServeAt ??= .6 - Math.random() * 1.4)) { out.aDown = true; c.aiServeAt = undefined; }
    return out;
  }
  if (ctx.phase !== 'live') return out;
  let tx = 0, tz = C.base - .6;
  if (bl.state === 'flight' && bl.lastHit === 1) {
    const p = bl.p.clone(), v = bl.v.clone(); let b = bl.bounces, best = null;
    for (let i = 0; i < 240; i++) { v.y -= G * DT; p.addScaledVector(v, DT); if (p.y <= BALL_R && v.y < 0) { p.y = BALL_R; v.y *= -.72; v.x *= .8; v.z *= .8; b++; } if (p.z > 1 && b >= 1 && v.y < 0 && p.y < c.H * .8 && p.y > .35) { best = p.clone(); break; } }
    if (!best) best = p.clone();
    tx = best.x - .55; tz = Math.min(best.z + .2, C.base + .4);
    const d = Math.hypot(bl.p.x - c.p.x + .55, bl.p.z - c.p.z);
    if (!c.swing && d < c.reach + 1.6 + Math.abs(bl.v.z) * .1 && bl.p.z > .5 && (bl.bounces >= 1 || Math.abs(bl.p.z) > C.svc)) out.aDown = true;
  }
  const dx = tx - c.p.x, dz = tz - c.p.z, dd = Math.hypot(dx, dz);
  if (dd > .12) { out.x = dx / dd; out.z = dz / dd; }
  if (out.aDown) out.x = (Math.random() - .5) * 2;   // aim at contact
  return out;
}

// ------------------------------------------------------------------ animation
const READY = lerpPose(POSES.crouch, POSES.stance, .7);
Object.assign(READY, { uaR: [-.7, 0, -.35], faR: [-1.3, 0, 0], uaL: [-.6, 0, .35], faL: [-1.4, 0, 0] });
const work = lerpPose(POSES.stance, POSES.stance, 0);
// v1.21 which mocap stroke an athlete is in, and where in the clip: the game owns the timing (the hit window is t .18-.62,
// best at .4), so the clip is scrubbed to put its contact frame (keys.contact) on t = .4. Before a swing, a player
// standing for an incoming ball holds the stroke's take-back (unit turn, racket back), so the swing starts from it.
const STROKE = { forehand: [.32, .55], backhand: [.32, .55], volley_fh: [.22, .4], volley_bh: [.22, .4], smash: [.5, .6], serve: [0, .75] };
function contactOf(a, state) { const g = a.tg, id = g && g.set && g.set[state], cid = Array.isArray(id) ? id[((g.nth[state] || 0) + g.seed) % id.length] : id, C = cid && LIB.man && LIB.man.clips[cid]; return C && C.keys ? C.keys.contact : .8; }
function strokeKind(a, kind) {
  const bl = ctx.ball;
  if (kind === 'serve') return 'serve';
  if (bl.p.y > a.H * 1.15 && bl.v.y < 4) return 'smash';
  const net = Math.abs(a.p.z) < C.svc * .62;
  return kind === 'fore' ? (net ? 'volley_fh' : 'forehand') : (net ? 'volley_bh' : 'backhand');
}
function strokeFor(a) {
  if (!a.tg || a.celebrating || a.huffAt != null) return null;   // v1.28 a huff plays over everything
  const s = a.swing, bl = ctx.ball;
  if (s) {
    if (!s.clip) s.clip = strokeKind(a, s.kind);
    const c = contactOf(a, s.clip), [w1, w2] = STROKE[s.clip], t = Math.min(1, s.t);
    let time;
    if (s.clip === 'serve') time = t < .45 ? (t / .45) * (c - .06) : t < .5 ? c - .06 : c + (t - .5) / .5 * w2;
    else time = t < .4 ? c - w1 * (1 - t / .4) : c + (t - .4) / .6 * w2;
    return { state: s.clip, time };
  }
  // take-back: the ball is coming to this player, they're nearly set, and it's still a moment away
  if (ctx.phase === 'live' && bl.state === 'flight' && bl.lastHit !== a.side && Math.hypot(a.v.x, a.v.z) < 1.4) {
    const dz = Math.abs(bl.p.z - a.p.z), vz = Math.abs(bl.v.z) || 1, eta = dz / vz;
    if (eta < .7 && Math.hypot(bl.p.x - a.p.x, dz) < 9) {
      const kind = ((bl.p.x - a.p.x) * (a.side ? -1 : 1)) <= 0 ? 'fore' : 'back', st = strokeKind(a, kind);
      if (st !== 'smash') return { state: st, time: contactOf(a, st) - STROKE[st][0] - .25 * (eta / .7) };
    }
  }
  return null;
}
function poseFor(a) {
  const p = lerpPose(READY, READY, 0, work), s = a.swing, spd = Math.hypot(a.v.x, a.v.z);
  // v1.27.18 (Amber: "they should never be still as a statue"): between strokes a player is alive - breathing, a light
  // bounce on the toes (faster when the ball is in play, like a split step), a little sway of the shoulders and racket
  if (spd <= .3 && (!s || s.t > .7)) {
    const tm = performance.now() / 1000 + a.side * 1.7 + (a.H || 1.7), live = ctx.phase === 'live' || ctx.phase === 'serve';
    const br = Math.sin(tm * 2.1), bob = live ? Math.abs(Math.sin(tm * 4.6)) : (Math.sin(tm * 1.6) * .5 + .5) * .4;
    p.spine[0] += br * .025; if (p.chest) p.chest[0] += br * .03;
    p.hy -= .012 + bob * (live ? .03 : .012);
    p.thL[0] -= bob * (live ? .1 : .04); p.thR[0] -= bob * (live ? .1 : .04); p.shL[0] += bob * (live ? .16 : .06); p.shR[0] += bob * (live ? .16 : .06);
    p.spine[1] = (p.spine[1] || 0) + Math.sin(tm * .8) * .07;
    p.uaR[0] += Math.sin(tm * 1.3) * .06; p.uaL[0] += Math.sin(tm * 1.3 + 1) * .05;
    if (p.head) p.head[1] = (p.head[1] || 0) + Math.sin(tm * .55) * .12;
  }
  if (spd > .3 && (!s || s.t > .7)) {
    a.stride = (a.stride || 0) + DT * spd / (a.H * .42) * Math.PI; const sn = Math.sin(a.stride), cs = Math.cos(a.stride), amp = Math.min(1, spd / 5) * .7;
    p.thL[0] += sn * amp; p.thR[0] -= sn * amp; p.shL[0] += Math.max(0, -cs) * amp * 1.3; p.shR[0] += Math.max(0, cs) * amp * 1.3; p.spine[0] += .12;
  }
  // v1.28 (Shun's tennis pass) footwork: a split step as the opponent strikes - a little hop onto both feet, landing
  // wide and low, ready to push off; a push-off lean into the first steps; then the run cycle takes over
  if (a.splitAt != null) { const u = (ctx.t - a.splitAt) / .34;
    if (u >= 0 && u < 1) { const lift = Math.sin(u * Math.PI), land = u > .5 ? (u - .5) * 2 : 0;
      p.hy += .045 * lift - .05 * land * (1 - land * .5); p.thL[2] = (p.thL[2] || 0) + .16 * (1 - lift * .3); p.thR[2] = (p.thR[2] || 0) - .16 * (1 - lift * .3);
      p.thL[0] -= .2 * land; p.thR[0] -= .2 * land; p.shL[0] += .32 * land; p.shR[0] += .32 * land; p.spine[0] += .1; }
    else if (u >= 1) a.splitAt = null; }
  const acc = spd - (a.prevSpd || 0); a.prevSpd = spd; a.push = Math.max(0, (a.push || 0) * .9 + (acc > .08 ? acc * 2 : 0));
  if (a.push > .02 && (!s || s.t > .7)) { const k = Math.min(1, a.push); p.spine[0] += .22 * k; p.hy -= .03 * k; }
  if (s) {
    const t = Math.min(1, s.t), sw = (k, a0, a1, b0, b1) => { const u = t < .4 ? t / .4 : (t - .4) / .6; return t < .4 ? a0 + (a1 - a0) * u : b0 + (b1 - b0) * u; };
    if (s.kind === 'serve') {
      // trophy position (racket back, toss arm up) then up and over
      const u = Math.min(1, t / .45);
      p.uaL = [-2.9 * Math.min(1, u * 2), 0, .2]; p.faL = [-.2, 0, 0];
      p.uaR = t < .45 ? [-1.6 - u * .8, .3, -1.0] : [sw(0, 0, 0, -3.1, -1.2), 0, -.3]; p.faR = t < .45 ? [-2.2, 0, 0] : [-.3, 0, 0];
      p.spine = [t < .45 ? -.25 * u : .35 * (t - .45) / .55, 0, 0]; p.hy -= .05 * u;
    } else {
      const fore = s.kind === 'fore', dir = fore ? 1 : -1;
      const y = sw(0, dir * -1.2, dir * -1.2, dir * 1.3, dir * 1.6);           // shoulders turn back, then through
      p.spine[1] = y * .45; p.chest[1] = y * .35; p.hips[1] += y * .25;
      if (fore) { p.uaR = [-1.1, sw(0, .9, .9, -1.2, -1.5), -1.2]; p.faR = [-.5, 0, 0]; p.uaL = [-1.0, 0, .5]; }
      else { p.uaR = [-1.1, sw(0, -1.0, -1.0, .9, 1.3), -.4]; p.faR = [-.6, 0, 0]; p.uaL = [-1.1, sw(0, -1.0, -1.0, .9, 1.3), .4]; p.faL = [-.9, 0, 0]; }
      if (s.lob) { p.uaR[0] -= .6; }
      p.thL[0] -= .25; p.shL[0] += .35;
    }
  }
  huffPose(a, p, ctx.t);
  return p;
}

// ------------------------------------------------------------------ loop / draw
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.phase === 'loading') { draw(dt); return; }
  if (ctx.manual) return;
  if (!ctx.paused) { ctx.acc += dt; let n = 0; while (ctx.acc >= DT && n < 6) { ctx.acc -= DT; step(); n++; } }
  draw(dt);
}
function draw(dt) {
  const c = ctx, bl = c.ball; frameTime(c.paused ? .001 : dt);
  c.pl.forEach(a => { const st = strokeFor(a); poseAthlete(a, poseFor(a), .4, !st && (!a.swing || a.swing.t > .7)); if (st) a.tg.update({ state: 'stand' }, dt, null, { state: st.state, time: st.time, curl: 'grip' }); if (!c.paused) stepCourtLocs(a, dt); followHand(a, a.racket); });
  bl.mesh.position.copy(bl.p); bl.shadow.position.set(bl.p.x, .008, bl.p.z); const sc = Math.max(.5, 1.4 - bl.p.y * .2); bl.shadow.scale.set(sc, sc, sc);
  bl.markT = Math.max(0, bl.markT - dt * 1.2); bl.marker.material.opacity = bl.markT * .9; bl.marker.scale.setScalar(1 + (1 - bl.markT) * 1.5);
  const pos = bl.trail.geometry.attributes.position; for (let i = 0; i < 10; i++) { const h = bl.hist[Math.min(i, bl.hist.length - 1)] || bl.p; pos.setXYZ(i, h.x, h.y, h.z); } pos.needsUpdate = true;
  bl.trail.visible = bl.state === 'flight' && bl.v.length() > 8;
  // camera: high behind the near baseline, the whole court in view, drifting a little with the ball sideways
  const wide = c.camera.aspect < 1 ? 1.35 : 1, cx = THREE.MathUtils.clamp(bl.p.x * .25, -1.5, 1.5);
  c.camX = (c.camX || 0) + (cx - (c.camX || 0)) * .05;
  // v1.28 (Shun's tennis pass) broadcast framing: close enough to read a toss and a racket, high enough that the far
  // player's feet clear the net; it eases a little toward whichever half the ball is in
  const zb = THREE.MathUtils.clamp(bl.p.z, -C.base, C.base); c.camZ = (c.camZ ?? 0) + ((zb * .12) - (c.camZ ?? 0)) * .04;
  c.camera.position.set(c.camX, 8.8 * wide, (20.2 + c.camZ * .5) * wide); c.camera.lookAt(c.camX * .5, 0, 5.3 + c.camZ);
  c.cam.apply(c.camera, dt);
  if (c.phase !== 'loading') c.chaos.draw(c.paused ? 0 : dt, c.camera);
  venueTick(dt);
  c.pl.forEach(a => placeWhoops(a, c.camera, c.hud.root));   // v1.28 the huff's anger mark rides above the head
  c.hud.update(dt); c.cam.render(c.renderer, c.scene, c.camera);
  const me = c.pl[0], v = c.cam.place(me, tA.set(me.p.x, me.H + .5, me.p.z), c.camera, c.root.clientWidth, c.root.clientHeight); c.hud.place(v[0], v[1]);
}
function togglePause() { if (!ctx) return; ctx.paused = !ctx.paused; ctx.hud.pause(ctx.paused, { resume: togglePause, restart: () => { togglePause(); newMatch(); }, exit: () => ctx.opts.onExit && ctx.opts.onExit() }); }

// ------------------------------------------------------------------ HUD (reuses the basketball HUD styles)
function makeHud(root) {
  const R = el('div', 'cwb-hud cwt-hud', root), board = el('div', 'cwb-board', R);
  const sides = [0, 1].map(i => { const s = el('div', 'cwb-team s' + i, board); const n = el('b', 'nm', s); const sc = el('strong', 'sc', s, '0'); const sv = el('i', 'poss', s); return { n, sc, sv }; });
  const mid = el('div', 'cwb-mid', board); const midT = el('span', '', mid);
  const banner = el('div', 'cwb-banner', R), bT = el('b', '', banner), bS = el('small', '', banner);
  const toast = el('div', 'cwb-toast', R), flash = el('div', 'cwb-flash', R), fb = el('div', 'cwb-release', R), help = el('div', 'cwb-help', R);
  const pauseEl = el('div', 'cwb-pause hidden', R), resEl = el('div', 'cwb-results hidden', R);
  let bT0 = 0, tT = 0, fT = 0, fbT = 0;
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
    setScore() { if (!ctx) return; sides.forEach((x, i) => { x.n.textContent = ctx.pl[i].name + ' · P' + (i + 1); x.sc.textContent = ctx.score[i]; }); midT.textContent = (ctx.pts ? callText() : '') ; },
    banner(t, s, sub = '') { bT.textContent = t; bS.textContent = sub; banner.classList.add('on'); bT0 = s; },
    toast(t, s) { toast.textContent = t; toast.classList.add('on'); tT = s; },
    flash(t, side) { flash.textContent = t; flash.className = 'cwb-flash on s' + side; fT = 1.3; },
    feedback(t, kind) { if (ctx && ctx.opts.prompts === false) return; fb.innerHTML = ''; el('b', kind, fb, t); fb.className = 'cwb-release on'; fbT = .9; },
    place(x, y) { fb.style.left = x + 'px'; fb.style.top = y - 30 + 'px'; },
    update(dt) {
      if ((bT0 -= dt) <= 0) banner.classList.remove('on'); if ((tT -= dt) <= 0) toast.classList.remove('on'); if ((fT -= dt) <= 0) flash.classList.remove('on'); if ((fbT -= dt) <= 0) fb.classList.remove('on');
      if (ctx && ctx.phase !== 'loading') sides.forEach((x, i) => x.sv.classList.toggle('on', server() === i && ctx.phase !== 'over'));
    },
    pause(on, cb) { pauseEl.classList.toggle('hidden', !on); if (!on) return; pauseEl.innerHTML = ''; const p = el('div', 'panel', pauseEl); el('h2', '', p, fmt('paused')); [['resume', cb.resume], ['howToPlay', () => howTo(pauseEl, cb)], ['camera', null], ['restart', cb.restart], ['exit', cb.exit]].forEach(([k, f]) => { const b = el('button', '', p, fmt(k)); b.type = 'button'; if (f) b.onclick = f; else ctx.cam.menuButton(b); }); p.querySelector('button').focus(); },
    results(w, cb) {
      resEl.classList.remove('hidden'); resEl.innerHTML = ''; const p = el('div', 'panel', resEl); el('div', 'kicker', p, fmt('title'));
      el('h1', '', p, fmt('wins', { name: ctx.pl[w].name })); el('p', '', p, `${ctx.pl[0].name} ${fmt('score', { a: ctx.score[0], b: ctx.score[1] })} ${ctx.pl[1].name}`);
      const row = el('div', 'acts', p), armed = performance.now() + 700;
      [['rematch', cb.rematch], ['exit', cb.exit]].forEach(([k, f], i) => { const b = el('button', i ? '' : 'sel', row, fmt(k)); b.type = 'button'; b.onclick = () => { if (performance.now() > armed) f(); }; });
      row.firstChild.focus(); resEl.onkeydown = e => { const bs = [...row.children], i = bs.indexOf(document.activeElement); if (/arrow/i.test(e.key)) { e.preventDefault(); bs[(i + 1) % 2].focus(); bs.forEach(x => x.classList.toggle('sel', x === document.activeElement)); } };
    },
    hideResults() { resEl.classList.add('hidden'); }
  };
  help.textContent = fmt('controls');
  return H;
}
