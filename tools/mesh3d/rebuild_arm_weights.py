#!/usr/bin/env python3
"""Rebuild the skin weights of both arms from the skeleton (v1.31.1: Miwa, whose upper arms were bound to the spine, thigh and
neck bones, so the arm folded and stretched whenever it moved). Only JOINTS_0 / WEIGHTS_0 of the body mesh change.

Along the arm every point belongs to shoulder -> upper arm -> forearm -> hand, with a short blend at each joint. Toward the torso a blend zone
runs through the armpit. Fingers keep their own weights. Points that belong to hair (head weight, --hair) are left alone.
Lengths are in upper-arm lengths. --check prints how much of each upper arm follows torso or leg bones."""
import json, struct, argparse, sys
import numpy as np
T = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--pit', type=float, default=.26, help='inner edge of the arm, distance from the bone'); ap.add_argument('--gap', type=float, default=.09); ap.add_argument('--back', type=float, default=9, help='ignore points further behind the bone than this')
ap.add_argument('--hair', type=float, default=.5); ap.add_argument('--max', type=float, default=9, help='ignore points further from the bone than this (loose sleeves, skirts)'); A = ap.parse_args()
raw = open(A.src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); b = bytearray(raw[28 + n:])
def loc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); c = C[a['type']]; return a, t, c, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or c * t.itemsize
def view(i): a, t, c, o, s = loc(i); return np.ndarray((a['count'], c), t, b, o, (s, t.itemsize))
sm = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (c - a), 0, 1))
mi = max(range(len(j['meshes'])), key=lambda i: sum(j['accessors'][p['attributes']['POSITION']]['count'] for p in j['meshes'][i]['primitives'])); at = j['meshes'][mi]['primitives'][0]['attributes']
node = next(x for x in j['nodes'] if x.get('mesh') == mi); sk = j['skins'][node['skin']]; nm = [j['nodes'][k]['name'].replace('mixamorig', '').strip(':_') for k in sk['joints']]
ibm = view(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); pos = np.array([np.linalg.inv(m)[:3, 3] for m in ibm]); ix = {k: i for i, k in enumerate(nm)}
P = view(at['POSITION']).astype(float); Jv, Wv = view(at['JOINTS_0']), view(at['WEIGHTS_0']); D = np.zeros((len(P), len(nm)))
W = Wv.astype(float); W /= W.sum(1, keepdims=True); np.add.at(D, (np.repeat(np.arange(len(P)), 4), Jv.astype(int).ravel()), W.ravel()); D0 = D.copy()
prim = j['meshes'][mi]['primitives'][0]; TRI = (view(prim['indices']) if 'indices' in prim else np.arange(len(P))).reshape(-1, 3).astype(int); WELD = np.unique(np.round(P, 4), axis=0, return_inverse=True)[1].ravel()
headW = D[:, [i for i, k in enumerate(nm) if k.startswith('Head') or 'Bind' in k or 'Hair' in k]].sum(1); changed = np.zeros(len(P), bool)
def bad(D, s):
    a, f = pos[ix[s + 'Arm']], pos[ix[s + 'ForeArm']]; d = f - a; L = np.linalg.norm(d); t = (P - a) @ d / L ** 2; r = np.linalg.norm(P - a - t[:, None] * d, axis=1) / L; m = (t > .35) & (t < .8) & (r < .3)
    ok = [i for i, k in enumerate(nm) if k.startswith(s) and 'Leg' not in k and 'Foot' not in k and 'Toe' not in k]; return round(float(1 - D[m][:, ok].sum(1).mean()), 3)
before = [bad(D, s) for s in ('Left', 'Right')]
for s in ('Left', 'Right'):
    iS, iA, iF, iH = (ix[s + k] for k in ('Shoulder', 'Arm', 'ForeArm', 'Hand')); a, f, h = pos[iA], pos[iF], pos[iH]; L = np.linalg.norm(f - a); out = np.sign(a[0] - pos[ix['Hips']][0])
    u = (f - a) / L; v = (h - f) / np.linalg.norm(h - f); hand = [i for i, k in enumerate(nm) if k.startswith(s + 'Hand')]; R = P - a
    t = R @ u / L; e = (P - f) @ ((u + v) / np.linalg.norm(u + v)) / L; w = (P - h) @ v / L                                   # along the upper arm, past the elbow, past the wrist
    nin = np.array([-out * -u[2], 0, 0]); nin = np.array([u[2] * out, 0, -u[0] * out]); nin /= np.linalg.norm(nin)                   # in the front plane, square to the arm, toward the body
    inn = np.where(t < 1, R @ nin, (P - f) @ (lambda q: q / np.linalg.norm(q))(np.array([v[2] * out, 0, -v[0] * out]))) / L; side = (P[:, 0] - pos[ix['Hips']][0]) * out / L
    k = sm(.1, .5, t); lo, hi = .06 + (A.pit - .06) * k, A.pit + A.gap * k
    arm = (1 - sm(0, 1, (inn - lo) / (hi - lo))) * sm(-.32, .2, t) * (side > .05)                                                     # 1 = all arm, 0 = body
    dist = np.where(t < 1, np.linalg.norm(R - np.clip(t, 0, 1)[:, None] * L * u, axis=1), np.linalg.norm(P - f - np.clip((P - f) @ v, 0, None)[:, None] * v, axis=1)) / L
    use = (D[:, hand].sum(1) < .6) & (arm > .002) & (headW < A.hair) & (R[:, 1] / L < A.back) & ((dist < A.max) | (w > 0))
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components   # only what hangs together with the shoulder: a scabbard or skirt beside the arm stays with the body
    core = use & ((arm > .35) | (w > 0)); e2 = TRI[core[TRI].all(1)]; m = coo_matrix((np.ones(len(e2) * 2), (np.r_[WELD[e2[:, 0]], WELD[e2[:, 1]]], np.r_[WELD[e2[:, 1]], WELD[e2[:, 2]]])), shape=(WELD.max() + 1,) * 2); lab = connected_components(m, directed=False)[1][WELD]
    top = core & (t > .05) & (t < .6) & (dist < .45); good = [c for c in np.unique(lab[top]) if (lab[top] == c).sum() > max(8, .02 * top.sum())]; use &= ~core | np.isin(lab, good)
    fore, wr = sm(-.17, .17, e), sm(-.12, .1, w); N = np.zeros((use.sum(), len(nm))); H = D[use][:, hand]; H[:, 0] += 1e-6; H /= H.sum(1, keepdims=True); q = wr[use]; H = H * q[:, None]
    N[:, hand] = H; N[:, iF] += fore[use] * (1 - q); N[:, iA] += (1 - fore[use]) * (1 - q)
    body = D[use].copy(); body[:, [i for i, k in enumerate(nm) if not (k in (s + 'Shoulder', 'Spine', 'Spine1', 'Spine2', 'Neck'))]] = 0; body[:, iS] += .02 + .9 * sm(.2, -.1, t[use]); body /= body.sum(1, keepdims=True)   # the rest: this shoulder and the chest, never legs or head
    D[use] = N * arm[use][:, None] + body * (1 - arm[use][:, None]); changed |= use
o = np.argsort(-D, axis=1)[:, :4]; w4 = np.take_along_axis(D, o, 1); w4 /= w4.sum(1, keepdims=True); c = changed
Jv[c] = o[c]; Wv[c] = (np.round(w4[c] * np.iinfo(Wv.dtype).max) if Wv.dtype.kind == 'u' else w4[c]); js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(A.dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(b)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(b), 0x004E4942) + bytes(b))
print(f'{A.dst}: {c.sum()} of {len(P)} points; upper arm not following the arm: before {before}, after {[bad(D, s) for s in ("Left", "Right")]}')
