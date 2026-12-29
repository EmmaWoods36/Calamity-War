"""Hair pack by ChatGPT Astra (2026-12-29) on Amber's restored Baburu and Shinichi: only the hair, its bones and its motion data are taken; face, neck, body and colors stay ours.
take_hair.py"""
import sys, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from scipy.spatial import cKDTree
A_ = '/home/claude/in/astra/edited/'; M = 'assets/models3d/'; nm = lambda e, q: e.j['materials'][q['mat']]['name']; hq = lambda e, n: [q for q in e.parts if nm(e, q) == n]
def swap_bones(e, a, move=lambda p: p):
    dead = [k for k, n in enumerate(e.jn) if 'SM_Hair' in n]; dn = {e.joints[k] for k in dead}; keep = [k for k in range(len(e.jn)) if k not in dead]; lut = np.full(len(e.jn), -1); lut[keep] = np.arange(len(keep)); hk = lut[e.k('Head')]
    for q in e.parts:
        if q['J'] is not None: q['J'] = np.where(lut[q['J']] < 0, hk, lut[q['J']])
    for n in e.nodes:
        if 'children' in n: n['children'] = [c for c in n['children'] if c not in dn]
    e.joints = [e.joints[k] for k in keep]; e.jn = [e.jn[k] for k in keep]; e.W = e.W[keep]; off = e.pos('Head') - a.pos('Head'); m = {}
    todo = [k for k, n in enumerate(a.jn) if 'SM_Hair' in n]
    while todo:
        for k in list(todo):
            pk = a.pj(k)
            if pk in m or a.jn[pk] == 'Head': W = a.W[k].copy(); W[:3, 3] = move(W[:3, 3]) + off; m[k] = e.addjoint(a.nodes[a.joints[k]]['name'], W, m[pk] if pk in m else e.k('Head')); e.nodes[e.joints[m[k]]]['extras'] = a.nodes[a.joints[k]].get('extras'); todo.remove(k)
    L = np.zeros(len(a.jn), int)
    for k, n in enumerate(a.jn): L[k] = m[k] if k in m else e.k(n) if n in e.jn else e.k('Head')
    return L, off
def like(q, P, J, W, k=4):   # weights of the nearest points
    d, i = cKDTree(P).query(q, k=k); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); n = max(J.max() + 1, 1); S = np.zeros((len(q), n)); [np.add.at(S, (np.arange(len(q))[:, None], J[i[:, c]]), W[i[:, c]] * w[:, c:c + 1]) for c in range(k)]; o = np.argsort(-S, 1)[:, :4]; w = np.take_along_axis(S, o, 1); return o, w / w.sum(1, keepdims=True), i[:, 0]
def baburu():
    a, o = Ed(A_ + '06_baburu.glb'), Ed('/tmp/old/bab.glb'); Aq, Oq = hq(a, 'CW_Hair')[0], hq(o, 'CW_Hair')[0]; delta = Aq['P'] - Oq['P']; g = Ed(M + 'baburu/baburu_new.glb'); Cq = hq(g, 'CW_Hair')[0]; base = Cq['P'].copy(); t = cKDTree(Oq['P']); back = lambda p: p + np.median((base - Oq['P'])[t.query(p, k=12)[1]], 0)   # joints follow the head shape she has now
    hg = g.pos('Head').copy(); L, _ = swap_bones(g, a, back); Cq['P'] = base + delta; Cq['J'], Cq['W'], Cq['N'] = L[Aq['J']], Aq['W'].copy(), (Cq['N'] + Aq['N'] - Oq['N']); g.save(M + 'baburu/baburu_new.glb')
    s = Ed(M + 'baburu/baburu_street.glb'); L, off = swap_bones(s, a, back)
    for q in hq(s, 'CW_Hair'): J, W, i = like(q['P'] - s.pos('Head'), base - hg, L[Aq['J']], Aq['W']); q['P'] = q['P'] + delta[i]; q['J'], q['W'] = J, W
    s.save(M + 'baburu/baburu_street.glb')
def shinichi():
    a, e = Ed(A_ + '01_shinichi.glb'), Ed(M + 'shinichi/shinichi_new.glb'); L, off = swap_bones(e, a); q = hq(a, 'CW_New_hair')[0]; old = hq(e, 'CW_New_hair')[0]; mt = e.takemat(a, q['mat'], 'CW_New_hair'); z = dict(q); z.update(P=q['P'] + off, J=L[q['J']], mat=mt, node=old['node'], mesh=old['mesh'], K=[]); e.parts[[id(x) for x in e.parts].index(id(old))] = z
    for r in hq(e, 'CW_New_hair_n') + hq(e, 'CW_New_hair_nape'): r['J'], r['W'], _ = like(r['P'], z['P'], z['J'], z['W'])
    e.save(M + 'shinichi/shinichi_new.glb')
baburu(); shinichi()
