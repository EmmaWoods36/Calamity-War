"""What was under the hair (Dec 30 2026): now that the locks part, backs that were only ever covered are seen.   clean_back.py who file.glb
Diastre: hair paint off his skin, belt closed. Esther: smudges off the coat, belt goes round. Shinichi: the jacket closed at the back. Rose: old clump of hair off the cape."""
import sys, re, copy, numpy as np, cv2; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
who, f = sys.argv[1:3]; e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); L = lambda p: (p - O) @ B.T / cm; nm = lambda q: str(e.j['materials'][q['mat']].get('name') or ''); hj = [i for i, k in enumerate(e.jn) if re.search('SM_Hair|HairVolume', k)]
if any(nm(q).startswith('CW_Back') for q in e.parts): sys.exit('done before')
def colour(q):
    im = e.pic(q['mat']); fc = np.array((e.j['materials'][q['mat']].get('pbrMetallicRoughness', {}).get('baseColorFactor') or [1, 1, 1, 1])[:3])[::-1] ** (1 / 2.2)
    if im is None or q['U'] is None: return np.tile(fc * 255, (len(q['P']), 1))
    u = q['U'] % 1; return cv2.blur(im, (3, 3))[(u[:, 1] * (im.shape[0] - 1)).astype(int), (u[:, 0] * (im.shape[1] - 1)).astype(int)] * fc
arms = set(e.under('LeftForeArm')) | set(e.under('RightForeArm')) | set(e.under('LeftHand')) | set(e.under('RightHand')); body = [q for q in e.parts if q['J'] is not None and nm(q) != 'CW_Face' and (e.share(q, hj) < .02).sum() > 200]
if who == 'rose':
    n = 0
    for q in body:
        c = colour(q); p = L(q['P'])[q['T']].mean(1); g = (c[:, 1] > c[:, 0] * 1.15) & (c[:, 1] > c[:, 2] * 1.7); s = e.share(q, hj); bad = (g[q['T']].sum(1) >= 2) & (s[q['T']].max(1) < .3) & (p[:, 1] < -24) & (p[:, 2] < 2); n += bad.sum(); q['T'] = q['T'][~bad]
    print('old hair off the cape', n, 'triangles'); e.save(f); sys.exit()
X0, X1, Y0, Y1 = dict(diastre=(-20, 20, -76, -9), esther=(-19, 19, -55, -2), shinichi=(-13, 13, -84, -50))[who]; PAD = 0; Z = 1024; W = Z; H = int(Z * (Y1 - Y0) / (X1 - X0)); px = lambda x, y: ((x - X0) / (X1 - X0) * (W - 1), (Y1 - y) / (Y1 - Y0) * (H - 1))
img = np.zeros((H, W, 3)); zb = np.full((H, W), 1e9); take = {}
for q in body:
    p = L(q['P']); T = q['T']; n = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); vn = L(q['N'] * cm + O) if q['N'] is not None else None; fz = vn[T].mean(1)[:, 2] if vn is not None else n[:, 2]; c = p[T]; ok = (fz < -.12) & (e.share(q, hj)[T].max(1) < .02) & (e.share(q, arms)[T].max(1) < .1) & (c[..., 0].min(1) > X0 - PAD) & (c[..., 0].max(1) < X1 + PAD) & (c[..., 1].min(1) > Y0 - PAD) & (c[..., 1].max(1) < Y1 + PAD) & (c[..., 2].mean(1) < L(e.pos('Spine1'))[2] + 3)
    if ok.sum() < 3: continue
    take[id(q)] = ok; pt = np.unique(T[ok]); hw = np.isin(q['J'][pt], hj); q['W'][pt] = np.where(hw, 0, q['W'][pt]); q['W'][pt] /= np.maximum(q['W'][pt].sum(1, keepdims=True), 1e-6); pic = e.pic(q['mat']); fc = np.array((e.j['materials'][q['mat']].get('pbrMetallicRoughness', {}).get('baseColorFactor') or [1, 1, 1, 1])[:3])[::-1] ** (1 / 2.2)
    for t in T[ok]:
        x, y = px(p[t, 0], p[t, 1]); x0, x1, y0, y1 = int(max(0, x.min() - 1)), int(min(W - 1, x.max() + 2)), int(max(0, y.min() - 1)), int(min(H - 1, y.max() + 2)); d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-6: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; g = 1 - a - b; m = (a > -.03) & (b > -.03) & (g > -.03); z = a * p[t[0], 2] + b * p[t[1], 2] + g * p[t[2], 2]; m &= z < zb[gy, gx]
        if not m.any(): continue
        zb[gy[m], gx[m]] = z[m]
        if pic is None or q['U'] is None: img[gy[m], gx[m]] = fc * 255
        else: u = np.clip(a[m], 0, 1)[:, None] * q['U'][t[0]] + np.clip(b[m], 0, 1)[:, None] * q['U'][t[1]] + np.clip(g[m], 0, 1)[:, None] * q['U'][t[2]]; u %= 1; img[gy[m], gx[m]] = pic[(u[:, 1] * (pic.shape[0] - 1)).astype(int), (u[:, 0] * (pic.shape[1] - 1)).astype(int)][:, :3] * fc
have = zb < 1e8; b_, g_, r_ = img[..., 0], img[..., 1], img[..., 2]; XX, YY = np.meshgrid(np.linspace(X0, X1, W), np.linspace(Y1, Y0, H)); blur = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s); lum = img.mean(2); cv2.imwrite(f'/tmp/back_{who}_0.jpg', img.astype(np.uint8))
def fill(im, good, s0=8):   # from the good places outwards, smoothly
    out = np.zeros_like(im, np.float32); w = np.zeros(good.shape, np.float32); s = s0
    while s < 700:
        g = blur(good, s); v = np.stack([blur(im[..., i] * good, s) for i in range(3)], -1) / np.maximum(g, 1e-6)[..., None]; m = np.clip(g * 4, 0, 1) * (1 - w); out += v * m[..., None]; w += m; s *= 1.8
    return out / np.maximum(w, 1e-6)[..., None]
line = lambda d, w: np.exp(-(d / w) ** 2)
if who == 'diastre':
    skin = have & (r_ > 120) & (g_ > 50) & (g_ > b_ * 1.2) & (r_ < g_ * 3.2); skin = cv2.erode(skin.astype(np.uint8), np.ones((9, 9))) > 0; pants = have & (lum < 60) & (r_ < g_ * 1.6 + 12) & (YY < -44); tone = np.median(img[skin], 0); base = .45 * fill(img, skin, 14) + .55 * tone
    belt = -50.5; ax = np.abs(XX); ft = lambda a, b, t: np.clip((t - a) / 4, 0, 1) * np.clip((b - t) / 4, 0, 1); sh = 1 - .24 * line(XX, .9 + .03 * (YY + 50).clip(0)) - .16 * line(ax - 8.2 - .10 * (YY + 30) - .02 * (YY + 24) ** 2, 1.5) * ft(-34, -14, YY) - .15 * line(YY + 34.5 - .06 * (ax - 8) ** 2 * (ax > 8) + .25 * (8 - ax).clip(0), 1.6) * ft(2, 17, ax) - .13 * line(ax - 5.4 + .10 * (YY + 34), 1.3) * ft(-56, -34, YY) - .16 * np.clip((ax - 11) / 8, 0, 1) + .10 * line(ax - 10.5, 3.2) * line(YY + 24, 5) + .09 * line(ax - 2.9, 1.3) * ft(-54, -22, YY) + .06 * line(ax - 10, 3) * line(YY + 41, 6); new = base * blur(sh, 7)[..., None]; dark = np.median(img[pants], 0) if pants.sum() > 50 else np.array([28, 25, 24]); w = blur(YY < belt, 1.2)[..., None]; new = new * (1 - w) + dark * w * (1 - .35 * line(YY - belt + 2.6, .25)[..., None]); og = blur(cv2.erode((pants & (YY < belt - 4)).astype(np.uint8), np.ones((7, 7))), 2)[..., None]; new = new * (1 - og) + np.where(have[..., None], img, new) * og; edge = 0
elif who == 'esther':
    ref = np.percentile(lum[have], 88); white = np.median(img[have & (lum > ref * .93)], 0); print('coat', white.round()); ax = np.abs(XX); sh = 1 - .10 * line(XX, .35) - .10 * line(YY + 19 + .02 * XX ** 2, .3) - .07 * line(ax - 5.5 - .06 * (YY + 40), .4) * (YY < -19) - .07 * np.clip((ax - 8) / 8, 0, 1); new = white * blur(sh, 2)[..., None]; gold = have & (r_ > 80) & (r_ > b_ * 1.45) & (ax > 9.5); black = have & (lum < 60) & (YY < -42) & (r_ < b_ + 18); yb = YY[black]; top, bot = (np.percentile(yb, 93), np.percentile(yb, 7)) if len(yb) else (-45, -48); print('belt', top.round(1), bot.round(1))
    bw = blur((YY < top) & (YY > bot), 1.2)[..., None]; new = new * (1 - bw) + np.array([34, 26, 28]) * bw; rim = (line(YY - top, .22) + line(YY - bot, .22))[..., None].clip(0, 1) * .8; new = new * (1 - rim) + np.array([80, 165, 205]) * rim; gm = blur(gold, 1.5)[..., None]; new = new * (1 - gm) + img * gm
else:
    ok = have & (lum < 95) & (lum > 14); new = fill(img, ok, 10); new = new * (1 - .22 * line(XX, .3)[..., None])

if who == 'esther': tk = blur((YY > -11) & have & ~((r_ > g_ * 2) & (lum < 110)), 1.5)[..., None]; new = new * (1 - tk) + np.where(have[..., None], img, new) * tk
edge = np.minimum.reduce([(XX - X0), (X1 - XX), (YY - Y0), (Y1 - YY)]); k = np.clip(edge / 1.5, 0, 1) if who != 'shinichi' else np.clip(edge / 3, 0, 1); good0 = have & (skin | pants if who == 'diastre' else (lum > ref * .8) if who == 'esther' else have); keep = blur(good0 * (1 - k), 2)[..., None]; new = new * (1 - keep) + np.where(have[..., None], img, new) * keep; new = np.clip(new, 0, 255).astype(np.uint8); cv2.imwrite(f'/tmp/back_{who}_1.jpg', new)
big = max(body, key=lambda q: len(q['P'])); mt = copy.deepcopy(e.j['materials'][big['mat']]); mt['name'] = 'CW_Back'; [mt.pop(z, None) for z in ('normalTexture', 'occlusionTexture', 'emissiveTexture', 'emissiveFactor')]; mt['pbrMetallicRoughness'] = dict(baseColorTexture=dict(index=e.addpic(new, 94)), metallicFactor=0, roughnessFactor=.75); mt['doubleSided'] = True; e.j['materials'].append(mt); M = len(e.j['materials']) - 1; UV = lambda p: np.c_[(p[:, 0] - X0) / (X1 - X0), (Y1 - p[:, 1]) / (Y1 - Y0)].astype(np.float32); cover = []
if who != 'shinichi':   # the back takes the new picture
    for q in list(body):
        if id(q) in take: ok = take[id(q)]; n = {z: (v.copy() if isinstance(v, np.ndarray) else copy.copy(v)) for z, v in q.items()}; n['T'] = q['T'][ok]; n['mat'] = M; n['G'] = n['C'] = n['names'] = None; n['K'] = []; n['U'] = UV(L(q['P'])); q['T'] = q['T'][~ok]; e.parts.append(n)
# a sheet just under it closes the holes
R = dict(diastre=(-13, 13, -73, -38), esther=(-11, 11, -50, -14), shinichi=(-11, 11, -82, -54))[who]; pts, js, ws = [], [], []
for q in body:
    if id(q) in take: v = np.unique((q['T'] if who == 'shinichi' else np.zeros((0, 3), int)).ravel()) if False else np.unique(np.r_[q['T'].ravel()]); 
src = [(q, take[id(q)]) for q in body if id(q) in take]
yy, xx = np.where(have); sel = np.random.default_rng(1).choice(len(yy), min(6000, len(yy)), replace=False); ring = np.c_[XX[yy[sel], xx[sel]], YY[yy[sel], xx[sel]], zb[yy[sel], xx[sel]]]; med = RBFInterpolator(ring[:900, :2], ring[:900, 2], smoothing=30, neighbors=60)(ring[:, :2]); ring = ring[np.abs(ring[:, 2] - med) < 2.5]; n, m = 26, 22; gy, gx = np.meshgrid(np.linspace(R[3], R[2], n), np.linspace(R[0], R[1], m), indexing='ij'); gz = RBFInterpolator(ring[:, :2], ring[:, 2], smoothing=8, neighbors=70)(np.c_[gx.ravel(), gy.ravel()]) + .55; P = np.c_[gx.ravel(), gy.ravel(), gz]; I = np.arange(n * m).reshape(n, m); a, b, c, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); F = np.r_[np.c_[a, b, c], np.c_[b, d, c]]; kk = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
if kk[:, 2].mean() > 0: F = F[:, ::-1]; kk = -kk
N = np.zeros_like(P); [np.add.at(N, F[:, i], kk) for i in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True); A = np.zeros((len(P), len(e.jn))); bp, bj, bw = [], [], []
for q in e.parts:
    if q['J'] is None or nm(q) == 'CW_Face': continue
    v = np.unique(q['T']); p = L(q['P'][v]); s = e.share(q, hj)[v]; h = (s < .02) & (p[:, 2] < L(e.pos('Spine1'))[2] + 2) & (p[:, 0] > X0) & (p[:, 0] < X1) & (p[:, 1] > Y0 - 3) & (p[:, 1] < Y1 + 3) & (e.share(q, arms)[v] < .1); bp.append(p[h]); bj.append(q['J'][v][h][:, :4]); bw.append(q['W'][v][h][:, :4])
bp, bj, bw = map(np.concatenate, (bp, bj, bw)); dd, ii = cKDTree(bp).query(P, 24)
for h in range(24): [np.add.at(A, (np.arange(len(P)), bj[ii[:, h], v]), bw[ii[:, h], v] / (dd[:, h] + 1) ** 2) for v in range(4)]
o = np.argsort(-A, 1)[:, :4]; w4 = np.take_along_axis(A, o, 1); w4 /= w4.sum(1, keepdims=True); q = {z: None for z in big}; q.update(P=(P * cm) @ B + O, N=N @ B, U=UV(P), T=F, J=o, W=w4, K=[], names=None, mat=M, node=big['node'], mesh=big['mesh'], name=big['name'], skin=big['skin']); e.parts.append(q); print(who, 'back triangles', {i: int(v.sum()) for i, v in enumerate(take.values())}); e.save(f)
