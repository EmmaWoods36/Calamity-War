#!/usr/bin/env python3
"""Builds every fight and menu sound effect in assets/audio/sfx (v1.31.0). Each one is layered from recorded/produced CC0 sounds
(SFX Kit by Wyzowl, public domain, npm package @fastmotion/sfx) plus a few generated layers: skin slap, body thump, bone crack, steel ring.
usage: build_sfx.py path/to/package/sounds path/to/assets/audio/sfx     needs numpy, scipy, ffmpeg. Same input, same output (fixed seed)."""
import sys, subprocess, glob, os, wave
import numpy as np
from scipy.signal import butter, sosfilt
R = 44100; SRC, OUT = sys.argv[1:3]; rng = np.random.default_rng(7); files = {os.path.basename(f)[:-5]: f for f in glob.glob(SRC + '/**/*.flac', recursive=True)}; cache = {}
def rs(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def S(name, rate=1., db=0., at=0., lp=0, hp=0, dur=0, sync=None):   # a library sound: pitched, filtered, faded, placed
    if name not in cache: cache[name] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', files[name], '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    x = cache[name]; x = x / (abs(x).max() + 1e-9); on = np.argmax(abs(x) > .05); x = x[max(0, on - 40):] if sync is None else x[int(sync * R):]
    return put(shape(rs(x, rate), lp, hp, dur), db, at)
def shape(x, lp=0, hp=0, dur=0):
    if lp: x = sosfilt(butter(2, lp, 'low', fs=R, output='sos'), x)
    if hp: x = sosfilt(butter(2, hp, 'high', fs=R, output='sos'), x)
    if dur and len(x) > dur * R: n = int(dur * R); x = x[:n] * np.clip((n - np.arange(n)) / (n * .45), 0, 1) ** 1.6
    return x
def put(x, db=0., at=0.): return np.r_[np.zeros(int(at * R)), x * 10 ** (db / 20)]
T = lambda d: np.arange(int(d * R)) / R
def thump(f0, f1, d, db=0., at=0., k=18):   # the body of a hit: a tone falling fast, with a soft front edge
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t * k * 2); x = np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-t * 4.6 / d) * np.clip(t / .0015, 0, 1); return put(np.tanh(x * 1.8), db, at)
def noise(d, lo, hi, dec, db=0., at=0., att=.0006):
    t = T(d); x = sosfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), rng.standard_normal(len(t))); x = x / abs(x).max() * np.exp(-t / dec) * np.clip(t / att, 0, 1); return put(x, db, at)
def slap(db, v=0., at=0.): return add(noise(.09, 700 + 250 * v, 2600 + 700 * v, .016, db, at), noise(.03, 2500, 7500, .005, db - 7, at), noise(.07, 280, 800, .022, db - 2, at + .001))
def crack(db, n=5, span=.03, at=0.): return add(*[noise(.03, 1100 + rng.random() * 1500, 4200 + rng.random() * 2600, .0035 + rng.random() * .004, db - rng.random() * 7, at + rng.random() * span) for _ in range(n)])
def grains(db, n, span, lo, hi, dec, at=0.): return add(*[noise(.12, lo * (.7 + rng.random() * .8), hi * (.7 + rng.random() * .6), dec * (.5 + rng.random()), db - 14 * u - rng.random() * 8, at + span * u) for u in np.sort(rng.random(n) ** 1.4)])
def steel(f, d, db, at=0.):
    t = T(d); x = sum(a * np.sin(2 * np.pi * f * m * t * (1 + .0004 * i) + rng.random() * 6) * np.exp(-t * (5 + 3.5 * i) / d) for i, (m, a) in enumerate([(1, .7), (1.51, .5), (2.31, .8), (2.76, .6), (3.92, .5), (5.4, .45), (7.1, .3), (8.9, .22)])); return put(x / abs(x).max() * np.clip(t / .0006, 0, 1), db, at)
def sweep(f0, f1, d, db, at=0., grit=3., att=.004):   # energy: a torn, detuned falling tone under band noise
    t = T(d); f = f0 * (f1 / f0) ** np.clip(t / (d * .7), 0, 1); x = sum(np.sign(s) * abs(s) ** .5 for s in (np.sin(2 * np.pi * np.cumsum(f * q) / R) for q in (1, 1.013, .5, 1.507))); fm = 1 + .35 * sosfilt(butter(1, 60, 'low', fs=R, output='sos'), rng.standard_normal(len(t))) * 8
    x = np.tanh(x * fm * grit / 3) * np.exp(-t * 3.6 / d) * np.clip(t / att, 0, 1); return put(shape(x, lp=2600), db, at)
def crackle(d, db, n, at=0.): return add(*[noise(.05, 1800, 9000, .002 + rng.random() * .005, db - rng.random() * 12, at + rng.random() * d) for _ in range(n)])
def add(*xs): o = np.zeros(max(map(len, xs))); [o.__setitem__(slice(0, len(x)), o[:len(x)] + x) for x in xs]; return o
def swell(x, d): n = len(x); t = np.arange(n) / R; return x * np.clip(t / d, 0, 1) ** 1.5
def save(name, x, drive=1.4, peak=.93, tail=.02):
    x = sosfilt(butter(2, 28, 'high', fs=R, output='sos'), x); x = np.tanh(x / abs(x).max() * drive); e = np.nonzero(abs(x) > 10 ** (-58 / 20))[0]; x = x[:e[-1] + 1]; n = min(len(x), max(60, int(tail * R))); x[-n:] *= np.linspace(1, 0, n); x = x / abs(x).max() * peak
    with wave.open(f'{OUT}/{name}.wav', 'w') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype('<i2').tobytes())
    rms = 20 * np.log10(np.sqrt((x[:int(.3 * R)] ** 2).mean())); print(f'{name:24s}{len(x) / R:6.2f}s  loud {rms:6.1f} dB'); return x
V = ['', '_2', '_3', '_4']
for i, s in enumerate(V):   # fists and feet
    p = [1, .93, 1.07, .98][i]
    save('hit_light' + s, add(slap(0, i * .4), thump(210 * p, 78 * p, .11, -1), S('impact-medium-hard', .8 * p, -3, lp=5200), S('impact-light-hard', .62 * p, -8)), 2.0)
    save('hit_heavy' + s, add(slap(-1, i * .3), crack(-5, 4 + i, .022), thump(150 * p, 46 * p, .26, 2), S('impact-heavy-hard', .86 * p, 0), S('boom-hit-medium', 1.5 * p, -9, dur=.4)), 2.3)
for i, s in enumerate(V[:3]):
    p = [1, .92, 1.06][i]
    save('hit_crush' + s, add(slap(-1), crack(-2, 12, .06), thump(140 * p, 34 * p, .5, 3), S('impact-heavy-hard', .72 * p, 1), S('impact-deep-hard', .95 * p, -3, dur=.8), S('cinematic-slam-big', 1.15 * p, -9, dur=.9)), 2.6)
    save('guard_block' + s, add(S('impact-medium-soft', .72 * p, 0, lp=2400), thump(165 * p, 85 * p, .1, -2), noise(.07, 350, 1500, .016, -5), S('foley-fabric-touch', .9 * p, -10)), 1.8)
    save('guard_steel' + s, add(steel(1180 * p, .5, -3), steel(1690 * p, .3, -9), noise(.03, 3000, 9000, .004, 0), S('impact-medium-hard', .85 * p, -3), thump(190, 95, .09, -5)), 1.5)
    save('hit_blade' + s, add(noise(.16, 2200 * p, 8200, .035, -2, att=.004), S('swish-hard', 1.15 * p, -6), steel(2350 * p, .28, -17), slap(-4, 1, .012), thump(150 * p, 58, .17, -1, .01), S('impact-medium-hard', .75 * p, -5, .01)), 1.9)
    save('swing' + s, S('swish-hard', .86 * p, 0, hp=120), 1.2, .8)
    save('swing_heavy' + s, add(S('whoosh-fast-hard', .72 * p, 0), S('swish-hard', .55 * p, -8)), 1.4, .85)
    save('swing_blade' + s, add(S('swish-hard', 1.12 * p, 0, hp=500), steel(2900 * p, .22, -24, .03)), 1.2, .8)
    save('land' + s, add(S('impact-heavy-soft', .82 * p, 0, lp=1800), thump(105 * p, 48, .13, -1), noise(.16, 300, 2200, .04, -13, .006, .004)), 1.6)
save('jump', add(S('foley-fabric-slide', 1.3, -6, dur=.2), S('swish-soft', .75, 0), thump(120, 70, .06, -10)), 1.2, .7)
save('dash', add(S('whoosh-fast-hard', .9, 0), noise(.2, 250, 1600, .06, -14)), 1.4, .85)
# Kani: charging, blasts, transformations
t = T(1.15); hum = sum(np.sin(2 * np.pi * np.cumsum(58 * q * (1 + .55 * (t / 1.15) ** 2)) / R + q) / q for q in (1, 2, 3.01, 4.02)) * (.7 + .3 * np.sin(2 * np.pi * 23 * t)); hum *= np.clip(t / .35, 0, 1) * np.clip((1.15 - t) / .25, 0, 1)
save('special_charge', add(put(np.tanh(hum), -6), S('riser-1s-strong', 1.08, -5, lp=5000, sync=.1), S('bass-rumble-short', 1.3, -6, dur=1.15), crackle(1.0, -9, 46)), 1.5, .85, .12)
for i, s in enumerate(V[:3]):
    p = [1, .9, 1.1][i]; save('special_release' + s, add(sweep(880 * p, 95, .5, -5), noise(.4, 500, 5200, .085, -7), S('zip-out-hard', .62 * p, -6), S('boom-hit-strong', 1.35 * p, -2, dur=.75), thump(170 * p, 44, .3, 0), crackle(.35, -13, 14)), 2.0, tail=.1)
for i, s in enumerate(V[:2]):
    p = [1, .9][i]; save('blast_big' + s, add(sweep(620 * p, 48, 1., -6, grit=4), thump(125 * p, 29, .95, 2, k=9), S('cinematic-thunder-big', 1.1 * p, -3, dur=2.0), S('bass-808-short', .8 * p, -4), noise(.9, 120, 3800, .2, -5), crackle(.9, -13, 34, .05), grains(-13, 26, 1.2, 500, 3000, .02, .15)), 2.4, tail=.3)
save('beam', add(S('riser-1s-strong', 2.2, -7), sweep(520, 190, 1.1, -5, .05), S('boom-hit-strong', 1., -3, .05), noise(1.1, 350, 4800, .42, -9, .05, .05), crackle(1., -13, 34)), 2.0, tail=.25)
save('transform', add(S('bass-sub-drop-medium', 1.05, -1), S('cinematic-thunder-massive', 1.02, -3, dur=2.6), S('reverse-whoosh-short-strong', .8, -7), sweep(150, 560, 1.3, -11, grit=4, att=.4), crackle(1.8, -10, 70), grains(-12, 30, 1.6, 300, 2200, .03, .1)), 2.2, tail=.4)
# big moments
save('ko_impact', add(slap(-2), crack(-2, 14, .07), thump(120, 28, 1.1, 3, k=8), S('cinematic-slam-massive', 1.05, -1, dur=2.4), S('impact-deep-hard', .8, -2), S('cinematic-drum-big', .85, -5, dur=2.2)), 2.4, tail=.4)
save('round_start', add(S('cinematic-drum-big', 1.05, 0, dur=1.3), thump(95, 42, .5, -2)), 1.5, .85, .25)
save('fight_start', add(S('cinematic-drum-big', 1.25, 0, dur=1.2), S('cinematic-metal-big', 1.1, -5, dur=1.5), S('impact-deep-hard', 1., -3), thump(130, 40, .5, 0)), 1.9, tail=.3)
save('victory_stinger', add(S('cinematic-drum-big', 1.2, -4, dur=.9), S('cinematic-drum-big', 1.2, -3, .24, dur=.9), S('cinematic-drum-massive', 1.1, 0, .5, dur=2.3), S('cinematic-metal-big', 1.2, -9, .5, dur=1.9)), 1.6, .88, .5)
save('game_over_stinger', add(S('bass-sub-drop-medium', .95, 0), S('cinematic-drum-massive', .8, -3, dur=2.4)), 1.5, .85, .5)
# scenery
save('break_wood', add(S('impact-heavy-firm', .9, -3), crack(0, 14, .12), grains(-3, 34, .7, 500, 2600, .012), S('foley-wood-touch', .7, -5), S('foley-wood-touch', .9, -9, .16), S('foley-wood-touch', 1.2, -12, .34)), 1.8)
save('break_stone', add(S('impact-deep-hard', .85, 0, dur=.9), crack(-4, 10, .05), grains(-2, 60, 1.05, 160, 1500, .03), thump(100, 34, .4, 0), S('bass-rumble-short', 1.2, -8, dur=1.2)), 2.0, tail=.15)
save('break_leaves', add(grains(0, 70, .55, 1800, 8000, .012), S('swish-medium', .8, -3), crack(-9, 6, .15)), 1.2, .75)
# menus: short and solid, no beeps
save('menu_cursor', add(S('click-tap-medium', .9, 0), thump(240, 150, .03, -9)), 1.1, .6)
save('menu_confirm', add(S('click-latch-firm', .85, -2), S('impact-medium-firm', .95, 0), S('shimmer-short-soft', 1., -19)), 1.4, .75)
save('menu_back', add(S('click-latch-soft', .8, 0), S('swish-soft', .8, -5)), 1.2, .6)
save('menu_error', add(thump(120, 84, .09, 0), thump(105, 72, .13, 0, .12), S('impact-medium-soft', .8, -5), S('impact-medium-soft', .75, -5, .12)), 1.6, .7)
save('character_select_lock', add(S('mechanical-lock-heavy', .9, -3), S('impact-heavy-hard', .85, 0), thump(130, 50, .25, 0), S('cinematic-metal-big', 1.4, -13, dur=.6)), 1.9, .85)
save('random_roll', add(*[S('click-rocker-medium', .95 + .05 * k, -k * .6, t0) for k, t0 in enumerate([0, .045, .09, .14, .2, .27, .35])]), 1.2, .6)
save('pause_open', add(S('swish-medium', .75, 0), S('impact-medium-soft', .8, -4, .06)), 1.2, .65)
save('pause_close', add(S('swish-medium', .95, 0), S('click-latch-soft', .9, -6, .05)), 1.2, .65)
save('stage_select_whoosh', add(S('whoosh-medium-hard', .85, 0), S('bass-rumble-short', 1.8, -12, dur=.6)), 1.4, .85, .1)
