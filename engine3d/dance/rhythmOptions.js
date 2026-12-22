// Calamity Dance Studio - Dance Battle options: key bindings and scroll speed (asked for by Aiden, 2026-12-21).
//
//   "You should make like an option menu where you can change your keybinds and also change your scroll speed."
//
//   lanesFor(battle)              -> [{ key: lane }] one map per player, ready for a keydown lookup
//   labelsFor(battle, player)     -> ['D','F','J','K'] when that player chose their own keys, else null
//   speedFor(battle, player)      -> 0.5 .. 3 (multiplies the difficulty's own scroll speed; note timing never changes)
//   openRhythmOptions(host, { players, onClose })   the panel (used by the setup screen and the pause menu)
//
// 1 player and 2 players are remembered separately, in this browser (cw.rhythmOpts). Controllers and touch are unchanged.
const KEY = 'cw.rhythmOpts';
const ARROWS = ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'], WASD = ['a', 's', 'w', 'd'], DFJK = ['d', 'f', 'j', 'k'];
const PRESETS = [['Arrows', ARROWS], ['WASD', WASD], ['DFJK', DFJK]];
const LANE_NAME = ['←', '↓', '↑', '→'], LANE_COL = ['#c86bff', '#3ab4ff', '#3cff9a', '#ff4f8a'];
const RESERVED = ['escape', 'enter', 'tab', 'shift', 'control', 'alt', 'meta', 'capslock', 'dead', 'process', 'unidentified'];
export const MIN_SPEED = .5, MAX_SPEED = 3;
// solo keys null = the original "arrow keys or WASD, both work"
const fresh = () => ({ solo: { keys: [null], speed: [1] }, duo: { keys: [WASD.slice(), ARROWS.slice()], speed: [1, 1] } });

const okKeys = k => Array.isArray(k) && k.length === 4 && k.every(x => typeof x === 'string' && x && !RESERVED.includes(x)) && new Set(k).size === 4;
const clampSpeed = v => { v = Number(v); return Number.isFinite(v) ? Math.round(Math.max(MIN_SPEED, Math.min(MAX_SPEED, v)) * 10) / 10 : 1; };
let O = null;
function opts() {
  if (O) return O;
  O = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const m of ['solo', 'duo']) if (s[m]) {
      const ks = s[m].keys || [];
      if (m === 'solo') { if (okKeys(ks[0])) O.solo.keys[0] = ks[0]; }
      else if (okKeys(ks[0]) && okKeys(ks[1]) && !ks[0].some(k => ks[1].includes(k))) O.duo.keys = [ks[0], ks[1]];
      O[m].speed = O[m].speed.map((v, i) => clampSpeed((s[m].speed || [])[i] ?? v));
    }
  } catch (e) { O = fresh(); }
  return O;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(opts())); } catch (e) {} }
const same = (a, b) => !!a && !!b && a.every((k, i) => k === b[i]);
const mode = battle => opts()[battle ? 'duo' : 'solo'];
export const keyLabel = k => ({ arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→', ' ': 'SPACE' })[k] || k.toUpperCase();

export function lanesFor(battle) {
  return mode(battle).keys.map(ks => { const m = {}; for (const set of ks ? [ks] : [ARROWS, WASD]) set.forEach((k, l) => { m[k] = l; }); return m; });
}
export function labelsFor(battle, i) { const k = mode(battle).keys[i]; return !k || same(k, ARROWS) ? null : k.map(keyLabel); }
export const speedFor = (battle, i) => mode(battle).speed[i] ?? 1;
export const touchFirst = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches;
export function keysText(battle) {
  if (touchFirst()) return 'Tap the arrows, or use a controller';
  const one = k => { const p = k && PRESETS.find(([, set]) => same(set, k)); return !k ? 'Arrow keys or WASD' : p ? (p[0] === 'Arrows' ? 'Arrow keys' : p[0]) : k.map(keyLabel).join(' '); };
  const M = mode(battle);
  return battle ? `P1 ${one(M.keys[0])} or pad 1 · P2 ${one(M.keys[1])} or pad 2 · Esc pause` : `${one(M.keys[0])} or a controller · Esc pause`;
}
// Give player i a whole set. If the other player was using any of those keys, they move to the first free preset.
function setKeys(battle, i, set) {
  const M = mode(battle); M.keys[i] = set && set.slice();
  if (battle && set) { const o = 1 - i; if (M.keys[o].some(k => set.includes(k))) M.keys[o] = PRESETS.map(p => p[1]).find(p => !p.some(k => set.includes(k))).slice(); }
  save();
}
// Bind one arrow. A key already in use trades places, so no arrow is ever left without a key.
function setKey(battle, i, lane, k) {
  const M = mode(battle), mine = M.keys[i] = (M.keys[i] || ARROWS).slice(), old = mine[lane];
  M.keys.forEach(ks => { if (!ks) return; const at = ks.indexOf(k); if (at >= 0) ks[at] = old; });
  mine[lane] = k; save();
}

const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; parent && parent.appendChild(e); return e; };
let close = null;
export function closeRhythmOptions() { if (close) close(); }
export function openRhythmOptions(host, { players = 1, onClose } = {}) {
  closeRhythmOptions();
  const battle = players > 1, back = document.activeElement, box = el('div', 'cwo-panel', host); let wait = null;   // wait = { i, lane } while listening for a key
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Dance Battle keys and speed');
  const draw = () => {
    const M = mode(battle), f = box.querySelector(':focus')?.dataset.f; box.innerHTML = '';
    const card = el('div', 'cwo-card', box); el('h2', '', card, 'Keys & Speed');
    M.keys.forEach((ks, i) => {
      const sec = el('section', '', card); if (battle) el('h3', '', sec, `Player ${i + 1}`);
      const row = el('div', 'cwo-lanes', sec);
      LANE_NAME.forEach((a, lane) => {
        const on = wait && wait.i === i && wait.lane === lane, b = el('button', 'cwo-key' + (on ? ' wait' : ''), row); b.style.setProperty('--lane', LANE_COL[lane]); b.dataset.f = `k${i}${lane}`;
        el('i', '', b, a); el('b', '', b, on ? '…' : ks ? keyLabel(ks[lane]) : `${keyLabel(ARROWS[lane])} / ${keyLabel(WASD[lane])}`);
        b.setAttribute('aria-label', `${['Left', 'Down', 'Up', 'Right'][lane]} arrow key`); b.onclick = () => { wait = on ? null : { i, lane }; draw(); };
      });
      const pr = el('div', 'cwo-presets', sec);
      const list = battle ? PRESETS : [['Arrows + WASD', null], ...PRESETS];
      list.forEach(([name, set]) => { const b = el('button', (set ? same(set, ks) : !ks) ? 'on' : '', pr, name); b.dataset.f = `p${i}${name}`; b.onclick = () => { wait = null; setKeys(battle, i, set); draw(); }; });
      const sp = el('label', 'cwo-speed', sec); el('span', '', sp, 'Scroll speed');
      const r = el('input', '', sp); r.type = 'range'; r.min = MIN_SPEED; r.max = MAX_SPEED; r.step = .1; r.value = M.speed[i]; r.dataset.f = `s${i}`;
      const out = el('output', '', sp, M.speed[i].toFixed(1) + '×'); r.oninput = () => { M.speed[i] = clampSpeed(r.value); out.textContent = M.speed[i].toFixed(1) + '×'; save(); };
    });
    el('p', 'cwo-note', card, wait ? 'Press the key you want. Esc cancels.' : 'Tap an arrow to change its key. Faster scroll spreads the notes out; the timing stays the same.');
    const acts = el('div', 'cwo-acts', card), rs = el('button', '', acts, 'Reset'), ok = el('button', 'primary', acts, 'Done'); rs.dataset.f = 'reset'; ok.dataset.f = 'done';
    rs.onclick = () => { wait = null; opts()[battle ? 'duo' : 'solo'] = fresh()[battle ? 'duo' : 'solo']; save(); draw(); }; ok.onclick = () => close();
    (f && box.querySelector(`[data-f="${f}"]`) || ok).focus();
  };
  const onKey = e => {
    const k = e.key.toLowerCase();
    if (wait) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (k === 'escape') wait = null; else if (RESERVED.includes(k)) return; else { setKey(battle, wait.i, wait.lane, k); wait = null; } draw(); return; }
    if (k === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (k === 'tab') {   // keep keyboard focus inside the panel
      const all = [...box.querySelectorAll('button, input')], at = all.indexOf(document.activeElement); e.preventDefault(); all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
    e.stopPropagation();   // menus behind the panel must not react
  };
  addEventListener('keydown', onKey, true);
  close = () => { close = null; removeEventListener('keydown', onKey, true); box.remove(); try { back && back.isConnected && back.focus(); } catch (e) {} onClose && onClose(); };
  draw();
}
