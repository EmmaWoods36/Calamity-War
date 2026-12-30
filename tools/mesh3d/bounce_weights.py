"""Weights for engine3d/bounce.js on the four confirmed adult women. Edits only the skin weights near the chest and marks the two bones; everything else in the file stays byte for byte.
bounce_weights.py file.glb radius_scale"""
import sys, json, struct, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; from facelib import DT, NC
def run(path, R=1., src=None, lift=0.):
    e = Ed(src or path); h = (e.pos('Head') - e.pos('LeftFoot')) @ e.up; B = np.stack([e.rt, e.up, e.fwd]); j = e.g.j; H = e.pos('Head')
    cent = {}
    for s in 'LR':
        k = e.k('SM_Chest_' + s); num = np.zeros(3); den = 0
        for q in e.parts:
            if q['J'] is None: continue
            w = (q['W'] * (q['J'] == k)).sum(1)
            for i, (d, n) in enumerate(q['K']):
                if q['names'] and q['names'][i] in ('CW_Semuda_Chest_' + s, 'CW_Adult_Cloth_' + s): w = w + np.linalg.norm(d, axis=1) / h * 100
            num += (q['P'] * w[:, None]).sum(0); den += w.sum()
        cent[s] = B @ (num / den - H) / h
    m = np.array([(abs(cent['L'][0]) + abs(cent['R'][0])) / 2, (cent['L'][1] + cent['R'][1]) / 2 + lift, (cent['L'][2] + cent['R'][2]) / 2]); print(path, 'center', m.round(3)); bad = [i for i, n in enumerate(e.jn) if any(x in n for x in ('Arm', 'Hand', 'Hair', 'Head', 'Leg', 'Foot', 'Neck'))]
    if src and src != path: t = Ed(path); H = t.pos('Head'); B = np.stack([t.rt, t.up, t.fwd]); h = (H - t.pos('LeftFoot')) @ t.up
    raw = bytearray(open(path, 'rb').read()); n0 = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n0]); BIN = bytearray(raw[28 + n0:]); sk = j['skins'][0]['joints']; names = [j['nodes'][x].get('name', '') for x in sk]; tot = {'L': 0, 'R': 0}; done = set()
    def arr(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = np.dtype(DT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or c * dt.itemsize; return np.ndarray((a['count'], c), dt, BIN, o, (st, dt.itemsize)), a
    for mi, me in enumerate(j['meshes']):
        node = next((x for x in j['nodes'] if x.get('mesh') == mi), {}); jl = j['skins'][node.get('skin', 0)]['joints']; nm = [j['nodes'][x].get('name', '') for x in jl]
        for p in me['primitives']:
            at = p['attributes']; key = (at.get('JOINTS_0'), at.get('WEIGHTS_0'))
            if None in key or key in done: continue
            done.add(key); P, _ = arr(at['POSITION']); J, _ = arr(key[0]); W, wa = arr(key[1]); top = 1. if wa['componentType'] == 5126 else np.iinfo(W.dtype).max; v = (np.array(P, float) - H) @ B.T / h; w0 = np.array(W, float) / top; w0 /= np.maximum(w0.sum(1, keepdims=True), 1e-9); bj = np.array([any(x in n for x in ('Arm', 'Hand', 'Hair', 'Head', 'Leg', 'Foot', 'Neck')) for n in nm]); no = (w0 * bj[J]).sum(1)
            for s, sg in (('L', 1), ('R', -1)):
                k = next(i for i, n in enumerate(nm) if n.endswith('SM_Chest_' + s)); d = np.sqrt(((v[:, 0] * sg - m[0]) / (.060 * R)) ** 2 + ((v[:, 1] - m[1]) / (.066 * R)) ** 2 + ((v[:, 2] - m[2]) / (.085 * R)) ** 2); t = np.clip((1. - d) / .72, 0, 1); w = t * t * (3 - 2 * t) * .92 * np.clip(1 - no * 2.2, 0, 1) * (v[:, 2] > m[2] - .06 * R)
                J_, W_ = np.array(J).copy(), w0.copy(); old = (J_ == k); W_[old] = 0; z = W_.sum(1, keepdims=True); ok = z[:, 0] > 1e-6; idx = np.where(((w > .004) | old.any(1)) & ok)[0]
                for i in idx:
                    a = W_[i] / z[i]; c = int(np.argmin(a)); a[c] = 0; a = a / a.sum() * (1 - w[i]); a[c] = w[i]; J_[i, c] = k; W_[i] = a
                w0 = W_; J[:] = J_; tot[s] += int((w > .3).sum())
            W[:] = w0 if top == 1. else np.round(w0 * top).astype(W.dtype)
            if top != 1.: r = np.round(w0 * top).astype(int); r[np.arange(len(r)), r.argmax(1)] += int(top) - r.sum(1); W[:] = r.astype(W.dtype)
    for x in j['nodes']:
        if x.get('name', '').startswith('SM_Chest_'): x['extras'] = dict(x.get('extras') or {}, CW_Bounce=1)
    J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(BIN)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(BIN), 0x004E4942) + BIN); print('  points', tot)
if __name__ == '__main__': run(sys.argv[1], *(float(x) for x in sys.argv[2:3]))
