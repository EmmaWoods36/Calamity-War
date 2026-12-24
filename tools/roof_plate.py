"""assets/bg_fortress_roof.webp: the empty fortress roof, put together from Aaron's own anime frames (Dammo scenes 1 and 2) with the people taken out."""
import subprocess, cv2, numpy as np
def fr(f, t, n=1): a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', f'assets/opening/{f}.mp4', '-frames:v', str(n), '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout, np.uint8); return a.reshape(-1, 724, 1280, 3)
b = np.median(fr('rai_vs_dammo_1', .62, 6), 0).astype(np.uint8)          # castle, straight on; Rai and Dammo in front
best = None; g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY)
tpl = g(b)[0:215, 780:1240]                                                 # the castle top, to line up the frames where nobody blocks it
for i, a in enumerate(fr('rai_vs_dammo_1', .3, 10)[:6]):
    for s in np.arange(.75, 1.4, .0125):
        A = cv2.resize(a, None, fx=s, fy=s); 
        if A.shape[0] < 215: continue
        r = cv2.matchTemplate(g(A), tpl, cv2.TM_CCOEFF_NORMED); _, v, _, p = cv2.minMaxLoc(r); sh = cv2.Laplacian(g(a), cv2.CV_64F).var()
        if best is None or v > best[0]: best = (v, i, s, p, sh)
print('lined up', best); _, i, s, p, _ = best; a = fr('rai_vs_dammo_1', .3, 10)[i]; A = cv2.warpAffine(a, np.float32([[s, 0, 780 - p[0]], [0, s, -p[1]]]), (1280, 724), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
cv2.imwrite('/tmp/rf/A.png', np.hstack([b, A]))
fl = lambda x: x.astype(np.float32); W = np.median(fr('rai_vs_dammo_2', 5.46, 6), 0).astype(np.uint8)   # wall, floor and sky from the front
P = 166; out = W.copy()                                                     # one battlement tooth repeats every 166 px: the people are covered with the same wall further along
def feather(x0, x1, y0, y1, f=14): m = np.zeros((724, 1280), np.float32); m[y0:y1, x0:x1] = 1; return cv2.GaussianBlur(m, (0, 0), f)[..., None]
for x0, x1, dx, f in ((180, 440, 2 * P, 5), (846, 985, -2 * P, 4)):
    sh = np.roll(W, -dx, 1); m = feather(x0, x1, 150, 724 if f == 5 else 640, f); out = (fl(out) * (1 - m) + fl(sh) * m).astype(np.uint8)
# colours of the first scene (slate storm) on the second scene's wall
lab = lambda i: fl(cv2.cvtColor(i, cv2.COLOR_BGR2LAB)); L, R = lab(out), lab(b); ref = R[0:200, 540:760].reshape(-1, 3); src = L[0:300].reshape(-1, 3); G = (L - src.mean(0)) * (ref.std(0) / src.std(0)).clip(.6, 1.1) + ref.mean(0); G = L * .12 + G * .88; base = cv2.cvtColor(np.clip(G, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
# the painted torch in front of the castle, painted out for the fight backdrop (3D torches stand there)
im = np.zeros((724, 1280), np.uint8); cv2.ellipse(im, (712, 325), (46, 72), 0, 0, 360, 255, -1); nt = cv2.inpaint(b, im, 9, cv2.INPAINT_TELEA)
# the castle: straight from the drawing, with the frame where nobody stands in front filling the gap
def castle(b):
  C = fl(b); m = feather(890, 1140, 195, 724, 6); C = C * (1 - m) + fl(A) * m; dy = 78; C = cv2.warpAffine(C, np.float32([[1, 0, 0], [0, 1, dy]]), (1280, 724), borderMode=cv2.BORDER_REFLECT)
  return C
xx, yy = np.meshgrid(np.arange(1280), np.arange(724)); ma = np.clip((xx - 555) / 60, 0, 1) * np.clip((447 - yy) / 26, 0, 1) * np.clip((yy - 78) / 60, 0, 1) ** (1 - .8 * np.exp(-((xx - 921) / 26) ** 2)); ma = (ma * ma * (3 - 2 * ma))[..., None].astype(np.float32); SKY = fl(base) * (1 - ma) + castle(nt) * ma; hz = np.clip((yy - 425) / 18, 0, 1) * np.clip((574 - yy) / 14, 0, 1); hz = (hz * hz * (3 - 2 * hz))[..., None].astype(np.float32); SKY = SKY * (1 - hz) + cv2.GaussianBlur(np.repeat(SKY[424:425], 724, 0), (0, 0), 30) * np.clip(1 - (yy - 430) / 260, .4, 1)[..., None] * hz;   # mist where the painted wall was: the real one is in 3D
O = fl(base) * (1 - ma) + castle(b) * ma
# purple torches on the wall and their light on the wet stone
q = fl(b)[250:450, 620:800]; bgq = cv2.GaussianBlur(q, (0, 0), 40); pur = np.clip((q[..., 2] + q[..., 0]) / 2 - q[..., 1] - 14, 0, 255) / 60; fla = (q * np.clip(pur, 0, 1)[..., None]); r = fl(b)[450:650, 680:740]; pr = np.clip((r[..., 2] + r[..., 0]) / 2 - r[..., 1] - 14, 0, 255) / 60; rf = r * np.clip(pr, 0, 1)[..., None]
soft = lambda im, z: cv2.GaussianBlur(im, (0, 0), z); fla = soft(fla, 1.2); rf = soft(rf, 2.2) * 1.25
def add(img, y, x): h, w_ = img.shape[:2]; x0, x1 = max(x, 0), min(x + w_, 1280); O[y:y + h, x0:x1] += img[:, x0 - x:x1 - x] * (1 - O[y:y + h, x0:x1] / 330)
bk = fl(b)[330:384, 682:734]; bm = np.zeros((54, 52), np.float32); cv2.ellipse(bm, (26, 24), (16, 17), 0, 0, 360, 1, -1); bm = soft(bm, 3)[..., None]
for cx in (152, 708, 1155):
    cv2.line(O, (cx, 436), (cx, 522), (24, 18, 20), 5, cv2.LINE_AA)
    if cx != 708: add(fla, 328, cx - 88); O[408:462, cx - 26:cx + 26] = O[408:462, cx - 26:cx + 26] * (1 - bm) + bk * bm
    add(rf, 524, cx - 28)
def out_(O, path, q): big = cv2.resize(np.clip(O, 0, 255).astype(np.uint8), (1600, 905), interpolation=cv2.INTER_LANCZOS4)[2:902]; big = cv2.addWeighted(big, 1.35, cv2.GaussianBlur(big, (0, 0), 1.6), -.35, 0); cv2.imwrite(path, big, [cv2.IMWRITE_WEBP_QUALITY, q]); return big
cv2.imwrite('/tmp/rf/plate.png', out_(O, 'assets/bg_fortress_roof.webp', 92)); cv2.imwrite('/tmp/rf/sky.png', out_(SKY, 'assets/bg_fortress_roof_sky.webp', 92))   # the picture for menus and story; the same without torches behind the fight
