"""Give a Sports or transformed model of a confirmed adult the two chest bones her fight model has, then weight them (bounce_weights.py).
add_bounce.py target.glb fight_model.glb [radius_scale]   Adds bones and skin weights only: no shape or picture changes."""
import sys, json, struct, re, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed; import bounce_weights as bw
OK = {'semuda', 'baburu', 'esther', 'mahje'}   # same list as CONFIRMED_ADULT_WOMEN in engine3d/secondary.js
def add(path):
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); B = bytearray(raw[28 + n:]); N = j['nodes']
    if any(x.get('name', '').startswith('SM_Chest_') for x in N): return
    sp = next(i for i, x in enumerate(N) if re.fullmatch(r'mixamorig:?Spine2', x.get('name', ''))); new = []
    for s in 'LR': N.append({'name': 'SM_Chest_' + s}); new.append(len(N) - 1)
    N[sp].setdefault('children', []).extend(new)
    def put(b, **k): 
        while len(B) % 4: B.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(b), **k}); B.extend(b); return len(j['bufferViews']) - 1
    for sk in j['skins']:
        a = j['accessors'][sk['inverseBindMatrices']]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); m = bytes(B[o:o + 64 * a['count']]); k = sk['joints'].index(sp)
        j['accessors'].append({'bufferView': put(m + m[64 * k:64 * k + 64] * 2), 'componentType': 5126, 'count': a['count'] + 2, 'type': 'MAT4'}); sk['inverseBindMatrices'] = len(j['accessors']) - 1; sk['joints'] += new
    big = max(len(s['joints']) for s in j['skins']) > 256; done = {}
    for me in j['meshes']:
        for p in me['primitives']:
            i = p['attributes'].get('JOINTS_0')
            if i is None or not big or j['accessors'][i]['componentType'] != 5121: continue
            if i not in done:
                a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 4) or 4
                x = np.stack([np.frombuffer(bytes(B[o + r * st:o + r * st + 4]), np.uint8) for r in range(a['count'])]).astype('<u2')
                j['accessors'].append({'bufferView': put(x.tobytes(), target=34962), 'componentType': 5123, 'count': a['count'], 'type': 'VEC4'}); done[i] = len(j['accessors']) - 1
            p['attributes']['JOINTS_0'] = done[i]
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(B)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
if __name__ == '__main__':
    t, src = sys.argv[1:3]; assert t.split('/')[-2] in OK and src.split('/')[-2] == t.split('/')[-2]
    add(t); bw.run(t, float(sys.argv[3]) if len(sys.argv) > 3 else 1., src)
