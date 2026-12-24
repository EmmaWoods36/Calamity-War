// v1.31.0 fight sound player. Sounds are decoded once before the match and played through Web Audio: several takes per hit so
// repeats never sound the same, real pitch changes (the old <audio> player only stretched time, which is what made big moments
// sound cheap), and a limiter so a pile of hits stays loud without crackling. Falls back to <audio> where Web Audio is missing.
const F = {
  light: ['hit_light', 4, .8], heavy: ['hit_heavy', 4, .9], crush: ['hit_crush', 3, 1], blade: ['hit_blade', 3, .85],
  block: ['guard_block', 3, .8], steel: ['guard_steel', 3, .75], swing: ['swing', 3, .8], swingHeavy: ['swing_heavy', 3, .9], swingBlade: ['swing_blade', 3, .8],
  jump: ['jump', 1, .8], land: ['land', 3, .8], dash: ['dash', 1, .9], whoosh: ['stage_select_whoosh', 1, .9],
  charge: ['special_charge', 1, .7], release: ['special_release', 3, .8], boom: ['blast_big', 2, 1], beam: ['beam', 1, .85], transform: ['transform', 1, .95],
  heart: ['tf_heart', 1, 1], rumble: ['tf_rumble', 1, .8], tfBlast: ['tf_blast', 1, 1],   // v1.44 transformations
  pew: ['laser', 3, .8], pewBig: ['laser_heavy', 2, 1],   // v1.41 Awar's laser pistol (tools/audio/build_laser.py)
  ko: ['ko_impact', 1, 1], round: ['round_start', 1, .9], fight: ['fight_start', 1, 1], victory: ['victory_stinger', 1, .9],
  breakWood: ['break_wood', 1, .85], breakStone: ['break_stone', 1, .85], breakLeaves: ['break_leaves', 1, .7]
};
const MASTER = 1, MAX = 22;
let X = null, bus = null, live = 0;
const buf = new Map(), want = new Map(), lastTake = {};
function context() {
  if (X) return X; const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhone: keep playing with the ring switch off, like the music does
  X = new A({ latencyHint: 'interactive' }); const c = X.createDynamicsCompressor(); c.threshold.value = -9; c.knee.value = 6; c.ratio.value = 9; c.attack.value = .002; c.release.value = .14;
  bus = X.createGain(); bus.gain.value = MASTER; bus.connect(c); c.connect(X.destination); return X;
}
const resume = () => { if (X && X.state !== 'running') X.resume().catch(() => {}); };
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, resume, { passive: true, capture: true });
const file = (n, i) => F[n][0] + (i ? '_' + (i + 1) : '');
function load(url) {
  if (want.has(url)) return want.get(url);
  const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => context().decodeAudioData(b, ok, no))).then(b => { buf.set(url, b); return b; }).catch(() => { want.delete(url); });
  want.set(url, p); return p;
}
// older calls ask for "the same sound, much lower": give them the sound that was made for it
function pick(name, rate) {
  if ((name === 'heavy' || name === 'release') && rate <= .62) return ['boom', .8 + rate * .35];
  if (name === 'heavy' && rate <= .85) return ['crush', .85 + rate * .15];
  if (name === 'block' && rate >= 1.25) return ['steel', rate / 1.4];
  if (name === 'charge' && rate <= .66) return ['transform', 1];
  return [name, rate];
}
export class FightAudio {
  constructor(base) { this.base = base || ''; this.vol = .8; this.mute = false; this.last = {}; this.log = null; }
  url(n, i) { return `${this.base}assets/audio/sfx/${file(n, i)}.wav`; }
  preload() { if (!context()) return Promise.resolve(); resume(); const all = []; for (const n in F) for (let i = 0; i < F[n][1]; i++) all.push(load(this.url(n, i))); return Promise.all(all); }
  play(name0, vol = 1, rate0 = 1) {
    if (!F[name0]) return; const [name, rate] = pick(name0, rate0), now = performance.now();
    if (this.last[name] && now - this.last[name] < 35) return; this.last[name] = now;
    const n = F[name][1]; let i = n > 1 ? Math.floor(Math.random() * (n - 1)) : 0; if (n > 1 && i >= (lastTake[name] ?? n)) i++; lastTake[name] = i;
    const r = Math.max(.5, Math.min(2, rate * (.97 + Math.random() * .06))), g = this.vol * vol * F[name][2];
    if (this.log) this.log(file(name, i), g * MASTER, r);
    if (this.mute || !(g > 0)) return;
    const url = this.url(name, i), x = context();
    if (!x) { const a = new window.Audio(url); a.volume = Math.min(1, g); a.play().catch(() => {}); return; }
    const b = buf.get(url); if (!b) { load(url); return; }   // a sound that arrives late is worse than none
    if (live >= MAX) return; resume(); if (x.state !== 'running') return;
    const s = x.createBufferSource(), a = x.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a); a.connect(bus); live++; s.onended = () => { live--; a.disconnect(); }; s.start();
  }
}
