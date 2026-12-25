"""Put back the triangles settle_weights.py removed (they left holes in Diastre's shoulders and Mammon's arms; Amber, Dec 25 2026),
without the stretching: each one now moves with the part it is painted as (skin with skin, hair with hair), so where it used to join
two parts it stays with its own and lets go of the other.   fill_cuts.py before_cut.glb cut.glb out.glb"""
import sys, os
import numpy as np, cv2
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fix_weights import load, save, view, write
from rebind_hair import texture
a_, b_, out = sys.argv[1:4]; ja, a = load(a_); jb, b = load(b_); pa, pb = [j['meshes'][0]['primitives'][0] for j in (ja, jb)]; A, B = pa['attributes'], pb['attributes']; assert 'indices' not in pa
P0, _ = view(ja, a, A['POSITION']); P1, pm = view(jb, b, B['POSITION']); J, jm = view(jb, b, B['JOINTS_0']); W, wm = view(jb, b, B['WEIGHTS_0']); uv = view(jb, b, B['TEXCOORD_0'])[0]; X = np.asarray(texture(jb, b, pb)); X = X[..., :3]
X = (X * 255 if X.max() <= 1.01 else X).astype(np.uint8); lab = cv2.cvtColor(cv2.GaussianBlur(X, (0, 0), 3), cv2.COLOR_RGB2LAB).astype(float); h, w = lab.shape[:2]
n = len(P0) // 3; cut = (np.abs(P0 - P1).max(1) > 1e-6).reshape(-1, 3).any(1); H = np.ptp(P0, 0).max(); U = uv.reshape(n, 3, 2); bc = np.array([[1, 1, 1], [3, 1, 1], [1, 3, 1], [1, 1, 3]]) / np.array([[3], [5], [5], [5]]); s = np.einsum('kc,ncd->nkd', bc, U) % 1
C = lab[(s[..., 1] * (h - 1)).astype(int), (s[..., 0] * (w - 1)).astype(int)].mean(1); F = np.hstack([P0 / H, np.repeat(C, 3, 0) * [.5, 1, 1] / 700]); good = np.repeat(~cut, 3)
near = np.nonzero(good)[0][cKDTree(F[good]).query(F[~good])[1]]; bad = np.nonzero(~good)[0]; J2, W2 = J.copy(), W.copy(); J2[bad] = J[near]; W2[bad] = W[near]
nb = int(J.max()) + 1; R = np.zeros((len(bad), nb)); ww = W2[bad].astype(float); ww /= ww.sum(1, keepdims=True)
for k in range(4): np.add.at(R, (np.arange(len(bad)), J2[bad][:, k]), ww[:, k])
R = R.reshape(-1, 3, nb); d = np.abs(R[:, :, None] - R[:, None]).sum(-1) / 2; stiff = d.max((1, 2)) > .45   # corners that still disagree: the whole triangle goes with its middle corner
for t in np.nonzero(stiff)[0]: m = d[t].sum(1).argmin(); J2[bad[t * 3:t * 3 + 3]] = J2[bad[t * 3 + m]]; W2[bad[t * 3:t * 3 + 3]] = W2[bad[t * 3 + m]]
print(os.path.basename(out), 'put back', int(cut.sum()), 'held stiff', int(stiff.sum())); write(b, P0, pm); write(b, J2, jm); write(b, W2.astype(float) if wm[2] == np.float32 else W2, wm); save(out, jb, b)
