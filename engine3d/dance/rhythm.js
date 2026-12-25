// Calamity Dance Studio - DANCE BATTLE, the arrow game (v1.28, Aaron's design, 2026-12-12; named "Dance Battle" by Aaron, was "Rhythm Game")
//
//   "Select your character, or characters if two players are playing, the song and the stage. As the song goes you press
//    the arrow keys on the beat - up on beat, down on beat, two keys at a time when it calls for it. Easy: a 10-year-old
//    can pick it up. Hardest: extremely difficult. The dancers freestyle - whatever dance comes up, not the same dance as
//    the other player. Miss a couple: a question mark. Miss a bunch: an exclamation point. Keep missing everything: they
//    stop dancing, fold their arms and look at you. Start hitting again and they dance again. On-screen call-outs only,
//    no voice. Only Aaron's music."
//
//   start(root, { players: [{ id, diff }], stage: { id, url, name }, song: { title, url, bpm?, offset? }, clean, volume,
//                 mute, onExit, onChange })                  1 or 2 players; diff = easy | normal | hard | expert
//   stop(), debug(), debugAdvance(n, dt)
//
// Keys: 1 player - arrow keys or WASD. 2 players - P1 WASD, P2 arrow keys. Both can be changed, with the scroll speed, in rhythmOptions.js. Game pads: pad 1 -> P1, pad 2 -> P2 (d-pad, left stick or face buttons). Touch: the
// four pads under each lane. Esc pauses.
import * as THREE from 'three';
import { meshIndexReady, closeGL } from '../mesh3d.js';
import { AnimGraph, LIB, loadLibrary, loadSource, legIK } from '../animlib.js';
import { buildStage } from '../stage3d.js';
import { PropSet } from '../props3d.js';
import { pixelRatioFor, applyShadows, sportsTier, kitQualityFor } from '../perf.js';
import { setKitQuality } from '../stagekit.js';
import { makeAthlete, loadAthlete, updateGLB, el, stepSecondary } from '../sports/common.js';
import { applyClearance } from './clearance.js';
import { danceListFor } from './studio.js';
import { analyze, buildChart } from './beat.js';
import { loadCharts } from './charter.js';
import { lanesFor, labelsFor, speedFor, keysText, touchFirst, openRhythmOptions, closeRhythmOptions } from './rhythmOptions.js';

const LANES = ['left', 'down', 'up', 'right'], ARROW = ['←', '↓', '↑', '→'];
const LANE_COL = ['#c86bff', '#3ab4ff', '#3cff9a', '#ff4f8a'];
// timing windows (seconds, +-): Easy forgives, Expert does not
const WIN = { easy: [.075, .13, .19], normal: [.055, .105, .15], hard: [.045, .085, .125], expert: [.035, .07, .1] };
const SPEED = { easy: 300, normal: 400, hard: 520, expert: 680 };      // scroll px / s at 1080p height
const JUDGE = ['PERFECT', 'GREAT', 'GOOD'], JCOL = ['#ffe36a', '#6affb4', '#6ad0ff'], JPTS = [300, 200, 100];
// Aaron's miss ladder
const Q_AT = 3, BANG_AT = 7, FOLD_AT = 12, RESUME_HITS = 3;
const STR = { listening: 'Listening to the song…', loading: 'LOADING {name}', ready: 'GET READY', go: 'GO!', miss: 'MISS', combo: 'COMBO',
  paused: 'PAUSED', resume: 'Resume', restart: 'Restart', options: 'Keys & speed', change: 'Change setup', exit: 'Exit', results: 'RESULTS', score: 'Score', acc: 'Accuracy',
  maxCombo: 'Max combo', wins: '{name} WINS', draw: 'DRAW', fc: 'FULL COMBO', p: 'P{n}',
  noSong: 'This song could not be loaded.', diff: { easy: 'EASY', normal: 'NORMAL', hard: 'HARD', expert: 'EXPERT' } };
let S = STR;
const fmt = (k, v = {}) => String(S[k] ?? STR[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');

let ctx = null;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

export function start(root, opts = {}) {
  stop();
  S = Object.assign({}, STR, opts.strings || {});
  root.innerHTML = ''; root.classList.add('cwd-root', 'cwr-root');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatioFor(sportsTier())); applyShadows(renderer, null, sportsTier());   // Aaron: Dance Battle lagged - dance uses the lighter tier
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  root.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07060a');
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, .1, 260);
  setKitQuality(kitQualityFor(sportsTier()));
  // v1.28: the stage's authored props and per-stage rules (props/index.json) apply here too, as in fights - otherwise the
  // studio showed the generic placeholder rocks and slabs the fight stages no longer use
  const stage = buildStage(scene, opts.stage?.url || './assets/bg_forest.jpg', () => { if (ctx) ctx.stageReady = true;
    setTimeout(() => { if (!ctx || ctx.scene !== scene) return; ctx.props = new PropSet(scene, null, 'high'); ctx.props.build(opts.stage?.id || 'forest', stage.kit ? stage.kit.heightAt : undefined, stage).catch(() => {}); }, 0); }, opts.stage?.id || 'forest');
  const spot = new THREE.SpotLight('#fff0dc', 30, 18, .6, .6, 1.4); spot.position.set(0, 7.5, 3.5); spot.target.position.set(0, 1, 0); spot.castShadow = true; scene.add(spot, spot.target);
  const rimA = new THREE.PointLight('#ff3aa5', 14, 9, 1.6), rimB = new THREE.PointLight('#3a8cff', 14, 9, 1.6); rimA.position.set(-2.4, 2.4, -1.6); rimB.position.set(2.4, 2.4, -1.6); scene.add(rimA, rimB);
  applyShadows(renderer, scene, sportsTier());
  const players = (opts.players || [{ id: 'rai', diff: 'normal' }]).slice(0, 2);
  const battle = players.length > 1;
  const P = players.map((pl, i) => {
    const a = makeAthlete(scene, pl.id, i, pl.outfit || null);
    return { i, id: pl.id, diff: WIN[pl.diff] ? pl.diff : 'normal', a, anim: null, list: [], cur: null, slot: 'danceA', nextSwap: 0,
      chart: [], next: 0, score: 0, combo: 0, maxCombo: 0, counts: [0, 0, 0, 0], perfRun: 0, missRun: 0, hitRun: 0, mood: 'dance', fold: 0,
      x: battle ? (i ? 1.15 : -1.15) : 0, held: [false, false, false, false], flash: [0, 0, 0, 0], judge: null, said: {}, total: 0 };
  });
  const overlay = el('canvas', 'cwr-hw', root);
  const ui = el('div', 'cwr-ui', root);
  const top = el('div', 'cwr-top', ui);
  el('div', 'cwr-song', top, '♪ ' + (opts.song ? opts.song.title : '—') + (opts.song?.artist ? ' — ' + opts.song.artist : ''));
  const status = el('div', 'cwr-status', ui, fmt('loading', { name: players.map(p => p.id.toUpperCase()).join(' · ') }));
  const prog = el('div', 'cwr-prog', ui); const progBar = el('i', '', prog);
  const keysEl = el('div', 'cwr-keys', ui);
  P.forEach(p => { p.bubble = el('div', 'cwr-bubble', root); p.call = el('div', 'cwr-call cwr-call' + p.i, root); });
  ctx = { root, renderer, scene, camera, stage, overlay, g: overlay.getContext('2d'), ui, status, progBar, opts, P, battle, t: 0, last: performance.now(), raf: 0,
    phase: 'loading', ac: null, buf: null, src: null, t0: 0, songT: -9, A: null, manual: false, paused: false, endT: 0, lights: true, pads: [] };
  ctx.keysEl = keysEl; readOptions();
  ctx.onKey = e => onKey(e, true); ctx.onKeyUp = e => onKey(e, false); ctx.onResize = () => resize();
  addEventListener('keydown', ctx.onKey, true); addEventListener('keyup', ctx.onKeyUp, true); addEventListener('resize', ctx.onResize);
  if (touchFirst()) { const pb = el('button', 'cwr-tpause', root, 'Ⅱ'); pb.type = 'button'; pb.setAttribute('aria-label', 'Pause'); pb.onclick = () => { const c = ctx; if (!c) return; if (c.phase === 'play') pause(!c.paused); else if (c.phase !== 'results') exit(); }; }
  overlay.addEventListener('pointerdown', onTouch); overlay.addEventListener('pointerup', onTouchUp); overlay.addEventListener('pointercancel', onTouchUp);
  resize();
  const callP = fetch('./assets/dance/callouts.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const songP = opts.song && opts.song.url ? fetch(opts.song.url).then(r => { if (!r.ok) throw new Error('song ' + r.status); return r.arrayBuffer(); }) : Promise.reject(new Error('no song'));
  Promise.all([meshIndexReady, loadLibrary()]).then(() => Promise.all(P.map(p => loadAthlete(p.a)))).then(async () => {
    if (!ctx) return;
    P.forEach(p => {
      p.list = danceListFor(p.id, battle ? 'battle' : 'freestyle');
      p.anim = p.a.noRig ? null : new AnimGraph(p.a.model, 'dance_studio', {});
      if (p.anim) { const g = p.anim, own = { idle: 'idle', danceA: null, danceB: null }; g.base = g.set = own; loadLibrary().then(() => { if (p.anim === g) g.base = g.set = own; }); }   // after AnimGraph's own set lands (else it overwrites ours)
      p.a.model.visible = false;   // shown once the idle has landed, so nobody stands frozen on the bind pose
    });
    // v1.28 (Amber: "characters awkwardly pause at the beginning"): every dance file used to download at once, so the idle
    // and the first dance queued behind ~30 others and both dancers stood still for ~5 s into the song. Now: the idle
    // first, then one opening dance each, then the rest one at a time in the background.
    const idleP = loadSource(LIB.man.clips.idle.src);
    const firstP = Promise.all(P.map(p => { const d = p.list[Math.floor(Math.random() * p.list.length)]; p.first = d ? d[0] : null; const C = d && LIB.man.clips[d[0]]; return C ? loadSource(C.src) : null; }));
    const call = await callP; ctx.calls = prepCalls(call, !!opts.clean);
    status.textContent = fmt('listening');
    const ab = await songP;
    const ac = ctx.ac = new (window.AudioContext || window.webkitAudioContext)();
    ctx.buf = await ac.decodeAudioData(ab);
    await new Promise(r => setTimeout(r, 30));            // let the status paint before the analysis blocks the thread
    if (!ctx) return;
    const mono = mixdown(ctx.buf);
    ctx.A = analyze(mono, ctx.buf.sampleRate, { bpm: opts.song.bpm, offset: opts.song.offset });
    const seed = [...(opts.song.title || 'song')].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
    const made = await loadCharts(opts.song); if (!ctx) return;   // hand-made charts (charter.js) win over the automatic one
    P.forEach(p => { p.chart = made[p.diff] ? made[p.diff].filter(n => n.t < ctx.buf.duration).map(n => ({ t: n.t, lanes: n.lanes.slice() })) : buildChart(ctx.A, p.diff, seed); p.made = !!made[p.diff]; p.chart.forEach(n => n.res = n.lanes.map(() => -1)); p.total = p.chart.reduce((s, n) => s + n.lanes.length, 0); });
    ctx.endT = ctx.buf.duration;
    await idleP; await firstP; if (!ctx) return;
    P.forEach(p => { p.a.model.visible = true; });
    (async () => { for (const p of P) for (const [clip] of p.list) { const C = LIB.man.clips[clip]; if (C) await loadSource(C.src); if (!ctx) return; } })();
    begin();
  }).catch(err => { console.error('[rhythm]', err); if (ctx) { ctx.phase = 'error'; status.textContent = fmt('noSong'); } });
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}
function mixdown(buf) {
  const n = buf.length, out = new Float32Array(n), ch = buf.numberOfChannels;
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] / ch; }
  return out;
}
function prepCalls(j, clean) {
  const ok = x => x && x.text && !(clean && x.mature);
  const good = (j.good || []).filter(ok), bad = (j.bad || []).filter(ok);
  const byWhen = (list, re) => list.filter(x => re.test(x.when || '')).map(x => x.text);
  return {
    c10: byWhen(good, /combo 10\b/), c25: byWhen(good, /combo 25/), c50: byWhen(good, /combo 50/), c100: byWhen(good, /combo 100|full combo/), perf: byWhen(good, /PERFECT/i), clutch: byWhen(good, /back on beat|clutch/i),
    q: byWhen(bad, /few/), bang: byWhen(bad, /bunch/), fold: byWhen(bad, /fold|stops/)
  };
}
function begin() {
  const c = ctx; if (!c) return;
  if (c.ac.state === 'suspended') c.ac.resume();
  const g = c.ac.createGain(); g.gain.value = Math.max(0, Math.min(1, c.opts.volume ?? .7)) * (c.opts.mute ? 0 : 1); g.connect(c.ac.destination); c.gain = g;
  const src = c.ac.createBufferSource(); src.buffer = c.buf; src.connect(g);
  const lead = 3.2;                                       // count-in before the music
  c.t0 = c.ac.currentTime + lead; src.start(c.t0); c.src = src;
  c.lat = (c.ac.outputLatency || c.ac.baseLatency || 0);   // what the speakers lag behind the clock
  c.phase = 'play'; c.status.textContent = '';
  c.P.forEach(p => { p.nextSwap = 0; playRandom(p); });
}
export function stop() {
  if (!ctx) return;
  ctx.optsOpen = false; closeRhythmOptions();
  cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKey, true); removeEventListener('keyup', ctx.onKeyUp, true); removeEventListener('resize', ctx.onResize);
  try { ctx.src && ctx.src.stop(); } catch (e) {}
  try { ctx.ac && ctx.ac.close(); } catch (e) {}
  if (ctx.props) ctx.props.dispose();
  if (ctx.stage && ctx.stage.dispose) ctx.stage.dispose();
  closeGL(ctx.renderer, ctx.scene); ctx.root.innerHTML = ''; ctx.root.classList.remove('cwd-root', 'cwr-root');
  ctx = null;
}
export const debug = () => ctx;
// QA: step the game clock by hand (the song clock is replaced by ctx.songT while manual)
export function debugAdvance(n = 1, dt = 1 / 30) { if (!ctx) return; ctx.manual = true; for (let i = 0; i < n; i++) frame(dt, i === n - 1); }
export function debugPress(player, lane, down = true) { if (ctx) press(ctx.P[player], lane, down); }

function resize() {
  const c = ctx, w = c.root.clientWidth || innerWidth, h = c.root.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, 2, pixelRatioFor(sportsTier()) + .25);
  c.renderer.setSize(w, h, false); c.renderer.domElement.style.width = '100%'; c.renderer.domElement.style.height = '100%';
  c.camera.aspect = w / h; c.camera.fov = w / h < 1 ? 60 : 38; c.camera.updateProjectionMatrix();
  c.overlay.width = Math.round(w * dpr); c.overlay.height = Math.round(h * dpr); c.W = w; c.H = h; c.dpr = dpr;
}
// ------------------------------------------------------------------ input
function readOptions() {
  const c = ctx; c.keymaps = lanesFor(c.battle); c.keysEl.textContent = keysText(c.battle);
  c.P.forEach(p => { p.speed = speedFor(c.battle, p.i); p.labels = labelsFor(c.battle, p.i); p.held.fill(false); });
}
function options() {   // from the pause menu; the song stays paused underneath
  const c = ctx; c.optsOpen = true;
  openRhythmOptions(c.root, { players: c.P.length, onClose: () => { if (ctx !== c || !c.optsOpen) return; c.optsOpen = false; readOptions(); } });
}
function onKey(e, down) {
  const c = ctx; if (!c || c.optsOpen) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (down && k === 'escape') { e.preventDefault(); e.stopImmediatePropagation();   // the menus' own Esc used to run too and throw the player out to the main menu
    if (c.phase === 'play') pause(!c.paused); else if (c.phase !== 'results') exit(); return; }
  let p = null, lane;
  c.keymaps.forEach((m, i) => { if (Object.hasOwn(m, k)) { lane = m[k]; p = c.P[i]; } });
  if (lane == null || !p) return;
  e.preventDefault(); if (e.repeat) return;
  press(p, lane, down);
}
function onTouch(e) {
  const c = ctx; if (!c || c.phase !== 'play') return;
  const hit = c.pads.find(r => e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h);
  if (hit) { (c.touch || (c.touch = {}))[e.pointerId] = hit; press(c.P[hit.p], hit.lane, true); }
}
function onTouchUp(e) { const c = ctx; const h = c && c.touch && c.touch[e.pointerId]; if (h) { press(c.P[h.p], h.lane, false); delete c.touch[e.pointerId]; } }
function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let n = 0;
  for (const gp of pads) {
    if (!gp || !gp.connected) continue; const p = ctx.P[ctx.battle ? n : 0]; n++; if (!p) continue;
    // d-pad, left stick, or the face buttons laid out like the arrows (X/□ ←, A/✕ ↓, Y/△ ↑, B/○ →) - any controller the
    // browser reads (Xbox, PlayStation, Switch Pro, most USB / Bluetooth pads plugged into the computer or phone)
    const b = gp.buttons, on = i => !!(b[i] && b[i].pressed), ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const st = [on(14) || on(2) || ax < -.5, on(13) || on(0) || ay > .5, on(12) || on(3) || ay < -.5, on(15) || on(1) || ax > .5];
    p.padPrev = p.padPrev || [false, false, false, false];
    st.forEach((on, l) => { if (on !== p.padPrev[l]) press(p, l, on); }); p.padPrev = st;
    if (b[9] && b[9].pressed && !p.startPrev && ctx.phase === 'play') pause(!ctx.paused); p.startPrev = !!(b[9] && b[9].pressed);
  }
}
function songTime() { const c = ctx; return c.manual ? c.songT : (c.ac ? c.ac.currentTime - c.t0 - c.lat : -9); }
function press(p, lane, down) {
  const c = ctx; if (!c || c.phase !== 'play' || c.paused) return;
  p.held[lane] = down; if (!down) return;
  p.flash[lane] = 1;
  const t = songTime(), W = WIN[p.diff];
  // the earliest unjudged arrow in this lane inside the GOOD window
  for (let i = p.next; i < p.chart.length; i++) {
    const n = p.chart[i]; if (n.t - t > W[2]) break;
    const li = n.lanes.indexOf(lane); if (li < 0 || n.res[li] >= 0) continue;
    const d = Math.abs(n.t - t); if (d > W[2]) continue;
    const j = d <= W[0] ? 0 : d <= W[1] ? 1 : 2;
    n.res[li] = j; judge(p, j, n);
    return;
  }
  // a press with nothing there is not punished (mashing just gets nothing)
}
function judge(p, j, n) {
  const c = ctx;
  if (j < 3) {
    p.counts[j]++; p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo);
    p.score += Math.round(JPTS[j] * (1 + Math.min(p.combo, 100) / 200));
    p.hitRun++; p.missRun = 0; p.perfRun = j === 0 ? p.perfRun + 1 : 0;
    if (p.mood !== 'dance' && p.hitRun >= RESUME_HITS) { const was = p.mood; setMood(p, 'dance'); if (was === 'fold' || was === 'bang') say(p, pick(c.calls.clutch), 'good'); }
    if (p.combo === 10) say(p, pick(c.calls.c10), 'good');
    else if (p.combo === 25) say(p, pick(c.calls.c25), 'good');
    else if (p.combo === 50) say(p, pick(c.calls.c50), 'good');
    else if (p.combo === 100) say(p, pick(c.calls.c100), 'good');
    else if (p.perfRun === 4 || (p.perfRun > 4 && p.perfRun % 12 === 0)) say(p, pick(c.calls.perf), 'good');
  } else {
    p.counts[3]++; p.combo = 0; p.perfRun = 0; p.hitRun = 0; p.missRun++;
    if (p.missRun === Q_AT) { if (p.mood === 'dance') setMood(p, 'q'); say(p, pick(c.calls.q), 'bad'); }
    else if (p.missRun === BANG_AT) { if (p.mood !== 'fold') setMood(p, 'bang'); say(p, pick(c.calls.bang), 'bad'); }
    else if (p.missRun === FOLD_AT) { setMood(p, 'fold'); say(p, pick(c.calls.fold), 'bad'); }
  }
  p.judge = { j, t: 0 };
}
function pick(list) { return list && list.length ? list[Math.floor(Math.random() * list.length)] : ''; }
function say(p, text, kind) { if (!text) return; p.call.textContent = text; p.call.className = `cwr-call cwr-call${p.i} ${kind} on`; clearTimeout(p.callT); p.callT = setTimeout(() => p.call && p.call.classList.remove('on'), 1500); }
function setMood(p, m) {
  p.mood = m;
  p.bubble.textContent = m === 'q' ? '?' : m === 'bang' ? '!' : m === 'fold' ? '…' : '';
  p.bubble.className = 'cwr-bubble' + (m === 'dance' ? '' : ' on ' + m);
  if (m === 'dance') playRandom(p);
}
function pause(on) {
  const c = ctx; c.paused = on;
  if (on) { c.ac && c.ac.suspend(); showMenu([['resume', () => pause(false)], ['options', options], ['restart', restart], ['change', change], ['exit', exit]], fmt('paused')); }
  else { c.ac && c.ac.resume(); hideMenu(); }
}
function showMenu(items, title, extra) {
  hideMenu(); const m = el('div', 'cwr-menu', ctx.root); el('h2', '', m, title); if (extra) m.appendChild(extra);
  items.forEach(([k, fn], i) => { const b = el('button', i ? '' : 'primary', m, fmt(k)); b.type = 'button'; b.onclick = fn; if (!i) setTimeout(() => b.focus(), 0); });
  ctx.menu = m;
}
function hideMenu() { if (ctx && ctx.menu) { ctx.menu.remove(); ctx.menu = null; } }
function restart() { const root = ctx.root, o = ctx.opts; start(root, o); }
function change() { const cb = ctx && ctx.opts.onChange; stop(); cb && cb(); }
function exit() { const cb = ctx && ctx.opts.onExit; stop(); cb && cb(); }
// ------------------------------------------------------------------ dancing
function playRandom(p) {
  if (!p.anim || !p.list.length) return;
  // only takes that have finished loading (the rest arrive in the background); the opening one was loaded up front
  const ready = p.list.filter(d => { const C = LIB.man.clips[d[0]]; return C && LIB.src.has(C.src); });
  const pool = ready.filter(d => d[0] !== p.cur), first = p.first && ready.find(d => d[0] === p.first);
  const d = first || pool[Math.floor(Math.random() * pool.length)] || ready[0]; p.first = null;
  if (!d) { p.cur = null; p.nextSwap = Math.max(0, songTime()) + 1; return; }   // nothing loaded yet: the idle keeps going
  p.slot = p.slot === 'danceA' ? 'danceB' : 'danceA'; p.anim.base[p.slot] = d[0]; p.cur = d[0];
  // a new dance every 4 or 8 bars, landing on a bar line (on the beat when the song gives one)
  const A = ctx.A, t = Math.max(0, songTime());
  if (A) { const bar = A.period * 4, k = Math.floor((t - A.offset) / bar) + (Math.random() < .5 ? 4 : 8); p.nextSwap = A.offset + k * bar; } else p.nextSwap = t + 12;
}
const fakeF = { state: 'stand', t: 0, mf: 0, vx: 0, vz: 0, H: 1.7 };
function poseDancer(p, dt) {
  const a = p.a; if (!a.ready) return;
  const camYaw = Math.atan2(ctx.camera.position.x - p.x, ctx.camera.position.z);
  p.fold += ((p.mood === 'fold' ? 1 : 0) - p.fold) * Math.min(1, dt * 5);
  a.model.position.set(p.x, 0, 0); a.model.rotation.y = p.fold > .01 ? camYaw * p.fold : 0; a.model.updateMatrixWorld(true);
  if (!p.anim) { updateGLB(a.model); return; }
  const dancing = p.mood !== 'fold' && ctx.phase !== 'loading';
  const st = dancing && p.cur ? p.slot : 'idle';
  fakeF.H = a.H; p.anim.update(fakeF, dt, null, { state: st, rate: 1, curl: 'relaxed', idleWhileLoading: true });
  // v1.28 (Amber: "they shouldn't randomly stop moving mid-battle"): a take that doesn't loop used to hold its last frame
  // until the next 4-8 bar swap. When it is about to run out, the next take crossfades in instead.
  if (dancing && p.cur) { const c = p.anim.clipFor(p.slot, fakeF);
    if (c && !c.C.loop) { const r0 = c.C.range ? c.C.range[0] : 0, r1 = c.C.range ? Math.min(c.clip.duration, c.C.range[1]) : c.clip.duration;
      if (p.anim.clock >= (r1 - r0) - .25) playRandom(p); } }
  if (p.fold > .02) foldArms(a, p.fold);
  if (dancing && p.cur) applyClearance(a.model, p.id, p.cur);   // forearm clearance (v1.28.5 Michelle; v1.28.19 every dancer)
  stepSecondary(a, dt);   // v1.28 hair / cloth follow-through while dancing
}
// "Stop dancing and fold their arms" - two-bone IK puts each hand on the opposite upper arm, elbows out, over the idle
function foldArms(a, w) {
  const G = a.model.userData.glb, J = G && G.T && G.T.J; if (!J || !J.uaL || !J.faL || !J.handL || !J.uaR || !J.faR || !J.handR) return;
  const m = a.model, q = m.getWorldQuaternion(new THREE.Quaternion());
  const fwd = _v.set(0, 0, 1).applyQuaternion(q), right = _w.set(-1, 0, 0).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0);
  const shL = J.uaL.getWorldPosition(new THREE.Vector3()), shR = J.uaR.getWorldPosition(new THREE.Vector3()), mid = shL.clone().add(shR).multiplyScalar(.5);
  const sw = shL.distanceTo(shR), H = a.H || 1.7;
  for (const [s, other, sgn] of [['R', shL, 1], ['L', shR, -1]]) {
    const hand = J['hand' + s].getWorldPosition(new THREE.Vector3());
    // the hand tucks against the far arm, a little below the shoulder, in front of the chest (right arm on top)
    const T = mid.clone().addScaledVector(right, -sgn * sw * .42).addScaledVector(up, -H * (s === 'R' ? .12 : .15)).addScaledVector(fwd, H * (s === 'R' ? .13 : .1));
    T.lerp(hand, 1 - w);
    const bend = right.clone().multiplyScalar(sgn).addScaledVector(up, -.6).addScaledVector(fwd, -.3).normalize();
    legIK(J['ua' + s], J['fa' + s], J['hand' + s], T, bend);
  }
  m.updateMatrixWorld(true);
}
// ------------------------------------------------------------------ loop
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.manual) return;
  frame(dt, true);
}
function frame(dt, draw) {
  const c = ctx; if (!c) return;
  if (c.paused) { if (draw) drawHighway(); return; }
  c.t += dt;
  if (c.manual && c.phase === 'play') c.songT += dt;
  pollPads();
  const t = songTime();
  if (c.phase === 'play') {
    // misses: arrows that slid past the GOOD window
    for (const p of c.P) {
      const W = WIN[p.diff];
      while (p.next < p.chart.length) {
        const n = p.chart[p.next];
        if (n.res.every(r => r >= 0)) { p.next++; continue; }
        if (t - n.t > W[2]) { n.res.forEach((r, li) => { if (r < 0) { n.res[li] = 3; judge(p, 3, n); } }); p.next++; continue; }
        break;
      }
      if (p.mood !== 'fold' && p.cur && c.A && t >= p.nextSwap) playRandom(p);
      if (p.judge) p.judge.t += dt;
      p.flash = p.flash.map(f => Math.max(0, f - dt * 6));
    }
    c.progBar.style.width = Math.max(0, Math.min(100, t / c.endT * 100)) + '%';
    if (t > c.endT + .4) results();
  }
  for (const p of c.P) poseDancer(p, dt);
  if (c.lights) { const h = (c.t * .05) % 1, [A, B] = c.scene.children.filter(o => o.isPointLight); if (A) A.color.setHSL(h, .8, .55); if (B) B.color.setHSL((h + .5) % 1, .8, .55); }
  c.stage && c.stage.update && c.stage.update(dt, c.t);
  updateCamera(dt);
  if (draw) { c.renderer.render(c.scene, c.camera); drawHighway(); placeBubbles(); }
}
function updateCamera(dt) {
  const c = ctx, H = Math.max(...c.P.map(p => p.a.H || 1.7)), cam = c.camera, port = c.W / c.H < 1;
  c.orb = (c.orb || 0) + dt * .12;
  const dist = (c.battle ? 6 : 4.6) * H / 1.7 * (port ? 1.5 : 1), yaw = Math.sin(c.orb) * .22, lookY = H * .55;
  // the dancers stand in the half of the screen the arrows do not use
  const lookX = c.battle ? 0 : (port ? 0 : -.75 * H / 1.7);
  const want = _u.set(lookX + Math.sin(yaw) * dist, lookY + .35, Math.cos(yaw) * dist);
  if (!c.camInit) { cam.position.copy(want); c.camInit = true; } else cam.position.lerp(want, Math.min(1, dt * 3));
  cam.lookAt(lookX, lookY, 0);
}
function placeBubbles() {
  const c = ctx;
  for (const p of c.P) {
    const G = p.a.model.userData.glb, hb = G && G.B && G.B.head;
    const v = hb ? hb.getWorldPosition(_v) : _v.set(p.x, p.a.H || 1.7, 0);
    v.y += (p.a.H || 1.7) * .16; v.project(c.camera);
    const x = (v.x * .5 + .5) * c.W, y = (-v.y * .5 + .5) * c.H;
    p.bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}
// ------------------------------------------------------------------ the arrow highway (2D canvas over the 3D stage)
function lanesRect(p) {
  const c = ctx, W = c.W, H = c.H, port = W / H < 1;
  const lw = Math.min(port ? W / (c.battle ? 9 : 5.2) : W / (c.battle ? 15 : 11), 86), w = lw * 4;
  const x = c.battle ? (p.i ? W - w - W * .04 : W * .04) : (port ? (W - w) / 2 : W * .07);
  return { x, w, lw, top: H * .14, bottom: H * (port ? .7 : .95) };
}
function drawArrow(g, cx, cy, s, lane, col, alpha, outline) {
  g.save(); g.translate(cx, cy); g.rotate([Math.PI / 2, 0, Math.PI, -Math.PI / 2][lane]); g.globalAlpha = alpha;
  g.beginPath(); g.moveTo(0, s * .5); g.lineTo(-s * .5, 0); g.lineTo(-s * .2, 0); g.lineTo(-s * .2, -s * .5); g.lineTo(s * .2, -s * .5); g.lineTo(s * .2, 0); g.lineTo(s * .5, 0); g.closePath();
  if (outline) { g.lineWidth = s * .08; g.strokeStyle = col; g.stroke(); }
  else { const gr = g.createLinearGradient(0, -s * .5, 0, s * .5); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, col); gr.addColorStop(1, col); g.fillStyle = gr; g.fill(); g.lineWidth = s * .05; g.strokeStyle = 'rgba(0,0,0,.65)'; g.stroke(); }
  g.restore();
}
function drawHighway() {
  const c = ctx, g = c.g, dpr = c.dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, c.W, c.H);
  if (c.phase === 'loading' || c.phase === 'error') return;
  const t = songTime(); c.pads = [];
  for (const p of c.P) {
    const R = lanesRect(p), sp = SPEED[p.diff] * p.speed * c.H / 1080, rec = R.top + R.lw * .55, s = R.lw * .82;
    g.fillStyle = 'rgba(6,4,12,.55)'; g.fillRect(R.x - 6, R.top - R.lw * .1, R.w + 12, R.bottom - R.top + R.lw * .2);
    // receptors
    for (let l = 0; l < 4; l++) {
      const cx = R.x + R.lw * (l + .5);
      drawArrow(g, cx, rec, s * (1 + p.flash[l] * .12), l, p.held[l] ? '#fff' : 'rgba(255,255,255,.55)', .9, true);
      if (p.flash[l] > 0) { g.globalAlpha = p.flash[l] * .5; g.fillStyle = LANE_COL[l]; g.beginPath(); g.arc(cx, rec, s * .62, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (p.labels) { const tx = p.labels[l]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(s * (tx.length > 2 ? .2 : .34))}px system-ui, sans-serif`; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(tx, cx, rec); g.fillStyle = '#fff'; g.fillText(tx, cx, rec); g.textBaseline = 'alphabetic'; }
      c.pads.push({ p: p.i, lane: l, x: R.x + R.lw * l, y: rec - R.lw * .6, w: R.lw, h: R.bottom - rec + R.lw * .6 });
    }
    // arrows on their way up
    for (let i = p.next; i < p.chart.length; i++) {
      const n = p.chart[i], y = rec + (n.t - t) * sp; if (y > R.bottom + s) break;
      n.lanes.forEach((l, li) => { if (n.res[li] >= 0 && n.res[li] < 3) return; drawArrow(g, R.x + R.lw * (l + .5), y, s, l, LANE_COL[l], n.res[li] === 3 ? .35 : 1, false); });
      if (n.lanes.length > 1 && n.res.every(r => r < 0)) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(R.x + R.lw * (n.lanes[0] + .5), y); g.lineTo(R.x + R.lw * (n.lanes.at(-1) + .5), y); g.stroke(); }
    }
    // count-in
    if (t < 0 && t > -3.2) { g.font = `900 ${Math.round(R.lw * 1.1)}px Cinzel, Georgia, serif`; g.textAlign = 'center'; g.fillStyle = '#ffd56a'; g.fillText(t < -2.2 ? '3' : t < -1.2 ? '2' : t < -.3 ? '1' : fmt('go'), R.x + R.w / 2, R.top + (R.bottom - R.top) * .45); }
    // judgement + combo
    if (p.judge && p.judge.t < .6) {
      const j = p.judge.j, a = 1 - Math.max(0, p.judge.t - .35) / .25, sc = 1 + Math.max(0, .12 - p.judge.t) * 2;
      g.globalAlpha = a; g.textAlign = 'center'; g.font = `900 ${Math.round(R.lw * .5 * sc)}px Cinzel, Georgia, serif`; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.8)';
      const txt = j < 3 ? JUDGE[j] : fmt('miss'), y = R.top + (R.bottom - R.top) * .42;
      g.strokeText(txt, R.x + R.w / 2, y); g.fillStyle = j < 3 ? JCOL[j] : '#ff4a4a'; g.fillText(txt, R.x + R.w / 2, y); g.globalAlpha = 1;
    }
    if (p.combo >= 5) { g.textAlign = 'center'; g.font = `800 ${Math.round(R.lw * .42)}px Cinzel, Georgia, serif`; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; const txt = `${p.combo} ${fmt('combo')}`, y = R.top + (R.bottom - R.top) * .52; g.strokeText(txt, R.x + R.w / 2, y); g.fillStyle = '#fff'; g.fillText(txt, R.x + R.w / 2, y); }
    // player tag, difficulty and score
    g.textAlign = 'left'; g.font = `700 ${Math.max(11, Math.round(R.lw * .22))}px system-ui, sans-serif`; g.fillStyle = '#ffd56a';
    g.fillText(`${c.battle ? fmt('p', { n: p.i + 1 }) + ' · ' : ''}${p.id.toUpperCase().replace(/_.*/, '')} · ${S.diff[p.diff] || p.diff}`, R.x, R.top - R.lw * .25);
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(String(p.score).padStart(7, '0'), R.x + R.w, R.top - R.lw * .25);
  }
}
// ------------------------------------------------------------------ results
function grade(p) { const acc = accuracy(p); return p.counts[3] === 0 && p.total ? 'S+' : acc >= 95 ? 'S' : acc >= 88 ? 'A' : acc >= 78 ? 'B' : acc >= 65 ? 'C' : 'D'; }
function accuracy(p) { return p.total ? Math.round((p.counts[0] * 100 + p.counts[1] * 70 + p.counts[2] * 40) / p.total * 10) / 10 : 0; }
function results() {
  const c = ctx; if (c.phase === 'results') return; c.phase = 'results';
  const box = document.createElement('div'); box.className = 'cwr-res';
  c.P.forEach(p => {
    const d = el('div', 'cwr-card', box); el('b', 'g', d, grade(p)); el('h3', '', d, `${c.battle ? fmt('p', { n: p.i + 1 }) + ' · ' : ''}${p.id.toUpperCase().replace(/_.*/, '')} · ${S.diff[p.diff]}`);
    el('div', '', d, `${fmt('score')}: ${p.score}`); el('div', '', d, `${fmt('acc')}: ${accuracy(p)}%`); el('div', '', d, `${fmt('maxCombo')}: ${p.maxCombo}${p.counts[3] === 0 ? ' · ' + fmt('fc') : ''}`);
    el('div', 'cnt', d, `${JUDGE.map((j, i) => j + ' ' + p.counts[i]).join(' · ')} · ${fmt('miss')} ${p.counts[3]}`);
    if (p.counts[3] === 0 && p.total) say(p, pick(c.calls.c100), 'good');
  });
  let title = fmt('results');
  if (c.battle) { const [a, b] = c.P; title = a.score === b.score ? fmt('draw') : fmt('wins', { name: (a.score > b.score ? a : b).id.toUpperCase().replace(/_.*/, '') }); }
  try { c.opts.onResult && c.opts.onResult({ battle: !!c.battle, ids: c.P.map(p => p.id), scores: c.P.map(p => p.score), grades: c.P.map(p => grade(p)) }); } catch (e) { console.error('[rhythm result]', e); }   // v1.28 unlocks
  showMenu([['restart', restart], ['change', change], ['exit', exit]], title, box);
}
