import numpy as np, os
from PIL import Image
try:
    import cv2
except Exception:
    cv2 = None
src = Image.open('ready.png').convert('RGB')
out = '/home/claude/calamity-war/assets/ui/vs'; os.makedirs(out, exist_ok=True)
def glow(name, box, t0=.18, gain=1.0):
    # levels: push the dim corridor to black so the piece can be screen-blended over any stage
    a = np.asarray(src.crop(box)).astype(np.float32) / 255
    a = np.clip((a - t0) / (1 - t0) * gain, 0, 1)
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
    edge = np.clip(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / 10, 0, 1)[..., None]
    Image.fromarray((a * edge * 255).astype(np.uint8)).save(f'{out}/{name}.webp', quality=92)
glow('logo', (890, 0, 1180, 168), .12)
glow('ready', (762, 168, 1328, 322), .2)
glow('vs', (878, 392, 1192, 700), .2, 1.1)
glow('n3', (748, 922, 848, 1058), .2); glow('n2', (938, 922, 1038, 1058), .2); glow('n1', (1122, 922, 1212, 1058), .2)
glow('dia', (876, 952, 910, 984), .2)
glow('line', (680, 1046, 1400, 1088), .15)
glow('emb1', (16, 18, 117, 117), .12); glow('emb2', (1963, 18, 2064, 117), .12)
glow('rule1', (98, 24, 345, 44), .1); glow('rule2', (1735, 24, 1982, 44), .1)
# the stage plate: keep it solid, erase the baked stage name
p = np.asarray(src.crop((770, 334, 1312, 410))).copy()
h, w = p.shape[:2]
m = np.zeros((h, w), np.uint8); m[14:h - 14, 52:w - 52] = 255
lum = p.mean(axis=2); text = ((lum > 70) & (m > 0)).astype(np.uint8) * 255
if cv2 is not None:
    text = cv2.dilate(text, np.ones((5, 5), np.uint8))
    p = cv2.inpaint(p, text, 6, cv2.INPAINT_TELEA)
else:
    p[text > 0] = np.median(p[m > 0], axis=0)
Image.fromarray(p).save(f'{out}/plate.webp', quality=92)
print(sorted(os.listdir(out)))
