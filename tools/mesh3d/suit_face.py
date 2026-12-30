"""Moving face for a head whose face is part of the model (Diastre's suit): nothing is repainted and the resting face stays exactly as it was made.
Adds shape keys that bend his own brows, cheeks and grin, and two eyelids that sit folded away until he blinks or is hit.   suit_face.py in.glb out.glb"""
import sys, numpy as np, cv2; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter1d
CUT = 3.
NAMES = ['eyeBlink', 'jawOpen', 'smile', 'angry', 'pain', 'surprised']
sm = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1)); bell = lambda q: np.exp(-q * q)
def main(src, dst):
    e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); nm = lambda q: e.j['materials'][q['mat']]['name']
    h = next(q for q in e.parts if nm(q) == 'CW_SlickHead'); P = (h['P'] - O) @ B.T / cm; im = e.pic(h['mat']); H_, W_ = im.shape[:2]
    # his face from straight ahead: colour and depth, .06 cm cells
    c = .06; x0, y0 = -10., -12.; W, H = int(20 / c), int(26 / c); ALL = []; Z = np.full((H, W), -99., np.float32); C = np.zeros((H, W, 3), np.float32)
    N = np.cross(P[h['T'][:, 1]] - P[h['T'][:, 0]], P[h['T'][:, 2]] - P[h['T'][:, 0]])
    for t in h['T'][(P[h['T']][..., 2].mean(1) > 5) & (N[:, 2] > 0)]:
        a = P[t]; u_ = h['U'][t]; n = int(np.ptp(a[:, :2], axis=0).max() / c * 1.7) + 3; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); s = u + v <= 1; w = np.stack([1 - u[s] - v[s], u[s], v[s]], 1); p = w @ a; q = (w @ u_) % 1
        i, j = ((p[:, 1] - y0) / c).astype(int), ((p[:, 0] - x0) / c).astype(int); o = (i >= 0) & (i < H) & (j >= 0) & (j < W); i, j, p, q = i[o], j[o], p[o], q[o]; cc = im[np.minimum((q[:, 1] * H_).astype(int), H_ - 1), np.minimum((q[:, 0] * W_).astype(int), W_ - 1)].astype(float); ALL.append(np.c_[p, cc]); b = p[:, 2] > Z[i, j]; Z[i[b], j[b]] = p[b, 2]; C[i[b], j[b]] = im[np.minimum((q[b, 1] * H_).astype(int), H_ - 1), np.minimum((q[b, 0] * W_).astype(int), W_ - 1)]
    cv2.imwrite('/tmp/suitface.png', C[::-1]); lo, hi = C.min(-1), C.max(-1); white = ((lo > 125) & (hi - lo < 75)).astype(np.uint8); yy = lambda i: y0 + (i + .5) * c; xx = lambda j: x0 + (j + .5) * c
    eyes = []
    for s in (1, -1):
        m = white.copy(); m[:, (np.arange(W) * c + x0) * s < 1.2] = 0; m[:int((4 - y0) / c)] = 0; m[int((9.5 - y0) / c):] = 0; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 45), np.uint8)); k, L, S, _ = cv2.connectedComponentsWithStats(m); m = L == 1 + S[1:, 4].argmax(); J = np.where(m.sum(0) > 2)[0]; top = np.array([np.where(m[:, j])[0].max() for j in J]); bot = np.array([np.where(m[:, j])[0].min() for j in J]); eyes.append((xx(J), gaussian_filter1d(yy(top), 5), gaussian_filter1d(yy(bot), 5))); print('eye', s, xx(J[[0, -1]]).round(1), yy(bot.min()).round(1), yy(top.max()).round(1))
    m = white.copy(); m[int((1.5 - y0) / c):] = 0; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); k, L, S, _ = cv2.connectedComponentsWithStats(m); m = L == 1 + S[1:, 4].argmax(); J = np.where(m.sum(0) > 2)[0]; mt = np.array([yy(np.where(m[:, j])[0].max()) for j in J]); mb = np.array([yy(np.where(m[:, j])[0].min()) for j in J]); mt, mb = gaussian_filter1d(mt, 6), gaussian_filter1d(mb, 6); X = xx(J); mx = (X[-1] - X[0]) / 2; mc = (X[-1] + X[0]) / 2; print('mouth', X[[0, -1]].round(1), 'top', mt.min().round(1), mt.max().round(1), 'bottom', mb.min().round(1))
    Zf = Z.copy(); ok = Zf > -50; ii, jj = np.where(ok); st = 7; dep = LinearNDInterpolator(np.stack([xx(jj[::st]), yy(ii[::st])], 1), Zf[ii[::st], jj[::st]])
    front = sm((P[:, 2] - 5) / 5); x, y = P[:, 0], P[:, 1]; ax = np.abs(x); sx = np.sign(x)
    T_, B_ = np.interp(x, X, mt), np.interp(x, X, mb); mid = (T_ + B_) / 2; t = np.clip(np.abs(x - mc) / mx, 0, 1.4); curve = np.minimum(t, 1.1) ** 2
    near = bell(np.maximum(t - 1, 0) * mx / 1.8) * np.where(y > T_, bell((y - T_) / 1.7), np.where(y < B_, bell((B_ - y) / 2.4), 1)); low = sm((mid - y) / np.maximum((T_ - B_) * .5, .4) * .8 + .1) * bell(np.maximum(t - .9, 0) * mx / 2)   # 1 on the lower teeth and the chin
    jaw = np.where(y < mid, low, 0); U = np.zeros(len(P)); D_ = np.zeros(len(P))
    for ex, et, eb in eyes:
        s = np.sign(ex.mean()); w = sm((x * s + .3) / .8); U += w * np.interp(x, ex, et); D_ += w * np.interp(x, ex, eb)
    eyeX = bell(np.maximum(np.abs(ax - 4.6) - 2.4, 0) / 1.1); brow = np.where(y > U, sm((y - U + .25) / .5) * bell(np.maximum(y - U - 1.9, 0) / 1.5), 0) * bell(np.maximum(np.abs(ax - 4.2) - 3.2, 0) / 1.4); inner, outer = brow * sm((5.2 - ax) / 3.2), brow * sm((ax - 3.6) / 3)
    lowlid = np.where(y < D_ + .1, bell(np.maximum(D_ - y, 0) / 1.5), sm((U - y) / np.maximum(U - D_, .3))) * eyeX * (y < U)
    K = dict(eyeBlink=(0 * x, 0 * x), jawOpen=(0 * x, -1.7 * jaw), smile=(sx * near * .55 * t, near * (.75 * curve - .15 * (1 - curve)) - .9 * jaw + .38 * lowlid + .35 * outer), angry=(-sx * .22 * inner + sx * near * .12 * t, -.34 * inner + .22 * outer + .26 * lowlid - near * .35 * curve - .25 * jaw),
        pain=(-sx * .30 * inner - sx * near * .75 * t, .75 * inner - .55 * outer + .55 * lowlid + near * (1.5 * (1 - curve) - 3.1 * curve) - .3 * jaw), surprised=(-sx * near * 1.6 * t, 1.1 * brow - .3 * lowlid - 1.9 * jaw - near * .5 * curve))
    z0 = dep(np.stack([x, y], 1)); h['K'] = []
    for n in NAMES:
        dx, dy = K[n][0] * front, K[n][1] * front; z1 = dep(np.stack([x + dx, y + dy], 1)); dz = np.where(np.isfinite(z1) & np.isfinite(z0) & (np.abs(z0 - P[:, 2]) < 1.2), z1 - z0, 0); dz = np.where(np.hypot(dx, dy) < 1e-5, 0, np.clip(dz, -1.5, 1.5)); print(n, 'largest move', np.hypot(dx, dy).max().round(2), 'cm'); h['K'].append((np.stack([dx, dy, dz], 1) * cm @ B, None))
    h['names'] = NAMES
    b_ = next(q for q in e.parts if nm(q) == 'CW_Body'); Q = (b_['P'] - O) @ B.T / cm; ct = Q[b_['T']].mean(1); bi = e.pic(b_['mat']); u_ = b_['U'][b_['T']].mean(1) % 1; k_ = bi[np.minimum((u_[:, 1] * bi.shape[0]).astype(int), bi.shape[0] - 1), np.minimum((u_[:, 0] * bi.shape[1]).astype(int), bi.shape[1] - 1)].astype(float)
    scrap = (k_[:, 2] - k_[:, 0] > 45) & (k_[:, 2] > 90) & (ct[:, 1] > -14) & (ct[:, 2] > CUT); print('neck scraps', scrap.sum()); b_['T'] = b_['T'][~scrap]
    # ---- lids: his own skin colour from right around the eye, a dark lash edge
    nx, nf = 22, 10; Vr, Vs, Uv, Nn, Tr = [], [], [], [], []; tw = 256; tex = np.zeros((tw, tw * 2, 3), np.float32)
    for k, (ex, et, eb) in enumerate(eyes):
        A_ = np.concatenate(ALL); sd = np.sign(ex.mean()); g_ = A_[(A_[:, 0] * sd > ex[[0, -1]].__abs__().min() - .5) & (A_[:, 0] * sd < 9) & (A_[:, 1] > eb.min() - .3) & (A_[:, 1] < et.max() + 2)]; wh = g_[(g_[:, 3:].min(1) > 125) & (np.ptp(g_[:, 3:], axis=1) < 75), :3]; wh = wh[np.abs(wh[:, 2] - np.median(wh[:, 2])) < 5]
        F_ = lambda p: np.stack([np.ones(len(p)), p[:, 0], p[:, 1], p[:, 0] ** 2, p[:, 0] * p[:, 1], p[:, 1] ** 2], 1); co = np.linalg.lstsq(F_(wh), wh[:, 2], rcond=None)[0]
        for _ in range(4): r_ = np.abs(F_(wh) @ co - wh[:, 2]); wh = wh[r_ < max(.35, np.percentile(r_, 90))]; co = np.linalg.lstsq(F_(wh), wh[:, 2], rcond=None)[0]
        eye = lambda p: F_(p) @ co; print('eye surface fit', np.abs(eye(wh) - wh[:, 2]).max().round(2), 'white', wh.min(0).round(1), wh.max(0).round(1))
        x_a, x_b = min(ex[0], wh[:, 0].min()), max(ex[-1], wh[:, 0].max()); xs = np.linspace(x_a - .22, x_b + .22, nx); tp = np.maximum(np.interp(xs, ex, et) + .12, [np.max(wh[np.abs(wh[:, 0] - v_) < 1.3, 1], initial=-99) + .3 for v_ in xs]); tp = gaussian_filter1d(tp, 1.5); bt = np.interp(xs, ex, eb) - .14; f = np.linspace(0, 1, nf)[:, None]; ys = tp + (bt - tp) * f; xg = np.tile(xs, (nf, 1)); shut = np.stack([xg, ys], -1).reshape(-1, 2); rest = np.stack([xg, np.tile(tp, (nf, 1)) + .05 * (1 - f)], -1).reshape(-1, 2)
        fr = np.nan_to_num(dep(shut), nan=-99); ev = eye(shut); below = shut[:, 1] < np.repeat(np.interp(xs, ex, eb)[None], nf, 0).ravel() + .15; zs = np.where(below, np.maximum(ev, np.minimum(fr, ev + 1.2)), ev) + .45; zr = eye(rest) - .25; Vs.append(np.c_[shut, zs]); Vr.append(np.c_[rest, zr]); Uv.append(np.stack([(k + np.tile(np.linspace(.02, .98, nx), nf)) / 2, np.repeat(np.linspace(.02, .98, nf), nx)], 1)); r, q = np.mgrid[0:nf - 1, 0:nx - 1]; i = (r * nx + q).ravel() + k * nx * nf; Tr += [np.stack([i, i + nx, i + 1], 1), np.stack([i + 1, i + nx, i + nx + 1], 1)]
        band = np.zeros((H, W), bool); JJ = ((ex - x0) / c).astype(int)
        for j, b_ in zip(JJ, eb): band[int((b_ - 1.6 - y0) / c):int((b_ - .7 - y0) / c), j] = True
        px = C[band & ok]; skin = np.median(px, 0); print('lid colour', skin.round()); tex[:, k * tw:(k + 1) * tw] = skin; v = np.linspace(0, 1, tw)[:, None, None]; tex[:, k * tw:(k + 1) * tw] *= (1 - .16 * bell((v - .0) / .22)) * (1 - .10 * bell((v - .35) / .05)); l = sm((v - .86) / .05); tex[:, k * tw:(k + 1) * tw] = tex[:, k * tw:(k + 1) * tw] * (1 - l) + np.array([18, 20, 30.]) * l
    Vr, Vs, Uv, Tr = np.concatenate(Vr), np.concatenate(Vs), np.concatenate(Uv), np.concatenate(Tr); n = np.cross(Vs[Tr[:, 1]] - Vs[Tr[:, 0]], Vs[Tr[:, 2]] - Vs[Tr[:, 0]]); Tr = Tr if n[:, 2].mean() > 0 else Tr[:, ::-1]; Nn = np.zeros_like(Vs)
    g = np.stack([(dep(Vs[:, :2] + [d, 0]) - dep(Vs[:, :2] - [d, 0])) / (2 * d) if a_ == 0 else (dep(Vs[:, :2] + [0, d]) - dep(Vs[:, :2] - [0, d])) / (2 * d) for a_ in (0, 1) for d in (.5,)], 1); Nn = np.c_[-np.nan_to_num(g), np.ones(len(Vs))]; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    e.j['materials'].append(dict(name='CW_Face', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=e.addpic(tex.clip(0, 255).astype(np.uint8))), metallicFactor=0, roughnessFactor=.85))); back = lambda p: p * cm @ B + O; mv = (Vs - Vr) * cm @ B; z = np.zeros_like(mv); J = np.zeros((len(Vr), 4), int); J[:, 0] = e.k('Head'); w = np.zeros((len(Vr), 4)); w[:, 0] = 1
    share = dict(eyeBlink=1, pain=.95, angry=.12, smile=0, jawOpen=0, surprised=0)
    e.parts.append(dict(P=back(Vr), T=Tr, N=Nn @ B, U=Uv.astype(np.float32), G=None, C=None, J=J, W=w, mat=len(e.j['materials']) - 1, node=None, mesh=None, name='CW_Lids', names=NAMES, skin=0, K=[(mv * share[k_], None) for k_ in NAMES])); e.save(dst)
main(*sys.argv[1:3])
