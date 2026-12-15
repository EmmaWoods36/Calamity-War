#!/usr/bin/env python3
"""Check a character .glb against docs/LOC_SPEC.md (free-moving locs / braids / strands), and optionally write a tagged copy.

  python3 check_loc_model.py model.glb                 report, exit code 1 if the game would refuse the model
  python3 check_loc_model.py model.glb --tag out.glb   also write a copy whose loc chains carry the cwLocRig / cwLocChains tags
  python3 check_loc_model.py model.glb --height 1.57   the character's height in the game, in metres (for the spacing advice)

Needs Python 3 and numpy. Reads the file only; --tag changes nothing but the custom properties of the first joint of each loc.
The MUST checks are the same ones engine3d/semudaDanglingLocs.js makes when the fight loads; the SHOULD checks are advice."""
import json, struct, sys, re, collections
import numpy as np

PAT = re.compile(r'^SM_Hair_(?:TrueLoc_|SemudaLoose_Loc_)(\d{2,3})_(\d{2})$', re.I)
TIP = re.compile(r'^SM_LocTip_(\d{2,3})$', re.I)
HEAD = re.compile(r'head$', re.I)      # Head, mixamorigHead, mixamorig:Head, J_Bip_C_Head ...
TAILS = ('cwLocTail', 'trueLocTail', 'locTailLocal', 'locTipLocal')


def load(path):
    with open(path, 'rb') as f:
        magic, ver, total = struct.unpack('<4sII', f.read(12))
        if magic != b'glTF': sys.exit('not a .glb file')
        n, kind = struct.unpack('<I4s', f.read(8)); gltf = json.loads(f.read(n)); rest = f.read()
    blob = rest[8:8 + struct.unpack('<I', rest[:4])[0]] if len(rest) >= 8 else b''
    return gltf, blob, rest, (magic, ver, kind)


def accessor(g, blob, i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    dt = np.dtype({5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']])
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride') or dt.itemsize * nc
    if stride == dt.itemsize * nc: arr = np.frombuffer(blob, dt, a['count'] * nc, off).reshape(a['count'], nc)
    else: arr = np.stack([np.frombuffer(blob, dt, nc, off + stride * k) for k in range(a['count'])])
    if a.get('normalized') and dt.kind in 'ui': arr = arr / float(np.iinfo(dt).max)
    return arr


def quat_rot(q, v):
    x, y, z, w = q; u = np.array([x, y, z]); return v + 2 * np.cross(u, np.cross(u, v) + w * v)


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith('-'): sys.exit(__doc__)
    path = args[0]; tag_out = args[args.index('--tag') + 1] if '--tag' in args else None
    height = float(args[args.index('--height') + 1]) if '--height' in args else None
    g, blob, rest, hdr = load(path); nodes = g['nodes']; names = [n.get('name', '') for n in nodes]
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    must, should, info = [], [], []
    per_loc = collections.defaultdict(list)     # the same fault on many locs is reported once, with the loc numbers
    def bad(k, what): per_loc[what].append(k)

    chains = collections.defaultdict(list)
    for i, nm in enumerate(names):
        m = PAT.match(nm)
        if m: chains[int(m.group(1))].append((int(m.group(2)), i))
    if not chains:
        print('No full-length loc joints (SM_Hair_TrueLoc_NN_KK) in this file. The free-loc solver will not look at it.'); sys.exit(1)
    for k in chains: chains[k].sort()
    loc_of = {i: k for k, v in chains.items() for _, i in v}
    two = lambda k: f'{k:02d}'

    # world positions at rest (translation / rotation / scale down the tree)
    world = {}
    def wpos(i):
        if i in world: return world[i]
        n = nodes[i]; t = np.array(n.get('translation', [0, 0, 0]), float)
        if i in parent:
            pp, pq, ps = wpos(parent[i]); pos = pp + quat_rot(pq, t * ps)
            q1 = np.array(n.get('rotation', [0, 0, 0, 1]), float); x1, y1, z1, w1 = pq; x2, y2, z2, w2 = q1
            q = np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])
            sc = ps * np.array(n.get('scale', [1, 1, 1]), float)
        else: pos, q, sc = t, np.array(n.get('rotation', [0, 0, 0, 1]), float), np.array(n.get('scale', [1, 1, 1]), float)
        world[i] = (pos, q, sc); return world[i]

    # ---- MUST: what the game checks when the fight loads
    roots = {k: v[0][1] for k, v in chains.items()}
    tags = {k: (nodes[r].get('extras') or {}) for k, r in roots.items()}
    rig = {k: (e.get('cwLocRig') or e.get('semudaStageRig')) for k, e in tags.items()}
    untagged = [k for k, r in rig.items() if not r]
    if untagged: must.append(f'{len(untagged)} of {len(chains)} locs have no cwLocRig tag on their first joint' + ('' if len(untagged) > 6 else ' (' + ', '.join(map(two, sorted(untagged))) + ')') + '.  Fix: --tag, or add the two custom properties in Blender.')
    elif len(set(rig.values())) > 1: must.append('the locs carry different rig tags: ' + ', '.join(sorted(set(map(str, rig.values())))))
    counts = set((e.get('cwLocChains') if e.get('cwLocChains') is not None else e.get('semudaExpectedChains')) for e in tags.values()) - {None}
    if not untagged and counts != {len(chains)}: must.append(f'the tag says {sorted(counts)} locs, the file has {len(chains)}')
    if not 1 <= len(chains) <= 80: must.append(f'{len(chains)} locs (1 to 80 allowed)')
    for k, v in sorted(chains.items()):
        segs = [s for s, _ in v]; ids = [i for _, i in v]
        if not 2 <= len(v) <= 9: bad(k, 'the wrong number of joints (2 to 9 allowed)')
        if any(segs[a] != segs[a - 1] + 1 for a in range(1, len(segs))): bad(k, 'joints not numbered in order (01, 02, 03 ...)')
        if any(parent.get(ids[a]) != ids[a - 1] for a in range(1, len(ids))): bad(k, 'a joint that is not the child of the one before it')
        if any(np.linalg.norm(nodes[i].get('translation', [0, 0, 0])) < 1e-6 for i in ids[1:]): bad(k, 'a joint sitting exactly on its parent (zero-length link)')
        p = parent.get(ids[0]); hit_head = False
        while p is not None:
            if p in loc_of: bad(k, 'its first joint under another loc'); break
            if HEAD.search(names[p]): hit_head = True; break
            p = parent.get(p)
        if not hit_head and p is None: bad(k, 'its first joint not under the head joint')
    for what, ks in per_loc.items(): must.append((f'loc {two(ks[0])} has ' if len(ks) == 1 else f'{len(ks)} locs have ') + what + ('' if len(ks) == 1 or len(ks) > 8 else ': ' + ', '.join(map(two, sorted(ks)))))

    # weights: every loc must move some part of a mesh
    skins = g.get('skins', []); weight_on = collections.Counter(); mesh_rows = []; total_tri = total_pts = dup_pts = 0; max_inf = 0
    for ni, n in enumerate(nodes):
        if 'mesh' not in n: continue
        sk = skins[n['skin']]['joints'] if 'skin' in n else None; tri = pts = 0; chain_w = collections.Counter(); other_w = collections.Counter()
        for pr in g['meshes'][n['mesh']]['primitives']:
            P = accessor(g, blob, pr['attributes']['POSITION']); pts += len(P)
            tri += (g['accessors'][pr['indices']]['count'] if 'indices' in pr else len(P)) // 3
            if sk is None or 'JOINTS_0' not in pr['attributes']: continue
            J = accessor(g, blob, pr['attributes']['JOINTS_0']).astype(int); W = accessor(g, blob, pr['attributes']['WEIGHTS_0']).astype(float)
            max_inf = max(max_inf, int((W > 1e-3).sum(1).max()))
            for c in range(4):
                on = W[:, c] > 1e-3
                for jj, w in zip(*np.unique(J[on, c], return_counts=True)):
                    node = sk[jj]
                    if node in loc_of: chain_w[loc_of[node]] += int(w); weight_on[loc_of[node]] += int(w)
                    else: other_w[names[node]] += int(w)
        total_tri += tri; total_pts += pts
        if chain_w: mesh_rows.append((n.get('name', ''), tri, pts, sorted(chain_w), [o for o in other_w]))
    dead = sorted(k for k in chains if not weight_on[k])
    if dead: must.append('no mesh is weighted to loc ' + ', '.join(map(two, dead)))

    # ---- SHOULD: advice
    no_tip = []
    for k, v in sorted(chains.items()):
        last = v[-1][1]; e = nodes[last].get('extras') or {}
        if not any(isinstance(e.get(t), list) and len(e[t]) == 3 for t in TAILS) and not any(TIP.match(names[c]) for c in nodes[last].get('children', [])): no_tip.append(k)
    if no_tip: info.append(f'{len(no_tip)} locs have no tip marker (cwLocTail or an SM_LocTip_NN child). The game then continues the last link at 0.8 of its length - fine if the loc mesh ends about there.')
    shared = [r for r in mesh_rows if len(r[3]) > 1]
    if shared: should.append(f'{len(shared)} mesh(es) are weighted to more than one loc (e.g. "{shared[0][0]}" to locs {", ".join(map(two, shared[0][3][:6]))}{"..." if len(shared[0][3]) > 6 else ""}). Locs that share a mesh cannot separate cleanly; one mesh piece per loc is what Semuda has.')
    stray = collections.Counter(o for r in mesh_rows for o in r[4] if not HEAD.search(o))
    if stray: should.append('loc meshes are also weighted to non-head joints: ' + ', '.join(f'{k}' for k, _ in stray.most_common(5)) + '. Only the loc\'s own chain and the head should move a loc.')
    loc_tri = [r[1] for r in mesh_rows if len(r[3]) == 1]
    if loc_tri:
        info.append(f'triangles per loc piece: {min(loc_tri)} to {max(loc_tri)}, median {int(np.median(loc_tri))}; all loc pieces together {sum(r[1] for r in mesh_rows):,} of {total_tri:,} in the file')
        if np.median(loc_tri) > 450: should.append(f'median {int(np.median(loc_tri))} triangles per loc is heavy for phones. Aim for roughly 150 to 400 a loc.')
    if total_tri: info.append(f'whole file: {total_tri:,} triangles, {total_pts:,} points ({total_pts / total_tri:.1f} points per triangle)')
    if total_tri and total_pts / total_tri > 2.2: should.append(f'{total_pts / total_tri:.1f} points per triangle: the triangles do not share points. Merge by distance before export (a shared mesh is near 0.6 to 1.6).')
    if max_inf > 4: should.append(f'up to {max_inf} joints move one point; the game uses 4')
    rp = np.array([wpos(roots[k])[0] for k in sorted(chains)]); span = None
    all_p = [accessor(g, blob, pr['attributes']['POSITION']) for m in g['meshes'] for pr in m['primitives']]
    if all_p:
        allp = np.concatenate(all_p); span = float((allp.max(0) - allp.min(0)).max())
    if len(rp) > 1:
        d = np.linalg.norm(rp[:, None] - rp[None], axis=2); np.fill_diagonal(d, 9); nn = d.min(1)
        unit = (height / span) if (height and span) else None
        txt = f'nearest neighbour at the roots: {nn.min():.4f} to {nn.max():.4f} model units (median {np.median(nn):.4f})'
        if unit: txt += f' = {nn.min() * unit * 1000:.1f} to {nn.max() * unit * 1000:.1f} mm at {height} m'
        info.append(txt)
        if unit and np.median(nn) * unit * 1000 * (1.57 / height) < 7.5: should.append('roots are packed closer than about 9 mm (at 1.57 m). Crowded locs can come to rest crossed over each other.')
    lens = []
    for k, v in sorted(chains.items()): lens.append(sum(np.linalg.norm(wpos(v[a][1])[0] - wpos(v[a - 1][1])[0]) for a in range(1, len(v))))
    info.append(f'{len(chains)} locs, joints per loc: {dict(sorted(collections.Counter(len(v) for v in chains.values()).items()))}; length root to last joint {min(lens):.3f} to {max(lens):.3f} model units')
    front = [k for k, e in tags.items() if e.get('cwLocFront') is True]
    info.append(f'face-framing locs (cwLocFront): {", ".join(map(two, sorted(front))) if front else "none"}')

    print(f'{path}\n'); [print('  info    ' + x) for x in info]; print(); [print('  SHOULD  ' + x) for x in should]; [print('  MUST    ' + x) for x in must]
    print('\n' + ('RESULT: the game will REFUSE this model for free locs (' + str(len(must)) + ' MUST item' + ('s' if len(must) > 1 else '') + ').' if must else 'RESULT: passes every check the game makes. Free locs will switch on.'))

    if tag_out:
        blocking = [m for m in must if 'cwLocRig tag' not in m and 'the tag says' not in m]
        if blocking: sys.exit('\nNot writing a tagged copy: fix the MUST items above first.')
        for k, r in roots.items():
            e = nodes[r].setdefault('extras', {}); e.pop('semudaStageRig', None); e.pop('semudaExpectedChains', None); e['cwLocRig'] = 'free_locs_v1'; e['cwLocChains'] = len(chains)
        js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
        with open(tag_out, 'wb') as f:
            f.write(struct.pack('<4sII', hdr[0], hdr[1], 12 + 8 + len(js) + len(rest))); f.write(struct.pack('<I4s', len(js), hdr[2])); f.write(js); f.write(rest)
        print(f'\nwrote {tag_out}: {len(chains)} locs tagged cwLocRig=free_locs_v1, cwLocChains={len(chains)}. Mesh data untouched.')
    sys.exit(1 if must else 0)


if __name__ == '__main__': main()
