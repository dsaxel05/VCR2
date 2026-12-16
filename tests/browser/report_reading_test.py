"""The report and the verification page read summary first, with the detail on demand (owner's request, 2026-12-04:
"so the user can be fast, can know and choose what to look at"). On the Northwind example (2 gates, 9 material contradictions):
1. Nothing is removed: every discrepancy, pattern, forensic test and question has its card, and every sentence of each is in
   the page; the score, its range and the run hash are those of the engine.
2. Verification: "Look at these first" lists up to three items, each a button that opens its card and puts the focus on it;
   the filter shows one group at a time; "Open all" opens every card and "Close all" closes them; a card opens and closes with
   Enter and Space.
3. Report: the score and the short list to read first fit in one desktop screen, before any long text; each item opens its
   card in the right view; the strip of views stays in reach when scrolling; each long view has jump links; the Questions
   and Forensics views filter by kind.
4. Accessibility: with VCR2_AXE set (path to axe.min.js, a dev tool kept outside the repository), axe-core finds no violation
   on these screens, cards closed and opened, light and dark, desktop and phone. No console error, nothing sent anywhere.
   python tests/browser/report_reading_test.py"""
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = _os.environ.get('VCR2_BASE') or (ROOT / 'index.html').as_uri()
results = []
def check(name, ok, info=''):
    results.append((ok, name, info)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  -> {str(info)[:300]}'))

VERIFY = "() => { loadDemo('northwind'); S.section = 0; renderSection(0); goVerify(); }"
REPORT = "() => { loadDemo('northwind'); S.result = assessAll(); _rtab = 'overview'; renderResult(S.result); showPage('result'); scrollTo(0, 0); }"
ACTIVE = "() => { const a = document.activeElement; const d = a && a.closest('details'); return { id:d ? d.id : null, open:d ? d.open : null, tag:a ? a.tagName : null }; }"

async def axe(pg, label):
    path = _os.environ.get('VCR2_AXE')
    if not path: return
    if not await pg.evaluate("() => typeof axe === 'object'"):
        await pg.evaluate('() => {' + pathlib.Path(path).read_text(encoding='utf-8') + '\n}')
    r = await pg.evaluate("async () => (await axe.run(document, { runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] })).violations.map(v => v.id + ' [' + v.impact + '] (' + v.nodes.length + '): ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | '))")
    check(f'axe-core: no violation on {label}', not r, r)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={ 'width':1440, 'height':900 }, reduced_motion='reduce'); pg = await ctx.new_page(); errs, net = [], []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_FILE_NOT_FOUND' not in m.text else None); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('request', lambda r: net.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
        await pg.goto(BASE); await pg.wait_for_selector('#api-key', state='attached'); await pg.wait_for_timeout(400)

        # 1. verification: nothing removed, summary first
        await pg.evaluate(VERIFY); await pg.wait_for_timeout(300)
        v = await pg.evaluate("""() => { const cs = runChecks(derive().D), root = $id('verify-content'), t = root.textContent;
          const bad = cs.filter(c => c.sev !== 'ok'), fx = activeForensics(S.ledger ? ledgerAnalytics(S.ledger) : null).filter(f => f.status === 'warn' || f.status === 'fail');
          return { bad:bad.length, cards:bad.filter(c => $id('v-' + c.id)).length, fx:fx.length, fxCards:fx.filter(f => $id('v-x-' + f.id)).length,
            text:bad.every(c => t.includes(c.text) && (!c.ask || t.includes(c.ask))) && fx.every(f => t.includes(f.detail)),
            oks:cs.filter(c => c.sev === 'ok').every(c => t.includes(c.title)),
            first:[...root.querySelectorAll('.attn-b')].map(x => x.dataset.b), firstOpen:[...root.querySelectorAll('details.fc[open]')].map(d => d.id),
            order:root.querySelector('.attn').compareDocumentPosition(root.querySelector('.fgrp')) === 4 }; }""")
        check('verification: every discrepancy and forensic flag has its card, with all its sentences', v['bad'] >= 15 and v['cards'] == v['bad'] and v['fxCards'] == v['fx'] and v['text'] and v['oks'], v)
        check('verification: "Look at these first" (up to 3) comes before the lists, and only the first card starts open', 1 <= len(v['first']) <= 3 and v['order'] and v['firstOpen'] == [v['first'][0]], v)
        # the second item opens its card and takes the focus
        await pg.click(f"#verify-content .attn-b[data-b='{v['first'][1]}']"); await pg.wait_for_timeout(250)
        a = await pg.evaluate(ACTIVE)
        check('a "Look at these first" button opens its card and focuses it', a['id'] == v['first'][1] and a['open'] and a['tag'] == 'SUMMARY', a)
        # keyboard: Enter and Space close and open a card
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(80); closed = await pg.evaluate(f"() => $id('{v['first'][1]}').open")
        await pg.keyboard.press(' '); await pg.wait_for_timeout(80); reopened = await pg.evaluate(f"() => $id('{v['first'][1]}').open")
        check('a card closes with Enter and opens with Space', closed is False and reopened is True, [closed, reopened])
        # filter
        await pg.click('#verify-content .fchip[data-a=minor]'); await pg.wait_for_timeout(80)
        f = await pg.evaluate("() => ({ shown:[...document.querySelectorAll('#verify-content .fgrp')].filter(g => g.offsetParent).map(g => g.dataset.g), pressed:[...document.querySelectorAll('#verify-content .fchip[aria-pressed=true]')].map(x => x.dataset.a) })")
        check('the Minor filter shows only the minor group and says it is pressed', f['shown'] == ['minor'] and f['pressed'] == ['minor'], f)
        await pg.click('#verify-content .fchip[data-a=all]'); await pg.wait_for_timeout(80)
        check('All shows every group again', await pg.evaluate("() => [...document.querySelectorAll('#verify-content .fgrp')].every(g => g.offsetParent)"))
        # a hidden card is still reachable: the jump clears the filter
        await pg.click('#verify-content .fchip[data-a=minor]'); await pg.evaluate(f"() => fJump('', '{v['first'][0]}')"); await pg.wait_for_timeout(150)
        check('jumping to a card hidden by the filter shows it again', await pg.evaluate(f"() => !!$id('{v['first'][0]}').offsetParent && $id('{v['first'][0]}').open"))
        await pg.click('#verify-content .fopen'); await pg.wait_for_timeout(80)
        o = await pg.evaluate("() => { const d = [...document.querySelectorAll('#verify-content details.fc')]; return { all:d.length, open:d.filter(x => x.open).length, label:document.querySelector('#verify-content .fopen').textContent }; }")
        check('"Open all" opens every card and becomes "Close all"', o['all'] > 15 and o['open'] == o['all'] and o['label'] == 'Close all', o)
        await axe(pg, 'verification, every card open')
        await pg.click('#verify-content .fopen'); await pg.wait_for_timeout(80)
        check('"Close all" closes them', await pg.evaluate("() => !document.querySelector('#verify-content details.fc[open]')"))

        # 2. report
        await pg.evaluate(REPORT); await pg.wait_for_timeout(400)
        r = await pg.evaluate("""() => { const R = S.result, root = $id('result-content'), t = root.textContent;
          const att = [...root.querySelectorAll('.attn-b')], band = root.querySelector('.band-num').getBoundingClientRect(), last = att[att.length - 1].getBoundingClientRect();
          return { hash:R.hash === runHash() && assessAll().hash === R.hash, score:R.sc.overall === assessAll().sc.overall,
            gates:R.sc.gates.length, items:att.length, targets:att.every(x => $id(x.dataset.b)),
            fit:band.top >= 0 && last.bottom <= innerHeight, beforeTabs:root.querySelector('.attn').compareDocumentPosition(root.querySelector('.rtabs-main')) === 4,
            checks:R.checks.filter(c => c.sev !== 'ok').every(c => $id('f-' + c.id) && t.includes(c.text)),
            patterns:R.patterns.every(p => $id('p-' + p.id) && t.includes(p.why) && (!p.ask || t.includes(p.ask))),
            forensics:R.forensics.every(f => $id('x-' + f.id) && t.includes(f.detail) && t.includes(f.method)),
            questions:$id('rp-questions').querySelectorAll('.qitem').length === R.questions.length && R.questions.every(q => t.includes(q.text) && (!q.lever || t.includes(q.lever))),
            requests:R.requests.every(x => t.includes(x)) }; }""")
        check('the score and the run hash are the engine\'s, unchanged by the layout', r['hash'] and r['score'], r)
        check('the score and the items to read first fit in one desktop screen, above the views', r['fit'] and r['beforeTabs'], r)
        check('3 to 5 things to look at in all (gates included), each pointing at a card that exists', 3 <= r['gates'] + r['items'] <= 5 and r['items'] >= 3 - r['gates'] and r['targets'], r)
        check('nothing removed: every finding, pattern, forensic test, question and document request is in the report', r['checks'] and r['patterns'] and r['forensics'] and r['questions'] and r['requests'], r)
        # an item opens the right view and its card
        fx = await pg.evaluate("() => (document.querySelector('#result-content .attn-b[data-a=revenue]') || {}).dataset")
        if fx:
            await pg.click(f"#result-content .attn-b[data-b='{fx['b']}']"); await pg.wait_for_timeout(300)
            a = await pg.evaluate(ACTIVE); tab = await pg.evaluate("() => document.querySelector('.rtab.active').id")
            check('"Open in Revenue" opens the Revenue view at the billing-data test, open and focused', tab == 'rt-revenue' and a['id'] == fx['b'] and a['open'], [tab, a])
        else: check('Northwind has a forensic flag to point at', False)
        # the strip of views stays in reach
        await pg.evaluate("() => { goTab('overview'); scrollTo(0, 2500); }"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => { const r = document.querySelector('.rtabs-main').getBoundingClientRect(); return { top:r.top, bottom:r.bottom, h:innerHeight }; }")
        check('the strip of views stays at the top of the screen while scrolling', 0 <= st['top'] <= 70 and st['bottom'] < 160, st)
        # a click on another view brings its start into sight
        await pg.click('#rt-questions'); await pg.wait_for_timeout(200)
        top = await pg.evaluate("() => $id('rp-questions').getBoundingClientRect().top")
        check('changing view from far down shows the start of the new view', 0 <= top <= 200, top)
        # jump links
        await pg.evaluate("() => { goTab('risks'); scrollTo(0, 0); }"); await pg.wait_for_timeout(100)
        ix = await pg.evaluate("() => [...document.querySelectorAll('#rp-risks .pidx-b')].map(x => x.textContent)")
        check('the Risks section has jump links to its risk types', len(ix) >= 3 and 'Execution & team' in ix, ix)
        await pg.click("#rp-risks .pidx-b >> text='Execution & team'"); await pg.wait_for_timeout(300)
        j = await pg.evaluate("() => { const a = document.activeElement, r = a.getBoundingClientRect(); return { cls:a.className, text:a.textContent.slice(0, 40), top:r.top, h:innerHeight }; }")
        check('a jump link scrolls to its section and moves the focus there', 'block-title' in j['cls'] and 'Execution & team' in j['text'] and 0 <= j['top'] < j['h'] / 2, j)
        await pg.evaluate("() => { goTab('scoring'); scrollTo(0, 0); }"); await pg.wait_for_timeout(100)
        fold = await pg.evaluate("() => { const b = [...document.querySelectorAll('#rp-scoring .pidx-b')].find(x => /70\\+/.test(x.textContent)); if (!b) return 'none'; b.click(); return [...document.querySelectorAll('#rp-scoring details.fold')].find(d => /70\\+/.test(d.querySelector('summary').textContent)).open; }")
        check('the jump link to a folded section opens it (Scoring: what would need to be true for 70+)', fold is True, fold)
        ov = await pg.evaluate("() => { goTab('overview'); return [...document.querySelectorAll('#rp-overview .gl-go')].map(b => b.dataset.a); }")
        check('the overview is one line per question, each opening its section', ov == ['findings', 'revenue', 'runway', 'deal', 'risks'], ov)
        nav = await pg.evaluate("() => [...document.querySelectorAll('#result-content nav')].map(n => n.getAttribute('aria-label'))")
        check('each list of jump links is a named navigation, every name different', all(nav) and len(set(nav)) == len(nav), nav)
        # filters on Questions and Forensics
        await pg.evaluate("() => goTab('questions')"); await pg.wait_for_timeout(100)
        await pg.click("#rp-questions .fchip[data-a='Contradiction']"); await pg.wait_for_timeout(80)
        q = await pg.evaluate("() => ({ shown:[...document.querySelectorAll('#rp-questions .qitem')].filter(x => x.offsetParent).map(x => x.querySelector('.qtag').textContent), n:S.result.questions.filter(q => /^Contradiction:/.test(q.tag)).length })")
        check('Questions: the Contradiction filter shows exactly the contradiction questions, in their order', q['n'] >= 5 and len(q['shown']) == q['n'] and all(s.startswith('Contradiction:') for s in q['shown']), q)
        await pg.evaluate("() => goTab('forensics')"); await pg.wait_for_timeout(100)
        fc = await pg.evaluate("() => ({ sum:[...document.querySelectorAll('#rp-revenue .fchip:not([data-a=all]) b')].reduce((t, b) => t + +b.textContent, 0), n:S.result.forensics.length })")
        check('Forensics: the filter counts add up to every test', fc['sum'] == fc['n'] and fc['n'] >= 5, fc)
        # the memo still prints everything, expanded
        memo = await pg.evaluate("() => { const t = memoHTML(S.result); return S.result.checks.filter(c => c.sev !== 'ok').every(c => t.includes(esc(c.title))) && S.result.patterns.every(p => t.includes(esc(p.why))); }")
        check('the IC memo still prints every discrepancy and pattern in full', memo)

        # 3. accessibility, light and dark, desktop and phone, cards closed and open
        if _os.environ.get('VCR2_AXE'):
            for vw, vh in ((1440, 900), (390, 844)):
                await pg.set_viewport_size({ 'width':vw, 'height':vh })
                for theme in ('light', 'dark'):
                    await pg.evaluate("t => { localStorage.setItem('vcr2-theme', t); applyLook(); }", theme)
                    await pg.evaluate(VERIFY); await pg.wait_for_timeout(300); await axe(pg, f'verification / {theme} / {vw}')
                    await pg.evaluate(REPORT); await pg.wait_for_timeout(300)
                    for tab in ('overview', 'findings', 'forensics', 'questions', 'revenue', 'runway', 'deal', 'scoring'):
                        await pg.evaluate("t => goTab(t)", tab); await pg.wait_for_timeout(120)
                        await axe(pg, f'report {tab} / {theme} / {vw}')
                    await pg.evaluate("() => document.querySelectorAll('#result-content details').forEach(d => d.open = true)"); await pg.wait_for_timeout(100)
                    for tab in ('overview', 'findings', 'questions'):
                        await pg.evaluate("t => goTab(t)", tab); await pg.wait_for_timeout(120)
                        await axe(pg, f'report {tab}, cards open / {theme} / {vw}')
            await pg.set_viewport_size({ 'width':1440, 'height':900 })

        # 4. phone: no sideways scroll on the report
        await pg.set_viewport_size({ 'width':390, 'height':844 }); await pg.evaluate(REPORT); await pg.wait_for_timeout(300)
        ov = await pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
        check('phone: the report does not scroll sideways', ov <= 1, ov)
        check('no console error', not errs, errs[:3])
        check('nothing was sent anywhere (only the page itself is loaded)', not [u for u in net if not u.startswith(('file:', BASE.rsplit('/', 1)[0]))], net[:3])
        await b.close()
    failed = [r for r in results if not r[0]]
    print(f'{len(results) - len(failed)}/{len(results)} passed')
    _sys.exit(1 if failed else 0)

asyncio.run(main())
