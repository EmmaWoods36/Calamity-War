#!/usr/bin/env python3
"""Alternate outfits get the original fighter's own head, hair, hands and proportions (Amber, Dec 29 2026: "Heads, faces, fingers, arms, legs and builds should match existing base models").
1 build: arms, legs, back, shoulders and hips take the original's bone lengths, the cloth follows. 2 head: every head part comes from the original, hair joints and shape keys included.
3 hands: the original's hands and finger joints, painted in the outfit's glove colour or skin tone.      match_base.py name|all [--keep-head]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
from scipy.spatial import cKDTree
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models3d/'); SRC = '/home/claude/bk/v155/'; S2 = '/home/claude/bk/s2/'
# outfit: (file, original, hand donor, hand look: 'own' | 'skin' (tint to this fighter's skin) | (b,g,r) glove, metal)
J = {'rai_street': ('rai', 'rai/rai_locs', 'rai/rai_locs', 'own'), 'rai_training': ('rai', 'rai/rai_locs', 'rai/rai_locs', 'own'), 'nico_tunic': ('nico', 'nico/nico_locs', 'nico/nico_locs', 'own'), 'mani_tracksuit': ('mani', 'mani/mani_locs', 'rai/rai_locs', 'skin'), 'rikku_suit': ('rikku', 'rikku/rikku_locs', 'baburu/baburu_sports', ((26, 22, 22), 40)), 'shanti_street': ('shanti', 'shanti/shanti_locs', 'shanti/shanti_sports', 'skin'),
     'awar_street': ('awar_aries', 'awar_aries/awar_aries', 'adrian/adrian_sports', 'skin'), 'michelle_dragon': ('michelle', 'michelle/michelle_locs', 'michelle/michelle_locs', 'own'), 'miwa_kimono': ('miwa', 'miwa/miwa_locs', 'miwa/miwa_sports', 'skin'), 'adrian_robe': ('adrian', 'adrian/adrian_locs', 'adrian/adrian_sports', 'skin'), 'diego_uniform': ('diego', 'diego/diego', 'rai/rai_locs', 'skin'),
     'diastre_suit': ('diastre', 'diastre/diastre', 'diastre/diastre_sports', 'skin'), 'malachai_martial': ('malachai', 'malachai/malachai_locs', 'malachai/malachai_sports', 'skin'), 'baburu_new': ('baburu', None, 'baburu/baburu_sports', ((52, 132, 196), 225)), 'baburu_street': ('baburu', None, 'baburu/baburu_sports', 'skin'), 'mani_locs': ('mani', None, 'rai/rai_locs', 'skin'), 'mani': ('mani', None, 'rai/rai_locs', 'skin')}
WR = dict(rai_street=.006, rai_training=.0, nico_tunic=.012); FINGER = re.compile('Hand(Thumb|Index|Middle|Ring|Pinky)')
turn = lambda a, b: np.outer(b.rt, a.rt) + np.outer(b.up, a.up) + np.outer(b.fwd, a.fwd)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def build(t, b):   # t takes b's bone lengths
    L = lambda e, x, y: np.linalg.norm(e.pos(x) - e.pos(y)); n = len(t.joints); S = np.tile(np.eye(3), (n, 1, 1)); own = {}; ax = lambda v, r: np.eye(3) + (r - 1) * np.outer(v, v)
    for s in ('Left', 'Right'):
        for x, y in (('UpLeg', 'Leg'), ('Leg', 'Foot'), ('Arm', 'ForeArm'), ('ForeArm', 'Hand')): r = L(b, s + x, s + y) / L(t, s + x, s + y); own[s + x] = ax(unit(t.pos(s + y) - t.pos(s + x)), r); print(s[0] + x, round(r, 2), end=' ')
    wid = lambda e, x: abs((e.pos('Left' + x) - e.pos('Right' + x)) @ e.rt); rs, rh = wid(b, 'Arm') / wid(t, 'Arm'), wid(b, 'UpLeg') / wid(t, 'UpLeg'); ru = ((b.pos('Head') - b.pos('Hips')) @ b.up) / ((t.pos('Head') - t.pos('Hips')) @ t.up); print('back', round(ru, 2), 'shoulders', round(rs, 2), 'hips', round(rh, 2))
    for x, r in (('Hips', rh), ('Spine', (rh + rs) / 2), ('Spine1', rs), ('Spine2', rs), ('LeftShoulder', rs), ('RightShoulder', rs), ('Neck', 1)): own[x] = ax(t.up, ru) @ ax(t.rt, r)
    P0 = t.W[:, :3, 3].copy(); P1 = P0.copy(); done = set()
    def go(k):
        if k in done: return
        p = t.pj(k); done.add(k)
        if p is not None: go(p); P1[k] = P1[p] + S[p] @ (P0[k] - P0[p])
        nm = t.jn[k]; S[k] = own[nm] if nm in own else (np.eye(3) if p is None or re.search('^(Head|Left|Right)', nm) else S[p])   # loose cloth and belts stretch like what they hang on; heads, hands and feet keep their size
    for k in range(n): go(k)
    for q in t.parts:
        if q['J'] is None: continue
        P = np.zeros_like(q['P']); N = np.zeros_like(P); iS = np.linalg.inv(S).transpose(0, 2, 1)
        for c in range(4): k = q['J'][:, c]; w = q['W'][:, c:c + 1]; P += w * (P1[k] + np.einsum('nij,nj->ni', S[k], q['P'] - P0[k])); N += w * np.einsum('nij,nj->ni', iS[k], q['N'])
        q['P'], q['N'] = P, unit(N); q['G'] = None if q.get('G') is None else np.c_[unit(q['G'][:, :3]), q['G'][:, 3]]
    t.W[:, :3, 3] = P1; [t.setlocal(k) for k in range(n)]
def head(t, b, name):
    R = turn(b, t); hb, ht = b.pos('Head'), t.pos('Head'); f = lambda P: (P - hb) @ R.T + ht; sb = b.under('Head'); st = t.under('Head'); keepband = []
    for q in t.parts:   # old head off
        body = t.j['materials'][q['mat']].get('name') in ('CW_Body', 'model'); 
        if not body or t.share(q, st).mean() > .5: q['T'] = q['T'][:0]; continue
        on = np.isin(q['J'], list(st)); q['J'] = np.where(on, t.k('Neck'), q['J'])
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = ht - R @ hb; mp = {}
    old = {t.jn[k] for k in st}; keepj = {'Head', 'HeadTop_End'} | {x for x in old if 'Band' in x}
    for k in st:
        if t.jn[k] not in keepj and t.jn[k] not in {b.jn[i] for i in sb}: t.nodes[t.joints[k]]['name'] = 'old_%d' % k; t.jn[k] = 'old_%d' % k
    for k in sorted(sb, key=lambda k: len(chain(b, k))):
        W = M @ b.W[k]; nm = b.jn[k]
        if nm in t.jn: i = t.k(nm); (t.setlocal(i, W) if nm != 'Head' else t.W.__setitem__(i, np.block([[t.W[i][:3, :3], ht[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])))
        else: i = t.addjoint(b.nodes[b.joints[k]].get('name', nm), W, mp[b.pj(k)])
        mp[k] = i; nx = b.nodes[b.joints[k]].get('extras')
        if nx: t.nodes[t.joints[i]]['extras'] = nx   # loc rig tags
    for nm in ('Neck', 'Spine2', 'Spine1', 'Spine', 'LeftShoulder', 'RightShoulder', 'Hips'):
        if nm in b.jn: mp[b.k(nm)] = t.k(nm)
    [t.setlocal(i) for i in mp.values()]; nk = b.k('Neck'); top = (b.pos('Head') - b.pos('Neck')) @ b.up
    NK = neckfit(b, name)
    for m in range(len(b.parts)):
        q = b.parts[m]
        if q['J'] is None: continue
        h = b.share(q, sb); V = q['P'] - hb; r = np.hypot((V - 0) @ b.rt, V @ b.fwd + NECKZ.get(name, 0)); y = V @ b.up; tri = q['T']; c = (h if not q['K'] else h + b.share(q, [nk]))[tri].mean(1) > .5
        if not q['K']:   # his or her own throat too, down to a little below the collar line
            ct = q['P'][tri].mean(1) - hb; yy = ct @ b.up; el = np.hypot((ct @ b.rt) / (NK['rx'] * 1.18), (ct @ b.fwd - NK['z']) / (NK['rz'] * 1.18)); c &= ~((yy < NK['chin'] - .003) & (el < 1)); c &= ~((yy < NK['chin'] - .012) & (np.hypot(ct @ b.rt, ct @ b.fwd) < .1) & (skinny(b.pic(q['mat']), q['U'], tri, b, name) | (h[tri].mean(1) < .93)))
        if not c.any(): continue
        z = {k: v for k, v in q.items()}; z['T'] = tri[c]; z = b.tidy(z); lut = np.full(len(b.joints), t.k('Head')); [lut.__setitem__(k, v) for k, v in mp.items()]; z['J'] = lut[z['J']]; z['P'] = f(z['P']); z['N'] = z['N'] @ R.T
        if z.get('G') is not None: z['G'] = np.c_[z['G'][:, :3] @ R.T, z['G'][:, 3]]
        z['K'] = [(p @ R.T, None if n is None else n @ R.T) for p, n in z['K']]; key = ('m', q['mat'])
        t._m = getattr(t, '_m', {}); t._m.setdefault(key, None)
        if t._m[key] is None: t._m[key] = t.takemat(b, q['mat'])
        z['mat'] = t._m[key]; z['node'] = None; z['name'] = q['name'] or 'head'; t.parts.append(z)
    # shape-key parts of one face stay one mesh
    neck(t, b, NK, name)
    if name == 'malachai_martial': band(t, b, name)
def neckfit(b, name):   # how wide and deep the original's neck is, and where the chin ends
    H = b.pos('Head'); js = b.under('Head') | {b.k('Neck')}; F = [q for q in b.parts if q['K']]; V = np.vstack([q['P'] - H for q in F]); mid = np.abs(V @ b.rt) < .012; chin = (V[mid] @ b.up).min(); zf = np.percentile(V[mid] @ b.fwd, 90); X, Z = [], []
    for q in b.parts:
        if q['K'] or q['U'] is None: continue
        T = q['T'][skinny(b.pic(q['mat']), q['U'], q['T'], b, name)]; c = q['P'][T].reshape(-1, 3) - H; y = c @ b.up; m = (y < chin - .004) & (y > chin - .035) & (np.abs(c @ b.rt) < .062) & (np.abs(c @ b.fwd) < .075) & (b.share(q, js)[T].reshape(-1) > .3); X.append(np.abs(c[m] @ b.rt)); Z.append(c[m] @ b.fwd)
    X, Z = np.concatenate(X), np.concatenate(Z); r = dict(chin=chin, n=len(X), rx=.034, rz=.036, z=-.008)
    if len(X) > 60: a, c = np.percentile(Z, [6, 94]); r.update(rx=float(np.clip(np.percentile(X, 88), .026, .05)), rz=float(np.clip((c - a) / 2, .028, .052)), z=float((a + c) / 2))
    r['z'] = float(np.clip(r['z'], -.02, .004)); r.update(NECK.get(name, {})); print('neck', {k: round(v, 3) for k, v in r.items()}); return r
def neck(t, b, NK, name):   # one smooth neck: from inside the jaw down to the collar, or over the outfit's own bare throat
    H = t.pos('Head'); nA = 40; an = np.linspace(0, 2 * np.pi, nA + 1); bare_ = name in BARE; jn_ = t.pos('Neck') - H; yb = jn_ @ t.up; ys = np.r_[NK['chin'] + .05, NK['chin'] + .03, np.arange(NK['chin'] + .008, min(yb, NK['chin'] - .03) - (.055 if bare_ else .012), -.006)]; zc = NK['z'] + (np.clip(jn_ @ t.fwd, NK['z'] - LEAN.get(name, .03), NK['z'] + .03) - NK['z']) * np.clip((NK['chin'] - ys) / max(NK['chin'] - yb, .02), 0, 1.4); el = np.array([[NK['rx'] * np.sin(a), NK['rz'] * np.cos(a)] for a in an]); tone = facetone(t); R = np.full((len(ys), nA + 1), np.nan); col = np.full((len(ys), nA + 1, 3), np.nan)
    q = next(q for q in t.parts if t.j['materials'][q['mat']].get('name') == 'CW_Body'); pic = t.pic(q['mat']); arm = t.share(q, [k for k, x in enumerate(t.jn) if re.search('Arm|Hand', x)]); T = q['T'][(arm[q['T']] < .3).all(1)]; sk = skinny(pic, q['U'], T, b, name) & bare_; T = T[sk]; bc = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.33, .33, .34], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]); c = np.einsum('kc,ncd->nkd', bc, q['P'][T]).reshape(-1, 3) - H; tc = np.repeat(med(pic, q['U'], T), 7, 0) if len(T) else np.zeros((0, 3)); y = c @ t.up; x, z = c @ t.rt, c @ t.fwd - np.interp(-y, -ys, zc); a = np.arctan2(x / NK['rx'], z / NK['rz']) % (2 * np.pi); r = np.hypot(x / NK['rx'], z / NK['rz'])
    for i, y0 in enumerate(ys):
        m = (np.abs(y - y0) < .006) & (r < 3)
        for k in range(nA + 1):
            n_ = m & (np.abs((a - an[k] + np.pi) % (2 * np.pi) - np.pi) < .16)
            if n_.sum() > 2: R[i, k] = np.percentile(r[n_], 80); col[i, k] = np.median(tc[n_], 0)
    r0 = np.array([1 + .12 * max(NK['chin'] - .02 - y0, 0) / .05 for y0 in ys])[:, None] * np.ones(nA + 1); has = ~np.isnan(R); out = r0.copy(); thr = .0016 / NK['rx']; hit = has & (R + thr > r0) & (R < 1.75); out[hit] = R[hit] + thr; far = has & (R >= 1.75); out[far] = np.minimum(1.75, R[far]) - .12; out[:4] = np.minimum(out[:4], r0[:4] * [[.8], [.9], [.98], [1.02]])
    for _ in range(4): o = np.pad(out[:, :-1], ((1, 1), (1, 1)), mode='edge'); o[1:-1, 0], o[1:-1, -1] = out[:, -2], out[:, 0]; s_ = (o[:-2, 1:-1] + o[2:, 1:-1] + o[1:-1, :-2] + o[1:-1, 2:]) / 4; s_ = np.c_[s_, s_[:, 0]]; out = np.maximum(out * .5 + s_ * .5, np.where(hit, R + thr * .6, 0))
    low = np.array([np.nanmedian(col.reshape(-1, 3)[has.ravel()], 0) if has.any() else tone * .95])[0]; g = np.zeros((len(ys), nA + 1, 3), np.float32)
    for i in range(len(ys)): w = np.clip((NK['chin'] - .012 - ys[i]) / .03, 0, 1); g[i] = tone * .93 * (1 - w) + np.where(has[i][:, None], np.nan_to_num(col[i]) * .5 + low * .5, low) * w
    g = cv2.GaussianBlur(g, (5, 5), 1.2); tex = cv2.resize(g, (128, 128), interpolation=cv2.INTER_CUBIC); P = np.array([H + ys[i] * t.up + out[i, k] * el[k, 0] * t.rt + (zc[i] + out[i, k] * el[k, 1]) * t.fwd for i in range(len(ys)) for k in range(nA + 1)]); U = np.array([[(k + .5) / (nA + 1), (i + .5) / len(ys)] for i in range(len(ys)) for k in range(nA + 1)]); I = np.arange(len(P)).reshape(len(ys), nA + 1); a0, a1, b0, b1 = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); T = np.r_[np.c_[a0, b0, a1], np.c_[a1, b0, b1]]; fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, c_], fn) for c_ in range(3)]; N[I[:, 0]] += N[I[:, -1]]; N[I[:, -1]] = N[I[:, 0]]
    if (N * (P - H - ((P - H) @ t.up)[:, None] * t.up)).sum() < 0: N = -N; T = T[:, ::-1]
    y = (P - H) @ t.up; w = np.clip((y - (NK['chin'] - .05)) / .05, 0, 1); d, i_ = cKDTree(q['P']).query(P); J = np.zeros((len(P), 4), int); W = np.zeros((len(P), 4)); s2 = np.clip((NK['chin'] - .05 - y) / .04, 0, 1); J[:, 0], J[:, 1], J[:, 2] = t.k('Head'), t.k('Neck'), t.k('Spine2'); W[:, 0] = w; W[:, 2] = (1 - w) * s2; W[:, 1] = (1 - w) * (1 - s2)
    on = hit.ravel() & (y < NK['chin'] - .03); J[on], W[on] = q['J'][i_[on]], q['W'][i_[on]]
    t.j['materials'].append(dict(name='CW_Neck', pbrMetallicRoughness=dict(baseColorTexture=dict(index=t.addpic(np.clip(tex, 0, 255).astype(np.uint8), 95)), metallicFactor=0, roughnessFactor=.7))); t.parts.append(dict(P=P, N=unit(N), U=U.astype(f32), G=None, C=None, J=J, W=W, T=T, mat=len(t.j['materials']) - 1, node=None, name='CW_Neck', K=[], names=None))
LEAN = {'adrian_robe': .012, 'mani_tracksuit': .012, 'nico_tunic': .014, 'miwa_kimono': .008, 'malachai_martial': .02}
NECK = {'diastre_suit': dict(rx=.05, rz=.05), 'malachai_martial': dict(rx=.046, rz=.048), 'adrian_robe': dict(chin=-.066, rx=.037, rz=.04), 'nico_tunic': dict(rx=.028, rz=.026, z=-.004), 'mani_tracksuit': dict(z=0), 'adrian_robe': dict(chin=-.066, rx=.036, rz=.036, z=.01, back=1), 'miwa_kimono': dict(rx=.031, rz=.031, z=0)}; BARE = {'rai_training', 'shanti_street', 'michelle_dragon', 'malachai_martial', 'miwa_kimono'}
THROAT = {}; NECKR = {}; NECKZ = {}
def chain(e, k):
    o = []
    while k is not None: o.append(k); k = e.pj(k)
    return o
def med(pic, U, T, n=9): bc = np.random.default_rng(1).dirichlet((1, 1, 1), n); q = np.einsum('kc,ncd->nkd', bc, U[T].astype(float)) % 1; return np.median(pic[(q[..., 1] * pic.shape[0]).astype(int).clip(0, pic.shape[0] - 1), (q[..., 0] * pic.shape[1]).astype(int).clip(0, pic.shape[1] - 1)], 1).astype(float)
def skinny(pic, U, T, b, name):
    if pic is None or U is None: return np.zeros(len(T), bool)
    if not hasattr(b, 'tone'): b.tone = facetone(b)
    lr = np.log((med(pic, U, T) + 6) / (b.tone + 6)); return (np.ptp(lr, axis=1) < .5) & (lr.mean(1) > -1.1) & (lr.mean(1) < .5)
def facetone(b):   # the skin of the face: warm colours only, so beards, glasses and brows do not count
    H = b.pos('Head'); js = b.under('Head'); cs = []
    for q in b.parts:
        if q['U'] is None or q['J'] is None: continue
        pic = b.pic(q['mat']); h = b.share(q, js) > .5; V = q['P'] - H; s = h & (V @ b.fwd > .02) & (np.abs(V @ b.rt) < .05) & (np.abs(V @ b.up) < .06); T = q['T'][s[q['T']].all(1)]
        if len(T) > 3 and pic is not None: cs.append(med(pic, q['U'], T))
    c = np.vstack(cs); ok = (c[:, 2] > 1.22 * c[:, 1]) & (c[:, 1] > 1.08 * c[:, 0]) & (c[:, 2] > 60) & (c[:, 2] < 2.9 * c[:, 1]); c = c[ok]; return np.median(c[c[:, 2] >= np.percentile(c[:, 2], 25)], 0)
EMB = 1.0
def band(t, b, name):   # Malachai's headband: a fitted strip round his own head with the emblem from the outfit, and the outfit's two tails on the same joints
    o = Ed(SRC + name + '.glb'); H = t.pos('Head'); y0, y1 = .052, .083; P = []
    for q in t.parts:
        if q['J'] is None or q['name'] in ('CW_Neck', 'CW_Hands'): continue
        w = t.share(q, t.under('Head')) > .5; v = q['P'][w] - H; y = v @ t.up; m = (y > y0 - .004) & (y < y1 + .004); P.append(np.c_[v[m] @ t.rt, v[m] @ t.fwd, y[m]])
    P = np.vstack(P); c = np.array([0, (np.percentile(P[:, 1], 97) + np.percentile(P[:, 1], 25)) / 2 - .01]); a = np.arctan2(P[:, 0] - c[0], P[:, 1] - c[1]); r = np.hypot(P[:, 0] - c[0], P[:, 1] - c[1]); nA = 64; an = np.linspace(0, 2 * np.pi, nA + 1); lim = np.where(np.abs((an + np.pi) % (2 * np.pi) - np.pi) < 1.7, 9, .078); rows = np.linspace(0, 1, 6); R = np.zeros((6, nA + 1))
    for i, f in enumerate(rows):
        for k in range(nA + 1): m = (np.abs((a - an[k] + np.pi) % (2 * np.pi) - np.pi) < .12) & (np.abs(P[:, 2] - (y0 + f * (y1 - y0))) < .009) & (r < lim[k]); R[i, k] = np.percentile(r[m], 74) if m.sum() > 2 else np.nan
    R = np.where(np.isnan(R), np.nanmedian(R, 0, keepdims=True), R); bad = np.isnan(R); R[bad] = np.nanmedian(R)
    for _ in range(3): e = np.pad(R[:, :-1], ((0, 0), (2, 2)), mode='wrap'); s_ = sum(e[:, k:k + nA] for k in range(5)) / 5; s_ = np.c_[s_, s_[:, 0]]; R = np.maximum(s_, R * .985) * .5 + s_ * .5
    R += .0035 + .0022 * np.sin(np.pi * rows)[:, None]; R[[0, -1]] -= .004
    V = np.array([H + (c[0] + R[i, k] * np.sin(an[k])) * t.rt + (c[1] + R[i, k] * np.cos(an[k])) * t.fwd + (y0 + rows[i] * (y1 - y0)) * t.up for i in range(6) for k in range(nA + 1)]); U = np.array([[(k / nA + .5) % 1.0001 if k != nA // 2 else .9999, 1 - rows[i]] for i in range(6) for k in range(nA + 1)]); I = np.arange(len(V)).reshape(6, nA + 1); T = np.r_[np.c_[I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel()], np.c_[I[:-1, 1:].ravel(), I[1:, 1:].ravel(), I[1:, :-1].ravel()]]; keep_ = np.ptp(U[T][..., 0], axis=1) < .5; W2 = U[T].copy(); uq = []; V2 = V[T].reshape(-1, 3)
    for tr in W2:
        if np.ptp(tr[:, 0]) > .5: tr[tr[:, 0] < .5, 0] += 1
        uq.append(tr)
    U2 = np.vstack(uq); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, k], fn) for k in range(3)]; N[I[:, 0]] += N[I[:, -1]]; N[I[:, -1]] = N[I[:, 0]]; T2 = np.arange(len(V2)).reshape(-1, 3); N2 = N[T].reshape(-1, 3)
    if (N2 * (V2 - V2.mean(0))).sum() < 0: N2 = -N2; T2 = T2[:, ::-1]
    tex = np.full((128, 1024, 3), 20, np.uint8); tex = np.clip(tex + np.random.default_rng(2).normal(0, 2.5, (128, 1024, 1)) + 6 * np.sin(np.arange(128) / 6)[:, None, None], 0, 255).astype(np.uint8); k_ = Ed(A + 'rai/rai_locs.glb'); k_.g.rt, k_.g.fwd = k_.rt, k_.fwd; C, zb, _ = k_.g.draw(1400, span=.26, cy=.23); hs = cv2.cvtColor(C, cv2.COLOR_BGR2HSV); rd = (((hs[..., 0] < 9) | (hs[..., 0] > 171)) & (hs[..., 1] > 150) & (hs[..., 2] > 90)).astype(np.uint8); n_, lb, st_, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(rd, cv2.MORPH_CLOSE, np.ones((35, 35)))); b_ = 1 + int(np.argmax(st_[1:, 4])); x, y, w, h = st_[b_][:4]; a_ = cv2.GaussianBlur((rd * (lb == b_)).astype(np.float32), (0, 0), 1.6)[y:y + h, x:x + w]; cv2.imwrite('/tmp/kanji.png', C); W_ = int(92 * w / h * EMB); a_ = cv2.resize(a_, (W_, 92), interpolation=cv2.INTER_AREA)[..., None]; print('Rai kanji', w, h); x0 = 512 - W_ // 2; tex[18:110, x0:x0 + W_] = np.clip(tex[18:110, x0:x0 + W_] * (1 - a_) + np.array([28, 22, 205]) * a_, 0, 255)
    t.j['materials'].append(dict(name='CW_Headband', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=t.addpic(tex, 95)), metallicFactor=0, roughnessFactor=.8))); J_ = np.zeros((len(V2), 4), int); J_[:, 0] = t.k('Head'); t.parts.append(dict(P=V2, N=unit(N2), U=U2.astype(f32), G=None, C=None, J=J_, W=np.tile([1., 0, 0, 0], (len(V2), 1)), T=T2, mat=len(t.j['materials']) - 1, node=None, name='Headband', K=[], names=None))
    oj = [k for k, x in enumerate(o.jn) if 'Band' in x]; Ho = o.pos('Head'); D = turn(o, t); back = H + (c[1] - R[2, nA // 2]) * t.fwd + (y0 + y1) / 2 * t.up; roots = [k for k in oj if o.pj(k) not in oj]; at_ = np.mean([o.W[k][:3, 3] for k in roots], 0); mp = {}
    for k in sorted(oj, key=lambda k: len(chain(o, k))):
        W = o.W[k].copy(); W[:3, :3] = D @ W[:3, :3]; W[:3, 3] = back + D @ (W[:3, 3] - at_); nm = o.jn[k]; mp[k] = t.k(nm) if nm in t.jn else t.addjoint(o.nodes[o.joints[k]]['name'], W, mp.get(o.pj(k), t.k('Head'))); t.setlocal(mp[k], W)
        p_ = t.par.get(t.joints[mp[k]])
    for q in o.parts:
        if o.j['materials'][q['mat']].get('name') != 'CW_Body': continue
        tl = o.share(q, oj)[q['T']].mean(1) > .4; z = {k: v for k, v in q.items()}; z['T'] = q['T'][tl]; z = o.tidy(z); lut = np.full(len(o.joints), t.k('Head')); [lut.__setitem__(k, v) for k, v in mp.items()]; z['P'] = back + (z['P'] - at_) @ D.T; z['N'] = z['N'] @ D.T; z['J'] = lut[z['J']]; z['G'] = None; z['U'] = np.tile(np.array([[.1, .5]], f32), (len(z['P']), 1)); z['mat'] = len(t.j['materials']) - 1; z['node'] = None; z['name'] = 'Headband tails'; t.parts.append(z); print('tails', len(z['T']))
def handtone(b, name):   # bare skin of a model's own hands, or None when they are covered
    js = b.under('LeftHand') | b.under('RightHand'); cs = []
    for q in b.parts:
        if q['J'] is None or q['K'] or q['U'] is None or b.pic(q['mat']) is None: continue
        T = q['T'][(b.share(q, js)[q['T']] > .6).all(1)]
        if len(T) > 20: c = med(b.pic(q['mat']), q['U'], T); cs.append(c[skinny(b.pic(q['mat']), q['U'], T, b, name)])
    c = np.vstack(cs) if cs else np.zeros((0, 3)); c = c[c.max(1) > 45] if len(c) else c; return np.percentile(c, 60, 0) if len(c) > 60 else None
def hands(t, d, name, look, own=None):
    own_ = look == 'own'; cell = []; col = []
    for s in ('Left', 'Right'):
        Hd, Ht = d.W[d.k(s + 'Hand')].copy(), t.W[t.k(s + 'Hand')].copy(); sd, st_ = np.linalg.norm(Hd[:3, 0]), np.linalg.norm(Ht[:3, 0]); Hd[:3, :3] /= sd; Ht[:3, :3] /= st_; iH = np.linalg.inv(Hd); fl = lambda e: np.linalg.norm(e.pos(s + 'HandMiddle3') - e.pos(s + 'Hand')); K = 1 if own_ else np.clip(np.linalg.norm(t.pos(s + 'ForeArm') - t.pos(s + 'Hand')) / np.linalg.norm(d.pos(s + 'ForeArm') - d.pos(s + 'Hand')), .8, 1.25); K *= SIZE.get(name, 1); cut = WR.get(name, .004)
        jt = t.under(s + 'Hand'); jd = d.under(s + 'Hand'); iT = np.linalg.inv(Ht)
        for q in t.parts:   # the outfit's own hand off, from the wrist on
            if q['J'] is None: continue
            y = (q['P'] - Ht[:3, 3]) @ Ht[:3, 1]; h = t.share(q, jt) > .4; lo_ = (q['P'] - Ht[:3, 3]) @ Ht[:3, :3]
            if name == 'miwa_kimono' and t.j['materials'][q['mat']].get('name') == 'CW_Body': sk = skinny(t.pic(q['mat']), q['U'], q['T'], t, name) & (np.abs(lo_[q['T']][..., [0, 2]]).max((1, 2)) < .09) & (y[q['T']].max(1) > cut) & (y[q['T']].max(1) < .17); q['T'] = q['T'][~sk]
            
            ha = t.share(q, jt); near = np.hypot(lo_[:, 0], lo_[:, 2]) < .1; past = (ha > .12) & (y > cut + .02) & near; T_ = q['T']; off = past[T_].any(1); wr_ = ((ha > .05) & (y > cut - .012) & near)[T_].all(1)
            if wr_.any() and q['U'] is not None and t.pic(q['mat']) is not None: off |= wr_ & (skinny(t.pic(q['mat']), q['U'], T_, t, name) | (look not in ('own', 'skin')))
            q['T'] = T_[~off]
        lut = np.zeros(len(d.joints), int) + t.k(s + 'Hand'); lut[d.k(s + 'ForeArm')] = t.k(s + 'ForeArm')
        for k in sorted(jd, key=lambda k: len(chain(d, k))):
            nm = d.jn[k]
            if nm == s + 'Hand' or nm not in t.jn: continue
            L = iH @ d.W[k]; L[:3, :3] = L[:3, :3] / np.linalg.norm(L[:3, 0]); L[:3, 3] *= K; i = t.k(nm); lut[k] = i; t.W[i] = Ht @ L
        [t.setlocal(i) for i in sorted(jt, key=lambda k: len(chain(t, k)))]
        for q in d.parts:
            if q['J'] is None or q['K']: continue
            h = d.share(q, jd); L = (q['P'] - Hd[:3, 3]) @ Hd[:3, :3]; T = q['T'][(h[q['T']].mean(1) > .35) & (L[q['T'], 1].min(1) > LOW.get(d.src, .002))]
            if d.src not in GLOVED: T = T[skinny(d.pic(q['mat']), q['U'], T, d, name) | (L[T, 1].mean(1) > .03)]
            if len(T) < 20: continue
            z = {k: v for k, v in q.items()}; z['T'] = T; z = d.tidy(z); l = (z['P'] - Hd[:3, 3]) @ Hd[:3, :3] * K; fd = unit((d.pos(s + 'ForeArm') - Hd[:3, 3]) @ Hd[:3, :3]); ft = unit((t.pos(s + 'ForeArm') - Ht[:3, 3]) @ Ht[:3, :3]); ax3 = np.cross(fd, ft); sn = np.linalg.norm(ax3); ang = np.arctan2(sn, fd @ ft); ax3 = ax3 / max(sn, 1e-9); th = ang * np.clip((.02 - l[:, 1]) / .03, 0, 1); cs_, sn_ = np.cos(th)[:, None], np.sin(th)[:, None]; l = l * cs_ + np.cross(ax3, l) * sn_ + (l @ ax3)[:, None] * ax3 * (1 - cs_); z['P'] = l @ Ht[:3, :3].T + Ht[:3, 3]; z['N'] = z['N'] @ Hd[:3, :3] @ Ht[:3, :3].T; z['J'] = lut[z['J']]; w = np.where(np.isin(z['J'], list(jt | {t.k(s + 'ForeArm')})), z['W'], 0); z['W'] = w / np.maximum(w.sum(1, keepdims=True), 1e-9); cell.append((z, d.pic(q['mat']), l))
    # the hand is centred on its sleeve and a wrist runs from inside the palm down into the cuff
    out = []; wrists = []; bysd = {}
    for z, pic, l in cell: bysd.setdefault('Left' if t.jn[z['J'][0, z['W'][0].argmax()]].startswith('Left') else 'Right', []).append((z, pic, l))
    for s, L_ in bysd.items():
        Ht = t.W[t.k(s + 'Hand')].copy(); Ht[:3, :3] /= np.linalg.norm(Ht[:3, 0]); ft = unit((t.pos(s + 'ForeArm') - Ht[:3, 3]) @ Ht[:3, :3]); B_ = []; fa = {t.k(s + 'ForeArm')} | t.under(s + 'Hand')
        for q in t.parts:
            if q['J'] is None: continue
            v = (q['P'] - Ht[:3, 3]) @ Ht[:3, :3]; al = v @ ft; pr = v - al[:, None] * ft; m = (t.share(q, fa) > .5) & (al > .004) & (al < .03) & (np.linalg.norm(pr, axis=1) < .075); m[np.setdiff1d(np.arange(len(m)), q['T'])] = False; B_.append(pr[m])
        B_ = np.vstack(B_); al_ = np.vstack([l for _, _, l in L_]); ws = al_[(al_[:, 1] < .024)]; ws = ws if len(ws) > 12 else al_[al_[:, 1] < .035]; mid = lambda V: (np.percentile(V, 4, 0) + np.percentile(V, 96, 0)) / 2; hc = mid(ws); rad = (np.percentile(ws, 95, 0) - np.percentile(ws, 5, 0)) / 2; sh = mid(B_) - hc if len(B_) > 20 else np.zeros(3); sh[1] = 0; sh = np.clip(sh, -.022, .022); rc = (np.percentile(B_, 90, 0) - np.percentile(B_, 10, 0)) / 2 if len(B_) > 20 else rad; print(s, 'shift', sh.round(3), 'wrist', rad.round(3), 'cuff', rc.round(3))
        for z, pic, l in L_: z['P'] = z['P'] + sh @ Ht[:3, :3].T; out.append((z, pic))
        for k in t.under(s + 'Hand'):
            if t.jn[k] != s + 'Hand': t.W[k][:3, 3] += sh @ Ht[:3, :3].T
        [t.setlocal(k) for k in sorted(t.under(s + 'Hand'), key=lambda k: len(chain(t, k)))]
        c0 = np.array([hc[0], 0, hc[2]]) + sh; r0_ = np.array([max(rad[0], .012), max(rad[2], .01)]) * .97; r1 = np.minimum(r0_ * 1.05, np.maximum([rc[0], rc[2]], .011) * .93); ys = np.r_[.034, .026, .018, .01, .002, -.008, -.018, -.03, -.045]; nA = 20; an = np.linspace(0, 2 * np.pi, nA + 1); V = []
        for y in ys:
            cen = c0 + (np.array([0, y, 0]) if y > 0 else ft * -y); f = np.clip((.012 - y) / .02, 0, 1); r_ = r0_ * (1 - f) + r1 * f; r_ = r_ * (.72 if y > .03 else .88 if y > .022 else 1); ex = unit(np.array([1., 0, 0]) - ft * ft[0]) if y <= 0 else np.array([1., 0, 0]); ez = unit(np.array([0, 0, 1.]) - ft * ft[2]) if y <= 0 else np.array([0, 0, 1.]); V += [cen + ex * r_[0] * np.sin(a) + ez * r_[1] * np.cos(a) for a in an]
        V = np.array(V); I = np.arange(len(V)).reshape(len(ys), nA + 1); T = np.r_[np.c_[I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[:-1, 1:].ravel()], np.c_[I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel()]]; fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, k], fn) for k in range(3)]; N[I[:, 0]] += N[I[:, -1]]; N[I[:, -1]] = N[I[:, 0]]
        ref = V - np.repeat(np.array([V[I[k]].mean(0) for k in range(len(ys))]), nA + 1, 0)
        if (N * ref).sum() < 0: N = -N; T = T[:, ::-1]
        w = np.clip((np.repeat(ys, nA + 1) + .02) / .03, 0, 1); J_ = np.zeros((len(V), 4), int); W_ = np.zeros((len(V), 4)); J_[:, 0], J_[:, 1] = t.k(s + 'Hand'), t.k(s + 'ForeArm'); W_[:, 0], W_[:, 1] = w, 1 - w; wrists.append(dict(P=V @ Ht[:3, :3].T + Ht[:3, 3], N=unit(N) @ Ht[:3, :3].T, U=np.tile(np.array([[.5, .5]], f32), (len(V), 1)), G=None, C=None, J=J_, W=W_, T=T, node=None, name='CW_Wrist', K=[], names=None))
    # one small picture for both hands: every triangle gets its own corner of it
    nT = sum(len(z['T']) for z, _ in out); g = int(np.ceil(np.sqrt(nT))); size = 1024; c = size // g; tex = np.zeros((size, size, 3), np.float32); P, N, U, JJ, WW = [], [], [], [], []; i = 0; yy, xx = np.mgrid[0:c, 0:c]; m = c - 6; l1 = (xx - 2.5) / m; l2 = (yy - 2.5) / m; l1, l2 = np.clip(l1, 0, 1), np.clip(l2, 0, 1); su = np.maximum(l1 + l2, 1); ov = (l1 + l2 - su) / 2; l1, l2 = np.clip(l1 + (np.minimum(1 - (l1 + l2), 0)) / 2, 0, 1), np.clip(l2 + (np.minimum(1 - (l1 + l2), 0)) / 2, 0, 1); q0 = np.array([[2.5, 2.5], [2.5 + m, 2.5], [2.5, 2.5 + m]])
    for z, pic in out:
        h, w = pic.shape[:2]; pf = cv2.GaussianBlur(pic, (0, 0), .6).astype(np.float32)
        for tr in z['T']:
            cx, cy = (i % g) * c, (i // g) * c; uv = z['U'][tr[0]] * (1 - l1 - l2)[..., None] + z['U'][tr[1]] * l1[..., None] + z['U'][tr[2]] * l2[..., None]; tex[cy:cy + c, cx:cx + c] = cv2.remap(pf, ((uv[..., 0] % 1) * w - .5).astype(np.float32), ((uv[..., 1] % 1) * h - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); U.append((q0 + .5 + (cx, cy)) / size); i += 1
        P.append(z['P'][z['T'].ravel()]); N.append(z['N'][z['T'].ravel()]); JJ.append(z['J'][z['T'].ravel()]); WW.append(z['W'][z['T'].ravel()])
    met, rou = 0, .62
    if look != 'own':
        dt = facetone(d); hs_ = np.vstack([med(pc, z['U'], z['T']) for z, pc in out]); l = tex.max(-1) / np.median(hs_.max(1))
        if look == 'skin': ow = handtone(own, name) if own is not None else None; ow = None if ow is None or ow.max() < .72 * facetone(own).max() or handtone(d, name) is None else ow; want = facetone(t) if ow is None else ow; dt = dt if ow is None else handtone(d, name); print('hand tone' if ow is not None else 'face tone', dt[::-1].astype(int), '->', np.array(want)[::-1].astype(int)); tex = tex * (np.array(want) / dt)
        else: (cc, me_) = look; tex = np.array(cc, np.float32) * np.clip(.35 + .65 * l, .3, 1.5)[..., None]; met, rou = me_ / 255, .38 if me_ > 100 else .6
    
    yl = np.concatenate([((z['P'][z['T']].mean(1) - t.pos(sd_ + 'Hand')) @ (t.W[t.k(sd_ + 'Hand')][:3, 1] / np.linalg.norm(t.W[t.k(sd_ + 'Hand')][:3, 1]))) for z, _ in out for sd_ in [min(('Left', 'Right'), key=lambda q_: np.linalg.norm(z['P'].mean(0) - t.pos(q_ + 'Hand')))]]); cc_ = np.array([tex[(i_ // g) * c + c // 3, (i_ % g) * c + c // 3] for i_ in range(nT)]); lo_c = cc_[yl < .035]; wt = np.percentile(lo_c, 58, 0) if len(lo_c) > 8 else np.percentile(cc_, 60, 0); wt = np.array([32, 30, 30.]) if name == 'michelle_dragon' else wt; t.j['materials'].append(dict(name='CW_Wrist', pbrMetallicRoughness=dict(baseColorTexture=dict(index=t.addpic(np.full((8, 8, 3), np.clip(wt, 0, 255), np.uint8), 97)), metallicFactor=met, roughnessFactor=rou))); [w_.__setitem__('mat', len(t.j['materials']) - 1) for w_ in wrists]; t.parts += wrists
    mt = dict(name='CW_Hands', pbrMetallicRoughness=dict(baseColorTexture=dict(index=t.addpic(np.clip(tex, 0, 255).astype(np.uint8), 94)), metallicFactor=met, roughnessFactor=rou)); t.j['materials'].append(mt); P, N, U, JJ, WW = map(np.vstack, (P, N, U, JJ, WW)); t.parts.append(dict(P=P, N=unit(N), U=U.astype(f32), G=None, C=None, J=JJ, W=WW, T=np.arange(len(P)).reshape(-1, 3), mat=len(t.j['materials']) - 1, node=None, name='CW_Hands', K=[], names=None)); print('hands', nT, 'triangles, cell', c)
SIZE = {}; CUFF = {}; LOW = {'nico/nico_locs': .017, 'rai/rai_locs': .008, 'miwa/miwa_sports': .008, 'baburu/baburu_sports': .006}; GLOVED = {'michelle/michelle_locs'}
def run(n):
    who, base, don, look = J[n]; dst = [d for d in __import__('glob').glob(A + '*/' + n + '.glb')][0]; print('==', n); t = Ed((S2 if base else SRC if n.startswith('mani') else S2 + 'm_') + n + '.glb'); d = Ed(A + don + '.glb') if not don.startswith('mani') else Ed(SRC + 'mani_locs.glb'); d.src = don
    b = None
    if base:
        b = Ed((SRC + 'mani_locs.glb') if base == 'mani/mani_locs' else A + base + '.glb'); build(t, b); head(t, b, n)
    hands(t, d, n, look, b); t.save(dst)
if __name__ == '__main__':
    for n in (J if sys.argv[1] == 'all' else sys.argv[1:]): run(n)
