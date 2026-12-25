"""Small changes to faces that are otherwise left as they are (Amber, Dec 25 2026: "you were in the right direction with the eyes you had already, you just needed to close the distance").
small_fix.py eyes in.glb out.glb '{"x":[[from],[to]],"y":[[from],[to]],"end":938,"nose":560,"bot":405,"lash":1}'   slide the eyes and brows on the mesh, nothing repainted
small_fix.py iris in.glb out.glb '{"c":[235,320],"r":78,"k":0.7,"sat":1.5,"hue":4}'                              deeper iris colour only
small_fix.py matte in.glb out.glb '{}'                                                                       skin stops shining, picture untouched"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import PchipInterpolator, LinearNDInterpolator
mode, src, dst, o = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4]); g = Glb(src); j = g.j; B = g.B
def setimg(i, a):
    q = cv2.imencode('.jpg', a, [1, 95])[1].tobytes()
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(q))); j['images'][i].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(q)
S_ = lambda t: j['textures'][t['index']]['source']
if mode == 'matte':
    for m in j['materials']:
        p = m.get('pbrMetallicRoughness', {})
        if 'metallicRoughnessTexture' not in p or 'baseColorTexture' not in p: continue
        c = g.img(S_(p['baseColorTexture'])); mr = g.img(S_(p['metallicRoughnessTexture'])); c = cv2.resize(c, (mr.shape[1], mr.shape[0]), interpolation=cv2.INTER_AREA); h = cv2.cvtColor(cv2.GaussianBlur(c, (0, 0), 1.5), cv2.COLOR_BGR2HSV).astype(int); sk = ((h[..., 0] < 20) & (h[..., 1] > 35) & (h[..., 1] < 190) & (h[..., 2] > 60)).astype(np.uint8); sk = cv2.morphologyEx(sk, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); w = cv2.GaussianBlur(sk.astype(np.float32), (0, 0), 2)[..., None]; print('skin share', round(float(sk.mean()), 3)); setimg(S_(p['metallicRoughnessTexture']), (mr * (1 - w) + np.float32([0, 205, 255]) * w).astype(np.uint8))
        if 'normalTexture' in m: n = g.img(S_(m['normalTexture'])); w2 = cv2.resize(w, (n.shape[1], n.shape[0])).reshape(n.shape[0], n.shape[1], 1) * o.get('flat', .6); setimg(S_(m['normalTexture']), (n * (1 - w2) + np.float32([255, 128, 128]) * w2).astype(np.uint8))
else:
    m = next(m for m in j['materials'] if m.get('name') == 'CW_Face'); mid = j['materials'].index(m); tx = {S_(m['pbrMetallicRoughness']['baseColorTexture']), S_(m['emissiveTexture'])}
    for i in tx:
        a = g.img(i).copy(); H, W = a.shape[:2]; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
        if mode == 'iris':
            h = cv2.cvtColor(a, cv2.COLOR_BGR2HSV).astype(np.float32); w = sum(np.clip((1 - np.hypot(X - cx, Y - o['c'][1]) / o['r']) * 8, 0, 1) for cx in (o['c'][0], W - o['c'][0])) * np.clip((h[..., 1] - 30) / 40, 0, 1) * ((h[..., 0] > 80) & (h[..., 0] < 130)); h[..., 0] += o['hue']; h[..., 1] = np.clip(h[..., 1] * o['sat'], 0, 235); h[..., 2] *= o['k']; n = cv2.cvtColor(np.clip(h, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR); w = w[..., None]; a = (a * (1 - w) + n * w).astype(np.uint8)
        if o.get('tuckglint'):   # the highlight goes under the lash line instead of lying over it (it showed as a white dot in a blink)
            gx, gy, r, yy = o['tuckglint']; k = (np.clip(r - np.hypot(X - gx, Y - gy), 0, 1) * np.clip(yy + (gx - X) * o.get('slope', 0) - Y, 0, 1))[..., None]; a = (a * (1 - k) + np.float32([12, 10, 14]) * k).astype(np.uint8)
        if o.get('lash'):
            for q in o['lash']:
                for s in (1, -1): t = np.linspace(0, 1, 40)[:, None]; p0, p1, p2 = [np.array([W / 2 + s * (x - W / 2), y]) for x, y in q]; c = (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t ** 2 * p2; [cv2.circle(a, (int(v[0] * 16), int(v[1] * 16)), int(16 * r), (14, 11, 15), -1, cv2.LINE_AA, 4) for v, r in zip(c, np.linspace(7.5, 1, 40))]
        setimg(i, a); cv2.imwrite('/tmp/sf.png', a)
    if mode == 'eyes':
        f, fy = PchipInterpolator(*np.array(o['x'], float)), PchipInterpolator(*np.array(o['y'], float))
        for me in j['meshes']:
            for p in me['primitives']:
                if p.get('material') != mid: continue
                at = p['attributes']; get = lambda n: (lambda ac, bv, k: np.ndarray((ac['count'], k), np.float32, B, bv.get('byteOffset', 0) + ac.get('byteOffset', 0), (bv.get('byteStride', 0) or 4 * k, 4)))(j['accessors'][at[n]], j['bufferViews'][j['accessors'][at[n]]['bufferView']], 2 if n == 'TEXCOORD_0' else 3)
                P, N = get('POSITION'), get('NORMAL'); uv = get('TEXCOORD_0').astype(float) * [W, H]; ok = uv[:, 1] < o['end'] - 12; _, ix = np.unique(np.round(uv[ok], 2), axis=0, return_index=True); ix = np.nonzero(ok)[0][ix]; LP, LN = LinearNDInterpolator(uv[ix], P[ix].astype(float)), LinearNDInterpolator(uv[ix], N[ix].astype(float)); dx = uv[:, 0] - W / 2; q = np.clip((o['nose'] - 30 - uv[:, 1]) / (o['nose'] - 30 - o['bot']), 0, 1); q = q * q * (3 - 2 * q) * ok; to = np.c_[W / 2 + dx + (np.sign(dx) * f(np.minimum(np.abs(dx), W / 2)) - dx) * q, uv[:, 1] + (fy(np.clip(uv[:, 1], 0, o['y'][0][-1])) - uv[:, 1]) * ok * (uv[:, 1] < o['y'][0][-1]) * np.clip((W / 2 - np.abs(dx)) / 40, 0, 1)]; edge = np.abs(dx) >= W / 2 - 1; to[edge] = uv[edge]
                mv = np.nonzero(np.abs(to - uv).max(1) > .05)[0]; a, b = LP(to[mv]), LP(uv[mv]); fin = np.isfinite(a + b).all(1); P[mv[fin]] += (a - b)[fin].astype(np.float32); n = LN(to[mv[fin]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); N[mv[fin]] = n.astype(np.float32); ac = j['accessors'][at['POSITION']]; ac['min'], ac['max'] = P.min(0).tolist(), P.max(0).tolist(); print('moved', int(fin.sum()), 'left', int((~fin).sum()))
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + B)
