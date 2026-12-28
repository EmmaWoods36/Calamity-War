// Calamity War v0.74 menu effects: supernatural lightning for the stage wheel and the versus screen.
// window.CWBolts.attach(canvas, { colors, rate, targets, edgeBias, branch }) -> { stop(), strike(from, to, opts) }
(function () {
  'use strict';
  const rand = (a, b) => a + Math.random() * (b - a);

  // Jagged bolt between two points by recursive midpoint displacement; optional side branches.
  function boltPath(x1, y1, x2, y2, jag, depth, out, branches, branchChance) {
    if (depth <= 0) { out.push([x2, y2]); return; }
    const mx = (x1 + x2) / 2 + (Math.random() - .5) * jag, my = (y1 + y2) / 2 + (Math.random() - .5) * jag;
    boltPath(x1, y1, mx, my, jag / 2, depth - 1, out, branches, branchChance);
    if (branches && Math.random() < branchChance) {
      const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < .5 ? -1 : 1) * rand(.4, 1.1);
      const len = Math.hypot(x2 - x1, y2 - y1) * rand(.4, .8);
      const b = [[mx, my]]; boltPath(mx, my, mx + Math.cos(ang) * len, my + Math.sin(ang) * len, jag / 2, depth - 1, b, null, 0);
      branches.push(b);
    }
    boltPath(mx, my, x2, y2, jag / 2, depth - 1, out, branches, branchChance);
  }

  function attach(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const o = Object.assign({ colors: ['#c77dff', '#e0aaff', '#ff4fd8', '#7b2cff'], rate: 1.6, branch: .35, width: 1, flash: true }, opts);
    const bolts = [];
    let raf = 0, last = 0, next = 0, alive = true, W = 0, H = 0, dpr = 1;

    function resize() {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = canvas.clientWidth | 0, h = canvas.clientHeight | 0;
      if (w !== W || h !== H) { W = w; H = h; canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr); }
    }
    function randomEdgePoint() {
      const s = Math.floor(Math.random() * 4);
      return s === 0 ? [rand(0, W), -10] : s === 1 ? [W + 10, rand(0, H)] : s === 2 ? [rand(0, W), H + 10] : [-10, rand(0, H)];
    }
    function strike(from, to, so = {}) {
      if (!W) resize();
      const a = from || randomEdgePoint();
      const b = to || [rand(W * .1, W * .9), rand(H * .1, H * .9)];
      const pts = [[a[0], a[1]]], branches = [];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      boltPath(a[0], a[1], b[0], b[1], len * (so.jag || .28), so.depth || 7, pts, branches, so.branch ?? o.branch);
      bolts.push({ pts, branches, t: 0, life: so.life || rand(.16, .34), color: so.color || o.colors[Math.floor(Math.random() * o.colors.length)], w: (so.width || 1) * o.width, flick: Math.random() * 10 });
      if (o.flash && so.flash !== false && len > Math.min(W, H) * .5 && typeof o.onFlash === 'function') o.onFlash(bolts[bolts.length - 1].color);
    }
    function draw(b, k) {
      const alpha = (1 - k) * (.65 + .35 * Math.sin((b.t + b.flick) * 90));
      const path = (list) => { ctx.beginPath(); ctx.moveTo(list[0][0], list[0][1]); for (let i = 1; i < list.length; i++) ctx.lineTo(list[i][0], list[i][1]); ctx.stroke(); };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.shadowColor = b.color; ctx.shadowBlur = 18;
      ctx.globalAlpha = alpha * .45; ctx.strokeStyle = b.color; ctx.lineWidth = 7 * b.w; path(b.pts);
      ctx.globalAlpha = alpha; ctx.lineWidth = 2.4 * b.w; path(b.pts);
      ctx.shadowBlur = 6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1 * b.w; path(b.pts);
      ctx.strokeStyle = b.color; ctx.lineWidth = 1.2 * b.w; ctx.globalAlpha = alpha * .8;
      for (const br of b.branches) path(br);
    }
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (!canvas.isConnected) { stop(); return; }
      if (!canvas.offsetParent) return; // screen hidden
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      resize();
      if (now > next) {
        const targets = typeof o.targets === 'function' ? o.targets() : null;
        if (targets && targets.length && Math.random() < .7) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          strike(t.from || null, t.to, t);
        } else strike();
        next = now + rand(120, 1000 / o.rate * 1.6);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]; b.t += dt; const k = b.t / b.life;
        if (k >= 1) { bolts.splice(i, 1); continue; }
        draw(b, k);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    function stop() { alive = false; cancelAnimationFrame(raf); }
    raf = requestAnimationFrame(frame);
    return { stop, strike };
  }

  window.CWBolts = { attach };

  // Face height on each select card (fraction of card height, eyes-to-mouth center). Used to frame cut-ins and face tiles.
  const FACE_Y = { yuta: .48, nico: .47, mani: .47, akila: .44, rai: .44, roger: .42, shinichi: .43, dammo: .42, akira: .39, miwa: .44, diastre: .41, goro: .34, malachai: .41, raijin: .44, mahje: .41, semuda: .40, shanti: .41, nikki: .42, esther: .42, rose: .43, rikku: .41, daisuke: .44, tenganisha: .44, tenagnisha: .44, adrian: .40, diego: .42, machai: .40, machi: .40, baburu: .40, awar: .40, awar_aries: .40, seccla_aries: .38, nox_aries: .43, dante: .42, dante_aries: .42, michelle: .43, pierre: .44, mammon: .45, ambusher: .41, guard: .41, vasta: .345 };
  // v1.16 training dummies: busts framed from their approved models (tools/dummy_cutouts.py puts the face at 34%)
  FACE_Y.training_dummy_kekkushin = FACE_Y.training_dummy_ninja = FACE_Y.training_dummy_stationary = .34;
  window.CWFaceY = id => FACE_Y[id] ?? .46;
  // v1.17 (Shun: standardize the diamond crops): measured face centre (nose level) in each cut-out (assets/cutouts, 720x928),
  // as [x, y] fractions of the image. The HUD diamond and bench tiles centre this point, so every fighter sits the same way.
  const CUT_FACE = { adrian: [.45, .55], akila: [.45, .56], akira: [.6, .46], awar: [.51, .59], awar_aries: [.51, .59], baburu: [.62, .5], daisuke: [.5, .67], dammo: [.5, .55],
    danpen_shikake: [.59, .55], danpen_tokei: [.46, .49], dante: [.42, .45], dante_aries: [.42, .45], diastre: [.45, .55], diego: [.6, .55], esther: [.53, .59], goro: [.46, .4],
    machai: [.36, .56], machi: [.36, .56], mahje: [.61, .55], malachai: [.55, .46], mammon: [.5, .48], mani: [.55, .64], michelle: [.47, .45], miwa: [.49, .56], nico: [.55, .66],
    nikki: [.5, .5], nox_aries: [.5, .52], pierre: [.5, .54], rai: [.5, .51], raijin: [.42, .42], rikku: [.45, .54], roger: [.5, .5], rose: [.5, .5], seccla_aries: [.5, .47],
    semuda: [.51, .41], shanti: [.59, .55], shinichi: [.45, .54], tenagnisha: [.5, .55], tenganisha: [.5, .55], yuta: [.5, .66],
    training_dummy_kekkushin: [.5, .53], training_dummy_ninja: [.5, .34], training_dummy_stationary: [.5, .34], guard: [.52, .485], ambusher: [.52, .485], vasta: [.51, .40] };
  // Fight portraits: Amber's "Battle portraits" sheet (Dec 25), every fighter's eyes on the same line of the diamond. Middle of the picture
  // (x, y) and how much of the cut-out's width shows, all as fractions of the cut-out.
  const HUD_FACE = { vasta: [0.505, 0.395, 0.560], guard: [0.520, 0.470, 0.500], ambusher: [0.520, 0.470, 0.500], adrian: [0.500, 0.540, 0.565], akila: [0.528, 0.563, 0.637], akira: [0.472, 0.407, 0.685], awar_aries: [0.497, 0.583, 0.675], baburu: [0.661, 0.418, 0.661], daisuke: [0.520, 0.640, 0.704], dammo: [0.519, 0.596, 0.617], danpen_shikake: [0.575, 0.525, 0.545], danpen_tokei: [0.445, 0.481, 0.545], dante_aries: [0.472, 0.422, 0.658], diastre: [0.500, 0.554, 0.670], diego: [0.508, 0.528, 0.625], esther: [0.483, 0.534, 0.727], goro: [0.433, 0.428, 0.600], machai: [0.400, 0.568, 0.732], mahje: [0.578, 0.550, 0.640], malachai: [0.620, 0.385, 0.653], mammon: [0.511, 0.477, 0.640], mani: [0.514, 0.566, 0.682], michelle: [0.450, 0.438, 0.624], miwa: [0.492, 0.562, 0.566], nico: [0.511, 0.582, 0.628], nikki: [0.556, 0.467, 0.612], nox_aries: [0.418, 0.452, 0.647], pierre: [0.486, 0.512, 0.629], rai: [0.500, 0.489, 0.663], raijin: [0.436, 0.398, 0.722], rikku: [0.450, 0.523, 0.641], roger: [0.489, 0.518, 0.768], rose: [0.478, 0.489, 0.581], seccla_aries: [0.470, 0.404, 0.678], semuda: [0.497, 0.410, 0.551], shanti: [0.578, 0.542, 0.601], shinichi: [0.492, 0.532, 0.654], tenganisha: [0.508, 0.470, 0.702], yuta: [0.511, 0.602, 0.728] };
  window.CWHudFace = (id, wide = 1) => { const f = HUD_FACE[id]; if (!f) return null; const w = f[2] * wide, iw = 1 / w, ih = iw * 928 / 720, p = (c, i) => +((.5 - c * i) / (1 - i) * 100).toFixed(2);
    return { size: `${+(iw * 100).toFixed(1)}% auto`, pos: `${p(f[0], iw)}% ${p(f[1], ih)}%` }; };
  window.CWCutFace = id => CUT_FACE[id] || null;
  // background-position [x%, y%] that centres the face of cut-out `id` in a box of boxW x boxH drawn at background-size zoom*100% auto
  window.CWCutPos = (id, boxW, boxH, zoom) => { const f = CUT_FACE[id] || [.5, .5], iw = boxW * zoom, ih = iw * 928 / 720;
    const px = iw > boxW ? (iw * f[0] - boxW / 2) / (iw - boxW) : .5, py = ih > boxH ? (ih * f[1] - boxH / 2) / (ih - boxH) : .5;
    return [Math.round(Math.max(0, Math.min(1, px)) * 100), Math.round(Math.max(0, Math.min(1, py)) * 100)]; };
  // Background-position Y (%) that puts the face center in the middle of a box, for a card drawn at background-size: <zoom*100>% auto.
  window.CWFacePos = (id, boxW, boxH, zoom = 1) => {
    const Hi = boxW * zoom * 1.5, fy = window.CWFaceY(id);
    if (Hi <= boxH) return 50;
    return Math.max(0, Math.min(100, (Hi * fy - boxH / 2) / (Hi - boxH) * 100));
  };
})();

// ===================================================================== OPENING CINEMATIC (fullscreen, skippable, replayable)
// assets/opening/opening.json describes the video (+ poster, title and acts). It plays once per session right after the
// Emma Woods splash and fades into the main menu. Skip: button, Esc, Enter, Space or tap. Gallery > Cut Scenes replays
// it from the start or from any act, with a chapter bar, pause and seeking.
(function () {
  'use strict';
  const invited = new URLSearchParams(location.search).has('room') || new URLSearchParams(location.search).has('online');   // an online invite goes straight to the lobby, not the opening
  let cfg = null, found = null, checked = false;
  const base = 'assets/opening/';
  const check = fetch(base + 'opening.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    .then(c => { cfg = c; found = c && c.enabled && c.video ? base + c.video : null; checked = true; if (found && !invited && !sessionStorage.getItem('cw.openingPlayed')) window.CWOpeningPending = true; });
  const acts = () => (cfg && Array.isArray(cfg.acts) ? cfg.acts : []);
  const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // opts.item: a retired opening from cfg.drafts, played in the same player (chapter bar, pause, seeking)
  function play(opts = {}) {
    const gallery = !!opts.gallery, item = opts.item || cfg, acts = () => (item && Array.isArray(item.acts) ? item.acts : []);
    if (!found || (!opts.force && !gallery && (invited || sessionStorage.getItem('cw.openingPlayed')))) { window.CWOpeningPending = false; return false; }
    if (!gallery) sessionStorage.setItem('cw.openingPlayed', '1');
    document.getElementById('cwOpening')?.remove();
    const wrap = document.createElement('div'); wrap.id = 'cwOpening'; if (gallery) wrap.classList.add('gallery');
    wrap.innerHTML = `<video playsinline preload="auto"></video>
      <div class="bar"><div class="act"></div><div class="track"><i class="fill"></i>${acts().map((a, i) => `<b class="mark" data-i="${i}" title="${a.name}"></b>`).join('')}</div><div class="time"></div></div>
      <button type="button" class="skip">${gallery ? 'CLOSE ✕' : 'SKIP ▸▸'}</button><button type="button" class="sound" hidden>🔊 TAP FOR SOUND</button><div class="paused">❚❚</div>`;
    document.body.appendChild(wrap);
    const v = wrap.querySelector('video'); v.src = opts.item ? base + item.video : found;
    if (gallery && item.poster) v.poster = base + item.poster;   // not before the real opening: the cover gives the shot away
    const track = wrap.querySelector('.track'), fill = wrap.querySelector('.fill'), actEl = wrap.querySelector('.act'), timeEl = wrap.querySelector('.time');
    v.addEventListener('loadedmetadata', () => {
      const d = v.duration || 120;
      wrap.querySelectorAll('.mark').forEach(m => { m.style.left = (acts()[m.dataset.i].t / d * 100) + '%'; });
      if (opts.at) v.currentTime = opts.at;
    });
    const actAt = t => { let k = 0; acts().forEach((a, i) => { if (t >= a.t - .05) k = i; }); return k; };
    let lastAct = -1;
    v.addEventListener('timeupdate', () => {
      const d = v.duration || 120; fill.style.width = (v.currentTime / d * 100) + '%'; timeEl.textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
      const k = actAt(v.currentTime);
      if (k !== lastAct && acts()[k]) { lastAct = k; actEl.textContent = `ACT ${k + 1} · ${acts()[k].name.toUpperCase()}`; wake(); }
    });
    if (!acts().length) actEl.textContent = String(item.title || '').toUpperCase();
    // controls fade in on mouse move / tap and fade out again
    let hideT = 0; const wake = () => { wrap.classList.add('ui'); clearTimeout(hideT); hideT = setTimeout(() => wrap.classList.remove('ui'), 2600); };
    wrap.addEventListener('mousemove', wake); wake();
    track.addEventListener('click', ev => { const r = track.getBoundingClientRect(); v.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (v.duration || 120); ev.stopPropagation(); wake(); });
    const seekAct = dir => { const k = Math.max(0, Math.min(acts().length - 1, actAt(v.currentTime + (dir > 0 ? .1 : -2)) + dir)); if (acts()[k]) v.currentTime = acts()[k].t; wake(); };
    const toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); wrap.classList.toggle('is-paused', v.paused); wake(); };
    v.addEventListener('click', () => { if (gallery) toggle(); else wake(); });
    let done = false;
    const end = () => {
      if (done) return; done = true; wrap.classList.add('out');
      document.removeEventListener('keydown', key, true);
      setTimeout(() => { v.pause(); v.removeAttribute('src'); v.load(); wrap.remove(); opts.done && opts.done(); window.CWOpeningPending = false; document.dispatchEvent(new CustomEvent('cwOpeningEnd', { detail: { gallery } })); }, 700);
    };
    const key = ev => {
      if ((window.CWBoards && CWBoards.open()) || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '')) return;   // the scoreboard name box keeps its keys
      if (gallery) {
        if (ev.key === 'Escape') end(); else if (ev.key === ' ' || ev.key === 'Spacebar' || ev.key === 'Enter') toggle();
        else if (ev.key === 'ArrowRight') seekAct(1); else if (ev.key === 'ArrowLeft') seekAct(-1); else return;
      } else if (['Escape', 'Enter', ' ', 'Spacebar'].includes(ev.key)) end(); else return;
      ev.preventDefault(); ev.stopPropagation();
    };
    document.addEventListener('keydown', key, true);
    wrap.querySelector('.skip').addEventListener('click', ev => { ev.stopPropagation(); end(); });
    const snd = wrap.querySelector('.sound');
    snd.addEventListener('click', ev => { ev.stopPropagation(); v.muted = false; snd.hidden = true; });
    v.addEventListener('ended', end); v.addEventListener('error', end);
    v.play().catch(() => { v.muted = true; snd.hidden = false; v.play().catch(end); }); // browsers block autoplay with sound until a tap
    document.dispatchEvent(new CustomEvent('cwOpeningStart', { detail: { gallery } }));
    return true;
  }
  // v1.46 (Amber): how the game was made, on its own card before the opening movie. A tap or 5 seconds moves on
  function notice(next) {
    if (!found || invited || sessionStorage.getItem('cw.openingPlayed')) return next();
    const n = document.createElement('div'); n.id = 'cwNotice'; n.setAttribute('role', 'dialog');
    const p = document.createElement('p'); p.textContent = (window.CWText && window.CWText('aiNote')) || 'AI was used to create this game. The original story and character designs were created by a human.';
    n.appendChild(p); document.body.appendChild(n); requestAnimationFrame(() => n.classList.add('on'));
    let over = false; const go = ev => { if (ev && ev.type === 'keydown') { ev.preventDefault(); ev.stopPropagation(); } if (over) return; over = true; clearTimeout(t); document.removeEventListener('keydown', go, true); next(); n.classList.remove('on'); setTimeout(() => n.remove(), 500); };
    const t = setTimeout(go, 5000); document.addEventListener('keydown', go, true); n.addEventListener('click', go);
  }
  document.addEventListener('emmaWoodsSplashComplete', () => check.then(() => notice(() => play())));

  // v1.46.4 (Aaron: "music is also gone from cut scenes"): one video player for every scene, unlocked by the first tap or key. Safari
  // refuses sound from a player that no tap ever started, and the scene then played silent to the end
  const film = document.createElement('video'); film.setAttribute('playsinline', ''); film.preload = 'auto'; let filmOK = false;
  const bless = () => { if (filmOK || film.isConnected) return; filmOK = true; try { film.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; film.play().then(() => { if (!film.isConnected) film.pause(); }).catch(() => { filmOK = false; }); } catch (e) { filmOK = false; } };
  ['pointerup', 'keydown', 'touchend', 'click'].forEach(t => window.addEventListener(t, bless, { capture: true, passive: true }));
  // a single cinematic clip, full screen; tap, Enter, Esc or the end closes it
  function playClip(c, done, label) {
    if (document.querySelector('.cw-clip')) return;   // one video at a time
    const w = document.createElement('div'); w.className = 'cw-clip';
    w.innerHTML = `<button type="button" class="x">${label || 'CLOSE ✕'}</button><button type="button" class="snd" hidden>🔊 TAP FOR SOUND</button>`;
    const v = film; v.muted = false; v.poster = base + (c.poster || ''); v.src = base + c.file; w.prepend(v); document.body.appendChild(w);
    const snd = w.querySelector('.snd'), loud = () => { if (!v.muted) return false; v.muted = false; snd.hidden = true; v.play().catch(() => {}); return true; };   // refused sound: the first tap turns it on, it doesn't skip the scene
    let over = false; const fail = () => end();   // a video that can't load never blocks the story
    const end = () => { if (over) return; over = true; document.removeEventListener('keydown', key, true); v.removeEventListener('error', fail); v.removeEventListener('ended', end); v.removeEventListener('click', tap); v.pause(); w.remove(); v.removeAttribute('src'); v.removeAttribute('poster'); v.load(); document.dispatchEvent(new CustomEvent('cwOpeningEnd', { detail: { gallery: true } })); done && done(); };
    const key = ev => { if ((window.CWBoards && CWBoards.open()) || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '')) return; if (['Escape', 'Enter', ' ', 'Backspace'].includes(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); end(); } };
    document.addEventListener('keydown', key, true);
    const tap = () => { if (!loud()) end(); };
    w.querySelector('.x').addEventListener('click', end); snd.addEventListener('click', loud); v.addEventListener('error', fail); v.addEventListener('ended', end); v.addEventListener('click', tap);
    document.dispatchEvent(new CustomEvent('cwOpeningStart', { detail: { gallery: true } }));
    v.play().catch(() => { if (over) return; v.muted = true; snd.hidden = false; v.play().catch(() => {}); });
  }
  // Gallery > Theater: the current opening, every retired opening (Opening Draft V1, V2...), other cinematics and story scenes
  function showCutscenes(host) {
    check.then(() => {
      host = host || document.getElementById('galleryScreen'); if (!host) return;
      host.querySelector('.cw-cutscenes')?.remove();
      const p = document.createElement('div'); p.className = 'cw-cutscenes';
      if (!found) p.innerHTML = `<div class="cw-cs-panel"><h2>Theater</h2><p>No cinematics yet.</p><button type="button" class="close">CLOSE</button></div>`;
      else p.innerHTML = `<div class="cw-cs-panel"><div class="kicker">GALLERY · THEATER</div>
        <div class="cw-cs-card"><button type="button" class="poster" style="background-image:url('${base}${cfg.poster || ''}')"><i>▶</i></button>
          <div class="meta"><small>${cfg.subtitle || 'Opening'}</small><h2>${cfg.title || 'Opening'}</h2><span>Opening cinematic${cfg.duration ? ' · ' + cfg.duration : ''}</span>
            <div class="acts">${acts().map((a, i) => `<button type="button" class="actbtn" data-t="${a.t}" style="background-image:url('${base}${a.thumb || cfg.poster}')"><b>ACT ${i + 1}</b><em>${a.name}</em></button>`).join('')}</div></div></div>
        <div class="row"><button type="button" class="play">▶ PLAY OPENING</button><button type="button" class="close">CLOSE</button></div></div>`;
      if (found && cfg.comingSoon) {
        const panel = p.querySelector('.cw-cs-panel'), n = document.createElement('div'); n.className = 'cw-cs-soon'; n.textContent = cfg.comingSoon;
        panel.insertBefore(n, panel.querySelector('.row'));
      }
      if (found && Array.isArray(cfg.drafts) && cfg.drafts.length) {
        const panel = p.querySelector('.cw-cs-panel'), row = panel.querySelector('.row'), sec = document.createElement('div'); sec.className = 'cw-cs-story cw-cs-drafts';
        sec.innerHTML = `<small>OPENING DRAFTS</small><div class="grid">${cfg.drafts.map((c, i) => `<button type="button" data-draft="${i}" style="background-image:url('${base}${c.poster}')"><span><b>${c.subtitle || ''} · ${c.duration || ''}</b>${c.title}</span></button>`).join('')}</div>`;
        panel.insertBefore(sec, row);
        sec.querySelectorAll('[data-draft]').forEach(btn => btn.addEventListener('click', () => play({ gallery: true, item: cfg.drafts[+btn.dataset.draft], done: () => btn.focus() })));
      }
      // v0.87: extra cinematics (character reveals etc.) listed in opening.json "clips"
      if (found && Array.isArray(cfg.clips) && cfg.clips.length) {
        const panel = p.querySelector('.cw-cs-panel'), row = panel.querySelector('.row');
        const sec = document.createElement('div'); sec.className = 'cw-cs-story cw-cs-clips';
        sec.innerHTML = `<small>CINEMATICS</small><div class="grid">${cfg.clips.map((c, i) => window.CWFilmLocked && window.CWFilmLocked(c.unlock) ? `<button type="button" disabled aria-label="Locked video"><span><b>${c.subtitle || ''}</b>??? Win “${c.unlock}” in Story Mode</span></button>` : `<button type="button" data-clip="${i}" style="background-image:url('${base}${c.poster}')"><span><b>${[c.subtitle, c.duration].filter(Boolean).join(' · ')}</b>${c.title}</span></button>`).join('')}</div>`;
        panel.insertBefore(sec, row);
        sec.querySelectorAll('[data-clip]').forEach(btn => btn.addEventListener('click', () => playClip(cfg.clips[+btn.dataset.clip], () => btn.focus())));
      }
      // v0.82: story scene replays (talking-portrait scenes; chapters not reached yet stay locked)
      if (window.CWStoryScenes) {
        const list = window.CWStoryScenes.list(), panel = p.querySelector('.cw-cs-panel'), row = panel.querySelector('.row') || panel.querySelector('.close');
        const sec = document.createElement('div'); sec.className = 'cw-cs-story';
        const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        sec.innerHTML = `<small>STORY SCENES · ${list.filter(e => e.seen).length}/${list.length}</small><div class="grid">${list.map(e => e.seen
          ? `<button type="button" data-ch="${esc(e.chapter)}" style="background-image:url('${esc(e.bg)}')"><span><b>${esc(e.chapter)}</b>${esc(e.title)}</span></button>`
          : `<button type="button" disabled aria-label="Locked scene"><span><b>${esc(e.chapter)}</b>???</span></button>`).join('')}</div>`;
        panel.insertBefore(sec, row);
        sec.querySelectorAll('[data-ch]').forEach(btn => btn.addEventListener('click', () => window.CWStoryScenes.play(btn.dataset.ch, () => btn.focus())));
      }
      host.appendChild(p);
      const close = () => p.remove();
      p.addEventListener('click', ev => { if (ev.target === p) close(); });
      p.querySelectorAll('.close').forEach(b => b.addEventListener('click', close));
      p.querySelector('.poster')?.addEventListener('click', () => play({ gallery: true }));
      p.querySelector('.play')?.addEventListener('click', () => play({ gallery: true }));
      p.querySelectorAll('.actbtn').forEach(b => b.addEventListener('click', () => play({ gallery: true, at: Number(b.dataset.t) })));
    });
  }
  const clip = (id, done, label) => check.then(() => { const c = found && [...(cfg.clips || []), ...(cfg.pieces || [])].find(x => x.id === id); if (c) playClip(c, done, label); else done && done(); });
  window.CWOpening = { clip, play: (at) => play({ gallery: true, at }), available: () => !!found };
  window.CWCutscenes = { show: showCutscenes };
})();

// ===================================================================== MENU GAMEPAD (v0.80)
// Menus had no controller support. Outside of fights this turns the D-pad / left stick into arrow keys, A into Enter and
// B into Escape (with hold-to-repeat), so every keyboard-driven menu works on a controller. Fights read the pad themselves.
(function () {
  'use strict';
  const MAP = [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight'], [0, 'Enter'], [1, 'Escape'], [9, 'Enter']];
  const held = {}, next = {};
  let connected = false;
  const fire = key => { const ev = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(ev); };
  function poll(now) {
    requestAnimationFrame(poll);
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const was = connected; connected = pads.length > 0;
    if (was !== connected) document.dispatchEvent(new CustomEvent('cwPadChange', { detail: { connected } }));
    if (!pads.length || (window.CW3D && window.CW3D.running)) { for (const k in held) held[k] = false; return; }
    const p = pads[0], b = i => !!(p.buttons[i] && p.buttons[i].pressed);
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const state = { ArrowUp: b(12) || ay < -.6, ArrowDown: b(13) || ay > .6, ArrowLeft: b(14) || ax < -.6, ArrowRight: b(15) || ax > .6, Enter: b(0) || b(9), Escape: b(1) };
    for (const key in state) {
      if (state[key] && !held[key]) { fire(key); next[key] = now + 380; }
      else if (state[key] && key.startsWith('Arrow') && now >= next[key]) { fire(key); next[key] = now + 120; }
      held[key] = state[key];
    }
  }
  requestAnimationFrame(poll);
  window.CWPad = { connected: () => connected };
})();
