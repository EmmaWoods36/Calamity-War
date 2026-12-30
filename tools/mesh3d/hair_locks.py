"""Hair that comes apart into locks (Amber, Dec 30 2026: "like a big piece of elastic instead of hair that separates when it goes up and down").   hair_locks.py who file.glb [out.glb]
Runs on a whole_hair.py model. Every lock gets a strand of joints of its own; the one-piece shell over them is parted along the creases between locks (points doubled, nothing
removed, so at rest it looks exactly the same). The old strands, shared by many locks, go."""
import sys, re, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
from scipy.sparse import coo_matrix, diags; from scipy.sparse.csgraph import connected_components, dijkstra; from scipy.spatial import cKDTree
who, src = sys.argv[1:3]; dst = sys.argv[3] if len(sys.argv) > 3 else src; e = Ed(src); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); L = lambda p: (p - O) @ B.T / cm; W3 = lambda p: (p * cm) @ B + O; nm = lambda q: str(e.j['materials'][q['mat']].get('name') or ''); ex = lambda i: e.nodes[e.joints[i]].setdefault('extras', {}); ss = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1)); rng = np.random.default_rng(7)
CALM = who in ('diastre', 'pierre')   # Amber: "a little glitchy": hair stays whole down to the jaw, locks swing less wide
SEG = 5; OUT, INN = dict(shinichi=(15, 9), tenganisha=(14, 9), tengaF=(14, 9)).get(who, (0, 0)); GROUP = 26 if who == 'mammon' else 0
hj = [i for i, k in enumerate(e.jn) if re.match(r'SM_Hair_', k)]; vol, head = e.k('CW_HairVolume'), e.k('Head'); first = {}
for i in hj:
    if e.jn[i].endswith('_01'): first[e.jn[i][:-3]] = i
chain = {n: [i for i in hj if e.jn[i][:-3] == n] for n in first}; tl = lambda n: L(e.W[chain[n][-1]][:3, 3]) if 'cwLocTail' not in ex(chain[n][-1]) else L((e.W[chain[n][-1]] @ np.r_[ex(chain[n][-1])['cwLocTail'], 1])[:3])
lines = {n: np.array([L(e.W[i][:3, 3]) for i in c] + [tl(n)]) for n, c in chain.items()}; short = {n for n in chain if len(chain[n]) < 6} if who != 'mammon' else {n for n in chain if 'Fore' in n}   # fringe and temples keep their own strands
hw = {id(q): e.share(q, hj) for q in e.parts if q['J'] is not None}; vw = {id(q): e.share(q, hj + [vol]) for q in e.parts if q['J'] is not None}
def weld(q): _, w = np.unique(L(q['P']).round(2), axis=0, return_inverse=True); return w.ravel()
def graph(T, n): E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; E = np.unique(np.sort(E, 1), axis=0); return E[E[:, 0] != E[:, 1]]
# ---------------------------------------------------------------- the locks that are pieces of their own
cents, tubes, sheets = [], [], []   # centre lines (cm, head space)
def centre(p, t, k=14):   # mean line through points ordered by t
    b = np.clip((t - t.min()) / max(np.ptp(t), 1e-6) * k, 0, k - 1e-3).astype(int); c = np.array([p[b == i].mean(0) for i in range(k) if (b == i).any()]); top, end = p[t <= np.quantile(t, .03)].mean(0), p[t >= np.quantile(t, .985)].mean(0); return np.r_[top[None], c, end[None]]
for q in e.parts:
    if id(q) not in hw or (hw[id(q)] > .3).sum() < 100 or nm(q) in ('CW_HairBack', 'CW_HairCore') or 'nape' in nm(q): continue
    w = weld(q); n = w.max() + 1; E = graph(w[q['T']], n); g = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)); k, l = connected_components(g, False); sz = np.bincount(l); P = np.zeros((n, 3)); P[w] = L(q['P']); q['_w'], q['_P'], q['_E'], q['_l'] = w, P, E, l
    ok = 40 if who == 'mammon' else 120; pieces = [i for i in np.where(sz > ok)[0]]
    if len(pieces) >= 20:
        for i in pieces:
            m = np.where(l == i)[0]; s0 = m[P[m, 1] > P[m, 1].max() - .6]; d = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); G = coo_matrix((d, (E[:, 0], E[:, 1])), (n, n)).tocsr(); D = dijkstra(G, False, s0, min_only=True)[m]
            if who == 'mammon': D = np.where(np.isfinite(D), D, 0); a = P[m[np.argmin(np.linalg.norm(P[m] - [0, 2, 0], axis=1))]]; D = dijkstra(G, False, [m[np.argmin(np.linalg.norm(P[m] - a, axis=1))]], min_only=True)[m]
            cents.append(centre(P[m], D)); tubes.append((id(q), i))
    elif q['K'] == [] : sheets.append(q)
print(who, 'locks of their own', len(cents), 'one-piece layers', [(nm(q), int((hw[id(q)] > .3).sum())) for q in sheets])
if GROUP and len(cents) > GROUP:   # neighbours in twos
    f = np.array([np.r_[c[0], c[len(c) // 2], c[-1]] for c in cents]); left = list(range(len(cents))); grp = np.zeros(len(cents), int); new = []
    while left:
        a = left.pop(0); m = [a]
        if left and len(new) + (len(left) + 1) // 2 >= 1: b = min(left, key=lambda b: np.linalg.norm(f[a] - f[b])); left.remove(b); m.append(b)
        for x in m: grp[x] = len(new)
        r = lambda c: np.array([np.interp(np.linspace(0, 1, 16), np.linspace(0, 1, len(c)), c[:, i]) for i in range(3)]).T; new.append(np.mean([r(cents[x]) for x in m], 0))
    cents = new
else: grp = np.arange(len(cents))
layer = {}   # locks made for a layer that has none (which part they belong to)
if OUT:   # none given: lay them out across the back, each following the flow of the hair
    for q, K in zip(sorted(sheets, key=lambda q: -q['P'].shape[0])[:2], (OUT, INN)):
        P = q['_P']; m = np.zeros(len(P), bool); m[q['_w'][hw[id(q)] > .3]] = True; y1 = np.percentile([x[0][1] for n, x in lines.items() if n not in short], 60); ax = np.array([np.median(P[m & (P[:, 1] < y1), 0]) * 0, 2.]); ys = np.linspace(y1 - 1, np.percentile(P[m, 1], 1), 16); sl = []
        for y in ys:
            a = P[m & (np.abs(P[:, 1] - y) < 2.2)]; th = np.arctan2(a[:, 0], -(a[:, 2] - 4)) if len(a) else np.zeros(0); keep = np.abs(th) < 2.1; a, th = a[keep], th[keep]
            if len(a) < K * 2:
                if sl: break
                continue
            o = np.argsort(th); sp = np.array_split(o, K); sl.append([np.median(a[i], 0) * [1, 0, 1] + [0, y, 0] for i in sp])
        sl = np.array(sl); 
        for _ in range(3): sl[1:-1] = .25 * sl[:-2] + .5 * sl[1:-1] + .25 * sl[2:]
        for k in range(K): c = sl[:, k]; stop = len(c) - int(rng.integers(0, 3)); layer.setdefault(id(q), []).append(len(cents)); cents.append(c[:stop])
    for q in sheets:
        if id(q) not in layer: layer[id(q)] = sum(layer.values(), [])
nl = len(cents); keepn = sorted(short); alll = cents + [lines[n] for n in keepn]; print('   locks', nl, 'and fringe', len(keepn))
# ---------------------------------------------------------------- joints
def resample(c, k): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.linspace(0, d[-1], k); return np.array([np.interp(t, d, c[:, i]) for i in range(3)]).T
old = {n: (dict(ex(chain[n][0])), [dict(ex(i)) for i in chain[n]], [e.W[i].copy() for i in chain[n]]) for n in chain}; base = next(iter(old.values()))[0]; Rh = e.W[head][:3, :3]; Rh = Rh / np.linalg.norm(Rh, axis=0); C = L(e.W[vol][:3, 3]); joints = []; ptsl = []; total = nl + len(keepn); far = [n for n in chain if n not in short]
for c in range(nl):
    seg = 4 if who == 'mammon' else SEG; p = resample(cents[c], seg + 1); js = []; near = min(far, key=lambda n: np.linalg.norm(resample(lines[n], 5) - resample(p, 5), axis=1).sum()); xs = old[near][1]; amp, beat = (rng.uniform(.75, 1.32), rng.uniform(.82, 1.22)) if who != 'mammon' else (rng.uniform(.5, .82), rng.uniform(.78, 1.2)); amp *= .68 if CALM else 1
    for s in range(seg):
        M = np.eye(4); M[:3, 3] = W3(p[s]); M[:3, :3] = Rh if who != 'mammon' else old[near][2][min(s, 3)][:3, :3]; js.append(e.addjoint(f'SM_Hair_TrueLoc_{c + 1:02d}_{s + 1:02d}' if who != 'mammon' else f'SM_Hair_R{c + 1}_{s + 1:02d}', M, js[-1] if js else head))
        if who == 'mammon': z = dict(xs[min(s, len(xs) - 1)]['cwWave']); z.update(gain=round(z['gain'] * amp, 4), speed=round(z['speed'] * beat, 3), side=round(float(np.clip(z['side'] + rng.uniform(-.5, .5), -1, 1)), 4), root=s == 0); ex(js[-1])['cwWave'] = z
    d = (p[:2].mean(0) - C) * [1, 0, 1]; a = rng.uniform(-.25, .25); d = np.array([d[0] * np.cos(a) - d[2] * np.sin(a), 0, d[0] * np.sin(a) + d[2] * np.cos(a)]); d /= max(np.linalg.norm(d), 1e-6); x = ex(js[0]); x['cwWholeHair'] = round(base['cwWholeHair'] * .38, 4); x['cwLock'] = [round(amp, 3), round(beat, 3), round(float(rng.uniform(-1, 1)), 3)]
    if who != 'mammon':
        A = base.get('cwAir12', {}); pf = base.get('cwLocProfile', {}); x.update(cwLocRig='free_locs_v1', cwLocChains=total, cwGravityHang=True, cwLocBodyScale=base.get('cwLocBodyScale', 1.1), cwLocProfile=dict(gain=round(float(np.clip(pf.get('gain', 1) * rng.uniform(.88, 1.14), .9, 1.18)), 4), arc=pf.get('arc', .95) * (.72 if CALM else 1)), cwAir12=dict(radial=(Rh.T @ (d @ B)).round(5).tolist(), angle=round(.27 * amp * (.5 if CALM else 1), 4), rate=round(.97 * beat, 4)))
        if 'cwBackRoom' in base: x['cwBackRoom'] = base['cwBackRoom']
        ex(js[-1])['cwLocTail'] = (np.linalg.inv(e.W[js[-1]]) @ np.r_[W3(p[-1]), 1])[:3].tolist()
    joints.append(js); ptsl.append(p)
for n in keepn: joints.append(chain[n]); ptsl.append(lines[n]); x = ex(chain[n][0]); x['cwWholeHair'] = round(base['cwWholeHair'] * .38, 4); (x.update(cwLocChains=total) if who != 'mammon' else None)
# ---------------------------------------------------------------- which lock every point belongs to, and where along it
def along(P, c):
    ln = ptsl[c]; best = np.full(len(P), 1e9); par = np.zeros(len(P))
    for i in range(len(ln) - 1): d = ln[i + 1] - ln[i]; t = np.clip(((P - ln[i]) @ d) / max(d @ d, 1e-9), 0, 1); r = np.linalg.norm(P - ln[i] - t[:, None] * d, axis=1); m = r < best; best[m] = r[m]; par[m] = i + t[m]
    return par, best
def weights(par, c):   # joint weights of a lock at this place
    js = joints[c]; k = len(js); i = np.minimum(par.astype(int), k - 1); u = par - i; lo = np.where((u < .5) & (i > 0), .5 - u, 0); hi = np.where((u >= .5) & (i < k - 1), u - .5, 0); J = np.zeros((len(par), len(e.jn)), np.float32); r = np.arange(len(par)); js = np.array(js); J[r, js[i]] += 1 - lo - hi; J[r, js[np.maximum(i - 1, 0)]] += lo; J[r, js[np.minimum(i + 1, k - 1)]] += hi; return J
nj = len(e.jn); hs = np.zeros(nj, bool); hs[hj] = True
def oldW(q, w, n): A = np.zeros((n, nj), np.float32); c = np.bincount(w, minlength=n); [np.add.at(A, (w, q['J'][:, a]), q['W'][:, a]) for a in range(q['J'].shape[1])]; return A / np.maximum(A.sum(1, keepdims=True), 1e-6)
def put(q, w, A, only=None): o = np.argsort(-A, 1)[:, :4]; v = np.take_along_axis(A, o, 1); v /= v.sum(1, keepdims=True); m = np.ones(len(w), bool) if only is None else only[w]; q['J'] = q['J'][:, :4].copy(); q['W'] = q['W'][:, :4].copy(); q['J'][m] = o[w[m]]; q['W'][m] = v[w[m]]
bank = []
for q in e.parts:
    if '_w' not in q: continue
    w, P, E, l = q['_w'], q['_P'], q['_E'], q['_l']; n = len(P); A = oldW(q, w, n); share = A[:, hs].sum(1); hair = share > .02; mine = {i: grp[k] for k, (qi, i) in enumerate(tubes) if qi == id(q)}; lab = np.full(n, -1)
    if mine:
        for i, c in mine.items(): lab[l == i] = c
        hair &= lab >= 0; parted = 0
    else:   # one piece: grow each lock along the strands; crossing a crease is what costs
        cand = (layer.get(id(q)) or list(range(nl))) + list(range(nl, total)); own = np.zeros((n, total)); S = np.full((n, len(cand)), 1e9)
        for a, c in enumerate(cand): par, d = along(P, c); S[:, a] = d * (1.0 if c < nl else 1.25)
        Tn = w[q['T']]; fn = np.cross(P[Tn[:, 1]] - P[Tn[:, 0]], P[Tn[:, 2]] - P[Tn[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9); vn = np.zeros((n, 3)); [np.add.at(vn, Tn[:, a], fn) for a in range(3)]; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
        ev = P[E[:, 1]] - P[E[:, 0]]; el = np.maximum(np.linalg.norm(ev, axis=1), 1e-6); eu = ev / el[:, None]; hollow = np.clip(((vn[E[:, 1]] - vn[E[:, 0]]) * eu).sum(1) * -1, 0, 2); deg = np.bincount(E.ravel(), minlength=n)
        near = np.argmin(S, 1); flow = np.zeros((n, 3))
        for a, c in enumerate(cand): m = near == a; ln = ptsl[c]; i = np.minimum(along(P[m], c)[0].astype(int), len(ln) - 2) if m.any() else []; flow[m] = (ln[1:] - ln[:-1])[i] if m.any() else 0
        flow /= np.maximum(np.linalg.norm(flow, axis=1, keepdims=True), 1e-9); al = np.abs((flow[E[:, 0]] * eu).sum(1)); k = (.12 + al ** 2) * np.exp(-3.2 * hollow) / el.clip(.3); K = coo_matrix((np.r_[k, k], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); K = diags(1 / np.maximum(np.asarray(K.sum(1)).ravel(), 1e-9)) @ K
        X = np.exp(-(S - S.min(1, keepdims=True)) / 1.6); X /= X.sum(1, keepdims=True); X0 = X.copy()
        for _ in range(70): X = .93 * (K @ X) + .07 * X0
        lab = np.array(cand)[np.argmax(X, 1)]
        for _ in range(4):   # no crumbs
            H = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], lab[np.r_[E[:, 1], E[:, 0]]])), (n, total)).toarray(); H[np.arange(n), lab] += .8; lab = np.where(hair, H.argmax(1), lab)
    # new weights: the hair's share goes to its own lock; near the skull neighbours still blend
    N = A.copy(); N[:, hs] = 0; split = (share > .55) & ((P[:, 1] < -5) | (not CALM)); soft = np.zeros((n, nj), np.float32)
    for c in np.unique(lab[hair]): m = hair & (lab == c); soft[m] = weights(along(P[m], c)[0], c)
    G = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
    if not mine:   # part the layer: a triangle goes with one lock, its points are doubled where locks meet
        T = q['T']; tw = w[T]; tl_ = lab[tw]; maj = np.where(tl_[:, 1] == tl_[:, 2], tl_[:, 1], tl_[:, 0])
        ed = np.sort(np.r_[tw[:, [0, 1]], tw[:, [1, 2]], tw[:, [2, 0]]], 1); tid = np.tile(np.arange(len(tw)), 3); o_ = np.lexsort((ed[:, 1], ed[:, 0])); same = (ed[o_][1:] == ed[o_][:-1]).all(1); nb = np.c_[tid[o_][1:][same], tid[o_][:-1][same]]; hot = hair[tw].all(1); nb = nb[hot[nb].all(1)]
        for _ in range(12):   # each lock is one piece from the root down: islands go to the lock they are attached to, or they would fly off by themselves
            s_ = maj[nb[:, 0]] == maj[nb[:, 1]]; k_, cl = connected_components(coo_matrix((np.ones(s_.sum()), (nb[s_, 0], nb[s_, 1])), (len(maj), len(maj))), False); size = np.bincount(cl); big = {}
            for c_ in np.unique(maj[hot]): j_ = np.unique(cl[hot & (maj == c_)]); big[c_] = j_[np.argmax(size[j_])]
            bad = hot & (cl != np.vectorize(lambda z: big.get(z, -1))(maj)); x_ = nb[~s_]; x_ = np.r_[x_, x_[:, ::-1]]; x_ = x_[bad[x_[:, 0]]]
            if not len(x_): break
            vote = {}
            for a_, b_ in zip(cl[x_[:, 0]], maj[x_[:, 1]]): vote.setdefault(a_, {}).setdefault(b_, 0); vote[a_][b_] += 1
            new_ = maj.copy()
            for a_, v_ in vote.items(): new_[cl == a_] = max(v_, key=v_.get)
            maj = new_
        lab2 = np.zeros((n, total), np.int32); np.add.at(lab2, (tw[hot].ravel(), np.repeat(maj[hot], 3)), 1); lab = np.where(lab2.any(1), lab2.argmax(1), lab); tl_ = lab[tw]; can = split[tw].all(1) & hair[tw].all(1); mixed = can & (tl_ != maj[:, None]).any(1); own = np.where(can, maj, -1); extra = {}; add = []; T = T.copy()
        for t, a in zip(*np.where(can[:, None] & (tl_ != maj[:, None]))):
            key = (T[t, a], maj[t])
            if key not in extra: extra[key] = len(q['P']) + len(add); add.append(key)
            T[t, a] = extra[key]
        q['T'] = T; vi = np.array([k[0] for k in add], int); vl = np.array([k[1] for k in add], int)
        for z in ('P', 'N', 'U', 'G', 'C', 'J', 'W'):
            if q.get(z) is not None: q[z] = np.r_[q[z], q[z][vi]]
        q['K'] = [(np.r_[a, a[vi]], None if b is None else np.r_[b, b[vi]]) for a, b in q['K']]
        key = np.r_[np.c_[w, lab[w]], np.c_[w[vi], vl]] if len(vi) else np.c_[w, lab[w]]; u, w2 = np.unique(key, axis=0, return_inverse=True); w2 = w2.ravel(); base_ = u[:, 0]; l2 = u[:, 1]; n2 = len(u); P2 = P[base_]; h2 = hair[base_]; soft2 = np.zeros((n2, nj), np.float32)
        for c in np.unique(l2[h2]): m = h2 & (l2 == c); soft2[m] = weights(along(P2[m], c)[0], c)
        E2 = graph(w2[q['T']], n2); G2 = coo_matrix((np.ones(len(E2) * 2), (np.r_[E2[:, 0], E2[:, 1]], np.r_[E2[:, 1], E2[:, 0]])), (n2, n2)).tocsr(); print('   ', nm(q), 'parted at', int(mixed.sum()), 'triangles into', len(np.unique(l2[h2])), 'locks')
        hair, soft, G, N, share, w, P, n = h2, soft2, G2, N[base_], share[base_], w2, P2, n2
    da = np.maximum(np.asarray(G.sum(1)).ravel(), 1); D = (diags(1 / da) @ G).astype(np.float32); hv = hair & (soft.sum(1) > 0)
    top = np.clip((P[:, 1] + 9) / 6, 0, 1) if CALM else np.zeros(n)
    for it_ in range(34 if CALM else 7): Y = D @ soft; t = Y.sum(1); m = hv & (t > .3) & ((it_ < 7) | (top > 0)); soft[m] = .45 * soft[m] + .55 * Y[m] / t[m, None]
    N[hair] += soft[hair] / np.maximum(soft[hair].sum(1, keepdims=True), 1e-6) * share[hair, None]; put(q, w, N, hair); bank.append((P[hair], N[hair]))
bp, bn = np.concatenate([b[0] for b in bank]), np.concatenate([b[1] for b in bank]); tree = cKDTree(bp)
for q in e.parts:   # everything else that hung on the old strands (hidden layers, small bits)
    if q['J'] is None: continue
    q['W'] = np.where(np.isin(q['J'], [i for n in far for i in chain[n]]) & (q['W'] <= .001), 0, q['W'])
    m = np.where((np.isin(q['J'], [i for n in far for i in chain[n]]) & (q['W'] > .001)).any(1))[0]
    if not len(m): continue
    nape = 'nape' in nm(q); d, i = tree.query(L(q['P'])[m], 60 if nape else 4); k = 1 / (d + (4 if nape else .3)) ** 2; A = np.einsum('ij,ijk->ik', k, bn[i]); A /= A.sum(1, keepdims=True); A[:, head] += 1.5 if nape else 0; o = np.argsort(-A, 1)[:, :4]; v = np.take_along_axis(A, o, 1); q['J'], q['W'] = q['J'][:, :4].copy(), q['W'][:, :4].copy(); q['J'][m] = o; q['W'][m] = v / v.sum(1, keepdims=True)
# ---------------------------------------------------------------- joints nobody uses any more
gone = {i for n in far for i in chain[n]} | {i for i, k in enumerate(e.jn) if re.search('RestGuide|CW_Inner', k)}; use = set(np.unique(np.concatenate([q['J'][q['W'] > 0] for q in e.parts if q['J'] is not None])).tolist()); gone -= {i for i in gone if i in use and i not in {x for n in far for x in chain[n]}}
assert not gone & use, [e.jn[i] for i in gone & use]
kids = lambda i: e.nodes[e.joints[i]].get('children', []); num = {e.joints[i]: i for i in range(len(e.jn))}
while any(c in num and num[c] not in gone for i in gone for c in kids(i)): gone -= {i for i in gone if any(c in num and num[c] not in gone for c in kids(i))}
dead = {e.joints[i] for i in gone}; keep = [i for i in range(len(e.jn)) if i not in gone]; mp = np.zeros(len(e.jn), int); mp[keep] = np.arange(len(keep))
for nd in e.nodes:
    if 'children' in nd: nd['children'] = [c for c in nd['children'] if c not in dead]; (nd.pop('children') if not nd['children'] else None)
for q in e.parts:
    [q.pop(z, None) for z in ('_w', '_P', '_E', '_l')]
    if q['J'] is not None: q['J'] = mp[np.where(q['W'] > 0, q['J'], keep[0])]
e.joints = [e.joints[i] for i in keep]; e.W = e.W[keep]; e.jn = [e.jn[i] for i in keep]; print('   joints', len(mp), '->', len(keep)); e.save(dst)
