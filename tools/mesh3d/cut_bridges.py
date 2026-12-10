#!/usr/bin/env python3
"""Cut "bridge" triangles that join a hand / forearm to a thigh or hip on a fused Tripo mesh.

Problem it fixes: Tripo generates one fused surface. In the A-pose the hands rest against the thighs, so the generator
sometimes stitches a few triangles from the fingers or wrist straight onto the thigh or hip. Weights can't fix those:
as soon as the arm moves, each one stretches into a long thin line from the hand down to the leg (Semuda, Dec 2026).

What it does: a triangle whose vertices are dominated by an arm-chain bone (forearm, hand, fingers) on one corner and a
leg / hip bone on another is collapsed to a point (zero area, so it never draws). Nothing else changes.

  python3 tools/mesh3d/cut_bridges.py in.glb out.glb [--report]
"""
import argparse, re, sys
import numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fix_weights import load, save, view, write

ARM = re.compile(r'(ForeArm|Hand)', re.I)
LEG = re.compile(r'(UpLeg|Leg|Foot|Toe|Hips)$', re.I)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--report', action='store_true'); o = ap.parse_args()
    js, b = load(o.src); names = [js['nodes'][j].get('name', '') for j in js['skins'][0]['joints']]
    arm = np.array([bool(ARM.search(n)) for n in names]); leg = np.array([bool(LEG.search(n.replace('mixamorig', ''))) and not ARM.search(n) for n in names])
    total = 0
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            A = prim['attributes']
            if 'JOINTS_0' not in A: continue
            P, pm = view(js, b, A['POSITION']); J, _ = view(js, b, A['JOINTS_0']); W, _ = view(js, b, A['WEIGHTS_0'])
            dom = J[np.arange(len(J)), np.argmax(W, 1)].astype(int)
            isArm, isLeg = arm[dom], leg[dom]
            if 'indices' in prim:
                I, im = view(js, b, prim['indices']); T = I.reshape(-1, 3).astype(np.int64)
            else:
                T = np.arange(len(P) - len(P) % 3).reshape(-1, 3); I = None
            bad = isArm[T].any(1) & isLeg[T].any(1)
            if I is not None:
                T[bad] = T[bad][:, :1]; write(b, T.reshape(-1, 1).astype(I.dtype), im)
            else:
                for t in T[bad]: P[t] = P[t[0]]
                write(b, P, pm)
            total += int(bad.sum())
            if o.report: print('%s: %d bridge triangles cut of %d' % (mesh.get('name') or 'mesh', bad.sum(), len(T)))
    save(o.dst, js, b); print('cut %d bridge triangles -> %s' % (total, o.dst))

if __name__ == '__main__': main()
