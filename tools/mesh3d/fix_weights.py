#!/usr/bin/env python3
"""Clean up auto-rig skin weights on Tripo / Mixamo-style GLBs.

Problem it fixes: auto-riggers bind long coats, capes and loose sleeves to whatever bone is closest in the rest pose.
In an A-pose the hands hang right next to a long coat's front panels, so those panels get bound to the hands and
fly up like a slab when the fighter raises a guard.

What it does: any vertex weighted to an arm bone (upper arm, forearm, hand, fingers) that sits farther from that arm's
bone segments than the sleeve/hand radius is re-weighted to the torso, hip and thigh bones nearest to it. Geometry,
UVs, textures and the skeleton are untouched; only JOINTS_0 / WEIGHTS_0 change.

  python3 tools/mesh3d/fix_weights.py in.glb out.glb [--radius 0.06] [--report]
"""
import json, struct, sys, argparse
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def load(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF'
    off, js, bin_ = 12, None, None
    while off < len(b):
        ln, typ = struct.unpack('<II', b[off:off + 8]); chunk = b[off + 8:off + 8 + ln]
        if typ == 0x4E4F534A: js = json.loads(chunk)
        elif typ == 0x004E4942: bin_ = bytearray(chunk)
        off += 8 + ln
    return js, bin_

def save(path, js, bin_):
    j = json.dumps(js, separators=(',', ':')).encode()
    j += b' ' * ((4 - len(j) % 4) % 4); bin_ = bytes(bin_) + b'\0' * ((4 - len(bin_) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bin_
    open(path, 'wb').write(out)

def view(js, bin_, idx):
    a = js['accessors'][idx]; bv = js['bufferViews'][a['bufferView']]
    dt = CT[a['componentType']]; n = NC[a['type']]; start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', 0); item = np.dtype(dt).itemsize * n
    if stride and stride != item:
        raw = np.frombuffer(bin_, np.uint8, a['count'] * stride, start).reshape(a['count'], stride)[:, :item]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n).copy(), (start, stride, dt, n)
    return np.frombuffer(bin_, dt, a['count'] * n, start).reshape(a['count'], n).copy(), (start, 0, dt, n)

def write(bin_, arr, meta):
    start, stride, dt, n = meta; arr = arr.astype(dt)
    if not stride: bin_[start:start + arr.nbytes] = arr.tobytes(); return
    item = np.dtype(dt).itemsize * n
    for i in range(arr.shape[0]): bin_[start + i * stride:start + i * stride + item] = arr[i].tobytes()

def seg_dist(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)

def geo_pass(P, tris, Jn, W, sides, jpos, body, height, R):
    """Second pass: surface distance. A sleeve is reachable from its hand by walking along the arm; a coat panel or
    wide drape that merely hangs next to the hand in the rest pose is only reachable by going up the arm, across the
    shoulder and back down the body. Vertices whose walk from the hand is much longer than the straight line are
    blended toward the body bones (smoothly, so there's no seam). Works on W/Jn in place; returns vertices changed."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra, connected_components
    from scipy.spatial import cKDTree
    # weld split vertices (UV seams) so the surface is one graph
    key = np.round(P / (2e-4 * height)).astype(np.int64)
    _, u = np.unique(key, axis=0, return_inverse=True); u = u.ravel(); nu = u.max() + 1
    Pu = np.zeros((nu, 3)); np.add.at(Pu, u, P); Pu /= np.maximum(np.bincount(u, minlength=nu), 1)[:, None]
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]); a, b = u[e[:, 0]], u[e[:, 1]]
    m = a != b; a, b = a[m], b[m]; d = np.linalg.norm(Pu[a] - Pu[b], axis=1) + 1e-9
    G = coo_matrix((np.r_[d, d], (np.r_[a, b], np.r_[b, a])), shape=(nu, nu)).tocsr()
    ncomp, comp = connected_components(G, directed=False)
    changed = np.zeros(len(P), bool); nb = len(jpos)
    A0, B0 = .05 * height, .07 * height
    for s, (chain, fingers) in sides.items():
        side_bones = set(c for c in chain[1:] if c is not None) | set(fingers)
        armw = np.zeros(len(P))
        for k in range(4): armw += np.where(np.isin(Jn[:, k], list(side_bones)), W[:, k], 0)
        pts = [jpos[c] for c in chain[1:]]
        tips = jpos[fingers] if fingers else np.zeros((0, 3))
        handtip = pts[-1] + (tips.mean(0) - pts[-1]) * 1.4 if len(tips) else pts[-1]
        seeds = np.where(seg_dist(Pu, pts[2], handtip) < .5 * R)[0]
        if len(seeds) < 8: continue
        geo = dijkstra(G, indices=seeds, min_only=True, limit=.8 * height)
        eu, _ = cKDTree(Pu[seeds]).query(Pu)
        seeded = np.zeros(ncomp, bool); seeded[comp[seeds]] = True
        detour = np.where(np.isfinite(geo), geo - eu, 9 * height)
        frac_u = np.clip(1 - (detour - A0) / B0, 0, 1)          # 1 = keep on the arm, 0 = move to the body
        frac_u[~seeded[comp]] = 1                                 # separate shells (e.g. a loose sleeve) are left alone
        frac = frac_u[u]
        sel = np.where((armw > .05) & (frac < .98))[0]
        if not len(sel): continue
        # dense blend for the selected vertices, then back to the 4 strongest influences
        M = np.zeros((len(sel), nb))
        for k in range(4): np.add.at(M, (np.arange(len(sel)), Jn[sel, k].astype(np.int64)), W[sel, k])
        sb = list(side_bones); moved = M[:, sb].sum(1) * (1 - frac[sel]); M[:, sb] *= frac[sel][:, None]
        bp = jpos[body]; dd = np.linalg.norm(P[sel, None, :] - bp[None], axis=2); order = np.argsort(dd, 1)[:, :3]
        w = 1 / np.maximum(np.take_along_axis(dd, order, 1), 1e-4) ** 2; w /= w.sum(1, keepdims=True)
        for k in range(3): np.add.at(M, (np.arange(len(sel)), np.array(body)[order[:, k]]), moved * w[:, k])
        top = np.argsort(-M, 1)[:, :4]; tw = np.take_along_axis(M, top, 1); tw /= np.maximum(tw.sum(1, keepdims=True), 1e-9)
        Jn[sel] = top.astype(Jn.dtype); W[sel] = tw; changed[sel] = True
    return int(changed.sum())

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--radius', type=float, default=.06, help='sleeve/hand radius as a fraction of model height')
    ap.add_argument('--no-geo', action='store_true', help='skip the surface-distance pass (v3 behaviour)')
    ap.add_argument('--report', action='store_true'); o = ap.parse_args()
    js, bin_ = load(o.src)
    skin = js['skins'][0]; joints = skin['joints']; names = [js['nodes'][j].get('name', '') for j in joints]
    ibm, _ = view(js, bin_, skin['inverseBindMatrices'])
    # joint positions in mesh (bind) space: inverse(IBM) translation (glTF matrices are column-major)
    jpos = np.array([np.linalg.inv(m.reshape(4, 4).T)[:3, 3] for m in ibm])
    import re
    low = [re.sub(r'^mixamorig[:_]?', '', n.lower().split(':')[-1]) for n in names]   # 'mixamorig:LeftArm' and exporter-sanitised 'mixamorigLeftArm'
    def J(key): return next((i for i, n in enumerate(low) if n == key.lower()), None)
    sides = {}
    for s in ('Left', 'Right'):
        chain = [J(s + 'Shoulder'), J(s + 'Arm'), J(s + 'ForeArm'), J(s + 'Hand')]
        fingers = [i for i, n in enumerate(low) if n.startswith(s.lower() + 'hand') and n != s.lower() + 'hand']
        if None in chain[1:]: continue
        sides[s] = (chain, fingers)
    arm_bones = set()
    for s, (chain, fingers) in sides.items(): arm_bones |= set(c for c in chain[1:] if c is not None) | set(fingers)
    body = [J(k) for k in ('Hips', 'Spine', 'Spine1', 'Spine2', 'LeftUpLeg', 'RightUpLeg', 'Neck', 'Head') if J(k) is not None]
    H = jpos[:, :].max(0) - jpos[:, :].min(0); height = float(H.max())
    R = o.radius * height
    total = 0
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            at = prim['attributes']
            if 'JOINTS_0' not in at: continue
            P, _ = view(js, bin_, at['POSITION']); Jn, jm = view(js, bin_, at['JOINTS_0']); W, wm = view(js, bin_, at['WEIGHTS_0'])
            W = W.astype(np.float64)
            if W.max() > 1.5: W = W / 255.0 if W.max() <= 255 else W / 65535.0
            arm_w = np.zeros(len(P))
            for k in range(4): arm_w += np.where(np.isin(Jn[:, k], list(arm_bones)), W[:, k], 0)
            cand = arm_w > .05
            # distance to the arm chains (upper arm, forearm, hand + finger reach)
            dmin = np.full(len(P), np.inf)
            for s, (chain, fingers) in sides.items():
                pts = [jpos[c] for c in chain[1:]]
                tips = jpos[fingers] if fingers else np.zeros((0, 3))
                handtip = pts[-1] + (tips.mean(0) - pts[-1]) * 1.4 if len(tips) else pts[-1]
                for a, b in ((pts[0], pts[1]), (pts[1], pts[2]), (pts[2], handtip)):
                    dmin = np.minimum(dmin, seg_dist(P, a, b))
            # anything bound to an arm but hanging below the fingertips (the lowest point of an arm in the rest pose)
            # can't be sleeve or hand: it's coat, skirt, drape or hair
            hip = jpos[J('Hips')]; headj = jpos[J('Head')] if J('Head') is not None else jpos.max(0)
            up = (headj - hip); up /= np.linalg.norm(up)
            tipH = min(float((jpos[f] - hip) @ up) for s2, (ch, fing) in sides.items() for f in (fing or [ch[-1]]))
            below = ((P - hip) @ up) < tipH - .015 * height
            # ...and nothing on an arm rises above the shoulder in the rest pose: collars, hoods and hair up there are body
            shH = max(float((jpos[ch[1]] - hip) @ up) for s2, (ch, fing) in sides.items())
            above = ((P - hip) @ up) > shH + .03 * height
            bad = cand & ((dmin > R) | (below & (dmin > R * .35)) | above)
            n = int(bad.sum()); total += n
            if n:
                # re-weight to the nearest body bones (inverse-distance over the 3 closest)
                bp = jpos[body]; idx = np.where(bad)[0]
                d = np.linalg.norm(P[idx, None, :] - bp[None, :, :], axis=2)
                order = np.argsort(d, axis=1)[:, :3]
                dd = np.take_along_axis(d, order, 1); w = 1 / np.maximum(dd, 1e-4) ** 2; w /= w.sum(1, keepdims=True)
                newJ = np.zeros((len(idx), 4), Jn.dtype); newW = np.zeros((len(idx), 4))
                newJ[:, :3] = np.array(body)[order]; newW[:, :3] = w
                # keep any non-arm influence the vertex already had, blended in
                keep = ~np.isin(Jn[idx], list(arm_bones)) & (W[idx] > 0)
                Jn[idx] = newJ; Wn = newW
                W[idx] = Wn
            if not o.no_geo and prim.get('mode', 4) == 4:
                # indexed or plain triangle list (the browser FBX converter writes plain lists)
                tris = view(js, bin_, prim['indices'])[0] if 'indices' in prim else np.arange(len(P) - len(P) % 3)
                g = geo_pass(P, tris.reshape(-1, 3).astype(np.int64), Jn, W, sides, jpos, body, height, R)
                total += g
                if o.report: print(f"surface-distance pass: {g} more vertices moved toward the body")
            # write back (renormalised)
            W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
            write(bin_, Jn, jm)
            acc = js['accessors'][at['WEIGHTS_0']]
            if acc['componentType'] == 5126: write(bin_, W.astype(np.float32), wm)
            elif acc['componentType'] == 5121: write(bin_, np.round(W * 255).astype(np.uint8), wm)
            else: write(bin_, np.round(W * 65535).astype(np.uint16), wm)
            if o.report: print(f"vertices {len(P)}, arm-weighted {int(cand.sum())}, rebound to body {n} (radius {R:.4f}, height {height:.3f})")
    js.setdefault('asset', {})['extras'] = dict(js.get('asset', {}).get('extras', {}), cwWeightFix=f'arm radius {o.radius}')
    save(o.dst, js, bin_)
    print(f'{o.dst}: rebound {total} vertices from arm bones to the body')

if __name__ == '__main__':
    main()
