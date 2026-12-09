#!/usr/bin/env python3
"""Calamity War rig audit (v1.01).

Audits every rigged GLB listed in assets/models3d/index.json (base models and transformation forms):
skeleton (bone count, naming, missing standard bones, hierarchy), rest pose (T or A pose, up axis, facing), bind
orientation compared with a reference rig (decides whether one clip can drive every model), symmetry, proportions,
skin weights (influences, normalisation, leftover arm-bound vertices far from the arm), and budgets (triangles,
materials, texture sizes, file size).

  python3 tools/rig_audit.py                 # prints a table, writes docs/rig_audit.csv and docs/rig_audit.json
  python3 tools/rig_audit.py --ref rai       # reference rig for bind-orientation comparison (default rai)
"""
import argparse, json, os, re, struct, sys, csv
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'mesh3d'))
import fix_weights as fw   # load(), view()

ROOT = os.path.join(os.path.dirname(__file__), '..')
A = os.path.join(ROOT, 'assets', 'models3d')
STD = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End',
       'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
       'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']
FINGERS = [f'{s}Hand{f}{i}' for s in ('Left', 'Right') for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'LeftShoulder': 'Spine2', 'RightShoulder': 'Spine2',
          'LeftArm': 'LeftShoulder', 'LeftForeArm': 'LeftArm', 'LeftHand': 'LeftForeArm', 'RightArm': 'RightShoulder', 'RightForeArm': 'RightArm',
          'RightHand': 'RightForeArm', 'LeftUpLeg': 'Hips', 'LeftLeg': 'LeftUpLeg', 'LeftFoot': 'LeftLeg', 'RightUpLeg': 'Hips', 'RightLeg': 'RightUpLeg', 'RightFoot': 'RightLeg'}
ARM = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand']

def norm(n): return re.sub(r'^mixamorig[:_]?', '', n)

def png_jpg_size(b):
    if b[:8] == b'\x89PNG\r\n\x1a\n': return struct.unpack('>II', b[16:24])
    if b[:2] == b'\xff\xd8':
        i = 2
        while i < len(b) - 9:
            if b[i] != 0xFF: i += 1; continue
            m = b[i + 1]
            if m in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack('>HH', b[i + 5:i + 9]); return (w, h)
            i += 2 + struct.unpack('>H', b[i + 2:i + 4])[0]
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP': return None
    return None

def quat_angle(a, b):
    d = abs(float(np.dot(a, b))); return float(np.degrees(2 * np.arccos(min(1, d))))

def audit(path, ref=None):
    js, bin_ = fw.load(path)
    out = {'file_mb': round(os.path.getsize(path) / 1e6, 2)}
    tris = verts = 0
    for m in js.get('meshes', []):
        for p in m['primitives']:
            n = js['accessors'][p['attributes']['POSITION']]['count']; verts += n
            tris += (js['accessors'][p['indices']]['count'] if 'indices' in p else n) // 3
    out.update(tris=tris, verts=verts, materials=len(js.get('materials', [])))
    sizes = []
    for im in js.get('images', []):
        if 'bufferView' in im:
            bv = js['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
            s = png_jpg_size(bytes(bin_[o:o + min(bv['byteLength'], 65536)])); sizes.append(s)
    out['textures'] = len(sizes); out['max_tex'] = max((max(s) for s in sizes if s), default=0)
    if not js.get('skins'): out['rigged'] = False; return out
    out['rigged'] = True
    skin = js['skins'][0]; jn = skin['joints']; names = [norm(js['nodes'][j]['name']) for j in jn]
    out['bones'] = len(jn); out['naming'] = 'mixamo' if all(js['nodes'][j]['name'].startswith('mixamorig') for j in jn[:5]) else 'other'
    have = set(names)
    out['missing_std'] = [b for b in STD if b not in have]
    out['fingers'] = sum(1 for f in FINGERS if f in have)
    # hierarchy
    parent = {}
    for i, n in enumerate(js['nodes']):
        for c in n.get('children', []): parent[c] = i
    nidx = {norm(js['nodes'][j]['name']): j for j in jn}
    out['hierarchy_errors'] = [k for k, v in PARENT.items() if k in nidx and v in nidx and parent.get(nidx[k]) != nidx[v]]
    # bind joint world positions
    ibm, _ = fw.view(js, bin_, skin['inverseBindMatrices'])
    W = np.array([np.linalg.inv(m.reshape(4, 4).T) for m in ibm]); jp = W[:, :3, 3]
    g = lambda k: jp[names.index(k)]
    up = g('Head') - g('Hips'); upi = int(np.argmax(np.abs(up))); out['up_axis'] = 'xyz'[upi] + ('+' if up[upi] > 0 else '-')
    P, _ = fw.view(js, bin_, js['meshes'][0]['primitives'][0]['attributes']['POSITION'])
    foot = P[:, upi].min() if up[upi] > 0 else -P[:, upi].max()
    top = P[:, upi].max() if up[upi] > 0 else -P[:, upi].min()
    H = top - foot; out['height_units'] = round(float(H), 3)
    # facing: toes point forward
    toe = (g('LeftToeBase') - g('LeftFoot')) + (g('RightToeBase') - g('RightFoot')); toe[upi] = 0
    ti = int(np.argmax(np.abs(toe))); out['facing'] = 'xyz'[ti] + ('+' if toe[ti] > 0 else '-')
    # rest pose: upper arm angle below horizontal
    arm = g('LeftForeArm') - g('LeftArm'); vert = arm[upi]; horiz = np.linalg.norm(np.delete(arm, upi))
    out['arm_deg_below_horizontal'] = round(float(np.degrees(np.arctan2(-vert, horiz))), 1)
    out['rest_pose'] = 'T' if out['arm_deg_below_horizontal'] < 15 else 'A' if out['arm_deg_below_horizontal'] < 60 else 'arms-down'
    # symmetry
    side = [i for i in range(3) if i not in (upi, ti)][0]
    worst, wb = 0, ''
    for k in ('Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'):
        a, b = g('Left' + k).copy(), g('Right' + k).copy(); b[side] = 2 * g('Hips')[side] - b[side]
        e = float(np.linalg.norm(a - b)) / H
        if e > worst: worst, wb = e, k
    out['mirror_err_pct'] = round(worst * 100, 1); out['mirror_worst'] = wb
    # proportions (relative to height)
    L = lambda a, b: float(np.linalg.norm(g(a) - g(b))) / H
    out['leg_ratio'] = round(L('LeftUpLeg', 'LeftLeg') + L('LeftLeg', 'LeftFoot'), 3)
    out['arm_ratio'] = round(L('LeftArm', 'LeftForeArm') + L('LeftForeArm', 'LeftHand'), 3)
    out['head_joint_ratio'] = round(float((g('Head')[upi] * (1 if up[upi] > 0 else -1) - foot) / H), 3)
    out['hips_ratio'] = round(float((g('Hips')[upi] * (1 if up[upi] > 0 else -1) - foot) / H), 3)
    # bind local orientation vs reference rig (clip compatibility)
    def localq(name):
        n = js['nodes'][nidx[name]]; return np.array(n.get('rotation', [0, 0, 0, 1]), float)
    out['_localq'] = {b: localq(b).tolist() for b in STD if b in nidx}
    if ref:
        diffs = [quat_angle(np.array(out['_localq'][b]), np.array(ref[b])) for b in out['_localq'] if b in ref]
        out['bind_diff_max_deg'] = round(max(diffs), 1) if diffs else None
        out['bind_diff_mean_deg'] = round(float(np.mean(diffs)), 1) if diffs else None
    # weights
    prim = js['meshes'][0]['primitives'][0]
    Jn, _ = fw.view(js, bin_, prim['attributes']['JOINTS_0']); Wt, _ = fw.view(js, bin_, prim['attributes']['WEIGHTS_0'])
    Wt = Wt.astype(float)
    if Wt.max() > 1.5: Wt = Wt / 255.0
    s = Wt.sum(1); out['weights_unnormalised_pct'] = round(float(np.mean(np.abs(s - 1) > .01) * 100), 2)
    out['max_influences'] = int((Wt > .01).sum(1).max())
    armset = [names.index(b) for b in ARM if b in names] + [i for i, n in enumerate(names) if n.startswith(('LeftHand', 'RightHand'))]
    aw = np.zeros(len(P))
    for k in range(4): aw += np.where(np.isin(Jn[:, k], armset), Wt[:, k], 0)
    def segd(p, a, b):
        ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)
    d = np.minimum.reduce([segd(P, g(s_ + 'Arm'), g(s_ + 'ForeArm')) for s_ in ('Left', 'Right')] +
                          [segd(P, g(s_ + 'ForeArm'), g(s_ + 'Hand')) for s_ in ('Left', 'Right')])
    far = (aw > .5) & (d > .1 * H)
    out['arm_bound_far_pct'] = round(float(far.mean() * 100), 2)   # vertices that still follow the arm from far away (stretch risk)
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--ref', default='rai'); o = ap.parse_args()
    idx = json.load(open(os.path.join(A, 'index.json')))
    files = []
    for cid, e in idx.items():
        if not e.get('glb'): continue
        files.append((cid, 'base', e['glb'], e.get('enabled', True), e.get('note', '')))
        for f, pth in {**e.get('forms', {}), **e.get('storedForms', {})}.items(): files.append((cid, f, pth, e.get('enabled', True), ''))
    ref = audit(os.path.join(A, idx[o.ref]['glb']))['_localq']
    rows = []
    for cid, variant, rel, en, note in files:
        p = os.path.join(A, rel)
        if not os.path.exists(p): continue
        r = audit(p, ref); r.update(id=cid, variant=variant, path=rel, enabled=en, note=note); rows.append(r)
    keys = ['id', 'variant', 'enabled', 'file_mb', 'tris', 'materials', 'textures', 'max_tex', 'rigged', 'bones', 'naming', 'fingers', 'missing_std',
            'hierarchy_errors', 'up_axis', 'facing', 'rest_pose', 'arm_deg_below_horizontal', 'mirror_err_pct', 'mirror_worst', 'leg_ratio', 'arm_ratio',
            'head_joint_ratio', 'hips_ratio', 'bind_diff_max_deg', 'bind_diff_mean_deg', 'max_influences', 'weights_unnormalised_pct', 'arm_bound_far_pct', 'path', 'note']
    os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
    with open(os.path.join(ROOT, 'docs', 'rig_audit.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, keys, extrasaction='ignore'); w.writeheader()
        for r in rows: w.writerow({k: (';'.join(r[k]) if isinstance(r.get(k), list) else r.get(k)) for k in keys})
    json.dump([{k: v for k, v in r.items() if k != '_localq'} for r in rows], open(os.path.join(ROOT, 'docs', 'rig_audit.json'), 'w'), indent=1, default=float)
    print(f"{'id':22s}{'var':14s}{'MB':>6}{'tris':>8}{'tex':>5}{'bones':>6}{'fing':>5} rest  up  face mirr% bindΔ° far%  missing")
    for r in rows:
        if not r.get('rigged'): print(f"{r['id']:22s}{r['variant']:14s} NOT RIGGED"); continue
        print(f"{r['id']:22s}{r['variant']:14s}{r['file_mb']:6.1f}{r['tris']:8d}{r['max_tex']:5d}{r['bones']:6d}{r['fingers']:5d} {r['rest_pose']:5s}{r['up_axis']:4s}{r['facing']:5s}{r['mirror_err_pct']:5.1f}{r['bind_diff_max_deg'] or 0:6.1f}{r['arm_bound_far_pct']:6.2f}  {','.join(r['missing_std'])}")

if __name__ == '__main__':
    main()
