# Training dummy portraits for the VS card and the fight HUD (v1.16, Shun's UAT: Kekkushin showed RANDOM on the VS card
# and a blank HUD diamond). There is no painted art for the dummies, so this frames a render of each one's APPROVED 3D
# model (taken through the game's own character preview) as a head-and-chest bust on the cut-out canvas (720x928).
# No new art: the model is the approved likeness. Input renders: full-body PNGs from the preview, transparent background.
#   python3 tools/dummy_cutouts.py <render dir>    -> assets/cutouts/training_dummy_<type>.webp
import sys, os
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, FACE = 720, 928, .34          # face centre at 34% of the card height (menus-v073.js FACE_Y)
src = sys.argv[1]
for t in ['kekkushin', 'ninja', 'stationary']:
    im = Image.open(os.path.join(src, f'training_dummy_{t}.png')).convert('RGBA')
    a = np.array(im)[..., 3]
    ys, xs = np.where(a > 30); top, bot = ys.min(), ys.max(); fh = bot - top
    head = a[top + int(fh * .04):top + int(fh * .11)]; hx = np.where(head.max(0) > 220)[0]; cx = (hx.min() + hx.max()) / 2   # centre on the head
    span = fh * .58                                                    # head to waist fills the card
    k = H / span; face_y = top + fh * .07                              # roughly the eye line
    big = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(big, (round(W / 2 - cx * k), round(H * FACE - face_y * k)))
    p = os.path.join(ROOT, 'assets/cutouts', f'training_dummy_{t}.webp'); out.save(p, quality=90); print(p)
