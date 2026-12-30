"""The opened mouth in front of the lips, not half buried in them: mouth_out.py file.glb cm   (only the open shapes move, the resting face does not)"""
import sys, json, struct, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
f, d = sys.argv[1], float(sys.argv[2]); e = Ed(f); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; raw = bytearray(open(f, 'rb').read()); n0 = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n0]); off = 28 + n0
for m in j['meshes']:
    for p in m['primitives']:
        if not p.get('targets') or j['materials'][p['material']]['name'] != 'CW_Face': continue
        nm = m['extras']['targetNames']; V = []
        for t in p['targets']: a = j['accessors'][t['POSITION']]; v = j['bufferViews'][a['bufferView']]; assert 'sparse' not in a; V.append(np.ndarray((a['count'], 3), np.float32, raw, off + v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or 12, 4)))
        L = lambda k: np.linalg.norm(V[nm.index(k)], axis=1); a = j['accessors'][p['indices']]; v = j['bufferViews'][a['bufferView']]; used = np.zeros(len(V[0]), bool); used[np.frombuffer(bytes(raw), {5123: np.uint16, 5125: np.uint32}[a['componentType']], a['count'], off + v.get('byteOffset', 0) + a.get('byteOffset', 0))] = 1; mouth = used & (L('eyeBlink') < 1e-7)   # the skin shares these arrays: only the mouth's own points
        for k in ('jawOpen', 'pain', 'surprised'): w = mouth & (L(k) > 1e-7); V[nm.index(k)][w] += (e.fwd * d * cm).astype(np.float32); print(k, w.sum())
open(f, 'wb').write(raw)
