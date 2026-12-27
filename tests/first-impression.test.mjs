// The first things a visitor and a partner read must be true: the example card on the home page, the menu at first load,
// and the one-sentence verdict (independent review of v7, December 2026).
//   node tests/first-impression.test.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runSuite, root } from './_harness.mjs';
const shell = readFileSync(join(root, 'src', 'shell.html'), 'utf8');

const TESTS = String.raw`
{
const SHELL = ${JSON.stringify(shell).replace(/`/g, '\\u0060').replace(/\$\{/g, '\\u0024{')};
const run = f => { applyConfig(EMPTY_CONFIG()); S = blankState(); S.example = true; f(); return assessAll(); };
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/* the home page card tells what the engine finds, and counts the others without counting this one again */
const NW = run(loadNorthwind), nrr = NW.checks.find(c => c.id === 'stated_nrr' || c.id === 'ledger_nrr'), off = NW.checks.filter(c => c.sev === 'major' && !NOT_A_MISMATCH.has(c.id));
const card = SHELL.slice(SHELL.indexOf('class="specimen"'), SHELL.indexOf('</figure>', SHELL.indexOf('class="specimen"')));
const said = (/<\/b>, in the company’s favour\. (\w+) more /.exec(card) || [])[1] || '';
eq('home card: "N more figures" is the engine’s count, without the one shown', said.toLowerCase(), words[off.length - 1]);
ok('home card: the retention shown is the engine’s', card.includes(NW.D.nrr.toFixed(1) + '%') && card.includes(S.vals.stated_nrr + '%'), [NW.D.nrr, S.vals.stated_nrr]);
ok('home card: the gap shown is the difference', card.includes((parseFloat(S.vals.stated_nrr) - parseFloat(NW.D.nrr.toFixed(1))).toFixed(1) + ' points apart'), NW.D.nrr);

/* the menu marks a section only while a section is open: the page must say which one it is before any script runs */
ok('the body says it opens on the home page', /<body[^>]*data-page="intro"/.test(SHELL), (/<body[^>]*>/.exec(SHELL) || [])[0]);

/* the verdict: a mismatch is a figure compared with the company’s own numbers, not a definition or a late invoice */
const mk = (list, deal) => verdictLine({ checks:list.map(([id, sev]) => ({ id, sev, title:id })), deal:deal || null });
eq('verdict: nothing stated', mk([]), 'There is nothing stated to check yet.');
eq('verdict: a definition alone checks nothing', mk([['arr_basis', 'ok']]), 'There is nothing stated to check yet.');
eq('verdict: all agree', mk([['stated_arr', 'ok'], ['arr_basis', 'ok']]), 'Every figure that could be checked adds up.');
eq('verdict: one mismatch', mk([['stated_arr', 'major'], ['stated_nrr', 'ok']]), '1 figure does not match the company’s own numbers.');
eq('verdict: two mismatches', mk([['stated_arr', 'major'], ['stated_nrr', 'major']]), '2 figures do not match the company’s own numbers.');
eq('verdict: a definition is not a mismatch', mk([['stated_arr', 'ok'], ['arr_basis', 'major']]), 'The figures agree, with 1 point to explain.');
eq('verdict: late invoices are not a mismatch', mk([['stated_arr', 'major'], ['ar', 'major']]), '1 figure does not match the company’s own numbers.');
eq('verdict: only small gaps', mk([['stated_arr', 'minor'], ['services', 'minor']]), 'The figures broadly agree, with 2 points to explain.');
eq('verdict: a price out of reach', mk([['stated_arr', 'ok']], { returns:{ priceVsVc:-.4 } }), 'Every figure that could be checked adds up, but the price asks for more than the returns case supports.');
eq('verdict on the Series A example: nine, as the video says', verdictLine(NW).split(' ')[0], '9');
}
`;
runSuite('First impression: home card, menu, one-sentence verdict', TESTS);
