#!/usr/bin/env python3
"""In-engine height chart: renders engine3d/heights.html (every rigged fighter at fight scale, feet on one line,
orthographic camera) and labels each fighter with its listed height/age, measured head-joint height (body without
hair), measured top including hair, and the scale applied to the model file.

  python3 tools/heights_chart.py out.png [ids=rai,diastre] [--server http://localhost:8123]
"""
import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw, ImageFont

ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

def font(n):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()

async def main():
    out = sys.argv[1]; ids = next((a[4:] for a in sys.argv[2:] if a.startswith('ids=')), '')
    server = next((sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == '--server'), 'http://localhost:8123')
    small = ids and ids.count(',') < 3
    W, H = (1100, 900) if small else (2400, 1150)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await b.new_page(viewport={"width": W, "height": H})
        await pg.goto(f"{server}/engine3d/heights.html?w={W}&h={H}" + (f"&ids={ids}" if ids else '') + ("&gap=1.1&foot=.25" if small else "&gap=.95&foot=.5"))
        await pg.wait_for_function("()=>window.ready", timeout=300000)
        R = await pg.evaluate("()=>window.result"); await pg.screenshot(path=out); await b.close()
    im = Image.open(out).convert('RGB'); d = ImageDraw.Draw(im)
    c = R['cam']; sx = lambda x: (x - c['left']) / (c['right'] - c['left']) * W; sy = lambda y: (c['top'] - y) / (c['top'] - c['bottom']) * H
    f1, f2 = font(15 if W < 2000 else 13), font(12 if W < 2000 else 11)
    for y in (0.5, 1.0, 1.5, 2.0): d.text((6, sy(y) - 14), f'{int(y*100)} cm', fill=(150, 140, 170), font=f2)
    rows = []
    for r in R['res']:
        x = sx(r['x']); d.line([(x - 22, sy(r['head'])), (x + 22, sy(r['head']))], fill=(90, 200, 255), width=2)
        d.line([(x - 12, sy(r['top'])), (x + 12, sy(r['top']))], fill=(255, 120, 120), width=1)
        lab = [r['name'].upper(), f"listed {r['h']} cm{'*' if r['est'] else ''} · age {r['age']}", f"head joint {r['head']*100:.0f} cm", f"top incl. hair {r['top']*100:.0f}", f"file scale ×{r['k']:.2f}"]
        y0 = sy(0) + 8
        for k, t in enumerate(lab):
            w = d.textlength(t, font=f1 if k == 0 else f2); d.text((x - w / 2, y0 + k * (18 if k == 0 else 15)), t, fill=(242, 212, 138) if k == 0 else (210, 205, 220), font=f1 if k == 0 else f2)
        rows.append(r)
    d.text((10, 8), 'In-engine heights at fight scale · blue = head joint (mouth level on these rigs; ignores hair) · red = top incl. hair · * = listed height is an estimate (not approved canon)', fill=(230, 225, 240), font=f2)
    im.save(out)
    for r in rows: print(f"{r['name']:15s} listed {r['h']:3d}{'*' if r['est'] else ' '} age {r['age']:>2}  head-joint {r['head']*100:5.1f}  top {r['top']*100:5.1f}  scale {r['k']:.3f}")

asyncio.run(main())
