/* ═══════════════════════════════════════════════════════════════
   SMART FILL: FOUNDER PHRASING. Decks and updates are written in short lines ("$3.1M ARR, up from $1.2M a year ago",
   "raising $5M at $20M post", "MRR: $92k"), not in labelled tables. Each line is turned into a template where every figure
   becomes a typed slot («$0» money, «%1» percent, «x2» multiple, «m3» months, «d4» days, «n5» count), and a short list of
   rules reads the template. A figure a rule has read belongs to that field: the general label matching never gives it to another.
   Rules only, no AI; the same line always gives the same values.
   ═══════════════════════════════════════════════════════════════ */
const SFP_M = '«[$n](\\d+)»', SFP_P = '«%(\\d+)»', SFP_X = '«x(\\d+)»', SFP_N = '«n(\\d+)»', SFP_MO = '«m(\\d+)»', SFP_D = '«[dn](\\d+)»';
const SFP_ARR = '(?:arr|annual recurring revenue|annuali[sz]ed (?:recurring )?revenue|(?:annual |revenue )?run[- ]?rate)';
const SFP_AGO = '(?:(?:a|one|1) year (?:ago|earlier|prior)|12 months (?:ago|earlier)|twelve months ago|last year|(?:the )?(?:prior|previous) year|il y a (?:un an|12 mois)|yoy)';
const SFP_IS = '(?: (?:is|are|was|of|at|to|now|currently|today|around|about|roughly|just|only|over|under|averages?|averaging|stands at|sits at|hit|reached|crossed|est de|de|a|:|=|-)){0,4}[ :=]*';
/* [rule, reader]. A reader receives v(k) = the figure in capture k and returns { field: value or [value, note] }. */
const SFP_RULES = [
  /* recurring revenue, today and a year ago */
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + '[^«]{0,14}(?:up from|from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + SFP_IS + SFP_M + '[^«]{0,24}(?:we were at|was|were|up from|from) ' + SFP_M + '[^«]{0,6}(?:' + SFP_AGO + '|last (?:january|february|march|april|may|june|july|august|september|october|november|december))', v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + SFP_IS + SFP_M + '[^«]{0,14}(?:up from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + '[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M + '[^«]{0,24}(?:12 months|twelve months|a year|one year|the (?:last|past) year|yoy|year over year)', v => ({ arr_now:v(2), arr_12mo:v(1) })],
  ['(?:last|past|prior) (?:12 months|«m\\d+»|twelve months|year)[^«]{0,20}' + SFP_ARR + '[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2), arr_12mo:v(1) })],
  [SFP_ARR + '[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2) })],
  [SFP_ARR + '[ :=]*' + SFP_M + ' ?(?:→|->|=>|➔|⇒|to) ?' + SFP_M + '(?<yr>[^«]{0,20}(?:«m\\d+»|12 months|a year|yoy|twelve months))?', (v, g, x) => g.yr && x.yearSpan(g.yr) ? { arr_now:v(2), arr_12mo:v(1) } : { arr_now:v(2) }],
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + '\\b(?! (?:from new|net new|target|goal))', v => ({ arr_now:v(1) }), /net new|new logo|added|expansion|churned/],
  [SFP_ARR + SFP_IS + SFP_M, v => ({ arr_now:v(1) }), /net new|new logo|new arr|expansion|churn|contraction|per (?:employee|fte|head)|opening|ago|last year|prior/],
  /* monthly recurring revenue: twelve months of it is the annual figure */
  ['(?:\\bmrr|monthly recurring revenue)' + SFP_IS + SFP_M, v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|new mrr|→|->/],
  [SFP_M + ' (?:in |of )?(?:mrr\\b|monthly recurring revenue)', v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|added|expansion|churn|contraction/],
  /* growth: "3.2x year over year" is +220% */
  [SFP_X + ' (?:yoy|y\\/y|year[- ](?:over|on)[- ]year|annual growth|(?:growth )?(?:over|in|vs) (?:the )?(?:last|past|prior) (?:year|12 months))', v => ({ stated_growth:[Math.round((v(1) - 1) * 1000) / 10, 'a multiple of last year, shown as a growth rate'] })],
  ['[+(]? ?' + SFP_P + ' (?:arr |revenue )?(?:growth )?(?:yoy|y\\/y|year[- ](?:over|on)[- ]year|annual growth|growth yoy)', v => ({ stated_growth:v(1) }), /headcount|team|market|customers? grew/],
  [SFP_P + ' (?:mom|m\\/m|month[- ](?:over|on)[- ]month|per month|a month|monthly(?! (?:burn|net|gross|cash|revenue|recurring|spend|costs?)))', () => ({}), null, 'claim'],
  /* retention */
  [SFP_P + ' (?:nrr|ndr|net (?:revenue |dollar |logo )?retention)', v => ({ stated_nrr:v(1) })],
  ['(?:nrr|ndr|net (?:revenue |dollar )?retention)' + SFP_IS + SFP_P, v => ({ stated_nrr:v(1) })],
  [SFP_P + ' (?:grr|gdr|gross (?:revenue |dollar )?retention)', v => ({ stated_grr:v(1) })],
  ['(?:grr|gdr|gross (?:revenue |dollar )?retention)' + SFP_IS + SFP_P, v => ({ stated_grr:v(1) })],
  /* margin */
  ['gross margins?[^«]{0,30}from ' + SFP_P + ' to ' + SFP_P + '(?<yr>[^«]{0,24}(?:12 months|«m\\d+»|twelve months|a year|yoy|the (?:last|past) year))?', (v, g, x) => g.yr && x.yearSpan(g.yr) ? { gross_margin:v(2), gm_12mo:v(1) } : { gross_margin:v(2) }],
  ['(?:gross margins?|\\bgm\\b)' + SFP_IS + SFP_P, v => ({ gross_margin:v(1) }), /ago|last year|prior/],
  [SFP_P + ' (?:gross margins?|gm)\\b', v => ({ gross_margin:v(1) }), /ago|last year|prior/],
  ['inference(?: and [a-z ]{0,14})?(?: costs?| spend)?' + SFP_IS + SFP_P + ' of (?:revenue|arr|sales)', v => ({ inference_pct:v(1) })],
  /* cash, burn, runway */
  [SFP_M + ' (?:(?:is )?(?:still )?left )?(?:in (?:the )?(?:bank|cash)|cash (?:in|at) (?:the )?bank|of cash|in our account|en banque|de tresorerie|en caisse)', v => ({ cash_on_hand:v(1) }), /raised|raise|target/],
  ['cash(?: in (?:the )?bank| balance| on hand| position)?' + SFP_IS + SFP_M, v => ({ cash_on_hand:v(1) }), /burn|flow|restricted|target|raise/],
  ['(?:net )?(?:monthly )?(?:cash )?burn(?:ed|ing| rate)?' + SFP_IS + SFP_M + '(?! (?:per|a|\\/) ?(?:quarter|year|q\\b))', v => ({ net_burn:v(1) }), /gross|multiple|quarter|to (?:gain|add|get)/],
  [SFP_M + '(?: ?(?:\\/|per|a) ?(?:mo|month|mois))? (?:of )?(?:net |monthly )*burn\\b', v => ({ net_burn:v(1) }), /gross|multiple|quarter/],
  [SFP_MO + ' (?:of )?(?:cash )?(?:runway|de tr[eé]sorerie)', v => ({ stated_runway:v(1) }), /raise|round|will|post|gives|funds|ask|new|fund (?:us|the)|extend|to reach/],
  ['runway[ ?:]*(?:is |of |about |around |roughly )*' + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|after|target|extend/],
  [SFP_MO + ' (?:at|with) (?:the )?current burn', v => ({ stated_runway:v(1) })],
  ['(?:at |with )?(?:the )?current burn[^«]{0,10}' + SFP_M, v => ({ net_burn:v(1) }), /gross/],
  ['runway' + SFP_IS + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|after|target|extend/],
  /* customers and team */
  [SFP_N + '\\+? (?:(?:paying|active|live|enterprise|b2b|paid|current|business|happy|total)[ -])*(?:customers|clients|logos|paying (?:teams|companies|users|organi[sz]ations|accounts))(?: payants)?(?! (?:expanded|churned|lost|left|in (?:our )?pipeline|interviews|calls))', v => ({ customers_now:v(1) }), /new customers|largest|biggest|top «|of our|target|pilot|added|signed|won|lost|ago|last year|goal/],
  ['(?:paying|active) (?:customers|clients|teams|companies|organi[sz]ations|accounts)' + SFP_IS + SFP_N, v => ({ customers_now:v(1) }), /new|lost|ago|target/],
  ['(?:customers|clients|logos)[ :=]*' + SFP_N + ' ?(?:→|->|=>|➔|⇒|to) ?' + SFP_N, (v, g, x) => x.near12 ? { customers_now:v(2), customers_12mo:v(1) } : { customers_now:v(2) }],
  [SFP_N + ' (?:full[- ]time )?(?:people|employees|ftes?|full[- ]time|team ?members|staff|salari[eé]s)', v => ({ headcount_now:v(1) }), /hire|hiring|will|add|new|target|ago|last year|per |disappointed|surveyed|market|waitlist/],
  [SFP_N + ' (?:software |ml |ai )?engineers', v => ({ headcount_eng:v(1) }), /hire|hiring|will|add|left|departed|target/],
  [SFP_N + ' (?:technical )?(?:co-?founders|founders)', v => ({ founders_count:v(1) }), /board|director|seats?\b/],
  [SFP_N + ' (?:largest|biggest|top|new|enterprise pilots?) (?:customers|clients|accounts)', () => ({}), /won|signed|closed|added|months|year/, 'claim'],
  ['(?:headcount|team|staff)[^«]{0,24}from ' + SFP_N + ' to ' + SFP_N, (v, g, x) => x.near12 || x.year ? { headcount_now:v(2), headcount_12mo:v(1) } : { headcount_now:v(2) }],
  [SFP_N + ' (?:in |on |are )?(?:the )?(?:engineering|product and engineering|r&d|engineering and product|tech)\\b', v => ({ headcount_eng:v(1) }), /hire|hiring|will|add|left|departed|target|%/],
  [SFP_N + ' (?:in |on )(?:the )?(?:sales|go-to-market|gtm|sales and marketing)\\b', v => ({ headcount_sales:v(1) }), /hire|hiring|will|add|left|departed|target/],
  ['(?:team|staff|headcount|equipe) (?:of|is|de|now|at|size)[ :]*(?:now |about |around )?' + SFP_N, v => ({ headcount_now:v(1) }), /hire|grow|target|to «/],
  ['(?:customers|clients|logos)[^«]{0,18}«n\\d+»?[^«]{0,2}(?:total|total now|now)[ :a-z]{0,6}' + SFP_N, v => ({ customers_now:v(1) })],
  ['(?:new )?customers total (?:now|is|at) ' + SFP_N, v => ({ customers_now:v(1) })],
  /* selling costs over a year */
  ['spent ' + SFP_M + ' on (?:sales and marketing|sales & marketing|s&m|go-to-market)(?<yr>[^«]{0,24}(?:12 months|twelve months|«m\\d+»|(?:last|past) year|ltm))', (v, g, x) => x.yearSpan(g.yr) ? { sm_spend_l12:v(1) } : {}],
  ['(?:12 months|twelve months|(?:last|past) year|ltm)[^«]{0,30}(?:won|signed|added|closed) ' + SFP_N + ' (?:new )?(?:customers|clients|logos)', v => ({ new_customers_l12:v(1) })],
  /* market */
  ['\\btam\\b' + SFP_IS + SFP_M, v => ({ stated_tam:v(1) })],
  [SFP_M + ' (?:tam\\b|(?:total )?addressable market)', v => ({ stated_tam:v(1) })],
  ['(?:\\bsam\\b|\\bsom\\b|serviceable (?:addressable |obtainable )?market)' + SFP_IS + SFP_M, () => ({}), null, 'claim'],
  ['(?:start(?:ing)? with|beachhead[^«]{0,16}|icp[^«]{0,16}|we (?:target|sell to)|target (?:accounts|market)[^«]{0,6}) ' + SFP_N + ' [a-z -]{0,40}(?:companies|accounts|firms|businesses|organi[sz]ations|enterprises|clinics|hospitals|schools|banks|teams)', v => ({ target_accounts:v(1) })],
  /* unit economics */
  ['(?:blended )?\\bcac\\b' + SFP_IS + SFP_M, v => ({ stated_cac:v(1) }), /payback|ltv/],
  ['(?:\\bacv|average contract(?: value)?|average deal(?: size)?)' + SFP_IS + SFP_M, v => ({ stated_acv:v(1) })],
  [SFP_M + ' (?:average )?(?:acv\\b|average contract value)', v => ({ stated_acv:v(1) })],
  ['ltv ?(?:\\/|:|to) ?cac(?: ratio)?' + SFP_IS + '«[xn](\\d+)»', v => ({ stated_ltv_cac:v(1) })],
  [SFP_X + ' ltv ?(?:\\/|:|to) ?cac', v => ({ stated_ltv_cac:v(1) })],
  ['payback(?: period)?' + SFP_IS + SFP_MO, v => ({ stated_cac_payback:v(1) })],
  [SFP_MO + ' (?:cac )?payback', v => ({ stated_cac_payback:v(1) })],
  /* concentration */
  ['(?:top|largest|biggest) (?:customer|client|account)(?! s?hare of)[^«]{0,18}' + SFP_P, v => ({ top1_pct:v(1) })],
  ['top (?:five|5|«n\\d+»)(?: customers| clients| accounts)?[^«]{0,14}' + SFP_P, (v, g, x) => x.topN(5) ? { top5_pct:v(1) } : x.topN(10) ? { top10_pct:v(1) } : {}],
  ['top (?:ten)(?: customers| clients| accounts)?[^«]{0,14}' + SFP_P, v => ({ top10_pct:v(1) })],
  /* sales */
  [SFP_D + '[- ]?(?:days?)?[- ]?(?:average|median|avg)? ?(?:sales|deal|closing) cycle', v => ({ sales_cycle:v(1) })],
  ['(?:sales|deal) cycle' + SFP_IS + '«d(\\d+)»', v => ({ sales_cycle:v(1) })],
  [SFP_P + ' of (?:our )?(?:reps|aes|sales reps|account executives) (?:are |is )?(?:at|above|hit|hitting|on|over)', v => ({ quota_attainment:v(1) })],
  [SFP_P + ' win rate(?! (?:against|vs|versus))', v => ({ win_rate:v(1) })],
  /* product-market fit */
  [SFP_P + '[^«]{0,40}very disappointed', v => ({ pmf_very_disappointed:v(1) })],
  /* the round. "We raised" is the past, "we are raising" is the ask; $20M post is the pre-money plus the round */
  ['(?:previously|already|have|has|to date we|we|company) (?:previously |already )?raised(?: a total of)? ' + SFP_M, v => ({ total_raised:v(1) })],
  ['raised ' + SFP_M + ' (?:to date|so far|in total|from)', v => ({ total_raised:v(1) })],
  ['(?:we are |we re |now |currently )?(?:raising|seeking|looking (?:to raise|for)|the ask|to raise|round size|round)(?: an?| of| up to| is|:)* ' + SFP_M, v => ({ round_size:v(1) }), /raised «|last round|previous round|prior round|runway/],
  [SFP_M + ' (?:pre-?seed|seed|series [a-e]|round|raise)\\b', v => ({ round_size:v(1) }), /raised|previous|prior|last (?:round|year)|in 20\d\d|led by|closed/],
  [SFP_M + ' (?:fully[- ]diluted )?pre(?:-| )?(?:money)?\\b(?! ?-?seed)', v => ({ round_pre_money:v(1) }), /last round|previous|prior round|raised/],
  ['pre-?money(?: valuation)?' + SFP_IS + SFP_M, v => ({ round_pre_money:v(1) }), /last round|previous|prior round/],
  [SFP_M + ' (?:fully[- ]diluted )?post(?:-| )?(?:money)?\\b', (v, g, x) => ({ _post:v(1) }), /last round|previous|prior round|raised|safe|cap\b/],
].map(([re, read, veto, mode]) => ({ re:new RegExp('(?:^|[^a-z])' + re, 'i'), read, veto, mode }));
/* term sheets: short labels that only mean this in a term sheet */
const SFP_TERMS = [
  ['^(?:aggregate |total )?(?:amount|investment|investment amount|financing amount|offering amount|aggregate proceeds|proceeds|new money)(?: of (?:financing|the round))?[ :=]*' + SFP_M, v => ({ round_size:v(1) })],
  ['(?:option|equity|employee) pool[^«]{0,40}' + SFP_P, v => ({ pool_target_post:v(1) }), /granted|existing|current/],
].map(([re, read, veto]) => ({ re:new RegExp(re, 'i'), read, veto }));
/* whose figure is it: a line about a named third party, or under a "Competition" title, says nothing about this company */
const SFP_THIRD = /competit|alternatives?\b|incumbent|landscape|comparables?|concurren|wettbewerb|competidor|benchmarks?|case stud/i;
const SFP_SUBJ = /^((?:[A-Z][\w&.'’-]+)(?: [A-Z][\w&.'’-]+){0,3}) (?:has|have|had|raised|generates?|reports?|claims?|makes?|does|recently|is at|sits at|grew)\b/;
const SFP_OWN = /^(we|our|previously|already|recently|together|founders?|investors?|customers?|revenue|sales|growth|cash|both|each|everyone|usage|retention|margins?|the company|the team|the business|i|it|this|today|now|nous|notre|q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
/* a plan, not today: "we will hire 40", "2027 target", "on track for" */
const SFP_FUTURE = /\b(will|we ll|plans? to|planning|aims? to|goal|goals|target(?!ed? (?:accounts|market)| \d|s? )|targets?:|on track (?:to|for)|path to|expect(?:s|ed|ing)?|forecast|projected|by (?:end of|eoy|q[1-4]|20\d\d)|next (?:year|quarter|12|18)|hope to|roadmap|milestones?|(?:this|the round|round|raise|which) (?:funds|gives us|gets us|buys)|(?:gets?|takes?|bring[s]?) us to|funds us|enough to)\b/i;
function sfpTemplate(text, locale) {
  /* "from 12 to 19" is two figures, before and now, not a range */
  const nums = sfNumbers(text, { locale }).flatMap(n => {
    if (!n.range || !/\bfrom\s*$/i.test(text.slice(0, n.start) + (/^\s*/.exec(n.raw) || [''])[0])) return [n];
    const sep = /\s?to\s?/.exec(text.slice(n.start, n.end)); if (!sep) return [n];
    const cut = n.start + sep.index;
    return [Object.assign({}, n, { value:n.range[0], range:null, end:cut, raw:text.slice(n.start, cut).trim() }), Object.assign({}, n, { value:n.range[1], range:null, start:cut + sep[0].length, raw:text.slice(cut + sep[0].length, n.end).trim() })];
  }), src = sfBlankDates(text); let out = '', at = 0;
  nums.forEach((n, i) => {
    const t = n.unit === '$' ? '$' : n.unit === '%' ? '%' : n.unit === 'x' ? 'x' : n.unit === 'months' ? 'm' : n.unit === 'days' ? 'd' : n.unit === 'years' ? 'y' : 'n';
    const rs = n.start + (/^\s*/.exec(text.slice(n.start, n.end))[0].length);
    out += src.slice(at, rs) + `«${t}${i}»`; at = n.end;
    if (/[a-z]/i.test(text[n.end] || '')) out += ' ';
  });
  out += src.slice(at);
  return { nums, t:out.replace(/[’‘]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/'/g, ' ').replace(/[(),;]/g, ' ').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim() };
}
/* the values one line gives, or null; `ctx` = { title, near12, term, own } */
function sfpLine(text, locale, ctx) {
  if (!/\d/.test(text) || text.length > 400) return null;
  const { nums, t } = sfpTemplate(text, locale); if (!nums.length) return null;
  const out = [], claimed = new Set(), done = new Set();
  const third = SFP_THIRD.test(ctx.title || '') || (() => { const m = SFP_SUBJ.exec(text.trim()); return !!m && !SFP_OWN.test(m[1]) && !(ctx.own && ctx.own(m[1])); })();
  const future = SFP_FUTURE.test(t) || SFP_FUTURE.test(ctx.title || '') || /\b20[2-9]\d (?:target|goal|plan)|\bplan\b/i.test(ctx.title || '');
  const x = { near12:!!ctx.near12, year:nums.some(n => n.unit === 'months' && n.value === 12), yearSpan:s => { const m = /«m(\d+)»/.exec(s); return m ? nums[+m[1]].value === 12 : true; },
    topN:n => new RegExp(n === 5 ? 'top (?:five|5)\\b' : 'top (?:ten|10)\\b').test(t) || [...t.matchAll(/top «n(\d+)»/g)].some(m => nums[+m[1]].value === n) };
  for (const r of (ctx.term ? SFP_TERMS : []).concat(SFP_RULES)) {
    const m = r.re.exec(t); if (!m) continue;
    const around = t.slice(Math.max(0, m.index - 26), m.index + m[0].length + 10);
    if (r.veto && r.veto.test(around)) continue;
    const used = []; const v = k => { const n = nums[+m[k]]; used.push(n); return n.range ? n.range[0] : n.value; };
    const vals = r.read(v, m.groups || {}, x);
    if (r.mode === 'claim') { [...m[0].matchAll(/«\D(\d+)»/g)].forEach(a => claimed.add(nums[+a[1]].raw)); continue; }
    const ks = Object.keys(vals); if (!ks.length || used.some(n => n.range && !/runway/.test(ks.join()))) continue;
    if (used.some(n => claimed.has(n.raw)) || ks.every(k => done.has(k))) continue;
    used.forEach(n => claimed.add(n.raw)); ks.forEach(k => done.add(k));
    ks.forEach((k, i) => { const val = Array.isArray(vals[k]) ? vals[k][0] : vals[k], note = Array.isArray(vals[k]) ? vals[k][1] : '';
      const n = used.find(u => (u.range ? u.range[0] : u.value) === val) || used[Math.min(i, used.length - 1)];
      out.push({ field:k, value:val, n, notes:[note, n.range ? `a range (${n.raw}): the low end is used` : ''].filter(Boolean) }); });
  }
  const kinds = {}; nums.forEach(n => { kinds[n.unit || 'n'] = (kinds[n.unit || 'n'] || 0) + 1; });
  return { out, claimed, third, future, kinds };
}
