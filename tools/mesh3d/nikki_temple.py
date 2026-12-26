"""Nikki, last touch-ups (Amber, Dec 26 2026: "clean these up too... above and below her eyebrow"): the ledge of her first face at the end of the brow is smoothed flat, its leftover smudge and dots are painted as skin, and stray skin-coloured bits in her curls become hair.   nikki_temple.py in.glb out.glb   (after nikki_gaps.py)"""
import sys, os, json, struct, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nikki_ears.py')).read()
exec(src[src.index('from facelib'):src.index('side = []')])
p = next(p for m in j['meshes'] for p in m['primitives'] if j['materials'][p['material']].get('name') in ('body', 'CW_Head')); mt = j['materials'][p['material']]
P = g.acc(p['attributes']['POSITION']).astype(float); N = g.acc(p['attributes']['NORMAL']).astype(float); uv = g.acc(p['attributes']['TEXCOORD_0']); T = g.acc(p['indices']).reshape(-1, 3).astype(int); X = np.c_[(P @ rt - mid), (P @ up - h0), (P @ fw - f0)] / S
ii = j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; im = g.img(ii).astype(np.float32); H, W = im.shape[:2]
at = lambda t: im[(uv[t].mean(1)[:, 1] % 1 * H).astype(int), (uv[t].mean(1)[:, 0] % 1 * W).astype(int)]
c = at(T); skin = (c[:, 2] > 95) & (c[:, 2] - c[:, 0] > 24); sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
# 1. the ledge: smooth the skin of her left temple, corners shared by position
_, idx, inv = np.unique(np.round(X, 3), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V = X[idx].copy(); C = X[T].mean(1); r = (C[:, 0] > .26) & (C[:, 1] > .5) & (C[:, 1] < 1.12) & (C[:, 2] > -.4) & (C[:, 2] < .3) & (X[T][..., 0].max(1) < .56) & skin; R = inv[T[r]]
E = np.unique(np.sort(np.concatenate([R[:, [0, 1]], R[:, [1, 2]], R[:, [2, 0]]]), 1), axis=0); E = E[E[:, 0] != E[:, 1]]; w = sm(.72, .82, V[:, 1]) * sm(1.06, .97, V[:, 1]) * sm(-.27, -.14, V[:, 2]); deg = np.bincount(E.ravel(), minlength=len(V)); pin = np.zeros(len(V), bool); pin[inv[T[~r]]] = True; w[pin] = 0   # corners shared with her hair stay put, so nothing tears
V0 = V.copy()
for _ in range(10):
    s = np.zeros_like(V); np.add.at(s, E[:, 0], V[E[:, 1]]); np.add.at(s, E[:, 1], V[E[:, 0]]); k = deg > 1; V[k, 0] += (s[k, 0] / deg[k] - V[k, 0]) * .6 * w[k]   # sideways only
V[:, 0] = V0[:, 0] + np.clip(V[:, 0] - V0[:, 0], -.045, .045)
n = np.zeros_like(V); f3 = np.cross(V[R[:, 1]] - V[R[:, 0]], V[R[:, 2]] - V[R[:, 0]]); [np.add.at(n, R[:, q], f3) for q in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
for _ in range(3): s = n.copy(); np.add.at(s, E[:, 0], n[E[:, 1]]); np.add.at(s, E[:, 1], n[E[:, 0]]); n = s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12)
M = np.stack([rt, up, fw]); u = np.unique(T[r]); u = u[deg[inv[u]] > 1]; old = P[u].copy(); P[u] = rt * mid + up * h0 + fw * f0 + (V[inv[u]] * S) @ M; nn = n[inv[u]] @ M; nn *= np.sign((nn * N[u]).sum(1).sum() or 1); ww = np.maximum(w[inv[u]], .6 * sm(.5, .62, V[inv[u], 1]) * sm(1.0, .86, V[inv[u], 1]))[:, None]; N[u] = N[u] * (1 - ww) + nn * ww; N[u] /= np.linalg.norm(N[u], axis=1, keepdims=True); print('temple corners', len(u), 'moved at most', (np.linalg.norm(P[u] - old, axis=1).max() / S).round(3))
p['attributes']['POSITION'] = put(P.astype(np.float32), 'VEC3', 5126); p['attributes']['NORMAL'] = put(N.astype(np.float32), 'VEC3', 5126)
# 2. where every bit of texture sits on her head
pos = np.full((H, W, 3), 99., np.float32)
for t in T[(C[:, 1] > -.3) & (C[:, 1] < 1.8) & (abs(C[:, 0]) < 1.6)]:
    q = (uv[t] % 1) * [W, H]
    if np.ptp(q, axis=0).max() > W * .2: continue
    a, b = np.floor(q.min(0) - 3).astype(int).clip(0), np.ceil(q.max(0) + 4).astype(int); b = np.minimum(b, [W, H]); xx, yy = np.meshgrid(np.arange(a[0], b[0]) + .5, np.arange(a[1], b[1]) + .5); d = np.linalg.det(np.c_[q[1] - q[0], q[2] - q[0]])
    if abs(d) < 1e-6: continue
    l1 = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (yy - q[0, 1]) * (q[2, 0] - q[0, 0])) / d; l2 = ((q[1, 0] - q[0, 0]) * (yy - q[0, 1]) - (q[1, 1] - q[0, 1]) * (xx - q[0, 0])) / d; l0 = 1 - l1 - l2; ins = np.minimum(np.minimum(l0, l1), l2); pad = 3 / max(np.sqrt(abs(d)), 1.); z = pos[a[1]:b[1], a[0]:b[0]]; m = (ins >= 0) | ((ins > -pad) & (z[..., 0] > 50)); z[m] = (l0[..., None] * X[t[0]] + l1[..., None] * X[t[1]] + l2[..., None] * X[t[2]])[m]
x, h, f = pos[..., 0], pos[..., 1], pos[..., 2]; ax = abs(x); lum = im.max(2); on = ax < 50
sk = np.median(im[on & (ax < .3) & (h > .93) & (h < 1.1) & (lum > 120)], 0); hr = np.median(im[on & (lum < 80) & (im[..., 2] > im[..., 1] * 1.4) & (h > .3)], 0); print('skin', sk[::-1], 'hair', hr[::-1])
face = on & (f > -.16) & (h > .55) & (ax < .50) & (h < 1.13 - 1.1 * np.clip(ax - .36, 0, 1)); near = cv2.morphologyEx(((lum > 110) & (im[..., 2] - im[..., 0] > 40) & on).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))) > 0; face &= near & (x > .05)   # real skin with a mark on it, never a lock of hair
bad = cv2.dilate((face & (lum < sk.max() - 12)).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32) * face; bad = np.maximum(cv2.GaussianBlur(bad, (0, 0), 1.2), bad)[..., None]; out = im * (1 - bad) + sk * bad
tan = (on & (f < -.2) & (h > -.15)) * np.where(f < -.36, sm(.455, .49, ax), sm(.50, .545, ax)) * sm(60, 85, lum) * (im[..., 1] > im[..., 2] * .42); tan = cv2.GaussianBlur(tan.astype(np.float32), (0, 0), 1.)[..., None] * on[..., None]; out = out * (1 - tan) + hr * (.75 + .25 * np.clip(lum / 140, 0, 1.4))[..., None] * tan
edge = on & (ax > .36) & (ax < .56) & (h > .4) & (h < 1.3) & (f > -.6); L = out.max(2); gray = edge & (L > 14) & (L < 125) & (out[..., 2] - out[..., 0] < .3 * out[..., 2]); k = np.clip((L - hr.max()) / (sk.max() - hr.max()), 0, 1)[..., None]; out = np.where(gray[..., None], hr * (1 - k) * np.clip(L / hr.max(), .5, 1)[..., None] + sk * k, out); print('skin repainted', int((bad > .5).sum()), 'made hair', int((tan > .5).sum()), 'gray rim', int(gray.sum()))
def img(i, a): b = cv2.imencode('.jpg', np.clip(a, 0, 255).astype(np.uint8), [1, 95])[1].tobytes(); [B.append(0) for _ in range(-len(B) % 4)]; j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(b))); j['images'][i].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(b)
img(ii, out)
if 'normalTexture' in mt: ni = j['textures'][mt['normalTexture']['index']]['source']; nm = g.img(ni).astype(np.float32); fl = cv2.resize(cv2.GaussianBlur((face & (sm(.5, .6, h) > .5)).astype(np.float32), (0, 0), 3), nm.shape[1::-1])[..., None]; img(ni, nm * (1 - fl) + np.float32([255, 128, 128]) * fl); print('relief flattened')
# keep only the data the model still uses (each edit had left its old copy in the file)
ua = set()
for m in j['meshes']:
    for q in m['primitives']: ua |= {q['indices']} if 'indices' in q else set(); ua |= set(q['attributes'].values()); [ua.update(t.values()) for t in q.get('targets', [])]
ua |= {k['inverseBindMatrices'] for k in j.get('skins', []) if 'inverseBindMatrices' in k}; [ua.update((k['input'], k['output'])) for an in j.get('animations', []) for k in an['samplers']]
ua = sorted(ua); am = {o: i for i, o in enumerate(ua)}; acc = [j['accessors'][o] for o in ua]
for m in j['meshes']:
    for q in m['primitives']:
        if 'indices' in q: q['indices'] = am[q['indices']]
        q['attributes'] = {k: am[v] for k, v in q['attributes'].items()}
        if 'targets' in q: q['targets'] = [{k: am[v] for k, v in t.items()} for t in q['targets']]
for k in j.get('skins', []):
    if 'inverseBindMatrices' in k: k['inverseBindMatrices'] = am[k['inverseBindMatrices']]
for an in j.get('animations', []):
    for k in an['samplers']: k['input'], k['output'] = am[k['input']], am[k['output']]
hold = [a for a in acc if 'bufferView' in a] + [x for a in acc if 'sparse' in a for x in (a['sparse']['indices'], a['sparse']['values'])] + [i for i in j['images'] if 'bufferView' in i]; nb, nv, seen = bytearray(), [], {}
for a in hold:
    o = a['bufferView']
    if o not in seen: v = dict(j['bufferViews'][o]); nb.extend(b'\0' * (-len(nb) % 4)); q0 = v.get('byteOffset', 0); d = B[q0:q0 + v['byteLength']]; v['byteOffset'] = len(nb); nb.extend(d); seen[o] = len(nv); nv.append(v)
    a['bufferView'] = seen[o]
print('file data', len(B) >> 10, 'KB ->', len(nb) >> 10, 'KB'); j['accessors'], j['bufferViews'], B = acc, nv, nb
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + B)
