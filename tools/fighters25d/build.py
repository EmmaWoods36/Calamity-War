"""Build the 2.5D fighter sprite sets used in 3D fights (v0.83).

Source: assets/sprites/<id>/<id>_<pose>.png (the character art Amber supplied; 900x900, one pose per file).
Each pose in those files was fitted to its own box, so the figure is drawn at a different scale in every file.
This tool puts every pose of a character on ONE scale (by body area, ignoring bright effect pixels like slash
arcs), removes the flat gray backgrounds a few sets still have, crops, and writes small webp files plus a
manifest the engine reads:

  assets/fighters/<id>/<pose>.webp
  assets/fighters/manifest.json   { id: { facing, idleH, poses: { pose: { w, h, ax } } } }

  h/w in output pixels, ax = horizontal anchor (body centre) in output pixels, feet = bottom edge.
  The engine scales a pose to metres with  f.H / idleH.

Run from the repo root:  python3 tools/fighters25d/build.py [id,id,...]
"""
import json, os, sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage

SRC, OUT = 'assets/sprites', 'assets/fighters'
POSES = ['idle', 'walk_forward', 'walk_back', 'guard', 'light', 'heavy', 'special', 'jump', 'hurt', 'crouch', 'ko', 'victory']
STANDING = {'idle', 'walk_forward', 'walk_back', 'guard', 'hurt'}
IDLE_PX = 520            # idle figure height in the output
SKIP = {'danpen'}        # locked character: not built
# canon facing of each set when the auto-detect gets it wrong: 1 = looks right, -1 = looks left
FACING = {}

_sess = None
def rembg_mask(im):
    global _sess
    from rembg import new_session, remove
    if _sess is None: _sess = new_session('isnet-anime')
    return np.asarray(remove(im.convert('RGB'), session=_sess, only_mask=True)).astype(np.float32) / 255

def clean(im):
    """Alpha-clean a pose. Boxed gray backgrounds are removed (flood fill from the box edge + anime matting)."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    bb = im.getbbox()
    sub = a[bb[1]:bb[3], bb[0]:bb[2]]
    corners = [sub[2, 2, 3], sub[2, -3, 3], sub[-3, 2, 3], sub[-3, -3, 3]]
    if sum(c > 200 for c in corners) >= 3:
        rgb = sub[..., :3]; bg = np.median(np.concatenate([rgb[:3].reshape(-1, 3), rgb[-3:].reshape(-1, 3), rgb[:, :3].reshape(-1, 3), rgb[:, -3:].reshape(-1, 3)]), 0)
        diff = np.abs(rgb - bg).max(-1); sat = rgb.max(-1) - rgb.min(-1)
        near = (diff < 26) | ((sat < 10) & (rgb.mean(-1) > 120) & (rgb.mean(-1) < bg.mean() + 10))   # background + its soft floor shadow
        lab, _ = ndimage.label(near)
        edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        bgmask = np.isin(lab, list(edge))
        m = rembg_mask(Image.fromarray(sub.astype(np.uint8)))
        alpha = np.where(bgmask, 0, np.maximum(m, (~bgmask).astype(np.float32) * (m > .15)))
        alpha = ndimage.gaussian_filter(alpha, .6)
        sub[..., 3] = np.clip(alpha * 255, 0, 255)
        a[bb[1]:bb[3], bb[0]:bb[2]] = sub
    a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    # drop small stray bits far from the figure (baked labels like "KO", specks)
    lab, n = ndimage.label(a[..., 3] > 60, structure=np.ones((3, 3)))
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); total = sizes.sum()
        main = np.argmax(sizes) + 1
        dil = ndimage.binary_dilation(lab == main, iterations=6)
        for k, sz in enumerate(sizes, 1):
            if k != main and sz < max(500, total * .004) and not (dil & (lab == k)).any():
                a[..., 3][ndimage.binary_dilation(lab == k, iterations=2)] = 0
    return Image.fromarray(a.astype(np.uint8))

def stats(im):
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3] > 60
    rgb = a[..., :3] / 255; mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / (mx + 1e-5)
    body = al & ~((sat > .55) & (mx > .75))            # skip glowing effect pixels
    ys, xs = np.nonzero(body)
    return body.sum(), (xs.mean() if len(xs) else im.width / 2)

def facing_of(poses):
    """+1 if the set looks right. Attacks reach forward: the bounding box extends past the body mass on that side."""
    votes = 0
    for k in ('light', 'heavy', 'special', 'walk_forward'):
        if k not in poses: continue
        im = poses[k]; bb = im.getbbox(); _, cx = stats(im)
        votes += np.sign(((bb[0] + bb[2]) / 2) - cx) * (2 if k != 'walk_forward' else 1)
    return 1 if votes >= 0 else -1

def build(cid):
    src = os.path.join(SRC, cid)
    poses = {}
    for p in POSES:
        f = os.path.join(src, f'{cid}_{p}.png')
        if os.path.exists(f): poses[p] = clean(Image.open(f))
    if 'idle' not in poses: return None
    A0, _ = stats(poses['idle']); bb0 = poses['idle'].getbbox(); h0 = bb0[3] - bb0[1]
    k0 = IDLE_PX / h0
    out = {'facing': FACING.get(cid) or facing_of(poses), 'idleH': IDLE_PX, 'poses': {}}
    os.makedirs(os.path.join(OUT, cid), exist_ok=True)
    for p, im in poses.items():
        A, cx = stats(im); bb = im.getbbox()
        s = k0 * (A0 / max(A, 1)) ** .5
        h = (bb[3] - bb[1]) * s
        if p in STANDING: s *= min(1.12, max(.88, h / IDLE_PX)) / (h / IDLE_PX)      # standing poses stay near idle height
        elif p == 'victory': s *= min(1.3, max(.9, h / IDLE_PX)) / (h / IDLE_PX)
        crop = im.crop(bb)
        w2, h2 = max(1, round(crop.width * s)), max(1, round(crop.height * s))
        crop = crop.resize((w2, h2), Image.LANCZOS)
        crop.save(os.path.join(OUT, cid, f'{p}.webp'), 'WEBP', quality=86, method=4)
        out['poses'][p] = {'w': w2, 'h': h2, 'ax': round((cx - bb[0]) * s, 1)}
    return out

if __name__ == '__main__':
    ids = sys.argv[1].split(',') if len(sys.argv) > 1 else sorted(os.path.basename(d.rstrip('/')) for d in glob.glob(SRC + '/*/'))
    mpath = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mpath)) if os.path.exists(mpath) else {}
    for cid in ids:
        if cid in SKIP: continue
        r = build(cid)
        if r:
            json.dump(r, open(os.path.join(OUT, cid, 'set.json'), 'w'))
            print(cid, r['facing'], len(r['poses']), flush=True)
        else: print(cid, 'no idle pose, skipped', flush=True)
    # merge every built set into one manifest (sets can be built in parallel runs)
    for f in glob.glob(os.path.join(OUT, '*', 'set.json')):
        man[os.path.basename(os.path.dirname(f))] = json.load(open(f))
    json.dump(man, open(mpath, 'w'), indent=1, sort_keys=True)
