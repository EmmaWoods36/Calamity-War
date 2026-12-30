"""Closed eyelids on the face, not behind it or in the air: every lid point gets the depth of the face at the spot where it ends. Only the lids move.
snap_lids.py file.glb [gap in cm] [grow: lids this much taller at the bottom, cm]"""
import sys, json, struct, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from facelib import DT, NC
from scipy.ndimage import maximum_filter, gaussian_filter
def run(path, gap=.22, grow=0.):
    e = Ed(path); h = (e.pos('Head') - e.pos('LeftFoot')) @ e.up; cm = h / 170; B = np.stack([e.rt, e.up, e.fwd]); O = e.pos('Head'); nm = lambda q: e.j['materials'][q['mat']]['name']
    K = [q for q in e.parts if q['K'] and 'eyeBlink' in (q['names'] or [])]; mv = lambda q: (np.linalg.norm(q['K'][q['names'].index('eyeBlink')][0], axis=1)[np.unique(q['T'])] > 1e-7).mean(); lid = max((q for q in K if nm(q) == 'CW_Face' and len(q['T']) < 2000), key=mv)
    k = lid['names'].index('eyeBlink'); D = lid['K'][k][0]; use = np.zeros(len(lid['P']), bool); use[np.unique(lid['T'])] = True; use &= np.linalg.norm(D, axis=1) > 1e-7; ids = np.where(use)[0]
    R = lambda p: (p - O) @ B.T / cm; st = R(lid['P'][ids]); en = R(lid['P'][ids] + D[ids])
    # the face at blink = 1, seen from the front: a height map, 0.05 cm cells
    c = .05; x0, y0 = en[:, 0].min() - 1.5, en[:, 1].min() - 2; W, H = int((en[:, 0].max() + 1.5 - x0) / c), int((max(st[:, 1].max(), en[:, 1].max()) + 1.5 - y0) / c); Z = np.full((H, W), -99.)
    top = en[:, 2].max() + 3.; near = [q for q in e.parts if q is not lid and not any(w in nm(q) for w in ('Lock', 'Hair', 'hair', 'Fibre', 'Seams'))]
    for q in near:
        if len(q['P']) == len(lid['P']) and not q['K']: continue
        P = R(q['P'] + (q['K'][q['names'].index('eyeBlink')][0] if q['K'] and 'eyeBlink' in (q['names'] or []) else 0)); T = q['T'][~np.isin(q['T'], ids).any(1)] if len(q['P']) == len(lid['P']) else q['T']; t = P[T]
        t = t[(t[..., 2].mean(1) > st[:, 2].min() - 4) & (t[..., 0].max(1) > x0) & (t[..., 0].min(1) < x0 + W * c) & (t[..., 1].max(1) > y0) & (t[..., 1].min(1) < y0 + H * c)]
        for a, b, d in t:
            n = int(min(80, max(np.ptp([a[:2], b[:2], d[:2]], axis=0)) / c * 1.6) + 2); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); s = u + v <= 1; u, v = u[s], v[s]; p = a + (b - a) * u[:, None] + (d - a) * v[:, None]; p = p[p[:, 2] < top]
            i, j_ = ((p[:, 1] - y0) / c).astype(int), ((p[:, 0] - x0) / c).astype(int); o = (i >= 0) & (i < H) & (j_ >= 0) & (j_ < W); np.maximum.at(Z, (i[o], j_[o]), p[o, 2])
    good = Z > -50; print(path, 'lid', len(ids), 'face seen', round(good.mean(), 2)); F = maximum_filter(Z, 5); w = gaussian_filter((F > -50).astype(float), 5); F = gaussian_filter(np.where(F > -50, F, 0), 5) / np.maximum(w, 1e-3); F = np.maximum(F, np.where(good, maximum_filter(Z, 3), -99))
    at = lambda p: F[np.clip(((p[:, 1] - y0) / c).astype(int), 0, H - 1), np.clip(((p[:, 0] - x0) / c).astype(int), 0, W - 1)]
    if grow:
        for s in (1, -1): m = en[:, 0] * s > 0; lo, hi = en[m, 1].min(), en[m, 1].max(); en[m, 1] -= grow * (hi - en[m, 1]) / (hi - lo); mx = en[m, 0].mean(); en[m, 0] = mx + (en[m, 0] - mx) * (1 + .22 * grow)   # and a little wider
    print('  end depth was', (en[:, 2] - at(en)).min().round(2), (en[:, 2] - at(en)).max().round(2)); en[:, 2] = at(en) + gap; fold = at(st); st[:, 2] = np.minimum(st[:, 2], fold - .05)
    back = lambda p: p * cm @ B + O; NP = lid['P'].copy(); NP[ids] = back(st); ND = D.copy(); ND[ids] = back(en) - NP[ids]
    # written in place: positions and the blink shape of the lid points
    raw = bytearray(open(path, 'rb').read()); n0 = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n0]); off = 28 + n0; mi = next(m for m in j['meshes'] for p in m['primitives'] if p.get('targets') and j['materials'][p['material']]['name'] == nm(lid) and j['accessors'][p['indices']]['count'] == 3 * len(lid['T'])); p = next(p for p in mi['primitives'] if p.get('targets') and j['accessors'][p['indices']]['count'] == 3 * len(lid['T']))
    def view(i):
        a = j['accessors'][i]; assert 'sparse' not in a and a['componentType'] == 5126, 'sparse'; v = j['bufferViews'][a['bufferView']]; return np.ndarray((a['count'], 3), np.float32, raw, off + v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or 12, 4))
    PV = view(p['attributes']['POSITION']); assert np.abs(PV[ids] - lid['P'][ids]).max() < 1e-3; PV[ids] = NP[ids]; view(p['targets'][k]['POSITION'])[ids] = ND[ids]; open(path, 'wb').write(raw)
if __name__ == '__main__': run(sys.argv[1], *(float(x) for x in sys.argv[2:]))
