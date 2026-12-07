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
  stage: 'forest', roundSeconds: 99, rtt: 0, inFight: false, lastResult: null, pingTimer: 0
};

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const o = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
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
      <div class="ol-row" id="olCodeRow" style="display:none"><span>Room code:</span><span class="ol-code" id="olCodeShow"></span><button id="olCopy">Copy invite link</button></div>
      <div class="ol-status" id="olStatus"></div>
      <div id="olLobby" style="display:none">
        <div class="ol-cols">
          <div class="ol-side"><h2>YOU <span id="olMeReady"></span></h2>
            <div class="ol-row">Team size: <button data-size="1">1</button><button data-size="2">2</button><button data-size="3">3</button></div>
            <div class="ol-team" id="olMeTeam"></div>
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
        <p class="ol-help">Controls: A/D move · W jump · S guard · J light · K heavy · L KANI · Q/E team switch · U throw · I ultimate · O charge · Z/X sidestep. Gamepads work too.</p>
      </div>
    </section>`;
  document.getElementById('app').appendChild(root);
  G().registerScreen('online', root);
  const $ = id => root.querySelector('#' + id);
  $('olBack').onclick = () => { leave(); G().showScreen('pvp'); };
  $('olHost').onclick = host;
  $('olJoin').onclick = () => join($('olCode').value);
  $('olCode').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') join($('olCode').value); });
  $('olCopy').onclick = () => { const url = `${location.origin}${location.pathname}?room=${S.code}`; navigator.clipboard?.writeText(url).then(() => setStatus('Invite link copied — send it to your opponent.'), () => setStatus(url)); };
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
  $('olCodeShow').textContent = S.code;
  $('olMeTeam').innerHTML = teamHTML(S.me.team, S.me.size, true);
  $('olMeTeam').querySelectorAll('[data-i]').forEach(d => d.onclick = () => { S.me.team.splice(+d.dataset.i, 1); S.me.ready = false; syncLobby(); });
  $('olThemTeam').innerHTML = teamHTML(S.them.team, S.them.size);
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
function syncLobby() {
  send({ k: 'lobby', team: S.me.team, size: S.me.size, ready: S.me.ready, stage: S.stage, time: S.roundSeconds });
  renderLobby();
}
function makeCode() { let c = ''; for (let i = 0; i < 5; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
function host() {
  if (!window.Peer) return setStatus('Online library failed to load. Check your connection and refresh.');
  leave();
  S.role = 'host'; S.code = makeCode();
  setStatus('Creating room…');
  S.peer = new window.Peer(PREFIX + S.code, peerOptions());
  S.peer.on('open', () => { setStatus('Room ready. Waiting for your opponent to join…'); renderLobby(); root.querySelector('#olCodeRow').style.display = ''; });
  S.peer.on('connection', c => { if (S.conn && S.conn.open) { c.close(); return; } attach(c); });
  S.peer.on('error', e => { if (e.type === 'unavailable-id') { S.peer.destroy(); host(); return; } setStatus('Connection error: ' + (e.type || e.message)); });
}
function join(code) {
  if (!window.Peer) return setStatus('Online library failed to load. Check your connection and refresh.');
  code = String(code || '').trim().toUpperCase();
  if (code.length !== 5) return setStatus('Enter the 5-letter room code.');
  leave();
  S.role = 'guest'; S.code = code;
  setStatus(`Joining room ${code}…`);
  S.peer = new window.Peer(peerOptions());
  S.peer.on('open', () => { attach(S.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' })); });
  S.peer.on('error', e => setStatus(e.type === 'peer-unavailable' ? `Room ${code} not found. Check the code (the host must keep the room open).` : 'Connection error: ' + (e.type || e.message)));
}
function attach(c) {
  S.conn = c;
  c.on('open', () => {
    S.connected = true; S.me.ready = false; S.them = { team: [], size: 1, ready: false };
    setStatus(S.role === 'host' ? 'Opponent connected! Pick your team and press Ready.' : 'Connected! Pick your team and press Ready.');
    syncLobby();
    clearInterval(S.pingTimer); S.pingTimer = setInterval(() => send({ k: 'ping', t: performance.now() }), 1000);
  });
  c.on('data', onData);
  c.on('close', () => {
    const wasFighting = S.inFight;
    S.connected = false; S.conn = null; clearInterval(S.pingTimer);
    if (wasFighting) { const ctx = window.CW3D?.ctx; ctx && ctx.hud.say('OPPONENT DISCONNECTED', true, 240); setTimeout(() => { endFight(); }, 2500); }
    setStatus('Opponent disconnected.'); if (S.role === 'host') setStatus('Opponent left. The room is still open — they can rejoin with the same code.');
    renderLobby();
  });
  c.on('error', e => setStatus('Connection error: ' + (e.message || e)));
}
let net = null;
function onData(m) {
  if (!m || !m.k) return;
  if (m.k === 'ping') { send({ k: 'pong', t: m.t }); return; }
  if (m.k === 'pong') { S.rtt = Math.round(performance.now() - m.t); return; }
  if (m.k === 'lobby') {
    S.them.team = (m.team || []).filter(id => G().characters[id]).slice(0, 3); S.them.size = m.size || 1; S.them.ready = !!m.ready;
    if (S.role === 'guest') { S.stage = m.stage || S.stage; S.roundSeconds = m.time ?? S.roundSeconds; }
    renderLobby(); return;
  }
  if (m.k === 'start' && S.role === 'guest') { launch(m.teams, m.stage, m.time); return; }
  if (m.k === 'end') { return; }
  if (net && net.onMessage) net.onMessage(m);
}
function startMatch() {
  if (!(S.role === 'host' && S.me.ready && S.them.ready)) return;
  const teams = [S.me.team.slice(), S.them.team.slice()];
  send({ k: 'start', teams, stage: S.stage, time: S.roundSeconds });
  launch(teams, S.stage, S.roundSeconds);
}
function launch(teams, stage, time) {
  const g = G(); S.inFight = true; S.lastResult = null;
  const localSide = S.role === 'host' ? 0 : 1;
  net = { role: S.role, localSide, remoteSide: 1 - localSide, send, status: () => `ONLINE · ${S.role.toUpperCase()} · ping ${S.rtt}ms`, onStop: () => {} };
  const names = {}, specialNames = {};
  [...teams[0], ...teams[1]].forEach(id => { const c = g.characters[id]; if (c) { names[id] = c.name; specialNames[id] = c.special; } });
  g.start3D({
    teams, ai: [false, false], net,
    stage: { id: stage, url: g.assets[stage] || g.assets.forest },
    roundSeconds: time || 0, bestOf3: true,
    stats: id => g.characters[id] || {}, names, specialNames,
    labels: localSide === 0 ? ['YOU', 'OPPONENT'] : ['OPPONENT', 'YOU'],
    helpText: `ONLINE · You are ${localSide === 0 ? 'on the LEFT (Player 1)' : 'on the RIGHT (Player 2)'} · A/D W S · J K L · Q/E team · U I O · Z/X sidestep`,
    onResult: w => { S.lastResult = w === localSide ? 'Last match: YOU WON! 🏆' : 'Last match: you lost — run it back.'; setTimeout(endFight, 2400); },
    onExit: () => endFight()
  });
}
function endFight() {
  S.inFight = false; net = null;
  if (window.CW3D?.running) window.CW3D.stop();
  S.me.ready = false; S.them.ready = false;
  open();
  syncLobby();
}
function leave() {
  clearInterval(S.pingTimer);
  try { S.conn && S.conn.close(); } catch (e) {}
  try { S.peer && S.peer.destroy(); } catch (e) {}
  S.peer = null; S.conn = null; S.connected = false; S.role = null;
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
  window.CWOnline = { open, host, join, state: S };
}
init();
