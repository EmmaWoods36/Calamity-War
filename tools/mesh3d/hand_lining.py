"""Hands that are only a shell (no palm, open fingers): a closed core just inside each bone of the hand, in the hand's own skin colour. Nothing of the model is changed.
hand_lining.py file.glb"""
import sys, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from sleeve_lining import keep_tags; from scipy.spatial import ConvexHull
def run(path, shrink=.93):
    old = open(path, 'rb').read(); e = Ed(path); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; P_, N_, T_, J_, off, skin = [], [], [], [], 0, []
    for s in ('Left', 'Right'):
        for k in sorted(e.under(s + 'Hand')):
            A = e.W[k][:3, 3]; kids = [c for c in range(len(e.joints)) if e.pj(c) == k]; hand = e.jn[k] == s + 'Hand'; ends = [e.W[c][:3, 3] for c in kids] or [A + (A - e.W[e.pj(k)][:3, 3]) * .8]; pts = []
            for q in e.parts:
                if q['J'] is None or e.j['materials'][q['mat']]['name'] == 'CW_SleeveLining': continue
                w = (q['W'] * (q['J'] == k)).sum(1); on = w > .5
                if hand: on |= e.share(q, e.under(s + 'Hand')) > .75
                X = q['P'][on]
                if not len(X): continue
                d = np.min([np.linalg.norm(X - (A + np.clip(((X - A) @ (E - A)) / ((E - A) @ (E - A) + 1e-12), 0, 1)[:, None] * (E - A)), axis=1) for E in ends], 0); near = d < (2.9 if hand else 1.35) * cm
                if hand: K = np.mean([E for E, c in zip(ends, kids) if 'Thumb' not in e.jn[c]], 0); t = (X - A) @ (K - A) / ((K - A) @ (K - A)); near &= (t > -.12) & (t < 1.08)
                pts.append(X[near]); pic = e.pic(q['mat'])
                if pic is not None and q['U'] is not None: u = q['U'][on][near] % 1; c = pic[np.minimum((u[:, 1] * pic.shape[0]).astype(int), pic.shape[0] - 1), np.minimum((u[:, 0] * pic.shape[1]).astype(int), pic.shape[1] - 1)].astype(float); skin.append(c[(c[:, 2] - c[:, 0] > 45) & (c[:, 2] > 110)])
            X = np.concatenate(pts) if pts else np.zeros((0, 3))
            if not hand:   # a finger always has a core, even where the shell is nearly gone
                E = ends[0]; d = (E - A) / np.linalg.norm(E - A); u = np.cross(d, e.fwd + .1 * e.rt); u /= np.linalg.norm(u); v = np.cross(d, u); a = np.linspace(0, 6.28, 9)[:-1]; o = (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * .68 * cm; X = np.vstack([X, A + o, E + o * .88, [E + d * .35 * cm]])
            if hand:   # reach into the cuff
                f = e.W[e.k(s + 'ForeArm')][:3, 3]; d = (A - f) / np.linalg.norm(A - f); u = np.cross(d, e.fwd); u /= np.linalg.norm(u); v = np.cross(d, u); X = np.vstack([X, [A - d * 1.6 * cm + (u * np.cos(a) + v * np.sin(a)) * 2.3 * cm for a in np.linspace(0, 6.28, 12)[:-1]]])
            h = ConvexHull(X); c = X[h.vertices].mean(0); V = c + (X - c) * (shrink - .07 if hand else shrink); t = h.simplices.copy(); n = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]); fl = (n * h.equations[:, :3]).sum(1) < 0; t[fl] = t[fl][:, ::-1]
            nn = np.zeros_like(V); np.add.at(nn, t.ravel(), np.repeat(h.equations[:, :3], 3, 0)); u_, iv = np.unique(t, return_inverse=True); P_.append(V[u_]); nn = nn[u_]; N_.append(nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)); T_.append(iv.reshape(-1, 3) + off); J_ += [k] * len(u_); off += len(u_)
    c = np.median(np.concatenate(skin), 0)[::-1] / 255; c = c * .87; lin = (c ** 2.2).tolist(); print('skin', (c * 255).round(), 'points', off); J = np.zeros((off, 4), int); J[:, 0] = J_; W = np.zeros((off, 4)); W[:, 0] = 1
    e.j['materials'].append(dict(name='CW_HandLining', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=lin + [1], metallicFactor=0, roughnessFactor=.7), emissiveFactor=lin))
    e.parts.append(dict(P=np.concatenate(P_), N=np.concatenate(N_), T=np.concatenate(T_), U=None, G=None, C=None, J=J, W=W, K=[], names=None, mat=len(e.j['materials']) - 1, node=None, name='CW_HandLining', skin=0)); e.save(path); keep_tags(old, path)
if __name__ == '__main__': run(sys.argv[1])
