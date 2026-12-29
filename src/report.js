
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
const REPORT_GROUPS = [['The summary', ['overview', 'findings', 'risks', 'questions']], ['The analysis', ['revenue', 'runway', 'deal', 'bench', 'intel']],
  ['Reference', ['scoring', 'checklist', 'memo']]];
const REPORT_ABOUT = {
  overview:'The verdict on one screen. Each line opens the section that holds the detail.',
  findings:'Do the figures add up? What the company states, against what its own numbers give.',
  risks:'What could go wrong, by type, and what speaks in the company’s favour.',
  revenue:'How solid the revenue is, from the customer billing data, and the tests an auditor would run on it.',
  runway:'How long the cash lasts, and the odds of reaching the next round’s milestone.',
  deal:'What the round costs, who owns what afterwards, and what each exit pays you.',
  intel:'Public information on the company, its competitors and comparable deals, each line with its source.',
  bench:'How the company compares with published figures and with your own past deals.',
  scoring:'How the score is built, metric by metric, and what would change it.',
  questions:'What to ask the founders and which documents to request, most important first.',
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
  const riskN = riskGroups(R).reduce((t, g) => t + g.red + g.amber, 0);
  const tabs = [
    ['overview', 'Overview'],
    ['findings', `Findings${R.checks.filter(c => c.sev !== 'ok').length ? ' (' + R.checks.filter(c => c.sev !== 'ok').length + ')' : ''}`],
    ['risks', `Risks${riskN ? ' (' + riskN + ')' : ''}`],
    ['revenue', `Revenue${fxFlags ? ' (' + fxFlags + ' flag' + (fxFlags === 1 ? '' : 's') + ')' : ''}`],
    ['runway', 'Runway & odds'],
    ['deal', 'Deal & returns'],
    ['intel', 'Market intel (live)'],
    ['bench', 'Benchmarks'],
    ['scoring', 'Scoring'],
    ['questions', `Questions (${questions.length})`],
    ['checklist', `Diligence checklist${(() => { const c = checklistSummary(); return c.issues.length ? ' (' + c.issues.length + ' issue' + (c.issues.length === 1 ? '' : 's') + ')' : ''; })()}`],
  ];
  if (memo) tabs.push(['memo', 'Memo draft']);
  if (REPORT_VIEW_MOVED[_rtab]) _rtab = REPORT_VIEW_MOVED[_rtab];
  if (!tabs.some(t => t[0] === _rtab)) _rtab = 'overview';

  $id('result-content').dataset.tab = _rtab;
  setHTML($id('result-content'), `${evidFileNote()}${typeof acctLedgerNote === 'function' ? acctLedgerNote() : ''}
    <div class="res-hero">
      <div>
        <div class="res-company">${esc(S.name)}</div>
        <div class="res-meta">${esc(stageName)} · ${esc(modelName)} · ${esc(date)}${S.asof ? ' · data as of ' + esc(monthLong(S.asof)) : ''}</div>
        <p class="res-say">${esc(verdictLine(R))}</p>
        <div class="res-go"><button type="button" class="btn btn-primary" data-click="presentOpen">Walk me through it</button><button type="button" class="btn" data-click="printMemo">Print the IC memo</button></div>
        <div class="res-run">${esc(mktInfo().label)} (${esc(curSym())}) · market data ${esc(MARKET_DATA.updated)} · rubric ${esc(sc.rubric)} · run ${esc(R.hash)}${R.LED ? ' · customer ledger' : ''}${S.series ? ' · monthly financials' : ''}</div>${typeof sfReportLine === 'function' && sfReportLine() ? `<div class="res-meta">${esc(sfReportLine())}</div>` : ''}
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
    <div class="rpane${_rtab === 'risks' ? ' active' : ''}" id="rp-risks">${paneHead(tabs, 'risks')}${paneRisks(R)}</div>
    <div class="rpane${_rtab === 'revenue' ? ' active' : ''}" id="rp-revenue">${paneHead(tabs, 'revenue')}${paneRevenue(R)}${paneForensics(R)}</div>
    <div class="rpane${_rtab === 'runway' ? ' active' : ''}" id="rp-runway">${paneHead(tabs, 'runway')}${paneRunway(R)}</div>
    <div class="rpane${_rtab === 'deal' ? ' active' : ''}" id="rp-deal">${paneHead(tabs, 'deal')}${paneDeal(R)}</div>
    <div class="rpane${_rtab === 'intel' ? ' active' : ''}" id="rp-intel" role="tabpanel" aria-labelledby="rt-intel">${paneHead(tabs, 'intel')}${paneIntel(R)}</div>
    <div class="rpane${_rtab === 'bench' ? ' active' : ''}" id="rp-bench">${paneHead(tabs, 'bench')}${paneBench(R)}${marketDataHTML()}${marketRulesHTML()}</div>
    <div class="rpane${_rtab === 'scoring' ? ' active' : ''}" id="rp-scoring">${paneHead(tabs, 'scoring')}${paneScoring(R)}</div>
    <div class="rpane${_rtab === 'questions' ? ' active' : ''}" id="rp-questions">${paneHead(tabs, 'questions')}${paneQuestions(R)}</div>
    <div class="rpane${_rtab === 'checklist' ? ' active' : ''}" id="rp-checklist">${paneHead(tabs, 'checklist')}${paneChecklist()}</div>
    ${memo ? `<div class="rpane${_rtab === 'memo' ? ' active' : ''}" id="rp-memo">${paneHead(tabs, 'memo')}
      <div class="warnstrip"><span>ℹ</span><div>Drafted by a language model from the computed figures above. It did not produce and cannot change the score. Check every sentence against the Scoring section before it goes near an IC.</div></div>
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
  _rtab = id; $id('result-content').dataset.tab = id;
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
  id = REPORT_VIEW_MOVED[id] || id;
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
  const P = (sev, k, cls) => patterns.filter(p => p.sev === sev).map(p => ({ k, cls, t:p.title, d:p.evidence[0], tab:'risks', id:'p-' + p.id, go:'Open in Risks' }));
  const items = attnPick([C('major', 'Contradiction', 'red'), P('red', 'Risk', 'red'),
    forensics.filter(f => f.status === 'fail' || f.status === 'warn').map(f => ({ k:'Forensic flag', cls:f.status === 'fail' ? 'red' : 'amber', t:f.title, d:f.stat, tab:'revenue', id:'x-' + f.id, go:'Open in Revenue' })),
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
/* How a figure is computed or read: closed by default, so the figures stay in sight. */
const howTo = (html, label) => `<details class="howto"><summary>${esc(label || 'How to read this')}</summary><div class="howto-b">${html}</div></details>`;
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

/* ── Overview: the verdict on one screen. One line per question an investor asks, with its figures and a link to the section
   that holds the detail. Nothing here is explained twice: the explanation lives in that section. ── */
function glanceRows(R) {
  const { D, proj, deal:X, LED, checks, patterns } = R, sim = proj && proj.sim, Rt = X && X.returns, rows = [];
  const major = checks.filter(c => c.sev === 'major').length, minor = checks.filter(c => c.sev === 'minor').length;
  const arrL = LED ? LED.arrNow : null, arrF = gv('arr_now'), arrD = gv('stated_arr'), ref = arrL != null ? arrL : arrF;
  const off = v => v != null && ref ? Math.abs(v - ref) / ref > 0.02 : false;
  const arrs = [arrL != null ? `${money(arrL)} ledger` : null, arrF != null && (arrL == null || off(arrF)) ? `${money(arrF)} financials` : null, off(arrD) ? `${money(arrD)} deck` : null].filter(Boolean);
  rows.push({ k:'The figures', tab:'findings', go:'Findings',
    fig:major || minor ? `${major} material · ${minor} minor discrepanc${major + minor === 1 ? 'y' : 'ies'}` : checks.length ? 'Every checked figure reconciles' : 'Nothing could be checked yet',
    sub:[arrs.length > 1 ? 'ARR: ' + arrs.join(' · ') : null, R.opt && R.opt.significant ? `${R.opt.k} of ${R.opt.n} lean in the company’s favour` : null, !checks.length ? 'enter what the company states to compare it' : null].filter(Boolean).join('. ') });
  rows.push({ k:'Revenue', tab:'revenue', go:'Revenue',
    fig:[ref != null ? `${money(ref)} ARR` : null, D.growth_yoy != null ? `${fmtSigned(D.growth_yoy, 0, '%')} a year` : null, D.nrr != null ? `${fmtPct(D.nrr)} net retention` : null].filter(Boolean).join(' · ') || 'Not enough revenue data',
    sub:LED ? 'from the customer ledger' : ref != null ? 'from the financials entered; load the customer ledger to test it' : '' });
  rows.push({ k:'The cash', tab:'runway', go:'Runway & odds',
    fig:[D.runway != null ? `${dfmt('runway', D.runway)} of runway` : null, D.burn_multiple != null ? `burn multiple ${dfmt('burn_multiple', D.burn_multiple)}` : null].filter(Boolean).join(' · ') || 'Runway not computable',
    sub:sim ? `Odds of next-stage bar: ${fmtProb(sim.pMilestone)} chance of ${money(sim.milestone)} ARR before the cash runs out` : proj && proj.simPending ? 'Odds of next-stage bar: simulating in the background…' : D.runway == null ? 'needs cash on hand and net burn' : '' });
  rows.push({ k:'The price', tab:'deal', go:'Deal & returns',
    fig:X ? `${money(X.P)} post-money${X.entryMult != null ? ` · ${fmtX(X.entryMult)} ARR` : ''}` : 'No terms entered',
    sub:X ? [Rt && !Rt.missing && Rt.justifiedPost != null ? `a ${fmtPct(Rt.r, 0)} target return supports ${money(Rt.justifiedPost)}` : null, arrL && X.P && off(arrF) ? `${fmtX(X.P / arrL)} the ledger’s ARR` : null].filter(Boolean).join(' · ') : 'enter the round size and pre-money to price it' });
  const g = riskGroups(R), red = g.reduce((t, x) => t + x.red, 0), amber = g.reduce((t, x) => t + x.amber, 0), green = patterns.filter(p => p.sev === 'green').length;
  const top = g.flatMap(x => x.rows).find(x => x.sev === 'red' && x.src === 'pattern');
  rows.push({ k:'Risks', tab:'risks', go:'Risks',
    fig:`${red} risk${red === 1 ? '' : 's'} · ${amber} watch point${amber === 1 ? '' : 's'} · ${green} strength${green === 1 ? '' : 's'}`, sub:top ? 'including: ' + top.title : '' });
  return rows;
}
function paneOverview(R) {
  const next = bottomLines(R).find(l => l[0] === 'Next step');
  const pic = { findings:() => figuresPic(R, 6), revenue:() => sparkline(revValues(R), 'Recurring revenue over time'), runway:() => runwayPic(R), deal:() => pricePic(R), risks:() => riskPic(R) };
  return `<div class="glance">${glanceRows(R).map(r => { const p = pic[r.tab] ? pic[r.tab]() : ''; return `<div class="gl-row${r.tab === 'risks' ? ' gl-half' : ''}"><div class="gl-h"><div class="gl-k">${esc(r.k)}</div>
      <button type="button" class="gl-go" data-click="goTab" data-a="${esc(r.tab)}">${esc(r.go)} <span aria-hidden="true">›</span></button></div><div class="gl-v"><b>${esc(r.fig)}</b>${r.sub ? `<span>${esc(r.sub)}</span>` : ''}</div>${p ? `<div class="gl-pic">${p}</div>` : ''}</div>`; }).join('')}
    ${next ? `<div class="gl-row gl-next"><div class="gl-k">Next step</div><div class="gl-v"><b>${esc(next[1])}</b></div></div>` : ''}</div>
    ${intelInviteHTML()}`;
}
/* "What would need to be true for 70+": the metrics to move, in order, and the score after each. */
function whatFor70(R) {
  const { sc, sens } = R;
  const wnt = sens && sens.path.length && sc.overall < 70 ? `<details class="fold"><summary class="block-title">What would need to be true for 70+ <span class="field-group-hint">${Math.min(6, sens.path.length)} metrics, in order</span></summary>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Today</th><th>Needs to be</th><th style="text-align:right">Score after</th></tr></thead>
    <tbody>${sens.path.slice(0, 6).map(p => `<tr><td>${esc(p.label)}</td><td class="m">${esc(p.from)}</td><td class="m">${esc(p.to)}</td><td class="m" style="text-align:right">${Math.round(p.cum)}</td></tr>`).join('')}
      ${sens.path.length > 6 ? `<tr><td colspan="4" style="color:var(--t2)">…and ${sens.path.length - 6} more metric${sens.path.length - 6 === 1 ? '' : 's'} to reach ${Math.round(sens.path[sens.path.length - 1].cum)}</td></tr>` : ''}</tbody></table></div>
    <p class="field-hint" style="margin-top:4px">${sens.reaches70 ? 'Moving these metrics to the “good” bar, in this order, lifts the score past 70.' : 'Even with these metrics at the “good” bar the score stays below 70: the gap is spread across the whole profile.'}</p></details>` : '';
  return wnt;
}

/* ── Risks: everything that could go wrong, by type. A pattern is explained here; a discrepancy or a test on the billing data is
   explained in its own section, so it appears here as one line that opens it. ── */
function riskGroups(R) {
  const map = R.risk || riskMap(R), recon = R.sc.gates.some(g => g.id === 'reconcile');
  return map.map(c => {
    const rows = c.items.filter(x => x.src !== 'check' && x.src !== 'forensic');
    const chk = c.items.filter(x => x.src === 'check'), fx = c.items.filter(x => x.src === 'forensic');
    if (chk.length && !recon) rows.push({ sev:'red', src:'checks', title:`${chk.length} material discrepanc${chk.length === 1 ? 'y' : 'ies'}` });
    if (fx.length) rows.push({ sev:fx.some(x => x.sev === 'red') ? 'red' : 'amber', src:'forensics', title:`${fx.length} flag${fx.length === 1 ? '' : 's'} in the tests on the billing data` });
    rows.sort((a, b) => (a.sev === 'red' ? 0 : 1) - (b.sev === 'red' ? 0 : 1));
    return { id:c.id, label:c.label, rows, red:rows.filter(x => x.sev === 'red').length, amber:rows.filter(x => x.sev === 'amber').length };
  });
}
function paneRisks(R) {
  const groups = riskGroups(R).filter(g => g.rows.length), P = Object.create(null), greens = R.patterns.filter(p => p.sev === 'green');
  R.patterns.forEach(p => { P[p.id] = p; });
  const n = (r, a) => [r ? r + ' risk' + (r === 1 ? '' : 's') : '', a ? a + ' watch' : ''].filter(Boolean).join(' · ');
  const row = x => x.src === 'pattern' && P[x.id] ? patternCard(P[x.id])
    : x.src === 'checks' || x.src === 'forensics' ? `<button type="button" class="rk-link ${x.sev}" data-click="goTab" data-a="${x.src === 'checks' ? 'findings' : 'revenue'}"><b>${esc(x.title)}</b><span>Explained one by one in ${x.src === 'checks' ? 'Findings' : 'Revenue'} ›</span></button>`
    : x.src === 'gate' && x.id === 'reconcile' ? `<button type="button" class="rk-link red" data-click="goTab" data-a="findings"><b>${esc(x.title)}</b><span>Gate · explained one by one in Findings ›</span></button>`
    : `<div class="rk-fact ${x.sev}"><b>${esc(x.title)}</b><span>${x.src === 'gate' ? 'Gate: resolve before terms' : 'From the answers in the form'}</span></div>`;
  if (!groups.length && !greens.length) return '<div class="suppressed">Nothing flagged in any risk category. Add more evidence: a customer ledger and monthly financials unlock most of the tests.</div>';
  return `<div class="fview">${fbar('Risks', [['all', 'All', groups.length + greens.length]])}
    ${groups.map(g => `<div class="rk-grp" id="rk-${esc(g.id)}"><div class="block-title">${esc(g.label)} <span class="field-group-hint">${n(g.red, g.amber)}</span></div><div class="rk-list">${g.rows.map(row).join('')}</div></div>`).join('')}
    ${greens.length ? `<div class="rk-grp" id="rk-strengths"><div class="block-title">In the company’s favour <span class="field-group-hint">${greens.length} strength${greens.length === 1 ? '' : 's'}</span></div><div class="rk-list">${greens.map(patternCard).join('')}</div></div>` : ''}</div>`;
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
    : dear ? 'The numbers hold; the price does not. Negotiate towards the returns case, or pass.' : 'Confirmatory diligence on the open questions (Questions section).']);
  return lines;
}
function bottomLineHTML(R) {
  return `<div class="bline"><div class="bline-t">The bottom line</div><dl>${bottomLines(R).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
}

/* ── Findings ── */
function contraCard(c, pre, open, dflt) {
  return fcard('contra' + (c.sev === 'minor' ? ' minor' : ''), '', `<span class="contra-h"><strong>${esc(c.title)}</strong>${c.delta || dflt ? `<span class="sev">${esc(c.delta || dflt)}</span>` : ''}${typeof c.flatter === 'boolean' ? `<span class="sev ${c.flatter ? 'flat' : ''}">${c.flatter ? 'flatters the company' : 'against the company'}</span>` : ''}</span>`,
    `${c.stated != null || c.computed != null ? `<dl class="cmp"><div><dt>Stated</dt><dd>${esc(c.stated == null ? 'n/a' : c.stated)}</dd></div><div><dt>Computed by VCR2</dt><dd>${esc(c.computed == null ? 'n/a' : c.computed)}</dd></div></dl>` : ''}<p>${esc(c.text || '')}</p>${c.ask ? `<div class="ask">${esc(c.ask)}</div>` : ''}${fixFor(c)}`, open, pre + c.id);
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
    ${R.checks.length ? `<div class="fsum">${[`<span><b>${majors.length + minors.length}</b> discrepancies</span>`, `<span class="red"><b>${majors.length}</b> material</span>`, `<span class="amber"><b>${minors.length}</b> minor</span>`,
      `<span class="ok"><b>${R.checks.length - majors.length - minors.length}</b> of ${R.checks.length} checks match</span>`,
      opt && opt.n >= 3 ? `<span class="${opt.significant ? 'red' : ''}"><b>${opt.k} of the ${opt.n}</b> with a direction flatter the company${opt.significant ? ` (chance under honest error ${fmtProb(opt.p)})` : ''}</span>` : ''].join(' ')}</div>
    <p class="field-hint">Material: can hold up a deal until explained. Minor: worth a question.</p>` : ''}
    ${(d => d ? `<div class="optbox arr-def" style="margin:0 0 14px"><b>${esc(d.title)}: ${esc(inSentence(d.basis))}.</b> ${esc(d.text)} <span class="field-hint">For information: not a discrepancy, and not scored.</span></div>` : '')(arrDefinition())}
    ${checkGroups(majors, minors, 'f-')}
    ${!majors.length && !minors.length && !R.checks.length ? `<div class="suppressed">No stated figure could be compared yet: enter what the company states (the “What the company states” section) or load the customer ledger, and VCR2 checks each against the arithmetic.</div>` : ''}
    ${!majors.length && !minors.length && R.checks.length ? `<div class="suppressed">Every stated figure matches what the underlying figures${R.LED ? ' and the customer ledger' : ''} produce. That says something good about how this company keeps its books.</div>` : ''}
    ${checks.some(c => c.sev === 'ok') ? `<details class="fold"><summary class="block-title">Checks that match <span class="field-group-hint">${checks.filter(c => c.sev === 'ok').length}</span></summary>
      <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Check</th><th>Stated</th><th>Computed by VCR2</th><th>Result</th></tr></thead>
      <tbody>${checks.filter(c => c.sev === 'ok').map(c => `<tr><td>${esc(c.title)}</td><td class="m">${esc(c.stated)}</td><td class="m">${esc(c.computed)}</td><td style="color:var(--green-t)">${esc(c.delta)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${Object.keys(sc.suppressed).length ? `<details class="fold"><summary class="block-title">Metrics not scored at this size <span class="field-group-hint">${Object.keys(sc.suppressed).length}</span></summary>
      ${Object.entries(sc.suppressed).map(([k, r]) => `<div class="suppressed"><b>${esc(DLABEL[k] || k)}</b>: ${esc(r)}.</div>`).join('')}</details>` : ''}`;
}

/* ── Revenue ── */
function paneRevenue(R) {
  const LED = R.LED, SR = S.series;
  if (!LED) {
    const line = SR && SR.revenue.filter(v => v != null).length >= 3
      ? `<div class="block-title">Monthly revenue (from monthly financials)</div>${chartLine(SR.months.map(m => monthLabel(m)), SR.revenue, { label:'Monthly revenue' })}` : '';
    return `${line}<div class="empty-card"><h3>Load the customer ledger to unlock this view</h3>
      <p>Revenue by customer by month, from any billing export. It gives the MRR bridge, true cohort retention, concentration and the auditor’s tests on the billing data (spikes before a raise, one-offs booked as recurring, duplicate customers).</p>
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
    ${nrrGap != null && nrrGap > 2 ? `<div class="optbox" style="margin-top:9px"><b>Retention is ${fmtPct(LED.nrrCohort)}, not ${fmtPct(LED.nrrFlow)}.</b> The higher figure counts ${money(LED.expFromNew * 12)} of expansion from customers who joined during the year; most decks quote it.</div>` : ''}
    <div class="block-title" style="margin-top:16px">MRR over time</div>
    ${chartLine(LED.months.map(m => monthLabel(m)), LED.mrr, { label:'Total MRR by month' })}
    <div class="block-title" style="margin-top:16px">MRR bridge by month</div>
    ${chartBridge(LED.bridge, new Map(LED.months.map((m, i) => [m, LED.mrr[i]])))}
    <div class="block-title" style="margin-top:16px">Cohort retention ${LED.quarterly ? '(quarterly cohorts, months since start)' : '(monthly cohorts)'}
      <span class="seg"><button class="seg-b active" data-click="cohortMode" data-a="dollar">Dollar</button><button class="seg-b" data-click="cohortMode" data-a="logo">Logo</button></span></div>
    <div id="cohort-hm">${cohortHeatmap(LED, 'dollar')}</div>
    ${howTo('<p>Each cell is revenue (or logos) at that age as a share of the cohort’s starting MRR: blue above 100% (the cohort grew), orange below (it shrank), the deeper the further from 100. Faded cells are partial: not every customer in the cohort is that old yet. Customers already live in the first ledger month have no known start and are excluded.</p>', 'How to read the cohort table')}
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
  if (!LED) return '';
  const nf = R.forensics.filter(f => f.status === 'fail' || f.status === 'warn').length;
  const intro = `<div class="block-title" style="margin-top:20px">Tests on the billing data <span class="field-group-hint">${nf ? nf + ' flag' + (nf === 1 ? '' : 's') + ' · ' : ''}each shows where to look, not proof on its own</span></div>`;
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
    </div>` : '';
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
    ${howTo('<p>Default alive or dead is Paul Graham’s test: constant growth, no new money. The simulation relaxes both. Each month, growth = the starting rate × (1 − decay)^month + volatility × a random normal draw; expenses grow at their rate with noise. Cash-out is the first month cash goes below zero with no new money, even if revenue reached the bar earlier (reaching it makes a raise possible, not certain). The random stream is seeded from the run hash, so the same inputs give the same odds.</p>', 'How the simulation works')}`;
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
    ${howTo(`<p>Pre-money includes SAFE and note conversion and any pool top-up; SAFEs convert as post-money SAFEs, notes on the pre-money with simple accrued interest, each at the lower of cap and discounted price; preferred series are pari passu and ${I.newPart || I.priorPart ? 'participating where flagged' + (I.newPartCap ? ` (this round capped at ${numv(I.newPartCap)}x)` : '') : 'non-participating'}, each choosing the better of its preference or converting; debt is paid first. Exit multiple, future rounds and dilution are your assumptions.</p>`, 'Conventions used')}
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
    ${howTo(`<p>Base and upside use your ownership after ${X.I.rounds} further rounds at ${X.I.dil}% dilution, as converted, at ${fmtX(X.I.exitMult)} ARR. The downside runs through the entry waterfall, where the preference does its work, over ${Rt.cases[0].years} years. ${Rt.estimated.length ? `Estimated (edit in Exit scenarios): ${Rt.estimated.join(', ')}${Rt.estimated.includes('base') ? `: today’s ARR grown from ${fmtPct(Rt.growthUsed, 0)} a year, with growth decaying ${Math.round((1 - EXIT_DEFAULTS.keepBase) * 100)}% a year (${Math.round((1 - EXIT_DEFAULTS.keepUp) * 100)}% in the upside)` : ''}. ` : ''}${Rt.probsPartial ? 'Probabilities left blank take the stage defaults, and all three are rescaled to 100%. ' : ''}${Rt.probsEstimated ? `Probabilities are the ${esc(STAGES.find(s => s.id === S.stage).n)} defaults (${Rt.cases.map(c => fmtPct(c.prob * 100, 0)).join(' / ')}), which lean on the downside as venture outcomes do. ` : ''}The VC Method discounts the success-case exit at the target return, which is high because it carries the risk of failure; the First Chicago Method weights the three cases by probability and discounts them at a lower rate (${fmtPct(Rt.fc, 0)}).</p>`, 'How these returns are computed')}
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
  const head = `<div class="block-title">Against your own deals <span class="field-group-hint">${B.total} saved · percentile = share of them this company beats</span></div>${cal.on && cal.used.length ? `<p class="field-hint">Scores are calibrated on your library (rubric ${esc(R.sc.rubric)}).</p>` : ''}`;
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
  return publishedBenchHTML(R) + head + body + dr;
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
  return `<details class="fold"><summary class="block-title">Where the bars come from <span class="field-group-hint">sources, dates and populations</span></summary>
    <p class="field-hint" style="margin-bottom:8px">Every default bar is VCR2’s own calibration for venture-backed companies, not a market statistic. Where a public survey measures the same thing, it is listed with its source, date and population, and with the score that value earns here. Your own library and the Studio can replace any bar.</p>
    ${rows.length ? `<div class="tbl-wrap"><table class="ledger prov-tbl"><thead><tr><th>Metric and bar</th><th>Reference points</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : ''}
    ${calib.length ? `<p class="field-hint" style="margin-top:8px"><b>Calibration, no public statistic to compare with:</b> ${calib.map(esc).join(', ')}.</p>` : ''}</details>`;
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
    <div class="block-title">Score by dimension <span class="field-group-hint">weights set by stage</span></div>
    <div class="tbl-wrap"><table class="dimtbl">
      <thead><tr><th>Dimension</th><th style="text-align:right">Weight</th><th style="text-align:right">Weight covered</th><th style="text-align:right">Score</th><th></th></tr></thead>
      <tbody>${dimRows}</tbody></table></div>
    ${driversHTML(sc)}
    ${whatFor70(R)}
    <details class="fold"><summary class="block-title">Which inputs move the score <span class="field-group-hint">each input ±15%</span></summary>
    ${sens ? tornadoHTML(sens.tornado) : '<div class="suppressed">Not enough scored inputs.</div>'}</details>
    ${sens && sens.gains.length ? `<details class="fold"><summary class="block-title">Biggest single improvements <span class="field-group-hint">${sens.gains.length}</span></summary>
      <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Today</th><th>Good bar</th><th style="text-align:right">Score gain</th></tr></thead>
      <tbody>${sens.gains.map(g => `<tr><td>${esc(g.label)}</td><td class="m">${esc(g.from)}</td><td class="m">${esc(g.to)}</td><td class="m" style="text-align:right;color:var(--green-t)">+${g.gain.toFixed(1)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${paneMetrics(R)}
    ${provenanceHTML(R)}
    <details class="fold"><summary class="block-title">Method</summary><div class="runmeta">
      <span>Rubric</span> ${esc(sc.rubric)} (${RUBRIC.updated}) &nbsp;·&nbsp; <span>Stage profile</span> ${esc(S.stage)} &nbsp;·&nbsp; <span>Run</span> ${esc(R.hash)}<br>
      <span>Method</span> each metric is mapped onto its stage anchors: [poor, acceptable, good, excellent] → [${sx('curve').join(', ')}] when higher is better, mirrored ([excellent, good, acceptable, poor] → [${sx('curve').slice().reverse().join(', ')}]) when lower is better. ${sc.evidenceMode === 'off' ? 'The evidence adjustment is switched off, so evidence only widens the range' : `A score above 50 is then pulled towards 50 by weak evidence (${esc(sc.evidenceMode || 'gentle')} mode)`}, and metrics built from the same inputs share their weight so one fact is not counted several times. Each metric is weighted inside its dimension. Dimensions are combined at the stage weights, with a dimension below ${Math.round(sx('fullCoverage') * 100)}% coverage carrying proportionally less than its full weight. Booleans adjust a dimension by at most ±${sx('boolCap')}. Metrics below the sample size where they carry signal are ${sx('withheldMode') === 'drop' ? 'excluded rather than scored' : sx('withheldMode') === 'neutral' ? 'counted at a neutral 50 with half weight' : 'shrunk towards 50 in proportion to the sample they reached'}. The confidence band widens with thin coverage, material contradictions and weak evidence sources. The same inputs and rubric version always produce this exact score.
    </div></details>`;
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
  return `<p class="field-hint" style="margin-bottom:10px">In this order: open gates, then contradictions, risk patterns and billing-data signals, then missing evidence.</p>
    <div style="display:flex;gap:6px;margin-bottom:9px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-click="founderEmail">Draft the founder email</button><button class="btn btn-ghost btn-sm" data-click="copyQuestions">Copy as a list</button></div>
    <div class="fview">${fbar('Show questions', [...new Set(R.questions.map(qGroup))].map(g => [g, g, R.questions.filter(q => qGroup(q) === g).length]))}
    <div class="qlist">${R.questions.map((q, i) => qItem(q, i, R, qGroup(q))).join('')}</div></div>
    <details class="fold"><summary class="block-title">Documents to request <span class="field-group-hint">${R.requests.length}</span></summary>
    <ol class="req-list">${R.requests.map(r => `<li>${esc(r)}</li>`).join('')}</ol></details>`;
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
  const nM = sc.dimensions.reduce((t, d) => t + d.metrics.length, 0);
  return `<details class="fold" id="sc-metrics"><summary class="block-title">Every scored metric <span class="field-group-hint">${nM}, with its bar and evidence</span></summary>
    ${detailBtn()}
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Value</th><th class="col-d">Bar</th><th style="text-align:right">Score</th><th class="col-d">Evidence</th><th class="col-d">Note</th></tr></thead>
      <tbody>${metricRows || '<tr><td colspan="6" style="color:var(--t2)">No metrics could be scored from the inputs provided.</td></tr>'}</tbody></table></div></details>
    <details class="fold" id="sc-computed"><summary class="block-title">Every computed figure, with its formula <span class="field-group-hint">none typed in: each comes from the underlying figures or the ledger</span></summary>
    ${detailBtn()}
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Value</th><th class="col-d">Formula</th></tr></thead><tbody>${derivedRows}</tbody></table></div></details>`;
}

