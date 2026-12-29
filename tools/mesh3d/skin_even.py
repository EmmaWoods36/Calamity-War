#!/usr/bin/env python3
"""One even skin (Amber, Dec 29 2026).  baburu_new|baburu_street: smooth forehead without the shiny ridge, face, neck and body in one brown.  rikku: the scrap of her old throat off the new neck.
diastre: the slick ponytail and grin back on the suit (Aaron), with eyes.   skin_even.py job ..."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *; from tidy_cut import raster; from scipy.spatial import cKDTree; import scipy.sparse as sp
R = 'assets/models3d/'; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def baburu(n):
    e = Ed(R + 'baburu/%s.glb' % n); H = e.pos('Head'); h = (H - e.pos('LeftFoot')) @ e.up; M = lambda q: e.j['materials'][q['mat']]; body = next(q for q in e.parts if M(q).get('name') == 'CW_Body'); sheets = [q for q in e.parts if M(q).get('name') == 'CW_FaceSheet']; sim = e.pic(sheets[0]['mat']).astype(int); hs = cv2.cvtColor(sim.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(int); ok = (hs[..., 0] > 4) & (hs[..., 0] < 18) & (hs[..., 1] > 80) & (hs[..., 2] > 90); tone = np.median(sim[ok], 0); print(n, 'tone', tone[::-1])
    fr = np.stack([e.rt, e.up, e.fwd], 1); im = e.pic(body['mat']).astype(np.float32); S = im.shape[0]; yy, xx, tr, w = raster(body, S); L = (body['P'] - H) @ fr / h; pos = (L[body['T'][tr]] * w[..., None]).sum(1); hv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2HSV)[yy, xx].astype(int); c = im[yy, xx]; head = (pos[:, 1] > -.055) & (np.hypot(pos[:, 0], pos[:, 2]) < .13)
    skin = (hv[:, 0] >= 3) & (hv[:, 0] <= 14) & (hv[:, 1] > 95) & (hv[:, 1] < 195) & (hv[:, 2] > 75); front = head & (pos[:, 2] > .02) & (pos[:, 1] > .0) & (pos[:, 1] < .102 - 9 * np.maximum(np.abs(pos[:, 0]) - .012, 0) ** 2); skin |= front | head & (pos[:, 1] > -.03) & (np.hypot(pos[:, 0], pos[:, 2]) < .085) & (pos[:, 2] > -.03) & (hv[:, 0] <= 17) & (hv[:, 1] > 90) & (hv[:, 2] > 55)
    l = c @ [.11, .59, .3]; med = np.median(l[skin]); r = np.clip(l / med, .55, 1.25) ** .4; r[front] = 1; r = np.where(head, 1 + (r - 1) * .35, r); new = tone * r[:, None]; a = np.ones(len(c)); c2 = np.where(skin[:, None], new, c); im[yy, xx] = c2
    cov = np.zeros((S, S), np.uint8); cov[yy, xx] = 1; im = cv2.inpaint(np.clip(im, 0, 255).astype(np.uint8), (cv2.dilate(cov, np.ones((5, 5))) & (1 - cov)).astype(np.uint8), 2, cv2.INPAINT_TELEA); m = M(body); m['pbrMetallicRoughness']['baseColorTexture']['index'] = e.addpic(im, 94)
    nm = e.pic(body['mat'], 'normalTexture'); mr = e.pic(body['mat'], 'metallicRoughnessTexture'); k = np.zeros((S, S), np.float32); k[yy[skin], xx[skin]] = 1; k = cv2.dilate(k, np.ones((5, 5)))
    for key, pic, flat, f in (('normalTexture', nm, (255, 128, 128), .85), ('metallicRoughnessTexture', mr, (0, 205, 255), 1.)):
        kk = cv2.resize(k, pic.shape[1::-1])[..., None] * f; o = np.clip(pic * (1 - kk) + np.array(flat, np.float32) * kk, 0, 255).astype(np.uint8); t = e.addpic(o, 88); (m if key == 'normalTexture' else m['pbrMetallicRoughness'])[key]['index'] = t
    for q in sheets: M(q)['pbrMetallicRoughness']['roughnessFactor'] = .8
    # the forehead: one smooth dome across all its pieces
    P = [body] + sheets; allp = np.vstack([q['P'] for q in P]); u, inv = np.unique(np.round(allp, 5), axis=0, return_inverse=True); inv = inv.ravel(); off = np.cumsum([0] + [len(q['P']) for q in P]); T = np.vstack([inv[q['T'] + o] for q, o in zip(P, off)]); nn = len(u); i = np.r_[T[:, 0], T[:, 1], T[:, 2]]; j = np.r_[T[:, 1], T[:, 2], T[:, 0]]; A = sp.coo_matrix((np.ones(len(i)), (i, j)), (nn, nn)).tocsr(); A = ((A + A.T) > 0).astype(float); Mx = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A; l0 = (u - H) @ fr / h
    z = st(.060, .072, l0[:, 1]) * st(.0, .03, l0[:, 2]) * (np.abs(l0[:, 0]) < .08) * (1 - st(.115, .14, l0[:, 1])); e_ = np.sort(np.c_[i, j], 1); ue, cn = np.unique(e_, axis=0, return_counts=True); rim = np.zeros(nn); rim[np.unique(ue[cn == 1])] = 1; far_ = np.ones(nn) - rim
    for _ in range(3): far_ = np.minimum(far_, 1 - .34 * (A @ (far_ < .99 - .0) > 0) * (far_ >= .99)) if _ == 0 else far_
    dr = cKDTree(l0[rim > 0]).query(l0)[0] if rim.any() else np.full(nn, 9.); z = z * st(.0, .012, dr); v = u.copy()   # open edges stay where they are, so nothing shrinks
    for _ in range(0): v = v + (z * .6)[:, None] * (Mx @ v - v)
    print('forehead points', int((z > .3).sum()), 'moved', np.abs(v - u).max().round(4)); fn = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]]); N = np.zeros_like(v); [np.add.at(N, T[:, k_], fn) for k_ in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    zn = st(.045, .06, l0[:, 1]) * st(.0, .02, l0[:, 2]) * (np.hypot(l0[:, 0], l0[:, 2]) < .12) * (l0[:, 1] < .13); fi = np.where(zn > 0)[0]; dd, nb = cKDTree(l0[fi]).query(l0[fi], k=60, distance_upper_bound=.022); w_ = np.where(np.isfinite(dd), np.exp(-(np.where(np.isfinite(dd), dd, 9) / .011) ** 2), 0); ok_ = N[fi] @ np.array(e.fwd) > .0; NN = np.vstack([N[fi] * ok_[:, None], np.zeros((1, 3))]); av = (NN[np.minimum(nb, len(fi))] * w_[..., None]).sum(1); av /= np.maximum(np.linalg.norm(av, axis=1, keepdims=True), 1e-9); m_ = N[fi] * (1 - zn[fi, None]) + av * zn[fi, None]; N[fi] = m_ / np.maximum(np.linalg.norm(m_, axis=1, keepdims=True), 1e-9)   # one soft curve of light across the whole forehead, seams included
    hd = (l0[:, 1] > -.05) & (np.hypot(l0[:, 0], l0[:, 2]) < .13) & (l0[:, 2] > -.02)
    for q, o in zip(P, off): ii = inv[o:o + len(q['P'])]; q['P'] = v[ii]; ch = hd[ii]; q['N'][ch] = N[ii][ch]
    e.save(R + 'baburu/%s.glb' % n)
def rikku():
    e = Ed(R + 'rikku/rikku_suit.glb'); H = e.pos('Head'); h = (H - e.pos('LeftFoot')) @ e.up
    for q in e.parts:
        nm = e.j['materials'][q['mat']].get('name'); 
        if nm == 'CW_Neck': e.j['materials'][q['mat']]['pbrMetallicRoughness']['baseColorTexture']['index'] = e.addpic(np.clip(e.pic(q['mat']).astype(float) * 1.07, 0, 255).astype(np.uint8), 95); continue
        if not nm or not nm.startswith('body'): continue
        hr = e.share(q, [k for k, n in enumerate(e.jn) if 'Hair' in n]); v = (q['P'] - H) / h; y = v @ e.up; r = np.hypot(v @ e.rt, v @ e.fwd); x = ((y < -.014) & (r < .062) & (hr < .3))[q['T']]; x = (x.sum(1) >= 2) & (y[q['T']].mean(1) < -.019); q['T'] = q['T'][~x]; print(nm, 'throat', x.sum()) if x.any() else 0
    e.parts = [q for q in e.parts if len(q['T'])]; e.save(R + 'rikku/rikku_suit.glb')
def diastre():
    p = R + 'diastre/diastre_suit.glb'; e = Ed(p); o = Ed('/home/claude/bk/v155/diastre_suit.glb'); H, Ho = e.pos('Head'), o.pos('Head'); keep = ('CW_Body', 'CW_Wrist', 'CW_Hands'); e.parts = [q for q in e.parts if e.j['materials'][q['mat']].get('name') in keep]
    dead = [k for k, n in enumerate(e.jn) if 'Hair' in n]; dn = {e.joints[k] for k in dead}; kp = [k for k in range(len(e.jn)) if k not in dead]; re_ = -np.ones(len(e.jn), int); re_[kp] = np.arange(len(kp)); hk = re_[e.k('Head')]
    for q in e.parts: q['J'] = np.where(re_[q['J']] < 0, hk, re_[q['J']])
    for nd in e.nodes:
        if 'children' in nd: nd['children'] = [c for c in nd['children'] if c not in dn]
    e.joints = [e.joints[k] for k in kp]; e.jn = [e.jn[k] for k in kp]; e.W = e.W[kp]; lut = {}
    for k in sorted((k for k, n in enumerate(o.jn) if 'SM_' in n), key=lambda k: k):
        W = o.W[k].copy(); W[:3, 3] += H - Ho; pk = o.pj(k); lut[k] = e.addjoint(o.jn[k], W, lut.get(pk, e.k(o.jn[pk]) if o.jn[pk] in e.jn else e.k('Head')))
    for k, n in enumerate(o.jn):
        if k not in lut: lut[k] = e.k(n) if n in e.jn else e.k('Head')
    L = np.array([lut[k] for k in range(len(o.jn))]); h = (Ho - o.pos('LeftFoot')) @ o.up
    for q in o.parts:
        nm = o.j['materials'][q['mat']].get('name'); z = dict(q); v = (q['P'] - Ho) / h
        if nm == 'CW_Body':
            hd = o.share(q, o.under('Head') | {o.k('Neck')}); y = v @ o.up; im = o.pic(q['mat']); S = im.shape[0]; uv = np.clip((q['U'][q['T']].mean(1) * S).astype(int), 0, S - 1); c = im[uv[:, 1], uv[:, 0]].astype(int); warm = (c[:, 2] > c[:, 0] * 1.3); t = (hd[q['T']] > .5).all(1) & (y[q['T']].min(1) > -.075) & (warm | (y[q['T']].min(1) > -.03)); z['T'] = q['T'][t]; z = o.tidy(z); print('head', t.sum())
            # eyes: her art's ember irises on the blank whites
            yy, xx, tr, w = raster(z, S); P = ((z['P'] - Ho) / h)[z['T'][tr]]; P = (P * w[..., None]).sum(1); x_, y_, f_ = P @ o.rt, P @ o.up, P @ o.fwd; hs = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[yy, xx].astype(int); wh = (hs[:, 1] < 60) & (hs[:, 2] > 130) & (f_ > .03) & (y_ > .015) & (np.abs(x_) < .06)
            for s in (1, -1):
                e_ = wh & (x_ * s > .004); cx, cy = np.median(x_[e_]), np.median(y_[e_]); print('eye', cx.round(4), cy.round(4), e_.sum(), 'size', np.ptp(np.percentile(x_[e_], [3, 97])).round(4), np.ptp(np.percentile(y_[e_], [3, 97])).round(4)); cx -= s * .002; cy += .0008; d = np.hypot((x_ - cx) * 1.0, y_ - cy); ey = (x_ * s > .004) & (hs[:, 1] < 110) & (hs[:, 2] > 95) & (f_ > .03); r = .0062
                for r0, col in ((r, (18, 16, 24)), (r * .84, (38, 92, 214)), (r * .42, (10, 8, 14))): k = ey & (d < r0); im[yy[k], xx[k]] = col
                k = ey & (np.hypot(x_ - cx + .0018, y_ - cy - .002) < .0011); im[yy[k], xx[k]] = (245, 245, 250)
            o.im[o.j['textures'][o.j['materials'][q['mat']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']] = cv2.imencode('.jpg', im, [1, 94])[1].tobytes()
        elif not (nm or '').startswith('Ponytail'): continue
        z['P'] = z['P'] + H - Ho; z['J'] = L[z['J']]; z['mat'] = e.takemat(o, q['mat'], 'CW_SlickHead' if nm == 'CW_Body' else nm); z['node'] = None; e.parts.append(z)
    [e.setlocal(k) for k in range(len(e.jn))]; e.save(p)
if __name__ == '__main__':
    for a in sys.argv[1:]: (baburu(a) if a.startswith('baburu') else dict(rikku=rikku, diastre=diastre)[a]())
