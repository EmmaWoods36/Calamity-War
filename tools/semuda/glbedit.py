"""Small, careful GLB editing helpers: read accessors as arrays, replace a primitive's data, drop what is no longer
referenced, and write the file back compactly. Node tree, skins, materials, extras and pictures are left as they are."""
import json, struct
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
CTI = {np.dtype(v): k for k, v in CT.items()}

def load(path):
    raw = open(path, 'rb').read(); assert raw[:4] == b'glTF'; off = 12; js = None; b = b''
    while off < len(raw):
        ln, typ = struct.unpack('<I4s', raw[off:off + 8]); body = raw[off + 8: off + 8 + ln]; off += 8 + ln
        if typ == b'JSON': js = json.loads(body)
        elif typ[:3] == b'BIN': b = body
    return js, b

def arr(js, b, i):
    a = js['accessors'][i]; assert 'sparse' not in a, 'sparse accessors are not handled'
    v = js['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != dt.itemsize * n:
        out = np.empty((a['count'], n), dt)
        for k in range(a['count']): out[k] = np.frombuffer(b, dt, n, o + k * st)
    else: out = np.frombuffer(b, dt, a['count'] * n, o).reshape(a['count'], n).copy()
    return out[:, 0] if n == 1 else out

class Edit:
    """Holds the JSON and every buffer view's bytes. New data is appended as new views; save() drops unreferenced accessors and views."""
    def __init__(s, path):
        s._new = {}; s.js, b = load(path); s.views = [bytes(b[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]) for v in s.js['bufferViews']]; s.b = b
    def get(s, i): return s._new[i] if i in s._new else arr(s.js, s.b, i)
    def add(s, a, typ, target=None, minmax=False, normalized=False):
        a = np.ascontiguousarray(a); data = a.tobytes(); v = {'buffer': 0, 'byteLength': len(data)}
        if target: v['target'] = target
        s.js['bufferViews'].append(v); s.views.append(data)
        acc = {'bufferView': len(s.views) - 1, 'componentType': CTI[a.dtype], 'count': int(a.shape[0]), 'type': typ}
        if normalized: acc['normalized'] = True
        if minmax: acc['min'] = [float(x) for x in a.reshape(a.shape[0], -1).min(0)]; acc['max'] = [float(x) for x in a.reshape(a.shape[0], -1).max(0)]
        s.js['accessors'].append(acc); s._new[len(s.js['accessors']) - 1] = a; return len(s.js['accessors']) - 1
    def used_accessors(s):
        js = s.js; u = set()
        for m in js.get('meshes', []):
            for p in m['primitives']:
                u.update(p['attributes'].values())
                if 'indices' in p: u.add(p['indices'])
                for t in p.get('targets', []): u.update(t.values())
        for sk in js.get('skins', []):
            if 'inverseBindMatrices' in sk: u.add(sk['inverseBindMatrices'])
        for an in js.get('animations', []):
            for sm in an['samplers']: u.add(sm['input']); u.add(sm['output'])
        return u
    def save(s, path):
        js = s.js; used = sorted(s.used_accessors()); amap = {o: n for n, o in enumerate(used)}
        for m in js.get('meshes', []):
            for p in m['primitives']:
                p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] = amap[p['indices']]
                if 'targets' in p: p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p['targets']]
        for sk in js.get('skins', []):
            if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
        for an in js.get('animations', []):
            for sm in an['samplers']: sm['input'] = amap[sm['input']]; sm['output'] = amap[sm['output']]
        js['accessors'] = [js['accessors'][o] for o in used]
        vused = sorted({a['bufferView'] for a in js['accessors']} | {im['bufferView'] for im in js.get('images', []) if 'bufferView' in im})
        vmap = {o: n for n, o in enumerate(vused)}; out = bytearray(); nv = []
        for o in vused:
            while len(out) % 4: out.append(0)
            v = dict(js['bufferViews'][o]); v['byteOffset'] = len(out); v['byteLength'] = len(s.views[o]); out += s.views[o]; nv.append(v)
        while len(out) % 4: out.append(0)
        for a in js['accessors']: a['bufferView'] = vmap[a['bufferView']]
        for im in js.get('images', []):
            if 'bufferView' in im: im['bufferView'] = vmap[im['bufferView']]
        js['bufferViews'] = nv; js['buffers'] = [{'byteLength': len(out)}]
        j = json.dumps(js, separators=(',', ':'), ensure_ascii=False).encode('utf-8'); j += b' ' * ((4 - len(j) % 4) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(out))); f.write(struct.pack('<I4s', len(j), b'JSON')); f.write(j); f.write(struct.pack('<I4s', len(out), b'BIN\x00')); f.write(bytes(out))
        return len(out)
