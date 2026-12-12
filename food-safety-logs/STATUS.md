# TempLog: where things stand (2026-12-12)

**One line:** phone-first food-safety logs for one-location kitchens (food trucks, caterers, cafés),
$19/month. Built, tested, not deployed, not yet shown to a customer.

## Try it (2 minutes)

```sh
cd food-safety-logs && npm start      # Node 22.5+, no npm install needed
```
Open http://localhost:8787 → Start free → you land on the owner dashboard. Open the kitchen link on
your phone (same Wi-Fi, use your computer's IP) and log a cooler temp, then start a cooling batch.
Then open the report.

## What exists

- **Staff (no login, kitchen link like `/k/QPUX-BJFV`):** cooler/freezer, hot and cold holding, cooking,
  reheating, receiving, sanitizer, cleaning checklist, 2-stage cooling timer with "next reading" hints.
  Live pass/fail against FDA Food Code 2022 with the section shown; out-of-range needs a corrective
  action. Works offline (syncs later, keeps the real time). English/Español toggle.
- **Owner:** dashboard with missed-check alerts, week-at-a-glance grid, inspection report (per-unit
  summary, days with no reading, every entry, cooling batches; prints on one letter page) and CSV,
  local limit overrides, °F/°C, printable kitchen poster, email alerts (off until configured).
- **Business:** Stripe Checkout + portal + webhook (off until keys set); 30-day trial; records stay
  readable after cancel. Draft terms/privacy.
- **Free SEO pages:** 7 printable logs + 3 in Spanish, 11 reference guides, FAQ with structured data,
  sitemap. Every Food Code section cited is audited in `CITATIONS.md` (a test enforces it).
- **Ops:** single Node process + SQLite, Dockerfile, `npm run backup`, `/healthz`, rate limits.
  47 unit/integration tests + Playwright run at desktop and 390px (incl. offline and Spanish).

## What's blocking (only you can do these; details in NEEDS-YOU.md)

1. **Talk to kitchens** using `LAUNCH.md` (buyers, where to find them, EN/ES drafts, 5-question
   interview, go/change/stop). This decides whether to keep going.
2. **2026 Food Code** came out Sept 2026; app cites 2022 (verified). Confirm no limits changed (#11).
3. Name/domain, Stripe, hosting, Postmark, lawyer review of terms, a native Spanish read-through.

## What I'm doing meanwhile

Small, low-risk iterations every ~20 minutes (fixes, hardening, audited content). No new features
until there's customer evidence. Say "stop" to end the loop.

Files: `PLAN.md` (problem, pricing, distribution, risks) · `LOG.md` (every iteration) ·
`NEEDS-YOU.md` · `LAUNCH.md` · `CITATIONS.md` · `README.md` (run, env vars, production checklist).
