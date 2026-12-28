#!/usr/bin/env python3
"""Rai's skin to Aaron's art and his chin seam healed (Amber, Dec 27 2026: "What's wrong with Rai's chin? ... is he the right color? ... They look too light").
    rai_skin.py in.glb out.glb r,g,b [body]     r,g,b: the colour his face paint gets (it was 165,88,38); body: how much darker the body paint is than that,
because the fight lights brighten the sculpted body more than the drawn face"""
import sys, os, json, struct, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facelib import *
def main(src, dst, tgt, body=1.0, chin=True):
    g = Glb(src); j, B = g.j, g.B; tgt = np.array(tgt, float); hd = {k for k, x in enumerate(g.jn) if re.search(r'(mixamorig:?)?(head|neck)$', x, 2)}; done = {}
    def ramp(im):   # how much of a pixel is skin: warm, saturated, not hair or cloth
        f = im.astype(np.float32); b, gr, r = f[..., 0], f[..., 1], f[..., 2]; s = (f.max(-1) - f.min(-1)) / (f.max(-1) + 1); return np.clip((r - 48) / 30, 0, 1) * np.clip((s - .42) / .14, 0, 1) * np.clip((gr - b + 4) / 12, 0, 1) * np.clip((r - gr - 4) / 12, 0, 1)
    ref = None
    for m in j['meshes']:
        for p in m['primitives']:
            if j['materials'][p['material']].get('name') == 'CW_Face' and 'targets' in p and ref is None: im = g.img(j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'])[..., :3]; a = ramp(im) > .9; ref = np.median(im[a], 0)[::-1].astype(float)
    ref = np.array([165, 88, 38.]) if ref is None else ref; print('face paint', ref.astype(int), '->', tgt.astype(int))
    def recol(im, k, tex=None):
        w = ramp(im)[..., None]; q = (tgt / ref * k)[::-1].astype(np.float32); o = im[..., :3].astype(np.float32); o = o * (1 - w) + np.clip(o * q, 0, 255) * w; r = im.copy(); r[..., :3] = np.clip(o, 0, 255).astype(np.uint8); return r
    W = 1400; col, zb, tid = g.draw(W); cum = 0; V = g.view(W)
    for mi, pi, P, U, T, mt in g.prims():
        p = j['meshes'][mi]['primitives'][pi]; m = j['materials'][p['material']]; pb = m['pbrMetallicRoughness']; face = m.get('name') == 'CW_Face'
        for key, ti in (('base', pb.get('baseColorTexture')), ('em', m.get('emissiveTexture') if face else None)):
            if not ti: continue
            si = j['textures'][ti['index']]['source']; im = done.get(si); im = g.img(si).copy() if im is None else im
            if si not in done: im = recol(im, 1. if face else body)
            if key == 'base' and not face and chin:
                a = p['attributes']; J, Wt = g.acc(a['JOINTS_0']).astype(int), g.acc(a['WEIGHTS_0']).astype(float); hw = (Wt * np.isin(J, list(hd))).sum(1) / Wt.sum(1); S = V(P); fx = [np.nonzero((tid >= 0))]; H_, W_ = im.shape[:2]
                # the drawn face's lower edge: the chin
                n0 = sum(len(q[4]) for q in g.prims() if g.j['materials'][q[5] if isinstance(q[5], int) else 0].get('name') != 'CW_Face') if False else None
                C = S[T].mean(1); ys = np.nonzero((zb[:, W // 2] > -1e7))[0]; cy, cx = CH; sel = (hw[T].min(1) > .5) & (np.abs(C[:, 0] - cx) < 260) & (C[:, 1] > cy - 170) & (C[:, 1] < cy + 40) & (C[:, 2] > np.median(S[hw > .5, 2])); skin = (tgt * body)[::-1]; mk = np.zeros((H_, W_), np.uint8)
                for t in T[sel]: cv2.fillConvexPoly(mk, np.round(np.stack([U[t, 0] % 1 * W_, U[t, 1] % 1 * H_], 1)).astype(np.int32), 255)
                mk = cv2.dilate(mk, np.ones((5, 5), np.uint8)); L = im[..., :3].astype(np.float32) @ [.114, .587, .299]; Ls = float(skin @ [.114, .587, .299]); dark = (np.clip((Ls * .86 - L) / (Ls * .15), 0, 1) * (mk > 0)).astype(np.float32); dark = np.maximum(dark, cv2.GaussianBlur(dark, (0, 0), 1.5) * (mk > 0))[..., None]; o = im[..., :3].astype(np.float32); im[..., :3] = np.clip(o * (1 - dark) + skin * .88 * dark, 0, 255).astype(np.uint8); print('chin triangles', int(sel.sum()), 'texels healed', int((dark > .5).sum()))
            done[si] = im
    for si, im in done.items():
        q = j['images'][si]; ok, e = cv2.imencode('.png', im) if (im.ndim == 3 and im.shape[2] == 4) or q.get('mimeType') == 'image/png' and im.shape[0] <= 1024 else cv2.imencode('.jpg', im[..., :3], [1, 94]); q['mimeType'] = 'image/png' if e[:4].tobytes() == b'\x89PNG' else 'image/jpeg'
        while len(B) % 4: B.append(0)
        o = len(B); B.extend(e.tobytes()); q.pop('uri', None); q['bufferView'] = len(j['bufferViews']); j['bufferViews'].append(dict(buffer=0, byteOffset=o, byteLength=len(e)))
    while len(B) % 4: B.append(0)
    j['buffers'][0]['byteLength'] = len(B); s_ = json.dumps(j, separators=(',', ':')).encode(); s_ += b' ' * (-len(s_) % 4); open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s_) + len(B)) + struct.pack('<I4s', len(s_), b'JSON') + s_ + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(os.path.basename(dst), len(done), 'pictures')
CH = (1345, 682)
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], [float(x) for x in sys.argv[3].split(',')], float(sys.argv[4]) if len(sys.argv) > 4 else 1.)
