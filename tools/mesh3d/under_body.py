"""Skin under fused hair / capes. The 3D generator never made a back or the backs of the arms where long hair or a cape lay on them, so
the body is hollow there as soon as he moves (Diastre, Mammon; Amber, Dec 25 2026). This adds a smooth torso and upper arms a hair's
breadth inside the real skin, shaped from the skin that is there, coloured like it and following the same bones.
under_body.py in.glb out.glb [--legs]"""
import sys, os, re, json, struct
import numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fix_weights import load, view
from rebind_hair import texture
src, out = sys.argv[1:3]; j, b = load(src); p = j['meshes'][0]['primitives'][0]; A = p['attributes']; assert 'indices' not in p
V = {n: view(j, b, i) for n, i in A.items()}; P = V['POSITION'][0].astype(float); W = V['WEIGHTS_0'][0].astype(float); W /= W.sum(1, keepdims=True); JN = V['JOINTS_0'][0].astype(int); UV = V['TEXCOORD_0'][0]
N = [re.sub('^mixamorig:?', '', j['nodes'][x].get('name', '')) for x in j['skins'][0]['joints']]; ibm = view(j, b, j['skins'][0]['inverseBindMatrices'])[0].reshape(-1, 4, 4); jp = {n: np.linalg.inv(m.T)[:3, 3] for n, m in zip(N, ibm)}
D = np.zeros((len(P), len(N)))
for k in range(4): np.add.at(D, (np.arange(len(P)), JN[:, k]), W[:, k])
has = lambda r: D[:, [i for i, n in enumerate(N) if re.fullmatch(r, n)]].sum(1)
X = np.asarray(texture(j, b, p))[..., :3]; X = (X * 255 if X.max() <= 1.01 else X).astype(np.uint8); h, w = X.shape[:2]; px = (np.clip((UV[:, 1] % 1 * (h - 1)).astype(int), 0, h - 1), np.clip((UV[:, 0] % 1 * (w - 1)).astype(int), 0, w - 1))
hsv = cv2.cvtColor(X, cv2.COLOR_RGB2HSV)[px].astype(int); skin = (hsv[:, 0] >= 6) & (hsv[:, 0] <= 22) & (hsv[:, 1] > 60) & (hsv[:, 2] > 70); area = np.repeat(np.linalg.norm(np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3]), axis=1), 3); skin &= area > 0
up = jp['Head'] - jp['Hips']; up /= np.linalg.norm(up); H = np.ptp(P @ up); fwd = sum(jp[s + 'ToeBase'] - jp[s + 'Foot'] for s in ('Left', 'Right')); fwd -= up * (fwd @ up); fwd /= np.linalg.norm(fwd)
lab = cv2.cvtColor(cv2.GaussianBlur(X, (0, 0), 4), cv2.COLOR_RGB2LAB).astype(float); new = {n: [] for n in A}
def tube(name, a, c, sel, t0, t1, mirror, nh=18, na=28, inset=.004):
    ax = c - a; L = np.linalg.norm(ax); ax /= L; e1 = fwd - ax * (fwd @ ax); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); q = P[sel] - a; t = q @ ax / L; x, y = q @ e1, q @ e2; th = np.arctan2(y, x) % (2 * np.pi); r = np.hypot(x, y)
    G = np.full((nh, na), np.nan); ti = np.linspace(t0, t1, nh); dt = (t1 - t0) / (nh - 1); ta = np.arange(na) * 2 * np.pi / na
    for i in range(nh):
        near = np.abs(t - ti[i]) < dt * .8
        for k in range(na):
            m = near & (np.abs((th - ta[k] + np.pi) % (2 * np.pi) - np.pi) < np.pi / na * 1.2)
            if m.sum() >= 2: G[i, k] = np.percentile(r[m], 45)
    here = np.zeros((nh, na), bool); aq = P[solid] - a; at_ = aq @ ax / L; ax_, ay_ = aq @ e1, aq @ e2; ath = np.arctan2(ay_, ax_) % (2 * np.pi); ar = np.hypot(ax_, ay_)   # every bit of the body's own surface, clothes too
    got = ~np.isnan(G); print(name, 'skin found on', f'{got.mean():.0%}', 'of the tube')
    fb = np.where(np.isnan(G), np.nan, G)
    if mirror:   # nothing at the back: as deep as the front is, smoothed
        mk = (na // 2 - np.arange(na)) % na; ref = G[:, mk]; ref = np.where(np.isnan(ref), np.nanmedian(G, 1, keepdims=True), ref); ref = np.where(np.isnan(ref), np.nanmedian(G), ref)
    else: ref = np.nanmedian(G, 1, keepdims=True); ref = np.repeat(np.where(np.isnan(ref), np.nanmedian(G), ref), na, 1)
    ref = gaussian_filter(ref, (1.5, 2.0), mode=('nearest', 'wrap')); F = np.where(got, G, ref); K = got.astype(float)
    for _ in range(60): F = np.where(got, G, .5 * gaussian_filter(F, (1, 1.2), mode=('nearest', 'wrap')) + .5 * (.75 * F + .25 * ref))
    F = gaussian_filter(F, (.6, .7), mode=('nearest', 'wrap')); F = np.minimum(F, np.where(got, G, F))
    ci, ck = np.round((at_ - t0) / dt).astype(int), np.round(ath / (2 * np.pi / na)).astype(int) % na; ok_ = (ci >= 0) & (ci < nh); ok_[ok_] &= (ar[ok_] < F[ci[ok_], ck[ok_]] * 1.3) & (ar[ok_] > F[ci[ok_], ck[ok_]] * .6); np.add.at(cnt := np.zeros((nh, na)), (ci[ok_], ck[ok_]), 1); here = cnt >= 2
    gap = ~here; gp = np.hstack([gap] * 3).astype(np.uint8); gp = cv2.morphologyEx(gp, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)); g1 = cv2.dilate(gp, np.ones((3, 3), np.uint8)); use = cv2.dilate(gp, np.ones((5, 5), np.uint8))[:, na:2 * na] > 0
    F = F - H * (inset + .008 * gaussian_filter((1 - gp[:, na:2 * na]).astype(float), (.8, .8), mode=('nearest', 'wrap')))   # deeper where it slips under real skin
    Q = a + (ti[:, None, None] * L) * ax + F[..., None] * (np.cos(ta)[None, :, None] * e1 + np.sin(ta)[None, :, None] * e2); idx = np.nonzero(sel)[0]; tr = cKDTree(P[idx]); d, n = tr.query(Q.reshape(-1, 3), 24); wt = 1 / (d + .01 * H) ** 2; R = (D[idx][n] * wt[..., None]).sum(1); R[:, [i for i, x_ in enumerate(N) if re.search('Hair|Hand|Leg', x_)]] = 0; R = gaussian_filter(R.reshape(nh, na, -1), (1, 1.5, 0), mode=('nearest', 'wrap', 'nearest')).reshape(nh * na, -1); R /= R.sum(1, keepdims=True)
    top = np.argsort(-R, 1)[:, :4]; val = np.take_along_axis(R, top, 1); val /= val.sum(1, keepdims=True); du = np.roll(Q, -1, 1) - np.roll(Q, 1, 1); dv = np.gradient(Q, axis=0); nn = np.cross(du, dv); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); cen = Q.mean(1, keepdims=True); sg = np.sign(((Q - cen) * nn).sum()); nn = (nn * sg).reshape(-1, 3)
    med = np.median(lab[px][sel], 0); med[0] += 6; sc = np.linalg.norm(lab - med, axis=-1); fl = cv2.blur(sc.astype(np.float32), (41, 41)); py, px2 = np.unravel_index(fl[30:-30, 30:-30].argmin(), (h - 60, w - 60)); c0 = np.array([px2 + 30.5, py + 30.5]); gu, gv = np.meshgrid(np.sin(ta), np.linspace(-1, 1, nh)); uvg = np.stack([(c0[0] + gu * 18) / w, (c0[1] + gv * 18) / h], -1).reshape(-1, 2)   # a calm patch of his own skin
    tri = []
    for i in range(nh - 1):
        for k in range(na):
          if use[i, k] or use[i + 1, (k + 1) % na]: a0, b0, c0, d0 = i * na + k, i * na + (k + 1) % na, (i + 1) * na + k, (i + 1) * na + (k + 1) % na; tri += [(a0, b0, d0), (a0, d0, c0)]
    tri = np.array(tri); QQ = Q.reshape(-1, 3); f = np.cross(QQ[tri[:, 1]] - QQ[tri[:, 0]], QQ[tri[:, 2]] - QQ[tri[:, 0]])
    if (f * nn[tri[:, 0]]).sum() < 0: tri = tri[:, ::-1]
    v = tri.ravel(); new['POSITION'].append(QQ[v]); new['NORMAL'].append(nn[v]); new['TEXCOORD_0'].append(uvg[v]); new['JOINTS_0'].append(top[v]); new['WEIGHTS_0'].append(val[v])
solid = (area > 0) & ~((hsv[:, 0] >= 165) | (hsv[:, 0] <= 5)) & (D[:, [i for i, n in enumerate(N) if 'Hair' in n]].sum(1) < .3)
tor = skin & (has('Hips|Spine.*|.*Shoulder|Neck') > .55); tube('torso', jp['Hips'], jp['Neck'], tor, .1, 1.0, True, nh=24, na=36)
for s in ('Left', 'Right'): tube(s + ' arm', jp[s + 'Arm'], jp[s + 'ForeArm'], skin & (has(f'{s}Arm|{s}ForeArm') > .5), -.12, 1.45 if '--long' in sys.argv else 1.12, False)
for n, i in A.items():
    m = V[n][1]; a = j['accessors'][i]; dt = V[n][0].dtype; v = np.vstack(new[n]); v = np.round(v * np.iinfo(dt).max) if n == 'WEIGHTS_0' and dt.kind == 'u' else v; arr = np.vstack([V[n][0], v.astype(dt)])
    while len(b) % 4: b = b + b'\0' if isinstance(b, bytes) else (b.append(0) or b)
    o = len(b); b += arr.tobytes(); j['bufferViews'].append(dict(buffer=0, byteOffset=o, byteLength=arr.nbytes, target=34962)); a.update(bufferView=len(j['bufferViews']) - 1, count=len(arr)); a.pop('byteOffset', None)
    if 'min' in a: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
j['buffers'][0]['byteLength'] = len(b); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); b = bytes(b) + b'\0' * (-len(b) % 4)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(b), b'BIN\0') + b); print('->', out, 'triangles added', sum(len(x) for x in new['POSITION']) // 3)
