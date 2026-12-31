#!/usr/bin/env python3
"""Shape keys for faces that already look right (Amber, Dec 25 2026: "for the peeps that look okay already, SHAPE KEYS!!").
The resting face does not change: same points, same paint. The front of the face is moved out of the body mesh into a mesh of its own (CW_Keys, same
material) so only a few thousand points carry keys, long edges are halved so it bends smoothly, and three folded pieces are added: two eyelids and a
mouth. Folded they have no area, so nothing draws them; a key opens them. Their colours are spots of the character's own texture.
    add_keys.py in.glb out.glb <job>
Marks are read off facelib's 900 px front view: L/R = eye box as the viewer sees it (x0, x1, top, bottom) or None (hair, sunglasses); m = mouth
(x0, x1, height of the line, how far its corners hang below the middle); chin; flip: facing is guessed backwards."""
import sys, os, struct, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
from scipy.interpolate import griddata
KEY = ('eyeBlink', 'jawOpen', 'smile', 'angry', 'pain', 'surprised')
J = {
 'shinichi_new': dict(t=18, L=(322, 402, 298, 332), R=(470, 572, 294, 332), m=(415, 482, 445, 3), chin=508), 'tenganisha_new': dict(t=14, L=(334, 418, 298, 328), R=(480, 572, 286, 328), m=(410, 497, 468, 5), chin=547),
 'baburu_new': dict(t=30, L=(283, 405, 487, 541), R=(508, 632, 487, 541), m=(389, 515, 688, 0), chin=775), 'baburu_street': dict(t=28, L=(296, 408, 502, 552), R=(504, 618, 502, 552), m=(394, 510, 688, 0), chin=768), 'vasta': dict(t=6, L=(303, 404, 487, 531), R=(490, 591, 487, 531), m=(386, 513, 662, -6), chin=752),
 'akira_new': dict(swatch=1, t=14, L=None, R=(474, 542, 592, 626), m=(382, 482, 746, 6), chin=836), 'akira_sports_new': dict(swatch=1, t=14, L=None, R=(454, 532, 472, 512), m=(355, 466, 648, 5), chin=752), 'akira_gi': dict(swatch=1, t=14, L=None, R=(476, 547, 603, 637), m=(379, 484, 764, 6), chin=855),
 'nico': dict(t=26, L=(196, 370, 438, 518), R=(504, 700, 438, 518), m=(360, 516, 680, 10), chin=790), 'nico_sports': dict(t=26, L=(190, 370, 438, 510), R=(506, 684, 436, 510), m=(362, 505, 655, 8), chin=755),
 'goro': dict(t=10, L=(318, 388, 588, 618), R=(484, 546, 588, 618), m=(362, 534, 733, 2), chin=880),
 'raijin': dict(t=8, L=(348, 396, 553, 581), R=(487, 552, 550, 582), m=(362, 520, 716, 0), chin=855), 'raijin_sports': dict(t=8, fade=.14, L=(308, 382, 516, 550), R=(500, 564, 510, 548), m=(362, 515, 708, 0), chin=865),
 'mammon': dict(t=16, L=(308, 372, 680, 710), R=(498, 557, 680, 710), m=(384, 502, 842, 7), chin=960), 'mammon_sports': dict(t=12, L=(306, 368, 487, 514), R=(498, 562, 487, 512), m=(372, 512, 657, 6), chin=830),
 'dante': dict(t=8, L=(330, 400, 686, 708), R=(470, 532, 686, 708), m=(380, 492, 812, 4), chin=930), 'dante_sports': dict(t=8, L=(338, 392, 528, 556), R=(494, 552, 528, 556), m=(362, 518, 672, 14), chin=828),
 'malachai': dict(L=None, R=None, m=(357, 480, 743, 4), chin=880), 'malachai_sports': dict(L=None, R=None, m=(362, 515, 656, 2), chin=785),
 'diastre': dict(t=34, L=(284, 390, 538, 596), R=(498, 598, 538, 596), m=(355, 514, 729, 22), chin=835), 'diastre_sports': dict(t=26, L=(290, 376, 520, 570), R=(488, 572, 520, 570), m=(357, 514, 688, 20), chin=838),
 'dammo': dict(L=None, R=None, m=(382, 496, 740, 2), chin=838), 'dammo_sports': dict(L=None, R=None, m=(388, 496, 653, 2), chin=745),
 'akira': dict(t=14, L=None, R=(468, 540, 600, 634), m=(385, 470, 756, 6), chin=830), 'akira_sports': dict(t=14, L=None, R=(454, 528, 472, 520), m=(355, 466, 650, 4), chin=750),
 'tenganisha': dict(t=2, L=(302, 384, 558, 604), R=(496, 592, 558, 604), m=(375, 508, 745, 8), chin=845, flip=1),
 'rose': dict(t=18, L=(232, 366, 404, 514), R=(512, 652, 402, 514), m=(370, 510, 681, 4), chin=800), 'rose_sports': dict(t=14, L=(256, 387, 474, 560), R=(520, 649, 474, 560), m=(382, 528, 715, 0), chin=830),
 'adrian': dict(t=8, L=(288, 375, 648, 684), R=(487, 585, 648, 686), m=(358, 500, 818, 8), chin=930), 'adrian_sports': dict(t=10, L=(290, 372, 500, 530), R=(488, 578, 500, 536), m=(357, 498, 675, 6), chin=775),
 'roger': dict(t=8, L=(292, 388, 552, 584), R=(478, 582, 550, 584), m=(355, 508, 746, 4), chin=850), 'roger_sports': dict(t=10, L=(294, 388, 578, 608), R=(470, 575, 570, 606), m=(360, 510, 756, 8), chin=880),
 'rikku': dict(t=22, L=(203, 370, 428, 512), R=(508, 682, 428, 512), m=(374, 502, 682, 10), chin=795), 'rikku_sports': dict(t=22, L=(210, 360, 492, 580), R=(516, 665, 492, 580), m=(364, 512, 745, 10), chin=850),
 'nikki_c': dict(t=22, L=(248, 376, 634, 698), R=(504, 632, 634, 698), m=(371, 510, 850, -8), chin=940), 'baburu_c': dict(t=22, L=(262, 382, 542, 584), R=(475, 594, 542, 584), m=(354, 504, 752, -3), chin=875),
 'semuda_c': dict(t=34, L=(283, 390, 542, 594), R=(499, 607, 542, 594), m=(384, 508, 740, -4), chin=830), 'akira_c': dict(t=10, L=(330, 403, 598, 628), R=(465, 538, 598, 628), m=(389, 479, 757, -3), chin=845),
 'miwa': dict(t=26, L=(262, 367, 512, 586), R=(496, 622, 512, 586), m=(380, 492, 724, 10), chin=818), 'miwa_sports': dict(t=18, L=(282, 368, 576, 628), R=(498, 592, 572, 630), m=(382, 486, 756, 2), chin=842) }

def main(src, dst, job, dbg=None):
    c = J[job]; g = Glb(src); j = g.j
    if c.get('flip'): g.fwd, g.rt = -g.fwd, -g.rt
    W = 900; V = g.view(W); k = W / (g.H * .62); org = g.head + g.up * g.H * .16; back = lambda S: org + ((S[:, :1] - W / 2) * g.rt + (W / 2 - S[:, 1:2]) * g.up + S[:, 2:3] * g.fwd) / k
    col, zb, tid = g.draw(W); prims = list(g.prims()); m0, m1, my, sag = c['m']; mx, hw = (m0 + m1) / 2, (m1 - m0) / 2; eyes = [e for e in (c['L'], c['R']) if e]
    ey = np.mean([(e[2] + e[3]) / 2 for e in eyes]) if eyes else my - (c['chin'] - my) * 1.45; u = c['chin'] - ey; ed = (abs(np.mean(c['R'][:2]) - mx) if c['R'] else u * .42); EC = [(mx - ed, ey), (mx + ed, ey)]
    # ---- the skin as a height map: grown from the cheeks and nose, never jumping onto hair or a collar in front of it
    seeds = [(int(mx), int((ey + my) / 2)), (int(mx - .3 * u), int(ey + .3 * u)), (int(mx + .3 * u), int(ey + .3 * u)), (int(mx), int(my + .4 * (c['chin'] - my)))]; face = np.zeros((W, W), bool); st = [s for s in seeds if zb[s[1], s[0]] > -1e8]; y0, y1 = int(ey - .55 * u), min(W - 1, int(c['chin'] + .12 * u)); x0, x1 = int(mx - 1.0 * u), int(mx + 1.0 * u)
    for x, y in st: face[y, x] = 1
    while st:
        x, y = st.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = x + dx, y + dy
            if x0 < a < x1 and y0 < b < y1 and 0 <= a < W and not face[b, a] and abs(zb[b, a] - zb[y, x]) < 7: face[b, a] = 1; st.append((a, b))
    sheet_ = [i for i, q in enumerate(prims) if q[5].get('name') == 'CW_FaceSheet']
    if sheet_: face = (tid[..., 0] == sheet_[0]) if face.dtype == bool else (tid[..., 0] == sheet_[0]).astype(face.dtype)   # bangs hanging over the eyes do not count as face
    yy, xx = np.nonzero(face); pick = np.random.default_rng(1).permutation(len(xx))[:9000]; GX, GY = np.meshgrid(np.arange(0, W, 6), np.arange(0, W, 6)); z6 = griddata((xx[pick], yy[pick]), zb[yy[pick], xx[pick]], (GX, GY), 'linear'); zn = griddata((xx[pick], yy[pick]), zb[yy[pick], xx[pick]], (GX, GY), 'nearest'); z6 = np.where(np.isnan(z6), zn, z6).astype(np.float32); ZS = cv2.GaussianBlur(cv2.resize(z6, (GX.shape[1] * 6, GX.shape[0] * 6), interpolation=cv2.INTER_LINEAR), (0, 0), 2)
    zs = lambda x, y: ZS[np.clip(np.round(y).astype(int), 0, ZS.shape[0] - 1), np.clip(np.round(x).astype(int), 0, ZS.shape[1] - 1)]
    # ---- how far each point of the face moves for each key, in view pixels
    sm = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); gs = lambda x, y, cx, cy, sx, sy: np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2); line = lambda x: my + sag * np.clip(np.abs((x - mx) / hw), 0, 1.3) ** 2
    OPEN = dict(jawOpen=.215 * u, pain=.075 * u, surprised=.12 * u); WIDE = dict(jawOpen=.86, pain=1.0, surprised=.62)
    def gap(key, x):
        q = np.clip(1 - ((x - mx) / (hw * WIDE[key])) ** 2, 0, 1); return OPEN[key] * q ** (.35 if key == 'pain' else .55)
    arch = lambda x: u * (-.03 + .085 * np.clip(np.abs((x - mx) / hw), 0, 1.15) ** 2)   # hurt: corners pulled down, middle of the lip up, so bared teeth are not a grin
    def move(key, x, y, d):
        dx, dy = np.zeros_like(x), np.zeros_like(x); below = y - line(x); t = (x - mx) / hw
        if key in OPEN:   # lower lip follows the opening, the chin drops straight, the neck stays
            o = OPEN[key]; rigid = o * .92 * (1 - sm((np.abs(t) - 1.15) / 1.1)); s = sm(below / (.26 * u)); dy = np.where(below > 0, gap(key, x) * (1 - s) + rigid * s, 0) * (1 - sm((y - c['chin'] + .02 * u) / (c.get('fade', .42) * u))) * (below > 0)
            dy -= .05 * o * gs(x, y, mx, my - .03 * u, hw, .07 * u) * (below <= 0)
        br = lambda a, b, w=1.: sum(gs(x, y, ex, ey - .16 * u, .21 * u, .10 * u) * np.clip(.5 - np.sign(ex - mx) * (x - ex) / (.36 * u), 0, 1) * a + gs(x, y, ex, ey - .16 * u, .21 * u, .10 * u) * np.clip(.5 + np.sign(ex - mx) * (x - ex) / (.36 * u), 0, 1) * b for ex, _ in EC)
        if key == 'angry': dy += br(.075 * u, -.012 * u); dx += sum(-np.sign(ex - mx) * .03 * u * gs(x, y, ex, ey - .15 * u, .2 * u, .09 * u) for ex, _ in EC); dy += .035 * u * sum(gs(x, y, mx + s * hw, my + sag, .1 * u, .07 * u) for s in (-1, 1))
        if key == 'pain': dy += arch(x) * np.exp(-(below / (.13 * u)) ** 2) * (1 - sm((np.abs(t) - 1.05) / .6)); dy += br(.055 * u, .02 * u) - .02 * u * sum(gs(x, y, mx + s * .36 * u, ey + .27 * u, .16 * u, .1 * u) for s in (-1, 1))
        if key == 'surprised': dy += br(-.085 * u, -.07 * u)
        if key == 'smile':
            for s in (-1, 1): q = gs(x, y, mx + s * hw, my + sag, .13 * u, .11 * u); dy -= q * (.072 * u + sag * .85); dx += s * q * .045 * u; dy -= .022 * u * gs(x, y, mx + s * .36 * u, ey + .28 * u, .16 * u, .1 * u)
        near = zs(x, y); keep = np.clip(1 - (near - d - .30 * u) / (.25 * u), 0, 1) * np.clip(1 - (d - near - .045 * u) / (.03 * u), 0, 1); return dx * keep, dy * keep
    # ---- triangles of the body mesh that move
    sheet = [i for i, q in enumerate(prims) if q[5].get('name') == 'CW_FaceSheet']; mi, pi, P, U, T, mat = prims[sheet[0] if sheet else np.bincount(tid[..., 0][face].astype(int)).argmax()]   # the piece the face itself is on
    pr = j['meshes'][mi]['primitives'][pi]; at = {n: g.acc(i) for n, i in pr['attributes'].items()}; S = V(P); D = {q: move(q, S[:, 0], S[:, 1], S[:, 2]) for q in KEY}; mv = np.max([np.hypot(*D[q]) for q in KEY], 0) > .12
    hj = [i for i, n in enumerate(g.jn) if __import__('re').search(r'head|neck|jaw|eye|hair', n, 2)]; hw_ = sum((at['WEIGHTS_0'][:, q].astype(float) * np.isin(at['JOINTS_0'][:, q], hj)) for q in range(4)); hw_ = hw_ / max(1e-9, at['WEIGHTS_0'].astype(float).sum(1).max()); mv &= hw_ > .5
    sel = mv[T].any(1); F = T[sel]; used, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); A = {n: a[used].astype(np.float64) if n not in ('JOINTS_0', 'JOINTS_1') else a[used] for n, a in at.items()}; frozen = ~mv[used]
    def weld(p): return np.unique(np.round(p * k * 40).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    n0 = len(F)
    for _ in range(4):   # halve long edges that lie inside the region, the same way on both sides
        w = weld(A['POSITION']); E = {}
        for t, f in enumerate(F):
            for a, b in ((0, 1), (1, 2), (2, 0)): E.setdefault((min(w[f[a]], w[f[b]]), max(w[f[a]], w[f[b]])), []).append(t)
        X = V(A['POSITION']); cut = {e for e, ts in E.items() if len(ts) == 2}; need = set()
        for t, f in enumerate(F):
            for a, b in ((0, 1), (1, 2), (2, 0)):
                e = (min(w[f[a]], w[f[b]]), max(w[f[a]], w[f[b]]))
                if e in cut and np.linalg.norm(X[f[a]] - X[f[b]]) > .08 * u: need.add(e)
        if not need: break
        new = {n: [] for n in A}; fr = []; nb = len(X); mid = {}; out = []
        def half(a, b):
            q = (min(a, b), max(a, b))
            if q not in mid:
                mid[q] = nb + len(fr); fr.append(0)
                for n in A:
                    if n.startswith('JOINTS') or n.startswith('WEIGHTS'): continue
                    v = (A[n][a] + A[n][b]) / 2; new[n].append(v / max(1e-9, np.linalg.norm(v)) if n == 'NORMAL' else v)
                for z in ('0', '1'):   # blend the two skins and keep the strongest four
                    if 'JOINTS_' + z not in A or z == '1': continue
                    d = {}
                    for i in (a, b):
                        for zz in ('0', '1'):
                            if 'JOINTS_' + zz in A:
                                for q_ in range(4): d[int(A['JOINTS_' + zz][i, q_])] = d.get(int(A['JOINTS_' + zz][i, q_]), 0) + A['WEIGHTS_' + zz][i, q_] / 2
                    top = sorted(d.items(), key=lambda e: -e[1])[:8 if 'JOINTS_1' in A else 4]; tot = sum(A['WEIGHTS_' + zz][a].sum() for zz in ('0', '1') if 'WEIGHTS_' + zz in A); s_ = sum(v for _, v in top) or 1; top = [(q_, v * tot / s_) for q_, v in top] + [(0, 0)] * 8
                    for zi, zz in enumerate(('0', '1')):
                        if 'JOINTS_' + zz in A: new['JOINTS_' + zz].append([q_ for q_, _ in top[zi * 4:zi * 4 + 4]]); new['WEIGHTS_' + zz].append([v for _, v in top[zi * 4:zi * 4 + 4]])
            return mid[q]
        for f in F:
            h = [half(f[a], f[b]) if (min(w[f[a]], w[f[b]]), max(w[f[a]], w[f[b]])) in need else None for a, b in ((0, 1), (1, 2), (2, 0))]; s = [q is not None for q in h]; a, b, d_ = f
            if sum(s) == 0: out.append(f)
            elif sum(s) == 3: out += [(a, h[0], h[2]), (h[0], b, h[1]), (h[2], h[1], d_), (h[0], h[1], h[2])]
            else:
                r = next(i for i in range(3) if (s[i] and not s[(i + 1) % 3] and sum(s) == 1) or (sum(s) == 2 and not s[(i + 2) % 3])); f_ = np.roll(f, -r); h_ = h[r:] + h[:r]
                out += [(f_[0], h_[0], f_[2]), (h_[0], f_[1], f_[2])] if sum(s) == 1 else [(h_[0], f_[1], h_[1]), (f_[0], h_[0], h_[1]), (f_[0], h_[1], f_[2])]
        A = {n: np.concatenate([A[n], np.array(new[n]).reshape(-1, A[n].shape[1]).astype(A[n].dtype)]) for n in A}; frozen = np.concatenate([frozen, np.zeros(len(fr), bool)]); F = np.array(out)
    X = V(A['POSITION']); DK = {}
    fw = np.zeros(weld(A['POSITION']).max() + 1, bool); ww = weld(A['POSITION']); fw[ww[frozen]] = 1; frozen = fw[ww]
    for q in KEY: dx, dy = move(q, *X.T); dx[frozen] = dy[frozen] = 0; DK[q] = np.stack([dx, dy, np.zeros_like(dx)], 1)
    # ---- colours: small even spots of the face as it is painted
    tex = g.img(j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); th, tw = tex.shape[:2]; own = [i for i, p in enumerate(prims) if p[0] == mi and p[1] == pi][0]; lab = cv2.GaussianBlur(col, (0, 0), 1.5).astype(float); flat = cv2.blur((cv2.absdiff(col, cv2.blur(col, (9, 9)))).max(-1).astype(np.float32), (9, 9)); ok = face & (tid[..., 0] == own)
    def spot(want, box=None, dark=0):
        m = ok.copy() if want is None or box is not None else (tid[..., 0] == own)
        if box: b = np.zeros_like(m); b[max(0, int(box[2])):int(box[3]), max(0, int(box[0])):int(box[1])] = 1; m &= b
        if want is None: want = np.median(lab[m], 0)
        sc = np.linalg.norm(lab - np.array(want), axis=-1) + flat * 1.2 + np.where(m, 0, 1e6); y, x = np.unravel_index(sc.argmin(), sc.shape); t = T[tid[y, x, 1]]; s3 = S[t][:, :2]; M = np.linalg.inv(np.vstack([s3.T, np.ones(3)])); uv = (M @ [x + .5, y + .5, 1]) @ U[t]; return uv, tuple(int(v) for v in col[y, x])
    cheek = lambda e: (e[0], e[1], e[3] + .05 * u, e[3] + .2 * u); sk = {0: None, 1: None}; note = {}
    skin, note['skin'] = spot(None, (mx - .35 * u, mx + .35 * u, ey + .12 * u, ey + .3 * u)); dark, note['dark'] = spot((14, 10, 12)); dred, note['inside'] = spot((22, 12, 34)); white, note['teeth'] = spot((226, 232, 236)); lip, note['tongue'] = spot((70, 62, 150), (mx - hw, mx + hw, my - .02 * u, my + .16 * u))
    if c.get('swatch'):   # head pictures with the dark of the mouth and lashes painted in an empty corner (akira_head.py)
        def even(want): D = np.abs(cv2.blur(tex, (17, 17)).astype(int) - np.array(want)).max(-1) + cv2.dilate(np.abs(tex.astype(int) - np.array(want)).max(-1).astype(np.uint8), np.ones((17, 17), np.uint8)); y, x = np.unravel_index(D.argmin(), D.shape); return np.array([(x + .5) / tw, (y + .5) / th]), tuple(int(v) for v in tex[y, x])
        dark, note['dark'] = even((14, 11, 14)); dred, note['inside'] = even((22, 12, 34))
    # ---- folded pieces
    from scipy.spatial import cKDTree
    tree = cKDTree(X[:, :2]); vis = np.abs(X[:, 2] - zs(X[:, 0], X[:, 1])) < .05 * u; tv = cKDTree(X[vis][:, :2]); iv = np.nonzero(vis)[0]; add = {n: [] for n in A}; af = []; ak = {q: [] for q in KEY}; base = len(X)
    ZG = np.gradient(cv2.GaussianBlur(ZS, (0, 0), .05 * u)); hb = next(i for i, n in enumerate(g.jn) if __import__('re').search(r'(^|[^a-z])(mixamorig:?)?head$', n, 2))
    def piece(rows, uvs, lid=False):   # rows: list of (rest Nx2, {key: Nx2}); neighbouring rows with the same colour are joined
        nonlocal base
        ids = []
        for (r, ks), uv in zip(rows, uvs):
            z = zs(r[:, 0], r[:, 1]); R3 = np.stack([r[:, 0], r[:, 1], z], 1); near = iv[tv.query(r)[1]]; n = len(r)
            for a in A:
                if a == 'POSITION': add[a].append(back(R3))
                elif a == 'TEXCOORD_0': add[a].append(uv if lid else np.tile(uv, (n, 1)) + np.stack([np.linspace(-.6, .6, n) / tw, np.zeros(n)], 1))
                elif a == 'NORMAL':   # lit by the face's own curve where the piece ends up, not by whatever hair or brow point is nearest
                    e_ = ks.get('eyeBlink', r) if lid else r; X_, Y_ = np.clip(np.round(e_).astype(int), 0, ZG[0].shape[0] - 1).T; nn = g.fwd - ZG[1][Y_, X_][:, None] * g.rt + ZG[0][Y_, X_][:, None] * g.up; add[a].append(nn / np.linalg.norm(nn, axis=1, keepdims=True))
                elif a.startswith('JOINTS'): v = np.zeros((n, 4), A[a].dtype); v[:, 0] = hb if a == 'JOINTS_0' else 0; add[a].append(v)
                elif a.startswith('WEIGHTS'): v = np.zeros((n, 4), float); v[:, 0] = A['WEIGHTS_0'].sum(1).max() if a == 'WEIGHTS_0' else 0; add[a].append(v)
                elif a == 'TANGENT': add[a].append(np.tile([*g.rt, 1.], (n, 1)))
                else: add[a].append(A[a][near])
            for q in KEY:
                e = ks.get(q); 
                if e is None: ak[q].append(np.zeros((n, 3))); continue
                sdx, sdy = move(q, e[:, 0], e[:, 1] - 0, zs(e[:, 0], e[:, 1])); z2 = np.maximum.reduce([zs(e[:, 0] + ox, e[:, 1] + oy) for ox in (-7, 0, 7) for oy in ((-9, 0, 9) if q in ('eyeBlink', 'smile', 'angry') else (-.215 * u, -.1 * u, 0, 9))]) + .012 * u; ak[q].append(np.stack([e[:, 0] - r[:, 0], e[:, 1] - r[:, 1], z2 - z], 1))
            ids.append(np.arange(base, base + n)); base += n
        for a, b in zip(ids[::2], ids[1::2]):
            for i in range(len(a) - 1): (lf if lid else af).extend([(a[i], b[i], b[i + 1]), (a[i], b[i + 1], a[i + 1])])
    lids = []; lf = []; NS = len(eyes) + 1   # one picture per lid and a swatch of tooth
    for e in eyes:   # shaped to the eye: pointed corners, tilted like the eye is (t = how much higher the outer corner sits), skin from right around it
        sd = np.sign((e[0] + e[1]) / 2 - mx); t_ = c.get('t', 10); x = np.linspace(e[0] - .02 * u, e[1] + .02 * u, 17); s = np.linspace(-1, 1, 17); mid = (e[2] + e[3]) / 2; h = (e[3] - e[2]) / 2; cl = mid + h * c.get('drop', .1) - s * sd * t_ / 2; full = np.clip(1 - s * s, 0, 1)
        top = cl - (mid + h * c.get('drop', .1) - e[2] + .012 * u) * full ** .75; bot = cl + (e[3] - mid - h * c.get('drop', .1) + .016 * u) * full ** .75; rest = np.stack([x, top], 1)
        # the lid's picture: the face right here with the eye painted out from the skin beside and below it, and the closed lashes drawn on
        Q = 256; bx = np.array([e[0] - .1 * u, mid - (e[1] - e[0]) / 2 - .1 * u]); sc = Q / (e[1] - e[0] + .2 * u); px = lambda X_, Y_: np.stack([(X_ - bx[0]) * sc, (Y_ - bx[1]) * sc], 1)
        M_ = np.float32([[sc, 0, -bx[0] * sc], [0, sc, -bx[1] * sc]]); im = cv2.warpAffine(col, M_, (Q, Q), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); fm = cv2.warpAffine((face & (tid[..., 0] == own)).astype(np.uint8), M_, (Q, Q), flags=cv2.INTER_NEAREST)
        under = np.zeros((Q, Q), np.uint8); cv2.fillPoly(under, [np.int32(np.concatenate([px(x, bot + .03 * u), px(x, bot + .11 * u)[::-1]]))], 1); under &= fm; ref = np.median(im[under > 0], 0) if under.any() else np.array(note['skin'], float)
        hole = np.zeros((Q, Q), np.uint8); cv2.fillPoly(hole, [np.int32(np.concatenate([px(x, top), px(x, bot)[::-1]]))], 1); hole = cv2.dilate(hole, np.ones((int(.03 * u * sc) * 2 + 1,) * 2, np.uint8)); off = np.abs(im.astype(float) - ref).max(-1) > 42; bad = cv2.dilate(((hole > 0) | off | (fm == 0)).astype(np.uint8), np.ones((5, 5), np.uint8))
        g_ = (1 - bad).astype(np.float32); acc_ = np.zeros((Q, Q, 3), np.float32); wt = np.zeros((Q, Q), np.float32)
        for sg, wg in ((10, 1), (26, .05), (70, .002)): acc_ += wg * cv2.GaussianBlur(im.astype(np.float32) * g_[..., None], (0, 0), sg); wt += wg * cv2.GaussianBlur(g_, (0, 0), sg)
        skin_ = (acc_ + 1e-5 * ref) / (wt + 1e-5)[..., None]; yy_ = (np.arange(Q)[:, None] / Q - .5); skin_ *= (1 - .16 * np.clip(-yy_ * 2, 0, 1))[..., None]   # a lid sits a little in the brow's shade
        pic = np.where(bad[..., None] > 0, skin_, im).astype(np.uint8); pic = cv2.addWeighted(pic, 1, pic, 0, 0); pic[hole > 0] = skin_[hole > 0].astype(np.uint8)
        al = np.zeros((Q, Q), np.uint8); cv2.fillPoly(al, [np.int32(np.concatenate([px(x, top - .004 * u), px(x, bot + .012 * u)[::-1]]))], 255); al = cv2.GaussianBlur(al, (0, 0), 2.2)
        ln_ = np.zeros((Q * 4, Q * 4), np.uint8); L_ = px(x, cl + (bot - cl) * .5); w_ = .03 * u * sc * (full ** .5 * .9 + .1); fine = np.linspace(0, 1, 200); LX, LY, LW = [np.interp(fine, np.linspace(0, 1, 17), q) for q in (L_[:, 0], L_[:, 1], w_)]
        for a_, b_, c_ in zip(LX, LY, LW): cv2.circle(ln_, (int(a_ * 4), int(b_ * 4)), max(1, int(c_ * 2)), 255, -1)
        ln_ = cv2.resize(ln_, (Q, Q), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; pic = (pic * (1 - ln_) + np.array(note['dark']) * ln_).astype(np.uint8); al = np.maximum(al, (ln_[..., 0] * 255).astype(np.uint8)); lids.append(np.dstack([pic, al])); slot = len(lids) - 1
        ext = .03 * u
        def row(f):
            y = top - ext * .4 + (bot + ext - top + ext * .4) * f; y2 = top - ext * .4 + (bot + ext - top + ext * .4) * f * .94 - .02 * u * f * full; q = px(x, y) / Q; return (rest, {'eyeBlink': np.stack([x, y], 1), 'pain': np.stack([x, y2 + .012 * u * f], 1)}), np.stack([(q[:, 0] + slot) / NS, q[:, 1]], 1)
        N = 6; R = []; C_ = []
        for i in range(N):
            for f in (i / N, (i + 1) / N): a_, b_ = row(f); R.append(a_); C_.append(b_)
        piece(R, C_, lid=True)
    xm = np.linspace(-1, 1, 17)
    def mrow(f0):
        ks = {}
        for q in OPEN: x = mx + xm * hw * WIDE[q]; up = line(x) - .05 * OPEN[q] + (arch(x) if q == 'pain' else 0); ks[q] = np.stack([x, up + (gap(q, x) + .05 * OPEN[q]) * f0(q)], 1)
        x = mx + xm * hw * .86; return (np.stack([x, line(x)], 1), ks)
    ln = lambda q: .012 * u / OPEN[q]
    tb = {'jawOpen': .27, 'pain': .9, 'surprised': .2}; tg = {'jawOpen': .74, 'pain': .9, 'surprised': .8}
    piece([mrow(lambda q: -ln(q)), mrow(lambda q: .04), mrow(lambda q: tb[q]), mrow(lambda q: tg[q]), mrow(lambda q: tg[q]), mrow(lambda q: .97), mrow(lambda q: .97), mrow(lambda q: 1 + ln(q))], [dark, dark, dred, dred, lip, lip, dark, dark])
    sw = np.tile([(NS - .5) / NS, .5], (17, 1)); piece([mrow(lambda q: .04), mrow(lambda q: tb[q])], [sw, sw + [0, .05]], lid=True)
    nf = np.cross(V(back(np.array([[0, 0, 0], [0, 9, 0], [9, 9, 0.]])))[1] - 0, 0) if 0 else None
    a_, b_, c_ = back(np.array([[0, 0, 0], [0, 9, 0], [9, 9, 0.]])); af = np.array(af); good = np.dot(np.cross(b_ - a_, c_ - a_), g.fwd) > 0; af = af if good else af[:, ::-1]; lf = np.array(lf).reshape(-1, 3); lf = lf if good else lf[:, ::-1]
    for n in A: A[n] = np.concatenate([A[n], np.concatenate(add[n]).astype(A[n].dtype)])
    F = np.concatenate([F, af]); D3 = {q: np.concatenate([DK[q], np.concatenate(ak[q])]) for q in KEY}; D3 = {q: (d[:, :1] * g.rt - d[:, 1:2] * g.up + d[:, 2:3] * g.fwd) / k for q, d in D3.items()}
    # ---- write it
    B = g.B
    def put(arr, target=None):
        while len(B) % 4: B.append(0)
        o = len(B); B.extend(arr.tobytes()); v = dict(buffer=0, byteOffset=o, byteLength=arr.nbytes)
        if target: v['target'] = target
        j['bufferViews'].append(v); return len(j['bufferViews']) - 1
    def acc(arr, kind, norm=None, mm=False, target=34962):
        a = dict(bufferView=put(arr, target), componentType={np.dtype('f4'): 5126, np.dtype('u2'): 5123, np.dtype('u1'): 5121, np.dtype('u4'): 5125}[arr.dtype], count=len(arr), type=kind)
        if norm: a['normalized'] = True
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        j['accessors'].append(a); return len(j['accessors']) - 1
    ty = {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}; na = {}
    for n, i in pr['attributes'].items(): o = j['accessors'][i]; v = A[n]; v = v if v.dtype.kind == 'u' else (np.round(v) if at[n].dtype.kind == 'u' else v); na[n] = acc(v.astype(at[n].dtype), ty[v.shape[1]], o.get('normalized'), n == 'POSITION')
    tg_ = [dict(POSITION=acc(D3[q].astype(np.float32), 'VEC3', mm=True)) for q in KEY]; ix = acc(F.astype(np.uint16 if len(A['POSITION']) < 65536 else np.uint32).ravel(), 'SCALAR', target=34963)
    P_ = [dict(attributes=na, indices=ix, material=pr['material'], targets=tg_)]
    if 1:
        at_ = np.concatenate(lids + [np.full((256, 256, 4), (226, 234, 238, 255), np.uint8)], 1); ok_, png = cv2.imencode('.png', at_); j['images'].append(dict(bufferView=put(np.frombuffer(png.tobytes(), np.uint8)), mimeType='image/png', name='CW_Lids')); j.setdefault('samplers', []).append(dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)); j['textures'].append(dict(source=len(j['images']) - 1, sampler=len(j['samplers']) - 1)); ti = len(j['textures']) - 1
        lm = dict(name='CW_Face', doubleSided=False, alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorTexture=dict(index=ti), metallicFactor=0, roughnessFactor=.8))
        if 'emissiveTexture' in mat: lm.update(emissiveTexture=dict(index=ti), emissiveFactor=mat.get('emissiveFactor', [0, 0, 0]))
        j['materials'].append(lm); P_.append(dict(attributes=na, indices=acc(lf.astype(np.uint16 if len(A['POSITION']) < 65536 else np.uint32).ravel(), 'SCALAR', target=34963), material=len(j['materials']) - 1, targets=tg_))
    keepT = T[~sel]; pr['indices'] = acc(keepT.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel(), 'SCALAR', target=34963)
    j['meshes'].append(dict(name='CW_Keys', primitives=P_, weights=[0] * len(KEY), extras=dict(targetNames=list(KEY)))); si = next(i for i, n in enumerate(j['nodes']) if n.get('mesh') == mi); node = {q: v for q, v in j['nodes'][si].items() if q in ('matrix', 'translation', 'rotation', 'scale', 'skin')}; j['nodes'].append(dict(node, name='CW_Keys', mesh=len(j['meshes']) - 1)); nn_ = len(j['nodes']) - 1; par = next((n for n in j['nodes'] if si in n.get('children', [])), None); (par['children'] if par else j['scenes'][j.get('scene', 0)]['nodes']).append(nn_)
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(job, 'face triangles', n0, '->', len(F), 'points', len(A['POSITION']), note, flush=True)
if __name__ == '__main__': main(*sys.argv[1:4])
