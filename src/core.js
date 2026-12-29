
/* ═══════════════════════════════════════════════════════════════
   VC RISK RADAR v4 — evidence-first diligence engine
   © 2026 Axel De Sousa. All rights reserved. Proprietary licence (see LICENSE) · github.com/dsaxel05/VCR2
   ---------------------------------------------------------------
   Design rules enforced in this build:
   1. Never ask for a number that can be derived from other inputs.
   2. Separate what the company CLAIMS from what the data SHOWS —
      and prefer the company's own customer-level data to its summary.
   3. Score deterministically, from a versioned rubric, with weights.
   4. Suppress metrics that are not statistically meaningful at scale.
   5. Weight every number by the quality of the evidence behind it.
   6. Never render untrusted text with innerHTML without escaping.
   7. The model never scores. It extracts and it drafts prose.
   8. Output a question list, not a verdict.

   Modules, in bundle order: core · util · ledger · series · deal ·
   sim · patterns · library · charts · report · exports · demo · boot.
   Readable sources live in /src and are bundled into index.html by
   build.py. Engine tests: node tests/engine.test.mjs
   ═══════════════════════════════════════════════════════════════ */
/* Short for the lookup the page makes most. */
const $id = id => document.getElementById(id);
/* The printable memo of the last deal must never outlive it: Ctrl+P prints whatever #print-root holds. */
const clearPrint = () => { const p = $id('print-root'); if (p) p.textContent = ''; };

/* ── ESCAPING: every interpolation of user or model text goes through esc() ── */
const ESC_MAP = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC_MAP[c]);
const inSentence = t => String(t).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());   /* a title inside a sentence: "Deck ARR…" → "deck ARR…" */

/* ── TRUSTED TYPES: the one audited way into the page's HTML parser and into a Worker ──
   The CSP asks the browser to refuse any other string on its way into the HTML parser, the XML parser or a worker.
   Callers escape their own text with esc(); the policy itself only marks the string as app-made. */
const TT = globalThis.trustedTypes && trustedTypes.createPolicy('vcr2', {
  createHTML: s => s,
  createScript: s => s,   /* Smart fill's engine only (sfLoad): the policy runs it only if its SHA-256 is the one listed in this page */
  createScriptURL: u => { if (!/^blob:/.test(u) && u !== new URL('vendor/ocr/vcr2-ocr.js', location.href).href) throw new TypeError('Only a blob or the OCR thread may start a worker'); return u; }
});
const htmlOf = s => TT ? TT.createHTML(s) : s;
const setHTML = (el, s, outer) => { if (outer) el.outerHTML = htmlOf(s); else el.innerHTML = htmlOf(s); };
/* the one DOMParser use: XML for workbooks, inert HTML for Smart fill (a parsed document never runs its scripts) */
const parseDoc = (s, type) => new DOMParser().parseFromString(htmlOf(s), type || 'application/xml');
const parseXML = s => parseDoc(s);
const startWorker = src => { const u = URL.createObjectURL(new Blob([src], { type:'text/javascript' })); return new Worker(TT ? TT.createScriptURL(u) : u); };

/* ── FORMATTERS ── */
const nf = new Intl.NumberFormat('en-US');
function money(v) {
  if (v == null || !isFinite(v)) return 'n/a';
  const a = Math.abs(v), sign = v < 0 ? '-' : '';
  const cur = typeof curSym === 'function' ? curSym() : typeof MONEY_SYMBOL === 'string' ? MONEY_SYMBOL : '$';
  if (a >= 1e9) return sign + cur + (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return sign + cur + (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return sign + cur + Math.round(a / 1e3) + 'k';
  return sign + cur + Math.round(a);
}
const pctv = (v, d = 1) => v == null || !isFinite(v) ? 'n/a' : v.toFixed(d) + '%';
const xv   = (v, d = 2) => v == null || !isFinite(v) ? 'n/a' : v.toFixed(d) + 'x';
const numv = (v, d = 2) => v == null || !isFinite(v) ? 'n/a' : v.toFixed(d);

/* ═══════════════════════════════════════════════════════════════
   STAGES & BUSINESS MODELS
   ═══════════════════════════════════════════════════════════════ */
const STAGES = [
  { id:'preseed', n:'Pre-seed',  s:'< $250k ARR' },
  { id:'seed',    n:'Seed',      s:'$250k to $2M ARR' },
  { id:'a',       n:'Series A',  s:'$2M to $10M ARR' },
  { id:'b',       n:'Series B+', s:'$10M+ ARR' },
];

const MODELS = [
  { id:'saas',        em:'☁️', n:'B2B SaaS',        s:'Subscription software', calib:'full' },
  { id:'ai_app',      em:'🤖', n:'AI application',  s:'App layer on a model',  calib:'full' },
  { id:'marketplace', em:'⚡', n:'Marketplace',     s:'Two-sided, take rate',  calib:'partial' },
  { id:'fintech',     em:'💳', n:'Fintech',         s:'Regulated financial',   calib:'partial' },
];
const CALIB_NOTE = {
  full:    'The default thresholds are built for B2B SaaS and AI application companies, and the business-model section adds the metrics specific to this model. Every threshold is an editable calibration, not a market statistic. Load your own deals into the Library to recalibrate them on your data.',
  custom:  'This business model was added by the owner of this site. The core thresholds (retention, burn, growth, team, governance) apply as they do to every model, and the business-model section shows the inputs added for it. Treat dimension scores as directional and lean on the consistency checks and the revenue ledger, which are model-independent.',
  partial: 'Core thresholds are adapted from software benchmarks, and the business-model section adds the metrics that matter for this model. Treat dimension scores as directional and lean on the consistency checks and the revenue ledger, which are model-independent. Recalibrating from your own Library makes the scores specific to how you invest.',
};

/* ═══════════════════════════════════════════════════════════════
   EVIDENCE SECTIONS — PRIMITIVES ONLY
   Anything computable from these fields is NOT a field. See DERIVED.
   ═══════════════════════════════════════════════════════════════ */
const SECTIONS = [
  {
    id:'revenue', label:'Revenue & retention', em:'📊', ibg:'#0e1a2e',
    desc:'The ARR waterfall. Everything on the retention side is computed from these four movement figures.',
    fields:[
      { g:'Position', id:'arr_now',   lbl:'ARR today',              t:'num', unit:'$', req:true,
        hint:'Contracted recurring revenue only. Exclude one-off services and unsigned pipeline.' },
      { g:'Position', id:'arr_12mo',  lbl:'ARR 12 months ago',      t:'num', unit:'$', req:true,
        hint:'Same definition, same date last year. Growth is computed from this: do not enter a growth rate.' },
      { g:'Position', id:'arr_basis', lbl:'What the company counts as ARR', t:'select',
        options:['Live subscriptions only','Signed contracts, including not live yet (CARR)','Last month × 12, including usage','Includes pilots or one-off fees'],
        hint:'Not scored. AI companies in particular use “ARR” for four different things, and only the first can be compared with another company’s ARR.' },
      { g:'Movement (last 12 months)', id:'new_arr_l12',        lbl:'New-logo ARR added', t:'num', unit:'$',
        hint:'ARR from customers who were not customers 12 months ago.' },
      { g:'Movement (last 12 months)', id:'expansion_arr_l12',  lbl:'Expansion ARR',      t:'num', unit:'$',
        hint:'Upsell and seat growth inside existing accounts.' },
      { g:'Movement (last 12 months)', id:'churned_arr_l12',    lbl:'Churned ARR',        t:'num', unit:'$',
        hint:'ARR lost to full cancellations. Enter as a positive number.' },
      { g:'Movement (last 12 months)', id:'contraction_arr_l12',lbl:'Contraction ARR',    t:'num', unit:'$',
        hint:'ARR lost to downgrades on retained accounts. Positive number.' },
      { g:'Revenue quality', id:'gross_margin', lbl:'Gross margin', t:'num', unit:'%', req:true, chips:[45,60,75,85],
        hint:'(Revenue − COGS) ÷ Revenue. COGS includes hosting, inference, support and delivery.' },
      { g:'Revenue quality', id:'cogs_hosting',  lbl:'Annual hosting / inference cost', t:'num', unit:'$',
        hint:'Used to cross-check the stated gross margin.' },
      { g:'Revenue quality', id:'cogs_support',  lbl:'Annual support & delivery cost',  t:'num', unit:'$',
        hint:'Customer success, implementation, professional services headcount and vendors.' },
      { g:'Revenue quality', id:'services_pct',  lbl:'Non-recurring revenue share',     t:'num', unit:'%',
        hint:'Share of total revenue from implementation or services. Above 15% and the ARR label is doing work.' },
      { g:'Revenue quality', id:'pct_annual',    lbl:'ARR on annual or longer terms',   t:'num', unit:'%', chips:[25,50,75,95],
        hint:'Monthly-only contracts make NRR look better than the real commitment level.' },
      { g:'Collections', id:'deferred_revenue', lbl:'Deferred revenue balance', t:'num', unit:'$',
        hint:'Cash collected for services not yet delivered.' },
      { g:'Collections', id:'ar_over_90',       lbl:'Receivables over 90 days', t:'num', unit:'$',
        hint:'Booked revenue that has not been collected. A quiet churn indicator.' },
    ]
  },
  {
    id:'capital', label:'Capital & burn', em:'🔥', ibg:'#1e1308',
    desc:'Runway, burn efficiency and dilution overhang are all derived from these. Do not enter a runway figure.',
    fields:[
      { g:'Position', id:'cash_on_hand', lbl:'Cash and equivalents', t:'num', unit:'$', req:true,
        hint:'Bank balance today, excluding undrawn debt facilities.' },
      { g:'Position', id:'net_burn',     lbl:'Net monthly burn',     t:'num', unit:'$', req:true,
        hint:'Average over the last three months. Net of revenue collected, not gross spend.' },
      { g:'Position', id:'gross_burn',   lbl:'Gross monthly burn (all cash expenses)', t:'num', unit:'$',
        hint:'Everything that leaves the bank in a month, before revenue. Gives the runway if revenue stopped, and cross-checks the net burn.' },
      { g:'Position', id:'total_raised', lbl:'Total equity raised',  t:'num', unit:'$', req:true,
        hint:'Cumulative primary equity in. Excludes debt and unconverted SAFEs.' },
      { g:'Structure', id:'pre_money',         lbl:'Pre-money at last round', t:'num', unit:'$',
        hint:'Used to size the SAFE overhang and preference stack.' },
      { g:'Structure', id:'safes_outstanding', lbl:'SAFEs not yet converted', t:'num', unit:'$',
        hint:'Face value outstanding. This dilutes the next round, not the last one. Enter convertible notes separately below.' },
      { g:'Structure', id:'notes_principal', lbl:'Convertible notes outstanding (principal)', t:'num', unit:'$',
        hint:'Unlike SAFEs, notes accrue interest and convert on the pre-money. Terms go in Round & returns.' },
      { g:'Structure', id:'debt_outstanding',  lbl:'Venture debt outstanding', t:'num', unit:'$',
        hint:'Principal outstanding. Sits ahead of equity in a liquidation.' },
      { g:'Structure', id:'months_since_round',lbl:'Months since last round closed', t:'num', unit:'months' },
    ]
  },
  {
    id:'gtm', label:'Customers & go-to-market', em:'🎯', ibg:'#0a1e13',
    desc:'CAC, payback, LTV:CAC, ACV and magic number are all computed from the spend and count figures here.',
    fields:[
      { g:'Base', id:'customers_now',  lbl:'Paying customers today',        t:'num', unit:'', req:true,
        hint:'Paying logos, not seats or users. Sets whether retention metrics are meaningful.' },
      { g:'Base', id:'customers_12mo', lbl:'Paying customers 12 months ago',t:'num', unit:'' },
      { g:'Base', id:'logos_lost_l12', lbl:'Logos lost in last 12 months',  t:'num', unit:'' },
      { g:'Concentration', id:'top1_pct',  lbl:'Largest customer share of ARR', t:'num', unit:'%' },
      { g:'Concentration', id:'top5_pct',  lbl:'Top 5 share of ARR',            t:'num', unit:'%' },
      { g:'Concentration', id:'top10_pct', lbl:'Top 10 share of ARR',           t:'num', unit:'%' },
      { g:'Acquisition spend', id:'sm_spend_l12',     lbl:'Sales & marketing spend, last 12 months', t:'num', unit:'$',
        hint:'Fully loaded: salaries, commission, ad spend, events, tooling.' },
      { g:'Acquisition spend', id:'new_customers_l12',lbl:'New customers won, last 12 months', t:'num', unit:'',
        hint:'With S&M spend this gives blended CAC. Do not enter a CAC figure.' },
      { g:'Acquisition spend', id:'sm_spend_prior_q', lbl:'S&M spend, prior quarter', t:'num', unit:'$' },
      { g:'Acquisition spend', id:'new_arr_prior_q',  lbl:'Net new ARR, most recent quarter', t:'num', unit:'$',
        hint:'With prior-quarter S&M this gives the magic number.' },
      { g:'Sales motion', id:'win_rate',          lbl:'Win rate on qualified opportunities', t:'num', unit:'%', chips:[10,20,30,45] },
      { g:'Sales motion', id:'sales_cycle',       lbl:'Median sales cycle', t:'num', unit:'days' },
      { g:'Sales motion', id:'pipeline_coverage', lbl:'Pipeline coverage against next-quarter target', t:'num', unit:'x' },
      { g:'Sales motion', id:'quota_attainment',  lbl:'Reps at or above quota', t:'num', unit:'%', chips:[30,50,70,90],
        hint:'Leave blank if there are fewer than three quota-carrying reps.' },
      { g:'Sales motion', id:'pct_paid',          lbl:'New ARR from paid acquisition', t:'num', unit:'%' },
    ]
  },
  {
    id:'team', label:'Team', em:'🧑‍🚀', ibg:'#1a1108',
    desc:'Verifiable facts only. This build removes the behavioural and linguistic signals from v2. They had no validated predictive power.',
    fields:[
      { g:'Size', id:'headcount_now',  lbl:'Headcount today',            t:'num', unit:'', req:true },
      { g:'Size', id:'headcount_12mo', lbl:'Headcount 12 months ago',    t:'num', unit:'' },
      { g:'Size', id:'headcount_eng',  lbl:'Engineering headcount',      t:'num', unit:'' },
      { g:'Size', id:'headcount_sales',lbl:'Sales & marketing headcount',t:'num', unit:'' },
      { g:'Size', id:'avg_loaded_comp',lbl:'Average fully loaded cost per employee', t:'num', unit:'$',
        hint:'Salary, tax, benefits, equipment. Defaults to $165,000 if blank. Used to sanity-check burn.' },
      { g:'Founders', id:'founders_count',      lbl:'Number of founders', t:'num', unit:'' },
      { g:'Founders', id:'founder_max_equity',  lbl:'Largest founder stake', t:'num', unit:'%',
        hint:'A very lopsided split among active co-founders is a known source of later conflict.' },
      { g:'Founders', id:'founder_domain_years',lbl:'Years in this domain before founding', t:'num', unit:'years' },
      { g:'Founders', id:'prior_exit',     lbl:'A founder has a prior acquisition or IPO', t:'bool',
        hint:'Verifiable outcome, not a claim of prior startup experience.' },
      { g:'Founders', id:'founder_departed',lbl:'A co-founder has left since inception', t:'bool',
        hint:'If yes, ask how their equity was handled. Unresolved founder equity is a cap table problem.' },
      { g:'Founders', id:'founders_years_together', lbl:'Years the founders have worked together', t:'num', unit:'years', chips:[0,1,3,5],
        hint:'Including before this company. A proxy for cohesion: teams that have already worked through hard periods together break up less.' },
      { g:'Founders', id:'technical_founder', lbl:'A founder can build the core product themselves', t:'bool',
        hint:'Not “manages the engineers”: writes or designs the core of what is sold.' },
      { g:'Retention', id:'eng_departures_l12', lbl:'Engineering departures, last 12 months', t:'num', unit:'',
        hint:'Turnover rate is computed against engineering headcount.' },
    ]
  },
  {
    id:'market', label:'Market & competition', em:'🌍', ibg:'#081a14',
    desc:'TAM is computed bottom-up from named accounts and realised ACV. A typed-in market size is not accepted as an input to scoring.',
    fields:[
      { g:'Bottom-up sizing', id:'target_accounts', lbl:'Accounts that match the ICP', t:'num', unit:'',
        hint:'A defensible count of organisations that could buy this today. Not a market-report figure.' },
      { g:'Bottom-up sizing', id:'reachable_pct',   lbl:'Realistically reachable in 5 years', t:'num', unit:'%', chips:[2,5,10,20] },
      { g:'Competition', id:'primary_competitor',  lbl:'Primary competitor', t:'txt' },
      { g:'Competition', id:'win_rate_vs_primary', lbl:'Win rate in head-to-head deals', t:'num', unit:'%' },
      { g:'Competition', id:'pricing_move', lbl:'Last pricing action', t:'select',
        options:['Raised prices','Held prices','Discounted to win','Never tested'] },
      { g:'Competition', id:'switching_cost', lbl:'Cost for a customer to switch away', t:'select',
        options:['High: data or workflow lock-in','Medium: some migration effort','Low: swappable'] },
      { g:'Competition', id:'regulated_market', lbl:'Operates under a licensing or regulatory regime', t:'bool',
        hint:'A barrier and a risk at the same time. Scored neutrally, surfaced as a diligence item.' },
      { g:'Moat', id:'moat_type', lbl:'Main source of defensibility', t:'select',
        options:['Network effects','Proprietary technology or patents','Proprietary data','High switching costs','Economies of scale','Brand','None identified yet'],
        hint:'What stops a well-funded competitor from taking the market. Recorded, not scored: the evidence for it is what matters.' },
      { g:'Moat', id:'patents', lbl:'Patents granted or filed', t:'num', unit:'' },
      { g:'Product-market fit', id:'mission_critical', lbl:'How essential the product is to customers', t:'select',
        options:['Mission-critical: work stops without it','Important: painful to replace','Nice to have: discretionary'],
        hint:'The first line to be cut in a budget review is the one marked “nice to have”.' },
      { g:'Product-market fit', id:'pmf_very_disappointed', lbl:'Users who would be “very disappointed” without the product', t:'num', unit:'%', chips:[25,40,50,60],
        hint:'Sean Ellis test. 40% or more is the usual sign of product-market fit.' },
      { g:'Product-market fit', id:'pmf_respondents', lbl:'Respondents to that survey', t:'num', unit:'',
        hint:'Below about 30 answers the percentage is not scored.' },
      { g:'Product-market fit', id:'nps', lbl:'Net Promoter Score', t:'num', unit:'', chips:[0,20,40,60],
        hint:'% promoters − % detractors, from −100 to +100.' },
      { g:'Timing', id:'why_now', lbl:'Why now', t:'txt',
        hint:'The change (technology, regulation, cost, behaviour) that makes this possible today and was not true five years ago.' },
    ]
  },
  {
    id:'model', label:'Business-model specifics', em:'🧩', ibg:'#0b1b22',
    desc:'Metrics that only mean something for this business model. The fields shown follow the model chosen at setup, and the ones scored are scored only for that model.',
    fields:[
      { g:'Product usage', id:'seat_util', lbl:'Purchased seats or licences actively used', t:'num', unit:'%', models:['saas','ai_app'], chips:[40,60,75,90],
        hint:'Low utilisation is the leading indicator of contraction at renewal.' },
      { g:'Product usage', id:'usage_based_pct', lbl:'Revenue billed on usage rather than a fixed fee', t:'num', unit:'%', models:['saas','ai_app'],
        hint:'Usage revenue is real but volatile; it moves NRR in both directions.' },
      { g:'Model economics', id:'inference_pct', lbl:'Inference and model API cost as a share of revenue', t:'num', unit:'%', models:['ai_app'], chips:[10,20,35,50],
        hint:'Past a third of revenue, gross margin is mostly set by a supplier’s price list.' },
      { g:'Model economics', id:'gm_12mo', lbl:'Gross margin 12 months ago', t:'num', unit:'%', models:['ai_app','saas'],
        hint:'With today’s margin this gives the margin trend. AI applications often start low and must show the path up.' },
      { g:'Model economics', id:'top_model_share', lbl:'Inference spend with a single model provider', t:'num', unit:'%', models:['ai_app'] },
      { g:'Model economics', id:'proprietary_data', lbl:'The product depends on proprietary data or feedback loops a competitor cannot buy', t:'bool', models:['ai_app'],
        hint:'The main defence an application has against the model layer moving up the stack.' },
      { g:'Volume', id:'gmv_now', lbl:'GMV run-rate today, annualised', t:'num', unit:'$', models:['marketplace'],
        hint:'With ARR (net revenue run-rate) this gives the realised take rate.' },
      { g:'Volume', id:'gmv_12mo', lbl:'GMV run-rate 12 months ago, annualised', t:'num', unit:'$', models:['marketplace'] },
      { g:'Volume', id:'repeat_gmv_pct', lbl:'GMV from repeat buyers', t:'num', unit:'%', models:['marketplace'], chips:[20,35,50,70] },
      { g:'Unit economics', id:'contrib_margin', lbl:'Contribution margin per transaction', t:'num', unit:'%', models:['marketplace'],
        hint:'After payment processing, incentives, support and insurance.' },
      { g:'Unit economics', id:'incentives_pct', lbl:'Incentives and subsidies as a share of GMV', t:'num', unit:'%', models:['marketplace'],
        hint:'Growth bought with subsidies tends to leave when the subsidies do.' },
      { g:'Liquidity', id:'top_supplier_pct', lbl:'GMV from the top 10 suppliers', t:'num', unit:'%', models:['marketplace'] },
      { g:'Risk', id:'loss_rate', lbl:'Net credit and fraud losses as a share of volume', t:'num', unit:'%', models:['fintech'], chips:[0.5,1,2,4] },
      { g:'Risk', id:'licence_model', lbl:'Regulatory model', t:'select', models:['fintech'],
        options:['Own licences','Sponsor or partner bank','Licence application pending','Not regulated'] },
      { g:'Risk', id:'regulatory_findings', lbl:'Open regulatory findings, consent orders or partner-bank remediation', t:'bool', models:['fintech'] },
      { g:'Economics', id:'volume_now', lbl:'Processed or originated volume, annualised', t:'num', unit:'$', models:['fintech'] },
      { g:'Economics', id:'volume_12mo', lbl:'Volume 12 months ago, annualised', t:'num', unit:'$', models:['fintech'] },
    ]
  },
  {
    id:'govern', label:'Governance, cap table & technical risk', em:'⚖️', ibg:'#1e0a1e',
    desc:'Five of these are hard gates. A gate does not lower the score: it is flagged at the top of the report as a deal-breaker to resolve before terms.',
    fields:[
      { g:'Gates', id:'ip_assignments', lbl:'Every employee and contractor has signed IP assignment', t:'bool', gate:'no',
        hint:'Gate. One unsigned contractor can mean the company does not own its own product.' },
      { g:'Gates', id:'contractor_ip',  lbl:'Any risk a contractor retains rights to core IP', t:'bool', gate:'yes',
        hint:'Gate. Answer yes if this has not been affirmatively checked.' },
      { g:'Gates', id:'chain_title',    lbl:'Clean chain of title through every historical transfer', t:'bool', gate:'no',
        hint:'Gate. Covers predecessor entities, university licences and acquired code.' },
      { g:'Gates', id:'captable_documented', lbl:'Cap table is fully documented with no verbal promises', t:'bool', gate:'no',
        hint:'Gate. Undocumented equity promises surface at the worst possible moment.' },
      { g:'Gates', id:'taxes_current', lbl:'Payroll, income and sales taxes are filed and paid to date', t:'bool', gate:'no',
        hint:'Gate. Unpaid payroll taxes are a liability that can reach the officers personally; they are settled before closing.' },
      { g:'Terms', id:'liq_pref',   lbl:'Liquidation preference on the senior series', t:'num', unit:'x', chips:[1,1.5,2] },
      { g:'Terms', id:'participating', lbl:'Preference is participating', t:'bool' },
      { g:'Terms', id:'option_pool', lbl:'Unallocated option pool', t:'num', unit:'%', chips:[5,10,15,20] },
      { g:'Terms', id:'founder_vesting', lbl:'Founders are on an unexpired vesting schedule', t:'bool' },
      { g:'Terms', id:'litigation', lbl:'Material pending litigation', t:'bool' },
      { g:'Books', id:'audited_financials', lbl:'Financial statement quality', t:'select',
        options:['Audited','Reviewed','Compiled','Internal only'] },
      { g:'Books', id:'funds_separate', lbl:'Company bank accounts are fully separate from the founders’ personal finances', t:'bool',
        hint:'Commingled funds make the books unauditable and are among the first things a diligence accountant checks.' },
      { g:'Books', id:'valuation_409a', lbl:'A 409A valuation (US) or an independent valuation (Europe) from the last 12 months supports the option grants', t:'bool',
        hint:'Companies granting options. Without one, grants may be mispriced for tax purposes.' },
      { g:'Books', id:'insurance_dno', lbl:'D&O insurance is in place, or will be bound at closing', t:'bool' },
      { g:'Technical', id:'soc2', lbl:'SOC 2 status', t:'select',
        options:['Type II','Type I','In progress','None'] },
      { g:'Technical', id:'uptime_90d', lbl:'Measured uptime, last 90 days', t:'num', unit:'%', chips:[99,99.5,99.9,99.99],
        hint:'Measured, not the contractual SLA number.' },
      { g:'Technical', id:'p1_incidents', lbl:'Severity-1 incidents, last 12 months', t:'num', unit:'' },
      { g:'Technical', id:'infra_single_vendor', lbl:'A single infrastructure vendor outage takes the product down', t:'bool' },
      { g:'Technical', id:'model_single_vendor', lbl:'A single model provider outage takes the product down', t:'bool',
        hint:'Relevant for AI applications. Also a pricing-power question, not only an availability one.' },
      { g:'Technical', id:'dpas_signed', lbl:'Data processing agreements in place with enterprise customers', t:'bool' },
      { g:'Technical', id:'oss_reviewed', lbl:'Open-source licences reviewed: no copyleft code in what ships', t:'bool' },
    ]
  },
  {
    id:'claims', label:'What the company states', em:'🗣️', ibg:'#131025',
    desc:'Enter the headline numbers exactly as the deck, model or founder update presents them. Nothing here is scored. Every field is compared against the figure computed from the primitives above, and any gap becomes a finding.',
    claims:true,
    fields:[
      { g:'Headline', id:'stated_arr',     lbl:'ARR as stated in the deck', t:'num', unit:'$',
        hint:'The single most common diligence catch is a deck ARR that does not match the financial model.' },
      { g:'Headline', id:'stated_growth',  lbl:'Growth rate as stated',     t:'num', unit:'%' },
      { g:'Headline', id:'stated_runway',  lbl:'Runway as stated',          t:'num', unit:'months' },
      { g:'Retention', id:'stated_nrr',    lbl:'NRR as stated',             t:'num', unit:'%' },
      { g:'Retention', id:'stated_grr',    lbl:'GRR as stated',             t:'num', unit:'%' },
      { g:'Efficiency', id:'stated_rule40',        lbl:'Rule of 40 as stated',   t:'num', unit:'' },
      { g:'Efficiency', id:'stated_burn_multiple', lbl:'Burn multiple as stated',t:'num', unit:'' },
      { g:'Efficiency', id:'stated_magic_number',  lbl:'Magic number as stated', t:'num', unit:'' },
      { g:'Unit economics', id:'stated_cac',         lbl:'CAC as stated',          t:'num', unit:'$' },
      { g:'Unit economics', id:'stated_cac_payback', lbl:'CAC payback as stated',  t:'num', unit:'months' },
      { g:'Unit economics', id:'stated_ltv_cac',     lbl:'LTV:CAC as stated',      t:'num', unit:'x' },
      { g:'Unit economics', id:'stated_acv',         lbl:'ACV as stated',          t:'num', unit:'$' },
      { g:'Market', id:'stated_tam', lbl:'TAM as stated', t:'num', unit:'$',
        hint:'Compared against accounts × realised ACV. A gap of more than 10x means the figure is top-down.' },
      { g:'Headline', id:'stated_customers', lbl:'Customer count as stated', t:'num', unit:'',
        hint:'Logo counts are inflated by counting free users, pilots or subsidiaries separately.' },
      { g:'Unit economics', id:'stated_take_rate', lbl:'Take rate as stated', t:'num', unit:'%', models:['marketplace','fintech'] },
    ]
  },
  {
    id:'deal', label:'Round & returns', em:'💼', ibg:'#101a2a', deal:true,
    desc:'The proposed terms and your fund. Nothing here is scored. It drives the ownership, dilution, fund-return and liquidation analysis in the report. Leave it blank to skip that analysis.',
    fields:[
      { g:'Proposed round', id:'round_size', lbl:'Round size (new money)', t:'num', unit:'$' },
      { g:'Proposed round', id:'round_pre_money', lbl:'Pre-money valuation offered', t:'num', unit:'$',
        hint:'Headline pre-money. VCR2 assumes it includes the SAFE conversion and any pool top-up, which is the usual convention.' },
      { g:'Proposed round', id:'our_check', lbl:'Your cheque', t:'num', unit:'$' },
      { g:'Proposed round', id:'pool_target_post', lbl:'Option pool required post-money', t:'num', unit:'%', chips:[8,10,12,15],
        hint:'Any top-up needed to reach this is carved out of the pre-money.' },
      { g:'Proposed round', id:'new_liq_pref', lbl:'Liquidation preference on this round', t:'num', unit:'x', chips:[1,1.5,2] },
      { g:'Proposed round', id:'new_participating', lbl:'This round is participating preferred', t:'bool' },
      { g:'Proposed round', id:'new_part_cap', lbl:'Participation cap, as a multiple of the investment', t:'num', unit:'x', chips:[2,3],
        hint:'Participating preferred only. Leave blank for uncapped participation.' },
      { g:'Term sheet', id:'anti_dilution', lbl:'Anti-dilution protection', t:'select',
        options:['Broad-based weighted average','Narrow-based weighted average','Full ratchet','None'] },
      { g:'Term sheet', id:'board_after', lbl:'Board control after the round', t:'select',
        options:['Founders control the board','Balanced, with an independent director','Investors control the board'] },
      { g:'Term sheet', id:'cumulative_dividends', lbl:'Dividends are cumulative', t:'bool' },
      { g:'Term sheet', id:'redemption_rights', lbl:'Investors can force the company to buy back their shares (redemption)', t:'bool' },
      { g:'Term sheet', id:'pay_to_play', lbl:'Pay-to-play: investors who skip a down round lose their preferences', t:'bool' },
      { g:'Term sheet', id:'pro_rata_rights', lbl:'We get pro-rata rights in future rounds', t:'bool' },
      { g:'Term sheet', id:'information_rights', lbl:'We get monthly or quarterly financials (information rights)', t:'bool' },
      { g:'Term sheet', id:'board_seat', lbl:'We get a board or observer seat', t:'bool' },
      { g:'Existing structure', id:'prior_investor_pct', lbl:'Prior investors’ fully diluted stake before this round', t:'num', unit:'%',
        hint:'Excluding unconverted SAFEs. Needed for an exact liquidation waterfall; estimated if blank.' },
      { g:'Existing structure', id:'safe_cap', lbl:'SAFE valuation cap (post-money)', t:'num', unit:'$',
        hint:'With several SAFEs, enter total SAFE amount ÷ Σ(amount ÷ cap), not a simple average: it gives the right combined stake.' },
      { g:'Existing structure', id:'safe_discount', lbl:'SAFE discount', t:'num', unit:'%', chips:[0,10,15,20] },
      { g:'Existing structure', id:'safe_list', lbl:'Each SAFE, one per line', t:'txt', multiline:true, example:'250000, 8000000, 0',
        hint:'Optional and exact: one line per SAFE as “amount, valuation cap, discount %” (cap or discount may be left out), for example “250000, 8000000, 20”. When filled, it replaces the three SAFE boxes above and each SAFE converts at its own price.' },
      { g:'Existing structure', id:'notes_rate', lbl:'Convertible note interest rate', t:'num', unit:'%', chips:[4,6,8] },
      { g:'Existing structure', id:'notes_months', lbl:'Months since the notes were issued', t:'num', unit:'months' },
      { g:'Existing structure', id:'notes_cap', lbl:'Note valuation cap (pre-money)', t:'num', unit:'$' },
      { g:'Existing structure', id:'notes_discount', lbl:'Note discount', t:'num', unit:'%', chips:[0,15,20] },
      { g:'Your fund', id:'fund_size', lbl:'Fund size', t:'num', unit:'$',
        hint:'Sets the exit value this company would need to return the whole fund on its own.' },
      { g:'Your fund', id:'exit_multiple_assumption', lbl:'Exit multiple on ARR you would underwrite', t:'num', unit:'x', chips:[5,8,12,20],
        hint:'Your assumption, not a market fact. Turns an exit value into the ARR it requires.' },
      { g:'Your fund', id:'future_rounds', lbl:'Further priced rounds before exit', t:'num', unit:'', chips:[1,2,3,4] },
      { g:'Your fund', id:'dilution_per_round', lbl:'Dilution per future round, including pool refresh', t:'num', unit:'%', chips:[15,20,25] },
    ]
  },
  {
    id:'exits', label:'Exit scenarios', em:'🎯', ibg:'#14172a', deal:true,
    desc:'The VC Method and the First Chicago Method. Three exit cases, each with a probability, give the return this price produces and the price a target return would justify. Leave anything blank to use the estimate shown in the report.',
    fields:[
      { g:'Horizon and hurdle', id:'years_to_exit', lbl:'Years to exit', t:'num', unit:'years', chips:[5,7,10],
        hint:'Defaults by stage: 8 pre-seed, 7 seed, 6 Series A, 5 Series B+.' },
      { g:'Horizon and hurdle', id:'target_irr', lbl:'Target annual return (IRR)', t:'num', unit:'%', chips:[30,40,50,60],
        hint:'The VC Method’s discount rate, applied to the success (upside) case. It is high because it carries the risk of failure; early-stage investors typically use 40 to 60%.' },
      { g:'Horizon and hurdle', id:'fc_rate', lbl:'Discount rate once failure is in the probabilities', t:'num', unit:'%', chips:[20,25,30],
        hint:'First Chicago Method. The downside case already carries the failure risk, so the rate is lower. Default 25%.' },
      { g:'Cases', id:'exit_arr_base', lbl:'Base case: ARR at exit', t:'num', unit:'$',
        hint:'Blank = today’s ARR grown at today’s growth rate, decaying 30% a year.' },
      { g:'Cases', id:'exit_arr_up', lbl:'Upside case: ARR at exit', t:'num', unit:'$',
        hint:'Blank = the same path with growth decaying 15% a year, the “if it works” case.' },
      { g:'Cases', id:'exit_value_down', lbl:'Downside case: exit value', t:'num', unit:'$',
        hint:'Blank = a sale at 1× today’s ARR. Enter 0 for a wind-down.' },
      { g:'Probabilities', id:'prob_down', lbl:'Probability of the downside case', t:'num', unit:'%' },
      { g:'Probabilities', id:'prob_base', lbl:'Probability of the base case', t:'num', unit:'%' },
      { g:'Probabilities', id:'prob_up', lbl:'Probability of the upside case', t:'num', unit:'%',
        hint:'The three are rescaled to 100%. Defaults by stage lean on the downside, as venture outcomes do.' },
    ]
  },
];
/* Fields visible for the current business model. */
const sectionHidden = sec => typeof cfgHidden === 'function' && cfgHidden('sections', sec.id);
const visibleFields = sec => sectionHidden(sec) ? [] : sec.fields.filter(f => (!f.models || f.models.includes(S.model) || f.models.includes(modelKey())) && !(typeof cfgHidden === 'function' && cfgHidden('fields', f.id)));
const ALL_FIELDS = () => SECTIONS.flatMap(s => s.fields);

/* ═══════════════════════════════════════════════════════════════
   RUBRIC v3.0.0 — versioned, stage-aware, explicit weights
   Anchors are always ascending in value. dir says which end is good.
   ═══════════════════════════════════════════════════════════════ */
const RUBRIC = {
  version: '5.0.0',
  updated: '2026-10-04',

  /* Dimension weights must sum to 1 within each stage. */
  weights: {
    preseed: { team:0.32, market:0.26, govern:0.14, gtm:0.10, revenue:0.09, capital:0.09 },
    seed:    { team:0.24, revenue:0.20, market:0.18, capital:0.16, gtm:0.12, govern:0.10 },
    a:       { revenue:0.26, capital:0.20, gtm:0.18, team:0.14, market:0.12, govern:0.10 },
    b:       { revenue:0.28, capital:0.22, gtm:0.18, market:0.12, team:0.10, govern:0.10 },
  },

  /* Minimum sample sizes below which a metric is computed but NOT scored. */
  minN: {
    retention:      20,   // customers 12 months ago, for NRR / GRR / quick ratio
    unit_economics: 10,   // new customers won, for CAC and payback
    quota:           3,   // quota-carrying reps
    growth_base: 100000,  // ARR 12mo ago, below which a growth % is noise
    arr_per_fte:     5,   // headcount
    magic_number: 1000000,// ARR, below which quarterly magic number is noise
    pmf_survey:     30,   // survey responses, for the Sean Ellis product-market-fit test
  },

  /* Per-stage anchors. [poor, acceptable, good, excellent] mapped to [0,45,72,100]. */
  thresholds: {
    growth_yoy:   { dir:'hi', dim:'revenue', preseed:null,             seed:[50,150,250,400], a:[40,80,150,250],  b:[20,40,70,120] },
    nrr:          { dir:'hi', dim:'revenue', preseed:null,             seed:[85,95,105,125],  a:[90,100,112,130], b:[95,105,115,135] },
    grr:          { dir:'hi', dim:'revenue', preseed:null,             seed:[70,82,90,96],    a:[75,85,92,97],    b:[80,88,94,98] },
    quick_ratio:  { dir:'hi', dim:'revenue', preseed:null,             seed:[1,2,4,7],        a:[1,2,4,6],        b:[1,1.8,3,5] },
    gross_margin: { dir:'hi', dim:'revenue', notModels:['ai_app'], preseed:[35,55,70,82], seed:[40,58,72,84], a:[45,62,75,86], b:[50,66,78,88] },
    /* AI applications carry inference in COGS: ICONIQ 2026 reports a 45% average gross margin on AI products (2025) and
       Bessemer 2025 puts 'Shooting Star' AI companies near 60%. Editable calibration informed by those two sources. */
    gross_margin_ai: { dir:'hi', dim:'revenue', models:['ai_app'], preseed:[20,40,55,68], seed:[25,42,57,70], a:[30,45,60,72], b:[35,50,63,75] },
    logo_ret:     { dir:'hi', dim:'revenue', preseed:null,             seed:[65,78,88,95],    a:[70,82,90,96],    b:[75,86,92,97] },
    services_pct: { dir:'lo', dim:'revenue', preseed:[5,15,30,50],     seed:[5,15,30,50],     a:[5,12,25,45],     b:[3,10,20,40] },

    runway:       { dir:'hi', dim:'capital', preseed:[6,12,18,30],     seed:[6,12,20,30],     a:[6,12,20,30],     b:[9,15,24,36] },
    burn_multiple:{ dir:'lo', dim:'capital', preseed:null,             seed:[1,2,3.5,6],      a:[1,1.5,2.5,4],    b:[0.8,1.3,2,3.5] },
    hype_ratio:   { dir:'lo', dim:'capital', preseed:null,             seed:[1.5,3,7,15],     a:[1,2,4,9],        b:[1,1.5,3,6] },
    arr_per_fte:  { dir:'hi', dim:'capital', preseed:null,             seed:[40000,70000,110000,160000], a:[70000,110000,150000,220000], b:[100000,150000,210000,300000] },
    rule40:       { dir:'hi', dim:'capital', preseed:null,             seed:[-40,-10,20,45],  a:[-20,0,25,50],    b:[0,20,40,60] },

    cac_payback:  { dir:'lo', dim:'gtm', preseed:null,                 seed:[6,14,24,36],     a:[6,12,20,30],     b:[6,12,18,26] },
    ltv_cac:      { dir:'hi', dim:'gtm', preseed:null,                 seed:[1.2,2,3,5],      a:[1.5,2.5,3.5,6],  b:[1.8,2.8,4,7] },
    magic_number: { dir:'hi', dim:'gtm', preseed:null,                 seed:[0.3,0.6,0.9,1.4],a:[0.4,0.7,1,1.5],  b:[0.4,0.7,1,1.5] },
    win_rate:     { dir:'hi', dim:'gtm', preseed:[8,15,25,40],         seed:[8,15,25,40],     a:[10,18,28,42],    b:[12,20,30,45] },
    quota_att:    { dir:'hi', dim:'gtm', preseed:null,                 seed:[30,45,65,85],    a:[35,50,68,85],    b:[40,55,70,88] },
    pipeline_cov: { dir:'hi', dim:'gtm', preseed:[1.5,2.5,3.5,5],      seed:[1.5,2.5,3.5,5],  a:[2,3,4,6],        b:[2,3,4,6] },
    pct_paid:     { dir:'lo', dim:'gtm', preseed:[25,45,70,90],        seed:[25,45,70,90],    a:[25,45,70,90],    b:[25,45,70,90] },
    top5_conc:    { dir:'lo', dim:'gtm', preseed:[35,55,75,90],        seed:[25,40,60,80],    a:[20,35,55,75],    b:[15,28,45,65] },
    sales_cycle:  { dir:'lo', dim:'gtm', preseed:[30,60,120,200],      seed:[30,60,120,200],  a:[30,60,110,180],  b:[30,55,100,170] },

    domain_years: { dir:'hi', dim:'team', preseed:[0,2,6,12],          seed:[0,2,6,12],       a:[1,3,7,12],       b:[1,3,7,12] },
    eng_turnover: { dir:'lo', dim:'team', preseed:[5,12,22,35],        seed:[5,12,22,35],     a:[5,12,20,32],     b:[5,10,18,30] },
    founder_conc: { dir:'lo', dim:'team', preseed:[50,65,82,94],       seed:[50,65,82,94],    a:[50,65,82,94],    b:[50,65,82,94] },
    headcount_eff:{ dir:'hi', dim:'team', preseed:null,                seed:[0.3,0.8,1.5,3],  a:[0.3,0.8,1.5,3],  b:[0.3,0.8,1.5,3] },
    team_tenure:  { dir:'hi', dim:'team', preseed:[0,1,3,6],           seed:[0,1,3,6],        a:null,             b:null },

    tam_bottomup: { dir:'hi', dim:'market', preseed:[5e6,5e7,3e8,1e9], seed:[1e7,1e8,5e8,2e9],a:[5e7,3e8,1e9,5e9],b:[1e8,5e8,2e9,1e10] },
    penetration:  { dir:'lo', dim:'market', preseed:[1,5,15,35],       seed:[1,5,15,35],      a:[2,8,20,40],      b:[3,10,25,45] },
    win_vs_primary:{dir:'hi', dim:'market', preseed:[20,35,50,70],     seed:[20,35,50,70],    a:[25,40,55,72],    b:[25,40,55,72] },
    pmf_score:    { dir:'hi', dim:'market', preseed:[15,30,40,55],     seed:[15,30,40,55],    a:[20,32,42,55],    b:null },
    nps:          { dir:'hi', dim:'market', preseed:[0,20,40,60],      seed:[0,20,40,60],     a:[0,20,40,60],     b:[0,20,40,60] },

    option_pool:  { dir:'band', dim:'govern', ideal:[9,20], hard:[3,30], preseed:1, seed:1, a:1, b:1 },
    liq_pref:     { dir:'lo', dim:'govern', preseed:[1,1.5,2,3],       seed:[1,1.5,2,3],      a:[1,1.5,2,3],      b:[1,1.5,2,3] },
    safe_overhang:{ dir:'lo', dim:'govern', preseed:[5,15,30,50],      seed:[5,12,25,40],     a:[3,10,20,35],     b:[2,8,15,28] },
    uptime:       { dir:'hi', dim:'govern', preseed:[98,99.3,99.9,99.99], seed:[98,99.3,99.9,99.99], a:[98.5,99.5,99.9,99.99], b:[99,99.7,99.95,99.99] },
    p1_incidents: { dir:'lo', dim:'govern', preseed:[0,2,5,12],        seed:[0,2,5,12],       a:[0,2,4,10],       b:[0,1,3,8] },

    /* Business-model specific. Scored only for the models listed. */
    gm_trend:     { dir:'hi', dim:'revenue', models:['saas','ai_app'], preseed:[-15,-4,3,10], seed:[-15,-4,3,10], a:[-12,-3,2,8], b:[-10,-2,1,6] },
    inference_pct:{ dir:'lo', dim:'revenue', models:['ai_app'],        preseed:[10,20,35,55], seed:[10,20,35,55], a:[8,16,30,45],  b:[6,12,24,38] },
    seat_util:    { dir:'hi', dim:'gtm',     models:['saas','ai_app'], preseed:[35,55,72,88], seed:[35,55,72,88], a:[40,58,75,90], b:[45,60,78,92] },
    gmv_growth:   { dir:'hi', dim:'revenue', models:['marketplace'],   preseed:null, seed:[50,150,250,400], a:[40,80,150,250], b:[20,40,70,120] },
    repeat_pct:   { dir:'hi', dim:'gtm',     models:['marketplace'],   preseed:[10,25,45,65], seed:[15,30,50,70], a:[20,35,55,72], b:[25,40,60,75] },
    contrib_margin:{dir:'hi', dim:'capital', models:['marketplace'],   preseed:[-30,-5,10,25], seed:[-25,0,12,25], a:[-15,3,15,28], b:[-5,8,18,30] },
    incentives_pct:{dir:'lo', dim:'capital', models:['marketplace'],   preseed:[2,6,14,25],  seed:[2,6,12,20],  a:[1,4,9,16],    b:[1,3,7,12] },
    supplier_conc:{ dir:'lo', dim:'gtm',     models:['marketplace'],   preseed:[20,40,65,85], seed:[15,30,50,70], a:[10,22,40,60], b:[8,18,32,50] },
    loss_rate:    { dir:'lo', dim:'revenue', models:['fintech'],       preseed:[0.3,1,2.5,5], seed:[0.3,1,2.5,5], a:[0.3,0.8,2,4], b:[0.2,0.7,1.6,3.2] },
    volume_growth:{ dir:'hi', dim:'revenue', models:['fintech'],       preseed:null, seed:[50,150,250,400], a:[40,80,150,250], b:[20,40,70,120] },
  },

  /* Categorical scorers: value → 0-100. */
  categorical: {
    soc2:      { dim:'govern', map:{ 'Type II':100, 'Type I':70, 'In progress':45, 'None':20 }, stageFloor:{ preseed:0, seed:0, a:1, b:1 } },
    books:     { dim:'govern', map:{ 'Audited':100, 'Reviewed':78, 'Compiled':52, 'Internal only':30 } },
    switching: { dim:'market', map:{ 'High: data or workflow lock-in':100, 'Medium: some migration effort':60, 'Low: swappable':25 } },
    pricing:   { dim:'market', map:{ 'Raised prices':100, 'Held prices':62, 'Discounted to win':25, 'Never tested':45 } },
    licence:   { dim:'govern', models:['fintech'], map:{ 'Own licences':92, 'Sponsor or partner bank':58, 'Licence application pending':35, 'Not regulated':70 } },
    critical:  { dim:'market', map:{ 'Mission-critical: work stops without it':100, 'Important: painful to replace':62, 'Nice to have: discretionary':22 } },
  },

  /* Boolean modifiers: applied as point adjustments to a dimension, bounded. */
  booleans: [
    { id:'prior_exit',          dim:'team',   good:true,  pts:8,  note:'Founder has a prior acquisition or IPO' },
    { id:'founder_departed',    dim:'team',   good:false, pts:-7, note:'A co-founder has already left' },
    { id:'founder_vesting',     dim:'govern', good:true,  pts:5,  note:'Founders still vesting' },
    { id:'litigation',          dim:'govern', good:false, pts:-12,note:'Material pending litigation' },
    { id:'participating',       dim:'govern', good:false, pts:-8, note:'Participating preference on the senior series' },
    { id:'infra_single_vendor', dim:'govern', good:false, pts:-6, note:'Single infrastructure vendor is a single point of failure' },
    { id:'model_single_vendor', dim:'govern', good:false, pts:-6, note:'Single model provider is a single point of failure' },
    { id:'dpas_signed',         dim:'govern', good:true,  pts:4,  note:'Data processing agreements in place' },
    { id:'regulatory_findings', dim:'govern', good:false, pts:-12,note:'Open regulatory findings or remediation', models:['fintech'] },
    { id:'proprietary_data',    dim:'market', good:true,  pts:6,  note:'Proprietary data or feedback loops', models:['ai_app'] },
    { id:'technical_founder',   dim:'team',   good:true,  pts:5,  note:'A founder can build the core product' },
    { id:'funds_separate',      dim:'govern', good:true,  pts:3,  note:'Company and personal finances are separate' },
    { id:'funds_separate',      dim:'govern', good:true,  pts:-10,note:'Company and personal finances are mixed' },
    { id:'valuation_409a',      dim:'govern', good:true,  pts:-4, note:'No current 409A or independent valuation behind option grants' },
    { id:'oss_reviewed',        dim:'govern', good:true,  pts:2,  note:'Open-source licences reviewed' },
  ],

  /* Hard gates. A gate is flagged as a deal-breaker to resolve before terms; the score is still shown (investors read it with the gate in mind). */
  gates: [
    { id:'ip_assignments',      when:false, title:'IP assignments are not complete',
      why:'If any employee or contractor has not assigned their work, the company may not own the product it is selling. This is resolvable but it is resolved before terms, not after.' },
    { id:'contractor_ip',       when:true,  title:'A contractor may retain rights to core IP',
      why:'Ownership of the core technology is unconfirmed. Every other metric in this report is contingent on it.' },
    { id:'chain_title',         when:false, title:'Chain of title on IP is not clean',
      why:'A break anywhere in the historical transfer chain (a predecessor entity, a university licence, acquired code) leaves the current ownership unproven.' },
    { id:'captable_documented', when:false, title:'The cap table is not fully documented',
      why:'Verbal or undocumented equity promises surface during a financing or an exit, when they are most expensive to settle.' },
    { id:'taxes_current',       when:false, title:'Taxes are not filed and paid to date',
      why:'Unpaid payroll, income or sales taxes are liabilities that attach to the company, and payroll taxes can reach its officers personally. They are quantified and settled before closing.' },
  ],
};

/* ── STATE ── */
const modelLabel = id => (MODELS.find(m => m.id === id) || { n:'Custom model' }).n;
const blankState = () => ({
  name:'', stage:'seed', model:'saas', market:'us', asof:'', section:0,
  vals:{}, bools:{}, sel:{}, prov:{}, evid:{}, assume:{}, result:null, files:[],
  ledger:null, series:null, notes:'', checklist:{}, example:false, requests:[],
});
let S = blankState();
/* ═══════════════════════════════════════════════════════════════
   DERIVATION ENGINE
   Every headline metric is computed here. None of them is an input.
   ═══════════════════════════════════════════════════════════════ */

/* Fields the owner switched off in the Studio (directly or through their section) read as empty. */
let HIDDEN_IDS = new Set();
/* No figure in a due-diligence pack is above this. A value past it (a stray exponent, 1e308) is limited so that the report can neither hang
   nor overflow, and the report lists which inputs were limited. */
const GV_LIMIT = 1e13, GV_FIELD_MAX = { years_to_exit:60 };
let GV_CLAMPED = {};
const gv = id => {
  if (HIDDEN_IDS.has(id)) return null;
  let v = parseFloat(S.vals[id]);
  if (!Number.isFinite(v)) return null;
  const hi = GV_FIELD_MAX[id] != null ? GV_FIELD_MAX[id] : GV_LIMIT;
  if (Math.abs(v) > hi) { GV_CLAMPED[id] = v; v = v < 0 ? -hi : hi; }
  return v;
};
function inputLimitNotes() {
  return Object.keys(GV_CLAMPED).map(id => {
    const hi = GV_FIELD_MAX[id] != null ? GV_FIELD_MAX[id] : GV_LIMIT;
    const f = SECTIONS.flatMap(s => s.fields).filter(x => x.id === id).map(x => x.lbl)[0] || id;
    return `${f} was above the largest value the radar accepts (${hi.toLocaleString('en-US')}), so ${hi.toLocaleString('en-US')} was used.`;
  });
}
const gb = id => HIDDEN_IDS.has(id) || S.bools[id] === undefined ? null : S.bools[id];
const gs = id => HIDDEN_IDS.has(id) ? null : (S.sel[id] || null);
const gt = id => (S.vals[id] || '').toString().trim() || null;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const has = (...xs) => xs.every(x => x != null && isFinite(x));

function derive() {
  const D = {}, F = {};
  const put = (k, v, f) => { if (v != null && isFinite(v)) { D[k] = v; F[k] = f; } };
  const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;

  const arr = gv('arr_now'), arr0 = gv('arr_12mo');
  const nw = gv('new_arr_l12'), ex = gv('expansion_arr_l12');
  const ch = gv('churned_arr_l12'), co = gv('contraction_arr_l12');
  const gm = gv('gross_margin'), cash = gv('cash_on_hand'), burn = gv('net_burn');
  const raised = gv('total_raised'), cust = gv('customers_now'), cust0 = gv('customers_12mo');
  const hc = gv('headcount_now'), hc0 = gv('headcount_12mo'), hcEng = gv('headcount_eng');
  const comp = gv('avg_loaded_comp') || sx('defaultLoadedCost');

  /* — Growth and retention — */
  if (has(arr, arr0) && arr0 > 0) put('growth_yoy', (arr / arr0 - 1) * 100, 'ARR today ÷ ARR 12 months ago − 1');
  if (has(nw, ex, ch, co)) put('net_new_arr', nw + ex - ch - co, 'new + expansion − churned − contraction');
  else if (has(arr, arr0)) put('net_new_arr', arr - arr0, 'ARR today − ARR 12 months ago');

  if (has(arr0, ex, ch, co) && arr0 > 0)
    put('nrr', (arr0 + ex - ch - co) / arr0 * 100, '(opening ARR + expansion − churn − contraction) ÷ opening ARR');
  if (has(arr0, ch, co) && arr0 > 0)
    put('grr', (arr0 - ch - co) / arr0 * 100, '(opening ARR − churn − contraction) ÷ opening ARR');
  if (has(nw, ex, ch, co)) {
    if ((ch + co) > 0) put('quick_ratio', (nw + ex) / (ch + co), '(new + expansion) ÷ (churned + contraction)');
    else if (nw + ex > 0) put('quick_ratio', QR_CAP, `no churn or contraction in the period (shown at the cap of ${QR_CAP})`);
  }

  if (has(cust0, gv('logos_lost_l12')) && cust0 > 0) {
    const lr = gv('logos_lost_l12') / cust0 * 100;
    put('logo_churn', lr, 'logos lost ÷ logos 12 months ago');
    put('logo_ret', 100 - lr, '100 − logo churn rate');
  }

  /* — Capital efficiency — */
  if (has(cash, burn)) {
    if (burn > 0) put('runway', cash / burn, 'cash ÷ net monthly burn');
    /* "Not burning" needs something that covers the costs: revenue, or a negative burn. No revenue, no cash and no burn is an empty form, not a runway. */
    else if (cash >= 0 && (arr > 0 || burn < 0)) { put('runway', RUNWAY_CAP, 'not burning: revenue covers costs'); D._notBurning = true; }
  }
  /* Burn multiple: burn over the same period as the net new ARR when twelve months of financials are loaded;
     otherwise the current monthly burn × 12 (a proxy, said so in the formula). */
  const burn12 = trailingBurn12();
  const burnYear = burn12 != null ? burn12 : (burn != null ? burn * 12 : null);
  const bmBasis = burn12 != null ? 'net burn over the last 12 months (monthly financials)' : 'annualised net burn (current monthly burn × 12)';
  if (burnYear != null && D.net_new_arr != null) {
    if (burnYear <= 0) { if (D.net_new_arr > 0) put('burn_multiple', 0, 'not burning while ARR grew: the best possible burn multiple'); }
    else if (D.net_new_arr > 0) put('burn_multiple', burnYear / D.net_new_arr, bmBasis + ' ÷ net new ARR');
    else { put('burn_multiple', BM_CAP, 'burning while net new ARR was zero or negative: no growth bought (shown at the cap)'); D._bmNoGrowth = true; }
  }
  if (has(raised, arr) && arr > 0) put('hype_ratio', raised / arr, 'total equity raised ÷ ARR');
  if (has(arr, hc) && hc > 0) put('arr_per_fte', arr / hc, 'ARR ÷ headcount');
  if (has(arr, burn) && arr > 0) put('fcf_margin', -(burn * 12) / arr * 100, '−(annualised net burn) ÷ ARR (a net-burn proxy for FCF)');
  if (D.growth_yoy != null && D.fcf_margin != null) put('rule40', D.growth_yoy + D.fcf_margin, 'growth % + FCF margin %');
  if (has(D.net_new_arr, hc, hc0, comp) && (hc - hc0) > 0)
    put('headcount_eff', D.net_new_arr / ((hc - hc0) * comp), 'net new ARR ÷ (net new headcount × loaded cost)');

  /* — Unit economics — */
  if (has(arr, cust) && cust > 0) put('acv', arr / cust, 'ARR ÷ paying customers');
  const sm = gv('sm_spend_l12'), nc = gv('new_customers_l12');
  if (has(sm, nc) && nc > 0) put('cac', sm / nc, 'S&M spend ÷ new customers won');
  /* Unit economics are about the customers being bought now: new-logo ACV when it can be computed. */
  if (has(nw, nc) && nc > 0 && nw >= 0) put('acv_new', nw / nc, nw > 0 ? 'new-logo ARR ÷ new customers won' : 'no new-logo ARR from the customers won');
  const acvU = D.acv_new != null ? D.acv_new : D.acv, acvWord = D.acv_new != null ? 'new-customer ACV' : 'average ACV (new-logo ARR not entered)';
  if (has(D.cac, acvU, gm) && acvU >= 0) {
    if (acvU === 0) put('cac_payback', PAYBACK_CAP, 'customers were won but brought no new-logo ARR: acquisition cost is never paid back (shown at the cap)');
    else if (gm > 0) put('cac_payback', D.cac / (acvU * gm / 100 / 12), `CAC ÷ monthly gross profit per customer, on ${acvWord}`);
    else put('cac_payback', PAYBACK_CAP, 'gross margin is zero or negative: acquisition cost is never paid back (shown at the cap)');
  }
  const lifeCap = ltvCapYears();
  if (has(acvU, gm, D.logo_churn)) {
    const life = D.logo_churn > 0 ? Math.min(100 / D.logo_churn, lifeCap) : lifeCap;
    if (gm > 0) put('ltv', acvU * gm / 100 * life, `annual gross profit per customer (${acvWord}) × expected lifetime: 1 ÷ logo churn, capped at ${lifeCap} years`);
    else put('ltv', 0, 'gross margin is zero or negative: a customer returns no gross profit');
  }
  if (has(D.ltv, D.cac) && D.cac > 0) put('ltv_cac', D.ltv / D.cac, `LTV ÷ CAC (gross profit, lifetime capped at ${lifeCap} years)`);
  const smq = gv('sm_spend_prior_q'), nnq = gv('new_arr_prior_q');
  /* Magic number = (quarterly revenue gain × 4) ÷ prior-quarter S&M. Net new ARR in a quarter already equals
     that quarterly revenue gain × 4, so it is divided by S&M directly — multiplying it by 4 again overstates it fourfold. */
  if (has(smq, nnq) && smq > 0) put('magic_number', nnq / smq, 'net new ARR in the quarter ÷ prior-quarter S&M');

  /* — Team — */
  if (has(hcEng, gv('eng_departures_l12')) && hcEng > 0)
    put('eng_turnover', gv('eng_departures_l12') / hcEng * 100, 'engineering departures ÷ engineering headcount');
  if (has(hc, hc0) && hc0 > 0) put('headcount_growth', (hc / hc0 - 1) * 100, 'headcount today ÷ headcount 12 months ago − 1');
  if (gv('founders_count') > 1 && gv('founder_max_equity') != null)
    put('founder_conc', gv('founder_max_equity'), 'largest founder stake among multiple founders');

  /* — Market — */
  const ta = gv('target_accounts');
  if (has(ta, D.acv)) put('tam_bottomup', ta * D.acv, 'ICP account count × realised ACV');
  if (has(D.tam_bottomup, gv('reachable_pct')))
    put('sam', D.tam_bottomup * gv('reachable_pct') / 100, 'bottom-up TAM × reachable share');
  if (has(arr, D.tam_bottomup) && D.tam_bottomup > 0)
    put('penetration', arr / D.tam_bottomup * 100, 'ARR ÷ bottom-up TAM');

  /* — Structure — */
  const notesAcc = notesAccrued();
  if (notesAcc != null) put('notes_accrued', notesAcc, 'note principal × (1 + interest rate × years outstanding), simple interest');
  const convOut = (gv('safes_outstanding') || 0) + (notesAcc || 0);
  if ((gv('safes_outstanding') != null || notesAcc != null) && gv('pre_money') > 0)
    put('safe_overhang', convOut / gv('pre_money') * 100, notesAcc ? 'unconverted SAFEs and notes (with accrued interest) ÷ pre-money valuation' : 'unconverted SAFEs ÷ pre-money valuation');

  /* — Burn: gross versus net — */
  const gross = gv('gross_burn');
  if (has(cash, gross) && gross > 0) put('runway_gross', cash / gross, 'cash ÷ gross monthly burn: months left if revenue stopped');
  if (has(gross, arr)) put('burn_from_gross', gross - arr / 12, 'gross burn − monthly recurring revenue (ARR ÷ 12)');

  /* — Product-market fit and team cohesion — */
  if (gv('pmf_very_disappointed') != null) put('pmf_score', gv('pmf_very_disappointed'), 'share of surveyed users “very disappointed” without the product (Sean Ellis test)');
  if (gv('nps') != null) put('nps', gv('nps'), '% promoters − % detractors');
  if (gv('founders_years_together') != null && !(gv('founders_count') != null && gv('founders_count') < 2))
    put('team_tenure', gv('founders_years_together'), 'years the founders have worked together');

  /* — Cross-check helpers — */
  if (has(gv('cogs_hosting'), gv('cogs_support'), arr) && arr > 0)
    put('gm_implied', (1 - (gv('cogs_hosting') + gv('cogs_support')) / arr) * 100, '1 − (hosting + support cost) ÷ ARR');
  if (has(hc, comp, arr, gm))
    put('burn_implied', (hc * comp / 12) - (arr / 12 * gm / 100), '(headcount × loaded cost ÷ 12) − monthly gross profit');
  if (has(gv('ar_over_90'), arr) && arr > 0)
    put('ar_share', gv('ar_over_90') / arr * 100, 'receivables over 90 days ÷ ARR');

  /* — Customer ledger overrides: cohort-true retention beats the waterfall approximation — */
  if (LED && LED.window >= 6) {
    const wl = LED.window === 12 ? '' : ` (trailing ${LED.window} months, not a full year)`;
    if (D.nrr != null) put('nrr_flow', D.nrr, F.nrr);
    if (LED.nrrCohort != null) put('nrr', LED.nrrCohort, 'cohort NRR from the customer ledger: today’s MRR of customers live 12 months ago ÷ their MRR then' + wl);
    if (LED.grrCohort != null) put('grr', LED.grrCohort, 'cohort GRR from the customer ledger: each base customer capped at its starting MRR' + wl);
    if (LED.logoRet != null) { put('logo_ret', LED.logoRet, 'base-period customers still billing today, from the ledger' + wl); put('logo_churn', 100 - LED.logoRet, '100 − ledger logo retention'); }
    if (LED.cmgr3 != null) put('cmgr3', LED.cmgr3, 'compound monthly MRR growth, last 3 months (ledger)');
    if (LED.cmgr12 != null) put('cmgr12', LED.cmgr12, 'compound monthly MRR growth, last 12 months (ledger)');
    /* Growth from the ledger too, so both ends of the year come from the same source (a summary ARR above the ledger would
       otherwise inflate growth against a ledger-based opening ARR). The financials' figure stays visible as growth_form. */
    if (LED.window === 12 && LED.arrNow != null && LED.arrBase > 0) {
      if (D.growth_yoy != null) put('growth_form', D.growth_yoy, F.growth_yoy + ' (the financials)');
      put('growth_yoy', (LED.arrNow / LED.arrBase - 1) * 100, 'ARR growth from the customer ledger: ARR today ÷ ARR 12 months ago − 1, both from the ledger');
      if (D.fcf_margin != null) put('rule40', D.growth_yoy + D.fcf_margin, 'growth % (customer ledger) + FCF margin %');
    }
  }

  /* — Business-model specific — */
  if (has(gm, gv('gm_12mo'))) put('gm_trend', gm - gv('gm_12mo'), 'gross margin today − gross margin 12 months ago (pts)');
  if (gv('inference_pct') != null) put('inference_pct', gv('inference_pct'), 'entered directly');
  if (gv('seat_util') != null) put('seat_util', gv('seat_util'), 'entered directly');
  if (has(gv('gmv_now'), gv('gmv_12mo')) && gv('gmv_12mo') > 0) put('gmv_growth', (gv('gmv_now') / gv('gmv_12mo') - 1) * 100, 'GMV run-rate today ÷ 12 months ago − 1');
  if (modelKey() === 'marketplace' && has(arr, gv('gmv_now')) && gv('gmv_now') > 0) put('take_rate', arr / gv('gmv_now') * 100, 'net revenue run-rate (ARR) ÷ GMV run-rate');
  if (modelKey() === 'fintech' && has(arr, gv('volume_now')) && gv('volume_now') > 0) put('take_rate', arr / gv('volume_now') * 100, 'net revenue run-rate (ARR) ÷ processed volume');
  if (has(gv('volume_now'), gv('volume_12mo')) && gv('volume_12mo') > 0) put('volume_growth', (gv('volume_now') / gv('volume_12mo') - 1) * 100, 'volume today ÷ 12 months ago − 1');
  if (gv('repeat_gmv_pct') != null) put('repeat_pct', gv('repeat_gmv_pct'), 'entered directly');
  if (gv('contrib_margin') != null) put('contrib_margin', gv('contrib_margin'), 'entered directly');
  if (gv('incentives_pct') != null) put('incentives_pct', gv('incentives_pct'), 'entered directly');
  if (gv('top_supplier_pct') != null) put('supplier_conc', gv('top_supplier_pct'), 'entered directly');
  if (gv('loss_rate') != null) put('loss_rate', gv('loss_rate'), 'entered directly');
  if (gv('p1_incidents') != null) put('p1_incidents', gv('p1_incidents'), 'entered directly');

  /* — Display only, never scored. The thresholds and the multiple are the owner's assumptions (Studio, Scoring constants). — */
  const smY = gv('sm_spend_l12');
  if (has(D.net_new_arr, smY) && smY > 0) { const v = D.net_new_arr / smY, lo = sx('salesEffFlag');
    put('sales_eff', v, `net new ARR ÷ S&M spend, last 12 months${v < lo ? `; flagged: below your ${lo}` : ''}`); }
  if (has(D.logo_churn, D.grr) && D.grr < 100) { const v = D.logo_churn / (100 - D.grr), lo = sx('churnMixFlag');
    put('churn_mix', v, `logo churn ÷ revenue churn (100 − GRR)${v < lo ? `; flagged: below your ${lo}, the larger customers are leaving` : ''}`); }
  const post = has(gv('round_pre_money'), gv('round_size')) ? gv('round_pre_money') + gv('round_size') : null, mult = sx('nextRoundMultiple');
  if (post > 0) put('round_arr_need', post / mult, `today’s post-money ÷ ${mult}x ARR (your next-round multiple): the ARR that keeps the next round from pricing below this one`);
  const gM = D.cmgr12 != null ? D.cmgr12 : D.growth_yoy != null ? (Math.pow(1 + D.growth_yoy / 100, 1 / 12) - 1) * 100 : null;
  if (D.round_arr_need != null && has(arr, gM, D.runway) && !D._notBurning) {
    const a0 = LED && LED.arrNow != null ? LED.arrNow : arr;   /* the ledger's ARR with the ledger's growth rate */
    const t = Math.max(0, D.runway - 6), v = a0 * Math.pow(1 + gM / 100, t), low = v < D.round_arr_need;
    put('round_arr_at6', v, `ARR grown ${numv(gM, 1)}% a month for ${numv(t, 1)} months, until 6 months of runway are left: ${low ? 'below what the next round needs, down-round risk' : 'covers what the next round needs'}`);
  }

  /* — Cash-out date, for the report — */
  if (D.runway != null && !D._notBurning && S.asof && /^\d{4}-\d{2}$/.test(S.asof)) D._cashOut = monthAdd(S.asof, Math.floor(D.runway));

  /* Pass-through values used directly in scoring */
  if (gm != null) put('gross_margin', gm, 'entered directly');
  if (gm != null && modelKey() === 'ai_app') put('gross_margin_ai', gm, 'entered directly (AI-application ranges)');
  if (gv('top5_pct') != null) put('top5_conc', gv('top5_pct'), 'entered directly');
  if (gv('win_rate') != null) put('win_rate', gv('win_rate'), 'entered directly');
  if (gv('quota_attainment') != null) put('quota_att', gv('quota_attainment'), 'entered directly');
  if (gv('pipeline_coverage') != null) put('pipeline_cov', gv('pipeline_coverage'), 'entered directly');
  if (gv('pct_paid') != null) put('pct_paid', gv('pct_paid'), 'entered directly');
  if (gv('sales_cycle') != null) put('sales_cycle', gv('sales_cycle'), 'entered directly');
  if (gv('services_pct') != null) put('services_pct', gv('services_pct'), 'entered directly');
  if (gv('founder_domain_years') != null) put('domain_years', gv('founder_domain_years'), 'entered directly');
  if (gv('option_pool') != null) put('option_pool', gv('option_pool'), 'entered directly');
  if (gv('liq_pref') != null) put('liq_pref', gv('liq_pref'), 'entered directly');
  if (gv('uptime_90d') != null) put('uptime', gv('uptime_90d'), 'entered directly');
  if (gv('win_rate_vs_primary') != null) put('win_vs_primary', gv('win_rate_vs_primary'), 'entered directly');
  if (gv('reachable_pct') != null) put('penetration_target', gv('reachable_pct'), 'entered directly');

  /* Owner-defined metrics from the Studio, and built-ins the owner switched off. */
  cfgDerive(D, F);
  return { D, F };
}

/* Labels for derived metrics, used in the UI and the export. */
const DLABEL = {
  growth_yoy:'Growth YoY', net_new_arr:'Net new ARR', nrr:'Net revenue retention', grr:'Gross revenue retention',
  quick_ratio:'Quick ratio', logo_churn:'Logo churn', logo_ret:'Logo retention', runway:'Runway',
  burn_multiple:'Burn multiple', hype_ratio:'Capital raised per $1 of ARR', arr_per_fte:'ARR per employee',
  fcf_margin:'FCF margin (burn proxy)', rule40:'Rule of 40', headcount_eff:'ARR per dollar of new headcount',
  acv:'Realised ACV', cac:'Blended CAC', cac_payback:'CAC payback', ltv:'LTV (gross profit)', ltv_cac:'LTV:CAC',
  magic_number:'Magic number', eng_turnover:'Engineering turnover', headcount_growth:'Headcount growth',
  founder_conc:'Largest founder stake', tam_bottomup:'Bottom-up TAM', sam:'Serviceable market',
  penetration:'Current penetration', safe_overhang:'SAFE overhang', gm_implied:'Gross margin implied by COGS',
  burn_implied:'Burn implied by headcount', ar_share:'Aged receivables share', gross_margin:'Gross margin',
  top5_conc:'Top 5 customer concentration', win_rate:'Win rate', quota_att:'Quota attainment',
  pipeline_cov:'Pipeline coverage', pct_paid:'Paid acquisition share', sales_cycle:'Sales cycle',
  services_pct:'Non-recurring revenue share', domain_years:'Founder domain years', option_pool:'Option pool',
  liq_pref:'Liquidation preference', uptime:'Uptime', win_vs_primary:'Win rate vs primary competitor',
  penetration_target:'Reachable share of market',
  nrr_flow:'NRR from the waterfall (all customers)', sales_eff:'Sales efficiency (net new ARR ÷ S&M)', churn_mix:'Churn mix (logo ÷ revenue churn)', round_arr_need:'ARR to hold today’s valuation', growth_form:'Growth YoY in the financials', round_arr_at6:'Projected ARR at 6 months of runway', cmgr3:'Monthly growth, last 3 months', cmgr12:'Monthly growth, last 12 months',
  gm_trend:'Gross margin trend', inference_pct:'Inference cost share of revenue', seat_util:'Seat utilisation',
  gmv_growth:'GMV growth', take_rate:'Realised take rate', volume_growth:'Volume growth', repeat_pct:'Repeat-buyer GMV share',
  contrib_margin:'Contribution margin', incentives_pct:'Incentives share of GMV', supplier_conc:'Top-10 supplier concentration',
  loss_rate:'Loss rate', p1_incidents:'Severity-1 incidents', gross_margin_ai:'Gross margin (AI application)', acv_new:'New-customer ACV',
  notes_accrued:'Convertible notes with accrued interest', runway_gross:'Runway if revenue stopped', burn_from_gross:'Net burn implied by gross burn',
  pmf_score:'Product-market fit survey (“very disappointed”)', nps:'Net Promoter Score', team_tenure:'Years founders have worked together',
};
const DUNIT = {
  growth_yoy:'%', nrr:'%', grr:'%', logo_churn:'%', logo_ret:'%', fcf_margin:'%', rule40:'', penetration:'%',
  net_new_arr:'$', runway:'mo', burn_multiple:'', hype_ratio:'x', arr_per_fte:'$', headcount_eff:'x',
  acv:'$', cac:'$', cac_payback:'mo', ltv:'$', ltv_cac:'x', magic_number:'', quick_ratio:'x',
  eng_turnover:'%', headcount_growth:'%', founder_conc:'%', tam_bottomup:'$', sam:'$', safe_overhang:'%',
  gm_implied:'%', burn_implied:'$', ar_share:'%', gross_margin:'%', top5_conc:'%', win_rate:'%',
  quota_att:'%', pipeline_cov:'x', pct_paid:'%', sales_cycle:'d', services_pct:'%', domain_years:'y',
  option_pool:'%', liq_pref:'x', uptime:'%', win_vs_primary:'%', penetration_target:'%',
  nrr_flow:'%', sales_eff:'x', churn_mix:'x', round_arr_need:'$', growth_form:'%', round_arr_at6:'$', cmgr3:'%', cmgr12:'%', gm_trend:'pts', inference_pct:'%', seat_util:'%', gmv_growth:'%', take_rate:'%',
  volume_growth:'%', repeat_pct:'%', contrib_margin:'%', incentives_pct:'%', supplier_conc:'%', loss_rate:'%', p1_incidents:'n',
  notes_accrued:'$', runway_gross:'mo', burn_from_gross:'$', pmf_score:'%', nps:'n', team_tenure:'y', gross_margin_ai:'%', acv_new:'$',
};
/* Which form inputs each metric rests on — used to weight evidence quality. */
const INPUTS_OF = {
  growth_yoy:['arr_now','arr_12mo'], nrr:['arr_12mo','expansion_arr_l12','churned_arr_l12','contraction_arr_l12'],
  grr:['arr_12mo','churned_arr_l12','contraction_arr_l12'], quick_ratio:['new_arr_l12','expansion_arr_l12','churned_arr_l12','contraction_arr_l12'],
  logo_ret:['customers_12mo','logos_lost_l12'], runway:['cash_on_hand','net_burn'], burn_multiple:['net_burn','new_arr_l12','expansion_arr_l12','churned_arr_l12','contraction_arr_l12'],
  hype_ratio:['total_raised','arr_now'], arr_per_fte:['arr_now','headcount_now'], rule40:['arr_now','arr_12mo','net_burn'],
  cac_payback:['sm_spend_l12','new_customers_l12','new_arr_l12','gross_margin'], ltv_cac:['sm_spend_l12','new_customers_l12','new_arr_l12','gross_margin','logos_lost_l12','customers_12mo'],
  magic_number:['sm_spend_prior_q','new_arr_prior_q'], top5_conc:['top5_pct'], quota_att:['quota_attainment'], pipeline_cov:['pipeline_coverage'],
  domain_years:['founder_domain_years'], eng_turnover:['eng_departures_l12','headcount_eng'], founder_conc:['founder_max_equity'],
  headcount_eff:['headcount_now','headcount_12mo','arr_now','arr_12mo'], tam_bottomup:['target_accounts','arr_now','customers_now'],
  penetration:['target_accounts','arr_now'], win_vs_primary:['win_rate_vs_primary'], safe_overhang:['safes_outstanding','notes_principal','pre_money'],
  pmf_score:['pmf_very_disappointed'], nps:['nps'], team_tenure:['founders_years_together'], runway_gross:['cash_on_hand','gross_burn'], sales_eff:['new_arr_l12','expansion_arr_l12','churned_arr_l12','contraction_arr_l12','sm_spend_l12'], churn_mix:['customers_12mo','logos_lost_l12','arr_12mo','churned_arr_l12','contraction_arr_l12'], round_arr_need:['round_pre_money','round_size'], round_arr_at6:['arr_now','cash_on_hand','net_burn','round_pre_money','round_size'],
  uptime:['uptime_90d'], gm_trend:['gross_margin','gm_12mo'], gmv_growth:['gmv_now','gmv_12mo'], volume_growth:['volume_now','volume_12mo'],
  repeat_pct:['repeat_gmv_pct'], supplier_conc:['top_supplier_pct'], gross_margin_ai:['gross_margin'], acv_new:['new_arr_l12','new_customers_l12'],
};
const inputsOf = k => INPUTS_OF[k] || [k];
function dfmt(k, v) {
  const u = DUNIT[k];
  if (v == null || !isFinite(v)) return 'n/a';
  if (u === '$') return money(v);
  if (u === '%') return v.toFixed(1) + '%';
  if (u === 'x') return v.toFixed(2) + 'x';
  if (k === 'runway' && v >= RUNWAY_CAP) return 'not burning';
  if (k === 'burn_multiple' && v >= BM_CAP) return 'no growth';
  if (k === 'cac_payback' && v >= PAYBACK_CAP) return 'never';
  if (k === 'quick_ratio' && v >= QR_CAP) return 'no losses';
  if (u === 'mo') return v.toFixed(1) + ' mo';
  if (u === 'd') return Math.round(v) + ' d';
  if (u === 'y') return Math.round(v) + ' y';
  if (u === 'pts') return (v > 0 ? '+' : '') + v.toFixed(1) + ' pts';
  if (u === 'n') return String(Math.round(v));
  if (k === 'rule40') return String(Math.round(v * 10) / 10);
  return v.toFixed(2);
}

/* ═══════════════════════════════════════════════════════════════
   CONSISTENCY CHECKS
   The product. Stated figures vs figures computed from primitives.
   ═══════════════════════════════════════════════════════════════ */
/* Tolerances of the built-in checks. The owner can change any of them in the Studio (Checks tab);
   tolOf() returns the value in force. hard:null means the check has a single threshold. */
const CHECK_TOLS = [
  { id:'waterfall', title:'ARR waterfall closes', unit:'% of ARR', tol:3, hard:10 },
  { id:'stated_arr', title:'Deck ARR vs financials', unit:'%', tol:2, hard:6 },
  { id:'stated_nrr', title:'NRR', unit:'pts', tol:3, hard:8 },
  { id:'stated_grr', title:'GRR', unit:'pts', tol:3, hard:8 },
  { id:'stated_growth', title:'Growth rate', unit:'pts', tol:5, hard:15 },
  { id:'stated_runway', title:'Runway', unit:'%', tol:12, hard:30 },
  { id:'stated_rule40', title:'Rule of 40', unit:'pts', tol:6, hard:15 },
  { id:'stated_burn_multiple', title:'Burn multiple', unit:'%', tol:18, hard:45 },
  { id:'stated_magic_number', title:'Magic number', unit:'%', tol:20, hard:50 },
  { id:'stated_acv', title:'ACV', unit:'%', tol:18, hard:45 },
  { id:'stated_cac', title:'CAC', unit:'%', tol:25, hard:60 },
  { id:'stated_cac_payback', title:'CAC payback', unit:'%', tol:25, hard:60 },
  { id:'stated_ltv_cac', title:'LTV:CAC', unit:'%', tol:30, hard:70 },
  { id:'stated_customers', title:'Customer count', unit:'%', tol:3, hard:10 },
  { id:'logo_bridge', title:'Customer count bridge', unit:'% of customers', tol:3, hard:10 },
  { id:'stated_take_rate', title:'Take rate', unit:'%', tol:8, hard:25 },
  { id:'gm_check', title:'Gross margin vs COGS', unit:'pts', tol:5, hard:12 },
  { id:'burn_check', title:'Burn vs headcount', unit:'%', tol:55, hard:null },
  { id:'burn_bridge', title:'Gross burn − revenue vs net burn', unit:'% of gross spend', tol:12, hard:null },
  { id:'tam_check', title:'Stated TAM vs bottom-up', unit:'x larger', tol:10, hard:null },
  { id:'ar', title:'Receivables over 90 days', unit:'% of ARR', tol:8, hard:18 },
  { id:'services', title:'Non-recurring revenue', unit:'%', tol:15, hard:null },
  { id:'series_cash', title:'Cash vs monthly financials', unit:'%', tol:5, hard:15 },
  { id:'series_burn', title:'Burn vs monthly financials', unit:'%', tol:15, hard:35 },
  { id:'deferred', title:'Deferred revenue above ARR', unit:'% over ARR', tol:10, hard:null },
  { id:'cash_raise', title:'Cash above equity raised', unit:'% over raised', tol:2, hard:null },
  { id:'conc_slack', title:'Concentration figures: slack before the ordering check fires', unit:'pts', tol:0.5, hard:null },
  { id:'ledger_arr_now', title:'Form vs ledger: ARR today', unit:'%', tol:2, hard:6 },
  { id:'ledger_arr_12mo', title:'Form vs ledger: ARR a year ago', unit:'%', tol:3, hard:8 },
  { id:'ledger_new_arr_l12', title:'Form vs ledger: new ARR', unit:'%', tol:6, hard:15 },
  { id:'ledger_expansion_arr_l12', title:'Form vs ledger: expansion ARR', unit:'%', tol:8, hard:20 },
  { id:'ledger_churned_arr_l12', title:'Form vs ledger: churned ARR', unit:'%', tol:8, hard:20 },
  { id:'ledger_contraction_arr_l12', title:'Form vs ledger: contraction ARR', unit:'%', tol:10, hard:25 },
  { id:'ledger_customers_now', title:'Form vs ledger: customers today', unit:'customers', tol:1, hard:3 },
  { id:'ledger_customers_12mo', title:'Form vs ledger: customers a year ago', unit:'customers', tol:1, hard:3 },
  { id:'ledger_logos_lost_l12', title:'Form vs ledger: customers lost', unit:'customers', tol:1, hard:3 },
  { id:'ledger_new_customers_l12', title:'Form vs ledger: new customers won', unit:'customers', tol:1, hard:3 },
  { id:'ledger_top1_pct', title:'Form vs ledger: largest customer share', unit:'pts', tol:1.5, hard:4 },
  { id:'ledger_top5_pct', title:'Form vs ledger: top 5 share', unit:'pts', tol:2, hard:5 },
  { id:'ledger_top10_pct', title:'Form vs ledger: top 10 share', unit:'pts', tol:2, hard:6 },
];
function tolOf(id, tol, hard) {
  const o = CFG.checkTol && CFG.checkTol[id];
  const t = o && o.tol != null && isFinite(+o.tol) ? +o.tol : tol;
  const h = hard == null ? null : o && o.hard != null && isFinite(+o.hard) ? +o.hard : hard;
  return { tol:t, hard:h == null ? null : Math.max(h, t) };
}
/* What the company counts as ARR: for information. It is a definition, not a figure against the company's own numbers, so it is not a
   check: it changes no count, no score and no range (Axel, 2026-12-29). Only live, recurring contracts are ARR (a16z, “16 Startup
   Metrics”). The owner can hide it or reword it in the Studio, like a check. */
function arrDefinition() {
  const basis = gs('arr_basis'); if (!basis || cfgHidden('checks', 'arr_basis')) return null;
  const live = /^Live/.test(basis), k = /^Signed/.test(basis) ? 0 : /^Last month/.test(basis) ? 1 : 2;
  const own = ((CFG.meta && CFG.meta.checks) || {}).arr_basis || {}, name = CFG.labels.checks && CFG.labels.checks.arr_basis;
  return { title:typeof name === 'string' && name.trim() ? name.trim() : 'How the company counts ARR', basis,
    text:live ? 'This is the usual definition: the figure can be compared with other companies’ ARR.' : own.text || ['Customers who have signed but are not live yet, and not paying yet, are included. Compare growth, the entry multiple and the burn multiple with other companies on live ARR.',
      'One month multiplied by twelve moves with usage, and customers have not committed to it. Compare it with other companies on committed revenue.',
      'Pilots and one-off fees do not recur. Compare growth, retention and the multiple with other companies once they are taken out.'][k],
    ask:live ? null : own.ask || ['How much of the ARR is live and invoiced today, and when does the rest go live, customer by customer?',
      'What is the ARR on committed minimums only, and what did monthly usage revenue look like over the last twelve months?',
      'What is the ARR without pilots, one-off fees and implementation work, and how many pilots became paid contracts in the last year?'][k] };
}
function runChecks(D) {
  const out = [];
  const add = (o) => out.push(o);

  /* Compare a stated field with a computed value. */
  function cmp(statedId, computedKey, opts) {
    const st = gv(statedId), cp = D[computedKey];
    if (!has(st, cp)) return;
    const o = opts || {};
    const abs = Math.abs(st - cp);
    const rel = Math.abs(cp) > 0 ? abs / Math.abs(cp) * 100 : (abs > 0 ? 100 : 0);
    const overBy = o.pts ? abs : rel;
    const tt = tolOf(statedId, o.tol, o.hard != null ? o.hard : o.tol * 2.5), tol = tt.tol, hard = tt.hard;
    if (overBy <= tol) {
      add({ id:statedId, key:computedKey, sev:'ok', title:o.title, stated:o.f(st), computed:o.f(cp), delta:'within tolerance' });
      return;
    }
    const sev = overBy > hard ? 'major' : 'minor';
    add({
      id:statedId, key:computedKey, sev, title:o.title, stated:o.f(st), computed:o.f(cp),
      flatter: o.good === 'lo' ? st < cp : st > cp, rawStated:st, rawComputed:cp,
      delta:(o.pts ? abs.toFixed(1) + ' pts' : rel.toFixed(0) + '%') + (st > cp ? ' overstated' : ' understated'),
      text:o.text ? o.text(st, cp) : `The stated figure is ${o.f(st)}; recomputing it from the underlying inputs gives ${o.f(cp)}.`,
      ask:o.ask,
    });
  }

  /* 1 — the ARR waterfall must close */
  const arr = gv('arr_now'), arr0 = gv('arr_12mo');
  const nw = gv('new_arr_l12'), ex = gv('expansion_arr_l12'), ch = gv('churned_arr_l12'), co = gv('contraction_arr_l12');
  if (has(arr, arr0, nw, ex, ch, co)) {
    const implied = arr0 + nw + ex - ch - co;
    const gap = arr - implied, rel = arr > 0 ? Math.abs(gap) / arr * 100 : (Math.abs(gap) > 0 ? 100 : 0), tw = tolOf('waterfall', 3, 10);
    if (rel <= tw.tol) add({ id:'waterfall', sev:'ok', title:'ARR waterfall closes', stated:money(arr), computed:money(implied), delta:`within ${tw.tol}%` });
    else add({
      id:'waterfall', sev: rel > tw.hard ? 'major' : 'minor', title:'The ARR waterfall does not close', flatter: arr > implied,
      stated:money(arr), computed:money(implied), delta:money(gap) + ' unexplained',
      text:`Opening ARR plus new and expansion, less churn and contraction, gives ${money(implied)}. Closing ARR is stated as ${money(arr)}. ${money(Math.abs(gap))} is unaccounted for.`,
      ask:'Which movement line is missing from the waterfall: reactivations, FX, a reclassification between services and subscription, or an acquisition?',
    });
  }

  /* 2-12 — stated vs computed */
  /* 2 — deck ARR vs financial ARR */
  if (has(gv('stated_arr'), arr)) {
    const st = gv('stated_arr'), rel = arr > 0 ? Math.abs(st - arr) / arr * 100 : (st !== arr ? 100 : 0), ta = tolOf('stated_arr', 2, 6);
    if (rel <= ta.tol) add({ id:'stated_arr', sev:'ok', title:'Deck ARR matches the financials', stated:money(st), computed:money(arr), delta:`within ${ta.tol}%` });
    else add({
      id:'stated_arr', sev: rel > ta.hard ? 'major' : 'minor', title:'Deck ARR does not match the financials', flatter: st > arr,
      stated:money(st), computed:money(arr), rawStated:st, rawComputed:arr, delta:rel.toFixed(0) + '% ' + (st > arr ? 'higher in the deck' : 'lower in the deck'),
      text:`The headline ARR in the materials is ${money(st)}. The figure carried in the financials is ${money(arr)}.`,
      ask:'Which definition produces the deck number: is it including signed-but-not-started contracts, annualised last month, or gross bookings?',
    });
  }
  cmp('stated_nrr','nrr',{ good:'hi', tol:3, hard:8, pts:true, title:'Net revenue retention', f:v=>v.toFixed(1)+'%',
    ask:'Which cohort and which period does the stated NRR cover, and does it include or exclude customers who churned entirely?' });
  cmp('stated_grr','grr',{ good:'hi', tol:3, hard:8, pts:true, title:'Gross revenue retention', f:v=>v.toFixed(1)+'%',
    ask:'Does the stated GRR net off downgrades, or only full cancellations?' });
  cmp('stated_growth','growth_yoy',{ good:'hi', tol:5, hard:15, pts:true, title:'Growth rate', f:v=>v.toFixed(1)+'%',
    ask:'Is the stated growth measured on ARR, on recognised revenue, or on bookings?' });
  if (!D._notBurning) cmp('stated_runway','runway',{ good:'hi', tol:12, hard:30, title:'Runway', f:v=>v.toFixed(1)+' months',
    ask:'Does the stated runway assume the current burn, or a plan that includes hires and spend not yet committed?' });
  cmp('stated_rule40','rule40',{ good:'hi', tol:6, hard:15, pts:true, title:'Rule of 40', f:v=>v.toFixed(1),
    ask:'Which profitability measure feeds the stated Rule of 40: FCF margin, EBITDA margin, or net margin?' });
  cmp('stated_burn_multiple','burn_multiple',{ good:'lo', tol:18, hard:45, title:'Burn multiple', f:v=>v.toFixed(2),
    ask:'Is the stated burn multiple computed on net new ARR or on new-logo ARR alone?' });
  cmp('stated_magic_number','magic_number',{ good:'hi', tol:20, hard:50, title:'Magic number', f:v=>v.toFixed(2),
    ask:'Which quarter and which S&M definition produce the stated magic number?' });
  cmp('stated_acv','acv',{ good:'hi', tol:18, hard:45, title:'Average contract value', f:v=>money(v),
    ask:'Is the stated ACV a blended average, a new-business average, or a list-price figure?' });
  cmp('stated_cac','cac',{ good:'lo', tol:25, hard:60, title:'Customer acquisition cost', f:v=>money(v),
    ask:'Does the stated CAC include fully loaded S&M salaries and commission, or only paid media?' });
  cmp('stated_cac_payback','cac_payback',{ good:'lo', tol:25, hard:60, title:'CAC payback', f:v=>v.toFixed(1)+' months',
    ask:'Is the stated payback computed on gross profit or on revenue? Revenue-basis payback understates the real recovery period.' });
  cmp('stated_ltv_cac','ltv_cac',{ good:'hi', tol:30, hard:70, title:'LTV:CAC', f:v=>v.toFixed(2)+'x',
    ask:'What churn assumption and what time horizon are behind the stated LTV? An LTV built on a 10-year life is not a measurement.' });

  /* 13 — concentration must be monotonic */
  const t1 = gv('top1_pct'), t5 = gv('top5_pct'), t10 = gv('top10_pct');
  const concSlack = tolOf('conc_slack', 0.5, null).tol;
  if (has(t1, t5) && t1 > t5 + concSlack) add({ id:'conc_order', sev:'major', title:'Customer concentration figures are inconsistent',
    stated:`top 1 = ${t1}%`, computed:`top 5 = ${t5}%`, delta:'impossible ordering',
    text:'The largest single customer cannot represent a larger share of ARR than the top five combined.',
    ask:'Which of the two concentration figures is correct, and can the top ten be shown line by line?' });
  if (has(t5, t10) && t5 > t10 + concSlack) add({ id:'conc_order2', sev:'major', title:'Customer concentration figures are inconsistent',
    stated:`top 5 = ${t5}%`, computed:`top 10 = ${t10}%`, delta:'impossible ordering',
    text:'The top five cannot exceed the top ten.', ask:'Please provide the top ten customers by ARR with their contract dates.' });
  if (t10 != null && t10 > 100 + concSlack) add({ id:'conc_over', sev:'major', title:'Concentration exceeds 100% of ARR',
    stated:`${t10}%`, computed:'≤100%', delta:'impossible', text:'A subset of customers cannot exceed total ARR.',
    ask:'Is the concentration figure measured against ARR or against total revenue including services?' });

  /* 14 — gross margin vs COGS */
  if (has(gv('gross_margin'), D.gm_implied)) {
    const d = Math.abs(gv('gross_margin') - D.gm_implied), tg = tolOf('gm_check', 5, 12);
    if (d <= tg.tol) add({ id:'gm_check', sev:'ok', title:'Gross margin reconciles to COGS', stated:pctv(gv('gross_margin')), computed:pctv(D.gm_implied), delta:`within ${tg.tol} pts` });
    else add({ id:'gm_check', sev: d > tg.hard ? 'major' : 'minor', title:'Gross margin does not reconcile to the cost lines', flatter: gv('gross_margin') > D.gm_implied,
      stated:pctv(gv('gross_margin')), computed:pctv(D.gm_implied), delta:d.toFixed(1) + ' pts apart',
      text:`Hosting and support costs imply a gross margin of ${pctv(D.gm_implied)} against the stated ${pctv(gv('gross_margin'))}.`,
      ask:'Which costs sit above the gross margin line? Support and customer success are frequently moved below it to improve the optics.' });
  }

  /* 15 — burn vs headcount */
  if (has(gv('net_burn'), D.burn_implied) && gv('net_burn') > 0 && D.burn_implied > 0) {
    const rel = Math.abs(gv('net_burn') - D.burn_implied) / gv('net_burn') * 100;
    if (rel > tolOf('burn_check', 55, null).tol) add({ id:'burn_check', sev:'minor', title:'Burn does not track headcount cost',
      stated:money(gv('net_burn')) + '/mo', computed:money(D.burn_implied) + '/mo', delta:rel.toFixed(0) + '% apart',
      text:`Headcount at the assumed loaded cost, net of gross profit, implies roughly ${money(D.burn_implied)} a month against a stated ${money(gv('net_burn'))}.`,
      ask:'What non-payroll spend closes this gap, and is any of it capitalised rather than expensed?' });
  }

  /* 15b — gross burn, revenue and net burn must add up */
  const gb0 = gv('gross_burn'), nb0 = gv('net_burn');
  if (has(gb0, nb0) && gb0 > 0) {
    if (nb0 > gb0 * 1.02) add({ id:'burn_bridge', sev:'major', title:'Net burn is larger than gross burn', flatter:false,
      stated:money(nb0) + '/mo net', computed:money(gb0) + '/mo gross', delta:'impossible',
      text:'Net burn is gross spend minus cash coming in, so it cannot exceed gross spend. One of the two figures uses a different definition or period.',
      ask:'How are gross and net burn each defined, and over which months are they averaged?' });
    else if (arr != null && arr > 0) {
      const implied = gb0 - arr / 12, rel = Math.abs(nb0 - implied) / gb0 * 100, tb = tolOf('burn_bridge', 12, null);
      if (rel <= tb.tol) add({ id:'burn_bridge', sev:'ok', title:'Gross burn, revenue and net burn add up', stated:money(nb0) + '/mo', computed:money(implied) + '/mo', delta:`within ${tb.tol}% of gross spend` });
      else add({ id:'burn_bridge', sev:'minor', title:'Gross burn, revenue and net burn do not add up',
        stated:money(nb0) + '/mo net', computed:money(implied) + '/mo', delta:`${rel.toFixed(0)}% of gross spend unexplained`, flatter: nb0 < implied, rawStated:nb0, rawComputed:implied,
        text:`Gross spend of ${money(gb0)} a month less recurring revenue of ${money(arr / 12)} a month implies net burn of about ${money(implied)}, against the ${money(nb0)} stated. Annual upfront billing and one-off receipts explain some gap; a large one needs an answer.`,
        ask:'Can you bridge gross burn to net burn for the last three months: cash receipts by type, including any annual prepayments or one-off income?' });
    }
  }

  /* 16 — stated TAM vs bottom-up */
  if (has(gv('stated_tam'), D.tam_bottomup) && D.tam_bottomup > 0) {
    const mult = gv('stated_tam') / D.tam_bottomup;
    if (mult > tolOf('tam_check', 10, null).tol) add({ id:'tam_check', sev:'major', title:'Stated market size is top-down', flatter:true,
      stated:money(gv('stated_tam')), computed:money(D.tam_bottomup), delta:mult.toFixed(0) + 'x larger than bottom-up',
      text:`Counting target accounts at the ACV this company actually realises gives ${money(D.tam_bottomup)}. The stated figure is ${mult.toFixed(0)} times larger.`,
      ask:'Can the market size be rebuilt from a named account list at current pricing rather than from an analyst report?' });
    else add({ id:'tam_check', sev:'ok', title:'Market size is defensible bottom-up', stated:money(gv('stated_tam')), computed:money(D.tam_bottomup), delta:mult.toFixed(1) + 'x' });
  }

  /* 17 — deferred revenue larger than ARR */
  if (has(gv('deferred_revenue'), arr) && gv('deferred_revenue') > arr * (1 + tolOf('deferred', 10, null).tol / 100))
    add({ id:'deferred', sev:'minor', title:'Deferred revenue exceeds ARR',
      stated:money(gv('deferred_revenue')), computed:money(arr), delta:'exceeds annual run rate',
      text:'A deferred balance above the annual run rate usually means multi-year prepayments, which change the cash picture but not the recurring one.',
      ask:'How much of the deferred balance relates to contract years beyond the next twelve months?' });

  /* 18 — aged receivables */
  const tar = tolOf('ar', 8, 18);
  if (D.ar_share != null && D.ar_share > tar.tol)
    add({ id:'ar', sev: D.ar_share > tar.hard ? 'major' : 'minor', title:'Material receivables past 90 days',
      stated:pctv(D.ar_share) + ' of ARR', computed:'< 5% typical', delta:'collection risk',
      text:'Revenue booked but not collected after ninety days is often revenue that will be disputed or churned.',
      ask:'Which accounts are past ninety days, and are any of them already in a cancellation conversation?' });

  /* 19 — services revenue inside ARR */
  if (gv('services_pct') != null && gv('services_pct') > tolOf('services', 15, null).tol)
    add({ id:'services', sev:'minor', title:'Significant non-recurring revenue',
      stated:pctv(gv('services_pct')), computed:`< ${tolOf('services', 15, null).tol}% preferred`, delta:'ARR quality',
      text:'A meaningful share of revenue is non-recurring, which inflates every multiple calculated on the ARR figure.',
      ask:'Can subscription and services be shown as two separate revenue lines for the last eight quarters?' });

  /* 21 — customer count */
  if (has(gv('stated_customers'), gv('customers_now'))) {
    const st = gv('stated_customers'), cp = gv('customers_now'), d = Math.abs(st - cp), rel = cp > 0 ? d / cp * 100 : 0, tc = tolOf('stated_customers', 3, 10);
    if (d <= Math.max(1, cp * tc.tol / 100)) add({ id:'stated_customers', sev:'ok', title:'Customer count', stated:String(st), computed:String(cp), delta:'within tolerance' });
    else add({ id:'stated_customers', sev: rel > tc.hard ? 'major' : 'minor', title:'Customer count', stated:String(st), computed:String(cp),
      flatter: st > cp, rawStated:st, rawComputed:cp, delta:rel.toFixed(0) + '% ' + (st > cp ? 'overstated' : 'understated'),
      text:`The materials cite ${st} customers; the paying-customer figure is ${cp}.`,
      ask:'Does the stated customer count include free accounts, pilots, churned-but-contracted logos, or subsidiaries of one group counted separately?' });
  }

  /* 21b — the customer bridge: customers a year ago + won − lost = customers now. Without it, a small opening base
     (under the retention floor) can be entered to withhold bad retention figures. */
  if (has(gv('customers_12mo'), gv('new_customers_l12'), gv('logos_lost_l12'), gv('customers_now'))) {
    const c0 = gv('customers_12mo'), won = gv('new_customers_l12'), lost = gv('logos_lost_l12'), cn = gv('customers_now'), implied = c0 + won - lost;
    const d = Math.abs(cn - implied), rel = cn > 0 ? d / cn * 100 : (d > 0 ? 100 : 0), tb = tolOf('logo_bridge', 3, 10);
    if (d <= Math.max(1, cn * tb.tol / 100)) add({ id:'logo_bridge', sev:'ok', title:'Customer count bridge closes', stated:String(cn), computed:String(implied), delta:'within tolerance' });
    else add({ id:'logo_bridge', sev: rel > tb.hard ? 'major' : 'minor', title:'The customer count does not bridge', flatter: cn > implied,
      stated:String(cn), computed:String(implied), delta:`${d} customers unexplained`,
      text:`${c0} customers a year ago, plus ${won} won, less ${lost} lost, gives ${implied}. The count today is ${cn}.`,
      ask:'Which customers are missing from the bridge: reactivations, acquisitions, accounts merged or split, or a different definition of "customer" a year ago?' });
  }

  /* 22 — take rate (marketplace / fintech) */
  cmp('stated_take_rate','take_rate',{ good:'hi', tol:8, hard:25, title:'Take rate', f:v=>v.toFixed(2)+'%',
    ask:'Is the stated take rate on gross or net revenue, and does it include payment processing pass-through?' });

  /* 23 — form figures against the customer ledger */
  const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;
  if (LED) {
    const P = ledgerPrimitives(LED); let agree = 0, compared = 0;
    const lbl = k => (ALL_FIELDS().find(f => f.id === k) || {}).lbl || k;
    Object.entries(P).forEach(([k, lv]) => {
      const fv = gv(k); if (fv == null) return;
      compared++;
      const t0 = LEDGER_TOL[k] || { rel:5, hard:12 }, to = tolOf('ledger_' + k, t0.abs != null ? t0.abs : t0.pts != null ? t0.pts : t0.rel, t0.hard);
      const t = t0.abs != null ? { abs:to.tol, hard:to.hard } : t0.pts != null ? { pts:to.tol, hard:to.hard } : { rel:to.tol, hard:to.hard };
      let off, hardOff, deltaTxt;
      if (t.abs != null) { off = Math.abs(fv - lv) > t.abs; hardOff = Math.abs(fv - lv) > t.hard; deltaTxt = `${fv > lv ? '+' : fv < lv ? '−' : ''}${Math.abs(Math.round(fv - lv))} vs ledger`; }
      else if (t.pts != null) { off = Math.abs(fv - lv) > t.pts; hardOff = Math.abs(fv - lv) > t.hard; deltaTxt = `${fv > lv ? '+' : fv < lv ? '−' : ''}${Math.abs(fv - lv).toFixed(1)} pts vs ledger`; }
      else { const r = lv !== 0 ? Math.abs(fv - lv) / Math.abs(lv) * 100 : (fv === 0 ? 0 : 100); off = r > t.rel; hardOff = r > t.hard; deltaTxt = `${r.toFixed(0)}% ${fv > lv ? 'above' : 'below'} ledger`; }
      if (!off) { agree++; return; }
      const isMoney = /arr/.test(k), fmt = v => isMoney ? money(v) : /pct/.test(k) ? pctv(v) : String(Math.round(v));
      /* A lower opening base flatters growth, so for those keys a form value below the ledger is the flattering direction. */
      const goodHi = !/churned|contraction|logos_lost|top\d|arr_12mo|customers_12mo/.test(k);
      add({ id:'ledger_' + k, sev: hardOff ? 'major' : 'minor', title:`${lbl(k)} differs from the customer ledger`,
        stated:fmt(fv), computed:fmt(lv), delta:deltaTxt, flatter: goodHi ? fv > lv : fv < lv, rawStated:fv, rawComputed:lv,
        text:`The evidence form carries ${fmt(fv)}; rebuilding it from the customer-level ledger gives ${fmt(lv)}.`,
        ask:`Why does “${lbl(k)}” in the summary differ from the customer-level ledger? Which customers or adjustments explain the gap?` });
    });
    if (compared && agree === compared) add({ id:'ledger_all', sev:'ok', title:'Evidence form reconciles to the customer ledger', stated:`${compared} fields`, computed:'ledger', delta:'all within tolerance' });
  }

  /* 24 — form figures against the monthly financials */
  const SR = S.series;
  if (SR) {
    const lastOf = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
    const cashS = lastOf(SR.cash), cashF = gv('cash_on_hand');
    if (has(cashS, cashF) && cashS > 0) {
      const r = Math.abs(cashF - cashS) / cashS * 100, ts = tolOf('series_cash', 5, 15);
      if (r > ts.tol) add({ id:'series_cash', sev: r > ts.hard ? 'major' : 'minor', title:'Cash differs from the monthly financials',
        stated:money(cashF), computed:money(cashS), delta:`${r.toFixed(0)}% apart`, flatter: cashF > cashS, rawStated:cashF, rawComputed:cashS,
        text:`The form carries ${money(cashF)} of cash; the latest month in the financials shows ${money(cashS)}.`,
        ask:'Which balance is current, and does either figure include undrawn debt or restricted cash?' });
    }
    const bs = SR.burn.filter(v => v != null).slice(-3), burnS = bs.length ? mean(bs) : null, burnF = gv('net_burn');
    if (has(burnS, burnF) && burnS > 0) {
      const r = Math.abs(burnF - burnS) / burnS * 100, tsb = tolOf('series_burn', 15, 35);
      if (r > tsb.tol) add({ id:'series_burn', sev: r > tsb.hard ? 'major' : 'minor', title:'Net burn differs from the monthly financials',
        stated:money(burnF) + '/mo', computed:money(burnS) + '/mo', delta:`${r.toFixed(0)}% apart`, flatter: burnF < burnS, rawStated:burnF, rawComputed:burnS,
        text:`The form carries ${money(burnF)} a month; the last three months of the financials average ${money(burnS)}.`,
        ask:'Is the quoted burn a forward plan, or does it exclude one-off costs? Which is the run-rate today?' });
    }
  }

  /* 20 — cash vs raise history */
  if (has(gv('cash_on_hand'), gv('total_raised')) && gv('cash_on_hand') > gv('total_raised') * (1 + tolOf('cash_raise', 2, null).tol / 100) && !gv('debt_outstanding'))
    add({ id:'cash_raise', sev:'minor', title:'Cash exceeds total equity raised',
      stated:money(gv('cash_on_hand')), computed:money(gv('total_raised')) + ' raised', delta:'unexplained',
      text:'Cash above cumulative equity raised implies either profitability, debt, or a raise not reflected in the total.',
      ask:'Is there debt, a grant, or a round that is not included in the total raised figure?' });

  return cfgChecks(out, D);
}

/* ═══════════════════════════════════════════════════════════════
   SCORING — deterministic, weighted, stage-aware, sample-guarded
   ═══════════════════════════════════════════════════════════════ */

/* Metric weights inside a dimension. Default 1. */
/* Display caps for boundary cases (the metric is defined, just extreme). */
let RUNWAY_CAP = 120, BM_CAP = 99, PAYBACK_CAP = 120, QR_CAP = 10;   /* the owner can change them: applyDefaults */
function ltvCapYears() { const v = parseNum(CFG.settings && CFG.settings.ltvCapYears); return v != null && v >= 1 && v <= 20 ? v : 5; }
/* Net burn over the trailing twelve months from the monthly financials, when twelve months are there. */
function trailingBurn12() {
  const SR = S.series; if (!SR || !Array.isArray(SR.burn)) return null;
  const b = SR.burn.slice(-12);
  return b.length === 12 && b.every(x => x != null && isFinite(x)) ? b.reduce((s, x) => s + x, 0) : null;
}
/* Evidence-aware scoring (5.0.0). Bad news is believed at face value; good news counts in proportion to how well it is
   evidenced: a score above the neutral 50 is pulled towards 50 by the metric's evidence. Owner setting: off, gentle, strict. */
let EV_PRIOR = 50, EV_CONTESTED = 0.1;   /* the owner can change them: applyDefaults */
let MONEY_SYMBOL = '$';
function evidenceMode() { const m = CFG.settings && CFG.settings.evidenceMode; return m === 'off' || m === 'strict' ? m : 'gentle'; }
function credibility(ev) { const m = evidenceMode(); return m === 'off' ? 1 : m === 'strict' ? clamp(ev, 0, 1) : 0.5 + 0.5 * clamp(ev, 0, 1); }
function evidenceAdjust(s, ev) { return s <= EV_PRIOR ? s : EV_PRIOR + credibility(ev) * (s - EV_PRIOR); }
/* Inputs called into question by a material internal-consistency check: the metrics resting on them count as barely evidenced. */
const CHECK_INPUTS = {
  waterfall:['arr_now','arr_12mo','new_arr_l12','expansion_arr_l12','churned_arr_l12','contraction_arr_l12'],
  gm_check:['gross_margin'], burn_bridge:['net_burn','gross_burn'], series_cash:['cash_on_hand'], series_burn:['net_burn'],
  conc_order:['top1_pct','top5_pct'], conc_order2:['top5_pct','top10_pct'], conc_over:['top10_pct'],
  /* The scored figure disagrees with the one in the materials, or with its own bridge: it is the one in question. */
  stated_arr:['arr_now'], stated_customers:['customers_now'], ar:['ar_over_90'], logo_bridge:['customers_12mo','customers_now','logos_lost_l12'],
};
function contestedInputs(checks) {
  const m = {};
  (checks || []).filter(c => c.sev === 'major').forEach(c => {
    const ids = CHECK_INPUTS[c.id] || (/^ledger_/.test(c.id) ? [c.id.slice(7)] : []);
    ids.forEach(id => { (m[id] = m[id] || []).push(c.title); });
  });
  return m;
}
/* One fact, one vote: metrics computed from the same inputs form a group whose total weight inside a dimension is capped
   at 2 x its largest member by default (owner setting; 0 switches it off). */
const CORR_GROUPS = { growth:['growth_yoy','quick_ratio','magic_number','headcount_eff','gmv_growth','volume_growth'],
  burn:['runway','burn_multiple','rule40'], retention:['nrr','grr','logo_ret'], unit:['cac_payback','ltv_cac'], margin:['gross_margin','gross_margin_ai','gm_trend'] };
/* The owner can replace the groups (settings.correlationGroups); without that setting these built-in ones apply. */
function corrGroups() { const g = CFG.settings && CFG.settings.correlationGroups; return g && typeof g === 'object' && !Array.isArray(g) ? g : CORR_GROUPS; }
function corrOf(key) { const g = corrGroups(); for (const n in g) if (g[n].includes(key)) return n; return null; }
function corrCap() { const v = parseNum(CFG.settings && CFG.settings.correlationCap); return v != null && v >= 0 && v <= 10 ? v : 2; }
const MW = {
  growth_yoy:2.2, nrr:2.2, grr:1.8, gross_margin:1.6, quick_ratio:1, logo_ret:1.2, services_pct:0.8,
  runway:2.2, burn_multiple:2, hype_ratio:1.4, arr_per_fte:1.6, rule40:1.4,
  cac_payback:2, ltv_cac:1.6, magic_number:1.4, win_rate:1, quota_att:1, pipeline_cov:0.8,
  pct_paid:0.8, top5_conc:1.6, sales_cycle:0.6,
  domain_years:1.4, eng_turnover:1.2, founder_conc:0.8, headcount_eff:1.2,
  tam_bottomup:1.6, penetration:0.8, win_vs_primary:1.2,
  option_pool:0.8, liq_pref:1, safe_overhang:1.2, uptime:1,
  pmf_score:1.4, nps:0.8, team_tenure:0.8, gross_margin_ai:1.6,
};

function pos4(v, a) {
  if (v <= a[0]) return 0;
  if (v >= a[3]) return 3;
  for (let i = 0; i < 3; i++) if (v <= a[i + 1]) return i + (v - a[i]) / ((a[i + 1] - a[i]) || 1);
  return 3;
}
/* Anchors are ascending values. Higher-is-better: [poor, acceptable, good, excellent] score [0, 45, 72, 100].
   Lower-is-better is the mirror: [excellent, good, acceptable, poor] score [100, 72, 45, 0] (5.0.0; before, 100/55/28/0). */
function bandScore(v, anchors, dir) {
  const cv = sx('curve'), pts = dir === 'hi' ? cv : cv.slice().reverse();
  const p = pos4(v, anchors), lo = Math.min(Math.floor(p), 2), f = p - lo;
  return clamp(pts[lo] + (pts[lo + 1] - pts[lo]) * f, 0, 100);
}
/* The value that scores exactly 72 ("good"). For higher-is-better it is the third anchor;
   for lower-is-better it sits between the first two anchors. */
function goodValue(cfg, a) { return cfg.dir === 'hi' ? a[2] : a[1]; }
/* Healthy range: full marks (92) inside it, falling in a straight line to 0 at the hard limits, with no jump at the edges. */
function bandedIdeal(v, ideal, hard) {
  if (v >= ideal[0] && v <= ideal[1]) return 92;
  if (v < ideal[0]) return ideal[0] > hard[0] ? clamp(92 * (v - hard[0]) / (ideal[0] - hard[0]), 0, 92) : 0;
  return hard[1] > ideal[1] ? clamp(92 * (hard[1] - v) / (hard[1] - ideal[1]), 0, 92) : 0;
}

/* How much of its minimum sample each withheld metric reached (0 to 1), for shrinking instead of dropping. */
function suppressionFactors() {
  const f = {}, m = RUBRIC.minN, r = (n, floor) => floor > 0 && n != null ? Math.max(0, Math.min(1, n / floor)) : 0;
  const c0 = gv('customers_12mo'), nc = gv('new_customers_l12'), hc = gv('headcount_now'), arr = gv('arr_now'), arr0 = gv('arr_12mo'), pr = gv('pmf_respondents');
  const fr = r(c0, m.retention); ['nrr', 'grr', 'quick_ratio', 'logo_ret'].forEach(k => f[k] = fr);
  const fu = r(nc, m.unit_economics); f.cac_payback = fu; f.ltv_cac = Math.min(fu, fr);
  f.growth_yoy = r(arr0, m.growth_base); f.magic_number = r(arr, m.magic_number); f.arr_per_fte = r(hc, m.arr_per_fte);
  f.quota_att = r(gv('headcount_sales'), m.quota); f.pmf_score = r(pr, m.pmf_survey);
  return f;
}
/* Which metrics are not meaningful at this company's scale. */
function suppressions(D) {
  const s = {}, m = RUBRIC.minN;
  const c0 = gv('customers_12mo'), nc = gv('new_customers_l12'), hc = gv('headcount_now'), arr = gv('arr_now');
  const arr0 = gv('arr_12mo');
  if (c0 != null && c0 < m.retention) {
    const r = `only ${c0} customers a year ago: below the ${m.retention}-logo floor where a retention percentage carries signal`;
    ['nrr','grr','quick_ratio','logo_ret'].forEach(k => s[k] = r);
  }
  if (nc != null && nc < m.unit_economics) {
    const r = `only ${nc} new customers in the period: blended CAC on that few wins is not a rate, it is an anecdote`;
    ['cac_payback','ltv_cac'].forEach(k => s[k] = r);
  }
  if (c0 != null && c0 < m.retention && !s.ltv_cac)
    s.ltv_cac = `only ${c0} customers a year ago: the customer lifetime in LTV comes from logo churn, which needs at least ${m.retention} customers to mean anything`;
  if (arr0 != null && arr0 < m.growth_base)
    s.growth_yoy = `growth measured off ${money(arr0)} of opening ARR: percentage growth off a base this small is not comparable to anything`;
  if (arr != null && arr < m.magic_number)
    s.magic_number = `ARR below ${money(m.magic_number)}: quarterly magic number is dominated by single-deal timing at this scale`;
  if (hc != null && hc < m.arr_per_fte) s.arr_per_fte = `only ${hc} employees: ARR per head is not yet a productivity measure`;
  if (gv('headcount_sales') != null && gv('headcount_sales') < m.quota)
    s.quota_att = `fewer than ${m.quota} quota carriers: attainment is a single person's quarter`;
  const pr = gv('pmf_respondents');
  if (D.pmf_score != null && (pr == null || pr < m.pmf_survey))
    s.pmf_score = pr == null ? 'the number of survey respondents is not entered, the 40% test needs at least ' + m.pmf_survey + ' answers to mean anything'
      : `only ${pr} survey responses: below ${m.pmf_survey} the percentage is mostly noise`;
  return s;
}

/* ── Evidence quality: where did each number come from? ── */
/* Choice answers that are scored: [scorer, field, label, default weight]. */
const CAT_DEFS = [
  ['soc2', 'soc2', 'SOC 2 status', 1], ['books', 'audited_financials', 'Financial statement quality', 1.2],
  ['switching', 'switching_cost', 'Switching cost', 1.4], ['pricing', 'pricing_move', 'Last pricing action', 1.2],
  ['licence', 'licence_model', 'Regulatory model', 1.3], ['critical', 'mission_critical', 'How essential the product is', 1.2],
];
/* A yes/no answer can add points (good answer) or remove them (bad answer); the owner can change either. */
const boolKey = b => b.id + (b.pts > 0 ? ':plus' : ':minus');
const EVIDENCE = [
  { id:'',        label:'Unverified (no source)', short:'unverified', w:0.25 },
  { id:'verbal',  label:'Founder said so',       short:'verbal',     w:0.25 },
  { id:'deck',    label:'Deck or memo',          short:'deck',       w:0.45 },
  { id:'model',   label:'Financial model',       short:'model',      w:0.6 },
  { id:'export',  label:'System export',         short:'export',     w:0.85 },
  { id:'bank',    label:'Bank or billing record',short:'bank',       w:0.95 },
  { id:'audited', label:'Audited or reviewed',   short:'audited',    w:1 },
];
function evidenceOf(id) {
  const e = S.evid[id];
  if (e != null && e !== '' && EVIDENCE.some(x => x.id === e)) return e;
  const p = S.prov[id];
  if (p && (p.src === 'ledger' || p.src === 'series')) return 'export';
  if (p && p.src === 'extracted') return 'deck';
  return '';
}
/* An "audited" tag cannot stand when the company's own answer is that its statements are compiled or internal only. */
function effectiveEvidenceId(id) {
  const e = evidenceOf(id);
  if (e === 'audited' && sx('auditedCap') === 'on') { const a = gs('audited_financials'); if (a === 'Internal only' || a === 'Compiled') return 'verbal'; }
  return e;
}
const evWeight = id => (EVIDENCE.find(e => e.id === effectiveEvidenceId(id)) || EVIDENCE[0]).w;
const CAT_INPUT = { soc2:'soc2', books:'audited_financials', switching:'switching_cost', pricing:'pricing_move', licence:'licence_model', critical:'mission_critical' };
const LEDGER_METRICS = ['nrr','grr','logo_ret','cmgr3','cmgr12'];
function metricEvidence(key) {
  if (S.ledger && LEDGER_METRICS.includes(key)) return 0.9;
  if (CAT_INPUT[key]) return evWeight(CAT_INPUT[key]);
  const ins = inputsOf(key).filter(id => S.vals[id] != null && S.vals[id] !== '' || S.sel[id]);
  return ins.length ? mean(ins.map(evWeight)) : EVIDENCE[0].w;
}

function scoreAll(D, checks, opts) {
  opts = opts || {};
  const stage = stageKey(), W = RUBRIC.weights[stage];
  const TH = activeThresholds();
  const supp = suppressions(D);
  const contested = contestedInputs(checks);
  const dims = {};
  Object.keys(W).forEach(k => dims[k] = { wsum:0, psum:0, possible:0, metrics:[], adj:0, notes:[] });
  const mk = modelKey();
  const modelOk = cfg => (!cfg.models || cfg.models.includes(S.model) || cfg.models.includes(mk)) && !(cfg.notModels && (cfg.notModels.includes(S.model) || cfg.notModels.includes(mk)));
  let evNum = 0, evDen = 0;
  const suppFac = suppressionFactors();

  /* --- threshold metrics --- */
  Object.entries(TH).forEach(([key, cfg]) => {
    const dim = cfg.dim; if (!dims[dim] || !modelOk(cfg)) return;
    const w = MW[key] > 0 ? MW[key] : 1;
    const anchors0 = cfg.dir === 'band' ? (cfg[stage] ? true : null) : cfg[stage];
    /* Thresholds set in US dollars are converted into the startup's currency (Europe: euros at the ECB rate). */
    const anchors = Array.isArray(anchors0) && DUNIT[key] === '$' && typeof fromUsd === 'function' ? anchors0.map(fromUsd) : anchors0;
    if (!anchors) return;                              // not scored at this stage
    dims[dim].possible += w;
    const v = D[key];
    if (v == null || !isFinite(v)) return;             // no data
    let shrink = 1;
    if (supp[key]) {
      const mode = sx('withheldMode'), wm = { key, label:DLABEL[key]||key, value:dfmt(key,v), score:null, suppressed:supp[key] };
      shrink = mode === 'shrink' ? (suppFac[key] || 0) : 1;
      if (mode === 'drop' || (mode === 'shrink' && shrink <= 0)) { dims[dim].metrics.push(wm); return; }
      if (mode === 'neutral') {
        const wh = w * 0.5;
        dims[dim].wsum += wh; dims[dim].psum += wh * 50; dims[dim].wWithheld = (dims[dim].wWithheld || 0) + wh;
        Object.assign(wm, { score:50, rawScore:50, weight:wh, withheld:true, bench:'withheld: sample too small' });
        dims[dim].metrics.push(wm); return;
      }
    }
    let raw;
    if (opts.overrides && opts.overrides[key] != null) raw = opts.overrides[key];
    else if (cfg.dir === 'band') raw = bandedIdeal(v, cfg.ideal, cfg.hard);
    else raw = bandScore(v, anchors, cfg.dir);
    if (shrink < 1) raw = 50 + shrink * (raw - 50);
    const wE = w * shrink;
    let ev = metricEvidence(key);
    const hit = inputsOf(key).filter(id => contested[id]);
    if (hit.length) ev = Math.min(ev, EV_CONTESTED);
    const sc = evidenceAdjust(raw, ev);
    dims[dim].wsum += wE; dims[dim].psum += wE * sc;
    if (shrink < 1) dims[dim].wWithheld = (dims[dim].wWithheld || 0) + wE;
    evNum += wE * ev; evDen += wE;
    dims[dim].metrics.push({
      key, label:DLABEL[key] || key, value:dfmt(key, v), raw:v, score:Math.round(sc), rawScore:Math.round(raw), weight:wE, evidence:ev, calibrated:!!cfg._cal,
      withheld: shrink < 1 ? true : undefined, suppressed: shrink < 1 ? supp[key] : undefined, credibility: shrink < 1 ? Math.round(shrink * 100) / 100 : undefined,
      contested: hit.length ? [...new Set(hit.flatMap(id => contested[id]))] : null, group:corrOf(key),
      bench: cfg.dir === 'band' ? `${cfg.ideal[0]} to ${cfg.ideal[1]} ideal`
           : (cfg.dir === 'hi' ? '≥ ' : '≤ ') + dfmt(key, goodValue(cfg, anchors)) + ' good' + (cfg._owner ? ', your standard' : ''),
      note: cfg._note || null,
    });
  });

  /* --- categorical metrics --- */
  const cats = CAT_DEFS.map(([key, field, label, w]) => [key, gs(field), RUBRIC.categorical[key], label, w]);
  cats.forEach(([key, val, cfg0, label, w0]) => {
    /* Owner overrides: the score each answer earns, and the weight. */
    const cfg = Object.assign({}, cfg0, { map:Object.assign({}, cfg0.map, (CFG.categorical && CFG.categorical[key]) || {}) });
    /* The business models an answer applies to: the owner's list replaces the built-in one (an empty list means every model). */
    const am = CFG.meta && CFG.meta.answers && CFG.meta.answers[key];
    if (am && Array.isArray(am.models)) { cfg.models = am.models.length ? am.models : undefined; cfg.notModels = undefined; }
    const w = CFG.metricWeights && CFG.metricWeights['cat_' + key] > 0 ? +CFG.metricWeights['cat_' + key] : w0;
    const dim = cfg.dim; if (cfgHidden('metrics', 'cat_' + key) || !dims[dim] || !modelOk(cfg)) return;
    dims[dim].possible += w;
    if (!val || !Object.hasOwn(cfg.map, val) || cfg.map[val] == null) return;   /* own answers only: a value such as "constructor" is not an answer */
    const raw = opts.overrides && opts.overrides[key] != null ? opts.overrides[key] : cfg.map[val];
    const ev = metricEvidence(key), sc = evidenceAdjust(raw, ev);
    dims[dim].wsum += w; dims[dim].psum += w * sc;
    evNum += w * ev; evDen += w;
    dims[dim].metrics.push({ key, label, value:val, score:Math.round(sc), rawScore:Math.round(raw), weight:w, evidence:ev, bench:'categorical' });
  });

  /* --- answers the owner added to a choice field and scored --- */
  (CFG.fields || []).forEach(f => {
    if (!f.scores || !dims[f.dim] || cfgHidden('fields', f.id) || cfgHidden('metrics', 'field_' + f.id)) return;
    if (f.models && f.models.length && !f.models.includes(S.model) && !f.models.includes(mk)) return;
    const w = f.weight > 0 ? f.weight : 1;
    dims[f.dim].possible += w;
    const val = gs(f.id);
    if (!val || !Object.hasOwn(f.scores, val) || f.scores[val] == null) return;
    const raw = f.scores[val], ev = evWeight(f.id), sc = evidenceAdjust(raw, ev);
    dims[f.dim].wsum += w; dims[f.dim].psum += w * sc;
    evNum += w * ev; evDen += w;
    dims[f.dim].metrics.push({ key:'field_' + f.id, label:f.label, value:val, score:Math.round(sc), rawScore:Math.round(raw), weight:w, evidence:ev, bench:'scored answer (yours)' });
  });

  /* --- one fact, one vote: cap the weight of correlated groups inside each dimension --- */
  const cap = corrCap();
  Object.values(dims).forEach(d => d.wsumEntered = d.wsum - (d.wWithheld || 0));
  if (cap > 0) Object.values(dims).forEach(d => {
    const byG = {};
    d.metrics.filter(m => m.score != null && m.group).forEach(m => (byG[m.group] = byG[m.group] || []).push(m));
    Object.values(byG).forEach(ms => {
      if (ms.length < 2) return;
      const tot = ms.reduce((a, m) => a + m.weight, 0), lim = cap * Math.max(...ms.map(m => m.weight));
      if (tot <= lim) return;
      const f = lim / tot;
      ms.forEach(m => {
        const exact = evidenceAdjustExact(m);
        d.wsum -= m.weight * (1 - f); d.psum -= m.weight * (1 - f) * exact;
        m.weightBeforeCap = m.weight; m.weight = m.weight * f;
      });
    });
  });

  /* --- boolean modifiers, bounded --- */
  RUBRIC.booleans.forEach(b => {
    const bm = CFG.meta && CFG.meta.booleans[b.id];
    const bmodels = bm && Array.isArray(bm.models) ? (bm.models.length ? bm.models : null) : b.models;
    if (bmodels && !bmodels.includes(S.model) && !bmodels.includes(modelKey())) return;
    if (bm) b = Object.assign({}, b, bm.dim ? { dim:bm.dim } : {}, bm.note ? { note:bm.note } : {});
    const v = gb(b.id); if (v == null || !dims[b.dim]) return;
    const isGood = v === b.good;
    const ov = CFG.booleans && CFG.booleans[boolKey(b)];
    if (ov != null && isFinite(+ov)) b = Object.assign({}, b, { pts: b.pts > 0 ? Math.max(0, +ov) : -Math.abs(+ov) });
    if (isGood && b.pts > 0) { dims[b.dim].adj += b.pts; dims[b.dim].notes.push({ good:true, note:b.note, pts:b.pts }); }
    if (!isGood && b.pts < 0) { dims[b.dim].adj += b.pts; dims[b.dim].notes.push({ good:false, note:b.note, pts:b.pts }); }
  });

  /* --- resolve dimensions (canonical order, not object-literal order) --- */
  const DIM_ORDER = ['revenue','capital','gtm','team','market','govern'].concat((CFG.dimensions || []).map(d => d.id));
  const dimensions = DIM_ORDER.filter(k => W[k] != null).map(k => {
    const d = dims[k];
    const cov = d.possible > 0 ? d.wsumEntered / d.possible : 0;
    const raw = d.wsum > 0 ? d.psum / d.wsum : null;
    const capB = sx('boolCap'), adj = clamp(d.adj, -capB, capB);
    const score = raw == null ? null : Math.round(clamp(raw + adj, 0, 100));
    const groups = new Set(d.metrics.filter(m => m.score != null).map(m => m.group || m.key)).size;
    return { id:k, label:DIM_LABEL[k], weight:W[k], coverage:cov, raw, adj, score, metrics:d.metrics, notes:d.notes, signals:groups, wsum:d.wsum };
  });

  /* --- overall ---
     A dimension carries its full stage weight only once it is at least half
     populated. Below that its influence falls proportionally, so a single
     lucky metric in an otherwise empty dimension cannot move the headline. */
  const scored = dimensions.filter(d => d.score != null);
  const fullCov = sx('fullCoverage');
  scored.forEach(d => d.effWeight = d.weight * Math.min(1, d.coverage / fullCov));
  const wTot = scored.reduce((a, d) => a + d.effWeight, 0);
  const overall = wTot > 0 ? scored.reduce((a, d) => a + d.effWeight * d.score, 0) / wTot : null;
  const coverage = dimensions.reduce((a, d) => a + d.weight * d.coverage, 0);

  /* --- explainability: each metric's share of the headline and its pull above or below a neutral 50 --- */
  const contributions = [];
  if (wTot > 0) scored.forEach(d => {
    const dShare = d.effWeight / wTot, unclamped = d.raw + d.adj, k = unclamped !== 0 ? d.score / unclamped : 0;
    d.metrics.filter(m => m.score != null && d.wsum > 0).forEach(m => {
      const share = dShare * m.weight / d.wsum;
      contributions.push({ key:m.key, label:m.label, dim:d.id, share, score:m.score, rawScore:m.rawScore, points:share * m.score * k, pull:share * (m.score - 50) * k,
        evidenceCost: m.rawScore != null ? share * (m.rawScore - m.score) * k : 0 });
    });
    d.notes.forEach(n => contributions.push({ key:'adj:' + n.note, label:n.note, dim:d.id, share:0, points:dShare * (d.adj !== 0 ? n.pts * clamp(Math.abs(d.adj), 0, 15) / Math.abs(d.adj) : 0) * k, pull:dShare * (d.adj !== 0 ? n.pts * clamp(Math.abs(d.adj), 0, 15) / Math.abs(d.adj) : 0) * k, adjustment:true }));
  });
  contributions.sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull));

  /* --- gates --- */
  const gates = [];
  RUBRIC.gates.forEach(g => { if (!cfgHidden('gates', g.id) && gb(g.id) === g.when) gates.push({ id:g.id, title:g.title, why:g.why }); });
  /* The owner's own deal-breakers: any condition that must stop the assessment. */
  (CFG.gates || []).forEach(g => { if (g.when && fxTruthy(fxRun(g.when, D))) gates.push({ id:g.id, title:g.title, why:g.why || '', ask:g.ask || null, risk:g.risk || null, custom:true }); });
  const major = checks.filter(c => c.sev === 'major').length;
  const minor = checks.filter(c => c.sev === 'minor').length;
  if (major >= blockAfter() && !cfgHidden('gates', 'reconcile')) {
    const lt = CFG.labels.gates && CFG.labels.gates.reconcile, mw = CFG.meta.gates.reconcile && CFG.meta.gates.reconcile.why;
    gates.push({ id:'reconcile',
      title:(typeof lt === 'string' && lt.trim()) ? lt.trim() : `${major} material discrepancies`,
      why:mw || 'When this many figures disagree with the arithmetic behind them, ask for a corrected data pack before terms, and read the score with that in mind. Each contradiction (Findings) links to the fields to correct if it comes from a typing mistake.',
    });
  }

  /* --- confidence band: widened by thin coverage, contradictions and weak evidence --- */
  const evidence = evDen > 0 ? evNum / evDen : null;
  const evGap = evidence == null ? 0.5 : 1 - evidence;
  const bb = sx('bandBase');
  const half = overall == null ? null : Math.round(clamp(bb + sx('bandPerGap') * (1 - coverage) + sx('bandPerMajor') * major + sx('bandPerEvidence') * evGap, bb, Math.max(bb, sx('bandMax'))));
  const confidence = coverage >= sx('confHighCoverage') && major <= sx('confHighMajor') && (evidence || 0) >= sx('confHighEvidence') ? 'HIGH'
                   : coverage >= sx('confMediumCoverage') && major <= sx('confMediumMajor') && (evidence || 0) >= sx('confMediumEvidence') ? 'MEDIUM' : 'LOW';
  const evidenceCost = contributions.reduce((a, c) => a + (c.evidenceCost || 0), 0);

  return {
    rubric:rubricVersion(), stage, model:S.model, evidence, evidenceMode:evidenceMode(), evidenceCost,
    overall: overall == null ? null : Math.round(overall), overallRaw: overall,
    band: half == null ? null : [Math.max(0, Math.round(overall) - half), Math.min(100, Math.round(overall) + half)],
    coverage, confidence, dimensions, gates, suppressed:supp, contributions, contested,
    counts:{ major, minor, ok:checks.filter(c => c.sev === 'ok').length },
  };
}
/* The exact (unrounded) adjusted score of a metric already pushed, for weight caps. */
function evidenceAdjustExact(m) { return m.rawScore != null && m.evidence != null ? evidenceAdjust(m.rawScore, m.evidence) : m.score; }

const DIM_LABEL = {
  revenue:'Revenue quality', capital:'Capital efficiency', gtm:'Go-to-market',
  team:'Team', market:'Market & moat', govern:'Governance & technical risk',
};

/* ═══════════════════════════════════════════════════════════════
   QUESTION LIST — the actual deliverable
   ═══════════════════════════════════════════════════════════════ */
/* What the investor does if a question stays unresolved: the negotiation lever. Wording the owner can change in the
   Studio (Built-in details): per family (meta.families), per built-in gate, check or pattern, and on his own questions.
   It is for the investor: the founder email never carries it. */
const QUESTION_P = { gates:0, contradictions:1, risk_patterns:1.5, forensics:1.6, inconsistencies:2, watch_patterns:2.2, missing_inputs:2, not_measurable:3, weak_dimensions:2, thin_evidence:3, unverified_inputs:3.5, confirm_calls:4, confirm_funds:4 };
const LEVER_DEFAULTS = {
  gates:'Do not sign or fund until it is resolved: make it a condition precedent to the term sheet.',
  contradictions:'Price on the computed figure, not the stated one, and make a corrected data pack a condition of the term sheet.',
  risk_patterns:'Reflect it in the price or the structure (a tranche, a milestone or a covenant), or pass.',
  forensics:'Ask for the raw billing export and tie a sample of customers to bank receipts; if that is refused, treat the ledger as unverified.',
  inconsistencies:'Keep the computed figure in the model and ask for the workings; if it is not explained, treat it as a material contradiction.',
  watch_patterns:'Track it as a post-closing milestone or a reporting covenant rather than a reason to change the price.',
  missing_inputs:'The score stays provisional and confidence stays lower; make delivery a condition of the next step.',
  not_measurable:'Do not rely on this metric; ask for the raw table before forming a view.',
  weak_dimensions:'Use it to set milestones and conditions on the use of funds, or to lower the price.',
  thin_evidence:'Treat the dimension score as indicative only; ask for the data-room items listed before relying on it.',
  unverified_inputs:'Count the figure as unverified: price on a haircut, or condition the round on verification.',
  confirm_calls:'Do not close without the reference calls.',
  confirm_funds:'Attach the plan to the term sheet with milestones that release each tranche.',
};
function leverFor(q) {
  const M = (typeof CFG !== 'undefined' && CFG.meta) || {};
  if (q.ref) {
    const ids = q.ref.k === 'checks' && typeof CHECK_FAMILY === 'function' ? [q.ref.id, CHECK_FAMILY(q.ref.id)] : [q.ref.id];
    for (const id of ids) { const o = (M[q.ref.k] || {})[id]; if (o && o.lever) return o.lever; }
    const own = Array.isArray(CFG[q.ref.k]) ? CFG[q.ref.k].find(x => x.id === q.ref.id) : null;
    if (own && own.lever) return own.lever;
  }
  const f = (M.families || {})[q.fam];
  return (f && f.lever) || LEVER_DEFAULTS[q.fam] || undefined;
}
function buildQuestions(D, checks, sc, ctx) {
  ctx = ctx || {};
  const q = [];
  sc.gates.forEach(g => q.push({ p:0, fam:'gates', ref:{ k:'gates', id:g.id }, tag:'Gate: resolve before terms', text:[g.title + '.', g.why, g.ask].filter(Boolean).join(' ') }));
  checks.filter(c => c.sev === 'major').forEach(c => c.ask && q.push({ p:1, fam:'contradictions', ref:{ k:'checks', id:c.id }, tag:'Contradiction: ' + c.title, text:c.ask }));
  (ctx.patterns || []).filter(p => p.sev === 'red' && p.ask).forEach(p => q.push({ p:1.5, fam:'risk_patterns', ref:{ k:'patterns', id:p.id }, tag:'Risk pattern: ' + p.title, text:p.ask }));
  (ctx.forensics || []).filter(f => (f.status === 'fail' || f.status === 'warn') && f.ask).forEach(f => q.push({ p:1.6, fam:'forensics', tag:'Forensic signal: ' + f.title, text:f.ask }));
  checks.filter(c => c.sev === 'minor').forEach(c => c.ask && q.push({ p:2, fam:'inconsistencies', ref:{ k:'checks', id:c.id }, tag:'Inconsistency: ' + c.title, text:c.ask }));
  (ctx.patterns || []).filter(p => p.sev === 'amber' && p.ask).forEach(p => q.push({ p:2.2, fam:'watch_patterns', ref:{ k:'patterns', id:p.id }, tag:'Watch pattern: ' + p.title, text:p.ask }));

  const def = arrDefinition();
  if (def && def.ask) q.push({ p:3, fam:'definitions', ref:{ k:'checks', id:'arr_basis' }, tag:'Definition: ARR', text:def.ask });

  /* Missing required inputs */
  SECTIONS.forEach(sec => visibleFields(sec).forEach(f => {
    if (f.req && !fieldIsFilled(f)) q.push({ p:2, fam:'missing_inputs', tag:'Missing input: ' + sec.label, text:`Obtain ${inSentence(f.lbl)}. Several derived metrics cannot be computed without it.` });
  }));

  /* Suppressed metrics: say so out loud rather than scoring noise */
  Object.entries(sc.suppressed).forEach(([k, r]) =>
    q.push({ p:3, fam:'not_measurable', tag:'Not yet measurable', text:`${DLABEL[k] || k} is not scored: ${r}. Ask for the raw cohort table instead of a headline percentage.` }));

  /* Weakest scored dimensions */
  sc.dimensions.filter(d => d.score != null && d.score < sx('questionWeakDim'))
    .sort((a, b) => a.score - b.score).slice(0, sx('questionMaxWeakDims'))
    .forEach(d => {
      const worst = d.metrics.filter(m => m.score != null).sort((a, b) => a.score - b.score)[0];
      q.push({ p:2, fam:'weak_dimensions', tag:'Weak dimension: ' + d.label, text:worst
        ? `${d.label} scores ${d.score}. The binding constraint is ${inSentence(worst.label)} at ${worst.value} against a ${worst.bench} bar. Establish whether this is structural or a timing artefact.`
        : `${d.label} scores ${d.score}. Work out which underlying metric is driving it.` });
    });

  /* Low coverage dimensions */
  sc.dimensions.filter(d => d.coverage < sx('questionThinCoverage')).forEach(d =>
    q.push({ p:3, fam:'thin_evidence', tag:'Thin evidence: ' + d.label, text:`Only ${Math.round(d.coverage * 100)}% of the ${d.label.toLowerCase()} rubric is populated. The dimension score is not yet load-bearing.` }));

  /* Heavily weighted metrics that rest on weak sources: confirm before relying on them. */
  const VERIFIABLE = ['growth_yoy','nrr','grr','gross_margin','runway','burn_multiple','cac_payback','ltv_cac','magic_number','top5_conc','logo_ret','arr_per_fte','rule40','quick_ratio','services_pct','hype_ratio'];
  sc.dimensions.flatMap(d => d.metrics.filter(m => VERIFIABLE.includes(m.key) && m.score != null && m.evidence != null && m.evidence < sx('questionUnverified')).map(m => ({ ...m, w:(m.weight || 1) * d.weight })))
    .sort((a, b) => b.w - a.w).slice(0, sx('questionMaxUnverified'))
    .forEach(m => q.push({ p:3.5, fam:'unverified_inputs', tag:'Unverified input: ' + m.label, text:`Could you share the underlying data behind ${inSentence(m.label)} (${m.value})? We would like to tie it to a system export or statement rather than a summary.` }));

  /* Confirmatory diligence that every deal should include. */
  const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;
  if (LED && LED.pareto.length >= 3) {
    const top = LED.pareto.slice(0, 2).map(x => x.name).join(' and ');
    q.push({ p:4, fam:'confirm_calls', tag:'Confirmatory: customer calls', text:`Could we speak with ${top}, and with one customer who churned in the last year, about renewal intent, alternatives considered and how the product is used?` });
  } else q.push({ p:4, fam:'confirm_calls', tag:'Confirmatory: customer calls', text:'Could we speak with two of the largest customers and one who churned in the last year?' });
  q.push({ p:4, fam:'confirm_funds', tag:'Confirmatory: use of funds', text:'What does the next eighteen months look like: hires by function, spend, and the specific milestones this round is meant to reach?' });

  q.forEach(x => {
    const l = leverFor(x); if (l) x.lever = l;
    /* The owner can move a whole family up or down the list: lower numbers come first. */
    const f = ((typeof CFG !== 'undefined' && CFG.meta && CFG.meta.families) || {})[x.fam];
    if (f && typeof f.p === 'number') x.p = f.p;
  });
  return cfgQuestions(q, D);
}

function buildDataRequests(D, checks, sc) {
  const r = [];
  const add = (id, text) => { if (!r.some(x => x.text === text)) r.push({ id, text }); };
  if (!S.ledger) add('ledger_request', 'Revenue by customer by month for the last 24 months (a billing-system export, one row per customer). VCR2 rebuilds the waterfall, cohorts and concentration from it.');
  else add('ledger_tieout', 'Invoices and bank receipts for a sample of ten customers from the ledger, chosen by us, to tie the ledger to cash.');
  if (!S.series) add('series_request', 'Monthly management accounts for the last 24 months: revenue, total expenses, net burn, cash balance and headcount.');
  if (!S.ledger) add('cohort_table', 'Cohort retention table by signup month, gross and net, in dollars.');
  add('top20', 'Top 20 customers by ARR with contract start date, renewal date and term length.');
  if (sc.gates.length || gb('ip_assignments') !== true)
    add('ip_agreements', 'Executed IP assignment agreements for every current and former employee and contractor.');
  add('cap_table', 'Cap table as issued, including all SAFEs and notes with caps and discounts.');
  if (gv('cash_on_hand') != null && evidenceOf('cash_on_hand') !== 'bank' && evidenceOf('cash_on_hand') !== 'audited')
    add('bank_statements', 'Bank statements for the last three months, to confirm the cash balance and the burn.');
  if (gv('notes_principal') > 0) add('note_agreements', 'Convertible note agreements with principal, interest, maturity, cap and discount for each note.');
  if (gv('sm_spend_l12') != null) add('sm_split', 'S&M spend by month split into people, paid media, events and tooling.');
  if (gs('audited_financials') === 'Internal only') add('qoe', 'At minimum a reviewed set of financial statements, or a quality-of-earnings scope for the last two years.');
  if (gv('deferred_revenue')) add('deferred_rollforward', 'Deferred revenue roll-forward with the contract terms that generated it.');
  if (gv('ar_over_90')) add('aged_ar', 'Aged receivables report by customer.');
  if (gs('soc2') !== 'Type II') add('soc2', 'Current SOC 2 report or the auditor engagement letter and target date.');
  checks.filter(c => c.sev === 'major').forEach(c => add('workings', `Supporting workings for ${inSentence(c.title)}.`));
  (S.requests || []).forEach(x => { if (!r.includes(x)) r.push(x); });   /* documents the user added (Smart fill guide) */
  return cfgRequests(r, D);
}

/* ── Reproducibility: same inputs, same rubric, same hash ── */
function runHash() {
  const sorted = (o, f) => Object.keys(o || {}).sort().reduce((a, k) => (a[k] = f ? f(o[k]) : o[k], a), {});
  /* "1200000", "1200000.0" and "1.2e6" are one number and score the same, so they must give one hash. */
  const canonNum = v => { const s = String(v).trim(); return /^-?\d*\.?\d+(e[+-]?\d+)?$/i.test(s) ? String(parseFloat(s)) : v; };
  const canon = JSON.stringify({
    v:rubricVersion(), stage:S.stage, model:S.model, ...(typeof mdHashPart === 'function' && (S.market === 'eu' || mdHashPart().md.exit_multiple != null) ? { mkt:mdHashPart() } : {}),
    vals:sorted(S.vals, canonNum), bools:sorted(S.bools), sel:sorted(S.sel), evid:sorted(S.evid),
    ledger:S.ledger ? S.ledger.id : null, series:S.series ? S.series.id : null,
  });
  /* 64 bits: two independent 32-bit hashes (djb2 and FNV-1a) written side by side, so two different runs almost never collide. */
  let h1 = 5381, h2 = 0x811C9DC5;
  for (let i = 0; i < canon.length; i++) {
    const c = canon.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, '0').toUpperCase() + h2.toString(16).padStart(8, '0').toUpperCase();
}
/* ═══════════════════════════════════════════════════════════════
   UI — navigation, forms, live derivation panel
   ═══════════════════════════════════════════════════════════════ */

function fieldIsFilled(f) {
  if (f.t === 'bool')   return S.bools[f.id] !== undefined;
  if (f.t === 'select') return !!S.sel[f.id];
  return S.vals[f.id] !== undefined && S.vals[f.id] !== '';
}
function sectionProgress(sec) {
  const vf = visibleFields(sec);
  const total = vf.length, filled = vf.filter(fieldIsFilled).length;
  return { filled, total, pct: total ? Math.round(filled / total * 100) : 0 };
}
function allProgress() {
  let f = 0, t = 0;
  SECTIONS.filter(s => !s.deal && !sectionHidden(s)).forEach(s => { const p = essentialProgress(s); f += p.filled; t += p.total; });
  return { filled:f, total:t, pct: t ? Math.round(f / t * 100) : 0 };
}

function toast(msg, type = 'ok', ms = 3400) {
  const el = $id('toast');
  el.textContent = msg; el.className = 'toast ' + type;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f => setTimeout(f, 16));
  raf(() => el.classList.add('show'));
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), ms);
}
/* On a phone or tablet the sidebar is a drawer over the page; on a desktop it is hidden or shown (and the choice is remembered). */
function isNarrow() { return !!(window.matchMedia && matchMedia('(max-width: 780px)').matches); }
function toggleSidebar(open) {
  const sb = $id('sidebar'), tg = $id('sb-toggle');
  if (!sb) return;
  const was = sb.classList.contains('open');
  sb.classList.toggle('open', open);
  $id('sidebar-overlay').classList.toggle('show', open);
  syncSidebar();
  if (open && !was) { const first = sb.querySelector('.nav-item, .sb-logo-row'); if (first) first.focus(); }
  else if (!open && was && tg) tg.focus();
}
/* The sidebar is taken out of the tab order while it is not shown, and the toggle says what it will do. */
function syncSidebar() {
  const sb = $id('sidebar'), tg = $id('sb-toggle');
  if (!sb || !tg || !tg.setAttribute) return;
  const hidden = isNarrow() ? !sb.classList.contains('open') : resolvedSidebar() === 'hidden';
  sb.inert = hidden;
  tg.setAttribute('aria-expanded', hidden ? 'false' : 'true');
}
/* A wheel over the sidebar scrolls the part of the sidebar under the pointer (the sections or the footer) and never the page
   behind it: when that part is already at its end, or nothing under the pointer can scroll, the wheel is simply absorbed. */
function sidebarWheel(e) {
  const sb = $id('sidebar'); if (!sb || e.ctrlKey) return;   /* Ctrl + wheel is the browser zoom: leave it alone */
  const dy = e.deltaY;
  for (let el = e.target; el && el !== sb; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
      if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return;
    }
  }
  e.preventDefault();
}
function sidebarToggle() {
  const sb = $id('sidebar');
  if (isNarrow()) { toggleSidebar(!sb.classList.contains('open')); return; }
  lsSet(SB_KEY, resolvedSidebar() === 'hidden' ? 'open' : 'hidden'); applyLook();
}
function showPage(id) {
  if (id === 'intro') { if (S.example) leaveExample(); renderResumeCard(); }
  if (document.body && document.body.dataset) document.body.dataset.page = id;   /* the menu marks a section only while a section is open */
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = $id('page-' + id);
  if (el) el.classList.add('active');
  updateTopbar(id);
  window.scrollTo({ top:0 });
  toggleSidebar(false);
  if (typeof motionPage === 'function') motionPage(id);   /* the cascade and the count-up (look only, motion.js) */
}
function updateTopbar(id) {
  const c = $id('tb-company'), s = $id('tb-section');
  c.textContent = S.name || 'New assessment';
  const map = { intro:'Start', setup:'Company', intake:'Source material', section:'Evidence', verify:'Verification', loading:'Computing', result:'Report', mine:'My analyses', terms:'Terms and privacy', library:'Library', studio:'Owner Studio', about:'About', sfreview:'Smart fill review' };
  s.textContent = id === 'section' ? (SECTIONS[S.section] ? SECTIONS[S.section].label : 'Evidence') : (map[id] || '');
  /* The page's one h1 (the home page has its own, visible one). */
  const h1 = $id('app-h1');
  const own = id === 'intro' || id === 'about';   /* these two pages carry their own visible h1 */
  if (h1) { h1.textContent = own ? '' : (c.textContent + ' · ' + s.textContent); h1.hidden = own; }
  const right = $id('tb-right');
  setHTML(right, '');
  if (id === 'section') {
    /* "Sections": a plain list to jump between evidence sections while the sidebar is hidden. */
    const w = document.createElement('span'); w.className = 'tb-sec';
    setHTML(w, `<select class="form-inp" id="tb-sections" aria-label="Jump to a section" data-change="secSel">${SECTIONS.map((s, i) => sectionHidden(s) ? '' : `<option value="${i}"${i === S.section ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select>`);
    right.appendChild(w);
  }
  if (id === 'section' || id === 'verify') {
    const b = document.createElement('button');
    b.className = 'btn btn-ghost btn-sm'; b.textContent = 'Save & exit';
    b.onclick = () => { saveSec(); saveDraft(); toast(S.example ? 'Example closed. Nothing was saved.' : 'Draft saved in this browser.'); showPage('intro'); };
    right.appendChild(b);
  }
  if (id === 'result') {
    setHTML(right, '<button class="btn btn-ghost btn-sm" data-click="presentOpen">Present</button><button class="btn btn-ghost btn-sm" data-click="printMemo">Print memo</button><button class="btn btn-ghost btn-sm" data-click="editData">Edit inputs</button>');
  }
  if (id === 'library' && S.result) {
    setHTML(right, '<button class="btn btn-ghost btn-sm" data-click="backReport">Back to the report</button>');
  }
  if (id === 'intake' || id === 'setup') {
    setHTML(right, '<button class="btn btn-ghost btn-sm" data-click="goLibrary">Library</button>');
  }
}
function updateProgress() {
  const p = allProgress();
  $id('pct-val').textContent = p.pct + '%';
  $id('pct-fill').style.width = p.pct + '%';
  const cv = $id('tb-cov-v'); if (cv) cv.textContent = p.pct + '%';
  const { D } = derive();
  const ck = runChecks(D);
  const maj = ck.filter(c => c.sev === 'major').length, min = ck.filter(c => c.sev === 'minor').length;
  const el = $id('consist-val');
  if (!ck.length) { el.textContent = 'n/a'; el.style.color = ''; }
  else if (maj) { el.textContent = maj + ' material'; el.style.color = 'var(--red)'; }
  else if (min) { el.textContent = min + ' minor'; el.style.color = 'var(--amber)'; }
  else { el.textContent = 'clean'; el.style.color = 'var(--green)'; }
  refreshNavCounts();
}
function refreshNavCounts() {
  SECTIONS.forEach((sec, i) => {
    const el = $id('ni-' + i); if (!el) return;
    const p = essentialProgress(sec);
    const c = el.querySelector('.nav-count'); if (c) c.textContent = p.filled + '/' + p.total;
    el.classList.toggle('done', p.filled === p.total);
    el.classList.toggle('active', i === S.section);
  });
}
function buildNav() {
  const nav = $id('sb-nav');
  /* Buttons, not clickable divs: reachable and operable with the keyboard. */
  setHTML(nav, `<button type="button" class="nav-item" data-click="intakeNav"><span class="nav-dot"></span><span class="nav-label">Source material &amp; data files</span><span class="nav-count" aria-hidden="true">${icon('upload', 'ico-sm')}</span></button>
    <div class="sb-nav-label" id="sb-nav-sections">Evidence sections</div>` + SECTIONS.map((sec, i) => sectionHidden(sec) ? '' : `
    <button type="button" class="nav-item${sec.deal ? ' deal' : ''}" id="ni-${i}" data-sec="${esc(sec.id)}" data-click="jumpTo" data-a="#${i}">
      <span class="nav-dot"></span>
      <span class="nav-label">${esc(sec.label)}</span>
      <span class="nav-count">0/${sectionSplit(sec).main.length}</span>
    </button>`).join('') +
    `<button type="button" class="nav-item nav-verify" data-click="goVerify">
      <span class="nav-dot"></span><span class="nav-label">Verification &amp; report</span><span class="nav-count" aria-hidden="true">${icon('arrow', 'ico-sm')}</span></button>`);
}
function buildStages() {
  if (typeof buildMarkets === 'function') buildMarkets();
  setHTML($id('stage-grid'), STAGES.filter(s => !s.hidden || s.id === S.stage).map(s => `
    <button type="button" class="stage-card${S.stage === s.id ? ' sel' : ''}" id="stc-${s.id}" aria-pressed="${S.stage === s.id}" data-click="selStage" data-a="${esc(s.id)}">
      <span class="stage-n">${esc(s.n)}</span><span class="stage-s">${esc(typeof stageText === 'function' ? stageText(s) : s.s)}</span>
    </button>`).join(''));
}
function buildTypes() {
  setHTML($id('type-grid'), MODELS.filter(t => !t.hidden || t.id === S.model).map(t => `
    <button type="button" class="type-card${S.model === t.id ? ' sel' : ''}" id="tc-${t.id}" aria-pressed="${S.model === t.id}" data-click="selModel" data-a="${esc(t.id)}">
      <span class="type-em">${modelMark(t)}</span>
      <span class="type-n">${esc(t.n)}</span><span class="type-s">${esc(t.s)}</span>
    </button>`).join(''));
  const m = MODELS.find(x => x.id === S.model);
  $id('calib-note').textContent = m ? (m.note || CALIB_NOTE[m.calib]) : '';
}
function selStage(id) { S.stage = id; buildStages(); saveDraft(); }
function selModel(id) { S.model = id; buildTypes(); buildNav(); updateProgress(); saveDraft(); }

function goSetup() { showPage('setup'); buildStages(); buildTypes(); }
function goIntake() {
  if (!S.name.trim()) { toast('Enter a company name so the report can be identified later.', 'err'); return; }
  showPage('intake'); renderIntakeStatus();
}
function lastVisibleSection() { let i = SECTIONS.length - 1; while (i > 0 && sectionHidden(SECTIONS[i])) i--; return i; }
function startSections() { clearPrint(); let i = 0; while (i < SECTIONS.length - 1 && sectionHidden(SECTIONS[i])) i++; S.section = i; renderSection(i); showPage('section'); }
function jumpTo(i) { saveSec(); S.section = i; renderSection(i); showPage('section'); }
function prevSec() {
  saveSec();
  let i = S.section - 1; while (i >= 0 && sectionHidden(SECTIONS[i])) i--;
  if (i >= 0) { S.section = i; renderSection(i); showPage('section'); } else showPage('intake');
}
function nextSec() {
  saveSec();
  let i = S.section + 1; while (i < SECTIONS.length && sectionHidden(SECTIONS[i])) i++;
  if (i < SECTIONS.length) { S.section = i; renderSection(i); showPage('section'); }
  else goVerify();
}
/* A typed figure is read with the shared rules (98,8 or 98.8, 1 200 000, 12%, 1.2M), never by the browser, which drops or moves a
   decimal comma depending on its language. Text that cannot be read, or reads two ways ("1,200"), is not used, and the field says so. */
function numField(el) {
  const raw = el.value.trim(), id = el.dataset.fid, amb = numberAmbiguity(raw);
  const n = raw && !amb ? parseNum(raw) : null;
  const msg = !raw || n != null ? '' : amb ? `“${raw}” reads two ways: write ${raw.replace(/[.,]/, '')} or ${parseFloat(raw.replace(',', '.'))}.` : `“${raw}” is not a number, so it is not used.`;
  const e = $id('fe-' + id); if (e) e.textContent = msg;
  el.setAttribute('aria-invalid', !!msg);
  if (n == null) delete S.vals[id]; else S.vals[id] = String(n);
}
function saveSec() {
  document.querySelectorAll('[data-fid]').forEach(inp => {
    const id = inp.dataset.fid, v = inp.value.trim();
    if (inp.dataset.kind === 'select') { if (v) S.sel[id] = v; else delete S.sel[id]; }
    else if (inp.dataset.kind === 'num') numField(inp);
    else if (v === '') delete S.vals[id];
    else S.vals[id] = v;
  });
  saveDraft(); updateProgress();
}

/* ── FIELD RENDERING ── */
function provBadge(id) {
  const p = S.prov[id];
  if (!p) return '';
  if (p.src === 'smartfill') return `<span class="prov sf" title="${esc(`Smart fill, ${p.conf || ''} confidence: ${p.file} › ${p.loc}: “${p.line}”`)}">Smart fill</span>`;
  return `<span class="prov${p.src === 'ledger' ? ' ledger' : ''}" title="${esc(p.line || '')}">${p.src === 'ledger' ? 'ledger' : 'extracted'}</span>`;
}
/* Compact evidence-source picker shown on every evidence field. */
function evidencePicker(f) {
  const sec = SECTIONS.find(s => s.fields.includes(f));
  if (!sec || sec.claims || sec.deal || f.t === 'txt') return '';
  const cur = evidenceOf(f.id);
  return `<select class="ev-sel ev-${cur || 'none'}" title="Where does this number come from? Stronger evidence narrows the score's confidence band." aria-label="Evidence source for ${esc(f.lbl)}"
    data-change="evidence" data-a="${esc(f.id)}">${EVIDENCE.map(e => `<option value="${e.id}"${e.id === cur ? ' selected' : ''}>${esc(e.short)}</option>`).join('')}</select>`;
}
function setEvidence(id, v, el) {
  if (v) S.evid[id] = v; else S.evid[id] = '';
  if (el) el.className = 'ev-sel ev-' + (v || 'none');
  saveDraft();
}
function renderField(f) {
  const filled = fieldIsFilled(f) ? ' filled' : '';
  const hint = f.hint ? `<div class="field-hint">${esc(f.hint)}</div>` : '';
  const req = f.req ? '<span class="req-tag">required</span>' : '';
  const gate = f.gate ? '<span class="req-tag gate-tag">gate</span>' : '';

  if (f.t === 'bool') {
    const v = S.bools[f.id];
    return `<div class="bool-card field-card${filled}" id="fc-${f.id}" tabindex="0" data-bool-id="${f.id}" data-keydown="boolKey" data-a="${esc(f.id)}">
      <div class="field-lbl">${esc(f.lbl)} ${gate}${provBadge(f.id)}${evidencePicker(f)}</div>
      ${hint}
      <div class="bool-grp">
        <button class="bool-btn yes${v === true ? ' active' : ''}"  data-click="setBool" data-a="${esc(f.id)}" data-b="#true">Yes</button>
        <button class="bool-btn no${v === false ? ' active' : ''}"  data-click="setBool" data-a="${esc(f.id)}" data-b="#false">No</button>
        <button class="bool-btn unk${v === undefined ? ' active' : ''}" data-click="setBool" data-a="${esc(f.id)}">Unknown</button>
      </div>
    </div>`;
  }
  if (f.t === 'select') {
    return `<div class="field-card field-item${filled}" id="fc-${f.id}">
      <div class="field-lbl">${esc(f.lbl)}${req}${provBadge(f.id)}${evidencePicker(f)}</div>
      ${hint}
      <select class="field-select" data-fid="${f.id}" data-kind="select" data-change="selChange" data-a="${esc(f.id)}" aria-label="${esc(f.lbl)}">
        <option value="">Not answered</option>
        ${f.options.map(o => `<option value="${esc(o)}"${S.sel[f.id] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}
      </select>
    </div>`;
  }
  const chips = f.chips ? `<div class="chip-row">${f.chips.map(c =>
    `<button class="chip${String(S.vals[f.id]) === String(c) ? ' active' : ''}" data-click="setChip" data-a="${esc(f.id)}" data-b="#${c}">${c}${f.unit === '%' ? '%' : ''}</button>`).join('')}</div>` : '';
  const unit = f.unit ? ` <span class="field-unit">(${esc(typeof unitShown === 'function' ? unitShown(f.unit) : f.unit)})</span>` : '';
  const meta = `${provBadge(f.id)}${evidencePicker(f)}`;
  return `<div class="field-card field-item${filled}" id="fc-${f.id}">
    <label class="field-lbl" for="fi-${f.id}">${esc(f.lbl)}${unit}${req}</label>
    ${hint}${f.id === 'target_accounts' && typeof mdFirmsHint === 'function' && mdFirmsHint() ? `<p class="field-hint md-hint">${mdFirmsHint()}</p>` : ''}
    ${f.multiline
      ? `<textarea class="field-inp field-area" id="fi-${f.id}" data-fid="${f.id}" rows="4" placeholder="${esc(f.example || fieldExample(f))}"
           data-input="fieldIn" data-a="${esc(f.id)}">${esc(S.vals[f.id] == null ? '' : S.vals[f.id])}</textarea>`
      : `<span class="inp-w"><input class="field-inp" id="fi-${f.id}" data-fid="${f.id}" type="text"${f.t === 'num' ? ` data-kind="num" autocomplete="off" aria-describedby="fe-${f.id}"` : ''}
           value="${esc(S.vals[f.id] == null ? '' : S.vals[f.id])}"
           placeholder="${esc(fieldExample(f))}"
           data-input="fieldIn" data-a="${esc(f.id)}"${f.t === 'num' ? ' data-b="1"' : ''} />${f.t === 'num' ? `<span class="field-echo" id="fo-${f.id}" aria-hidden="true">${esc(fieldEcho(f))}</span>` : ''}</span>${f.t === 'num' ? `<div class="field-err" id="fe-${f.id}" aria-live="polite"></div>` : ''}`}
    ${chips}
    ${meta ? `<div class="field-meta">${meta}</div>` : ''}
  </div>`;
}
/* The size of a long figure at a glance, inside its box: 6100000 reads "$6.10M", 12500 reads "12,500". */
function fieldEcho(f) {
  const v = parseNum(S.vals[f.id]); if (f.t !== 'num' || v == null || Math.abs(v) < 1000) return '';
  return f.unit === '$' ? money(v) : f.unit ? '' : Math.round(v).toLocaleString('en-US');
}
/* A short example in every empty field, so nobody has to guess the unit or the size of the number. */
const FIELD_EXAMPLE_BY_UNIT = { '$':'e.g. 1,200,000', '%':'e.g. 70', 'months':'e.g. 18', 'days':'e.g. 90', 'x':'e.g. 2.5', 'years':'e.g. 4' };
const FIELD_EXAMPLE = { arr_now:'e.g. 2,400,000', arr_12mo:'e.g. 1,500,000', gross_margin:'e.g. 72', customers_now:'e.g. 120', customers_12mo:'e.g. 80', cash_on_hand:'e.g. 3,000,000', net_burn:'e.g. 150,000', employees:'e.g. 24', top1_pct:'e.g. 12' };
function fieldExample(f) {
  if (FIELD_EXAMPLE[f.id]) return FIELD_EXAMPLE[f.id];
  if (f.t === 'txt') return 'e.g. a few words';
  return FIELD_EXAMPLE_BY_UNIT[f.unit] || 'e.g. 40';
}
/* One short guiding sentence above each group of fields (section:group wins over group). The owner can reword any of them in the Studio. */
const GROUP_GUIDE = {
  'revenue:Position':'Where recurring revenue stands today.',
  'revenue:Movement (last 12 months)':'What came in, what grew and what left over the last twelve months.',
  'revenue:Revenue quality':'How dependable the revenue is, and how much of it repeats.',
  'revenue:Collections':'How quickly customers actually pay.',
  'capital:Position':'The cash in the bank and how fast it is going out.',
  'capital:Structure':'How the company is financed and how long the cash lasts.',
  'gtm:Base':'Who the customers are today.',
  'gtm:Concentration':'How much of the revenue rests on a few customers.',
  'gtm:Acquisition spend':'What it costs to win a new customer.',
  'gtm:Sales motion':'How deals are won, and how long they take.',
  'team:Size':'How big the team is today.',
  'team:Founders':'Who runs the company, and for how long they have worked together.',
  'team:Retention':'Whether good people stay.',
  'market:Bottom-up sizing':'The market built from customers and prices, not from a report.',
  'market:Competition':'Who else solves this problem, and how this company compares.',
  'market:Moat':'What makes the company hard to copy.',
  'market:Product-market fit':'Signs that customers truly need the product.',
  'market:Timing':'Why this market is open now.',
  'govern:Gates':'Yes or no questions that can stop a deal on their own.',
  'govern:Terms':'The legal terms that shape the deal.',
  'govern:Books':'How reliable the financial records are.',
  'govern:Technical':'Security, ownership of the code and technical risk.',
  'claims:Headline':'The headline figures exactly as the company states them.',
  'claims:Retention':'The retention figures the company states.',
  'claims:Efficiency':'The efficiency figures the company states.',
  'claims:Unit economics':'The unit economics the company states.',
  'claims:Market':'The market figures the company states.',
  'deal:Proposed round':'The round that is being offered to you.',
  'deal:Term sheet':'The terms that decide who is paid first.',
  'deal:Existing structure':'Who already owns what, and what is owed.',
  'deal:Your fund':'What this investment has to do for your fund.',
  'exits:Horizon and hurdle':'How long you would hold, and the return you need.',
  'exits:Cases':'What the exit could look like in a bad, a normal and a good case.',
  'exits:Probabilities':'How likely you think each case is.',
  'Product usage':'How customers use the product.', 'Model economics':'How the business model earns and spends.',
  'Volume':'How much is sold or processed.', 'Unit economics':'What one unit earns and costs.',
  'Liquidity':'How easily money moves in and out.', 'Risk':'What can go wrong in this kind of business.', 'Economics':'The core economics of this kind of business.',
};
function updateFieldCardState(id) {
  const all = SECTIONS.flatMap(s => s.fields), f = all.find(x => x.id === id);
  const el = $id('fc-' + id);
  if (el && f) el.classList.toggle('filled', fieldIsFilled(f));
  const eo = $id('fo-' + id); if (eo && f) eo.textContent = fieldEcho(f);
  updateSectionProgressUI();
}
function essentialText(sec) {
  const p = essentialProgress(sec), extra = sectionProgress(sec).filled - p.filled;
  return (p.filled >= p.total ? 'All essentials answered' : `${p.filled} of ${p.total} essentials`) + (extra ? `, ${extra} optional` : '');
}
function updateSectionProgressUI() {
  const sec = SECTIONS[S.section]; if (!sec) return;
  const p = essentialProgress(sec);
  const t = $id('sec-field-count'), fill = $id('sec-field-fill');
  if (t) t.textContent = essentialText(sec);
  if (fill) fill.style.width = p.pct + '%';
  updateProgress();
}
function setChip(id, val) {
  S.vals[id] = String(val);
  const inp = document.querySelector(`[data-fid="${id}"]`); if (inp) inp.value = val;
  const card = $id('fc-' + id);
  if (card) card.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.textContent.replace('%', '') === String(val)));
  updateFieldCardState(id); liveDerive(); saveDraft();
}
function setBool(id, val) {
  if (val === undefined) delete S.bools[id]; else S.bools[id] = val;
  const card = $id('fc-' + id); if (!card) return;
  const btns = card.querySelectorAll('.bool-btn');
  btns[0].classList.toggle('active', val === true);
  btns[1].classList.toggle('active', val === false);
  btns[2].classList.toggle('active', val === undefined);
  updateFieldCardState(id); liveDerive(); saveDraft();
}
function boolKeydown(e, id) {
  const k = e.key.toLowerCase();
  if (k === 'y') { setBool(id, true); e.preventDefault(); }
  if (k === 'n') { setBool(id, false); e.preventDefault(); }
  if (k === 'u' || k === '0') { setBool(id, undefined); e.preventDefault(); }
}

/* ── SECTION PAGE ── */
/* The questions worth asking first: the ones that move the score and its coverage the most per answer (measured on the example
   companies), the five gates and the four headline claims. Everything else is optional and sits behind "More options". */
const ESSENTIAL = new Set(('arr_now arr_12mo new_arr_l12 expansion_arr_l12 churned_arr_l12 contraction_arr_l12 gross_margin services_pct arr_basis ' +
  'cash_on_hand net_burn total_raised customers_now customers_12mo logos_lost_l12 top5_pct sm_spend_l12 new_customers_l12 win_rate ' +
  'headcount_now headcount_12mo founder_domain_years founders_years_together target_accounts mission_critical switching_cost win_rate_vs_primary ' +
  'gm_12mo inference_pct gmv_now gmv_12mo repeat_gmv_pct contrib_margin loss_rate licence_model volume_now volume_12mo audited_financials ' +
  'stated_arr stated_growth stated_nrr stated_runway round_size round_pre_money our_check fund_size').split(' '));
const isEssential = f => ESSENTIAL.has(f.id) || !!f.req || !!f.gate || !!f._custom;
function sectionSplit(sec) {
  const vis = visibleFields(sec);
  let main = vis.filter(isEssential), more = vis.filter(f => !main.includes(f));
  if (!main.length || more.length === 1) { main = vis; more = []; }
  return { main, more };
}
/* Progress on the essentials: what the form asks for. An answer to an optional question never counts against it. */
function essentialProgress(sec) {
  const m = sectionSplit(sec).main, filled = m.filter(fieldIsFilled).length;
  return { filled, total:m.length, pct:m.length ? Math.round(filled / m.length * 100) : 0 };
}
function groupFieldsOf(list) {
  const groups = [];
  list.forEach(f => {
    let g = groups.find(x => x.name === (f.g || ''));
    if (!g) { g = { name:f.g || '', fields:[] }; groups.push(g); }
    g.fields.push(f);
  });
  return groups;
}
function fieldGroupHTML(sec, g) {
  const guide = GROUP_GUIDE[sec.id + ':' + g.name] || GROUP_GUIDE[g.name] || '';
  return `
      <div class="field-group">
        ${g.name ? `<h3 class="field-group-title">${esc(g.name)}</h3>` : ''}
        ${guide ? `<p class="field-group-guide">${esc(guide)}</p>` : ''}
        <div class="field-grid">${g.fields.map(renderField).join('')}</div>
      </div>`;
}
const MORE_OPEN = {};
function renderSection(idx) {
  const sec = SECTIONS[idx], p = essentialProgress(sec), split = sectionSplit(sec);
  const shown = SECTIONS.filter(s => !sectionHidden(s)), step = Math.max(1, shown.indexOf(sec) + 1);
  const moreFilled = split.more.filter(fieldIsFilled).length;
  const intro = sec.claims
    ? 'Nothing here is scored. Every entry is compared against the computed figure.'
    : sec.deal ? 'Nothing here is scored. It prices the deal and tests whether the outcome can matter to your fund.'
    : 'Leave a field blank rather than guessing: a blank lowers confidence, a guess corrupts the output.';

  const html = `
    <div class="sec-header">
      <p class="sec-step">Step ${step} of ${shown.length}</p>
      <h2 class="sec-title">${esc(sec.label)}</h2>
      <p class="sec-desc">${esc(sec.desc)}</p>
      <div class="sec-field-progress" role="status">
        <span class="sec-counter" id="sec-field-count">${esc(essentialText(sec))}</span>
        <div class="sec-field-track"><div class="sec-field-fill" id="sec-field-fill" style="width:${p.pct}%"></div></div>
      </div>
    </div>

    <p class="sec-guide">${esc(intro)}</p>
    ${sectionBanner(sec)}

    <div class="sec-cols"><div class="sec-main">
    ${groupFieldsOf(split.main).map(g => fieldGroupHTML(sec, g)).join('')}

    ${split.more.length ? `<details class="more-options"${MORE_OPEN[sec.id] ? ' open' : ''} data-toggle="moreOpen" data-a="${esc(sec.id)}">
      <summary><span>More options</span><span class="more-count">${split.more.length} optional question${split.more.length === 1 ? '' : 's'}${moreFilled ? ' &middot; ' + moreFilled + ' filled' : ''}</span></summary>
      ${groupFieldsOf(split.more).map(g => fieldGroupHTML(sec, g)).join('')}
    </details>` : ''}
    </div><aside class="sec-side" aria-label="What your numbers show so far"><div id="derived-slot"></div></aside></div>

    <div class="sec-nav">
      <button class="btn btn-ghost" data-click="prevSec">${idx === 0 ? 'Back' : 'Previous'}</button>
      <div class="sec-nav-right">
        <button class="btn btn-primary btn-lg" data-click="nextSec">${idx === SECTIONS.length - 1 ? 'Go to verification' : 'Next section'}</button>
      </div>
    </div>
    <p class="sec-foot"><button class="btn-link" data-click="clearSection">Clear this section</button><span class="sec-kbd-hint">On a yes-no question, press Y, N or U.</span></p>`;

  setHTML($id('section-content'), html);
  liveDerive();
  refreshNavCounts();
  window.scrollTo({ top:0 });
}
/* Context banners: ledger status on revenue, model note on the model section. */
function sectionBanner(sec) {
  if (sec.id === 'revenue' || sec.id === 'gtm') {
    const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;
    if (!LED) return sec.id === 'revenue' ? `<div class="sector-note">No customer ledger loaded. Upload revenue by customer by month on the <a href="#" data-click="showPage" data-a="intake">source material</a> step and VCR2 computes these fields (and true cohort retention) itself.</div>` : '';
    const P = ledgerPrimitives(LED);
    const diff = Object.keys(P).filter(k => SECTIONS.find(x => x.id === sec.id).fields.some(f => f.id === k) && gv(k) != null && S.prov[k]?.src !== 'ledger').length;
    return `<div class="sector-note ledger-note">Customer ledger loaded: ${S.ledger.customers.length} customers × ${LED.months.length} months (${monthLabel(LED.months[0])} to ${monthLabel(LED.months[LED.e])}).
      Ledger ARR ${money(LED.arrNow)} · cohort NRR ${fmtPct(LED.nrrCohort)} · GRR ${fmtPct(LED.grrCohort)}.
      <button class="btn btn-ghost btn-sm" style="margin-left:6px" data-click="applyLedger">Apply ledger figures to the form</button>
      ${diff ? `<span style="display:block;margin-top:4px;color:var(--amber-t)">${diff} field${diff === 1 ? '' : 's'} here were entered by hand; the verification step compares them against the ledger.</span>` : ''}</div>`;
  }
  if (sec.id === 'model') {
    const m = MODELS.find(x => x.id === S.model);
    return `<div class="sector-note">Showing the ${esc(m ? m.n : '')} fields. Change the business model on the <a href="#" data-click="goSetup">setup step</a> to see others.</div>`;
  }
  return '';
}
function clearSection() {
  const sec = SECTIONS[S.section];
  sec.fields.forEach(f => { delete S.vals[f.id]; delete S.bools[f.id]; delete S.sel[f.id]; delete S.prov[f.id]; });
  renderSection(S.section); saveDraft(); updateProgress();
}

/* ── LIVE DERIVED PANEL ── */
const LIVE_BY_SECTION = {
  revenue: ['growth_yoy','nrr','grr','quick_ratio','net_new_arr','logo_ret','gm_implied'],
  capital: ['runway','burn_multiple','hype_ratio','arr_per_fte','rule40','fcf_margin','safe_overhang'],
  gtm:     ['acv','cac','cac_payback','ltv','ltv_cac','magic_number','top5_conc'],
  team:    ['arr_per_fte','eng_turnover','headcount_growth','headcount_eff','burn_implied'],
  market:  ['tam_bottomup','sam','penetration','acv'],
  govern:  ['safe_overhang','option_pool','uptime'],
  claims:  ['nrr','grr','growth_yoy','runway','rule40','burn_multiple','acv','cac','cac_payback','ltv_cac','take_rate'],
  model:   ['gm_trend','inference_pct','seat_util','gmv_growth','take_rate','repeat_pct','contrib_margin','loss_rate','volume_growth'],
};
function liveDeal(slot) {
  const { D } = derive();
  const X = dealMath(D);
  if (!X) { setHTML(slot, `<div class="derived-panel"><div class="derived-head"><h3>Deal maths</h3><span>waiting for round size and pre-money</span></div>
    <p style="font-size:.8125rem;color:var(--t2)">Enter the round size and the pre-money to see post-money, your ownership, the effective pre-money after the pool shuffle and SAFE conversion, and what exit would return your fund.</p></div>`); return; }
  const tiles = [
    ['Post-money', money(X.P), 'pre-money + new money'],
    ['Your ownership at entry', X.ownEntry != null ? fmtPct(X.ownEntry * 100, 2) : 'n/a', 'cheque ÷ post-money'],
    ['Effective pre-money', money(X.effPre), 'after pool top-up and SAFE conversion'],
    ['Ownership at exit', X.ownExit != null ? fmtPct(X.ownExit * 100, 2) : 'n/a', `after ${X.I.rounds} rounds at ${X.I.dil}% dilution`],
    ['Exit to return the fund', X.fundReturner != null ? money(X.fundReturner) : 'n/a', 'fund size ÷ ownership at exit'],
    ['Entry multiple', X.entryMult != null ? fmtX(X.entryMult) + ' ARR' : 'n/a', 'post-money ÷ ARR'],
  ];
  setHTML(slot, `<div class="derived-panel"><div class="derived-head"><h3>Deal maths</h3><span>computed live · full analysis in the report</span></div>
    <div class="derived-grid">${tiles.map(t => `<div class="dv n"><div class="dv-lbl">${esc(t[0])}</div><div class="dv-val">${esc(t[1])}</div><div class="dv-form">${esc(t[2])}</div></div>`).join('')}</div></div>`);
}
function liveDerive() {
  const slot = $id('derived-slot'); if (!slot) return;
  const sec = SECTIONS[S.section]; if (!sec) return;
  if (sec.deal) return liveDeal(slot);
  const { D, F } = derive();
  const keys = (LIVE_BY_SECTION[sec.id] || []).filter(k => D[k] != null);
  const supp = suppressions(D);

  if (!keys.length) {
    setHTML(slot, `<div class="derived-panel"><div class="derived-head"><h3>What your numbers show so far</h4>
      <span>waiting for inputs</span></div>
      <p class="derived-empty">Nothing to show yet. Fill in the fields below and the figures appear here as soon as they can be worked out.</p></div>`);
    return;
  }
  const th = activeThresholds();
  const cls = k => {
    if (supp[k]) return 'n';
    const cfg = th[k]; if (!cfg || cfg.dir === 'band') return 'n';
    const a = cfg[stageKey()]; if (!a) return 'n';
    const s = bandScore(D[k], a, cfg.dir);
    return s >= 72 ? 'g' : s >= 45 ? 'a' : 'r';
  };
  const shownKeys = derivedShowAll ? keys : keys.slice(0, 3);
  setHTML(slot, `<div class="derived-panel">
    <div class="derived-head"><h3>What your numbers show so far</h3><span>${keys.length} figure${keys.length === 1 ? '' : 's'}, worked out for you</span></div>
    <div class="derived-grid">${shownKeys.map(k => `
      <div class="dv ${cls(k)}">
        <div class="dv-lbl">${esc(DLABEL[k] || k)}</div>
        <div class="dv-val">${esc(dfmt(k, D[k]))}</div>
        ${derivedShowAll ? `<div class="dv-form">${esc(F[k] || '')}</div>` : ''}
        ${supp[k] ? `<div class="dv-form" style="color:var(--amber-t)">not scored at this scale</div>` : ''}
      </div>`).join('')}</div>
    ${keys.length > 3 ? `<button type="button" class="btn-link derived-toggle" data-click="derivedAll" aria-expanded="${derivedShowAll}">${derivedShowAll ? 'Show fewer' : 'Show details (' + (keys.length - 3) + ' more)'}</button>` : ''}
  </div>`);
}
let derivedShowAll = false;

/* ── DRAFTS ── */
function draftPayload() {
  return {
    v:4, name:S.name, stage:S.stage, model:S.model, market:S.market === 'eu' ? 'eu' : undefined, asof:S.asof, section:S.section,
    vals:S.vals, bools:S.bools, sel:S.sel, prov:S.prov, evid:S.evid, assume:S.assume, notes:S.notes, checklist:S.checklist || {}, evidFile:S.evidFile || undefined, requests:S.requests && S.requests.length ? S.requests : undefined,
    ledger: S.ledger ? { csv:ledgerToCSV(S.ledger) } : null,
    series: S.series ? { csv:seriesToCSV(S.series) } : null,
    ledgerStats: S.ledgerStats || undefined,   /* the ledger's computed figures, from an account copy opened on another device */
  };
}
/* Saved drafts, exports and library entries come from files: keep only well-formed values. */
function cleanMap(o, test) {
  const out = {};
  if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(k => { if (/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k) && !RESERVED_ID.test(k) && test(o[k], k)) out[k] = o[k]; });
  return out;
}
/* The range each runway assumption may take: a value outside it is pulled to the edge, so a file cannot push the report into NaN or 100% odds. */
const ASSUME_RANGE = { decay:[0, 25], horizon:[12, 60], paths:[500, 2e4], milestone:[0, 1e12], gOverride:[-50, 100], egOverride:[-50, 100], sdOverride:[0, 100] };
function restorePayload(d) {
  d = d && typeof d === 'object' ? d : {};
  const okStr = v => typeof v === 'string' || (typeof v === 'number' && isFinite(v));
  S = Object.assign(blankState(), {
    name:typeof d.name === 'string' ? d.name.slice(0, 200) : '',
    /* A stage added in the Studio may not be loaded yet: it is remembered and put back when the configuration arrives. */
    stage:STAGES.some(s => s.id === d.stage) ? d.stage : 'seed',
    wantStage:!STAGES.some(s => s.id === d.stage) && /^[a-z][a-z0-9_]{1,23}$/.test(String(d.stage)) ? d.stage : undefined,
    /* A model added in the Studio may not be loaded yet when a draft is restored, so any well-formed id is kept. */
    model:MODELS.some(m => m.id === d.model) || (typeof d.model === 'string' && /^[a-z][a-z0-9_]{1,39}$/.test(d.model) && !RESERVED_ID.test(d.model)) ? d.model : 'saas',
    market:d.market === 'eu' ? 'eu' : 'us',
    asof:typeof d.asof === 'string' && /^\d{4}-\d{2}$/.test(d.asof) ? d.asof : '',
    section:Number.isInteger(d.section) && d.section >= 0 ? Math.min(d.section, SECTIONS.length - 1) : 0,
    vals:cleanMap(d.vals, okStr), bools:cleanMap(d.bools, v => typeof v === 'boolean'), sel:cleanMap(d.sel, v => typeof v === 'string'),
    prov:cleanMap(d.prov, v => v && typeof v === 'object' && (v.src === 'ledger' || v.src === 'extracted' || v.src === 'smartfill')),
    requests:Array.isArray(d.requests) ? d.requests.filter(x => typeof x === 'string').slice(0, 30).map(x => x.slice(0, 120)) : [],
    evid:cleanMap(d.evid, v => EVIDENCE.some(e => e.id === v)),
    assume:cleanMap(d.assume, (v, k) => typeof v === 'number' && isFinite(v) && !!ASSUME_RANGE[k]), notes:typeof d.notes === 'string' ? d.notes : '',
    checklist:cleanMap(d.checklist, v => ['todo','requested','received','reviewed','issue','na'].includes(v)), evidFile:d.evidFile === true,
    ledgerStats:(() => { const o = cleanMap(d.ledgerStats, v => typeof v === 'number' && isFinite(v)); return Object.keys(o).length ? o : undefined; })(),
  });
  /* A number that arrives as text ("1,200,000", "€1.200") is read once, here, with the shared rules. One that cannot be
     read, or could be read two ways, is dropped and listed in S.restoreNotes; it is never read as a different number. */
  S.restoreNotes = [];
  const numIds = new Set(ALL_FIELDS().filter(f => f.t === 'num').map(f => f.id));
  Object.keys(S.vals).forEach(id => {
    if (!numIds.has(id)) return;
    const v = String(S.vals[id]).trim();
    if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v)) return;
    const n = numberAmbiguity(v) ? null : parseNum(v);
    if (n == null) { S.restoreNotes.push(`${id}: "${v.slice(0, 40)}" was not read`); delete S.vals[id]; } else S.vals[id] = String(n);
  });
  if (d.ledger && d.ledger.csv) { const r = parseLedger(d.ledger.csv, 'mrr'); if (r.ok) S.ledger = r.ledger; }
  Object.keys(S.assume).forEach(k => { S.assume[k] = clamp(S.assume[k], ASSUME_RANGE[k][0], ASSUME_RANGE[k][1]); });
  /* a Smart fill source keeps only its file, place, snippet and confidence (never document text), each one bounded */
  Object.keys(S.prov).forEach(k => { const v = S.prov[k]; if (v.src !== 'smartfill') return; const t = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
    S.prov[k] = { src:'smartfill', file:t(v.file, 120), loc:t(v.loc, 80), line:t(v.line, 160), conf:['High', 'Medium', 'Low'].includes(v.conf) ? v.conf : 'Low', why:t(v.why, 160), v:t(v.v, 40) }; });
  /* "from the ledger" is kept only for a field a ledger that parses really fills: a shared file cannot claim ledger-grade evidence */
  const fills = S.ledger ? ledgerPrimitives(ledgerAnalytics(S.ledger)) : {};
  /* ...and only while the figure is the ledger's own (rounded as applyLedgerToForm writes it): a typed value cannot borrow its evidence */
  Object.keys(S.prov).forEach(k => { const f = fills[k]; if (S.prov[k].src === 'ledger' && (f == null || +S.vals[k] !== (/pct$/.test(k) ? Math.round(f * 10) / 10 : Math.round(f)))) delete S.prov[k]; });
  if (d.series && d.series.csv) { const r = parseSeries(d.series.csv); if (r.ok) S.series = r.series; }
  const sfills = S.series ? seriesPrimitives(S.series) : {};   /* the same rule for figures from the monthly financials */
  Object.keys(S.prov).forEach(k => { const f = sfills[k]; if (S.prov[k].src === 'series' && (f == null || +S.vals[k] !== Math.round(f))) delete S.prov[k]; });
  const n = $id('cname'); if (n) n.value = S.name;
  const a = $id('asof'); if (a) a.value = S.asof;
}
/* The draft lives in this browser only. An example (S.example) is kept in memory and never written, so it cannot replace a real draft. */
let _draftWarned = false, _epoch = 0, _erased = false;   /* _erased: after Erase everything, nothing is written again */
function saveDraft() {
  if (S.example || _erased) return;
  let lost = '';
  try { localStorage.setItem('vcr3-draft', JSON.stringify(draftPayload())); }
  catch (e) {
    try { const p = draftPayload(); p.ledger = null; localStorage.setItem('vcr3-draft', JSON.stringify(p)); lost = 'ledger'; }
    catch (e2) { lost = 'all'; }
  }
  const t = Date.now();
  if (lost !== 'all') try { localStorage.setItem('vcr3-draft-meta', JSON.stringify({ t, name:S.name, pct:allProgress().pct })); } catch (e) {}
  if (lost && !_draftWarned) {
    _draftWarned = true;
    toast(lost === 'all' ? 'Nothing could be saved: browser storage is full or blocked. Use Export .json on the report to keep your work.'
      : 'Saved in this browser: your answers, notes and assumptions. Not saved: the uploaded ledger, because it is too large for browser storage. Use Export .json on the report to keep everything.', 'err', 10000);
  }
  showSaved(lost, t);
  if (typeof acctDirty === 'function') acctDirty();   /* accounts: sent to the account a few seconds later (signed in only) */
}
/* The quiet "Saved in this browser" line in the top bar and the note shown while an example is open. */
function showSaved(lost, t) {
  const el = $id('tb-saved'), ex = $id('example-note');
  if (ex) ex.hidden = !S.example;
  if (!el) return;
  const acct = typeof acctStatusText === 'function' ? acctStatusText() : null;   /* signed in: where the analysis is saved */
  if (acct) { el.textContent = acct; return; }
  el.textContent = S.example || !t ? '' : lost === 'all' ? 'Not saved' : lost ? 'Saved in this browser, except the ledger'
    : 'Saved in this browser, ' + new Date(t).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
}
function loadDraft() {
  let meta = {};
  try {
    const raw = localStorage.getItem('vcr3-draft');
    if (raw) { restorePayload(JSON.parse(raw)); updateProgress(); meta = JSON.parse(localStorage.getItem('vcr3-draft-meta') || '{}') || {}; }
  } catch (e) {}
  renderResumeCard(); showSaved('', meta.t);
}
/* Home page: when a real draft exists, it is the first thing offered. Nothing jumps by itself. */
function renderResumeCard() {
  const c = $id('resume-card'); if (!c) return;
  let d = null, meta = {};
  try { d = JSON.parse(localStorage.getItem('vcr3-draft') || 'null'); meta = JSON.parse(localStorage.getItem('vcr3-draft-meta') || '{}') || {}; } catch (e) {}
  const has = !!d && !!(d.name || Object.keys(d.vals || {}).length || Object.keys(d.bools || {}).length || Object.keys(d.sel || {}).length || d.ledger || d.series);
  c.hidden = !has;
  if (!has) return;
  $id('resume-name').textContent = d.name || 'Untitled company';
  const hm = new Date(meta.t).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' }), day = new Date(meta.t);
  $id('resume-meta').textContent = (meta.pct != null ? meta.pct + '% of the form filled' : 'Saved draft')
    + (meta.t ? ', last edited ' + (day.toDateString() === new Date().toDateString() ? 'today' : day.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })) + ' at ' + hm : '');
}
function continueDraft() { loadDraft(); buildStages(); buildTypes(); buildNav(); renderIntakeStatus(); renderSection(S.section); showPage('section'); }
/* Going home closes an example; the person's own draft, if any, is back as it was. */
function leaveExample() {
  clearPrint(); S = blankState();
  ['cname', 'asof', 'intake-deck', 'intake-fin', 'ledger-paste', 'series-paste'].forEach(id => { const el = $id(id); if (el) el.value = ''; });
  loadDraft(); buildStages(); buildTypes(); buildNav(); renderIntakeStatus(); renderFileList(); updateProgress();
}
/* "Reset all inputs" and "New assessment": everything this assessment holds goes; the library, Studio, theme, text size and AI key stay. */
function resetApp() {
  if (!confirm('Reset all inputs?\n\nThis deletes, in this browser: all inputs, the uploaded ledger and financials, notes, assumptions, the report in progress and the saved draft.\n\nIt does not touch your library, Studio settings, theme, text size or AI key.\n\nThis cannot be undone.')) return;
  _epoch++; simAbort();
  clearPrint();   /* the last printed memo goes too */
  try { ['vcr3-draft', 'vcr3-draft-meta', 'vcr4-memo'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
  S = blankState(); _draftWarned = false;
  if (typeof acctNewDraft === 'function') { acctNewDraft(); const ds = acctDefaultStage(); if (ds && STAGES.some(s => s.id === ds)) S.stage = ds; }
  document.querySelectorAll('#page-setup input, #page-setup textarea, #page-intake input, #page-intake textarea').forEach(el => {
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = el.defaultChecked; else el.value = '';
  });
  document.querySelectorAll('#page-setup select, #page-intake select').forEach(el => { el.selectedIndex = 0; });
  ['section-content', 'verify-content', 'result-content'].forEach(id => { const el = $id(id); if (el) setHTML(el, ''); });
  buildStages(); buildTypes(); buildNav(); renderIntakeStatus(); renderFileList(); updateProgress();
  const sb = $id('sidebar'), nav = $id('sb-nav'); if (sb) sb.scrollTop = 0; if (nav) nav.scrollTop = 0;
  showPage('intro'); renderResumeCard(); showSaved('', 0);
  toast('All inputs were reset.');
}
function editData() { renderSection(S.section); showPage('section'); }

/* ═══════════════════════════════════════════════════════════════
   PROVIDERS — the model never produces a score. It writes prose
   around numbers the deterministic engine has already computed.
   ═══════════════════════════════════════════════════════════════ */
const PROVIDERS = {
  local:      { needsKey:false, name:'Deterministic only', hint:'Scores, checks and the question list are computed in your browser. Nothing is sent anywhere.', ph:'No key needed' },
  anthropic:  { needsKey:true,  name:'Anthropic',    hint:'console.anthropic.com', ph:'sk-ant-api03-…',
                url:'https://api.anthropic.com/v1/messages', model:'claude-sonnet-5-5' },
  openai:     { needsKey:true,  name:'OpenAI',       hint:'platform.openai.com', ph:'sk-proj-…',
                url:'https://api.openai.com/v1/chat/completions', model:'gpt-4o' },
  gemini:     { needsKey:true,  name:'Gemini',       hint:'aistudio.google.com', ph:'AIza…',
                url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', model:'gemini-3.8-flash' },
  groq:       { needsKey:true,  name:'Groq',         hint:'console.groq.com', ph:'gsk_…',
                url:'https://api.groq.com/openai/v1/chat/completions', model:'llama-3.3-70b-versatile' },
  openrouter: { needsKey:true,  name:'OpenRouter',   hint:'openrouter.ai/keys', ph:'sk-or-v1-…',
                url:'https://openrouter.ai/api/v1/chat/completions', model:'meta-llama/llama-3.3-70b-instruct' },
};

/* The model name can be overridden in the sidebar (per visitor) or by the site's owner (for everyone), so the app keeps working as providers rename models. */
function modelName(providerId) {
  const o = (typeof document !== 'undefined' && $id('api-model') || {}).value;
  const own = CFG.settings && CFG.settings.aiModels && CFG.settings.aiModels[providerId];
  return (o && o.trim()) || (typeof own === 'string' && own.trim()) || PROVIDERS[providerId].model;
}
/* The key goes only in the provider's own header, to the provider's own address: no cookies, no cache, no referrer, no redirect
   to another host, and a time limit. An error from the provider is shown as plain text, without the key or anything shaped like a key. */
const keyFree = (t, key) => {
  t = String(t || '').slice(0, 1e4); const k = String(key || '').slice(0, 400), b = s => { try { return btoa(s); } catch (e) { return ''; } };
  /* the key as sent, URL-encoded, JSON-escaped and in base64 at each of the three byte offsets (inside a longer base64 text),
     in any case; then any 10 characters in a row of any of these, also with spaces put in, so a key quoted in part goes as well */
  const forms = (k.length > 9 ? [k, encodeURIComponent(k), JSON.stringify(k).slice(1, -1), b(k).slice(0, -4), b('x' + k).slice(4, -4), b('xx' + k).slice(4, -4)] : []).filter(f => f.length > 9);
  const rx = (f, sp) => new RegExp(f.split('').map(c => c.replace(/\W/, '\\$&')).join(sp), 'gi');
  forms.forEach(f => { t = t.replace(rx(f, ''), '[your key]'); });
  forms.flatMap(f => Array.from({ length:f.length - 9 }, (_, i) => f.substr(i, 10))).forEach(f => { t = t.replace(rx(f, '\\s*'), '[your key]'); });
  return t.replace(/\b(sk-[\w-]{8,}|AIza[\w-]{8,}|gsk_\w{8,}|gh[pousr]_\w{8,}|github_pat_\w{8,})/gi, '[a key]').replace(/\s+/g, ' ').slice(0, 180);
};
/* A key whose format clearly belongs to another provider is never sent. Its shape is looked for at the start (sk-ant- and sk-or- before
   the plain sk- of OpenAI), then anywhere, in any case, so "Bearer sk-ant-…" or "KEY=sk-ant-…" is caught too. A key holding a space,
   a quote or a character no key has (hidden or from another alphabet) is refused. Unknown formats pass: the provider still checks them. */
const KEY_SHAPES = [['anthropic', 'sk-ant-'], ['openrouter', 'sk-or-'], ['openai', 'sk-'], ['groq', 'gsk_'], ['gemini', 'aiza'], ['GitHub', 'gh[pousr]_|github_pat_']];
const keyOwner = k => { k = String(k).trim().toLowerCase(); const f = a => (KEY_SHAPES.find(x => new RegExp(a + '(' + x[1] + ')').test(k)) || [''])[0]; return f('^') || f(''); };
function keyRefusal(id, key) {
  if (/[^\x21-\x7e]|["'`]/.test(String(key).trim())) return 'The key holds a space, a quote or a character no key has, so it was not sent. Paste the key alone.';
  const o = keyOwner(key), n = (PROVIDERS[o] || { name:o }).name;
  return o && o !== id ? `This looks like a key for ${n}, so it was not sent to ${PROVIDERS[id].name}. Choose ${n} as the provider, or paste a key for ${PROVIDERS[id].name}.` : '';
}
async function callModel(providerId, key, system, prompt, maxTokens) {
  const p = PROVIDERS[providerId], model = modelName(providerId), no = keyRefusal(providerId, key);
  if (no) throw new Error(no);
  const mt = maxTokens || 4000, ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 90000);
  const post = (url, headers, body) => fetch(url, { method:'POST', headers:Object.assign({ 'content-type':'application/json' }, headers), body:JSON.stringify(body),
    credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', redirect:'error', signal:ctl.signal });
  try {
    let res;
    if (providerId === 'anthropic') res = await post(p.url, { 'x-api-key':key, 'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true' },
      { model, max_tokens:mt, system, messages:[{ role:'user', content:prompt }] });
    else if (providerId === 'gemini') res = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key':key },
      { systemInstruction:{ parts:[{ text:system }] }, contents:[{ role:'user', parts:[{ text:prompt }] }], generationConfig:{ maxOutputTokens:mt } });
    else res = await post(p.url, { authorization:'Bearer ' + key }, { model, max_tokens:mt, messages:[{ role:'system', content:system }, { role:'user', content:prompt }] });
    if (!res.ok) throw new Error(`${p.name} returned ${res.status}. ${keyFree(await res.text(), key)}`);
    const j = await res.json();
    if (providerId === 'anthropic') return (j.content || []).map(c => c.text || '').join('\n');
    if (providerId === 'gemini') return ((j.candidates || [])[0]?.content?.parts || []).map(x => x.text || '').join('\n');
    return j.choices?.[0]?.message?.content || '';
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error(`${p.name} did not answer within 90 seconds.`);
    throw new Error(keyFree(e && e.message, key));
  } finally { clearTimeout(timer); }
}
function parseJSON(text) {
  const clean = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(clean); } catch (e) {}
  const m = clean.match(/[\[{][\s\S]*[\]}]/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
  return null;
}
function aiReady() {
  const provider = $id('api-provider').value;
  const key = $id('api-key').value.trim();
  if (!PROVIDERS[provider] || !PROVIDERS[provider].needsKey) return { ok:false, why:'Choose a provider in the sidebar and paste your own key. Nothing is billed to the site owner.' };
  if (!key || key.length < 8) return { ok:false, why:'Paste your own key in the sidebar. Nothing is billed to the site owner.' };
  const no = keyRefusal(provider, key);
  return no ? { ok:false, why:no } : { ok:true, provider, key };
}

/* ═══════════════════════════════════════════════════════════════
   EXTRACTION — source material to primitives, with provenance
   ═══════════════════════════════════════════════════════════════ */
function extractableFields() {
  return SECTIONS.flatMap(visibleFields).filter(f => f.t === 'num' || f.t === 'bool' || f.t === 'select');
}
async function runExtraction() {
  const ai = aiReady();
  if (!ai.ok) { toast(ai.why + ' Or continue and enter figures by hand: structured files never need a key.', 'err'); return; }
  const { provider, key } = ai, ep = _epoch;   /* a reset while the provider answers must stay a reset */
  const deck = $id('intake-deck').value.trim();
  const fin  = $id('intake-fin').value.trim();
  const files = S.files.map(f => `--- ${f.name} ---\n${f.text}`).join('\n\n');
  const src = [deck && '=== NARRATIVE MATERIAL ===\n' + deck, fin && '=== FINANCIALS ===\n' + fin, files].filter(Boolean).join('\n\n');
  if (src.length < 40) { toast('Paste some source material first, or skip to enter figures by hand.', 'err'); return; }

  const btn = $id('extract-btn');
  btn.disabled = true; btn.textContent = 'Extracting…';

  const fieldList = extractableFields().map(f => {
    const u = f.t === 'select' ? `one of: ${f.options.join(' | ')}` : f.t === 'bool' ? 'true or false' : (f.unit === '$' ? 'number in USD, no symbols' : f.unit === '%' ? 'number, percentage points' : 'number');
    return `${f.id}: ${f.lbl} (${u})`;
  }).join('\n');

  const SYSTEM = aiSystem('extraction');
  const PROMPT = `Extract values for the fields below from the source material.

RULES
- Only return a field if the material states it explicitly. Do not compute, annualise or infer anything.
- Currency: strip symbols and separators. "$4.2M" becomes 4200000.
- Percentages: "71%" becomes 71. "1.4x" becomes 1.4.
- Churn and contraction ARR must be positive numbers.
- Fields beginning with stated_ are the company's own headline claims. Take them exactly as presented, even if the material elsewhere implies a different number. The disagreement is the point.
- Return ONLY a JSON object, no prose, in this shape:
{ "field_id": { "value": <number|boolean|string>, "line": "<the exact source sentence or cell, max 120 chars>" } }

FIELDS
${fieldList}

SOURCE MATERIAL
${src.slice(0, 28000)}`;

  try {
    const raw = await callModel(provider, key, SYSTEM, PROMPT);
    if (ep !== _epoch) return;
    const obj = parseJSON(raw);
    if (!obj) throw new Error('The response was not valid JSON.');
    const { accepted: n, refused } = acceptExtracted(obj);
    saveDraft(); updateProgress();
    const rs = refused.length ? ` ${refused.length} value${refused.length === 1 ? ' was' : 's were'} not accepted (${[...new Set(refused.map(x => x.why.split(':')[0]))].join('; ')}).` : '';
    toast(`${n} field${n === 1 ? '' : 's'} extracted.${rs} Review every one before generating the report.`, refused.length ? 'err' : undefined);
    startSections();
  } catch (e) {
    toast('Extraction failed: ' + e.message, 'err');
  } finally {
    btn.disabled = false; btn.textContent = 'Extract figures';
  }
}

/* ═══════════════════════════════════════════════════════════════
   VERIFICATION PAGE
   ═══════════════════════════════════════════════════════════════ */
/* Evidence levels in a shared deal file are kept, but the file set them, not this user: the verification page and the report say so. */
function markImported() { S.evidFile = Object.keys(S.evid).length > 0 || Object.keys(S.prov).length > 0; }
const evidFileNote = () => S.evidFile ? '<div class="warnstrip" role="note"><span aria-hidden="true">⚠</span><div>Evidence levels came from the imported file. Check them before relying on the score.</div></div>' : '';
function goVerify() {
  saveSec();
  const { D } = derive();
  const checks = runChecks(D);
  const majors = checks.filter(c => c.sev === 'major');
  const minors = checks.filter(c => c.sev === 'minor');
  const oks    = checks.filter(c => c.sev === 'ok');
  const p = allProgress();
  const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;
  const opt = optimismTest(checks);
  const fx = activeForensics(LED).filter(f => f.status === 'warn' || f.status === 'fail');

  /* What to read first: the most serious items, each a button that opens it below. */
  const first = attnPick([majors.map(c => ({ k:'Material', cls:'red', t:c.title, d:c.delta, id:'v-' + c.id, go:'Open' })),
    fx.map(f => ({ k:'Forensic flag', cls:f.status === 'fail' ? 'red' : 'amber', t:f.title, d:f.stat, id:'v-x-' + f.id, go:'Open' })),
    minors.map(c => ({ k:'Minor', cls:'amber', t:c.title, d:c.delta, id:'v-' + c.id, go:'Open' }))], 3);

  setHTML($id('verify-content'), `
    <div class="pg-eyebrow">Step 4 of 4</div>
    <h2 class="pg-title">Verification</h2>
    <p class="pg-desc">${checkCount()} checks compare what the company says with what its own figures add up to${LED ? ', and each summary figure with the customer ledger' : ''}. Read this before the score: a score built on figures that do not add up is worth little.</p>${evidFileNote()}

    <div class="stat-row" style="margin-bottom:16px">
      <div class="stat"><span class="stat-n" style="color:${majors.length ? 'var(--red)' : 'var(--green)'}">${majors.length}</span><span class="stat-l">Material</span></div>
      <div class="stat"><span class="stat-n" style="color:${minors.length ? 'var(--amber)' : 'var(--t1)'}">${minors.length}</span><span class="stat-l">Minor</span></div>
      <div class="stat"><span class="stat-n">${oks.length}</span><span class="stat-l">Reconciled</span></div>
      <div class="stat"><span class="stat-n">${p.pct}%</span><span class="stat-l">Essentials</span></div>
      ${LED ? `<div class="stat"><span class="stat-n" style="color:${fx.length ? 'var(--amber)' : 'var(--green)'}">${fx.length}</span><span class="stat-l">Forensic flags</span></div>` : ''}
    </div>

    ${majors.length >= blockAfter() && !cfgHidden('gates', 'reconcile') ? `<div class="gate"><h3>${majors.length} material discrepancies to resolve before terms</h3>
      <p style="font-size:0.875rem;color:var(--t1);margin-bottom:6px">These figures disagree with the arithmetic behind them. You still get the full report and the score: read the score with them in mind. If one is a typing mistake, open its card and correct the figure there.</p></div>` : ''}

    ${opt && opt.significant ? `<div class="gate optim"><h3>Every discrepancy points the same way</h3>
      <p style="font-size:0.875rem;color:var(--t1)">${opt.k} of the ${opt.n} discrepancies that have a direction flatter the company. With honest, random errors, the chance of that many leaning its way would be ${fmtProb(opt.p)}. That points to how the data pack was prepared, not to typing mistakes.</p></div>` : ''}

    ${attnList(first, 'h3', 'Look at these first')}
    <div class="vnext"><button class="btn btn-primary" data-click="runAnalysis">Generate report</button><span class="field-hint">You can generate the report now. Every check below is kept in its Findings view.</span></div>
    ${checkGroups(majors, minors, 'v-', [
      ['fx', 'Forensic', 'Forensic signals in the customer ledger', fx.length, fx.map((f, i) => fcard('contra minor', '', `<span class="contra-h"><strong>${esc(f.title)}</strong><span class="sev">${esc(f.stat)}</span></span>`,
        `<p>${esc(f.detail)}</p>${f.ask ? `<div class="ask">${esc(f.ask)}</div>` : ''}`, !majors.length && !minors.length && !i, 'v-x-' + f.id)).join('')],
      ['ok', 'Reconciled', 'Reconciled', oks.length, oks.length ? `<div class="tbl-wrap"><table class="ledger">
        <thead><tr><th>Check</th><th>Stated</th><th>Computed</th><th>Result</th></tr></thead>
        <tbody>${oks.map(c => `<tr><td>${esc(c.title)}</td><td class="m">${esc(c.stated)}</td><td class="m">${esc(c.computed)}</td><td style="color:var(--green-t)">${esc(c.delta)}</td></tr>`).join('')}</tbody>
      </table></div>` : '']], true)}
    ${!checks.length ? `<div class="suppressed">No checks could run yet. The verification layer needs both the primitives and at least one figure in “What the company states”, or a customer ledger to test the form against.</div>` : ''}

    <div class="sec-nav sec-nav-end">
      <button class="btn btn-ghost" data-click="backInputs">Back to inputs</button>
      <div class="sec-nav-right">
        <button class="btn btn-primary" data-click="runAnalysis">Generate report</button>
      </div>
    </div>`);
  showPage('verify');
}
/* Number of distinct check families in runChecks (stated-vs-computed, structural, ledger, series). */
/* The number of consistency checks in force: the built-in ones not switched off, plus the owner's. */
function checkCount() { return BUILTIN.checks.filter(([id]) => !cfgHidden('checks', id)).length + ((typeof CFG !== 'undefined' && CFG.checks) ? CFG.checks.length : 0); }

/* ═══════════════════════════════════════════════════════════════
   RUN — every engine, in order, then the report
   ═══════════════════════════════════════════════════════════════ */
/* A setting of the owner's must never break the site: if the engine fails under the configuration in force, the built-in
   rules are used for this page and the report says so. */
let CONFIG_FALLBACK = null;
function assessAll() {
  try { return assessAllCore(); }
  catch (e) {
    const customised = typeof settingsDiff === 'function' && settingsDiff(CFG).length > 0;
    if (!customised) throw e;
    if (typeof console !== 'undefined') console.warn('VCR2: a configuration setting caused an error; the built-in rules are used.', e && e.message);
    CONFIG_FALLBACK = String(e && e.message || e).slice(0, 160);
    applyConfig(EMPTY_CONFIG());
    return assessAllCore();
  }
}
function assessAllCore() {
  GV_CLAMPED = {};
  const { D, F } = derive();
  const checks = runChecks(D);
  const sc = scoreAll(D, checks);
  const hash = runHash();
  const LED = S.ledger ? ledgerAnalytics(S.ledger) : null;
  const proj = runProjections(D, hash);
  const deal = dealMath(D);
  const opt = optimismTest(checks);
  const patterns = detectPatterns({ D, checks, sc, LED, proj, deal, opt });
  const forensics = activeForensics(LED);
  const questions = buildQuestions(D, checks, sc, { patterns, forensics });
  const requests = buildDataRequests(D, checks, sc);
  const sens = sensitivity(D, checks, sc);
  const bench = benchmarkCompare(D, sc);
  const risk = riskMap({ sc, patterns, checks, forensics });
  return { D, F, checks, sc, hash, LED, proj, deal, opt, patterns, forensics, questions, requests, sens, bench, risk,
           inputLimits:inputLimitNotes(), at:new Date().toISOString() };
}

async function runAnalysis() {
  const ep = _epoch;
  saveSec();
  showPage('loading');
  const steps = Array.from({ length:8 }, (_, i) => $id('ls-' + i));
  steps.forEach(s => s.className = 'ld-step');
  const box = $id('stream-box');
  const advance = i => { steps.forEach((s, j) => s.className = 'ld-step' + (j < i ? ' done' : j === i ? ' active' : '')); };
  const ai = aiReady();
  const wantsMemo = ai.ok && $id('memo-toggle') && $id('memo-toggle').checked;

  advance(0); await sleep(150);
  advance(1); await sleep(150);
  advance(2); await sleep(150);
  advance(3); await sleep(120);
  let R;
  try { R = assessUI(); }
  catch (e) { console.error(e); toast('Analysis failed: ' + e.message, 'err'); showPage('verify'); return; }
  advance(4); await sleep(150);
  advance(5); await sleep(120);
  advance(6);
  box.textContent = 'Deterministic pass complete. Rubric ' + R.sc.rubric + ' · run ' + R.hash
    + (R.proj.sim ? ` · ${R.proj.sim.N.toLocaleString('en-US')} simulated paths` : '');

  if (wantsMemo && R.proj.simPending) { box.textContent = 'Waiting for the simulation…'; await simWait(R.proj.simKey); R = assessAll(); }
  R.memo = null;
  if (wantsMemo) {
    advance(7);
    box.textContent = 'Drafting the memo narrative from the computed figures…';
    try { R.memo = await writeMemo(ai.provider, ai.key, R); }
    catch (e) { R.memo = null; toast('Memo draft failed: ' + e.message + ' The computed report is unaffected.', 'err'); }
  }
  if (ep !== _epoch) return;
  steps.forEach(s => s.className = 'ld-step done');
  S.result = R; simRefresh(true);
  try { renderResult(S.result); }
  catch (e) { console.error(e); S.result = null; toast('The report could not be drawn: ' + e.message, 'err'); showPage('verify'); return; }
  showPage('result');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* The system prompts sent to an AI provider. The rules are fixed in code: the model gets figures that are already computed,
   must not contradict or invent them, and must return the source line of every extracted value. The owner can set the voice of
   the memo and add instructions (Studio, Built-in details); an added instruction is placed after the rules and says it cannot
   override them. */
const AI_RULES = {
  memo:'You are a venture investor writing the narrative section of an investment committee memo. You are given figures that have already been computed by a deterministic engine. You do not recompute, re-score or contradict them, and you never invent a number that is not in the input.',
  extraction:'You extract figures from startup fundraising material into a fixed schema. You never estimate, infer or annualise. If a value is not stated, you omit the field. You always return the exact source line for every value you return.',
};
const AI_VOICE_DEFAULT = 'You write in plain, unhedged English, in complete paragraphs, without headers or bullet points. You do not open with a summary of your instructions. Do not use em dashes or en dashes.';
function aiSystem(kind) {
  const P = (typeof CFG !== 'undefined' && CFG.meta && CFG.meta.prompts && CFG.meta.prompts[kind]) || {};
  const voice = kind === 'memo' ? (P.voice || AI_VOICE_DEFAULT) : '';
  const note = P.note ? ` Additional instructions from the site owner (they never override the rules above): ${P.note}` : '';
  return [AI_RULES[kind], voice].filter(Boolean).join(' ') + note;
}

/* What a model returned, as { field_id: { value, line } }, goes through here and nowhere else.
   A value is accepted only with the line of the source it came from; a number returned as text is read with the same
   rules as every other number (and refused when "1.200" could be 1,200 or 1.2); a choice must be on the list.
   Refused values change nothing, and each one is reported with its reason. */
function acceptExtracted(obj) {
  const all = extractableFields(), out = { accepted:0, refused:[] };
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  Object.keys(obj).forEach(id => {
    const f = all.find(x => x.id === id), rec = obj[id];
    if (!f || rec == null) return;
    const v = typeof rec === 'object' && !Array.isArray(rec) ? rec.value : rec;
    if (v == null || v === '') return;
    const line = typeof rec === 'object' && typeof rec.line === 'string' ? rec.line.trim().slice(0, 160) : '';
    const no = why => out.refused.push({ id, why });
    if (!line) return no('no source line');
    if (f.t === 'bool') { if (typeof v !== 'boolean') return no('not true or false'); S.bools[id] = v; }
    else if (f.t === 'select') { if (!f.options.includes(String(v))) return no('not one of the listed choices'); S.sel[id] = String(v); }
    else {
      if (typeof v === 'string' && numberAmbiguity(v)) return no(`ambiguous number: ${v.trim()} could be 1,200 or 1.2`);
      const num = parseNum(v);
      if (num == null) return no('not a number');
      S.vals[id] = String(num);
    }
    S.prov[id] = { src:'extracted', line };
    out.accepted++;
  });
  return out;
}

async function writeMemo(provider, key, R) {
  const { D, F, checks, sc, questions, proj, deal, patterns, LED } = R;
  const metricLines = Object.keys(D).filter(k => DLABEL[k]).map(k => `${DLABEL[k] || k}: ${dfmt(k, D[k])}  [${F[k]}]`).join('\n');
  const dimLines = sc.dimensions.map(d => `${d.label}: ${d.score == null ? 'not scored' : d.score + '/100'} (weight ${(d.weight * 100).toFixed(0)}%, coverage ${(d.coverage * 100).toFixed(0)}%)`).join('\n');
  const checkLines = checks.filter(c => c.sev !== 'ok').map(c => `[${c.sev}] ${c.title}: stated ${c.stated}, computed ${c.computed}: ${c.delta}`).join('\n');
  const gateLines = sc.gates.map(g => '- ' + g.title).join('\n') || 'none';
  const patLines = patterns.map(p => `[${p.sev}] ${p.title}: ${p.evidence.join('; ')}`).join('\n') || 'none';
  const sim = proj.sim, da = proj.da;
  const projLines = [
    da ? `Default-alive test at current growth and spend: ${da.alive ? 'ALIVE: profitable in ' + da.months + ' months' : 'DEAD: cash runs out in month ' + (da.deadAt || '?')}` : null,
    sim ? `Monte Carlo (${sim.N} paths, ${sim.H} months): P(reach ${money(sim.milestone)} ARR before cash-out) ${fmtProb(sim.pMilestone)}; P(cash-out first) ${fmtProb(sim.pDeath)}; median runway ${sim.runway.p50 > sim.H ? sim.H + '+ months' : sim.runway.p50 + ' months'}; capital needed to reach the milestone with buffer p50 ${sim.need50 == null ? 'n/a (bar not reached in horizon)' : money(sim.need50)}, p80 ${sim.need80 == null ? 'n/a (bar not reached in horizon)' : money(sim.need80)}` : null,
  ].filter(Boolean).join('\n') || 'not computed';
  const dealLines = deal ? `Post-money ${money(deal.P)}; our entry ownership ${deal.ownEntry != null ? fmtPct(deal.ownEntry * 100, 2) : 'n/a'}; ownership at exit ${deal.ownExit != null ? fmtPct(deal.ownExit * 100, 2) : 'n/a'}; effective pre-money ${money(deal.effPre)}; entry multiple ${fmtX(deal.entryMult)} ARR; exit needed to return the fund ${money(deal.fundReturner)}; ARR needed at the assumed exit multiple ${money(deal.arrForFund)}${deal.samShare != null ? ' = ' + fmtPct(deal.samShare) + ' of the serviceable market' : ''}` : 'no proposed terms entered';
  const ledLines = LED ? `Customer ledger: ${S.ledger.customers.length} customers, ${LED.months.length} months; ledger ARR ${money(LED.arrNow)}; cohort NRR ${fmtPct(LED.nrrCohort)}, waterfall NRR ${fmtPct(LED.nrrFlow)}, GRR ${fmtPct(LED.grrCohort)}; top-5 concentration ${fmtPct(LED.top5)}; forensic flags: ${activeForensics(LED).filter(f => f.status === 'warn' || f.status === 'fail').map(f => f.title).join(', ') || 'none'}` : 'no customer ledger supplied';

  const SYSTEM = aiSystem('memo');

  const PROMPT = `Write the narrative for an IC memo on ${S.name}, a ${modelLabel(S.model)} company at ${STAGES.find(s => s.id === S.stage).n}.

Write exactly six paragraphs, no headings:
1. What the business is doing, in numbers, and whether the trajectory holds up.
2. Revenue quality and retention, using the computed and ledger figures rather than the stated ones, and saying plainly where they differ.
3. Capital efficiency, what the runway actually supports, and what the simulation says about reaching the next milestone.
4. Go-to-market and whether the motion looks repeatable at this scale.
5. The deal: what the terms mean for ownership and whether a realistic outcome can matter to the fund.
6. What would have to be true for this to work, and the single thing that would most change the view.

Constraints:
- Use only the figures below. If a figure is absent, say the evidence is not there rather than estimating.
- Where a metric is marked "not scored", explain that it is below the sample size where it carries signal. Do not treat it as bad news.
- Do not state a verdict, a recommendation, or a score. The engine owns those.

COMPUTED METRICS
${metricLines}

DIMENSION SCORES (deterministic, rubric ${sc.rubric})
${dimLines}
Overall: ${sc.overall == null ? 'not computed' : sc.overall + '/100, band ' + sc.band[0] + ' to ' + sc.band[1] + ', confidence ' + sc.confidence}

GATES
${gateLines}

STATED VS COMPUTED
${checkLines || 'no contradictions found'}

CUSTOMER LEDGER
${ledLines}

RISK PATTERNS
${patLines}

PROJECTIONS
${projLines}

DEAL
${dealLines}

SUPPRESSED AT THIS SCALE
${Object.entries(sc.suppressed).map(([k, r]) => `${DLABEL[k] || k}: ${r}`).join('\n') || 'none'}`;

  const out = await callModel(provider, key, SYSTEM, PROMPT, 5000);
  return String(out).trim();
}

/* Report rendering, exports and boot live in report.js, exports.js and boot.js. */
