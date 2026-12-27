
/* ═══════════════════════════════════════════════════════════════
   OWNER STUDIO — add, edit or remove fields, metrics, checks,
   questions, patterns, requests and texts, then publish them to the
   live site. Reached only through the #studio address.
   Access: sign in with a GitHub token. The Studio opens only when the
   token belongs to the repository owner and has write access, and
   publishing writes radar-config.json into the repository — which no
   one else can do. Drafts stay in the owner's browser until published.
   ═══════════════════════════════════════════════════════════════ */
const GH_API = 'https://api.github.com';
const ST = { token:null, user:null, draft:null, tab:'home', branch:null, sha:null, synced:false, conflict:false };
let CFG_READY = Promise.resolve(false);   /* resolves once the published config has loaded */
/* Business models to offer in editors: the built-ins plus the ones in the draft. */
const modelOpts = () => BASE.models.map(m => [m.id, ((ST.draft && ST.draft.labels && ST.draft.labels.models) || {})[m.id] || m.n]).concat(((ST.draft && ST.draft.models) || []).map(m => [m.id, m.name]));
/* The dimension choices carry the owner's names from the draft (see dimOptsNow). */
const DIM_OPTS = [['','Not scored'],['revenue','Revenue quality'],['capital','Capital efficiency'],['gtm','Go-to-market'],['team','Team'],['market','Market & moat'],['govern','Governance & technical risk']];
const UNIT_OPTS = [['','None'],['$','Dollars ($)'],['%','Percent (%)'],['x','Multiple (x)'],['months','Months'],['count','Count']];
const STAGE_IDS = ['preseed','seed','a','b'];

/* Where Publish writes. Never taken from a draft or an imported file: the path is fixed,
   the repository comes from the site's own address, and the branch from GitHub. */
function repoTarget() {
  /* A GitHub owner or repository name: never a path, and never "." or ".." (the token must only ever reach this one repository). */
  const ok = v => typeof v === 'string' && /^(?!\.+$)[A-Za-z0-9._-]{1,100}$/.test(v);
  let owner = null, repo = null;
  if (typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname)) {
    owner = location.hostname.split('.')[0];
    const seg = location.pathname.split('/').filter(Boolean)[0];
    repo = seg && !/\.html?$/i.test(seg) && ok(seg) ? seg : `${owner}.github.io`;
  }
  owner = owner || (ok(CFG_PUBLISHED.owner) ? CFG_PUBLISHED.owner : 'dsaxel05');
  repo = repo || (ok(CFG_PUBLISHED.repo) ? CFG_PUBLISHED.repo : 'VCR2');
  return { owner, repo, branch:ST.branch || 'main', path:CONFIG_FILE };
}
/* The Studio token lives in this tab's memory only (ST.token): never in any browser storage, so it is gone when the tab closes,
   after 15 minutes without activity, and after a publish. A token an earlier version saved is removed when the page loads. */
const tokenStore = {
  purge() { try { sessionStorage.removeItem('vcr2-gh-token'); localStorage.removeItem('vcr2-gh-token'); } catch (e) {} },
  clear() { this.purge(); try { localStorage.removeItem('vcr2-owner'); } catch (e) {} },
};
tokenStore.purge();
let _ghIdle = 0;
let _ghLast = 0;
function ghIdleOut() { if (!ST.token) return; ST.token = null; ST.user = null; updateStudioLink(); toast('Signed out of the Studio after 15 idle minutes.'); if (location.hash === '#studio') renderStudioGate(); }
function ghTouch() { clearTimeout(_ghIdle); _ghLast = Date.now(); if (ST.token) _ghIdle = setTimeout(ghIdleOut, 15 * 60000); }
if (typeof window !== 'undefined' && window.addEventListener) {
  ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, ghTouch, { passive:true }));
  window.addEventListener('pagehide', () => { ST.token = null; });
}
async function gh(path, opts) {
  if (ST.token && _ghLast && Date.now() - _ghLast > 15 * 60000) { ghIdleOut(); throw new Error('Signed out after 15 minutes without activity.'); }
  let res;
  try { res = await fetch(GH_API + path, Object.assign({ cache:'no-store', headers:{ Accept:'application/vnd.github+json', Authorization:'Bearer ' + ST.token, 'X-GitHub-Api-Version':'2022-11-28' } }, opts || {})); }
  catch (e) { const err = new Error('Could not reach GitHub. Check the connection and try again.'); err.keep = true; throw err; }
  let body = null; try { body = await res.json(); } catch (e) {}
  return { ok:res.ok, status:res.status, body };
}
const b64decodeUtf8 = b64 => new TextDecoder().decode(Uint8Array.from(atob(String(b64).replace(/\s/g, '')), c => c.charCodeAt(0)));
/* Read the committed file straight from the GitHub API — fresher than the site, which can lag a minute. */
async function syncRemote() {
  const t = repoTarget();
  const r = await gh(`/repos/${t.owner}/${t.repo}/contents/${t.path}?ref=${encodeURIComponent(t.branch)}`);
  if (r.status === 404) { ST.sha = null; ST.synced = true; return true; }
  if (!r.ok || !r.body) { ST.synced = false; return false; }
  ST.sha = r.body.sha || null; ST.synced = true;
  if (r.body.content) { try { CFG_PUBLISHED = normalizeConfig(JSON.parse(b64decodeUtf8(r.body.content))); } catch (e) {} }
  return true;
}
const draftBase = { get() { try { return localStorage.getItem('vcr2-studio-base'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('vcr2-studio-base', v || 'none'); } catch (e) {} } };
function loadDraftForEditing() {
  const saved = studioDraft();
  if (saved && draftChangesOf(saved).length) {
    ST.draft = saved;
    ST.conflict = draftBase.get() !== (ST.sha || 'none');
  } else {
    ST.draft = normalizeConfig(JSON.parse(JSON.stringify(CFG_PUBLISHED)));
    draftBase.set(ST.sha); ST.conflict = false;
  }
}
/* The Studio opens only for the repository owner with write access. */
async function studioSignIn(token) {
  ST.token = token.trim();
  const t = repoTarget();
  const fail = (msg, keep) => { const e = new Error(msg); e.keep = !!keep; return e; };
  const me = await gh('/user');
  if (!me.ok) {
    if (me.status === 401) throw fail('GitHub rejected this token. Check that you copied all of it and that it has not expired.');
    throw fail(`GitHub answered ${me.status}. Try again in a minute.`, true);
  }
  if (String(me.body.login).toLowerCase() !== String(t.owner).toLowerCase())
    throw fail(`This token belongs to @${me.body.login}. Only @${t.owner}, the owner of this site, can open the Studio.`);
  const repo = await gh(`/repos/${t.owner}/${t.repo}`);
  if (!repo.ok) {
    if (repo.status === 404 || repo.status === 403) throw fail(`The token cannot see ${t.owner}/${t.repo}. When creating it, choose “Only select repositories” → ${t.repo}.`);
    throw fail(`GitHub answered ${repo.status} for the repository. Try again in a minute.`, true);
  }
  if (repo.body.permissions && repo.body.permissions.push === false) throw fail('This token cannot write to the repository. Set “Contents” to “Read and write” when creating it.');
  ST.user = me.body.login;
  ST.branch = (repo.body && typeof repo.body.default_branch === 'string' && repo.body.default_branch) || 'main';
  ghTouch();
  try { localStorage.setItem('vcr2-owner', ST.user); } catch (e) {}
  updateStudioLink();
  if (await syncRemote()) refreshAfterConfig();
  return true;
}
function studioSignOut() {
  tokenStore.clear(); ST.token = null; ST.user = null; updateStudioLink();
  toast('Signed out of the Studio.'); leaveStudio();
}

/* ── Draft state ── */
function saveStudioDraft() {
  if (typeof studioTrack === 'function') studioTrack();
  try { localStorage.setItem('vcr2-studio-draft', JSON.stringify(ST.draft)); } catch (e) {}
  if (previewOn()) refreshAfterConfig();
  renderStudioStatus();
}
function setPreview(on) {
  try { localStorage.setItem('vcr2-studio-preview', on ? '1' : '0'); } catch (e) {}
  if (on) saveStudioDraft();
  refreshAfterConfig();
  renderStudioStatus();
  toast(on ? 'Previewing your draft in this browser only. Visitors still see the live version.' : 'Back to the live version.');
}
function refreshAfterConfig() {
  const onSection = $id('page-section').classList.contains('active');
  if (onSection) saveSec();
  const curId = SECTIONS[S.section] ? SECTIONS[S.section].id : null;
  applyConfig(effectiveConfig());
  /* Adding or removing the custom section shifts positions: stay on the same section. */
  let idx = curId ? SECTIONS.findIndex(s => s.id === curId) : -1;
  if (idx < 0) idx = Math.min(S.section, SECTIONS.length - 1);
  while (idx < SECTIONS.length - 1 && sectionHidden(SECTIONS[idx])) idx++;
  S.section = Math.max(0, idx);
  buildNav(); updateProgress(); renderPreviewBanner(); updateStudioLink();
  if (typeof acctRenderButton === 'function') acctRenderButton();   /* the sign-in methods come with the published configuration, after start-up */
  if (typeof introStats === 'function') introStats();
  if ($id('page-setup') && $id('page-setup').classList.contains('active')) { buildStages(); buildTypes(); }
  if (onSection && SECTIONS[S.section]) renderSection(S.section);
  if (S.result && $id('page-result').classList.contains('active')) { S.result = Object.assign(assessUI(), { memo:S.result.memo }); renderResult(S.result); }
}
/* The sidebar link appears only in a browser where the owner has signed in before. */
function updateStudioLink() {
  const el = $id('studio-link'); if (!el) return;
  let on = false; try { on = !!localStorage.getItem('vcr2-owner'); } catch (e) {}
  el.style.display = on ? '' : 'none';
}
const stripMeta = c => { const x = JSON.parse(JSON.stringify(c)); delete x.updated; return x; };
function draftChanges() { return ST.draft ? draftChangesOf(ST.draft) : []; }
function draftChangesOf(draft) {
  const sortHidden = c => { Object.keys(c.hidden || {}).forEach(k => c.hidden[k].sort()); return c; };
  const a = sortHidden(stripMeta(normalizeConfig(draft))), b = sortHidden(stripMeta(normalizeConfig(CFG_PUBLISHED)));
  const areas = [];
  Object.keys(EMPTY_CONFIG()).filter(k => !['version','updated','owner','repo','branch','path'].includes(k)).forEach(k => {
    if (canonJSON(a[k]) !== canonJSON(b[k])) areas.push(k);
  });
  return areas;
}
function renderPreviewBanner() {
  let el = $id('preview-banner');
  if (!previewOn()) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'preview-banner'; el.className = 'preview-banner'; el.setAttribute('data-no-text-edit', ''); document.body.appendChild(el); }
  setHTML(el, `Previewing your unpublished Studio draft: visitors see the live version. <a href="#studio" data-click="goStudio">Open Studio</a> · <a href="#" data-click="setPreview" data-a="#false">Stop preview</a>`);
}

/* ── Entry ── */
function goStudio() { if (location.hash === '#studio') openStudio(); else location.hash = 'studio'; }
function leaveStudio() { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } showPage('intro'); }
async function openStudio() {
  showPage('studio');
  if (!ST.user) renderStudioGate('Loading…');
  await CFG_READY;
  if (ST.user) { try { if (await syncRemote()) refreshAfterConfig(); } catch (e) {} }
  if (!ST.user) { renderStudioGate(); return; }
  loadDraftForEditing();
  renderStudio();
}
function renderStudioGate(busy, err) {
  const t = repoTarget();
  setHTML($id('studio-content'), `
    <div class="studio-gate">
      <div class="pg-eyebrow">Owner Studio</div>
      <h2 class="pg-title">Only the owner of ${esc(t.owner)}/${esc(t.repo)} can open this</h2>
      <p class="pg-desc">Sign in with a GitHub token. The Studio checks with GitHub that the token belongs to <b>@${esc(t.owner)}</b> and has write access to the repository. Changes are published by committing <code>${esc(t.path)}</code> to the repository, which nobody else can do.</p>
      ${busy ? `<div class="suppressed">${esc(busy)}</div>` : `
      ${err ? `<div class="warnstrip"><span>⚠</span><div>${esc(err)}</div></div>` : ''}
      <label class="form-lbl" for="gh-token">GitHub token</label>
      <input class="form-inp" id="gh-token" type="password" autocomplete="off" spellcheck="false" data-lpignore="true" data-1p-ignore data-bwignore placeholder="github_pat_…">
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-primary" id="gh-signin">Sign in</button><button class="btn btn-ghost" data-click="leaveStudio">Back to the app</button></div>
      <details class="paste" style="margin-top:14px" open><summary>How to create the token (one minute)</summary>
        <ol class="howto">
          <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> (signed in as ${esc(t.owner)}).</li>
          <li>Name it <i>VCR2 Studio</i>. Set <b>Expiration</b> to <b>7 days</b> (custom date), not “No expiration”. When it expires, create a new one the same way.</li>
          <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> → <b>${esc(t.repo)}</b>.</li>
          <li>Under <b>Permissions → Repository permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Nothing else: leave every other permission at <b>No access</b>.</li>
          <li>Click <b>Generate token</b>, copy it, and paste it above.</li>
        </ol>
        <p class="field-hint">The token stays in this tab’s memory only, is never saved, and goes only to api.github.com. You are signed out on closing the tab, after 15 idle minutes and after each publish. Anyone can see the site; only this token can change it. <b>Treat it like a password to the whole site.</b> Use a 7-day token limited to <b>${esc(t.owner)}/${esc(t.repo)}</b> with <b>Contents: Read and write</b> only.</p>
      </details>`}
    </div>`);
  const b = $id('gh-signin');
  if (b) b.onclick = async () => {
    const v = $id('gh-token').value;
    if (v.trim().length < 20) { toast('Paste the full token.', 'err'); return; }
    b.disabled = true; b.textContent = 'Checking…';
    try { await studioSignIn(v); loadDraftForEditing(); renderStudio(); toast(`Signed in as @${ST.user}.`); }
    catch (e) { ST.token = null; renderStudioGate(null, e.message); }
  };
}

/* ── Main Studio page ── */
const STUDIO_GROUPS = [
  ['Start', [['home','Start here'],['differs','What differs from built-in'],['advanced','Advanced (JSON)']]],
  ['How companies are judged', [['standards','Healthy ranges'],['answers','Scored answers'],['scoring','Weights & rules'],['constants','Scoring constants'],['defaults','Defaults & assumptions']]],
  ['Add your own', [['fields','Inputs'],['metrics','Metrics'],['checks','Checks'],['gates','Deal-breakers'],['questions','Questions'],['patterns','Red flags & strengths'],['requests','Document requests'],['checklist','Checklist'],['benchmarks','Benchmark data'],['models','Business models'],['dimensions','Scoring dimensions'],['stages','Stages']]],
  ['Built-in items', [['builtins','Switch on or off'],['labels','Rename'],['details','Built-in details'],['triggers','Red-flag triggers'],['tolerances','Check tolerances']]],
  ['Site', [['market','Market data'],['accounts','Accounts (sign-in)'],['smartfill','Smart fill (documents)'],['look','Look & feel'],['texts','Home page texts'],['anytext','Edit any text'],['help','Formula help']]],
];
function renderStudio() {
  const t = repoTarget();
  if (typeof studioResetTrack === 'function') studioResetTrack();
  setHTML($id('studio-content'), `
    <div class="studio-head">
      <div>
        <div class="pg-eyebrow">Owner Studio · @${esc(ST.user)}</div>
        <h2 class="pg-title">Shape the engine</h2>
        <p class="pg-desc" style="margin-bottom:8px">Add what investors ask for, switch off what they don’t, and publish. Everything here is saved as a draft in this browser until you publish it to <code>${esc(t.owner)}/${esc(t.repo)}</code>.</p>
      </div>
    </div>
    <div class="studio-bar">
      <div id="studio-status" class="studio-status"></div>
      <div class="studio-actions">
        <label class="api-check"><input type="checkbox" id="st-preview" ${previewOn() ? 'checked' : ''} data-change="setPreview"> Preview draft in this browser</label>
        <button class="btn btn-ghost btn-sm" id="st-undo" data-click="studioUndo" ${ST.undo && ST.undo.length ? '' : 'disabled'} title="Ctrl+Z">Undo</button>
        <button class="btn btn-ghost btn-sm" id="st-redo" data-click="studioRedo" ${ST.redo && ST.redo.length ? '' : 'disabled'} title="Ctrl+Y">Redo</button>
        <button class="btn btn-primary btn-sm" data-click="reviewPublish">Publish to the live site</button>
        <button class="btn btn-ghost btn-sm" data-click="openHistory">Publish history</button>
        <button class="btn btn-ghost btn-sm" data-click="downloadDraft">Download config</button>
        <button class="btn btn-ghost btn-sm" data-click="importDraft">Import config</button>
        <button class="btn btn-ghost btn-sm" data-click="discardDraft">Discard draft</button>
        <button class="btn btn-ghost btn-sm" data-click="studioSignOut">Sign out</button>
      </div>
    </div>
    ${ST.conflict ? `<div class="warnstrip" id="st-conflict"><span>⚠</span><div>The live configuration was changed after this draft was started, from another device or directly on GitHub. Publishing this draft would replace those changes.
      <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-click="startFromLive">Start again from the live version</button><button class="btn btn-ghost btn-sm" data-click="keepDraftOverLive">Keep my draft</button></div></div></div>` : ''}
    <div class="studio-body"><nav class="studio-nav studio-tabs" aria-label="Studio index">${STUDIO_GROUPS.map(([g, tabs]) => `<div class="sn-group"><div class="sn-h">${esc(g)}</div><div class="sn-items">${tabs.map(([id, l]) => `<button class="rtab${ST.tab === id ? ' active' : ''}" data-click="studioTab" data-a="${esc(id)}">${esc(l)}</button>`).join('')}</div></div>`).join('')}</nav>
    <div id="studio-pane"></div></div>`);
  renderStudioStatus(); renderStudioPane();
}
function studioTab(id) { ST.tab = id; document.querySelectorAll('.studio-tabs .rtab').forEach(b => b.classList.toggle('active', b.dataset.a === id)); renderStudioPane();
  const p = $id('studio-pane'); if (p && p.getBoundingClientRect().top < 0) p.scrollIntoView({ block:'start' }); }
function renderStudioStatus() {
  const el = $id('studio-status'); if (!el || !ST.draft) return;
  const ch = draftChanges();
  const NAMES = { fields:'inputs', metrics:'metrics', checks:'checks', gates:'deal-breakers', questions:'questions', patterns:'red flags', requests:'document requests', checklist:'checklist',
    benchmarks:'benchmark data', models:'business models', hidden:'built-in items', labels:'renamed items', thresholds:'healthy ranges', metricWeights:'metric weights', stageWeights:'dimension weights',
    categorical:'scored answers', booleans:'yes/no points', checkTol:'check tolerances', patternParams:'red-flag triggers', defaults:'defaults', settings:'scoring rules', branding:'home page texts', look:'look & feel', texts:'text replacements' };
  setHTML(el, ch.length ? `<span class="pill amber">draft</span> Unpublished changes: ${ch.map(k => esc(NAMES[k] || k)).join(', ')}` : `<span class="pill green">live</span> The live site matches your draft${CFG_PUBLISHED.updated ? ` · last published ${esc(new Date(CFG_PUBLISHED.updated).toLocaleString('en-GB'))}` : ''}`);
}
function renderStudioPane() {
  const el = $id('studio-pane'); if (!el) return;
  const R = { home:paneStHome, fields:paneStFields, metrics:paneStMetrics, checks:paneStChecks, gates:paneStGates, questions:paneStQuestions, patterns:paneStPatterns, requests:paneStRequests, checklist:paneStChecklist,
    benchmarks:paneStBenchmarks, models:paneStModels, answers:paneStAnswers, defaults:paneStDefaults, triggers:paneStTriggers, tolerances:paneStTolerances,
    builtins:paneStBuiltins, labels:paneStLabels, scoring:paneStScoring, standards:paneStStandards, look:paneStLook, market:paneStMarket, accounts:paneStAccounts, texts:paneStTexts, anytext:paneStAnyText, constants:paneStConstants, details:paneStDetails, differs:paneStDiffers, advanced:paneStAdvanced, dimensions:paneStDimensions, stages:paneStStages, help:paneStHelp, smartfill:paneStSmartfill };
  setHTML(el, (R[ST.tab] || paneStHome)());
}
const stEmpty = (what, btn) => `<div class="empty-card"><h3>No ${esc(what)} yet</h3><p>Add one and it appears for every visitor once you publish.</p>${btn}</div>`;
const rowActions = (kind, i) => `<td style="white-space:nowrap;text-align:right"><button class="btn btn-ghost btn-sm" data-click="editItem" data-a="${esc(kind)}" data-b="#${i}">Edit</button> <button class="btn btn-ghost btn-sm" data-click="moveItem" data-a="${esc(kind)}" data-b="#${i}" data-c="#-1" aria-label="Move up">↑</button> <button class="btn btn-ghost btn-sm" data-click="deleteItem" data-a="${esc(kind)}" data-b="#${i}" aria-label="Delete">Delete</button></td>`;

function paneStFields() {
  const L = ST.draft.fields, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="fields" data-b="#-1">Add a field</button>`;
  return `<p class="pg-desc">Fields are the inputs people fill in on the evidence form. Use them for anything an investor wants captured, a new KPI, a yes/no diligence item, a choice list. Their names can be used in formulas.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Label</th><th>Name in formulas</th><th>Section</th><th>Type</th><th></th></tr></thead><tbody>
      ${L.map((f, i) => `<tr><td>${esc(f.label)}${f.required ? ' <span class="pill red">required</span>' : ''}</td><td class="m">${esc(f.id)}</td><td>${esc(sectionLabel(f.section))}</td><td>${esc(typeLabel(f))}</td>${rowActions('fields', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('custom fields', add)}`;
}
function paneStMetrics() {
  const L = ST.draft.metrics, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="metrics" data-b="#-1">Add a metric</button>`;
  return `<p class="pg-desc">Metrics are computed from fields and other metrics with a formula. Give one a dimension and stage thresholds and it is scored like any built-in metric; leave the dimension empty and it is shown but not scored.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Formula</th><th>Scored in</th><th>Value now</th><th></th></tr></thead><tbody>
      ${L.map((m, i) => { const v = previewValue(m.formula, m.key); return `<tr><td>${esc(m.label)}<div class="field-hint">${esc(m.key)}</div></td><td class="m">${esc(m.formula)}</td><td>${esc((dimOptsNow().concat(dimensionChoices()).find(d => d[0] === m.dim) || dimOptsNow()[0])[1])}${m.dim ? ` · ${m.dir === 'lo' ? 'lower' : 'higher'} is better` : ''}</td><td class="m">${esc(fmtPreview(v, m.unit))}</td>${rowActions('metrics', i)}</tr>`; }).join('')}</tbody></table></div>` : stEmpty('custom metrics', add)}`;
}
function paneStChecks() {
  const L = ST.draft.checks, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="checks" data-b="#-1">Add a check</button>`;
  return `<p class="pg-desc">A check compares something the company states with something VCR2 computes. It lands in verification, the findings and the question list, and counts towards blocking the score when it is material.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Check</th><th>Stated field</th><th>Computed as</th><th>Tolerance</th><th></th></tr></thead><tbody>
      ${L.map((c, i) => `<tr><td>${esc(c.title)}</td><td class="m">${esc(c.stated)}</td><td class="m">${esc(c.computed)}</td><td class="m">${esc(c.tol)}${c.mode === 'pts' ? ' pts' : '%'} / ${esc(c.hard)}${c.mode === 'pts' ? ' pts' : '%'}</td>${rowActions('checks', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('custom checks', add)}`;
}
function paneStQuestions() {
  const L = ST.draft.questions, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="questions" data-b="#-1">Add a question</button>`;
  return `<p class="pg-desc">Questions go into the question list and the founder email. Leave the condition empty to always ask; add one to ask only when it applies, for example <code>nrr &lt; 100</code> or <code>model == 'fintech'</code>.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Question</th><th>Asked when</th><th>Priority</th><th></th></tr></thead><tbody>
      ${L.map((q, i) => `<tr><td>${esc(q.text)}</td><td class="m">${esc(q.when || 'always')}</td><td>${esc(q.priority || 'normal')}</td>${rowActions('questions', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('custom questions', add)}`;
}
function paneStPatterns() {
  const L = ST.draft.patterns, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="patterns" data-b="#-1">Add a pattern</button>`;
  return `<p class="pg-desc">Patterns are the risk and strength cards in the Risks section of the report. A pattern fires when its condition is true. Combine several metrics with <code>and</code> / <code>or</code>.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Pattern</th><th>Fires when</th><th>Type</th><th></th></tr></thead><tbody>
      ${L.map((p, i) => `<tr><td>${esc(p.title)}</td><td class="m">${esc(p.when)}</td><td>${esc(p.sev === 'red' ? 'risk' : p.sev === 'green' ? 'strength' : 'watch')}</td>${rowActions('patterns', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('custom patterns', add)}`;
}
function paneStRequests() {
  const L = ST.draft.requests, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="requests" data-b="#-1">Add a request</button>`;
  return `<p class="pg-desc">Document requests appear under “Documents to request”, in the IC memo and in the founder email.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Request</th><th>Asked when</th><th></th></tr></thead><tbody>
      ${L.map((r, i) => `<tr><td>${esc(r.text)}</td><td class="m">${esc(r.when || 'always')}</td>${rowActions('requests', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('custom requests', add)}`;
}
function paneStChecklist() {
  const L = ST.draft.checklist, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="checklist" data-b="#-1">Add a checklist item</button>`;
  return `<p class="pg-desc">The diligence checklist in every report lists what investors ask for at each stage. Add the items your fund always requests; switch built-in ones off under “Switch on or off”.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Item</th><th>Category</th><th>From</th><th></th></tr></thead><tbody>
      ${L.map((c, i) => `<tr><td>${esc(c.text)}</td><td>${esc(c.category || 'Financial')}</td><td>${esc((STAGES.find(s => s.id === c.from) || STAGES[0]).n)}</td>${rowActions('checklist', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('checklist items of your own', add)}`;
}
function editChecklist(c, i) {
  openModal(i >= 0 ? 'Edit checklist item' : 'Add a checklist item', `
    ${edRow('Item', `<textarea class="intake-ta" id="ed-text" style="min-height:60px" placeholder="e.g. Signed customer contracts for the top ten accounts">${esc(c.text || '')}</textarea>`)}
    ${edRow('Category', `<input class="form-inp" id="ed-cat" list="cl-cats" value="${esc(c.category || 'Financial')}"><datalist id="cl-cats">${CL_CATS.concat((ST.draft.checklist || []).map(x => x.category)).filter((x, i, a) => x && a.indexOf(x) === i).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`, 'Pick one, or type a new category name.')}
    ${edRow('Asked from this stage on', `<select class="field-select" id="ed-from">${optionList(STAGES.map(s => [s.id, s.n]), c.from || 'preseed')}</select>`)}
    ${edRow('Why it matters (optional)', `<input class="form-inp" id="ed-why" value="${esc(c.why || '')}">`)}`,
    [{ label:'Save item', primary:true, onClick:() => {
      const text = val('ed-text').trim(); if (!text) { toast('Write the item.', 'err'); return; }
      commitItem('checklist', i, { id:c.id || 'cl_' + slug(text).slice(0, 24) + '_' + Date.now().toString(36).slice(-4), text, category:val('ed-cat').trim() || 'Financial', from:val('ed-from'), why:val('ed-why').trim() });
    } }]);
}
function paneStBuiltins() {
  const H = ST.draft.hidden;
  const toggles = (kind, items, note) => `<div class="bi-group"><div class="block-title">${esc(note)}</div><div class="bi-grid">${items.map(([id, label]) =>
    `<label class="bi"><input type="checkbox" ${H[kind].includes(id) ? '' : 'checked'} data-change="toggleBuiltin" data-a="${esc(kind)}" data-b="${esc(id)}"> <span>${esc(label)}</span></label>`).join('')}</div></div>`;
  const secItems = SECTIONS.filter(s => s.id !== 'custom').map(s => [s.id, s.label]);
  const fieldGroups = BASE.sectionFields.map(b => { const sec = SECTIONS.find(s => s.id === b.id); return toggles('fields', b.fields.map(f => [f.id, f.lbl]), `Fields: ${sec ? sec.label : b.id}`); }).join('');
  const metricItems = Object.keys(BASE.dlabel).map(k => [k, metricName(k)]);
  return `<p class="pg-desc">Untick anything you do not want. Hidden items disappear from the form, the scoring, the report, the memo and the question list for every visitor once you publish. Nothing is deleted: tick it again to bring it back.</p>
    ${toggles('sections', secItems, 'Evidence sections')}
    ${toggles('metrics', metricItems.concat(CAT_DEFS.map(([k, , l]) => ['cat_' + k, l + ' (scored answer)'])), 'Scored metrics')}
    ${toggles('checks', BUILTIN.checks, 'Consistency checks')}
    ${toggles('forensics', BUILTIN.forensics, 'Forensic tests')}
    ${toggles('patterns', BUILTIN.patterns, 'Patterns')}
    ${toggles('questions', BUILTIN.questions, 'Question families')}
    ${toggles('requests', BUILTIN.requests, 'Document requests')}
    ${toggles('gates', BUILTIN.gates, 'Gates that block the score')}
    ${toggles('models', BASE.models.map(m => [m.id, m.n]), 'Business models offered on the setup page')}
    ${toggles('stages', ['preseed', 'seed', 'a', 'b'].map(s => [s, BASE.stageName[s]]), 'Stages offered on the setup page')}
    <details class="paste" style="margin-top:10px"><summary>Diligence checklist items (${BUILTIN.checklist.length})</summary>${toggles('checklist', BUILTIN.checklist, 'Checklist')}</details>
    <details class="paste" style="margin-top:10px"><summary>Individual fields (${BASE.sectionFields.reduce((a, b) => a + b.fields.length, 0)})</summary>${fieldGroups}</details>`;
}
function toggleBuiltin(kind, id, on) {
  const L = ST.draft.hidden[kind];
  const i = L.indexOf(id);
  if (on && i >= 0) L.splice(i, 1);
  if (!on && i < 0) L.push(id);
  saveStudioDraft();
}
function paneStLabels() {
  const L = ST.draft.labels;
  const row = (kind, id, base, cur, ph) => `<tr data-q="${esc((id + ' ' + base).toLowerCase())}"><td class="m" style="white-space:nowrap">${esc(id)}</td><td>${esc(base || '')}</td>
    <td><input class="form-inp lbl-inp" value="${esc(cur || '')}" placeholder="${esc(ph || 'Keep the built-in text')}" data-change="setLabel" data-a="${esc(kind)}" data-b="${esc(id)}"></td></tr>`;
  const fieldRows = BASE.sectionFields.flatMap(b => b.fields.map(f => row('fields', f.id, BASE.flabel[f.id], L.fields[f.id]))).join('');
  const hintRows = BASE.sectionFields.flatMap(b => b.fields.map(f => row('hints', f.id, BASE.fhint[f.id] || 'n/a', L.hints[f.id], 'Keep the built-in hint'))).join('');
  const metricRows = Object.keys(BASE.dlabel).map(k => row('metrics', k, BASE.dlabel[k], L.metrics[k])).join('');
  const secRows = BASE.sectionFields.map(b => row('sections', b.id, BASE.slabel[b.id], L.sections[b.id])).join('');
  const dimRows = Object.keys(BASE.dimlabel).map(k => row('dims', k, BASE.dimlabel[k], L.dims[k])).join('');
  const patRows = BUILTIN.patterns.map(([id, t]) => row('patterns', id, t, L.patterns[id])).join('');
  const gateRows = RUBRIC.gates.map(g => row('gates', g.id, BASE.gtitle[g.id], L.gates[g.id])).join('')
    + row('gates', 'reconcile', 'Figures do not reconcile (the title starts with the number of contradictions)', L.gates.reconcile);
  const clRows = DILIGENCE.map(d => row('checklist', d.id, d.text, L.checklist[d.id])).join('');
  const modelRows = BASE.models.map(m => row('models', m.id, m.n, (L.models || {})[m.id])).join('');
  const calibRows = BASE.models.map(m => row('calib', m.id, CALIB_NOTE[m.calib], (L.calib || {})[m.id], 'Keep the built-in note')).join('');
  const evRows = EVIDENCE.map((e, i) => row('evidence', e.id === '' ? 'unverified' : e.id, BASE.evlabel[i], (L.evidence || {})[e.id === '' ? 'unverified' : e.id])).join('');
  const checkRows = BUILTIN.checks.map(([id, t]) => row('checks', id, t, (L.checks || {})[id])).join('');
  const sdescRows = BASE.sectionFields.map(b => row('sdescs', b.id, BASE.sdesc[b.id] || 'n/a', (L.sdescs || {})[b.id], 'Keep the built-in description')).join('');
  const n = LABEL_KINDS.reduce((a, k) => a + Object.keys(L[k] || {}).length, 0);
  const tbl = (title, rows, open) => `<details class="paste" style="margin-top:9px"${open ? ' open' : ''}><summary>${esc(title)}</summary><div class="tbl-wrap lbl-tbl"><table class="ledger"><thead><tr><th>Name</th><th>Built-in text</th><th>Your text</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  return `<p class="pg-desc">Use the words your investors use. A new label replaces the built-in one everywhere, the form, the report, the memo and the question list. Fields, metrics, sections, dimensions, red flags, deal-breakers and checklist items can all be renamed. Names used in formulas never change. Leave a box empty to keep the built-in text.${n ? ` <b>${n}</b> item${n === 1 ? '' : 's'} renamed.` : ''}</p>
    <input class="form-inp" placeholder="Search by name or label…" data-input="filterLabels" style="max-width:420px;margin-bottom:9px">
    <div class="block-title">Field labels</div>
    <div class="tbl-wrap lbl-tbl"><table class="ledger"><thead><tr><th>Name</th><th>Built-in label</th><th>Your label</th></tr></thead><tbody>${fieldRows}</tbody></table></div>
    <div class="block-title" style="margin-top:14px">Metric labels</div>
    <div class="tbl-wrap lbl-tbl"><table class="ledger"><thead><tr><th>Name</th><th>Built-in label</th><th>Your label</th></tr></thead><tbody>${metricRows}</tbody></table></div>
    <details class="paste" style="margin-top:14px"><summary>Field hints (the small text under each field)</summary>
      <div class="tbl-wrap lbl-tbl"><table class="ledger"><thead><tr><th>Name</th><th>Built-in hint</th><th>Your hint</th></tr></thead><tbody>${hintRows}</tbody></table></div></details>
    ${tbl('Evidence section names', secRows)}
    ${tbl('Evidence section descriptions (the line under each section title)', sdescRows)}
    ${tbl('Dimension names (revenue quality, team…)', dimRows)}
    ${tbl('Red flag and strength titles', patRows)}
    ${tbl('Built-in deal-breaker titles', gateRows)}
    ${tbl('Checklist items', clRows)}
    ${tbl('Business model names', modelRows)}
    ${tbl('Notes shown under the business model cards', calibRows)}
    ${tbl('Evidence source names (verbal, deck, bank…)', evRows)}
    ${tbl('Consistency check titles', checkRows)}`;
}
function setLabel(kind, id, v) { const t = String(v || '').trim(); ST.draft.labels[kind] = ST.draft.labels[kind] || {}; if (t) ST.draft.labels[kind][id] = t; else delete ST.draft.labels[kind][id]; saveStudioDraft(); renderStudioStatus(); }
function filterLabelRowsOpen(q) { if (String(q || '').trim()) document.querySelectorAll('#studio-pane details.paste').forEach(d => d.open = true); }
function filterLabelRows(q) { q = String(q || '').trim().toLowerCase(); document.querySelectorAll('.lbl-tbl tbody tr').forEach(r => r.style.display = !q || r.dataset.q.includes(q) ? '' : 'none'); }
function paneStScoring() {
  const s = ST.draft.settings, minN = Object.assign({}, BASE.minN, s.minN || {}), ns = Object.assign({}, BASE.nextStage, s.nextStage || {});
  const num = (id, v, step, onch) => `<input class="st-num" type="number" step="${step || 'any'}" value="${v == null ? '' : esc(v)}" ${onch}>`;
  const dims = ['revenue','capital','gtm','team','market','govern'].concat(ST.draft.dimensions.map(d => d.id));
  const dimName = d => (ST.draft.dimensions.find(x => x.id === d) || {}).label || DIM_LABEL[d];
  const sw = st => Object.assign({}, BASE.weights[st], ST.draft.stageWeights[st] || {});
  return `
    <div class="block-title">How evidence counts</div>
    <p class="field-hint" style="margin-bottom:6px">A score above 50 is pulled towards 50 in proportion to how weak its evidence is (a founder’s word, an untagged figure) and fully kept when it rests on bank records, a billing export or audited accounts. Scores below 50 are never pulled up: bad news is believed as stated.</p>
    <div class="st-row"><span>Evidence adjustment</span><select class="st-num" style="width:auto" data-change="setSettingStr" data-a="evidenceMode">
      ${[['gentle','Gentle (recommended): unverified good news keeps about 60% of its lead'],['strict','Strict: good news keeps only its evidence share'],['off','Off: evidence only widens the range']].map(([v, l]) => `<option value="${v}" ${(s.evidenceMode || 'gentle') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="st-row"><span>Customer lifetime cap for LTV (years)</span>${num('ltv', s.ltvCapYears != null ? s.ltvCapYears : 5, 'any', 'data-change="setSetting" data-a="ltvCapYears"')}</div>
    <div class="st-row"><span>Overlap cap: related metrics together weigh at most this many times their largest member (0 = off)</span>${num('corr', s.correlationCap != null ? s.correlationCap : 2, 'any', 'data-change="setSetting" data-a="correlationCap"')}</div>
    ${corrPanel()}
    <div class="block-title" style="margin-top:14px">Deal conventions</div>
    <p class="field-hint" style="margin-bottom:6px">What a convertible note’s valuation cap is measured on. The first is the usual reading of a pre-money cap; the second shields the note from SAFE and pool dilution, as VCR2 did before 5.0.</p>
    <div class="st-row"><span>Note valuation cap is measured on</span><select class="st-num" style="width:auto" data-change="setSettingStr" data-a="noteCapBasis">
      ${[['existing','The existing shares (recommended)'],['block','The whole pre-money block, including SAFE shares and the pool top-up']].map(([v, l]) => `<option value="${v}" ${(s.noteCapBasis || 'existing') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="block-title" style="margin-top:14px">Blocking</div>
    <div class="st-row"><span>Withhold the score after this many material contradictions</span>${num('ba', s.blockAfter != null ? s.blockAfter : 3, 1, 'data-change="setSetting" data-a="blockAfter"')}</div>
    <div class="block-title" style="margin-top:14px">Minimum sample sizes</div>
    <p class="field-hint" style="margin-bottom:6px">Below these, a metric is shown but not scored.</p>
    ${[['retention','Customers a year ago, for NRR / GRR / quick ratio'],['unit_economics','New customers, for CAC payback and LTV:CAC'],['quota','Quota-carrying reps'],['growth_base','Opening ARR for a growth rate ($)'],['arr_per_fte','Headcount for ARR per employee'],['magic_number','ARR for the magic number ($)'],['pmf_survey','Survey responses for the product-market-fit test']]
      .map(([k, l]) => `<div class="st-row"><span>${esc(l)}</span>${num(k, minN[k], 'any', `data-change="setMinN" data-a="${esc(k)}"`)}</div>`).join('')}
    <div class="block-title" style="margin-top:14px">Next-stage ARR bar used by the simulation</div>
    ${STAGE_IDS.map(st => `<div class="st-row"><span>${esc(STAGES.find(x => x.id === st).n)}</span>${num(st, ns[st], 'any', `data-change="setNextStage" data-a="${esc(st)}"`)}</div>`).join('')}
    <p class="field-hint">Leave Series B+ empty to use twice the current ARR.</p>
    <div class="block-title" style="margin-top:14px">Dimension weights by stage</div>
    <p class="field-hint" style="margin-bottom:6px">Any numbers: each stage is rescaled to 100%.</p>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Stage</th>${dims.map(d => `<th>${esc(dimName(d))}</th>`).join('')}<th></th></tr></thead><tbody>
      ${STAGE_IDS.map(st => `<tr><td>${esc(STAGES.find(x => x.id === st).n)}</td>${dims.map(d => `<td>${num(d, sw(st)[d] != null ? Math.round(sw(st)[d] * 1000) / 10 : 10, 'any', `data-change="setStageWeight" data-a="${esc(st)}" data-b="${esc(d)}"`)}</td>`).join('')}<td>${ST.draft.stageWeights[st] && Object.keys(ST.draft.stageWeights[st]).length ? `<button class="btn btn-ghost btn-sm" data-click="resetStageWeights" data-a="${esc(st)}">Back to built-in</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="field-hint" style="margin-top:14px">What counts as healthy for each metric is in the <a href="#" data-click="studioTab" data-a="standards">Healthy ranges</a> tab.</p>`;
}
/* Metrics measured together: each metric is in one group or none. The overlap cap above limits how much a group can weigh. */
function corrDraft() { const g = ST.draft.settings.correlationGroups; return JSON.parse(JSON.stringify(g && typeof g === 'object' ? g : CORR_GROUPS)); }
function corrSave(g) {
  const same = JSON.stringify(Object.keys(g).sort().map(k => [k, g[k].slice().sort()])) === JSON.stringify(Object.keys(CORR_GROUPS).sort().map(k => [k, CORR_GROUPS[k].slice().sort()]));
  if (same) delete ST.draft.settings.correlationGroups; else ST.draft.settings.correlationGroups = g;
  saveStudioDraft(); renderStudioPane();
}
function corrPanel() {
  const g = corrDraft(), names = Object.keys(g);
  const keys = [...new Set(Object.keys(RUBRIC.thresholds).concat(...names.map(n => g[n])).concat((ST.draft.metrics || []).map(m => m.key)))];
  const label = k => DLABEL[k] || ((ST.draft.metrics || []).find(m => m.key === k) || {}).label || k;
  const of = k => names.find(n => g[n].includes(k)) || '';
  const rows = keys.sort((a, b) => label(a).localeCompare(label(b))).map(k => `<tr><td>${esc(label(k))}</td><td><select class="st-num" style="width:auto" aria-label="Group of ${esc(label(k))}" data-change="setCorrMember" data-a="${esc(k)}">
      <option value="">Measured alone</option>${names.map(n => `<option value="${esc(n)}"${of(k) === n ? ' selected' : ''}>${esc(n.replace(/_/g, ' '))}</option>`).join('')}</select></td></tr>`).join('');
  const changed = !!ST.draft.settings.correlationGroups;
  return `<div class="block-title" style="margin-top:14px">Metrics measured together</div>
    <p class="field-hint" style="margin-bottom:6px">Several metrics can say the same thing (growth and quick ratio, for example). Metrics in one group count as one signal: together they weigh at most the overlap cap above times the largest of them. A group needs two metrics to do anything.</p>
    <details class="paste"><summary>Groups and their metrics (${names.length} group${names.length === 1 ? '' : 's'}, ${keys.length} metrics)</summary>
      <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Measured together with</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="st-row"><span>Groups: ${names.map(n => `<b>${esc(n.replace(/_/g, ' '))}</b> (${g[n].length}) <button class="btn-link" data-click="removeCorrGroup" data-a="${esc(n)}" aria-label="Remove the group ${esc(n)}">remove</button>`).join(' &middot; ') || 'none'}</span></div>
      <div class="st-row"><span>Add a group</span><input class="form-inp" id="corr-new" style="max-width:14rem;margin:0" placeholder="e.g. unit economics" aria-label="Name of a new group"><button class="btn btn-ghost btn-sm" data-click="addCorr">Add</button></div>
    </details>
    ${changed ? `<p style="margin-top:6px"><button class="btn-link" data-click="corrReset">Back to the built-in groups</button></p>` : ''}`;
}
function setCorrMember(key, group) {
  const g = corrDraft(); Object.keys(g).forEach(n => { g[n] = g[n].filter(k => k !== key); });
  if (group && g[group]) g[group].push(key);
  corrSave(g);
}
function addCorrGroup(raw) {
  const n = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
  if (!/^[a-z][a-z0-9_]{1,23}$/.test(n)) { toast('Use a short name of letters and numbers, such as unit_economics.', 'err'); return; }
  const g = corrDraft(); if (g[n]) { toast('That group already exists.', 'err'); return; }
  if (Object.keys(g).length >= 12) { toast('Twelve groups is the most.', 'err'); return; }
  g[n] = []; corrSave(g);
}
function removeCorrGroup(n) { const g = corrDraft(); delete g[n]; corrSave(g); }
function setSettingStr(k, v) { const t = String(v || '').trim(); if (!t) delete ST.draft.settings[k]; else ST.draft.settings[k] = t; saveStudioDraft(); }
function setSetting(k, v) { const n = parseNum(v); if (n == null) delete ST.draft.settings[k]; else ST.draft.settings[k] = n; saveStudioDraft(); }
function setMinN(k, v) { ST.draft.settings.minN = ST.draft.settings.minN || {}; const n = parseNum(v); if (n == null || n === BASE.minN[k]) delete ST.draft.settings.minN[k]; else ST.draft.settings.minN[k] = n; saveStudioDraft(); }
function setNextStage(k, v) { ST.draft.settings.nextStage = ST.draft.settings.nextStage || {}; const n = parseNum(v); if (n == null) delete ST.draft.settings.nextStage[k]; else ST.draft.settings.nextStage[k] = n; saveStudioDraft(); }
function resetStageWeights(st) { delete ST.draft.stageWeights[st]; saveStudioDraft(); renderStudioPane(); }
function setStageWeight(st, d, v) {
  const n = parseNum(v); const cur = Object.assign({}, BASE.weights[st], ST.draft.stageWeights[st] || {});
  /* An empty box goes back to the built-in weight; 0 switches the dimension off at this stage. */
  if (n == null) { if (BASE.weights[st][d] != null) cur[d] = BASE.weights[st][d]; else delete cur[d]; } else cur[d] = n / 100;
  ST.draft.stageWeights[st] = cur; saveStudioDraft();
}
/* ── Healthy ranges: what VCR2 considers poor, good and excellent, per metric and stage ── */
const stageName = st => STAGES.find(x => x.id === st).n;
function thrFor(key) {
  const base = RUBRIC.thresholds[key], o = ST.draft.thresholds[key] || {}, r = {};
  STAGE_IDS.forEach(st => { r[st] = o[st] === null ? null : Array.isArray(o[st]) ? o[st] : base[st]; });
  return r;
}
const thrFmt = (key, v) => DUNIT[key] ? dfmt(key, v) : String(Math.round(v * 100) / 100);
function goodBar(key, dir, a) { return a ? (dir === 'hi' ? '≥ ' : '≤ ') + thrFmt(key, goodValue({ dir }, a)) : 'n/a'; }
function thrSentence(key, dir, a) {
  if (!a) return 'Not scored at this stage.';
  const f = v => thrFmt(key, v);
  return dir === 'hi'
    ? `Poor at ${f(a[0])} or below · acceptable around ${f(a[1])} · good from ${f(a[2])} · excellent from ${f(a[3])}.`
    : `Excellent at ${f(a[0])} or below · good up to ${f(goodValue({ dir }, a))} · weak around ${f(a[2])} · poor at ${f(a[3])} or above.`;
}
function paneStStandards() {
  const keys = Object.keys(RUBRIC.thresholds);
  const changed = keys.filter(k => ST.draft.thresholds[k] || ST.draft.metricWeights[k] != null).length;
  return `<p class="pg-desc">The bar VCR2 uses to call each metric poor, good or excellent, at each stage. When investors tell you a different number is healthy, change it here, every report uses your bar once you publish, and marks it “your standard”. Your own metrics’ ranges are set in the Metrics tab.${changed ? ` <b>${changed}</b> changed.` : ''}</p>
    <input class="form-inp" placeholder="Search a metric…" data-input="filterStdRows" style="max-width:420px;margin-bottom:9px">
    <div class="tbl-wrap std-tbl"><table class="ledger"><thead><tr><th>Metric</th><th>Better when</th>${STAGE_IDS.map(st => `<th>Good at ${esc(stageName(st))}</th>`).join('')}<th></th></tr></thead><tbody>
    ${keys.map(k => { const cfg = RUBRIC.thresholds[k], t = thrFor(k), mine = !!(ST.draft.thresholds[k] || ST.draft.metricWeights[k] != null), off = ST.draft.hidden.metrics.includes(k);
      return `<tr data-q="${esc((k + ' ' + metricName(k)).toLowerCase())}" class="${off ? 'std-off' : ''}"><td>${esc(BASE.dlabel[k] || k)}${mine ? ' <span class="pill amber">yours</span>' : ''}${off ? ' <span class="pill">switched off</span>' : ''}${cfg.models ? `<div class="field-hint">${esc(cfg.models.map(m => (MODELS.find(x => x.id === m) || {}).n || m).join(', '))} only</div>` : ''}</td>
        <td style="color:var(--t2)">${cfg.dir === 'band' ? 'inside a range' : cfg.dir === 'hi' ? 'higher' : 'lower'}</td>${cfg.dir === 'band' ? `<td class="m" colspan="${STAGE_IDS.length}">${esc(bandFor(k).ideal.join(' to '))} is healthy; limits ${esc(bandFor(k).hard.join(' and '))}</td>` : STAGE_IDS.map(st => `<td class="m">${esc(goodBar(k, cfg.dir, t[st]))}</td>`).join('')}
        <td style="text-align:right"><button class="btn btn-ghost btn-sm" data-click="editStandard" data-a="${esc(k)}">Change</button></td></tr>`; }).join('')}</tbody></table></div>${otherFiguresTable()}`;
}
function filterStdRows(q) { q = String(q || '').trim().toLowerCase(); document.querySelectorAll('.std-tbl tbody tr').forEach(r => r.style.display = !q || r.dataset.q.includes(q) ? '' : 'none'); }
/* Healthy range of a banded metric: the owner's values in the draft, else the built-in. */
function bandFor(key) { const b = RUBRIC.thresholds[key], o = ST.draft.thresholds[key] || {}; return { ideal:o.ideal || b.ideal, hard:o.hard || b.hard }; }
function editStandard(key) {
  if (RUBRIC.thresholds[key].dir === 'band') return editBand(key);
  const base = RUBRIC.thresholds[key], t = thrFor(key), o = ST.draft.thresholds[key] || {};
  const heads = base.dir === 'hi' ? ['Poor', 'Acceptable', 'Good', 'Excellent'] : ['Excellent', 'Good', 'Weak', 'Poor'];
  openModal(`What counts as healthy: ${metricName(key)}`, `
    <p class="pg-desc" style="margin-bottom:8px">${base.dir === 'hi' ? 'Higher is better' : 'Lower is better'}. Four values per stage, from lowest to highest; the score moves smoothly between them. Leave a whole row empty to stop scoring this metric at that stage. The sentence under each row shows how VCR2 will read it.</p>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Stage</th>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
    ${STAGE_IDS.map(st => `<tr><td>${esc(stageName(st))}</td>${[0,1,2,3].map(i => `<td><input class="st-num" type="number" step="any" id="thr-${st}-${i}" value="${t[st] ? esc(t[st][i]) : ''}" data-input="sayStandard" data-a="${esc(key)}"></td>`).join('')}</tr>
      <tr class="std-say"><td></td><td colspan="4"><div class="field-hint" id="thr-say-${st}">${esc(thrSentence(key, base.dir, t[st]))}</div>${base[st] ? `<div class="field-hint">Built-in: ${esc(base[st].map(v => thrFmt(key, v)).join(' · '))}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
    ${edRow('Weight inside its dimension', `<input class="form-inp" type="number" step="any" id="thr-w" value="${esc(ST.draft.metricWeights[key] != null ? ST.draft.metricWeights[key] : (BASE.mw[key] || 1))}">`, `Built-in ${esc(BASE.mw[key] || 1)}. Higher means this metric moves its dimension more.`)}
    ${edRow('Where the built-in bar comes from', provenanceBlock(key))}
    ${edRow('Your source or reason (optional, shown in reports)', `<input class="form-inp" id="thr-note" value="${esc(o.note || '')}" placeholder="e.g. Series A investors we spoke to expect NRR above 120%">`)}
    ${metricAdvanced(key)}`,
    [{ label:'Save', primary:true, onClick:() => saveStandard(key) }, { label:'Back to the built-in values', onClick:() => resetStandard(key) }]);
}
/* Advanced controls shared by every built-in metric: its calculation, its dimension, the business models it applies to and its unit. */
const UNIT_CHOICES = [['', 'Keep the built-in unit'], ['$', 'Money ($)'], ['%', 'Percent (%)'], ['x', 'Multiple (x)'], ['mo', 'Months'], ['pts', 'Points'], ['n', 'Number']];
function metricAdvanced(key) {
  const base = RUBRIC.thresholds[key], o = ST.draft.thresholds[key] || {}, f = ST.draft.formulas[key] || '';
  const models = o.models !== undefined ? o.models : (base.models || []);
  return `<details class="paste" ${f || o.dim || o.models || (ST.draft.labels.units || {})[key] ? 'open' : ''}><summary>Advanced: calculation, dimension, business models, unit</summary>
    ${edRow('Replace the calculation (optional)', formulaBox('thr-formula', f, { optional:true, self:key, allowSelf:true }), 'Leave empty to use the built-in calculation. The metric’s own name stands for the built-in value, e.g. <code>' + esc(key) + ' * 0.95</code>.')}
    ${edRow('Dimension', `<select class="field-select" id="thr-dim">${optionList(dimOptsNow().slice(1).concat(dimensionChoices()), o.dim || base.dim)}</select>`, 'Built-in: ' + esc((dimOptsNow().find(d => d[0] === base.dim) || [0, base.dim])[1]))}
    ${edRow('Applies to these business models', modelBoxes(models))}
    ${edRow('Unit', `<select class="field-select" id="thr-unit">${optionList(UNIT_CHOICES, (ST.draft.labels.units || {})[key] || '')}</select>`)}</details>`;
}
function dimensionChoices() { return (ST.draft.dimensions || []).map(d => [d.id, d.label]); }
/* Healthy range of a banded metric (for example the option pool). */
function editBand(key) {
  const base = RUBRIC.thresholds[key], b = bandFor(key), o = ST.draft.thresholds[key] || {};
  openModal(`What counts as healthy: ${BASE.dlabel[key] || key}`, `
    <p class="pg-desc" style="margin-bottom:8px">Inside the healthy range the metric scores 92. It falls in a straight line to 0 at the outer limits.</p>
    ${edRow('Healthy range', `<input class="st-num" type="number" step="any" id="band-i0" value="${esc(b.ideal[0])}"> to <input class="st-num" type="number" step="any" id="band-i1" value="${esc(b.ideal[1])}">`, 'Built-in: ' + esc(base.ideal.join(' to ')))}
    ${edRow('Outer limits (score 0)', `<input class="st-num" type="number" step="any" id="band-h0" value="${esc(b.hard[0])}"> and <input class="st-num" type="number" step="any" id="band-h1" value="${esc(b.hard[1])}">`, 'Built-in: ' + esc(base.hard.join(' and ')))}
    ${edRow('Weight inside its dimension', `<input class="form-inp" type="number" step="any" id="thr-w" value="${esc(ST.draft.metricWeights[key] != null ? ST.draft.metricWeights[key] : (BASE.mw[key] || 1))}">`, `Built-in ${esc(BASE.mw[key] || 1)}.`)}
    ${edRow('Your source or reason (optional, shown in reports)', `<input class="form-inp" id="thr-note" value="${esc(o.note || '')}">`)}
    ${metricAdvanced(key)}`,
    [{ label:'Save', primary:true, onClick:() => saveBand(key) }, { label:'Back to the built-in values', onClick:() => resetStandard(key) }]);
}
function saveBand(key) {
  const n = id => parseNum($id(id).value);
  const i = [n('band-i0'), n('band-i1')], h = [n('band-h0'), n('band-h1')];
  if ([...i, ...h].some(x => x == null)) { toast('Fill in all four numbers.', 'err'); return; }
  if (!(h[0] <= i[0] && i[0] <= i[1] && i[1] <= h[1])) { toast('The numbers must go: lower limit, healthy start, healthy end, upper limit.', 'err'); return; }
  const base = RUBRIC.thresholds[key], o = {};
  if (JSON.stringify(i) !== JSON.stringify(base.ideal)) o.ideal = i;
  if (JSON.stringify(h) !== JSON.stringify(base.hard)) o.hard = h;
  commitMetricAdvanced(key, o);
}
/* Read the advanced controls into the draft; returns false (and says why) when the formula does not compile. */
function commitMetricAdvanced(key, o) {
  const base = RUBRIC.thresholds[key];
  const note = $id('thr-note').value.trim();
  if (note) o.note = note;
  const dim = $id('thr-dim').value;
  if (dim && dim !== base.dim) o.dim = dim;
  const boxes = Array.from(document.querySelectorAll('input[name="ed-models"]:checked')).map(x => x.value);
  const baseModels = base.models || [];
  if (JSON.stringify(boxes.slice().sort()) !== JSON.stringify(baseModels.slice().sort())) o.models = boxes;
  const fsrc = $id('thr-formula').value.trim();
  if (fsrc) {
    const r = fxValidate(fsrc, { optional:false, self:key, allowSelf:true, cfg:ST.draft });
    if (!r.ok) { toast('The calculation does not work: ' + r.error, 'err'); return false; }
    ST.draft.formulas[key] = fsrc;
  } else delete ST.draft.formulas[key];
  const unit = $id('thr-unit').value;
  ST.draft.labels.units = ST.draft.labels.units || {};
  if (unit) ST.draft.labels.units[key] = unit; else delete ST.draft.labels.units[key];
  if (Object.keys(o).length) ST.draft.thresholds[key] = o; else delete ST.draft.thresholds[key];
  const w = parseNum($id('thr-w').value);
  if (w != null && w <= 0) { toast('The weight must be above 0. To take a metric out of the score, switch it off in “Switch on or off”.', 'err'); return false; }
  if (w != null && w !== (BASE.mw[key] || 1)) ST.draft.metricWeights[key] = w; else delete ST.draft.metricWeights[key];
  saveStudioDraft(); closeModal(); renderStudioPane();
  toast(`${metricName(key)}: saved to your draft. Publish to make it live.`);
  return true;
}
function provenanceBlock(key) {
  const pr = provenanceOf(key);
  if (!pr.refs.length) return '<div class="field-hint">VCR2’s own calibration: no public statistic measures this the same way.</div>';
  return pr.refs.map(r => `<div class="field-hint">${esc(r.src)}, ${esc(r.asOf)} (${esc(r.status.toLowerCase())}): ${esc(r.text)}. ${esc(r.pop)}.</div>`).join('') + (pr.fit ? `<div class="field-hint">${esc(pr.fit)}</div>` : '');
}
function readStandardRow(st) {
  const vals = [0,1,2,3].map(i => $id(`thr-${st}-${i}`).value.trim());
  if (vals.every(v => v === '')) return { ok:true, a:null };
  const n = vals.map(Number);
  if (vals.some(v => v === '') || n.some(x => !isFinite(x))) return { ok:false, err:`Fill all four values for ${stageName(st)}, or leave the whole row empty.` };
  if (!(n[0] <= n[1] && n[1] <= n[2] && n[2] <= n[3])) return { ok:false, err:`${stageName(st)}: the four values must go from lowest to highest.` };
  return { ok:true, a:n };
}
function sayStandard(key) {
  const dir = RUBRIC.thresholds[key].dir;
  STAGE_IDS.forEach(st => { const r = readStandardRow(st), el = $id('thr-say-' + st); if (el) { el.textContent = r.ok ? thrSentence(key, dir, r.a) : r.err; el.style.color = r.ok ? '' : 'var(--risk-text)'; } });
}
function saveStandard(key) {
  const o = {};
  for (const st of STAGE_IDS) { const r = readStandardRow(st); if (!r.ok) { toast(r.err, 'err'); return; } o[st] = r.a; }
  const base = RUBRIC.thresholds[key];
  const same = STAGE_IDS.every(st => JSON.stringify(o[st]) === JSON.stringify(base[st]));
  const keep = same ? {} : o;
  commitMetricAdvanced(key, keep);
}
function resetStandard(key) { delete ST.draft.thresholds[key]; delete ST.draft.metricWeights[key]; delete ST.draft.formulas[key]; if (ST.draft.labels.units) delete ST.draft.labels.units[key]; saveStudioDraft(); closeModal(); renderStudioPane(); toast('Back to the built-in values in your draft.'); }
function paneStTexts() {
  const b = ST.draft.branding;
  const row = (k, l, ph, area) => `<label class="form-lbl" style="margin-top:9px">${esc(l)}</label>${area
    ? `<textarea class="intake-ta" style="min-height:80px" data-change="setBrand" data-a="${esc(k)}" placeholder="${esc(ph)}">${esc(b[k] || '')}</textarea>`
    : `<input class="form-inp" style="margin-bottom:0" value="${esc(b[k] || '')}" placeholder="${esc(ph)}" data-change="setBrand" data-a="${esc(k)}">`}`;
  return `<p class="pg-desc">Leave a box empty to keep the built-in text.</p>
    ${row('appName', 'App name in the sidebar', 'VCR2')}
    ${row('pageTitle', 'Title in the browser tab (up to 70 characters)', 'VCR2: evidence-first diligence engine')}
    ${row('kicker', 'Line above the home page headline', 'Free, private due diligence that runs in your browser')}
    ${row('headline', 'Home page headline (put *stars* around a word to highlight it)', 'Check whether the numbers *reconcile*')}
    ${row('subtitle', 'Home page introduction', 'Founders send you a deck…', true)}
    ${row('note', 'Home page footnote', 'VCR2 is a workflow tool…', true)}
    ${row('customSectionLabel', 'Name of the section that holds your custom fields', 'Additional evidence')}`;
}
/* ── Look & feel: identity, default theme and brand colours, with a contrast guard ── */
function paneStLook() {
  const L = ST.draft.look || {}, acc = L.accent || 'brass', frame = L.frame || 'on', div = L.divider || 'diamond';
  const ACC_SW = { brass:['#0E3B34', '#B8934A', '#8E1F2F'], garnet:['#0E3B34', '#8E1F2F', '#8E1F2F'], emerald:['#0E3B34', '#1F7A5C', '#8E1F2F'] };
  const accCard = ([id, name]) => `<label class="look-card${acc === id ? ' sel' : ''}"><input type="radio" name="st-accent" value="${id}" ${acc === id ? 'checked' : ''} data-change="setLook" data-a="accent">
      <span class="look-sw" aria-hidden="true">${ACC_SW[id].map(c => `<i style="background:${c}"></i>`).join('')}</span>
      <b>${esc(name)}${id === 'brass' ? ' <em>built-in default</em>' : ''}</b><span>${id === 'brass' ? 'Thin brass lines on a pale green page, deep-green ink.' : id === 'garnet' ? 'The hairlines and accents take the garnet used for risk.' : 'The hairlines and accents take an emerald.'}</span></label>`;
  const pill = (name, cur, opts, lbl) => `<div class="look-themes" role="radiogroup" aria-label="${esc(lbl || name)}">${opts.map(([id, l]) => `<label class="look-pill${cur === id ? ' sel' : ''}"><input type="radio" name="st-${name}" value="${id}" ${cur === id ? 'checked' : ''} data-change="setLook" data-a="${esc(name)}"> ${esc(l)}</label>`).join('')}</div>`;
  const colour = (k, label, hint, base) => {
    const v = L[k] || '', chk = v ? colourCheck(k, v) : null;
    return `<div class="look-colour"><label class="form-lbl" for="st-c-${k}">${esc(label)}</label>
      <div class="look-colour-row"><input type="color" id="st-c-${k}" value="${esc(v || base)}" data-change="setLookColour" data-a="${esc(k)}" aria-describedby="st-c-${k}-msg">
        <input class="form-inp" style="max-width:120px;margin:0" value="${esc(v)}" placeholder="${esc(base)}" data-change="setLookColour" data-a="${esc(k)}" aria-label="${esc(label)} as a hex code">
        ${v ? `<button class="btn btn-ghost btn-sm" data-click="setLookColour" data-a="${esc(k)}" data-b="">Use the built-in colour</button>` : ''}</div>
      <div class="field-hint" id="st-c-${k}-msg">${chk ? (chk.ok ? `Readable: ${chk.msg}` : `<span class="look-bad">Not applied: ${esc(chk.msg)}</span>`) : esc(hint)}</div></div>`;
  };
  const th = L.theme || 'light';
  return `<p class="pg-desc">Choose how VCR2 looks for every visitor. Turn on “Preview draft in this browser” above to see a change before you publish. Visitors can still switch between light and dark for themselves.</p>
    <div class="block-title">Accent</div>
    <p class="field-hint" style="margin-bottom:6px">The site has one look: a pale green page, white cards, deep-green ink and a serif display face. Three colours carry meaning and do not change: brass for what a company claims, emerald for what its numbers prove, coral for the gap. The accent changes the thin lines and small accents.</p>
    <div class="look-grid" role="radiogroup" aria-label="Accent">${ACCENTS.map(accCard).join('')}</div>
    <div class="block-title" style="margin-top:16px">Frame</div>
    ${pill('frame', frame, [['on', 'Soft frame around the example card, the report header and dialogs'], ['off', 'Flatter, with a lighter shadow']])}
    <div class="block-title" style="margin-top:16px">Divider</div>
    ${pill('divider', div, [['diamond', 'Line with a diamond'], ['plain', 'Plain line']])}
    <div class="block-title" style="margin-top:16px">Default theme for visitors</div>
    <div class="look-themes" role="radiogroup" aria-label="Default theme">${[['light','Light (default)'],['dark','Dark'],['auto','Follow the visitor’s device']].map(([id, l]) => `<label class="look-pill${th === id ? ' sel' : ''}"><input type="radio" name="st-theme" value="${id}" ${th === id ? 'checked' : ''} data-change="setLook" data-a="theme"> ${esc(l)}</label>`).join('')}</div>
    <div class="block-title" style="margin-top:16px">Text size</div>
    <p class="field-hint" style="margin-bottom:6px">The size of every word on the site. Visitors can change it for themselves with the “Aa” button.</p>
    ${pill('text', L.text || 'normal', [['normal', 'Normal (default)'], ['large', 'Large'], ['xlarge', 'Extra large']])}
    ${L.text ? `<p style="margin-top:6px"><button class="btn-link" data-click="setLook" data-a="text" data-b="normal">Reset the text size to Normal</button></p>` : ''}
    <div class="block-title" style="margin-top:16px">Page scale</div>
    <p class="field-hint" style="margin-bottom:6px">How much fits on a screen. 75% is built in: compact, with readable type. 90% and 100% zoom the whole page (text, spacing and controls) by 1.2 and 1.33.</p>
    ${pill('page', L.page || '75', [['75', '75% (default)'], ['90', '90%'], ['100', '100%']])}
    ${L.page ? `<p style="margin-top:6px"><button class="btn-link" data-click="setLook" data-a="page" data-b="75">Reset the page scale to 75%</button></p>` : ''}
    <div class="block-title" style="margin-top:16px">Sidebar on start</div>
    <p class="field-hint" style="margin-bottom:6px">Open or hidden when a visitor first arrives. Visitors can still change it.</p>
    ${pill('sidebar', L.sidebar || 'open', [['open', 'Open (default)'], ['hidden', 'Hidden']], 'Sidebar on start')}
    ${L.sidebar ? `<p style="margin-top:6px"><button class="btn-link" data-click="setLook" data-a="sidebar" data-b="open">Reset the sidebar to open</button></p>` : ''}
    <div class="block-title" style="margin-top:16px">Shape and size</div>
    <p class="field-hint" style="margin-bottom:6px">Corners apply to buttons, fields and panels. The three sizes are added on top of the text size above.</p>
    <p class="field-lbl" style="margin-top:9px">Corners</p>
    ${pill('corners', L.corners || 'round', [['round', 'Round (default)'], ['soft', 'Softly rounded'], ['square', 'Square']])}
    <p class="field-lbl" style="margin-top:9px">Titles and headings</p>
    ${pill('sizeTitle', L.sizeTitle || 'normal', SIZE_CHOICES)}
    <p class="field-lbl" style="margin-top:9px">Figures (scores and metric values)</p>
    ${pill('sizeFigure', L.sizeFigure || 'normal', SIZE_CHOICES)}
    <p class="field-lbl" style="margin-top:9px">Questions (form labels and the question list)</p>
    ${pill('sizeQuestion', L.sizeQuestion || 'normal', SIZE_CHOICES)}
    <div class="block-title" style="margin-top:16px">Report views in sight</div>
    <p class="field-hint" style="margin-bottom:6px">Up to six views stay in the row under the report header, in this order; the others sit behind "More views". Tick the ones you want in sight.</p>
    ${viewsPicker(L.views || REPORT_VIEWS_DEFAULT)}
    <div class="block-title" style="margin-top:16px">Your colours <span class="field-group-hint">optional; leave empty to keep the identity’s own</span></div>
    ${colour('brand', 'Ink and button colour, light theme', 'Text and the primary button. Text on it must stay readable.', '#0E3B34')}
    ${colour('brandDark', 'Ink and button colour, night theme', 'The same role in the night theme.', '#F3ECDD')}
    ${colour('highlight', 'Line colour', 'Hairlines, frames and dividers. It is also used for small accents, so text on it must stay readable.', '#B8934A')}
    <p class="field-hint" style="margin-top:9px">Colours are checked against the WCAG 2.2 AA standard (4.5:1 for text). A colour that would make text hard to read is kept in your draft but not applied, and this page says why.</p>`;
}
/* Same rule as theme.js applies on the live site. */
function colourCheck(k, v) {
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) return { ok:false, msg:'use a six-digit hex code such as #0E3B34' };
  const ink = inkOn(v);
  if (!ink) return { ok:false, msg:'not a colour' };
  return ink.ratio >= 4.5 ? { ok:true, msg:`${ink.ink === '#FFFFFF' ? 'white' : 'dark'} text on it reaches ${ink.ratio.toFixed(1)}:1` }
    : { ok:false, msg:`the most readable text on it only reaches ${ink.ratio.toFixed(1)}:1 (needs 4.5:1). Pick a darker or a lighter shade.` };
}
const SIZE_CHOICES = [['small', 'Smaller'], ['normal', 'Built in'], ['large', 'Larger'], ['xlarge', 'Largest']];
/* Report views: checkboxes in the built-in order; the ones ticked stay in sight, in the order of ticking. */
function viewsPicker(cur) {
  return `<div class="look-views" role="group" aria-label="Report views in sight">${REPORT_VIEWS.map(([id, l]) => {
    const i = cur.indexOf(id);
    return `<label class="look-pill${i >= 0 ? ' sel' : ''}"><input type="checkbox" value="${id}" ${i >= 0 ? 'checked' : ''} data-change="setLookView" data-a="${esc(id)}"> ${i >= 0 ? (i + 1) + '. ' : ''}${esc(l)}</label>`;
  }).join('')}</div>${(ST.draft.look || {}).views ? `<p style="margin-top:6px"><button class="btn-link" data-click="setLook" data-a="views" data-b="">Reset to the built-in four</button></p>` : ''}`;
}
function setLookView(id, on) {
  ST.draft.look = ST.draft.look || {};
  let cur = (ST.draft.look.views || REPORT_VIEWS_DEFAULT).slice();
  if (on && !cur.includes(id)) { if (cur.length >= 6) { toast('Six views is the most that fit in the row.', 'err'); renderStudioPane(); return; } cur.push(id); }
  if (!on) { cur = cur.filter(x => x !== id); if (!cur.length) { toast('Keep at least one view in sight.', 'err'); renderStudioPane(); return; } }
  if (cur.join() === REPORT_VIEWS_DEFAULT.join()) delete ST.draft.look.views; else ST.draft.look.views = cur;
  saveStudioDraft(); renderStudioPane();
}
function setLook(k, v) {
  ST.draft.look = ST.draft.look || {};
  const dflt = { theme:'light', accent:'brass', frame:'on', divider:'diamond', text:'normal', page:'75', sidebar:'open', corners:'round', sizeTitle:'normal', sizeFigure:'normal', sizeQuestion:'normal' };
  if (v && v !== dflt[k]) ST.draft.look[k] = v; else delete ST.draft.look[k];
  saveStudioDraft(); renderStudioPane();
}
function setLookColour(k, v) {
  const t = String(v || '').trim();
  ST.draft.look = ST.draft.look || {};
  if (!t) delete ST.draft.look[k];
  else if (/^#?[0-9a-fA-F]{6}$/.test(t)) ST.draft.look[k] = ('#' + t.replace('#', '')).toUpperCase();
  else { toast('Use a six-digit hex code such as #2B3AE8.', 'err'); return; }
  saveStudioDraft(); renderStudioPane();
}
function setBrand(k, v) { if (String(v).trim()) ST.draft.branding[k] = String(v).trim(); else delete ST.draft.branding[k]; saveStudioDraft(); }
function paneStHelp() {
  return `<div class="help">
    <p class="pg-desc">Formulas use the names of fields and metrics. They are evaluated by VCR2’s own interpreter (nothing is executed as code) and a missing value makes the result “no data” instead of zero.</p>
    <table class="ledger"><tbody>
      <tr><td>Arithmetic</td><td class="m">+ - * / ^ ( )</td></tr>
      <tr><td>Comparisons</td><td class="m">&lt; &lt;= &gt; &gt;= == !=</td></tr>
      <tr><td>Logic</td><td class="m">and · or · not</td></tr>
      <tr><td>Functions</td><td class="m">min(a,b,…) max(…) abs(x) round(x,d) sqrt(x) has(x) coalesce(a,b) if(condition, a, b)</td></tr>
      <tr><td>Text values</td><td class="m">model == 'fintech' · stage == 'seed' · soc2 == 'Type II'</td></tr>
      <tr><td>Yes/no fields</td><td class="m">1 for yes, 0 for no: e.g. litigation == 1</td></tr>
      <tr><td>Missing values</td><td class="m">a blank input gives “no data”, never 0 · a condition on no data does not fire · has(x) tests for a value · coalesce(x, 0) supplies a default</td></tr>
    </tbody></table>
    <div class="block-title" style="margin-top:14px">Examples</div>
    <table class="ledger"><tbody>
      <tr><td>Metric: new ARR per sales rep</td><td class="m">new_arr_l12 / headcount_sales</td></tr>
      <tr><td>Metric: months of runway after the round</td><td class="m">(cash_on_hand + round_size) / net_burn</td></tr>
      <tr><td>Metric: expansion share of new ARR</td><td class="m">expansion_arr_l12 / (new_arr_l12 + expansion_arr_l12) * 100</td></tr>
      <tr><td>Question condition</td><td class="m">nrr &lt; 100 and customers_now &gt;= 20</td></tr>
      <tr><td>Pattern condition</td><td class="m">burn_multiple &gt; 3 and runway &lt; 15</td></tr>
      <tr><td>Check: stated vs computed</td><td class="m">stated field: a claim field you added, e.g. c_stated_pipeline · computed: pipeline_coverage</td></tr>
    </tbody></table>
    <div class="block-title" style="margin-top:14px">All names you can use</div>
    ${identifierReference(null)}
  </div>`;
}

/* ── Editors ── */
function sectionLabel(id) { if (id === 'custom') return (ST.draft.branding.customSectionLabel || 'Additional evidence') + ' (new section)'; const s = SECTIONS.find(x => x.id === id); return s ? s.label : id; }
function typeLabel(f) { return f.type === 'bool' ? 'Yes / no' : f.type === 'select' ? 'Choice' : f.type === 'txt' ? 'Text' : 'Number' + (f.unit ? ` (${f.unit})` : ''); }
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36);
function uniqueId(prefix, label, current) {
  const known = knownIdentifiers(ST.draft);
  let base = prefix + (slug(label) || 'item'), id = base, n = 2;
  while (known.has(id) && id !== current) id = base + '_' + n++;
  return id;
}
function optionList(opts, cur) { return opts.map(([v, l]) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join(''); }
function modelBoxes(cur) { cur = cur || []; return `<div class="bi-grid">${modelOpts().map(([v, l]) => `<label class="bi"><input type="checkbox" name="ed-models" value="${v}" ${cur.includes(v) ? 'checked' : ''}> <span>${esc(l)}</span></label>`).join('')}</div><p class="field-hint">None ticked = all business models.</p>`; }
const edRow = (label, html, hint) => `<div class="ed-row"><label class="form-lbl">${esc(label)}</label>${html}${hint ? `<div class="field-hint">${hint}</div>` : ''}</div>`;
const val = id => { const el = $id(id); return el ? el.value : ''; };
function formulaBox(id, value, opts) {
  opts = opts || {};
  return `<textarea class="intake-ta formula" id="${id}" style="min-height:64px" maxlength="1000" spellcheck="false" data-input="formula" data-c="${esc(opts.self || '')}"${opts.optional ? ' data-a="1"' : ''}${opts.allowSelf ? ' data-b="1"' : ''}>${esc(value || '')}</textarea>
    <div class="fx-status" id="${id}-st"></div>
    <details class="paste"><summary>Pick a field or metric name</summary><input class="form-inp" placeholder="Search…" data-input="filterRef" data-a="${esc(id)}" style="margin:4px 0">${identifierReference(id)}</details>`;
}
function identifierReference(targetId) {
  const known = knownIdentifiers(ST.draft || CFG);
  const groups = {};
  known.forEach((info, id) => { const g = info.kind === 'field' || info.kind === 'custom field' ? `Fields: ${info.sec === 'custom' ? 'custom' : info.sec}` : info.kind === 'custom metric' ? 'Your metrics' : info.kind === 'special' ? 'Special' : 'Computed metrics'; (groups[g] = groups[g] || []).push([id, info.label]); });
  return `<div class="ref-list">${Object.entries(groups).map(([g, items]) => `<div class="ref-g"><div class="ref-h">${esc(g)}</div>${items.map(([id, l]) =>
    `<button type="button" class="ref-i" data-q="${esc((id + ' ' + l).toLowerCase())}" ${targetId ? `data-click="insertRef" data-a="${esc(targetId)}" data-b="${esc(id)}"` : ''}><code>${esc(id)}</code> ${esc(l)}</button>`).join('')}</div>`).join('')}</div>`;
}
function filterRef(inp, id) { const q = inp.value.trim().toLowerCase(); inp.parentNode.querySelectorAll('.ref-i').forEach(b => b.style.display = !q || b.dataset.q.includes(q) ? '' : 'none'); }
function insertRef(target, id) {
  const ta = $id(target); if (!ta) return;
  const s = ta.selectionStart != null ? ta.selectionStart : ta.value.length, e = ta.selectionEnd != null ? ta.selectionEnd : s;
  ta.value = ta.value.slice(0, s) + id + ta.value.slice(e); ta.focus(); ta.selectionStart = ta.selectionEnd = s + id.length;
  ta.dispatchEvent(new Event('input'));
}
function previewValue(src, selfKey) {
  if (!src) return null;
  try {
    const { D } = derive(); const D2 = Object.assign({}, D);
    if (selfKey) delete D2[selfKey];
    evalCustomMetrics(D2, ST.draft ? ST.draft.metrics : [], selfKey);
    return fxRun(src, D2);
  } catch (e) { return null; }
}
function fmtPreview(v, unit) {
  if (v == null) return 'no data';
  if (typeof v === 'string') return v;
  if (unit === '$') return money(v); if (unit === '%') return fmtPct(v); if (unit === 'x') return fmtX(v, 2); if (unit === 'months') return fmtMo(v);
  return String(Math.round(v * 1000) / 1000);
}
function checkFormula(id, optional, self, allowSelf) {
  const src = val(id), st = $id(id + '-st'); if (!st) return true;
  const r = fxValidate(src, { optional, self:self || undefined, allowSelf:!!allowSelf, cfg:ST.draft });
  if (!r.ok) { st.className = 'fx-status bad'; st.textContent = r.error; return false; }
  if (r.empty) { st.className = 'fx-status'; st.textContent = 'Empty: always applies.'; return true; }
  const v = previewValue(src, self);
  st.className = 'fx-status ok';
  st.textContent = S.name || Object.keys(S.vals).length ? `Valid · on the current assessment (${S.name || 'unnamed'}): ${v == null ? 'no data' : (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)}` : 'Valid. Load an example to preview values.';
  return true;
}

function editItem(kind, i) {
  const L = ST.draft[kind], it = i >= 0 ? JSON.parse(JSON.stringify(L[i])) : {};
  const E = { fields:editField, metrics:editMetric, checks:editCheck, questions:editQuestion, patterns:editPattern, requests:editRequest, checklist:editChecklist,
    gates:editGate, benchmarks:editBenchmark, models:editModel, dimensions:editDimension, stages:editStage }[kind];
  E(it, i);
}
function commitItem(kind, i, item) {
  const L = ST.draft[kind];
  if (i >= 0) L[i] = item; else L.push(item);
  saveStudioDraft(); closeModal(); renderStudioPane();
  toast(`${i >= 0 ? 'Updated' : 'Added'} in the draft. Publish to make it live.`);
}
function deleteItem(kind, i) {
  const it = ST.draft[kind][i]; if (!it) return;
  const id = it.id || it.key;
  const users = id ? referencesTo(id) : [];
  if (!confirm(`Delete “${it.label || it.title || it.text}”?${users.length ? `\n\nIt is used by: ${users.join(', ')}. Those will show “no data” until updated.` : ''}`)) return;
  ST.draft[kind].splice(i, 1); saveStudioDraft(); renderStudioPane();
}
function moveItem(kind, i, d) { const L = ST.draft[kind], j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; saveStudioDraft(); renderStudioPane(); }
function referencesTo(id) {
  const out = [], uses = src => { const c = fxCompile(String(src || '')); return c.ok && c.idents.includes(id); };
  ST.draft.metrics.forEach(m => uses(m.formula) && out.push('metric ' + m.label));
  ST.draft.checks.forEach(c => (uses(c.computed) || c.stated === id) && out.push('check ' + c.title));
  ST.draft.questions.forEach(q => uses(q.when) && out.push('question'));
  ST.draft.patterns.forEach(p => uses(p.when) && out.push('pattern ' + p.title));
  ST.draft.requests.forEach(r => uses(r.when) && out.push('request'));
  ST.draft.gates.forEach(g => uses(g.when) && out.push('deal-breaker ' + g.title));
  ST.draft.benchmarks.forEach(b => b.metric === id && out.push('benchmark'));
  return out;
}

function editField(f, i) {
  const secOpts = SECTIONS.filter(s => s.id !== 'custom').map(s => [s.id, s.label]).concat([['custom', (ST.draft.branding.customSectionLabel || 'Additional evidence') + ' (new section)']]);
  openModal(i >= 0 ? 'Edit field' : 'Add a field', `
    ${edRow('Label', `<input class="form-inp" id="ed-label" value="${esc(f.label || '')}" placeholder="e.g. Net dollar retention of the top 10 customers">`)}
    ${edRow('Name used in formulas', `<input class="form-inp m" id="ed-id" value="${esc(f.id || '')}" placeholder="filled in from the label" ${i >= 0 ? 'readonly' : ''}>`, i >= 0 ? 'Fixed once created, so saved assessments keep their values.' : 'Lower case letters, numbers and underscores.')}
    ${edRow('Section', `<select class="field-select" id="ed-section">${optionList(secOpts, f.section || 'custom')}</select>`)}
    ${edRow('Group heading inside the section', `<input class="form-inp" id="ed-group" value="${esc(f.group || '')}" placeholder="e.g. Pipeline">`)}
    ${edRow('Type', `<select class="field-select" id="ed-type" data-change="edType">${optionList([['num','Number'],['bool','Yes / no'],['select','Choice from a list'],['txt','Text']], f.type || 'num')}</select>`)}
    <div id="ed-num-wrap" style="${(f.type || 'num') === 'num' ? '' : 'display:none'}">${edRow('Unit', `<select class="field-select" id="ed-unit">${optionList(UNIT_OPTS, f.unit || '')}</select>`)}
      ${edRow('Quick-pick values', `<input class="form-inp" id="ed-chips" value="${esc((f.chips || []).join(', '))}" placeholder="e.g. 10, 20, 30">`, 'Optional. Shown as buttons under the input.')}</div>
    <div id="ed-opt-wrap" style="${f.type === 'select' ? '' : 'display:none'}">${edRow('Choices', `<input class="form-inp" id="ed-options" value="${esc((f.options || []).join(', '))}" placeholder="Option one, Option two, Option three">`, 'Separated by commas.')}</div>
    <div id="ed-score-wrap" style="${f.type === 'select' ? '' : 'display:none'}">
      ${edRow('Score the answers (optional)', `<textarea class="intake-ta" id="ed-scores" style="min-height:70px" placeholder="One per line, for example:&#10;Option one = 90&#10;Option two = 40">${esc(Object.entries(f.scores || {}).map(([k, v]) => k + ' = ' + v).join('\n'))}</textarea>`, 'Each line: a choice, an equals sign and a score from 0 to 100. Choices without a score are not counted.')}
      ${edRow('Counts in the dimension', `<select class="field-select" id="ed-sdim">${optionList(dimOptsNow().concat(dimensionChoices()), f.dim || '')}</select>`, 'Leave on “Not scored” to collect the answer without scoring it.')}
      ${edRow('Weight inside the dimension', `<input class="form-inp" type="number" step="any" id="ed-sweight" value="${esc(f.weight || 1)}" style="max-width:120px">`)}</div>
    ${edRow('Hint shown under the label', `<input class="form-inp" id="ed-hint" value="${esc(f.hint || '')}">`)}
    ${edRow('Business models', modelBoxes(f.models))}
    <label class="api-check" style="font-size:0.875rem"><input type="checkbox" id="ed-req" ${f.required ? 'checked' : ''}> Required: missing it adds a question to the list</label>`,
    [{ label:'Save field', primary:true, onClick:() => {
      const label = val('ed-label').trim(); if (!label) { toast('Give the field a label.', 'err'); return; }
      const id = i >= 0 ? f.id : (val('ed-id').trim() ? 'c_' + slug(val('ed-id').replace(/^c_/, '')) : uniqueId('c_', label));
      if (i < 0 && knownIdentifiers(ST.draft).has(id)) { toast(`“${id}” is already used. Choose another name.`, 'err'); return; }
      const type = val('ed-type');
      const out = { id, label, section:val('ed-section'), group:val('ed-group').trim(), type, hint:val('ed-hint').trim(),
        required:$id('ed-req').checked, models:Array.from(document.querySelectorAll('[name=ed-models]:checked')).map(x => x.value) };
      if (type === 'num') { out.unit = val('ed-unit'); out.chips = val('ed-chips').split(',').map(x => parseNum(x)).filter(x => x != null); }
      if (type === 'select') { out.options = val('ed-options').split(',').map(x => x.trim()).filter(Boolean); if (out.options.length < 2) { toast('Give at least two choices.', 'err'); return; }
        const scores = {}; val('ed-scores').split(String.fromCharCode(10)).forEach(line => { const m = /^(.*?)\s*[=:]\s*(-?[0-9.]+)\s*$/.exec(line.trim()); if (m && out.options.includes(m[1].trim())) scores[m[1].trim()] = Math.min(100, Math.max(0, +m[2])); });
        const sdim = val('ed-sdim');
        if (sdim && Object.keys(scores).length) { out.scores = scores; out.dim = sdim; out.weight = Math.max(0.1, parseNum(val('ed-sweight')) || 1); }
        else if (sdim && !Object.keys(scores).length) { toast('Give at least one choice a score, or set the dimension to “Not scored”.', 'err'); return; } }
      commitItem('fields', i, out);
    } }]);
  const lab = $id('ed-label'), idEl = $id('ed-id');
  if (i < 0) lab.addEventListener('input', () => { idEl.value = uniqueId('c_', lab.value); });
}
function editMetric(m, i) {
  const th = m.thresholds || {};
  openModal(i >= 0 ? 'Edit metric' : 'Add a metric', `
    ${edRow('Label', `<input class="form-inp" id="ed-label" value="${esc(m.label || '')}" placeholder="e.g. New ARR per sales rep">`)}
    ${edRow('Name used in formulas', `<input class="form-inp m" id="ed-key" value="${esc(m.key || '')}" ${i >= 0 ? 'readonly' : ''} placeholder="filled in from the label">`)}
    ${edRow('Formula', formulaBox('ed-formula', m.formula, { self:m.key }))}
    ${edRow('Unit', `<select class="field-select" id="ed-unit">${optionList(UNIT_OPTS, m.unit || '')}</select>`)}
    ${edRow('What it means (shown next to the formula)', `<input class="form-inp" id="ed-desc" value="${esc(m.description || '')}">`)}
    <div class="block-title" style="margin-top:10px">Scoring (optional)</div>
    ${edRow('Dimension', `<select class="field-select" id="ed-dim">${optionList(dimOptsNow().concat(dimensionChoices()), m.dim || '')}</select>`)}
    ${edRow('Direction', `<select class="field-select" id="ed-dir">${optionList([['hi','Higher is better'],['lo','Lower is better']], m.dir || 'hi')}</select>`)}
    ${edRow('Weight inside the dimension', `<input class="form-inp" id="ed-weight" type="number" step="any" value="${esc(m.weight != null ? m.weight : 1)}">`, 'Built-in metrics use 0.6 to 2.2. 1 is typical.')}
    ${edRow('Stage thresholds', `<div class="tbl-wrap"><table class="ledger"><thead><tr><th>Stage</th><th>Lowest value</th><th>2nd</th><th>3rd</th><th>Highest value</th></tr></thead><tbody>
      ${STAGE_IDS.map(st => `<tr><td>${esc(STAGES.find(x => x.id === st).n)}</td>${[0,1,2,3].map(k => `<td><input class="st-num" type="number" step="any" id="ed-th-${st}-${k}" value="${th[st] ? esc(th[st][k]) : ''}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <button type="button" class="btn btn-ghost btn-sm" style="margin-top:4px" data-click="copyThresholdRow">Copy the first filled stage to all stages</button>`,
      'Four values from lowest to highest. Higher is better: they score ' + sx('curve').join(' / ') + '. Lower is better: ' + sx('curve').slice().reverse().join(' / ') + '. The score is interpolated in between. Leave a stage empty to not score the metric there.')}
    ${edRow('Business models', modelBoxes(m.models))}`,
    [{ label:'Save metric', primary:true, onClick:() => {
      const label = val('ed-label').trim(); if (!label) { toast('Give the metric a label.', 'err'); return; }
      const key = i >= 0 ? m.key : (val('ed-key').trim() ? 'm_' + slug(val('ed-key').replace(/^m_/, '')) : uniqueId('m_', label));
      if (i < 0 && knownIdentifiers(ST.draft).has(key)) { toast(`“${key}” is already used.`, 'err'); return; }
      if (!checkFormula('ed-formula', false, key)) { toast('Fix the formula first.', 'err'); return; }
      const thresholds = {};
      for (const st of STAGE_IDS) {
        const vs = [0,1,2,3].map(k => val(`ed-th-${st}-${k}`).trim());
        if (vs.every(v => v === '')) continue;
        const n = vs.map(Number);
        if (vs.some(v => v === '') || n.some(x => !isFinite(x)) || !(n[0] <= n[1] && n[1] <= n[2] && n[2] <= n[3])) { toast(`Thresholds for ${STAGES.find(x => x.id === st).n} need four values from lowest to highest.`, 'err'); return; }
        thresholds[st] = n;
      }
      const dim = val('ed-dim');
      if (dim && !Object.keys(thresholds).length) { toast('A scored metric needs thresholds for at least one stage, or set the dimension to “Not scored”.', 'err'); return; }
      const weight = parseNum(val('ed-weight'));
      if (weight == null || weight <= 0) { toast('The weight must be above 0. To keep a metric out of the score, set its dimension to “Not scored”.', 'err'); return; }
      commitItem('metrics', i, { key, label, formula:val('ed-formula').trim(), unit:val('ed-unit'), description:val('ed-desc').trim(), dim, dir:val('ed-dir'),
        weight, thresholds, models:Array.from(document.querySelectorAll('[name=ed-models]:checked')).map(x => x.value) });
    } }]);
  const lab = $id('ed-label'), k = $id('ed-key');
  if (i < 0) lab.addEventListener('input', () => { k.value = uniqueId('m_', lab.value); });
  checkFormula('ed-formula', false, m.key || '');
}
function copyThresholdRow() {
  const src = STAGE_IDS.find(st => [0,1,2,3].every(k => val(`ed-th-${st}-${k}`).trim() !== ''));
  if (!src) { toast('Fill one stage first.', 'err'); return; }
  STAGE_IDS.forEach(st => [0,1,2,3].forEach(k => { $id(`ed-th-${st}-${k}`).value = val(`ed-th-${src}-${k}`); }));
}
function editCheck(c, i) {
  const numFields = [];
  knownIdentifiers(ST.draft).forEach((info, id) => { if ((info.kind === 'field' || info.kind === 'custom field') && (info.t === 'num' || !info.t)) numFields.push([id, `${info.label} (${id})`]); });
  numFields.sort((a, b) => (a[0].startsWith('stated_') ? 0 : 1) - (b[0].startsWith('stated_') ? 0 : 1));
  openModal(i >= 0 ? 'Edit check' : 'Add a check', `
    ${edRow('Title', `<input class="form-inp" id="ed-title" value="${esc(c.title || '')}" placeholder="e.g. Pipeline coverage">`)}
    ${edRow('What the company states (field)', `<select class="field-select" id="ed-stated">${optionList(numFields, c.stated || '')}</select>`, 'Add a field in “What the company states” or your own section for new claims.')}
    ${edRow('What VCR2 computes (formula)', formulaBox('ed-computed', c.computed))}
    ${edRow('Unit for display', `<select class="field-select" id="ed-unit">${optionList(UNIT_OPTS, c.unit || '')}</select>`)}
    ${edRow('Compare in', `<select class="field-select" id="ed-mode">${optionList([['rel','Percent difference'],['pts','Points (for percentages)']], c.mode || 'rel')}</select>`)}
    ${edRow('Minor beyond', `<input class="form-inp" id="ed-tol" type="number" step="any" value="${esc(c.tol != null ? c.tol : 10)}">`)}
    ${edRow('Material beyond', `<input class="form-inp" id="ed-hard" type="number" step="any" value="${esc(c.hard != null ? c.hard : 25)}">`)}
    ${edRow('A stated figure that is too high…', `<select class="field-select" id="ed-good">${optionList([['hi','…flatters the company'],['lo','…works against the company']], c.good || 'hi')}</select>`, 'Feeds the “every error flatters the company” test.')}
    ${edRow('Question to ask when it does not reconcile', `<textarea class="intake-ta" id="ed-ask" style="min-height:60px">${esc(c.ask || '')}</textarea>`)}
    ${edRow('If it stays unresolved, I… (your lever, optional)', `<textarea class="intake-ta" id="ed-lever" style="min-height:44px" placeholder="${esc(LEVER_DEFAULTS.contradictions)}">${esc(c.lever || '')}</textarea>`, 'Shown to you in the report and the memo. The founder email never carries it.')}`,
    [{ label:'Save check', primary:true, onClick:() => {
      const title = val('ed-title').trim(); if (!title) { toast('Give the check a title.', 'err'); return; }
      if (!checkFormula('ed-computed', false)) { toast('Fix the formula first.', 'err'); return; }
      const tol = parseNum(val('ed-tol')), hard = parseNum(val('ed-hard'));
      if (tol == null || hard == null || hard < tol) { toast('Material must be at least the minor tolerance.', 'err'); return; }
      commitItem('checks', i, { id:c.id || 'k_' + slug(title) + '_' + Date.now().toString(36).slice(-4), title, stated:val('ed-stated'), computed:val('ed-computed').trim(),
        unit:val('ed-unit'), mode:val('ed-mode'), tol, hard, good:val('ed-good'), ask:val('ed-ask').trim(), lever:val('ed-lever').trim() });
    } }]);
  checkFormula('ed-computed', false);
}
function editQuestion(q, i) {
  openModal(i >= 0 ? 'Edit question' : 'Add a question', `
    ${edRow('Question', `<textarea class="intake-ta" id="ed-text" style="min-height:70px" placeholder="e.g. What share of pipeline is from existing customers?">${esc(q.text || '')}</textarea>`)}
    ${edRow('If it stays unresolved, I… (your lever, optional)', `<textarea class="intake-ta" id="ed-lever" style="min-height:44px">${esc(q.lever || '')}</textarea>`, 'Shown to you in the report and the memo. The founder email never carries it.')}
    ${edRow('Ask only when (optional)', formulaBox('ed-when', q.when, { optional:true }), 'Empty = ask on every assessment.')}
    ${edRow('Priority', `<select class="field-select" id="ed-pri">${optionList([['high','High: right after blocking issues'],['normal','Normal'],['low','Low: near the end']], q.priority || 'normal')}</select>`)}
    ${edRow('Label under the question', `<input class="form-inp" id="ed-tag" value="${esc(q.tag || '')}" placeholder="e.g. Pipeline">`)}`,
    [{ label:'Save question', primary:true, onClick:() => {
      const text = val('ed-text').trim(); if (!text) { toast('Write the question.', 'err'); return; }
      if (!checkFormula('ed-when', true)) { toast('Fix the condition first.', 'err'); return; }
      commitItem('questions', i, { id:q.id || 'q_' + Date.now().toString(36), text, when:val('ed-when').trim(), priority:val('ed-pri'), tag:val('ed-tag').trim(), lever:val('ed-lever').trim() });
    } }]);
  checkFormula('ed-when', true);
}
function editPattern(p, i) {
  openModal(i >= 0 ? 'Edit pattern' : 'Add a pattern', `
    ${edRow('Title', `<input class="form-inp" id="ed-title" value="${esc(p.title || '')}" placeholder="e.g. Burning hard with little runway">`)}
    ${edRow('Type', `<select class="field-select" id="ed-sev">${optionList([['red','Risk'],['amber','Watch'],['green','Strength']], p.sev || 'red')}</select>`)}
    ${edRow('Risk category on the risk map', `<select class="field-select" id="ed-risk">${optionList([['','Choose automatically']].concat(RISK_TYPES), p.risk || '')}</select>`)}
    ${edRow('Fires when', formulaBox('ed-when', p.when))}
    ${edRow('Evidence to show on the card', `<input class="form-inp m" id="ed-evid" value="${esc(p.evidence || '')}" placeholder="e.g. burn_multiple, runway">`, 'Names separated by commas.')}
    ${edRow('Why it matters', `<textarea class="intake-ta" id="ed-why" style="min-height:60px">${esc(p.why || '')}</textarea>`)}
    ${edRow('Question to ask', `<textarea class="intake-ta" id="ed-ask" style="min-height:50px">${esc(p.ask || '')}</textarea>`)}
    ${edRow('If it stays unresolved, I… (your lever, optional)', `<textarea class="intake-ta" id="ed-lever" style="min-height:44px" placeholder="${esc(LEVER_DEFAULTS.risk_patterns)}">${esc(p.lever || '')}</textarea>`, 'Shown to you in the report and the memo. The founder email never carries it.')}`,
    [{ label:'Save pattern', primary:true, onClick:() => {
      const title = val('ed-title').trim(); if (!title) { toast('Give the pattern a title.', 'err'); return; }
      if (!checkFormula('ed-when', false)) { toast('Fix the condition first.', 'err'); return; }
      const bad = val('ed-evid').split(',').map(s => s.trim()).filter(Boolean).filter(n => !knownIdentifiers(ST.draft).has(n));
      if (bad.length) { toast(`Unknown evidence names: ${bad.join(', ')}`, 'err'); return; }
      commitItem('patterns', i, { id:p.id || 'p_' + slug(title) + '_' + Date.now().toString(36).slice(-4), title, sev:val('ed-sev'), when:val('ed-when').trim(),
        evidence:val('ed-evid').trim(), why:val('ed-why').trim(), ask:val('ed-ask').trim(), risk:val('ed-risk'), lever:val('ed-lever').trim() });
    } }]);
  checkFormula('ed-when', false);
}
function editRequest(r, i) {
  openModal(i >= 0 ? 'Edit request' : 'Add a document request', `
    ${edRow('Request', `<textarea class="intake-ta" id="ed-text" style="min-height:60px" placeholder="e.g. Pipeline export from the CRM with stage history">${esc(r.text || '')}</textarea>`)}
    ${edRow('Ask only when (optional)', formulaBox('ed-when', r.when, { optional:true }))}`,
    [{ label:'Save request', primary:true, onClick:() => {
      const text = val('ed-text').trim(); if (!text) { toast('Write the request.', 'err'); return; }
      if (!checkFormula('ed-when', true)) { toast('Fix the condition first.', 'err'); return; }
      commitItem('requests', i, { id:r.id || 'r_' + Date.now().toString(36), text, when:val('ed-when').trim() });
    } }]);
  checkFormula('ed-when', true);
}

function startFromLive() {
  ST.draft = normalizeConfig(JSON.parse(JSON.stringify(CFG_PUBLISHED))); draftBase.set(ST.sha); ST.conflict = false;
  try { localStorage.removeItem('vcr2-studio-draft'); } catch (e) {}
  refreshAfterConfig(); renderStudio(); toast('Your draft now matches the live version.');
}
function keepDraftOverLive() { draftBase.set(ST.sha); ST.conflict = false; renderStudio(); }

/* ── Validation, files and publishing ── */
function validateDraft() {
  const errs = [];
  const dup = (list, key, what) => { const seen = new Set(); list.forEach(x => { if (seen.has(x[key])) errs.push(`Two ${what} use the name “${x[key]}”. Delete or rename one.`); seen.add(x[key]); }); };
  dup(ST.draft.fields, 'id', 'fields'); dup(ST.draft.metrics, 'key', 'metrics');
  const builtin = knownIdentifiers(EMPTY_CONFIG());
  ST.draft.fields.forEach(f => { if (builtin.has(f.id)) errs.push(`The field name “${f.id}” is already used by a built-in item.`); });
  ST.draft.metrics.forEach(m => { if (builtin.has(m.key)) errs.push(`The metric name “${m.key}” is already used by a built-in item.`); });
  const v = (src, what, opts) => { const r = fxValidate(src, Object.assign({ cfg:ST.draft }, opts || {})); if (!r.ok) errs.push(`${what}: ${r.error}`); };
  ST.draft.metrics.forEach(m => v(m.formula, `Metric “${m.label}”`, { self:m.key }));
  Object.entries(ST.draft.formulas || {}).forEach(([k, f]) => v(f, `Calculation of “${(BASE.dlabel[k] || k)}”`, { self:k, allowSelf:true }));
  ST.draft.checks.forEach(c => v(c.computed, `Check “${c.title}”`));
  ST.draft.questions.forEach(q => v(q.when, `Question “${String(q.text).slice(0, 40)}”`, { optional:true }));
  ST.draft.patterns.forEach(p => v(p.when, `Pattern “${p.title}”`));
  ST.draft.requests.forEach(r => v(r.when, `Request “${String(r.text).slice(0, 40)}”`, { optional:true }));
  ST.draft.gates.forEach(g => v(g.when, `Deal-breaker “${g.title}”`));
  const known = knownIdentifiers(ST.draft);
  ST.draft.benchmarks.forEach(b => { if (!known.has(b.metric)) errs.push(`Benchmark for “${b.metric}”: that metric no longer exists.`); });
  return errs;
}
function b64utf8(str) {
  const bytes = new TextEncoder().encode(str); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function keyBlocked(body) {
  if (!KEY_RX.test(body)) return false;
  toast('Not written: this contains something that looks like a key or token. Remove it first.', 'err'); return true;
}
async function publishDraft() {
  const errs = validateDraft();
  if (errs.length) { openModal('Fix these before publishing', `<ul class="howto">${errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`); return; }
  if (!draftChanges().length) { toast('Nothing to publish: the live site already matches your draft.'); return; }
  const t = repoTarget();
  const out = Object.assign(normalizeConfig(JSON.parse(JSON.stringify(ST.draft))), { owner:t.owner, repo:t.repo, branch:t.branch, path:t.path, updated:new Date().toISOString() });
  const body = JSON.stringify(out, null, 2) + '\n';
  if (keyBlocked(body)) return;
  const btn = document.querySelector('.studio-actions .btn-primary'); if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }
  try {
    if (ST.conflict) throw new Error('the live configuration changed after this draft was started. Choose “Start again from the live version” or “Keep my draft” first.');
    if (!ST.synced && !(await syncRemote())) throw new Error('could not read the current file from GitHub. Try again in a moment.');
    const payload = { message:`Studio: update ${draftChanges().join(', ')}`, content:b64utf8(body), branch:t.branch };
    if (ST.sha) payload.sha = ST.sha;
    const r = await gh(`/repos/${t.owner}/${t.repo}/contents/${t.path}`, { method:'PUT', body:JSON.stringify(payload), headers:{ Accept:'application/vnd.github+json', Authorization:'Bearer ' + ST.token, 'Content-Type':'application/json', 'X-GitHub-Api-Version':'2022-11-28' } });
    if (!r.ok) {
      if (r.status === 409 || r.status === 422) {
        /* Someone (another device, or an edit on github.com) changed the file since the Studio loaded it. */
        const before = ST.sha; await syncRemote();
        if (ST.sha !== before) { ST.conflict = true; refreshAfterConfig(); renderStudio(); throw new Error('the live configuration changed since you opened the Studio. Nothing was overwritten: review the notice at the top.'); }
      }
      const why = r.status === 401 ? 'the token was rejected or has expired. Sign out and sign in again'
        : r.status === 403 ? 'the token does not have “Contents: Read and write” on this repository'
        : r.status === 404 ? `the token cannot write to ${t.owner}/${t.repo}: give it access to that repository`
        : `GitHub answered ${r.status}${r.body && r.body.message ? ' (' + r.body.message + ')' : ''}`;
      throw new Error(why);
    }
    ST.sha = (r.body && r.body.content && r.body.content.sha) || ST.sha;
    CFG_PUBLISHED = normalizeConfig(out); ST.draft = normalizeConfig(JSON.parse(JSON.stringify(out)));
    draftBase.set(ST.sha);
    try { localStorage.setItem('vcr2-studio-draft', JSON.stringify(ST.draft)); } catch (e) {}
    refreshAfterConfig();
    ST.token = null; ST.user = null; clearTimeout(_ghIdle); updateStudioLink(); renderStudioGate();   /* a publish ends the session: the token leaves memory */
    toast('Published: live within a minute. You are signed out of the Studio.');
  } catch (e) { toast('Publish failed: ' + e.message, 'err'); }
  finally { const b = document.querySelector('.studio-actions .btn-primary'); if (b) { b.disabled = false; b.textContent = 'Publish to the live site'; } }
}
function downloadDraft() {
  const t = repoTarget();
  const out = Object.assign(normalizeConfig(JSON.parse(JSON.stringify(ST.draft))), { owner:t.owner, repo:t.repo, branch:t.branch, path:t.path, updated:new Date().toISOString() });
  const body = JSON.stringify(out, null, 2) + '\n';
  if (keyBlocked(body)) return;
  downloadFile(CONFIG_FILE, body, 'application/json');
  toast(`Saved ${CONFIG_FILE}. Uploading it to the repository has the same effect as Publish.`);
}
function importDraft() {
  pickFile('.json', text => {
    let parsed; try { parsed = JSON.parse(text); } catch (e) { toast('That is not a VCR2 config file.', 'err'); return; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) { toast('That is not a VCR2 config file.', 'err'); return; }
    try { ST.draft = normalizeConfig(parsed); saveStudioDraft(); renderStudio(); toast('Config imported into your draft. Review it, then publish.'); }
    catch (e) { toast('That is not a VCR2 config file.', 'err'); }
  });
}
function discardDraft() {
  if (!confirm('Throw away your unpublished changes and go back to the live version?')) return;
  ST.draft = normalizeConfig(JSON.parse(JSON.stringify(CFG_PUBLISHED))); draftBase.set(ST.sha); ST.conflict = false;
  try { localStorage.removeItem('vcr2-studio-draft'); localStorage.setItem('vcr2-studio-preview', '0'); } catch (e) {}
  refreshAfterConfig(); renderStudio();
}

/* ═══════════════════════════════════════════════════════════════
   START PAGE — pick what an investor told you, land on the right screen
   ═══════════════════════════════════════════════════════════════ */
function paneStHome() {
  const d = ST.draft, n = (x) => Array.isArray(x) ? x.length : Object.keys(x || {}).length;
  const card = (tab, title, desc, count) => `<button class="st-card" data-click="studioTab" data-a="${esc(tab)}"><b>${esc(title)}</b><span>${esc(desc)}</span>${count ? `<em>${count} of yours</em>` : ''}</button>`;
  return `<p class="pg-desc">Everything that decides how a company is judged can be changed here, no code. Pick what an investor told you, make the change, preview it, then publish. Only you can publish.</p>
    <div class="block-title">An investor told you…</div>
    <div class="st-cards">
      ${card('standards', '…a different value is healthy', 'Change what counts as poor, good and excellent for any metric, at each stage.', n(d.thresholds))}
      ${card('metrics', '…to track a new number', 'Add a metric computed from any inputs, scored or just shown.', n(d.metrics))}
      ${card('fields', '…to collect a new piece of information', 'Add an input to the form: a number, yes/no, a choice or text.', n(d.fields))}
      ${card('gates', '…that something should stop a deal', 'Add a deal-breaker: when its condition is true, no score is given.', n(d.gates))}
      ${card('patterns', '…to watch for a warning sign', 'Add a red flag (or a strength) that fires on a condition.', n(d.patterns))}
      ${card('questions', '…a question to always ask founders', 'Add questions to the question list and the founder email.', n(d.questions))}
      ${card('checks', '…to double-check a figure founders state', 'Compare a stated number with the one VCR2 computes.', n(d.checks))}
      ${card('checklist', '…a document or step for diligence', 'Add items to the diligence checklist, by stage.', n(d.checklist))}
      ${card('benchmarks', '…market data or benchmarks', 'Publish medians and quartiles; every report shows where the company sits.', n(d.benchmarks))}
      ${card('answers', '…an answer should count more or less', 'Change the score of each answer (e.g. SOC 2 Type I) and the points of yes/no questions.', n(d.categorical) + n(d.booleans))}
      ${card('defaults', '…different default assumptions', 'Exit years, target return, probabilities, exit multiple, dilution, stage ranges, evidence weights.', n(d.defaults))}
      ${card('triggers', '…a red flag should fire earlier or later', 'Change the numbers behind every built-in red flag.', n(d.patternParams))}
      ${card('tolerances', '…a check is too strict or too loose', 'Change how big a gap must be before a stated figure is flagged.', n(d.checkTol))}
      ${card('scoring', '…a dimension matters more at a stage', 'Weights of revenue, capital, go-to-market, team, market and governance.', n(d.stageWeights))}
      ${card('models', '…about a sector you do not cover', 'Add a business model; your inputs and metrics can target it.', n(d.models))}
      ${card('builtins', '…something is not relevant', 'Switch off any built-in section, input, metric, answer, check, red flag, question, request, checklist item or deal-breaker.', Object.values(d.hidden || {}).reduce((a, x) => a + x.length, 0))}
      ${card('labels', '…to use different words', 'Rename any built-in input, metric, section, dimension, red flag, deal-breaker or checklist item.', LABEL_KINDS.reduce((a, k) => a + n(d.labels && d.labels[k]), 0))}
      ${card('texts', '…to change the home page', 'App name, headline, introduction and footnote.', n(d.branding))}
      ${card('look', '…a different look', 'Pick the identity, light or dark by default, and the colours.', n(d.look))}
      ${card('anytext', '…to reword any sentence', 'Click any text on the site, or search every sentence, and replace it.', n(d.texts))}
      ${card('constants', '…a scoring rule should be stricter or looser', 'The curve, caps, confidence rule, evidence handling, boundary cases and currency behind every score.', n(d.settings))}
      ${card('details', '…what a built-in item says or asks', 'Edit the explanation, question and bands of any built-in input, check, deal-breaker or red flag.', Object.values(d.meta || {}).reduce((a, x) => a + n(x), 0))}
      ${card('dimensions', '…to add or rename a dimension', 'The six scored areas, or one of your own, with its weight.', n(d.dimensions))}
      ${card('stages', '…to add or rename a stage', 'Series C, Growth or your own, scored like a built-in stage.', n(d.stages))}
      ${card('differs', '…to see what differs from built-in', 'Every change in your draft in one list, each with a way back.', '')}
      ${card('advanced', '…to edit everything as one file', 'The whole configuration as JSON for bulk changes, with every change still validated.', '')}
    </div>
    <p class="field-hint" style="margin-top:10px">Nothing you do here is permanent until you publish, and every change can be undone: switched-off items come back with one tick, and every value has a way back to the built-in default.</p>`;
}

/* ═══════════════════════════════════════════════════════════════
   SCORED ANSWERS — the score each choice earns, and yes/no points
   ═══════════════════════════════════════════════════════════════ */
function paneStAnswers() {
  const d = ST.draft;
  const catBlock = CAT_DEFS.map(([key, field, label, w0]) => {
    const cfg = RUBRIC.categorical[key], ov = d.categorical[key] || {}, wk = 'cat_' + key;
    const am = d.meta.answers && d.meta.answers[key], ml = am && Array.isArray(am.models) ? (am.models.length ? am.models : null) : cfg.models;
    const models = ml ? ` <span class="field-hint">(${esc(ml.map(m => modelLabel(m)).join(', '))} only)</span>` : '';
    /* Choices added to the input in Built-in details can be scored here too. */
    const added = (((d.meta.fields || {})[field] || {}).addOptions || []).filter(o => !(o in cfg.map));
    return `<div class="ans-card"><div class="ans-h"><b>${esc(label)}</b>${models}<span class="field-hint">${esc(DIM_LABEL[cfg.dim])}</span></div>
      <table class="ledger"><tbody>${Object.keys(cfg.map).concat(added).map(opt => `<tr><td>${esc(opt)}${opt in cfg.map ? '' : ' <span class="pill amber">added by you</span>'}</td><td style="width:170px;text-align:right"><input class="st-num" type="number" min="0" max="100" step="any" value="${esc(ov[opt] != null ? ov[opt] : (opt in cfg.map ? cfg.map[opt] : ''))}" placeholder="${opt in cfg.map ? '' : 'not scored'}" data-cat="${esc(key)}" data-opt="${esc(opt)}" data-change="catScore"> <span class="field-hint">/100${ov[opt] != null && opt in cfg.map ? ` · built-in ${cfg.map[opt]}` : ''}</span></td></tr>`).join('')}
      <tr><td style="color:var(--t2)">Weight inside ${esc(DIM_LABEL[cfg.dim].toLowerCase())}</td><td style="text-align:right"><input class="st-num" type="number" step="any" min="0" value="${esc(d.metricWeights[wk] != null ? d.metricWeights[wk] : w0)}" data-change="setCatWeight" data-a="${esc(key)}"> <span class="field-hint">built-in ${w0}</span></td></tr></tbody></table>
      ${d.categorical[key] || d.metricWeights[wk] != null ? `<button class="btn btn-ghost btn-sm" data-click="resetCat" data-a="${esc(key)}">Back to the built-in scores</button>` : ''}</div>`;
  }).join('');
  const boolRows = RUBRIC.booleans.map(b => {
    const k = boolKey(b), f = ALL_FIELDS().find(x => x.id === b.id) || { lbl:b.id }, ov = d.booleans[k];
    const when = b.pts > 0 ? (b.good ? 'Yes' : 'No') : (b.good ? 'No' : 'Yes');
    return `<tr><td>${esc(f.lbl)}<div class="field-hint">${esc(b.note)}${b.models ? ' · ' + esc(b.models.map(m => modelLabel(m)).join(', ')) + ' only' : ''}</div></td><td class="m">${when}</td><td class="m">${b.pts > 0 ? 'adds' : 'removes'}</td>
      <td style="white-space:nowrap"><input class="st-num" type="number" min="0" max="50" step="any" value="${esc(ov != null ? ov : Math.abs(b.pts))}" data-bool="${esc(k)}" data-change="boolPts"> <span class="field-hint">pts in ${esc(DIM_LABEL[b.dim].toLowerCase())}${ov != null ? ` · built-in ${Math.abs(b.pts)}` : ''}</span></td></tr>`;
  }).join('');
  return `<p class="pg-desc">Some inputs are answers rather than numbers. Here you set how much each answer is worth. A choice earns a score out of 100 inside its dimension; a yes/no answer adds or removes points from its dimension (capped at ±${sx('boolCap')} per dimension). Set points to 0 to make an answer neutral.</p>
    <div class="block-title">Choices</div><div class="ans-grid">${catBlock}</div>
    <div class="block-title" style="margin-top:15px">Yes / no answers</div>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Question</th><th>When the answer is</th><th>It</th><th>Points</th></tr></thead><tbody>${boolRows}</tbody></table></div>
    ${Object.keys(d.booleans).length ? `<button class="btn btn-ghost btn-sm" style="margin-top:6px" data-click="boolReset">Put every yes/no back to the built-in points</button>` : ''}`;
}
function setCatScore(el) {
  const key = el.dataset.cat, opt = el.dataset.opt, v = parseNum(el.value), base = RUBRIC.categorical[key].map[opt];
  const m = Object.assign({}, ST.draft.categorical[key] || {});
  if (v == null || v === base) delete m[opt]; else m[opt] = Math.min(100, Math.max(0, v));
  if (Object.keys(m).length) ST.draft.categorical[key] = m; else delete ST.draft.categorical[key];
  saveStudioDraft(); renderStudioPane();
}
function setCatWeight(key, v) {
  const n = parseNum(v), w0 = (CAT_DEFS.find(c => c[0] === key) || [])[3];
  if (n != null && n <= 0) { toast('The weight must be above 0. To stop scoring an answer, switch it off in “Switch on or off”.', 'err'); renderStudioPane(); return; }
  if (n == null || n === w0) delete ST.draft.metricWeights['cat_' + key]; else ST.draft.metricWeights['cat_' + key] = n;
  saveStudioDraft(); renderStudioPane();
}
function resetCat(key) { delete ST.draft.categorical[key]; delete ST.draft.metricWeights['cat_' + key]; saveStudioDraft(); renderStudioPane(); }
function setBoolPts(el) {
  const k = el.dataset.bool, v = parseNum(el.value), b = RUBRIC.booleans.find(x => boolKey(x) === k);
  if (v == null || (b && v === Math.abs(b.pts))) delete ST.draft.booleans[k]; else ST.draft.booleans[k] = Math.min(50, Math.max(0, v));
  saveStudioDraft(); renderStudioPane();
}

/* ═══════════════════════════════════════════════════════════════
   DEFAULTS & ASSUMPTIONS — used whenever a field is left blank
   ═══════════════════════════════════════════════════════════════ */
function paneStDefaults() {
  const d = ST.draft.defaults || {}, ex = d.exit || {}, dl = d.deal || {}, sm = d.sim || {}, sr = d.stageRange || {}, ev = d.evidence || {};
  const B = BASE;
  const inp = (path, v, base, extra) => `<input class="st-num" type="number" step="any" value="${v != null ? esc(v) : ''}" placeholder="${esc(base)}" data-change="setDefault" data-a="${esc(path)}" ${extra || ''}>`;
  const stageRow = (label, path, obj, baseObj, unit) => `<tr><td>${esc(label)}</td>${STAGE_IDS.map(st => `<td>${inp(path + '.' + st, obj && obj[st], baseObj[st])}</td>`).join('')}<td class="field-hint">${esc(unit)}</td></tr>`;
  const stageHead = `<thead><tr><th></th>${STAGE_IDS.map(st => `<th>${esc(stageName(st))}</th>`).join('')}<th></th></tr></thead>`;
  const probs = st => (ex.probs && ex.probs[st]) || B.exit.probs[st];
  return `<p class="pg-desc">These are the values VCR2 uses when an assessment leaves a field blank. Each box shows the built-in value in grey; type a number to replace it, clear the box to go back.</p>
    <div class="block-title">Exit scenarios (VC Method and First Chicago)</div>
    <div class="tbl-wrap"><table class="ledger">${stageHead}<tbody>
      ${stageRow('Years to exit', 'exit.years', ex.years, B.exit.years, 'years')}
      ${stageRow('Target annual return (IRR)', 'exit.irr', ex.irr, B.exit.irr, '%')}
      ${['Downside','Base','Upside'].map((nm, i) => `<tr><td>Probability of the ${nm.toLowerCase()} case</td>${STAGE_IDS.map(st => `<td><input class="st-num" type="number" step="any" min="0" value="${ex.probs && ex.probs[st] ? esc(ex.probs[st][i]) : ''}" placeholder="${B.exit.probs[st][i]}" data-change="setProb" data-a="${esc(st)}" data-b="#${i}"></td>`).join('')}<td class="field-hint">% (rescaled to 100)</td></tr>`).join('')}
    </tbody></table></div>
    <div class="st-row"><span>First Chicago discount rate (%)</span>${inp('exit.fcRate', ex.fcRate, B.exit.fcRate)}</div>
    <div class="st-row"><span>Base case: growth slows by this much each year (%)</span>${inp('exit.decayBase', ex.decayBase, Math.round((1 - B.exit.keepBase) * 100))}</div>
    <div class="st-row"><span>Upside case: growth slows by this much each year (%)</span>${inp('exit.decayUp', ex.decayUp, Math.round((1 - B.exit.keepUp) * 100))}</div>
    <div class="st-row"><span>Downside case: sale at this multiple of today’s ARR (x)</span>${inp('exit.downMultiple', ex.downMultiple, B.exit.downMultiple)}</div>
    <div class="block-title" style="margin-top:15px">Deal</div>
    <div class="st-row"><span>Exit multiple on ARR (x)</span>${inp('deal.exit_multiple', dl.exit_multiple, B.deal.exit_multiple)}</div>
    <div class="st-row"><span>Dilution per future round (%)</span>${inp('deal.dilution', dl.dilution, B.deal.dilution)}</div>
    <div class="st-row"><span>Option pool required post-money (%)</span>${inp('deal.pool_target', dl.pool_target, B.deal.pool_target)}</div>
    <div class="tbl-wrap"><table class="ledger">${stageHead}<tbody>${stageRow('Further priced rounds before exit', 'deal.future_rounds', dl.future_rounds, B.deal.future_rounds, 'rounds')}</tbody></table></div>
    <div class="block-title" style="margin-top:15px">Runway simulation</div>
    <div class="st-row"><span>Monthly growth fades by (%)</span>${inp('sim.decay', sm.decay, B.assume.decay)}</div>
    <div class="st-row"><span>Horizon (months)</span>${inp('sim.horizon', sm.horizon, B.assume.horizon)}</div>
    <div class="st-row"><span>Runway kept in reserve when sizing capital needed (months)</span>${inp('sim.buffer', sm.buffer, B.assume.buffer)}</div>
    <div class="block-title" style="margin-top:15px">Stage ARR ranges</div>
    <p class="field-hint" style="margin-bottom:4px">Shown on the setup page and used to flag a company graded against the wrong stage.</p>
    <div class="tbl-wrap"><table class="ledger wide-num">${stageHead}<tbody>
      <tr><td>From ($)</td>${STAGE_IDS.map(st => `<td>${inp('stageRange.' + st + '.lo', sr[st] && sr[st].lo, B.stageRange[st].lo == null ? 'n/a' : B.stageRange[st].lo)}</td>`).join('')}<td></td></tr>
      <tr><td>To ($)</td>${STAGE_IDS.map(st => `<td>${inp('stageRange.' + st + '.hi', sr[st] && sr[st].hi, B.stageRange[st].hi == null ? 'n/a' : B.stageRange[st].hi)}</td>`).join('')}<td></td></tr></tbody></table></div>
    <div class="block-title" style="margin-top:15px">How much each source of evidence counts</div>
    <p class="field-hint" style="margin-bottom:4px">0 to 100. Stronger sources narrow the confidence band around the score.</p>
    ${EVIDENCE.map((e, i) => { const k = e.id === '' ? 'unverified' : e.id; return `<div class="st-row"><span>${esc(e.label)}</span>${inp('evidence.' + k, ev[k] != null ? Math.round(ev[k] * 100) : null, Math.round(B.evidence[i] * 100))}</div>`; }).join('')}
    ${Object.keys(d).length ? `<button class="btn btn-ghost btn-sm" style="margin-top:9px" data-click="defaultsReset">Put every default back to the built-in value</button>` : ''}`;
}
function setDefault(path, v) {
  const n = parseNum(v), parts = path.split('.');
  const d = ST.draft.defaults = ST.draft.defaults || {};
  let o = d;
  for (let i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
  const last = parts[parts.length - 1];
  const prev = o[last];
  if (n == null) delete o[last]; else o[last] = parts[0] === 'evidence' ? Math.min(1, Math.max(0, n / 100)) : n;
  if (parts[0] === 'stageRange') {
    const r = Object.assign({}, BASE.stageRange[parts[1]], o);
    if (r.lo != null && r.hi != null && r.lo > r.hi) { if (prev == null) delete o[last]; else o[last] = prev; toast('“From” must be below “To” for the same stage.', 'err'); }
  }
  /* tidy empty objects */
  const prune = x => { Object.keys(x).forEach(k => { if (x[k] && typeof x[k] === 'object' && !Array.isArray(x[k])) { prune(x[k]); if (!Object.keys(x[k]).length) delete x[k]; } }); };
  prune(d);
  const clean = normalizeConfig({ defaults:d }).defaults;
  if (canonJSON(clean) !== canonJSON(d)) toast(n != null && n !== getPath(clean, parts) && getPath(clean, parts) != null ? `Kept within the allowed range: ${getPath(clean, parts)}.` : 'That value is not allowed here; the built-in value is kept.', 'err');
  ST.draft.defaults = clean;
  saveStudioDraft(); renderStudioPane(); renderStudioStatus();
}
function getPath(o, parts) { let x = o; for (const k of parts) { if (x == null || typeof x !== 'object') return null; x = x[k]; } return typeof x === 'number' && parts[0] === 'evidence' ? Math.round(x * 100) : x; }
function setProb(st, i, v) {
  const d = ST.draft.defaults = ST.draft.defaults || {}; d.exit = d.exit || {}; d.exit.probs = d.exit.probs || {};
  const cur = (d.exit.probs[st] || BASE.exit.probs[st]).slice(), n = parseNum(v);
  cur[i] = n == null ? BASE.exit.probs[st][i] : Math.max(0, n);
  if (cur.every(v => v === 0)) { toast('At least one case needs a probability above 0.', 'err'); renderStudioPane(); return; }
  if (JSON.stringify(cur) === JSON.stringify(BASE.exit.probs[st])) delete d.exit.probs[st]; else d.exit.probs[st] = cur;
  if (!Object.keys(d.exit.probs).length) delete d.exit.probs; if (!Object.keys(d.exit).length) delete d.exit;
  saveStudioDraft(); renderStudioPane();
}

/* ═══════════════════════════════════════════════════════════════
   RED-FLAG TRIGGERS and CHECK TOLERANCES of the built-ins
   ═══════════════════════════════════════════════════════════════ */
function paneStTriggers() {
  const d = ST.draft.patternParams;
  return `<p class="pg-desc">The numbers that make each built-in red flag or strength appear. Change one and the flag fires earlier or later for every report. To stop a flag entirely, switch it off in “Switch on or off”.</p>
    <input class="form-inp" placeholder="Search a red flag…" data-input="filterTrigRows" style="max-width:420px;margin-bottom:9px">
    <div class="tbl-wrap trig-tbl"><table class="ledger"><thead><tr><th>Red flag or strength</th><th>Fires when…</th><th>Value</th><th></th></tr></thead><tbody>
    ${Object.entries(PATTERN_PARAMS).map(([id, def]) => def.p.map(([k, dv, label, unit], j) => { const ov = d[id] && d[id][k];
      return `<tr data-q="${esc((def.label + ' ' + label).toLowerCase())}">${j === 0 ? `<td rowspan="${def.p.length}"><b>${esc(def.label)}</b>${d[id] ? ' <span class="pill amber">yours</span>' : ''}</td>` : ''}
        <td class="trig-when">${esc(label)}</td><td style="white-space:nowrap"><input class="st-num" type="number" step="any" value="${ov != null ? esc(ov) : ''}" placeholder="${esc(dv)}" data-pat="${esc(id)}" data-key="${esc(k)}" data-change="trigger"> <span class="field-hint">${esc(unit)}${ov != null ? ` · built-in ${dv}` : ''}</span></td>
        ${j === 0 ? `<td rowspan="${def.p.length}" style="text-align:right">${d[id] ? `<button class="btn btn-ghost btn-sm" data-click="patReset" data-a="${esc(id)}">Reset</button>` : ''}</td>` : ''}</tr>`; }).join('')).join('')}
    </tbody></table></div>`;
}
function filterTrigRows(q) { q = String(q || '').trim().toLowerCase(); document.querySelectorAll('.trig-tbl tbody tr').forEach(r => r.style.display = !q || r.dataset.q.includes(q) ? '' : 'none'); if (!q) renderStudioPane(); }
function setTrigger(el) {
  const id = el.dataset.pat, k = el.dataset.key, v = parseNum(el.value), dv = (PATTERN_PARAMS[id].p.find(x => x[0] === k) || [])[1];
  const m = Object.assign({}, ST.draft.patternParams[id] || {});
  if (v == null || v === dv) delete m[k]; else m[k] = v;
  if (Object.keys(m).length) ST.draft.patternParams[id] = m; else delete ST.draft.patternParams[id];
  saveStudioDraft(); renderStudioPane();
}
function paneStTolerances() {
  const d = ST.draft.checkTol;
  return `<p class="pg-desc">How far a figure the company states can be from the one VCR2 computes before it is flagged: first as a minor inconsistency, then as a material contradiction (which counts towards withholding the score). Leave a box empty to keep the built-in value.</p>
    <div class="tbl-wrap"><table class="ledger"><thead><tr><th>Check</th><th>Minor beyond</th><th>Material beyond</th><th>Unit</th><th></th></tr></thead><tbody>
    ${CHECK_TOLS.map(c => { const o = d[c.id] || {}; return `<tr><td>${esc(c.title)}${d[c.id] ? ' <span class="pill amber">yours</span>' : ''}</td>
      <td><input class="st-num" type="number" step="any" min="0" value="${o.tol != null ? esc(o.tol) : ''}" placeholder="${c.tol}" data-chk="${c.id}" data-k="tol" data-change="tol"></td>
      <td>${c.hard == null ? '<span class="field-hint">single threshold</span>' : `<input class="st-num" type="number" step="any" min="0" value="${o.hard != null ? esc(o.hard) : ''}" placeholder="${c.hard}" data-chk="${c.id}" data-k="hard" data-change="tol">`}</td>
      <td class="field-hint">${esc(c.unit)}</td><td style="text-align:right">${d[c.id] ? `<button class="btn btn-ghost btn-sm" data-click="tolReset" data-a="${esc(c.id)}">Reset</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="field-hint" style="margin-top:4px">Your own checks carry their tolerances in the Checks tab. The form-against-ledger comparisons have a tolerance per field in the list above.</p>`;
}
function setTol(el) {
  const id = el.dataset.chk, k = el.dataset.k, v = parseNum(el.value), c = CHECK_TOLS.find(x => x.id === id);
  const o = Object.assign({}, ST.draft.checkTol[id] || {});
  if (v == null || v === c[k] || v < 0) delete o[k]; else o[k] = v;
  const tol = o.tol != null ? o.tol : c.tol, hard = o.hard != null ? o.hard : c.hard;
  if (hard != null && tol > hard) { toast('“Minor beyond” cannot be larger than “material beyond”.', 'err'); renderStudioPane(); return; }
  if (Object.keys(o).length) ST.draft.checkTol[id] = o; else delete ST.draft.checkTol[id];
  saveStudioDraft(); renderStudioPane();
}

/* ═══════════════════════════════════════════════════════════════
   DEAL-BREAKERS, BENCHMARK DATA and BUSINESS MODELS
   ═══════════════════════════════════════════════════════════════ */
function paneStGates() {
  const L = ST.draft.gates, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="gates" data-b="#-1">Add a deal-breaker</button>`;
  return `<p class="pg-desc">A deal-breaker is flagged while its condition is true: the score is still shown, and the deal-breaker sits at the top of the report, the memo and the founder email. Use it for anything an investor would never invest past, for example <code>top1_pct &gt; 50</code> or <code>litigation == 1</code>. The built-in ones (IP, cap table, taxes, too many contradictions) are in “Switch on or off”.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Deal-breaker</th><th>When</th><th></th></tr></thead><tbody>
      ${L.map((g, i) => `<tr><td>${esc(g.title)}</td><td class="m">${esc(g.when)}</td>${rowActions('gates', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('deal-breakers of your own', add)}`;
}
function editGate(g, i) {
  openModal(i >= 0 ? 'Edit deal-breaker' : 'Add a deal-breaker', `
    ${edRow('Title', `<input class="form-inp" id="ed-title" value="${esc(g.title || '')}" placeholder="e.g. One customer is more than half of revenue">`)}
    ${edRow('Stops the deal when', formulaBox('ed-when', g.when), 'A condition. While it is true, no score is given.')}
    ${edRow('Why it matters', `<textarea class="intake-ta" id="ed-why" style="min-height:60px">${esc(g.why || '')}</textarea>`)}
    ${edRow('What to ask the founders (goes in the email)', `<textarea class="intake-ta" id="ed-ask" style="min-height:50px">${esc(g.ask || '')}</textarea>`)}
    ${edRow('If it stays unresolved, I… (your lever, optional)', `<textarea class="intake-ta" id="ed-lever" style="min-height:44px" placeholder="${esc(LEVER_DEFAULTS.gates)}">${esc(g.lever || '')}</textarea>`, 'Shown to you in the report and the memo. The founder email never carries it.')}
    ${edRow('Risk category on the risk map', `<select class="field-select" id="ed-risk">${optionList([['','Legal & regulatory (default)']].concat(RISK_TYPES), g.risk || '')}</select>`)}`,
    [{ label:'Save deal-breaker', primary:true, onClick:() => {
      const title = val('ed-title').trim(); if (!title) { toast('Give the deal-breaker a title.', 'err'); return; }
      if (!checkFormula('ed-when', false)) { toast('Fix the condition first.', 'err'); return; }
      commitItem('gates', i, { id:g.id || 'g_' + slug(title).slice(0, 24) + '_' + Date.now().toString(36).slice(-4), title, when:val('ed-when').trim(), why:val('ed-why').trim(), ask:val('ed-ask').trim(), risk:val('ed-risk'), lever:val('ed-lever').trim() });
    } }]);
  checkFormula('ed-when', false);
}
function benchMetricOpts() {
  const out = [];
  knownIdentifiers(ST.draft).forEach((info, id) => { if (info.kind === 'metric' || info.kind === 'custom metric' || ((info.kind === 'field' || info.kind === 'custom field') && (info.t === 'num' || !info.t))) out.push([id, `${info.label}`]); });
  return out.sort((a, b) => a[1].localeCompare(b[1]));
}
function paneStBenchmarks() {
  const L = ST.draft.benchmarks, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="benchmarks" data-b="#-1">Add a benchmark</button>`;
  const lbl = k => (knownIdentifiers(ST.draft).get(k) || {}).label || k;
  return `<p class="pg-desc">Reference data you find (a report’s median NRR at Series A, the top quartile for gross margin) published for everyone. Each report shows where the company sits against it (bottom quartile to top quartile) with your source. To change the bar the score uses, go to Healthy ranges.</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${add}<button class="btn btn-ghost btn-sm" data-click="pasteBenchmarks">Paste many rows at once</button></div>
    ${L.length ? `<div class="tbl-wrap"><table class="ledger"><thead><tr><th>Metric</th><th>Stage</th><th style="text-align:right">25th</th><th style="text-align:right">Median</th><th style="text-align:right">75th</th><th>Source</th><th></th></tr></thead><tbody>
      ${L.map((b, i) => `<tr><td>${esc(lbl(b.metric))}</td><td>${esc(b.stage === 'all' ? 'All stages' : stageName(b.stage))}</td><td class="m" style="text-align:right">${b.p25 == null ? 'n/a' : esc(b.p25)}</td><td class="m" style="text-align:right">${esc(b.median)}</td><td class="m" style="text-align:right">${b.p75 == null ? 'n/a' : esc(b.p75)}</td><td style="color:var(--t2)">${esc(b.source)}${b.year ? ' (' + esc(b.year) + ')' : ''}</td>${rowActions('benchmarks', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('benchmarks', '')}`;
}
function editBenchmark(b, i) {
  openModal(i >= 0 ? 'Edit benchmark' : 'Add a benchmark', `
    ${edRow('Metric', `<select class="field-select" id="ed-metric">${optionList(benchMetricOpts(), b.metric || 'nrr')}</select>`, 'Percentages as numbers (110 for 110%), money in dollars, multiples as numbers (1.5).')}
    ${edRow('Stage', `<select class="field-select" id="ed-stage">${optionList([['all','All stages']].concat(STAGE_IDS.map(s => [s, stageName(s)])), b.stage || 'all')}</select>`)}
    ${edRow('25th percentile (optional)', `<input class="form-inp" id="ed-p25" type="number" step="any" value="${b.p25 != null ? esc(b.p25) : ''}">`)}
    ${edRow('Median', `<input class="form-inp" id="ed-med" type="number" step="any" value="${b.median != null ? esc(b.median) : ''}">`)}
    ${edRow('75th percentile (optional)', `<input class="form-inp" id="ed-p75" type="number" step="any" value="${b.p75 != null ? esc(b.p75) : ''}">`)}
    ${edRow('Source', `<input class="form-inp" id="ed-src" value="${esc(b.source || '')}" placeholder="e.g. a published SaaS benchmark report">`)}
    ${edRow('Year', `<input class="form-inp" id="ed-year" value="${esc(b.year || '')}" placeholder="2026">`)}`,
    [{ label:'Save benchmark', primary:true, onClick:() => {
      const med = parseNum(val('ed-med')), p25 = parseNum(val('ed-p25')), p75 = parseNum(val('ed-p75'));
      if (med == null) { toast('Enter at least the median.', 'err'); return; }
      if ((p25 != null && p25 > med) || (p75 != null && p75 < med)) { toast('The 25th percentile must be at or below the median, and the 75th at or above it.', 'err'); return; }
      commitItem('benchmarks', i, { id:b.id || 'b_' + Date.now().toString(36), metric:val('ed-metric'), stage:val('ed-stage'), p25, median:med, p75, source:val('ed-src').trim(), year:val('ed-year').trim() });
    } }]);
}
function pasteBenchmarks() {
  openModal('Paste benchmark rows', `
    <p class="pg-desc" style="margin-bottom:6px">One row per line: <code>metric, stage, 25th, median, 75th, source, year</code>. The metric can be its name (e.g. <code>nrr</code>) or its label (e.g. Net revenue retention). Stage is pre-seed, seed, A, B or all. Leave a percentile empty if you only have the median.</p>
    <textarea class="intake-ta" id="bm-paste" style="min-height:160px" placeholder="nrr, A, 100, 110, 120, Public SaaS survey, 2026&#10;gross_margin, all, 65, 74, 80, Public SaaS survey, 2026"></textarea>`,
    [{ label:'Add these rows', primary:true, onClick:() => {
      const opts = benchMetricOpts(), byLabel = new Map(opts.map(([id, l]) => [l.toLowerCase(), id])), ids = new Set(opts.map(o => o[0]));
      const stageOf = s => { s = String(s || '').trim().toLowerCase().replace(/[\s-]/g, ''); return s === '' || s === 'all' ? 'all' : s === 'preseed' ? 'preseed' : s === 'seed' ? 'seed' : /^(a|seriesa)$/.test(s) ? 'a' : /^(b|seriesb|b\+|seriesb\+)$/.test(s) ? 'b' : null; };
      const rows = parseCSV(val('bm-paste')); let added = 0, reordered = 0; const bad = [];
      rows.forEach((r, n) => {
        if (!r.length || r.every(x => !String(x).trim())) return;
        const m0 = String(r[0] || '').trim(), metric = ids.has(m0) ? m0 : byLabel.get(m0.toLowerCase());
        const st = stageOf(r[1]), p25 = parseNum(r[2]), med = parseNum(r[3]), p75 = parseNum(r[4]);
        if (!metric || !st || med == null) { bad.push(n + 1); return; }
        const o = orderQuartiles({ p25, median:med, p75 }); if (o.p25 !== p25 || o.p75 !== p75) reordered++;
        ST.draft.benchmarks.push({ id:'b_' + Date.now().toString(36) + n, metric, stage:st, p25:o.p25, median:med, p75:o.p75, source:String(r[5] || '').trim(), year:String(r[6] || '').trim() }); added++;
      });
      saveStudioDraft(); closeModal(); renderStudioPane();
      toast(`${added} benchmark${added === 1 ? '' : 's'} added${reordered ? ` · ${reordered} put in order (25th ≤ median ≤ 75th, by value)` : ''}${bad.length ? ` · line${bad.length === 1 ? '' : 's'} ${bad.join(', ')} not understood` : ''}.`, bad.length ? 'err' : 'ok');
    } }]);
}
function paneStModels() {
  const L = ST.draft.models, add = `<button class="btn btn-primary btn-sm" data-click="editItem" data-a="models" data-b="#-1">Add a business model</button>`;
  return `<p class="pg-desc">The setup page offers B2B SaaS, AI application, marketplace and fintech. Add another (hardware, consumer subscription, biotech) and it appears there for everyone. Your inputs and metrics can then be limited to it (the “Business models” boxes in their editors). Built-in metrics that apply to every model still apply.</p>
    ${L.length ? `<div style="margin-bottom:8px">${add}</div><div class="tbl-wrap"><table class="ledger"><thead><tr><th>Model</th><th>Description</th><th>Name in conditions</th><th></th></tr></thead><tbody>
      ${L.map((m, i) => `<tr><td>${esc(m.emoji)} ${esc(m.name)}</td><td style="color:var(--t2)">${esc(m.desc)}</td><td class="m">model == '${esc(m.id)}'</td>${rowActions('models', i)}</tr>`).join('')}</tbody></table></div>` : stEmpty('business models of your own', add)}`;
}
function editModel(m, i) {
  openModal(i >= 0 ? 'Edit business model' : 'Add a business model', `
    ${edRow('Name', `<input class="form-inp" id="ed-name" value="${esc(m.name || '')}" placeholder="e.g. Hardware">`)}
    ${edRow('Short description', `<input class="form-inp" id="ed-desc" value="${esc(m.desc || '')}" placeholder="e.g. Devices with recurring software">`)}
    ${edRow('Icon (one emoji)', `<input class="form-inp" id="ed-emoji" value="${esc(m.emoji || '🧩')}" maxlength="4" style="max-width:90px">`)}
    ${edRow('Starts from', `<select class="field-select" id="ed-from">${optionList([['', 'Nothing: only the metrics that apply to every model'], ...BASE.models.map(x => [x.id, x.n])], m.from || '')}</select>`, 'Uses the metrics, checks and patterns of that built-in model, so you do not rebuild them.')}
    ${edRow('Note shown under the model cards (optional)', `<textarea class="intake-ta" id="ed-note" style="min-height:60px">${esc(m.note || '')}</textarea>`)}`,
    [{ label:'Save business model', primary:true, onClick:() => {
      const name = val('ed-name').trim(); if (!name) { toast('Give the model a name.', 'err'); return; }
      let id = m.id;
      if (!id) { const base = 'x_' + (slug(name).replace(/^[^a-z]+/, '') || 'model').slice(0, 30); id = base; let k = 2; while (BASE.models.some(x => x.id === id) || ST.draft.models.some(x => x.id === id)) id = base + '_' + k++; }
      commitItem('models', i, { id, name, desc:val('ed-desc').trim(), emoji:val('ed-emoji').trim() || '🧩', from:val('ed-from'), note:val('ed-note').trim() });
    } }]);
}
