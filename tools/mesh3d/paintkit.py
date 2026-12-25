"""Small painting helpers for the flat face pictures (strokes, soft shapes, brows)."""
import cv2, numpy as np
from scipy.interpolate import splprep, splev
def spl(p, n=200): p = np.array(p, float); t, _ = splprep(p.T, s=0, k=min(3, len(p) - 1)); return np.stack(splev(np.linspace(0, 1, n), t), 1)
class Paint:
    def __init__(s, out): s.o = out.astype(np.float32); s.H, s.W = out.shape[:2]; s.Y, s.X = np.mgrid[0:s.H, 0:s.W].astype(np.float32)
    def dn(s, q, b): v = cv2.resize(q, (s.W, s.H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return (cv2.GaussianBlur(v, (0, 0), b) if b else v)[..., None]
    def fill(s, p, b=0): q = np.zeros((s.H * 2, s.W * 2), np.uint8); cv2.fillPoly(q, [np.round(np.array(p) * 32).astype(np.int32)], 255, cv2.LINE_AA, 4); return s.dn(q, b)
    def stroke(s, p, w, b=0):
        q = np.zeros((s.H * 2, s.W * 2), np.uint8); p = np.array(p); w = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(w)), w)
        for a, r in zip(p, w): cv2.circle(q, tuple(int(v) for v in a * 32), int(r * 16), 255, -1, cv2.LINE_AA, 4)
        return s.dn(q, b)
    def G(s, x, y, sx, sy, a=0): dx, dy = s.X - x, s.Y - y; return np.exp(-((dx * np.cos(a) + dy * np.sin(a)) / sx) ** 2 - ((-dx * np.sin(a) + dy * np.cos(a)) / sy) ** 2)[..., None]
    def put(s, k, c, a=1.): k = np.clip(k * a, 0, 1); s.o = s.o * (1 - k) + (np.float32(c[::-1]) if len(np.shape(c)) == 1 else c) * k
    def brow(s, p, bw, bc, seed=5):
        B = spl(p); s.put(s.stroke(B, bw, 1.6), bc, .95); rng = np.random.default_rng(seed)
        for k in range(70): i = int(rng.uniform(4, 180)); w_ = np.interp(i / 200, np.linspace(0, 1, len(bw)), bw); a = B[i] + [0, rng.uniform(-.15, .48) * w_]; d = B[min(i + 14, 199)] - B[i]; d = d / np.linalg.norm(d); s.put(s.stroke(np.linspace(a, a + d * 34 + [0, -w_ * .55], 12), (3.6, 1), .5), tuple(v * (.4 if k % 3 else 1.7) for v in bc), .5)
