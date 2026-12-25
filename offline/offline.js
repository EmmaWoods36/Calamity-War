/* Calamity War: install and offline play.
 *
 * Adds a "Play offline" button to the main menu. Its panel does two things:
 *   1. Install: puts the game on the device with its own icon and window.
 *   2. Save for offline: downloads the game's files into the browser so it runs
 *      with no internet. The copy is then kept in step with the site: changed
 *      files are fetched again the next time the game is opened online.
 *
 * Nothing here runs for a player who never opens the panel: no service worker is
 * registered and nothing is stored until "Save for offline" is pressed.
 *
 * Pieces: this file (panel + downloader), ../sw.js (serves the saved copy),
 * ../manifest.webmanifest (install details), files.json (fallback file list).
 * To switch everything off for one browser, open the game with ?sw=off.
 */
(() => {
  'use strict';
  if (window.CWOffline) return;

  const ROOT = new URL('../', document.currentScript.src).href;   // the folder that holds index.html
  const CFG = {
    files: 'cw-offline-files-v1',
    meta: 'cw-offline-meta-v1',
    metaUrl: ROOT + '__offline__/index.json',
    branch: 'HEAD',              // the branch GitHub Pages publishes
    fallbackList: ROOT + 'offline/files.json',
    workers: 4,                  // files downloaded at once
    recheckMinutes: 30,
    // ---- What goes in the offline copy (paths are relative to the repo root) ----
    // Everything the running game can ask for lives here:
    include: [/^[^/]+\.(html|js|css|json|webmanifest)$/i, /^(engine3d|vendor|data|patches|assets|offline)\//],
    // ...minus things it never loads (GitHub Pages does not even publish names starting with _ or .):
    exclude: [/(^|\/)[._]/, /\.(md|txt|csv|py|sh|bat|psd|blend|zip|map)$/i, /^assets\/spliced_sprites\//, /^assets\/select_cards\/[^/]+_select\.png$/],
    // Only the classic 2D engine (Settings > "3D fight engine" off) uses these. Optional, large:
    classic2d: [/^assets\/sprites\//],
    // The story videos and openings (about 310 MB). Optional: without them the story skips straight past each one.
    videos: [/^assets\/opening\/.*\.mp4$/i],
    // ...except these, which the 3D game shows too:
    always: [/^assets\/sprites\/rai\/rai_idle\.png$/],
    // Screens where the downloader waits so it never competes with the game for the computer:
    busyScreens: ['fightScreen', 'danceScreen', 'basketballScreen', 'calamitySportsScreen']
  };

  const params = new URLSearchParams(location.search);
  const supported = 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext && !!(window.crypto && crypto.subtle);

  const S = {
    phase: 'none',          // none | listing | saving | paused | ready | error
    note: '',               // extra line under the status
    meta: null,             // the saved record: { enabled, complete, classic2d, updated, checked, commit, files: { path: [sha, size, absent?] } }
    list: null,             // latest file list: { source, commit, files: [{ path, size, sha }] }
    need: [],               // files still to fetch
    doneBytes: 0, totalBytes: 0, doneFiles: 0, totalFiles: 0, classicBytes: 0,
    userPaused: false, running: false, quiet: false,
    installEvent: null, installed: false,
    misses: []
  };

  // ------------------------------------------------------------------ helpers
  // One spelling per file address (the same rule as keyFor in sw.js), whatever characters the name has.
  const fileUrl = path => ROOT + path.split('/').map(encodeURIComponent).join('/');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mb = bytes => {
    const m = bytes / 1048576;
    if (m >= 1000) return (m / 1024).toFixed(2) + ' GB';
    return (m >= 100 ? Math.round(m) : m.toFixed(1)) + ' MB';
  };
  const small = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);   // phones start without the videos
  const wanted = (path, classic2d, videos = true) => {
    if (!videos && CFG.videos.some(r => r.test(path))) return false;
    if (!CFG.include.some(r => r.test(path))) return false;
    if (CFG.exclude.some(r => r.test(path))) return false;
    if (CFG.always.some(r => r.test(path))) return true;
    if (!classic2d && CFG.classic2d.some(r => r.test(path))) return false;
    return true;
  };
  const rank = path => {
    if (!path.includes('/')) return 0;                                       // the page and its scripts first
    if (/^(engine3d|vendor|data|patches|offline)\//.test(path)) return 1;
    if (/^assets\/(fonts|ui|main_menu|select_cards|cutouts|stages)\//.test(path) || /^assets\/[^/]+$/.test(path)) return 2;
    if (/^assets\/audio\//.test(path)) return 3;
    return 4;                                                                // models, animation, music last
  };
  const playing = () => {
    const active = document.querySelector('.screen.active');
    return !!(active && CFG.busyScreens.includes(active.id));
  };

  // The id git gives a file: sha1("blob <length>\0" + contents). Lets one list tell us exactly which files changed.
  async function gitSha(buffer) {
    const head = new TextEncoder().encode('blob ' + buffer.byteLength + '\0');
    const all = new Uint8Array(head.length + buffer.byteLength);
    all.set(head, 0); all.set(new Uint8Array(buffer), head.length);
    const digest = await crypto.subtle.digest('SHA-1', all);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }

  // ------------------------------------------------------------------ saved record
  const newMeta = () => ({ enabled: false, complete: false, classic2d: false, videos: !small, updated: 0, checked: 0, commit: '', source: '', total: 0, files: {} });
  async function readMeta() {
    try {
      if (!(await caches.has(CFG.meta))) return null;
      const hit = await (await caches.open(CFG.meta)).match(CFG.metaUrl);
      return hit ? await hit.json() : null;
    } catch (err) { return null; }
  }
  async function writeMeta() {
    const cache = await caches.open(CFG.meta);
    await cache.put(CFG.metaUrl, new Response(JSON.stringify(S.meta), { headers: { 'Content-Type': 'application/json' } }));
  }
  // Ask the service worker to re-read the saved record, and wait (briefly) until it has.
  async function tellWorker() {
    try {
      const reg = await navigator.serviceWorker.getRegistration(ROOT);
      const sw = reg && (reg.active || reg.waiting || reg.installing);
      if (!sw) return;
      await new Promise(done => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => done();
        setTimeout(done, 1500);
        sw.postMessage({ type: 'cw-offline-refresh' }, [channel.port2]);
      });
    } catch (err) { /* not registered */ }
  }
  async function registerWorker() {
    const reg = await navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT });
    await navigator.serviceWorker.ready;
    return reg;
  }

  // ------------------------------------------------------------------ file list
  // v1.47.3 about 190 MB of models are earlier versions (hair before the rebuilt locs, staged repaints) that only load with ?locs=0 or
  // ?models=v2. They stay on the site and out of the offline copy. The choice of model lives in glbEntry (engine3d/mesh3d.js).
  async function dropOldModels(list) {
    try {
      if (localStorage.getItem('cw_locs') === '0' || localStorage.getItem('cw_models') === 'v2') return list;
      const res = await fetch(ROOT + 'assets/models3d/index.json', { cache: 'no-cache' }); if (!res.ok) return list;
      const live = new Set(), old = new Set();
      for (const e of Object.values(await res.json())) {
        if (!e || typeof e !== 'object') continue;
        for (const [was, now] of [[e.glb, e.glbLocs], [e.sports, e.sportsLocs]]) { if (now) { live.add(now); old.add(was); } else live.add(was); }
        if (e.glbV2) old.add(e.glbV2);
        for (const k of ['forms', 'sportsForms']) for (const [f, was] of Object.entries(e[k] || {})) { const now = k === 'forms' && (e.formsLocs || {})[f]; if (now) { live.add(now); old.add(was); } else live.add(was); }
      }
      const skip = new Set([...old].filter(f => f && !live.has(f)).map(f => 'assets/models3d/' + f));
      return { ...list, files: list.files.filter(f => !skip.has(f.path)) };
    } catch (err) { return list; }
  }
  async function fetchList() {
    // On GitHub Pages, ask GitHub for the repository's current file list: one request, always up to date.
    const host = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    if (host) {
      const first = new URL(ROOT).pathname.split('/').filter(Boolean)[0];
      const repo = first || location.hostname;
      try {
        const res = await fetch('https://api.github.com/repos/' + host[1] + '/' + repo + '/git/trees/' + CFG.branch + '?recursive=1',
          { headers: { Accept: 'application/vnd.github+json' } });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.tree) && !data.truncated) {
            return { source: 'github', commit: data.sha, files: data.tree.filter(e => e.type === 'blob').map(e => ({ path: e.path, size: e.size || 0, sha: e.sha })) };
          }
        }
      } catch (err) { /* private repo, rate limit or no network: use the bundled list */ }
    }
    // Otherwise the list shipped with the game (tools/offline/make_file_list.py writes it).
    const res = await fetch(CFG.fallbackList, { cache: 'no-cache', headers: { 'X-CW-Offline': '1' } });
    if (!res.ok) throw new Error('The file list could not be loaded.');
    const data = await res.json();
    return { source: 'bundled', commit: data.commit || '', files: data.files.map(f => ({ path: f[0], size: f[1], sha: f[2] })) };
  }

  // copies saved before this choice existed have the videos, so they keep them
  const withVideos = () => S.meta ? S.meta.videos !== false : !small;
  function plan() {
    const classic = !!(S.meta && S.meta.classic2d), videos = withVideos();
    const have = (S.meta && S.meta.files) || {};
    const want = S.list.files.filter(f => wanted(f.path, classic, videos));
    S.totalBytes = want.reduce((n, f) => n + f.size, 0);
    S.totalFiles = want.length;
    S.need = want.filter(f => !have[f.path] || have[f.path][0] !== f.sha)
      .sort((a, b) => rank(a.path) - rank(b.path) || (a.path < b.path ? -1 : 1));
    const needBytes = S.need.reduce((n, f) => n + f.size, 0);
    S.doneBytes = S.totalBytes - needBytes;
    S.doneFiles = S.totalFiles - S.need.length;
    S.classicBytes = S.list.files.filter(f => wanted(f.path, true) && !wanted(f.path, false)).reduce((n, f) => n + f.size, 0);
    S.videoBytes = S.list.files.filter(f => wanted(f.path, false) && !wanted(f.path, false, false)).reduce((n, f) => n + f.size, 0);
    return { want, needBytes };
  }

  // ------------------------------------------------------------------ downloading
  async function saveOne(cache, file) {
    const url = fileUrl(file.path);
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, { cache: 'no-cache', headers: { 'X-CW-Offline': '1' } });
        if (res.status === 404) return [file.sha, 0, 1];           // in the repository but not published: nothing to save
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const body = await res.arrayBuffer();
        // With GitHub's live list, remember the id of what was actually saved: if the site is a moment behind
        // the repository the two differ, and the next check fetches the file again. The bundled list can be
        // older than the site, so there the listed id is kept and nothing is fetched twice.
        const sha = S.list.source === 'github' ? await gitSha(body) : file.sha;
        const headers = new Headers({ 'Content-Length': String(body.byteLength) });
        for (const name of ['content-type', 'etag', 'last-modified']) {
          const value = res.headers.get(name);
          if (value) headers.set(name, value);
        }
        await cache.put(url, new Response(body, { status: 200, headers }));
        return [sha, body.byteLength];
      } catch (err) {
        lastError = err;
        if (err && err.name === 'QuotaExceededError') throw err;
        await sleep(600 * (attempt + 1));
      }
    }
    throw lastError;
  }

  async function saveFonts(cache) {
    // The menu typeface comes from Google Fonts; keep a copy so menus look the same offline.
    for (const link of document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]')) {
      try {
        const res = await fetch(link.href, { mode: 'cors' });
        if (!res.ok) continue;
        const css = await res.text();
        await cache.put(link.href, new Response(css, { headers: { 'Content-Type': 'text/css' } }));
        for (const m of css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) {
          try {
            const font = await fetch(m[1], { mode: 'cors' });
            if (font.ok) await cache.put(m[1], font);
          } catch (err) { /* one weight missing is not worth failing over */ }
        }
      } catch (err) { /* offline menus fall back to the bundled weights */ }
    }
  }

  // One saver at a time, even with the game open in two windows (a browser tab and the installed app).
  async function run(options = {}) {
    if (S.running || !supported) return;
    if (!navigator.locks) return save(options);
    return navigator.locks.request('cw-offline-save', { ifAvailable: true }, lock => {
      if (lock) return save(options);
      if (!options.quiet) { S.note = 'Saving is already running in another window of the game.'; render(); }
    });
  }

  async function save({ quiet = false } = {}) {
    if (S.running) return;
    S.running = true; S.quiet = quiet; S.userPaused = false; S.note = '';
    try {
      S.phase = S.meta && S.meta.complete ? 'ready' : 'listing'; render();
      S.list = await dropOldModels(await fetchList());
      if (!S.meta) S.meta = newMeta();
      if (S.list.source === 'bundled' && S.meta.source === 'github' && S.meta.complete && quiet) { S.phase = 'ready'; render(); return; }
      const { want, needBytes } = plan();

      // Forget files that left the game.
      const keep = new Set(want.map(f => f.path));
      const gone = Object.keys(S.meta.files).filter(p => !keep.has(p));

      if (!S.need.length && !gone.length) {
        S.meta.checked = Date.now();
        if (S.meta.enabled) { S.meta.complete = true; await writeMeta(); }
        S.phase = S.meta.enabled ? 'ready' : 'none';
        if (S.meta.enabled && !quiet) S.note = 'Up to date. Checked just now.';
        render();
        return;
      }

      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        const free = (est.quota || 0) - (est.usage || 0);
        if (est.quota && free < needBytes * 1.05) {
          S.phase = 'error';
          S.note = 'Not enough free space in this browser: ' + mb(needBytes) + ' needed, ' + mb(Math.max(0, free)) + ' available.';
          render(); return;
        }
      }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

      await registerWorker();
      const cache = await caches.open(CFG.files);
      S.meta.enabled = true; S.meta.complete = false; S.meta.total = S.totalBytes;
      await writeMeta(); await tellWorker();
      for (const path of gone) { await cache.delete(fileUrl(path)); delete S.meta.files[path]; }

      S.phase = 'saving'; render();
      const queue = S.need.slice();
      const failed = [];
      let stop = null, lastWrite = Date.now(), streak = 0;   // streak: failures in a row
      const worker = async () => {
        while (queue.length && !stop) {
          if (S.userPaused) return;
          if (playing()) { S.note = 'Paused while you play. It carries on from the menus.'; render(); await sleep(1500); continue; }
          if (!navigator.onLine) { stop = new Error('offline'); return; }
          S.note = '';
          const file = queue.shift();
          try {
            S.meta.files[file.path] = await saveOne(cache, file);
            S.doneBytes += file.size; S.doneFiles++; streak = 0;
          } catch (err) {
            if (err && err.name === 'QuotaExceededError') { stop = err; return; }
            failed.push(file);
            if (++streak >= 4) { stop = err; return; }       // the connection is gone; one odd file would not do this
          }
          if (Date.now() - lastWrite > 3000) { lastWrite = Date.now(); await writeMeta(); }
          render();
        }
      };
      await Promise.all(Array.from({ length: quiet ? 2 : CFG.workers }, worker));
      await saveFonts(cache);

      const left = queue.length + failed.length;
      S.meta.complete = left === 0;
      S.meta.checked = Date.now();
      if (!left) { S.meta.updated = Date.now(); S.meta.commit = S.list.commit; S.meta.source = S.list.source; }
      await writeMeta(); await tellWorker();

      if (!left) { S.phase = 'ready'; S.note = ''; }
      else if (S.userPaused) { S.phase = 'paused'; S.note = ''; }
      else if (stop && stop.name === 'QuotaExceededError') { S.phase = 'error'; S.note = 'This browser ran out of space. What was saved is kept.'; }
      else { S.phase = 'error'; S.note = 'The connection dropped. What was saved is kept, and it carries on next time you are online.'; }
      render();
    } catch (err) {
      S.phase = S.meta && S.meta.complete ? 'ready' : 'error';
      S.note = S.phase === 'ready' ? '' : 'Could not reach the game\'s files. Check the connection and try again.';
      render();
    } finally {
      S.running = false; render();
    }
  }

  async function remove() {
    S.userPaused = true;
    while (S.running) await sleep(100);
    try { await caches.delete(CFG.meta); } catch (err) { /* already gone */ }
    await tellWorker();                                   // from here the worker stays out of the way
    try { await caches.delete(CFG.files); } catch (err) { /* already gone */ }
    try {
      for (const reg of await navigator.serviceWorker.getRegistrations()) {
        if (reg.scope === ROOT) await reg.unregister();
      }
    } catch (err) { /* nothing registered */ }
    S.meta = null; S.list = null; S.phase = 'none'; S.note = ''; S.doneBytes = 0; S.userPaused = false;
    render();
  }

  // ------------------------------------------------------------------ panel
  const css = `
  .cw-off-launch{position:absolute;right:1.2rem;top:1.2rem;z-index:6;display:inline-flex;align-items:center;gap:.55em;padding:.62em 1em;
    font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.16em;text-transform:uppercase;text-decoration:none;color:#f4ecdf;
    background:linear-gradient(145deg,rgba(15,11,13,.88),rgba(7,7,9,.84));border:1px solid rgba(179,133,79,.58);cursor:pointer;user-select:none}
  .cw-off-launch:hover,.cw-off-launch:focus-visible{border-color:#d2212f;background:linear-gradient(90deg,rgba(138,9,23,.95),rgba(42,18,24,.86));outline:none}
  .cw-off-dot{width:8px;height:8px;border-radius:50%;background:#6c665e}
  .cw-off-dot[data-s="ready"]{background:#58c27d}.cw-off-dot[data-s="saving"]{background:#e0a93b;animation:cwOffPulse 1.2s ease-in-out infinite}
  .cw-off-dot[data-s="error"],.cw-off-dot[data-s="paused"]{background:#e0a93b}
  @keyframes cwOffPulse{50%{opacity:.35}}
  .cw-off-veil{position:fixed;inset:0;z-index:99000;display:none;align-items:center;justify-content:center;background:rgba(3,1,6,.74);padding:16px}
  .cw-off-veil.open{display:flex}
  .cw-off-card{width:min(560px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:26px 28px 24px;color:#f4ecdf;
    font:400 15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:linear-gradient(160deg,rgba(18,13,17,.98),rgba(7,7,10,.98));
    border:1px solid rgba(179,133,79,.58);box-shadow:0 24px 80px rgba(0,0,0,.7);position:relative}
  .cw-off-card h2{margin:0 0 4px;font:700 22px/1.2 Cinzel,Georgia,serif;letter-spacing:.08em;text-transform:uppercase;color:#f4f0e7}
  .cw-off-card h3{margin:22px 0 6px;font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#c8a45d}
  .cw-off-card p{margin:0 0 10px;color:#d9d1c4}
  .cw-off-card .cw-off-sub{color:#a79f93;font-size:13px}
  .cw-off-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border:1px solid rgba(179,133,79,.4);background:transparent;color:#f4ecdf;font-size:18px;line-height:1;cursor:pointer}
  .cw-off-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
  .cw-off-btn{padding:.7em 1.15em;font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#f4ecdf;
    background:rgba(255,255,255,.04);border:1px solid rgba(179,133,79,.58);cursor:pointer}
  .cw-off-btn.primary{background:linear-gradient(90deg,rgba(138,9,23,.95),rgba(84,14,24,.9));border-color:#d2212f}
  .cw-off-btn:hover,.cw-off-btn:focus-visible,.cw-off-x:hover,.cw-off-x:focus-visible{border-color:#f4ecdf;outline:none}
  .cw-off-btn[hidden]{display:none}
  .cw-off-bar{height:8px;margin:12px 0 8px;background:rgba(255,255,255,.08);border:1px solid rgba(179,133,79,.3)}
  .cw-off-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8a0917,#d2212f);transition:width .3s}
  .cw-off-status{font-weight:600;color:#f4ecdf;margin:14px 0 0}
  .cw-off-check{display:flex;gap:.6em;align-items:flex-start;margin:6px 0 0;color:#d9d1c4;font-size:14px;cursor:pointer}
  .cw-off-check input{margin-top:.3em}
  @media (max-width:640px){.cw-off-launch{right:.7rem;top:.7rem;font-size:11px}.cw-off-card{padding:20px 18px}}
  @media (max-height:480px){.cw-off-card{padding:14px 18px 16px;font-size:13px;line-height:1.4}.cw-off-card h2{font-size:18px}.cw-off-card h3{margin-top:12px}.cw-off-card p{margin-bottom:6px}}
  `;

  let ui = null;
  function build() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

    const launch = document.createElement('a');
    launch.className = 'cw-off-launch'; launch.href = '#'; launch.setAttribute('role', 'button');
    launch.innerHTML = '<span class="cw-off-dot" aria-hidden="true"></span><span class="cw-off-launch-text">Play offline</span>';
    launch.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(); });

    const veil = document.createElement('div');
    veil.className = 'cw-off-veil';
    veil.innerHTML = `
      <div class="cw-off-card" role="dialog" aria-modal="true" aria-labelledby="cwOffTitle">
        <button class="cw-off-x" type="button" aria-label="Close">×</button>
        <h2 id="cwOffTitle">Play offline</h2>
        <p class="cw-off-sub">Put Calamity War on this device so it runs without internet.</p>

        <h3>1 · Install</h3>
        <p data-k="installText"></p>
        <div class="cw-off-row"><button class="cw-off-btn primary" type="button" data-k="install">Install</button></div>

        <h3>2 · Save for offline</h3>
        <p data-k="saveText"></p>
        <label class="cw-off-check"><input type="checkbox" data-k="classic"><span data-k="classicText">Also save the classic 2D sprites</span></label>
        <label class="cw-off-check"><input type="checkbox" data-k="videos"><span data-k="videosText">Also save the classic 2D sprites</span></label>
        <div class="cw-off-bar" data-k="bar"><i></i></div>
        <p class="cw-off-status" data-k="status" aria-live="polite"></p>
        <p class="cw-off-sub" data-k="note"></p>
        <div class="cw-off-row">
          <button class="cw-off-btn primary" type="button" data-k="save">Save for offline</button>
          <button class="cw-off-btn" type="button" data-k="pause">Pause</button>
          <button class="cw-off-btn" type="button" data-k="check">Check for updates</button>
          <button class="cw-off-btn" type="button" data-k="remove">Remove offline copy</button>
        </div>
      </div>`;
    document.body.appendChild(veil);

    const k = name => veil.querySelector('[data-k="' + name + '"]');
    ui = { launch, veil, dot: launch.querySelector('.cw-off-dot'), installText: k('installText'), install: k('install'), saveText: k('saveText'),
      classic: k('classic'), classicText: k('classicText'), videos: k('videos'), videosText: k('videosText'), bar: k('bar'), fill: k('bar').firstElementChild, status: k('status'), note: k('note'),
      save: k('save'), pause: k('pause'), check: k('check'), remove: k('remove') };

    veil.addEventListener('click', e => { if (e.target === veil) close(); });
    veil.querySelector('.cw-off-x').addEventListener('click', close);
    ui.install.addEventListener('click', install);
    ui.save.addEventListener('click', () => run());
    ui.check.addEventListener('click', () => run());
    ui.pause.addEventListener('click', () => { S.userPaused = true; S.note = ''; render(); });
    ui.remove.addEventListener('click', () => {
      if (ui.remove.dataset.sure) { delete ui.remove.dataset.sure; remove(); }
      else { ui.remove.dataset.sure = '1'; render(); setTimeout(() => { delete ui.remove.dataset.sure; render(); }, 5000); }
    });
    ui.classic.addEventListener('change', async () => {
      if (!S.meta) S.meta = newMeta();
      S.meta.classic2d = ui.classic.checked;
      if (S.meta.enabled) { await writeMeta(); run(); } else if (S.list) { plan(); render(); }
    });

    ui.videos.addEventListener('change', async () => {
      if (!S.meta) S.meta = newMeta();
      S.meta.videos = ui.videos.checked;
      if (S.meta.enabled) { await writeMeta(); run(); } else if (S.list) { plan(); render(); }
    });

    // While the panel is open the game must not also react to the keys.
    const guard = e => {
      if (!veil.classList.contains('open')) return;
      e.stopImmediatePropagation();
      if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); close(); }
    };
    window.addEventListener('keydown', guard, true);
    window.addEventListener('keyup', guard, true);

    attach();
  }

  // The button lives inside the main menu screen, so it shows only there and sits under the game's own overlays.
  function attach() {
    const menu = document.getElementById('screen');
    if (menu && ui.launch.parentNode !== menu) menu.appendChild(ui.launch);
  }

  let returnFocus = null;
  function open() {
    returnFocus = document.activeElement;
    ui.veil.classList.add('open');
    const app = document.getElementById('app'); if (app) app.inert = true;
    render();
    ui.veil.querySelector('.cw-off-x').focus();
    if (supported && !S.list && !S.running) {
      fetchList().then(dropOldModels).then(list => { S.list = list; plan(); render(); }).catch(() => {});
    }
  }
  function close() {
    ui.veil.classList.remove('open');
    const app = document.getElementById('app'); if (app) app.inert = false;
    if (returnFocus && returnFocus.focus) { try { returnFocus.focus(); } catch (err) { /* gone */ } }
  }

  function render() {
    if (!ui) return;
    attach();
    const phase = S.phase;
    ui.dot.dataset.s = phase === 'listing' ? 'saving' : phase;

    // Install
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
    if (standalone || S.installed) {
      ui.installText.textContent = 'Installed. Open Calamity War from its own icon any time.';
      ui.install.hidden = true;
    } else if (S.installEvent) {
      ui.installText.textContent = 'Adds Calamity War to this device with its own icon and window.';
      ui.install.hidden = false;
    } else {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      ui.installText.textContent = ios
        ? 'On iPhone or iPad: tap Share, then "Add to Home Screen".'
        : 'Open your browser\'s menu and choose "Install" or "Add to Home Screen". Chrome and Edge also show an install icon in the address bar. If the game is already installed, open it from its own icon.';
      ui.install.hidden = true;
    }

    // Save for offline
    ui.classicText.textContent = 'Also save the classic 2D sprites' + (S.classicBytes ? ' (+' + mb(S.classicBytes) + ')' : '') + '. Only needed if you turn the 3D fight engine off.';
    ui.classic.checked = !!(S.meta && S.meta.classic2d);
    ui.classic.disabled = S.running;
    ui.videosText.textContent = 'Include the story videos' + (S.videoBytes ? ' (+' + mb(S.videoBytes) + ')' : '') + '. Without them, the story still plays offline and skips the video scenes.';
    ui.videos.checked = withVideos(); ui.videos.disabled = S.running;

    if (!supported) {
      ui.saveText.textContent = 'This browser cannot keep a game for offline play here. Open the game in Chrome or Edge from its normal web address.';
      for (const el of [ui.save, ui.pause, ui.check, ui.remove, ui.bar]) el.hidden = true;
      ui.classic.parentNode.hidden = true; ui.videos.parentNode.hidden = true; ui.status.textContent = ''; ui.note.textContent = '';
      return;
    }

    const size = S.totalBytes ? ' (about ' + mb(S.totalBytes) + ')' : '';
    ui.saveText.textContent = 'Saves the game in this browser' + size + '. After that it starts and plays with no internet. Online matches still need a connection.';
    const pct = S.totalBytes ? Math.min(100, 100 * S.doneBytes / S.totalBytes) : 0;
    ui.fill.style.width = (phase === 'ready' ? 100 : pct) + '%';
    ui.bar.hidden = phase === 'none';

    const progress = mb(S.doneBytes) + ' of ' + mb(S.totalBytes);
    let status = '';
    if (phase === 'none') status = 'Not saved on this device yet.';
    else if (phase === 'listing') status = 'Checking the game\'s files…';
    else if (phase === 'saving') status = (S.meta && S.meta.updated ? 'Updating the saved copy: ' : 'Saving: ') + progress;
    else if (phase === 'paused') status = 'Paused: ' + progress + ' saved.';
    else if (phase === 'ready') status = 'Ready to play offline.' + (S.totalBytes ? ' ' + mb(S.totalBytes) + ' saved.' : '');
    else if (phase === 'error') status = S.totalBytes && S.doneBytes ? 'Stopped: ' + progress + ' saved.' : 'Not saved yet.';
    ui.status.textContent = status;

    let note = S.note;
    if (!note && phase === 'saving') note = 'Keep the game open. You can close this panel; saving pauses during fights.';
    if (!note && phase === 'ready' && S.meta && S.meta.updated) note = 'Last updated ' + new Date(S.meta.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '. It updates itself when you open the game online.';
    ui.note.textContent = note;

    const saving = phase === 'saving' || phase === 'listing';
    ui.save.hidden = saving || phase === 'ready';
    ui.save.textContent = phase === 'none' ? 'Save for offline' : 'Resume';
    ui.pause.hidden = phase !== 'saving';
    ui.check.hidden = phase !== 'ready';
    ui.check.disabled = S.running;
    ui.remove.hidden = !(S.meta && S.meta.enabled) || saving;
    ui.remove.textContent = ui.remove.dataset.sure ? 'Press again to remove' : 'Remove offline copy';
  }

  async function install() {
    if (!S.installEvent) return;
    const event = S.installEvent; S.installEvent = null;
    try { event.prompt(); await event.userChoice; } catch (err) { /* dismissed */ }
    render();
  }

  // ------------------------------------------------------------------ start-up
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvent = e; render(); });
  window.addEventListener('appinstalled', () => { S.installed = true; S.installEvent = null; render(); });

  async function start() {
    // ?sw=off : remove the saved copy and the service worker for this browser, and stay off for this visit.
    if (params.get('sw') === 'off') {
      if (supported) await remove();
      return;
    }
    build();
    if (!supported) { render(); return; }
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'cw-offline-miss') S.misses.push(e.data.url);
    });
    S.meta = await readMeta();
    if (S.meta && S.meta.enabled) {
      S.doneBytes = Object.values(S.meta.files).reduce((n, f) => n + (f[1] || 0), 0);
      S.totalBytes = S.meta.complete ? S.doneBytes : Math.max(S.meta.total || 0, S.doneBytes);
      S.phase = S.meta.complete ? 'ready' : 'paused';
      render();
      registerWorker().then(tellWorker).catch(() => {});
      // Keep the saved copy current: look for changed files a little after the menu is up, when online.
      const due = !S.meta.complete || Date.now() - (S.meta.checked || 0) > CFG.recheckMinutes * 60000;
      if (due) setTimeout(() => { if (navigator.onLine && !S.running) run({ quiet: true }); }, 9000);
    } else {
      render();
      caches.has(CFG.files).then(left => { if (left) caches.delete(CFG.files); }).catch(() => {});   // nothing should be stored without a record
    }
    window.addEventListener('online', () => { if (S.meta && S.meta.enabled && !S.meta.complete && !S.running && !S.userPaused) run({ quiet: true }); });
  }

  window.CWOffline = { state: S, config: CFG, open: () => open(), save: run, remove, root: ROOT };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
