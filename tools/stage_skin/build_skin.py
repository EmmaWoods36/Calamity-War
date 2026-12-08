# Builds assets/ui/stage_select_skin.webp from Amber's Select Battle Stage mockup (mock.png = content crop 2080x1170).
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
BASE = float(sys.argv[1]) if len(sys.argv) > 1 else .36
exec(open('slots.py').read())
im=Image.open('mockup.jpg').convert('RGB'); W,H=im.size
a=np.asarray(im).astype(np.float32)/255
# neutralize the baked purple hover frame on slot -3
q=SLOTS[-3]
ring=Image.new('L',(W,H),0); ImageDraw.Draw(ring).polygon(q,fill=255); ring=ring.filter(ImageFilter.MaxFilter(25))
inner=Image.new('L',(W,H),0); ImageDraw.Draw(inner).polygon(q,fill=255); inner=inner.filter(ImageFilter.MinFilter(3))
ringm=(np.asarray(ring)>0)&(np.asarray(inner)==0)
r,g,b=a[...,0],a[...,1],a[...,2]
purple=ringm&(b>g*1.25)&(r>g*1.05)
mx=np.maximum(np.maximum(r,g),b); bronze=np.stack([mx*.62,mx*.5,mx*.38],-1)*.75
a2=a.copy(); a2[purple]=bronze[purple]
ring2=Image.new('L',(W,H),0); ImageDraw.Draw(ring2).polygon(q,fill=255); ring2=ring2.filter(ImageFilter.MaxFilter(61))
halo=(np.asarray(ring2)>0)&(np.asarray(inner)==0)&(b>g*1.15)&(r>g); a2[halo]*=np.array([.55,.55,.6])
a2[1112:1160,900:1180]*=0.08   # baked pips (live ones are drawn instead)
rgb=Image.fromarray((np.clip(a2,0,1)*255).astype(np.uint8))
L2=(a2[...,0]*.3+a2[...,1]*.55+a2[...,2]*.15)
alpha=np.clip(BASE+L2*2.6,0,1)
def mask(fn,feather):
    m=Image.new('L',(W,H),0); fn(ImageDraw.Draw(m)); return np.asarray(m.filter(ImageFilter.GaussianBlur(feather))).astype(np.float32)/255
band=[(40,350),(210,300),(420,268),(760,238),(1040,212),(1280,238),(1600,268),(1880,312),(2040,345),(2040,714),(1880,738),(1600,772),(1280,802),(1040,808),(760,802),(420,778),(210,748),(40,714)]
alpha=np.maximum(alpha,mask(lambda d:d.polygon(band,fill=255),10))
alpha=np.maximum(alpha,.9*mask(lambda d:d.ellipse((330,800,1750,1000),fill=255),50))
alpha=np.maximum(alpha,.8*mask(lambda d:d.rectangle((300,1000,1800,1080),fill=255),20))
holes=Image.new('L',(W,H),0); hd=ImageDraw.Draw(holes)
for k,qq in SLOTS.items(): hd.polygon(qq,fill=255)
holes=holes.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(.8))
alpha=alpha*(1-np.asarray(holes).astype(np.float32)/255)
out=rgb.convert('RGBA'); out.putalpha(Image.fromarray((alpha*255).astype(np.uint8)))
out.save('../../assets/ui/stage_select_skin.webp', quality=88, method=6)
test=Image.new('RGBA',(W,H),(40,140,90,255)); test.alpha_composite(out); test.convert('RGB').resize((1040,585)).save('skin_check.jpg',quality=80)
