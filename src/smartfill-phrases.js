/* ═══════════════════════════════════════════════════════════════
   SMART FILL: FOUNDER PHRASING. Decks and updates are written in short lines ("$3.1M ARR, up from $1.2M a year ago",
   "raising $5M at $20M post", "MRR: $92k"), not in labelled tables. Each line is turned into a template where every figure
   becomes a typed slot («$0» money, «%1» percent, «x2» multiple, «m3» months, «d4» days, «n5» count), and a short list of
   rules reads the template. A figure a rule has read belongs to that field: the general label matching never gives it to another.
   Rules only, no AI; the same line always gives the same values.
   ═══════════════════════════════════════════════════════════════ */
const SFP_M = '«[$n](\\d+)»(?! (?:customers|clients|logos|accounts|people|employees|users|salaries)\\b)', SFP_P = '«%(\\d+)»', SFP_X = '«x(\\d+)»', SFP_N = '«n(\\d+)»', SFP_MO = '«m(\\d+)»', SFP_D = '«[dn](\\d+)»';
const SFP_ARR = '(?:arr|annual recurring revenue|annuali[sz]ed (?:recurring )?revenue|(?:annual |revenue )?run[- ]?rate)';
const SFP_AGO = '(?:(?:a|one|1) year (?:ago|earlier|prior)|12 months (?:ago|earlier)|twelve months ago|last year|(?:the )?(?:prior|previous) year|(?:il y a|voici) (?:un an|12 mois)|un an (?:plus tot|avant|auparavant)|(?:this|the same) time last year|l (?:an dernier|annee derniere)(?: a la meme date)?|yoy)';
const SFP_THEN = SFP_AGO.replace('|yoy', '');
const SFP_IS = '(?: (?:dipped|slipped|fell|dropped|rose|improved|climbed|increased|unchanged|atteint|s etablit|s eleve|flat|steady|stable|actuel(?:le)?|a ce jour|a fin|fin|au|ressort|reste|reached|finished|finishes|came in|comes in|ended|ends|closed|landed|sits|stands|the month|the quarter|the year|just under|just over|is|are|was|of|at|to|now|currently|today|around|about|roughly|just|only|over|under|averages?|averaging|stands at|sits at|hit|reached|crossed|est de|de|a|:|=|-)){0,6}[ :=]*';
/* [rule, reader]. A reader receives v(k) = the figure in capture k and returns { field: value or [value, note] }. */
const SFP_UP = '(?:grew|grown|growing|rose|increased|climbed|jumped|expanded|is up|are up|up|went up)';
const SFP_Y12 = '(?:(?:the )?(?:last|past|trailing|previous) (?:year|«m\\d+»)|ltm|ttm|(?:en|sur) un an|(?:en|sur|in|over) (?:les |the )?«m\\d+»(?: derniers| glissants)?)';
const SFP_CUST = '(?:customers?|clients?|logos?|accounts?|comptes?)', SFP_STAFF = '(?:people|employees|staff|ftes?|full[- ]time|salaries|personnes|collaborateurs)', SFP_WAS = ' ?(?:up from |down from |from |vs |versus |against |contre |it was |was |were )?';
const SFP_ISFR = /(?:^| )(?:du|des|les|et|nous|on|notre|une|sur|est|pour|clients|salaries|aux?|avec|contre|dont|soit|l|d arr|par (?:mois|an)|en banque|il y a|marge|tresorerie|levee?|levons|tour|mois|ans|equipe|cherche\w*|premiers?)(?: |$)/;   /* words Spanish and Portuguese do not share */
const SFP_MORE = [
  ['we (?:keep|earn|take|charge) ' + SFP_P + ' (?:of|on) (?:every |each |the |all )*(?:sale|volume|order|transaction|gmv|payment)', v => ({ stated_take_rate:v(1) })],
  [SFP_M + ' (?:a year |annualised |annualized )?(?:going|flowing|passing|processed) through', v => ({ volume_now:v(1) }), /month|quarter/],
  ['(?:the largest customer|the largest one)[^«]{0,6}' + SFP_P, v => ({ top1_pct:v(1) }), /sector|supplier|seller/],
  ['top five customers[^«]{0,20}' + SFP_P + '[^«]{0,10}top ten customers[^«]{0,8}' + SFP_P, v => ({ top5_pct:v(1), top10_pct:v(2) })],
  ['top five customers[^«]{0,20}' + SFP_P, v => ({ top5_pct:v(1) })],
  ['top ten customers[^«]{0,20}' + SFP_P, v => ({ top10_pct:v(1) })],
  ['(?:finished with|finished at|how we get to|gets? (?:us )?to|we have) ' + SFP_N + '(?: customers)?(?: today| now)?[ .]*$', (v, g, x) => x.cust || x.custBlock ? { customers_now:v(1) } : {}, /people|staff|team|new/],
  ['signed ' + SFP_N + ' (?:new )?(?:customers )?since[^«]{0,3}lost ' + SFP_N, (v, g, x) => x.since ? { new_customers_l12:v(1), logos_lost_l12:v(2) } : {}],
  ['burn ' + SFP_M + ' net a month', v => ({ net_burn:v(1) })],
  ['(?:losing|lose) ' + SFP_M + ' a month', v => ({ net_burn:v(1) })],
  ['(?:is|=) ' + SFP_MO + '(?= |[ .]*$)', (v, g, x) => x.cashy && /cash|bank|burn/.test(x.t + ' ' + x.plain) ? { stated_runway:v(1) } : {}, /cycle|payback|round|raise|raising|ago|contract|notice|average|since|last/],
  ['(?:cost(?:s| us)?|cac)[^«]{0,24}' + SFP_M + ' to (?:win|sign|acquire|land)', v => ({ stated_cac:v(1) })],
  ['(?:paid back|repaid|get it back|rembourse[es]*|payback)[^«]{0,6}(?:in|after|en)? ?' + SFP_MO, v => ({ stated_cac_payback:v(1) }), /target/],
  ['(?:contracts?|customers?)[^«]{0,14}(?:average|avg|moyen|worth|paying an average of|is)(?: a year)?[^«]{0,14}' + SFP_M + ' ?(?:a year|/ ?year|/ ?yr|per year)', v => ({ stated_acv:v(1) }), /largest|biggest/],
  ['(?:contract|contrat)s? (?:a year )?(?:moyen|average)[ :]+' + SFP_M, v => ({ stated_acv:v(1) })],
  ['we win ' + SFP_P + ' (?:of )?(?:the |our )?(?:qualified )?(?:deals|opportunities)', v => ({ win_rate:v(1) })],
  ['(?:pipeline|coverage)[^«]{0,34}' + '«[xn](\\d+)»' + ' (?:fois|times|what we need|the target|l objectif)', v => ({ pipeline_coverage:v(1) })],
  [SFP_D + ' from first (?:meeting|call|contact) to (?:signature|close|contract)', v => ({ sales_cycle:v(1) })],
  ['raising ' + SFP_IS + '?' + SFP_M + ' (?:on|sur|at) ' + '(?:a |une |the )?(?:valuation |of |pre-money )*' + SFP_M + ' pre', (v, g, x) => x.last ? {} : { round_size:v(1), round_pre_money:v(2) }],
  ['leve ' + SFP_M + ' (?:in |en )?(?:fonds propres|equity)[^«]{0,10}(?:since|depuis)', v => ({ total_raised:v(1) })],
  ['raising (?:is |of )*' + SFP_M, (v, g, x) => x.last ? {} : { round_size:v(1) }, /arr|customers|target/],
  ['valuation (?:of |is )*' + SFP_M + ' pre-money', (v, g, x) => x.last ? { pre_money:v(1) } : { round_pre_money:v(1) }],
  ['(?:propose to|will|agree to) invest ' + SFP_M, v => ({ round_size:v(1) }), /each|tranche/],
  ['post-?money valuation (?:of|is) ' + SFP_M, (v, g, x) => x.last ? {} : { _post:v(1) }, /cap/],
  [SFP_P + ' (?:of )?(?:options|pool)[^«]{0,18}post', v => ({ pool_target_post:v(1) })],
  ['(?:esop|pool)[^«]{0,14}' + SFP_P + '[^«]{0,18}(?:post|after)', v => ({ pool_target_post:v(1) })],
  ['pool[^«]{0,14}(?:about |of )?' + SFP_P + '[ .]*$', (v, g, x) => /unallocated|available|unissued/.test(x.t) ? { option_pool:v(1) } : {}],
  ['participating[^«]{0,12}(?:capped|cap)[^«]{0,6}' + SFP_X, v => ({ new_part_cap:v(1) })],
  ['(?:ils|elles|they|and) (?:sont|are) (?:a|at) ' + SFP_M + ' (?:today|now|aujourd hui)', (v, g, x) => /\barr\b/.test(x.t) ? { arr_now:v(1) } : {}, null, 'today'],
  [SFP_N + ' (?:people )?(?:in |au |aux |on )(?:the )?(?:commerce|commercial|sales)(?: (?:and|et) (?:au )?marketing)?\\b', (v, g, x) => ({ headcount_sales:v(1) }), /hire|recrut|cycle|customers/],
  ['^' + SFP_N + ' (?:today|now),? ' + SFP_N + ' a year ago', (v, g, x) => x.staff ? { headcount_now:v(1), headcount_12mo:v(2) } : x.custBlock ? { customers_now:v(1), customers_12mo:v(2) } : {}],
  ['(?:for|depuis|since) «y(\\d+)»', (v, g, x) => /found|associes|ceo|cto/.test(x.t) && /together|side by side|ensemble/.test(x.t) ? { founders_years_together:v(1) } : {}],
  ['spent ' + SFP_M + ' on (?:sales and marketing|s&m) in q(?<a>[1-4]) and net new arr in q(?<b>[1-4])[^«]{0,50}' + SFP_M, (v, g) => +g.b - +g.a === 1 ? { sm_spend_prior_q:v(1), new_arr_prior_q:v(4) } : {}],
  ['is ' + SFP_M + ' a month', (v, g, x) => /burn/.test(x.t) ? { net_burn:v(1) } : {}, /gross|revenue|mrr/],
  ['(?:equipe|effectifs?|nous sommes) (?:est |sont )?passee?s? de ' + SFP_N + ' a ' + SFP_N + '(?: ' + SFP_STAFF + ')? ' + SFP_Y12, v => ({ headcount_12mo:v(1), headcount_now:v(2) })],
  ['retention brute' + SFP_IS + SFP_P + '[^«]{0,6}nette' + SFP_IS + SFP_P, v => ({ stated_grr:v(1), stated_nrr:v(2) })],
  ['retention nette' + SFP_IS + SFP_P + '[^«]{0,6}brute' + SFP_IS + SFP_P, v => ({ stated_nrr:v(1), stated_grr:v(2) })],
  ['burn multiple' + SFP_IS + '«[xn](\\d+)»', v => ({ stated_burn_multiple:v(1) }), /target|median/],
  ['magic number' + SFP_IS + '«[xn](\\d+)»', v => ({ stated_magic_number:v(1) }), /target|median/],
  ['rule of «n\\d+»(?: score)?' + SFP_IS + '«[n%](\\d+)»', v => ({ stated_rule40:v(1) }), /target|median/],
  [SFP_M + ' (?:of |in )?new[- ](?:logo|customer|business) arr', (v, g, x) => x.year || x.ltm ? { new_arr_l12:v(1) } : {}, /quarter|net new/],
  /* part of a whole: "of our 85 customers, 12 are in healthcare"; "on hardware 22%, on software 81%, blended 58%" */
  ['(?:lost|losing|perdu) ' + SFP_N + ' (?:of|out of|sur) (?:the |our |nos |les )*' + SFP_N + ' ' + SFP_CUST + '[^«]{0,24}' + SFP_THEN, v => ({ logos_lost_l12:v(1), customers_12mo:v(2) })],
  ['(?:lost|losing|perdu) ' + SFP_N + ' (?:of|out of|sur) (?:the |our |nos |les )*' + SFP_N + ' ' + SFP_CUST, (v, g, x) => x.year || x.ltm ? { logos_lost_l12:v(1), customers_now:[v(2), '', 0.8] } : { customers_now:[v(2), '', 0.8] }],
  ['of (?:our|the|its) ' + SFP_N + ' (?:paying |live |active )?' + SFP_CUST, v => ({ customers_now:v(1) }), /signed|won|new|last/],
  ['(?:sur|parmi) (?:nos|les) ' + SFP_N + ' (?:clients|comptes)', v => ({ customers_now:v(1) }), /derniers|perdu/],
  ['top «n(\\d+)» ' + SFP_CUST + '[^«]{0,18}' + SFP_P, v => { const n = v(1), p = v(2); return n === 5 ? { top5_pct:p } : n === 10 ? { top10_pct:p } : n === 1 ? { top1_pct:p } : {}; }],
  ['top «n(\\d+)»', v => [5, 10].includes(v(1)) ? null : {}, null, 'claim'],
  ['(?:need|needs|hiring|hire|looking for|recruiting|cherchons|recrutons|recruter)[^«.]{0,12}' + SFP_N + '(?:[^«.]{0,20} (?:and|et) ' + SFP_N + ')?', () => ({}), null, 'claim'],
  ['(?:pre-?seed|seed|series [a-e]|serie [a-e]) (?:round |raise )?(?:of|de) ' + SFP_M, (v, g, x) => x.last ? {} : { round_size:v(1) }, /raised|leve |previous|dernier|after|following/],
  ['gross margins?[^.]*(?:blended|overall|combined)[^«]{0,8}' + SFP_P, v => ({ gross_margin:v(1) })],
  ['gross margins? (?:on|for|from) (?!the |20|q[1-4])[a-z ]{3,24}' + SFP_IS + SFP_P, () => ({}), null, 'claim'],
  /* left, before the count of the team: "2 engineers left in 12 months" */
  [SFP_N + ' (?:software )?(?:engineers|developers|ingenieurs|developpeurs)[^«]{0,12}(?:left|departed|sont partis|ont quitte|partis)', (v, g, x) => x.year || x.near12 ? { eng_departures_l12:v(1) } : {}, /quarter|trimestre/],
  [SFP_N + ' (?:software )?(?:engineers|developers|ingenieurs|developpeurs)[^«]{0,12}(?:left|departed|sont partis|ont quitte|partis)', () => ({}), null, 'claim'],
  /* a count that belongs to a year ago */
  [SFP_N + ' (?:paying )?' + SFP_CUST + ' ' + SFP_THEN, v => ({ customers_12mo:v(1) })],
  [SFP_N + ' ' + SFP_STAFF + ' ' + SFP_THEN, v => ({ headcount_12mo:v(1) })],
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + ' ' + SFP_THEN, v => ({ arr_12mo:v(1) })],
  /* the customer count rebuilt from a year ago: lost since, signed since, today */
  ['(?:lost|perdu) ' + SFP_N + ' (?:since|depuis)', (v, g, x) => x.since ? { logos_lost_l12:v(1) } : {}],
  ['(?:signed|won|added) ' + SFP_N + ' new(?: ones?)?', (v, g, x) => x.since ? { new_customers_l12:v(1) } : {}],
  [SFP_N + ' (?:signatures?|nouveaux clients|nouvelles signatures)(?: depuis)?', (v, g, x) => x.since ? { new_customers_l12:v(1) } : {}],
  [SFP_N + ' departs?\\b(?! (?:cote|d |dans))', (v, g, x) => x.since ? { logos_lost_l12:v(1) } : {}],
  ['(?:stand at|are at|down to|up to) ' + SFP_N + ' (?:today|now|customers)', (v, g, x) => x.since ? { customers_now:v(1) } : {}, /people|staff|team/],
  ['arr (?:lost|perdu)[^«]{0,34}' + SFP_M, (v, g, x) => x.near12 || x.since ? { churned_arr_l12:v(1) } : {}, /quarter|month|trimestre/],
  /* burn over a quarter, with or without its monthly figure */
  ['(?:burn(?:ed|t)?|spent)[^«]{0,14}' + SFP_M + '[^«]{0,24}(?:«m\\d+»|quarter|q[1-4])[^«]{0,14}' + SFP_M + ' (?:a|per|each) month', v => { v(1); return { net_burn:v(2) }; }, /gross/],
  ['burn(?:ed|t)? ' + SFP_M + ' (?:over|in|during) (?:the )?(?:last |past )?(?:«m\\d+»|quarter|q[1-4]|year|half)', () => ({}), null, 'claim'],
  ['(?:spend|spending|burn|burning) ' + SFP_M + ' (?:a|per|each) month net', v => ({ net_burn:v(1) })],
  ['burn' + SFP_IS + SFP_M + ' net ?(?:/|and|et)? ?' + SFP_M + ' gross', v => ({ net_burn:v(1), gross_burn:v(2) })],
  ['burn' + SFP_IS + SFP_M + ' gross ?(?:/|and|et)? ?' + SFP_M + ' net', v => ({ gross_burn:v(1), net_burn:v(2) })],
  ['(?:tresorerie|cash)(?: disponible)?' + SFP_IS + SFP_M, v => ({ cash_on_hand:v(1) }), /burn|flow|flux|consommation|raise|target|restricted/],
  ['(?:^bank|bank balance|bank:)' + SFP_IS + SFP_M, v => ({ cash_on_hand:v(1) }), /loan|line|debt|credit/],
  [SFP_MO + ' (?:of|de) (?:cash|tresorerie)', v => ({ stated_runway:v(1) }), /raise|round|leve|gives/],
  ['^(?:right now|today|now|currently|aujourd hui) (?:we|nous) (?:have|avons) ' + SFP_MO, (v, g, x) => x.cashy ? { stated_runway:v(1) } : {}],
  /* a loan: what was drawn, or what is left to repay */
  [SFP_M + ' (?:drawn|debloques?|tires?|utilises?)\\b', (v, g, x) => x.debt ? { debt_outstanding:v(1) } : {}],
  ['(?:reste|remaining|still owe)[^«]{0,8}' + SFP_M + ' (?:a rembourser|to repay|outstanding)', v => ({ debt_outstanding:v(1) })],
  [SFP_M + ' (?:[a-z-]+ )?(?:facility|credit line|line of credit|loan|still available|available|accordes?)', (v, g, x) => ({}), null, 'claim'],
  /* recurring revenue of one month */
  ['(?:recurring revenue|revenue recurring|revenus? recurrents?)' + SFP_IS + SFP_M + ' (?:this month|for the month|ce mois|par mois|a month|per month)', v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] })],
  [SFP_ARR + SFP_IS + SFP_M + '[^«]{0,3}\\+ ?' + SFP_M + ' (?:in|over|this|on) (?:the )?quarter', v => ({ arr_now:v(1), new_arr_prior_q:v(2) })],
  ['^(?:we are|we re) (?:now )?at ' + SFP_M + ' and ' + SFP_N + '(?: customers)?(?: today| now)?[ .]*$', (v, g, x) => x.arrBlock && x.custBlock ? { arr_now:v(1), customers_now:v(2) } : {}],
  ['(?:sales and marketing|sales & marketing|s&m)(?: spend| costs?)?' + SFP_IS + SFP_M + ' in q(?<a>[1-4]) and ' + SFP_M + ' in q(?<b>[1-4])', (v, g) => +g.b - +g.a === 1 || (+g.a === 4 && +g.b === 1) ? { sm_spend_prior_q:v(1) } : {}],
  ['gross (?:revenue |dollar )?retention' + SFP_IS + SFP_P + '[^«]{0,6}net' + SFP_IS + SFP_P, v => ({ stated_grr:v(1), stated_nrr:v(2) })],
  ['net (?:revenue |dollar )?retention' + SFP_IS + SFP_P + '[^«]{0,6}gross' + SFP_IS + SFP_P, v => ({ stated_nrr:v(1), stated_grr:v(2) })],
  [SFP_MO + ' (?:of |de )?(?:cac )?payback', v => ({ stated_cac_payback:v(1) }), /target|market|median/],
  ['(?:contrat|panier) moyen[^«]{0,14}' + SFP_M + ' (?:par|/) ?an', v => ({ stated_acv:v(1) })],
  ['(?:pipeline|pipe)[^«]{0,34}cover[^«]{0,24}' + SFP_X, v => ({ pipeline_coverage:v(1) })],
  [SFP_P + ' (?:of|de) (?:new|nouvel?) (?:arr|customers|logos|revenue)[^«]{0,24}paid', v => ({ pct_paid:v(1) })],
  /* team, said other ways */
  [SFP_N + ' (?:of (?:them|whom|which)|are|were)(?: are)? (?:engineers|developers|in engineering)', v => ({ headcount_eng:v(1) })],
  ['(?:dont|including|of which) ' + SFP_N + ' (?:engineers|developers|ingenieurs|developpeurs)', v => ({ headcount_eng:v(1) }), /hire|recrut/],
  [SFP_N + ' (?:of )?us\\b(?: in| on| now|[ .]*$)', v => ({ headcount_now:v(1) }), /customers|clients|join/],
  ['combien etes(?: |-)vous[^«]{0,6}' + SFP_N, v => ({ headcount_now:v(1) })],
  ['equipe (?:technique|tech|produit et tech)(?: compte| est de| de|:)* ' + SFP_N, v => ({ headcount_eng:v(1) })],
  ['equipe (?:commerciale|sales|ventes)[^«]{0,18}' + SFP_N, v => ({ headcount_sales:v(1) })],
  ['sales(?: and marketing| & marketing)?(?: team)?: ' + SFP_N, (v, g, x) => x.staff ? { headcount_sales:v(1) } : {}],
  ['ensemble depuis «y(\\d+)»', v => ({ founders_years_together:v(1) }), /clients/],
  ['(?:fondateur principal|(?:largest|main|lead) founder|principal fondateur)[^«]{0,20}' + SFP_P, v => ({ founder_max_equity:v(1) })],
  /* customers, said other ways */
  [SFP_N + ' [a-z][a-z -]{2,24} (?:use it and pay|pay us|pay for (?:it|the product)|are paying us)', v => ({ customers_now:v(1) }), /people|trial/],
  [SFP_N + ' (?!nuev|nov|nouvel|principa|primer)[a-z]{3,20} (?:clientes|abonnees)\\b', v => ({ customers_now:v(1) }), /perdu|vises/],
  [SFP_P + ' des licences[^«]{0,24}(?:utilisees|actives)', v => ({ seat_util:v(1) })],
  /* marketplaces and payments: now and a year ago */
  ['(?:gmv|gross merchandise value|volume d affaires)[^«]{0,40}?' + SFP_M + SFP_WAS + SFP_M + ' ' + SFP_THEN, v => ({ gmv_now:v(1), gmv_12mo:v(2) })],
  ['(?:processed volume|payment volume|volume processed|\\btpv|volume traite)[^«]{0,40}?' + SFP_M + SFP_WAS + SFP_M + ' ' + SFP_THEN, v => ({ volume_now:v(1), volume_12mo:v(2) })],
  ['(?:repeat|returning|recurrents?|fideles)[^«]{0,16}' + SFP_P + ' (?:of|du|de) (?:gmv|volume)', v => ({ repeat_gmv_pct:v(1) })],
  ['top (?:ten|10|«n(\\d+)») (?:sellers|suppliers|merchants|vendors|vendeurs|fournisseurs)[^«]{0,14}' + SFP_P, (v, g, x) => { const m = /top «n(\d+)»/.exec(x.t); return !m || x.val(m[1]) === 10 ? { top_supplier_pct:v(2) } : {}; }],
  ['top (?:five|5|«n\\d+») (?:sellers|suppliers|merchants|vendors)[^«]{0,14}' + SFP_P, () => ({}), null, 'claim'],
  /* the round */
  [SFP_M + ' (?:at|sur|on)(?: une base (?:de)?| une valorisation de| a| une)* ' + SFP_M + ' pre', (v, g, x) => x.last ? { pre_money:v(2) } : { round_size:v(1), round_pre_money:v(2) }],
  [SFP_M + ' in(?: on| at)? ' + SFP_M + ' post', v => ({ round_size:v(1), _post:v(2) })],
  ['(?:seeks?|on cherche|nous cherchons|we want|we need|notre demande|our ask|tour en cours|montant de l augmentation de capital)' + SFP_IS + SFP_M, (v, g, x) => x.last ? {} : { round_size:v(1) }, /arr|customers|clients/],
  ['clos(?:ed|e)? (?:il y a )?' + SFP_MO + ' ?(?:ago)?', v => ({ months_since_round:v(1) })],
  ['(?:how much have you raised|equity raised|(?:fonds propres )?levee?s? (?:a ce jour|au total|depuis la creation))[^«]{0,28}' + SFP_M, v => ({ total_raised:v(1) }), /objectif|target/],
  ['pool[^«]{0,34}' + SFP_P + ' (?:today|now|currently|aujourd hui)[^«]{0,60}' + SFP_P + ' (?:after|post|apres)', v => ({ option_pool:v(1), pool_target_post:v(2) })],
  ['pool[^«]{0,40}' + SFP_P + ' (?:today|now|currently|aujourd hui)', v => ({ option_pool:v(1) })],
  ['(?:unallocated[^«]{0,14}pool|pool[^«]{0,14}(?:non attribue|unallocated))[^«]{0,8}' + SFP_P + '(?<po>[^«]{0,20}(?:after|post|apres|closing))?', (v, g, x) => g.po || /set at|required/.test(x.t) || x.term ? {} : { option_pool:v(1) }],
  [SFP_X + ' (?:liquidation preference )?non[- ]?particip', (v, g, x) => /holders|existing|outstanding/.test(x.t) ? { liq_pref:v(1) } : x.last ? {} : { new_liq_pref:v(1) }],
  [SFP_M + ' (?:on|in|of|via) (?:post[- ]?money )?safes\\b', v => ({ safes_outstanding:v(1) }), /raising|raise /],
  ['montant souscrit' + SFP_IS + SFP_M, (v, g, x) => x.safe ? { safes_outstanding:v(1) } : x.note ? { notes_principal:v(1) } : {}],
  /* the market, the figure first */
  [SFP_N + ' [a-z][a-z -]{3,40} could (?:buy|use) (?:our|the) (?:product|platform|software)', v => ({ target_accounts:v(1) })],
  ['founders?\\b[^.]{0,40}«y(\\d+)» (?:years )?of experience', v => ({ founder_domain_years:v(1) })],
  [SFP_M + '[ :]+[^«]{0,30}(?:\\btam\\b|marche adressable)', v => ({ stated_tam:v(1) }), /serviceable|\bsam\b/],
  [SFP_N + ' (?:[a-z-]+ ){1,3}cibles?\\b', v => ({ target_accounts:v(1) }), /clients/],
  [SFP_N + ' target (?:accounts|companies|customers|firms)', v => ({ target_accounts:v(1) })],
  /* "we expect $9M in 2027, up from $3.5M today": the figure with "today" is today's, in a sentence about a plan */
  ['(?:from|de|contre|against|vs) ' + SFP_M + ' (?:today|now|currently|aujourd hui)', (v, g, x) => /\barr\b|recurring/.test(x.t) ? { arr_now:v(1) } : {}, null, 'today'],
  ['^(?:and |but |mais |et )?(?:we|nous) (?:are|re|sit|stand|sommes)(?: now| currently| today| ourselves)? (?:at|a) ' + SFP_M + '(?: today| now)?[ .]*$', (v, g, x) => x.arr ? { arr_now:v(1) } : {}],
  ['(?:we are|we re|nous sommes|on est) ' + SFP_N + SFP_WAS + SFP_N + ' ' + SFP_THEN, v => ({ headcount_now:v(1), headcount_12mo:v(2) })],
  ['(?:headcount|team|staff|effectifs?|equipe)' + SFP_IS + SFP_N + '(?: ' + SFP_STAFF + ')?(?: was| were)?' + SFP_WAS + SFP_N + ' ' + SFP_THEN, v => ({ headcount_now:v(1), headcount_12mo:[v(2), '', 0.8] })],
  ['(?:customers?|logos?|clients?|accounts?) (?:churned|lost|perdus)' + SFP_IS + SFP_N + ' ' + SFP_Y12, v => ({ logos_lost_l12:[v(1), '', 0.8] })],
  ['new (?:customers|logos|clients|accounts)(?: won| signed)?' + SFP_IS + SFP_N + ' ' + SFP_Y12, v => ({ new_customers_l12:[v(1), '', 0.8] })],
  ['to (?:win|sign|land|acquire|add) ' + SFP_N + ' (?:new |paying )*' + SFP_CUST, (v, g, x) => x.year ? { new_customers_l12:v(1) } : {}, /quarter|plan|will|aim/],
  [SFP_P + ' (?:is|are|comes from|came from|from|de|en|sont des) (?:professional |one[- ]off )?(?:services|implementation|prestations)\\b', v => ({ services_pct:v(1) })],
  ['(?:de mois )?(?:«m(\\d+)»|«n(\\d+)») devant (?:nous|elle|eux|soi)', (v, g, x) => { const k = /«n\d+» devant/.test(x.t) ? 2 : 1; return k === 2 && !/de mois «n/.test(x.t) ? {} : { stated_runway:v(k) }; }, /leve|tour/],
  ['burn' + SFP_IS + SFP_M + ' gross(?: and)? ' + SFP_M + ' net', v => ({ gross_burn:v(1), net_burn:v(2) })],
  ['burn' + SFP_IS + SFP_M + ' net(?: and)? ' + SFP_M + ' gross', v => ({ net_burn:v(1), gross_burn:v(2) })],
  ['(?:clos(?:ed|ing)|raised)[^«]{0,24}(?:series|seed|round)[^«]{0,6}' + SFP_MO + ' ago', v => ({ months_since_round:v(1) })],
  /* lost, and what is left */
  ['(?:perdu|perd) (?:que |seulement )?' + SFP_N + ' (?:clients?|comptes?)', (v, g, x) => x.year ? { logos_lost_l12:v(1) } : {}, /trimestre/],
  [SFP_N + ' (?:clients?|comptes?|customers?|logos?) ?(?:perdus?|lost|churned)', (v, g, x) => x.year || x.ltm ? { logos_lost_l12:v(1) } : {}, /trimestre|quarter/],
  ['(?:perdu|perd) (?:que |seulement )?' + SFP_N + ' (?:clients?|comptes?)|' + SFP_N + ' (?:clients?|comptes?) ?perdus?', () => ({}), null, 'claim'],
  ['^' + SFP_N + ' lost (?:ltm|ttm|in the last)', v => ({ logos_lost_l12:v(1) })],
  ['^' + SFP_N + ' new (?:logos|customers|clients) (?:ltm|ttm|in the last year)', v => ({ new_customers_l12:v(1) })],
  ['(?:il (?:nous )?en reste|leaves? us (?:with|at)|en compte|en comptons|puts us at|en avons)(?: encore| donc| desormais)? ' + SFP_N, (v, g, x) => x.cust || x.custBlock ? { customers_now:v(1) } : {}],
  /* two figures side by side: now, and a year ago */
  [SFP_N + ' ' + SFP_STAFF + SFP_WAS + SFP_N + ' ' + SFP_THEN, v => ({ headcount_now:v(1), headcount_12mo:v(2) })],
  [SFP_N + ' (?:paying )?' + SFP_CUST + '(?: payants)?' + SFP_WAS + SFP_N + ' ' + SFP_THEN, v => ({ customers_now:v(1), customers_12mo:v(2) })],
  ['(?:gross margins?|marges? brutes?)[^«]{0,24}' + SFP_P + SFP_WAS + SFP_P + ' ' + SFP_THEN, v => ({ gross_margin:v(1), gm_12mo:v(2) })],
  ['marges? brutes?' + SFP_IS + SFP_P, v => ({ gross_margin:v(1) }), /vis(?:e|ons)|objectif/],
  [SFP_X + ' (?:growth in |d )?' + SFP_ARR + ' (?:growth )?(?:in |over )?' + SFP_Y12, (v, g, x) => x.year || !/«m/.test(x.t) ? { stated_growth:[Math.round((v(1) - 1) * 1000) / 10, 'a multiple of last year, shown as a growth rate'] } : {}],
  ['^' + SFP_X + ' (?:in |over )?' + SFP_Y12 + '$', (v, g, x) => x.arr && x.year ? { stated_growth:[Math.round((v(1) - 1) * 1000) / 10, 'a multiple of last year, shown as a growth rate'] } : {}],
  /* customers and team, said other ways */
  ['customer count' + SFP_IS + SFP_N, v => ({ customers_now:v(1) }), /target|goal/],
  ['how many (?:paying )?(?:customers|clients)[^«]{0,24}' + SFP_N, v => ({ customers_now:v(1) })],
  ['combien (?:de clients|avez-vous de clients)[^«]{0,24}' + SFP_N, v => ({ customers_now:v(1) })],
  [SFP_N + ' (?:clients|comptes|abonnes|etablissements|[a-z]{4,20}s) payants?\\b', v => ({ customers_now:v(1) }), /vises|objectif|perdu/],
  ['^paying [a-z-]{3,20}s' + SFP_IS + SFP_N, v => ({ customers_now:v(1) }), /target/],
  [SFP_N + ' of them (?:already |now |do )?(?:pay|are paying|are customers)', v => ({ customers_now:v(1) })],
  ['(?:we are|we re|nous sommes|on est) ' + SFP_N + '(?= (?:now|today|people|aujourd|salaries|personnes|a temps)|[ .]*$|\\. )', v => ({ headcount_now:v(1) }), /\bwill\b|serons/],
  ['engineering(?: team)?(?: stands at| sits at| is at| is|:) ' + SFP_N, v => ({ headcount_eng:v(1) }), /hire|target|will/],
  [SFP_N + ' (?:ingenieurs|developpeurs|(?:personnes |salaries )?(?:en|cote|a la) (?:tech|technique|r&d|ingenierie|produit et tech))\\b', v => ({ headcount_eng:v(1) }), /depart|recrut|embauch/],
  [SFP_N + ' (?:personnes |salaries )?(?:en|aux|cote) (?:sales|ventes?|commercial|equipe commerciale)\\b', v => ({ headcount_sales:v(1) }), /depart|recrut|embauch/],
  [SFP_N + ' departs? (?:cote |d |dans l |de l )?(?:tech|technique|ingenieurs|ingenierie|equipe tech[a-z]*)[^«]{0,14}' + SFP_Y12, (v, g, x) => x.year ? { eng_departures_l12:v(1) } : {}],
  [SFP_N + ' (?:co-?)?fondateurs', v => ({ founders_count:v(1) })],
  ['«y(\\d+)» (?:ans )?(?:de travail en commun|ensemble|a travailler ensemble)', v => ({ founders_years_together:v(1) }), /clients/],
  ['^«y(\\d+)» (?:years )?in [a-z][a-z &-]{3,40} before (?:starting|founding|launching|creating)', v => ({ founder_domain_years:v(1) })],
  ['plus gros (?:porteur|fondateur|actionnaire)[^«]{0,16}' + SFP_P, (v, g, x) => /fondat/.test(x.t) ? { founder_max_equity:v(1) } : {}],
  [SFP_N + ' (?:granted|filed|pending|delivres?|deposes?)\\b', () => ({}), null, 'claim'],
  [SFP_N + ' (?:patents|brevets)\\b(?!.*(?:filed|pending|depos|en cours))', v => ({ patents:v(1) }), /competit|concurrent/],
  /* cash */
  [SFP_M + ' (?:of|in) (?:client|customer|user)s? (?:funds|money|deposits|assets|cash)', () => ({}), null, 'claim'],
  ['gross(?: burn)?' + SFP_IS + SFP_M + '(?: (?:per|a) month)? net(?: burn)?' + SFP_IS + SFP_M, v => ({ gross_burn:v(1), net_burn:v(2) }), /margin|quarter|year/],
  ['(?:held|hold) «\\$(\\d+)»(?! (?:of|in|for) (?:client|customer|user|debt|stock|inventory|shares))', v => ({ cash_on_hand:v(1) }), /debt|stock|inventory|behalf|client funds|shares|stake/],
  ['(?:cash|bank|held|hold|banque|tresorerie|burn|balance|caisse)\\b[^.]{0,60}(?: which is| that is| i ?\\.?e\\.?| =| so| soit| donc)(?: about| roughly| around| environ| nearly)? ' + SFP_MO, v => ({ stated_runway:v(1) }), /raise|round|target|extend|post|payback|ago/],
  [SFP_MO + ' (?:de visibilite|au rythme actuel|a ce rythme|(?:at|with) today s burn)', v => ({ stated_runway:v(1) }), /leve|raise|round/],
  ['depense(?:nt|ons)? ' + SFP_M + ' (?:par mois|mensuels)', v => ({ gross_burn:v(1) }), /net|marketing|publicit/],
  /* sales */
  ['^(?:(?:the )?(?:median|average|avg|mean) )?(?:sales |deal )?cycle(?: de vente)?(?: median| moyen)?' + SFP_IS + SFP_D, v => ({ sales_cycle:v(1) }), /month|week|mois/],
  ['(?:pipeline |pipe )?coverage[^«]{0,24}' + SFP_X, v => ({ pipeline_coverage:v(1) }), /\btarget of|interest|debt/],
  ['couverture[^«]{0,24}' + SFP_X, v => ({ pipeline_coverage:v(1) }), /objectif|dette/],
  ['(?:when|if|quand|lorsque) [a-z0-9 -]{2,40}(?:in|on|present|involved|dans|face)\\b[^«]{0,50}' + SFP_P, (v, g, x) => /deal|\bwin|affaire|gagn/.test(x.t) ? { win_rate_vs_primary:v(1) } : {}, /churn|margin|discount/],
  ['(?:gagnons|remportons|we win|win|winning) ' + SFP_P + ' (?:of|des|de nos) (?:the |our )?(?:deals|affaires|bids|appels d offres|opportunities)(?<vs>[^«]{0,16}(?:against|face|contre|vs|where|when|ou))?', (v, g) => ({ [g.vs ? 'win_rate_vs_primary' : 'win_rate']:v(1) })],
  [SFP_P + ' (?:of|de|des) (?:it|them|that|(?:our |the |nos |l )?(?:arr|revenue|contracts|contrats))(?: (?:is|are|sits?|now|comes|today|est|sont))* (?:on |under |in |from |sur |en )?(?:an |des )?(?:annual|multi[- ]?year|yearly|annuels?|(?:contrats|engagements) annuels?)', v => ({ pct_annual:v(1) })],
  ['(?:avg\\.?|average|mean) (?:contract|deal)(?: value| size)?' + SFP_IS + SFP_M, v => ({ stated_acv:v(1) })],
  /* concentration */
  ['(?:plus gros|premier|principal) client[^«]{0,16}' + SFP_P, v => ({ top1_pct:v(1) }), /secteur/],
  ['(?:cinq|5) (?:premiers|plus gros)(?: clients)?[^«]{0,16}' + SFP_P, v => ({ top5_pct:v(1) })],
  ['«n(\\d+)» (?:premiers|plus gros)(?: clients)?[^«]{0,16}' + SFP_P, (v, g, x) => { const n = v(1), p = v(2); return n === 5 ? { top5_pct:p } : n === 10 ? { top10_pct:p } : {}; }],
  ['(?:dix) (?:premiers|plus gros)(?: clients)?[^«]{0,16}' + SFP_P, v => ({ top10_pct:v(1) })],
  /* the round, and the one before it */
  ['(?:pre-?money|pre money)[^«]{0,14}' + SFP_M, (v, g, x) => x.last ? { pre_money:v(1) } : {}],
  [SFP_M + ' (?:sur (?:une |la )?)?pre(?:-| )?money', (v, g, x) => x.last ? { pre_money:v(1) } : {}],
  [SFP_MO + ' (?:after|since|apres)[^«]{0,24}(?:clos|series|serie|round|seed|tour|levee)', v => ({ months_since_round:v(1) })],
  [SFP_M + ' (?:out of|sur) (?:an? |the |un |une )' + SFP_M + ' (?:round|tour|raise|levee)', v => { v(1); return { round_size:v(2) }; }],
  ['(?:bsa[- ]air|safe) (?:de|of|for) ' + SFP_M + '(?! (?:[a-z-]+ )?cap)', v => ({ round_size:v(1) }), /outstanding|en cours|issued/],
  ['(?:taille du tour|montant (?:du tour|de l investissement|de la levee|de l operation)|(?:nous|on) lev(?:ons|e)|levee de|tour de table de)' + SFP_IS + SFP_M, v => ({ round_size:v(1) }), /precedent|dernier/],
  /* convertible notes and SAFEs */
  ['(?:principal|nominal)(?: outstanding| en circulation| amount)?' + SFP_IS + SFP_M, (v, g, x) => x.note ? { notes_principal:v(1) } : x.safe ? { safes_outstanding:v(1) } : {}],
  [SFP_M + ' (?:of |in |de )?(?:principal|nominal)', (v, g, x) => x.note ? { notes_principal:v(1) } : x.safe ? { safes_outstanding:v(1) } : {}],
  [SFP_P + ' (?:simple |annual )?(?:interest|interet)', (v, g, x) => x.note ? { notes_rate:v(1) } : {}],
  ['(?:interest|interet|coupon|taux)(?: rate| d interet)?' + SFP_IS + SFP_P, (v, g, x) => x.note ? { notes_rate:v(1) } : {}],
  [SFP_P + ' (?:de )?(?:disc(?:ount)?|decote)\\b', (v, g, x) => x.note ? { notes_discount:v(1) } : x.safe ? { safe_discount:v(1) } : {}],
  ['(?:discount|decote)[^«]{0,40}(?:«\\$\\d+»)?[^«]{0,8}' + SFP_P, (v, g, x) => x.note ? { notes_discount:v(1) } : x.safe ? { safe_discount:v(1) } : {}, /avg|average|given/],
  [SFP_M + ' (?:(?:pre|post)[- ]?money |valuation |post |pre )?cap\\b', (v, g, x) => x.note ? { notes_cap:v(1) } : x.safe ? { safe_cap:v(1) } : {}, /market cap/],
  ['(?:\\bcap|plafond)(?: de valorisation| valuation)?(?: (?:pre|post)-?money)?' + SFP_IS + SFP_M, (v, g, x) => x.note ? { notes_cap:v(1) } : x.safe ? { safe_cap:v(1) } : {}, /market cap|honoraires|fees/],
  ['(?:issued|emis(?:es)?|emission)[ :]*(?:il y a )?' + SFP_MO + '(?! (?:apres|after))', (v, g, x) => x.note ? { notes_months:v(1) } : {}],
  /* a quarter's sales efficiency */
  [SFP_M + ' (?:of |in )?net new arr', (v, g, x) => x.quarter ? { new_arr_prior_q:v(1) } : {}],
  ['spent ' + SFP_M + ' on (?:sales and marketing|sales & marketing|s&m) in q(?<a>[1-4]) and ' + SFP_M + ' in q(?<b>[1-4])', (v, g) => +g.b - +g.a === 1 || (+g.a === 4 && +g.b === 1) ? { sm_spend_prior_q:v(1) } : {}],
  /* the product and its users */
  ['\\bn ?= ?' + SFP_N, (v, g, x) => /disappointed|decus/.test(x.t) ? { pmf_respondents:v(1) } : {}],
  ['\\bnps' + SFP_IS + SFP_N, v => ({ nps:v(1) })],
  ['\\bnrr' + SFP_IS + SFP_N, v => { const a = v(1); return a >= 50 && a <= 250 ? { stated_nrr:a } : {}; }],
  ['\\bgrr' + SFP_IS + SFP_N, v => { const a = v(1); return a >= 30 && a <= 100 ? { stated_grr:a } : {}; }],
  [SFP_N + ' [^«]{0,14}incidents?[^«]{0,12}' + SFP_Y12, (v, g, x) => x.sev1 ? { p1_incidents:v(1) } : {}],
  [SFP_P + ' (?:of|de) (?:our |the |notre )?(?:inference|model|llm|token)[^«]{0,40}(?:one|single|same|un seul) (?:model |llm |ai )?(?:provider|vendor|supplier|fournisseur)', v => ({ top_model_share:v(1) })],
  ['(?:n est pas|non) recurrente?s?[^«]{0,8}' + SFP_P, v => ({ services_pct:v(1) })],
  ['(?:a l usage|usage[- ]based|on usage)[^«]{0,16}' + SFP_P + ' (?:du ca|du chiffre|de l arr|of (?:our )?(?:revenue|arr))', v => ({ usage_based_pct:v(1) })],
  ['(?:hebergement|hosting)[^«]{0,14}' + SFP_M, (v, g, x) => x.year ? { cogs_hosting:v(1) } : {}],
  [SFP_M + ' (?:pour|for|on) (?:le |the )?(?:customer )?support', (v, g, x) => x.year ? { cogs_support:v(1) } : {}],
  /* marketplaces and payments */
  ['(?:gmv|gross merchandise value|volume d affaires)[^«]{0,40}? ?' + SFP_M, (v, g, x) => x.ago && !/«\$\d+».*«\$/.test(x.t) ? { gmv_12mo:v(1) } : { gmv_now:v(1) }, /target|objectif/],
  ['(?:commission(?: moyenne| nette)?|take rate)' + SFP_IS + SFP_P, v => ({ stated_take_rate:v(1) }), /target|objectif/],
  [SFP_P + ' (?:of|du|de) (?:our |the |total )?(?:gmv|volume)[^«]{0,24}(?:repeat|returning|recurr)', v => ({ repeat_gmv_pct:v(1) })],
  ['gmv from (?:repeat|returning)[^«]{0,14}' + SFP_P, v => ({ repeat_gmv_pct:v(1) })],
  ['(?:ten|dix) (?:largest|biggest|premiers|plus gros) (?:suppliers|sellers|fournisseurs|vendeurs)[^«]{0,14}' + SFP_P, v => ({ top_supplier_pct:v(1) })],
  ['incentives?' + SFP_IS + SFP_P + ' of (?:gmv|volume)', v => ({ incentives_pct:v(1) })],
  ['(?:fraud|loss|losses|pertes?|fraude)[^«]{0,24}' + SFP_P + ' (?:of|du|de) (?:volume|tpv|payments)', v => ({ loss_rate:v(1) })],
  /* the market */
  [SFP_N + ' [a-z][a-z -]{2,40}(?:match|fit|meet|correspond)[a-z]* (?:to |with |a |our |the |notre |nos )*(?:icp|ideal|profile?|cible|criteres?)', v => ({ target_accounts:v(1) })],
  ['we counted ' + SFP_N + ' (?!people|users)[a-z][a-z -]{2,40}', v => ({ target_accounts:v(1) }), /customers|badges/],
  [SFP_M + ' [a-z][^«]{2,60} tam\\b', v => ({ stated_tam:v(1) }), /serviceable|\bsam\b/],
];
const SFP_RULES = SFP_MORE.concat([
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
  ['\\bsafes?\\b(?: notes?)?(?: outstanding| total(?:s|ling)?| of| worth| amount(?:ing)?(?: to)?| :|:)* ?' + SFP_M + '(?! (?:[a-z-]+ )?cap)', v => ({ safes_outstanding:v(1) }), /converted|cap of/],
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
  [SFP_M + ' (?:in |of |d )?' + SFP_ARR + '\\b(?! ?[:=] ?«)(?! (?:from new|net new|target|goal))', v => ({ arr_now:v(1) }), /net new|new logo|added|expansion|churned/],
  [SFP_ARR + SFP_IS + SFP_M, v => ({ arr_now:v(1) }), /net new|new logo|new arr|expansion|churn|contraction|per (?:employee|fte|head|customer|client|logo|account)|opening|ago|last year|prior/],
  /* monthly recurring revenue: twelve months of it is the annual figure */
  ['(?:\\bmrr|monthly recurring revenue)' + SFP_IS + SFP_M + '[^«]{0,24}(?:up from|from|vs|versus|against|compared (?:to|with)|contre) ' + SFP_M + '[^«]{0,6}' + SFP_AGO, v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'], arr_12mo:[v(2) * 12, 'monthly recurring revenue × 12'] })],
  ['(?:\\bmrr|monthly recurring revenue)' + SFP_IS + SFP_M, v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|new mrr|→|->/],
  [SFP_M + ' (?:in |of |de )?(?:mrr\\b|monthly recurring revenue)', v => ({ arr_now:[v(1) * 12, 'monthly recurring revenue × 12'] }), /net new|added|expansion|churn|contraction/],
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
  ['gross margins?[^«]{0,30}from ' + SFP_P + ' to ' + SFP_P + '(?<yr>[^«]{0,24}(?:12 months|«m\\d+»|twelve months|a year|yoy|the (?:last|past) year|(?<ty>this year|over the year)))?', (v, g, x) => g.yr && x.yearSpan(g.yr) ? { gross_margin:v(2), gm_12mo:g.ty ? [v(1), 'the start of this year, taken as a year ago', 0.8] : v(1) } : { gross_margin:v(2) }],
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
  [SFP_M + '(?: ?(?:\\/|per|a) ?(?:mo|month|mois))? (?:of )?(?:net |monthly )*burn\\b(?!(?: (?:net|brut|mensuel|is|was|of|de|rate))* ?[:=]? ?«)', v => ({ net_burn:v(1) }), /gross|multiple|quarter/],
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
  [SFP_N + ' (?:software |ml |ai )?engineers', v => ({ headcount_eng:v(1) }), /need|open|looking|search|hire|hiring|will|add|left|departed|target/],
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
  ['(?:we are |we re |now |currently )?(?:raising|seeking|looking (?:to raise|for)|the ask|to raise|round size|round)(?: an?| of| up to| is|:)* ' + SFP_M + '(?! (?:fully[- ]diluted )?(?:pre|post)(?:-| |$))', v => ({ round_size:v(1) }), /raised «|last round|previous round|prior round|runway/],
  ['^(?:our |the )?(?:pre-?seed|seed|series [a-e])(?: round)?(?: size| amount)?[ :=]+' + SFP_M, v => ({ round_size:v(1) }), /raised|closed|previous|prior|led by|pre-?money|post/],
  [SFP_M + ' (?:pre-?seed|seed|series [a-e]|round|raise)\\b', v => ({ round_size:v(1) }), /raised|previous|prior|last (?:round|year)|in 20\d\d|\bled\b|closed/],
  [SFP_M + ' (?:fully[- ]diluted )?pre(?:-| )?(?:money)?\\b(?! ?-?seed)', v => ({ round_pre_money:v(1) }), /last round|previous|prior round|raised/],
  ['pre-?money(?: valuation)?' + SFP_IS + SFP_M, v => ({ round_pre_money:v(1) }), /last round|previous|prior round/],
  [SFP_M + ' (?:fully[- ]diluted )?post(?:-| )?(?:money)?\\b', (v, g, x) => ({ _post:v(1) }), /last round|previous|prior round|raised|safe|cap\b/],
]).map(([re, read, veto, mode]) => ({ re:new RegExp(re[0] === '^' ? re : '(?:^|[^a-z])(?:' + re + ')', 'i'), read, veto, mode }));
const SFP_ASK = /^(?:the |our )?(?:ask|round|raise|fundrais\w*|what we need|use of (?:funds|proceeds)|financing|investment ask)\b/i;
/* term sheets: short labels that only mean this in a term sheet */
const SFP_TERMS = [
  ['^(?:aggregate |total )?(?:amount|investment|investment amount|financing amount|offering amount|aggregate proceeds|proceeds|new money)(?: of (?:financing|the round))?[ :=]*' + SFP_M, v => ({ round_size:v(1) })],
  ['(?:pool|bspce)\\b[^«]{0,60}' + SFP_P + '(?! (?:today|now|currently|aujourd hui))', v => ({ pool_target_post:v(1) }), /granted|existing|current/],
  ['^(?:investor |liquidation )?pref(?:erence)?(?: preferentielle)?' + SFP_IS + SFP_X, v => ({ new_liq_pref:v(1) })],
  ['^liquidation preferentielle' + SFP_IS + SFP_X, v => ({ new_liq_pref:v(1) })],
  ['(?:liquidation|preference|preferred)[^«]{0,50}' + SFP_X + '[^«]{0,40}(?:capped at|cap of|plafonnee? a) ' + SFP_X, v => ({ new_liq_pref:v(1), new_part_cap:v(2) })],
  ['particip[^«]{0,30}(?:capped at|plafonnee? a|cap of) ' + SFP_X, v => ({ new_part_cap:v(1) })],
].map(([re, read, veto]) => ({ re:new RegExp(re, 'i'), read, veto }));
/* whose figure is it: a line about a named third party, or under a "Competition" title, says nothing about this company */
const SFP_THIRD = /competit|alternatives?\b|incumbent|landscape|comparables?|concurren|wettbewerb|competidor|benchmarks?|case stud/i;
const SFP_SUBJ = /^((?:[A-Z][\w&.'’-]+)(?: [A-Z][\w&.'’-]+){0,3}) (?:has|have|had|raised|generates?|reports?|claims?|makes?|does|recently|is at|sits at|grew)\b/;
const SFP_OWN = /^(we|our|total|equity|capital|funds?|debt|net|gross|average|avg|top|new|arr|mrr|runway|headcount|engineering|series|seed|blended|annual|monthly|previously|already|recently|together|founders?|investors?|customers?|revenue|sales|growth|cash|both|each|everyone|usage|retention|margins?|the company|the team|the business|i|it|this|today|now|nous|notre|q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
/* a plan, not today: "we will hire 40", "2027 target", "on track for" */
/* a paragraph that starts from a year ago: what was won and lost "since" covers the year */
const SFP_SINCE = /\b(?:a year ago|twelve months ago|12 months ago|il y a (?:un an|12 mois))\b/i;
/* a line that only says what the figure before it was a year earlier */
const SFP_THENLINE = new RegExp('^(?:and )?' + SFP_THEN + '(?: (?:it|that|this|we|the figure|gmv|c))?(?: (?:was|were|stood|etait|etions))?(?: running)?(?: at| a)?[ :]*«[$n%](\\d+)»[ .]*$', 'i');
/* the round before this one: its price is not the price of the round being read */
const SFP_LAST = /\brappel\b|\bun seul tour\b|\b(?:en|in) (?:[a-zéû]{3,9} )?20\d\d,? (?:la soci[ée]t[ée]|we|the company|nous|elle) (?:a |avons )?(?:lev|rais)|\b(?:series [a-e]|seed|s[ée]rie [a-e]|amor[cç]age|round) (?:was |we )?(?:closed|raised|priced)\b|\b(?:pre-?seed|seed|series [a-e]|amor[cç]age|s[ée]rie [a-e])\b[^.;:]{0,14}\((?:closed|clos|20\d\d)|\b(?:last|previous|prior) (?:priced |equity |funding )?round\b|tour pr[ée]c[ée]dent|dernier tour|apr[èe]s le closing|(?:since|after) (?:we )?clos(?:ed|ing) (?:our|the)/i;
const SFP_FUTURE = /\b(want(?:s|ed)? to (?:be|get|reach|hit)|would like to be|gets? us (?:there|to \S+ by)|once (?:it|we|the round) clos\w+|after this (?:round|raise|financing)|post[- ]round|apres ce tour|visons|viser|vise (?:a|les|un)|objectif|prevoit|prevoyons|prevus?|comptons atteindre|esperons|souhaitons|voulons|d ici (?:fin|la fin|a|un an|20\d\d)|will|we ll|plans? to|planning|aims? to|goal|goals|target(?!ed? (?:accounts|market)| \d|s? )|targets?:|on track (?:to|for)|path to|expect(?:s|ed|ing)?|forecast|projected|by (?:end of|eoy|q[1-4]|20\d\d)|next (?:year|quarter|12|18)|hope to|roadmap|milestones?|(?:this round|the round|round|raise|this|which) (?:funds|gets us|buys)|(?:round|raise|this) gives us|(?:gets?|takes?|bring[s]?) us to|funds us|enough to)\b/i;
/* Lines and sentences about someone else are emptied before any figure is read: a market median, a comparison company, a
   customer's testimony, a person's earlier career, a condition of the deal. A figure in an aside ("(industry: 0.35%)",
   "for a budget of €1.9M") goes the same way. Titles stay: the rules read them. Returns the blocks and how many were set aside. */
const SFO_STAT = /\b(?:industry|sector|category|market|peers?|saas|typical|usual|venture|portfolio)\b[^.;]{0,30}\b(?:medians?|averages?|norms?|benchmarks?|bar|nrr|grr)\b|\b(?:medians?|averages?|benchmarks?|top quartile)\b(?! (?:contract|deal|sales|selling|cycle|ticket|basket|time|order|selling|customer|fully|loaded|acv|age))[^.;]{0,24}\b(?:saas|series|compan(?:y|ies)|startups?|peers?|industry|sector|in our (?:own )?dataset)\b|^(?:the )?median (?:arr|growth|burn|nrr|grr|ndr|runway|cac|payback|gross)\b|\bmoyennes? (?:du|de la|des) (?:secteur|march|cat|entreprises|pairs)|\bm[ée]dianes? (?:du|de la|des) |^rep[eè]res?\b|\bis the usual\b|\b(?:lois|letters of intent)\b|\bfor a company (?:with|at|of|doing)\b|\b(?:acquirers?|comparable (?:deals?|transactions?|companies))\b|^(?:the )?(?:top|bottom) (?:quartile|decile)\b|^best[- ]in[- ]class\b|\b(?:undrawn|unused|not (?:yet )?(?:been )?drawn|non tir[ée]e?)\b/i;
const SFO_PERSON = /\b(?:our|the|notre) (?:c[a-z]o|vp|head|founders?|chair\w*)\b[^.]{0,30}\b(?:previously|formerly)\b|\btook a company\b|^(?:he |she |they )?(?:previously )?(?:scaled|led|ran|managed|headed|formerly|ex-|prior to|before (?:joining|founding|starting)|took|sold (?:his|her|their))\b(?!.*\b(?:our|we)\b)|\bwho (?:has|had|have) (?:gone|grown|scaled|taken|led|built|run|sold)\b|\bintro(?:duction)?s? to\b|\ba (?:re)?vendu (?:sa|son)\b|\b(?:his|her|their) (?:previous|last|first|former) (?:company|startup|business|role|employer)\b/i;
const SFO_COND = /\b(?:once|when|if|as soon as) (?:the company|we|it) (?:reach|hit|get|cross|sign|achiev)|\bupon (?:reaching|achieving)\b|\bsubject to (?:reaching|achieving)|\bd[eè]s que (?:la soci[eé]t[eé]|nous)\b|\bune fois (?:que |l'arr)/i;
const SFO_OPEN = /^(?:for (?:comparison|context)|by comparison|in comparison|[aà] titre de comparaison|pour comparaison|what a typical|a typical|benchmarks?\b|peers?\b|comparables?\b|market comps|rep[eè]res? (?:du )?march)/i;
const SFO_CASE = /^(?:customer (?:story|spotlight|reference)|case stud(?:y|ies)|cas client|t[eé]moignage)/i;
const SFO_US = /^(.{2,40}?)\s*\((?:us|we|ours?|nous)\)\s*:?$/i, SFO_THEM = /^(.{2,40}?)\s*\((?:the )?(?:market )?(?:leader|incumbents?|competitors?|concurrents?|leader du march[eé])\)\s*:?$/i;
const SFO_ASIDE = /\b(?:in|en) (?:19|20)\d\d,? (?:we|nous|it|the company|la soci[ée]t[ée]) (?:had|were|counted|avions|[ée]tions|comptions|avait|comptait)\b[^,.;]*|\b(?:we|it|which|company|elle|nous) (?:had|were|avait|avions|comptait) [^,.;]{0,60}?\b(?:in|en) (?:19|20)\d\d\b|\((?=[^()]*\b(?:industry|category|sector|market|average|benchmark|budget|plan|target|competitors?|secteur|march[eé]|moyenne|objectif)\b)(?=[^()]*\d)[^()]*\)|[,;]?\s+(?:against|versus|vs\.?|compared (?:to|with)|pour|contre|for)\s+(?:an? |the |une? |le |la |l'|our )?(?:budget|plan|target|objectif|pr[eé]vision)(?:\s+(?:of|de|d'))?\s+[$€£]?\s?\d[\d.,\u00a0\u202f ]*\s?(?:%|M€|k€|Md€|[kKmM]\b)?|\bagainst \d[\d.,]*\s?%? (?:budgeted|planned)\b|,\s*\d[\d.,\u00a0 ]*\s?(?:vis[eé]e?s|pr[eé]vue?s|planned|targeted|budgeted)\b|,\s*(?:or |ou )?\d+ (?:months? |mois )?(?:if|si) (?:we|nous|on)\b[^.;]*/gi;
const SFO_USER = /\bas a (?:reference )?customer\b|\breference call\b|\bwe(?: have|'ve)? (?:been using|used) [A-Z]\w+ (?:for|since)\b|\bnous utilisons [A-Z]\w+ depuis\b/;
const SFO_WE = /\b(?:we|our|us|nous|notre|nos)\b|\bpaying (?:customers|clients)\b|\bclients payants\b/i;
function sfOwnBlocks(doc, own) {
  let scope = '', lines = 0, aside = 0;
  const quoted = doc.blocks.some(b => /^\s*(?!>).*\d/.test(b.text || ''));   /* "> You wrote: ...": the message being answered, not the answer */
  /* a customer writing about the product: every figure is the customer's */
  const customer = SFO_USER.test(doc.blocks.slice(0, 8).map(b => b.text || '').join(' '));
  const table = b => b.type === 'table';
  /* "Alpha: ARR $600k, 52 customers…" and "Beta: ARR $2.2M…" side by side: a list of companies, not this one */
  const listed = doc.blocks.map(b => { const m = !table(b) && /^([A-Z][\w&.'’-]+(?: [A-Z][\w&.'’-]+)?):\s.*\b(?:arr|mrr|customers|clients|raising)\b/i.exec(b.text || ''); return m && /[A-Z]/.test(m[1][0]) && !SFP_OWN.test(m[1]) && /[$€£]\s?\d|\d\s?(?:€|[kKmM]\b)/.test(b.text) && (b.text.match(/,/g) || []).length >= 1 ? m[1] : ''; });
  const many = new Set(listed.filter(Boolean)).size >= 2;
  const out = doc.blocks.map((b, i) => {
    if (table(b)) { if (scope === 'open' && lines) scope = ''; return b; }
    const t = b.text || '', head = !/\d/.test(t) || b.type === 'heading';
    if (b.gap && scope === 'open' && lines) scope = '';
    if (SFO_US.test(t)) { scope = ''; return b; }
    if (SFO_THEM.test(t)) { scope = 'them'; lines = 0; return b; }
    if (SFO_CASE.test(t)) { scope = 'case'; lines = 0; if (!/\d/.test(t)) return b; }
    else if (SFO_OPEN.test(t) && t.length < 110 && (/:$/.test(t) || !/\d.*\d/.test(t.replace(/\(.*?\)/g, '')))) { scope = 'open'; lines = 0; aside++; return Object.assign({}, b, { text:t.replace(/\d/g, ' ') }, b.rows ? { type:'para', rows:undefined } : {}); }
    if (scope && scope !== 'case' && b.type === 'heading') scope = '';
    if (scope === 'case' && /^(?:about|[àa] propos de)\b/i.test(t)) scope = '';
    if (scope === 'case' && SFO_WE.test(t) && !/^[“"«]/.test(t)) scope = '';
    if (head && !scope && !customer) return b;
    lines++;
    const drop = customer || (quoted && /^\s*>/.test(t)) || scope || (many && listed[i] && !(own && own(listed[i]))) || /^[“"«][^”"»]{25,}[”"»]\s*[.,]?$/.test(t);
    if (drop) { if (/\d/.test(t)) aside++; return { type:'para', text:'', loc:b.loc, hints:b.hints || {}, gap:b.gap }; }
    let hit = false;
    const s = t.replace(SFO_ASIDE, () => { hit = true; return ' '; }).split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9"“$€£])/).map(x => /\d/.test(x) && (SFO_STAT.test(x) || SFO_PERSON.test(x) || SFO_COND.test(x)) ? (hit = true, x.replace(/^.*$/s, m => { const c = SFO_COND.exec(m), k = c && c.index > 0 && !SFO_STAT.test(m) ? c.index : 0; return m.slice(0, k) + m.slice(k).replace(/\d/g, ' '); })) : x).filter(Boolean).join(' ');   /* the words stay, for the sentences after it */
    if (!hit) return b;
    aside++;
    if (b.type === 'kv') { const [l] = b.rows[0]; if (!s.startsWith(l)) return { type:'para', text:/\d/.test(s) ? s : '', loc:b.loc, hints:b.hints || {}, gap:b.gap }; const v = s.startsWith(l) ? s.slice(l.length).replace(/^\s*:\s*/, '').trim() : ''; return v && /\d/.test(v) ? Object.assign({}, b, { text:s, rows:[[l, v]] }) : { type:'para', text:/\d/.test(v) ? s : '', loc:b.loc, hints:b.hints || {}, gap:b.gap }; }
    return Object.assign({}, b, { text:s });
  });
  return { blocks:out, aside };
}
const SFP_WORDS = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, fifteen:15, eighteen:18, twenty:20, 'twenty-four':24, thirty:30 };
const SFP_FR = { deux:2, trois:3, quatre:4, cinq:5, six:6, sept:7, huit:8, neuf:9, dix:10, onze:11, douze:12, quinze:15, 'dix-huit':18, vingt:20, trente:30 };
const SFP_FRRE = /(?<![a-zà-ÿ-])(dix-huit|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente)(?= (?:derniers mois|mois|ans|co-?fondateurs|fondateurs|associés|salariés|personnes|clients|ingénieurs|brevets)(?![a-zà-ÿ]))/gi;
const SFP_WORDRE = /\b(twenty-four|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty|thirty)(?= (?:technical |full-time |more |paying )?(?:co-?founders|founders|years|months|people|employees|engineers|customers|clients|patents)\b)/gi;
const SFP_MONTHS = '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)';
const SFP_YM = new RegExp('\\b' + SFP_MONTHS + '\\.?,? (20\\d\\d)\\b', 'gi');
const sfpYm = d => { const m = d.slice(0, 3).toLowerCase(), i = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m) / 3; return +d.slice(-4) * 12 + i; };
/* two months named exactly a year apart in one block: the older one is "a year ago" */
function sfpYearAgo(text) {
  const ds = text.match(SFP_YM); if (!ds) return text;
  /* "ARR finished November at $2.7M versus $1.4M in November 2025": the same month, named with and without its year */
  if (ds.length === 1) { const mo = ds[0].split(/[ .,]/)[0], n = (text.match(new RegExp('\\b' + mo + '\\b(?!\\.?,? 20\\d\\d)', 'gi')) || []).length; return n && /\b(?:versus|vs|from|against|compared|was|were)\b/i.test(text) ? text.replace(SFP_YM, 'a year ago') : text; }
  const top = Math.max(...ds.map(sfpYm));
  return text.replace(SFP_YM, d => sfpYm(d) === top - 12 ? 'a year ago' : d);
}
const SFP_DATED = new RegExp('(?:\\b' + SFP_MONTHS + '\\.?,? 20\\d\\d\\b|\\bq[1-4][ -]?(?:20\\d\\d|\'\\d\\d)\\b)', 'gi');
/* the one date a short line is about, as a month number, or null */
function sfpWhen(text) {
  const ds = text.match(SFP_DATED); if (!ds || ds.length !== 1) return null; const d = ds[0];
  return /^q/i.test(d) ? (2000 + +d.slice(-2)) * 12 + (+d[1]) * 3 - 1 : sfpYm(d);
}
/* figures in words, "les 12 derniers mois", "x2,4", "one times", and the usual slip of the fingers on "customers" */
const sfpWords = t => t.replace(SFP_WORDRE, w => SFP_WORDS[w.toLowerCase()]).replace(SFP_FRRE, w => SFP_FR[w.toLowerCase()]).replace(/(\d+) derniers mois/gi, '$1 mois derniers').replace(/\btopped up to\b/gi, 'set at').replace(/\bcust\b(?=[ :.])/gi, 'customers')
  .replace(/(^|\s)[x×](\d+(?:[.,]\d+)?)(?=\s|$)/g, '$1$2x').replace(/\b(preference of |preferred at )(one|two|1(?:\.\d)?|2) times\b/gi, (m, a, n) => a + ({ one:1, two:2 }[n.toLowerCase()] || n) + 'x').replace(/\bcust(?:mers|omes|omer)s?(?=\b)|\bcostumers\b|\bcusotmers\b/gi, w => /^customers?$/i.test(w) ? w : 'customers');
function sfpTemplate(text, locale) {
  /* "from 12 to 19" is two figures, before and now, not a range */
  const nums = sfNumbers(text, { locale }).map(n => n.unit !== '$' && n.value < 0 && /^\s*\(/.test(n.raw) ? Object.assign({}, n, { value:-n.value }) : n).flatMap(n => {   /* "the customer count (274)": brackets mean a loss only around money */
    if (!n.range || !/\b(?:from|pass[ée]{1,2}s? de)\s*$/i.test(text.slice(0, n.start) + (/^\s*/.exec(n.raw) || [''])[0])) return [n];
    const sep = /\s?(?:to|à)\s?/.exec(text.slice(n.start, n.end)); if (!sep) return [n];
    const cut = n.start + sep.index;
    return [Object.assign({}, n, { value:n.range[0], range:null, end:cut, raw:text.slice(n.start, cut).trim() }), Object.assign({}, n, { value:n.range[1], range:null, start:cut + sep[0].length, raw:text.slice(cut + sep[0].length, n.end).trim() })];
  }).map(n => !n.unit && n.scaled && n.value >= 1000 && /\b(?:arr|mrr|burn\w*|bank|cash|revenue)\b[^.;\d]{0,22}$/i.test(text.slice(0, n.start)) && !/^\s*(?:[a-z]+ )?(?:customers|users|people|accounts|clients)/i.test(text.slice(n.end)) ? Object.assign({}, n, { unit:'$' }) : n),   /* "arr is 870k, bank 1.9m": money without its sign */
  src = sfBlankDates(text); let out = '', at = 0;
  nums.forEach((n, i) => {
    const t = n.unit === '$' ? '$' : n.unit === '%' ? '%' : n.unit === 'x' ? 'x' : n.unit === 'months' ? 'm' : n.unit === 'days' ? 'd' : n.unit === 'years' ? 'y' : 'n';
    const rs = n.start + (/^\s*/.exec(text.slice(n.start, n.end))[0].length);
    out += src.slice(at, rs) + `«${t}${i}»`; at = n.end;
    if (/[a-zà-ÿ]/i.test(text[n.end] || '')) out += ' ';
  });
  out += src.slice(at);
  return { nums, t:out.replace(/[’‘]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/'/g, ' ').replace(/[(),;]/g, ' ').replace(/\*\*|__/g, '').replace(/\b(pre|post)[- ]?monnaie\b/g, '$1-money')
    .replace(/(?:il y a |voici )«m(\d+)»|«m(\d+)» (?:ago|earlier|before|plus tot|auparavant)/g, (m, a, b) => nums[+(a || b)].value === 12 ? 'a year ago' : m)
    .replace(new RegExp('\\b(?:last|this time last) ' + SFP_MONTHS + '\\b(?! «)', 'g'), 'a year ago').replace(new RegExp('\\b(?:in |for |at the end of |end of )?(?!may\\b)' + SFP_MONTHS + '\\b', 'g'), ' ').replace(/\s+/g, ' ').trim() };
}
/* one wording for the many: French to English, and the everyday ways to name a customer, a team, a bank balance.
   The line is read a second time in this plain wording, so one rule serves both languages. */
const SFP_PLAIN = [
  ['(?:chiffre d affaires|\\bca\\b)', 'revenue'], ['revenus? recurrents?(?: annuels?| annualises?)?', 'arr'], ['d arr', 'arr'], ['tresorerie(?: disponible| nette)?|\\bcash\\b(?= en )', 'cash'], ['en (?:banque|caisse)|sur (?:le|nos) comptes?(?: bancaires?)?', 'in the bank'],
  ['(?:nets? )?(?:par|chaque|/) ?mois net|nets? par mois|nets? mensuels?', 'net a month'], ['(?:par|chaque|/) ?mois|mensuel(?:le)?s?', 'a month'], ['(?:par|/) ?an\\b|annuels?|annuelles?', 'a year'],
  ['sur (?:un an|douze mois)|en (?:un an|douze mois)|sur l annee', 'in the last year'], ['sur (?:les )?«m(\\d+)»(?: derniers)?', 'in the last «m$1»'], ['aujourd hui|desormais|actuellement|a ce jour', 'today'], ['depuis', 'since'],
  ['salaries|personnes|collaborateurs|employes|effectifs?', 'people'], ['ingenieurs|developpeu(?:rs|ses)', 'engineers'], ['co-?fondat(?:eurs|rices)|fondat(?:eurs|rices)|associes', 'founders'],
  ['nouveaux clients', 'new customers'], ['clients? payants?|clients|comptes|abonnes', 'customers'], ['client', 'customer'], ['l equipe (?:compte|est de|est a)|(?:elle|il|la societe|l entreprise) (?:emploie|compte)|(?:nous sommes|on est)(?: maintenant)?', 'we are'],
  ['(?:nous |on )?(?:en )?(?:avons|comptons|compte)', 'we have'], ['contre', 'against'], ['en (?:hausse|croissance|progression) de|(?:une )?croissance (?:annuelle )?de', 'up'], ['marges? brutes?', 'gross margin'], ['retention nette', 'net retention'], ['retention brute', 'gross retention'],
  ['(?:taux de )?retention net\\b', 'net retention'], ['(?:taux de )?retention brut\\b', 'gross retention'], ['(?:le |notre )?(?:premier|plus gros|principal) customer', 'the largest customer'], ['(?:les |nos )?(?:cinq|5) (?:premiers|plus gros)(?: customers)?', 'top five customers'], ['(?:les |nos )?(?:dix|10) (?:premiers|plus gros)(?: customers)?', 'top ten customers'],
  ['pesent?|representent?|font\\b|fait\\b', 'is'], ['cycles? de vente', 'sales cycle'], ['taux de (?:transformation|gain|conversion|succes)', 'win rate'], ['on gagne|nous gagnons|remportons', 'we win'], ['opportunites(?: qualifiees)?|affaires|appels d offres', 'deals'],
  ['(?:nous |on )?(?:levons|(?<!\\b(?:a|ont|avons) )leve|cherchons|cherche|demandons)\\b|(?:la societe|elle|il|ils|elles) (?:demandent?|cherchent?|levent?)|nous menons un tour de|le tour (?:envisage|propose|en cours)', 'raising'], ['avant l operation|avant le tour|pre-?money', 'pre-money'], ['apres (?:l operation|le tour|closing)', 'post'],
  ['valorisation', 'valuation'], ['plafonnee?', 'capped'], ['decote', 'discount'], ['participante?', 'participating'], ['preference de liquidation|liquidation preferentielle', 'liquidation preference'], ['sont partis|ont quitte|partis', 'left'], ['perdus?|resilies?', 'lost'], ['signes?|gagnes?', 'signed'], ['nouve(?:aux|lles)', 'new'],
  ['(?:consomm(?:e|ons|es|ation)|brul(?:e|ons|es))(?: nette?)?(?: de cash)?', 'burn'], ['s eleve|s etablit|ressort|atteint|est de|est a', 'is'], ['dont', 'including'], ['pour cent|du volume', 'of volume'], ['\\b(?:de|du|des|d)\\b', 'of'], ['\\bet\\b', 'and'], ['\\ben\\b', 'in'], ['\\b(?:le|la|les|l|nos|notre)\\b', 'the'], ['\\bans\\b', 'years'],
].map(([a, b]) => [new RegExp('(?<![a-z«])(?:' + a + ')(?![a-z])', 'g'), b]);
const SFP_SAME = [
  [/(«n\d+») (?:of them )?(?!people|users|employees|staff|engineers|patents|founders|new|trial|pilots?|free)((?:(?!and we|but|with|users|trial|free|people)[a-z&-]+ ){1,5}?)(?:(?:are |is |now |already |all |who |that )*(?:paying(?: (?:us|customers))?|pay (?:us|for it)|buy(?:ing)? from us)|on (?:a )?paid plans?|under contract(?: all paying)?|as customers|payantes?|payants?|clientes)\b/g, '$1 customers'],
  [/(«n\d+») (?:of them )?(?:on (?:a )?paid plans?|payants?|payantes?|paying)\b/g, '$1 customers'],
  [/(?:in|at) (?:the )?bank|cash (?:at|in) (?:the )?bank/g, 'in the bank'], [/(?:we ?re|we are) (?:a )?team of|team is|team of|staff is/g, 'we are'], [/\b(?:costs?|annual hosting bill)\b/g, 'cost'],
  [/(?:our |the )?(?:biggest|largest|main|first)(?: one| client| customer| account)/g, 'the largest customer'], [/top (five|ten)(?: together| customers| clients)*/g, 'top $1 customers'], [/\b(?:clients|logos|accounts)\b/g, 'customers'],
  [/(?:averaged|has averaged|works out at|which is|i e|so call it|so)(?= «)/g, 'is'], [/\b(?:make up|makes|make|bring in|account for)\b/g, 'is'], [/(?:nets?|net) (?:a|per|each) month/g, 'net a month'], [/(?:per|each|every) month/g, 'a month'],
];
function sfpPlain(t, fr) {
  let p = t; if (fr) for (const [a, b] of SFP_PLAIN) p = p.replace(a, b);
  for (const [a, b] of SFP_SAME) p = p.replace(a, b);
  return p.replace(/\bof of\b/g, 'of').replace(/\s+/g, ' ').trim();
}
/* "A year ago: 2.2 / New customers: +1.1 / Upsell: +0.4 / Cancelled: -0.2 / Today: 3.4": the ARR bridge written as lines */
const SFP_STEPS = [['new_arr_l12', /^new\b|new (?:customers?|logos?|business)|nouveaux? clients?/], ['expansion_arr_l12', /existing|existants?|upsell|expansion|additionnel/], ['contraction_arr_l12', /downgrad|contraction|baisse|reduction|stayed/], ['churned_arr_l12', /cancel|churn|resili|lost|left|perdu|depart/]];
function sfpBridge(blocks, locale) {
  const L = blocks.map((b, i) => { const t = sfFold(b.type === 'table' ? '' : b.text || ''), n = /\d/.test(t) ? sfNumbers(b.text, { locale }).filter(x => x.unit === '$') : []; return { i, t, n, b }; });
  const out = []; let run = [];
  const flush = () => {
    const near = L.slice(Math.max(0, (run[0] || { i:0 }).i - 3), (run[run.length - 1] || { i:0 }).i + 2), all = near.map(x => x.t).join(' ');
    if (run.length >= 3 && /\barr\b|recurr/.test(all) && /12 mois|twelve months|12 months|last year|a year ago|il y a un an/.test(all)) {
      run.forEach(x => out.push({ field:x.k, n:x.n[0], b:x.b }));
      near.forEach(x => { if (run.some(r => r.i === x.i)) return; const two = /start\w*[^.]*?(?:at|with)[^.]*ended[^.]*at/.test(x.t) && x.n.length === 2;
        if (two) out.push({ field:'arr_12mo', n:x.n[0], b:x.b }, { field:'arr_now', n:x.n[1], b:x.b }); else if (x.n.length === 1 && /^(?:il y a un an|a year ago|opening|start)/.test(x.t)) out.push({ field:'arr_12mo', n:x.n[0], b:x.b }); else if (x.n.length === 1 && /^(?:aujourd|today|now|closing|end)/.test(x.t)) out.push({ field:'arr_now', n:x.n[0], b:x.b }); });
    } run = [];
  };
  L.forEach(x => { const s = x.n.length === 1 && x.t.length < 90 && SFP_STEPS.find(([, r]) => r.test(x.t)); if (s && !run.some(r => r.k === s[0])) run.push(Object.assign({ k:s[0] }, x)); else flush(); }); flush();
  return out;
}
/* the values one line gives, or null; `ctx` = { title, near12, term, own } */
/* which rules match a template: figures are slots there, so the many lines of one shape in a long export are looked up once */
const _sfpHit = [new Map(), new Map()];
function sfpHits(s, rules, term) {
  const memo = _sfpHit[term ? 1 : 0]; let h = memo.get(s);
  if (!h) { h = rules.filter(r => { r.re.lastIndex = 0; return r.re.test(s); }); if (memo.size > 4000) memo.clear(); memo.set(s, h); }
  return h;
}
function sfpLine(text, locale, ctx) {
  if (!/\d/.test(text) || text.length > 400) return null;
  const { nums, t } = sfpTemplate(text, locale); if (!nums.length) return null;
  const out = [], claimed = new Set(), done = new Set(), plan = new Set();
  /* "Unlike Brightdock, which has 900 customers, we …": those figures are the other company's */
  const other = /\b(?:unlike|compared (?:to|with)|versus|whereas|while) (?!last|a year|«|the (?:prior|previous|same)|our|we\b)[a-z][^«]{0,40}(?:«.*?)(?= (?:we|our|us)\b|$)/.exec(t);
  if (other && /^unlike|which|competitor|has|have|burns|raised/.test(other[0])) [...other[0].matchAll(/«\D(\d+)»/g)].forEach(a => { claimed.add(nums[+a[1]].raw); });
  const goal = /\b(?:to (?:reach|get to|hit|achieve|grow to|take us)|gets? us to|takes? us to|until we|unlocks?|milestones?)\b/.exec(t);
  if (goal && (!/^(?:gets? us to|takes? us to)/.test(goal[0]) || /round|rais|funding|financing|proceeds|capital|will|would|plan|target|goal|milestone|leve/.test(t) || SFP_ASK.test(ctx.title || ''))) [...t.slice(goal.index).matchAll(/«\D(\d+)»/g)].forEach(a => plan.add(nums[+a[1]].raw));
  const third = SFP_THIRD.test(ctx.title || '') || (() => { const m = SFP_SUBJ.exec(text.trim()); return !!m && !SFP_OWN.test(m[1]) && !(ctx.own && ctx.own(m[1])); })();
  /* "takes us to $5.9M ARR" after a good quarter is a fact; after "this round" it is a goal */
  const roundish = /\b(?:this|it|which|that money|money) (?:gets?|takes?|brings?) us|round|rais|funding|financing|proceeds|capital|will|would|plan|target|goal|leve/.test(t) || SFP_ASK.test(ctx.title || '');
  const future = SFP_FUTURE.test(roundish ? t : t.replace(/\b(?:gets?|takes?|brings?) us to\b/g, ' ')) || SFP_FUTURE.test(ctx.title || '') || /\b20[2-9]\d (?:target|goal|plan)|\bplan\b/i.test(ctx.title || '');
  /* a line that names a SAFE or a note is about that one; other lines follow what the document is about */
  const hasNote = /\bnotes?\b|obligat/.test(t), hasSafe = /\bsafes?\b|bsa[- ]?air/.test(t);
  /* a second reading, once the rules that need both figures have run: "went from 18 months to 10 months" is 10 months */
  const t2 = t.replace(/(?:(?:went|moved|improved|fell|dropped|grew|rose|climbed|came down|down|up|is down|is up|increased|decreased|shortened|cut) )?from «(\D)(\d+)» to «\1(\d+)»/g, (m, k, a, b) => `«${k}${b}»`);
  const first = (ctx.term ? SFP_TERMS : []).concat(SFP_RULES), t3 = /^(en|fr)$/.test(_sfLangNow || 'en') ? sfpPlain(t2, SFP_ISFR.test(t)) : t2, passes = [...new Set([t, t2, t3])].flatMap(s => sfpHits(s, first, !!ctx.term).map(r => [r, s]));
  const x = { t, plain:t3, note:hasNote || (!hasSafe && !!ctx.note), safe:hasSafe || (!hasNote && !!ctx.safe), val:i => (nums[+i] || {}).value, near12:!!ctx.near12, since:!!ctx.since, cashy:!!ctx.cashy, staff:!!ctx.staff, term:!!ctx.term, arrBlock:!!ctx.arr, custBlock:!!ctx.cust, debt:/debt|loan|facility|\bpret|dette|credit|emprunt/.test(t), last:SFP_LAST.test(text), cust:/customers|clients|comptes|logos/.test(t), ltm:/\b(?:ltm|ttm)\b/.test(t), ago:/a year ago|l an dernier|last year/.test(t), quarter:/\bquarter\b|\bq[1-4]\b|trimestre|\bt[1-4]\b/i.test(text), sev1:/\bsev(?:erity)?[- ]?1\b|\bp1\b|critical|critiques?/i.test(text), arr:!!ctx.arr, five:/(?:five|5) (?:largest|biggest)/i.test(text), agoYear:!/«m\d+» (?:ago|earlier)/.test(t) || nums.some(n => n.unit === 'months' && n.value === 12) || /\b12 months? (?:ago|earlier)/i.test(text), h2h:/head[- ]to[- ]head|competitive|against|(?:two|both) of us/.test(t), year:nums.some(n => n.unit === 'months' && n.value === 12), yearSpan:s => { const m = /«m(\d+)»/.exec(s); return m ? nums[+m[1]].value === 12 : true; },
    topN:n => new RegExp(n === 5 ? 'top (?:five|5)\\b' : 'top (?:ten|10)\\b').test(t) || [...t.matchAll(/top «n(\d+)»/g)].some(m => nums[+m[1]].value === n) };
  for (const [r, t] of passes) {
    const m = r.re.exec(t); if (!m) continue;
    const around = t.slice(Math.max(0, m.index - 26), m.index + m[0].length + 10);
    if (r.veto && r.veto.test(around)) continue;
    const used = []; const v = k => { const n = nums[+m[k]]; used.push(n); return n.range ? n.range[0] : n.value; };
    const vals = r.read(v, m.groups || {}, x);
    if (vals === null) continue;
    if (r.mode === 'claim') { [...m[0].matchAll(/«\D(\d+)»/g)].forEach(a => claimed.add(nums[+a[1]].raw)); continue; }
    const ks = Object.keys(vals); if (!ks.length || used.some(n => n.range && !/runway/.test(ks.join()))) continue;
    if (ks.includes('stated_runway') && SFP_ASK.test(ctx.title || '')) { used.forEach(n => plan.add(n.raw)); continue; }
    if (used.some(n => plan.has(n.raw)) && !ks.some(k => /^round_/.test(k))) continue;
    if (used.some(n => claimed.has(n.raw)) || ks.every(k => done.has(k))) continue;
    if (ctx.fits && ks.some(k => k[0] !== '_' && !ctx.fits(k, Array.isArray(vals[k]) ? vals[k][0] : vals[k]))) continue;   /* "headcount 19, ARR just crossed…": 19 is no ARR, and stays free for its own field */
    used.forEach(n => claimed.add(n.raw)); ks.forEach(k => done.add(k));
    ks.forEach((k, i) => { const val = Array.isArray(vals[k]) ? vals[k][0] : vals[k], note = Array.isArray(vals[k]) ? vals[k][1] : '';
      const n = used.find(u => (u.range ? u.range[0] : u.value) === val) || used[Math.min(i, used.length - 1)];
      out.push({ field:k, value:val, n, today:r.mode === 'today', label:Array.isArray(vals[k]) && vals[k][2], notes:[note, n.range ? `a range (${n.raw}): the low end is used` : ''].filter(Boolean) }); });
  }
  /* "ARR EUR 2.7M at the end of October, against EUR 1.5M a year earlier": the second figure is the first one's year ago */
  if (ctx.priorOf) out.slice().forEach(o => {
    const pr = ctx.priorOf(o.field), i = nums.indexOf(o.n); if (!pr || done.has(pr) || i < 0) return;
    const m = new RegExp('«\\D' + i + '»[^«]{0,34}(?:contre|against|versus|vs|up from|down from|from|was|were|:|\\/)? ?«(\\D)(\\d+)» ?' + SFP_THEN).exec(t) || new RegExp('«\\D' + i + '» ?(?:a year ago|(?:same (?:month|quarter)|this time) last year|l an dernier)[ :]+«(\\D)(\\d+)»').exec(t), n = m && nums[+m[2]];
    if (n && (n.unit || '') === (o.n.unit || '') && !claimed.has(n.raw)) { claimed.add(n.raw); done.add(pr); out.push({ field:pr, value:o.value === o.n.value ? n.value : n.value * (o.value / o.n.value), n, notes:['a year before the figure beside it'] }); }
  });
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
