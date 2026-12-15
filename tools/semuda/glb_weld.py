"""Merge points that are exact duplicates (same position, normal, UV, colour, joints, weights and shape-key offsets) inside
each primitive of a GLB. The picture does not change: only the point count the graphics card has to skin and shade.
usage: python3 -I glb_weld.py <in.glb> <out.glb> [name_regex]   (default: every primitive)      --report: count only"""
import sys, re, numpy as np
sys.path.insert(0, '/home/claude/tools')
import glbedit
src, dst = sys.argv[1], sys.argv[2]; pat = re.compile(sys.argv[3]) if len(sys.argv) > 3 and not sys.argv[3].startswith('--') else None; report = '--report' in sys.argv
E = glbedit.Edit(src); js = E.js; tot0 = tot1 = 0; tris = 0; rows = []
TGT = {'POSITION': 'VEC3', 'NORMAL': 'VEC3', 'TANGENT': 'VEC4', 'TEXCOORD_0': 'VEC2', 'TEXCOORD_1': 'VEC2', 'COLOR_0': None, 'JOINTS_0': 'VEC4', 'WEIGHTS_0': 'VEC4'}
for m in js['meshes']:
    for pr in m['primitives']:
        if pat and not pat.search(m.get('name', '')): continue
        if pr.get('mode', 4) != 4: continue
        A = {k: E.get(v) for k, v in pr['attributes'].items()}; n = len(A['POSITION']); T = [{k: E.get(v) for k, v in t.items()} for t in pr.get('targets', [])]
        idx = E.get(pr['indices']).astype(np.int64) if 'indices' in pr else np.arange(n)
        key = np.concatenate([np.ascontiguousarray(a).reshape(n, -1).view(np.uint8).reshape(n, -1) for a in list(A.values()) + [a for t in T for a in t.values()]], axis=1)
        # weights whose value is 0 may carry any joint index: make them compare equal
        uq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); keep = first[order]; newidx = rank[inv][idx]
        tot0 += n; tot1 += len(keep); tris += len(idx) // 3; rows.append((m.get('name', ''), n, len(keep)))
        if report or len(keep) == n: continue
        for k, v in pr['attributes'].items():
            acc = js['accessors'][v]; pr['attributes'][k] = E.add(A[k][keep], acc['type'], 34962, minmax=(k == 'POSITION'), normalized=acc.get('normalized', False))
        for ti, t in enumerate(pr.get('targets', [])):
            for k, v in t.items(): acc = js['accessors'][v]; t[k] = E.add(T[ti][k][keep], acc['type'], 34962, minmax=(k == 'POSITION'))
        pr['indices'] = E.add(newidx.astype(np.uint16 if len(keep) < 65535 else np.uint32), 'SCALAR', target=34963)
print(f'primitives {len(rows)} | triangles {tris} | points {tot0} -> {tot1} ({100 * tot1 / max(tot0, 1):.1f}%)')
big = sorted(rows, key=lambda r: -(r[1] - r[2]))[:4]; print('largest savings:', [(r[0][:28], r[1], r[2]) for r in big])
if not report: print('saved', dst, 'binary bytes', E.save(dst))
