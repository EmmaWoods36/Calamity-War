#!/usr/bin/env python3
"""Two soft joints for a confirmed adult fighter (engine3d/secondary.js holds the list and the hard caps; nobody else ever gets them moving). Amber, Dec 29 2026, for Baburu (21).
    add_chest.py file.glb x y z r  (left centre and radius as shares of the model's height, from the spine joint above the waist)"""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from facelib import *
def main(path, y, x, z, r):
    g = Glb(path); j = g.j; S = None; nm = g.jn; sp = next(i for n in ('Spine2', 'Spine1', 'Spine') for i, q in enumerate(nm) if q.lower().endswith(n.lower())); B = bytearray(g.B); IB = g.acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(np.float64); P0 = np.linalg.inv(IB[sp]); allp = np.vstack([p[2] for p in g.prims()]); S = np.ptp(allp @ g.up); base = P0[:3, 3]; cs = [base + g.up * y * S + s * g.rt * x * S + g.fwd * z * S for s in (1, -1)]
    def put(a, ty, ct, **kw):
        while len(B) % 4: B.append(0)
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes)); B.extend(a.tobytes()); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=ct, count=len(a), type=ty, **kw)); return len(j['accessors']) - 1
    ids = []; nib = list(IB)
    for s, c in zip('LR', cs):
        M = P0.copy(); M[:3, 3] = c - g.fwd * z * S * .55; L = IB[sp] @ M; j['nodes'].append(dict(name=f'SM_Chest_{s}', matrix=L.T.ravel().tolist())); k = len(j['nodes']) - 1; j['nodes'][j['skins'][0]['joints'][sp]].setdefault('children', []).append(k); j['skins'][0]['joints'].append(k); ids.append(len(j['skins'][0]['joints']) - 1); nib.append(np.linalg.inv(M))
    j['skins'][0]['inverseBindMatrices'] = put(np.array(nib).transpose(0, 2, 1).astype(np.float32).reshape(-1, 16), 'MAT4', 5126); n = 0; torso = [i for i, q in enumerate(nm) if re.search('spine|neck|hips|shoulder', q, 2)]
    for m in j['meshes']:
        for p in m['primitives']:
            A = p['attributes']; X = g.acc(A['POSITION']).astype(np.float64); J = g.acc(A['JOINTS_0']).astype(int); W = g.acc(A['WEIGHTS_0']).astype(np.float64); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); own = (W * np.isin(J, torso)).sum(1); hit = np.zeros(len(X), bool)
            for c, k in zip(cs, ids):
                d = np.linalg.norm((X - c), axis=1) / (r * S); w = np.where(d < 1, (1 - d ** 2) ** 1.5, 0) * own * .8 * (((X - base) @ g.fwd) > 0)
                q = w > .01; i = np.nonzero(q)[0]; lo = W[i].argmin(1); W[i, lo] = 0; W[i] /= np.maximum(W[i].sum(1, keepdims=True), 1e-9); W[i] *= (1 - w[i])[:, None]; J[i, lo] = k; W[i, lo] = w[i]; hit |= q
            if hit.any(): A['JOINTS_0'] = put(J.astype(np.uint16), 'VEC4', 5123); A['WEIGHTS_0'] = put(W.astype(np.float32), 'VEC4', 5126); n += int(hit.sum())
    while len(B) % 4: B.append(0)
    j['buffers'] = [{'byteLength': len(B)}]; Js = json.dumps(j, separators=(',', ':')).encode(); Js += b' ' * (-len(Js) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Js) + len(B)) + struct.pack('<II', len(Js), 0x4E4F534A) + Js + struct.pack('<II', len(B), 0x004E4942) + B); print(os.path.basename(path), 'soft joints on', n, 'points', [np.round(c, 3).tolist() for c in cs])
if __name__ == '__main__': import re; main(sys.argv[1], *map(float, sys.argv[2:6]))
