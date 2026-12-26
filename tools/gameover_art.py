"""Game Over pictures: the empty battlefield (Rai painted out) and each fighter lying on the ground, darkened to match."""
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
for i in sys.argv[1:]:
    p=cv2.imread(f'/tmp/ko/{i}_0.png',-1).astype(np.float32); al=p[...,3]/255; hip,knee=json.load(open(f'/tmp/ko/{i}.json'))[:2]
    yy,xx=np.mgrid[0:900,0:1500].astype(np.float32); t=np.clip((xx-hip+60)/(knee-hip+330),0,1); al*=1-.86*(t*t*(3-2*t)); al*=np.clip(xx/160,0,1)*np.clip((800-yy)/60,0,1)   # from the waist on they sink into the smoke
    c=p[...,:3]; l=c.mean(2,keepdims=True); c=l+(c-l)*.86; c*=np.float32([.62,.62,.80]); c=255*(c/255)**1.12
    if i=='shanti': t=np.clip((xx-hip+170)/150,0,1)[...,None]; c=c*(1-t)+np.float32([26,14,20])*(.6+.4*c/255)*t   # her open coat stays in deep shadow
    o=np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8); o=o[260:800]; print(i,o.shape)
    cv2.imwrite(R+f'gameover_{i}.webp',cv2.resize(o,None,fx=.75,fy=.75,interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,86])
