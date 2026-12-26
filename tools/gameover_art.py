"""Game Over pictures: the empty battlefield (Rai painted out) and each fighter lying on the ground, drawn from three passes of gameover_pose.py (flat colour, normals, light) as ink lines, two-tone shadows and a warm edge light, like Rai's painting."""
import cv2,json,numpy as np,sys
R='/home/claude/calamity-war/assets/ui/'; bg=cv2.imread(R+'gameover_bg.webp').astype(np.float32); H,W=bg.shape[:2]
# ---- battlefield without Rai: take the ground and ruins from the right side, mirrored, and melt it in
m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array([(200,900),(205,690),(340,640),(345,480),(560,470),(600,575),(1080,570),(1350,680),(1340,850),(1200,905),(700,915),(620,885),(380,890)])],255)
out=cv2.inpaint(np.clip(cv2.resize(bg,(W//4,H//4),interpolation=3),0,255).astype(np.uint8),cv2.resize(m,(W//4,H//4),interpolation=0),9,cv2.INPAINT_TELEA); out=cv2.GaussianBlur(cv2.resize(out,(W,H),interpolation=2),(0,0),14).astype(np.float32)
src=bg[640:890,1340:1660]; rng=np.random.default_rng(4); tex=np.zeros((250,W,3),np.float32); wt=np.zeros((250,W,1),np.float32); x=100; k=0
while x<W-60:
    t=src[:,::-1] if k%2 else src; w=np.clip(np.minimum(np.arange(320),319-np.arange(320))/90,0,1)[None,:,None].astype(np.float32); a,b=x,min(W,x+320); tex[:,a:b]+=(t*w)[:,:b-a]; wt[:,a:b]+=w[:,:b-a]; x+=190; k+=1
tex/=np.maximum(wt,1e-3); g=out.copy(); g[640:890]=np.where(wt>.05,tex,g[640:890]); v=np.clip((np.arange(H)-640)/70,0,1)[:,None,None]; out=out*(1-v)+g*v
a=cv2.GaussianBlur(cv2.dilate(m,np.ones((9,9))),(0,0),11).astype(np.float32)[...,None]/255; plain=bg*(1-a)+out*a
fr=np.zeros((H,W),np.uint8); cv2.rectangle(fr,(525,312),(1165,572),255,-1); cv2.rectangle(fr,(640,884),(1050,935),255,-1); cv2.rectangle(fr,(515,466),(652,580),0,-1); f=cv2.GaussianBlur(fr,(0,0),2).astype(np.float32)[...,None]/255; plain=plain*(1-f)+bg*f
# the frame's bottom-left corner sat behind his head: mirror the good right corner
c=bg[470:575,1040:1165][:,::-1]; cw=np.clip(np.minimum((124-np.arange(125))/25,1),0,1)[None,:,None]; plain[470:575,525:650]=plain[470:575,525:650]*(1-cw)+c*cw
cv2.imwrite(R+'gameover_field.webp',np.clip(plain,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
def draw(i):
    A,N,L=[cv2.imread(f'/tmp/ko2/{i}_{n}.png',-1) for n in (0,1,2)]; al=N[...,3].astype(np.float32)/255; n=N[...,:3].astype(np.float32)[...,::-1]/127.5-1; n=cv2.GaussianBlur(n,(0,0),2.2)
    c=A[...,:3].copy()
    for _ in range(3): c=cv2.bilateralFilter(c,9,26,7)          # brush out the fine texture, keep the shapes
    c=c.astype(np.float32); d=n@np.float32([-.30,.80,.52]); st=lambda e,w,x: np.clip((x-e+w)/(2*w),0,1)
    t=.33+.38*st(.30,.03,d)+.34*st(.70,.03,d); t=cv2.GaussianBlur(t,(0,0),.8)[...,None]; tint=np.float32([.92,.80,.98])*(1-t)+np.float32([.80,.95,1.10])*t; o=c*t*tint
    rim=st(.62,.05,n@np.float32([.55,-.62,.0]))*st(.0,.2,1-n[...,2]-.45); o+=(rim[...,None]*np.float32([18,58,120]))*(.35+c.mean(2,keepdims=True)/255)      # ember light from below
    g=N[...,:3].astype(np.float32); e=np.sqrt(sum(cv2.Sobel(g[...,k],cv2.CV_32F,1,0,ksize=3)**2+cv2.Sobel(g[...,k],cv2.CV_32F,0,1,ksize=3)**2 for k in range(3))); ink=np.clip((e-230)/260,0,1)
    q=cv2.GaussianBlur(c,(0,0),1); e2=np.sqrt(sum(cv2.Sobel(q[...,k],cv2.CV_32F,1,0,ksize=3)**2+cv2.Sobel(q[...,k],cv2.CV_32F,0,1,ksize=3)**2 for k in range(3))); ink=np.maximum(ink*.9,np.clip((e2-170)/330,0,1)*.55)
    edge=al-cv2.erode(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))); ink=np.maximum(ink,np.clip(edge,0,1)); ink=cv2.GaussianBlur(ink,(0,0),.7)[...,None]; o=o*(1-ink)+np.float32([10,6,8])*ink
    return np.clip(o,0,255),al
for i in sys.argv[1:]:
    c,al=draw(i); hip,knee=json.load(open(f'/tmp/ko2/{i}.json'))[:2]; yy,xx=np.mgrid[0:900,0:1500].astype(np.float32); d=1 if knee>hip else -1; u=(xx-hip)*d; span=abs(knee-hip)
    t=np.clip((u-span*.7)/(span*1.6),0,1); al=al*(1-.6*t*t*(3-2*t)); ex=xx if d>0 else 1499-xx; al*=np.clip(ex/170,0,1)*np.clip((860-yy)/50,0,1)   # feet and long hair sink into the smoke
    if i=='shanti': t=np.clip((u+170)/150,0,1)[...,None]; c=c*(1-t)+np.float32([26,14,20])*(.6+.4*c/255)*t   # her open coat stays in deep shadow
    o=np.dstack([c*.92,al*255]).astype(np.uint8)[140:860]
    cv2.imwrite(R+f'gameover_{i}.webp',cv2.resize(o,None,fx=.8,fy=.8,interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,88])
