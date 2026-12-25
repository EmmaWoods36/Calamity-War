#!/usr/bin/env python3
"""One clean face per character, the same on every version of them (Amber, Dec 24 2026: "these characters should have the same face across their fighter versions and their sports
versions"; "put in the shape keys"). A smooth face surface with a grid that follows the eyelids and the mouth is laid over the head's own front, Aaron's lines are painted on it at
about 300 px an iris distance, the old smeared features are tucked behind it, and it carries six shape keys that engine3d/faceRig.js already knows: eyeBlink, jawOpen, smile, angry,
pain, surprised.     make_face.py <job>|all      (originals in /home/claude/bk/faces, results in assets/models3d)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *; from face_traces import T as TR, SEM
import re
BK = '/home/claude/bk/faces/'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/models3d/')
# where each head's face is, in its own 900 px front view: middle, iris height, iris distance, chin; skin: a spot of clean cheek is taken from the model
JOBS = {
 'semuda': ('semuda', 'semuda/semuda_loose_connected_arms_adult_cloth_v2', 440, 562, 110, 833, dict(flat=1, ell=.97, nb=1.05, lip=((92, 36, 28), (146, 66, 50), (206, 122, 102)), flecks=1)),
 'semuda_ponytail': ('semuda', 'semuda/semuda_ponytail', 417, 546, 105, 826, dict(flat=1.0, nb=1.16, hair=((118, 23, 64), (112, 27, 52)), lip=((72, 14, 34), (116, 34, 52), (170, 84, 92)), lash=.015)),
 'semuda_sports': ('semuda', 'semuda/semuda_sports_36_canon_palette_v1', 440, 500, 104, 793, dict(map=757, nb=1.06, hair=((88, 16, 37), (104, 25, 48)), lip=((92, 36, 28), (146, 66, 50), (206, 122, 102)), flecks=1)),
 'machai': ('machai', 'machai/machai', 439, 566, 95, 820, dict(ell=.93, jaw=.90)), 'machai_locs': ('machai', 'machai/machai_locs', 439, 566, 95, 820, dict(ell=.93, jaw=.90)), 'machai_sports': ('machai', 'machai/machai_sports', 436, 512, 78, 729, {}),   # machai_sports is then replaced by swap_head.py: the fighter's whole head

 'roger': ('roger', 'roger/roger', 436, 566, 95, 857, {}), 'roger_sports': ('roger', 'roger/roger_sports', 437, 590, 97, 855, {}),
 'shinichi': ('shinichi', 'shinichi/shinichi', 436, 648, 86, 872, dict(clean=1)), 'shinichi_sports': ('shinichi', 'shinichi/shinichi_sports', 440, 560, 97, 786, dict(clean=1, map=768, chinflat=1)),
 'nox': ('nox', 'nox_aries/nox_aries', 441, 495, 91, 747, dict(clean=1, lock=.3, chinflat=1, chip=1)), 'awar': ('awar', 'awar_aries/awar_aries', 439, 489, 89, 744, dict(clean=1, chinflat=1)), 'seccla': ('seccla', 'seccla_aries/seccla_aries', 439, 584, 98, 842, dict(clean=1)),
 'rai': ('rai', 'rai/rai', 438, 542, 134, 865, dict(top=.98)), 'rai_locs': ('rai', 'rai/rai_locs', 438, 542, 134, 865, dict(top=.98)), 'rai_sports': ('rai', 'rai/rai_sports', 435, 475, 140, 843, dict(top=.98)),
 'shanti': ('shanti', 'shanti/shanti', 427, 565, 130, 862, {}), 'shanti_locs': ('shanti', 'shanti/shanti_locs', 427, 565, 130, 862, {}), 'shanti_sports': ('shanti', 'shanti/shanti_sports', 437, 510, 128, 793, {}), 'shanti_sports_locs': ('shanti', 'shanti/shanti_sports_locs', 437, 510, 128, 793, {}),
 'michelle': ('michelle', 'michelle/michelle', 438, 588, 124, 880, {}), 'michelle_locs': ('michelle', 'michelle/michelle_locs', 438, 588, 124, 880, {}),
 'nikki': ('nikki', 'nikki/nikki', 438, 505, 118, 785, dict(dn=.11023)), 'nikki_sports': ('nikki', 'nikki/nikki_sports', 437, 505, 130, 790, {}),
 'mani': ('mani', 'mani/mani', 430, 510, 174, 882, {}), 'mani_locs': ('mani', 'mani/mani_locs', 430, 510, 174, 882, {}),
 'mahje': ('mahje', 'mahje/mahje', 430, 455, 166, 830, {}), 'mahje_locs': ('mahje', 'mahje/mahje_locs', 430, 455, 166, 830, {}), 'mahje_sports': ('mahje', 'mahje/mahje_sports', 438, 455, 172, 800, {}),
 'esther': ('esther', 'esther/esther', 440, 472, 103, 750, dict(dn=.10334)), 'esther_sports': ('esther', 'esther/esther_sports', 438, 517, 113, 803, {}),
 'yuta': ('yuta', 'yuta/yuta', 438, 420, 180, 805, dict(soft=.2)), 'yuta_sports': ('yuta', 'yuta/yuta_sports', 437, 450, 176, 826, dict(soft=.2)),
 'rikku': ('rikku', 'rikku/rikku', 440, 478, 146, 795, {}), 'rikku_locs': ('rikku', 'rikku/rikku_locs', 440, 478, 146, 795, {}), 'rikku_sports': ('rikku', 'rikku/rikku_sports', 437, 535, 146, 855, {}),
 'daisuke': ('daisuke', 'daisuke/daisuke', 443, 545, 134, 842, {}), 'daisuke_sports': ('daisuke', 'daisuke/daisuke_sports', 438, 445, 132, 762, {}), 'baburu': ('baburu', 'baburu/baburu', 433, 565, 114, 865, {}), 'baburu_sports': ('baburu', 'baburu/baburu_sports', 438, 475, 108, 785, {}),
 'akila': ('akila', 'akila/akila', 443, 405, 197, 819, dict(top=1.3)), 'akila_sports': ('akila', 'akila/akila_sports', 442, 390, 187, 780, dict(top=1.27)), 'diego': ('diego', 'diego/diego', 436, 532, 126, 812, dict(dn=.06889)), 'diego_sports': ('diego', 'diego/diego_sports', 443, 490, 140, 817, {}),
 'pierre': ('pierre', 'pierre/pierre', 441, 587, 92, 850, {}), 'pierre_sports': ('pierre', 'pierre/pierre_sports', 441, 455, 108, 755, {}),
 'adrian': ('adrian', 'adrian/adrian', 432, 565, 100, 805, dict(dn=.06889)), 'adrian_locs': ('adrian', 'adrian/adrian_locs', 432, 565, 100, 805, dict(dn=.06889)), 'adrian_sports': ('adrian', 'adrian/adrian_sports', 435, 522, 103, 775, {}) }
SAME = {'rai_sports': 'rai/rai', 'shanti_sports': 'shanti/shanti', 'shanti_sports_locs': 'shanti/shanti', 'nikki_sports': 'nikki/nikki', 'mahje_sports': 'mahje/mahje', 'esther_sports': 'esther/esther', 'yuta_sports': 'yuta/yuta', 'rikku_sports': 'rikku/rikku', 'daisuke_sports': 'daisuke/daisuke', 'baburu_sports': 'baburu/baburu', 'akila_sports': 'akila/akila', 'diego_sports': 'diego/diego', 'pierre_sports': 'pierre/pierre', 'adrian_sports': 'adrian/adrian_locs'}   # Sports skin follows the fighter's
HAIR = {'shanti': (120, 14, 70), 'michelle': (48, 92, 44), 'nikki': (62, 20, 30), 'mani': (10, 104, 104), 'esther': (104, 28, 34), 'yuta': (190, 188, 192), 'baburu': (42, 74, 40), 'diego': (78, 24, 112), 'semuda': (112, 27, 52), 'adrian': (80, 48, 86)}
HAIRTO = {'semuda_ponytail': 'semuda/semuda_loose_connected_arms_adult_cloth_v2', 'semuda_sports': 'semuda/semuda_loose_connected_arms_adult_cloth_v2', **{k: v for k, v in SAME.items() if v.split('/')[0] in HAIR and k != 'yuta_sports'}}   # hair that is not black
# from the manga (Amber, Dec 24 2026: "she needs to look like a baddie across the board", "Machai's eyes are too small", "make sure it matches what's in the manga"):
# eye = how much bigger than the small front-view art (x, y); smirk = lift of the mouth corners (viewer's right, left)
LOOK = {
 'semuda': dict(art=os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../docs/reference_pack_2026-12-07/semuda/closeup_aaron_clip.png'), own=1, lashes=5, shadow=((96, 22, 66), .62), blush=((150, 48, 48), .2), gloss=1, browk=(112, 42, 58), glow=.12, slit=1.6, irisbright=1),
 'machai': dict(nose3=(.24, .165, 1.05), eye=(1.2, 1.42), smirk=(.10, .03), col=((74, 40, 10), (196, 128, 34), (255, 212, 110)), glint=1, lidk=.86),
 'roger': dict(eye=(1.02, 1.12), smirk=(.10, .03), glint=0), 'shinichi': dict(fs=.085, calm=1, nose3=(.24, .135, 1.12), glint=0), 'nox': dict(nose3=(.25, .135, 1.27), eye=(1.06, 1.14), glint=0),
 'awar': dict(nose3=(.25, .15, 1.21), eye=(1.08, 1.2), col=((70, 6, 6), (196, 30, 22), (255, 120, 84)), glint=0), 'seccla': dict(nose3=(.25, .15, 1.27), eye=(1.08, 1.2), glint=0),
 'rai': dict(nose3=(.2, .15, .93), glint=1), 'shanti': dict(nose3=(.2, .135, .87), lashes=4, glint=1, gloss=1, browk=(44, 10, 34)), 'michelle': dict(nose3=(.2, .135, .86), glint=1), 'nikki': dict(nose3=(.2, .135, .87), lashes=2, glint=1, smirk=(.03, .03)),
 'mani': dict(nose3=(.18, .13, .8), glint=1, lashes=2, browk=(6, 60, 60)), 'mahje': dict(nose3=(.18, .13, .74), lashes=3, glint=1), 'esther': dict(nose3=(.21, .135, .9), lashes=4, glint=1, gloss=1), 'yuta': dict(nose3=(.18, .13, .78), glint=1), 'rikku': dict(nose3=(.18, .13, .82), lashes=2, glint=1),
 'daisuke': dict(nose3=(.2, .15, .98), glint=1), 'baburu': dict(nose3=(.22, .15, 1.05), lashes=4, glint=1, gloss=1), 'akila': dict(nose3=(.16, .16, .68), glint=1), 'diego': dict(nose3=(.2, .15, .88), glint=1), 'pierre': dict(nose3=(.25, .135, 1.2), glint=1), 'adrian': dict(fs=.13, calm=1, nose3=(.23, .15, .84), glint=1) }
# whose face everyone wears on both bodies (Amber, Dec 24 2026, from the before/after sheets): the other version takes this one's face shape and drawing, and keeps its own hair
DONOR = {'rai_locs': 'rai', 'rai_sports': 'rai', 'shanti': 'shanti_sports', 'shanti_locs': 'shanti_sports', 'shanti_sports_locs': 'shanti_sports', 'nikki': 'nikki_sports', 'mahje_locs': 'mahje', 'mahje_sports': 'mahje', 'esther': 'esther_sports',
 'adrian': 'adrian_sports', 'adrian_locs': 'adrian_sports', 'diego': 'diego_sports', 'yuta': 'yuta_sports', 'rikku_locs': 'rikku', 'rikku_sports': 'rikku', 'akila': 'akila_sports', 'daisuke_sports': 'daisuke', 'baburu_sports': 'baburu', 'semuda': 'semuda_ponytail', 'semuda_sports': 'semuda_ponytail', 'shinichi': 'shinichi_sports', 'machai_locs': 'machai', 'mani_locs': 'mani', 'michelle_locs': 'michelle'}
EAR = {'shanti': 1.03, 'shanti_locs': 1.03, 'adrian': .88, 'adrian_locs': .88, 'nikki': .94, 'esther': 1., 'diego': 1.03, 'yuta': 1.07, 'akila': 1.07, 'shinichi': 1.}   # how much wider the picked head is at the ears (measured, qa/hw.py)
BALD = {'rai', 'shanti', 'akila', 'rikku', 'adrian', 'mani', 'michelle'}   # no hair on the face itself: whatever sticks out there is old paint or brow
# their own sculpt, nose, mouth and skin shading stay; only eyes and brows are new (Amber, Dec 24 2026: "they don't look like people anymore... the eyes look better, but everything else")
REAL = {'rai', 'shanti', 'michelle', 'nikki', 'mani', 'mahje', 'esther', 'yuta', 'rikku', 'daisuke', 'baburu', 'akila', 'diego', 'pierre', 'adrian', 'shinichi', 'machai', 'nox', 'awar', 'seccla'}
MOUTH = {'rai': .61, 'shanti': .64, 'nikki': .62, 'mahje': .59, 'esther': .61, 'adrian': .60, 'diego': .63, 'yuta': .59, 'rikku': .65, 'akila': .60, 'daisuke': .61, 'baburu': .60, 'pierre': .67, 'shinichi': .67, 'machai': .59, 'mani': .66, 'michelle': .62, 'nox': .64, 'awar': .66, 'seccla': .65}   # height of the sculpted mouth between eyes (0) and chin (1)
NEW = {'rai', 'shanti', 'michelle', 'nikki', 'mani', 'mahje', 'esther', 'yuta', 'rikku', 'daisuke', 'baburu', 'akila', 'diego', 'pierre', 'adrian'}
CANON_SKIN = {'semuda': (145, 94, 64), 'shinichi': (232, 186, 158)}   # Semuda_Story_Loose_Locs_Front.png, the canon version
def looks(t, k):   # the traced drawing with the character's own eye size and mouth
    t = dict(t); cx, E = t['cx'], t['E']; c = np.array(t['iris'][:2], float); sx, sy = k.get('eye', (1, 1))
    def big(L): q = (np.array(L, float) - c) * [sx, sy] + c; u = (q[:, 0] - cx) / E; q[:, 0] = cx + E * np.where(u > 1.3, 1.3 + .4 * np.tanh((u - 1.3) / .4), u); return q
    for n in ('top', 'low', 'lid', 'under', 'fold'): t[n] = big(t[n]) if len(t[n]) else t[n]
    t['lidw'] = np.array(t['lidw'], float) * (1 + (sy - 1) * .5) * k.get('lidk', 1); t['iris'] = (*c, t['iris'][2] * (sx + sy) / 2 * 1.04); t['pupil'] = (*((np.array(t['pupil'][:2]) - c) * sy + c), t['pupil'][2] * (sx + sy) / 2)
    if 'wing' in k: L = t['lid']; t['lid'] = np.vstack([L[:-1], [[cx + E * k['wing'][0], t['ey'] + E * k['wing'][1]]]])
    b = np.array(t['brow'], float); b[:, 1] += E * k.get('browdrop', 0) * np.linspace(1, 0, len(b)) - (sy - 1) * .10 * E; t['brow'] = b; t['browh'] = np.array(t['browh'], float) * k.get('browthin', 1)
    if 'smirk' in k:
        m = np.array(t['mouth'], float); hw = (m[-1, 0] - m[0, 0]) / 2; mc = (m[-1, 0] + m[0, 0]) / 2; f = lambda L: (lambda q: np.c_[q[:, 0] + np.sign(q[:, 0] - mc) * np.abs((q[:, 0] - mc) / hw).clip(0, 1) ** 2 * E * .03, q[:, 1] - E * np.where(q[:, 0] > mc, k['smirk'][0], k['smirk'][1]) * np.abs((q[:, 0] - mc) / hw).clip(0, 1) ** 1.8])(np.array(L, float)); t['mouth'] = f(m)
        if 'lips' in t: t['lips'] = {a: f(v) for a, v in t['lips'].items()}
    for n in ('col', 'browc', 'glow'):
        if n in k: t[n] = k[n]
    return t
def chaik(L, n=4):
    L = np.array(L, float)
    for _ in range(n): a, b = L[:-1], L[1:]; m = np.empty((2 * len(a), 2)); m[::2] = .75 * a + .25 * b; m[1::2] = .25 * a + .75 * b; L = np.vstack([L[:1], m[1:-1], L[-1:]])
    return L
def resamp(L, n=90): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, L[:, 0]), np.interp(t, d, L[:, 1])], 1)
def ribbon(L0, wd, n=90):
    L = resamp(chaik(L0), n); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(L0, float), axis=0), axis=1))]; w = np.interp(np.linspace(0, d[-1], n), d, wd)[:, None]; g = np.gradient(L, axis=0); nn = np.stack([g[:, 1], -g[:, 0]], 1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); return np.vstack([L + nn * w / 2, (L - nn * w / 2)[::-1]])
bl = lambda im, s: cv2.GaussianBlur(im, (0, 0), max(s, .3))
def run(job):
    ch, path, cx, ey, E, chin, opt = JOBS[job]; lk = LOOK[ch]; t = looks(TR[ch], lk); g = Glb(BK + path.split('/')[1] + '.glb'); g.head = g.head - g.up * g.H * opt.get('dn', 0); j = g.j; assert not j.get('extensionsRequired'), j.get('extensionsRequired'); W = 900; view = g.view(W); dn = None
    if job in DONOR: dn = np.load(f'/tmp/shape_{DONOR[job]}.npz'); E0 = E; E = float(np.clip((chin - ey) / float(dn['cv']), .96 * E, 1.08 * E)); kv = float(dn['cv']) / ((chin - ey) / E); print('face of', DONOR[job], 'eye distance', round(E0), '->', round(E))
    if job in EAR:   # the whole head takes the picked head's proportions: jaw by its outline, ears and skull by their width. Hair moves along
        def outline(G_, a, b, e, c_):
            # half width of the skin itself, row by row, from the triangles (hair in front of the cheek no longer counts)
            Ci, zi, _ = G_.draw(900); sk_ = np.median(np.concatenate([Ci[int(b + .75 * e):int(b + 1.0 * e), int(a + q * .62 * e - 6):int(a + q * .62 * e + 6)].reshape(-1, 3) for q in (1, -1)]), 0).astype(float); h_ = c_ - b; vw = G_.view(900); d0 = np.median([zi[int(b + .5 * h_), int(a + q * h_)] for q in (-.24, -.2, .2, .24)]); fr = np.linspace(.45, .97, 14); X = []
            for mi_, pi_, P_, U_, T_, mt_ in G_.prims():
                bt_ = mt_.get('pbrMetallicRoughness', {}).get('baseColorTexture')
                if U_ is None or not bt_: continue
                tx_ = G_.img(G_.j['textures'][bt_['index']]['source']); uv_ = U_[T_].mean(1) % 1; cc_ = tx_[(uv_[:, 1] * tx_.shape[0]).astype(int).clip(0, tx_.shape[0] - 1), (uv_[:, 0] * tx_.shape[1]).astype(int).clip(0, tx_.shape[1] - 1)].astype(float); lr = np.log((cc_ + 6) / (sk_ + 6)); V_ = np.einsum('kc,ncd->nkd', np.random.default_rng(2).dirichlet((.6, .6, .6), 14), vw(P_)[T_]); ok = (np.ptp(lr, axis=1) < .45) & (np.abs(lr.mean(1)) < .8) & (V_[..., 2].mean(1) > d0 - .75 * h_) & (np.abs(V_[..., 0].mean(1) - a) < .85 * h_); X.append(V_[ok].reshape(-1, 3))
            X = np.vstack(X); o_ = []
            for q in fr:
                k_ = X[np.abs(X[:, 1] - b - q * h_) < .05 * h_]; l_, r_ = (np.percentile(np.abs(k_[k_[:, 0] < a, 0] - a), 96), np.percentile(k_[k_[:, 0] > a, 0] - a, 96)) if len(k_) > 12 and (k_[:, 0] < a).any() and (k_[:, 0] > a).any() else (np.nan, np.nan); o_.append((l_ + r_) / 2 / h_)
            o_ = np.array(o_); print('outline', np.round(o_, 2))
            return fr, np.array(o_)
        v_ = JOBS[DONOR[job]]; g2 = Glb(BK + v_[1].split('/')[1] + '.glb'); g2.head = g2.head - g2.up * g2.H * v_[6].get('dn', 0); fr, o1 = outline(g, cx, ey, E0, chin); _, o2 = outline(g2, *v_[2:6]); q_ = o2 / np.maximum(o1, .05); ok_ = np.isfinite(q_) & (q_ > .7) & (q_ < 1.35); rj = np.full(14, float(EAR[job])) if ch in ('nikki', 'esther') or ok_.sum() < 5 else np.clip(np.polyval(np.polyfit(fr[ok_], q_[ok_], 1), fr), .87, 1.13); print('jaw', np.round(rj, 2), 'ears', EAR[job]); Hh = chin - ey; hj_ = [q for q, n_ in enumerate(g.jn) if re.search(r'head|SM_Hair|ScalpBind', n_, 2)]
        for m_ in j['meshes']:
            for p_ in m_['primitives']:
                a_ = p_['attributes']; ac_ = j['accessors'][a_['POSITION']]; bv_ = j['bufferViews'][ac_['bufferView']]; st = bv_.get('byteStride', 0) or 12; arr = np.ndarray((ac_['count'], 3), np.float32, g.B, bv_.get('byteOffset', 0) + ac_.get('byteOffset', 0), (st, 4)); Jq, Wq = g.acc(a_['JOINTS_0']), g.acc(a_['WEIGHTS_0']).astype(float); hw_ = (Wq * np.isin(Jq, hj_)).sum(1) / np.maximum(Wq.sum(1), 1e-9); S_ = view(arr.astype(float)); f_ = (S_[:, 1] - ey) / Hh; ra_ = np.interp(f_, np.r_[-.6, .1, fr, 1.12], np.r_[EAR[job], EAR[job], rj, rj[-1]]); ra_ = 1 + (ra_ - 1) * np.clip((1.45 - f_) / .3, 0, 1) * hw_; ox = S_[:, 0] - cx; dx_ = np.sign(ox) * np.minimum(np.abs(ox), 1.1 * Hh) * (ra_ - 1); arr += ((dx_ / (900 / (g.H * .62)))[:, None] * g.rt).astype(np.float32); ac_['min'], ac_['max'] = arr.min(0).tolist(), arr.max(0).tolist()
    r = float(dn['r']) / kv if dn is not None else (opt.get('map', chin) - ey) / E / ((t['chin'] - t['ey']) / t['E'])
    # art -> units of the iris distance (u, v) -> head view. Eyes keep the drawing's exact shape; the lower face is stretched to this head's chin
    sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); vy = lambda v: np.asarray(v, float) * (1 + (r - 1) * sm((np.asarray(v, float) - .3) / .9)); un = lambda L: (np.array(L, float) - [t['cx'], t['ey']]) / t['E']; to = lambda q: np.stack([cx + q[..., 0] * E, ey + vy(q[..., 1]) * E], -1)
    # ---- the head's own skin: which triangles are skin, how deep they lie, their colour and shading direction
    g.ov = {}; grab = lambda: np.concatenate([C0[int(ey + .75 * E):int(ey + 1.1 * E), int(cx + s * .62 * E - 8):int(cx + s * .62 * E + 8)].reshape(-1, 3) for s in (1, -1)]).astype(float)
    if ch in CANON_SKIN:
        C0, _, _ = g.draw(W); s0 = np.median(grab(), 0); tg = np.array(CANON_SKIN[ch][::-1], float); ra = lambda c: np.stack([np.log((c[..., 2] + 4) / (c[..., 1] + 4)), np.log((c[..., 0] + 4) / (c[..., 1] + 4))], -1); r0 = ra(s0)
        for bi in {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}:
            if np.abs(tg / s0 - 1).max() < .06: break
            if job == 'shinichi_sports': g.ov[bi] = tone(g.img(bi), list(bare(g)), s0, tg); continue
            tx = g.img(bi).astype(np.float32); d2 = ((ra(tx) - r0) * [1, 1]) ** 2; w = np.exp(-(d2.sum(-1) / opt.get('skw', .2) ** 2) ** 1.5) * np.clip((tx.max(-1) - 18) / 30, 0, 1); w = bl(w.astype(np.float32), 1.2)[..., None]; g.ov[bi] = np.clip(tx * (1 - w) + tx * (tg / s0) * w, 0, 255).astype(np.uint8); print('skin repainted, image', bi, 'share', round(float((w > .5).mean()), 3), s0[::-1], '->', tg[::-1])
    if job in SAME:
        q = next(v for v in JOBS.values() if v[1] == SAME[job]); f_ = Glb(BK + SAME[job].split('/')[1] + '.glb'); f_.head = f_.head - f_.up * f_.H * q[6].get('dn', 0); Cf, _, _ = f_.draw(W); pick = lambda C, a, b, e: np.median(np.concatenate([C[int(b + .6 * e):int(b + .95 * e), int(a + s * .62 * e - 8):int(a + s * .62 * e + 8)].reshape(-1, 3) for s in (1, -1)]), 0).astype(float)
        C0, _, _ = g.draw(W); s0, tg = pick(C0, cx, ey, E), pick(Cf, q[2], q[3], q[4]); print('Sports skin', s0[::-1], '->', tg[::-1])
        if np.abs(tg / s0 - 1).max() > .04:
            UB = list(bare(g))
            for bi in {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}: g.ov[bi] = tone(g.img(bi), UB, s0, tg)
    if 'hair' in opt:
        hs, ht = np.array(opt['hair'][0][::-1], float), np.array(opt['hair'][1][::-1], float)
        for bi in {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}: tx = g.img(bi).astype(np.float32); w = np.clip((tx[..., 2] / (tx[..., 1] + 3) - 1.7) / .5, 0, 1) * np.clip((tx[..., 0] / (tx[..., 1] + 3) - 1.0) / .25, 0, 1); w = bl(w.astype(np.float32), 1)[..., None]; g.ov[bi] = np.clip(tx * (1 - w) + tx * (ht / hs) * w, 0, 255).astype(np.uint8); print('hair matched', bi, round(float((w > .5).mean()), 3))
    if job in HAIRTO:
        hc = np.array(HAIR[ch][::-1], float); q = next(v for v in JOBS.values() if v[1] == HAIRTO[job]); f_ = Glb(BK + HAIRTO[job].split('/')[1] + '.glb'); f_.head = f_.head - f_.up * f_.H * q[6].get('dn', 0); lb = lambda c: cv2.cvtColor(np.clip(c, 0, 255).astype(np.uint8).reshape(1, -1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(float); hL = lb(hc)[0]
        ah = (hL[1:] - 128) / np.hypot(*(hL[1:] - 128)); tol = .30 if ch in ('esther', 'nikki') else .36
        def keyed(q):   # pixels that really have the hair's hue: jerseys, gold and skin are left alone
            L_ = lb(q); c_ = np.hypot(L_[:, 1] - 128, L_[:, 2] - 128); return (np.hypot((L_[:, 1] - 128) / np.maximum(c_, 1) - ah[0], (L_[:, 2] - 128) / np.maximum(c_, 1) - ah[1]) < tol) & (c_ > 4)
        def hairset(m, a, b, e):   # hair colour as it lies on the triangles round the head
            v_ = m.view(900); sk_ = lb(np.median(m.draw(900)[0][int(b + .75 * e):int(b + 1.1 * e), int(a + .62 * e - 8):int(a + .62 * e + 8)].reshape(-1, 3), 0))[0]; out = []
            for mi, pi, P, U, T, mat in m.prims():
                bt = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
                if U is None or not bt or mat.get('name') == 'CW_Face': continue
                bi = m.j['textures'][bt['index']]['source']; tx = m.img(bi); hh, ww = tx.shape[:2]; cc = v_(P)[T].mean(1); near_ = (np.abs(cc[:, 0] - a) < 6 * e) & (cc[:, 1] < b + (7 if ch == 'semuda' else 5) * e); bc = np.random.default_rng(1).dirichlet((1, 1, 1), 8); uv = np.einsum('kc,ncd->nkd', bc, U[T]) % 1; px_ = tx[(uv[..., 1] * hh).astype(int).clip(0, hh - 1), (uv[..., 0] * ww).astype(int).clip(0, ww - 1)]; L = lb(np.median(px_, 1)); ch_ = np.hypot(L[:, 1] - 128, L[:, 2] - 128); hu = np.hypot((L[:, 1] - 128) / np.maximum(ch_, 1) - (hL[1] - 128) / np.hypot(*(hL[1:] - 128)), (L[:, 2] - 128) / np.maximum(ch_, 1) - (hL[2] - 128) / np.hypot(*(hL[1:] - 128)))
                ok_ = near_ & (hu < tol + .1) & (ch_ > 5) & (np.hypot(L[:, 1] - sk_[1], L[:, 2] - sk_[2]) > 9); out.append((bi, U, T[ok_], px_[ok_].reshape(-1, 3)))
            return out
        A_, B_ = hairset(g, cx, ey, E), hairset(f_, *q[2:5]); sa, sb = np.vstack([a[3] for a in A_]), np.vstack([b[3] for b in B_]); sa, sb = sa[keyed(sa)], sb[keyed(sb)]; qs = np.linspace(0, 100, 41); print('hair', len(sa) // 8, len(sb) // 8, np.median(sa, 0)[::-1], '->', np.median(sb, 0)[::-1])
        for bi in {a[0] for a in A_}:
            tx = g.img(bi).copy(); hh, ww = tx.shape[:2]; mk = np.zeros((hh, ww), np.uint8); [cv2.fillConvexPoly(mk, np.round(a[1][t_] * [ww, hh]).astype(np.int32), 1) for a in A_ if a[0] == bi for t_ in a[2]]; mk = cv2.dilate(mk, np.ones((3, 3), np.uint8)) > 0; mk[mk] = keyed(tx[mk]); lum = tx[mk].astype(float) @ [.114, .587, .299]; la, lb_ = np.percentile(sa.astype(float) @ [.114, .587, .299], qs), np.percentile(sb.astype(float) @ [.114, .587, .299], qs); L2 = np.interp(lum, la + np.arange(41) * 1e-6, lb_); o_ = np.argsort(sb.astype(float) @ [.114, .587, .299]); ref = np.array([sb[o_[max(0, int(len(o_) * a / 40) - 200):int(len(o_) * a / 40) + 200]].mean(0) for a in range(41)]); tx[mk] = np.clip(np.stack([np.interp(L2, lb_ + np.arange(41) * 1e-6, ref[:, c_]) for c_ in range(3)], 1), 0, 255).astype(np.uint8); g.ov[bi] = tx
    prims = list(g.prims()); C0, _, _ = g.draw(W); ck = np.concatenate([C0[int(ey + .75 * E):int(ey + 1.1 * E), int(cx + s * .62 * E - 8):int(cx + s * .62 * E + 8)].reshape(-1, 3) for s in (1, -1)]).astype(float); skin = np.median(ck, 0); print('==', job, 'skin', skin[::-1], 'stretch', round(r, 3)); ls = lambda c: cv2.cvtColor(np.clip(c, 0, 255).astype(np.uint8).reshape(1, -1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(float); Ls = ls(skin)[0]
    zb = np.full((W, W), -1e9, np.float32); col = np.zeros((W, W, 3), np.float32); nrm = np.zeros((W, W, 3), np.float32); info = []; x0, x1, y0, y1 = cx - 1.9 * E, cx + 1.9 * E, ey - 1.7 * E, chin + .5 * E
    for k, (mi, pi, P, U, Tt, mat) in enumerate(prims):
        S = view(P); t3 = S[Tt]; reg = (t3[..., 0].max(1) > x0) & (t3[..., 0].min(1) < x1) & (t3[..., 1].max(1) > y0) & (t3[..., 1].min(1) < y1); bt = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if not reg.any() or U is None or not bt: info.append(None); continue
        tex = g.img(j['textures'][bt['index']]['source']); h, w = tex.shape[:2]; ids = np.nonzero(reg)[0]; bc = np.random.default_rng(1).dirichlet((1, 1, 1), 12); uv = np.einsum('kc,ncd->nkd', bc, U[Tt[ids]]) % 1; cs = np.median(tex[(uv[..., 1] * h).astype(int).clip(0, h - 1), (uv[..., 0] * w).astype(int).clip(0, w - 1)], 1); lab = ls(cs); a, b_ = S[Tt[ids, 1]] - S[Tt[ids, 0]], S[Tt[ids, 2]] - S[Tt[ids, 0]]; n = np.cross(a * [1, -1, 1], b_ * [1, -1, 1]); nz = n[:, 2] / np.maximum(np.linalg.norm(n, axis=1), 1e-9); ab = np.hypot(lab[:, 1] - Ls[1], lab[:, 2] - Ls[2]); isk = (ab < 17) & (np.abs(lab[:, 0] - Ls[0]) < 62); info.append((S, ids, isk, nz, lab, tex)); NA = g.acc(j['meshes'][mi]['primitives'][pi]['attributes']['NORMAL']).astype(float); NV = np.stack([NA @ g.rt, NA @ g.up, NA @ g.fwd], 1)
        for q in np.nonzero(isk & (nz > .12))[0]:
            tr = Tt[ids[q]]; v = S[tr]; aa = np.maximum(np.floor(v[:, :2].min(0)).astype(int), 0); e = np.minimum(np.ceil(v[:, :2].max(0)).astype(int) + 1, W)
            if (e <= aa).any(): continue
            den = (v[1, 1] - v[2, 1]) * (v[0, 0] - v[2, 0]) + (v[2, 0] - v[1, 0]) * (v[0, 1] - v[2, 1])
            if abs(den) < 1e-6: continue
            gx, gy = np.meshgrid(np.arange(aa[0], e[0]) + .5, np.arange(aa[1], e[1]) + .5); l0 = ((v[1, 1] - v[2, 1]) * (gx - v[2, 0]) + (v[2, 0] - v[1, 0]) * (gy - v[2, 1])) / den; l1 = ((v[2, 1] - v[0, 1]) * (gx - v[2, 0]) + (v[0, 0] - v[2, 0]) * (gy - v[2, 1])) / den; l2 = 1 - l0 - l1; z = l0 * v[0, 2] + l1 * v[1, 2] + l2 * v[2, 2]; sl = (slice(aa[1], e[1]), slice(aa[0], e[0])); m = (l0 >= 0) & (l1 >= 0) & (l2 >= 0) & (z > zb[sl])
            if not m.any(): continue
            zb[sl][m] = z[m]; L3 = np.stack([l0[m], l1[m], l2[m]], 1); nrm[sl][m] = L3 @ NV[tr]; uv = (L3 @ U[tr]) % 1; col[sl][m] = tex[(uv[:, 1] * h).astype(int).clip(0, h - 1), (uv[:, 0] * w).astype(int).clip(0, w - 1)]
    yy, xx = np.mgrid[0:W, 0:W] + .5; uu, vv = (xx - cx) / E, (yy - ey) / E; M = lambda a, b: np.stack([np.ones_like(a), a, b, a * a, b * b, a * b, a ** 4], -1); box = (np.abs(uu) < 1.55) & (vv > -opt.get('top', 1.1) - .15) & (yy < chin + .04 * E); ok = (zb > -1e8) & box
    med = np.median(zb[ok & (np.abs(uu) < .5)]); ok &= np.abs(zb - med) < 2.2 * E
    for _ in range(4): w_ = np.linalg.lstsq(M(uu[ok], vv[ok]), zb[ok], rcond=None)[0]; res = zb - M(uu, vv) @ w_; ok &= np.abs(res) < max(.16 * E, 2.6 * np.median(np.abs(res[ok]))) * (1 + 1.2 * (vv > .9))
    if ch in REAL: res = zb - M(uu, vv) @ w_; ok |= (zb > -1e8) & box & (np.abs(res) < .95 * E) & (np.abs(uu) < (.36 if ch in ('nox', 'pierre', 'shinichi', 'awar', 'seccla') else .75)) & (vv > .1)   # a real nose is no outlier
    f = ok.astype(np.float32); eyes = sum(np.exp(-(((uu - s) / .52) ** 2 + ((vv - .02) / .34) ** 2) ** 2) for s in (1, -1)); real = ch in REAL; lipz = np.exp(-((uu / .7) ** 2 + ((yy - to(un([t['mouth'][3]]))[0][1]) / E / .28) ** 2) ** 2); f *= (1 - .93 * eyes.astype(np.float32)) * (1 - (0 if 'own' in lk or real else .6) * lipz.astype(np.float32))   # eye sockets and lips of the old sculpt count little: they are drawn, not dented
    if real: f *= (1 - .8 * sum(np.exp(-(((uu - s) / .72) ** 2 + ((vv + .42) / .30) ** 2) ** 2) for s in (1, -1))).astype(np.float32)   # the old brows were raised slabs
    R0 = np.where(ok, res, 0).astype(np.float32); fs_ = lk.get('fs', .055) if real else .075 if 'own' in lk else .13; fine, wide = bl(R0 * f, fs_ * E) / np.maximum(bl(f, fs_ * E), 1e-4), bl(R0 * f, .5 * E) / np.maximum(bl(f, .5 * E), 1e-6); a_ = np.clip(bl(f, .13 * E) / .3, 0, 1); surf = (M(uu, vv) @ w_ + fine * a_ + wide * (1 - a_)).astype(np.float32); surf = bl(surf, (.028 if real else .035) * E)
    if 'nose3' in lk and not real:   # a sculpted nose: the generator's was a wide lump without a bridge. Smooth it away, then a slim bridge, a small tip and two soft wings
        nh, nw, tip = lk['nose3']; tv = float(vy(tip)); flat_ = np.exp(-((np.abs(uu) / .62) ** 4 + ((vv - tv * .72) / (tv * .72)) ** 4)); base_ = bl((M(uu, vv) @ w_ + wide).astype(np.float32), .1 * E); surf = surf * (1 - flat_) + base_ * flat_
        t1 = np.clip(vv / tv, 0, 1); hh_ = np.where(vv <= tv, .12 + .88 * sm(t1 * .72 + .0) / sm(np.array(.72)) ** 1, np.exp(-((vv - tv) / (.15 * tv)) ** 2)) * np.clip((vv + .25) / .3, 0, 1); ww_ = nw * (.62 + .38 * t1 ** 2); ridge = hh_ * np.exp(-(np.abs(uu) / ww_) ** 2.2); wing = .50 * sum(np.exp(-(((uu - s_ * nw * 1.12) / (nw * .62)) ** 2 + ((vv - tv * 1.035) / (.085 * tv)) ** 2)) for s_ in (1, -1)); surf = surf + (nh * E * np.maximum(ridge, wing)).astype(np.float32); surf = bl(surf, .026 * E)
    if opt.get('soft') and not real: sn_ = np.exp(-((np.abs(uu) / .42) ** 4 + ((vv - .75) / .62) ** 4)).astype(np.float32); surf = surf * sn_ + bl(surf, opt['soft'] * E) * (1 - sn_)   # smoother cheeks and brow, the nose left alone
    gU, gV = np.arange(-2.2, 2.2, .02), np.arange(-1.7, 4.2, .02); z0 = lambda S_: np.median(S_[int(ey - .3 * E):int(ey + .9 * E), int(cx - .95 * E):int(cx + .95 * E)][:, np.r_[0:int(.45 * E), int(1.45 * E):int(1.9 * E)]])
    if dn is None: gm = np.meshgrid(gU * E + cx - .5, gV * E + ey - .5); shape_ = (cv2.remap(surf.astype(np.float32), gm[0].astype(np.float32), gm[1].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - z0(surf)) / E
    else:
        vd = np.where(vv > 0, vv * kv, vv); hd_ = np.interp(vd[:, 0], dn['vr'], dn['hw'])[:, None]; S_d = cv2.remap(dn['s'].astype(np.float32), ((uu - gU[0]) / .02).astype(np.float32), ((vd - gV[0]) / .02).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); wd = sm((hd_ - np.abs(uu)) / .5).astype(np.float32); surf = ((S_d * E + z0(surf)) * wd + bl(surf, .06 * E) * (1 - wd)).astype(np.float32)
    def sz(q): a, b = (np.clip(q[..., i] - .5, 0, W - 1.001) for i in (0, 1)); i, k = a.astype(int), b.astype(int); fx, fy = a - i, b - k; return surf[k, i] * (1 - fx) * (1 - fy) + surf[k, i + 1] * fx * (1 - fy) + surf[k + 1, i] * (1 - fx) * fy + surf[k + 1, i + 1] * fx * fy
    # ---- outline of the sheet: as far round as the skin still faces us
    gy_, gx_ = np.gradient(surf); face = (1 / np.sqrt(1 + gx_ ** 2 + gy_ ** 2)); okf = bl(ok.astype(np.float32), .05 * E) > .35; rows = np.arange(int(ey - (opt.get('top', 1.1) + .02) * E), int(chin), 3); Lx, Rx = [], []
    for y in rows:
        good = okf[y] & (face[y] > .34); c0 = int(cx); q = np.nonzero(good)[0]; Lx.append((q[q < c0].min() if (q < c0).any() else np.nan)); Rx.append((q[q > c0].max() if (q > c0).any() else np.nan))
    Lx, Rx = (cx - np.array(Lx)) / E, (np.array(Rx) - cx) / E; hw = np.nanmin(np.stack([np.where(np.isnan(Lx), 9, Lx), np.where(np.isnan(Rx), 9, Rx)]), 0); vr = (rows - ey) / E; up_ = np.median(hw[(np.abs(vr) < .5) & (hw < 9)]) if ((np.abs(vr) < .5) & (hw < 9)).any() else 1.5; hw = np.where((vr < .55), np.clip(opt.get('half', 1.7), 1.42, 1.78), np.minimum(hw, opt.get('half', 1.7))); tq = np.clip((vr - .62) / ((chin - ey) / E - .62), 0, 1); hw = np.minimum(hw, opt.get('half', 1.7) * np.sqrt(1 - (tq * opt.get('jaw', .955)) ** 2)); hw = np.maximum(hw, opt.get('ell', 0) * 1.7 * np.sqrt(1 - (tq * opt.get('jaw', .955)) ** 2)); hw = np.convolve(np.pad(hw, 12, 'edge'), np.ones(25) / 25, 'valid') - .03
    if dn is not None: q_ = (rows - ey) / E; hw = np.interp(np.where(q_ > 0, q_ * kv, q_), dn['vr'], dn['hw'])
    else: np.savez(f'/tmp/shape_{job}.npz', s=shape_, hw=hw, vr=(rows - ey) / E, r=r, cv=(chin - ey) / E)
    half = lambda y: np.interp(y, rows, hw) * E
    if real:   # the mouth opens along the sculpted lips: the darkest line across them
        if dn is None:
            L0 = bl((np.where(ok[..., None], col, skin) @ np.array([.114, .587, .299])).astype(np.float32), .02 * E); hh_c = chin - ey; yc = ey + MOUTH[ch] * hh_c; wm_ = float(un(t['mouth'])[-1, 0]); us_ = np.linspace(-.85, .85, 19) * wm_; band = np.arange(int(yc - .06 * hh_c), int(yc + .06 * hh_c)); mid_ = band[np.argmin([L0[y, int(cx - .2 * E):int(cx + .2 * E)].mean() + 30 * ((y - yc) / (.06 * hh_c)) ** 2 for y in band])]; bd = np.arange(int(mid_ - .035 * hh_c), int(mid_ + .035 * hh_c) + 1); ys_ = [bd[np.argmin([L0[y, int(cx + q * E) - 3:int(cx + q * E) + 4].mean() + 12 * ((y - mid_) / (.035 * hh_c)) ** 2 for y in bd])] for q in us_]; co_ = np.polyfit(us_, (np.array(ys_) - ey) / E, 2); co_[0] *= {'shinichi': .3, 'shanti': .5}.get(ch, 1); np.savez(f'/tmp/mouth_{job}.npz', co=co_, w=wm_)
        else: q_ = np.load(f'/tmp/mouth_{DONOR[job]}.npz'); co_, wm_ = q_['co'] / kv, float(q_['w'])
        t['mouth0'] = float(np.array(t['mouth'], float)[len(t['mouth']) // 2, 1]); iv_ = np.linspace(-3, 6, 9000); mu_ = np.linspace(-wm_, wm_, 7); mv_ = np.interp(np.polyval(co_, mu_), vy(iv_), iv_); print('mouth', np.round(np.polyval(co_, mu_), 2)); t['mouth'] = np.stack([t['cx'] + mu_ * t['E'], t['ey'] + mv_ * t['E']], 1); t['mw'] = np.interp(np.linspace(0, 1, 7), np.linspace(0, 1, len(t['mw'])), t['mw'])
    # ---- the grid: rows follow the upper lid, the lower lid and the mouth, so the keys can close and open them cleanly
    NC, n1, n2, n3, n4 = 81, 18, 9, (40 if 'nose3' in lk or 'own' in lk else 18), 14; c = np.linspace(-1, 1, NC); c = np.sign(c) * (np.abs(c) ** (1.25 if 'nose3' in lk or 'own' in lk else .94)); TOP, LOW = resamp(chaik(un(t['top'])), 60), resamp(chaik(un(t['low'])), 60)[::-1]; ci, co = TOP[0], TOP[-1]; mth = resamp(chaik(un(t['mouth'])), 80); mx = mth[-1, 0]; ytop, ybot = ey - opt.get('top', 1.1) * E, chin - opt.get('bot', -.02) * E
    def lidrow(x, C, sg): u = np.abs(x); y = np.interp(u, C[:, 0], C[:, 1]); y = np.where(u < ci[0], ci[1] + (0 if sg else 0) * u, y); y = np.where(u > co[0], co[1] + (u - co[0]) * -.05, y); return y + sg * .034
    def rowsat(x): U_, L_ = lidrow(x, TOP, -1), lidrow(x, LOW, 1); mm = np.interp(np.clip(x, mth[0, 0], mx), mth[:, 0], mth[:, 1]); return ey + vy(U_) * E, ey + vy(np.maximum(L_, U_ + .02)) * E, ey + vy(mm) * E
    G = []; xs = c * 1.5   # x of a column depends on the row's half width; two passes settle it
    s1, s2, s3, s4 = 1 - (1 - np.linspace(0, 1, n1)) ** 1.35, np.linspace(0, 1, n2)[1:], np.linspace(0, 1, n3)[1:], np.linspace(0, 1, n4)
    def column(k):
        ys = None; X = np.full(n1 + n2 + n3 + n4 - 2, cx + c[k] * 1.45 * E)
        for _ in range(6): xu = (X - cx) / E; U_, L_, M_ = rowsat(xu); yt = ytop + .3 * E * np.clip((np.abs(xu[:n1]) - 1.2) / .5, 0, 1) ** 2; a1 = yt + (U_[:n1] - yt) * s1; b0, b1 = U_[n1:n1 + n2 - 1], L_[n1:n1 + n2 - 1]; a2 = b0 + (b1 - b0) * s2; b0, b1 = L_[n1 + n2 - 1:n1 + n2 + n3 - 2], M_[n1 + n2 - 1:n1 + n2 + n3 - 2]; a3 = b0 + (b1 - b0) * s3; b0 = M_[-n4:]; a4 = b0 + (ybot - b0) * s4; ys = np.r_[a1, a2, a3, a4]; X = cx + c[k] * half(ys)
        return np.stack([X, ys], 1)
    G = np.stack([column(k) for k in range(NC)], 1); NR = len(G); iU, iL, iM = n1 - 1, n1 + n2 - 2, n1 + n2 + n3 - 3; iB = iM + 1   # rows: upper lid, lower lid, mouth (upper edge), mouth (lower edge)
    e_ = np.minimum(np.minimum((G[..., 0] - (cx - half(G[..., 1]))), (cx + half(G[..., 1])) - G[..., 0]) / (.16 * E), np.minimum((G[..., 1] - G[:1, :, 1]) / (.26 * E), (ybot - G[..., 1]) / (.12 * E))).clip(0, 1); lift = E * (.016 * e_ + .007 * (1 - e_)); Q = np.dstack([G, sz(G) + lift])
    o = g.head + g.up * g.H * .16; kk = W / (g.H * .62); back = lambda q: o + ((q[..., 0] - W / 2) / kk)[..., None] * g.rt + ((W / 2 - q[..., 1]) / kk)[..., None] * g.up + (q[..., 2] / kk)[..., None] * g.fwd
    # ---- shape keys: every point slides along the face, so the skin stretches and the drawing goes with it
    x, y = (G[..., 0] - cx) / E, (G[..., 1] - ey) / E; ax = np.abs(x); U_, L_, M_ = [(q - ey) / E for q in rowsat(x)]; gap = np.maximum(L_ - U_ - .07, 0); meet = U_ + .76 * (L_ - U_); lw = np.interp(ax, [ci[0] - .1, co[0] + .2], [.11, .13])
    dU = np.where(y <= U_ + 1e-6, sm(1 - ((U_ - y) - lw) / .34), 0); dL = np.where(y >= L_ - 1e-6, sm(1 - ((y - L_) - .05) / .4), 0); ins = (y > U_ + 1e-6) & (y < L_ - 1e-6)
    blink = (meet - U_) * dU + (meet - L_) * dL * (y < M_ - .1) + np.where(ins, meet - y, 0); blink *= gap > 0
    br = resamp(chaik(un(t['brow'])), 60); by = np.interp(ax, br[:, 0], br[:, 1]); bell = lambda q: np.exp(-q * q); bb = bell((y - by) / np.where(y < by, .26, .17)) * sm((ax - .1) / .2) * sm((1.55 - ax) / .3); inner = sm((br[-1, 0] - ax) / (br[-1, 0] - br[0, 0])); mc = np.stack([mth[-1, 0], (to(mth[-1:])[0, 1] - ey) / E]) if 0 else (mth[-1, 0], (to(mth[-1:])[0, 1] - ey) / E); cor = bell((ax - mc[0]) / .24) * bell((y - mc[1]) / .22)
    low_ = np.arange(NR)[:, None] >= iB; fall = np.where(low_, sm(1 - (y - M_) / np.maximum((ybot - ey) / E - M_, .05)), 0); op = np.clip(1 - (x / mx) ** 2, 0, 1) ** .6; opw = bell(np.maximum(ax - mx * .6, 0) / .3); jaw = .40 * r * fall * op * 1.0 + .10 * fall * opw * (1 - op) * (1 - np.exp(-np.maximum(y - M_, 0) / .09)); upl = np.where(~low_, bell((y - M_) / .16), 0) * op * -.035
    KEY = {'eyeBlink': (0 * x, blink), 'jawOpen': (0 * x, jaw + upl), 'smile': (np.sign(x) * .07 * cor, -.12 * cor + .16 * (meet - L_) * dL * (y < M_ - .1) * (gap > 0)), 'angry': (-np.sign(x) * .05 * bb * inner, bb * (.13 * inner - .02) + .16 * blink), 'pain': (0 * x, .5 * blink + bb * (.05 * inner + .05) + .09 * cor), 'surprised': (0 * x, -.14 * bb - .10 * (L_ - U_) * dU * (gap > 0))}
    ed = sm(e_ * 1.6)
    def moved(dx, dy): q = np.dstack([G[..., 0] + dx * E * ed, G[..., 1] + dy * E * ed]); return np.dstack([q, sz(q) + lift])
    # ---- the paint
    px = 300; ux, vt, vb = 1.86, (ytop - ey) / E - .04, (ybot - ey) / E + .04; pw = 1024 if 1 else 0; ph = int(np.ceil((vb - vt) * pw / (2 * ux) / 4) * 4); s_ = pw / (2 * ux); MI = 190; A = lambda q: np.stack([(q[..., 0] + ux) * s_, (q[..., 1] - vt) * s_], -1); D = lambda L: A(np.stack([un(L)[:, 0], vy(un(L)[:, 1])], 1))
    gx, gy = np.meshgrid((np.arange(pw) + .5) / s_ - ux, (np.arange(ph) + .5) / s_ + vt); mp = lambda im: cv2.remap(im.astype(np.float32), (gx * E + cx - .5).astype(np.float32), (gy * E + ey - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    dc = np.sqrt((((cv2.cvtColor((col / 255).astype(np.float32), cv2.COLOR_BGR2LAB) - cv2.cvtColor((skin / 255).astype(np.float32).reshape(1, 1, 3), cv2.COLOR_BGR2LAB)) * [.55, 1, 1]) ** 2).sum(-1)); gs = (np.exp(-(dc / 11) ** 2) * ok).astype(np.float32); gs = cv2.erode(gs, np.ones((3, 3))); cl = lambda s: (bl(col * gs[..., None], s) + skin * 2e-3) / (bl(gs, s)[..., None] + 2e-3)
    near, far = mp(cl(.09 * E)), mp(cl(.42 * E)); eg = np.minimum(np.minimum(gx * 0 + 9, (np.interp(gy * E + ey, rows, hw) - np.abs(gx)) / .32), np.minimum((gy - (ytop - ey) / E) / .3, ((ybot - ey) / E - gy) / .3)); eg = sm(eg)[..., None]; dn_ = np.linalg.norm(near - cv2.blur(near, (1, 1)) * 0 - far * .5 - skin * .5, axis=-1, keepdims=True); kn = np.exp(-(dn_ / 26) ** 2); near = near * kn + (far * .3 + skin * .7) * (1 - kn); I = near * (1 - eg) + (far * .7 + skin * .3) * eg; GL = np.zeros((ph, pw), np.float32)
    if real:
        inv_v = lambda q: np.interp(q, vy(np.linspace(-3, 5, 6000)), np.linspace(-3, 5, 6000))
        if dn is None:
            cc = np.clip(col, 0, 255).astype(np.uint8); cc[~ok] = np.clip(skin, 0, 255).astype(np.uint8); cc = cv2.bilateralFilter(cv2.medianBlur(cc, 3), 7, 22, max(2, .03 * E)).astype(np.float32); wk = cv2.erode(ok.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32); own = mp(bl(cc, .016 * E)); own = np.clip(own + .9 * (own - bl(own, .06 * s_)), 0, 255).astype(np.float32); wo = mp(bl(wk, .03 * E))
            au = np.abs(gx); keep = np.maximum(sm((gy - .60) / .16), sm((.46 - au) / .14) * sm((gy + .05) / .25)) * wo   # below the eyes, and the bridge between them
            ol = own @ np.array([.114, .587, .299], np.float32); sl_ = float(skin @ [.114, .587, .299]); hr_ = np.clip((np.abs(np.log((own[..., 2] + 6) / (own[..., 1] + 6)) - np.log((skin[2] + 6) / (skin[1] + 6))) - .35) / .3, 0, 1) if ch in HAIR else 0 * ol; keep = keep * (1 - hr_ * (au > .55))
            if ch in ('pierre', 'shinichi', 'nox', 'awar', 'seccla', 'machai'):   # bangs that had bled onto the skin
                mv = MOUTH[ch] * (chin - ey) / E; smg = ((ol < .74 * sl_) & (gy < mv - .22) & ~((au < .34) & (gy > .62 * mv))).astype(np.uint8); smg = bl(cv2.dilate(smg, np.ones((19, 19), np.uint8)).astype(np.float32), 6); keep = keep * (1 - np.clip(smg, 0, 1))
            if lk.get('calm'):   # blotches round the lips of the old paint: one even tone there
                mz = np.exp(-((gx / .75) ** 4 + ((gy - MOUTH[ch] * (chin - ey) / E) / .36) ** 4)).astype(np.float32)[..., None]; own = own * (1 - mz) + bl(own, .13 * s_) * mz
            np.savez(f'/tmp/paint_{job}.npz', own=own, keep=keep, gx0=-ux, gy0=vt, st=s_, skin=skin)
        else:
            pt = np.load(f'/tmp/paint_{DONOR[job]}.npz'); gd = np.where(gy > 0, gy * kv, gy); mx_, my_ = ((gx - pt['gx0']) * pt['st'] - .5).astype(np.float32), ((gd - pt['gy0']) * pt['st'] - .5).astype(np.float32); own = cv2.remap(pt['own'].astype(np.float32), mx_, my_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * (skin / np.maximum(pt['skin'], 1)).astype(np.float32); keep = cv2.remap(pt['keep'].astype(np.float32), mx_, my_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        rim_ = np.clip(eg[..., 0] * 1.0, 0, 1); kp = (keep * rim_)[..., None].astype(np.float32); I = (I * (1 - kp) + own * kp).astype(np.float32)
        hm_ = mp(bl(surf, .03 * E)); lowf = mp(bl(surf, .16 * E)); cv_ = (hm_ - lowf) / E; I = I * (1 + np.clip(cv_ * 2.0, -.22, .10) * rim_ * sm((gy - .55) / .3))[..., None].astype(np.float32)   # folds a little darker, tip of the nose and lips a little lighter
    ss = 3
    def poly(q, blur=0): m = np.zeros((ph * ss, pw * ss), np.uint8); cv2.fillPoly(m, [np.round(np.asarray(q) * ss * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.resize(m, (pw, ph), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return bl(m, blur) if blur else m
    def disc(c_, rx, ry=None): a = np.linspace(0, 2 * np.pi, 90); return poly(np.stack([c_[0] + rx * np.cos(a), c_[1] + (ry or rx) * np.sin(a)], 1))
    def put(m, c_, a=1.): nonlocal I; m = (m * a)[..., None]; I = I * (1 - m) + np.array(c_[::-1], np.float32) * m
    def tint(m, k): nonlocal I; m = m[..., None]; I = I * (1 - m) + I * np.array(k[::-1], np.float32) * m
    mir = lambda L, s: np.array([(t['cx'] + s * (a - t['cx']), b) for a, b in L], float); sc = s_ / t['E']; K1 = (20, 13, 14)
    gx_p, gy_p = np.meshgrid(np.arange(pw, dtype=np.float32), np.arange(ph, dtype=np.float32))
    for s in (1, -1):
        rib = lambda n, w: D(ribbon(mir(t[n], s), t[w])); top, low = chaik(mir(t['top'], s)), chaik(mir(t['low'], s)); lc = np.array([t['cx'] + s * (t['iris'][0] - t['cx']), t['iris'][1]]); undc = resamp(chaik(mir(t['under'], s)), 60); eye = poly(D(np.vstack([top + [0, -7], (undc if len(undc) else low), low[-6:]]))); dk, md, lt = t['col']; ix, iy = D([lc])[0]; rr = t['iris'][2] * sc; pp = D([(t['cx'] + s * (t['pupil'][0] - t['cx']), t['pupil'][1])])[0]
        lidc = resamp(chaik(mir(t['lid'], s)), 90); brc = resamp(chaik(mir(t['brow'], s)), 90); foldc = None
        if 'shadow' in lk:   # smoky shadow from the lid up to the crease and out along the wing, darkest at the outer corner
            sc_, sa = lk['shadow']; tt_ = np.linspace(0, 1, 90)[:, None]; up_ = lidc * (1 - .8 * np.clip(tt_ * 1.7 + .12, 0, 1)) + brc * .8 * np.clip(tt_ * 1.7 + .12, 0, 1); md_ = lidc * .52 + up_ * .48; ga = np.clip((np.abs(gx) - .45) / .8, .2, 1)
            put(bl(poly(D(np.vstack([lidc + [0, 10], up_[::-1]])), 9), 6) * ga, sc_, sa * .62); put(bl(poly(D(np.vstack([lidc + [0, 10], md_[::-1]])), 5), 4) * ga, tuple(int(q * .62) for q in sc_), sa); put(bl(poly(D(np.vstack([undc[8:46] - [0, 4], (undc[8:46] + [0, 34])[::-1]])), 6), 4), sc_, sa * .4)
        tint(bl(poly(D(np.vstack([lidc + [0, 14], (lidc - [0, 60])[::-1]])), 9), 3) * .4, (.72, .6, .58))
        if 'blush' in lk: bc, ba = lk['blush']; put(bl(disc((s * 1.24 * s_ + ux * s_, (vy(.56) - vt) * s_), .40 * s_, .17 * s_), 44), bc, ba * 1.15)
        put(eye, (238, 233, 232)); put(eye * poly(D(np.vstack([lidc - [0, 20], (lidc + [0, 62])[::-1]])), 7), (96, 78, 92), .62); put(eye * bl(disc(D([t['low'][-1] if 0 else mir([tuple(t['top'][0])], s)[0]])[0], 14, 10), 4), (196, 120, 112), .5)
        # iris: dark ring, colour deepening to the top, fine rays, a bright crescent below, the pupil and two catch-lights
        ia = np.arctan2(gy_p - iy, gx_p - ix); ird = np.hypot(gx_p - ix, gy_p - iy) / rr; iris = eye * disc((ix, iy), rr); put(iris, dk); hgt = np.clip((gy_p - iy) / rr * .5 + .5, 0, 1); rays = .5 + .5 * np.sin(ia * 23 + 2 * np.sin(ia * 7)) * np.sin(ia * 11 + 1.3); mixc = np.array(md[::-1], np.float32) * (1 - (hgt ** 1.5)[..., None]) + np.array(lt[::-1], np.float32) * (hgt ** 1.5)[..., None]; mixc = mixc * (.78 + .34 * rays[..., None] * np.clip(ird * 1.6 - .3, 0, 1)[..., None]); ma = (eye * disc((ix, iy), rr * .87) * np.clip((.98 - ird) / .16, 0, 1))[..., None]; I = I * (1 - ma) + np.clip(mixc, 0, 255) * ma
        put(iris * bl(poly([(ix - rr * 1.1, iy - rr * 1.2), (ix + rr * 1.1, iy - rr * 1.2), (ix + rr * 1.1, iy - rr * .34), (ix - rr * 1.1, iy - rr * .34)]), 4), tuple(int(q * .45) for q in dk), .82); cres = disc((ix, iy + rr * .12), rr * .66) * (1 - disc((ix, iy - rr * .12), rr * .72)); put(iris * bl(cres, 1.6), tuple(min(255, int(q * 1.08) + 14) for q in lt), .9)
        put(eye * disc(pp, t['pupil'][2] * sc, t['pupil'][2] * sc * lk.get('slit', 1.12)), (8, 3, 8)); put(eye * disc((ix - rr * .34, iy - rr * .26), rr * (.24 if lk.get('glint') else .17)), (255, 255, 255), .97); put(eye * disc((ix + rr * .36, iy + rr * .34), rr * .11), (255, 246, 250), .85); GL = np.maximum(GL, eye * (t.get('glow', 0) * disc((ix, iy), rr * .95) + .10))
        if len(t['fold']): put(poly(rib('fold', 'foldw'), .6), tuple(int(q * .36) for q in skin[::-1]), .85)
        put(poly(rib('under', 'underw')), K1); put(poly(rib('lid', 'lidw')), K1)
        if lk.get('lashes'):   # lashes off the outer half of the lid, flicking out and up; a few short ones below
            for q_ in np.linspace(.42, .97, lk['lashes']): i_ = int(q_ * 89); a0 = lidc[i_]; ln = 34 + 40 * q_; put(poly(D(ribbon((a0 + [0, 4], a0 + [s * ln * (.35 + .5 * q_), -ln * .38], a0 + [s * ln * (.95 + .5 * q_), -ln * (.98 - .15 * q_)]), (15, 9, 1))), .4), K1)
            lw_ = resamp(low, 90)
            for q_ in (.14, .24, .35): a0 = lw_[int(q_ * 89)]; put(poly(D(ribbon((a0, a0 + [s * 10, 14], a0 + [s * 26, 24]), (9, 5, 1))), .4), K1)
        put(poly(rib('brow', 'browh'), .7), t['browc'])
        for hh in np.linspace(.04, .86, 20): bc_ = resamp(chaik(mir(t['brow'], s)), 90); i = int(hh * 89); w_b = np.interp(hh, np.linspace(0, 1, len(t['browh'])), t['browh']); d_ = bc_[min(i + 8, 89)] - bc_[i]; d_ = d_ / max(np.linalg.norm(d_), 1e-6); put(poly(D(ribbon((bc_[i] + [0, w_b * .3], bc_[i] + d_ * 22, bc_[i] + d_ * 44 - [0, w_b * .42]), (5, 4, 1))), .5), lk.get('browk') or tuple(int(q * .55) for q in t['browc']), .6)
        if t['nostril'] and 'nose3' not in lk and not real: put(poly(D(ribbon(mir(t['nostril'], s), (4, 13, 4))), .8), tuple(int(q * .3) for q in skin[::-1]), .85)
        for *pts, wd in (() if real else t.get('lines', ())): put(poly(D(ribbon(mir(pts, s), (1, wd, wd, 1))), .7), tuple(int(q * .42) for q in skin[::-1]), .62)
        if opt.get('flecks'): [put(disc(D([(t['cx'] + s * a, b)])[0], w1 * sc), (226, 178, 140), .55) for a, b, w1 in ((560, 700, 9), (505, 800, 9), (470, 905, 7), (580, 850, 6))]
    if t.get('shade') and 'nose3' not in lk and not real: tint(poly(D(t['shade']), 5) * .45, (.76, .66, .64))
    if t.get('ridge') and 'nose3' not in lk and not real: put(poly(D(ribbon(t['ridge'][:4], (2, t['ridge'][4], t['ridge'][4], 3))), .8), tuple(int(q * .4) for q in skin[::-1]), .5)
    if 'nose3' in lk and not real:   # one shaded shape under the tip from wing to wing, a soft side to the bridge, a small lit tip
        nq = lambda L: (np.array(L, float) * [lk['nose3'][1] / .15, 1] + [0, 0]) * t['E'] + [t['cx'], t['ey']] + [0, (lk['nose3'][2] - 1.09) * t['E']] * np.clip(np.array(L, float)[:, 1:2] / 1.0, 0, 1); und = poly(D(chaik(nq(((-.185, 1.16), (-.125, 1.235), (-.05, 1.29), (0, 1.305), (.05, 1.29), (.125, 1.235), (.185, 1.16), (.13, 1.165), (.06, 1.205), (0, 1.22), (-.06, 1.205), (-.13, 1.165), (-.185, 1.16))), 3)), 2.6); tint(und * .8, (.64, .51, .49))
        for s in (1, -1): put(poly(D(ribbon(nq(((s * .165, 1.175), (s * .115, 1.205), (s * .055, 1.245))), (2, 13, 4))), 1.0), tuple(int(q * .26) for q in skin[::-1]), .72); tint(poly(D(chaik(nq(((s * .10, .25), (s * .20, .18), (s * .17, .75), (s * .20, 1.08), (s * .13, 1.1), (s * .09, .7))), 3)), 13) * (.22 if s < 0 else .08), (.72, .6, .57))
        put(poly(D(chaik(nq(((.0, .82), (.035, .93), (.05, 1.04), (.015, 1.11), (-.02, 1.05), (-.018, .92))), 3)), 2.4), tuple(min(255, int(q_ * 1.42)) for q_ in skin[::-1]), .6)
    if 'nose3' not in lk and not real: tint(poly(D(chaik(t['nose'], 3)), 4) * .5, (.7, .56, .54))
    t['hi'] = None if 'nose3' in lk else t.get('hi'); q = t.get('hi'); q and put(bl(disc(D([q[:2]])[0], q[2] * sc, q[3] * sc), 5), tuple(min(255, int(q_ * 1.35)) for q_ in skin[::-1]), .55)
    if 'lips' in t and not real: l1, l2, l3 = opt.get('lip') or t['lipc']; put(poly(D(np.vstack([chaik(t['lips']['up'], 3), chaik(t['lips']['dn'], 3)])), .8), l2); put(poly(D(np.vstack([chaik(t['lips']['up'], 3), np.array(t['mouth'])[::-1]])), .8), l1, .75); put(bl(disc(D([(t['cx'] + 25, t['mouth'][3][1] + 40)])[0], 62 * sc, 17 * sc), 4), l3, .7); lk.get('gloss') and put(bl(disc(D([(t['cx'] + 88, t['mouth'][3][1] + 32)])[0], 24 * sc, 9 * sc), 1.5), (255, 226, 226), .8); lk.get('gloss') and [put(bl(disc((s * u_ * s_ + ux * s_, (vy(v_) - vt) * s_), a_ * s_, b_ * s_), 3), (255, 206, 196), .5) for s in (1, -1) for u_, v_, a_, b_ in ((1.16, .44, .07, .028),)]
    if t.get('lower') and not real: a, b, w1, h1 = t['lower']; tint(bl(disc(D([(a, b)])[0], w1 * sc, h1 * sc), 2.2) * .75, (.62, .47, .44))
    for *pts, wd, mc_ in (() if real else t.get('marks', ())): put(poly(D(ribbon(pts, (2, wd, wd, 2))), 1), mc_, .8)   # scars, one side only
    if real and 'lips' in t:   # her lip colour on her own lips
        l1, l2, l3 = opt.get('lip') or t['lipc']; dy_ = np.array(t['mouth'], float)[3][1] - t['mouth0']; up_l, dn_l = [np.array(chaik(t['lips'][q], 3)) + [0, dy_] for q in ('up', 'dn')]; put(poly(D(np.vstack([up_l, dn_l])), 3), l2, .62); put(poly(D(np.vstack([up_l, np.array(t['mouth'])[::-1]])), 2), l1, .4)
    put(poly(D(ribbon(t['mouth'], t['mw'])), .8), tuple(int(q * .26) for q in skin[::-1]) if real else (50, 22, 22), .8 if real else .96)
    if 'art' in lk:   # Aaron's own close-up: the real pixels of her eyes, brows, nose and lips, on her own skin and sculpt
        art = cv2.imread(lk['art']).astype(np.float32); skin = np.array(CANON_SKIN[ch][::-1], float); I = far * .15 + skin * .85; I = np.broadcast_to(I, (ph, pw, 3)).astype(np.float32).copy()
        vt_ = np.linspace(vt, vb, 4000); inv = lambda q: np.interp(q, vy(vt_), vt_); X = (gx * t['E'] + t['cx']).astype(np.float32); VV_ = inv(gy); Y = (VV_ * t['E'] + t['ey']).astype(np.float32)
        def patch(X_, Y_, mask, ref):   # art pixels where the mask is; art skin becomes her skin, everything else keeps its colour
            nonlocal I
            P_ = cv2.remap(art, X_, Y_, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 255); lf = bl(P_, 1); ref = np.array(ref[::-1], np.float32); li, lr = lf @ np.array([.114, .587, .299], np.float32), ref @ [.114, .587, .299]; q = lambda c: np.stack([np.log((c[..., 2] + 6) / (c[..., 1] + 6)), np.log((c[..., 0] + 6) / (c[..., 1] + 6))], -1); d = np.linalg.norm((q(lf) - q(ref)) * [1, .8], axis=-1); sk = np.exp(-(d / .30) ** 4)[..., None].astype(np.float32); out = P_ * (1 - sk) + P_ * (skin / ref).astype(np.float32) * sk; m = mask[..., None]; I = I * (1 - m) + out * m
        both = lambda L: [D(chaik(mir(L, s), 3)) for s in (1, -1)]; sp = pw / 1024
        # one eye (viewer's right, the lit one) used for both sides, so they match
        XR = (np.abs(gx) * t['E'] + t['cx']).astype(np.float32); Yd = Y; Y = np.where(Yd < SEM['low'], SEM['low'] + (Yd - SEM['low']) / SEM['sq'], Yd).astype(np.float32); ep = lambda L: [(a, SEM['low'] + (b - SEM['low']) * SEM['sq'] if b < SEM['low'] else b) for a, b in L]; glint_fix = True; ek = np.zeros((ph, pw), np.float32)
        for q in both(ep(((1070, 430), (1120, 352), (1190, 270), (1300, 236), (1440, 212), (1490, 208), (1502, 300), (1490, 380), (1400, 452), (1290, 462), (1180, 450), (1070, 430)))): ek = np.maximum(ek, poly(q, 7))
        bk = np.zeros((ph, pw), np.float32)
        for q in both(ep(((1040, 325), (1110, 250), (1260, 172), (1390, 92), (1490, 80), (1490, 108), (1400, 135), (1270, 216), (1130, 296), (1050, 335), (1040, 325)))): bk = np.maximum(bk, poly(q, 2.5))
        for s in (1, -1):   # smoky lid behind the art, so the eyeshadow she wears on her card is there too
            lidc = resamp(chaik(mir(t['lid'], s)), 90); brc = resamp(chaik(mir(t['brow'], s)), 90); put(bl(poly(D(np.vstack([lidc + [0, 8], (lidc * .45 + brc * .55)[::-1]])), 6), 9), (74, 18, 52), .62)
        patch(XR, Y, np.maximum(ek, bk), (158, 86, 51))
        for s in (1, -1): lidc = resamp(chaik(mir(t['lid'], s)), 90); brc = resamp(chaik(mir(t['brow'], s)), 90); put(bl(poly(D(np.vstack([lidc - [0, 14], (lidc * .5 + brc * .5)[::-1]])), 5), 8) * (1 - bk), (66, 16, 46), .55)
        for s in (1, -1):   # the outer wing, which a lock of hair hides in the art
            put(poly(D(ribbon(mir(ep(((1380, 285), (1450, 262), (1505, 226), (1575, 150))), s), (30, 44, 30, 2))), .6), K1); put(poly(D(ribbon(mir(ep(((1455, 92), (1490, 92), (1530, 100))), s), (18, 11, 2))), .8), t['browc'])
        # lips and smile, evened out left to right
        from face_traces import lip_fwd
        # the orange glare in the clip belongs to that shot: blue and white here, with one clean catch-light
        for s in (1, -1):
            ixy = D([(t['cx'] + s * (t['iris'][0] - t['cx']), t['iris'][1])])[0]; R_ = t['iris'][2] * sc; inn = disc(ixy, R_ * .98) * ek; org = np.clip((I[..., 2] - I[..., 0]) / 40 - .25, 0, 1) * np.clip((I.mean(-1) - 95) / 40, 0, 1); near_ = bl(disc(ixy, R_ * 1.75), 6) * ek; hh_i = np.clip((gy_p - ixy[1]) / R_ * .5 + .5, 0, 1)[..., None]; bcol = (np.array((150, 92, 40), np.float32) * (1 - hh_i) + np.array((250, 214, 128), np.float32) * hh_i); wm = bl((org * near_ * inn).astype(np.float32), 1.2)[..., None]; I = I * (1 - wm) + bcol * wm; wm = bl((org * near_ * (1 - inn) * (I.min(-1) > 60)).astype(np.float32), 1.2)[..., None]; I = I * (1 - wm) + np.array((226, 222, 226), np.float32) * wm
            put(poly(D(ribbon(resamp(chaik(mir(t['lid'], s)), 60)[4:56] + [0, 4], np.interp(np.linspace(0, 1, 52), (0, .25, .5, .75, 1), (10, 30, 40, 34, 14)))), .7), K1)
            put(disc((ixy[0] - R_ * .30, ixy[1] - R_ * .12), R_ * .20), (255, 255, 255), .96); put(disc((ixy[0] + R_ * .34, ixy[1] + R_ * .38), R_ * .10), (236, 248, 255), .8)
            und_ = resamp(chaik(mir(t['under'], s)), 60); put(bl(poly(D(np.vstack([und_[2:40] + [0, 2], (und_[2:40] + [0, 40])[::-1]])), 5), 7), (70, 22, 48), .40)
        # her mouth: Aaron's lips, smaller, fuller, lifting on one side, in a deep wine
        ll = [lip_fwd(*z) for z in chaik(((748, 828), (800, 828), (900, 822), (960, 834), (1020, 822), (1120, 828), (1172, 828), (1180, 846), (1135, 900), (1050, 960), (960, 970), (870, 960), (785, 900), (740, 846), (748, 828)), 3)]
        lm = poly(D(np.array(ll)), 3.5); Xl = (955 + (gx * t['E']) / SEM['mw']).astype(np.float32); dl = (Xl - 955) / 250; rs = np.where(dl < 0, SEM['rise'][0], SEM['rise'][1]); Yl = ((Yd + rs * np.minimum(np.abs(dl), 1.1) ** 2 - SEM['my']) / SEM['mh'] + SEM['my']).astype(np.float32)
        Xl = np.where(Xl < 955, 1910 - Xl, Xl).astype(np.float32)   # the lit half of the lips on both sides
        patch(Xl, Yl, lm, (158, 86, 51)); lipm = poly(D(np.vstack([chaik([lip_fwd(*z) for z in ((770, 846), (860, 832), (930, 830), (967, 840), (1005, 830), (1075, 832), (1165, 846))], 3), chaik([lip_fwd(*z) for z in ((1165, 850), (1110, 905), (1040, 950), (960, 962), (880, 950), (810, 905), (770, 850))], 3)])), 2.2); tint(lipm, (.80, .60, .72))
        # nostrils and the light on the tip go where her own nose is
        nb = opt['nb']; Xn, Yn = (gx / opt.get('nw', 1) * t['E'] + t['cx']).astype(np.float32), ((VV_ - nb) * t['E'] + 762).astype(np.float32); half_ = np.exp(-((np.abs(gx) / .24) ** 6 + ((VV_ - nb + .02) / .14) ** 6)).astype(np.float32); patch(Xn, Yn, half_ * .9, (150, 82, 50)); put(bl(disc((ux * s_, (float(vy(nb - .26)) - vt) * s_), .035 * s_, .10 * s_), 5), (226, 164, 122), .5)
        # soft contour: cheeks a touch warmer, jaw and hairline deeper, light on the forehead and the top of the cheeks
        for s in (1, -1): put(bl(disc((s * 1.05 * s_ + ux * s_, (float(vy(.78)) - vt) * s_), .34 * s_, .16 * s_), 40) * (1 - ek), (160, 66, 56), .22); put(bl(disc((s * .98 * s_ + ux * s_, (float(vy(.52)) - vt) * s_), .20 * s_, .05 * s_), 14) * (1 - ek), (222, 158, 118), .26); put(bl(poly(D(chaik(mir(((1640, 640), (1500, 760), (1330, 850), (1230, 900), (1300, 960), (1420, 980), (1600, 960), (1640, 640)), s), 3)), 10), 26), (92, 48, 36), .46); put(bl(disc((s * 1.18 * s_ + ux * s_, (float(vy(.70)) - vt) * s_), .26 * s_, .055 * s_), 12) * (1 - ek), (214, 150, 112), .30); put(bl(disc((s * 1.45 * s_ + ux * s_, (float(vy(1.5)) - vt) * s_), .22 * s_, .6 * s_), 40), (88, 48, 36), .32); put(bl(poly(D(mir(((985, 470), (1010, 470), (1002, 690), (985, 690)), s)), 6), 8), (104, 58, 42), .25)
        GL[:] = 0; yi = D([t['iris'][:2]])[0][1]
        for s in (1, -1): ixy = D([(t['cx'] + s * (t['iris'][0] - t['cx']), t['iris'][1])])[0]; GL = np.maximum(GL, disc(ixy, t['iris'][2] * sc * .95) * ek * .22)
    # inside of the mouth, below the face in the same picture: dark, a row of teeth, a tongue
    mi_ = np.zeros((MI, pw, 3), np.float32); mi_[:] = (30, 12, 42); yy_ = np.linspace(0, 1, MI)[:, None]; xx_ = np.linspace(-1, 1, pw)[None]; te = (yy_ < .34 - .16 * xx_ ** 2) & (yy_ > .03) & (np.abs(xx_) < .8); mi_[te] = (224, 232, 238); mi_[(np.abs(yy_ - (.34 - .16 * xx_ ** 2)) < .02) & (np.abs(xx_) < .82)] = (60, 40, 70); tg = ((xx_ / .52) ** 2 + ((yy_ - 1.02) / .42) ** 2) < 1; mi_[tg & ~te] = (74, 66, 168); mi_ = cv2.GaussianBlur(mi_, (0, 0), 1.2); TH = ph + 8 + MI; TX = np.zeros((TH, pw, 3), np.float32); TX[:ph] = I; TX[ph:ph + 8] = I[-1:]; TX[ph + 8:] = mi_; TX = np.clip(TX, 0, 255).astype(np.uint8); EM = np.zeros((TH, pw, 3), np.float32); EM[:ph] = I * GL[..., None]; cv2.imwrite(f'/tmp/face_{job}.png', TX)
    # ---- points, normals, triangles
    e2 = .02 * E; nx = -(sz(np.dstack([G[..., 0] + e2, G[..., 1]])) - sz(np.dstack([G[..., 0] - e2, G[..., 1]]))) / (2 * e2); ny = (sz(np.dstack([G[..., 0], G[..., 1] + e2])) - sz(np.dstack([G[..., 0], G[..., 1] - e2]))) / (2 * e2); pn = M(x, y); d1 = 1e-3; qx = -((M(x + d1, y) - M(x - d1, y)) @ w_) / (2 * d1) / E; qy = ((M(x, y + d1) - M(x, y - d1)) @ w_) / (2 * d1) / E; kq = .88 if real else .5; N1 = np.dstack([kq * nx + (1 - kq) * qx, kq * ny + (1 - kq) * qy, np.ones_like(nx)]); N1 /= np.linalg.norm(N1, axis=-1, keepdims=True)
    fo = ok.astype(np.float32); NO = bl(nrm * fo[..., None], .06 * E) / np.maximum(bl(fo, .06 * E), 1e-3)[..., None]; No = np.dstack([cv2.remap(NO[..., i].astype(np.float32), (G[..., 0] - .5).astype(np.float32), (G[..., 1] - .5).astype(np.float32), cv2.INTER_LINEAR) for i in range(3)]); lo = np.linalg.norm(No, axis=-1, keepdims=True); No = np.where(lo > .5, No / np.maximum(lo, 1e-6), N1); ew = sm(e_ * .9)[..., None]; N1 = N1 * ew + No * (1 - ew); N1 /= np.linalg.norm(N1, axis=-1, keepdims=True); wn = lambda q: q[..., 0:1] * g.rt + q[..., 1:2] * g.up + q[..., 2:3] * g.fwd
    uvs = A(np.dstack([x, y])) / [pw, TH]; VP = [back(Q).reshape(-1, 3)]; VN = [wn(N1).reshape(-1, 3)]; VU = [uvs.reshape(-1, 2)]; VA = [sm(np.clip((e_ - .04) / .8, 0, 1)).reshape(-1)]; KP = {k: [back(moved(*d)).reshape(-1, 3)] for k, d in KEY.items()}; idx = np.arange(NR * NC).reshape(NR, NC); Fs = []
    for a in range(NR - 1):
        if a == iM: 
            out_ = np.nonzero(np.abs(x[iM, :-1] + x[iM, 1:]) / 2 > mx + .02)[0]; continue   # the mouth: upper and lower edge are separate rows on the same line
        q0, q1, q2, q3 = idx[a, :-1], idx[a, 1:], idx[a + 1, :-1], idx[a + 1, 1:]; Fs += [np.c_[q0, q2, q1], np.c_[q1, q2, q3]]
    cm = np.nonzero(np.abs(x[iM]) <= mx + .06)[0]; nI = 6; base = NR * NC; tt = np.linspace(0, 1, nI)
    for a, tq in enumerate(tt):
        mixr = lambda q: q[iM, cm] * (1 - tq) + q[iB, cm] * tq; VA.append(np.ones(len(cm))); VP.append(back(mixr(Q) - [0, 0, .012 * E * np.sin(np.pi * tq)])); VN.append(wn(N1[iM, cm])); VU.append(np.stack([np.interp(x[iM, cm], [-mx, mx], [.02, .98]), np.full(len(cm), (ph + 10 + (MI - 14) * tq) / TH)], 1)); [KP[k].append(back(mixr(moved(*d)) - [0, 0, .06 * E * np.sin(np.pi * tq)])) for k, d in KEY.items()]
    ii = base + np.arange(nI * len(cm)).reshape(nI, -1)
    for a in range(nI - 1): q0, q1, q2, q3 = ii[a, :-1], ii[a, 1:], ii[a + 1, :-1], ii[a + 1, 1:]; Fs += [np.c_[q0, q2, q1], np.c_[q1, q2, q3]]
    VP, VN, VU = map(np.vstack, (VP, VN, VU)); F = np.vstack(Fs); f0 = np.cross(VP[F[5, 1]] - VP[F[5, 0]], VP[F[5, 2]] - VP[F[5, 0]]); F = F if f0 @ g.fwd > 0 else F[:, ::-1]; KP = {k: np.vstack(v) - VP for k, v in KP.items()}
    # ---- the old features go behind the new face; the face turns with the head only
    new = {}; texs = dict(g.ov); hd = next(i for i, n in enumerate(g.jn) if re.search(r'(^|[^a-z])(mixamorig:?)?head$', n, 2)); tuck = 0; big = [-1, None]
    for k, inf in enumerate(info):
        if inf is None: continue
        S, ids, isk, nz, lab, tex = inf; mi, pi, P, U, Tt, mat = prims[k]
        if (isk & (nz > .3)).sum() < 60: continue
        at = j['meshes'][mi]['primitives'][pi]['attributes']; dz = S[:, 2] - sz(S[:, :2]); hy = half(S[:, 1]); inside = (np.abs(S[:, 0] - cx) < hy + .02 * E) & (S[:, 1] > ytop + .05 * E) & (S[:, 1] < ybot - .2 * E); tz = dz[Tt[ids]]; hairy = np.zeros(len(ids), bool)
        if job.startswith('semuda'): hairy = (lab[:, 1] - Ls[1] > 13) & (lab[:, 2] - Ls[2] < -9)
        else: hairy = (lab[:, 0] < Ls[0] - 48) & (np.hypot(lab[:, 1] - 128, lab[:, 2] - 128) < 16)
        if ch in HAIR: hc = ls(np.array(HAIR[ch][::-1], float))[0]; hairy |= np.hypot(np.hypot(lab[:, 1] - hc[1], lab[:, 2] - hc[2]), .5 * (lab[:, 0] - hc[0])) < .8 * np.hypot(np.hypot(lab[:, 1] - Ls[1], lab[:, 2] - Ls[2]), .5 * (lab[:, 0] - Ls[0]))
        if ch == 'roger': hairy[:] = False
        if ch in BALD: hairy &= (np.abs(S[Tt[ids]][..., 0].mean(1) - cx) > 1.62 * E) | (S[Tt[ids]][..., 1].mean(1) < ey - opt.get('top', 1.1) * E + .06 * E) | (ch == 'michelle') & (S[Tt[ids]][..., 0].mean(1) > cx + 1.05 * E)
        mid3 = S[Tt[ids]].mean(1); um, vm = (mid3[:, 0] - cx) / E, (mid3[:, 1] - ey) / E; zone = ((np.abs(um) < .42) & (vm > .25)) | ((np.abs(um) < .8) & (vm > 1.1)) | (np.abs(np.abs(um) - 1) < .75) & (np.abs(vm) < .42) & (tz.min(1) < .10 * E)   # nose, mouth, eyes and lashes are never hair here
        zone |= (np.abs(np.abs(um) - .95) < .8) & (np.abs(vm + .36) < .36) & (tz.min(1) < .13 * E) & (tz.max(1) < .3 * E)
        if ch in NEW or job == 'shinichi': zone |= (np.abs(np.abs(um) - .95) < .85) & (vm > -opt.get('top', 1.1) - .03) & (vm < .1) & (tz.min(1) < .14 * E) & (tz.max(1) < (.4 if ch == 'akila' else .24) * E)   # the old sculpted brows
        if ch == 'semuda': zone |= (np.abs(um) < 1.4) & (vm > .25) & ~hairy
        if ch == 'pierre': zone[:] = False   # his bang hangs right down over the nose
        feat = isk | (tz.max(1) < .07 * E) | ~hairy & (tz.min(1) < .3 * E) | zone; feat &= tz.min(1) > -.6 * E; vt_ = np.zeros(len(P), bool); vt_[Tt[ids[feat]].ravel()] = True; dep = np.clip(np.minimum(np.minimum(hy - np.abs(S[:, 0] - cx), S[:, 1] - ytop), ybot - S[:, 1]) / (.2 * E), 0, 1) * (.075 if dn is not None else .035) * E + .004 * E; pull = vt_ & inside & (dz > -dep) & (dz < .7 * E); P2 = P.copy(); P2[pull] -= ((dz + dep)[pull] / kk)[:, None] * g.fwd
        hv = np.zeros(len(P), bool); hv[Tt[ids[hairy & ~feat]].ravel()] = True; hv &= ~vt_ & inside & (dz > -opt.get('lock', .07) * E) & (dz < .045 * E); P2[hv] += ((.045 * E - dz)[hv] / kk)[:, None] * g.fwd   # locks that lie on the face stay in front of it
        if ch == 'rai': mat['doubleSided'] = True   # folded slab of the old eye at the temple
        if ch == 'rai':
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; fm_ = np.zeros((th, tw), np.uint8); wq = (np.abs(um) > .85) & (np.abs(um) < 2.0) & (vm > -.72) & (vm < .6) & (tz.mean(1) > -1.6 * E); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[ids[wq]]]; fm_ = cv2.dilate(fm_, np.ones((5, 5), np.uint8)) > 0; mm_ = fm_ & (np.linalg.norm(ls(tx.reshape(-1, 3))[:, 1:].reshape(th, tw, 2) - Ls[1:], axis=-1) > 9); tx[cv2.dilate(mm_.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & fm_] = np.clip(skin, 0, 255).astype(np.uint8); print('temple cleaned', int(mm_.sum()))
        # the generator baked dirt into the metal and bump maps of the head: skin and hair are neither metal nor dented there
        pb = mat['pbrMetallicRoughness']; hr = ids[(S[Tt[ids]][..., 1].mean(1) < chin + .45 * E) & (tz.mean(1) > -3.4 * E)]; sk_ = ids[(S[Tt[ids]][..., 1].mean(1) < chin + .45 * E) & ~hairy & (tz.mean(1) > -3.4 * E)]
        for key, tset, val in ((pb.get('metallicRoughnessTexture'), hr, (0, 215, 255)), (mat.get('normalTexture'), sk_, (255, 128, 128))):
            if not key or not len(tset): continue
            b2 = j['textures'][key['index']]['source']; t2 = texs.setdefault(b2, g.img(b2).copy()); h2, w2 = t2.shape[:2]; m2 = np.zeros((h2, w2), np.uint8); [cv2.fillConvexPoly(m2, np.round(U[t_] * [w2, h2]).astype(np.int32), 1) for t_ in Tt[tset]]; t2[cv2.dilate(m2, np.ones((3, 3), np.uint8)) > 0] = val
        # loose chips: pieces that stick out of the face and hang on nothing above it go behind it
        key_ = np.unique(np.round(P2 * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); d2 = dz - ((P - P2) @ g.fwd) * kk; vis = [t_ for t_ in Tt[ids] if (d2[t_] > .022 * E).any() and (np.abs(S[t_, 0] - cx) < hy[t_]).any()]; par_ = {}
        def fd(a):
            while par_.setdefault(a, a) != a: par_[a] = par_[par_[a]]; a = par_[a]
            return a
        for t_ in vis:
            o_ = [key_[q] for q in t_ if d2[q] > .022 * E]; [par_.__setitem__(fd(q), fd(o_[0])) for q in o_]
        grp = {}
        for t_ in vis: [grp.setdefault(fd(key_[q]), set()).add(int(q)) for q in t_ if d2[q] > .022 * E]
        chips = 0
        for q in grp.values():
            q = np.array(list(q)); a_, b_ = S[q, :2].min(0), S[q, :2].max(0)
            if ((b_ - a_) < .75 * E).all() and a_[1] > ey - .62 * E and b_[1] < chin - .15 * E and (np.abs(S[q, 0] - cx) < hy[q] - .12 * E).all(): P2[q] -= ((d2[q] + .05 * E) / kk)[:, None] * g.fwd; chips += 1
        print('loose chips tucked', chips)
        if opt.get('chip'):   # a scrap of bang left hanging in the middle of the cheek
            uv_, vv_ = (S[:, 0] - cx) / E, (S[:, 1] - ey) / E; q = (np.abs(uv_) < .98) & (vv_ > .2) & (vv_ < 1.6) & (d2 > 0) & (dz < 1.5 * E); P2[q] -= ((d2[q] + .06 * E) / kk)[:, None] * g.fwd; print('scraps on the cheek', int(q.sum()))
        # the old chin under the sheet's lower edge is lit like the sheet, so no seam shows
        cv_ = np.nonzero(vt_ & (np.abs(S[:, 0] - cx) < .95 * E) & (S[:, 1] > ybot - .45 * E) & (S[:, 1] < chin + .12 * E) & (dz > -.8 * E))[0]
        if len(cv_) and not job.startswith('semuda'):
            nv = g.acc(at['NORMAL']).astype(np.float64).copy(); row = wn(N1[-4]); k_ = np.array([np.argmin(np.abs(G[-4, :, 0] - q)) for q in S[cv_, 0]]); w_n = np.clip((chin + .12 * E - S[cv_, 1]) / (.12 * E), 0, 1)[:, None]; q = nv[cv_] * (1 - w_n) + row[k_] * w_n; nv[cv_] = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); new[at['NORMAL']] = nv.astype(np.float32)
        if ch in NEW:   # leftovers of the old painted eyes and brows beside the new face
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; fm_ = np.zeros((th, tw), np.uint8); sel_ = (np.abs(um) > 1.0) & (np.abs(um) < 1.85) & (vm > -1.0) & (vm < (.4 if ch == 'pierre' else 1.3)) & (np.abs(um) < np.where(vm > .5, 1.7, 1.85)) & (nz > -.15) & (tz.mean(1) > -1.3 * E) & (tz.mean(1) < .25 * E) & ~(hairy & (tz.max(1) > (.06 if ch == 'pierre' else .13) * E)) & ~(hairy & (np.abs(um) > 1.55)); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[ids[sel_]]]; fa = cv2.GaussianBlur(cv2.dilate(fm_, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.6)[..., None] * .95; tx[:] = np.clip(tx * (1 - fa) + skin * fa, 0, 255).astype(np.uint8)
            fm_[:] = 0; [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[ids[isk & (np.abs(um) < 1.5) & (vm < -.75) & (nz > .05)]]]; fa = cv2.GaussianBlur(fm_.astype(np.float32), (0, 0), 2)[..., None] * .75; tx[:] = np.clip(tx * (1 - fa) + skin * fa, 0, 255).astype(np.uint8)   # an even forehead
        if ch == 'roger':   # tails of the old painted brows
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; fm_ = np.zeros((th, tw), np.uint8); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[ids[(np.abs(um) > .85) & (np.abs(um) < 1.75) & (vm > -.95) & (vm < .12) & (nz > -.1) & (tz.mean(1) > -1.6 * E)]]]; fm_ = cv2.dilate(fm_, np.ones((3, 3), np.uint8)) > 0; tx[fm_] = np.clip(tx[fm_] * .08 + skin * .92, 0, 255).astype(np.uint8)
        if opt.get('chinflat'):   # dark scraps on the old chin read as a goatee: plain skin there
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; vb_ = (S[Tt[ids]][..., 1].mean(1) - chin) / E; fq = ids[(np.abs(um) < .75) & (vb_ > -.6) & (vb_ < .22) & (tz.mean(1) > -.75 * E)]; fm_ = np.zeros((th, tw), np.uint8); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[fq]]; fm_ = cv2.dilate(fm_, np.ones((3, 3), np.uint8)); fa = (fm_ > 0)[..., None] * .94; tx[:] = np.clip(tx * (1 - fa) + skin * .97 * fa, 0, 255).astype(np.uint8); print('plain chin', len(fq))
        if opt.get('flat'):   # leftovers of the old painted eyes and blotches between the new face and the ears: plain skin
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; gold = (lab[:, 2] - Ls[2] > 16); hr2 = (lab[:, 1] - Ls[1] > 14) & (lab[:, 2] - Ls[2] < -4); fq = ids[(~hr2 | (mid3[:, 0] > cx) & (um > 1.45) & (vm > -.66) & (vm < -.1) & (job == 'semuda_ponytail')) & ~gold & (np.abs(um) > 1.0) & (np.abs(um) < np.where(vm > .5, 1.6, 1.95)) & (vm > -1.0) & (vm < 1.25) & (nz > -.35) & (tz.mean(1) > -2.4 * E) & (tz.mean(1) < .3 * E)]; fm_ = np.zeros((th, tw), np.uint8); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[fq]]; fm_ = cv2.dilate(fm_, np.ones((3, 3), np.uint8)); fa = (fm_ > 0)[..., None] * .9; tx[:] = np.clip(tx * (1 - fa) + skin * fa, 0, 255).astype(np.uint8); print('plain skin by the ears', len(fq))
        if opt.get('clean') and tex is not None:   # skin colour that had bled onto the bangs
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; hm = np.zeros((th, tw), np.uint8); hq = ids[~feat & (tz.min(1) > .03 * E) & (np.abs(um) < 1.7) & (vm > -1.6) & (vm < 1.0) & (lab[:, 0] < Ls[0] - 12)]; [cv2.fillConvexPoly(hm, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[hq]]; hm = cv2.dilate(hm, np.ones((3, 3), np.uint8)); Lx_ = cv2.cvtColor(tx, cv2.COLOR_BGR2LAB)[..., 0].astype(float); dark = np.median(tx[(hm > 0) & (Lx_ < Ls[0] - 45)], 0); bad = (hm > 0) & (Lx_ > min(Ls[0] - 52, cv2.cvtColor(np.uint8(dark).reshape(1, 1, 3), cv2.COLOR_BGR2LAB)[0, 0, 0] + 34)); bad = cv2.dilate(bad.astype(np.uint8), np.ones((3, 3), np.uint8)) & hm; tx[bad > 0] = (dark * (.85 + .3 * np.random.default_rng(2).random((int(bad.sum()), 1)))).astype(np.uint8); print('bangs cleaned', int(bad.sum()))
        if ch == 'semuda' or job == 'nikki':
            uv_, vv_ = (S[:, 0] - cx) / E, (S[:, 1] - ey) / E; d2 = dz - ((P - P2) @ g.fwd) * kk
            if job in ('semuda', 'semuda_sports'): dp_ = (np.abs(uv_) < 1.15) & (vv_ > .15) & (vv_ < 2.0) & (d2 > -.22 * E) & (d2 < .6 * E) & (S[:, 1] < ybot - .12 * E); P2[dp_] -= ((d2[dp_] + .22 * E) / kk)[:, None] * g.fwd; d2 = dz - ((P - P2) @ g.fwd) * kk
            lk_ = (np.abs(uv_) < 1.45) & (vv_ > -.62) & (vv_ < .3) & (d2 > .01 * E) & ((ch == 'semuda') | (uv_ < 0) & (uv_ > -1.3))   # lock ends stop above her eyes instead of hanging into them
            for _ in range(2): q3 = Tt[lk_[Tt].any(1)].ravel(); q3 = q3[(vv_[q3] > -.62) & (vv_[q3] < .35) & (np.abs(uv_[q3]) < 1.45)]; lk_[q3] = True
            P2[lk_] = P[lk_]
            P2[lk_] += ((vv_[lk_] - (-.62 + (vv_[lk_] + .62) * .12)) * E / kk)[:, None] * g.up; print('lock ends lifted', int(lk_.sum()))
            if 'indices' in j['meshes'][mi]['primitives'][pi] and job in ('semuda', 'nikki'): a_ = j['meshes'][mi]['primitives'][pi]['indices']; new[a_] = Tt[(lk_[Tt].sum(1) < 2) & ~(lk_[Tt].any(1) & (np.abs(np.cross(S[Tt[:, 1]] - S[Tt[:, 0]], S[Tt[:, 2]] - S[Tt[:, 0]])[:, 2]) < .03 * E * E))].reshape(-1, 1).astype(DT[j['accessors'][a_]['componentType']])
            if job == 'semuda_ponytail':   # a shelf of old eyelid sticks out at the temple: relax it into the side of the head
                wk = np.unique(np.round(P2 * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); nW = wk.max() + 1; Pw = np.zeros((nW, 3)); Pw[wk] = P2; V2 = np.zeros((nW, 3)); V2[wk] = S; uu2, vv2 = (V2[:, 0] - cx) / E, (V2[:, 1] - ey) / E; rg = (np.abs(uu2) > 1.18) & (np.abs(uu2) < 2.05) & (vv2 > -.85) & (vv2 < .1) & (V2[:, 2] > np.median(sz(S[inside][:, :2])) - 2.2 * E); isS = np.zeros(nW, bool); hr3 = (lab[:, 1] - Ls[1] > 14) & (lab[:, 2] - Ls[2] < -4); isS[wk[Tt[ids[~hr3]]].ravel()] = True; rg &= isS; ed3 = np.vstack([wk[Tt][:, [0, 1]], wk[Tt][:, [1, 2]], wk[Tt][:, [2, 0]]]); ed3 = np.vstack([ed3, ed3[:, ::-1]]); dg = np.bincount(ed3[:, 0], minlength=nW)
                for _ in range(60): a3 = np.stack([np.bincount(ed3[:, 0], Pw[ed3[:, 1], c_], minlength=nW) for c_ in range(3)], 1) / np.maximum(dg, 1)[:, None]; Pw[rg] = a3[rg]
                P2 = Pw[wk]; S4 = view(P2); u4, v4 = (S4[:, 0] - cx) / E, (S4[:, 1] - ey) / E; dd = S4[:, 2] - sz(S4[:, :2]); bh = (u4 > .9) & (u4 < 1.72) & (v4 > -.8) & (v4 < .05) & (dd > -.05 * E) & (dd < 2.5 * E); m4 = S4[Tt].mean(1); um4, vm4 = (m4[:, 0] - cx) / E, (m4[:, 1] - ey) / E; dm4 = m4[:, 2] - sz(m4[:, :2]); cut = (um4 > .8) & (um4 < 1.62) & (vm4 > -.72) & (vm4 < -.12) & (dm4 > -.03 * E); print('flap', int(cut.sum()), np.round(np.c_[um4, vm4, dm4 / E][cut], 2).tolist()[:8]); a_ = j['meshes'][mi]['primitives'][pi]['indices']; new[a_] = Tt[~cut].reshape(-1, 1).astype(DT[j['accessors'][a_]['componentType']]); P2[bh] -= ((dd[bh] + .05 * E) / kk)[:, None] * g.fwd; print('behind the face', int(bh.sum())); print('temple relaxed', int(rg.sum()))
            if ch != 'semuda': sys.exit('x') if 0 else None
            bi = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; tx = texs.setdefault(bi, tex.copy()); th, tw = tx.shape[:2]; fm_ = np.zeros((th, tw), np.uint8); hr3 = (lab[:, 1] - Ls[1] > 14) & (lab[:, 2] - Ls[2] < -4); [cv2.fillConvexPoly(fm_, np.round(U[t_] * [tw, th]).astype(np.int32), 1) for t_ in Tt[ids[~hr3 & (lab[:, 0] > Ls[0] - 34) & ((np.abs(um) < 1.5) & (vm < -.7) & (vm > -2.6) & (nz > .05) & (tz.max(1) < .12 * E) | (np.abs(um) > 1.15) & (np.abs(um) < 2.0) & (vm > -.85) & (vm < .35) & (job == 'semuda_ponytail'))]]]; fa = cv2.GaussianBlur(cv2.dilate(fm_, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.6)[..., None] * .85; tx[:] = np.clip(tx * (1 - fa) + skin * fa, 0, 255).astype(np.uint8)   # an even forehead
        if ch == 'machai':   # his old chin came to a point under the new jaw: round it off behind the sheet
            lowv = (np.abs(S[:, 0] - cx) < 1.25 * E) & (S[:, 1] > ybot - .10 * E) & (S[:, 1] < chin + .45 * E) & (dz > -1.1 * E); P2[lowv] += ((S[lowv, 1] - (ybot - .10 * E + (S[lowv, 1] - ybot + .10 * E) * .12)) / kk)[:, None] * g.up - (np.maximum(dz[lowv] + .22 * E, 0) / kk)[:, None] * g.fwd; print('chin rounded', int(lowv.sum()))
        if job in ('shinichi', 'rai_sports', 'rai', 'rai_locs'):   # specks of the old painted lashes and brows in front of the new ones
            S5 = view(P2)[Tt]; m5 = S5.mean(1); u5, v5 = (m5[:, 0] - cx) / E, (m5[:, 1] - ey) / E; d5 = m5[:, 2] - sz(m5[:, :2]); a5 = np.abs(np.cross(S5[:, 1] - S5[:, 0], S5[:, 2] - S5[:, 0])[:, 2]); drk = np.zeros(len(Tt), bool); drk[ids] = lab[:, 0] < Ls[0] - (45 if job == 'shinichi' else 14)
            cut5 = drk & (np.abs(v5) < .85) & (d5 > -.12 * E) & ((np.abs(u5) < 1.6) & (d5 < .6 * E) & (a5 < .012 * E * E) if job == 'shinichi' else (np.abs(u5) > 1.2) & (np.abs(u5) < 1.95) & (v5 > -.45) & (d5 < .4 * E)); c5 = Tt[cut5]; P2[c5[:, 1]] = P2[c5[:, 0]]; P2[c5[:, 2]] = P2[c5[:, 0]]; P2[c5.ravel()] -= (.7 * E / kk) * g.fwd; print('specks off', int(cut5.sum()))
        tuck += int(pull.sum()); new[at['POSITION']] = P2.astype(np.float32)
        J1, W1 = g.acc(at['JOINTS_0']), g.acc(at['WEIGHTS_0']).astype(np.float64); W1 /= np.maximum(W1.sum(1, keepdims=True), 1e-9); hw_ = np.clip((chin + .25 * E - S[:, 1]) / (.55 * E), 0, 1) * np.clip((dz + 1.1 * E) / (.6 * E), 0, 1) * (np.abs(S[:, 0] - cx) < 2.1 * E) * (S[:, 1] > ey - 1.8 * E) * vt_
        for v in np.nonzero(hw_ > .001)[0]:
            d_ = {}; [d_.__setitem__(int(a), d_.get(int(a), 0) + b * (1 - hw_[v])) for a, b in zip(J1[v], W1[v])]; d_[hd] = d_.get(hd, 0) + hw_[v]; q = sorted(d_.items(), key=lambda q: -q[1])[:4]; q += [(0, 0.)] * (4 - len(q)); tq = sum(b for _, b in q); J1[v] = [a for a, _ in q]; W1[v] = [b / tq for _, b in q]
        new[at['JOINTS_0']] = J1; dt = DT[j['accessors'][at['WEIGHTS_0']]['componentType']]; new[at['WEIGHTS_0']] = W1.astype(np.float32) if dt == np.float32 else np.round(W1 * np.iinfo(dt).max).astype(dt)
        if vt_.sum() > big[0]: big = [vt_.sum(), (mi, pi, mat)]
    if job == 'mahje_sports':   # a splinter of hair stretched from her brow to her chest
        for mi, pi, P, U, Tt, mat in prims:
            S = view(P); e3 = np.stack([np.linalg.norm(S[Tt[:, a]] - S[Tt[:, b]], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))], 1); m3 = S[Tt].mean(1); bad_ = (e3.max(1) > .8 * E) & (e3.min(1) < .35 * E) & (np.abs(m3[:, 0] - cx) < 2.1 * E) & (m3[:, 1] > ey - 1.2 * E); a_ = j['meshes'][mi]['primitives'][pi]; print('splinters off', int(bad_.sum()))
            if bad_.any() and 'indices' in a_: new[a_['indices']] = Tt[~bad_].reshape(-1, 1).astype(DT[j['accessors'][a_['indices']]['componentType']])
    for k, inf in enumerate(info):
        if inf is None or not opt.get('lash'): continue
        S, ids, isk, nz, lab, tex = inf; mi, pi, P, U, Tt, mat = prims[k]; at = j['meshes'][mi]['primitives'][pi]
        if 'indices' not in at: continue
        m3 = S[Tt[ids]].mean(1); um, vm = np.abs(m3[:, 0] - cx) / E, (m3[:, 1] - ey) / E; dz = m3[:, 2] - sz(m3[:, :2]); hairy = (lab[:, 1] - Ls[1] > 26) & (lab[:, 2] - Ls[2] < -9); off = (um > .93) & (um < 1.2) & (vm > -.85) & (vm < .32) & ~hairy & (dz > opt['lash'] * E) & (dz < .8 * E); keepT = np.ones(len(Tt), bool); keepT[ids[off]] = False; new[at['indices']] = Tt[keepT] if at['indices'] in new and k == 0 and False else (new.get(at['indices']).reshape(-1, 3).astype(int) if at['indices'] in new else Tt[keepT]).reshape(-1, 1).astype(DT[j['accessors'][at['indices']]['componentType']]); print('lash pieces off', int(off.sum()))
    for mi, pi, P, U, Tt, mat in prims:   # Semuda's scalp patch stuck out past her ears as two brown blocks
        S = view(P)
        if str(mat.get('name')).startswith('Semuda original side-palette'):   # and the coat panel behind her neck reached up to her ears
            y2 = np.maximum(S[:, 1], chin + .15 * E); w2 = np.clip(1 - (S[:, 1] - chin) / (.9 * E), 0, 1); x2 = np.clip(S[:, 0] - cx, -.8 * E, .8 * E) * w2 + (S[:, 0] - cx) * (1 - w2); new[j['meshes'][mi]['primitives'][pi]['attributes']['POSITION']] = (P - ((y2 - S[:, 1]) / kk)[:, None] * g.up + ((x2 - S[:, 0] + cx) / kk)[:, None] * g.rt - (np.maximum(S[:, 2] + 1.5 * E, 0) * w2 / kk)[:, None] * g.fwd).astype(np.float32); continue
        if not str(mat.get('name')).startswith('Reconstructed surfaces'): continue
        lim = np.interp(S[:, 1], [ey - 2.2 * E, ey - 1.1 * E], [2.2 * E, 1.28 * E]); ox = S[:, 0] - cx; nx_ = np.clip(ox, -lim, lim); P2 = P + ((nx_ - ox) / kk)[:, None] * g.rt; fz = np.clip((S[:, 1] - (ey - .9 * E)) / (.3 * E), 0, 1); P2 -= (np.maximum(S[:, 2] + .4 * E, 0) * fz / kk)[:, None] * g.fwd; new[j['meshes'][mi]['primitives'][pi]['attributes']['POSITION']] = P2.astype(np.float32); print('scalp patch pulled in', int((np.abs(nx_ - ox) > 1).sum()))
    mi, pi, mat = big[1]; print('grid', len(VP), 'points', len(F), 'triangles | old points tucked', tuck, '| emissive map', 'emissiveTexture' in mat)
    # ---- write it out
    out = bytearray(); keep = {a['bufferView'] for i, a in enumerate(j['accessors']) if i not in new and 'bufferView' in a} | {i['bufferView'] for i in j['images']}
    for k, v in enumerate(j['bufferViews']):
        o_ = v.get('byteOffset', 0); d = g.B[o_:o_ + v['byteLength']] if k in keep else b'\0\0\0\0'; out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
        if k not in keep: v.pop('byteStride', None)
    for bi, tx in texs.items(): v = j['bufferViews'][j['images'][bi]['bufferView']]; d = cv2.imencode('.jpg', tx, [1, 92])[1].tobytes(); out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d; j['images'][bi]['mimeType'] = 'image/jpeg'
    def bv(d, tgt=None): nonlocal out; out += b'\0' * (-len(out) % 4); j['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=len(d), **({'target': tgt} if tgt else {}))); out += d; return len(j['bufferViews']) - 1
    def ac(D_, typ, ct, tgt=34962, mm=False): D_ = np.ascontiguousarray(D_); q = dict(bufferView=bv(D_.tobytes(), tgt), componentType=ct, count=D_.shape[0] if typ != 'SCALAR' else D_.size, type=typ); mm and q.update(min=D_.min(0).tolist(), max=D_.max(0).tolist()); j['accessors'].append(q); return len(j['accessors']) - 1
    for i, D_ in new.items(): a = j['accessors'][i]; a['bufferView'] = bv(np.ascontiguousarray(D_).tobytes(), 34963 if a['type'] == 'SCALAR' else 34962); a.pop('byteOffset', None); a['count'] = len(D_); 'min' in a and a.update(min=D_.min(0).tolist(), max=D_.max(0).tolist())
    def im(I_, q=94): j['images'].append(dict(bufferView=bv(cv2.imencode('.jpg', I_, [1, q])[1].tobytes()), mimeType='image/jpeg')); j['textures'].append(dict(source=len(j['images']) - 1, sampler=len(j['samplers']) - 1)); return len(j['textures']) - 1
    j.setdefault('samplers', []).append(dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)); fm = dict(name='CW_Face', doubleSided=False, alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorTexture=dict(index=im(TX)), metallicFactor=0, roughnessFactor=.8)); EF = mat.get('emissiveFactor', [0, 0, 0]) if 'emissiveTexture' in mat else None
    fm['emissiveTexture'] = dict(index=im(np.clip(np.maximum(TX.astype(np.float32) * (np.mean(EF) if EF else 1), EM), 0, 255).astype(np.uint8), 88)); fm['emissiveFactor'] = [1, 1, 1]; j['materials'].append(fm); J0 = np.zeros((len(VP), 4), np.uint16); J0[:, 0] = hd; W0 = np.zeros((len(VP), 4), np.float32); W0[:, 0] = 1
    pr = dict(attributes=dict(POSITION=ac(VP.astype(np.float32), 'VEC3', 5126, mm=True), NORMAL=ac(VN.astype(np.float32), 'VEC3', 5126), TEXCOORD_0=ac(VU.astype(np.float32), 'VEC2', 5126), JOINTS_0=ac(J0, 'VEC4', 5123), WEIGHTS_0=ac(W0, 'VEC4', 5126), COLOR_0=ac(np.c_[np.ones((len(VP), 3)), np.concatenate(VA)].astype(np.float32), 'VEC4', 5126)), indices=ac(F.astype(np.uint16).ravel(), 'SCALAR', 5123, 34963), material=len(j['materials']) - 1, targets=[dict(POSITION=ac(KP[k].astype(np.float32), 'VEC3', 5126, mm=True)) for k in KEY])
    j['meshes'].append(dict(name='CW_Face', primitives=[pr], weights=[0] * len(KEY), extras=dict(targetNames=list(KEY)))); src = next(i for i, n in enumerate(j['nodes']) if n.get('mesh') == mi); j['nodes'].append(dict(name='CW_Face', mesh=len(j['meshes']) - 1, skin=j['nodes'][src]['skin'])); nn_ = len(j['nodes']) - 1; par = next((n for n in j['nodes'] if src in n.get('children', [])), None); (par['children'] if par else j['scenes'][j.get('scene', 0)]['nodes']).append(nn_)
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); Jb = json.dumps(j, separators=(',', ':')).encode(); Jb += b' ' * (-len(Jb) % 4); dst = OUT + path + '.glb'; open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Jb) + len(out)) + struct.pack('<II', len(Jb), 0x4E4F534A) + Jb + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', path, round((28 + len(Jb) + len(out)) / 1e6, 2), 'MB')
if __name__ == '__main__':
    for q in (JOBS if sys.argv[1] == 'all' else sys.argv[1:]): run(q)
