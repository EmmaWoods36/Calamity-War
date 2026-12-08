import os, json
import numpy as np
from PIL import Image, ImageFilter
PICK = dict(adrian='A', dante='F', akila='A', diastre='A', akira='A', diego='A', awar='F', esther='G', baburu='G', goro='F', daisuke='A',
            machai='G', dammo='G', mahje='U', danpen_shikake='G', malachai='U', danpen_tokei='U', mammon='F', mani='A', rikku='A', michelle='G',
            roger='U', miwa='F', rose='A', nico='A', seccla_aries='A', nikki='U', semuda='U', nox_aries='A', shanti='G', pierre='F', shinichi='A',
            rai='A', tenganisha='A', raijin='F', yuta='X')
PICK.update(akila='X', semuda='X')
# extra solid shapes (inner-crop fractions: cx, cy, rx, ry) for hair the models can't separate from a dark background
EXTRA = {'akila': [(.5, .245, .40, .245)]}
M = {'A': 'isnet-anime', 'G': 'isnet-general-use', 'U': 'u2net'}
out_dir = '/home/claude/calamity-war/assets/cutouts'
for f in os.listdir(out_dir): os.remove(os.path.join(out_dir, f))
manifest = {}
for k, p in PICK.items():
    im = Image.open(f'/home/claude/calamity-war/assets/select_cards/{k}_select.png').convert('RGB'); W, H = im.size
    box = (int(W * .055), int(H * .035), int(W * .945), int(H * .80))
    inner = im.crop(box); w, h = inner.size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # soft feathered card art (the painted aura around them), fading out at the edges and the bottom
    e = np.sqrt(((xx / w - .5) / .5) ** 2 + ((yy / h - .42) / .62) ** 2)
    feather = np.clip((1.0 - e) / .35, 0, 1) * np.clip((h * .98 - yy) / (h * .3), 0, 1)
    # hard fade at the crop edges and top corners so no trace of the card's frame survives
    edge = np.clip(np.minimum(xx, w - 1 - xx) / (w * .075), 0, 1) * np.clip((yy - h * .025) / (h * .05), 0, 1)
    e2 = np.sqrt(((xx / w - .5) / .56) ** 2 + ((yy / h - .5) / .62) ** 2); corner = np.clip((1.08 - e2) / .12, 0, 1)
    edge = edge * np.where(yy < h * .5, corner, 1)
    feather = feather * edge
    if p == 'F':
        al = feather
    else:
        if p == 'X':   # union of all three models with the holes filled (keeps hair, and eyes don't get punched out)
            from scipy import ndimage
            cut = np.max([np.asarray(Image.open(f'cand/{k}__{mm}.png').convert('RGBA')).astype(np.float32)[..., 3] / 255 for mm in M.values()], axis=0)
            for (cx, cy, rx, ry) in EXTRA.get(k, []):
                ee = np.sqrt(((xx / w - cx) / rx) ** 2 + ((yy / h - cy) / ry) ** 2); cut = np.maximum(cut, np.clip((1 - ee) / .08, 0, 1))
            solid = ndimage.binary_fill_holes(cut > .35)
            cut = np.maximum(cut, ndimage.gaussian_filter(solid.astype(np.float32), 1.2))
        else:
            cut = np.asarray(Image.open(f'cand/{k}__{M[p]}.png').convert('RGBA')).astype(np.float32)[..., 3] / 255
        cut[cut < .1] = 0
        cut *= np.clip((h * .99 - yy) / (h * .16), 0, 1)
        al = np.maximum(cut * edge, feather * .32)
    rgba = np.dstack([np.asarray(inner).astype(np.float32), al * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA').resize((720, int(h * 720 / w)), Image.LANCZOS)
    img.save(f'{out_dir}/{k}.webp', quality=86, method=6)
    manifest[k] = 'soft' if p == 'F' else 'cut'
for alias, src in dict(machi='machai', tenagnisha='tenganisha', awar_aries='awar', dante_aries='dante').items():
    manifest[alias] = manifest[src]
    Image.open(f'{out_dir}/{src}.webp').save(f'{out_dir}/{alias}.webp', quality=86, method=6)
json.dump(manifest, open(f'{out_dir}/manifest.json', 'w'), indent=0)
tot = sum(os.path.getsize(os.path.join(out_dir, f)) for f in os.listdir(out_dir))
print(len(manifest), 'cutouts,', tot // 1024, 'KB total')
