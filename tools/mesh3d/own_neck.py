"""Amber: "why can you not make either his neck straight or his collar straight?"  Because his neck, the underside of his jaw and his collar had been cut out and replaced by a tube.
Her own come back from the model she made: jaw, neck, shirt collar, tie knot, and the hair at the nape. own_neck.py (after finish_new.py shinichi)"""
import sys, numpy as np, cv2, xatlas, fast_simplification as fs
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from tidy_cut import raster; from scipy.spatial import cKDTree
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); G_ = 'assets/models3d/shinichi/shinichi_new.glb'
s = np.load('/tmp/shsrc.npz'); im = cv2.imread('/tmp/shsrc.png'); S = im.shape[0]; P = s['P'] + [0, .009, 0]; T, U, N = s['T'], s['U'].astype(float), s['N'].astype(float); c = P[T].mean(1); near = (c[:, 1] > 1.44) & (c[:, 1] < 1.74) & (np.hypot(c[:, 0], c[:, 2] - .01) < .14); T = T[near]; c = c[near]
e = Ed(G_); nm = lambda q: e.j['materials'][q['mat']]['name']; sheet = [q for q in e.parts if nm(q) == 'CW_FaceSheet']
col = cv2.GaussianBlur(im, (0, 0), 1.)[np.clip((U[T].mean(1)[:, 1] % 1 * S).astype(int), 0, S - 1), np.clip((U[T].mean(1)[:, 0] % 1 * S).astype(int), 0, S - 1)].astype(float); mn, mx = col.min(1), col.max(1); warm = col[:, 2] - col[:, 0]
x, y, z = c.T; ax = np.abs(x); skin = (warm > 22) & (mx > 95); white = ((mn > 105) | (mn > 58) & (y > 1.59) & (z > .0) & (ax < .075) & (mx - mn < 34)) & (warm <= 24); dark = ~skin & ~white
np.savez('/tmp/shdbg.npz', c=c, col=col); print('skin', skin.sum(), 'white', white.sum())
cut = 1.556; shirt = (white | dark & (ax < .034) & (y < 1.632)) & (z > .0) & (ax < .085) & (y > cut - .022) & (y < 1.68) & ((y > cut) | (ax < .055)); jaw = skin & (y > 1.56) & (y < 1.672) & (np.hypot(x, z - .02) < .105) & (z > -.05); nape = dark & (z < .01) & (y > 1.585) & (y < 1.715) & (np.hypot(x, z) < .115)
def grab(mask, goal, name, rough, wt, keep=1, hair=False):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    key = np.unique((P * 1e5).round().astype(int), axis=0, return_inverse=True)[1].ravel(); t = key[T[mask]]; u, iv = np.unique(t, return_inverse=True); t = iv.reshape(-1, 3); first = np.zeros(key.max() + 1, int); first[key] = np.arange(len(P)); p = P[first[u]]
    n, l = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(p),) * 2), directed=False); sz = np.bincount(l[t[:, 0]], minlength=n); t = t[sz[l[t[:, 0]]] > keep]; u, iv = np.unique(t, return_inverse=True); p, t = p[u], iv.reshape(-1, 3)
    if len(t) > goal: p, t = fs.simplify(p.astype(np.float32), t.astype(np.int32), target_count=goal, agg=2); p = p.astype(float); t = t.astype(int)
    vm, ix, uv = xatlas.parametrize(p.astype(np.float32), t.astype(np.uint32)); p = p[vm]; t = ix.astype(int); tr = cKDTree(P[np.unique(T)]); nn = N[np.unique(T)][tr.query(p, k=6)[1]].mean(1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    R = 1024; q = dict(P=p, T=t, U=uv.astype(np.float32)); yy, xx, k, w = raster(q, R); pos = (p[t[k]] * w[..., None]).sum(1); bt = np.array([(1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4)], float); bt /= bt.sum(1, keepdims=True); m_ = mask; Q = np.einsum('kj,njc->nkc', bt, P[T[m_]]).reshape(-1, 3); QU = np.einsum('kj,njc->nkc', bt, U[T[m_]]).reshape(-1, 2) % 1; qc = im[np.clip((QU[:, 1] * S).astype(int), 0, S - 1), np.clip((QU[:, 0] * S).astype(int), 0, S - 1)].astype(np.float32); d, i = cKDTree(Q).query(pos, k=4); wq = 1 / (d + 1e-4); C = (qc[i] * (wq / wq.sum(1, keepdims=True))[..., None]).sum(1)
    return p, t, nn, uv, (yy, xx, pos, C, R), wt(p)
def put(p, t, nn, uv, tx, W, name, rough):
    yy, xx, pos, C, R = tx; a = np.zeros((R, R, 3), np.uint8); m = np.zeros((R, R), np.uint8); a[yy, xx] = np.clip(C, 0, 255); m[yy, xx] = 1; a = cv2.inpaint(a, cv2.dilate(m, np.ones((9, 9), np.uint8)) & (1 - m), 3, cv2.INPAINT_TELEA); e.j['materials'].append(dict(name=name, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=e.addpic(a, 94)), metallicFactor=0, roughnessFactor=rough)))
    A = np.zeros((len(p), len(e.jn))); [A.__setitem__((slice(None), e.k(n)), v) for n, v in W.items()] if isinstance(W, dict) else A.__iadd__(W); J = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, J, 1); w /= w.sum(1, keepdims=True); e.parts.append(dict(P=p, T=t, N=nn, U=uv.astype(np.float32), G=None, C=None, J=J, W=w, K=[], mat=len(e.j['materials']) - 1, node=None, mesh=None, name=name, names=None, skin=0)); print(name, len(t))
# weights: the collar sits on the shoulders and gives a little with the neck; the jaw goes with the head
wc = lambda p: (lambda n: dict(Neck=n, Spine2=1 - n))(.35 * ss(1.575, 1.65, p[:, 1])); wj = lambda p: (lambda h: dict(Head=h, Neck=(1 - h) * .75, Spine2=(1 - h) * .25))(ss(1.600, 1.648, p[:, 1]))
hairq = next(q for q in e.parts if nm(q) == 'CW_New_hair'); ht = cKDTree(hairq['P'])
def wh(p):
    d, i = ht.query(p, k=4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); A = np.zeros((len(p), len(e.jn))); [np.add.at(A, (np.arange(len(p))[:, None], hairq['J'][i[:, k]]), hairq['W'][i[:, k]] * w[:, k:k + 1]) for k in range(4)]; return A
Js = grab(jaw, 5200, 'CW_Jaw', .75, wj, 200); Cs = grab(shirt, 6500, 'CW_Shirt', .9, wc, 40); Hs = grab(nape, 5000, 'CW_New_hair_nape2', .7, wh, 80)
p_, n_ = Cs[0], Cs[2]; p_ -= n_ * (.0022 * ss(cut + .012, cut - .004, p_[:, 1]))[:, None]   # tucked under the shirt of the suit where they overlap
p_, n_ = Js[0], Js[2]; p_ += n_ * (.0022 * ss(1.664, 1.654, p_[:, 1]))[:, None]   # in front of the skin left on the hair, not in the same place
# jaw color: brought to the painted face, and exactly it where the two meet
fp = np.vstack([q['P'] for q in sheet]); fu = np.vstack([q['U'] for q in sheet]); fi = e.pic(sheet[0]['mat']); F = fi.shape[0]; fc = fi[np.clip((fu[:, 1] * F).astype(int), 0, F - 1), np.clip((fu[:, 0] * fi.shape[1]).astype(int), 0, fi.shape[1] - 1)].astype(np.float32); lowf = (fp[:, 1] < fp[:, 1].min() + .05); ref = np.median(fc[lowf & (fc.min(1) > 90)], 0)
yy, xx, pos, C, R = Js[4]; up = pos[:, 1] > 1.645; k = ref / np.median(C[up], 0); print('jaw', np.median(C[up], 0)[::-1].round(), '->', ref[::-1].round()); C = C * k; sub = np.random.default_rng(1).permutation(len(pos))[:9000]; sp_ = pos[sub]; sc_ = C[sub]; t_ = cKDTree(sp_); sc_ = np.median(sc_[t_.query(sp_, k=120)[1]], 1); sc_ = sc_[t_.query(sp_, k=60)[1]].mean(1); C = sc_[t_.query(pos, k=6)[1]].mean(1); l = C @ [.11, .59, .3]; lr = ref @ [.11, .59, .3]; r_ = np.clip(l / lr, .84, 1.03); C = ref * r_[:, None]; m = ss(1.640, 1.662, pos[:, 1])[:, None]; C = C * (1 - m) + ref * m; Js[4] if 0 else None; Js = (*Js[:4], (yy, xx, pos, C, R), Js[5])
yy, xx, pos, C, R = Cs[4]; l = C.mean(1); w_ = ss(95, 150, l)[:, None]; C = C * (1 - w_) + (np.array([232, 230, 232.]) * np.clip(l / 205, .80, 1.03)[:, None]) * w_; Cs = (*Cs[:4], (yy, xx, pos, C, R), Cs[5])
# out: the tube, its bands, and what was left of the cut collar
e.parts = [q for q in e.parts if nm(q) != 'CW_ShirtBand']
for q in e.parts:   # a slimmer neck inside, so the gap between neck and collar never opens on nothing
    if nm(q) == 'CW_Neck': v = q['P']; v[:, 0] *= .94; v[:, 2] = .031 + (v[:, 2] - .031) * .88; v[:, 1] = 1.55 + (v[:, 1] - 1.55) * .72
body = next(q for q in e.parts if nm(q) == 'CW_New_body'); bi = cv2.medianBlur(e.pic(body['mat']), 3); B = bi.shape[0]; bu = body['U'][body['T']].mean(1); bc = bi[np.clip((bu[:, 1] % 1 * B).astype(int), 0, B - 1), np.clip((bu[:, 0] % 1 * B).astype(int), 0, B - 1)].astype(int); b = body['P'][body['T']].mean(1)
gone = (b[:, 1] > cut + .003) & (b[:, 1] < 1.70) & (np.abs(b[:, 0]) < .085) & (b[:, 2] > 0) & ((bc.min(1) > 90) | (np.abs(b[:, 0]) < .033)); body['T'] = body['T'][~gone]; print('old collar out', gone.sum())
hi = cv2.medianBlur(e.pic(hairq['mat']), 3); K = hi.shape[0]; hu = hairq['U'][hairq['T']].mean(1); hc = hi[np.clip((hu[:, 1] % 1 * K).astype(int), 0, K - 1), np.clip((hu[:, 0] % 1 * K).astype(int), 0, K - 1)].astype(int); h_ = hairq['P'][hairq['T']].mean(1); bad = (hc[:, 2] > 90) & (hc[:, 2] - hc[:, 0] > 14) & (h_[:, 1] < 1.655) & (h_[:, 1] > 1.54) & (np.hypot(h_[:, 0], h_[:, 2] - .02) < .1); hairq['T'] = hairq['T'][~bad]; print('skin scraps on hair', bad.sum())
for a, n, r in ((Js, 'CW_Jaw', .75), (Cs, 'CW_Shirt', .92), (Hs, 'CW_New_hair_n', .7)): put(*a, n, r)
e.save(G_)
