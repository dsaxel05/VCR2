/* ═══════════════════════════════════════════════════════════════
   SMART FILL: ENGINE (E2 to E6). Rules only: what kind of document,
   which label means which field, which column is the latest actual,
   which number is a target or someone else's figure, and how sure we
   are. Every proposal says where it came from and why.
   ═══════════════════════════════════════════════════════════════ */
/* document types: file-name words, sheet names and keywords, each with a weight; the role sets the evidence tag (S6) */
const SF_TYPES = [
  { id:'ledger', role:'export', name:/ledger|mrr|revenue.by.customer/i, words:[/\bmrr\b/i, /customer/i] },
  { id:'deck', role:'deck', name:/deck|presentation|pitch|overview/i, words:[/traction|market|team|why now|the problem|our solution|we are raising/i, /tam\b|addressable/i] },
  { id:'update', role:'deck', name:/update|letter|cfo|reply|monthly/i, words:[/\bhi (all|everyone)|dear investors|bonjour|update|this month|runway/i] },
  { id:'model', role:'model', name:/model|p.?&.?l|bridge|financ|budget/i, words:[/opening arr|closing arr|gross margin|p&l|arr bridge|ltm|forecast/i] },
  { id:'captable', role:'model', name:/cap.?table|capitali[sz]ation/i, words:[/fully diluted|shares|option pool|holder|preferred|common/i] },
  { id:'termsheet', role:'model', name:/term.?sheet|terms/i, words:[/pre-money|liquidation preference|anti-dilution|pro rata|term sheet|summary of terms/i] },
  { id:'bank', role:'bank', name:/bank|statement|account/i, words:[/statement period|ending balance|opening balance|available balance|account ending/i] },
  { id:'receivables', role:'export', name:/aging|ageing|receivable|\bar\b/i, words:[/91-120|120\+|receivables|aging|deferred revenue/i] },
  { id:'crm', role:'export', name:/pipeline|crm|opportunit/i, words:[/win rate|pipeline coverage|sales cycle|quota|opportunity|closed won/i] },
  { id:'headcount', role:'export', name:/headcount|team.?plan|people/i, words:[/headcount|engineering|g&a|open roles|loaded cost/i] },
  { id:'security', role:'model', name:/security|compliance|legal/i, words:[/soc ?2|penetration test|uptime|litigation|ip assignment|data processing agreement/i] },
  { id:'market', role:'deck', name:/market|research|survey|nps|reference/i, words:[/net promoter|sean ellis|very disappointed|competitor|target accounts|respondents/i] },
  { id:'audited', role:'audited', name:/audit/i, words:[/independent auditor|in our opinion|present fairly|balance sheet/i] },
  { id:'metrics', role:'export', name:/metric|export|kpi/i, words:[/"?metrics"?|as_of|active_customers/i] },
];
const SF_ROLE_TAG = { export:'export', model:'model', deck:'deck', bank:'bank', audited:'audited', unknown:'' };
function sfClassify(doc) {
  const text = sfDocText(doc).slice(0, 60000), name = doc.file || '';
  const sheets = doc.blocks.filter(b => b.hints && b.hints.sheet).map(b => b.hints.sheet).join(' ');
  /* an e-mail or an update in sentences is the founder speaking: it is a claim, never an export, whatever words it uses */
  const table = doc.blocks.some(b => b.type === 'table'), voice = !table && /\b(?:we|our|we're|i|nous|notre|nos)\b/i.test(text);
  const ranked = SF_TYPES.map(t => {
    const xl = SF_TYPES_INTL[t.id] || [];
    let s = t.name.test(name) || (xl[0] && xl[0].test(name)) ? 3 : 0;
    if (sheets && (t.name.test(sheets) || (xl[0] && xl[0].test(sheets)))) s += 2;
    t.words.concat(xl.slice(1)).forEach(w => { const n = (text.match(new RegExp(w.source, 'gi')) || []).length; s += Math.min(4, n) * 0.6; });
    const own = ((sfOwn().docTypes || {})[t.id] || {}).words || [], low = text.toLowerCase();
    own.forEach(w => { const k = String(w).toLowerCase(); if (k && low.includes(k)) s += 1.2; });
    if (doc.kind === 'json' && t.id === 'metrics') s += 3;
    if ((doc.kind === 'pptx' || doc.slides) && t.id === 'deck') s += 3;
    if (doc.kind === 'eml' && t.id === 'update') s += 2;
    if (!table && t.id === 'ledger') s = 0;
    if (voice && /^(?:export|bank)$/.test(t.role) && !t.name.test(name)) s = 0;
    if (voice && t.id === 'update') s += 0.5;
    return { id:t.id, role:t.role, score:Math.round(s * 10) / 10 };
  }).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  if (sfLedgerTable(doc)) ranked.unshift({ id:'ledger', role:'export', score:99 });
  const top = ranked[0], conf = top.score >= 4 ? 'High' : top.score >= 2 ? 'Medium' : 'Low';
  return { type:top.score > 0 ? top.id : 'unknown', role:top.score > 0 ? top.role : 'unknown', conf, ranked:ranked.slice(0, 4) };
}
const sfDocText = (doc, sep) => doc.blocks.map(b => b.text || (b.rows || []).slice(0, 200).map(r => r.join(sep || ' ')).join('\n')).join('\n');
/* the currency the form is in: euros when the analysis is set to Europe */
const sfHome = opts => (opts && opts.ccy) || (typeof mktId === 'function' && mktId() === 'eu' ? 'EUR' : 'USD');
/* the words after a figure that make it a quarter's or a year's */
const SF_SPAN = /^\s*(?:net|gross)?\s*(?:(?:in|for|during|over|across|on|sur|au|pour)\s+(?:the\s+|le\s+|l['’])?(?:(?:last|past|full|first|second|third|fourth|dernier|whole)\s+)?(?:q[1-4]\b|t[1-4]\b|quarter|trimestre|h[12]\b|half|fy|year|ann[ée]e|(?:3|three|6|six|12|twelve) months)|(?:a|per|each) (?:quarter|year)|\/ ?(?:q|qtr|yr|year)\b|par (?:trimestre|an)\b)/i;
/* a unit written beside a figure or in a header: "USD m", "($k)", "k€", "in €000" */
function sfUnitScale(s) {
  const t = sfFold(String(s || ''));
  if (/(?:usd|eur|gbp|chf|[$€£])\s?(?:bn|b)\b|\bbn\s?(?:usd|eur|gbp|[$€£])/.test(t)) return 1e9;
  if (/(?:usd|eur|gbp|chf|[$€£])\s?(?:m|mm|mio|millions?)\b|\b(?:m|mm|mio|millions?)\s?(?:usd\b|eur\b|gbp\b|[$€£])/.test(t)) return 1e6;
  if (/(?:usd|eur|gbp|chf|[$€£])\s?(?:k|000s?|thousands?)\b|\b(?:k|000s?|thousands?)\s?(?:usd\b|eur\b|gbp\b|[$€£])/.test(t)) return 1e3;
  return 0;
}
/* what a sentence says that no rule understood. A figure read from prose is only proposed (High or Medium) when nothing around it
   says "later", "before", "someone else" or "a quarter": otherwise it is shown as Low, never ticked. Tables have their own checks. */
const SF_LATER = /\b(?:they model|we model|vis(?:ent|ons|er|ant)|atteindre|atteindra\w*|once|model(?:s|led)|assum(?:e|es|ed|ing)|would|could|should|might|if|aim(?:s|ing)?|hop(?:e|es|ing)|wants?|attendons|pensons|esp[ée]r\w+|pr[ée]vo(?:it|yons|ient)|si|serai(?:t|ent)|sera|seront|pourrait|d['’]ici|(?:fin|by|in|end of|en) 20[3-9]\d|(?:notre|le|our) cap\b|pour (?:fin|la fin)|goals?|we wanted|nous voulions|until|jusqu\S+|potential\w*|scenario|sc[ée]nario|pro forma)\b/i;
const SF_BEFORE = /\b(?:until now|up to now|so far we ha|rappel|as a reminder|previously|formerly|used to|au m[êe]me [âa]ge|at the same (?:age|stage)|at the time|back then|[àa] l['’][ée]poque|initially|originally|pour m[ée]moire|when we (?:last |first )?(?:met|spoke|talked)|last time|the last time|auparavant|pr[ée]c[ée]demment)\b/i;
const SF_NOWISH = /\b(?:today|now|currently|aujourd['’]?hui|actuellement|d[ée]sormais|as of|at present|it is|c['’]est|are at|sont [àa])\b/i;
/* the company's own names: in the file name, the title or signature lines, or the name the document uses most */
function sfNames(doc) {
  const n = new Map(), bl = doc.blocks.filter(b => b.type !== 'table' && b.text), own = new Set(), file = sfFold(doc.file || ''), re = /(?<![\wÀ-ÿ’'])[A-ZÀ-Ý][a-zà-ÿ]{3,}(?:[A-Z][a-z]+)?(?![\wÀ-ÿ])/g;
  const low = new Set((bl.map(b => b.text).join(' ').match(/(?<![\wÀ-ÿ])[a-zà-ÿ]{4,}/g) || []).map(sfFold));
  bl.forEach((b, i) => (b.text.match(re) || []).forEach(w => { const f = sfFold(w); if (low.has(f)) return; n.set(f, (n.get(f) || 0) + 1); if (file.includes(f) || (typeof S !== 'undefined' && S && sfFold(S.name || '').includes(f)) || (i < 2 && (b.type === 'heading' || b.text.length < 60) && !/\b(?:has|have|had|is|was|are|a|ont|vient|raised|pay|pays|bought)\b/.test(b.text) && !/^(?:hi|hello|dear|hey|bonjour|salut|cher|to|from|re)\b/i.test(b.text)) || (i >= bl.length - 2 && b.text.length < 60)) own.add(f); }));
  /* "don't mix it up with Kelbrake": in the file name or not, that one is not ours */
  for (const m of bl.map(b => b.text).join(' ').matchAll(/(?:mix(?:ed)? (?:it |them |us )?up with|confuse[d]? (?:it |us )?with|(?:pas |à ne pas )?confondre avec) ([A-ZÀ-Ý][\wÀ-ÿ-]+)/g)) { own.delete(sfFold(m[1])); low.delete(sfFold(m[1])); }
  if (!own.size && n.size) own.add([...n].sort((a, b) => b[1] - a[1])[0][0]);
  return { own, low, we:bl.some(b => /\b(?:we|our|nous|notre|nos)\b/i.test(b.text)), fix:bl.some((b, i) => i > 2 && /^\W*(?:correction|erratum|rectificatif|corrigendum)\b/i.test(b.text)),   /* added under a report; a message that is itself the correction is fine */
    call:/\b(?:reference|customer) (?:call|check)|appel (?:de )?r[ée]f[ée]rence|\bcase study\b|[ée]tude de cas|success story/i.test((doc.file || '') + ' ' + bl.slice(0, 2).map(b => b.text).join(' ')) };
}
const SF_WORDCAP = /^(?:janu|febr|marc|apri|june|july|augu|sept|octo|nove|dece|janv|fevr|avri|juin|juil|aout|mond|tues|wedn|thur|frid|satu|sund|lund|mard|merc|jeud|vend|same|dima|seri|euro|unit|stat|king|fran|germ|ital|spai|amer|brit|cana|safe|note|vent|bank|capi|part|angel|fund|class|vers|page|slid|nous|notr|leur|elle|avec|dans|pour|sans|thes|they|this|that|with|from|when|what|gros|gross|cash|team|cust|clie|reve|arr|annu|mont|quar|year|sale|mark|head|empl|debt|burn|runw|pool|liqu|post|valu|roun|rais|tour|leve|tres|marg|rete|croi|equi|sala|cons|encai|dette|emis|plaf|taux|prix|chur|grow|usag|serv|proc|tech|prod|engi|deve|plus|also|over|abou|arou|roug|some|most|each|ever|both|alre|curr|toda|last|next|firs|seco|thir|star|clos|endi|open|tota|aver|medi|nett|nets|desc|summ|high|over|upda|metr|figu|numb|stat|key|okay|than|merc|best|rega|cord|kind)/;
function sfDoubt(c, fld, names) {
  const s = String(c.snippet || ''), raw = String(c.raw || ''), at = s.indexOf(raw); if (names.call) return 'told by or about a customer: its figures may be the customer\u2019s'; if (names.fix) return 'the document corrects some of its own figures'; if (at < 0 || !raw) return '';
  const bf = s.slice(0, at), af = s.slice(at + raw.length), near = bf.slice(-40) + '|' + af.slice(0, 24), round = SF_ROUND.test(fld.id);
  if (!round && !/^pmf/.test(fld.id) && !SF_NOWISH.test(near) && SF_LATER.test(s.replace(/\bif you\b[^.]*|\bwould (?:renew|recommend|be (?:very )?disappointed)\b/gi, ' '))) return 'the sentence speaks of a plan or a condition';
  if (!/^(?:pre_money|months_since_round|total_raised|arr_12mo|.*_12mo)$/.test(fld.id) && SF_BEFORE.test(s) && !SF_NOWISH.test(near.replace(/(?:until|up to) now/i, ' '))) return 'the sentence speaks of an earlier time';
  /* "Le groupe Aubrivelle (2 800 salariés)", "Pontavel vient de lever 20 M€ et revendique": told about someone, when the writer says "we" */
  if (names.we && /\b(?:groupe?|soci[ée]t[ée]|client) [A-ZÀ-Ý][\wÀ-ÿ-]+ \(?$|(?<![\wÀ-ÿ])[A-ZÀ-Ý][\wÀ-ÿ-]{3,} (?:vient de|revendique|claims|boasts|just raised|a lev[ée])\b[^.!?]*$/.test(bf)) return 'the sentence is about another company';
  /* "went from -12 last autumn to 31 now": the first of the two is the older one */
  if (!/_12mo$/.test(fld.id) && /\b(?:from|de|d['’])\s*$/i.test(bf) && /^[^.;]{0,34}\b(?:to|[àa])\s+[$€£]?-?\d/i.test(af)) return 'the earlier of two figures';
  /* "Feb 2024  Seed, $3.5M at $11M pre", "the 2024 seed was done at 6M": a round already closed */
  if (/^round_/.test(fld.id) && (/^\s*(?:(?:in|en) )?(?:[a-zà-ÿ]{3,9}\.? )?20\d\d\b/i.test(s) || /\b(?:seed|amor[çc]age|series [a-d]|s[ée]rie [a-d]|round|tour|lev[ée]e) (?:round )?(?:de|of|in|en|was|had been|s['’][ée]tait) (?:20\d\d|done|closed|fait)/i.test(s) || /pour m[ée]moire/i.test(s) || /\b(?:closed|raised|boucl[ée]e?|lev[ée]e?|cl[ôo]tur[ée]e?)\b[^.;]{0,24}\b(?:seed|series [a-d]|s[ée]rie [a-d]|amor[çc]age|round|tour)\b/i.test(bf))) return 'a round already closed';
  if (!round && /(?:^|[.!?]\s+)(?:it|they|elle|ils) (?:had|avait|avaient)\b[^.!?]*$/i.test(bf)) return 'the sentence tells what another company had';
  if (/^win_rate$/.test(fld.id) && /\b(?:when|if|against|versus|vs|face|quand|contre|lorsque)\b/i.test(s)) return 'a win rate under a condition';
  if (/\b(?:reference|customer) (?:call|check)|\bhead of [A-Za-z]+ at\b|\bat a [a-z ]+ (?:group|company|chain|firm) \(/i.test(bf)) return 'a customer or a reference, not the company';
  if (/\bportfolio companies\b|\bsoci[ée]t[ée]s en portefeuille\b|\b(?:manages|g[èe]re) an? /i.test(s)) return 'the investor speaks of itself';
  if (/customers/.test(fld.id) && /\b(?:sans contrat|gratuite?s?|gratuitement|non payants?|unpaid|free (?:users?|plan|tier)|not paying|without (?:a )?(?:paid )?contract)\b/i.test(near + af.slice(0, 60))) return 'they may not be paying';
  if (/growth/.test(fld.id) && /\b(?:tam|sam|market|march[ée])\b/i.test(bf)) return 'the growth of a market';
  if (/^(?:founder|round_|total_raised|debt|safe|notes|new_|liq|pool|cash)/.test(fld.id)) return '';
  if (!/^(en|fr)$/.test(_sfLangNow)) return '';   /* German writes every noun with a capital */
  /* the first word of a sentence has a capital anyway: it is a name only when a comma, a colon or a company's verb follows */
  const ws = (bf.replace(/\[\d\d?[:h]\d\d\] ?[\wÀ-ÿ]+ ?:/g, ' ').replace(/(^|\s)[a-z\d]\) /g, '. ').match(/(?<=[^.!?:;•–—>\-"“«\s|]\s+)(?<![\wÀ-ÿ’'])[A-ZÀ-Ý][a-zà-ÿ]{3,}(?:[A-Z][a-z]+)?(?![\wÀ-ÿ])|(?<![\wÀ-ÿ’'])[A-ZÀ-Ý][a-zà-ÿ]{3,}(?:[A-Z][a-z]+)?(?=,| ?:| \(| (?:[A-Z][a-z]+ )?(?:has|had|have|is|was|raised|reported|does|did|claims|employs|makes|runs|operates|manages|generates|posted|compte|emploie|r[ée]alise|a|avait|fait|faisait|compte)\b)/g) || []).filter(w => { const f = sfFold(w); return !names.own.has(f) && !names.low.has(f) && !SF_WORDCAP.test(f) && !SFP_OWN.test(w); });
  if (ws.length && !/\b(?:we|our|us|nous|notre|nos|on|they have|the company)\b/i.test(bf.slice(bf.lastIndexOf(ws[ws.length - 1])))) return `the sentence names ${ws[ws.length - 1]}`;
  return '';
}
/* a customer ledger: one row per customer, six or more month columns */
function sfLedgerTable(doc) {
  return doc.blocks.some(b => b.type === 'table' && b.rows.length >= 4 && b.rows.filter(r => /\b(?:arr|mrr|headcount|cash|burn|gross margin|(?:paying )?customers|tresorerie|marge|effectifs?)\b/.test(sfFold(r[0] || ''))).length < 3 && (b.rows[0] || []).filter(c => /^(20\d\d[-/.]\d{1,2}|\d{1,2}[/.]20\d\d)$/.test(c) || SF_MON_RX.test(sfFold(c))).length >= 6);
}

/* ── label matching: exact > synonym inside the label > shared words; a veto term rules the field out ── */
let _sfNA = null;
function sfNA() {   /* the built-in words plus the owner's (Studio) */
  const w = (sfOwn().forecastWords || []).map(x => sfNorm(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean), key = w.join('|');
  if (!_sfNA || _sfNA.key !== key) { const re = new RegExp(SF_NOT_ACTUAL.source + '|\\b(' + SF_L.notActual + ')\\b' + (w.length ? '|\\b(' + key + ')\\b' : ''), 'i'); _sfNA = { key, re:{ test:s => re.test(sfFold(s)) } }; }
  return _sfNA.re;
}
const SF_MON_FREE = new RegExp('\\b(janv|fevr?|mars|avr|mai|juin|juil|aout|sept|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|' + Object.keys(SF_MON).filter(k => k.length > 4).join('|') + ')[a-z]*\\.?\\b');
const SF_MON_NEXT = new RegExp('\\b(' + SF_MON_SHY + ')[a-z]*\\.?[ \'/-]?((?:19|20)?\\d\\d)\\b');
const SF_ONE_MONTH = new RegExp('\\b(' + SF_L.oneMonth + ')\\b|\\b(?:en|im|in|a|em|nel|dans)\\s+(?:el\\s+mes\\s+de\\s+)?(' + Object.keys(SF_MON).filter(k => k.length > 4).join('|') + ')\\b');
const SF_CONJ = new RegExp('^.*\\s(' + SF_L.conj + ')\\s', 'i');
const SF_GREET = new RegExp('^(' + SF_L.greet + ')\\b'), SF_UP = new RegExp('\\b(' + SF_L.up + ')\\s*(en|um|di|em|met|del|de)?\\s*(un\\s)?$'), SF_YOY = new RegExp('^\\s*(' + SF_L.yoy + ')');
/* the point in time a header or row label names (2025, FY26, Q3 2026, Sep-26, September, 2026-09), as a number of years; 0 when none */
function sfPeriodT(h) {
  h = String(h || '').trim(); if (!h || h.length > 40) return 0;
  const n = h.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let y = +((/(?:^|\D)((?:19|20)\d\d)(?!\d)/.exec(n) || [])[1] || 0);
  if (!y) { const m2 = /(?:fy|cy|q[1-4]|h[12]|[a-z]{3,9})\s?[-'.]?\s?(\d\d)(?![0-9])/.exec(n); if (m2) y = 2000 + +m2[1]; }
  const q = /\b[qt]([1-4])\b/.exec(n), mi = /^((?:19|20)\d\d)-(\d\d)/.exec(n);
  let mo = SF_MON_FREE.exec(n); if (!mo) { mo = SF_MON_NEXT.exec(n); if (mo && !y) y = 2000 + +mo[2] % 100; }
  const sub = mi ? +mi[2] / 12 : q ? +q[1] / 4 : mo ? (SF_MON[mo[1]] || SF_MON[mo[1].slice(0, 3)] || 12) / 12 : y ? 0.99 : 0;
  if (!y && !mo) return 0;
  return (y || 1) + sub;
}
const sfNotActual = (text, f) => { const t = f.syn.reduce((x, s) => s.length > 2 ? x.split(s).join(' ') : x, sfNorm(text)).replace(/\bactual\b/g, ''); return sfNA().test(t); };
const _sfTokMemo = new Map(), sfToks = s => { let v = _sfTokMemo.get(s); if (!v) { v = sfToks0(s); if (_sfTokMemo.size > 50000) _sfTokMemo.clear(); _sfTokMemo.set(s, v); } return v; };
const sfToks0 = s => s.split(' ').filter(w => w && !/^(the|of|our|a|an|in|for|and|at|as|to|de|la|le|les|du|des|en|total|current|monthly|annual|actual|el|los|las|del|y|al|por|con|der|die|das|dem|den|und|im|am|zum|zur|von|vom|il|lo|gli|di|della|dello|dei|delle|e|o|os|do|da|dos|em|no|na|het|van|een|op|totale|totaal|gesamt|insgesamt|actual|aktuell|attuale|atual|huidig)$/.test(w)).map(w => w.length > 5 ? w.replace(/(ing|ed|es|s)$/, '') : w.length > 4 ? w.replace(/s$/, '') : w);
function sfEdit1(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }
const sfHas = (hay, needle) => (' ' + hay + ' ').includes(' ' + needle + ' ') || (/[^a-z0-9 ]/.test(needle) && hay.includes(needle));
/* a label prepared once for scoring against many fields: its text, its text with "excluding X" removed (for vetoes), its words */
function sfLabelPrep(label, ctx) {
  const L = sfNorm(label); if (!L || L.length > 160) return null;
  const lt = sfToks(L);
  const Lv = L.replace(/\b(excluding|excl|net of|without|hors)\b( [a-z]+){1,2}/g, ' '), c = ctx ? sfNorm(ctx) : '';
  return { L, Lv, ctx:c, lt, lset:new Set(lt), Lp:' ' + L + ' ', Lvp:' ' + Lv + ' ', cp:' ' + c + ' ' };
}
/* sfHas on a text already padded with spaces (hp) */
const _sfSym = new Map(), sfHasP = (hp, h, n) => {
  if (hp.includes(' ' + n + ' ')) return true;
  let y = _sfSym.get(n); if (y === undefined) { y = /[^a-z0-9 ]/.test(n); _sfSym.set(n, y); }
  return y && h.includes(n);
};
function sfLabelScore(label, f, ctx) { const P = sfLabelPrep(label, ctx); return P ? sfLabelScoreP(P, f) : 0; }
function sfLabelScoreP(P, f) {
  const { L, Lv, ctx, lt, lset, Lp, Lvp, cp } = P;
  for (const n of f.neg) if (n && sfHasP(Lvp, Lv, n)) return 0;
  if (f.must.length && !f.must.some(m => sfHasP(Lp, L, m) || sfHasP(Lp, L, m + 's') || (ctx && (sfHasP(cp, ctx, m) || sfHasP(cp, ctx, m + 's'))))) return 0;
  let best = 0;
  for (const s of f.syn) {
    if (L === s) return 1;
    if (sfHasP(Lp, L, s)) best = Math.max(best, 0.72 + 0.26 * Math.min(1, s.length / L.length));
    else if (lt.length) {
      const st = sfToks(s); if (!st.length) continue;
      /* every word of the synonym must be in the label (one letter off allowed in words of six letters or more) */
      if (!st.every(t => lset.has(t) || (t.length >= 6 && lt.some(u => sfEdit1(t, u))))) continue;
      const j = st.length / (new Set([...st, ...lt]).size);
      if (j >= 0.5) best = Math.max(best, 0.55 + 0.35 * j);
    }
  }
  return best;
}
/* An index from synonym words to fields, so a label is scored only against fields that share a word with it (a field scores 0
   unless every word of one of its synonyms is in the label, give or take one letter in words of six letters or more).
   Fields with a synonym that has no plain words are always scored. The result is the same as scoring every field. */
const sfDels = w => { const o = []; for (let i = 0; i < w.length; i++) o.push(w.slice(0, i) + w.slice(i + 1)); return o; };
function sfSynIndex(fields) {
  const exact = new Map(), del = new Map(), always = [], put = (m, k, i) => { let x = m.get(k); if (!x) m.set(k, x = []); if (x[x.length - 1] !== i) x.push(i); };
  fields.forEach((f, i) => {
    let any = false;
    for (const sy of f.syn) {
      let st = sfToks(sy); if (!st.length) { any = true; continue; }
      /* "pre-money", "gross margin %", "ggü. vorjahr": indexed by their words of three letters or more (the lookup splits labels the same way) */
      if (/[^a-z0-9 ]/.test(sy)) { st = sfToks(sy.replace(/[^a-z0-9]+/g, ' ')).filter(t => t.length >= 3); if (!st.length) { any = true; continue; } }
      for (const t of st) { put(exact, t, i); if (t.length >= 6) { put(del, t, i); for (const v of sfDels(t)) put(del, v, i); } }
    }
    if (any) always.push(i);
  });
  return { exact, del, always };
}
function sfCandidateFields(ix, label, fields) {
  const L = sfNorm(label); if (!L || L.length > 160) return [];
  const hit = new Set(ix.always), add = a => { if (a) for (const i of a) hit.add(i); };
  const toks = sfToks(L), parts = /[^a-z0-9 ]/.test(L) ? sfToks(L.replace(/[^a-z0-9]+/g, ' ')).filter(t => t.length >= 3) : [];
  for (const u of parts.length ? [...new Set(toks.concat(parts))] : toks) {
    add(ix.exact.get(u));
    if (u.length >= 5) { add(ix.del.get(u)); for (const v of sfDels(u)) { add(ix.del.get(v)); if (v.length >= 6) add(ix.exact.get(v)); } }
  }
  return [...hit].sort((a, b) => a - b).map(i => fields[i]);
}
/* the best field for a label; remembered per field list (one extraction), and a fresh object each time so callers may change it */
const _sfMatchMemo = new WeakMap();
function sfMatch(label, fields, ctx) {
  let memo = _sfMatchMemo.get(fields); if (!memo) { memo = new Map(); memo.ix = sfSynIndex(fields); _sfMatchMemo.set(fields, memo); }
  const key = String(label) + '\u0001' + (ctx || '');
  let best = memo.get(key);
  if (best === undefined) {
    best = null;
    const P = sfLabelPrep(label, ctx);
    if (P) for (const f of sfCandidateFields(memo.ix, label, fields)) { const s = sfLabelScoreP(P, f); if (s > 0.5 && (!best || s > best.s)) best = { f, s }; }
    /* a hyphenated label ("Netto-Burn", "CAC-Amortisation") is also read with the hyphen as a space */
    const lab2 = /[A-Za-zÀ-ÿ]-[A-Za-zÀ-ÿ]/.test(label) ? String(label).replace(/([A-Za-zÀ-ÿ])-(?=[A-Za-zÀ-ÿ])/g, '$1 ') : null, P2 = lab2 && sfLabelPrep(lab2, ctx);
    if (P2) for (const f of sfCandidateFields(memo.ix, lab2, fields)) { const s = sfLabelScoreP(P2, f); if (s > 0.5 && (!best || s > best.s)) best = { f, s }; }
    if (memo.size > 20000) memo.clear();   /* the index (memo.ix) stays; only remembered answers are dropped */
    memo.set(key, best);
  }
  return best && { f:best.f, s:best.s };
}

/* ── a value for a field: unit, scale, range and plausibility; null when the number does not fit ── */
function sfFit(n, fld, ctx) {
  const u = fld.unit || '', note = [];
  let v = fld.d && fld.d.abs ? Math.abs(n.value) : n.value, unit = n.unit;
  if (n.range) return null;
  if (u === '$') {
    if (unit && unit !== '$') return null;
    if (!n.scaled && ctx.scale && ctx.scale !== 1) { v *= ctx.scale; note.push(`× ${ctx.scale.toLocaleString('en-US')} (the table says so)`); }
  } else if (u === '%') {
    if (unit === '%') {} else if (unit) return null;
    else if (ctx.fraction && Math.abs(v) <= 1.5) { v = Math.round(v * 1e6) / 1e4; note.push('a fraction, shown as a percentage'); }
    else if (!ctx.pctHeader) return null;
  } else if (u === 'x') { if (unit && unit !== 'x') return null; }
  else if (u === 'months') { if (unit === 'days') { v = Math.round(v / 30 * 10) / 10; note.push('days to months'); } else if (unit && unit !== 'months') return null; }
  else if (u === 'days') { if (unit === 'months') { v = Math.round(v * 30); note.push('months to days (30 days a month)'); } else if (unit && unit !== 'days') return null; }
  else if (u === 'years') { if (unit && unit !== 'years') return null; }
  else { if (unit && unit !== '' && !(fld.id === 'nps' && unit === '%') && !(unit === 'x' && /multiple|magic|ratio/.test(fld.id))) return null; if (fld.t === 'num' && !Number.isInteger(v) && !/pct|rate|ratio|util|multiple|magic/.test(fld.id)) return null; }
  const d = fld.d; if (d && (v < d.lo || v > d.hi)) return null;
  return { value:v, note, converted:note.length > 0 };
}

const SF_COUNT = /^(?:customers_now|stated_customers|customers_12mo|headcount_\w+)$/, SF_MOVED = /\b(?:lost|lose|losing|perdu|perdus|perdons|won|signed|added|adding|gagn[ée]s?|sign[ée]s?|hired|recrut[ée]s?|embauch[ée]s?) (?:about |another |over |environ |de )?$/i,
  SF_MOVES = /^\s*(?:[a-zà-ÿ-]+ ){0,2}(?:left|joined|churned|cancell?ed|resigned|quit|d[ée]missionn\w*|perdus?|perdues?|partis?|parties|gagn[ée]s?|d[ée]parts?|arriv[ée]e?s|nous ont rejoints?)\b/i;
const SF_ROUND = /^(round_|pool_target|new_|safe_|notes_)/;   /* what the round will be: a plan by nature */
/* ── candidates from one document ── */
function sfCandidates(doc, cls, fields, opts) {
  /* the number format is judged cell by cell: two cells side by side ("52,000" "49,000") are not "000 49" */
  const out = [], rejects = [], notes = [], text = sfDocText(doc), locale = sfOwn().locale || (doc.kind === 'json' ? 'en' : sfLocale(sfDocText(doc, ' | ')));   /* JSON numbers always use a dot */
  _sfLangNow = sfLang(text);
  const reject = (f, why, snippet) => { if (f && rejects.length < 500) rejects.push({ field:f.id, why, snippet:String(snippet || '').slice(0, 120) }); };
  const ccyDoc = (/all figures in (eur|gbp|chf)|en (euros|livres)/i.exec(text) || [])[1];
  const counts = { USD:(text.match(/\$|USD/g) || []).length, EUR:(text.match(/€|EUR/g) || []).length, GBP:(text.match(/£|GBP/g) || []).length };
  const ccy = ccyDoc ? ccyDoc.toUpperCase() : Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const home = sfHome(opts), docCcy = counts[ccy] ? ccy : home;
  const byId = new Map(fields.map(f => [f.id, f]));
  const head0 = doc.blocks.slice(0, 6).map(b => b.text || '').join(' ');
  const head0f = sfFold(head0), docScale = /\$\s?in millions|in (?:[$€£]\s?|(?:usd|eur|gbp|chf|cad|aud|jpy|sek|nok|dkk|pln|inr|sgd)\s)?millions|\(\$\s?m(illions)?\)|en millions/i.test(head0) || sfLRaw('millions').test(head0f) ? 1e6 : /\$\s?in thousands|in (?:[$€£]\s?|(?:usd|eur|gbp|chf|cad|aud|jpy|sek|nok|dkk|pln|inr|sgd)\s)?thousands|en milliers/i.test(head0) || sfLRaw('thousands').test(head0f) ? 1e3 : 1;
  let curHead = '';
  const top = doc.blocks.slice(0, 5).map(b => b.text || '').join(' '), safeDoc = /\bsafes?\b|bsa[- ]?air/i.test(top), note = /convertible (?:loan )?notes?\b|obligat\w+ convertible|bridge notes?\b/i.test(top), existing = /existing (?:instruments|preferred|preferences?|securities)|instruments existants/i.test(top);   /* what the document is about */
  const terms = cls.type === 'termsheet' || ['pre-?money', 'pr[ée]f[ée]ren|preferential', 'particip', 'dividend', 'pool', 'redemption|rachat', 'anti-?dilution', 'exclusivi'].filter(w => new RegExp(w, 'i').test(text)).length >= 3;
  let title = '', lastPrior = null;
  let ph = null;   /* what the founder-phrasing rules read in the current block (smartfill-phrases.js) */
  const SF_TWIN = {}; fields.forEach(f => { if (f.d.claim) { SF_TWIN[f.id] = f.d.claim; SF_TWIN[f.d.claim] = f.id; } });
  /* a flow over the last twelve months cannot come from a quarter's or a month's recap */
  const L12 = /_l12$/, SHORT = /\b[qt][1-4]\b|\bh[12]\b|\bquarter(?:ly)?\b|\b(?:this|in the|last|the) month\b|\btrimestre\b|\bsemestre\b|\bhalf[- ]year\b|\b(?:the|first|second) half\b|\bsix (?:months|mois)\b|\bquartal\b/i, YEARLY = /\b(?:ltm|ttm|l12m?|trailing|12[- ]months?|twelve[- ]months?|(?:last|past|full|fiscal) year|annual|yoy|12 mois|ytd)\b/i;
  const add = (fld, value, c) => {
    if (!fld || fld.d.skip) return;
    if (L12.test(fld.id) && /^(kv|sentence|phrase|tile)$/.test(c.via) && !YEARLY.test(c.snippet || '') && (SHORT.test(c.snippet || '') || SHORT.test(title) || SHORT.test(curHead))) { reject(fld, 'a quarter or a month, not the last twelve months', c.snippet); return; }
    if (/^(?:arr_|stated_arr)/.test(fld.id) && c.via !== 'phrase' && !c.computed && /\bmrr\b/i.test(String(c.snippet || '').split(String(c.raw || '\u0001'))[0]) && !/\barr\b/i.test(String(c.snippet || '').split(String(c.raw || '\u0001'))[0])) { reject(fld, 'a monthly figure, not a year of it', c.snippet); return; }
    if (/^(?:arr_|stated_arr)/.test(fld.id) && c.via !== 'phrase' && !/12|year|annual|ltm/i.test(c.snippet || '')) { const s = String(c.snippet || ''), at = s.indexOf(String(c.raw || '\u0001')); if (at >= 0 && /^\s*(?:this month|for the month|a month|per month|\/ ?mo(?:nth)?\b|ce mois|par mois|mensuels?)/i.test(s.slice(at + String(c.raw).length))) { reject(fld, 'a monthly figure, not a year of it', c.snippet); return; } }
    const around = () => { const s = String(c.snippet || ''), at = s.indexOf(String(c.raw || '\u0001')); return at < 0 ? ['', ''] : [s.slice(0, at), s.slice(at + String(c.raw).length)]; };
    /* "Net burn was $540k in Q3": a quarter's or a year's burn is not a month's */
    if (/^(?:net|gross)_burn$/.test(fld.id) && c.via !== 'table') { const [bf, af] = around(); if (!/^[^.;,\d]{0,24}(?:month|\bmo\b|mois|mensuel)/i.test(af) && (SF_SPAN.test(af) || /(?:over|for|in|during|sur|en) (?:the |les )?(?:last |past |derniers )?(?:three|six|twelve|trois|douze|3|6|12) (?:derniers )?(?:months|mois)[^.;]{0,16}$/i.test(bf) || (/(?:quarterly|\bq[1-4]\b(?: ?20\d\d)?|annual|trimestriel\w*)\s+(?:net |gross )?(?:cash )?burn|burn,? \(?(?:in |for )?(?:the )?(?:q[1-4]\b|quarter)/i.test(bf) && !/month|mensuel|mois|average|avg/i.test(bf)))) { reject(fld, 'a quarter or a year, not a month', c.snippet); return; } }
    if (typeof value === 'number' && c.via !== 'table' && !c.computed && /^(?:19|20)\d\d$/.test(String(c.raw || '').trim())) { reject(fld, 'a year, not a figure', c.snippet); return; }
    if (typeof value === 'number' && !c.computed) {
      const [bf, af] = around();
      /* "lost 9 customers", "6 left", "2 engineers joined": people who came or went, not how many there are */
      if (SF_COUNT.test(fld.id) && (SF_MOVED.test(bf) || SF_MOVES.test(af))) { reject(fld, 'customers or people who came or left, not how many there are', c.snippet); return; }
      if (/^headcount_now$/.test(fld.id) && /\d.*\b(?:dont|of whom|of which|including|incl\.?)\b[^.;]*$/i.test(bf)) { reject(fld, 'a part of the team, not all of it', c.snippet); return; }
      if (/^(?:arr_now|stated_arr)$/.test(fld.id) && /\b(?:r[ée]siliations?|churn(?:ed)?|cancellations?|downgrades?|co[ûu]t[ée])\b[^.;,]*$/i.test(bf)) { reject(fld, 'revenue lost, not the revenue of the company', c.snippet); return; }
      if (fld.id === 'top10_pct' && /\b(?:sellers?|vendeurs?|suppliers?|fournisseurs?|owners?|models?)\b/i.test(bf)) { reject(fld, 'suppliers, not customers', c.snippet); return; }
      if (fld.id === 'total_raised' && /^\s*fund\b/i.test(af)) { reject(fld, 'the size of a fund, not what the company raised', c.snippet); return; }
      if (!/_12mo$/.test(fld.id) && /^[^.;,\d]{0,12}\b(?:a year ago|a year earlier|last year|12 months ago|il y a (?:un an|12 mois)|l['’]an (?:pass[ée]|dernier))\b(?!\s*[:(]?\s*[$€£\d])/i.test(af) && !/^(?:growth|stated_growth|new_|churned|expansion|contraction|logos_|sm_)/.test(fld.id)) { reject(fld, 'a year ago, not today', c.snippet); return; }
      if (/^(?:customers_now|stated_customers)$/.test(fld.id) && /\b(?:cash in|receipts|collected|collections|encaiss\w*|received) (?:from|des|de) /i.test(bf)) { reject(fld, 'money from customers, not a number of customers', c.snippet); return; }
      if (/^headcount/.test(fld.id) && /\b(?:options?|shares|bspce|granted|attribu\w+)\b/i.test(bf)) { reject(fld, 'shares or options, not people', c.snippet); return; }
      if (fld.id === 'stated_runway' && /\b(?:over|in|during|for|sur) (?:the|last|past|first|next|les) $/i.test(bf)) { reject(fld, 'the length of a period, not the runway', c.snippet); return; }
      if (fld.id === 'round_pre_money' && /\b(?:cap|plafond)\b[^.;]{0,24}$/i.test(bf)) { reject(fld, 'the cap of a SAFE or a note, not the price of a round', c.snippet); return; }
    }
    if (fld.id === 'cash_on_hand' && c.via !== 'table' && /(?:consomm|br[ûu]l|burn|spent|used|d[ée]pens)[^.;,]{0,20}$/i.test(around()[0]) || fld.id === 'cash_on_hand' && /\bcash (?:out|used|paid|flow|outflows?|inflows?|in(?! (?:the |our )?(?:bank|hand)))\b|d[ée]caiss|encaiss/i.test(around()[0])) { reject(fld, 'money spent, not money in the bank', c.snippet); return; }
    if (fld.unit === '$' && typeof value === 'number' && value !== 0 && Math.abs(value) < (/^(?:arr|stated_arr|cash|round_|gmv|volume)/.test(fld.id) ? 10000 : 1000) && (!/^(?:table|calc)$/.test(c.via) || Math.abs(value) < 10000 && /^(?:arr_|stated_arr|cash|round_|deferred|new_arr)/.test(fld.id) && !/[$€£]/.test(c.raw || '')) && !/^(?:stated_(?:cac|acv)|ar_over_90)$/.test(fld.id)) c = Object.assign({}, c, { tiny:true });
    if (existing && /^new_(?:liq_pref|participating)$/.test(fld.id)) { const old = byId.get(fld.id === 'new_liq_pref' ? 'liq_pref' : 'participating'); if (old) fld = old; }
    if (ph && ph.last && /^round_/.test(fld.id)) { reject(fld, 'the price of the round before this one', c.snippet); return; }
    if (ph && c.via !== 'phrase' && typeof value === 'number') {
      const raw = String(c.raw || '');
      if (ph.fields.has(fld.id)) return;   /* the phrase already gave this field in this block */
      if ([...ph.claimed].some(r => raw.includes(r))) { reject(fld, 'the figure belongs to another field in its sentence', c.snippet); return; }
      if (!/vs_primary/.test(fld.id) && [...ph.third].some(r => raw.includes(r))) { reject(fld, 'a figure about another company', c.snippet); return; }
      if (!SF_ROUND.test(fld.id) && [...ph.future].some(r => raw.includes(r))) { reject(fld, 'a plan or a target, not today’s figure', c.snippet); return; }
    }
    /* a number under a definitions, footnotes, appendix or assumptions heading explains a figure; it is not the figure (Low at most) */
    if (/definition|footnote|appendix|glossary|methodolog|assumption|basis of preparation/i.test(curHead) || sfLRe('defs').test(sfFold(curHead))) { c = Object.assign({}, c, { struct:(c.struct || 1) * 0.6, notes:(c.notes || []).concat([`under "${curHead.slice(0, 40)}"`]) }); }
    out.push(Object.assign({ field:fld.id, value, file:doc.file, role:cls.role, type:cls.type }, c));
  };
  /* a label and its value (kv blocks, "Label: value" paragraphs) */
  const docT = sfPeriodT(((/\b(\d{1,2})[/.](\d{1,2})[/.](20\d\d)\b/.exec(text) || []).slice(2).reverse().join('-')) || '');
  const blockKV = (l, v, b, bi) => {
    /* "Clients payants il y a un an: 52", "ARR au 30/06/2025: 910 000" in a sheet dated 30/06/2026 */
    { const dm = /\b\d{1,2}[/.](\d{1,2})[/.](20\d\d)\b/.exec(l), ago = /\b(?:il y a (?:un an|12 mois)|a year ago|12 months ago|same month last year|l['\u2019]an dernier)\b/i.exec(l), old = ago || (dm && docT && Math.abs(docT - (+dm[2] + +dm[1] / 12) - 1) < 0.05 ? dm : null);
      if (old) { const m = sfMatch(l.replace(ago ? ago[0] : /\b(?:au |at |as at |as of )?\d{1,2}[/.]\d{1,2}[/.]20\d\d/, '').trim(), fields, ''), base = m && byId.get(SF_TWIN[m.f.id]), pf = m && byId.get(m.f.d.prior || (base && base.d.prior)); if (pf) { valueOf({ f:pf, s:m.s }, v, { via:'kv', loc:b.loc, struct:1, snippet:`${l}: ${v}`, ctx:{ locale } }); return; } if (m) return; } }
    const m = sfMatch(l, fields, '');
    if (m && sfNotActual(l, m.f)) reject(m.f, 'a target, forecast, competitor or market figure', `${l}: ${v}`);
    if (m && !sfNotActual(l, m.f)) {
      const tile = !!(b.hints && b.hints.tile), foot = /[¹²³*†]/.test(l) || /[¹²³*†]/.test(v);
      if (m.f.t === 'num') valueOf(m, v, { via:tile ? 'tile' : 'kv', loc:b.loc, struct:tile ? 0.95 : 1, snippet:`${l}: ${v}`, ctx:{ locale, pctHeader:/%|percent/i.test(l + v) }, foot });
      else sfChoiceKV(m.f, l, v, b, add);
      if (m.f.t === 'num' && sfNumbers(v, { locale }).length > 1) sentenceCands(b, `${l} ${v}`);
    } else if (/\d/.test(v)) sentenceCands(b, `${l}: ${v}`);
  };
  /* a table: header row, label column, the column holding the latest actual and the one a year earlier */
  const tableCands = (b, bi) => {
    let rows = b.rows; if (!rows.length) return;
    rows = sfPeerTable(rows, ownName); if (!rows) return;
    rows = sfPeerColumns(sfYearCols(rows), ownName); if (!rows) return;
    /* a unit written on every row ("USD m", "USD k") belongs to its row; only then is the top of the table not a scale for all of it */
    const perRow = rows.filter(r => sfUnitScale(r.filter(c => !/\d/.test(c)).join(' | '))).length > 1;
    const header0 = rows[0] && !/\d/.test(String(rows[0][0] || '').replace(/000/g, '')) ? rows[0][0] : '';   /* "USD m", "En k€", "ARR bridge (US$ thousand)" in the corner */
    const scaleText = (doc.blocks[bi - 1] && doc.blocks[bi - 1].text || '') + ' ' + rows.slice(0, perRow ? 1 : 4).concat(perRow ? [] : rows.slice(-2).filter(r => r.filter(Boolean).length === 1)).map(r => r.join(' ')).join(' ') + ' ' + (b.hints.sheet || '') + ' ' + (/^\W*(?:all |tous )?(?:amounts|figures|montants|chiffres|usd|eur|gbp|in |en )/i.test((doc.blocks[bi + 1] || {}).text || '') ? doc.blocks[bi + 1].text : '');
    const scaleF = sfFold(scaleText), scale = /(?:in|amounts|figures) (?:[$€£]\s?|(?:usd|eur|gbp|chf|cad|aud|jpy|sek|nok|dkk|pln|inr|sgd)\s)?(?:in )?thousands|\(000s?\)|\$ ?000|\$k\b|en milliers|k€|€k|thousands\)/i.test(scaleText) || sfLRaw('thousands').test(scaleF) ? 1e3 : /in (?:[$€£]\s?|(?:usd|eur|gbp|chf|cad|aud|jpy|sek|nok|dkk|pln|inr|sgd)\s)?millions|\(\$m\)|\$mm|en millions/i.test(scaleText) || sfLRaw('millions').test(scaleF) ? 1e6 : (header0 && sfUnitScale(header0)) || docScale;
    if (b.hints.hidden) return;
    /* one row per customer: names and amounts, not labels; only its totals and shares say something */
    const isNum = c => sfNumbers(c, { locale }).length === 1 && (/^[^A-Za-z]*\d[^A-Za-z]*(%|x|k|m|b|bn|mm|days|months?|mos?|mois|yrs?|jours)?[^A-Za-z]*$/i.test(c) || SF_NUM_CELL.test(sfFold(c)));
    const isPeriod = c => /^((fy|cy)\s?'?\d{2,4}[a-z]?|(19|20)\d\d([a-z]| ?\(?[a-z ]+\)?)?|[qt][1-4]\s?'?\d{2,4}|[1-4]t\s?'?\d{2,4}|h[12]\s?'?\d{2,4}|[a-zà-ÿ]{3,10}\.?[- ]?'?\d{2,4}|ltm.*|ttm.*|actual.*|forecast.*|budget.*|plan.*|real.*|ist.*|presupuesto.*|previsi.*|prognose.*|or[cç]amento.*|begroting.*|consuntivo.*)$/i.test(String(c).trim());
    const w0 = rows.reduce((m, r) => Math.max(m, r.length), 0);
    const hi = rows.findIndex((r, ri) => ri < 6 && r.filter(Boolean).length >= 2 && r.filter(c => c && (!isNum(c) || isPeriod(c))).length === r.filter(Boolean).length && r.slice(1).some(c => c));
    let hi2 = hi; if (hi2 > 0 && w0 === 2 && rows.slice(0, hi2).some(r => r[0] && isNum(r[1] || ''))) hi2 = -1;   /* labels and values only: a row of words further down is no header */
    if (hi2 >= 0) { const m1 = sfMatch(rows[hi2][0] || '', fields, b.hints.sheet || ''); if (m1 && m1.s >= 0.8 && rows[hi2].filter(Boolean).length === 2) hi2 = -1; }
    const header = hi2 >= 0 && hi2 < 5 ? rows[hi2] : null, w = rows.reduce((m, r) => Math.max(m, r.length), 0);
    let tctx = (b.hints.sheet || '') + ' ' + (header ? rows.slice(0, hi2 + 1).map(r => r.join(' ')).join(' ') : '');
    if (header && /valuation cap/i.test(tctx) && /discount/i.test(tctx) && !/interest|maturity|note|lender/i.test(tctx)) tctx += ' safe';   /* sheet name, title rows and headers: the context of every row */
    const colInfo = Array.from({ length:w }, (_, k) => {
      const h = header ? header[k] || '' : '';
      const year = +((/(20\d\d)/.exec(h) || /(?:fy|cy|q[1-4]|h[12]|[a-z]{3})\s?[-']?\s?(\d\d)(?![0-9])/i.exec(h) || [])[1] || 0); const y = year && year < 100 ? 2000 + year : year;
      const t = sfPeriodT(h);
      const hf = sfFold(h);
      return { h, notActual:sfNA().test(h) && !/actual|\breal\b|\bist\b|consuntivo/.test(hf), actual:SF_ACTUAL.test(h) || /\b(?:now|aujourd.?hui|a ce jour|actuel)\b/.test(hf) || sfLRe('actual').test(hf), avg3:/\b(?:3|three|trois)[- ]?(?:months?|mos?|mois)\b.*\b(?:average|avg|moyenne)|(?:average|avg|moyenne)\b.*\b(?:3|three|trois)[- ]?(?:months?|mois)/.test(hf), unit:/^(?:units?|unites?|einheit|unidad)$/.test(hf), short:/\b[qt][1-4]\b/.test(hf) ? 'quarter' : /ltm|ttm|fy|12/.test(hf) ? '' : (!y && t) || (SF_MON_FREE.test(hf) && t) ? 'month' : '', t, prior:/prior|last year|12 months ago|year ago|previous/i.test(h) || sfLRe('prior').test(hf) };
    });
    const numericCols = colInfo.map((c, k) => k).filter(k => rows.slice(header ? hi2 + 1 : 0).some(r => isNum(r[k] || '')));
    const usable = numericCols.filter(k => !colInfo[k].notActual && !colInfo[k].avg3), avg3 = numericCols.find(k => colInfo[k].avg3);
    const today = usable.filter(k => /\b(?:today|now|aujourd.?hui|a ce jour)\b/.test(sfFold(colInfo[k].h)));
    if (header && /^(?:customer|client|account|compte|logo)s?(?: name)?$/i.test(String(header[0]).trim()) && rows.length > 4 && header.some(h => /share|%|part|arr|revenue/i.test(h || ''))) { sfCalcTable(b, rows, header, hi, fields, byId, add, doc, scale, locale); return; }
    /* a timeline ("2027  $6M ARR, 250 customers"): a line that starts with a year tells that year; only "Today" is today */
    const YR = /^(?:19|20)\d\d$/, NOW = /^(?:today|now|aujourd.?hui|a ce jour)$/;
    if (w0 === 2 && rows.filter(r => YR.test(r[0] || '') && /[a-z]{2}/i.test(r[1] || '')).length >= 2) { rows.forEach((r, ri) => { if (NOW.test(sfFold(r[0] || ''))) rowPhrase(r[1], cellLoc(b, ri, 1)); }); return; }
    /* "Feb 2024  Seed, $3.5M at $11M pre": the history of the rounds, never the one being raised */
    if (w0 === 2 && rows.filter(r => /^(?:[a-zà-ÿ]{3,9}\.? )?(?:19|20)\d\d$/i.test(r[0] || '')).length === rows.length && rows.some(r => /\b(?:seed|amor[çc]age|series [a-d]|s[ée]rie [a-d]|friends|pre|post)\b/i.test(r[1] || ''))) return;
    if (sfRoundsTable(rows, header, hi2, byId, valueOf, (ri, k) => cellLoc(b, ri, k), scale, locale)) return;
    const dated = usable.filter(k => colInfo[k].t);
    let cur = today.length === 1 ? today[0] : dated.length ? dated.reduce((a, k) => colInfo[k].t > colInfo[a].t ? k : a, dated[0]) : usable.find(k => colInfo[k].actual) ?? usable[0];
    /* one column per subsidiary: the group's column is the company, and without one no column is */
    if (!dated.length && header) {
      const whole = usable.find(k => /^(?:group|groupe|total|consolidated|consolide|combined)\b/.test(sfFold(colInfo[k].h))), parts = usable.filter(k => k !== whole && /\b(?:ltd|limited|inc|llc|gmbh|sas|sarl|bv|ab|as|aps|oy|srl|plc|sa|ag)\.?$/.test(sfFold(colInfo[k].h)));
      if (whole != null && usable.length > 2) cur = whole; else if (parts.length > 1) return;
    }
    const prior = dated.find(k => k !== cur && colInfo[cur] && Math.abs(colInfo[cur].t - colInfo[k].t - 1) < 0.1) ?? usable.find(k => colInfo[k].prior);
    const pctHeader = k => /%|percent|pct|share|rate|margin/i.test((header && header[k]) || '');
    /* periods down the rows (Q4 2024 ... Q3 2026), metrics across: each metric from the latest actual row, the year before for "12 months ago" */
    const dataRows = rows.slice(header ? hi2 + 1 : 0), pRows = dataRows.filter(r => sfPeriodT(r[0] || '') && !sfNA().test(r[0] || ''));
    /* a transaction list (bank statement, ledger) also has dates down the rows, but a column of words (a description) */
    const textCol = header && header.some((h, k) => k && dataRows.filter(r => r[k] && !isNum(r[k])).length > dataRows.length * 0.5);
    if (header && !textCol && pRows.length >= 3 && pRows.length >= dataRows.length * 0.6) {
      const latest = pRows.reduce((a, r) => sfPeriodT(r[0]) > sfPeriodT(a[0]) ? r : a, pRows[0]), lt = sfPeriodT(latest[0]), ri = rows.indexOf(latest);
      const yearAgo = pRows.find(r => Math.abs(lt - sfPeriodT(r[0]) - 1) < 0.05), quarter = /\bq[1-4]\b|quarter/i.test(latest[0]);
      header.forEach((h, k) => {
        if (!k) return; if (quarter && /^net new arr\b/.test(sfFold(h)) && byId.get('new_arr_prior_q')) { valueOf({ f:byId.get('new_arr_prior_q'), s:0.95 }, latest[k], { loc:cellLoc(b, ri, k), struct:0.95, snippet:`${h} | ${latest[0]} | ${latest[k]}`, ctx:{ scale, locale } }); return; }
        if (SF_MRR.test(sfFold(h).replace(/_/g, ' '))) { mrrCell(latest[k], 'arr_now', cellLoc(b, ri, k), `${h} | ${latest[0]} | ${latest[k]}`, scale); if (yearAgo && yearAgo[k]) mrrCell(yearAgo[k], 'arr_12mo', cellLoc(b, rows.indexOf(yearAgo), k), `${h} | ${yearAgo[0]} | ${yearAgo[k]}`, scale); return; }
        const m = sfMatch(h, fields, tctx); if (!m || m.f.t !== 'num' || sfNotActual(h, m.f)) return;
        if (/_l12$/.test(m.f.id)) {   /* a flow: the four quarters or twelve months that make the year, or nothing */
          const step = quarter ? 4 : SF_MON_FREE.test(sfFold(latest[0])) ? 12 : 1, last = pRows.filter(r => sfPeriodT(r[0]) > lt - 0.99 && isNum(r[k] || ''));
          if (step > 1 && last.length === step) { const vs = last.map(r => sfNumbers(r[k], { locale })[0].value), sum = vs.reduce((a, v) => a + v, 0) * (m.f.unit === '$' ? sfUnitScale(h) || scale : 1); add(m.f, sum, { via:'calc', raw:`${h}: ${last[0][0]} to ${latest[0]}`, loc:cellLoc(b, ri, k), snippet:`${h}: ${step} periods added up, ${last[0][0]} to ${latest[0]}`, label:0.95, struct:0.95, computed:true, ccy:m.f.unit === '$' ? docCcy : '', foreign:m.f.unit === '$' && docCcy !== home, notes:[`${step} periods added up`] }); }
          if (step > 1) { const q1 = quarter && pRows.find(r => Math.abs(lt - sfPeriodT(r[0]) - 0.25) < 0.05), f1 = byId.get('sm_spend_prior_q'); if (m.f.id === 'sm_spend_l12' && q1 && f1 && isNum(q1[k] || '')) valueOf({ f:f1, s:0.95 }, q1[k], { loc:cellLoc(b, rows.indexOf(q1), k), struct:0.95, snippet:`${h} | ${q1[0]} | ${q1[k]}`, ctx:{ scale, locale } }); return; }
        }
        if (quarter && /^(net_burn|gross_burn)$/.test(m.f.id)) { reject(m.f, 'a quarterly total, not a monthly figure', `${h} | ${latest[0]}`); return; }
        if (latest[k]) valueOf(m, latest[k], { loc:cellLoc(b, ri, k), struct:0.95, snippet:`${h} | ${latest[0]} | ${latest[k]}`, ctx:{ scale, locale, pctHeader:pctHeader(k) } });
        const pf = m.f.d.prior && byId.get(m.f.d.prior);
        if (yearAgo && pf && yearAgo[k]) valueOf({ f:pf, s:m.s }, yearAgo[k], { loc:cellLoc(b, rows.indexOf(yearAgo), k), struct:0.9, snippet:`${h} | ${yearAgo[0]} | ${yearAgo[k]}`, ctx:{ scale, locale }, why:'the row a year earlier' });
      });
      return;
    }
    /* transposed: field names across the header, values in the next row */
    if (header && rows.length <= 3) {
      header.forEach((h, k) => { const m = sfMatch(h, fields, tctx), kin = m && /^(safe|note)/.exec(m.f.id), own = kin && rows.findIndex((r, i) => i > hi2 && new RegExp('\\b' + kin[1] + 's?\\b', 'i').test(r[0] || '')); const cell = (rows[own > 0 ? own : hi2 + 1] || [])[k]; if (m && cell) valueOf(m, cell, { loc:cellLoc(b, hi2 + 1, k), struct:0.95, snippet:`${h}: ${cell}`, ctx:{ scale, locale, pctHeader:pctHeader(k) } }); });
    }
    /* a long data table (an export, a log): metrics sit at its top and its totals at its bottom; the middle is not read for labels */
    const long = rows.length > SF_LIMIT.tableRows;
    if (long) notes.push(`${b.hints.sheet || b.loc || 'a table'}: rows ${SF_LIMIT.tableHead + 1} to ${rows.length - SF_LIMIT.tableTail} of ${rows.length} were not read for labels (a long data table).`);
    /* "ARR bridge, 1 October 2025 to 30 September 2026": opening is the ARR a year ago, closing is today's */
    const above = [doc.blocks[bi - 1], doc.blocks[bi - 2]].map(x => x && x.text || '').join(' ') + ' ' + (header ? header.join(' ') : ''), ym = (above.match(SFP_YM) || []).map(sfpYm);
    const yearBridge = /12 months|ltm|\bfy|full year|12 mois/i.test(above) || (ym.length === 2 && Math.abs(Math.abs(ym[1] - ym[0]) - 11.5) < 1);
    const bridge = !/\barr (?:bridge|waterfall|movements?|roll-?forward)|(?:passage|variation) de l.arr/i.test(above) ? null : label => {
      const l = sfFold(label), id = /^(?:opening|start|ouverture|debut)/.test(l) ? (yearBridge ? 'arr_12mo' : '') : /^(?:closing|ending|end\b|cloture|fin\b)/.test(l) ? 'arr_now' : /^\+? ?(?:new|nouveaux)/.test(l) && yearBridge ? 'new_arr_l12' : '';
      return id && byId.get(id) ? { f:byId.get(id), s:0.95 } : null; };
    /* "Today $310M / 12 months ago $120M" under "Volume processed": the title names the figure */
    const PERIOD = /^(?:today|now|current|aujourd.?hui|a ce jour)$/, AGO = /^(?:12 months ago|a year ago|last year|il y a (?:un an|12 mois))$/;
    if (!header && rows.length === 2 && PERIOD.test(sfFold(rows[0][0])) && AGO.test(sfFold(rows[1][0]))) {
      const m = sfMatch(doc.blocks[bi - 1] && doc.blocks[bi - 1].text || '', fields, ''), pf = m && m.f.d.prior && byId.get(m.f.d.prior);
      if (m && m.f.t === 'num') { valueOf(m, rows[0][1], { loc:cellLoc(b, 0, 1), struct:0.95, snippet:`${doc.blocks[bi - 1].text} | ${rows[0].join(' | ')}`, ctx:{ scale, locale } }); if (pf) valueOf({ f:pf, s:m.s }, rows[1][1], { loc:cellLoc(b, 1, 1), struct:0.95, snippet:`${doc.blocks[bi - 1].text} | ${rows[1].join(' | ')}`, ctx:{ scale, locale } }); return; }
    }
    rows.forEach((r, ri) => {
      if (header && ri <= hi2) return;
      if (long && ri >= SF_LIMIT.tableHead && ri < rows.length - SF_LIMIT.tableTail) return;
      if (SF_MRR.test(sfFold(r[0] || '')) && isNum(r[cur] || '') && cur) { mrrCell(r[cur], 'arr_now', cellLoc(b, ri, cur), `${r[0]} | ${r[cur]}`, sfUnitScale(r[0]) || scale); if (prior != null && isNum(r[prior] || '')) mrrCell(r[prior], 'arr_12mo', cellLoc(b, ri, prior), `${r[0]} | ${header ? header[prior] : ''} | ${r[prior]}`, sfUnitScale(r[0]) || scale); return; }
      const firstNum = r.findIndex((c, k) => k && c && isNum(c));
      const labelCells = r.map((c, k) => ({ c, k })).filter(x => x.c && !isNum(x.c) && !colInfo[x.k].unit && !(header && firstNum > 0 && x.k > firstNum && !colInfo[x.k].t));   /* a comment after the figure is not its label */
      if (!labelCells.length) return;
      if (labelCells.length === 2 && !/\d/.test(labelCells[0].c) && /\d/.test(labelCells[1].c) && !r.some(c => c && isNum(c))) { const mm = sfMatch(labelCells[0].c, fields, tctx); if (rowPhrase(`${labelCells[0].c}: ${labelCells[1].c}`, cellLoc(b, ri, labelCells[1].k)) && !(mm && mm.f.t !== 'num')) return; blockKV(labelCells[0].c, labelCells[1].c, { loc:cellLoc(b, ri, labelCells[1].k), hints:{} }, bi); return; }
      const m0 = sfMatch(labelCells[0].c, fields, ''), label = m0 && m0.f.t !== 'num' ? labelCells[0].c : labelCells.map(x => x.c).join(' ');
      const qLab = colInfo[cur] && colInfo[cur].short === 'quarter' ? sfFold(label) : '', qBack = numericCols.find(k => qLab && colInfo[k].t && Math.abs(colInfo[cur].t - colInfo[k].t - 0.25) < 0.05);
      if (/^net new arr\b/.test(qLab) && byId.get('new_arr_prior_q') && isNum(r[cur] || '')) { valueOf({ f:byId.get('new_arr_prior_q'), s:0.95 }, r[cur], { loc:cellLoc(b, ri, cur), struct:1, snippet:`${label} | ${header[cur]} | ${r[cur]}`, ctx:{ scale, locale } }); return; }
      if (/^(?:s&m|sales (?:and|&) marketing)\b/.test(qLab) && qBack != null && byId.get('sm_spend_prior_q') && isNum(r[qBack] || '')) { valueOf({ f:byId.get('sm_spend_prior_q'), s:0.95 }, r[qBack], { loc:cellLoc(b, ri, qBack), struct:1, snippet:`${label} | ${header[qBack]} | ${r[qBack]}`, ctx:{ scale, locale }, why:'the quarter before the latest one' }); return; }
      let m = bridge ? bridge(label) : null; if (!m) m = /\bmrr\b/i.test(label) ? null : sfMatch(label, fields, tctx);
      if (!m && /\s\/\s|\(/.test(label)) {
        const part = label.split(/\s\/\s|[()]/).map(x => x.trim()).filter(x => x.length > 2).map(x => sfMatch(x, fields, tctx)).filter(Boolean).sort((a, b) => b.s - a.s)[0];
        if (part) m = { f:part.f, s:part.s * 0.9 };
      }
      if (!m) {   /* no label in the dictionary: the row is read as the short line it is ("ten largest suppliers: 22% of GMV", "42 new logos LTM") */
        const val = isNum(r[cur] || '') && cur ? r[cur] : '', own = c => /\d/.test(c) && /[a-z]{2}/i.test(c);
        if (scale === 1 && !b.hints.furniture) (val ? [`${label}: ${val}`] : isNum(r[0] || '') ? [r.filter(Boolean).join(' ')] : r.filter(own)).forEach(t => rowPhrase(t, cellLoc(b, ri, cur || 0)));
        return;
      }
      r.forEach((c, k) => { if (firstNum > 0 && k > firstNum && c && !isNum(c) && /\d+ (?:in |on )?(?:engineering|sales)\b/i.test(c)) rowPhrase(c, cellLoc(b, ri, k)); });
      if (sfNotActual(label, m.f)) { reject(m.f, 'a target, forecast, competitor or market figure', label); return; }
      const pick = k => k != null && isNum(r[k] || '') ? k : null, unitCell = r.filter((c, j) => colInfo[j].unit).join(' ');
      let k = /^(net|gross)_burn$/.test(m.f.id) && pick(avg3) != null ? avg3 : pick(cur);
      if (k == null && (today.length === 1 || dated.length > 1) && cur != null && /[a-z]/i.test(r[cur] || '')) return;   /* "n/a yet" today: another column is another time */
      if (k == null) { const nums = r.map((c, j) => j).filter(j => isNum(r[j] || '') && !colInfo[j].notActual); k = nums.length ? nums[nums.length - 1] : null; }
      if (k == null && m.f.t === 'num') { r.filter(c => /\d/.test(c) && /[a-z]{2}/i.test(c)).forEach(c => rowPhrase(c, cellLoc(b, ri, 0))); return; }
      if (m.f.t !== 'num') { const v = labelCells.length > 1 ? labelCells[labelCells.length - 1].c : ''; if (v) sfChoiceKV(m.f, labelCells[0].c, v, { loc:cellLoc(b, ri, labelCells[labelCells.length - 1].k) }, add); return; }
      const own = label + ' ' + unitCell, rowScale = sfUnitScale(own) || sfUnitScale((header && header[k]) || '') || scale, span = k != null ? colInfo[k].short : '', yearly = /ltm|ttm|l12m|12[- ]?m|trailing|annual|year|12 (?:derniers )?mois/i.test(own);
      if (span && /_l12$/.test(m.f.id) && !yearly) { reject(m.f, `one ${span}, not the last twelve months`, `${label} | ${header[k]} | ${r[k]}`); return; }
      if (span === 'quarter' && /^(net|gross)_burn$/.test(m.f.id) && !/month|mensuel|\/ ?mo\b|per mo\b|par mois/i.test(own)) { reject(m.f, 'a quarterly total, not a monthly figure', `${label} | ${header[k]} | ${r[k]}`); return; }
      if (k != null) valueOf(m, r[k], { loc:cellLoc(b, ri, k), struct:1, snippet:`${label} | ${unitCell ? unitCell + ' | ' : ''}${header && header[k] ? header[k] + ' | ' : ''}${r[k]}`, ctx:{ scale:rowScale, locale, pctHeader:pctHeader(k) || /%|(\b|_)pct\b|percent/i.test(own) } });
      const pk = pick(prior), pf = m.f.d.prior && byId.get(m.f.d.prior);
      if (pk != null && pf && pk !== k && !(pf.id === 'gm_12mo' && spanOf(header[k]) !== spanOf(header[pk]))) valueOf({ f:pf, s:m.s }, r[pk], { loc:cellLoc(b, ri, pk), struct:0.95, snippet:`${label} | ${header[pk]} | ${r[pk]}`, ctx:{ scale:sfUnitScale(own) || scale, locale, pctHeader:pctHeader(pk) || /%|percent/i.test(own) }, why:'the column a year earlier' });
    });
    sfCalcTable(b, rows, header, hi, fields, byId, add, doc, scale, locale);
  };
  const rowPhrase = (t, loc) => { const keep = ph, ti = title, n = out.length; title = ''; phrases({ type:'para', text:t, loc, hints:{ row:true } }, -9); ph = keep; title = ti; return out.length > n; };
  /* monthly recurring revenue in a table: twelve months of it */
  const SF_MRR = /\bmrr\b|monthly recurring|revenus? recurrents? mensuels?/;
  const mrrCell = (cell, id, loc, snippet, scale) => { const n = sfNumbers(cell, { locale })[0], f = byId.get(id); if (!n || !f || (n.unit && n.unit !== '$')) return; const cc = n.ccy || docCcy; add(f, Math.round(n.value * (n.scaled ? 1 : scale || 1) * 12), { via:'table', raw:cell, loc, snippet, label:0.95, struct:0.95, computed:true, ccy:cc, foreign:cc !== home, notes:['monthly recurring revenue × 12'] }); };
  /* a margin of twelve months ago comes from the same kind of period: a full year is not compared with the last twelve months or a month */
  const spanOf = h => /ltm|ttm|trailing/i.test(h || '') ? 'ltm' : /\bfy|\bcy|^\D{0,3}(?:19|20)\d\d\b(?!-)/i.test(h || '') ? 'year' : /\b[qt][1-4]\b/i.test(h || '') ? 'quarter' : 'month';
  const cellLoc = (b, r, k) => b.hints && b.hints.sheet ? `${b.hints.sheet}!${sfCol(k)}${r + 1}` : `${b.loc}, row ${r + 1}`;
  const valueOf = (m, raw, c) => {
    if (m.f.t === 'select' || m.f.t === 'bool' || m.f.t === 'txt') return;
    let nums = sfNumbers(raw, c.ctx || { locale });
    if (nums.length > 1) nums = sfNumbers(String(raw).replace(/\([^)]*\)|\[[^\]]*\]/g, ' '), c.ctx || { locale });
    if (nums.length > 1) { const fitting = nums.filter(n => (m.f.unit === '$' ? n.unit === '$' : m.f.unit === '%' ? n.unit === '%' : m.f.unit === 'x' ? n.unit === 'x' : false)); if (fitting.length) { nums = [/→|->|⇒|➔/.test(String(raw)) ? fitting[fitting.length - 1] : fitting[0]]; c.struct = Math.min(c.struct, 0.92); } }   /* "X → Y": Y is the figure now */
    if (nums.length !== 1) return;
    const n = nums[0], fit = sfFit(n, m.f, Object.assign({ fraction:doc.kind === 'json' || /^0?\.\d+$/.test(String(raw).trim()) }, c.ctx || {}));
    if (!fit) { reject(m.f, n.range ? 'a range, not a single figure' : 'the unit or the size does not fit this field', c.snippet); return; }
    if (m.f.d.abs) fit.value = Math.abs(fit.value);
    const money = m.f.unit === '$', foreign = money && (n.ccy || docCcy) !== home;
    add(m.f, fit.value, { via:c.via || 'table', raw:String(raw).trim(), loc:c.loc, snippet:String(c.snippet).slice(0, 160), label:m.s, struct:c.struct, approx:n.approx, foot:n.foot || c.foot, computed:false,
      ccy:money ? (n.ccy || docCcy) : '', foreign, bound:n.bound, converted:fit.converted, notes:fit.note.concat(c.why ? [c.why] : []), scaled:n.scaled });
  };
/* sentences: the words before a number (or after it) name the field; "from X to Y" keeps Y */
  const sentenceCands = (b, text) => {
    const nums = sfNumbers(text, { locale });
    text = sfBlankDates(text);   /* "zum 30. Juni": the dot of a date is not the end of a sentence */
    nums.forEach((n, i) => {
      const prevEnd = i ? nums[i - 1].end : 0, before = text.slice(Math.max(prevEnd, n.start - 90), n.start), after = ((n.unitWord ? n.unitWord + ' ' : '') + text.slice(n.end, Math.min(n.end + 60, nums[i + 1] ? nums[i + 1].start : Infinity))).split(/[.;,]|\band\b|\bfrom\b/)[0];
      const c0 = Math.max(0, n.start - 400); let cs = c0; text.slice(c0, n.start).replace(/[.!?](?=\s)/g, (x, o) => { cs = c0 + o + 1; return x; });   /* a sentence is not longer than that: a page without a full stop must not be reread for every figure */
      const ce = text.slice(n.end, n.end + 60).search(/[.!?](\s|$)/), clause = text.slice(cs, ce < 0 ? n.end + 60 : n.end + ce + 1);   /* the next sentence ("Our goal is…") is not this figure's clause */
      if (/\bfrom\s*$/i.test(before.slice(-8)) && nums[i + 1] && /^\s*to\s/i.test(text.slice(n.end, nums[i + 1].start))) return;   /* X in "from X to Y" is the earlier value */
      let m = null, struct = 0.9, label = '';
      const bw0 = before.replace(/.*[.;!?]\s/, '').replace(/^.*\b(and|while|but|et)\b/i, '').replace(SF_CONJ, ''), seg = bw0.split(',').pop(), bw = /[a-z]{2}/i.test(seg) ? seg : bw0;
      /* "sales and marketing", "ventas y marketing": when the words cut at "and" name nothing, the whole phrase is tried */
      const bwAll = i && prevEnd >= n.start - 90 && !/[.;!?]\s/.test(before) ? bw : before.replace(/.*[.;!?]\s/, '').split(',').pop();   /* not the words that follow the previous figure */
      const a1 = sfMatch(bw, fields, clause) || (bwAll !== bw && /[a-z]{2}/i.test(bwAll) ? sfMatch(bwAll, fields, clause) : null), a2 = after.trim() && !/^(with|at|con|mit|bei|com|met|avec|à|al)\s/i.test(after.trim()) ? (sfMatch(after.trim().split(/\s+/).slice(0, 3).join(' '), fields, clause) || sfMatch(after.trim().split(/\s+/).slice(0, 6).join(' '), fields, clause)) : null;
      if (a1 && (!a2 || a1.s >= a2.s)) { m = a1; label = bw; } else if (a2) { m = a2; label = after; struct = 0.88; }
      /* "up 239% on the prior year", "grew 80% year over year": the percentage is the growth, whatever grew */
      const pre = text.slice(Math.max(0, n.start - 30), n.start), post = text.slice(n.end, n.end + 45);
      const yoy = n.unit === '%' && (/\b(up|grew|grown|growth of|increase of|increased|rose|higher)\s*(by\s*)?$/i.test(pre.slice(-20)) || SF_UP.test(sfFold(pre)) || (/\+\s*$/.test(pre) && SF_YOY.test(sfFold(post))))
        && (/^\s*(?:(?:on|over|vs\.?|versus|compared (?:to|with)|from)\s+(?:the\s+)?(?:prior|previous|last)\s+year|year[- ](?:on|over)[- ]year|yoy)\b/i.test(post) || SF_YOY.test(sfFold(post)));
      if (yoy && (!m || !/growth/.test(m.f.id))) { const g = sfMatch('year over year growth', fields, ''); if (g) { m = g; label = 'growth on the prior year'; struct = 0.85; } }
      if (!m) return;
      const cl2 = m.f.syn.reduce((t, s) => t.split(s).join(' '), sfNorm(clause)).replace(/\bactual\b/g, '');   /* the field's own words never veto it (TAM says "market") */
      if (sfNA().test(cl2) && !(m.f.d.narrative && /market/.test(cls.type))) { reject(m.f, 'a target, forecast, competitor or market figure', clause); return; }
      const per = /\b(\d{1,3})\s*(?:months|mos|mois|meses|monaten|monate|mesi|maanden)\b/i.exec(text.slice(n.end, n.end + 40));
      if (/_l12$/.test(m.f.id) && per && +per[1] !== 12) { reject(m.f, `a ${per[1]}-month figure, not 12 months`, clause); return; }
      if (/_l12$/.test(m.f.id) && (/\b(in|during|for)\s+(january|february|march|april|may|june|july|august|september|october|november|december|the (month|quarter)|q[1-4])\b|\b(this|last) (month|quarter)\b|\bper (month|quarter)\b/i.test(text.slice(n.end, n.end + 50)) || SF_ONE_MONTH.test(sfFold(text.slice(n.end, n.end + 50))))) { reject(m.f, 'a one-month or one-quarter figure, not 12 months', clause); return; }
      if (/_l12$/.test(m.f.id) && cls.type === 'update' && !/12 months|twelve months|\byear\b|\bltm\b|\bttm\b|annual/i.test(clause)) { reject(m.f, 'an update speaks of the month: no word says it is a 12-month figure', clause); return; }
      if (!yoy && (/\b(last year|a year ago|12 months ago|prior year|il y a)\b/i.test(bw + ' ' + text.slice(n.end, n.end + 25).split(/\d/)[0]) || sfLRe('prior').test(sfFold(bw + ' ' + text.slice(n.end, n.end + 30))))) { const pf = m.f.d.prior && byId.get(m.f.d.prior); if (!pf) return; m = { f:pf, s:m.s }; }
      valueOf(m, n.raw, { via:'sentence', loc:b.loc, struct, snippet:clause.trim(), ctx:{ locale, pctHeader:/%|percent/i.test(n.raw) }, foot:/[¹²³*†]/.test(label) });
    });
  };
  let titlePage = '', post = null;

  const pageOf = b => String(b.loc || '').replace(/,.*$/, ''), prose = b => b && (b.type === 'para' || b.type === 'list' || b.type === 'kv' || b.type === 'heading') && !(b.hints && (b.hints.furniture || b.hints.speakerNotes || b.hints.json));
  const NEAR12 = /\b(12|twelve) months\b|\byear[- ]over[- ]year\b|\byoy\b|\b(last|past|a) year\b/i, ownName = name => { const w = String(name).split(' ')[0].toLowerCase(); return w.length > 2 && ((doc.file || '').toLowerCase().includes(w) || (text.toLowerCase().split(w).length - 1) >= 3 || (typeof S !== 'undefined' && S && String(S.name || '').toLowerCase().includes(w)) || !!sfMatch(name, fields, '')); };
  /* "last June" is a year ago only when the document is about June (or the months just before); otherwise it is some months ago */
  const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', monOf = w => MON.split('|').indexOf(String(w).slice(0, 3).toLowerCase());
  const docMon = (() => { const m = new RegExp('(?<!last )\\b(' + SFP_MONTHS.slice(3, -1).replace('|may|', '|') + ')\\b', 'i').exec(text.replace(/\blast \w+/gi, ' ')); return m ? monOf(m[1]) : -1; })();
  const docMonFr = (() => { const m = /\b(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)\b(?! dernier)/i.exec(text); return m ? ['jan', 'f', 'mar', 'av', 'mai', 'juin', 'juil', 'ao', 'sep', 'oct', 'nov', 'd'].findIndex(p => m[1].toLowerCase().replace('é', 'e').startsWith(p)) : -1; })();
  const phrases = (b, bi) => {
    ph = null; const t = sfpWords(b.text || '').replace(new RegExp('\\blast (' + SFP_MONTHS.slice(3, -1) + ')\\b', 'gi'), (m, w) => docMon < 0 || [10, 11, 0].includes((docMon - monOf(w) + 12) % 12) ? m : 'some months back').replace(/\b(?:en )?(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre) dernier\b/gi, (m, w) => { const k = ['jan', 'f', 'mar', 'av', 'mai', 'juin', 'juil', 'ao', 'sep', 'oct', 'nov', 'd'].findIndex(p => w.toLowerCase().replace('é', 'e').startsWith(p)), dm = docMonFr; return dm < 0 || [10, 11, 0].includes((dm - k + 12) % 12) ? 'il y a un an' : 'il y a quelques mois'; });
    if (!prose(b)) return;
    if (pageOf(b) !== titlePage && /page|slide/i.test(pageOf(b))) { title = ''; titlePage = pageOf(b); }
    if (!/\d/.test(t.replace(/\bq[1-4]\b|\b20\d\d\b|\b(?:last|past) 12 months\b/gi, ''))) { if (t.length < 48 && t.split(' ').length <= 6 && !/[.!?,]$/.test(t)) title = t; return; }
    ph = { fields:new Set(), claimed:new Set(), third:new Set(), future:new Set() };
    const near = [bi - 2, bi - 1, bi, bi + 1, bi + 2].some(k => prose(doc.blocks[k]) && NEAR12.test(doc.blocks[k].text || ''));
    ph.last = SFP_LAST.test(t) && !/\b(?:this|new) round\b/i.test(t);
    if (lastPrior && !(b.hints && b.hints.row) && bi - lastPrior.bi > 1) lastPrior = null;
    /* a message typed without capitals: its sentences end at a full stop all the same */
    const lower = (t.match(/[a-z0-9)][.!?]\s+[a-z]/g) || []).length >= 2, cut = lower ? t.replace(/(?<!\b(?:inc|ltd|corp|co|no|mr|mrs|dr|st|est|min|max|env|resp|approx|avg|incl|excl|vs|ca?|e\.g|i\.e))([.!?])\s+(?=[a-z])/gi, '$1\n') : t;
    for (const seg of sfpYearAgo(cut).split(/(?<=[.!?])(?<!\b(?:i\.e|e\.g|approx|avg|incl|excl|env|ca?|vs)\.)(?<![ (][A-Za-zçéûä]{3,5}\.(?=\s20\d\d))\s+(?=[A-Z0-9"“($€£])|\s*[|•·;]\s+|\n/).slice(0, 60)) {
      ph.last = SFP_LAST.test(seg) && !/\b(?:this|new) round\b/i.test(seg);
      const r = sfpLine(seg, locale, { title, near12:near, term:terms, note, safe:/\bsafes?\b|bsa[- ]?air/i.test(t) || safeDoc, own:ownName, fits:(id, v) => { const f = byId.get(id); return !f || !f.d || (v >= f.d.lo && v <= f.d.hi); }, priorOf:id => { const f = byId.get(id), base = byId.get(SF_TWIN[id]); return (f && f.d.prior) || (base && base.d.prior) || ''; }, near12:near, since:SFP_SINCE.test(t) && /customers|clients/i.test(t), cashy:/runway|cash|burn|tr[ée]sorerie/i.test(t), staff:/engineer|people|team|headcount|[ée]quipe|effectif/i.test(t + ' ' + title + ' ' + curHead), arr:(/\barr\b/i.test(t) && !/\bmrr\b/i.test(t)) || !!(b.hints && b.hints.arr) || (t.length < 40 && /\barr\b/i.test((doc.blocks[bi - 1] || {}).text || '')), cust:/customers|clients/i.test(t) }); if (!r) continue;
      const raws = sfNumbers(seg, { locale }).map(n => n.raw);
      /* "30 people. A year ago it was 22." and "Il y a un an : 3,1 M€": the figure before it, a year earlier */
      const ago = lastPrior && !r.out.length && SFP_THENLINE.exec(sfpTemplate(seg, locale).t), an = ago && sfNumbers(seg, { locale }).pop(), pf = an && byId.get(lastPrior.id);
      if (pf && pf.unit === (an.unit || '')) { ph.fields.add(pf.id); add(pf, an.value, { via:'phrase', raw:an.raw, loc:b.loc, snippet:seg.trim().slice(0, 160), label:0.95, struct:0.95, approx:an.approx, computed:false, ccy:pf.unit === '$' ? an.ccy || docCcy : '', foreign:pf.unit === '$' && (an.ccy || docCcy) !== home, notes:['the figure just before it, a year earlier'] }); lastPrior = null; continue; }
      const segScale = sfUnitScale((/\((?:in |en |amounts in |all in )?([^()]{1,24})\)/i.exec(seg) || [])[1] || '');
      if (r.third) { raws.forEach(x => ph.third.add(x)); continue; }
      if (r.future) raws.forEach(x => ph.future.add(x)); else r.plan.forEach(x => ph.future.add(x));
      r.claimed.forEach(x => ph.claimed.add(x));
      for (const c of r.out) {
        if (c.field === '_post') { post = { c, seg, loc:b.loc }; continue; }
        const f = byId.get(c.field); if (!f || (r.future && !SF_ROUND.test(c.field) && !c.today && !(c.field === 'pipeline_coverage' && !/\b(?:goal|need\w*|aim|if|should|must)\b/i.test(seg)))) continue;   /* coverage is always of the next quarter */
        /* the engine's own plan, target and market words, in every language it knows; and in a language these rules do not
           cover, a line with two figures of a kind is left to the general matching (which side is today's is a language matter) */
        if (!c.today && !SF_ROUND.test(c.field) && !/^(stated_tam|target_accounts|total_raised|founders_count|pmf_very_disappointed|pipeline_coverage)$/.test(c.field) && sfNotActual(seg, f)) { ph.future.add(c.n.raw); reject(f, 'a target, forecast, competitor or market figure', seg); continue; }
        if (!/^(en|fr)$/.test(_sfLangNow) && (f.unit === '$' ? (r.kinds.$ || 0) + (r.kinds.n || 0) : r.kinds[c.n.unit || 'n']) > 1) { ph.claimed.delete(c.n.raw); continue; }
        if (f.d && (c.value < f.d.lo || c.value > f.d.hi)) continue;
        const money = f.unit === '$', cc = c.n.ccy || docCcy;
        if (money && !c.n.scaled && segScale > 1 && Math.abs(c.value) < 1e5) c.value = c.value * segScale;   /* "gross burn 310, net burn 190 (in $k)" */
        { const base = byId.get(SF_TWIN[c.field]), p = f.d.prior || (base && base.d.prior); if (p) lastPrior = { id:p, bi }; }
        ph.fields.add(c.field); if (SF_TWIN[c.field]) ph.fields.add(SF_TWIN[c.field]);
        add(f, c.value, { via:'phrase', raw:c.n.raw, loc:b.loc, snippet:seg.trim().slice(0, 160), label:c.label || 0.96, struct:1, approx:c.n.approx || !!c.n.range, foot:c.n.foot, computed:false,
          ccy:money ? cc : '', foreign:money && cc !== home, bound:c.n.bound, converted:c.notes.length > 0 && !c.n.range, notes:c.notes, when:sfpWhen(seg) });
      }
    }
  };
  const ob = doc.kind === 'json' ? { blocks:doc.blocks, aside:0 } : sfOwnBlocks(doc, ownName);
  { const br = sfpBridge(ob.blocks, locale), seen = new Set(br.map(x => x.b));
    br.forEach(x => { const f = byId.get(x.field); if (f) add(f, Math.abs(x.n.value), { via:'phrase', raw:x.n.raw, loc:x.b.loc, snippet:x.b.text.slice(0, 160), label:0.96, struct:1, ccy:x.n.ccy || docCcy, foreign:(x.n.ccy || docCcy) !== home, notes:['a line of the ARR bridge over twelve months'] }); });
    if (seen.size) ob.blocks = ob.blocks.map(b => seen.has(b) ? { type:'para', text:'', loc:b.loc, hints:b.hints || {}, gap:b.gap } : b); }
  /* "2. ARR ? 1,24 M€." on one line is a label and its value */
  ob.blocks.forEach((b, i) => { const m = b.type !== 'table' && /^([^?]{3,70}?)\s?\?\s+(\S.*\d.*)$/.exec(b.text || ''); if (m && b.type !== 'kv') ob.blocks[i] = Object.assign({}, b, { type:'kv', text:`${m[1]}: ${m[2]}`, rows:[[m[1], m[2]]] }); });
  /* a question and its answer on the next line are read together */
  const qa = b => b && b.type !== 'table' && /\?[*_\s]*$/.test(b.text || '') && (b.text || '').length < 140;
  for (let i = 0; i + 1 < ob.blocks.length; i++) if (qa(ob.blocks[i]) && !qa(ob.blocks[i + 1]) && /^(?:para|list|kv)$/.test(ob.blocks[i + 1].type) && /\d/.test(ob.blocks[i + 1].text || '')) { ob.blocks[i + 1] = Object.assign({}, ob.blocks[i + 1], { type:'para', rows:undefined, text:ob.blocks[i].text.replace(/[*_?]+\s*$/, '').replace(/^[*_]+/, '').trim() + ': ' + ob.blocks[i + 1].text }); ob.blocks[i] = { type:'para', text:'', loc:ob.blocks[i].loc, hints:{} }; }
  doc = Object.assign({}, doc, { blocks:ob.blocks });
  if (ob.aside) notes.push(`${ob.aside} line${ob.aside === 1 ? '' : 's'} about other companies, market averages or conditions left out.`);
  doc.blocks.forEach((b, bi) => {
    if (b.type === 'heading') curHead = b.text || '';
    phrases(b, bi);
    /* the customer rows of a ledger are not labels; a small label-and-value table in a document that only mentions customers is */
    if (cls.type === 'ledger' && b.type === 'table' && sfPeerTable(b.rows, ownName) === b.rows && (cls.conf === 'High' || opts.as === 'ledger' || (b.rows[0] || []).length > 4) && !(b.hints && b.hints.aligned && (b.rows[0] || []).length < 4 && opts.as !== 'ledger')) return;
    if (b.type === 'table') { tableCands(b, bi); return; }
    if (b.hints && (b.hints.furniture || b.hints.speakerNotes)) return;
    if (b.type === 'kv') { blockKV(b.rows[0][0], b.rows[0][1], b, bi); return; }
    const t = b.text || ''; if (!t) return;
    const kvm = /^((?:[^:.!?()]|\([^()]*\)){2,70}):\s+(\S.{0,400})$/.exec(t);
    if (kvm && b.type !== 'heading' && !/^(hi|dear|bonjour|note)\b/i.test(kvm[1]) && !SF_GREET.test(sfFold(kvm[1]))) { blockKV(kvm[1], kvm[2], b, bi); return; }
    /* a KPI tile split in two blocks (PDF, HTML): a short value block next to a short label block */
    const nxt = doc.blocks[bi + 1], VAL = /^[~≈]?(?:[x×](?=\d))?[-(]?[$€£]?\s?\d[\d,.  ]*\s?(%|x|[kKmMbB](n)?|M€|k€|M\$)?\)?[¹²³*†]?$/;
    const isVal = VAL.test(t.trim()) || (t.length < 30 && SF_NUM_CELL.test(sfFold(t.trim())));
    /* which side the label is on: a run "ARR, $4.8M, NRR, 112%" starts with a label, "$4.8M, ARR, 112%, NRR" with a value */
    const isV = x => x && (VAL.test((x.text || '').trim()) || ((x.text || '').length < 30 && SF_NUM_CELL.test(sfFold((x.text || '').trim())))), isL = x => x && x.text && x.text.length < 60 && !/\d{2}/.test(x.text.replace(/\b12 (?:derniers )?(?:mois|months)\b/i, '')) && !isV(x), nearArr = [1, 2, 3].some(k => /\barr\b/i.test((doc.blocks[bi - k] || {}).text || ''));
    let side = 1; if (isVal) { let k = bi; while (k > 0 && (isV(doc.blocks[k]) ? isL(doc.blocks[k - 1]) : isV(doc.blocks[k - 1]))) k--; if (!isV(doc.blocks[k]) && sfMatch(doc.blocks[k].text, fields, '')) side = -1;
      /* the side on which more figures of the run have a label of their own kind (money, %, count) */
      let e = bi; while (doc.blocks[e + 1] && (isV(doc.blocks[e]) ? isL(doc.blocks[e + 1]) : isV(doc.blocks[e + 1]))) e++;
      const fit = d => { let n = 0; for (let j = k; j <= e; j++) { if (!isV(doc.blocks[j])) continue; const l = doc.blocks[j + d], m = isL(l) && sfMatch(l.text, fields, ''), u = (sfNumbers(doc.blocks[j].text, { locale })[0] || {}).unit || ''; if (m && m.f.t === 'num' && (m.f.unit === u || (!m.f.unit && !u))) n++; } return n; };
      const after = fit(1), before = fit(-1); if (after !== before) side = after > before ? 1 : -1; }
    const lab = doc.blocks[bi + side];
    if (isVal && isL(lab)) {
      const whole = side > 0 ? `${t} ${lab.text}` : `${lab.text}: ${t}`, r = sfpLine(sfpWords(whole), locale, { title, near12:false, own:ownName, arr:nearArr });
      if (r && r.out.length && !r.third && !r.future) { ph = null; phrases({ type:'para', text:whole, loc:b.loc, hints:{ arr:nearArr } }, -9); return; }
    }
    if (isVal && side < 0 && lab) { const m = sfMatch(lab.text, fields, ''); if (m && m.f.t === 'num') valueOf(m, t, { via:'tile', loc:b.loc, struct:0.9, snippet:`${lab.text}: ${t}`, ctx:{ locale } }); return; }
    if (isVal && nxt && nxt.text && nxt.text.length < 60 && !/\d{2}/.test(nxt.text)) {
      const m = sfMatch(nxt.text, fields, ''); if (m && m.f.t === 'num') valueOf(m, t, { via:'tile', loc:b.loc, struct:0.9, snippet:`${nxt.text}: ${t}`, ctx:{ locale }, foot:/[¹²³*†]/.test(nxt.text) });
      return;
    }
    if (isVal) return;
    if (/\d/.test(t)) sentenceCands(b, t);
  });
  curHead = ''; ph = null;
  if (post && byId.get('round_pre_money') && !out.some(c => c.field === 'round_pre_money')) {   /* "$20M post": the pre-money is the post-money minus the round */
    const rs = out.filter(c => c.field === 'round_size').sort((a, z) => (z.label * z.struct) - (a.label * a.struct))[0];
    if (rs && post.c.value > rs.value) add(byId.get('round_pre_money'), post.c.value - rs.value, { via:'phrase', raw:post.c.n.raw + ' post', loc:post.loc, snippet:post.seg.trim().slice(0, 160), label:0.96, struct:1, computed:true, ccy:post.c.n.ccy || docCcy, foreign:(post.c.n.ccy || docCcy) !== home, notes:[`post-money ${post.c.n.raw} minus the round`] });
  }
  sfChoices(doc, cls, fields, byId, add, text);
  const restricted = doc.blocks.flatMap(b => (b.type === 'kv' || b.type === 'table') ? b.rows.map(r => { const c = r.filter(Boolean); return [c.find(x => !/^[\d\s,.()-]+$/.test(x)) || '', c.pop() || '']; }) : (/^([^:]{3,80}):\s*(.+)$/.exec(b.text || '') || []).length ? [/^([^:]{3,80}):\s*(.+)$/.exec(b.text).slice(1)] : []).find(r => /restricted|collateral/i.test(r[0]) && !/excluding|excl/i.test(r[0]) && /\d/.test(r[1]));
  const own = sfOwn();
  if (restricted && own.excludeRestricted !== false) {
    const rv = sfNumbers(restricted[1], { locale })[0];
    out.filter(c => c.field === 'cash_on_hand' && /ending|closing|balance/i.test(c.snippet) && !/available|excluding|excl/i.test(c.snippet)).forEach(c => {
      if (!rv) return;
      c.value = Math.round((c.value - rv.value) * 100) / 100; c.computed = true;
      c.notes = (c.notes || []).concat([`ending balance minus restricted cash (${restricted[1]}): the Studio switch "exclude restricted cash" is on`]);
    });
  }
  return { cands:out, rejects, locale, ccy:docCcy, notes };
}

/* a table of financing rounds: the closed one gives last round's figures, the current one this round's */
function sfRoundsTable(rows, header, hi, byId, valueOf, loc, scale, locale) {
  if (!header || !/^(?:round|tour|financing|series|lev[ée]e)s?$/i.test(String(header[0]).trim())) return false;
  const pk = header.findIndex(h => /pr[ée]-?\s?money/i.test(h || '')), ak = header.findIndex(h => /amount|montant|size|raised|taille/i.test(h || '')); if (pk < 0 && ak < 0) return false;
  const put = (id, r, k, ri) => { const f = byId.get(id); if (f && k > 0 && r[k]) valueOf({ f, s:0.95 }, r[k], { loc:loc(ri, k), struct:1, snippet:`${r[0]} | ${header[k]} | ${r[k]}`, ctx:{ scale, locale } }); };
  const now = /current|in progress|this round|proposed|open|en cours|envisag|actuel/i, body = rows.slice(hi + 1), closed = body.filter(r => !now.test(r.join(' '))), open = body.filter(r => now.test(r.join(' ')));
  if (open.length === 1) { put('round_size', open[0], ak, rows.indexOf(open[0])); put('round_pre_money', open[0], pk, rows.indexOf(open[0])); }
  const last = closed[closed.length - 1];
  if (last && open.length === 1 && rows.indexOf(last) < rows.indexOf(open[0])) { put('pre_money', last, pk, rows.indexOf(last)); const m = /(\d{1,3}) (?:months?|mois)/i.exec(last.join(' ')), f = byId.get('months_since_round'); if (m && f) valueOf({ f, s:0.95 }, m[0], { loc:loc(rows.indexOf(last), 1), struct:0.95, snippet:last.join(' | '), ctx:{ locale } }); }
  return true;
}
/* a table of companies side by side: only the row marked "(us)", or bearing this company's name, is read; none, and nothing is */
/* the same grid the other way round, one company per column: ours is "(us)" or our name; without one, no column is */
const SF_COLWORD = /\d|\b(?:actuals?|budget|plan|forecast|target|today|now|current|latest|prior|previous|last|total|group|groupe|consolidated|combined|value|valeur|amount|montant|units?|unit[ée]|notes?|comments?|source|change|variation|delta|average|avg|moyenne|usd|eur|gbp|chf|share|part|status|date|owner|month|quarter|year|mois|ann[ée]e|trimestre|before|after|avant|apr[èe]s|post|pre|name|metric|kpi|low|high|base|bear|bull|case|goal|reel|r[ée]el|pr[ée]vu|objectif|ist|plan|headcount|arr|mrr|revenue|customers?|clients?|cash|burn|rate|price|cap|discount|type|class|shares|holder|cost|ltd|limited|inc|llc|gmbh|sas|as|ab|bv)\b/i;
/* French accounts head their columns N (this year), N-1 (last year), N-2: said in words, so the rest of the reader knows them */
function sfYearCols(rows) {
  const h = (rows[0] || []).map(x => String(x || '').trim()); if (!h.some(x => /^N ?[-–−] ?1$/i.test(x))) return rows;
  return [h.map(x => /^N$/i.test(x) ? 'current' : /^N ?[-–−] ?1$/i.test(x) ? 'last year' : /^N ?[+] ?\d$/i.test(x) ? 'forecast' : x)].concat(rows.slice(1));
}
function sfPeerColumns(rows, own) {
  const h = rows[0] || [], c = h.map((x, k) => ({ k, x:String(x || '').trim() })).slice(1).filter(x => x.x);
  if (rows.length < 3 || c.length < 2 || !rows.slice(1).some(r => /\d/.test(r[1] || ''))) return rows;
  const us = c.filter(x => /\((?:us|we|ours?|nous)\)|^(?:us|nous)$/i.test(x.x)), names = c.filter(x => /^[A-Z]/.test(x.x) && !SF_COLWORD.test(x.x) && !SF_MON_FREE.test(sfFold(x.x))), mine = us.length ? us : names.filter(x => own(x.x));
  if (!us.length && names.length < c.length) return rows;
  return mine.length === 1 ? rows.map(r => [r[0], r[mine[0].k] || '']) : null;
}
function sfPeerTable(rows, own) {
  const h = rows[0] || [];
  if (rows.length < 3 || h.length < 3 || !/^(?:company|compan(?:y|ies) name|soci[eé]t[eé]|entreprise|name|peer|competitor|concurrent)s?$/i.test(String(h[0]).trim())) return rows;
  if (h.slice(1).filter(c => /arr|growth|croissance|nrr|grr|customers|clients|raised|valuation|employees|margin/i.test(c)).length < 2) return rows;
  const us = rows.slice(1).filter(r => /\((?:us|we|ours?|nous)\)/i.test(r[0] || '')), mine = us.length ? us : rows.slice(1).filter(r => r[0] && !/median|average|moyenne|total/i.test(r[0]) && own(r[0]));
  return mine.length === 1 ? [h, mine[0]] : null;
}

/* ── yes/no and choice fields from label-value pairs (term sheets) ── */
function sfChoiceKV(f, l, v, b, add) {
  const V = v.toLowerCase(), none = /^(none|n\/a|no\b|not applicable|néant|aucun)/.test(V), d = { via:'kv', loc:b.loc, snippet:`${l}: ${v}`.slice(0, 160), label:1, struct:1, raw:v };
  if (f.t === 'bool') {
    let val = !none;
    if (f.id === 'cumulative_dividends') val = /\bcumulative\b/.test(V) && !/non-cumulative|noncumulative|non cumulative/.test(V);
    if (f.id === 'new_participating') val = /participating/.test(V) && !/non-participating|non participating/.test(V);
    add(f, val, d);
  } else if (f.t === 'select') {
    const opt = sfOption(f, V); if (opt) add(f, opt, d);
  } else if (f.t === 'txt' && v.length < 80) add(f, v.trim().replace(/[.;,:!]+$/, ''), Object.assign({}, d, { struct:0.9 }));   /* "Main rival: Fathomio." gives Fathomio */
}
const SF_OPTION_WORDS = { 'Broad-based weighted average':/broad/, 'Narrow-based weighted average':/narrow/, 'Full ratchet':/ratchet/, 'Type II':/type ii\b|type 2\b/, 'Type I':/type i\b|type 1\b/,
  'In progress':/in progress|underway|engaged an auditor/, 'Audited':/audited|auditor.s report/, 'Reviewed':/review(ed)? report|reviewed by/, 'Compiled':/compil/ };
function sfSoc(L) {
  return /type ii (report )?(was |has been )?(issued|completed|obtained|received|certified)|soc 2 type ii report|type ii\s*$/.test(L) && !/type ii (observation|audit) (period )?is in progress/.test(L) ? 'Type II'
    : /type i\b[^;.]*(completed|issued|obtained)|type i\s*$/.test(L) ? 'Type I' : /do not have|not started|no soc ?2|^none/.test(L) ? 'None' : /in progress|engaged an auditor|underway|planned/.test(L) ? 'In progress' : null;
}
function sfOption(f, V) {
  if (f.id === 'soc2') return sfSoc(V);
  for (const o of f.options || []) { const w = SF_OPTION_WORDS[o]; if (w ? w.test(V) : V.includes(o.toLowerCase())) return o; }
  if ((f.options || []).includes('None') && /^none\b|^no\b/.test(V)) return 'None';
  return null;
}

/* ── yes/no and choice fields from sentences, with negation, plus the term-sheet clauses ── */
const SF_BOOL_PACKS = {
  litigation:[/litigation|lawsuit|legal proceeding|defendant/i, false], ip_assignments:[/ip assignment|invention assignment|assignment agreements/i, true],
  dpas_signed:[/data processing agreement/i, true], oss_reviewed:[/open.source licen[cs]e/i, true], insurance_dno:[/d&o insurance|directors and officers/i, true],
  valuation_409a:[/409a/i, true], taxes_current:[/\btax(es)?\b.*\b(filed|paid|overdue|late)\b|\b(filed|paid)\b.*\btax/i, true], founder_vesting:[/founders? .*vesting|vesting schedule/i, true],
  regulatory_findings:[/consent order|regulatory finding/i, false], proprietary_data:[/proprietary data/i, true],
};
const SF_NEG = /\b(no|not|never|none|without|have not|has not|hasn't|haven't|lacks?|missing|overdue|late|pas de|aucun|n'a pas)\b/i;
function sfChoices(doc, cls, fields, byId, add, text) {
  const sentences = []; doc.blocks.forEach(b => { if (b.type !== 'table' && b.text && !(b.hints && (b.hints.furniture || b.hints.speakerNotes))) b.text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/).forEach(s => sentences.push({ s:s.trim(), loc:b.loc })); });
  const once = new Set();
  const put = (id, val, x, struct) => { const f = byId.get(id); if (!f || once.has(id)) return; once.add(id); add(f, val, { via:'clause', loc:x.loc, snippet:x.s.slice(0, 160), label:0.9, struct:struct || 0.85, raw:x.s.slice(0, 60) }); };
  for (const x of sentences) {
    const L = x.s.toLowerCase();
    for (const [id, [re, positiveWord]] of Object.entries(SF_BOOL_PACKS)) {
      if (!re.test(x.s)) continue;
      if (id === 'litigation') { if (/\b(no|not|none)\b[^.]*\b(litigation|lawsuit|proceeding)/.test(L)) put(id, false, x, 0.9); else if (/pending|defendant|filed against|threatened/.test(L)) put(id, true, x, 0.9); continue; }
      if (id === 'taxes_current') { put(id, !/overdue|late|not (been )?filed|unpaid/.test(L), x, 0.9); continue; }
      put(id, positiveWord ? !SF_NEG.test(L) : SF_NEG.test(L), x, 0.9);
    }
    if (/soc ?2/i.test(x.s)) {
      const v = sfSoc(L); if (v) put('soc2', v, x, 0.9);
    }
    if (/raised (list )?prices|price increase|increased prices/.test(L)) put('pricing_move', 'Raised prices', x, 0.75);
    else if (/held prices|prices flat|kept prices/.test(L)) put('pricing_move', 'Held prices', x, 0.75);
    else if (/discount(ed)? (heavily )?to win|discounted heavily/.test(L)) put('pricing_move', 'Discounted to win', x, 0.75);
    else if (/not tested pricing|never tested (our )?pric/.test(L)) put('pricing_move', 'Never tested', x, 0.75);
    if (/\bmoat\b|defensib/.test(L)) {
      const mo = /network effect/.test(L) ? 'Network effects' : /proprietary data/.test(L) ? 'Proprietary data' : /switching cost/.test(L) ? 'High switching costs' : /\bbrand\b/.test(L) ? 'Brand'
        : /patent|proprietary tech/.test(L) ? 'Proprietary technology or patents' : /economies of scale/.test(L) ? 'Economies of scale' : null;
      if (mo) put('moat_type', mo, x, 0.75);
    }
    /* the fine print that says what "ARR" means here: contracted, a run-rate, or with pilots and one-off fees */
    if (/\bc?arr\b|annual(ly)? recurring|run.?rate/.test(L)) {
      const ex = /(exclud|net of|without|\b(?:not|never|nor|n'|pas)\b[^.]{0,24}(?:includ|count|inclu|compt)|\bhors\b|\bsans\b|ohne |exclusief|sin )/.test(L);
      const ab = !ex && /\b(?:arr|run.?rate|recurring|this|which|figure|it)\b(?:[^.]|\.\d){0,40}\b(?:includ\w*|incl\.|counts?|counting|compris|inclut|incluant)[^.]{0,50}\b(?:pilots?|pilotes?|one.?(?:off|time)|implementation fees?|setup fees?|non-recurring)/.test(L) ? 2
        : /\bcarr\b|contracted arr|committed arr|(includ|incl\.|incluye|inclusief|inklusive|einschlie|y compris|inclu)[^.]*(signed|contracted|not yet live|getekende|unterzeichn|unterschrieben|firmad|sign[ée]s|firmat|assinad)/.test(L) && !ex ? 1
        : /(last month|latest month|current month|this month)[^.]*(× ?12|x ?12|times twelve|annuali[sz]ed)[^.]*usage|annuali[sz]ed run.?rate[^.]*usage/.test(L) ? 3 : 0;
      if (ab) put('arr_basis', ab === 1 ? 'Signed contracts, including not live yet (CARR)' : ab === 2 ? 'Includes pilots or one-off fees' : 'Last month × 12, including usage', x, 0.8);
    }
    if (/independent auditor.s report|in our opinion[^.]*present fairly/.test(L)) put('audited_financials', 'Audited', x, 0.95);
    let m;
    if (/very disappointed|sean ellis|tr[eè]s d[eé][cç]us/i.test(x.s) && (m = /\(n\s?=\s?([\d,]+)\)/.exec(x.s))) put('pmf_respondents', +m[1].replace(/,/g, ''), x, 0.8);
    if ((m = /(?:^|[.;:]\s+|\s)([A-Z][\w&.-]+(?: [A-Z][\w&.-]+)?), (?:our|notre) (?:closest|main|primary|principal|biggest) (?:competitor|concurrent)/.exec(x.s))) put('primary_competitor', m[1], x, 0.7);
  }
  /* term sheet clauses */
  const T = text.replace(/\s+/g, ' ');
  let m;
  if ((m = /liquidation(?: preference)?:?\s*(\d+(?:\.\d+)?)\s?x\b([^.\n]{0,80})/i.exec(T))) {
    const src = { loc:'Liquidation preference', s:m[0] };
    put('new_liq_pref', +m[1], src, 1);
    put('new_participating', /participating/i.test(m[2]) && !/non.participating/i.test(m[2]), src, 1);
    const cap = /capped at (\d+(?:\.\d+)?)\s?x/i.exec(m[2]); if (cap) put('new_part_cap', +cap[1], src, 1);
  }
  if (!once.has('new_liq_pref') && (m = /(\d+(?:\.\d+)?)\s?x\s+((?:non[- ])?participating)[^.]{0,40}liquidation preference/i.exec(T))) {
    const src = { loc:'Liquidation preference', s:m[0] }; put('new_liq_pref', +m[1], src, 0.95); put('new_participating', !/non/i.test(m[2]), src, 0.95);
  }
  /* the same clause in the other languages: "preferencia de liquidación 1x no participativa", "1x nicht partizipierende Liquidationspräferenz" */
  const TF = sfFold(T), PART = /particip|partizip|partecip/, NONPART = /\b(non|no|nicht|nao|niet)[- ]?(particip|partizip|partecip)/;
  if (!once.has('new_liq_pref') && (m = /(?:preferencia de liquidacion|liquidationsprafe?renz|preferenza di liquidazione|preferencia de liquidacao|liquidatiepreferentie|preference de liquidation)\s*(?:de\s|von\s|di\s)?(\d+(?:[.,]\d+)?)\s?x\b([^.\n]{0,80})/.exec(TF))) {
    const src = { loc:'Liquidation preference', s:m[0] }; put('new_liq_pref', +m[1].replace(',', '.'), src, 1); put('new_participating', PART.test(m[2]) && !NONPART.test(m[2]), src, 1);
  }
  if (!once.has('new_liq_pref') && (m = /(\d+(?:[.,]\d+)?)\s?x\s+([a-z -]{0,30})(?:liquidationsprafe?renz|preferencia de liquidacion|preferenza di liquidazione|preferencia de liquidacao|liquidatiepreferentie|preference de liquidation)/.exec(TF))) {
    const src = { loc:'Liquidation preference', s:m[0] }; put('new_liq_pref', +m[1].replace(',', '.'), src, 0.95); put('new_participating', PART.test(m[2]) && !NONPART.test(m[2]), src, 0.95);
  }
  if ((m = /unallocated option pool equal to (\d+(?:\.\d+)?)\s?%\s*of the post.money/i.exec(T))) put('pool_target_post', +m[1], { loc:'Pre-money valuation', s:m[0] }, 1);
  if ((m = /board shall consist of (\w+) directors?:?([^.]{0,300})/i.exec(T))) {
    const W = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7 }, num = s => W[String(s).toLowerCase()] || +s || 0;
    const c = /(\w+) designated by the holders of common/i.exec(m[2]), i = /(\w+) designated by the (series|preferred|investors)/i.exec(m[2]), ind = /(\w+) independent/i.exec(m[2]);
    const a = c ? num(c[1]) : 0, bb = i ? num(i[1]) : 0, cc = ind ? num(ind[1]) : 0;
    if (a || bb) put('board_after', a > bb + cc ? 'Founders control the board' : bb > a + cc ? 'Investors control the board' : 'Balanced, with an independent director', { loc:'Board of directors', s:m[0] }, 0.8);
  }
}

/* ── computed values (S7 whitelist): cap-table percentages and founders, receivables over 90 days, headcount by function ── */
function sfCalcTable(b, rows, header, hi, fields, byId, add, doc, scale, locale) {
  if (typeof CFG !== 'undefined' && CFG.settings && CFG.settings.smartfill && CFG.settings.smartfill.allowComputed === false) return;
  const H = header ? header.map(h => h.toLowerCase()) : [], num = c => { const n = sfNumbers(c || '', { locale }); return n.length === 1 && !n[0].unit ? n[0].value : null; };
  const comp = (id, value, formula, n) => { const f = byId.get(id); if (f && isFinite(value)) add(f, Math.round(value * 10) / 10, { via:'computed', loc:`${b.loc} (${n} rows)`, snippet:formula.slice(0, 160), label:0.9, struct:0.8, computed:true, raw:formula.slice(0, 60), notes:[`Computed from ${n} rows: ${formula}`] }); };
  const sh = H.findIndex(h => /shares|units|fully diluted/.test(h)), cl = H.findIndex(h => /class|type|security/.test(h));
  if (sh > 0) {
    const data = rows.slice(hi + 1).filter(r => num(r[sh]) != null && !/^total/i.test(r[0]));
    const total = (rows.find(r => /^total/i.test(r[0] || '')) || [])[sh], T = num(total) || data.reduce((s, r) => s + num(r[sh]), 0);
    if (T > 0 && data.length >= 2) {
      const kind = r => (r[0] + ' ' + (cl >= 0 ? r[cl] : '')).toLowerCase();
      const founders = data.filter(r => /founder/.test(kind(r))), inv = data.filter(r => /preferred|investor|series|seed/.test(kind(r)) && !/option/.test(kind(r))), unalloc = data.filter(r => /unallocated|available|unissued/.test(kind(r)));
      if (founders.length) { comp('founders_count', founders.length, `${founders.length} holders marked founder`, data.length); const mx = founders.reduce((m, r) => Math.max(m, num(r[sh])), -Infinity); comp('founder_max_equity', mx / T * 100, `${mx.toLocaleString('en-US')} / ${T.toLocaleString('en-US')} shares`, data.length); }
      if (inv.length) { const s = inv.reduce((a, r) => a + num(r[sh]), 0); comp('prior_investor_pct', s / T * 100, `${s.toLocaleString('en-US')} preferred / ${T.toLocaleString('en-US')} shares`, data.length); }
      if (unalloc.length) { const s = unalloc.reduce((a, r) => a + num(r[sh]), 0); comp('option_pool', s / T * 100, `${s.toLocaleString('en-US')} unallocated / ${T.toLocaleString('en-US')} shares`, data.length); }
    }
  }
  /* accounts down the rows with their share of ARR: the largest, the top five, and the total */
  const pc = H.findIndex(h => /share|% of|part d/.test(h)), acc = /^(?:account|customer|client|compte|logo)/.test(H[0] || '');
  if (acc && pc > 0) {
    const pct = r => { const n = sfNumbers(r[pc] || '', { locale }); return n.length === 1 && n[0].unit === '%' ? n[0].value : null; }, sum = /total|other|autres|remaining|reste|^(?:all|tous|toutes|top)\b/i;
    const each = rows.slice(hi + 1).filter(r => !sum.test(r[0] || '') && pct(r) != null).map(pct).sort((x, y) => y - x), s5 = rows.find(r => /(?:top|first|premiers?) ?(?:5|five|cinq)\b/i.test(r[0] || '') && pct(r) != null);
    if (each.length >= 3) { comp('top1_pct', each[0], `the largest of ${each.length} accounts`, each.length); if (s5) comp('top5_pct', pct(s5), s5[0], each.length); else if (each.length >= 5) comp('top5_pct', each.slice(0, 5).reduce((x, v) => x + v, 0), 'the five largest shares added up', each.length); }
    const ac = H.findIndex(h => /\barr\b/.test(h) && !/share|%/.test(h)), tot = rows.find(r => /^total\b/i.test(r[0] || '')), tv = ac > 0 && tot && sfNumbers(tot[ac] || '', { locale })[0];
    if (tv) comp('arr_now', tv.value * (tv.scaled ? 1 : sfUnitScale(header[ac]) || scale || 1), `the total line: ${tot[ac]}`, each.length);
    const tc = tot && /\((\d[\d,. ]*) (?:customers|clients|accounts|comptes)\)/i.exec(tot[0]); if (tc) comp('customers_now', +tc[1].replace(/\D/g, ''), tot[0], each.length);
  }
  const over = rows.filter(r => /\b(9[1-9]|1[0-2]\d)\s?(-|\u2013|to)\s?\d+\s?days|\b(120|90)\s?\+|over 120|> ?90|more than 90/i.test(r[0] || ''));
  if (over.length) { const vals = over.map(r => num(r[r.length - 1]) ?? num(r[1])).filter(v => v != null); if (vals.length === over.length) comp('ar_over_90', vals.reduce((a, v) => a + v, 0) * (scale || 1), `${over.map(r => r[0]).join(' + ')}`, over.length); }
  const hc = H.findIndex(h => /headcount|fte|employees/.test(h));
  if (hc > 0 && !rows.some(r => /^total/i.test(r[0] || ''))) {
    const data = rows.slice(hi + 1).filter(r => num(r[hc]) != null && Number.isInteger(num(r[hc])) && num(r[hc]) < 1e5 && !/cost|average|avg|salary|comp|burn|margin|cash|spend|arr/i.test(r[0] || '') && !SF_NOT_ACTUAL.test(r[0] || ''));
    if (data.length >= 3 && !data.some(r => sfPeriodT(r[0]))) comp('headcount_now', data.reduce((a, r) => a + num(r[hc]), 0), `${data.map(r => r[0]).join(' + ')}`, data.length);
  }
}

/* ── scoring and tiers (E6): label strength x structure, then caps by document role, unit conversion, approximation, footnotes, currency ── */
function sfScore(c, fld, dict) {
  let s = c.label * (c.struct || 1), why = [`label ${Math.round(c.label * 100)}%`, `structure ${Math.round((c.struct || 1) * 100)}%`], cap = 1;
  const own = sfOwn(), th = Object.assign({ high:0.82, medium:0.62, low:0.45 }, own.thresholds || {});
  if (c.ocr) { cap = Math.min(cap, th.high - 0.01); why.push('read from a picture'); }
  if (c.doubt) { cap = Math.min(cap, th.medium - 0.01); why.push(c.doubt); }
  if (c.tiny) { cap = Math.min(cap, th.medium - 0.01); why.push('very small: is it in thousands?'); }
  if (c.approx) { cap = Math.min(cap, th.high - 0.01); why.push('approximate ("about", "~")'); }
  if (c.foot) { cap = Math.min(cap, th.high - 0.01); why.push('a footnote qualifies the figure'); }
  if (c.computed) { cap = Math.min(cap, th.high - 0.01); why.push('computed'); }
  if (c.converted) { cap = Math.min(cap, th.high - 0.01); why.push('unit converted'); }
  if (c.narrativeCap) { cap = Math.min(cap, th.high - 0.01); why.push('read from a narrative document'); }
  if (c.bound) { cap = Math.min(cap, th.medium - 0.01); why.push('a bound ("at least", "over", "<"), not a point value'); }
  if (c.foreign) { cap = Math.min(cap, th.medium - 0.01); why.push(`currency is ${c.ccy}: not converted`); }
  s = Math.min(s, cap);
  return { score:Math.round(s * 1000) / 1000, tier:s >= th.high ? 'High' : s >= th.medium ? 'Medium' : s >= th.low ? 'Low' : null, why };
}
const sfOwn = () => (typeof CFG !== 'undefined' && CFG && CFG.settings && CFG.settings.smartfill) || {};

/* ── the fields Smart fill can fill: read from the form at run time (S10) ── */
function sfFields(model) {
  const dict = sfDict(), out = [];
  const hidden = new Set(((typeof CFG !== 'undefined' && CFG && CFG.hidden && CFG.hidden.inputs) || []));
  for (const f of ALL_FIELDS()) {
    if (hidden.has(f.id) || (f.models && model && !f.models.includes(model))) continue;
    const d = dict.get(f.id) || { id:f.id, syn:[], neg:[], lo:-Infinity, hi:Infinity, must:[], claim:'', prior:'', narrative:false, skip:false };
    const label = typeof labelOf === 'function' ? labelOf(f) : f.lbl;
    const syn = d.syn.includes(sfNorm(label)) || /as stated/i.test(f.lbl) ? d.syn : d.syn.concat(sfNorm(label));
    out.push({ id:f.id, t:f.t, unit:f.unit || '', options:f.options, lbl:label, syn, neg:d.neg, must:d.must, d });
  }
  return out;
}

/* ── one document to proposals: route claims (S6), one value per field, one number per field ── */
function sfExtract(res, opts) {
  opts = opts || {};
  const doc = res.doc, cls = opts.as ? Object.assign({}, sfClassify(doc), { type:opts.as, role:(SF_TYPES.find(t => t.id === opts.as) || {}).role || 'unknown' }) : sfClassify(doc);
  const fields = sfFields(opts.model || 'saas').filter(f => !f.d.skip), byId = new Map(fields.map(f => [f.id, f]));
  const { cands, rejects, locale, ccy, notes:readNotes } = sfCandidates(doc, cls, fields, opts);
  const narrative = cls.role === 'deck', names = sfNames(doc);
  const scored = [];
  for (const c of cands) {
    let fld = byId.get(c.field); if (!fld) continue;
    if (narrative && fld.d.claim && byId.get(fld.d.claim)) { c.evidenceField = fld.id; fld = byId.get(fld.d.claim); c.field = fld.id; c.notes = (c.notes || []).concat(['a company claim: filled as stated']); }
    else if (narrative && !fld.d.narrative && !/^stated_/.test(fld.id) && !(cls.type === 'market' && fld.d.narrative)) c.narrativeCap = true;
    if (cls.role === 'unknown') c.narrativeCap = true;
    if (doc.kind === 'ocr') c.ocr = true;   /* here, so no later re-reading can lift it */
    if (cls.type === 'audited' && fld.unit === '$') { c.label = Math.min(c.label, 0.5); c.notes = (c.notes || []).concat(['a year-end statement: an older period, shown as a cross-check']); }
    if (typeof c.value === 'number' && !/^(?:table|calc|clause)$/.test(c.via) && !/!|, row /.test(c.loc || '')) c.doubt = sfDoubt(c, fld, names);
    const sc = sfScore(c, fld); if (!sc.tier) continue;
    scored.push(Object.assign(c, sc, { tag:SF_ROLE_TAG[cls.role] || '' }));
  }
  /* two sentences of one document give two values for one field: neither is proposed, unless one of them says it is today's */
  const texts = new Map(); scored.forEach(c => { if (typeof c.value === 'number' && c.tier !== 'Low' && c.when == null && /^(?:phrase|sentence)$/.test(c.via) && !/!|, row /.test(c.loc || '')) { const l = texts.get(c.field); if (l) l.push(c); else texts.set(c.field, [c]); } });
  texts.forEach(cs => {
    const top = cs.reduce((a, c) => c.score > a.score ? c : a, cs[0]), mine = top.field === 'stated_tam' && cs.find(c => /\b(?:our|notre) (?:tam|market|march[ée])/i.test(c.snippet || ''));   /* "Our TAM is $9B" against the size of a wider market */
    const drop = mine ? cs.filter(c => c !== mine) : cs.some(c => c.score >= top.score - 0.12 && Math.abs(c.value - top.value) > Math.abs(top.value) * 0.02) && !SF_NOWISH.test(top.snippet || '') ? cs : [];
    drop.forEach(c => { c.doubt = 'another sentence gives another figure'; Object.assign(c, sfScore(c, byId.get(c.field))); });
  });
  /* best per field (score, then document order); a number fills one field only */
  /* the same figure at several dates ("Jan 2026: $400K ARR", "Nov 2026: $2.3M ARR"): the latest is today's, and the one exactly a year before it is the opening figure */
  const dated = scored.filter(c => c.when != null && /^(arr_now|stated_arr)$/.test(c.field));
  if (dated.length > 1) {
    const top = Math.max(...dated.map(c => c.when)), old = dated.find(c => c.when === top - 12), f12 = byId.get('arr_12mo');
    if (old && f12 && !scored.some(c => c.field === 'arr_12mo')) { const c = Object.assign({}, old, { field:'arr_12mo', evidenceField:undefined }), sc = sfScore(c, f12); if (sc.tier) scored.push(Object.assign(c, sc, { tag:SF_ROLE_TAG[cls.role] || '' })); }
    for (let i = scored.length - 1; i >= 0; i--) if (dated.includes(scored[i]) && scored[i].when < top) scored.splice(i, 1);
  }
  scored.sort((a, b) => b.score - a.score || (a.loc < b.loc ? -1 : a.loc > b.loc ? 1 : 0) || (a.field < b.field ? -1 : 1));
  const used = new Set(), byField = new Map();
  for (const c of scored) {
    if (byField.has(c.field)) { const top = byField.get(c.field); if (top.alts.length < 5) top.alts.push(c); continue; }   /* the 5 best others: a long file can hold thousands */
    const key = c.loc + '|' + c.raw;
    if (typeof c.value === 'number' && used.has(key) && !c.computed) continue;
    used.add(key); c.alts = []; byField.set(c.field, c);
  }
  const below = scored.length ? [] : []; cands.filter(c => !scored.includes(c)).forEach(c => rejects.push({ field:c.field, why:'found, but below the confidence threshold', snippet:String(c.snippet || '').slice(0, 120) }));
  return { file:res.file, kind:doc.kind, cls, locale, ccy, date:sfDocDate(doc), proposals:[...byField.values()], rejects, notes:(doc.notes || []).concat(readNotes), ledger:cls.type === 'ledger' };
}
/* numbers in one document that look meaningful but match no field (the review lists the 40 most plausible across files) */
function sfUnmappedDoc(res, e, fields) {
  const out = [];
  if (!res || !res.ok || !res.doc || !e) return out;
  for (const b of res.doc.blocks) {
    const pairs = b.type === 'kv' ? [[b.rows[0][0], b.rows[0][1]]] : b.type === 'table' ? b.rows.filter(r => r.length >= 2 && r[0] && !/\d/.test(r[0])).map(r => [r[0], r.slice(1).find(c => /\d/.test(c)) || '']) : [];
    for (const [l, v] of pairs) {
      if (!v || out.length > 400) continue;
      const n = sfNumbers(v); if (n.length !== 1 || sfMatch(l, fields, '')) continue;
      if (e.proposals.some(p => p.raw === v.trim())) continue;
      out.push({ label:l.slice(0, 80), raw:v.slice(0, 40), value:n[0].value, unit:n[0].unit, file:e.file, loc:b.loc, w:(n[0].unit ? 2 : 0) + (Math.abs(n[0].value) >= 1000 ? 1 : 0) });
    }
  }
  return out;
}
/* S13: why an empty field stayed empty */
function sfWhyEmpty(id, resolved, extracts, model) {
  const f = ALL_FIELDS().find(x => x.id === id);
  if (f && f.models && model && !f.models.includes(model)) return 'not used for this business model';
  const d = sfDict().get(id); if (d && d.skip) return 'your own assumption: documents never fill it';
  if (resolved.conflicts.some(c => c.field === id)) return 'two documents disagree (see Conflicts)';
  const r = extracts.flatMap(e => (e.rejects || []).filter(x => x.field === id).map(x => Object.assign({ file:e.file }, x)));
  if (r.length) return `${r[0].why} (${r[0].file}: "${r[0].snippet}")`;
  return 'no candidate in the documents read';
}
