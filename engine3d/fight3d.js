// Calamity War — 3D fight engine entry point.
// Exposes window.CW3D.start(config) / stop(). game.js hands it teams, stage and mode;
// the engine owns the whole match and reports the winner back through config.onResult.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildDetail } from './stagedetail.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { setFighterLift, trimModels, SMALL_DEVICE, meshIndexReady, hasMesh, loadMesh, attachMesh, glbEntry, loadGLB, attachGLB, updateGLB, devGLB, FIGHTER_LOOK, setGLBForm, hideRigBody, glbNow, glbIdFor, followWeapons, setGLBHue, GLB_HUE_NAMES } from './mesh3d.js';
import { SPIKES_FOR, SpikeRig } from './spikes.js';
import { TfCine } from './tfcine.js';
import { boardFor } from './tfboards.js';
import { PIECES_FOR, applyPieces, piecesFor, pieceWorld, ALL as PIECE_KEYS } from './pieces.js';
const TG_SMOKE = new THREE.Color('#140a1c'), TG_SWISH = new THREE.Color('#cdb8ff'), TG_MIST = [new THREE.Color('#2b1150'), new THREE.Color('#170a2e'), new THREE.Color('#4a2390')];
import { FightAudio } from './sfx.js';
import { RINGS, cineOf, cinePose, startSequence, startThrow, afterSwap, updateSequence, sequenceCamera } from './stagefall.js';
import { CineSound } from './cineSound.js';
import { trimSources, sourcesFor, AnimGraph, preloadFor, clipTimings, animState, legIK } from './animlib.js';
import { applyClearance } from './dance/clearance.js';
import { FaceRig } from './faceRig.js';
import { profileFor } from './movement.js';
import { preloadStageProps, PropSet } from './props3d.js';
// v1.06: Aaron's entry / victory taglines, shown as subtitles until voice actors are cast (data/taglines.json)
let TAGLINES = null;
const taglinesReady = fetch(new URL('../data/taglines.json', import.meta.url).href).then(r => r.ok ? r.json() : null).then(j => { TAGLINES = j && j.lines || {}; }).catch(() => { TAGLINES = {}; });
// v1.07 localisation: game.js hands the engine its translated strings (CW3D.setStrings); announcements are translated
// at the one place they reach the screen. Character and move names stay as approved (they are names, not UI words).
let STR = {};
function setStrings(o) { STR = o || {}; }
const fill = (k, v) => String(STR[k] || '').replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
function tr(text) {
  if (!STR.lang || STR.lang === 'en' || typeof text !== 'string') return text;
  const map = { 'FIGHT!': 'fight', 'K.O.': 'ko', 'TIME!': 'time', 'FINAL ROUND': 'finalRound', 'STAGE BREAK!': 'stageBreak', 'FLOOR BREAK!': 'floorBreak',
    'COUNTER!': 'counter', 'WALL SPLAT!': 'wallSplat', 'RING OUT!': 'ringOut', 'FIRST STRIKE!': 'firstStrike', 'NO TEAMMATE LEFT': 'noTeammate', "CAN'T TAG WHILE HIT": 'cantTagHit', "CAN'T TAG WHILE BLOCKING": 'cantTagBlock', 'DOUBLE K.O.': 'doubleKo', 'DRAW': 'draw', 'SUDDEN DEATH': 'suddenDeath' };
  if (map[text] && STR[map[text]]) return STR[map[text]];
  let m;
  if ((m = /^ROUND (\d+)$/.exec(text)) && STR.roundN) return fill('roundN', { n: m[1] });
  if ((m = /^(.+) WINS THE ROUND$/.exec(text)) && STR.winsRound) return fill('winsRound', { name: m[1] });
  if ((m = /^(.+) WINS$/.exec(text)) && STR.wins) return fill('wins', { name: m[1] });
  if ((m = /^(.+) ENTERS!$/.exec(text)) && STR.enters) return fill('enters', { name: m[1] });
  if ((m = /^TAG READY IN ([\d.]+)s$/.exec(text)) && STR.tagReady) return fill('tagReady', { s: m[1] });
  return text;
}
function tagline(id, kind) { const L = TAGLINES && (TAGLINES[id] || TAGLINES[String(id).replace(/_.*$/, '')]); return L && L[kind] || ''; }
import { Destruction } from './destruction.js';
import { hasLook } from './characters3d.js';
import { setKitQuality } from './stagekit.js';
import { SecondaryRig, physicsReady, driveFromFighter, devTestChains, setPhysicsIntensity } from './secondary.js';
import { WingRig } from './wings.js';
import { attachAdultClothFollow } from './adultCloth.js';
import { createTutorial } from './tutorial.js';   // v1.28 Mission 00 lessons
import { attachSemudaAdultMotion, updateSemudaAdultMotion } from './semudaAdultMotion.js';   // v1.28 Shun: Semuda ponytail outfit cloth follow (marked GLB only, age-gated)   // v1.28 review: Esther / Mahje cloth follow (age-gated)   // v1.28 winged forms (Mammon's Horned Beast)
import { autoHair, HAIR } from './hairchains.js';
import { ClipPlayer, clipState } from './motion3d.js';
import { SpriteFighter, hasSprites, hideRig, showRig, paletteCount, paletteNames, manifestReady as spriteManifest } from './sprites25d.js';
import { buildFighterModel, lookFor, setFormVisual, setExpression, setPalette, PALETTES } from './characters3d.js';
import { KITS, kitMoveList } from './kits.js';
import { POSES, JOINTS, sampleAnim, walkPose, sidePose, applyPose, lerpPose } from './poses.js';
import { FX } from './fx.js';
import { buildStage, realStage } from './stage3d.js';
import { Sim, FPS, blankInput, Fighter } from './sim.js';
import * as FK from './fightKeys.js';
import { Brain } from './ai.js';
import { perfTier, setPerfTier, pinPerfTier, fxFor, pixelRatioFor, applyShadows, bloomFor, kitQualityFor, makeGovernor, gpuName, TIERS } from './perf.js';

const STEP = 1 / FPS;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _q1v = new THREE.Vector3(), _d = new THREE.Vector3();
const _e = new THREE.Vector3();   // v1.16 intro head lookup

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
// The keys themselves live in fightKeys.js (layouts and custom keys). Touch buttons are marked (cwTouch) and always mean the original keys.
const keys = new Set(), tapped = new Set(), heldBy = new Map();   // v1.29.0 tapped: pressed since the last game step, so a quick tap between two slow frames still counts
function onKeyDown(e) {
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = FK.token(e), id = e.cwTouch ? 'touch:' + k : k, acts = e.cwTouch ? ['light', 'heavy', 'special', 'throw', 'ult', 'guard'].filter(a => FK.touchMap[a].includes(k)) : null;
  const is = list => k === 'enter' || (acts ? acts.some(a => list.includes(a)) : FK.isAction(k, list));
  if (!e.repeat && ctx && ctx.tfScene && is(['light', 'heavy'])) tfSceneSkip();
  if (!e.repeat && ctx && !ctx.net && is(['light', 'heavy', 'special', 'throw', 'ult', 'guard']) && ctx.sim.skipIntro()) ctx.hud.subtitle('', '');
  heldBy.set(e.cwTouch ? id : e.code || k, id); keys.add(id); if (!e.repeat) tapped.add(id);
  if (running && !e.ctrlKey && !e.metaKey && !e.altKey && (k === 'tab' || k === ' ' || k.startsWith('arrow') || (FK.isBound(k) && !ctx?.paused))) e.preventDefault();
}
// released by the physical key: letting go of Shift first can change a key's name while it is still down
function onKeyUp(e) { const c = e.cwTouch ? 'touch:' + FK.token(e) : e.code || FK.token(e), id = heldBy.get(c); heldBy.delete(c); keys.delete(id ?? FK.token(e)); }
function readKeys(side) {
  const r = {}, map = FK.maps()[side], down = k => keys.has(k) || tapped.has(k);
  for (const [a] of FK.ACTIONS) r[a] = map[a].some(down) || (side === 0 && FK.touchMap[a].some(k => down('touch:' + k))) ? 1 : 0; return r;
}
function readPad(idx) {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  const p = pads[idx]; if (!p) return null;
  const b = i => (p.buttons[i] && p.buttons[i].pressed) ? 1 : 0;
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0, ry = p.axes[3] || 0;
  return {
    left: (ax < -.45 || b(14)) ? 1 : 0, right: (ax > .45 || b(15)) ? 1 : 0, up: (ay < -.6 || b(12) || b(0)) ? 1 : 0, down: (ay > .6 || b(13)) ? 1 : 0,
    light: b(2), heavy: b(3), special: b(1), guard: b(4), throw: b(5), charge: b(6), ult: b(7), tag: b(8) || b(9), tagPrev: 0, sideIn: ry > .6 ? 1 : 0, sideOut: ry < -.6 ? 1 : 0
  };
}
function mergeRaw(a, b) { if (!b) return a; const r = {}; for (const k in a) r[k] = a[k] || b[k] ? 1 : 0; return r; }

// Convert screen-relative raw input to fighter-relative input using the camera.
function toRelative(raw, f, o, camera) {
  const inp = blankInput();
  camera.getWorldDirection(_a); _b.set(-_a.z, 0, _a.x).normalize(); // camera right
  const oppRight = ((o.x - f.x) * _b.x + (o.z - f.z) * _b.z) >= 0;
  inp.fwd = oppRight ? raw.right : raw.left; inp.back = oppRight ? raw.left : raw.right;
  inp.up = raw.up; inp.down = raw.down;
  for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'charge', 'guard']) inp[k] = raw[k] || 0;
  inp.tag = raw.tag ? 1 : raw.tagPrev ? -1 : 0;
  if (raw.sideIn || raw.sideOut) {
    // perpendicular (uz, -ux) → which way is toward camera?
    const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) || 1; const px = dz / d, pz = -dx / d;
    const toCam = (camera.position.x - f.x) * px + (camera.position.z - f.z) * pz;
    const towardCam = toCam >= 0 ? 1 : -1;
    inp.side = raw.sideIn ? towardCam : -towardCam;
  }
  return inp;
}

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------
// v1.31.0 the sound player lives in sfx.js

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
function el(tag, cls, parent, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
class HUD {
  constructor(root, cfg, sim) {
    this.root = el('div', 'cw3d-ui', root);
    this.cfg = cfg; this.sim = sim;
    const top = el('div', 'cw3d-top', this.root);
    this.bottomBar = el('div', 'cw3d-bottom', this.root);   // v0.87: KANI level meters live in the bottom corners
    this.sides = [0, 1].map(s => {
      const box = el('div', `cw3d-side s${s}`, top);
      const por = el('div', 'cw3d-portrait', box); const pic = el('div', 'pic', por); el('div', 'frame', por);
      const col = el('div', 'cw3d-col', box);
      const label = el('div', 'cw3d-label', col, cfg.labels?.[s] || (s ? 'PLAYER 2' : 'PLAYER 1'));
      const name = el('div', 'cw3d-name', col);
      const hpWrap = el('div', 'cw3d-hpwrap', col); el('i', 'cap', hpWrap); el('i', 'jewel', hpWrap);
      const bar = el('div', 'cw3d-hp', hpWrap); const red = el('i', 'red', bar); const fill = el('i', 'fill', bar); const num = el('b', 'num', hpWrap); el('i', 'shine', bar); el('i', 'flashw', bar);
      const botBox = el('div', `cw3d-bot s${s}`, this.bottomBar);
      const xform = el('div', 'cw3d-xform', botBox);   // v0.92: transformation ready prompt (input + form name)
      const kiRow = el('div', 'cw3d-kirow', botBox); el('span', 'cw3d-kilabel', kiRow, 'KANI');
      const ki = el('div', 'cw3d-ki', kiRow); const kiFill = el('i', 'fill', ki);
      const kiNum = el('b', 'num', ki); kiNum.digit = el('span', 'd', kiNum);   // v1.16 the digit sits upright inside the diamond
      const gRow = el('div', 'cw3d-grow', col); const gLabel = el('span', 'cw3d-glabel', gRow);
      const gBar = el('div', 'cw3d-gauge', gRow); const gFill = el('i', 'fill', gBar); const gText = el('b', 'num', gBar);
      const chips = el('div', 'cw3d-chips', col);
      const layers = el('div', 'cw3d-layers', bar);
      const team = el('div', 'cw3d-team', col);
      const pips = el('div', 'cw3d-pips', col); const pp = [el('i', '', pips), el('i', '', pips)];
      return { box, por, pic, name, fill, red, num, bar, hpWrap, ki, kiFill, kiNum, xform, xKey: '', team, layers, pips: pp, lastId: null, teamEls: [], kiSegs: 0, gRow, gLabel, gFill, gText, chips, chipKey: '' };
    });
    this.timer = el('div', 'cw3d-timer', top);
    this.stageName = el('div', 'cw3d-stagename', this.root, cfg.stageName || (cfg.stage?.id || '').replace(/([A-Z])/g, ' $1'));
    this.stageName.style.display = 'none';   // v1.27.21 (Amber): the stage name doesn't need to be on screen during fights
    this.logo = el('div', 'cw3d-logo', this.root);
    this.combos = [el('div', 'cw3d-combo s0', this.root), el('div', 'cw3d-combo s1', this.root)];
    // v0.99 (target art IMG_0488): FIRST STRIKE! call-out and the settings / pause buttons in the top-right corner
    this.firstEl = el('div', 'cw3d-first', this.root);
    this.corner = el('div', 'cw3d-corner', this.root);
    const gear = el('button', 'gear', this.corner, '⚙'), pz = el('button', 'pz', this.corner, 'Ⅱ');
    gear.type = pz.type = 'button'; gear.title = 'Pause / settings'; pz.title = 'Pause';
    gear.addEventListener('click', e => { e.stopPropagation(); togglePause(true); });
    pz.addEventListener('click', e => { e.stopPropagation(); togglePause(); });
    this.moveNames = [el('div', 'cw3d-movename s0', this.root), el('div', 'cw3d-movename s1', this.root)]; this.moveT = [0, 0];
    this.cutinEl = el('div', 'cw3d-cutin', this.root); this.cutinArt = el('div', 'art', this.cutinEl); this.cutinText = el('div', 'txt', this.cutinEl);
    this.bannerEl = el('div', 'cw3d-banner', this.root);
    this.announce = el('div', 'cw3d-announce', this.root);
    this.sub = el('div', 'cw3d-subtitle', this.root); this.sub.setAttribute('aria-live', 'polite');
    this.flash = el('div', 'cw3d-flash', this.root);
    this.vignette = el('div', 'cw3d-vignette', this.root);
    this.speed = el('div', 'cw3d-speedlines', this.root);
    this.help = el('div', 'cw3d-help', this.root, typeof cfg.helpText === 'function' ? cfg.helpText() : cfg.helpText || '');
    this.netLine = el('div', 'cw3d-net', this.root);
    this.pause = el('div', 'cw3d-pause hidden', this.root);
    this.annT = 0;
  }
  portrait(id) { return `url('${this.cfg.base || './'}assets/select_cards/web/${id}.webp')`; }
  // v0.86: the HUD bust is the character's cut-out art (same as the VS screen), framed on the face
  setPortrait(h, id) {
    let P = this.cfg.portraitFor && this.cfg.portraitFor(id);
    if (!P) { const k = id === 'handler' ? 'tenganisha' : id, fy = window.CWFaceY ? window.CWFaceY(k) : .45; P = { src: `${this.cfg.base || './'}assets/cutouts/${k}.webp`, face: Math.max(.05, Math.min(.6, (fy - .035) / .765 - .12)) }; }
    if (P && P.src) {
      // v1.17 standard diamond crop: the measured face centre of the cut-out sits in the middle of the diamond (box 100 px,
      // art at 190% width), the same for every fighter; the old per-card estimate is only the fallback
      const ck = (P.src.match(/cutouts\/([^./]+)\.webp/) || [])[1], cp = ck && window.CWCutFace && window.CWCutFace(ck) ? window.CWCutPos(ck, 100, 100, 1.9) : null;
      const img = new Image(); img.onerror = () => { if (h.lastId === id) { h.pic.style.backgroundImage = this.portrait(id); h.pic.style.backgroundPosition = h.pic.style.backgroundSize = ''; h.por.classList.remove('cut'); } }; img.src = P.src; h.pic.style.backgroundImage = `url('${P.src}')`; h.pic.style.backgroundPosition = cp ? `${cp[0]}% ${cp[1]}%` : `50% ${Math.round((P.face ?? .3) * 100)}%`; h.por.classList.add('cut'); const hf = ck && window.CWHudFace ? window.CWHudFace(ck) : null; h.pic.style.backgroundSize = hf ? hf.size : ''; if (hf) h.pic.style.backgroundPosition = hf.pos; }
    else { h.pic.style.backgroundImage = this.portrait(id); h.pic.style.backgroundPosition = h.pic.style.backgroundSize = ''; h.por.classList.remove('cut'); }
  }
  update(sim) {
    for (let s = 0; s < 2; s++) {
      const sd = sim.sides[s], f = sim.f(s), h = this.sides[s];
      if (h.lastId !== f.id) { h.lastId = f.id; this.setPortrait(h, f.id); h.name.textContent = this.cfg.names?.[f.id] || f.name; h.box.style.setProperty('--aura', f.aura); }
      // Multi-layer health: the bar shows the current layer; colour shifts blue → green → yellow → orange/red.
      const L = Math.max(1, Math.min(5, (this.cfg.healthLayers && this.cfg.healthLayers[s]) || 3));
      const per = f.maxHp / L, hp = Math.max(0, f.hp), red = Math.max(0, f.redHp);
      const layerIdx = hp <= 0 ? 0 : Math.ceil(hp / per) - 1;                 // 0 = last layer
      const inLayer = hp <= 0 ? 0 : (hp - layerIdx * per) / per;
      const redLayer = red > (layerIdx + 1) * per ? 1 : Math.max(0, (red - layerIdx * per) / per);
      h.fill.style.width = (inLayer * 100) + '%';
      h.red.style.width = (redLayer * 100) + '%';
      const colors = ['layer-red', 'layer-orange', 'layer-yellow', 'layer-green', 'layer-blue'];
      const fromTop = L - 1 - layerIdx; // how many layers already lost
      const cls = L === 1 ? (hp / f.maxHp < .25 ? 'layer-red' : 'layer-green') : colors[Math.max(0, 4 - fromTop - (5 - L))] || 'layer-red';
      h.fill.className = 'fill ' + (layerIdx === 0 && inLayer < .35 ? 'layer-red low' : cls);
      h.box.dataset.under = layerIdx > 0 ? (cls === 'layer-blue' ? 'layer-green' : cls === 'layer-green' ? 'layer-yellow' : cls === 'layer-yellow' ? 'layer-orange' : 'layer-red') : '';
      if (h.layers.childElementCount !== L) { h.layers.innerHTML = ''; for (let i = 0; i < L; i++) el('i', '', h.layers); }
      [...h.layers.children].forEach((d, i) => d.classList.toggle('on', i <= layerIdx));
      h.num.textContent = `${Math.max(0, Math.ceil(f.hp))} / ${Math.ceil(f.maxHp)}`;
      // v0.90: the bar reacts — white flash + shake on damage, heartbeat glow when nearly out
      if (h.lastHp !== undefined && f.hp < h.lastHp - .5) { h.hpWrap.classList.remove('hit'); void h.hpWrap.offsetWidth; h.hpWrap.classList.add('hit'); h.hitAt = performance.now(); }
      if (h.lastHp !== undefined && f.hp > h.lastHp + .5) { h.hpWrap.classList.remove('heal'); void h.hpWrap.offsetWidth; h.hpWrap.classList.add('heal'); }
      h.lastHp = f.hp;
      const frac = f.hp / f.maxHp;
      h.box.classList.toggle('danger', frac > 0 && frac < .25); h.box.classList.toggle('ko', f.hp <= 0);
      const segs = Math.floor(f.maxKi / 25);
      if (h.kiSegs !== segs) { h.kiSegs = segs; h.ki.querySelectorAll('s').forEach(x => x.remove()); for (let i = 1; i < segs; i++) el('s', '', h.ki).style.left = (i / segs * 100) + '%'; h.ki.style.width = (72 * f.maxKi / 100) + '%'; }
      h.kiFill.style.width = (f.ki / f.maxKi * 100) + '%'; h.kiFill.classList.toggle('full', f.ki >= 100);
      h.kiNum.digit.textContent = Math.floor(f.ki / 25);
      // transformation: tell a human player when it's available and how to do it (it used to be hidden behind down + ultimate)
      { const nx = f.tfNext, tn = f.kit?.supers?.transform, tm = tn && f.moves[tn];   // nx: next stage (Rai has two)
        const human = !(this.cfg.ai && this.cfg.ai[s]);
        const ready = human && tm && nx && f.ki >= (tm.cost || 50) && this.sim.phase === 'fight' && !(f.db && f.db.suppress > 0);
        const keys = s === 0 ? (window.CWPad && window.CWPad.connected && window.CWPad.connected() ? '↓ + ULT' : '↓ + ' + FK.label('ult')) : '↓ + ULT';
        const cur = f.transformT && f.tf ? f.tf.label : '';
        const key = ready ? keys + '|' + nx.label + '|' + cur : f.transformT ? 'on|' + cur : '';
        if (key !== h.xKey) { h.xKey = key;
          h.xform.className = 'cw3d-xform' + (ready ? ' ready' : f.transformT && human ? ' active' : '');
          h.xform.innerHTML = ready ? `<kbd>${keys}</kbd><span>${nx.label}</span>` : f.transformT && human ? `<span>${cur}</span>` : '';
          if (ready) h.xform.style.setProperty('--xc', nx.visual?.aura || f.aura); } }
      // v1.27.21 (Amber): one diamond per round in the match - best of 3 shows 3, best of 5 shows 5; wins fill from the left
      const nPips = sim.winsNeeded * 2 - 1;
      if (h.pips.length !== nPips) { const box = h.pips[0].parentNode; while (h.pips.length < nPips) { const i = document.createElement('i'); box.appendChild(i); h.pips.push(i); } while (h.pips.length > nPips) h.pips.pop().remove(); }
      h.pips.forEach((p, i) => p.classList.toggle('won', i < sd.wins));
      // character gauge (Mimicry, Bloodlust, Gaze, Element, Formula…) + status chips
      const ui = f.ui;
      if (ui) { h.gRow.style.display = ''; h.gLabel.textContent = ui.label; h.gFill.style.width = (Math.max(0, Math.min(1, ui.value)) * 100) + '%'; h.gFill.style.background = ui.color; h.gText.textContent = ui.text || ''; }
      else h.gRow.style.display = 'none';
      const chipKey = (f.status || '') + '|' + f.buffs.map(b => b.id + (b.def && b.def.form || '')).join(',');   // form: Rai's Level 1 -> 2 keeps the same buff id
      if (h.chipKey !== chipKey) {
        h.chipKey = chipKey;
        h.chips.innerHTML = [...f.buffs.filter(b => b.def && b.def.label).map(b => `<i class="buff">${b.def.label}</i>`),
          ...(f.status ? f.status.split(',') : []).map(k => `<i class="db ${k}">${STATUS_LABEL[k] || k}</i>`)].join('');
      }
      if (this.moveT[s] > 0 && --this.moveT[s] === 0) this.moveNames[s].classList.remove('on');
      if (sd.team.length > 1) {
        if (h.teamEls.length !== sd.team.length) {
          // v0.79: one card per teammate (like Amber's HUD mockup): numbered portrait + that fighter's own health bar
          h.team.innerHTML = '';
          h.teamEls = sd.team.map((m, i) => {
            const t = el('div', 'cw3d-mate', h.team);
            // v1.17 (Shun: bench portraits clear of heads): the bench uses the same cut-out and face centring as the diamond,
            // and the slot number / HP % sit on their own strip under the picture instead of over the face
            const pic = el('div', 'pic', t), bk = m.id === 'handler' ? 'tenganisha' : m.id, bp = window.CWCutFace && window.CWCutFace(bk) ? window.CWCutPos(bk, 54, 54, 1.7) : null;
            if (bp) { pic.style.backgroundImage = `url('${this.cfg.base || './'}assets/cutouts/${bk}.webp')`; pic.style.backgroundSize = '170% auto'; pic.style.backgroundPosition = `${bp[0]}% ${bp[1]}%`; const hf = window.CWHudFace && window.CWHudFace(bk); if (hf) { pic.style.backgroundSize = hf.size; pic.style.backgroundPosition = hf.pos; } }
            else pic.style.backgroundImage = this.portrait(m.id);
            el('span', 'ko', t).textContent = 'KO';
            const lbl = el('div', 'lbl', t); el('b', 'n', lbl).textContent = String(i + 1); t._pct = el('em', '', lbl);
            const bar = el('div', 'hp', t); t._fill = el('i', '', bar);
            return t;
          });
          const human = s === 0 || !(ctx && ctx.brains && ctx.brains[1]);
          if (human) { const k = el('div', 'cw3d-swap', h.team); k.textContent = s === 0 ? `${FK.label('tagPrev')} / ${FK.label('tag')}  SWITCH` : `${FK.label('tag', FK.duo() ? 1 : 0)}  SWITCH`; }
        }
        sd.team.forEach((m, i) => {
          const t = h.teamEls[i], pct = Math.max(0, m.hp) / m.maxHp;
          t.classList.toggle('active', i === sd.active); t.classList.toggle('dead', m.hp <= 0);
          t._fill.style.width = (pct * 100).toFixed(1) + '%'; t._fill.classList.toggle('low', pct < .3);
          t._pct.textContent = m.hp > 0 ? Math.ceil(pct * 100) + '%' : '';
        });
      }
      const c = this.combos[s];
      if (f.combo >= 2 && f.comboShow > 0) { c.innerHTML = `<b>${f.combo}</b><span>HITS</span><small>${f.comboDmg} DMG</small>`; c.classList.add('on'); c.style.setProperty('--aura', f.aura); }
      else c.classList.remove('on');
    }
    const t = sim.timer;
    this.timer.textContent = !Number.isFinite(t) ? '∞' : Math.max(0, Math.ceil(t / FPS));
    this.timer.classList.toggle('urgent', Number.isFinite(t) && t < FPS * 10);
    if (this.annT > 0 && --this.annT === 0) this.announce.classList.remove('on');
  }
  firstStrike(s) {
    const e = this.firstEl; e.textContent = tr('FIRST STRIKE!'); e.className = 'cw3d-first s' + s; void e.offsetWidth; e.classList.add('on');
    clearTimeout(this.firstT); this.firstT = setTimeout(() => e.classList.remove('on'), 1700);
  }
  moveName(s, text, color, level) {
    const m = this.moveNames[s]; m.textContent = text; m.style.setProperty('--aura', color || '#fff');
    m.classList.remove('on', 'super'); void m.offsetWidth; m.classList.add('on'); m.classList.toggle('super', !!level); this.moveT[s] = level ? 110 : 70;
  }
  // DBZ / Marvel-style super cut-in: the fighter's card art slides across a slanted band
  cutin(f, label, color) {
    const c = this.cutinEl; c.classList.remove('on', 's0', 's1'); void c.offsetWidth;
    c.classList.add('s' + f.side); c.style.setProperty('--aura', color || f.aura);
    this.cutinArt.style.backgroundImage = this.portrait(f.id); this.cutinText.textContent = label || '';
    c.classList.add('on');
    // frame the face (not the forehead): card is drawn width-fit, then shifted so the face sits mid-band
    const aw = this.cutinArt.clientWidth || 400, ah = this.cutinArt.clientHeight || 200, zoom = 1.15;
    this.cutinArt.style.backgroundSize = `${zoom * 100}% auto`;
    this.cutinArt.style.backgroundPosition = `50% ${window.CWFacePos ? window.CWFacePos(f.id, aw, ah, zoom).toFixed(1) : 45}%`; clearTimeout(this.cutinT); this.cutinT = setTimeout(() => c.classList.remove('on'), 1250);
  }
  // Transformation title card
  banner(title, sub, color) {
    const b = this.bannerEl; b.classList.remove('on'); void b.offsetWidth; b.style.setProperty('--aura', color || '#fff');
    b.innerHTML = `<small>${sub || ''}</small><b>${title}</b>`; b.classList.add('on'); clearTimeout(this.bannerT); this.bannerT = setTimeout(() => b.classList.remove('on'), 2200);
  }
  // v1.06 lower-third subtitle: speaker name in their colour, then the line
  subtitle(name, text, color, secs = 2.5) {
    const b = this.sub; clearTimeout(this.subT); if (!text) { b.classList.remove('on'); return; }
    b.innerHTML = ''; const n = el('b', '', b, name); n.style.color = color || '#fff';
    if (STR.lang && STR.lang !== 'en') { const fb = el('i', 'fb', b, STR.taglineFallback || 'EN'); fb.title = 'English original (not yet translated)'; fb.lang = 'en'; }
    const sp = el('span', '', b, text); sp.lang = 'en';
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); this.subT = setTimeout(() => b.classList.remove('on'), secs * 1000);
  }
  say(text, big = false, frames = 70) {
    text = tr(text);
    this.announce.textContent = text; this.announce.classList.remove('on'); void this.announce.offsetWidth;
    this.announce.classList.toggle('big', big); this.announce.classList.add('on'); this.annT = frames;
  }
  doFlash(color = '#fff', strength = .6) { strength = Math.min(strength, .16); this.flash.style.background = color; this.flash.style.visibility = 'visible'; clearTimeout(this.flashT); this.flashT = setTimeout(() => { this.flash.style.visibility = 'hidden'; }, 420); this.flash.style.transition = 'none'; this.flash.style.opacity = strength; requestAnimationFrame(() => { this.flash.style.transition = 'opacity .35s'; this.flash.style.opacity = 0; }); }   // v1.28.17 capped at .16
  destroy() { this.root.remove(); }
}

const STATUS_LABEL = { fear: 'FEAR', gaze: 'GAZE', corruption: 'CORRUPTION', pressure: 'PRESSURE', slow: 'SLOWED', poison: 'POISON', confuse: 'CONFUSED', mark: 'MARKED', link: 'LINKED', suppress: 'SUPPRESSED', petrify: 'GLASS', gravity: 'GRAVITY' };
// v1.54.3 (Aaron: "Nikki's move list is not in the pause menu"): a playable fighter without a kit of their own yet still gets a list, of the moves they
// really have. Aaron or Amber can name them any time
const PLAIN_LIST = {
  nikki: { style: 'Blades / Recon', identity: 'Fast, quiet, deadly', L: 'Throwing Knives', ult: 'Red Flash' }
};
const hasList = id => !!(KITS[id] || PLAIN_LIST[id]);
function plainMoveList(id, name) {
  const P = PLAIN_LIST[id], m = new Fighter(id, 0, 0, {}).moves, c = n => m[n] && m[n].cost ? m[n].cost + ' KANI' : '', row = (i, l, n) => `<tr><td>${FK.loc(i)}</td><td>${l}</td><td>${c(n)}</td></tr>`;
  return `<h3>${name} — ${P.style}</h3><p class="cw3d-ident">${P.identity}</p>
  <table><tr><th>Input</th><th>Special (${FK.loc('L')})</th><th></th></tr>${row('L', P.L || 'KANI Blast', 'blast')}${row('→ + L', 'Rush', 'rush')}${row('← + L', 'Rising Strike', 'rising')}${row('↓ + L', 'Rising Strike', 'rising')}</table>
  <table><tr><th>Input</th><th>Super (${FK.loc('I')})</th><th>Cost</th></tr>${row('I', (ctx.cfg.specialNames && ctx.cfg.specialNames[id]) || P.ult, 'ultimate')}</table>`;
}
function charMoveList(id, name) {
  const k = KITS[id]; if (!k) return PLAIN_LIST[id] ? plainMoveList(id, name) : '';
  const L = kitMoveList(id);
  const row = ([inp, label, cost]) => `<tr><td>${FK.loc(inp)}</td><td>${label}</td><td>${cost ? cost + ' KANI' : ''}</td></tr>`;
  return `<h3>${name} — ${L.style}</h3><p class="cw3d-ident">${L.identity}${L.gauge ? ` · Gauge: <b>${L.gauge}</b>` : ''}</p>
  <table><tr><th>Input</th><th>Special (${FK.loc('L')})</th><th></th></tr>${L.specials.map(row).join('')}</table>
  <table><tr><th>Input</th><th>Super (${FK.loc('I')})</th><th>Cost</th></tr>${L.supers.map(row).join('')}</table>
  ${L.transformMoves && L.transformMoves.length ? `<table><tr><th>While transformed</th><th></th><th></th></tr>${L.transformMoves.map(row).join('')}</table>` : ''}
  ${L.normals && L.normals.length ? `<table><tr><th>Command normals</th><th></th><th></th></tr>${L.normals.map(row).join('')}</table>` : ''}`;
}
// v1.18 (Amber: everyone has the street-fighter basics and the fireball): the shared strikes, worded per character (a kit
// that gives →+J or →+K its own move shows that move instead)
function basicsList(id) {
  const k = KITS[id] || {}, n = k.normals || {}, mv = k.moves || {}, lab = x => (mv[x] && mv[x].label) || x;
  const rows = [['J', 'Jab'], ['J J J', 'Jab · right hook · left hook'], ['→ + J', n.fwdLight ? lab(n.fwdLight) : 'Right hook'], ['← + J', 'Headbutt'], ['↓ + J', 'Low jab'],
    ['K', 'Roundhouse kick'], ['← + K', 'Uppercut (launcher)'], ['→ + K', n.fwdHeavy ? lab(n.fwdHeavy) : 'Power strike'], ['↓ + K', 'Sweep'], ['U (or J+K)', 'Throw'],
    ['↓ ↘ → + J', '<b>KANI Blast</b> — fireball (25 KANI)'], ['hold O + K', '<b>KANI Blast</b> — fireball (25 KANI)'], ['hold O + J', 'KANI Shot — quick small shot (8 KANI)']];
  return `<table><tr><th>Input</th><th>Basics (everyone)</th><th></th></tr>${rows.map(([i, l]) => `<tr><td>${FK.loc(i)}</td><td>${l}</td><td></td></tr>`).join('')}</table>`;
}
const moveListHtml = () => `
<h3>Controls</h3>
${FK.controlsTable()}
${FK.loc(MOVES_HTML).replace('<b>W</b>', `<b>${FK.label('up')}</b>`)}`;
const MOVES_HTML = `
<h3>Moves</h3>
<ul>
<li><b>KANI Blast (fireball):</b> ↓ ↘ → + J, or hold O + K — every fighter has it (25 KANI)</li>
<li><b>Strings:</b> J J J K &nbsp;·&nbsp; J K &nbsp;·&nbsp; J J K = <b>launcher</b></li>
<li><b>Launcher:</b> back + K &nbsp;→ then press <b>W</b> to <b>chase-teleport</b> and juggle with J J K in the air (costs 10 KANI)</li>
<li><b>Sweep:</b> down + K (low — block crouching) &nbsp;·&nbsp; <b>Power strike:</b> forward + K (armored on bruisers)</li>
<li><b>Specials:</b> L with a direction (neutral, →, ←, ↓, ↑, Guard+L) or a motion (↓↘→, ↓↙←, →↓↘, ↓↑, hold ← then →) — each character's list is above</li>
<li><b>Supers:</b> I = Level 1 (50) · →+I = Level 2 (75) · ↓+I = Transformation / Overflow (50) · ↑+I = Level 3 (100) · ←+I = Ultimate (100)</li>
<li><b>Vanish:</b> Guard + L while getting hit or blocking — teleport behind them (33 KANI)</li>
<li><b>Dash / backdash:</b> double-tap forward / back</li>
<li><b>KANI:</b> 4 bars of 25. Hold O to charge. Overflow states never refill KANI.</li>
<li>High attacks whiff on crouchers. Lows must be blocked crouching; jump attacks standing. Throws beat guard — press throw to break.</li>
</ul>`;

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------
let running = false, renderer = null, composer = null, bloom = null, warp = null;
// v1.30.1 the throw's shockwave: a ring that bends the picture as it spreads, colours splitting at its edge, a burst of energy at its
// heart, and a smear towards the edges at top speed. The pass is switched off except during a throw
const WARP = { uniforms: { tDiffuse: { value: null }, c: { value: new THREE.Vector2(.5, .5) }, sc: { value: new THREE.Vector2(.5, .5) }, r: { value: 0 }, k: { value: 0 }, as: { value: 1.78 }, zoom: { value: 0 }, flash: { value: 0 }, lines: { value: 0 }, clear: { value: .3 }, seed: { value: 0 }, tint: { value: new THREE.Color('#bcd8ff') } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 c, sc; uniform float r, k, as, zoom, flash, lines, clear, seed; float h1(float n){ return fract(sin(n * 91.345 + seed * 7.13) * 47453.5453); } uniform vec3 tint; varying vec2 vUv;
    void main(){ vec2 d = vUv - sc; d.x *= as; float L = length(d); vec2 n = d / max(L, 1e-4); n.x /= as;
      float w = (L - r) / (.05 + r * .16), b = exp(-w * w) * k; vec2 uv = vUv - n * b * .085; float s = b * .014;
      d = vUv - c; d.x *= as; float Ls = L; L = length(d);
      vec3 o = vec3(texture2D(tDiffuse, uv - n * s).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + n * s).b);
      if (zoom > .002) { float j = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453); vec2 z = (vUv - c) * zoom * smoothstep(.12, .6, L); vec3 a = o; for (int i = 1; i < 8; i++) a += texture2D(tDiffuse, uv - z * (float(i) - j) / 7.).rgb; o = a / 8.; }   /* sharp around the fighter, smeared towards the edges */
      // anime focus lines: all of them point at the fighter, thin at the tip and wider towards the edge of the picture, none near the body
      if (lines > .01) { float a = atan(d.y, d.x) / 6.2831853 + .5, N = 120., id = floor(a * N), f = abs(fract(a * N) - .5) * 2., on = step(.5, h1(id)), st = clear * (1.05 + .9 * h1(id + 40.)), q = clamp((L - st) / (.75 - .25 * h1(id + 80.)), 0., 1.);
        float w = q * (.22 + .5 * h1(id + 120.)), px = N / 6.2831853 / max(L, .05) * .004; o = mix(o, vec3(1.), on * step(.001, q) * (1. - smoothstep(w - px, w + px, f)) * lines * (.35 + .55 * q)); }
      o += tint * (b * .28 + flash * exp(-Ls * 3.2)); gl_FragColor = vec4(o, 1.0); }` };
function updateWarp() {
  const S = ctx.fall && ctx.fall.phase ? ctx.fall : null; warp.enabled = !!S; if (!S) return; const U = warp.uniforms, q = S.shock || 0;
  U.as.value = ctx.camera.aspect; U.r.value = q * 1.25; U.k.value = q > 0 ? (1 - q) * (S.shockK || 1) * (ctx.calm ? .4 : 1) : 0; U.flash.value = q > 0 ? Math.max(0, 1 - q * 5) * .32 * (S.shockK || 1) : 0; if (S.shockC) U.tint.value.set(S.shockC);
  const at = (p, u) => { p.project(ctx.camera); if (p.z < 1) u.value.set(Math.max(-.2, Math.min(1.2, p.x * .5 + .5)), Math.max(-.2, Math.min(1.2, p.y * .5 + .5))); };
  { const v = ctx.sim.f(S.victim); at(_a.set(v.x, v.y + v.H * .5, v.z), U.c); if (S.shockP) at(_a.copy(S.shockP), U.sc); }
  { const v = ctx.sim.f(S.victim), slow = S.phase === 'arrive' && S.lines < .3; U.lines.value = (S.lines || 0) * (ctx.calm ? .4 : 1); U.seed.value = Math.floor((ctx.time || 0) * (slow ? 5 : 14)) % 97;   // redrawn on twos, like animation
    const dd = ctx.camera.position.distanceTo(_b.set(v.x, v.y + v.H * .5, v.z)); U.clear.value = Math.max(.2, Math.min(.62, v.H * .62 / (2 * dd * Math.tan(ctx.camera.fov * Math.PI / 360)))); }
  U.zoom.value = ctx.calm || perfTier() >= 4 ? 0 : S.phase === 'pov' ? .13 * Math.max(0, 1 - S.t * 2.2) + .03 : S.phase === 'arrive' ? (S.t < .2 ? .03 : S.t > .57 && S.t < .77 ? .07 : 0) : 0;
}
let ctx = null;

function ensureRenderer(root) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // v1.29.0 antialias off: the fight is drawn into the composer's own buffers and only a flat copy reaches the canvas, so canvas
    // smoothing cost memory and time on every frame without smoothing anything
    applyShadows(renderer, null);   // v1.27.10 shadows follow the performance tier (engine3d/perf.js)
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'cw3d-canvas';
  }
  if (root) root.appendChild(renderer.domElement);
  return renderer;
}

function start(cfg) {
  FK.setPlayers(!cfg.net && !cfg.ai?.[0] && !cfg.ai?.[1] ? 2 : 1); keys.clear(); tapped.clear(); heldBy.clear();
  if (cfg.strings) setStrings(cfg.strings);
  stop();
  try { preloadTfScenes(cfg.teams || []); } catch (e) {}   // v1.20 transformation panels ready before they're needed
  const root = cfg.root;
  root.classList.add('cw3d-root');
  ensureRenderer(root);
  const base = cfg.base || './';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, .1, 300);
  camera.position.set(0, 2, 8);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .7, .5, .82);
  composer.addPass(bloom);
  warp = new ShaderPass(WARP); warp.enabled = false; composer.addPass(warp);
  composer.addPass(new OutputPass());
  // v1.29.0 graphics presets. The pick is remembered on the config: a Restart used to come back with the automatic step-down off
  cfg.qualityPick = cfg.qualityPick ?? (cfg.quality || 'auto'); cfg.autoPerf = !pinPerfTier(cfg.qualityPick);
  { const qt = /[?&]tier=(\d)/.exec(location.search); if (qt) setPerfTier(+qt[1], false); }   // QA: ?tier=0..3
  if (cfg.autoPerf || cfg.quality === 'lowest') cfg.quality = kitQualityFor();
  applyShadows(renderer, null);
  bloom.enabled = bloomFor(); root.classList.toggle('cw3d-lite', perfTier() >= 3);

  // v1.04: the arena is revealed only when its painting, floor and dressing are in (no bare-floor flash on a cold load)
  const ready0 = { v: false };
  if (cfg.stage) cfg.stage = { ...cfg.stage, id: realStage(cfg.stage.id, cfg.stage.url) }; else cfg.stage = { id: 'forest', url: `${base}assets/bg_forest.jpg` };
  const stage = buildStage(scene, cfg.stage?.url || `${base}assets/bg_forest.jpg`, st => { stageEnv(scene, st); ready0.v = true; if (ctx && ctx.scene === scene) arenaReady(); }, cfg.stage?.id, { crowd: cfg.crowd !== false, quality: cfg.quality });
  // stage breaks: warm the cache for the areas this arena can be smashed into
  Object.values(linksFor(cfg.stage?.id, cfg) || {}).forEach(id => preloadStage(stageInfo(cfg, id).url));
  const detail = buildDetail(scene, stage, { off: cfg.stageDetail === false, tier: perfTier() });
  applyShadows(renderer, scene);   // stage lights: shadow map size for this tier
  setKitQuality(cfg.quality || (/[?&]q=(low|medium|high)/.exec(location.search) || [])[1] || 'high');
  const fx = new FX(scene); fx.blood = cfg.blood !== false; if ((cfg.teams || []).flat().includes('vasta')) fx.loadSword();   if (cfg.cameo) setTimeout(() => ctx && ctx.cfg === cfg && addCameo(ctx, cfg.cameo), 0); fx.setQuality(fxFor());
  const destruction = new Destruction(scene, fx, cfg.quality || 'high');   // v0.94: the arena keeps its damage all match
  if (/[?&]devastate=1/.test(location.search)) destruction.forceCalamity = true;   // QA only: lets a level-3 super devastate
  // animation-driven hit timing: moves whose library clip is marked "timing": "clip" take their frame data from the clip
  const timing = {}; for (const id of new Set((cfg.teams || []).flat())) { const a = lookFor(id).arch, t = clipTimings(id, a, profileFor(id, a).style); if (t) timing[id] = t; }
  const sim = new Sim({ story: !!cfg.story, cpu: cfg.ai || null, teams: cfg.teams, stats: cfg.training && cfg.trainingBehavior === 'fight' ? id => Object.assign({}, cfg.stats?.(id), id === 'dummy' ? { fights: cfg.dummyType === 'stationary' ? 'brute' : 'striker', power: cfg.dummyType === 'stationary' ? 1.3 : 1.05 } : null) : cfg.stats, mods: cfg.mods,   // v1.52 (Aaron, about the straw post on Attack: "it should deal damage"): a dummy told to attack hits for real, and the post hits like a tree
     roundSeconds: cfg.roundSeconds, bestOf3: cfg.bestOf3, rounds: cfg.rounds, training: cfg.training, tfLocked: cfg.tfLocked || null, startForm: cfg.startForm || null, startStage: cfg.startStage || null, quickIntro: !!cfg.quickIntro, timing, healthLayers: cfg.healthLayers || null,
    // v1.30 raised tournament rings: over the edge loses the whole match in tournaments (cfg.ringOut 'lose'); anywhere else you climb back in
    ring: !cfg.net && RINGS[cfg.stage?.id] ? Object.assign({ mode: cfg.ringOut === 'lose' ? 'lose' : 'return' }, RINGS[cfg.stage.id]) : null });
  const hud = new HUD(root, cfg, sim);
  const audio = new FightAudio(base); audio.vol = cfg.volume ?? .8; audio.mute = !!cfg.mute; if (!audio.mute) audio.preload();
  { const qp = /[?&]phys=([\d.]+)/.exec(location.search); setPhysicsIntensity(qp ? +qp[1] : cfg.physics ?? 1); }

  // Models
  const palettes = resolvePalettes(cfg.teams, cfg.palettes);
  const models = sim.sides.map((sd, s) => sd.team.map((f, i) => { f.outfitPal = (cfg.outfits && cfg.outfits[s] && cfg.outfits[s][i]) || +((/[?&]outfit=([\d,]+)/.exec(location.search) || [, ''])[1].split(',')[s] || 0); f.colorPal = palettes[s][i] || 0; const m = buildFighterModel(modelLookId(f.id, cfg.dummyType), palettes[s][i]); scene.add(m); m.visible = false; return m; }));
  const brains = [0, 1].map(s => cfg.ai?.[s] ? new Brain(cfg.aiLevel?.[s] || cfg.aiLevel || 'normal', cfg.training && s === 1 ? (cfg.trainingBehavior || 'idle') : 'fight') : null);
  // v1.33.4 (Aaron: Diastre the second time "even more relentless in attacking, better at defense"): a story boss can push its
  // brain past its difficulty level - more pressure and more blocks, quicker reactions
  brains.forEach((b, s) => { const t = cfg.aiTune?.[s]; if (b && t) b.L = { ...b.L, ultFirst: !!t.ultFirst, aggr: Math.min(.98, b.L.aggr + (t.aggr || 0)), block: Math.min(.96, b.L.block + (t.block || 0)), react: Math.max(2, b.L.react - (t.react || 0)), think: Math.max(3, b.L.think - (t.think || 0)) }; });

  destruction.onLand = k => { if (ctx) ctx.camShake = Math.max(ctx.camShake, k); };
  destruction.onSound = (k, v, r) => { if (ctx) ctx.audio.play(k, v, r); };
  ctx = {
    destruction, renderer,
    cfg, root, scene, camera, stage, detail, fx, sim, hud, audio, models, brains,
    acc: 0, last: performance.now(), camShake: 0, camShot: null, camSide: 1, camPos: new THREE.Vector3(0, 2.4, 9), camLook: new THREE.Vector3(0, 1, 0),
    paused: false, ended: false, net: cfg.net || null, remoteInput: blankInput(), snapQueue: [], perf: { t: 0, n: 0, pr: pixelRatioFor(perfTier(), root.clientWidth || window.innerWidth, root.clientHeight || window.innerHeight) }, calm: !!cfg.calmCamera || REDUCED,
    poseTmp: lerpPose(POSES.stance, POSES.stance, 0), time: 0, ghosts: {}, vignette: 0,
    sprites: sim.sides.map(sd => sd.team.map(() => undefined)), useMeshes: (cfg.meshes === true || /[?&]meshes=1/.test(location.search)) && !/[?&](rig|sprites)=1/.test(location.search), useSprites: cfg.sprites !== false && !/[?&]rig=1/.test(location.search)
  };
  if (cfg.tutorial && brains[1]) { try { ctx.tut = createTutorial(ctx); } catch (e) { console.error('[CW3D tutorial]', e); } }
  // real 3D bodies (rebuilt from turnarounds) take priority over the 2.5D art when a fighter has one
  const thisCtx = ctx;
  // rigged GLB models (Tripo/Meshy/Rodin/artist) are used whenever the index lists one, even with the experiment off
  // v0.98: models prepared during the VS screen (CW3D.prepareFight) attach right here, before the first frame is drawn,
  // so nobody starts as a stand-in. Anything not prepared (dev links, a skipped VS screen) still loads in the background.
  // v1.28.13 Aaron: team fights lag. Benched teammates and transformation models were hidden at the warm-up, so their
  // textures went to the GPU (and late-loaded shaders compiled) the first time they appeared - a hitch on every tag-in or
  // transformation. Upload / compile each body as soon as it is attached instead.
  const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
  // v1.29.0 a shader is built for where it is drawn. The warm-up compiled for the canvas, but the fight is drawn into the
  // composer's buffer, so those shaders were never used and every first hit, shot and slash still froze to build its own.
  const compileForFight = (what, target) => { const prev = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); try { renderer.compile(what, camera, target || null); } finally { renderer.setRenderTarget(prev); } };
  const warmGPU = root => { try { compileForFight(root, scene);
    root.traverse(o => { if (!o.material) return; for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) for (const k of TEX_KEYS) if (mt[k] && mt[k].image) renderer.initTexture(mt[k]); }); } catch (err) { /* draws it on first use instead */ } };
  // v1.28.17 (baseline: estimated texture memory 405 MB in a 1v1, 597 MB in 2v2, 725 MB in 3v3 - every benched teammate and
  // every transformation keeps its 2048 maps resident). In team fights fighter maps are uploaded at 1024 (a quarter of the
  // memory; a fighter is a few hundred pixels tall on screen). The full-size image is kept, so a later 1v1 restores it.
  const TEX_CAP = (cfg.teams || []).some(t => t && t.length > 1) ? 1024 : 0;
  const capTextures = root => capTexturesTo(root, TEX_CAP);
  // v1.47 a body that arrives mid-fight is fitted with the fighter standing at the origin facing forward, then put back (the tutorial's
  // Kekkushin ended up facing away: its rest pose had been read while it was turned)
  const attachBody = (s, i, f, g, e, gid) => { const m = models[s][i], p = m.position.clone(), q = m.quaternion.clone(), k = m.scale.clone(); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.updateMatrixWorld(true); try { attachBody0(s, i, f, g, e, gid); } finally { m.position.copy(p); m.quaternion.copy(q); m.scale.copy(k); m.updateMatrixWorld(true); } };
  const attachBody0 = (s, i, f, g, e, gid) => {
    const m = models[s][i]; if (m.userData.glbBase) return;
    attachGLB(m, g, e, f.H); m.userData.chinId = gid; setGLBHue(m, f.colorPal); const G = m.userData.glb;
    for (const [form, path] of Object.entries(e.forms || {})) {   // v0.97 transformation models, swapped in by syncForm
      const fe = { glb: path, yaw: e.yaw }, fg = glbNow(gid + ':' + form, fe);
      const put = x => { if (ctx === thisCtx) { attachGLB(m, x, { yaw: e.yaw, height: e.height, headScale: e.headScale }, f.H, { form }); setGLBHue(m, f.colorPal); m.userData.formKey = null;
        const FG = (m.userData.glbForms || {})[form]; if (FG && e.wings && e.wings[form]) { const W = new WingRig(FG, e.wings[form]); if (W.ok) FG.wings = W; }
        if (FG && FG.g) { FG.physKey = f.id + ':' + form; autoHair(f.id + ':' + form, FG, f.H); capTextures(FG.g); warmGPU(FG.g); } } };   // v1.28.17 forms can have hair chains too
      if (fg) put(fg); else loadGLB(gid + ':' + form, fe, 3).then(put).catch(err => console.error('[CW3D] form model failed:', { fighter: gid, variant: form, path, reason: err.reason || String(err) }));
    }
    if (/[?&]smtest=1/.test(location.search)) devTestChains(G.g, G.B, f.H);
    else { let own = false; G.g.traverse(o => { if (o.isBone && /^SM_Hair_/.test(o.name)) own = true; }); autoHair(own ? glbId(f) : gid === glbId(f) && !HAIR[gid] ? f.id : glbId(f), G, f.H); }   // v1.55.1 an outfit without hair joints of its own uses the fighter's hair settings
      // v1.17 hair that follows turns (Nico's locks, Semuda's hair) on rigs without hair bones
    m.userData.clips = new ClipPlayer(G.g, g, e);                 // the model's own animation clips, if any
    physicsReady.then(() => { if (ctx !== thisCtx) return; m.userData.sec = new SecondaryRig(f.id, G.g, G.B, f.H);   // hair / cloth / accessories (+ age-gated body)
      console.info('[CW3D] physics', m.userData.sec.report(), '| clips:', Object.keys(m.userData.clips.map).join(', ') || 'none (procedural moves)'); });
    capTextures(G.g); warmGPU(G.g); perfMark('model loaded: ' + gid);
    if (!_glassMat && sim.sides.some(sd => sd.team.some(x => x.id === 'semuda'))) { setGlass(m, true); try { compileForFight(G.g, scene); } catch (err) {} setGlass(m, false); }
    reportAssets(ctx);
  };
  let attachedNow = 0;
  const eachGLB = fn => sim.sides.forEach((sd, s) => sd.team.forEach((f, i) => { const gid = glbId(f); const e = devGLB(gid) || glbEntry(gid); if (e) fn(s, i, f, e, gid); }));
  if (meshReadyFlag) eachGLB((s, i, f, e, gid) => { const g = glbNow(gid, e); if (g) { attachBody(s, i, f, g, e, gid); attachedNow++; } });
  // shaders now, not at FIGHT (v1.27.16 every effect's too). v1.29.0 it waits for the arena: a stage adds its own lamps when it
  // finishes loading, and a different number of lights means different shaders, so everything warmed up before that was wasted.
  // Runs again, still behind the flash, when a stage break swaps the arena.
  ctx.compileFor = compileForFight;
  ctx.warmUp = () => { try { compileForFight(scene); fx.prewarm(compileForFight, camera); } catch (err) { console.warn('[fx] prewarm', err); } };
  if (ready0.v) { stageLamps(); ctx.warmUp(); }
  meshIndexReady.then(() => eachGLB((s, i, f, e, gid) => {
    if (models[s][i].userData.glbBase) return;
    loadGLB(gid, e, i === 0 ? 9 : 6).then(g => { if (ctx === thisCtx) attachBody(s, i, f, g, e, gid); })
      .catch(err => console.error('[CW3D] rigged model failed, using the art instead:', { fighter: f.id, variant: 'base', path: e.glb, reason: err.reason || String(err) }));
  }));
  if (ctx.useMeshes) meshIndexReady.then(() => {
    sim.sides.forEach((sd, s) => sd.team.forEach((f, i) => {
      if (!hasMesh(f.id) || devGLB(f.id) || glbEntry(f.id)) return;
      ctx.meshPending = (ctx.meshPending || 0) + 1;
      loadMesh(f.id).then(d => { if (ctx !== thisCtx) return; const m = models[s][i]; attachMesh(m, d); m.userData.mesh3dOn = true; reportAssets(ctx); })
        .catch(e => console.warn('[CW3D] 3D model failed, using the art instead:', f.id, e));
    }));
  });
  Promise.all([spriteManifest, meshIndexReady]).then(() => reportAssets(ctx));
  if (ctx.net) setupNet(ctx);
  window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
  window.addEventListener('keydown', onCtrlKey); document.addEventListener('cwFightKeys', onKeysChanged);
  window.addEventListener('resize', onResize); onResize();
  running = true;
  // v1.04 arena gate: a dark cover (and a held sim) until the stage reports ready; no bare floor on a cold start
  ctx.stageReady = ready0.v; ctx.holdSim = !ready0.v; ctx.holdSince = performance.now();
  if (!ready0.v) { const cv = document.createElement('div'); cv.className = 'cw3d-arenacover'; cv.innerHTML = '<span>Preparing the arena…</span>'; root.appendChild(cv); }
  prewarmLinked(cfg.stage?.id);
  ctx.raf = requestAnimationFrame(loop);
  return ctx;
}

// Costume colors: requested slots, then mirror matches (same fighter on both sides) get a different slot automatically.
// reflections: wet floors, metal and fighters pick up the stage painting
function stageEnv(scene, st) {
  setFighterLift(st.lift);
  if (st.rim) FIGHTER_LOOK.rim.copy(st.rim.isLight ? st.rim.color : st.rim).multiplyScalar(.7);   // 3D fighters take the stage's rim colour
  if (ctx && ctx.fx) ctx.fx.wetFloor = !!st.wet;
  setTimeout(() => { if (ctx && ctx.scene === scene && ctx.destruction && (ctx.stage === st || !ctx.destruction.stage)) ctx.destruction.attach(st); }, 0);
  stageReflections(scene, st);
}
function stageReflections(scene, st) {
  if (perfTier() >= 4) { scene.environment = null; return; }   // v1.30.3 Lowest: no reflections at all
  try { if (st.bgTex) { const t = st.bgTex.clone(); t.mapping = THREE.EquirectangularReflectionMapping; t.repeat.set(1, 1); t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); scene.environment = rt.texture; scene.environmentIntensity = st.wet ? .7 : .35; pm.dispose(); scene.userData.envRT = rt; scene.userData.envSrc = t; } } catch (e) {}
}

// ---------------------------------------------------------------------------
// STAGE BREAKS (v0.84): a fighter launched hard into the arena edge smashes through the wall, and a throw slam can
// break through the floor, into a connected area, Mortal Kombat / Naruto / Bloody Roar style. Purely presentation:
// the sim pauses for the cut, the fight continues where it was, nothing about damage or positions changes.
// side = through the wall; below = through the floor. One break per round, never in training or online.
const STAGE_LINKS = {
  forest: { side: 'moonlitRuins' }, moonlitRuins: { side: 'stoneRuins' }, stoneRuins: { side: 'forest' },
  redForest: { side: 'southernRidge' }, southernRidge: { side: 'redForest' },
  hall: { side: 'courtyard', below: 'stoneCorridor' }, courtyard: { side: 'hall', below: 'stoneCorridor' }, stoneCorridor: { side: 'hall' },
  experimentLab: { side: 'ruinedLab' }, ruinedLab: { side: 'experimentLab' },
  academy: { side: 'terraPlaza', below: 'terraPlaza' }, terraPlaza: { side: 'academy' },
  village: { side: 'forest' }, dojo: { side: 'village' }, airship: { below: 'southernRidge' }, finalArena: { side: 'terraPlaza' },
  umoyaRoad: { side: 'forest' }, prisonerWing: { side: 'hall' }, hallCollapse: { side: 'courtyard' }, fortressRoof: { side: 'courtyard' }, ariesCity: { side: 'courtyard' }, hathorGrounds: { side: 'academy' }   // v1.28.4
};
// v1.28.4 (Amber, trying one stage break before more art): in Versus, the floor of Dammo's fortress gives way into the
// Fortress Prisoner Wing below - a big hit or a throw slam cracks it, both fighters drop, the round carries on with the
// same health and timer. Not manga canon (the wing being directly below is a pitch), so Story keeps the old links.
const STAGE_LINKS_VERSUS = { hall: { below: 'prisonerWing' }, hallCollapse: { below: 'prisonerWing' }, fortressRoof: { below: 'hall' } };
function linksFor(id, cfg) { const base = STAGE_LINKS[id], vs = cfg && !cfg.story ? STAGE_LINKS_VERSUS[id] : null; return vs ? Object.assign({}, base, vs) : base; }
const STAGE_FILES = { forest: 'bg_forest.jpg', moonlitRuins: 'bg_moonlit_ruins.jpg', stoneRuins: 'bg_mystical_forest_ruins.jpg', redForest: 'bg_red_forest.jpg',
  southernRidge: 'bg_southern_ridge.jpg', hall: 'bg_fortress_hall.jpg', courtyard: 'bg_fortress_courtyard.jpg', stoneCorridor: 'bg_stone_corridor.jpg',
  experimentLab: 'bg_experiment_lab.jpg', ruinedLab: 'bg_ruined_lab.jpg', academy: 'bg_kemt_academy.jpg', terraPlaza: 'bg_terra_registration_plaza.jpg',
  village: 'bg_mountain_village.jpg', dojo: 'bg_dojo_ruins.jpg', airship: 'bg_airship_deck.jpg', darkEsplanade: 'bg_dark_esplanade.jpg', finalArena: 'bg_tournament_arena.jpg',
  badgeTrials: 'bg_terra_registration_plaza.jpg', umoyaRoad: 'bg_umoya_road_forest.webp', prisonerWing: 'bg_fortress_prisoner_wing.webp',
  hallCollapse: 'bg_fortress_hall_collapse.webp', fortressRoof: 'bg_fortress_roof.webp', ariesCity: 'bg_aries_city_aftermath.webp', hathorGrounds: 'bg_hathor_training_grounds.webp' };
function stageInfo(cfg, id) {
  const g = cfg.stageInfo && cfg.stageInfo(id);
  return { url: (g && g.url) || `${cfg.base || '../'}assets/${STAGE_FILES[id] || 'bg_forest.jpg'}`, name: (g && g.name) || id.replace(/([A-Z])/g, ' $1').toUpperCase() };
}
// v1.28.5 (Amber: "that broke too easily"): a floor doesn't go on the first big hit. Throw slams and spikes put 2 points of
// damage into it, any other heavy unblocked blow 1; every impact leaves a crack where it landed, and once the floor has
// taken 6 points the next slam / spike / very heavy blow (pow 2+) breaks it. Resets each round with the one-break limit.
function floorImpact(e) {
  const c = ctx; if (!c || c.cfg.training || c.net || c.breakT > 0 || (c.breaksThisRound || 0) >= 1) return;
  const here = c.stageId || c.cfg.stage?.id; if (!linksFor(here, c.cfg)?.below) return;
  const slam = (e.eff === 'slam' && e.move === 'throw') || e.eff === 'spike', pow = e.pow || 1;
  const pts = slam ? 2 : pow >= 1.7 ? 1 : 0; if (!pts) return;
  if ((c.floorDmg || 0) >= 6 && (slam || pow >= 2)) { tryStageBreak('below', e); return; }
  c.floorDmg = (c.floorDmg || 0) + pts;
  if (c.destruction) c.destruction.crack(e.x * .97, e.z * .97, .5 + c.floorDmg * .18);
  c.fx.dust(new THREE.Vector3(e.x, .05, e.z), .8 + c.floorDmg * .12); c.camShake = Math.max(c.camShake || 0, .08 + c.floorDmg * .015);
  if (c.floorDmg >= 6 && !c.floorWarned) { c.floorWarned = true; c.hud.say('THE FLOOR IS GIVING WAY!', false, 60); }
}
function tryStageBreak(kind, e) {
  const c = ctx; if (!c || c.cfg.training || c.net || c.cfg.stageBreaks === false || c.breakT > 0) return false;
  const here = c.stageId || c.cfg.stage?.id; const to = linksFor(here, c.cfg)?.[kind];
  if (!to || (c.breaksThisRound || 0) >= 1 || !nextFor(c, to)) return false;   // v1.51 the wall only goes when what is behind it is ready
  // v1.30.1 (Amber's diagram): someone is THROWN into the next area - grab, release, then the thrower's own view. The wall only
  // goes when the body reaches it (stagefall.js calls back)
  if (kind === 'side' && !calmFalls(c)) {
    if (c.sim.phase !== 'fight' || c.fall || c.tfScene) return false;
    const d = s => { const f = c.sim.f(s); return Math.hypot(f.x - e.x, f.z - e.z) - (f.state === 'launched' || f.state === 'down' ? 1 : 0); }, l = Math.hypot(e.x, e.z) || 1, vs = d(0) < d(1) ? 0 : 1;
    if ([0, 1].some(s => c.sim.f(s).hp <= 0 || c.sim.f(s).dead)) return false;
    c.breaksThisRound = (c.breaksThisRound || 0) + 1; startThrow(c, { x: e.x / l, z: e.z / l }, vs, () => breakStage(kind, e, to)); return true;
  }
  c.breaksThisRound = (c.breaksThisRound || 0) + 1; return breakStage(kind, e, to);
}
function breakStage(kind, e, to) {
  const c = ctx; if (!c) return false;
  const at = new THREE.Vector3(e.x, kind === 'below' ? 0 : (e.y || 1), e.z);
  const { fx, hud, audio } = c;
  // the smash: debris, a shock ring, the big shake, then a flash cut to the next area
  const thrown = !!(c.fall && c.fall.phase);   // seen from the thrower's eyes: the pieces fly out past the body, never in front of it
  for (let i = 0; i < (thrown ? 46 : 70); i++) {
    if (thrown) { const D = c.fall.dir, w = (Math.random() < .5 ? -1 : 1) * (1.8 + Math.random() * 3.2); fx.norm.spawn(at.clone().addScaledVector(D, 3.5 + Math.random() * 2).add(new THREE.Vector3(-D.z * w, Math.random() * 2.2 - .6, D.x * w)), new THREE.Vector3(D.x * (4 + Math.random() * 6) - D.z * w, 2 + Math.random() * 5, D.z * (4 + Math.random() * 6) + D.x * w), fx.color(['#6a5a4a', '#8a7a6a', '#4a3a30', '#b0a090'][i % 4]), .1 + Math.random() * .16, 1.3 + Math.random(), 14, .2, 0); continue; }
    const v = new THREE.Vector3((Math.random() - .5) * 9, kind === 'below' ? 4 + Math.random() * 8 : 2 + Math.random() * 7, (Math.random() - .5) * 9);
    if (kind === 'side') { const out = at.clone().setY(0).normalize(); v.addScaledVector(out, 6 + Math.random() * 6); }
    fx.norm.spawn(at.clone().add(new THREE.Vector3((Math.random() - .5) * 1.2, Math.random() * 1.5, (Math.random() - .5) * 1.2)), v,
      fx.color(['#6a5a4a', '#8a7a6a', '#4a3a30', '#b0a090'][i % 4]), .12 + Math.random() * .22, 1.4 + Math.random(), 14, .2, 0);
  }
  // v1.17: the obstacle itself goes (trees / walls / pillars at the edge knocked down, the floor cracked open) so the wide
  // shot has something to show; the flash orb is smaller so the flying body stays readable through it
  if (c.destruction) { if (kind === 'side') c.destruction.knockInto(e.x, e.z, 2.6); c.destruction.crack(e.x * .97, e.z * .97, kind === 'below' ? 2.2 : 1.2); }
  if (!thrown) fx.explosion(at.clone(), '#ffe0b0', .85); if (!thrown) fx.ring(at.clone(), '#ffffff', 5, .5, kind === 'below' ? new THREE.Vector3(0, 1, 0) : undefined);
  c.camShake = .35; audio.play('heavy', 1, 1); audio.play('land', 1, .6);
  if (!thrown) hud.say(kind === 'below' ? 'FLOOR BREAK!' : 'STAGE BREAK!', true, 70);
  c.breakT = 1.5; c.breakTo = to; c.breakSwapped = false; c.breakKind = kind;
  // v1.30 who went through it, and which way they are travelling (stagefall.js carries them on in the next area)
  { const d = s => { const f = c.sim.f(s); return Math.hypot(f.x - e.x, f.z - e.z) - (f.state === 'launched' || f.state === 'down' ? 1 : 0); }, l = Math.hypot(e.x, e.z) || 1; c.breakVictim = d(0) < d(1) ? 0 : 1; c.breakDir = { x: e.x / l, z: e.z / l }; }
  // v1.17 (Shun: keep the speed lines and the launch close-up, widen to see the obstacle break, carry the motion into the
  // landing): for the first half-second the fight keeps running in slow motion while the camera pulls wide enough to see
  // the wall / floor go, THEN the flash cut; after the reveal the flying body is still in the air and lands in the new area.
  c.camShot = { type: 'break', t: 0, dur: .62, at: at.clone(), kind };
  hud.speed.classList.add('on'); clearTimeout(c.speedT); c.speedT = setTimeout(() => ctx && ctx.hud.speed.classList.remove('on'), 520);
  let fade = c.root.querySelector('.cw3d-breakfade');
  if (!fade) { fade = document.createElement('div'); fade.className = 'cw3d-breakfade'; c.root.appendChild(fade); }
  // v1.17: the flash is driven from the game clock (updateStageBreak), not a CSS timer, so it lines up with the slow-motion
  // widen and the swap on any frame rate
  fade.className = 'cw3d-breakfade js ' + (kind === 'below' ? 'down' : 'side'); fade.style.opacity = '0'; c.breakRevealT = -1;
  return true;
}
// v1.04 arena gating: while the stage is loading the fight does not run (sim held, cover up); a stuck load gives up after
// 8 s and shows the arena anyway rather than hanging (logged), so a fight can never wait forever
function arenaReady(warm) {
  const c = ctx; if (!c) return; stageLamps(); if (c.warmUp && !warm) c.warmUp(); c.stageReady = true; c.holdSim = false;
  if (c.root.querySelector('.cw3d-breakfade.js')) c.breakRevealT = 0;   // v1.17: the game-clock reveal
  if (c.pendingStage) { moveCameo(c); const nm = c.pendingStage; c.pendingStage = null; if (c.hud.stageName) c.hud.stageName.textContent = nm; c.camShot = { type: 'breakLand', t: 0, dur: 1.2 };
    // v1.28.5 ...and come down from above into the new area with the rubble; the fight waits until they land
    for (const s of [0, 1]) c.sim.f(s).cine = null;
    if (c.fall && c.fall.phase) afterSwap(c);   // v1.30.1 thrown through the air: carry on where the flash cut in
    else if (!calmFalls(c)) startSequence(c, c.breakKind);
    else if (c.breakKind === 'below') { c.fall = { t: 0, dur: .95, h: 7 }; c.dropY = 7; } }
  const fade = c.root.querySelector('.cw3d-breakfade'); if (fade && fade.classList.contains('hold')) { fade.classList.remove('hold'); fade.classList.add('reveal'); }
  const cover = c.root.querySelector('.cw3d-arenacover'); if (cover) { cover.classList.add('off'); setTimeout(() => cover.remove(), 400); }
}
// v1.29.0 Low graphics: the arena's own lamps keep their flames and glow but stop lighting every pixel around them
function stageLamps(st) { const G = st ? st.group : ctx && ctx.stage && ctx.stage.group; if (!G) return; const on = perfTier() < 3; G.traverse(o => { if (o.isPointLight) o.visible = on; }); }
// the old gentle descent: for people who ask their device for less motion, and ?fall=calm to compare the two
const calmFalls = c => REDUCED || /[?&]fall=calm/.test(location.search) || c.cfg.calmFalls === true;
function checkArenaHold() {
  const c = ctx; if (!c || !c.holdSim) return;
  if (performance.now() - (c.holdSince || 0) > 8000) { console.warn('[CW3D] arena still loading after 8 s - revealing anyway'); arenaReady(); }
}
// warm the browser cache with the paintings of the areas a stage break can lead to, so the hold is usually invisible
function prewarmLinked(here) {
  if (!ctx) return; const L = linksFor(here, ctx.cfg); if (!L) return;
  for (const to of Object.values(L)) { try { const u = stageInfo(ctx.cfg, to).url; if (u) { const im = new Image(); im.decoding = 'async'; im.src = u; } } catch (e) {} }
}
// v1.51 (a tester's video, iPhone: "there's a white screen as you're doing the special move... glitch?"): the next arena used to be built under the
// flash. Its lamps are different, so every fighter and effect needed new shaders on top of its own: about 30 at once, three seconds frozen and
// two more of plain white. Now it is built, compiled and drawn once out of sight while the round is being introduced, a small piece per frame,
// and the break only swaps two finished groups. Until it is ready the wall holds: nobody ever waits for a stage break.
function nextFor(c, id) { const n = c.nexts && c.nexts[id]; return n && n.ready ? n : null; }
function nextIn(c, n) {   // the arena as it will be: ours out, the next one in. Undone by nextOut in the same frame
  const S = c.scene; n.keep = { fog: S.fog, env: S.environment, ei: S.environmentIntensity, g: [c.stage.group, c.detail && c.detail.group, c.destruction && c.destruction.propSet && c.destruction.propSet.group].filter(g => g && g.parent === S) };
  n.keep.g.forEach(g => S.remove(g)); n.groups.forEach(g => S.add(g)); S.fog = n.scene.fog; S.environment = n.scene.environment; S.environmentIntensity = n.scene.environmentIntensity;
}
function nextOut(c, n) { const S = c.scene, k = n.keep; n.groups.forEach(g => n.scene.add(g)); k.g.forEach(g => S.add(g)); S.fog = k.fog; S.environment = k.env; S.environmentIntensity = k.ei; n.keep = null; }
function prepareNext(c, dt) {
  if (c.net || c.cfg.training || c.cfg.tutorial === true || (c.tut && c.tut.active) || c.cfg.stageBreaks === false || !c.stageReady || c.holdSim || c.tfScene || c.fall || c.breakT > 0 || c.paused) return;
  const here = c.stageId || c.cfg.stage?.id, ids = Object.values(linksFor(here, c.cfg) || {}); if (!ids.length) return;
  const N = c.nexts || (c.nexts = {}); for (const id in N) if (N[id].ready && N[id].tier !== perfTier()) { N[id].ready = false; N[id].jobs = null; }   // the graphics level stepped: other lamps, other shaders. Rehearse again
  let n = ids.map(id => N[id]).find(q => q && !q.ready && !q.failed);
  if (!n) {
    const id = ids.find(q => !N[q]); if (!id) return;
    if ((c.breaksThisRound || 0) >= 1 && c.sim.phase === 'fight') return;   // no second break this round: leave it for the next intro
    c.nextWait = (c.nextWait || 0) + dt; const all = c.models.every(t => t.every(m => m.userData.glbBase || !m.userData.rig));
    if (!(c.sim.phase !== 'fight' && all && c.nextWait > .25) && c.nextWait < 6) return;   // between rounds and in the intro; a quick intro waits a little, then goes anyway
    c.nextWait = 0; n = N[id] = { id, scene: new THREE.Scene(), groups: [], t: 0, jobs: null, ready: false };
    try {
      n.stage = buildStage(n.scene, stageInfo(c.cfg, id).url, st => { n.props = new PropSet(n.scene, null, c.cfg.quality || 'high'); n.props.build(id, st.kit ? st.kit.heightAt : undefined, st).catch(e => console.warn('[CW3D] next props', e)).then(() => { n.loaded = true; }); }, id, { crowd: c.cfg.crowd !== false, quality: c.cfg.quality });
    } catch (e) { n.failed = true; console.warn('[CW3D] next arena failed', id, e); }
    return;
  }
  n.t += dt; if (!n.loaded || n.t < .4) return;
  const q = (what, fn) => n.jobs.push([what, fn]), withNext = fn => { nextIn(c, n); try { fn(); } finally { nextOut(c, n); } };
  if (!n.jobs) {
    n.jobs = []; n.tier = perfTier();
    q('env', () => { if (n.scene.userData.envRT) { n.scene.userData.envRT.dispose(); n.scene.userData.envSrc.dispose(); } stageReflections(n.scene, n.stage); stageLamps(n.stage); applyShadows(renderer, n.scene); });
    if (!n.detail) q('detail', () => { n.detail = buildDetail(n.scene, n.stage, { off: c.cfg.stageDetail === false, tier: perfTier() }); n.groups = [n.stage.group, n.detail.group, n.props && n.props.group].filter(Boolean); });
    q('list', () => {
      const parts = n.groups.flatMap(g => g.children.slice()), done = new Set(), texs = new Set();
      for (const o of parts) { let fresh = false; o.traverse(x => { for (const m of [].concat(x.material || [])) { if (!done.has(m)) { done.add(m); fresh = true; } for (const k in m) if (m[k] && m[k].isTexture && m[k].image) texs.add(m[k]); } }); if (fresh) q('compile', () => withNext(() => c.compileFor(o, c.scene))); }
      c.models.flat().forEach(m => q('fighter', () => withNext(() => c.compileFor(m, c.scene))));
      q('effects', () => withNext(() => { c.compileFor(c.scene); c.fx.prewarm((w, t) => c.compileFor(w, t || c.scene), c.camera); }));
      texs.forEach(t => q('texture', () => renderer.initTexture(t)));
      for (let i = 0; i < 20; i++) q('wait', () => {});   // the driver links the shaders on its own threads: asking too soon would make us wait for it
      q('draw', () => withNext(() => {   // drawn once, everything in view, into a buffer the next frame paints over: shapes and shadow shaders go up too
        const cull = []; n.groups.forEach(g => g.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } })); const prev = renderer.getRenderTarget();
        try { renderer.setRenderTarget(composer.renderTarget1); renderer.render(c.scene, c.camera); } finally { renderer.setRenderTarget(prev); cull.forEach(o => { o.frustumCulled = true; }); } }));
    });
  }
  const job = n.jobs.shift();
  if (job) { try { job[1](); } catch (e) { console.warn('[CW3D] next arena step', job[0], e); if (job[0] === 'env' || job[0] === 'detail') n.failed = true; } }
  else { n.ready = true; console.info('[CW3D] next arena ready: ' + n.id); }
}
function updateStageBreak(dt) {
  const c = ctx; if (!c || !(c.breakT > 0 || c.breakRevealT >= 0)) return;
  if (c.breakT > 0) c.breakT -= dt;
  const fade = c.root.querySelector('.cw3d-breakfade.js');
  if (fade) {   // 0-0.42 s clear (the widen), white by 0.55 s, held while the next arena builds, then 0.4 s reveal
    const el = 1.5 - Math.max(0, c.breakT);
    if (c.breakRevealT >= 0) { c.breakRevealT += dt; const o = Math.max(0, 1 - c.breakRevealT / .4); fade.style.opacity = String(o); if (o <= 0) { c.breakRevealT = -1; fade.className = 'cw3d-breakfade'; fade.style.opacity = ''; } }
    else if (!c.stageReady && c.breakSwapped) fade.style.opacity = '1';
    else fade.style.opacity = String(Math.min(1, Math.max(0, (el - .42) / .13)));
    fade.style.backgroundPosition = fade.classList.contains('down') ? `0 ${Math.min(100, el / 1.45 * 100)}%` : `${Math.min(100, el / 1.45 * 100)}% 0`;
  }
  // v1.28.5 the fall (Amber: "where's the falling?"): both fighters drop through the hole before the flash
  if (c.breakKind === 'below' && c.breakT > 0 && !c.breakSwapped) { const el = 1.5 - c.breakT, u = Math.max(0, Math.min(1, (el - .16) / .4)); c.dropY = -4.5 * u * u; if (u > 0 && !calmFalls(c)) for (const s of [0, 1]) c.sim.f(s).cine = 'panic'; }
  // v1.30 through the wall: the body keeps going instead of bouncing off the edge
  if (c.breakKind === 'side' && c.breakT > 0 && !c.breakSwapped && !calmFalls(c) && !c.fall) { const el = 1.5 - c.breakT; c.breakFly = Math.min(1, el / .55); c.sim.f(c.breakVictim).cine = 'blown'; } else c.breakFly = 0;
  if (!(c.breakT > 0)) return;
  if (!c.breakSwapped && c.breakT < .95) {   // under the flash: swap the arena
    c.breakSwapped = true;
    const info = stageInfo(c.cfg, c.breakTo);
    c.detail && c.detail.dispose(); c.stage.dispose && c.stage.dispose();
    if (c.destruction) { c.destruction.dispose(); c.destruction = new Destruction(c.scene, c.fx, c.cfg.quality || 'high'); c.destruction.onLand = k => { c.camShake = Math.max(c.camShake, k); }; c.destruction.onSound = (k, v, r) => c.audio && c.audio.play(k, v, r); }
    // v1.04: hold the cover (and the fight) until the destination is built, then reveal it; stage name updates with it
    c.stageReady = false; c.holdSim = true; c.holdSince = performance.now();
    const fade = c.root.querySelector('.cw3d-breakfade'); if (fade && !fade.classList.contains('js')) fade.classList.add('hold');   // (v1.17 js flash holds itself)
    const nx = nextFor(c, c.breakTo); delete c.nexts[c.breakTo];   // built and warmed up in advance (prepareNext)
    nx.groups.forEach(g => c.scene.add(g)); c.scene.fog = nx.scene.fog; c.scene.environment = nx.scene.environment; c.scene.environmentIntensity = nx.scene.environmentIntensity; Object.assign(c.scene.userData, nx.scene.userData);
    for (const id in c.nexts) if (id !== c.breakTo) { disposeScene(c.nexts[id].scene); delete c.nexts[id]; }
    c.stage = nx.stage; c.stageId = c.breakTo; { const d = c.stage.dispose, e = nx.detail.dispose; c.stage.dispose = () => { d && d(); nx.stage.group.removeFromParent(); }; nx.detail.dispose = () => { e && e(); nx.detail.group.removeFromParent(); }; }   // they were built in a scene of their own
    // v1.17 (Shun: update HUD and scenery together): the new name goes up on the frame the new arena is revealed
    c.pendingStage = info.name;
    prewarmLinked(c.breakTo);
    c.detail = nx.detail; c.detail.attachCamera(c.camera); c.detail.fit && c.detail.fit();
    c.sprites.flat().forEach(sp => sp && sp.base.copy(c.stage.spriteTint || new THREE.Color('#fff')));
    c.fx.clearAll && c.fx.clearAll();
    console.info(`[CW3D] stage break -> ${c.breakTo}`);
    setFighterLift(c.stage.lift); if (c.stage.rim) FIGHTER_LOOK.rim.copy(c.stage.rim.isLight ? c.stage.rim.color : c.stage.rim).multiplyScalar(.7); c.fx.wetFloor = !!c.stage.wet;
    c.destruction.attach(c.stage, nx.props);
    arenaReady(true);
  }
}

// v1.28.5 the drop into the area below: free fall from fall.h (y = h * (1 - (t/dur)^2)) with rubble falling alongside,
// then a landing burst - dust under each fighter, the big shake, the land sound - and the round carries on
function updateFall(dt) {
  if (ctx.fall.kind) { updateSequence(ctx, dt); return; }
  const c = ctx, F = c.fall; F.t += dt; const u = Math.min(1, F.t / F.dur);
  c.dropY = F.h * (1 - u * u);
  if (u < .75 && Math.random() < .7) for (let s = 0; s < 2; s++) { const f = c.sim.f(s);
    c.fx.norm.spawn(new THREE.Vector3(f.x + (Math.random() - .5) * 3, c.dropY + 1 + Math.random() * 3, f.z + (Math.random() - .5) * 3), new THREE.Vector3((Math.random() - .5) * 1.5, -9 - Math.random() * 5, (Math.random() - .5) * 1.5),
      c.fx.color(['#6a5a4a', '#8a7a6a', '#4a3a30', '#b0a090'][(Math.random() * 4) | 0]), .1 + Math.random() * .2, 1.2, 14, .2, 0); }
  if (u >= 1) {
    c.fall = null; c.dropY = 0;
    for (let s = 0; s < 2; s++) { const f = c.sim.f(s), p = new THREE.Vector3(f.x, .05, f.z); c.fx.dust(p, 2.2); c.fx.ring(p, '#d8c8b0', 3.2, .35, new THREE.Vector3(0, 1, 0)); }
    if (c.destruction) { const a = c.sim.f(0), b = c.sim.f(1); c.destruction.crack((a.x + b.x) / 2, (a.z + b.z) / 2, 1.6); }
    c.camShake = .4; c.audio.play('heavy', 1, .9); c.audio.play('land', 1, 1);
  }
}

function resolvePalettes(teams, req) {
  const out = teams.map((t, s) => t.map((id, i) => (req && req[s] && Number.isInteger(req[s][i]) ? req[s][i] : 0) % PALETTES.length));
  teams[1].forEach((id, i) => {
    const used = teams[0].map((x, j) => x === id ? out[0][j] : -1).filter(x => x >= 0);
    if (used.includes(out[1][i])) { let k = 1; while (used.includes(k) && k < PALETTES.length - 1) k++; out[1][i] = k; }
  });
  return out;
}

function disposeScene(scene) {
  const geos = new Set(), mats = new Set(), texs = new Set();
  const addTex = t => { if (t && t.isTexture) texs.add(t); };
  scene.traverse(o => {
    if (o.geometry) geos.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { mats.add(m); for (const k in m) addTex(m[k]); if (m.uniforms) for (const u of Object.values(m.uniforms)) addTex(u && u.value); }
    if (o.isSkinnedMesh && o.skeleton && o.skeleton.boneTexture) addTex(o.skeleton.boneTexture);
  });
  addTex(scene.background); addTex(scene.environment);
  try { scene.userData.envRT && scene.userData.envRT.dispose(); scene.userData.envSrc && scene.userData.envSrc.dispose(); } catch (e) {}
  for (const g of geos) try { g.dispose(); } catch (e) {}
  for (const m of mats) try { m.dispose(); } catch (e) {}
  for (const t of texs) try { t.dispose(); } catch (e) {}
  try { renderer && renderer.renderLists && renderer.renderLists.dispose(); } catch (e) {}
  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}

function stop() {
  running = false;
  if (!ctx) return; setFighterLift(null);
  cancelAnimationFrame(ctx.raf); if (ctx.tfc) { ctx.tfc.end(); ctx.tfc = null; ctx.tfScene = null; ctx.root.classList.remove('cw3d-tfon'); }
  window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('keydown', onCtrlKey); document.removeEventListener('cwFightKeys', onKeysChanged); FK.closePanel(); window.removeEventListener('resize', onResize); if (ctx && ctx.pmKey) window.removeEventListener('keydown', ctx.pmKey);
  ctx.hud.destroy();
  if (ctx.tut) { ctx.tut.dispose(); ctx.tut = null; }
  // v1.28 perf (Aaron's lag): free every GPU buffer this match made. The old pass only freed some geometry; textures and
  // materials piled up each match (measured 56 -> 168 geometries, 49 -> 144 textures after 3 rematches). Anything still
  // cached for the next match (fighter GLBs, props) is simply uploaded again when it is next drawn.
  for (const id in ctx.nexts || {}) disposeScene(ctx.nexts[id].scene);
  disposeScene(ctx.scene);
  if (ctx.net && ctx.net.onStop) ctx.net.onStop();
  if (renderer && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  // v1.28 perf: EffectComposer.dispose() frees only its own two targets - the bloom pass alone holds ~11 more per match
  if (composer) { for (const ps of composer.passes || []) try { ps.dispose && ps.dispose(); } catch (e) {} composer.dispose(); }
  // the shadow map belongs to this match's light
  try { ctx.scene.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); } catch (e) {}
  keys.clear();
  ctx = null;
}

function onResize() {
  if (!ctx || !renderer) return;
  const w = ctx.root.clientWidth || window.innerWidth, h = ctx.root.clientHeight || window.innerHeight;
  ctx.perf.pr = pixelRatioFor(perfTier(), w, h);
  renderer.setPixelRatio(ctx.perf.pr); renderer.setSize(w, h, false);
  composer.setPixelRatio(ctx.perf.pr); composer.setSize(w, h);
  if (fxFor().bloomHalf) bloom.setSize(w * ctx.perf.pr / 2, h * ctx.perf.pr / 2);   // the glow is a blur: half size looks the same for a quarter of the work
  ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix();
  if (ctx.detail && ctx.detail.fit) ctx.detail.fit();
}

function onCtrlKey(e) {
  if (!ctx) return;
  const k = e.key.toLowerCase();
  if ((k === 'escape' || (k === 'p' && !e.shiftKey)) && !ctx.net && !ctx.ended) { e.preventDefault(); e.stopImmediatePropagation(); togglePause(); }
  if (k === 'r' && !FK.isBound('r') && ctx.cfg.training && !ctx.paused) { ctx.sim.resetPositions(); ctx.fx.clearAll(); }
  if (k === 'f1') { e.preventDefault(); ctx.hud.help.classList.toggle('on'); }
}
function onKeysChanged() {   // the hints on screen follow the player's keys straight away
  if (!ctx) return; const H = ctx.hud; if (typeof ctx.cfg.helpText === 'function') H.help.innerHTML = ctx.cfg.helpText();
  H.sides?.forEach(h => { h.xKey = null; h.teamEls = []; }); ctx.tut && ctx.tut.refresh && ctx.tut.refresh();
}
function togglePause(force) {
  ctx.paused = force !== undefined ? force : !ctx.paused; tapped.clear();
  const p = ctx.hud.pause;
  p.classList.toggle('hidden', !ctx.paused);
  if (ctx.paused) {
    p.innerHTML = `<div class="cw3d-pause-panel"><div class="kicker">PAUSED</div><h2>Fight Paused</h2>
      <div class="cw3d-pause-btns"><button data-p="resume" class="sel">Resume</button><button data-p="keys">Controls</button><button data-p="moves">Move List</button><button data-p="restart">Restart</button>${window.CWBeta && window.CWBeta.feedbackOn ? '<button data-p="feedback">Send Feedback</button>' : ''}<button data-p="quit">Quit to Menu</button></div>
      ${ctx.cfg.volumeCtl ? '<div class="cw3d-vol" role="group" aria-label="Volume"><span>Volume</span><button data-p="vdn" aria-label="Quieter">−</button><b aria-live="polite"></b><button data-p="vup" aria-label="Louder">+</button></div>' : ''}
      <div class="cw3d-moves hidden"></div></div>`;
    // v1.18 (Amber: a move list for everybody): a tab for every fighter in the match - both teams, CPU included - and a
    // picker for any other character; your active fighter opens first
    const nm = id => ctx.cfg.names?.[id] || (KITS[id] && KITS[id].name) || id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const inMatch = []; ctx.sim.sides.forEach((sd, s) => sd.team.forEach((f, i) => { if (hasList(f.id) && !inMatch.some(x => x.id === f.id)) inMatch.push({ id: f.id, s, name: ctx.cfg.names?.[f.id] || f.name }); }));
    const others = [...Object.keys(KITS), ...Object.keys(PLAIN_LIST).filter(id => !KITS[id])].filter(id => !inMatch.some(x => x.id === id) && !/^(dummy|wraith|ambusher|guard|handler)$/.test(id)).sort();
    const box = p.querySelector('.cw3d-moves');
    const show = id => {
      box.querySelectorAll('.cw3d-who button').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
      box.querySelector('.cw3d-ml').innerHTML = charMoveList(id, nm(id)) + basicsList(id) + moveListHtml();
    };
    box.innerHTML = `<div class="cw3d-who">${inMatch.map(x => `<button type="button" data-id="${x.id}" class="s${x.s}">${x.s ? 'P2' : 'P1'} · ${x.name}</button>`).join('')}
      <label>Any character <select>${['<option value="">—</option>', ...others.map(id => `<option value="${id}">${nm(id)}</option>`)].join('')}</select></label></div><div class="cw3d-ml"></div>`;
    box.querySelectorAll('.cw3d-who button').forEach(b => b.onclick = e => { e.stopPropagation(); show(b.dataset.id); });
    box.querySelector('.cw3d-who select').onchange = e => { if (e.target.value) show(e.target.value); };
    show(ctx.sim.f(0).id);
    const vb = p.querySelector('.cw3d-vol b'), setVol = v => { v = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10; ctx.cfg.volumeCtl.set(v); if (ctx.audio) { ctx.audio.vol = v; } ctx.cfg.volume = v; vb.textContent = Math.round(v * 100) + '%'; };
    if (vb) vb.textContent = Math.round(ctx.cfg.volumeCtl.get() * 100) + '%';
    p.querySelectorAll('button').forEach(b => b.onclick = () => {
      const a = b.dataset.p;
      if (a === 'vdn' || a === 'vup') { setVol(ctx.cfg.volumeCtl.get() + (a === 'vup' ? .1 : -.1)); !ctx.cfg.volumeCtl.muted() && ctx.audio && ctx.audio.play('block', .6, 1.2); }   // v1.52.2 (Aaron: story mode may change the sound, nothing else)
      if (a === 'resume') togglePause(false);
      if (a === 'keys') FK.open({ onClose: () => { if (ctx && ctx.paused) { keys.clear(); heldBy.clear(); togglePause(true); } } });
      if (a === 'moves') p.querySelector('.cw3d-moves').classList.toggle('hidden');
      if (a === 'feedback') window.CWBeta.open('feedback');
      if (a === 'restart') { const cfg = ctx.cfg; start(cfg); }
      if (a === 'quit') { const cb = ctx.cfg.onExit; stop(); cb && cb(); }
    });
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function loop(now) {
  if (!running || !ctx) return;
  ctx.raf = requestAnimationFrame(loop);
  // v1.03: the sim keeps real time down to ~4 fps (catch-up of up to 15 steps), so a slow frame never slows the game,
  // the clock or the intro; the optional 30 FPS preset skips renders, never sim steps
  let dt = Math.min(.25, Math.max(0, (now - ctx.last) / 1000)); ctx.last = now;
  if (ctx.manualLoop) return;   // debugFrame (capture scripts) owns the clock
  frameBody(dt);
}
// one frame of the real loop (sim gating, stage-break slow motion / hold, render) - shared by loop() and debugFrame()
function frameBody(dt) {
  const tf0 = performance.now();
  adaptQuality(dt);
  const { sim } = ctx;
  // v1.17 stage break: slow motion while the camera widens on the impact (first ~0.5 s), held under the flash cut and while
  // the next arena builds, then the fight carries on mid-flight
  const brk = ctx.tfScene ? 0 : ctx.breakT > 0 ? (ctx.breakT > 1.0 ? .3 : (!ctx.breakSwapped || !ctx.stageReady) ? 0 : 1) : 1;   // v1.20 a transformation sequence holds the fight too
  if (!ctx.paused && brk > 0) {
    if (ctx.net && ctx.net.role === 'guest') {
      guestStep();
    } else {
      // v1.29.0 even motion: a frame that is one, two or three game steps long (give or take the display's jitter) advances
      // exactly that many. Before, a 60 Hz screen got 0, 1 or 2 steps at random, which showed most on jumps. On any other
      // refresh rate the fighters are drawn part-way between the last two steps (smoothed() below); the game itself is untouched.
      const whole = Math.round(dt * FPS); ctx.exact = brk === 1 && whole >= 1 && whole <= 3 && Math.abs(dt - whole * STEP) < .0028;
      ctx.acc = ctx.exact ? whole * STEP + 1e-9 : ctx.acc + dt * brk;
      let n = 0;
      checkArenaHold(); if (ctx.holdSim || ctx.fall) ctx.acc = 0;   // v1.28.5 nobody fights mid-fall
      while (ctx.acc >= STEP && n < 15) {
        ctx.acc -= STEP; n++;
        const inputs = [0, 1].map(s => gatherInput(s));
        // v1.06: a pad (or key) attack press during the round-1 hero shots skips to the settle shot (offline only)
        if (sim.phase === 'intro' && !ctx.net) { const pr = [0, 1].some(s => !ctx.brains[s] && (inputs[s].light || inputs[s].heavy)); if (pr && !ctx.skipHeld && sim.skipIntro()) ctx.hud.subtitle('', ''); ctx.skipHeld = pr; }
        rememberPositions();
        sim.step(inputs); tapped.clear();
        if (ctx.net && ctx.net.role === 'host') hostBroadcast();
        const evs = sim.events.splice(0);
        handleEvents(evs);
        if (ctx.tut) ctx.tut.step(STEP, inputs[0], evs);
      }
      if (n >= 15) ctx.acc = 0;
    }
  }
  if (ctx.frozenRender) return; // debugStep owns rendering while a capture script drives the fight
  ctx.rdt = (ctx.rdt || 0) + dt;
  if (ctx.cfg.fpsCap && ctx.rdt < 1 / ctx.cfg.fpsCap - .004) return;   // performance preset: render at 30, simulate at 60
  const rdt = ctx.rdt; ctx.rdt = 0;
  ctx.time += rdt;
  const t0 = performance.now();
  const undo = smoothed();
  try { render(rdt); } finally { undo(); }
  perfMeter(rdt, performance.now() - t0, performance.now() - tf0);
}

// v1.29.0 render interpolation: positions before the latest game step, and a temporary in-between for drawing only
function rememberPositions() {
  for (const sd of ctx.sim.sides) { const f = sd.team[sd.active]; f._p = f._p || {}; f._p.x = f.x; f._p.y = f.y; f._p.z = f.z; f._p.n = ctx.sim.frame; f._p.mf = f.mf; f._p.mv = f.move; }
  for (const p of ctx.sim.projectiles) { p._p = p._p || {}; p._p.x = p.x; p._p.y = p.y; p._p.z = p.z; }
}
const NOOP = () => {};
function smoothed() {
  if (ctx.exact || ctx.net && ctx.net.role === 'guest' || ctx.paused) return NOOP;
  const k = Math.max(0, Math.min(1, ctx.acc / STEP)), put = [];
  const mix = o => { const q = o._p; if (!q) return; const dx = o.x - q.x, dy = o.y - q.y, dz = o.z - q.z; if (dx * dx + dy * dy + dz * dz > .36) return;   // a teleport is a cut, not a slide
    put.push([o, o.x, o.y, o.z]); o.x = q.x + dx * k; o.y = q.y + dy * k; o.z = q.z + dz * k; };
  for (const sd of ctx.sim.sides) { const f = sd.team[sd.active], q = f._p; mix(f); f._mf = q && f.state === 'attack' && q.mv === f.move && f.mf > q.mf && f.mf - q.mf < 2 ? q.mf + (f.mf - q.mf) * k : undefined; }
  for (const p of ctx.sim.projectiles) mix(p);
  return () => { for (const sd of ctx.sim.sides) sd.team[sd.active]._mf = undefined; for (const [o, x, y, z] of put) { o.x = x; o.y = y; o.z = z; } };
}

// v1.28.17 (baseline: estimated texture memory 405 MB in a 1v1, 597 MB in 2v2, 725 MB in 3v3 - every benched teammate and
// every transformation keeps its 2048 maps resident). In team fights fighter maps are uploaded at 1024 (a quarter of the
// memory; a fighter is a few hundred pixels tall on screen). The full-size image is kept, so a later 1v1 restores it.
// prepareFight does this during the loading screen, so it never happens mid-fight.
const CAP_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
function capTexturesTo(root, cap) { if (!root) return; root.traverse(o => { if (!o.material) return;
  for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) for (const k of CAP_KEYS) { const t = mt[k]; if (!t || !t.image) continue;
    const full = t.userData.fullImage || t.image, w = full.width || 0, h = full.height || 0;
    if (cap && Math.max(w, h) > cap) {
      if (!t.userData.small) { const sc = cap / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
        try { c.getContext('2d').drawImage(full, 0, 0, c.width, c.height); t.userData.fullImage = full; t.userData.small = c; } catch (err) { continue; } }
      if (t.image !== t.userData.small) { t.image = t.userData.small; t.needsUpdate = true; }
    } else if (t.userData.fullImage && t.image !== t.userData.fullImage) { t.image = t.userData.fullImage; t.needsUpdate = true; }
  } }); }
// v1.03 performance readout (F3, Shift+P or ?perf=1). v1.28.17 (ChatGPT/Amber baseline request) it also tracks GPU time
// (where the browser exposes a GPU timer), frame-time spikes with what caused them (model loads, tags, transformations,
// stage breaks), visible vs total meshes, animated rigs and hair rigs updated per frame, and texture / geometry memory.
// CW3D.perfStats() returns the same numbers for automated 1v1 / 2v2 / 3v3 comparisons; CW3D.perfReset() clears them.
function perfMark(label) { const P = ctx && (ctx.pm || (ctx.pm = newPerf())); if (P) P.mark = { label, t: performance.now() }; }
function newPerf() { return { frames: [], cpu: [], gpu: [], t: 0, memT: 0, on: /[?&]perf=1/.test(location.search), spikes: [], all: [], allCpu: [], allGpu: [], frameCount: 0, anim: 0, sec: 0, animAvg: [], secAvg: [], mem: null, meshes: null }; }
function gpuTimerBegin() {
  const P = ctx.pm; if (!P || (!P.on && !P.collect)) return null;
  const gl = renderer.getContext(); if (P.ext === undefined) P.ext = (gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2')) || null;
  if (!P.ext || !gl.createQuery) return null;
  P.q = P.q || []; while (P.q.length) {   // collect finished queries (they resolve a few frames later)
    const q = P.q[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
    if (!gl.getParameter(P.ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; P.gpu.push(ms); P.allGpu.push(ms); if (P.gpu.length > 240) P.gpu.shift(); }
    gl.deleteQuery(q); P.q.shift();
  }
  if (P.q.length > 6) return null;
  const q = gl.createQuery(); gl.beginQuery(P.ext.TIME_ELAPSED_EXT, q); return q;
}
function gpuTimerEnd(q) { if (!q) return; const gl = renderer.getContext(); gl.endQuery(ctx.pm.ext.TIME_ELAPSED_EXT); ctx.pm.q.push(q); }
function perfMemory() {
  const texSeen = new Set(), geoSeen = new Set(); let texB = 0, geoB = 0, meshes = 0, visMeshes = 0, skinned = 0;
  const visibleUp = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  ctx.scene.traverse(o => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    meshes++; const vis = visibleUp(o); if (vis) { visMeshes++; if (o.isSkinnedMesh) skinned++; }
    const g = o.geometry; if (g && !geoSeen.has(g)) { geoSeen.add(g); for (const k in g.attributes) geoB += g.attributes[k].array ? g.attributes[k].array.byteLength : 0; if (g.index) geoB += g.index.array.byteLength; }
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) for (const k in m) { const t = m[k]; if (t && t.isTexture && !texSeen.has(t)) { texSeen.add(t); const im = t.image; if (im && im.width) texB += im.width * im.height * 4 * (t.generateMipmaps === false ? 1 : 1.33); } }
  });
  return { textures: texSeen.size, texMB: texB / 1048576, geometries: geoSeen.size, geoMB: geoB / 1048576, meshes, visMeshes, skinned, glTextures: renderer.info.memory.textures, glGeometries: renderer.info.memory.geometries };
}
function perfMeter(dt, cpuMs, totalMs = cpuMs) {
  const P = ctx.pm || (ctx.pm = newPerf());
  if (!ctx.pmKey) { ctx.pmKey = e => { if (e.key === 'F3' || (e.key.toLowerCase() === 'p' && e.shiftKey)) { P.on = !P.on; e.preventDefault(); if (!P.on && P.el) P.el.style.display = 'none'; } }; addEventListener('keydown', ctx.pmKey); }
  const ms = dt * 1000; P.frameCount++;
  P.frames.push(ms); P.cpu.push(cpuMs); if (P.frames.length > 240) { P.frames.shift(); P.cpu.shift(); }
  P.all.push(ms); P.allCpu.push(cpuMs); (P.allTot || (P.allTot = [])).push(totalMs); P.animAvg.push(P.anim); P.secAvg.push(P.sec); P.anim = 0; P.sec = 0;
  if (P.all.length > 20000) { P.allTot.splice(0, 10000); P.all.splice(0, 10000); P.allCpu.splice(0, 10000); P.animAvg.splice(0, 10000); P.secAvg.splice(0, 10000); }
  if (P.frameCount > 30 && (ms > 50 || cpuMs > 33)) {   // a spike: name the cause if something just happened
    const m = P.mark && performance.now() - P.mark.t < 600 ? P.mark.label : '';
    P.spikes.push({ t: +(performance.now() / 1000).toFixed(1), ms: +ms.toFixed(1), cpu: +cpuMs.toFixed(1), cause: m }); if (P.spikes.length > 60) P.spikes.shift();
  }
  P.memT -= dt; if ((P.on || P.collect) && P.memT <= 0) { P.memT = 2; P.mem = perfMemory(); }
  P.t += dt; if (!P.on || P.t < .5) return; P.t = 0;
  if (!P.el) { P.el = document.createElement('div'); P.el.style.cssText = 'position:fixed;left:8px;top:120px;z-index:99;font:12px/1.35 monospace;color:#d8ffd8;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:4px;pointer-events:none;white-space:pre'; ctx.root.appendChild(P.el); }
  const fr = [...P.frames].sort((a, b) => a - b), avg = fr.reduce((a, b) => a + b, 0) / fr.length, p95 = fr[Math.floor(fr.length * .95)] || 0, worst = fr[fr.length - 1] || 0;
  const cpu = P.cpu.reduce((a, b) => a + b, 0) / P.cpu.length, info = renderer.info.render, gpu = P.gpu.length ? P.gpu.reduce((a, b) => a + b, 0) / P.gpu.length : null, M = P.mem || perfMemory();
  const n = Math.min(60, P.animAvg.length), an = P.animAvg.slice(-n).reduce((a, b) => a + b, 0) / n, se = P.secAvg.slice(-n).reduce((a, b) => a + b, 0) / n;
  const sp = P.spikes.slice(-3).map(x => `  ${x.ms.toFixed(0)} ms${x.cause ? ' ← ' + x.cause : ''}`).join('\n');
  P.el.style.display = 'block';
  P.el.textContent = `${(1000 / avg).toFixed(0)} fps   p95 ${p95.toFixed(1)} ms   worst ${worst.toFixed(0)} ms\ncpu/frame ${cpu.toFixed(1)} ms (drawing ${(P.draw || 0).toFixed(1)})   gpu ${gpu == null ? 'n/a' : gpu.toFixed(1) + ' ms'}   cap ${ctx.cfg.fpsCap || 'off'}\ndraws ${info.calls}   tris ${(info.triangles / 1000).toFixed(0)}k\nmeshes ${M.visMeshes}/${M.meshes} visible   skinned ${M.skinned}\nrigs animated ${an.toFixed(1)}   hair rigs ${se.toFixed(1)}\ntextures ${M.textures} (~${M.texMB.toFixed(0)} MB)   geometry ${M.geometries} (~${M.geoMB.toFixed(0)} MB)\ngraphics ${TIERS[perfTier()].toUpperCase()}${ctx.cfg.autoPerf ? ' (auto)' : ''}   ${renderer.domElement.width}x${renderer.domElement.height}   ${gpuName().slice(0, 44)}\npixel ratio ${renderer.getPixelRatio().toFixed(2)}   bloom ${bloom.enabled ? 'on' : 'off'}   spikes ${P.spikes.length}` + (sp ? '\n' + sp : '');
}
export function perfReset() { if (!ctx) return; const on = ctx.pm && ctx.pm.on; ctx.pm = newPerf(); ctx.pm.on = !!on; ctx.pm.collect = true; }
export function perfStats() {
  if (!ctx || !ctx.pm) return null; const P = ctx.pm, a = [...P.all].sort((x, y) => x - y), c = [...P.allCpu].sort((x, y) => x - y), g = [...P.allGpu].sort((x, y) => x - y);
  const q = (arr, f) => arr.length ? +arr[Math.min(arr.length - 1, Math.floor(arr.length * f))].toFixed(2) : null, mean = arr => arr.length ? +(arr.reduce((x, y) => x + y, 0) / arr.length).toFixed(2) : null;
  return { frames: a.length, fps: a.length ? +(1000 / mean(a)).toFixed(1) : null, frameMs: { mean: mean(a), p95: q(a, .95), worst: q(a, 1) }, cpuMs: { mean: mean(c), p95: q(c, .95), worst: q(c, 1) }, frameWorkMs: (t => ({ mean: mean(t), p95: q(t, .95), worst: q(t, 1) }))([...(P.allTot || [])].sort((x, y) => x - y)), gpuMs: g.length ? { mean: mean(g), p95: q(g, .95) } : null,
    draws: mean(P.dr || []), tris: mean(P.tr || []), drawsP95: q([...(P.dr || [])].sort((x, y) => x - y), .95), rigsAnimated: mean(P.animAvg), hairRigs: mean(P.secAvg), mem: perfMemory(), spikes: P.spikes.slice(-20) };
}
function gatherInput(s) {
  const { sim, cfg, brains, camera } = ctx;
  const f = sim.f(s), o = sim.f(1 - s);
  if (brains[s]) return brains[s].think(sim, s);
  if (ctx.net && ctx.net.role === 'host' && s === ctx.net.remoteSide) { const v = Object.assign({}, ctx.remoteInput, ctx.remoteTap); ctx.remoteTap = null; return v; }
  return toRelative(rawFor(s), f, o, camera);
}
function rawFor(s) {
  const { cfg } = ctx;
  // Which device drives this side?
  const humans = [0, 1].filter(i => !ctx.brains[i] && !(ctx.net && i === ctx.net.remoteSide));
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).length : 0;
  if (ctx.net) return mergeRaw(readKeys(0), readPad(0));
  if (humans.length === 2) {
    if (s === 0) return mergeRaw(readKeys(0), pads >= 2 ? readPad(0) : null);
    return mergeRaw(readKeys(1), pads >= 2 ? readPad(1) : readPad(0));
  }
  // single human: both keymaps + first pad
  return mergeRaw(mergeRaw(readKeys(0), readKeys(1)), readPad(0));
}

// v1.27.10 (Aaron: lag): the tier steps down when real frame rate stays low, and is remembered for the next match
function adaptQuality(dt) {
  if (!ctx.gov) ctx.gov = makeGovernor(nt => applyTier(nt), { target: ctx.cfg.fpsCap === 30 ? 26 : 50 });
  if (ctx.cfg.autoPerf !== false) ctx.gov(dt);
}
function applyTier(t) {
  if (!ctx) return; onResize(); if (t >= 4) ctx.scene.environment = null; bloom.enabled = bloomFor(t); ctx.fx.setQuality(fxFor(t)); stageLamps(); ctx.root.classList.toggle('cw3d-lite', t >= 3); applyShadows(renderer, ctx.scene, t);
  console.info('[perf] tier ->', TIERS[t]);
}

// ---------------------------------------------------------------------------
// Events → VFX / audio / camera / announcer
// ---------------------------------------------------------------------------
function limbWorld(side, limb, out) {
  const m = activeModel(side); if (!m) return null;
  const rig = m.userData.rig;
  if (limb === 'blade' && rig.weapons.length) { const w = rig.drawnBlade || rig.weapons[0]; return w.localToWorld(out.copy(w.userData.tip || _c.set(0, -.6, 0))); }
  const j = rig[limb]; if (!j) return null;
  return j.getWorldPosition(out);
}
function activeModel(s) { const sd = ctx.sim.sides[s]; return ctx.models[s][sd.active]; }

const _ckL = new THREE.Vector3(), ease60 = (k, dt) => 1 - Math.pow(1 - k, Math.min(6, dt * 60));   // the same easing at any frame rate
function camKick(dx, dz, pow) {
  const c = ctx.camKick || (ctx.camKick = { x: 0, z: 0, vx: 0, vz: 0 }), v = 3.4 * Math.min(2, pow) * (ctx.calm ? .3 : 1);
  c.vx = Math.max(-7, Math.min(7, c.vx + dx * v)); c.vz = Math.max(-7, Math.min(7, c.vz + dz * v));
}
function handleEvents(evs) {
  const { fx, hud, audio, sim, cfg } = ctx;
  for (const e of evs) {
    if (ctx.net && ctx.net.role === 'host') ctx.net.pendingEvents.push(e);
    // v1.03: landings, dashes and rolls flatten the grass around the fighter for a moment
    if (e.t === 'land' || e.t === 'roll' || e.t === 'dash' || e.t === 'backdash' || e.t === 'jump') {
      let sd = e.s; if (sd === undefined && e.x !== undefined) { const f0 = sim.f(0), f1 = sim.f(1); sd = Math.hypot(f0.x - e.x, f0.z - e.z) <= Math.hypot(f1.x - e.x, f1.z - e.z) ? 0 : 1; }
      if (sd !== undefined) { ctx.grassKick = ctx.grassKick || [0, 0]; ctx.grassKick[sd] = Math.max(ctx.grassKick[sd], e.t === 'land' ? 1.6 : 1.1); }
    }
    switch (e.t) {
      case 'hit': {
        const pos = new THREE.Vector3(e.x, e.y, e.z);
        if (e.limb) { const am = ctx.models[e.a] && ctx.models[e.a][ctx.sim.sides[e.a].active], sl = am && am.userData.anim && am.userData.anim.strikeLimb; const w = limbWorld(e.a, e.limb !== 'blade' && sl || e.limb, _c); if (w && w.distanceTo(pos) < 1.4) pos.lerp(w, .6); }
        const dir = new THREE.Vector3(e.dx, .15, e.dz).normalize();
        const cine = ctx.camShot && ctx.camShot.type === 'cine' || (sim.f(e.a).state === 'rushing');
        if (e.armor) { fx.hit(pos, dir, e.color, 1, true, false); audio.play('block', .8, .7); break; }
        if (!e.blocked && !ctx.firstStrike && sim.phase === 'fight') { ctx.firstStrike = true; hud.firstStrike(e.a); }
        // v0.92: blade vs fist, guard vs clean vs heavy all look different; blood backs up a solid hit instead of carrying it
        const heavyHit = !e.blocked && (e.heavyHit || (e.pow || 1) >= 1.4 || e.counter);
        // v1.16 throws land with dust and a crater; their flash no longer whites out the screen
        fx.impact(pos, dir, e.color, { power: (e.pow || 1) * (cine ? .5 : 1) * (e.move === 'throw' ? .6 : 1), blocked: e.blocked, blade: e.blade, heavy: heavyHit && !cine,
          blood: e.blood !== false && !e.blocked && (e.blade ? (e.pow || 1) >= .9 : (e.pow || 1) >= 1.25 || e.counter) });
        if (heavyHit && ctx.destruction) { const df = sim.f(e.d); if (df.y < .4) { if (e.eff === 'slam' || e.eff === 'spike') ctx.destruction.crater(df.x, df.z, 1); else if ((e.pow || 1) >= 1.5) ctx.destruction.crack(df.x, df.z, .6); } }
        if (heavyHit && !cine) { hud.speed.classList.add('on'); clearTimeout(ctx.speedT); ctx.speedT = setTimeout(() => ctx && ctx.hud.speed.classList.remove('on'), 170); if (!(e.pow >= 1.7 || e.counter)) hud.doFlash('#ffffff', .1); }
        if (e.blocked) audio.play(e.blade ? 'steel' : 'block', .9, 1);   // blade blocks ring higher (steel), fist blocks thud
        else if (e.blade) { audio.play('blade', .95, 1); if (e.pow > 1.15) audio.play('heavy', .6, 1); }
        else audio.play(e.counter || (e.heavyHit && e.pow >= 1.6) ? 'crush' : e.pow > 1.15 ? 'heavy' : 'light', .95, 1);
        // v1.39.0: a hit pushes the camera the way the blow went and it springs back, instead of random jitter (kinder on the eyes too)
        camKick(e.dx || 0, e.dz || 0, (e.blocked ? .35 : 1) * (e.pow || 1) * (cine ? .5 : 1));
        // v1.09 force (Aaron: "the punches need to have more force"): the struck body is knocked back along the blow and
        // snaps its head and chest away, the striker's weight carries through; the camera nudges along the blow too
        (ctx.knock || (ctx.knock = []))[e.d] = { t: 0, st: sim.hitstop, pow: (e.pow || 1) * (e.blocked ? .35 : 1), dx: e.dx || 0, dz: e.dz || 0 };
        (ctx.drive || (ctx.drive = []))[e.a] = { t: 0, pow: (e.pow || 1) * (e.blocked ? .5 : 1) };
        if (!e.blocked && (e.pow || 1) >= 1.4) ctx.punch = Math.min(1, (ctx.punch || 0) + .6 * (e.pow || 1) - .5);
        if (!e.blocked && (e.pow >= 1.7 || e.counter)) { hud.doFlash(e.counter ? '#fff' : e.color, .22); }
        if (e.counter && !e.blocked) hud.say('COUNTER!', false, 40);
        if (e.eff === 'slam' || e.eff === 'spike') fx.dust(pos, 1.4);
        if (!e.blocked) floorImpact(e);   // v1.28.5 floors crack over several big impacts before they give way
        if (!e.blocked && ctx.destruction) {   // v1.02: throws, launches and big hits reach the arena
          const df = sim.f(e.d), r = Math.hypot(df.x, df.z);
          if (e.move === 'throw' && df.y < .5) { ctx.destruction.crater(df.x, df.z, 1.1); ctx.destruction.blastAt(df.x, 0, df.z, 1, 2.2); }
          if ((e.eff === 'launch' || e.eff === 'blow' || heavyHit) && r > 6.2) ctx.destruction.knockInto(df.x / r * 9, df.z / r * 9, Math.min(2, (e.pow || 1)));
        }
        { const af = sim.f(e.a), mv = af && (af.state === 'attack' || af.state === 'rushing') && af.moves[af.move]; if (mv && mv.kaniFx && e.d !== undefined) {   // Bakuhatsu on contact: it goes off in them, blocked or not
          const rush = af.state === 'rushing', last = e.eff === 'blow' || e.eff === 'launch' || e.eff === 'trip' || e.eff === 'stagger', r = mv.kaniFx * (rush ? (last ? 1.9 : .5) : 1) * (e.blocked ? .6 : 1);
          fx.flash(pos, '#1c62ff', .42 * r, .12); fx.ring(pos, KANI_BLUE, 1.6 * r, .28); fx.sparkle(pos, '#2a7cff', rush && !last ? 8 : 22, 2.2); if (!rush || last) fx.blast(pos.clone(), KANI_BLUE, r, .42); } }
        if (!e.blocked && e.style) { // style-specific impact flourish
          const st = e.style;
          if (st === 'shadow' || st === 'dark' || st === 'void' || st === 'flood' || st === 'fear') fx.smoke(pos, '#0a0410', 6);
          else if (st === 'explosive') { fx.flash(pos, '#5ab4ff', .6, .14); fx.ring(pos, '#3a9aff', 1.5, .28); fx.sparkle(pos, '#8fd0ff', 12, 1.6); }   // Bakuhatsu is blue Kani (Aaron), not fire
          else if (st === 'vflame' || st === 'comet' || st === 'melt' || st === 'emberDark') { fx.embers(pos, .4, '#b45aff', 14, 2.4); fx.flash(pos, '#d9a6ff', st === 'melt' ? 1.1 : .55, .14); }
          else if (st === 'fire') { fx.embers(pos, .4, '#ff6a1a', 10, 2); fx.flash(pos, '#ffb04a', .5, .12); }
          else if (st === 'glass' || st === 'meteor') fx.sparkle(pos, '#e8fbff', 12, 1.5);
          else if (st === 'wind' || st === 'tornado') fx.ring(pos, '#9affe0', 1.2, .25);
          else if (st === 'slash' || st === 'blade' || st === 'claw') { const f = sim.f(e.a); if (Math.random() < .5) fx.slashArc(pos, Math.atan2(e.dx, e.dz), f.aura, .55, (Math.random() - .5) * 1.6, .16); }
          else if (st === 'chemical' || st === 'pheromone') fx.smoke(pos, '#3aff6a', 4);
          else if (st === 'gravity') fx.ring(pos, '#9a5aff', 1.4, .3, new THREE.Vector3(0, 1, 0));
        }
        break;
      }
      case 'land': if (e.heavy && ctx.destruction) { ctx.destruction.crack(e.x, e.z, .55); ctx.destruction.blastAt(e.x, 0, e.z, .7, 1.4); } fx.footstep(new THREE.Vector3(e.x, 0, e.z), e.heavy ? 1.3 : .6, ctx.stage.foot); audio.play('land', e.heavy ? 1 : .5); if (e.heavy) ctx.camShake = Math.max(ctx.camShake, .05); break;
      case 'bounce': ctx.destruction && ctx.destruction.crater(e.x, e.z, 1.1); fx.footstep(new THREE.Vector3(e.x, 0, e.z), 1.6, ctx.stage.foot); fx.ring(new THREE.Vector3(e.x, .05, e.z), '#ffffff', 2.4, .3, new THREE.Vector3(0, 1, 0)); ctx.camShake = .12; audio.play('heavy', 1, .7); break;
      // v1.30 ring outs
      case 'ringOut': hud.speed.classList.add('on'); setTimeout(() => ctx && !ctx.fall && ctx.hud.speed.classList.remove('on'), 420); audio.play('whoosh', 1, .8); fx.ring(new THREE.Vector3(e.x, Math.max(.4, e.y + .6), e.z), '#ffffff', 2.2, .3); if (e.lose) ctx.camShot = { type: 'ringout', side: e.s, t: 0, dur: 2 }; else hud.say('OUT OF THE RING!', false, 50); break;
      case 'ringBump': fx.hit(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(0, 1, 0), '#b48aff', 1); audio.play('heavy', .6, 1.2); break;
      case 'ringLand': { const q = new THREE.Vector3(e.x, e.y + .05, e.z); fx.dust(q, 2); fx.ring(q.clone(), '#e8d8c0', 2.6, .35, new THREE.Vector3(0, 1, 0)); ctx.camShake = Math.max(ctx.camShake, .34); (ctx.cineSnd || (ctx.cineSnd = new CineSound(audio))).hit('slam', .6); audio.play('heavy', .9, .85); audio.play('land', 1, .9); break; }
      case 'ringBack': fx.dust(new THREE.Vector3(e.x, e.y + .05, e.z), 1); audio.play('jump', .8, 1); break;
      case 'wall': if (tryStageBreak('side', e)) break; if (ctx.destruction) { ctx.destruction.knockInto(e.x, e.z, 1.5); ctx.destruction.crack(e.x * .97, e.z * .97, .8); } fx.hit(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(0, 1, 0), e.color, 1.5, false, false); fx.ring(new THREE.Vector3(e.x, e.y, e.z), e.color, 3, .4); ctx.camShake = .14; audio.play('heavy', 1, .8); hud.say('WALL SPLAT!', false, 45); break;
      case 'jump': audio.play('jump', .5); break;
      case 'dash': fx.footstep(new THREE.Vector3(e.x, 0, e.z), .6, ctx.stage.foot); audio.play('dash', .55, 1); break;
      case 'swing': audio.play(e.blade ? 'swingBlade' : e.heavy ? 'swingHeavy' : 'swing', e.heavy ? .5 : .32, 1); break;
      case 'whiff': fx.whiff(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(e.dx, 0, e.dz), sim.f(e.s).aura, e.blade, e.heavy); break;
      case 'blast': if (e.gun) {   // v1.41 (Amber: "make Awar's gun go pew pew, it shoots lasers")
          audio.play(e.big ? 'pewBig' : 'pew', e.big ? 1 : .8, 1);
          const sd = sim.sides[e.s], gm = ctx.models[e.s] && ctx.models[e.s][sd.active], g = gm && gm.userData.rig && gm.userData.rig.gun;
          if (g) { gm.userData.rig.gunKick = e.big ? 1.6 : 1; g.updateWorldMatrix(true, false); const mz = g.localToWorld(g.userData.tip.clone()); fx.flash(mz, new THREE.Color(e.color).multiplyScalar(.6), e.big ? .22 : .09, .05); if (e.big) fx.ring(mz, e.color, .5, .18); }
          break;
        }
        audio.play('release', e.small ? .45 : .7, e.small ? 1.5 : 1.1); fx.flash(new THREE.Vector3(e.x, e.y, e.z), e.color, e.small ? .22 : .9, e.small ? .08 : .15); break;
      // ---- v1.29.0 Aaron's Battle Development Reference
      case 'burst': { const p = new THREE.Vector3(e.x, e.y, e.z); fx.blast(p, e.color, e.r, Math.max(.4, e.dur / FPS * 2.2), e.ground);
        if (e.big) { hud.doFlash(e.color, .16); ctx.camShake = Math.max(ctx.camShake, .22); if (ctx.destruction) { ctx.destruction.shockwave(e.x, e.z, Math.min(5, e.r)); ctx.destruction.scorch(e.x, e.z, Math.min(2.4, e.r * .5), e.color); } } else { ctx.camShake = Math.max(ctx.camShake, .1); if (ctx.destruction) ctx.destruction.scorch(e.x, e.z, 1, e.color); }
        if (e.ground) fx.dust(_a.set(e.x, 0, e.z), 1.4);
        audio.play('release', 1, e.big ? .6 : .9); audio.play('heavy', 1, e.big ? .5 : .8); break; }
      case 'orb': audio.play('release', 1, .45); ctx.camShake = Math.max(ctx.camShake, .12); break;
      case 'orbLand': { const p = new THREE.Vector3(e.x, e.y, e.z); fx.blast(p, e.color, Math.min(6, e.r * 1.15), .7); fx.dust(_a.set(e.x, 0, e.z), 2.2); hud.doFlash(e.color, .16); ctx.camShake = Math.max(ctx.camShake, .34);
        if (e.kind === 'blackSun') { fx.pulse(p, '#e0b0ff', e.r, .55); fx.embers(p, 2.4, '#b45aff', 60, 5); fx.smoke(p, '#1a0630', 24); } if (e.kind === 'voidCalamity') fx.smoke(p, '#0a0414', 30); if (ctx.destruction) { ctx.destruction.crater(e.x, e.z, 1.4); ctx.destruction.shockwave(e.x, e.z, 4.5); }
        audio.play('heavy', 1, .4); audio.play('release', 1, .5); break; }
      // Void Calamity meets Light Judgment: the whole place shakes (Aaron: "shaking the labyrinth")
      case 'orbClash': { const p = new THREE.Vector3(e.x, e.y, e.z); fx.blast(p, e.a, 5.5, .9); fx.blast(p, e.b, 4, .7); fx.smoke(p, '#0a0414', 30); hud.doFlash('#ffffff', .16); ctx.camShake = .6;
        for (let i = 0; i < 8; i++) fx.bolt(p, _c.set(e.x + (Math.random() - .5) * 9, Math.random() * 6, e.z + (Math.random() - .5) * 9), i % 2 ? '#fff2c0' : '#8a3aff', .35, .7);
        if (ctx.destruction) { ctx.destruction.crater(e.x, e.z, 1.6); ctx.destruction.shockwave(e.x, e.z, 7); } audio.play('heavy', 1, .35); audio.play('ko', 1, .6); break; }
      case 'ward': { const p = new THREE.Vector3(e.x, e.y, e.z); fx.ring(p, e.color, e.kind === 'palms' ? .8 : 1.6, .28); fx.flash(p, e.color, e.kind === 'palms' ? .25 : .6, .1); if (e.kind === 'hair') fx.sparkle(p, '#eef2ff', 10, 2); audio.play('block', .9, e.kind === 'hair' ? 1.6 : 1.1); break; }
      case 'projEnd': if (e.orb) { fx.projectile(e.id, null, null, 0, false); break; } if (ctx.destruction && (e.pow || 1) >= 1.1 && (e.y || 0) < 4) { ctx.destruction.blastAt(e.x, e.y || 0, e.z, (e.pow || 1) * .8, .8 + (e.pow || 1)); if ((e.y || 0) < 1) ctx.destruction.scorch(e.x, e.z, .5 + (e.pow || 1) * .4, e.color); }
        fx.hit(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(0, 1, 0), e.color, (e.pow || 1) * .8, false, false); fx.projectile(e.id, null, null, 0, false); break;
      case 'clash': fx.explosion(new THREE.Vector3(e.x, e.y, e.z), e.color, 1); ctx.camShake = .1; audio.play('heavy', 1, .6); break;
      case 'special': { audio.play('charge', .6, 1.2); const f = sim.f(e.s); if (!e.label || e.label === e.move && !f.moves[e.move]?.label) break; hud.moveName(e.s, e.label, f.aura, 0); break; }
      case 'super': {
        const f = sim.f(e.s);
        audio.play('charge', 1, e.level >= 3 ? .65 : .8);
        if (e.level >= 3 && ctx.destruction) ctx.destruction.calamity(f.move);   // only creator-approved abilities devastate the arena
        if (e.level >= 2) { hud.doFlash('#000', e.level >= 3 ? .7 : .5); hud.speed.classList.add('on'); setTimeout(() => ctx && ctx.hud.speed.classList.remove('on'), 900); ctx.camShot = { type: 'super', side: e.s, t: 0, dur: f.moves[f.move]?.oneBar ? .8 : f.moves[f.move]?.parryAll ? .45 : e.level >= 3 ? 1.2 : .8 }; hud.cutin(f, e.label, f.aura); fx.converge(_b.set(f.x, f.y + f.H * .55, f.z), f.aura, 18, 3, .5, .08); }
        else { hud.doFlash(f.aura, .18); }
        const label = e.label || cfg.specialNames?.[f.id] || 'ULTIMATE';
        hud.moveName(e.s, label, f.aura, e.level);
        fx.pulse(_a.set(f.x, f.y + f.H * .5, f.z), f.aura, e.level >= 3 ? 3 : 1.6, .5);
        if (e.level >= 2) cfg.announce && cfg.announce(label);
        break;
      }
      // ---- kit mechanics (v0.71)
      case 'transformStart': { perfMark('transformation');
        const f = sim.f(e.s);
        if (startTfScene(e)) break;   // v1.20 the manga sequence takes over (its own camera, hold and reveal)
        ctx.camShot = { type: 'transform', side: e.s, t: 0, dur: e.dur / FPS + .9, rel: e.dur / FPS };
        hud.cutin(f, e.label, e.color); hud.doFlash('#000', .45);
        audio.play('charge', 1, .55); setTimeout(() => ctx && ctx.audio.play('charge', .9, .7), 450);
        ctx.vignette = 1;
        break;
      }
      case 'transform': { // release: white-out, shockwave, debris, title card
        const f = sim.f(e.s), col = (f.tf?.visual?.aura) || f.aura; const p = _a.set(f.x, f.y + f.H * .5, f.z);
        // v1.16 (Shun): a short tinted flash instead of a white-out, so the change itself is visible
        hud.doFlash(col, .2); fx.explosion(p, col, .6); fx.pulse(p, col, 3.2, .5);
        fx.crack(_a.set(f.x, 0, f.z), col, 4.5, 1.2); fx.dust(_a.set(f.x, 0, f.z), 1.1);
        for (let i = 0; i < 24; i++) { const a = Math.random() * 6.28, sp = 4 + Math.random() * 8; fx.norm.spawn(_a.set(f.x, .3, f.z), new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 7, Math.sin(a) * sp), new THREE.Color('#2a2420'), .08 + Math.random() * .1, 1.2, 14, .3, 0); }
        for (let i = 0; i < 6; i++) fx.bolt(_b.set(f.x, f.y + f.H * .6, f.z), _c.set(f.x + (Math.random() - .5) * 6, Math.random() * 4, f.z + (Math.random() - .5) * 6), e.overflow === 'artificial' ? '#ff2030' : col, .25, .6);
        ctx.camShake = .35; audio.play('release', 1, .5); audio.play('heavy', 1, .45);
        const sub = e.overflow === 'artificial' ? 'ARTIFICIAL OVERFLOW' : e.overflow === 'natural' ? 'NATURAL OVERFLOW' : e.overflow === 'attained' ? 'ATTAINED OVERFLOW' : e.overflow === 'valore' ? 'VALORE' : 'TRANSFORMATION';
        // "OVERFLOW LEVEL 2: DARK ESPLANADE" -> title DARK ESPLANADE, subtitle DIEGO · OVERFLOW LEVEL 2 (Aaron's pages name the level)
        const lv = /^Overflow Level (\d)/i.exec(e.label);
        const ttl = e.label.replace(/^(Overflow(?: Level \d)?|Liberation|Beastman):\s*/i, '').toUpperCase(), who = cfg.names?.[f.id] || f.name;
        const sub2 = lv ? 'OVERFLOW LEVEL ' + lv[1] : sub;
        hud.banner(ttl, ttl === sub2 ? who : `${who} · ${sub2}`, col);
        if (false) hud.banner(e.label.replace(/^(Overflow|Artificial Overflow|Liberation|Beastman):\s*/i, '').toUpperCase(), `${(cfg.names?.[f.id] || f.name)} · ${sub}`, col);
        cfg.announce && cfg.announce(e.label.replace(/[:.]/g, ' '));
        ctx.vignette = 0;
        break;
      }
      case 'buff': { const f = sim.f(e.s); if (!e.transform) { fx.sparkle(_a.set(f.x, f.y + f.H * .5, f.z), e.visual?.aura || f.aura, 24, 2.5); if (e.label) hud.moveName(e.s, e.label, e.visual?.aura || f.aura, 0); } break; }
      case 'buffEnd': { const f = sim.f(e.s); fx.smoke(_a.set(f.x, f.y, f.z), '#40404a', 10); break; }
      case 'suppress': { const f = sim.f(e.s); fx.ring(_a.set(f.x, f.y + f.H * .5, f.z), '#9fd0ff', 2.2, .5); hud.say('KEKKU CANCELLED', false, 60); audio.play('block', .8, .5); break; }
      case 'noKekku': hud.say('NO KEKKU — CANCEL HAS NO EFFECT', false, 70); break;
      case 'suppressed': if (!ctx.brains[e.s]) hud.say('SUPPRESSED', false, 30); break;
      case 'cooldown': if (!ctx.brains[e.s]) hud.say('COOLDOWN', false, 25); break;
      case 'cancelPulse': fx.pulse(_a.set(e.x, 1, e.z), '#cfe8ff', e.r || 3.4, .6); fx.light(_a.set(e.x, 1.5, e.z), '#cfe8ff', 70, .4); audio.play('release', .8, 1.6); break;
      case 'counter': fx.flash(_a.set(e.x, e.y, e.z), '#ffffff', 1.4, .14); fx.ring(_a.set(e.x, e.y, e.z), e.color, 2.4, .3); hud.doFlash('#fff', .25); audio.play('block', 1, 1.3); hud.say(e.label ? `${e.label.toUpperCase()}!` : 'COUNTER!', false, 45); ctx.camShake = .1; break;
      case 'reflect': fx.ring(_a.set(e.x, e.y, e.z), '#ffffff', 1.4, .25); break;
      case 'perfect': fx.ring(_a.set(e.x, e.y, e.z), '#9fd4ff', 1.6, .3); hud.say('PERFECT GUARD', false, 35); audio.play('block', 1, 1.5); break;
      case 'tkCancel': {   // v1.30.3 Nico's Cancel eats Diego's telekinesis: a blue pulse, the violet glow goes out, crumbs fall
        const p = _a.set(e.x, e.y, e.z).clone(); fx.ring(p, '#4aa4ff', e.big ? 2.6 : 1.5, .28); fx.flash(p, '#8ac4ff', .7, .1); fx.dust(p, .5); audio.play('block', .8, .7); hud.say('CANCELLED!', false, 40);
        for (let i = 0; i < 12; i++) fx.norm.spawn(p, _b.set((Math.random() - .5) * 2.4, Math.random() * 1.6, (Math.random() - .5) * 2.4), fx.color(i % 2 ? '#6a5a4a' : '#8a7a6a'), .04 + Math.random() * .06, .7 + Math.random() * .4, 14, .2, 0); break; }
      case 'bubblePop': { const at = new THREE.Vector3(e.x, e.y, e.z); fx.ring(at, '#ff9ad8', 2.4, .3); for (let n = 0; n < 26; n++) { const a = Math.random() * 6.283, h = Math.random() * 2 - 1, q = Math.sqrt(1 - h * h); fx.add.spawn(new THREE.Vector3(e.x + Math.cos(a) * q * 1.2, Math.max(.05, e.y + h * 1.1), e.z + Math.sin(a) * q * 1.2), new THREE.Vector3(Math.cos(a) * q * 1.6, h * 1.4, Math.sin(a) * q * 1.6), fx.color('#ff6ec7'), .06, .45, 1.5, .3); } audio.play('block', .7, 1.6); break; }
      case 'deflect':
        fx.flash(_a.set(e.x, e.y, e.z), '#ffffff', e.reflect ? 1 : .6, .1); audio.play('block', e.reflect ? .9 : .6, e.reflect ? 1.9 : 1.6);
        if (e.reflect) { fx.ring(_a.set(e.x, e.y, e.z), e.color || '#ffffff', 1.4, .22); fx.sparkle(_a, e.color || '#ffffff', 14, 3); hud.say('DEFLECT!', false, 30); ctx.camShake = Math.max(ctx.camShake, .05); }
        break;
      // v1.02 universal movement
      case 'vanishOut': {
        const at = _a.set(e.x, (e.y || 0) + 1, e.z), k = e.fx || 'flash';
        if (k === 'shadow') fx.smoke(at, '#07040c', 18); else if (k === 'wind') { fx.ring(_b.set(e.x, .05, e.z), '#cfe8ff', 2.2, .3, new THREE.Vector3(0, 1, 0)); fx.dust(_b, .8); }
        else if (k === 'lightning') for (let i = 0; i < 4; i++) fx.bolt(_b.set(e.x, (e.y || 0) + Math.random() * 2, e.z), _c.set(e.x + (Math.random() - .5) * 2, (e.y || 0) + Math.random() * 2.4, e.z + (Math.random() - .5) * 2), e.color, .08, .25);
        else fx.flash(at, e.color, .35, .08);
        fx.sparkle(at, e.color, 10, 1.5); audio.play('whoosh', .6, 2.2);
        break;
      }
      case 'roll': fx.footstep(new THREE.Vector3(e.x, 0, e.z), .7, ctx.stage.foot); audio.play('dash', .45, 1); break;
      case 'glide': audio.play('whoosh', .25, .8); break;
      case 'pull': for (let i = 0; i < 16; i++) fx.add.spawn(_a.set(e.x, e.y, e.z), new THREE.Vector3((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4), new THREE.Color(e.color), .12, .3, 0, 4); audio.play('whoosh', .7, .6); break;
      case 'shock': if (ctx.destruction) { ctx.destruction.scorch(e.x, e.z, (e.r || 2) * .65, e.color); ctx.destruction.shockwave(e.x, e.z, e.r || 2); } fx.pulse(_a.set(e.x, e.y, e.z), e.color, e.r || 2, .45); if (e.style === 'shadow') fx.smoke(_a.set(e.x, 0, e.z), '#120818', 24); ctx.camShake = Math.max(ctx.camShake, .1); audio.play('heavy', .9, .7); break;
      case 'crush': { const p = _a.set(e.x, e.y, e.z);
        if (e.style === 'fukai') {   // the air leaves: everything is drawn inward and up, last embers die; nothing explodes
          fx.converge(p, '#d8f4ec', 34, 3, .7, .07); fx.ring(_b.set(e.x, .05, e.z), '#cfeee6', 2.6, .6, new THREE.Vector3(0, 1, 0)); for (let i = 0; i < 14; i++) fx.add.spawn(_b.set(e.x + (Math.random() - .5) * 2, Math.random() * 1.4, e.z + (Math.random() - .5) * 2), new THREE.Vector3(0, .5, 0), new THREE.Color('#ff7a2a').multiplyScalar(.8), .07, .5, -.4, 1); fx.smoke(_b.set(e.x, 0, e.z), '#6a706e', 8); audio.play('whoosh', 1, .45); break; } if (e.hit) { fx.explosion(p, e.color, 1.1); ctx.camShake = .18; } else fx.ring(p, e.color, 2, .3); if (e.style === 'shadow') fx.smoke(p, '#120818', 20); audio.play('heavy', 1, .55); break; }
      case 'heat': fx.embers(_a.set(e.x, e.y, e.z), .35, e.color, 5, 1.6); break;   // Overheat Zone
      case 'zone': audio.play('release', .6, .8); break;
      case 'trapFire': if (e.style === 'spikes') { for (const m of ctx.models[e.s]) if (m.userData.spikeRig) m.userData.spikeRig.drop(e.x, e.z); fx.dust(_a.set(e.x, .1, e.z), 1.5); audio.play('heavy', .9, .8); break; }
        fx.pulse(_a.set(e.x, .4, e.z), e.style === 'shadow' || e.style === 'cuts' ? '#a040ff' : '#ff5a3a', 1.2, .35); audio.play('heavy', .7, 1.2); break;
      case 'heal': if (e.fx === 'blackDust') {   // Semuda: her body rebuilds inside black dust and steam (Aaron)
          fx.smoke(_a.set(e.x, 0, e.z), '#08060a', 34); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = .5 + Math.random() * .9; fx.norm.spawn(_b.set(e.x + Math.cos(a) * r, Math.random() * 1.6, e.z + Math.sin(a) * r), _c.set(-Math.cos(a) * r * 1.6, .5, -Math.sin(a) * r * 1.6), new THREE.Color('#0a0810'), .05 + Math.random() * .06, .7, -.2, .6, 0); } fx.smoke(_a.set(e.x, .5, e.z), '#b8bcc4', 10); audio.play('charge', .7, .6); break; }
        fx.sparkle(_a.set(e.x, e.y, e.z), '#7affb0', 30, 2); fx.ring(_a.set(e.x, .05, e.z), '#7affb0', 2, .5, new THREE.Vector3(0, 1, 0)); audio.play('charge', .6, 1.5); break;
      case 'cleanse': fx.sparkle(_a.set(e.x, e.y, e.z), '#ffffff', 30, 2); break;
      case 'copied': if (!ctx.brains[e.s]) hud.say(`COPIED: ${e.label.toUpperCase()}`, false, 50); else hud.say(`RIKKU COPIED ${e.label.toUpperCase()}`, false, 50); break;
      case 'element': fx.explosion(_a.set(e.x, e.y, e.z), e.color, .7); if (e.id === 'earth') fx.dust(_a.set(e.x, 0, e.z), 1.6); hud.say(e.id.toUpperCase(), false, 25); break;
      case 'formula': fx.smoke(_a.set(e.x, e.y - .5, e.z), e.color, 14); fx.sparkle(_a.set(e.x, e.y, e.z), e.color, 14, 1); break;
      case 'qahr': { const p = _a.set(e.x, e.y, e.z); fx.ring(p, '#b56cff', 1.6 + e.ratio, .5); fx.flash(p, '#e0c0ff', .8 + e.ratio * .3, .2); ctx.camShake = Math.max(ctx.camShake, .08 * e.ratio); hud.doFlash('#b56cff', .15 * e.ratio); audio.play('heavy', 1, .5); break; }
      case 'gazeTick': fx.sparkle(_a.set(e.x, e.y, e.z), '#c8f0ff', 3, .5); break;
      case 'petrify': fx.explosion(_a.set(e.x, e.y, e.z), '#c8f0ff', .8); hud.say('PETRIFIED!', false, 50); audio.play('block', 1, .4); break;
      // v1.54.3 Dante, The Weight of a Kingdom: the air comes down on them and the floor gives way; the rest is drawn while it lasts (gravityHold)
      case 'gravityWell': { const p = new THREE.Vector3(e.x, 0, e.z);
        fx.crack(p, e.color, 4, 1.2); fx.dust(p, 1.8); fx.pulse(p, e.color, 3, .5); fx.light(_a.set(e.x, 2.4, e.z), e.color, 40, .4); hud.doFlash('#1a0f02', .35); hud.say('CRUSHED!', false, 60); ctx.camShake = Math.max(ctx.camShake, .32); audio.play('heavy', 1, .38); audio.play('release', .8, .5);
        if (ctx.destruction) ctx.destruction.shockwave(e.x, e.z, 2.6); if (!REDUCED) ctx.camShot = { type: 'duel', side: e.s, t: 0, dur: 1.1 }; break; }
      // v1.54 Dante's Ultimatum: one cut, a crescent as tall as he is, and the ground splits along it
      case 'kingSlash': {
        const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), R = e.reach; fx.crescent(e.x + dx * .35, e.h * .5, e.z + dz * .35, e.yaw, e.h * .82, '#ff9a2a'); if (!REDUCED) ctx.camShot = { type: 'duel', side: e.s, t: 0, dur: 1.1 };
        for (let i = 1; i <= 4; i++) { const q = _a.set(e.x + dx * i * R * .3, 0, e.z + dz * i * R * .3); fx.dust(q, .9); if (i % 2 === 0) fx.crack(q, '#ffb040', 3.4, 1); }
        fx.light(_a.set(e.x + dx * R * .6, 1.4, e.z + dz * R * .6), '#ffb040', 40, .3); hud.doFlash('#fff', .16); ctx.camShake = Math.max(ctx.camShake, .34); audio.play('swingBlade', 1, .55); audio.play('heavy', 1, .42); break;
      }
      // v1.54 Malachai turns it back: a black sphere snaps shut in front of him and the blow goes home along a line
      case 'parryAll': {
        const p = new THREE.Vector3(e.x, e.y, e.z), q = new THREE.Vector3(e.tx, e.ty, e.tz);
        fx.ring(p, '#8a5ae0', 1.8, .4); fx.pulse(_a.set(p.x, .1, p.z), '#5a2aa8', 2, .45); fx.smoke(p, '#050308', 34); fx.sparkle(p, '#b98aff', 18, 2.4);
        for (let i = 0; i < 5; i++) fx.bolt(p, q, i % 2 ? '#e8dcff' : '#7a3ae0', .4, .3);
        fx.smoke(q, '#0a0412', 22); fx.sparkle(q, '#9a6aff', 24, 3); fx.crack(_a.set(q.x, 0, q.z), '#6a34c8', 2.6, .8); hud.doFlash('#1a0830', .3); if (!REDUCED) ctx.camShot = { type: 'duel', side: e.s, t: 0, dur: 1.2 }; hud.say('PARRIED!', false, 60); ctx.camShake = Math.max(ctx.camShake, .3); audio.play('block', 1, .7); audio.play('heavy', 1, .5); break;
      }
      case 'cinematic': ctx.camShot = { type: 'cine', side: e.s, t: 0, dur: 2.6 }; hud.speed.classList.add('on'); setTimeout(() => ctx && ctx.hud.speed.classList.remove('on'), 2400); break;
      case 'finisher': {
        const p = _a.set(e.x, e.y, e.z);
        const col = e.style === 'shadow' || e.style === 'darkness' ? '#8a2aff' : e.style === 'glass' ? '#c8f0ff' : e.style === 'blood' ? '#c01020' : e.color;
        fx.explosion(p, col, e.style === 'slam' || e.style === 'meteor' ? 1.8 : 1.4);
        if (e.style === 'shadow' || e.style === 'darkness' || e.style === 'void') fx.smoke(p, '#0a0410', 40);
        if (e.style === 'slam' || e.style === 'meteor' || e.style === 'crater') fx.dust(_a.set(e.x, 0, e.z), 2.4);
        ctx.camShake = .28; hud.doFlash('#fff', .35); audio.play('heavy', 1, .5);
        break;
      }
      case 'beamStart': audio.play('beam', 1, 1); ctx.camShake = .1; break;
      case 'beamEnd': break;
      case 'rush': if (!(sim.f(e.s).rushScript && sim.f(e.s).rushScript.swarm)) hud.say('RUSH!', false, 30); break;
      // v1.28 Kekkushin: Malice Swarm (render + sound only; the sim owns every hit)
      case 'tell': if (e.kind === 'malice') { const f = sim.f(e.s); laugh(f.x, 1, .62, 1.3); swarmPull(f, e.frames / FPS); } break;
      case 'swarmRing': {
        ctx.swarmFx = ctx.swarmFx || [null, null]; ctx.swarmFx[e.s] = { ring: e.ring, cx: e.cx, cz: e.cz, t: 0, end: -1 };
        e.ring.forEach((q, k) => { fx.smoke(_a.set(q.x, .1, q.z), '#0a0410', 10); if (k) setTimeout(() => ctx && laugh(q.x, .55 + k * .1, .8 + k * .12, .9), 140 + k * 170); });
        if (!REDUCED) ctx.camShot = { type: 'swarm', side: e.s, t: 0, dur: 3.4, cx: e.cx, cz: e.cz };
        hud.say('MALICE SWARM', false, 50); break;
      }
      case 'swarmHit': { if (e.n % 2) { const S = ctx.swarmFx && ctx.swarmFx[e.s], q = S && S.ring[e.slot]; if (q) laugh(q.x, .35, 1 + (e.n % 3) * .12, .5); } if (!REDUCED) ctx.camShake = Math.max(ctx.camShake, .06); break; }
      case 'swarmFinish': { const f = sim.f(e.s); laugh(f.x, 1, .7, 1.4); break; }
      case 'swarmEnd': { const S = ctx.swarmFx && ctx.swarmFx[e.s]; if (S) S.end = 0; if (ctx.camShot && ctx.camShot.type === 'swarm') ctx.camShot = null; const f = sim.f(e.s); setTimeout(() => ctx && laugh(f.x, .5, .58, 1.6), 250); break; }
      case 'grab': audio.play('block', .6, .6); break;
      case 'break': hud.say('BREAK!', false, 40); fx.ring(new THREE.Vector3(e.x, e.y, e.z), '#ffffff', 2, .3); audio.play('block', 1, .8); break;
      case 'vanish': {
        const vm = sim.f(e.s), swap = vm && vm.id === 'akira' && vm.move === 'replaceStep'; if (swap) leaveClone(e.s, e.from, e.to); else afterimage(e.s, e.from);
        const a = new THREE.Vector3(e.from.x, e.from.y + 1, e.from.z), b = new THREE.Vector3(e.to.x, e.to.y + 1, e.to.z);
        if (swap) { fx.flash(b, '#1c62ff', .35, .1); fx.sparkle(b, '#2a7cff', 12, 1.4); audio.play('whoosh', .7, 2); break; }
        if (e.teleport) { fx.flash(a, e.color, .4, .1); fx.ring(b, e.color, 1.2, .2); fx.flash(b, e.color, .3, .08); }   // v1.02 neutral teleport: quieter than the vanish counter
        else { const vf = sim.f(e.s), blue = vf && vf.moves[vf.move] && vf.moves[vf.move].kaniFx; fx.flash(a, blue ? '#1c62ff' : e.color, blue ? .6 : 1.2, .18); fx.ring(a, blue ? KANI_BLUE : e.color, 1.8, .25); fx.flash(b, blue ? '#1c62ff' : '#ffffff', blue ? .5 : .9, .12); }
        for (let i = 0; i < 10; i++) fx.add.spawn(_a.copy(a).lerp(b, i / 10), new THREE.Vector3(0, 0, 0), new THREE.Color(e.color), .22, .25);
        audio.play('whoosh', .7, 2); if (e.counter) hud.say('VANISH!', false, 40);
        break;
      }
      case 'charge': audio.play('charge', .35, 1); break;
      case 'noki': break;
      case 'tag': { perfMark('tag-in');
        const p = new THREE.Vector3(e.x, 0, e.z);
        fx.ring(_a.set(e.x, .05, e.z), e.color, 3, .45, new THREE.Vector3(0, 1, 0)); fx.light(_a.set(e.x, 2, e.z), e.color, 60, .5);
        if (!e.entrance) hud.say('TAG!', false, 35);
        // v1.16 forced KO substitution: the defeated fighter stays down where he fell, then sinks out of the shot - he
        // never springs up and jumps away like a manual tag-out
        if (e.entrance && e.fromIdx !== undefined) (ctx.koBody = ctx.koBody || []).push({ s: e.s, i: e.fromIdx, t: 0 });
        if (!e.entrance && e.fromIdx !== undefined) {   // v1.04: the outgoing fighter jumps away from the opponent
          const dx = e.x - (e.ox ?? 0), dz = e.z - (e.oz ?? 0), d = Math.hypot(dx, dz) || 1;
          // the two arcs are split: out to one back corner, in from the other, so both bodies read and never overlap
          const rot = (a, sx, sz) => [sx * Math.cos(a) + sz * Math.sin(a), -sx * Math.sin(a) + sz * Math.cos(a)];
          const [ox, oz] = rot(.6, dx / d, dz / d), [ix, iz] = rot(-.6, dx / d, dz / d);
          (ctx.tagExit = ctx.tagExit || []).push({ s: e.s, i: e.fromIdx, t: 0, x: e.x, z: e.z, dx: ox, dz: oz, yaw: Math.atan2(-dx, -dz) });
          // v1.16 (Shun: make the tag two readable actions): the partner comes in a beat later from behind the line,
          // leaping forward onto the spot the outgoing fighter left (render only; the sim's drop-in is unchanged)
          (ctx.tagEnter = ctx.tagEnter || []).push({ s: e.s, i: sim.sides[e.s].active, t: 0, dx: ix, dz: iz });
        }
        audio.play('whoosh', .8, .8);
        break;
      }
      case 'tagDenied': hud.say(e.why, false, 40); audio.play('block', .3, .7); break;
      case 'ko': {
        audio.play('ko', 1); ctx.camShake = .2; hud.doFlash('#fff', .7);
        if (e.final && ctx.destruction && (e.y || 0) < 1) ctx.destruction.crater(e.x, e.z, 1.3);
        if (e.final) ctx.camShot = { type: 'ko', side: e.s, t: 0, dur: 2.2 };
        cfg.announce && cfg.announce(e.final ? 'K O' : 'Down');
        break;
      }
      case 'announce': hud.say(e.text, !!e.big, e.big ? 80 : 90); if (e.sfx) audio.play(e.sfx === 'ko' ? 'ko' : e.sfx, .9); if (cfg.announce && (e.big || e.sfx === 'round')) cfg.announce(e.text.replace('K.O.', 'K O').replace('!', '')); break;
      case 'round': ctx.breaksThisRound = 0; ctx.floorDmg = 0; ctx.floorWarned = false; ctx.firstStrike = false; ctx.fx.clearAll(true);   // stains and arena damage stay for the whole match
        ctx.camShot = { type: 'intro', t: 0, dur: 99 }; break;   // v1.03: driven by the sim's intro clock (updateCamera), ends on the FIGHT! frame
      case 'victory': { ctx.camShot = { type: 'victory', side: e.s, t: 0, dur: 3 }; audio.play('victory', .8);
        const w = sim.f(e.s), line = tagline(w.id, 'victory'); if (line) { setTimeout(() => ctx && ctx.hud.subtitle(w.name, line, w.aura || w.color, 3.2), 450); } break; }
      case 'matchEnd':
        if (!ctx.ended) { ctx.ended = true; const cb = cfg.onResult; const w = e.winner; setTimeout(() => { cb && cb(w); }, 900); }
        break;
    }
  }
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
const STANCE_BY_ARCH = { striker: 'stance', blade: 'stanceBlade', assassin: 'stanceBlade', brute: 'stanceBrute', mystic: 'stanceMystic', dummy: 'stance' };
// ---------------------------------------------------------------------------
// 2.5D fighters (v0.83): pick the character's own pose art for the sim state, plus a little motion
// (anticipation, lunge, recoil, tilt) so single frames read as attacks and reactions.
// ---------------------------------------------------------------------------
// which model-index entry a fighter uses: the training dummy follows the Dummy setting (shadow / ninja / stationary)
// v1.28 alternate outfits (Semuda's ponytail): a rigged fighter whose index entry lists "alts" has an outfit pick (separate
// from its colour) - 0 is the main model, n is alts[n-1]
function altGlbId(gid, palette) { const e = glbEntry(gid); return e && e.alts && palette > 0 ? e.alts[(palette - 1) % e.alts.length] : gid; }
function glbId(f) { return altGlbId(glbIdFor(f.id, ctx && ctx.cfg.dummyType), f.outfitPal || 0); }
// the procedural body to build: the training dummy uses its type's look when one exists (Kekkushin stand-in)
// v1.52 the straw post fights back: it has no arms to bend, so it throws its whole self. Punches whip a crossbar round, kicks hop the
// platform into you, grabs and heavy blows topple it forward like a tree
function postSwing(m, f) {
  const mv = f.state === 'attack' && f.moves[f.move], h = m.userData.glb.holder; if (!mv || !mv.s) return;
  const s = mv.s, a = mv.a || 3, r = mv.r || 12, t = f.mf, ease = x => x * x * (3 - 2 * x), c = x => Math.max(0, Math.min(1, x));
  const wind = t < s ? ease(c(t / s)) : 0, out = t < s ? 0 : t <= s + a ? 1 : 1 - ease(c((t - s - a) / r)), k = -.35 * wind * (t < s ? 1 : 0) + out;
  const q = new THREE.Quaternion(), an = String(mv.anim || ''), kick = /kick|sweep|knee|roundhouse/.test(an), big = /overhead|grab|power|uppercut|rising|headbutt/.test(an) || mv.h === 'throw', left = /jab|hook/.test(an) ? 1 : -1;
  if (kick) { q.setFromEuler(new THREE.Euler(-.75 * k, 0, 0)); h.position.y += .28 * Math.max(0, k); h.position.z += .3 * k; }
  else if (big) { q.setFromEuler(new THREE.Euler(.95 * k, 0, 0)); h.position.z += .15 * k; }
  else { q.setFromEuler(new THREE.Euler(.14 * k, left * 1.35 * k, 0)); h.position.z += .22 * k; }
  h.quaternion.multiply(q); m.updateMatrixWorld(true);
}
function modelLookId(id, dummyType) { if (id !== 'dummy') return id; const k = glbIdFor(id, dummyType); return hasLook(k) ? k : id; }
function spriteFor(s, i, f, m) {
  if (!ctx.useSprites) return null;
  if (m.userData.mesh3dOn || (meshReadyFlag && (glbEntry(glbId(f)) || devGLB(glbId(f)))) || (ctx.useMeshes && meshReadyFlag && hasMesh(f.id))) return null;   // a 3D body handles it
  if (f.id === 'dummy' && modelLookId(f.id, ctx.cfg.dummyType) !== 'dummy') return null;   // a dummy type with its own procedural body (Kekkushin stand-in)
  let sp = ctx.sprites[s][i];
  if (sp === undefined) {
    if (!spriteReadyFlag) return null; // manifest still loading: the rig shows meanwhile
    const pal = paletteFor(s, i, f);
    sp = ctx.sprites[s][i] = hasSprites(f.id) ? new SpriteFighter(ctx.scene, f.id, f.H, ctx.stage.spriteTint, pal) : null;
    // mirror match without palettes for this character: P2's copy reads cooler
    if (sp && !pal && mirrorMatch(s, i)) sp.base.multiply(new THREE.Color('#c4d0ff'));
  }
  return sp;
}
let spriteReadyFlag = false, meshReadyFlag = false; spriteManifest.then(() => { spriteReadyFlag = true; }); meshIndexReady.then(() => { meshReadyFlag = true; });
// PvP palettes: an explicit choice (cfg.palettes[side][slot] or ?pal=p1,p2) wins; otherwise a mirror match gives
// Player 2 a contrasting colourway. Story fights keep the canon look.
function paletteFor(s, i, f) {
  const n = paletteCount(f.id); if (n < 2) return 0;
  const q = /[?&]pal=([\d,]+)/.exec(location.search);
  const want = (side, slot) => {
    const v = q && slot === 0 ? +q[1].split(',')[side] : ctx.cfg?.palettes?.[side]?.[slot];
    return Number.isFinite(v) ? Math.max(0, Math.min(n - 1, v | 0)) : 0;
  };
  let pick = want(s, i);
  if (s === 1 && mirrorMatch(s, i)) {   // same character on both sides: never the same colours
    const j = ctx.sim.sides[0].team.findIndex(x => x.id === f.id);
    if (want(0, j) === pick) pick = pick === 0 ? Math.min(3, n - 1) : 0;
  }
  return pick;
}
function mirrorMatch(s, i) { if (s !== 1) return false; const id = ctx.sim.sides[1].team[i].id; return ctx.sim.sides[0].team.some(f => f.id === id); }
function reportAssets(c) {
  if (!c || !c.sim) return;
  const rows = c.sim.sides.flatMap((sd, s) => sd.team.map((f, i) => ({ side: `P${s + 1}`, id: f.id,
    source: c.models[s][i].userData.glb ? 'rigged 3D model (GLB)' : c.models[s][i].userData.mesh3dOn ? '3D model (rebuilt from turnaround)' : c.useMeshes && meshReadyFlag && hasMesh(f.id) ? '3D model (loading)' : c.useSprites && hasSprites(f.id) ? '2.5D character art' : 'procedural fallback' })));
  c.assetRows = rows;
  console.info('[CW3D] fighter assets:\n' + rows.map(r => `  ${r.side} ${r.id}: ${r.source}`).join('\n'));
}
function spriteMoveKind(name, m, set) {
  if (!m) return 'light';
  if (set && set.special) {   // sheet sets: the special art belongs to one named move (e.g. Rai's Void Calamity)
    const re = new RegExp(set.special, 'i');
    if (re.test(name) || re.test(m.name || '') || re.test(m.label || '')) return 'special';
    if (m.cost || /ult|super|beam|blast/i.test(name)) return 'heavy';
  }
  if (m.anim === 'install' || m.anim === 'transform') return 'special';
  if (m.cost || /ult|super|beam|blast/i.test(name) || m.anim === 'beam' || m.anim === 'blast') return 'special';
  if (m.low || /sweep|low/i.test(name)) return 'crouch';
  if ((m.pow || 1) >= 1.3 || /power|heavy|airH|launcher|throw/i.test(name)) return 'heavy';
  if (set && set.poses.slash && /2|cross|hook|slash|airL/i.test(name)) return 'slash';  // second light swing
  return 'light';
}
const _ss = { pose: 'idle' };
function spriteState(f, m, kmv, kfs, dt, petr, spr, s) {
  const o = _ss; const set = spr && spr.set;
  const opp = ctx.sim.sides[1 - s]; const of = opp && opp.team[opp.active];
  if (of) { o.ox = of.x; o.oz = of.z; } else { o.ox = undefined; }
  o.x = m.position.x; o.y = m.position.y; o.z = m.position.z; o.yaw = m.rotation.y; o.camera = ctx.camera; o.dt = dt;
  o.visible = m.visible; o.lunge = 0; o.tilt = 0; o.squash = 0; o.shake = 0; o.opacity = 1;
  o.flash = f.flash > 0 ? Math.min(1, f.flash / 6) : 0;
  o.damage = ctx.cfg.battleDamage === false ? 0 : Math.pow(Math.max(0, 1 - f.hp / f.maxHp), .8); o.blood = ctx.fx.blood;   // v0.94 battle damage on the art
  o.light = ctx.stage.key ? ctx.stage.key.position : null;
  o.reflect = ctx.stage.wet ? .42 : ctx.stage.biome && ctx.stage.biome.kind === 'metal' ? .22 : 0;
  o.rim = ctx.stage.rim ? (_rimO.pos = ctx.stage.rim.position, _rimO.color = ctx.stage.rim.color, _rimO) : null;
  o.scale = m.userData.rig?.formScale || 1;
  o.tint = petr ? _petrTint : null;
  const form = m.userData.rig?.form;   // transformations (e.g. Dark Impulse) colour the art with their aura
  if (!petr && form && form.aura) o.tint = _formTint.copy(ctx.stage.spriteTint || _white).lerp(_formCol.set(form.aura), .22);
  let p = 'idle';
  switch (f.state) {
    case 'intro': p = set && set.poses.intro ? 'intro' : 'idle'; break;
    case 'stand':
      if (f.crouch) p = 'crouch';
      else if (f.guarding) p = 'guard';
      else if (f.walk) { p = f.walk > 0 ? 'walk_forward' : 'walk_back'; o.squash = Math.abs(Math.sin((f.walkPhase || 0) * Math.PI)) * .025; o.tilt = (f.walk > 0 ? -.03 : .03); }
      break;
    case 'jumpsquat': p = 'crouch'; o.squash = -.06; break;
    case 'land': p = 'crouch'; o.squash = -.05; break;
    case 'air': p = 'jump'; o.tilt = f.vy > 0 ? -.05 : .06; break;
    case 'attack': {
      p = spriteMoveKind(f.move, kmv, set);
      if (kfs) {
        const [S, A, R] = kfs, t = f.mf;
        const reach = p === 'heavy' ? .34 : p === 'special' ? .26 : .22;
        if (t < S) { o.lunge = -.1 * (t / Math.max(1, S)); o.squash = -.03 * (t / Math.max(1, S)); if (S > 6 && t < S * .5) p = 'guard'; }  // wind-up
        else if (t <= S + A) { o.lunge = reach; o.squash = .02; }
        else { const r = Math.min(1, (t - S - A) / Math.max(1, R)); o.lunge = reach * (1 - r); }
        if (kmv && kmv.anim === 'install') { p = 'victory'; o.shake = .025; }   // v1.28 Amber: power-ups channel - the victory set is now the planted warrior stance (no wrist-tap taunt), with a tremble
      }
      break;
    }
    case 'dash': p = set && set.poses.dash ? 'dash' : 'walk_forward'; o.tilt = set && set.poses.dash ? -.04 : -.12; o.lunge = .05; break;
    case 'backdash': p = 'walk_back'; o.tilt = .1; break;
    case 'side': p = 'walk_forward'; break;
    case 'charge': p = set && set.special ? 'idle' : 'special'; o.shake = .03; break;
    case 'hit': p = 'hurt'; o.lunge = -.12 * Math.min(1, f.flash / 4 + .4); o.shake = f.flash > 0 ? .05 : 0; o.tilt = .08; break;
    case 'block': p = 'guard'; o.lunge = -.06; o.shake = f.flash > 0 ? .025 : 0; break;
    case 'launched': case 'thrown': p = 'hurt'; o.tilt = Math.min(1.2, (f.t || 0) * .05) * (f.state === 'thrown' ? 1.4 : 1); break;
    case 'down': case 'ko': p = 'ko'; break;
    case 'getup': p = 'crouch'; break;
    case 'throwing': p = 'heavy'; o.lunge = .15; break;
    case 'rushing': { const n = Math.floor((f.rushT || 0) / 6); p = n % 3 === 2 ? 'special' : n % 2 ? 'heavy' : 'light'; o.lunge = .2 + ((f.rushT || 0) % 6) * .02; break; }
    case 'victory': p = 'victory'; break;
    case 'vanishRec': p = 'idle'; o.opacity = .6; break;
  }
  // spacing: the sim lets bodies overlap at point-blank range; ease the two pictures apart so faces and blades stay readable
  if (of && o.pose !== 'ko') { const d = Math.hypot(of.x - f.x, of.z - f.z); if (d < 1.3 && !['thrown', 'down', 'ko'].includes(f.state)) o.lunge -= Math.min(.28, (1.3 - d) * .45); }
  if (p === 'hurt' && set && set.poses.hurt?.src) o.tilt += .1;   // borrowed hit pose: lean further back
  o.pose = p;
  o.front = f.state === 'attack' || f.state === 'rushing' || f.state === 'throwing' ? .45 : f.state === 'hit' || f.state === 'block' ? 0 : .15;
  return o;
}
const _rimO = { pos: null, color: null, k: .85 };
function kfs0(f) { const m = f.moves && f.moves[f.move]; return m ? (f.fs || [m.s, m.a, m.r]) : null; }
const _petrTint = new THREE.Color('#9fb4c0'), _formTint = new THREE.Color(), _formCol = new THREE.Color(), _white = new THREE.Color('#fff');

function poseFor(f, out, time) {
  const cine = cineOf(f);   // v1.30
  if (cine === 'panic' || cine === 'blown' || cine === 'crash' || cine === 'grab' || cine === 'held') return cinePose(cine, f, time, out);
  if (cine === 'splat') return { p: POSES.lie, alpha: .5, rootRx: 0, rootRz: 0, pivot: false };
  if (cine === 'rise') return { p: POSES.getup, alpha: .3, rootRx: 0, rootRz: 0, pivot: false };
  if (cine === 'land') return { p: POSES.crouch, alpha: .45, rootRx: 0, rootRz: 0, pivot: false };
  if (cine) return { p: f.y > 2.4 ? POSES.jump : POSES.fall, alpha: .3, rootRx: .16, rootRz: 0, pivot: false };
  const base = POSES[(f.prof && f.prof.stance && POSES[f.prof.stance] && f.prof.stance) || STANCE_BY_ARCH[f.arch] || 'stance'];
  let p = base, alpha = .3, rootRx = 0, rootRz = 0, pivot = false;
  switch (f.state) {
    case 'intro': p = f.arch === 'striker' || f.arch === 'mystic' ? (idHash(f.id) % 2 ? POSES.introBow : POSES.taunt) : (idHash(f.id) % 2 ? POSES.introPoint : POSES.taunt); alpha = .08; break;
    case 'stand':
      if (f.crouch) p = f.guarding ? POSES.crouchGuard : POSES.crouch;
      else if (f.guarding) p = POSES.guard;
      else if (f.walk) p = walkPose(base, f.walkPhase, Math.sign(f.walk), out);
      else { p = lerpPose(base, base, 0, out); p.chest[0] += Math.sin(time * 3.2) * .035; p.hy += Math.sin(time * 3.2) * .008; }
      alpha = .28; break;
    case 'jumpsquat': p = POSES.crouch; alpha = .5; break;
    case 'land': p = POSES.crouch; alpha = .4; break;
    case 'air':
      if (f.gliding) {   // v1.02 glide: flat body, banked into the drift
        p = f.prof && f.prof.glidePose === 'arms_out' ? POSES.glideOut : POSES.glideBack; alpha = .18;
        const c = Math.cos(f.yaw), sn = Math.sin(f.yaw), lat = (f.vx || 0) * c - (f.vz || 0) * sn, fwd = (f.vx || 0) * sn + (f.vz || 0) * c;
        rootRx = .35 + Math.max(-.2, Math.min(.25, fwd * .06)); rootRz = Math.max(-.45, Math.min(.45, -lat * .12)); pivot = true;
      } else if (f.jumpKind === 'back' && f.t < 40) {   // back jump: a tucked backflip
        const u = Math.min(1, f.t / 32); p = u > .08 && u < .82 ? POSES.tuck : POSES.jump; alpha = .4; rootRx = -u * Math.PI * 2; pivot = true;
      } else { p = f.vy > 0 || f.hover > 0 ? POSES.jump : POSES.fall; alpha = .25; }
      break;
    case 'roll': {   // v1.02 dodge roll, shaped by the fighter's movement style
      const u = Math.min(1, (f.t || 0) / 24), kind = (f.prof && f.prof.rollKind) || 'roll', dirK = f.rollKind || 'fwd';
      if (kind === 'slide') { p = u < .75 ? POSES.slide : base; alpha = .35; }
      else if (kind === 'shadow') { p = u < .6 ? POSES.vanish : base; alpha = .4; }
      else {
        const a = Math.min(1, u / .72) * Math.PI * 2; p = u < .7 ? (kind === 'flip' && dirK === 'side' ? POSES.glideOut : POSES.tuck) : base; alpha = .45; pivot = true;
        if (dirK === 'side') { const sx = f.rollDir ? Math.sign((f.rollDir.x * Math.cos(f.yaw) - f.rollDir.z * Math.sin(f.yaw)) || 1) : 1; rootRz = -sx * a; }
        else rootRx = dirK === 'back' ? -a : a;
      }
      break;
    }
    case 'teleport': p = f.vanished || (f.t || 0) < 12 ? POSES.vanish : base; alpha = .45; break;
    case 'attack': {
      const m0 = f.moves[f.move]; if (!m0) break;
      const m = f.fs ? { anim: m0.anim, s: f.fs[0], a: f.fs[1], r: f.fs[2] } : m0;
      const total = m.s + m.a + m.r;
      let t = Math.min(1, f.mf / total);
      if (m.anim === 'beam') { t = f.mf < m.s ? (f.mf / m.s) * .38 : .42 + ((f.mf - m.s) / (m.a + m.r)) * .58; }
      else { // remap so startup→windup key, active→strike key
        const sEnd = m.s / total, aEnd = (m.s + m.a) / total;
        t = t < sEnd ? (t / sEnd) * .42 : t < aEnd ? .42 + ((t - sEnd) / (aEnd - sEnd)) * .3 : .72 + ((t - aEnd) / (1 - aEnd)) * .28;
      }
      p = sampleAnim(m.anim, t, out); alpha = .55; break;
    }
    case 'dash': p = POSES.dash; alpha = .35; break;
    case 'backdash': p = POSES.backdash; alpha = .35; break;
    case 'side': p = sidePose(base, f.walkPhase, out); alpha = .3; break;
    case 'charge': p = lerpPose(POSES.charge, POSES.charge, 0, out); p.chest[0] += Math.sin(time * 30) * .02; alpha = .2; break;
    case 'hit': p = f.hitHeight === 'high' ? POSES.hurtHigh : POSES.hurtMid; alpha = .55; break;
    case 'block': p = f.crouch ? POSES.crouchGuard : POSES.guard; alpha = .5; break;
    case 'launched': case 'thrown':
      p = f.state === 'thrown' && f.throwK === 0 ? POSES.hurtMid : POSES.airHurt; alpha = f.state === 'thrown' ? .5 : .35;
      // v1.09: the thrown body's flip follows its path over the shoulder (synced to the sim), landing flat on its back
      rootRx = f.state === 'thrown' ? (f.takedownK != null ? 0 : f.throwK != null ? -Math.PI * .95 * f.throwK : -Math.min(3.0, (f.t || 0) * .14)) : Math.max(-1.45, -(f.t || 0) * .06);   // takedown: the victim clip does the fall
      if (f.state === 'thrown' && f.throwK != null) pivot = true;
      break;
    case 'down': case 'ko': p = POSES.lie; alpha = .25; break;
    case 'getup': p = POSES.getup; alpha = .3; break;
    case 'throwing': p = sampleAnim('throwSlam', Math.min(1, (f.throwT || 0) / 36), out); alpha = .45; break;
    case 'rushing': {
      const sc = f.rushScript || {}, n = Math.floor((f.rushT || 0) / 6);
      const cyc = ((f.rushT || 0) % 6) / 6 * .6 + .25;
      const anim = sc.blade ? (n % 2 ? 'slash' : 'slash2') : sc.kicks && n % 3 === 2 ? 'roundhouse' : n % 4 === 3 ? 'hook' : 'rush';
      p = sampleAnim(anim, cyc, out); alpha = .6; break;
    }
    case 'victory': p = f.arch === 'blade' || f.arch === 'assassin' ? POSES.victoryShoulder : f.arch === 'brute' ? POSES.victoryCross : idHash(f.id) % 3 === 0 ? POSES.victoryCross : POSES.victory; alpha = .12; break;
    case 'vanishRec': p = base; alpha = .5; break;
  }
  return { p, alpha, rootRx, rootRz, pivot };
}

// ---------------------------------------------------------------------------
// Special-move & transformation animation (v0.72). Driven by sim state each render frame,
// so it plays the same for host, guest, CPU and replays.
// ---------------------------------------------------------------------------
const _l = new THREE.Vector3();
function limbPos(m, limb, out) { const rig = m.userData.rig; const j = limb === 'blade' ? (rig.drawnBlade || rig.handR) : rig[limb] || rig.handR; return j.getWorldPosition(out); }
function moveFX(f, m, mv, fs, s, i) {
  const fx = ctx.fx, rig = m.userData.rig, key = `${s}_${i}`;
  const st = m.userData.fxState || (m.userData.fxState = { move: null, mf: 0, ai: 0 });
  const newMove = st.move !== f.move; const prevMf = newMove ? 0 : st.mf;
  st.move = f.move; st.mf = f.mf;
  const transforming = mv && mv.buff === 'transform' && f.state === 'attack';
  const tfx = transforming && f.fs && f.mf < f.fs[0] ? (f.tfNext || f.tf) : f.tf;
  const col0 = (transforming && tfx?.visual?.aura) || (rig.form && rig.form.aura) || f.aura, col = col0;
  const art = tfx?.overflow === 'artificial';
  // ---- transformation sequence
  if (transforming) {
    const u = Math.min(1, f.mf / fs[0]), chest = _l.set(f.x, f.y + f.H * .6, f.z);
    const rel = f.mf >= fs[0];
    const seq = ctx.tfScene && ctx.tfScene.s === f.side;   // v1.20b the animated sequence draws its own build-up
    fx.pillar(key, _c.set(f.x, 0, f.z), art ? '#b0102a' : col, f.H * 2.4 + 2, .5 + f.H * .18, seq ? .12 : rel ? 1.15 : u < .35 ? u * 1.2 : .42 + u * .45);
    if (!rel && !seq) {
      if (Math.random() < .6) fx.converge(chest, u > .7 && Math.random() < .25 ? '#ffffff' : col, 1 + Math.floor(u * 3), 2.4 - u, .4, .05 + u * .03);
      if (Math.random() < .25 + u * .5) fx.bolt(_b.set(f.x + (Math.random() - .5) * .5, f.y + Math.random() * f.H, f.z + (Math.random() - .5) * .5), _c.set(f.x + (Math.random() - .5) * 2.4, f.y + Math.random() * f.H * 1.3, f.z + (Math.random() - .5) * 2.4), art ? (Math.random() < .5 ? '#ff2030' : '#3a0010') : Math.random() < .3 ? '#ffffff' : col, .1, .35);
      if (f.mf % 16 === 1 && prevMf !== f.mf) fx.crack(_b.set(f.x, 0, f.z), col, 1.6 + u * 2.4, .7);
      if (Math.random() < .5) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.5; fx.norm.spawn(_b.set(f.x + Math.cos(a) * r, .05, f.z + Math.sin(a) * r), new THREE.Vector3(0, .6 + u * 2.2, 0), new THREE.Color('#3a3430'), .06 + Math.random() * .08, 1.1, -.4, .2, 0); }
      if (art && Math.random() < .5) fx.smoke(_b.set(f.x, f.y + f.H * .3, f.z), '#0a0206', 1);
      rig.hips.position.x += (Math.random() - .5) * .05 * u; rig.hips.position.z += (Math.random() - .5) * .05 * u;
      if (Math.random() < .5) fx.auraEmit(m.position, f.H, col, .3 + u * .7);
    }
  } else fx.pillar(key, _c.set(f.x, 0, f.z), col, 1, 1, 0);
  refFX(f, m, mv, fs, s, key, prevMf);
  // ---- special / super moves
  if (mv && f.state === 'attack' && !transforming) {
    const s0 = fs[0], col = mv.fingertip || (mv.beam && mv.beam.color) || col0;
    // charge-up glow gathering at the striking limb (specials) or whole body (supers)
    if (mv.cost && f.mf < s0 && !mv.fingertip) {   // (a fingertip move gathers at the fingertip only, see refFX)
      const hand = limbPos(m, mv.limb === 'ftR' ? 'ftR' : mv.limb === 'handL' ? 'handL' : 'handR', _b);
      if (mv.super) { if (Math.random() < .6) fx.converge(_c.set(f.x, f.y + f.H * .55, f.z), col, 2, 1.8, .3, .07); if (Math.random() < .5) fx.auraEmit(m.position, f.H, col, .6); }
      else fx.converge(hand, col, 2, .8, .2, .07);
      if (f.mf % 5 === 0 && prevMf !== f.mf) fx.light(hand, col, 10, .1);
    }
    // activation frame: slash arcs for blade specials and big kicks; burst for beams/projectiles
    if (prevMf < s0 && f.mf >= s0 && (mv.cost || mv.super)) {
      const yaw = f.yaw, fwd = _c.set(Math.sin(yaw), 0, Math.cos(yaw));
      const at = _b.set(f.x + fwd.x * .7, f.y + f.H * .6, f.z + fwd.z * .7);
      if (mv.blade && !mv.proj && !mv.burst && !mv.oneBar) { fx.slashArc(at, yaw, col, 1.1 + (mv.reach || 1) * .45, mv.anim === 'slash' ? -.6 : mv.anim === 'slash2' ? .6 : mv.anim === 'spinSlash' ? 0 : .3, .25); if (mv.anim === 'spinSlash' || mv.spin) fx.slashArc(_b.set(f.x, f.y + f.H * .5, f.z), yaw + Math.PI, col, 1.6, 0, .3); }
      else if (mv.limb === 'ftR' && mv.dmg && !mv.proj) fx.slashArc(_b.set(f.x + fwd.x * .5, f.y + f.H * .45, f.z + fwd.z * .5), yaw, '#ffffff', 1.0, mv.anim === 'capoeira' ? 1.2 : .9, .18);
      if ((mv.proj || mv.beam) && !mv.fingertip && !mv.sliceFx) { fx.flash(limbPos(m, 'handR', _l), col, .45, .1); fx.ring(_l, col, .7, .18); }
      if (mv.step >= 8 || mv.mobility || mv.flankFirst || mv.leap) afterimage(s, { x: f.x, y: f.y, z: f.z }, true);
    }
    // dash-type specials leave afterimages along the path
    if ((mv.step >= 8 || mv.mobility?.speed) && f.mf >= s0 && f.mf <= s0 + fs[1] && f.mf % 3 === 0 && prevMf !== f.mf) afterimage(s, { x: f.x, y: f.y, z: f.z }, true);
  }
  if (f.state === 'rushing' && f.rushScript && f.rushT % 4 === 0 && st.rt !== f.rushT) { st.rt = f.rushT; if (f.rushScript.cinematic || f.rushScript.teleport || f.rushScript.assault) afterimage(s, { x: f.x, y: f.y, z: f.z }, true); }
  if (f.state === 'dash' && f.t % 4 === 0 && st.dt !== f.t) { st.dt = f.t; afterimage(s, { x: f.x, y: f.y, z: f.z }, true); }
}
// v1.29.0 what a move needs drawn while it lasts (Aaron's Battle Development Reference); all of it reads the game state only
const _r1 = new THREE.Vector3(), _r2 = new THREE.Vector3(), _r3 = new THREE.Vector3();
function tipOf(m, s, at, f, out) {
  if (at === 'blade' && limbWorld(s, 'blade', out)) return out;
  const G = m.userData.glb, J = G && G.T && G.T.J, b = J && (J.RIndex3 || J.RIndex2 || J.RIndex1 || J.handR);
  if (b) { b.getWorldPosition(out); const p = b.parent && b.parent.getWorldPosition(_r3); if (p) out.addScaledVector(out.clone().sub(p).normalize(), .045); return out; }
  limbPos(m, 'handR', out); return out.set(out.x + Math.sin(f.yaw) * .1, out.y, out.z + Math.cos(f.yaw) * .1);
}
// v1.52.2 (Aaron: "I don't see the blue energy from Akira's Bakuhatsu techniques. Damn near all his attacks that are Kani or ults should have that
// blue energy attacking people"). Bakuhatsu thrown with the body: blue Kani gathers in the striking fist or foot, burns along it as it goes,
// and bursts out of it (the burst on contact is in handleEvents, 'hit'). kaniFx = how big the burst is, in metres
const KANI_BLUE = '#1456ff', _k1 = new THREE.Vector3(), _k2 = new THREE.Vector3();
function kaniBody(f, m, mv, fs, key, prevMf, fwd) {
  const fx = ctx.fx, rush = f.state === 'rushing', at = f.state === 'attack'; if (!m.visible || (!rush && !(at && fs))) return;
  const s0 = at ? fs[0] : 0, a0 = at ? fs[1] : 0, u = rush ? 1 : Math.min(1, f.mf / Math.max(1, s0)); if (at && f.mf > s0 + a0 + 5) return;
  const limbs = rush || mv.rush ? (rush && f.rushScript && f.rushScript.kicks ? ['handR', 'handL', 'ftR'] : ['handR', 'handL']) : [mv.limb === 'ftR' || mv.limb === 'handL' ? mv.limb : 'handR'];
  for (const l of limbs) {
    const p = limbPos(m, l, _k1), hot = at && f.mf >= s0 || rush; fx.bead('kb' + key + l, p, KANI_BLUE, (hot ? .085 : .02 + .055 * u));
    if (!hot) { fx.converge(p, Math.random() < .2 ? '#5aa8ff' : KANI_BLUE, 2, .7 * (1.2 - u), .2, .05); continue; }
    for (let n = 0; n < 4; n++) fx.add.spawn(_k2.copy(p).addScaledVector(fwd, -Math.random() * .25), new THREE.Vector3(-fwd.x * 1.6 + (Math.random() - .5) * 1.6, .5 + Math.random() * 1.4, -fwd.z * 1.6 + (Math.random() - .5) * 1.6), new THREE.Color(n % 4 ? KANI_BLUE : '#4a9cff'), .07 + Math.random() * .07, .26, 0, 3);
  }
  if (at && !mv.rush && !mv.proj && prevMf < s0 && f.mf >= s0) {   // the Kani leaves the fist whether or not anybody is standing there
    const p = limbPos(m, limbs[0], _k1).addScaledVector(fwd, .25); fx.flash(p, '#1c62ff', .34 * mv.kaniFx, .1); fx.ring(p, KANI_BLUE, .9 * mv.kaniFx, .2, fwd); fx.light(p, '#2a6cff', 12, .16);
    for (let n = 0; n < 26; n++) { const v = 4 + Math.random() * 6; fx.add.spawn(p, new THREE.Vector3(fwd.x * v + (Math.random() - .5) * 3, (Math.random() - .4) * 3, fwd.z * v + (Math.random() - .5) * 3), new THREE.Color(n % 4 ? KANI_BLUE : '#4a9cff'), .06 + Math.random() * .08, .3, 0, 4); }
  }
}
function refFX(f, m, mv, fs, s, key, prevMf) {
  const fx = ctx.fx, o = ctx.sim.f(1 - f.side), fwd = _r1.set(Math.sin(f.yaw), 0, Math.cos(f.yaw));
  // Miwa's Spirit-Blade: the sword itself carries the Kani for as long as it lasts
  if (f.buffs.some(b => b.def && b.def.cutShots)) { const rig = m.userData.rig, w = rig.weapons && rig.weapons[0]; if (w && w.userData.tip && m.visible) { w.getWorldPosition(_a); w.localToWorld(_b.copy(w.userData.tip)); fx.sheen('sb' + key, _a, _b, '#e4f2ff'); } }
  if (mv && mv.kaniFx) kaniBody(f, m, mv, fs, key, prevMf, fwd);
  if (!mv || f.state !== 'attack' || !fs) return;
  const [s0, a0, r0] = fs, u = Math.min(1, f.mf / Math.max(1, s0)), on = f.mf >= s0 && f.mf <= s0 + a0;
  if (mv.fingertip && f.mf < s0) {   // a small hard point that gathers, not a glowing fist
    const p = tipOf(m, s, mv.tipAt, f, _r2), big = mv.tipAt === 'blade' ? .07 : mv.burst ? .022 + .022 * u * u : .02 + .03 * u;
    fx.bead('tip' + key, p, mv.fingertip, big); if (Math.random() < .5 + u * .4) fx.converge(p, mv.fingertip, 2, .35 + (1 - u) * .4, .22, .035);
  }
  if (mv.ward && mv.ward.kind === 'grace') { const k = f.mf < s0 ? u : f.mf <= s0 + a0 ? 1 : Math.max(0, 1 - (f.mf - s0 - a0) / Math.max(1, r0 * .6)); if (k > .02) fx.dome('ward' + key, _r2.set(f.x, f.y + f.H * .5, f.z), mv.ward.color, 1.45, k); }
  if (mv.ward && mv.ward.kind === 'void') { const k = f.mf < s0 ? u * u : f.mf <= s0 + a0 ? 1 : Math.max(0, 1 - (f.mf - s0 - a0) / Math.max(1, r0 * .6)); if (k > .02) fx.giantGrow('ward' + key, _r2.set(f.x + fwd.x * 1.15, f.y + f.H * .55, f.z + fwd.z * 1.15), 'voidCalamity', .85 * k); }
  if (mv.hair) {
    const k = f.mf < s0 ? Math.pow(u, 1.6) : on ? 1 : Math.max(0, 1 - (f.mf - s0 - a0) / Math.max(1, r0 * .75)), B = m.userData.glb && m.userData.glb.B, look = lookFor(f.id);
    if (k > .03) { const rt = _r2; if (B && B.head) B.head.getWorldPosition(rt); else rt.set(f.x, f.y + f.H * .9, f.z); rt.y += .06; rt.addScaledVector(fwd, -.05);
      const reach = (mv.reach || 2.9) * 1.0, d = Math.min(reach, Math.hypot(o.x - f.x, o.z - f.z)); const tip = _r3.set(f.x + fwd.x * d, o.y + o.H * .6, f.z + fwd.z * d);
      const held = mv.hair === 'bind' && f.hitCount > 0; fx.hair('hair' + key, rt, tip, held ? Math.max(k, f.mf < s0 + a0 + 12 ? 1 : k) : k, mv.hair === 'bind' && !held ? 'strike' : mv.hair, (look.hair && look.hair.color) || '#2a1a22', fwd); }
  }
  if (mv.vfx === 'combust' && f.mf < s0 && Math.hypot(o.x - f.x, o.z - f.z) <= mv.crush.range) fx.swellRock('swell' + key, _r2.set(o.x - fwd.z * .75, .75 + Math.sin(ctx.time * 5) * .04, o.z + fwd.x * .75), .12 + .5 * u * u, u);
  if (mv.orb && mv.orb.overhead && f.mf < s0) { const R = mv.orb.heights * f.H / 2; fx.giantGrow('grow' + key, _r2.set(f.x, R + f.H + 1.2, f.z), mv.orb.kind, R * (1 - (1 - u) ** 2), mv.orb.color); }
  if (mv.orb && mv.orb.kind === 'blackSun') { if (f.mf < s0 && u > .08) {   // Black Sun: a great loose fire pressed down into something you could hold
const g = (u - .08) / .92, R = mv.orb.radius, big = R + .75 * (1 - g) ** 1.4, drop = Math.max(0, (g - .8) / .2) ** 2, c = _r2.set(f.x + fwd.x * (R + .5) * drop, (f.y + f.H + .25 + big * 1.1) * (1 - drop) + Math.max(R * .8, f.H * .6) * drop, f.z + fwd.z * (R + .5) * drop); fx.giantGrow('grow' + key, c, 'blackSun', big * Math.min(1, g * 7)); if (f.mf % 3 === 0) fx.converge(c, g > .6 ? '#e8ccff' : '#a63cff', 12, 1.6 + 1.8 * (1 - g), .35, .08); } }
  else if (mv.orb && !mv.orb.overhead && f.mf < s0 && u > .72) { const u2 = (u - .72) / .28; fx.giantGrow('grow' + key, _r2.set(f.x + fwd.x * (mv.orb.radius + .5) * u, Math.max(mv.orb.radius * .8, f.H * .6), f.z + fwd.z * (mv.orb.radius + .5) * u), mv.orb.kind, mv.orb.radius * u2 * (2 - u2)); }
  if (mv.flame) {   // Vasta, Flame Sword: fire runs out of his hand into a blade, stretches as it swings, and burns away
    const F = mv.flame, down = F.plane === 'down', form = Math.min(1, f.mf / (s0 * .55)), st = s0 - (down ? 5 : 3), q = Math.max(0, Math.min(1, (f.mf - st) / (a0 * .7 + s0 - st))), gone = Math.max(0, (f.mf - s0 - a0) / Math.max(1, r0 * .55)), hand = limbPos(m, 'handR', _r2).clone(), ez = x => x * x * (3 - 2 * x);
    if (gone < 1) {
      const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(fwd.z, 0, -fwd.x), grow = down ? Math.max(ez(Math.max(0, Math.min(1, (f.mf - s0 * .5) / (s0 * .42)))), q) : ez(Math.min(1, q * 1.5)), L = F.from + (F.to - F.from) * grow;
      const aim = e => down ? new THREE.Vector3().addScaledVector(fwd, Math.cos(2.0 - 2.12 * e)).addScaledVector(up, Math.sin(2.0 - 2.12 * e)) : new THREE.Vector3().addScaledVector(fwd, Math.cos(-2.1 + 3.5 * e)).addScaledVector(side, Math.sin(-2.1 + 3.5 * e)).addScaledVector(up, .55 - .75 * e);
      const e = ez(q); fx.flameSword('sword' + key, hand, aim(e), L, form, gone, 1, ctx.camera);
      if (q > .04 && q < 1) for (let n = 1; n < 6; n++) { const e2 = e - n * .075; if (e2 < 0) break; fx.flameSword('sword' + key + n, hand, aim(e2), L * (1 - n * .015), 1, .12 * n, .5 - n * .08, ctx.camera); }
      const d = aim(e).normalize(); for (let n = 0; n < (q > 0 ? 7 : 3); n++) { const w = Math.random() * L * form; fx.add.spawn(_r3.copy(hand).addScaledVector(d, w), new THREE.Vector3((Math.random() - .5) * 1.4, .8 + Math.random() * 1.8, (Math.random() - .5) * 1.4), new THREE.Color(n % 3 ? '#b43cff' : '#f0d0ff'), .05 + Math.random() * .07, .45, -1, 1.5); }
      if (prevMf !== f.mf && f.mf % 4 === 0) fx.light(_r3.copy(hand).addScaledVector(d, L * .5), '#b45aff', down ? 40 : 20, .14);
      if (prevMf < s0 + 3 && f.mf >= s0 + 3 && down) { for (let w = 1.2; w < L; w += 1.1) { const x = f.x + fwd.x * w, z = f.z + fwd.z * w; fx.embers(_r3.set(x, .1, z), .5, '#b45aff', 12, 3.4); if (ctx.destruction) ctx.destruction.scorch(x, z, .8, '#a63cff'); } fx.flash(_r3.set(f.x + fwd.x * L * .6, .4, f.z + fwd.z * L * .6), '#d9a6ff', 2.2, .16); ctx.camShake = Math.max(ctx.camShake || 0, .16); ctx.audio && ctx.audio.play('heavy', 1, .55); }
    }
  }
  if (mv.sliceFx && f.mf >= s0 && prevMf !== f.mf && (f.mf - s0) % mv.volley.every === 0 && (f.mf - s0) / mv.volley.every < mv.volley.count) { const n = (f.mf - s0) / mv.volley.every; fx.slashArc(_r2.set(f.x + fwd.x * .6, f.y + f.H * (.5 + (n % 2) * .14), f.z + fwd.z * .6), f.yaw, '#3a8cff', .85, [-.75, .7, -.15, 1.15][n % 4], .2); }
}
// Semuda's Glass Stare: the whole body turns to clear glass and stops where it is (the rigged models never showed it before)
let _glassMat = null;
function setGlass(m, on) {
  const G = m.userData.glb; if (!G || !G.g) return;
  if (!_glassMat) { _glassMat = new THREE.MeshStandardMaterial({ color: '#d4f1ff', metalness: .25, roughness: .06, transparent: true, opacity: .72, emissive: '#4f8ea8', emissiveIntensity: .28, envMapIntensity: 2.4 }); _glassMat.name = 'CW_Glass'; }
  if (on) { G.g.traverse(x => { if (x.isMesh && !x.userData.unglass) { x.userData.unglass = x.material; x.material = _glassMat; } }); m.userData.glassOn = G; }
  else if (m.userData.glassOn) { m.userData.glassOn.g.traverse(x => { if (x.userData.unglass) { x.material = x.userData.unglass; delete x.userData.unglass; } }); m.userData.glassOn = null; }
}
// Afterimages: pooled translucent copies of the fighter frozen in its current pose
// ------------------------------------------------------------------ v1.28 Kekkushin: Malice Swarm (visuals + sound)
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// A low, layered laugh synthesized on the fly (no voice asset yet - Amber / Aaron approve the final audio). Follows the
// game's mute and volume; panned to where the laughing body is.
function laugh(x, vol = 1, pitch = 1, len = 1) {
  const A = ctx && ctx.audio; if (!A || A.mute || !(A.vol > 0)) return;
  try {
    const ac = ctx.ac || (ctx.ac = new (window.AudioContext || window.webkitAudioContext)()); if (ac.state === 'suspended') ac.resume();
    const out = ac.createGain(); out.gain.value = Math.min(1, A.vol * vol * .55);
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null; if (pan) { pan.pan.value = Math.max(-.9, Math.min(.9, ((x - ctx.camLook.x) || 0) / 5)); out.connect(pan).connect(ac.destination); } else out.connect(ac.destination);
    const n = Math.round(4 + len * 2), t0 = ac.currentTime + .02;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (.16 + .03 * Math.random()) * (1 + len * .15), f0 = (128 - i * 6) * pitch;
      for (const det of [1, 1.012]) {
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * det * 1.25, t); o.frequency.exponentialRampToValueAtTime(f0 * det * .8, t + .13);
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620 * pitch; bp.Q.value = 2.2;
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 / (1 + i * .12), t + .025); g.gain.exponentialRampToValueAtTime(.001, t + .14);
        o.connect(bp).connect(g).connect(out); o.start(t); o.stop(t + .16);
      }
    }
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (n * .25 + 1) * 1000);
  } catch (e) {}
}
// the tell: shadows drift in toward the Kekkushin while it stands still
function swarmPull(f, secs) {
  const fx = ctx.fx; if (!fx) return;
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, r = 2.2 + Math.random() * 1.6, y = .1 + Math.random() * f.H;
    const p = _a.set(f.x + Math.sin(a) * r, y, f.z + Math.cos(a) * r), v = _b.set(-Math.sin(a) * r / secs, (f.H * .5 - y) / secs * .4, -Math.cos(a) * r / secs);
    fx.add.spawn(p, v, new THREE.Color(i % 3 ? '#0a0410' : '#3a1a5a'), .16 + Math.random() * .12, secs * (.85 + Math.random() * .2));
  }
}
// v1.52.8 Akila hangs around the Badge Trials (Aaron and Amber, Dec 28 2026: "put Akila in random ass places: sleeping, reading manga or snacking, only
// in places related to Badge Trials and only when he's not a fighting character or opponent"). Every fight there picks a spot and something to do.
// He sits outside the fight; nothing touches him and nothing in the fight interests him.
const SIT = (o = {}) => ({ hy: -.83, hz: 0, hx: 0, hips: [-.2, 0, 0], spine: [.02, 0, 0], chest: [.06, 0, 0], neck: [.1, 0, 0], head: [.18, 0, 0], uaL: [-.75, 0, .22], faL: [-1.25, .25, 0], handL: [0, 0, 0], uaR: [-.75, 0, -.22], faR: [-1.25, -.25, 0], handR: [0, 0, 0], thL: [-1.95, .1, .16], shL: [1.95, 0, 0], ftL: [.1, 0, 0], thR: [-1.5, -.1, -.2], shR: [.7, 0, 0], ftR: [-.1, 0, 0], ...o });
const LIE = (o = {}) => ({ hy: 0, hz: 0, hx: 0, hips: [0, 0, 0], spine: [.04, 0, 0], chest: [.06, 0, 0], neck: [.16, -.15, 0], head: [.16, -.5, .1], uaL: [-.3, -1.15, .25], faL: [-1.5, 0, 0], handL: [0, 0, 0], uaR: [.95, 0, -.7], faR: [-.15, 0, 0], handR: [0, 0, 0], thL: [-.95, .05, .1], shL: [1.65, 0, 0], ftL: [.35, 0, 0], thR: [.0, 0, -.12], shR: [.12, 0, 0], ftR: [.45, 0, 0], ...o });
const SEAT = o => SIT({ thL: [-1.52, .1, .14], shL: [1.42, 0, 0], ftL: [.12, 0, 0], thR: [-1.52, -.1, -.14], shR: [1.42, 0, 0], ftR: [.12, 0, 0], ...o });
const READ = { uaL: [-.95, 0, .16], faL: [-1.35, .3, 0], uaR: [-.95, 0, -.16], faR: [-1.35, -.3, 0], head: [.22, 0, 0] }, SNACK = { uaR: [-1.2, .55, .6], faR: [-1.72, 0, 0], uaL: [-.32, 0, .16], faL: [-.72, .35, 0], head: [.04, .12, 0] };
const HANG = { thR: [.35, 0, -.62], shR: [1.25, 0, 0], ftR: [.55, 0, 0], thL: [-.12, 0, .04], shL: [.25, 0, 0], uaR: [1.0, 0, -.62], faR: [-.12, 0, 0] };   // asleep on a limb: one arm and one leg over the side
const LOITER = { sleep: LIE(), chill: LIE({ neck: [.24, -.25, 0], head: [.26, -.75, .05], thR: [-.12, -.1, -.1], shR: [.2, 0, 0] }) };
const BENCH = .44, LIMB = 2.32;
// on: 'bench', 'tree' (its own old tree with one low limb), 'rail' (the banister by the audience, top at y), 'ground'
const CAMEO_SPOTS = {
  moonlitRuins: [{ on: 'bench', x: -.4, z: -8.8 }, { on: 'tree', x: -.3, z: -10.6 }, { on: 'ground', x: 1.6, z: -9.1 }],
  southernRidge: [{ on: 'tree', x: .2, z: -10.6 }, { on: 'bench', x: -1.6, z: -10 }, { on: 'ground', x: 1.4, z: -9.1 }],
  stoneCorridor: [{ on: 'bench', x: -1.8, z: -9.8 }, { on: 'bench', x: 1.6, z: -9.6 }, { on: 'ground', x: 0, z: -9.1 }],
  terraPlaza: [{ on: 'bench', x: 1.5, z: -9.8 }, { on: 'bench', x: -1.7, z: -10 }],
  // v1.53.3 (Amber: "he shouldn't be in the ring"): up on the banister in front of the audience (stage3d.js builds it)
  badgeTrials: [[-3.4], [-1.2], [1.5], [3.6]].map(([x]) => ({ on: 'rail', x, z: -Math.sqrt(17.5 ** 2 - x * x), y: .5 })),
  finalArena: [[-2.6], [-.9], [1.1], [2.7]].map(([x]) => ({ on: 'rail', x, z: -Math.sqrt(12.2 ** 2 - x * x), y: .63 }))
};
// where a stage break can carry a Badge Trials fight (never Valore Nightmare Forest)
const CAMEO_AFTER = {
  stoneRuins: [{ on: 'bench', x: -1.4, z: -9.8 }, { on: 'bench', x: 1.6, z: -10 }, { on: 'ground', x: .4, z: -9.1 }],
  hall: [{ on: 'bench', x: 1.5, z: -9.8 }, { on: 'ground', x: -1.2, z: -9.1 }],
  academy: [{ on: 'bench', x: -1.5, z: -9.8 }, { on: 'ground', x: 1.4, z: -9.1 }]
};
let lastCameo = '';
function pickCameo(C, stage, after, not) {
  if (C.on) return C; const L = CAMEO_SPOTS[stage] || (after && CAMEO_AFTER[stage]); if (!L) return null; let c = null, key = '';
  for (let n = 0; n < 30; n++) { const q = L[Math.random() * L.length | 0], r = Math.random(), doing = r < .34 ? 'sleep' : r < .67 ? 'read' : 'snack'; c = { ...C, ...q, doing }; key = q.on + q.x + doing; if (key !== lastCameo && doing !== not) break; }   // never the same thing twice in a row
  lastCameo = key; return c;
}
// a tube that narrows along its length, for a trunk and its limb
function taperTube(pts, r0, r1, seg, mat) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, 1, 12), P = g.attributes.position, q = new THREE.Vector3(), uv = g.attributes.uv, len = c.getLength();
  for (let i = 0; i <= seg; i++) { const k = i / seg, r = r0 + (r1 - r0) * Math.pow(k, .8); c.getPointAt(k, q); for (let j = 0; j <= 12; j++) { const n = i * 13 + j, th = j / 12 * Math.PI * 2, w = r * (1 + Math.sin(th * 3 + i * .7) * .05 + Math.sin(th * 5 + i * .3) * .03); P.setXYZ(n, q.x + (P.getX(n) - q.x) * w, q.y + (P.getY(n) - q.y) * w, q.z + (P.getZ(n) - q.z) * w); uv.setXY(n, j / 12 * 2, k * len * .35); } }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
function napTree(c, C) {
  let bark = null; c.scene.traverse(o => { if (!bark && o.isMesh && o.geometry && o.geometry.type === 'CylinderGeometry' && o.material && o.material.map && (o.geometry.parameters.height || 0) > 10 && (o.geometry.parameters.radiusBottom || 9) < 3 && o.material.side !== THREE.BackSide) bark = o.material; });
  const mat = bark ? bark.clone() : new THREE.MeshStandardMaterial({ color: '#3a3230', roughness: .95 }), T = new THREE.Group(), y = LIMB - .2;
  T.add(taperTube([[-1.75, -.3, -.3], [-1.7, 1, -.25], [-1.95, 2.6, -.35], [-1.7, 5, -.5], [-2.1, 9, -.7], [-1.8, 15, -.9]], .62, .3, 40, mat));
  T.add(taperTube([[-1.85, 1.75, -.3], [-1.35, y - .12, -.1], [-.7, y, 0], [.1, y, 0], [.8, y + .03, 0], [1.4, y + .3, -.05], [1.9, y + .8, -.2]], .3, .06, 30, mat), taperTube([[-1.8, 1.35, -.3], [-1.45, 1.8, -.16], [-.95, y - .06, -.04], [-.5, y - .02, 0]], .44, .16, 14, mat));
  T.add(taperTube([[.85, y + .05, 0], [1.2, y - .1, .15], [1.75, y - .05, .3]], .1, .03, 10, mat), taperTube([[-2, 3.6, -.4], [-2.8, 4.3, -.2], [-3.6, 5.6, -.4]], .22, .05, 14, mat), taperTube([[-1.75, 4.6, -.5], [-1, 5.6, -.6], [.2, 6.3, -.9]], .2, .05, 14, mat));
  for (const [a, r] of [[.3, 1], [1.5, 1.2], [2.6, 1], [4.4, 1.1]]) T.add(taperTube([[-1.75, .5, -.3], [-1.75 + Math.cos(a) * .7, .12, -.3 + Math.sin(a) * .7], [-1.75 + Math.cos(a) * 1.3 * r, -.12, -.3 + Math.sin(a) * 1.3 * r]], .26, .07, 10, mat));
  T.position.set(C.x, 0, C.z); return T;
}
// v1.52.8 (Amber: "when you stage break, Akila should be doing a different activity in the new area")
function moveCameo(c) {
  const Q = c.cameo; if (!c.cfg.cameo) return; c.cameo = null; c.cameoN = (c.cameoN || 0) + 1;
  if (Q) { const G = [Q.m, Q.bench, Q.bub, Q.manga, Q.bite, Q.side]; for (const g of G) { c.scene.remove(g); if (g !== Q.m) g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } }
  addCameo(c, c.cfg.cameo.on ? { id: c.cfg.cameo.id } : c.cfg.cameo, Q ? Q.doing : c.cameoDid);
}
function addCameo(c, C0, not) {
  const place = c.stageId || (c.cfg.stage && c.cfg.stage.id), C = pickCameo(C0, place, !!CAMEO_SPOTS[c.cfg.stage && c.cfg.stage.id], not); if (!C) return; c.cameoDid = C.doing; const turn = c.cameoN || 0; const day = /terraPlaza|badgeTrials|finalArena|academy/.test(place), dark = /stoneCorridor|hall/.test(place); const id = C.id, e = glbEntry(id); if (!e) return; const doing = C.doing || 'sleep', lie = doing === 'sleep', top = C.on === 'tree' ? LIMB : C.on === 'ground' ? 0 : C.on === 'rail' ? C.y : BENCH;
  loadGLB(id, e, 3).then(g => {
    if (ctx !== c || !g || turn !== (c.cameoN || 0)) return; const m = buildFighterModel(id); attachGLB(m, g, e, (lookFor(id).h || 135) / 100); hideRigBody(m); for (const w of m.userData.rig.weapons || []) w.visible = false;
    m.position.set(C.x, 0, C.z); m.rotation.y = C.yaw ?? Math.atan2(-C.x, -C.z); m.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    const mat = (col, r = .8) => new THREE.MeshStandardMaterial({ color: col, roughness: r }), box = (w, h, d, col) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col)); b.castShadow = true; return b; };
    // v1.52.6 (Amber: "a stone bench to match the aesthetic"): weathered slab on two blocks
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const k = cv.getContext('2d'); k.fillStyle = '#8d8b86'; k.fillRect(0, 0, 128, 128); let h = 7; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const v = 95 + rnd() * 95 | 0; k.fillStyle = `rgba(${v},${v - 2},${v - 8},.35)`; const r = 1 + rnd() * 5; k.fillRect(rnd() * 128, rnd() * 128, r, r * .7); } for (let i = 0; i < 14; i++) { k.fillStyle = 'rgba(70,88,58,.22)'; k.beginPath(); k.arc(rnd() * 128, rnd() * 128, 4 + rnd() * 10, 0, 7); k.fill(); } k.strokeStyle = 'rgba(38,36,36,.75)'; k.lineWidth = 1.2; for (let i = 0; i < 4; i++) { let x = rnd() * 128, y = 0; k.beginPath(); k.moveTo(x, y); while (y < 128) { x += (rnd() - .5) * 22; y += 8 + rnd() * 14; k.lineTo(x, y); if (rnd() < .18) break; } k.stroke(); } }
    const stoneT = new THREE.CanvasTexture(cv); stoneT.colorSpace = THREE.SRGBColorSpace; stoneT.wrapS = stoneT.wrapT = THREE.RepeatWrapping; const stone = new THREE.MeshStandardMaterial({ map: stoneT, color: day ? '#e6dfd0' : '#8f8779', bumpMap: stoneT, bumpScale: 1.5, roughness: .95, emissiveMap: stoneT, emissive: '#ffffff', emissiveIntensity: dark ? .12 : .04 }), block = (w, h, d, x, y, z, r) => { const g = new THREE.BoxGeometry(w, h, d, 6, 1, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = Math.sin(P.getX(i) * 31 + P.getZ(i) * 47 + P.getY(i) * 19 + x * 7) * .008; P.setXYZ(i, P.getX(i) + q, P.getY(i) + (P.getY(i) > 0 && h < .2 ? 0 : q), P.getZ(i) - q); } { const N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const ax = Math.abs(N.getX(i)) > .5, ay = Math.abs(N.getY(i)) > .5; U.setXY(i, .5 + (ax ? P.getZ(i) : P.getX(i)) * 1.1 + x, .5 + (ay ? P.getZ(i) : P.getY(i)) * 1.1); } } g.computeVertexNormals(); const m = new THREE.Mesh(g, stone); m.position.set(x, y, z); m.rotation.y = r || 0; m.castShadow = m.receiveShadow = true; return m; };
    let bench = new THREE.Group(); bench.position.set(C.x, 0, C.z);
    if (C.on === 'tree') bench = napTree(c, C);
    // v1.53.2 (Amber: "it doesn't look like a bench... the top slab should be on top of legs, like a normal bench"): built like the wooden one, in stone
    else if (C.on === 'bench') { bench.add(block(1.8, .085, .5, 0, BENCH - .0425, 0)); for (const q of [-1, 1]) { bench.add(block(.1, BENCH - .085, .1, q * .74, (BENCH - .085) / 2, .17), block(.1, BENCH - .085, .1, q * .74, (BENCH - .085) / 2, -.17), block(.07, .06, .3, q * .74, .15, 0)); } bench.add(block(1.42, .055, .055, 0, .15, 0)); }
    // his manga, and the brownies he is never without (Mission 22)
    const manga = new THREE.Group(); for (const s of [-1, 1]) { const cov = box(.115, .165, .006, '#c22a34'), pg = box(.108, .158, .01, '#efe8d8'); pg.position.z = .007; const half = new THREE.Group(); cov.position.x = pg.position.x = s * .058; half.add(cov, pg); half.rotation.y = -s * .42; manga.add(half); } manga.visible = false;
    const bite = box(.066, .066, .03, '#5a2f1a'); bite.geometry.translate(0, .02, 0); bite.visible = false; const left = []; const side = new THREE.Group();
    if (doing === 'read') { for (let i = 0; i < 5; i++) { const b = box(.13, .022, .18, ['#c22a34', '#2a5ac2', '#e0a92e', '#2f8f5a', '#7a3ab8'][i]); b.position.set((i % 2) * .012, .012 + i * .023, 0); b.rotation.y = (i * 1.7) % .5 - .25; side.add(b); } }
    if (doing === 'snack') { const t = box(.3, .012, .22, '#f0e6d2'); t.position.y = .008; side.add(t); for (const [w, d, x, z] of [[.3, .01, 0, .11], [.3, .01, 0, -.11], [.01, .22, .15, 0], [.01, .22, -.15, 0]]) { const q = box(w, .05, d, '#e8d8bc'); q.position.set(x, .03, z); side.add(q); } const lid = box(.3, .2, .01, '#d9596a'); lid.position.set(0, .13, -.15); lid.rotation.x = -.35; side.add(lid); for (let i = 0; i < 5; i++) { const q = box(.075, .036, .075, i % 2 ? '#4b2716' : '#5a3019'); q.position.set((i % 3 - 1) * .088, .034, (i / 3 | 0) * .09 - .045); side.add(q); left.push(q); } }
    side.position.set(C.x - (C.on === 'tree' ? .36 : .46), top, C.z + (C.on === 'ground' ? .1 : C.on === 'rail' ? 0 : .06)); if (C.on === 'rail') { const a = Math.atan2(-C.x, -C.z); side.position.set(C.x - Math.cos(a) * .44, top, C.z + Math.sin(a) * .44); side.rotation.y = a; }
    const bub = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: .12, transparent: true, opacity: .62, emissive: '#7cc4f0', emissiveIntensity: .55, depthWrite: false })); bub.visible = false; bub.renderOrder = 6;
    c.scene.add(m, bench, bub, manga, bite, side); c.cameo = { m, bench, bub, manga, bite, left, side, on: C.on || 'bench', doing, scene: c.scene, t: C.at ?? Math.random() * 25, face: [], H: (lookFor(id).h || 135) / 100, pose: null };
    m.traverse(o => { if (o.morphTargetDictionary && o.morphTargetDictionary.eyeBlink !== undefined) c.cameo.face.push(o);
      if (o.isMesh && o.material && m.userData.glb.g.getObjectById(o.id)) { const lit = q => { const k = q.clone(); if (k.name === 'CW_Face') {   // lit like the rest of his skin, only the whites of the eyes held down so they don't glow
          k.emissiveMap = k.map; k.emissive.set('#ffffff'); k.emissiveIntensity = dark ? .5 : .22; const hold = v => `{ float w = smoothstep(.45, .8, min(${v}.r, min(${v}.g, ${v}.b))); ${v}.rgb *= 1. - .42 * w; }`;
          k.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + hold('diffuseColor')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + hold('totalEmissiveRadiance')); }; k.customProgramCacheKey = () => 'cameoFace'; return k; } if (k.map && k.emissive && k.name !== 'CW_Face') { k.emissiveMap = k.map; k.emissive.set('#ffffff'); k.emissiveIntensity = dark ? .5 : .22; } return k; }; o.material = Array.isArray(o.material) ? o.material.map(lit) : lit(o.material); } });   // readable by moonlight from the middle of the arena
    // where the tip of his nose is, kept on his head bone, so the bubble stays on it when he nods
    { const F = c.cameo.face[0], hb = m.userData.glb.B.head; m.updateMatrixWorld(true); if (F && hb) { if (F.skeleton) F.skeleton.update(); const fw = new THREE.Vector3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)), v = new THREE.Vector3(), best = new THREE.Vector3(); let d = -1e9; const N = F.geometry.attributes.position.count; for (let i = 0; i < N; i += 2) { F.getVertexPosition(i, v); v.applyMatrix4(F.matrixWorld); const k = v.dot(fw); if (k > d) { d = k; best.copy(v); } } c.cameo.nose = hb.worldToLocal(best.clone()); c.cameo.fwd = hb.worldToLocal(best.clone().addScaledVector(fw, .1)); }
      if (lie) { m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))); m.position.set(C.x + c.cameo.H * .5, top + .035, C.z + .03); if (C.on === 'rail') { const a = Math.atan2(-C.x, -C.z); m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a)); m.position.set(C.x + Math.cos(a) * c.cameo.H * .5, top + .035, C.z - Math.sin(a) * c.cameo.H * .5); } }   // on his back, head on the left
      else m.position.set(C.x, top, C.z + (C.on === 'ground' ? 0 : C.on === 'rail' ? .1 : .06)); }
  }).catch(err => console.warn('[cameo]', err));
}
// v1.53 (Amber: "he's holding those brownies crazy af"): the brownie sits between his thumb and fingertips, and it is the brownie that goes to his mouth
function holdBrownie(Q, B, head, ry, up, reach = 0) {
  const H = B.handR; if (!H || !Q.nose) return; const W = o => o.getWorldPosition(new THREE.Vector3()), f = Q.fing || (Q.fing = (() => { const o = {}; H.traverse(x => { const m = /(Thumb|Index|Middle|Ring|Pinky)([1-4])$/.exec(x.name || ''); if (m) o[m[1] + m[2]] = x; }); return o; })()); if (!f.Index1 || !f.Pinky1 || !f.Thumb3) return;
  const turnW = (o, q) => { const pq = o.parent.getWorldQuaternion(new THREE.Quaternion()), wq = o.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(pq.invert().multiply(q).multiply(wq)); o.updateMatrixWorld(true); };
  const frame = (F, N) => { const y = F.clone().normalize(), z = N.clone().addScaledVector(y, -N.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); };
  const local = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry), w = W(H), F0 = W(f.Middle1).sub(w).normalize(), A0 = W(f.Pinky1).sub(W(f.Index1)); let N0 = new THREE.Vector3().crossVectors(F0, A0).normalize(); if (N0.dot(W(f.Thumb3).sub(w)) < 0) N0.negate();
  const want = frame(local(.42, .85, -.32).lerp(local(.5, .62, .42), 1 - up).lerp(local(-.35, -.8, .45), reach), local(.5, -.1, -.85).lerp(local(.75, .1, -.6), 1 - up).lerp(local(.75, -.3, .1), reach)), aim = () => { const F = W(f.Middle1).sub(W(H)).normalize(), A = W(f.Pinky1).sub(W(f.Index1)); const N = new THREE.Vector3().crossVectors(F, A).normalize(); if (N.dot(W(f.Thumb1).sub(W(H))) < 0) N.negate(); turnW(H, want.clone().multiply(frame(F, N).invert())); };
  aim();
  { const F = W(f.Middle1).sub(W(H)).normalize(), N = new THREE.Vector3(0, 0, 1).applyQuaternion(want), ax = new THREE.Vector3().crossVectors(F, N).normalize(), C = { Index: [.5, .55, .3], Middle: [.55, .6, .3], Ring: [.9, .9, .5], Pinky: [1.05, 1, .5] };
    for (const k in C) C[k].forEach((a, i) => { const o = f[k + (i + 1)]; if (o) turnW(o, new THREE.Quaternion().setFromAxisAngle(ax, a)); }); }
  const tip = () => { const a = W(f.Index4 || f.Index3).add(W(f.Middle4 || f.Middle3)).multiplyScalar(.5), b = W(f.Thumb4 || f.Thumb3); return a.lerp(b, .5); };
  const off = tip().sub(W(H)), mouth = head.localToWorld(Q.nose.clone()).add(local(-.01, -.062, .03)), rest = mouth.clone().add(local(-.07, -.17, .13)), goal = rest.lerp(mouth, up * up * (3 - 2 * up)).lerp(Q.side.localToWorld(new THREE.Vector3(.02, .1, .03)), reach).sub(off), hq = H.getWorldQuaternion(new THREE.Quaternion());
  legIK(B.uaR, B.faR, H, goal, local(-.7, -1, .1)); B.uaR.updateMatrixWorld(true); turnW(H, hq.multiply(H.getWorldQuaternion(new THREE.Quaternion()).invert()));
  Q.bite.position.copy(tip()).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(H.getWorldQuaternion(new THREE.Quaternion()).multiply(hq.clone().invert()).multiply(want)), .016); Q.bite.quaternion.copy(want);
}
const _q1 = new THREE.Vector3(), _q2 = new THREE.Vector3();
function updateCameo(dt) {
  const Q = ctx.cameo; if (!Q || Q.scene !== ctx.scene) return; Q.t += dt; const first = !Q.pose, T = Q.t % 40, sleep = Q.doing === 'sleep', mode = sleep ? (T < 32 ? 'sleep' : 'chill') : Q.doing, rig = Q.m.userData.rig, B = Q.m.userData.glb.B, t = Q.t;
  const base = sleep ? (Q.on === 'tree' ? { ...LOITER[mode], ...HANG } : LOITER[mode]) : (Q.on === 'ground' ? SIT : SEAT)(mode === 'read' ? READ : SNACK), p = JSON.parse(JSON.stringify(base)), br = Math.sin(t * (sleep ? 1.5 : 2.1)); let chew = 0;
  p.chest[0] += br * (sleep ? .06 : .035);
  if (sleep) { p.neck[0] -= br * .03; p.uaL[0] -= br * .08; if (mode === 'chill') p.ftR[0] += Math.sin(t * 5) * .22; else { p.head[2] += Math.sin(t * .55) * .04; if (Q.on === 'tree') { p.shR[0] += Math.sin(t * .9) * .12; p.faR[0] += Math.sin(t * .8 + 1) * .06; } } }
  else if (Q.on !== 'ground') { p.shL[0] += Math.sin(t * 2.2) * .26; p.shR[0] += Math.sin(t * 2.2 + 2.4) * .26; }   // legs swinging
  if (mode === 'read') { const turn = Math.max(0, 1 - Math.abs(t % 4.6 - 4) * 3); p.uaR[2] += turn * .3; p.faR[1] += turn * .5; p.head[1] += Math.sin(t * .9) * .1; }
  if (mode === 'snack') { Q.snT = (Q.snT ?? t % 9) + dt; const meal = Math.PI * 2 / 1.5 * 4 + 2.1, m = Q.snT % meal, r = m < 2.1 ? Math.sin(Math.PI * m / 2.1) : 0, w = m < 2.1 ? 0 : ((m - 2.1) % (Math.PI * 2 / 1.5)) / (Math.PI * 2 / 1.5); chew = m > 2.1 && w > .3 && w < .5 ? 1 : 0; Q.eat = m > 2.1 && w > .52 ? 1 : 0;
    p.spine[1] -= r * .16; p.chest[1] -= r * .16; p.spine[0] += r * .12; p.head[1] -= r * .4; p.head[0] += r * .15 + Math.sin(t * 9) * .025 * Q.eat; p.uaR[0] += .5; p.uaR[1] *= .3; p.uaR[2] = -.1; }
  if (!ctx.net && Math.hypot(Q.bench.position.x, Q.bench.position.z) < 9.4) for (let n = 0; n < 2; n++) { const w = ctx.sim.f(n), bx = Q.bench.position.x, dx = w.x - Math.max(bx - .8, Math.min(bx + .8, w.x)), dz = w.z - Q.bench.position.z, d = Math.hypot(dx, dz), R = .75; if (d < R && d > .001 && w.y < 1.1) { w.x += dx / d * (R - d); w.z += dz / d * (R - d); } }   // people fight around him
  applyPose(rig, p, Q.pose ? Math.min(1, dt * (sleep ? 3 : 5)) : 1); Q.pose = mode; updateGLB(Q.m, {}); Q.m.updateMatrixWorld(true);
  for (const o of Q.face) { const D = o.morphTargetDictionary, I = o.morphTargetInfluences, to = (k, v) => { if (D[k] !== undefined) I[D[k]] += (v - I[D[k]]) * (first ? 1 : Math.min(1, dt * 9)); }; to('eyeBlink', sleep ? 1.12 : t % 3.7 < .14 ? 1 : mode === 'read' ? .35 : .15); to('smile', mode === 'snack' ? .8 : mode === 'read' ? .4 : 0); to('jawOpen', mode === 'sleep' ? Math.max(0, .05 + br * .04) : mode === 'snack' ? .04 + Math.abs(Math.sin(t * 9)) * .25 * (Q.eat || 0) + chew * .34 : 0); }
  const hl = B.handL || rig.handL, hr = B.handR || rig.handR, head = B.head || rig.head, ry = Q.m.rotation.y; _q2.set(Math.sin(ry), 0, Math.cos(ry));
  Q.manga.visible = mode === 'read'; if (Q.manga.visible) { hl.getWorldPosition(Q.manga.position); Q.manga.position.add(hr.getWorldPosition(_q1)).multiplyScalar(.5).addScaledVector(_q2, .05); Q.manga.position.y += .06; Q.manga.rotation.order = 'YXZ'; Q.manga.rotation.set(.55, ry + Math.PI, 0); }
  // (Amber: "the brownie should slowly disappear as he eats it") four bites to a brownie, taken when it is at his mouth; then the next one comes out of the box
  // when it is gone he reaches over for another, and keeps going all round (Amber: "Akila should grab another snack after he finishes")
  Q.bite.visible = false; if (mode === 'snack') {
    const per = Math.PI * 2 / 1.5, REACH = 2.1, meal = per * 4 + REACH; let m = Q.snT % meal, box = Math.floor(Q.snT / meal), got = 1, reach = 0, up = 0, size = 1;   // one snack: reach for it, then four bites
    if (m < REACH) { const u = m / REACH; reach = u < .5 ? THREE.MathUtils.smoothstep(u, 0, .42) : 1 - THREE.MathUtils.smoothstep(u, .58, 1); got = u > .5 ? 1 : 0; size = got; }
    else { const q = m - REACH, n = Math.floor(q / per), w = (q % per) / per, L = [1, .74, .5, .27, 0]; up = THREE.MathUtils.smoothstep(w, .12, .3) * (1 - THREE.MathUtils.smoothstep(w, .52, .72)); size = L[n] + (L[n + 1] - L[n]) * THREE.MathUtils.smoothstep(w, .4, .5); }
    if (Q.left) Q.left.forEach((b, i) => { b.visible = i >= box % 5 + got; });
    holdBrownie(Q, B, head, ry, up, reach); Q.bite.visible = size > .02; Q.bite.scale.set(1, Math.max(.02, size), 1); }
  Q.bub.visible = mode === 'sleep' && T > 1.5;
  if (Q.bub.visible && Q.nose) { const pop = T > 31.4 ? Math.max(0, 1 - (T - 31.4) * 9) : 1, r = (.07 + .14 * (br * .5 + .5) ** 1.2) * pop; Q.bub.position.copy(head.localToWorld(_q1.copy(Q.nose))); _q2.copy(Q.fwd); head.localToWorld(_q2).sub(Q.bub.position).normalize(); Q.bub.position.addScaledVector(_q2, r * .96); Q.bub.scale.set(r * (1 - br * .04), r * (1 + br * .04), r); }   // in, out, and it pops when he stirs
}
function swarmClone(gid) {
  const e = glbEntry(gid), g = e && glbNow(gid, e); if (!g) return null;
  const m = buildFighterModel('kekkushin'); attachGLB(m, g, e, (lookFor('kekkushin').h || 178) / 100); hideRigBody(m);
  m.traverse(o => { if (o.isMesh && o.material && !o.userData.cloneMat) {
    const mk = mt => { const c = mt.clone(); if (c.color) c.color.multiplyScalar(.08); if (c.emissive) { c.emissive.set('#34105e'); c.emissiveIntensity = 1; } if ('emissiveMap' in c) c.emissiveMap = null; c.transparent = false; return c; };
    o.material = Array.isArray(o.material) ? o.material.map(mk) : mk(o.material); o.userData.cloneMat = true; } });
  const hb = m.userData.glb && m.userData.glb.B.head;
  if (hb) { const em = new THREE.MeshBasicMaterial({ color: '#c070ff', toneMapped: false }); const sc = 1 / Math.max(1e-3, hb.getWorldScale(new THREE.Vector3()).x);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.012 * sc, 6, 4), em); e.position.set(sx * .032 * sc, .07 * sc, .085 * sc); hb.add(e); } }
  ctx.scene.add(m); m.visible = false;
  return { m, anim: new AnimGraph(m, 'kekkushin', lookFor('kekkushin')), pf: { id: 'kekkushin', state: 'stand', move: null, moves: { swing: { s: 5, a: 2, r: 6, anim: 'cross' } }, fs: [5, 2, 6], mf: 0, H: 1.78, vx: 0, vz: 0, walk: 0, atkSerial: 0 }, k: 0 };
}
const SWING = ['cross', 'hook', 'roundhouse', 'uppercut', 'jab', 'hook'];
function updateSwarmFX(dt) {
  const { sim, fx } = ctx; if (!ctx.swarmFx) return;
  for (let s = 0; s < 2; s++) {
    const V = ctx.swarmFx[s]; if (!V) continue;
    const sd = sim.sides[s], f = sd.team[sd.active], o = sim.f(1 - s), S = f.state === 'rushing' && f.swarm;
    if (!S && V.end < 0) V.end = 0;   // KO, reset, rematch: the sim ended it - collapse what is on screen
    V.t += dt; if (V.end >= 0) V.end += dt;
    if (!V.clones) V.clones = [1, 2, 3].map(() => swarmClone(glbIdFor('kekkushin')));
    if (S && !REDUCED && (!ctx.camShot || ctx.camShot.type !== 'swarm')) ctx.camShot = { type: 'swarm', side: s, t: Math.min(V.t, 3), dur: 9, cx: V.cx, cz: V.cz };
    let alive = false;
    V.clones.forEach((C, j) => {
      if (!C) return; const k = j + 1, q = V.ring[k];
      const rise = Math.min(1, Math.max(0, (V.t - j * .09) / .28)), sink = V.end >= 0 ? Math.min(1, V.end / .32) : 0;
      const vis = rise > 0 && sink < 1; C.m.visible = vis; if (!vis) { if (sink >= 1 && !C.gone) { C.gone = true; fx.smoke(_a.set(q.x, .15, q.z), '#0a0410', 14); } return; }
      alive = true;
      let x = q.x, z = q.z;
      const mine = S && S.slot === k && S.hitT < 12;
      if (mine) { const ph = S.hitT, l = ph < 5 ? ph / 5 : Math.max(0, 1 - (ph - 5) / 6); x += (o.x - q.x) * l * .55; z += (o.z - q.z) * l * .55;
        if (C.pf.state !== 'attack' || C.lastN !== S.slot + ':' + Math.floor((S.hitT === 0 ? -1 : 0))) { if (C.pf.state !== 'attack') { C.pf.atkSerial++; C.pf.moves.swing.anim = SWING[(C.k++ + j) % SWING.length]; } }
        C.pf.state = 'attack'; C.pf.move = 'swing'; C.pf.mf = ph + 1; }
      else { C.pf.state = 'stand'; C.pf.move = null; C.pf.mf = 0; }
      C.m.position.set(x + Math.sin(V.t * (1.3 + j * .4) + j) * .04, -(1 - rise) * 1.5 - sink * 1.6, z + Math.cos(V.t * (1.1 + j * .3)) * .04);
      C.m.rotation.y = Math.atan2(o.x - x, o.z - z);
      C.m.scale.setScalar(1); C.m.updateMatrixWorld(true);
      C.anim.update(C.pf, dt, () => followWeapons(C.m.userData.rig, C.m.userData.glb.B), C.pf.state === 'stand' ? { rate: .7 + j * .15 } : undefined);
      // the doubles hold their heads at a wrong angle while they wait (the real one does not)
      const hb = C.m.userData.glb && C.m.userData.glb.B.head; if (hb && C.pf.state === 'stand') { hb.rotateZ((j % 2 ? 1 : -1) * (.35 + .12 * Math.sin(V.t * 2 + j))); C.m.updateMatrixWorld(true); }
      if (Math.random() < dt * 5) fx.add.spawn(_a.set(x + (Math.random() - .5) * .5, .05, z + (Math.random() - .5) * .5), _b.set(0, .5 + Math.random() * .4, 0), new THREE.Color('#12061c'), .22, .7);
    });
    // the real one is the one with the light: a ring of its aura at its feet while the doubles are out
    if (S && Math.random() < dt * 3) fx.ring(_a.set(f.x, .03, f.z), f.aura || '#2ad4ff', .9, .4, _b.set(0, 1, 0));
    if (!alive && V.end >= 0 && V.end > .5) { V.clones.forEach(C => C && (C.m.visible = false)); ctx.swarmFx[s] = null; V.clones.forEach(C => C && C.m.parent && C.m.parent.remove(C.m)); }
  }
  // the tell: the real Kekkushin cocks its head while it goes still
  for (let s = 0; s < 2; s++) { const sd = sim.sides[s], f = sd.team[sd.active], mv = f.state === 'attack' && f.moves[f.move];
    if (mv && mv.tell && f.mf < (f.fs ? f.fs[0] : mv.s)) { const m = ctx.models[s][sd.active], hb = m && m.userData.glb && m.userData.glb.B.head; if (hb) { hb.rotateZ(Math.min(1, f.mf / 12) * .55); m.updateMatrixWorld(true); } } }
}
// v1.52.6 Akira's Replace Step (Aaron: "kinda want AkiRa to leave an afterimage when he does it"): his own body, in the pose he left it in,
// stays where he stood and fades out as blue light, with fainter ones along the way to where he turns up
function leaveClone(side, at, to) {
  const sd = ctx.sim.sides[side], f = sd.team[sd.active], src = ctx.models[side][sd.active], G = src && src.userData.glb; if (!G || !G.g) return afterimage(side, at);
  dropClone(side); src.updateMatrixWorld(true); const p = src.getWorldPosition(new THREE.Vector3()), list = [];
  for (let n = 0; n < 4; n++) {
    const c = cloneSkinned(G.g), g = new THREE.Group(), k = n / 4, mats = []; G.g.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.position.sub(p); c.visible = true; g.add(c);
    g.position.set(at.x + (to.x - at.x) * k, at.y + (to.y - at.y) * k, at.z + (to.z - at.z) * k);
    g.traverse(o => { if (!o.isMesh) return; const one = m => { const q = new THREE.MeshStandardMaterial({ map: m.map || null, color: n ? '#3f7dff' : '#ffffff', roughness: .7, emissive: '#1c62ff', emissiveIntensity: n ? .55 : 0, transparent: true, opacity: n ? .34 - n * .06 : 1, alphaTest: m.alphaTest || 0, side: m.side, depthWrite: !n }); mats.push(q); return q; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); o.frustumCulled = false; o.castShadow = false; });
    ctx.scene.add(g); list.push({ g, mats, o0: n ? .34 - n * .06 : 1, life: n ? .3 + n * .05 : .72 });
  }
  (ctx.swaps || (ctx.swaps = {}))[side] = { list, t: 0, H: f.H || 1.75, scene: ctx.scene };
}
function dropClone(side) { const S = ctx.swaps && ctx.swaps[side]; if (!S) return; for (const q of S.list) { S.scene.remove(q.g); q.mats.forEach(m => m.dispose()); } delete ctx.swaps[side]; }
function updateClones(dt) {
  if (!ctx.swaps) return;
  for (const s in ctx.swaps) { const S = ctx.swaps[s]; S.t += dt; if (S.scene !== ctx.scene || S.t > .74) { dropClone(s); continue; }
    S.list.forEach((q, n) => { const u = S.t / q.life; if (u >= 1) { q.g.visible = false; return; }
      const fade = n ? 1 - u : u < .3 ? 1 : 1 - (u - .3) / .7, blue = n ? .55 : Math.min(1, u / .35);   // it holds for a beat, looking just like him, then goes to blue light
      for (const m of q.mats) { m.opacity = q.o0 * fade * (n ? 1 : .85 + .15 * (1 - blue)); if (!n) { m.emissiveIntensity = blue * .8; m.color.setRGB(1 - blue * .7, 1 - blue * .45, 1); m.depthWrite = u < .3; } } });
    const q = S.list[0]; if (S.t > .2 && Math.random() < dt * 40) ctx.fx.sparkle(_a.set(q.g.position.x, q.g.position.y + S.H * (.2 + Math.random() * .7), q.g.position.z), '#2a7cff', 2, .7); }
}
function afterimage(side, at, quiet) {
  if (!ctx) return;
  const sd = ctx.sim.sides[side]; const f = sd.team[sd.active], m = ctx.models[side][sd.active]; if (!m || !m.visible) return;
  const spr = ctx.sprites && ctx.sprites[side][sd.active];
  if (spr && spr.ready && spr.mesh.visible) { // 2.5D: the afterimage is the character's own art, glowing
    const pool = ctx.ghosts[f.id + '#2d'] || (ctx.ghosts[f.id + '#2d'] = []);
    let g = pool.find(x => x.userData.life <= 0);
    if (!g) {
      if (pool.length >= 6) g = pool.reduce((a, b) => a.userData.life < b.userData.life ? a : b);
      else {
        const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
        g = new THREE.Mesh(spr.mesh.geometry, mat); g.rotation.order = 'YXZ'; g.userData.mat = mat; ctx.scene.add(g); pool.push(g);
      }
    }
    g.userData.mat.map = spr.mesh.material.map; g.userData.mat.needsUpdate = true;
    g.userData.mat.color.set((m.userData.rig?.form && m.userData.rig.form.aura) || f.aura).multiplyScalar(1.3);
    g.position.copy(spr.mesh.position); g.rotation.copy(spr.mesh.rotation); g.scale.copy(spr.mesh.scale);
    g.userData.life = .32; g.visible = true;
    return;
  }
  if (m.userData.mesh3dOn) { // 3D body: a glowing copy of the rebuilt mesh frozen in this pose
    const src3 = m.userData.mesh3d; if (!src3) return;
    const pool3 = ctx.ghosts[f.id + '#3d'] || (ctx.ghosts[f.id + '#3d'] = []);
    let g3 = pool3.find(x => x.userData.life <= 0);
    if (!g3) {
      if (pool3.length >= 4) g3 = pool3.reduce((a, b) => a.userData.life < b.userData.life ? a : b);
      else {
        const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        g3 = new THREE.Mesh(new THREE.BufferGeometry(), mat); g3.userData.mat = mat; g3.frustumCulled = false; ctx.scene.add(g3); pool3.push(g3);
      }
    }
    // bake the current skinned pose into world-space positions (cheap enough a few times a second)
    const pos = src3.geometry.attributes.position, n = pos.count;
    let arr = g3.geometry.attributes.position?.array;
    if (!arr || arr.length !== n * 3) { arr = new Float32Array(n * 3); g3.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3)); g3.geometry.setIndex(src3.geometry.index); }
    const v = new THREE.Vector3();
    src3.updateMatrixWorld(true); src3.skeleton.update();
    for (let k = 0; k < n; k++) { src3.getVertexPosition(k, v); v.applyMatrix4(src3.matrixWorld); arr[k * 3] = v.x; arr[k * 3 + 1] = v.y; arr[k * 3 + 2] = v.z; }
    g3.geometry.attributes.position.needsUpdate = true; g3.geometry.computeBoundingSphere();
    g3.userData.mat.color.set((m.userData.rig?.form && m.userData.rig.form.aura) || f.aura).multiplyScalar(1.2);
    g3.userData.life = .32; g3.visible = true;
    return;
  }
  const pool = ctx.ghosts[f.id] || (ctx.ghosts[f.id] = []);
  let g = pool.find(x => x.userData.life <= 0);
  if (!g) {
    if (pool.length >= 5) g = pool.reduce((a, b) => a.userData.life < b.userData.life ? a : b);
    else {
      g = buildFighterModel(modelLookId(f.id, ctx && ctx.cfg.dummyType));
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(f.aura).multiplyScalar(1.6), transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      g.traverse(o => { if (o.isMesh) o.material = mat; }); g.userData.mat = mat; ctx.scene.add(g); pool.push(g);
    }
  }
  const src = m.userData.rig, dst = g.userData.rig;
  for (const k in src.all) dst.all[k].rotation.copy(src.all[k].rotation);
  dst.hips.position.copy(src.hips.position);
  g.position.set(at.x, at.y, at.z); g.rotation.copy(m.rotation); g.scale.copy(m.scale);
  g.userData.mat.color.set((src.form && src.form.aura) || f.aura).multiplyScalar(1.6);
  g.userData.life = .32; g.visible = true;
}
function updateGhosts(dt) {
  for (const id in ctx.ghosts) for (const g of ctx.ghosts[id]) { if (g.userData.life > 0) { g.userData.life -= dt; g.userData.mat.opacity = Math.max(0, g.userData.life / .32) * .45; g.visible = g.userData.life > 0; } }
}

// Facial expression from fight state (expression sheets: neutral, determination, anger, shout, exertion, pain, surprise, worry, smile, confidence)
function exprFor(f, mv, fs) {
  { const q = cineOf(f); if (q === 'panic') return 'surprise'; if (q === 'blown' || q === 'splat' || q === 'crash' || q === 'held') return 'pain'; if (q === 'grab') return f.grabT > 1 ? 'shout' : 'anger'; }
  switch (f.state) {
    case 'ko': case 'down': return f.hp <= 0 ? 'ko' : 'pain';
    case 'victory': return 'smile';
    case 'intro': return 'confident';
    case 'hit': case 'launched': case 'thrown': return f.flash > 3 && f.hitstun > 30 ? 'surprise' : 'pain';
    case 'block': return 'exert';
    case 'charge': return 'exert';
    case 'rushing': case 'throwing': return 'shout';
    case 'attack': {
      if (!mv) return 'anger';
      if (mv.super || mv.buff === 'transform' || mv.beam) return 'shout';
      const active = f.mf >= fs[0] && f.mf <= fs[0] + fs[1];
      if (active) return (mv.pow || 1) >= 1.3 || mv.cost ? 'shout' : 'anger';
      return 'determined';
    }
    case 'getup': return 'exert';
    default: return f.hp / f.maxHp < .25 ? 'concern' : 'determined';
  }
}
function blinkNow(m, f, dt) {
  if (f.state === 'ko' || f.state === 'hit' || f.state === 'attack' || f.state === 'rushing') return false;
  const u = m.userData; u.blinkT = (u.blinkT ?? 1 + Math.random() * 3) - dt;
  if (u.blinkT < -.1) u.blinkT = 2 + Math.random() * 3.5;
  return u.blinkT < 0;
}
const idHash = id => [...id].reduce((a, c) => a + c.charCodeAt(0), 0);

// Transformation visuals follow the sim's buff list (works identically for host, guest and replays).
function formOf(f) {
  if (f.db && f.db.suppress > 0) return null; // Cancel suppresses Kekku states visually too
  let v = null;
  for (const b of f.buffs) { const d = b.def || {}; const vis = d.visual; if (!vis) continue; v = Object.assign({}, v || {}, vis); if (d.scale) v.scale = d.scale; }
  return v;
}
function syncForm(m, f) {
  let v = formOf(f);
  const tb = f.db && f.db.suppress > 0 ? null : f.buffs.find(b => b.id === 'transform');
  let fid = tb && tb.def ? tb.def.form : null;
  // during the transformation build-up the new form flickers in, faster and faster
  const mv = f.state === 'attack' ? f.moves[f.move] : null;
  const nx = f.tfNext;
  if (mv && mv.buff === 'transform' && nx && f.fs && f.mf < f.fs[0]) {   // only before the release frame
    const u = f.mf / f.fs[0];
    if (u > .4 && (u > .9 || Math.floor(f.mf / Math.max(2, Math.round(8 - u * 6))) % 2 === 0)) { v = Object.assign({}, nx.visual || {}, nx.scale ? { scale: nx.scale } : {}); fid = nx.id; }
  }
  const key = (v ? JSON.stringify(v) : '') + '|' + (fid || '');
  if (m.userData.formKey === key) return;
  m.userData.formKey = key;
  if (m.userData.glbBase) {
    // rigged models: a form with its own model swaps bodies; the procedural extras (marks, spikes...) never show on a GLB
    const swapped = setGLBForm(m, fid);
    setFormVisual(m, swapped && v ? Object.assign({}, v, { skin: undefined, hair: undefined }) : v);
    hideRigBody(m);
  } else setFormVisual(m, v);
}
const ghostCache = new Map(), _gp = new THREE.Vector3(), _gq = new THREE.Quaternion(), _gs = new THREE.Vector3();
function ghostModel(id, side) {
  // v1.46.1 a decoy is a copy of the fighter himself, in the pose he left it in (it used to be the plain stand-in body)
  const src = side !== undefined && ctx.models[side] && ctx.models[side][ctx.sim.sides[side].active], G = src && src.userData.glb;
  if (G && G.g) {
    const out = new THREE.Group(), c = cloneSkinned(G.g); src.updateMatrixWorld(true); G.g.matrixWorld.decompose(c.position, c.quaternion, c.scale); src.matrixWorld.decompose(_gp, _gq, _gs);
    c.position.sub(_gp).applyQuaternion(_gq.clone().invert()).divide(_gs); c.quaternion.premultiply(_gq.clone().invert()); c.visible = true; out.add(c); out.scale.copy(_gs);
    c.traverse(o => { if (!o.isMesh) return; const one = m => new THREE.MeshStandardMaterial({ map: m.map || null, color: m.color ? m.color.clone() : '#ffffff', roughness: .8, transparent: true, opacity: .45, emissive: new THREE.Color(lookFor(id).aura), emissiveIntensity: .12 }); o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); o.frustumCulled = false; o.castShadow = false; });
    return out;
  }
  const g = buildFighterModel(id);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(lookFor(id).aura).multiplyScalar(1.4), transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  g.traverse(o => { if (o.isMesh) o.material = mat; });
  return g;
}
// v1.54.3 under Dante's gravity: hips sink with the feet staying put, back bent, head down. Hard for the first second, then struggling upright
const _dgq = new THREE.Quaternion(), _dgp = new THREE.Quaternion(), _dgA = new THREE.Vector3(), _dgL = new THREE.Vector3(), _dgR = new THREE.Vector3(), _dgF = new THREE.Vector3();
function gravityUndo(m) { const K = m.userData.gravKeep; if (!K) return; for (const [b, p, q] of K) { b.position.copy(p); b.quaternion.copy(q); } m.userData.gravKeep = null; }
function gravityPose(f, m) {
  const B = m.userData.glb && m.userData.glb.B; if (!B || !B.hips || !B.spine || !B.thL || !B.ftL || f.state === 'down' || f.state === 'launched' || f.state === 'thrown' || f.state === 'ko') return;
  const keep = m.userData.gravKeep = []; for (const n of ['hips', 'spine', 'chest', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR']) if (B[n]) keep.push([B[n], B[n].position.clone(), B[n].quaternion.clone()]);   // taken back before the next frame is posed (gravityUndo)
  const g = f.db.gravity, k = Math.min(1, (300 - g) / 7) * Math.min(1, g / 14) * (g > 240 ? 1 : .5 + .5 * Math.max(0, (g - 215) / 25)), sh = Math.sin(g * .9) * .012;
  _dgF.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)); _dgA.set(_dgF.z, 0, -_dgF.x); m.updateMatrixWorld(true); B.ftL.getWorldPosition(_dgL); B.ftR.getWorldPosition(_dgR);
  const sink = f.H * .2 * k, p = B.hips.parent, w = B.hips.getWorldPosition(new THREE.Vector3()); w.y -= sink; B.hips.position.copy(p.worldToLocal(w)); B.hips.updateMatrixWorld(true);
  legIK(B.thL, B.shL, B.ftL, _dgL, _dgF); legIK(B.thR, B.shR, B.ftR, _dgR, _dgF);
  for (const [b, a] of [[B.spine, .42], [B.chest, .32], [B.head, .3]]) if (b) { b.parent.getWorldQuaternion(_dgp); b.getWorldQuaternion(_dgq); _dgq.premultiply(new THREE.Quaternion().setFromAxisAngle(_dgA, (a + sh) * k)); b.quaternion.copy(_dgp.invert().multiply(_dgq)); b.updateMatrixWorld(true); }
}
const STATUS_COL = { gravity: '#e0a040', poison: '#6aff4a', fear: '#ff2a2a', slow: '#6ab0ff', confuse: '#ff7ae0', corruption: '#7a2aff', suppress: '#cfe8ff', mark: '#ff4a3a', link: '#ffd24a', gaze: '#c8f0ff', pressure: '#d0a050' };
function statusFX(f, m) {
  const st = f.status; if (!st || Math.random() > .35) return;
  const fx = ctx.fx;
  for (const k of st.split(',')) {
    const c = STATUS_COL[k]; if (!c) continue;
    if (k === 'mark') { if (Math.random() < .3) fx.ring(_c.set(f.x, f.y + f.H * .6, f.z), c, .9, .25); continue; }
    if (k === 'link') { if (Math.random() < .3) fx.sparkle(_c.set(f.x, f.y + f.H * .4, f.z), c, 3, .2); continue; }
    if (k === 'suppress') { if (Math.random() < .25) fx.ring(_c.set(f.x, .05, f.z), c, 1.4, .4, new THREE.Vector3(0, 1, 0)); continue; }
    fx.sparkle(_c.set(f.x, f.y + f.H * (k === 'fear' ? .9 : .5), f.z), c, 2, k === 'poison' ? .8 : k === 'slow' ? -.2 : .5);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Kekkushin (creator-approved training dummy): continuous black steam from the head, both hands, both elbows and both
// feet. Emitters follow the animated skeleton, so the steam trails every movement. Rate is per second (frame-rate safe).
// ---------------------------------------------------------------------------------------------------------------------
const KEKKUSHIN_EMITTERS = [['head', 12, .19, [0, .08, 0]], ['chest', 8, .17], ['handL', 9, .13], ['handR', 9, .13], ['faL', 6, .11], ['faR', 6, .11], ['ftL', 5, .12], ['ftR', 5, .12]];   // v1.18 denser, plus the chest
const _steamCol = new THREE.Color('#030304'), _steamCol2 = new THREE.Color('#111116');   // v1.18 blacker (Aaron: black steam)   // black steam with a smoky edge so it reads on dark stages
// Transformed forms (Overflow, Dark Impulse, Liberation, Chimera... every transformation). Amber, correcting the first
// pass: not a zombie and not a hunch - "beast mode, god mode", Ogre-from-Tekken intensity: they stand TALL and fight like
// they are no longer human. So the pose is pushed bigger, not lower: chest up and out, chin up at the opponent, a slight
// predatory lean from the hips, arms held wide and loaded, a wide braced stance, heavy breathing, and a constant
// barely-held tremor of power. Layered on whatever the fighter is doing, so attacks keep their timing.
const _mp = {};
function beastPose(p, t) {
  for (const k in p) _mp[k] = Array.isArray(p[k]) ? p[k].slice() : p[k];
  const add = (k, i, v) => { if (_mp[k]) _mp[k][i] += v; };
  const br = Math.sin(t * 2.2) * .5 + .5, tr = Math.sin(t * 47) * .012 + Math.sin(t * 61 + 1) * .008;   // breath, tremor
  add('spine', 0, .1 + tr); add('chest', 0, -.08 - br * .05); add('head', 0, -.12 + tr);
  add('uaL', 2, .38); add('uaR', 2, -.38); add('faL', 0, -.22); add('faR', 0, -.22);
  add('thL', 2, .12); add('thR', 2, -.12); add('thL', 0, -.14); add('thR', 0, -.14); add('shL', 0, .22); add('shR', 0, .22);
  if (typeof _mp.hy === 'number') _mp.hy -= .04;
  return _mp;
}
function kekkushinSteam(m, f, dt) {
  const rig = m.userData.rig, fx = ctx.fx; if (!rig || !fx) return;
  const st = m.userData.steam || (m.userData.steam = {}), q = (ctx.cfg.quality || 'high') === 'low' ? .5 : 1;
  for (const [j, rate, size, off] of KEKKUSHIN_EMITTERS) {
    const B = m.userData.glb && m.userData.glb.B, b = (B && B[j]) || rig.all[j]; if (!b) continue;   // v1.18 the model's own bones, so the steam follows the clip
    st[j] = Math.max(0, st[j] || 0) + rate * q * Math.min(.1, Math.max(0, dt));   // the live loop can hand a negative dt on its first frames
    while (st[j] >= 1) {
      st[j] -= 1; b.getWorldPosition(_b); if (off) _b.y += off[1] * f.H;
      _b.x += (Math.random() - .5) * .05; _b.z += (Math.random() - .5) * .05;
      _c.set((Math.random() - .5) * .35 - f.vx * .15, .45 + Math.random() * .45, (Math.random() - .5) * .35 - f.vz * .15);
      fx.norm.spawn(_b, _c, Math.random() < .7 ? _steamCol : _steamCol2, size * (.8 + Math.random() * .5), .75 + Math.random() * .45, -.55, 1.4, 2);
    }
  }
}
// v1.18 (Aaron): black steam rises off anyone in a DARK transformation (an Overflow, Dark ..., ... Black), and off any
// weapon held in ANY transformed state. Normal-blended particles (the old vapor was additive, so a dark colour drew as
// almost nothing). Emitters are the model's own bones, so the steam follows the clip, not the hidden procedural rig.
const DARK_BODY = ['head', 'chest', 'spine', 'uaL', 'uaR', 'faL', 'faR', 'handL', 'handR', 'thL', 'thR'];
function isDarkForm(f) { const t = f.tf; return !!(t && (t.dark || /OVERFLOW|DARK|BLACK/i.test(t.label || ''))); }
function steamPuff(at, f, size, q) {
  _c.set((Math.random() - .5) * .3 - f.vx * .12, .5 + Math.random() * .5, (Math.random() - .5) * .3 - f.vz * .12);
  ctx.fx.norm.spawn(at, _c, Math.random() < .7 ? _steamCol : _steamCol2, size * (.8 + Math.random() * .5) * q, .7 + Math.random() * .5, -.55, 1.4, 2);
}
function transformSteam(m, f, dt) {
  const rig = m.userData.rig, fx = ctx.fx; if (!rig || !fx) return;
  const B = m.userData.glb && m.userData.glb.B, st = m.userData.tfSteam || (m.userData.tfSteam = { body: 0, wep: 0 }), q = (ctx.cfg.quality || 'high') === 'low' ? .6 : 1, k = f.H / 1.78;
  const step = Math.min(.1, Math.max(0, dt));
  if (isDarkForm(f)) {
    st.body += 34 * q * step;
    while (st.body >= 1) { st.body -= 1; const j = DARK_BODY[Math.floor(Math.random() * DARK_BODY.length)], b = (B && B[j]) || rig[j] || rig.all?.[j]; if (!b) continue;
      b.getWorldPosition(_b); _b.x += (Math.random() - .5) * .12 * k; _b.z += (Math.random() - .5) * .12 * k; steamPuff(_b, f, .13 * k, 1); }
  }
  const W = (rig.weapons || []).filter(w => w.visible);
  if (W.length) {
    st.wep += 16 * W.length * q * step;
    while (st.wep >= 1) { st.wep -= 1; const w = W[Math.floor(Math.random() * W.length)]; w.updateMatrixWorld(true);
      const tip = w.userData.tip || _d.set(0, -.6, 0), u = Math.random(); _b.set(tip.x * u, tip.y * u, tip.z * u); w.localToWorld(_b); steamPuff(_b, f, .08 * k, 1); }
  }
}
// ---------------------------------------------------------------------------
// v1.20 TRANSFORMATION SEQUENCES (Amber: "the transformation sequences should take from this"): the page's own panels play
// one after another as big cut-ins over a held fight, the camera works close on the fighter, the darkness builds on the
// body, and the last panel lands on the real transformed model. The fight is held (nothing moves, nothing is decided)
// and resumes exactly where it was; the transformation's own startup runs under the final panel (the opponent is frozen
// by the super freeze for all of it anyway). First time a form appears in a match: the full page (~0.9 s a panel, any
// attack key skips to the reveal); repeats: the reveal panel only. Never online (both sides must stay in lockstep).
let TF_SCENES = null;
fetch(new URL('../assets/transform_scenes/scenes.json', import.meta.url)).then(r => r.ok ? r.json() : null).then(j => { TF_SCENES = j || {}; }).catch(() => { TF_SCENES = {}; });
const tfPanelUrl = (id, i) => new URL(`../assets/transform_scenes/${id}/p${i}.webp`, import.meta.url).href;
function preloadTfScenes(teams) { return;   // v1.20b panels are not shown in the fight (kept in assets/transform_scenes for reference)

  if (!TF_SCENES) return;
  for (const id of teams.flat()) { const k = KITS[id]; if (!k) continue;
    for (const st of (k.transformStages || (k.transform ? [k.transform] : []))) { const sc = TF_SCENES[st.id]; if (sc) for (let i = 1; i <= sc.panels; i++) { const im = new Image(); im.src = tfPanelUrl(st.id, i); } } }
}
// v1.20b animated transformation sequences (Amber: "just animate it" - no manga panels on screen). Aaron's pages set the
// beats, played by the 3D fighter: STIR (head down, the eyes start to glow), BUILD (the form's aura pulls in around the
// body, bolts crackle, the floor cracks, black steam rises off dark forms, the camera rumbles), BURST (the real
// transformation fires and the model changes), REVEAL (the full figure from low, the new form's title). Colours come from
// each form's own kit visual (eyes / aura / vapor); body motion from library clips under the tf_stir / tf_build /
// tf_reveal keys (assets/anim/library.json). The whole sequence the first time a form appears in a match, a short build
// and the burst on repeats. J / K / 1 / 2 / Enter skips to the burst. Online play keeps the plain transformation.
const _tfC = new THREE.Color(), _tfV = new THREE.Vector3();
// v1.25 per-form looks for the sequence, from Aaron's transformation clips: Rai's darkness swallows him (one eye glows
// red first), Dark Impulse burns red-black, Diego's purple storm and glowing blades, Diastre's red veins, burning fists
// and a halo of fire behind him. Colours stay with the kit visuals; these only add the extras.
const TF_STYLE = {
  // v1.28 (Aaron: Diego's transformation is cool, Rai's isn't - and Rai is the lead with two): Overflow 1 is a blue storm
  // (Rai's aura is blue), Dark Impulse the red-and-black one; both get burning fists, lightning striking the body through
  // the build, a halo and a pillar of rings on the reveal
  overflow1: { darken: .45, swirl: '#04122e', swirl2: '#3a8cff', oneEye: true, hands: '#7ac4ff', bolts: '#8ccaff', halo: '#5aa8ff', pillar: '#4a9cff' },
  darkImpulse: { darken: .8, swirl: '#120004', swirl2: '#ff1a2a', oneEye: true, hands: '#ff3a3a', bolts: '#ff2a2a', halo: '#ff2020', pillar: '#ff1a1a', steam: 2 },
  darkEsplanade: { noEyes: true, darken: .55, swirl: '#24103e', swirl2: '#9a5aff', hands: '#b070ff', blades: '#c090ff' },
  liberation: { noEyes: true, darken: 0, swirl: '#3a0004', swirl2: '#ff2a20', hands: '#ff3a20', halo: '#ff3020', flush: '#ff2a10' },
  pitchBlack: { darken: .85, swirl: '#030305', swirl2: '#40404a', noEyes: true },   // v1.28 (Amber): Malachai wears sunglasses - no glowing eyes
  dammoOverflow: { noEyes: true },   // Dammo too
  rogerOverflow: { noEyes: true }, tengOverflow: { noEyes: true }, chimeraForm: { noEyes: true },   // v1.44 their glints sat beside the eyes, not on them: the models' own eyes do it
  elementalBlack: { darken: .7, swirl: '#120a22', swirl2: '#7e43ff', hands: '#b46aff' }
};
// v1.44 (Amber: "Mammon's sword is going through his body"): the captures were made with nothing in the hand, so a long blade swung with the
// wrist passes through the trunk. The blade now turns about the grip until it clears the body (hips to head), eased so it never flicks
const BLADE_CLEAR = { mammon: [.13, .15], dante_aries: [.14, .14] };   // body radius as a share of height: [normal, transformed]
const _bc = { g: new THREE.Vector3(), d: new THREE.Vector3(), d0: new THREE.Vector3(), h: new THREE.Vector3(), n: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Vector3(), o: new THREE.Vector3(), f: new THREE.Vector3(), L: new THREE.Line3(), q: new THREE.Quaternion(), w: new THREE.Quaternion(), pw: new THREE.Quaternion(), id: new THREE.Quaternion() };
function bladeClear(rig, B, f, dt) {
  const w = rig.drawnBlade || (rig.weapons && rig.weapons[0]); if (!w || !w.visible || !w.parent || !B.hips || !B.head) return; const b = _bc, H = f.H || 1.8, R = BLADE_CLEAR[f.id][f.tf && f.transformT ? 1 : 0] * H;
  let len = w.userData.bcLen; if (len === undefined) { w.updateWorldMatrix(true, true); const inv = w.matrixWorld.clone().invert(), bb = new THREE.Box3(); w.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } }); len = w.userData.bcLen = -bb.min.y > bb.max.y ? bb.min.y : bb.max.y; }
  w.updateWorldMatrix(true, false); w.getWorldPosition(b.g); b.p.set(0, len, 0).applyMatrix4(w.matrixWorld); b.d.copy(b.p).sub(b.g); const L = b.d.length(); if (L < .2) return; b.d.divideScalar(L); b.d0.copy(b.d);
  B.hips.getWorldPosition(b.h); B.head.getWorldPosition(b.n); b.L.set(b.h, b.n); b.f.set(Math.sin(f.yaw), 0, Math.cos(f.yaw));
  for (let k = 0; k < 12; k++) {   // the deepest point of the blade each time, pushed straight out of the body
    let best = 0, at = 0; for (let i = 3; i <= 14; i++) { const s = i / 14 * L; b.p.copy(b.g).addScaledVector(b.d, s); b.L.closestPointToPoint(b.p, true, b.c); const lim = R * Math.min(1, .72 + s / (R * 4)), dp = lim - b.p.distanceTo(b.c); if (dp > best) { best = dp; at = s; b.o.copy(b.p).sub(b.c); } }
    if (best < .004) break; b.o.y *= .35; if (b.o.lengthSq() < .0016) b.o.copy(b.f); b.o.normalize().addScaledVector(b.f, .35).normalize();   // straight through the middle: out the front, never the back
    b.d.multiplyScalar(at).addScaledVector(b.o, best * 1.15).normalize();
  }
  const Q = rig.bcQ || (rig.bcQ = new THREE.Quaternion()); b.q.setFromUnitVectors(b.d0, b.d); Q.slerp(b.q, Math.min(1, dt * (b.q.angleTo(b.id) > Q.angleTo(b.id) ? 55 : 14))); if (Q.angleTo(b.id) < .002) return;
  w.getWorldQuaternion(b.w).premultiply(Q); w.parent.getWorldQuaternion(b.pw).invert(); w.quaternion.copy(b.pw.multiply(b.w));
}
const _tfBlack = new THREE.Color('#050307');
function tfTint(m, k, flush) {   // darkens (or flushes red) the base body through the build; restored at the end
  if (!m) return; m.traverse(o => { if (!o.isMesh || !o.material) return; const rig = m.userData.rig; if (rig && (rig.weapons || []).some(w => w === o || w.getObjectById(o.id))) return;
    for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) { if (!mt.color) continue; if (!mt.userData.tf0) mt.userData.tf0 = mt.color.clone();
      mt.color.copy(mt.userData.tf0); if (flush) mt.color.lerp(_tfC.set(flush), k); else mt.color.lerp(_tfBlack, k); } });
}
function tfUntint(m) { if (m) m.traverse(o => { if (o.isMesh && o.material) for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) if (mt.userData.tf0) { mt.color.copy(mt.userData.tf0); delete mt.userData.tf0; } }); }
function startTfScene(e) {
  const c = ctx; if (!c || c.net || !e.id || c.cfg.tfAnim === false) return false;
  const f = c.sim.f(e.s), st = f.tfNext || {}, vis = st.visual || {};
  const seen = (c.tfSeen = c.tfSeen || {}), full = !seen[e.id]; seen[e.id] = true;
  const bd = boardFor(e.id, !full); if (!bd) return false; const T = bd.T, home = c.tfScene ? c.tfScene.home : c.camPos.clone();   // where the fight camera was: it goes back there, so nobody changes sides
     // v1.44 (Amber: a whole sequence) the first time in a match; a short one after that
  c.tfScene = { bd, home, st: TF_STYLE[e.id] || {}, base: c.models[e.s][c.sim.sides[e.s].active], s: e.s, id: e.id, t: 0, T, burst: T.stir + T.build, end: T.stir + T.build + T.reveal, fired: false, roared: false, next: 0, beat: 0, state: T.stir ? 'tf_stir' : 'tf_build',
    eyes: (TF_STYLE[e.id] || {}).noEyes ? null : vis.eyes || null, aura: vis.aura || e.color || f.aura, dark: /OVERFLOW|DARK|BLACK/i.test((e.label || '') + (st.label || '')) || !!vis.vapor };
  if (c.tfc) c.tfc.end(); c.tfc = new TfCine(c, c.tfScene);
  c.camShot = { type: 'tfScene', side: e.s, t: 0, dur: 99 }; c.root.classList.add('cw3d-tfon');
  c.vignette = 1; c.audio.play('charge', 1, .45); c.hud.speed.classList.add('on');
  return true;
}
function tfSceneSkip() { const q = ctx && ctx.tfScene; if (q && q.t < q.burst) q.t = q.burst; }
// two small glints where the eyes are (from the head bone, scaled by the body), brightening through the build
const _tfM = new THREE.Matrix4(), _tfV2 = new THREE.Vector3();
// v1.28 (Amber: "Rai's sword is still floating"): a sheathed sword is placed from the 3D model's own hip joint every frame -
// on the left hip, hilt forward, blade running back along the thigh and a little down - in the model's own frame (up from
// the hips to the head, forward from the toes in the bind pose), so it never drifts off the body or out from the leg
const _shP = new THREE.Vector3(), _shQ = new THREE.Quaternion(), _shQ2 = new THREE.Quaternion(), _shV = new THREE.Vector3(), _shM = new THREE.Matrix4(), _shS = new THREE.Vector3();
function anchorSheaths(m, f) {
  const rig = m.userData.rig, G = m.userData.glb; if (!rig || !rig.sheathed || !rig.sheathed.length || !G || !G.B || !G.B.hips) return;
  let A = G.sheathA;
  if (A === undefined) { A = G.sheathA = null; let mesh = null; G.g.traverse(o => { if (!mesh && o.isSkinnedMesh && o.skeleton.bones.includes(G.B.hips)) mesh = o; });
    if (mesh) { const sk = mesh.skeleton, idx = b => sk.bones.indexOf(b), bw = i => new THREE.Vector3().applyMatrix4(sk.boneInverses[i].clone().invert());
      const hi = idx(G.B.hips), q = new THREE.Quaternion(); sk.boneInverses[hi].clone().invert().decompose(new THREE.Vector3(), q, new THREE.Vector3());
      const up = (G.B.head && idx(G.B.head) >= 0 ? bw(idx(G.B.head)) : new THREE.Vector3(0, 1, 0).add(bw(hi))).sub(bw(hi)).normalize(), fwd = new THREE.Vector3();
      for (const sd of ['Left', 'Right']) { const fi = sk.bones.findIndex(b => new RegExp(sd + 'Foot$', 'i').test(b.name)), ti = sk.bones.findIndex(b => new RegExp(sd + 'ToeBase$', 'i').test(b.name)); if (fi >= 0 && ti >= 0) fwd.add(bw(ti).sub(bw(fi)).normalize()); }
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1); fwd.addScaledVector(up, -fwd.dot(up)).normalize(); const left = new THREE.Vector3().crossVectors(up, fwd).normalize();
      A = G.sheathA = { bindQi: q.invert(), basis: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, fwd)) }; } }
  if (!A) return;
  const hips = G.B.hips; hips.updateWorldMatrix(true, false); hips.getWorldPosition(_shP); hips.getWorldQuaternion(_shQ);
  _shQ.multiply(A.bindQi).multiply(A.basis);   // the hips' frame now, as (left, up, forward)
  const sc = (f.H || 1.78) / 1.78, back = rig.sheathWhere === 'back';
  rig.sheathed.forEach((o, i) => {
    if (!o.parent) return; const side = i ? -1 : 1;
    if (back) _shV.set(-.11 * sc, .5 * sc, -.16 * sc); else _shV.set(side * .165 * sc, .01 * sc, .05 * sc);
    const wp = _shV.applyQuaternion(_shQ).add(_shP);
    // the sheath's blade runs along its own -Y: point it back (and down / across the back)
    const d = back ? new THREE.Vector3(side * .85, -1, -.08) : new THREE.Vector3(side * .1, -.42, -1);
    _shQ2.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); const wq = _shQ.clone().multiply(_shQ2);
    o.getWorldScale(_shS); _shM.compose(wp, wq, _shS); o.parent.updateWorldMatrix(true, false);
    _shM.premultiply(new THREE.Matrix4().copy(o.parent.matrixWorld).invert()); _shM.decompose(o.position, o.quaternion, o.scale);
  });
}
// eye points in the skinned mesh's own space, plus the matrix that takes them into the head joint's frame
function eyePoints(G, hb) {
  let mesh = null; G.g.traverse(o => { if (!mesh && o.isSkinnedMesh && o.skeleton.bones.includes(hb)) mesh = o; }); if (!mesh) return null;
  const sk = mesh.skeleton, hi = sk.bones.indexOf(hb), top = hb.children.find(b => b.isBone && /headtop/i.test(b.name)), ti = sk.bones.indexOf(top); if (hi < 0 || ti < 0) return null;
  // measured in the bind pose's own world (Y up, facing +Z), not the mesh's raw vertex space (some exports store it Z-up)
  const toJoint = sk.boneInverses[hi].clone();   // bind world -> head joint space
  const geo = i => new THREE.Vector3().applyMatrix4(sk.boneInverses[i].clone().invert());
  const head = geo(hi), tp = geo(ti), up = tp.clone().sub(head), L = up.length(); up.normalize();
  // forward = where the toes point in the bind pose (exports differ in which axis is "front")
  const J = rx => sk.bones.findIndex(b => rx.test(b.name)), fwd = new THREE.Vector3();
  for (const sd of ['Left', 'Right']) { const fi = J(new RegExp(sd + 'Foot$', 'i')), oi = J(new RegExp(sd + 'ToeBase$', 'i')); if (fi >= 0 && oi >= 0) fwd.add(geo(oi).sub(geo(fi)).normalize()); }   // both feet: each splays out
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1); fwd.addScaledVector(up, -fwd.dot(up)).normalize();
  const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const at = sx => head.clone().addScaledVector(up, .25 * L).addScaledVector(fwd, .44 * L).addScaledVector(side, sx * .19 * L);
  return { toJoint, head, top: tp, l: at(1), r: at(-1) };
}
function tfEyes(m, f, col, k) {
  const c = ctx; let E = c.tfEyeFx;
  if (!E) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    E = c.tfEyeFx = [0, 1].map(() => { const sp = new THREE.Sprite(mat.clone()); sp.renderOrder = 20; c.scene.add(sp); return sp; }); }
  const B = m && m.userData.glb && m.userData.glb.B, hb = B && B.head; if (!hb || k <= 0) { E.forEach(sp => sp.visible = false); return; }
  // v1.28 (Amber: "the red dots aren't aligned with his eyes"): the eyes are found on the model itself - measured from its own
  // head and head-top joints in the bind pose (eye line ~30% up the head, on the face surface) - then carried by the head
  // joint's live transform, so they follow every nod and turn and each fighter's head size (headScale included)
  const G = m.userData.glb, eye = G.eyePts || (G.eyePts = eyePoints(G, hb));
  if (!eye) { E.forEach(sp => sp.visible = false); return; }
  hb.updateWorldMatrix(true, false); _tfM.multiplyMatrices(hb.matrixWorld, eye.toJoint);
  const L = _tfV.copy(eye.head).applyMatrix4(_tfM).distanceTo(_tfV2.copy(eye.top).applyMatrix4(_tfM));
  E.forEach((sp, i) => { const ki = i && ctx.tfScene && ctx.tfScene.st.oneEye ? Math.max(0, (k - .45) / .55) : k; sp.visible = ki > .02; sp.material.color.set(col); sp.material.opacity = Math.min(1, ki) * (.75 + Math.random() * .2);
    sp.position.copy(i ? eye.l : eye.r).applyMatrix4(_tfM); sp.scale.setScalar(L * (.1 + ki * .07));
    // v1.44 seen from the side, the far eye is behind the nose: its glint goes out instead of floating off the face
    if (ctx.tfc) { _tfV.copy(eye.l).sub(eye.r).transformDirection(_tfM); _tfV2.copy(ctx.camera.position).sub(sp.position).normalize(); const sd = _tfV.dot(_tfV2) * (i ? 1 : -1); sp.material.opacity *= 1 - Math.min(1, Math.max(0, (-sd - .3) / .2)); sp.visible = sp.visible && sp.material.opacity > .02; } });
}
function updateTfScene(dt) {
  const c = ctx, q = c.tfScene; if (!q) return;
  q.t += dt;
  const f = c.sim.f(q.s), m = c.models[q.s][c.sim.sides[q.s].active], fx = c.fx;
  q.beat = q.t < q.T.stir ? 0 : q.t < q.burst ? 1 : 2; q.state = q.beat === 0 ? 'tf_stir' : q.beat === 1 ? 'tf_build' : 'tf_reveal';
  // v1.28 hunch depth: settles into the power-up crouch through the stir, deepens and strains through the build; at the
  // burst it lets go and the reveal plays the new form's fighting stance (no arms in the air)
  q.pu = q.beat === 0 ? .7 * Math.min(1, q.t / Math.max(.2, q.T.stir * .6)) : q.beat === 1 ? (q.T.stir ? .7 : Math.min(.7, (q.t - q.T.stir) * 3)) + .3 * Math.min(1, (q.t - q.T.stir) / Math.max(.1, q.T.build)) : 0;
  if (c.tfc) c.tfc.update(q, dt, f, (m && m.userData.glb && m.userData.glb.B) || {}, m, () => { const G = m && m.userData.glb, hb = G && G.B && G.B.head, E = hb && (G.eyePts || (G.eyePts = eyePoints(G, hb))); if (!E) return null;
    hb.updateWorldMatrix(true, false); _tfM.multiplyMatrices(hb.matrixWorld, E.toJoint); const p = E.l.clone().add(E.r).multiplyScalar(.5).applyMatrix4(_tfM), a = E.head.clone().applyMatrix4(_tfM), u = E.top.clone().applyMatrix4(_tfM).sub(a), L = u.length(); u.normalize(); const fw = p.clone().sub(a).addScaledVector(u, -p.clone().sub(a).dot(u)).normalize(); return { p, u, L, front: fw.dot(c.camera.position.clone().sub(p).normalize()) }; });
  // the surge: snaps in on the burst (.12 s), holds while the power rolls through, then lets go into the stance
  { const r = q.beat === 2 ? q.t - q.burst : -1, hold = q.T.reveal * .5;
    q.surge = r < 0 ? 0 : r < .12 ? r / .12 : r < hold ? 1 : Math.max(0, 1 - (r - hold) / (q.T.reveal * .34)); }
  // v1.28 (Amber: the dots don't line up with transformed Roger's eyes): glints only on the base model during the power-up;
  // once the transformation model shows, its own eyes take over
  if (q.eyes && (q.beat < 2 || !(m.userData.glbForms && m.userData.glbForms[q.id]))) tfEyes(m, f, q.eyes, q.beat === 2 ? 1 : (q.hushed ? 1.2 : c.tfc && c.tfc.L[c.tfc.idx] && c.tfc.L[c.tfc.idx].e) || 0);
  else if (c.tfEyeFx) c.tfEyeFx.forEach(sp => sp.visible = false);
  if (q.beat === 0 && Math.random() < .3) { const a = Math.random() * 6.28; fx.add.spawn(_a.set(f.x + Math.cos(a) * .5, .05, f.z + Math.sin(a) * .5), _b.set(0, .6 + Math.random() * .6, 0), _tfC.set(q.aura), .06, .8, 0, .5); }
  if (q.beat === 1 && !q.fired && q.hushed) c.camShake = 0;   // the held breath: nothing moves
  else if (q.beat === 1 && !q.fired) {
    const u = Math.min(1, (q.t - q.T.stir) / Math.max(.1, q.T.build - (q.T.hush || 0)));
    c.camShake = Math.max(c.camShake, .03 + u * .12); q.next -= dt;
    if (q.next <= 0) { q.next = .05 - u * .025;
      // the aura pulls in: motes start a body-length out and stream into the fighter, rising
      for (let k = 0; k < 3 + u * 6; k++) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * 1.1;
        fx.add.spawn(_a.set(f.x + Math.cos(a) * r, .1 + Math.random() * f.H, f.z + Math.sin(a) * r), _b.set(-Math.cos(a) * r * 1.8, .6 + Math.random() * 1.6, -Math.sin(a) * r * 1.8), _tfC.set(q.aura), .07 + u * .08, .5, 0, .2); }
      const B = m && m.userData.glb && m.userData.glb.B, rig = m && m.userData.rig;
      if (Math.random() < .2 + u * .5) { const j = DARK_BODY[Math.floor(Math.random() * DARK_BODY.length)], bb = (B && B[j]) || (rig && rig[j]);
        if (bb) { bb.getWorldPosition(_b); fx.bolt(_b, _c.set(_b.x + (Math.random() - .5) * 1.6, Math.max(.05, _b.y + (Math.random() - .5) * 1.2), _b.z + (Math.random() - .5) * 1.6), q.aura, .12, .35); } }
      if (Math.random() < .07 + u * .14) fx.crack(_a.set(f.x + (Math.random() - .5) * .8, 0, f.z + (Math.random() - .5) * .8), q.aura, .9 + u * 2.2, .8);
      if (q.dark) for (let k = 0; k < 2; k++) { const j = DARK_BODY[Math.floor(Math.random() * DARK_BODY.length)], bb = (B && B[j]) || (rig && rig[j]); if (bb) { bb.getWorldPosition(_b); steamPuff(_b, f, (.08 + u * .12) * f.H / 1.78, 1); } }
      if (u > .4 && Math.random() < .3) fx.dust(_a.set(f.x, 0, f.z), .3 + u * .5);
      // the storm: wisps spiral round the body and climb (dark smoke for dark forms, the form's colour on top)
      const st = q.st; if (st.swirl) for (let k = 0; k < 2 + u * 4; k++) { const a = Math.random() * 6.28, r = .45 + Math.random() * .7, y = Math.random() * f.H * 1.1;
        _b.set(-Math.sin(a) * (2.2 + u * 2), .8 + Math.random() * 1.4, Math.cos(a) * (2.2 + u * 2));
        if (Math.random() < .6) fx.norm.spawn(_a.set(f.x + Math.cos(a) * r, y, f.z + Math.sin(a) * r), _b, _tfC.set(st.swirl), (.14 + u * .16) * f.H / 1.78, .9, -.3, 1.2, 2);
        else fx.add.spawn(_a.set(f.x + Math.cos(a) * r, y, f.z + Math.sin(a) * r), _b, _tfC.set(st.swirl2 || q.aura), .06 + u * .05, .6, 0, .4); }
      // v1.28 lightning striking the body from the air around it (Rai)
      if (st.bolts && B && Math.random() < .25 + u * .55) { const j = DARK_BODY[Math.floor(Math.random() * DARK_BODY.length)], bb = B[j];
        if (bb) { bb.getWorldPosition(_b); const a = Math.random() * 6.28; fx.bolt(_a.set(f.x + Math.cos(a) * (1.4 + Math.random()), f.H * (1.1 + Math.random() * .8), f.z + Math.sin(a) * (1.4 + Math.random())), _b, st.bolts, .1 + u * .08, .3); } }
      if (st.steam && q.dark) for (let k = 0; k < st.steam; k++) { const j = DARK_BODY[Math.floor(Math.random() * DARK_BODY.length)], bb = (B && B[j]) || (rig && rig[j]); if (bb) { bb.getWorldPosition(_b); steamPuff(_b, f, (.1 + u * .14) * f.H / 1.78, 1); } }
      // burning hands / glowing blades
      if ((st.hands || st.blades) && B) for (const h of [B.handL, B.handR]) if (h) { h.getWorldPosition(_b); fx.add.spawn(_b, _c.set((Math.random() - .5) * .4, .4 + Math.random() * .6, (Math.random() - .5) * .4), _tfC.set(st.hands || st.blades), .08 + u * .07, .35, 0, .5); if (Math.random() < .08) fx.light(_b, st.hands || st.blades, 14, .12); }
    }
    if (u > .5 && !q.roared) { q.roared = true; c.audio.play('charge', 1.1, .75); fx.pulse(_a.set(f.x, .05, f.z), q.aura, 1.6, .5); }
  }
  if (!q.fired && q.t >= q.burst) {   // BURST: run the held startup through (opponent frozen by the super freeze), so the model changes here
    q.fired = true; q.t = Math.max(q.t, q.burst);
    for (let k = 0; k < 140 && !(f.transformT && f.tf && f.tf.id === q.id); k++) { c.sim.step([blankInput(), blankInput()]); handleEvents(c.sim.events.splice(0)); }   // (Level 2 from inside Level 1 too)
    c.hud.doFlash(q.aura, .3); c.camShake = .5; fx.pulse(_a.set(f.x, .05, f.z), q.aura, 4, .6); fx.ring(_a.set(f.x, f.H * .5, f.z), q.eyes || q.aura, 2.6, .4);
    tfUntint(q.base);
    if (false && q.st.halo) { const fx2 = Math.sin(f.yaw), fz2 = Math.cos(f.yaw); fx.ring(_a.set(f.x - fx2 * .35, f.y + f.H * .78, f.z - fz2 * .35), q.st.halo, 1.6 * f.H / 1.78, 1.4, _b.set(fx2, 0, fz2), true); }
    if (false && q.st.pillar) {   // v1.28 a column of rings punching up through the body, a second shockwave and a crater
      for (let k = 0; k < 6; k++) fx.ring(_a.set(f.x, f.H * (.1 + k * .32), f.z), q.st.pillar, (1.1 + k * .25) * f.H / 1.78, .45 + k * .06);
      fx.pulse(_a.set(f.x, .05, f.z), q.st.pillar, 6, .9); fx.crack(_a.set(f.x, 0, f.z), q.st.pillar, 3.2, 1.2); c.camShake = .8;
      if (q.st.bolts) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; fx.bolt(_a.set(f.x, f.H * .6, f.z), _b.set(f.x + Math.cos(a) * 3, .05, f.z + Math.sin(a) * 3), q.st.bolts, .16, .45); }
    }
  }
  if (q.t >= q.end) {   // done: the fight carries on from the frame it stopped on
    tfUntint(q.base); c.tfScene = null; if (q.home) c.camPos.copy(q.home); if (c.tfc) { c.tfc.end(); c.tfc = null; } c.root.classList.remove('cw3d-tfon'); c.hud.speed.classList.remove('on'); if (c.tfEyeFx) c.tfEyeFx.forEach(sp => sp.visible = false);

    c.camShot = { type: 'breakLand', t: 0, dur: .8 };
  }
}

// v1.03 contact shadow: a soft dark pool right under the feet grounds every fighter on every floor (the shadow map alone
// leaves them floating at fight-camera distance); it shrinks and fades as the fighter leaves the ground
let _contactTex = null;
function contactShadow(m, f) {
  let c = m.userData.contact;
  if (!c) {
    if (!_contactTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _contactTex = new THREE.CanvasTexture(cv); }
    c = m.userData.contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: _contactTex, transparent: true, depthWrite: false, opacity: .7, polygonOffset: true, polygonOffsetFactor: -4 }));
    c.rotation.x = -Math.PI / 2; c.renderOrder = 2; ctx.scene.add(c);
  }
  const floor = f.ro && ctx.sim.ring && ctx.sim.ringEdge(f) > 0 ? -ctx.sim.ring.drop : 0;   // v1.30 outside the ring the ground is lower
  const air = Math.min(1, Math.max(0, f.y - floor) / 2.2), w = (.55 + f.H * .26) * (1 - air * .45);
  c.visible = m.visible && f.state !== 'out'; c.position.set(f.x, floor + .014, f.z); c.scale.set(w * 1.15, w, 1); c.rotation.z = -f.yaw; c.material.opacity = .62 * (1 - air * .8);
}
function updateModels(dt) {
  const { sim, models, fx, time } = ctx;
  for (let s = 0; s < 2; s++) {
    const sd = sim.sides[s];
    sd.team.forEach((f, i) => {
      const m = models[s][i];
      // v1.04 tag-out: the outgoing fighter jumps away (up and back, away from the opponent) and leaves the shot; render
      // only - in the sim it is already off the field, so it can't be hit or block anything
      const ex = ctx.tagExit && ctx.tagExit.find(e => e.s === s && e.i === i);
      if (ex && i !== sd.active) {
        ex.t += dt; const u = Math.min(1, ex.t / .5);
        if (u >= 1) { ctx.tagExit.splice(ctx.tagExit.indexOf(ex), 1); m.visible = false; fx.setAura(`${s}_${i}`, m.position, f.aura, f.H, 0); return; }
        // v1.17 (Shun: jumps backward out of frame): a long back-flip leap that carries the body well past the frame edge
        m.visible = true; m.position.set(ex.x + ex.dx * 11 * u * (2 - u) / 1, 3.2 * Math.sin(u * Math.PI) + u * u * 4, ex.z + ex.dz * 11 * u * (2 - u)); m.rotation.y = ex.yaw;
        const rig = m.userData.rig; if (rig) applyPose(rig, u < .25 ? POSES.crouch : POSES.tuck, .35, f.H / 1.78);
        if (m.userData.glb) { m.updateMatrixWorld(true); updateGLB(m, {}); }
        contactShadow(m, { x: m.position.x, z: m.position.z, y: m.position.y, H: f.H, yaw: ex.yaw, state: 'air' });
        return;
      }
      const kb = ctx.koBody && ctx.koBody.find(q => q.s === s && q.i === i);
      if (kb && i !== sd.active) {
        kb.t += dt; if (kb.t > 1.6) { ctx.koBody.splice(ctx.koBody.indexOf(kb), 1); m.visible = false; return; }
        m.visible = true; if (kb.t > .9) m.position.y = -Math.min(1, (kb.t - .9) / .7) * .9;   // holds its last (KO) pose, then sinks
        fx.setAura(`${s}_${i}`, m.position, f.aura, f.H, 0); return;
      }
      const visible = i === sd.active && f.state !== 'out';
      m.visible = visible; if (!visible && m.userData.spikeRig) m.userData.spikeRig.hide();
      fx.setAura(`${s}_${i}`, m.position, f.aura, f.H, 0);
      if (m.userData.glb && visible) {
        m.updateMatrixWorld(true);
        gravityUndo(m); const U = m.userData, cp = U.clips, mv = f.state === 'attack' ? f.moves[f.move] : null;
        let clipOn = false;
        if (f.state === 'attack' && (U.lastMf === undefined || f.mf < U.lastMf || U.lastMove !== f.move)) U.atkSerial = (U.atkSerial || 0) + 1;
        U.lastMf = f.state === 'attack' ? f.mf : undefined; U.lastMove = f.move; f.atkSerial = U.atkSerial;
        if (cp && cp.count) {
          const st = clipState(f, mv), fs = f.fs || (mv ? [mv.s, mv.a, mv.r] : null);
          clipOn = cp.play(st, { move: f.move, frames: /light|heavy|special|throw/.test(st) && fs ? fs[0] + fs[1] + fs[2] : 0, serial: f.state === 'attack' ? U.atkSerial : 0 });
          cp.update(dt);
        }
        // v1.01 animation system: library clips where a set provides them, the procedural rig otherwise; hands, feet and
        // fingers driven too; crossfades between sources (engine3d/animlib.js). Embedded-clip models and props keep their path.
        { const foe = ctx.sim && ctx.sim.f && ctx.sim.f(1 - f.side); f._foeH = foe ? (foe.H || 1.6) * (foe.crouch ? .7 : 1) : 0; f._foeD = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : 1; }   // v1.39 punches aim at the real height of the other fighter
        if (U.glb.static && !clipOn) { updateGLB(m, {}); postSwing(m, f); }
        else if (clipOn) updateGLB(m, { clip: clipOn });
        else (ctx.pm && ctx.pm.anim++, U.anim || (U.anim = new AnimGraph(m, f.id, Object.assign({}, lookFor(f.id), { style2: f.prof && f.prof.style })))).update(f, f.db && f.db.petrify > 0 ? 0 : dt, () => followWeapons(U.rig, U.glb.B), ctx.tfScene && ctx.tfScene.s === f.side ? { state: 'idle', cin: ctx.tfScene.cin } : (f.state === 'attack' && f.moves[f.move]?.tell && f.mf < (f.fs ? f.fs[0] : f.moves[f.move].s)) ? { state: 'idle', rate: .03 } : undefined);   // v1.20b the transformation plays its own clips
        // v1.28.19 (Amber: arms going through chests): the dance forearm-clearance pass runs in fights too, on every fighter -
        // it measures each body's own torso and only moves an upper arm whose forearm / hand has sunk into the front of it.
        // Knocked-down / thrown bodies are left alone; weapons are re-attached to the corrected hands.
        if (!clipOn && !U.glb.static && !cineOf(f) && !/^(down|ko|thrown|launched|getup)$/.test(f.state) && applyClearance(m, f.id, 'fight')) followWeapons(U.rig, U.glb.B);
        if (PIECES_FOR.has(glbId(f))) { const o = ctx.sim.f(1 - s), fin = (() => { const n = f.state === 'attack' ? f.move : null;   // v1.33.2 a combo finisher: a move with nothing after it, reached through another move's chain
            if (n !== U.tgMove) { const pm = U.tgMove && f.moves[U.tgMove], m = n && f.moves[n]; U.tgFin = !!(m && pm && pm.chain && Object.values(pm.chain).includes(n) && !m.chain); U.tgMove = n; } return U.tgFin; })(),
            pw = (applyPieces(U.glb, null), piecesFor(U.glb, f, o, f.move ? f.moves[f.move] : null, time, fin)); applyPieces(U.glb, pw);   // measured on the whole body, not last frame's pieces
          if (pw) for (const k in pw) if (Math.random() < (pw.swirl ? .2 : .45) && pieceWorld(U.glb, k, _b)) fx.add.spawn(_b, _c.set((Math.random() - .5) * .3, .35 + Math.random() * .3, (Math.random() - .5) * .3), TG_SMOKE, .09, .55);
          // v1.43 Aaron's video: every loose piece is still tied to him by a thick rope of purple smoke
          if (pw) for (const k in pw) { const w = pw[k]; if (k === 'swirl' || !w.off || !pieceWorld(U.glb, k, _b)) continue; const L = w.off.length(); if (L < .22) continue;
            for (let n = Math.min(pw.swirl ? 2 : 16, 4 + Math.ceil(L * 6)); n > 0; n--) { const u = Math.random(), sag = Math.sin(u * Math.PI) * .12 * L; _a.copy(_b).addScaledVector(w.off, -u); _a.y -= sag * .4; _a.x += (Math.random() - .5) * .1; _a.z += (Math.random() - .5) * .1; if (_a.y < .05) _a.y = .05;
              fx.norm.spawn(_a, _c.set((Math.random() - .5) * .35, .1 + Math.random() * .25, (Math.random() - .5) * .35), TG_MIST[n % 3], .62 - .26 * u, .3, 0, 0, 2); } }
          // v1.33.2 the tornado: a swish streak behind every piece (each a short ribbon from just inside its path to just outside it)
          for (const k of PIECE_KEYS) { const on = !!(pw && pw.swirl && pw[k] && pieceWorld(U.glb, k, _b)), key = `tg${s}_${k}`;
            if (on) { const sw = pw.swirl, dx = _b.x - sw.c.x, dz = _b.z - sw.c.z, L = Math.hypot(dx, dz) || 1, wd = (sw.big ? .34 : .26) * sw.e; _a.set(_b.x - dx / L * wd, _b.y - .05, _b.z - dz / L * wd); _b.set(_b.x + dx / L * wd, _b.y + .05, _b.z + dz / L * wd); }
            if (on || fx.trails.has(key)) fx.trail(key, _a, _b, TG_SWISH, on); }
          if (pw && pw.swirl) for (let n = 0; n < 5; n++) { const sw = pw.swirl, a = Math.random() * 6.283, y = Math.random() * f.H * 1.1, r = (.25 + .5 * y / f.H) * (sw.big ? 1.45 : 1) * sw.e;   // dark wind whipping round the funnel
            fx.add.spawn(_b.set(sw.c.x + Math.cos(a) * r, sw.c.y + y, sw.c.z + Math.sin(a) * r), _c.set(-Math.sin(a) * 4.5, .8, Math.cos(a) * 4.5), TG_SMOKE, .07, .3); }
          U.piecesOn = !!pw; }   // black steam off the cut ends   // v1.33.0 Tenganisha comes apart
        if (SPIKES_FOR.has(glbId(f))) { const R = U.spikeRig || (U.spikeRig = new SpikeRig(ctx.scene)), ch = U.glb.B && (U.glb.B.chest || U.glb.B.spine); if (ch) ch.getWorldPosition(_b); else _b.set(f.x, f.y + f.H * .72, f.z); R.update(f, _b, ctx.sim.f(1 - s), ctx.sim.traps, dt); }
        // v1.28 wings ride on top of the body pose (the active model's own wing joints, never the hidden base's)
        if (U.glb.wings) { const q = ctx.tfScene && ctx.tfScene.s === f.side ? ctx.tfScene : null; U.glb.wings.update(f, q ? (q.state === 'tf_reveal' ? 'idle' : q.state) : animState(f), dt, q ? (q.beat === 2 ? 'reveal' : 'build') : null); }
        // v1.28 hair / cloth physics follow the model that is showing: a transformation with its own authored locs (Semuda's
        // Full Obsidian) gets its own secondary rig, bound to its own joints, reset on every swap (Shun's integration notes)
        anchorSheaths(m, f);   // v1.28 sheathed swords ride the model's own hip
        if (U.sec && U.glb !== (U.secG || U.glbBase)) { const sg = U.secByG || (U.secByG = new Map()); if (!U.secG) sg.set(U.glbBase, U.sec);
          U.sec = sg.get(U.glb) || (sg.set(U.glb, new SecondaryRig(U.glb.physKey || f.id, U.glb.g, U.glb.B, f.H)), sg.get(U.glb)); U.secG = U.glb; U.secPrev = {}; if (U.sec.reset) U.sec.reset(); }
        // v1.33.2 while Tenganisha is in pieces his hair rides still on his head: the springs saw the head fly off and whipped it out of shape
        if (U.sec && U.sec.active && U.piecesOn && U.sec.joints) { for (const j of U.sec.joints) { j.bone.quaternion.copy(j.restQ); j.init = false; } U.secPrev = {}; }
        else if (U.sec && U.sec.active) { if (ctx.pm) ctx.pm.sec++; driveFromFighter(U.sec, f, U.secPrev || (U.secPrev = {}), dt); U.sec.update(dt); }
        // v1.28.17 facial shape keys (faceRig.js): only models that ship face morphs get a rig, one per body / form
        if (U.glb && U.glb.g) { const fm = U.faceByG || (U.faceByG = new Map()); let FR = fm.get(U.glb); if (FR === undefined) { FR = new FaceRig(U.glb.g, f.id); fm.set(U.glb, FR.active ? FR : null); FR = FR.active ? FR : null; }
          if (FR) { const o = sim.f(1 - f.side); FR.update(dt, f, { transforming: !!(ctx.tfScene && ctx.tfScene.s === f.side), win: sim.phase !== 'fight' && !f.dead && o && o.dead }); } }
        if (U.sec && U.clothG !== U.glb) { U.clothG = U.glb; U.cloth = attachAdultClothFollow(f.id, U.glb.g); U.semCloth = U.sec.active ? attachSemudaAdultMotion(f.id, U.glb, U.sec) : null; }   // base model only (forms have no shape keys)
        if (U.cloth) U.cloth.update(f, dt);
        if (U.semCloth) updateSemudaAdultMotion(U.semCloth, f, dt);
      }
      const spr = spriteFor(s, i, f, m);
      if (!visible) { fx.trail(`${s}_${i}`, _a, _b, f.aura, false); if (spr) spr.update({ visible: false }); return; }
      if (ctx.net && ctx.net.role === 'guest' && m.position.distanceToSquared(_c.set(f.x, f.y, f.z)) < 4) m.position.lerp(_c, .45); else m.position.set(f.x, f.y, f.z);
      if (f.hideCine) m.visible = false;
      if (ctx.breakFly > 0 && s === ctx.breakVictim) { const q = 13 * ctx.breakFly; m.position.x += ctx.breakDir.x * q; m.position.z += ctx.breakDir.z * q; m.position.y = Math.max(m.position.y, .9) + ctx.breakFly * .8; }
      if (ctx.dropY) m.position.y += ctx.dropY;   // v1.28.5 floor-break fall (presentation only)
      const en = ctx.tagEnter && ctx.tagEnter.find(q => q.s === s && q.i === i);
      if (en) {
        // v1.17 (Shun: the incoming fighter jumps forward into frame and lands facing the opponent). The flight is timed off
        // the sim's own drop (f.y from TAGIN_Y to 0), so the body lands on screen on the exact frame it lands in the sim: what
        // you see is where it can be hit. Before v1.17 the drawn landing came ~13 frames after the real one.
        en.t += dt; const u = f.y > 0 && f.state === 'air' ? Math.min(1, Math.max(0, 1 - f.y / (en.y0 || (en.y0 = Math.max(f.y, .01))))) : 1;
        {
          const back = 12 * (1 - u) * (1 - u); m.position.x += en.dx * back; m.position.z += en.dz * back; m.position.y += Math.sin(u * Math.PI) * 1.4;
          if (u < .9 && Math.random() < .7) fx.add.spawn(_c.set(m.position.x, m.position.y + f.H * .55, m.position.z), _d.set(en.dx * 2, .2, en.dz * 2), new THREE.Color(f.aura), .1, .35);   // a light trail
          if (u >= 1 && !en.landed) { en.landed = true; fx.dust(_c.set(f.x, 0, f.z), .8); }
        }
        if (u >= 1) ctx.tagEnter.splice(ctx.tagEnter.indexOf(en), 1);
      }
      // v1.09 weight: knock-back on the struck body and follow-through on the striker (render only, the sim is untouched)
      let knockTilt = 0;
      if (f === sim.f(s)) {
        const kn = ctx.knock && ctx.knock[s];
        if (kn && kn.t < .6) {
          // v1.39.0 the freeze on contact: the struck body is caught mid-recoil and shudders along the blow; the push itself
          // plays when time starts again (it used to run out during the freeze, which is why hits felt light)
          if (sim.hitstop > 0) { const j = Math.sin(ctx.time * 145) * .03 * Math.min(1.8, kn.pow) * Math.min(1, sim.hitstop / Math.max(1, kn.st || 1) + .2) * (ctx.calm ? .4 : 1); m.position.x += kn.dx * j; m.position.z += kn.dz * j; } else kn.t += dt;
          const e1 = Math.exp(-kn.t * 8) * (1 - .65 * Math.exp(-kn.t * 60)), d = .13 * kn.pow * f.H * e1; m.position.x += kn.dx * d; m.position.z += kn.dz * d; knockTilt = -.32 * kn.pow * e1; }
        const dr = ctx.drive && ctx.drive[s];
        if (dr && dr.t < .4 && f.state === 'attack') { if (!(sim.hitstop > 0)) dr.t += dt; const e2 = Math.exp(-dr.t * 7), d = .06 * dr.pow * f.H * e2; m.position.x += Math.sin(f.yaw) * d; m.position.z += Math.cos(f.yaw) * d; }
        // anticipation and carry-through on every strike: sit back on the wind-up, drive the hips through on the hit
        if (f.state === 'attack' && kfs0(f)) { const [S0, A0, R0] = kfs0(f), t0 = f.mf, pw = (f.moves[f.move] && f.moves[f.move].pow) || 1;
          const w = t0 < S0 ? -.035 * (t0 / Math.max(1, S0)) : t0 <= S0 + A0 ? .07 : .07 * (1 - Math.min(1, (t0 - S0 - A0) / Math.max(1, R0)));
          m.position.x += Math.sin(f.yaw) * w * pw * f.H; m.position.z += Math.cos(f.yaw) * w * pw * f.H; }
      }
      // shortest-path yaw smoothing
      let dy = f.yaw - m.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      m.rotation.y += dy * ease60(f.state === 'attack' ? .6 : .35, dt);
      const kmv = f.state === 'attack' ? f.moves[f.move] : null, kfs = f.fs || (kmv ? [kmv.s, kmv.a, kmv.r] : null);
      // spinning moves (Bathynomus, Tornado, Cyclone…): full-body rotation through the active frames
      if (kmv && kmv.spin && f.mf >= kfs[0] - 2 && f.mf <= kfs[0] + kfs[1]) m.rotation.y = f.yaw + Math.max(0, (f.mf - kfs[0] + 2) / (kfs[1] + 2)) * Math.PI * 2 * kmv.spin;
      // transformation / buff visuals (derived from sim state so the online guest matches the host)
      syncForm(m, f);
      moveFX(f, m, kmv, kfs, s, i);
      setExpression(m, exprFor(f, kmv, kfs), blinkNow(m, f, dt));
      let { p, alpha, rootRx, rootRz, pivot, lift } = poseFor(f, ctx.poseTmp, time);
      if (knockTilt && !pivot) rootRx += knockTilt;                                     // head and chest snap away from the blow
      if (f.state === 'hit' && (f.t || 0) < 3) alpha = 1;                                // the hurt pose lands on the frame of contact
      if (m.rotation.order !== 'YXZ') m.rotation.order = 'YXZ';   // pitch/roll about the fighter's own axes, after its facing
      if (pivot && !f.gliding) { m.rotation.x = rootRx; m.rotation.z = rootRz; }
      else {
        const wrap = v => { v %= Math.PI * 2; return v > Math.PI ? v - Math.PI * 2 : v < -Math.PI ? v + Math.PI * 2 : v; };
        m.rotation.x = wrap(m.rotation.x); m.rotation.z = wrap(m.rotation.z);
        const k = ease60(pivot ? .35 : .25, dt); m.rotation.x += (rootRx - m.rotation.x) * k; m.rotation.z += (rootRz - m.rotation.z) * k;
      }
      if (pivot || Math.abs(m.rotation.z) > .01) {   // rotate about the body centre, not the feet
        const c = f.H * .48; _q0.setFromEuler(m.rotation); _a.set(0, c, 0).applyQuaternion(_q0); m.position.x -= _a.x; m.position.y += c - _a.y; m.position.z -= _a.z;
      }
      if (lift) m.position.y -= lift;   // lying down on the rig: the body centre comes down to the floor
      if (f.vanished) m.visible = false;
      if (f.state === 'roll' && f.prof && f.prof.rollKind === 'shadow' && f.t >= 2 && f.t <= 13) m.visible = (ctx.frame || 0) % 5 < 2;
      if (f.gliding && m.visible && Math.random() < .5) { const rig = m.userData.rig; rig.handL.getWorldPosition(_b); fx.add.spawn(_b, _c.set(-f.vx * .3, .2, -f.vz * .3), new THREE.Color(f.aura), .07, .35); rig.handR.getWorldPosition(_b); fx.add.spawn(_b, _c.set(-f.vx * .3, .2, -f.vz * .3), new THREE.Color(f.aura), .07, .35); }
      if (m.visible && glbId(f) === 'training_dummy_kekkushin') kekkushinSteam(m, f, dt);
      contactShadow(m, f);
      const rig = m.userData.rig;
      if (f.transformT && !pivot) p = beastPose(p, time + f.side * 1.7);   // every transformation fights like it is no longer human
      applyPose(rig, p, Math.min(1, alpha * dt * 60), f.H / 1.78);
      // hit flinch shake
      if (f.flash > 0) { rig.hips.position.x += (Math.random() - .5) * .04; }
      // Mani / Tenganisha: elastic arm or blade stretch during the active frames
      const st = kmv && (kmv.stretch || kmv.stretchBlade);
      const stretchK = st && f.mf > kfs[0] - 2 && f.mf <= kfs[0] + kfs[1] + 2 ? (typeof st === 'number' ? st : 1.8) : 1;
      for (const j of [rig.faR, rig.faL]) j.scale.y += (stretchK - j.scale.y) * .5;
      if (rig.drawnBlade) rig.drawnBlade.scale.y += ((kmv && kmv.stretchBlade ? stretchK : 1) - rig.drawnBlade.scale.y) * .5;
      // Tenganisha's overflow jitter, Akira's Replace afterimages
      if (rig.form && rig.form.jitter && Math.random() < .15) { rig.hips.position.x += (Math.random() - .5) * .12; rig.hips.position.z += (Math.random() - .5) * .12; }
      // stealth (Pierre / Danpen / Akira): flicker so the opponent loses track
      if (f.stealth > 0) m.visible = (ctx.frame || 0) % 7 < 2;
      // v1.54.3 Dante's gravity: rings of weight dropping on them and dust pressed out along the floor for as long as it holds
      if (f.db && f.db.gravity > 0) { gravityPose(f, m); const gk = Math.round(f.db.gravity), col = '#e0a040';
        if (gk % 2 === 0) { const a = Math.random() * 6.28, rr = .25 + Math.random() * .85; fx.add.spawn(_a.set(f.x + Math.cos(a) * rr, 2.6 + Math.random() * .8, f.z + Math.sin(a) * rr), _b.set(0, -7 - Math.random() * 4, 0), _tfC.set(col), .07, .34, 0, 0); }
        if (gk % 26 === 0) { fx.pulse(_a.set(f.x, .06, f.z), col, 1.5, .5); fx.dust(_a.set(f.x, 0, f.z), .5); } }
      // glass petrify (Semuda's gaze): frozen pale tint
      const petr = f.db && f.db.petrify > 0;
      if (petr !== !!m.userData.glassOn) setGlass(m, petr);
      if (petr !== !!m.userData.petrified) { m.userData.petrified = petr; rig.mats.all.forEach(mt => { if (mt.emissive) mt.emissive.set(petr ? '#5a7a8a' : (mt.userData.baseEmissive || new THREE.Color(0))); }); }
      statusFX(f, m);
      // cloth & hair secondary motion
      const sway = Math.sin(time * 2.4 + s) * .06, speed = Math.hypot(f.vx || 0, f.vz || 0);
      for (const c of rig.cloth) c.pivot.rotation.x = (c.front ? -.05 : .08) + Math.min(.9, speed * .06) * (c.front ? -1 : 1) + (f.vy > 2 ? -.4 : f.vy < -2 ? .5 : 0) + sway * .5 - (f.state === 'charge' ? .5 + Math.sin(time * 25 + c.base) * .2 : 0);
      if (rig.cape) rig.cape.rotation.x = .12 + Math.min(1.1, speed * .09) + sway + (f.state === 'charge' ? .7 + Math.sin(time * 22) * .2 : 0) + (f.vy < -2 ? .6 : 0);
      for (const h of rig.hairStrands) { h.pivot.rotation.x = h.rx + Math.min(.6, speed * .05) + (f.vy < -2 ? -.5 : f.vy > 2 ? .4 : 0) + Math.sin(time * 3 + h.len * 9) * .04 + (f.state === 'charge' || rig.floatHair ? -1.1 + (rig.floatHair ? Math.sin(time * 4 + h.len * 7) * .25 : 0) : 0); }
      // v1.28 (Amber: Akila's pole should extend, like the Power Pole): a move with "extend" shoots the pole out through its
      // startup, holds it through the hit and pulls it back in recovery; staff strikes without it stretch a little
      if (rig.extendPole) { const mvE = f.state === 'attack' ? f.moves[f.move] : null; const held = f.hasBuff && f.hasBuff('powerPole') ? (f.kit?.poleHold || 2.6) : 1; let want = held;   // v1.28.6 Power Pole held out
        if (mvE && mvE.blade) { const fs = f.fs || [mvE.s, mvE.a, mvE.r], mf = f.mf || 0, X = mvE.extend || 1.25;
          const Xh = held > 1 ? Math.max(X * (f.kit?.poleReach || 1), held) : X;   // held out: strikes shoot it further still, then back to the held length
          want = mf < fs[0] ? held + (Xh - held) * Math.min(1, mf / Math.max(1, fs[0] * .6)) : mf < fs[0] + fs[1] + 4 ? Xh : held + (Xh - held) * Math.max(0, 1 - (mf - fs[0] - fs[1] - 4) / Math.max(1, fs[2] * .5)); }
        for (const w of rig.weapons) { const X = w.userData.ext;
          if (X) {   // Shun's staff: only the far shaft slides out (its own Extend clip); the grip and the rear cap stay put
            const e = Math.max(0, Math.min(4, (want - 1) / 1.4)); X.e += (e - X.e) * .5; X.action.time = Math.min(1, X.e) * X.dur; X.mixer.update(0);
            if (X.e > 1 && X.sh) { const k = X.e; X.sh.scale.lerpVectors(X.s0, X.s1, k); X.cap.position.lerpVectors(X.c0, X.c1, k); }   // v1.28.5 Power Pole: keep extending past the clip
            if (X.tipNode && w.userData.tip) { X.tipNode.updateWorldMatrix(true, false); w.updateWorldMatrix(true, false); X.tipNode.getWorldPosition(w.userData.tip); w.worldToLocal(w.userData.tip); w.userData.len = w.userData.tip.length(); }
            continue; }
          const hd = w.getObjectByName('weaponGLB'); if (!hd) continue; const k = hd.scale.y + (want - hd.scale.y) * .5; hd.scale.set(1, k, 1);
          if (w.userData.len0 == null) w.userData.len0 = w.userData.len || 1; w.userData.len = w.userData.len0 * k; if (w.userData.tip) w.userData.tip.y = -w.userData.len; } }
      // drawn blade visibility
      const mv = f.state === 'attack' ? f.moves[f.move] : null;
      if (rig.drawnBlade) {
        const out = !!(mv && mv.blade) || (f.state === 'rushing' && !!(f.rushScript && f.rushScript.blade)) || (f.state === 'victory' && (f.arch === 'blade' || f.arch === 'assassin') && !(m.userData.anim && m.userData.anim.lastId === 'sheathing' && f.t > 84));   // v1.43 the winner puts the sword away
        rig.drawnBlade.visible = out; if (rig.drawnBlade2) rig.drawnBlade2.visible = out;
        if (rig.sheathed) for (const o of rig.sheathed) o.visible = !out;   // v1.28 the sword leaves the sheath while drawn
      }
      if (rig.gun) { const gm = mv || (f.state === 'rushing' ? f.moves[f.move] : null); rig.gun.visible = !!(gm && gm.gun);
        rig.gunAim = f.state === 'attack' && gm && gm.gun && !gm.blade ? 1 : 0; rig.gunKick = Math.max(0, (rig.gunKick || 0) - dt * 9);
        if (rig.gunAim) { const q = (rig.gunDir || (rig.gunDir = new THREE.Vector3())), up = rig.gunKick * .45; q.set(Math.sin(f.yaw) * Math.cos(up), Math.sin(up), Math.cos(f.yaw) * Math.cos(up)); } }
      if (rig.dual && f.state !== 'intro' && f.state !== 'ko') { if (rig.drawnBlade) rig.drawnBlade.visible = true; if (rig.sheathed) for (const o of rig.sheathed) o.visible = false; if (rig.gun) rig.gun.visible = true; }   // Awar: both weapons out
      // v1.17 option for hand-held blades (Nico, Amber's choice pending): unarmed stance, blades out only for the moves that use them
      // v1.22 (Amber): Nico's blades are retractable - he punches and kicks bare-handed and the blades snap out of the grip
      // only for the moves that use them (startup), then slide back in
      if (rig.grip && rig.grip.drawn && rig.weapons.length) {
        const on = !!(mv && mv.blade) || (f.state === 'rushing' && !!(f.rushScript && f.rushScript.blade)) || (f.state === 'victory' && f.arch === 'assassin');
        rig.bladeExt = Math.max(0, Math.min(1, (rig.bladeExt || 0) + (on ? 1 : -1) * dt / (on ? .07 : .16)));
        for (const w of rig.weapons) { w.visible = rig.bladeExt > .02; w.scale.y = Math.max(.02, rig.bladeExt); }
      }
      // trails
      if (rig.weapons && rig.weapons.length && m.userData.glb && !m.userData.glb.static) { followWeapons(rig, m.userData.glb.B); if (BLADE_CLEAR[f.id]) bladeClear(rig, m.userData.glb.B, f, dt); }   // v1.40 last word: anything that moved the arm since (hit drive, secondary motion) takes the sword with it
      let trailOn = false;
      if (mv && f.mf > mv.s - 3 && f.mf <= mv.s + mv.a + 3) {
        if (mv.blade && rig.weapons.length) { const w = rig.drawnBlade || rig.weapons[0]; w.getWorldPosition(_a); w.localToWorld(_b.copy(w.userData.tip)); trailOn = true; }
        // v1.09: limb trails follow the model's own bones when it has a 3D rig (the procedural rig's shin isn't where a
        // GLB leg is, which drew Semuda's kick trail as a slab floating off her leg), and only the lower shin to the foot
        else if (mv.limb === 'ftR' || mv.limb === 'ftL') { const B = m.userData.glb && m.userData.glb.B, k = mv.limb.slice(2); const sh = (B && B['sh' + k]) || rig['sh' + k], ft = (B && B['ft' + k]) || rig['ft' + k]; sh.getWorldPosition(_a); ft.getWorldPosition(_b); _a.lerp(_b, .45); trailOn = true; }
        else if (mv.limb && rig[mv.limb] && (mv.pow || 1) >= 1) { const B = m.userData.glb && m.userData.glb.B, lm = (m.userData.anim && m.userData.anim.strikeLimb) || mv.limb, fa = lm === 'handL' ? 'faL' : 'faR'; ((B && B[fa]) || rig[fa]).getWorldPosition(_a); ((B && B[lm]) || rig[lm]).getWorldPosition(_b); _a.lerp(_b, .5); trailOn = true; }
      }
      if (spr && spr.ready) {
        if (!m.userData.rigHidden || (ctx.frame || 0) % 30 === 0) { hideRig(m); m.userData.rigHidden = true; } // forms add parts later
        trailOn = false; // the art carries its own slash arcs; the rig's limbs no longer line up with the picture
        spr.update(spriteState(f, m, kmv, kfs, dt, petr, spr, s));
      }
      fx.trail(`${s}_${i}`, _a, _b, f.aura, trailOn);
      // aura
      let ap = f.charging || f.state === 'charge' ? 1 : (f.state === 'attack' && f.move === 'ultimate') ? .9 : f.god ? .3 : 0;
      const form = rig.form;
      if (form) {
        ap = Math.max(ap, .14);   // v1.16 a faint aura, not a shell around the body: the vapor and the body carry the form
        // Overflow vapor: thin dark wisps rising off the body, tinted by the aura (not solid smoke balls)
        if (f.transformT) transformSteam(m, f, dt);
        if (form.vapor && !isDarkForm(f) && Math.random() < .5) { const a = Math.random() * 6.28, r = .15 + Math.random() * .2; fx.add.spawn(_c.set(f.x + Math.cos(a) * r, f.y + f.H * (.2 + Math.random() * .7), f.z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * .2, .8 + Math.random() * 1.2, Math.sin(a) * .2), new THREE.Color(form.aura || f.aura).multiplyScalar(.55), .05 + Math.random() * .06, .5 + Math.random() * .4, -.5, .8); }
        if (form.field && Math.random() < .5) fx.embers(_c.set(f.x, 0, f.z), 1.6, form.field, 2, 1.5);
      }
      const auraCol = (form && form.aura) || f.aura;
      if (f.ki >= 100 && ap === 0 && !ctx.tfScene && Math.random() < .25) fx.auraEmit(m.position, f.H, auraCol, .4);
      if (f.state === 'rushing' || (f.state === 'attack' && f.moves[f.move]?.cost)) ap = Math.max(ap, f.state === 'attack' && f.moves[f.move].fingertip ? .12 : .4);
      if (ctx.tfScene && ctx.tfScene.s === s) ap = 0;   // v1.20b the animated sequence draws its own aura (no shell, no white motes at close range)
      if (f.state === 'attack' && f.moves[f.move]?.buff === 'transform') ap = Math.min(ap, .28);   // v1.16 (Shun): the body changes inside a thin aura, not a solid shell
      fx.setAura(`${s}_${i}`, m.position, auraCol, f.H * (rig.formScale || 1), ap);
      if (ap > .2) fx.auraEmit(m.position, f.H * (rig.formScale || 1), auraCol, ap * (f.state === 'charge' ? 2.2 : 1));
      if (f.state === 'charge' && Math.random() < .3) fx.dust(m.position, .25);
    });
  }
  // battlefield objects
  fx.zones(sim.zones);
  updateCameo(dt); updateClones(dt);
  fx.traps(sim.traps.filter(t => !t.hidden));
  fx.viewer = ctx.camera.position; fx.walls(sim.walls);
  for (let s = 0; s < 2; s++) { const f = sim.f(s); for (const b of f.buffs || []) { const c = b.def && b.def.visual && b.def.visual.dome; if (c && f.state !== 'out') { b.t0 = Math.max(b.t0 || 0, b.t); const R0 = Math.max(1.12, f.H * .68); fx.bubble('bd' + s + b.id, _r2.set(f.x, f.y + f.H * .5, f.z), c, R0, .15 + .85 * Math.min(1, (b.t0 - b.t) / 10) * Math.min(1, b.t / 10)); } } }   // Barrier Dome, Fortress of the Qahri
  fx.orbits(sim.orbits, side => sim.f(side));
  fx.decoys(sim.decoys, d => ghostModel(sim.f(d.side).id, d.side));
  // projectiles & beams
  const alive = new Set();
  for (const p of sim.projectiles) { if (p.delay > 0) continue; alive.add(p.id); fx.projectile(p.id, _a.set(p.x, p.y, p.z), p.color, p.size, true, p.style || 'kani', p.vx || 0, p.vz || 0); }
  for (const [id] of fx.projMeshes) if (!alive.has(id)) fx.projectile(id, null, null, 0, false);
  for (let s = 0; s < 2; s++) {
    const b = sim.beams[s];
    if (b) fx.beam(s, _a.set(b.x, b.y, b.z), _b.set(b.dx, 0, b.dz), Math.max(.01, b.len), b.w, b.color, true, b.look);
    else fx.beam(s, null, null, 0, 0, null, false);
  }
}

// v1.51 whole pieces of scenery (a guard house, a wall, a statue) that stand outside the ring on the camera's side step aside while the
// camera is back there with them; grass, trees and rocks of the kits do the same in their own shader (stagekit.js)
function clearSight(c) {
  const st = c.stage; let L = c.sightL; const P = c.destruction && c.destruction.propSet && c.destruction.propSet.group, n = P ? P.children.length : 0;
  if (c.sightFor !== st || c.sightN !== n) {
    if (L) for (const q of L) if (q.hid) { q.o.visible = true; q.hid = false; }
    c.sightFor = st; c.sightN = n; L = c.sightL = []; const bx = new THREE.Box3(), ce = new THREE.Vector3(), sz = new THREE.Vector3();
    for (const o of [...st.group.children, ...(P ? P.children : [])]) {
      if (o.isLight || o.isInstancedMesh || o.isPoints || !o.visible || /^(sky|dome)$/.test(o.name)) continue; let bad = false; o.traverse(x => { if (x.isInstancedMesh || x.isLight) bad = true; }); if (bad) continue;
      if ((st.occluders || []).some(q => q.obj === o)) continue;   // those fade by themselves
      bx.setFromObject(o); if (bx.isEmpty()) continue; bx.getCenter(ce); bx.getSize(sz); const r = Math.hypot(sz.x, sz.z) / 2; if (r > 14 || sz.y < .5 || Math.hypot(ce.x, ce.z) < 9.2) continue; L.push({ o, x: ce.x, z: ce.z, r, hid: false });
    }
  }
  const cx = c.camPos.x, cz = c.camPos.z, d = Math.hypot(cx, cz), kx = cx / (d || 1), kz = cz / (d || 1);
  for (const q of L) { const al = q.x * kx + q.z * kz, side = Math.abs(q.x * kz - q.z * kx), hide = d > 9.6 && al > 5 && al - q.r < d + .5 && side - q.r < Math.max(3, (al > d ? 1 : (d - al) * .6 + 2.5)); if (hide !== q.hid) { q.hid = hide; q.o.visible = !hide; } }
}

function updateCamera(dt) {
  const { sim, camera } = ctx;
  if (ctx.camOverride) { const o = ctx.camOverride; camera.position.set(o.pos.x, o.pos.y, o.pos.z); camera.lookAt(o.look.x, o.look.y, o.look.z); return; } // test captures only
  const a = sim.f(0), b = sim.f(1);
  const mid = _a.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  const ax = b.x - a.x, az = b.z - a.z, sep = Math.hypot(ax, az) || .001;
  let px = -az / sep, pz = ax / sep;
  // keep camera on the same side (avoid flipping when fighters cross)
  const curX = ctx.camPos.x - mid.x, curZ = ctx.camPos.z - mid.z;
  // ...except during the round intro, which orbits round to the canonical side: P1 on the left when FIGHT! is called
  if (!(ctx.camShot && ctx.camShot.type === 'intro') && px * curX + pz * curZ < 0) { px = -px; pz = -pz; }
  // v1.29.0 (their little brother: "the jumping hurts his eyes"). A jump used to drive the camera directly: it backed off by up
  // to half its distance, rose and tilted, then rushed back in, about twice a second while hopping - the whole background
  // pumping. Now an ordinary jump happens inside an almost still frame: the view lifts a little on a soft spring, and only
  // real height (launches, juggles, glides) pulls it up and back, also on the spring.
  const rawY = Math.max(a.y, b.y), spring = (key, want, w) => { const s = ctx[key] || (ctx[key] = { x: want, v: 0 }); const h = Math.min(dt, .05), e = Math.exp(-w * h), d = s.x - want, q = (s.v + w * d) * h; s.x = want + (d + q) * e; s.v = (s.v - w * q) * e; return s.x; };
  const high = spring('airHigh', Math.max(0, rawY - 1.7), 4.5), hop = spring('airHop', Math.max(0, Math.min(1.7, Math.max(a.y + (a.y > 0 ? a.vy || 0 : 0) * .13, b.y + (b.y > 0 ? b.vy || 0 : 0) * .13))), ctx.calm ? 3 : 4) * (ctx.calm ? .7 : 1);
  const maxY = high;
  // v0.85 framing: tighter, scaled to who is fighting (two 12-year-olds sit closer than Mammon vs Dante), lower and
  // more heroic; specials and big hits push in, then ease back out
  const Hm = Math.max(a.H, b.H);
  const act = [a, b].map((f, s) => { if (f.state !== 'attack' && f.state !== 'rushing') return 0; const mv = f.moves?.[f.move]; if (!mv) return 0;
    return mv.cost || /ult|super|special|beam|blast/i.test(f.move) || mv.anim === 'beam' ? 1 : (mv.pow || 1) >= 1.3 ? .45 : 0; });
  const want = Math.max(act[0], act[1]);
  ctx.zoomK = (ctx.zoomK || 0) + (want - (ctx.zoomK || 0)) * Math.min(1, dt * (want > (ctx.zoomK || 0) ? 7 : 2.2));
  ctx.punch = Math.max(0, (ctx.punch || 0) - dt * 2.5);
  const zoom = 1 - (.2 * ctx.zoomK + .1 * ctx.punch) * (ctx.calm ? .35 : 1);
  // v0.99: closer and lower, like the target art (IMG_0488): the fighters fill about three quarters of the frame height
  // between the HUD bars, camera a little below chest height looking slightly up; feet always in frame. Distance still
  // grows with separation so both fighters (and their weapon tips) stay in shot.
  let lensW = 38; const clampN = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  let dist = Math.max(2.5, Math.min(12, (sep * .6 + .3 + Hm * 1.12 + maxY * .6) * zoom));
  // v1.03 fit: never lose a fighter. The distance must hold both bodies (plus reach: weapons, a club, a kick) inside the
  // frame's safe area horizontally and the tallest fighter's head-to-feet vertically, whatever the aspect ratio.
  {
    const reach = .9 + Hm * .15;
    // v1.51 (a tester's video, tall iPhone: the view goes black in the tutorial). A tall, narrow frame needed 24 m to hold two fighters 4 m
    // apart, which put the camera outside the clearing, inside the hill and behind the logs. It now opens the lens first and backs off less
    const q = ctx.camShot, tall = camera.aspect < 1 && (!q || q.type === 'break' || q.type === 'breakLand' || (q.type === 'intro' && q.seg === 2)) && !(ctx.fall && ctx.fall.fov);
    lensW = spring('lensTall', tall ? clampN(THREE.MathUtils.radToDeg(2 * Math.atan((sep / 2 + reach) / (.86 * 10.5) / camera.aspect)), 38, 66) : 38, 4);
    const vf = THREE.MathUtils.degToRad(lensW) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect), needW = (sep / 2 + reach) / (Math.tan(hf) * .86);
    const needH = (Hm + maxY + .5) / (2 * Math.tan(vf) * .78);
    dist = Math.max(dist, Math.min(24, Math.max(needW, needH) * (ctx.zoomK > .5 ? .92 : 1)));
  }
  dist += hop * .55;
  // lean the frame toward whoever is doing the special
  const lean = ctx.zoomK * .3 * (act[0] >= act[1] ? -1 : 1);
  mid.x += ax * lean * .5; mid.z += az * lean * .5;
  const target = _b.set(mid.x + px * dist, .42 + Hm * .3 + sep * .03 + maxY * .45 + hop * .42 - ctx.zoomK * .1, mid.z + pz * dist);
  const look = _c.set(mid.x, Hm * .58 + maxY * .55 + hop * .5, mid.z);   // feet sit low in the frame, heads clear of the HUD
  let k = .08;
  // v1.29.0 Light Judgment is nine times his height: step back and look up while it hangs there, then return
  const huge = sim.projectiles.some(p => p.size > 3) || [a, b].some(f => f.state === 'attack' && f.moves[f.move]?.orb?.overhead && f.mf > 8);
  const orbOut = huge || sim.projectiles.some(p => p.style === 'voidCalamity' || p.style === 'blackSun');
  const bigCut = [a, b].some(f => f.state === 'attack' && f.moves[f.move]?.flame?.plane === 'down' && f.mf > 10), wideK = spring('orbK', huge ? 1 : bigCut ? .5 : orbOut ? .22 : 0, orbOut || bigCut ? 5 : 3), fov = ctx.fall && ctx.fall.fov ? ctx.fall.fov : lensW + Math.max(0, 58 - lensW) * wideK;   // mostly a wider lens, so the camera stays inside the arena's pillars
  if (wideK > .01) { target.x += px * 7.5 * wideK; target.z += pz * 7.5 * wideK; target.y += .8 * wideK; look.y += 3.4 * wideK; }
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); if (ctx.detail && ctx.detail.fit) ctx.detail.fit(); }
  const shot = ctx.camShot;
  if (shot) {
    shot.t += dt;
    const u = shot.t / shot.dur;
    if (u >= 1) ctx.camShot = null;
    else if (shot.type === 'intro') {
      // v1.03 intentional shots, timed by the sim's intro frames (not wall time, so a slow frame never leaves the camera
      // panning after FIGHT!): P1 lead hero shot, cut to P2 lead, cut wide and settle into fight framing in 0.8 s
      if (sim.phase !== 'intro') { ctx.camShot = null; ctx.hud.subtitle('', ''); }
      else {
        const L = sim.introLen || 105, T = sim.phaseT, settle = 48, heroes = sim.round === 1 && L > 60;
        const h1 = Math.round((L - settle) * .5), seg = !heroes || T >= L - settle ? 2 : T < h1 ? 0 : 1;
        if (seg !== shot.seg) {
          shot.seg = seg; shot.cut = true;
          if (seg < 2 && heroes) { const f = sim.f(seg); ctx.hud.subtitle(f.name, tagline(f.id, 'entry'), f.aura || f.color, 8); }   // cleared on the next cut
          else ctx.hud.subtitle('', '');
        }
        if (seg < 2) {
          const f = sim.f(seg), seg0 = seg === 0 ? 0 : h1, uu = (T - seg0) / Math.max(1, (seg === 0 ? h1 : L - settle - h1));
          const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), sideK = seg === 0 ? 1 : -1;   // 3/4 front, from the camera's side
          // v1.16 (Shun: Goro's club covered his face, his head under the HUD): tall fighters get a farther, higher
          // shot aimed at the head, so every hero shot shows the face below the top bar
          // the real head height of the model (a big rig like Goro's stands taller than its sim height)
          const hm = ctx.models[seg] && ctx.models[seg][sim.sides[seg].active], hb = hm && hm.userData.glb && hm.userData.glb.B.head;
          const hy = hb ? hb.getWorldPosition(_e).y - f.y : f.H * .9, Hh = Math.max(f.H, hy / .9);
          const dd = (2.2 + Hh * .62) * (1 - uu * .08), sdx = (px * .7 + fx * .7), sdz = (pz * .7 + fz * .7);
          target.set(f.x + sdx * dd, f.y + Hh * .5, f.z + sdz * dd); look.set(f.x, f.y + Math.max(f.H * .62, hy - Hh * .2), f.z); k = 1;
        } else {
          const u2 = Math.min(1, (T - (heroes ? L - settle : 0)) / (heroes ? settle : L)), e = 1 - (1 - u2) ** 3;
          const from = _d.set(mid.x + px * dist * 1.35, 2.2 + Hm * .4, mid.z + pz * dist * 1.35);
          if (shot.cut) { ctx.camPos.copy(from); ctx.camLook.copy(look); }
          target.lerpVectors(from, target, e); k = 1;
        }
        if (shot.cut) { ctx.camPos.copy(target); ctx.camLook.copy(look); shot.cut = false; }
      }
    } else if (shot.type === 'super' || shot.type === 'victory') {
      const f = sim.f(shot.side);
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      // v1.28.19 (Amber: "the cut in should have her face in it") the super close-up sat at chest height looking up at the
      // chest, so the face left the top of the frame. Lens at eye level, aimed between the chin and the eyes.
      const sup = shot.type === 'super', side = sup ? .5 : .4, dd = sup ? (2.5 - u * .5) * Math.max(1, f.H / 1.7) : 3.2 - u * .5;
      target.set(f.x + fx * dd + fz * side * dd, f.y + f.H * (sup ? .86 : .7), f.z + fz * dd - fx * side * dd);
      look.set(f.x, f.y + f.H * (sup ? .84 : .72), f.z); k = .2;
      if (shot.type === 'super' && u > .8) k = .1;
    } else if (shot.type === 'duel') {   // v1.54 both of them, side on, so the one cut (or the parry) is seen landing
      const p = sim.f(shot.side), q = sim.f(1 - shot.side), mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, H = Math.max(p.H, q.H);
      let nx = -dz / d, nz = dx / d; if (nx * (camera.position.x - mx) + nz * (camera.position.z - mz) < 0) { nx = -nx; nz = -nz; }
      const D = Math.max(3.6, H * 1.9, d * 1.15 + 1.6) * Math.max(1, 1.5 / camera.aspect); target.set(mx + nx * D, H * .62, mz + nz * D); look.set(mx, H * .52, mz); k = u < .15 ? .55 : .18;
    } else if (shot.type === 'transform') { // low, close, slow orbit while powering up; pull back hard on release
      const f = sim.f(shot.side);
      const fx2 = Math.sin(f.yaw), fz2 = Math.cos(f.yaw);
      const rel = shot.t > shot.rel, ur = rel ? Math.min(1, (shot.t - shot.rel) / .5) : 0, ub = Math.min(1, shot.t / shot.rel);
      const ang = -.7 + ub * .9 + ur * .3;
      const r = rel ? 2.9 + ur * 2.4 : (3.6 - ub * .9) * Math.max(1, f.H / 1.6);
      const cx = fx2 * Math.cos(ang) - fz2 * Math.sin(ang), cz = fx2 * Math.sin(ang) + fz2 * Math.cos(ang);
      target.set(f.x + cx * r, f.y + (rel ? f.H * .65 + ur * 1.1 : f.H * .35 + ub * .2), f.z + cz * r);
      look.set(f.x, f.y + f.H * (rel ? .6 : .58), f.z); k = rel ? .2 : shot.t < .3 ? .3 : .12;
      if (!rel) ctx.camShake = Math.max(ctx.camShake, .015 + ub * .03);
    } else if (shot.type === 'break') {   // v1.17 widen: pull back and up until the impact point and both bodies are in shot
      const e = 1 - (1 - Math.min(1, u * 1.6)) ** 3, at = shot.at;
      const lx = (mid.x + at.x) / 2, lz = (mid.z + at.z) / 2, spread = Math.hypot(at.x - mid.x, at.z - mid.z);
      const wd = Math.max(dist * 1.75, spread * 1.8 + 6);
      const wide = _d.set(lx + px * wd, (shot.kind === 'below' ? 5 : 3.2) + Hm * .3, lz + pz * wd);
      target.lerp(wide, e); look.lerp(_e.set(lx, shot.kind === 'below' ? .3 : 1.1, lz), e); k = .22;
    } else if (shot.type === 'tfScene') {   // v1.20b face (stir), slow orbit at the chest (build), low full figure (reveal)
      const q = ctx.tfScene, f = sim.f(shot.side); if (!q) { ctx.camShot = null; } else if (ctx.tfc) {
        const hm = ctx.models[shot.side][sim.sides[shot.side].active]; k = ctx.tfc.shot(q, f, sim.f(1 - shot.side), (hm && hm.userData.glb && hm.userData.glb.B) || {}, target, look, (om => (om && om.userData.glb && om.userData.glb.B) || {})(ctx.models[1 - shot.side][sim.sides[1 - shot.side].active])); shot.t = 0; shot.dur = 99;
      } else {
        const fx2 = Math.sin(f.yaw), fz2 = Math.cos(f.yaw), beat = q.beat;
        const u = beat === 0 ? q.t / Math.max(.1, q.T.stir) : beat === 1 ? (q.t - q.T.stir) / Math.max(.1, q.T.build) : (q.t - q.burst) / Math.max(.1, q.T.reveal);
        const hm = ctx.models[shot.side][sim.sides[shot.side].active], hb = hm && hm.userData.glb && hm.userData.glb.B.head, hy = hb ? hb.getWorldPosition(_e).y : f.y + f.H * .9;
        const d = beat === 0 ? (.95 + f.H * .25) * (1 - u * .12) : beat === 1 ? 1.7 + f.H * .45 - u * .3 : 1.7 + f.H * .75 + u * .4;
        const side = (beat === 0 ? .45 : beat === 1 ? 1.35 - u * .55 : 1.15) * (f.side ? -1 : 1);   // off the line to the opponent, so they never block the shot
        const cy = beat === 0 ? hy : beat === 1 ? hy - f.H * .15 : f.y + f.H * .32, ly = beat === 0 ? hy - .02 : beat === 1 ? hy - f.H * .2 : f.y + f.H * .6;
        target.set(f.x + (fx2 * Math.cos(side) - fz2 * Math.sin(side)) * d, cy, f.z + (fx2 * Math.sin(side) + fz2 * Math.cos(side)) * d);
        look.set(f.x, ly, f.z); k = beat === 2 && u < .1 ? .5 : .2; shot.t = 0; shot.dur = 99;
      }
    } else if (shot.type === 'breakLand') {   // after the reveal: start wide and ease back into fight framing as the body lands
      k = .05 + u * .1;
      if (ctx.fall) { look.y += Math.max(0, ctx.dropY) * .6; target.y += Math.max(0, ctx.dropY) * .25; shot.t = 0; k = .2; }   // v1.28.5 follow the drop down
    } else if (shot.type === 'swarm') {   // v1.28 the whole ring in frame: high, a little wider, a slow drift
      const ang = Math.atan2(px, pz) + .35 + u * .35;
      target.set(shot.cx + Math.sin(ang) * 5.8, 5.2, shot.cz + Math.cos(ang) * 5.8); look.set(shot.cx, .5, shot.cz); k = .16;   // high enough that the ring reads as a circle
    } else if (shot.type === 'cine') { // cinematic super: slow orbit around attacker and victim, low angle
      const f = sim.f(shot.side), o = sim.f(1 - shot.side);
      const cx = (f.x + o.x) / 2, cz = (f.z + o.z) / 2, cy = Math.max(f.y, o.y);
      const ang = Math.atan2(px, pz) + (u - .5) * 2.4;
      const r = 3.4 + Math.sin(u * Math.PI) * .8;
      target.set(cx + Math.sin(ang) * r, .7 + cy * .8 + u * .6, cz + Math.cos(ang) * r); look.set(cx, .9 + cy * .7, cz); k = .14;
    } else if (shot.type === 'ringout') {   // v1.30 beside the edge: the side of the stone, the drop and the body all in one picture
      const f = sim.f(shot.side), d = Math.hypot(f.x, f.z) || 1, ox = f.x / d, oz = f.z / d, w = camera.aspect < 1 ? 1.5 : 1;
      let tx = -oz, tz = ox; if (tx * (ctx.camPos.x - mid.x) + tz * (ctx.camPos.z - mid.z) < 0) { tx = -tx; tz = -tz; }
      const ex = ox * (d - .9), ez = oz * (d - .9); ctx.root.classList.toggle('cw3d-thrown', shot.t < shot.dur - .25 && sim.phase !== 'fight');   // nothing over the body while it falls
      if (sim.ring && sim.ring.far - sim.ring.r < 3) { target.set(ex + tx * 4.5 * w - ox * .8, 1.75 + Math.max(0, f.y) * .35, ez + tz * 4.5 * w - oz * .8); look.set(f.x * .97, f.y * .92 + (f.ro && f.ro.phase === 'fall' ? .75 : .35), f.z * .97); k = .3; }   // a barrier close behind the ring: look over the edge from above
      else { target.set(ex + tx * 5.4 * w + ox * 1.6, .75 + u * .3, ez + tz * 5.4 * w + oz * 1.6); look.set(ex + (f.x - ex) * .7, f.y * .85 + (f.ro && f.ro.phase === 'fall' ? .7 : .3), ez + (f.z - ez) * .7); k = .3; }
    } else if (shot.type === 'ko') {
      const f = sim.f(shot.side);
      const ang = u * 1.6;
      target.set(f.x + Math.cos(ang) * 3.6, 1.0 + u * 1.2, f.z + Math.sin(ang) * 3.6); look.set(f.x, Math.max(.4, f.y + .5), f.z); k = .12;
    }
  }
  if (ctx.fall && ctx.fall.kind) k = sequenceCamera(ctx, target, look, px, pz);   // v1.30
  // catch up hard when a fighter is about to leave the shot (knockback, launches, dashes), ease otherwise
  if (!shot && !(ctx.fall && ctx.fall.kind)) {
    camera.position.copy(ctx.camPos); camera.lookAt(ctx.camLook); camera.updateMatrixWorld();
    let out = 0;
    for (const f of [a, b]) for (const hy of [.05, f.H * .95]) { _q1v.set(f.x, f.y + hy, f.z).project(camera); out = Math.max(out, Math.abs(_q1v.x) - .82, _q1v.y - (f.y > .05 ? 1.08 : .72), -.92 - _q1v.y, _q1v.z > 1 ? 1 : 0); }
    if (out > 0) k = Math.min(ctx.calm ? .3 : .45, .12 + out * 1.6);
    ctx.camK = (ctx.camK ?? k) + (k - (ctx.camK ?? k)) * Math.min(1, dt * 14); k = ctx.camK;   // speeds up and slows down instead of snapping between the two
  }
  // v1.46 a side step has to be seen: the camera used to swing round with the fighter, so on screen he never moved. It now holds still for the step, then comes round
  { const st = [a, b].some(f => f.state === 'side' || (f.state === 'roll' && f.rollKind === 'side')); ctx.sideT = st ? (ctx.sideT || 0) + dt : 0; const wantLag = st ? (ctx.sideT < .5 ? 1 : .55) : 0, L = ctx.sideLag || 0; ctx.sideLag = L + (wantLag - L) * Math.min(1, dt * (wantLag > L ? 30 : st ? 3 : 2.6)); if (!ctx.camShot && ctx.sideLag > .01) k *= 1 - .9 * ctx.sideLag; }
  ctx.camPos.lerp(target, Math.min(1, k * dt * 60));
  ctx.camLook.lerp(look, Math.min(1, k * 1.4 * dt * 60));
  camera.position.copy(ctx.camPos);
  if (ctx.calm) ctx.camShake = Math.min(ctx.camShake, .03);
  if (ctx.camShake > 0) {
    const q = ctx.time, a = ctx.camShake * .8; camera.position.x += (Math.sin(q * 61) + Math.sin(q * 83 + 1.7)) * .5 * a; camera.position.y += (Math.sin(q * 71 + .6) + Math.sin(q * 53 + 2.9)) * .5 * a;   // a rumble, not a new random spot every frame
    ctx.camShake = Math.max(0, ctx.camShake - dt * .6);
  }
  const ck = ctx.camKick; if (ck) {   // the spring: one push, one small swing back
    for (let left = Math.min(.05, dt); left > 1e-6; left -= .008) { const h = Math.min(.008, left); for (const x of ['x', 'z']) { ck['v' + x] += (-900 * ck[x] - 34 * ck['v' + x]) * h; ck[x] += ck['v' + x] * h; } }
    camera.position.x += ck.x; camera.position.z += ck.z; _ckL.set(ctx.camLook.x + ck.x * .6, ctx.camLook.y, ctx.camLook.z + ck.z * .6);
    if (Math.abs(ck.x) + Math.abs(ck.z) + (Math.abs(ck.vx) + Math.abs(ck.vz)) * .02 < .0008) ctx.camKick = null; }
  camera.lookAt(ck ? _ckL : ctx.camLook); if (ctx.camRoll && ctx.fall) camera.rotateZ(ctx.camRoll * (ctx.calm ? .3 : 1)); else ctx.camRoll = 0;
  if (!(ctx.fall && ctx.fall.phase) && !(ctx.camShot && ctx.camShot.type === 'ringout') && ctx.root.classList.contains('cw3d-thrown')) ctx.root.classList.remove('cw3d-thrown');
  // shadow camera follows action
  const key = ctx.stage.key; key.position.set(mid.x + 6, 12, mid.z + 8); key.target.position.set(mid.x, 0, mid.z);
}

function render(dt) {
  const { sim, fx, hud, camera, stage } = ctx;
  ctx.frame = (ctx.frame || 0) + 1;
  const slow = sim.slowmo > 0 || sim.hitstop > 0 ? .35 : 1;
  if (ctx.breakT > 0 || ctx.breakRevealT >= 0) updateStageBreak(dt); else prepareNext(ctx, dt);
  if (ctx.fall) updateFall(dt);
  if (ctx.tfScene) updateTfScene(dt);
  if (ctx.grassKick) { const dk = Math.exp(-dt * 3.5); ctx.grassKick[0] *= dk; ctx.grassKick[1] *= dk; }
  updateModels(dt);
  updateSwarmFX(dt);
  updateGhosts(dt);
  updateCamera(dt);
  hud.vignette.style.opacity = 1 + (ctx.vignette || 0) * 1.6; hud.vignette.style.background = ctx.vignette ? 'radial-gradient(ellipse at center,transparent 30%,rgba(0,0,0,.85) 100%)' : '';
  fx.update(dt * slow, camera, dt);
  if (stage.colors) fx.ambient(_a.set(ctx.camLook.x, 0, ctx.camLook.z), stage);
  clearSight(ctx);
  if (stage.kit) { const acts = []; for (const sd of ctx.sim.sides) { const f = sd.team[sd.active]; if (f && f.state !== 'out') { const gk = (ctx.grassKick && ctx.grassKick[sd === ctx.sim.sides[0] ? 0 : 1]) || 0; acts.push({ x: f.x, z: f.z, r: (.9 + f.H * .25) * (1 + gk * .6), k: 1 + gk }); } } stage.kit.setView(camera.position, ctx.camLook, acts); }
  if (stage.update) stage.update(dt, performance.now() / 1000);
  if (ctx.detail) { if (!ctx.detail.cam) ctx.detail.attachCamera(ctx.camera); ctx.detail.update(dt, performance.now() / 1000); }
  if (ctx.destruction) {
    ctx.destruction.update(dt);
    // v1.02: shots and beams that fly into the scenery hit it
    for (const p of sim.projectiles) if (!(p.delay > 0)) ctx.destruction.projectileTouch(p.id, p.x, p.y, p.z, p.size || .3, p.pow || 1);
    sim.beams.forEach((b, i) => { if (!b) return; for (let d = 2; d < b.len; d += 1.2) ctx.destruction.projectileTouch('beam' + i + ':' + Math.floor(sim.frame / 10), b.x + b.dx * d, b.y, b.z + b.dz * d, .6, 1.6); });
  }
  if (/[?&]fps=1/.test(location.search)) {   // performance overlay for testing on real hardware
    const P = ctx.fpsO || (ctx.fpsO = { t: 0, n: 0, el: Object.assign(document.createElement('div'), { style: 'position:fixed;left:8px;bottom:60px;z-index:99;font:12px monospace;color:#9f9;background:rgba(0,0,0,.6);padding:4px 8px;pointer-events:none' }) });
    if (!P.el.parentNode) document.body.appendChild(P.el);
    P.t += dt; P.n++; if (P.t > .5) { const i = renderer.info.render; P.el.textContent = `${Math.round(P.n / P.t)} fps · ${i.calls} calls · ${(i.triangles / 1000).toFixed(0)}k tris · ${ctx.stage.kit ? ctx.stage.kit.stats.instances + ' kit instances · ' : ''}damage: ${ctx.destruction ? ['intact', 'light', 'heavy', 'devastated'][ctx.destruction.state] : '-'}`; P.t = 0; P.n = 0; }
  }
  if (stage.fadeOccluders) stage.fadeOccluders(camera.position, ctx.camLook, dt);
  hud.update(sim);
  // v1.28.17 the bloom follows the same glare budget: beams and supers still bloom harder, but the total is capped, the
  // threshold rises (only the hottest cores glow) and the exposure dips a little while the screen is crowded with light
  { const gs = fx.glareScale ?? 1;
    bloom.strength = Math.min(.95, .62 + (sim.beams[0] || sim.beams[1] ? .33 : 0) + (sim.superFreeze > 0 ? .25 : 0)) * (.5 + .5 * gs);
    bloom.threshold = .82 + .2 * (1 - gs);
    if (ctx.tfScene && ctx.tfScene.beat < 2) { bloom.strength = .34; bloom.threshold = 1; }   // v1.44 close-ups: a white coat must not glare over the face
    renderer.toneMappingExposure = 1.05 - .14 * (1 - gs); }
  updateJumbotron(dt);
  renderer.info.autoReset = false; renderer.info.reset();   // v1.28.17 count the whole frame (scene + bloom passes), not just the last pass
  updateWarp(); const gq = gpuTimerBegin(), td = performance.now(); composer.render(dt); if (ctx.pm) ctx.pm.draw = (ctx.pm.draw || 0) * .95 + (performance.now() - td) * .05; gpuTimerEnd(gq);
  if (ctx.pm) { const ri = renderer.info.render; (ctx.pm.dr || (ctx.pm.dr = [])).push(ri.calls); (ctx.pm.tr || (ctx.pm.tr = [])).push(ri.triangles); if (ctx.pm.dr.length > 20000) { ctx.pm.dr.splice(0, 10000); ctx.pm.tr.splice(0, 10000); } }
}

// v1.28 (Amber): the Badge Trials final's big screen carries the live fight. A broadcast camera beside the fighters renders
// into the screen's texture at low resolution, every other frame (every fourth on the lightest settings), never on Potato.
const _jc = new THREE.PerspectiveCamera(30, 16 / 9, .1, 200), _jm = new THREE.Vector3(), _jp = new THREE.Vector3();
function updateJumbotron(dt) {
  const J = ctx.stage && ctx.stage.jumbo; if (!J) return;
  const t = perfTier();   // 0 ultra .. 4 potato
  J.n = (J.n || 0) + 1; if (t >= 4 || J.n % (t >= 3 ? 4 : 2)) return;
  const a = ctx.sim.f(0), b = ctx.sim.f(1);
  _jm.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  let dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const side = J.side || (J.side = 1), dist = 3.4 + L * .75;
  J.sway = (J.sway || 0) + dt * .25;
  _jp.set(_jm.x - dz * dist * side + dx * Math.sin(J.sway) * 1.2, 1.7 + Math.max(a.y, b.y) * .5, _jm.z + dx * dist * side + dz * Math.sin(J.sway) * 1.2);
  _jc.position.copy(_jp); _jc.lookAt(_jm.x, 1.05 + Math.max(a.y, b.y) * .5, _jm.z);
  const prev = renderer.getRenderTarget(); J.group.visible = false;
  renderer.setRenderTarget(J.rt); renderer.render(ctx.scene, _jc); renderer.setRenderTarget(prev);
  J.group.visible = true;
}

// ---------------------------------------------------------------------------
// Netplay glue (transport lives in net.js)
// ---------------------------------------------------------------------------
function setupNet(c) {
  const net = c.net;
  net.pendingEvents = [];
  net.onMessage = msg => {
    if (!ctx) return;
    if (msg.k === 'in' && net.role === 'host') { ctx.remoteInput = msg.v; const L = ctx.remoteTap ||= {}; for (const k of ['light', 'heavy', 'special', 'throw', 'ult', 'tag', 'up', 'side']) if (msg.v && msg.v[k]) L[k] = msg.v[k]; }   // a press and its release can land together: never lose the press
    if (msg.k === 'st' && net.role === 'guest') ctx.snapQueue.push(msg);
    if (msg.k === 'bye') { ctx.hud.say('OPPONENT LEFT', true, 200); }
  };
  net.sendFrame = 0;
}
function hostBroadcast() {
  const net = ctx.net; net.sendFrame++;
  if ((net.sendFrame % 2 === 0 || net.pendingEvents.length) && !(net.busy && net.busy())) {   // v1.46.1 a full line: skip this picture instead of queueing it (a queue is what lag is)
    net.send({ k: 'st', s: ctx.sim.snapshot(), e: net.pendingEvents.splice(0) });
  }
}
function guestStep() {
  const net = ctx.net;
  // send local input every frame (cheap)
  const s = net.localSide, f = ctx.sim.f(s), o = ctx.sim.f(1 - s);
  { const v = toRelative(rawFor(s), f, o, ctx.camera), j = JSON.stringify(v); net.inN = (net.inN || 0) + 1; if (j !== net.lastIn || net.inN >= 10) { net.lastIn = j; net.inN = 0; net.send({ k: 'in', v }); } } tapped.clear();   // only when something changed (or 6 times a second)
  // apply newest snapshot, play all queued events
  if (ctx.snapQueue.length) {
    const q = ctx.snapQueue.splice(0);
    const lastSnap = q[q.length - 1].s;
    const evs = [];
    for (const m of q) evs.push(...(m.e || []));
    const prev = { a: ctx.sim.f(0), b: ctx.sim.f(1) };
    ctx.sim.applySnapshot(lastSnap);
    handleEvents(evs);
  }
  net.lag = (net.lag || 0) + 1;
  ctx.hud.netLine.textContent = net.status ? net.status() : '';
}


// ---------------------------------------------------------------------------
// v0.98 prepareFight: called by the VS screen before its 3-2-1. Downloads every rigged body the match can show (both
// teams, bench included, plus transformation forms) and uploads their textures to the GPU, so the arena opens with the
// real models already drawn. Rejects with err.failures = [{ id, variant, path, reason }] so the menu can offer Retry/Back.
async function prepareFight(o = {}, onProgress) {
  await meshIndexReady;
  // v1.57: only the outfit someone picked is loaded, not every outfit the fighter owns (o.outfits: [[n, ...], [n, ...]], like start())
  const altsOf = (e, s, i) => { const a = (e && e.alts) || [], n = o.outfits && o.outfits[s] ? o.outfits[s][i] || 0 : -1; return n < 0 ? a : n > 0 && a.length ? [a[(n - 1) % a.length]] : []; };
  freeModels((o.teams || []).flatMap((team, s) => (team || []).map((id, i) => [id, s, i])).filter(x => x[0]).flatMap(([id, s, i]) => { const g = glbIdFor(id, o.dummyType), e = glbEntry(g); return [g, ...altsOf(e, s, i)]; }), (o.teams || []).flat().filter(Boolean));
  const jobs = [];
  (o.teams || []).forEach((team, s) => (team || []).forEach((id, i) => {
    const gid = glbIdFor(id, o.dummyType), e = devGLB(gid) || glbEntry(gid); if (!e) return;   // no rigged model: uses its art
    jobs.push({ id: gid, variant: 'base', path: e.glb, run: () => loadGLB(gid, e, i === 0 ? 9 : 7) });
    for (const [form, path] of Object.entries(e.forms || {})) jobs.push({ id: gid, variant: form, path, run: () => loadGLB(gid + ':' + form, { glb: path, yaw: e.yaw }, 4) });
    for (const aid of altsOf(e, s, i)) { const ae = glbEntry(aid); if (ae) jobs.push({ id: aid, variant: 'alt', path: ae.glb, run: () => loadGLB(aid, ae, 5) }); }
  }));
  // animation clips this matchup uses (their sets in assets/anim/library.json) load with the models, before the countdown
  const animIds = [...new Set((o.teams || []).flat().filter(Boolean))];
  if (o.stageId) jobs.push({ id: 'props', variant: o.stageId, path: 'assets/props/index.json', run: () => preloadStageProps(o.stageId) });   // authored stage props
  if (animIds.length) jobs.push({ id: 'anim', variant: 'clips', path: 'assets/anim/library.json', run: () => Promise.all(animIds.map(id => { const a = lookFor(id).arch; return preloadFor(id, a, profileFor(id, a).style); })) });
  let done = 0; const total = jobs.length; if (onProgress) onProgress(0, total);
  const t0 = performance.now();
  const res = await Promise.allSettled(jobs.map(j => j.run().then(g => { done++; if (onProgress) onProgress(done, total); return g; })));
  const failures = res.map((r, k) => r.status === 'rejected' ? { id: jobs[k].id, variant: jobs[k].variant, path: jobs[k].path, reason: (r.reason && r.reason.reason) || String(r.reason) } : null).filter(Boolean);
  if (failures.length) { failures.forEach(f => console.error('[CW3D] fighter model failed to load', f)); const er = new Error('fighter models failed to load'); er.failures = failures; throw er; }
  const r = ensureRenderer(null);
  const cap = (o.teams || []).some(t => t && t.length > 1) ? 1024 : 0;
  for (const x of res) if (x.value && x.value.scene) capTexturesTo(x.value.scene, cap);   // v1.28.17 before the upload below
  for (const x of res) if (x.value && x.value.scene) x.value.scene.traverse(n => {
    if (!n.isMesh) return;
    for (const m of [].concat(n.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (m && m[k]) r.initTexture(m[k]);
  });
  const ms = Math.round(performance.now() - t0);
  console.info('[CW3D] fight prepared:', total, 'models in', ms, 'ms');
  return { total, ms };
}

// ---------------------------------------------------------------------------
// Menu previews: one offscreen renderer draws rotating 3D fighters into any number of 2D canvases.
// ---------------------------------------------------------------------------
const pv = { list: [], renderer: null, scene: null, camera: null, models: new Map(), raf: 0, t: 0, ring: null };
function pvInit() {
  if (pv.renderer) return;
  pv.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  pv.renderer.setPixelRatio(1); pv.renderer.setSize(360, 480, false);
  pv.renderer.toneMapping = THREE.ACESFilmicToneMapping; pv.renderer.outputColorSpace = THREE.SRGBColorSpace;
  pv.scene = new THREE.Scene();
  pv.scene.add(new THREE.HemisphereLight('#c8d0ff', '#3a2418', 1.5));
  const key = new THREE.DirectionalLight('#fff0dc', 2.6); key.position.set(2, 4, 5); pv.scene.add(key);
  pv.rim = new THREE.DirectionalLight('#ff4a6a', 3); pv.rim.position.set(-3, 2, -4); pv.scene.add(pv.rim);
  // v1.01 select screen: the arena's side light (P1 red, P2 blue) outlines the fighter from behind and spills onto the
  // near side; the key dims a touch so the colour reads
  pv.kick = new THREE.DirectionalLight('#ff2a2a', 0); pv.kick.position.set(-4, 1.2, 1.5); pv.scene.add(pv.kick);
  pv.key = key;
  pv.camera = new THREE.PerspectiveCamera(30, 360 / 480, .1, 50);
  pv.ring = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 48), new THREE.MeshBasicMaterial({ color: '#ff4a6a', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pv.ring.rotation.x = -Math.PI / 2; pv.ring.position.y = .01; pv.scene.add(pv.ring);
}
function pvModel(id, palette = 0, glbKey = id) {
  const key = id + ':' + palette + ':' + glbKey;   // v1.28: outfit (alternate model) is part of the key
  if (!pv.models.has(key)) { const m = buildFighterModel(id, palette); m.visible = false; pv.scene.add(m); pv.models.set(key, m); }
  return pv.models.get(key);
}
function preview(canvas, id, opts = {}) {
  if (!canvas) return;
  pvInit();
  let e = pv.list.find(x => x.canvas === canvas);
  if (!e) { e = { canvas, ctx: canvas.getContext('2d') }; pv.list.push(e); }
  if (e.id !== id) { e.drawn = null; e.loadingName = opts.name || id; }   // the last frame stays only as a dimmed, labelled placeholder
  e.id = id; e.palette = opts.palette || 0; e.mirror = !!opts.mirror; e.pose = opts.pose || 'stance'; e.angle = opts.mirror ? -.5 : .5;
  e.outfit = opts.outfit || 0; e.glbId = altGlbId(opts.glbId || id, e.outfit); e.portrait = null;   // v1.07: no card art behind or in place of the model
  // facing inward (P1 looks right, P2 looks left) with only a small sway, so the pose reads; fixed yaw on request
  e.yaw = opts.yaw; e.sway = opts.sway ?? .18; e.ring = opts.ring !== false; e.side = opts.side || null;
  if (!pv.raf) pv.raf = requestAnimationFrame(pvLoop);
}
const PV_STANCE = { striker: 'stance', blade: 'stanceBlade', assassin: 'stanceBlade', brute: 'stanceBrute', mystic: 'stanceMystic', dummy: 'stance' };
function pvLoop(now) {
  pv.raf = 0;
  pv.list = pv.list.filter(e => e.canvas.isConnected);
  if (!pv.list.length) return;
  pv.raf = requestAnimationFrame(pvLoop);
  if (running) return; // the fight owns the GPU
  if (now - (pv.last || 0) < 30) return; pv.last = now;
  pv.t += .033;
  // v0.99: every preview on screen shares one scale, framed to the tallest fighter shown (both picks stay proportional,
  // and a lone pick fills its panel)
  const shown = pv.list.filter(e => e.canvas.offsetParent);
  const frameH = Math.max(1.45, ...shown.map(e => (lookFor(e.id).h || 170) / 100));
  for (const e of pv.list) {
    if (!e.canvas.offsetParent) continue;
    const m = pvModel(e.id, e.palette, e.glbId); const L = lookFor(e.id); const rig = m.userData.rig;
    pv.models.forEach(o => o.visible = false); m.visible = true;
    // characters with art show the same picture they fight with (and the same colourway)
    pv.sprites = pv.sprites || {};
    Object.values(pv.sprites).forEach(sp => sp.update({ visible: false }));
    // v0.98: the rigged model the fighter fights with; until it (or the art) is ready, the portrait with a loading badge
    let waitMsg = null;
    const ge = meshReadyFlag ? glbEntry(e.glbId) : null;
    if (!meshReadyFlag) waitMsg = 'LOADING';
    else if (ge) {
      if (!m.userData.glbBase) {
        const g = glbNow(e.glbId, ge);
        if (g) { attachGLB(m, g, ge, L.h / 100); setGLBHue(m, e.palette); }
        else {
          if (!m.userData.glbReq) { m.userData.glbReq = true; loadGLB(e.glbId, ge, 10).catch(err => { m.userData.glbFail = true; console.error('[CW3D] preview model failed', { fighter: e.glbId, path: ge.glb, reason: err.reason || String(err) }); }); }
          waitMsg = m.userData.glbFail ? 'MODEL FAILED TO LOAD' : 'LOADING 3D';
        }
      }
    } else if (spriteReadyFlag && hasSprites(e.id)) {
      const key = e.id + '|' + (e.palette % Math.max(1, paletteCount(e.id)));
      const sp = pv.sprites[key] || (pv.sprites[key] = new SpriteFighter(pv.scene, e.id, L.h / 100, '#ffffff', paletteCount(e.id) ? e.palette % paletteCount(e.id) : 0));
      if (sp.ready) {
        m.visible = false;
        sp.update({ visible: true, pose: 'idle', x: 0, y: 0, z: 0, yaw: 0, ox: e.mirror ? -1 : 1, oz: 0, camera: pv.camera, dt: .033 });
      } else waitMsg = 'LOADING';
    } else if (!spriteReadyFlag) waitMsg = 'LOADING';
    if (waitMsg) { pvPortrait(e, waitMsg); continue; }
    e.angle += .012;
    m.rotation.y = Math.sin(e.angle) * e.sway + (e.yaw !== undefined ? e.yaw : (e.mirror ? -.45 : .45));
    pv.ring.visible = e.ring;
    if (m.userData.glbBase && e.pose === 'stance') {
      // v1.00 character select: standing ready and alive (target: a paused Kingdom Hearts menu) - arms a little out,
      // elbows and knees soft, breathing, weight drifting from foot to foot. Procedural, so every fighter gets it.
      if (!rig.wpn0) rig.wpn0 = (rig.weapons || []).map(w => w.quaternion.clone());
      (rig.weapons || []).forEach((w, i) => { w.quaternion.copy(rig.wpn0[i]); w.rotateX(Math.PI / 2); });   // blades hang at the side
      if (rig.grip && rig.grip.drawn) (rig.weapons || []).forEach(w => { w.visible = false; });   // retractable blades stay in on select
      applyPose(rig, readyIdle(e.id, pv.t, L), 1, L.h / 178);
      m.updateMatrixWorld(true);
      (m.userData.anim || (m.userData.anim = new AnimGraph(m, e.id, L))).update({ state: 'stand' }, .033, () => followWeapons(rig, m.userData.glb.B), { state: 'select_idle', curl: 'relaxed' });
      // v1.28.17 the select screen runs the same hair / loc physics as a fight. Without it, long authored hair stayed in its
      // bind pose while the body leaned (Semuda's locs speared out of her back on the select screen)
      { const G = m.userData.glb; if (G && G.g) { if (m.userData.pvSecG !== G) { m.userData.pvSecG = G; try { m.userData.pvSec = new SecondaryRig(e.glbId || e.id, G.g, G.B, (L.h || 170) / 100); } catch (err) { m.userData.pvSec = null; } }
        const S = m.userData.pvSec; if (S && S.active) S.update(.033); } }
    } else {
      const base = POSES[e.pose !== 'stance' && POSES[e.pose] ? e.pose : (PV_STANCE[L.arch] || 'stance')];
      const p = lerpPose(base, base, 0, ctx_pose);
      p.chest[0] += Math.sin(pv.t * 3) * .04; p.hy += Math.sin(pv.t * 3) * .01;
      applyPose(rig, p, .25, L.h / 178);
      if (m.userData.glbBase) { m.updateMatrixWorld(true); updateGLB(m); }
    }
    setExpression(m, 'confident', (pv.t + e.angle) % 3.4 < .1);
    for (const h of rig.hairStrands) h.pivot.rotation.x = h.rx + Math.sin(pv.t * 2 + h.len * 9) * .05;
    for (const c of rig.cloth) c.pivot.rotation.x = .06 + Math.sin(pv.t * 2 + c.base) * .04;
    if (e.side) {
      const red = e.side === 'p1', out = red ? -1 : 1;
      pv.rim.color.set(red ? '#ff2a22' : '#2f6bff'); pv.rim.intensity = 9; pv.rim.position.set(3.2 * out, 2.4, -3.6);
      pv.kick.color.set(red ? '#ff3a2a' : '#3a78ff'); pv.kick.intensity = 1.6; pv.kick.position.set(4 * out, 1.2, 1.5);
      pv.key.intensity = 2.1; pv.ring.material.color.set(red ? '#ff3030' : '#3f7dff');
    } else {
      pv.rim.color.set(L.aura); pv.rim.intensity = 3; pv.rim.position.set(-3, 2, -4); pv.kick.intensity = 0; pv.key.intensity = 2.6; pv.ring.material.color.set(L.aura);
    }
    // framed to the tallest fighter shown (+ room for hair), so heights read relative to each other at the largest size
    const w = e.canvas.width = e.canvas.clientWidth || 300, h = e.canvas.height = e.canvas.clientHeight || 400;
    pv.camera.aspect = w / h; pv.camera.updateProjectionMatrix(); pv.renderer.setSize(w, h, false);
    const span = frameH * 1.16 + .06, half = span / 2, tanV = Math.tan(THREE.MathUtils.degToRad(pv.camera.fov / 2));
    const dist = Math.max(half / tanV, (frameH * .32) / (tanV * pv.camera.aspect));   // the wider of height or shoulders
    pv.camera.position.set(0, half - .04, dist); pv.camera.lookAt(0, half - .04, 0);
    pv.renderer.render(pv.scene, pv.camera);
    e.ctx.clearRect(0, 0, w, h); e.ctx.drawImage(pv.renderer.domElement, 0, 0, w, h);
    if (!m.userData.glbBase && !m.visible) pvFallbackTag(e, w, h);   // flat sprite art standing in for a missing rig
    if (!e.snap) e.snap = document.createElement('canvas');
    if (pv.t - (e.snapT || 0) > .3) { e.snapT = pv.t; e.snap.width = w; e.snap.height = h; e.snap.getContext('2d').drawImage(e.canvas, 0, 0); }
    e.loadingName = null;
  }
}
const ctx_pose = lerpPose(POSES.stance, POSES.stance, 0);
// v1.00 ready idle for character select. breath: in over ~40%, out over ~60% of a 3.4-4.6 s cycle (bigger fighters
// breathe slower); a slower weight shift rolls the hips over one foot then the other; each fighter has its own phase.
const idlePose = Object.fromEntries(JOINTS.map(j => [j, [0, 0, 0]]));
function readyIdle(id, t, L) {
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  const period = 3.4 + Math.min(1.2, Math.max(0, ((L.h || 170) - 150) / 50)), ph = h / 997;
  const u = ((t / period) + ph) % 1;
  const br = u < .4 ? .5 - .5 * Math.cos(u / .4 * Math.PI) : .5 + .5 * Math.cos((u - .4) / .6 * Math.PI);   // 0..1..0
  const sw = Math.sin((t / (period * 2.3) + ph) * Math.PI * 2);                                           // weight shift -1..1
  const look = Math.sin((t / 7.3 + ph * 3) * Math.PI * 2);
  const P = idlePose, set = (j, x, y, z) => { P[j][0] = x; P[j][1] = y; P[j][2] = z; };
  P.hy = -.03 + br * .008 - Math.abs(sw) * .005; P.hx = sw * .018; P.hz = 0; P.lie = false;
  set('hips', 0, sw * .035, -sw * .035);
  set('spine', .04 - br * .02, -sw * .02, sw * .02);
  set('chest', -.01 - br * .085, sw * .015, 0);                    // chest lifts on the in-breath
  set('neck', .02 + br * .03, 0, 0);
  set('head', -.03 + br * .01, look * .06, -sw * .015);
  // arms a little out and forward, elbows soft; the shoulders rise and the arms float out slightly as he breathes in
  set('uaL', -.2 - br * .05, .08, .26 + br * .06); set('faL', -.62 - br * .08, 0, 0); set('handL', .18, 0, -.12);
  set('uaR', -.2 - br * .05, -.08, -.26 - br * .06); set('faR', -.62 - br * .08, 0, 0); set('handR', .18, 0, .12);
  // feet a little apart, knees soft; the leg taking the weight straightens a touch
  set('thL', -.08 - Math.max(0, -sw) * .04, .1, .08); set('shL', .16 + Math.max(0, -sw) * .08, 0, 0); set('ftL', -.08, 0, 0);
  set('thR', -.05 - Math.max(0, sw) * .04, -.1, -.08); set('shR', .14 + Math.max(0, sw) * .08, 0, 0); set('ftR', -.09, 0, 0);
  return P;
}
// portrait stand-in for a preview whose model is still on its way (the card art, with a small status badge)
// v1.46.1 let go of fighters from earlier matches and, on a phone, of the menu's own 3D view while a fight or a sport is on
function freeModels(keep = [], ids = []) {
  if (running) return 0; ghostCache.clear();
  if (pv.renderer && (SMALL_DEVICE || pv.models.size > 8)) { for (const m of pv.models.values()) pv.scene.remove(m); pv.models.clear(); if (SMALL_DEVICE) { try { pv.renderer.dispose(); pv.renderer.forceContextLoss(); } catch (e) {} pv.renderer = null; } }
  if (SMALL_DEVICE) trimSources(new Set((ids || []).flatMap(id => { const a = lookFor(id).arch; return sourcesFor(id, a, profileFor(id, a).style); })));
  return trimModels(new Set(keep));
}
const pvImgs = new Map();
// v1.07 loading treatment (Character Select brief): no framed card stands in for the model. While the next fighter
// loads, the panel keeps the previous model's last frame, dimmed, under a quiet "LOADING <NAME>" line, so one fighter's
// name is never paired with another's model as if it were ready. With nothing drawn yet, just the floor glow and label.
function pvPortrait(e, msg) {
  const w = e.canvas.width = e.canvas.clientWidth || 300, h = e.canvas.height = e.canvas.clientHeight || 400, c = e.ctx;
  c.clearRect(0, 0, w, h);
  if (e.snap && e.snap.width) { c.globalAlpha = .28; c.filter = 'grayscale(.7) blur(1px)'; c.drawImage(e.snap, 0, 0, w, h); c.filter = 'none'; c.globalAlpha = 1; }
  else { const g = c.createRadialGradient(w / 2, h * .9, 4, w / 2, h * .9, w * .45); g.addColorStop(0, e.side === 'p2' ? 'rgba(60,110,255,.22)' : e.side === 'p1' ? 'rgba(255,60,50,.22)' : 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  const failed = msg === 'MODEL FAILED TO LOAD', name = String(e.loadingName || e.id || '').replace(/_/g, ' ').toUpperCase();
  const label = failed ? (STR.failed || msg) : STR.loading ? fill('loading', { name }) : `LOADING ${name}`;
  const t = performance.now() / 400, by = h - 40;
  c.font = '600 12px system-ui, "Noto Sans JP", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const bw = Math.min(w * .9, c.measureText(label).width + 40), bx = (w - bw) / 2;
  c.fillStyle = 'rgba(8,8,14,.72)'; c.fillRect(bx, by, bw, 24);
  c.fillStyle = failed ? '#ff6a6a' : '#f2d48a'; c.globalAlpha = failed ? 1 : .65 + .35 * Math.sin(t * 2);
  c.fillText(label, w / 2, by + 12); c.globalAlpha = 1;
}
// a clearly labelled 2D fallback for a fighter with no 3D rig yet (e.g. Dante): drawn over the sprite every frame
function pvFallbackTag(e, w, h) {
  const c = e.ctx, label = STR.noRig || '2D ART · NO 3D MODEL YET';
  c.font = '600 11px system-ui, "Noto Sans JP", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const bw = Math.min(w * .92, c.measureText(label).width + 28), bx = (w - bw) / 2, by = 10;
  c.fillStyle = 'rgba(8,8,14,.75)'; c.fillRect(bx, by, bw, 22); c.strokeStyle = 'rgba(242,212,138,.6)'; c.strokeRect(bx + .5, by + .5, bw - 1, 21);
  c.fillStyle = '#f2d48a'; c.fillText(label, w / 2, by + 11);
}

// ---------------------------------------------------------------------------
// Test hook: advance the paused fight n frames with a scripted P1 input (used by tools/*.py capture scripts)
// v1.17 test hook: advance the REAL loop by a fixed dt (unlike debugStep, this goes through the stage-break slow motion,
// the hold under the flash cut and the arena gate exactly as play does)
function debugFrame(n = 1, dt = 1 / 60) { if (!ctx) return; ctx.manualLoop = true; ctx.frozenRender = false; ctx.paused = false; for (let i = 0; i < n && ctx; i++) frameBody(dt); }
function debugStep(n, p1 = {}, renderEach = true) {
  if (!ctx) return; ctx.paused = true; ctx.frozenRender = true;
  for (let k = 0; k < n; k++) {
    const inp = Object.assign(blankInput(), typeof p1 === 'function' ? p1(k) : p1);
    ctx.sim.step([inp, ctx.brains[1] ? ctx.brains[1].think(ctx.sim, 1) : blankInput()]);
    handleEvents(ctx.sim.events.splice(0));
    if (renderEach) { ctx.time += STEP; render(STEP); }
  }
}


// Stage textures are cached so the versus countdown can warm the arena before the cut (no hitch on the first frame)
THREE.Cache.enabled = true;
// v1.47.3 that cache is for stage pictures. It also kept the whole downloaded file of every fighter and animation for the rest of the visit (5-14 MB
// each, never used again: mesh3d and animlib keep their own parsed copies). Raw files pass through now.
{ const add = THREE.Cache.add; THREE.Cache.add = function (key, file) { if (file instanceof ArrayBuffer) return; return add.call(this, key, file); }; }
const _preloader = new THREE.TextureLoader();
function preloadStage(url) { if (url) _preloader.load(url, () => {}, undefined, () => {}); }
// ---------------------------------------------------------------------------
// Stage select: a live 3D fly-around of the highlighted arena, drawn behind the stage-select skin.
// stagePreview(canvas, url, onReady) builds/swaps the arena; stagePreviewZoom(1) dollies in for the lock-in.
const _spLook = new THREE.Vector3(0, 1, 0);
const sp = { renderer: null, scene: null, camera: null, stage: null, url: '', canvas: null, raf: 0, a: .7, last: 0, z: 0, zt: 0, ready: false };
function stagePreview(canvas, url, onReady, stageId) {
  if (!canvas) { if (sp.raf) cancelAnimationFrame(sp.raf); sp.raf = 0; return; }
  if (!sp.renderer || sp.canvas !== canvas) {
    try {
      if (sp.renderer) sp.renderer.dispose();
      sp.canvas = canvas;
      sp.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { sp.renderer = null; return; } // no WebGL: the skin still works on its own
    sp.renderer.setPixelRatio(Math.min(1.5, pixelRatioFor()));
    applyShadows(sp.renderer, null);
    sp.renderer.toneMapping = THREE.ACESFilmicToneMapping; sp.renderer.toneMappingExposure = 1.1; sp.renderer.outputColorSpace = THREE.SRGBColorSpace;
    sp.scene = new THREE.Scene(); sp.camera = new THREE.PerspectiveCamera(48, 16 / 9, .1, 240);
    sp.url = ''; sp.stage = null;
  }
  if (url && url !== sp.url) {
    if (sp.stage) sp.stage.dispose();
    sp.url = url; sp.ready = false; sp.zt = 0;
    sp.stage = buildStage(sp.scene, url, () => { sp.ready = true; if (onReady) onReady(); }, stageId);
  } else if (onReady && sp.ready) onReady();
  if (!sp.raf) { sp.last = 0; sp.raf = requestAnimationFrame(spLoop); }
}
function stagePreviewZoom(t = 1) { sp.zt = t; }
function spLoop(now) {
  sp.raf = 0;
  if (!sp.canvas || !sp.canvas.isConnected || !sp.canvas.offsetParent || running || !sp.renderer) return; // restarted by the next stagePreview()
  sp.raf = requestAnimationFrame(spLoop);
  if (sp.last && now - sp.last < 32) return;
  const dt = sp.last ? Math.min(.1, (now - sp.last) / 1000) : .033; sp.last = now;
  sp.a += dt * .085; sp.z += (sp.zt - sp.z) * Math.min(1, dt * 4);
  const ease = sp.z * sp.z * (3 - 2 * sp.z);
  const r = 13 - ease * 7.5, hgt = 3.4 - ease * 1.6 + Math.sin(sp.a * 1.7) * .25;
  sp.camera.position.set(Math.sin(sp.a) * r, hgt, Math.cos(sp.a) * r);
  sp.camera.lookAt(Math.sin(sp.a + 1.2) * .8, 1.7, Math.cos(sp.a + 1.2) * .8);
  const w = sp.canvas.clientWidth || 640, h = sp.canvas.clientHeight || 360;
  if (sp.canvas.width !== Math.round(w * sp.renderer.getPixelRatio()) || sp.canvas.height !== Math.round(h * sp.renderer.getPixelRatio())) { sp.renderer.setSize(w, h, false); sp.camera.aspect = w / h; sp.camera.updateProjectionMatrix(); }
  if (sp.stage && sp.stage.kit) sp.stage.kit.setView(sp.camera.position, _spLook, []);
  if (sp.stage && sp.stage.update) sp.stage.update(dt, now / 1000);
  sp.renderer.render(sp.scene, sp.camera);
}

window.CW3D = { freeModels, debugFrame, perfStats, perfReset, _bloom: () => bloom, _r: () => renderer, _pv: () => pv,
  debugImpact: (eff = 'spike', pow = 1.5) => { const c = ctx; if (!c) return null; const f = c.sim.f(1); floorImpact({ x: f.x, y: 0, z: f.z, eff, pow, move: eff === 'slam' ? 'throw' : 'x' }); return { dmg: c.floorDmg || 0, broke: c.breakT > 0 }; },   // QA: one floor impact
  debugBreak: (kind = 'below', s = 1) => { const c = ctx; if (!c) return false; const f = c.sim.f(s); return tryStageBreak(kind, { x: f.x, y: 0, z: f.z }); },   // QA: force a stage break
  // v1.28 Aaron's unlocks: the first transformation a fighter can start a Versus match in (null when they have none)
  transformFor: id => { const k = KITS[id]; const t = k && ((k.transformStages && k.transformStages[0]) || k.transform); return t ? { id: t.id, label: t.label || 'Transformed' } : null; },
  outfitModel: (id, n) => altGlbId(id, n || 0), modelsKnown: meshIndexReady, hasOutfits: id => !!(glbEntry(id) && glbEntry(id).altNames), outfitsFor: id => (glbEntry(id) && glbEntry(id).altNames) || ['Main'], palettesFor: id => { if (meshReadyFlag && glbEntry(id)) return GLB_HUE_NAMES; const n = paletteNames(id); return n.length ? n : hasSprites(id) ? ['Canon'] : PALETTES.map(p => p ? p.name : 'Canon'); }, assetReport: () => (ctx && ctx.assetRows) || [], debugStep, palettes: PALETTES.map(p => p ? p.name : 'Canon'), start, stop, preview, prepareFight, glbIdFor, hasRig: id => !!(meshReadyFlag && glbEntry(id)), stagePreview, stagePreviewZoom, preloadStage, get running() { return running; }, get ctx() { return ctx; }, setStrings, version: '1.07' };
window.dispatchEvent(new Event('cw3d-ready'));
