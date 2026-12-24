#!/usr/bin/env python3
"""Hand-painted faces (Amber, Dec 23-24 2026: Tenganisha's eyes "need to look more like eyes", his eyebrows "more normal", "touch up Shinichi's face too").
The face is painted on a flat front view, from Aaron's manga (Tenganisha, ch. 13) and the character art (Shinichi). The 3D generator spared a whole face a
few dozen pixels, so its triangles get a sharp patch of their own below the old texture. Only the face surface: never the hair in front of it.
paint_face.py tenganisha|shinichi in.glb out.glb"""
import sys, json, struct, numpy as np, cv2
who, SRC, DST = sys.argv[1:4]
CFG = {
  # view: model point -> flat view (7500 px a unit) | eyes: half distance, corners, lids | face: repaint the whole face, else only round the eyes
  'tenganisha': dict(ax=(0, 1, 2, 1), top=.94, cx=447, cy=527, box=(192, 702, 372, 640), ic=166, a=(84, 13), b=(240, -5), up=((98, -28), (198, -36)), lo=((236, 50), (138, 46)), iris=((34, 17, 8), (150, 78, 20), (232, 146, 42)), r=34,
    brow=((54, -27), (104, -44), (190, -84), (256, -88)), bw=(5, 16, 13, 1.5), lash=(2, 6, 9, 4), face=0, black=66, hz=.0045),
  'shinichi': dict(ax=(0, 2, 1, -1), top=.9446, cx=438, cy=527, box=(170, 706, 330, 985), ic=166, a=(86, 14), b=(240, -5), up=((100, -33), (200, -38)), lo=((236, 54), (138, 49)), iris=((30, 19, 14), (98, 66, 46), (168, 122, 88)), r=36,
    brow=((54, -29), (104, -47), (190, -90), (258, -96)), bw=(9, 21, 17, 2), lash=(3, 9, 13, 5), face=1, black=62, hz=.0045, skin=(232, 186, 158), eyeflat=.3, nose=.72) }[who]
b = open(SRC, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
def raw(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt().itemsize
    return np.ndarray((a['count'], c), dt, B, o, (st, dt().itemsize)).copy()
def blob(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return B[o:o + v['byteLength']]
p = j['meshes'][0]['primitives'][0]; P = raw(p['attributes']['POSITION']); U = raw(p['attributes']['TEXCOORD_0']); T = raw(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
ax = CFG['ax']; S = 7500.; X = (P[:, ax[0]] + .06) * S; Y = (CFG['top'] - P[:, ax[1]]) * S; Z = P[:, ax[2]] * ax[3]; CX, CY = CFG['cx'], CFG['cy']; bx0, bx1, by0, by1 = CFG['box']
# ---- the face surface: a smooth sheet through the skin, so hair in front of it is told apart by how far out it stands
mat = j['materials'][p['material']]; src = lambda t: j['textures'][t['index']]['source']; imgs = [cv2.imdecode(np.frombuffer(blob(i), np.uint8), 1) for i in range(len(j['images']))]; iC = src(mat['pbrMetallicRoughness']['baseColorTexture']); iE = src(mat['emissiveTexture']) if 'emissiveTexture' in mat else -1; iN = src(mat['normalTexture']); tex = imgs[iC]; H = tex.shape[0]
tri = np.array([[X[t].min(), X[t].max(), Y[t].min(), Y[t].max()] for t in T]); zc = Z[T].mean(1); c = U[T].mean(1); col = tex[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * H).astype(int), 0, H - 1)].astype(int); peach = (col[:, 2] > 135) & (col[:, 2] - col[:, 0] > 30)
wide = (tri[:, 1] > 150) & (tri[:, 0] < 750) & (tri[:, 3] > 420) & (tri[:, 2] < 720) & (zc > 0); skin = wide & peach; M = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, np.abs(x)], -1); cx = lambda a: (a - CX) / 200; cy = lambda a: (a - CY) / 200
xm, ym = X[T].mean(1), Y[T].mean(1); w = np.linalg.lstsq(M(cx(xm[skin]), cy(ym[skin])), zc[skin], rcond=None)[0]; dz = zc - M(cx(xm), cy(ym)) @ w
V1, V2 = [np.stack([X[T[:, k]] - X[T[:, 0]], -(Y[T[:, k]] - Y[T[:, 0]]), (Z[T[:, k]] - Z[T[:, 0]]) * S], 1) for k in (1, 2)]; nz = np.cross(V1, V2); nz = nz[:, 2] / np.maximum(np.linalg.norm(nz, axis=1), 1e-12)
reg = (tri[:, 1] > bx0) & (tri[:, 0] < bx1) & (tri[:, 3] > by0) & (tri[:, 2] < by1) & (zc > 0)
# hair or face: hair is evenly near-black over the whole triangle (brows, lashes and smudges are brown and uneven) and never lies behind the skin
rng = np.random.default_rng(1).dirichlet((1, 1, 1), 24); ps = np.einsum('kc,ncd->nkd', rng, U[T]); cs = tex[np.clip((ps[..., 1] * H).astype(int), 0, H - 1), np.clip((ps[..., 0] * H).astype(int), 0, H - 1)].astype(int)
black = ((cs.max(-1) < CFG['black']) & (np.abs(cs[..., 2] - cs[..., 0]) < 16)).mean(1); inbox = (np.abs(np.abs(xm - CX) - CFG['ic']) < 92) & (ym > CY - 100) & (ym < CY + 48)
hair = (black > .6) & np.where(inbox, dz > CFG['hz'], dz > -.004); sel = reg & ~hair & (np.abs(dz) < (.034 if CFG['face'] else .011)) & (nz > (-.75 if not CFG['face'] else .1)) | (reg & ~hair & inbox & (np.abs(dz) < .016) & (nz > -.8)); sel &= (ym > CY - 175) | ((black < .3) & (ym > CY - 260))
if CFG['face']: md = np.median(cs, 1); sel |= reg & (ym > CY + 240) & (np.abs(xm - CX) < 200) & (nz > -.2) & (np.abs(dz) < .06) & (md[:, 2] - md[:, 0] > 16) & (md.min(1) < 170)   # under the chin, where the sheet runs off
# a small black piece with face on two sides of it is a piece of old brow or shadow, not hair
_, wv = np.unique(np.round(P * 2e5).astype(np.int64), axis=0, return_inverse=True); wv = wv.ravel()[T]; ed = {}
for k in np.nonzero(reg)[0]:
    for a, e in ((0, 1), (1, 2), (2, 0)): ed.setdefault(tuple(sorted((wv[k, a], wv[k, e]))), []).append(k)
area = np.abs(V1[:, 0] * V2[:, 1] - V1[:, 1] * V2[:, 0]) / 2
for _ in range(4):
    cnt = np.zeros(len(T), int)
    for L in ed.values():
        for k in L: cnt[k] += any(sel[m] for m in L if m != k)
    add_ = reg & ~sel & (cnt >= 2) & (dz < .012) & (area < np.where(black < .9, 2200, 1500)) & (ym > CY - 150); sel |= add_; print('joined', add_.sum())
if not CFG['face']: sel &= (tri[:, 3] < 720) & (tri[:, 2] > 280)
N0 = raw(p['attributes']['NORMAL']); P1, N1 = P.copy(), N0.copy()
if CFG['face']:   # Amber: "he looks sickly, like Randall from Recess". The model has bags under the eyes and a long pointed nose: both are pressed toward a smooth face, and the light falls on it evenly
    vs = np.zeros(wv.max() + 1, bool); vs[np.unique(wv[sel])] = True; ot = np.unique(wv[~sel & (zc > 0)]); vs[ot] = False; vid = np.zeros(len(P), int); vid[T.ravel()] = wv.ravel(); mv = vs[vid]; fv = np.zeros(len(P), bool); fv[T[sel].ravel()] = True
    lx, ly = X - CX, Y - CY; sh = M(lx / 200, ly / 200) @ w; d = Z - sh; bell = lambda x, a: np.exp(-(x / a) ** 2)
    ke = np.clip(1.5 * np.maximum(bell(np.abs(lx) - CFG['ic'], 100) * bell(ly - 4, 62), 0), 0, 1) * (1 - CFG['eyeflat']); kn = bell(lx, 62) * np.clip((ly - 40) / 90, 0, 1) * np.clip((262 - ly) / 30, 0, 1) * (1 - CFG['nose'])
    nd = np.where(mv, d * (1 - ke) - np.maximum(d, 0) * kn, d); print('moved', int((np.abs(nd - d) > 1e-5).sum()), 'most', np.abs(nd - d).max().round(4)); P1[:, ax[2]] = P[:, ax[2]] + (nd - d) * ax[3]
    e = 1e-3; g = np.zeros((len(P), 3)); g[:, ax[0]] = -(M(lx / 200 + e, ly / 200) @ w - M(lx / 200 - e, ly / 200) @ w) / (2 * e) * S / 200; g[:, ax[1]] = (M(lx / 200, ly / 200 + e) @ w - M(lx / 200, ly / 200 - e) @ w) / (2 * e) * S / 200; g[:, ax[2]] = ax[3]; g /= np.linalg.norm(g, axis=1, keepdims=True)
    kk = np.where(fv, np.clip(.62 + .33 * np.maximum(ke > .15, np.clip((CY + 230 - Y) / 80, 0, 1)) - .45 * bell(lx, 70) * bell(ly - 170, 90), 0, .95) * np.clip((CY + 400 - Y) / 60, 0, 1), 0)[:, None]; N1 = N0 * (1 - kk) + g * kk; N1 = (N1 / np.maximum(np.linalg.norm(N1, axis=1, keepdims=True), 1e-9)).astype(np.float32)
fold = np.zeros(len(T), bool)
if CFG['face']:
    lay = ~sel & ~hair & (zc > 0) & (np.abs(np.abs(xm - CX) - CFG['ic']) < 118) & (ym > CY - 70) & (ym < CY + 90) & (np.abs(dz) < .022); part = ~sel & hair & (np.abs(xm - CX) < 290) & (ym > CY - 60) & (ym < CY + 90) & (dz < CFG['hz']) & (area < 900); fold = lay | part; print('old layers folded away', int(lay.sum()), int(part.sum())); T_ = T[fold]; P1[T_[:, 1]] = P1[T_[:, 0]]; P1[T_[:, 2]] = P1[T_[:, 0]]
ST = T[sel]; ST = ST[np.argsort(Z[ST].mean(1))]; F = 2; x0, x1, y0, y1 = int(X[ST].min()) - 3, int(X[ST].max()) + 4, int(Y[ST].min()) - 3, int(Y[ST].max()) + 4; pw, ph = (x1 - x0) * F, (y1 - y0) * F; add = int(np.ceil((ph + 8) / 64) * 64); NH = H + add; print('triangles', len(ST), 'patch', pw, ph, 'view', (x0, y0), 'texture', H, 'x', NH); assert pw <= H - 8
OX, OY = 4, H + 4; map2 = np.zeros((ph, pw, 2), np.float32); hit = np.zeros((ph, pw), np.uint8)
for t in ST:
    v = np.stack([(X[t] - x0) * F, (Y[t] - y0) * F], 1); a = np.maximum(np.floor(v.min(0)).astype(int) - 1, 0); e = np.ceil(v.max(0)).astype(int) + 1; gx, gy = np.meshgrid(np.arange(a[0], min(e[0], pw)) + .5, np.arange(a[1], min(e[1], ph)) + .5); den = (v[1, 1] - v[2, 1]) * (v[0, 0] - v[2, 0]) + (v[2, 0] - v[1, 0]) * (v[0, 1] - v[2, 1])
    if abs(den) < 1e-9: continue
    l0 = ((v[1, 1] - v[2, 1]) * (gx - v[2, 0]) + (v[2, 0] - v[1, 0]) * (gy - v[2, 1])) / den; l1 = ((v[2, 1] - v[0, 1]) * (gx - v[2, 0]) + (v[0, 0] - v[2, 0]) * (gy - v[2, 1])) / den; l2 = 1 - l0 - l1; m = (l0 >= -.01) & (l1 >= -.01) & (l2 >= -.01); uv = l0[..., None] * U[t[0]] + l1[..., None] * U[t[1]] + l2[..., None] * U[t[2]]; map2[a[1]:e[1], a[0]:e[0]][m] = uv[m]; hit[a[1]:e[1], a[0]:e[0]][m] = 1
lab = cv2.distanceTransformWithLabels(1 - hit, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; yy, xx = np.nonzero(hit); near = np.zeros(lab.max() + 1, int); near[lab[yy, xx]] = np.arange(len(yy)); k = near[lab]; map2 = map2[yy[k], xx[k]]   # the edge colours run on past the edge
SH = None
if CFG['face']:   # a clean sheet of face behind the fringe: the generator left crumpled slivers and gaps round the eyes. Smooth depth, own fine grid, own light; the old slivers go
    ys, ye = CY - 236, CY + 96; zm = np.full((ph, pw), np.nan, np.float32); Zn = P1[:, ax[2]] * ax[3]; res = Zn - M((X - CX) / 200, (Y - CY) / 200) @ w
    for t in ST:
        if nz[np.nonzero((T == t).all(1))[0][0]] < .15: continue
        v = np.round(np.stack([(X[t] - x0) * F, (Y[t] - y0) * F], 1)).astype(np.int32); m = np.zeros((ph, pw), np.uint8); cv2.fillConvexPoly(m, v, 1); A3 = np.c_[np.stack([X[t], Y[t]], 1), np.ones(3)]
        if abs(np.linalg.det(A3)) < 4: continue
        k = np.linalg.solve(A3, res[t]); yy_, xx_ = np.nonzero(m); zm[yy_, xx_] = np.clip(k[0] * (xx_ / F + x0) + k[1] * (yy_ / F + y0) + k[2], res[t].min(), res[t].max())
    ok = np.isfinite(zm).astype(np.float32); z0 = np.nan_to_num(zm); b_ = lambda im, s_: cv2.GaussianBlur(im, (0, 0), s_); fine = b_(z0 * ok, 16 * F) / np.maximum(b_(ok, 16 * F), 1e-4); wide_ = b_(z0 * ok, 60 * F) / np.maximum(b_(ok, 60 * F), 1e-6); a_ = np.clip(b_(ok, 16 * F) / .25, 0, 1); rs = fine * a_ + wide_ * (1 - a_)
    row = lambda y: np.nonzero(ok[int(np.clip((y - y0) * F, 0, ph - 1))])[0]; gyv = np.arange(ys, ye + .1, 6.); ext = []
    for y in gyv: q = row(y); ext.append((q.min() / F + x0, q.max() / F + x0) if len(q) else (np.nan, np.nan))
    ext = np.array(ext); md_ = np.nanmedian(ext, 0); L = np.clip(np.nan_to_num(ext[:, 0], nan=md_[0]), md_[0] - 12, md_[0] + 30); Rr = np.clip(np.nan_to_num(ext[:, 1], nan=md_[1]), md_[1] - 30, md_[1] + 12); kr = np.ones(9) / 9; L = np.convolve(np.pad(L, 4, 'edge'), kr, 'valid') + 4; Rr = np.convolve(np.pad(Rr, 4, 'edge'), kr, 'valid') - 4; print('sheet', md_.round())
    nx = 72; uu = np.linspace(0, 1, nx); GX = L[:, None] * (1 - uu) + Rr[:, None] * uu; GY = np.repeat(gyv[:, None], nx, 1); samp = lambda im: cv2.remap(im.astype(np.float32), ((GX - x0) * F).astype(np.float32), ((GY - y0) * F).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    edge = np.minimum(np.minimum((GX - L[:, None]), (Rr[:, None] - GX)) / 14, np.minimum(GY - ys, ye - GY) / 44).clip(0, 1); GZ0 = (M((GX - CX) / 200, (GY - CY) / 200) @ w) + samp(rs); GZ = GZ0 + .0012 * edge - .0012 * (1 - edge)
    V_ = np.zeros(GX.shape + (3,)); V_[..., ax[0]] = GX / S - .06; V_[..., ax[1]] = CFG['top'] - GY / S; V_[..., ax[2]] = GZ0 * ax[3]
    du, dv = np.gradient(V_, axis=1), np.gradient(V_, axis=0); Nn = np.cross(du, dv); Nn /= np.linalg.norm(Nn, axis=-1, keepdims=True); Nn *= np.sign(Nn[..., ax[2]:ax[2] + 1] * ax[3]); V_[..., ax[2]] = GZ * ax[3]
    e = 1e-3; qx, qy = (GX - CX) / 200, (GY - CY) / 200; gg = np.zeros_like(V_); gg[..., ax[0]] = -(M(qx + e, qy) @ w - M(qx - e, qy) @ w) / (2 * e) * S / 200; gg[..., ax[1]] = (M(qx, qy + e) @ w - M(qx, qy - e) @ w) / (2 * e) * S / 200; gg[..., ax[2]] = ax[3]; gg /= np.linalg.norm(gg, axis=-1, keepdims=True); kn_ = (.4 * edge)[..., None]; Nn = Nn * kn_ + gg * (1 - kn_); Nn /= np.linalg.norm(Nn, axis=-1, keepdims=True)
    q = np.arange(len(gyv) * nx).reshape(-1, nx); qa, qb, qc, qd = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(); gt = np.vstack([np.c_[qa, qc, qb], np.c_[qb, qc, qd]]); V_ = V_.reshape(-1, 3); Nn = Nn.reshape(-1, 3)
    f0 = np.cross(V_[gt[0, 1]] - V_[gt[0, 0]], V_[gt[0, 2]] - V_[gt[0, 0]])
    if f0[ax[2]] * ax[3] < 0: gt = gt[:, ::-1]
    # what the sheet replaces: slivers wholly under it fold away, bigger pieces are tucked behind it
    Li, Ri = np.interp(Y, gyv, L), np.interp(Y, gyv, Rr); ins = (X > Li + 10) & (X < Ri - 10) & (Y > ys + 14) & (Y < ye - 14); flesh = (sel | fold | (reg & ~hair & (np.abs(dz) < .022))) ; par = {}
    def root(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    hk = np.nonzero(hair)[0]
    for k_ in hk: a, b2, c2 = map(root, wv[k_]); par[b2] = a; par[root(wv[k_][2])] = a
    rt = np.array([root(wv[k_][0]) for k_ in hk]); u_, iv, ct = np.unique(rt, return_inverse=True, return_counts=True); small = np.zeros(len(T), bool); small[hk[ct[iv.ravel()] < 14]] = True
    flesh |= (small | (reg & ~hair & (dz < .05)) | (hair & (dz < .003) & (area < 900))) & ins[T].all(1); print('stray bits', int(small.sum()), int((small & ins[T].all(1)).sum())); gone = flesh & ins[T].all(1); T_ = T[gone]; P1[T_[:, 1]] = P1[T_[:, 0]]; P1[T_[:, 2]] = P1[T_[:, 0]]
    tz = M((X - CX) / 200, (Y - CY) / 200) @ w + rs[np.clip(((Y - y0) * F).astype(int), 0, ph - 1), np.clip(((X - x0) * F).astype(int), 0, pw - 1)] - .003; tk = np.zeros(len(P), bool); tk[T[flesh & ~gone].ravel()] = True; tk &= ins; P1[tk, ax[2]] = np.minimum(P1[tk, ax[2]] * ax[3], tz[tk]) * ax[3]
    nv = np.unique(ST); own = np.array([nv[np.argmin((X[nv] - a) ** 2 + (Y[nv] - e_) ** 2)] for a, e_ in zip(GX.ravel(), GY.ravel())]); J0, W0 = raw(p['attributes']['JOINTS_0'])[nv], raw(p['attributes']['WEIGHTS_0'])[nv].astype(np.float64); W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9); nj = int(J0.max()) + 1; DW = np.zeros((len(nv), nj)); [np.add.at(DW, (np.arange(len(nv)), J0[:, k]), W0[:, k]) for k in range(4)]
    print('bones of the face', {j['nodes'][j['skins'][0]['joints'][k]]['name']: float(DW[:, k].mean().round(3)) for k in np.nonzero(DW.mean(0) > .002)[0]}); SW = np.zeros((GX.size, nj)); hj = [k for k, x in enumerate(j['skins'][0]['joints']) if j['nodes'][x]['name'].endswith('Head')][0]
    for i_, (a, e_) in enumerate(zip(GX.ravel(), GY.ravel())): g_ = np.exp(-((X[nv] - a) ** 2 + (Y[nv] - e_) ** 2) / 2 / 30 ** 2) + 1e-12; SW[i_, hj] = 1
    JO = np.argsort(-SW, 1)[:, :4]; WO = np.take_along_axis(SW, JO, 1); WO /= WO.sum(1, keepdims=True); SH = (V_, Nn, gt, own, GX.ravel(), GY.ravel(), JO, WO); print('sheet triangles', len(gt), 'folded', int(gone.sum()), 'tucked', int(tk.sum()))
take = lambda im: cv2.remap(im, map2[..., 0] * im.shape[1] - .5, map2[..., 1] * im.shape[0] - .5, cv2.INTER_LINEAR)
# ---- clean skin first: the good skin there is, spread smoothly over smudges, old brows and old eyes
o = take(tex).astype(np.float32); gx, gy = np.meshgrid(np.arange(pw) / F + x0, np.arange(ph) / F + y0); q8 = o.astype(np.uint8); sk = ((o[..., 2] > 135) & (o[..., 2] - o[..., 0] > 32) & (hit > 0)).astype(np.uint8); sk[(np.abs(np.abs(gx - CX) - CFG['ic']) < 96) & (np.abs(gy - CY) < 56)] = 0; sk = cv2.erode(sk, np.ones((9, 9), np.uint8)).astype(np.float32)
med = np.median(o[sk > 0], 0); f = sk * np.exp(-((o - med) ** 2).sum(-1) / 2 / 45 ** 2); bl = lambda im, s: cv2.GaussianBlur(im, (0, 0), s); s = 34 * F / 2; base = (bl(o * f[..., None], s) + med * .02) / (bl(f, s)[..., None] + .02)
if CFG['face']:
    want = np.array(CFG['skin'][::-1], np.float32); gain = want / med; tf = tex.astype(np.float32); lum = tf.sum(-1, keepdims=True); ch = tf / np.maximum(lum, 1); near_ = np.exp(-(((ch - med / med.sum()) / .03) ** 2).sum(-1)) * np.clip((tf[..., 2] - 70) / 40, 0, 1); near_ = bl(near_.astype(np.float32), 1.2)[..., None]; imgs[iC] = np.clip(tf * (1 + (gain - 1) * near_), 0, 255).astype(np.uint8); print('skin of neck, ears, hands', float((near_ > .5).mean()).__round__(3))
    o = o * gain; base = base * gain; med = want
R = .35 * base + .65 * med if CFG['face'] else base; print('skin', med[::-1].round())
if CFG['face']: wt = np.ones((ph, pw), np.float32)
else: wt = np.clip(np.minimum((612 - gy) / 34, (gy - 350) / 20), 0, 1).astype(np.float32); wt *= 1 - ((o.max(-1) < 60) & (gy < CY - 118)).astype(np.float32)   # the shadow of the fringe at the hairline stays
A = np.zeros((ph, pw), np.float32); A[:] = wt; R = o * (1 - wt[..., None]) + R * wt[..., None]; G = np.zeros((ph, pw), np.float32)
# ---- the drawing (2x of the flat view, antialiased)
K = 4
def bez(P0, P1, P2, P3, n=60): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 3 * np.array(P0) + 3 * (1 - t) ** 2 * t * np.array(P1) + 3 * (1 - t) * t * t * np.array(P2) + t ** 3 * np.array(P3)
def poly(pts, blur=0): m = np.zeros((ph * 2, pw * 2), np.uint8); cv2.fillPoly(m, [np.round((np.array(pts) - [x0, y0]) * F * 2 * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.resize(m, (pw, ph), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return bl(m, blur * F) if blur else m
def disc(c, rx, ry): a = np.linspace(0, 2 * np.pi, 80); return poly(np.stack([c[0] + rx * np.cos(a), c[1] + ry * np.sin(a)], 1))
def put(m, col, a=1.):
    global R; m = (m * a)[..., None]; R = R * (1 - m) + np.array(col[::-1], np.float32) * m; np.maximum(A, m[..., 0], out=A)
def tint(m, k):   # darker skin, not grey paint
    global R; m = m[..., None]; R = R * (1 - m) + R * np.array(k[::-1], np.float32) * m
def stroke(L, wd, off=0): th = np.interp(np.linspace(0, 1, len(L)), np.linspace(0, 1, len(wd)), wd)[:, None]; d = np.gradient(L, axis=0); nn = np.stack([d[:, 1], -d[:, 0]], 1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); nn *= np.sign(-nn[:, 1:2] + 1e-9); return np.vstack([L + nn * th * (.5 + off), (L - nn * th * (.5 - off))[::-1]])
LINE = (24, 15, 15)
# Traced point by point from Aaron's character art (Amber, Dec 24 2026: "Their eye shapes are right there bro... in the reference pics"). Points are pixels of an
# enlarged crop of the drawing: x measured from the middle of the face outward, y down. k turns them into the flat view. Do not reshape these by taste.
TRACE = {
  'shinichi': dict(k=.386, y=390,   # Shinichi_Front.png, crop (350,205) 14x, his left eye
    top=((280, 432), (315, 392), (355, 356), (430, 349), (520, 349), (632, 351)), low=((632, 351), (596, 408), (545, 455), (485, 484), (425, 491), (355, 482), (300, 455), (280, 432)),
    lid=((196, 448), (240, 412), (300, 372), (365, 341), (450, 331), (560, 329), (650, 330), (708, 324)), lidw=(4, 22, 32, 36, 38, 40, 36, 8),
    under=((688, 336), (640, 402), (582, 456), (520, 489), (450, 503), (385, 499), (338, 489)), underw=(26, 42, 28, 18, 14, 10, 2),
    fold=((205, 408), (290, 340), (390, 293), (500, 275), (620, 270)), foldw=(3, 7, 9, 9, 3), brow=((178, 342), (290, 288), (410, 237), (535, 196), (650, 163)), browh=(14, 54, 46, 30, 6), iris=(432, 392, 90), pupil=(434, 372, 27)),
  'tenganisha': dict(k=.42, y=330,   # Tenganisha_Front.png, crop (330,175) 13x, his right eye
    top=((255, 385), (302, 346), (372, 330), (490, 314), (612, 294)), low=((612, 294), (592, 334), (542, 384), (490, 410), (420, 421), (350, 412), (255, 388)),
    lid=((150, 345), (235, 330), (330, 306), (430, 285), (540, 272), (640, 262), (672, 256)), lidw=(14, 50, 58, 60, 58, 50, 22),
    under=((676, 296), (624, 376), (548, 428), (470, 446), (390, 445), (300, 424), (205, 398)), underw=(28, 36, 32, 30, 30, 26, 6),
    fold=((250, 512), (292, 508), (342, 512)), foldw=(3, 12, 3), brow=((160, 302), (270, 246), (400, 190), (520, 148), (612, 112)), browh=(16, 58, 58, 48, 8), iris=(395, 312, 104), pupil=(398, 330, 34)) }[who]
def chaik(L, n=4):
    L = np.array(L, float)
    for _ in range(n): a_, b_ = L[:-1], L[1:]; mid = np.empty((2 * len(a_), 2)); mid[::2] = .75 * a_ + .25 * b_; mid[1::2] = .25 * a_ + .75 * b_; L = np.vstack([L[:1], mid[1:-1], L[-1:]])
    return L
def resamp(L, n=90): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, L[:, 0]), np.interp(t, d, L[:, 1])], 1)
def widths(L0, wd, n=90): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(L0, float), axis=0), axis=1))]; return np.interp(np.linspace(0, d[-1], n), d, wd)
for s in (1, -1):
    k_, y_ = TRACE['k'], TRACE['y']; q = lambda L: np.array(L, float) * [s * k_, k_] + [CX, CY - y_ * k_]; lc = np.array(TRACE['iris'][:2]) * [1, 0] + [0, np.array(TRACE['top'])[:, 1].min()]; line = lambda nm, wn: stroke(q(resamp(chaik(TRACE[nm]))), widths(TRACE[nm], np.array(TRACE[wn]) * k_))
    eye = poly(np.vstack([q(chaik(TRACE['top'])), q(chaik((np.array(TRACE['low'], float) - lc) * 1.13 + lc))])); I = CFG['iris']; ix, iy = q([TRACE['iris'][:2]])[0]; r = TRACE['iris'][2] * k_; px_, py_ = q([TRACE['pupil'][:2]])[0]; pr = TRACE['pupil'][2] * k_
    put(eye, (240, 237, 233)); put(eye * poly(q(np.vstack([np.array(TRACE['top'], float) - [0, 20], (np.array(TRACE['top'], float) + [0, 26])[::-1]])), 1.5), (150, 138, 140), .5)   # the lid's shade on the white
    put(eye * disc((ix, iy), r, r), (14, 9, 8)); put(eye * disc((ix, iy), r * .8, r * .8), I[1]); put(eye * disc((ix, iy + r * .42), r * .56, r * .4), I[2], .8); put(eye * poly([(ix - r, iy - r), (ix + r, iy - r), (ix + r, iy - r * .12), (ix - r, iy - r * .12)], 3), (16, 10, 9), .8); put(eye * disc((px_, py_), pr, pr), (6, 4, 4)); put(eye * disc((ix - r * .34, iy + r * .02), r * .13, r * .13), (255, 255, 255), .9); G = np.maximum(G, eye)
    if who == 'tenganisha': tint(poly(q([(180, 400), (330, 450), (345, 505), (250, 512), (185, 470)]), 8) * .45, (.74, .64, .62))   # the tired hollow at the inner corner
    put(poly(line('fold', 'foldw'), .4), (62, 36, 30), .85); put(poly(line('under', 'underw')), LINE); put(poly(line('lid', 'lidw')), LINE); put(poly(line('brow', 'browh'), .4), (18, 13, 14))
if CFG['face']:
    c = lambda x, y: (CX + x, CY + y)
    for x in (1, -1): put(poly(np.stack([CX + x * 176 + 78 * np.cos(np.linspace(0, 6.28, 40)), CY + 112 + 46 * np.sin(np.linspace(0, 6.28, 40))], 1), 26), (236, 158, 134), .2)   # blood in the cheeks
    tint(poly([c(2, 70), c(12, 130), c(22, 188), c(24, 206), c(4, 206), c(4, 150)], 5) * .5, (.8, .67, .62)); tint(poly([c(-22, 208), c(22, 208), c(12, 222), c(-12, 222)], 4) * .5, (.72, .56, .52))
    for x in (1, -1): put(poly(stroke(bez(c(x * 8, 209), c(x * 12, 205), c(x * 17, 205), c(x * 21, 208)), (1, 4, 3.4, 1)), .5), (92, 52, 46), .8)
    m = bez(c(-83, 303), c(-34, 295), c(34, 295), c(83, 303)); tint(poly(np.vstack([m, bez(c(52, 306), c(24, 317), c(-24, 317), c(-52, 306))]), 3) * .45, (.95, .74, .7)); put(poly(stroke(m, (2, 6.5, 6, 6.5, 2)), .3), (56, 28, 26), .95); put(poly(stroke(bez(c(-26, 330), c(-10, 334), c(10, 334), c(26, 330)), (1, 5, 1)), 1.6), (120, 76, 62), .7)
# ---- into the textures
new = {}
for i, im in enumerate(imgs):
    s = im.shape[0] / H; big = np.zeros((int(NH * s), im.shape[1], 3), np.uint8); big[:im.shape[0]] = im; r = take(im).astype(np.float32); al = A[..., None]
    if i == iC: r = R
    elif i == iE: r = r * (1 - al) + R * .5 * G[..., None] * al   # a little light of their own: whites stay white under his hair
    elif i == iN: r = r * (1 - al) + np.array([255, 128, 128], np.float32) * al
    else: r = r * (1 - al) + np.array([0, 165, 255], np.float32) * al   # skin: not metal, not wet
    r = np.clip(r, 0, 255).astype(np.uint8); r = cv2.resize(r, None, fx=s, fy=s) if s != 1 else r; big[int(OY * s):int(OY * s) + r.shape[0], int(OX * s):int(OX * s) + r.shape[1]] = r; new[i] = cv2.imencode('.jpg', big, [1, 93])[1].tobytes()
# ---- those triangles get their own corners, pointing at the patch; everything else keeps its place in the taller texture
NU = U.copy(); NU[:, 1] *= H / NH; PU = lambda v: np.stack([(OX + (X[v] - x0) * F) / H, (OY + (Y[v] - y0) * F) / NH], 1).astype(np.float32); extra = {}
if 'indices' in p:
    old = np.unique(ST); rn = {v: len(P) + k for k, v in enumerate(old)}; key = {tuple(t) for t in ST}; T2 = np.array([[rn[v] for v in t] if tuple(t) in key else t for t in T]); assert T2.max() < 65535
    for nm, i in p['attributes'].items(): D = raw(i); extra[i] = np.vstack([NU, PU(old)]).astype(np.float32) if nm == 'TEXCOORD_0' else np.vstack([D, D[old]])
    extra[p['indices']] = T2.reshape(-1, 1).astype(raw(p['indices']).dtype)
else: v = ST.ravel(); NU[v] = PU(v); extra[p['attributes']['TEXCOORD_0']] = NU.astype(np.float32); extra[p['attributes']['POSITION']] = P1.astype(np.float32); extra[p['attributes']['NORMAL']] = N1.astype(np.float32)
if SH:
    J1, W1 = raw(p['attributes']['JOINTS_0']), raw(p['attributes']['WEIGHTS_0']); dv_ = Z - M((X - CX) / 200, (Y - CY) / 200) @ w; hw = np.clip((CY + 600 - Y) / 260, 0, 1) * np.clip((dv_ + .07) / .045, 0, 1) * (Z > -.02) * (np.abs(X - CX) < 420) * (Y > CY - 420)
    for v in np.nonzero(hw > 0)[0]:
        d_ = {}; [d_.__setitem__(int(a), d_.get(int(a), 0) + float(e_) * (1 - hw[v])) for a, e_ in zip(J1[v], W1[v])]; d_[hj] = d_.get(hj, 0) + hw[v]; q = sorted(d_.items(), key=lambda t: -t[1])[:4]; q += [(0, 0.)] * (4 - len(q)); t_ = sum(x[1] for x in q); J1[v] = [x[0] for x in q]; W1[v] = [x[1] / t_ for x in q]
    extra[p['attributes']['JOINTS_0']], extra[p['attributes']['WEIGHTS_0']] = J1, W1
    assert 'indices' not in p; V_, Nn, gt, own, sx, sy, JO, WO = SH; assert raw(p['attributes']['WEIGHTS_0']).dtype == np.float32; f_ = gt.ravel(); uvs = np.stack([(OX + (sx - x0) * F) / H, (OY + (sy - y0) * F) / NH], 1)
    for nm, i in p['attributes'].items(): D = extra.get(i); D = raw(i) if D is None else D; extra[i] = np.vstack([D, {'POSITION': V_, 'NORMAL': Nn, 'TEXCOORD_0': uvs, 'JOINTS_0': JO, 'WEIGHTS_0': WO}[nm][f_] if nm in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0') else D[own[f_]]]).astype(D.dtype)
out = bytearray(); by = {j['images'][i]['bufferView']: d for i, d in new.items()}; keepv = {a['bufferView'] for k, a in enumerate(j['accessors']) if k not in extra} | {im['bufferView'] for im in j['images']}
for k, v in enumerate(j['bufferViews']):
    o = v.get('byteOffset', 0); d = by.get(k, B[o:o + v['byteLength']] if k in keepv else b'\0\0\0\0'); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    if k not in keepv: v.pop('byteStride', None)
for i in new: j['images'][i]['mimeType'] = 'image/jpeg'
for i, D in extra.items():
    out += b'\0' * (-len(out) % 4); a = j['accessors'][i]; d = D.tobytes(); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), 'target': 34963 if i == p.get('indices') else 34962}); a['bufferView'] = len(j['bufferViews']) - 1; a.pop('byteOffset', None); a['count'] = len(D); out += d
    if 'min' in a and i == p['attributes']['TEXCOORD_0']: a['min'], a['max'] = D.min(0).tolist(), D.max(0).tolist()
out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
open(DST, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(out)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', DST, 28 + len(J) + len(out)); 
V = np.full((700, 700, 3), 60, np.uint8); od = np.argsort(zc)
for t in od[(zc[od] > 0) & (tri[od, 1] > 90) & (tri[od, 0] < 790) & (nz[od] > 0)]:
    q = np.round((np.stack([X[T[t]], Y[T[t]]], 1) - [90, 300])).astype(np.int32); cv2.fillPoly(V, [q], [int(x) for x in (np.array([60, 170, 60]) if sel[t] else np.array([170, 60, 60]) if hair[t] else np.array([60, 60, 230])) * (.6 + .4 * abs(nz[t]))])
cv2.imwrite(f'/tmp/sel_{who}.png', V); cv2.imwrite(f'/tmp/patch_{who}.jpg', np.clip(R, 0, 255).astype(np.uint8))
