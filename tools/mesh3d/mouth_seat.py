"""The opened mouth lies on the lips and follows their curve, instead of floating in front of them (Shinichi, seen from the side): mouth_seat.py file.glb [gap mm]
Only the open shapes of the mouth piece move; the resting face, the eyes and the skin stay as they are."""
import sys, json, struct, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
f = sys.argv[1]; gap = float(sys.argv[2]) / 10 if len(sys.argv) > 2 else .05; e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; rt = np.cross(e.up, e.fwd); H = e.pos('Head')
raw = bytearray(open(f, 'rb').read()); n0 = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n0]); off = 28 + n0
def acc(i):
    a = j['accessors'][i]; assert 'sparse' not in a; v = j['bufferViews'][a['bufferView']]; T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; k = {'SCALAR': 1, 'VEC3': 3}[a['type']]; s = np.dtype(T).itemsize
    return np.ndarray((a['count'], k), T, raw, off + v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or s * k, s))
name = lambda p: j['materials'][p['material']].get('name'); C = lambda P: (P - H) @ np.array([rt, e.up, e.fwd]).T / cm
KM = [(m, p) for m in j['meshes'] for p in m['primitives'] if p.get('targets')]; fm, face = next(x for x in KM if name(x[1]) == 'CW_Face'); sm, skin = next(x for x in KM if name(x[1]) != 'CW_Face'); tn = fm['extras']['targetNames']; assert tn == sm['extras']['targetNames']
P, T = acc(face['attributes']['POSITION']), acc(face['indices'])[:, 0].reshape(-1, 3); S, Q = acc(skin['attributes']['POSITION']), acc(skin['indices'])[:, 0].reshape(-1, 3); K = [acc(t['POSITION']) for t in face['targets']]; KS = [acc(t['POSITION']) for t in skin['targets']]
used = np.unique(T); lid = np.zeros(len(P), bool); lid[used] = np.linalg.norm(K[tn.index('eyeBlink')][used], axis=1) > 1e-7; mouth = np.zeros(len(P), bool); mouth[used] = 1; mouth &= ~lid; MT = T[mouth[T].all(1)]; print('mouth points', mouth.sum(), 'triangles', len(MT))
# the skin mesh carries the folded mouth as well, in strips (outline, dark, teeth, tongue), each folded flat at rest: they are seated together
r0 = C(S); ar = np.linalg.norm(np.cross(r0[Q[:, 1]] - r0[Q[:, 0]], r0[Q[:, 2]] - r0[Q[:, 0]]), axis=1); still = np.linalg.norm(KS[tn.index('eyeBlink')], axis=1) < 1e-7; opens = np.linalg.norm(KS[tn.index('jawOpen')], axis=1) > 1e-6
def strips(n, tri):
    g = np.arange(n)
    while 1:
        h = g.copy(); m_ = h[tri].min(1); [np.minimum.at(h, tri[:, a], m_) for a in range(3)]
        if (h == g).all(): return g
        g = h
g0 = strips(len(S), Q); whole = np.ones(len(S), bool); np.logical_and.at(whole, g0[Q[:, 0]], (ar < 1e-5) & still[Q].all(1) & opens[Q].all(1))   # a strip is folded from end to end; a stray thin triangle in the skin is not one
ST = Q[whole[g0[Q[:, 0]]]]; sm_ = np.zeros(len(S), bool); sm_[np.unique(ST)] = 1; Q = Q[~sm_[Q].any(1) & (ar > 1e-5)]
print('mouth points in the skin mesh', sm_.sum(), 'strips', len(np.unique(strips(len(S), ST)[sm_])))
# other pieces of the face that lie on or under it here (cheek, moustache, the half that never got keys) count as skin too; hair and collars far in front don't
c0 = r0[sm_].mean(0) if sm_.any() else C(P)[mouth].mean(0); X = []
for q in e.parts:
    if q['K'] or q['J'] is None: continue
    t = C(q['P'])[q['T']]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); m_ = t.mean(1); X.append(t[(np.abs(m_[:, 0] - c0[0]) < 5) & (np.abs(m_[:, 1] - c0[1]) < 4.5) & (m_[:, 2] > c0[2] - 6) & (n[:, 2] > 0)])
X = np.concatenate(X) if X else np.zeros((0, 3, 3)); print('other face triangles here', len(X))
def front(A, xy):
    z = ray(A[Q[:, 0]], A[Q[:, 1]], A[Q[:, 2]], xy); x = ray(X[:, 0], X[:, 1], X[:, 2], xy, np.where(np.isfinite(z), z + 1.0, np.inf)); return np.maximum(z, x)
def ray(a, b, c, xy, top=None):   # how far forward the skin is at each (across, up)
    d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); ok = np.abs(d) > 1e-9; a, b, c, d = a[ok], b[ok], c[ok], d[ok]; o = np.full(len(xy), -np.inf)
    for i, (x, y) in enumerate(xy):
        u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / d; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / d; h = (u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6)
        if h.any():
            q = (a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]))[h]; q = q if top is None else q[q < top[i]]
            if len(q): o[i] = q.max()
    return o
B = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)]) / 6
if face['attributes']['POSITION'] == skin['attributes']['POSITION']: sm_ |= mouth; ST = np.r_[ST, MT]; mouth[:] = 0; MT = MT[:0]; print('one set of points for both')   # moved once, not twice
N = len(P); MM = np.r_[mouth, sm_]; TT = np.r_[MT, ST + N]; w = np.where(MM)[0]; G = strips(N + len(S), TT)[w]
V = lambda d: (d[:, None] * e.fwd * cm).astype(np.float32); a = w < N; R0 = np.r_[C(P), r0]; zr = front(r0, R0[w, :2]); dr = zr + gap + .04 - R0[w, 2]  # folded, it waits just in front of the closed lips (it has no area, nothing draws), so half-open mouths are on the skin too
P0, S0 = P.copy(), S.copy(); FZ = {}
for k in tn:
    if k in ('eyeBlink', 'jawOpen', 'pain', 'surprised'): continue
    d = front(C(S0 + KS[tn.index(k)]), R0[w, :2]) - zr; FZ[k] = d; K[tn.index(k)][w[a]] += V(d[a]); KS[tn.index(k)][w[~a] - N] += V(d[~a])   # a snarl or a smile moves the lips: the mouth goes with them
for k in ('jawOpen', 'pain', 'surprised'):
    i = tn.index(k); A = C(S0 + KS[i]); M = np.r_[C(P0 + K[i]), A]; z = front(A, M[w, :2]); before = M[w, 2] - z; ids = np.unique(G); lay = {g: np.median(before[G == g]) for g in ids}; order = sorted(ids, key=lambda g: (lay[g], -g)); rank = {g: n for n, g in enumerate(order)}
    lift = np.array([gap + .02 * rank[g] for g in G]); lv = np.zeros(len(M)); lv[w] = lift; new = M.copy(); new[w, 2] = z + lift
    for _ in range(12):   # no skin may poke through the middle of a piece either: lift its corners just enough
        D = np.einsum('kn,tnc->tkc', B, new[TT]); need = (front(A, D.reshape(-1, 3)[:, :2]).reshape(D.shape[:2]) + lv[TT].min(1)[:, None] * .7 - D[..., 2]).max(1)
        if need.max() < 1e-3: break
        up = np.zeros(len(M)); [np.maximum.at(up, TT[:, a], np.maximum(need, 0)) for a in range(3)]; new[:, 2] += up * .7
    after = new[w, 2] - z; print(k, 'stood out by %.1f to %.1f mm, now %.1f to %.1f mm' % (before.min() * 10, before.max() * 10, after.min() * 10, after.max() * 10), '' if np.isfinite(z).all() else 'OFF THE FACE'); add = V(new[w, 2] - M[w, 2] - dr); K[i][w[a]] += add[a]; KS[i][w[~a] - N] += add[~a]
P[w[a]] += V(dr[a]); S[w[~a] - N] += V(dr[~a])
open(f, 'wb').write(raw)
