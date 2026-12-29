#!/usr/bin/env python3
"""Hair and body as two separate pieces, so nobody's hair is grown onto their back (Amber, Dec 29 2026).   split_hair.py in.glb body.glb hair.glb   (run before reskin_solid.py)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def islands(P, T):
    u = np.unique(np.round(P * 1e6).astype(np.int64), axis=0, return_inverse=True)[1].ravel()[T]; n = u.max() + 1; _, l = connected_components(coo_matrix((np.ones(len(u) * 2), (np.r_[u[:, 0], u[:, 1]], np.r_[u[:, 1], u[:, 2]])), (n, n)), directed=False); return l[u[:, 0]]
def main(src, body, hair, whole=False):
    for want, dst in ((0, body), (1, hair)):
        e = Ed(src); hj = {k for k, x in enumerate(e.jn) if re.search('Hair|Loc|Braid', x)}; js = hj if not whole else e.under('Head')
        for q in e.parts:
            if q['K']: q['T'] = q['T'][:0]; continue
            h = e.share(q, js)[q['T']].mean(1) > .5; q['T'] = q['T'][h if want else ~h]
        if not any(len(q['T']) for q in e.parts): print('no hair'); continue
        e.save(dst)
if __name__ == '__main__': main(*sys.argv[1:4], whole='--head' in sys.argv)
