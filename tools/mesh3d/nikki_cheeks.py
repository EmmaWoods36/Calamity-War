"""Nikki after nikki_calm.py: "add a little fat to her cheeks" (Aaron, Dec 25 2026), and a blink that closes on her lash line.
   nikki_cheeks.py in.glb out.glb amount   (amount in face-picture pixels, about 24)
The cheeks are one smooth push in space applied to everything it reaches, so seams stay shut and the painting and expressions are untouched."""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import LinearNDInterpolator, PchipInterpolator
g = Glb(sys.argv[1]); j = g.j; B = g.B; amt = float(sys.argv[3]); mid = next(i for i, m in enumerate(j['materials']) if m.get('name') == 'CW_Face'); fw, up, rt = [np.asarray(v, float) for v in (g.fwd, g.up, g.rt)]
def arr(i, k=3):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; assert a['componentType'] == 5126 and 'sparse' not in a
    return np.ndarray((a['count'], k), np.float32, B, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or 4 * k, 4))
me, p = next((m, q) for m in j['meshes'] for q in m['primitives'] if q.get('material') == mid); at = p['attributes']; P = arr(at['POSITION']); H = g.img(j['textures'][j['materials'][mid]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']).shape[0]
uv = arr(at['TEXCOORD_0'], 2).astype(float) * [1024, H]; X, Y = uv.T; c = (abs(X - 512) < 300) & (Y > 100) & (Y < 900); px = abs(np.polyfit(X[c], P[c].astype(float) @ rt, 1)[0]); sx = np.sign(np.polyfit(X[c], P[c].astype(float) @ rt, 1)[0])
# --- blink: the painted lash line comes down onto the closing line, the open eye folds away behind it
D = arr(p['targets'][me['extras']['targetNames'].index('eyeBlink')]['POSITION']); q0 = P.astype(float) @ up; q = q0 + D.astype(float) @ up; U = np.where(X > 512, 1025 - X, X)
lid = PchipInterpolator([60, 112, 170, 228, 286, 334, 372], [240, 236, 239, 244, 266, 306, 348]); low = PchipInterpolator([60, 92, 110, 156, 227, 290, 332, 372], [288, 300, 346, 376, 386, 381, 366, 345]); inx = (U > 58) & (U < 376) & (np.linalg.norm(D, axis=1) > 0); L, W = lid(np.clip(U, 60, 372)) + 13, low(np.clip(U, 60, 372)); E = inx & (Y > L) & (Y < W + 5)
uvq = np.unique(np.round(uv, 2), axis=0, return_index=True)[1]; Q = LinearNDInterpolator(uv[uvq], q0[uvq]); crease = PchipInterpolator([20, 60, 112, 190, 262, 322, 372], [186, 182, 176, 168, 180, 214, 262])
for side in (0, 1):   # the crease and everything above it stay put; the lash line travels whole; the lid stretches between them; one smooth closed curve just above the lower lid
    sel = (X > 512) if side else (X < 512); mx = lambda u: 1025 - u if side else u; xs = np.arange(74, 366, 6.); ln = Q(np.c_[mx(xs), low(xs) - 16]); t = np.polyval(np.polyfit(xs, ln, 3), xs); T = lambda u: np.interp(u, xs, t); f = lambda u: np.clip((u - 16) / 50, 0, 1) * np.clip((376 - u) / 16, 0, 1)
    i = np.nonzero(E & sel)[0]; D[i] += ((T(U[i]) + 7 * px - q[i]) * 1.).astype(np.float32)[:, None] * up.astype(np.float32); D[i] -= (fw * 30 * 7.2e-5).astype(np.float32)
    k = np.nonzero(sel & (U > 16) & (U < 376) & (Y <= lid(np.clip(U, 60, 372)) + 13) & (Y > 60))[0]; Lk = lid(np.clip(U[k], 60, 372)) + 13; ck = np.minimum(crease(np.clip(U[k], 20, 372)) + 10, Lk - 34); drop = T(U[k]) - Q(np.c_[mx(np.clip(U[k], 74, 366)), Lk]); drop = np.where(np.isfinite(drop), drop, 0); a = np.clip((Y[k] - ck) / np.maximum(Lk - 30 - ck, 4), 0, 1)
    fd = (D[k].astype(float) @ fw); D[k] = (((drop * a * f(U[k]))[:, None] * up) + fd[:, None] * a[:, None] * fw).astype(np.float32); print('blink', len(i), len(k))
ac = j['accessors'][p['targets'][me['extras']['targetNames'].index('eyeBlink')]['POSITION']]; ac['min'], ac['max'] = D.min(0).tolist(), D.max(0).tolist()
# --- cheeks
_, ix = np.unique(np.round(uv, 2), axis=0, return_index=True); LP = LinearNDInterpolator(uv[ix], P[ix].astype(float)); C = {s: LP([[512 + s * 270, 580]])[0] for s in (1, -1)}
def bump(V):
    f = np.zeros(len(V)); grad = np.zeros((len(V), 3)); d = np.zeros((len(V), 3)); J = []
    for s, c0 in C.items():
        u = rt * sx * s * .68 + fw * .8; r = (V - c0) / px; a, b, e = r @ rt, r @ up, r @ fw; vb = np.where(b < 0, 210, 125.); w = np.exp(-(a / 175) ** 2 - (b / vb) ** 2 - (e / 210) ** 2); J.append((u, amt * w[:, None] * (-2) * (a[:, None] / 175 ** 2 * rt + (b / vb ** 2)[:, None] * up + e[:, None] / 210 ** 2 * fw))); d += (amt * px * w)[:, None] * u
    return d, J
seen = set()
for m in j['meshes']:
    for q_ in m['primitives']:
        a = q_['attributes']; i = a['POSITION']
        if i in seen: continue
        seen.add(i); V = arr(i); d, J = bump(V.astype(float)); mv = abs(d).max(1) > .02 * px
        if not mv.any(): continue
        N = arr(a['NORMAL']); n = N.astype(float)
        for u, G in J: n -= G * (n @ u)[:, None] / (1 + G @ u)[:, None]
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); N[mv] = n[mv].astype(np.float32); V[mv] += d[mv].astype(np.float32); A = j['accessors'][i]; A['min'], A['max'] = V.min(0).tolist(), V.max(0).tolist(); print(j['materials'][q_.get('material', 0)].get('name'), int(mv.sum()))
b = bytes(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); b += b'\0' * (-len(b) % 4); j['buffers'][0]['byteLength'] = len(b); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(b)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(b), b'BIN\0') + b)
