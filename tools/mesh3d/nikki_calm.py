"""Nikki, less wired (Aaron, Dec 25 2026: "look like she on that stuff"): lids rest on the irises, a hint of a smile; --brown also gives the dark red-brown eyes of her art.
   nikki_calm.py in.glb out.glb [--brown]"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from paintkit import *
brown = '--brown' in sys.argv; g = Glb(sys.argv[1]); j = g.j; B = g.B; mi = next(i for i, m in enumerate(j['materials']) if m.get('name') == 'CW_Face'); m = j['materials'][mi]
tx = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'], j['textures'][m['emissiveTexture']['index']]['source']}
def paint(im0):
    im = im0.astype(np.float32); H, W = im.shape[:2]; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    if brown:
        h = cv2.cvtColor(im0, cv2.COLOR_BGR2HSV).astype(np.float32); w = sum(np.clip((79 - np.hypot(X - c, Y - 308)) / 4, 0, 1) for c in (226, 799)) * np.clip((h[..., 1] - 45) / 30, 0, 1)
        h[..., 0] = 4; h[..., 1] = np.clip(h[..., 1] * 1.05, 0, 205); h[..., 2] *= .6; n = cv2.cvtColor(np.clip(h, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR); im = im * (1 - w[..., None]) + n * w[..., None]
    for c in (226, 799):   # irises 13% bigger: less white showing
        k = 1.13; r = np.hypot(X - c, Y - 308); z = cv2.remap(im, c + (X - c) / k, 308 + (Y - 308) / k, cv2.INTER_CUBIC); ink0 = im.max(2) < 60
        w = np.clip((75 * k - r) / 2.5, 0, 1) * (~(ink0 & (r > 74))) ; w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), .8)[..., None]; im = im * (1 - w) + z * w
    P = Paint(im); put = P.put; S = np.median(im0[430:470, 200:300].reshape(-1, 3), 0)[::-1]; ink = (18, 12, 14)
    for s in (0, 1):
        f = lambda L: [(1025 - x if s else x, y) for x, y in L]
        top = [(112, 206), (140, 194), (210, 190), (272, 208), (325, 258), (370, 334)]; lid = [(74, 232), (112, 236), (170, 239), (228, 244), (286, 266), (334, 306), (367, 342)]
        put(P.fill(np.r_[np.array(spl(f(top))), np.array(spl(f(lid)))[::-1]], 1.6), S * .93)                                   # the lid itself
        put(P.stroke(spl(f([(120, 208), (190, 202), (262, 220), (322, 272)])), (4, 16, 18, 6), 9), S * .6, .3)
        put(P.stroke(spl(f([(x, y + 18) for x, y in lid])), (2, 14, 20, 20, 14, 8, 2), 6), (52, 40, 48), .42)                      # its shadow on the eye
        put(P.stroke(spl(f(lid)), (20, 28, 30, 28, 23, 15, 6), .9), ink)
        low = [(90, 300), (110, 346), (156, 376), (227, 386), (290, 381), (332, 366), (358, 347)]; und = [(66, 300), (84, 352), (130, 404), (227, 428), (320, 412), (354, 378), (366, 350)]
        put(P.fill(np.r_[np.array(spl(f(low))), np.array(spl(f(und)))[::-1]], 2.2), S * .97); put(P.stroke(spl(f(low)), (12, 8, 5, 4, 4, 3, 2), .9), ink, .92)
        for a in ([(102, 334), (86, 344), (70, 346)], [(134, 366), (120, 379), (104, 385)]): put(P.stroke(spl(f(a)), (6, 4, 1), .8), ink, .9)
        put(P.stroke(spl(f([(150, 408), (227, 418), (300, 408)])), (4, 12, 4), 9), S * .72, .3)
    return np.clip(P.o, 0, 255).astype(np.uint8)
for i in tx:
    q = cv2.imencode('.jpg', paint(g.img(i)), [1, 95])[1].tobytes()
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(q))); j['images'][i].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(q)
# rest pose takes a third of her own smile (the smile key gives that third back, so a full smile is unchanged)
def view(ai):
    a = j['accessors'][ai]; v = j['bufferViews'][a['bufferView']]; assert a['componentType'] == 5126 and 'sparse' not in a and v.get('byteStride', 12) == 12
    return np.frombuffer(B, np.float32, a['count'] * 3, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, 3).copy(), v.get('byteOffset', 0) + a.get('byteOffset', 0)
for me in j['meshes']:
    nm = me.get('extras', {}).get('targetNames') or []
    for p in me['primitives']:
        if 'smile' not in nm or 'targets' not in p: continue
        t = p['targets'][nm.index('smile')]['POSITION']; d, od = view(t); v, ov = view(p['attributes']['POSITION'])
        if abs(d).max() == 0: continue
        k = .5; v += d * k; B[ov:ov + v.nbytes] = v.astype(np.float32).tobytes(); d *= 1 - k; B[od:od + d.nbytes] = d.astype(np.float32).tobytes(); print('smile', p.get('material') == mi)
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + B)
