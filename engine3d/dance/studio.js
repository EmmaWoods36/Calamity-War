// Calamity Dance Studio (v1.19) - FREESTYLE: one dancer on a battle stage, any of the downloaded dance takes, the
// player's choice of music. Everything here is presentation: no score, no rules (the rhythm GAME mode is waiting on
// Aaron's design and songs and is labelled as such on the hub).
//
//   start(root, { dancer, stage: { id, url, name }, song: { title, url } | null, strings, onExit, onChange })
//   stop()
//   debug()                       -> the live context (QA)
//   debugAdvance(n, dt)           -> step n frames of dt seconds and draw once (clock-stepped capture)
//
// Canon rules kept here (Amber, 2026-12-11):
//   - dances that are suggestive play only for confirmed adult women (sports_celebrate.adultOnly in the library)
//   - the capoeira pack is Nico's only; magic / spell clips are Semuda's and are not dances anyway
import * as THREE from 'three';
import { pixelRatioFor, applyShadows, sportsTier, kitQualityFor } from '../perf.js';
import { setKitQuality } from '../stagekit.js';
import { meshIndexReady, closeGL } from '../mesh3d.js';
import { AnimGraph, LIB, loadLibrary, loadSource } from '../animlib.js';
import { buildStage } from '../stage3d.js';
import { PropSet } from '../props3d.js';
import { makeAthlete, loadAthlete, updateGLB, el, stepSecondary } from '../sports/common.js';
import { fixLooseSemudaDanceCross } from './semudaDanceClearance.js';
import { applyClearance } from './clearance.js';

// the catalogue: [clip, label, group]. Groups are just for the picker.
const DANCES = [
  ['hip_hop_dancing', 'Hip-Hop 1', 'Hip-Hop'], ['hip_hop_dancing_1', 'Hip-Hop 2', 'Hip-Hop'], ['hip_hop_dancing_2', 'Hip-Hop 3', 'Hip-Hop'],
  ['hip_hop_dancing_3', 'Hip-Hop 4', 'Hip-Hop'], ['hip_hop_dancing_4', 'Hip-Hop 5', 'Hip-Hop'], ['hip_hop_dancing_5', 'Hip-Hop 6', 'Hip-Hop'],
  ['dance_hip_hop_dancing_6', 'Hip-Hop 7', 'Hip-Hop'], ['dance_house_dancing', 'House', 'Hip-Hop'], ['dance_shuffling', 'Shuffle', 'Hip-Hop'],
  ['dance_bboy_hip_hop_move', 'B-Boy Groove', 'Breaking'], ['dance_bboy_uprock_start', 'Uprock Start', 'Breaking'], ['dance_brooklyn_uprock', 'Brooklyn Uprock', 'Breaking'],
  ['dance_breakdance_uprock_var_1', 'Uprock 2', 'Breaking'], ['dance_breakdance_uprock_var_2', 'Uprock 3', 'Breaking'], ['dance_breakdance_1990', 'Breakdance 1990', 'Breaking'],
  ['dance_flair', 'Flair', 'Breaking'], ['dance_breakdance_freeze_var_2', 'Freeze', 'Breaking'], ['dance_breakdance_freeze_var_3', 'Freeze 2', 'Breaking'],
  ['dance_breakdance_ending_1', 'Breakdance Ending', 'Breaking'],
  ['dance_footwork_1', 'Footwork', 'Breaking'], ['dance_footwork_3', 'Footwork 2', 'Breaking'], ['dance_swipes', 'Swipes', 'Breaking'], ['dance_freeze_1', 'Freeze 3', 'Breaking'],
  ['dance_freeze_4', 'Freeze 4', 'Breaking'], ['dance_freezes', 'Freeze Combo', 'Breaking'], ['dance_throwdown_2', 'Throwdown', 'Breaking'], ['dance_throwdown_3', 'Throwdown 2', 'Breaking'],
  ['dancing', 'Party Dance', 'Party'], ['silly_dancing', 'Silly Dance', 'Party'], ['silly_dancing_1', 'Silly Dance 2', 'Party'], ['dance_silly_dancing_2', 'Silly Dance 3', 'Party'],
  ['dance_thriller_part_3', 'Thriller', 'Party'], ['excited', 'Hype', 'Party'], ['joyful_jump_1', 'Joy Jump', 'Party'],
  ['dance_northern_soul_spin', 'Northern Soul Spin', 'Classic'], ['dance_swing_dancing', 'Swing', 'Classic'], ['rumba_dancing', 'Rumba', 'Classic'], ['salsa_dancing', 'Salsa', 'Classic'],
  ['dancing_twerk', 'Twerk', 'Party'],
  // Nico only (his capoeira pack)
  ['nico_capoeira', 'Capoeira', 'Capoeira'], ['nico_capoeira_2', 'Capoeira 2', 'Capoeira'], ['nico_capoeira_3', 'Capoeira 3', 'Capoeira'],
  ['nico_ginga_variation_1', 'Ginga', 'Capoeira'], ['nico_ginga_variation_2', 'Ginga 2', 'Capoeira'], ['nico_au', 'Aú', 'Capoeira'], ['nico_meia_lua_de_frente', 'Meia Lua', 'Capoeira']
];
const NICO_ONLY = /^nico_/;
const STR_EN = { title: 'CALAMITY DANCE STUDIO', mode: 'FREESTYLE', loading: 'LOADING {name}', noMusic: 'No music', autoMix: 'Auto mix', speed: 'Speed',
  cam: 'Camera', camOrbit: 'Orbit', camFront: 'Front', camClose: 'Close', camFree: 'Free (drag)', hide: 'Hide UI (H)', change: 'Change setup', exit: 'Exit',
  lights: 'Stage lights', pick: 'Pick a dance', keys: '1–9 dances · Space random · C camera · H hide · Esc exit', nowPlaying: 'NOW PLAYING', idle: 'Waiting for a dance' };
let S = STR_EN;
const fmt = (k, v = {}) => String(S[k] || STR_EN[k] || k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');

let ctx = null;
// Twerk rules (Aaron 2026-12-12, inside Amber's canon rule): in a dance BATTLE only the confirmed adult women twerk; in
// FREESTYLE any confirmed adult can. Never anyone under 18 or with an unconfirmed age.
export function danceListFor(id, mode = 'freestyle') {
  const adult = (LIB.man.sets.sports_celebrate || {}).adultOnly || { clips: ['dancing_twerk'], ids: [] };
  const may = adult.ids.includes(id) || (mode !== 'battle' && (adult.menIds || []).includes(id));
  return DANCES.filter(([clip]) => LIB.man.clips[clip] && (!NICO_ONLY.test(clip) || id === 'nico') && (!adult.clips.includes(clip) || may));
}
export { DANCES };
export function start(root, opts = {}) {
  stop();
  S = Object.assign({}, STR_EN, opts.strings || {});
  root.innerHTML = ''; root.classList.add('cwd-root');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(pixelRatioFor(sportsTier())); applyShadows(renderer, null, sportsTier());
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  root.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07060a');
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, .1, 260);
  setKitQuality(kitQualityFor(sportsTier()));   // v1.27.12 (Aaron: Freestyle lagged) lighter grass / rocks on the dance stage; fights set their own
  // v1.28: the stage's authored props and per-stage rules (props/index.json) apply here too, as in fights - otherwise the
  // studio showed the generic placeholder rocks and slabs the fight stages no longer use
  const stage = buildStage(scene, opts.stage?.url || './assets/bg_forest.jpg', () => { if (ctx) ctx.stageReady = true;
    setTimeout(() => { if (!ctx || ctx.scene !== scene) return; ctx.props = new PropSet(scene, null, 'high'); ctx.props.build(opts.stage?.id || 'forest', stage.kit ? stage.kit.heightAt : undefined, stage).catch(() => {}); }, 0); }, opts.stage?.id || 'forest');
  // show lights: a warm key spot on the dancer and two coloured rims that can drift (Stage lights toggle)
  const spot = new THREE.SpotLight('#fff0dc', 30, 18, .5, .6, 1.4); spot.position.set(0, 7.5, 3.5); spot.target.position.set(0, 1, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
  scene.add(spot, spot.target);
  const rimA = new THREE.PointLight('#ff3aa5', 14, 9, 1.6), rimB = new THREE.PointLight('#3a8cff', 14, 9, 1.6); rimA.position.set(-2.4, 2.4, -1.6); rimB.position.set(2.4, 2.4, -1.6); scene.add(rimA, rimB);
  applyShadows(renderer, scene, sportsTier());   // stage + spot shadow maps sized for the tier
  const dancer = makeAthlete(scene, opts.dancer || 'rai', 0, opts.outfit || null);   // outfit: an alternate model id (Semuda's ponytail)
  const ui = buildUI(root, opts);
  ctx = { root, renderer, scene, camera, stage, dancer, ui, opts, t: 0, last: performance.now(), raf: 0, stageReady: false, anim: null, list: [], cur: null, slot: 'danceA', el: 0, dur: 0,
    speed: 1, autoMix: false, cam: 'orbit', camYaw: 0, camPitch: .12, camDist: 4.6, drag: null, lights: true, hidden: false, audio: null, manual: false, played: [] };
  // music: Aaron's list or the player's own file; none is fine too
  if (opts.song && opts.song.url) { const a = new Audio(opts.song.url); a.loop = true; a.volume = Math.max(0, Math.min(1, opts.volume ?? .7)) * (opts.mute ? 0 : 1); a.play().catch(() => {}); ctx.audio = a; }
  ctx.onKey = e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { e.preventDefault(); exit(); return; }
    if (k === 'h') { setHidden(!ctx.hidden); return; }
    if (k === 'c') { const order = ['orbit', 'front', 'close', 'free']; setCam(order[(order.indexOf(ctx.cam) + 1) % order.length]); return; }
    if (k === ' ') { e.preventDefault(); playRandom(); return; }
    if (/^[1-9]$/.test(k)) { const d = ctx.list[+k - 1]; if (d) play(d[0]); }
  };
  ctx.onResize = () => resize();
  addEventListener('keydown', ctx.onKey, true); addEventListener('resize', ctx.onResize);
  wirePointer(renderer.domElement);
  resize();
  ui.status.textContent = fmt('loading', { name: dancer.name });
  Promise.all([meshIndexReady, loadLibrary()]).then(() => loadAthlete(dancer)).then(() => {
    if (!ctx) return;
    ctx.list = danceListFor(dancer.id);
    ctx.anim = dancer.noRig ? null : new AnimGraph(dancer.model, 'dance_studio', {});
    // the dance set replaces the fighter set; AnimGraph fills its own set in a loadLibrary().then, so ours goes in after it
    // (assigning it straight away was overwritten a microtask later: the dancer stood still on the select pose)
    const own = { idle: 'idle', danceA: null, danceB: null };
    if (ctx.anim) { const g = ctx.anim; g.base = g.set = own; loadLibrary().then(() => { if (ctx && ctx.anim === g) { own.danceA = own.danceA || (g.base && g.base.danceA) || null; g.base = g.set = own; } }); }
    // v1.28 (Amber: "they should always be moving"): the idle first (the dancer appears when it has landed), then every
    // take one at a time in the background - all at once used to bury the idle and the dancer stood still for seconds
    dancer.model.visible = false;
    const list = ctx.list;
    loadSource(LIB.man.clips.idle.src).then(() => { if (!ctx || ctx.dancer !== dancer) return; dancer.model.visible = true;
      (async () => { for (const [clip] of list) { const C = LIB.man.clips[clip]; if (C) await loadSource(C.src); if (!ctx || ctx.dancer !== dancer) return; } })(); });
    fillDances(); ui.status.textContent = fmt('idle');
    if (opts.autoStart) play(opts.autoStart);
  });
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}
export function stop() {
  if (!ctx) return;
  cancelAnimationFrame(ctx.raf);
  removeEventListener('keydown', ctx.onKey, true); removeEventListener('resize', ctx.onResize);
  if (ctx.audio) { ctx.audio.pause(); ctx.audio.src = ''; }
  if (ctx.props) ctx.props.dispose();
  if (ctx.stage && ctx.stage.dispose) ctx.stage.dispose();
  closeGL(ctx.renderer, ctx.scene); ctx.root.innerHTML = ''; ctx.root.classList.remove('cwd-root');
  ctx = null;
}
export const debug = () => ctx;
// QA / capture: play a dance by clip name (only if this dancer may dance it - same list the picker shows)
export function debugPlay(clip) { if (!ctx || !ctx.list.find(d => d[0] === clip)) return false; play(clip); return true; }
export function debugAdvance(n = 1, dt = 1 / 30) { if (!ctx) return; ctx.manual = true; for (let i = 0; i < n; i++) frame(dt, i === n - 1); }

function exit() { const cb = ctx && ctx.opts.onExit; stop(); cb && cb(); }
function resize() {
  const w = ctx.root.clientWidth || innerWidth, h = ctx.root.clientHeight || innerHeight;
  ctx.renderer.setSize(w, h, false); ctx.renderer.domElement.style.width = '100%'; ctx.renderer.domElement.style.height = '100%';
  ctx.camera.aspect = w / h; ctx.camera.fov = w / h < 1 ? 58 : 40; ctx.camera.updateProjectionMatrix();
}
// ------------------------------------------------------------------ dances
function play(clip) {
  if (!ctx || !ctx.anim) return;
  ctx.slot = ctx.slot === 'danceA' ? 'danceB' : 'danceA';   // alternate the state so a new take (or the same one again) crossfades in
  ctx.anim.base[ctx.slot] = clip; ctx.cur = clip; ctx.el = 0; ctx.dur = 0; ctx.played.push(clip);
  const C = LIB.man.clips[clip]; if (C && !LIB.src.has(C.src)) { const me = ctx; loadSource(C.src).then(() => { if (ctx === me && ctx.cur === clip) { ctx.el = 0; ctx.dur = 0; } }); }   // idles until the take lands
  const d = DANCES.find(x => x[0] === clip);
  ctx.ui.status.innerHTML = `<small>${fmt('nowPlaying')}</small> ${d ? d[1] : clip}`;
  ctx.ui.dances.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.clip === clip));
}
function playRandom() { if (!ctx || !ctx.list.length) return; const pool = ctx.list.filter(d => d[0] !== ctx.cur); const d = pool[Math.floor(Math.random() * pool.length)] || ctx.list[0]; play(d[0]); }
// ------------------------------------------------------------------ loop
function loop(now) {
  if (!ctx) return; ctx.raf = requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - ctx.last) / 1000); ctx.last = now;
  if (ctx.manual) return;
  frame(dt, true);
}
const fakeF = { state: 'stand', t: 0, mf: 0, vx: 0, vz: 0, H: 1.7 };
function frame(dt, draw) {
  const c = ctx; c.t += dt;
  const a = c.dancer;
  if (a.ready) {
    a.model.position.set(0, 0, 0); a.model.rotation.y = 0; a.model.updateMatrixWorld(true);
    if (c.anim) {
      const state = c.cur ? c.slot : 'idle';
      fakeF.H = a.H; c.anim.update(fakeF, dt, null, { state, rate: c.cur ? c.speed : 1, curl: 'relaxed', idleWhileLoading: true });
      if (c.cur) {
        if (!c.dur) { const r = c.anim.clipFor(state, fakeF); if (r) c.dur = r.clip.duration / (r.C.speed || 1); }
        c.el += dt * c.speed;
        // a take ends: Auto mix moves on to another dance, otherwise the same take loops (crossfading its end into its start)
        if (c.dur && c.el >= c.dur - .2) { if (c.autoMix) playRandom(); else play(c.cur); }
      }
      if (c.cur) applyClearance(a.model, a.id, c.cur);   // forearm clearance (v1.28.5 Michelle; v1.28.19 every dancer)
      if (c.cur) fixLooseSemudaDanceCross(a.model, a.id, c.cur, c.anim);
      stepSecondary(a, dt);   // v1.28 hair / cloth follow-through while dancing
    } else updateGLB(a.model);
  }
  // lights: slow colour drift on the rims (toggle)
  if (c.lights) { const h = (c.t * .05) % 1; c.ui && rimTint(h); }
  c.stage && c.stage.update && c.stage.update(dt, c.t);
  updateCamera(dt);
  if (draw) c.renderer.render(c.scene, c.camera);
}
function rimTint(h) {
  const [A, B] = ctx.scene.children.filter(o => o.isPointLight);
  if (A) A.color.setHSL(h, .8, .55); if (B) B.color.setHSL((h + .5) % 1, .8, .55);
}
function updateCamera(dt) {
  const c = ctx, a = c.dancer, H = a.H || 1.7, cam = c.camera;
  let yaw = c.camYaw, pitch = c.camPitch, dist = c.camDist, lookY = H * .55;
  if (c.cam === 'orbit') { c.orb = (c.orb || 0) + dt * .22; yaw = Math.sin(c.orb) * .9; dist = 4.6 * H / 1.7; pitch = .12; }
  else if (c.cam === 'front') { yaw = 0; dist = 4.3 * H / 1.7; pitch = .1; }
  else if (c.cam === 'close') { yaw = .35; dist = 2.2 * H / 1.7; pitch = .05; lookY = H * .72; }
  // v1.28.19 phones held upright: the portrait lens is wider (fov 58) so the room keeps its width - bring the camera in
  // so the dancer fills the tall frame instead of standing small in the middle of the floor
  if (cam.aspect < 1 && c.cam !== 'free') { dist *= .62; lookY = Math.max(lookY, H * .5); }
  const want = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * dist, lookY + Math.sin(pitch) * dist + .15, Math.cos(yaw) * Math.cos(pitch) * dist);
  if (!c.camInit) { cam.position.copy(want); c.camInit = true; } else cam.position.lerp(want, Math.min(1, dt * 3));
  cam.lookAt(0, lookY, 0);
}
function setCam(m) { ctx.cam = m; ctx.ui.cams.forEach(b => b.classList.toggle('on', b.dataset.cam === m)); if (m === 'free') { ctx.camYaw = Math.atan2(ctx.camera.position.x, ctx.camera.position.z); } }
function setHidden(h) { ctx.hidden = h; ctx.ui.wrap.classList.toggle('hidden', h); }
function wirePointer(cv) {
  cv.addEventListener('pointerdown', e => { if (!ctx) return; ctx.drag = { x: e.clientX, y: e.clientY }; if (ctx.cam !== 'free') setCam('free'); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!ctx || !ctx.drag) return; ctx.camYaw -= (e.clientX - ctx.drag.x) * .008; ctx.camPitch = Math.max(-.2, Math.min(.9, ctx.camPitch + (e.clientY - ctx.drag.y) * .004)); ctx.drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', () => { if (ctx) ctx.drag = null; });
  cv.addEventListener('wheel', e => { if (!ctx) return; e.preventDefault(); if (ctx.cam !== 'free') setCam('free'); ctx.camDist = Math.max(1.6, Math.min(9, ctx.camDist * (e.deltaY > 0 ? 1.08 : .93))); }, { passive: false });
}
// ------------------------------------------------------------------ UI
function buildUI(root, opts) {
  const wrap = el('div', 'cwd-ui', root);
  const top = el('div', 'cwd-top', wrap);
  el('div', 'cwd-title', top, fmt('title')); el('div', 'cwd-mode', top, fmt('mode') + ' · ' + (opts.stage?.name || ''));
  const status = el('div', 'cwd-status', top, '');
  el('div', 'cwd-song', top, '♪ ' + (opts.song ? opts.song.title : fmt('noMusic')));
  const side = el('div', 'cwd-side', wrap); el('h3', '', side, fmt('pick'));
  const dances = el('div', 'cwd-dances', side);
  const bar = el('div', 'cwd-bar', wrap);
  const mix = el('label', 'cwd-mix', bar); const mixIn = el('input', '', mix); mixIn.type = 'checkbox'; el('span', '', mix, fmt('autoMix'));
  mixIn.onchange = () => { if (!ctx) return; ctx.autoMix = mixIn.checked; if (ctx.autoMix && !ctx.cur) playRandom(); };
  const sp = el('label', 'cwd-speed', bar); el('span', '', sp, fmt('speed')); const spIn = el('input', '', sp); spIn.type = 'range'; spIn.min = '.5'; spIn.max = '1.5'; spIn.step = '.05'; spIn.value = '1';
  const spV = el('b', '', sp, '1.00×'); spIn.oninput = () => { if (!ctx) return; ctx.speed = +spIn.value; spV.textContent = (+spIn.value).toFixed(2) + '×'; };
  const camBox = el('div', 'cwd-cams', bar); el('span', '', camBox, fmt('cam'));
  const cams = [['orbit', 'camOrbit'], ['front', 'camFront'], ['close', 'camClose'], ['free', 'camFree']].map(([m, k]) => { const b = el('button', m === 'orbit' ? 'on' : '', camBox, fmt(k)); b.type = 'button'; b.dataset.cam = m; b.onclick = () => setCam(m); return b; });
  const lt = el('label', 'cwd-mix', bar); const ltIn = el('input', '', lt); ltIn.type = 'checkbox'; ltIn.checked = true; el('span', '', lt, fmt('lights'));
  ltIn.onchange = () => { if (!ctx) return; ctx.lights = ltIn.checked; ctx.scene.children.filter(o => o.isPointLight).forEach(l => l.visible = ltIn.checked); };
  const acts = el('div', 'cwd-acts', bar);
  const hideB = el('button', '', acts, fmt('hide')); hideB.type = 'button'; hideB.onclick = () => setHidden(true);
  const chB = el('button', '', acts, fmt('change')); chB.type = 'button'; chB.onclick = () => { const cb = ctx && ctx.opts.onChange; stop(); cb && cb(); };
  const exB = el('button', '', acts, fmt('exit')); exB.type = 'button'; exB.onclick = () => exit();
  el('div', 'cwd-keys', wrap, fmt('keys'));
  const show = el('button', 'cwd-show', root, '☰'); show.type = 'button'; show.onclick = () => ctx && setHidden(false);
  return { wrap, status, dances, cams };
}
function fillDances() {
  const box = ctx.ui.dances; box.innerHTML = ''; let n = 0, grp = '';
  for (const [clip, label, g] of ctx.list) {
    if (g !== grp) { grp = g; el('div', 'cwd-grp', box, g); }
    n++; const b = el('button', '', box); b.type = 'button'; b.dataset.clip = clip; b.innerHTML = (n <= 9 ? `<i>${n}</i>` : '') + label;
    b.onclick = () => play(clip);
  }
}
