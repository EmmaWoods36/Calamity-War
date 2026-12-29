#!/usr/bin/env python3
"""Skin that touches moves together (Amber, Dec 28 2026: "His face is broken and blotchy"). A Tripo surface repeats its points along every seam; some twins had been given
slightly different shares of head and neck, so the skin split open as soon as the head moved or was scaled, and you saw straight through. Twins get the same shares.
Only where every twin belongs to the head, neck and upper back: seams that were parted on purpose (hair from skin, hand from thigh) are left alone.
    seal_seams.py file.glb ...        rewrites the weights in place, nothing else in the file changes"""
import sys, os, re, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
def seal(path, eps=2.5e-4):
    raw = bytearray(open(path, 'rb').read()); g = Glb(path); base = 28 + struct.unpack('<I', raw[12:16])[0]; n = len(g.jn); ok = np.array([bool(re.search(r'head|neck|spine_?0?[12]$|spine2|chest', x, 2)) for x in g.jn]); tot = 0
    pr = [(mi, pi, P) for mi, pi, P, U, T, mat in g.prims()]; A = [g.j['meshes'][mi]['primitives'][pi]['attributes'] for mi, pi, P in pr]; sz = [len(P) for *_, P in pr]; off = np.concatenate([[0], np.cumsum(sz)])
    P = np.vstack([p for *_, p in pr]); D = np.zeros((len(P), n), np.float32)
    for a, o, c in zip(A, off, sz):
        J, W = g.acc(a['JOINTS_0']).astype(int), g.acc(a['WEIGHTS_0']).astype(np.float64); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); np.add.at(D, (np.arange(o, o + c)[:, None], J), W)
    from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    q = cKDTree(P).query_pairs(g.H * eps, output_type='ndarray'); _, inv = connected_components(coo_matrix((np.ones(len(q)), (q[:, 0], q[:, 1])), (len(P),) * 2), directed=False); cnt = np.bincount(inv)
    M = np.zeros((len(cnt), n), np.float32); np.add.at(M, inv, D); M /= cnt[:, None]; dev = np.zeros(len(cnt)); np.maximum.at(dev, inv, np.abs(D - M[inv]).sum(1)); mine = np.ones(len(cnt), bool); np.logical_and.at(mine, inv, D[:, ok].sum(1) > .97)
    fix = (mine & (dev > .004))[inv]; tot = int(fix.sum())
    for a, o, c in zip(A, off, sz):
        k = np.nonzero(fix[o:o + c])[0]
        if not len(k): continue
        m = M[inv[o + k]]; j = np.argsort(-m, 1)[:, :4]; w = np.take_along_axis(m, j, 1); w /= w.sum(1, keepdims=True)
        for key, val in (('JOINTS_0', j), ('WEIGHTS_0', w)):
            x = g.j['accessors'][a[key]]; v = g.j['bufferViews'][x['bufferView']]; dt = np.dtype(DT[x['componentType']]); st = v.get('byteStride', 0) or 4 * dt.itemsize; s = base + v.get('byteOffset', 0) + x.get('byteOffset', 0)
            if key == 'WEIGHTS_0' and dt.kind == 'u': mx = np.iinfo(dt).max; val = np.round(val * mx).astype(np.int64); val[:, 0] += mx - val.sum(1)
            val = val.astype(dt)
            for i, r in zip(k, val): raw[s + i * st:s + i * st + 4 * dt.itemsize] = r.tobytes()
    if tot: open(path, 'wb').write(raw)
    return tot
if __name__ == '__main__':
    for p in sys.argv[1:]: print(os.path.basename(p), seal(p), flush=True)
