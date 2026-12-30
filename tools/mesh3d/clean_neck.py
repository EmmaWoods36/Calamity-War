"""One smooth neck and one clean collar rim for Shinichi, in place of the five torn pieces (Amber, Dec 29 2026: "There's tattered ends").   clean_neck.py in.glb out.glb
His face, hair, tie, shirt front and jacket are not touched. Angles are around the neck, 0 = straight ahead, both sides the same."""
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.ndimage import gaussian_filter1d as gf; from scipy.spatial import cKDTree
src, dst = sys.argv[1:3]; e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); Z0 = 2.5; nm = lambda q: e.j['materials'][q['mat']]['name']; by = lambda n: next(q for q in e.parts if nm(q) == n and not q['K'])
R = lambda p: (p - O) @ B.T / cm; TH = lambda p: np.degrees(np.arctan2(p[:, 0], p[:, 2] - Z0)); RR = lambda p: np.hypot(p[:, 0], p[:, 2] - Z0)
def look(q):
    P = R(q['P']); im = e.pic(q['mat']); u = q['U'][q['T']].mean(1) % 1; return P, P[q['T']].mean(1), im[(u[:, 1] * (im.shape[0] - 1)).astype(int), (u[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float)
A = np.linspace(-180, 180, 145); aa = np.abs(A); g = lambda xs, ys: gf(np.interp(aa, xs, ys), 1.5, mode='wrap')
sh = by('CW_Shirt'); PS, cs, ks = look(sh); lit = np.unique(sh['T'][ks.min(1) > 150]); W = PS[lit]; ths, rs = np.abs(TH(W)), RR(W); G = np.arange(0, 81, 8); top, rad = [], []
for a in G: s = np.abs(ths - a) < 6; y = np.percentile(W[s, 1], 96); top.append(y); rad.append(np.percentile(rs[s & (np.abs(W[:, 1] - y + .5) < .7)], 90))
print('collar top', np.round(top, 1), 'radius', np.round(rad, 1))
neckR = g([0, 40, 60, 90, 130, 180], [5.4, 5.35, 5.25, 4.9, 4.5, 4.3]); ytop = g(G, top) + .12; rout = np.maximum(g(G, rad) + .1, neckR + .55)
# ---- the torn pieces go
face = next(q for q in e.parts if nm(q) == 'CW_FaceSheet' and q['K']); _, cf, kf = look(face); chin = kf[(cf[:, 1] < -1.5) & (kf.max(1) > 150) & (RR(cf) > 5.5)]; skin = np.median(chin, 0); print('skin', skin.round())
old = [q for q in e.parts if nm(q) in ('CW_Jaw', 'CW_Neck', 'CW_NeckFill')]; Wq = np.concatenate([R(q['P']) for q in old]); Wj, Ww = np.concatenate([q['J'] for q in old]), np.concatenate([q['W'] for q in old]); gone = old + [q for q in e.parts if nm(q) == 'CW_Collar_Inner']; e.parts = [q for q in e.parts if not any(q is o for o in gone)]
Rj = g([0, 10, 20, 30, 40, 50, 60, 70, 90, 180], [9.6, 9.5, 9.0, 8.3, 7.1, 5.8, 5.3, 5.1, 4.7, 4.2]); Yj = g([0, 10, 20, 30, 40, 50, 60, 70, 90, 180], [-4.15, -3.85, -3.0, -2.25, -1.8, -1.5, -1.2, -1.0, -1.0, -1.0])
for q in [q for q in e.parts if nm(q) in ('CW_New_hair', 'CW_FaceSheet') and not q['K']]:
    _, c, k = look(q); r = RR(c); m = (k.max(1) > 100) & (c[:, 1] < -2.2) & (c[:, 1] > -14) & (r < np.interp(TH(c), A, Rj) - .35) & (c[:, 2] > -3); print(nm(q), 'bits inside the neck', m.sum()); q['T'] = q['T'][~m]
_, cs, _ = look(sh); r = RR(cs); t = TH(cs); m = (cs[:, 1] > np.interp(t, A, ytop) - 1.1) & (r < np.interp(t, A, rout) - .45) | (cs[:, 1] > np.interp(t, A, ytop) - .1) | (np.abs(t) > 64); print('ragged collar edge', m.sum()); sh['T'] = sh['T'][~m]
def surface(rings, name, tex, wp, wj, ww, soft):   # rings: (radius, height) for every angle, outside facing out
    n = len(A); V = np.concatenate([np.stack([r_ * np.sin(np.radians(A)), y_, Z0 + r_ * np.cos(np.radians(A))], 1) for r_, y_ in rings]); F = []
    for i in range(len(rings) - 1):
        for k_ in range(n - 1): a = i * n + k_; F += [[a, a + n, a + 1], [a + 1, a + n, a + n + 1]]
    F = np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V); [np.add.at(N, F[:, a], fn) for a in range(3)]; s = (np.arange(len(V)) % n == 0) | (np.arange(len(V)) % n == n - 1); N[np.arange(0, len(V), n)] += N[np.arange(n - 1, len(V), n)]; N[np.arange(n - 1, len(V), n)] = N[np.arange(0, len(V), n)]
    out = np.stack([np.sin(np.radians(A)), 0 * A, np.cos(np.radians(A))], 1); out = np.tile(out, (len(rings), 1)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    if name == 'CW_Neck' and (N * out).sum(1).mean() < 0: N, F = -N, F[:, ::-1]
    N[:, 1] *= soft; N = N + out * (.6 if soft < 1 else 0); N /= np.linalg.norm(N, axis=1, keepdims=True)
    U = np.stack([np.tile(np.linspace(0, 1, n), len(rings)), np.repeat(np.linspace(.01, .99, len(rings)), n)], 1); d, i = cKDTree(wp).query(V, k=6); w = 1 / (d + .1); J = np.zeros((len(V), 4), int); Wt = np.zeros((len(V), 4))
    for v in range(len(V)):   # joints blended from what was there, so it bends the way the old pieces did
        z = {}
        for a, b in zip(i[v], w[v]):
            for jj, x in zip(wj[a], ww[a]): z[jj] = z.get(jj, 0) + x * b
        z = sorted(z.items(), key=lambda q: -q[1])[:4]; tt = sum(x for _, x in z)
        for a, (jj, x) in enumerate(z): J[v, a], Wt[v, a] = jj, x / tt
    e.j['materials'].append(dict(name=name, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=e.addpic(tex.clip(0, 255).astype(np.uint8), 96)), metallicFactor=0, roughnessFactor=.75)))
    e.parts.append(dict(P=V * cm @ B + O, T=F, N=N @ B, U=U.astype(np.float32), G=None, C=None, J=J, W=Wt, mat=len(e.j['materials']) - 1, node=None, mesh=None, name=name, names=None, skin=0, K=[]))
# ---- neck: from under the jaw in a soft curve to the throat, then straight down into the collar
rg = [(Rj - .9, Yj + g([0, 25, 45, 60, 90, 180], [1.6, 2.2, 3.2, 4.2, 4.5, 4.5])), (Rj - .35, Yj + g([0, 25, 45, 60, 90, 180], [.7, 1.1, 1.8, 2.4, 2.4, 2.4]))]; Yj = Yj + g([0, 12, 25, 45, 60, 180], [0, .1, .35, .5, .4, 0]); bend = np.minimum(Yj - 1.1, -3.2 + 0 * A); bend = np.where(aa < 45, np.minimum(bend, Yj - 1.7), bend); bend = gf(bend, 3, mode='wrap')
for t_ in np.linspace(0, 1, 12): rg.append(((1 - t_) ** 2 * Rj + 2 * t_ * (1 - t_) * (neckR + (Rj - neckR) * .22) + t_ ** 2 * neckR, (1 - t_) ** 2 * Yj + 2 * t_ * (1 - t_) * (bend * .75 + Yj * .25) + t_ ** 2 * (bend - .9)))
for t_ in np.linspace(.12, 1, 8): rg.append((neckR + 0 * A, (bend - .9) * (1 - t_) - 12 * t_))
v = np.linspace(0, 1, 256)[:, None, None]; shade = 1 - .13 * np.exp(-((v - .42) / .2) ** 2) - .05 * np.clip((v - .5) / .3, 0, 1); surface(rg, 'CW_Neck', np.tile(skin[None, None], (256, 64, 1)) * shade * [1 - 0, 1, 1], Wq, Wj, Ww, .35)
# ---- collar rim: up the outside, rounded over, down the inside
white = np.median(ks[ks.min(1) > 200], 0); rin = rout - .5; dn = g([0, 52, 64, 180], [1.9, 1.9, 5.5, 5.5]); cr = [(rout - g([0, 52, 64, 180], [.28, .28, .02, .02]), ytop - dn), (rout - .02, ytop - 1.2), (rout + .02, ytop - .5), (rout, ytop - .18), (rout - .08, ytop - .04), (rout - .22, ytop + .02), (rout - .36, ytop - .04), (rin, ytop - .2), (rin - .02, ytop - 1.), (rin - .02, ytop - 2.6)]
surface(cr[::-1], 'CW_Shirt', np.tile(white[None, None], (64, 64, 1)) * np.interp(np.linspace(0, 1, 64), [0, .25, .5, 1], [.80, .9, 1, 1])[:, None, None], PS[lit], sh['J'][lit], sh['W'][lit], 1.)
# ---- the lapels' inner edge: a narrow rolled strip in the jacket's own black over the line where shirt and lapel poked through each other
co = by('CW_Collar'); Pc = R(co['P']); solid = [by('CW_New_body'), co, sh]; pts = np.concatenate([np.concatenate([R(q['P'])[q['T']].mean(1), R(q['P'])[np.unique(q['T'])]]) for q in solid]); pts = pts[(pts[:, 2] > 2) & (pts[:, 1] > -30) & (pts[:, 1] < -3)]
V, F, N = [], [], []; ny, nx = 40, 7
for sd in (1, -1):
    ys = np.linspace(-8.2, -25.5, ny); xi = np.interp(-ys, [8.2, 11, 13, 16, 20, 25.5], [6.0, 5.55, 5.35, 5.1, 4.95, 4.85]); wd = np.interp(-ys, [8.2, 11, 18, 25.5], [.12, 1.05, 1.0, .12]); D = []
    for y, x in zip(ys, xi): m = (np.abs(pts[:, 1] - y) < .7) & (np.abs(pts[:, 0] * sd - x - .5) < .75); D.append(np.percentile(pts[m, 2], 93) if m.sum() > 3 else np.nan)
    D = np.array(D); ok = np.isfinite(D); D = gf(np.interp(ys[::-1], ys[ok][::-1], D[ok][::-1])[::-1], 2.5); SL = np.gradient(D, ys); o = len(V)
    for y, x, w_, d, sl in zip(ys, xi, wd, D, SL):
        for t_ in np.linspace(0, 1, nx): h_ = np.sin(np.pi * np.clip(t_ * .85 + .05, 0, 1)) ** .6; V.append([sd * (x + w_ * t_), y, d - .30 + .55 * h_ - .55 * t_ * w_]); q_ = np.array([sd * (-.75 + 1.1 * t_), -sl, 1.]); N.append(q_ / np.linalg.norm(q_))
    for a in range(ny - 1):
        for b in range(nx - 1): i = o + a * nx + b; f_ = [[i, i + nx, i + 1], [i + 1, i + nx, i + nx + 1]]; F += f_ if sd > 0 else [z[::-1] for z in f_]
V, F, N = np.array(V), np.array(F), np.array(N); lt = np.unique(co['T']); _, i = cKDTree(Pc[lt]).query(V)
e.parts.append(dict(P=V * cm @ B + O, T=F, N=N @ B, U=None if co['U'] is None else co['U'][lt][i], G=None, C=None if co.get('C') is None else co['C'][lt][i], J=co['J'][lt][i], W=co['W'][lt][i], mat=co['mat'], node=None, mesh=None, name='CW_Lapel_Edge', names=None, skin=0, K=[])); e.save(dst)
