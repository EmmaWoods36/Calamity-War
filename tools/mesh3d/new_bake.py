# pictures for new_bodies.py: colours carried over from the million-triangle source, cloth and hair lifted to the art's tone, skin in the art's colour, the face from the art itself
from teng_overflow import *
import sys as _s; NB = _s.modules['__main__']
MAP = {'shinichi': dict(ym=[0, 375, 535, 590, 705, 820], ya=[3, 378, 540, 605, 712, 827], dx=3, c=512, s=773.7, y0=13), 'tenganisha': dict(ym=[0, 440, 636, 694, 815, 900], ya=[-15, 425, 609, 651, 765, 850], dx=13, c=511, s=790., y0=15)}
def sheet(who, S=1400):
    M = MAP[who]; Hy = NB.CF[who]['Hy']; pic = NB.facepic(who); q = 7 / 6 * 1.2207; v, u = np.mgrid[0:S, 0:S]; x = -.1 + .2 * (u + .5) / S; y = .23 - .2 * (v + .5) / S; X = (M['c'] + x * M['s'] - 437) * 6 / 1.2207; Y = (M['y0'] + (1.9 - Hy - y) * M['s'] - 70) * 6 / 1.2207; Ya = np.interp(Y, M['ym'], M['ya']); return cv2.remap(pic, ((X + M['dx']) * q).astype(np.float32), (Ya * q).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def bake(who, e, B, H, d, im, head, body, twist):
    V, T, T0, V0, N0, U0, hs = (d[k] for k in ('V', 'T', 'T0', 'V0', 'N0', 'U0', 'hs')); nor, dif, mr = im; hV, hT, Wh = head; bv, bt, W, nb = body; tn = NB.tone(who); teng = who == 'tenganisha'
    mk = lambda t: (lambda s: (s.add_triangles(o3d.core.Tensor(V.astype(np.float32)), o3d.core.Tensor(t.astype(np.uint32))), s)[1])(o3d.t.geometry.RaycastingScene())
    hsc, bsc = mk(T[hs]), mk(T[~hs]); e1, e2 = V0[T0[:, 1]] - V0[T0[:, 0]], V0[T0[:, 2]] - V0[T0[:, 0]]; u1, u2 = U0[T0[:, 1]] - U0[T0[:, 0]], U0[T0[:, 2]] - U0[T0[:, 0]]; dt = u1[:, :1] * u2[:, 1:] - u2[:, :1] * u1[:, 1:]; dt[np.abs(dt) < 1e-14] = 1e-14; TT, BB = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / dt, (e2 * u1[:, :1] - e1 * u2[:, :1]) / dt
    def bil(I, uv): h, w = I.shape[:2]; n = len(uv); m = int(np.ceil(n / 2048)) * 2048; q_ = np.zeros((m, 2), np.float32); q_[:n] = uv % 1 * [w, h] - .5; q_ = q_.reshape(-1, 2048, 2); return cv2.remap(I, q_[..., 0], q_[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(m, -1)[:n]
    def src(pos, scn, idx): cp = scn.compute_closest_points(o3d.core.Tensor(pos.astype(np.float32))); pi = idx[cp['primitive_ids'].numpy().astype(int)]; pu = cp['primitive_uvs'].numpy(); return pi, np.stack([1 - pu.sum(1), pu[:, 0], pu[:, 1]], 1), np.linalg.norm(cp['points'].numpy() - pos, axis=1)
    hi, bi = np.where(hs)[0], np.where(~hs)[0]
    # ---- which triangles are the front of the face
    C = hV[hT].mean(1); fn = nrm(np.cross(hV[hT[:, 1]] - hV[hT[:, 0]], hV[hT[:, 2]] - hV[hT[:, 0]])); pi, bw, _ = src(C, hsc, hi); cc = bil(dif, (U0[T0[pi]] * bw[..., None]).sum(1)); lu = cc @ [.3, .59, .11]; skin = (lu > 95) & (cc[:, 0] > cc[:, 2] * 1.05); x, y, z = C.T
    base = skin & (fn[:, 2] > .15) & (np.abs(x) < .09) & (y > .05) & (y < .24) & (z > .03); from_ = C[base]; GX, GY = np.meshgrid(np.linspace(-.1, .1, 81), np.linspace(.03, .24, 85)); from scipy.interpolate import griddata; Z = griddata(from_[:, :2], from_[:, 2], (GX, GY), 'linear'); Zn = griddata(from_[:, :2], from_[:, 2], (GX, GY), 'nearest'); Z = np.where(np.isnan(Z), Zn, Z).astype(np.float32); Z = cv2.medianBlur(Z, 5); Z = np.minimum(Z, cv2.GaussianBlur(Z, (0, 0), 3) + .004)
    from scipy.ndimage import map_coordinates; zs = map_coordinates(Z, [(y - .03) / .21 * 84, (x + .1) / .2 * 80], order=1, mode='nearest'); inn = (np.abs(x) < .092) & (y > .045) & (y < .228) & (z > .02); face = inn & ((fn[:, 2] > .12) & skin | (fn[:, 2] > .05) & (np.abs(z - zs) < .0035) & (np.abs(x) < .075) & (y < .185) & (y > .12)); neckish = (z < zs - .02); face &= ~neckish
    # one piece, no freckles
    E = {}; ad = [[] for _ in range(len(hT))]
    for t, tr in enumerate(hT):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            k_ = (min(tr[a], tr[b]), max(tr[a], tr[b])); o = E.pop(k_, None)
            if o is None: E[k_] = t
            else: ad[t].append(o); ad[o].append(t)
    for _ in range(3): face = np.array([(sum(face[o] for o in ad[t]) >= 2) if len(ad[t]) == 3 and inn[t] and skin[t] | face[t] else face[t] for t in range(len(hT))])
    print('face triangles', face.sum())
    parts = []; q0_ = e.parts[0]; e.parts = []; g_ = e.j; g_['materials'] = []; g_['textures'] = []; g_['images'] = []; e.im = []; e.mime = []; q0 = dict(q0_); q0.update(G=None, C=None, K=[])
    med_c = np.median((dif.reshape(-1, 3) @ [.3, .59, .11])); ha = np.median(lu[~skin]); print('hair tone', ha)
    def grade(c, isk, kind):
        l = c @ [.3, .59, .11]; o = c.copy(); g = {'hair': 30. if teng else 33., 'body': 38. if teng else 42.}[kind]; base_ = ha if kind == 'hair' else grade.b; k_ = np.clip(g / max(base_, 4), 1, 3.2); m = 1 + (k_ - 1) * st(105, 45, l); o = c * m[:, None]; gr = o @ [.3, .59, .11]; w_ = st(100, 40, l)[:, None]; tint = np.array([1.0, .93, 1.12]) if teng and kind == 'hair' else np.array([1.02, .97, 1.02]); o = o * (1 - w_) + (gr[:, None] * .75 + o * .25) * tint * w_
        s = isk; r = l / np.median(l[s]) if s.any() else l; o[s] = tn * np.clip(.35 + .65 * r[s], .62, 1.06)[:, None]; return o
    pb, wb, _ = src(bv[bt].mean(1), bsc, bi); cb = bil(dif, (U0[T0[pb]] * wb[..., None]).sum(1)); lb = cb @ [.3, .59, .11]; grade.b = np.median(lb[lb < 90]); print('cloth tone', grade.b)
    for nm, v, t, w, S, scn, idx in (('hair', hV, hT[~face], Wh, 2048, hsc, hi), ('body', bv, bt, W, 2048, bsc, bi)):
        vn = vnorm(v, hT if nm == 'hair' else t); u_, ti_ = np.unique(t, return_inverse=True); v_, vn_, w_ = v[u_], vn[u_], w[u_]; ti_ = ti_.reshape(-1, 3); at = xatlas.Atlas(); at.add_mesh(v_.astype(np.float32), ti_.astype(np.uint32), vn_.astype(np.float32)); co = xatlas.ChartOptions(); co.max_iterations = 1; po = xatlas.PackOptions(); po.resolution = S; po.padding = 3; po.bilinear = True; at.generate(co, po); vm, ti, uv = at[0]; ti = ti.astype(int); P, Nn = v_[vm], vn_[vm]; px = uv * S - .5; own = -np.ones((S, S), np.int32)
        for k_, tri in enumerate(px[ti]): cv2.fillConvexPoly(own, np.round(tri * 16).astype(np.int32), int(k_), 8, 4)
        yy, xx = np.where(own >= 0); tr_ = own[yy, xx]; A, Bb, Cc = px[ti[tr_, 0]], px[ti[tr_, 1]], px[ti[tr_, 2]]; pt = np.stack([xx, yy], 1).astype(float); dn = (Bb[:, 0] - A[:, 0]) * (Cc[:, 1] - A[:, 1]) - (Cc[:, 0] - A[:, 0]) * (Bb[:, 1] - A[:, 1]); dn[np.abs(dn) < 1e-9] = 1e-9; b1 = ((pt[:, 0] - A[:, 0]) * (Cc[:, 1] - A[:, 1]) - (Cc[:, 0] - A[:, 0]) * (pt[:, 1] - A[:, 1])) / dn; b2 = ((Bb[:, 0] - A[:, 0]) * (pt[:, 1] - A[:, 1]) - (pt[:, 0] - A[:, 0]) * (Bb[:, 1] - A[:, 1])) / dn; bc = np.clip(np.stack([1 - b1 - b2, b1, b2], 1), 0, 1); bc /= bc.sum(1, keepdims=True)
        pos = (P[ti[tr_]] * bc[..., None]).sum(1); nn_ = nrm((Nn[ti[tr_]] * bc[..., None]).sum(1)); pi, bw, dist = src(pos, scn, idx); su = (U0[T0[pi]] * bw[..., None]).sum(1); c = bil(dif, su); rm = bil(mr, su); nt = bil(nor, su) / 127.5 - 1; sn = nrm((N0[T0[pi]] * bw[..., None]).sum(1)); tg = nrm(TT[pi] - sn * (TT[pi] * sn).sum(1, keepdims=True)); bt_ = nrm(BB[pi] - sn * (BB[pi] * sn).sum(1, keepdims=True)); hn = nrm(tg * nt[:, :1] - bt_ * nt[:, 1:2] + sn * np.maximum(nt[:, 2:], .2))
        hid = (dist > .008) if nm == 'body' else np.zeros(len(pos), bool); l = c @ [.3, .59, .11]; isk = (l > 78) & (c[:, 0] > c[:, 2] * 1.08) & ((pos[:, 1] < -.38) & (np.abs(pos[:, 0]) > .4) if nm == 'body' else True)
        if nm == 'body': isk |= (l > 78) & (c[:, 0] > c[:, 2] * 1.12) & (pos[:, 1] > .0) & (np.hypot(pos[:, 0], pos[:, 2]) < .09)
        o = grade(c, isk, nm); o[hid] = np.array([31, 27, 32.]) if teng else np.array([34, 30, 33.]); hn[hid] = nn_[hid]; ro = np.clip(rm[:, 1] / 255, .35, .95); ro[isk] = .7; ro[hid] = .8; me = np.where((rm[:, 2] / 255 > .5) & (l > 60) & ~isk, rm[:, 2] / 255, 0)
        mt = len(g_['materials']); parts.append(dict(nm=nm, P=P, N=Nn, U=uv, T=ti, W=w_[vm], S=S, yx=(yy, xx), C=o, R=ro, M=me, hn=hn, tr=tr_, sn=nn_))
    for p in parts:
        S = p['S']; ti = p['T']; Pp, Up = p['P'], p['U']; a1, a2 = Pp[ti[:, 1]] - Pp[ti[:, 0]], Pp[ti[:, 2]] - Pp[ti[:, 0]]; v1, v2 = Up[ti[:, 1]] - Up[ti[:, 0]], Up[ti[:, 2]] - Up[ti[:, 0]]; d_ = v1[:, :1] * v2[:, 1:] - v2[:, :1] * v1[:, 1:]; d_[np.abs(d_) < 1e-14] = 1e-14; tx, bx = ((a1 * v2[:, 1:] - a2 * v1[:, 1:]) / d_)[p['tr']], ((a2 * v1[:, :1] - a1 * v2[:, :1]) / d_)[p['tr']]; n = p['sn']; tx = nrm(tx - n * (tx * n).sum(1, keepdims=True)); bx = nrm(bx - n * (bx * n).sum(1, keepdims=True)); loc = np.stack([(p['hn'] * tx).sum(1), -(p['hn'] * bx).sum(1), np.maximum((p['hn'] * n).sum(1), .25)], 1); loc[:, :2] *= .8; loc = nrm(loc)
        def img(vals, bg):
            I = np.zeros((S, S, 3), np.float32); M = np.zeros((S, S), np.uint8); I[p['yx']] = vals; M[p['yx']] = 1
            for _ in range(6): b_ = cv2.blur(I * M[..., None], (3, 3)); c_ = cv2.blur(M.astype(np.float32), (3, 3)); g2 = (c_ > 0) & (M == 0); I[g2] = b_[g2] / c_[g2][:, None]; M[g2] = 1
            I[M == 0] = bg; return np.clip(I, 0, 255).astype(np.uint8)
        a = img(p['C'], (30, 27, 31)); t3 = [e.addpic(x_[..., ::-1], ql) for x_, ql in ((a, 93), (img((loc * .5 + .5) * 255, (128, 128, 255)), 88), (img(np.stack([p['R'] * 0 + 255, p['R'] * 255, p['M'] * 255], 1), (255, 180, 0)), 82))]
        g_['materials'].append(dict(name='CW_New_' + p['nm'], doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=t3[0]), metallicRoughnessTexture=dict(index=t3[2]), metallicFactor=1), normalTexture=dict(index=t3[1])))
        jt = np.argsort(-p['W'], 1)[:, :4]; w = np.take_along_axis(p['W'], jt, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); P, N = (twist(p['P'], p['N']) if p['nm'] == 'body' else (p['P'], p['N'])); o = dict(q0); o.update(P=P @ B + H, N=N @ B, U=p['U'], T=p['T'], J=jt, W=w, mat=len(g_['materials']) - 1); e.parts.append(o)
    pic = sheet(who); cv2.imwrite('/tmp/sheet_%s.jpg' % who, np.clip(pic, 0, 255).astype(np.uint8)[..., ::-1]); t_ = e.addpic(np.clip(pic, 0, 255).astype(np.uint8)[..., ::-1], 95); g_['materials'].append(dict(name='CW_FaceSheet', doubleSided=False, pbrMetallicRoughness=dict(baseColorTexture=dict(index=t_), metallicFactor=0, roughnessFactor=.75)))
    ft = hT[face]; u_, ti_ = np.unique(ft, return_inverse=True); fv = hV[u_]; fnn = vnorm(hV, hT)[u_]; w = Wh[u_]; jt = np.argsort(-w, 1)[:, :4]; w = np.take_along_axis(w, jt, 1); w /= w.sum(1, keepdims=True); o = dict(q0); o.update(P=fv @ B + H, N=fnn @ B, U=np.c_[(fv[:, 0] + .1) / .2, (.23 - fv[:, 1]) / .2], T=ti_.reshape(-1, 3), J=jt, W=w, mat=len(g_['materials']) - 1); e.parts.append(o)
    e.save('/home/claude/calamity-war/.devtest/m/%s_new.glb' % who)
