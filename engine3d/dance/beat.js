// Calamity Dance Studio - beat analysis and chart building for the Rhythm Game (v1.28, Aaron's design).
// Every song is Aaron's own music, so there are no hand-made charts: the game listens to the song once when it loads
// (onset envelope -> tempo -> beat grid), then writes a chart for each difficulty from what it heard. A song entry in
// assets/dance/songs.json can pin "bpm" and "offset" (seconds to the first beat) if the ear gets one wrong.
//
//   analyze(samples: Float32Array (mono), sampleRate, pin?)  -> { bpm, period, offset, beats: [t], env, fps, strengthAt(t) }
//   buildChart(analysis, difficulty, seed, duration)        -> [{ t, lanes: [0..3] }]   lanes: 0 ←  1 ↓  2 ↑  3 →
//
// Pure functions (no DOM), so the same code runs in the game and in the node test.

// ------------------------------------------------------------------ onset envelope (log-spectral flux)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const ur = re[i + j], ui = im[i + j], k = i + j + len / 2, vr = re[k] * cr - im[k] * ci, vi = re[k] * ci + im[k] * cr;
        re[i + j] = ur + vr; im[i + j] = ui + vi; re[k] = ur - vr; im[k] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
export function onsetEnvelope(x, sr) {
  // work at ~22 kHz: decimate by an integer factor (a light box filter first)
  const dec = Math.max(1, Math.round(sr / 22050)), r = sr / dec, len = Math.floor(x.length / dec), y = new Float32Array(len);
  for (let i = 0; i < len; i++) { let s = 0; for (let k = 0; k < dec; k++) s += x[i * dec + k]; y[i] = s / dec; }
  const N = 1024, H = 256, frames = Math.max(0, Math.floor((len - N) / H)), win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1));
  const re = new Float32Array(N), im = new Float32Array(N), prev = new Float32Array(N / 2), env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const o = f * H; for (let i = 0; i < N; i++) { re[i] = y[o + i] * win[i]; im[i] = 0; }
    fft(re, im);
    let flux = 0;
    for (let b = 1; b < N / 2; b++) { const m = Math.log1p(100 * Math.hypot(re[b], im[b])), d = m - prev[b]; if (d > 0) flux += d * (b < 60 ? 1.6 : 1); prev[b] = m; }
    env[f] = f ? flux : 0;
  }
  const fps = r / H, w = Math.max(1, Math.round(fps * .5));   // remove the slow loudness swell so only attacks remain
  const out = new Float32Array(frames); let acc = 0;
  for (let i = 0; i < frames; i++) { acc += env[i]; if (i >= w) acc -= env[i - w]; out[i] = Math.max(0, env[i] - acc / Math.min(i + 1, w)); }
  // scale so a typical strong hit is ~1 (95th percentile), not the single loudest frame
  const srt = Array.from(out).sort((a, b) => a - b), q = srt[Math.floor(srt.length * .95)] || 1;
  for (let i = 0; i < frames; i++) out[i] = Math.min(1.5, out[i] / q);
  return { env: out, fps };
}
// ------------------------------------------------------------------ tempo + beats
export function analyze(x, sr, pin = {}) {
  const { env, fps } = onsetEnvelope(x, sr), n = env.length;
  const ac = lag => { const L = Math.floor(lag), fr = lag - L; let s = 0; for (let i = 0; i + L + 1 < n; i++) s += env[i] * (env[i + L] * (1 - fr) + env[i + L + 1] * fr); return s; };
  let bpm = pin.bpm;
  if (!bpm) {
    // score every tempo by the beat AND its double/half (so a 77 / 154 song agrees with itself), with a soft prior
    // that lands in the danceable 70-150 range; then fold to a playable beat (66-132 BPM = the "count" a player taps)
    let best = -1;
    for (let b = 60; b <= 200; b += .05) {
      const lag = fps * 60 / b, v = ac(lag) + .5 * ac(lag * 2) + (lag / 2 > 2 ? .5 * ac(lag / 2) : 0), pri = Math.exp(-.5 * (Math.log2(b / 110) / 1) ** 2);
      if (v * pri > best) { best = v * pri; bpm = b; }
    }
    while (bpm > 132) bpm /= 2; while (bpm < 66) bpm *= 2;
  }
  // fine fit: tempo (+-0.6 BPM, 0.005 steps) and phase together, so the grid still sits on the beat at the END of the
  // song (a 0.05 BPM error drifts ~50 ms over a minute - the whole PERFECT window)
  const grid = (b, off) => { const Pf = fps * 60 / b; let s = 0, c = 0; for (let t = off * fps; t < n; t += Pf) { const i = Math.round(t); s += (env[i] || 0) + .4 * (env[i - 1] || 0) + .4 * (env[i + 1] || 0); c++; } return s / c; };
  let offset = pin.offset;
  if (!pin.bpm || offset == null) {
    let best = -1, bb = bpm, bo = 0;
    const b0 = bpm, span = pin.bpm ? 0 : .6;
    for (let b = b0 - span; b <= b0 + span + 1e-9; b += .005) {
      const per = 60 / b;
      for (let off = 0; off < per; off += .005) { const v = grid(b, off); if (v > best) { best = v; bb = b; bo = off; } }
    }
    bpm = bb; if (offset == null) offset = bo;
  }
  const period = 60 / bpm;
  // first musical beat: skip a silent intro (the first beat whose neighbourhood carries real sound)
  const strengthAt = t => { const i = Math.round(t * fps); let m = 0; for (let k = -2; k <= 2; k++) m = Math.max(m, env[i + k] || 0); return m; };
  const loudAt = t => { const i = Math.round(t * fps), w = Math.round(fps * period); let s = 0; for (let k = 0; k < w; k++) s += env[i + k] || 0; return s / w; };
  const dur = n / fps, beats = [];
  for (let t = offset; t < dur - .05; t += period) beats.push(+t.toFixed(4));
  let first = 0; while (first < beats.length - 4 && loudAt(beats[first]) < .04) first++;
  return { bpm: +bpm.toFixed(3), period, offset, beats: beats.slice(first), env, fps, duration: dur, strengthAt };
}
// ------------------------------------------------------------------ charts
// Difficulty design (Aaron: "Easy, even a 10-year-old could pick it up ... the hardest should be extremely difficult")
//   easy    every other beat at most, single arrows, gentle lane changes, long lead-in
//   normal  on the beat, a few eighths on strong hits, rare two-key chords
//   hard    eighths that follow the music's attacks, regular chords, quicker lane changes
//   expert  sixteenth bursts on the busiest attacks, frequent chords, jumps across the pad, no rest
export const DIFFS = {
  easy: { grid: 1, minGap: 2, keepWeak: .55, chord: 0, sub: 0, sixteenth: 0, leadBeats: 8, rest: 4 },
  normal: { grid: 1, minGap: 1, keepWeak: .35, chord: .06, sub: .35, sixteenth: 0, leadBeats: 4, rest: 8 },
  hard: { grid: 2, minGap: 1, keepWeak: 0, chord: .18, sub: .85, subMin: .2, sixteenth: 0, leadBeats: 2, rest: 16 },
  expert: { grid: 4, minGap: 1, keepWeak: 0, chord: .3, sub: 1, subMin: .1, sixteenth: .8, sixMin: .25, leadBeats: 1, rest: 0 }
};
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function buildChart(A, difficulty = 'normal', seed = 1, playTo = Infinity) {
  const D = DIFFS[difficulty] || DIFFS.normal, R = rng(seed * 977 + difficulty.length * 31), out = [];
  const beats = A.beats, p = A.period, end = Math.min(playTo, A.duration - .3);
  let lane = 1, prevLane = 2, sinceRest = 0, beatIdx = 0;
  const place = (t, strength, isSub) => {
    // lane choice: easy walks between neighbours, harder levels jump across the pad
    const r = R();
    let next;
    if (difficulty === 'easy') next = r < .5 ? lane : (lane + (R() < .5 ? 1 : 3)) % 4;
    else if (difficulty === 'normal') next = r < .25 ? lane : (lane + 1 + Math.floor(R() * 3)) % 4;
    else next = (lane + 1 + Math.floor(R() * 3)) % 4;
    if (difficulty !== 'expert' && next === lane && next === prevLane) next = (next + 2) % 4;   // no long same-key jackhammers below Expert
    prevLane = lane; lane = next;
    const lanes = [lane];
    const chordP = D.chord * (isSub ? .4 : 1) * (strength > .6 ? 1.6 : 1);
    if (chordP && R() < chordP) { let o = (lane + 1 + Math.floor(R() * 3)) % 4; if (difficulty !== 'expert' && Math.abs(o - lane) === 2 && R() < .5) o = (lane + 1) % 4; lanes.push(o); }
    out.push({ t: +t.toFixed(4), lanes: lanes.sort() });
  };
  for (let i = 0; i < beats.length; i++) {
    const t = beats[i]; if (t > end) break;
    if (i < D.leadBeats) continue;
    beatIdx++;
    // breathing room on the easier levels: a short rest every so many beats
    if (D.rest && beatIdx % (D.rest * (difficulty === 'easy' ? 2 : 1)) === 0) { sinceRest = 0; continue; }
    const s = A.strengthAt(t);
    const onGap = difficulty === 'easy' ? (i % 2 === 0) : true;
    if (onGap && (s > .12 || R() >= D.keepWeak)) place(t, s, false);
    // eighths / sixteenths between beats where the music actually hits
    if (D.grid >= 2) {
      const h = t + p / 2, sh = A.strengthAt(h);
      if (h < end && sh > (D.subMin ?? .35) && R() < D.sub) place(h, sh, true);
      if (D.grid >= 4 && D.sixteenth) for (const q of [t + p / 4, t + 3 * p / 4]) { const sq = A.strengthAt(q); if (q < end && sq > (D.sixMin ?? .45) && R() < D.sixteenth) place(q, sq, true); }
    } else if (difficulty === 'normal') {
      const h = t + p / 2, sh = A.strengthAt(h);
      if (h < end && sh > .6 && R() < D.sub * .5) place(h, sh, true);
    }
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}
