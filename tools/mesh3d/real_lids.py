#!/usr/bin/env python3
"""Real eyelids for the drawn faces (Dec 27 2026). make_face.py closed the eyes by stretching the drawing down, and a brow that sits right on the eye was
stretched down with it: a black smear over both eyes. Now the drawing stays still in a blink and two lids slide down over it: skin taken from just above and
below the eye, the closed lashes drawn on, folded flat into the upper lash line when the eyes are open. The open face is untouched.
    real_lids.py in.glb out.glb"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import median_filter, maximum_filter1d, gaussian_filter1d
def main(src, dst):
    g = Glb(src); j = g.j; B = g.B; mi, pi, p = next((a, b, q) for a, m in enumerate(j['meshes']) for b, q in enumerate(m['primitives']) if 'targets' in q and j['materials'][q['material']].get('name') == 'CW_Face')
    me = j['meshes'][mi]; assert len(me['primitives']) == 1 and not me.get('extras', {}).get('realLids'), 'already done or not a drawn face'
    names = me['extras']['targetNames']; at = {k: g.acc(v) for k, v in p['attributes'].items()}; NC_, NR_ = 81, 79; n = NC_ * NR_; uv = at['TEXCOORD_0'][:n].astype(float); P = at['POSITION'][:n].astype(float); assert abs(uv[0, 0] + uv[80, 0] - 1) < 1e-3
    mt = j['materials'][p['material']]; bi = j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; ei = j['textures'][mt['emissiveTexture']['index']]['source'] if 'emissiveTexture' in mt else None
    tx = g.img(bi).astype(np.float32); H, W = tx.shape[:2]; u = W / 3.72; px = uv * [W, H]; row = lambda r: px[r * NC_:(r + 1) * NC_]; xs = np.arange(W); cv_ = lambda r: np.interp(xs, row(r)[:, 0], row(r)[:, 1]); U, L = cv_(17) + .034 * u, cv_(25) - .034 * u
    skin = np.median(np.concatenate([tx[int(L[int(W / 2 + s * u)] + .32 * u):int(L[int(W / 2 + s * u)] + .42 * u), int(W / 2 + s * u - 12):int(W / 2 + s * u + 12)].reshape(-1, 3) for s in (1, -1)]), 0); far = np.linalg.norm((tx - skin) * [.7, 1, 1], axis=-1); ink = far > max(38, .3 * np.linalg.norm(skin)); wide = (L - U) > .012 * u
    y0, y1 = int(U[wide].min() - .45 * u), int(L[wide].max() + .35 * u); S = np.zeros((y1 - y0, W, 4), np.float32); EM = np.zeros((y1 - y0, W, 3), np.float32); lids = []
    for s in (-1, 1):
        side = wide & ((xs - W / 2) * s > .15 * u) & ((xs - W / 2) * s < 1.75 * u); q = np.nonzero(side)[0]; inn, out = int(.18 * u), int(.08 * u); a, b = q.min() - (inn if s > 0 else out), q.max() + (out if s > 0 else inn); X = np.arange(a, b + 1); mid = (U + L) / 2; top, bot = np.zeros(len(X)), np.zeros(len(X))
        for k, x in enumerate(X):
            y = int(min(U[x], mid[x])); lim = int(y - .17 * u); c = y
            while c > lim and ink[max(0, c - 4):c, x].any(): c -= 1
            if c <= lim: top[k] = np.nan
            else:
                d = c - 4
                while d > c - .2 * u and not ink[d, x]: d -= 1
                top[k] = c - min(.05 * u, (c - d) * .5)
            y = int(max(L[x], mid[x])); lim = int(y + .17 * u); c = y
            while c < lim and ink[c + 1:c + 5, x].any(): c += 1
            bot[k] = c + .03 * u
        bad = np.isnan(top); reach = np.nanmedian(U[X] - top); top[bad] = U[X][bad] - min(max(reach, .06 * u), .105 * u); top = gaussian_filter1d(np.minimum(median_filter(top, 31), top + 3), 5); bot = gaussian_filter1d(maximum_filter1d(median_filter(bot, 15), int(.16 * u)), 6)
        # colours of the skin right above and below, spread over the lid
        def edge(line, d):
            c = np.array([np.median(tx[int(v + min(0, d)):int(v + max(0, d)) + 1, x], 0) for v, x in zip(line, X)]); w = (np.linalg.norm((c - skin) * [.7, 1, 1], axis=1) < 30).astype(float); wf = gaussian_filter1d(w, 30) + 1e-3; return np.stack([(gaussian_filter1d(c[:, i] * w, 30) + 1e-3 * skin[i]) / wf for i in range(3)], 1)
        T, D_ = edge(top - 3, -5), edge(bot + 3, 5); T = np.maximum(T, D_ * .82); T = T * .7 + D_ * .3; yy = np.arange(y0, y1)[:, None] + .5; f = np.clip((yy - top) / (bot - top), 0, 1); col = T[None] * (1 - f[..., None]) + D_[None] * f[..., None]
        t = np.clip((X - q.min()) / (q.max() - q.min()), 0, 1); o = t if s > 0 else 1 - t   # 0 inner corner, 1 outer
        meet = U[X] + .72 * (L[X] - U[X]); meet = gaussian_filter1d(meet, 6); lw = u * (.022 + .052 * np.sin(np.pi * np.clip(o * .82 + .12, 0, 1)) ** .8) * np.clip(np.minimum((X - a), (b - X)) / (.05 * u), 0, 1); shade = 1 - .10 * np.exp(-np.clip(meet - yy, 0, None) / (.10 * u)) * (yy < meet); col = col * shade[..., None]
        line = np.clip((lw / 2 - np.abs(yy - meet)) / 1.6 + .5, 0, 1)[..., None] * (lw > 1)[None, :, None]; dk = np.percentile(tx[int(U[q].min() - .05 * u):int(L[q].max()), q.min():q.max()].reshape(-1, 3), 4, axis=0); dk = np.minimum(dk, 34); col = col * (1 - line) + dk * line
        al = np.clip(np.minimum((yy - top) / 5, (bot - yy) / 5), 0, 1) * np.clip(np.minimum(X - a, b - X) / (.04 * u), 0, 1)[None]; al = np.maximum(al, line[..., 0] * (al > 0)); S[:, a:b + 1, :3] = col; S[:, a:b + 1, 3] = al * 255; lids.append((s, X, top, bot))
    # ---- the two lids as geometry on the face's own surface
    KD = {k: g.acc(p['targets'][i]['POSITION'])[:n].astype(float) for i, k in enumerate(names)}; KD['pain'] = KD['pain'] - .5 * KD['eyeBlink']; at_uv = LinearNDInterpolator(px, np.hstack([P, at['NORMAL'][:n]] + [KD[k] for k in names])); E = abs((P[40 * NC_ + 50] - P[40 * NC_ + 30]) @ g.rt) / (abs(px[40 * NC_ + 50, 0] - px[40 * NC_ + 30, 0]) / u)
    from scipy.spatial import cKDTree
    allv = np.hstack([P, at['NORMAL'][:n]] + [KD[k] for k in names]); near = cKDTree(px)
    def surf(q): r = at_uv(q); m = ~np.isfinite(r).all(1); r[m] = allv[near.query(q[m])[1]] if m.any() else r[m]; return r
    V, N, UV, F = [], [], [], []; DK = {k: [] for k in names}; nx, nf = 30, 11
    for s, X, top, bot in lids:
        xq = np.linspace(X[0] + 1, X[-1] - 1, nx); tq, bq = np.interp(xq, X, top) - 2, np.interp(xq, X, bot) + 2; uq = np.maximum(np.interp(xq, xs, U), tq + 2); fr = np.linspace(0, 1, nf)[:, None]; R = np.broadcast_to(uq, (nf, nx)).copy();   # folded flat into the lash line: no area, nothing to see
        C = tq + (bq - tq) * fr; Xg = np.broadcast_to(xq, R.shape); get = lambda Y: surf(np.stack([Xg.ravel(), Y.ravel()], 1)); r_, c_ = get(R), get(C); h_ = get(R + (C - R) * .55); assert np.isfinite(r_).all() and np.isfinite(c_).all()
        rest = r_[:, :3]; b0 = len(V) * nx * nf; V.append(rest); N.append(c_[:, 3:6]); UV.append(np.stack([Xg.ravel() / W, (C.ravel() - y0) / (y1 - y0)], 1))
        for i, k in enumerate(names): d = r_[:, 6 + 3 * i:9 + 3 * i]; DK[k].append(c_[:, :3] + .022 * E * g.fwd - rest if k == 'eyeBlink' else h_[:, 6 + 3 * i:9 + 3 * i] + h_[:, :3] + .022 * E * g.fwd - rest if k == 'pain' else d)
        ix = np.arange(nx * nf).reshape(nf, nx) + b0; qd = np.stack([ix[:-1, :-1], ix[1:, :-1], ix[1:, 1:], ix[:-1, 1:]], -1).reshape(-1, 4); F.append(np.vstack([qd[:, [0, 1, 2]], qd[:, [0, 2, 3]]]))
    V, N, UV, F = np.vstack(V), np.vstack(N), np.vstack(UV), np.vstack(F); DK = {k: np.vstack(v) for k, v in DK.items()}; cl = V + DK['eyeBlink']; nn = np.cross(cl[F[:, 1]] - cl[F[:, 0]], cl[F[:, 2]] - cl[F[:, 0]]) @ g.fwd; F = F if nn.sum() > 0 else F[:, ::-1]
    # ---- the drawing itself keeps still in a blink, and only half as much of the old stretch is left when he is hurt: none
    for k in ('eyeBlink', 'pain'):
        ac = j['accessors'][p['targets'][names.index(k)]['POSITION']]; bv = j['bufferViews'][ac['bufferView']]; arr = np.ndarray((ac['count'], 3), np.float32, B, bv.get('byteOffset', 0) + ac.get('byteOffset', 0), (bv.get('byteStride', 0) or 12, 4)); arr[:n] = 0 if k == 'eyeBlink' else KD['pain']; ac['min'], ac['max'] = arr.min(0).tolist(), arr.max(0).tolist()
    def put(arr, target=None):
        while len(B) % 4: B.append(0)
        o = len(B); B.extend(arr.tobytes()); v = dict(buffer=0, byteOffset=o, byteLength=arr.nbytes)
        if target: v['target'] = target
        j['bufferViews'].append(v); return len(j['bufferViews']) - 1
    def acc(arr, kind, mm=False, target=34962):
        a = dict(bufferView=put(arr, target), componentType={np.dtype('f4'): 5126, np.dtype('u2'): 5123, np.dtype('u1'): 5121}[arr.dtype], count=len(arr), type=kind)
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        j['accessors'].append(a); return len(j['accessors']) - 1
    def tex(im):
        ok, png = cv2.imencode('.png', np.clip(im, 0, 255).astype(np.uint8)); j['images'].append(dict(bufferView=put(np.frombuffer(png.tobytes(), np.uint8)), mimeType='image/png', name='CW_Lids')); j.setdefault('samplers', []).append(dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)); j['textures'].append(dict(source=len(j['images']) - 1, sampler=len(j['samplers']) - 1)); return len(j['textures']) - 1
    m2 = json.loads(json.dumps(mt)); m2['pbrMetallicRoughness']['baseColorTexture'] = dict(index=tex(S)); m2['alphaMode'] = 'BLEND'
    if ei is not None:
        em = g.img(ei).astype(np.float32); em = cv2.resize(em, (W, H)) if em.shape[:2] != (H, W) else em; yk = int(np.median(L[wide]) + .4 * u); k = np.median(em[yk - 8:yk + 8, int(W / 2 + .9 * u):int(W / 2 + 1.1 * u)].reshape(-1, 3), 0) / np.maximum(skin, 1); m2['emissiveTexture'] = dict(index=tex(S[..., :3] * k))
    j['materials'].append(m2); c = len(V); J0 = np.repeat(at['JOINTS_0'][:1], c, 0); W0 = np.repeat(at['WEIGHTS_0'][:1], c, 0).astype(np.float32)
    A = dict(POSITION=acc(V.astype(np.float32), 'VEC3', True), NORMAL=acc(N.astype(np.float32), 'VEC3'), TEXCOORD_0=acc(UV.astype(np.float32), 'VEC2'), JOINTS_0=acc(J0, 'VEC4'), WEIGHTS_0=acc(W0, 'VEC4'))
    if 'COLOR_0' in at: A['COLOR_0'] = acc(np.ones((c, at['COLOR_0'].shape[1]), np.float32), 'VEC%d' % at['COLOR_0'].shape[1])
    me['primitives'].append(dict(attributes=A, indices=acc(F.astype(np.uint16).ravel(), 'SCALAR', target=34963), material=len(j['materials']) - 1, targets=[dict(POSITION=acc(DK[k].astype(np.float32), 'VEC3', True)) for k in names])); me['extras']['realLids'] = 1
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(os.path.basename(dst), 'lids', c, 'E', round(E, 4))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
