"""Shinichi: a thin white band just inside his own collar, following its top edge, over the ragged border where collar and neck meet. Her model's points are not moved."""
import sys, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from sleeve_lining import keep_tags
p = sys.argv[1]; lift = float(sys.argv[2]) if len(sys.argv) > 2 else .1; old = open(p, 'rb').read(); e = Ed(p); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Neck'); nm = lambda q: e.j['materials'][q['mat']]['name']
sh = [q for q in e.parts if nm(q) == 'CW_Shirt'][0]; pic = e.pic(sh['mat']); P = (sh['P'] - O) @ B.T / cm; u = sh['U'] % 1; c = pic[np.minimum((u[:, 1] * pic.shape[0]).astype(int), pic.shape[0] - 1), np.minimum((u[:, 0] * pic.shape[1]).astype(int), pic.shape[1] - 1)].astype(float); white = c.min(1) > 150
nk = np.vstack([(q['P'] - O) @ B.T / cm for q in e.parts if nm(q) == 'CW_Neck']); ax = nk[:, [0, 2]].mean(0); W = P[white]; print('shirt', W.min(0).round(1), W.max(0).round(1), 'neck axis', ax.round(1)); th = np.degrees(np.arctan2(W[:, 0] - ax[0], W[:, 2] - ax[1])); r = np.hypot(W[:, 0] - ax[0], W[:, 2] - ax[1])
A = np.arange(-100, 101, 4.); Y, R = np.full(len(A), np.nan), np.full(len(A), np.nan)
for i, a in enumerate(A):
    m = np.abs(th - a) < 5
    if m.sum() < 6: continue
    y = np.percentile(W[m, 1], 94); t = m & (W[:, 1] > y - 1.2); Y[i] = y; R[i] = np.percentile(r[t], 30)
print(np.c_[A, Y, R][::3].round(1).tolist())
np.savez('/tmp/collar.npz', A=A, Y=Y, R=R)
ok = ~np.isnan(Y); a0, a1 = A[ok].min(), A[ok].max(); A2 = np.linspace(a0, a1, 49); g = lambda v: (lambda z: [z.__setitem__(slice(1, -1), (z[:-2] + 2 * z[1:-1] + z[2:]) / 4) for _ in range(5)] and z)(np.interp(A2, A[ok], v[ok])); y, rr = g(Y), g(R)
jw = np.vstack([(q['P'] - O) @ B.T / cm for q in e.parts if nm(q) in ('CW_Jaw', 'CW_Neck')]); tj = np.degrees(np.arctan2(jw[:, 0] - ax[0], jw[:, 2] - ax[1])); rj = np.hypot(jw[:, 0] - ax[0], jw[:, 2] - ax[1])
for i, a in enumerate(A2):   # outside whatever skin is left at the edge
    m = (np.abs(tj - a) < 6) & (np.abs(jw[:, 1] - y[i]) < .9)
    if m.any(): rr[i] = max(rr[i], min(rr[i] + .9, np.percentile(rj[m], 96) + .12))
for _ in range(4): rr[1:-1] = (rr[:-2] + 2 * rr[1:-1] + rr[2:]) / 4
for q in e.parts:   # scraps of the painted face down at the collar, beside the neck
    if nm(q) == 'CW_FaceSheet':
        c0 = ((q['P'][q['T']].mean(1)) - O) @ B.T / cm; a_ = np.abs(np.degrees(np.arctan2(c0[:, 0] - ax[0], c0[:, 2] - ax[1]))); bad = (c0[:, 1] < np.interp(a_, A2[24:], y[24:]) + 1.1) & (a_ > 38); print('face scraps', bad.sum()); q['T'] = q['T'][~bad] if (~bad).any() else q['T']
s, co = np.sin(np.radians(A2)), np.cos(np.radians(A2)); V, N = [], []
for k, (dy, dr) in enumerate(((lift, -.12), (lift, -.02), (-.5, .0), (-1.3, -.02))): V.append(np.c_[ax[0] + s * (rr + dr), y + dy, ax[1] + co * (rr + dr)]); N.append(np.c_[s, np.full(49, .9 if k == 0 else .1), co])
V, N = np.vstack(V), np.vstack(N); N /= np.linalg.norm(N, axis=1, keepdims=True); T = []
for k in range(3):
    for i in range(48): a, b, c_, d = k * 49 + i, k * 49 + i + 1, (k + 1) * 49 + i, (k + 1) * 49 + i + 1; T += [[a, c_, b], [b, c_, d]]
J = np.zeros((len(V), 4), int); J[:, 0], J[:, 1] = e.k('Neck'), e.k('Spine2'); w = np.zeros((len(V), 4)); w[:, 0], w[:, 1] = .3, .7
col = (np.median(c[c.min(1) > 170], 0)[::-1] / 255); lin = (col ** 2.2).tolist(); e.j['materials'].append(dict(name='CW_Collar_Inner', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=lin + [1], metallicFactor=0, roughnessFactor=.9), emissiveFactor=lin))
e.parts.append(dict(P=V * cm @ B + O, N=N @ B, T=np.array(T), U=None, G=None, C=None, J=J, W=w, K=[], names=None, mat=len(e.j['materials']) - 1, node=None, name='CW_Collar_Inner', skin=0)); 
# the neck reaches down into the collar all the way round: a skin-coloured strip just under the skin that is there
jq = next(q for q in e.parts if nm(q) == 'CW_Jaw'); J_ = (jq['P'] - O) @ B.T / cm; tJ = np.degrees(np.arctan2(J_[:, 0] - ax[0], J_[:, 2] - ax[1])); rJ = np.hypot(J_[:, 0] - ax[0], J_[:, 2] - ax[1]); A3 = np.linspace(-118, 118, 60); y3 = np.interp(A3, A2, y)
r3 = np.array([np.percentile(rJ[(np.abs(tJ - a) < 9) & (J_[:, 1] > yy - .4) & (J_[:, 1] < yy + 1.5)], 30) if ((np.abs(tJ - a) < 9) & (J_[:, 1] > yy - .4) & (J_[:, 1] < yy + 1.5)).sum() > 5 else np.nan for a, yy in zip(A3, y3)]); g3 = ~np.isnan(r3); r3 = np.interp(A3, A3[g3], r3[g3])
for _ in range(6): r3[1:-1] = (r3[:-2] + 2 * r3[1:-1] + r3[2:]) / 4
r3 = np.minimum(r3 - .06, np.interp(A3, A2, rr) - .22); V, N, T = [], [], []; s3, c3 = np.sin(np.radians(A3)), np.cos(np.radians(A3))
for dy, dr in ((1.5, -.25), (.8, -.05), (0, 0), (-1.0, .1), (-2.0, .15)): V.append(np.c_[ax[0] + s3 * (r3 + dr), y3 + dy, ax[1] + c3 * (r3 + dr)]); N.append(np.c_[s3, np.zeros(60), c3])
V, N = np.vstack(V), np.vstack(N)
for k in range(4):
    for i in range(59): a, b, c_, d = k * 60 + i, k * 60 + i + 1, (k + 1) * 60 + i, (k + 1) * 60 + i + 1; T += [[a, c_, b], [b, c_, d]]
pj = e.pic(jq['mat']); u = jq['U'] % 1; cj = pj[np.minimum((u[:, 1] * pj.shape[0]).astype(int), pj.shape[0] - 1), np.minimum((u[:, 0] * pj.shape[1]).astype(int), pj.shape[1] - 1)].astype(float); low = J_[:, 1] < 8.; cj = np.median(cj[low], 0)[::-1] / 255; print('skin', (cj * 255).round()); lin = (cj ** 2.2).tolist()
J = np.zeros((len(V), 4), int); J[:, 0], J[:, 1] = e.k('Neck'), e.k('Spine2'); w = np.zeros((len(V), 4)); w[:, 0], w[:, 1] = .6, .4
e.j['materials'].append(dict(name='CW_NeckFill', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=lin + [1], metallicFactor=0, roughnessFactor=.8), emissiveFactor=lin)); e.parts.append(dict(P=V * cm @ B + O, N=N @ B, T=np.array(T), U=None, G=None, C=None, J=J, W=w, K=[], names=None, mat=len(e.j['materials']) - 1, node=None, name='CW_NeckFill', skin=0))
e.save(p); keep_tags(old, p)
