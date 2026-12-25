# v1.46.2 (Amber: people from the Aries Kingdom are canonically Black or Middle Eastern): Nox and Pierre to the family's brown skin
import sys,json,struct,io,cv2,numpy as np
def rd(p):
    f=open(p,'rb').read(); n=struct.unpack('<I',f[12:16])[0]; j=json.loads(f[20:20+n]); return j,bytearray(f[28+n:])
def wr(p,j,views):
    out=bytearray()
    for v,d in zip(j['bufferViews'],views):
        while len(out)%4: out+=b'\0'
        v['byteOffset']=len(out); v['byteLength']=len(d); out+=d
    while len(out)%4: out+=b'\0'
    j['buffers'][0]['byteLength']=len(out); J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    open(p,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(out))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(out),0x004E4942)+out)
def mask(im,lo=.42,smin=.07,smax=.55,hmin=-14,hmax=33,soft=7):
    f=im.astype(np.float32)/255; h=cv2.cvtColor(f,cv2.COLOR_BGR2HSV); H=(h[...,0]+180)%360-180; S,V=h[...,1],h[...,2]
    m=((H>hmin)&(H<hmax)&(S>smin)&(S<smax)&(V>lo)).astype(np.uint8)
    return m
def tint(im,m,target,ref=None,soft=5,keep=.35):
    f=im.astype(np.float32); L=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32); ref=ref or float(np.percentile(L[m>0],60)); t=np.array(target[::-1],np.float32)
    k=(L/ref)[...,None]; new=t*np.power(np.clip(k,.02,1.6),1.05); new=new*(1-keep*.25)+f*(keep*.25)*(t.mean()/ref)
    a=cv2.GaussianBlur(m.astype(np.float32),(0,0),soft/2.5)[...,None] if soft else m[...,None]; return np.clip(f*(1-a)+new*a,0,255).astype(np.uint8),ref
