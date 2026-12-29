# slim_glb.py in.glb out.glb : textures to game size (colour 2048, normal / roughness 1024, JPEG unless they carry real alpha), same picture stored once
import sys,json,struct,io,hashlib
from PIL import Image
def slim(src,dst,col=2048,oth=1024):
    b=open(src,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; V=j['bufferViews']
    use={}
    T=j.get('textures',[])
    for m in j.get('materials',[]):
        p=m.get('pbrMetallicRoughness',{})
        for k,o in (('c',p.get('baseColorTexture')),('o',p.get('metallicRoughnessTexture')),('n',m.get('normalTexture')),('c',m.get('emissiveTexture')),('o',m.get('occlusionTexture'))):
            if o: use.setdefault(T[o['index']]['source'],set()).add(k)
        if 'KHR_materials_specular' in m.get('extensions',{}): del m['extensions']['KHR_materials_specular']; m['extensions'] or m.pop('extensions')
    if 'KHR_materials_specular' in j.get('extensionsUsed',[]): j['extensionsUsed'].remove('KHR_materials_specular'); j['extensionsUsed'] or j.pop('extensionsUsed')
    new={}; seen={}; imgs=[]; remap={}
    for i,im in enumerate(j.get('images',[])):
        if i not in use: continue
        v=V[im['bufferView']]; raw=B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; P=Image.open(io.BytesIO(raw)); alpha=P.mode in('RGBA','LA','P') and P.convert('RGBA').getchannel('A').getextrema()[0]<250
        cap=col if 'c' in use[i] else oth; Q=P.convert('RGBA' if alpha else 'RGB')
        if max(Q.size)>cap: Q=Q.resize((round(Q.width*cap/max(Q.size)),round(Q.height*cap/max(Q.size))),Image.LANCZOS)
        if im.get('mimeType')=='image/jpeg' and max(P.size)<=cap: out,mt=raw,'image/jpeg'
        else:
            o=io.BytesIO()
            if alpha: Q.save(o,'PNG',optimize=True); mt='image/png'
            else: Q.save(o,'JPEG',quality=91 if 'c' in use[i] else 88,subsampling=0); mt='image/jpeg'
            out=o.getvalue()
        h=hashlib.md5(out).hexdigest()
        if h not in seen: seen[h]=len(imgs); imgs.append((im.get('name',''),mt,out))
        remap[i]=seen[h]
    for t in T:
        if t.get('source') in remap: t['source']=remap[t['source']]
        elif 'source' in t: t['source']=0
    imgV={im['bufferView'] for im in j.get('images',[])}; out=bytearray(); nv=[]; vm={}
    for i,v in enumerate(V):
        if i in imgV: continue
        while len(out)%4: out.append(0)
        o=v.get('byteOffset',0); w=dict(v); w['byteOffset']=len(out); out+=B[o:o+v['byteLength']]; vm[i]=len(nv); nv.append(w)
    j['images']=[]
    for nme,mt,d in imgs:
        while len(out)%4: out.append(0)
        j['images'].append({'name':nme,'mimeType':mt,'bufferView':len(nv)}); nv.append({'buffer':0,'byteOffset':len(out),'byteLength':len(d)}); out+=d
    for a in j['accessors']:
        if 'bufferView' in a: a['bufferView']=vm[a['bufferView']]
        for s in ('indices','values'):
            if 'sparse' in a: a['sparse'][s]['bufferView']=vm[a['sparse'][s]['bufferView']]
    while len(out)%4: out.append(0)
    j['bufferViews']=nv; j['buffers']=[{'byteLength':len(out)}]; J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    open(dst,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(out))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(out),0x004E4942)+out)
    return len(b)/1e6,(28+len(J)+len(out))/1e6
if __name__=='__main__': print('%.1f -> %.1f MB'%slim(sys.argv[1],sys.argv[2]))
