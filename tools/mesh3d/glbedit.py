"""Read a rigged GLB into plain arrays, change anything, write it back. Used by match_base.py."""
import json, struct, re, os, numpy as np, cv2
from facelib import Glb, DT, NC
f32 = np.float32
class G2(Glb):   # also reads sparse arrays (shape keys that move only a few points)
    def acc(s, i):
        a = s.j['accessors'][i]
        if 'sparse' not in a and 'bufferView' in a: return super().acc(i)
        c = NC[a['type']]; dt = DT[a['componentType']]
        if 'bufferView' in a: b = dict(a); b.pop('sparse'); s.j['accessors'].append(b); r = super().acc(len(s.j['accessors']) - 1); s.j['accessors'].pop()
        else: r = np.zeros((a['count'], c), dt)
        if 'sparse' in a:
            z = a['sparse']; rd = lambda q, t, w: np.frombuffer(bytes(s.B), t, z['count'] * w, s.j['bufferViews'][q['bufferView']].get('byteOffset', 0) + q.get('byteOffset', 0)); r[rd(z['indices'], DT[z['indices']['componentType']], 1).astype(int)] = rd(z['values'], dt, c).reshape(-1, c)
        return r
short = lambda x: re.sub(r'^mixamorig[:_]?', '', x)
class Ed:
    def __init__(s, path):
        g = s.g = G2(path); s.j = g.j; s.nodes = g.j['nodes']; s.joints = list(g.joints); s.jn = [short(x) for x in g.jn]; s.up, s.fwd, s.rt = g.up, g.fwd, g.rt; ib = g.acc(g.j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); s.W = np.linalg.inv(ib); v_ = s.pos('LeftArm') - s.pos('RightArm'); i_ = int(np.abs(v_).argmax()); s.rt = np.eye(3)[i_] * np.sign(v_[i_]); s.fwd = np.cross(s.rt, s.up)   # sides from the shoulders: turned-out feet fool the toe test
        s.im = [g.B[(v := g.j['bufferViews'][i['bufferView']]).get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for i in g.j.get('images', [])]; s.mime = [i.get('mimeType', 'image/jpeg') for i in g.j.get('images', [])]
        s.parts = []; node = {n['mesh']: i for i, n in enumerate(s.nodes) if 'mesh' in n}; sk0 = g.j['skins'][0]['joints']
        for mi, m in enumerate(g.j['meshes']):
            for p in m['primitives']:
                a = p['attributes']; P = g.acc(a['POSITION']).astype(float); q = dict(P=P, T=(g.acc(p['indices']).astype(int) if 'indices' in p else np.arange(len(P))).reshape(-1, 3), mat=p.get('material', 0), node=node.get(mi), mesh=mi, name=m.get('name'), names=(m.get('extras') or {}).get('targetNames'))
                q['N'] = g.acc(a['NORMAL']).astype(float) if 'NORMAL' in a else None; q['U'] = g.acc(a['TEXCOORD_0']).astype(f32) if 'TEXCOORD_0' in a else None; q['G'] = g.acc(a['TANGENT']).astype(float) if 'TANGENT' in a else None
                c = g.acc(a['COLOR_0']) if 'COLOR_0' in a else None; q['C'] = None if c is None else (np.c_[c, np.full(len(c), np.iinfo(c.dtype).max if c.dtype != f32 else 1)] if c.shape[1] == 3 else c).astype(float) / (1 if c.dtype == f32 else np.iinfo(c.dtype).max)
                q['skin'] = s.nodes[q['node']].get('skin') if q['node'] is not None else None
                if 'JOINTS_0' in a: J = g.acc(a['JOINTS_0']).astype(int); w = g.acc(a['WEIGHTS_0']).astype(float) / (1 if g.j['accessors'][a['WEIGHTS_0']]['componentType'] == 5126 else np.iinfo(DT[g.j['accessors'][a['WEIGHTS_0']]['componentType']]).max); jl = g.j['skins'][q['skin'] or 0]['joints']; J = J if jl == sk0 else np.array([sk0.index(x) if x in sk0 else 0 for x in jl])[J]; q['J'] = J; q['W'] = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
                else: q['J'] = q['W'] = None
                q['K'] = [(g.acc(t['POSITION']).astype(float), g.acc(t['NORMAL']).astype(float) if 'NORMAL' in t else None) for t in p.get('targets', [])]; s.parts.append(q)
        s.par = {c: i for i, n in enumerate(s.nodes) for c in n.get('children', [])}
    def k(s, name): return s.jn.index(name)
    def pos(s, name): return s.W[s.k(name)][:3, 3]
    def pj(s, k):   # parent joint
        y = s.par.get(s.joints[k])
        while y is not None and y not in s.joints: y = s.par.get(y)
        return None if y is None else s.joints.index(y)
    def under(s, name):   # that joint and everything growing out of it
        h = s.k(name); out = set()
        for k in range(len(s.joints)):
            y = k
            while y is not None and y != h: y = s.pj(y)
            if y == h: out.add(k)
        return out
    def share(s, q, js): return np.zeros(len(q['P'])) if q['J'] is None else (q['W'] * np.isin(q['J'], list(js))).sum(1)
    def pic(s, mat, key='baseColorTexture'):
        m = s.j['materials'][mat]; d = m.get('pbrMetallicRoughness', {}); t = d.get(key) or m.get(key)
        return None if t is None else cv2.imdecode(np.frombuffer(bytes(s.im[s.j['textures'][t['index']]['source']]), np.uint8), 1)
    def addpic(s, a, q=92):
        s.im.append(cv2.imencode('.jpg', a, [1, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, 0x111111])[1].tobytes()); s.mime.append('image/jpeg'); s.j.setdefault('images', []).append({}); s.j.setdefault('textures', []).append(dict(source=len(s.im) - 1)); return len(s.j['textures']) - 1
    def takemat(s, o, m, nm=None):   # a material of another model, pictures included
        M = json.loads(json.dumps(o.j['materials'][m])); M.pop('extensions', None); M['name'] = nm or M.get('name'); s._t = getattr(s, '_t', {})
        for d in (M, M.get('pbrMetallicRoughness', {})):
            for v in d.values():
                if isinstance(v, dict) and 'index' in v:
                    z = (id(o), v['index'])
                    if z not in s._t: t = o.j['textures'][v['index']]; s.im.append(o.im[t['source']]); s.mime.append(o.mime[t['source']]); s.j['images'].append({}); s.j['textures'].append(dict(source=len(s.im) - 1)); s._t[z] = len(s.j['textures']) - 1
                    v['index'] = s._t[z]
        s.j['materials'].append(M); return len(s.j['materials']) - 1
    def setlocal(s, k, W=None):   # node pose from its bind pose
        if W is not None: s.W[k] = W
        p = s.pj(k); n = s.nodes[s.joints[k]]
        if p is None: return
        L = np.linalg.inv(s.W[p]) @ s.W[k]; sc = np.linalg.norm(L[:3, :3], axis=0); R = L[:3, :3] / sc; n.pop('matrix', None); n['translation'] = L[:3, 3].tolist(); n['rotation'] = quat(R).tolist(); n['scale'] = sc.tolist() if np.abs(sc - 1).max() > 1e-4 else [1, 1, 1]
    def addjoint(s, name, W, parent):
        s.nodes.append(dict(name=name)); i = len(s.nodes) - 1; pn = s.joints[parent]; s.nodes[pn].setdefault('children', []).append(i); s.par[i] = pn; s.joints.append(i); s.jn.append(short(name)); s.W = np.concatenate([s.W, W[None]]); s.setlocal(len(s.joints) - 1); return len(s.joints) - 1
    def tidy(s, q):   # drop points no triangle uses
        u, iv = np.unique(q['T'], return_inverse=True); q['T'] = iv.reshape(-1, 3)
        for a in ('P', 'N', 'U', 'G', 'C', 'J', 'W'):
            if q.get(a) is not None: q[a] = q[a][u]
        q['K'] = [(p[u], None if n is None else n[u]) for p, n in q['K']]; return q
    def save(s, dst):
        j = s.j; out = bytearray(); V, A = [], []
        def view(d, tg=None):
            out.extend(b'\0' * (-len(out) % 4)); V.append(dict(buffer=0, byteOffset=len(out), byteLength=len(d), **({'target': tg} if tg else {}))); out.extend(d); return len(V) - 1
        def acc(a, ty, ct, tg=34962, mm=False): a = np.ascontiguousarray(a); A.append(dict(bufferView=view(a.tobytes(), tg), componentType=ct, count=len(a), type=ty, **(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if mm else {}))); return len(A) - 1
        base = next(q for q in s.parts if q['node'] is not None and q['J'] is not None); bn = s.nodes[base['node']]; bpar = s.par.get(base['node']); meshes = []; seen = {}
        for q in s.parts:
            if len(q['T']) == 0: continue
            s.tidy(q); at = dict(POSITION=acc(q['P'].astype(f32), 'VEC3', 5126, mm=True))
            if q['N'] is not None: at['NORMAL'] = acc((q['N'] / np.maximum(np.linalg.norm(q['N'], axis=1, keepdims=True), 1e-9)).astype(f32), 'VEC3', 5126)
            if q['U'] is not None: at['TEXCOORD_0'] = acc(q['U'].astype(f32), 'VEC2', 5126)
            if q.get('G') is not None: at['TANGENT'] = acc(q['G'].astype(f32), 'VEC4', 5126)
            if q.get('C') is not None: at['COLOR_0'] = acc(q['C'].astype(f32), 'VEC4', 5126)
            if q['J'] is not None: at['JOINTS_0'] = acc(np.where(q['W'] > 0, q['J'], 0).astype(np.uint16), 'VEC4', 5123); at['WEIGHTS_0'] = acc(q['W'].astype(f32), 'VEC4', 5126)
            big = len(q['P']) > 65535; pr = dict(attributes=at, indices=acc(q['T'].astype(np.uint32 if big else np.uint16).ravel(), 'SCALAR', 5125 if big else 5123, 34963), material=q['mat'])
            if q['K']: pr['targets'] = [dict(POSITION=acc(p.astype(f32), 'VEC3', 5126, mm=True), **({} if n is None else dict(NORMAL=acc(n.astype(f32), 'VEC3', 5126)))) for p, n in q['K']]
            key = (q['node'], bool(q['K'])) if q['node'] is not None else ('new', q['name'], len(meshes))
            if key in seen: meshes[seen[key]]['primitives'].append(pr); continue
            me = dict(name=q['name'] or 'part', primitives=[pr]); seen[key] = len(meshes)
            if q['K']: me['weights'] = [0] * len(q['K']); me['extras'] = dict(targetNames=q['names'])
            meshes.append(me)
            if q['node'] is not None and not any(k_ != key and k_[0] == q['node'] for k_ in seen): s.nodes[q['node']]['mesh'] = len(meshes) - 1; s.nodes[q['node']]['_m'] = 1
            else: s.nodes.append(dict(name=me['name'], mesh=len(meshes) - 1, _m=1, **({'skin': 0} if q['J'] is not None else {}))); (s.nodes[bpar]['children'] if bpar is not None else j['scenes'][j.get('scene', 0)]['nodes']).append(len(s.nodes) - 1)
        for n in s.nodes:
            if not n.pop('_m', 0): n.pop('mesh', None); n.pop('skin', None)
            elif 'skin' in n: n['skin'] = 0
        j['meshes'] = meshes; sk = j['skins'][0]; sk['joints'] = s.joints; j['skins'] = [sk]; sk['inverseBindMatrices'] = acc(np.linalg.inv(s.W).transpose(0, 2, 1).reshape(-1, 16).astype(f32), 'MAT4', 5126, None)
        used = sorted({p['material'] for m in meshes for p in m['primitives']}); j['materials'] = [j['materials'][k] for k in used]; tx = []
        for m in meshes:
            for p in m['primitives']: p['material'] = used.index(p['material'])
        def refs(d):
            for k_, v in list(d.items()):
                if isinstance(v, dict):
                    if k_.endswith('Texture') and 'index' in v: tx.append(v)
                    refs(v)
        [refs(m) for m in j['materials']]; tu = sorted({v['index'] for v in tx}); iu = sorted({j['textures'][t]['source'] for t in tu}); T2 = [dict(j['textures'][t], source=iu.index(j['textures'][t]['source'])) for t in tu]
        for v in tx: v['index'] = tu.index(v['index'])
        j['textures'] = T2; j['images'] = [dict(bufferView=view(bytes(s.im[i])), mimeType=s.mime[i]) for i in iu]; j['accessors'], j['bufferViews'] = A, V; j.pop('animations', None); out.extend(b'\0' * (-len(out) % 4)); j['buffers'] = [dict(byteLength=len(out))]
        Q = json.dumps(j, separators=(',', ':')).encode(); Q += b' ' * (-len(Q) % 4); open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(Q) + len(out)) + struct.pack('<II', len(Q), 0x4E4F534A) + Q + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('->', dst, round(os.path.getsize(dst) / 1e6, 1), 'MB', sum(len(q['T']) for q in s.parts), 'triangles')
def quat(R):
    t = np.trace(R)
    if t > 0: r = np.sqrt(1 + t) * 2; return np.array([(R[2, 1] - R[1, 2]) / r, (R[0, 2] - R[2, 0]) / r, (R[1, 0] - R[0, 1]) / r, r / 4])
    i = int(np.argmax(np.diag(R))); a, b = (i + 1) % 3, (i + 2) % 3; r = np.sqrt(max(1 + R[i, i] - R[a, a] - R[b, b], 1e-12)) * 2; q = np.zeros(4); q[i] = r / 4; q[a] = (R[a, i] + R[i, a]) / r; q[b] = (R[b, i] + R[i, b]) / r; q[3] = (R[b, a] - R[a, b]) / r; return q
