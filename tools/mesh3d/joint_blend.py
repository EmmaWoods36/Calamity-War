#!/usr/bin/env python3
"""Necks and wrists of the outfits bend as one piece. The outfit's own throat hung on the chest while the new neck followed the head, so posing pulled them apart (double neck on Shanti,
ragged ring on Rai and Malachai); the hand's edge and the wrist under it had different weights too. Both now share one rule: how far along the joint a point sits.   joint_blend.py outfit_id ..."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
R = 'assets/models3d/'; D = json.load(open(R + 'index.json')); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); BARE = {'rai_training', 'shanti_street', 'michelle_dragon', 'malachai_martial', 'miwa_kimono'}
def dense(e, q): d = np.zeros((len(q['P']), len(e.jn))); np.add.at(d, (np.arange(len(d))[:, None], q['J']), q['W']); return d
def put(q, d): j = np.argsort(-d, 1)[:, :4]; w = np.take_along_axis(d, j, 1); q['J'], q['W'] = j, w / np.maximum(w.sum(1, keepdims=True), 1e-9)
def main(a):
    e = Ed(R + D[a]['glb']); H = e.pos('Head'); mn = lambda q: e.j['materials'][q['mat']].get('name') or ''; nk = [q for q in e.parts if mn(q) == 'CW_Neck']; n1 = n2 = 0
    if nk:
        V = nk[0]['P'] - H; chin = (V @ e.up).max() - .05; ax = lambda y: np.interp(y, *zip(*[(yy, (V[np.abs(V @ e.up - yy) < .004] @ e.fwd).mean()) for yy in np.unique(np.round(V @ e.up, 3))])); rr = np.percentile(np.hypot(V @ e.rt, V @ e.fwd - ax(V @ e.up)), 90)
        def rule(y): d = np.zeros((len(y), len(e.jn))); h = st(chin - .055, chin + .005, y); s = st(chin - .035, chin - .095, y); d[:, e.k('Head')] = h; d[:, e.k('Spine2')] = (1 - h) * s; d[:, e.k('Neck')] = (1 - h) * (1 - s); return d
        for q in e.parts:
            if q['J'] is None: continue
            if mn(q) == 'CW_Neck': put(q, rule((q['P'] - H) @ e.up)); continue
            if mn(q) != 'CW_Body' or a not in BARE: continue
            v = q['P'] - H; y = v @ e.up; r = np.hypot(v @ e.rt, v @ e.fwd - ax(y)); k = (1 - st(rr * 1.25, rr * 2.2, r)) * st(chin - .13, chin - .09, y); m = k > .01; d = dense(e, q); d[m] = d[m] * (1 - k[m, None]) + rule(y[m]) * k[m, None]; put(q, d); n1 += m.sum()
    if nk and a in ('rikku_suit', 'mani_tracksuit'):   # scraps of the original's own throat still hanging under the jaw
        for q in e.parts:
            if q['J'] is None or mn(q) in ('CW_Neck', 'CW_Body', 'CW_Hands', 'CW_Wrist') or q['K']: continue
            hr = e.share(q, [k for k, n in enumerate(e.jn) if 'Hair' in n]); v = q['P'] - H; y = v @ e.up; r = np.hypot(v @ e.rt, v @ e.fwd - ax(y)); x_ = ((y < chin + .012) & (r < rr * 1.45) & (hr < .15))[q['T']].all(1); print('throat scraps', mn(q), x_.sum()); q['T'] = q['T'][~x_]
        e.parts = [q for q in e.parts if len(q['T'])]
    for s in ('Left', 'Right'):
        Hm = e.W[e.k(s + 'Hand')].copy(); Hm[:3, :3] /= np.linalg.norm(Hm[:3, 0]); fd = unit = e.pos(s + 'ForeArm') - Hm[:3, 3]; fd = fd / np.linalg.norm(fd); h, f = e.k(s + 'Hand'), e.k(s + 'ForeArm')
        for q in e.parts:
            if q['J'] is None or mn(q) not in ('CW_Hands', 'CW_Wrist', 'CW_Body'): continue
            v = q['P'] - Hm[:3, 3]; al = -(v @ fd); rad = np.linalg.norm(v + al[:, None] * fd, axis=1); d = dense(e, q); own = d[:, [h, f]].sum(1) + d[:, list(e.under(s + 'Hand') - {h})].sum(1); z = (al > -.09) & (al < .045) & (rad < .075) & (own > .5)
            if not z.any(): continue
            if mn(q) == 'CW_Wrist' and len(q['P']) == 189:   # the wrist lies right under the hand's own skin, and fills in where the hand's edge is missing
                hq = [x for x in e.parts if x['J'] is not None and mn(x) == 'CW_Hands']; hp = np.vstack([x['P'][np.unique(x['T'])][e.share(x, e.under(s + 'Hand') | {f})[np.unique(x['T'])] > .5] for x in hq]) - Hm[:3, 3]; L = hp @ Hm[:3, :3]; V = ((q['P'] - Hm[:3, 3]) @ Hm[:3, :3]).reshape(9, 21, 3); Rr = np.full((9, 21), np.nan); r0 = np.zeros((9, 21)); an = np.linspace(0, 2 * np.pi, 21); C_ = V[:, :-1].mean(1)
                for i in range(9):
                    o = V[i] - C_[i]; r0[i] = np.linalg.norm(o, axis=1)
                    if C_[i, 1] < .001: continue
                    d_ = L[np.abs(L[:, 1] - C_[i, 1]) < .006] - C_[i]; d_[:, 1] = 0; rd = np.linalg.norm(d_, axis=1); u = o / r0[i][:, None]
                    for k in range(21): m = (rd < .05) & ((d_ @ u[k]) > .93 * rd); Rr[i, k] = np.percentile(rd[m], 60) if m.sum() > 1 else np.nan
                g = np.isfinite(Rr); K = g.astype(float); F = np.where(g, Rr, 0); bl = lambda M: cv2.GaussianBlur(np.hstack([M[:, :-1]] * 3), (0, 0), 1.6)[:, 20:41]
                fill = bl(F) / np.maximum(bl(K), 1e-3); up_ = (C_[:, 1] > .001)[:, None]; Rn = np.where(g, Rr - .0012, np.where(bl(K) > .05, fill, r0)); Rn = np.where(up_, np.clip(Rn, .7 * r0, 1.35 * r0), r0); Rn[:, -1] = Rn[:, 0]; V2 = C_[:, None] + (V - C_[:, None]) * (Rn / np.maximum(r0, 1e-6))[..., None]; q['P'] = V2.reshape(-1, 3) @ Hm[:3, :3].T + Hm[:3, 3]
            w = st(-.05, .022, al[z]); fing = d[z][:, list(e.under(s + 'Hand') - {h})].sum(1); k = st(.045, .03, al[z]) * (fing < .1); t = np.zeros((z.sum(), len(e.jn))); t[:, h], t[:, f] = w, 1 - w; d[z] = d[z] * (1 - k[:, None]) + t * k[:, None]; put(q, d); n2 += z.sum()
    print(a, 'neck points', n1, 'wrist points', n2); e.save(R + D[a]['glb'])
if __name__ == '__main__': [main(a) for a in (sys.argv[1:] if sys.argv[1] != 'all' else [a for v in D.values() for a in v.get('alts', []) if a != 'semuda_ponytail'])]
