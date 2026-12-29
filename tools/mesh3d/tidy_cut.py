#!/usr/bin/env python3
"""Leftovers where hair was cut off an outfit: ragged edges are smoothed and hair-coloured paint is replaced by the cloth or skin beside it.
  tidy_cut.py shanti|diastre|baburu   (edits the finished outfit in place)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
from scipy.spatial import cKDTree
import scipy.sparse as sp
def raster(q, S):
    own = -np.ones((S, S), np.int32); px = q['U'] * S - .5; T = q['T']
    for k, t in enumerate(px[T]): cv2.fillConvexPoly(own, np.round(t * 16).astype(np.int32), int(k), 8, 4)
    yy, xx = np.where(own >= 0); tr = own[yy, xx]; A, B, C = (px[T[tr, i]] for i in range(3)); p = np.stack([xx, yy], 1).astype(float); d = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (B[:, 1] - A[:, 1]); d[np.abs(d) < 1e-9] = 1e-9
    b = ((p[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (p[:, 1] - A[:, 1])) / d; c = ((B[:, 0] - A[:, 0]) * (p[:, 1] - A[:, 1]) - (p[:, 0] - A[:, 0]) * (B[:, 1] - A[:, 1])) / d; w = np.clip(np.stack([1 - b - c, b, c], 1), 0, 1); w /= w.sum(1, keepdims=True); return yy, xx, tr, w
def run(path, zone, badcol, spike=None, it=25):
    e = Ed(path); H = e.pos('Head'); q = next(q for q in e.parts if e.j['materials'][q['mat']].get('name') == 'CW_Body'); im = e.pic(q['mat']); S = im.shape[0]; fr = np.stack([e.rt, e.up, e.fwd], 1)
    yy, xx, tr, w = raster(q, S); L = (q['P'] - H) @ fr; pos = (L[q['T'][tr]] * w[..., None]).sum(1); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[yy, xx].astype(int); inz = zone(*pos.T); bad = inz & badcol(*hsv.T)
    # grow the stain a little: its edge is a blend
    if bad.any(): d = cKDTree(pos[bad][::3]).query(pos, distance_upper_bound=.006)[0]; grow = inz & (d < .006); good = ~grow & zone(*(pos * [1, 1, 1]).T); near = cKDTree(pos[good]).query(pos[grow], k=12)[1]; im[yy[grow], xx[grow]] = np.median(im[yy[good], xx[good]][near], 1)
    print(path, 'texels', int(bad.sum()))
    u, inv = np.unique(np.round(q['P'], 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[q['T']]; n = len(u); i = np.r_[T[:, 0], T[:, 1], T[:, 2]]; k = np.r_[T[:, 1], T[:, 2], T[:, 0]]; A = sp.coo_matrix((np.ones(len(i)), (i, k)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); M = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; lu = (u - H) @ fr
    m = np.zeros(n); vz = zone(*lu.T)
    if bad.any(): m[vz & (cKDTree(pos[bad][::3]).query(lu)[0] < .012)] = 1
    if spike:
        s = lu.copy()
        for _ in range(12): s = M @ s
        m[vz & (np.linalg.norm(s - lu, axis=1) > spike)] = 1
        for _ in range(3): m = np.maximum(m, (A @ m > 0) * vz * .999)
    for _ in range(3): m = np.maximum(m, M @ m)
    v = u.copy(); mm = np.clip(m, 0, 1)[:, None]
    for a in range(it): v = v + mm * .6 * (M @ v - v); v = v - mm * .3 * (M @ v - v)
    print('smoothed', int((m > .3).sum()), 'moved max', np.linalg.norm(v - u, axis=1).max().round(4)); q['P'] = v[inv]; f = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); N = np.zeros_like(v); [np.add.at(N, T[:, k], f) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); ch = m[inv] > .02; q['N'][ch] = N[inv][ch]
    t = e.addpic(cv2.inpaint(im, ((np.bincount(yy * S + xx, minlength=S * S) == 0).reshape(S, S) & (cv2.dilate((np.bincount(yy * S + xx, minlength=S * S) > 0).reshape(S, S).astype(np.uint8), np.ones((5, 5))) > 0)).astype(np.uint8), 2, cv2.INPAINT_TELEA) if bad.any() else im, 93); mt = e.j['materials'][q['mat']]
    mt['pbrMetallicRoughness']['baseColorTexture']['index'] = t; e.save(path)
R = 'assets/models3d/'
JOB = {'shanti': lambda: run(R + 'shanti/shanti_street.glb', lambda x, y, z: (y > -.24) & (y < -.03) & (np.abs(x) > .02) & (z < .05), lambda h, s, v: ((h > 160) | (h < 4)) & (s > 25) & (v > 60) | (h > 140) & (s > 14) & (v > 150)),
       'diastre': lambda: run(R + 'diastre/diastre_suit.glb', lambda x, y, z: (y > -.24) & (y < -.03) & (np.abs(x) > .09) & (z < .06), lambda h, s, v: h < -1, spike=.021, it=16),
       'baburu': lambda: fur(R + 'baburu/baburu_street.glb')}
def fur(path):   # the fur collar was torn where hair lay on it: what shows through the gaps gets fur too
    e = Ed(path); H = e.pos('Head'); q = next(q for q in e.parts if e.j['materials'][q['mat']].get('name') == 'CW_Body'); im = e.pic(q['mat']); S = im.shape[0]; fr = np.stack([e.rt, e.up, e.fwd], 1); yy, xx, tr, w = raster(q, S); L = (q['P'] - H) @ fr; pos = (L[q['T'][tr]] * w[..., None]).sum(1); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[yy, xx].astype(int)
    c = np.array([0, -.01]); ang = np.arctan2(pos[:, 0], -(pos[:, 2] - c[1])); rad = np.hypot(pos[:, 0], pos[:, 2] - c[1]); wh = (hsv[:, 1] < 40) & (hsv[:, 2] > 150) & (pos[:, 1] > -.16) & (pos[:, 1] < .03) & (rad > .06); bn = np.round(np.degrees(ang) / 6).astype(int); lo = {}; 
    for k in range(-30, 31): m = wh & (np.abs(bn - k) <= 3); lo[k] = (np.percentile(pos[m, 1], 6), np.percentile(pos[m, 1], 97), np.percentile(rad[m], 12)) if m.sum() > 60 else (9, -9, 9)
    for k in sorted(lo): print(k * 6, np.round(lo[k], 3), end=' ')
    A_, Y_ = np.arange(-130, 131, 4), np.linspace(-.105, -.026, 11); ad = np.degrees(ang); G = np.zeros((len(A_), len(Y_))); K = np.zeros_like(G)
    for i, a in enumerate(A_):
        for k, y in enumerate(Y_):
            m = wh & (np.abs(ad - a) < 4) & (np.abs(pos[:, 1] - y) < .006)
            if m.sum() > 12: G[i, k] = np.percentile(rad[m], 80); K[i, k] = 1
    f = lambda M: cv2.GaussianBlur(M, (0, 0), 1.6); Rr = np.where(K > 0, G, f(G * K) / np.maximum(f(K), 1e-3)); lo2 = np.array([lo[int(np.clip(round(a / 6), -30, 30))][0] for a in A_]); wp, wy, wx = pos[wh], yy[wh], xx[wh]; t = cKDTree(wp); bodyt = cKDTree(q['P']); V, U, T = [], [], []; rng = np.random.default_rng(3)
    P3 = lambda i, k: np.array([np.sin(np.radians(A_[i])) * (Rr[i, k] - .011), Y_[k], c[1] - np.cos(np.radians(A_[i])) * (Rr[i, k] - .011)])
    for i in range(len(A_) - 1):
        if abs(A_[i] + 2) < 26: continue
        for k in range(len(Y_) - 1):
            if Y_[k] < min(lo2[i], lo2[i + 1]) + .002 or min(f(K)[i, k], f(K)[i + 1, k + 1]) < .12: continue
            v = [P3(i, k), P3(i + 1, k), P3(i + 1, k + 1), P3(i, k + 1)]; z = t.query(np.mean(v, 0), k=400)[1]; z = z[np.argsort(-im[wy[z], wx[z]].astype(int).sum(1))[rng.integers(0, 5)]]; n = len(V); V += v; cx, cy = wx[z], wy[z]; U += [((cx + dx) / S, (cy + dy) / S) for dx, dy in ((-2, 2), (2, 2), (2, -2), (-2, -2))]; T += [(n, n + 1, n + 2), (n, n + 2, n + 3)]
    V = np.array(V) @ fr.T + H; T = np.array(T); nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); out = (V[T].mean(1) - H) * 1.; out -= np.outer(out @ e.up, e.up); T[(nn * out).sum(1) < 0] = T[(nn * out).sum(1) < 0][:, ::-1]; Nn = (V - H); Nn -= np.outer(Nn @ e.up, e.up) * .6; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); j = bodyt.query(V)[1]
    o = dict(q); o.update(P=V, N=Nn, U=np.array(U), T=T, J=q['J'][j], W=q['W'][j], G=None, C=None, K=[]); e.parts.append(o); print('fur band', len(T))
    # the pack's charcoal strips stop under the fur
    for r_ in e.parts:
        if (e.j['materials'][r_['mat']].get('name') or '').startswith('Streetwear_Back'): yv = (r_['P'] - H) @ e.up; r_['T'] = r_['T'][yv[r_['T']].max(1) < -.085]
    e.parts = [r_ for r_ in e.parts if len(r_['T'])]; e.save(path)
if __name__ == '__main__': [JOB[a]() for a in sys.argv[1:]]
