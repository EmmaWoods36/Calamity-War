#!/usr/bin/env python3
"""Hand-painted faces (Amber, Dec 23-24 2026: Tenganisha's eyes "need to look more like eyes", his eyebrows "more normal", "touch up Shinichi's face too").
The face is painted on a flat front view, from Aaron's manga (Tenganisha, ch. 13) and the character art (Shinichi). The 3D generator spared a whole face a
few dozen pixels, so its triangles get a sharp patch of their own below the old texture. Only the face surface: never the hair in front of it.
paint_face.py tenganisha|shinichi in.glb out.glb"""
import sys, json, struct, numpy as np, cv2
who, SRC, DST = sys.argv[1:4]
CFG = {
  # view: model point -> flat view (7500 px a unit) | eyes: half distance, corners, lids | face: repaint the whole face, else only round the eyes
  'tenganisha': dict(ax=(0, 1, 2, 1), top=.94, cx=447, cy=527, box=(192, 702, 372, 640), ic=166, a=(80, 9), b=(250, -24), up=((112, -12), (188, -28)), lo=((236, 26), (140, 40)), iris=((34, 17, 8), (150, 78, 20), (232, 146, 42)), r=31,
    brow=((56, -30), (108, -46), (190, -84), (262, -84)), bw=(5, 16, 13, 1.5), lash=(2, 6, 9, 4), face=0, black=66, hz=.0045),
  'shinichi': dict(ax=(0, 2, 1, -1), top=.9446, cx=438, cy=527, box=(170, 706, 330, 985), ic=170, a=(88, 9), b=(250, -20), up=((116, -10), (190, -27)), lo=((238, 20), (150, 33)), iris=((26, 18, 15), (92, 68, 54), (152, 118, 94)), r=27,
    brow=((58, -30), (106, -44), (190, -80), (258, -80)), bw=(4, 13, 11, 1.5), lash=(2, 6, 9, 4), face=1, black=62, hz=.0045) }[who]
b = open(SRC, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
def raw(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt().itemsize
    return np.ndarray((a['count'], c), dt, B, o, (st, dt().itemsize)).copy()
def blob(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return B[o:o + v['byteLength']]
p = j['meshes'][0]['primitives'][0]; P = raw(p['attributes']['POSITION']); U = raw(p['attributes']['TEXCOORD_0']); T = raw(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
ax = CFG['ax']; S = 7500.; X = (P[:, ax[0]] + .06) * S; Y = (CFG['top'] - P[:, ax[1]]) * S; Z = P[:, ax[2]] * ax[3]; CX, CY = CFG['cx'], CFG['cy']; bx0, bx1, by0, by1 = CFG['box']
# ---- the face surface: a smooth sheet through the skin, so hair in front of it is told apart by how far out it stands
mat = j['materials'][p['material']]; src = lambda t: j['textures'][t['index']]['source']; imgs = [cv2.imdecode(np.frombuffer(blob(i), np.uint8), 1) for i in range(len(j['images']))]; iC = src(mat['pbrMetallicRoughness']['baseColorTexture']); iE = src(mat['emissiveTexture']) if 'emissiveTexture' in mat else -1; iN = src(mat['normalTexture']); tex = imgs[iC]; H = tex.shape[0]
tri = np.array([[X[t].min(), X[t].max(), Y[t].min(), Y[t].max()] for t in T]); zc = Z[T].mean(1); c = U[T].mean(1); col = tex[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * H).astype(int), 0, H - 1)].astype(int); peach = (col[:, 2] > 135) & (col[:, 2] - col[:, 0] > 30)
wide = (tri[:, 1] > 150) & (tri[:, 0] < 750) & (tri[:, 3] > 420) & (tri[:, 2] < 720) & (zc > 0); skin = wide & peach; M = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, np.abs(x)], -1); cx = lambda a: (a - CX) / 200; cy = lambda a: (a - CY) / 200
xm, ym = X[T].mean(1), Y[T].mean(1); w = np.linalg.lstsq(M(cx(xm[skin]), cy(ym[skin])), zc[skin], rcond=None)[0]; dz = zc - M(cx(xm), cy(ym)) @ w
V1, V2 = [np.stack([X[T[:, k]] - X[T[:, 0]], -(Y[T[:, k]] - Y[T[:, 0]]), (Z[T[:, k]] - Z[T[:, 0]]) * S], 1) for k in (1, 2)]; nz = np.cross(V1, V2); nz = nz[:, 2] / np.maximum(np.linalg.norm(nz, axis=1), 1e-12)
reg = (tri[:, 1] > bx0) & (tri[:, 0] < bx1) & (tri[:, 3] > by0) & (tri[:, 2] < by1) & (zc > 0)
# hair or face: hair is evenly near-black over the whole triangle (brows, lashes and smudges are brown and uneven) and never lies behind the skin
rng = np.random.default_rng(1).dirichlet((1, 1, 1), 24); ps = np.einsum('kc,ncd->nkd', rng, U[T]); cs = tex[np.clip((ps[..., 1] * H).astype(int), 0, H - 1), np.clip((ps[..., 0] * H).astype(int), 0, H - 1)].astype(int)
black = ((cs.max(-1) < CFG['black']) & (np.abs(cs[..., 2] - cs[..., 0]) < 16)).mean(1); inbox = (np.abs(np.abs(xm - CX) - CFG['ic']) < 92) & (ym > CY - 100) & (ym < CY + 48)
hair = (black > .6) & np.where(inbox, dz > CFG['hz'], dz > -.004); sel = reg & ~hair & (np.abs(dz) < (.034 if CFG['face'] else .011)) & (nz > (-.75 if not CFG['face'] else .1)) | (reg & ~hair & inbox & (np.abs(dz) < .016) & (nz > -.8)); sel &= (ym > CY - 175) | ((black < .3) & (ym > CY - 260))
if CFG['face']: md = np.median(cs, 1); sel |= reg & (ym > CY + 240) & (np.abs(xm - CX) < 200) & (nz > -.2) & (np.abs(dz) < .06) & (md[:, 2] - md[:, 0] > 16) & (md.min(1) < 170)   # under the chin, where the sheet runs off
# a small black piece with face on two sides of it is a piece of old brow or shadow, not hair
_, wv = np.unique(np.round(P * 2e5).astype(np.int64), axis=0, return_inverse=True); wv = wv.ravel()[T]; ed = {}
for k in np.nonzero(reg)[0]:
    for a, e in ((0, 1), (1, 2), (2, 0)): ed.setdefault(tuple(sorted((wv[k, a], wv[k, e]))), []).append(k)
area = np.abs(V1[:, 0] * V2[:, 1] - V1[:, 1] * V2[:, 0]) / 2
for _ in range(4):
    cnt = np.zeros(len(T), int)
    for L in ed.values():
        for k in L: cnt[k] += any(sel[m] for m in L if m != k)
    add_ = reg & ~sel & (cnt >= 2) & (dz < .012) & (area < np.where(black < .9, 2200, 1500)) & (ym > CY - 150); sel |= add_; print('joined', add_.sum())
if not CFG['face']: sel &= (tri[:, 3] < 720) & (tri[:, 2] > 280)
ST = T[sel]; ST = ST[np.argsort(Z[ST].mean(1))]; F = 2; x0, x1, y0, y1 = int(X[ST].min()) - 3, int(X[ST].max()) + 4, int(Y[ST].min()) - 3, int(Y[ST].max()) + 4; pw, ph = (x1 - x0) * F, (y1 - y0) * F; add = int(np.ceil((ph + 8) / 64) * 64); NH = H + add; print('triangles', len(ST), 'patch', pw, ph, 'view', (x0, y0), 'texture', H, 'x', NH); assert pw <= H - 8
OX, OY = 4, H + 4; map2 = np.zeros((ph, pw, 2), np.float32); hit = np.zeros((ph, pw), np.uint8)
for t in ST:
    v = np.stack([(X[t] - x0) * F, (Y[t] - y0) * F], 1); a = np.maximum(np.floor(v.min(0)).astype(int) - 1, 0); e = np.ceil(v.max(0)).astype(int) + 1; gx, gy = np.meshgrid(np.arange(a[0], min(e[0], pw)) + .5, np.arange(a[1], min(e[1], ph)) + .5); den = (v[1, 1] - v[2, 1]) * (v[0, 0] - v[2, 0]) + (v[2, 0] - v[1, 0]) * (v[0, 1] - v[2, 1])
    if abs(den) < 1e-9: continue
    l0 = ((v[1, 1] - v[2, 1]) * (gx - v[2, 0]) + (v[2, 0] - v[1, 0]) * (gy - v[2, 1])) / den; l1 = ((v[2, 1] - v[0, 1]) * (gx - v[2, 0]) + (v[0, 0] - v[2, 0]) * (gy - v[2, 1])) / den; l2 = 1 - l0 - l1; m = (l0 >= -.01) & (l1 >= -.01) & (l2 >= -.01); uv = l0[..., None] * U[t[0]] + l1[..., None] * U[t[1]] + l2[..., None] * U[t[2]]; map2[a[1]:e[1], a[0]:e[0]][m] = uv[m]; hit[a[1]:e[1], a[0]:e[0]][m] = 1
lab = cv2.distanceTransformWithLabels(1 - hit, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; yy, xx = np.nonzero(hit); near = np.zeros(lab.max() + 1, int); near[lab[yy, xx]] = np.arange(len(yy)); k = near[lab]; map2 = map2[yy[k], xx[k]]   # the edge colours run on past the edge
take = lambda im: cv2.remap(im, map2[..., 0] * im.shape[1] - .5, map2[..., 1] * im.shape[0] - .5, cv2.INTER_LINEAR)
# ---- clean skin first: the good skin there is, spread smoothly over smudges, old brows and old eyes
o = take(tex).astype(np.float32); gx, gy = np.meshgrid(np.arange(pw) / F + x0, np.arange(ph) / F + y0); q8 = o.astype(np.uint8); sk = ((o[..., 2] > 135) & (o[..., 2] - o[..., 0] > 32) & (hit > 0)).astype(np.uint8); sk[(np.abs(np.abs(gx - CX) - CFG['ic']) < 96) & (np.abs(gy - CY) < 56)] = 0; sk = cv2.erode(sk, np.ones((9, 9), np.uint8)).astype(np.float32)
med = np.median(o[sk > 0], 0); f = sk * np.exp(-((o - med) ** 2).sum(-1) / 2 / 45 ** 2); bl = lambda im, s: cv2.GaussianBlur(im, (0, 0), s); s = 34 * F / 2; base = (bl(o * f[..., None], s) + med * .02) / (bl(f, s)[..., None] + .02)
R = .5 * base + .5 * med if CFG['face'] else base; print('skin', med[::-1].round())
if CFG['face']: wt = np.ones((ph, pw), np.float32)
else: wt = np.clip(np.minimum((612 - gy) / 34, (gy - 350) / 20), 0, 1).astype(np.float32); wt *= 1 - ((o.max(-1) < 60) & (gy < CY - 118)).astype(np.float32)   # the shadow of the fringe at the hairline stays
A = np.zeros((ph, pw), np.float32); A[:] = wt; R = o * (1 - wt[..., None]) + R * wt[..., None]; G = np.zeros((ph, pw), np.float32)
# ---- the drawing (2x of the flat view, antialiased)
K = 4
def bez(P0, P1, P2, P3, n=60): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 3 * np.array(P0) + 3 * (1 - t) ** 2 * t * np.array(P1) + 3 * (1 - t) * t * t * np.array(P2) + t ** 3 * np.array(P3)
def poly(pts, blur=0): m = np.zeros((ph * 2, pw * 2), np.uint8); cv2.fillPoly(m, [np.round((np.array(pts) - [x0, y0]) * F * 2 * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.resize(m, (pw, ph), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return bl(m, blur * F) if blur else m
def disc(c, rx, ry): a = np.linspace(0, 2 * np.pi, 80); return poly(np.stack([c[0] + rx * np.cos(a), c[1] + ry * np.sin(a)], 1))
def put(m, col, a=1.):
    global R; m = (m * a)[..., None]; R = R * (1 - m) + np.array(col[::-1], np.float32) * m; np.maximum(A, m[..., 0], out=A)
def tint(m, k):   # darker skin, not grey paint
    global R; m = m[..., None]; R = R * (1 - m) + R * np.array(k[::-1], np.float32) * m
def stroke(L, wd, off=0): th = np.interp(np.linspace(0, 1, len(L)), np.linspace(0, 1, len(wd)), wd)[:, None]; d = np.gradient(L, axis=0); nn = np.stack([d[:, 1], -d[:, 0]], 1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); nn *= np.sign(-nn[:, 1:2] + 1e-9); return np.vstack([L + nn * th * (.5 + off), (L - nn * th * (.5 - off))[::-1]])
LINE = (24, 15, 15)
for s in (1, -1):
    q = lambda c: (CX + s * c[0], CY + c[1]); up = bez(q(CFG['a']), *map(q, CFG['up']), q(CFG['b'])); lo = bez(q(CFG['b']), *map(q, CFG['lo']), q(CFG['a'])); eye = poly(np.vstack([up, lo])); r = CFG['r']; ic = q((CFG['ic'], -2)); I = CFG['iris']
    tint(poly(np.vstack([up, (up - [0, 20])[::-1]]), 5) * .55, (.74, .62, .58)); tint(poly(np.vstack([lo, (lo + [0, 12])[::-1]]), 4) * .4, (.8, .68, .64))   # the socket: a soft shade over and under the eye
    put(eye, (238, 234, 229)); put(eye * disc(ic, r, r), I[0]); put(eye * disc(ic, r * .88, r * .88), I[1]); put(eye * disc((ic[0], ic[1] + r * .38), r * .78, r * .62) * disc(ic, r * .84, r * .84), I[2], .85); put(eye * disc(ic, r * .4, r * .42), (10, 7, 6)); put(eye * disc((ic[0] - r * .32, ic[1] - r * .28), r * .2, r * .2), (255, 255, 255)); put(eye * disc((ic[0] + r * .36, ic[1] + r * .42), r * .1, r * .1), (255, 236, 214), .8)
    put(eye * poly(np.vstack([up - [0, 6], (up + [0, 11])[::-1]]), 2.5), (58, 40, 40), .6); G = np.maximum(G, eye)
    put(poly(np.vstack([stroke(up, CFG['lash'], .35)[:60], [q((CFG['b'][0] + 15, CFG['b'][1] - 9))], stroke(up, CFG['lash'], .35)[60:]])), LINE); put(poly(stroke(lo, (1.2, 3.4, 3, 1.4))), (52, 32, 30), .9)
    cr = up[8:56] - [0, 13]; tint(poly(stroke(cr, (.8, 2.4, 2.4, .8)), .5) * .8, (.5, .4, .38))   # the fold of the lid
    br = bez(*map(q, CFG['brow'])); put(poly(stroke(br, CFG['bw']), .7), (27, 20, 21), .96)
    for h in np.linspace(.02, .9, 26):   # a few hairs, so it reads as a brow and not as tape
        i = int(h * 59); c0 = br[i]; wd = np.interp(h, np.linspace(0, 1, 4), CFG['bw']); d = br[min(i + 6, 59)] - c0; d = d / max(np.linalg.norm(d), 1e-6); a0 = c0 + [0, wd * .35]; a1 = c0 + d * 17 + [0, -wd * (.75 - .35 * h)]; put(poly(stroke(np.linspace(a0, a1, 6), (2.6, 1.8, .4))), (22, 16, 17), .9)
if CFG['face']:
    c = lambda x, y: (CX + x, CY + y)
    tint(poly([c(-4, 60), c(9, 120), c(17, 190), c(26, 214), c(-2, 218), c(2, 160)], 6) * .42, (.8, .68, .64))   # one soft side of the nose
    tint(poly([c(-30, 212), c(30, 212), c(16, 232), c(-16, 232)], 5) * .55, (.7, .56, .52))
    for s in (1, -1): tint(poly(stroke(bez(c(s * 9, 213), c(s * 14, 208), c(s * 21, 208), c(s * 26, 212)), (1, 5, 4, 1)), .8) * .85, (.42, .32, .3)); tint(poly([c(s * 262, 120), c(s * 205, 230), c(s * 160, 330), c(s * 270, 330)], 26) * .3, (.84, .74, .7))
    m = bez(c(-82, 300), c(-34, 288), c(34, 288), c(82, 300)); tint(poly(np.vstack([bez(c(-60, 292), c(-24, 277), c(-6, 281), c(0, 283)), bez(c(0, 283), c(6, 281), c(24, 277), c(60, 292)), m[::-1]]), 2) * .4, (.86, .66, .64)); tint(poly(np.vstack([m[8:52], bez(c(56, 303), c(26, 318), c(-26, 318), c(-56, 303))]), 3) * .3, (.9, .72, .7)); put(poly(stroke(m, (1, 4.5, 5, 4.5, 1)), .3), (58, 32, 30), .92); tint(poly(stroke(bez(c(-32, 326), c(-12, 332), c(12, 332), c(32, 326)), (1, 7, 1)), 3) * .6, (.72, .58, .54))
# ---- into the textures
new = {}
for i, im in enumerate(imgs):
    s = im.shape[0] / H; big = np.zeros((int(NH * s), im.shape[1], 3), np.uint8); big[:im.shape[0]] = im; r = take(im).astype(np.float32); al = A[..., None]
    if i == iC: r = R
    elif i == iE: r = r * (1 - al) + R * .5 * G[..., None] * al   # a little light of their own: whites stay white under his hair
    elif i == iN: r = r * (1 - al) + np.array([255, 128, 128], np.float32) * al
    else: r = r * (1 - al) + np.array([0, 165, 255], np.float32) * al   # skin: not metal, not wet
    r = np.clip(r, 0, 255).astype(np.uint8); r = cv2.resize(r, None, fx=s, fy=s) if s != 1 else r; big[int(OY * s):int(OY * s) + r.shape[0], int(OX * s):int(OX * s) + r.shape[1]] = r; new[i] = cv2.imencode('.jpg', big, [1, 93])[1].tobytes()
# ---- those triangles get their own corners, pointing at the patch; everything else keeps its place in the taller texture
NU = U.copy(); NU[:, 1] *= H / NH; PU = lambda v: np.stack([(OX + (X[v] - x0) * F) / H, (OY + (Y[v] - y0) * F) / NH], 1).astype(np.float32); extra = {}
if 'indices' in p:
    old = np.unique(ST); rn = {v: len(P) + k for k, v in enumerate(old)}; key = {tuple(t) for t in ST}; T2 = np.array([[rn[v] for v in t] if tuple(t) in key else t for t in T]); assert T2.max() < 65535
    for nm, i in p['attributes'].items(): D = raw(i); extra[i] = np.vstack([NU, PU(old)]).astype(np.float32) if nm == 'TEXCOORD_0' else np.vstack([D, D[old]])
    extra[p['indices']] = T2.reshape(-1, 1).astype(raw(p['indices']).dtype)
else: v = ST.ravel(); NU[v] = PU(v); extra[p['attributes']['TEXCOORD_0']] = NU.astype(np.float32)
out = bytearray(); by = {j['images'][i]['bufferView']: d for i, d in new.items()}; keepv = {a['bufferView'] for k, a in enumerate(j['accessors']) if k not in extra} | {im['bufferView'] for im in j['images']}
for k, v in enumerate(j['bufferViews']):
    o = v.get('byteOffset', 0); d = by.get(k, B[o:o + v['byteLength']] if k in keepv else b'\0\0\0\0'); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    if k not in keepv: v.pop('byteStride', None)
for i in new: j['images'][i]['mimeType'] = 'image/jpeg'
for i, D in extra.items():
    out += b'\0' * (-len(out) % 4); a = j['accessors'][i]; d = D.tobytes(); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), 'target': 34963 if i == p.get('indices') else 34962}); a['bufferView'] = len(j['bufferViews']) - 1; a.pop('byteOffset', None); a['count'] = len(D); out += d
    if 'min' in a and i == p['attributes']['TEXCOORD_0']: a['min'], a['max'] = D.min(0).tolist(), D.max(0).tolist()
out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
open(DST, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', DST, 28 + len(J) + len(out)); 
V = np.full((700, 700, 3), 60, np.uint8); od = np.argsort(zc)
for t in od[(zc[od] > 0) & (tri[od, 1] > 90) & (tri[od, 0] < 790) & (nz[od] > 0)]:
    q = np.round((np.stack([X[T[t]], Y[T[t]]], 1) - [90, 300])).astype(np.int32); cv2.fillPoly(V, [q], [int(x) for x in (np.array([60, 170, 60]) if sel[t] else np.array([170, 60, 60]) if hair[t] else np.array([60, 60, 230])) * (.6 + .4 * abs(nz[t]))])
cv2.imwrite(f'/tmp/sel_{who}.png', V); cv2.imwrite(f'/tmp/patch_{who}.jpg', np.clip(R, 0, 255).astype(np.uint8))
