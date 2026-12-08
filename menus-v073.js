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
  const FACE_Y = { yuta: .48, nico: .47, mani: .47, akila: .44, rai: .44, roger: .42, shinichi: .43, dammo: .42, akira: .39, miwa: .44, diastre: .41, goro: .34, malachai: .41, raijin: .44, mahje: .41, semuda: .40, shanti: .41, nikki: .42, esther: .42, rose: .43, rikku: .41, daisuke: .44, tenganisha: .44, tenagnisha: .44, adrian: .40, diego: .42, machai: .40, machi: .40, baburu: .40, awar: .40, awar_aries: .40, seccla_aries: .38, nox_aries: .43, dante: .42, dante_aries: .42, michelle: .43, pierre: .44, mammon: .45 };
  window.CWFaceY = id => FACE_Y[id] ?? .46;
  // Background-position Y (%) that puts the face center in the middle of a box, for a card drawn at background-size: <zoom*100>% auto.
  window.CWFacePos = (id, boxW, boxH, zoom = 1) => {
    const Hi = boxW * zoom * 1.5, fy = window.CWFaceY(id);
    if (Hi <= boxH) return 50;
    return Math.max(0, Math.min(100, (Hi * fy - boxH / 2) / (Hi - boxH) * 100));
  };
})();

// ===================================================================== OPENING CINEMATIC (fullscreen, skippable)
// Drop the finished video in assets/opening/ and enable it in opening.json. It plays once per session right after the
// Emma Woods splash, then fades into the main menu. Skip: button, Esc, Enter, Space, or tap.
(function () {
  'use strict';
  // assets/opening/opening.json: { "enabled": true, "video": "opening.mp4" }; set enabled when the video is added.
  let found = null, checked = false;
  const check = fetch('assets/opening/opening.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    .then(cfg => { found = cfg && cfg.enabled && cfg.video ? 'assets/opening/' + cfg.video : null; checked = true; if (found && !sessionStorage.getItem('cw.openingPlayed')) window.CWOpeningPending = true; });

  function play(force) {
    if (!found || (!force && sessionStorage.getItem('cw.openingPlayed'))) { window.CWOpeningPending = false; return false; }
    sessionStorage.setItem('cw.openingPlayed', '1');
    const wrap = document.createElement('div'); wrap.id = 'cwOpening';
    wrap.innerHTML = `<video playsinline preload="auto"></video><button type="button" class="skip">SKIP ▸▸</button><button type="button" class="sound" hidden>🔊 TAP FOR SOUND</button>`;
    document.body.appendChild(wrap);
    const v = wrap.querySelector('video'); v.src = found;
    let done = false;
    const end = () => {
      if (done) return; done = true; wrap.classList.add('out');
      document.removeEventListener('keydown', key, true);
      setTimeout(() => { wrap.remove(); window.CWOpeningPending = false; document.dispatchEvent(new CustomEvent('cwOpeningEnd')); }, 700);
    };
    const key = ev => { if (['Escape', 'Enter', ' ', 'Spacebar'].includes(ev.key)) { ev.preventDefault(); ev.stopPropagation(); end(); } };
    document.addEventListener('keydown', key, true);
    wrap.querySelector('.skip').addEventListener('click', ev => { ev.stopPropagation(); end(); });
    const snd = wrap.querySelector('.sound');
    snd.addEventListener('click', ev => { ev.stopPropagation(); v.muted = false; snd.hidden = true; });
    v.addEventListener('ended', end); v.addEventListener('error', end);
    v.play().catch(() => { v.muted = true; snd.hidden = false; v.play().catch(end); }); // browsers block autoplay with sound until a tap
    document.dispatchEvent(new CustomEvent('cwOpeningStart'));
    return true;
  }
  document.addEventListener('emmaWoodsSplashComplete', () => { if (checked) play(); else check.then(() => play()); });
  window.CWOpening = { play: () => play(true), available: () => !!found };
})();
