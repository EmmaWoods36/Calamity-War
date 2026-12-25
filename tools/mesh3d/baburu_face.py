"""Baburu reworked (Amber, Dec 25 2026: "just overhaul that"): her own drawn eyes stay, turned green and half-lidded like Aaron's art; arched brows, full natural lips, soft shading.
The shape itself comes from nose_up.py afterwards.   baburu_face.py in.glb out.glb"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from paintkit import *
g = Glb(sys.argv[1]); j = g.j; B = g.B; m = next(m for m in j['materials'] if m.get('name') == 'CW_Face'); tx = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'], j['textures'][m['emissiveTexture']['index']]['source']}
def heal(im, boxes, end):
    bad = np.zeros(im.shape[:2], np.uint8)
    for a, b, c, e in boxes: bad[b:e, a:c] = 1
    good = (1 - bad).astype(np.float32); good[end - 8:] = 0; acc, wt = np.zeros_like(im), np.zeros(im.shape[:2], np.float32)
    for sg, w in ((16, 1), (60, .03), (160, .002)): acc += w * cv2.GaussianBlur(im * good[..., None], (0, 0), sg); wt += w * cv2.GaussianBlur(good, (0, 0), sg)
    f = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 5)[..., None]; return im * (1 - f) + acc / (wt + 1e-6)[..., None] * f
def paint(im0):
    im = im0.astype(np.float32); H, W = im.shape[:2]; end = 1060; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    im = heal(im, ((50, 96, 440, 214), (584, 96, 974, 214), (150, 414, 230, 452), (794, 414, 874, 452), (300, 710, 730, 885)), end)   # brows, cheek dots, mouth
    h = cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)   # iris: brown -> the art's green
    w = sum(np.clip((1 - np.hypot(X - cx, (Y - 306)) / 64) * 10, 0, 1) for cx in (244, 779)) * np.clip((h[..., 1] - 40) / 30, 0, 1); h[..., 0] = 41 + (h[..., 0] - 15) * .4; h[..., 1] = np.clip(h[..., 1] * 1.12, 0, 185); h[..., 2] = np.clip(h[..., 2] * .98, 0, 255); n = cv2.cvtColor(np.clip(h, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR); w = w[..., None]; im = im * (1 - w) + n * w
    P = Paint(im); G, put = P.G, P.put; S = np.median(im0[500:560, 250:330].reshape(-1, 3), 0)[::-1]; dk, lt = S * [.58, .47, .44], np.minimum(255, S * 1.2 + 10)
    for s in (1, -1):
        f = lambda L: [(512 + s * (x - 512), y) for x, y in L]
        lid = spl(f([(654, 334), (700, 282), (760, 256), (830, 247), (900, 256), (948, 268)])); put(P.stroke(lid + [0, 5], (5, 17, 25, 27, 24, 12), .8), (18, 12, 14)); put(P.stroke(lid + [0, 24], (2, 12, 16, 16, 10, 2), 7), (60, 48, 58), .38)   # heavier lid resting on the iris
        put(P.stroke(spl(f([(676, 262), (740, 222), (826, 206), (910, 220)])), (2, 6, 7, 2), 1.6), dk * .75, .8); put(P.stroke(spl(f([(690, 240), (770, 200), (860, 190), (930, 214)])), (12, 44, 46, 14), 16), (112, 52, 34), .34)
        P.brow(f([(622, 182), (680, 146), (765, 112), (856, 94), (944, 130)]), (18, 34, 32, 23, 3), (32, 36, 26), 5)
        put(G(512 + s * 300, 560, 120, 52, -s * .4), (176, 78, 52), .16); put(G(512 + s * 360, 730, 170, 90, -s * .55), dk, .17)
        put(P.stroke(spl(f([(566, 330), (546, 430), (548, 560)])), (10, 14, 8), 11), dk, .24)
    mo = spl([(374, 759), (440, 763), (512, 765), (584, 763), (650, 759)]); xl, ym = mo.T; t = (xl - xl.min()) / np.ptp(xl) * 2 - 1; cup = np.exp(-(t / .12) ** 2) * .22; up = ym - 50 * np.clip(1 - np.abs(t) ** 1.7, 0, 1) ** .95 * (1 - cup); lo = ym + 82 * np.clip(1 - np.abs(t) ** 2.2, 0, 1) ** .9; L1, L2 = P.fill(np.r_[np.c_[xl, up], mo[::-1]], 2.2), P.fill(np.r_[mo, np.c_[xl, lo][::-1]], 2.4); c1, c2 = (124, 56, 46), (158, 78, 62)
    put(G(512, lo.max() + 16, 84, 13), dk, .32); put(L1, c1, .93); put(L2, c2, .93); put(L2 * np.clip((Y - lo.max() + 26) / 26, 0, 1)[..., None], c1, .6); put(L2 * G(512, 808, 84, 15), (204, 122, 100), .5); put(L2 * G(536, 802, 32, 6), (240, 190, 172), .5); put(L1 * G(512, 736, 60, 9), (170, 92, 76), .35); put(P.stroke(mo, (3, 6, 8, 6, 3), 1.1), (54, 20, 18), .9)
    k = np.clip((end - Y) / 5, 0, 1)[..., None]; return np.clip(P.o * k + im0 * (1 - k), 0, 255).astype(np.uint8)
for i in tx:
    a = paint(g.img(i)); cv2.imwrite('/tmp/bab.png', a); q = cv2.imencode('.jpg', a, [1, 95])[1].tobytes()
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(q))); j['images'][i].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(q)
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + B)
