"""Deterministic Calamity War combat replay. Run from the repository root."""
import argparse
import asyncio
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
ROSTER = (HERE / 'roster.txt').read_text().split()
SEQUENCE = json.loads((HERE / 'sequence.json').read_text())


class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def open_game(browser, url):
    page = await browser.new_page(viewport={'width': 432, 'height': 288})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:240]))

    def message(msg):
        if msg.type == 'error' and not msg.text.startswith('Failed to load resource:'):
            errors.append(msg.text[:300])

    def response(res):
        if res.status >= 400 and res.url.split('?')[0].endswith(('.glb', '.fbx', '.json', '.js')):
            errors.append(f'{res.status} {res.url}')

    page.on('console', message)
    page.on('response', response)
    await page.route('https://**/*', lambda r: r.abort())
    await page.add_init_script("""
      let cwSeed=272;
      Math.random=()=>((cwSeed=Math.imul(1664525,cwSeed)+1013904223>>>0)/4294967296);
    """)
    await page.goto(url + '/index.html?tier=1', wait_until='domcontentloaded')
    await page.wait_for_function('!!(window.CW3D && window.CWGame)')
    return page, errors


async def replay(browser, url, name, dest):
    page, errors = await open_game(browser, url)
    try:
        who, _, form = name.partition(':')
        await page.evaluate("""async id => {
          window.__T = await import('three');
          await CW3D.prepareFight({teams:[[id],['guard']], stageId:'academy'});
        }""", who)
        await page.evaluate((HERE / 'start.js').read_text(), [who, 'guard', 'academy', bool(form)])
        await page.wait_for_function('CW3D.ctx.stageReady && CW3D.ctx.models[0][0]?.userData?.glb')
        # Model updates, secondary motion, animation and simulation all run. Skip only
        # GPU draw calls during the numeric replay. Use a real draw for visual review.
        await page.evaluate("""async () => {
          const c = CW3D.ctx;
          c.renderer.render=()=>{};
          CW3D.debugStep(1,{},true);
          await Promise.resolve();
          for (const team of c.models) for (const m of team)
            if (m?.userData.anim) m.userData.anim.seed=0;
          for (let k=0; k<300 && c.sim.phase!=='fight'; k++) CW3D.debugStep(1,{},true);
          if (c.sim.phase!=='fight') throw Error('Fight did not start');
        }""")
        await page.evaluate('window.measure=' + (HERE / 'measure.js').read_text() + ';true')
        frames = await page.evaluate("""seq => {
          const history=[];
          for (const [label,n,input] of seq) for (let i=0;i<n;i++) {
            CW3D.debugStep(1,input,true);
            const frame=measure(history.length%3===0);
            if (frame.err) throw Error(frame.err);
            if (!frame.pose.flat().every(Number.isFinite)) throw Error('Invalid bone transform');
            history.push({...frame,label});
          }
          return history;
        }""", SEQUENCE)
    finally:
        await page.close()
    if form and not frames[-1].get('form'):
        errors.append('Expected a transformation')
    result = dict(fighter=name, errors=errors, frames=frames)
    filename = name.replace(':', '_') + '.json'
    (dest / filename).write_text(json.dumps(result, separators=(',', ':'), allow_nan=False))
    peak = max((max(f['thr'].values(), default=0) for f in frames), default=0)
    print(f"{name:16} {len(frames)} frames   peak {peak:.2f}   errors {errors}", flush=True)
    return bool(errors or peak >= .45 or len(frames) != 222)


async def main(args, url):
    failed = False
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path=os.getenv('CHROME'),
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                  '--ignore-gpu-blocklist', '--enable-webgl', '--mute-audio',
                  '--autoplay-policy=no-user-gesture-required'])
        if not args.baseline:
            page, errors = await open_game(browser, url)
            assets = await page.evaluate((HERE / 'assets.js').read_text())
            print('Model checks', assets, errors, flush=True)
            failed |= bool(errors)
            await page.close()
        for name in args.fighters or ROSTER:
            failed |= await replay(browser, url, name, args.output)
        await browser.close()
    return int(failed and not args.baseline)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=HERE.parents[1], help='Game repository to serve')
    parser.add_argument('--baseline', action='store_true', help='Record the original build without enforcing new thresholds')
    parser.add_argument('output', type=Path)
    parser.add_argument('fighters', nargs='*')
    args = parser.parse_args()
    if not (args.root / 'index.html').is_file():
        parser.error('Missing index.html under --root')
    if set(args.fighters) - set(ROSTER+['mammon:form', 'dammo:form']):
        parser.error('Unknown fighter')
    args.output.mkdir(exist_ok=True, parents=True)
    handler = partial(Server, directory=str(args.root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            status = asyncio.run(main(args, 'http://127.0.0.1:' + str(server.server_port)))
        finally:
            server.shutdown()
    raise SystemExit(status)
