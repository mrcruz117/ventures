# Build log (newest first)

## 2026-12-13 · Phone screenshots + layout fix

- `docs/phone/1–3.jpg` + `captions.txt` (390×844 @2x, sample kitchen) for the overview page; reproducible with
  `docs/phone/shoot.mjs`.
- Taking them found a real bug: on phones the corrective-action box overflowed the screen edge (fieldset
  `min-width: min-content` with long options). Fixed in CSS; e2e now asserts no log-form element overflows at 390px.
  Tests: 50 + e2e green.

## 2026-12-12 · Iteration 18: cooling rebound warning

- A cooling batch whose temperature climbs back above 70°F after reaching it now shows a warning to
  re-check probe placement (status unchanged; the Food Code doesn't address it directly). From the
  independent review's minor list. Tests: 50 + e2e.

## 2026-12-12 · Iteration 17: independent review of the pass/fail logic

A fresh reviewer (no context from me) probed rules.js / server.js / form.js with real inputs. Fixed:
- **Serious:** whitespace, hex (`0x20`) or exponent (`1e1`) temperatures were parsed by `Number()` as
  numbers (whitespace → 0°F → a cooler "passed"; a cooling batch could be closed as done). New strict
  `parseNum` everywhere (also accepts `38,5` from Spanish-locale phones). Browsers couldn't send these,
  but a crafted request could.
- **Serious (design change):** owner overrides could loosen limits (cooler 45°F, hot hold 130°F).
  Now stricter-only: cold ≤41, hot ≥135, freezer warning ≤0. A stricter hot-holding limit also applies
  to roasts. Dashboard, FAQ and PLAN copy updated.
- Chlorine readings between table rows (49.5, 99.5 ppm) crashed; now use the lower row.
- Room-temperature (one-stage) cooling refused for food starting above 90°F (hot food must use 2-stage).
- Quat label range validated (50–1000 ppm, min < max); iodine and quat warn when water temp is missing
  (like chlorine).
- °C input is no longer rounded to 0.1°F before checking (5.02°C no longer rounds into a pass).
- Cooling readings now range-checked (−60…500°F).
Not changed (noted): a cooling temperature that rises again after passing 70°F isn't flagged; offline
readings can be backdated up to 12 h by design (labelled "offline, synced" on the report).
Tests: 49 + e2e green.

## 2026-12-12 · Iteration 16: STATUS.md

- One-page `STATUS.md` for MC: how to try it in 2 minutes, what exists, what's blocking, what I'm doing
  meanwhile. Linked from README. No code changes.

## 2026-12-12 · Iteration 15: backups

- `npm run backup` / `src/backup.js`: online SQLite backup via `node:sqlite` (safe while the server runs),
  keeps the newest 14. Test makes 4 backups of a live DB, checks rotation and restores one (login + data).
  README restore steps updated. Tests: 47 + e2e.

## 2026-12-12 · Iteration 14: TRUST_PROXY

- `TRUST_PROXY=1` makes rate limits (kitchen codes, logins) use the client IP from `X-Forwarded-For`
  (last hop), so one abusive client behind the host's proxy doesn't lock out everyone. Off by default.
  README checklist updated. Tests: 46 + e2e.
- Holding pattern continues until MC weighs in (LAUNCH.md, NEEDS-YOU #11).

## 2026-12-12 · Iteration 13: security pass

Shipped
- Reviewed every unescaped HTML sink (server `raw()`, client `innerHTML`): all escape user text.
- Fixed: without `BASE_URL`, the Host header was used unvalidated in canonical/hreflang/sitemap links.
  Now only a plain host[:port] is accepted, else `localhost`. (Set `BASE_URL` in production anyway.)
- Fixed: CSV formula injection. Cells starting with `=`, `+`, `@` or `-` (not a number) get a leading `'`,
  so a food name like `=HYPERLINK(...)` can't run in Excel. Negative temperatures are untouched.
- Added: 10 failed logins per IP per 15 minutes, then "too many attempts". Note: behind a reverse proxy
  every client shares the proxy IP; when deploying, read the client IP from the proxy header.
- Tests: 45 + e2e green.

Next
- Same holding pattern until MC weighs in (LAUNCH.md, NEEDS-YOU #11).

## 2026-12-12 · Iteration 12: handwashing sink guide

Shipped
- New guide: handwashing sink requirements (accessible and handwashing-only §5-205.11, soap §6-301.11,
  drying §6-301.12, sign §6-301.14, tempered water §5-202.12). 11 guides + 7 English + 3 Spanish logs.
- Audit before publishing: water temperature differs by edition (100°F older text vs 85°F reported for
  newer editions); the guide states both and says to ask the local department. The "20 seconds" scrub
  figure (§2-301.12) couldn't be verified, so it's not used. Both recorded in CITATIONS.md.
- Tests: 44 + e2e green.

Next
- Waiting on MC for the big unknowns (LAUNCH.md conversations, 2026 Food Code check). Until then:
  small SEO additions with audited citations only, and fixes. Iterations will be smaller.

## 2026-12-12 · Launch kit

- Wrote `LAUNCH.md` (asked for by the orchestrating session): who pays and why, where to find the first
  ten without ads (inspection results, commissaries, food truck groups, food-handler instructors),
  four message drafts (English, Spanish, group reply, commissary), a five-question ten-minute interview,
  and go / change / stop criteria. Unverified claims are marked. Nothing sent.

## 2026-12-12 · Iteration 11: citation audit

Shipped
- **Audited every Food Code section the app and SEO pages cite** (33 sections) against official state
  adoptions of the model text (fda.gov itself is blocked from this environment). Results in
  `CITATIONS.md`. All temperatures and times were right; fixed four citation labels:
  - "reheat within 2 hours" is §3-403.11**(D)**, not (A);
  - ±2°F food thermometers is §4-203.11**(B)**; ±3°F air/water is §**4-203.12**;
  - hot-water immersion 30 s is §4-703.11**(A)**;
  - narrowed §3-501.19(D) wording (only raw eggs for highly susceptible populations); tightened
    §3-501.17(B) and added the 145°F/3 min option and the §3-403.11(E) roast exception.
- **New edition found: FDA published the 2026 Food Code on 2026-09-17.** FDA's summary lists no changes
  to our limits, but I haven't read the 2026 text. Kept "2022" citations (verified) and added a visible
  note about 2026 on guides and reference tables.
- New test: any § cited in code must be listed in CITATIONS.md (so new pages can't skip the audit).
- Tests: 44 unit/integration + e2e. All green.

Next
- Verify against the 2026 text when possible (NEEDS-YOU #11), then switch EDITION.
- 2026 adds an alternative cooling method (§3-501.15) and a 75°F minimum for other sanitizers: add to
  guides once verified.
- Continue low-risk SEO: handwashing sink guide (cite only audited sections).

## 2026-12-11 · Iteration 10: report gaps, print check, Spanish printable logs

Shipped
- **Report: "Days with no reading"**: each day in the range (from signup up to today) where a cooler
  or freezer has no reading, listing the units. Or "every unit has a reading every day" when clean.
- **Print check** in e2e: report rendered with print CSS at letter landscape; asserts no table
  overflows the page, and writes a PDF (looked at it: one clean page).
- **Spanish printable logs** (Spanish-language search): registro de temperatura de alimentos,
  registro de temperatura de refrigerador, registro de enfriamiento. `lang="es"`, reciprocal
  hreflang with the English versions, in the sitemap and on /free-logs.
- Tests: 42 unit/integration + e2e. All green.

Next
- Honest status: the product is ahead of the evidence. Without MC's two conversations
  (NEEDS-YOU #1) more features are guesses. Remaining loops will favour low-risk, compounding work:
  SEO pages and correctness review of every limit and citation against the Food Code text.
- Do a citation audit: re-read each § used against the FDA Food Code 2022 text and note any doubts.

## 2026-12-11 · Iteration 9: Spanish for staff

Shipped
- **Español / English toggle** on every kitchen (staff) page, remembered per phone (cookie).
  Translated: tiles, forms, food categories, corrective actions, cooling screens, badges, live
  pass/fail, offline banner, error and saved messages, local-code note.
- **Records stay in English**: corrective actions are submitted as English values with Spanish labels,
  so the owner's report and CSV are unchanged for the inspector.
- English output is byte-for-byte unchanged (English strings are the translation keys).
- Open-redirect guard on the language toggle's `back` parameter.
- Tests: 40 unit/integration + e2e Spanish flow at desktop and 390px. All green.
- Note for MC: the Spanish was written by me, not a native speaker review. Worth a quick read by a
  Spanish-speaking cook before marketing it (added to NEEDS-YOU).

Next
- Report: list of days with no cooler/freezer check; letter-size print check.
- Owner dashboard in Spanish? (Lower priority: owners filling settings are fewer.)
- Spanish versions of 2–3 printable logs (SEO: "registro de temperatura de alimentos").

## 2026-12-11 · Iteration 8: polish (cooling hints, report summary, landing copy)

Shipped
- **"Next reading by 12:01 AM" / "Reading due now"** on each cooling batch on the kitchen home:
  hourly, but never later than 15 minutes before the next deadline. Batch turns amber when a reading is
  due. Kitchen home auto-refreshes every 3 minutes while anything is cooling.
- **Report: per-unit summary** at the top: readings, lowest, highest, out-of-range (with how many
  have corrective actions). This is the table an inspector reads first.
- **Landing copy**: concrete outcome (report in ten seconds), who it's for (food trucks, caterers,
  cafés, one-location restaurants), offline works, price contrast ($19 vs $100+).
- Open Graph / Twitter card tags on every page for link previews in groups and chats.
- Tests: 39 unit/integration + e2e. All green.

Next
- Spanish for staff pages (kitchen home, forms, cooling): language toggle remembered per phone.
- Report: "days with no cooler check" list, and print layout check at letter size.
- Revisit pricing page copy after MC's two conversations (NEEDS-YOU #1).

## 2026-12-11 · Iteration 7: offline cooling + cleaning, manager alerts, production checklist

Shipped
- **Offline now covers cooling readings and the cleaning checklist**, not just log forms. One
  generic handler (`public/offline.js`) for any `form[data-offline]`.
  - Cooling readings keep the time they were taken, so a reading at 1.5 h that syncs at 3 h still
    counts toward stage 1. Readings before the batch start are rejected; readings for a batch already
    closed get a clear "already closed" error on the phone.
  - Dedupe by client id for readings and per-task for cleaning.
  - Not offline: starting a new cooling batch (needs the server to issue the batch).
- **Extra alert recipients**: up to 3 emails (e.g. kitchen manager) in Settings, validated.
- **Production checklist** in README (volume, BASE_URL, backups, Stripe, email, health check, Search Console).
- **New guide**: what inspectors look for in temperature logs. 10 guides + 7 printable logs.
- Tests: 37 unit/integration + e2e. All green.

Next
- The product is broad enough for a first customer. Biggest risk now is untested demand, not features
  (see NEEDS-YOU #1). Next iterations: polish over breadth.
  - Copy pass on the landing page (specific outcomes, food-truck angle), OG/social tags.
  - Kitchen home: "next check due" hints (e.g. cooling batch reading due in 20 min).
  - Report: per-unit summary at the top (min/max/out-of-range count).
  - Spanish UI for staff pages (many line cooks prefer it).

## 2026-12-11 · Iteration 6: email alerts (off until configured), FAQ

Shipped
- **Owner email alerts** (`src/alerts.js`), off unless `POSTMARK_TOKEN` + `EMAIL_FROM` are set:
  - cooling batch missed a deadline (once per batch), with the usual corrective action;
  - by 2pm local, any cooler/freezer not checked yet today (once per day, skipped on signup day).
  - Sent at most once (notifications table); a failed send is retried on the next 5-minute pass.
  - Owner can turn alerts off in Settings. `ALERTS_LOOP=0` disables the loop.
- **Landing FAQ** (7 questions) with schema.org FAQPage JSON-LD for rich results.
- Visible keyboard focus outline everywhere.
- Tests: 34 unit/integration (4 new for alerts) + e2e at desktop and 390px. All green.

Next
- Offline queue for cooling readings and the cleaning checklist.
- Owner can add a second email (manager) for alerts.
- SEO: handwashing sink rules, ice machine cleaning, "what inspectors look for in temperature logs".
- Deploy readiness: `/healthz` exists; add a backup note (Litestream) and a production checklist in README.

## 2026-12-11 · Iteration 5: offline logging, week at a glance

Shipped
- **Offline logging.** Log forms submit through `fetch`; if there's no signal (walk-in cooler,
  truck, basement prep) the entry is queued on the phone and the kitchen home shows
  "N entries saved on this phone, waiting for signal". It syncs automatically when the connection
  returns (or on "Try now"). Rejected entries stay visible with the reason until dismissed.
  - Server dedupes by a per-entry client id (also stops double-tap duplicates online).
  - Offline entries keep the time the reading was taken (max 12 h back, never future) and the
    report marks them "offline, synced <time>" so an inspector can see what happened.
  - Service worker caches kitchen pages (network-first), so the kitchen link opens with no signal
    once visited. Validation errors still fall back to the normal server-rendered form.
  - Scope: the 7 log forms. Cooling readings and cleaning still need a connection.
- **Week at a glance** (`/app/week`): units × days grid; red = out of range, yellow = fewer than
  2 cooler/freezer checks, orange 0 = missed day. Prev/next week, link to that week's report.
- Tests: 30 unit/integration; e2e now includes a real offline round trip (Playwright `setOffline`)
  at desktop and 390px. All green.

Next
- Offline for cooling readings and cleaning checklist.
- Email reminders code path (off until an email provider is set; see NEEDS-YOU #9).
- SEO: handwashing sink rules, ice machine cleaning; landing page FAQ with schema.org markup.
- Accessibility pass (labels, contrast, focus states) and a Lighthouse-style check.

## 2026-12-11 · Iteration 4: °C mode, onboarding checklist, 2 guides

Shipped
- **°C mode** (owner Settings → Temperature units). Staff enter °C; the server converts to °F,
  stores °F (so limits and citations stay exact) and every screen, report and CSV shows °C.
  Live preview converts too. Tests cover boundaries (74°C = 165.2°F passes poultry, 73°C fails).
- **Onboarding checklist** on the owner dashboard (print poster → first cooler check → cooking or
  cooling entry → open the report). Hides itself when all four are done.
- **New guides**: date marking / 7-day rule (§3-501.17, §3-501.18), catering transport temperatures.
  Total: 9 guides + 7 printable logs.
- Tests: 28 unit/integration + e2e at desktop and 390px. All green.

Next
- Offline queue: service worker that saves entries when there's no signal (walk-ins, trucks)
  and syncs later. Server needs an idempotency key per entry.
- Email reminders (blocked on email provider; build the code path, off until configured).
- Owner "week at a glance" grid (units × days) for spotting gaps before an inspection.
- SEO: handwashing sink rules, ice machine cleaning, state-by-state Food Code adoption table
  (needs careful sourcing).

## 2026-12-11 · Iteration 3: short kitchen codes, local limits, owner alerts, 3 guides

Shipped
- **Short kitchen links**: `/k/QPUX-BJFV` (8 chars, no look-alike characters, case- and
  hyphen-insensitive, ~8.5e11 combinations). Easy to type from the poster without a QR. Old long
  tokens still work. Brute-force guard: 30 unknown codes per IP per 10 min, then 429.
- **Local limits** (owner dashboard): cold holding max (32–45°F), hot holding min (130–165°F),
  freezer warning threshold. Anything changed from the Food Code default is labelled
  "Local limit set by owner (FDA Food Code 2022 §…: 41°F)" on every record and the report.
  Live preview on staff phones uses the same limits.
- **Owner alerts** on the dashboard: units not checked yet today, cooling batches past a
  deadline, out-of-range entries missing a corrective action.
- **New guides**: thermometer calibration (§4-203.11, §4-502.11), time as a public health
  control (§3-501.19), food truck health inspection checklist. Default cleaning list now
  includes thermometer calibration.
- Tests: 26 unit/integration + e2e at desktop and 390px. All green.

Next
- °C display/entry mode (Canada and caterers using metric probes).
- Email reminders (needs an email provider: NEEDS-YOU) for missed checks and overdue cooling.
- Offline queue (service worker) for walk-ins with no signal.
- Owner onboarding checklist (print poster → first cooler check → first report).
- More SEO: date marking (7-day rule), handwashing sink rules, catering transport temps.

## 2026-12-11 · Iteration 2: receiving log, terms, kitchen poster

Shipped
- **Receiving log** (§3-202.11): cold TCS ≤41°F, milk/shellfish ≤45°F, shell eggs ≤45°F air,
  hot ≥135°F, frozen received frozen, plus a "packaging intact / no temperature abuse" check
  (§3-202.11(F), §3-202.15). Supplier recorded and shown on the report. Free printable receiving log page.
- **Draft Terms of Service and Privacy Policy** (`/terms`, `/privacy`), marked as pending legal review.
  Signup now requires ticking "record-keeping tool, not food-safety or legal advice" + terms.
- **Printable kitchen poster** (`/app/poster`): kitchen link, 3-step instructions, key limits.
- PWA manifest + icon (add-to-home-screen).
- Tests: 24 unit/integration, e2e extended to poster and receiving at desktop + 390px. All green.

Blocked / skipped
- QR code on the poster: copying a third-party QR library (MIT) into the repo was blocked by the
  sandbox's permission check. I didn't work around it. Options in NEEDS-YOU.md.

Next
- Per-location limit overrides (local code), °C display mode.
- Missed-check reminders (needs an email provider: NEEDS-YOU) and an in-app "not checked today" banner for owners.
- Short kitchen links (6-char code) so the link is easy to type without a QR.
- More SEO pages: thermometer calibration, time as a public health control, food truck inspection checklist.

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
