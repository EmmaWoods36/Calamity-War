#!/usr/bin/env python3
"""Re-encode the textures inside a GLB so it loads like the rest of the roster (desktop + mobile).

Every embedded image is resized to at most --max px on its long side and re-encoded as JPEG (images with real alpha stay
PNG). Geometry, skin, bones, materials and animations are copied byte for byte; only the image buffer views change.

  python3 tools/mesh3d/glb_textures.py in.glb out.glb [--max 2048] [--q 88]
"""
import io, json, struct, sys
from PIL import Image


def read(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF', 'not a GLB'
    off, js, bins = 12, None, None
    while off < len(b):
        ln, kind = struct.unpack('<II', b[off:off + 8]); chunk = b[off + 8:off + 8 + ln]
        if kind == 0x4E4F534A: js = json.loads(chunk)
        elif kind == 0x004E4942: bins = chunk
        off += 8 + ln
    return js, bins


def write(path, js, bins):
    j = json.dumps(js, separators=(',', ':')).encode()
    j += b' ' * ((4 - len(j) % 4) % 4); bins += b'\0' * ((4 - len(bins) % 4) % 4)
    out = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(j) + 8 + len(bins))
    out += struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bins), 0x004E4942) + bins
    open(path, 'wb').write(out)


def main(src, dst, mx=2048, q=88):
    js, bins = read(src)
    views = js['bufferViews']; data = [bins[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]
    for im in js.get('images', []):
        if 'bufferView' not in im: continue
        i = im['bufferView']; pic = Image.open(io.BytesIO(data[i])); pic.load()
        alpha = pic.mode in ('RGBA', 'LA') and pic.getchannel('A').getextrema()[0] < 250
        if max(pic.size) > mx: pic = pic.resize((pic.size[0] * mx // max(pic.size), pic.size[1] * mx // max(pic.size)), Image.LANCZOS)
        buf = io.BytesIO()
        if alpha: pic.save(buf, 'PNG'); im['mimeType'] = 'image/png'
        else: pic.convert('RGB').save(buf, 'JPEG', quality=q, subsampling=0 if q >= 90 else 2); im['mimeType'] = 'image/jpeg'
        data[i] = buf.getvalue()
    out = b''
    for v, d in zip(views, data):
        out += b'\0' * ((4 - len(out) % 4) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    js['buffers'][0]['byteLength'] = len(out)
    write(dst, js, out)


if __name__ == '__main__':
    a = sys.argv[1:]; mx = int(a[a.index('--max') + 1]) if '--max' in a else 2048; q = int(a[a.index('--q') + 1]) if '--q' in a else 88
    main(a[0], a[1], mx, q)
