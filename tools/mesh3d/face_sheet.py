#!/usr/bin/env python3
"""A sharp picture of its own for the front of a face (Amber, Dec 29 2026: "prettier Baburu", Vasta's smeared marks). The outfit pack's eyes were about 30 pixels wide.
The front of the head becomes its own piece with an 1800 px picture laid on straight from the front: the model's own colours, cleaned, with the features redrawn sharp
(Baburu: same shapes, same places; Vasta: Aaron's own portrait). Run before add_keys.py, which hangs the six expressions on it.
    face_sheet.py baburu|vasta solid.glb original.glb out.glb"""
import sys, os, json, struct, re, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *; import reskin_solid as RS
VW = dict(W=1800, span=.36, cy=.12)
def curve(P, n=60):
    from scipy.interpolate import PchipInterpolator, splprep, splev
    P = np.array(P, float); t, _ = splprep(P.T, s=0, k=min(3, len(P) - 1)); return np.stack(splev(np.linspace(0, 1, n), t), 1)
def fill(im, P, col, a=1., soft=1.2):
    m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(P) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32)[..., None] / 255 * a; c = np.array(col[::-1], np.float32) if len(np.shape(col)) == 1 else col; im[:] = im * (1 - m) + c * m; return m
def stroke(im, L, wd, col, a=1., soft=1.):
    L = curve(L, 120); w = np.interp(np.linspace(0, 1, 120), np.linspace(0, 1, len(wd)), wd)[:, None] / 2; g = np.gradient(L, axis=0); n = np.stack([g[:, 1], -g[:, 0]], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); return fill(im, np.vstack([L + n * w, (L - n * w)[::-1]]), col, a, soft)
def clean(im, keep, k=61):   # skin without seams: a wide median, features kept out
    s = cv2.resize(im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); s = cv2.medianBlur(s, k // 4 | 1); s = cv2.GaussianBlur(cv2.resize(s, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC), (0, 0), 5); m = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 7)[..., None]; return s * m + im * (1 - m)
def skinmask(im): h = cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(int); return (h[..., 0] >= 3) & (h[..., 0] <= 18) & (h[..., 1] > 70) & (h[..., 2] > 80)
def baburu(im):
    im = cv2.GaussianBlur(im, (0, 0), 3.5).astype(np.float32); H, W = im.shape[:2]; cx, E, ey = 922, 392, 915; sk = cv2.morphologyEx(skinmask(im).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((45, 45), np.uint8)); sk = cv2.erode(sk, np.ones((13, 13), np.uint8)); full = im.copy()
    # the seam lines and old blurred features: the skin is laid over everything inside the face, the features come back sharp
    ell = np.zeros((H, W), np.uint8); cv2.ellipse(ell, (cx, 900), (560, 800), 0, 0, 360, 1, -1); base = full.copy(); hole = np.zeros((H, W), np.uint8)
    for s in (-1, 1): cv2.ellipse(hole, (cx + s * E, ey - 60), (275, 190), 0, 0, 360, 1, -1); cv2.ellipse(hole, (cx + s * (E - 20), ey - 215), (260, 95), -s * 22, 0, 360, 1, -1)
    cv2.ellipse(hole, (905, 1545), (265, 130), 0, 0, 360, 1, -1); hair = ~(sk.astype(bool) | hole.astype(bool)); hole2 = (hole & (~hair)).astype(np.uint8); sm = cv2.resize(base, (450, 450), interpolation=cv2.INTER_AREA).astype(np.uint8); hm = cv2.resize(cv2.dilate(hole2, np.ones((9, 9), np.uint8)), (450, 450), interpolation=cv2.INTER_NEAREST); keep_h = cv2.resize(hair.astype(np.uint8), (450, 450), interpolation=cv2.INTER_NEAREST)
    # fill features with skin that flows in from around them (hair does not flow in)
    g_ = ((hm == 0) & (keep_h == 0) & skinmask(sm)).astype(np.float32); ac, wt = np.zeros((450, 450, 3), np.float32), np.zeros((450, 450), np.float32)
    for sg, wg in ((8, 1), (22, .05), (60, .002)): ac += wg * cv2.GaussianBlur(sm.astype(np.float32) * g_[..., None], (0, 0), sg); wt += wg * cv2.GaussianBlur(g_, (0, 0), sg)
    flat = cv2.resize(ac / np.maximum(wt, 1e-6)[..., None], (W, H), interpolation=cv2.INTER_CUBIC); real_hair = cv2.inRange(cv2.cvtColor(full.astype(np.uint8), cv2.COLOR_BGR2HSV), (30, 45, 0), (95, 255, 255)) > 0; real_hair = cv2.morphologyEx(real_hair.astype(np.uint8), cv2.MORPH_OPEN, np.ones((41, 41), np.uint8))
    # green eyes are not hair
    for s in (-1, 1): cv2.ellipse(real_hair, (cx + s * E + (30 if s < 0 else 0), ey), (150 if s < 0 else 230, 130), 0, 0, 360, 0, -1)
    m = cv2.GaussianBlur((ell & (1 - real_hair)).astype(np.float32), (0, 0), 6)[..., None]; im = full * (1 - m) + flat * m; tone = np.median(flat[1150:1250, 1050:1250].reshape(-1, 3), 0)[::-1]
    # forehead and temples: her own skin with nothing of the hair's shadow left in it (Amber circled it, Dec 29 2026)
    yy_, xx_ = np.mgrid[0:H, 0:W].astype(np.float32); fo = np.clip((720 - yy_) / 160, 0, 1) * (((xx_ - cx) / 720) ** 2 + ((yy_ - 900) / 900) ** 2 < 1); fo = cv2.GaussianBlur(fo.astype(np.float32), (0, 0), 14)[..., None]; sh_ = 1.03 - .10 * np.clip(np.abs(xx_ - cx) / 560, 0, 1) ** 2 - .06 * np.clip((330 - yy_) / 330, 0, 1); im = im * (1 - fo) + np.array(tone[::-1], np.float32) * sh_[..., None] * fo
    dk = lambda k: tuple(tone * k); nose = full - cv2.GaussianBlur(full, (0, 0), 60); nm = np.zeros((H, W), np.float32); cv2.ellipse(nm, (905, 1150), (150, 230), 0, 0, 360, 1, -1); im += np.clip(cv2.GaussianBlur(nose, (0, 0), 6), -40, 40) * cv2.GaussianBlur(nm, (0, 0), 30)[..., None] * .8
    for s in (-1, 1): stroke(im, [(905 + s * 58, 1318), (905 + s * 36, 1330), (905 + s * 14, 1322)], (3, 13, 3), dk(.42), .85, 2); stroke(im, [(905 + s * 96, 1255), (905 + s * 108, 1290), (905 + s * 88, 1318)], (2, 7, 2), dk(.6), .6, 2.5)
    for s in (-1, 1):
        p = lambda q: np.array(q, float) * [s, 1] + [cx + s * E, ey]; top = [(-215, 78), (-130, 12), (-20, -42), (90, -56), (190, -34)]; low = [(-215, 78), (-110, 92), (20, 88), (120, 54), (190, -34)]
        fill(im, np.vstack([curve(p([(-190, 20), (-90, -95), (60, -160), (230, -150)])), curve(p([(262, -120), (150, -60), (0, -50), (-190, 40)]))]), (122, 44, 24), .62, 26)   # warm shadow on the lid
        eye = np.vstack([curve(p(top)), curve(p(low))[::-1]]); m_ = np.zeros((H, W), np.uint8); cv2.fillPoly(m_, [np.round(eye).astype(np.int32)], 255, cv2.LINE_AA); e = im.copy(); e[:] = np.array((226, 232, 236), np.float32); c = p([(2, 8)])[0]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); r = np.hypot(xx - c[0], (yy - c[1]) * .98) / 84; t = np.clip(r, 0, 1)[..., None]; ir = np.array((40, 150, 74), np.float32) * (1 - t) + np.array((18, 74, 30), np.float32) * t; an = np.arctan2(yy - c[1], xx - c[0]); ir *= (1 + .10 * np.sin(an * 23) * np.clip((r - .35) * 3, 0, 1))[..., None]; ir += (np.clip((yy - c[1]) / 84, 0, 1) * np.clip(1.1 - r, 0, 1) * 95)[..., None] * np.array((.35, 1, .55), np.float32)
        k = lambda a, b: np.clip((b - r) / a, 0, 1)[..., None]; e = e * (1 - k(.03, 1.03)) + np.array((12, 26, 14), np.float32) * k(.03, 1.03); e = e * (1 - k(.08, .93)) + ir * k(.08, .93); e = e * (1 - k(.05, .40)) + np.array((10, 14, 10), np.float32) * k(.05, .40)
        sh = np.clip(1 - (yy - (np.interp(xx, *(lambda q: (q[np.argsort(q[:, 0])][:, 0], q[np.argsort(q[:, 0])][:, 1]))(curve(p(top)))))) / 46, 0, 1)[..., None]; e *= 1 - .52 * sh; cv2.circle(e, tuple(int(v) for v in c + [-26, -32]), 17, (250, 252, 252), -1, cv2.LINE_AA); cv2.circle(e, tuple(int(v) for v in c + [30, 34]), 8, (190, 225, 200), -1, cv2.LINE_AA)
        m_ = cv2.GaussianBlur(m_, (0, 0), 1.2).astype(np.float32)[..., None] / 255; im = im * (1 - m_) + e * m_
        stroke(im, p(low), (4, 6, 6, 9, 12), (54, 26, 20), .9, 1.6); stroke(im, p(top[:-1] + [(180, -44), (272, -96)]), (8, 24, 32, 36, 28, 3), (18, 12, 12), 1, 1.2); stroke(im, p([(-160, -26), (-60, -88), (70, -108), (195, -84)]), (3, 7, 7, 3), (84, 40, 26), .8, 2)
        for a_, b_ in (((160, -50), (246, -128)), ((120, -62), (190, -132))): stroke(im, p([a_, (np.array(a_) + b_) / 2 + [8, 6], b_]), (9, 5, 1), (18, 12, 12), .9, 1)
        stroke(im, p([(-258, -126), (-165, -178), (-45, -232), (85, -264), (212, -214)]), (26, 44, 42, 30, 3), (34, 40, 26), .95, 2.4)
    li = [(690, 1530), (800, 1526), (870, 1536), (905, 1546), (940, 1536), (1010, 1524), (1122, 1522)]; up = [(690, 1530), (770, 1484), (845, 1452), (905, 1474), (965, 1452), (1040, 1482), (1122, 1522)]; dn = [(690, 1530), (780, 1608), (850, 1646), (905, 1654), (962, 1646), (1035, 1606), (1122, 1522)]
    fill(im, np.vstack([curve(up), curve(li)[::-1]]), (150, 22, 36), .95, 2.5); fill(im, np.vstack([curve(li), curve(dn)[::-1]]), (190, 32, 48), .95, 2.5); fill(im, np.vstack([curve([(820, 1590), (905, 1578), (990, 1590)]), curve([(820, 1604), (905, 1612), (990, 1604)])[::-1]]), (244, 130, 130), .55, 8); stroke(im, li, (4, 9, 9, 11, 9, 9, 4), (66, 10, 18), .95, 1.6)
    fill(im, np.vstack([curve([(820, 1690), (905, 1682), (990, 1690)]), curve([(820, 1704), (905, 1716), (990, 1704)])[::-1]]), dk(.72), .5, 12); return im
def vasta(im):
    im = cv2.GaussianBlur(im, (0, 0), 3).astype(np.float32); H, W = im.shape[:2]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); A = cv2.imread(root + 'assets/cutouts/expressions/vasta_neutral.webp').astype(np.float32); q = 290 / 859
    ay = np.array([0, 378, 592, 738, 859.]); my = np.array([25, 925, 1435, 1712, 1990.]); xx, yy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); ax = 431 + (xx - 885) / 2.33; av = np.interp(yy, my, ay).astype(np.float32); art = cv2.remap(A, ax * q + 230, av * q + 190, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); art = np.clip(art + .5 * (art - cv2.GaussianBlur(art, (0, 0), 6)), 0, 255)
    tan = np.median(A[int(190 + 480 * q):int(190 + 530 * q), int(230 + 310 * q):int(230 + 380 * q)].reshape(-1, 3), 0); hsv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(int); purple = ((hsv[..., 0] > 122) & (hsv[..., 0] < 150) & (hsv[..., 1] > 95)).astype(np.uint8)
    for s in (-1, 1): cv2.ellipse(purple, (885 + s * 330, 930), (235, 105), s * -14, 0, 360, 0, -1)
    purple = cv2.morphologyEx(purple, cv2.MORPH_OPEN, np.ones((25, 25), np.uint8)); hull = np.zeros((H, W), np.uint8); cv2.fillPoly(hull, [np.int32([(330, 560), (640, 440), (885, 420), (1130, 440), (1440, 560), (1450, 900), (1410, 1120), (1260, 1460), (1060, 1660), (900, 1735), (740, 1660), (530, 1460), (380, 1120), (330, 900)])], 1)
    lum = np.clip(1 - .10 * np.abs(xx - 885) / 560 - .06 * np.clip((yy - 1450) / 250, 0, 1), .7, 1)[..., None]; m = cv2.GaussianBlur((hull & (1 - purple)).astype(np.float32), (0, 0), 5)[..., None]; face = tan[None, None] * lum; F = np.zeros((H, W), np.float32); X = lambda x: int(885 + (x - 431) * 2.33); Y = lambda y: int(np.interp(y, ay, my))
    for x0, y0, x1, y1 in ((222, 336, 400, 408), (462, 336, 640, 408), (398, 192, 468, 362), (400, 520, 474, 548), (338, 572, 540, 604), (388, 620, 480, 648)): cv2.rectangle(F, (X(x0), Y(y0)), (X(x1), Y(y1)), 1, -1)
    dif = cv2.GaussianBlur(np.clip((np.abs(art - tan).max(-1) - 22) / 34, 0, 1).astype(np.float32), (0, 0), 2); eyes_ = np.zeros((H, W), np.float32)
    for s in (-1, 1): cv2.ellipse(eyes_, (885 + s * 322, 925), (140, 52), 0, 0, 360, 1, -1)
    F = (cv2.GaussianBlur(F, (0, 0), 14) * np.maximum(dif, cv2.GaussianBlur(eyes_, (0, 0), 5)))[..., None]; face = face * (1 - F) + art * F
    for s in (-1, 1): stroke(face, [(885 + s * (abs(x_ - 431)) * 2.33, Y(y_)) for x_, y_ in ((391, 350), (345, 328), (290, 308), (222, 288))], (30, 40, 30, 5), (62, 38, 58), .96, 2.5)
    return im * (1 - m) + face * m
def main(who, solid, orig, out):
    gs, go = Glb(solid), Glb(orig); W = VW['W']; c, _, tid = go.draw(**VW); hole = cv2.dilate((tid[..., 0] < 0).astype(np.uint8), np.ones((5, 5), np.uint8)); c = cv2.inpaint(c, hole, 7, cv2.INPAINT_TELEA) if hole.mean() < .35 else c; nm = {'baburu': 'baburu_new', 'vasta': 'vasta'}[who]
    if nm in RS.TONE: n_ = W * W; G4 = np.zeros((n_, 5), np.float32); G4[:, 0] = 1; c = RS.retone(c.reshape(-1, 3), np.zeros(n_), G4, RS.TONE[nm][:1] + (None,) * 3).reshape(W, W, 3)
    if nm in RS.HAIR: c = RS.rehair(c.reshape(-1, 3), G4, *RS.HAIR[nm]).reshape(W, W, 3)
    pic = np.clip(globals()[who](c), 0, 255).astype(np.uint8); cv2.imwrite(f'/tmp/sheet_{who}.png', pic)
    q_ = {'baburu': .2908834, 'vasta': gs.H}[who] / gs.H; v2 = dict(W=W, span=VW['span'] * q_, cy=VW['cy'] * q_)   # another outfit's rig may measure its hips differently: same head, same view
    V = gs.view(W, span=v2['span'], cy=v2['cy']); _, zb, ts = gs.draw(**v2); prims = list(gs.prims()); k = max(range(len(prims)), key=lambda i: len(prims[i][4])); mi, pi, P, U, T, mat = prims[k]; S = V(P)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-15); facing = fn @ gs.fwd; cen = S[T].mean(1); seen = np.zeros(len(T), int); np.add.at(seen, ts[..., 1][ts[..., 0] == k], 1); s3 = S[T][..., :2]; ea, eb = s3[:, 1] - s3[:, 0], s3[:, 2] - s3[:, 0]; area = np.abs(ea[:, 0] * eb[:, 1] - ea[:, 1] * eb[:, 0]) / 2
    f0 = {'baburu': (915, 1010, 640, 800), 'vasta': (885, 1080, 600, 720)}[who]; take = (facing > .30) & (((cen[:, 0] - f0[0]) / f0[2]) ** 2 + ((cen[:, 1] - f0[1]) / f0[3]) ** 2 < 1) & (seen > .45 * area) & (seen > 2)
    # only what is one piece with the face
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, wl = np.unique(np.round(P * 1e6).astype(np.int64), axis=0, return_inverse=True); wl = wl.ravel(); t2 = wl[T[take]]; _, lab = connected_components(coo_matrix((np.ones(len(t2) * 2), (np.r_[t2[:, 0], t2[:, 1]], np.r_[t2[:, 1], t2[:, 2]])), (wl.max() + 1,) * 2), directed=False); idx = np.nonzero(take)[0]; take[idx[lab[t2[:, 0]] != np.bincount(lab[t2[:, 0]]).argmax()]] = False
    print('face piece', int(take.sum()), 'triangles'); j = gs.j; p = j['meshes'][mi]['primitives'][pi]; B = bytearray(gs.B); A = {n: gs.acc(i) for n, i in p['attributes'].items()}
    def put(a, ty, ct, **kw):
        while len(B) % 4: B.append(0)
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes)); B.extend(a.tobytes()); j['accessors'].append(dict(bufferView=len(j['bufferViews']) - 1, componentType=ct, count=len(a), type=ty, **kw)); return len(j['accessors']) - 1
    us, iv = np.unique(T[take], return_inverse=True); uvf = (S[us][:, :2] / W).astype(np.float32); X = A['POSITION'][us].astype(np.float32); ct = {'f': 5126, 'u': None}; at = dict(POSITION=put(X, 'VEC3', 5126, min=X.min(0).tolist(), max=X.max(0).tolist()), NORMAL=put(A['NORMAL'][us].astype(np.float32), 'VEC3', 5126), TEXCOORD_0=put(uvf, 'VEC2', 5126), JOINTS_0=put(A['JOINTS_0'][us].astype(np.uint16), 'VEC4', 5123), WEIGHTS_0=put(A['WEIGHTS_0'][us].astype(np.float32), 'VEC4', 5126))
    p['indices'] = put(T[~take].astype(np.uint32).ravel(), 'SCALAR', 5125); jpg = cv2.imencode('.jpg', cv2.resize(pic, (1536, 1536), interpolation=cv2.INTER_AREA), [1, 92])[1]
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(jpg))); B.extend(jpg.tobytes()); j['images'].append(dict(name='CW_FaceSheet', mimeType='image/jpeg', bufferView=len(j['bufferViews']) - 1)); j['textures'].append(dict(source=len(j['images']) - 1, **({'sampler': 0} if j.get('samplers') else {}))); j['materials'].append(dict(name='CW_FaceSheet', pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(j['textures']) - 1), metallicFactor=0, roughnessFactor=.72)))
    j['meshes'][mi]['primitives'].append(dict(attributes=at, indices=put(iv.astype(np.uint32).ravel(), 'SCALAR', 5125), material=len(j['materials']) - 1)); j['buffers'] = [{'byteLength': len(B)}]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    while len(B) % 4: B.append(0)
    open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(B)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(B), 0x004E4942) + B)
if __name__ == '__main__': main(*sys.argv[1:5])
