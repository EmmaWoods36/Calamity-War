"""Shared pieces for the sleeve / upper-arm weight repair on Tripo + Mixamo-rigged fighters (any up axis)."""
import sys, json, re, struct
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
sys.path.insert(0, '/home/claude/emmawoods36/cw-uat/tools/mesh3d')
from fix_weights import load, view

class Model:
    def __init__(s, path):
        s.path = path; s.js, s.b = load(path); js = s.js
        s.skin = js['skins'][0]; s.names = [js['nodes'][i].get('name', '') for i in s.skin['joints']]; s.nJ = len(s.names)
        IBM = view(js, s.b, s.skin['inverseBindMatrices'])[0].astype(float).reshape(-1, 4, 4).transpose(0, 2, 1); bp = np.linalg.inv(IBM)[:, :3, 3]
        j = s.jid
        up = bp[j('Head$')[0]] - bp[j('Hips$')[0]]; lat = bp[j('LeftArm$')[0]] - bp[j('RightArm$')[0]]
        iu = int(np.argmax(np.abs(up))); il = int(np.argmax(np.abs(lat))); idp = 3 - iu - il
        s.perm = [il, idp, iu]; s.sign = np.array([np.sign(lat[il]), 1.0, np.sign(up[iu])])
        s.bind = bp[:, s.perm] * s.sign
        # every skinned primitive that uses this skin, concatenated (mesh-local positions; models are baked to one space)
        s.prims = []; Ps = []; Js = []; Ws = []
        for mi, m in enumerate(js['meshes']):
            for pi, pr in enumerate(m['primitives']):
                A = pr['attributes']
                if 'JOINTS_0' not in A: continue
                P = view(js, s.b, A['POSITION'])[0].astype(np.float64); J = view(js, s.b, A['JOINTS_0'])[0].astype(int); W = view(js, s.b, A['WEIGHTS_0'])[0].astype(np.float64)
                if 'indices' in pr: idx = view(js, s.b, pr['indices'])[0].ravel().astype(int)
                else: idx = np.arange(len(P))
                s.prims.append(dict(mesh=mi, prim=pi, n=len(P), idx=idx, A=A)); Ps.append(P); Js.append(J); Ws.append(W)
        s.off = np.cumsum([0] + [p['n'] for p in s.prims]); s.Praw = np.vstack(Ps); s.J = np.vstack(Js); W = np.vstack(Ws); s.W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
        s.P = s.Praw[:, s.perm] * s.sign
        s.tris = np.vstack([(p['idx'] + o).reshape(-1, 3) for p, o in zip(s.prims, s.off[:-1])])
    def jid(s, pat): return [i for i, n in enumerate(s.names) if re.search(pat, n, re.I)]
    def weld(s, tol=1e-5):
        key = np.round(s.P / tol).astype(np.int64); uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
        V = np.zeros((len(uq), 3)); V[inv] = s.P; D = np.zeros((len(V), s.nJ)); cnt = np.zeros(len(V))
        for k in range(4): np.add.at(D, (inv, s.J[:, k]), s.W[:, k])
        np.add.at(cnt, inv, 1); D /= cnt[:, None]
        TS = inv[s.tris]; good = (TS[:, 0] != TS[:, 1]) & (TS[:, 1] != TS[:, 2]) & (TS[:, 0] != TS[:, 2])
        return V, inv, D, TS, good

def edges_of(T): return np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0)
def harmonic(V, E, one, zero):
    n = len(V); w = 1.0 / np.maximum(np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1), 1e-4)
    L = coo_matrix((np.concatenate([w, w]), (np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]]))), shape=(n, n)).tocsr(); L = diags(np.asarray(L.sum(1)).ravel()) - L
    s = np.zeros(n); s[one] = 1.0; fi = np.where(~(one | zero))[0]
    if len(fi) and one.any(): s[fi] = spsolve((L[fi][:, fi] + diags(np.full(len(fi), 1e-9))).tocsc(), -(L[fi][:, np.where(one)[0]] @ np.ones(int(one.sum()))))
    return np.clip(s, 0, 1)
def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1); return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)
def components(n, E, keep):
    m = keep[E[:, 0]] & keep[E[:, 1]]; e = E[m]
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1]
