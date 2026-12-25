/* v1.39 The 3D engine either loads, retries, or says so. It used to fall back to the old 2D fighter without a word when a
   file failed to download (typical right after an update, when a phone holds a mix of old and new files).
     CWEngine.trouble()       a later 3D part (dance) failed to download: same panel
     CWEngine.need(go, back)  run go() once the engine is ready; shows LOADING, then RETRY / BACK if it can't load
   Failure = a module script reports an error, or the page finished loading and the engine never announced itself. */
(() => {
  'use strict';
  const FLAG = 'cw.engineRetry';
  let failed = false, box = null, waiting = null, fixing = false;
  const ready = () => !!window.CW3D;
  const get = () => { try { return +sessionStorage.getItem(FLAG) || 0; } catch (e) { return 9; } };
  const set = n => { try { n ? sessionStorage.setItem(FLAG, n) : sessionStorage.removeItem(FLAG); } catch (e) {} };

  // Check every engine file against the site again (the import map lists them all), then reload
  async function refresh() {
    const map = document.querySelector('script[type="importmap"]'), urls = Object.values(JSON.parse(map.textContent).imports).filter(u => !u.endsWith('/')).map(u => new URL(u, document.baseURI).href);
    const one = async url => {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
      try { const r = await fetch(url, { cache: 'reload', signal: ctl.signal }); if (!r.ok) throw new Error(r.status + ' ' + url); await r.blob(); } finally { clearTimeout(timer); }
    };
    while (urls.length) await Promise.all(urls.splice(0, 8).map(one));
  }
  function reload() { const u = new URL(location.href); u.searchParams.set('fresh', Date.now().toString(36)); location.replace(u.href); }
  async function retry() {
    if (fixing) return; fixing = true; paint();
    try { await refresh(); set(get() + 1); reload(); }
    catch (e) { console.error('[engine]', e); fixing = false; failed = true; paint(); }
  }
  function close() { waiting = null; if (box) { box.remove(); box = null; } }
  function paint() {
    if (!waiting) return;
    if (!box) { box = document.createElement('div'); box.className = 'cw-engine-gate'; box.setAttribute('role', 'alertdialog'); document.body.appendChild(box); }
    const busy = fixing || !failed;
    box.innerHTML = `<div><b>${busy ? 'LOADING THE 3D ENGINE' : 'THE 3D PART DIDN’T LOAD'}</b>` +
      `<p>${busy ? 'Hang on. This can take a moment on a slow connection.' : 'Part of the game didn’t download. Check your connection, then try again. The game will restart at the main menu.'}</p>` +
      `<span>${busy ? '' : '<button type="button" data-g="retry" class="go">TRY AGAIN</button>'}<button type="button" data-g="back">BACK</button></span></div>`;
    box.querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.g === 'retry') retry(); else { const w = waiting; close(); if (w && w.back) w.back(); } }; });
    const first = box.querySelector('button'); if (first) first.focus();
  }
  function fail() {
    if (ready() || failed) return; failed = true; window.CWBeta && window.CWBeta.loadFailed();
    // First time, before the player has gone anywhere: fix it quietly. After that, never reload under them.
    const at = document.querySelector('.screen.active');
    if (get() === 0 && !waiting && (!at || at.id === 'screen')) { retry(); return; }
    paint();
  }
  addEventListener('error', e => { const s = e.target; if (s && s.tagName === 'SCRIPT' && s.type === 'module' && /engine3d\/fight3d/.test(s.src)) fail(); }, true);
  addEventListener('load', () => setTimeout(() => { if (!ready()) fail(); }, 1500));
  addEventListener('cw3d-ready', () => { failed = false; set(0); const w = waiting; close(); if (w) w.go(); });
  window.CWEngine = { ready, trouble() { failed = true; waiting = { go() {} }; paint(); }, need(go, back) { if (ready()) return go(); waiting = { go, back }; paint(); } };
})();
