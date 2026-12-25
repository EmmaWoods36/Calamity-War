"""Keep the ORIGINAL face and clean it (Aaron and Amber, Dec 25 2026: originals beat the rebuilt faces). The sculpt is not moved. The front of the
face gets a sharp patch of its own under the old texture: skin healed from the skin that is there, eyes, brows, nose and lips painted
where the original has them, in the art's colours, and calm lighting (no bumps, no metal).   clean_face.py in.glb out.glb <who>
Marks are in a 1800 px front view of the head, for the eye on the viewer's right; the other eye is the same one mirrored."""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import griddata, splprep, splev
from scipy.spatial import cKDTree
C = {
 'nikki': dict(cx=880, top=915, chin=1885, wide=.6, sk=42, eye=dict(I=(1008, 1362), up=((1030, 1318), (1085, 1280), (1150, 1266), (1215, 1272)), O=(1262, 1296), lo=((1244, 1350), (1190, 1388), (1115, 1396), (1048, 1386)), ir=(1118, 1334, 57), col=((26, 9, 11), (84, 30, 28), (158, 74, 54)), lid=(7, 15, 21, 22, 17, 9), wing=(1298, 1262), crease=20, shade=((96, 46, 40), .30), lash=4),
   brow=((988, 1222), (1040, 1176), (1110, 1150), (1185, 1146), (1262, 1172)), bw=(12, 25, 24, 18, 4), bc=(46, 20, 22), mouth=((742, 1686), (820, 1700), (880, 1703), (940, 1700), (1020, 1684)), lip=(1670, 1752, 92), lc=((122, 62, 46), (150, 82, 62)), nose=(880, 1588, 44), blush=((196, 92, 78), .20), eyeh=1330),
 'baburu': dict(cx=857, top=752, chin=1750, sk=40, eye=dict(I=(952, 1150), up=((982, 1118), (1035, 1093), (1090, 1084), (1145, 1088)), O=(1186, 1100), lo=((1166, 1128), (1125, 1153), (1070, 1164), (1005, 1162)), ir=(1072, 1121, 45), col=((26, 32, 10), (98, 116, 38), (182, 190, 92)), lid=(6, 13, 19, 21, 18, 10), wing=(1232, 1066), crease=20, shade=((104, 48, 30), .42), lash=4),
   brow=((938, 1082), (985, 1040), (1055, 1006), (1130, 984), (1208, 992)), bw=(16, 32, 30, 22, 4), bc=(22, 32, 22), mouth=((708, 1498), (785, 1506), (857, 1503), (930, 1506), (1008, 1496)), lip=(1458, 1588, 112), lc=((136, 58, 46), (178, 88, 70)), nose=(857, 1398, 56), blush=((180, 78, 52), .16), eyeh=1120),
 'semuda': dict(cx=889, top=745, chin=1660, sk=34, eye=dict(I=(1000, 1172), up=((1028, 1130), (1078, 1102), (1132, 1088), (1178, 1086)), O=(1212, 1096), lo=((1196, 1134), (1156, 1168), (1102, 1184), (1042, 1184)), ir=(1104, 1132, 50), col=((10, 30, 62), (44, 128, 196), (164, 226, 255)), lid=(8, 17, 26, 29, 26, 14), wing=(1272, 1046), crease=22, shade=((92, 24, 74), .62), lash=5),
   brow=((962, 1098), (1010, 1052), (1078, 1004), (1150, 966), (1236, 972)), bw=(12, 27, 27, 21, 4), bc=(64, 18, 48), mouth=((768, 1486), (830, 1478), (889, 1482), (948, 1474), (1016, 1458)), lip=(1434, 1566, 92), lc=((104, 34, 40), (164, 74, 74)), nose=(889, 1352, 46), blush=((170, 54, 70), .20), eyeh=1130, mole=(1010, 1412)),
 'akira': dict(cx=868, top=985, chin=1700, sk=30, eye=dict(I=(932, 1232), up=((958, 1217), (992, 1208), (1028, 1206), (1054, 1208)), O=(1074, 1215), lo=((1062, 1234), (1036, 1248), (1000, 1252), (962, 1248)), ir=(1006, 1224, 28), col=((8, 26, 74), (24, 92, 220), (120, 196, 255)), lid=(6, 13, 18, 19, 15, 7), wing=(1086, 1212), crease=12, shade=((120, 78, 62), .46), lash=0),
   brow=((904, 1212), (950, 1190), (1000, 1170), (1045, 1156), (1092, 1160)), bw=(14, 25, 23, 16, 3), bc=(74, 66, 70), mouth=((778, 1516), (825, 1514), (868, 1517), (910, 1512), (958, 1504)), lip=(1500, 1546, 58), lc=((172, 122, 102), (190, 142, 120)), nose=(868, 1412, 36), blush=None, eyeh=1224, hard=.55),
}
src, dst, who = sys.argv[1:4]; c = C[who]; W = 1800; CY = .16 - 120 * .62 / 1800
for k in ('top', 'chin', 'eyeh'): c[k] -= 120   # the view looks 120 px lower than the marks were taken, so the chin fits
sh_ = lambda p: (p[0], p[1] - 120); e = c['eye']
for k in ('up', 'lo'): e[k] = tuple(sh_(p) for p in e[k])
for k in ('I', 'O', 'wing'): e[k] = sh_(e[k])
e['ir'] = (e['ir'][0], e['ir'][1] - 120, e['ir'][2]); c['brow'] = tuple(sh_(p) for p in c['brow']); c['mouth'] = tuple(sh_(p) for p in c['mouth']); c['lip'] = (c['lip'][0] - 120, c['lip'][1] - 120, c['lip'][2]); c['nose'] = (c['nose'][0], c['nose'][1] - 120, c['nose'][2])
if who == 'nikki':   # her eyes a little smaller than the generator made them, about their own middle
    e = c['eye']; k, mx_, my_ = .90, 1135, 1218; z_ = lambda p: (mx_ + (p[0] - mx_) * k, my_ + (p[1] - my_) * k)
    for n in ('up', 'lo'): e[n] = tuple(z_(p) for p in e[n])
    for n in ('I', 'O', 'wing'): e[n] = z_(e[n])
    e['ir'] = (*z_(e['ir'][:2]), e['ir'][2] * .94)
g = Glb(src); j = g.j; prims = list(g.prims()); mi, pi, P, U, T, mat = max(prims, key=lambda p: 0 if p[3] is None else len(p[4]) * (1 if p[5].get('name') == 'body' else .01)); own = next(i for i, p in enumerate(prims) if p[0] == mi and p[1] == pi)
pr = j['meshes'][mi]['primitives'][pi]; ti = lambda k: j['textures'][k['index']]['source']; iC = ti(mat['pbrMetallicRoughness']['baseColorTexture']); iN = ti(mat['normalTexture']) if 'normalTexture' in mat else None; iM = ti(mat['pbrMetallicRoughness']['metallicRoughnessTexture']) if 'metallicRoughnessTexture' in mat['pbrMetallicRoughness'] else None; tex0 = g.img(iC)
g.ov = {iC: cv2.resize(tex0, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)}; col, zb, tid = g.draw(W, cy=CY); g.ov = None; S = g.view(W, cy=CY)(P); cx = c['cx']; ey = c['eyeh']; u = c['chin'] - ey
# ---- the skin surface, grown from cheeks, nose and chin
seeds = [(cx, ey + .3 * u), (cx - .32 * u, ey + .42 * u), (cx + .32 * u, ey + .42 * u), (cx, ey - .25 * u), (cx, c['chin'] - .12 * u)]; face = np.zeros((W, W), bool); st = [(int(x), int(y)) for x, y in seeds]; y0, y1, x0, x1 = int(c['top'] - 30), int(c['chin'] + 14), int(cx - 1.05 * u), int(cx + 1.05 * u)
for x, y in st: face[y, x] = 1
while st:
    x, y = st.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a, b = x + dx, y + dy
        if x0 < a < x1 and y0 < b < y1 and 0 <= a < W and 0 <= b < W and not face[b, a] and abs(zb[b, a] - zb[y, x]) < 7: face[b, a] = 1; st.append((a, b))
yy, xx = np.nonzero(face); pk = np.random.default_rng(1).permutation(len(xx))[:9000]; GX, GY = np.meshgrid(np.arange(0, W, 12), np.arange(0, W, 12)); z = [griddata((xx[pk], yy[pk]), zb[yy[pk], xx[pk]], (GX, GY), m) for m in ('linear', 'nearest')]; ZS = cv2.GaussianBlur(cv2.resize(np.where(np.isnan(z[0]), z[1], z[0]).astype(np.float32), (GX.shape[1] * 12, GX.shape[0] * 12)), (0, 0), 4)[:W, :W]
nrm = np.cross(S[T[:, 1]] - S[T[:, 0]], S[T[:, 2]] - S[T[:, 0]]); nz = np.abs(nrm[:, 2]) / np.maximum(np.linalg.norm(nrm, axis=1), 1e-9); vis = np.bincount(tid[..., 1][face & (tid[..., 0] == own)].ravel(), minlength=len(T)); allv = np.bincount(tid[..., 1][tid[..., 0] == own].ravel(), minlength=len(T)); xi, yi = [np.clip(np.round(S[..., k]).astype(int), 0, W - 1) for k in (0, 1)]; dz = np.abs(S[:, 2] - ZS[yi, xi]); hull = cv2.fillConvexPoly(np.zeros((W, W), np.uint8), cv2.convexHull(np.stack([xx, yy], 1).astype(np.int32)), 1); m = T
inside = (S[T][..., 1].min(1) > y0 - 25) & (S[T][..., 1].max(1) < y1 + 60) & (hull[yi[T], xi[T]].sum(1) >= 2); sel = inside & (nz > np.where(S[T][..., 1].mean(1) > c['chin'] - .16 * u, .02, .2)) & ((vis > .6 * np.maximum(allv, 1)) & (vis > 0) | (allv == 0) & (dz[T].max(1) < .03 * u))
mt = S[T].mean(1); zc_ = ZS[int(c['chin'] - .15 * u), cx]; sel |= (np.abs(mt[:, 0] - cx) < .42 * u) & (mt[:, 1] > c['chin'] - .24 * u) & (S[T][..., 1].max(1) < c['chin'] + .05 * u) & (mt[:, 2] > zc_ - .30 * u) & (nz > .02)   # the point of the chin turns under too steeply to be grown into
print(who, 'face triangles', int(sel.sum()))
# ---- paint
bgr = lambda q: np.array(q[::-1], np.float32); im = col.astype(np.float32); near = cv2.erode(face.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; lab = cv2.cvtColor(cv2.GaussianBlur(col, (0, 0), 3), cv2.COLOR_BGR2LAB).astype(np.float32); q_ = np.zeros((W, W), bool); q_[int(ey + .15 * u):int(ey + .55 * u), int(cx - .4 * u):int(cx + .4 * u)] = 1; ref = np.median(lab[q_ & near], 0); d = np.abs(lab - ref) @ np.array([.7, 1.3, 1.3], np.float32)
Yg, Xg = np.mgrid[0:W, 0:W].astype(np.float32); feat = np.zeros((W, W), np.uint8); e = c['eye']; mir = lambda p: (2 * cx - p[0], p[1])
def spl(p, n=160, s=0): p = np.array(p, float); t, _ = splprep(p.T, s=s, k=min(3, len(p) - 1)); return np.stack(splev(np.linspace(0, 1, n), t), 1)
for s_ in (0, 1):
    f = (lambda p: p) if s_ == 0 else mir; pts = [f(p) for p in (e['I'], *e['up'], e['O'], e['wing'], *e['lo'], *c['brow'])]; cv2.fillConvexPoly(feat, cv2.convexHull(np.int32(pts)), 1)
feat = cv2.dilate(feat, np.ones((61, 61), np.uint8)); cv2.ellipse(feat, (int(c['nose'][0]), int(c['nose'][1])), (int(c['nose'][2] * 2.1), int(c['nose'][2] * 1.6)), 0, 0, 360, 1, -1); cv2.ellipse(feat, (cx, int((c['lip'][0] + c['lip'][1]) / 2)), (int((c['mouth'][-1][0] - c['mouth'][0][0]) * .62), int((c['lip'][1] - c['lip'][0]) * .95)), 0, 0, 360, 1, -1)
bad = cv2.dilate(((d > c['sk']) | (feat > 0)).astype(np.uint8), np.ones((13, 13), np.uint8)) > 0; bad |= ~near | (np.abs(Xg - cx) > c.get('wide', .68) * u); good = (~bad).astype(np.float32); acc = np.zeros_like(im); wt = np.zeros((W, W), np.float32); med = np.median(im[(good > 0) & q_], 0)
for sg, w_ in ((14, 1), (40, .04), (120, .0015)): k = cv2.GaussianBlur(good, (0, 0), sg); acc += w_ * cv2.GaussianBlur(im * good[..., None], (0, 0), sg); wt += w_ * k
skin = (acc + 1e-6 * med) / (wt + 1e-6)[..., None]; hair = cv2.GaussianBlur((Yg < c['top']).astype(np.float32), (0, 0), 5)[..., None]; out = skin * (1 - hair) + im * hair; out = np.where(face[..., None], out, skin)
SS = 2; blank = lambda: np.zeros((W * SS, W * SS), np.uint8); down = lambda m, s=0: (lambda q: cv2.GaussianBlur(q, (0, 0), s) if s else q)(cv2.resize(m, (W, W), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)[..., None]
def fill(p, s=0): m = blank(); cv2.fillPoly(m, [np.round(np.array(p) * SS * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return down(m, s)
def stroke(p, w, s=0):
    m = blank(); p = np.array(p); w = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(w)), w)
    for a, r in zip(p, w): cv2.circle(m, tuple(int(v) for v in a * SS * 16), int(r / 2 * SS * 16), 255, -1, cv2.LINE_AA, 4)
    return down(m, s)
def put(m, colr, a=1.): global out; m = m * a; out = out * (1 - m) + (bgr(colr) if len(np.shape(colr)) == 1 else colr) * m
if c['blush']:
    for s_ in (-1, 1): put(np.exp(-((Xg - cx - s_ * .43 * u) / (.17 * u)) ** 2 - ((Yg - ey - .30 * u) / (.10 * u)) ** 2)[..., None], c['blush'][0], c['blush'][1])
skn = tuple(float(v) for v in med[::-1]); dk = tuple(v * k for v, k in zip(skn, (.52, .44, .42))); lt = tuple(min(255, v * 1.22 + 10) for v in skn)
if c.get('hard'):   # hollow cheeks, jaw and brow bone for a man's face
    for s_ in (-1, 1):
        gx, gy = Xg - cx - s_ * .47 * u, Yg - ey - .52 * u; a_ = -s_ * .95; put(np.exp(-((gx * np.cos(a_) + gy * np.sin(a_)) / (.30 * u)) ** 2 - ((-gx * np.sin(a_) + gy * np.cos(a_)) / (.085 * u)) ** 2)[..., None], dk, c['hard']); put(np.exp(-((Xg - cx - s_ * .10 * u) / (.055 * u)) ** 2 - ((Yg - ey - .10 * u) / (.17 * u)) ** 2)[..., None], dk, c['hard'] * .75); put(np.exp(-((Xg - cx - s_ * .30 * u) / (.16 * u)) ** 2 - ((Yg - ey + .055 * u) / (.045 * u)) ** 2)[..., None], dk, c['hard'] * .6)
# nose: soft sides, tip light, two nostrils
nx, ny, nw = c['nose']; put(np.exp(-((Xg - nx) / (nw * .9)) ** 2 - ((Yg - ny - .12 * nw) / (nw * .30)) ** 2)[..., None], dk, .42)
for s_ in (-1, 1): put(stroke(spl([(nx + s_ * nw * .20, ny - 1), (nx + s_ * nw * .46, ny - nw * .13), (nx + s_ * nw * .72, ny + 1)]), (3, nw * .17, 3), 1.6), tuple(v * .5 for v in dk), .85); put(stroke(spl([(nx + s_ * nw * .92, ny - nw * .52), (nx + s_ * nw * 1.04, ny - nw * .2), (nx + s_ * nw * .86, ny + nw * .04)]), (2, 7, 2), 3), dk, .5)
put(np.exp(-((Xg - nx) / (nw * .24)) ** 2 - ((Yg - ny + .62 * nw) / (nw * .26)) ** 2)[..., None], lt, .45); put((np.exp(-((Xg - nx) / (nw * .20)) ** 2) * np.clip((Yg - ey) / 60, 0, 1) * np.clip((ny - .7 * nw - Yg) / 60, 0, 1))[..., None], lt, .16)
# lips
M = spl(c['mouth'], 200); lu, ll, hw = c['lip']; mxc = cx; xs = np.linspace(-1, 1, 200); ym = np.interp(mxc + xs * hw * 1.18, M[:, 0], M[:, 1]); xl = mxc + xs * hw * 1.18; ed = np.clip(1 - np.abs(xs) ** 2.4, 0, 1); cup = np.exp(-(xs / .13) ** 2) * .16; ymc = np.interp(mxc, M[:, 0], M[:, 1])
upy = ym - (ymc - lu) * (ed ** .8) * (1 - cup); loy = ym + (ll - ymc) * np.clip(1 - np.abs(xs / .93) ** 2.2, 0, 1) ** .8; L1 = fill(np.r_[np.c_[xl, upy], np.c_[xl, ym][::-1]], 2.5); L2 = fill(np.r_[np.c_[xl, ym], np.c_[xl, loy][::-1]], 3); put(L1, c['lc'][0], .92); put(L2, c['lc'][1], .92)
put(L2 * np.exp(-((Yg - loy.max()) / ((ll - ymc) * .28)) ** 2)[..., None], c['lc'][0], .55); put(L2 * (np.exp(-((Xg - mxc - .08 * hw) / (hw * .40)) ** 2 - ((Yg - ymc - .40 * (ll - ymc)) / ((ll - ymc) * .16)) ** 2))[..., None], tuple(min(255, v * 1.35 + 34) for v in c['lc'][1]), .6 if who != 'akira' else .2); put(L1 * np.exp(-((Yg - upy.min() - 6) / 7) ** 2)[..., None], tuple(min(255, v * 1.2 + 14) for v in c['lc'][0]), .35)
put(stroke(M, (3, 7, 8, 7, 3), 1.1), (38, 14, 14), .92); put(np.exp(-((Xg - mxc) / (hw * .75)) ** 2 - ((Yg - ll - .10 * u) / (.028 * u)) ** 2)[..., None], dk, .28)
if 'mole' in c: put(fill([(c['mole'][0] + 6 * np.cos(a), c['mole'][1] + 6 * np.sin(a)) for a in np.linspace(0, 6.28, 20)], .8), (40, 16, 18), .9)
# eyes and brows, right one then its mirror
base = out.copy(); al = np.zeros((W, W, 1), np.float32)
def eput(m, colr, a=1.):
    global al; put(m, colr, a); al = 1 - (1 - al) * (1 - np.clip(m * a, 0, 1))
UP = spl([e['I'], *e['up'], e['O']]); LO = spl([e['O'], *e['lo'], e['I']]); eye = np.r_[UP, LO]; EM = fill(eye, .8); ix, iy, ir = e['ir']
sh, sa = e['shade']; top_ = UP.copy(); lift = np.interp(np.linspace(0, 1, 160), [0, .5, 1], [16, 62, 48]) * (ir / 55); eput(fill(np.r_[np.c_[UP[:, 0] + np.linspace(-4, 26, 160), UP[:, 1] - lift], UP[::-1]], 11), sh, sa); eput(stroke(LO, (10, 22, 14), 7), sh, sa * .55)
cr = np.c_[UP[:, 0] + 4, UP[:, 1] - e['crease'] * np.sin(np.linspace(.35, 2.9, 160)) ** .7 - 13 * ir / 55]; eput(stroke(cr[8:150], (2, 5, 5, 2), .9), tuple(v * .62 for v in dk), .75)
eput(EM, (244, 240, 238)); eput(EM * np.clip(1 - (Yg - np.interp(Xg.ravel(), UP[:, 0], UP[:, 1]).reshape(W, W)) / (ir * .75), 0, 1)[..., None], (134, 120, 136), .62); eput(EM * np.exp(-((Xg - e['I'][0]) / (ir * .34)) ** 2)[..., None], (206, 150, 142), .5)
rr = np.hypot(Xg - ix, (Yg - iy) * .96) / ir; an = np.arctan2(Yg - iy, Xg - ix); I0, I1, I2 = [bgr(v) for v in e['col']]; t = np.clip((Yg - iy) / ir * .5 + .5, 0, 1)[..., None]; irc = I1 * (1 - t) + I2 * t; ray = (.5 + .5 * np.sin(an * 26 + 2 * np.sin(an * 7)))[..., None] * .16; irc = irc * (1 - ray) + I0 * ray; edge = np.clip((rr - .74) / .22, 0, 1)[..., None]; irc = irc * (1 - edge * .9) + I0 * edge * .9; tp = np.clip(.38 - (Yg - iy) / ir, 0, 1)[..., None] ** 1.2; irc = irc * (1 - .72 * tp) + I0 * .72 * tp
eput(EM * np.clip((1 - rr) * ir / 1.6 + .5, 0, 1)[..., None], irc); eput(EM * np.clip((.40 - rr) * ir / 1.6 + .5, 0, 1)[..., None], (8, 6, 10)); eput(EM * np.exp(-((rr - .66) / .13) ** 2)[..., None] * np.clip((Yg - iy) / ir * 1.6 - .25, 0, 1)[..., None], tuple(min(255, v * 1.15 + 20) for v in e['col'][2]), .7)
glint = lambda x, y, r: np.clip((1 - np.hypot((Xg - x) / r, (Yg - y) / (r * 1.15))) * r / 1.5 + .5, 0, 1)[..., None]
ink = (22, 10, 14); LW = np.array(e['lid']) * 1.; eput(stroke(np.r_[UP - [0, 0], spl([e['O'], ((e['O'][0] + e['wing'][0]) / 2 + 2, (e['O'][1] + e['wing'][1]) / 2 + 5), e['wing']], 60)] if e['lash'] or 1 else UP, (*LW, LW[-1] * .8, 1.5), .7), ink); eput(stroke(LO, (LW[-1] * .8, 6, 4, 3), .9), ink, .75)
for k in range(e['lash']): a = UP[int(159 * (.62 + .11 * k))] if .62 + .11 * k < 1 else np.array(e['O'], float); eput(stroke(spl([a, a + np.array([16, -10]) * ir / 50, a + np.array([30 + 2 * k, -32]) * ir / 50], 30), (9 * ir / 50, 1.2), .6), ink)
for k in range(3 if e['lash'] else 0): a = LO[int(159 * (.10 + .13 * k))]; eput(stroke(spl([a, a + np.array([7, 8]) * ir / 50, a + np.array([17, 15]) * ir / 50], 20), (4, 1), .6), ink, .8)
B = spl(c['brow']); eput(stroke(B, c['bw'], 1.3), c['bc'], .94); rng = np.random.default_rng(3)
for k in range(26): i_ = int(rng.uniform(4, 146)); w_ = np.interp(i_ / 160, np.linspace(0, 1, len(c['bw'])), c['bw']); a = B[i_] + [0, w_ * rng.uniform(-.1, .45)]; dr = B[min(i_ + 12, 159)] - B[i_]; dr = dr / (np.linalg.norm(dr) + 1e-6); eput(stroke(np.linspace(a, a + dr * 22 + [0, -w_ * .62], 12), (3, 1), .5), tuple(v * .55 for v in c['bc']), .5)
one = out; mx = np.stack([2 * cx - Xg, Yg], -1); fo, fa = cv2.remap(one.astype(np.float32), mx[..., 0], mx[..., 1], cv2.INTER_LINEAR), cv2.remap(al, mx[..., 0], mx[..., 1], cv2.INTER_LINEAR)[..., None]; right = (Xg > cx)[..., None]; out = np.where(right, one, base * (1 - fa) + fo * fa)
for s_ in (1, -1): X_ = cx + s_ * (ix - cx); put(glint(X_ - ir * .30, iy - ir * .30, ir * .23), (255, 255, 255)); put(glint(X_ + ir * .30, iy + ir * .36, ir * .10), (255, 255, 255), .85)
out = np.clip(out, 0, 255).astype(np.uint8); cv2.imwrite(f'/tmp/clean_{who}.png', out[y0 - 60:y1 + 60, max(0, x0):x1])
# ---- the patch goes under the old texture; every corner of the chosen triangles points into it
th, tw = tex0.shape[:2]; bx = (int(max(0, S[T[sel]][..., 0].min() - 6)), int(S[T[sel]][..., 0].max() + 6), int(S[T[sel]][..., 1].min() - 6), int(min(W, S[T[sel]][..., 1].max() + 6))); pw, ph = bx[1] - bx[0], bx[3] - bx[2]; f = min(1, (tw - 8) / pw); ext = int(np.ceil(ph * f / 128) * 128 + 8); H2 = th + ext; pa = cv2.resize(out[bx[2]:bx[3], bx[0]:bx[1]], None, fx=f, fy=f, interpolation=cv2.INTER_AREA) if f < 1 else out[bx[2]:bx[3], bx[0]:bx[1]]
def grow(im_, fillc, patch=None):
    k = im_.shape[1] / tw; im_ = cv2.resize(im_, (tw, th)) if k != 1 else im_; o = np.full((H2, tw, 3), fillc, np.uint8); o[:th] = im_
    if patch is not None: o[th + 4:th + 4 + patch.shape[0], 4:4 + patch.shape[1]] = patch
    return o
imgs = {iC: grow(tex0, tuple(int(v) for v in med), pa)}
if iN is not None: imgs[iN] = grow(g.img(iN), (255, 128, 128))
if iM is not None:
    mr = g.img(iM); mr = cv2.resize(mr, (tw, th)) if mr.shape[0] != th else mr; lt_ = cv2.cvtColor(cv2.GaussianBlur(tex0, (0, 0), 2), cv2.COLOR_BGR2LAB).astype(np.float32); near_ = np.exp(-((np.abs(lt_ - ref) @ np.array([.35, 1.3, 1.3], np.float32)) / 26) ** 2)[..., None]; mr = (mr * (1 - near_) + np.array([0, 208, 255]) * near_).astype(np.uint8); imgs[iM] = grow(mr, (0, 208, 255))
if 'emissiveTexture' in mat: imgs[ti(mat['emissiveTexture'])] = grow(g.img(ti(mat['emissiveTexture'])), tuple(int(v) for v in med), pa)
At = {n: g.acc(i) for n, i in pr['attributes'].items()}; idx = T.ravel(); N = {n: a[idx] for n, a in At.items()}; uv = N['TEXCOORD_0'].astype(np.float32) % 1. if N['TEXCOORD_0'].max() > 1.001 or N['TEXCOORD_0'].min() < -.001 else N['TEXCOORD_0'].astype(np.float32); uv[:, 1] *= th / H2; s3 = np.repeat(sel, 3); q = S[idx][s3]; uv[s3] = np.c_[((q[:, 0] - bx[0]) * f + 4) / tw, ((q[:, 1] - bx[2]) * f + th + 4) / H2]; N['TEXCOORD_0'] = uv
# calm normals over the face, the sculpt's own at its rim
PP = N['POSITION'].astype(float); wd = np.unique(np.round(PP / g.H * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); nw_ = wd.max() + 1; TT = wd.reshape(-1, 3); fn = np.cross(PP[1::3] - PP[0::3], PP[2::3] - PP[0::3]); VN = np.zeros((nw_, 3)); [np.add.at(VN, TT[sel][:, k_], fn[sel]) for k_ in range(3)]; ed = np.unique(np.sort(np.vstack([TT[sel][:, [0, 1]], TT[sel][:, [1, 2]], TT[sel][:, [2, 0]]]), 1), axis=0); inn = np.zeros(nw_, bool); inn[TT[sel].ravel()] = 1; rim = np.zeros(nw_, bool); rim[TT[~sel].ravel()] = 1; rim &= inn
nv = N['NORMAL'].astype(float); own_ = np.zeros((nw_, 3)); np.add.at(own_, wd, nv); own_ /= np.maximum(np.linalg.norm(own_, axis=1, keepdims=True), 1e-9); VN /= np.maximum(np.linalg.norm(VN, axis=1, keepdims=True), 1e-30); VN = np.where((VN * own_).sum(1, keepdims=True) < 0, -VN, VN); dist = np.where(rim, 0., 9.)
for _ in range(9): np.minimum.at(dist, ed[:, 0], dist[ed[:, 1]] + 1); np.minimum.at(dist, ed[:, 1], dist[ed[:, 0]] + 1)
for _ in range(5): A_ = VN.copy(); np.add.at(A_, ed[:, 0], VN[ed[:, 1]]); np.add.at(A_, ed[:, 1], VN[ed[:, 0]]); A_[rim] = own_[rim]; VN = A_ / np.maximum(np.linalg.norm(A_, axis=1, keepdims=True), 1e-9)
kk = np.clip(dist / 3, 0, 1)[:, None]; mixn = own_ * (1 - kk) + VN * kk; mixn /= np.maximum(np.linalg.norm(mixn, axis=1, keepdims=True), 1e-9); N['NORMAL'] = np.where(s3[:, None], mixn[wd], nv).astype(np.float32)
B = g.B; ty = {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}; ctp = {'f4': 5126, 'u2': 5123, 'u1': 5121}
def putb(b_, **k):
    while len(B) % 4: B.append(0)
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(b_), **k)); B.extend(b_); return len(j['bufferViews']) - 1
for n, a in N.items():
    old = j['accessors'][pr['attributes'][n]]; a = np.ascontiguousarray(a); d_ = dict(bufferView=putb(a.tobytes(), target=34962), componentType=ctp[a.dtype.str[1:]], count=len(a), type=ty[a.shape[1]])
    if old.get('normalized') and a.dtype.kind == 'u': d_['normalized'] = True
    if n == 'POSITION': d_.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    j['accessors'].append(d_); pr['attributes'][n] = len(j['accessors']) - 1
pr.pop('indices', None)
for i, a in imgs.items(): j['images'][i].update(bufferView=putb(cv2.imencode('.jpg', a, [1, 92])[1].tobytes()), mimeType='image/jpeg'); j['images'][i].pop('uri', None)
# leave the replaced pictures and points out of the file
used = {a['bufferView'] for i, a in enumerate(j['accessors']) if 'bufferView' in a and i in ({v for m_ in j['meshes'] for p_ in m_['primitives'] for v in list(p_['attributes'].values()) + [p_.get('indices')] + [w for t_ in p_.get('targets', []) for w in t_.values()]} | {s_.get('inverseBindMatrices') for s_ in j['skins']} | {v for an_ in j.get('animations', []) for sm in an_['samplers'] for v in (sm['input'], sm['output'])})} | {i_['bufferView'] for i_ in j['images']}; O = bytearray()
for i, v in enumerate(j['bufferViews']):
    o = v.get('byteOffset', 0); d_ = B[o:o + v['byteLength']] if i in used else b'\0\0\0\0'; O += b'\0' * (-len(O) % 4); v['byteOffset'] = len(O); v['byteLength'] = len(d_); O += d_
    if i not in used: v.pop('byteStride', None)
O += b'\0' * (-len(O) % 4); j['buffers'][0]['byteLength'] = len(O); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(O)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(O), b'BIN\0') + O); print('->', dst, round(len(O) / 1e6, 1), 'MB')
