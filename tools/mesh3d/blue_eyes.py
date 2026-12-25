"""Akila and Semuda have blue eyes (Amber, Dec 25 2026): recolours only the irises, in the cut-outs, the select cards and Akila's models.
Run once on brown/pink originals: python3 tools/mesh3d/blue_eyes.py"""
import cv2, numpy as np, json, struct
IR = {'akila': (((317, 508), (21, 26), 0), ((446.7, 482), (20, 27), 0)), 'semuda': (((321.5, 379.5), (13.5, 12.5), 0), ((407, 337), (14.5, 14), 0))}   # centre and radii in the 720x928 cut-out
def blue(bgr, mask, hue, gain, sat=1., pink=False):
    h = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32); s0 = h[..., 1]; w = (mask * np.clip((s0 - 45) / 40, 0, 1))[..., None]; w = w * ((h[..., :1] > 128) & (h[..., :1] < 172)) if pink else w   # pink irises only, never the skin under them
    o = h.copy(); o[..., 0] = hue; o[..., 1] = np.clip(s0 * sat, 0, 235); o[..., 2] = np.clip(h[..., 2] * gain, 0, 255); o = cv2.cvtColor(np.clip(o, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
    return np.clip(bgr * (1 - w) + o * w + .5, 0, 255).astype(np.uint8)
def mask(shape, E, M=None):
    m = np.zeros(shape[:2], np.float32); k = 1 if M is None else float(np.hypot(M[0, 0], M[1, 0]))
    for c, r, a in E: p = np.array(c) if M is None else M @ [*c, 1]; cv2.ellipse(m, (int(p[0] * 16), int(p[1] * 16)), (int(r[0] * k * 16), int(r[1] * k * 16)), a, 0, 360, 1, -1, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(m, (0, 0), .8 * k)
OPT = {'akila': dict(hue=106, gain=1.35, sat=.95), 'semuda': dict(hue=102, gain=1.0, sat=.85, pink=True)}
if __name__ == '__main__':
    sift = cv2.SIFT_create(contrastThreshold=.01)
    for n, E in IR.items():
        p = f'assets/cutouts/{n}.webp'; c = cv2.imread(p, -1); ref = c[..., :3].copy()
        for f in (f'assets/select_cards/{n}_select.png', f'assets/select_cards/web/{n}.webp'):
            im = cv2.imread(f, -1); a, da = sift.detectAndCompute(cv2.cvtColor(ref, 6), None); b, db = sift.detectAndCompute(cv2.cvtColor(im[..., :3], 6), None); g = [u for u, v in cv2.BFMatcher().knnMatch(da, db, k=2) if u.distance < .75 * v.distance]
            M, inl = cv2.estimateAffinePartial2D(np.float32([a[u.queryIdx].pt for u in g]), np.float32([b[u.trainIdx].pt for u in g]), ransacReprojThreshold=3); print(f, int(inl.sum()), M.round(3).tolist()); im[..., :3] = blue(im[..., :3], mask(im.shape, E, M), **OPT[n])
            cv2.imwrite(f, im, [cv2.IMWRITE_WEBP_QUALITY, 92] if f.endswith('webp') else [])
        c[..., :3] = blue(ref, mask(c.shape, E), **OPT[n]); cv2.imwrite(p, c, [cv2.IMWRITE_WEBP_QUALITY, 92])
    for f, I in (('akila', (3, 4)), ('akila_sports', (9, 10))):
        p = f'assets/models3d/akila/{f}.glb'; d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = bytearray(d[28 + n:])
        for i in I:
            v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); im = cv2.imdecode(np.frombuffer(B[o:o + v['byteLength']], np.uint8), 1); k = im.shape[1] / 700
            im = blue(im, mask(im.shape, [((x * k, 250 * k), (59 * k, 59 * k), 0) for x in (163, 537)]), 106, 1.3, 1.35); q = cv2.imencode('.jpg', im, [1, 95])[1].tobytes()
            while len(B) % 4: B.append(0)
            j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(q))); j['images'][i]['bufferView'] = len(j['bufferViews']) - 1; B += q
        while len(B) % 4: B.append(0)
        j['buffers'][0]['byteLength'] = len(B); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + B)
