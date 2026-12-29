#!/usr/bin/env python3
"""Vasta's and Mammon's hair really moves (Amber, Dec 29 2026: "still doesn't move"). Mammon had 88 hair points on his joints out of 67,000 and Vasta's joints sat inside the skull with half of every lock held by the head.
The joints are laid along the hair as it hangs and everything loose is given to them, softly, so nothing tears.   free_hair.py vasta|mammon   (starts from /home/claude/bk/r4)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
C = dict(vasta=dict(lv=[.075, .0, -.075, -.15], arc=125, r0=.078, r1=.115, yt=(.03, -.05), lo=(-.6, -.7)), mammon=dict(lv=[.04, -.035, -.11, -.185], arc=115, r0=.082, r1=.105, yt=(.0, -.06), lo=(-.055, -.15)))
def run(who):
    c = C[who]; p = f'assets/models3d/{who}/{who}.glb'; e = Ed(f'/home/claude/bk/r4/{who}.glb'); H = e.pos('Head'); hk = [k for k, n in enumerate(e.jn) if n.startswith('SM_Hair_')]; head = e.k('Head'); A = []
    for q in e.parts:
        nm = e.j['materials'][q['mat']].get('name'); v = q['P'] - H; x, y, z = v @ e.rt, v @ e.up, v @ e.fwd; r = np.hypot(x, z + .015)
        if who == 'vasta': hair = np.full(len(v), nm == 'CW_Hair')
        else:
            im = e.pic(q['mat']); s = im.shape[0]; t = np.clip((q['U'] % 1 * s).astype(int), 0, s - 1); col = cv2.GaussianBlur(im, (5, 5), 0)[t[:, 1], t[:, 0]].astype(int); dark = (col.max(1) < 88) & (col.max(1) - col.min(1) < 34); hw = (np.isin(q['J'], [e.k(n) for n in ('Head', 'Neck', 'Spine2')] + hk) * q['W']).sum(1)
            hair = dark & (nm == 'body') & (y > -.27) & (hw > .5) & ((z < .035) | (r > .10)) & (r < .24)
        A.append((q, x, y, z, r, hair))
    X = np.vstack([np.c_[x, y, z][h] for q, x, y, z, r, h in A]); az = np.arctan2(X[:, 0], -(X[:, 2] + .015)); R = np.hypot(X[:, 0], X[:, 2] + .015); B = np.stack([e.rt, e.up, e.fwd]); th = np.radians(np.linspace(-c['arc'], c['arc'], 7)); J = np.zeros((7, 4, 3))
    for i in range(7):
        for n, yy in enumerate(c['lv']):
            m = (np.abs(np.angle(np.exp(1j * (az - th[i])))) < .35) & (np.abs(X[:, 1] - yy) < .035); rr = np.median(R[m]) if m.sum() > 15 else (np.hypot(J[i, n - 1, 0], J[i, n - 1, 2] + .015) if n else .085); rr = np.clip(rr, .08, .17) if n else .078; J[i, n] = [np.sin(th[i]) * rr, yy, -np.cos(th[i]) * rr - .015]
    K = np.array([[e.k(f'SM_Hair_R{i + 1}_{n + 1:02d}') for n in range(4)] for i in range(7)])
    for i in range(7):
        for n in range(4): e.W[K[i, n]][:3, 3] = J[i, n] @ B + H
    [e.setlocal(k) for k in range(len(e.jn))]; lv = np.array(c['lv'])
    for q, x, y, z, r, h in A:
        w0 = np.zeros((len(x), len(e.jn))); np.add.at(w0, (np.arange(len(x))[:, None], q['J']), q['W']); old = w0[:, hk].sum(1); w0[:, head] += old; w0[:, hk] = 0
        f = np.maximum(st(c['r0'], c['r1'], r) * st(.13, .06, y), st(*c['yt'], y)) * st(c['lo'][1], c['lo'][0], y) * h; fr = (z > .045) & (np.abs(x) < .06); f = f * np.where(fr, .25 if who == 'vasta' else 0, 1)
        if who == 'mammon':   # no jumps between neighbours: that is what opened gaps
            import scipy.sparse as sp; key = np.unique(np.round(np.c_[x, y, z], 4), axis=0, return_inverse=True)[1].ravel(); n = key.max() + 1; ff = np.zeros(n); np.maximum.at(ff, key, f); t = key[q['T']]; E = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); M_ = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); M_.data[:] = 1; M_ = sp.diags(1 / np.maximum(np.asarray(M_.sum(1)).ravel(), 1)) @ M_
            for _ in range(10): ff = .4 * ff + .6 * (M_ @ ff)
            f = ff[key]
        a = np.arctan2(x, -(z + .015)); g = np.stack([np.exp(-np.angle(np.exp(1j * (a - t))) ** 2 / (2 * .22 ** 2)) for t in th], 1) + 1e-9; g[g < g.max(1, keepdims=True) * .3] = 0; g /= g.sum(1, keepdims=True); s = np.clip(np.interp(-y, -lv, np.arange(4)) + 0, 0, 3); L = np.stack([np.clip(1 - np.abs(s - n), 0, 1) for n in range(3)] , 1); L[:, 2] += np.clip(s - 2, 0, 1); L /= L.sum(1, keepdims=True)
        w = w0 * (1 - f)[:, None]
        for i in range(7):
            for n in range(3): w[:, K[i, n]] += f * g[:, i] * L[:, n]
        ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); q['J'] = np.where(ww > 1e-4, ix, 0).astype(q['J'].dtype); q['W'] = ww / ww.sum(1, keepdims=True)
        print(e.j['materials'][q['mat']].get('name'), 'hair', h.sum(), 'free', (f > .5).sum())
    if who == 'mammon':   # a bit of skin of the back showed between hair and fur
        q = A[0][0]; from street_style import texels, setpic; im = e.pic(q['mat']).astype(np.float32); M = texels(q, im.shape[0], np.c_[A[0][1], A[0][2], A[0][3]].astype(np.float32)); g = ~np.isnan(M[..., 0]); M = np.nan_to_num(M); b = g & (M[..., 2] < .035) & (np.abs(M[..., 0]) < .175) & (M[..., 1] > -.26) & (M[..., 1] < -.045) & (im[..., 2] - im[..., 0] > 26); im[b] = [26, 24, 25]; print('skin under fur', b.sum()); setpic(e, q['mat'], np.clip(im, 0, 255).astype(np.uint8))
    if who == 'vasta':   # crumbs that hang in the air under the cape
        import scipy.sparse as sp
        for q, x, y, z, r, h in A:
            if e.j['materials'][q['mat']].get('name') != 'CW_Body': continue
            key = np.unique(np.round(np.c_[x, y, z], 4), axis=0, return_inverse=True)[1].ravel(); t = key[q['T']]; n = key.max() + 1; nc, l = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)), directed=False); c = np.bincount(l); bad = c[l[t[:, 0]]] < 60; print('crumbs', bad.sum(), 'pieces', (c < 60).sum(), 'of', nc); q['T'] = q['T'][~bad]
    e.save(p)
if __name__ == '__main__': [run(a) for a in sys.argv[1:]]
