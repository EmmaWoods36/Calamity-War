// Calamity Dance Studio - Chart Maker (Aiden: "syncing the notes with the vocals properly to make it feel much smoother", 2026-12-21).
// Play a song and tap the arrows to it; what was tapped becomes the chart for that difficulty in Dance Battle.
//   openCharter(host, { song: { title, file, url, chart? }, volume, onClose })
//   loadCharts(song) -> { easy: [{ t, lanes }], ... } or {}     used by rhythm.js; a difficulty with no chart uses the automatic one
//
// A chart made here is kept in this browser (cw.charts) and used there straight away. To put it in the game for everyone, save the file
// as assets/dance/charts/<name>.json and add "chart": "charts/<name>.json" to that song in assets/dance/songs.json.
// File: { "song": title, "file": "songs/x.m4a", "charts": { "easy": [[seconds, lane, lane?], ...] } }   lanes 0 left, 1 down, 2 up, 3 right
import { lanesFor, keysText } from './rhythmOptions.js';
const KEY = 'cw.charts', DIFFS = ['easy', 'normal', 'hard', 'expert'], COL = ['#c86bff', '#3ab4ff', '#3cff9a', '#ff4f8a'], ARROW = ['←', '↓', '↑', '→'], CHORD = .045, SPAN = 2.4;
const clean = list => (Array.isArray(list) ? list : []).map(n => ({ t: +n[0], lanes: [...new Set(n.slice(1).filter(l => l === 0 || l === 1 || l === 2 || l === 3))].sort() })).filter(n => Number.isFinite(n.t) && n.t >= 0 && n.lanes.length).sort((a, b) => a.t - b.t);
const pack = list => list.map(n => [+n.t.toFixed(3), ...n.lanes]);
const localAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
export async function loadCharts(song) {
  const out = {}; if (!song || !song.file) return out;
  if (song.chart) try { const r = await fetch('./assets/dance/' + song.chart, { cache: 'no-store' }); if (r.ok) { const j = await r.json(); for (const d of DIFFS) { const c = clean(j.charts && j.charts[d]); if (c.length) out[d] = c; } } } catch (e) { console.warn('[chart]', e); }
  const mine = localAll()[song.file] || {}; for (const d of DIFFS) { const c = clean(mine[d]); if (c.length) out[d] = c; }
  return out;
}
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; parent && parent.appendChild(e); return e; };
const clock = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
let close = null;
export function closeCharter() { if (close) close(); }
export async function openCharter(host, { song, volume = .7, onClose } = {}) {
  closeCharter();
  const root = el('div', 'cwc', host); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Chart Maker');
  let dead = false, ac = null, buf = null, src = null, gain = null, raf = 0, mode = 'stop', at = 0, t0 = 0, rate = 1, diff = 'easy', undo = null, passed = 0, ticked = 0, dirty = false;
  const held = [0, 0, 0, 0], map = lanesFor(false)[0], charts = { easy: [], normal: [], hard: [], expert: [] };
  const head = el('div', 'cwc-head', root); el('b', '', head, `Chart Maker · ${song.title}`); const x = el('button', '', head, 'Close'); x.onclick = () => close();
  const dRow = el('div', 'cwc-row', root), dB = DIFFS.map(d => { const b = el('button', '', dRow, d.toUpperCase()); b.onclick = () => { halt(); diff = d; undo = null; paint(); b.blur(); }; return b; });
  const cv = el('canvas', 'cwc-hw', root), g = cv.getContext('2d');
  const seek = el('input', 'cwc-seek', root); seek.type = 'range'; seek.min = 0; seek.step = .1; seek.value = 0; seek.setAttribute('aria-label', 'Song position'); seek.oninput = () => { halt(); at = +seek.value; };
  const pr = el('div', 'cwc-row', root), bt = (parent, text, fn, cls) => { const b = el('button', cls || '', parent, text); b.onclick = () => { fn(); b.blur(); }; return b; };
  const rec = bt(pr, '● Record', () => mode === 'rec' ? halt() : play('rec'), 'rec'), lis = bt(pr, '▶ Listen', () => mode === 'play' ? halt() : play('play'));
  bt(pr, '↺ 5 s', () => { const m = mode; halt(); at = Math.max(0, at - 5); if (m !== 'stop') play(m); });
  const un = bt(pr, 'Undo take', () => { halt(); if (undo) { charts[diff] = undo.list; at = undo.at; undo = null; keep(); } });
  const spd = bt(pr, 'Speed 1×', () => { const m = mode; halt(); rate = rate === 1 ? .75 : rate === .75 ? .5 : 1; spd.textContent = `Speed ${rate}×`; if (m !== 'stop') play(m); });
  const fr = el('div', 'cwc-row', root);
  bt(fr, 'Notes earlier', () => nudge(-.01)); bt(fr, 'Notes later', () => nudge(.01));
  bt(fr, 'Clear this difficulty', () => { halt(); undo = { list: charts[diff], at }; charts[diff] = []; keep(); });
  bt(fr, 'Copy chart', async () => { try { await navigator.clipboard.writeText(file()); say('Copied. Paste it in a message to send it.'); } catch (e) { say('Copying is blocked here. Use Save file.'); } });
  bt(fr, 'Save file', () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([file()], { type: 'application/json' })); a.href = u; a.download = song.file.replace(/^.*\//, '').replace(/\.[^.]+$/, '') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); });
  const note = el('p', 'cwc-note', root, 'Loading the song…'); note.setAttribute('role', 'status'); const say = t => { note.textContent = t; };
  const HELP = `Record, then tap along to the words: ${keysText(false).replace(/ or a controller.*$/, '')}, or touch the lanes. Space plays and stops. Recording again over a part replaces it.`;
  const file = () => JSON.stringify({ song: song.title, file: song.file, charts: Object.fromEntries(DIFFS.filter(d => charts[d].length).map(d => [d, pack(charts[d])])) });
  function keep() {
    dirty = true; const all = localAll(), mine = {}; for (const d of DIFFS) if (charts[d].length) mine[d] = pack(charts[d]);
    if (Object.keys(mine).length) all[song.file] = mine; else delete all[song.file];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { say('This browser could not save the chart. Use Save file.'); } paint();
  }
  const nudge = s => { halt(); undo = undo || { list: charts[diff], at }; charts[diff] = charts[diff].map(n => ({ t: Math.max(0, n.t + s), lanes: n.lanes })); keep(); say(`Moved every note ${s < 0 ? 'earlier' : 'later'} by 10 ms.`); };
  const paint = () => { dB.forEach((b, i) => { const n = charts[DIFFS[i]].length; b.classList.toggle('on', DIFFS[i] === diff); b.textContent = DIFFS[i].toUpperCase() + (n ? ` · ${n}` : ''); }); rec.textContent = mode === 'rec' ? '■ Stop' : '● Record'; rec.classList.toggle('on', mode === 'rec'); lis.textContent = mode === 'play' ? '■ Stop' : '▶ Listen'; un.disabled = !undo; };
  // the moment being HEARD, not the one being sent to the speakers
  const lag = () => ac ? (ac.outputLatency || ac.baseLatency || 0) : 0;
  const now = () => mode === 'stop' ? at : Math.max(at, at + (ac.currentTime - t0 - lag()) * rate);
  function play(m) {
    if (!buf) return; halt(); if (at >= buf.duration - .2) at = 0; ac.resume();
    if (m === 'rec') undo = { list: charts[diff].slice(), at };
    src = ac.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.connect(gain); t0 = ac.currentTime + .08; src.start(t0, at); mode = m; passed = ticked = at - .001; charts[diff].forEach(n => { n.fresh = false; }); paint(); say(m === 'rec' ? 'Recording. Tap the arrows to the song.' : 'Listening. You will hear a tick on every note.');
  }
  function halt() {
    if (mode === 'stop') return; const t = Math.min(buf.duration, now()), was = mode; mode = 'stop'; at = t; try { src.stop(); } catch (e) {} src = null; charts[diff].sort((a, b) => a.t - b.t); if (was === 'rec') keep(); else paint(); say(HELP);
  }
  function tap(lane, down) {
    held[lane] = down ? 1 : 0; if (!down || mode !== 'rec') return; const t = now(), L = charts[diff];
    const near = L.find(n => n.fresh && Math.abs(n.t - t) <= CHORD * rate && !n.lanes.includes(lane));
    if (near && near.lanes.length < 2) { near.lanes.push(lane); near.lanes.sort(); } else L.push({ t, lanes: [lane], fresh: true });
  }
  function tick(when) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = 1500; v.gain.setValueAtTime(.25, when); v.gain.exponentialRampToValueAtTime(.001, when + .05); o.connect(v); v.connect(ac.destination); o.start(when); o.stop(when + .06); }
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame); const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const t = now();
    if (mode === 'rec') { charts[diff] = charts[diff].filter(n => n.fresh || n.t <= passed || n.t > t); passed = t; }   // the new take replaces what it passes
    if (mode === 'play') { const to = t + .15 * rate; for (const n of charts[diff]) if (n.t > ticked && n.t <= to) tick(Math.max(ac.currentTime, t0 + (n.t - at) / rate)); ticked = Math.max(ticked, to); }
    if (mode !== 'stop' && t >= buf.duration - .05) { halt(); at = 0; }
    if (buf && document.activeElement !== seek) seek.value = t;
    const lw = Math.min(110, w / 4), x0 = (w - lw * 4) / 2, line = 44, sp = (h - line - 10) / SPAN; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let l = 0; l < 4; l++) { g.fillStyle = l % 2 ? '#120c17' : '#17101d'; g.fillRect(x0 + l * lw, 0, lw, h); g.fillStyle = held[l] ? COL[l] : '#3a2f42'; g.fillRect(x0 + l * lw + 4, line - 18, lw - 8, 36); g.fillStyle = '#fff'; g.font = '700 20px system-ui, sans-serif'; g.fillText(ARROW[l], x0 + (l + .5) * lw, line); }
    for (const n of charts[diff]) { const y = line + (n.t - t) * sp; if (y < -20 || y > h + 20) continue; for (const l of n.lanes) { g.globalAlpha = y < line - 4 ? .35 : 1; g.fillStyle = COL[l]; g.fillRect(x0 + l * lw + 6, y - 9, lw - 12, 18); g.fillStyle = '#0b0710'; g.font = '800 15px system-ui, sans-serif'; g.fillText(ARROW[l], x0 + (l + .5) * lw, y); g.globalAlpha = 1; } }
    g.textAlign = 'right'; g.fillStyle = '#f2ebe0'; g.font = '700 14px system-ui, sans-serif'; g.fillText(`${clock(t)} / ${clock(buf ? buf.duration : 0)}`, w - 8, h - 14);
  }
  const onKey = e => {
    const k = e.key.toLowerCase(), down = e.type === 'keydown', typing = document.activeElement === seek && k.startsWith('arrow') && mode === 'stop';
    if (k === 'escape' && down) { e.preventDefault(); e.stopImmediatePropagation(); if (mode !== 'stop') halt(); else close(); return; }
    if (!typing && Object.hasOwn(map, k)) { e.preventDefault(); if (!e.repeat) tap(map[k], down); }
    else if (k === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); if (down && !e.repeat) mode === 'stop' ? play('play') : halt(); }
    e.stopPropagation();
  };
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);
  const ptr = {}; cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), lw = Math.min(110, r.width / 4), l = Math.floor((e.clientX - r.left - (r.width - lw * 4) / 2) / lw); if (l < 0 || l > 3) return; e.preventDefault(); ptr[e.pointerId] = l; tap(l, true); });
  const lift = e => { if (ptr[e.pointerId] != null) { tap(ptr[e.pointerId], false); delete ptr[e.pointerId]; } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  close = () => { halt(); close = null; dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); try { ac && ac.close(); } catch (e) {} root.remove(); onClose && onClose(dirty); };
  paint(); frame();
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); gain.gain.value = Math.max(.15, volume); gain.connect(ac.destination);
    const [ab, own] = await Promise.all([fetch(song.url).then(r => { if (!r.ok) throw new Error('song ' + r.status); return r.arrayBuffer(); }), loadCharts(song)]); if (dead) return;
    Object.assign(charts, own); const b = await ac.decodeAudioData(ab); if (dead) return; buf = b; seek.max = b.duration; paint(); say(HELP);
  } catch (e) { console.error('[charter]', e); if (!dead) say('This song could not be loaded.'); }
}
