"""Semuda, turned up (Aaron, Dec 25 2026: "not quite bad bitch yet"). Repaints only the flat picture of her face, on the same eye and mouth lines so every
expression still fits: heavier lids and wing, one clean arched brow each, icy eyes, fuller glossy lips with a smirk, cheekbones, a beauty mark.
semuda_glam.py in.glb out.glb [dy]   dy: how much lower the features sit in this version's picture"""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import splprep, splev
src, dst = sys.argv[1:3]; g = Glb(src); j = g.j; m = next(m for m in j['materials'] if m.get('name') == 'CW_Face'); tx = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'], j['textures'][m['emissiveTexture']['index']]['source']}; M = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
def paint(im0):
    H, W = im0.shape[:2]; SK = M.get('skin', 1040); im = im0.astype(np.float32); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); SS = 2
    ax, bx, ay, by, my, mk = M.get('ax', 1.), M.get('bx', 0.), M.get('ay', 1.), M.get('by', 0.), M.get('my', 0.), M.get('mk', 1.)
    e_ = lambda p: (p[0] * ax + bx, p[1] * ay + by); l_ = lambda p: (512 + (p[0] - 512) * mk, p[1] + my)
    out = np.empty_like(im); med = np.median(im[int(860 + my):int(930 + my), 350:680].reshape(-1, 3), 0); out[:] = med; out += (cv2.GaussianBlur(im, (0, 0), 90) - cv2.GaussianBlur(im, (0, 0), 90).mean((0, 1))) * .0
    bgr = lambda q: np.array(q[::-1], np.float32)
    def spl(p, n=200): p = np.array(p, float); t, _ = splprep(p.T, s=0, k=min(3, len(p) - 1)); return np.stack(splev(np.linspace(0, 1, n), t), 1)
    dn = lambda q, s: (lambda v: cv2.GaussianBlur(v, (0, 0), s) if s else v)(cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)[..., None]
    def fill(p, s=0): q = np.zeros((H * SS, W * SS), np.uint8); cv2.fillPoly(q, [np.round(np.array(p) * SS * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return dn(q, s)
    def stroke(p, w, s=0):
        q = np.zeros((H * SS, W * SS), np.uint8); p = np.array(p); w = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(w)), w)
        for a, r in zip(p, w): cv2.circle(q, tuple(int(v) for v in a * SS * 16), int(r / 2 * SS * 16), 255, -1, cv2.LINE_AA, 4)
        return dn(q, s)
    G = lambda x, y, sx, sy, a=0: (lambda dx, dy: np.exp(-((dx * np.cos(a) + dy * np.sin(a)) / sx) ** 2 - ((-dx * np.sin(a) + dy * np.cos(a)) / sy) ** 2)[..., None])(X - x, Y - y)
    def put(k, c, a=1.): nonlocal out; k = np.clip(k * a, 0, 1); out = out * (1 - k) + (bgr(c) if len(np.shape(c)) == 1 else c) * k
    skn = med[::-1]; dk, lt = skn * [.50, .40, .40], np.minimum(255, skn * 1.24 + 14); nyo = my * .5 + by * .5
    # cheekbones, temples, jaw
    for s in (-1, 1):
        put(G(512 + s * 430, 690 + nyo, 190, 74, -s * .52), dk, .62); put(G(512 + s * 372, 520 + nyo, 150, 34, -s * .42), lt, .50); put(G(512 + s * 330, 575 + nyo, 120, 60, -s * .4), (176, 62, 74), .20)
    # nose: slim, lit bridge
    n0 = 604 + nyo
    for s in (-1, 1): put(stroke(spl([(512 + s * 46, n0 - 260), (512 + s * 27, n0 - 170), (512 + s * 30, n0 - 60)]), (12, 14, 8), 9), dk, .42); put(stroke(spl([(512 + s * 50, n0 - 34), (512 + s * 58, n0 - 14), (512 + s * 46, n0 + 4)]), (2, 7, 2), 3), dk, .7); put(stroke(spl([(512 + s * 12, n0 + 4), (512 + s * 27, n0 - 7), (512 + s * 42, n0 + 2)]), (3, 11, 4), 1.4), dk * .5, .9)
    put(G(512, n0 + 16, 50, 13), dk, .48); put(np.exp(-((X - 512) / 9) ** 2)[..., None] * np.clip((Y - n0 + 300) / 70, 0, 1)[..., None] * np.clip((n0 - 70 - Y) / 50, 0, 1)[..., None], lt, .42); put(G(512, n0 - 34, 15, 15), np.minimum(255, lt * 1.1), .72)
    # lips on the same mouth line
    mo = spl([l_(p) for p in M.get('mouth', ((338, 722), (400, 750), (512, 768), (620, 744), (692, 704)))]); xs = np.linspace(-1, 1, 200); xl = mo[:, 0]; ym = mo[:, 1]; t = (xl - xl.min()) / np.ptp(xl) * 2 - 1; cup = np.exp(-(t / .11) ** 2) * .17; pk = np.exp(-((np.abs(t) - .20) / .16) ** 2)
    up = ym - (66 * mk) * np.clip(1 - np.abs(t) ** 1.7, 0, 1) ** .9 * (1 - cup + .06 * pk); lo = ym + (94 * mk) * np.clip(1 - np.abs(t) ** 2.0, 0, 1) ** .85; L1, L2 = fill(np.r_[np.c_[xl, up], mo[::-1]], 1.6), fill(np.r_[mo, np.c_[xl, lo][::-1]], 1.6); c1, c2 = (98, 28, 38), (148, 54, 62)
    put(G(512, lo.max() + 20, 100, 16), dk, .62); put(stroke(np.c_[xl, up], (2, 5, 6, 5, 2), 1.4), (70, 14, 30), .8); put(stroke(np.c_[xl, lo], (2, 6, 7, 6, 2), 1.6), (70, 14, 30), .75); put(L1, c1); put(L2, c2); put(L2 * np.clip((Y - lo.max() + 34) / 34, 0, 1)[..., None], c1, .7); put(L1 * np.exp(-((Y - up.min() - 14) / 9) ** 2)[..., None] * np.exp(-((np.abs(X - 512) - 46) / 40) ** 2)[..., None], (214, 110, 130), .55)
    for x_, y_, a, w_ in ((456, 806, .10, 34), (572, 800, -.14, 40)): put(L2 * G(*l_((x_, y_)), w_, 9, a), (255, 214, 222), .92)
    put(L2 * G(*l_((512, 814)), 100, 20), (204, 104, 112), .5); put(stroke(mo, (5, 9, 11, 9, 5), .9), (34, 6, 14), .96); put(G(*l_((700, 700)), 16, 12), dk, .7); put(G(*l_((330, 724)), 14, 10), dk, .5)
    c_ = l_((742, 640)); put(np.clip(8.5 - np.hypot(X - c_[0], Y - c_[1]), 0, 1)[..., None], (38, 12, 16), .95)
    # eyes: right one, mirrored after. Same outline as before
    base = out.copy(); al = np.zeros((H, W, 1), np.float32)
    def eput(k, c, a=1.):
        nonlocal al; put(k, c, a); al = 1 - (1 - al) * (1 - np.clip(k * a, 0, 1))
    E = lambda *p: [e_(q) for q in p]; UPl = spl(E((632, 388), (690, 334), (760, 290), (850, 262), (930, 250), (968, 236))); LOl = spl(E((968, 236), (946, 312), (900, 366), (820, 396), (735, 398), (632, 388))); ix, iy = e_((788, 318)); ir = 71
    eput(fill(np.r_[UPl, spl(E((968, 236), (992, 168), (900, 158), (780, 196), (690, 256), (614, 350)))], 15), (96, 26, 78), .66); eput(fill(np.r_[UPl[60:], spl(E((968, 236), (985, 196), (900, 196), (800, 232)))], 13), (54, 10, 48), .62); eput(G(*e_((776, 232)), 44, 16, -.38), (222, 134, 190), .38); eput(stroke(LOl, (4, 26, 24, 8), 9), (96, 20, 74), .60); eput(G(*e_((612, 372)), 17, 14), (250, 190, 190), .60)
    EM = fill(np.r_[UPl, LOl], .7); lid = np.interp(X.ravel(), UPl[:, 0], UPl[:, 1]).reshape(H, W); eput(EM, (246, 243, 246)); eput(EM * np.clip(1 - (Y - lid - 14) / 62, 0, 1)[..., None], (112, 92, 132), .66)
    rr = np.hypot(X - ix, Y - iy) / ir; an = np.arctan2(Y - iy, X - ix); I0, I1, I2 = bgr((8, 34, 78)), bgr((40, 138, 214)), bgr((178, 238, 255)); q = np.clip((Y - iy) / ir * .5 + .55, 0, 1)[..., None]; ic = I1 * (1 - q) + I2 * q; ry = (.5 + .5 * np.sin(an * 30 + 2 * np.sin(an * 7)))[..., None] * .2; ic = ic * (1 - ry) + I0 * ry; ed = np.clip((rr - .76) / .2, 0, 1)[..., None] * .92; ic = ic * (1 - ed) + I0 * ed; tp = np.clip(.34 - (Y - iy) / ir, 0, 1)[..., None] * .8; ic = ic * (1 - tp) + I0 * tp
    eput(EM * np.clip((1 - rr) * ir / 1.5 + .5, 0, 1)[..., None], ic); eput(EM * np.clip((.34 - rr) * ir / 1.5 + .5, 0, 1)[..., None], (4, 6, 14)); eput(EM * np.exp(-((rr - .62) / .13) ** 2)[..., None] * np.clip((Y - iy) / ir * 1.6 - .2, 0, 1)[..., None], (226, 252, 255), .85)
    ink = (14, 6, 12); eput(stroke(np.r_[UPl + [0, 3], spl(E((968, 236), (1000, 206), (1022, 168)), 60)], (9, 26, 40, 46, 42, 34, 24, 3), .7), ink); eput(stroke(LOl, (22, 11, 6, 4, 5), .8), ink, .92)
    for k in range(7): a = UPl[int(199 * (.50 + .078 * k))]; eput(stroke(spl([a, a + np.array([14, -20]), a + np.array([34 + 3 * k, -50 - 2 * k])], 30), (15, 1.4), .5), ink)
    for k in range(5): a = LOl[int(199 * (.10 + .10 * k))]; eput(stroke(spl([a, a + np.array([8, 12]), a + np.array([22 - 2 * k, 26])], 24), (8, 1.2), .5), ink, .92)
    B = spl(E((580, 292), (640, 236), (745, 170), (850, 112), (925, 98), (1004, 126))); eput(stroke(B, (14, 38, 38, 32, 22, 3), 1.2), (78, 14, 40), .97); eput(stroke(B + [0, 9], (3, 12, 12, 8, 2), 3), (36, 4, 18), .55); eput(stroke(B + [14, 30], (0, 5, 16, 18, 10, 0), 8), lt, .42); rng = np.random.default_rng(5)
    for k in range(60): i_ = int(rng.uniform(6, 176)); a = B[i_] + [0, rng.uniform(-4, 14)]; d = B[min(i_ + 14, 199)] - B[i_]; d = d / np.linalg.norm(d); eput(stroke(np.linspace(a, a + d * 32 + [0, -13], 12), (4, 1), .5), (30, 2, 14) if k % 3 else (128, 36, 70), .5)
    one = out; f = lambda q: cv2.remap(q.astype(np.float32), 1024 - X, Y, cv2.INTER_LINEAR); fa = f(al)[..., None]; out = np.where((X > 512)[..., None], one, base * (1 - fa) + f(one) * fa)
    for s in (1, -1): x_ = 512 + s * (ix - 512); [put(np.clip(r - np.hypot(X - x_ - dx, Y - iy - dy) + .5, 0, 1)[..., None], (255, 255, 255), a) for dx, dy, r, a in ((-26, -8, 13, 1), (24, 30, 6, .9))]
    k = np.clip((SK - Y) / 6, 0, 1)[..., None]; return np.clip(out * k + im * (1 - k), 0, 255).astype(np.uint8)
B = g.B
for i in tx:
    a = paint(g.img(i)); cv2.imwrite('/tmp/glam.png', a); d = cv2.imencode('.jpg', a, [1, 95])[1].tobytes()
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(d))); j['images'][i].update(bufferView=len(j['bufferViews']) - 1, mimeType='image/jpeg'); B.extend(d)
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + B)
