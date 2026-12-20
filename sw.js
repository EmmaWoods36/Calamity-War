/* Calamity War: offline service worker.
 *
 * What it does
 *   Nothing at all until the player has asked for an offline copy from the game's
 *   "Play offline" panel (offline/offline.js). Until then every request goes
 *   straight to the browser as if this file did not exist.
 *
 *   Once an offline copy exists:
 *     - Online: every file still comes from the network first, exactly as before,
 *       so the newest build is always what runs. If the file changed since it was
 *       saved, the saved copy is refreshed on the way through.
 *     - Offline, or when the network fails or stalls: the saved copy is served.
 *     - Video and audio seek (HTTP Range) works from the saved copy.
 *
 * Turning it off
 *   Open the game with ?sw=off on the address, or press "Remove offline copy" in
 *   the panel. Deleting this file from the site also removes it from browsers the
 *   next time they check for an update.
 */
'use strict';

const FILES = 'cw-offline-files-v1';   // the saved game files
const META = 'cw-offline-meta-v1';     // one JSON record written by offline/offline.js
const SCOPE = self.registration.scope; // the folder this file lives in, with a trailing slash
const META_URL = SCOPE + '__offline__/index.json';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const CODE = /\.(html?|m?js|css|json|webmanifest)$/i;
const CODE_WAIT = 4000;    // ms to wait for the network before using a saved page/script
const ASSET_WAIT = 12000;  // ms to wait for the network before using a saved model/image/sound
const TIMED_OUT = Symbol('timed out');

let enabled = null;        // null: not read yet. true: an offline copy exists. false: stay out of the way.
let lastFail = 0;
let lastOk = 0;

async function readEnabled() {
  try {
    if (!(await caches.has(META))) { enabled = false; return enabled; }
    const rec = await (await caches.open(META)).match(META_URL);
    enabled = !!(rec && (await rec.json()).enabled);
  } catch (err) {
    enabled = false;
  }
  return enabled;
}

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    await readEnabled();
  })());
});

self.addEventListener('message', event => {
  const msg = event.data || {};
  if (msg.type === 'cw-offline-refresh') {
    event.waitUntil(readEnabled().then(on => {
      if (event.ports && event.ports[0]) event.ports[0].postMessage({ enabled: on });
    }));
  }
});

// The saved copy is keyed by plain file address: no ?query, no #hash, and a folder means its index.html.
// One spelling per address (the same rule as fileUrl in offline/offline.js), whatever characters the name has.
function keyFor(url) {
  let path = url.pathname;
  if (path.endsWith('/')) path += 'index.html';
  try { path = decodeURIComponent(path); } catch (err) { /* keep it as sent */ }
  return url.origin + path.split('/').map(encodeURIComponent).join('/');
}

function looksOffline() {
  if (self.navigator && self.navigator.onLine === false) return true;
  return lastFail > lastOk && Date.now() - lastFail < 30000;   // a request just failed or stalled: do not make every file wait
}

async function lookup(key) {
  try {
    if (!(await caches.has(FILES))) return undefined;
    return await (await caches.open(FILES)).match(key, { ignoreVary: true });
  } catch (err) {
    return undefined;
  }
}

function sameVersion(saved, fresh) {
  if (!saved) return false;
  const a = fresh.headers.get('etag'), b = saved.headers.get('etag');
  if (a && b) return a.replace(/^W\//, '') === b.replace(/^W\//, '');
  const la = fresh.headers.get('last-modified'), lb = saved.headers.get('last-modified');
  return !!la && la === lb;
}

async function store(key, response) {
  if (!enabled) return;   // the offline copy was removed while this file was on its way
  try { await (await caches.open(FILES)).put(key, response); } catch (err) { /* out of space: keep the old copy */ }
}

// Answer a Range request (video/audio seeking) from a saved whole file.
async function serve(saved, range) {
  if (!range) return saved;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (!m[1] && !m[2])) return saved;
  const blob = await saved.blob();
  const size = blob.size;
  let start, end;
  if (m[1]) { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  else { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, statusText: 'Range Not Satisfiable', headers: { 'Content-Range': 'bytes */' + size } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': saved.headers.get('content-type') || 'application/octet-stream',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

async function tellPage(event, key) {
  try {
    const client = event.clientId ? await self.clients.get(event.clientId) : null;
    if (client) client.postMessage({ type: 'cw-offline-miss', url: key });
  } catch (err) { /* nobody to tell */ }
}

async function handle(event, request, key, isFont) {
  if (enabled === null) await readEnabled();
  if (!enabled) return fetch(request);

  const range = request.headers.get('range');
  const savedP = lookup(key);

  if (looksOffline()) {
    const saved = await savedP;
    if (saved) return serve(saved, range);
  }

  const network = fetch(request).then(async response => {
    lastOk = Date.now();
    // Keep the saved copy in step with the site. Whole, successful, same-site responses only.
    if (response.status === 200 && response.type === 'basic' && !response.redirected && !range && !isFont) {
      const saved = await savedP;
      if (!sameVersion(saved, response)) {
        const saving = store(key, response.clone());   // written in the background; the page is not kept waiting
        try { event.waitUntil(saving); } catch (err) { /* the page already has its answer; the write still runs */ }
      }
    }
    return response;
  });
  network.catch(() => {});

  const hasCopy = !!(await savedP);
  try {
    let response;
    if (hasCopy) {
      const wait = (request.mode === 'navigate' || CODE.test(key)) ? CODE_WAIT : ASSET_WAIT;
      response = await Promise.race([network, new Promise(done => setTimeout(() => done(TIMED_OUT), wait))]);
    } else {
      response = await network;
    }
    if (response === TIMED_OUT) { lastFail = Date.now(); return serve(await lookup(key), range); }
    if (response.status >= 500 && hasCopy) return serve(await lookup(key), range);
    return response;
  } catch (err) {
    lastFail = Date.now();
    const saved = await lookup(key);
    if (saved) return serve(saved, range);
    tellPage(event, key);
    throw err;
  }
}

self.addEventListener('fetch', event => {
  if (enabled === false) return;                       // no offline copy: do not touch anything
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.get('x-cw-offline')) return;     // the downloader's own requests
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  let url;
  try { url = new URL(request.url); } catch (err) { return; }
  const inScope = request.url.startsWith(SCOPE);
  const isFont = FONT_HOSTS.includes(url.hostname);
  if (!inScope && !isFont) return;
  if (inScope && url.pathname.includes('/__offline__/')) return;
  const key = isFont ? request.url : keyFor(url);
  event.respondWith(handle(event, request, key, isFont));
});
