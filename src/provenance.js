
/* ═══════════════════════════════════════════════════════════════
   WHERE THE DEFAULT BARS COME FROM
   Every default range in RUBRIC.thresholds is a calibration: VCR2's own judgement of what is poor, acceptable,
   good and excellent for a venture-backed company at a stage. Where a public survey measures the same thing,
   its figure is listed here as a reference point with its source, edition date and population, and the report
   shows what score that reference value earns with the bars in force. Only figures read on the primary source
   on 2026-10-04 or 2026-12-27 are listed; when the page gives no date, that is said instead of a guess. A page that does not contain the figure any more is removed, not kept as "unconfirmed".
   The owner can add his own source or reason to any bar in the Studio (Healthy ranges → Change).
   ═══════════════════════════════════════════════════════════════ */
const SRC = {
  saascap_ret:  { src:'SaaS Capital, B2B SaaS retention benchmarks (Research Brief 32)', asOf:'2025-09', pop:'1,000+ private B2B SaaS companies, mixed funding, Q1 2025 survey on calendar 2024 (the by-ACV figures exclude companies under $1M ARR)', status:'VERIFIED',
                  url:'https://www.saas-capital.com/wp-content/uploads/2025/09/RB32WS1-2025-B2B-SaaS-Retention-Benchmarks.pdf' },
  highalpha:    { src:'High Alpha, 2025 SaaS Benchmarks Report', asOf:'2025-11', pop:'800+ respondents (founder-heavy), funding mix not disclosed, Q2 2025', status:'VERIFIED',
                  url:'https://2994607.fs1.hubspotusercontent-na1.net/hubfs/2994607/2025%20SaaS%20Benchmarks%20Report.pdf' },
  benchmarkit:  { src:'Benchmarkit, 2026 SaaS & AI-Native Metrics Benchmarks', asOf:'2026-06', pop:'342 B2B SaaS and AI-native companies, calendar 2025, funding mix not disclosed', status:'VERIFIED',
                  url:'https://www.benchmarkit.ai/_files/ugd/2a084b_f19d7f96a9e24aba9202e01224d0dbcc.pdf' },
  saascap_gr:   { src:'SaaS Capital, 2026 private B2B SaaS growth benchmarks', asOf:'2026, no month on the page', pop:'1,000+ private B2B SaaS companies, mixed funding, calendar 2025', status:'VERIFIED',
                  url:'https://www.saas-capital.com/research/private-saas-company-growth-rate-benchmarks/' },
  bessemer23:   { src:'Bessemer Venture Partners, State of the Cloud 2023', asOf:'2023-04', pop:'targets for a typical Series B or C enterprise software company (not medians)', status:'VERIFIED',
                  url:'https://www.bvp.com/atlas/state-of-the-cloud-2023' },
  iconiq_ai:    { src:'ICONIQ, 2026 State of AI: The Builder’s Economy', asOf:'2026-07', pop:'287 companies building AI products (AI-native included), Q2 2026 survey; an average, not a median', status:'VERIFIED',
                  url:'https://www.iconiq.com/growth/reports/state-of-ai-2026' },
  bessemer_ai:  { src:'Bessemer Venture Partners, State of AI 2025', asOf:'2025-08', pop:'20 AI startups from its portfolio and beyond (split not disclosed)', status:'VERIFIED',
                  url:'https://www.bvp.com/atlas/the-state-of-ai-2025' },
  highalpha26:  { src:'High Alpha and Visible, 2026 Startup Benchmarks Report', asOf:'2026, no month on the page', pop:'500+ survey respondents, mostly founders and mostly US; “AI-era” means founded after 2021', status:'VERIFIED',
                  url:'https://visible.vc/startup-benchmarks/' },
  highalpha_fte:{ src:'High Alpha, ARR per employee by ARR band (from its 2025 report)', asOf:'2026-03', pop:'800+ founders and operators', status:'VERIFIED',
                  url:'https://www.highalpha.com/blog/is-your-team-overstaffed-for-the-ai-era-b2b-saas-company-benchmarks' },
  benchmarkit_w:{ src:'Benchmarkit, 2026 SaaS & AI-Native Metrics (web summary)', asOf:'2026, no month on the page', pop:'B2B SaaS and AI-native companies, calendar 2025', status:'VERIFIED',
                  url:'https://www.benchmarkit.ai/2026-saas-ai-native-metrics' },
  sacks:        { src:'David Sacks, “The SaaS Metrics That Matter” (Craft Ventures)', asOf:'2021-10', pop:'one investor’s rule of thumb for fast-growing SaaS, not a statistic', status:'VERIFIED',
                  url:'https://sacks.substack.com/p/the-saas-metrics-that-matter' },
  cooley:       { src:'Cooley, Q3 2026 Venture Financing Report', asOf:'Q3 2026', pop:'162 financings handled by Cooley (law-firm sample)', status:'VERIFIED',
                  url:'https://www.cooleygo.com/data/' },
};
/* val = the number that scores through the bars (so the report can say what score it earns). */
const PROVENANCE = {
  nrr: { refs:[ { s:'saascap_ret', text:'median NRR 101%', val:101 }, { s:'highalpha', text:'median NRR 100% (<$1M ARR), 104% ($1 to 5M), 103% ($5 to 20M); top quartile 110 to 116%', val:104 },
                { s:'benchmarkit', text:'median NRR 102%, bottom quartile 92%, top quartile 108 to 110% (the report gives both)', val:102 }, { s:'highalpha26', text:'median NRR 112% with usage-based pricing, 103% with other pricing', val:103 }, { s:'bessemer23', text:'good / better / best: 100% / 110% / 120%+', val:110 } ] },
  grr: { refs:[ { s:'saascap_ret', text:'median GRR 91%', val:91 }, { s:'highalpha', text:'median GRR 92% (<$5M ARR), 88% ($5 to 20M)', val:92 }, { s:'benchmarkit', text:'median GRR 84%, quartiles 76% and 91%', val:84 } ] },
  growth_yoy: { refs:[ { s:'highalpha', text:'median growth 100% (<$1M ARR), 50% ($1 to 5M), 31% ($5 to 20M); top quartile 300% / 100% / 72%', val:50 },
                       { s:'highalpha26', text:'median growth at $1 to 5M ARR: 185% for AI-era startups, 32% for those founded in 2021 or before; at $5 to 20M: 250% and 30%', val:185 },
                       { s:'saascap_gr', text:'overall median growth 22%, equity-backed 25% (calendar 2025)', val:25 },
                       { s:'benchmarkit', text:'median growth 20%, top quartile 42%', val:20 } ],
               fit:'These bars are set for venture-scale outcomes: “acceptable” sits near the top quartile of the wider surveys. The 2026 data splits in two: startups founded after 2021 grow several times faster than older ones, so read this score with the company’s age in mind.' },
  gross_margin: { refs:[ { s:'benchmarkit', text:'median software gross margin 80% (total-revenue gross margin 76%)', val:80 } ],
                  fit:'The “good” bar is just below the surveyed software median (the excellent bar is above it): early-stage companies, usage-priced products and services mixes run lower.' },
  gross_margin_ai: { refs:[ { s:'iconiq_ai', text:'average gross margin on AI products 45% in 2025 (53% projected for 2026, 59% for 2027)', val:45 },
                            { s:'bessemer_ai', text:'“Shooting Star” AI companies about 60%; “Supernova” companies about 25% on average, often negative', val:60 } ] },
  cac_payback: { refs:[ { s:'benchmarkit', text:'median CAC payback 16 months', val:16 }, { s:'highalpha', text:'median payback, gross-margin adjusted: 5 / 8 / 14 / 20 / 17 months for <$1M / $1 to 5M / $5 to 20M / $20 to 50M / >$50M ARR', val:14 },
                       { s:'bessemer23', text:'good / better / best: 12 to 18 / 6 to 12 / 0 to 6 months', val:12 } ] },
  burn_multiple: { refs:[ { s:'sacks', text:'under 1× amazing, under 2× still quite good', val:2 } ] },
  rule40: { refs:[ { s:'benchmarkit_w', text:'median Rule of 40 25% (15% a year before), top quartile 43%', val:25 } ] },
  arr_per_fte: { refs:[ { s:'highalpha_fte', text:'median / top quartile: $56k / $100k under $1M ARR, $136k / $200k at $1 to 5M, $167k / $221k at $5 to 20M', val:136364 }, { s:'benchmarkit_w', text:'median $175k', val:175000 } ] },
  runway: { refs:[ { s:'bessemer23', text:'good / better / best: 12 / 18 / 24+ months', val:18 } ] },
  liq_pref: { refs:[ { s:'cooley', text:'1× preference in 97.5% of deals; non-participating in 98.1%', val:1 } ] },
};
function provenanceOf(key) {
  const p = PROVENANCE[key];
  if (!p) return { status:'CALIBRATION', refs:[], fit:null };
  return { status:'CALIBRATION', refs:p.refs.map(r => Object.assign({}, SRC[r.s], { text:r.text, val:r.val })), fit:p.fit || null };
}
/* What a reference value scores with the bars in force at this stage (owner changes are respected). */
function refScore(key, val, stage) {
  const th = activeThresholds()[key]; if (!th || val == null) return null;
  if (th.dir === 'band') return Math.round(bandedIdeal(val, th.ideal, th.hard));
  const a = th[stageKey(stage)]; if (!Array.isArray(a)) return null;
  return Math.round(bandScore(val, a, th.dir));
}
