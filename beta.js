/* Public beta: the footer, the welcome card, What's New, Known Issues, Send Feedback, Privacy, and the optional statistics.
   Rules: nothing is counted or sent before the player says yes, and nothing after they say no. Only the fixed words listed in
   cloudflare/beta/rules.js can be sent: no name, id, room code, save or typed text. Nothing here can hold up the game. */
(() => {
  'use strict';
  const C = Object.assign({ api: '', stats: false, feedback: false, privacy: false, contact: '' }, window.CW_BETA), VER = () => window.CW_PAGE || window.CW_BUILD || 'v0.0.0', main = document.getElementById('screen');
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } }, KEY = 'cw.stats', HELLO = 'cw.betaHello';
  const statsOn = !!(C.stats && C.api && C.privacy), feedbackOn = !!(C.feedback && C.api), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (x, f, c) => { const b = h('button', c, x); b.type = 'button'; b.onclick = e => { e.stopPropagation(); f(); }; return b; };
  const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1, device = /iPad|Tablet|Android(?!.*Mobile)/.test(ua) || (/Macintosh/.test(ua) && touch) ? 'tablet' : /Mobi|iPhone|iPod/.test(ua) ? 'phone' : 'computer';
  const browser = /Edg/.test(ua) ? 'edge' : /OPR|Opera/.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other';

  // ---------------------------------------------------------------- statistics
  let choice = store.get(KEY), q = new Map(), mode = 'menus', since = performance.now(), timer = 0, ctl = null, started = false, engine = null, chapters = new Set(), fights = null;
  const yes = () => statsOn && choice === 'yes';
  function stat(metric, value, n = 1) { if (!yes()) return; const k = metric + '\n' + value; q.set(k, (q.get(k) || 0) + n); }
  function clock() { const t = performance.now(), s = (t - since) / 1000; since = t; if (!document.hidden && s > 0 && s < 7200) held += s; }
  let held = 0;
  const bank = () => { clock(); const s = Math.round(held); if (s > 0) { for (let k = s; k > 0; k -= 600) stat('seconds', mode, Math.min(600, k)); held -= s; } };
  function send() {
    if (!yes()) { q.clear(); return; } bank(); if (!q.size || navigator.onLine === false) return;
    const c = [...q].map(([k, n]) => [...k.split('\n'), n]).slice(0, 60); q.clear(); ctl = new AbortController();
    // text/plain keeps it to one request; no cookies, and no address of the page (an invite link has a room code in it)
    try { fetch(C.api + '/stats', { method: 'POST', body: JSON.stringify({ v: VER(), c }), headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, cache: 'no-store', signal: ctl.signal }).catch(() => {}); } catch (e) {}
  }
  function from() {
    const p = new URLSearchParams(location.search).get('from'), named = ['playtestswap', 'reddit', 'discord', 'youtube', 'x', 'facebook', 'instagram', 'tiktok', 'itch']; if (named.includes(p)) return p;
    let r = ''; try { r = new URL(document.referrer).hostname; } catch (e) {} if (!r || r === location.hostname) return 'direct';
    const T = [[/playtest-?swap/, 'playtestswap'], [/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./, 'search'], [/github/, 'github'], [/reddit/, 'reddit'], [/discord/, 'discord'], [/youtube|youtu\.be/, 'youtube'], [/(^|\.)(x|twitter|t)\.co?m?$/, 'x'], [/facebook/, 'facebook'], [/instagram/, 'instagram'], [/tiktok/, 'tiktok'], [/itch\.io/, 'itch']], m = T.find(([re]) => re.test(r)); return m ? m[1] : 'other';
  }
  const loaded = r => { engine = r; if (started) tellLoad(); };
  function tellLoad() { if (!engine || engine.told) return; engine.told = true; stat('load', engine.ok ? 'ok' : 'failed'); if (engine.ok) stat('loadtime', engine.s < 5 ? 'under 5 s' : engine.s < 10 ? '5-10 s' : engine.s < 20 ? '10-20 s' : engine.s < 40 ? '20-40 s' : 'over 40 s'); }
  function begin() { if (!yes()) return; if (!started) { started = true; stat('visit', '1'); stat('device', device); stat('browser', browser); stat('ref', from()); } tellLoad(); since = performance.now(); held = 0; clearInterval(timer); timer = setInterval(send, 60000); setTimeout(send, 1500); }
  function setStats(on) { choice = on ? 'yes' : 'no'; store.set(KEY, choice); if (on) begin(); else { clearInterval(timer); timer = 0; q.clear(); held = 0; if (ctl) ctl.abort(); } document.querySelectorAll('.cwbeta-stats').forEach(paintToggle); closeHello(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { const t = performance.now(), s = (t - since) / 1000; since = t; if (s > 0 && s < 7200) held += s; send(); } else since = performance.now(); });
  addEventListener('cw3d-ready', () => loaded({ ok: true, s: performance.now() / 1000 }), { once: true });
  // what the game tells us (each call is a no-op unless the player said yes)
  const setMode = m => { if (m === mode) return; if (yes()) bank(); mode = m; };
  let match = null;
  function startMatch(kind, ids = []) { if (match) endMatch('left'); match = kind; setMode(kind); stat('mode', kind); new Set(ids).forEach(id => stat('fighter', id)); if (kind === 'tutorial') stat('tutorial', 'started'); }
  function endMatch(how) {
    if (!match) return; const k = match; match = null; if (k !== 'dance-studio') stat('match', `${k}:${how}`); if (k === 'tutorial' && how === 'finished') stat('tutorial', 'finished');
    if (yes() && window.CW3D && window.CW3D.running && !/ball|tennis|soccer|dance/.test(k)) try { const p = window.CW3D.perfStats(), f = p && p.fps; if (f) stat('fps', `${device}:${f < 25 ? 'under 25' : f < 40 ? '25-40' : f < 55 ? '40-55' : '55+'}`); } catch (e) {}
  }
  let chapter = '';
  const G = { stat, startMatch, endMatch, loadFailed: () => loaded({ ok: false }),
    screen(name) { if (!['fight', 'basketball', 'dance'].includes(name)) { if (match) endMatch('left'); setMode(['story', 'storySetup', 'mission', 'gameOver'].includes(name) ? 'story' : name === 'online' ? 'online' : 'menus'); if (name === 'main') chapter = ''; } if (name === 'main') hello(); },
    chapter(c) { if (!/^MISSION \d\d$/.test(c || '')) return; chapter = c; if (!chapters.has(c)) { if (yes()) chapters.add(c); stat('chapter', c); } } };

  // ---------------------------------------------------------------- the pages
  let box = null, back = null;
  function close() { if (!box) return; box.remove(); box = null; if (back && back.isConnected) back.focus(); back = null; }
  function page(title, fill) {
    if (box) box.remove(); else back = document.activeElement; box = h('div', 'cwbeta-box'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    const card = h('div', 'cwbeta-card'), top = h('header'), body = h('div', 'cwbeta-body'), x = btn('✕', close, 'x'); x.setAttribute('aria-label', 'Close'); top.append(h('h1', '', title), x); body.tabIndex = -1; card.append(top, body); box.append(card); document.body.append(box); fill(body); x.focus();
    box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
    // keys used here never reach the menu or the fight underneath; Tab stays inside
    ['keydown', 'keyup', 'keypress'].forEach(t => box.addEventListener(t, e => { e.stopPropagation(); if (t !== 'keydown') return; if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,select,textarea,a[href]')].filter(n => n.offsetParent), a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } else if (/^(Arrow|Page)/.test(e.key) && !/TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); body.scrollBy({ top: /Down/.test(e.key) ? 90 : /Up/.test(e.key) ? -90 : 0 }); } }));
  }
  // the game listens for keys on the window before anything else; while a page is open they are handed to it instead
  addEventListener('keydown', e => { if (box && !box.contains(e.target)) { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); box.querySelector('.x').focus(); } } }, true);
  const news = () => fetch('data/whats-new.json?v=' + VER()).then(r => { if (!r.ok) throw 0; return r.json(); }), sorry = b => b.append(h('p', '', 'This page didn’t load. Check your connection and try again.')), list = (b, L) => { const u = h('ul'); L.forEach(x => u.append(h('li', '', x))); b.append(u); };
  const day = d => new Date(d + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'en', { year: 'numeric', month: 'long', day: 'numeric' });
  const P = {
    news: () => page('What’s New', b => news().then(j => j.releases.forEach(r => { const t = h('h2', '', r.version), d = h('time', '', day(r.date)); d.dateTime = r.date; t.append(' ', d); b.append(t); [['new', 'New Features'], ['better', 'Improvements'], ['fixed', 'Fixes']].forEach(([k, n]) => { if (r[k] && r[k].length) { b.append(h('h3', '', n)); list(b, r[k]); } }); })).catch(() => sorry(b))),
    issues: () => page('Known Issues', b => news().then(j => { b.append(h('p', '', 'Things we already know about. No need to report these.')); list(b, j.known); if (feedbackOn) b.append(btn('Send Feedback', P.feedback, 'act')); }).catch(() => sorry(b))),
    feedback: () => page('Send Feedback', feedback), privacy: () => page('Privacy', b => { fetch('data/privacy.html?v=' + VER()).then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { const d = new DOMParser().parseFromString(t.replaceAll('{{CONTACT}}', C.contact ? `<a href="mailto:${C.contact}?subject=Calamity%20War%20privacy">${C.contact}</a>` : '[studio contact address, to be agreed]'), 'text/html'); if (statsOn) b.append(toggle()); b.append(...d.body.childNodes); }).catch(() => sorry(b)); })
  };
  let draft = '', cat = 'Bug';
  function feedback(b) {
    const where = mode + (chapter && /story|tutorial/.test(mode) ? ' · ' + chapter : ''), f = h('form'); f.noValidate = true;
    const s = h('select'), t = h('textarea'), hp = h('input', 'hp'), say = h('p', 'say'), go = h('button', 'act', 'Send Feedback'), L = (x, e) => { const l = h('label', '', x); l.htmlFor = e.id; return l; };
    s.id = 'cwbCat'; t.id = 'cwbMsg'; ['Bug', 'Gameplay/Controls', 'Visuals', 'Performance', 'Story', 'Suggestions', 'Other'].forEach(x => { const o = h('option', '', x); o.value = x; s.append(o); }); s.value = cat; t.value = draft; t.maxLength = 2000; t.oninput = () => { draft = t.value; }; s.onchange = () => { cat = s.value; };
    hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true'); say.setAttribute('role', 'status'); go.type = 'submit';
    f.append(L('What is it about?', s), s, L('What happened, or what would you change?', t), t, h('p', 'sub', 'Please leave out names, emails, addresses, phone numbers and anything else personal. If you’re under 13, ask a parent first.'), h('p', 'sub', `Sent with it: ${VER()} · ${where} · ${device}`), hp, say, go); if (C.privacy) f.append(' ', btn('Privacy Details', P.privacy, 'act'));
    f.onsubmit = async e => {
      e.preventDefault(); say.className = 'say'; if (t.value.trim().length < 5) { say.classList.add('bad'); say.textContent = 'Write a few words first.'; t.focus(); return; }
      go.disabled = true; say.textContent = 'Sending…'; let r = null; const stop = new AbortController(), wait = setTimeout(() => stop.abort(), 15000);
      try { r = await fetch(C.api + '/feedback', { method: 'POST', body: JSON.stringify({ category: s.value, message: t.value, version: VER(), place: where, device, website: hp.value }), headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal }); r.data = await r.json(); } catch (err) {} clearTimeout(wait); go.disabled = false;
      if (r && r.ok && r.data && r.data.ok) { draft = t.value = ''; say.classList.add('good'); say.textContent = 'Got it. Thank you!'; }
      else { say.classList.add('bad'); say.textContent = navigator.onLine === false ? 'You’re offline. Your message is still here; send it when you’re back online.' : r && r.status === 429 ? 'That’s a lot of messages at once. Wait a minute, then try again. Your message is still here.' : 'That didn’t send. Your message is still here; try again in a moment.'; }
    }; b.append(f);
  }
  function paintToggle(e) { const on = choice === 'yes'; e.querySelector('b').textContent = on ? 'ON' : 'OFF'; e.querySelector('button.act').textContent = on ? 'Turn Off' : 'Turn On'; }
  function toggle() { const d = h('div', 'stat cwbeta-stats'), s = h('span', '', 'Share gameplay statistics: '); s.append(h('b')); d.append(s, btn('', () => setStats(choice !== 'yes'), 'act')); paintToggle(d); return d; }

  // ---------------------------------------------------------------- main menu, Settings and pause menus
  const foot = h('div', 'cwbeta-foot'); foot.append(h('b', '', 'Public Beta • ' + VER()), btn('What’s New', P.news), btn('Known Issues', P.issues)); if (feedbackOn) foot.append(btn('Send Feedback', P.feedback)); if (C.privacy) foot.append(btn('Privacy', P.privacy)); main.append(foot);
  let card = null; const closeHello = () => { if (card) { card.remove(); card = null; } };
  const busy = () => document.getElementById('emma-woods-splash') || window.CWOpeningPending || document.getElementById('cwOpening');
  function hello() {
    const ask = statsOn && !choice && !navigator.globalPrivacyControl, greet = !store.get(HELLO); if (card || !(ask || greet) || !main.classList.contains('active') || new URLSearchParams(location.search).has('room')) return; if (busy()) { setTimeout(hello, 1200); return; }
    card = h('div', 'cwbeta-hello'); card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Welcome'); card.append(h('h2', '', 'Welcome, playtester!'), h('p', '', 'Calamity War is still being built, so expect rough edges. Thank you for helping us find them.'));
    if (ask) { card.append(h('p', 'q', 'Help us improve Calamity War by sharing optional gameplay statistics?')); const two = h('div', 'cwbeta-two'); two.append(btn('Share Statistics', () => { store.set(HELLO, '1'); setStats(true); }), btn('No Thanks', () => { store.set(HELLO, '1'); setStats(false); })); card.append(two, btn('Privacy Details', P.privacy, 'lk')); }
    else card.append(btn('Let’s Play', () => { store.set(HELLO, '1'); closeHello(); }), ' '); card.append(btn('Known Issues', P.issues, 'lk')); main.append(card);
    ['keydown', 'keyup'].forEach(t => card.addEventListener(t, e => { if (/^(Enter| )$/.test(e.key)) e.stopPropagation(); }));
  }
  // Enter on one of our buttons presses that button, not the highlighted menu item
  addEventListener('keydown', e => { if (/^(Enter| )$/.test(e.key) && e.target.closest && e.target.closest('.cwbeta-foot, .cwbeta-hello')) { e.stopImmediatePropagation(); } }, true);
  document.addEventListener('emmaWoodsSplashComplete', () => setTimeout(hello, 900)); document.addEventListener('cwOpeningEnd', () => setTimeout(hello, 600)); setTimeout(hello, 2500);
  // sports and dance build their pause panel each time it opens
  if (feedbackOn) new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; const p = n.matches('.cwb-pause .panel') ? n : null; if (p && !p.classList.contains('cwb-howto') && !p.querySelector('.cwbeta-fb')) { const b = btn('Send Feedback', P.feedback, 'cwbeta-fb'); p.append(b); } } }).observe(document.getElementById('app') || document.body, { subtree: true, childList: true });
  window.CWBeta = Object.assign(G, { open: k => P[k] && P[k](), feedbackOn, statsOn, privacyOn: !!C.privacy, toggle, close, isOpen: () => !!box, _peek: () => [...q] }); begin();
})();
