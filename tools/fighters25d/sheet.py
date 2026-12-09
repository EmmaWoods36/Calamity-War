"""Slice a character's 3D-style combat pose SHEET (Higgsfield reference pack) into fight poses (v0.84 pilot).

Unlike assets/sprites/, a sheet draws every pose at ONE scale on a shared ground line, so the sheet's own scale is kept:
the standing pose is matched to the canon height (sole to crown) and every other pose keeps its true size relative to it.

  python3 tools/fighters25d/sheet.py rai|nico   ->  assets/fighters/<id>/*.webp + set.json (+ manifest merge)

Pose maps below were made by looking at each sheet; a pose the sheet doesn't have borrows the closest one
(listed in BORROW) and the engine adds motion to tell them apart.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

REF = 'docs/reference_pack_2026-12-07'
OUT = 'assets/fighters'
STAND_PX = 560   # standing figure height in the output

# Each row: (top, ground_row, [(pose, x0, x1, cx)]). Figures are matted per row; every matted piece goes to the pose
# whose centre (cx) is nearest, so overlapping swords/ribbons land with the right figure. x0/x1 only bound the crop.
SHEETS = {
  'rai': {   # 2752x1536, two rows on ground lines 687 / 1468, labels under the lines
    'file': 'rai/combat_poses.png', 'facing': 1, 'stand': 'intro',
    'rows': [
      (10, 686, [('intro', 0, 2752, 265), ('walk_forward', 0, 2752, 855), ('dash', 0, 2752, 1406), ('victory', 0, 2752, 1848), ('jump', 0, 2752, 2182), ('crouch', 0, 2752, 2487)]),
      (760, 1467, [('idle', 0, 2752, 305), ('ko', 0, 2752, 895), ('light', 0, 2752, 1494), ('heavy', 0, 2752, 1946), ('special', 0, 2752, 2438)]),
    ],
    'borrow': {'guard': 'idle', 'walk_back': 'walk_forward', 'hurt': 'idle'},   # no hit-reaction art yet: stance + recoil
    'special': 'void|calamity',
    'unmirror': 'red-kanji',      # 闇 on the headband must still read correctly when Rai faces left   # the purple charge art is Void Calamity only; other specials use the sword poses
    # outfit regions for PvP palettes: both garments are black, so the vest/pants split is a waist line per pose
    # (fraction down the outfit's height; 'x' = split left/right for the lying pose, torso on the left)
    'outfit': 'dark', 'waist': {'default': .42, 'crouch': .46, 'jump': .44, 'hurt': .46, 'ko': ('x', .5), 'heavy': .45},
    # palettes.png colourways (provisional look-dev); the black combat outfit stays the canon/story look
    'palettes': [
      {'name': 'Canon', 'top': None, 'bot': None},
      {'name': 'Forest', 'top': '#1c1c20', 'bot': '#2f6b3a'},
      {'name': 'Plum', 'top': '#ece4c8', 'bot': '#6a3466'},
      {'name': 'Crimson', 'top': '#a51f2d', 'bot': '#6d879c'},
      {'name': 'Royal', 'top': '#23305c', 'bot': '#b98b3c'},
    ],
  },
  'nico': {  # 4x3 grid of 688-wide cells; ground lines 487 / 987 / 1464; cell borders are cropped off
    'file': 'nico/combat_poses.png', 'facing': 1, 'stand': 'victory',
    'rows': [
      (8, 486, [('idle', 6, 680, 344), ('walk_forward', 694, 1368, 1032), ('dash', 1382, 2056, 1720), ('jump', 2070, 2746, 2408)]),
      (518, 986, [('light', 6, 680, 344), ('guard', 694, 1368, 1032), ('slash', 1382, 2056, 1720), ('heavy', 2070, 2746, 2408)]),
      (1035, 1463, [('special', 6, 680, 344), ('hurt', 694, 1368, 1032), ('ko', 1382, 2056, 1720), ('victory', 2070, 2746, 2408)]),
    ],
    'borrow': {'walk_back': 'walk_forward', 'crouch': 'light', 'intro': 'idle'},
    'outfit': 'tee+pants',   # black tee = top, white pants = bottom (separate colours, no waist line needed)
    'palettes': [
      {'name': 'Canon', 'top': None, 'bot': None},
      {'name': 'Street', 'top': '#f0f0f0', 'bot': '#4a4a4f'},
      {'name': 'Maroon', 'top': '#7a1a2a', 'bot': '#1c1c1e'},
      {'name': 'Gold', 'top': '#1f2a5a', 'bot': '#d6a638'},
      {'name': 'Forest', 'top': '#1f5a33', 'bot': '#ece0bf'},
      {'name': 'Plum', 'top': '#5c1f5c', 'bot': '#cdcdd1'},
      {'name': 'Sky', 'top': '#7c8590', 'bot': '#2ab6df'},
      {'name': 'Desert', 'top': '#a8703c', 'bot': '#1c1c1e'},
    ],
  },
}

_sess = None
def matte(rgb):
    global _sess
    from rembg import new_session, remove
    if _sess is None: _sess = new_session('isnet-anime')
    return np.asarray(remove(Image.fromarray(rgb), session=_sess, only_mask=True)).astype(np.float32) / 255

def cut_row(sheet, top, ground, cells):
    """Matte one row and split it into poses. Returns {pose: (RGBA image, ground row inside it)}."""
    x0 = min(c[1] for c in cells); x1 = max(c[2] for c in cells)
    sub = np.asarray(sheet.crop((x0, top, x1, ground))).astype(np.uint8)[..., :3]
    # matte figure by figure (one wide strip confuses the matting model), then merge
    m = np.zeros(sub.shape[:2], np.float32)
    for _, a0, a1, cx in cells:
        w0 = max(a0, int(cx) - 330) - x0; w1 = min(a1, int(cx) + 330) - x0
        m[:, w0:w1] = np.maximum(m[:, w0:w1], matte(np.ascontiguousarray(sub[:, w0:w1])))
    bg = np.median(np.concatenate([sub[:4].reshape(-1, 3), sub[:, :4].reshape(-1, 3), sub[:, -4:].reshape(-1, 3)]), 0)
    near = np.abs(sub.astype(np.float32) - bg).max(-1) < 14
    m = np.where(near & (m < .9), 0, m)
    # crop bounds of each cell (grid sheets): nothing outside a cell's own box belongs to it
    inside = np.zeros(m.shape, bool)
    for _, a0, a1, _ in cells: inside[:, a0 - x0:a1 - x0] = True
    m = m * inside
    lab, n = ndimage.label(m > .3, structure=np.ones((3, 3)))
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    cents = ndimage.center_of_mass(np.ones_like(lab), lab, range(1, n + 1))
    out = {}
    owner = np.zeros(n + 1, int) - 1
    for k in range(n):
        if sizes[k] < 250: continue
        cx = cents[k][1] + x0
        owner[k + 1] = int(np.argmin([abs(cx - c[3]) for c in cells]))
    for ci, (name, a0, a1, cx) in enumerate(cells):
        keep = np.isin(lab, np.nonzero(owner == ci)[0])
        keep = ndimage.binary_dilation(keep, iterations=3) & (m > .02)
        alpha = np.clip(m * keep * 255, 0, 255).astype(np.uint8)
        img = Image.fromarray(np.dstack([sub, alpha]), 'RGBA')
        out[name] = (img, ground - top)
    return out

def comps(mask):
    lab, n = ndimage.label(mask, structure=np.ones((3, 3)))
    if not n: return lab, [], []
    idx = range(1, n + 1)
    return lab, list(ndimage.sum(np.ones_like(lab), lab, idx)), list(ndimage.center_of_mass(np.ones_like(lab), lab, idx))

def outfit_mask(cfg, name, im):
    """R = top garment, G = bottom garment (0..255), for the palette shader. Skin, hair, eyes, jewellery,
    weapons, headband and effects are never in either region."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3] > 100
    rgb = ndimage.gaussian_filter(a[..., :3] / 255, (1.2, 1.2, 0))
    mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / (mx + 1e-4)
    clean = lambda m: ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=2)) & al
    dark = clean(al & (sat < .3) & (mx < .38))
    top = np.zeros(al.shape, bool); bot = np.zeros(al.shape, bool)
    if cfg['outfit'] == 'dark':
        lab, sz, ce = comps(dark)
        if sz:
            body = lab == (int(np.argmax(sz)) + 1)          # the vest+sash+pants piece; headband, ribbons, wristbands, sheath are separate
            ys, xs = np.nonzero(body)
            w = cfg['waist'].get(name, cfg['waist']['default'])
            if isinstance(w, tuple):
                cut = xs.min() + (xs.max() - xs.min()) * w[1]
                top = body & (np.arange(al.shape[1])[None, :] < cut); bot = body & ~top
            else:
                cut = ys.min() + (ys.max() - ys.min()) * w
                top = body & (np.arange(al.shape[0])[:, None] < cut); bot = body & ~top
            # the headband (闇) stays canon black: nothing near the head is outfit
            ay, ax_ = np.nonzero(al)
            if isinstance(w, tuple): top &= np.arange(al.shape[1])[None, :] > ax_.min() + (ax_.max() - ax_.min()) * .2
            else: top &= np.arange(al.shape[0])[:, None] > ay.min() + (ay.max() - ay.min()) * .16
    else:  # separate colours: biggest bright piece(s) = pants, biggest dark piece(s) above the boots = tee
        bright = clean(al & (sat < .18) & (mx > .6))
        lab, sz, ce = comps(bright)
        if sz:
            big = max(sz); keep = [k + 1 for k, v in enumerate(sz) if v >= big * .25]
            bot = np.isin(lab, keep)
            pys, pxs = np.nonzero(bot); pcx = pxs.mean()
            lab2, sz2, ce2 = comps(dark & ~ndimage.binary_dilation(bot, iterations=1))
            H = al.shape[0]
            cand = [(v, k + 1) for k, v in enumerate(sz2)
                    if (ce2[k][1] < pcx if name == 'ko' else ce2[k][0] < pys.mean())]   # the tee sits above the pants; boots below
            # boots reach the figure's lowest rows (or its far end when lying down); the tee never does
            fy, fx = np.nonzero(al)
            def reaches_end(k):
                ys, xs = np.nonzero(lab2 == k)
                return xs.max() > fx.max() - (fx.max() - fx.min()) * .12 if name == 'ko' else ys.max() > fy.max() - (fy.max() - fy.min()) * .12
            cand = [c for c in cand if not reaches_end(c[1])]
            if cand:
                big2 = max(c[0] for c in cand)
                top = np.isin(lab2, [k for v, k in cand if v >= big2 * .3])
            if name != 'ko' and top.sum() < bot.sum() * .25:   # tee touching the boots (tucked jump): dark rows above the pants
                top = (lab2 > 0) & (np.arange(H)[:, None] < pys.min() + (pys.max() - pys.min()) * .12)
    soft = lambda m: np.clip(ndimage.gaussian_filter(m.astype(np.float32), .8) * 255, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([soft(top), soft(bot), np.zeros(al.shape, np.uint8)]), 'RGB'), top, bot, rgb

def unmirrored(im, ref=None):
    """Mirror a pose for facing left, but flip the headband symbol back so it still reads (闇).
    The symbol is the cluster of strong red pixels in the top part of the figure (found on `ref`, the colour art)."""
    from PIL import ImageOps
    src = np.asarray((ref or im).convert('RGBA')).astype(int)
    r, g, b, a = src[..., 0], src[..., 1], src[..., 2], src[..., 3]
    ys, xs = np.nonzero(a > 80)
    red = (a > 80) & (r > 140) & (g < 90) & (b < 90) & (r - g > 90)
    red &= np.arange(a.shape[0])[:, None] < ys.min() + (ys.max() - ys.min()) * .35
    out = ImageOps.mirror(im)
    if red.sum() < 12: return out
    lab, n = ndimage.label(ndimage.binary_dilation(red, iterations=4))
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); k = int(np.argmax(sizes)) + 1
    yy, xx = np.nonzero(lab == k)
    y0, y1, x0, x1 = yy.min() - 2, yy.max() + 3, xx.min() - 2, xx.max() + 3
    W = im.width
    box = (W - x1, y0, W - x0, y1)                       # where the symbol landed in the mirrored image
    patch = out.crop(box)
    out.paste(ImageOps.mirror(patch), box)
    return out

def decontaminate(im):
    """Remove the sheet's light background from soft edges: edge pixels take the colour of the nearest solid pixel,
    and the faintest fringe is dropped (no pale halo around the fighter on dark stages)."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3]
    solid = al > 245
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
        edge = (al > 0) & ~solid
        a[..., :3][edge] = a[..., :3][iy[edge], ix[edge]]
    a[..., 3] = np.where(al < 70, 0, np.clip((al - 70) * 255 / 185, 0, 255))
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def anchor(im, legs=True):
    a = np.asarray(im)[..., 3] > 80
    ys, xs = np.nonzero(a)
    if not len(xs): return im.width / 2
    if legs:
        top = ys.min() + (ys.max() - ys.min()) * .72
        sel = ys >= top
        if sel.sum() > 50: return float(xs[sel].mean())
    return float(xs.mean())

def build(cid):
    cfg = SHEETS[cid]
    sheet = Image.open(os.path.join(REF, cfg['file'])).convert('RGB')
    raw = {}
    for top, ground, cells in cfg['rows']: raw.update(cut_row(sheet, top, ground, cells))
    # sheet scale from the standing pose: its body height (sole to crown) is the canon height
    st, ground = raw[cfg['stand']]
    bb = st.getbbox(); stand_h = ground - bb[1]
    k = STAND_PX / stand_h
    os.makedirs(os.path.join(OUT, cid), exist_ok=True)
    for f in os.listdir(os.path.join(OUT, cid)):
        if f.endswith('.webp'): os.remove(os.path.join(OUT, cid, f))
    poses = {}
    for name, (im, gy) in raw.items():
        bb = im.getbbox()
        # feet stay on the ground line: crop from the top of the figure down to the ground row
        crop = im.crop((bb[0], bb[1], bb[2], bb[3] if name == 'jump' else max(bb[3], gy)))   # airborne art keeps only itself
        w, h = max(1, round(crop.width * k)), max(1, round(crop.height * k))
        crop = decontaminate(crop.resize((w, h), Image.LANCZOS))
        crop.save(os.path.join(OUT, cid, f'{name}.webp'), 'WEBP', quality=88, method=4)
        poses[name] = {'w': w, 'h': h, 'ax': round(anchor(crop, name not in ('ko', 'jump')), 1)}
        if cfg.get('unmirror'):
            fl = unmirrored(crop)
            fl.save(os.path.join(OUT, cid, f'{name}.f.webp'), 'WEBP', quality=88, method=4)
        if cfg.get('palettes'):
            mk, top, bot, rgb = outfit_mask(cfg, name, crop)
            if cfg.get('unmirror'): unmirrored(mk.convert('RGBA'), ref=crop).convert('RGB').save(os.path.join(OUT, cid, f'{name}.f.m.webp'), 'WEBP', quality=90, method=4)
            mk.save(os.path.join(OUT, cid, f'{name}.m.webp'), 'WEBP', quality=90, method=4)
            if name == cfg['stand']:   # shading range of each garment in the canon art, for the recolour
                lum = rgb @ np.array([.299, .587, .114])
                refs = {k: [round(float(np.percentile(lum[m], 4)), 3), round(float(np.percentile(lum[m], 96)), 3)] for k, m in (('top', top), ('bot', bot)) if m.sum() > 50}
    for name, src in cfg['borrow'].items():
        if name not in poses: poses[name] = dict(poses[src], src=src)
    out = {'facing': cfg['facing'], 'idleH': STAND_PX, 'source': 'sheet', 'poses': poses}
    if cfg.get('unmirror'): out['flipFiles'] = True
    if cfg.get('special'): out['special'] = cfg['special']
    if cfg.get('palettes'): out['palettes'] = {'ref': refs, 'list': cfg['palettes']}
    json.dump(out, open(os.path.join(OUT, cid, 'set.json'), 'w'))
    return out

if __name__ == '__main__':
    for cid in sys.argv[1].split(','):
        r = build(cid); print(cid, sorted(r['poses']))
    man = {}
    import glob
    for f in glob.glob(os.path.join(OUT, '*', 'set.json')):
        man[os.path.basename(os.path.dirname(f))] = json.load(open(f))
    json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1, sort_keys=True)
