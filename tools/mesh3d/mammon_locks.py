#!/usr/bin/env python3
"""Mammon's hair cut free of his fur (Amber, Dec 29 2026: "looked like his hair was still fused to his back"): in the source both are one skin. Real locks grow from the back of the head, lie over the fur and swing on joints of their own;
what was hair on the fur becomes fur and stays with the back.   mammon_locks.py   (starts from /home/claude/bk/r4)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street_style import *
import open3d as o3d
e = Ed('/home/claude/bk/r4/mammon.glb'); H = e.pos('Head'); B = np.stack([e.rt, e.up, e.fwd]); mats = e.j['materials']; hk = [k for k, n in enumerate(e.jn) if n.startswith('SM_Hair_')]; head = e.k('Head'); rg = np.random.default_rng(11)
for q in e.parts:   # nothing of the body on the hair joints
    J = q['J'].copy(); J[np.isin(J, hk)] = head; q['J'] = J
q = max((q for q in e.parts if mats[q['mat']]['name'] == 'body'), key=lambda q: len(q['P'])); v = (q['P'] - H) @ B.T; im = e.pic(q['mat']).astype(np.float32); M = texels(q, im.shape[0], v.astype(np.float32)); ok = ~np.isnan(M[..., 0]); M = np.nan_to_num(M); X, Y, Z = np.moveaxis(M, -1, 0); lum = im.mean(2); warm = im[..., 2] - im[..., 0]
hr = ok & (Y > .0) & (Z < -.04) & (lum < 90); hair = np.median(im[hr], 0); fr = ok & (Y < -.12) & (Y > -.2) & (np.abs(X) > .12) & (Z < 0) & (lum < 70) & (warm < 6); fur = np.median(im[fr], 0); print('hair', hair, 'fur', fur)
b = ok & (Y < -.055) & (Y > -.30) & (Z < .03) & (np.abs(X) < .2) & ((warm > 5) & (warm < 24) & (lum < 75) | (lum > 75)); g = st(-.050, -.085, Y)[..., None] * b[..., None]; dk = fur * np.clip(lum / max(np.median(lum[b & (lum < 80)]), 8), .6, 1.5)[..., None]; dk = np.where((lum > 75)[..., None], fur * .8, dk); im = im * (1 - g) + dk * g; setpic(e, q['mat'], np.clip(im, 0, 255).astype(np.uint8))
# the surface seen from outside, round the upright axis
sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(v.astype(np.float32)), o3d.core.Tensor(q['T'].astype(np.uint32))); zc = -.01; AZ = np.radians(np.arange(-130, 131, 4)); YS = np.arange(-.36, .10, .008); aa, yy = np.meshgrid(AZ, YS); dr = np.stack([np.sin(aa), np.zeros_like(aa), -np.cos(aa)], -1); o_ = np.stack([np.zeros_like(aa), yy, np.full_like(aa, zc)], -1) + dr * .6; R = .6 - sc.cast_rays(o3d.core.Tensor(np.concatenate([o_, -dr], -1).astype(np.float32)))['t_hit'].numpy(); R[~np.isfinite(R)] = .09; R = np.clip(R, .06, .24); R = cv2.dilate(cv2.medianBlur(R.astype(np.float32), 3), np.ones((3, 3))); R = cv2.GaussianBlur(R, (0, 0), 1.6)
def rad(a, y): return cv2.remap(R, np.atleast_1d((a - AZ[0]) / (AZ[1] - AZ[0])).astype(np.float32)[None], np.atleast_1d((y - YS[0]) / (YS[1] - YS[0])).astype(np.float32)[None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]
at = lambda a, y, r: np.stack([np.sin(a) * r, y * np.ones_like(a), zc - np.cos(a) * r], -1)
lv = np.array([.015, -.065, -.145, -.215]); th = np.radians(np.linspace(-84, 84, 7)); K = np.array([[e.k(f'SM_Hair_R{i + 1}_{n + 1:02d}') for n in range(4)] for i in range(7)]); nar = lambda y: 1 - .52 * st(-.02, -.20, y)
for i in range(7):
    for n in range(4): e.W[K[i, n]][:3, 3] = at(np.array([th[i] * nar(lv[n])]), lv[n], rad(np.array([th[i] * nar(lv[n])]), np.array([lv[n]])) + (.0 if n == 0 else .008))[0] @ B + H
[e.setlocal(k) for k in range(len(e.jn))]
V, N, UV, F, W = [], [], [], [], []; KN, MR = 13, 7; cnt = 0
for nl, spr, yr, t0, t1, off, wd in ((15, 92, -.012, -.200, -.250, .010, .0150), (14, 86, .002, -.165, -.225, .017, .0150), (12, 78, .014, -.115, -.180, .022, .0140), (11, 68, .026, -.07, -.14, .024, .0130)):
    for m in range(nl):
        a0 = np.radians((m / (nl - 1) * 2 - 1) * spr + rg.normal(0, 2.5)); s = np.linspace(0, 1, KN); yt = t0 + (t1 - t0) * rg.random() + .05 * (abs(a0) / np.radians(spr)) ** 2; y = yr + rg.normal(0, .004) + (yt - yr) * s; a = a0 * nar(y) + rg.uniform(.03, .10) * np.sin(s * rg.uniform(3, 6) + rg.uniform(0, 6)) * s + rg.choice([-1, 1]) * rg.uniform(.02, .12) * np.clip((s - .6) / .4, 0, 1) ** 2
        r = rad(a, y); r = np.convolve(np.pad(r, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid') + off * np.interp(s, [0, .12, 1], [.0, .6, 1]) - .026 * np.clip(1 - s / .13, 0, 1) + .010 * np.clip((s - .7) / .3, 0, 1) ** 2 * rg.random(); C = at(a, y, r); d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); out = np.stack([np.sin(a), np.zeros(KN), -np.cos(a)], 1); out -= (out * d).sum(1, keepdims=True) * d; out /= np.linalg.norm(out, axis=1, keepdims=True); sd = np.cross(d, out); w_ = wd * rg.uniform(.85, 1.2) * np.interp(s, [0, .12, .45, .8, 1], [.25, .85, 1, .55, .03]); t = np.arange(MR) / MR * 2 * np.pi; u0 = rg.random() * .8
        for i in range(KN):
            V.append(C[i] + w_[i] * (np.cos(t)[:, None] * sd[i] + .36 * np.sin(t)[:, None] * out[i])); nn = np.cos(t)[:, None] * sd[i] * .7 + np.sin(t)[:, None] * out[i] + out[i] * .3; N.append(nn / np.linalg.norm(nn, axis=1, keepdims=True)); UV.append(np.c_[u0 + .2 * (.5 - .5 * np.cos(t)), np.full(MR, .02 + .96 * s[i])])
            g = np.exp(-(a[i] / nar(y[i]) - th) ** 2 / (2 * .17 ** 2)) + 1e-9; g[g < g.max() * .3] = 0; g /= g.sum(); lam = np.clip(np.interp(-y[i], -lv, np.arange(4)), 0, 3); L = np.array([np.clip(1 - abs(lam - n), 0, 1) for n in range(3)]); L[2] += np.clip(lam - 2, 0, 1); L /= L.sum(); f = st(.0, .16, s[i]); w = np.zeros(len(e.jn)); w[head] = 1 - f
            for c in range(7): w[K[c, :3]] += f * g[c] * L
            W += [w] * MR
            if i < KN - 1: F += [x for k in range(MR) for x in ((cnt + i * MR + k, cnt + i * MR + (k + 1) % MR, cnt + (i + 1) * MR + k), (cnt + i * MR + (k + 1) % MR, cnt + (i + 1) * MR + (k + 1) % MR, cnt + (i + 1) * MR + k))]
        cnt += KN * MR
P, N, UV, F, W = np.vstack(V), np.vstack(N), np.vstack(UV), np.array(F), np.array(W); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F = F[:, ::-1] if ((fn * N[F].mean(1)).sum(1) < 0).mean() > .5 else F
S = 512; g = cv2.GaussianBlur(rg.normal(0, 1, (S, S)).astype(np.float32), (0, 0), sigmaX=1.6, sigmaY=60); g2 = cv2.GaussianBlur(rg.normal(0, 1, (S, S)).astype(np.float32), (0, 0), sigmaX=6, sigmaY=90); g = g / g.std() * .16 + g2 / g2.std() * .16; pic = hair * np.clip(1 + g, .5, 1.7)[..., None] * np.linspace(1.08, .85, S)[:, None, None]; mats.append(dict(name='CW_Locks', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=e.addpic(np.clip(pic, 0, 255).astype(np.uint8), 92)), metallicFactor=0, roughnessFactor=.8)))
J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True); o = dict(q); o.update(P=P @ B + H, N=N @ B, U=UV % 1 if UV.max() <= 1 else UV, T=F, J=J, W=w, G=None, C=None, K=[], mat=len(mats) - 1); e.parts.append(o); print('locks', len(P), len(F)); e.save('assets/models3d/mammon/mammon.glb')
