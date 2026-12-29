// The tournament screens between fights (Amber, Dec 25 2026: "the visuals for progressing through the tournament can be cooler").
// The bracket closes in from both sides on the title in the middle (from top and bottom on an upright phone). After a win the other
// matches fall one by one, your portrait rides its lit path to the next round, then the next opponent is called out. Tap or press to skip ahead.
(() => {
  const NS = 'http://www.w3.org/2000/svg', EL = (t, c, p, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; p && p.appendChild(e); return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let closeNow = null;
  // d: { t (rounds, index, total, player), names, cut(id), key(id), rounds:[label], stage:{id,name,place}, level, opp, champion, L:{…}, tone, sfx, go, quit }
  function show(d) {
    closeNow && closeNow();
    const { t } = d, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, root = EL('div', '', document.body); root.id = 'tourBracket'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', d.stage.name);
    const champ = d.champion, boss = d.boss, top = champ || boss, final = !champ && t.index === t.total - 1; root.className = (champ ? 'champ ' : '') + (boss ? 'final boss ' : '') + (final ? 'final ' : '') + (calm ? 'calm' : '');
    const bg = EL('div', 'tb-bg', root); bg.style.backgroundImage = `url("./assets/tour_${d.stage.id}.jpg")`; EL('div', 'tb-rays', root); EL('div', 'tb-shade', root);
    const em = EL('div', 'tb-embers', root); if (!calm) for (let i = 0; i < 26; i++) { const s = EL('i', '', em); s.style.cssText = `left:${Math.random() * 100}%;--d:${(5 + Math.random() * 7).toFixed(1)}s;--w:${(-Math.random() * 10).toFixed(1)}s;--s:${(2 + Math.random() * 3).toFixed(1)}px;--x:${(Math.random() * 80 - 40).toFixed(0)}px`; }
    const head = EL('header', 'tb-head', root), kick = EL('div', 'tb-kick', head, esc(d.stage.name)), title = EL('h2', '', head), pips = EL('div', 'tb-pips', head);
    for (let r = 0; r < t.total; r++) EL('i', '', pips);
    const board = EL('div', 'tb-board', root), svg = document.createElementNS(NS, 'svg'); board.appendChild(svg); const cup = EL('div', 'tb-cup', board, `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v14c0 10-6 17-14 17S18 32 18 22z"/><path d="M18 12H8c0 10 4 16 12 17M46 12h10c0 10-4 16-12 17" fill="none" stroke-width="4"/><path d="M29 38h6v9h-6zM20 48h24v7H20z"/></svg>`);
    const nodes = [], lines = [], T = [], face = (el, id, wide) => { const k = d.key(id), f = window.CWHudFace && window.CWHudFace(k, wide || 1.12); el.style.backgroundImage = `url("${d.cut(id)}")`; if (f) { el.style.backgroundSize = f.size; el.style.backgroundPosition = f.pos; } };
    let shown = top ? t.total - 1 : Math.max(0, t.index - 1); if (t.index === 0) shown = 0; if (calm || d.beaten) shown = top ? t.total : t.index;
    for (let r = 0; r <= t.total; r++) { nodes[r] = []; const n = (t.rounds[0] || []).length >> r; for (let i = 0; i < n; i++) { const e = EL('div', 'tb-n r' + r, board); EL('b', '', e); EL('em', '', e); EL('u', '', e); if (r === 0) EL('span', '', e); nodes[r][i] = e; } }
    const N0 = nodes[0].length;
    for (let r = 0; r < t.total; r++) { lines[r] = []; for (let i = 0; i < nodes[r].length; i++) { const mk = c => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); p.setAttribute('pathLength', '1'); svg.appendChild(p); return p; }; lines[r][i] = [mk('ln'), mk('lit')]; } }
    for (const r of lines) for (const l of r) svg.appendChild(l[1]);   // lit paths over the dim ones
    let P = [], S = 40, done = false, gone = false;
    function place() {
      const W = board.clientWidth, H = board.clientHeight, up = W < H * 1.05, half = N0 / 2, R = t.total; S = Math.max(20, Math.min(76, up ? Math.min(W / (half + .8), H / (R * 2 + 1.9)) : Math.min(H / (half + .35), W / (R * 2 + 3.4)))); P = [];
      const side = up ? 0 : Math.min(W * .13, 118) * (W > 820 ? 1 : 0) + S * .62;
      for (let r = 0; r <= R; r++) { P[r] = []; const n = nodes[r].length, h = n / 2; for (let i = 0; i < n; i++) { let x, y; if (r === R) { x = W / 2; y = H / 2; } else { const lo = i < h, k = lo ? i : i - h, a = (k + .5) / h, q = r / (R - .12); if (up) { x = a * W; y = S * .62 + q * (H / 2 - S * 1.05); if (!lo) y = H - y; } else { y = a * H; x = side + q * (W / 2 - side - S * .2); if (!lo) x = W - x; } } P[r][i] = [x, y]; const big = r === R ? 1.75 : r === R - 1 ? 1.28 : 1, e = nodes[r][i]; e.style.cssText = `left:${x}px;top:${y}px;--s:${(S * big * .92).toFixed(1)}px`; e.dataset.side = !up && x > W / 2 ? 'r' : 'l'; } }
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); root.classList.toggle('up', up); root.classList.toggle('named', !up && W > 820); cup.style.setProperty('--s', S * 1.9 + 'px');
      for (let r = 0; r < R; r++) for (let i = 0; i < nodes[r].length; i++) { const [x, y] = P[r][i], [u, v] = P[r + 1][i >> 1], s = up ? `M${x} ${y}V${(y + v) / 2}H${u}V${v}` : `M${x} ${y}H${(x + u) / 2}V${v}H${u}`; lines[r][i].forEach(p => p.setAttribute('d', s)); }
    }
    const fill = (r, i, id, how) => { const e = nodes[r][i]; if (!id || e.dataset.id) return; e.dataset.id = id; face(e.firstChild, id); e.classList.add('on'); how && e.classList.add(how); if (id === t.player) e.classList.add('you'); const s = e.querySelector('span'); if (s) s.textContent = d.names(id); };
    const settle = (r, i) => { const a = i * 2, id = t.rounds[r + 1] && t.rounds[r + 1][i]; if (!id) return; const w = t.rounds[r][a] === id ? a : a + 1; nodes[r][w ^ 1].classList.add('out'); nodes[r][w].classList.add('won'); const l = lines[r][w][1]; l.classList.add('go'); if (id === t.player) l.classList.add('me'); };
    const head_ = r => { title.textContent = top && r >= t.total ? (boss && done ? d.L.boss : d.L.champion) : d.rounds[Math.min(r, t.total - 1)]; [...pips.children].forEach((p, k) => { p.className = k < r ? 'done' : k === r ? 'cur' : ''; }); title.classList.remove('hit'); void title.offsetWidth; title.classList.add('hit'); };
    place(); for (let r = 0; r <= shown; r++) (t.rounds[r] || []).forEach((id, i) => { fill(r, i, id, r === 0 && t.index === 0 && !calm ? 'deal' : ''); nodes[r][i].style.setProperty('--k', i); if (r > 0 && i % 1 === 0) settle(r - 1, i); });
    head_(shown);
    // ---- the card that calls out the next fight, or crowns the champion
    const foot = EL('section', 'tb-vs', root), me = t.player;
    if (champ) { const won = champ === me; foot.innerHTML = `<div class="tb-hero"></div><div class="tb-crown"><small>${esc(d.stage.name)}</small><strong>${esc(d.names(champ))}</strong><em>${esc(won ? (d.beaten ? d.L.beat : d.L.champion) : d.L.wins)}</em></div>`; foot.firstChild.style.backgroundImage = `url("${d.cut(champ)}")`; }
    else { foot.innerHTML = `<div class="tb-f l"><b></b></div><div class="tb-f r"><b></b></div><div class="tb-names"><strong class="a">${esc(d.names(me))}</strong><i>VS</i><strong class="b">${esc(d.names(d.opp))}</strong></div><div class="tb-info">${esc(d.level)} · ${esc(d.L.rule)}</div>`; const [a, b] = foot.querySelectorAll('.tb-f b'); [[a, me], [b, d.opp]].forEach(([e, id]) => { const k = d.key(id), f = window.CWHudFace && window.CWHudFace(k, 1.25); e.style.backgroundImage = `url("${d.cut(id)}")`; if (f) { e.style.backgroundSize = f.size; e.style.backgroundPosition = f.pos; } }); }
    const act = EL('div', 'tb-act', foot); const mainB = champ ? null : EL('button', 'go', act, esc(d.L.fight)), quitB = EL('button', champ ? 'go' : 'ghost', act, esc(champ ? d.L.menu : d.L.quit)); [mainB, quitB].forEach(b => b && (b.type = 'button'));
    // ---- running order
    const at = (ms, f) => T.push(setTimeout(f, ms)); 
    const boom = (x, y, big) => { if (calm) return; const b = EL('div', 'tb-boom' + (big ? ' big' : ''), board); b.style.left = x + 'px'; b.style.top = y + 'px'; setTimeout(() => b.remove(), 900); };
    const ready = () => { if (done) return; done = true; T.forEach(clearTimeout); const R = top ? t.total : t.index; for (let r = 0; r <= R; r++) (t.rounds[r] || []).forEach((id, i) => { fill(r, i, id); if (r > 0) settle(r - 1, i); }); root.querySelector('.tb-token')?.remove(); if (t.rounds[R]) head_(R); if (champ) root.classList.add('crowned'); else if (!boss) nodes[t.index].forEach(e => { if (e.dataset.id === me || e.dataset.id === d.opp) e.classList.add('next'); }); root.classList.add('ready'); d.tone(champ ? 'confirm' : 'confirm'); champ && d.sfx('victory'); setTimeout(() => (mainB || quitB).focus({ preventScroll: true }), 60); };
    if (calm || d.beaten) ready();
    else if (t.index === 0) { at(1500, ready); d.tone('move'); }
    else {
      const r = t.index - 1, list = t.rounds[t.index], mine = list.indexOf(me), order = list.map((_, i) => i).filter(i => i !== mine); let ms = 500;
      order.forEach(i => { at(ms, () => { settle(r, i); d.tone('move'); }); at(ms + 260, () => fill(t.index, i, list[i], 'pop')); ms += order.length > 4 ? 170 : 330; });
      ms += 260;
      if (mine >= 0) {
        const a = t.rounds[r][mine * 2] === me ? mine * 2 : mine * 2 + 1;
        at(ms, () => { settle(r, mine); const l = nodes[r][a ^ 1]; l.classList.add('smash'); boom(...P[r][a ^ 1]); d.tone('confirm'); });
        at(ms + 420, () => { const k = EL('div', 'tb-token', board), path = lines[r][a][1], len = path.getTotalLength(), t0 = performance.now(), D = 720; k.style.setProperty('--s', S * 1.15 + 'px'); face(EL('b', '', k), me); const step = n => { if (done || gone) return k.remove(); const q = Math.min(1, (n - t0) / D), e = q < .5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2, p = path.getPointAtLength(len * e); k.style.left = p.x + 'px'; k.style.top = p.y + 'px'; if (q < 1) requestAnimationFrame(step); else { k.remove(); fill(t.index, mine, me, 'land'); boom(...P[t.index][mine], true); root.classList.add('shake'); head_(top ? t.total : t.index); d.tone('confirm'); } }; requestAnimationFrame(step); });
        ms += 420 + 720;
      }
      at(ms + 620, ready);
    }
    // ---- keys, pad, taps
    const close = () => { gone = true; closeNow = null; T.forEach(clearTimeout); clearInterval(poll); removeEventListener('keydown', key, true); removeEventListener('resize', place); root.remove(); }; closeNow = close;
    const go = () => { if (!done) return ready(); if (gone) return; if (champ) return quit(); d.tone('confirm'); root.classList.add('leave'); setTimeout(() => { if (gone) return; close(); d.go(); }, calm ? 0 : 340); }, quit = () => { if (gone) return; d.tone('back'); close(); d.quit(); };
    const key = e => { const k = e.key.toLowerCase(); if (k === 'escape') quit(); else if (k === 'enter' || k === 'j' || k === ' ') { if (done && document.activeElement === quitB && !champ && k !== 'j') quit(); else go(); } else if (done && mainB && ['arrowleft', 'arrowright', 'tab', 'a', 'd'].includes(k)) (document.activeElement === mainB ? quitB : mainB).focus(); else return; e.preventDefault(); e.stopImmediatePropagation(); };
    let held = true; const poll = setInterval(() => { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) { held = false; return; } const a = !!(g.buttons[0] && g.buttons[0].pressed), b = !!(g.buttons[1] && g.buttons[1].pressed); if ((a || b) && !held) a ? go() : quit(); held = a || b; }, 60);
    addEventListener('keydown', key, true); addEventListener('resize', place); root.addEventListener('click', e => { if (e.target.closest('button')) return; if (!done) ready(); }); mainB && mainB.addEventListener('click', go); quitB.addEventListener('click', quit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => gone || place());
    return { ready, close };
  }
  window.CWTourBracket = { show, close: () => closeNow && closeNow() };
})();
