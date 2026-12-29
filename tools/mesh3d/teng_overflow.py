#!/usr/bin/env python3
"""Tenganisha, Artificial Overflow (Amber's model and art, Dec 29 2026). Takes the rigged review model, cuts the hair free of the jacket, builds the jacket back that was hidden under it,
gives the body its own weights (shoulders no longer hang on hair joints) and the hair eight four-joint chains, thins 180k triangles for phones and repaints in 3D from the art.
  teng_overflow.py in.glb out.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
import heapq, open3d as o3d, xatlas, fast_simplification as fs, scipy.sparse as sp
from scipy.sparse.linalg import spsolve, factorized
from scipy.spatial import cKDTree
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def pics(path):
    raw = open(path, 'rb').read(); L = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + L]); bn = raw[28 + L:]; o = []
    for i in j['images']: v = j['bufferViews'][i['bufferView']]; a = v.get('byteOffset', 0); o.append(cv2.imdecode(np.frombuffer(bn[a:a + v['byteLength']], np.uint8), 1)[..., ::-1].astype(np.float32))
    return o
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def vnorm(V, T): f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros_like(V); [np.add.at(n, T[:, k], f) for k in range(3)]; return nrm(n)
def lap(n, T):
    i = np.r_[T[:, 0], T[:, 1], T[:, 2]]; k = np.r_[T[:, 1], T[:, 2], T[:, 0]]; A = sp.coo_matrix((np.ones(len(i)), (i, k)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); return sp.diags(np.asarray(A.sum(1)).ravel()) - A
# the back of the jacket, read off the slices (height below the head joint -> how far back)
def back(x, y): c = np.interp(-y, [0, .05, .10, .14, .18, .22, .27, .33, .42], [.055, .078, .088, .093, .096, .092, .077, .061, .055]); w = np.interp(-y, [0, .05, .14, .18, .27, .42], [.24, .27, .24, .19, .165, .16]); u = np.clip(np.abs(x) / w, 0, 1); return -c * (1 - .42 * u ** 2.6)
def segment(V, T, dbg=None):   # which triangles are head and hair: grown from sure places, creases are walls
    C = V[T].mean(1); N = nrm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])); x, y, z = C.T; b = back(x, y); ax = np.abs(x)
    hair = (y > .085) | (y > .035) & (z > .10) & (ax < .07) | (y > .02) & (ax > .17) | (y > .0) & (z < -.09) | (z < b - .035) & (y > -.5) & (ax < .30) & (y < .02)
    body = (y < -.52) | (ax > .27) & (y < -.03) | (z > .03) & (y < -.10) | (y < -.2) & (z > b + .02) & (ax < .3) | (ax > .15) & (z > -.02) & (y < -.05) | (ax < .07) & (z > .02) & (y < -.085)
    body |= (ax < .075) & (z > .03) & (z < .092) & (y < .04) & (y > -.06) | (ax < .15) & (z > .02) & (y < -.01) & (y > -.06)
    body &= ~hair
    E = {}; adj = [[] for _ in T]
    for t, (a, c, d) in enumerate(T):
        for p, q in ((a, c), (c, d), (d, a)):
            k = (p, q) if p < q else (q, p); o = E.pop(k, None)
            if o is None: E[k] = t
            else:
                e = C[o] - C[t]; L = np.linalg.norm(e); concave = max(0, float(N[t] @ e) / (L + 1e-9)); w = L * (1 + 60 * concave ** 1.0); adj[t].append((o, w)); adj[o].append((t, w))
    D = np.full(len(T), 1e9); lab = np.zeros(len(T), int); hp = []
    for t in np.where(hair)[0]: D[t] = 0; lab[t] = 1; hp.append((0., t))
    for t in np.where(body)[0]: D[t] = 0; hp.append((0., t))
    # the wall also stands where the jacket surface should be
    heapq.heapify(hp); off = np.where((y < .0) & (z < 0), np.abs(z - b), .05)
    while hp:
        d, t = heapq.heappop(hp)
        if d > D[t]: continue
        for o, w in adj[t]:
            n = d + w * (1 + (6 if (lab[t] == 0) == (z[o] < b[o] - .006) and y[o] < 0 and z[o] < 0 else 0))
            if n < D[o]: D[o] = n; lab[o] = lab[t]; heapq.heappush(hp, (n, o))
    return lab == 1, adj
def close(V, T, keep):   # smooth surface over what the hair hid
    pc = o3d.geometry.PointCloud(); N = vnorm(V, T); u = np.unique(T); sel = u[(V[u, 1] > -.62) & (V[u, 1] < .10)] if keep is None else u[keep(V[u])]
    pc.points = o3d.utility.Vector3dVector(V[sel]); pc.normals = o3d.utility.Vector3dVector(N[sel]); m, _ = o3d.geometry.TriangleMesh.create_from_point_cloud_poisson(pc, depth=7, n_threads=1); return np.asarray(m.vertices), np.asarray(m.triangles)
def main(src, dst):
    e = Ed(src); q = e.parts[0]; nor, dif, mr = pics(src); H = e.pos('Head'); B = np.stack([e.rt, e.up, e.fwd]); V0 = (q['P'] - H) @ B.T; U0 = q['U']; T0 = q['T']; N0 = nrm(q['N'] @ B.T)
    if len(sys.argv) > 3: px_ = np.clip((U0 * 2048).astype(int), 0, 2047); br = dif[px_[:, 1], px_[:, 0]].mean(1); m = (br > 90) & (V0[:, 2] > .06) & (V0[:, 1] > -.09); np.save('/tmp/bright.npy', np.c_[V0[m], br[m]]); np.save('/tmp/facev.npy', V0[(V0[:, 2] > .03) & (V0[:, 1] > -.12)]); return
    r, inv = np.unique(np.round(V0, 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[T0]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[ok]; T0 = T0[ok]; V = r
    wn = np.zeros((len(V), len(e.jn))); np.add.at(wn, (inv[:, None].repeat(q['J'].shape[1], 1), q['J']), q['W']); wn /= np.maximum(wn.sum(1, keepdims=True), 1e-9)
    hs, adj = segment(V, T)
    # tidy: stray flakes go to whatever surrounds them
    for want in (True, False):
        f = np.where(hs == want)[0]; m = -np.ones(len(T), int); m[f] = np.arange(len(f)); ij = [(m[a], m[b]) for a in f for b, _ in adj[a] if m[b] >= 0]; ij = np.array(ij); n, l = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(ij)), (ij[:, 0], ij[:, 1])), (len(f), len(f)))); c = np.bincount(l); big = c.argmax()
        for k in range(n):
            if k != big and c[k] < 1500 and any(m[b] < 0 for a in f[l == k] for b, _ in adj[a]): hs[f[l == k]] = not want
    print('hair+head', hs.sum(), 'body', (~hs).sum())
    def sub(t): u, i = np.unique(t, return_inverse=True); return V[u], i.reshape(-1, 3), u
    bv, bt, bu = sub(T[~hs]); hv, ht, hu = sub(T[hs])
    # hidden back, shoulders and the neck inside the collar
    pv, pt = close(bv, bt, None); tr = cKDTree(bv); d = tr.query(pv)[0]; far = d > .007; f = far[pt].any(1) & (pv[pt][:, :, 1].min(1) > -.37) & (pv[pt][:, :, 1].max(1) < .06) & (np.abs(pv[pt][:, :, 0]).max(1) < .30)
    f &= (pv[pt][:, :, 2].mean(1) < .03); fv, fi = np.unique(pt[f], return_inverse=True); ft = fi.reshape(-1, 3); fv = pv[fv]; fv = fv - vnorm(fv, ft) * .0025; print('hidden back', len(ft))
    nb = len(bv); bv2 = np.vstack([bv, fv]); bt2 = np.vstack([bt, ft + nb])
    # ---- thin
    def thin(v, t, n): a, b = fs.simplify(v.astype(np.float32), t.astype(np.int32), target_count=n, agg=3); return a.astype(float), b.astype(int)
    face = lambda p: (p[:, 2] > .02) & (np.abs(p[:, 0]) < .13) & (p[:, 1] < .17)
    s = 1 + 2.2 * np.exp(-((hv - [0, .04, .13]) ** 2).sum(1) / .011)   # the face keeps more triangles: blown up while thinning
    c0 = np.array([0, .04, .13]); g = lambda p, k: c0 + (p - c0) * k
    a, b = thin(hv, ht, 30000); hv3, ht3 = a, b; bv3, bt3 = thin(bv2, bt2, 27000)
    # ---- weights of the body: the pack's where they're the body's own, spread smoothly over the rest
    hj = np.array(['Hair' in n for n in e.jn]); hd = np.array([bool(re.search('^(mixamorig:?)?(Head|Neck)', n)) for n in e.jn]); W = np.vstack([wn[bu], np.zeros((len(fv), len(e.jn)))]); bad = np.r_[W[:nb][:, hj].sum(1) > .02, np.ones(len(fv), bool)]
    x, y, z = bv2.T; neck = np.r_[(np.hypot(x[:nb] / 1.1, z[:nb] - .0) < .115) & (y[:nb] > -.10), np.zeros(len(fv), bool)]; bad |= (y > -.42) & (np.abs(x) < .36); bad &= ~((y < -.42))
    k = {n: e.jn.index(n) for n in e.jn}; J = lambda n: next(k[a] for a in k if re.sub('^mixamorig:?', '', a) == n); W[bad] = 0; fix = ~bad; seed = np.zeros(len(bv2), bool)
    def put(m, **w): W[m] = 0; [W.__setitem__((m, J(n)), v) for n, v in w.items()]; seed[m] = True
    ax = np.abs(x); L = x > 0
    core = (ax < .135) & (y < -.13) & (y > -.42) & bad; t = np.clip((-y - .13) / .29, 0, 1)
    hipY = e.pos; ys = {n: -((e.pos(n) - H) @ e.up) for n in ('Spine2', 'Spine1', 'Spine', 'Hips')}; nn = ['Spine2', 'Spine1', 'Spine', 'Hips']; m = np.where(core)[0]; W[m] = 0
    for i, n in enumerate(nn): W[m, J(n)] = np.interp(-y[m], [ys[a] for a in nn], np.eye(4)[i])
    seed[m] = True; put((ax < .12) & (y > -.12) & (y < -.095) & bad & (z > .03), Spine2=1.); put(bad & (y > -.055) & (np.hypot(x, z) < .10), Neck=1.)
    for s_, sd in (('Left', L), ('Right', ~L)):
        put(bad & sd & (ax > .285) & (y > -.24), **{s_ + 'Arm': 1.}); put(bad & sd & (ax > .13) & (ax < .16) & (y > -.09), **{s_ + 'Shoulder': .6, 'Spine2': .4})
    fre = bad & ~seed; far = tr.query(fv)[1]; Lp = lap(len(bv2), bt2).tolil() if False else lap(len(bv2), bt2)
    ii = np.arange(len(fv)) + nb; dd, nnb = cKDTree(bv).query(fv, k=4); r_ = np.repeat(ii, 4); c_ = nnb.ravel(); w_ = (np.exp(-(dd / .012) ** 2) * 2).ravel(); X = sp.coo_matrix((w_, (r_, c_)), Lp.shape).tocsr(); X = X + X.T; Lp = Lp + sp.diags(np.asarray(X.sum(1)).ravel()) - X + sp.eye(len(bv2)) * 1e-7
    F = np.where(fre)[0]; K = np.where(~fre)[0]; so = factorized(Lp[F][:, F].tocsc()); R = -Lp[F][:, K]; use = np.where(W[K].sum(0) > 0)[0]
    for c in use: W[F, c] = np.maximum(so(R @ W[K, c]), 0)
    W[:, hj] = 0; no = W.sum(1) < 1e-6; W[no] = W[~no][cKDTree(bv2[~no]).query(bv2[no])[1]]; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    def carry(v, sv, sw): d, i = cKDTree(sv).query(v, k=4); w = 1 / (d + 1e-5); return (sw[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
    Wb = carry(bv3, bv2, W)
    # ---- hair chains: eight round the back, four joints each, from the skull's edge to the tips
    hx, hy, hz = hv.T; ch = [-.17, -.125, -.08, -.028, .028, .08, .125, .17]; lv = [0.03, -.09, -.20, -.31]; par = J('Head'); names = []; pts = []
    for i, cx in enumerate(ch):
        pk = par
        for n, yy in enumerate(lv):
            m = (np.abs(hx - cx) < .03) & (np.abs(hy - yy) < .03) & (hz < back(np.full_like(hx, cx), np.full_like(hx, yy)) - .01); zz = np.median(hz[m]) if m.sum() > 20 else pts[-1][2] if n else -.10
            p = np.array([cx * (1 if n else .75), yy, min(zz, back(cx, yy) - .035) if n else -.09]); pts.append(p); nm = 'SM_Hair_R_%02d_%02d' % (i + 1, n + 1); M = np.eye(4); M[:3, :3] = B.T; M[:3, 3] = H + p @ B; e.addjoint(nm, M, pk); pk = len(e.jn) - 1; names.append(pk)
    x, y, z = hv3.T; Wh = np.zeros((len(hv3), len(e.jn))); bk = st(.02, -.05, z) * st(.05, -.06, y) * (1 - np.exp(-0)); g = np.exp(-((x[:, None] - np.array(ch)) / .034) ** 2); g[:, 0] += x < ch[0]; g[:, -1] += x > ch[-1]; g /= g.sum(1, keepdims=True)
    ln = np.stack([np.interp(-y, [-a for a in lv], np.eye(4)[n]) for n in range(4)], 1)
    side = st(.10, .16, np.abs(x)) * st(.05, -.03, y); free = np.maximum(bk, side * .9); neckfront = (np.hypot(x, z - .0) < .085) & (y < .02); free[neckfront] = 0
    for i in range(8):
        for n in range(4): Wh[:, names[i * 4 + n]] = free * g[:, i] * ln[:, n]
    low = st(-.045, -.10, y) * neckfront; Wh[:, J('Head')] = (1 - free) * (1 - low); Wh[:, J('Neck')] = (1 - free) * low
    Wb = np.hstack([Wb, np.zeros((len(Wb), len(e.jn) - Wb.shape[1]))])
    # ---- paint
    sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(T.astype(np.uint32))); hid = o3d.t.geometry.RaycastingScene(); hid.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(T[~hs].astype(np.uint32))); hsc = o3d.t.geometry.RaycastingScene(); hsc.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(T[hs].astype(np.uint32)))
    e1, e2 = V0[T0[:, 1]] - V0[T0[:, 0]], V0[T0[:, 2]] - V0[T0[:, 0]]; u1, u2 = U0[T0[:, 1]] - U0[T0[:, 0]], U0[T0[:, 2]] - U0[T0[:, 0]]; dt = u1[:, :1] * u2[:, 1:] - u2[:, :1] * u1[:, 1:]; dt[np.abs(dt) < 1e-14] = 1e-14
    TT, BB = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / dt, (e2 * u1[:, :1] - e1 * u2[:, :1]) / dt
    def bil(I, uv):
        h, w = I.shape[:2]; n = len(uv); m = int(np.ceil(n / 2048)) * 2048; q_ = np.zeros((m, 2), np.float32); q_[:n] = uv * [w, h] - .5; q_ = q_.reshape(-1, 2048, 2); return cv2.remap(I, q_[..., 0], q_[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(m, -1)[:n]
    parts = []
    for nm, v, t, w, S, scn, idx in (('head', hv3, ht3, Wh, 2048, hsc, np.where(hs)[0]), ('body', bv3, bt3, Wb, 2048, hid, np.where(~hs)[0])):
        vn = vnorm(v, t); at = xatlas.Atlas(); at.add_mesh((v * (1 if nm == 'body' else 1)).astype(np.float32), t.astype(np.uint32), vn.astype(np.float32)); co = xatlas.ChartOptions(); co.max_iterations = 1; po = xatlas.PackOptions(); po.resolution = S; po.padding = 3; po.bilinear = True; at.generate(co, po); vm, ti, uv = at[0]; ti = ti.astype(int)
        P, Nn = v[vm], vn[vm]; px = uv * S - .5; own = -np.ones((S, S), int); 
        for k, tri in enumerate(px[ti]): cv2.fillConvexPoly(own := own.astype(np.int32), np.round(tri * 16).astype(np.int32), int(k), 8, 4)
        yy, xx = np.where(own >= 0); tr_ = own[yy, xx]; A, Bb, Cc = px[ti[tr_, 0]], px[ti[tr_, 1]], px[ti[tr_, 2]]; pt = np.stack([xx, yy], 1).astype(float); dn = (Bb[:, 0] - A[:, 0]) * (Cc[:, 1] - A[:, 1]) - (Cc[:, 0] - A[:, 0]) * (Bb[:, 1] - A[:, 1]); dn[np.abs(dn) < 1e-9] = 1e-9
        b1 = ((pt[:, 0] - A[:, 0]) * (Cc[:, 1] - A[:, 1]) - (Cc[:, 0] - A[:, 0]) * (pt[:, 1] - A[:, 1])) / dn; b2 = ((Bb[:, 0] - A[:, 0]) * (pt[:, 1] - A[:, 1]) - (pt[:, 0] - A[:, 0]) * (Bb[:, 1] - A[:, 1])) / dn; bc = np.clip(np.stack([1 - b1 - b2, b1, b2], 1), 0, 1); bc /= bc.sum(1, keepdims=True)
        pos = (P[ti[tr_]] * bc[..., None]).sum(1); nn_ = nrm((Nn[ti[tr_]] * bc[..., None]).sum(1)); cp = scn.compute_closest_points(o3d.core.Tensor(pos.astype(np.float32))); pi = idx[cp['primitive_ids'].numpy().astype(int)]; pu = cp['primitive_uvs'].numpy(); dist = np.linalg.norm(cp['points'].numpy() - pos, axis=1); bw = np.stack([1 - pu.sum(1), pu[:, 0], pu[:, 1]], 1)
        su = (U0[T0[pi]] * bw[..., None]).sum(1); col = bil(dif, su); m_ = bil(mr, su); nt = bil(nor, su) / 127.5 - 1; sn = nrm((N0[T0[pi]] * bw[..., None]).sum(1)); tg = nrm(TT[pi] - sn * (TT[pi] * sn).sum(1, keepdims=True)); bt_ = nrm(BB[pi] - sn * (BB[pi] * sn).sum(1, keepdims=True)); hn = nrm(tg * nt[:, :1] - bt_ * nt[:, 1:2] * 1 + sn * np.maximum(nt[:, 2:], .2))
        hidden = (dist > .008) if nm == 'body' else np.zeros(len(pos), bool)
        C, RO = repaint(nm, pos, nn_, hn, col, hidden)
        hn[hidden] = nn_[hidden]
        parts.append(dict(nm=nm, P=P, N=Nn, U=uv, T=ti, W=w[vm], S=S, yx=(yy, xx), C=C, R=RO, hn=hn, tr=tr_, px=px, sn=nn_))
    e.parts = []; g_ = e.j; g_['materials'] = []; g_['textures'] = []; g_['images'] = []; e.im = []; e.mime = []
    for p in parts:   # tangent normals for three.js (its own derivative frame: u right, v down in glTF)
        S = p['S']; ti = p['T']; Pp, Up = p['P'], p['U']; a1, a2 = Pp[ti[:, 1]] - Pp[ti[:, 0]], Pp[ti[:, 2]] - Pp[ti[:, 0]]; v1, v2 = Up[ti[:, 1]] - Up[ti[:, 0]], Up[ti[:, 2]] - Up[ti[:, 0]]; d_ = v1[:, :1] * v2[:, 1:] - v2[:, :1] * v1[:, 1:]; d_[np.abs(d_) < 1e-14] = 1e-14
        tx, bx = ((a1 * v2[:, 1:] - a2 * v1[:, 1:]) / d_)[p['tr']], ((a2 * v1[:, :1] - a1 * v2[:, :1]) / d_)[p['tr']]; n = p['sn']; tx = nrm(tx - n * (tx * n).sum(1, keepdims=True)); bx = nrm(bx - n * (bx * n).sum(1, keepdims=True)); loc = np.stack([(p['hn'] * tx).sum(1), -(p['hn'] * bx).sum(1), np.maximum((p['hn'] * n).sum(1), .25)], 1); loc[:, :2] *= .8; loc = nrm(loc)
        def img(vals, bg):
            I = np.zeros((S, S, 3), np.float32); M = np.zeros((S, S), np.uint8); I[p['yx']] = vals; M[p['yx']] = 1; k = np.ones((3, 3), np.uint8)
            for _ in range(6): b_ = cv2.blur(I * M[..., None], (3, 3)); c_ = cv2.blur(M.astype(np.float32), (3, 3)); g2 = (c_ > 0) & (M == 0); I[g2] = b_[g2] / c_[g2][:, None]; M[g2] = 1
            I[M == 0] = bg; return np.clip(I, 0, 255).astype(np.uint8)
        a = img(p['C'], (12, 10, 14)); b_ = img((loc * .5 + .5) * 255, (128, 128, 255)); c_ = img(np.stack([p['R'] * 0 + 255, p['R'] * 255, p['R'] * 0], 1), (255, 200, 0)); tx_ = [e.addpic(a[..., ::-1], 93), e.addpic(b_[..., ::-1], 88), e.addpic(c_[..., ::-1], 80)]
        cv2.imwrite('/tmp/tex_%s.jpg' % p['nm'], cv2.resize(a[..., ::-1], (1000, 1000)))
        g_['materials'].append(dict(name='CW_Teng_' + p['nm'], doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tx_[0]), metallicRoughnessTexture=dict(index=tx_[2]), metallicFactor=0), normalTexture=dict(index=tx_[1])))
        jt = np.argsort(-p['W'], 1)[:, :4]; w = np.take_along_axis(p['W'], jt, 1); w /= w.sum(1, keepdims=True); o = dict(q); o.update(P=p['P'] @ B + H, N=p['N'] @ B, U=p['U'], T=p['T'], J=jt, W=w, K=[], mat=len(g_['materials']) - 1, G=None, C=None); e.parts.append(o)
    e.save(dst)
VI = np.array([134, 74, 214.])   # the art's edge light
def repaint(nm, p, n, hn, col, hidden):
    x, y, z = p.T; lum = col @ [.3, .59, .11]; R = np.full(len(p), .62)
    if nm == 'body':
        skin = (y < -.50) & (np.abs(x) > .40); shoe = y < -1.455
        k = np.clip(lum, 0, 70) / 26.; base = np.array([25, 21, 27.]); C = base * (.45 + .55 * k)[:, None]; C[skin] = np.array([15, 12, 17.]) * (.4 + .6 * k[skin])[:, None]
        C[shoe] = np.array([14, 12, 16.]) * (.5 + .5 * np.clip(k[shoe], 0, 1.6))[:, None]; R[shoe] = .3; sw = (np.abs(x) < .125) & (z > .02) & (y > -.52) & (lum < 19); C[sw] *= .75
        C[hidden] = np.array([20, 17, 22.])
        e = np.clip(np.abs(n[:, 0]), 0, 1); u = np.clip(n[:, 1], 0, 1); g = .30 * st(.55, 1, e) + .22 * st(.45, .95, u) * (y > -.25); C += VI * (g * .55)[:, None]   # sides and shoulder tops carry the violet
        return C, R
    k = np.clip(lum, 0, 60) / 22.; C = np.array([22, 18, 26.]) * (.4 + .6 * k)[:, None]; R[:] = .5; tip = st(.12, .25, np.abs(x)) * .5 + .25 * st(-.1, -.4, y) + .22 * st(.5, 1, np.abs(n[:, 0])) + .18 * st(.5, 1, n[:, 1]); C += VI * (tip * .30 * np.clip(k, .3, 1.6))[:, None]
    return paint_face(p, n, C, R)
EY = [[(232, 226), (275, 243), (330, 256), (375, 276), (387, 300), (345, 304), (290, 301), (260, 280)], [(672, 222), (630, 238), (575, 256), (535, 283), (524, 300), (570, 304), (620, 299), (652, 270)]]
MO = [(330, 503), (370, 520), (430, 529), (500, 526), (585, 501), (548, 535), (500, 553), (455, 557), (405, 549), (365, 531)]
def paint_face(p, n, C, R):   # eyes, grin, nose and jaw light, traced from Amber's art (crop coordinates, five times enlarged)
    x, y, z = p.T; u = 454 + x * 3860; v = 262 + (.156 - y) * 3860; f = (z > .035) & (y > -.03) & (y < .185) & (np.abs(x) < .088) & (z > .125 - 9 * x * x)
    A = np.zeros((900, 950, 3), np.float32); A[:] = (15, 12, 16); K = np.zeros((900, 950), np.float32); q = lambda P: np.array(P, np.int32) * 16
    cv2.fillPoly(A, [q([(446, 330), (404, 440), (452, 487)])], (46, 31, 66), 16, 4); cv2.fillPoly(A, [q([(456, 330), (502, 440), (458, 490)])], (27, 20, 38), 16, 4)
    for E, c in zip(EY, ((317, 263), (592, 263))):
        cv2.polylines(A, [q(E)], True, (4, 3, 5), 16, 16, 4); m = np.zeros((900, 950), np.uint8); cv2.fillPoly(m, [q(E)], 255, 16, 4); m = m[..., None] / 255.; g = np.clip((np.arange(900) - 225) / 75., 0, 1)[:, None, None]; A = A * (1 - m) + m * (np.array([222, 206, 196.]) * (1 - g) + np.array([252, 243, 232.]) * g); A = A.astype(np.float32)
        pu = A.copy(); cv2.circle(pu, c, 14, (14, 10, 14), -1, 16); cv2.circle(pu, (c[0], c[1]), 5, (120, 104, 100), -1, 16); A = np.where(m > .5, pu, A).astype(np.float32); K = np.maximum(K, m[..., 0])
    cv2.polylines(A, [q(MO)], True, (4, 3, 5), 10, 16, 4); m = np.zeros((900, 950), np.uint8); cv2.fillPoly(m, [q(MO)], 255, 16, 4); m = m[..., None] / 255.; A = (A * (1 - m) + m * np.array([246, 234, 220.])).astype(np.float32); K = np.maximum(K, m[..., 0])
    A = cv2.GaussianBlur(A, (0, 0), 1.6); uv = np.stack([np.clip(u, 0, 949), np.clip(v, 0, 899)], 1).astype(int); a = A[uv[:, 1], uv[:, 0]]; hot = K[uv[:, 1], uv[:, 0]]
    bang = (z > .158) & (y > .12) | (hot > .3) & (n[:, 2] < .05); f &= ~bang; C = C.copy(); C[f] = a[f]; R[f] = .7
    jaw = f & (hot < .1); C[jaw] += VI * (.62 * st(.035, .06, np.abs(x[jaw])) * st(.62, .97, np.abs(n[jaw, 0])) * st(.17, .10, y[jaw]))[:, None]
    return C, R
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
