"""Shared helpers for the hair weight repair: read a single-mesh character .glb, weld positions for connectivity, sample the base colour picture."""
import json, struct, re, io, collections
import numpy as np
def load(path):
    with open(path,'rb') as f:
        f.read(12); n,_=struct.unpack('<II', f.read(8)); g=json.loads(f.read(n)); rest=f.read()
    return g, rest[8:8+struct.unpack('<I', rest[:4])[0]]
def acc(g, blob, i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; dt=np.dtype({5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]); nc={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride') or dt.itemsize*nc
    arr=np.frombuffer(blob,dt,a['count']*nc,off).reshape(a['count'],nc) if st==dt.itemsize*nc else np.stack([np.frombuffer(blob,dt,nc,off+st*k) for k in range(a['count'])])
    return arr/float(np.iinfo(dt).max) if (a.get('normalized') and dt.kind in 'ui') else arr
class Model:
    def __init__(self, path):
        self.path=path; self.g, self.blob = g, blob = load(path); nodes=g['nodes']; self.names=[n.get('name','') for n in nodes]
        self.mesh_node=[n for n in nodes if 'mesh' in n][0]; self.skin=g['skins'][self.mesh_node['skin']]['joints']; self.jn=[re.sub(r'^mixamorig:?','',self.names[j]) for j in self.skin]
        self.prim=pr=g['meshes'][self.mesh_node['mesh']]['primitives'][0]
        self.P=acc(g,blob,pr['attributes']['POSITION']).astype(np.float64); self.J=acc(g,blob,pr['attributes']['JOINTS_0']).astype(np.int64); self.W=acc(g,blob,pr['attributes']['WEIGHTS_0']).astype(np.float64)
        self.N=acc(g,blob,pr['attributes']['NORMAL']).astype(np.float64); self.UV=acc(g,blob,pr['attributes']['TEXCOORD_0']).astype(np.float64)
        idx=acc(g,blob,pr['indices'])[:,0].astype(np.int64) if 'indices' in pr else np.arange(len(self.P)); self.T=idx.reshape(-1,3)
        self.isHairJ=np.array([x.startswith('SM_Hair') for x in self.jn]); self.hw=(self.W*self.isHairJ[self.J]).sum(1)
        # welded positions
        key=np.round(self.P,5); _, self.wid = np.unique(key, axis=0, return_inverse=True); self.wid=self.wid.ravel(); self.nw=int(self.wid.max())+1
    def components(self):
        """connected components over welded positions (triangles sharing a position are connected)"""
        parent=np.arange(self.nw)
        def find(a):
            while parent[a]!=a: parent[a]=parent[parent[a]]; a=parent[a]
            return a
        WT=self.wid[self.T]
        for a,b,c in WT:
            ra,rb,rc=find(a),find(b),find(c); m=min(ra,rb,rc); parent[ra]=m; parent[rb]=m; parent[rc]=m
        root=np.array([find(i) for i in range(self.nw)]); _, comp = np.unique(root, return_inverse=True); return comp   # per welded position
    def base_colour(self):
        from PIL import Image
        mat=self.g['materials'][self.prim.get('material',0)]; ti=mat['pbrMetallicRoughness']['baseColorTexture']['index']; im=self.g['images'][self.g['textures'][ti]['source']]; bv=self.g['bufferViews'][im['bufferView']]
        img=np.asarray(Image.open(io.BytesIO(self.blob[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])).convert('RGB')).astype(np.float64)
        h,w=img.shape[:2]; u=np.clip((self.UV[:,0]%1.0)*(w-1),0,w-1).astype(int); v=np.clip((self.UV[:,1]%1.0)*(h-1),0,h-1).astype(int); return img[v,u], img
