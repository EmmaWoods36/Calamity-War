"""Split a four-view turnaround (front, right side, back, left side on one ground line) into aligned silhouettes.
Writes tools/mesh3d/out/<id>/views.npz with per-view RGBA crops on one shared pixel scale."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage

def matte(rgb):
    from rembg import new_session, remove
    global _s
    try: _s
    except NameError: _s = new_session('isnet-anime')
    return np.asarray(remove(Image.fromarray(rgb), session=_s, only_mask=True)).astype(np.float32) / 255

def split(path, cid):
    im = np.asarray(Image.open(path).convert('RGB'))
    g = im.mean(-1); bg = np.median(g[5:40, 5:40])
    rows = np.nonzero((g < bg - 30).mean(1) > .45)[0]
    ground = int(rows.max()) - 1                          # the turnaround's ground line
    occ = (g[:ground - 4] < bg - 25).mean(0); xs = np.nonzero(occ > .003)[0]
    segs = []; s0 = p = xs[0]
    for x in xs[1:]:
        if x - p > 25: segs.append((s0, p)); s0 = x
        p = x
    segs.append((s0, p))
    if len(segs) != 4:   # views touching or a wide pose: fall back to four equal columns
        W = im.shape[1]; segs = [(int(W * k / 4) + 8, int(W * (k + 1) / 4) - 8) for k in range(4)]
    out = {}
    for name, (a, b) in zip(['front', 'right', 'back', 'left'], segs):
        a = max(0, a - 12); b = min(im.shape[1], b + 12)
        crop = np.ascontiguousarray(im[:ground, a:b])
        m = matte(crop)
        near = np.abs(crop.astype(np.float32) - im[10, 10].astype(np.float32)).max(-1) < 14
        m = np.where(near & (m < .9), 0, m)
        lab, n = ndimage.label(m > .4)
        if n > 1:
            sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); keep = [k + 1 for k, v in enumerate(sz) if v > sz.max() * .02]
            m = m * ndimage.binary_dilation(np.isin(lab, keep), iterations=2)
        out[name] = np.dstack([crop, (m * 255).astype(np.uint8)])
        out[name + '_x0'] = a
    os.makedirs(f'tools/mesh3d/out/{cid}', exist_ok=True)
    np.savez_compressed(f'tools/mesh3d/out/{cid}/views.npz', **out, ground=ground)
    return out, ground

def export_views(cid, out, dest, size=1024):
    """One clean square PNG per view (transparent background, same scale, feet on the same line) for image-to-3D tools."""
    os.makedirs(dest, exist_ok=True)
    names = {'front': 'front', 'right': 'right', 'back': 'back', 'left': 'left'}
    tops = [np.nonzero((out[k][..., 3] > 128).any(1))[0].min() for k in names]
    top = min(tops); H = out['front'].shape[0] - top
    k = size * .9 / H
    for key, nm in names.items():
        a = out[key][top:]; im = Image.fromarray(a, 'RGBA')
        im = im.resize((max(1, round(im.width * k)), round(im.height * k)), Image.LANCZOS)
        canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        xs = np.nonzero((np.asarray(im)[..., 3] > 128).any(0))[0]; cx = (xs.min() + xs.max()) / 2
        canvas.alpha_composite(im, (int(size / 2 - cx), int(size * .95 - im.height)))
        canvas.save(os.path.join(dest, f'{cid}_{nm}.png'))

if __name__ == '__main__':
    cid = sys.argv[1]
    out, ground = split(f'docs/reference_pack_2026-12-07/{cid}/turnaround.png', cid)
    if len(sys.argv) > 2: export_views(cid, out, sys.argv[2])
    for k in ['front', 'right', 'back', 'left']:
        a = out[k][..., 3] > 128; ys, xs = np.nonzero(a)
        print(k, out[k].shape, 'top', ys.min(), 'cx', round(xs.mean(), 1))
