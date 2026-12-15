"""Semuda connected-shoulder model: rebuild the surface that was hidden under her hair (nape, bare upper back, seat).

What it does to the file
  * body mesh: removes loose pieces, hair-coloured leftovers on the back, and junk standing in the openings (indices only)
  * the old 'Semuda_Rebuilt_Hidden_Posterior_Fabric' piece (a blob inside the torso) is replaced by a new surface that
    sits just under the level of the surrounding skin / garment, carries the weights of the surface next to it, and is
    coloured from clean skin and the garment colour around each opening
  * hair-coloured stains baked into the rear of the body picture are painted over from the clean colours beside them
Nothing else is touched: face, hair meshes, joints, weights of the body, the two cloth shape keys, materials.

usage: python3 -I semuda_rear_fix.py build <in.glb> <out.glb> <debug_prefix>"""
import sys, io, json, colorsys, numpy as np
sys.path.insert(0, '/home/claude/tools')
from sleeve_lib import *
from PIL import Image
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

ZMIN, ZMAX, DZ = .415, .945, .0008           # raster rows: seat to the back of the head (model units; she is .979 tall)
TH, DTH = 100., .5                           # cylinder raster: degrees either side of straight back, step
XH, DX = .24, .0008                          # planar raster (seen from straight behind): half width, step
ZHAIR = .86                                  # below this, hair-coloured body triangles are leftovers of the fused hair
ZBARE0, ZBARE1 = .714, .80                   # the bare stretch of the back between the bra band and the neck
ZSKIN = .705                                 # above this the openings are bare skin
ZTOP = .885                                  # the new surface stops just inside the scalp closure
ZSPLIT = .690                                # above: seen-from-behind map (back, shoulders, nape); below: round-the-spine map (seat)
ZSEAT0 = .505                                # the seat surface stops here: below is the gap between the legs
DELTA = .0012                                # the new surface sits this far under the surface around it (about 2 mm on her)
STEEP = 9.0                                  # a new facet may not span more depth than this
TAU = .012                                   # a head or arm piece this close to the surface is the surface

def load_body(M):
    js = M.js; p = M.prims[0]; sl = slice(M.off[0], M.off[1]); P = M.P[sl]; T = p['idx'].reshape(-1, 3)
    pr = js['meshes'][p['mesh']]['primitives'][p['prim']]; ti = js['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
    img = js['images'][js['textures'][ti]['source']]; bv = js['bufferViews'][img['bufferView']]
    TEX = np.asarray(Image.open(io.BytesIO(bytes(M.b[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]))).convert('RGB'))
    UV = view(js, M.b, p['A']['TEXCOORD_0'])[0].astype(float); N = view(js, M.b, p['A']['NORMAL'])[0].astype(float)[:, M.perm] * M.sign
    key = np.round(P / 1e-5).astype(np.int64); uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); TS = inv[T]
    E = np.vstack([TS[:, [0, 1]], TS[:, [1, 2]], TS[:, [2, 0]]]); nc, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(uq), len(uq))), directed=False)
    tl = lab[TS[:, 0]]; size = np.bincount(tl, minlength=nc)[tl]
    col = TEX[np.clip((UV[:, 1] % 1) * TEX.shape[0], 0, TEX.shape[0] - 1).astype(int), np.clip((UV[:, 0] % 1) * TEX.shape[1], 0, TEX.shape[1] - 1).astype(int)].astype(float)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); fn *= np.sign((fn * N[T].mean(1)).sum(1))[:, None]
    return dict(P=P, T=T, UV=UV, N=N, TEX=TEX, size=size, col=col, J=M.J[sl], W=M.W[sl], fn=fn, ti=ti)
def spine_axis(M):
    pts = np.array([M.bind[M.jid(n)[0]] for n in ('Hips$', 'Spine$', 'Spine1$', 'Spine2$', 'Neck$', 'Head$', 'HeadTop_End$')]); pts = pts[np.argsort(pts[:, 2])]
    return lambda z: np.stack([np.interp(z, pts[:, 2], pts[:, 0]), np.interp(z, pts[:, 2], pts[:, 1])], -1)
def cyl(P, axis):
    c = axis(P[:, 2]); dx = P[:, 0] - c[:, 0]; dy = P[:, 1] - c[:, 1]; return np.degrees(np.arctan2(-dx, -dy)), np.hypot(dx, dy)

class Cyl:
    """Round the spine: column = angle from straight back, depth = distance from the spine line."""
    def __init__(s, axis): s.axis = axis; s.nx = int(2 * TH / DTH) + 1; s.nz = int((ZMAX - ZMIN) / DZ) + 1
    def fwd(s, P): th, r = cyl(P, s.axis); return (th + TH) / DTH, (ZMAX - P[:, 2]) / DZ, r
    def inv(s, gx, gy, d):
        th = np.radians((gx + .5) * DTH - TH); z = ZMAX - (gy + .5) * DZ; c = s.axis(z); return np.stack([c[:, 0] - d * np.sin(th), c[:, 1] - d * np.cos(th), z], 1)
    def facing(s, ctr, fn):
        c = s.axis(ctr[:, 2]); rad = ctr[:, :2] - c; rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-9); return (fn[:, :2] * rad).sum(1)
    def wraps(s, X): return np.ptp(X) > 90 / DTH
class Planar:
    """Seen from behind (yaw 0) or from behind and to one side (yaw in degrees): column = left-right in that view, depth = toward the viewer."""
    def __init__(s, yaw=0.): s.c, s.s = np.cos(np.radians(yaw)), np.sin(np.radians(yaw)); s.nx = int(2 * XH / DX) + 1; s.nz = int((ZMAX - ZMIN) / DZ) + 1
    def rot(s, P): return P[:, 0] * s.c + P[:, 1] * s.s, -P[:, 0] * s.s + P[:, 1] * s.c
    def fwd(s, P): x, y = s.rot(P); return (x + XH) / DX, (ZMAX - P[:, 2]) / DZ, -y
    def inv(s, gx, gy, d): x = (gx + .5) * DX - XH; y = -d; return np.stack([x * s.c - y * s.s, x * s.s + y * s.c, ZMAX - (gy + .5) * DZ], 1)
    def facing(s, ctr, fn): return -(-fn[:, 0] * s.s + fn[:, 1] * s.c)
    def wraps(s, X): return False

def rast(sp, P, T, keep):
    X, Y, Dp = sp.fwd(P); nx, nz = sp.nx, sp.nz; D = np.full((nz, nx), -1e9); tid = np.full((nz, nx), -1, np.int32); BW = np.zeros((nz, nx, 3), np.float32)
    for ti in np.where(keep)[0]:
        t = T[ti]; x, y = X[t], Y[t]
        if sp.wraps(x) or y.max() < 0 or y.min() >= nz or x.max() < 0 or x.min() >= nx: continue
        area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(area) < 1e-9: continue
        x0, x1 = max(int(np.floor(x.min())), 0), min(int(np.ceil(x.max())) + 1, nx); y0, y1 = max(int(np.floor(y.min())), 0), min(int(np.ceil(y.max())) + 1, nz)
        if x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        w0 = ((x[1] - gx) * (y[2] - gy) - (x[2] - gx) * (y[1] - gy)) / area; w1 = ((x[2] - gx) * (y[0] - gy) - (x[0] - gx) * (y[2] - gy)) / area; w2 = 1 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4); dd = w0 * Dp[t[0]] + w1 * Dp[t[1]] + w2 * Dp[t[2]]
        sub = D[y0:y1, x0:x1]; win = inside & (dd > sub)
        if not win.any(): continue
        sub[win] = dd[win]; tid[y0:y1, x0:x1][win] = ti; bw = BW[y0:y1, x0:x1]; bw[win] = np.stack([w0, w1, w2], -1)[win]
    return D, tid, BW
def laplace_fill(known, vals, unknown):
    """Membrane across the unknown nodes, fixed at the known ones. vals: (ny, nx, C). 4-neighbour grid."""
    from scipy.sparse import lil_matrix
    from scipy.sparse.linalg import splu
    ny, nx = known.shape; idx = -np.ones((ny, nx), int); uu = np.argwhere(unknown); idx[unknown] = np.arange(len(uu))
    if not len(uu): return vals
    A = lil_matrix((len(uu), len(uu))); rhs = np.zeros((len(uu), vals.shape[-1]))
    for n, (i, j) in enumerate(uu):
        deg = 0
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = i + di, j + dj
            if a < 0 or b < 0 or a >= ny or b >= nx: continue
            if unknown[a, b]: A[n, idx[a, b]] = -1; deg += 1
            elif known[a, b]: rhs[n] += vals[a, b]; deg += 1
        A[n, n] = deg + 1e-7
    out = vals.copy(); out[unknown] = splu(A.tocsc()).solve(rhs)
    lab_, n_ = ndimage.label(unknown); touch = ndimage.binary_dilation(known, iterations=1)       # an island with nothing fixed beside it: the overall average
    if known.any():
        mean = vals[known].mean(0)
        for c_ in range(1, n_ + 1):
            m_ = lab_ == c_
            if not (m_ & touch).any(): out[m_] = mean
    return out

def build(src, dst, pre):
    import cv2, glbedit
    M = Model(src); B = load_body(M); axis = spine_axis(M); P, T, UV, TEX, fn = B['P'], B['T'], B['UV'], B['TEX'], B['fn']; js = M.js; Jb, Wb = B['J'], B['W']
    names = [js['meshes'][p_['mesh']].get('name', '') for p_ in M.prims]; pi = names.index('Semuda_Rebuilt_Hidden_Posterior_Fabric'); qi = names.index('Semuda_Rear_Scalp_Contained_Closure_PROBE')
    sl = slice(M.off[qi], M.off[qi + 1]); Pq = M.P[sl]; Tq = M.prims[qi]['idx'].reshape(-1, 3); Jq, Wq = M.J[sl], M.W[sl]
    def wsum(pat):
        ids = M.jid(pat); w = np.zeros(len(P))
        for k in range(4): w += np.where(np.isin(Jb[:, k], ids), Wb[:, k], 0)
        return w[T].max(1)
    arm = wsum('(Left|Right)(Arm|ForeArm|Hand)') > .5; fore = wsum('(Left|Right)(ForeArm|Hand)') > .5; head = wsum('Head|^SM_') > .5
    ctr = P[T].mean(1); thc, rc = cyl(ctr, axis); backhalf = (np.abs(thc) <= TH) & (ctr[:, 2] > ZMIN) & (ctr[:, 2] < ZHAIR)
    tcol = B['col'][T] / 255.; hsv3 = np.array([[colorsys.rgb_to_hsv(*c_) for c_ in tri] for tri in tcol]); hsv_t = np.array([colorsys.rgb_to_hsv(*c_) for c_ in tcol.mean(1)])
    mar = lambda h, s_: ((h > .80) | (h < .03)) & (s_ > .28)
    t_hair = ((hsv_t[:, 0] > .83) | (hsv_t[:, 0] < .015)) & (hsv_t[:, 1] > .42) & (ctr[:, 2] < ZHAIR)
    t_maroon = mar(hsv_t[:, 0], hsv_t[:, 1]) | (mar(hsv3[..., 0], hsv3[..., 1]).sum(1) >= 2)
    t_skin = (hsv_t[:, 0] > .03) & (hsv_t[:, 0] < .12) & (hsv_t[:, 1] > .30) & (hsv_t[:, 2] > .30)
    seat_left = t_maroon & backhalf & (ctr[:, 2] < .60) & ~arm                         # hair colour left on the seat
    bare_left = ~t_skin & backhalf & (ctr[:, 2] > ZBARE0) & (ctr[:, 2] < ZBARE1) & (np.abs(thc) < 45) & ~arm & ~head   # between the bra band and the neck the back is bare
    rng = np.random.default_rng(0); wsmp = rng.dirichlet([1, 1, 1], 12); uvs = (UV[T][:, None, :, :] * wsmp[None, :, :, None]).sum(2)
    csm = TEX[np.clip((uvs[..., 1] % 1) * TEX.shape[0], 0, TEX.shape[0] - 1).astype(int), np.clip((uvs[..., 0] % 1) * TEX.shape[1], 0, TEX.shape[1] - 1).astype(int)] / 255.
    cmx = csm.max(-1); palefrac = ((cmx > .55) & ((cmx - csm.min(-1)) / np.maximum(cmx, 1e-6) < .38)).mean(1)
    pale_left = (palefrac > .45) & (ctr[:, 2] > .77) & (ctr[:, 2] < .86) & (ctr[:, 1] < .06) & (np.abs(ctr[:, 0]) < .12) & (wsum('Neck') > .5)    # wrongly painted scraps at the base of the neck
    leftover = t_hair | seat_left | bare_left | pale_left; big = B['size'] >= 50
    joints = sorted(set(np.unique(Jb).tolist()) | set(np.unique(Jq).tolist())); jmap = np.full(M.nJ, -1); jmap[joints] = np.arange(len(joints))
    parts = []; drop = (~big) | (leftover & backhalf & ~head) | pale_left; stain_jobs = []

    def region(tag, sp, K, zlo, zhi, cont_mask, other_mask, outline, delta, ring, mfs, xlim=None, closing=14, allow_cont=True, wpat='Hips$|Spine|Neck$|Head$|Shoulder$|UpLeg$', rmin=0., cleft=0., wsmooth=2, thmax=0.):
        nonlocal drop
        nz, nx = sp.nz, sp.nx; zrow = ZMAX - (np.arange(nz) + .5) * DZ; rows = (zrow >= zlo) & (zrow <= zhi)
        faces = sp.facing(ctr, fn) > .15; sound = big & faces & ~leftover
        D, tid, BW = rast(sp, P, T, sound & cont_mask); cb = tid >= 0                                  # the surface the new piece continues
        Do, to, BWo = rast(sp, P, T, sound & other_mask); co = (to >= 0) & ~cb                          # head / arm pieces: in front of it or continuing it
        Dq, tq, BWq = rast(sp, Pq, Tq, np.ones(len(Tq), bool)); cq = (tq >= 0) & ~cb                    # scalp closure: the rim at the top
        prev = np.zeros((nz, nx), bool)
        for V_, F_, _, _ in parts:                                                                      # new pieces already made count as surface
            if len(F_): prev |= rast(sp, V_, F_, sp.facing(V_[F_].mean(1), np.cross(V_[F_[:, 1]] - V_[F_[:, 0]], V_[F_[:, 2]] - V_[F_[:, 0]])) > 0)[1] >= 0
        edge = rast(sp, P, T, big & ~leftover & (sp.facing(ctr, fn) > -.05) & ~faces)[1] >= 0           # surface seen nearly edge-on (the top of a shoulder) still counts as there
        edge &= False
        anyc = cb | co | (tq >= 0) | prev | edge
        if outline:
            inside = ndimage.binary_fill_holes(ndimage.binary_closing(np.pad(anyc, 16), iterations=closing))[16:-16, 16:-16] & ~prev   # her outline in this view
            lf = np.maximum.accumulate(anyc, axis=1); rt = np.maximum.accumulate(anyc[:, ::-1], axis=1)[:, ::-1]; inside &= lf & rt      # surface on both sides at that height: not the hollow above a shoulder
            if xlim: xs = (np.arange(nx) + .5) * DX - XH; inside &= ((xs >= xlim[0]) & (xs <= xlim[1]))[None, :]
        else:
            inside = np.ones((nz, nx), bool)        # above the crotch the pelvis is one closed body: every opening there is a real one
        # flat colours
        img = np.zeros((nz, nx, 3), np.uint8); t = tid[cb]; bw = BW[cb]; uv = UV[T[t, 0]] * bw[:, :1] + UV[T[t, 1]] * bw[:, 1:2] + UV[T[t, 2]] * bw[:, 2:3]
        img[cb] = TEX[np.clip((uv[:, 1] % 1) * TEX.shape[0], 0, TEX.shape[0] - 1).astype(int), np.clip((uv[:, 0] % 1) * TEX.shape[1], 0, TEX.shape[1] - 1).astype(int)]
        hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(float); hh, ss, vv = hsv[..., 0] / 180., hsv[..., 1] / 255., hsv[..., 2] / 255.
        maroon = ((hh > .80) | (hh < .03)) & (ss > .22); skin = (hh > .03) & (hh < .12) & (ss > .30) & (vv > .30)
        src_ok = cb & ~maroon & ~ndimage.binary_dilation(~cb, iterations=3); src_ok &= np.where((zrow > ZSKIN)[:, None], skin, True)
        painted = cv2.inpaint(cv2.cvtColor(img, cv2.COLOR_RGB2BGR), (~src_ok).astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA); painted = cv2.GaussianBlur(cv2.cvtColor(painted, cv2.COLOR_BGR2RGB), (0, 0), 1.0)
        skin_src = src_ok & skin & (vv > .36)
        imgf = cv2.blur(np.where(skin_src[..., None], img, 0).astype(np.float32), (9, 9)) / np.maximum(cv2.blur(skin_src.astype(np.float32), (9, 9)), 1e-6)[..., None] / 255.
        Dmin_t = ndimage.minimum_filter(np.where(cb | cq, np.where(cb, D, Dq), 1e9), size=mfs); Dmin_o = ndimage.minimum_filter(np.where(co, Do, 1e9), size=mfs)
        # coarse grid
        iy = np.arange(0, nz, K); ix = np.arange(0, nx, K); gy, gx = np.meshgrid(iy, ix, indexing='ij'); inreg = rows[gy] & inside[gy, gx]
        if thmax: inreg &= np.abs((gx + .5) * DTH - TH) <= thmax        # the seat proper: not the sides of the hips, where the hands hang
        kt = (cb | cq)[gy, gx]; Dn = np.where(kt, Dmin_t[gy, gx], 0.)
        ylim = axis(zrow[gy].ravel())[:, 1].reshape(gy.shape) + .012                                   # the back surface is never in front of the spine line:
        yk = sp.inv(gx.ravel().astype(float), gy.ravel().astype(float), Dn.ravel())[:, 1].reshape(gy.shape); kt &= ~((yk > ylim) & outline)   # a back-facing scrap seen through an opening (inside of the collar, of a cup) is not the back
        ko = co[gy, gx] & ~kt; free = ~kt & inreg & ~(edge | prev)[gy, gx]
        Dn = np.where(kt, Dmin_t[gy, gx], 0.); mem = laplace_fill(kt, Dn[..., None], free)[..., 0]
        cont = ko & (np.abs(Dmin_o[gy, gx] - mem) < TAU) & allow_cont                               # a head / shoulder piece lying on the surface is the surface; a hand hanging beside the hip is not
        known = kt | cont; Dn = np.where(cont, Dmin_o[gy, gx], Dn); unknown = free & ~cont
        Dn = laplace_fill(known, Dn[..., None], unknown)[..., 0]
        need = ndimage.binary_dilation(unknown, iterations=ring) & (known | unknown) & rows[gy]
        Wn = np.zeros(gy.shape + (len(joints),))
        for a in range(gy.shape[0]):
            for b_ in range(gy.shape[1]):
                if not known[a, b_] or not need[a, b_]: continue
                y, x = gy[a, b_], gx[a, b_]
                if cb[y, x]: tri = T[tid[y, x]]; bwv = BW[y, x]; Jt, Wt = Jb[tri], Wb[tri]
                elif cq[y, x]: tri = Tq[tq[y, x]]; bwv = BWq[y, x]; Jt, Wt = Jq[tri], Wq[tri]
                else: tri = T[to[y, x]]; bwv = BWo[y, x]; Jt, Wt = Jb[tri], Wb[tri]
                for c in range(3):
                    for k in range(4):
                        if Wt[c, k] > 0: Wn[a, b_, jmap[Jt[c, k]]] += bwv[c] * Wt[c, k]
        okj = np.zeros(len(joints), bool); okj[[n_ for n_, j in enumerate(joints) if re.search(wpat, M.names[j])]] = True      # the new surface may only follow the trunk (never a hand, forearm or hair joint)
        Wn[..., ~okj] = 0; kw = known & need & (Wn.sum(-1) > .3); uw = (unknown | (known & need)) & ~kw
        Wn = np.clip(laplace_fill(kw, np.where(kw[..., None], Wn, 0.), uw), 0, None)
        wm = (known & need) | unknown      # straps, fishnet and skin carry different weights side by side: even them out so neighbouring points of the new surface move together
        for _ in range(wsmooth):
            acc = np.zeros_like(Wn); cnt = np.zeros(gy.shape)
            for dy_, dx_ in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                sh = np.roll(np.roll(np.where(wm[..., None], Wn, 0.), dy_, 0), dx_, 1); ms = np.roll(np.roll(wm, dy_, 0), dx_, 1); acc += sh; cnt += ms
            Wn = np.where(wm[..., None], acc / np.maximum(cnt, 1)[..., None], Wn)
        val = known | unknown; nearu = ndimage.binary_dilation(unknown, iterations=1)
        quad = (need[:-1, :-1] | need[1:, :-1] | need[:-1, 1:] | need[1:, 1:]) & val[:-1, :-1] & val[1:, :-1] & val[:-1, 1:] & val[1:, 1:] & (nearu[:-1, :-1] | nearu[1:, :-1] | nearu[:-1, 1:] | nearu[1:, 1:])
        dq = np.stack([Dn[:-1, :-1], Dn[1:, :-1], Dn[:-1, 1:], Dn[1:, 1:]]); quad &= (dq.max(0) - dq.min(0)) < STEEP     # no long shelves where the surface turns edge-on to this view
        if cleft:      # the cleft stays a seam: no facet crosses the centre line below the sacrum, so nothing has to stretch between the legs
            thn = (gx + .5) * DTH - TH; low = zrow[gy] < cleft; cen = (np.abs(thn) < DTH * K * .6) & low; quad &= ~(cen[:-1, :-1] | cen[1:, :-1] | cen[:-1, 1:] | cen[1:, 1:])
            jl_, jr_ = jmap[M.jid('LeftUpLeg$')[0]], jmap[M.jid('RightUpLeg$')[0]]; side_l = (cyl(sp.inv(gx.ravel().astype(float), gy.ravel().astype(float), Dn.ravel()), axis)[0].reshape(gy.shape) * 0 + (sp.inv(gx.ravel().astype(float), gy.ravel().astype(float), Dn.ravel())[:, 0].reshape(gy.shape) > 0))
            Wn[..., jr_] = np.where(low & (side_l > 0), 0., Wn[..., jr_]); Wn[..., jl_] = np.where(low & (side_l == 0), 0., Wn[..., jl_])
        if rmin: quad &= np.minimum(np.minimum(Dn[:-1, :-1], Dn[1:, :-1]), np.minimum(Dn[:-1, 1:], Dn[1:, 1:])) > rmin      # nothing built deep inside the cleft: it would only stretch between the legs
        usedn = np.zeros(gy.shape, bool); usedn[:-1, :-1] |= quad; usedn[1:, :-1] |= quad; usedn[:-1, 1:] |= quad; usedn[1:, 1:] |= quad
        vid = -np.ones(gy.shape, int); vid[usedn] = np.arange(int(usedn.sum())); V = sp.inv(gx[usedn].astype(float), gy[usedn].astype(float), Dn[usedn] - delta)
        F = []
        for a, b_ in np.argwhere(quad): v00, v01, v10, v11 = vid[a, b_], vid[a, b_ + 1], vid[a + 1, b_], vid[a + 1, b_ + 1]; F += [(v00, v10, v11), (v00, v11, v01)]
        F = np.array(F).reshape(-1, 3)
        if len(F) and outline: F = F[(V[:, 1] <= axis(V[:, 2])[:, 1] + .02)[F].all(1)]
        if len(F):
            f2 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); flip = sp.facing(V[F].mean(1), f2 / np.maximum(np.linalg.norm(f2, axis=1, keepdims=True), 1e-12)) < 0; F[flip] = F[flip][:, [0, 2, 1]]
        # colours at the nodes
        pcn = np.stack([painted[np.clip(gy + dy, 0, nz - 1), np.clip(gx + dx, 0, nx - 1)].astype(float) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]).mean(0) / 255.
        hi = zrow[gy] > ZSKIN; kn = skin_src[gy, gx] & hi; un = ~kn & hi & rows[gy]; clean = painted
        if un.any() and kn.any():
            field = laplace_fill(kn, np.where(kn[..., None], imgf[gy, gx], 0.), un); pcn = np.where((hi & (kn | un))[..., None], field, pcn)
            up = cv2.resize((np.clip(pcn, 0, 1) * 255).astype(np.uint8), (gx.shape[1] * K, gx.shape[0] * K), interpolation=cv2.INTER_LINEAR)[:nz, :nx]; clean = painted.copy(); m_ = (zrow > ZSKIN)[:, None] & np.ones((1, nx), bool)
            if up.shape[:2] == clean.shape[:2]: clean[m_] = up[m_]
        seat = ~hi & usedn
        if seat.any():      # garment or skin with a soft edge, instead of a smear of both
            gar = cb & (vv < .16) & (ss < .45) & (zrow < .60)[:, None] & (zrow > ZSEAT0)[:, None]; G = np.median(img[gar], axis=0) / 255. if gar.sum() > 50 else np.array([.10, .09, .09])
            ks = skin_src[gy, gx] & ~hi; sk = laplace_fill(ks, np.where(ks[..., None], imgf[gy, gx], 0.), seat & ~ks) if ks.any() else pcn
            lum = pcn.max(-1); wgt = np.clip((lum - .17) / (.34 - .17), 0, 1)[..., None]; wgt = wgt * wgt * (3 - 2 * wgt); pcn = np.where(seat[..., None], G * (1 - wgt) + sk * wgt, pcn)
        hole = np.zeros((nz, nx), bool); hole[np.ix_(iy, ix)] = unknown; hole = ndimage.binary_dilation(hole, iterations=K // 2 + 1) & ~cb
        tX, tY, _ = sp.fwd(ctr); ok = (tX >= 0) & (tX < nx) & (tY >= 0) & (tY < nz); inh = np.zeros(len(T), bool); inh[ok] = ndimage.binary_dilation(hole, iterations=3)[tY[ok].astype(int), tX[ok].astype(int)]
        junk = inh & faces & ~(sound & (cont_mask | other_mask)) & ~head & ~fore & backhalf; drop = drop | junk
        Image.fromarray(np.where(hole[..., None], painted, (img * .5).astype(np.uint8)).astype(np.uint8)).save(f'{pre}_{tag}_map.png')
        print(f'   {tag}: grid {K}: opening nodes {int(unknown.sum())} | new points {len(V)} triangles {len(F)} | junk triangles in the openings {int(junk.sum())}')
        parts.append((V, F, np.clip(pcn[usedn], 0, 1), Wn[usedn])); stain_jobs.append((sp, clean, rows))

    region('back', Planar(), 9, ZSPLIT, ZTOP, ~head & ~fore, head | fore, True, DELTA, 3, 5)
    region('seat', Cyl(axis), 4, ZSEAT0, ZSPLIT, ~arm & ~head, arm | head, False, .0020, 2, 11, allow_cont=False, wpat='Hips$|Spine|UpLeg$', rmin=.034, cleft=0., wsmooth=3, thmax=62.)
    if 'noshoulder' not in sys.argv: region('shoulder seen from behind-left', Planar(40.), 7, .715, .835, ~head & ~fore, head | fore, True, DELTA, 3, 5, xlim=(.0, XH))
    if 'noshoulder' not in sys.argv: region('shoulder seen from behind-right', Planar(-40.), 7, .715, .835, ~head & ~fore, head | fore, True, DELTA, 3, 5, xlim=(-XH, .0))
    if 'thighs' in sys.argv: region('back of the thighs', Planar(), 5, .435, ZSEAT0 + .004, ~arm & ~head, arm | head, True, .0016, 2, 9, closing=7, allow_cont=False, wpat='Hips$|Spine$|UpLeg$')
    off = np.cumsum([0] + [len(p_[0]) for p_ in parts]); V = np.vstack([p_[0] for p_ in parts]); F = np.vstack([p_[1] + o for p_, o in zip(parts, off)]); pc = np.vstack([p_[2] for p_ in parts]); Wv = np.vstack([p_[3] for p_ in parts])
    f2 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); VN = np.zeros_like(V)
    for k in range(3): np.add.at(VN, F[:, k], f2)
    VN /= np.maximum(np.linalg.norm(VN, axis=1, keepdims=True), 1e-12)
    lin = np.where(pc <= .04045, pc / 12.92, ((pc + .055) / 1.055) ** 2.4).astype(np.float32)
    cl = joints.index(M.jid('LeftUpLeg$')[0]); cr = joints.index(M.jid('RightUpLeg$')[0]); ch = joints.index(M.jid('Hips$')[0]); both = np.minimum(Wv[:, cl], Wv[:, cr])
    Wv[:, cl] -= both; Wv[:, cr] -= both; Wv[:, ch] += 2 * both
    top = np.argsort(-Wv, axis=1)[:, :4]; W4 = np.take_along_axis(Wv, top, 1); W4 /= np.maximum(W4.sum(1, keepdims=True), 1e-9); J4 = np.array(joints)[top]; J4[W4 <= 0] = 0
    print('new rear surface: points', len(V), 'triangles', len(F), '| joints used:', {M.names[joints[n_]]: round(float(Wv[:, n_].sum() / max(Wv.sum(), 1e-9)), 3) for n_ in np.argsort(-Wv.sum(0))[:8]})
    print('body triangles removed:', int(drop.sum()), 'of', len(T), '| loose pieces', int((~big).sum()), '| leftovers on the back', int((leftover & backhalf & ~head & big).sum()), '| pale scraps at the neck', int(pale_left.sum()))
    E = glbedit.Edit(src); ej = E.js; pb = M.prims[0]; pp = M.prims[pi]
    # the body picture: hair-coloured stains on the rear torso take the clean colour mapped beside them (3D neighbours, not picture neighbours)
    Ht, Wt_ = TEX.shape[:2]; newtex = TEX.copy(); th_ = cv2.cvtColor(TEX, cv2.COLOR_RGB2HSV).astype(float); H_, S_, V_2 = th_[..., 0] / 180., th_[..., 1] / 255., th_[..., 2] / 255.
    stainpx = (((H_ > .80) | (H_ < .03)) & (S_ > .30) & (V_2 > .10)).astype(np.uint8); stainpx = cv2.dilate(stainpx, np.ones((5, 5), np.uint8)) > 0; nst = 0
    rear = backhalf & ~arm & ~head & ~drop & (ctr[:, 2] < ZBARE1 + .03) & (np.abs(thc) < 95)
    for ti in np.where(rear)[0]:
        tri = T[ti]; u = (UV[tri, 0] % 1) * Wt_; v = (UV[tri, 1] % 1) * Ht
        if np.ptp(u) > Wt_ / 2 or np.ptp(v) > Ht / 2: continue
        x0, x1 = max(int(np.floor(u.min())), 0), min(int(np.ceil(u.max())) + 1, Wt_); y0, y1 = max(int(np.floor(v.min())), 0), min(int(np.ceil(v.max())) + 1, Ht)
        if x1 <= x0 or y1 <= y0 or not stainpx[y0:y1, x0:x1].any(): continue
        area = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])
        if abs(area) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        w0 = ((u[1] - gx) * (v[2] - gy) - (u[2] - gx) * (v[1] - gy)) / area; w1 = ((u[2] - gx) * (v[0] - gy) - (u[0] - gx) * (v[2] - gy)) / area; w2 = 1 - w0 - w1
        m = (w0 >= -.02) & (w1 >= -.02) & (w2 >= -.02) & stainpx[y0:y1, x0:x1]
        if not m.any(): continue
        p3 = w0[m][:, None] * P[tri[0]] + w1[m][:, None] * P[tri[1]] + w2[m][:, None] * P[tri[2]]
        sp, painted, rows = stain_jobs[0] if p3[:, 2].mean() >= ZSPLIT else stain_jobs[1]; X, Y, _ = sp.fwd(p3); ok = (X >= 0) & (X < sp.nx) & (Y >= 0) & (Y < sp.nz)
        if not ok.any(): continue
        sub = newtex[y0:y1, x0:x1]; mm = np.zeros_like(m); idxm = np.argwhere(m)[ok]; mm[idxm[:, 0], idxm[:, 1]] = True; sub[mm] = painted[Y[ok].astype(int), X[ok].astype(int)]; nst += int(mm.sum())
    if nst:
        im = ej['images'][ej['textures'][B['ti']]['source']]; buf = io.BytesIO(); Image.fromarray(newtex).save(buf, 'JPEG', quality=95, subsampling=0); E.views[im['bufferView']] = buf.getvalue(); im['mimeType'] = 'image/jpeg'
        print('body picture: hair-coloured stains on the rear torso painted over:', nst, 'texels of', Ht * Wt_, f'({nst / (Ht * Wt_) * 100:.2f}%)')
    prb = ej['meshes'][pb['mesh']]['primitives'][pb['prim']]; idx_old = E.get(prb['indices']).reshape(-1, 3); assert len(idx_old) == len(T)
    prb['indices'] = E.add(idx_old[~drop].ravel().astype(idx_old.dtype), 'SCALAR', target=34963)
    raw = np.zeros_like(V); rawn = np.zeros_like(VN); Pm = np.zeros((3, 3))
    for k in range(3): raw[:, M.perm[k]] = V[:, k] * M.sign[k]; rawn[:, M.perm[k]] = VN[:, k] * M.sign[k]; Pm[M.perm[k], k] = M.sign[k]
    Fw = F if np.linalg.det(Pm) > 0 else F[:, [0, 2, 1]]
    prp = ej['meshes'][pp['mesh']]['primitives'][pp['prim']]
    prp['attributes'] = {'POSITION': E.add(raw.astype(np.float32), 'VEC3', 34962, minmax=True), 'NORMAL': E.add(rawn.astype(np.float32), 'VEC3', 34962), 'COLOR_0': E.add(lin, 'VEC3', 34962),
                         'JOINTS_0': E.add(J4.astype(np.uint16), 'VEC4', 34962), 'WEIGHTS_0': E.add(W4.astype(np.float32), 'VEC4', 34962)}
    prp['indices'] = E.add(Fw.ravel().astype(np.uint16 if len(V) < 65535 else np.uint32), 'SCALAR', target=34963)
    n = E.save(dst); print('saved', dst, 'binary bytes', n)
if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == 'build': build(sys.argv[2], sys.argv[3], sys.argv[4])
