#!/usr/bin/env python3
"""Stamp a release: python3 tools/stamp_version.py v1.39.0

Every script and stylesheet the page loads gets ?v=<version>, including the engine modules (through the import map, so
their own import lines stay plain). A browser can then never mix files from two releases. Also writes version.json, which
an open page checks to update itself, the <title>, CW_PAGE and CW_BUILD."""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
ver = sys.argv[1]; assert re.fullmatch(r'v\d+\.\d+\.\d+', ver), 'version looks like v1.39.0'
q = '?v=' + ver[1:]
p = root / 'index.html'; s = p.read_text(encoding='utf-8')
def tag(m):
    url = m.group(2).split('?')[0]
    return m.group(0) if '//' in url else m.group(1) + url + q + m.group(3)
s = re.sub(r'(<script\b[^>]*?\bsrc=")([^"]+)(")', tag, s)
s = re.sub(r'(<link rel="stylesheet" href=")([^"]+)(")', tag, s)
imports = {'three': './vendor/three/three.module.js' + q, 'three/addons/': './vendor/three/addons/'}
for f in sorted((root / 'engine3d').rglob('*.js')):
    u = './' + f.relative_to(root).as_posix(); imports[u] = u + q
s, n = re.subn(r'<script type="importmap">.*?</script>', lambda m: '<script type="importmap">' + json.dumps({'imports': imports}, separators=(',', ':')) + '</script>', s, flags=re.S); assert n == 1
s, n = re.subn(r"CW_PAGE = '[^']*'", f"CW_PAGE = '{ver}'", s); assert n == 1
s, n = re.subn(r'(<title>[^<]*?)v\d+\.\d+\.\d+', lambda m: m.group(1) + ver, s); assert n == 1
p.write_text(s, encoding='utf-8')
g = root / 'game.js'; t = g.read_text(encoding='utf-8'); t, n = re.subn(r"const CW_BUILD = '[^']*'", f"const CW_BUILD = '{ver}'", t); assert n == 1; g.write_text(t, encoding='utf-8')
(root / 'version.json').write_text(json.dumps({'version': ver}) + '\n')
print('stamped', ver, len(imports), 'modules')
