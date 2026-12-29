#!/usr/bin/env python3
"""One clean skin instead of thousands of loose patches (Amber's outfit pack, Dec 29 2026). Takes the patch body (best after zip_patches.py), builds one continuous surface over it,
thins it to game size with more detail kept on head and hands, unwraps it, and repaints the original colour and shine onto it from the nearest original surface.
Joint shares come from the original too and are then smoothed along the skin. Heads that are separate meshes (the game's own heads) are left exactly as they are.
    reskin_solid.py in.glb out.glb [triangles] [voxel]"""
import sys, os, re, io, json, struct, time, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import Glb, DT, NC
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
ALL = '--all' in sys.argv; sys.argv = [a for a in sys.argv if a != '--all']
def patches(g, few=60):
    for m in g.j['meshes']:
        for p in m['primitives']:
            x = g.acc(p['attributes']['POSITION']).astype(np.float64); F = (g.acc(p['indices']).astype(int) if 'indices' in p else np.arange(len(x))).reshape(-1, 3)
            if 'TEXCOORD_0' not in p['attributes'] or p.get('targets') or (len(x) < 1500 and not ALL): continue
            u, inv = np.unique(np.round(x * 1e6).astype(np.int64), axis=0, return_inverse=True); q = inv.ravel()[F]; n, _ = connected_components(coo_matrix((np.ones(len(q) * 2), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), (len(u),) * 2), directed=False)
            e_ = np.linalg.norm(np.stack([x[F[:, 1]] - x[F[:, 0]], x[F[:, 2]] - x[F[:, 1]], x[F[:, 0]] - x[F[:, 2]]], 1), axis=2); lo_ = e_.max(1); th_ = np.linalg.norm(np.cross(x[F[:, 1]] - x[F[:, 0]], x[F[:, 2]] - x[F[:, 0]]), axis=1) / np.maximum(lo_, 1e-12); F = np.where(((lo_ > .05) & (th_ < .022 * lo_))[:, None], F[:, :1], F)   # stray threads stretched across the body: folded to nothing (kept in place so the counts still match)
            if n >= few or ALL: yield m, p, x, F
def tex(g, i):
    v = g.j['bufferViews'][g.j['images'][g.j['textures'][i]['source']]['bufferView']]; o = v.get('byteOffset', 0); return cv2.imdecode(np.frombuffer(g.B[o:o + v['byteLength']], np.uint8), 1)
def pad(im, uv, F):   # colours pushed outward past every island's edge
    h, w = im.shape[:2]; mk = np.zeros((h, w), np.uint8)
    for t in uv[F]: cv2.fillConvexPoly(mk, np.round(t % 1.0001 * [w, h] - .5).astype(np.int32), 1)
    mk = cv2.erode(mk, np.ones((3, 3), np.uint8)); _, lab = cv2.distanceTransformWithLabels(1 - mk, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(mk); lut = np.zeros((lab.max() + 1, 3), np.uint8); lut[lab[ys, xs]] = im[ys, xs]; return lut[lab]
# skin as it is on the fighter in the game now (r, g, b medians): face, neck and body, arms, legs. Only colours close to this model's own skin move
TONE = {'vasta': ((198, 150, 114), (198, 150, 114), (198, 150, 114), None), 'rai_street': (None, None, (154, 82, 34), None), 'rai_training': (None, (154, 82, 34), (154, 82, 34), (154, 82, 34)), 'nico_tunic': (None, (137, 82, 33), (134, 81, 31), (134, 81, 31)), 'awar_street': ((131, 95, 77), (125, 90, 70), (120, 88, 67), None), 'baburu_new': ((146, 89, 57), (142, 86, 55), (138, 83, 54), (138, 83, 54)),
        'baburu_street': ((146, 89, 57), (142, 86, 55), (138, 83, 54), (138, 83, 54)), 'diego_uniform': (None, None, (112, 68, 29), None), 'diastre_suit': ((168, 80, 40), (172, 82, 40), (175, 84, 39), None), 'malachai_martial': ((111, 77, 46), (109, 74, 44), (108, 73, 43), None), 'adrian_robe': (None, None, (138, 76, 38), None)}
SCALP = {'baburu_new': (16, 34, 18), 'baburu_street': (16, 34, 18), 'vasta': (70, 22, 44)}
PROXY = {'baburu_new': (.060, .064, .060, .050, -.016, .30, .006), 'baburu_street': (.060, .064, .060, .050, -.016, .30, .006), 'vasta': (.056, .062, .058, .046, -.018, .10, .006)}   # hidden skull: half width, height, depth, its centre above and before the head joint; how far down the back is filled, and from which depth back
BACK = {'baburu_new': (54, 83, 138)}
CLOSE = {'malachai_martial': (20, .5, .95, 3), 'shanti_street': (16, .52, 1.0, 3), 'rikku_suit': (13, .66, 1.0, 3), 'adrian_robe': (11, .74, 1.0, 3), 'mani_tracksuit': (11, .6, 1.0, 3), 'michelle_dragon': (11, .66, 1.0, 3)}
HAIR = {'baburu_new': ((35, 95), 50, (38, 58, 31)), 'baburu_street': ((35, 95), 50, (38, 58, 31))}
def retone(C, met, G4, want):
    C = C.astype(np.float32); h = cv2.cvtColor(C.astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(int); cand = (h[:, 0] >= 3) & (h[:, 0] <= 17) & (h[:, 1] > 85) & (h[:, 2] > 60) & (met < 110); lr = lambda c: np.stack([np.log((c[:, 2] + 6) / (c[:, 1] + 6)), np.log((c[:, 0] + 6) / (c[:, 1] + 6))], 1); K = lr(C); gain = np.ones_like(C); R = G4.argmax(1)
    for r, w in enumerate(want):
        if w is None: continue
        s = cand & (R == r)
        if s.sum() < 500: continue
        med = np.median(C[s], 0); g_ = np.array(w[::-1]) / med; k = lr(med[None])[0]; d = np.hypot(*((K - k) / [.3, .45]).T); m = np.clip(1.6 - d, 0, 1) * np.clip((C[:, 2] - 25) / 40, 0, 1) * (met < 120) * G4[:, r] / np.maximum(G4.sum(1), 1e-6); gain += (g_ - 1) * m[:, None]; print('skin', ['face', 'body', 'arms', 'legs'][r], med[::-1].astype(int).tolist(), '->', w)
    return np.clip(C * gain, 0, 255).astype(np.uint8)
def rehair(C, G4, hue, smin, want):
    h = cv2.cvtColor(C[None], cv2.COLOR_BGR2HSV)[0].astype(int); m = np.clip(np.minimum(h[:, 0] - hue[0] + 6, hue[1] + 6 - h[:, 0]) / 6, 0, 1) * np.clip((h[:, 1] - smin + 25) / 25, 0, 1) * np.clip(h[:, 2] / 30, 0, 1); hr = G4[:, 0] + G4[:, 4]; s = (m > .9) & (hr > .5); med = np.median(C[s], 0); g_ = np.array(want[::-1]) / med; print('hair', med[::-1].astype(int).tolist(), '->', want); m = m * (hr > .3)
    return np.clip(C * (1 + (g_ - 1) * m[:, None]), 0, 255).astype(np.uint8)
def main(src, dst, want=46000, vox=.0024, size=2048, art=None, fix=None):   # art: the file whose own triangles carry the colour (before zip_patches added strips)
    t0 = time.time(); g = Glb(src); orig = [len(F_) for *_, F_ in patches(Glb(art))] if art else None; nj = len(g.jn); parts = list(patches(g)); Vs, Fs, Ws, Sx, Sc, Sm, Sn, Sr, Sg = [], [], [], [], [], [], [], [], []; REG = np.array([4 if re.search('SM_Hair', x) else 3 if re.search('leg|foot|toe', x, 2) else 2 if re.search('arm|hand', x, 2) else 0 if re.search('head|hair', x, 2) else 1 for x in g.jn]); off = 0; rng = np.random.default_rng(1); cache = {}
    for m, p, x, F in parts:
        A = p['attributes']; J = g.acc(A['JOINTS_0']).astype(int); W = g.acc(A['WEIGHTS_0']).astype(np.float64); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); D = np.zeros((len(x), nj), np.float32); np.add.at(D, (np.arange(len(x))[:, None], J), W); uv = g.acc(A['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in A else np.zeros((len(x), 2))
        Vs.append(x); Fs.append(F + off); Ws.append(D); off += len(x); mat = g.j['materials'][p['material']]; pb = mat.get('pbrMetallicRoughness', {}); O = F if not art else F[:orig[len(Vs) - 1]]
        a, b, c = x[O[:, 0]], x[O[:, 1]], x[O[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; k = rng.choice(len(O), int(4.2e6 * ar.sum() / 1.6) + 1000, p=ar / ar.sum()); r = rng.random((len(k), 2)); r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]; r = .02 + r * .94; l = np.c_[1 - r.sum(1), r]
        Sx.append((x[O[k]] * l[..., None]).sum(1).astype(np.float32)); U = (uv[O[k]] * l[..., None]).sum(1); fn = np.cross(b - a, c - a); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); Sn.append(fn[k].astype(np.float32)); nn = g.acc(A['NORMAL']).astype(np.float64) if 'NORMAL' in A else None; no = (nn[O[k]] * l[..., None]).sum(1) if nn is not None else fn[k]
        if 'normalTexture' in mat:   # fine relief: the original's own normal picture, turned into plain directions
            e1, e2 = b - a, c - a; du1, du2 = uv[O[:, 1]] - uv[O[:, 0]], uv[O[:, 2]] - uv[O[:, 0]]; dt_ = du1[:, 0] * du2[:, 1] - du2[:, 0] * du1[:, 1]; dt_ = np.where(np.abs(dt_) < 1e-14, 1e-14, dt_); tg = (e1 * du2[:, 1:] - e2 * du1[:, 1:]) / dt_[:, None]; bt = (e2 * du1[:, :1] - e1 * du2[:, :1]) / dt_[:, None]
            im = pad(tex(g, mat['normalTexture']['index']), uv, O); h, w = im.shape[:2]; q_ = im[(U[:, 1] % 1 * h).astype(int) % h, (U[:, 0] % 1 * w).astype(int) % w].astype(np.float32)[:, ::-1] / 127.5 - 1; sc_ = mat['normalTexture'].get('scale', 1); T_ = tg[k] - no * (tg[k] * no).sum(1, keepdims=True); T_ /= np.maximum(np.linalg.norm(T_, axis=1, keepdims=True), 1e-12); B_ = bt[k] - no * (bt[k] * no).sum(1, keepdims=True); B_ /= np.maximum(np.linalg.norm(B_, axis=1, keepdims=True), 1e-12)
            no = T_ * q_[:, :1] * sc_ - B_ * q_[:, 1:2] * sc_ + no * q_[:, 2:]
        no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9); Sr.append(no.astype(np.float32))
        for tkey, bag, fac in (('baseColorTexture', Sc, np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3])[::-1]), ('metallicRoughnessTexture', Sm, None)):
            if tkey not in pb: bag.append(np.full((len(k), 3), [round(255 * pb.get('metallicFactor', 0)), round(255 * pb.get('roughnessFactor', .8)), 255] if bag is Sm else [180] * 3, np.uint8)); continue
            ti = pb[tkey]['index']; key = (g.j['textures'][ti]['source'], id(p)); im = pad(tex(g, ti), uv, O); h, w = im.shape[:2]; px = im[(U[:, 1] % 1 * h).astype(int) % h, (U[:, 0] % 1 * w).astype(int) % w]
            if fac is not None and (fac < .999).any(): px = np.clip(px * fac ** (1 / 2.2), 0, 255).astype(np.uint8)
            if bag is Sm: px = np.clip(px * np.array([pb.get('metallicFactor', 1), pb.get('roughnessFactor', 1), 1]), 0, 255).astype(np.uint8)
            bag.append(px)
        rg = np.stack([D[:, REG == q_].sum(1) for q_ in range(5)], 1); Sg.append(rg[O[k, 0]].astype(np.float32))
    Sg = np.concatenate(Sg); V, F, W = np.vstack(Vs), np.vstack(Fs), np.vstack(Ws); Sx, Sn, Sc, Sm, Sr = map(np.concatenate, (Sx, Sn, Sc, Sm, Sr)); full_ = os.path.basename(dst)[:-4]; hair_ = full_.endswith('_hair'); nm_ = re.sub('_(body|hair)$', '', full_); S = np.ptp(V, 0).max()
    if nm_ in TONE: Sc = retone(Sc, Sm[:, 0], Sg, TONE[nm_])
    if nm_ == 'vasta':   # his high collar is black all the way up (Aaron's portrait); bare neck showed through it on one side
        h3 = cv2.cvtColor(Sc[None], cv2.COLOR_BGR2HSV)[0].astype(int); k_ = ((h3[:, 0] <= 26) | (h3[:, 0] >= 165)) & (h3[:, 2] > 50) & (((Sx - g.head) @ g.up) < -.028 * S) & (((Sx - g.head) @ g.up) > -.13 * S) & (np.abs((Sx - g.head) @ g.rt) < .08 * S); Sc[k_] = (38, 32, 34); Sm[k_, 0] = 0
    if nm_ == 'malachai_martial':   # his locs are plain near-black in the game: the pale brown flecks go
        k_ = Sg[:, 4] > .5; l_ = Sc[k_].astype(np.float32).mean(1, keepdims=True); Sc[k_] = np.clip(np.array([15, 18, 22]) * (.55 + np.minimum(l_, 90) / 55), 0, 255).astype(np.uint8); Sm[k_, 0] = 0; Sm[k_, 1] = np.maximum(Sm[k_, 1], 150)
    if nm_ in ('baburu_new', 'baburu_street', 'vasta') and not hair_:
        tn_ = np.array({'vasta': (117, 146, 191)}.get(nm_, (62, 93, 148)), np.float32); u_ = Sx - g.head; c_ = Sc.astype(np.float32); k_ = (np.abs(u_ @ g.up) < .1 * S) & (np.linalg.norm(u_, axis=1) < .13 * S) & (c_[:, 2] > 1.12 * c_[:, 1]) & (c_[:, 1] > .95 * c_[:, 0]) & (c_[:, 2] > 70) & (Sm[:, 0] < 110) & ((u_ @ g.up) > -.026 * S); l_ = np.clip(c_[k_].max(1, keepdims=True) / tn_.max(), .72, 1.06); Sc[k_] = np.clip(tn_ * (.62 + .38 * l_), 0, 255).astype(np.uint8)
    if nm_ in HAIR: Sc = rehair(Sc, Sg, *HAIR[nm_])
    S = np.ptp(V, 0).max(); print('source', len(F), 'tris', round(time.time() - t0), 's', flush=True)
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('b'); me.from_pydata(V.tolist(), [], F.tolist()); ob = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    def grab():
        me.calc_loop_triangles(); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); t = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t); return v.reshape(-1, 3), t.reshape(-1, 3)
    # solid first: every surface point marks its cell, small gaps are bridged, whatever the outside cannot reach is inside. So there are no inner walls
    from scipy import ndimage as nd; from skimage.measure import marching_cubes; h_ = vox * S; lo_ = V.min(0) - 5 * h_; tp_ = V.max(0); lo_ = V.min(0) - 5 * h_; hx_ = g.head + g.up * .135 * S if nm_ in PROXY and not hair_ else g.head; tp_ = np.maximum(tp_, hx_); dim = np.ceil((tp_ - lo_) / h_).astype(int) + 6; sh_ = np.zeros(dim, bool); TA, TB, TC = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; ar_ = np.linalg.norm(np.cross(TB - TA, TC - TA), axis=1) / 2
    for _ in range(3): k_ = rng.choice(len(F), int(min(4e6, 9 * ar_.sum() / h_ ** 2)), p=ar_ / ar_.sum()); r_ = rng.random((len(k_), 2)); fl = r_.sum(1) > 1; r_[fl] = 1 - r_[fl]; q_ = TA[k_] + (TB[k_] - TA[k_]) * r_[:, :1] + (TC[k_] - TA[k_]) * r_[:, 1:]; sh_[tuple(((q_ - lo_) / h_).astype(int).T)] = True
    FAST = True; own_ = not hair_ and nm_.startswith(('baburu', 'vasta'))
    if FAST and not hair_ and not own_:   # the open neck is plugged slice by slice, so the inside cannot be reached (the game's own head and a neck go on top)
        up_ = int(np.argmax(np.abs(g.up))); hh = ((np.arange(dim[up_]) + .5) * h_ + lo_[up_]) * g.up[up_]; nk = next(x for k_, x in g.bind.items() if re.search('neck', k_, 2)) @ g.up; sd_ = int(np.argmax(np.abs(g.bind[next(k_ for k_ in g.bind if re.search('left_?arm$', k_, 2))] - g.bind[next(k_ for k_ in g.bind if re.search('right_?arm$', k_, 2))]))); xx = np.abs((np.arange(dim[sd_]) + .5) * h_ + lo_[sd_] - g.head[sd_]) < .14 * S; n_ = 0
        for a_ in np.nonzero(hh > nk - .12 * S)[0]:
            ix = [slice(None)] * 3; ix[up_] = a_; sl = sh_[tuple(ix)]; m_ = xx.reshape(-1, 1) if (sd_ < up_ and True) and [b for b in range(3) if b != up_][0] == sd_ else xx.reshape(1, -1); fl = nd.binary_fill_holes(nd.binary_closing(np.pad(sl, 9), iterations=7)[9:-9, 9:-9] | sl) & m_; n_ += int((fl & ~sl).sum()); sh_[tuple(ix)] = sl | fl
        print('plug', n_)
    if nm_ in PROXY and not hair_:   # what her hair used to hide: a plain skull, and a back drawn slice by slice across what is left of it
        a_, b_, c_, uy, uz, dn, zb = PROXY[nm_]; ax3 = [int(np.argmax(np.abs(v_))) for v_ in (g.up,)]; up_ = ax3[0]; L_ = g.bind[next(k_ for k_ in g.bind if re.search('left_?arm$', k_, 2))] - g.bind[next(k_ for k_ in g.bind if re.search('right_?arm$', k_, 2))]; sd_ = int(np.abs(L_).argmax()); fd_ = 3 - up_ - sd_; su = np.sign(g.up[up_]); rt_ = np.eye(3)[sd_] * np.sign(L_[sd_]); fw3 = np.cross(rt_, g.up); sf = np.sign(fw3[fd_]); hd = g.head; gr = [((np.arange(dim[k_]) + .5) * h_ + lo_[k_] - hd[k_]) for k_ in range(3)]; gy, gx, gz = gr[up_] * su, gr[sd_], gr[fd_] * sf; sp_ = [-1 if k_ == 0 else 1 for k_ in range(3)]; rs = lambda v_, k_: v_.reshape([-1 if q_ == k_ else 1 for q_ in range(3)])
        sk_ = (rs(gx, sd_) / (a_ * S)) ** 2 + ((rs(gy, up_) - uy * S) / (b_ * S)) ** 2 + ((rs(gz, fd_) - uz * S) / (c_ * S)) ** 2 < 1; sh_ |= sk_; hw_ = np.abs(L_[sd_]) / 2; n_ = 0; keepx = np.abs(gx)
        for i_ in np.nonzero((gy < .0) & (gy > -dn * S))[0]:
            ix = [slice(None)] * 3; ix[up_] = i_; sl = sh_[tuple(ix)]; sl = sl if sd_ < fd_ else sl.T; lim = .045 * S if gy[i_] > -.055 * S else hw_ * .86; m_ = sl & (keepx < lim)[:, None]; pt = np.argwhere(m_)
            if len(pt) < 20: continue
            hu = cv2.convexHull(pt[:, ::-1].astype(np.int32)); f_ = np.zeros(sl.shape, np.uint8); cv2.fillConvexPoly(f_, hu, 1); f_ = (f_ > 0) & (gz < zb * S)[None, :]; n_ += int((f_ & ~sl).sum()); r_ = sl | f_; sh_[tuple(ix)] = r_ if sd_ < fd_ else r_.T
        print('skull', int(sk_.sum()), 'back', n_)
    if nm_ in CLOSE and not hair_:   # gaps left by hair that was taken off first: the body is sealed with a wide reach, real hollows are opened again a few cells deep, what stays shut is the gap
        r_, y0_, y1_, dp_ = CLOSE[nm_]; pd = int(r_) + 2; q_ = np.pad(sh_, pd); d1 = nd.distance_transform_edt(~q_).astype(np.float32); C_ = (nd.distance_transform_edt(d1 <= r_) > r_)[pd:-pd, pd:-pd, pd:-pd]; del d1, q_; C_ = nd.binary_fill_holes(C_ | sh_); o_ = ~C_; free = ~sh_
        for _ in range(dp_): o_ = nd.binary_dilation(o_, nd.generate_binary_structure(3, 1)) & (free | o_)
        up_ = int(np.argmax(np.abs(g.up))); hh = (np.arange(dim[up_]) + .5) * h_ + lo_[up_]; hh = hh * g.up[up_]; hh = (hh - (V @ g.up).min()) / S; ok_ = ((hh > y0_) & (hh < y1_)).reshape([-1 if a == up_ else 1 for a in range(3)]); ex_ = ~o_ & ok_; print('sealed', int((ex_ & ~sh_).sum()), 'height range', hh.min().round(2), hh.max().round(2)); sh_ |= ex_; del C_, o_, free, ex_
    cr = nd.generate_binary_structure(3, 1); big = nd.binary_dilation(sh_, cr, 1); out_, _ = nd.label(~big, cr); solid = nd.binary_erosion(out_ != out_[0, 0, 0], cr, 1) | sh_; del out_, big; gf = nd.gaussian_filter(solid.astype(np.float32), .75); v, t, _, _ = marching_cubes(gf, .42); v = v * h_ + lo_ + h_ / 2; t = t[:, ::-1].astype(int); vv = np.einsum('ij,ij->i', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum(); t = t if vv > 0 else t[:, ::-1]; del gf, sh_, solid; print('voxel', len(v), 'verts', round(time.time() - t0), 's', flush=True)
    # crumbs and the inside of the shell go
    _, lab = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(v),) * 2), directed=False); vol = np.zeros(lab.max() + 1); np.add.at(vol, lab[t[:, 0]], np.einsum('ij,ij->i', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])) / 6); cnt = np.bincount(lab); keep = (vol > 0) & (cnt > (6000 if hair_ else 300)); print('shells', len(cnt), 'kept', int(keep.sum()), 'points kept', int(cnt[keep].sum()), 'inside-out', int((vol <= 0).sum()), 'of', int(cnt[vol <= 0].sum()))
    T = cKDTree(Sx); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); vn = np.zeros_like(v); np.add.at(vn, t.ravel(), np.repeat(fn, 3, 0)); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-15)
    d, i = T.query(v, k=12, workers=-1); nd = (Sn[i] * vn[:, None]).sum(-1); 
    # settle the stepped surface on the original one: along its own normal, then a light smoothing
    w_ = np.where(nd > .25, 1 / (d + 2e-4 * S), 0) * np.exp(np.clip(((Sx[i] - v[:, None]) * vn[:, None]).sum(-1) / h_, -2, 2) * 1.6); sh = np.where(w_.sum(1) > 0, (((Sx[i] - v[:, None]) * vn[:, None]).sum(-1) * w_).sum(1) / np.maximum(w_.sum(1), 1e-12), 0); sh = np.clip(sh, -vox * S, vox * S); v2 = v + vn * sh[:, None]
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),) * 2).tocsr(); G.data[:] = 1; L = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    for a_ in (.5, -.52, .5, -.52): v2 = v2 + a_ * (L @ v2 - v2)
    if (nm_ in CLOSE or nm_ in PROXY) and not hair_:
        gap = T.query(v2, workers=-1)[0] > 1.8 * h_; gap = (L @ gap.astype(float)) > .3
        for _ in range(220): v2[gap] = .4 * v2[gap] + .6 * (L @ v2)[gap]
        print('stretched over gaps', int(gap.sum()))
    bpy.data.meshes.remove(me); kf = keep[lab[t[:, 0]]]; me = bpy.data.meshes.new('c'); me.from_pydata(v2.tolist(), [], t[kf].tolist()); ob = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    # head, hands keep more
    hd = g.head; U_ = ((v2 - hd) @ g.up); near = np.clip(1 - np.linalg.norm(v2 - (hd + g.up * .05 * S), axis=1) / (.13 * S), 0, 1); hand = [k for k, x in enumerate(g.jn) if 'hand' in x.lower()]; di, ii = cKDTree(V).query(v2, workers=-1); hw = W[ii][:, hand].sum(1); vg = ob.vertex_groups.new(name='k'); fw = 1 - np.clip(np.maximum(near * 1.6, hw * .8), 0, .93)
    for lv in np.unique(np.round(fw, 2)): vg.add(np.nonzero(np.abs(np.round(fw, 2) - lv) < .005)[0].tolist(), float(lv), 'REPLACE')
    if FAST:
        import fast_simplification as fs; fc = t[kf]; vw = v2
        if own_: hc = g.head + g.up * .02 * S; rr = np.linalg.norm(v2 - hc, axis=1, keepdims=True); R0 = .105 * S; zf = 4.6; vw = hc + (v2 - hc) * np.where(rr < R0, zf, (rr + (zf - 1) * R0) / np.maximum(rr, 1e-9))   # the head is blown up while it is thinned, so the face keeps its detail
        v, t = fs.simplify(vw.astype(np.float32), fc.astype(np.int32), target_count=want, agg=3); v = v.astype(float)
        if own_: r2 = np.linalg.norm(v - hc, axis=1, keepdims=True); v = hc + (v - hc) * np.where(r2 < zf * R0, 1 / zf, (r2 - (zf - 1) * R0) / np.maximum(r2, 1e-9))
        t = t.astype(int); u_, t = np.unique(t, return_inverse=True); v = v[u_]; t = t.reshape(-1, 3)
    if not FAST: md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, want / kf.sum()); md.vertex_group = 'k'; md.vertex_group_factor = 1.0; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); v, t = grab()
    if len(t) > want * 1.08 and not FAST:   # the kept parts alone were over the budget: one even pass more
        o2 = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o2); md = o2.modifiers.new('d', 'DECIMATE'); md.ratio = want / len(t); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o2.evaluated_get(dg)); v, t = grab()
    k3 = np.sort(t, 1); _, k3 = np.unique(k3, axis=0, return_index=True); t = t[np.sort(k3)]; ar_ = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1); t = t[ar_ > 1e-12 * S * S]; print('thinned', len(t), 'tris', round(time.time() - t0), 's', flush=True)
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),) * 2).tocsr(); G.data[:] = 1; L = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G; F2V = coo_matrix((np.ones(t.size), (t.ravel(), np.repeat(np.arange(len(t)), 3))), (len(v), len(t))).tocsr()
    for it in range(25):   # folds left by the thinning: opened by easing just their points toward their neighbours
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fu = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-15); av = (F2V @ fn)[t].sum(1) - 3 * fn; av /= np.maximum(np.linalg.norm(av, axis=1, keepdims=True), 1e-15); bad = (fu * av).sum(1) < -.1
        if it == 0: print('folded', int(bad.sum()), end=' ')
        if not bad.any(): break
        k_ = np.zeros(len(v)); k_[t[bad].ravel()] = .6; v = v * (1 - k_[:, None]) + (L @ v) * k_[:, None]
    print('-> left', int(bad.sum()))
    m3 = bpy.data.meshes.new('u'); m3.from_pydata(v.tolist(), [], t.tolist()); o3 = bpy.data.objects.new('u', m3); bpy.context.collection.objects.link(o3); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o3; o3.select_set(True); m3.uv_layers.new(name='UV')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.0, area_weight=.3, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); m3 = o3.data
    lu = np.zeros(len(m3.loops) * 2, np.float32); m3.uv_layers[0].data.foreach_get('uv', lu); lu = lu.reshape(-1, 2); lv = np.zeros(len(m3.loops), int); m3.loops.foreach_get('vertex_index', lv); _, f1, bk = np.unique(np.c_[lv, np.round(lu * 65536).astype(int)], axis=0, return_index=True, return_inverse=True); vm = lv[f1]; uv = lu[f1].astype(np.float64); uv[:, 1] = 1 - uv[:, 1]; ti_ = bk.reshape(-1, 3); t = lv.reshape(-1, 3)
    import xatlas; at = xatlas.Atlas(); at.add_uv_mesh(uv.astype(np.float32), ti_.astype(np.uint32)); po = xatlas.PackOptions(); po.resolution = size; po.padding = 3; po.bilinear = True; at.generate(xatlas.ChartOptions(), po); m_, ti_, uv = at[0]; vm = vm[m_.astype(int)]; ti_ = ti_.astype(int); uv = uv.astype(np.float64); t = vm[ti_]
    e1, e2 = uv[ti_[:, 1]] - uv[ti_[:, 0]], uv[ti_[:, 2]] - uv[ti_[:, 0]]; print('unwrapped, use', round(float(np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2), 2), 'points', len(vm), round(time.time() - t0), 's', flush=True)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); vn = np.zeros_like(v); np.add.at(vn, t.ravel(), np.repeat(fn, 3, 0)); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-15)
    # paint
    def paint(sz, bags, relief=False):
        ids = np.full((sz, sz), -1, np.int32); X, Nn = v[vm], vn[vm]; UV = uv * sz; per = lambda a: np.linalg.norm(a - np.roll(a, 1, 1), axis=2).max(1); od = np.argsort(-per(UV[ti_]) / np.maximum(per(X[ti_]), 1e-9), kind='stable'); q8 = np.round((UV[ti_] - .5) * 256).astype(np.int32)   # which triangle each dot of the picture belongs to; a rim of one dot round every island
        for k in od.tolist(): cv2.polylines(ids, [q8[k]], True, k, 2, cv2.LINE_8, 8)
        for k in od.tolist(): cv2.fillConvexPoly(ids, q8[k], k, cv2.LINE_8, 8)
        gy, gx = np.nonzero(ids >= 0); f_ = ti_[ids[gy, gx]]; a = UV[f_]; px, py = gx + .5, gy + .5; den = (a[:, 1, 1] - a[:, 2, 1]) * (a[:, 0, 0] - a[:, 2, 0]) + (a[:, 2, 0] - a[:, 1, 0]) * (a[:, 0, 1] - a[:, 2, 1]); den = np.where(np.abs(den) < 1e-7, 1e-7, den)
        l0 = ((a[:, 1, 1] - a[:, 2, 1]) * (px - a[:, 2, 0]) + (a[:, 2, 0] - a[:, 1, 0]) * (py - a[:, 2, 1])) / den; l1 = ((a[:, 2, 1] - a[:, 0, 1]) * (px - a[:, 2, 0]) + (a[:, 0, 0] - a[:, 2, 0]) * (py - a[:, 2, 1])) / den; lw = np.clip(np.stack([l0, l1, 1 - l0 - l1], 1), 0, 1); lw /= np.maximum(lw.sum(1, keepdims=True), 1e-6)
        P = np.full((sz, sz, 3), np.nan, np.float32); Q = np.zeros((sz, sz, 3), np.float32); P[gy, gx] = (lw[..., None] * X[f_]).sum(1); Q[gy, gx] = (lw[..., None] * Nn[f_]).sum(1)
        if relief:
            TT = np.zeros((sz, sz, 3), np.float32); BB = TT.copy(); x3, u3 = X[ti_], uv[ti_]; e1, e2, d1, d2 = x3[:, 1] - x3[:, 0], x3[:, 2] - x3[:, 0], u3[:, 1] - u3[:, 0], u3[:, 2] - u3[:, 0]; D_ = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; D_ = np.where(np.abs(D_) > 1e-16, D_, 1e-16)[:, None]; tt = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / D_ * 1e-3; bb = (e2 * d1[:, :1] - e1 * d2[:, :1]) / D_ * 1e-3; TT[gy, gx] = tt[ids[gy, gx]]; BB[gy, gx] = bb[ids[gy, gx]]
        ok = ~np.isnan(P[..., 0]); pk, qk = P[ok], Q[ok]; I_, W_ = [], []
        for c0 in range(0, len(pk), 200000):   # 20 nearest, the outer ones strongly preferred, the best 8 kept
            p_, n_ = pk[c0:c0 + 200000], qk[c0:c0 + 200000]; d, i = T.query(p_, k=20, workers=-1); nd = (Sn[i] * n_[:, None]).sum(-1); out_ = np.clip(((Sx[i] - p_[:, None]) * n_[:, None]).sum(-1) / h_, -2, 2); w = (np.clip(nd, 0, 1) ** 2 / (d + 3e-4 * S) ** 2 + 1e-9 / (d + 1e-5)) * np.exp(out_ * 2.4); o_ = np.argpartition(-w, 7, axis=1)[:, :8]; I_.append(np.take_along_axis(i, o_, 1)); W_.append(np.take_along_axis(w, o_, 1).astype(np.float32))
        i, w = np.concatenate(I_), np.concatenate(W_); w /= w.sum(1, keepdims=True); res = []; far = np.zeros(len(pk), bool)
        if nm_ == 'nico_tunic':
            sx_ = g.bind[next(k_ for k_ in g.bind if re.search('left_?arm$', k_, 2))] - g.bind[next(k_ for k_ in g.bind if re.search('right_?arm$', k_, 2))]; sx_ = np.eye(3)[np.abs(sx_).argmax()]
            c0_ = (Sc[i].astype(np.float32) * w[..., None]).sum(1); ua = np.zeros(len(pk), bool)
            for sd in ('Left', 'Right'): A_, B_ = [next(x for k_, x in g.bind.items() if re.search(sd + q_ + '$', k_, 2)) for q_ in ('Arm', 'ForeArm')]; d_ = B_ - A_; t_ = ((pk - A_) @ d_) / (d_ @ d_); ua |= (t_ > .3) & (t_ < 1.12) & (np.linalg.norm(pk - A_ - t_[:, None] * d_, axis=1) < .06 * S) & (np.abs((pk - g.head) @ sx_) > .1 * S)
            far = ua & (c0_[:, 0] > c0_[:, 2] * .55); far = far | ua & (cKDTree(pk[far]).query(pk, distance_upper_bound=5 * h_)[0] < 9) if far.any() else far
            if far.any(): gd = np.nonzero(ua & ~far)[0]; fd, fi = cKDTree(pk[gd]).query(pk[far], k=24, workers=-1); fw_ = 1 / (fd + h_) ** 2; fw_ /= fw_.sum(1, keepdims=True); print('arm cleaned', int(far.sum()))
        if (nm_ in CLOSE or nm_ in PROXY) and not hair_:   # where a gap was closed there is nothing to copy from: the skin around it runs in
            far = (np.linalg.norm(Sx[i] - pk[:, None], axis=2) * w).sum(1) > 1.7 * h_; c0_ = (Sc[i].astype(np.float32) * w[..., None]).sum(1); y_ = (pk @ g.up - (V @ g.up).min()) / S; hv_ = cv2.cvtColor(np.clip(c0_, 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(int); far |= (nm_ == 'shanti_street') & (y_ > .5) & (((hv_[:, 0] > 160) & (hv_[:, 1] > 25)) | ((hv_[:, 0] < 4) & (hv_[:, 1] > 60) & (hv_[:, 1] < 185))); far |= (nm_ == 'malachai_martial') & (y_ > .75) & (np.abs((pk - g.head) @ np.cross(g.up, g.fwd)) < .17 * S) & ~((c0_[:, 2] > 1.38 * c0_[:, 1]) & (c0_[:, 1] > 1.3 * c0_[:, 0]) & (c0_[:, 2] > 66)); gd = np.nonzero(~far)[0]; gd = gd[rng.random(len(gd)) < .25]; fd, fi = cKDTree(pk[gd]).query(pk[far], k=32, workers=-1); fw_ = 1 / (fd + h_) ** 2; fw_ /= fw_.sum(1, keepdims=True); print('run in', int(far.sum()))
        if relief:
            nq = Q[ok]; nq /= np.maximum(np.linalg.norm(nq, axis=1, keepdims=True), 1e-9); r_ = (Sr[i] * w[..., None]).sum(1); r_ /= np.maximum(np.linalg.norm(r_, axis=1, keepdims=True), 1e-9); f3 = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12); t3 = TT[ok]; b3 = BB[ok]; t3 = f3(t3 - nq * (t3 * nq).sum(1, keepdims=True)); b3 = f3(b3 - nq * (b3 * nq).sum(1, keepdims=True))
            z = np.maximum((r_ * nq).sum(1), .35); m_ = np.stack([(r_ * t3).sum(1), -(r_ * b3).sum(1), z], 1); cc = (Sc[i].astype(np.float32) * w[..., None]).sum(1); skin = (cc[:, 2] > cc[:, 1] * 1.25) & (cc[:, 1] > cc[:, 0] * 1.1) & ((Sm[i][..., 0] * w).sum(1) < 90); m_[skin, :2] *= .25; m_[far, :2] = 0; m_ = f3(m_); im = np.full((sz, sz, 3), (255, 128, 128), np.uint8); im[ok] = np.clip(m_[:, ::-1] * 127.5 + 127.5, 0, 255); return [im]
        for B in bags:
            im = np.zeros((sz, sz, 3), np.uint8); cv_ = (B[i].astype(np.float32) * w[..., None]).sum(1)
            if far.any(): cv_[far] = (cv_[gd][fi] * fw_[..., None]).sum(1)
            if nm_ in BACK and B is Sc: k_ = far & ((pk - g.head) @ g.up < -.03 * S); cv_[k_] = cv_[k_] * .12 + np.array(BACK[nm_], np.float32) * .88
            if nm_ in SCALP and B is Sc and nm_ in PROXY: u3_ = pk - g.head; top_ = np.clip(((u3_ @ g.up) / S - .035 + np.clip(-(u3_ @ g.fwd) / S, -.03, .05) * 1.2) / .02, 0, 1) * far; cv_ = cv_ * (1 - top_[:, None]) + np.array(SCALP[nm_], np.float32) * top_[:, None]
            im[ok] = np.clip(cv_, 0, 255); _, lab_ = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(ok); lut = np.zeros((lab_.max() + 1, 3), np.uint8); lut[lab_[ys, xs]] = im[ys, xs]; res.append(lut[lab_])
        return res
    col, = paint(size, [Sc]); orm, = paint(size // 2, [Sm]); nrm, = paint(size // 2, [], relief=True); print('painted', round(time.time() - t0), 's', flush=True)
    # joint shares
    d, i = cKDTree(V).query(v, k=6, workers=-1); w = 1 / (d + 1e-4 * S) ** 2; w /= w.sum(1, keepdims=True); D = (W[i] * w[..., None]).sum(1); e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),) * 2).tocsr(); G.data[:] = 1; L = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    if fix: D = fix(g, v, D, Sc[T.query(v, k=8, workers=-1)[1]].astype(np.float32).mean(1), S)   # a model's own correction of what belongs to what
    if fix:   # cloth that lay against a leg had grown onto it: the join is cut, so a kick does not drag a web of skirt along
        cl_ = D[:, [k for k, x in enumerate(g.jn) if x.startswith('SM_Cloth')]].sum(1) > .5; lg_ = D[:, [k for k, x in enumerate(g.jn) if re.search('leg|foot|toe', x, 2)]].sum(1) > .5; cut = cl_[t].any(1) & lg_[t].any(1); t, ti_ = t[~cut], ti_[~cut]; e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); G = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),) * 2).tocsr(); G.data[:] = 1; L = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G; D[np.asarray(G.sum(1)).ravel() == 0] *= 1; print('cut', int(cut.sum()), 'triangles between cloth and leg')
    for _ in range(3): D = np.where(np.asarray(L.sum(1)).reshape(-1, 1) > 0, .5 * D + .5 * (L @ D), D)
    out = dict(v=v, t=t, vm=vm, ti=ti_, uv=uv, vn=vn, D=D, col=col, orm=orm, nrm=nrm); write(g, parts, out, dst); print('done', round(os.path.getsize(dst) / 1e6, 1), 'MB', round(time.time() - t0), 's'); return out
def write(g, parts, o, dst):
    j = g.j; bin_ = g.B; out = bytearray(); V, Ac, am = [], [], {}
    def view(d, **k):
        while len(out) % 4: out.append(0)
        V.append(dict(buffer=0, byteOffset=len(out), byteLength=len(d), **k)); out.extend(d); return len(V) - 1
    def acc(a, ty, ct, **k): Ac.append(dict(bufferView=view(np.ascontiguousarray(a).tobytes()), componentType=ct, count=len(a), type=ty, **k)); return len(Ac) - 1
    def keep(i):
        if i not in am:
            x = json.loads(json.dumps(j['accessors'][i]))
            for h in ([x] if 'bufferView' in x else []) + ([x['sparse']['indices'], x['sparse']['values']] if 'sparse' in x else []): v = j['bufferViews'][h['bufferView']]; s = v.get('byteOffset', 0); h['bufferView'] = view(bytes(bin_[s:s + v['byteLength']]), **({'byteStride': v['byteStride']} if 'byteStride' in v else {}))
            am[i] = len(Ac); Ac.append(x)
        return am[i]
    gone = {id(p) for _, p, _, _ in parts}; first = parts[0][1]
    for m in j['meshes']:
        m['primitives'] = [p for p in m['primitives'] if id(p) not in gone or p is first]
        for p in m['primitives']:
            if p is first: continue
            p['attributes'] = {k: keep(i) for k, i in p['attributes'].items()}
            if 'indices' in p: p['indices'] = keep(p['indices'])
            for t in p.get('targets', []):
                for k in t: t[k] = keep(t[k])
    if os.path.basename(dst).startswith('malachai'):   # joints under the names the game's hair and headband solvers know
        ch = {}
        for n in j['nodes']:
            q = re.match(r'SM_Bandana_Tail(\d+)_(\d+)$', n.get('name', '')); r = re.match(r'(SM_Hair_\w+?)_(\d+)$', n.get('name', ''))
            if q: n['name'] = 'SM_Band_Tail%02d_%d' % (int(q[1]), int(q[2]))
            elif r: n['name'] = 'SM_Hair_R%d_%02d' % (ch.setdefault(r[1], len(ch) + 1), int(r[2]))
    vm = o['vm']; X = o['v'][vm].astype(np.float32); D = o['D'][vm]; jt = np.argsort(-D, 1)[:, :4]; w = np.take_along_axis(D, jt, 1); w /= w.sum(1, keepdims=True); jt = np.where(w > 0, jt, 0)
    first['attributes'] = dict(POSITION=acc(X, 'VEC3', 5126, min=X.min(0).tolist(), max=X.max(0).tolist()), NORMAL=acc(o['vn'][vm].astype(np.float32), 'VEC3', 5126), TEXCOORD_0=acc(o['uv'].astype(np.float32), 'VEC2', 5126), JOINTS_0=acc(jt.astype(np.uint16), 'VEC4', 5123), WEIGHTS_0=acc(w.astype(np.float32), 'VEC4', 5126)); first['indices'] = acc(o['ti'].astype(np.uint32).ravel(), 'SCALAR', 5125); first.pop('extras', None)
    for sk in j['skins']: sk['inverseBindMatrices'] = keep(sk['inverseBindMatrices'])
    j.pop('animations', None); ims = []
    def addim(a, q, name): ims.append(dict(name=name, mimeType='image/jpeg', bufferView=view(cv2.imencode('.jpg', a, [1, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()))); j['textures'].append({'source': -len(ims)} | ({'sampler': 0} if j.get('samplers') else {})); return len(j['textures']) - 1
    old = json.loads(json.dumps(j['textures'])); a, b = addim(o['col'], 92, 'CW_Body'), addim(o['orm'], 88, 'CW_BodyShine'); nt = addim(o['nrm'], 90, 'CW_BodyRelief'); j['materials'].append(dict(name='CW_Body', doubleSided=re.sub('_(body|hair)$', '', os.path.basename(dst)[:-4]) in FIX, normalTexture={'index': nt}, pbrMetallicRoughness=dict(baseColorTexture={'index': a}, metallicRoughnessTexture={'index': b}, metallicFactor=1, roughnessFactor=1))); first['material'] = len(j['materials']) - 1
    # empty meshes, unused materials' pictures
    use = {p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p}; tx = set()
    def refs(d):
        if isinstance(d, dict):
            for k, v in d.items():
                if k.endswith('Texture') and isinstance(v, dict): tx.add(v['index'])
                refs(v)
    for k in use: refs(j['materials'][k])
    newim = []; mp = {}
    for k, t in enumerate(j['textures']):
        s = t.get('source', 0)
        if k not in tx: t['source'] = 0; continue
        if s < 0: mp[('n', s)] = mp.get(('n', s), len(newim)); newim.append(ims[-s - 1]); t['source'] = mp[('n', s)]
        else:
            if s not in mp: im = dict(j['images'][s]); v = j['bufferViews'][im['bufferView']]; q = v.get('byteOffset', 0); im['bufferView'] = view(bytes(bin_[q:q + v['byteLength']])); mp[s] = len(newim); newim.append(im)
            t['source'] = mp[s]
    j['images'] = newim; dead = [k for k, m in enumerate(j['meshes']) if not m['primitives']]; rm = {k: i for i, k in enumerate(k for k in range(len(j['meshes'])) if k not in dead)}
    for n in j['nodes']:
        if 'mesh' in n:
            if n['mesh'] in dead: n.pop('mesh'); n.pop('skin', None)
            else: n['mesh'] = rm[n['mesh']]
    j['meshes'] = [m for m in j['meshes'] if m['primitives']]
    while len(out) % 4: out.append(0)
    j['accessors'], j['bufferViews'], j['buffers'] = Ac, V, [{'byteLength': len(out)}]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + out)
def legs(cloth_hue, top=.42, every=False):   # shins, boots and bare thighs that were tied to the skirt go back to the legs; cloth_hue(h, s, v) says what is skirt
    def f(g, v, D, col, S):
        h = cv2.cvtColor(np.clip(col, 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(int); isc = cloth_hue(h[:, 0], h[:, 1], h[:, 2]); bare = (not every) & (h[:, 0] >= 4) & (h[:, 0] <= 16) & (h[:, 1] > 80) & (h[:, 1] < 200) & (h[:, 2] > 60); cl = [k for k, x in enumerate(g.jn) if x.startswith('SM_Cloth')]; J = {x.replace('mixamorig', '').strip(':_'): k for k, x in enumerate(g.jn)}; B = {k.replace('mixamorig', '').strip(':_'): x for k, x in g.bind.items()}
        y = (v @ g.up); y = (y - y.min()) / S; todo = (~isc) & ((y < top) | (bare & (y < .56))) & (every | (D[:, cl].sum(1) > .02)); n = 0; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
        Q = [np.array([B[s_ + p] for p in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]) for s_ in ('Left', 'Right')]
        def far(P, A, C): d = C - A; t = np.clip(((P - A) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - A - t[:, None] * d, axis=1)
        dist = np.array([np.minimum(np.minimum(far(v, q[0], q[1]), far(v, q[1], q[2])), far(v, q[2], q[3])) for q in Q]); side = dist.argmin(0); todo &= dist.min(0) < np.where(bare, .1, .085) * S
        for k, (s_, q) in enumerate(zip(('Left', 'Right'), Q)):
            m = np.nonzero(todo & (side == k))[0]; kn, an = q[1] @ g.up, q[2] @ g.up; z = v[m] @ g.up; a = st(kn - .025 * S, kn + .025 * S, z); b = 1 - st(an - .015 * S, an + .02 * S, z); W = np.zeros((len(m), D.shape[1])); W[:, J[s_ + 'UpLeg']] = a; W[:, J[s_ + 'Leg']] = (1 - a) * (1 - b); W[:, J[s_ + 'Foot']] = (1 - a) * b; k_ = st(top - .1, top, y[m])[:, None] if every else 0; D[m] = W * (1 - k_) + D[m] * k_; n += len(m)
        # and skirt that was tied to a shin goes back to the nearest skirt joint
        m = np.nonzero(isc & (D[:, cl].sum(1) < .5) & (y > .06) & (y < top))[0]; C = np.nonzero(isc & (D[:, cl].sum(1) >= .5))[0]
        if len(m) and len(C): D[m] = D[C[cKDTree(v[C]).query(v[m])[1]]]
        print('legs: %d points back to the legs, %d back to the skirt' % (n, len(m))); return D
    return f
FIX = {'vasta': legs(lambda h, s, v: (h > 122) & (h < 160) & (s > 95) & (v > 45), top=.5, every=True), 'baburu_new': legs(lambda h, s, v: ((h > 165) | (h < 5)) & (s > 120))}
if __name__ == '__main__': a = sys.argv; a[4:4] = ['.0024'] if len(a) == 4 else []; main(a[1], a[2], int(a[3]) if len(a) > 3 else 46000, float(a[4]) if len(a) > 4 else .0024, art=a[5] if len(a) > 5 else None, fix=None if a[2].endswith('_hair.glb') else FIX.get(re.sub('_body$', '', os.path.basename(a[2])[:-4])))
