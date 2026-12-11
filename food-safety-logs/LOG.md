# Build log (newest first)

## 2026-12-11 · Iteration 1: plan + working MVP

Shipped
- Research: competitors are $60–300/location/month and sales- or sensor-led (Jolt ~$116, FoodDocs
  $99–299, ChefComply ~$60). Free phone apps exist but are single-device with no team log or report.
  Plan and pricing ($19/location/month) in PLAN.md.
- MVP (Node 22 + built-in SQLite, zero npm deps):
  - Owner signup/login, one location, 30-day trial, private **kitchen link** for staff (no staff logins,
    initials only, remembered on the device). Link can be reset.
  - Logs: cooler/freezer, hot holding, cold holding, cooking (5 food categories), reheating,
    sanitizer (chlorine/quat/iodine with temp+pH table), cleaning checklist.
  - Live pass/fail as you type (same `rules.js` runs in browser and server). Out-of-range readings
    can't be saved without a corrective action.
  - Cooling tracker: 2-stage (135→70 in 2 h, →41 in 6 h) and 4-hour room-temp-ingredient mode, with
    clock-time deadlines, overdue batches flagged on the kitchen home, forced corrective action.
  - Inspection report for any date range (print/PDF) and CSV export.
  - Stripe Checkout + portal + signed webhook, off until keys are set. After trial: logging stops,
    records stay readable/exportable.
  - SEO: 6 free printable logs, 4 reference guides, sitemap, robots.
- Every limit cites FDA Food Code 2022 § and says to check the local health department.
- Tests: 22 unit/integration (`npm test`), Playwright flow at 1280px and 390px (`npm run e2e`),
  no horizontal scroll, no console errors.

Next
- Terms/privacy draft; "not advice" disclaimer at signup.
- Per-location overrides (e.g. jurisdictions allowing 45°F legacy units), °C display mode.
- Receiving log (§3-202.11). Missed-check reminders (email), cooling-due notifications.
- QR poster for the kitchen link; PWA manifest + offline queue.
- More SEO pages: "food truck health inspection checklist", "how to calibrate a thermometer",
  "time as a public health control", state-specific cooling pages.
