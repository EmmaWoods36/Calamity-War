#!/usr/bin/env python3
"""Rebind long hair (locs, braids) on a Tripo auto-rigged GLB so it follows the head and spine only.

Problem it fixes: the auto-rigger binds long locs to whatever bone is nearest in the A-pose, so locs hanging past the
shoulders follow the upper arms and locs down the back follow the thighs. When the fighter crouches or raises a guard,
those triangles stretch into flat pink sheets between the hair and the limb.

What it does: finds the hair vertices by the colour they sample from the base-colour texture (a hue band you pass),
then weights them to Head / Neck / Spine2 / Spine1 / Spine / Hips by height, blended so there is no seam. Arms and
legs no longer move the hair. Geometry, UVs, textures and the skeleton are untouched; only JOINTS_0 / WEIGHTS_0 change.

  python3 tools/mesh3d/rebind_hair.py in.glb out.glb --hue 320 10 [--sat .35] [--val .2] [--report]

Hue band wraps past 360 (320..10 = magenta through red). Check the result in glb-test.html before enabling it.
"""
import argparse, colorsys, io, sys
import numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fix_weights import load, save, view, write

SPINE = ['mixamorigHips', 'mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2', 'mixamorigNeck', 'mixamorigHead']

def texture(js, b, prim):
    mat = js['materials'][prim['material']]; ti = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    im = js['images'][js['textures'][ti]['source']]; bv = js['bufferViews'][im['bufferView']]
    o = bv.get('byteOffset', 0)
    return np.asarray(Image.open(io.BytesIO(bytes(b[o:o + bv['byteLength']]))).convert('RGB')).astype(np.float32) / 255

def prim_triangles(js, b, prim, n):
    if 'indices' in prim: I, _ = view(js, b, prim['indices']); return I.reshape(-1, 3).astype(np.int64)
    return np.arange(n - n % 3, dtype=np.int64).reshape(-1, 3)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--hue', type=float, nargs=2, required=True, help='hair hue band in degrees, e.g. 320 10')
    ap.add_argument('--sat', type=float, default=.35); ap.add_argument('--val', type=float, default=.2)
    ap.add_argument('--grow', type=int, default=2, help='passes that spread the hair label to neighbouring triangles')
    ap.add_argument('--report', action='store_true'); o = ap.parse_args()
    js, b = load(o.src); skin = js['skins'][0]; names = [js['nodes'][j].get('name', '') for j in skin['joints']]
    ibm, _ = view(js, b, skin['inverseBindMatrices']); ibm = ibm.reshape(-1, 4, 4)
    jpos = np.array([np.linalg.inv(m.T)[:3, 3] for m in ibm])            # joint bind positions in mesh space
    idx = {n: names.index(n) for n in SPINE if n in names}
    if len(idx) < len(SPINE): sys.exit('skeleton is missing spine bones: %s' % [n for n in SPINE if n not in idx])
    total = 0
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            A = prim['attributes']
            if 'JOINTS_0' not in A: continue
            P, _ = view(js, b, A['POSITION']); UV, _ = view(js, b, A['TEXCOORD_0'])
            J, jm = view(js, b, A['JOINTS_0']); W, wm = view(js, b, A['WEIGHTS_0'])
            T = texture(js, b, prim); H, Wd = T.shape[:2]
            C = T[np.clip(((UV[:, 1] % 1) * (H - 1)).astype(int), 0, H - 1), np.clip(((UV[:, 0] % 1) * (Wd - 1)).astype(int), 0, Wd - 1)]
            hsv = np.array([colorsys.rgb_to_hsv(*c) for c in C]); hue = hsv[:, 0] * 360
            lo, hi = o.hue; inband = (hue >= lo) & (hue <= hi) if lo <= hi else (hue >= lo) | (hue <= hi)
            hair = inband & (hsv[:, 1] >= o.sat) & (hsv[:, 2] >= o.val)
            # grow the label across the mesh so dark gaps between locs and the loc roots go with the hair:
            # vertices at the same position (Tripo exports are often unindexed) share one label, and a triangle that is
            # mostly hair becomes all hair. Then every copy of a position gets the same weights, so nothing tears open.
            key = np.round(P / (np.ptp(P, 0).max() * 1e-5)).astype(np.int64)
            _, wid = np.unique(key, axis=0, return_inverse=True); wid = wid.ravel()
            tri = prim_triangles(js, b, prim, len(P))
            for _ in range(o.grow):
                hp = np.zeros(wid.max() + 1, bool); np.logical_or.at(hp, wid, hair); hair = hp[wid]
                ht = hair[tri].sum(1) >= 2; hair[tri[ht].ravel()] = True
            hp = np.zeros(wid.max() + 1, bool); np.logical_or.at(hp, wid, hair); hair = hp[wid]
            # height axis = the spine's direction (Tripo exports are often Z-up in mesh space)
            up = jpos[idx['mixamorigHead']] - jpos[idx['mixamorigHips']]; up /= np.linalg.norm(up)
            h = P @ up; levels = [(jpos[idx[n]] @ up, idx[n]) for n in SPINE]   # ascending: hips .. head
            NJ, NW = np.zeros_like(J), np.zeros_like(W)
            for i in np.nonzero(hair)[0]:
                z = h[i]
                if z >= levels[-1][0]: NJ[i, 0] = levels[-1][1]; NW[i, 0] = 1; continue
                if z <= levels[0][0]: NJ[i, 0] = levels[0][1]; NW[i, 0] = 1; continue
                for k in range(len(levels) - 1):
                    z0, j0 = levels[k]; z1, j1 = levels[k + 1]
                    if z0 <= z <= z1:
                        t = (z - z0) / max(z1 - z0, 1e-9); NJ[i, :2] = [j1, j0]; NW[i, :2] = [t, 1 - t]; break
            J[hair] = NJ[hair]; W[hair] = NW[hair]
            write(b, J, jm); write(b, W, wm); total += int(hair.sum())
            if o.report: print('%s: %d of %d vertices rebound as hair' % (mesh.get('name') or 'mesh', hair.sum(), len(P)))
    save(o.dst, js, b); print('rebound %d hair vertices -> %s' % (total, o.dst))

if __name__ == '__main__': main()
