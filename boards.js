// v1.10 Calamity War local scoreboards: one board per mode (each sport, Tournament). After a result the player can enter a
// name (arcade style, up to 12 characters); boards are kept in this browser (localStorage) and shown top 10.
// window.CWBoards.record(mode, entry) -> opens the name entry, saves, then shows the board; .show(mode) shows a board.
(function () {
  'use strict';
  const KEY = 'cw.boards', NAMEKEY = 'cw.lastName', MAX = 10;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const save = b => { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} };
  let T = k => k;   // translator, set by game.js
  const MODES = { basketball: 'Basketball', tennis: 'Tennis', soccer: 'Soccer', kickball: 'Kickball', tournament: 'Tournament' };   // v1.16 soccer
  // ranking: higher score first, then the bigger margin, then earlier
  const sorter = (a, b) => (b.score - a.score) || ((b.margin || 0) - (a.margin || 0)) || (a.at - b.at);
  function el(tag, cls, parent, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  function overlay() {
    let o = document.getElementById('cwBoardOverlay');
    if (!o) { o = el('div', 'cw-board-overlay hidden', document.body); o.id = 'cwBoardOverlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); }
    return o;
  }
  function close(o, cb) { o.classList.add('hidden'); o.innerHTML = ''; if (cb) cb(); }
  function table(panel, mode, highlight) {
    const rows = (load()[mode] || []).slice(0, MAX);
    const t = el('table', 'cw-board-table', panel);
    const head = el('tr', '', t); [T('boardRank'), T('boardName'), T('boardScore'), T('boardDetail')].forEach(h => el('th', '', head, h));
    if (!rows.length) { const r = el('tr', '', t); const c = el('td', 'empty', r, T('boardEmpty')); c.colSpan = 4; }
    rows.forEach((e, i) => { const r = el('tr', e.at === highlight ? 'me' : '', t); el('td', '', r, String(i + 1)); el('td', 'nm', r, e.name); el('td', '', r, String(e.score)); el('td', 'dt', r, e.detail || ''); });
  }
  function show(mode, opts = {}) {
    const o = overlay(); o.innerHTML = ''; o.classList.remove('hidden');
    const p = el('div', 'cw-board-panel', o); el('div', 'kicker', p, T('boardTitle')); el('h2', '', p, T(MODES[mode] ? 'board_' + mode : mode));
    // tabs: every board, one tap away
    const tabs = el('div', 'cw-board-tabs', p);
    Object.keys(MODES).forEach(k => { const b = el('button', k === mode ? 'on' : '', tabs, T('board_' + k)); b.type = 'button'; b.onclick = () => show(k, opts); });
    table(p, mode, opts.highlight);
    const done = el('button', 'cw-board-btn', p, T('boardClose')); done.type = 'button';
    done.onclick = () => close(o, opts.onClose); done.focus();
    o.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(o, opts.onClose); } };
  }
  // entry: { score, margin, detail }
  function record(mode, entry, opts = {}) {
    const o = overlay(); o.innerHTML = ''; o.classList.remove('hidden');
    const p = el('div', 'cw-board-panel', o); el('div', 'kicker', p, T('boardTitle')); el('h2', '', p, T('boardEnterName'));
    el('p', 'cw-board-sub', p, (entry.detail || '') + (entry.score != null ? ` · ${T('boardScore')} ${entry.score}` : ''));
    const form = el('form', 'cw-board-form', p);
    const inp = el('input', '', form); inp.type = 'text'; inp.maxLength = 12; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', T('boardEnterName'));
    try { inp.value = localStorage.getItem(NAMEKEY) || ''; } catch (e) {}
    const ok = el('button', 'cw-board-btn', form, T('boardSave')); ok.type = 'submit';
    const skip = el('button', 'cw-board-btn ghost', p, T('boardSkip')); skip.type = 'button';
    form.onsubmit = ev => {
      ev.preventDefault(); const name = (inp.value || '').trim().slice(0, 12) || 'PLAYER';
      try { localStorage.setItem(NAMEKEY, name); } catch (e) {}
      const b = load(), at = Date.now(); (b[mode] = b[mode] || []).push(Object.assign({ name, at }, entry)); b[mode].sort(sorter); b[mode] = b[mode].slice(0, 50); save(b);
      show(mode, { highlight: at, onClose: opts.onClose });
    };
    skip.onclick = () => close(o, opts.onClose);
    // Enter saves even if a screen underneath (the intro, a menu) already called preventDefault on the key
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.onsubmit(e); } });
    // keys typed here must not reach the game underneath
    ['keydown', 'keyup'].forEach(t => o.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { e.preventDefault(); close(o, opts.onClose); } }));
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  }
  window.CWBoards = { record, show, setTranslator: fn => { T = fn; }, open: () => { const o = document.getElementById('cwBoardOverlay'); return !!o && !o.classList.contains('hidden'); } };
})();
