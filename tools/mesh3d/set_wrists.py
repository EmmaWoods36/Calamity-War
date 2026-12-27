#!/usr/bin/env python3
"""Wrists where they belong (Overflow Rai, Dec 27 2026: the generator put the right wrist past the fingertips with the fingers pointing up the arm, so the forearm was
pulled out like taffy). Each hand joint moves to the real wrist, the closed fist follows it as one piece, the finger joints line up inside it.   set_wrists.py in.glb out.glb"""
import sys, os, json, struct, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.spatial.transform import Rotation as Ro
g = Glb(sys.argv[1]); j, B = g.j, g.B; ac = j['accessors'][j['skins'][0]['inverseBindMatrices']]; bv = j['bufferViews'][ac['bufferView']]; IB = np.ndarray((ac['count'], 16), np.float32, B, bv.get('byteOffset', 0) + ac.get('byteOffset', 0)); ib = IB.reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); ix = {n.split(':')[-1].replace('mixamorig', ''): k for k, n in enumerate(g.jn)}; M = {n: np.linalg.inv(ib[k]) for n, k in ix.items()}
par = {c: i for i, n in enumerate(j['nodes']) for c in n.get('children', [])}; node = lambda n: g.joints[ix[n]]
prims = [(p, g.acc(p['attributes']['POSITION']).astype(float), g.acc(p['attributes']['JOINTS_0']).astype(int), g.acc(p['attributes']['WEIGHTS_0']).astype(float)) for m in j['meshes'] for p in m['primitives'] if j['materials'][p['material']].get('name') != 'CW_Face']
for s in ('Left', 'Right'):
    fing = [n for n in ix if n.startswith(s + 'Hand')]; ids = [ix[n] for n in fing] + [ix[s + 'ForeArm']]; E_ = M[s + 'ForeArm'][:3, 3]; P = np.vstack([p[1][(p[3] * np.isin(p[2], ids)).sum(1) > .5 * p[3].sum(1)] for p in prims]); d = -(P - E_) @ g.up; low = P[d > np.percentile(d, 82)]; ax = low.mean(0) - E_; ax /= np.linalg.norm(ax); t = (P - E_) @ ax; end = np.percentile(t, 99.5)
    # the wrist: the thinnest slice in the last half of the arm
    ts = np.linspace(.5 * end, .82 * end, 24); wd = [np.percentile(np.linalg.norm((q := P[np.abs(t - x) < .035 * g.H]) - E_ - np.outer((q - E_) @ ax, ax) - (q - E_ - np.outer((q - E_) @ ax, ax)).mean(0), axis=1), 85) for x in ts]; tw = ts[int(np.argmin(wd))]; W0 = E_ + ax * tw; W0 = P[np.abs(t - tw) < .04 * g.H].mean(0); print(s, 'elbow to wrist', round(tw / g.H, 2), 'hand', round((end - tw) / g.H, 2))
    F = M[s + 'ForeArm']; sc = np.linalg.norm(F[:3, :3], axis=0); R = F[:3, :3] / sc; y = R[:, 1]; v = np.cross(y, ax); a = np.arcsin(np.clip(np.linalg.norm(v), 0, 1)); Rh = Ro.from_rotvec(v / max(1e-9, np.linalg.norm(v)) * a).as_matrix() @ R; new = {}; H = np.eye(4); H[:3, :3] = Rh * sc; H[:3, 3] = W0; new[s + 'Hand'] = H; L = end - tw; sx = (g.rt if s == 'Left' else -g.rt)
    for k, f in enumerate(('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')):
        for q in (1, 2, 3, 4):
            n = f'{s}Hand{f}{q}'
            if n not in ix: continue
            m = H.copy(); off = ((k - 1.5) * .11 if f != 'Thumb' else -.30) * L; m[:3, 3] = W0 + ax * L * ((.42 + .16 * q) if f != 'Thumb' else .12 + .13 * q) + Rh[:, 2] * -off; new[n] = m
    for n, m in new.items(): IB[ix[n]] = np.linalg.inv(m).T.ravel()
    M.update(new)
    for n in new:
        pn = par[node(n)]; pm = next((k for k in ix if g.joints[ix[k]] == pn), None); l = np.linalg.inv(M[pm]) @ M[n]; ls = np.linalg.norm(l[:3, :3], axis=0); nd = j['nodes'][node(n)]; nd.pop('matrix', None); nd['translation'] = l[:3, 3].tolist(); nd['rotation'] = Ro.from_matrix(l[:3, :3] / ls).as_quat().tolist(); nd['scale'] = ls.tolist()
    for p, X, J, W in prims:
        w = W / np.maximum(W.sum(1, keepdims=True), 1e-9); arm = (w * np.isin(J, ids)).sum(1); sel = arm > .5; tt = (X[sel] - E_) @ ax; h = np.clip((tt - tw) / (.07 * g.H) + .5, 0, 1); h = h * h * (3 - 2 * h); up = (w * (J == ix[s + 'Arm'])).sum(1)[sel]; J[sel] = [ix[s + 'Hand'], ix[s + 'ForeArm'], ix[s + 'Arm'], 0]; W[sel] = np.stack([h * (1 - up), (1 - h) * (1 - up), up, 0 * h], 1)
def store(i, arr): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = DT[a['componentType']]; x = np.ndarray((a['count'], 4), dt, B, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or 4 * dt().itemsize, dt().itemsize)); x[:] = arr if dt == np.float32 or arr.dtype.kind == 'i' else np.round(arr / np.maximum(arr.sum(1, keepdims=True), 1e-9) * np.iinfo(dt).max)
for p, X, J, W in prims: store(p['attributes']['JOINTS_0'], J); store(p['attributes']['WEIGHTS_0'], W)
del IB; s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
