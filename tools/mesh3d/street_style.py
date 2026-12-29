#!/usr/bin/env python3
"""Awar's sunglasses slim and fitted like the art; Shanti's street clothes cut to her size with real folds, a clean collar and crisp lettering (Amber, Dec 29 2026: "look stupid", "stylish, not boxy").
street_style.py awar|shanti   (starts from /home/claude/bk/r4)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
from PIL import Image, ImageDraw, ImageFont
R = 'assets/models3d/'; BK = '/home/claude/bk/r4/'; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def awar():
    e = Ed(BK + 'awar_street.glb'); H = e.pos('Head'); mats = e.j['materials']; mi = {m.get('name'): i for i, m in enumerate(mats)}
    e.parts = [q for q in e.parts if mats[q['mat']].get('name') not in ('CW_Lens', 'CW_Frame')]
    mats[mi['CW_Lens']]['pbrMetallicRoughness'] = dict(baseColorFactor=[.004, .004, .006, 1], metallicFactor=0, roughnessFactor=.22); mats[mi['CW_Frame']]['pbrMetallicRoughness'] = dict(baseColorFactor=[.007, .007, .008, 1], metallicFactor=0, roughnessFactor=.45)
    zf = lambda x: .0805 - (np.abs(x) / .034) ** 2 * .0155; V = {0: [], 1: []}; F = {0: [], 1: []}
    def grid(m, G):
        n = len(V[m]); a, b = G.shape[:2]; V[m] += list(G.reshape(-1, 3))
        for i in range(a - 1):
            for k in range(b - 1): p = n + i * b + k; F[m] += [(p, p + b, p + 1), (p + 1, p + b, p + b + 1)]
    for s in (1, -1):
        cx, cy, hw, hh, r = .0182, .0378, .0150, .0088, .0036; t = np.linspace(0, 2 * np.pi, 49)[:-1]; n = 5.5; bx = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / n) * hw; by = np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / n) * hh; by = by * (1 - .10 * (bx / hw)) + .0009 * (bx / hw); ring = np.c_[cx + bx, cy + by]; ring = np.vstack([ring, ring[:1]])
        rad = np.linspace(0, 1, 7)[:, None, None]; g = np.array([cx, cy]) + (ring - [cx, cy])[None] * rad; grid(0, np.dstack([g[..., 0] * s, g[..., 1], zf(g[..., 0]) + .0008 * (1 - rad[..., 0] ** 2)]))
        d = ring - [cx, cy]; d /= np.linalg.norm(d, axis=1, keepdims=True); L = []
        for o, dz in ((-.0003, .0009), (.0010, .0008), (.0012, -.0008), (-.0002, -.0010), (-.0003, .0009)): p = ring + d * o; L.append(np.c_[p[:, 0] * s, p[:, 1], zf(p[:, 0]) + dz])
        grid(1, np.array(L))
        t = np.linspace(0, 1, 9); tx = .0332 + .0075 * np.sin(np.pi * .5 * np.minimum(1, t * 1.6)); tz = zf(.0332) - t * .062; ty = .0425 - .003 * t ** 3; grid(1, np.array([np.c_[(tx + a) * s, ty + b, tz] for a, b in ((-.0005, -.0013), (.0006, -.0013), (.0006, .0013), (-.0005, .0013), (-.0005, -.0013))]))
    t = np.linspace(-.0042, .0042, 7); grid(1, np.array([np.c_[t, .0415 + .0010 * (1 - (t / .0042) ** 2) + b, zf(t) + a] for a, b in ((.0008, -.0008), (.0008, .0008), (-.0008, .0008), (-.0008, -.0008), (.0008, -.0008))]))
    B = np.stack([e.rt, e.up, e.fwd]); base = next(q for q in e.parts if q['J'] is not None)
    for m, nm in ((0, 'CW_Lens'), (1, 'CW_Frame')):
        P = np.array(V[m]); T = np.array(F[m]); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        if m == 0: fl = N[:, 2] < 0; N[fl] *= -1
        J = np.zeros((len(P), 4), int); J[:, 0] = e.k('Head'); W = np.zeros((len(P), 4)); W[:, 0] = 1; o = dict(base); o.update(P=P @ B + H, N=N @ B, U=np.full((len(P), 2), .5), T=T, J=J, W=W, G=None, C=None, K=[], mat=mi[nm]); e.parts.append(o)
    e.save(R + 'awar_aries/awar_street.glb')
def texels(q, S, A):   # values A at the points -> picture of them
    out = np.full((S, S, A.shape[1]), np.nan, np.float32); uv = q['U'] * S - .5
    for t in q['T']:
        a, b, c = uv[t]; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2; lo = np.clip(lo, 0, S); hi = np.clip(hi, 0, S)
        if (hi <= lo).any() or (hi - lo).max() > 600: continue
        yy, xx = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        w0 = ((b[1] - c[1]) * (xx - c[0]) + (c[0] - b[0]) * (yy - c[1])) / d; w1 = ((c[1] - a[1]) * (xx - c[0]) + (a[0] - c[0]) * (yy - c[1])) / d; w2 = 1 - w0 - w1; m = (w0 > -.35) & (w1 > -.35) & (w2 > -.35)
        if m.any(): W_ = np.clip(np.stack([w0[m], w1[m], w2[m]], 1), 0, 1); W_ /= W_.sum(1, keepdims=True); keep = np.isnan(out[yy[m], xx[m], 0]) | ((w0[m] >= 0) & (w1[m] >= 0) & (w2[m] >= 0)); out[yy[m][keep], xx[m][keep]] = (W_ @ A[t])[keep]
    return out
def shanti():
    import open3d as o3d
    e = Ed(BK + 'shanti_street.glb'); H = e.pos('Head'); B = np.stack([e.rt, e.up, e.fwd]); mats = e.j['materials']; ps = [q for q in e.parts if mats[q['mat']].get('name') == 'CW_Body']; print(len(ps))
    for q in e.parts:   # the top as wide as she is, shoulders with it; arms follow and are where they were from the elbow on
        nm = mats[q['mat']].get('name')
        if nm != 'CW_Body': continue
        v = (q['P'] - H) @ B.T; x, y, z = v.T; ax = np.abs(x); d = .0105 * st(-.235, -.17, y) * st(.02, .075, ax); arm = ax > .085 + .0; d = np.where(arm, .0105 * st(.125, .085, ax), d); v[:, 0] -= np.sign(x) * d; z0 = .022; v[:, 2] = np.where((y > -.235) & (y < -.10) & (ax < .085), z0 + (z - z0) * (1 - .06 * st(-.235, -.2, y)), z); q['P'] = v @ B + H
    q = max(ps, key=lambda q: len(q['P'])); v = (q['P'] - H) @ B.T; im = e.pic(q['mat']).copy(); S = im.shape[0]; T = q['T']; N = q['N'] @ B.T
    # folds: how much sky each point sees, near and wide
    sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(v.astype(np.float32)), o3d.core.Tensor(T.astype(np.uint32))); rg = np.random.default_rng(3); D = rg.normal(size=(72, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); ao = np.zeros((len(v), 2)); wt = np.zeros(len(v))
    for d in D:
        dd = np.where((N @ d)[:, None] < 0, -d, d); c = np.abs(N @ d); h = sc.cast_rays(o3d.core.Tensor(np.concatenate([v + N * .0012, dd], 1).astype(np.float32)))['t_hit'].numpy(); ao[:, 0] += c * np.clip(h / .03, 0, 1); ao[:, 1] += c * np.clip(h / .10, 0, 1); wt += c
    ao /= wt[:, None]; A = np.c_[v, N, ao]; M = texels(q, S, A.astype(np.float32)); ok = ~np.isnan(M[..., 0]); M = np.nan_to_num(M); X, Y, Z = M[..., 0], M[..., 1], M[..., 2]; I = im.astype(np.float32); mx, mn = I.max(2), I.min(2)
    torso = ok & (np.abs(X) < .078) & (Y > -.235) & (Y < -.02); cloth = ok & (mn > 128) & (mx - mn < 60) & (Y < -.03) & (Y > -.80)
    front = torso & (Z > .03) & (Y < -.075) & (np.abs(X) < .066) & (Y > -.19); cloth |= front & (mx - mn < 70)   # old lettering goes
    neck = .0; yc = -.062 - .020 * np.clip(1 - (X / .036) ** 2, 0, 1)   # collar line
    col = torso & (Y > -.11) & (np.abs(X) < .040) & (Z > -.01); cloth = np.where(col, Y < yc, cloth) & ok
    k1 = np.where(front, 1, np.clip((M[..., 6] - .55) / .42, 0, 1)); k2 = np.clip((M[..., 7] - .45) / .5, 0, 1); up = .5 + .5 * M[..., 4]; sh = .50 + .50 * (k1 ** .9 * .6 + k2 * .4); sh *= .90 + .10 * up; base = np.array([214, 205, 211], np.float32)   # blue, green, red
    lit = I.mean(2) / 235.; lit = np.where(front, 1, np.clip(lit, .80, 1.05)); new = base * sh[..., None] * lit[..., None]; new[..., 0] += (1 - sh) * 26; new[..., 2] += (1 - sh) * 10
    skin = np.array([38, 78, 142], np.float32); ref = ok & (mx - mn > 60) & (I[..., 2] > 90) & (Y > -.24) & (Y < -.18) & (Z > .04) & (np.abs(X) < .04); skin = np.median(I[ref], 0) if ref.sum() > 50 else skin; print('skin', skin, 'cloth', cloth.sum())
    out = np.where(cloth[..., None], new, I); sk = col & ~cloth & (Y > yc) & ((mn > 105) | (mx - mn < 45)); out[sk] = skin * (.86 + .14 * k2[sk])[:, None]
    rib = col & cloth & (Y > yc - .0075); out[rib] *= .90; seam = col & cloth & (np.abs(Y - (yc - .0078)) < .0007); out[seam] *= .62
    arm = ok & (np.abs(X) > .050) & (Y > -.23) & (Y < -.03) & (mx - mn > 48) & (I[..., 2] > 70) & ~cloth; lum = I @ [.11, .59, .3]; bl = cv2.GaussianBlur(lum * arm, (0, 0), 14) / np.maximum(cv2.GaussianBlur(arm.astype(np.float32), (0, 0), 14), 1e-3); out[arm] = skin * (np.clip(1 + .6 * (lum[arm] / np.maximum(bl[arm], 20) - 1), .75, 1.12) * (.88 + .12 * k2[arm]))[:, None]   # shoulders in one tone
    # lettering
    f = ImageFont.truetype(FONT, 330); w0 = Image.new('L', (2000, 560), 0); dr = ImageDraw.Draw(w0); bb = dr.textbbox((0, 0), 'BADDIE', font=f); w0 = Image.new('L', (bb[2] - bb[0] + 20, bb[3] - bb[1] + 20), 0); ImageDraw.Draw(w0).text((10 - bb[0], 10 - bb[1]), 'BADDIE', font=f, fill=255); L = np.asarray(w0).astype(np.float32) / 255; hw, hh, y0 = .052, .0170, -.124; gx = ((X / hw) * .5 + .5) * (L.shape[1] - 1); gy = ((y0 - Y) / hh * .5 + .5) * (L.shape[0] - 1); g = cv2.remap(cv2.GaussianBlur(L, (0, 0), 1.5), gx.astype(np.float32), gy.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) * (torso & (Z > .03)); out = out * (1 - g[..., None]) + np.array([26, 20, 24]) * g[..., None]
    mt = mats[q['mat']]   # the old lettering was pressed into the cloth as well
    fz = cv2.GaussianBlur((torso & (Z > .02) & (Y < -.075) & (Y > -.175) & (np.abs(X) < .07)).astype(np.float32), (0, 0), 3)[..., None]
    if 'normalTexture' in mt: nm_ = e.pic(q['mat'], 'normalTexture').astype(np.float32); f2 = cv2.resize(fz, (nm_.shape[1], nm_.shape[0])); f2 = f2.reshape(nm_.shape[0], nm_.shape[1], 1); nm_ = nm_ * (1 - f2) + np.array([255, 128, 128.]) * f2; mt['normalTexture'] = dict(mt['normalTexture'], index=e.addpic(np.clip(nm_, 0, 255).astype(np.uint8), 92)); print('relief off')
    sel = (np.abs(v[:, 0]) < .066) & (v[:, 1] < -.078) & (v[:, 1] > -.172) & (v[:, 2] > .03); key = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel(); n_ = key.max() + 1; import scipy.sparse as sp; t = key[T]; E = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); A_ = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n_, n_)).tocsr(); A_.data[:] = 1; A_ = sp.diags(1 / np.maximum(np.asarray(A_.sum(1)).ravel(), 1)) @ A_; NN = np.zeros((n_, 3)); NN[key] = N; ms = np.zeros(n_); ms[key] = sel
    for _ in range(14): NN += (A_ @ NN - NN) * (.7 * ms)[:, None]
    NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9); q['N'] = np.where(sel[:, None], NN[key] @ B, q['N'])
    e.parts and setpic(e, q['mat'], np.clip(out, 0, 255).astype(np.uint8)); m = mats[q['mat']]['pbrMetallicRoughness']; m['roughnessFactor'] = 1.0; m['metallicFactor'] = 0; e.save(R + 'shanti/shanti_street.glb')
def setpic(e, mat, a): m = e.j['materials'][mat]['pbrMetallicRoughness']; m['baseColorTexture'] = dict(m['baseColorTexture'], index=e.addpic(a, 93))
import subprocess; FONT = next((l.split(':')[0] for pat in ('Anton-Regular.', 'LiberationSansNarrow-Bold.', 'DejaVuSansCondensed-Bold.', 'LiberationSans-Bold.', 'DejaVuSans-Bold.') for l in subprocess.run(['fc-list'], capture_output=True, text=True).stdout.split('\n') if pat in l), None)
if __name__ == '__main__': [dict(shanti=shanti, awar=awar)[a]() for a in sys.argv[1:]]
