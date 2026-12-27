// Smart fill on documents written by someone who never saw the reader (independent review of v7, December 2026).
// Five sets of 80 and one of 100 short documents: decks, updates, e-mails, tables, memos, term sheets, in English and French, half of them ordinary
// and half with a trap (a target, a competitor, last round's price, a quarter taken for a month). Every name is invented.
// Two rules: a wrong value is never proposed at High or Medium, and the share of values found does not fall.
// Run: node tests/smartfill-unseen.test.mjs   (add --v to list what is missed)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { appSource, installStubs, root } from './_harness.mjs';
installStubs();
(0, eval)(appSource() + ';globalThis.V={sfReadFile,sfExtract,sfResolveAll,sfDict,market:m=>{S=blankState();S.market=m}};');
const FLOOR = { set1:0.95, set2:0.95, set3:0.75, set4:0.57, set5:0.60, set6:0.64 };   /* the share found when this test was written, minus about two points */
const TWIN = { arr_now:'stated_arr', customers_now:'stated_customers', stated_arr:'arr_now', stated_customers:'customers_now' };
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) <= Math.abs(b) * 0.005, verbose = process.argv.includes('--v');
const model = d => { const k = Object.keys(Object.assign({}, d.expect, d.forbid)).join(' '); return /volume_|loss_rate/.test(k) ? 'fintech' : /gmv|take_rate|supplier|incentives/.test(k) ? 'marketplace' : 'ai_app'; };
let failed = 0; const ok = (name, good, detail) => { if (!good) failed++; console.log(`${good ? '  ✓' : '  ✗'} ${name}${good ? '' : `: ${detail}`}`); };
const read = async d => {
  const eur = (d.text.match(/€|EUR/g) || []).length > (d.text.match(/\$|USD/g) || []).length; V.market(eur ? 'eu' : 'us');
  const r = await V.sfReadFile(new TextEncoder().encode(d.text), d.file), have = {};
  if (r.ok) V.sfResolveAll([V.sfExtract(r, { model:model(d), ccy:eur ? 'EUR' : 'USD' })], model(d)).rows.forEach(x => { if (!(x.field in have)) have[x.field] = x; });
  return have;
};
for (const set of Object.keys(FLOOR)) {
  const docs = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'smartfill-unseen', set + '.json'), 'utf8')), wrong = []; let want = 0, got = 0;
  for (const d of docs) {
    const have = await read(d);
    for (const [k, v] of Object.entries(d.expect)) {
      if ((V.sfDict().get(k) || {}).skip) continue;   /* the product never fills these from a document */
      want++; if ([have[k], have[TWIN[k]]].some(x => x && x.tier !== 'Low' && near(x.value, v))) got++; else if (verbose) console.log(`    ${d.id} ${k}: want ${v}, got ${have[k] ? have[k].value + ' ' + have[k].tier : 'nothing'}`);
    }
    for (const x of Object.values(have)) {
      if (x.tier === 'Low') continue;
      const e = x.field in d.expect ? d.expect[x.field] : d.expect[TWIN[x.field]];
      if (e !== undefined ? !near(x.value, e) : x.field in (d.forbid || {}) || TWIN[x.field] in (d.forbid || {})) wrong.push(`${d.id} ${x.field} = ${x.value} (${x.tier})`);
    }
  }
  ok(`${set}: no wrong value at High or Medium in ${docs.length} documents`, !wrong.length, wrong.join('; '));
  ok(`${set}: at least ${Math.round(FLOOR[set] * 100)}% of the values found (${got} of ${want}, ${(got / want * 100).toFixed(1)}%)`, got / want >= FLOOR[set], 'fewer than before');
}
/* a page with no full stop used to be reread for every figure: 60 KB took 18 seconds */
{
  const t0 = performance.now(), r = await V.sfReadFile(new TextEncoder().encode('é5€ '.repeat(15000)), 'one-line.txt'); if (r.ok) V.sfExtract(r, { model:'saas' });
  const ms = performance.now() - t0; ok(`one line of 15,000 figures is read in a few seconds at most (${Math.round(ms)} ms)`, ms < 5000, Math.round(ms) + ' ms');
}
console.log(failed ? `\n${failed} failed` : '\nall passed'); process.exit(failed ? 1 : 0);
