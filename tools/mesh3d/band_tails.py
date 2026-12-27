#!/usr/bin/env python3
"""Rai's headband tails, movable from the knot to the tip (Amber, Dec 27 2026: "Rai and his transformations' headbands should move in the wind… and when he jumps and
stuff"). Only the outer half of each tail had joints, and two Sports forms had none. Every tail gets a chain of six joints named SM_Band_Tail<nn>_<k>; the ribbon solver is
engine3d/bandTails.js.   band_tails.py in.glb out.glb tails [ellipsoid scale]"""
import sys, os, json, struct, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
SEG = 6
def main(src, dst, want, out=1.0):
    g = Glb(src); j = g.j; B = g.B; hd = next(k for k, x in enumerate(g.jn) if re.search(r'(^|[^a-z])(mixamorig:?)?head$', x, 2)); old = [k for k, x in enumerate(g.jn) if x.startswith('SM_Band_')]
    PR = []; off = 0
    for mi, m in enumerate(j['meshes']):
        for p in m['primitives']:
            if j['materials'][p['material']].get('name') == 'CW_Face': continue
            a = p['attributes']; P = g.acc(a['POSITION']).astype(float); J, W = g.acc(a['JOINTS_0']).astype(int), g.acc(a['WEIGHTS_0']).astype(float); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); T = g.acc(p['indices']).reshape(-1, 3).astype(int); PR.append((p, P, J, W, T, off)); off += len(P)
    P = np.vstack([q[1] for q in PR]); J = np.vstack([q[2] for q in PR]); W = np.vstack([q[3] for q in PR]); T = np.vstack([q[4] + q[5] for q in PR]); w = np.unique(np.round(P / g.H * 4000).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); n = w.max() + 1; Q = np.zeros((n, 3)); Q[w] = P
    hw = (W * np.isin(J, [hd] + old)).sum(1); H = np.zeros(n); H[w] = hw; loc = np.stack([(Q - g.head) @ v for v in (g.rt, g.up, g.fwd)], 1) / g.H   # units: hips to head
    E = np.vstack([w[T][:, [0, 1]], w[T][:, [1, 2]], w[T][:, [2, 0]]]); E = E[E[:, 0] != E[:, 1]]; G = coo_matrix((np.linalg.norm(Q[E[:, 0]] - Q[E[:, 1]], axis=1) + 1e-9, (E[:, 0], E[:, 1])), shape=(n, n)).tocsr(); G = G.maximum(G.T)
    # the skull with hair and band, seen from above: an ellipse at each height; what sticks out of it behind is tail
    hv = (H > .5) & (loc[:, 1] > .0); mid = np.median(loc[hv], 0); core = hv & (np.abs(loc[:, 0]) < .19); rx = np.percentile(np.abs(loc[hv & (loc[:, 1] > .2), 0]), 90); zf, zb_ = np.percentile(loc[core & (loc[:, 1] > .2), 2], [98, 6]); cz, rz = (zf + zb_) / 2, (zf - zb_) / 2; e = np.hypot(loc[:, 0] / rx, (loc[:, 2] - cz) / rz); print('head half width %.3f depth %.3f' % (rx, rz), 'height', round(float(loc[hv, 1].max()), 2))
    cand = (H > .5) & (e > 1.10 * out); cc = connected_components(G[cand][:, cand])[1]; ids = np.nonzero(cand)[0]; best = max(range(cc.max() + 1), key=lambda c: (cc == c).sum() * (np.median(loc[ids[cc == c], 2]) < cz) * (e[ids[cc == c]].max() > 1.5)); parts = [ids[cc == c] for c in range(cc.max() + 1) if e[ids[cc == c]].max() > 1.45 and np.median(loc[ids[cc == c], 2]) < cz + .02 and loc[ids[cc == c], 1].mean() > -.75 and (cc == c).sum() > 40]; tail = np.concatenate(parts); print('pieces', [len(x) for x in parts])
    knot = Q[tail[np.argsort(e[tail])[:12]]].mean(0); allow = np.zeros(n, bool); allow[tail] = True; root = tail[np.argsort(np.linalg.norm(Q[tail] - knot, axis=1))[:6]]
    if len(parts) > 1:   # tails that touch the head at different places: join them at the knot
        r_ = [x[np.argsort(e[x])[:4]] for x in parts]; root = np.concatenate(r_)
    d = dijkstra(G[allow][:, allow], indices=np.searchsorted(np.nonzero(allow)[0], np.sort(root)), min_only=True); D = np.full(n, np.inf); D[np.nonzero(allow)[0]] = d; mx = D[tail][np.isfinite(D[tail])].max()
    # split into tails: cut the root away until the asked number of long pieces is left
    for cut in np.linspace(.02, .7, 80) * mx:
        m = allow & (D > cut) & np.isfinite(D); c2 = connected_components(G[m][:, m])[1]; ii = np.nonzero(m)[0]; big = [ii[c2 == c] for c in range(c2.max() + 1)]; big = [b for b in big if D[b].max() - cut > .30 * mx and len(b) > 12]
        if len(big) == want: break
    assert len(big) == want, ('tails found', len(big)); print('split at %.2f of the length' % (cut / mx), [len(b) for b in big])
    lab = np.full(n, -1); 
    for t, b in enumerate(big): lab[b] = t
    chains = []; near = np.concatenate([Q[r][None] for r in root]); 
    for t, b in enumerate(big):
        L = np.percentile(D[b], 99); bins = np.linspace(cut, L, 14); C = [Q[b[(D[b] >= x) & (D[b] <= y + 1e-9)]].mean(0) for x, y in zip(bins[:-1], bins[1:]) if ((D[b] >= x) & (D[b] <= y + 1e-9)).any()]; r0 = Q[root[np.argmin(np.linalg.norm(Q[root] - C[0], axis=1))]] if len(parts) > 1 else knot; far = b[np.argsort(-D[b])[:4]]; C = np.vstack([r0, C, Q[far].mean(0)]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; chains.append((np.stack([np.interp(np.linspace(0, s[-1], SEG + 1), s, C[:, i]) for i in range(3)], 1), s[-1]))
    rest = np.nonzero(allow & (lab < 0) & np.isfinite(D))[0]   # between the knot and the split: whichever tail runs closest
    def along(c, X): a, b_ = c[:-1], c[1:]; v = b_ - a; u = np.clip(((X[:, None] - a) * v).sum(-1) / (v * v).sum(-1), 0, 1); dd = np.linalg.norm(X[:, None] - (a + u[..., None] * v), axis=-1); k = dd.argmin(1); return k + u[np.arange(len(X)), k], dd.min(1)
    if len(rest): lab[rest] = np.stack([along(c, Q[rest])[1] for c, _ in chains], 1).argmin(1)
    NJ = np.zeros((n, 4), int); NW = np.zeros((n, 4)); base = len(g.joints); on = np.nonzero(lab >= 0)[0]
    for t, (c, L) in enumerate(chains):
        v = np.nonzero(lab == t)[0]; s, _ = along(c, Q[v]); x = np.clip(s - .5, 0, SEG - 1); k = np.minimum(x.astype(int), SEG - 2); f = x - k; f = f * f * (3 - 2 * f); h = np.clip(1 - (s - .02) / .35, 0, 1); b0 = base + t * SEG
        NJ[v] = np.stack([b0 + k, b0 + k + 1, np.full(len(v), hd), np.full(len(v), hd)], 1); NW[v] = np.stack([(1 - f) * (1 - h), f * (1 - h), h, 0 * h], 1)
    # loose weights of the old joints anywhere else go back to the head
    def store(i, arr): ac = j['accessors'][i]; bv = j['bufferViews'][ac['bufferView']]; dt = DT[ac['componentType']]; x = np.ndarray((ac['count'], 4), dt, B, bv.get('byteOffset', 0) + ac.get('byteOffset', 0), (bv.get('byteStride', 0) or 4 * dt().itemsize, dt().itemsize)); x[:] = arr if dt == np.float32 or arr.max() > 1.5 else np.round(arr * np.iinfo(dt).max)
    sel = lab[w] >= 0; J2, W2 = J.copy(), W.copy(); J2[np.isin(J2, old)] = hd; J2[sel] = NJ[w[sel]]; W2[sel] = NW[w[sel]]; assert base + want * SEG < 256
    for p, P_, _, _, _, o in PR: s = slice(o, o + len(P_)); store(p['attributes']['JOINTS_0'], J2[s]); store(p['attributes']['WEIGHTS_0'], W2[s].astype(np.float32))
    sk = j['skins'][0]; ib = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); headBind = np.linalg.inv(ib[hd]); inv = list(ib); hn = g.joints[hd]
    for k in old: j['nodes'][g.joints[k]]['name'] = 'Retired_' + j['nodes'][g.joints[k]]['name']
    for t, (c, L) in enumerate(chains):
        par, pb = hn, headBind
        for k in range(SEG + 1):   # the last one only marks the tip
            m = headBind.copy(); m[:3, 3] = c[k]; l = np.linalg.inv(pb) @ m; node = dict(name=f'SM_Band_Tail{t + 1:02d}_{k + 1:02d}', matrix=l.T.ravel().tolist()) if 0 else dict(name=f'SM_Band_Tail{t + 1:02d}_{k + 1:02d}', translation=l[:3, 3].tolist()); j['nodes'].append(node); ni = len(j['nodes']) - 1; j['nodes'][par].setdefault('children', []).append(ni)
            if k < SEG: sk['joints'].append(ni); inv.append(np.linalg.inv(m))
            par, pb = ni, m
    # the joints were appended tail by tail, so their numbers are the ones used in the weights
    while len(B) % 4: B.append(0)
    arr = np.array(inv).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32); o = len(B); B.extend(arr.tobytes()); j['bufferViews'].append(dict(buffer=0, byteOffset=o, byteLength=arr.nbytes)); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=5126, count=len(arr), type='MAT4')); sk['inverseBindMatrices'] = len(j['accessors']) - 1
    for q in j['skins'][1:]:
        if q['joints'] == g.joints[:]: q['joints'], q['inverseBindMatrices'] = sk['joints'], sk['inverseBindMatrices']
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(os.path.basename(dst), 'tails', want, 'lengths', [round(L / g.H, 2) for _, L in chains], 'points', int(sel.sum()), 'skins', len(j['skins']))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], int(sys.argv[3]), *map(float, sys.argv[4:]))
