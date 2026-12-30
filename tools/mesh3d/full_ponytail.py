"""Diastre's suit ponytail with body (Amber, Dec 30 2026: "needs more body. It looks paper thin"): a round core and a bundle of separate tapered locks around it, on the joints, colours and tie it already had.
full_ponytail.py in.glb out.glb"""
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.spatial import cKDTree
src, dst = sys.argv[1:3]; e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); R = lambda p: (p - O) @ B.T / cm; rng = np.random.default_rng(7)
old = [q for q in e.parts if (q['name'] or '').startswith(('Ponytail_Core', 'Ponytail_Strands'))]; op = np.concatenate([R(q['P']) for q in old]); oj, ow, ou = np.concatenate([q['J'] for q in old]), np.concatenate([q['W'] for q in old]), np.concatenate([q['U'] for q in old]); mats = sorted({q['mat'] for q in old}, key=lambda m: e.j['materials'][m]['name']); tree = cKDTree(op[:, :2] * [.45, 1]); e.parts = [q for q in e.parts if not any(q is o for o in old)]
# the middle line of the tail: out of the tie, off the shoulders, down the back
L = np.array([[6.2, -2.6], [3.4, -7.2], [-1, -13.4], [-8, -19.4], [-16, -25.0], [-25, -29.8], [-35, -32.2], [-47, -32.0], [-60, -30.6], [-73, -27.8], [-84, -24.8], [-96, -23.0]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; T = d / d[-1]
mid = lambda t: np.stack([np.interp(t, T, L[:, 0]), np.interp(t, T, L[:, 1])], -1); tt = np.linspace(0, 1, 200); ml = np.stack([np.convolve(np.pad(mid(tt)[:, k], 8, 'edge'), np.ones(17) / 17, 'valid') for k in (0, 1)], 1); ml[0] = L[0]
C = lambda t: np.stack([np.interp(t, tt, ml[:, 0]), np.interp(t, tt, ml[:, 1])], -1)
wide = lambda t: np.interp(t, [0, .05, .14, .3, .5, .7, .86, 1], [2.9, 3.6, 5.8, 8.0, 8.8, 7.8, 5.4, 1.6]); deep = lambda t: np.interp(t, [0, .05, .14, .3, .5, .7, .86, 1], [2.2, 2.8, 4.5, 6.4, 7.0, 6.2, 4.2, 1.3])
def tube(path, ra, rb, n, twist, mat, name, ridge=.0, core=None):   # path (m,3), radii across and deep
    m = len(path); tg = np.gradient(path, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); X = np.tile([1., 0, 0], (m, 1)); X -= (X * tg).sum(1, keepdims=True) * tg; X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(tg, X); a = np.linspace(0, 2 * np.pi, n + 1)
    c, s = np.cos(a[None] + twist[:, None]), np.sin(a[None] + twist[:, None]); k = 1 + ridge * np.cos(5 * a)[None]; V = path[:, None] + (c * k * ra[:, None])[..., None] * X[:, None] + (s * k * rb[:, None])[..., None] * Y[:, None]; N = (c / ra[:, None])[..., None] * X[:, None] + (s / rb[:, None])[..., None] * Y[:, None]
    V, N = V.reshape(-1, 3), N.reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True); i, j = np.mgrid[0:m - 1, 0:n]; q = (i * (n + 1) + j).ravel(); F = np.r_[np.c_[q, q + 1, q + n + 1], np.c_[q + 1, q + n + 2, q + n + 1]]
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = F if (f * N[F[:, 0]]).sum() > 0 else F[:, ::-1]
    dd, ii = tree.query(V[:, :2] * [.45, 1], k=8); w = 1 / (dd + .3); J, W = np.zeros((len(V), 4), int), np.zeros((len(V), 4))
    for v in range(len(V)):
        z = {}
        for p_, w_ in zip(ii[v], w[v]):
            for jj, x in zip(oj[p_], ow[p_]): z[jj] = z.get(jj, 0) + x * w_
        z = sorted(z.items(), key=lambda q_: -q_[1])[:4]; S = sum(x for _, x in z)
        for b, (jj, x) in enumerate(z): J[v, b], W[v, b] = jj, x / S
    U = ou[ii[:, 0]].copy(); lo, hi = np.percentile(ou[:, 0], [8, 92]); U[:, 0] = np.tile(lo + (hi - lo) * np.abs(np.linspace(-1, 1, n + 1)), m)
    if core is None: sh = np.full(len(V), .22)
    else:   # shade where a lock turns in towards the others
        o_ = np.repeat(path - core, n + 1, 0); o_ /= np.maximum(np.linalg.norm(o_, axis=1, keepdims=True), 1e-6); sh = np.interp((N * o_).sum(1), [-.2, .25, .8], [.18, .55, 1.0])
    e.parts.append(dict(P=V * cm @ B + O, T=F, N=N @ B, U=U.astype(np.float32), G=None, C=np.c_[sh, sh, sh, np.ones(len(V))], J=J, W=W, mat=mat, node=None, mesh=None, name=name, names=None, skin=0, K=[]))
t = np.linspace(0, .93, 30); c = C(t); tube(np.c_[0 * t, c], wide(t) * .74, deep(t) * .74, 16, 0 * t, mats[2 % len(mats)], 'Ponytail_Core')
n = 15
for k in range(n):
    a0 = 2 * np.pi * k / n + rng.uniform(-.1, .1); end = rng.uniform(.80, 1.0); t = np.linspace(.0, end, 28); s = t / end; c = C(t); tg = np.gradient(c, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); out = np.stack([tg[:, 1], -tg[:, 0]], 1)   # square to the tail, in the side view
    ang = a0 + .42 * np.sin(2 * np.pi * (s * rng.uniform(.7, 1.1) + rng.uniform(0, 1))) * np.minimum(1, s * 4); ins = .80 + .10 * np.sin(6.3 * (s * 1.3 + rng.uniform(0, 1))) * np.minimum(1, s * 4) + rng.uniform(-.06, .12); x = np.cos(ang) * wide(t) * ins; dep = np.sin(ang) * deep(t) * ins
    r = np.interp(s, [0, .1, .3, .6, .85, 1], [.8, 1.15, 2.0, 2.25, 1.5, .06]) * rng.uniform(.9, 1.15); tube(np.c_[x, c + out * dep[:, None]], r * 1.15, r * .85, 8, ang + np.pi / 2, mats[k % len(mats)], f'Ponytail_Lock_{k + 1:02d}', core=np.c_[0 * t, c])
P = np.concatenate([R(q['P']) for q in e.parts if (q['name'] or '').startswith('Ponytail_')]); print('tail', P.min(0).round(1), P.max(0).round(1), 'triangles', sum(len(q['T']) for q in e.parts if (q['name'] or '').startswith('Ponytail_'))); e.save(dst)
