"""Leftover scraps around two necks. neck_scraps.py shinichi|baburu in.glb out.glb
shinichi: the white line of light under his chin.  baburu: hair tips through the jersey straps, a loose ribbon of neck, old dark hair scraps standing on the straps."""
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
who, src, dst = sys.argv[1:4]; e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); nm = lambda q: e.j['materials'][q['mat']]['name']; by = lambda n: next(q for q in e.parts if nm(q) == n and not q['K'])
def look(q):
    P = (q['P'] - e.pos('Head')) @ B.T / cm; c = P[q['T']].mean(1); im = e.pic(q['mat']); u = q['U'][q['T']].mean(1) % 1; k = im[np.minimum((u[:, 1] * im.shape[0]).astype(int), im.shape[0] - 1), np.minimum((u[:, 0] * im.shape[1]).astype(int), im.shape[1] - 1)].astype(float)
    if q.get('C') is not None: k = k * q['C'][q['T']].mean(1)[:, [2, 1, 0]]
    return c, k, u
def drop(q, m, what): print(what, m.sum()); q['T'] = q['T'][~m]
if who == 'shinichi':
    # nothing is moved or painted: the underside of the jaw caught the stage's edge light like a mirror. Its shading now faces forward and down, as the throat's does
    for n_ in ('CW_Jaw', 'CW_New_hair'):
        q = by(n_); P = (q['P'] - e.pos('Head')) @ B.T / cm; c, k, _ = look(q); lit = np.zeros(len(P), bool); lit[np.unique(q['T'][k.max(1) > 90])] = True; w = lit * np.clip((P[:, 2] - 2) / 3, 0, 1) * np.clip((-1.5 - P[:, 1]) / 1, 0, 1) * (np.abs(P[:, 0]) < 7) * (P[:, 1] > -12)
        t = e.fwd * .86 - e.up * .30 + e.rt * (P[:, :1] / 7 * .55); t /= np.linalg.norm(t, axis=1, keepdims=True); q['N'] = q['N'] * (1 - w[:, None]) + t * w[:, None]; print(n_, 'shading turned on', (w > 0).sum())
    # the filling pieces of the throat take one clean spot of the jaw piece's own skin, and all of them are lit as one round neck
    from scipy.spatial import cKDTree
    w = by('CW_Jaw'); R = lambda q: (q['P'] - e.pos('Head')) @ B.T / cm; Pw = R(w); cw, kw, _ = look(w); ok = np.unique(w['T'][(np.linalg.norm(kw - np.median(kw, 0), axis=1) < 22) & (cw[:, 1] < -3)]); g_ = (np.abs(cw[:, 0]) < 3.5) & (cw[:, 1] < -4.5) & (cw[:, 2] > 3); g_ = g_ if g_.any() else np.ones(len(cw), bool); one = np.where(g_)[0][np.linalg.norm(kw[g_] - np.median(kw[g_], 0), axis=1).argmin()]; spot = w['U'][w['T'][one]].mean(0); tr = cKDTree(Pw[ok])
    for n_ in ('CW_NeckFill', 'CW_Neck'):
        q = by(n_); P = R(q); near = ok[tr.query(P, k=1)[1]]; q['U'] = np.tile(spot, (len(P), 1)).astype(np.float32); q['mat'] = w['mat']; q['G'] = None if w.get('G') is None else w['G'][near]; q['C'] = None if w.get('C') is None else w['C'][near]; print(n_, 'takes the jaw skin', len(q['T']))
        q['names'] = q.get('names'); neck = n_
    for q in [q for q in e.parts if q['mat'] == w['mat']]:
        P = R(q); f = np.clip((-3.2 - P[:, 1]) / 1.6, 0, 1)[:, None]; r = np.c_[P[:, 0], np.full(len(P), -1.2), np.maximum(P[:, 2] - 1., -9)]; r /= np.linalg.norm(r, axis=1, keepdims=True); N = q['N'] * (1 - f) + (r @ B) * f; q['N'] = N / np.linalg.norm(N, axis=1, keepdims=True)
else:
    h = by('CW_Hair'); c, k, _ = look(h); drop(h, (c[:, 1] < -6.5) & (c[:, 1] > -18) & (np.abs(c[:, 0]) < 13) & (c[:, 2] > -3.5), 'hair tips in the straps')
    b = by('CW_Body'); c, k, _ = look(b); drop(b, (c[:, 1] < -5.5) & (np.abs(c[:, 0]) > 5.5), 'neck ribbon')
    j = by('Blue'); c, k, u = look(j); drop(j, (np.abs(c[:, 0]) > 4.8) & (np.abs(c[:, 0]) < 11) & (c[:, 1] > -9.8) & (c[:, 1] < -7.2) & (k.max(1) < 95) & (k[:, 0] - k[:, 2] < 75), 'dark hair scraps standing on the straps')
e.save(dst)
