// Hand-written founder documents (every company and figure invented), in the way founders really write: one-line slides,
// arrows, ranges, approximations, big numbers above their label. Each case: file name, text, the values expected, and the
// fields that must stay empty (a wrong value is worse than none).  node tests/smartfill/founders.mjs [--v]
import { appSource, installStubs } from '../_harness.mjs';
installStubs(); (0, eval)(appSource() + ';globalThis.V={sfReadFile,sfExtract,sfResolveAll};');
const C = [
 ['deck-traction.txt', 'Traction\n$3.1M ARR, up from $1.2M a year ago\n118% NRR\n64 customers\nBurn: $210k/mo\n16 months runway', { stated_arr:3.1e6, arr_12mo:1.2e6, stated_nrr:118, stated_customers:64, net_burn:210000, stated_runway:16 }],
 ['deck-arrow.txt', 'Growth\nARR: $1.2M → $3.4M in 12 months\nCustomers: 22 → 61', { stated_arr:3.4e6, arr_12mo:1.2e6, stated_customers:61, customers_12mo:22 }],
 ['deck-bignum.txt', 'Key metrics\n\n$4.8M\nARR\n\n3.2x\nYoY growth\n\n112%\nNet revenue retention\n\n78%\nGross margin', { stated_arr:4.8e6, stated_growth:220, stated_nrr:112, gross_margin:78 }],
 ['deck-prose.txt', 'We just crossed $2M in ARR and are growing 15% month over month. We have 40+ paying customers including three Fortune 500s. Gross margins are 82%.', { stated_arr:2e6, stated_customers:40, gross_margin:82 }, ['stated_growth']],
 ['deck-ask.txt', 'The ask\nWe are raising an $8M Series A at a $32M pre-money valuation.\nUse of funds: 50% engineering, 30% go-to-market, 20% G&A\n18 months of runway', { round_size:8e6, round_pre_money:32e6 }],
 ['deck-ask2.txt', 'Raising $5M seed\n$20M post', { round_size:5e6 , round_pre_money:15e6 }],
 ['deck-ask3.txt', 'Seeking $12 million to scale. Previously raised $4.5M from Lakeshore and angels.', { round_size:12e6, total_raised:4.5e6 }],
 ['update-oct.txt', 'Hi all,\nOctober was solid. We closed the month at $1.86M ARR (+$110k net new). Cash in bank is $4.2M and we burned $240k, so about 17 months of runway. Team is now 23 people.\nThanks, Jo', { stated_arr:1.86e6, cash_on_hand:4.2e6, net_burn:240000, stated_runway:17, headcount_now:23 }],
 ['update-range.txt', 'Investor update\nRunway: 18-20 months\nWe expect to close 3-5 enterprise deals next quarter.\nCash: ~$2.9M\nBurn ~$150K per month', { stated_runway:18, cash_on_hand:2.9e6, net_burn:150000 }],
 ['deck-tam.txt', 'Market\nTAM $48B | SAM $6B | SOM $400M\nWe start with 12,000 mid-market logistics companies', { stated_tam:48e9, target_accounts:12000 }],
 ['deck-unit.txt', 'Unit economics\nCAC $9,400\nACV $38k\nLTV/CAC 4.6x\nPayback 11 months\nMagic number 1.1', { stated_cac:9400, stated_acv:38000, stated_ltv_cac:4.6, stated_cac_payback:11, stated_magic_number:1.1 }],
 ['deck-team.txt', 'Team\n14 people, 9 engineers\n3 co-founders, together since Stanford\nCTO built the core platform himself', { headcount_now:14, headcount_eng:9, founders_count:3 }],
 ['deck-churn.txt', 'Retention\nGross retention 94%\nNet retention 121%\nLogo churn <1% monthly', { stated_grr:94, stated_nrr:121 }],
 ['deck-target.txt', 'Plan\n2027 target: $10M ARR\n2028 goal: $30M ARR, 140% NRR\nWe will hire 40 people', {}, ['stated_arr', 'arr_now', 'stated_nrr', 'headcount_now']],
 ['deck-comp.txt', 'Competition\nIncumbent Corp has $200M ARR and 105% NRR.\nOur win rate against Incumbent Corp is 62%.', { win_rate_vs_primary:62 }, ['stated_arr', 'arr_now', 'stated_nrr']],
 ['deck-run.txt', 'We are at a $5.5M run rate, growing 2.8x year over year, with best-in-class 130% net dollar retention.', { stated_arr:5.5e6, stated_growth:180, stated_nrr:130 }],
 ['deck-mrr.txt', 'MRR: $92k\nPaying teams: 210\nNPS 61', { stated_arr:1104000, stated_customers:210, nps:61 }],
 ['deck-mrr2.txt', 'Monthly recurring revenue of $140,000 and churn of 2% per month', { stated_arr:1680000 }],
 ['faq.txt', 'Q: How much cash do you have?\nA: $3.3M as of November 30.\nQ: What is your monthly net burn?\nA: Roughly $185,000.\nQ: How many customers?\nA: 57 paying.', { cash_on_hand:3.3e6, net_burn:185000, customers_now:57 }],
 ['term.txt', 'Term sheet summary\nAmount: $10,000,000\nPre-money valuation: $40,000,000 fully diluted\nLiquidation preference: 1x non-participating\nOption pool: 10% post-closing unallocated\nBoard: 2 founders, 2 investors, 1 independent\nAnti-dilution: broad based weighted average', { round_size:10e6, round_pre_money:40e6, new_liq_pref:1, pool_target_post:10 }],
 ['pnl.csv', 'Metric,FY2024,FY2025,LTM Sep-26\nTotal revenue,820000,1950000,3310000\nCost of revenue,230000,490000,760000\nGross margin,72%,75%,77%\nSales & marketing,610000,1100000,1480000\nHeadcount,11,19,28', { gross_margin:77, sm_spend_l12:1480000, headcount_now:28 }],
 ['kpi.csv', 'KPI,Current,12 months ago\nARR,"$6,400,000","$3,100,000"\nCustomers,142,88\nNRR,109%,104%\nCash,"$9,800,000","$2,000,000"', { arr_now:6.4e6, arr_12mo:3.1e6, customers_now:142, customers_12mo:88, cash_on_hand:9.8e6 }],
 ['deck-fr.txt', 'Traction\nARR de 2,4 M€, contre 1,1 M€ il y a un an\n85 clients payants\nTrésorerie : 3,2 M€\nConsommation nette : 190 k€ par mois', { stated_arr:2.4e6, stated_customers:85, cash_on_hand:3.2e6, net_burn:190000 }],
 ['deck-euro.txt', 'Highlights\n€2.7M ARR (+140% YoY)\nGM 81%\n9 of our 10 largest customers expanded', { stated_arr:2.7e6, stated_growth:140, gross_margin:81 }],
 ['deck-ai.txt', 'Inference costs are 24% of revenue, down from 41%.\nGross margin improved from 48% to 63% in twelve months.', { inference_pct:24, gross_margin:63, gm_12mo:48 }],
 ['deck-pmf.txt', '52% of users would be very disappointed without us (n=118)\nNPS: 58', { pmf_very_disappointed:52, pmf_respondents:118, nps:58 }],
 ['email.txt', 'Quick answers: ARR is 2.1m, burn is around 175k a month, and we have 2.6m left in the bank. Top customer is 14% of ARR and top five are 38%.', { stated_arr:2.1e6, net_burn:175000, cash_on_hand:2.6e6, top1_pct:14, top5_pct:38 }],
 ['deck-sales.txt', 'Sales engine\n31% win rate\n47-day average sales cycle\n3.5x pipeline coverage\n68% of reps at quota', { win_rate:31, sales_cycle:47, pipeline_coverage:3.5, quota_attainment:68 }],
];
let want = 0, got = 0, wrong = 0; const miss = [];
const CLAIM = { arr_now:'stated_arr', customers_now:'stated_customers' };
for (const [name, text, exp, none] of C) {
  const r = await V.sfReadFile(new TextEncoder().encode(text), name);
  const e = r.ok ? V.sfExtract(r, { model:'ai_app' }) : { proposals:[] };
  const R = V.sfResolveAll([e], 'ai_app'), have = {};
  R.rows.forEach(x => { if (!(x.field in have)) have[x.field] = x; });
  for (const [k, v] of Object.entries(exp)) { want++;
    const c = have[k] || have[Object.keys(CLAIM).find(a => CLAIM[a] === k)] || have[CLAIM[k]];
    if (c && Math.abs(c.value - v) <= Math.abs(v) * 0.005) got++; else miss.push(`${name}: ${k} want ${v} got ${c ? c.value + ' (' + c.tier + ')' : '-'}`); }
  Object.values(have).forEach(x => { if (typeof x.value !== 'number' || x.tier === 'Low') return;
    const alt = CLAIM[x.field] || Object.keys(CLAIM).find(a => CLAIM[a] === x.field);
    const known = x.field in exp ? exp[x.field] : alt in exp ? exp[alt] : undefined;
    if ((known !== undefined && Math.abs(x.value - known) > Math.abs(known) * 0.005) || (none || []).includes(x.field)) { wrong++; miss.push(`WRONG ${name}: ${x.field}=${x.value} (${x.tier}) "${x.snippet || ''}"`); }
    else if (known === undefined && process.argv.includes('--v')) console.log(`extra ${name}: ${x.field}=${x.value} (${x.tier}) "${x.snippet || ''}"`); });
}
if (process.argv.includes('--v')) console.log(miss.join('\n'));
console.log(`founder documents: ${got}/${want} values found (${(got / want * 100).toFixed(1)}%), ${wrong} wrong`);
process.exitCode = got / want >= 0.9 && !wrong ? 0 : 1;
