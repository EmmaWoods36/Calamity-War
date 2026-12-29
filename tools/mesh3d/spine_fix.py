#!/usr/bin/env python3
"""Outfits bend where the fighter bends: neck and spine joints of the outfit rigs are set along the original's own back line (Diastre's upper spine sat in front of his chest, so his jacket
swung back through his mane). Only the joints move; the clothes keep their shape.   spine_fix.py outfit_id ..."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
R = 'assets/models3d/'; D = json.load(open(R + 'index.json'))
def main(a):
    b = next(k for k, v in D.items() if a in v.get('alts', [])); o, e = Ed(R + (D[b].get('glbLocs') or D[b]['glb'])), Ed(R + D[a]['glb']); N = ['Spine', 'Spine1', 'Spine2', 'Neck']
    fr = lambda E: (E.pos('Hips'), E.pos('Head')); (h0, t0), (h1, t1) = fr(o), fr(e); s0, s1 = (t0 - h0) @ o.up, (t1 - h1) @ e.up
    for n in N:
        u = ((o.pos(n) - h0) @ o.up) / s0; line = h0 + (t0 - h0) * u; off = ((o.pos(n) - line) @ o.fwd) / s0; p = h1 + (t1 - h1) * u + e.fwd * off * s1; k = e.k(n); old = e.W[k][:3, 3].copy(); e.W[k][:3, 3] = p; print(a, n, np.round((p - old) / s1, 3), end=' | ')
    for k in range(len(e.jn)): e.setlocal(k)
    print(); e.save(R + D[a]['glb'])
if __name__ == '__main__': [main(a) for a in sys.argv[1:]]
