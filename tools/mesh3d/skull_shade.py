"""The hidden skull under Nikki's curls was skin all over, so gaps in the hair showed skin. Behind the hairline it takes the colour of the hair. skull_shade.py file.glb"""
import sys, json, struct, numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
p = sys.argv[1]; e = Ed(p); cm = (e.pos('Head') - e.pos('LeftFoot')) @ e.up / 170; B = np.stack([e.rt, e.up, e.fwd]); raw = bytearray(open(p, 'rb').read()); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n])
for m in j['meshes']:
    for q in m['primitives']:
        if j['materials'][q['material']].get('name') != 'CW_Skull': continue
        def view(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5121: np.uint8, 5123: np.uint16}[a['componentType']]; w = {'VEC3': 3, 'VEC4': 4}[a['type']]; return np.ndarray((a['count'], w), t, raw, 28 + n + v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride', 0) or w * t().itemsize, t().itemsize))
        P = (view(q['attributes']['POSITION']).astype(float) - e.pos('Head')) @ B.T / cm; C = view(q['attributes']['COLOR_0']); top = 1 if C.dtype == np.float32 else np.iinfo(C.dtype).max
        k = np.clip((5.2 - P[:, 2] + np.maximum(0, P[:, 1] - 7.5) * 1.2) / 1.6, 0, 1)[:, None]; C[:, :3] = (np.ones(3) * (1 - k) + np.array([.13, .03, .12]) * k) * top; print('hair side', int((k > .5).sum()), 'of', len(k))
open(p, 'wb').write(raw)
