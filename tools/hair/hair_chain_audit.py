"""For each model: the hair joints as chains (tree under the head), whether the chains are simple (no branching), how long they are,
and how cleanly the mesh follows them: hair triangles whose three points follow two different chains, or that join a hair point
to a head/body point, get pulled apart when the chains swing (per-loc models have about 0% and under 10%).
usage: python3 hair_chain_audit.py <model.glb> [...]"""
import json, struct, sys, re, collections
import numpy as np
def load(p):
    with open(p,'rb') as f:
        f.read(12); n,_=struct.unpack('<II', f.read(8)); g=json.loads(f.read(n)); rest=f.read()
    return g, rest[8:8+struct.unpack('<I', rest[:4])[0]]
def acc(g, blob, i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; dt=np.dtype({5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]); nc={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride') or dt.itemsize*nc
    arr=np.frombuffer(blob,dt,a['count']*nc,off).reshape(a['count'],nc) if st==dt.itemsize*nc else np.stack([np.frombuffer(blob,dt,nc,off+st*k) for k in range(a['count'])])
    return arr/float(np.iinfo(dt).max) if (a.get('normalized') and dt.kind in 'ui') else arr
for path in sys.argv[1:]:
    g, blob = load(path); nodes=g['nodes']; names=[n.get('name','') for n in nodes]; par={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
    hair=[i for i,x in enumerate(names) if re.match(r'SM_Hair',x)]; hs=set(hair)
    kids=collections.defaultdict(list)
    for i in hair:
        if par.get(i) in hs: kids[par[i]].append(i)
    roots=[i for i in hair if par.get(i) not in hs]; root_of={}
    def mark(i,r):
        root_of[i]=r
        for c in kids[i]: mark(c,r)
    for r in roots: mark(r,r)
    def depth(i): return 1+max([depth(c) for c in kids[i]], default=0)
    branching=[r for r in roots if any(len(kids[i])>1 for i in hair if root_of[i]==r)]
    leaves=sum(1 for i in hair if not kids[i])
    under=collections.Counter()
    for r in roots:
        p=par.get(r); under[re.sub(r'^mixamorig:?','',names[p]) if p is not None else '?']+=1
    # weights
    tot=0; hairpts=0; mixed=0; rootbound=0; pieces=0; per_chain=collections.Counter(); hair_tri=0; all_tri=0; span=0; joined=0
    for ni,n in enumerate(nodes):
        if 'mesh' not in n or 'skin' not in n: continue
        sk=g['skins'][n['skin']]['joints']; cid=np.array([ (roots.index(root_of[j])+1) if j in root_of else 0 for j in sk]); has=False
        for pr in g['meshes'][n['mesh']]['primitives']:
            J=acc(g,blob,pr['attributes']['JOINTS_0']).astype(int); W=acc(g,blob,pr['attributes']['WEIGHTS_0']).astype(float); tot+=len(W)
            C=cid[J]; nch=len(roots)+1; M=np.zeros((len(W),nch))
            for c in range(4): np.add.at(M,(np.arange(len(W)),C[:,c]),W[:,c])
            hw=M[:,1:].sum(1); isH=hw>.05; hairpts+=int(isH.sum())
            if isH.any():
                has=True; s=np.sort(M[isH,1:],axis=1); mixed+=int((s[:,-2]>.1).sum()) if s.shape[1]>1 else 0; rootbound+=int((M[isH,0]>.5).sum())
                for k,v in zip(*np.unique(M[isH,1:].argmax(1),return_counts=True)): per_chain[k]+=int(v)
            idx=acc(g,blob,pr['indices'])[:,0].astype(int) if 'indices' in pr else np.arange(len(W)); t=idx[:len(idx)//3*3].reshape(-1,3); all_tri+=len(t); hair_tri+=int(isH[t].any(1).sum())
            # per triangle: do its three points follow the same chain?  (the measure that matters for swinging chains apart)
            dom=M[:,1:].argmax(1)+1; dom[~isH]=0; d=dom[t]; allh=(d>0).all(1); anyh=(d>0).any(1)
            span+=int((allh&((d[:,0]!=d[:,1])|(d[:,1]!=d[:,2]))).sum()); joined+=int((anyh&~allh).sum())
        pieces+=has
    deps=[depth(r) for r in roots]
    print(f"{path.split('/')[-1]:38s} chains {len(roots):2d} (joints each {min(deps) if deps else 0}-{max(deps) if deps else 0}, {len(hair)} joints, {leaves} tips) | branching chains {len(branching)} | hang from {dict(under)} | hair points {hairpts:,} in {pieces} piece(s), {hair_tri:,} of {all_tri:,} triangles | blend 2+ chains: {100*mixed/max(hairpts,1):.0f}% | chains with no points: {len(roots)-len(per_chain)} | triangles spanning two chains: {100*span/max(hair_tri,1):.1f}% | triangles joining hair to head/body points: {100*joined/max(hair_tri,1):.1f}%")
