#!/usr/bin/env python3
"""Closes a body made of loose patches (Amber's outfit pack, Dec 29 2026: cracks across Baburu's face and neck). These surfaces came as up to ~2,900 separate pieces, thinned
one by one, so neighbouring rims no longer met: fine lines at rest, wide ones as soon as a joint moved. Rim points that face each other become one point (same place, same
joint shares, same normal); a rim point with no partner is laid on the neighbour's rim line. Small holes still open after that are filled. Pieces that were always apart stay apart.
    zip_patches.py file.glb ...   rewrites positions, normals and joint shares in place"""
import sys, os, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import Glb, DT, NC
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
ALL = '--all' in sys.argv; sys.argv = [a for a in sys.argv if a != '--all']   # --all: the head and hair are patches too (no separate game head)
def zipmesh(path, few=60, reach=.0045, nd=-.35, wide=.035, snap=.0005):
    raw = bytearray(open(path, 'rb').read()); g = Glb(path); base = 28 + struct.unpack('<I', raw[12:16])[0]; nj = len(g.jn); rep = []
    def put(i, val):
        x = g.j['accessors'][i]; v = g.j['bufferViews'][x['bufferView']]; dt = np.dtype(DT[x['componentType']]); c = NC[x['type']]; st = v.get('byteStride', 0) or c * dt.itemsize; o = base + v.get('byteOffset', 0) + x.get('byteOffset', 0)
        if dt.kind == 'u' and x.get('normalized'): mx = np.iinfo(dt).max; val = np.round(val * mx).astype(np.int64); val[:, 0] += mx - val.sum(1)
        a = np.ndarray((len(val), c), dt, raw, o, (st, dt.itemsize)); a[:] = val.astype(dt)
        if x['type'] == 'VEC3' and 'min' in x: x['min'], x['max'] = val.min(0).tolist(), val.max(0).tolist()
    parts = []; off = 0   # every primitive that is a patch surface is zipped together (a body and its separate sleeves share rims)
    for mi, m in enumerate(g.j['meshes']):
        for p in m['primitives']:
            A = p['attributes']; x = g.acc(A['POSITION']).astype(np.float64); F = (g.acc(p['indices']).astype(int) if 'indices' in p else np.arange(len(x))).reshape(-1, 3)
            if 'TEXCOORD_0' not in A or p.get('targets') or (len(x) < 1500 and not ALL): continue
            u, inv = np.unique(np.round(x * 1e6).astype(np.int64), axis=0, return_inverse=True); q = inv.ravel()[F]; n, _ = connected_components(coo_matrix((np.ones(len(q) * 2), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), (len(u),) * 2), directed=False)
            if n < few and not ALL: continue
            parts.append((p, x, F))
    if not parts: return 'nothing to do'
    X = np.vstack([x for _, x, _ in parts]); S = max(np.ptp(X, 0)); sz = [len(x) for _, x, _ in parts]; offs = np.r_[0, np.cumsum(sz)]; F = np.vstack([f + o for (_, _, f), o in zip(parts, offs)])
    D = np.zeros((len(X), nj), np.float32); N = np.zeros_like(X)
    for (p, x, f), o in zip(parts, offs):
        A = p['attributes']; J = g.acc(A['JOINTS_0']).astype(int); W = g.acc(A['WEIGHTS_0']).astype(np.float64); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); np.add.at(D, (np.arange(o, o + len(x))[:, None], J), W); N[o:o + len(x)] = g.acc(A['NORMAL']) if 'NORMAL' in A else 0
    mesh = np.concatenate([np.full(c, k) for k, c in enumerate(sz)])   # weld what is already the same point, inside one mesh only
    u, inv, cnt = np.unique(np.c_[np.round(X * 1e6).astype(np.int64), mesh], axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); n = len(u)
    avg = lambda V: (lambda M: (np.add.at(M, inv, V), M / cnt[:, None])[1])(np.zeros((n, V.shape[1])))
    P, WW, NN = avg(X), avg(D), avg(N); NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9); q = inv[F]
    _, comp = connected_components(coo_matrix((np.ones(len(q) * 2), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), (n,) * 2), directed=False)
    e = np.sort(np.vstack([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]), 1); e = e[e[:, 0] != e[:, 1]]; ue, ec = np.unique(e, axis=0, return_counts=True); rim = ue[ec == 1]; rv = np.unique(rim); R = reach * S
    # a piece can also meet itself (a sleeve cut open): then the two points must be far apart along the surface, not neighbours
    G = coo_matrix((np.ones(len(ue)), (ue[:, 0], ue[:, 1])), (n,) * 2).tocsr(); G = ((G + G.T) > 0).astype(np.float32); near = G @ G; near = ((near + G) > 0).astype(np.float32); near = near + near @ G; near.data[:] = 1; adj = lambda a, b: np.asarray(near[a, b]).ravel() > 0
    P0 = P.copy(); opp = np.zeros(n, int) - 1; ok = lambda a, b: ((comp[a] != comp[b]) | ~adj(a, b)) & ((NN[a] * NN[b]).sum(1) > nd) & (np.abs(WW[a] - WW[b]).sum(1) < 1.1)
    # partners: shortest pairs first, never two points of the same piece in one group
    pr = cKDTree(P[rv]).query_pairs(R * .72, output_type='ndarray'); a, b = rv[pr[:, 0]], rv[pr[:, 1]]; k = ok(a, b); a, b = a[k], b[k]; o = np.argsort(np.linalg.norm(P[a] - P[b], axis=1)); grp = {}; par = {}
    def find(x):
        while par.get(x, x) != x: x = par[x]
        return x
    for x, y in zip(a[o], b[o]):
        x, y = find(x), find(y)
        if x == y: continue
        gx, gy = grp.get(x, [x]), grp.get(y, [y]); t = gx + gy
        if (len(gx) > 1 or len(gy) > 1) and any(adj(i, j)[0] for i in gx for j in gy): continue
        if len(t) > 2 and np.ptp(P[t], 0).max() > R: continue
        par[y] = x; grp[x] = t
    done = np.zeros(n, bool)
    for x, t in grp.items():
        if find(x) != x or len(t) < 2: continue
        WW[t] = WW[t].mean(0); done[t] = True
        if np.ptp(P[t], 0).max() < snap * S: P[t] = P[t].mean(0)
    lone = 0
    for it in range(1):   # the rest take the joint shares of the neighbour's rim line
        L = rv[~done[rv]]; mid = (P[rim[:, 0]] + P[rim[:, 1]]) / 2; Tm = cKDTree(mid); el = np.linalg.norm(P[rim[:, 0]] - P[rim[:, 1]], axis=1); lone = 0; new = {}; why = [0, 0]
        for v, cand in zip(L, Tm.query(P[L], k=min(24, len(mid)))[1]):
            A, B = rim[cand, 0], rim[cand, 1]; c = (comp[A] != comp[v]) | ~(adj(np.full(len(A), v), A) | adj(np.full(len(A), v), B) | (A == v) | (B == v)); A, B = A[c], B[c]
            if not len(A): continue
            d = P[B] - P[A]; t = np.clip(((P[v] - P[A]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-15), 0, 1)[:, None]; Q = P[A] + d * t; r = np.linalg.norm(Q - P[v], axis=1); r = np.where((NN[A] @ NN[v] < nd) | (np.abs(WW[A] - WW[v]).sum(1) > 1.3), 9, r); i = r.argmin()
            if r[i] > R:
                why[0] += 1; continue
            w = WW[A[i]] * (1 - t[i]) + WW[B[i]] * t[i]
            if np.abs(w - WW[v]).sum() > 1.1: why[1] += 1; continue
            m = NN[A[i]] * (1 - t[i]) + NN[B[i]] * t[i]; new[v] = (Q[i], w, m / max(np.linalg.norm(m), 1e-9)); lone += 1
        for v, (x, w, m) in new.items(): WW[v] = w; P[v] = x if np.linalg.norm(x - P[v]) < snap * S else P[v]
    mv = P[inv] - X; X2 = X + np.where(np.abs(P - P0).max(1)[inv, None] > 0, mv, 0); D2 = WW[inv]; N2 = N.copy(); hit = (np.abs(P - P0).max(1) > 0) | done; pass; ch = hit[inv]
    for (p, x, f), o in zip(parts, offs):
        s = slice(o, o + len(x)); A = p['attributes']; put(A['POSITION'], X2[s])
        if 'NORMAL' in A: put(A['NORMAL'], N2[s])
        d = D2[s]; j = np.argsort(-d, 1)[:, :4]; w = np.take_along_axis(d, j, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); J0, W0 = g.acc(A['JOINTS_0']).astype(int), g.acc(A['WEIGHTS_0']).astype(np.float64); W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9); c = ch[s]
        J0 = J0.copy(); J0[c], W0[c] = j[c], w[c]; put(A['JOINTS_0'], J0); put(A['WEIGHTS_0'], W0)
    # then the holes that are left: points that now coincide are one point; every small open loop gets its own triangles (one flat colour, taken from its rim)
    K = np.round(P * 2e6).astype(np.int64); _, wid = np.unique(K, axis=0, return_inverse=True); wid = wid.ravel(); w0 = np.full(wid.max() + 1, -1); w0[wid[::-1]] = np.arange(n)[::-1]; QF = wid[q]; QF = QF[(QF[:, 0] != QF[:, 1]) & (QF[:, 1] != QF[:, 2]) & (QF[:, 2] != QF[:, 0])]
    he = np.vstack([QF[:, [0, 1]], QF[:, [1, 2]], QF[:, [2, 0]]]); es = np.sort(he, 1); uu, i1, c2 = np.unique(es, axis=0, return_index=True, return_counts=True); op = he[i1[c2 == 1]]
    PW, WP, NW = P[w0], WW[w0], NN[w0]; nb = {}; way = set()
    for x, y in op: nb.setdefault(int(x), set()).add(int(y)); nb.setdefault(int(y), set()).add(int(x)); way.add((int(x), int(y)))
    def loop(x, y, L):   # a way back from y to x of L-1 open edges
        st = [(y, (x, y))]
        while st:
            c, pth = st.pop()
            for z in nb.get(c, ()):
                if z == x and len(pth) == L and L > 2: return pth
                if len(pth) < L and z not in pth and np.linalg.norm(PW[z] - PW[x]) < wide * S: st.append((z, pth + (z,)))
    tris = []; filled = 0
    for L in range(3, 11):
        for x, y in list(way):
            if y not in nb.get(x, ()): continue
            lp = loop(x, y, L) if L < 9 or len(nb[x]) == 2 else None
            if not lp: continue
            if np.abs(WP[list(lp)] - WP[list(lp)].mean(0)).sum(1).max() > .95: continue
            for i in range(L): c, d = lp[i], lp[(i + 1) % L]; nb[c].discard(d); nb[d].discard(c)
            filled += 1; r = list(lp) if (lp[1], lp[0]) in way else list(lp)[::-1]
            if (r[0], r[1]) in way: r = r[::-1]
            while len(r) > 2:   # cut the flattest, shortest ear first
                k = min(range(len(r)), key=lambda i: np.linalg.norm(PW[r[i - 1]] - PW[r[(i + 1) % len(r)]])); tris.append((lp[0], r[k - 1], r[k], r[(k + 1) % len(r)])); r.pop(k)
    # strips over what is still parted: every open rim edge reaches across to the nearest facing rim point, from both sides
    rest = np.array([(x, y) for x, y in way if y in nb.get(x, ())]).reshape(-1, 2); RV = np.unique(rest); T2 = cKDTree(PW[RV]); wc = np.zeros(len(PW), int); wc[wid] = comp; nbr = {}
    for t in QF:
        for i in t: nbr.setdefault(int(i), set()).update(map(int, t))
    M = (PW[rest[:, 0]] + PW[rest[:, 1]]) / 2; dd, cc = T2.query(M, k=16); strip = 0; own_e = {}
    for fi, t in enumerate(q):   # which triangle corner owns an edge (its colour)
        w3 = [int(wid[i]) for i in t]
        for i in range(3): own_e.setdefault((w3[i], w3[(i + 1) % 3]), int(F[fi][i]))
    cols = []
    for (x, y), ds, cs in zip(rest, dd, cc):
        x, y = int(x), int(y); near2 = nbr[x] | nbr[y]
        for d_, c_ in zip(ds, cs):
            c = int(RV[c_])
            if c in near2 or NW[c] @ (NW[x] + NW[y]) < 0 or np.abs(WP[c] - WP[x]).sum() > .8: continue
            e_ = np.linalg.norm(PW[y] - PW[x]); L_ = PW[y] - PW[x]; h_ = np.linalg.norm(np.cross(L_, PW[c] - PW[x])) / max(e_, 1e-9)
            if d_ > max(reach * S, .75 * e_) or h_ > reach * S: continue
            tris.append((('e', x, y), y, x, c)); strip += 1; break
    own = {}   # which original corner lends its colour
    for i, w_ in enumerate(wid[inv]): own.setdefault(int(w_), i)
    add = {k: [] for k in range(len(parts))}
    for l0, *t in tris: k0 = own_e.get(l0[1:], own[l0[1]]) if isinstance(l0, tuple) else own[l0]; add[int(np.searchsorted(offs, k0, 'right') - 1)].append((k0, t))
    import json; ex = {}   # accessor -> new values, for the primitives that grow
    for k, (p, x, f) in enumerate(parts):
        A = p['attributes']; T = add[k]
        if not T: continue
        ids = np.array([t for _, t in T]).ravel(); src = np.repeat([o_ - offs[k] for o_, _ in T], 3); d = WP[ids]; jt = np.argsort(-d, 1)[:, :4]; w = np.take_along_axis(d, jt, 1); w /= w.sum(1, keepdims=True)
        gr = {'POSITION': PW[ids], 'NORMAL': NW[ids], 'JOINTS_0': jt, 'WEIGHTS_0': w}
        for key in A: gr.setdefault(key, g.acc(A[key])[src]); ex[A[key]] = gr[key]
        _, f1, bk = np.unique(np.c_[ids, src], axis=0, return_index=True, return_inverse=True)   # corners shared by filled triangles are stored once
        for key in A: ex[A[key]] = np.asarray(ex[A[key]])[f1]
        ex[('idx', id(p))] = np.r_[f.ravel(), bk.ravel() + len(x)]; p['_new'] = ('idx', id(p))
    bin_ = bytearray(raw[base:]); out = bytearray(); V, Ac = [], []; amap = {}
    def view(data, **k):
        while len(out) % 4: out.append(0)
        V.append(dict(buffer=0, byteOffset=len(out), byteLength=len(data), **k)); out.extend(data); return len(V) - 1
    def keep(i):
        if i in amap: return amap[i]
        x = dict(g.j['accessors'][i]); c = NC[x['type']]; dt = np.dtype(DT.get(x['componentType'], np.int16)); 
        if 'bufferView' in x:
            v = g.j['bufferViews'][x['bufferView']]; st = v.get('byteStride', 0) or c * dt.itemsize; o = v.get('byteOffset', 0) + x.get('byteOffset', 0); a = np.ndarray((x['count'], c), dt, bin_, o, (st, dt.itemsize)).copy()
            if i in ex:
                e_ = ex[i]
                if dt.kind == 'u' and x.get('normalized'): e_ = np.round(e_ * np.iinfo(dt).max)
                a = np.vstack([a, e_.astype(dt)]); x['count'] = len(a)
            if c * dt.itemsize % 4: a = np.pad(a, ((0, 0), (0, 4 // dt.itemsize - a.shape[1] % (4 // dt.itemsize)))) if c > 1 else a
            sd = {'byteStride': a.shape[1] * dt.itemsize} if a.shape[1] != c else {}
            x['bufferView'] = view(a.tobytes(), **sd); x.pop('byteOffset', None)
        for h in ('indices', 'values'):
            if 'sparse' in x: z = x['sparse'] = json.loads(json.dumps(x['sparse'])); v = g.j['bufferViews'][z[h]['bufferView']]; o = v.get('byteOffset', 0); z[h]['bufferView'] = view(bytes(bin_[o:o + v['byteLength']]))
        amap[i] = len(Ac); Ac.append(x); return amap[i]
    for m in g.j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: keep(i) for k, i in p['attributes'].items()}; nw = p.pop('_new', None)
            if nw: d = ex[nw].astype(np.uint32); Ac.append(dict(bufferView=view(d.tobytes()), componentType=5125, count=len(d), type='SCALAR')); p['indices'] = len(Ac) - 1
            elif 'indices' in p: p['indices'] = keep(p['indices'])
            for t in p.get('targets', []):
                for k in t: t[k] = keep(t[k])
    for sk in g.j['skins']: sk['inverseBindMatrices'] = keep(sk['inverseBindMatrices'])
    for an in g.j.get('animations', []):
        for sm in an['samplers']: sm['input'], sm['output'] = keep(sm['input']), keep(sm['output'])
    for im in g.j.get('images', []): v = g.j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = view(bytes(bin_[o:o + v['byteLength']]))
    while len(out) % 4: out.append(0)
    g.j['accessors'], g.j['bufferViews'], g.j['buffers'] = Ac, V, [{'byteLength': len(out)}]; J = json.dumps(g.j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + out); left_ = len(rest) - strip
    return f'{strip} strips, {filled} holes, together {len(tris)} triangles, {left_} of {len(op)} open edges left | {len(rv)} rim points: {int(done[rv].sum())} joined to a partner, {lone} laid on a rim line, {len(rv) - int(done[rv].sum()) - lone} left (nothing near {why[0]}, different joints {why[1]}); furthest move {np.linalg.norm(P - P0, axis=1).max() / S * 170:.2f} cm'
if __name__ == '__main__':
    for p in sys.argv[1:]: print(os.path.basename(p), zipmesh(p), flush=True)
