#!/usr/bin/env python3
"""Longer hair (Amber, Dec 24 2026: "I think Tenganisha's hair is supposed to be longer"; length from Aaron's art of the transformed Tenganisha: mid-back).
Adds tapered, curved locks that start inside the existing hair, fall over the collar and hang down the back. They ride on the Head bone, so
engine3d/hairchains.js gives them the same swing as any other long hair. For a y-up model facing +z.   add_locks.py in.glb out.glb"""
import sys, json, struct, numpy as np, cv2
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
def raw(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.ndarray((a['count'], c), dt, B, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or c * dt().itemsize, dt().itemsize)).copy()
p = j['meshes'][0]['primitives'][0]; A = p['attributes']; D = {k: raw(i) for k, i in A.items()}; IX = raw(p['indices']); P, U = D['POSITION'], D['TEXCOORD_0']; NM = [j['nodes'][x]['name'] for x in j['skins'][0]['joints']]; hd = [k for k, x in enumerate(NM) if x.endswith('Head')][0]
# colour: a dark, even spot of his own hair
mat = j['materials'][p['material']]; im = j['images'][j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = j['bufferViews'][im['bufferView']]; tex = cv2.imdecode(np.frombuffer(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']], np.uint8), 1); H, W = tex.shape[:2]
# a strip of painted strands of his own hair colour, in the empty corner beside the painted face (paint_face.py runs first)
back = P[:, 2] < -.05; back &= P[:, 1] > .86; px = np.clip((U[back] * [W, H]).astype(int), 0, [W - 1, H - 1]); med = np.median(tex[px[:, 1], px[:, 0]], 0); print('hair colour', med[::-1]); sx, sy, sw_, sh_ = (1330, 2060, 700, 560); assert H > 2600 and tex[sy:sy + sh_, sx:sx + sw_].max() < 30, 'corner in use'
rg = np.random.default_rng(3); g = cv2.GaussianBlur(rg.normal(0, 1, (1, sw_)).astype(np.float32), (0, 0), 2.2) * 3 + cv2.GaussianBlur(rg.normal(0, 1, (1, sw_)).astype(np.float32), (0, 0), 9) * 5; g = np.repeat(g, sh_, 0); g += cv2.GaussianBlur(rg.normal(0, 1, (sh_, sw_)).astype(np.float32), (0, 0), sigmaX=3, sigmaY=70) * 9; g = (g - g.mean()) / g.std(); img_new = {}; vv = np.linspace(0, 1, sh_)[:, None]
for k_, im_ in enumerate(j['images']):
    v = j['bufferViews'][im_['bufferView']]; t = cv2.imdecode(np.frombuffer(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']], np.uint8), 1); q = lambda m: j['textures'][m['index']]['source']; pb = mat['pbrMetallicRoughness']
    if k_ == q(pb['baseColorTexture']): sw = med * np.clip(1 + .34 * g, .35, 2.2)[..., None] * (1.45 - .4 * vv)[..., None]
    elif k_ == q(mat['normalTexture']): dx = np.clip(cv2.Sobel(g, cv2.CV_32F, 1, 0) * 9, -46, 46); sw = np.stack([np.full_like(g, 248), np.full_like(g, 128), 128 - dx], -1)
    elif k_ == q(pb['metallicRoughnessTexture']): sw = np.full((sh_, sw_, 3), (0, 250, 255), np.float32)
    else: sw = np.zeros((sh_, sw_, 3), np.float32)
    t[sy:sy + sh_, sx:sx + sw_] = np.clip(sw, 0, 255).astype(np.uint8); img_new[im_['bufferView']] = cv2.imencode('.jpg', t, [1, 95])[1].tobytes()
# how far out the coat and collar stand at the back, so the locks lie on them and not in them
def back_z(x, y): m = (np.abs(P[:, 1] - y) < .016) & (np.abs(P[:, 0] - x) < .022) & (P[:, 2] < .03); return P[m, 2].min() if m.any() else -.09
rng = np.random.default_rng(7); V, N, Tn, UV, F = [], [], [], [], []; K, M = 14, 6; cnt = 0
layers = [  # locks, spread of the roots (deg), root height, tip height, width of the hang, how far off the back, thickness
    (15, 74, .866, (.565, .625), .078, .006, .0125), (13, 80, .880, (.60, .67), .088, .012, .0125), (11, 80, .893, (.65, .72), .092, .018, .0115)]
for nl, spr, yr, (t0, t1), hx, off, th in layers:
    for k in range(nl):
        f = (k / (nl - 1) * 2 - 1) if nl > 1 else 0; f += rng.normal(0, .04); an = np.radians(f * spr); y1 = t0 + (t1 - t0) * (abs(f) ** 1.5 * .8 + rng.random() * .75); s = np.linspace(0, 1, K); y = yr + (y1 - yr) * s
        # roots on the head, then over the collar, then down the back; the sides are drawn in behind the shoulders
        xr, zr = .062 * np.sin(an), -.022 - .058 * np.cos(an); q = np.clip(s / .42, 0, 1); q = q * q * (3 - 2 * q); xt = f * hx * (1 + .12 * np.sin(s * 3)); wav = rng.uniform(.006, .014) * np.sin(s * rng.uniform(3.5, 5.5) + rng.uniform(0, 6)) * s; curl = rng.choice([-1, 1]) * rng.uniform(.010, .024) if abs(f) < .5 else np.sign(f) * rng.uniform(.014, .034)
        x = xr * (1 - q) + xt * q + wav + curl * np.clip((s - .6) / .4, 0, 1) ** 2; zt = np.array([back_z(a, c_) for a, c_ in zip(x, y)]); zt = np.minimum(np.convolve(np.pad(zt, 2, 'edge'), np.ones(5) / 5, 'valid'), zt) - off - .016 * np.clip((.77 - y) / .10, 0, 1); z = zr * (1 - q) + zt * q - .014 * np.clip((s - .65) / .35, 0, 1) ** 2
        z = np.minimum(z, np.where(y < .84, zt, 0)); z = np.convolve(np.pad(z, 1, 'edge'), [.25, .5, .25], 'valid'); C = np.stack([x, y, z], 1); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); out = np.stack([np.sin(an) * .6 * np.ones(K), np.zeros(K), -np.ones(K)], 1); out -= (out * d).sum(1, keepdims=True) * d; out /= np.linalg.norm(out, axis=1, keepdims=True); sd = np.cross(d, out)
        r = th * rng.uniform(.85, 1.15) * np.interp(s, [0, .15, .45, .8, 1], [.7, 1, .95, .45, .02]); a = np.arange(M) / M * 2 * np.pi
        for i in range(K):
            ring = C[i] + r[i] * (np.cos(a)[:, None] * sd[i] + .48 * np.sin(a)[:, None] * out[i]); nn = np.cos(a)[:, None] * sd[i] * .85 + np.sin(a)[:, None] * out[i]; nn += out[i] * np.where(np.sin(a) > -.3, .28, 0)[:, None];   # soft, mostly outward: a round lock would catch the rim light all over and look like wire
            V.append(ring); N.append(nn / np.linalg.norm(nn, axis=1, keepdims=True)); Tn.append(np.c_[np.repeat(d[i][None], M, 0), np.ones(M)]); UV.append(np.stack([(sx + 14 + ((k * 137 + nl * 61) % 580) + 52 * (.5 - .5 * np.cos(a)) + 26 * (np.sin(a) > 0)) / W, np.full(M, (sy + 12 + (sh_ - 24) * s[i]) / H)], 1))
            if i < K - 1:
                for m in range(M): a0, a1 = cnt + i * M + m, cnt + i * M + (m + 1) % M; F += [(a0, a1, a0 + M), (a1, a1 + M, a0 + M)]
        cnt += K * M
V, N, Tn, UV = map(np.vstack, (V, N, Tn, UV)); F = np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
if ((fn * N[F].mean(1)).sum(1) < 0).mean() > .5: F = F[:, ::-1]
new = {'POSITION': V, 'NORMAL': N, 'TANGENT': Tn, 'TEXCOORD_0': UV}; J0 = np.zeros((cnt, 4)); J0[:, 0] = hd; W0 = np.zeros((cnt, 4)); W0[:, 0] = 1 if D['WEIGHTS_0'].dtype == np.float32 else np.iinfo(D['WEIGHTS_0'].dtype).max; new['JOINTS_0'], new['WEIGHTS_0'] = J0, W0
extra = {i: np.vstack([D[k], new.get(k, np.zeros((cnt, D[k].shape[1])))]).astype(D[k].dtype) for k, i in A.items()}; assert len(P) + cnt < 65535; extra[p['indices']] = np.vstack([IX, (F.reshape(-1, 1) + len(P))]).astype(IX.dtype); print('locks', sum(l[0] for l in layers), 'points', cnt, 'lowest', V[:, 1].min().round(3), 'furthest back', V[:, 2].min().round(3))
out = bytearray(); keepv = {a['bufferView'] for k, a in enumerate(j['accessors']) if k not in extra} | {i['bufferView'] for i in j['images']}
for k, v in enumerate(j['bufferViews']):
    o = v.get('byteOffset', 0); d = img_new.get(k) or B[o:o + v['byteLength']] if k in keepv else b'\0\0\0\0'; out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    if k not in keepv: v.pop('byteStride', None)
for i, X in extra.items():
    out += b'\0' * (-len(out) % 4); a = j['accessors'][i]; d = X.tobytes(); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), 'target': 34963 if i == p['indices'] else 34962}); a['bufferView'] = len(j['bufferViews']) - 1; a.pop('byteOffset', None); a['count'] = len(X); out += d
    if 'min' in a: a['min'], a['max'] = X.min(0).tolist(), X.max(0).tolist()
out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); Q = json.dumps(j, separators=(',', ':')).encode(); Q += b' ' * (-len(Q) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Q) + len(out)) + struct.pack('<II', len(Q), 0x4E4F534A) + Q + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', sys.argv[2])
