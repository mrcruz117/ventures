# Log (newest first)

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
