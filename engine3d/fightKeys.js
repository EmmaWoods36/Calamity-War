// Fight controls: keyboard layouts and custom keys (Aiden: "the pc controls could be better"; Amber: let players choose, 2026-12-21).
//
// One player and two players on one keyboard are remembered separately, in this browser (cw.fightKeys). Controllers and the
// touch buttons are unchanged. The original keys stay the default.
//   setPlayers(1|2)       which set the running fight uses     maps()        [P1, P2] action -> keys, for reading input
//   label(action, side)   what to print for an action          loc(html)     move-list text with J K L U I O shown as the player's keys
//   token(e)              the key name of a keyboard event     open(opts)    the panel (Settings > Controls, and the pause menu)
const KEY = 'cw.fightKeys';
export const ACTIONS = [
  ['up', 'Jump'], ['left', 'Move left'], ['down', 'Crouch'], ['right', 'Move right'],
  ['light', 'Punch'], ['heavy', 'Kick'], ['special', 'KANI special'],
  ['throw', 'Throw'], ['ult', 'Ultimate'], ['charge', 'Charge KANI'],
  ['guard', 'Guard'], ['sideIn', 'Sidestep in'], ['sideOut', 'Sidestep out'], ['tagPrev', 'Last teammate'], ['tag', 'Next teammate']
];
const CLASSIC = { left: ['a'], right: ['d'], up: ['w'], down: ['s'], light: ['j'], heavy: ['k'], special: ['l'], throw: ['u'], ult: ['i'], charge: ['o'], guard: [' ', 'shift'], sideIn: ['z'], sideOut: ['x'], tagPrev: ['q'], tag: ['e', 'f'] };
const ARROWS = { left: ['arrowleft'], right: ['arrowright'], up: ['arrowup'], down: ['arrowdown'], light: ['a'], heavy: ['s'], special: ['d'], throw: ['q'], ult: ['w'], charge: ['e'], guard: [' ', 'shift'], sideIn: ['z'], sideOut: ['x'], tagPrev: ['c'], tag: ['v'] };
const NUMBERS = { left: ['arrowleft'], right: ['arrowright'], up: ['arrowup'], down: ['arrowdown'], light: ['1'], heavy: ['2'], special: ['3'], guard: ['4'], throw: ['5'], ult: ['6'], charge: ['9'], sideIn: ['7'], sideOut: ['8'], tagPrev: [], tag: ['0'] };
const SOLO = [['WASD + right hand', CLASSIC], ['Arrows + left hand', ARROWS]];
// Escape / P pause, F1 / F3 are tools, the rest belong to the browser or the computer
const RESERVED = ['escape', 'p', 'enter', 'tab', 'control', 'alt', 'altgraph', 'meta', 'capslock', 'contextmenu', 'dead', 'process', 'unidentified'];
const bad = k => RESERVED.includes(k) || /^f\d+$/.test(k);
const copy = m => Object.fromEntries(ACTIONS.map(([a]) => [a, (m[a] || []).slice()]));
const fresh = () => ({ solo: [copy(CLASSIC)], duo: [copy(CLASSIC), copy(NUMBERS)] });
const same = (a, b) => ACTIONS.every(([k]) => a[k].join() === b[k].join());

// Punctuation and digits by the physical key, so holding Shift (guard) never changes which button a key is
const CODES = { Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
export function token(e) {
  const c = e.code || ''; if (/^Digit\d$/.test(c)) return c[5];
  const k = String(e.key || '').toLowerCase(); return /^[a-z]$/.test(k) || k.length > 1 ? k : CODES[c] || k;
}
let S = null, players = 1;
function valid(maps, n) {
  if (!Array.isArray(maps) || maps.length !== n) return false; const seen = new Set();
  return maps.every(m => m && ACTIONS.every(([a]) => Array.isArray(m[a]) && (m[a].length || a === 'tagPrev') && m[a].every(k => typeof k === 'string' && k && !bad(k) && !seen.has(k) && seen.add(k))));
}
function store() {
  if (S) return S; S = fresh();
  try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); if (valid(j.solo, 1)) S.solo = j.solo.map(copy); if (valid(j.duo, 2)) S.duo = j.duo.map(copy); } catch (e) {}
  return S;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(store())); } catch (e) {} solo2 = null; document.dispatchEvent(new CustomEvent('cwFightKeys')); }
export function setPlayers(n) { players = n === 2 ? 2 : 1; }
export const duo = () => players === 2;
export const touchMap = CLASSIC;   // the on-screen buttons always press the original keys
let solo2 = null;
export function maps() {
  const s = store(); if (players === 2) return s.duo;
  // One player: the arrows-and-numbers set still works too, except for any key the player gave another job
  if (!solo2) { const used = new Set(Object.values(s.solo[0]).flat()); solo2 = Object.fromEntries(Object.entries(NUMBERS).map(([a, ks]) => [a, ks.filter(k => !used.has(k))])); }
  return [s.solo[0], solo2];
}
export const isBound = k => maps().some(m => Object.values(m).some(ks => ks.includes(k)));
export const isAction = (k, acts) => maps().some(m => acts.some(a => m[a].includes(k)));
const NAMES = { ' ': 'Space', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', shift: 'Shift', backspace: 'Bksp', delete: 'Del', insert: 'Ins', pageup: 'PgUp', pagedown: 'PgDn' };
export const keyName = k => NAMES[k] || (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
export const label = (a, side = 0) => { const m = players === 2 ? store().duo[side] : store().solo[0]; return m[a][0] ? keyName(m[a][0]) : '—'; };
const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const LETTER = { J: 'light', K: 'heavy', L: 'special', U: 'throw', I: 'ult', O: 'charge' };
export const loc = html => String(html).replace(/(^|[^\w<\/&'’])([JKLUIO])(?![\w'’])/g, (_, p, c) => p + esc(label(LETTER[c])));
export function helpText({ training, dummy } = {}) {
  const l = label, two = s => `${l('left', s)}/${l('right', s)} move · ${l('up', s)} jump · ${l('down', s)} duck · ${l('light', s)} ${l('heavy', s)} ${l('special', s)} attack · ${l('guard', s)} guard · ${l('tag', s)} team`;
  if (training) return esc(`TRAINING · Dummy: ${dummy} · ${isBound('r') ? '' : 'R reset · '}Esc pause / keys / move list`);
  if (players === 2) return esc(`P1: ${two(0)}  |  P2: ${two(1)}  |  Esc pause`);
  return esc(`${l('left')}/${l('right')} move · ${l('up')} jump (again in air: glide) · ${l('down')} duck · ${l('guard')} guard · ${l('light')} punch · ${l('heavy')} kick · ${l('special')} KANI · ${l('throw')} throw · ${l('ult')} ultimate · ${l('charge')} charge · ${l('sideIn')}/${l('sideOut')} sidestep · ${l('tagPrev')}/${l('tag')} team · Esc pause`);
}
export function controlsTable() {
  const l = (a, s) => esc(label(a, s)), P2 = players === 2;
  const c = (s, f) => s && !P2 ? '' : `<td>${f(s)}</td>`, row = (n, f, pad) => `<tr><td>${n}</td>${c(0, f)}${c(1, f)}<td>${pad}</td></tr>`;
  return `<table><tr><th></th><th>${P2 ? 'Player 1' : 'Keyboard'}</th>${P2 ? '<th>Player 2</th>' : ''}<th>Gamepad</th></tr>` +
    row('Move / Jump / Crouch', s => `${l('left', s)} ${l('right', s)} / ${l('up', s)} / ${l('down', s)}`, 'Stick / D-pad, A jump') + row('Light (punch / slash)', s => l('light', s), 'X / □') + row('Heavy (kick / strike)', s => l('heavy', s), 'Y / △') +
    row('KANI Special', s => l('special', s), 'B / ○') + row('Throw', s => `${l('throw', s)} (or ${l('light', s)}+${l('heavy', s)})`, 'RB / R1') + row('Ultimate (full KANI)', s => l('ult', s), 'RT / R2') + row('Charge KANI (hold)', s => l('charge', s), 'LT / L2') +
    row('Guard — or hold back / crouch', s => `${l('guard', s)} / ${l('down', s)}`, 'LB / L1') + row('Sidestep in / out', s => `${l('sideIn', s)} / ${l('sideOut', s)}`, 'Right stick ↓ / ↑') + row('Team switch', s => `${l('tagPrev', s)} / ${l('tag', s)}`, 'Back / Select') + '</table>';
}
// Give an action one key. If something else had that key, it takes this action's old one, so nothing ends up without a key.
function bind(mode, side, act, k) {
  const all = store()[mode], old = all[side][act][0];
  for (const m of all) for (const [a] of ACTIONS) { const i = m[a].indexOf(k); if (i < 0 || (m === all[side] && a === act)) continue; if (m[a].length > 1) m[a].splice(i, 1); else m[a] = old ? [old] : []; }
  all[side][act] = [k];
  if (!valid(all, all.length)) { S = null; store(); return false; }   // the only empty slot allowed is "last teammate"
  save(); return true;
}
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; parent && parent.appendChild(e); return e; };
let close = null;
export function closePanel() { if (close) close(); }
export function open({ mode = players === 2 ? 'duo' : 'solo', onClose } = {}) {
  closePanel(); const back = document.activeElement, box = el('div', 'cwo-panel cwo-fixed', document.body); let wait = null, msg = '';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Fight controls');
  const draw = () => {
    const f = box.querySelector(':focus')?.dataset.f, top = box.scrollTop; box.innerHTML = '';
    const card = el('div', 'cwo-card wide', box); el('h2', '', card, 'Fight Controls');
    const btn = (parent, cls, text, id, fn) => { const b = el('button', cls, parent, text); b.dataset.f = id; b.onclick = () => { msg = ''; fn(); draw(); }; return b; };
    const tabs = el('div', 'cwo-presets', card);
    for (const [m, n] of [['solo', '1 Player / Online'], ['duo', '2 Players, one keyboard']]) btn(tabs, m === mode ? 'on' : '', n, 'm' + m, () => { mode = m; wait = null; });
    if (mode === 'solo') { el('h3', '', card, 'Layout'); const pr = el('div', 'cwo-presets', card); for (const [n, m] of SOLO) btn(pr, same(store().solo[0], m) ? 'on' : '', n, 'p' + n, () => { wait = null; store().solo = [copy(m)]; save(); }); }
    store()[mode].forEach((m, side) => {
      const sec = el('section', '', card); el('h3', '', sec, mode === 'duo' ? `Player ${side + 1}` : 'Your keys'); const grid = el('div', 'cwo-acts-grid', sec);
      for (const [a, name] of ACTIONS) { const on = wait && wait.side === side && wait.act === a, b = btn(grid, 'cwo-act' + (on ? ' wait' : ''), null, `k${side}${a}`, () => { wait = on ? null : { side, act: a }; }); el('span', '', b, name); el('b', '', b, on ? '…' : m[a].map(keyName).join(' / ') || '—'); }
    });
    const note = el('p', 'cwo-note', card, wait ? `Press the key for ${ACTIONS.find(x => x[0] === wait.act)[1]}${mode === 'duo' ? ` (Player ${wait.side + 1})` : ''}. Esc cancels.` : msg || 'Click a move, then press its new key. If the key is already used, the two moves swap. Controllers are not affected.'); note.setAttribute('role', 'status');
    const acts = el('div', 'cwo-acts', card); btn(acts, '', 'Reset', 'reset', () => { wait = null; store()[mode] = fresh()[mode]; save(); });
    const ok = el('button', 'primary', acts, 'Done'); ok.dataset.f = 'done'; ok.onclick = () => close();
    (f && box.querySelector(`[data-f="${f}"]`) || ok).focus({ preventScroll: true }); box.scrollTop = top;
  };
  const onKey = e => {
    const k = token(e);
    if (wait) {
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      if (k === 'escape') { wait = null; msg = ''; } else if (bad(k)) msg = '', box.querySelector('.cwo-note').textContent = `${keyName(k)} is used by the game or your computer. Press another key.`;
      else { msg = bind(mode, wait.side, wait.act, k) ? '' : 'That move needs a key of its own first.'; wait = null; }
      if (!wait) draw(); return;
    }
    if (k === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (k === 'tab') { const all = [...box.querySelectorAll('button')], at = all.indexOf(document.activeElement); e.preventDefault(); all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); }
    e.stopPropagation();   // the fight and the menus behind must not react
  };
  addEventListener('keydown', onKey, true);
  close = () => { close = null; removeEventListener('keydown', onKey, true); box.remove(); onClose && onClose(); try { back && back.isConnected && back.focus(); } catch (e) {} };
  draw(); box.scrollTop = 0;
}
window.CWFightKeys = { open, closePanel, helpText, label };
