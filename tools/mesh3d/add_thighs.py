#!/usr/bin/env python3
"""Whole thighs under a skirt (new Baburu, Dec 29 2026). Her model only had the strip of leg that shows from the front, so a kick opened a gap above the boot. Two smooth limbs from
hip to below the knee, as wide as the strip that is there, in her own skin colour, carried by the leg joints.   add_thighs.py file.glb"""
import sys, os, json, struct, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from facelib import *
def main(path):
    g = Glb(path); j = g.j; B = bytearray(g.B); nm = [n.replace('mixamorig', '').strip(':_') for n in g.jn]; J = {n: i for i, n in enumerate(nm)}; bind = {k.replace('mixamorig', '').strip(':_'): v.astype(np.float64) for k, v in g.bind.items()}; prims = list(g.prims()); mi, pi, P, U, T, mat = max(prims, key=lambda q: len(q[4])); p = j['meshes'][mi]['primitives'][pi]; S = np.ptp(P @ g.up)
    tx = g.img(j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); h, w = tx.shape[:2]; col = tx[(U[:, 1] * h).astype(int).clip(0, h - 1), (U[:, 0] * w).astype(int).clip(0, w - 1)]; hv = cv2.cvtColor(col[None], cv2.COLOR_BGR2HSV)[0].astype(int); W = g.acc(p['attributes']['WEIGHTS_0']); Jn = g.acc(p['attributes']['JOINTS_0']).astype(int); top = Jn[np.arange(len(P)), W.argmax(1)]; bare = (hv[:, 0] >= 4) & (hv[:, 0] <= 16) & (hv[:, 1] > 80) & (hv[:, 1] < 200) & (hv[:, 2] > 60)
    strip = bare & np.isin(top, [J['LeftUpLeg'], J['RightUpLeg']]); keepT = T[strip[T].sum(1) < 2]   # the ragged strip itself makes room
    X, N, UV, JJ, WW, F = [], [], [], [], [], []; base = 0; R, C = 15, 22
    for s in ('Left', 'Right'):
        a, b, c = bind[s + 'UpLeg'], bind[s + 'Leg'], bind[s + 'Foot']; ax = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); k = bare & (top == J[s + 'UpLeg']); q = P[k] - a; t = q @ ax / L; r = np.linalg.norm(q - np.outer(q @ ax, ax), axis=1); rs = [np.percentile(r[(t > lo) & (t < hi)], 60) if ((t > lo) & (t < hi)).sum() > 8 else np.nan for lo, hi in ((.15, .4), (.4, .65), (.65, .9))]; print(s, 'strip radius', np.round(np.array(rs) / S, 3), int(k.sum()))
        r0 = np.nanmedian(rs) if np.isfinite(rs).any() else .055 * S; r0 = np.clip(r0, .046 * S, .061 * S); uvs = U[k]; mid = uvs[np.linalg.norm(col[k].astype(float) - np.median(col[k], 0), axis=1).argmin()]; e1 = np.cross(ax, g.fwd); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); d2 = (c - b) / np.linalg.norm(c - b)
        for i in range(R):
            u = -.06 + 1.28 * i / (R - 1); ctr = a + (b - a) * min(u, 1) + d2 * max(0, u - 1) * L; rad = r0 * np.interp(u, [-.06, .12, .45, .85, 1.0, 1.22], [.98, 1.04, .98, .80, .74, .62]); wk = np.clip((u - .90) / .2, 0, 1); wk = wk * wk * (3 - 2 * wk); wh = np.clip((.16 - u) / .22, 0, 1) * .6
            for m in range(C + 1): th = 2 * np.pi * m / C; n = np.cos(th) * e1 + np.sin(th) * e2; X.append(ctr + n * rad * (1 if np.sin(th) * (e2 @ g.fwd) > 0 else 1.03) * .965); N.append(n); UV.append(mid); JJ.append([J[s + 'UpLeg'], J[s + 'Leg'], J['Hips'], 0]); WW.append([(1 - wh) * (1 - wk), (1 - wh) * wk, wh, 0])
        for i in range(R - 1):
            for m in range(C): o = base + i * (C + 1) + m; F += [(o, o + 1, o + C + 1), (o + 1, o + C + 2, o + C + 1)]
        base += R * (C + 1)
    X = np.array(X, np.float32); F = np.array(F); N = np.array(N, np.float32); fn = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); F = F if (fn * N[F[:, 0]]).sum() > 0 else F[:, ::-1]
    def put(a, ty, ct, **kw):
        while len(B) % 4: B.append(0)
        a = np.ascontiguousarray(a); j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes)); B.extend(a.tobytes()); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=ct, count=len(a), type=ty, **kw)); return len(j['accessors']) - 1
    p['indices'] = put(keepT.astype(np.uint32).ravel(), 'SCALAR', 5125); print('strip triangles removed', len(T) - len(keepT))
    j['materials'].append(dict(name='CW_Thigh', pbrMetallicRoughness=dict(baseColorTexture=mat['pbrMetallicRoughness']['baseColorTexture'], metallicFactor=0, roughnessFactor=.7)))
    j['meshes'][mi]['primitives'].append(dict(material=len(j['materials']) - 1, indices=put(F.astype(np.uint32).ravel(), 'SCALAR', 5125), attributes=dict(POSITION=put(X, 'VEC3', 5126, min=X.min(0).tolist(), max=X.max(0).tolist()), NORMAL=put(N, 'VEC3', 5126), TEXCOORD_0=put(np.array(UV, np.float32), 'VEC2', 5126), JOINTS_0=put(np.array(JJ, np.uint16), 'VEC4', 5123), WEIGHTS_0=put(np.array(WW, np.float32), 'VEC4', 5126))))
    while len(B) % 4: B.append(0)
    j['buffers'] = [{'byteLength': len(B)}]; Js = json.dumps(j, separators=(',', ':')).encode(); Js += b' ' * (-len(Js) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Js) + len(B)) + struct.pack('<II', len(Js), 0x4E4F534A) + Js + struct.pack('<II', len(B), 0x004E4942) + B); print('thighs', len(F), 'triangles')
if __name__ == '__main__': main(sys.argv[1])
