# Locate Tracker: log (newest first)

## 2026-12-11: iteration 1, MVP
Shipped:
- PLAN.md (problem, competition, pricing, distribution, risks, roadmap).
- Rules for CA, FL, GA, NC, TX with source URL, check date and status per rule. Official statute
  sites are blocked from this environment, so every rule is "search excerpt, pending official text".
  Texas ticket life (14 calendar vs working days) and Georgia notice (3 business days vs 48 hours)
  are flagged as conflicts; the cautious value is used. NC ticket life is unverified, so nothing is
  computed for it.
- Engine: waiting period (full working days or business hours), last valid day (notice day counted
  as day 1), renew-by; printed ticket dates override. Holiday lists unverified: broad set used, which
  only delays start estimates.
- Tracker app (local storage): paste parser, add/edit, urgency-sorted list, job-site view with
  response toggles, .ics calendar export with alarms, free limit of 3 active tickets.
- Generated landing, per-state SEO pages with calculator, state index, sitemap, robots.
- Zero-dependency Node server; Stripe Checkout + signed license token, off until keys set.
- Tests: 22 unit/server tests, 38 Playwright checks (desktop + 390px), all passing.

Next:
- Re-check rules against official text if hosts get allowed (NEEDS-YOU #1); otherwise go deeper with
  search excerpts on each open item (FL renewal, TX tolerance zone, NC ticket life, max advance).
- Add states: OH, AZ, PA, IL, NY, CO, VA, WA, MI.
- Tolerance-zone and "what is positive response" explainer pages; multi-state comparison table.
- Prepare email-forward intake design (needs hosting + an email provider).
