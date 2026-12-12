# Log (newest first)

## 2026-12-12 — Iterations 18–19: upkeep

- Pulled, ran tests (83 passing), e2e (green at both widths) and `npm audit` (0 vulnerabilities). No changes needed.
- Cadence slowed from ~20 min to hourly: the product is ready for MC's conversations and reviews, and idle checks add nothing. Back to ~20 min as soon as there is feedback to act on (reviewer notes in REVIEW.md, interview results, or a request from MC).

## 2026-12-12 — Iteration 17: independent accuracy review, reviewer checklist

Shipped
- `REVIEW.md`: generated checklist for the human safety reviewer (every point with its citation as a tick box, sources, notes space) with 11 open questions at the top. `src/review-sheet.js` regenerates it; a test fails if it is stale.
- An independent review agent read all 29 talks (EN + ES). It found the library largely accurate and flagged fixes, all applied in both languages:
  - Trenching: trenches under 5 ft also need protection if a competent person sees signs of a possible cave-in (1926.652(a)(1)(ii)); the old wording implied they never do. Summary updated too.
  - Ladders: when the 3 ft extension isn't possible, secure the top to a rigid support and provide a grab rail (1926.1053(b)(1)); the old wording was incomplete.
  - Power lines: a dedicated spotter is one of the options under 1926.1408(b)(4) for cranes, not "required".
  - Aerial lifts: "not to a nearby pole or structure" cited to 1926.453(b)(2)(iii).
  - Fall protection: alternative anchors need a complete system with a safety factor of two under a qualified person's supervision (1926.502(d)(15)).
  - Cold stress: call 911 right away if shivering stops or the person is confused or drowsy.
  - Stairways cite 1926.1052(a)(7); confined-space permits cite 1926.1204–1206; struck-by seat rule cites 1926.601(b).
  - Spanish: "lanyard" now "eslinga (cabo de amarre)" (was "línea de vida", which is a lifeline); "sosténgalos" (hold) for earplugs; "trabajo en caliente" for hot work; "después de un tiempo fuera" instead of "de vacaciones"; clearer pull-down stair wording.
- Tests: 83 passing; e2e green.

Next
- Nothing urgent in the code. Wait for MC's conversations (LAUNCH.md) and the safety/Spanish reviews (REVIEW.md); apply their feedback when it comes.
- Low-effort upkeep each iteration: pull, run tests + e2e, check nothing regressed.

## 2026-12-12 — Iteration 16: counter flyer

Shipped
- `/flyer`: one-page letter-size flyer, English + Spanish, for supply-house counters and job trailers (LAUNCH.md channel). Lists 8 core talks in both languages and a large QR code. Nothing on it goes stale: the QR points to `/go`, a stable short link that redirects to this month's free talks in the reader's language (Accept-Language).
- `npm run flyer` renders it to `dist/flyer.pdf` (set `BASE_URL` to the real domain first so the QR is right). Checked it renders to exactly one page.
- Tests: 82 passing; e2e green (flyer included in the phone/desktop no-scroll check).

Next
- Content and product are ahead of the business; the next real step is MC's ten conversations (LAUNCH.md). Keep iterations to verification and small polish:
  - Re-read all 29 talks once, EN and ES, for consistency and any claim without a citation.
  - Make sure every unverified item is collected in one place for the safety reviewer.

## 2026-12-12 — Iteration 15: confined spaces talk (29 talks)

Shipped
- "Confined Spaces: Attics, Crawlspaces and Vaults" (1926.1202 definitions, 1926.1203(a) competent person identifies spaces, 1926.1204/1209/1211 permit program, attendant, rescue). Written to match OSHA's residential fact sheet (OSHA 3914) and FAQ: most attics with a full door or pull-down stair are not confined spaces; residential spaces are rarely permit-required but can be (extreme heat, exposed live wiring). Adds CO from gas tools and "don't go in after a downed coworker".
- New activity "Attics, crawlspaces, vaults, tanks"; in electricians' default checklist.
- The content test caught three cited sections missing from the talk's sources; added them.
- Library: 29 talks. Static export 148 pages. Tests: 81 passing; e2e green.

Unverified
- Section titles for 1926.1204, 1926.1209 and 1926.1211 are from memory of Subpart AA's structure (definitions and attendant/rescue terms were confirmed via eCFR search results).

Next
- Content is ahead of the business. Prefer polish that helps the first ten conversations: e.g., a one-page printable "leave-behind" PDF/flyer (EN/ES) for supply counters with a QR to the free talks.
- Otherwise idle-check: run tests, look for regressions, keep LOG current.

## 2026-12-12 — Iteration 14: PPE and lead talks (28 talks)

Shipped
- "PPE Basics: The Right Gear, and Who Pays for It" (1926.95(a), (d)(1)–(5), 1926.96): employer pays for required PPE except non-specialty safety-toe boots and prescription safety glasses worn off-site; specialty gear (e.g. steel-toe rubber boots) is still employer-paid; replacements too unless lost or damaged on purpose. Payment rules checked against OSHA's PPE payment page and the 2007 final rule.
- "Lead Paint in Older Buildings" (1926.62(c)(1), (d)(2); EPA RRP 40 CFR 745.83, 745.85(a)(3)): PEL, presumed exposure for scraping/sanding/heat-gun tasks, pre-1978 homes need an EPA-certified firm, the 6 sq ft / 20 sq ft minor-repair limits, no open flame, heat guns under 1,100°F, HEPA, take-home lead. EPA thresholds and prohibited practices checked against eCFR/EPA sources.
- New activity "Old paint (buildings before 1978)", in painters' default checklist. Content tests now allow epa.gov and ecfr.gov sources.
- Library: 28 talks. Static export 145 pages. Tests: 80 passing; e2e green.

Unverified
- 1926.96's referenced footwear standards (ASTM F2412/F2413, older ANSI Z41): from memory of the 2009 PPE update; click-check the current text.

Next
- Distracted work / phones talk only if a solid OSHA/NIOSH source can be found; otherwise skip.
- Confined spaces in residential (attics, crawlspaces): 1926 Subpart AA (1926.1200-1213) — research carefully before writing; it is easy to get wrong.
- Keep iterations small; the bottleneck is now MC's conversations (LAUNCH.md).

## 2026-12-12 — Iteration 13: draft terms and privacy

Shipped
- `/terms` and `/privacy` (text in `src/legal.js`), written as a starting point for a lawyer: talks supplement required training; signatures are attendance records, not contract e-signatures; employer owns and can export/delete records; Stripe handles cards; what goes to the optional email and AI providers (never worker names or signatures to AI); retention tied to record-keeping rules; demo accounts deleted after 24h. Both pages show a DRAFT banner and are noindex until `LEGAL_FINAL=1` is set after review. Linked from every page footer.
- Crew sign-in page now says, in EN and ES, that the worker's name and signature are saved for that company's safety records, with a link to the privacy page.
- Tests: 78 passing; e2e green.

Next
- More talks (confined spaces in attics/crawlspaces, lead in renovation, PPE overview, distracted work), each carefully cited.
- Contact email placeholder in privacy page needs MC's support address (NEEDS-YOU).

## 2026-12-12 — Iteration 12: deploy checklist, account deletion, billing portal

Shipped
- `DEPLOY.md`: fresh clone → local run → Fly.io (volume, secrets, single machine, cert) → Stripe test mode (product, keys, webhook events, customer portal, test card walk-through) → live mode → reminders → Search Console. Plus `fly.toml` (volume at /data, /healthz check). Not run against Fly from here (no Docker/flyctl in this container) — marked as such.
- Account page (`/app/account`, owner only): plan, Stripe billing portal for paying customers (card, invoices, cancel), CSV download, and permanent account deletion (type the company name; deletes meetings, signatures, photos, foreman links in one transaction). Paying customers must cancel first. Demo purge now reuses the same delete.
- Tests: 77 passing; e2e green.

Next
- Draft terms of use and privacy pages (clearly marked DRAFT for lawyer review): talks supplement training; signatures are attendance records; data retention; deletion.
- More talks (confined spaces in attics/crawlspaces, lead in renovation, PPE overview, distracted work), each carefully cited.

## 2026-12-12 — Launch kit

Shipped
- `LAUNCH.md` (requested by the orchestrating session): who pays and why $24, where to find the first ten without ads, four message drafts (owner email EN + ES, group answer, insurance agent), a five-question ten-minute interview using the `/demo`, and go / change / stop criteria. Unsourced claims marked (unverified). Nothing sent, no accounts created.

## 2026-12-12 — Iteration 11: fix meeting details, smoother first run

Shipped
- Owner or the foreman who ran a meeting can correct its date, site or leader (bad dates are ignored). The talk and signatures can never change; the record states when details were edited (`meetings.edited_at`, migration included).
- Signup now lands directly on "Recommended talks for this week" with a prompt to create the first meeting.
- Recommender gives this month's picks a small boost, so with no work selected the first suggestion is seasonal (cold stress / ladders in December) instead of alphabetical. Matching the week's work still wins.
- Tests: 76 passing; e2e green at both widths.

Next
- More talks: confined spaces (attics/crawlspaces), lead in renovation (EPA RRP + 1926.62), PPE overview, distracted work.
- The product is feature-complete for a first launch; most remaining value is in NEEDS-YOU (safety + Spanish review, domain, Stripe, hosting). Keep iterations small: content accuracy, polish, and SEO pages.
- Pre-launch checklist doc for MC: exact steps from `git clone` to live on Fly.io with Stripe in test mode.

## 2026-12-11 — Iteration 10: audit-proof records, faster weekly sign-in

Shipped
- Each meeting now stores a snapshot of the talk as presented (`meetings.talk_snapshot`, migration included). Sign page, printout and record use the snapshot, so editing a talk in the library later never changes an old record. The record shows a content version hash and when the meeting was created.
- Duplicate sign-ins (same name, case/space-insensitive) on a meeting are ignored instead of creating a second row.
- The crew's phone remembers the worker's name and language (localStorage, wrapped so private mode still works); next week it's open link → sign → submit. The name stays editable for shared phones.
- Tests: 73 passing; e2e checks name and Spanish are remembered on a second visit.

Next
- More talks: confined spaces (attics/crawlspaces), lead in renovation (EPA RRP + 1926.62), PPE overview, distracted work.
- Owner can edit a meeting's site/leader/date after creating it (typos), never the talk or signatures.
- Look at the whole funnel once more as a new visitor: landing → demo → signup → first meeting; cut any step that isn't needed.

## 2026-12-11 — Iteration 9: shorter work checklist, no-signup demo

Shipped
- Dashboard "What's the crew doing this week?" now shows 7 hand-picked activities for the trade plus the seasonal weather item (heat May–Sep, cold Nov–Mar); the other ~13 sit under "More kinds of work". Checked items always stay visible. Phone dashboard is much shorter.
- "Try a demo" on the landing page (`/demo`): creates a throwaway sample company (roofing, a foreman, 3 meetings over the last two weeks, 3 sample signatures) and drops the visitor on today's meeting with a banner pointing to signup. Demo companies are excluded from reminder emails and purged after 24h (with their meetings, signatures, photos, foremen) each time a new demo starts. `/demo` is disallowed in robots.txt.
- Tests: 72 passing; e2e covers the demo and collapsed checklist at both widths.

Notes
- Anyone can hit /demo repeatedly; each creates a few rows that live 24h. Fine at this scale; add a rate limit if it is ever abused.

Next
- More talks: confined spaces (attics/crawlspaces), lead in renovation (EPA RRP + 1926.62), PPE overview, distracted work.
- Sign page: remember the worker's name on their phone (localStorage) so weekly sign-in is two taps.
- Record page: show talk version/date so audits can see what was presented if a talk is later edited.

## 2026-12-11 — Iteration 8: printout with QR, forklift talk, phone review

Shipped
- Meeting-specific printout (`/app/meetings/:id/print`): bilingual talk + attendance sheet pre-filled with company, date, site and leader, plus the meeting's QR code so workers can sign on their phones from the paper copy. Linked from the meeting page; the paper-sheet photo flow now points to it.
- New talk: forklifts and telehandlers (1926.602(d) → 1910.178(l) training, 3-year evaluation, no one under raised forks, no riders, parking unattended). Library: 26 talks. New activity "Forklifts / telehandlers".
- Phone-width screenshot review of dashboard, meeting, printout, email preview, 404. Fixed: stacked buttons had no spacing.
- Tests: 70 passing; e2e green at both widths. Static export 139 pages.

Unverified
- 1910.178(m)(5)(i) (unattended truck: forks lowered, controls neutral, power off, brakes set): paragraph number from memory; the text matches OSHA's rule, the sub-paragraph label should be click-checked.

Next
- Dashboard: the activity checklist is 21 items long on a phone — group it (e.g. 8 common + "more").
- More talks: confined spaces (attics/crawlspaces), lead in renovation (EPA RRP + 1926.62), PPE overview, distracted work.
- "Try a demo" on the landing page: opens a sample meeting with sample signatures, no signup.

## 2026-12-11 — Iteration 7: weekly reminder email, landing FAQ, plan-next-week

Shipped
- Monday reminder email (`src/email.js`, job in `src/reminders.js`): suggests a seasonal talk for the company's trade that the crew hasn't had in its last 6 meetings, EN + ES titles, one-click "Start this week's meeting", and a warning listing crews with no meeting in over two weeks. Sends via Resend only when `RESEND_API_KEY` + `EMAIL_FROM` are set; otherwise dry-run. Unsubscribe link per company (`/u/<token>`), opt-out honored by the job. Owner preview at `/app/email-preview`.
- DB migration adds `unsub_token` + `email_opt_out` and backfills tokens for existing companies.
- Landing page FAQ (6 questions) with FAQPage JSON-LD for search; links to the guide, this month's picks and the 52-week schedule.
- Meeting page: "Plan next week's talk" button.
- Tests: 69 passing; e2e green at both widths.

Next
- More talks: confined spaces (attics/crawlspaces), lead in renovation, forklifts/telehandlers, distracted work, PPE overview.
- Print view: QR code on the printable talk so a crew can sign on phones from the paper copy (meeting-specific print).
- Error/empty states pass on every app page at 390px; look at screenshots of each.
- Consider a lightweight "demo" button on the landing page that opens a sample meeting without signing up.

## 2026-12-11 — Iteration 6: crew coverage view, "how to run a toolbox talk" guide

Shipped
- Owner dashboard "Last 8 weeks by crew": one row per crew (owner + each foreman), a check per week with a meeting, and days since the last one, colored ok (≤7d) / due (8–14d) / late (>14d), matching the strictest common state rules (WA weekly, CA every 10 working days). Owner only; foremen don't see it.
- Guide pages EN + ES: `/guide/how-to-run-a-toolbox-talk`, `/es/guia/como-dar-una-charla-de-seguridad` — 7-step recipe plus "Are toolbox talks required?" (1926.21(b)(2), OSHA 2010 language memo, 8 CCR 1509, WAC 296-155-110), cited. Targets "how to conduct a toolbox talk" / "are toolbox talks required by OSHA". Linked from the library; in sitemap and static export (136 pages).
- Tests: 64 passing; e2e green at both widths.

Next
- Weekly reminder email design (sending needs an email provider — NEEDS-YOU).
- More talks: confined spaces (attics/crawlspaces), lead in renovation, forklifts/telehandlers, distracted work, PPE overview.
- Landing page: link the guide and trade pages; add an FAQ block (good for search).
- Small UX: "Run again next week" button on a meeting (prefill site/leader, next-best talk).

## 2026-12-11 — Iteration 5: foreman links (multi-crew)

Shipped
- Owner creates a link per foreman (Crew plan; everything unlocked while billing is off). Opening it on a phone signs that device in as the foreman: they plan talks and run meetings, see only their own meetings and records, and cannot export, bill, or manage crews (403). Owner sees every meeting with a Crew column and can turn a link off; the foreman's meetings stay in the records as "(removed)".
- Opening a foreman link clears any owner cookie on that device, so a shared truck tablet can't keep owner access.
- DB migration for existing databases (adds `meetings.foreman_id`), tested against a real old-schema file.
- Pricing copy updated (landing + PLAN.md).
- Tests: 61 passing; e2e covers creating a foreman link and opening it on a phone at both widths.

Next
- Spanish "how to run a toolbox talk" guide page for foremen (SEO + onboarding).
- Weekly reminder email design (send needs an email provider — NEEDS-YOU).
- More talks: confined spaces (attics/crawlspaces), lead in renovation, forklifts/telehandlers, distracted work, PPE overview.
- Owner "compliance at a glance": weeks without a meeting per crew in the last 8 weeks (CA 10-working-day / WA weekly rules).

## 2026-12-11 — Iteration 4: monthly pages, product screenshots, 25 talks

Shipped
- Monthly pages EN + ES (`/talks/month/december`, `/es/charlas/mes/diciembre`): 5 hand-picked talks per month with a one-line seasonal reason; tests forbid heat talks in winter and cold talks in summer. Linked from the library, prev/next month nav, in sitemap.
- Landing page now shows two real product screenshots (crew phone in Spanish, signed attendance record), generated from the app by `node --no-warnings e2e/marketing-shots.mjs` so they stay current.
- 2 new talks: hand tool safety (1926.301), stairways (1926.1051(a), 1926.1052). New "Stairs / changes in level" activity. Library: 25 talks.
- Static export: 134 pages. Tests: 59 passing; e2e green at 1280px and 390px.

Unverified
- OSHA 3080 (Hand and Power Tools) PDF link not click-checked (osha.gov blocked here).

Next
- Owner view across foremen: per-foreman links, so a company with 3 crews sees all meetings.
- Spanish "how to run a toolbox talk" guide page for foremen (SEO + onboarding).
- More talks: confined spaces (attics/crawlspaces), lead in renovation, forklifts/telehandlers, distracted work, PPE overview.
- Weekly reminder: needs an email provider (NEEDS-YOU) — design the email now, send later.

## 2026-12-11 — Iteration 3: paper fallback, live sign-in, 52-week schedules

Shipped
- Paper sign-in fallback: on the meeting page, take/choose a photo of the signed paper sheet; it is downscaled in the browser (max 1600px JPEG) and attached to the meeting's printable record (max 5 per meeting, owner-only).
- Live signer list: the meeting page updates every 4s while the crew signs (`/app/meetings/:id/signers.json`, no signature images in the feed).
- 52-week schedule pages per trade, EN + ES (`/talks/for/<trade>/schedule`, `/es/charlas/oficio/<oficio>/calendario`): one talk a week with heat talks only in weeks 18–38 and cold only in winter, no back-to-back repeats, Monday dates for the coming year. Targets "toolbox talk schedule" / "52 week toolbox talks" searches. Linked from trade pages, in sitemap and static export (104 pages).
- Tests: 56 passing (schedule rules for all 8 trades, photo upload auth/limits/type checks, live feed). E2E covers live signer appearance and photo upload at both widths.

Next
- More talks (confined spaces in attics/crawlspaces, lead in renovation, forklifts/telehandlers, distracted work, hand tools, stairways, PPE overview).
- Monthly/seasonal pages ("December toolbox talks").
- Owner view across foremen: per-foreman links.
- Make the record page a real downloadable PDF? (Print-to-PDF works today; maybe enough.)
- Landing page: show a sample record and a sample phone screen (screenshots) — the product is easier to buy when seen.

## 2026-12-11 — Iteration 2: 23 talks, trade landing pages

Shipped
- 9 new cited talks, EN + ES (`src/talks-more.js`): cold stress, hard hats/falling objects (1926.100), hearing (1926.52/.101), fire prevention + extinguishers (1926.150–.152, .352), boom/scissor lifts (1926.453), safe lifting, chemicals/SDS (1910.1200 via 1926.59), new-site emergency plan + first aid (1926.50), eye/face (1926.102). Library is now 23 talks.
- 7 new "this week's work" activities (cold, overhead work, lifts, lifting, chemicals, hot work, new site) so the recommender can reach the new talks.
- Trade landing pages for SEO: `/talks/for/<trade>` and `/es/charlas/oficio/<oficio>` ("Toolbox talks for roofers", "Charlas de seguridad para techadores"), trade-specific talks first, hreflang pairs, linked from the library index, in sitemap and static export (88 static pages).
- Caught and fixed one of my own errors before shipping: 1926.50(f) requires posted emergency numbers only where 911 is not available.
- Tests: 46 passing; e2e green at 1280px and 390px including the new trade pages.

Next
- Paper sign-in fallback: upload a photo of a clipboard sheet to a meeting.
- Seasonal pages ("December toolbox talks": cold, ice, holidays/distraction) and a "52-week schedule" per trade (strong search term).
- More talks: confined spaces in residential (attics/crawlspaces), lead in renovation, forklifts/telehandlers, trench-adjacent utilities, distracted work/phones, PPE overview, hand tools, stairways.
- Meeting page: auto-refresh signer list while the crew signs.
- Foreman role: per-foreman link so the owner sees all crews.

## 2026-12-11 — Iteration 1: research, plan, MVP

Shipped
- PLAN.md: problem, competitors with prices, pricing ($24/mo flat per company), SEO distribution, risks, roadmap.
- MVP that runs locally (`npm start`):
  - 14 curated talks, EN + ES, cited to 29 CFR 1926 / OSHA / Cal-OSHA: ladders, fall protection, roofing, scaffolds, trenching, electrical cords/GFCI, overhead lines, heat, silica, concrete/rebar, struck-by, power tools/nail guns, landscaping equipment, housekeeping.
  - Recommender: trade + this week's activities → ranked talks, recent ones demoted.
  - Meetings with QR + code; crew signs on phone (EN/ES toggle, name + finger signature); printable bilingual talk + attendance record with signatures; CSV export (formula-injection safe).
  - Public SEO pages EN (`/talks/...`) and ES (`/es/charlas/...`) with hreflang, sitemap, robots; static export via `npm run build:static`.
  - Stripe Checkout + webhook (signature verified), off until keys set. AI tailoring behind `ANTHROPIC_API_KEY` + `AI_MODEL`, falls back to curated talk on any failure.
- Tests: 37 unit/HTTP tests (`npm test`), Playwright check at 1280px and 390px covering signup → recommend → meeting → crew signs in Spanish → record (`npm run e2e`). All passing.

Notes
- osha.gov is blocked from this container, so source URLs were checked via search results, not by loading them. A few deep links (OSHA 3755, OSHA 3902, residential fall protection page) still need a click-through.

Next
- More talks (target 40): cold stress, PPE/hard hats, hearing, hand protection, fire extinguishers, aerial lifts, forklifts, confined spaces (residential attics/crawlspaces), lead in renovation, chemical/SDS, first aid, back injuries/lifting, distracted work, ladders in Spanish SEO variants.
- Topic landing pages per trade ("toolbox talks for roofers") and per season.
- Paper sign-in upload (photo of clipboard attached to a meeting).
- Login-link email once an email provider exists; per-foreman links.
