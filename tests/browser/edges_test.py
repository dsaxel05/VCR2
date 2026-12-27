"""Text never sits against the edge of its box, and nothing is wider than the screen (owner's request, 2026-12-26: "the text is
weirdly placed so look for things like that too"). Every screen of the analysis and of Deal flow is opened, every fold is
opened, and for each framed or tinted box the distance between its text and its four edges is measured, on a desktop and a phone.
Also: the walkthrough of the report opens, moves with the arrows, closes with Escape, and gives the focus back.
   python tests/browser/edges_test.py"""
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = _os.environ.get('VCR2_BASE') or (ROOT / 'index.html').as_uri()
results = []
def check(name, ok, info=''):
    results.append((ok, name, info)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  -> {str(info)[:400]}'))

MEASURE = r'''()=>{
 document.querySelectorAll('details').forEach(d=>d.open=true);
 const out={}, vis=e=>e.checkVisibility&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const box=e=>{const c=getComputedStyle(e),b=e.getBoundingClientRect(); if(b.width<140||b.height<26) return null;
   const brd=['Left','Right'].map(k=>parseFloat(c['border'+k+'Width'])>0&&!/rgba\(0, 0, 0, 0\)|transparent/.test(c['border'+k+'Color']));
   const p=e.parentElement&&getComputedStyle(e.parentElement).backgroundColor, bg=c.backgroundColor!=='rgba(0, 0, 0, 0)'&&c.backgroundColor!==p||c.backgroundImage!=='none';
   return (brd[0]&&brd[1])||(bg&&parseFloat(c.borderTopLeftRadius)>0)?b:null;};
 const skip='button,.btn,.chip,input,select,textarea,.fl-tab,.nav-item,.pill,.tag,svg,.skip,.sr-only,.toast,a.btn,canvas';
 for(const e of document.querySelectorAll('body *')){ if(!vis(e)||e.matches(skip)||e.closest('svg,button,.toast')) continue; const b=box(e); if(!b) continue;
  const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); let n, l=1e9, r=1e9, t=1e9, bt=1e9, who='';
  while(n=w.nextNode()){ if(!n.data.trim()||!vis(n.parentElement)||n.parentElement.closest('svg,.sr-only,option')) continue; const x=n.parentElement.closest('[class]');
   let pe=n.parentElement,inner=false; while(pe&&pe!==e){ const s=getComputedStyle(pe); if(/auto|scroll/.test(s.overflowX)&&pe.scrollWidth>pe.clientWidth+1){inner=true;break;} pe=pe.parentElement;} if(inner) continue;
   const g=document.createRange(); g.selectNodeContents(n); for(const q of g.getClientRects()){ if(q.width<2) continue; if(q.left-b.left<l){l=q.left-b.left; who=n.data.trim().slice(0,40);} r=Math.min(r,b.right-q.right); t=Math.min(t,q.top-b.top); bt=Math.min(bt,b.bottom-q.bottom);} }
  if(l===1e9) continue; const small=b.height<44, min=small?7:11;
  if(l<min||r<Math.min(6,min)||t<(small?1:5)||bt<(small?1:5)){ const k=e.tagName.toLowerCase()+'.'+[...e.classList].join('.')+(e.id?'#'+e.id:''); (out[k]=out[k]||[]).push([Math.round(l),Math.round(r),Math.round(t),Math.round(bt),who]); } }
 const wide=[]; const W=document.documentElement.clientWidth; for(const e of document.querySelectorAll('body *')){ if(!vis(e)) continue; const b=e.getBoundingClientRect(); if(b.width&&b.right>W+2&&!e.closest('svg,.toast,.sr-only')){ let p=e.parentElement,ok=false; while(p){const s=getComputedStyle(p); if(/auto|scroll|hidden|clip/.test(s.overflowX)){ok=true;break;} p=p.parentElement;} if(!ok) wide.push(e.tagName+'.'+e.className);} }
 return [out,[...new Set(wide)].slice(0,5), document.documentElement.scrollWidth-W];}'''
REP = "loadDemo('%s'); S.result = assessAll(); renderResult(S.result); showPage('result'); goTab('%s');"
SCREENS = [('home', "showPage('intro')"), ('setup', "goSetup()"), ('source files', "goSetup(); S.name = 'Tide'; goIntake()"), ('library', "goLibrary()"),
           ('verification', "loadDemo('northwind'); goVerify()"),
           ('Smart fill review', "goSetup(); S.name = 'Tide'; goIntake(); document.getElementById('sf-paste').value = 'ARR is $3.3M, it was $1.5M a year ago. We have 58 customers and $4.6M in the bank.'; return sfPaste()")]
SCREENS += [(f'form, section {i + 1}', f"loadDemo('halcyon'); S.section = {i}; renderSection({i}); showPage('section')") for i in range(9)]
SCREENS += [('report, ' + t, REP % (d, t)) for d, ts in (('northwind', ('overview', 'findings', 'risks', 'revenue', 'questions', 'scoring', 'checklist')), ('halcyon', ('overview', 'runway', 'deal', 'bench', 'intel'))) for t in ts]
MAKE = """async v => { document.querySelector('.fl-hero input').value = 'Demo'; document.querySelector('.fl-hero .btn-primary').click(); await new Promise(r => setTimeout(r, 500)); document.querySelector('.fl-tab[data-a=' + v + ']').click(); }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        for w in (1440, 390):
            for name, js in SCREENS + [('Deal flow, ' + v, v) for v in ('first screen', 'dash', 'triage', 'add', 'calib', 'lp', 'settings', 'help')]:
                ctx = await b.new_context(viewport={'width': w, 'height': 900}, reduced_motion='reduce'); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                flow = name.startswith('Deal flow')
                await pg.goto(BASE.replace('index.html', '') + ('flow.html' if flow else 'index.html') if BASE.startswith('http') else BASE.replace('index.html', 'flow.html' if flow else 'index.html')); await pg.wait_for_timeout(250)
                if not flow: await pg.evaluate('async () => { ' + js + ' }')
                elif js != 'first screen': await pg.evaluate(MAKE, js)
                await pg.wait_for_timeout(500)
                out, wide, over = await pg.evaluate(MEASURE)
                out = {k: v for k, v in out.items() if k.split('.')[0] != 'pre'}   # a wide <pre> scrolls inside its box
                out = {k: [x for x in v if not (x[1] < 0 and 'tbl-wrap' in k)] for k, v in out.items()}; out = {k: v for k, v in out.items() if v}   # so does a wide table
                check(f'{w} px, {name}: every text has room inside its box, nothing wider than the screen', not out and not wide and over <= 0, [out, wide, over])
                await ctx.close()
        pg = await b.new_page(viewport={'width': 1360, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(300); await pg.evaluate('() => { ' + REP % ('northwind', 'overview') + ' }')
        await pg.click('.res-hero [data-click=presentOpen]'); await pg.wait_for_timeout(200)
        t1 = await pg.inner_text('#pm'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200); t2 = await pg.inner_text('#pm')
        check('the walkthrough opens on the company and its score, and the right arrow moves on', 'Northwind Data' in t1 and '44' in t1 and t1 != t2, [t1[:80], t2[:80]])
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        check('Escape closes it and the focus is back on its button', await pg.evaluate("() => !document.getElementById('pm').open && document.activeElement.dataset.click === 'presentOpen'"))
        # one idea per screen: no slide scrolls, down or sideways, in an ordinary window or on a phone
        for w, h in ((1440, 900), (1180, 720), (1280, 620), (390, 844)):
            bad = []
            for ex in ('northwind', 'halcyon'):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(BASE); await pg.wait_for_timeout(300); await pg.evaluate('() => { ' + REP % (ex, 'overview') + ' presentOpen(); }'); await pg.wait_for_timeout(300)
                bad += await pg.evaluate("(ex) => { const out = []; for (let i = 0; i < pmSlides(S.result).length; i++) { presentGo(i); const e = document.querySelector('#pm .pm-body'), d = e.scrollHeight - e.clientHeight, r = e.scrollWidth - e.clientWidth; if (d > 0 || r > 0) out.push([ex, i + 1, d, r]); } return out; }", ex)
                await ctx.close()
            check(f'the walkthrough shows one idea per screen at {w} x {h}, without scrolling', not bad, bad)
        # what a new visitor sees, before anything is clicked: no section of the menu is marked as open
        pg = await b.new_page(viewport={'width': 1440, 'height': 900}); await pg.goto(BASE); await pg.wait_for_timeout(400)
        m = await pg.evaluate("() => { const n = [...document.querySelectorAll('.nav-item')].filter(e => e.offsetParent), a = n.find(e => e.classList.contains('active')), o = n.find(e => !e.classList.contains('active') && e.dataset.click === (a || {dataset:{}}).dataset.click); if (!a || !o) return 'none marked'; const f = e => { const c = getComputedStyle(e); return c.backgroundColor + c.fontWeight + c.color; }; return f(a) === f(o) ? 'same' : [f(a), f(o)]; }")
        check('on first load the menu marks no section as open', m in ('same', 'none marked'), m)
        check('no page error', not errs, errs[:3]); await b.close()
    ok = sum(1 for r in results if r[0]); print(f'{ok}/{len(results)} passed'); raise SystemExit(0 if ok == len(results) else 1)
asyncio.run(main())
