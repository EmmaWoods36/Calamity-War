#!/usr/bin/env python3
"""The very same head on the Sports body (Amber, Dec 24 2026: "segment the heads to make sure that they actually have the same heads"): skull, face, ears, hair and hair joints are cut from the
finished fighter model, the old Sports head and hair come off, and the cut head is set on the Sports neck by eyes, chin and face depth.   same_head.py <name>|all"""
import sys, os, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *; from make_face import JOBS
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models3d/'); BK = '/home/claude/bk/faces/'; f32 = np.float32
# fighter job, Sports job, how the old Sports hair below the chin is told from the kit: 'w' it hangs on the head's joints, or its hue as (r/g min, b/g min, b/g max, brightest)
J = {'rai': ('rai_locs', 'rai_sports', 'w'), 'daisuke': ('daisuke', 'daisuke_sports', 'w'), 'roger': ('roger', 'roger_sports', 'w'), 'akila': ('akila', 'akila_sports', 'w'), 'yuta': ('yuta', 'yuta_sports', 'w'), 'adrian': ('adrian_locs', 'adrian_sports', 'w'), 'diego': ('diego', 'diego_sports', 'w'),
     'mahje': ('mahje_locs', 'mahje_sports', 'w'), 'rikku': ('rikku_locs', 'rikku_sports', (1.12, .55, .9, 120)), 'shanti': ('shanti_locs', 'shanti_sports', (1.6, 1.05, 9, 255)), 'nikki': ('nikki', 'nikki_sports', (1.22, .9, 2, 175)), 'esther': ('esther', 'esther_sports', (1.7, .72, 1.4, 215)),
     'baburu': ('baburu', 'baburu_sports', 'green'), 'pierre': ('pierre', 'pierre_sports', 'dark'), 'shinichi': ('shinichi', 'shinichi_sports', 'dark'), 'machai': ('machai_locs', 'machai_sports', 'w'), 'michelle': ('michelle_locs', 'shanti_sports', (1.6, 1.05, 9, 255), 'michelle/michelle_sports'), 'semuda': ('semuda', 'semuda_sports', (1.5, 1.0, 9, 255))}
def eul(W): return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def head_joints(g):
    par = {c: i for i, n in enumerate(g.j['nodes']) for c in n.get('children', [])}; hd = next(k for k, x in enumerate(g.jn) if re.search(r'(^|[^a-z])(mixamorig:?)?head$', x, 2)); out = []
    for k, x in enumerate(g.joints):
        y = x
        while y is not None and y != g.joints[hd]: y = par.get(y)
        if y == g.joints[hd]: out.append(k)
    return hd, out, par
def load(job, base):
    ch, path, cx, ey, E, chin, o = JOBS[job]; g = Glb(base(path)); g.head0 = g.head.copy(); g.head = g.head - g.up * g.H * o.get('dn', 0); return g, path, cx, ey, E, chin
def med_tex(g, mat, U, T):
    tx = g.img(g.j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); bc = np.random.default_rng(1).dirichlet((1, 1, 1), 9); q = np.einsum('kc,ncd->nkd', bc, U[T]) % 1; return np.median(tx[(q[..., 1] * tx.shape[0]).astype(int).clip(0, tx.shape[0] - 1), (q[..., 0] * tx.shape[1]).astype(int).clip(0, tx.shape[1] - 1)], 1).astype(float)
def idx0(g, par, h):   # the neck joint: first joint above the head
    y = par.get(g.joints[h])
    while y is not None and y not in list(g.joints): y = par.get(y)
    return list(g.joints).index(y)
def run(n):
    fj, sj, rule = J[n][:3]; f, fp, fx, fy, fE, fc = load(fj, lambda p: A + p + '.glb'); s, sp, sx, sy, sE, sc_ = load(sj, lambda p: BK + p.split('/')[1] + '.glb'); j = s.j; hF, hS = fc - fy, sc_ - sy; k = hS / hF; sp = J[n][3] if len(J[n]) > 3 else sp; print('==', n, 'size', round(k, 2))
    Cf, zf, _ = f.draw(900); Cs, zs, _ = s.draw(900); uf, us = f.H * .62 / 900, s.H * .62 / 900; K = k * us / uf
    dep = lambda z, x, y, h: np.median([z[int(y + h * .5), int(x + q * h)] for q in (-.24, -.2, .2, .24)]); df, ds = dep(zf, fx, fy, hF), dep(zs, sx, sy, hS)
    R = np.outer(s.rt, f.rt) + np.outer(s.up, f.up) + np.outer(s.fwd, f.fwd); at3 = lambda g, x, y, z, u: g.head + g.up * g.H * .16 + (x - 450) * u * g.rt + (450 - y) * u * g.up + z * u * g.fwd; pf, ps = at3(f, fx, fc, df, uf), at3(s, sx, sc_, ds, us); pos = lambda P: (P - pf) @ R.T * K + ps
    tn = lambda C, x, y, h: np.median(np.concatenate([C[int(y + h * .5):int(y + h * .62), int(x + q * h) - 7:int(x + q * h) + 7].reshape(-1, 3) for q in (-.22, .22)]), 0).astype(float); cf, cs = tn(Cf, fx, fy, hF), tn(Cs, sx, sy, hS); print('skin', cs[::-1], '->', cf[::-1])
    skinny = lambda c, ref: (lambda lr: (np.ptp(lr, axis=1) < .42) & (lr.mean(1) > -1.0) & (lr.mean(1) < .45))(np.log((c + 6) / (ref + 6)))
    # ---- Sports body: old head and hair off, kit and neck stay
    hd, hsS, parS = head_joints(s); vs = s.view(900); new = {}; img = {}
    for mi, pi, P, U, T, mat in list(s.prims()):
        p = j['meshes'][mi]['primitives'][pi]; at = p['attributes']; W = eul(s.acc(at['WEIGHTS_0']).astype(float)); hw = (W * np.isin(s.acc(at['JOINTS_0']), hsS)).sum(1); V = vs(P); m = V[T].mean(1); h = hw[T].mean(1) > .5; c = med_tex(s, mat, U, T); sk = skinny(c, cs); y = (m[:, 1] - sc_) / hS; x = (m[:, 0] - sx) / hS
        neck = sk & (y > .08) & (np.abs(x) < .42) & (m[:, 2] < ds - .12 * hS) & ~((y < .30) & (V[T][..., 2].max(1) > ds - .55 * hS)); off = h & ~neck | (y < -.10) & (np.abs(x) < 2.2) & (hw[T].max(1) > .05); off |= (y < .30) & (np.abs(x) < .6) & (V[T][..., 2].max(1) > ds - .55 * hS); below = ~h & (y > -.4)
        if isinstance(rule, tuple): r_ = rule; off |= below & (c[:, 2] > r_[0] * c[:, 1]) & (c[:, 0] > r_[1] * c[:, 1]) & (c[:, 0] < r_[2] * c[:, 1]) & (c[:, 2] < r_[3]) & ~sk & ((m[:, 2] < ds - .85 * hS) | (np.abs(x) > .98) & (y < 1.2) & (c[:, 2] > 2.3 * c[:, 1]))
        elif rule == 'green': off |= below & (c[:, 1] > 1.25 * c[:, 2]) & (c[:, 1] > 1.15 * c[:, 0])
        elif rule == 'dark':   # black hair, black kit: grow from the scalp over dark pieces, the trim round the kit's neck stops it
            w = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); dk = (c.max(1) < 74) & (np.ptp(c, axis=1) < 26); lit = np.zeros(w.max() + 1, bool); lit[w[T[off]].ravel()] = True; yy = m[:, 1]
            backz = np.percentile(m[~h & sk & (np.abs(x) < 1), 2], 20) if (~h & sk & (np.abs(x) < 1)).any() else -1e9; can = dk & ((m[:, 2] < ds - .9 * hS) | (np.abs(x) > .55)) & (y < 3.2)
            for _ in range(80):
                hit = can & lit[w[T]].any(1) & ~off
                if not hit.any(): break
                off |= hit; lit[w[T[hit]].ravel()] = True
        # crumbs the hair leaves behind
        w = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); KT = T[~off]; lb = np.arange(w.max() + 1)
        for _ in range(600):
            mn = lb[w[KT]].min(1); l2 = lb.copy(); [np.minimum.at(l2, w[KT[:, q]], mn) for q in range(3)]
            if (l2 == lb).all(): break
            lb = l2
        u_, inv, cnt = np.unique(lb[w[KT[:, 0]]], return_inverse=True, return_counts=True); small = cnt[inv] < 180; ix = np.nonzero(~off)[0][small]; nearh = (m[ix, 1] < sc_ + 3.5 * hS); off[ix[nearh]] = True; print('off', int(off.sum()), 'of', len(T), 'crumbs', int(nearh.sum())); new[p['indices']] = T[~off].reshape(-1, 1).astype(DT[j['accessors'][p['indices']]['componentType']])
    UB = list(bare(s))
    for bi in {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials']}: img[bi] = cv2.imencode('.jpg', tone(s.img(bi), UB, cs, cf), [1, 92])[1].tobytes() if np.abs(cf / cs - 1).max() > .03 else None
    img = {a: b for a, b in img.items() if b}
    # ---- the fighter's head with everything that grows from it
    hdf, hsF, parF = head_joints(f); vf = f.view(900); inH = set(hsF); used = set(); parts = {}
    for mi, pi, P, U, T, mat in list(f.prims()):
        p = f.j['meshes'][mi]['primitives'][pi]; at = p['attributes']; Jn = f.acc(at['JOINTS_0']).astype(int); W = eul(f.acc(at['WEIGHTS_0']).astype(float)); inh = np.isin(Jn, hsF); hw = (W * inh).sum(1); face = mat.get('name') == 'CW_Face'; sel = (hw[T] > .5).sum(1) >= 2
        if not face and U is not None and 'baseColorTexture' in mat.get('pbrMetallicRoughness', {}) and len(T) > 800:
            c = med_tex(f, mat, U, T); sk = skinny(c, cf); V = vf(P); m = V[T].mean(1); yb = (V[T][..., 1].max(1) - fc) / hF; x = np.abs(m[:, 0] - fx) / hF; z = (m[:, 2] - df) / hF
            thr = sk & ((m[:, 1] - fc) / hF > -.24) & (yb < .13) & (x < np.where(yb > -.03, .34, .54)) & (z < .15) & (z > -1.25); hanging = ~sk & (yb > .05) & (hw[T].min(1) < .98) & (n not in ('nikki', 'esther', 'baburu', 'pierre', 'shinichi')); kit = ~sk & (yb > -.02) & (x < .5) & (z > -1.3) & (n not in ('nikki', 'esther')); sel = sel & ~kit & ~hanging & ~(sk & ((m[:, 1] - fc) / hF > -.02) & (x < .8))
            if n in ('nikki', 'esther', 'baburu', 'pierre', 'shinichi'):   # long hair that was skinned to the back
                hj = inh.copy(); long_ = ~sk & (hw[T].mean(1) > .15); sel |= long_ & ~kit
            far = x > 1.0; lum = c.max(1); red_ = ((c[:, 2] > 1.45 * c[:, 1]) & (c[:, 2] > 40) | (n == 'pierre') & (c[:, 2] > 1.3 * c[:, 1] + 3)) & ~sk
            if n == 'daisuke': sel &= ~((lum > 62) & ~sk & (x > .85))
            if n == 'baburu': sel &= ~(far & ~((c[:, 1] > 1.12 * c[:, 2]) & (c[:, 1] > 1.1 * c[:, 0]))) & ~((yb > .02) & (x < 1.6) & ~sk & (c[:, 2] > c[:, 1]))
            if n == 'pierre': bad = np.zeros(len(P), bool); bad[T[red_ & (yb > -.4)].ravel()] = True; sel &= ~(red_ & (yb > -.4)) & ~(bad[T].any(1) & (yb > 0)) & ~((yb > .0) & (z > -.9) & (x < 1.0) & ~thr)
            if n == 'esther': sel &= ~((yb > .02) & ~((c[:, 2] > 1.7 * c[:, 1])) & ~thr & (x < 3))
            if n == 'esther': sel &= ~((yb > -.2) & (x < 1.3) & ~sk & (lum > 105) & (np.ptp(c, axis=1) < 95))
            sel &= ~((yb > -.12) & (x < .62) & (z > -.9) & (lum < .62 * cf.max()) & (n not in ('nikki', 'esther', 'baburu', 'michelle', 'semuda', 'mahje', 'shanti')))
            if n in ('roger', 'shinichi'): sel &= ~(~sk & (yb > -.12) & (x < .62) & (z > -.9))
            if n == 'pierre': sel &= ~(~sk & (x < .7) & (yb > -.4) & (z < -.7) & (c[:, 2] - c[:, 0] > 6))
            if n in ('pierre', 'shinichi'): sel &= ~((yb > .10) & (z > -1.15) & (x < 1.7) & ~thr)
            if n == 'pierre': sel &= ~((red_ | (np.ptp(c, axis=1) > 16)) & ~sk & (yb > -.5) & (z < -.8))
            if n == 'shinichi': sel &= ~((yb > .0) & (z > -.8) & (x < .9) & ~thr) & ~((lum > 80) & ~sk & (yb > -.1))
            w = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); KS = np.nonzero(sel)[0]; KT = T[sel]; lb = np.arange(w.max() + 1)   # crumbs
            for _ in range(600):
                mn = lb[w[KT]].min(1); l2 = lb.copy(); [np.minimum.at(l2, w[KT[:, a_]], mn) for a_ in range(3)]
                if (l2 == lb).all(): break
                lb = l2
            _, inv, cnt = np.unique(lb[w[KT[:, 0]]], return_inverse=True, return_counts=True); ix = np.nonzero(sel)[0][(cnt[inv] < (160 if n in ('pierre', 'shinichi') else 70)) & ((yb[sel] > -.05) | (x[sel] > 1))]; sel[ix] = False
            if n == 'daisuke': big_ = np.bincount(inv); cxm = np.bincount(inv, x[np.nonzero(sel)[0]] if False else x[np.isin(np.arange(len(T)), KS)]) / big_; bad_ = (big_ < 900) & (cxm > 1.0); sel[KS[bad_[inv]]] = False
        if n == 'roger' and not face: yv = (vf(P)[T][..., 1].max(1) - fc) / hF; print('prim', mat.get('name'), len(T), 'under chin', int((sel & (yv > .0)).sum())); sel = sel & ~(yv > .0)
        skT = np.zeros(len(T), bool) if face or not (U is not None and 'baseColorTexture' in mat.get('pbrMetallicRoughness', {}) and len(T) > 800) else sk; skT = skT[sel]; T = T[sel]
        if len(T) < 1: continue
        u, iv = np.unique(T, return_inverse=True); jj = np.where(inh[u], Jn[u], hdf); used |= set(jj[W[u] > 0].ravel().tolist()); q = dict(P=pos(P[u]), N=f.acc(at['NORMAL'])[u].astype(float) @ R.T, U=U[u] if U is not None else np.zeros((len(u), 2)), T=iv.reshape(-1, 3), J=jj, W=W[u], mat=mat, face=face, C=None, sk=skT)
        if 'COLOR_0' in at: c = f.acc(at['COLOR_0'])[u]; c = c.astype(f32) / (255 if c.dtype == np.uint8 else 65535 if c.dtype == np.uint16 else 1); q['C'] = np.c_[c, np.ones(len(c))].astype(f32) if c.shape[1] == 3 else c
        if face: q['K'] = [f.acc(t['POSITION'])[u].astype(float) @ R.T * K for t in p['targets']]; q['KN'] = f.j['meshes'][mi]['extras']['targetNames']
        parts.setdefault((mat.get('name'), q['C'] is not None, face), []).append(q)
    nk = []
    for mi, pi, P, U, T, mat in list(s.prims()):
        V = vs(P); m = V[T].mean(1); c = med_tex(s, mat, U, T); q = skinny(c, cs) & (np.abs(m[:, 1] - sc_ - .22 * hS) < .14 * hS) & (np.abs(m[:, 0] - sx) < .5 * hS) & (m[:, 2] < ds - .1 * hS) & (m[:, 2] > ds - 2 * hS); nk.append(V[T[q]].reshape(-1, 3))
    nk = np.vstack(nk); xl, xr = np.percentile(nk[:, 0], [4, 96]); zl, zr = np.percentile(nk[:, 2], [4, 96]); ncx, ncz = (xl + xr) / 2, (zl + zr) / 2; rx, rz = min((xr - xl) / 2, .42 * hS) * .95, min((zr - zl) / 2, .42 * hS) * .95; print('neck', np.round([rx / hS, rz / hS, (ncz - ds) / hS], 2))
    # open edges of skin are tucked into the neck: under the jaw and at the nape on the new head, round the top of the kept Sports neck
    def tuck(P, T, skt, lo, rad, front):
        w = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); Q = w[T]; e = np.sort(np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), axis=1); _, iv, ct = np.unique(e, axis=0, return_inverse=True, return_counts=True); op = (ct[iv.ravel()] == 1) & np.tile(skt, 3); b = np.zeros(w.max() + 1, bool); b[e[op].ravel()] = True; b = b[w]
        V = vs(P); y = (V[:, 1] - sc_) / hS; z = (V[:, 2] - ds) / hS; x = (V[:, 0] - ncx) / rx; zz = (V[:, 2] - ncz) / rz; rr = np.hypot(x, zz); b &= (y > lo) & (y < .45) & (rr > rad) & (np.abs(x * rx / hS) < 1.0)
        if front: b &= (y > .0) | (z < -.4)
        t = np.where(b, rad / np.maximum(rr, 1e-6), 1); nx = ncx + (V[:, 0] - ncx) * t; nz = ncz + (V[:, 2] - ncz) * t; print('tucked', int(b.sum())); return P + ((nx - V[:, 0]) * us)[:, None] * s.rt + ((nz - V[:, 2]) * us)[:, None] * s.fwd
    for v_ in parts.values():
        for q in v_:
            if n != 'rikku' and not q['face'] and q['sk'].any(): q['P'] = tuck(q['P'], q['T'], q['sk'], -.40, .80, True)
    for mi, pi, P, U, T, mat in list(s.prims()):
        p = j['meshes'][mi]['primitives'][pi]; T2 = new[p['indices']].reshape(-1, 3).astype(int); P2 = tuck(P, T2, skinny(med_tex(s, mat, U, T2), cs), -.4, .90, False); a = j['accessors'][p['attributes']['POSITION']]; b_ = j['bufferViews'][a['bufferView']]; assert a['componentType'] == 5126; np.ndarray((a['count'], 3), f32, s.B, b_.get('byteOffset', 0) + a.get('byteOffset', 0), (b_.get('byteStride', 0) or 12, 4))[:] = P2.astype(f32)
    hh = np.linspace(-.92, .34, 12); an = np.linspace(0, 2 * np.pi, 33); VV = np.array([[ncx + np.sin(a) * rx * (1 if h_ > -.3 else .82) * (1 - max(0, h_ - .2) * 3.2), sc_ + h_ * hS, ncz + np.cos(a) * rz * (1 - max(0, h_ - .2) * 3.2) * (1 if np.cos(a) < 0 else np.clip(.6 + h_ * 1.6, .1, 1))] for h_ in hh for a in an]); Pn = at3(s, 0, 0, 0, us) + (VV[:, :1] * us) * s.rt - (VV[:, 1:2] * us) * s.up + (VV[:, 2:] * us) * s.fwd; Nn = np.array([np.sin(a) * s.rt + np.cos(a) * s.fwd for h_ in hh for a in an]); I_ = np.arange(len(hh) * 33).reshape(-1, 33); a0, a1, b0, b1 = I_[:-1, :-1].ravel(), I_[:-1, 1:].ravel(), I_[1:, :-1].ravel(), I_[1:, 1:].ravel(); Tn = np.r_[np.c_[a0, b0, a1], np.c_[a1, b0, b1]]
    if np.cross(Pn[Tn[0, 1]] - Pn[Tn[0, 0]], Pn[Tn[0, 2]] - Pn[Tn[0, 0]]) @ Nn[0] < 0: Tn = Tn[:, ::-1]
    # underside of the jaw: one clean surface from the rim of the face to the neck
    fq = next(q for v in parts.values() for q in v if q['face']); VF = vs(fq['P']); e = np.sort(np.vstack([fq['T'][:, [0, 1]], fq['T'][:, [1, 2]], fq['T'][:, [2, 0]]]), axis=1); ue, ce = np.unique(e, axis=0, return_counts=True); bi_ = np.unique(ue[ce == 1]); B_ = VF[bi_]; oy = sc_ - .75 * hS; th = np.arctan2(B_[:, 0] - sx, B_[:, 1] - oy); rr_ = np.hypot(B_[:, 0] - sx, B_[:, 1] - oy); keep_ = (np.abs(th) < 1.35) & (rr_ > .4 * hS); th, B_ = th[keep_], B_[keep_]; NA = 49; tt = np.linspace(-1.25, 1.25, NA); rim = np.array([B_[np.argsort(np.abs(th - a_))[:8]][np.argmax(np.hypot(*(B_[np.argsort(np.abs(th - a_))[:8]][:, :2] - [sx, oy]).T))] for a_ in tt]); rim = np.stack([np.convolve(np.pad(rim[:, q], 2, 'edge'), np.ones(5) / 5, 'valid') for q in range(3)], 1)
    ang = tt / 1.25 * np.radians(128); end = np.stack([ncx + np.sin(ang) * rx * 1.0, np.full(NA, sc_ + .24 * hS), ncz + np.cos(ang) * rz * np.where(np.cos(ang) > 0, .97, 1.0)], 1); P0 = rim.copy(); ax_ = np.array([ncx, 0, ncz]); P0[:, [0, 2]] += (ax_[[0, 2]] - P0[:, [0, 2]]) * .035; P0[:, 1] -= .02 * hS; P1 = P0 + (end - P0) * .78; P1[:, 1] = np.minimum(P0[:, 1] + .10 * hS, sc_ + .1 * hS); uu = np.linspace(0, 1, 10)[:, None, None]; LV = ((1 - uu) ** 2 * P0 + 2 * uu * (1 - uu) * P1 + uu ** 2 * end).reshape(-1, 3); LP = at3(s, 0, 0, 0, us) + (LV[:, :1] * us) * s.rt - (LV[:, 1:2] * us) * s.up + (LV[:, 2:] * us) * s.fwd; I2 = np.arange(10 * NA).reshape(10, NA); a0, a1, b0, b1 = I2[:-1, :-1].ravel(), I2[:-1, 1:].ravel(), I2[1:, :-1].ravel(), I2[1:, 1:].ravel(); LT = np.r_[np.c_[a0, b0, a1], np.c_[a1, b0, b1]]; fn = np.cross(LP[LT[:, 1]] - LP[LT[:, 0]], LP[LT[:, 2]] - LP[LT[:, 0]]); LN = np.zeros_like(LP); [np.add.at(LN, LT[:, q], fn) for q in range(3)]; LN /= np.maximum(np.linalg.norm(LN, axis=1, keepdims=True), 1e-12); mid = LN[I2[4, NA // 2]]
    if mid @ (s.fwd - s.up) < 0: LN = -LN; LT = LT[:, ::-1]
    rd_ = (LV[:, :1] - ncx) * s.rt + (LV[:, 2:] - ncz) * s.fwd; rd_ /= np.maximum(np.linalg.norm(rd_, axis=1, keepdims=True), 1e-9); LN = .6 * LN + .7 * rd_; LN /= np.maximum(np.linalg.norm(LN, axis=1, keepdims=True), 1e-9)   # soft shade under the chin, no edge glow
    print('rim', np.round((rim[::6] - [sx, sc_, ds]) / hS, 2).tolist())
    LT = LT + len(Pn); Pn = np.vstack([Pn, LP]); Nn = np.vstack([Nn, LN]); Tn = np.vstack([Tn, LT])
    q0 = max((q for v in parts.values() for q in v if not q['face'] and q['C'] is None and 'baseColorTexture' in q['mat'].get('pbrMetallicRoughness', {})), key=lambda q: len(q['T'])); tx = f.img(f.j['textures'][q0['mat']['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); d_ = cv2.blur(np.abs(tx.astype(f32) - cf.astype(f32) * .93).max(-1), (13, 13)); y_, x_ = np.unravel_index(np.argmin(d_), d_.shape); J4 = np.zeros((len(Pn), 4), int) + hdf; W4 = np.zeros((len(Pn), 4)); yN = (vs(Pn)[:, 1] - sc_) / hS; wn = np.clip((yN + .12) / .30, 0, 1); wn[-len(LP):] = np.repeat(np.linspace(0, 1, 10) ** 1.3, NA) * np.clip((yN[-len(LP):] + .35) / .4, 0, 1); nF = idx0(f, parF, hdf); J4[:, 1] = nF; W4[:, 0] = 1 - wn; W4[:, 1] = wn   # bends with the neck
    nm_ = json.loads(json.dumps(q0['mat'])); [nm_.pop(k_, None) for k_ in ('normalTexture', 'occlusionTexture', 'emissiveTexture')]; nm_['pbrMetallicRoughness'].pop('metallicRoughnessTexture', None); nm_['pbrMetallicRoughness'].update(metallicFactor=0, roughnessFactor=.9); parts[('neck', False, False)] = []; parts[('neck', False, False)].append(dict(P=Pn, N=Nn, U=np.tile([(x_ + .5) / tx.shape[1], (y_ + .5) / tx.shape[0]], (len(Pn), 1)), T=Tn, J=J4, W=W4, mat=nm_, face=False, C=None))
    # ---- hair joints: same places on the new head, under its head joint
    ibF = f.acc(f.j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); ibS = s.acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); Bh = np.linalg.inv(ibS[hd]); sclS = np.linalg.norm(Bh[:3, 0]); jm = {hdf: hd}; need = set(); idx = {x: q for q, x in enumerate(f.joints)}
    for q in used:
        while q is not None and q != hdf and q in inH:
            need.add(q); y = parF.get(f.joints[q])
            while y is not None and y not in idx: y = parF.get(y)
            q = idx.get(y)
    kids = {}; [kids.setdefault(idx.get(parF.get(f.joints[q])), []).append(q) for q in need]; need |= {idx[c] for q in list(need) for c in f.j['nodes'][f.joints[q]].get('children', []) if c in idx}   # the end joint of a chain gives its length
    B2 = {hdf: Bh}
    for q in need: B = np.linalg.inv(ibF[q]); r = R @ B[:3, :3]; r /= np.maximum(np.linalg.norm(r, axis=0), 1e-12); M = np.eye(4); M[:3, :3] = r * sclS; M[:3, 3] = pos(B[:3, 3][None])[0]; B2[q] = M
    order = []; todo = set(need)
    def up_(q):
        y = parF.get(f.joints[q])
        while y is not None and idx.get(y) not in B2: y = parF.get(y)
        return idx.get(y, hdf) if y is not None else hdf
    while todo:
        rdy = [q for q in todo if up_(q) == hdf or up_(q) in jm]; order += sorted(rdy); [jm.__setitem__(q, len(s.joints) + len(jm) - 1) for q in sorted(rdy)]; todo -= set(rdy)
        if not rdy: break
    nodeof = {hdf: s.joints[hd]}; ibN = list(ibS)
    for q in order:
        a = up_(q); L = np.linalg.inv(B2[a]) @ B2[q]; nd = {x: v for x, v in f.j['nodes'][f.joints[q]].items() if x in ('name', 'extras')}; nd['matrix'] = L.T.ravel().tolist(); sc = np.linalg.norm(L[:3, :3], axis=0); m3 = L[:3, :3] / sc; w_ = np.sqrt(max(0, 1 + m3[0, 0] + m3[1, 1] + m3[2, 2])) / 2; qv = np.array([np.copysign(np.sqrt(max(0, 1 + m3[0, 0] - m3[1, 1] - m3[2, 2])) / 2, m3[2, 1] - m3[1, 2]), np.copysign(np.sqrt(max(0, 1 - m3[0, 0] + m3[1, 1] - m3[2, 2])) / 2, m3[0, 2] - m3[2, 0]), np.copysign(np.sqrt(max(0, 1 - m3[0, 0] - m3[1, 1] + m3[2, 2])) / 2, m3[1, 0] - m3[0, 1]), w_]); qv /= np.linalg.norm(qv); nd.pop('matrix'); nd.update(translation=L[:3, 3].tolist(), rotation=qv.tolist(), scale=sc.tolist()); j['nodes'].append(nd); nodeof[q] = len(j['nodes']) - 1; j['nodes'][nodeof[a]].setdefault('children', []).append(nodeof[q]); ibN.append(np.linalg.inv(B2[q]))
    j['skins'][0]['joints'] = list(s.joints) + [nodeof[q] for q in order]; print('hair joints', len(order))
    # ---- write
    out = bytearray(); dead = set(new) | {j['skins'][0]['inverseBindMatrices']}; keep = {a['bufferView'] for i, a in enumerate(j['accessors']) if i not in dead and 'bufferView' in a} | {x['bufferView'] for x in j['images']}; ib = {j['images'][i]['bufferView']: d for i, d in img.items()}
    for i in img: j['images'][i]['mimeType'] = 'image/jpeg'
    for i, v in enumerate(j['bufferViews']):
        o = v.get('byteOffset', 0); d = ib.get(i) or (s.B[o:o + v['byteLength']] if i in keep else b'\0\0\0\0'); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
        if i not in keep: v.pop('byteStride', None)
    def bv(d, tg=None): out.extend(b'\0' * (-len(out) % 4)); j['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=len(d), **({'target': tg} if tg else {}))); out.extend(d); return len(j['bufferViews']) - 1
    def ac(D, ty, ct, tg=34962, mm=False):
        D = np.ascontiguousarray(D); q = dict(bufferView=bv(D.tobytes(), tg), componentType=ct, count=len(D) if ty != 'SCALAR' else D.size, type=ty)
        if mm: q.update(min=D.min(0).tolist(), max=D.max(0).tolist())
        j['accessors'].append(q); return len(j['accessors']) - 1
    for i, D in new.items(): a = j['accessors'][i]; a['bufferView'] = bv(D.tobytes(), 34963); a.pop('byteOffset', None); a['count'] = len(D); a.pop('min', None); a.pop('max', None)
    j['skins'][0]['inverseBindMatrices'] = ac(np.array(ibN).transpose(0, 2, 1).reshape(-1, 16).astype(f32), 'MAT4', 5126, None); src = next(x for x in j['nodes'] if 'mesh' in x); par = next((x for x in j['nodes'] if j['nodes'].index(src) in x.get('children', [])), None); tmap = {}
    def tex(ti):
        if ti not in tmap:
            t = f.j['textures'][ti]; im = f.j['images'][t['source']]; v = f.j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); d = f.B[o:o + v['byteLength']]; I = cv2.imdecode(np.frombuffer(d, np.uint8), 1); mt = im.get('mimeType', 'image/jpeg')
            if max(I.shape) > 2048 or len(d) > 1.2e6: z = min(1, 2048 / max(I.shape)); I = cv2.resize(I, None, fx=z, fy=z, interpolation=cv2.INTER_AREA); d = cv2.imencode('.jpg', I, [1, 88])[1].tobytes(); mt = 'image/jpeg'
            j['images'].append(dict(bufferView=bv(d), mimeType=mt)); q = dict(source=len(j['images']) - 1)
            if 'sampler' in t: j.setdefault('samplers', []).append(f.j['samplers'][t['sampler']]); q['sampler'] = len(j['samplers']) - 1
            j['textures'].append(q); tmap[ti] = len(j['textures']) - 1
        return tmap[ti]
    for (nm, _, face), qs in parts.items():
        o = np.cumsum([0] + [len(q['P']) for q in qs]); cat = lambda key: np.vstack([q[key] for q in qs]); m = json.loads(json.dumps(qs[0]['mat'])); m['name'] = 'CW_Face' if face else 'CW_Head'
        for d_ in (m, m.get('pbrMetallicRoughness', {})):
            for v in d_.values():
                if isinstance(v, dict) and 'index' in v: v['index'] = tex(v['index'])
        m.pop('extensions', None); j['materials'].append(m); T = np.vstack([q['T'] + b for q, b in zip(qs, o)]); lut = np.full(len(f.joints), hd); [lut.__setitem__(a, b) for a, b in jm.items()]; lut[idx0(f, parF, hdf)] = idx0(s, parS, hd); at = dict(POSITION=ac(cat('P').astype(f32), 'VEC3', 5126, mm=True), NORMAL=ac(cat('N').astype(f32), 'VEC3', 5126), TEXCOORD_0=ac(cat('U').astype(f32), 'VEC2', 5126), JOINTS_0=ac(lut[cat('J')].astype(np.uint16), 'VEC4', 5123), WEIGHTS_0=ac(cat('W').astype(f32), 'VEC4', 5126))
        if qs[0]['C'] is not None: at['COLOR_0'] = ac(cat('C').astype(f32), 'VEC4', 5126)
        big = o[-1] > 65535; pr = dict(attributes=at, indices=ac(T.astype(np.uint32 if big else np.uint16).ravel(), 'SCALAR', 5125 if big else 5123, 34963), material=len(j['materials']) - 1); me = dict(name=m['name'], primitives=[pr])
        if face: pr['targets'] = [dict(POSITION=ac(d.astype(f32), 'VEC3', 5126, mm=True)) for d in qs[0]['K']]; me['weights'] = [0] * len(qs[0]['K']); me['extras'] = dict(targetNames=qs[0]['KN'])
        j['meshes'].append(me); j['nodes'].append(dict(name=me['name'], mesh=len(j['meshes']) - 1, skin=src['skin'])); (par['children'] if par else j['scenes'][j.get('scene', 0)]['nodes']).append(len(j['nodes']) - 1)
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); Q = json.dumps(j, separators=(',', ':')).encode(); Q += b' ' * (-len(Q) % 4); open(A + sp + '.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Q) + len(out)) + struct.pack('<II', len(Q), 0x4E4F534A) + Q + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', sp, round(len(out) / 1e6, 1), 'MB')
if __name__ == '__main__':
    for n in (J if sys.argv[1] == 'all' else sys.argv[1:]): run(n)
