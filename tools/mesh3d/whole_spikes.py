"""Spikes that stay in one piece (Amber, Dec 30 2026: "one of his spikes breaks in half and that bothers me").   whole_spikes.py file.glb
Some spikes on Diastre's crown were half tied to the skull and half to a strand. Every hair point above the shoulders now moves like the hair it is joined to or touching;
skin and the long locks below are left alone. Only the attachment changes, not the shape."""
import sys, re, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
import cv2; from scipy.sparse import coo_matrix, diags; from scipy.spatial import cKDTree
f = sys.argv[1]; hi, lo = -9., -20.; e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); nm = lambda q: str(e.j['materials'][q['mat']].get('name') or ''); hj = [i for i, k in enumerate(e.jn) if re.search('SM_Hair|HairVolume', k)]
parts = [q for q in e.parts if q['J'] is not None and nm(q) in ('body', 'CW_Hair_Under') and e.share(q, hj).max() > .3]; P, A, red, off, E = [], [], [], 0, []
for q in parts:
    p = (q['P'] - O) @ B.T / cm; a = np.zeros((len(p), len(e.jn)), np.float32); [np.add.at(a, (np.arange(len(p)), q['J'][:, c]), q['W'][:, c]) for c in range(q['J'].shape[1])]
    im = cv2.blur(e.pic(q['mat']), (3, 3)) if e.pic(q['mat']) is not None else None; u = q['U'] % 1; c = im[(u[:, 1] * (im.shape[0] - 1)).astype(int), (u[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float) if im is not None else np.tile([10., 5, 90], (len(p), 1))
    red.append((c[:, 2] > 28) & (c[:, 1] < c[:, 2] * .34) & (c[:, 0] < c[:, 2] * .45) | (a[:, hj].sum(1) > .35)); P.append(p); A.append(a / np.maximum(a.sum(1, keepdims=True), 1e-6)); t = q['T']; E.append(np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]] + off); off += len(p)
P, A, red, E = map(np.concatenate, (P, A, red, E)); head = A[:, [e.k('Head')] + hj].sum(1) > .5; free = red & head & (P[:, 1] > lo); n = len(P); idx = np.where(free)[0]
r = np.clip((P[:, 1] - lo) / (hi - lo), 0, 1); r = r * r * (3 - 2 * r); tree = cKDTree(P[idx]); d, i = tree.query(P[idx], 9, distance_upper_bound=.55); a, b = np.where(np.isfinite(d)); T = np.c_[idx[a], idx[i[a, b]]]; T = T[T[:, 0] != T[:, 1]]; same = np.linalg.norm(P[T[:, 0]] - P[T[:, 1]], axis=1) < .02
E = E[free[E].all(1)]; w = np.r_[np.ones(len(E)), np.where(same, 6., .12)]; X = np.r_[E, T]; G = coo_matrix((np.r_[w, w], (np.r_[X[:, 0], X[:, 1]], np.r_[X[:, 1], X[:, 0]])), (n, n)).tocsr(); s = np.asarray(G.sum(1)).ravel(); D = (diags(1 / np.maximum(s, 1e-9)) @ G).astype(np.float32); m = free & (s > 0); k = (r[m] * .8)[:, None].astype(np.float32); Dm = D[m]
sharp = lambda A: int((np.abs(A[E[:, 0]] - A[E[:, 1]]).sum(1) * .5 > .25).sum()); was = sharp(A); use = np.where(A[idx].any(0))[0]; Z = A[:, use]
for _ in range(120): Z[m] = (1 - k) * Z[m] + k * (Dm @ Z)
_, g = np.unique(P.round(2), axis=0, return_inverse=True); g = g.ravel(); seal = m & (r > .15); c = np.bincount(g[seal], minlength=g.max() + 1); S = np.zeros((len(c), len(use)), np.float32); np.add.at(S, g[seal], Z[seal])   # points in the same place: the same weights, or pinholes show
S /= np.maximum(c, 1)[:, None]; keep = np.argsort(-S, 1)[:, :4]; S4 = np.zeros_like(S); np.put_along_axis(S4, keep, np.take_along_axis(S, keep, 1), 1); Z[seal] = S4[g[seal]]
A[:, use] = Z; print('hair points', int(m.sum()), 'torn places', was, '->', sharp(A)); o = 0
for q in parts:
    l = len(q['P']); v = np.where(m[o:o + l])[0]; a = A[o:o + l][v]; j = np.argsort(-a, 1)[:, :4]; w = np.take_along_axis(a, j, 1); q['J'], q['W'] = q['J'][:, :4].copy(), q['W'][:, :4].copy(); q['J'][v] = j; q['W'][v] = w / w.sum(1, keepdims=True); o += l
e.save(f)
