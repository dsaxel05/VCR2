/* ═══════════════════════════════════════════════════════════════
   REPORT, IN PICTURES — the gap chart, the picture on each card of the overview, and the walkthrough (the report told in a few
   full screens). Every figure comes from the run (R): nothing is computed here that the sections do not already show.
   ═══════════════════════════════════════════════════════════════ */
const GAP_NAME = { stated_arr:'ARR', ledger_arr_now:'ARR against the ledger', stated_customers:'Customers' };
const _gapNum = c => c && c.sev !== 'ok' && typeof c.rawStated === 'number' && typeof c.rawComputed === 'number' && isFinite(c.rawStated) && isFinite(c.rawComputed);
/* The discrepancies that have two figures, the serious ones first, then the widest. */
function gapRows(checks) {
  return checks.filter(_gapNum).map(c => ({ c, rel:Math.abs(c.rawStated - c.rawComputed) / Math.max(Math.abs(c.rawComputed), 1e-9), up:c.flatter !== false }))
    .sort((a, b) => (a.c.sev === 'major' ? 0 : 1) - (b.c.sev === 'major' ? 0 : 1) || b.rel - a.rel);
}
/* One axis for figures in different units: the rebuilt figure always sits on the same line, and the claim is drawn as far from
   it as the gap is wide (as a share of the rebuilt figure; past 100 % the line is cut), to the right when it flatters the company. */
function gapChart(checks, n, plain) {
  const all = gapRows(checks), rows = all.slice(0, n); if (!rows.length) return '';
  const Z = 24, row = r => {
    const w = Math.min(1, r.rel) * (r.up ? 72 : 20), x = r.up ? Z + w : Z - w, tag = plain ? 'div' : 'button';
    return `<${tag} class="gap-row"${plain ? '' : ` type="button" data-click="fJump" data-a="findings" data-b="f-${esc(r.c.id)}"`} data-tip="${tipAttr(`<b>${esc(r.c.title)}</b><br>Claimed ${esc(r.c.stated)}<br>Rebuilt ${esc(r.c.computed)}<br>${esc(r.c.delta)}`)}">
      <span class="gap-l">${esc(GAP_NAME[r.c.id] || r.c.title)}</span>
      <span class="gap-track" aria-hidden="true"><i class="gap-line${r.up ? '' : ' against'}" style="left:${Math.min(x, Z).toFixed(1)}%;width:${w.toFixed(1)}%"></i>${r.rel > 1 && r.up ? `<i class="gap-cut" style="left:${x.toFixed(1)}%"></i>` : ''}<i class="gap-true" style="left:${Z}%"></i><i class="gap-said" style="left:${x.toFixed(1)}%"></i></span>
      <span class="gap-v"><b class="s"><span class="sr-only">claimed </span>${esc(r.c.stated)}</b><b class="c"><span class="sr-only">rebuilt </span>${esc(r.c.computed)}</b></span></${tag}>`;
  };
  return `<div class="gap"><div class="gap-axis" aria-hidden="true"><span></span><div><span class="a0">rebuilt from its data</span><span class="a1">flatters the company ›</span></div><span></span></div>${rows.map(row).join('')}</div>`;
}
const gapKey = () => '<div class="gap-key"><span><i></i>What the company says</span><span><i class="k2"></i>What its own numbers give</span></div>';

/* small pictures */
function sparkline(values, label) {
  const v = values.filter(x => x != null && isFinite(x)); if (v.length < 3) return '';
  const hi = Math.max(...v), lo = Math.min(0, ...v), X = i => (i / (v.length - 1) * 300).toFixed(1), Y = x => (80 - (x - lo) / (hi - lo || 1) * 74).toFixed(1);
  const l = 'M' + v.map((x, i) => `${X(i)},${Y(x)}`).join('L');
  return `<svg class="spark" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><path class="a" d="${l}L300,84L0,84Z"/><path class="l" d="${l}"/></svg>`;
}
const meter = (l, v, share, cls) => `<div class="mt"><div class="mt-h"><span>${esc(l)}</span><b>${esc(v)}</b></div><div class="mt-t" aria-hidden="true"><i class="${cls || ''}" style="width:${clamp(share * 100, 0, 100).toFixed(1)}%"></i></div></div>`;
function runwayPic(R) {
  const { D, proj } = R, sim = proj && proj.sim; if (D.runway == null) return '';
  const cap = 36, bar = (activeThresholds().runway || {})[stageKey()], good = bar ? bar[2] : 18, cls = D.runway >= good ? '' : bar && D.runway < bar[1] ? 'gap' : 'warn';
  return `<div class="mt"><div class="mt-t" aria-hidden="true"><i class="${cls}" style="width:${clamp(D.runway / cap * 100, 1, 100).toFixed(1)}%"></i></div><div class="mt-s" aria-hidden="true"><span style="left:0">now</span><span style="left:33.3%">12 months</span><span style="left:66.6%">24</span><span style="left:100%">36</span></div></div>`
    + (sim && sim.milestone ? meter(`Chance of reaching ${money(sim.milestone)} ARR first`, fmtProb(sim.pMilestone), sim.pMilestone, sim.pMilestone < .2 ? 'gap' : sim.pMilestone < .5 ? 'warn' : '') : '');
}
function pricePic(R) {
  const X = R.deal, Rt = X && X.returns; if (!X || !X.P) return '';
  const vc = Rt && !Rt.missing ? Rt.justifiedPost : null, fc = Rt && !Rt.missing ? Rt.fcPost : null, m = Math.max(X.P, vc || 0, fc || 0);
  return meter('Asked, post-money', money(X.P), X.P / m, 'claim') + (vc != null ? meter(`Supported by a ${fmtPct(Rt.r, 0)} target return`, money(vc), vc / m) : '') + (fc != null ? meter('Supported, weighted by probability', money(fc), fc / m) : '');
}
const riskPic = R => `<div class="rkm">${riskGroups(R).map(g => `<div class="${g.red ? 'red' : g.amber ? 'amber' : ''}"><b>${g.red + g.amber || '✓'}</b>${esc(g.label)}</div>`).join('')}</div>`;
const revValues = R => R.LED ? R.LED.mrr.map(v => v * 12) : S.series ? S.series.revenue : [];
const okMark = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M15 25l6.5 6.5L34 18"/></svg>';
function figuresPic(R, n, plain) {
  const g = gapRows(R.checks), oks = R.checks.filter(c => c.sev === 'ok').length;
  if (g.length) return `${gapKey()}<div style="height:12px"></div>${gapChart(R.checks, n, plain)}${g.length > n && !plain ? `<p class="gap-more">and ${g.length - n} more in Findings</p>` : ''}`;
  if (!R.checks.length) return '';
  if (oks === R.checks.length) return `<div class="allok">${okMark}<p>${oks} check${oks === 1 ? '' : 's'} run, and the figures agree each time: what the company says is what its own numbers give.</p></div>`;
  return '';
}
/* Material points that are not a figure against the company's own numbers: a definition, and invoices paid late. */
const NOT_A_MISMATCH = new Set(['arr_basis', 'ar', 'services', 'deferred']);
/* The report in one sentence, under the company's name. */
function verdictLine(R) {
  const real = R.checks.filter(c => !NOT_A_MISMATCH.has(c.id)), maj = real.filter(c => c.sev === 'major').length, min = R.checks.filter(c => c.sev !== 'ok').length, X = R.deal, Rt = X && X.returns;
  const a = maj ? `${maj} figure${maj === 1 ? ' does' : 's do'} not match the company’s own numbers` : min ? `The figures ${real.some(c => c.sev === 'minor') ? 'broadly agree' : 'agree'}, with ${min} point${min === 1 ? '' : 's'} to explain` : real.length ? 'Every figure that could be checked adds up' : 'There is nothing stated to check yet';
  const b = Rt && !Rt.missing && Rt.priceVsVc != null ? (Rt.priceVsVc < -.1 ? (maj || min ? ', and the price asks for more than the returns case supports' : ', but the price asks for more than the returns case supports') : ', and the price is within reach of the target return') : '';
  return a + b + '.';
}

/* ── the walkthrough ── */
let _pm = 0;
function pmSlides(R) {
  const { D, sc, LED, proj, deal:X, patterns, questions } = R, rows = {}; glanceRows(R).forEach(r => { rows[r.tab] = r; });
  const sim = proj && proj.sim, out = [], put = (h, sub, body) => out.push({ h, sub, body });
  put(S.name || 'The company', verdictLine(R), `<div class="pm-score"><div class="n" style="color:${sColor(sc.overall)}">${sc.overall == null ? 'n/a' : sc.overall}</div><div class="pm-dims">${sc.dimensions.filter(d => d.score != null).map(d => `<div class="mt"><span>${esc(dimShort(d.id))}</span><div class="mt-t" aria-hidden="true"><i class="${d.score < sx('displayMixed') ? 'gap' : d.score < sx('displayStrong') ? 'warn' : ''}" style="width:${d.score}%"></i></div><b>${d.score}</b></div>`).join('')}</div></div>
    <p class="res-run" style="margin-top:22px">Score out of 100, likely between ${sc.band[0]} and ${sc.band[1]}, ${esc(sc.confidence.toLowerCase())} confidence.</p>`);
  if (R.checks.length) put('Do the numbers add up?', rows.findings.sub ? `${rows.findings.fig}. ${rows.findings.sub}.` : rows.findings.fig + '.', figuresPic(R, 6, true));
  if (LED || S.series) put('How solid is the revenue?', rows.revenue.fig + '.', LED ? chartLine(LED.months.map(m => monthLabel(m)), LED.mrr.map(v => v * 12), { label:'ARR by month', color:'var(--proof)', h:240 }) : chartLine(S.series.months.map(m => monthLabel(m)), S.series.revenue, { label:'Monthly revenue', color:'var(--proof)', h:240 }));
  if (D.runway != null) put('How long does the cash last?', [rows.runway.fig, rows.runway.sub].filter(Boolean).join('. ') + '.', sim ? chartFan(sim.fan, 'c', { ref:0, refLabel:'no cash left', color:'var(--c-cash)', label:'Simulated cash, no new money' }) : runwayPic(R));
  if (X) put('Is the price right?', [rows.deal.fig, rows.deal.sub].filter(Boolean).join('; ') + '.', pricePic(R));
  const reds = patterns.filter(p => p.sev === 'red'), top = reds.concat(patterns.filter(p => p.sev === 'amber')).slice(0, 5), gr = patterns.filter(p => p.sev === 'green').slice(0, 5);
  if (top.length) put('What could go wrong?', rows.risks.fig + '.', `<ul class="pm-list">${top.map(p => `<li>${esc(p.title)}<span>${esc(p.evidence.join(', '))}</span></li>`).join('')}</ul>`);
  else if (gr.length) put('What speaks for it?', rows.risks.fig + '.', `<ul class="pm-list">${gr.map(p => `<li>${esc(p.title)}<span>${esc(p.evidence.join(', '))}</span></li>`).join('')}</ul>`);
  if (questions.length) put('What to ask on the next call', sc.gates.length ? `Settle before terms: ${sc.gates.map(g => g.title).join('; ')}.` : 'In order of what would change the decision most.', `<ol class="pm-list">${questions.filter(q => !/^Gate/.test(q.tag)).slice(0, 5).map(q => `<li>${esc(q.text)}</li>`).join('')}</ol>`);
  return out;
}
function presentOpen() {
  const R = S.result; if (!R) return;
  let d = $id('pm'); if (!d) { d = document.createElement('dialog'); d.id = 'pm'; d.className = 'pm'; d.setAttribute('aria-label', 'Report walkthrough'); document.body.appendChild(d);
    d.addEventListener('keydown', e => { const k = { ArrowRight:1, PageDown:1, ArrowLeft:-1, PageUp:-1 }[e.key]; if (k) { e.preventDefault(); presentGo(_pm + k); } }); }
  _pm = 0; presentDraw(); if (d.showModal && !d.open) d.showModal();
  const b = d.querySelector('.pm-body'); if (b) b.focus();
}
function presentDraw() {
  const d = $id('pm'), s = pmSlides(S.result), x = s[_pm] || s[0]; if (!d) return;
  setHTML(d, `<div class="pm-top"><span>${esc(S.name || '')}</span><button type="button" class="btn btn-sm" data-click="presentClose">Close</button></div>
    <div class="pm-body" tabindex="0" role="group" aria-labelledby="pm-h"><div class="pm-in"><h2 id="pm-h">${esc(x.h)}</h2><p class="pm-sub">${esc(x.sub)}</p>${x.body}</div></div>
    <div class="pm-bot"><button type="button" class="btn" data-click="presentGo" data-a="#${_pm - 1}"${_pm ? '' : ' disabled'}>Back</button><div class="pm-dots">${s.map((y, i) => `<button type="button" aria-label="${esc(y.h)}" aria-current="${i === _pm}" data-click="presentGo" data-a="#${i}"></button>`).join('')}</div>
      ${_pm < s.length - 1 ? `<button type="button" class="btn btn-primary" data-click="presentGo" data-a="#${_pm + 1}">Next</button>` : '<button type="button" class="btn btn-primary" data-click="presentClose">Open the report</button>'}</div>`);
}
function presentGo(i) { const n = pmSlides(S.result).length; if (i < 0 || i >= n) return; _pm = i; presentDraw(); const b = document.querySelector('#pm .pm-body'); if (b) b.focus(); }
function presentClose() { const d = $id('pm'); if (d && d.open) d.close(); }
