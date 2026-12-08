"""Rebuild a fighter as a real 3D mesh from its four-view turnaround (v0.86 experiment).

1. silhouettes from views.py (front / right / back / left on one scale)
2. volume: each row of the front silhouette is split into body / arm / leg runs; every run becomes a rounded
   cross-section whose depth comes from the side silhouette, then the result is cut by the side profile
   (so the nose, chest, back of the head and the hair keep their real outline)
3. surface: marching cubes on the smoothed volume
4. paint: every vertex carries a UV into each of the four views plus a blend weight from its normal, with views that
   can't actually see the vertex (an arm in front of the torso) switched off
Writes assets/models3d/<id>/mesh.bin + mesh.json + skin.webp (the turnaround sheet, background removed).
"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

D = 4   # voxel size in sheet pixels

def align(a, b, axis_range=40):
    """horizontal shift of b that best overlaps a (both bool HxW, same height)"""
    best, bs = -1, 0
    for s in range(-axis_range, axis_range + 1):
        o = (a & np.roll(b, s, 1)).sum()
        if o > best: best, bs = o, s
    return bs

def runs(row):
    idx = np.nonzero(row)[0]
    if not len(idx): return []
    br = np.nonzero(np.diff(idx) > 1)[0]
    st = np.r_[idx[0], idx[br + 1]]; en = np.r_[idx[br], idx[-1]]
    return list(zip(st, en))

def build(cid, H_m, hair_extra=.03):
    V = np.load(f'tools/mesh3d/out/{cid}/views.npz')
    ground = int(V['ground'])
    F = V['front'][..., 3] > 128; Bk = V['back'][..., 3] > 128; R = V['right'][..., 3] > 128; Lf = V['left'][..., 3] > 128
    top = min(np.nonzero(F.any(1))[0].min(), np.nonzero(R.any(1))[0].min())
    Hpx = ground - top
    # body centre lines: front at the waist, sides at the hip
    waist = int(top + Hpx * .5)
    fx = np.nonzero(F[waist])[0]; cxF = (fx.min() + fx.max()) / 2
    # align back (mirrored) to front, left (mirrored) to right
    Bm = Bk[:, ::-1]; Lm = Lf[:, ::-1]
    W = max(F.shape[1], Bm.shape[1]); pad = lambda m, w: np.pad(m, ((0, 0), (0, w - m.shape[1])))
    Fp, Bp = pad(F, W), pad(Bm, W)
    sb = align(Fp, Bp); Bp = np.roll(Bp, sb, 1)
    Ws = max(R.shape[1], Lm.shape[1]); Rp, Lp = pad(R, Ws), pad(Lm, Ws)
    sl = align(Rp, Lp); Lp = np.roll(Lp, sl, 1)
    Fs = Fp & ndimage.binary_dilation(Bp, iterations=4)          # front ∩ back (generous): drops one-view flutter
    # thin loose bits (headband tails, strands) can't be rebuilt from silhouettes: open them away
    yy, xx = np.mgrid[-6:7, -6:7]; disk = (xx ** 2 + yy ** 2) <= 36
    Fs = ndimage.binary_opening(Fs, structure=disk) | (Fs & ~ndimage.binary_dilation(ndimage.binary_opening(Fs, structure=disk), iterations=14) & False)
    Ss = Rp & ndimage.binary_dilation(Lp, iterations=4)
    Ss = ndimage.binary_opening(Ss, structure=disk)                 # headband tails sticking out behind
    zr = np.nonzero(Ss[waist])[0]; czR = (zr.min() + zr.max()) / 2
    # ---- voxel volume
    ys = np.arange(top, ground, D); NX = int(np.ceil(W / D)); NZ = int(np.ceil(Ws / D)); NY = len(ys)
    vol = np.zeros((NY, NZ, NX), np.float32)
    X = (np.arange(NX) * D - cxF)[None, :]; Z = (np.arange(NZ) * D - czR)[:, None]
    # crotch: lowest rows where the front silhouette has a gap at the centre line
    gap = [not Fs[y, int(cxF) - 2:int(cxF) + 3].any() for y in ys]
    crotch = ground
    for i in range(NY - 1, -1, -1):
        if gap[i]: crotch = ys[i]
        elif ys[i] < ground - Hpx * .1: break
    labels = np.zeros((NY, NZ, NX), np.uint8)   # 1 torso/head, 2 arm L(+x), 3 arm R, 4 leg L, 5 leg R
    for i, y in enumerate(ys):
        srow = Ss[y]; sr = runs(srow)
        if not sr: continue
        # the body's own run in the side view (not loose bits beside it)
        r0 = min(sr, key=lambda r: 0 if r[0] - 4 <= czR <= r[1] + 4 else min(abs(r[0] - czR), abs(r[1] - czR)))
        z0 = r0[0] - czR; z1 = r0[1] - czR
        zc = (z0 + z1) / 2; sh = max(2, (z1 - z0) / 2)
        foot = y > ground - Hpx * .075
        for (a0, a1) in runs(Fs[y]):
            cx = (a0 + a1) / 2 - cxF; a = max(1.5, (a1 - a0) / 2)
            centre = a0 - 3 <= cxF <= a1 + 3
            if y >= crotch: part, b, e = (4 if cx > 0 else 5), (sh if foot else min(sh, a * 1.15)), (3 if foot else 2.2)
            elif centre or y < top + Hpx * .19: part, b, e = 1, sh, 2.6
            else: part, b, e = (2 if cx > 0 else 3), min(sh, a * 1.05), 2.0
            zcc = zc if (part == 1 or foot) else zc
            m = (np.abs((X - cx) / a) ** e + np.abs((Z - zcc) / b) ** e) <= 1
            vol[i][m] = 1; labels[i][m & (labels[i] == 0)] = part
        # cut by the side profile
        prof = np.zeros(NZ, bool)
        zi = ((np.arange(NZ) * D)).astype(int); zi = zi[zi < Ws]
        prof[:len(zi)] = srow[zi]
        keep = np.zeros(Ws, bool); keep[r0[0]:r0[1] + 1] = True; prof[:len(zi)] &= keep[zi]
        prof = ndimage.binary_dilation(prof, iterations=1)
        vol[i] *= prof[:, None]
    vol = ndimage.gaussian_filter(vol, (.9, .9, .9))
    verts, faces, normals, _ = measure.marching_cubes(vol, .5, step_size=2, allow_degenerate=False)
    # keep the body: drop small floating islands (bits of loose hair/cloth the silhouettes can't place)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.r_[faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]
    ncomp, comp = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(verts),) * 2), directed=False)
    if ncomp > 1:
        cnt = np.bincount(comp); keepc = np.nonzero(cnt >= cnt.max() * .03)[0]
        kv = np.isin(comp, keepc); remap = -np.ones(len(verts), int); remap[kv] = np.arange(kv.sum())
        faces = remap[faces][kv[faces].all(1)]; verts = verts[kv]; normals = normals[kv]
    # smooth the voxel stair-steps out of the surface, and the normals more (they drive the paint blend)
    nb = np.zeros(len(verts)); acc = np.zeros_like(verts)
    for it in range(4):
        acc[:] = 0; nb[:] = 0
        for a_, b_ in ((0, 1), (1, 2), (2, 0)):
            np.add.at(acc, faces[:, a_], verts[faces[:, b_]]); np.add.at(acc, faces[:, b_], verts[faces[:, a_]])
            np.add.at(nb, faces[:, a_], 1); np.add.at(nb, faces[:, b_], 1)
        verts = verts * .5 + (acc / np.maximum(nb, 1)[:, None]) * .5
    for it in range(10):
        acc[:] = 0
        for a_, b_ in ((0, 1), (1, 2), (2, 0)):
            np.add.at(acc, faces[:, a_], normals[faces[:, b_]]); np.add.at(acc, faces[:, b_], normals[faces[:, a_]])
        normals = normals * .3 + acc / np.maximum(nb, 1)[:, None] * .7
        normals /= np.linalg.norm(normals, axis=1, keepdims=True) + 1e-9
    # voxel -> sheet px -> metres (feet at y=0, facing +z, x = character's left)
    py = ys[0] + verts[:, 0] * D; pz = verts[:, 1] * D - czR; px = verts[:, 2] * D - cxF
    k = H_m * (1 + hair_extra) / Hpx
    P = np.stack([px * k, (ground - py) * k, pz * k], 1).astype(np.float32)
    N = np.stack([normals[:, 2], -normals[:, 0], normals[:, 1]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    # make sure normals point outward (marching cubes gradient points to higher density = inward)
    c = P.mean(0); flipn = ((P - c) * N).sum(1).mean() < 0
    if flipn: N = -N
    # ---- texture coordinates in the sheet for each view
    sheet = Image.open(f'docs/reference_pack_2026-12-07/{cid}/turnaround.png').convert('RGB'); SW, SH = sheet.size
    x0 = {k2: int(V[k2 + '_x0']) for k2 in ['front', 'right', 'back', 'left']}
    v = 1 - py / SH
    uF = (px + cxF + x0['front']) / SW
    uB = (x0['back'] + (V['back'].shape[1] - 1) - (px + cxF - sb)) / SW            # back is mirrored
    uR = (pz + czR + x0['right']) / SW
    uL = (x0['left'] + (V['left'].shape[1] - 1) - (pz + czR - sl)) / SW            # left side is mirrored
    # ---- per-view weights from the normal, switched off where another part blocks that view
    occ = vol > .5
    def visible(dir3):
        vis = np.ones(len(P), bool)
        vi = np.stack([verts[:, 0], verts[:, 1], verts[:, 2]], 1)
        step = np.array(dir3, np.float32)
        for t in range(3, 70, 2):
            q = np.round(vi + step * t).astype(int)
            ok = (q[:, 0] >= 0) & (q[:, 0] < NY) & (q[:, 1] >= 0) & (q[:, 1] < NZ) & (q[:, 2] >= 0) & (q[:, 2] < NX)
            hit = np.zeros(len(P), bool); hit[ok] = occ[q[ok, 0], q[ok, 1], q[ok, 2]]
            vis &= ~hit
        return vis
    # voxel axes: (y, z, x); front camera at +z, back at -z, right-side camera at -x, left-side at +x
    w = np.stack([np.clip(N[:, 2], 0, 1), np.clip(-N[:, 2], 0, 1), np.clip(-N[:, 0], 0, 1), np.clip(N[:, 0], 0, 1)], 1) ** 4
    for j, d3 in enumerate([(0, 1, 0), (0, -1, 0), (0, 0, -1), (0, 0, 1)]):
        w[:, j] *= np.where(visible(d3), 1, .03)
    w += 1e-3; w /= w.sum(1, keepdims=True)
    # part label per vertex (nearest labelled voxel)
    li = np.clip(np.round(verts).astype(int), 0, [NY - 1, NZ - 1, NX - 1])
    lab = labels[li[:, 0], li[:, 1], li[:, 2]]
    if (lab == 0).any():
        idx = ndimage.distance_transform_edt(labels == 0, return_distances=False, return_indices=True)
        lab = labels[idx[0][li[:, 0], li[:, 1], li[:, 2]], idx[1][li[:, 0], li[:, 1], li[:, 2]], idx[2][li[:, 0], li[:, 1], li[:, 2]]]
    meta = dict(H=H_m, crotch=float((ground - crotch) * k), top=float(Hpx * k), k=float(k), verts=len(P), tris=len(faces))
    return P, N, faces.astype(np.uint32), np.stack([uF, v, uB, v, uR, v, uL, v], 1).astype(np.float32), w.astype(np.float32), lab, meta, sheet, V, (cxF, czR, sb, sl, x0, top, ground)

def landmarks(P, lab, meta):
    """joint positions (metres) measured from the mesh itself"""
    H = meta['top']; L = {}
    torso = P[lab == 1]
    L['hipY'] = meta['crotch'] + H * .035
    for side, lb in (('L', 4), ('R', 5)):
        leg = P[lab == lb]; L['leg' + side + 'X'] = float(np.median(leg[leg[:, 1] > meta['crotch'] * .7][:, 0]))
    L['kneeY'] = meta['crotch'] * .52; L['ankleY'] = H * .055
    for side, lb in (('L', 2), ('R', 3)):
        arm = P[lab == lb]
        if len(arm) < 20: continue
        topi = arm[:, 1].argmax(); boti = arm[:, 1].argmin()
        sx = float(np.median(arm[arm[:, 1] > arm[:, 1].max() - .04][:, 0]))
        atop = float(arm[:, 1].max())
        tr = torso[np.abs(torso[:, 1] - atop) < .015]; half = float(np.abs(tr[:, 0]).max()) if len(tr) else abs(sx)
        L['sh' + side] = [float(np.sign(sx) * max(.05, half - .035)), atop + .045]
        hand = arm[arm[:, 1] < arm[:, 1].min() + .05]
        L['wr' + side] = [float(np.median(hand[:, 0])), float(arm[:, 1].min() + H * .045)]
    # neck: narrowest torso row between shoulders and head top
    ys = np.linspace(H * .7, H * .92, 40); wid = []
    for y in ys:
        r = torso[np.abs(torso[:, 1] - y) < .01]; wid.append(np.ptp(r[:, 0]) if len(r) > 5 else 9)
    L['neckY'] = float(ys[int(np.argmin(wid))])
    L['chestY'] = L['hipY'] + (L['neckY'] - L['hipY']) * .45
    for side in 'LR':
        if 'sh' + side in L: L['sh' + side][1] = min(L['sh' + side][1], L['neckY'] - .05)
    # the two shoulders are one measurement: average them (a stray strand on one side can't skew a joint)
    if 'shL' in L and 'shR' in L:
        x = (abs(L['shL'][0]) + abs(L['shR'][0])) / 2; y = min(L['shL'][1], L['shR'][1])
        if abs(abs(L['shL'][0]) - abs(L['shR'][0])) > .04: x = max(abs(L['shL'][0]), abs(L['shR'][0]))
        L['shL'] = [x, y]; L['shR'] = [-x, y]
        wx = (abs(L['wrL'][0]) + abs(L['wrR'][0])) / 2; wy = (L['wrL'][1] + L['wrR'][1]) / 2
        L['wrL'] = [wx, wy]; L['wrR'] = [-wx, wy]
    return L

def skin_weights(P, lab, L, bones):
    """two-bone smooth weights per vertex, within the vertex's own body part"""
    n = len(P); idx = np.zeros((n, 4), np.uint16); wts = np.zeros((n, 4), np.float32)
    B = {b: i for i, b in enumerate(bones)}
    y = P[:, 1]
    def blend(mask, a, b, t):   # t: 0 -> bone a, 1 -> bone b
        t = np.clip(t, 0, 1)
        idx[mask, 0] = B[a]; idx[mask, 1] = B[b]; wts[mask, 0] = 1 - t; wts[mask, 1] = t
    m = lab == 1
    hipY, chestY, neckY = L['hipY'], L['chestY'], L['neckY']
    seg = np.select([y < hipY + .06, y < chestY, y < neckY - .02, y < neckY + .06], [0, 1, 2, 3], 4)
    for k, (a, b, lo, hi) in enumerate([('hips', 'spine', hipY - .05, hipY + .06), ('spine', 'chest', chestY - .08, chestY + .02),
                                        ('chest', 'neck', neckY - .06, neckY - .01), ('neck', 'head', neckY + .0, neckY + .06), ('head', 'head', 0, 1)]):
        mm = m & (seg == k); blend(mm, a, b, (y[mm] - lo) / max(1e-3, hi - lo))
    for side, lb in (('L', 2), ('R', 3)):
        mm = lab == lb
        if not mm.any() or ('sh' + side) not in L: continue
        sh = np.array(L['sh' + side]); wr = np.array(L['wr' + side]); el = (sh + wr) / 2
        p = P[mm][:, :2]; d = wr - sh; t = ((p - sh) @ d) / (d @ d)
        tt = np.zeros(mm.sum()); ia = np.empty(mm.sum(), object)
        sub = np.nonzero(mm)[0]
        for j, tv in zip(sub, t):
            if tv < .08: idx[j, :2] = [B['chest'], B['ua' + side]]; wts[j, :2] = [1 - np.clip(tv / .08 * .5 + .5, 0, 1), np.clip(tv / .08 * .5 + .5, 0, 1)]
            elif tv < .42: idx[j, 0] = B['ua' + side]; wts[j, 0] = 1
            elif tv < .58: s = (tv - .42) / .16; idx[j, :2] = [B['ua' + side], B['fa' + side]]; wts[j, :2] = [1 - s, s]
            elif tv < .92: idx[j, 0] = B['fa' + side]; wts[j, 0] = 1
            else: s = min(1, (tv - .92) / .06); idx[j, :2] = [B['fa' + side], B['hand' + side]]; wts[j, :2] = [1 - s, s]
    for side, lb in (('L', 4), ('R', 5)):
        mm = lab == lb; yy = y[mm]; sub = np.nonzero(mm)[0]
        hip, knee, ank = L['hipY'], L['kneeY'], L['ankleY']
        for j, yv in zip(sub, yy):
            if yv > hip - .04: s = np.clip((hip + .04 - yv) / .08, 0, 1); idx[j, :2] = [B['hips'], B['th' + side]]; wts[j, :2] = [1 - s, s]
            elif yv > knee + .04: idx[j, 0] = B['th' + side]; wts[j, 0] = 1
            elif yv > knee - .04: s = (knee + .04 - yv) / .08; idx[j, :2] = [B['th' + side], B['sh' + side]]; wts[j, :2] = [1 - s, s]
            elif yv > ank + .02: idx[j, 0] = B['sh' + side]; wts[j, 0] = 1
            else: s = np.clip((ank + .02 - yv) / .04, 0, 1); idx[j, :2] = [B['sh' + side], B['ft' + side]]; wts[j, :2] = [1 - s, s]
    z = wts.sum(1) == 0; idx[z, 0] = B['hips']; wts[z, 0] = 1
    wts /= wts.sum(1, keepdims=True)
    return idx, wts

WIND_FLIP = False   # marching cubes on (y, z, x) volumes already winds outward-facing triangles counter-clockwise
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'handL', 'uaR', 'faR', 'handR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR']

if __name__ == '__main__':
    cid, H = sys.argv[1], float(sys.argv[2])
    P, N, Fc, UV, W, lab, meta, sheet, V, geo = build(cid, H)
    L = landmarks(P, lab, meta)
    # anything labelled 'arm' but inside the shoulder line is really torso/back (hair, strands)
    for side, lb in (('L', 2), ('R', 3)):
        if 'sh' + side in L:
            inner = (lab == lb) & (np.abs(P[:, 0]) < abs(L['sh' + side][0]) - .03) & (P[:, 1] > L['sh' + side][1] - .1)
            lab[inner] = 1
    SI, SW_ = skin_weights(P, lab, L, BONES)
    out = f'assets/models3d/{cid}'; os.makedirs(out, exist_ok=True)
    # skin texture: the sheet with its flat background, downsized
    sh = sheet.copy(); sh.thumbnail((2048, 2048)); sh.save(f'{out}/skin.webp', 'WEBP', quality=90)
    blobs = [('position', P, 'f32', 3), ('normal', N.astype(np.float32), 'f32', 3), ('uvA', np.ascontiguousarray(UV[:, :4]), 'f32', 4), ('uvB', np.ascontiguousarray(UV[:, 4:]), 'f32', 4), ('vw', W, 'f32', 4),
             ('skinIndex', SI, 'u16', 4), ('skinWeight', SW_, 'f32', 4), ('index', (Fc[:, ::-1] if WIND_FLIP else Fc).copy(), 'u32', 1)]
    off = 0; hdr = {'attrs': {}, 'meta': meta, 'landmarks': L, 'bones': BONES}
    with open(f'{out}/mesh.bin', 'wb') as fh:
        for name, arr, t, n in blobs:
            b = np.ascontiguousarray(arr).tobytes(); pad = (-len(b)) % 4
            hdr['attrs'][name] = {'offset': off, 'type': t, 'size': n, 'count': int(arr.size)}
            fh.write(b + b'\0' * pad); off += len(b) + pad
    json.dump(hdr, open(f'{out}/mesh.json', 'w'), indent=1)
    print(meta); print({k: (np.round(v, 3).tolist() if isinstance(v, list) else round(v, 3)) for k, v in L.items()})
