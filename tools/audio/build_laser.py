#!/usr/bin/env python3
"""v1.41 Awar's laser pistol: pew (laser, 3 takes) and PYOOM (laser_heavy, 2 takes). Fully synthesised, no samples."""
import numpy as np, wave, pathlib
SR = 44100; OUT = pathlib.Path(__file__).resolve().parents[2] / 'assets/audio/sfx'; rng = np.random.default_rng(7)
def save(n, x):
    x = np.tanh(x * 1.4); x = x / np.abs(x).max() * .89; k = int(.004 * SR); x[-k:] *= np.linspace(1, 0, k)
    with wave.open(str(OUT / (n + '.wav')), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def chirp(f0, f1, d, k, det=1.):   # exponential fall with a square-ish edge: the classic "pew"
    t = np.arange(int(d * SR)) / SR; f = (f1 + (f0 - f1) * np.exp(-t * k)) * det; p = 2 * np.pi * np.cumsum(f) / SR
    return t, np.sin(p) + .45 * np.sin(2 * p) * np.exp(-t * 14) + .3 * np.sign(np.sin(p)) * np.exp(-t * 20)
for i, m in enumerate((1, 1.13, .9)):
    t, a = chirp(3300 * m, 260 * m, .24, 17); _, b = chirp(3300 * m, 260 * m, .24, 17, 1.012)
    env = np.minimum(1, t / .0015) * np.exp(-t * 13); click = rng.normal(size=t.size) * np.exp(-t * 420) * .8
    x = (a + b) * .5 * env + click; e = np.zeros(int(.34 * SR)); e[:x.size] += x; d = int(.055 * SR); e[d:d + x.size] += x[:e.size - d] * .22; save('laser' + ('' if i == 0 else f'_{i+1}'), e)
for i, m in enumerate((1, .88)):
    t, a = chirp(2300 * m, 85 * m, .6, 9); _, b = chirp(2300 * m, 85 * m, .6, 9, .985)
    env = np.minimum(1, t / .002) * np.exp(-t * 6); sub = np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t * 16)) / SR) * np.exp(-t * 8) * 1.1
    n = np.convolve(rng.normal(size=t.size), np.ones(9) / 9, 'same') * np.exp(-t * 22) * 1.2; save('laser_heavy' + ('' if i == 0 else f'_{i+1}'), (a + b) * .5 * env + sub + n)
