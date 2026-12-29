# Changelog

## v7.1.0: 2026-12-29

An independent review of version 7. No score, healthy range or deal-breaker changes.

- **A lighter page.** Smart fill's reading engine loads only when the source material page opens: the first download goes from 403 to 343 KB (compressed). Nothing else changes, from the site or from disk.
- **Smart fill, measured honestly.** The v7.0.0 note said 78% found and none wrong; that was on documents written alongside the reader. On 100 new documents by someone who had never seen it, v7.0.1 finds 42% of the values and proposes 25 wrong ones as High or Medium; this version finds 65% and proposes 14 wrong ones (11 of them High). Check every figure against its line: wrong values remain possible.
- **Fewer figures taken for the wrong thing.** Plans, past dates, other companies, markets, a parent group's columns and closed rounds are shown as Low and not ticked. "N" and "N-1" columns are read as this year and last year.
- **Nothing read from a sentence is ticked for you any more.** Only sure figures from a table or an export are. The others wait for you, each beside its line, and one button ticks the sure ones.
- **"What the company counts as ARR" is for information.** It is a definition, not a discrepancy: it no longer adds a minor or material point and never widens the range. Findings and the memo say it in one neutral line, and the question to the company stays.
- **The privacy line says when something does leave**: "Nothing you enter leaves this browser unless you turn on AI assist or an account".
- The demo video's caption says "nine figures don't match"; the voice still says "nine headline figures".
- The Studio loses its "Divider" switch: the look of version 7 no longer draws that line. A saved configuration that has it still loads.
- **Undo keeps your corrections**, and never writes into another analysis. Cancel stops at once. A scan shows its page number and can be stopped; figures read from pictures are never ticked in bulk.
- **Charts can be read on a phone**: labels go from 8 or 9 to 12 or 13 px.
- **The memo's summary fits the first page on US Letter too**; it left the second page almost blank.
- **Sources say what their page says**: High Alpha's population (500+), dates that the publisher does not print, PitchBook's European median (pre-seed and seed together). The European software multiple, shown for reference, is the one of 28 December 2026 (2.6x).
- Deal flow takes files up to 60 MB, as its page says. An inactive "Read my documents" button can be read. The walkthrough fits short windows.

## v7.0.1: 2026-12-27

- **A new demo video.** "VCR2 in two minutes" (2 min 12 s) replaces the version 6 tour: filmed on version 7, with a camera that moves in on what is being said, a new voice, original music, new captions and a new poster. It opens on the gap itself (134% in the deck, 98.8% in the billing data) and shows Smart fill on a pasted e-mail, the report, the walkthrough, the memo and Deal flow. The voice is synthetic; every company shown is fictional.

## v7.0.0: 2026-12-26

- **A new look, Ledger paper.** Pale accounting green, white cards, deep-green ink. Three colours carry a meaning everywhere: brass is what the company says, emerald is what its own numbers give, coral is the gap between the two.
- **The report shows instead of telling.** It opens on the verdict in one sentence. The overview is a board of pictures: the stated figure against the rebuilt one on a line, the cash, the price, the risks. "Walk me through it" plays the report full screen, one idea at a time (arrows, Escape). The IC memo has a new first page that stands on its own.
- **Smart fill reads the way founders write.** "$3.1M ARR, up from $1.2M a year ago", "went from 18 months to 10", a series of dated figures, "win 1 in 3". On documents it had never seen: 78% of the values found, none wrong (v6.4.0: 59%, 4 wrong). A figure from a quarter is no longer taken for a yearly one, and an e-mail is never taken for a customer ledger.
- **Scans, screenshots and pasted text.** OCR runs in the browser on request, its values never ticked for you. An e-mail can be pasted and read without AI.
- **Fewer questions first.** Each section asks its essentials (about 50 in all, out of 140) and folds the rest under "More options"; progress counts the essentials.
- **"What the company counts as ARR"**, a new question and check: live subscriptions, signed contracts (CARR), last month times twelve, or pilots included. Smart fill finds it in the fine print. Not scored; the definition follows a16z's "16 Startup Metrics".
- **Sources of December 2026, each read on the publisher's own page.** Cooley Q3 2026, SaaS Capital 2026 growth, High Alpha and Visible 2026, Benchmarkit 2026 Rule of 40, High Alpha ARR per employee, David Sacks on the burn multiple; PitchBook Q3 2026 Series A median and PitchBook-NVCA Q1 2026 seed median; Clouded Judgement of 18 December (4.2x). The Carta option-pool figure could not be found on its page any more and is gone. The scoring bars were compared with the new data and hold: scores do not change. A return left on the market exit multiple moves with it (4.7x to 4.2x).
- **Text no longer touches the edge of its box**, on any screen: `tests/browser/edges_test.py` measures it, on a desktop and a phone, with Deal flow included.
- Every drop-down of the form now has a name for screen readers.

## v6.4.0: 2026-12-15

- **One purpose per section, each result in one place.** The report goes from 13 views to 11. Consistency ledger joins Findings (discrepancies as cards, the checks that match in a table that opens on request); Forensics joins Revenue (the tests on the billing data under the revenue charts); All metrics joins Scoring (every scored metric and every computed figure, each in a fold). A new Risks section holds the risk and strength cards by type; a discrepancy or a billing-data flag appears there as one line that opens its own section. Documents to request move to Questions. Old links and saved Studio choices open the section that now holds them.
- **The overview is the verdict on one screen.** One line per question (the figures, revenue, the cash, the price, risks, next step), its figures in bold and a button to the section with the detail. It replaces the bottom line, the eight tiles, the risk map, the pattern cards, "what would need to be true for 70+" (now in Scoring) and the first five questions (in Questions), which repeated the other sections.
- **Figures first, explanations on request.** Each discrepancy shows the stated and computed figures side by side; Findings opens with a row of counts. Reading notes (cohort table, simulation method, deal conventions, how returns are computed, method, where the bars come from) are folded under "How to read this" style links. Visible text drops by about a third (Northwind: 9,446 to 6,482 words; overview: 892 to 240).
- Five sections in sight by default: Overview, Findings, Risks, Revenue, Questions.

## v6.3.0: 2026-12-04

- **One clear panel under the score.** "Before you go further" replaces the separate gate box and list: step 1, "Resolve before terms", holds the gates with their correction buttons; step 2, "Then look into these", holds the 3 items to read next, each a button that opens it where it is explained. Without gates the panel is "Where to look first".
- **Every section says what it holds.** Each view opens with its name and one line on what is in it (for example Findings: where the stated figures disagree with what the company's own numbers add up to, the serious ones first). The jump links under it are now called "Jump to".
- **Sections in named groups.** "More views" is now "More sections", grouped as The analysis (Revenue, Forensics, Runway and odds, Deal and returns, Benchmarks, Market intel) and Reference (Scoring, All metrics, Consistency ledger, Diligence checklist).
- **Overview in reading order.** The bottom line, then Key figures, the risk map, risks, watch points and strengths (was "Pattern read-out"), what would need to be true for 70+, the first five questions, and the optional live market research at the end. The "every discrepancy points the same way" box moved out of the overview: the bottom line and Findings already say it.

## v6.2.1: 2026-12-04

- **A shorter IC memo that says where to look.** The printed memo opens on one page: the score and the gates, the bottom line (the numbers, the price, the cash, the next step), "Look at these first" with the section where each item is explained, and the key figures. Every section starts with one sentence that says what to take from it. The long explanations of each pattern moved to an appendix, the risks by type fit in a short table, and the questions, documents and checklist show the first items with a pointer to the rest in the report. On the Northwind example the main sections went from about 2,300 to 1,600 words.
- **Rule of 40 reads like the other figures**: "-35.6" and "25", not "-35.60" and "25.00".
- "What would need to be true for 70+": the closing sentence no longer joins two sentences with a comma.

## v6.2.0: 2026-12-04

- **The report reads summary first.** Under the score, "Look at these first" (or "Then look at these" under open gates) lists the 3 to 5 things that matter most, taken in turn from contradictions, risk patterns and forensic flags; each is a button that opens its card in the right view and puts the focus on it.
- **Cards that open on demand.** Contradictions, inconsistencies, patterns, forensic tests and questions show their headline and figure; the explanation, the question to ask and the correction buttons open with a click, Enter or Space. "Open all" opens every card. Nothing was removed: closed detail stays in the page, and the IC memo, Markdown and JSON exports still carry everything in full.
- **Filters and jump links.** Findings, patterns, forensic tests and questions filter by kind with their counts; each long view starts with "On this view" jump links; the strip of views stays at the top of the screen while scrolling.
- **Verification (step 4 of 4)**: the same summary, filters and cards, with "Generate report" in the first screen; the bar of buttons at the end no longer floats over the lists.
- Scores, checks, questions and run hashes are unchanged (the engine was not touched). New test: `tests/browser/report_reading_test.py` (75 checks, axe-core clean in light and dark, desktop and phone).

## v6.1.0: 2026-11-25

- **Smart fill drop zone fixed**: dropping files on "Drop everything here", clicking it or pressing Enter did nothing, because the zone was never connected. It now takes files, a folder or a .zip by drag and drop, click or keyboard; a file dropped anywhere in the Smart fill block counts, and a file dropped elsewhere on the page never makes the browser open it and leave VCR2. Every drop zone on the page is now tested with real drag-and-drop events.
- **Smart fill reads more ways of writing the same figure**: "This round: $1.8M of new capital", "The Investors will invest $900,000", "$1,102,000 in the bank", "gross spend $145k", "19 organisations now pay for the platform", "Main rival: Fathomio", "Go-to-market (sales)", "Liquidation: participating preferred, 1x", "All figures in GBP thousands" (a currency between "in" and "thousands" or "millions").
- **Old documents**: a figure from a document more than 6 months older than the newest one is only a suggestion when a newer document gives the same figure. When nothing newer gives it, it is listed with an "older document" note but never ticked for you. A document that gives no figure (a customer ledger) no longer makes the others count as old. Before, an old cap table lost every value as soon as a recent update was dropped with it.
- Text answers no longer keep the sentence's full stop ("Fathomio." became "Fathomio").
- Measured on fictional data rooms (every company and number invented): the held-out set of 140 documents went from 80.8% to 93.9% of the values found, a new set of 140 from 97.2% to 99.6%, and the same 140 documents dropped company by company on the real page in a browser: 99.6%, all 140 read, no wrong value at any confidence level. Details in docs/smartfill/RESULTS.md.
- **Deal flow forwarding address switched on**: each workspace gets its own address on in.vcr2.app (Cloudflare Email Routing to the free intake service at intake.vcr2.app); mail to vcr2.app itself is untouched. The founder form posts to the same service.

## v6.0.2: 2026-11-25

- **Google file picker**: the window to choose a folder, the master sheet or a memo template now opens on **My Drive**, with **Shared drives** in a second tab. Before, it showed shared drives only, so a folder in My Drive could not be chosen.

## v6.0.1: 2026-11-24

- **Google Workspace switched on for Deal flow**: Drive, Sheets, Docs and the Google file picker work on vcr2.app. Access is the narrowest Google offers ("files you use with this app"). The file picker's public key only works for the picker and only on https://vcr2.app; the key scan accepts that one declared key and still blocks any other.
- Deal flow and About share one line in the sidebar, so the evidence sections keep their room.

## v6.0.0: 2026-11-24

**Deal flow: VCR2 for an investment team's whole flow of companies, from the first deck to the investment committee and the LP data room.** A new page (`flow.html`, menu **Deal flow**), for any investor (funds, angels, syndicates, accelerators): every rule, folder, column, stage and template is set per workspace. Nothing is analysed on a server; decks stay in the browser and the investor's own Google Drive. See docs/WORKSPACES.md.
- **Intake**: a founder form to embed on the investor's website, a private forwarding address per workspace (Cloudflare Email Routing and a free Worker, `worker/`), bulk import of folders of decks with the investor's company spreadsheet (rows matched to decks), and duplicates merged (same file, web domain, founder e-mail or name).
- **Thesis check**: an in-app thesis (stages, sectors, geographies, round and check size, business models, exclusions, must-haves); every company In thesis / Borderline / Out of thesis with each reason and its source (file, page, quote); missing information gives "Borderline (needs info)" and the questions to ask, never a fail; one click re-checks everyone. Image-only decks are read with OCR (tesseract.js 5.1.1, Apache-2.0, self-hosted in `vendor/ocr/`, in the browser).
- **Scorecards**: pillars, weights totalling 100%, a 1 to 5 scale, threshold and tiers; templates "Profitability & Durability", "VCR2 evidence dimensions" and "Early-stage basics". Pillars with evidence are scored by the engine from the derived metrics and consistency checks, with sources (deck claims labelled unverified; a failed check caps the pillar); the others by a reviewer in one click; an optional AI suggestion (the investor's own key) is never applied until a person confirms it. Every score says where it came from.
- **Google Workspace**: decks and a VCR2 report filed in the investor's Drive (shared drives included) by thesis result; the investor's master Google Sheet updated through a column mapping (VCR2 writes / reads only / ignore): formula columns and cells the team changed are never overwritten, dropdowns keep the investor's values, existing rows are matched, never duplicated; deal memos as Google Docs from the investor's template, linked back to the sheet. Access is limited to the files VCR2 creates or the investor picks (Drive scope `drive.file`). Microsoft 365 is planned on the same connector interface.
- **Pipeline and review**: configurable statuses (presets: intake, Inbound → Screened → Diligence → IC → Passed, and the full process), reviewer, notes, last contact, next action and follow-up owner, flags (waiting past the target, next action overdue, no contact), weekly triage, an optional weekly digest, an optional founder acknowledgement (off by default), founder e-mails and call transcripts added as evidence with re-scoring, dashboard tiles (companies logged, complete metadata and scores, median deck-to-score time, top tier, overdue follow-ups), calibration (score distributions, what moved after a weight change), JSON export and a signed webhook (docs/workspace-integration.md).
- **Due diligence process and investment committee**: stages with goal, checklist, owner, target time and the evidence VCR2 provides (one list with the pipeline); a preset from Sourcing to Post-investment monitoring; import of the investor's own process notes; committee members, quorum, voting rule (majority, supermajority, unanimous, managing-partner veto), conflicts, ties, approvals with conditions; votes stored with the company and its IC memo and written to the master sheet.
- **LP data room**: an LP-facing due diligence process document and an anonymized pipeline (code names by sector, ranges, regions, non-identifying descriptions), with a blocking anonymization check (each flag with a safer wording; fixed or accepted by a named reviewer, logged) and a final guard against any internal field; Google Doc, Sheet and PDF refreshed in one click, or HTML, CSV and print.
- **Teams**: workspaces shared with invited members only, enforced by row-level security in the account projects (`supabase/migrations/20261123120000_workspaces.sql`); switched on per site once the tables exist (`site.json`, `workspaces.teams`).
- **Gemini** (AI assist, own key) now uses `gemini-3.8-flash`: `gemini-2.0-flash` was shut down by Google on 1 June 2026.
- Tests: tests/workspaces.test.mjs (85 checks: 56 fictional companies and 3 duplicates for two investors, a fake master sheet with formula and dropdown columns), tests/lp.test.mjs (52 checks, including 35 anonymization cases and IC votes with a tie, a recusal and a pass with conditions), tests/worker.test.mjs (29), tests/workspaces-sql.test.mjs (15), tests/browser/workspaces_test.py (36, the whole flow in a real browser with real OCR, desktop and phone).

## v5.9.0: 2026-11-19

**Market data, second part: what else changes between a US and a European startup.** See docs/MARKET-DATA.md.
- **Rules to check** (Benchmarks tab), each with its official source, not legal advice. United States: Regulation D and Form D (SEC), state privacy laws (CCPA), CFIUS for foreign investors. Europe: GDPR fines (Article 83), the AI Act timeline for AI applications (high-risk rules from 2 December 2027), DORA for fintech (since 17 January 2025), the revised foreign investment screening regulation.
- **Exit routes** (under the returns). United States: M&A and the HSR threshold ($133.9 million from 17 February 2026, FTC), the IPO drought (18 listings in Q3 2026, PitchBook-NVCA), QSBS tax relief (26 U.S.C. 1202: 50, 75, 100% after 3, 4, 5 years, up to $15 million). Europe: M&A and the EU merger thresholds, and the listing gap (European B2B software at 2.1x next-year revenue against 4.7x for US software).
- **European figures**: the Multiples.vc European B2B SaaS Index (2.1x, 19 Nov 2026), shown for reference only because it is not on the list of trusted VC sources, so the built-in exit multiple stays in use for Europe; the PitchBook median pre-seed and seed pre-money in Europe (€4.8M, Q3 2026). Series A medians stay "no verified source": Carta and PitchBook give them only in their full reports.
- **Stages in euros**: for a European startup the stage ARR ranges on the set-up page and the wrong-stage check are in euros at the ECB rate.
- **Diligence checklist by market**: Europe replaces the US-only items (Delaware franchise tax, 409A, federal returns, sales tax, certificate of incorporation, GAAP) with European ones (company register, option valuation and tax treatment, VAT, articles and shareholders' agreement, local GAAP or IFRS, GDPR) and adds foreign investment screening, the AI Act (AI applications) and DORA (fintech). The US adds Form D and QSBS status. The owner's own wording still wins.
- **Data job**: it now reads compressed answers (the ECB started sending them), so the euro area yield no longer fails.
- Tests: tests/market.test.mjs 35 checks, tests/browser/market_test.py 23 checks.

## v5.8.0: 2026-11-18

**Market data: the startup's market (United States or Europe) and sourced market figures, free and without a key.** The owner's three tiers: online with an AI key (Market intel on top), online without a key (a weekly data file published with the site), offline (a snapshot built into the page). See docs/MARKET-DATA.md.
- **Market selector** on the set-up page: "Startup to analyse: market", United States or Europe, saved with the analysis. For Europe, amounts are in euros everywhere, and thresholds set in US dollars (ARR per employee, bottom-up market size, the next-stage ARR bar) are converted at the ECB reference rate.
- **Sourced figures**, each with its source, link and date, listed in the Benchmarks tab with how it is used: the public-software exit multiple (Clouded Judgement, 13 Nov 2026: 4.7x EV ÷ next-12-month revenue), the US dollars per euro rate (ECB), the 10-year risk-free rate (US Treasury, ECB), company counts by size and software publishers (US Census, Eurostat). Round valuations (Carta, PitchBook) could not be read at the source: shown as "no verified source", built-in value used. No verified European exit multiple: the built-in one is used and the report says so.
- **What feeds the results**: only official or trusted VC figures. A blank exit multiple now takes the market median (precedence: the investor's figure, the owner's Studio default, the market figure, the built-in 8x). Under the returns, the report says which multiple was used and shows the risk-free rate next to the target return. In the Owner Studio, section Market data, each figure can be switched to "shown only".
- **Reproducible**: the report header names the market and the data date; the market and every figure that fed a result enter the run ID. A US analysis with its own exit multiple keeps the same run ID as before.
- **Weekly data job** (.github/workflows/market-data.yml, tools/market_data.py): fetches the official figures every Monday and checks each one; when all pass, data/market.json is committed (a visible commit); when one is missing, malformed or moved by more than 25%, the previous value is kept and a pull request asks the owner instead. The VC figures live in data/market-manual.json, updated each quarter from the reports. The publish script never overwrites data/market.json.
- **Privacy**: online, the page downloads one public file from vcr2.app; nothing about the company is sent (docs/PRIVACY.md).
- Tests: new tests/market.test.mjs (24 checks) and tests/browser/market_test.py (19 checks: the selector, euros, the sourced table, a newer file used, a malformed file refused, nothing sent anywhere).

## v5.7.0: 2026-11-16

**Results audit on the Series A example, and corrections without leaving the report.**
- **Audit.** Every metric of the Northwind example was recomputed independently from the raw inputs (31 figures: growth, net new ARR, NRR, quick ratio, runway, FCF margin, Rule of 40, ACV, CAC, payback, LTV, LTV:CAC, magic number, bottom-up TAM, SAM, penetration, burn checks...) and matches; the deal maths (ownership, dilution, effective pre-money, fund-return exit, IRR, VC Method) were checked by hand. What did not hold was the presentation, and that is fixed:
  - **Growth comes from one source.** With a customer ledger, Growth YoY now uses the ledger at both ends of the year (like NRR and GRR already did). It used to set the financials' ARR today against the ledger's ARR a year ago, which inflated growth when the financials overstate ARR (Northwind: 63% shown, 53% in the ledger). The financials' figure stays visible ("the financials say 63%") and the Rule of 40 follows. Northwind's score moves from 45 to 44.
  - **The growth tile no longer leans on a flagged spike.** It showed the 3-month growth rate ("6.4% / month lately"), which the Forensics tab flags as a final-month spike; it now shows the 12-month rate from the ledger. The Revenue tab keeps the 3-month figure and says it includes the flagged spike.
  - **Projected ARR at 6 months of runway** starts from the ledger's ARR (it applied the ledger's growth rate to the financials' ARR).
  - **"ARR the next round needs" is renamed** "ARR to hold today's valuation", so it is not confused with the next-stage bar used by the simulation ($10M at Series A).
  - **Default alive names its growth source** (6-month growth from the monthly financials), so the three monthly growth rates on the page each say where they come from.
- **Correct a figure in place.** The buttons under each issue now open a small window over the page with every field behind the issue and its current value; saving recomputes the report where you are (same tab, same place, no loading screen) or re-runs the checks on the verification page. "Open this field in the form" remains for the full section. A correction is never overwritten by stale values when the form is opened later.
- Tests: tests/browser/fixlinks_test.py grows to 23 checks (window, refusal of a non-number, the correction recomputing the report in place, no stale value after a trip through the form); tests/display-metrics.test.mjs follows the projection on the ledger's ARR.

## v5.6.0: 2026-11-16

**The score is always shown, and every issue leads to the fields behind it.** The owner's call: VCR2 is used by investors, who should see the score and judge it themselves.
- **No more withheld score.** Gates (incomplete IP assignments, too many material contradictions, an owner deal-breaker...) still sit at the top of the report as items to resolve before terms, with a "gates open" warning under the score, but the score, its range and its word are always shown. The verification page says "N material discrepancies to resolve before terms" instead of "Assessment blocked". The memo and the Markdown export print the score next to the open gates. Methodology, README and Studio texts updated.
- **Fix in the form.** Under every contradiction and inconsistency (verification page, Findings, Consistency ledger, Questions, the overview's first questions) and every gate tied to a field, buttons name the entered fields behind the issue, the stated figure first. A press opens the right section (unfolding More options), highlights the field and puts the cursor in it; a bar then offers "Re-check the numbers". Forensic signals from the billing ledger have no form field, so no button.
- Tests: new tests/browser/fixlinks_test.py (19 checks, including the full loop on Northwind: correct the stated NRR, re-check, the contradiction is gone); the motion test scrolls to the tiles, which now sit below the score card.

## v5.5.2: 2026-11-16

**My analyses, laid out for people.** The owner found the table with seven buttons per row hard to use.
- **One card per analysis**: the name, then one line of facts (stage and model by name, when it was saved, the score and its band, tags).
- **Open is the main button**, Versions beside it; Duplicate, Rename, Tags, Archive and Delete (last, in red) sit in a **More** menu that closes on a click elsewhere or on Escape, one open at a time.
- **One toolbar**: a search box, the stage and sort pickers, Show archived. A bulk line says how many are ticked; Compare turns on at exactly two. "Save a version" appears only when an analysis is open from the account. A usage bar under the title; Preferences folded away.
- On a phone the actions move under the card; nothing scrolls sideways.
- Test: new tests/browser/mine_layout_test.py (17 checks, rows provided by the test, no backend).

## v5.5.1: 2026-11-16

**The sidebar gives its height to the evidence sections, and scrolling over it never moves the page.** The owner found the input sections squeezed to almost nothing on a laptop screen, and the wheel over the menu scrolling the page behind it.
- **The evidence sections take all the free height** and scroll on their own (on a 670 px tall window: about 300 px, up from almost none).
- **A compact footer**: Library & benchmarks, About and Owner Studio, then AI assist and a new "Reset or erase data" disclosure (the two reset buttons were always open before), and a one-line Alt + M hint. Closed, it shows everything without scrolling; opening AI assist caps it at 46% of the sidebar with its own scroll, so the sections always keep at least 8rem.
- **The wheel over the sidebar scrolls only the part under the pointer** (sections or footer) and is absorbed at its ends or over the header, so the page behind never moves; over the page, the page scrolls as before. Ctrl + wheel (zoom) is untouched.
- Tests: new tests/browser/sidebar_scroll_test.py (12 checks, with real mouse wheels); the erase and reset steps of two suites open the new disclosure first.

## v5.5.0: 2026-11-15

**A sign-in dialog built like the ones people already trust.** The owner found the first one unwelcoming; this one follows the common pattern of well-known sites.
- **Continue with Google, Microsoft, Yahoo...**: one full-width button per sign-in method switched on in the Studio, each with its mark, at the top.
- **Two clear modes**: "Sign in" (with a Forgot password? link that emails a sign-in link) and "Create your VCR2 account", switched by a link at the bottom. One main button per mode, never two side by side under the password.
- **Show password**: an eye button shows and hides what was typed (announced to screen readers).
- **New-password rules shown before typing** (10 characters, upper and lower case, a digit) and ticked while typing, instead of an error after sending.
- **Enter** in a field presses the main button. **Keep me signed in** is ticked by default. **The storage region is chosen** from the visitor's time zone (Americas: United States, Europe and Africa: Europe), with a picker to change it, instead of an error when none was picked.
- **Trust note**: what is saved and what never is, free with no ads and no tracking, the terms link. "Not now, continue as a guest" closes it.
- Test: tests/browser/acct_button_test.py grows to 27 checks (modes, eye button, rules, Enter, region from the time zone, phone width, 4.5:1 contrast in both themes, nothing sent anywhere).

## v5.4.1: 2026-11-15

**Fix: the Sign in button now appears once the owner switches sign-in methods on in the Studio.** The button was decided at start-up, before the published configuration arrived, and was not redrawn after it loaded, so the live site kept it hidden. It is now redrawn whenever the configuration changes. New browser test tests/browser/acct_button_test.py (6 checks): the configuration is served over http, the button appears on its own, stays hidden with no method on, no request leaves the computer.

## v5.4.0: 2026-11-15

**Market intel (live): what a partner checks outside the data room, researched on the public web with the visitor's own AI key.** Optional, never scored, nothing sent without a ticked box.
- **Nine sections**, in the order an investment memo reads (Bessemer's published memos and current memo practice: market, competition, comparable rounds, exit, team, customers, risks, timing): what the company does, competitors (with their funding), comparable funding rounds (with revenue multiples), market size (published estimates, year, growth, method), listed peers and acquisitions, founders' track record, customer and traction signals (named customers, reviews, hiring), red flags, and trends and why now.
- **Sources or nothing**: Anthropic, OpenAI (Responses API), Gemini (Google Search grounding) and OpenRouter search the web; each claim must cite a page, and a page the search did not really return is dropped with everything resting on it. Each card lists its sources and how many claims were left out.
- **For this deal**: comparable rounds against the entry multiple (also on the ledger's ARR), published market size against the deck's and VCR2's bottom-up figure, peers' multiples against the exit multiple assumed, competitors' funding against the company's.
- **What the company does**: when the profile leaves it empty, the first section finds it on the web and the next searches use it.
- **Cost before anything runs**: the number of web searches and a dollar range on the visitor's own account (Gemini: 5,000 free searches a month).
- **The key, proven safe on the page**: six checkable statements, including the list of addresses the page's own security policy allows, read live from the page; where the key is kept now; a button to forget it.
- **What is sent** is shown word for word: the public profile only, never the documents, the ledger, the financials or the form. Results stay in this browser (last 10 companies). Tests: 24 unit checks on each provider's answer shape and the source filter, 18 browser checks with the provider simulated.

## v5.3.2: 2026-11-14

**Accounts connected.** The page now holds the owner's two Supabase projects: Europe (London, eu-west-2) and United States (Oregon, us-west-2), each with the accounts schema, row-level security on every table, sign-up with a confirmed email, passwords of 10 characters or more with lower case, upper case and digits, and confirmation emails sent from the owner's address. Guest mode is unchanged: no request until a visitor clicks Sign in, and the Sign in button shows only once a sign-in method is switched on in the Studio. The terms page and the privacy notice name the real regions. The tests that checked an empty build now check that the page lists exactly the projects in `site.json`, and nothing else.

## v5.3.1: 2026-11-12

**The report, read as a VC would read it.** Scoring and every computed figure are unchanged (rubric 5.0.0); only what is shown and how.
- **Hover cards were unreadable**: their text took the page's ink colour, dark on the dark-green card (light on light in the night theme). Fixed for every chart, the cohort table and the benchmark dots.
- **Bottom line** at the top of the overview: the numbers (discrepancies, and ARR in the ledger, the financials and the deck side by side), the price (asked against what the target return supports, VC Method and First Chicago, and the multiple on the ledger's ARR), the cash, and the next step.
- **The verified figure first**: when the customer ledger contradicts the form's ARR, the overview tile shows the ledger's ARR and says what the financials claim; the entry multiple is also given on the ledger's ARR (overview and Deal & returns).
- **Runway, one story**: "Default alive" is no longer listed as a strength when the simulation, where growth slows, almost never breaks even; it becomes a watch item that says so. The runway tile says "at today's burn".
- **Cohort heatmap**: blue above 100% (the cohort grew), orange below (it shrank), pale at 100%; before, 167% and 100% looked alike.
- **MRR bridge hover card**: only the movements that happened, with the number of customers, signed, and the month-end MRR and ARR (no more "Contraction −$0").
- **Problem counts no longer count up from zero**: the gate heading, the score banner and the Findings and Questions tabs show their true number at once ("0 items must be resolved" flashed on screen before). Headline tiles still count.
- A minus sign instead of a hyphen in the ledger checks; the new-customers ledger check gets its own tolerance in the Studio.

## v5.3.0: 2026-11-12

**Files fill the form by themselves, and Smart fill reads seven languages.** Scoring is unchanged (rubric 5.0.0). No AI: rules and word lists only, in the browser.

### The ledger and the monthly financials fill the form
- **The customer ledger** fills the empty form fields as soon as it is loaded (13 fields, new customers in the last 12 months added), without the button. A figure typed by hand stays, so verification can still test it against the ledger. "Fill the form from the ledger" still overwrites on request.
- **The monthly financials** now fill the form too: cash (latest month), net and gross burn (last three months, the window the consistency check uses), headcount now and twelve months earlier. Same rule for typed figures, and a new "Fill the form from the financials" button. Their figures count as a system export.
- **Dropped into Smart fill**, a ledger or monthly financials file is also loaded into its own box, so one drop does everything.

### Smart fill in Spanish, German, Italian, Portuguese, Dutch and French
- **One language file** (`src/smartfill-lang.js`): field names for about 90 fields in each language, plus the words the rules need (forecast, budget, target, "12 months ago", "year on year", "grew by", greetings, definitions headings), month names, scale words (millones, Mio., Mrd., Tsd., milioni, mln, milhões, mi, miljoen, mil) and units (meses, Monate, mesi, maanden, jours). Ledger and monthly-financials headers in the seven languages ("Cliente", "Kunde", "Caja", "Liquide Mittel", "oct-24", "Mär 25", "out/24", "mrt-25"...).
- **Rules that were English-only** now work in every language: the scale written at the top of a document ("en millones de USD", "in Tsd. USD"), the liquidation-preference clause ("1x no participativa", "1x nicht partizipierende"), "+91 % ggü. Vorjahr", dates without a year ("30 de junio", "30. Juni"), hyphenated labels ("Netto-Burn", "CAC-Amortisation").
- **Fixes found on the way, in every language:** "X → Y" keeps Y; the words after a figure stop at the next figure, and words starting with "with/con/mit/com/met/avec" never name it; a forecast word in the next sentence no longer vetoes a figure; "sales and marketing" is no longer cut at "and"; a document's number format falls back on its language when its numbers do not say (and JSON always uses a dot).
- **Measured** (`tests/smartfill-languages.test.mjs`): the Quillstone data room translated into the six languages, 26 of 26 fields in each, no wrong value, no decoy; a second set of management reports, 10 of 10 each after fixing what it revealed; a blind set of update e-mails written last, first measured at 54 of 60 with nothing wrong and no decoy (the miss, "una ronda de 5 M$", is now read: 60 of 60). English and French corpus unchanged: dev 1,058 of 1,072, held out 648 of 802 (was 645), 100% precision on both.
- **Limits:** amounts in euros or other currencies are found but stay Low (shown, not ticked), because VCR2 does not convert currencies. Other alphabets (Chinese, Japanese, Arabic, Russian) are not read.

## v5.2.0: 2026-11-10

**Optional accounts and a personal library.** Scoring is unchanged (rubric 5.0.0). Guest mode is unchanged: no request, no account storage, no Sign in button until the owner lists a backend project in `site.json` and switches a sign-in method on in the Studio.

### Accounts
- **Sign in with many providers** through one registry (Google, Microsoft, Apple, Yahoo, GitHub, LinkedIn, X, Facebook, email link, email and password), each switched on, off and ordered in the Studio. Passkeys are not offered yet (experimental in the backend).
- **Hand-written, no SDK**: PKCE with WebCrypto, a one-time state, a network gate that stays shut until the click, and one more host in `connect-src` per project.
- **Isolation on the server**: Postgres row-level security, owner set by the server, payload keys whitelisted by the database (no ledger rows, no document text, no keys), quotas (100 analyses, 5 MB per user).
- **My analyses**: autosave, search, sort, tags, archive, duplicate, rename, delete with undo, export, compare two, the last 20 versions with restore and diff, comparables and preferences per account.
- **Offline-first sync**: versioned writes; a newer copy on another device is never overwritten without asking (keep mine, use newer, keep both); offline edits wait and go when back online.
- **Vault mode** (off by default): AES-GCM in the browser, key wrapped by a passphrase (PBKDF2, 600,000 iterations), downloadable recovery key; the server sees ciphertext and the title only; the customer ledger can be stored only this way.
- **Data rights**: first sign-in migration with one box per local analysis; download all my data; delete my account (type DELETE); terms accepted once; privacy notice in English and French.
- **Tests**: isolation 76, sign-in 51, sync 55, Vault, migration and data rights 36, Studio and settings 17, browser 28 plus end to end; all against a local Supabase in Docker, no real account.

## v5.1.0: 2026-11-09

**Smart fill**: drop the data room and VCR2 proposes the values for the evidence form, offline and without AI. Scoring is unchanged (rubric 5.0.0): Smart fill only fills the form, and only what you accept.

### Smart fill
- **Reads what companies send.** Excel (every visible sheet, saved values only), CSV and TSV, PDF with a text layer (an in-house reader: no library), Word, PowerPoint (including chart data), OpenDocument, e-mails with their attachments, JSON, HTML, RTF, Markdown and text, a folder or a .zip of the data room, or pasted text. A file is recognised by its content, not its extension. Scanned PDFs, pictures, old .xls/.doc/.ppt, password-protected files, Apple formats and web links are refused, each with a plain fix. [What you can drop](docs/DOCUMENTS.md)
- **Finds the values with rules.** A number grammar (currencies, scales, brackets, ranges, "about"), a label dictionary of about 150 fields in English and French with veto terms ("ARR per employee" is not ARR), a period resolver (the latest actual, never a forecast or budget column) and dedicated rules for cap tables, term sheets, bank letters and receivables. Same files, same result, in any order.
- **A review screen before anything is written.** High-confidence values are ticked, medium ones unticked, low ones only suggested. Each row shows the file, the cell, page, slide or line, the quoted text and the score. Edit a value, pick another candidate, or move it to another field (the label is remembered). Every empty field says why it stayed empty.
- **Claims stay claims.** A figure from a deck or founder update fills the "as stated" field, so the consistency checks still compare the claim with the evidence; tick "also use as evidence" to use it in both places. A bank record beats a model, which beats a deck. Two good sources that disagree are shown as a conflict, not averaged.
- **Safe by default.** A value you typed is never replaced unless you tick "overwrite"; figures from the ledger or the monthly financials are never replaced. **Undo last Smart fill** puts the form back. **Forget documents** drops the documents from memory. Only the file name, the place and a quote of 160 characters or fewer are kept with a value.
- **A guide next to the drop zone**: what each document type fills, its state, a coverage bar per section, the best next document for each gap, a printable "Documents to bring" list and a button that adds the missing ones to the request list.
- **Big files no longer freeze the page.** Reading runs in a background thread built from the page's own code (HTML is read on the page). If the thread cannot start, the page reads the files itself, with the same results.
- **The owner controls it** in the Studio (Site > Smart fill): show or hide it, labels and veto terms per field, plausibility ranges, confidence thresholds with a what-if on a pasted sample, document types, forecast words, decimal separator, restricted cash and computed values, and a label tester. Each setting shows the built-in value and can be reset.

### Measured (details in docs/smartfill/RESULTS.md)
- Development set (140 documents): every High and Medium value correct, 98.7% of the values found. Held-out set written with new wording: every High and Medium value correct, 80.4% found. The gap is wording the dictionary has never seen; a miss leaves the field empty.
- 26 hostile or odd files (encrypted, password-protected, truncated, scanned, a picture, a web link, wrong extensions, planted instructions): no crash, each with its message. axe-core: no accessibility violation on either Smart fill screen, light and dark, desktop and phone.

### Fixes
- A table of about 150,000 rows stopped the reading of every file (the browser ran out of stack). It is read now, and one file that fails can no longer stop the others.

### Under the hood
- New sources `src/smartfill-*.js`, tests `tests/smartfill-*.test.mjs`, `tests/browser/smartfill_*_test.py` and the seeded corpus generator `tests/smartfill/`. Docs: [SMART-FILL.md](docs/SMART-FILL.md) (method and rules S1 to S14) and [DOCUMENTS.md](docs/DOCUMENTS.md).

## v5.0.15: 2026-11-04

The library controls for calibration, and the remaining privacy items of the security audit. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Library
- **A "Use for calibration" checkbox on every company** (a plain checkbox, reachable with Tab and Space), with "Flag all shown" and "Unflag all shown" for the rows the filter shows. A counter says how many companies are flagged at each stage ("6 of 8 flagged at Series A"), so it is clear why calibration is not active yet. Synthetic sample companies have no checkbox: they never count.
- New saved runs, CSV imports and AI imports start unflagged.

### Privacy and security
- **Erase everything VCR2 stored in this browser.** A new button in the menu removes every VCR2 entry from this browser's storage (library, drafts, settings, a remembered key) and reloads the page. It asks first, inline, says that the library goes too, and offers a library backup before you confirm.
- **"Remember this key" lasts 7 days**, then the key is removed the next time the page opens. A key remembered by an earlier version has no date and is removed once. The box now says to tick it only on your own computer.
- **A key the provider echoes back is hidden in any shape**: as typed, URL-encoded, JSON-escaped, in base64, or quoted in part.
- **Evidence levels in a shared deal file are kept, with a note.** The verification page and the report say "Evidence levels came from the imported file", so a level set by someone else is not taken for your own check.
- The browser's built-in translation is turned off for the form, the verification page, the report and the library (`translate="no"`), so it never sends deal content to a translation service. The rest of the page can still be translated.
- The AI key hint now says: use a dedicated key with a low spending limit, and revoke it after use.
- **Fixes from a third independent re-test.** The key check now reads the whole key, in any case: a key pasted with "Bearer" in front, in quotes, in capitals or with a hidden character was still sent to the wrong provider. A key that holds a space, a quote or a character no key has is now refused, with a message. An echoed key is also removed when it comes back in lower case or with spaces put in, and very long replies are cut before they are cleaned, so they cannot freeze the page. After "Erase everything", an import that finishes late can no longer write a draft or the library back. Two library entries that share an id (only possible by editing storage by hand) are told apart, so each checkbox reaches its own row. The counter says that each metric needs 8 flagged companies that report it.
- Known limit: if the site owner publishes a look (theme, accent or text size), the page stores that look again on the first load after an erase. It holds no deal data.

## v5.0.14: 2026-11-04

Calibration now uses only the companies you choose, and a key can no longer go to the wrong provider. Default scoring is unchanged (rubric 5.0.0, same run IDs without calibration).

### Library
- **Calibration uses only flagged companies.** Each library entry has a "Use for calibration" flag, off by default: for every saved run, every imported comparable and every entry saved before this version. Unflagged companies never move the bars, so weak companies saved for later study cannot distort the standards. The rule is unchanged otherwise: at least 8 flagged companies at a stage for a metric, otherwise the default bars stay. Synthetic sample companies never count. Existing users see the default bars until they flag companies. The flag survives library backups (export and restore); any value other than a plain true is read as off.
- The calibration signature in the rubric version, and so the run ID, now also covers which companies are flagged.

### Security
- **A key is never sent to a provider it does not belong to.** If the key's format clearly belongs to another provider (for example an Anthropic key while OpenAI is selected, or a GitHub token anywhere), the page refuses, says why, and sends nothing. Formats it does not recognise are still allowed.

### Under the hood
- The build also tightens code inside template expressions and drops a semicolon before a closing brace: about 2 KB less to download, same behaviour (`tests/jsstrip_test.py`).

## v5.0.13: 2026-11-04

A second independent re-test of the security work found no way to run code or steal a key or token. One fix from it. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Security
- **"From the ledger" evidence now needs the ledger's own figure.** A shared deal file could attach a real ledger and still mark a different, typed figure as coming from it. The mark is now kept only when the value equals the ledger's figure (`tests/security/imports.test.mjs`).
- A few of the new Studio and AI messages are shorter, with the same meaning.

## v5.0.12: 2026-11-04

Security hardening, part two. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Security
- **No inline event handlers, and Trusted Types are enforced.** All 213 inline handlers (`onclick=` and friends) are gone: buttons carry `data-*` attributes and one delegated listener runs only the actions on its explicit list. The security policy now allows scripts only by their build hash and forbids inline handlers (`script-src-attr 'none'`), and every write of HTML, XML parsing and the simulation worker goes through one audited Trusted Types policy. Even if some future text were ever inserted into the page unescaped, it could not run code.
- **Fixes from an independent re-test of v5.0.11:** "from the ledger" evidence in a shared deal file now needs a ledger that actually reads and a field the ledger fills; assumptions and the open section from a file are kept in range (an extreme value could show NaN, and a huge section number broke Continue); the Studio signs out on the clock as well as on a timer, so a computer that slept for hours cannot leave the token live; the printable memo is also cleared when an example opens or closes and when a new assessment starts; very wide ledgers, ledgers with many near-identical customer names, Excel files with thousands of sheets (only the first 200 are read) and very large library imports (the review lists at most 1,000 rows) no longer freeze the page.
- The page budget is 252 KB (was 250), with the owner's agreement, for the code above.

### Under the hood
- Permanent security tests: `tests/browser/security_canary_test.py` (78 checks: every provider, exports, print, reload, library and a Studio publish; it fails if any script runs that should not, if a key or token appears anywhere but its documented place, or if anything is requested from another host), `tests/security/source-guards.test.mjs` (61 checks on the source and the built page), `tests/security/imports.test.mjs`, and more hostile files in `tests/browser/parser_limits_test.py`.
- The build never joins a line ending in a plus or minus sign with a next line starting with the same sign.

## v5.0.11: 2026-11-03

Security hardening after a full red-team audit (five independent reviews: hostile files and text, secret exfiltration, parser denial of service, supply chain, hosting and framing). No way was found for a company's files or text to run code in the page or to steal a key or token; the fixes below close the weaker paths that were found. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Security
- **The Studio token lives in memory only.** It is never written to browser storage, so it is gone when the tab closes or reloads, after 15 minutes without activity and after each publish. "Keep me signed in" is removed, and a token an earlier version saved is deleted when the page loads. A failed sign-in also forgets the token.
- **AI calls are locked down.** The key goes only in the provider's own header; no cookies, no cache, no referrer, no redirect to another host, and a 90-second limit. An error from the provider is shown without the key or anything shaped like a key.
- **No cloud spell check on any field**, so enhanced spell checkers do not send deal text or keys to Google or Microsoft; password managers are told to ignore the key and token fields.
- **Framing:** the page starts hidden and shows itself only when it is not inside a frame, so a frame that blocks scripts shows nothing.
- **Privacy on a shared computer:** the printed memo is removed from the page after printing and on "Reset all inputs"; a reset while an AI extraction is running stays a reset; "Forget the key" also clears "Remember this key" and hides the key again.
- **Shared deal files cannot game the score:** a choice answer must be one of the field's own answers (a value such as "constructor" made the score NaN), reserved names are refused as a business model, and "from the ledger" evidence is kept only when the file carries a ledger.
- **Hostile files cannot freeze the page.** Ledgers and monthly financials: at most 50,000 rows, 20,000 customers and 2,000,000 customer-months, with total-row detection and month lookups that no longer slow down quadratically. Excel workbooks: no DOCTYPE or entities (an entity could expand a small file into gigabytes), at most 200,000 cells, 32,767 characters a cell, 12 MB of text and 10 seconds of reading. Deal and library files: at most 30 MB and 64 levels deep. Each limit gives a plain message.
- `/.well-known/security.txt` gives the contact for security reports; Dependabot watches the GitHub Actions used by CI.

### Under the hood
- The build also joins lines around operators where a line break cannot end a statement (`tests/jsstrip_test.py`, 38 checks).
- Tests: `tests/security/parsers.test.mjs` and `tests/browser/parser_limits_test.py` (each hostile file is generated in the test), memory-only token checks in `tests/browser/studio_test.py` and `owner_test.py`, and `tests/site-extras.test.mjs` for security.txt, Dependabot and the Jekyll setting. SECURITY.md now states the threat model, what is tested and the residual risks.

## v5.0.10: 2026-11-02

A final pass on the live site. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Added
- **The AI notice says exactly what is sent.** Next to "Extract figures with AI": only the text in the boxes above (and any files added there) goes to the AI provider you chose, with your key; nothing else from the form; the key stays in the tab unless you tick "Remember this key on this computer" and is never saved in a deal, a draft or an export.
- **A 404 page** in the same look (3 KB, no script, nothing from another site) with a link back to VCR2.
- **A daily uptime check** (`.github/workflows/uptime.yml`): https://vcr2.app/ answers 200, the certificate has more than 14 days left, the About page text is there, and plain http still moves to https. Plain curl and openssl, no third-party action, no permissions, a 5-minute limit; a failure is a red run and an email.

### Changed
- **Link previews** use a 1200 by 630 picture (95 KB, was 1280 by 640 and 268 KB), the size LinkedIn, X and email clients expect.
- **README screenshots** retaken from the live site in the current look, as JPEG (155 to 180 KB each).
- A target return or First Chicago rate above 200% a year is treated as a typo: 200% is used and the deal notes say so, instead of an exit value of "n/a".

### Under the hood
- Tests: `tests/site-extras.test.mjs` (the 404 page and the uptime check), the AI notice in `tests/browser/verify_2026_10_test.py`, the return cap in `tests/verify-2026-10.test.mjs`, the new preview size in `tests/browser/logo_test.py`.

## v5.0.9: 2026-11-02

HTTPS everywhere. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Security
- **The site is https only.** With "Enforce HTTPS" on, http://vcr2.app, http://www.vcr2.app and the old GitHub Pages address each go to https://vcr2.app/ in one permanent redirect (certificate valid for vcr2.app and www.vcr2.app until 21 January 2027). GitHub Pages cannot send an HSTS header, so the redirect (and, as a backup, the page's own move to https) is what keeps a visit on https.
- A new test, `tests/own-site-https.test.mjs`, fails if any published file names the site over plain http or at the old GitHub Pages address, and checks that the canonical address, the link-preview image, robots.txt and sitemap.xml all use https://vcr2.app/.

## v5.0.8: 2026-11-02

Three display-only metrics. Scoring is unchanged (rubric 5.0.0, same run IDs for both examples, whatever the new settings say).

### Added
- **Sales efficiency**: net new ARR ÷ sales and marketing spend, last twelve months. Northwind 0.47 (flagged), Halcyon 1.33.
- **Churn mix**: logo churn ÷ revenue churn. Below the threshold, revenue leaves faster than customers do, so the larger customers are going. Northwind 1.04, Halcyon 0.79 (flagged).
- **Down-round risk**: the ARR the next round needs to match today's post-money (post-money ÷ your next-round multiple), next to the ARR projected for the month runway falls to six months. Northwind needs $7.50M and projects $6.82M (down-round risk); Halcyon needs $4.00M and projects $10.77M.
- All four figures are in the report under All metrics, with their formulas and flags. The two thresholds (0.5 and 0.8) and the next-round multiple (10x) are your assumptions, not market statistics, and can be changed in the Studio under Scoring constants. They change no score and no run ID.

### Under the hood
- The build also joins the lines that cannot be read differently once joined (after `{ , ; ( [` and before `} ) ]`), never inside a string, template or regular expression; every other line break stays. The page is 248.5 KB compressed with the new metrics (budget 250).
- Tests: `tests/display-metrics.test.mjs` (32 checks: both examples recomputed, flags, the owner's settings, missing inputs, no score or run ID change), `tests/browser/display_metrics_test.py` (the report rows), and six new cases in `tests/jsstrip_test.py`.

## v5.0.7: 2026-11-02

Scoring is unchanged (rubric 5.0.0, same run IDs).

### Added
- **An About page**, from the main menu (under "Library & benchmarks") or the address vcr2.app/#about: who built VCR2 and why, in the owner's words, set as a short editorial page (a larger lead line, a comfortable reading width), with buttons to email him (the address is shown on the button, and "Copy the address" copies it), and links to his GitHub and LinkedIn (they open in a new tab and send no referrer). Same look as the rest of the site, no photo, nothing loaded from another site, and it never appears in the printed memo.
- Tests: `tests/browser/about_test.py` (menu and address, one heading, the text, the links, copy, keyboard and focus, phone width, no outside requests, no console errors, absent from print).

## v5.0.6: 2026-11-01

Fixes from a full verification of the site. Scoring is unchanged (rubric 5.0.0, same run IDs for both examples).

### Fixed
- **A typed figure is now read the same way in every browser and language.** The number fields were browser number fields, and each browser cleaned the text before VCR2 saw it: Chrome and Edge read "98,8" as 988, Firefox dropped "98,8", "1 200 000" and "12%" (and in French even "98.8"), Safari in French read "4,200,000" as 4.2. The fields now pass what was typed through VCR2's own number reader, the one the file importers use: 98,8 and 98.8, 1 200 000, 12%, 1.2M, 250k and (5) all work. Text that is not a number, or that reads two ways ("1,200" could be 1200 or 1.2), is not used, and the field says so in red under it.
- **"0,125" is a decimal.** The shared number reader took a leading "0," or "0." group for thousands, so "0,125" became 125 (also "€0.125" and "0.125" in a European file). A thousands group never starts with 0.
- **Amounts in two currencies are no longer added silently.** A ledger with both $ and € amounts still loads, with a warning that the amounts were added as written, without conversion.
- A deal input below zero now says "was -5, below 0; 0 was used" instead of "outside 0 to Infinity".

### Security
- **Plain http moves to https.** The live site answered on http://vcr2.app without moving to https. The page now moves itself to https as a backup (local test servers are left alone); the hosting setting "Enforce HTTPS" should also be on.

### Added
- `robots.txt`, `sitemap.xml` and a canonical address in the page, for search engines.

### Under the hood
- The Browser tests workflow already had a 30-minute job limit and a 5-minute limit per suite; each step now has its own limit too (install 8, suites 15, screenshot tour 8 minutes). The runs that looked stuck had finished green in about 7.5 minutes (5 minutes of suites, then a 2-minute screenshot tour).
- The page size budget is 250 KB compressed (was 248): the fixes above need about half a kilobyte. The page is 248.4 KB.
- Tests: `tests/verify-2026-10.test.mjs` (27 checks) and `tests/browser/verify_2026_10_test.py` (typing in English and French browsers, the field messages, the redirect, the canonical address, robots and sitemap; `VCR2_ENGINES=chromium,firefox,webkit` runs the typing checks in all three engines).

## v5.0.5: 2026-10-28

The home page now shows a demo video. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Added
- **A demo video on the home page**, between the first screen and the figures row: "VCR2 in under three minutes", a 2 minute 43 second guided tour of the Series A example, from the raw files to the questions you put to the founders. A round play button sits on a poster of the report; a new "Watch the demo" button next to the two start buttons scrolls to the video and plays it. Captions are included (CC button in the player), and the video can be downloaded under the player.
- **Nothing is loaded until play is pressed.** The video is not fetched on page load (only a small poster is), it never starts by itself, and it is served from the site itself like everything else. If it cannot be loaded, the page says so in plain words and the play button comes back.
- The browser security policy gained `media-src 'self'`: video and captions only from the site itself. A test plants a video and an audio file from another host and checks the browser refuses them.
- The live site check (every six hours) also compares the video, its captions and its poster with the repository.
- A size budget for the video folder (30 MB), so a large file cannot be added by accident.

### Under the hood
- The build strips a few more pointless spaces in code (before `{`, after `)` or `}` before a word, after a colon, and between `if`, `for`, `return` and the `(`), never inside a string, template or regular expression; `tests/jsstrip_test.py` covers each rule. Four unused style rules and six unused tokens were removed. Together they kept the page inside its size budget with the new section.
- Tests: `tests/browser/demo_video_test.py` (29 checks: the files, streaming layout, no download before play, both play buttons, keyboard, failure message, phone layout, and in a browser that can decode H.264 real playback and caption timing).

## v5.0.4: 2026-10-26

A new look on every page, "golden warmth and soft pastels". Look and feel only: scores, run IDs, data flow and element IDs are unchanged (rubric 5.0.0).

### Changed
- **The page**: ivory with a soft brass glow top right, fine paper grain and three pastel lights (sage, apricot, butter) drifting slowly. On phones the lights stand still and nothing is blurred, so scrolling stays smooth.
- **Cards, panels, tables, dialogs, toasts and banners** are frosted ivory with 20 px corners, a gold hairline and a soft green shadow; the main ones (the home page example, the report header, dialogs, the Studio sign-in) carry a second gold ring. Cards you read one by one lift a little under the pointer. Figure tiles carry a thin bar on top: gold, emerald when the figure is good, coral when it is a warning.
- **Buttons are pills**: the primary one deep green with a light sheen every 5 s, the others with a brass edge that turn green under the pointer. Tabs, icon buttons, chips and the current section in the sidebar speak the same language. A chosen chip, a figure taken from the ledger and a received checklist item carry an emerald check.
- **Fields** are rounded with a soft hover and a brass focus ring; the form groups its fields in frosted cards and the page navigation floats at the bottom as a pill bar.
- **Colours**: deep green, brass and ivory stay the identity; emerald marks good values and coral marks mismatches, warnings and flags. Every text colour passes WCAG AA in light and night (the night theme was adapted to match).
- **Motion** (transform and opacity only, none under "reduce motion"): each page fades up in a cascade when it opens, and the headline word shimmers slowly in gold.
- **Headline figures count up** to their value when they first appear (report tiles, score, gate and finding counts, form progress, section counters, verification and library figures, and the home page example counting from 134% down to 98.8%), once per figure per page view. The true value is in the page text from the start and never changes: the counting digits are drawn over it, so screen readers, copy, print, the memo, exports, the library and every test see the exact figure.
- **Corners**: round is now the built-in shape; the Studio (Look & feel) still offers softly rounded and square.
- The print memo stays plain: white paper, no lights, no blur, no motion. The three print stylesheets were merged into one that uses named print colours.

### Fixed
- In the night theme, "Score withheld" in the report header was drawn in the page colour and could not be seen.
- An invalid healthy-range row in the Studio was reported in a pale pink that was unreadable on ivory; it now uses the coral text colour.

### Under the hood
- Every colour and corner in the component stylesheets comes from a token (`tests/browser/motion_test.py` fails on a hard-coded one). 287 declarations that a later identical rule always overrode were removed (screenshots before and after are identical), and the build strips more spaces in code, so the page stays inside its size budget.
- Tests: `tests/browser/motion_test.py` (20 checks); updated expectations for the new look in `comfort_test.py`, `config.test.mjs` and `jsstrip_test.py`.

## v5.0.3: 2026-10-26

A security release, from a full audit of the site. No weakness that could expose a visitor's data was found; this release adds walls behind the ones that already held. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Security
- **Script blocks run only if they are the page's own.** The security policy now lists the SHA-256 fingerprint of each script in this build (`build.py` computes them). An injected `<script>` element, a `javascript:` link or a script inside a frame is refused by the browser, even if text ever slipped past escaping. The policy is now the first thing in the page and also refuses every frame.
- **The Studio's GitHub token can only reach this repository.** Owner and repository names must be plain names, never a path or a `..` step, and a branch name may not hold one either, whatever a configuration file says.
- **The live site is watched.** Every six hours a GitHub check (`tools/live_check.py`) confirms that https://vcr2.app/ serves exactly the files in this repository over a valid certificate. A hijacked domain or a page changed outside the repository makes it fail, and GitHub emails the owner. SECURITY.md says what to do then.
- **Exact test tool versions in CI.** The browser workflow installs Playwright from `requirements.txt` instead of the latest release.

### Tests
- `tests/browser/xss_sweep_test.py` (72 checks): hostile markup in a shared deal file, ledger and financials files and their names, the resume card, the library (backup, CSV, AI import), AI replies (extraction, memo), the published configuration, a configuration imported into the Studio and the Studio's history; every report view, the memo, the founder email, the library and all 29 Studio tabs and their editors are opened. Nothing planted may run or appear as live markup.
- `tests/browser/csp_test.py` (20 checks): the policy as the browser enforces it, against planted scripts, links, frames, requests, image beacons and framing by another site.
- `tests/browser/live_check_test.py` (6 checks) and `tests/security-round3.test.mjs` (repository names, and the formula interpreter against property access, calls, deep nesting and overflow).

## v5.0.2: 2026-10-25

### Changed
- **The site now lives at https://vcr2.app/.** The link-preview image address (`site.json`), the README and the Studio guide use it. The Studio still publishes to the same repository, so nothing changes for publishing.
- **A new logo: the VCR2 seal.** It marks the sidebar, the browser tab (favicon, with an Apple touch icon), the README header (with a dark-page variant) and the link-preview picture (1280 by 640). The files are in `assets/logo/` and are loaded from the site itself: no third-party request, and the page itself got smaller because the old inline mark and the data-URI favicon are gone.

## v5.0.1: 2026-10-21

A patch: plainer wording, an autosave that cannot lose your work, and one button to start clean. Scoring is unchanged (rubric 5.0.0, same run IDs).

### Changed
- **No dashes in the text.** Em dashes, en dashes and spaced hyphens used as sentence dashes are gone from everything you can read: labels, help, toasts, errors, the report, the memo (screen, print and Markdown), the founder email, the exports, the Studio, the home page, the README and the other documents. Sentences were rewritten, not just searched and replaced: asides are in parentheses, ranges read "5 to 10", and an empty value reads "n/a" everywhere. The built-in voice of the AI memo now also says not to use em dashes or en dashes. A test (`tests/browser/dash_test.py`) fails if one comes back.

### Fixed
- **An example can no longer replace your draft.** Opening an example used to overwrite the saved draft. Examples now live in memory only, autosave is off while one is open, and a note says "Example data, not saved". Going back to the home page closes the example and your own draft is intact.
- **Resuming is obvious.** When a draft exists the home page shows a "Continue your assessment" card with the company name, how much of the form is filled and when it was last edited. Nothing jumps by itself. The top bar shows a quiet "Saved in this browser" with the time.
- **A ledger too large for browser storage** now gets a plain message: what was saved (answers, notes, assumptions), what was not (the uploaded ledger), and that Export .json keeps everything.

### Added
- **Reset all inputs**, on the home page next to the Continue card and at the bottom of the sidebar (the "New assessment" button on the report does the same). The confirmation lists exactly what is deleted and says it does not touch the library, the Studio settings, the theme, the text size or the AI key. It also stops any simulation still running, so no old report comes back.
- Tests: `autosave_test.py` (30 checks), `dash_test.py` (7 checks).

## v5.0.0: 2026-10-21

A rebuild of how companies are scored and of how the site looks, found and checked by independent reviews. Rubric **5.0.0**: scores change, mostly downwards by 5 to 10 points on the same inputs because figures without a source now count for less; the order of companies is broadly kept; four companies move past others (the leaky-bucket and subsidised-marketplace archetypes rise above the flat and the burning ones, and the clean seed AI example falls below the Halcyon sample).

### Scoring
- Lower-is-better metrics use the mirrored curve the documentation always described (100 / 72 / 45 / 0).
- Boundary cases are scored instead of dropped: a company that is not burning, burns with no growth, has no gross profit or no churn can no longer score higher than a better one.
- Evidence now changes the score: good figures without a strong source are pulled towards 50, bad news is taken as stated, and inputs behind a failed check count as barely evidenced. Owner setting: off, gentle (default) or strict.
- CAC payback and LTV use new-customer contract value; LTV lifetime is capped at five years (setting); burn multiple uses twelve months of burn when monthly financials are loaded.
- Related metrics share their weight (cap of twice the largest, setting).
- AI applications have their own gross-margin ranges.
- Every score is explained: “What drove this score” and the score before and after the evidence adjustment.
- A stated figure against a computed zero is a discrepancy; the stage-mismatch flag fires earlier.

### Fixed
- **Found by an outside review of the first release candidate (2026-10-15):**
  - The "Odds of next-stage bar" tile and the Runway tab no longer stay at "simulating in the background…" for good: a worker answer that arrives before the report is stored is kept and swapped in, the AI memo waits for the simulation, and a worker that has not answered after ten seconds is replaced by the same calculation run on the page (`tests/browser/sim_refresh_test.py`, 66 checks, http and file://).
  - One name per concept: **Form filled** (share of the form's fields entered) and **Scoring weight covered** (share of the rubric the figures reach), in the sidebar, the top bar, the report, the Scoring table and the exports.
  - Counts that explain themselves: the Findings tab says how many discrepancies there are and how many are material and minor; the gate is "N material discrepancies"; the direction-of-errors line says it counts the discrepancies that have a direction.
  - "1786% of the market reachable" and "161% of bottom-up TAM" are now plain sentences ("18 times the whole market reachable in five years", "1.6 times the bottom-up market").
  - The static page no longer names an old rubric; the Markdown export date is "15 Oct 2026"; a ledger or financials file that is refused keeps its reason under the drop zone, not only in a toast; the link-preview image address comes from `site.json` (so it follows your own domain) instead of being typed into the page.
  - The build also drops the spaces after commas and around `=` and `=>` in code (strings, templates, regular expressions and comments untouched): the page is 20 KB smaller (`tests/jsstrip_test.py`).
- **Found by the end-to-end company tests (2026-10-14):** a SAFE line that cannot be read is named in the deal notes instead of being dropped, and the SAFE list is a text area (it said "one per line" in a single-line box); a form with no revenue, no cash and no burn no longer gets a 120-month runway and a Strong score; the overview tiles say "no growth" and "not burning" instead of 99.00 and 120 months; invoices on two annual billing dates are read as a ledger.
- **Accessibility (axe-core scan, 2026-10-14):** every field has a name, every page has one h1 and no skipped heading level, navigation landmarks are named, scrolling tables can be reached by keyboard, the cohort heatmap and the status text read at 4.5:1 in both themes. A second pass closed the last findings: every strip of report tabs keeps a keyboard stop, empty table headers carry a hidden name, headings never jump from level 1 to 3, and tables with the same name are numbered; the scan now finds nothing.
- **Runway simulator:** a simulated path that reached the next-stage bar could never run out of cash, so fast-burning companies showed “36+ months”. Cash-out is now the first month cash goes below zero, whatever revenue did.
- **A list of SAFEs** (amount, cap, discount per line) converts each at its own price; before, one aggregate cap approximated them and understated the SAFE stake in a tenth of cases.
- **Deal inputs** that are impossible (a negative preference, a pool of 100 %, a prior stake of 150 %, a dilution of 120 %…) are kept inside what a deal can be, and the report says what was changed.
- **Default alive** now holds expenses flat, as Paul Graham's test does (setting to let them grow); before, expenses grew at their recent rate under the same name.
- **Exit waterfall:** the unallocated option pool is no longer paid out as if it were common stock; its share goes pro rata to the issued shares (setting under Scoring constants → Returns).
- **SAFEs and notes:** post-money SAFEs are diluted by the option-pool top-up, as in YC's document; the note discount formula; no silent 60 % clamp; the note cap is measured on the existing shares (setting); the SAFE cap field asks for total amount ÷ Σ(amount ÷ cap).
- **File readers:** European numbers (1.200), day-first dates, French abbreviated months, quarterly columns, lists of invoices and cash-flow columns with a fundraise are no longer misread.
- **Forensics:** far fewer false alarms on clean ledgers (one-month customers 45 % → 7.5 % on flat ledgers, final-month spike 15 % → 7.5 %, cohort decay 17.5 % → 0 %) and a pull-forward split over two months is now seen without flagging fast-growing honest companies (7 to 14 % net monthly growth: 0 of 40 clean ledgers flagged, before 18 % to 95 %); the optimism test counts related discrepancies once.

### Privacy and security
- No Google Fonts request: the fonts are served from the site (SIL Open Font Licence). The tour reports zero third-party requests.
- AI memo drafting is opt-in; before, a stored key sent the deal's figures by default.
- GitHub Actions pinned to commit SHAs, read-only permissions.

### Design
- **One identity, Private bank** (from the owner's style template): an ivory page and sidebar, deep-green ink and buttons, thin brass hairlines, Fraunces for display and figures and IBM Plex Sans for text (four self-hosted files), garnet kept for risk, and a night theme. The default theme is light, whatever the visitor's device prefers ("follow the device" is a Studio option). A double frame and a diamond divider appear only on the home page, the report header and the printed memo.
- **Compact and readable by design**: a 75% page scale (measured against the first approved look: the same screens are 30% shorter, the sidebar 26% narrower, spacing and control heights 25 to 35% smaller, text 19% smaller because it stops at the floors) with floors for the type: body text 16 px, form labels and table text 14 px, table headings and help text 13 px, nothing smaller than 13 px on screen, line height 1.6. One spacing scale (6, 12, 18, 30, 48 px), one-column forms with 39 px fields, and a quiet "5 of 12 filled" line. Secondary fields sit behind "More options", secondary table columns behind "Show details", secondary report views behind "More views", and AI assist and consistency detail behind a disclosure in the sidebar. Every empty field shows an example and every group a one-line guide.
- **Retractable sidebar**: a "Menu" button in the top bar (and Alt + M) hides the left menu so the form has the whole width. While it is hidden the top bar keeps the coverage percentage and a "Sections" list to jump between evidence sections; Previous and Next stay at the bottom of each section. On a phone or tablet the menu is a drawer that closes when a section is picked. The visitor's choice is kept in their own browser only; the owner sets the starting state in Studio > Look & feel > Sidebar on start.
- **Text size and page scale**: Normal (default), Large or Extra large text, and a page scale of 75% (default), 90% or 100%, set in Studio > Look & feel; each visitor can change the text size with the "Aa" button.
- New home page built around a real finding from the sample; icons instead of emoji; report tabs and navigation work with the keyboard.

### Owner Studio
- **Edit any text on the site**: click any wording and rewrite it; the change applies to the page, the memo, the markdown report and the founder email.
- **Scoring constants**: the scores at the four anchors, the cap on yes/no points, coverage for full weight, how withheld metrics are treated, the audited-tag cap, confidence cut-offs, the likely-range formula, display thresholds, exit growth floors, AI model names. Each shows its built-in value and a way back.
- **Built-in metrics are fully editable**: replace the calculation, move to another dimension, limit to business models, change the unit, edit banded ranges.
- **Add scoring dimensions and stages**; business models can start from a built-in one; choice fields can be scored; details of built-in items (quick picks, deal-breaker text and trigger, red-flag severity, checklist category, yes/no wording) are settings.
- Forensic thresholds, deferred-revenue, cash-vs-raise, concentration and every form-vs-ledger tolerance are settings like the other triggers.
- **Safety**: undo and redo, reset per item and everything, a list of what differs from built-in (also a sentence on every report), a review with the change list and the effect on the two examples before publishing, publish history with load-into-draft, an advanced JSON editor with live validation, and a fallback to the built-in rules if a setting ever breaks the engine.
- **Look & feel**: accent, frame, divider, default theme, text size, corners, the size of titles, figures and questions, which report views are in sight, and your own ink and line colours with a contrast guard.
- **Metrics measured together**: the groups that count as one signal are a setting (Weights & rules), next to the overlap cap.
- `docs/EDITING.md` lists what is and is not a setting.

### Questions, numbers and sources
- **Every generated question says what you do if it stays unresolved** (the lever): a built-in wording per question family, which you can change per family or per built-in deal-breaker, check and red flag, and on your own questions. It appears in the report and the memo and never in the founder email.
- **Numbers**: "1.200" with a currency sign, or with several dot groups ("1.200.000"), is read as a thousand-separated amount; a bare "1.200" or "1,200" is flagged as ambiguous instead of guessed. Text numbers in a saved assessment are read once with the same rules; ones that cannot be read are dropped and listed.
- **AI extraction**: a value is accepted only with the line of the source it came from; numbers returned as text follow the same rules; every refused value is reported with its reason.
- **Run hash**: computed over canonical numbers, so "1200000", "1200000.0" and "1.2e6" give one hash. It is now 16 hex digits (64 bits) instead of 8, so two different runs almost never share one. Run IDs written by earlier versions are not recomputed: a library entry saved before 5.0 keeps its 8-digit ID and is no longer recognised as the same run ("already in the library", and the comparison that leaves a company out of its own peer list). Saved assessments and drafts open unchanged.
- **Studio**: section descriptions can be renamed; a stage's weights have their own way back; the sign-in page says to use a 7-day token limited to this repository with Contents read and write only.

### Known issues
- **The longest task while the page loads is 344 ms under a 4x CPU slowdown (target 100 ms).** Largest contentful paint is 1.19 s (target 2.0 s). Fixing it means loading the Studio, the spreadsheet reader and the exports on demand, which ends the single-file page; this is the first job of v5.1.

### Performance
- The Monte Carlo simulation runs in a background worker and gives the same numbers; assessing a company takes 12 to 20 ms instead of 57 to 67 ms. Measured before and after.
- The generated page is about 50 KB smaller than the first v5.0 builds (comments and indentation removed from the scripts; the stylesheet is compacted and 72 unused and 662 overridden rules are removed, with a browser test that every rule still means the same; the readable sources are in `src/`).

### Security and privacy (additional)
- The AI key is kept in the tab only unless "Remember this key on this computer" is ticked; it is never in a draft, export or library.
- A library backup is rebuilt from a whitelist, so a malformed one cannot break the app.
- A Content-Security-Policy and a no-referrer policy; a spreadsheet that inflates beyond a budget is refused; very long numeric cells are refused; the Gemini key goes in a header; formulas over 1,000 characters are refused instead of being cut.

### Tests
- 400+ tests: 16 fictional companies with expected orderings, property tests, old-configuration fixtures, importer, forensic and deal-convention suites; browser suites run by one command; CI checks that `index.html` is a fresh build and enforces a size budget.

## v4.3.1: 2026-09-28

### Fixed
- The rubric version shown in the sidebar and on every report now reads **4.3.0**, matching the scoring changes shipped since 4.0 (it still read 4.0.0). Two reports with the same inputs and the same rubric version always have the same score.
- The home page understated the engine: it computes **65** derived metrics, not "40+".
- `build.py` works whether the source files sit in `src/` or next to the script.

### Added
- Link previews for the live site (Open Graph and Twitter cards): sharing the link on LinkedIn, iMessage, Slack or WhatsApp now shows the title, a description and the preview image.

## v4.3.0: 2026-09-24

Everything that decides how a company is judged can now be changed from the Owner Studio, without touching code.

### Added
- **Start page** in the Studio: pick what an investor told you (“a different value is healthy”, “this should stop a deal”, “a red flag should fire earlier”…) and land on the right screen. The tabs are grouped into *How companies are judged*, *Add your own*, *Built-in items* and *Site*.
- **Deal-breakers of your own**: a condition that withholds the score while it is true, with the reason, the question for the founders and its place on the risk map. They appear at the top of the report, the memo, the question list and the founder email.
- **Scored answers**: the score each choice earns (SOC 2 status, financial statement quality, switching cost, pricing action, regulatory model, how essential the product is), its weight, and the points of every yes/no answer.
- **Defaults & assumptions**: years to exit, target return and case probabilities by stage, the First Chicago rate, how fast growth slows in each case, the downside multiple, exit multiple, dilution, option pool, further rounds, the runway simulation, the stage ARR ranges and how much each source of evidence counts. Field hints quote the values in force.
- **Red-flag triggers**: every number behind every built-in red flag and strength, and the term-sheet norms (preference, board seat, pool top-up, conversions).
- **Check tolerances**: how far a stated figure can be from the computed one before it is a minor inconsistency or a material contradiction, for each built-in check.
- **Benchmark data**: publish medians and quartiles with their source, one at a time or by pasting rows; every report shows where the company sits (bottom quartile to top quartile).
- **Business models of your own** (hardware, consumer, biotech…), offered on the setup page; your inputs and metrics can be limited to them.
- **Checklist categories of your own**, and renaming of built-in sections, dimensions, red-flag titles, deal-breaker titles and checklist items.
- 178 engine tests.

### Changed
- The rubric version ignores the order in which items were switched off or edited: the same configuration always gives the same version.
- The Studio shows the value the site will actually use when a default is out of range, and refuses inconsistent stage ranges and all-zero probabilities.

## v4.2.1: 2026-09-24

### Added
- **Healthy ranges** tab in the Studio: every scored metric with its “good” bar at each stage in one table, a search box, and an editor that reads your values back in plain language, shows the built-in values alongside, and records why you changed them. Reports mark owner-set bars as “your standard”, with the reason on hover.

## v4.2.0: 2026-09-24

### Added
- **VC Method and First Chicago returns**: downside, base and upside exit cases with probabilities; multiple and IRR for each and probability-weighted; the post-money a target return justifies on the success case (VC Method) and on the probability-weighted value (First Chicago); the exit needed for the target return. Every default is shown and editable in the new **Exit scenarios** section.
- **Term-sheet review** against market standard: preference and participation (now with an optional cap), anti-dilution, dividends, redemption, pay-to-play, board control, pro-rata, information rights and board seat, plus the pool top-up and conversions.
- **Convertible notes** with simple accrued interest, converting on the pre-money at the lower of cap and discount; **capped participating preferred** in the waterfall, with exact convert-or-stay decisions for every class.
- **Gross burn**: runway if revenue stopped, and a new consistency check that gross burn − revenue equals net burn (29 checks).
- **Product-market fit and team signals**: Sean Ellis survey (scored, withheld below 30 responses), NPS, how essential the product is, main source of defensibility, patents, why now, years the founders have worked together, technical founder.
- **Tax and finance hygiene**: unpaid taxes gate the score; commingled funds, a missing 409A, D&O insurance and open-source review are recorded.
- **Risk map**: every signal grouped into product, market & timing, execution & team, financial & reporting, legal & regulatory, deal & structure, on the overview and in the memo.
- **Diligence checklist by stage**: ~60 items in ten categories, pre-filled from inputs and uploads, tracked per item, exported to the memo, Markdown and JSON, and extendable from the Studio.
- 11 new patterns (off-market terms, missing investor rights, price vs. target return, weak/strong product-market fit, discretionary product, unproven moat, new founding team, no technical founder, finance hygiene, no "why now").
- 113 engine tests, run in CI on every push.

## v4.1.0: 2026-09-24

### Added
- **Owner Studio** (`/#studio`): add evidence fields, formula metrics (scored or informational), stated-vs-computed checks, conditional questions, patterns and document requests; switch off or rename any built-in item; retune thresholds, weights, sample-size minimums, the next-stage ARR bar and the score-blocking rule; edit the home-page texts. Drafts preview in the owner's browser only and publish to the live site by committing `radar-config.json` through the GitHub API. Access is limited to the repository owner with write access, and publishing refuses to overwrite a newer revision.
- **Safe formula language** with arithmetic, comparisons, `and`/`or`/`not`, `min max abs round sqrt has coalesce if`, text comparisons and three-valued logic, so missing data is never treated as zero. Live validation in every formula box.
- **Excel upload** (.xlsx/.xlsm) for the ledger, monthly financials, narrative files and library import, read by a dependency-free reader in the browser (shared and inline strings, date formats, 1904 dates, percentages, formulas' cached values, best-sheet selection).
- `radar-config.json`, `docs/STUDIO.md`, an Excel version of the example ledger, and configuration tests (81 engine tests in CI).

### Changed
- The rubric version now records any configuration that changes scores (`4.0.0+cfg.xxxxxx`).
- The founder email always includes the owner's own questions and document requests.
- Opened assessments, drafts and library backups are validated field by field before use, and simulation settings are bounded.

## v4.0.0: 2026-09-24

A rebuild of the engine around the company's own data.

### Added
- **Customer revenue ledger**: wide or long CSV, monthly MRR bridge that closes to the dollar, true cohort NRR/GRR and logo retention, cohort heatmaps (dollar and logo), cohort-quality trend, concentration (top 1/5/10, HHI), and one-click filling of the evidence form with provenance.
- **Forensics**: nine tests on billing data, each with its method and limits.
- **Monthly financials**: CMGR, acceleration, burn trend, expense growth.
- **Projections**: default-alive test and a seeded 4,000-path Monte Carlo with fan charts, runway distribution and capital needed at p50/p80.
- **Deal & returns**: pool shuffle, SAFE conversion, effective pre-money, ownership to exit, fund-returner test against bottom-up TAM, liquidation waterfall and payoff chart.
- **Pattern library**: 20+ compound risk and strength patterns, and a binomial optimism test on the direction of discrepancies.
- **Evidence tags** on every field, feeding an evidence-strength measure and the confidence band.
- **Business-model modules** for AI applications, marketplaces, fintech and SaaS.
- **Sensitivity**: tornado chart and "what would need to be true for 70+".
- **Library**: saved runs, CSV import, AI-structured import with review, percentiles against your own deals, rubric calibration on your library, change tracking between runs, JSON backup.
- **Exports**: print-ready IC memo (PDF), founder email, JSON export/import, Markdown.
- Model-name override for AI providers; engine tests and CI.

### Fixed
- Magic number was multiplied by four twice (net new ARR is already annualised). It now equals net new ARR in the quarter ÷ prior-quarter S&M.
- The "good" bar shown for lower-is-better metrics now matches the value that actually scores 72.
- Setup page layout for company name and date.

## v3.0.0
- Deterministic, versioned rubric; stated-vs-computed checks; stage calibration; provenance on extracted fields.
