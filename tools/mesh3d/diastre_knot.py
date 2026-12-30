"""Diastre's broken spike (Amber circled it, Dec 30 2026).   diastre_knot.py file.glb   (after whole_spikes.py)
Right of the middle of his back a spike ended in a torn stump over a bar of hair that joined three locks: a knot when he stands, pulled apart when they swing.
The patch now moves with one strand, whole spikes lie over the stump, and skin colour that got into the hair is red again."""
import sys, re, copy, numpy as np, cv2; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
f = sys.argv[1]; e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); L = lambda p: (p - O) @ B.T / cm; nm = lambda q: str(e.j['materials'][q['mat']].get('name') or ''); ss = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1))
if any(nm(q) == 'CW_Spikes' for q in e.parts): sys.exit('done before')
hj = [i for i, k in enumerate(e.jn) if re.search('SM_Hair|HairVolume', k)]; ch = {}
for i, k in enumerate(e.jn):
    m = re.match(r'SM_Hair_TrueLoc_(\d+)_(\d+)$', k)
    if m: ch.setdefault(int(m[1]), []).append((int(m[2]), i))
ch = {a: [i for _, i in sorted(v)] for a, v in ch.items()}; hair = [q for q in e.parts if q['J'] is not None and nm(q) in ('body', 'CW_Hair_Under') and e.share(q, hj).max() > .3]
def full(q, v): A = np.zeros((len(v), len(e.jn))); [np.add.at(A, (np.arange(len(v)), q['J'][v, c]), q['W'][v, c]) for c in range(4)]; return A
def put(q, v, A): j = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, j, 1); q['J'][v] = j; q['W'][v] = w / w.sum(1, keepdims=True)
def tie(P, c):
    js = ch[c]; t = e.nodes[e.joints[js[-1]]]['extras']['cwLocTail']; ln = np.array([L(e.W[i][:3, 3]) for i in js] + [L((e.W[js[-1]] @ np.r_[t, 1])[:3])]); best = np.full(len(P), 1e9); par = np.zeros(len(P))
    for i in range(len(ln) - 1): d = ln[i + 1] - ln[i]; s = np.clip(((P - ln[i]) @ d) / (d @ d), 0, 1); r = np.linalg.norm(P - ln[i] - s[:, None] * d, axis=1); m = r < best; best[m] = r[m]; par[m] = i + s[m]
    k = len(js); i = np.minimum(par.astype(int), k - 1); u = par - i; lo = np.where((u < .5) & (i > 0), .5 - u, 0); hi = np.where((u >= .5) & (i < k - 1), u - .5, 0); A = np.zeros((len(P), len(e.jn))); r = np.arange(len(P)); js = np.array(js); A[r, js[i]] += 1 - lo - hi; A[r, js[np.maximum(i - 1, 0)]] += lo; A[r, js[np.minimum(i + 1, k - 1)]] += hi; return A
# ---- one strand for the patch
bx = lambda p, m: ss((p[:, 0] + 23) / m) * ss((-6.0 - p[:, 0]) / (m * .3)) * ss((-4 - p[:, 1]) / 6) * ss((p[:, 1] + 36) / 14); tot = np.zeros(len(e.jn)); outer = cKDTree(np.concatenate([L(q['P'])[e.share(q, hj) > .5] for q in hair])); shell = [q for q in hair if len(q['P']) != 9840]
for q in shell: p = L(q['P']); v = np.where((bx(p, 3) > .6) & (p[:, 2] < -8) & (e.share(q, hj) > .5))[0]; tot += full(q, v).sum(0) if len(v) else 0
c = max(ch, key=lambda a: tot[ch[a]].sum()); print('strand', c, {a: int(tot[ch[a]].sum()) for a in ch if tot[ch[a]].sum() > 20})
for q in shell:
    p = L(q['P']); r = bx(p, 3.5); v = np.where((r > .01) & (p[:, 2] < -8) & (e.share(q, hj) > .4))[0]
    if len(v): A = full(q, v); put(q, v, A * (1 - r[v, None]) + tie(p[v], c) * r[v, None]); print('   tied', len(v))
k_ = 0   # the skin of hair between this patch and the lock beside it: let go, it only stretched
for q in shell:
    T = q['T']; ct = L(q['P'])[T].mean(1); z = (ct[:, 0] < -2) & (ct[:, 0] > -23) & (ct[:, 1] < -7) & (ct[:, 1] > -34) & (ct[:, 2] < -8) & (e.share(q, hj)[T].min(1) > .4); t = np.where(z)[0]
    if not len(t): continue
    A = full(q, T[t].ravel()).reshape(len(t), 3, -1); d = np.max([np.abs(A[:, a] - A[:, b]).sum(1) / 2 for a, b in ((0, 1), (1, 2), (2, 0))], 0); g = np.ones(len(T), bool); g[t[d > .30]] = False; q['T'] = T[g]; k_ += int((~g).sum())
    T = q['T']; _, w = np.unique(L(q['P']).round(2), axis=0, return_inverse=True); w = w.ravel()[T]; nn = w.max() + 1; _, lb = connected_components(coo_matrix((np.ones(len(w) * 2), (np.r_[w[:, 0], w[:, 1]], np.r_[w[:, 1], w[:, 2]])), (nn, nn)), False); sz = np.bincount(lb[w[:, 0]]); ct = L(q['P'])[T].mean(1); crumb = (sz[lb[w[:, 0]]] < 24) & (ct[:, 0] < 0) & (ct[:, 0] > -26) & (ct[:, 1] < -5) & (ct[:, 1] > -40) & (ct[:, 2] < -8); q['T'] = T[~crumb]; k_ += int(crumb.sum())
print('   let go', k_)
# ---- skin colour in the hair
n = 0; ref = None
for q in shell:
    pic = e.pic(q['mat']).astype(float); at = lambda u: pic[((u[:, 1] % 1) * (pic.shape[0] - 1)).astype(int), ((u[:, 0] % 1) * (pic.shape[1] - 1)).astype(int)]; T = q['T']; h = (e.share(q, hj) > .3)[T].all(1); bad = np.zeros(len(T), bool)
    for w in ([1 / 3] * 3, [.6, .2, .2], [.2, .6, .2], [.2, .2, .6], [.45, .45, .1], [.1, .45, .45], [.45, .1, .45], [.8, .1, .1], [.1, .8, .1], [.1, .1, .8]): x = at((q['U'][T] * np.array(w)[None, :, None]).sum(1)); bad |= (x[:, 1] > 70) & (x[:, 1] > x[:, 2] * .42)
    bad &= h; good = h & ~bad; ct = L(q['P'])[T].mean(1)
    if not bad.any(): continue
    x = at(q['U'][T].mean(1)); good &= (x[:, 2] > 70) & (x[:, 1] < 40); g = np.where(good)[0]; j = g[cKDTree(ct[g]).query(ct[bad])[1]]; b = np.where(bad)[0]; base = len(q['P']); vi = T[b].ravel(); uv = q['U'][T[j]]; uv = uv.mean(1, keepdims=True) * .75 + uv * .25
    for z in ('P', 'N', 'G', 'C', 'J', 'W'):
        if q.get(z) is not None: q[z] = np.r_[q[z], q[z][vi]]
    q['U'] = np.r_[q['U'], uv.reshape(-1, 2).astype(q['U'].dtype)]; q['K'] = [(np.r_[a, a[vi]], None if k is None else np.r_[k, k[vi]]) for a, k in q['K']]; q['T'] = T.copy(); q['T'][b] = np.arange(len(vi)).reshape(-1, 3) + base; n += len(b)
print('   specks painted', n)
# ---- whole spikes over the stump
rng = np.random.default_rng(5); body = shell[0]; pic = e.pic(body['mat']).astype(float); u = body['U'] % 1; col = cv2.blur(pic, (3, 3))[(u[:, 1] * (pic.shape[0] - 1)).astype(int), (u[:, 0] * (pic.shape[1] - 1)).astype(int)]; hv = (e.share(body, hj) > .7) & (L(body['P'])[:, 2] < -5) & (col[:, 1] < 60); lo, md, hi = (np.percentile(col[hv], x, axis=0) for x in (7, 55, 97)); Z = 512; yy, xx = np.mgrid[0:Z, 0:Z] / Z
s = (xx * 2 - 1); v = .50 + sum(a * np.cos(s * w + rng.uniform(0, 6) + .9 * np.sin(yy * k + w)) for a, w, k in ((.13, 9, 3), (.10, 17, 4), (.07, 29, 2.5), (.05, 47, 3))) + .22 * np.exp(-((s + .1) / .35) ** 2) - .42 * np.abs(s) ** 2.4; v = np.clip(v, 0, 1)[..., None]; tex = np.where(v < .5, lo + (md - lo) * v * 2, md + (hi - md) * (v - .5) * 2)
mt = copy.deepcopy(e.j['materials'][body['mat']]); mt['name'] = 'CW_Spikes'; [mt.pop(z, None) for z in ('normalTexture', 'occlusionTexture', 'emissiveTexture')]; mt['pbrMetallicRoughness'].pop('metallicRoughnessTexture', None); mt['pbrMetallicRoughness'].update(baseColorTexture=dict(index=e.addpic((tex * 1.12).clip(0, 255).astype(np.uint8), 93)), metallicFactor=0, roughnessFactor=.6); e.j['materials'].append(mt)
sp = np.concatenate([L(q['P'])[(e.share(q, hj) > .5)] for q in shell]); sp = sp[sp[:, 2] < -5]
def skin(x, y, r=2.2): m = np.hypot(sp[:, 0] - x, sp[:, 1] - y) < r; return np.percentile(sp[m, 2], 8) if m.sum() > 3 else np.nan
paths = [([(-6.6, 7), (-8.0, 0), (-9.8, -8), (-12.2, -15), (-13.8, -22), (-13.6, -29), (-11.4, -36)], 3.0), ([(-10.5, 3), (-13.5, -5), (-17.4, -12.5), (-20.8, -19), (-22.0, -26), (-20.6, -35)], 2.9)]; P, N, U, F, A = [], [], [], [], []; o = 0; M, K = 22, 10
for q_, w_ in paths:
    q_ = np.array(q_, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q_, axis=0), axis=1))]; t = np.linspace(0, 1, M); from_ = lambda i: np.interp(t * d[-1], d, q_[:, i]); x, y = from_(0), from_(1)
    for _ in range(4): x[1:-1] = (x[:-2] + 2 * x[1:-1] + x[2:]) / 4; y[1:-1] = (y[:-2] + 2 * y[1:-1] + y[2:]) / 4
    z = np.array([skin(a, b) for a, b in zip(x, y)]); z = np.interp(t, t[~np.isnan(z)], z[~np.isnan(z)]); zt = z.copy()
    for _ in range(6): zt[1:-1] = np.minimum(zt[1:-1], (zt[:-2] + zt[2:]) / 2)
    z = zt - .5; z += 5.5 * (1 - ss(t / .30)); wd = w_ * np.clip(t / .30 + .25, 0, 1) * (1 - ss((t - .35) / .65)) ** .8 + .02; c3 = np.c_[x, y, z]; tg = np.gradient(c3, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); out = np.array([0, 0, -1.]) - tg * (tg @ np.array([0, 0, -1.]))[:, None]; out /= np.linalg.norm(out, axis=1, keepdims=True); sd = np.cross(tg, out)
    for i in range(M):
        for k in range(K): a = 2 * np.pi * k / (K - 1); P.append(c3[i] + sd[i] * np.sin(a) * wd[i] + out[i] * np.cos(a) * wd[i] * .55); r = sd[i] * np.sin(a) * .55 + out[i] * np.cos(a); N.append(r / np.linalg.norm(r)); s_ = k / (K - 1); U.append((.5 + .48 * np.sin(a) * (1 if np.cos(a) >= 0 else .96), .02 + .96 * t[i]))
    I = np.arange(M * K).reshape(M, K) + o; a, b, g, h = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); F += [np.c_[a, b, g], np.c_[b, h, g]]; o += M * K
P, N, U, F = np.array(P), np.array(N), np.array(U, np.float32), np.concatenate(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fl = (g * N[F[:, 0]]).sum(1) < 0; F[fl] = F[fl][:, ::-1]
A = tie(P, c); bp, bw = [], []
for q in shell: v = np.where((e.share(q, hj) > .4) & (np.abs(L(q['P'])[:, 0] + 12) < 12) & (L(q['P'])[:, 2] < -5))[0]; bp.append(L(q['P'][v])); bw.append(full(q, v))
bp, bw = np.concatenate(bp), np.concatenate(bw); dd, ii = cKDTree(bp).query(P, 8); near = bw[ii].mean(1); tt = np.tile(np.repeat(np.linspace(0, 1, M), K), len(paths)); k = (1 - ss((tt - .05) / .4))[:, None]; A = A * (1 - k) + near * k; q = {z: None for z in body}; q.update(P=(P * cm) @ B + O, N=N @ B, U=U, T=F, J=np.zeros((len(P), 4), int), W=np.zeros((len(P), 4)), K=[], names=None, mat=len(e.j['materials']) - 1, node=body['node'], mesh=body['mesh'], name=body['name'], skin=body['skin']); put(q, np.arange(len(P)), A); e.parts.append(q); e.save(f)
