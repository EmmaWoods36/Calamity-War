#!/usr/bin/env python3
"""Miwa's weapon export holds two mirrored swords side by side (a turnaround picture turned into one model), with her fist in the gap between
them. Keep the half with +Y in the file and centre it on its own grip. usage: keep_one_sword.py in.glb out.glb"""
import json, struct, sys
import numpy as np
T = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
raw = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); b = raw[28 + n:]
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); c = C[a['type']]; return np.ndarray((a['count'], c), t, b, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or c * t.itemsize, t.itemsize)).copy()
p = j['meshes'][0]['primitives'][0]; at = {k: acc(v) for k, v in p['attributes'].items()}; I = (acc(p['indices']) if 'indices' in p else np.arange(len(at['POSITION']))).reshape(-1, 3).astype(int)
keep = I[at['POSITION'][I][:, :, 1].min(1) > 0]; used, inv = np.unique(keep, return_inverse=True); X = at['POSITION'][used]; grip = X[X[:, 2] < X[:, 2].max() * .2]; c = (grip.max(0) + grip.min(0)) / 2; X[:, 0] -= c[0]; X[:, 1] -= c[1]; at = {k: v[used] for k, v in at.items()}; at['POSITION'] = X
out = bytearray(); views, accs = [], []
def add(d, ty, comp=None, tgt=None, **k):
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(d), **({'target': tgt} if tgt else {})}); out.extend(d)
    if comp: accs.append({'bufferView': len(views) - 1, 'componentType': comp, 'type': ty, **k}); return len(accs) - 1
    return len(views) - 1
p['attributes'] = {k: add(v.tobytes(), j['accessors'][p['attributes'][k]]['type'], j['accessors'][p['attributes'][k]]['componentType'], 34962, count=len(v), **({'min': v.min(0).tolist(), 'max': v.max(0).tolist()} if k == 'POSITION' else {})) for k, v in at.items()}
p['indices'] = add(inv.astype(np.uint32).tobytes(), 'SCALAR', 5125, 34963, count=inv.size)
for im in j.get('images', []): v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = add(b[o:o + v['byteLength']], None)
while len(out) % 4: out.append(0)
j['bufferViews'], j['accessors'], j['buffers'] = views, accs, [{'byteLength': len(out)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print(len(I), '->', len(keep), 'triangles', X.min(0).round(3), X.max(0).round(3))
