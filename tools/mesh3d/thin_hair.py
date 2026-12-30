"""Fewer triangles in very dense hair, same look: thin_hair.py file.glb material triangles [p]   (all pieces of that material together end up near that number)
meshoptimizer (npm i meshoptimizer; folder in $MESHOPT with simp.mjs) weighs shading and colour spots too, so every point that is left is one of the original points, untouched."""
import sys, os, subprocess, tempfile, numpy as np; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from glbedit import Ed
f, mat, want = sys.argv[1], sys.argv[2], int(sys.argv[3]); e = Ed(f); mo = os.environ.get('MESHOPT', '/home/claude/mo'); ps = [q for q in e.parts if e.j['materials'][q['mat']]['name'] == mat]; tot = sum(len(q['T']) for q in ps)
for q in ps:
    H = np.ptp(q['P'], axis=0).max(); key = np.c_[(q['P'] / H * 20000).round(), (q['U'] * 8192).round(), (q['N'] * 20).round()]; _, a, iv = np.unique(key, axis=0, return_index=True, return_inverse=True); T = iv.ravel()[q['T']]; d = tempfile.mkdtemp()
    (q['P'][a] / H).astype(np.float32).tofile(d + '/p'); np.c_[q['N'][a], q['U'][a]].astype(np.float32).tofile(d + '/a'); T.astype(np.uint32).tofile(d + '/i')
    print(mat, 'points', len(a), subprocess.run(['node', mo + '/simp.mjs', d, str(int(want * len(q['T']) / tot)), *sys.argv[4:]], capture_output=True, text=True).stdout.strip()); q['T'] = a[np.fromfile(d + '/o', np.uint32).astype(int)].reshape(-1, 3)
e.save(f)
