"""Nikki after nikki_ears.py: no more see-through gaps (Amber, Dec 26 2026: "fix the gray specs"). Dark hair behind the ears, a closed hairline, and the pale smudges on her hair painted over.   nikki_gaps.py in.glb out.glb"""
import sys, os, json, struct, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nikki_ears.py')).read()
exec(src[src.index('from facelib'):src.index('side = []')]); exec(src[src.index('hj = next'):src.index("em = json.loads")])   # same measurements and helpers
lin = lambda c: [float((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in np.asarray(c, float) / 255]
hair = []; ftx = g.img(j['textures'][j['materials'][fp['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); done = set()
for m in j['meshes']:
    for p in m['primitives']:
        mt = j['materials'][p['material']]
        if mt.get('name', '').startswith('CW_') and mt['name'] != 'CW_Head' or 'baseColorTexture' not in mt.get('pbrMetallicRoughness', {}): continue
        P = g.acc(p['attributes']['POSITION']).astype(float); uv = g.acc(p['attributes']['TEXCOORD_0']); T = g.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); ii = j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; im = g.img(ii); Hh, Ww = im.shape[:2]
        x = im[(uv[T][..., 1] % 1 * Hh).astype(int).clip(0, Hh - 1), (uv[T][..., 0] % 1 * Ww).astype(int).clip(0, Ww - 1)].astype(float); c = np.median(x, 1); h = (P[T].mean(1) @ up - h0) / S; q = (h > -.9) & (c[:, 2] < 110) & (c[:, 2] > c[:, 1] * 1.25) & (c[:, 1] < 60) & (P[T].mean(1) @ rt * 0 == 0)
        if q.sum() < 2000 or ii in done: continue
        done.add(ii); hair.append(c[q]); mk = np.zeros((Hh, Ww), np.uint8); [cv2.fillConvexPoly(mk, np.round((t % 1) * [Ww, Hh]).astype(np.int32), 1) for t in uv[T[q]] if np.ptp(t % 1, axis=0).max() < .2]
        # only smudges fully inside the hair: lighter than hair ever is, and small
        f = im.astype(np.float32); lum = f.max(2); pale = ((lum > 118) & (mk > 0)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(pale, np.ones((3, 3), np.uint8))); big = np.zeros(n, bool); big[1:] = st[1:, 4] < (Ww * .035) ** 2; nk = np.zeros((Hh, Ww), np.uint8); [cv2.fillConvexPoly(nk, np.round((t % 1) * [Ww, Hh]).astype(np.int32), 1) for t in uv[T[~q]] if np.ptp(t % 1, axis=0).max() < .2]; big &= np.bincount(lab.ravel(), nk.ravel(), n) < .05 * np.maximum(st[:, 4], 1);   # never skin or cloth
        w = cv2.GaussianBlur(cv2.dilate((big[lab]).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32) * mk * (1 - nk), (0, 0), 1.5)[..., None]
        ok = ((lum < 95) & (mk > 0)).astype(np.float32); k = Ww / 60; base = cv2.GaussianBlur(f * ok[..., None], (0, 0), k) / (cv2.GaussianBlur(ok, (0, 0), k)[..., None] + 1e-4); base = np.where(base.max(2, keepdims=True) > 20, base, np.median(c[q], 0)); out_ = np.clip(f * (1 - w) + base * w, 0, 255).astype(np.uint8); print(mt['name'], 'hair triangles', int(q.sum()), 'smudged pixels', int((w > .5).sum()))
        b = cv2.imencode('.jpg', out_, [1, 94])[1].tobytes()
        while len(B) % 4: B.append(0)
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(b))); j['images'][ii].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(b)
hc = np.median(np.concatenate(hair), 0)[::-1] * .62; sc = np.median(ftx[430:470, 60:140].reshape(-1, 3), 0)[::-1]; print('hair', hc.round(), 'skin', sc)
def mat(n, c): j['materials'].append(dict(name=n, doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[*lin(c), 1], metallicFactor=0, roughnessFactor=.95))); return len(j['materials']) - 1
def dome(ce, rx, ry, rz, a0=0., a1=np.pi, n=20, k=36):   # an ellipsoid: across, up, front to back
    a, t = np.meshgrid(np.linspace(a0 + .02, a1 - .02, n), np.linspace(0, 2 * np.pi, k, endpoint=False), indexing='ij'); return a, t, rt * (mid + ce[0]) + up * (h0 + ce[1]) + fw * (f0 + ce[2]) + (np.sin(a) * np.cos(t))[..., None] * rt * rx + (np.sin(a) * np.sin(t))[..., None] * up * ry - np.cos(a)[..., None] * fw * rz
hm = mat('CW_HairBack', hc)
_, _, V = dome((0, .54 * S, -.98 * S), .86 * S, .80 * S, .36 * S); add('CW_HairBack', V.reshape(-1, 3), grid(V), hm)   # behind the ears, well inside her hair
em = json.loads(json.dumps(j['materials'][fp['material']])); em['name'] = 'CW_Skull'; em['doubleSided'] = True; em.pop('alphaMode', None); j['materials'].append(em); sm = len(j['materials']) - 1
_, _, V = dome((0, .80 * S, -.42 * S), .432 * S, .42 * S, .48 * S); v = V.reshape(-1, 3); add('CW_Skull', v, grid(V), sm, np.ones(len(v)), (.10, .42))   # just under the skin: closes the hairline
if '--jaw' in sys.argv: _, _, V = dome((0, .36 * S, -.56 * S), .37 * S, .30 * S, .42 * S); v = V.reshape(-1, 3); add('CW_Jaw', v, grid(V), sm, np.ones(len(v)), (.10, .42))   # the Sports head was open under the cheek
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + B)
