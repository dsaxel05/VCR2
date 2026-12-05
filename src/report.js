
/* ═══════════════════════════════════════════════════════════════
   REPORT — one run, eleven views
   ═══════════════════════════════════════════════════════════════ */
let _rtab = 'overview';
/* Text-safe colours (AA in every theme). Colour is never the only signal: a word goes with it. */
const sColor = v => v == null ? 'var(--text-2)' : v >= sx('displayStrong') ? 'var(--ok-text)' : v >= sx('displayMixed') ? 'var(--warn-text)' : 'var(--risk-text)';
const sWord = v => v == null ? null : v >= sx('displayStrong') ? ['strong', 'Strong'] : v >= sx('displayMixed') ? ['mixed', 'Mixed'] : ['weak', 'Weak'];
const STATUS_ICON = { pass:'✓', info:'i', warn:'!', fail:'✕', na:'n/a' };
const STATUS_LABEL = { pass:'pass', info:'note', warn:'flag', fail:'strong flag', na:'not applicable' };
/* The report's sections in three groups, and one line on what each holds (shown at the top of the section). */
const REPORT_GROUPS = [['The summary', ['overview', 'findings', 'questions']], ['The analysis', ['revenue', 'forensics', 'runway', 'deal', 'bench', 'intel']],
  ['Reference', ['scoring', 'metrics', 'ledger', 'checklist', 'memo']]];
const REPORT_ABOUT = {
  overview:'The short version: the verdict in four lines, the key figures, where the risks sit and what to ask first.',
  findings:'Where the figures the company states disagree with what its own numbers add up to, the serious ones first.',
  revenue:'What the customer-by-customer billing shows: growth, retention by cohort, and how much rests on a few customers.',
  forensics:'The tests an auditor would run on the billing data. None proves anything alone: each shows where to look and says what it cannot tell you.',
  runway:'How long the cash lasts, and the odds of reaching the next funding milestone, from thousands of simulated paths.',
  deal:'What this round costs, who owns what afterwards, what each exit pays you, and how the terms compare with market standard.',
  intel:'Public information on the company, its competitors and comparable deals, each line with its source.',
  bench:'How this company compares with published benchmarks and with the deals in your own library.',
  scoring:'How the score was built, what pushed it up or down, and which inputs would move it most.',
  questions:'Every question for the founders, the ones that would change the decision most first.',
  metrics:'Every figure VCR2 computed, the bar it was scored against and the formula behind it.',
  ledger:'Every consistency check in one table: what was stated, what VCR2 computed, and the result.',
  checklist:'The documents and confirmations a full diligence needs, and which are still missing.',
  memo:'A written draft built from the figures in this report.',
};

function renderResult(R) {
  const { sc, questions, memo, checks, patterns } = R;
  const blocked = sc.gates.length > 0;
  const stageName = STAGES.find(s => s.id === S.stage).n, modelName = modelLabel(S.model);
  const date = new Date(R.at).toLocaleDateString('en-GB', { year:'numeric', month:'long', day:'numeric' });
  const reds = patterns.filter(p => p.sev === 'red').length;
  const fxFlags = R.forensics.filter(f => f.status === 'warn' || f.status === 'fail').length;
  const tabs = [
    ['overview', 'Overview'],
    ['findings', `Findings${R.checks.filter(c => c.sev !== 'ok').length ? ' (' + R.checks.filter(c => c.sev !== 'ok').length + ')' : ''}`],
    ['revenue', 'Revenue'],
    ['forensics', `Forensics${fxFlags ? ' (' + fxFlags + ')' : ''}`],
    ['runway', 'Runway & odds'],
    ['deal', 'Deal & returns'],
    ['intel', 'Market intel (live)'],
    ['bench', 'Benchmarks'],
    ['scoring', 'Scoring'],
    ['questions', `Questions (${questions.length})`],
    ['metrics', 'All metrics'],
    ['ledger', 'Consistency ledger'],
    ['checklist', `Diligence checklist${(() => { const c = checklistSummary(); return c.issues.length ? ' (' + c.issues.length + ' issue' + (c.issues.length === 1 ? '' : 's') + ')' : ''; })()}`],
  ];
  if (memo) tabs.push(['memo', 'Memo draft']);
  if (!tabs.some(t => t[0] === _rtab)) _rtab = 'overview';

  setHTML($id('result-content'), `${evidFileNote()}${typeof acctLedgerNote === 'function' ? acctLedgerNote() : ''}
    <div class="res-hero">
      <div>
        <div class="res-company">${esc(S.name)}</div>
        <div class="res-meta">${esc(stageName)} · ${esc(modelName)} · ${esc(date)}${S.asof ? ' · data as of ' + esc(monthLong(S.asof)) : ''}</div>
        <div class="res-meta" style="margin-top:3px">${esc(mktInfo().label)} (${esc(curSym())}) · market data ${esc(MARKET_DATA.updated)} · rubric ${esc(sc.rubric)} · run ${esc(R.hash)}${R.LED ? ' · customer ledger' : ''}${S.series ? ' · monthly financials' : ''}</div>${typeof sfReportLine === 'function' && sfReportLine() ? `<div class="res-meta">${esc(sfReportLine())}</div>` : ''}
        <div class="rule-d" aria-hidden="true"></div>
      </div>
      <div class="score-card">${bandHTML(sc)}${blocked
        ? `<div class="verdict-pill vp-avoid gate-pill">${icon('stop')}${sc.gates.length} gate${sc.gates.length === 1 ? '' : 's'} open: resolve before terms</div>` : ''}</div>
    </div>
    ${nextStepsHTML(R)}

    ${(() => {
      const MAIN = ((CFG && CFG.look && CFG.look.views) || REPORT_VIEWS_DEFAULT).filter(id => tabs.some(x => x[0] === id));
      const btn = ([id, l]) => `<button type="button" class="rtab${_rtab === id ? ' active' : ''}" role="tab" id="rt-${id}" aria-controls="rp-${id}" aria-selected="${_rtab === id}" tabindex="${_rtab === id ? 0 : -1}" data-click="rtab" data-a="${esc(id)}" data-keydown="rtabKey">${esc(l)}</button>`;
      const main = MAIN.map(id => tabs.find(x => x[0] === id)), rest = tabs.filter(x => !MAIN.includes(x[0]));
      const groups = REPORT_GROUPS.map(([g, ids]) => [g, rest.filter(x => ids.includes(x[0]))]), loose = rest.filter(x => !REPORT_GROUPS.some(g => g[1].includes(x[0])));
      if (loose.length) groups.push(['Other', loose]);
      return `<div class="rtabs rtabs-main" role="tablist" aria-label="Report sections">${main.map(btn).join('')}</div>
    ${rest.length ? `<details class="rtabs-more"${rest.some(x => x[0] === _rtab) ? ' open' : ''}><summary>More sections <span class="more-count">${rest.length}, by group</span></summary>
      <div class="rgroups">${groups.filter(g => g[1].length).map(([g, xs]) => `<div class="rgroup"><span class="rgroup-l">${esc(g)}</span><div class="rtabs" role="tablist" aria-label="${esc(g)}">${xs.map(btn).join('')}</div></div>`).join('')}</div></details>` : ''}`;
    })()}

    <div class="rpane${_rtab === 'overview' ? ' active' : ''}" id="rp-overview" role="tabpanel" aria-labelledby="rt-overview">${paneHead(tabs, 'overview')}${paneOverview(R)}</div>
    <div class="rpane${_rtab === 'findings' ? ' active' : ''}" id="rp-findings">${paneHead(tabs, 'findings')}${paneFindings(R)}</div>
    <div class="rpane${_rtab === 'revenue' ? ' active' : ''}" id="rp-revenue">${paneHead(tabs, 'revenue')}${paneRevenue(R)}</div>
    <div class="rpane${_rtab === 'forensics' ? ' active' : ''}" id="rp-forensics">${paneHead(tabs, 'forensics')}${paneForensics(R)}</div>
    <div class="rpane${_rtab === 'runway' ? ' active' : ''}" id="rp-runway">${paneHead(tabs, 'runway')}${paneRunway(R)}</div>
    <div class="rpane${_rtab === 'deal' ? ' active' : ''}" id="rp-deal">${paneHead(tabs, 'deal')}${paneDeal(R)}</div>
    <div class="rpane${_rtab === 'intel' ? ' active' : ''}" id="rp-intel" role="tabpanel" aria-labelledby="rt-intel">${paneHead(tabs, 'intel')}${paneIntel(R)}</div>
    <div class="rpane${_rtab === 'bench' ? ' active' : ''}" id="rp-bench">${paneHead(tabs, 'bench')}${marketDataHTML()}${marketRulesHTML()}${paneBench(R)}</div>
    <div class="rpane${_rtab === 'scoring' ? ' active' : ''}" id="rp-scoring">${paneHead(tabs, 'scoring')}${paneScoring(R)}</div>
    <div class="rpane${_rtab === 'questions' ? ' active' : ''}" id="rp-questions">${paneHead(tabs, 'questions')}${paneQuestions(R)}</div>
    <div class="rpane${_rtab === 'metrics' ? ' active' : ''}" id="rp-metrics">${paneHead(tabs, 'metrics')}${paneMetrics(R)}</div>
    <div class="rpane${_rtab === 'ledger' ? ' active' : ''}" id="rp-ledger">${paneHead(tabs, 'ledger')}${paneLedger(R)}</div>
    <div class="rpane${_rtab === 'checklist' ? ' active' : ''}" id="rp-checklist">${paneHead(tabs, 'checklist')}${paneChecklist()}</div>
    ${memo ? `<div class="rpane${_rtab === 'memo' ? ' active' : ''}" id="rp-memo">${paneHead(tabs, 'memo')}
      <div class="warnstrip"><span>ℹ</span><div>Drafted by a language model from the computed figures above. It did not produce and cannot change the score. Check every sentence against the metrics tab before it goes near an IC.</div></div>
      <div class="analysis-blk">${esc(memo).split(/\n\n+/).map(p => `<p style="margin-bottom:10px">${p.replace(/\n/g, '<br>')}</p>`).join('')}</div>
    </div>` : ''}

    <div class="res-nav">
      <button class="btn btn-ghost" data-click="editData">Edit inputs</button>
      <div class="res-nav-right">
        <button class="btn btn-success" data-click="printMemo">IC memo · print / PDF</button>
        <button class="btn btn-ghost" data-click="founderEmail">Founder email</button>
        <button class="btn btn-ghost" data-click="saveRunToLibrary">Save to library</button>
        <button class="btn btn-ghost" data-click="exportAssessment">Export .json</button>
        <button class="btn btn-ghost" data-click="downloadReport">Markdown</button>
        <button class="btn btn-ghost" data-click="resetApp">New assessment</button>
      </div>
    </div>
    <div class="runmeta">
      VCR2 is a workflow tool for investment professionals. It does not provide investment advice and its output is not a recommendation to buy or sell any security.
      Figures are as supplied by the user or computed from user-supplied files and are not independently verified. Default thresholds are editable calibrations, not market statistics.
      ${(R.inputLimits || []).map(x => `<br><b>${esc(x)}</b>`).join('')}
      ${customisationNote() ? `<br>${esc(customisationNote())}` : ''}${wordingNote() ? `<br>${esc(wordingNote())}` : ''}${CONFIG_FALLBACK ? `<br><b>A setting made in the Studio caused an error, so this report uses the built-in rules.</b>` : ''}
    </div>`);
  paneIndex($id('result-content'));
}
/* A wide table shows its main columns; the rest (cells marked col-d) appear on request. */
function detailBtn() { return `<p class="table-tools"><button type="button" class="btn-link detail-toggle" aria-expanded="false" data-click="toggleDetail">Show details</button></p>`; }
function toggleDetail(b) {
  const wrap = b.parentNode.nextElementSibling; if (!wrap) return;
  const on = wrap.classList.toggle('show-detail');
  b.textContent = on ? 'Hide details' : 'Show details'; b.setAttribute('aria-expanded', String(on));
}
function rtab(btn, id) {
  _rtab = id;
  document.querySelectorAll('.rtab').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); b.setAttribute('tabindex', '-1'); });
  document.querySelectorAll('.rpane').forEach(p => p.classList.remove('active'));
  btn.classList.add('active'); btn.setAttribute('aria-selected', 'true'); btn.setAttribute('tabindex', '0');
  const el = $id('rp-' + id); if (el) { el.classList.add('active'); if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block:'start' }); }
  rtabStops();
}
/* Each strip of tabs needs one tab stop: if the current view is in the other strip, the first tab of this one takes it. */
function rtabStops() {
  document.querySelectorAll('.rtabs').forEach(s => {
    if (!s.querySelector('.rtab[tabindex="0"]')) { const f = s.querySelector('.rtab'); if (f) f.setAttribute('tabindex', '0'); }
  });
}
/* Arrow keys move between report tabs (WAI-ARIA tabs pattern). */
function rtabKey(e) {
  const tabs = Array.from(document.querySelectorAll('.rtab')).filter(x => x.offsetParent !== null), i = tabs.indexOf(e.target);
  let j = null;
  if (e.key === 'ArrowRight') j = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = tabs.length - 1;
  if (j == null) return;
  e.preventDefault(); tabs[j].focus(); tabs[j].click();
}
function goTab(id) {
  const b = Array.from(document.querySelectorAll('.rtab')).find(x => x.dataset.a === id);
  if (!b) return;
  const more = b.closest('details'); if (more) more.open = true;
  rtab(b, id); b.scrollIntoView({ block:'nearest', inline:'center' });
}

function bandHTML(sc) {
  if (sc.overall == null) return `<div style="font-size:0.875rem;color:var(--t2);max-width:240px">Not enough scored inputs to produce a score.</div>`;
  /* A score that rests on a small part of the rubric is an early read: the number stays, the Strong / Mixed / Weak word does not. */
  const early = sc.coverage != null && sc.coverage * 100 < sx('earlyReadBelow');
  return `<div class="band-wrap">
    <div class="band-num" style="color:${sColor(sc.overall)}">${sc.overall}<small>/100</small><span class="band-word ${early ? 'mixed' : sWord(sc.overall)[0]}">${early ? 'Early read' : sWord(sc.overall)[1]}</span></div>
    <div class="band-rng">likely range ${sc.band[0]} to ${sc.band[1]} · ${sc.confidence} confidence<br>scoring weight covered ${Math.round(sc.coverage * 100)}% · evidence strength ${sc.evidence != null ? Math.round(sc.evidence * 100) + '%' : 'n/a'}${early ? `<br><b>Only ${Math.round(sc.coverage * 100)}% of the scoring weight is covered: take this as a first read, not a verdict.</b>` : ''}</div>
    <div class="band-track"><div class="band-fill" style="left:${sc.band[0]}%;width:${sc.band[1] - sc.band[0]}%"></div><div class="band-tick" style="left:${sc.overall}%"></div></div>
    <div class="band-scale"><span>0</span><span>${sx('displayMixed')}</span><span>${sx('displayStrong')}</span><span>100</span></div>
    ${dimStrip(sc)}
  </div>`;
}
/* The six dimension scores at a glance (short names; the full names are in the Scoring tab). */
const DIM_SHORT = { revenue:'Revenue', capital:'Capital', gtm:'Go-to-market', team:'Team', market:'Market', govern:'Governance' };
/* Short name of a dimension: the owner's name for it, else the built-in short name, else its full name. */
const dimShort = id => (CFG.labels && CFG.labels.dims && CFG.labels.dims[id]) || DIM_SHORT[id] || DIM_LABEL[id] || id;
function dimStrip(sc) {
  const ds = sc.dimensions.filter(d => d.score != null);
  if (!ds.length) return '';
  return `<div class="dim-strip" role="list" aria-label="Dimension scores">${sc.dimensions.map(d => `<div class="dim-cell" role="listitem" data-dim="${esc(d.id)}" title="${esc(d.label)}: ${d.score == null ? 'not scored' : d.score + ' of 100'}">
    <b>${d.score == null ? 'n/a' : d.score}</b><span class="dim-bar"><i style="width:${d.score == null ? 0 : d.score}%"></i></span><em>${esc(dimShort(d.id))}</em></div>`).join('')}</div>`;
}
const tile = (label, value, sub, cls = '') => `<div class="kpi ${cls}"><div class="kpi-l">${esc(label)}</div><div class="kpi-v">${esc(value)}</div>${sub ? `<div class="kpi-s">${esc(sub)}</div>` : ''}</div>`;
function patternCard(p) {
  const icon = p.sev === 'red' ? '▲' : p.sev === 'amber' ? '●' : '✓';
  return fcard('pat ' + p.sev, p.sev, `<span class="pat-h"><span class="pat-i" aria-hidden="true">${icon}</span><strong>${esc(p.title)}</strong><span class="pat-sev">${p.sev === 'red' ? 'risk' : p.sev === 'amber' ? 'watch' : 'strength'}</span></span>
    <span class="pat-ev">${p.evidence.map(e => `<span class="chip-s">${esc(e)}</span>`).join('')}</span>`,
    `<p>${esc(p.why)}</p>${p.ask ? `<div class="ask">${esc(p.ask)}</div>` : ''}`, false, 'p-' + p.id);
}

/* ── Reading aids. The report opens on a summary; long lists become cards whose headline and figure always show and whose
   detail opens on demand (native details and summary: Enter or Space, and screen readers announce the state), with filters
   and jump links. Nothing is removed: closed detail stays in the page, and the memo, Markdown and JSON exports carry
   everything, as before. ── */
const fcard = (cls, g, head, body, open, id) => `<details class="fc ${cls}"${g ? ` data-g="${esc(g)}"` : ''}${id ? ` id="${esc(id)}"` : ''}${open ? ' open' : ''}><summary>${head}</summary><div class="fc-b">${body}</div></details>`;
/* Filter buttons over a list (All, then each group with its count) and one button that opens or closes every card. */
function fbar(label, groups) {
  const all = groups.reduce((t, g) => t + g[2], 0), shown = groups.filter(g => g[2]);
  if (!all) return '';
  return `<div class="fbar" role="group" aria-label="${esc(label)}">${shown.length > 1 ? [['all', 'All', all], ...shown].map(([k, l, n]) =>
    `<button type="button" class="fchip" aria-pressed="${k === 'all'}" data-click="fFilter" data-a="${esc(k)}">${esc(l)} <b>${n}</b></button>`).join('') : ''}<button type="button" class="btn-link fopen" data-click="fOpenAll">Open all</button></div>`;
}
function fFilter(b) {
  const v = b.closest('.fview'), k = b.dataset.a;
  v.querySelectorAll('.fchip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  v.querySelectorAll('[data-g]').forEach(x => { x.hidden = k !== 'all' && x.dataset.g !== k; });
}
function fOpenAll(b) {
  const on = b.dataset.on !== '1';
  b.closest('.fview').querySelectorAll('details.fc').forEach(d => { d.open = on; });
  b.dataset.on = on ? '1' : ''; b.textContent = on ? 'Close all' : 'Open all';
}
/* Go to one card: its view, the filter cleared if it hides the card, the card opened, scrolled to and focused. */
function fJump(tab, id) {
  if (tab) goTab(tab);
  const d = $id(id); if (!d) return;
  if (d.closest('[hidden]')) { const a = d.closest('.fview').querySelector('.fchip[data-a="all"]'); if (a) fFilter(a); }
  if (d.tagName === 'DETAILS') d.open = true;
  const p = d.closest('details:not([open])'); if (p) p.open = true;
  d.scrollIntoView({ block:'start', behavior:cuStill() ? 'auto' : 'smooth' });
  (d.querySelector('summary') || d).focus({ preventScroll:true });
}
/* The short list a reader looks at first: one button per item, which opens it where it is explained. */
function attnList(items, h, title, num) {
  return items.length ? `<div class="attn">${title ? `<${h} class="attn-t">${num ? `<span class="ns-n" aria-hidden="true">${num}</span>` : ''}${esc(title)}</${h}>` : ''}<ol>${items.map(x => `<li><button type="button" class="attn-b ${x.cls}" data-click="fJump" data-a="${esc(x.tab || '')}" data-b="${esc(x.id)}">
    <span class="attn-k">${esc(x.k)}</span><span class="attn-x"><b>${esc(x.t)}</b>${x.d ? ` <span class="sev">${esc(x.d)}</span>` : ''}</span><span class="attn-go">${esc(x.go)}</span></button></li>`).join('')}</ol></div>` : '';
}
/* Taken in turn from each kind (contradiction, risk pattern, forensic flag, then the minor ones), so the list is not five of one kind. */
function attnPick(pools, n) {
  const out = [];
  for (let i = 0; out.length < n && pools.some(p => p.length > i); i++) pools.forEach(p => { if (p[i] && out.length < n) out.push(p[i]); });
  return out;
}
function attnItems(R) {
  const { checks, patterns, forensics, sc } = R;
  const C = (sev, k, cls) => checks.filter(c => c.sev === sev).map(c => ({ k, cls, t:c.title, d:c.delta, tab:'findings', id:'f-' + c.id, go:'Open in Findings' }));
  const P = (sev, k, cls) => patterns.filter(p => p.sev === sev).map(p => ({ k, cls, t:p.title, d:p.evidence[0], tab:'overview', id:'p-' + p.id, go:'Open the pattern' }));
  const items = attnPick([C('major', 'Contradiction', 'red'), P('red', 'Risk', 'red'),
    forensics.filter(f => f.status === 'fail' || f.status === 'warn').map(f => ({ k:'Forensic flag', cls:f.status === 'fail' ? 'red' : 'amber', t:f.title, d:f.stat, tab:'forensics', id:'x-' + f.id, go:'Open in Forensics' })),
    C('minor', 'Inconsistency', 'amber'), P('amber', 'Watch', 'amber')], Math.max(3, 5 - sc.gates.length));
  return items;
}
/* Under the score: what to do before going further. The gates first (they hold up terms), then the few items to look into,
   each a button that opens it where it is explained. */
function nextStepsHTML(R) {
  const g = R.sc.gates, items = attnItems(R);
  if (!g.length && !items.length) return '';
  const head = (t, p) => `<div class="ns-head"><h2 id="ns-t">${esc(t)}</h2><p>${esc(p)}</p></div>`;
  if (!g.length) return `<section class="nextsteps" aria-labelledby="ns-t">${head('Where to look first', 'The points that matter most in this report. Each opens where it is explained in full.')}${attnList(items)}</section>`;
  return `<section class="nextsteps" aria-labelledby="ns-t">${head('Before you go further', items.length ? 'Two steps, in order. Each item opens where it is explained in full.' : 'Settle these before discussing terms.')}
    <div class="gate ns-part"><h3 class="attn-t"><span class="ns-n" aria-hidden="true">1</span>Resolve before terms <span class="ns-c">${g.length === 1 ? 'one item' : g.length + ' items'}</span></h3>
      <ul class="ns-gates">${g.map(x => `<li><span class="attn-x"><b>${esc(x.title)}.</b> <span class="sev">${esc(x.why)}</span>${fixLinksHTML([x.id])}</span></li>`).join('')}</ul></div>
    ${attnList(items, 'h3', 'Then look into these', 2)}</section>`;
}
/* The top of each section: its name and one line on what it holds. */
function paneHead(tabs, id) {
  const t = tabs.find(x => x[0] === id), name = t ? t[1].replace(/\s*\([^)]*\)$/, '') : id;
  return `<div class="pane-h"><h2 class="pane-t">${esc(name)}</h2>${REPORT_ABOUT[id] ? `<p class="pane-q">${esc(REPORT_ABOUT[id])}</p>` : ''}</div>`;
}
/* "Jump to": a row of links built from the section's own titles (three or more), under the section's head. */
function paneIndex(root) {
  root.querySelectorAll('.rpane').forEach(p => {
    const ts = [...p.querySelectorAll('.block-title')].filter(t => !t.closest('.fgrp'));
    if (ts.length < 3 || p.querySelector('.pidx')) return;
    const tab = $id(p.id.replace('rp-', 'rt-')), nav = document.createElement('nav');
    nav.className = 'pidx'; nav.setAttribute('aria-label', 'Jump to, in ' + (tab ? tab.textContent : p.id));
    const l = document.createElement('span'); l.textContent = 'Jump to'; nav.appendChild(l);
    ts.forEach((t, i) => {
      if (!t.id) t.id = p.id + '-s' + i;
      if (t.tagName !== 'SUMMARY') t.tabIndex = -1;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pidx-b'; b.dataset.click = 'fJump'; b.dataset.a = ''; b.dataset.b = t.id;
      b.textContent = [...t.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || t.textContent.trim();
      nav.appendChild(b);
    });
    const h = p.querySelector(':scope > .pane-h');
    p.insertBefore(nav, h ? h.nextSibling : p.firstChild);
  });
}
/* One question: the question and its tag always show; its correction buttons and what happens if it stays open, on demand. */
function qItem(q, i, R, g) {
  const more = fixForQuestion(q, R) + (q.lever ? `<div class="qlever"><b>If unresolved:</b> ${esc(q.lever)}</div>` : '');
  const head = `<span class="qnum">${i + 1}</span><span class="qtext">${esc(q.text)}<span class="qtag">${esc(q.tag)}</span></span>`;
  return more ? fcard('qitem', g, head, more) : `<div class="qitem"${g ? ` data-g="${esc(g)}"` : ''}>${head}</div>`;
}
const qGroup = q => String(q.tag || '').split(':')[0].trim() || 'Other';

/* ── Overview ── */
function paneOverview(R) {
  const { D, sc, proj, deal, LED, patterns, sens, questions } = R;
  const sim = proj.sim;
  /* when the ledger contradicts the form, the figure the ledger supports comes first, and the entry price is shown on it too */
  const arrF = gv('arr_now'), ledgerGap = LED && arrF != null && LED.arrNow > 0 && Math.abs(arrF - LED.arrNow) / LED.arrNow > 0.02;
  const tiles = [
    ledgerGap ? tile('ARR, customer ledger', money(LED.arrNow), `the financials say ${money(arrF)} (${fmtSigned((arrF / LED.arrNow - 1) * 100, 0, '%')})`, 'warn')
      : tile('ARR', money(arrF), LED ? `ledger ${money(LED.arrNow)}` : null),
    tile('Growth YoY', D.growth_yoy != null ? fmtPct(D.growth_yoy, 0) : 'n/a', D.growth_form != null
      ? `customer ledger${D.cmgr12 != null ? ` · ${fmtPct(D.cmgr12)} / month` : ''}${Math.abs(D.growth_form - D.growth_yoy) >= 2 ? ` · the financials say ${fmtPct(D.growth_form, 0)}` : ''}`
      : D.cmgr3 != null ? `${fmtPct(D.cmgr3)} / month lately` : null),
    tile('Net revenue retention', D.nrr != null ? fmtPct(D.nrr) : 'n/a', LED ? 'cohort basis, from ledger' : 'waterfall basis'),
    tile('Burn multiple', D.burn_multiple != null ? dfmt('burn_multiple', D.burn_multiple) : 'n/a', D.burn_multiple != null ? 'net burn ÷ net new ARR' : null),
    tile('Runway', D.runway != null ? dfmt('runway', D.runway) : 'n/a', D._cashOut ? 'at today’s burn · cash-out ~' + monthLabel(D._cashOut) : D.runway != null ? 'at today’s burn' : null),
    tile('Odds of next-stage bar', sim ? fmtProb(sim.pMilestone) : 'n/a', sim ? `chance of ${money(sim.milestone)} ARR before the cash runs out` : proj.simPending ? 'simulating in the background…' : 'needs cash, burn and growth'),
    tile('Entry multiple', deal && deal.entryMult != null ? fmtX(deal.entryMult) + ' ARR' : 'n/a', deal ? `post-money ${money(deal.P)}${ledgerGap && deal.P ? ` · ${fmtX(deal.P / LED.arrNow)} on ledger ARR` : ''}` : 'no terms entered'),
    tile('Evidence strength', sc.evidence != null ? Math.round(sc.evidence * 100) + '%' : 'n/a', 'weight-averaged evidence of the scored metrics'),
  ];
  const reds = patterns.filter(p => p.sev === 'red'), ambers = patterns.filter(p => p.sev === 'amber'), greens = patterns.filter(p => p.sev === 'green');
  const wnt = sens && sens.path.length && sc.overall < 70 ? `<details class="fold"><summary class="block-title">What would need to be true for 70+ <span class="field-group-hint">${Math.min(6, sens.path.length)} metrics, in order</span></summary>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Today</th><th>Needs to be</th><th style="text-align:right">Score after</th></tr></thead>
    <tbody>${sens.path.slice(0, 6).map(p => `<tr><td>${esc(p.label)}</td><td class="m">${esc(p.from)}</td><td class="m">${esc(p.to)}</td><td class="m" style="text-align:right">${Math.round(p.cum)}</td></tr>`).join('')}
      ${sens.path.length > 6 ? `<tr><td colspan="4" style="color:var(--t2)">…and ${sens.path.length - 6} more metric${sens.path.length - 6 === 1 ? '' : 's'} to reach ${Math.round(sens.path[sens.path.length - 1].cum)}</td></tr>` : ''}</tbody></table></div>
    <p class="field-hint" style="margin-top:4px">${sens.reaches70 ? 'Moving these metrics to the “good” bar, in this order, lifts the score past 70.' : 'Even with these metrics at the “good” bar the score stays below 70: the gap is spread across the whole profile.'}</p></details>` : '';
  return `
    ${bottomLineHTML(R)}
    <div class="block-title" style="margin-top:16px">Key figures</div>
    <div class="kpi-grid">${tiles.join('')}</div>
    ${riskMapHTML(R.risk)}
    <div class="block-title" style="margin-top:16px">Risks, watch points and strengths <span class="field-group-hint">${reds.length} risk · ${ambers.length} watch · ${greens.length} strength</span></div>
    ${patterns.length ? `<div class="fview">${fbar('Show patterns', [['red', 'Risk', reds.length], ['amber', 'Watch', ambers.length], ['green', 'Strength', greens.length]])}<div class="pat-grid">${patterns.map(patternCard).join('')}</div></div>` : '<div class="suppressed">No compound patterns fired. Add more evidence: a customer ledger and monthly financials unlock most of them.</div>'}
    ${wnt}
    <div class="block-title" style="margin-top:16px">First five questions for the founders</div>
    <div class="qlist">${questions.slice(0, 5).map((q, i) => qItem(q, i, R)).join('')}</div>
    <button class="btn btn-ghost btn-sm" style="margin-top:8px" data-click="goTab" data-a="questions">All ${questions.length} questions →</button>
    ${intelInviteHTML()}`;
}

/* ── Bottom line: what a partner reads first. The numbers, the price, the cash and the next step, each from figures shown
   elsewhere in the report (nothing new is computed and nothing here is scored). ── */
function bottomLines(R) {
  const { checks, deal:X, proj, LED, sc, D } = R, sim = proj && proj.sim, Rt = X && X.returns;
  const major = checks.filter(c => c.sev === 'major').length, minor = checks.filter(c => c.sev === 'minor').length, lines = [];
  const arrL = LED ? LED.arrNow : null, arrF = gv('arr_now'), arrD = gv('stated_arr'), ref = arrL != null ? arrL : arrF;
  const off = v => v != null && ref ? Math.abs(v - ref) / ref > 0.02 : false;
  const arrs = [arrL != null ? `${money(arrL)} in the customer ledger` : null, arrF != null && (arrL == null || off(arrF)) ? `${money(arrF)} in the financials` : null, off(arrD) ? `${money(arrD)} in the deck` : null].filter(Boolean);
  lines.push(['The numbers', (major || minor
    ? `${major} material and ${minor} minor discrepanc${major + minor === 1 ? 'y' : 'ies'}${R.opt && R.opt.significant ? `, ${R.opt.k} of ${R.opt.n} in the company’s favour` : ''}.`
    : checks.length ? 'Every stated figure that could be checked reconciles.' : 'Nothing stated could be checked yet: enter what the company states.')
    + (arrs.length > 1 ? ` ARR is ${arrs.join(', ')}.` : '')]);
  if (Rt && !Rt.missing && X.P && Rt.justifiedPost != null)
    lines.push(['The price', `${money(X.P)} post-money asked; a ${fmtPct(Rt.r, 0)} target return supports ${money(Rt.justifiedPost)} (VC Method)${Rt.fcPost != null ? `, ${money(Rt.fcPost)} weighted by probability (First Chicago)` : ''}.${arrL ? ` The price is ${fmtX(X.P / arrL)} the ARR the ledger supports.` : ''}`]);
  if (D.runway != null)
    lines.push(['The cash', `${dfmt('runway', D.runway)} of runway at today’s burn${sim && sim.milestone ? `; ${fmtProb(sim.pMilestone)} of simulated paths reach ${money(sim.milestone)} ARR before the cash runs out` : ''}.`]);
  const gates = (sc.gates || []).length, dear = Rt && !Rt.missing && Rt.priceVsVc != null && Rt.priceVsVc < -0.25;
  lines.push(['Next step', gates
    ? `Resolve the ${gates} gate item${gates === 1 ? '' : 's'} before terms${major ? ', starting with a corrected data pack' : ''}${dear ? ', then the price, which the returns case does not support' : ''}.`
    : dear ? 'The numbers hold; the price does not. Negotiate towards the returns case, or pass.' : 'Confirmatory diligence on the open questions below.']);
  return lines;
}
function bottomLineHTML(R) {
  return `<div class="bline"><div class="bline-t">The bottom line</div><dl>${bottomLines(R).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
}

/* ── Risk map: every red and amber signal by type ── */
function riskMapHTML(map) {
  if (!map) return '';
  const any = map.some(c => c.items.length);
  return `<div class="block-title" style="margin-top:16px">Risk map <span class="field-group-hint">by type, as an investment committee discusses it</span></div>
    ${any ? `<div class="risk-grid">${map.map(c => `<div class="risk-cell ${c.red ? 'red' : c.amber ? 'amber' : 'clear'}">
      <div class="risk-h"><b>${esc(c.label)}</b><span>${c.red ? c.red + ' risk' : ''}${c.red && c.amber ? ' · ' : ''}${c.amber ? c.amber + ' watch' : ''}${!c.items.length ? 'nothing flagged' : ''}</span></div>
      ${c.items.length ? `<ul>${c.items.slice(0, 4).map(x => `<li class="${x.sev}">${esc(x.title)}</li>`).join('')}${c.items.length > 4 ? `<li class="more">+${c.items.length - 4} more</li>` : ''}</ul>` : ''}</div>`).join('')}</div>`
    : '<div class="suppressed">Nothing flagged yet in any risk category.</div>'}`;
}

/* ── Findings ── */
function contraCard(c, pre, open, dflt) {
  return fcard('contra' + (c.sev === 'minor' ? ' minor' : ''), '', `<span class="contra-h"><strong>${esc(c.title)}</strong>${c.delta || dflt ? `<span class="sev">${esc(c.delta || dflt)}</span>` : ''}${typeof c.flatter === 'boolean' ? `<span class="sev ${c.flatter ? 'flat' : ''}">${c.flatter ? 'flatters the company' : 'against the company'}</span>` : ''}</span>`,
    `<p>${esc(c.text || '')}</p>${c.ask ? `<div class="ask">${esc(c.ask)}</div>` : ''}${fixFor(c)}`, open, pre + c.id);
}
/* Discrepancies in groups (material, minor, then any others given as [key, filter label, title, count, html]) under one filter;
   the first card of the most serious group starts open. */
function checkGroups(majors, minors, pre, more, dflt) {
  const grp = (g, t, html) => html ? `<div class="fgrp" data-g="${g}"><div class="block-title">${esc(t)}</div>${html}</div>` : '';
  const card = (c, i, first) => contraCard(c, pre, first && !i, dflt && c.sev);
  more = more || [];
  return `<div class="fview">${fbar('Show findings', [['major', 'Material', majors.length], ['minor', 'Minor', minors.length], ...more.map(m => [m[0], m[1], m[3]])])}
    ${grp('major', 'Material: explain these before terms', majors.map((c, i) => card(c, i, true)).join(''))}${grp('minor', 'Minor: worth a question', minors.map((c, i) => card(c, i, !majors.length)).join(''))}${more.map(m => grp(m[0], m[2], m[4])).join('')}</div>`;
}
function paneFindings(R) {
  const { checks, sc, requests, opt } = R;
  const majors = checks.filter(c => c.sev === 'major'), minors = checks.filter(c => c.sev === 'minor');
  return `
    ${majors.length + minors.length ? `<p class="field-hint">${majors.length + minors.length} discrepancies in all: ${majors.length} material (they can hold up a deal until explained) and ${minors.length} minor (worth a question). The ledger tests are in the Forensics view.</p>` : ''}
    ${opt && opt.n >= 3 ? `<div class="optbox ${opt.significant ? 'bad' : ''}"><b>${opt.significant ? 'The errors lean one way.' : 'Which way the errors lean.'}</b> ${opt.k} of the ${opt.n} discrepancies that have a direction flatter the company. ${opt.p != null ? `With honest, random errors, the chance of at least ${opt.k} leaning its way would be ${fmtProb(opt.p)}.` : ''} ${opt.significant ? 'That is a finding in itself.' : 'That is not a significant lean.'}</div>` : ''}
    ${checkGroups(majors, minors, 'f-')}
    ${!majors.length && !minors.length && !R.checks.length ? `<div class="suppressed">No stated figure could be compared yet: enter what the company states (the “What the company states” section) or load the customer ledger, and VCR2 checks each against the arithmetic.</div>` : ''}
    ${!majors.length && !minors.length && R.checks.length ? `<div class="suppressed">Every stated figure matches what the underlying figures${R.LED ? ' and the customer ledger' : ''} produce. That says something good about how this company keeps its books.</div>` : ''}
    ${Object.keys(sc.suppressed).length ? `<div class="block-title" style="margin-top:15px">Metrics withheld at this scale</div>
      ${Object.entries(sc.suppressed).map(([k, r]) => `<div class="suppressed"><b>${esc(DLABEL[k] || k)}</b>: ${esc(r)}.</div>`).join('')}` : ''}
    <details class="fold"><summary class="block-title">Documents to request <span class="field-group-hint">${requests.length}</span></summary>
    <div class="qlist">${requests.map((r, i) => `<div class="qitem"><div class="qnum">${i + 1}</div><div class="qtext">${esc(r)}</div></div>`).join('')}</div></details>`;
}

/* ── Revenue ── */
function paneRevenue(R) {
  const LED = R.LED, SR = S.series;
  if (!LED) {
    const line = SR && SR.revenue.filter(v => v != null).length >= 3
      ? `<div class="block-title">Monthly revenue (from monthly financials)</div>${chartLine(SR.months.map(m => monthLabel(m)), SR.revenue, { label:'Monthly revenue' })}` : '';
    return `${line}<div class="empty-card"><h3>Load the customer ledger to unlock this view</h3>
      <p>Upload revenue by customer by month: any billing-system export works, wide or long. VCR2 rebuilds the MRR bridge, true cohort retention (not the waterfall approximation), concentration and nine forensic tests from it.</p>
      <button class="btn btn-primary btn-sm" data-click="showPage" data-a="intake">Add a ledger</button></div>`;
  }
  const cm = LED.cmgr3, top = LED.pareto.slice(0, 10);
  const nrrGap = LED.nrrFlow != null && LED.nrrCohort != null ? LED.nrrFlow - LED.nrrCohort : null;
  const ct = LED.cohortTrend;
  return `
    <div class="kpi-grid">
      ${tile('Ledger ARR', money(LED.arrNow), `${LED.customersNow} paying customers`)}
      ${tile('Monthly growth', cm != null ? fmtPct(cm) : 'n/a', `3-mo CMGR${(activeForensics(LED) || []).some(f => f.id === 'final_spike' && (f.status === 'warn' || f.status === 'fail')) ? ', with the flagged final-month spike' : ''} · 12-mo ${fmtPct(LED.cmgr12)}`)}
      ${tile('Cohort NRR', fmtPct(LED.nrrCohort), LED.openingKnown === false ? 'not computable from under 24 months of invoices' : LED.window === 12 ? 'trailing 12 months' : `trailing ${LED.window} months`)}
      ${tile('Cohort GRR', fmtPct(LED.grrCohort), `logo retention ${fmtPct(LED.logoRet, 0)}`)}
      ${tile('Waterfall NRR', fmtPct(LED.nrrFlow), nrrGap != null ? `${fmtSigned(nrrGap, 1, ' pts')} vs cohort` : null, nrrGap > 5 ? 'warn' : '')}
      ${tile('Top-5 concentration', fmtPct(LED.top5, 0), `largest ${fmtPct(LED.top1, 0)} · HHI ${Math.round(LED.hhi)}`)}
    </div>
    ${nrrGap != null && nrrGap > 2 ? `<div class="optbox" style="margin-top:9px">The waterfall formula gives ${fmtPct(LED.nrrFlow)} because it counts ${money(LED.expFromNew * 12)} of expansion ARR from customers who joined during the year. On a strict cohort basis (only customers who were already paying twelve months ago) retention is ${fmtPct(LED.nrrCohort)}. Most decks quote the first number.</div>` : ''}
    <div class="block-title" style="margin-top:16px">MRR over time</div>
    ${chartLine(LED.months.map(m => monthLabel(m)), LED.mrr, { label:'Total MRR by month' })}
    <div class="block-title" style="margin-top:16px">MRR bridge by month</div>
    ${chartBridge(LED.bridge, new Map(LED.months.map((m, i) => [m, LED.mrr[i]])))}
    <div class="block-title" style="margin-top:16px">Cohort retention ${LED.quarterly ? '(quarterly cohorts, months since start)' : '(monthly cohorts)'}
      <span class="seg"><button class="seg-b active" data-click="cohortMode" data-a="dollar">Dollar</button><button class="seg-b" data-click="cohortMode" data-a="logo">Logo</button></span></div>
    <div id="cohort-hm">${cohortHeatmap(LED, 'dollar')}</div>
    <p class="field-hint" style="margin-top:4px">Each cell is revenue (or logos) at that age as a share of the cohort's starting MRR: blue above 100% (the cohort grew), orange below (it shrank), the deeper the further from 100. Faded cells are partial: not every customer in the cohort is that old yet. Customers already live in the first ledger month have no known start and are excluded.</p>
    ${ct ? `<div class="optbox ${ct.newer < ct.older - 8 ? 'bad' : ct.newer > ct.older + 5 ? 'good' : ''}" style="margin-top:8px"><b>Cohort quality.</b> At month ${ct.age}, older cohorts retain ${fmtPct(ct.older, 0)} of starting MRR and newer cohorts ${fmtPct(ct.newer, 0)} (${ct.n} cohorts compared${ct.slope != null ? `, trend ${fmtSigned(ct.slope, 1, ' pts per cohort')}` : ''}).</div>` : ''}
    <div class="block-title" style="margin-top:16px">Largest customers today</div>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>#</th><th>Customer</th><th style="text-align:right">MRR</th><th style="text-align:right">Share</th><th style="text-align:right">Cumulative</th></tr></thead>
      <tbody>${top.map(t => `<tr><td class="m">${t.rank}</td><td>${esc(t.name)}</td><td class="m" style="text-align:right">${money(t.v)}</td><td class="m" style="text-align:right">${fmtPct(t.share)}</td><td class="m" style="text-align:right">${fmtPct(t.cum, 0)}</td></tr>`).join('')}</tbody></table></div>`;
}
function cohortMode(btn, mode) {
  btn.parentNode.querySelectorAll('.seg-b').forEach(b => b.classList.remove('active')); btn.classList.add('active');
  const LED = S.result && S.result.LED; if (LED) setHTML($id('cohort-hm'), cohortHeatmap(LED, mode));
}

/* ── Forensics ── */
function paneForensics(R) {
  const LED = R.LED;
  const intro = '';
  if (!LED) return intro + `<div class="empty-card"><h3>Forensics need the customer ledger</h3><p>The tests look at customer-level billing: spikes before a raise, one-off charges booked as recurring, duplicate logos, quarter-end pull-forward and the first-digit distribution. Load a ledger on the source material step.</p>
    <button class="btn btn-primary btn-sm" data-click="showPage" data-a="intake">Add a ledger</button></div>`;
  const bf = (R.forensics.find(f => f.id === 'benford') || {}).bf;
  const FW = { fail:'Strong flags', warn:'Flags', info:'Notes', pass:'Passed', na:'Not applicable' };
  const first = R.forensics.findIndex(f => f.status === 'fail' || f.status === 'warn');
  return intro + `<div class="fview">${fbar('Show tests', Object.keys(FW).map(k => [k, FW[k], R.forensics.filter(f => f.status === k).length]))}<div class="fx-list">${R.forensics.map((f, i) => fcard('fx ' + f.status, f.status,
      `<span class="fx-h"><span class="fx-i" aria-hidden="true">${STATUS_ICON[f.status]}</span><strong>${esc(f.title)}</strong><span class="fx-st">${esc(STATUS_LABEL[f.status])}</span></span><span class="fx-stat m">${esc(f.stat)}</span>`, `
      <p>${esc(f.detail)}</p>
      <details><summary>Method and limits</summary><p><b>Method.</b> ${esc(f.method)}</p><p><b>Limits.</b> ${esc(f.caveat)}</p></details>
      ${f.ask ? `<div class="ask">${esc(f.ask)}</div>` : ''}
      ${f.id === 'benford' && bf && bf.prop ? `<div style="margin-top:8px">${f.status === 'na' ? '<p class="field-hint" style="margin-bottom:4px">Shown for reference only, the test does not apply to this data.</p>' : ''}${chartBars(bf.prop.map((p, i) => ({ l:String(i + 1), v:p * 100, dot:BENFORD[i] * 100,
        tip:`Digit ${i + 1}: observed ${fmtPct(p * 100)} · Benford ${fmtPct(BENFORD[i] * 100)}` })), { h:180, fmt:v => v + '%', label:'Leading digit distribution' })}
        ${legend([{ c:'var(--c-new)', l:'Observed share' }, { c:'var(--t0)', l:'Benford expectation (dot)' }])}</div>` : ''}`, i === first, 'x-' + f.id)).join('')}</div></div>`;
}

/* ── Runway & odds ── */
function paneRunway(R) {
  const { proj } = R, P = proj.P, sim = proj.sim, da = proj.da, A = P.A;
  const missing = [];
  if (P.rev0 == null) missing.push('ARR or monthly revenue');
  if (P.cash0 == null) missing.push('cash on hand');
  if (P.exp0 == null) missing.push('net monthly burn');
  if (P.g == null) missing.push('a growth rate (ARR 12 months ago, a ledger, or monthly financials)');
  const inp = (id, label, val, step, hint) => `<label class="asm"><span>${esc(label)}</span><input type="number" step="${step}" value="${val == null ? '' : +(+val).toFixed(3)}" data-asm="${id}"><em>${esc(hint || '')}</em></label>`;
  const controls = `<div class="asm-grid">
    ${inp('gOverride', 'Monthly revenue growth, %', P.g, '0.1', P.gSrc)}
    ${inp('egOverride', 'Monthly expense growth, %', P.eg, '0.1', P.egSrc)}
    ${inp('sdOverride', 'Growth volatility, % pts', P.sd, '0.1', P.sdSrc)}
    ${inp('decay', 'Growth decay per month, %', A.decay, '0.5', 'growth rate shrinks by this much each month')}
    ${inp('milestone', 'Next-stage ARR bar', P.milestone, '100000', A.milestone != null ? 'your override' : 'default for the next stage')}
    ${inp('horizon', 'Horizon, months', A.horizon, '6', '12 to 60')}
  </div>
  <div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-primary btn-sm" data-click="applyAssumptions">Re-run simulation</button><button class="btn btn-ghost btn-sm" data-click="resetAssumptions">Reset to evidence</button></div>`;
  if (missing.length) return `<div class="empty-card"><h3>Projections need ${esc(missing.join(', '))}</h3><p>Fill these on the evidence form, or load monthly financials, and the default-alive test and the simulation run automatically.</p></div>`;
  const daCard = da ? `<div class="da ${da.alive ? 'alive' : 'dead'}"><div class="da-v">${da.alive ? 'Default alive' : 'Default dead'}</div>
    <p>${da.alive ? `At ${fmtPct(P.g)} monthly revenue growth${P.gSrc ? ` (${esc(P.gSrc)})` : ''} and ${fmtPct(P.eg)} monthly expense growth, revenue overtakes expenses in <b>${da.months} months</b>, with cash bottoming at ${money(da.low)}.`
      : `At ${fmtPct(P.g)} monthly revenue growth${P.gSrc ? ` (${esc(P.gSrc)})` : ''} and ${fmtPct(P.eg)} monthly expense growth, the cash runs out ${da.deadAt ? `in <b>month ${da.deadAt}</b>` : ''} before revenue catches expenses.${da.needed != null ? ` Reaching breakeven at this pace needs about <b>${money(da.needed)}</b> more.` : ' At this pace expenses never cross revenue within ten years.'}`}</p>
    <p class="field-hint">Paul Graham’s test: constant growth, no new money. The simulation below relaxes both assumptions.</p></div>` : '';
  if (!sim) return daCard + (proj.simPending ? `<div class="suppressed" role="status">Running ${A.paths.toLocaleString('en-US')} simulated paths in the background; this tab fills in when they finish.</div>` : '') + controls;
  const rw = sim.runway;
  return `${daCard}
    <div class="block-title" style="margin-top:15px">Simulation: ${sim.N.toLocaleString('en-US')} paths over ${sim.H} months</div>
    <div class="kpi-grid">
      ${tile('Reach the bar before cash-out', fmtProb(sim.pMilestone), `${money(sim.milestone)} ARR`, sim.pMilestone < pp('sim', 'low') / 100 ? 'bad' : sim.pMilestone > pp('sim', 'high') / 100 ? 'good' : 'warn')}
      ${tile('…with 6 months of runway left', fmtProb(sim.pFundable), 'a fundable position')}
      ${tile('Cash-out before the bar', fmtProb(sim.pDeath), 'without new money')}
      ${tile('Breakeven within horizon', fmtProb(sim.pProfitable), 'revenue ≥ expenses')}
      ${tile('Runway on current cash, median', rw.p50 > sim.H ? sim.H + '+ mo' : rw.p50 + ' mo', `10th percentile ${rw.p10 > sim.H ? sim.H + '+' : rw.p10}, 90th ${rw.p90 > sim.H ? sim.H + '+' : rw.p90}; cash-out within ${sim.H} months in ${fmtProb(sim.pCashOut)} of paths`, sim.pCashOut > 0.5 ? 'bad' : '')}
      ${tile('Extra capital to reach the bar', sim.need50 == null ? 'n/a' : sim.need80 === 0 ? 'none' : money(sim.need50),
        sim.need50 == null ? `only ${fmtProb(sim.needShare)} of paths reach it within ${sim.H} months, even with unlimited capital`
        : sim.need80 === 0 ? 'reached on existing cash' : sim.need80 == null ? 'median case · 80% case does not reach it in time' : `median · 80% confidence ${money(sim.need80)}`)}
    </div>
    ${R.deal ? `<div class="optbox ${sim.need80 != null && R.deal.I.round >= sim.need80 ? 'good' : 'bad'}" style="margin-top:9px">${roundVsNeed(R.deal.I.round, sim)}</div>` : ''}
    <div class="block-title" style="margin-top:16px">ARR paths</div>
    ${sim.atBar ? `<div class="optbox" style="margin-bottom:8px">ARR is already above the next-stage bar of ${money(sim.milestone)}, so “reaching the bar” is not a test here. Look at the cash paths and the runway instead.</div>` : ''}
    ${chartFan(sim.fan, 'r', { ref:sim.milestone, refLabel:'next-stage bar', label:'Simulated ARR' })}
    <div class="block-title" style="margin-top:16px">Cash paths (no new money)</div>
    ${chartFan(sim.fan, 'c', { ref:0, refLabel:'zero cash', color:'var(--c-cash)', label:'Simulated cash' })}
    <div class="block-title" style="margin-top:16px">When the cash runs out</div>
    ${chartBars(sim.hist.map(b => ({ l:b.survived ? `${sim.H}+` : `${b.lo} to ${b.hi}`, v:b.n / sim.N * 100, c: b.survived ? 'var(--c-exp)' : 'var(--c-churn)',
      tip:`${b.survived ? 'Still funded at month ' + sim.H : 'Cash-out in months ' + b.lo + ' to ' + b.hi}: ${fmtPct(b.n / sim.N * 100)} of paths` })), { fmt:v => v + '%', label:'Runway distribution', h:190 })}
    <div class="block-title" style="margin-top:16px">Assumptions: edit and re-run</div>
    ${controls}
    <p class="field-hint" style="margin-top:6px">Each month, growth = the starting rate × (1 − decay)^month + volatility × a random normal draw; expenses grow at their rate with noise. Cash-out is the first month cash goes below zero with no new money, even if revenue reached the bar earlier (reaching it makes a raise possible, not certain). The random stream is seeded from the run hash, so the same inputs give the same odds.</p>`;
}
function roundVsNeed(round, sim) {
  const bar = money(sim.milestone);
  if (sim.need50 == null) return `Fewer than half of the simulated paths reach ${bar} ARR within ${sim.H} months even with unlimited capital, so on the current trajectory no round size makes the milestone likely. The case rests on changing the growth rate, not on funding it.`;
  if (sim.need80 == null) return `The proposed round of ${money(round)} ${round < sim.need50 ? 'is below the median capital needed' : 'covers the median case'} to reach ${bar} ARR with six months of runway left, but in the 80% case the bar is not reached within ${sim.H} months at all.`;
  if (sim.need80 === 0) return `The company reaches ${bar} ARR on existing cash in at least 80% of simulated paths; the proposed ${money(round)} is growth capital, not survival capital.`;
  return `The proposed round of ${money(round)} ${round < sim.need50 ? 'is below the median capital needed' : round < sim.need80 ? 'covers the median case but not the 80% case' : 'covers the capital needed in at least 80% of simulated paths'} to reach ${bar} ARR with six months of runway left.`;
}
function applyAssumptions() {
  const a = Object.assign({}, S.assume || {});
  document.querySelectorAll('[data-asm]').forEach(i => {
    const k = i.dataset.asm, v = parseFloat(i.value);
    if (!isFinite(v)) { delete a[k]; return; }
    if (k === 'horizon') a[k] = clamp(Math.round(v), 12, 60);
    else if (k === 'decay') a[k] = clamp(v, 0, 25);
    else a[k] = v;
  });
  S.assume = a; saveDraft();
  S.result = Object.assign(assessUI(), { memo:S.result && S.result.memo });
  _rtab = 'runway'; renderResult(S.result); toast('Simulation re-run with your assumptions.');
}
function resetAssumptions() { S.assume = {}; saveDraft(); S.result = Object.assign(assessUI(), { memo:S.result && S.result.memo }); _rtab = 'runway'; renderResult(S.result); }

/* ── Deal & returns ── */
function paneDeal(R) {
  const X = R.deal;
  if (!X) { const di = SECTIONS.findIndex(s => s.deal);
    if (di < 0 || sectionHidden(SECTIONS[di])) return `<div class="suppressed">Deal pricing is switched off on this site.</div>`;
    return `<div class="empty-card"><h3>Enter the proposed terms to price the deal</h3><p>Round size and pre-money are enough to start. Add your cheque, the pool requirement, SAFE terms and your fund size for ownership at exit, the fund-returner test and the full liquidation waterfall.</p>
    <button class="btn btn-primary btn-sm" data-click="openDeal">Open Round & returns</button></div>`; }
  const I = X.I;
  const capRows = [
    ['This round', X.fNew, I.check > 0 ? `your cheque ${money(I.check)} = ${fmtPct(X.ownEntry * 100, 2)}` : ''],
    ['Converting SAFEs', X.fSafe, X.vEff ? `convert at ${money(X.vEff)}` : ''],
    ['Converting notes', X.fNote || 0, X.vNote ? `${money(I.notes)} with interest, convert at ${money(X.vNote)}` : ''],
    ['Prior investors', X.fPrior, X.priorEstimated ? 'estimated' : ''],
    ['Existing option pool', X.fPoolOld, ''],
    ['Pool top-up', X.fTop, 'carved from the pre-money'],
    ['Founders and common', X.fCommon, ''],
  ].filter(r => r[1] > 0.0001);
  const marks = [{ x:X.P, l:'post-money' }];
  if (X.fundReturner) marks.push({ x:X.fundReturner, l:'returns the fund' });
  return `
    <div class="kpi-grid">
      ${tile('Post-money', money(X.P), `pre ${money(I.pre)} + ${money(I.round)}`)}
      ${tile('Your ownership', X.ownEntry != null ? fmtPct(X.ownEntry * 100, 2) : 'n/a', X.ownExit != null ? `${fmtPct(X.ownExit * 100, 2)} at exit after ${I.rounds} rounds` : 'enter your cheque')}
      ${tile('Effective pre-money', money(X.effPre), `${fmtPct((1 - X.effPre / I.pre) * 100, 1)} below headline`, X.effPre < I.pre * 0.9 ? 'warn' : '')}
      ${(() => { const L = R.LED, f = gv('arr_now'), lx = L && L.arrNow > 0 && f != null && Math.abs(f - L.arrNow) / L.arrNow > 0.02 ? X.P / L.arrNow : null;
        return tile('Entry multiple', X.entryMult != null ? fmtX(X.entryMult) + ' ARR' : 'n/a', [lx != null ? `${fmtX(lx)} on the ledger’s ARR` : null, X.growthAdj != null ? `${numv(X.growthAdj)} growth-adjusted` : null].filter(Boolean).join(' · ') || null, lx != null ? 'warn' : ''); })()}
      ${tile('Exit to return the fund', X.fundReturner != null ? money(X.fundReturner) : 'n/a', I.fund ? `fund ${money(I.fund)}` : 'enter your fund size')}
      ${tile('ARR that exit requires', X.arrForFund != null ? money(X.arrForFund) : 'n/a', X.tamShare != null ? `${ofMarket(X.tamShare, 'the bottom-up market')} at ${fmtX(I.exitMult)}` : `at ${fmtX(I.exitMult)} ARR`, X.tamShare > 30 ? 'bad' : X.tamShare > 10 ? 'warn' : X.tamShare != null ? 'good' : '')}
      ${tile('Exit for 3x your cheque', X.threeX != null ? money(X.threeX) : 'n/a', 'after dilution to exit')}
      ${tile('Ownership kept to exit', fmtPct(X.retain * 100, 0), `${I.rounds} rounds × ${I.dil}% dilution`)}
    </div>
    ${X.notes.length ? `<div class="optbox" style="margin-top:9px">${X.notes.map(esc).join('<br>')}</div>` : ''}
    <div class="block-title" style="margin-top:16px">Capitalisation after the round (fully diluted)</div>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Holder</th><th style="text-align:right">Stake</th><th>Note</th></tr></thead>
      <tbody>${capRows.map(r => `<tr><td>${esc(r[0])}</td><td class="m" style="text-align:right">${fmtPct(r[1] * 100, 2)}</td><td style="color:var(--t2);font-size:.8125rem">${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>
    <div class="block-title" style="margin-top:16px">Who gets what at each exit value</div>
    ${chartPayoff(X.curve, [{ k:'us', l:'Your cheque', c:'var(--c-new)' }, { k:'common', l:'Founders & common', c:'var(--c2)' }, { k:'prior', l:'Prior investors', c:'var(--c-exp)' }], { marks, label:'Liquidation payoff by exit value' })}
    <div class="tbl-wrap" style="margin-top:9px"><table class="ledger"><thead><tr><th>Exit value</th><th style="text-align:right">Your proceeds</th><th style="text-align:right">Multiple</th><th style="text-align:right">Founders & common</th><th style="text-align:right">Prior investors</th>${X.I.debt ? '<th style="text-align:right">Debt</th>' : ''}</tr></thead>
      <tbody>${X.table.map(t => `<tr><td class="m">${money(t.x)}${t.x === X.fundReturner ? ' <span class="pill">fund-returner</span>' : ''}</td><td class="m" style="text-align:right">${money(t.us)}</td><td class="m" style="text-align:right">${t.moic != null ? fmtX(t.moic, 2) : 'n/a'}</td><td class="m" style="text-align:right">${money(t.common)}</td><td class="m" style="text-align:right">${money(t.prior)}</td>${X.I.debt ? `<td class="m" style="text-align:right">${money(t.debt)}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    <p class="field-hint" style="margin-top:6px">Conventions: pre-money includes SAFE and note conversion and any pool top-up; SAFEs convert as post-money SAFEs, notes on the pre-money with simple accrued interest, each at the lower of cap and discounted price; preferred series are pari passu and ${I.newPart || I.priorPart ? 'participating where flagged' + (I.newPartCap ? ` (this round capped at ${numv(I.newPartCap)}x)` : '') : 'non-participating'}, each choosing the better of its preference or converting; debt is paid first. Exit multiple, future rounds and dilution are your assumptions.</p>
    <div id="deal-returns">${returnsHTML(X)}</div>
    <div id="deal-terms">${termsHTML(X)}</div>`;
}
function termsHTML(X) {
  const T = X.terms || [];
  const flagTxt = { ok:'market', watch:'watch', off:'off-market' };
  return `<div class="block-title" style="margin-top:20px">Term-sheet review <span class="field-group-hint">each term against the market-standard version</span></div>
    ${T.length > 1 || (T[0] && T[0].flag !== 'ok') ? `<div class="tbl-wrap"><table class="ledger terms-tbl"><thead><tr><th>Term</th><th>This round</th><th>Market standard</th><th>Read</th></tr></thead><tbody>
      ${T.map(t => `<tr class="t-${t.flag}"><td>${esc(t.term)}</td><td class="m">${esc(t.value)}</td><td style="color:var(--t2)">${esc(t.norm)}</td><td><span class="tflag ${t.flag}">${flagTxt[t.flag]}</span><div class="field-hint">${esc(t.note)}</div></td></tr>`).join('')}</tbody></table></div>
      <p class="field-hint" style="margin-top:4px">Market standard follows the NVCA model documents and the YC Series A template. Terms you have not entered are left out.</p>`
    : `<div class="empty-card"><h3>Add the term sheet</h3><p>Anti-dilution, dividends, redemption, pay-to-play, board control and your rights are in Round &amp; returns → Term sheet. Each is compared with the market-standard version.</p></div>`}`;
}
function returnsHTML(X) {
  const Rt = X.returns;
  if (!Rt) return '';
  if (Rt.missing) return `<div class="block-title" style="margin-top:20px">Returns: VC Method and First Chicago</div>
    <div class="empty-card"><h3>An exit case is needed</h3><p>Enter today’s ARR and its growth, or a base-case ARR at exit in Exit scenarios, to compute the return this price produces.</p>
    ${(() => { const ei = SECTIONS.findIndex(s => s.id === 'exits'); return ei >= 0 && !sectionHidden(SECTIONS[ei]) ? `<button class="btn btn-ghost btn-sm" data-click="jumpTo" data-a="#${ei}">Open Exit scenarios</button>` : ''; })()}</div>`;
  const who = Rt.who === 'us' ? 'your cheque' : 'the round as a whole';
  const nm = { downside:'Downside', base:'Base', upside:'Upside' };
  const cls = v => v == null ? '' : v >= Rt.r ? 'good' : v >= Rt.r * 0.6 ? 'warn' : 'bad';
  const vs = d => d >= 0 ? `${fmtPct(d * 100, 0)} above the ${money(X.P)} offered` : `${fmtPct(-d * 100, 0)} below the ${money(X.P)} offered`;
  return `<div class="block-title" style="margin-top:20px">Returns: VC Method and First Chicago <span class="field-group-hint">for ${who}</span></div>
    ${mdDealNote(Rt)}
    <div class="kpi-grid">
      ${tile('Success (upside) case', fmtX(Rt.cases[2].moic, 1), `${fmtPct(Rt.cases[2].irr, 0)} IRR against a ${fmtPct(Rt.r, 0)} target`, cls(Rt.cases[2].irr))}
      ${tile('Base case', fmtX(Rt.cases[1].moic, 1), `${fmtPct(Rt.cases[1].irr, 0)} IRR over ${Rt.years} years`)}
      ${tile('Probability-weighted', fmtX(Rt.expMoic, 1), `${fmtPct(Rt.expIrr, 0)} IRR implied`)}
      ${tile('Exit needed for the target', Rt.exitForTarget != null ? money(Rt.exitForTarget) : 'n/a', `${fmtPct(Rt.r, 0)} a year for ${Rt.years} years`)}
      ${tile('VC Method post-money', money(Rt.justifiedPost), `success case at ${fmtPct(Rt.r, 0)} · ${vs(Rt.priceVsVc)}`, Rt.priceVsVc < -0.25 ? 'bad' : Rt.priceVsVc < 0 ? 'warn' : 'good')}
      ${tile('First Chicago post-money', money(Rt.fcPost), `probability-weighted at ${fmtPct(Rt.fc, 0)} · ${vs(Rt.priceVsFc)}`, Rt.priceVsFc < -0.25 ? 'bad' : Rt.priceVsFc < 0 ? 'warn' : 'good')}
    </div>
    <div class="tbl-wrap" style="margin-top:9px"><table class="ledger"><thead><tr><th>Case</th><th style="text-align:right">Probability</th><th style="text-align:right">ARR at exit</th><th style="text-align:right">Exit value</th><th style="text-align:right">Proceeds</th><th style="text-align:right">Multiple</th><th style="text-align:right">IRR</th></tr></thead>
      <tbody>${Rt.cases.map(c => `<tr><td>${nm[c.name]}${c.estimated ? ' <span class="pill">estimate</span>' : ''}</td><td class="m" style="text-align:right">${fmtPct(c.prob * 100, 0)}</td><td class="m" style="text-align:right">${c.arr != null ? money(c.arr) : 'n/a'}</td><td class="m" style="text-align:right">${money(c.ev)}</td><td class="m" style="text-align:right">${money(c.proceeds)}</td><td class="m" style="text-align:right">${c.moic != null ? fmtX(c.moic, 2) : 'n/a'}</td><td class="m" style="text-align:right">${c.irr != null ? fmtPct(c.irr, 0) : 'n/a'}</td></tr>`).join('')}
      <tr class="tot"><td>Probability-weighted</td><td class="m" style="text-align:right">100%</td><td></td><td class="m" style="text-align:right">${money(Rt.expEv)}</td><td></td><td class="m" style="text-align:right">${fmtX(Rt.expMoic, 2)}</td><td class="m" style="text-align:right">${fmtPct(Rt.expIrr, 0)}</td></tr></tbody></table></div>
    <p class="field-hint" style="margin-top:4px">Base and upside use your ownership after ${X.I.rounds} further rounds at ${X.I.dil}% dilution, as converted, at ${fmtX(X.I.exitMult)} ARR. The downside runs through the entry waterfall, where the preference does its work, over ${Rt.cases[0].years} years. ${Rt.estimated.length ? `Estimated (edit in Exit scenarios): ${Rt.estimated.join(', ')}${Rt.estimated.includes('base') ? `: today’s ARR grown from ${fmtPct(Rt.growthUsed, 0)} a year, with growth decaying ${Math.round((1 - EXIT_DEFAULTS.keepBase) * 100)}% a year (${Math.round((1 - EXIT_DEFAULTS.keepUp) * 100)}% in the upside)` : ''}. ` : ''}${Rt.probsPartial ? 'Probabilities left blank take the stage defaults, and all three are rescaled to 100%. ' : ''}${Rt.probsEstimated ? `Probabilities are the ${esc(STAGES.find(s => s.id === S.stage).n)} defaults (${Rt.cases.map(c => fmtPct(c.prob * 100, 0)).join(' / ')}), which lean on the downside as venture outcomes do. ` : ''}The VC Method discounts the success-case exit at the target return, which is high because it carries the risk of failure; the First Chicago Method weights the three cases by probability and discounts them at a lower rate (${fmtPct(Rt.fc, 0)}).</p>
    ${marketExitsHTML()}`;
}

/* ── Published benchmarks: reference data the owner adds in the Studio ── */
function benchRows(R) {
  const D = R.D;
  return (CFG.benchmarks || []).filter(b => (b.stage === 'all' || b.stage === S.stage) && !cfgHidden('metrics', b.metric)).map(b => {
    const v = D[b.metric] != null ? D[b.metric] : gv(b.metric);
    const cm = CFG.metrics.find(m => m.key === b.metric);
    const dir = (RUBRIC.thresholds[b.metric] || {}).dir === 'lo' || (cm && cm.dir === 'lo') ? 'lo' : 'hi';
    let pos = null;
    if (v != null) {
      const { p25, median, p75 } = b;
      if (v === median) pos = 'at the median';
      else if (dir === 'hi') pos = p75 != null && v >= p75 ? 'top quartile' : v > median ? 'above the median' : p25 != null && v <= p25 ? 'bottom quartile' : 'below the median';
      else pos = p25 != null && v <= p25 ? 'top quartile' : v < median ? 'above the median' : p75 != null && v >= p75 ? 'bottom quartile' : 'below the median';
    }
    return { b, v, dir, pos, label:DLABEL[b.metric] || (ALL_FIELDS().find(f => f.id === b.metric) || {}).lbl || b.metric };
  });
}
function publishedBenchHTML(R) {
  const rows = benchRows(R);
  if (!rows.length) return '';
  const f = (k, v) => v == null ? 'n/a' : DUNIT[k] ? dfmt(k, v) : String(Math.round(v * 100) / 100);
  return `<div class="block-title">Published benchmarks <span class="field-group-hint">reference data added by the owner of this site</span></div>
    ${detailBtn()}
    <div class="tbl-wrap" style="margin-bottom:16px"><table class="ledger"><thead><tr><th>Metric</th><th style="text-align:right">This company</th><th class="col-d" style="text-align:right">25th pct</th><th style="text-align:right">Median</th><th class="col-d" style="text-align:right">75th pct</th><th>Where it sits</th><th>Source</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.label)}${r.b.stage !== 'all' ? '' : ' <span class="pill">all stages</span>'}</td><td class="m" style="text-align:right">${esc(f(r.b.metric, r.v))}</td>
      <td class="m col-d" style="text-align:right">${esc(f(r.b.metric, r.b.p25))}</td><td class="m" style="text-align:right">${esc(f(r.b.metric, r.b.median))}</td><td class="m col-d" style="text-align:right">${esc(f(r.b.metric, r.b.p75))}</td>
      <td style="color:${r.pos == null ? 'var(--t2)' : /top|above/.test(r.pos) ? 'var(--green)' : /bottom/.test(r.pos) ? 'var(--red)' : 'var(--amber)'}">${r.pos ? esc(r.pos) : 'no value'}</td>
      <td style="color:var(--t2)">${esc(r.b.source || '')}${r.b.year ? ' (' + esc(r.b.year) + ')' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ── Benchmarks ── */
function paneBench(R) {
  const B = R.bench;
  const cal = B.calibrated;
  const drift = B.drift;
  const head = `<p class="pg-desc" style="margin-bottom:10px">Where this company sits among the deals in your own library (${B.total} saved). Percentiles are “better than”, so lower-is-better metrics are flipped. ${cal.on && cal.used.length ? `Scores are calibrated on your library (rubric ${esc(R.sc.rubric)}).` : ''}</p>`;
  const ranked = B.rows.filter(r => r.pct != null);
  const body = B.total < 5 ? `<div class="empty-card"><h3>Your library is still small</h3><p>Save runs to the library, import comparables from CSV, or paste them in any format and let a model structure them. At five comparable deals the percentiles switch on; at ${CAL_MIN} per stage you can calibrate the rubric on your own data.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-click="saveRunToLibrary">Save this run</button><button class="btn btn-ghost btn-sm" data-click="goLibrary">Open the library</button></div></div>`
    : percentileHTML(B.rows) + (ranked.length ? '' : '<p class="field-hint">No metric has five comparable deals yet.</p>');
  const fmtField = (k, v) => { if (v == null) return 'n/a'; const f = ALL_FIELDS().find(x => x.id === k) || {};
    return f.unit === '$' ? money(v) : f.unit === '%' ? fmtPct(v) : f.unit === 'months' ? fmtMo(v) : f.unit === 'x' ? fmtX(v, 2) : String(Math.round(v * 100) / 100); };
  let dr = '';
  if (drift) {
    const moved = drift.metrics.filter(x => Math.abs(x.now - x.was) > Math.max(1e-6, Math.abs(x.was) * 0.005));
    const restated = drift.stated.filter(x => x.was !== x.now);
    dr = `<div class="block-title" style="margin-top:18px">Since the last assessment (${esc(drift.prev.date)})</div>
    ${moved.length ? `<div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th style="text-align:right">Then</th><th style="text-align:right">Now</th><th style="text-align:right">Change</th></tr></thead>
    <tbody>${moved.map(x => `<tr><td>${esc(x.m.label)}</td><td class="m" style="text-align:right">${esc(libFmt(x.m, x.was))}</td><td class="m" style="text-align:right">${esc(libFmt(x.m, x.now))}</td><td class="m" style="text-align:right;color:${(x.now - x.was) * (x.m.dir === 'lo' ? -1 : 1) >= 0 ? 'var(--green)' : 'var(--red)'}">${x.m.unit === '$' ? (x.now >= x.was ? '+' : '−') + money(Math.abs(x.now - x.was)) : fmtSigned(x.now - x.was, 1)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="suppressed">No computed metric has moved since ${esc(drift.prev.date)}.</div>`}
    ${restated.length ? `<div class="block-title" style="margin-top:14px">Stated figures that changed</div>
      <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Stated figure</th><th style="text-align:right">Then</th><th style="text-align:right">Now</th></tr></thead>
      <tbody>${restated.map(x => `<tr><td>${esc((ALL_FIELDS().find(f => f.id === x.k) || {}).lbl || x.k)}</td><td class="m" style="text-align:right">${esc(fmtField(x.k, x.was))}</td><td class="m" style="text-align:right">${esc(fmtField(x.k, x.now))}</td></tr>`).join('')}</tbody></table></div>
      <p class="field-hint" style="margin-top:4px">A stated metric that moves while the computed one does not usually means the definition changed between updates.</p>`
      : drift.stated.length ? `<p class="field-hint" style="margin-top:6px">The company describes itself with the same headline figures as last time.</p>` : ''}`;
  }
  return publishedBenchHTML(R) + provenanceHTML(R) + head + body + dr;
}

/* Where the bars come from: reference points with source, date and population, and the score each earns here. */
function provenanceHTML(R) {
  const stage = stageKey(), rows = [], calib = [];
  R.sc.dimensions.forEach(d => d.metrics.forEach(m => {
    if (m.score == null) return;
    const p = PROVENANCE[m.key];
    if (!p) { calib.push(m.label); return; }
    const pr = provenanceOf(m.key);
    rows.push(`<tr><td><b>${esc(m.label)}</b><div class="field-hint">${esc(m.bench || '')}</div>${pr.fit ? `<div class="field-hint">${esc(pr.fit)}</div>` : ''}</td><td>${pr.refs.map(r => {
      const s = refScore(m.key, r.val, stage);
      return `<div class="prov-ref"><span class="pill ${r.status === 'VERIFIED' ? 'green' : 'amber'}">${esc(r.status.toLowerCase())}</span> <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.src)}</a>, ${esc(r.asOf)}.
        ${esc(r.text)}. <span class="field-hint">${esc(r.pop)}.${s != null ? ` At the ${esc(stageName(stage))} bars, ${r.val}${/%$/.test(String(m.value)) ? '%' : ''} scores ${s}.` : ''}</span></div>`; }).join('')}</td></tr>`);
  }));
  if (!rows.length && !calib.length) return '';
  return `<div class="block-title">Where the bars come from</div>
    <p class="pg-desc" style="margin-bottom:8px">Every default bar is VCR2’s own calibration for venture-backed companies, not a market statistic. Where a public survey measures the same thing, it is listed with its source, date and population, and with the score that value earns here. Your own library and the Studio can replace any bar.</p>
    ${rows.length ? `<div class="tbl-wrap"><table class="ledger prov-tbl"><thead><tr><th>Metric and bar</th><th>Reference points</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : ''}
    ${calib.length ? `<p class="field-hint" style="margin-top:8px"><b>Calibration, no public statistic to compare with:</b> ${calib.map(esc).join(', ')}.</p>` : ''}`;
}

/* ── Scoring ── */
function paneScoring(R) {
  const { sc, sens } = R;
  const dimRows = sc.dimensions.map(d => `
    <tr><td>${esc(d.label)}${d.notes.length ? `<div style="font-size:.8125rem;color:var(--t2);margin-top:3px">${d.notes.map(n => (n.good ? '+ ' : '− ') + esc(n.note)).join('<br>')}</div>` : ''}</td>
      <td class="n">${(d.weight * 100).toFixed(0)}%</td><td class="n">${Math.round(d.coverage * 100)}%</td>
      <td class="n" style="color:${sColor(d.score)}">${d.score == null ? 'n/a' : d.score}</td>
      <td style="width:110px"><div class="minibar"><i style="width:${d.score || 0}%;background:${sColor(d.score)}"></i></div></td></tr>`).join('');
  return `
    <p class="pg-desc" style="margin-bottom:10px">Weights are set by stage, not by how many fields happened to be filled. Coverage and evidence strength are shown apart from the score, so a thin or unproven dimension cannot pass for a confident one.${sc.gates.length ? ' A gate is open: the score is still shown, to be read with the gate in mind.' : ''}</p>
    <div class="tbl-wrap"><table class="dimtbl">
      <thead><tr><th>Dimension</th><th style="text-align:right">Weight</th><th style="text-align:right">Weight covered</th><th style="text-align:right">Score</th><th></th></tr></thead>
      <tbody>${dimRows}</tbody></table></div>
    ${driversHTML(sc)}
    <div class="block-title" style="margin-top:16px">Which inputs move the score (±15% each)</div>
    ${sens ? tornadoHTML(sens.tornado) : '<div class="suppressed">Not enough scored inputs.</div>'}
    ${sens && sens.gains.length ? `<div class="block-title" style="margin-top:16px">Biggest single improvements</div>
      <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Today</th><th>Good bar</th><th style="text-align:right">Score gain</th></tr></thead>
      <tbody>${sens.gains.map(g => `<tr><td>${esc(g.label)}</td><td class="m">${esc(g.from)}</td><td class="m">${esc(g.to)}</td><td class="m" style="text-align:right;color:var(--green-t)">+${g.gain.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="runmeta">
      <span>Rubric</span> ${esc(sc.rubric)} (${RUBRIC.updated}) &nbsp;·&nbsp; <span>Stage profile</span> ${esc(S.stage)} &nbsp;·&nbsp; <span>Run</span> ${esc(R.hash)}<br>
      <span>Method</span> each metric is mapped onto its stage anchors: [poor, acceptable, good, excellent] → [${sx('curve').join(', ')}] when higher is better, mirrored ([excellent, good, acceptable, poor] → [${sx('curve').slice().reverse().join(', ')}]) when lower is better. ${sc.evidenceMode === 'off' ? 'The evidence adjustment is switched off, so evidence only widens the range' : `A score above 50 is then pulled towards 50 by weak evidence (${esc(sc.evidenceMode || 'gentle')} mode)`}, and metrics built from the same inputs share their weight so one fact is not counted several times. Each metric is weighted inside its dimension. Dimensions are combined at the stage weights, with a dimension below ${Math.round(sx('fullCoverage') * 100)}% coverage carrying proportionally less than its full weight. Booleans adjust a dimension by at most ±${sx('boolCap')}. Metrics below the sample size where they carry signal are ${sx('withheldMode') === 'drop' ? 'excluded rather than scored' : sx('withheldMode') === 'neutral' ? 'counted at a neutral 50 with half weight' : 'shrunk towards 50 in proportion to the sample they reached'}. The confidence band widens with thin coverage, material contradictions and weak evidence sources. The same inputs and rubric version always produce this exact score.
    </div>`;
}

/* What drove the score: each metric's pull above or below a neutral 50, weighted by its share of the headline. */
function driversHTML(sc) {
  const C = (sc.contributions || []).filter(c => Math.abs(c.pull) >= 0.05);
  if (!C.length || sc.overall == null) return '';
  const top = C.slice(0, 10), max = Math.max(...top.map(c => Math.abs(c.pull)), 0.5);
  const row = c => `<div class="drv ${c.pull >= 0 ? 'up' : 'down'}"><span class="drv-l">${esc(c.label)}<em>${esc(dimShort(c.dim))}${c.adjustment ? ', yes/no answer' : `, scores ${c.score}`}</em></span>
    <span class="drv-bar" aria-hidden="true"><i style="width:${Math.min(100, Math.abs(c.pull) / max * 100)}%"></i></span><b>${c.pull >= 0 ? '+' : '−'}${Math.abs(c.pull).toFixed(1)}</b></div>`;
  const cost = sc.evidenceCost || 0;
  return `<div class="block-title" style="margin-top:16px">What drove this score <span class="field-group-hint">points above or below a neutral 50</span></div>
    <div class="drivers">${top.map(row).join('')}</div>
    ${cost >= 0.5 ? `<div class="optbox" style="margin-top:8px"><b>Evidence adjustment: −${cost.toFixed(1)} points.</b> Good figures without a strong source count for less. Tag where each figure comes from on the evidence form, or load the customer ledger and monthly financials, to recover them.</div>` : ''}
    ${Object.keys(sc.contested || {}).length ? `<div class="optbox bad" style="margin-top:6px"><b>Contested inputs.</b> ${Object.keys(sc.contested).length} input${Object.keys(sc.contested).length === 1 ? ' is' : 's are'} called into question by a material check, so the metrics built on them count as barely evidenced until it is resolved.</div>` : ''}`;
}

/* ── Questions ── */
function paneQuestions(R) {
  return `<p class="field-hint" style="margin-bottom:10px">In this order: open gates, then contradictions, risk patterns and ledger signals, then missing evidence.</p>
    <div style="display:flex;gap:6px;margin-bottom:9px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-click="founderEmail">Draft the founder email</button><button class="btn btn-ghost btn-sm" data-click="copyQuestions">Copy as a list</button></div>
    <div class="fview">${fbar('Show questions', [...new Set(R.questions.map(qGroup))].map(g => [g, g, R.questions.filter(q => qGroup(q) === g).length]))}
    <div class="qlist">${R.questions.map((q, i) => qItem(q, i, R, qGroup(q))).join('')}</div></div>`;
}

/* ── All metrics ── */
function paneMetrics(R) {
  const { D, F, sc } = R;
  const metricRows = sc.dimensions.flatMap(d => d.metrics.map(m => `
    <tr class="${m.suppressed ? 'warn' : ''}"><td>${esc(m.label)}${m.calibrated ? ' <span class="pill">calibrated</span>' : ''}${/your standard/.test(m.bench || '') ? ' <span class="pill">your standard</span>' : ''}</td><td class="m">${esc(m.value)}</td>
      <td class="m col-d" style="color:var(--t2)">${esc(m.bench || 'n/a')}${m.note ? ` <span class="pill" data-tip="${tipAttr(esc(m.note))}">why</span>` : ''}</td>
      <td class="n" style="color:${m.score == null ? 'var(--t2)' : sColor(m.score)}">${m.score == null ? 'not scored' : m.score}${m.rawScore != null && m.rawScore !== m.score ? `<div class="was" title="Before the evidence adjustment">from ${m.rawScore}</div>` : ''}${m.contested ? `<div class="pill contested" title="${esc(m.contested.join('; '))}">contested</div>` : ''}</td>
      <td class="m col-d" style="color:var(--t2)">${m.evidence != null ? Math.round(m.evidence * 100) + '%' : ''}</td>
      <td class="col-d" style="color:var(--t2)">${esc(m.suppressed || DIM_LABEL[d.id])}</td></tr>`)).join('');
  const derivedRows = Object.keys(D).filter(k => DLABEL[k]).map(k => `<tr><td>${esc(DLABEL[k])}</td><td class="m">${esc(dfmt(k, D[k]))}</td><td class="col-d" style="color:var(--t2)">${esc(F[k] || '')}</td></tr>`).join('');
  return `<div class="block-title">Scored against stage thresholds</div>
    ${detailBtn()}
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Value</th><th class="col-d">Bar</th><th style="text-align:right">Score</th><th class="col-d">Evidence</th><th class="col-d">Note</th></tr></thead>
      <tbody>${metricRows || '<tr><td colspan="6" style="color:var(--t2)">No metrics could be scored from the inputs provided.</td></tr>'}</tbody></table></div>
    <div class="block-title" style="margin-top:16px">Everything computed, with its formula</div>
    <p style="font-size:.8125rem;color:var(--t2);margin-bottom:8px">None of these was typed in. Each is derived from the primitives or the ledger, which is why a company cannot improve its score by reporting a flattering version of a headline metric.</p>
    ${detailBtn()}
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Value</th><th class="col-d">Formula</th></tr></thead><tbody>${derivedRows}</tbody></table></div>`;
}

/* ── Consistency ledger ── */
function paneLedger(R) {
  const { checks } = R;
  const okRows = checks.filter(c => c.sev === 'ok').map(c => `<tr><td>${esc(c.title)}</td><td class="m">${esc(c.stated)}</td><td class="m">${esc(c.computed)}</td><td style="color:var(--green-t)">${esc(c.delta)}</td></tr>`).join('');
  const badRows = checks.filter(c => c.sev !== 'ok').map(c => `<tr class="${c.sev === 'major' ? 'bad' : 'warn'}"><td>${esc(c.title)}${fixFor(c)}</td><td class="m">${esc(c.stated)}</td><td class="m">${esc(c.computed)}</td><td style="color:${c.sev === 'major' ? 'var(--red)' : 'var(--amber)'}">${esc(c.delta)}</td></tr>`).join('');
  return `<div class="tbl-wrap"><table class="ledger"><thead><tr><th>Check</th><th>Stated / entered</th><th>Computed by VCR2</th><th>Result</th></tr></thead>
    <tbody>${badRows}${okRows}${!checks.length ? '<tr><td colspan="4" style="color:var(--t2)">No checks could run. Fill “What the company states” or load a customer ledger to enable the comparison layer.</td></tr>' : ''}</tbody></table></div>`;
}
