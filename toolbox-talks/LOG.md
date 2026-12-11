# Log (newest first)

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
