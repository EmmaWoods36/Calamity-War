"""Nikki had no ears, only a few stray spikes where they should be. This takes the spikes off and gives her real ears and the gold hoops of her art.   nikki_ears.py in.glb out.glb"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
g = Glb(sys.argv[1]); j = g.j; B = g.B; up, rt, fw = [np.asarray(v, float) for v in (g.up, g.rt, g.fwd)]
fn = next(n for n in j['nodes'] if 'mesh' in n and any(j['materials'][p['material']].get('name') == 'CW_Face' for p in j['meshes'][n['mesh']]['primitives'])); fp = j['meshes'][fn['mesh']]['primitives'][0]; F = g.acc(fp['attributes']['POSITION']); mid = (F @ rt).max() / 2 + (F @ rt).min() / 2; h0, f0 = (F @ up).min(), (F @ fw).min(); S = (F @ up).max() - h0
def put(a, typ, ct, target=None):
    while len(B) % 4: B.append(0)
    q = a.tobytes(); v = dict(buffer=0, byteOffset=len(B), byteLength=len(q)); j['bufferViews'].append({**v, **({'target': target} if target else {})}); B.extend(q); ac = dict(bufferView=len(j['bufferViews']) - 1, componentType=ct, count=len(a), type=typ)
    if typ == 'VEC3': ac.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    j['accessors'].append(ac); return len(j['accessors']) - 1
side = []
for m in j['meshes']:   # stray skin-coloured spikes beside the head
    for p in m['primitives']:
        mt = j['materials'][p['material']]
        if mt.get('name') == 'CW_Face' or 'baseColorTexture' not in mt.get('pbrMetallicRoughness', {}): continue
        P = g.acc(p['attributes']['POSITION']).astype(float); uv = g.acc(p['attributes']['TEXCOORD_0']); T = g.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); im = g.img(j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); Hh, Ww = im.shape[:2]; c = uv[T].mean(1) % 1; x = im[(c[:, 1] * Hh).astype(int).clip(0, Hh - 1), (c[:, 0] * Ww).astype(int).clip(0, Ww - 1)][:, ::-1].astype(float)
        skin = (x[:, 0] > 90) & (x[:, 0] - x[:, 2] > 24) & (x[:, 1] > x[:, 2] + 6) & (x[:, 1] > .45 * x[:, 0]); L = abs(P[T] @ rt - mid); h = (P[T] @ up - h0) / S; f = (P[T] @ fw - f0) / S; area = (h.mean(1) > -.05) & (h.mean(1) < .95) & (f.mean(1) < .12) & (f.mean(1) > -.75)
        q = skin & area; side.append(np.c_[L[q].mean(1), h[q].mean(1), f[q].mean(1)]); nn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); nn = abs(nn @ rt) / np.maximum(np.linalg.norm(nn, axis=1), 1e-15); bad = q & (L.max(1) > .49 * S) & (h.mean(1) < .8) & ((nn < .7) | (L.max(1) > .56 * S));   # things that stick out, not the side of the head itself
        print(end='') or  print(mt.get('name'), 'spikes', int(bad.sum()))
        if bad.any(): p['indices'] = put(T[~bad].astype(np.uint32).ravel(), 'SCALAR', 5125, 34963)
sd = np.concatenate(side); k = (sd[:, 1] > .3) & (sd[:, 1] < .75) & (sd[:, 2] < -.2) & (sd[:, 2] > -.6) & (sd[:, 0] < .5 * S); wall = .408 * S; print('measured', np.median(sd[k, 0]) / S if k.any() else None)   # half the head's width at the ears, measured on the fighter; Sports wears the same head
hj = next(i for i, x in enumerate(j['skins'][0]['joints']) if j['nodes'][x].get('name', '').lower().endswith('head'))
def grid(V, wrap=True):   # rings x around -> triangles
    a, b = V.shape[:2]; i = np.arange(a * b).reshape(a, b); n = np.roll(i, -1, 1); return np.concatenate([np.stack([i[:-1], i[1:], n[1:]], -1).reshape(-1, 3), np.stack([i[:-1], n[1:], n[:-1]], -1).reshape(-1, 3)])
def add(name, V, T, mat, col=None, uvc=None):
    n = np.zeros_like(V); c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, q], c) for q in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); N = len(V); at = dict(POSITION=put(V.astype(np.float32), 'VEC3', 5126), NORMAL=put(n.astype(np.float32), 'VEC3', 5126), TEXCOORD_0=put(np.tile(np.float32(uvc or (.5, .5)), (N, 1)), 'VEC2', 5126), JOINTS_0=put(np.tile(np.uint16([hj, 0, 0, 0]), (N, 1)), 'VEC4', 5123), WEIGHTS_0=put(np.tile(np.float32([1, 0, 0, 0]), (N, 1)), 'VEC4', 5126))
    if col is not None: at['COLOR_0'] = put(np.c_[np.repeat(col[:, None], 3, 1), np.ones(N)].astype(np.float32), 'VEC4', 5126)
    j['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=put(T.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), material=mat)])); j['nodes'].append(dict(name=name, mesh=len(j['meshes']) - 1, skin=fn['skin'])); par = next((x for x in j['nodes'] if j['nodes'].index(fn) in x.get('children', [])), None); (par['children'] if par else j['scenes'][j.get('scene', 0)]['nodes']).append(len(j['nodes']) - 1)
em = json.loads(json.dumps(j['materials'][fp['material']])); em['name'] = 'CW_Ear'; em['doubleSided'] = True; em.pop('alphaMode', None); j['materials'].append(em); ear_m = len(j['materials']) - 1
j['materials'].append(dict(name='CW_Hoop', pbrMetallicRoughness=dict(baseColorFactor=[.83, .55, .16, 1], metallicFactor=.35, roughnessFactor=.32), emissiveFactor=[.10, .06, .015])); hoop_m = len(j['materials']) - 1
G = lambda x, s: np.exp(-(x / s) ** 2); hgt, wid = .40 * S, .235 * S
for s in (1, -1):
    out = rt * s; o = rt * mid + out * (wall if s > 0 else wall + .035 * S) + up * (h0 + .50 * S) + fw * (f0 - .36 * S); a = .20; u, w = up * np.cos(a) - fw * np.sin(a), fw * np.cos(a) + up * np.sin(a)   # leaning back a little
    r, th = np.meshgrid(np.linspace(.02, 1, 16), np.linspace(0, 2 * np.pi, 44, endpoint=False), indexing='ij'); c, d = np.cos(th), np.sin(th); y = np.where(d > 0, .5, .5) * hgt * d; x = .5 * wid * c * (1 + .22 * d) * np.where((d < 0) & (c < 0), 1 - .28 * d * d, 1.) - .06 * wid * np.where(d < -.6, 1, 0) * 0
    back = np.clip((.55 - c) / .5, 0, 1); toprim = np.clip((d + .75) / .5, 0, 1) * np.clip(1.5 - np.clip(c, 0, 1) * np.clip(-d + .2, 0, 1) * 3, 0, 1)
    z = .020 * S * np.sqrt(np.clip(1 - r ** 6, 0, 1)) + .040 * S * G(r - .87, .10) * toprim + .026 * S * G(r - .58, .11) * back * np.clip(.9 + d * .6, 0, 1) - .034 * S * G(r * np.hypot(1, .0) , .36) + .030 * S * G(np.hypot(r * c - .72, r * d + .12), .20) + .026 * S * G(np.hypot(r * c + .02, r * d + .86), .24)
    X, Yy = x * r, y * r; z = z + (.5 - X / wid) * .085 * S; V = o + X[..., None] * w + Yy[..., None] * u + z[..., None] * out
    sh = 1 - .42 * G(r, .34) - .22 * G(r - .73, .07) * toprim * back; rim = V[-1]; bk = rim - out * .035 * S + (o - rim) * .10; bk2 = o + (rim - o) * .55 - out * .06 * S; bk2 += out * ((o - bk2) @ out)[:, None] * .6
    A = np.concatenate([V, bk[None], bk2[None]]); col = np.concatenate([sh, sh[-1:] * .9, sh[-1:] * .62]); T = grid(A); T = T if s > 0 else T[:, ::-1]
    n0 = np.cross(A.reshape(-1, 3)[T[60, 1]] - A.reshape(-1, 3)[T[60, 0]], A.reshape(-1, 3)[T[60, 2]] - A.reshape(-1, 3)[T[60, 0]]) @ out; T = T if n0 > 0 else T[:, ::-1]
    add(f'CW_Ear_{"L" if s > 0 else "R"}', A.reshape(-1, 3), T, ear_m, col.reshape(-1), (.10, .47))
    R, t = .115 * S, .0115 * S; e = o - u * .445 * hgt + out * .055 * S; ce = e - up * R * .93; p, q = np.meshgrid(np.linspace(0, 2 * np.pi, 41), np.linspace(0, 2 * np.pi, 10, endpoint=False), indexing='ij'); rad = up[None, None] * np.cos(p)[..., None] + (fw * .93 + out * .36)[None, None] * np.sin(p)[..., None]; ax = np.cross(up, fw * .93 + out * .36); ax /= np.linalg.norm(ax); H3 = ce + rad * (R + t * np.cos(q))[..., None] + ax * (t * np.sin(q))[..., None]; T = grid(H3); v = H3.reshape(-1, 3); T = T if np.cross(v[T[3, 1]] - v[T[3, 0]], v[T[3, 2]] - v[T[3, 0]]) @ (v[T[3]].mean(0) - (ce + rad[0, 0] * R)) > 0 else T[:, ::-1]; add(f'CW_Hoop_{"L" if s > 0 else "R"}', v, T, hoop_m)
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + B)
