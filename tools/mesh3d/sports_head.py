"""Baburu's own head (the one Amber made: face, hair, hoops, expressions, hair joints) on her Sports body. sports_head.py [up cm] [forward cm] [scale]"""
import sys, json, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from sleeve_lining import keep_tags
A = 'assets/models3d/baburu/'; SRC = sys.argv[4] if len(sys.argv) > 4 else '/home/claude/bk/lids/baburu_sports.glb'; up, fw, sc = [float(x) for x in (sys.argv[1:4] + ['0', '0', '1'][len(sys.argv[1:4]):])]
old = open(SRC, 'rb').read(); S = Ed(SRC); N = Ed(A + 'baburu_new.glb'); nm = lambda e, q: e.j['materials'][q['mat']]['name']; cs, cn = [(e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170 for e in (S, N)]; bs, bn = [np.stack([e.rt, e.up, e.fwd]) for e in (S, N)]
R = bs.T @ bn * (cs / cn) * sc; t = S.pos('Head') + (S.up * up + S.fwd * fw) * cs - R @ N.pos('Head'); M = np.eye(4); M[:3, :3] = R; M[:3, 3] = t; Rn = bs.T @ bn
S.parts = [q for q in S.parts if nm(S, q) not in ('CW_Head', 'CW_Face')]
for q in S.parts:   # what is left of the old hair on the shoulders
    im = S.pic(q['mat']); u = q['U'][q['T']] % 1; w = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]], float); w /= w.sum(1, keepdims=True); uu = np.einsum('kj,njc->nkc', w, u); c = im[np.minimum((uu[..., 1] * im.shape[0]).astype(int), im.shape[0] - 1), np.minimum((uu[..., 0] * im.shape[1]).astype(int), im.shape[1] - 1)].astype(float).mean(1); P = ((q['P'][q['T']].mean(1)) - S.pos('Head')) @ bs.T / cs
    bad = (P[:, 1] > -24) & (c[:, 1] > c[:, 2] + 3) & (c[:, 1] > c[:, 0] + 2) & (c.max(1) < 120); print('old hair scraps', bad.sum()); q['T'] = q['T'][~bad]
# the old hair joints step aside, hers come with the head
for k, x in enumerate(S.jn):
    if 'Hair' in x: S.nodes[S.joints[k]]['name'] = 'old_' + x.replace('SM_Hair_', ''); S.nodes[S.joints[k]].pop('extras', None); S.jn[k] = 'old_' + x
mp = {}; head = N.under('Head')
for k in range(len(N.jn)):
    x = N.jn[k]
    if k in head and x != 'Head' and 'Hair' in x: W = M @ N.W[k]; W[:3, :3] /= np.linalg.norm(W[:3, :3], axis=0); W[:3, :3] *= np.linalg.norm(S.W[S.k('Head')][:3, :3], axis=0); mp[k] = (x, W)
idx = {}
def add(k):
    if k in idx: return idx[k]
    p = N.pj(k); par = add(p) if p in mp else S.k('Head'); S.addjoint(mp[k][0], mp[k][1], par); i = len(S.joints) - 1; S.setlocal(i); ex = N.nodes[N.joints[k]].get('extras'); ex and S.nodes[S.joints[i]].__setitem__('extras', ex); idx[k] = i; return i
for k in mp: add(k)
to = np.array([idx[k] if k in idx else S.k('Head') if k in head else S.k(N.jn[k]) if N.jn[k] in ('Neck',) else S.k('Spine2') for k in range(len(N.jn))]); mats = {}
for q in N.parts:
    n = nm(N, q)
    if n in ('CW_Thigh', 'CW_Wrist', 'CW_Hands'): continue
    q = {**q, 'K': [(p.copy(), None if v is None else v.copy()) for p, v in q['K']]}; T = q['T']
    if n == 'CW_Body': h = N.share(q, head); nk = (q['W'] * (q['J'] == N.k('Neck'))).sum(1); T = T[((h + nk)[T] > .55).all(1)]; c = (q['P'][T] - N.pos('Head')) @ bn.T / cn; ax = (N.pos('Neck') - N.pos('Head')) @ bn.T / cn; low = c[..., 1].min(1) < -2.5; T = T[~low | ((c[..., 1].min(1) > -10.5) & (np.hypot(c[..., 0], c[..., 2] - ax[2] * .6).max(1) < 7.2))]; print('head skin', len(T)); q['K'] = []
    if q['mat'] not in mats: mats[q['mat']] = S.takemat(N, q['mat'], n)
    q.update(T=T.copy(), P=q['P'] @ R.T + t, N=None if q['N'] is None else q['N'] @ Rn.T, K=[(p @ R.T, None if v is None else v @ Rn.T) for p, v in q['K']], J=to[q['J']], mat=mats[q['mat']], node=None, G=None, skin=0, name=n if n != 'CW_FaceSheet' and n != 'CW_Face' or not q['K'] else 'CW_Keys'); S.tidy(q); S.parts.append(q)
S.save(A + 'baburu_sports.glb'); keep_tags(old, A + 'baburu_sports.glb')
