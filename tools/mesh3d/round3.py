#!/usr/bin/env python3
"""Amber's list, Dec 29 2026 late morning: Dante's mane swings (it hung on his neck and back), Nikki's hair without the wet white flecks, Nico's outfit filled out to his own build.   round3.py dante|nikki|nico"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *; from tidy_cut import raster; import scipy.sparse as sp
R = 'assets/models3d/'; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def dense(e, q): d = np.zeros((len(q['P']), len(e.jn))); np.add.at(d, (np.arange(len(d))[:, None], q['J']), q['W']); return d
def put(q, d): j = np.argsort(-d, 1)[:, :4]; w = np.take_along_axis(d, j, 1); q['J'], q['W'] = j, w / np.maximum(w.sum(1, keepdims=True), 1e-9)
def dante():
    p = R + 'dante_aries/dante_aries.glb'; e = Ed(p); H = e.pos('Head'); h = (H - e.pos('LeftFoot')) @ e.up; q = e.parts[0]; fr = np.stack([e.rt, e.up, e.fwd], 1); v = (q['P'] - H) @ fr / h; x, y, z = v.T; ch = [-.085, -.05, -.017, .017, .05, .085]; lv = [.045, -.02, -.075, -.125]; ids = []
    for i, cx in enumerate(ch):
        pk = e.k('Head'); row = []
        for n, yy in enumerate(lv): m = (np.abs(x - cx) < .02) & (np.abs(y - yy) < .02) & (z < -.01); zz = np.percentile(z[m], 25) if m.sum() > 5 else -.05 - .04 * n; M = np.eye(4); M[:3, :3] = fr; M[:3, 3] = H + fr @ (np.array([cx * (.8 if n == 0 else 1), yy, zz + .012]) * h); pk = e.addjoint('SM_Hair_R%d_%02d' % (i + 1, n + 1), M, pk); row.append(pk)
        ids.append(row)
    d = dense(e, q); f = st(.075, .0, y) * st(-.18, -.115, y) * st(-.012, -.045, z) * (1 - st(.085, .13, np.abs(x))); g = np.exp(-((x[:, None] - np.array(ch)) / .022) ** 2) + 1e-9; g /= g.sum(1, keepdims=True); L = np.stack([np.interp(-y, [-a for a in lv], np.eye(4)[n]) for n in range(4)], 1); d *= (1 - f)[:, None]
    for i in range(6):
        for n in range(4): d[:, ids[i][n]] += f * g[:, i] * L[:, n]
    put(q, d); print('dante mane', int((f > .3).sum())); e.save(p)
def nikki():
    p = R + 'nikki/nikki.glb'; e = Ed(p); H = e.pos('Head'); h = (H - e.pos('LeftFoot')) @ e.up; mn = lambda q: e.j['materials'][q['mat']]
    for q in e.parts:
        nm = mn(q).get('name')
        if nm not in ('body', 'CW_HairBack') or q['K']: continue
        if nm == 'CW_HairBack' and q['U'] is None: continue
        hr = e.share(q, [k for k, n in enumerate(e.jn) if 'Hair' in n]) + e.share(q, [e.k('Head')]); im = e.pic(q['mat']); S = im.shape[0]; yy, xx, tr, w = raster(q, S); hv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[yy, xx].astype(int); hs = (hr[q['T'][tr]] * w).sum(1) > .5; skin = (hv[:, 0] > 5) & (hv[:, 0] < 20) & (hv[:, 1] > 60) & (hv[:, 2] > 110); m = hs & ~skin; red = m & (hv[:, 1] > 90) & (hv[:, 2] > 40) & (hv[:, 2] < 170) & ((hv[:, 0] < 8) | (hv[:, 0] > 165)); med = np.median(im[yy[red], xx[red]], 0); c = im[yy, xx].astype(float); l = c @ [.11, .59, .3]; lm = med @ [.11, .59, .3]; odd = m & ((hv[:, 1] < 75) & (hv[:, 2] > 45) | (l > lm * 2.1)); print(nm, 'hair colour', med[::-1], 'texels', m.sum(), 'flecks', odd.sum())
        c[odd] = med * np.clip(.75 + .25 * l[odd] / 90, .7, 1.05)[:, None]; c[m] = c[m] * .7 + med * np.clip((l[m] / lm) ** .7, .35, 1.5)[:, None] * .3; im = im.copy(); im[yy, xx] = np.clip(c, 0, 255); M = mn(q); M['pbrMetallicRoughness']['baseColorTexture']['index'] = e.addpic(im, 94); k = np.zeros((S, S), np.float32); k[yy[m], xx[m]] = 1; k = cv2.dilate(k, np.ones((5, 5)))
        for key, flat, f in (('normalTexture', (255, 128, 128), .7), ('metallicRoughnessTexture', (0, 200, 255), 1.)):
            pic = e.pic(q['mat'], key)
            if pic is None: continue
            kk = cv2.resize(k, pic.shape[1::-1])[..., None] * f; t = e.addpic(np.clip(pic * (1 - kk) + np.array(flat, np.float32) * kk, 0, 255).astype(np.uint8), 88); (M if key == 'normalTexture' else M['pbrMetallicRoughness'])[key]['index'] = t
        # softer shading: normals averaged over neighbours, so facets do not flash
        u, inv = np.unique(np.round(q['P'], 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[q['T']]; n = len(u); i = np.r_[T[:, 0], T[:, 1], T[:, 2]]; j = np.r_[T[:, 1], T[:, 2], T[:, 0]]; A = sp.coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); Mx = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; fn = np.cross(u[T[:, 1]] - u[T[:, 0]], u[T[:, 2]] - u[T[:, 0]]); N = np.zeros_like(u); [np.add.at(N, T[:, a], fn) for a in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        for _ in range(2): N = N + Mx @ N; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        hv_ = hr > .5; q['N'] = q['N'].copy(); q['N'][hv_] = N[inv][hv_]
    e.save(p)
def nico():
    b, p = Ed(R + 'nico/nico.glb') if os.path.exists(R + 'nico/nico.glb') else Ed(R + 'nico/nico_locs.glb'), R + 'nico/nico_tunic.glb'; e = Ed(p); ys = np.arange(-.78, -.045, .02)
    def prof(o):
        H = o.pos('Head'); h = (H - o.pos('LeftFoot')) @ o.up; W, D_ = [], []; A = []
        for q in o.parts:
            if q['J'] is None or q['K']: continue
            a = o.share(q, [k for k, n in enumerate(o.jn) if re.search('Arm|Hand|Head|Hair|Neck', n)]); v = (q['P'] - H) / h; A.append(np.c_[v @ o.rt, v @ o.up, v @ o.fwd][a < .35])
        A = np.vstack(A)
        for y in ys: m = np.abs(A[:, 1] - y) < .014; W.append(np.percentile(np.abs(A[m, 0]), 95) if m.sum() > 8 else np.nan); D_.append(np.ptp(np.percentile(A[m, 2], [4, 96])) if m.sum() > 8 else np.nan)
        return np.array(W), np.array(D_), H, h
    wb, db, *_ = prof(b); wa, da, H, h = prof(e); fx = np.clip(wb / wa, 1.0, 1.32); fz = np.clip(db / da, 1.0, 1.25); sm = lambda f: np.convolve(np.pad(np.nan_to_num(f, nan=1.), 3, 'edge'), np.ones(7) / 7, 'valid'); fx, fz = np.maximum(sm(fx), 1.10), np.maximum(sm(fz), 1.08); print('wider', dict(zip(ys[::4].round(2), fx[::4].round(2))), 'deeper', fz[::4].round(2))
    seg = {s: [e.pos(s + n) for n in ('Arm', 'ForeArm', 'Hand')] for s in ('Left', 'Right')}; leg = {s: [e.pos(s + n) for n in ('UpLeg', 'Leg', 'Foot')] for s in ('Left', 'Right')}
    def about(P, a, c): t = np.clip(((P - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1); return a + t[:, None] * (c - a), t
    for q in e.parts:
        nm = e.j['materials'][q['mat']].get('name')
        if q['J'] is None or nm not in ('CW_Body', 'CW_Neck'): continue
        P = q['P'].copy(); v = (P - H) / h; y = v @ e.up; gx, gz = np.interp(y, ys, fx), np.interp(y, ys, fz)
        if nm == 'CW_Neck': k = 1.16; P = H + (y * h)[:, None] * e.up + (v @ e.rt * h * k)[:, None] * e.rt + (v @ e.fwd * h * k)[:, None] * e.fwd; q['P'] = P; continue
        arm = e.share(q, [k for k, n in enumerate(e.jn) if re.search('Arm$|Hand', n)]); lg = e.share(q, [k for k, n in enumerate(e.jn) if re.search('Leg$', n)]); ft = e.share(q, [k for k, n in enumerate(e.jn) if re.search('Foot|Toe', n)]); tor = np.clip(1 - arm - lg - ft, 0, 1); zc = .015; top = st(-.05, -.09, y)
        D = np.zeros_like(P); D += (tor * top * (gx - 1) * (v @ e.rt) * h)[:, None] * e.rt + (tor * top * (gz - 1) * ((v @ e.fwd) - zc) * h)[:, None] * e.fwd
        for s, sd in (('Left', 1), ('Right', -1)):
            S = (v @ e.rt) * sd > 0; a, c, w_ = seg[s]; p1, t1 = about(P, a, c); p2, t2 = about(P, c, w_); d1, d2 = np.linalg.norm(P - p1, axis=1), np.linalg.norm(P - p2, axis=1); near = np.where((d1 < d2)[:, None], p1, p2); k = np.where(d1 < d2, .26, .26 - .16 * t2); D += (S * arm * k)[:, None] * (P - near)
            a, c, w_ = leg[s]; p1, t1 = about(P, a, c); p2, t2 = about(P, c, w_); d1, d2 = np.linalg.norm(P - p1, axis=1), np.linalg.norm(P - p2, axis=1); near = np.where((d1 < d2)[:, None], p1, p2); k = np.where(d1 < d2, .20, .20 - .08 * t2); off = P - near; off -= np.outer(off @ e.up, e.up); D += (S * lg * k)[:, None] * off
        q['P'] = P + D
    e.save(p)
if __name__ == '__main__': [dict(dante=dante, nikki=nikki, nico=nico)[a]() for a in sys.argv[1:]]
