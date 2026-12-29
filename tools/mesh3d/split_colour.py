#!/usr/bin/env python3
"""Baburu and Vasta: hair and body come apart by colour, so the hair can never pull on her back or his scarf (Amber, Dec 29 2026: "No one's hair should be fused to their back").
    split_colour.py baburu|vasta in.glb body.glb hair.glb      merge: split_colour.py merge body.glb hair_solid.glb out.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *; from match_base import med
from scipy.spatial import cKDTree
def label(e, who):   # per triangle: hair or not, evened out over its neighbours
    H = e.pos('Head'); C, L, cnt = [], [], []
    for q in e.parts:
        pic = e.pic(q['mat']); c = q['P'][q['T']].mean(1) - H
        if pic is None: l = np.zeros(len(q['T']))
        else:
            h = cv2.cvtColor(np.clip(med(pic, q['U'], q['T']), 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(int); y, z, x = c @ e.up, c @ e.fwd, np.abs(c @ e.rt)
            if who == 'baburu': l = (h[:, 0] > 30) & (h[:, 0] < 97) & (h[:, 1] > 45) & (h[:, 2] > 34) & (y > -.45); l &= ~((y < .035) & (y > -.01) & (z > .045) & (x < .036))   # green eyes stay
            else: l = (h[:, 0] > 116) & (h[:, 0] < 160) & (h[:, 1] > 95) & (h[:, 2] > np.where(y > -.05, 40, 90)) & (y > -.34); l &= ~((y < .04) & (z > .03) & (x < .06)) & ~((y < -.07) & (z > .0) & (x < .13)) & ~((y < -.11) & (x > .105) & (z > -.055))
        C.append(c); L.append(l.astype(float)); cnt.append(len(c))
    C, L = np.vstack(C), np.concatenate(L); S = np.concatenate([np.linalg.norm(np.cross(q['P'][q['T'][:, 1]] - q['P'][q['T'][:, 0]], q['P'][q['T'][:, 2]] - q['P'][q['T'][:, 0]]), axis=1) for q in e.parts]) + 1e-9
    d, i = cKDTree(C).query(C, k=16, workers=-1); raw = L > .5; w = S[i] * np.exp(-(d / .006) ** 2); s = (L[i] * w).sum(1) / np.maximum(w.sum(1), 1e-15); r = np.where(s > .5, 1, np.where(raw & (who == 'baburu'), 2, 0)); return np.split(r, np.cumsum(cnt)[:-1])
def split(who, src, body, hair):
    e0 = Ed(src); lab = label(e0, who)
    for want, dst in ((False, body), (True, hair)):
        e = Ed(src); hj = [k for k, x in enumerate(e.jn) if re.search('SM_Hair', x)]; hd = e.under('Head'); H = e.pos('Head')
        for q, l in zip(e.parts, lab):
            q['T'] = q['T'][l == int(want)]
            if not len(q['T']): continue
            e.tidy(q); y = (q['P'] - H) @ e.up
            if not want:   # skin and cloth never hang on a hair joint
                on = np.isin(q['J'], hj); q['J'] = np.where(on, np.where(y > -.02, e.k('Head'), np.where(y > -.075, e.k('Neck'), e.k('Spine2')))[:, None], q['J'])
            else:
                sh = e.share(q, hd); ok = np.nonzero(sh > .85)[0]; bad = np.nonzero(sh <= .85)[0]
                if len(ok) and len(bad): i = ok[cKDTree(q['P'][ok]).query(q['P'][bad])[1]]; q['J'][bad], q['W'][bad] = q['J'][i], q['W'][i]
        print('hair' if want else 'body', sum(len(q['T']) for q in e.parts)); e.save(dst)
def merge(body, hair, dst):
    b, h = Ed(body), Ed(hair); mt = {}
    for q in h.parts:
        q['J'] = np.array([b.jn.index(x) if x in b.jn else b.k('Head') for x in h.jn])[q['J']]; hd = np.array(sorted(b.under('Head'))); on = np.isin(q['J'], hd); q['W'] = np.where(on, q['W'], 0); z = q['W'].sum(1) < 1e-6; q['J'][z, 0] = b.k('Head'); q['W'][z, 0] = 1; q['W'] /= q['W'].sum(1, keepdims=True)
        if q['mat'] not in mt: mt[q['mat']] = b.takemat(h, q['mat'], 'CW_Hair'); b.j['materials'][mt[q['mat']]]['doubleSided'] = True
        q['mat'] = mt[q['mat']]; q['node'] = None; q['name'] = 'CW_Hair'; b.parts.append(q)
    b.save(dst)
if __name__ == '__main__': merge(*sys.argv[2:5]) if sys.argv[1] == 'merge' else split(*sys.argv[1:5])
