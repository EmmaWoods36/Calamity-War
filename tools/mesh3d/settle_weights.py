#!/usr/bin/env python3
"""Stop a body from stretching like rubber (Amber, Dec 23 2026: Mammon and Diastre "too stretchy like squish toys").

1) --cape R: cloth hanging further than R (fraction of height) from every body bone stops following arms and legs and
   hangs from the spine / hips by height, blended in over the last third so there is no seam.
2) --hair LO HI: hair by colour (hue band): never follows arms, legs or hips; it hangs from head / neck / upper spine by height.
3) smoothing: neighbouring skin points share their weights over a few steps, so a bend spreads over the muscle instead of
   tearing one row of triangles. Fingers keep their exact weights.
Only JOINTS_0 / WEIGHTS_0 change.   settle_weights.py in.glb out.glb [--cape .085] [--hair 330 15] [--steps 14]
"""
import argparse, re, sys, os
import numpy as np, scipy.sparse as sp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fix_weights import load, save, view, write, seg_dist
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--cape', type=float, default=0); ap.add_argument('--hair', type=float, nargs=2); ap.add_argument('--sat', type=float, default=.55); ap.add_argument('--steps', type=int, default=14); o = ap.parse_args()
js, b = load(o.src); skin = js['skins'][0]; N = [js['nodes'][j].get('name', '') for j in skin['joints']]
ibm = view(js, b, skin['inverseBindMatrices'])[0].reshape(-1, 4, 4); jp = np.array([np.linalg.inv(m.T)[:3, 3] for m in ibm]); ix = {re.sub('^mixamorig:?', '', n): i for i, n in enumerate(N)}
prims = [p for m in js['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']]
D = []
for p in prims:
    A = p['attributes']; P, _ = view(js, b, A['POSITION']); J, jm = view(js, b, A['JOINTS_0']); W, wm = view(js, b, A['WEIGHTS_0']); W = W.astype(float); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    T = view(js, b, p['indices'])[0].reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); D.append((p, P, J, jm, W, wm, T))
P = np.vstack([d[1] for d in D]).astype(float); off = np.cumsum([0] + [len(d[1]) for d in D]); T = np.vstack([d[6] + off[i] for i, d in enumerate(D)])
up = jp[ix['Head']] - jp[ix['Hips']]; up /= np.linalg.norm(up); h = P @ up; H = np.ptp(h)
_, wid = np.unique(np.round(P / H * 2e4).astype(np.int64), axis=0, return_inverse=True); wid = wid.ravel(); n = wid.max() + 1; cnt = np.bincount(wid)
R = np.zeros((n, len(N)))
for i, d in enumerate(D):
    for k in range(4): np.add.at(R, (wid[off[i]:off[i + 1]], d[2][:, k]), d[4][:, k])
R /= cnt[:, None]; Q = np.stack([np.bincount(wid, P[:, k]) / cnt for k in range(3)], 1); hq = Q @ up
limb = np.array([bool(re.search('Arm|Hand|Leg|Foot|Toe', x)) for x in N]); arm = np.array([bool(re.search('Arm|Hand', x)) for x in N]); fing = np.array([bool(re.search('Hand', x)) for x in N])
def hang(names):   # weights by height along these bones
    L = sorted((jp[ix[x]] @ up, ix[x]) for x in names if x in ix); z = [a for a, _ in L]; G = np.zeros((n, len(N)))
    for k in range(len(L)): e = np.zeros(len(L)); e[k] = 1; G[:, L[k][1]] = np.interp(hq, z, e)
    return G
if o.cape:
    segs = [('Hips', 'Spine'), ('Spine', 'Spine1'), ('Spine1', 'Spine2'), ('Spine2', 'Neck'), ('Neck', 'Head')] + [(s + a, s + c) for s in ('Left', 'Right') for a, c in (('Shoulder', 'Arm'), ('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg'), ('Leg', 'Foot'), ('Foot', 'ToeBase'))]
    lim = lambda a: (1.0 if re.search('UpLeg|Shoulder', a) else 1.75 if re.search('Hips|Spine|Neck', a) else 1.15 if re.search('Leg|Foot', a) else .85)
    fwd = sum(jp[ix[s + 'ToeBase']] - jp[ix[s + 'Foot']] for s in ('Left', 'Right')); fwd -= up * (fwd @ up); fwd /= np.linalg.norm(fwd)
    S = np.array([seg_dist(Q, jp[ix[a]], jp[ix[c]]) / lim(a) for a, c in segs]); near = S.argmin(0); dist = S.min(0) / H; mid = np.array([(jp[ix[a]] + jp[ix[c]]) / 2 for a, c in segs])[near]
    back = -((Q - mid) @ fwd) / H   # how far behind the nearest bone: a cape is behind him, boots and belts are not
    k = np.clip(np.minimum((back - .035) / .02, 1), 0, 1) * np.clip((dist - o.cape * .67) / (o.cape * .33), 0, 1); k[hq > jp[ix['Neck']] @ up] = 0; k[R[:, fing].sum(1) > .3] = 0
    keep = R.copy(); keep[:, limb] = 0; R = R * (1 - k[:, None]) + hang(['Hips', 'Spine', 'Spine1', 'Spine2']) * k[:, None]; loose = k > .6; print('cape points', int((k > .5).sum()), 'of', n)
if o.hair:
    sys.path.insert(0, '.'); import colorsys; from rebind_hair import texture
    lab = np.zeros(n, bool)
    for i, d in enumerate(D):
        uv = view(js, b, d[0]['attributes']['TEXCOORD_0'])[0]; X = texture(js, b, d[0]); a, c = X.shape[:2]; C = X[np.clip((uv[:, 1] % 1 * (a - 1)).astype(int), 0, a - 1), np.clip((uv[:, 0] % 1 * (c - 1)).astype(int), 0, c - 1)]
        s = np.array([colorsys.rgb_to_hsv(*x) for x in C]); hu = s[:, 0] * 360; lo, hi = o.hair; ok = ((hu >= lo) | (hu <= hi) if lo > hi else (hu >= lo) & (hu <= hi)) & (s[:, 1] >= o.sat); np.logical_or.at(lab, wid[off[i]:off[i + 1]], ok)
    t = wid[T]
    for _ in range(2): m = lab[t].sum(1) >= 2; lab[t[m].ravel()] = True
    lab &= (R[:, fing].sum(1) < .2) & (hq > jp[ix['Hips']] @ up - .12 * H)
    te = t[lab[t].all(1)]; g = sp.coo_matrix((np.ones(len(te) * 2), (np.r_[te[:, 0], te[:, 1]], np.r_[te[:, 1], te[:, 2]])), (n, n)); from scipy.sparse.csgraph import connected_components; _, co = connected_components(g, False); hd = np.bincount(co, (hq > jp[ix['Neck']] @ up) & lab); sz = np.bincount(co); lab &= (hd[co] > 5) | ((sz[co] > 60) & (R[:, limb].sum(1) < .5))   # real hair: joined to the head, or a big lock down the back
    loose = lab; bad = lab & ((R[:, limb].sum(1) + R[:, ix['Hips']]) > .02)
    R[lab] = hang(['Spine1', 'Spine2', 'Neck', 'Head'])[lab] if False else R[lab]; G = hang(['Spine', 'Spine2', 'Head']); R[bad] = G[bad]; print('hair points', int(lab.sum()), 'moved off limbs / hips', int(bad.sum()))
# cape / hair fused to a leg, a hip or an arm by the 3D generator: those few joining triangles are removed instead of stretched
if 'loose' in globals():
    t = wid[T]; fixed = (~loose) & ((R[:, ix['Head']] + R[:, ix['Neck']] < .2) if o.hair else (R[:, limb].sum(1) > .5)); cut = loose[t].any(1) & fixed[t].any(1); print('fused triangles cut', int(cut.sum()), 'of', len(T)); T = T[~cut]
    for i, d in enumerate(D):
        q = d[6]; a = off[i]; m = cut[sum(len(x[6]) for x in D[:i]):][:len(q)]
        if 'indices' in d[0]:
            F, fm = view(js, b, d[0]['indices']); F = F.reshape(-1, 3); F[m] = F[m][:, :1]; write(b, F.reshape(-1, 1), fm)
        else:
            X, xm = view(js, b, d[0]['attributes']['POSITION']); X[q[m][:, 1]] = X[q[m][:, 0]]; X[q[m][:, 2]] = X[q[m][:, 0]]; write(b, X, xm)
e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = wid[e]; e = e[e[:, 0] != e[:, 1]]; e = np.unique(np.sort(e, 1), axis=0); A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = A + A.T; deg0 = np.asarray(A.sum(1)).ravel(); deg = np.maximum(deg0, 1); A = sp.diags(1 / deg) @ A
free = 1 - np.clip(R[:, fing].sum(1) * 2, 0, 1); hd = R[:, ix['Head']] > .95; free[hd] *= .3; free[deg0 == 0] = 0
lam = (.6 * free)[:, None]
for _ in range(o.steps): R = R * (1 - lam) + (A @ R) * lam
top = np.argsort(-R, 1)[:, :4]; val = np.take_along_axis(R, top, 1); val[val < .01] = 0; val /= val.sum(1, keepdims=True)
for i, (p, _, J, jm, W, wm, _) in enumerate(D):
    q = wid[off[i]:off[i + 1]]; write(b, top[q], jm); v = val[q]; dt = wm[2]
    write(b, v if dt == np.float32 else np.round(v * np.iinfo(dt).max), wm)
save(o.dst, js, b); print('->', o.dst, 'points', n)
