"""Smart fill's engine is a file of its own (assets/smartfill-engine.css), loaded when the source material page opens. In Chromium,
Firefox and WebKit, from disk and from a web server: it is not requested on the home page, it loads on the intake page and reads a
pasted e-mail; with the file missing or changed by one letter, nothing of it runs and the page says what to do."""
import os as _os, sys as _sys, functools, http.server, pathlib, threading
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import asyncio
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
results = []
def check(name, ok, info=''):
    results.append((ok, name, info)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  -> {str(info)[:300]}'))
TEXT = 'We closed November at $3.1M ARR, up from $1.2M a year ago, with 64 customers.'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, src, out):
        try: super().copyfile(src, out)
        except ConnectionError: pass   # a page closed before its fonts arrived
PASTE = "(t) => { document.querySelector('.sf-paste').open = true; document.getElementById('sf-paste').value = t; return sfPaste(); }"

async def works(b, name, url):
    pg = await b.new_page(); errs, asked = [], []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text else None)
    pg.on('request', lambda r: asked.append(r.url) if 'smartfill-engine' in r.url else None)
    await pg.goto(url, wait_until='domcontentloaded'); await pg.wait_for_timeout(300)
    check(f'{name}: the home page does not load the engine', not asked and not await pg.evaluate('() => sfReady()'), asked)
    await pg.evaluate("() => { showPage('intake'); renderIntakeStatus(); }")
    await pg.wait_for_function('() => sfReady() && document.querySelector("#sf-guide-body .sf-cov")', timeout=20000)
    await pg.evaluate(PASTE, TEXT); await pg.wait_for_selector('#page-sfreview.active', timeout=30000)
    got = await pg.evaluate('() => SFS.resolved.rows.map(r => [r.field, r.value])')
    check(f'{name}: it loads on the source material page and reads a pasted e-mail', ['stated_arr', 3100000] in got and ['arr_12mo', 1200000] in got, got)
    go = "() => [document.getElementById('sf-go').disabled, document.getElementById('sf-tick-n').textContent]"
    a = await pg.evaluate(go); await pg.click('#sfreview-content input[data-change=sfTickRow] >> nth=0'); z = await pg.evaluate(go)
    check(f'{name}: nothing from a sentence is ticked, and the fill button wakes up with the first tick', a == [True, '0'] and z == [False, '1'], [a, z])
    check(f'{name}: the background thread works, no error, nothing left in the page', await pg.evaluate("() => !!_sfW && !document.getElementById('sf-code')") and not errs, errs[:3])
    await pg.close()

async def refused(b, name, url, how):
    pg = await b.new_page()
    async def route(r):
        if how == 'missing': await r.abort()
        else: await r.fulfill(status=200, content_type='text/css', body=(ROOT / 'assets' / 'smartfill-engine.css').read_text(encoding='utf-8').replace('All rights reserved', 'All rights reversed', 1))
    await pg.route('**/smartfill-engine.css*', route)
    await pg.goto(url, wait_until='domcontentloaded'); await pg.evaluate("() => { showPage('intake'); renderIntakeStatus(); }"); await pg.wait_for_function("() => /could not load/.test(document.getElementById('sf-guide-body').textContent)", timeout=20000)
    await pg.evaluate(PASTE, TEXT); await pg.wait_for_timeout(200)
    check(f'{name}: engine file {how}: nothing runs, the page says so and stays usable', await pg.evaluate("() => !sfReady() && !SFS.reading && document.getElementById('page-intake').classList.contains('active')"))
    if how == 'missing':
        await pg.unroute('**/smartfill-engine.css*'); await pg.evaluate('() => sfRead()'); await pg.wait_for_selector('#page-sfreview.active', timeout=30000)
        check(f'{name}: once the file is there, the next try works without a reload', True)
    await pg.close()

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    web, disk = f'http://127.0.0.1:{srv.server_port}/index.html', (ROOT / 'index.html').as_uri()
    async with async_playwright() as p:
        for e in _os.environ.get('VCR2_ENGINES', 'chromium,firefox,webkit').split(','):
            try: b = await getattr(p, e).launch()
            except Exception as x:
                if e == 'chromium': raise
                print(f'skip  {e}: not installed'); continue
            await asyncio.gather(works(b, e + ', web', web), works(b, e + ', disk', disk), refused(b, e, web, 'missing'), refused(b, e, web, 'changed'))
            await b.close()
    srv.shutdown()
    bad = [r for r in results if not r[0]]; print(f'\n{len(results) - len(bad)}/{len(results)} passed'); _sys.exit(1 if bad else 0)
asyncio.run(main())
