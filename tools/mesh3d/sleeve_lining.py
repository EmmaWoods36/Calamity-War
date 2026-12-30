"""Close the see-through holes in a sleeve from inside: a lining just under the sleeve, from the upper arm to the wrist, in the sleeve's own colour.
The model's own points, pictures and weights are not touched. sleeve_lining.py file.glb [start on the upper arm 0..1]"""
import sys, json, struct, numpy as np, cv2
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
def keep_tags(old, path):   # Ed.save leaves out the notes on a mesh (CW_Semuda_..._v1), which the outfit motion looks for
    rd = lambda b: json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); a = rd(old); b = open(path, 'rb').read(); j = rd(b); rest = b[20 + struct.unpack('<I', b[12:16])[0]:]
    tag = {n['name']: a['meshes'][n['mesh']].get('extras') for n in a['nodes'] if 'mesh' in n and 'name' in n}
    for n in j['nodes']:
        if 'mesh' in n and tag.get(n.get('name')): m = j['meshes'][n['mesh']]; m['extras'] = {**tag[n['name']], **(m.get('extras') or {})}
    J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 20 + len(J) + len(rest)) + struct.pack('<II', len(J), 0x4E4F534A) + J + rest)
def run(path, u0=.45):
    old = open(path, 'rb').read()
    e = Ed(path); h = (e.pos('Head') - e.pos('LeftFoot')) @ e.up; P_, N_, T_, J_, W_, cols, off = [], [], [], [], [], [], 0
    for s in ('Left', 'Right'):
        A, B, C = (e.pos(s + n) for n in ('Arm', 'ForeArm', 'Hand')); ks = [e.k(s + n) for n in ('Arm', 'ForeArm', 'Hand')]; arm = e.under(s + 'Arm'); X, col, D = [], [], []
        for q in e.parts:
            if q['J'] is None: continue
            on = e.share(q, arm) > .8; t = q['T'][on[q['T']].all(1)]
            if not len(t): continue
            pic = e.pic(q['mat'])
            a, b, c = (q['P'][t[:, i]] for i in range(3)); n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1) / 2; rep = np.minimum(60, 1 + (ar / (h * .002) ** 2).astype(int)); i = np.repeat(np.arange(len(t)), rep); r = np.random.default_rng(1).dirichlet((1, 1, 1), len(i)); X.append(a[i] * r[:, :1] + b[i] * r[:, 1:2] + c[i] * r[:, 2:])
            if pic is not None and q['U'] is not None: uv = (q['U'][t[i]] * r[:, :, None]).sum(1) % 1; col.append(pic[np.minimum((uv[:, 1] * pic.shape[0]).astype(int), pic.shape[0] - 1), np.minimum((uv[:, 0] * pic.shape[1]).astype(int), pic.shape[1] - 1)].astype(float))
            else: col.append(np.full((len(i), 3), np.nan))
        X = np.concatenate(X); col = np.concatenate(col)
        st = [(0, u) for u in np.linspace(u0, .97, 9)] + [(1, u) for u in np.linspace(.03, .97, 15)]; cen, rad, tan = [], [], []
        for sg, u in st:
            p, q = ((A, B), (B, C))[sg]; d = q - p; L = np.linalg.norm(d); d = d / L; v = X - p; w = v @ d / L; near = (np.abs(w - u) < .05) & (np.linalg.norm(v - np.outer(v @ d, d), axis=1) < h * .06)
            x = np.cross(d, e.fwd); x /= np.linalg.norm(x); y = np.cross(d, x); Y = np.c_[v[near] @ x, v[near] @ y]
            if near.sum() < 40: cen.append(None); rad.append(None); tan.append(d); continue
            M = np.c_[2 * Y, np.ones(len(Y))]; z = np.linalg.lstsq(M, (Y ** 2).sum(1), rcond=None)[0]; r = np.sqrt(max(1e-9, z[2] + z[0] ** 2 + z[1] ** 2)); rr = np.linalg.norm(Y - z[:2], axis=1); r = min(np.percentile(rr, 30), r)
            cen.append(p + d * u * L + x * z[0] + y * z[1]); rad.append(r); tan.append(d); cols.append(col[near])
        ok = [i for i, c in enumerate(cen) if c is not None]; I = np.arange(len(st)); cen = np.stack([np.interp(I, ok, [cen[i][k] for i in ok]) for k in range(3)], 1); rad = np.interp(I, ok, [rad[i] for i in ok])
        for _ in range(3): cen[1:-1] = (cen[:-2] + 2 * cen[1:-1] + cen[2:]) / 4; rad[1:-1] = np.minimum(rad[1:-1], (rad[:-2] + 2 * rad[1:-1] + rad[2:]) / 4)
        rad = rad * .87; n = 20
        for i, (sg, u) in enumerate(st):
            d = cen[min(i + 1, len(st) - 1)] - cen[max(i - 1, 0)]; d /= np.linalg.norm(d); x = np.cross(d, e.fwd); x /= np.linalg.norm(x); y = np.cross(d, x)
            z = (u - 1 if sg == 0 else u) ; f = np.clip((z + .16) / .32, 0, 1); f = f * f * (3 - 2 * f); g = np.clip((u - .88) / .24, 0, 1) if sg else 0
            for k in range(n): a = 2 * np.pi * k / n; o = x * np.cos(a) + y * np.sin(a); P_.append(cen[i] + o * rad[i]); N_.append(o); J_.append([ks[0], ks[1], ks[2], 0]); W_.append([(1 - f) * (1 - g), f * (1 - g), g, 0])
            if i: 
                for k in range(n): a, b, c, dd = off + (i - 1) * n + k, off + (i - 1) * n + (k + 1) % n, off + i * n + k, off + i * n + (k + 1) % n; T_ += [[a, b, c], [b, dd, c]]
        off += len(st) * n; print(s, 'radius cm', (rad / h * 173).round(1).tolist())
    c = np.concatenate(cols); c = c[~np.isnan(c[:, 0])]; g = c.mean(1); c = c[(g > np.percentile(g, 15)) & (g < np.percentile(g, 60))]; c = np.median(c, 0)[::-1] / 255; lin = (c ** 2.2).tolist(); print('colour', (c * 255).round())
    P_, N_, T_ = np.array(P_), np.array(N_), np.array(T_); fn = np.cross(P_[T_[:, 1]] - P_[T_[:, 0]], P_[T_[:, 2]] - P_[T_[:, 0]]); flip = (fn * N_[T_[:, 0]]).sum(1) < 0; T_[flip] = T_[flip][:, ::-1]
    e.j['materials'].append(dict(name='CW_SleeveLining', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=lin + [1], metallicFactor=0, roughnessFactor=.8), emissiveFactor=lin))
    e.parts.append(dict(P=P_, N=N_, T=T_, U=None, G=None, C=None, J=np.array(J_), W=np.array(W_, float), K=[], names=None, mat=len(e.j['materials']) - 1, node=None, name='CW_SleeveLining', skin=0)); e.save(path); keep_tags(old, path)
if __name__ == '__main__': run(sys.argv[1], *(float(x) for x in sys.argv[2:3]))
