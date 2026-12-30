"""The WHOLE head of hair moves, not only the ends (Amber, Dec 30 2026: "Like middle to bottom, but not top").   whole_hair.py who file.glb [out.glb]
Shape, colours and strands stay exactly as they are; only the attachment changes. Every hair point is tied to the strands it belongs to from just off the scalp,
the hidden inner layer to the same strands as the outer one, and the cap of hair on the skull to one new joint (CW_HairVolume) that engine3d/hairBounce.js springs."""
import sys, re, json, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
import cv2; from scipy.sparse import coo_matrix, diags; from scipy.spatial import cKDTree
who, src = sys.argv[1:3]; dst = sys.argv[3] if len(sys.argv) > 3 else src; e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); L = lambda p: (p - O) @ B.T / cm; nm = lambda q: str(e.j['materials'][q['mat']].get('name') or ''); ss = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1)); ex = lambda i: e.nodes[e.joints[i]].setdefault('extras', {})
curly = {'vasta': .14, 'baburu': .10, 'nikki': .10, 'esther': .08, 'rose': .11, 'diastre': .08, 'mammon': .15}.get(who, .055)   # how springy: curls stretch more than straight hair
# ---- strands
PAT = re.compile(r'SM_Hair_(TrueLoc_|R|Crown|Fore)(\d+)_(\d+)$'); ch = {}   # Mammon's strands (R, Crown, Fore) keep Astra's own spring, they only gain the bounce
for i, k in enumerate(e.jn):
    m = PAT.match(k)
    if m: ch.setdefault(int(m[2]) + {'Crown': 40, 'Fore': 60}.get(m[1], 0), []).append((int(m[3]), i))
ids = sorted(ch); ch = [[i for _, i in sorted(ch[a])] for a in ids]; src2 = {}
for i, k in enumerate(e.jn):   # inner strand -> the outer strand it copied
    s = (e.nodes[e.joints[i]].get('extras') or {}).get('cwInnerSource')
    if s: src2[i] = e.jn.index(s)
owner = np.full(len(e.jn), -1)
for c, js in enumerate(ch): owner[js] = c
for i, s in src2.items(): owner[i] = owner[s]
tip = []
for js in ch:
    t = ex(js[-1]).get('cwLocTail'); W = e.W[js[-1]]; tip.append(L((W @ np.r_[t, 1])[:3]) if t else L(W[:3, 3]) + (L(W[:3, 3]) - L(e.W[js[-2]][:3, 3])) * .9)
line = [np.array([L(e.W[i][:3, 3]) for i in js] + [t]) for js, t in zip(ch, tip)]
# ---- the skull, from the eyes and the width of the face
if who == 'tengaF':   # his transformed head has no moving lids: the same head as his normal look, so the same eyes
    ye, half, zf = np.float64(18.), 6.6, 16.5
else:
    def shut(q): k = np.linalg.norm(q['K'][q['names'].index('eyeBlink')][0], axis=1); u = np.zeros(len(k), bool); u[np.unique(q['T'])] = True; return k * u
    lid = max((q for q in e.parts if q['K'] and 'eyeBlink' in (q['names'] or [])), key=lambda q: shut(q).max()); k = shut(lid); ey = L(lid['P'])[k > k.max() * .3]; ye = ey[:, 1].mean(); half = np.abs(ey[:, 0]).max(); zf = np.percentile(ey[:, 2], 80)
sc = np.clip(half / 5.6, .85, 1.35)
C = np.array([0, ye + 2.4 * sc, zf - 8.9 * sc]); RAD = np.array([7.7, 10.2, 9.7]) * sc; print(who, 'eyes', ye.round(1), 'scale', sc.round(2), 'skull', C.round(1), RAD.round(1), 'strands', len(ch))
# ---- which points are hair
def colour(q):
    im = e.pic(q['mat']); f = e.j['materials'][q['mat']].get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])
    if im is None or q['U'] is None: return np.tile(np.array(f[:3])[::-1] ** (1 / 2.2) * 255, (len(q['P']), 1))
    im = cv2.blur(im, (5, 5)); u = q['U'] % 1; return im[np.minimum((u[:, 1] * im.shape[0]).astype(int), im.shape[0] - 1), np.minimum((u[:, 0] * im.shape[1]).astype(int), im.shape[1] - 1)].astype(float)
moved = [i for i, x in enumerate(e.jn) if owner[i] >= 0 or 'RestGuide' in x or x.startswith('SM_Hair')]; hd = e.under('Head'); refc = []
for q in e.parts:
    if q['J'] is None or q['K'] and nm(q) == 'CW_Face': continue
    q['_s'] = e.share(q, moved); q['_c'] = colour(q); q['_h'] = e.share(q, hd); m = q['_s'] > .8
    if m.sum() > 50: refc.append(q['_c'][m][::7])
refc = np.concatenate(refc); mu = np.median(refc, 0); tol = max(26., np.percentile(np.linalg.norm(refc - mu, axis=1), 97) * 1.15); print('   hair colour', np.round(mu), 'within', round(float(tol)))
vol = e.addjoint('CW_HairVolume', np.block([[e.W[e.k('Head')][:3, :3], (O + (C * cm) @ B)[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]), e.k('Head')); head = e.k('Head'); tot = 0
SMOOTH = 14; UNDER = ('CW_HairBack', 'CW_HairCore'); CUT = ('nikki',); bank = []
SKIP = ('CW_Face', 'CW_FaceSheet', 'CW_Neck', 'CW_Ear', 'CW_Hoop', 'CW_Hoops', 'CW_Temple', 'CW_Skull', 'CW_Shirt', 'CW_Turtleneck')
for q in e.parts:
    if '_s' not in q: continue
    p = L(q['P']); face = (np.abs(p[:, 0]) < 7.2 * sc) & (p[:, 1] < ye + 5 * sc) & (p[:, 2] > zf - 4.5 * sc)
    ishair = (q['_h'] > .5) & ((q['_s'] > .25) | (np.linalg.norm(q['_c'] - mu, axis=1) < tol) & ~face); ishair &= nm(q) not in SKIP
    if q['K']: ishair &= q['_s'] > .25
    if not ishair.any(): continue
    # strand each point belongs to: from its own strand's free part, passed up along the hair itself
    H = np.where(ishair)[0]; _, w = np.unique(p.round(2), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1; A0 = np.zeros((n, len(ch)))
    for c4 in range(q['J'].shape[1]):
        o = owner[q['J'][:, c4]]; m = (o >= 0) & ishair; np.add.at(A0, (w[m], o[m]), q['W'][m, c4])
    conf = A0.sum(1); T = w[q['T'][ishair[q['T']].all(1)]]; E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; G = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); G.data[:] = 1; deg = np.asarray(G.sum(1)).ravel()
    P = np.zeros((n, 3)); P[w] = p; dist = np.zeros((n, len(ch))); par = np.zeros((n, len(ch)))
    for c, ln in enumerate(line):
        best = np.full(n, 1e9)
        for i in range(len(ln) - 1):
            d = ln[i + 1] - ln[i]; t = np.clip(((P - ln[i]) @ d) / max(d @ d, 1e-9), 0, 1); r = np.linalg.norm(P - ln[i] - t[:, None] * d, axis=1); m = r < best; best[m] = r[m]; par[m, c] = i + t[m]
        dist[:, c] = best
    geo = 1 / (dist ** 2 + 6) ** 2; geo /= geo.sum(1, keepdims=True); pin = np.clip((conf - .35) / .4, 0, 1); base = np.where(conf[:, None] > .05, A0 / np.maximum(conf, 1e-6)[:, None], geo); X = np.where(pin[:, None] > 0, base, geo); D = diags(1 / np.maximum(deg, 1)) @ G
    for _ in range(160): Y = D @ X; Y = np.where(deg[:, None] > 0, Y, X); X = pin[:, None] * base + (1 - pin[:, None]) * (.985 * Y + .015 * geo)
    X /= X.sum(1, keepdims=True)
    # how free: nothing on the scalp itself, everything a few centimetres off it or hanging below it
    off = (np.linalg.norm((P - C) / RAD, axis=1) - 1) * RAD.mean(); hang = np.maximum(0, C[1] + 1.5 * sc - P[:, 1]); free = ss((off + .42 * hang * (off > -1.5) - .4) / ((1.9 if who in ('vasta', 'mammon') else 3.6) * sc)); back = ss((zf - 1.5 * sc - P[:, 2]) / (5 * sc)); front = P[:, 2] > zf - 3 * sc
    free *= np.where(P[:, 1] > ye - 2, .45 + .55 * back, 1)   # the fringe over the face stays calmer
    for _ in range(12): free = np.where(deg > 0, .5 * free + .5 * (D @ free), free)
    cap = (1 - free) * .85 * ss((off + .2) / (2.2 * sc)) * (.35 + .65 * back)
    # top two strands, two joints each, eased from joint to joint
    J = np.zeros((n, len(e.jn)), np.float32); o2 = np.argsort(-X, 1)[:, :2]; r = np.arange(n); x2 = X[r[:, None], o2]; x2 = np.maximum(x2 - np.where(np.arange(2) == 1, .12, 0), 0); x2 /= x2.sum(1, keepdims=True)
    for a in range(2):
        c = o2[:, a]; t = par[r, c]; up = np.array([ln[0][1] for ln in line])[c]; nj = np.array([len(z) for z in ch])[c]; i = np.minimum(t.astype(int), nj - 1); u = t - i; j0 = np.array([np.array(z + [z[-1]] * (10 - len(z))) for z in ch]); lo = np.where((u < .5) & (i > 0), .5 - u, 0); hi = np.where((u >= .5) & (i < nj - 1), u - .5, 0); g = free * x2[:, a]
        above = ss((P[:, 1] - up + 3 * sc) / (6 * sc)); J[r, vol] += g * above; g = g * (1 - above)   # hair standing over the root goes with the cap, it would lean the wrong way
        J[r, j0[c, i]] += g * (1 - lo - hi); J[r, j0[c, np.maximum(i - 1, 0)]] += g * lo; J[r, j0[c, np.minimum(i + 1, nj - 1)]] += g * hi
    J[r, vol] += cap; J[r, head] += np.maximum(0, 1 - J.sum(1))
    # neighbours on the hair move alike, and where hair is grown together with neck or clothes it eases into them
    old = np.zeros_like(J); wn = np.bincount(w, minlength=n)
    for c4 in range(q['J'].shape[1]): np.add.at(old, (w, q['J'][:, c4]), q['W'][:, c4])
    old /= np.maximum(old.sum(1, keepdims=True), 1e-6); hn = np.zeros(n, bool); hn[w[H]] = True; Ta = w[q['T']]; E = np.r_[Ta[:, [0, 1]], Ta[:, [1, 2]], Ta[:, [2, 0]]]; Ga = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); Ga.data[:] = 1; da = np.maximum(np.asarray(Ga.sum(1)).ravel(), 1); Da = (diags(1 / da) @ Ga).astype(np.float32)
    J[~hn] = old[~hn]
    for _ in range(SMOOTH): Y = Da @ J; J[hn] = .4 * J[hn] + .6 * Y[hn]
    o4 = np.argsort(-J, 1)[:, :4]; w4 = J[r[:, None], o4]; w4 /= w4.sum(1, keepdims=True)
    # points of a skin that are only partly on the head keep the rest where it was
    q['J'] = q['J'][:, :4].copy(); q['W'] = q['W'][:, :4].copy(); q['J'][H] = o4[w[H]]; q['W'][H] = w4[w[H]]; tot += len(H)
    q['_new'] = H; bank.append((p[H], q['J'][H], q['W'][H])) if nm(q) not in UNDER else None
    if who in CUT and nm(q) == 'body' and len(H) < len(p):   # hair and top grown together: let go where they meet, or the top is dragged up with the hair
        dark = q['_c'].max(1) < 34; nh = ~ishair; t = q['T']; low = p[t][:, :, 1].max(1) < 1 * sc; ht = ishair[t]; near = p[t].mean(1)
        web = low & ht.any(1) & nh[t].any(1); rag = (p[t][:, :, 1].max(1) < 3 * sc) & (near[:, 2] < zf - 9 * sc) & ht.all(1) & (dark[t].sum(1) >= 2)
        q['T'] = t[~(web | rag)]; print('   let go', int(web.sum()), 'scraps', int(rag.sum()), 'of', len(t))
    y = p[H][:, 1]; f = free[w[H]]; print('  ', nm(q), len(H), 'free by height', {int(a): round(float(f[(y >= a) & (y < a + 8)].mean()), 2) for a in range(24, -40, -8) if ((y >= a) & (y < a + 8)).sum() > 20})
for q in e.parts:   # the hidden layer under the curls moves with the curls that cover it
    if '_new' in q and nm(q) in UNDER and bank:
        bp, bj, bw = (np.concatenate(z) for z in zip(*bank)); d, i = cKDTree(bp).query(L(q['P'])[q['_new']], 10); k = 1 / (d + .5) ** 2; J = np.zeros((len(i), len(e.jn)), np.float32)
        for a in range(10):
            for c4 in range(4): np.add.at(J, (np.arange(len(i)), bj[i[:, a], c4]), bw[i[:, a], c4] * k[:, a])
        o4 = np.argsort(-J, 1)[:, :4]; w4 = np.take_along_axis(J, o4, 1); q['J'][q['_new']] = o4; q['W'][q['_new']] = w4 / w4.sum(1, keepdims=True)
for q in e.parts: [q.pop(z, None) for z in ('_s', '_c', '_h', '_new')]
for i in range(len(e.jn)):
    x = e.nodes[e.joints[i]].get('extras')
    if x: x.pop('cwInnerSource', None); x.pop('cwResponse', None)
Rh = e.W[head][:3, :3]; Rh = Rh / np.linalg.norm(Rh, axis=0)
for c, js in enumerate(ch):
    x = ex(js[0]); x.update(cwWholeHair=curly); x.update(cwBackRoom=.03) if who == 'tengaF' else None
    if who == 'mammon':
        for z in js[:2]:
            if 'cwWave' in ex(z): ex(z)['cwWave']['gain'] *= 1.5   # his thick mane was the stillest of all at the root
        continue
    x.update(cwLocRig='free_locs_v1', cwLocChains=len(ch)); x.setdefault('cwGravityHang', True)
    if 'cwAir12' not in x: d = line[c][0] - C; d[1] = 0; d /= np.linalg.norm(d); x['cwAir12'] = dict(radial=(Rh.T @ (d @ B)).round(5).tolist(), angle=.27, rate=1.)
    z = ex(js[-1])
    if 'cwLocTail' not in z: z['cwLocTail'] = (np.linalg.inv(e.W[js[-1]]) @ np.r_[(tip[c] * cm) @ B + O, 1])[:3].tolist()
print('   hair points', tot); e.save(dst)
