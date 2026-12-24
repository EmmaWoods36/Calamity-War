#!/usr/bin/env python3
"""Tenganisha's eyes, painted onto his face texture (Amber, Dec 23 2026: "need to look more like eyes"; amber iris and clear whites from Aaron's manga, ch. 13).
The eyes are drawn on a flat front view of the face. The old texture spared them about 45 pixels, so the triangles round the eyes get a patch of their own
below the old texture (which grows from 2048 x 2048 downwards), only the face surface, never the bangs.
paint_eyes.py in.glb out.glb"""
import sys, json, struct, numpy as np, cv2
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B0 = 20 + n + 8; B = b[20 + n + 8:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt().itemsize
    return np.ndarray((a['count'], c), dt, B, o, (st, dt().itemsize)).copy()
def blob(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return B[o:o + v['byteLength']]
p = j['meshes'][0]['primitives'][0]; P = acc(p['attributes']['POSITION']); U = acc(p['attributes']['TEXCOORD_0']); T = acc(p['indices']).reshape(-1, 3).astype(int)
S = 7500.; X = (P[:, 0] + .06) * S; Y = (.94 - P[:, 1]) * S; Z = P[:, 2]   # the flat view: 900 x 900, the eyes near (447 +- 163, 525)
# ---- the drawing, 4x
K = 4; W = 900 * K; L = np.zeros((900 * K, W, 4), np.float32); GL = np.zeros((900 * K, W), np.uint8); CX, CY = 447, 527
def bez(P0, P1, P2, P3, n=60): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 3 * np.array(P0) + 3 * (1 - t) ** 2 * t * np.array(P1) + 3 * (1 - t) * t * t * np.array(P2) + t ** 3 * np.array(P3)
def put(mask, col, a=1.):
    m = (mask.astype(np.float32) / 255 * a)[..., None]; L[..., :3] = L[..., :3] * (1 - m) + np.array(col[::-1], np.float32) * m; L[..., 3:] = L[..., 3:] + (1 - L[..., 3:]) * m
def poly(pts): m = np.zeros((900 * K, W), np.uint8); cv2.fillPoly(m, [np.round(np.array(pts) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return m
def disc(c, rx, ry): m = np.zeros((900 * K, W), np.uint8); cv2.ellipse(m, (int(c[0] * K), int(c[1] * K)), (int(rx * K), int(ry * K)), 0, 0, 360, 255, -1, cv2.LINE_AA); return m
for s in (1, -1):
    q = lambda x, y: (CX + s * x, CY + y); up = bez(q(80, 9), q(112, -12), q(188, -28), q(250, -24)); lo = bez(q(250, -24), q(236, 26), q(140, 40), q(80, 9)); eye = poly(np.vstack([up, lo]))
    put(cv2.GaussianBlur(cv2.dilate(eye, np.ones((9 * K, 9 * K), np.uint8)), (0, 0), 3 * K), (196, 142, 110), .9)   # clean skin over the old smudge
    put(eye, (238, 234, 228)); ic = q(166, -2); clip = lambda m: cv2.min(m, eye); GL |= eye
    put(clip(disc(ic, 31, 31)), (34, 17, 8)); put(clip(disc(ic, 27.5, 27.5)), (150, 78, 20)); put(clip(cv2.min(disc((ic[0], ic[1] + 12), 24, 20), disc(ic, 26, 26))), (232, 146, 42), .85)
    put(clip(disc(ic, 12.5, 13)), (10, 6, 5)); put(clip(disc((ic[0] - 10, ic[1] - 9), 6.5, 6.5)), (255, 255, 255)); put(clip(disc((ic[0] + 11, ic[1] + 13), 3.2, 3.2)), (255, 232, 196), .9)
    sh = np.vstack([up, (up + [0, 13])[::-1]]); put(clip(cv2.GaussianBlur(poly(sh), (0, 0), 3 * K)), (52, 34, 34), .62)   # the lid's shadow on the eye
    th = np.interp(np.linspace(0, 1, 60), [0, .25, .7, 1], [3, 9, 13, 5])[:, None] * [0, 1]; tip = [q(266, -31)]; put(poly(np.vstack([up + [0, 2], tip, (up - th)[::-1]])), (14, 9, 10))
    ridge = np.array([q(x, y) for x, y in ((48, -10), (72, -23), (95, -31), (139, -33), (185, -46), (225, -60), (262, -70))]); band = cv2.min(poly(np.vstack([up[::-1] + [0, 1], [q(60, 2)], ridge, [q(268, -34)]])), 255 - eye); put(band, (24, 14, 14), .93)   # the heavy lid: dark from the lashes up to the brow
    tl = np.interp(np.linspace(0, 1, 60), [0, .3, .8, 1], [3.5, 5.5, 3.5, 2])[:, None] * [0, 1]; put(poly(np.vstack([lo, (lo + tl)[::-1]])), (30, 17, 16))
F = 2; L = cv2.resize(L, (900 * F, 900 * F), interpolation=cv2.INTER_AREA); GL = cv2.resize(GL, (900 * F, 900 * F), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
# ---- the face surface at the eyes: a smooth sheet through the skin, so the hair in front is left alone
imgs = [cv2.imdecode(np.frombuffer(blob(i), np.uint8), 1) for i in range(len(j['images']))]; mat = j['materials'][p['material']]; src = lambda t: j['textures'][t['index']]['source']; iC, iE, iN = src(mat['pbrMetallicRoughness']['baseColorTexture']), src(mat['emissiveTexture']), src(mat['normalTexture']); tex = imgs[iC]; H = tex.shape[0]
tri = np.array([[X[t].min(), X[t].max(), Y[t].min(), Y[t].max()] for t in T]); zc = Z[T].mean(1); c = U[T].mean(1); col = tex[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * H).astype(int), 0, H - 1)].astype(int)
wide = (tri[:, 1] > 150) & (tri[:, 0] < 750) & (tri[:, 3] > 420) & (tri[:, 2] < 720) & (zc > 0); skin = wide & (col[:, 2] > 150) & (col[:, 2] - col[:, 0] > 35); M = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, np.abs(x)], -1); cx = lambda a: (a - 447) / 200; cy = lambda a: (a - 527) / 200
xm, ym = X[T].mean(1), Y[T].mean(1); w = np.linalg.lstsq(M(cx(xm[skin]), cy(ym[skin])), zc[skin], rcond=None)[0]; dz = zc - M(cx(xm), cy(ym)) @ w
nz = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); nz = nz[:, 2] / np.maximum(np.linalg.norm(nz, axis=1), 1e-12); reg = (tri[:, 1] > 192) & (tri[:, 0] < 702) & (tri[:, 3] > 462) & (tri[:, 2] < 572)
sel = reg & (zc > 0) & (np.abs(dz) < .0075) & (nz > .03) & ~((col.max(1) < 62) & (dz > .0015) & (tri[:, 3] - tri[:, 2] > 60)) & (tri[:, 3] < 720) & (tri[:, 2] > 380); ST = T[sel]; ST = ST[np.argsort(Z[ST].mean(1))]
x0, x1, y0, y1 = int(X[ST].min()) - 3, int(X[ST].max()) + 4, int(Y[ST].min()) - 3, int(Y[ST].max()) + 4; pw, ph = (x1 - x0) * F, (y1 - y0) * F; add = int(np.ceil((ph + 8) / 64) * 64); NH = H + add; print('triangles', len(ST), 'patch', pw, ph, 'texture', H, 'x', NH); assert pw <= H - 8
OX, OY = 4, H + 4; map2 = np.zeros((ph, pw, 2), np.float32); hit = np.zeros((ph, pw), np.uint8)
for t in ST:
    v = np.stack([(X[t] - x0) * F, (Y[t] - y0) * F], 1); a = np.maximum(np.floor(v.min(0)).astype(int) - 1, 0); e = np.ceil(v.max(0)).astype(int) + 1; gx, gy = np.meshgrid(np.arange(a[0], min(e[0], pw)) + .5, np.arange(a[1], min(e[1], ph)) + .5); den = (v[1, 1] - v[2, 1]) * (v[0, 0] - v[2, 0]) + (v[2, 0] - v[1, 0]) * (v[0, 1] - v[2, 1])
    if abs(den) < 1e-9: continue
    l0 = ((v[1, 1] - v[2, 1]) * (gx - v[2, 0]) + (v[2, 0] - v[1, 0]) * (gy - v[2, 1])) / den; l1 = ((v[2, 1] - v[0, 1]) * (gx - v[2, 0]) + (v[0, 0] - v[2, 0]) * (gy - v[2, 1])) / den; l2 = 1 - l0 - l1; m = (l0 >= -.01) & (l1 >= -.01) & (l2 >= -.01); uv = l0[..., None] * U[t[0]] + l1[..., None] * U[t[1]] + l2[..., None] * U[t[2]]; map2[a[1]:e[1], a[0]:e[0]][m] = uv[m]; hit[a[1]:e[1], a[0]:e[0]][m] = 1
lab = cv2.distanceTransformWithLabels(1 - hit, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; yy, xx = np.nonzero(hit); near = np.zeros(lab.max() + 1, int); near[lab[yy, xx]] = np.arange(len(yy)); k = near[lab]; map2 = map2[yy[k], xx[k]]   # the edge colours run on past the edge
d = L[y0 * F:y1 * F, x0 * F:x1 * F]; al = d[..., 3:]; dc = d[..., :3] / np.maximum(al, 1e-3); gl = GL[y0 * F:y1 * F, x0 * F:x1 * F, None]; new = {}
for i, im in enumerate(imgs):
    s = im.shape[0] / H; big = np.zeros((int(NH * s), im.shape[1], 3), np.uint8); big[:im.shape[0]] = im; r = cv2.remap(im, map2[..., 0] * im.shape[1] - .5, map2[..., 1] * im.shape[0] - .5, cv2.INTER_LINEAR).astype(np.float32)
    if i == iC: r = r * (1 - al) + dc * al
    elif i == iE: r = r * (1 - al) + dc * .5 * gl * al   # a little light of their own: whites stay white under his hair
    elif i == iN: r = r * (1 - al) + np.array([255, 128, 128], np.float32) * al
    else: r = r * (1 - al) + np.array([0, 150, 255], np.float32) * al
    r = np.clip(r, 0, 255).astype(np.uint8); r = cv2.resize(r, None, fx=s, fy=s) if s != 1 else r; big[int(OY * s):int(OY * s) + r.shape[0], int(OX * s):int(OX * s) + r.shape[1]] = r; new[i] = cv2.imencode('.jpg', big, [1, 93])[1].tobytes()
# ---- those triangles get their own corners, pointing at the patch; everything else keeps its place in the taller texture
old = np.unique(ST); n0 = len(P); rn = {o: n0 + k for k, o in enumerate(old)}; key = {tuple(t) for t in ST}; T2 = np.array([[rn[x] for x in t] if tuple(t) in key else t for t in T]); assert T2.max() < 65535
NU = U.copy(); NU[:, 1] *= H / NH; PU = np.stack([(OX + (X[old] - x0) * F) / H, (OY + (Y[old] - y0) * F) / NH], 1).astype(np.float32); extra = {}
def raw(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt().itemsize; return np.ndarray((a['count'], c), dt, B, o, (st, dt().itemsize)).copy()
for nm, i in p['attributes'].items(): D = raw(i); extra[i] = np.vstack([NU, PU]).astype(np.float32) if nm == 'TEXCOORD_0' else np.vstack([D, D[old]])
extra[p['indices']] = T2.reshape(-1, 1).astype(raw(p['indices']).dtype)
out = bytearray(); by = {j['images'][i]['bufferView']: d for i, d in new.items()}; keepv = {a['bufferView'] for k, a in enumerate(j['accessors']) if k not in extra} | {im['bufferView'] for im in j['images']}
for k, v in enumerate(j['bufferViews']):
    o = v.get('byteOffset', 0); d = by.get(k, B[o:o + v['byteLength']] if k in keepv else b'\0\0\0\0'); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    if k not in keepv: v.pop('byteStride', None)
for i, D in extra.items():
    out += b'\0' * (-len(out) % 4); a = j['accessors'][i]; d = D.tobytes(); tg = 34963 if i == p['indices'] else 34962; j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), 'target': tg}); a['bufferView'] = len(j['bufferViews']) - 1; a.pop('byteOffset', None); a['count'] = len(D); out += d
out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', sys.argv[2], 28 + len(J) + len(out))
