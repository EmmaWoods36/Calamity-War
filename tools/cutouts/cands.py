import glob, os
import numpy as np
from PIL import Image
from rembg import new_session, remove
models = ['isnet-anime', 'isnet-general-use', 'u2net']
sess = {m: new_session(m) for m in models}
os.makedirs('cand', exist_ok=True)
for f in sorted(glob.glob('/home/claude/calamity-war/assets/select_cards/*_select.png')):
    k = os.path.basename(f).replace('_select.png', '')
    if k in ('random', 'awar_aries', 'dante_aries', 'tenagnisha', 'machi'): continue
    im = Image.open(f).convert('RGB'); W, H = im.size
    box = (int(W * .055), int(H * .035), int(W * .945), int(H * .80))
    inner = im.crop(box)
    for m in models:
        dst = f'cand/{k}__{m}.png'
        if os.path.exists(dst): continue
        cut = remove(inner, session=sess[m]); cut.save(dst)
    print(k, flush=True)
