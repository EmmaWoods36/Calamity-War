// Calamity War — Online Versus (peer-to-peer via PeerJS / WebRTC).
// Host creates a room code, guest joins. Each player picks a team of 1–3 (any combination: 1v1, 2v3, 3v1...).
// The host runs the authoritative simulation; the guest streams inputs and renders the host's snapshots.
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFIX = 'calamitywar-v1-';
const G = () => window.CWGame;

const S = {
  peer: null, conn: null, role: null, code: '', status: '', connected: false,
  me: { team: ['rai'], size: 1, ready: false, name: 'Player' },
  them: { team: [], size: 1, ready: false, name: 'Opponent' },
  stage: 'forest', roundSeconds: 99, rtt: 0, seen: 0, guest: null, inFight: false, lastResult: null, pingTimer: 0
};

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const o = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' },
    // Relays for networks that block direct connections (many phone carriers). PeerJS ships these; our own list used to replace them.
    // v1.43 also over TCP: some networks block UDP altogether
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478?transport=tcp', 'turn:us-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' }] } };
  if (q.get('peerhost')) { o.host = q.get('peerhost'); o.port = +(q.get('peerport') || 9000); o.path = q.get('peerpath') || '/'; o.secure = q.get('peersecure') === '1'; }
  return o;
}

// ---------------------------------------------------------------------------- UI
let root = null;
function build() {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'onlineScreen'; root.className = 'screen online-screen';
  root.innerHTML = `<div class="bg bg-main"></div><div class="shade stronger"></div>
    <button class="back-btn" id="olBack">← Battle Setup</button>
    <section class="online-card">
      <div class="kicker">ONLINE VERSUS · PEER TO PEER</div>
      <h1>Online Battle</h1>
      <div id="olConnect">
        <p class="ol-help">Play against a friend anywhere. One of you creates a room and sends the 5-letter code; the other joins with it. Teams can be any size: 1v1, 2v2, 3v3, or uneven like 1v3.</p>
        <div class="ol-row"><button id="olHost" class="primary">Create Room</button><span style="opacity:.6">or</span><input id="olCode" maxlength="5" placeholder="CODE" autocomplete="off"><button id="olJoin">Join Room</button></div>
      </div>
      <div class="ol-row" id="olCodeRow" style="display:none"><span>Room code:</span><span class="ol-code" id="olCodeShow"></span><button id="olShare" class="primary">Send invite</button><button id="olCopy">Copy link</button><button id="olClose">Close room</button></div>
      <div class="ol-status" id="olStatus"></div>
      <div id="olLobby" style="display:none">
        <div class="ol-cols">
          <div class="ol-side"><h2>YOU <span id="olMeReady"></span></h2>
            <div class="ol-row">Team size: <button data-size="1">1</button><button data-size="2">2</button><button data-size="3">3</button></div>
            <div class="ol-team" id="olMeTeam"></div>
            <div id="olFits"></div>
            <div class="ol-grid" id="olGrid"></div>
          </div>
          <div class="ol-side"><h2>OPPONENT <span id="olThemReady"></span></h2>
            <div class="ol-team" id="olThemTeam"></div>
            <div id="olHostOpts" style="display:none;margin-top:.8rem">
              <div class="ol-row">Stage: <select id="olStage"></select></div>
              <div class="ol-row">Round time: <select id="olTime"><option value="60">60s</option><option value="99" selected>99s</option><option value="120">2:00</option><option value="0">∞</option></select></div>
            </div>
            <div id="olGuestOpts" class="ol-help" style="margin-top:.8rem">The host picks the stage and round time.</div>
            <div id="olResult" class="ol-help" style="margin-top:.8rem;font-size:1rem"></div>
          </div>
        </div>
        <div class="ol-row" style="margin-top:1rem;justify-content:center"><button id="olReady" class="primary">Ready</button><button id="olStart" class="primary" style="display:none">Start Fight</button><button id="olLeave">Leave Room</button></div>
        <p class="ol-help" id="olKeys"></p>
      </div>
    </section>`;
  document.getElementById('app').appendChild(root);
  G().registerScreen('online', root);
  const $ = id => root.querySelector('#' + id);
  $('olBack').onclick = () => { leave(); G().showScreen('pvp'); };
  $('olHost').onclick = () => host();
  $('olClose').onclick = () => { leave(); renderConnect(); setStatus(''); };
  if (!navigator.share) $('olShare').style.display = 'none';
  $('olShare').onclick = () => navigator.share({ title: 'Calamity War', text: 'Fight me in Calamity War!', url: inviteUrl() }).catch(() => {});
  $('olJoin').onclick = () => join($('olCode').value);
  $('olCode').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') join($('olCode').value); });
  $('olCopy').onclick = () => { const url = inviteUrl(); navigator.clipboard?.writeText(url).then(() => setStatus('Invite link copied. Send it, then come back to this page.'), () => setStatus(url)); };
  root.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { S.me.size = +b.dataset.size; S.me.team = S.me.team.slice(0, S.me.size); S.me.ready = false; syncLobby(); });
  $('olReady').onclick = () => { if (S.me.team.length < S.me.size) return setStatus(`Pick ${S.me.size} fighter${S.me.size > 1 ? 's' : ''} first.`); S.me.ready = !S.me.ready; syncLobby(); };
  $('olStart').onclick = startMatch;
  $('olLeave').onclick = () => { leave(); renderConnect(); };
  const st = $('olStage'); G().stageOptions.forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; st.appendChild(o); });
  st.onchange = () => { S.stage = st.value; syncLobby(); };
  $('olTime').onchange = e => { S.roundSeconds = +e.target.value; syncLobby(); };
  // roster grid
  const grid = $('olGrid');
  G().playable().forEach(id => {
    const c = G().characters[id];
    const b = document.createElement('button'); b.style.backgroundImage = `url('${G().selectCardSrc(id)}')`; b.title = c.name;
    b.innerHTML = `<span>${c.name}</span>`;
    b.onclick = () => { if (S.me.team.length >= S.me.size) S.me.team.shift(); S.me.team.push(id); S.me.ready = false; syncLobby(); };
    grid.appendChild(b);
  });
  return root;
}
const inviteUrl = () => `${location.origin}${location.pathname}?room=${S.code}`;
function setStatus(t) { S.status = t; if (root) root.querySelector('#olStatus').textContent = t; }
function teamHTML(team, size, removable) {
  let h = '';
  for (let i = 0; i < Math.max(size, team.length); i++) {
    const id = team[i];
    h += id ? `<div data-i="${i}" style="background-image:url('${G().selectCardSrc(id)}')"><span>${G().characters[id]?.name || id}</span></div>` : `<div style="opacity:.35;display:grid;place-items:center">?</div>`;
  }
  return h;
}
function renderLobby() {
  const $ = id => root.querySelector('#' + id);
  $('olConnect').style.display = S.connected ? 'none' : '';
  $('olLobby').style.display = S.connected ? '' : 'none';
  $('olCodeRow').style.display = S.code && S.role === 'host' ? '' : 'none';
  $('olCodeShow').textContent = S.code; $('olKeys').textContent = 'Change your keys in Settings > Controls. Gamepads work too.';
  $('olConnect').style.display = S.connected || S.role === 'host' ? 'none' : '';
  $('olMeTeam').innerHTML = teamHTML(S.me.team, S.me.size, true);
  $('olMeTeam').querySelectorAll('[data-i]').forEach(d => d.onclick = () => { S.me.team.splice(+d.dataset.i, 1); S.me.ready = false; syncLobby(); });
  $('olThemTeam').innerHTML = teamHTML(S.them.team, S.them.size);
  if (G().outfitRows) G().outfitRows($('olFits'), S.me.team.map(id => ({ id, side: 'online' })), () => syncLobby());   // v1.57 outfits online: your friend sees what you wear
  root.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('active', +b.dataset.size === S.me.size));
  $('olMeReady').innerHTML = S.me.ready ? '<span class="ol-ready">✓ READY</span>' : '';
  $('olThemReady').innerHTML = S.them.ready ? '<span class="ol-ready">✓ READY</span>' : '';
  $('olReady').textContent = S.me.ready ? 'Not Ready' : 'Ready';
  $('olHostOpts').style.display = S.role === 'host' ? '' : 'none';
  $('olGuestOpts').style.display = S.role === 'guest' ? '' : 'none';
  if (S.role === 'guest') $('olGuestOpts').textContent = `Stage: ${(G().stageOptions.find(s => s.id === S.stage) || {}).name || S.stage} · Round: ${S.roundSeconds ? S.roundSeconds + 's' : '∞'} (host picks)`;
  $('olStage').value = S.stage; $('olTime').value = String(S.roundSeconds);
  const canStart = S.role === 'host' && S.me.ready && S.them.ready;
  $('olStart').style.display = S.role === 'host' ? '' : 'none';
  $('olStart').disabled = !canStart;
  $('olResult').textContent = S.lastResult || '';
}
function renderConnect() { S.connected = false; S.code = ''; renderLobby(); }

// ---------------------------------------------------------------------------- networking
function send(m) { if (S.conn && S.conn.open) S.conn.send(m); }
const myFits = () => S.me.team.map(id => (G().outfitOf ? G().outfitOf('online', id) : 0));
const cleanFits = a => (Array.isArray(a) ? a : []).slice(0, 3).map(n => Math.max(0, Math.min(9, Math.floor(+n) || 0)));
function syncLobby() {
  send({ k: 'lobby', team: S.me.team, fits: myFits(), size: S.me.size, ready: S.me.ready, stage: S.stage, time: S.roundSeconds, ver: VER() });
  renderLobby();
}
function makeCode() { let c = ''; for (let i = 0; i < 5; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
// v1.36.0 (Aaron: online "isn't giving"). Rooms used to die quietly: a phone that switched to Messages to send the link lost its place
// at the matchmaking server and never got it back, and a friend who was early, or whose network blocked them, waited forever.
// Now the host takes the same code back, the friend keeps trying, every wait has an end, and a dropped friend rejoins by themselves.
const uid = (() => { try { let v = sessionStorage.getItem('cw.uid'); if (!v) sessionStorage.setItem('cw.uid', v = Math.random().toString(36).slice(2)); return v; } catch (e) { return Math.random().toString(36).slice(2); } })();
let timers = [], hiddenAt = 0, tries = 0, waits = 0;
const later = (fn, ms) => { const p = S.peer, t = setTimeout(() => { if (S.role && S.peer === p) fn(); }, ms); timers.push(t); return t; };
const lib = () => window.Peer || (setStatus('Online library failed to load. Check your connection and refresh.'), null);
function backToServer(p) {   // keep our place (and our room code) at the matchmaking server
  if (S.peer !== p || p.destroyed || !p.disconnected) return;
  if (document.hidden) return;   // visibilitychange picks it up
  try { p.reconnect(); } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const p = S.peer; if (!p || p.destroyed) return;
  // after a real absence the old line can look open and be dead, so take a fresh one
  if (!p.disconnected && !S.connected && Date.now() - hiddenAt > 8000) { try { p.disconnect(); } catch (e) {} }
  backToServer(p);
});
function host(keep) {
  if (!lib()) return;
  const code = typeof keep === 'string' ? keep : makeCode(); leave();
  S.role = 'host'; S.code = code; setStatus('Creating room…');
  const p = S.peer = new window.Peer(PREFIX + code, peerOptions()); let opened = false;
  p.on('open', () => { opened = true; if (!S.connected) setStatus('Room ready. Send the invite and keep this page open.'); renderLobby(); });
  p.on('connection', c => {
    const old = S.conn, mine = c.metadata && c.metadata.uid;
    if (old && old.open && mine !== S.guest && performance.now() - S.seen < 6000) { c.on('open', () => { c.send({ k: 'full' }); setTimeout(() => c.close(), 600); }); return; }
    S.conn = null; if (old) try { old.close(); } catch (e) {}   // the same friend coming back, or a line that went quiet
    S.guest = mine; attach(c);
    // v1.43 the host used to see nothing while a friend was stuck outside
    if (!S.connected) { setStatus('Your friend found the room. Connecting…'); later(() => { if (!S.connected && (S.conn === c || !S.conn)) setStatus(BLOCKED); }, 40000); }
  });
  p.on('disconnected', () => { if (S.peer === p) later(() => backToServer(p), 1500); });
  p.on('error', e => {
    if (S.peer !== p || opened) return;   // once open, 'disconnected' does the retrying
    if (e.type === 'unavailable-id' && typeof keep !== 'string') return host();
    setStatus('Can\'t reach the matchmaking server. Trying again…'); later(() => host(code), 3000);
  });
}
function join(code) {
  if (!lib()) return;
  code = String(code || '').trim().toUpperCase();
  if (code.length !== 5) return setStatus('Enter the 5-letter room code.');
  leave(); tries = waits = 0; S.role = 'guest'; S.code = code; setStatus(`Joining room ${code}…`); guestPeer();
}
function guestPeer() {
  const p = S.peer = new window.Peer(peerOptions()); let opened = false;
  p.on('open', () => { if (!opened) { opened = true; dial(); } });
  p.on('disconnected', () => { if (S.peer === p) later(() => backToServer(p), 1500); });
  p.on('error', e => {
    if (S.peer !== p) return;
    if (e.type === 'peer-unavailable') {
      S.conn = null; if (++waits > 40) return giveUp(`Room ${S.code} isn't open. Ask your friend to make a new one.`);
      setStatus(`Looking for room ${S.code}… your friend needs the game open on their screen.`); later(dial, 3000);
    } else if (!opened) { if (++waits > 10) return giveUp('Can\'t reach the matchmaking server. Check your internet and try again.'); setStatus('Can\'t reach the matchmaking server. Trying again…'); later(guestPeer, 3000); }
  });
}
const BLOCKED = 'You found each other, but one of your networks is blocking the match. Put both devices on the same Wi-Fi if you can, or switch one of them to a different connection (turn off any VPN), then try the same link again.';
function giveUp(text) { leave(); renderConnect(); setStatus(text); }
function dial() {
  const p = S.peer; if (S.role !== 'guest' || S.connected || !p || p.destroyed) return;
  if (p.disconnected) { backToServer(p); later(dial, 2500); return; }
  const c = p.connect(PREFIX + S.code, { reliable: true, serialization: 'json', metadata: { uid } }); if (!c) { later(dial, 2500); return; }
  attach(c);
  later(() => {
    if (S.conn !== c || c.open) return; S.conn = null; try { c.close(); } catch (e) {}
    if (++tries >= 3) return giveUp(BLOCKED);
    setStatus('Found the room. Still connecting…'); dial();
  }, 15000);
}
function attach(c) {
  S.conn = c;
  c.on('open', () => {
    if (S.conn !== c) return;
    S.connected = true; S.me.ready = false; S.them = { team: [], size: 1, ready: false }; tries = waits = 0; S.seen = performance.now();
    setStatus(S.role === 'host' ? 'Opponent connected! Pick your team and press Ready.' : 'Connected! Pick your team and press Ready.');
    syncLobby();
    clearInterval(S.pingTimer); let last = performance.now();
    S.pingTimer = setInterval(() => {
      const now = performance.now(), slept = now - last > 4000; last = now; if (slept) S.seen = now;   // our own page was asleep: give them a moment
      send({ k: 'ping', t: now }); if (now - S.seen > 10000) lost(c);
    }, 1000);
  });
  c.on('data', m => { if (S.conn === c) { S.seen = performance.now(); onData(m); } });
  c.on('close', () => lost(c));
  c.on('error', e => console.warn('[online]', e));
}
function lost(c) {
  if (S.conn !== c || !S.role) return; const was = S.connected, wasFighting = S.inFight;
  S.conn = null; S.connected = false; clearInterval(S.pingTimer); try { c.close(); } catch (e) {}
  if (!was) return;   // never opened: dial() is already timing it
  if (wasFighting) { const ctx = window.CW3D?.ctx; ctx && ctx.hud.say('OPPONENT DISCONNECTED', true, 240); setTimeout(() => { if (S.inFight) endFight(); }, 2500); }
  setStatus(S.role === 'host' ? 'Your friend dropped out. The room is still open, and the same link still works.' : 'Lost the connection. Rejoining…');
  if (S.role === 'guest') later(dial, 1500);
  renderLobby();
}
let net = null;
function onData(m) {
  if (!m || !m.k) return;
  if (m.k === 'ping') { send({ k: 'pong', t: m.t }); return; }
  if (m.k === 'pong') { S.rtt = Math.round(performance.now() - m.t); return; }
  if (m.k === 'lobby') {
    S.them.team = (m.team || []).filter(id => G().characters[id]).slice(0, 3); S.them.fits = cleanFits(m.fits); S.them.size = m.size || 1; S.them.ready = !!m.ready;
    if ((m.ver || '') !== VER()) { S.them.ready = false; setStatus('You two have different versions of the game. Both of you refresh the page, then join again.'); }
    if (S.role === 'guest') { S.stage = m.stage || S.stage; S.roundSeconds = m.time ?? S.roundSeconds; }
    renderLobby(); return;
  }
  if (m.k === 'start' && S.role === 'guest') { loadThenLaunch(m.teams, m.stage, m.time, (Array.isArray(m.fits) ? m.fits : []).slice(0, 2).map(cleanFits)); return; }
  if (m.k === 'loaded') { if (gate) { gate.them = true; gate.check(); } else early = S.conn; return; }
  if (m.k === 'end') { return; }
  if (m.k === 'full') { giveUp('Someone else is already in that room. Ask your friend to make a new one.'); return; }
  if (net && net.onMessage) net.onMessage(m);
}
// v1.46.1 (Amber: "it started with the mock ups instead of actual characters"): both players load every fighter first, then start together
const VER = () => (window.CW_PAGE || '');
let gate = null;
function loadThenLaunch(teams, stage, time, fits) {
  if (gate) gate.cancel(); S.inFight = false; const peer = S.conn;
  const el = document.createElement('div'); el.className = 'ol-loading'; el.style.cssText = 'position:fixed;inset:0;z-index:9000;display:grid;place-content:center;gap:14px;text-align:center;background:#07040d;color:#f3ead8;font:600 22px Cinzel,Georgia,serif;letter-spacing:.06em';
  const nm = t => t.map(id => (G().characters[id] || {}).name || id).join(' · ');
  const h = document.createElement('div'), p = document.createElement('div'); h.textContent = nm(teams[0]) + '  VS  ' + nm(teams[1]); p.style.cssText = 'font-size:14px;color:#b9a9d8'; p.textContent = 'Loading fighters…'; el.append(h, p); document.body.appendChild(el);
  const g = gate = { me: false, them: !!(early && early === peer), cancel() { clearTimeout(g.t); clearInterval(g.i); el.remove(); if (gate === g) gate = null; }, check() { if (gate !== g) return; if (g.me && !g.them) p.textContent = 'You’re ready. Waiting for your friend’s phone or computer…'; if (g.me && g.them) { g.cancel(); launch(teams, stage, time, fits); } } }; early = null;
  g.i = setInterval(() => { if (S.conn !== peer || !S.connected) { g.cancel(); open(); } }, 500);
  g.t = setTimeout(() => { g.them = true; g.me = true; g.check(); }, 90000);   // never stuck here
  const go = () => window.CW3D.prepareFight({ teams, outfits: fits, stageId: stage }, (n, t) => { if (gate === g) p.textContent = `Loading fighters… ${n} / ${t}`; });
  go().catch(() => go()).catch(e => console.warn('[online] load', e)).then(() => { if (gate !== g) return; g.me = true; send({ k: 'loaded' }); g.check(); });
}
let early = null;
function startMatch() {
  if (!(S.role === 'host' && S.me.ready && S.them.ready)) return;
  const teams = [S.me.team.slice(), S.them.team.slice()];
  const fits = [myFits(), S.them.fits || []];
  send({ k: 'start', teams, fits, stage: S.stage, time: S.roundSeconds });
  loadThenLaunch(teams, S.stage, S.roundSeconds, fits);
}
function launch(teams, stage, time, fits) {
  const g = G(); S.inFight = true; S.lastResult = null;
  const localSide = S.role === 'host' ? 0 : 1;
  net = { role: S.role, localSide, remoteSide: 1 - localSide, send, busy: () => { const d = S.conn && S.conn.dataChannel; return !!d && d.bufferedAmount > 24000; }, status: () => `ONLINE · ${S.role.toUpperCase()} · ping ${S.rtt}ms`, onStop: () => {} };
  const names = {}, specialNames = {};
  [...teams[0], ...teams[1]].forEach(id => { const c = g.characters[id]; if (c) { names[id] = c.name; specialNames[id] = c.special; } });
  g.start3D({
    teams, outfits: fits || null, ai: [false, false], net,
    stage: { id: stage, url: g.assets[stage] || g.assets.forest },
    roundSeconds: time || 0, bestOf3: true,
    stats: id => g.characters[id] || {}, names, specialNames,
    labels: localSide === 0 ? ['YOU', 'OPPONENT'] : ['OPPONENT', 'YOU'],
    helpText: () => `ONLINE · You are ${localSide === 0 ? 'on the LEFT (Player 1)' : 'on the RIGHT (Player 2)'} · ${window.CWFightKeys.helpText()}`,
    onResult: w => { window.CWBeta && window.CWBeta.endMatch('finished'); S.lastResult = w === localSide ? 'Last match: YOU WON! 🏆' : 'Last match: you lost — run it back.'; setTimeout(endFight, 2400); },
    onExit: () => endFight()
  });
  window.CWBeta && window.CWBeta.startMatch('online', teams[localSide]);   // only your own picks, never the room code
}
function endFight() {
  S.inFight = false; net = null;
  if (window.CW3D?.running) window.CW3D.stop();
  S.me.ready = false; S.them.ready = false;
  open();
  if (S.connected) syncLobby();
}
function leave() {
  clearInterval(S.pingTimer); timers.forEach(clearTimeout); timers = [];
  const c = S.conn, p = S.peer; S.peer = null; S.conn = null; S.connected = false; S.role = null; S.guest = null;   // first, so the closing events below are ignored
  try { c && c.close(); } catch (e) {}
  try { p && p.destroy(); } catch (e) {}
}
function open() { build(); G().showScreen('online'); renderLobby(); }

// ---------------------------------------------------------------------------- boot
function init() {
  if (!G()) return setTimeout(init, 50);
  build();
  const row = document.getElementById('battleModeButtons');
  if (row && !row.querySelector('[data-battle-mode="online"]')) {
    const b = document.createElement('button'); b.dataset.battleMode = 'online'; b.textContent = '🌐 Online';
    b.addEventListener('click', e => { e.stopPropagation(); open(); setStatus(''); });
    row.appendChild(b);
  }
  // Invite link support: ?room=CODE opens the lobby and joins
  const room = new URLSearchParams(location.search).get('room');
  if (room) { setTimeout(() => { open(); join(room); }, 600); }
  else if (new URLSearchParams(location.search).has('online')) setTimeout(() => { open(); host(); }, 600);   // v1.41.1 ?online: a link that goes straight to a new room
  window.CWOnline = { open, host, join, state: S };
}
init();
