// v1.30.1 deep sounds for the big throw, built with Web Audio: a launch boom, rushing wind, and a bass-heavy ground slam.
// Every voice takes (ctx, out, t, k): any audio context, where to send it, when, how loud. Nothing is downloaded.
let noiseBuf = null, noiseRate = 0;
function noise(x) {
  if (!noiseBuf || noiseRate !== x.sampleRate) { noiseRate = x.sampleRate; noiseBuf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = x.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
}
const env = (x, out, pts, t) => { const g = x.createGain(); g.gain.setValueAtTime(Math.max(.0001, pts[0][1]), t + pts[0][0]); for (const [dt, v] of pts.slice(1)) g.gain.exponentialRampToValueAtTime(Math.max(.0001, v), t + dt); g.connect(out); return g; };
function sub(x, out, t, f0, f1, dur, k) {   // a falling sine with a little grit, so small speakers still hear it
  const o = x.createOscillator(), w = x.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.6); w.curve = c;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); o.connect(w); w.connect(env(x, out, [[0, .001], [.006, k], [dur * .25, k * .7], [dur, .0001]], t)); o.start(t); o.stop(t + dur + .05);
}
function burst(x, out, t, f0, f1, dur, k, type = 'lowpass', q = .7) {
  const n = noise(x), f = x.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
  n.connect(f); f.connect(env(x, out, [[0, .001], [.004, k], [dur * .3, k * .35], [dur, .0001]], t)); n.start(t, Math.random()); n.stop(t + dur + .05);
}
export const VOICES = {
  boom(x, out, t, k) { sub(x, out, t, 125, 34, .85, .9 * k); burst(x, out, t, 2600, 160, .3, .55 * k); burst(x, out, t + .03, 500, 2600, .5, .28 * k, 'bandpass', .9); },
  shock(x, out, t, k) { sub(x, out, t, 90, 30, 1, .75 * k); burst(x, out, t, 5200, 240, .7, .5 * k); burst(x, out, t, 900, 5200, .35, .25 * k, 'bandpass', 1.2); },
  slam(x, out, t, k) { sub(x, out, t, 92, 24, 1.5, 1.15 * k); sub(x, out, t + .012, 58, 28, 1.1, .7 * k); burst(x, out, t, 3800, 90, .55, .95 * k); burst(x, out, t + .05, 900, 70, 1.3, .4 * k); for (let i = 0; i < 9; i++) burst(x, out, t + .14 + i * .07 + Math.random() * .05, 2600 + Math.random() * 2600, 900, .07, .16 * k * (1 - i / 11), 'bandpass', 3); }
};
export function windVoice(x, out, t, k) {   // returns the way to stop it
  const n = noise(x), f = x.createBiquadFilter(), g = x.createGain(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(1500, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5 * k, t + .16);
  n.connect(f); f.connect(g); g.connect(out); n.start(t);
  return { slow(a, d) { f.frequency.cancelScheduledValues(a); f.frequency.setTargetAtTime(d ? 260 : 1900, a, .09); g.gain.cancelScheduledValues(a); g.gain.setTargetAtTime((d ? .2 : .6) * k, a, .08); }, stop(a) { g.gain.cancelScheduledValues(a); g.gain.setTargetAtTime(.0001, a, .02); n.stop(a + .3); } };
}
let X = null, bus = null;
function live() {
  if (!X) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; X = new A(); bus = X.createDynamicsCompressor(); bus.threshold.value = -12; bus.ratio.value = 8; const m = X.createGain(); m.gain.value = .6; bus.connect(m); m.connect(X.destination); }
  if (X.state === 'suspended') X.resume().catch(() => {}); return X;
}
export class CineSound {
  constructor(audio) { this.a = audio; this.w = null; }
  get on() { return !this.a.mute && this.a.vol > 0; }
  hit(name, k = 1) { if (this.log) this.log(name, k); if (!this.on) return; try { const x = live(); if (x) VOICES[name](x, bus, x.currentTime + .005, k * this.a.vol); } catch (e) {} }
  wind(k) { if (this.log) this.log('wind', k); if (!this.on) return; try { const x = live(); if (x) { this.hush(); this.w = windVoice(x, bus, x.currentTime, k * this.a.vol); } } catch (e) {} }
  slow(d) { if (this.log) this.log('slow', d ? 1 : 0); if (this.w) try { this.w.slow(X.currentTime, d); } catch (e) {} }
  hush() { if (this.log) this.log('hush', 1); if (this.w) { try { this.w.stop(X.currentTime); } catch (e) {} this.w = null; } }
  duck(level, ms) { if (this.log) this.log('duck', level); window.dispatchEvent(new CustomEvent('cw-duck', { detail: { level, ms } })); }   // game.js turns the fight music down, then back up
}
