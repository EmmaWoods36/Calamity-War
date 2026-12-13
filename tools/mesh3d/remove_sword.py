#!/usr/bin/env python3
"""Remove a weapon that Tripo fused into a character mesh (v1.27.19, Malachai: Aaron - he gave his sword to Rai).

A fused weapon usually comes out as a few small loose pieces (hilt, guard, scabbard bands) plus a handful of triangles
stitched into the clothes where it passes through. This finds the loose pieces by connected component, fits the
weapon's axis through the chosen ones, and collapses (zero-area) those pieces and any body triangles within --radius
of that axis. Nothing else moves, so the rig, weights and UVs stay as they are.

  python3 tools/mesh3d/remove_sword.py in.glb out.glb --bone LeftUpLeg --min 150 [--radius .016] [--report]
     --bone   dominant bone of the weapon's largest loose piece
     --min    minimum triangle count of that piece (the largest such piece is used; smaller pieces near its axis,
              like the guard and scabbard bands, go with it)
"""
import argparse, sys
import numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fix_weights import load, save, view, write

def components(P, T):
    q = np.round(P / 1e-5).astype(np.int64); _, w = np.unique(q, axis=0, return_inverse=True); w = w.ravel()
    par = np.arange(w.max() + 1)
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    W = w[T]
    for a, c in ((0, 1), (1, 2)):
        for u, v in zip(W[:, a], W[:, c]):
            ru, rv = f(u), f(v)
            if ru != rv: par[ru] = rv
    return np.array([f(x) for x in W[:, 0]])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--bone', required=True); ap.add_argument('--min', type=int, default=150)
    ap.add_argument('--radius', type=float, default=.016); ap.add_argument('--report', action='store_true'); o = ap.parse_args()
    js, b = load(o.src); names = [js['nodes'][j].get('name', '').replace('mixamorig', '') for j in js['skins'][0]['joints']]
    prim = js['meshes'][0]['primitives'][0]; A = prim['attributes']
    P, pm = view(js, b, A['POSITION']); J, _ = view(js, b, A['JOINTS_0']); W, _ = view(js, b, A['WEIGHTS_0'])
    assert 'indices' not in prim, 'indexed meshes not handled'
    T = np.arange(len(P) - len(P) % 3).reshape(-1, 3)
    tc = components(P, T); ids, cnt = np.unique(tc, return_counts=True); body = ids[cnt.argmax()]
    dom = J[np.arange(len(J)), W.argmax(1)].astype(int)
    seed = [i for i, n in zip(ids, cnt) if i != body and n >= o.min and names[np.bincount(dom[T[tc == i].ravel()]).argmax()] == o.bone]
    assert seed, 'no loose piece on %s with %d+ triangles' % (o.bone, o.min)
    seed = [max(seed, key=lambda i: cnt[ids == i][0])]
    rp = P[T[tc == seed[0]].ravel()]; mu = rp.mean(0); d = np.linalg.svd(rp - mu)[2][0]; t = (rp - mu) @ d
    a, z = mu + d * t.min(), mu + d * t.max(); ab = z - a
    cen = P[T].mean(1); tt = np.clip(((cen - a) @ ab) / (ab @ ab), 0, 1); dist = np.linalg.norm(cen - (a + tt[:, None] * ab), axis=1)
    loose = [i for i in ids if i != body and dist[tc == i].min() < .03 and cnt[ids == i][0] < 2000]
    cut = np.isin(tc, loose) | ((tc == body) & (dist < o.radius))
    for tri in T[cut]: P[tri] = P[tri[0]]
    write(b, P, pm); save(o.dst, js, b)
    print('removed %d triangles (%d loose pieces + %d stitched into the body) -> %s' % (cut.sum(), len(loose), ((tc == body) & cut).sum(), o.dst))

if __name__ == '__main__': main()
