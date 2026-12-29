#!/usr/bin/env python3
"""Shanti's street neck in proportion to her head (it was as wide as her face), and Awar's sunglasses over his own face (Amber, Dec 29 2026).   neck_shades.py shanti|awar"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
from scipy.spatial import cKDTree
R = 'assets/models3d/'; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def shanti():
    e = Ed(R + 'shanti/shanti_street.glb'); H = e.pos('Head')
    for q in e.parts:
        nm = e.j['materials'][q['mat']].get('name')
        if nm not in ('CW_Neck', 'CW_Body'): continue
        v = q['P'] - H; y, x, z = v @ e.up, v @ e.rt, v @ e.fwd; r = np.hypot(x, z)
        if nm == 'CW_Body':
            im = e.pic(q['mat']); S = im.shape[0]; p = np.clip((q['U'] * S).astype(int), 0, S - 1); c = im[p[:, 1], p[:, 0]].astype(int); sk = (c[:, 2] > c[:, 0] * 1.5) & (c[:, 2] > 60); m = (y > -.09) & (y < -.01) & (r < .05) & sk
        else: m = np.ones(len(y), bool)
        f = .56 + .44 * st(-.058, -.098, y); k = np.where(m, f, 1); zc = -.004; P = H + (y[:, None] * e.up) + (x * k)[:, None] * e.rt + (zc + (z - zc) * (np.where(m, .64 + .36 * st(-.058, -.098, y), 1)))[:, None] * e.fwd; q['P'] = P; print(nm, m.sum())
    e.save(R + 'shanti/shanti_street.glb')
def awar():
    e = Ed(R + 'awar_aries/awar_street.glb'); H = e.pos('Head'); mats = e.j['materials']; mats.append(dict(name='CW_Lens', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.006, .005, .008, 1], metallicFactor=.25, roughnessFactor=.13))); mats.append(dict(name='CW_Frame', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.018, .017, .02, 1], metallicFactor=.1, roughnessFactor=.32)))
    zf = lambda x: .0855 - (np.abs(x) / .05) ** 2.2 * .020; V = {0: [], 1: []}; F = {0: [], 1: []}
    def grid(m, X, Y, Z):
        n = len(V[m]); a, b = X.shape; V[m] += list(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1))
        for i in range(a - 1):
            for k in range(b - 1): p = n + i * b + k; F[m] += [(p, p + b, p + 1), (p + 1, p + b, p + b + 1)]
    for s in (1, -1):
        u = np.linspace(0, 1, 15); x = .0055 + .0375 * u; top = .0415 - .001 * u; bot = .0225 + .003 * (1 - u) ** 3 + .0035 * u ** 4; w = np.linspace(0, 1, 7)[:, None]; X = np.tile(x * s, (7, 1)); Y = bot * (1 - w) + top * w; grid(0, X, Y, zf(X) + .0012 * np.sin(np.pi * w))
        # rim: a thin bar all round
        ring = np.r_[np.c_[x, bot], np.c_[np.full(3, x[-1]), np.linspace(bot[-1], top[-1], 5)[1:4]], np.c_[x[::-1], top[::-1]], np.c_[np.full(3, x[0]), np.linspace(top[0], bot[0], 5)[1:4]]]; c = ring.mean(0); n = ring - c; n /= np.linalg.norm(n, axis=1, keepdims=True); L = []
        for o, dz in ((-.0006, .0016), (.0018, .0014), (.0018, -.0022), (-.0006, -.0022), (-.0006, .0016)): p = ring + n * o; p = np.vstack([p, p[:1]]); L.append(np.c_[p[:, 0] * s, p[:, 1], zf(p[:, 0]) + dz])
        L = np.array(L); grid(1, L[..., 0], L[..., 1], L[..., 2])
        # temple back to the ear
        t = np.linspace(0, 1, 8); cx = .0435 + .009 * np.sin(np.pi * .5 * t); cz = zf(.0435) - .002 - t * (.068); cy = .0365 - .002 * t ** 3; L = np.array([np.c_[(cx + a) * s, cy + b, cz] for a, b in ((-.0009, -.0024), (.0009, -.0024), (.0009, .0024), (-.0009, .0024), (-.0009, -.0024))]); grid(1, L[..., 0], L[..., 1], L[..., 2])
    t = np.linspace(-.0062, .0062, 7); L = np.array([np.c_[t, .0365 + .0018 * (1 - (t / .0062) ** 2) + b, zf(t) + a] for a, b in ((.0016, -.0015), (.0016, .0015), (-.0015, .0015), (-.0015, -.0015), (.0016, -.0015))]); grid(1, L[..., 0], L[..., 1], L[..., 2])
    B = np.stack([e.rt, e.up, e.fwd]); base = next(q for q in e.parts if q['node'] is not None and q['J'] is not None)
    for m in (0, 1):
        P = np.array(V[m]); T = np.array(F[m]); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        if m == 0 and N[:, 2].mean() < 0: N = -N; T = T[:, ::-1]
        J = np.zeros((len(P), 4), int); J[:, 0] = e.k('Head'); W = np.zeros((len(P), 4)); W[:, 0] = 1; o = dict(base); o.update(P=P @ B + H, N=N @ B, U=np.full((len(P), 2), .5), T=T, J=J, W=W, G=None, C=None, K=[], mat=len(mats) - 2 + m); e.parts.append(o)
    e.save(R + 'awar_aries/awar_street.glb')
if __name__ == '__main__': [dict(shanti=shanti, awar=awar)[a]() for a in sys.argv[1:]]
