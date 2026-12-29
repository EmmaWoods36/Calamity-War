#!/usr/bin/env python3
"""Last pass on new Shinichi and Tenganisha for the light and poses of a fight (Amber, Dec 29 2026: "look crazy"): cloth and hair matte black like the art, a whole turtleneck, a whole collar and lapel.
finish_new.py shinichi|tenganisha   (starts from /home/claude/bk/r4)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street_style import *
import scipy.sparse as sp
HEAD, NECK = (0, .110, .012), (0, .012, -.010)
def run(who):
    teng = who == 'tenganisha'; e = Ed(f'/home/claude/bk/new/{who}_keyed.glb'); H = e.pos('Head').copy(); B = np.stack([e.rt, e.up, e.fwd]); mats = e.j['materials']; name = lambda q: mats[q['mat']].get('name')
    for q in e.parts:
        nm = name(q); v = (q['P'] - H) @ B.T; x, y, z = v.T; r = np.hypot(x, z)
        if nm == 'CW_New_body':
            im = e.pic(q['mat']).astype(np.float32); S = im.shape[0]
            if not teng:   # scraps of his throat that stayed on the shirt: the new neck is there now
                pu = np.clip((q['U'] % 1 * S).astype(int), 0, S - 1); cb_ = cv2.medianBlur(im.astype(np.uint8), 3)[pu[:, 1], pu[:, 0]].astype(float); el = (x / .0545) ** 2 + ((z - .019) / .064) ** 2; sk_ = (cb_[:, 2] > cb_[:, 0] * 1.09) & (cb_.mean(1) > 75) & (y > .0) & (r < .11); inside = (y > .030) & (el < 1.12) & (z > -.03); bad = (sk_[q['T']].sum(1) >= 1) | inside[q['T']].all(1); q['T'] = q['T'][~bad]; print('scraps on the shirt', bad.sum(), sk_.sum())
            if not teng:
                # collar points lower, lapel under the old locks smooth
                an_ = np.abs(np.degrees(np.arctan2(x, z))); top_ = np.interp(an_, [0, 14, 30, 55, 180], [.036, .043, .058, .072, .074]); c = (r < .105) & (y > .02) & (z > -.02); v[c, 1] = np.minimum(y[c], top_[c]); key = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel(); n = key.max() + 1; vv = np.zeros((n, 3)); vv[key] = v; t = key[q['T']]; E = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); A = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
                a = np.abs(vv[:, 0]); m = st(.046, .054, a) * st(.150, .125, a) * st(-.052, -.040, vv[:, 1]) * (vv[:, 2] > -.05)
                for _ in range(28): vv += (A @ vv - vv) * (.0 * m)[:, None]
                v = vv[key]; fn = np.cross(v[q['T'][:, 1]] - v[q['T'][:, 0]], v[q['T'][:, 2]] - v[q['T'][:, 0]]); N = np.zeros((n, 3)); [np.add.at(N, key[q['T'][:, i]], fn) for i in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); ch = m[key] > 9; q['N'] = np.where(ch[:, None], N[key] @ B, q['N']); q['P'] = v @ B + H
            else:
                k = (y > .038) & (r < .078); bad = k[q['T']].any(1); q['T'] = q['T'][~bad]; print('torn top', bad.sum())
            M = texels(q, S, v.astype(np.float32)); ok = ~np.isnan(M[..., 0]); M = np.nan_to_num(M); X, Y, Z = np.moveaxis(M, -1, 0); mx, mn = im.max(2), im.min(2); l = im @ [.11, .59, .3]
            if not teng:   # flecks of skin and hair on the shoulders and lapel
                a = np.abs(X); rf = ok & (Y < -.10) & (Y > -.20) & (a > .08) & (a < .14) & (Z > .02) & (l < 60) & (l > 12); med = np.median(im[rf], 0); run.med = med; print('suit', med); far = st(-.085, -.055, Y) * st(.040, .054, a) * st(.215, .185, a) * st(-.13, -.09, Z) * ok; lm = float(med @ [.11, .59, .3]); tgt = med * np.clip(.7 + .3 * l / lm, .88, 1.10)[..., None]; im = im * (1 - far[..., None]) + tgt * far[..., None]
                bk_ = ok & (Y > -.05) & (Z < -.005) & (a < .12) & (mn > 60); im[bk_] = med if False else np.array([42, 39, 41.]); w = ok & (Y > -.02) & (a < .054) & (Z > .0) & (mn > 80); im[w] = np.array([232, 230, 232.]) * np.clip(l[w] / 215, .84, 1.03)[:, None]
            else: g = ok & (Y > .0) & (np.hypot(X, Z) < .085); im[g] = np.array([22, 20, 22.])
            if teng: ch = ok & (Y > -.30) & (Y < .0) & (Z > .03) & (l > 60); im[ch] = im[ch] @ np.full((3, 3), 1 / 3) * np.array([.62, .60, .60])
            l = im @ [.11, .59, .3]; sat = im.max(2) - im.min(2); dark = st(92, 62, l) * st(46, 30, sat); im *= (1 - .0 * dark)[..., None]; setpic(e, q['mat'], np.clip(im, 0, 255).astype(np.uint8)); mr(e, q['mat'], .93)
        elif nm == 'CW_New_hair':
            if not teng:
                ims = e.pic(q['mat']).astype(int); S_ = ims.shape[0]; pu = np.clip((q['U'] % 1 * S_).astype(int), 0, S_ - 1); cc = ims[pu[:, 1], pu[:, 0]]; sk_ = (cc.mean(1) > 42); k = (y < .084) & (np.hypot(x, z - .019) < .105) & (z > -.06) & sk_; el = (x / .0545) ** 2 + ((z - .019) / .064) ** 2; bad = (k[q['T']].sum(1) >= 2) | ((sk_ & (y < .094) & (el < 1.55) & (z < .070))[q['T']].sum(1) >= 2); q['T'] = q['T'][~bad]; print('old throat', bad.sum())
                import scipy.sparse as sp_; key_ = np.unique(np.round(np.c_[x, y, z], 5), axis=0, return_inverse=True)[1].ravel(); n2 = key_.max() + 1
                sm = np.zeros(len(q['T']), bool); tt = key_[q['T']]; near = ((y < .100) & (el < 2.4) & sk_)[q['T']].any(1); sub_ = np.where(near)[0]; g_ = sp_.coo_matrix((np.ones(len(sub_) * 2), (np.r_[tt[sub_, 0], tt[sub_, 1]], np.r_[tt[sub_, 1], tt[sub_, 2]])), (n2, n2)); l_ = sp_.csgraph.connected_components(g_, directed=False)[1]; cn_ = np.bincount(l_[tt[sub_, 0]], minlength=n2); sm[sub_] = cn_[l_[tt[sub_, 0]]] < 40; print('ticks', sm.sum()); q['T'] = q['T'][~sm]
            im = e.pic(q['mat']).astype(np.float32); M = texels(q, im.shape[0], v.astype(np.float32)); ok = ~np.isnan(M[..., 0]); M = np.nan_to_num(M); X, Y, Z = np.moveaxis(M, -1, 0); rr = np.hypot(X, Z); l = im @ [.11, .59, .3]; sk = np.array([154, 184, 222.]) * .97 if not teng else np.array([138, 176, 216.]) * .97; l0 = l.copy(); nk_ = (not teng) & ok & (Y < .085) & (rr < .092) & (Z > -.04) & (l > 58); im[nk_] = sk * np.clip(.55 + .45 * l[nk_] / 180, .8, 1.02)[:, None]   # throat in one tone, no ragged edge
            if teng:   # the top of the turtleneck had been taken for hair and kept a lavender tint
                wr = im[..., 2] - im[..., 0]; b_ = ok & (Y < .078) & (Y > -.02) & (np.abs(X) < .085) & (Z > -.03) & (l0 > 34) & (wr < 52); im[b_] = np.array([24, 21, 23.]) * np.clip(.7 + .3 * l0[b_] / 95, .75, 1.15)[:, None]
            l = im @ [.11, .59, .3]; sat = im.max(2) - im.min(2); warm = im[..., 2] - im[..., 0]; dark = st(100, 70, l) * (warm < 22); im *= (1 - .0 * dark)[..., None]; setpic(e, q['mat'], np.clip(im, 0, 255).astype(np.uint8)); mr(e, q['mat'], .60)
    nk = next(q for q in e.parts if name(q) == 'CW_Neck')
    for q in e.parts:
        if not teng and name(q) == 'CW_FaceSheet': v = (q['P'] - H) @ B.T; x, y, z = v.T; el = (x / .0545) ** 2 + ((z - .019) / .064) ** 2; k = (y < .052); bad = k[q['T']].sum(1) >= 2; print('sheet', bad.sum(), 'of', len(bad)); q['T'] = q['T'][~bad]
    if not teng:   # the size and place of the neck in Amber's model, and the shirt collar all the way round behind it
        def tube(ys, an, rx, rz, zc, lift, wt, mat):
            P = np.array([[np.sin(a) * rx(y_), y_ + lift(a), zc + np.cos(a) * rz(y_)] for y_ in ys for a in an]); n_ = len(an); I = np.arange(len(P)).reshape(len(ys), n_); T = np.r_[np.c_[I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel()], np.c_[I[:-1, 1:].ravel(), I[1:, 1:].ravel(), I[1:, :-1].ravel()]]; N = np.array([[np.sin(a) / rx(y_), 0, np.cos(a) / rz(y_)] for y_ in ys for a in an]); N /= np.linalg.norm(N, axis=1, keepdims=True); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T[:, ::-1] if ((fn * N[T[:, 0]]).sum(1) < 0).mean() > .5 else T
            W = np.zeros((len(P), len(e.jn))); [W.__setitem__((slice(None), e.k(n)), w) for n, w in wt(P).items()]; J = np.argsort(-W, 1)[:, :4]; o = dict(nk); o.update(P=P @ B + H, N=N @ B, U=np.full((len(P), 2), .5), T=T, J=J, W=np.take_along_axis(W, J, 1), mat=mat, K=[]); return o
        def wn(P): h = st(.040, .078, P[:, 1]); s = st(.03, -.03, P[:, 1]); return dict(Head=h, Spine2=(1 - h) * s, Neck=(1 - h) * (1 - s))
        o = tube(np.linspace(.104, -.03, 20), np.linspace(0, 2 * np.pi, 41), lambda y: .0545 - .010 * st(.088, .104, y) + .004 * st(.02, -.03, y), lambda y: .0640 - .020 * st(.080, .104, y), .019, lambda a: 0, wn, nk['mat']); nk.update(o); mats[nk['mat']]['pbrMetallicRoughness']['roughnessFactor'] = .75
        cz = ((nk['P'] - H) @ B.T)[nk['T']].mean(1)[:, 2]; bk_ = cz < -.012; mats.append(dict(name='CW_New_hair_nape', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.0042, .0036, .0042, 1], metallicFactor=0, roughnessFactor=.9))); o = dict(nk); o['T'] = nk['T'][bk_]; o['mat'] = len(mats) - 1; nk['T'] = nk['T'][~bk_]; e.parts.append(o)   # under the hair the back of his neck is in shadow
        mats.append(dict(name='CW_ShirtBand', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.76, .75, .77, 1], metallicFactor=0, roughnessFactor=.95))); nw = lambda P: (lambda t: dict(Neck=t, Spine2=1 - t))(st(-.03, .05, P[:, 1]) * .55)
        for a0_, a1_ in ((58, 112), (248, 302)):   # only at the sides: at the back it showed white through his hair
            e.parts.append(tube(np.linspace(.058, .012, 5), np.radians(np.linspace(a0_, a1_, 14)), lambda y: .0625 + .010 * st(.07, -.02, y), lambda y: .0700 + .012 * st(.07, -.02, y), .017, lambda a: -.030 * float(st(-.35, .55, np.cos(a))), nw, len(mats) - 1))
    if teng:   # his skin neck stays inside the cloth
        v = (nk['P'] - H) @ B.T; v[:, 0] *= .84; v[:, 2] = .036 + (v[:, 2] - .002) * 1.22; nk['P'] = v @ B + H
    if teng:   # the turtleneck: up to the jaw, folded over at the top, moves with neck and head
        ys = np.r_[np.linspace(-.02, .066, 26), .069, .0705, .069, .064, .052]; ys = np.where(ys > 0, ys * .92, ys); an = np.linspace(0, 2 * np.pi, 49); P = []; 
        for i, yy in enumerate(ys):
            fold = .0016 * np.sin(yy * 330 + 2.2 * np.sin(an * 2)) * (i < 25); roll = [0, -.0008, -.0024, -.0042, -.005][i - 26] if i >= 26 else .0014 * st(.05, .062, yy); R_ = 1 + .16 * st(.02, -.02, yy); P.append(np.c_[np.sin(an) * (.0590 * R_ + fold + roll), np.full(49, yy) + (.004 * np.cos(an) + .003 + .034 * np.clip(-np.cos(an) + .25, 0, 1)) * st(.0, .05, yy) , .040 + np.cos(an) * (.0800 * R_ + fold + roll)])
        G = np.array(P); a_, b_ = G.shape[:2]; I = np.arange(a_ * b_).reshape(a_, b_); T = np.r_[np.c_[I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel()], np.c_[I[:-1, 1:].ravel(), I[1:, 1:].ravel(), I[1:, :-1].ravel()]]; P = G.reshape(-1, 3); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, i], fn) for i in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True); W = np.zeros((len(P), len(e.jn))); h = st(.0, .066, P[:, 1]) * .8; s = st(.02, -.02, P[:, 1]); W[:, e.k('Head')] = h; W[:, e.k('Spine2')] = (1 - h) * s; W[:, e.k('Neck')] = (1 - h) * (1 - s); J = np.argsort(-W, 1)[:, :4]; mats.append(dict(name='CW_Turtleneck', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.0068, .0060, .0072, 1], metallicFactor=0, roughnessFactor=.95))); o = dict(nk); o.update(P=P @ B + H, N=N @ B, U=np.full((len(P), 2), .5), T=T, J=J, W=np.take_along_axis(W, J, 1), mat=len(mats) - 1, K=[]); e.parts.append(o)
    if not teng:   # a cut collar and lapel over the place where the old locks were part of the suit
        import open3d as o3d
        from scipy.ndimage import distance_transform_edt, maximum_filter
        from scipy.spatial import cKDTree
        bd = next(q for q in e.parts if name(q) == 'CW_New_body'); v = (bd['P'] - H) @ B.T; sc = o3d.t.geometry.RaycastingScene(); sc.add_triangles(o3d.core.Tensor(v.astype(np.float32)), o3d.core.Tensor(bd['T'].astype(np.uint32))); h_ = .0011; tr = cKDTree(v); D = np.zeros((len(v), len(e.jn))); np.add.at(D, (np.arange(len(v))[:, None], bd['J']), bd['W']); PP, TT, WW = [], [], []; n0 = 0
        POL = [[(.0565, .060), (.066, .058), (.080, .043), (.100, .017), (.116, -.004), (.117, -.013), (.088, -.016), (.080, -.006), (.0540, .010)], [(.0540, .014), (.080, -.004), (.088, -.019), (.122, -.031), (.119, -.040), (.100, -.075), (.0500, -.150), (.0455, -.150), (.0470, -.060), (.0510, -.020)]]
        gx = np.arange(.036, .134, h_); gy = np.arange(-.156, .068, h_); X, Y = np.meshgrid(gx, gy)
        for sg in (1, -1):
            o_ = np.stack([X * sg, Y, np.full_like(X, .5)], -1); z = .5 - sc.cast_rays(o3d.core.Tensor(np.concatenate([o_, np.broadcast_to([0, 0, -1.], o_.shape)], -1).astype(np.float32)))['t_hit'].numpy(); bad = ~np.isfinite(z) | (z < -.06); i_ = distance_transform_edt(bad, return_distances=False, return_indices=True); z = z[i_[0], i_[1]]; zz = cv2.medianBlur(z.astype(np.float32), 5); zz = cv2.erode(cv2.dilate(zz, np.ones((5, 5))), np.ones((5, 5))); zz = cv2.GaussianBlur(zz, (0, 0), 6); zz = zz + max(0, np.percentile((z - zz)[(X > .05) & (X < .11) & (Y > -.04) & (Y < .04)], 90)) * np.exp(-((Y - .0) / .055) ** 2)
            for c_, pol in enumerate(POL):
                m = np.zeros(X.shape, np.uint8); cv2.fillPoly(m, [np.round(np.array([((a - gx[0]) / h_, (b - gy[0]) / h_) for a, b in pol]) * 16).astype(np.int32)], 1, 8, 4); m = m > 0; d = distance_transform_edt(m) * h_; zc = zz + (.0032 if c_ == 0 else .0016) - .0045 * np.clip(1 - d / .0030, 0, 1) ** 2; id_ = -np.ones(X.shape, int); id_[m] = np.arange(m.sum()) + n0; P = np.stack([X * sg, Y, zc], -1)[m]; a, b, c, d_ = id_[:-1, :-1], id_[:-1, 1:], id_[1:, :-1], id_[1:, 1:]; f = (a >= 0) & (b >= 0) & (c >= 0) & (d_ >= 0); T = np.r_[np.c_[a[f], b[f], c[f]], np.c_[b[f], d_[f], c[f]]]; T = T if sg > 0 else T[:, ::-1]; PP.append(P); TT.append(T); n0 += len(P); dd, nb = tr.query(P, k=8); w = 1 / (dd + 1e-3); WW.append((D[nb] * w[..., None]).sum(1) / w.sum(1)[:, None])
        P, T, W = np.vstack(PP), np.vstack(TT), np.vstack(WW); import fast_simplification as fs; tr2 = cKDTree(P); P2, T2 = fs.simplify(P.astype(np.float32), T.astype(np.int32), target_count=5200, agg=3); W = W[tr2.query(P2)[1]]; P, T = P2.astype(float), T2.astype(int); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, i], fn) for i in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); print('collar faces front', (N[:, 2] > 0).mean()); J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True)
        mats.append(dict(name='CW_Collar', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[*(((run.med[::-1] * .93) / 255.) ** 2.2).tolist(), 1], metallicFactor=0, roughnessFactor=.93))); o = dict(nk); o.update(P=P @ B + H, N=N @ B, U=np.full((len(P), 2), .5), T=T, J=J, W=w, mat=len(mats) - 1, K=[]); e.parts.append(o)
    for q in e.parts:
        nm = name(q)
        if teng or nm not in ('CW_New_hair', 'CW_FaceSheet'): continue
        v = (q['P'] - H) @ B.T; x, y, z = v.T; c0 = .019; t_ = np.stack([x / .0545 ** 2, np.zeros_like(x), (z - c0) / .064 ** 2], 1); t_ /= np.maximum(np.linalg.norm(t_, axis=1, keepdims=True), 1e-9)
        if nm == 'CW_New_hair': ims = e.pic(q['mat']); S_ = ims.shape[0]; pu = np.clip((q['U'] % 1 * S_).astype(int), 0, S_ - 1); li = ims[pu[:, 1], pu[:, 0]].astype(int).mean(1) > 60
        else: li = np.ones(len(y), bool)
        el = np.sqrt((x / .0545) ** 2 + ((z - c0) / .064) ** 2); w = st(.108, .088, y) * st(1.45, 1.12, el) * li; n = q['N'] @ B.T; n = n * (1 - w[:, None]) + t_ * w[:, None]; q['N'] = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)) @ B
    # the joints where a neck really bends: the head turned at shoulder height and the neck inside the chest, so every lean pushed the whole neck forward (Amber: "looks like hunchback of notredam")
    H = H.copy(); up_ = (e.pos('HeadTop_End') - H) @ B.T; TOP = tuple(np.array(HEAD) + up_)
    for n_, p_ in (('Head', HEAD), ('Neck', NECK), ('HeadTop_End', TOP)): e.W[e.k(n_)][:3, 3] = np.array(p_) @ B + H
    [e.setlocal(k_) for k_ in range(len(e.jn))]
    e.save(f'assets/models3d/{who}/{who}_new.glb')
def mr(e, mat, lo):
    a = e.pic(mat, 'metallicRoughnessTexture').copy(); a[..., 1] = np.maximum(a[..., 1], int(lo * 255)); m = e.j['materials'][mat]['pbrMetallicRoughness']; m['metallicRoughnessTexture'] = dict(m['metallicRoughnessTexture'], index=e.addpic(a, 85))
if __name__ == '__main__': [run(a) for a in sys.argv[1:]]
