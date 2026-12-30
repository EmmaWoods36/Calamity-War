"""ChatGPT Astra's hair (pack V15, Dec 30 2026) on OUR current model: her skeleton with the new hair joints and her hair pieces; body, clothes, face and expressions stay the live ones.
astra_hair.py who astra.glb live.glb out.glb"""
import sys, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
who, new, live, dst = sys.argv[1:5]; N, L = Ed(new), Ed(live); nn, ln = (lambda q: N.j['materials'][q['mat']].get('name') or ''), (lambda q: L.j['materials'][q['mat']].get('name') or '')
HAIR = dict(shinichi=(lambda q: nn(q) == 'CW_New_hair', lambda q: ln(q) in ('CW_New_hair', 'CW_New_hair_n')), tenganisha=(lambda q: nn(q) == 'CW_New_hair', lambda q: ln(q) == 'CW_New_hair'), vasta=(lambda q: nn(q) == 'CW_Hair', lambda q: ln(q).startswith('CW_Hair')),
  baburu=(lambda q: nn(q) in ('CW_Hair', 'CW_Temple'), lambda q: ln(q) == 'CW_Hair'), nikki=(lambda q: nn(q) in ('body', 'CW_HairBack'), lambda q: ln(q) in ('body', 'CW_HairBack')), pierre=(lambda q: nn(q) != 'CW_Face', lambda q: ln(q) != 'CW_Face'), rose=(lambda q: nn(q) != 'CW_Face' and not q['K'], lambda q: ln(q) != 'CW_Face' and not q['K']),
  diastre=(lambda q: nn(q) != 'CW_Face' and not q['K'], lambda q: ln(q) != 'CW_Face' and not q['K']), esther=(lambda q: nn(q) != 'CW_Face', lambda q: ln(q) != 'CW_Face'))[who]
hair = [q for q in N.parts if HAIR[0](q)]; keep = [q for q in L.parts if not HAIR[1](q)]; at = {k: i for i, k in enumerate(N.jn)}; M = {}
for q in keep:
    if q['J'] is not None:
        used = np.unique(q['J'][q['W'] > 0]); miss = [L.jn[k] for k in used if L.jn[k] not in at]
        for k in used:   # a joint that only our model has: the old hair's joints hand over to the head, anything else is carried across
            if L.jn[k] in at: continue
            if 'Hair' in L.jn[k]: at[L.jn[k]] = at['Head']; continue
            raise SystemExit('missing joint ' + L.jn[k])
        if miss: print('  old hair joints given to the head on', ln(q), len(set(miss)))
        q['J'] = np.array([at.get(k, 0) for k in L.jn])[q['J']] * (q['W'] > 0)
    if q['mat'] not in M: M[q['mat']] = N.takemat(L, q['mat'])
    q['mat'] = M[q['mat']]; q['node'] = None; q['mesh'] = None
print(who, 'hair', [(nn(q), len(q['T'])) for q in hair], 'ours', [(N.j['materials'][q['mat']].get('name'), len(q['T'])) for q in keep]); N.parts = hair + keep; N.save(dst)
