"""Shared by make_face.py: read a rigged GLB, find which way it faces, and draw its head straight from the front."""
import json, struct, numpy as np, cv2
DT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def bare(g):   # triangles of arms, hands, neck, head and legs: where skin can be
    for mi, m in enumerate(g.j['meshes']):
        for p in m['primitives']:
            at = p['attributes']
            if 'TEXCOORD_0' not in at: continue
            Jn, W = g.acc(at['JOINTS_0']), g.acc(at['WEIGHTS_0']); T = g.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(Jn)).reshape(-1, 3); top = np.array(g.jn)[Jn[np.arange(len(Jn)), W.argmax(1)]]; limb = np.array([bool(__import__('re').search('arm|hand|neck|head|leg', t, 2)) for t in top]); yield g.acc(at['TEXCOORD_0']), T[limb[T].all(1)]
def tone(tx, UT, cs, cf):   # skin of colour cs becomes cf, only on those triangles, cloth and whites left alone
    tx = tx.astype(np.float32); Hh, Ww = tx.shape[:2]; mk = np.zeros((Hh, Ww), np.uint8)
    for U, T in UT: [cv2.fillConvexPoly(mk, np.round(U[t] * [Ww, Hh]).astype(np.int32), 1) for t in T]
    mk = cv2.dilate(mk, np.ones((3, 3), np.uint8)); r = lambda c: np.stack([np.log((c[..., 2] + 4) / (c[..., 1] + 4)), np.log((c[..., 0] + 4) / (c[..., 1] + 4))], -1); lum = tx.max(-1) / cs.max(); w = np.exp(-((((r(tx) - r(cs)) ** 2).sum(-1) / .16 ** 2) ** 1.5)) * np.clip((lum - .22) / .2, 0, 1) * np.clip((1.24 - lum) / .08, 0, 1) * mk; w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1)[..., None]; return np.clip(tx * (1 - w) + tx * (cf / cs) * w, 0, 255).astype(np.uint8)
class Glb:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.B = bytearray(b[28 + n:]); j = s.j
        s.nm = [x.get('name', '') for x in j['nodes']]; s.joints = j['skins'][0]['joints'] if j.get('skins') else []; s.jn = [s.nm[x] for x in s.joints]; ib = s.acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4); s.bind = {n: np.linalg.inv(ib[k].T)[:3, 3] for k, n in enumerate(s.jn)}
        # up and forward in the model's own bind space
        f = lambda r: next((v for k, v in s.bind.items() if __import__('re').search(r, k, 2)), None); s.head = f(r'(^|[^a-z])(mixamorig:?)?head$'); hips = f(r'hips$|pelvis$'); toe, foot = f(r'left_?toe_?base$|toe.*l$'), f(r'left_?foot$'); up = s.head - hips; ua = int(np.argmax(np.abs(up))); us = np.sign(up[ua]); fw = (toe - foot) if toe is not None and foot is not None else np.zeros(3); fw = fw.copy(); fw[ua] = 0; fa = int(np.argmax(np.abs(fw))) if np.abs(fw).max() > 1e-5 else (2 if ua == 1 else 1); fs = np.sign(fw[fa]) if np.abs(fw).max() > 1e-5 else (1 if ua == 1 else -1)
        xa = 3 - ua - fa; s.up, s.fwd = np.eye(3)[ua] * us, np.eye(3)[fa] * fs; s.rt = np.cross(s.up, s.fwd)   # rt = the character's left = viewer's right
        s.H = abs((s.head - hips) @ s.up)
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; dt = DT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt().itemsize; return np.ndarray((a['count'], c), dt, s.B, o, (st, dt().itemsize)).copy()
    ov = None
    def img(s, i):
        if s.ov and i in s.ov: return s.ov[i]
        v = s.j['bufferViews'][s.j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return cv2.imdecode(np.frombuffer(s.B[o:o + v['byteLength']], np.uint8), 1)
    def prims(s):   # every skinned primitive as (mesh, prim, pos, uv, tris, material)
        for mi, m in enumerate(s.j['meshes']):
            for pi, p in enumerate(m['primitives']):
                P = s.acc(p['attributes']['POSITION']).astype(np.float64); T = s.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); yield mi, pi, P, s.acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else None, T, s.j['materials'][p['material']] if 'material' in p else {}
    def view(s, W=900, span=.62, cy=.16):   # front view of the head: span and centre height in hips-to-head units
        u = s.H * span; k = W / u; o = s.head + s.up * s.H * cy; return lambda P: np.stack([(P - o) @ s.rt * k + W / 2, W / 2 - (P - o) @ s.up * k, (P - o) @ s.fwd * k], -1)
    def draw(s, W=900, **kw):
        V = s.view(W, **kw); col = np.full((W, W, 3), 90, np.uint8); zb = np.full((W, W), -1e9, np.float32); tid = np.full((W, W, 2), -1, np.int32)
        for k_, (mi, pi, P, U, T, mat) in enumerate(s.prims()):
            S = V(P); t3 = S[T]; ok = (t3[..., 0].max(1) > 0) & (t3[..., 0].min(1) < W) & (t3[..., 1].max(1) > 0) & (t3[..., 1].min(1) < W) & (t3[..., 2].max(1) > -W * .25); bt = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture'); tex = s.img(s.j['textures'][bt['index']]['source']) if bt else np.full((4, 4, 3), 160, np.uint8)
            for t in np.nonzero(ok)[0]:
                v = t3[t]; a = np.maximum(np.floor(v[:, :2].min(0)).astype(int), 0); e = np.minimum(np.ceil(v[:, :2].max(0)).astype(int) + 1, W)
                if (e <= a).any(): continue
                den = (v[1, 1] - v[2, 1]) * (v[0, 0] - v[2, 0]) + (v[2, 0] - v[1, 0]) * (v[0, 1] - v[2, 1])
                if abs(den) < 1e-6: continue
                gx, gy = np.meshgrid(np.arange(a[0], e[0]) + .5, np.arange(a[1], e[1]) + .5); l0 = ((v[1, 1] - v[2, 1]) * (gx - v[2, 0]) + (v[2, 0] - v[1, 0]) * (gy - v[2, 1])) / den; l1 = ((v[2, 1] - v[0, 1]) * (gx - v[2, 0]) + (v[0, 0] - v[2, 0]) * (gy - v[2, 1])) / den; l2 = 1 - l0 - l1; z = l0 * v[0, 2] + l1 * v[1, 2] + l2 * v[2, 2]; sl = (slice(a[1], e[1]), slice(a[0], e[0])); m = (l0 >= 0) & (l1 >= 0) & (l2 >= 0) & (z > zb[sl])
                if not m.any(): continue
                zb[sl][m] = z[m]; tid[sl][m] = (k_, t)
                if U is not None: uv = l0[m][:, None] * U[T[t, 0]] + l1[m][:, None] * U[T[t, 1]] + l2[m][:, None] * U[T[t, 2]]; h, w = tex.shape[:2]; uv = uv % 1.0; col[sl][m] = tex[(uv[:, 1] * h).astype(int).clip(0, h - 1), (uv[:, 0] * w).astype(int).clip(0, w - 1)]
        return col, zb, tid
