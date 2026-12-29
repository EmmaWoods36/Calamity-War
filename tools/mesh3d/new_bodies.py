#!/usr/bin/env python3
"""New Shinichi and Normal Tenganisha (Amber's models and art, Dec 29 2026): a million triangles, no skeleton. Hair is cut free, the hidden back is closed, both are thinned for phones,
joints are fitted to their own arms, legs and fingers, hair and coat get chains of their own, and the faces are drawn from her art.   new_bodies.py shinichi|tenganisha split|build"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import teng_overflow as TO; from teng_overflow import *
W_ = '/home/claude/bk/new/'; os.makedirs(W_, exist_ok=True)
CF = {'shinichi': dict(src='/home/claude/in/new_1eac09ee-2ebc-44ac-9fcf-8a0967a79006/base_basic_pbr.glb', Hy=1.571, low=.62, ya=[1.62, 1.57, 1.55, 1.5, 1.45, 1.38, 1.3, 1.2, 1.05, .9], c=[.03, .055, .06, .055, .05, .042, .034, .04, .062, .07], w=[.2, .23, .235, .24, .19, .155, .135, .16, .2, .2]),
      'tenganisha': dict(src='/home/claude/in/new_a64a3811-944c-4342-b6e0-00b202319e39/base_basic_pbr.glb', Hy=1.56, low=.43, ya=[1.62, 1.55, 1.5, 1.45, 1.38, 1.3, 1.2, 1.05, .9], c=[.05, .055, .052, .06, .068, .056, .056, .078, .16], w=[.2, .225, .25, .2, .185, .17, .17, .21, .26])}
def raw(p):
    r = open(p, 'rb').read(); L = struct.unpack('<I', r[12:16])[0]; j = json.loads(r[20:20 + L]); b = r[28 + L:]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(b, t, a['count'] * n, o).reshape(-1, n)
    q = j['meshes'][0]['primitives'][0]; A = q['attributes']; P = acc(A['POSITION']).astype(float); return P, (acc(A['NORMAL']).astype(float) if 'NORMAL' in A else None), acc(A['TEXCOORD_0']).astype(float), acc(q['indices']).reshape(-1, 3).astype(int), pics(p)
def back(C, x, y): yy = -(np.array(C['ya']) - C['Hy']); c = np.interp(-y, yy, C['c']); w = np.interp(-y, yy, C['w']); u = np.clip(np.abs(x) / w, 0, 1); return -c * (1 - .42 * u ** 2.6)
ARM = np.array([[.20, -.06, -.02], [.36, -.30, -.02], [.47, -.50, .0], [.56, -.68, .02]])
def segd(p, a, b): t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(p - a - t[:, None] * (b - a), axis=1)
def segment(V, T, C, col, who):   # col: colour of each triangle
    from scipy.sparse.csgraph import dijkstra
    Ce = V[T].mean(1); N = nrm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])); x, y, z = Ce.T; b = back(C, x, y); ax = np.abs(x); m = Ce * [1, 1, 1]; m[:, 0] = ax; arm = np.min([segd(m, ARM[i], ARM[i + 1]) for i in range(3)], 0)
    lum = col @ [.3, .59, .11]; skin = (lum > 105) & (col[:, 0] > col[:, 2] * 1.12); white = (lum > 120) & (col[:, 0] <= col[:, 2] * 1.1); w_ = np.interp(-y, -(np.array(C['ya']) - C['Hy']), C['w'])
    sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(T.astype(np.uint32))); th = sc.cast_rays(o3d.core.Tensor(np.concatenate([Ce - N * .0015, -N], 1).astype(np.float32)))['t_hit'].numpy() + .0015; fine = (th < .02)
    strand = fine & (arm > .07) & (y < .06) & (y > -C['low'] + .08) & (z < .03) & ((ax > w_ + .012) | (z < b - .05))
    hair = (y > .10) | skin & (y > .0) & (ax < .12) | (y > .05) & (ax > .20) | (y > .0) & (z < -.10) | (z < b - .035) & (y > -C['low'] + .1) & (ax < .34) & (y < .02) & (arm > .085) | (z < b - .07) & (y > -C['low']) & (y < -.2) & (ax < .3) & (arm > .085) | strand
    body = (y < -C['low'] - .02) | (arm < .055) & (y < -.03) & ~fine | (z > .06) & (y < -.10) & (ax < .16) | (y < -.2) & (z > b + .02) & (ax < w_ - .02) | (ax > .15) & (z > -.02) & (y < -.05) & (arm < .06) & ~fine | (ax < .05) & (z > .03) & (y < .045) & ~skin | (ax < .13) & (z > .0) & (y < -.045)
    body |= white & (y < .10) & (ax < .13) & (z > -.02) if who == 'shinichi' else (ax < .165) & (ax > .1) & (z > .0) & (y < .055) & (z > .135 - ax)
    body &= ~hair; print('seeds', hair.sum(), body.sum()); nT = len(T); e = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); f = np.tile(np.arange(nT), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, f = e[o], f[o]; s = (e[1:] == e[:-1]).all(1); a, c = f[:-1][s], f[1:][s]
    d = Ce[c] - Ce[a]; L = np.linalg.norm(d, axis=1) + 1e-9; cv = np.maximum(0, (N[a] * d).sum(1) / L); w = L * (1 + 60 * cv); wall = (np.sign(z[a] - b[a] + .006) != np.sign(z[c] - b[c] + .006)) & (y[a] < 0) & (z[a] < 0); w = w * (1 + 6 * wall); S = nT
    G = sp.coo_matrix((np.r_[w, w, np.full(hair.sum(), 1e-9)], (np.r_[a, c, np.full(hair.sum(), S)], np.r_[c, a, np.where(hair)[0]])), (nT + 1, nT + 1)).tocsr(); dh = dijkstra(G, indices=S)[:nT]
    G = sp.coo_matrix((np.r_[w, w, np.full(body.sum(), 1e-9)], (np.r_[a, c, np.full(body.sum(), S)], np.r_[c, a, np.where(body)[0]])), (nT + 1, nT + 1)).tocsr(); db = dijkstra(G, indices=S)[:nT]; hs = dh < db; none = ~np.isfinite(dh) & ~np.isfinite(db); hs[none] = (z < b - .01)[none] | (y[none] > -.05)
    A = sp.coo_matrix((np.ones(len(a)), (a, c)), (nT, nT)).tocsr()
    for want in (True, False):
        fi = np.where(hs == want)[0]; n, l = sp.csgraph.connected_components(A[fi][:, fi], directed=False); cn = np.bincount(l); big = cn.argmax(); mi = np.where((cn < 6000) & (np.arange(n) != big))[0]; loose = np.isin(l, mi); nb = np.zeros(nT, bool); other = np.zeros(nT, bool); other[hs != want] = True; t_ = (A[fi] + A.T.tocsr()[fi]) @ other.astype(float); touch = np.zeros(n); np.add.at(touch, l, t_); flip = loose & (touch[l] > 0); print('stray', want, flip.sum()); hs[fi[flip]] = not want
    return hs
def split(who):
    C = CF[who]; P, N0, U, T0, im = raw(C['src']); V0 = P - [0, C['Hy'], 0]; r, inv = np.unique(np.round(V0, 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[T0]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, T0 = T[ok], T0[ok]; V = r; px = np.clip((U[T0].mean(1) % 1 * 2048).astype(int), 0, 2047); hs = segment(V, T, C, im[1][px[:, 1], px[:, 0]], who); print('hair', hs.sum(), 'body', (~hs).sum()); N0 = vnorm(V, T)[inv] if N0 is None else N0
    Cx = V[T].mean(1); mx = Cx * [1, 1, 1]; mx[:, 0] = np.abs(mx[:, 0]); arm = np.min([segd(mx, ARM[i], ARM[i + 1]) for i in range(3)], 0); sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(T.astype(np.uint32))); Nt = nrm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])); th = sc.cast_rays(o3d.core.Tensor(np.concatenate([Cx - Nt * .0015, -Nt], 1).astype(np.float32)))['t_hit'].numpy()
    drop = ~hs & (th < .02) & (arm > .05) & (mx[:, 0] > .2) & (Cx[:, 1] > -.27) & (who == 'shinichi'); print('loose threads on the sleeves', drop.sum()); keep_ = ~drop
    if who == 'shinichi':   # the front locks lie on his collar: they go back to the hair in one piece, what is too small to be a lock goes, and the suit is closed under them
        c_ = im[1][px[:, 1], px[:, 0]].mean(1); L_ = ~hs & (c_ < 75) & (th < .024) & (Cx[:, 1] > -.06) & (Cx[:, 1] < .09) & (mx[:, 0] > .043) & (mx[:, 0] < .2) & (Cx[:, 2] > -.06)
        e = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); fa = np.tile(np.arange(len(T)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, fa = e[o], fa[o]; q_ = (e[1:] == e[:-1]).all(1); a_, b_ = fa[:-1][q_], fa[1:][q_]; g_ = L_[a_] & L_[b_]; n_, l_ = sp.csgraph.connected_components(sp.coo_matrix((np.ones(g_.sum()), (a_[g_], b_[g_])), (len(T),) * 2), directed=False); cn = np.bincount(l_, minlength=n_); t_ = np.zeros(n_, bool); t_[l_[a_[L_[a_] & hs[b_]]]] = True; t_[l_[b_[L_[b_] & hs[a_]]]] = True
        good = L_ & t_[l_] & (cn[l_] > 500); print('locks', good.sum(), 'scraps', (L_ & ~good).sum()); hs = hs | good; keep_ &= ~(L_ & ~good)
    np.savez(W_ + who + '_src.npz', V=V, T=T, T0=T0, V0=V0, N0=N0, U0=U, hs=hs)
    def sub(t): u, i = np.unique(t, return_inverse=True); return V[u], i.reshape(-1, 3)
    bv, bt = sub(T[~hs & keep_]); hv, ht = sub(T[hs]); pv, pt = close(bv, bt, lambda v: (v[:, 1] > -.62) & (v[:, 1] < .13) & (np.abs(v[:, 0]) < .33)); d = cKDTree(bv).query(pv)[0]; far = d > np.where((who == 'shinichi') & (np.abs(pv[:, 0]) > .04) & (np.abs(pv[:, 0]) < .2) & (pv[:, 1] > -.075) & (pv[:, 2] > -.05), .0016, .007); q = pv[pt]; f = far[pt].any(1) & (q[:, :, 1].min(1) > -.36) & (q[:, :, 1].max(1) < .09) & (np.abs(q[:, :, 0]).max(1) < .30) & ((q[:, :, 2].mean(1) < .03) | (who == 'shinichi') & (np.abs(q[:, :, 0]).mean(1) > .04) & (q[:, :, 1].mean(1) > -.07)) ; fv, fi = np.unique(pt[f], return_inverse=True); ft = fi.reshape(-1, 3); fv = pv[fv]; fv = fv - vnorm(fv, ft) * np.where((who == 'shinichi') & (fv[:, 2] > .0), .0012, .0025)[:, None]; lim = np.interp(-fv[:, 1], [-.1, -.03, .03, .1, .4], [.025, .045, .06, .07, .07]) * (1 - .3 * np.clip(np.abs(fv[:, 0]) / .25, 0, 1) ** 2); fv[:, 2] = np.maximum(fv[:, 2], -lim); print('hidden back', len(ft))
    c0 = np.array([0, .10, .12]); k = lambda v: 1 + 2.5 * np.exp(-((v - c0) ** 2).sum(1) / .012)
    def thin(v, t, n): a, b = fs.simplify(v.astype(np.float32), t.astype(np.int32), target_count=n, agg=3); return a.astype(float), b.astype(int)
    r0 = lambda v: np.linalg.norm(v - c0, axis=1); g = lambda x: x * (1 + 1.6 * np.exp(-(x / .11) ** 2)); xs = np.linspace(0, 1.2, 4000); gs = np.maximum.accumulate(g(xs)) + xs * 1e-4; rr = r0(hv)[:, None]; hb = c0 + (hv - c0) * np.interp(rr, xs, gs) / np.maximum(rr, 1e-9)
    a, hT = thin(hb, ht, 38000); rr = r0(a)[:, None]; hV = c0 + (a - c0) * np.interp(rr, gs, xs) / np.maximum(rr, 1e-9); bV, bT = thin(bv, bt, 30000); fv, ft = thin(fv, ft, min(len(ft), 3600 if who == 'shinichi' else 2500)); print('thin', len(hT), len(bT), len(ft))
    np.savez(W_ + who + '_thin.npz', hV=hV, hT=hT, bV=bV, bT=bT, fV=fv, fT=ft)
    # look: hair red, body grey, hidden back blue
    O = []
    for sets in ([(hV, hT, (60, 60, 220)), (bV, bT, (170, 170, 170)), (fv, ft, (230, 120, 40))], [(bV, bT, (170, 170, 170)), (fv, ft, (230, 120, 40))]):
        VV, TT, CC, n = [], [], [], 0
        for v, t, c in sets: VV.append(v); TT.append(t + n); n += len(v); CC += [c] * len(t)
        VV, TT, CC = np.vstack(VV), np.vstack(TT), np.array(CC); s = o3d.t.geometry.RaycastingScene(); s.add_triangles(o3d.core.Tensor(VV.astype(np.float32)), o3d.core.Tensor(TT.astype(np.uint32)))
        for a in (0, .9, 1.57, 2.4, 3.14):
            d = -np.array([np.sin(a), 0, np.cos(a)]); R = np.array([np.cos(a), 0, -np.sin(a)]); yy, xx = np.mgrid[0:640, 0:420]; h = 1.05 / 640; o = -d * 3 + R * ((xx - 210) * h)[..., None] + np.array([0, 1, 0]) * (-.14 + (320 - yy) * h)[..., None]; hit = s.cast_rays(o3d.core.Tensor(np.concatenate([o, np.broadcast_to(d, o.shape)], -1).astype(np.float32))); pi = hit['primitive_ids'].numpy().astype(np.int64); H = np.isfinite(hit['t_hit'].numpy()); n_ = hit['primitive_normals'].numpy(); im_ = CC[np.where(H, pi, 0)] * (.35 + .65 * np.abs(n_ @ -d))[..., None]; im_[~H] = 255; O.append(im_.astype(np.uint8))
    cv2.imwrite('/tmp/sp_%s.jpg' % who, np.vstack([np.hstack(O[:5]), np.hstack(O[5:])]), [1, 85])

from scipy.sparse.csgraph import dijkstra
def rotm(a, b):   # smallest turn from a to b
    a, b = nrm(a), nrm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / max(1 + c, 1e-6)
def about(ax, th): K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K
def fingers(d, col, sd, axis):   # tips of the five fingers, and which points belong to which
    V, T, hs = d['V'], d['T'], d['hs']; Ce = V[T].mean(1); lum = col @ [.3, .59, .11]; m = ~hs & (Ce[:, 0] * sd > .4) & (Ce[:, 1] < -.4) & (lum > 90) & (col[:, 0] > col[:, 2] * 1.08); u, i = np.unique(T[m], return_inverse=True); t = i.reshape(-1, 3); v = V[u]; E = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); G = sp.coo_matrix((np.linalg.norm(v[E[:, 0]] - v[E[:, 1]], axis=1), (E[:, 0], E[:, 1])), (len(v),) * 2).tocsr(); n, l = sp.csgraph.connected_components(G, directed=False); k = np.where(l == np.bincount(l).argmax())[0]; G = G[k][:, k]; v = v[k]
    al = v @ axis; a0 = np.percentile(al, .5); src = np.where(al < a0 + .012)[0]; D = dijkstra(G, directed=False, indices=src, min_only=True); cand = np.where(D > .07)[0]; cand = cand[np.argsort(-D[cand])]; tips = []; gone = np.zeros(len(v), bool)
    for q in cand:
        if gone[q]: continue
        dq = dijkstra(G, directed=False, indices=q, limit=.028); near = dq < .028; gone |= dq < .012
        if D[near].max() <= D[q] + 1e-9: tips.append(q); gone |= near
        if len(tips) == 5: break
    DT = dijkstra(G, directed=False, indices=tips); wrist = (np.percentile(v[src], 2, 0) + np.percentile(v[src], 98, 0)) / 2; th = int(np.argmax(v[tips][:, 2])); o = [th] + sorted([a for a in range(5) if a != th], key=lambda a: np.linalg.norm(v[tips[a]] - v[tips[th]])); return v, DT[o], v[np.array(tips)[o]], wrist, a0
def art(who):   # her drawing, laid on the front of the face: skin cleaned of the fringe, features kept
    f, x0, s = dict(shinichi=('d2ebe939', 512, 773.7), tenganisha=('7f2e189a', 511, 790.))[who]; A = cv2.imread('/mnt/user-data/uploads/%s-image.png' % f)[..., ::-1].astype(np.float32); K = 7; bx, by = 437, 70; a = cv2.resize(A[by:by + 170, bx:bx + 150], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC); a = np.clip(a, 0, 255); q = K / 6 * 1.2207; return a, q
def main(who):
    C = CF[who]; d0 = np.load(W_ + who + '_src.npz'); d = {k: d0[k] for k in d0.files}; th = np.load(W_ + who + '_thin.npz'); hV, hT, bV, bT, fV, fT = (th[k] for k in ('hV', 'hT', 'bV', 'bT', 'fV', 'fT')); im = raw(C['src'])[4]; nor, dif, mr = im; px = np.clip((d['U0'][d['T0']].mean(1) % 1 * 2048).astype(int), 0, 2047); col = dif[px[:, 1], px[:, 0]]
    e = Ed('/home/claude/calamity-war/.devtest/m/teng_in.glb'); B = np.stack([e.rt, e.up, e.fwd]); H = e.pos('Head'); J = {n: B @ (e.pos(n) - H) for n in e.jn if 'Hair' not in n}; old = {n: v.copy() for n, v in J.items()}; turn = {}
    allV = np.vstack([bV]); mid = lambda P: (np.percentile(P, 3, 0) + np.percentile(P, 97, 0)) / 2
    un = []   # turns applied to the mesh
    for s, sd in (('Left', 1), ('Right', -1)):
        ax0 = nrm(J[s + 'Hand'] - J[s + 'ForeArm']); v, DT, tips, wr, a0 = fingers(d, col, sd, ax0)
        for it in range(3):   # elbow in the middle of the sleeve
            dr = nrm(wr - J[s + 'Arm']); P = bV[(np.abs((bV - J[s + 'ForeArm']) @ dr) < .015) & (np.linalg.norm(bV - J[s + 'ForeArm'], axis=1) < .11)]; c = mid(P); J[s + 'ForeArm'] = J[s + 'ForeArm'] + (c - J[s + 'ForeArm']) - dr * ((c - J[s + 'ForeArm']) @ dr)
        J[s + 'Hand'] = wr + ax0 * .008; axis = nrm(J[s + 'Hand'] - J[s + 'ForeArm']); F = {}
        for i, nm in enumerate(('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
            own = DT.argmin(0) == i; q = DT[i]; at = lambda x: mid(v[own & (np.abs(q - x) < .005)]); k = dict(Thumb=(.004, .026, .052, .036), Index=(.004, .024, .048, .034), Middle=(.004, .026, .052, .036), Ring=(.004, .024, .048, .034), Pinky=(.004, .02, .04, .03))[nm]; p4, p3, p2 = at(k[0]), at(k[1]), at(k[2]); F[nm] = [p2 + nrm(p2 - p3) * k[3], p2, p3, p4]
        sp0 = old[s + 'HandPinky1'] - old[s + 'HandIndex1']; sp1 = F['Pinky'][0] - F['Index'][0]; pr = lambda a: nrm(a - axis * (a @ axis)); a, b = pr(sp1), pr(sp0); ang = np.arctan2(np.cross(a, b) @ axis, a @ b); print(who, s, 'palm turned', round(np.degrees(ang)), 'elbow', J[s + 'ForeArm'].round(3), 'wrist', J[s + 'Hand'].round(3)); L = np.linalg.norm(J[s + 'Hand'] - J[s + 'ForeArm']); un.append((s, sd, J[s + 'ForeArm'].copy(), axis, ang, L)); R = about(axis, ang)
        for nm, ps in F.items():
            for k, p in enumerate(ps): J[f'{s}Hand{nm}{k + 1}'] = J[s + 'Hand'] + R @ (p - J[s + 'Hand'])
        for a, r in (('Leg', .1), ('Foot', .09)):
            P = bV[(np.abs(bV[:, 1] - J[s + a][1]) < .012) & (np.hypot(bV[:, 0] - J[s + a][0], bV[:, 2] - J[s + a][2]) < (.085 if a == 'Leg' else .075))]; c = mid(P); J[s + a][[0, 2]] = c[[0, 2]]
        print('  knee', J[s + 'Leg'].round(3), old[s + 'Leg'].round(3), 'ankle', J[s + 'Foot'].round(3), old[s + 'Foot'].round(3)); sh = J[s + 'Foot'] - old[s + 'Foot']; [J.__setitem__(n, J[n] + sh) for n in J if n.startswith(s + 'Toe')]
    def twist(P, N=None):
        P = P.copy(); N = None if N is None else N.copy()
        for s, sd, o, axis, ang, L in un:
            r = P - o; al = r @ axis; m = (P[:, 0] * sd > .28) & (al > 0) & (np.linalg.norm(r - al[:, None] * axis, axis=1) < .16) & (P[:, 1] < -.2); t = ang * st(.12 * L, .98 * L, al[m]); r = r[m]; c, s_ = np.cos(t)[:, None], np.sin(t)[:, None]; P[m] = o + r * c + np.cross(axis, r) * s_ + (r @ axis)[:, None] * axis * (1 - c)
            if N is not None: q = N[m]; N[m] = q * c + np.cross(axis, q) * s_ + (q @ axis)[:, None] * axis * (1 - c)
        return P if N is None else (P, N)
    # ---- joints: the donor's frames, turned along the new bones
    par = {e.jn[k]: (e.jn[e.pj(k)] if e.pj(k) is not None else None) for k in range(len(e.jn))}; kid = {}; [kid.setdefault(p, []).append(n) for n, p in par.items() if p in J and n in J]
    for n in J:
        k = e.k(n); ch = [c for c in kid.get(n, []) if not re.search('Thumb|Index|Ring|Pinky', c)] or kid.get(n, []); R = np.eye(3)
        if len(ch) and re.search('Arm|Hand|Leg|Foot', n): R = rotm(old[ch[0]] - old[n], J[ch[0]] - J[n]); turn[n] = R
        elif par[n] in turn: R = turn[par[n]]
        e.W[k][:3, :3] = B.T @ R @ B @ e.W[k][:3, :3]; e.W[k][:3, 3] = J[n] @ B + H
    keep = [k for k, n in enumerate(e.jn) if 'Hair' not in n]; drop = {e.joints[k] for k in range(len(e.jn)) if k not in keep}
    for nd in e.nodes:
        if 'children' in nd: nd['children'] = [c for c in nd['children'] if c not in drop]
    e.joints = [e.joints[k] for k in keep]; e.jn = [e.jn[k] for k in keep]; e.W = e.W[keep]; [e.setlocal(k) for k in range(len(e.jn))]
    k = {n: i for i, n in enumerate(e.jn)}
    # ---- chains: hair down the back, coat round the legs
    def chain(names, pts, parent):
        ids = []; pk = k[parent] if isinstance(parent, str) else parent
        for nm, p in zip(names, pts): M = np.eye(4); M[:3, :3] = B.T; M[:3, 3] = H + p @ B; e.addjoint(nm, M, pk); pk = len(e.jn) - 1; ids.append(pk)
        return ids
    ch = [-.175, -.125, -.075, -.025, .025, .075, .125, .175]; lv = dict(shinichi=[.05, -.07, -.18, -.29, -.40], tenganisha=[.06, -.05, -.15, -.25])[who]; hx, hy, hz = hV.T; HC = []
    for i, cx in enumerate(ch):
        P = []
        for n, yy in enumerate(lv): m = (np.abs(hx - cx) < .03) & (np.abs(hy - yy) < .03) & (hz < -.045); z = np.median(hz[m]) if m.sum() > 12 else (P[-1][2] - .01 if n else -.10); P.append(np.array([cx * (.72 if n == 0 else 1), yy, min(z, -.085)]))
        HC.append(chain(['SM_Hair_R%d_%02d' % (i + 1, n + 1) for n in range(len(lv))], P, 'Head'))
    # ---- body weights
    bv = np.vstack([bV, fV]); bt = np.vstack([bT, fT + len(bV)]); x, y, z = bv.T; axx = np.abs(x); W = np.zeros((len(bv), len(e.jn))); seed = np.zeros(len(bv), bool); arm = np.min([segd(np.c_[axx, y, z], *(np.r_[abs(J[a][0]), J[a][1:]] for a in ab)) for ab in (('LeftArm', 'LeftForeArm'), ('LeftForeArm', 'LeftHand'), ('LeftHand', 'LeftHandMiddle1'), ('LeftHandMiddle1', 'LeftHandMiddle4'))], 0)
    legx = np.interp(-y, [-J['LeftUpLeg'][1], -J['LeftLeg'][1], -J['LeftFoot'][1]], [J['LeftUpLeg'][0], J['LeftLeg'][0], J['LeftFoot'][0]]); legz = np.interp(-y, [-J['LeftUpLeg'][1], -J['LeftLeg'][1], -J['LeftFoot'][1]], [J['LeftUpLeg'][2], J['LeftLeg'][2], J['LeftFoot'][2]]); rl = np.hypot(axx - legx, z - legz)
    ys = [-J[n][1] for n in ('Spine2', 'Spine1', 'Spine', 'Hips')]; SP = np.stack([np.interp(-y, ys, np.eye(4)[i]) for i in range(4)], 1); w_ = np.interp(-y, -(np.array(C['ya']) - C['Hy']), C['w']); isarm = (arm < .10) & ((axx > .285) | (y < -.2) & (arm < .075)) & (axx > w_ + .005) | (axx > .40) & (y < -.38) & (y > -.8)
    def put(m, D): W[m] = 0; [W.__setitem__((m, k[n]), v[m] if np.ndim(v) else v) for n, v in D.items()]; seed[m] = True
    tor = (~isarm) & (y > -.62) & ((axx < .135) & (y < -.11) | (y < -.22) & (axx < w_ + .03) & (arm > .08)); put(tor, dict(zip(('Spine2', 'Spine1', 'Spine', 'Hips'), SP.T)))
    put((~isarm) & (y > -.10) & (axx < .12) & (z > .03), dict(Spine2=1.)); hyp = np.hypot(x, z - .0)
    neck = (hyp < .10) & (y > -.03); nk_ = st(-.03, .05, y) * (.55 if who == 'shinichi' else .7); put(neck, dict(Neck=nk_, Spine2=1 - nk_))
    if who == 'tenganisha': put((y > .0) & (hyp >= .085), dict(Spine2=.85, Neck=.15))
    for s, sd in (('Left', 1), ('Right', -1)):
        S = x * sd > 0; put(S & (~isarm) & (axx > .13) & (axx < .165) & (y > -.09), {s + 'Shoulder': .6, 'Spine2': .4}); m = isarm & S; A, E_, Wr = J[s + 'Arm'], J[s + 'ForeArm'], J[s + 'Hand']; a1 = nrm(nrm(E_ - A) + nrm(Wr - E_)); fo = st(-.055, .055, (bv - E_) @ a1); hn = st(-.04, .012, (bv - Wr) @ nrm(Wr - E_)); put(m, {s + 'Arm': 1 - fo, s + 'ForeArm': fo * (1 - hn), s + 'Hand': fo * hn})
        # fingers
        hm = m & ((twist(bv) - Wr) @ nrm(Wr - E_) > .03); idx = np.where(hm)[0]; tv = twist(bv)[idx]; Dn = np.full((len(idx), 5), 9.); Pt = np.zeros((len(idx), 5))
        for i, nm in enumerate(('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
            q = [J[f'{s}Hand{nm}{a}'] for a in (1, 2, 3, 4)]; ln = np.cumsum([0] + [np.linalg.norm(q[a + 1] - q[a]) for a in range(3)])
            for a in range(3): dv = q[a + 1] - q[a]; t = np.clip(((tv - q[a]) @ dv) / (dv @ dv), -.6 if a == 0 else 0, 1); dd = np.linalg.norm(tv - q[a] - np.clip(t, 0, 1)[:, None] * dv, axis=1); b_ = dd < Dn[:, i]; Dn[b_, i] = dd[b_]; Pt[b_, i] = (ln[a] + t[b_] * np.linalg.norm(dv))
        f = Dn.argmin(1); 
        for i, nm in enumerate(('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
            q = [J[f'{s}Hand{nm}{a}'] for a in (1, 2, 3, 4)]; ln = np.cumsum([0] + [np.linalg.norm(q[a + 1] - q[a]) for a in range(3)]); u = f == i; p = Pt[u, i]; a_ = st(-.014, .010, p); b_ = st(ln[1] - .008, ln[1] + .008, p); c_ = st(ln[2] - .007, ln[2] + .007, p); ii = idx[u]; W[ii] = 0; W[ii, k[s + 'Hand']] = 1 - a_; W[ii, k[f'{s}Hand{nm}1']] = a_ * (1 - b_); W[ii, k[f'{s}Hand{nm}2']] = a_ * b_ * (1 - c_); W[ii, k[f'{s}Hand{nm}3']] = a_ * b_ * c_
    # legs and coat
    isleg = (y < -.60) & (rl < np.interp(-y, [.6, .8, 1.0, 1.18, 1.26, 1.5], [.105, .092, .09, .11, .3, .3])) & ~isarm & (arm > .075); hipm = st(-.60, -.76, y); lo = y < -.60
    for s, sd in (('Left', 1), ('Right', -1)):
        S = x * sd > 0; kn = st(J[s + 'Leg'][1] + .06, J[s + 'Leg'][1] - .06, y); an = st(J[s + 'Foot'][1] + .05, J[s + 'Foot'][1] - .035, y); to = st(J[s + 'ToeBase'][2] - .02, J[s + 'ToeBase'][2] + .025, z) * (y < J[s + 'Foot'][1]); side = st(-.03, .03, x * sd); other = 'Right' if s == 'Left' else 'Left'; m = isleg & S; put(m, {'Hips': 1 - hipm, s + 'UpLeg': hipm * (1 - kn) * side, other + 'UpLeg': hipm * (1 - kn) * (1 - side), s + 'Leg': hipm * kn * (1 - an), s + 'Foot': hipm * kn * an * (1 - to), s + 'ToeBase': hipm * kn * an * to})
    coat = lo & ~isleg & ~isarm & (arm > .075); cy = dict(shinichi=[-.66, -.80, -.95], tenganisha=[-.64, -.80, -.96])[who]; CH = []
    CA = dict(tenganisha=[('BackL', .07, -1), ('BackR', -.07, -1), ('SideL', .23, -.6), ('SideR', -.23, -.6), ('FrontL', .19, .6), ('FrontR', -.19, .6)], shinichi=[('BackL', .20, -.5), ('BackR', -.20, -.5)])[who]; cw = np.where(coat)[0]; print('coat points', len(cw))
    ct = np.c_[bv[cw, 0], bv[cw, 2]]; ths = np.arctan2(ct[:, 0], ct[:, 1])
    for nm, cx, cz in CA:
        t0 = np.arctan2(cx, cz * .2); P = []
        for yy in cy:
            m = (np.abs((ths - t0 + np.pi) % (2 * np.pi) - np.pi) < .45) & (np.abs(bv[cw, 1] - yy) < .05); c = np.median(ct[m], 0) if m.sum() > 6 else (np.array([P[-1][0], P[-1][2]]) if P else np.array([cx, cz * .12])); P.append(np.array([c[0], yy, c[1]]))
        CH.append((t0, chain(['SM_Cloth_Coat%s_%02d' % (nm, n + 1) for n in range(3)], P, 'Hips')))
    W = np.hstack([W, np.zeros((len(W), len(e.jn) - W.shape[1]))]); g = np.stack([np.exp(-(((ths - t0 + np.pi) % (2 * np.pi) - np.pi) / .5) ** 2) for t0, _ in CH], 1) + 1e-9
    if who == 'shinichi': g[:, 0] = (ct[:, 0] > 0); g[:, 1] = ct[:, 0] <= 0
    g /= g.sum(1, keepdims=True); yy = bv[cw, 1]; top = st(-.58, cy[0] - .03, yy); LV = np.stack([np.interp(-yy, [-a for a in cy], np.eye(3)[n]) for n in range(3)], 1); W[cw] = 0; W[cw, k['Hips']] = 1 - top; fol = .30 * st(.0, .06, bv[cw, 2] + .02) * top * (who == 'tenganisha')
    for i, (_, ids) in enumerate(CH):
        for n in range(3): W[cw, ids[n]] = (top - fol) * g[:, i] * LV[:, n]
    W[cw, k['LeftUpLeg']] += fol * (bv[cw, 0] > 0); W[cw, k['RightUpLeg']] += fol * (bv[cw, 0] <= 0); seed[cw] = True
    # the rest: spread smoothly from what is sure
    n = len(bv); Lp = lap(n, bt); tr = cKDTree(bV); ii = np.arange(len(fV)) + len(bV); dd, nb = tr.query(fV, k=4); X = sp.coo_matrix(((np.exp(-(dd / .012) ** 2) * 2 + 1e-4).ravel(), (np.repeat(ii, 4), nb.ravel())), (n, n)).tocsr(); X = X + X.T; Lp = Lp + sp.diags(np.asarray(X.sum(1)).ravel()) - X + sp.eye(n) * 1e-7; Fr = np.where(~seed)[0]; K = np.where(seed)[0]; so = factorized(Lp[Fr][:, Fr].tocsc()); R_ = -Lp[Fr][:, K]
    for c in np.where(W[K].sum(0) > 0)[0]: W[Fr, c] = np.maximum(so(R_ @ W[K, c]), 0)
    no = W.sum(1) < 1e-6; W[no] = W[~no][cKDTree(bv[~no]).query(bv[no])[1]] if no.any() else 0; W /= W.sum(1, keepdims=True); print('spread', len(Fr))
    A_ = lap(n, bt); dg = sp.diags(1 / np.maximum(A_.diagonal(), 1)); M = sp.eye(n) - .5 * dg @ A_; soft = ~seed | (np.abs(y + .60) < .06); W2 = W.copy()
    for _ in range(4): W2 = M @ W2
    W[soft] = W2[soft]; W /= W.sum(1, keepdims=True)
    # ---- hair weights
    x, y, z = hV.T; Wh = np.zeros((len(hV), len(e.jn))); g = np.exp(-((x[:, None] - np.array(ch)) / .032) ** 2); g[:, 0] += x < ch[0]; g[:, -1] += x > ch[-1]; g /= g.sum(1, keepdims=True); ln = np.stack([np.interp(-y, [-a for a in lv], np.eye(len(lv))[n]) for n in range(len(lv))], 1); bk = st(.015, -.05, z) * st(.10, .0, y); side = st(.095, .15, np.abs(x)) * st(.09, .0, y) * .9; free = np.maximum(bk, side); throat = (hyp_ := np.hypot(x, z)) < .07; free[throat & (z > -.045)] = 0; low = st(.06, -.0, y) * (throat & (z > -.045))
    for i in range(8):
        for n_ in range(len(lv)): Wh[:, HC[i][n_]] = free * g[:, i] * ln[:, n_]
    Wh[:, k['Head']] = (1 - free) * (1 - low); Wh[:, k['Neck']] = (1 - free) * low
    np.savez(W_ + who + '_rig.npz', W=W, Wh=Wh, bv=bv, bt=bt, nb=len(bV)); bake(who, e, B, H, d, im, (hV, hT, Wh), (bv, bt, W, len(bV)), twist)
def tone(who): return .77 * dict(shinichi=np.array([222, 184, 154.]), tenganisha=np.array([216, 176, 138.]))[who]
def facepic(who, S=1400):   # planar picture of the face, x -.1...1, y .02...22 round the head joint
    a, q = art(who); hsv = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(int); sk = tone(who); P = lambda L: np.round(np.array(L, float) * q).astype(np.int32)
    keep = np.zeros(a.shape[:2], np.uint8)
    for L in KEEP[who]: cv2.fillPoly(keep, [P(L)], 255, 16)
    a = a * .80; lum = a @ [.3, .59, .11]; soft = cv2.GaussianBlur(keep, (0, 0), 5).astype(np.float32)[..., None] / 255; clean_ = np.zeros_like(a); clean_[:] = sk; out = clean_ * (1 - soft) + a * soft; return out
KEEP = {'shinichi': [[(158, 300), (250, 318), (300, 340), (308, 372), (296, 412), (240, 414), (180, 408), (158, 372)], [(398, 340), (450, 322), (545, 300), (560, 330), (566, 372), (545, 408), (470, 414), (432, 392), (418, 366)], [(338, 480), (366, 480), (372, 556), (340, 552)], [(306, 592), (432, 592), (432, 640), (306, 640)]],
        'tenganisha': [[(180, 1206 - 836), (250, 1222 - 836), (330, 1240 - 836), (330, 1290 - 836), (290, 1300 - 836), (195, 1290 - 836), (172, 1250 - 836)], [(418, 1236 - 836), (500, 1206 - 836), (590, 1186 - 836), (588, 1220 - 836), (575, 1290 - 836), (520, 1302 - 836), (444, 1290 - 836)], [(330, 1330 - 836), (382, 1320 - 836), (412, 1415 - 836), (412, 1450 - 836), (350, 1450 - 836)], [(300, 1470 - 836), (466, 1470 - 836), (466, 1500 - 836), (420, 1540 - 836), (344, 1540 - 836), (300, 1500 - 836)]]}

if __name__ == '__main__':
    from new_bake import bake
    (split if sys.argv[2] == 'split' else main)(sys.argv[1])
