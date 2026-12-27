#!/usr/bin/env python3
"""Nico's eyes (Amber, Dec 27 2026: "Go ahead and touch up Nico"). His eye paint was torn along the texture seams, left and right did not match, and the lids were
narrower than the eyes. A thin patch lies over each eye with the skin healed and a clean eye painted from Aaron's art; the lids are cut to that eye. Head, nose and
brows are untouched.   nico_eyes.py in.glb out.glb mid dy"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
KEY = ('eyeBlink', 'jawOpen', 'smile', 'angry', 'pain', 'surprised'); bl = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
TOP = np.array([(66, 497), (84, 478), (112, 461), (150, 449), (190, 443), (224, 443), (250, 452)], float); LOW = np.array([(66, 497), (88, 511), (120, 521), (158, 524), (196, 518), (228, 500), (250, 452)], float); IRIS = (152, 477, 44)
def spline(P, n):
    for _ in range(4): P = np.vstack([P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 2), P[-1:]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, d[-1], n); return np.stack([np.interp(q, d, P[:, i]) for i in (0, 1)], 1)
def main(src, dst, mid, dy, lim=7):
    g = Glb(src); j = g.j; B = g.B; W = 900; k = W / (g.H * .62); org = g.head + g.up * g.H * .16; back = lambda S: org + ((S[:, :1] - W / 2) * g.rt + (W / 2 - S[:, 1:2]) * g.up + S[:, 2:3] * g.fwd) / k; V = g.view(W); col, zb, tid = g.draw(W)
    mi = next(i for i, m in enumerate(j['meshes']) if 'eyeBlink' in ((m.get('extras') or {}).get('targetNames') or [])); me = j['meshes'][mi]; names = me['extras']['targetNames']; pr = me['primitives'][0]; at = {n: g.acc(v) for n, v in pr['attributes'].items()}; S0 = V(at['POSITION'].astype(float)); D0 = {n: g.acc(pr['targets'][i]['POSITION']).astype(float) for i, n in enumerate(names)}; mt = j['materials'][pr['material']]
    lm = next(q for q in me['primitives'] if j['materials'][q['material']].get('name') == 'CW_Face')   # the old lids: folded for good
    lix = np.unique(g.acc(lm['indices'])); ar = {}
    for n in ('eyeBlink', 'pain'):
        ac = j['accessors'][lm['targets'][names.index(n)]['POSITION']]; bv = j['bufferViews'][ac['bufferView']]; ar[n] = np.ndarray((ac['count'], 3), np.float32, B, bv.get('byteOffset', 0) + ac.get('byteOffset', 0), (bv.get('byteStride', 0) or 12, 4))
    old = lix[np.abs(ar['eyeBlink'][lix]).max(1) > 1e-7]; oldl = lix[np.isin(lix, old) | ((S0[lix, 1] < 600) if len(S0) > lix.max() else False)]
    for n in ar: ar[n][oldl] = 0
    keep = np.ones(len(S0), bool); keep[oldl] = False; vis = keep & (np.abs(S0[:, 2] - zb[np.clip(S0[:, 1].astype(int), 0, W - 1), np.clip(S0[:, 0].astype(int), 0, W - 1)]) < 30); tree = cKDTree(S0[vis][:, :2]); iv = np.nonzero(vis)[0]
    top, low = spline(TOP + [0, dy], 60), spline(LOW + [0, dy], 60); ix, iy, ir = IRIS[0], IRIS[1] + dy, IRIS[2]; X0, X1, Y0, Y1 = 34, 292, int(405 + dy), int(556 + dy); sc = 3; ss = 2; TW, TH = (X1 - X0) * sc, (Y1 - Y0) * sc; tiles, lidt, geo, lg = [], [], [], []
    for s in (-1, 1):   # canonical x = distance from the middle of the face, outwards
        cx = np.arange(X0 * sc, X1 * sc) / sc + .5 / sc; cy = np.arange(Y0 * sc, Y1 * sc) / sc + .5 / sc; mx = (mid + s * cx)[None].repeat(TH, 0).astype(np.float32) - .5; my = cy[:, None].repeat(TW, 1).astype(np.float32) - .5
        im = cv2.remap(col, mx, my, cv2.INTER_LINEAR).astype(np.float32); z = cv2.remap(zb, mx, my, cv2.INTER_LINEAR)
        # ---- depth: a smooth sheet through the skin round the eye; brow and locks stand in front of it and stay there
        gx, gy = np.meshgrid((cx - 160) / 100, (cy - 480 - dy) / 60); M = np.stack([np.ones_like(gx), gx, gy, gx * gx, gy * gy, gx * gy, gx ** 3], -1); ok = (z > -1e7) & (np.abs(z - np.median(z)) < 120)
        for _ in range(8): w = np.linalg.lstsq(M[ok][::7], z[ok][::7], rcond=None)[0]; r = z - M @ w; ok = (z > -1e7) & (r < 7) & (r > -16)
        fit = M @ w; q_ = np.stack([(np.vstack([top + [0, 3], low[::-1] + [0, 6]])[:, 0] - X0) * sc, (np.vstack([top + [0, 3], low[::-1] + [0, 6]])[:, 1] - Y0) * sc], 1); inside = cv2.fillPoly(np.zeros((TH, TW), np.uint8), [np.round(q_).astype(np.int32)], 1) > 0; ok |= inside & (z > -1e7) & (z - fit < lim) & (z - fit > -30)   # a round eyeball under the patch counts, a brow or a lock does not
        rs = np.where(ok, z - fit, 0).astype(np.float32); rs = cv2.dilate(rs, np.ones((25, 25), np.uint8)); sheet = fit + bl(np.maximum(rs, 0), 12) + 2.6; shp = fit + bl(np.maximum(rs, 0), 45)
        # ---- skin healed under the eye
        P = lambda q: np.stack([(q[:, 0] - X0) * sc, (q[:, 1] - Y0) * sc], 1); poly = lambda q, b=0: (lambda m: bl(m, b) if b else m)(cv2.resize((lambda m: (cv2.fillPoly(m, [np.round(np.asarray(q) * ss * 16).astype(np.int32)], 255, cv2.LINE_AA, 4), m)[1])(np.zeros((TH * ss, TW * ss), np.uint8)), (TW, TH), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
        ref = np.median(im[int((532 + dy - Y0) * sc):int((546 + dy - Y0) * sc), int((110 - X0) * sc):int((200 - X0) * sc)].reshape(-1, 3), 0); off = np.linalg.norm((im - ref) * [1, 1, 1], axis=-1) > 40; zone = cv2.dilate(poly(np.vstack([P(top + [0, -4]), P(low + [0, 3])[::-1]])), np.ones((31, 31), np.uint8)) > .02; bad = cv2.dilate((off | ~ok | zone).astype(np.uint8), np.ones((13, 13), np.uint8)) > 0; gd = (~bad).astype(np.float32); A_, W_ = np.zeros_like(im), np.zeros((TH, TW), np.float32)
        for sg, wg in ((14, 1), (40, .03), (110, .001)): A_ += wg * bl(im * gd[..., None], sg); W_ += wg * bl(gd, sg)
        skin = (A_ + 1e-6 * ref) / (W_ + 1e-6)[..., None]; I = skin.copy(); a = np.zeros((TH, TW), np.float32)
        old_eye = cv2.dilate((off & ok & (np.abs(gx) < 1.25) & (gy > -.85) & (gy < .75)).astype(np.uint8), np.ones((15, 15), np.uint8)).astype(np.float32); hole = np.maximum(old_eye, zone.astype(np.float32)); a = np.clip(bl(hole, 5) * 1.6, 0, 1); ed = np.minimum(np.minimum(np.arange(TW), TW - 1 - np.arange(TW))[None], np.minimum(np.arange(TH), TH - 1 - np.arange(TH))[:, None]) / 42; a = np.minimum(a, np.clip(ed, 0, 1)).astype(np.float32)
        def put(m, c, o=1.): nonlocal I; m = np.clip(m * o, 0, 1)[..., None]; I = I * (1 - m) + np.array(c[::-1], np.float32) * m
        T_, L_ = P(top), P(low); eye = poly(np.vstack([T_, L_[::-1]])); px_, py_ = np.meshgrid(np.arange(TW, dtype=np.float32), np.arange(TH, dtype=np.float32)); c0, c1 = (ix - X0) * sc, (iy - Y0) * sc; R = ir * sc
        put(poly(np.vstack([P(top + [0, -13]), P(top + [0, 4])[::-1]]), 9), tuple(ref[::-1] * .5), .55)                                                 # the brow's shade over the lid
        put(eye, (226, 224, 232)); put(eye * poly(np.vstack([P(top + [0, -9]), P(top + [0, 19])[::-1]]), 8), (104, 100, 132), .75); put(eye * bl((px_ > (222 - X0) * sc).astype(np.float32), 22), (150, 146, 170), .5)   # white, darker under the lid and to the corner
        d = np.hypot(px_ - c0, py_ - c1) / R; disc = lambda r_, f=.03: np.clip((r_ - d) / f + .5, 0, 1); h = np.clip((py_ - c1) / R * .5 + .5, 0, 1); an = np.arctan2(py_ - c1, px_ - c0); ray = .5 + .5 * np.sin(an * 23 + 2 * np.sin(an * 7)) * np.sin(an * 11 + 1)
        put(eye * disc(1), (6, 14, 40)); c_ = (np.array([18, 64, 170])[None, None] * (1 - h[..., None] ** 1.3) + np.array([72, 160, 246])[None, None] * h[..., None] ** 1.3) * (.8 + .3 * ray * np.clip(d * 1.5 - .3, 0, 1))[..., None]; m = (eye * disc(.88))[..., None]; I = I * (1 - m) + np.clip(c_[..., ::-1], 0, 255) * m
        put(eye * disc(1) * np.clip((c1 - R * .28 - py_) / (R * .35), 0, 1), (6, 18, 62), .85); put(eye * disc(.42), (4, 6, 16))
        hl = lambda ox, oy, rx, ry: np.clip((1 - np.hypot((px_ - c0 - ox * R) / (rx * R), (py_ - c1 - oy * R) / (ry * R))) * 6, 0, 1); put(eye * hl(-.36, -.30, .23, .27) if s > 0 else eye * hl(.36, -.30, .23, .27), (255, 255, 255)); put(eye * (hl(.38, .40, .11, .11) if s > 0 else hl(-.38, .40, .11, .11)), (214, 236, 255), .9)
        def rib(q, w0): n_ = np.gradient(q, axis=0); n_ = np.stack([-n_[:, 1], n_[:, 0]], 1) / np.hypot(*n_.T)[:, None]; w0 = np.asarray(w0)[:, None] / 2; return poly(np.vstack([P(q + n_ * w0), P(q - n_ * w0)[::-1]]))
        t = np.linspace(0, 1, 60); ink = (16, 10, 14); wing = spline(np.vstack([TOP[2:] + [0, dy], [(264, 446 + dy), (276, 436 + dy)]]), 60)
        put(rib(low, .9 + 2.2 * np.sin(np.pi * np.clip(t * 1.05, 0, 1)) ** .7), ink, .85); put(rib(top + [0, -2], 4.5 + 6.5 * np.sin(np.pi * np.clip(t * .8 + .1, 0, 1))), ink); put(rib(wing + [0, -2], np.interp(t, (0, .55, .8, 1), (2, 10, 7, .5))), ink)
        ln = np.maximum(rib(wing + [0, -2], np.interp(t, (0, .55, .8, 1), (2, 10, 7, .5))), eye); a = np.maximum(a, ln); em = np.zeros((TH, TW, 3), np.float32); em[:] = I * (eye * .30)[..., None]; tiles.append((I, a, em))
        # ---- the lid: same skin, closed lashes along the lower part of the eye
        tl, ll = np.interp(cx, top[:, 0], top[:, 1]), np.interp(cx, low[:, 0], low[:, 1]); mt_ = gaussian_filter1d(tl + .74 * (ll - tl), 8); u_ = np.clip((cx - 60) / 196, 0, 1); lw = (3 + 5.5 * np.sin(np.pi * np.clip(u_ * .85 + .1, 0, 1))) * np.clip(np.minimum(cx - 56, 260 - cx) / 10, 0, 1); yy = cy[:, None]; Lc = skin * (1 - .14 * np.exp(-np.clip(mt_ - yy, 0, None) / 11) * (yy < mt_))[..., None]; q = (np.clip((lw / 2 - np.abs(yy - mt_)) * 1.4 + .5, 0, 1) * (lw > .4))[..., None]; Lc = Lc * (1 - q) + np.array(ink[::-1]) * q
        lt, lb = tl - 11, np.maximum(ll + 5, tl + 9); la = np.clip(np.minimum(yy - lt, lb - yy) / 2.2, 0, 1) * np.clip(np.minimum(cx - 52, 268 - cx) / 4, 0, 1); lidt.append((Lc, np.maximum(la, q[..., 0] * (la > 0)))); geo.append((s, sheet, shp)); lg.append((lt, lb, tl))
    # ---- geometry
    def surf(s, sheet, X, Y): return cv2.remap(sheet.astype(np.float32), ((X - X0) * sc).astype(np.float32), ((Y - Y0) * sc).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    def normal(s, sheet, X, Y): h_ = 6; dx = (surf(s, sheet, X + h_, Y) - surf(s, sheet, X - h_, Y)) / (2 * h_) * s; dy_ = (surf(s, sheet, X, Y + h_) - surf(s, sheet, X, Y - h_)) / (2 * h_); n = g.fwd - dx.reshape(-1, 1) * g.rt + dy_.reshape(-1, 1) * g.up; return n / np.linalg.norm(n, axis=1, keepdims=True)
    hb = next(i for i, n in enumerate(g.jn) if __import__('re').search(r'(^|[^a-z])(mixamorig:?)?head$', n, 2)); full = np.float64(at['WEIGHTS_0'].sum(1).max())
    def grid(nx, ny, b): ii = np.arange(nx * ny).reshape(ny, nx) + b; q = np.stack([ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]], -1).reshape(-1, 4); return np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    def follow(S2): d, i = tree.query(S2[:, :2], k=4); w = 1 / (d + 1); w /= w.sum(1, keepdims=True); return {n: (D0[n][iv[i]] * w[..., None]).sum(1) * (0 if n in ('eyeBlink', 'jawOpen') else 1) for n in names}
    out = []
    for kind in (0, 1):
        VV, NN, UU, FF = [], [], [], []; DD = {n: [] for n in names}; b = 0
        for e, ((s, sheet, shp), (lt, lb, tl)) in enumerate(zip(geo, lg)):
            nx, ny = (44, 26) if kind == 0 else (36, 12)
            if kind == 0: X, Y = np.meshgrid(np.linspace(X0 + 1, X1 - 1, nx), np.linspace(Y0 + 1, Y1 - 1, ny)); Yc = Y; Z = surf(s, sheet, X, Y); Zc = Z
            else:
                xq = np.linspace(50, 270, nx); f = np.linspace(0, 1, ny)[:, None]; it = lambda q: np.interp(xq, np.arange(X0 * sc, X1 * sc) / sc, q); X = np.repeat(xq[None], ny, 0); Yc = it(lt) - .7 + (it(lb) - it(lt) + 1.4) * f; Y = np.repeat(it(tl)[None] - 2, ny, 0); Z = surf(s, sheet, X, Y) + .5; Zc = surf(s, sheet, X, Yc) + 2.2
            S2 = np.stack([mid + s * X.ravel(), Y.ravel(), Z.ravel()], 1); C2 = np.stack([mid + s * X.ravel(), Yc.ravel(), Zc.ravel()], 1); H2 = S2 + (C2 - S2) * .5; H2[:, 2] = (surf(s, sheet, X, Y + (Yc - Y) * .5) + 2.2).ravel() if kind else H2[:, 2]; p0 = back(S2); VV.append(p0); NN.append(normal(s, shp, X, Yc)); UU.append(np.stack([((X.ravel() - X0) / (X1 - X0) + e) / 2, (Yc.ravel() - Y0) / (Y1 - Y0)], 1)); FF.append(grid(nx, ny, b)); b += nx * ny; fo = follow(S2)
            for n in names: DD[n].append(back(C2) - p0 if kind and n == 'eyeBlink' else fo[n] + (back(H2) - p0 if kind and n == 'pain' else 0))
        VV, NN, UU, FF = np.vstack(VV), np.vstack(NN), np.vstack(UU), np.vstack(FF); DD = {n: np.vstack(v) for n, v in DD.items()}; q = VV + (DD['eyeBlink'] if kind else 0); half = len(FF) // 2
        for h_ in (slice(0, half), slice(half, None)):
            T = FF[h_]; nn = (np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]) @ g.fwd).sum(); FF[h_] = T if nn > 0 else T[:, ::-1]
        out.append((VV, NN, UU, FF, DD))
    def putb(arr, target=None):
        while len(B) % 4: B.append(0)
        o = len(B); B.extend(arr.tobytes()); v = dict(buffer=0, byteOffset=o, byteLength=arr.nbytes)
        if target: v['target'] = target
        j['bufferViews'].append(v); return len(j['bufferViews']) - 1
    def acc(arr, kind, mm=False, target=34962, norm=None):
        a = dict(bufferView=putb(arr, target), componentType={np.dtype('f4'): 5126, np.dtype('u2'): 5123, np.dtype('u1'): 5121}[arr.dtype], count=len(arr), type=kind)
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        if norm: a['normalized'] = True
        j['accessors'].append(a); return len(j['accessors']) - 1
    def tex(im, nm):
        ok, png = cv2.imencode('.png', np.clip(im, 0, 255).astype(np.uint8)); j['images'].append(dict(bufferView=putb(np.frombuffer(png.tobytes(), np.uint8)), mimeType='image/png', name=nm)); j.setdefault('samplers', []).append(dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)); j['textures'].append(dict(source=len(j['images']) - 1, sampler=len(j['samplers']) - 1)); return len(j['textures']) - 1
    del ar
    pics = [np.concatenate([np.dstack([I, a * 255]) for I, a, _ in tiles], 1), np.concatenate([np.dstack([I, a * 255]) for I, a in lidt], 1)]; glow = tex(np.concatenate([e for *_, e in tiles], 1), 'CW_EyeGlow')
    base = {q: v for q, v in mt.items() if q in ('pbrMetallicRoughness',)}; rf = mt.get('pbrMetallicRoughness', {}).get('roughnessFactor', .8)
    for kind, (VV, NN, UU, FF, DD) in enumerate(out):
        m = dict(name='CW_Face', doubleSided=False, alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(pics[kind], 'CW_Eyes' if kind == 0 else 'CW_Lids')), metallicFactor=0, roughnessFactor=rf)); bc = mt['pbrMetallicRoughness'].get('baseColorFactor')
        if bc: m['pbrMetallicRoughness']['baseColorFactor'] = bc
        if kind == 0: m['emissiveTexture'] = dict(index=glow); m['emissiveFactor'] = [1, 1, 1]
        j['materials'].append(m); c = len(VV); J0 = np.zeros((c, 4), at['JOINTS_0'].dtype); J0[:, 0] = hb; W0 = np.zeros((c, 4), np.float32); W0[:, 0] = 1; A = dict(POSITION=acc(VV.astype(np.float32), 'VEC3', True), NORMAL=acc(NN.astype(np.float32), 'VEC3'), TEXCOORD_0=acc(UU.astype(np.float32), 'VEC2'), JOINTS_0=acc(J0, 'VEC4'), WEIGHTS_0=acc(W0, 'VEC4'))
        me['primitives'].append(dict(attributes=A, indices=acc(FF.astype(np.uint16).ravel(), 'SCALAR', target=34963), material=len(j['materials']) - 1, targets=[dict(POSITION=acc(DD[n].astype(np.float32), 'VEC3', True)) for n in names]))
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(os.path.basename(dst), 'old lids folded', len(oldl), 'roughness', rf)
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], *map(float, sys.argv[3:]))
