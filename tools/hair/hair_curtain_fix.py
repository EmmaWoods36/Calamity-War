"""Hair weight repair for a fused single-mesh character whose long hair hangs from chains of joints (pilot: Mahje).

The hair surface near the chains (the braids AND the surface between them) is handed to the chains completely; today only the
braid cores follow them and the surface between follows the neck and spine, which is what rips. Face, body and clothes keep
their weights. Only JOINTS_0 / WEIGHTS_0 change, written in place: no point moves, nothing is added or removed.

usage: python3 hair_curtain_fix.py <in.glb> <out.glb> <debug_prefix> [R=0.030] [skip=Fringe]"""
import sys, re, struct, json, collections
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, cv2
from hairfix_lib import Model, acc
src, dst, dbg = sys.argv[1:4]
opt = dict(a.split('=') for a in sys.argv[4:]); R = float(opt.get('R', .030)); SKIP = opt.get('skip', 'Fringe'); SIG = float(opt.get('sigma', .006)); BAND = float(opt.get('band', .016))
WIDE = float(opt.get('wide', .10)); DO_CUT = opt.get('cut', '0') != '0'; CUT = opt.get('cutjoints', r'^(Spine|Spine1|Spine2|Hips|.*UpLeg|.*Shoulder|.*Arm|.*ForeArm)$')
m = Model(src); g = m.g; P = m.P; H = P[:, 2].max(); jn = m.jn; nJ = len(jn)
ibm = acc(g, m.blob, g['skins'][m.mesh_node['skin']]['inverseBindMatrices']).reshape(-1, 4, 4).astype(np.float64); bind = np.array([np.linalg.inv(M.T)[:3, 3] for M in ibm])
nodes = g['nodes']; par = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}; node2j = {n: i for i, n in enumerate(m.skin)}
hair_nodes = [n for n in m.skin if m.names[n].startswith('SM_Hair')]; hs = set(hair_nodes)
chains = []
for r in sorted([n for n in hair_nodes if par.get(n) not in hs], key=lambda n: m.names[n]):
    c = [r]
    while True:
        k = [x for x in nodes[c[-1]].get('children', []) if x in hs]
        if len(k) != 1: break
        c.append(k[0])
    if SKIP and re.search(SKIP, m.names[r]): continue
    chains.append([node2j[n] for n in c])
head = jn.index('Head'); print(f'{len(chains)} chains used (skipping /{SKIP}/), radius {R}, height {H:.3f}')

# ---- every point against every chain: distance to the chain line, and the joint weights the chain would give it
nP = len(P); D = np.full((nP, len(chains)), 9.0); JW = []      # JW[c] = (joint ids (k,), weights (nP,k))
for ci, c in enumerate(chains):
    pts = bind[c]; tail = pts[-1] + (pts[-1] - pts[-2]) * .8; pl = np.vstack([pts, tail]); nseg = len(pl) - 1
    best = np.full(nP, 9.0); bseg = np.zeros(nP, int); bs = np.zeros(nP)
    for k in range(nseg):
        ab = pl[k + 1] - pl[k]; t = np.clip(((P - pl[k]) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(P - (pl[k] + t[:, None] * ab), axis=1)
        upd = d < best; best[upd] = d[upd]; bseg[upd] = k; bs[upd] = t[upd]
    D[:, ci] = best
    w = np.zeros((nP, len(c)))
    # link k is moved by joint k; near its far end it starts to follow joint k+1 (half and half at the joint), so bends are smooth
    sm = lambda x: x * x * (3 - 2 * x)
    for k in range(nseg):
        on = bseg == k; s = bs[on]; idx = np.where(on)[0]
        nxt = .5 * sm(np.clip((s - .5) / .5, 0, 1)) if k + 1 < len(c) else np.zeros(len(s))
        prv = .5 * (1 - sm(np.clip(s / .5, 0, 1))) if k > 0 else np.zeros(len(s))
        w[idx, k] += 1 - nxt - prv
        if k + 1 < len(c): w[idx, k + 1] += nxt
        if k > 0: w[idx, k - 1] += prv
    JW.append((np.array(c), w))
dmin = D.min(1); near = D.argmin(1)

# ---- which points are hair curtain: close to a chain line, and hair-coloured unless they already follow a hair chain
col, img = m.base_colour(); mx = col.max(1); hair_col = (mx < 100) & (col[:, 0] >= col[:, 2] - 8)
skipj = np.array([bool(SKIP) and bool(re.search(SKIP, x)) for x in jn]); skip_w = (m.W * skipj[m.J]).sum(1)
used_hairJ = np.zeros(nJ, bool)
for c in chains: used_hairJ[c] = True
hw_used = (m.W * used_hairJ[m.J]).sum(1)
bead = (col[:, 0] > 135) & (col[:, 1] > 95) & (col[:, 2] < 125) & (col[:, 0] > col[:, 2] + 35)      # the gold cuffs and tips on the braids
ribbon = (col[:, 2] > col[:, 0]) & (dmin < .020)                                                       # purple ribbon wound round a braid (the dress is far from the chain lines)
curtain = (dmin < R) & ((hw_used > .05) | hair_col | bead | ribbon | (dmin < .012)) & (skip_w < .05)
# per welded position (all copies of a position must agree, or the surface would crack)
wid = m.wid; nw = m.nw; cur_w = np.zeros(nw, bool); np.logical_or.at(cur_w, wid, curtain)
vote = np.zeros(nw); np.add.at(vote, wid, curtain.astype(float)); cnt = np.bincount(wid, minlength=nw); cur_w = vote / cnt >= .5
# keep only what is connected (through the mesh) to points that already follow a chain strongly: no stray dark specks elsewhere
WT = wid[m.T]; nbr = [set() for _ in range(nw)]
for a, b, c_ in WT: nbr[a].update((b, c_)); nbr[b].update((a, c_)); nbr[c_].update((a, b))
seed = np.zeros(nw, bool); np.logical_or.at(seed, wid, hw_used > .5); seed &= cur_w
keep = seed.copy(); stack = list(np.where(seed)[0])
while stack:
    a = stack.pop()
    for b in nbr[a]:
        if cur_w[b] and not keep[b]: keep[b] = True; stack.append(b)
print(f'curtain: {int(curtain.sum()):,} points flagged; welded positions {int(cur_w.sum()):,} -> connected to strong hair {int(keep.sum()):,}'); cur_w = keep
# fill pinholes: a position whose neighbours are almost all curtain joins it (twice)
for _ in range(2):
    add = [a for a in range(nw) if not cur_w[a] and len(nbr[a]) >= 3 and sum(cur_w[b] for b in nbr[a]) >= .75 * len(nbr[a]) and dmin[np.where(wid == a)[0][0]] < R * 1.4]
    cur_w[add] = True
print(f'after filling pinholes: {int(cur_w.sum()):,} positions')
# islands: small patches of non-curtain surface completely surrounded by curtain (the gold cuffs, braid tips) belong to the hair
lab = np.full(nw, -1); nlab = 0; absorbed = 0
for a0 in range(nw):
    if cur_w[a0] or lab[a0] >= 0: continue
    comp = [a0]; lab[a0] = nlab; st = [a0]
    while st and len(comp) <= 400:
        a = st.pop()
        for b in nbr[a]:
            if not cur_w[b] and lab[b] < 0: lab[b] = nlab; comp.append(b); st.append(b)
    if not st and len(comp) <= 120:
        far = max(dmin[np.where(wid == a)[0][0]] for a in comp)
        if far < R * 2.2: cur_w[comp] = True; absorbed += len(comp)
    else:
        while st:      # finish labelling the big component without keeping the list
            a = st.pop()
            for b in nbr[a]:
                if not cur_w[b] and lab[b] < 0: lab[b] = nlab; st.append(b)
    nlab += 1
print(f'islands absorbed (cuffs, tips): {absorbed} positions -> curtain {int(cur_w.sum()):,}')

# ---- CUT: where the curtain is welded onto the torso (braid tips fused to the back of the dress), it is cut free.
# The triangles that bridge hair and torso are folded flat onto the torso as a small cap over the hole (no points added or removed).
wpos = np.zeros((nw, 3)); wpos[wid] = P
dense0 = np.zeros((nP, nJ)); np.add.at(dense0, (np.repeat(np.arange(nP), 4), m.J.ravel()), m.W.ravel())
allhair0 = np.array([x.startswith('SM_Hair') for x in jn]); bd0 = dense0.copy(); bd0[:, allhair0] = 0
body_w0 = np.zeros((nw, nJ)); np.add.at(body_w0, wid, bd0); domj = body_w0.argmax(1)
torso_j = np.array([bool(re.search(CUT, x)) for x in jn]); is_torso = torso_j[domj] & ~cur_w
tri_c = cur_w[WT]; tri_mixed = tri_c.any(1) & ~tri_c.all(1)
cut_tri = tri_mixed & np.array([all(is_torso[x] for x, c_ in zip(w3, c3) if not c_) for w3, c3 in zip(WT, tri_c)]) if DO_CUT else np.zeros(len(WT), bool)
cut_seam = np.zeros(nw, bool); cut_seam[np.unique(WT[cut_tri][~tri_c[cut_tri]])] = True if cut_tri.any() else False
# clusters of cut triangles (one per welded braid tip): triangles sharing a position belong together
cl = {}; 
def _find(a):
    while cl.setdefault(a, a) != a: cl[a] = cl[cl[a]]; a = cl[a]
    return a
for t in np.where(cut_tri)[0]:
    r = [_find(int(x)) for x in WT[t]]; mroot = min(r)
    for x in r: cl[x] = mroot
caps = {}
for t in np.where(cut_tri)[0]:
    root = _find(int(WT[t][0])); caps.setdefault(root, []).append(t)
print(f'cut: {int(cut_tri.sum())} bridging triangles in {len(caps)} places, {int(cut_seam.sum())} torso positions on the seam')
import heapq
def spread(seed_ok, reach):
    """distance through the curtain from the nearest body position that passes seed_ok, and which body position that is"""
    dist = np.full(nw, 9.0); src_of = np.full(nw, -1); pq = []
    for a in np.where(cur_w)[0]:
        out = [b for b in nbr[a] if not cur_w[b] and not cut_seam[b] and seed_ok[b]]
        if out:
            b = min(out, key=lambda b: np.linalg.norm(wpos[a] - wpos[b])); d0 = np.linalg.norm(wpos[a] - wpos[b]); dist[a] = d0; src_of[a] = b; heapq.heappush(pq, (d0, a))
    while pq:
        d0, a = heapq.heappop(pq)
        if d0 > dist[a] or d0 > reach: continue
        for b in nbr[a]:
            if not cur_w[b]: continue
            nd = d0 + np.linalg.norm(wpos[a] - wpos[b])
            if nd < dist[b]: dist[b] = nd; src_of[b] = src_of[a]; heapq.heappush(pq, (nd, b))
    return dist, src_of
sm3 = lambda x: x * x * (3 - 2 * x)
torso_seed = torso_j[domj]                       # body positions that follow the torso (where braid ends are welded to the back)
dist_h, src_h = spread(~torso_seed, BAND * 1.5)  # scalp / nape: a short easing band
dist_t, src_t = spread(torso_seed, WIDE * 1.2)   # welds onto the back: a long, gentle one, so the pull spreads along the braid instead of ripping at the weld
fh = sm3(np.clip(dist_h / BAND, 0, 1)); ft = sm3(np.clip(dist_t / WIDE, 0, 1)) if WIDE > 0 else np.ones(nw)
f_w = fh * ft; f_w[~cur_w] = 0      # share that follows the hair chains
src_of = np.where((1 - ft) > (1 - fh), src_t, src_h); mix_t = np.where((1 - fh) + (1 - ft) > 1e-9, (1 - ft) / np.maximum((1 - fh) + (1 - ft), 1e-9), 0.0)
print(f'welded to the torso: {int(((dist_t < 1) & cur_w).sum())} curtain positions within reach; eased (share under 0.95): {int(((f_w < .95) & cur_w).sum())} of {int(cur_w.sum())}')
# the body weights a band position eases into: those of the body position it is nearest to (non-hair joints only)
dense = np.zeros((nP, nJ)); np.add.at(dense, (np.repeat(np.arange(nP), 4), m.J.ravel()), m.W.ravel())
allhair = np.array([x.startswith('SM_Hair') for x in jn]); body_d = dense.copy(); body_d[:, allhair] = 0
body_w = np.zeros((nw, nJ)); np.add.at(body_w, wid, body_d); s = body_w.sum(1, keepdims=True); body_w = np.where(s > 1e-6, body_w / np.maximum(s, 1e-9), 0); body_w[body_w.sum(1) < .5, head] = 1.0

# ---- new weights
new = dense.copy(); isC = cur_w[wid]; idx = np.where(isC)[0]
chain_part = np.zeros((len(idx), nJ)); d = D[idx]; wc = np.exp(-(d - d.min(1, keepdims=True)) / SIG); wc[d > R * 1.6] = 0
order = np.argsort(-wc, axis=1); top = np.zeros_like(wc); rows = np.arange(len(idx)); top[rows, order[:, 0]] = wc[rows, order[:, 0]]; top[rows, order[:, 1]] = wc[rows, order[:, 1]]; top /= top.sum(1, keepdims=True)
for ci, (cj, w) in enumerate(JW): chain_part[:, cj] += top[:, [ci]] * w[idx]
f = f_w[wid[idx]][:, None]; wi = wid[idx]
sh = np.where(src_h[wi] >= 0, src_h[wi], wi); st_ = np.where(src_t[wi] >= 0, src_t[wi], sh); mt = mix_t[wi][:, None]
bw = (1 - mt) * body_w[sh] + mt * body_w[st_]; bw /= np.maximum(bw.sum(1, keepdims=True), 1e-9)
new[idx] = f * chain_part + (1 - f) * bw
# points that are NOT curtain but carried a little of these chains: give that share back to their body weights (no half-following specks)
stray = np.where(~isC & (hw_used > 0))[0]; new[stray][:, used_hairJ] = 0
ns = dense[stray].copy(); ns[:, used_hairJ] = 0; s = ns.sum(1, keepdims=True); ok = s[:, 0] > 1e-6; ns[ok] /= s[ok]; ns[~ok] = 0; ns[~ok, head] = 1; new[stray] = ns
# all copies of one position get the same weights; then keep the four largest
avg = np.zeros((nw, nJ)); np.add.at(avg, wid, new); avg /= cnt[:, None]; changed = np.zeros(nw, bool); np.logical_or.at(changed, wid, isC | np.isin(np.arange(nP), stray)); new[changed[wid]] = avg[wid[changed[wid]]]
o4 = np.argsort(-new, axis=1)[:, :4]; w4 = np.take_along_axis(new, o4, axis=1); w4 /= w4.sum(1, keepdims=True); w4[w4 < 1e-5] = 0; w4 /= w4.sum(1, keepdims=True); o4[w4 == 0] = 0
touched = changed[wid]; J_out = m.J.copy(); W_out = m.W.copy(); J_out[touched] = o4[touched]; W_out[touched] = w4[touched]
P_out = P.copy(); UV_out = m.UV.copy(); moved = 0
for root, tris in caps.items():
    seam_pos = np.unique([x for t in tris for x, c_ in zip(WT[t], tri_c[t]) if not c_]); centre = wpos[seam_pos].mean(0)
    bwm = body_w0[seam_pos].sum(0); bwm[allhair0] = 0; o = np.argsort(-bwm)[:4]; ww = bwm[o] / bwm[o].sum()
    ext = wpos[seam_pos].max(0) - wpos[seam_pos].min(0)
    print(f'   cap: {len(tris)} triangles, {len(seam_pos)} seam positions, spans x {ext[0]:.3f} y {ext[1]:.3f} z {ext[2]:.3f}, centre height {centre[2]/H:.2f}, follows {[jn[k] for k in o[:2]]}')
    for t in tris:
        bcorner = [c for c in range(3) if not tri_c[t][c]][0]
        for corner in range(3):
            if tri_c[t][corner]:
                pi = m.T[t][corner]; P_out[pi] = centre; J_out[pi] = o; W_out[pi] = ww; UV_out[pi] = m.UV[m.T[t][bcorner]]; moved += 1      # the cap takes the colour of the torso edge it sits on
print(f'cut applied: {moved} hair corners folded onto the torso as caps')
print(f'points rewritten: {int(touched.sum()):,} of {nP:,}  (curtain {int(isC.sum()):,}, strays returned to the body {len(stray):,})')
newhw = (W_out * used_hairJ[J_out]).sum(1); T = m.T; h3 = newhw[T]; anyh = (h3 > .05).any(1); rng = h3.max(1) - h3.min(1)
dom = np.where(newhw > .05, 1, 0)[T]; print(f'hair triangles now {int(anyh.sum()):,}; joined to non-hair corners {int((anyh & ~(dom.all(1))).sum()):,}; uneven inside one triangle (>0.4): {int((rng[anyh] > .4).sum())}')

# ---- write: same file, two blocks of numbers replaced
with open(src, 'rb') as fh: raw = bytearray(fh.read())
jl = struct.unpack('<I', raw[12:16])[0]; bin0 = 20 + jl + 8
for name, arr, dt in (('JOINTS_0', J_out, '<u2'), ('WEIGHTS_0', W_out, '<f4'), ('POSITION', P_out, '<f4'), ('TEXCOORD_0', UV_out, '<f4')):
    a = g['accessors'][m.prim['attributes'][name]]; bv = g['bufferViews'][a['bufferView']]; off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0); b = np.ascontiguousarray(arr.astype(dt)).tobytes(); raw[off:off + len(b)] = b
open(dst, 'wb').write(raw); print('wrote', dst, len(raw), 'bytes')

# ---- picture: hair share before and after, from behind
def view(values, title):
    S = 900; im = np.full((S, S, 3), 40, np.uint8); sc = S * .92 / H; order = np.argsort(P[T].mean(1)[:, 1])
    for t in order:
        if P[T[t], 2].min() < H * .45: continue
        pts = np.stack([S / 2 + P[T[t], 0] * sc * 1.9, S * .98 - (P[T[t], 2] - H * .45) * sc * 1.9], 1).astype(np.int32); v = float(values[T[t]].mean())
        cv2.fillConvexPoly(im, pts, tuple(int(k) for k in cv2.applyColorMap(np.uint8([[min(255, max(0, v * 255))]]), cv2.COLORMAP_TURBO)[0, 0]), cv2.LINE_AA)
    cv2.putText(im, title, (10, 26), cv2.FONT_HERSHEY_SIMPLEX, .6, (255, 255, 255), 1, cv2.LINE_AA); return im
cv2.imwrite(dbg + '_hair_share_before_after.jpg', np.hstack([view(m.hw, 'before: share of each point that follows hair chains'), view((W_out * allhair[J_out]).sum(1), 'after')]), [cv2.IMWRITE_JPEG_QUALITY, 88])
