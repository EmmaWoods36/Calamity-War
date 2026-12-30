"""Nikki has a back (Dec 30 2026). Her model had none under the hair: hair and top were one piece, open behind. Now that her hair swings free it needs one.   nikki_back.py file.glb
Laid just under the edges that are there, shaped from them, in her own skin and top colours; the shoulder straps of the front meet in it."""
import sys, re, copy, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
import cv2; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
f = sys.argv[1]; e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); L = lambda p: (p - O) @ B.T / cm; nm = lambda q: str(e.j['materials'][q['mat']].get('name') or '')
if any(nm(q) == 'CW_Back' for q in e.parts): sys.exit('has one')
hair = [i for i, k in enumerate(e.jn) if re.search('SM_Hair|HairVolume', k)]; q = max((q for q in e.parts if nm(q) == 'body'), key=lambda q: len(q['P'])); p = L(q['P']); s = e.share(q, hair); im = cv2.blur(e.pic(q['mat']), (5, 5)); u = q['U'] % 1; col = im[(u[:, 1] * (im.shape[0] - 1)).astype(int), (u[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float); red = (col[:, 2] > col[:, 1] * 2.1) & (col[:, 2] < 110); T = q['T']
arm = e.share(q, e.under('LeftForeArm') + e.under('RightForeArm') if isinstance(e.under('LeftForeArm'), list) else set(e.under('LeftForeArm')) | set(e.under('RightForeArm')))
# hair scraps left on the shoulders and sides: they belonged to the old, stuck hair
c = p[T].mean(1); scrap = ((red[T].sum(1) >= 2) | red[T].any(1) & (p[T].mean(1)[:, 2] < 3)) & (s[T].max(1) < .5) & (c[:, 1] > -48) & (c[:, 1] < 4) & (c[:, 2] < 6); q['T'] = T[~scrap]; T = q['T']
C = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); C /= np.maximum(np.linalg.norm(C, axis=1, keepdims=True), 1e-9); c = p[T].mean(1); ok = (s[T].max(1) < .02) & (arm[T].max(1) < .1) & (C[:, 2] < -.15) & (c[:, 1] > -62) & (c[:, 1] < -1) & (np.abs(c[:, 0]) < 19) & ~(red[T].any(1))
ring = c[ok]; ring = ring[np.unique((ring / 1.5).round(), axis=0, return_index=True)[1]]; sp = {k: L(e.pos(k)) for k in ('Neck', 'Spine2', 'Spine1', 'Spine')}; print({k: v.round() for k, v in sp.items()}, 'scraps', int(scrap.sum()), 'edge points', len(ring))
keep = ring[:, 2] < np.interp(ring[:, 1], [sp['Spine']  [1], sp['Neck'][1]], [sp['Spine'][2], sp['Neck'][2]]) + 2; ring = ring[keep]
mid = np.array([[x, y, z - d + abs(x) * .10] for (y, z, d) in [(sp['Neck'][1] - 5, sp['Neck'][2], 6.5), (sp['Spine2'][1], sp['Spine2'][2], 10.5), (sp['Spine1'][1], sp['Spine1'][2], 10.5)] for x in (-6, 0, 6)])
R = RBFInterpolator(np.r_[ring, mid][:, :2], np.r_[ring, mid][:, 2], smoothing=6, kernel='thin_plate_spline', neighbors=80)
n, m = 44, 34; y = np.linspace(-4, -48, n); all_ = p[(s < .02) & (arm < .1) & (np.abs(p[:, 0]) < 19)]
half = np.array([np.clip(np.percentile(np.abs(all_[np.abs(all_[:, 1] - v) < 2, 0]), 96), 5, 16) if (np.abs(all_[:, 1] - v) < 2).sum() > 8 else 15 for v in y]); half = np.minimum(half, np.interp(y, [-48, -38, -30, -22, -18, -16, -13, -4], [11.5, 13.5, 15.2, 15.2, 12.5, 8, 4.6, 4.2])); half = cv2.GaussianBlur(half[:, None], (1, 9), 0)[:, 0]
gx = np.linspace(-1, 1, m)[None] * half[:, None]; gy = np.repeat(y[:, None], m, 1); gz = R(np.c_[gx.ravel(), gy.ravel()]).reshape(n, m) + .5; print('depth at the middle', gz[::6, m // 2].round(1))
P = np.c_[gx.ravel(), gy.ravel(), gz.ravel()]; I = np.arange(n * m).reshape(n, m); a, b, c_, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); F = np.r_[np.c_[a, b, c_], np.c_[b, d, c_]]
N = np.zeros_like(P); k = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
if k[:, 2].mean() > 0: F = F[:, ::-1]; k = -k
for i in range(3): np.add.at(N, F[:, i], k)
N /= np.linalg.norm(N, axis=1, keepdims=True)
# colours: her skin above, the top below, straps up to the shoulders
w_ = (s < .02) & (arm < .1); br = col.sum(1); skin = np.median(col[w_ & (br > 240) & (col[:, 2] > 120) & (np.abs(p[:, 0]) < 12) & (p[:, 1] > -22) & (p[:, 1] < -8)], 0); top = np.median(col[w_ & (br < 160) & ~red & (p[:, 1] < -28) & (p[:, 1] > -50)], 0); print('skin', skin.round(), 'top', top.round()); Z = 512; tx = np.zeros((Z, Z, 3)); X, Y = np.meshgrid(np.linspace(-1, 1, Z), np.linspace(-4, -48, Z)); X = X * np.interp(Y[:, 0], y[::-1], half[::-1])[:, None]
cut = -22 + .035 * X ** 2; strap = np.abs(np.abs(X) - np.interp(Y, [-24, -6], [7.5, 9.5])) < 1.9; dark = (Y < cut) | strap & (Y > -26); g = cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 1.6)[..., None]; line = cv2.GaussianBlur((np.abs(cut - Y - .7) < .22).astype(np.float32), (0, 0), 1)[..., None]; furrow = np.exp(-(X / 1.1) ** 2)[..., None] * .10
tx = skin * (1 - furrow) * (1 - g) + top * (1 - furrow) * g; tx = tx * (1 - .35 * line * g); mt = copy.deepcopy(e.j['materials'][q['mat']]); mt['name'] = 'CW_Back'; [mt.pop(z, None) for z in ('normalTexture', 'occlusionTexture', 'emissiveTexture')]; mt['pbrMetallicRoughness'].pop('metallicRoughnessTexture', None); mt['pbrMetallicRoughness'].update(baseColorTexture=dict(index=e.addpic(np.clip(tx, 0, 255).astype(np.uint8), 94)), metallicFactor=0, roughnessFactor=.85); mt['doubleSided'] = True; e.j['materials'].append(mt)
# moves with the body around it
src = np.where((s < .02) & (arm < .1) & (p[:, 1] < 0) & (p[:, 1] > -60) & (np.abs(p[:, 0]) < 19) & (e.share(q, {e.k('Head')}) < .3))[0]; dd, ii = cKDTree(p[src] * [1, 1, .5]).query(P * [1, 1, .5], 40); J = np.zeros((len(P), len(e.jn)))
for h in range(40):
    for v in range(q['J'].shape[1]): np.add.at(J, (np.arange(len(P)), q['J'][src[ii[:, h]], v]), q['W'][src[ii[:, h]], v] / (dd[:, h] + 2) ** 2)
J = J.reshape(n, m, -1)
for _ in range(30): J[1:-1, 1:-1] = .25 * (J[:-2, 1:-1] + J[2:, 1:-1] + J[1:-1, :-2] + J[1:-1, 2:])
J = J.reshape(n * m, -1); o = np.argsort(-J, 1)[:, :4]; W = np.take_along_axis(J, o, 1); W /= W.sum(1, keepdims=True); uv = np.c_[np.tile(np.linspace(0, 1, m), n), np.repeat(np.linspace(0, 1, n), m)].astype(np.float32)
new = {k_: None for k_ in q}; new.update(P=(P * cm) @ B + O, N=N @ B, U=uv, T=F, J=o, W=W, K=[], names=None, mat=len(e.j['materials']) - 1, node=q['node'], mesh=q['mesh'], name=q['name'], skin=q['skin']); e.parts.append(new); e.save(f)
