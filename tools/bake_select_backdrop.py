# Usage: python3 tools/bake_select_backdrop.py assets/stages/bg_stone_corridor.jpg assets/ui/character_select/select_arena.webp
# Character-select arena backdrop: graded stone + red (P1) / blue (P2) light that catches on lit stone; dark centre.
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
W, H = 1920, 1080
im = Image.open(src).convert('RGB')
# cover-crop to 16:9 then resize
w, h = im.size; s = max(W / w, H / h); im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
x0 = (im.width - W) // 2; y0 = (im.height - H) // 2; im = im.crop((x0, y0, x0 + W, y0 + H))
a = np.asarray(im).astype(np.float32) / 255
lum = (a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11)
lum = np.clip(lum, 0, 1) ** 1.15
# local detail (stone carving) boosted: high-pass of luminance
blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255
detail = np.clip(lum + (lum - blur) * 1.4, 0, 1)
stone = np.stack([detail * 1.0, detail * .93, detail * .86], -1) * .6         # warm grey stone, dim
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W; v = yy / H
def pool(cx, cy, rx, ry):
    d = ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2
    return np.exp(-d)
# light pools behind each fighter; light grazes the stone, so it shows mostly where the stone is lit (edges, carving)
catch = np.clip(detail * 1.6, 0, 1) ** 1.3
redL = pool(.10, .58, .26, .55) * 1.0 + pool(.02, .95, .18, .25) * .5
bluL = pool(.90, .58, .26, .55) * 1.0 + pool(.98, .95, .18, .25) * .5
red = np.array([1.0, .14, .10]); blu = np.array([.16, .36, 1.0])
col = stone * (1 - .55 * (redL + bluL)[..., None]).clip(.25, 1)
col += catch[..., None] * (redL[..., None] * red * 1.45 + bluL[..., None] * blu * 1.5)
col += (redL[..., None] * red + bluL[..., None] * blu) * .06                # haze in the air
# dark, quiet centre behind the roster + vignette
centre = np.exp(-(((u - .5) / .2) ** 2 + ((v - .52) / .7) ** 2))
col *= (1 - .78 * centre)[..., None]
vig = np.clip(1 - (((u - .5) / .62) ** 2 + ((v - .5) / .75) ** 2) * .55, .25, 1)
col *= vig[..., None]
# floor falloff: darker toward the bottom so the fighters' feet ring reads
col *= (1 - .35 * np.clip((v - .7) / .3, 0, 1))[..., None]
col = np.clip(col, 0, 1) ** (1 / 1.08)
Image.fromarray((col * 255).astype(np.uint8)).save(out, 'WEBP', quality=80, method=6)
