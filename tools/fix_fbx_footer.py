"""Fix Mixamo FBX files that three.js FBXLoader rejects with "Unknown property type".

Some Mixamo downloads (seen in the Capoeira Pack, Dec 2026) end with a footer one byte longer than FBXLoader's
end-of-content check expects, so the loader keeps reading into the footer. This removes the extra padding byte(s)
from the footer's zero run. Node data is untouched.

    python3 tools/fix_fbx_footer.py assets/anim/clips/mixamo/nico/*.fbx
"""
import struct, sys

def top_end(d):
    big = struct.unpack('<I', d[23:27])[0] >= 7500
    o, head = 27, (25 if big else 13)
    while True:
        end = struct.unpack('<Q' if big else '<I', d[o:o + (8 if big else 4)])[0]
        if end == 0: return o + head
        o = end

for p in sys.argv[1:]:
    d = open(p, 'rb').read()
    if not d.startswith(b'Kaydara FBX Binary'): print(p, 'not binary FBX, skipped'); continue
    off = top_end(d); need = len(d) - (off + 176)
    if need <= 0 or len(d) % 16 == 0: print(p, 'ok'); continue
    i = d.find(b'\0' * 40, off)
    if i < 0: print(p, 'no padding found, left alone'); continue
    open(p, 'wb').write(d[:i] + d[i + need:]); print(p, 'fixed (-%d byte)' % need)
