"""Amber: "she had a cute face. I literally remade her because the face was cute." Baburu's own face back: the picture on the face of the model she made is laid on the game model as it is.
Nothing is redrawn and no point moves. Only: the crack lines between its pieces are filled from both sides, skin is brought to the brown of her body, hair that was
painted skin color is green again, the hoops are gold.   own_face.py original.glb game.glb out.glb [scale]"""
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from tidy_cut import raster; from facelib import Glb
from scipy.spatial import cKDTree; from scipy import ndimage as nd
src, game, dst = sys.argv[1:4]; o, e = Ed(src), Ed(game); ho, hg = o.pos('Head'), e.pos('Head'); nm = lambda q: e.j['materials'][q['mat']]['name']; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
q = o.parts[0]; tex = o.pic(q['mat']); S = tex.shape[0]; P = q['P'] - ho; T = q['T']; body = next(x for x in e.parts if nm(x) == 'CW_Body'); sheets = [x for x in e.parts if nm(x) == 'CW_FaceSheet']; hairs = [x for x in e.parts if nm(x) == 'CW_Hair']; G = lambda x: x['P'] - hg
# 1. her face from straight in front, 2048 across, drawn from her own picture
W = 2048; big = max(sheets, key=lambda x: len(x['P'])); FP = np.vstack([G(x) for x in sheets]); U = np.vstack([x['U'] for x in sheets]).astype(float); ok = np.arange(len(FP)) >= 0
for _ in range(6): ax_ = np.linalg.lstsq(np.c_[FP, np.ones(len(FP))][ok], U[ok], rcond=None)[0]; er = np.abs(np.c_[FP, np.ones(len(FP))] @ ax_ - U).max(1); ok = er < max(np.median(er) * 3, 1e-4)
print('sheet fit: ', ok.mean().round(3), er[ok].max())
uv = (np.c_[P, np.ones(len(P))] @ ax_) * W; use = (P[T][:, :, 1].min(1) > -.06) & (P[T][:, :, 1].max(1) < .13) & (np.abs(P[T][:, :, 0]).max(1) < .12) & (P[T][:, :, 2].max(1) > 0); z = np.full((W, W), -9., np.float32); pic = np.zeros((W, W, 3), np.float32); tid = -np.ones((W, W), int); tf = cv2.GaussianBlur(tex, (0, 0), .4).astype(np.float32)
for k in np.where(use)[0]:
    a = uv[T[k]]; x0, y0 = np.maximum(np.floor(a.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(a.max(0)).astype(int) + 1, W)
    if x1 <= x0 or y1 <= y0: continue
    X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (a[1, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (a[1, 1] - a[0, 1])
    if abs(d) < 1e-9: continue
    b = ((X - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (Y - a[0, 1])) / d; c = ((a[1, 0] - a[0, 0]) * (Y - a[0, 1]) - (X - a[0, 0]) * (a[1, 1] - a[0, 1])) / d; m = (b >= -1e-4) & (c >= -1e-4) & (b + c <= 1.0001)
    if not m.any(): continue
    w = np.stack([1 - b - c, b, c], -1); zz = w @ P[T[k], 2]; m &= zz > z[y0:y1, x0:x1]; t = (w @ q['U'][T[k]]) * S - .5; s_ = cv2.remap(tf, t[..., 0].astype(np.float32), t[..., 1].astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); z[y0:y1, x0:x1][m] = zz[m]; pic[y0:y1, x0:x1][m] = s_.reshape(*m.shape, 3)[m]; tid[y0:y1, x0:x1][m] = k
cover = np.zeros((W, W), np.uint8)
for x in sheets: [cv2.fillConvexPoly(cover, np.round(x['U'][t] * W).astype(np.int32), 1) for t in x['T']]
# 2. crack lines: where one looks past the front surface, plus the color bled along each piece's edge
front = nd.grey_closing(z, (27, 27)); crack = (z < front - .0012); crack = cv2.dilate(crack.astype(np.uint8), np.ones((9, 9), np.uint8)); np.save('/tmp/own.npy', dict(pic=pic, crack=crack, cover=cover, z=z), allow_pickle=True)
face = cv2.inpaint(np.clip(pic, 0, 255).astype(np.uint8), crack, 5, cv2.INPAINT_NS); cv2.imwrite('/tmp/own_a.png', np.clip(pic, 0, 255).astype(np.uint8)); cv2.imwrite('/tmp/own_b.png', face); cv2.imwrite('/tmp/own_c.png', cover * 255)
# the pale lines where two pieces met: only on plain skin
hsv = lambda x: cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
h = hsv(face); lum = face.astype(np.float32) @ np.array([.11, .59, .3], np.float32); soft = cv2.medianBlur(face, 61).astype(np.float32); sl = soft @ np.array([.11, .59, .3], np.float32); hs_ = hsv(soft); plainz = (hs_[..., 0] > 6) & (hs_[..., 0] < 17) & (hs_[..., 1] > 90) & (hs_[..., 1] < 190) & (hs_[..., 2] > 130); yy_, xx_ = np.mgrid[:W, :W]; xyz = lambda x, y: (np.array([x, y, .07, 1]) @ ax_) * W
feat = np.zeros((W, W), np.uint8)
for x0, x1, y0, y1 in ((.004, .045, .022, .052), (-.045, -.004, .022, .052), (-.018, .018, -.004, .011), (-.012, .012, .008, .03)): a_, b_ = xyz(x0, y0), xyz(x1, y1); cv2.rectangle(feat, tuple(np.int32(np.minimum(a_, b_))), tuple(np.int32(np.maximum(a_, b_))), 1, -1)
line = (np.abs(lum - sl) > 3) & plainz & (feat == 0); line = cv2.dilate(line.astype(np.uint8), np.ones((19, 19), np.uint8)); m = cv2.GaussianBlur((line & (1 - feat)).astype(np.float32), (0, 0), 5)[..., None]; face = face * (1 - m) + cv2.GaussianBlur(soft, (0, 0), 6) * m
# the forehead, one even skin (brows and lashes are darker than it, so they stay)
fs = cv2.resize(cv2.medianBlur(cv2.resize(face, (512, 512), interpolation=cv2.INTER_AREA).astype(np.uint8), 41), (W, W), interpolation=cv2.INTER_CUBIC).astype(np.float32); fs = cv2.GaussianBlur(fs, (0, 0), 12); lf = face @ np.array([.11, .59, .3], np.float32); lfs = fs @ np.array([.11, .59, .3], np.float32); yb = xyz(0, .046)[1]; hf = hsv(face); dark = cv2.dilate(((lf < lfs - 14) | (hf[..., 0] > 18) | (hf[..., 0] < 5)).astype(np.uint8), np.ones((15, 15), np.uint8)); m = ((yy_ < yb) & (dark == 0)).astype(np.float32); m = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 6)[..., None]; face = face * (1 - m) + fs * m
# 3. the brown of her body, and the green of her hair, by the same gentle multiply (lights and darks stay hers)
bi = e.pic(body['mat']); Bs = bi.shape[0]; bl = G(body); pick = lambda im, u: im[np.clip((u[:, 1] % 1 * im.shape[0]).astype(int), 0, im.shape[0] - 1), np.clip((u[:, 0] % 1 * im.shape[1]).astype(int), 0, im.shape[1] - 1)].astype(np.float32)
nk = (bl[:, 1] > -.08) & (bl[:, 1] < -.03) & (bl[:, 2] > 0) & (np.abs(bl[:, 0]) < .04); bc = pick(bi, body['U'][nk]); hb = cv2.cvtColor(bc[None].astype(np.uint8), cv2.COLOR_BGR2HSV)[0]; tone = np.median(bc[(hb[:, 0] > 5) & (hb[:, 0] < 16) & (hb[:, 1] < 190)], 0)
tone = tone * 1.07; med = np.median(face[plainz & (cover > 0) & (feat == 0)], 0); lh = e.pic(hairs[0]['mat']); lm = np.median(pick(lh, hairs[0]['U']), 0); th = hsv(tex); gm = np.median(tex[(th[..., 0] > 30) & (th[..., 0] < 70) & (th[..., 1] > 60)].astype(np.float32), 0); print('skin', med[::-1].round(), '->', tone[::-1].round(), 'hair', gm[::-1].round(), '->', lm[::-1].round())
def retone(im, keep=None):
    im = im.astype(np.float32); h = hsv(im); w = ss(2, 6, h[..., 0]) * (1 - ss(19, 26, h[..., 0])) * ss(60, 95, h[..., 1]); g = ss(24, 31, h[..., 0]) * (1 - ss(85, 100, h[..., 0])) * ss(35, 60, h[..., 1])
    if keep is not None: g = g * (1 - keep); w = w * 1.
    w, g = w[..., None].astype(np.float32), g[..., None].astype(np.float32); return np.clip(im * (1 - w - g).clip(0) + im * (tone / med).astype(np.float32) * w + im * (lm / gm).astype(np.float32) * g, 0, 255)
eyes = np.zeros((W, W), np.float32)
for x0, x1 in ((.002, .046), (-.046, -.002)): a_, b_ = xyz(x0, .024), xyz(x1, .046); cv2.rectangle(eyes, tuple(np.int32(np.minimum(a_, b_))), tuple(np.int32(np.maximum(a_, b_))), 1., -1)
new = retone(face, cv2.GaussianBlur(eyes, (0, 0), 6))
# 4. the sides of her head: each spot takes the color her model has there
yy, xx, tr, w = raster(body, Bs); pos = (bl[body['T'][tr]] * w[..., None]).sum(1); Bn = (body['N'][body['T'][tr]] * w[..., None]).sum(1); hd = (e.share(body, e.under('Head')) > .3)[body['T'][tr]].all(1) & (np.hypot(pos[:, 0], pos[:, 2] - .01) < .09) & (pos[:, 1] > -.03)
bt = np.array([(3, 1, 1), (1, 3, 1), (1, 1, 3), (2, 2, 1), (2, 1, 2), (1, 2, 2), (5 / 3, 5 / 3, 5 / 3)]) / 5; cen = P[T]; nearh = (cen[:, :, 1].mean(1) > -.05) & (np.hypot(cen[:, :, 0].mean(1), cen[:, :, 2].mean(1)) < .13); Q = np.einsum('kj,njc->nkc', bt, cen[nearh]).reshape(-1, 3); QU = np.einsum('kj,njc->nkc', bt, q['U'][T[nearh]]).reshape(-1, 2); QN = np.repeat(np.cross(cen[nearh][:, 1] - cen[nearh][:, 0], cen[nearh][:, 2] - cen[nearh][:, 0]), 7, 0); QN /= np.maximum(np.linalg.norm(QN, axis=1, keepdims=True), 1e-12)
qc = retone(pick(cv2.GaussianBlur(tex, (0, 0), 1.2), QU)[None])[0]; dd, ii = cKDTree(np.c_[Q, QN * .004]).query(np.c_[pos[hd], Bn[hd] * .004], k=9); col = np.median(qc[ii], 1); im = bi.copy(); 
dh = cKDTree(np.vstack([G(x) for x in hairs])).query(pos[hd])[0]; top = np.maximum(ss(.050, .058, pos[hd][:, 1]) * (1 - ss(.005, .011, dh)), ss(.064, .069, pos[hd][:, 1])); col = col * (1 - top[:, None]) + lm * 1.15 * top[:, None]   # hair, not scalp, where the locks sit on it
im[yy[hd], xx[hd]] = col; e.im.append(b''); e.im.pop()
sm = im.copy(); own = np.zeros((Bs, Bs), np.uint8); own[yy[hd], xx[hd]] = 1; full = np.zeros((Bs, Bs), np.uint8); full[yy, xx] = 1; ring = cv2.dilate(own, np.ones((5, 5), np.uint8)) & (1 - full); im = cv2.inpaint(im, ring, 2, cv2.INPAINT_TELEA)
e.j['materials'][body['mat']]['pbrMetallicRoughness']['baseColorTexture']['index'] = e.addpic(im, 94)
# every brown fleck in the hair and at the hairline is hair green (Amber: "Some brown specs in her hair that should be green")
gl = lm @ [.11, .59, .3]
def greens(im, k): l = im.astype(np.float32) @ np.array([.11, .59, .3], np.float32); return im * (1 - k[..., None]) + (lm * 1.12) * np.clip(l / gl, .45, 1.9)[..., None] ** .8 * k[..., None]
for x in hairs:
    hi = e.pic(x['mat'])
    if hi is None: continue
    hh = hsv(hi); kk = np.clip((hh[..., 0] < 33) | (hh[..., 0] > 100), 0, 1).astype(np.float32); kk = np.clip(cv2.GaussianBlur(cv2.dilate(kk, np.ones((5, 5), np.uint8)), (0, 0), 1.5), 0, 1); print('brown in hair', round(float(kk.mean()), 3)); e.j['materials'][x['mat']]['pbrMetallicRoughness']['baseColorTexture']['index'] = e.addpic(np.clip(greens(hi, kk), 0, 255).astype(np.uint8), 93)
sy, sx, st_, sw = raster(big, W); sp3 = (G(big)[big['T'][st_]] * sw[..., None]).sum(1); d3 = cKDTree(np.vstack([G(x) for x in hairs])).query(sp3)[0]; km = np.zeros((W, W), np.float32); km[sy, sx] = np.maximum(ss(.065, .069, sp3[:, 1]), ss(.052, .058, sp3[:, 1]) * (1 - ss(.003, .007, d3))); km = cv2.GaussianBlur(cv2.dilate(km, np.ones((5, 5), np.uint8)), (0, 0), 3); new = greens(new, km)
t_new = e.addpic(np.clip(new, 0, 255).astype(np.uint8), 95)
for x in e.parts:
    if nm(x) == 'CW_FaceSheet': e.j['materials'][x['mat']]['pbrMetallicRoughness']['baseColorTexture']['index'] = t_new
c_ = bl[body['T']].mean(1); a_ = np.abs(c_[:, 0]); el = np.hypot((a_ - .0393) / .0085, (c_[:, 1] - .0005) / .0135); hoop = (e.share(body, e.under('Head')) > .3)[body['T']].all(1) & (c_[:, 2] > .0045) & (c_[:, 2] < .027) & (a_ > .029) & (a_ < .052) & (c_[:, 1] > -.017) & (c_[:, 1] < .0085) & (el > .68); v_ = bl[body['T']]; va = np.abs(v_[:, :, 0]); ve = np.hypot((va - .0393) / .0085, (v_[:, :, 1] - .0005) / .0135); hoop &= (ve > .62).all(1) & (ve < 1.32).all(1) & (v_[:, :, 1] < .0125).all(1) & ((v_[:, :, 2] > .003) & (v_[:, :, 2] < .0275)).all(1) & ~((np.abs(c_[:, 0]) < .0345) & (c_[:, 1] > .002))
g = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in body.items()}; g['T'] = body['T'][hoop]; body['T'] = body['T'][~hoop]; g['G'] = None; g['U'] = np.zeros_like(g['U']); g['K'] = []; g['name'] = 'CW_Hoops'; g['node'] = None; g['mesh'] = None
e.j['materials'].append(dict(name='CW_Hoops', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=e.addpic(np.full((16, 16, 3), (52, 158, 224), np.uint8), 100)), metallicFactor=0, roughnessFactor=.4))); g['mat'] = len(e.j['materials']) - 1; e.parts.append(g); print('hoop triangles', int(hoop.sum())); e.save(dst)
