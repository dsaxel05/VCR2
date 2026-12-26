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
const SFP_THEN = SFP_AGO.replace('|yoy', '');
const SFP_IS = '(?: (?:finished|finishes|came in|comes in|ended|ends|closed|landed|sits|stands|the month|the quarter|the year|just under|just over|is|are|was|of|at|to|now|currently|today|around|about|roughly|just|only|over|under|averages?|averaging|stands at|sits at|hit|reached|crossed|est de|de|a|:|=|-)){0,6}[ :=]*';
/* [rule, reader]. A reader receives v(k) = the figure in capture k and returns { field: value or [value, note] }. */
const SFP_UP = '(?:grew|grown|growing|rose|increased|climbed|jumped|expanded|is up|are up|up|went up)';
const SFP_RULES = [
  /* a span of time is not a runway, and "0 churn" is not an amount */
  ['(?:last|past|trailing|first|next|previous|prior|over|within) ' + SFP_MO, () => ({}), /runway|payback/, 'claim'],
  ['«n\\d+» churn\\b', () => ({}), null, 'claim'],
  /* a year ago, said first: "a year ago we had 35 customers and $1.6M in ARR" */
  ['^(?:' + SFP_THEN + '|«m\\d+» (?:ago|earlier)|this time last year)(?: we (?:had|were at|stood at|counted)| it was| the company had)?[^«]{0,12}' + SFP_N + ' (?:paying )?(?:customers|clients|logos)[^«]{0,12}' + SFP_M + '[^«]{0,6}' + SFP_ARR, (v, g, x) => x.agoYear ? { customers_12mo:v(1), arr_12mo:v(2) } : {}],
  ['^(?:' + SFP_THEN + '|«m\\d+» (?:ago|earlier)|this time last year)(?: our)? ' + SFP_ARR + ' (?:was|stood at) ' + SFP_M, (v, g, x) => x.agoYear ? { arr_12mo:v(1) } : {}, /burn|cash|bank|mrr/],
  ['^(?:' + SFP_THEN + '|«m\\d+» (?:ago|earlier)|this time last year)(?: we (?:had|were at|stood at|counted)| the company had)?[^«]{0,12}' + SFP_N + ' (?:paying )?(?:customers|clients|logos)', (v, g, x) => x.agoYear ? { customers_12mo:v(1) } : {}],
  ['^(?:' + SFP_THEN + '|«m\\d+» (?:ago|earlier)|this time last year)\\b.*', () => ({}), null, 'claim'],
  ['(?:last year|year over year|yoy|in (?:a|one) year).*(?:team|headcount|staff)[^«]{0,16}from ' + SFP_N + ' to ' + SFP_N, v => ({ headcount_now:v(2), headcount_12mo:v(1) })],
  ['(?:last year|in (?:a|one) year).*' + SFP_ARR + '[^«]{0,16}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2), arr_12mo:v(1) })],
  [SFP_MO + ' (?:de )?(?:runway|tresorerie)', v => ({ stated_runway:v(1) }), /leve|levee|raise|round|will|post|gives|funds|apres|extend/],
  /* "passé de 1,2 M€ à 2,6 M€ en un an" */
  [SFP_ARR + '[^«]{0,24}passee? de ' + SFP_M + ' ?a ' + SFP_M + '(?<yr>[^«]{0,10}(?:en un an|en 12 mois|sur un an|sur 12 mois))?', (v, g) => g.yr ? { arr_now:v(2), arr_12mo:v(1) } : { arr_now:v(2) }],
  [SFP_N + ' (?:collaborateurs|collaboratrices|personnes|effectifs)\\b', v => ({ headcount_now:v(1) }), /recrut|embauch|objectif/],
  /* the market sum: "64,000 manufacturers x $30K ACV = $1.9B" */
  [SFP_N + ' [a-z][a-z -]{2,40} ?(?:x|×|\\*|times|at) ' + SFP_M + '[^«=]{0,20}= ' + SFP_M, v => ({ target_accounts:v(1), stated_acv:v(2), stated_tam:v(3) })],
  /* "ARR grew 92% to $11.3M", "headcount grew 20% to 66" */
  [SFP_ARR + ' (?:has |have )?' + SFP_UP + ' (?:by )?' + SFP_P + '[^«]{0,24}\\bto ' + SFP_M, v => ({ stated_growth:v(1), arr_now:v(2) }), /quarter|month/],
  [SFP_ARR + ' (?:has |have )?' + SFP_UP + ' (?:by )?' + SFP_P + '[^«]{0,24}\\bto ' + SFP_M, v => ({ arr_now:v(2) })],
  ['(?:headcount|team|staff)(?: size)? (?:has )?' + SFP_UP + ' (?:by )?' + SFP_P + '[^«]{0,24}\\bto ' + SFP_N, v => ({ headcount_now:v(2) })],
  ['(?:customers?|clients|logos)(?: count| base)? (?:has |have )?' + SFP_UP + ' (?:by )?' + SFP_P + '[^«]{0,24}\\bto ' + SFP_N, v => ({ customers_now:v(2) })],
  ['(?:customers|clients|logos|signed|won)[^.]{0,60}(?:bringing (?:us|the total|our total|the count) to|for a total of|taking us to|we now have|total now) ' + SFP_N, v => ({ customers_now:v(1) }), /people|employees|headcount/],
  /* won and lost over a year */
  [SFP_N + ' (?:paying )?(?:customers?|clients?|logos?|accounts?) (?:have |has )?(?:left|churned|cancell?ed|lost|leaving)', (v, g, x) => x.year ? { logos_lost_l12:v(1) } : {}, /quarter/],
  [SFP_N + ' (?:paying )?(?:customers?|clients?|logos?|accounts?) (?:have |has )?(?:left|churned|cancell?ed|lost|leaving)', () => ({}), null, 'claim'],
  ['(?:lost|losing) (?:only |just )?' + SFP_N + ' (?:customers?|clients?|logos?|accounts?)', (v, g, x) => x.year ? { logos_lost_l12:v(1) } : {}, /quarter/],
  ['(?:signed|won|added|closed|landed) ' + SFP_N + ' (?:new )?(?:customers|clients|logos|accounts)', (v, g, x) => x.year ? { new_customers_l12:v(1) } : {}, /quarter/],
  ['(?:signed|won|added|closed|landed) ' + SFP_N + ' (?:new )?(?:customers|clients|logos|accounts)', () => ({}), null, 'claim'],
  ['(?:spend|spent|spending|invest(?:ed)?) ' + SFP_M + ' ?(?:a|per|\\/|each) ?year on (?:sales|marketing|s&m|go[- ]to[- ]market|gtm)', v => ({ sm_spend_l12:v(1) })],
  /* sales, in sentences */
  ['(?:deals?|sales?|contracts?)[^«]{0,24}(?:closes?|takes?|close|lasts?|signed)(?: in| within| about| around)* «[dn](\\d+)»', v => ({ sales_cycle:v(1) }), /customers|clients|months/],
  ['(?:win|close|convert) (?:about |around |roughly )?' + SFP_N + ' (?:in|of|out of)(?: every)? ' + SFP_N, (v, g, x) => { const a = v(1), b = v(2); return b >= a && b <= 20 ? { [x.h2h ? 'win_rate_vs_primary' : 'win_rate']:[Math.round(a / b * 1000) / 10, 'worked out from "' + a + ' in ' + b + '"'] } : {}; }],
  ['(?:customers|clients|accounts)\\b[^.]{0,30}(?:the )?(?:biggest|largest|top one)(?: one| customer| client)?' + SFP_IS + SFP_P, v => ({ top1_pct:v(1) })],
  ['^(?:sales )?cycle' + SFP_IS + '«[dn](\\d+)»(?: days)?', v => ({ sales_cycle:v(1) }), /month|week/],
  ['^(?:pipeline )?coverage' + SFP_IS + SFP_X, v => ({ pipeline_coverage:v(1) })],
  ['win rate[^«]{0,10}' + SFP_P + '[^«]{0,14}' + SFP_P + ' (?:against|vs|versus) ', v => ({ win_rate:v(1), win_rate_vs_primary:v(2) })],
  [SFP_P + ' of (?:our |the )?(?:arr|revenue|customers|contracts)(?: is| are|) (?:on |under |in )(?:annual|multi[- ]year|yearly|\\d+[- ]year)', v => ({ pct_annual:v(1) })],
  ['(?:services|implementation|non[- ]recurring)(?: revenue| fees)?' + SFP_IS + SFP_P + ' of (?:our |total )?(?:revenue|sales)', v => ({ services_pct:v(1) })],
  [SFP_P + ' of (?:our |the |paid |purchased )?(?:seats|licen[cs]es)(?: are| is)? (?:active|used|in use)', v => ({ seat_util:v(1) })],
  /* market size, in sentences */
  ['(?:an? |the |our )?' + SFP_M + ' (?:[a-z-]+ ){0,2}(?:market|opportunity|industry)\\b', (v, g, x) => v(1) >= 1e8 ? { stated_tam:[v(1), '', 0.9] } : {}, /beachhead|\\bsam\\b|\\bsom\\b|serviceable|obtainable|cap\\b/],
  ['^(?:about |over |around |roughly |some )?' + SFP_N + '\\+? (?!people|users|consumers|employees|patients|customers|clients|offices|countries|pilots|paying|active)[a-z][a-z -]{2,40} (?:in|across) (?:the )?(?:us|usa|u\\.?s\\.?|united states|america|north america|europe|eu|uk|france|germany|world|worldwide|globally)\\b', v => ({ target_accounts:v(1) }), /we (?:have|serve)|live|signed/],
  /* money raised, SAFEs */
  ['(?:total (?:equity )?(?:raised|funding)|raised (?:to date|so far|in total)|funding to date)' + SFP_IS + SFP_M, v => ({ total_raised:v(1) })],
  ['\\bsafes?\\b(?: notes?)?(?: outstanding| total(?:s|ling)?| of| worth| amount(?:ing)?(?: to)?| :|:)* ?' + SFP_M, v => ({ safes_outstanding:v(1) }), /converted|cap of/],
  [SFP_M + ' (?:post[- ]money |pre[- ]money |valuation )?cap\\b', v => ({ safe_cap:v(1) }), /market cap|note/],
  /* recurring revenue, today and a year ago */
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + '[^«]{0,14}(?:up from|from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + SFP_IS + SFP_M + '[^«]{0,24}(?:we were at|was|were|up from|from) ' + SFP_M + '[^«]{0,6}(?:' + SFP_AGO + '|last (?:january|february|march|april|may|june|july|august|september|october|november|december))', v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + SFP_IS + SFP_M + '[^«]{0,14}(?:up from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:v(1), arr_12mo:v(2) })],
  [SFP_ARR + '[^«]{0,12}«[x%]\\d+» (?:in |over |during )?(?:the )?(?:last|past) (?:year|12 months)[^«]{0,12}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2), arr_12mo:v(1) })],
  [SFP_ARR + '[^«]{0,12}(?:«[x%]\\d+»)?[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M + '[^«]{0,24}(?:12 months|twelve months|a year|one year|the (?:last|past) year|yoy|year over year)', v => ({ arr_now:v(2), arr_12mo:v(1) })],
  ['(?:last|past|prior) (?:12 months|«m\\d+»|twelve months|year)[^«]{0,20}' + SFP_ARR + '[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2), arr_12mo:v(1) })],
  [SFP_ARR + '[^«]{0,12}(?:«[x%]\\d+»)?[^«]{0,24}from ' + SFP_M + ' to ' + SFP_M, v => ({ arr_now:v(2) })],
  ['(?:arr|revenue) per (?:customer|client|logo|account)' + SFP_IS + SFP_M, v => ({ stated_acv:v(1) })],
  [SFP_ARR + '[ :=]*' + SFP_M + ' ?(?:→|->|=>|➔|⇒|to) ?' + SFP_M + '(?<yr>[^«]{0,20}(?:«m\\d+»|12 months|a year|yoy|twelve months))?', (v, g, x) => g.yr && x.yearSpan(g.yr) ? { arr_now:v(2), arr_12mo:v(1) } : { arr_now:v(2) }],
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + '\\b(?! (?:from new|net new|target|goal))', v => ({ arr_now:v(1) }), /net new|new logo|added|expansion|churned/],
  [SFP_ARR + SFP_IS + SFP_M, v => ({ arr_now:v(1) }), /net new|new logo|new arr|expansion|churn|contraction|per (?:employee|fte|head|customer|client|logo|account)|opening|ago|last year|prior/],
  /* monthly recurring revenue: twelve months of it is the annual figure */
  ['(?:\\bmrr|monthly recurring revenue)' + SFP_IS + SFP_M + '[^«]{0,24}(?:up from|from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'], arr_12mo:[v(2) * 12, 'monthly recurring revenue × 12'] })],
  ['(?:\\bmrr|monthly recurring revenue)' + SFP_IS + SFP_M, v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|new mrr|→|->/],
  [SFP_M + ' (?:in |of )?(?:mrr\\b|monthly recurring revenue)', v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|added|expansion|churn|contraction/],
  /* growth: "3.2x year over year" is +220% */
  [SFP_X + ' (?:yoy|y\\/y|year[- ](?:over|on)[- ]year|annual growth|(?:growth )?(?:over|in|vs) (?:the )?(?:last|past|prior) (?:year|12 months))', v => ({ stated_growth:[Math.round((v(1) - 1) * 1000) / 10, 'a multiple of last year, shown as a growth rate'] })],
  ['(?:up|grew|grown|growing|increase[d]?) ' + SFP_X + '[^«]{0,14}' + SFP_AGO, v => ({ stated_growth:[Math.round((v(1) - 1) * 1000) / 10, 'a multiple of last year, shown as a growth rate'] }), /customers? |headcount|team|users?|usage|volume/],
  ['(?:up|grew|grown|growing) (?:by )?' + SFP_P + '[^«]{0,14}' + SFP_AGO, v => ({ stated_growth:v(1) }), /customers? |headcount|team|users?|usage|volume|margin|retention|from «/],
  ['[+(]? ?' + SFP_P + ' (?:arr |revenue )?(?:growth )?(?:yoy|y\\/y|year[- ](?:over|on)[- ]year|annual growth|growth yoy)', v => ({ stated_growth:v(1) }), /headcount|team|market|customers? grew/],
  [SFP_P + ' (?:mom|m\\/m|month[- ](?:over|on)[- ]month|per month|a month|monthly(?! (?:burn|net|gross|cash|revenue|recurring|spend|costs?)))', () => ({}), null, 'claim'],
  /* retention */
  [SFP_P + ' (?:nrr|ndr|net (?:revenue |dollar |logo )?retention)', v => ({ stated_nrr:v(1) })],
  ['(?:nrr|ndr|net (?:revenue |dollar )?retention)' + SFP_IS + SFP_P, v => ({ stated_nrr:v(1) })],
  [SFP_P + ' (?:grr|gdr|gross (?:revenue |dollar )?retention)', v => ({ stated_grr:v(1) })],
  ['(?:grr|gdr|gross (?:revenue |dollar )?retention)' + SFP_IS + SFP_P, v => ({ stated_grr:v(1) })],
  /* margin */
  ['gross margins?[^«]{0,30}from ' + SFP_P + ' to ' + SFP_P + '(?<yr>[^«]{0,24}(?:12 months|«m\\d+»|twelve months|a year|yoy|the (?:last|past) year))?', (v, g, x) => g.yr && x.yearSpan(g.yr) ? { gross_margin:v(2), gm_12mo:v(1) } : { gross_margin:v(2) }],
  ['(?:gross margins?|\\bgm\\b)' + SFP_IS + SFP_P + '[^«]{0,20}(?:was|from|vs|versus|against|compared (?:to|with)) ' + SFP_P + '[^«]{0,6}' + SFP_AGO, v => ({ gross_margin:v(1), gm_12mo:v(2) })],
  ['(?:gross margins?|\\bgm\\b)' + SFP_IS + SFP_P, v => ({ gross_margin:v(1) }), /ago|last year|prior/],
  [SFP_P + ' (?:gross margins?|gm)\\b', v => ({ gross_margin:v(1) }), /ago|last year|prior/],
  ['inference(?: and [a-z ]{0,14})?(?: costs?| spend)?' + SFP_IS + SFP_P + ' of (?:revenue|arr|sales)', v => ({ inference_pct:v(1) })],
  ['(?:inference|gpu|model|compute|llm|token)s?\\b[^«]{0,30}' + SFP_P + ' of (?:revenue|arr|sales)', v => ({ inference_pct:v(1) })],
  ['(?:seats?|licen[cs]es?)(?: usage| utili[sz]ation| used| active(?:ly used)?| activation)' + SFP_IS + SFP_P, v => ({ seat_util:v(1) })],
  /* cash, burn, runway */
  ['(?:spend|spending|use|burn|lose|losing)[^«]{0,16}' + SFP_M + ' net(?: (?:each|per|a|every) month)?', v => ({ net_burn:v(1) }), /quarter|year|gross/],
  ['(?:debt|loan|facility|credit line)[^.]*' + SFP_M + ' (?:is |still |currently )?outstanding', v => ({ debt_outstanding:v(1) })],
  [SFP_M + ' (?:(?:is )?(?:still )?left )?(?:in (?:the )?(?:bank|cash)|cash (?:in|at) (?:the )?bank|of cash|in our account|en banque|de tresorerie|en caisse)', v => ({ cash_on_hand:v(1) }), /raised|raise|target/],
  [SFP_M + ' (?:left|remaining|available)\\b', v => ({ cash_on_hand:v(1) }), /raise|round|to (?:close|allocate|sign)|debt|facility|pipeline/],
  ['(?:cash|bank|left|burn|spend)[^.]{0,40}(?:gives? us|giving us|leaves? us(?: with)?|lasts?(?: us)?|enough for|good for)[^«]{0,14}' + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|target|extend/],
  ['cash(?: in (?:the )?bank| balance| on hand| position)?' + SFP_IS + SFP_M, v => ({ cash_on_hand:v(1) }), /burn|flow|restricted|target|raise/],
  ['(?:net )?(?:monthly )?(?:cash )?burn(?:ed|ing| rate)?' + SFP_IS + SFP_M + '(?! (?:per|a|\\/) ?(?:quarter|year|q\\b))', v => ({ net_burn:v(1) }), /gross|multiple|quarter|to (?:gain|add|get)/],
  [SFP_M + '(?: ?(?:\\/|per|a) ?(?:mo|month|mois))? (?:of )?(?:net |monthly )*burn\\b', v => ({ net_burn:v(1) }), /gross|multiple|quarter/],
  [SFP_MO + ' (?:of )?(?:cash )?(?:runway|de tr[eé]sorerie)', v => ({ stated_runway:v(1) }), /raise|round|will|post|gives|funds|ask|new|fund (?:us|the)|extend|to reach/],
  ['runway[ ?:]*(?:is |of |about |around |roughly )*' + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|after|target|extend/],
  [SFP_MO + ' (?:at|with) (?:the )?current burn', v => ({ stated_runway:v(1) })],
  ['(?:bank|cash|balance|burn)\\b.*burn\\b[^«]{0,30}' + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|target|extend|payback/],
  ['(?:at |with )?(?:the )?current burn[^«]{0,10}' + SFP_M, v => ({ net_burn:v(1) }), /gross/],
  ['runway' + SFP_IS + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|will|post|after|target|extend/],
  /* customers and team */
  [SFP_N + '\\+? (?:(?:paying|active|live|enterprise|b2b|paid|current|business|happy|total)[ -])*(?:customers|clients|logos|paying (?:teams|companies|users|organi[sz]ations|accounts))(?: payants)?(?! (?:expanded|churned|lost|left|in (?:our )?pipeline|interviews|calls))', v => ({ customers_now:v(1) }), /new customers|largest|biggest|top «|of our|target|pilot|added|signed|won|lost|ago|last year|goal/],
  [SFP_N + ' (?:paying|paid) [a-z-]{3,20}s\\b', v => ({ customers_now:v(1) }), /new |lost|ago|target|users|seats|pilot|added/],
  ['(?:paying|active) (?:customers|clients|teams|companies|organi[sz]ations|accounts)' + SFP_IS + SFP_N, v => ({ customers_now:v(1) }), /new|lost|ago|target/],
  ['(?:customers|clients|logos)[ :=]*' + SFP_N + ' ?(?:→|->|=>|➔|⇒|to) ?' + SFP_N, (v, g, x) => x.near12 ? { customers_now:v(2), customers_12mo:v(1) } : { customers_now:v(2) }],
  [SFP_N + ' (?:full[- ]time )?(?:people|employees|ftes?|full[- ]time|team ?members|staff|salari[eé]s)', v => ({ headcount_now:v(1) }), /hire|hiring|will|add|new|target|ago|last year|per |disappointed|surveyed|market|waitlist/],
  [SFP_N + ' (?:software |ml |ai )?engineers', v => ({ headcount_eng:v(1) }), /hire|hiring|will|add|left|departed|target/],
  ['(?:founders?|we)\\b[^.]{0,60}together[^«]{0,14}«[yn](\\d+)»', v => ({ founders_years_together:v(1) }), /customers|clients/],
  ['(?:founders?|we)\\b[^«]{0,40}«y(\\d+)» (?:years )?(?:working |building |of working )?together', v => ({ founders_years_together:v(1) })],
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
  ['(?:there are|there re|there s|we count|market of|universe of) (?:about |over |around |more than |roughly |some )?' + SFP_N + '\\+? (?!people|users|consumers|employees|patients|developers|«)[a-z][a-z -]{2,40}(?: in | across | world| global|$)', v => ({ target_accounts:v(1) }), /customers|on our|waitlist|team/],
  /* unit economics */
  [SFP_M + ' to (?:win|acquire|land|sign|close|get) (?:a |an |each |one |every )(?:new |paying )?(?:customer|client|logo|account)', v => ({ stated_cac:v(1) })],
  ['(?:pays?|paying|spends?|worth)(?: us)?(?: about| around| roughly| on average)? ' + SFP_M + ' ?(?:a|per|\\/|each|every) ?(?:year|yr|annum)', v => ({ stated_acv:v(1) }), /employee|salary|rent|we pay|we spend|we invest|marketing/],
  ['(?:earn|pay|make|get|recover|win)[a-z]*(?: it| that| this| the cac| cac| the cost)?(?: back)? (?:in|within|after) ' + SFP_MO, v => ({ stated_cac_payback:v(1) }), /runway|raise|cycle/],
  ['(?:\\bltv|lifetime value)' + SFP_IS + SFP_X + ' (?:the |our |of )?cac', v => ({ stated_ltv_cac:v(1) })],
  ['(?:blended )?\\bcac\\b' + SFP_IS + SFP_M, v => ({ stated_cac:v(1) }), /payback|ltv/],
  ['(?:\\bacv|average contract(?: value)?|average deal(?: size)?)' + SFP_IS + SFP_M, v => ({ stated_acv:v(1) })],
  [SFP_M + ' (?:average )?(?:acv\\b|average contract value)', v => ({ stated_acv:v(1) })],
  ['ltv ?(?:\\/|:|to) ?cac(?: ratio)?' + SFP_IS + '«[xn](\\d+)»', v => ({ stated_ltv_cac:v(1) })],
  [SFP_X + ' ltv ?(?:\\/|:|to) ?cac', v => ({ stated_ltv_cac:v(1) })],
  ['payback(?: period)?' + SFP_IS + SFP_MO, v => ({ stated_cac_payback:v(1) })],
  [SFP_MO + ' (?:cac )?payback', v => ({ stated_cac_payback:v(1) })],
  /* concentration */
  ['(?:top|largest|biggest) (?:customer|client|account)(?! s?hare of)[^«]{0,18}' + SFP_P, v => ({ top1_pct:v(1) })],
  ['(?:five|5|«n(?:\\d+)») (?:largest|biggest)(?: customers| clients| accounts)?[^«]{0,16}' + SFP_P, (v, g, x) => x.five ? { top5_pct:v(1) } : {}],
  ['top (?:five|5|«n\\d+»)(?: customers| clients| accounts)?[^«]{0,14}' + SFP_P, (v, g, x) => x.topN(5) ? { top5_pct:v(1) } : x.topN(10) ? { top10_pct:v(1) } : {}],
  ['top (?:ten)(?: customers| clients| accounts)?[^«]{0,30}' + SFP_P, v => ({ top10_pct:v(1) })],
  /* sales */
  [SFP_D + '[- ]?(?:days?)?[- ]?(?:average|median|avg)? ?(?:sales|deal|closing) cycle', v => ({ sales_cycle:v(1) })],
  ['(?:sales|deal) cycle' + SFP_IS + '«d(\\d+)»', v => ({ sales_cycle:v(1) })],
  [SFP_P + ' of (?:our )?(?:reps|aes|sales reps|account executives) (?:are |is )?(?:at|above|hit|hitting|on|over)', v => ({ quota_attainment:v(1) })],
  [SFP_P + ' of (?:our )?(?:head[- ]to[- ]head|competitive|contested) (?:deals|evaluations|opportunities|bake-?offs)', v => ({ win_rate_vs_primary:v(1) })],
  [SFP_P + ' win rate(?! (?:against|vs|versus))', v => ({ win_rate:v(1) })],
  /* product-market fit */
  [SFP_P + '[^«]{0,40}very disappointed', v => ({ pmf_very_disappointed:v(1) })],
  /* the round. "We raised" is the past, "we are raising" is the ask; $20M post is the pre-money plus the round */
  ['(?:previously|already|have|has|to date we|we|company) (?:previously |already )?raised(?: a total of)? ' + SFP_M, v => ({ total_raised:v(1) })],
  ['raised ' + SFP_M + ' (?:to date|so far|in total|from)', v => ({ total_raised:v(1) })],
  ['(?:we are |we re |now |currently )?(?:raising|seeking|looking (?:to raise|for)|the ask|to raise|round size|round)(?: an?| of| up to| is|:)* ' + SFP_M, v => ({ round_size:v(1) }), /raised «|last round|previous round|prior round|runway/],
  ['^(?:our |the )?(?:pre-?seed|seed|series [a-e])(?: round)?(?: size| amount)?[ :=]+' + SFP_M, v => ({ round_size:v(1) }), /raised|closed|previous|prior|led by|pre-?money|post/],
  [SFP_M + ' (?:pre-?seed|seed|series [a-e]|round|raise)\\b', v => ({ round_size:v(1) }), /raised|previous|prior|last (?:round|year)|in 20\d\d|led by|closed/],
  [SFP_M + ' (?:fully[- ]diluted )?pre(?:-| )?(?:money)?\\b(?! ?-?seed)', v => ({ round_pre_money:v(1) }), /last round|previous|prior round|raised/],
  ['pre-?money(?: valuation)?' + SFP_IS + SFP_M, v => ({ round_pre_money:v(1) }), /last round|previous|prior round/],
  [SFP_M + ' (?:fully[- ]diluted )?post(?:-| )?(?:money)?\\b', (v, g, x) => ({ _post:v(1) }), /last round|previous|prior round|raised|safe|cap\b/],
].map(([re, read, veto, mode]) => ({ re:new RegExp('(?:^|[^a-z])' + re, 'i'), read, veto, mode }));
const SFP_ASK = /^(?:the |our )?(?:ask|round|raise|fundrais\w*|what we need|use of (?:funds|proceeds)|financing|investment ask)\b/i;
/* term sheets: short labels that only mean this in a term sheet */
const SFP_TERMS = [
  ['^(?:aggregate |total )?(?:amount|investment|investment amount|financing amount|offering amount|aggregate proceeds|proceeds|new money)(?: of (?:financing|the round))?[ :=]*' + SFP_M, v => ({ round_size:v(1) })],
  ['(?:option|equity|employee) pool[^«]{0,40}' + SFP_P, v => ({ pool_target_post:v(1) }), /granted|existing|current/],
].map(([re, read, veto]) => ({ re:new RegExp(re, 'i'), read, veto }));
/* whose figure is it: a line about a named third party, or under a "Competition" title, says nothing about this company */
const SFP_THIRD = /competit|alternatives?\b|incumbent|landscape|comparables?|concurren|wettbewerb|competidor|benchmarks?|case stud/i;
const SFP_SUBJ = /^((?:[A-Z][\w&.'’-]+)(?: [A-Z][\w&.'’-]+){0,3}) (?:has|have|had|raised|generates?|reports?|claims?|makes?|does|recently|is at|sits at|grew)\b/;
const SFP_OWN = /^(we|our|total|equity|capital|funds?|debt|net|gross|average|avg|top|new|arr|mrr|runway|headcount|engineering|series|seed|blended|annual|monthly|previously|already|recently|together|founders?|investors?|customers?|revenue|sales|growth|cash|both|each|everyone|usage|retention|margins?|the company|the team|the business|i|it|this|today|now|nous|notre|q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
/* a plan, not today: "we will hire 40", "2027 target", "on track for" */
const SFP_FUTURE = /\b(will|we ll|plans? to|planning|aims? to|goal|goals|target(?!ed? (?:accounts|market)| \d|s? )|targets?:|on track (?:to|for)|path to|expect(?:s|ed|ing)?|forecast|projected|by (?:end of|eoy|q[1-4]|20\d\d)|next (?:year|quarter|12|18)|hope to|roadmap|milestones?|(?:this round|the round|round|raise|this|which) (?:funds|gets us|buys)|(?:round|raise|this) gives us|(?:gets?|takes?|bring[s]?) us to|funds us|enough to)\b/i;
const SFP_WORDS = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, fifteen:15, eighteen:18, twenty:20, 'twenty-four':24, thirty:30 };
const SFP_WORDRE = /\b(twenty-four|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty|thirty)(?= (?:technical |full-time |more |paying )?(?:co-?founders|founders|years|months|people|employees|engineers|customers|clients)\b)/gi;
const SFP_MONTHS = '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)';
const SFP_YM = new RegExp('\\b' + SFP_MONTHS + '\\.?,? (20\\d\\d)\\b', 'gi');
const sfpYm = d => { const m = d.slice(0, 3).toLowerCase(), i = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m) / 3; return +d.slice(-4) * 12 + i; };
/* two months named exactly a year apart in one block: the older one is "a year ago" */
function sfpYearAgo(text) {
  const ds = text.match(SFP_YM); if (!ds || ds.length < 2) return text;
  const top = Math.max(...ds.map(sfpYm));
  return text.replace(SFP_YM, d => sfpYm(d) === top - 12 ? 'a year ago' : d);
}
const SFP_DATED = new RegExp('(?:\\b' + SFP_MONTHS + '\\.?,? 20\\d\\d\\b|\\bq[1-4][ -]?(?:20\\d\\d|\'\\d\\d)\\b)', 'gi');
/* the one date a short line is about, as a month number, or null */
function sfpWhen(text) {
  const ds = text.match(SFP_DATED); if (!ds || ds.length !== 1) return null; const d = ds[0];
  return /^q/i.test(d) ? (2000 + +d.slice(-2)) * 12 + (+d[1]) * 3 - 1 : sfpYm(d);
}
const sfpWords = t => t.replace(SFP_WORDRE, w => SFP_WORDS[w.toLowerCase()]);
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
  return { nums, t:out.replace(/[’‘]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/'/g, ' ').replace(/[(),;]/g, ' ').replace(/\*\*|__/g, '')
    .replace(new RegExp('\\b(?:last|this time last) ' + SFP_MONTHS + '\\b(?! «)', 'g'), 'a year ago').replace(new RegExp('\\b(?:in |for |at the end of |end of )?(?!may\\b)' + SFP_MONTHS + '\\b', 'g'), ' ').replace(/\s+/g, ' ').trim() };
}
/* the values one line gives, or null; `ctx` = { title, near12, term, own } */
function sfpLine(text, locale, ctx) {
  if (!/\d/.test(text) || text.length > 400) return null;
  const { nums, t } = sfpTemplate(text, locale); if (!nums.length) return null;
  const out = [], claimed = new Set(), done = new Set(), plan = new Set();
  /* "Unlike Brightdock, which has 900 customers, we …": those figures are the other company's */
  const other = /\b(?:unlike|compared (?:to|with)|versus|whereas|while) (?!last|a year|«|the (?:prior|previous|same)|our|we\b)[a-z][^«]{0,40}(?:«.*?)(?= (?:we|our|us)\b|$)/.exec(t);
  if (other && /^unlike|which|competitor|has|have|burns|raised/.test(other[0])) [...other[0].matchAll(/«\D(\d+)»/g)].forEach(a => { claimed.add(nums[+a[1]].raw); });
  const goal = /\b(?:to (?:reach|get to|hit|achieve|grow to|take us)|gets? us to|takes? us to|until we|unlocks?|milestones?)\b/.exec(t);
  if (goal) [...t.slice(goal.index).matchAll(/«\D(\d+)»/g)].forEach(a => plan.add(nums[+a[1]].raw));
  const third = SFP_THIRD.test(ctx.title || '') || (() => { const m = SFP_SUBJ.exec(text.trim()); return !!m && !SFP_OWN.test(m[1]) && !(ctx.own && ctx.own(m[1])); })();
  const future = SFP_FUTURE.test(t) || SFP_FUTURE.test(ctx.title || '') || /\b20[2-9]\d (?:target|goal|plan)|\bplan\b/i.test(ctx.title || '');
  const x = { arr:!!ctx.arr, five:/(?:five|5) (?:largest|biggest)/i.test(text), agoYear:!/«m\d+» (?:ago|earlier)/.test(t) || nums.some(n => n.unit === 'months' && n.value === 12) || /\b12 months? (?:ago|earlier)/i.test(text), near12:!!ctx.near12, h2h:/head[- ]to[- ]head|competitive|against/.test(t), year:nums.some(n => n.unit === 'months' && n.value === 12), yearSpan:s => { const m = /«m(\d+)»/.exec(s); return m ? nums[+m[1]].value === 12 : true; },
    topN:n => new RegExp(n === 5 ? 'top (?:five|5)\\b' : 'top (?:ten|10)\\b').test(t) || [...t.matchAll(/top «n(\d+)»/g)].some(m => nums[+m[1]].value === n) };
  /* a second reading, once the rules that need both figures have run: "went from 18 months to 10 months" is 10 months */
  const t2 = t.replace(/(?:(?:went|moved|improved|fell|dropped|grew|rose|climbed|came down|down|up|is down|is up|increased|decreased|shortened|cut) )?from «(\D)(\d+)» to «\1(\d+)»/g, (m, k, a, b) => `«${k}${b}»`);
  const first = (ctx.term ? SFP_TERMS : []).concat(SFP_RULES), passes = first.map(r => [r, t]).concat(t2 !== t ? first.map(r => [r, t2]) : []);
  for (const [r, t] of passes) {
    const m = r.re.exec(t); if (!m) continue;
    const around = t.slice(Math.max(0, m.index - 26), m.index + m[0].length + 10);
    if (r.veto && r.veto.test(around)) continue;
    const used = []; const v = k => { const n = nums[+m[k]]; used.push(n); return n.range ? n.range[0] : n.value; };
    const vals = r.read(v, m.groups || {}, x);
    if (r.mode === 'claim') { [...m[0].matchAll(/«\D(\d+)»/g)].forEach(a => claimed.add(nums[+a[1]].raw)); continue; }
    const ks = Object.keys(vals); if (!ks.length || used.some(n => n.range && !/runway/.test(ks.join()))) continue;
    if (ks.includes('stated_runway') && SFP_ASK.test(ctx.title || '')) { used.forEach(n => plan.add(n.raw)); continue; }
    if (used.some(n => plan.has(n.raw)) && !ks.some(k => /^round_/.test(k))) continue;
    if (used.some(n => claimed.has(n.raw)) || ks.every(k => done.has(k))) continue;
    used.forEach(n => claimed.add(n.raw)); ks.forEach(k => done.add(k));
    ks.forEach((k, i) => { const val = Array.isArray(vals[k]) ? vals[k][0] : vals[k], note = Array.isArray(vals[k]) ? vals[k][1] : '';
      const n = used.find(u => (u.range ? u.range[0] : u.value) === val) || used[Math.min(i, used.length - 1)];
      out.push({ field:k, value:val, n, label:Array.isArray(vals[k]) && vals[k][2], notes:[note, n.range ? `a range (${n.raw}): the low end is used` : ''].filter(Boolean) }); });
  }
  const kinds = {}; nums.forEach(n => { kinds[n.unit || 'n'] = (kinds[n.unit || 'n'] || 0) + 1; });
  /* "Today: $7.7M" in a paragraph about ARR; "New: $2.6M" in an ARR bridge */
  const lead = /^(?:today|now|currently|right now|as of today|we (?:closed|ended|finished)(?: the)?(?: month| quarter| year)?(?: at| with)?)[ :]+(?:we are at )?«\$(\d+)»/.exec(t);
  if (lead && ctx.arr && !done.has('arr_now') && !claimed.has(nums[+lead[1]].raw)) { const n = nums[+lead[1]]; claimed.add(n.raw); out.push({ field:'arr_now', value:n.value, n, notes:[] }); }
  /* "Today we have 81 and $4.4M", after a sentence that named customers and ARR */
  const duo = ctx.arr && ctx.cust && /^(?:today|now)[^«]{0,14}«n(\d+)» and «\$(\d+)»$/.exec(t.replace(/[ .]+$/, ''));
  if (duo) [['customers_now', duo[1]], ['arr_now', duo[2]]].forEach(([k, i]) => { const n = nums[+i]; claimed.add(n.raw); out.push({ field:k, value:n.value, n, notes:[] }); });
  const nw = /\barr (?:bridge|waterfall|movements?|roll-?forward)/i.test(ctx.title || '') && /^(?:\+ ?)?new(?: logos?| business| customers?| arr)?[ :]+[+]?«\$(\d+)»/.exec(t);
  if (nw && !done.has('new_arr_l12')) { const n = nums[+nw[1]]; claimed.add(n.raw); out.push({ field:'new_arr_l12', value:n.value, n, notes:[] }); }
  /* under "The ask" or "What we need", a line that opens with an amount is the round */
  if (SFP_ASK.test(ctx.title || '') && !done.has('round_size')) { const m = /^(?:we need |we are asking for )?«\$(\d+)»(?! (?:pre|post|arr|for |on |in ))/.exec(t); if (m && !claimed.has(nums[+m[1]].raw)) { const n = nums[+m[1]]; claimed.add(n.raw); out.push({ field:'round_size', value:n.value, n, notes:[] }); } }
  return { out, claimed, third, future, kinds, plan };
}
