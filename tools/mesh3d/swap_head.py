#!/usr/bin/env python3
"""The fighter's own head, hair and face on the Sports body (Amber, Dec 24 2026: "their head and hair, there should be consistency across fighter and sports versions. It's the same person").
Takes everything the head carries from the finished fighter model, fits it to the Sports head by chin, eyes and cheek depth, removes the old Sports head and paints the Sports skin in the
fighter's skin tone.   swap_head.py machai|nikki|all"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models3d/'); BK = '/home/claude/bk/'
# fighter file, original Sports file, output, (middle, eyes, chin) in each head's 900 px view, size (Sports px per fighter px)
J = {'machai': ('machai/machai_locs.glb', BK + 'faces/machai_sports.glb', 'machai/machai_sports.glb', (439, 566, 820), (436, 526, 743), .86),
     'michelle': ('michelle/michelle_locs.glb', BK + 'faces/shanti_sports.glb', 'michelle/michelle_sports.glb', (438, 588, 880), (437, 528, 811), .97)}   # Michelle had no Sports model: the team kit and body are Shanti's, about her age and build, without the braids.   # not Nikki: her fighter face has smudges round the mouth that read as a moustache; her own Sports face stays (Amber, Dec 24 2026)
NECKS = {'machai': (72, 80, -6, 0), 'michelle': (66, 74, -70, 0)}; NECK = NECKS['machai']   # half width, half depth, middle depth (front-view px of the Sports head), lean
def headset(g):   # joints of the head and everything growing out of it
    par = {c: i for i, n in enumerate(g.j['nodes']) for c in n.get('children', [])}; h = next(x for x in g.joints if __import__('re').search(r'(^|[^a-z])(mixamorig:?)?head$', g.nm[x], 2)); out = set()
    for k, x in enumerate(g.joints):
        y = x
        while y is not None and y != h: y = par.get(y)
        if y == h: out.add(k)
    return out
def hw(g, at, hs): Jn, W = g.acc(at['JOINTS_0']), g.acc(at['WEIGHTS_0']).astype(float); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return (W * np.isin(Jn, list(hs))).sum(1)
def run(n):
    global NECK; NECK = NECKS[n]; ff, sf, dst, F, S_, k = J[n]; f, s = Glb(A + ff), Glb(sf); j = s.j; print('==', n)
    Cf, zf, _ = f.draw(900); Cs, zs, _ = s.draw(900); uf, us = f.H * .62 / 900, s.H * .62 / 900   # model units per px
    dep = lambda z, L, m: np.median([z[int(L[1] + (L[2] - L[1]) * .45), int(L[0] + q * m)] for q in (-60, -50, 50, 60)]); df, ds = dep(zf, F, 1), dep(zs, S_, k); K = k * us / uf
    Mt = np.outer(s.rt, f.rt) + np.outer(s.up, f.up) + np.outer(s.fwd, f.fwd); pf = f.head + f.up * f.H * .16 + ((F[0] - 450) * uf) * f.rt + ((450 - F[2]) * uf) * f.up + df * uf * f.fwd; ps = s.head + s.up * s.H * .16 + ((S_[0] - 450) * us) * s.rt + ((450 - S_[2]) * us) * s.up + ds * us * s.fwd; pos = lambda P: (P - pf) @ Mt.T * K + ps
    out = bytearray(); new = {}; img = {}
    # ---- Sports body: old head off, skin in the fighter's tone
    sk = lambda C, L, m: np.median(np.concatenate([C[int(L[1] + (L[2] - L[1]) * .5):int(L[1] + (L[2] - L[1]) * .62), int(L[0] + q * m - 8):int(L[0] + q * m + 8)].reshape(-1, 3) for q in (-55, 55)]), 0).astype(float); cf, cs = sk(Cf, F, 1), sk(Cs, S_, k); print('skin', cs[::-1], '->', cf[::-1])
    hsS = headset(s); view = s.view(900); kept = 0
    for mi, m in enumerate(j['meshes']):
        for p in m['primitives']:
            at = p['attributes']; P = s.acc(at['POSITION']).astype(float); T = s.acc(p['indices']).reshape(-1, 3).astype(int); h = hw(s, at, hsS)[T].mean(1) > .5; V = view(P)[T].mean(1); e = 100 * k
            neck = h & (V[:, 1] > S_[2] - .1 * e) & (np.abs(V[:, 0] - S_[0]) < .95 * e) & (V[:, 2] < ds - .35 * e) & (V[:, 2] > ds - 2.2 * e); off = h & (V[:, 1] < S_[2] + .55 * e) | (view(P)[T][..., 1].min(1) < S_[2] + .52 * e) & (np.abs(V[:, 0] - S_[0]) < 3.2 * e) if n in ('machai', 'michelle') else h & ~neck; 
            if n == 'michelle':   # Shanti's braids lie on the shoulders and back too: go by their colour
                uv = s.acc(at['TEXCOORD_0']); tx = s.img(j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); bc = np.random.default_rng(1).dirichlet((1, 1, 1), 9); q_ = np.einsum('kc,ncd->nkd', bc, uv[T]) % 1; c_ = np.median(tx[(q_[..., 1] * tx.shape[0]).astype(int), (q_[..., 0] * tx.shape[1]).astype(int)], 1).astype(float); red = (c_[:, 2] > 1.6 * c_[:, 1]) & (c_[:, 0] > 1.05 * c_[:, 1]) & (c_[:, 0] < 1.0 * c_[:, 2]); off |= red & (V[:, 1] > S_[2] - 2 * e) & (V[:, 2] < 10); print('curls off', int(red.sum()))
            if n == 'michelle':   # and the loose crumbs that leaves behind
                from collections import Counter
                w = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); KT = T[~off]; lb = np.arange(w.max() + 1)
                for _ in range(400):
                    m_ = lb[w[KT]].min(1); l2 = lb.copy(); [np.minimum.at(l2, w[KT[:, c]], m_) for c in range(3)]
                    if (l2 == lb).all(): break
                    lb = l2
                cn = Counter(lb[w[KT[:, 0]]]); sm_ = np.array([cn[a] < 260 for a in lb[w[KT[:, 0]]]]); ix = np.nonzero(~off)[0][sm_]; off[ix] = True; print('crumbs off', len(ix), sorted(cn.values())[-6:])
            new[p['indices']] = T[~off].reshape(-1, 1).astype(DT[j['accessors'][p['indices']]['componentType']]); print('old head triangles off', int(off.sum()), 'neck kept', int(neck.sum()))
    UT = list(bare(s))
    for bi in {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials']}: img[bi] = cv2.imencode('.jpg', tone(s.img(bi), UT, cs, cf), [1, 92])[1].tobytes()
    # ---- fighter head
    hsF = headset(f); hd = next(i for i, x in enumerate(s.jn) if __import__('re').search(r'(^|[^a-z])(mixamorig:?)?head$', x, 2)); parts = []
    for mi, m in enumerate(f.j['meshes']):
        for p in m['primitives']:
            at = p['attributes']; P = f.acc(at['POSITION']).astype(float); T = f.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); h = hw(f, at, hsF); sel = (h[T] > .5).sum(1) >= 2
            if n == 'nikki':   # one solid mesh: the jaw hangs on the neck bone and the long curls on the spine, so go by place and by hair colour too
                V = f.view(900)(P)[T].mean(1); tx = f.img(f.j['textures'][f.j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); uv = f.acc(at['TEXCOORD_0'])[T].mean(1) % 1; c = tx[(uv[:, 1] * tx.shape[0]).astype(int), (uv[:, 0] * tx.shape[1]).astype(int)].astype(float); red = (c[:, 2] > 1.75 * c[:, 1]) & (c[:, 2] < 125) & (c[:, 2] > 1.25 * c[:, 0]); e = 115; sel |= (V[:, 1] < F[2] - 6) & (np.abs(V[:, 0] - F[0]) < 5 * e) | (V[:, 1] < F[2] + 30) & (V[:, 2] > df - 1.0 * e) & (np.abs(V[:, 0] - F[0]) < 1.1 * e); sel |= red & (V[:, 1] < F[2] + 8 * e) & (np.abs(V[:, 0] - F[0]) < 5 * e)
            if len(T) > 800 and f.j['materials'][p['material']].get('name') != 'CW_Face':   # his/her own throat comes along, by colour, so jaw and neck stay as they are on the fighter
                tx = f.img(f.j['textures'][f.j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); bc = np.random.default_rng(1).dirichlet((1, 1, 1), 9); q_ = np.einsum('kc,ncd->nkd', bc, f.acc(at['TEXCOORD_0'])[T]) % 1; c_ = np.median(tx[(q_[..., 1] * tx.shape[0]).astype(int), (q_[..., 0] * tx.shape[1]).astype(int)], 1).astype(float); lr = np.log((c_ + 6) / (cf + 6)); V9 = f.view(900)(P); m9 = V9[T].mean(1); y9 = V9[T][..., 1].max(1)
                skn = (np.ptp(lr, axis=1) < .42) & (lr.mean(1) > -1.0) & (lr.mean(1) < .45); thr = skn & (m9[:, 1] > F[2] - 60) & (y9 < F[2] + 105) & (np.abs(m9[:, 0] - F[0]) < np.where(y9 > F[2] - 6, 90, 135)) & (np.abs(V9[T][..., 0] - F[0]).max(1) < 150) & (m9[:, 2] < df + 40) & (m9[:, 2] > df - 520); sel = (sel & ~((y9 > F[2] - 4) & ((n == 'machai') | (np.abs(m9[:, 0] - F[0]) < 110)))) | thr
                print('throat', int(thr.sum()), 'x', np.percentile(m9[thr][:, 0] - F[0], [5, 95]).round() if thr.any() else '', 'z', np.percentile(m9[thr][:, 2] - df, [5, 50, 95]).round() if thr.any() else '', 'y', np.percentile(y9[thr] - F[2], [5, 50, 95]).round() if thr.any() else '')
            T = T[sel]
            if len(T) < 4: continue
            u, iv = np.unique(T, return_inverse=True); q = dict(P=pos(P[u]), N=f.acc(at['NORMAL'])[u].astype(float) @ Mt.T, U=f.acc(at['TEXCOORD_0'])[u] if 'TEXCOORD_0' in at else np.zeros((len(u), 2), np.float32), T=iv.reshape(-1, 3), mat=f.j['materials'][p['material']], C=(lambda c: (np.c_[c, np.ones(len(c))] if c.shape[1] == 3 else c).astype(np.float32) / (255 if c.dtype == np.uint8 else 65535 if c.dtype == np.uint16 else 1))(f.acc(at['COLOR_0'])[u]) if 'COLOR_0' in at else None)
            if 'targets' in p and f.j['materials'][p['material']].get('name') == 'CW_Face': q['K'] = [f.acc(t['POSITION'])[u].astype(float) @ Mt.T * K for t in p['targets']]; q['KN'] = m['extras']['targetNames']
            if 'TANGENT' in at: t = f.acc(at['TANGENT'])[u].astype(float); q['G'] = np.c_[t[:, :3] @ Mt.T, t[:, 3]]
            parts.append(q); print('part', q['mat'].get('name'), len(u), 'points', len(T), 'triangles')
    if n in ('machai', 'michelle'):   # one smooth neck from inside the jaw down into the collar
        e = 100 * k; hh = np.linspace(.12, 1.6, 10); an = np.linspace(0, 2 * np.pi, 33); q0 = next(q for q in parts if q['mat'].get('name') != 'CW_Face'); tx = f.img(f.j['textures'][q0['mat']['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); d_ = cv2.blur(np.abs(tx.astype(np.float32) - cf.astype(np.float32)).max(-1), (13, 13)); y_, x_ = np.unravel_index(np.argmin(d_), d_.shape); print('neck colour', tx[y_, x_][::-1], 'off by', d_.min())
        VV = np.array([[S_[0] + np.sin(a) * NECK[0] * (1 + .30 * max(h_ + .1, 0)), S_[2] + h_ * e, NECK[2] + NECK[3] * -h_ + np.cos(a) * NECK[1] * (1 + .22 * max(h_ + .1, 0))] for h_ in hh for a in an]); o_ = s.head + s.up * s.H * .16; Pn = o_ + ((VV[:, 0] - 450) * us)[:, None] * s.rt + ((450 - VV[:, 1]) * us)[:, None] * s.up + (VV[:, 2] * us)[:, None] * s.fwd
        Nn = np.array([np.sin(a) / NECK[0] * s.rt + np.cos(a) / NECK[1] * s.fwd for h_ in hh for a in an]); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); I_ = np.arange(330).reshape(10, 33); a0, a1, b0, b1 = I_[:-1, :-1].ravel(), I_[:-1, 1:].ravel(), I_[1:, :-1].ravel(), I_[1:, 1:].ravel(); Tn = np.r_[np.c_[a0, b0, a1], np.c_[a1, b0, b1]]
        if np.cross(Pn[Tn[0, 1]] - Pn[Tn[0, 0]], Pn[Tn[0, 2]] - Pn[Tn[0, 0]]) @ Nn[0] < 0: Tn = Tn[:, ::-1]
        q = dict(P=Pn, N=Nn, U=np.tile([(x_ + .5) / tx.shape[1], (y_ + .5) / tx.shape[0]], (len(Pn), 1)), T=Tn, mat=q0['mat'], C=None); parts.append(q)
    keep = {a['bufferView'] for i, a in enumerate(j['accessors']) if i not in new and 'bufferView' in a} | {x['bufferView'] for x in j['images']}; ib = {j['images'][i]['bufferView']: d for i, d in img.items()}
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
    tmap = {}; src = next(x for x in j['nodes'] if 'mesh' in x); par = next((x for x in j['nodes'] if j['nodes'].index(src) in x.get('children', [])), None); f32 = np.float32
    def tex(ti):
        if ti not in tmap:
            t = f.j['textures'][ti]; im = f.j['images'][t['source']]; v = f.j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); d = f.B[o:o + v['byteLength']]; I = cv2.imdecode(np.frombuffer(d, np.uint8), 1)
            if max(I.shape) > 2048: I = cv2.resize(I, None, fx=2048 / max(I.shape), fy=2048 / max(I.shape), interpolation=cv2.INTER_AREA); d = cv2.imencode('.jpg', I, [1, 92])[1].tobytes(); im = dict(mimeType='image/jpeg')
            j['images'].append(dict(bufferView=bv(d), mimeType=im['mimeType'])); q = dict(source=len(j['images']) - 1)
            if 'sampler' in t: j.setdefault('samplers', []).append(f.j['samplers'][t['sampler']]); q['sampler'] = len(j['samplers']) - 1
            j['textures'].append(q); tmap[ti] = len(j['textures']) - 1
        return tmap[ti]
    mats = {}
    for q in parts:
        mk = q['mat'].get('name')
        if mk not in mats:
            m = json.loads(json.dumps(q['mat'])); m['name'] = 'CW_Face' if mk == 'CW_Face' else 'CW_Head'
            for d_ in (m, m.get('pbrMetallicRoughness', {})):
                for n_, v in d_.items():
                    if isinstance(v, dict) and 'index' in v: v['index'] = tex(v['index'])
            m.pop('extensions', None); j['materials'].append(m); mats[mk] = len(j['materials']) - 1
        N_ = len(q['P']); Jv = np.zeros((N_, 4), np.uint16); Jv[:, 0] = hd; Wv = np.zeros((N_, 4), f32); Wv[:, 0] = 1; at = dict(POSITION=ac(q['P'].astype(f32), 'VEC3', 5126, mm=True), NORMAL=ac(q['N'].astype(f32), 'VEC3', 5126), TEXCOORD_0=ac(q['U'].astype(f32), 'VEC2', 5126), JOINTS_0=ac(Jv, 'VEC4', 5123), WEIGHTS_0=ac(Wv, 'VEC4', 5126))
        if q['C'] is not None: at['COLOR_0'] = ac(q['C'].astype(f32), 'VEC4', 5126)
        if 'G' in q: at['TANGENT'] = ac(q['G'].astype(f32), 'VEC4', 5126)
        big = N_ > 65535; pr = dict(attributes=at, indices=ac(q['T'].astype(np.uint32 if big else np.uint16).ravel(), 'SCALAR', 5125 if big else 5123, 34963), material=mats[mk]); me = dict(name=j['materials'][mats[mk]]['name'], primitives=[pr])
        if 'K' in q: pr['targets'] = [dict(POSITION=ac(d.astype(f32), 'VEC3', 5126, mm=True)) for d in q['K']]; me['weights'] = [0] * len(q['K']); me['extras'] = dict(targetNames=q['KN'])
        j['meshes'].append(me); j['nodes'].append(dict(name=me['name'], mesh=len(j['meshes']) - 1, skin=src['skin'])); (par['children'] if par else j['scenes'][j.get('scene', 0)]['nodes']).append(len(j['nodes']) - 1)
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); Q = json.dumps(j, separators=(',', ':')).encode(); Q += b' ' * (-len(Q) % 4); open(A + dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Q) + len(out)) + struct.pack('<II', len(Q), 0x4E4F534A) + Q + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', dst, round(len(out) / 1e6, 1), 'MB (was', round(os.path.getsize(sf) / 1e6, 1), ')')
for n in (J if sys.argv[1] == 'all' else sys.argv[1:]): run(n)
