#!/usr/bin/env python3
"""Give wide sleeves back to the arms (v1.27.21, Malachai).

fix_weights.py moves cloth that sits far from the arm bones in the rest pose onto the torso - right for long coat panels
that hang beside the hands, wrong for wide sleeves: a bell sleeve is far from the bone too, so it got pinned to the body
and stretched into a long point whenever the fist came up. This takes the ORIGINAL auto-rig weights (same vertex order,
e.g. the Tripo FBX converted with the same loader) and, for every vertex the original rig gave mostly to the upper arm
or forearm but the cleaned file has taken off the arm, puts the original weights back. Hand-bound coat panels (the
case fix_weights exists for) are not touched.

  python3 tools/mesh3d/restore_sleeves.py original.glb cleaned.glb out.glb [--report]
"""
import argparse, re, sys
import numpy as np
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from fix_weights import load, save, view, write

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('orig'); ap.add_argument('cleaned'); ap.add_argument('dst'); ap.add_argument('--report', action='store_true')
    o = ap.parse_args()
    jo, bo = load(o.orig); jc, bc = load(o.cleaned)
    Ao = jo['meshes'][0]['primitives'][0]['attributes']; Ac = jc['meshes'][0]['primitives'][0]['attributes']
    Po, _ = view(jo, bo, Ao['POSITION']); Pc, _ = view(jc, bc, Ac['POSITION'])
    assert Po.shape == Pc.shape, 'vertex counts differ'
    same = np.abs(Po - Pc).max(1) < 1e-5   # parts cut out later (e.g. remove_sword.py) are collapsed, so they no longer match
    assert same.mean() > .97, 'vertex layouts differ (%.1f%% match)' % (100 * same.mean())
    no = [jo['nodes'][j].get('name', '') for j in jo['skins'][0]['joints']]; nc = [jc['nodes'][j].get('name', '') for j in jc['skins'][0]['joints']]
    assert no == nc, 'skeletons differ'
    Jo, _ = view(jo, bo, Ao['JOINTS_0']); Wo, _ = view(jo, bo, Ao['WEIGHTS_0'])
    Jc, jm = view(jc, bc, Ac['JOINTS_0']); Wc, wm = view(jc, bc, Ac['WEIGHTS_0'])
    arm = np.array([bool(re.search(r'(Left|Right)(Arm|ForeArm)$', n)) for n in nc])
    limb = np.array([bool(re.search(r'(Left|Right)(Arm|ForeArm|Hand)', n)) for n in nc])
    was = (Wo * arm[Jo.astype(int)]).sum(1); now = (Wc * limb[Jc.astype(int)]).sum(1)
    pick = (was > .5) & (now < .3) & same
    Jc[pick] = Jo[pick]; Wc[pick] = Wo[pick]
    write(bc, Jc, jm); write(bc, Wc, wm); save(o.dst, jc, bc)
    print('restored %d sleeve vertices to the arms -> %s' % (pick.sum(), o.dst))

if __name__ == '__main__': main()
