# Log (newest first)

## 2026-12-12 · Iteration 44: walkthrough, desktop + vendor side

- No new input from MC.
- Walked the desktop owner flow with a Spanish vendor (draft email in Spanish), the vendor upload
  page on a phone in Spanish (upload + "what to ask your agent" result), the free checker and the
  letter generator in Spanish. Copy reads correctly. Fixed: the English/Español switch now shows
  which language is active; "Powered by" is translated on the Spanish page.
- Tests: 68 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 43: new-user walkthrough on a phone

- No new input from MC.
- Walked signup → requirements → add vendor → upload → review → email draft → dashboard at 390 px
  with screenshots. Fixed:
  - Empty account: five "0" stat cards and the search bar pushed "Add your first vendor" below the
    fold; they're now hidden until there's a vendor.
  - Stat cards on phones: compact 3-column grid (was 2 tall columns).
  - After adding a new vendor, the details form stayed expanded above the upload step; it now
    collapses so the certificate upload is next.
- Tests: 68 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 42: Spanish guide for subcontractors

- No new input from MC.
- New page (lang="es"): /guias/certificado-de-seguro-para-subcontratistas — what a COI is, who
  issues it, what the GC checks, what "asegurado adicional" means, and a message to send their
  agent. Sources: The Hartford (es), King County Spanish insurance FAQ, a Falls Lake/JRVR Spanish
  loss-control article. Dropped one claim (endorsements may cost/take longer) whose search snippet
  came from a Portuguese form page rather than the cited source.
- Linked from the vendor upload page when it's in Spanish; sitemap; partials support a per-page
  `lang`. Added to NEEDS-YOU #9 for native-speaker review.
- Tests: 68 unit/API + e2e (page loads, a11y, phone width, link visible in Spanish); all passing.

## 2026-12-12 · Iteration 41: housekeeping

- No new input from MC.
- Landing screenshots regenerated and checked (dashboard with select-all/search hint, chase list,
  vendor upload page with the English/Español switch).
- PLAN.md "Product" and roadmap rewritten for everything built since iteration 24; README summary.
- Older "Next" lists below are historical; the current plan lives in PLAN.md "Roadmap" and
  NEEDS-YOU.md. Open code items are few: everything material now waits on real users or MC's setup.

## 2026-12-12 · Iteration 40: pending-upload follow-ups

- No new input from MC.
- Retention never removes the PDF of a vendor's current trusted certificate or of an upload still
  waiting for review (tested with an old superseded, a current and a pending certificate).
- Chase list: vendors who already sent a new certificate show "waiting for your review" with a
  "Review it" button instead of email buttons; they're left out of "Copy all" and bulk copy.
- Vendor upload page: "…has your certificate and will review it" (EN/ES).
- Tests: 68 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 39: review of iterations 31–38; outside uploads now need review

- No new input from MC.
- **Fixed a real trust problem:** certificates arriving through a vendor upload link or by email
  immediately became the vendor's current certificate and set its status. Email "From" addresses can
  be spoofed and anyone with an upload link can upload, so a wrong or fake certificate could make a
  vendor look compliant. Now outside uploads are *pending*: the last trusted certificate keeps
  deciding the status until someone on the account reviews the new one ("Review new upload" /
  "Discard" in the vendor dialog; "New upload: review" on the dashboard; digest and chips use it).
- Checked and fine: ownership transfer → digest goes to the new owner; inbox rows cascade with the
  account; inbound JSON capped at 40 MB, 10 attachments, 8 MB each, secret-protected; demo accounts
  get no forwarding address and can't invite/pay/change credentials; Spanish only on vendor-facing
  text, dashboard logic still English.
- Tests: 67 unit/API (updated for pending semantics) + e2e (pending → review → counts); all passing.

## 2026-12-12 · Iteration 38: GO-LIVE checklist, landing catch-up

- No new input from MC.
- GO-LIVE.md: one-page checklist in order (name/legal/Spanish review → required server settings →
  smoke test → Stripe → optional AI / digest / email intake with what each switches on → after
  launch). Linked from NEEDS-YOU and README.
- Landing: Free plan lists English/Spanish vendor emails and upload page; FAQ adds Spanish and the
  no-signup demo. Deliberately not advertising the weekly summary or email intake until they're
  configured (GO-LIVE has ready-to-paste lines for when they are).
- Tests: 67 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 37: weekly owner digest (off until configured)

- No new input from MC.
- Weekly summary email to the account owner only: expired, missing/short, expiring in 30 days,
  new vendor/email uploads to review, emailed certificates waiting. At most once per 7 days, skipped
  for demo accounts, accounts with no vendors, and owners who opt out (Account → Weekly summary).
  Vendors are never emailed automatically.
- Sending via Postmark's single-email API (endpoint, token header and From/To/Subject/HtmlBody
  fields checked against Postmark's developer docs; only those fields used). Off unless
  POSTMARK_TOKEN + DIGEST_FROM are set; never called in tests (mocked fetch).
- Account shows a preview that works without a key. README, env example, NEEDS-YOU #7, privacy draft.
- Tests: 67 unit/API + e2e (digest preview); all passing.

## 2026-12-12 · Iteration 36: forward-by-email intake (off until configured)

- No new input from MC.
- With `INBOUND_DOMAIN` + `INBOUND_SECRET` set, each account gets a private forwarding address
  (certs+<token>@domain, shown in Account; none for demo accounts). An inbound-email provider posts
  parsed messages to `/api/inbound` (secret header, provider-agnostic JSON). PDF attachments from a
  sender matching a vendor's email are attached to that vendor (source "email", logged, flagged
  "New upload: review"); others land in an inbox ("N emailed certificates to assign" chip) where
  you assign or discard them, optionally saving the sender as the vendor's email.
- Off by default (endpoint 404s). README, env example, NEEDS-YOU #7 (provider setup), privacy draft
  updated. No accounts created.
- Tests: 66 unit/API + e2e (intake → inbox → assign); all passing.

## 2026-12-12 · Iteration 35: scale check

- No new input from MC.
- Seeded 1,000 vendors / 3,000 certificates. Server: /api/vendors ~30-40 ms (~1 MB JSON),
  /api/chase ~75 ms on first call (creates upload links) then faster, CSV export ~35 ms. Browser:
  dashboard renders 1,000 rows in ~240 ms, search ~65 ms, chase list ~225 ms, select-all ~100 ms.
  No fix needed; well beyond the target customer size (5–300 vendors).
- Added indexes (vendors.account_id, docs.vendor_id, users.account_id, sessions.user_id) and a
  regression test (each endpoint < 2 s at that size).
- Tests: 65 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 34: demo abuse limits, launch kit links

- No new input from MC.
- Demo review: demo PDFs are only viewable by that demo session (not public hosting), but storage
  was unbounded. Added caps for demo accounts: 20 MB of stored PDFs (owner uploads, vendor-link
  uploads and endorsements) and 30 vendors; clear messages pointing to a free account.
- LAUNCH.md: outreach drafts now include the no-signup demo link and say the free checker reads
  PDFs in the browser.
- Screenshots unchanged (app UI unchanged apart from the demo banner, which isn't in them).
- Tests: 64 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 33: no-signup demo

- No new input from MC.
- "Try the demo (no signup)" on the home, property-manager and landlord pages: creates a throwaway
  account (no email, random unknown password) with the 6 sample vendors and signs the visitor in.
  Banner explains it's a demo and offers "Create your free account" (signs out to the signup form;
  nothing carries over). Demo accounts can use the product but not invite users, pay, or change
  password/retention. Rate limited 10/hour/IP, deleted after 24 hours by the periodic cleanup,
  excluded from `npm run stats` (shown separately as demoAccountsLive; `demo` counter tracks starts).
- Draft privacy policy mentions demo deletion.
- Tests: 63 unit/API + e2e (demo flow at 1280 and 390); all passing.

## 2026-12-12 · Iteration 32: language in CSV, Spanish note on letter tool

- No new input from MC.
- CSV export has a Language column (English/Spanish); import reads "Language"/"Lang"/"Idioma"
  (Spanish/Español/es → Spanish). Round trip tested across accounts.
- Free letter generator: description and a short Spanish note say it can write the email in
  Spanish (with insurance terms also in English for the agent).
- Tests: 62 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 31: Spanish for the vendor-facing side

- No new input from MC.
- Per-vendor language (English / Español) in the vendor form. Spanish vendors get Spanish request /
  renewal / fix-it emails (issues and requirements translated; key insurance terms keep the English
  name in parentheses because agents fill in English forms), including lease wording for tenants.
  The letter dialog has a language switch.
- Vendor upload page: English/Español switch, defaults to the vendor's language; upload results
  ("what to ask your agent about") come back in the chosen language.
- Free letter generator: language option.
- Dashboard and owner-facing UI stay English. evaluate() takes a lang (default 'en'); English output
  unchanged.
- NEEDS-YOU #9: native-speaker review of the Spanish before using it with real subs.
- Tests: 61 unit/API + e2e (desktop/390px incl. Spanish switch on the upload page); all passing.

## 2026-12-12 · Iteration 30: decision on in-app browser reading, landing copy

- No new input from MC.
- Decision: keep server-side reading in the app (dashboard upload, vendor upload page). The app
  must store the PDF anyway (history, "Open the PDF to compare", endorsements), and server reading
  enables the optional AI fallback for Pro. Browser reading would add a second code path with no
  privacy gain there. Only the free checker reads locally.
- Landing, property-manager and landlord pages now say the free checker reads the PDF in your
  browser and nothing is uploaded. Screenshots unchanged (app UI didn't change).
- Tests: 59 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 29: free checker reads PDFs in the browser

- No new input from MC.
- Free COI checker now reads the PDF locally with pdf.js; the file is not uploaded. Falls back to
  the server reader (read in memory, not stored) if the browser can't. e2e asserts no request to
  /api/extract on the happy path.
- Extraction logic moved to web/js/fields.js and shared by server (src/extract.js) and browser
  (web/js/pdf-browser.js), so both read certificates identically.
- pdf.js browser build + worker served from our origin at /vendor/pdfjs/ (allowlist of two files),
  so CSP stays script-src 'self'.
- Checker copy and draft privacy policy updated; local reads counted as an aggregate
  `checker_local` metric (no data sent).
- Tests: 59 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 28: full-form fixture

- No new input from MC.
- New synthetic fixture with every part of a liability certificate at once: disclaimer paragraphs,
  producer contact/phone/e-mail block, insurer list with NAIC column, certificate/revision numbers,
  GL with all sub-limits and aggregate-applies-per checkboxes, auto with all checkbox and
  bodily-injury/property-damage lines, umbrella with retention, full WC wording, an OTHER row
  (contractor's equipment), description, holder and cancellation boxes. All 20 fields read
  exactly; locked in with an exact-match test. No new bug this time.
- Parser fixtures now: 4 base + 8 variants. Without real samples, further synthetic variants have
  diminishing returns; the next real gain needs MC's real PDFs (NEEDS-YOU #1).
- Tests: 58 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 27: WC box wording no longer cuts parsing short

- No new input from MC.
- New fixture with the full workers' comp box wording ("ANY PROPRIETOR/PARTNER/EXECUTIVE
  OFFICER/MEMBER EXCLUDED?", "(Mandatory in NH)", "If yes, describe under DESCRIPTION OF
  OPERATIONS below") and an umbrella DED/RETENTION line. Found a real bug: the WC note containing
  "DESCRIPTION OF OPERATIONS" ended the coverage table early, so E.L. each accident (printed beside
  it) was lost and the vendor would look non-compliant on WC. Fixed: only a line that *starts* with
  the box heading ends the table. Retention amount confirmed not read as a limit.
- Tests: 57 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 26: "other coverage" rows no longer leak into tracked lines

- No new input from MC.
- New fixture: two GL rows (insurer A and B), an empty umbrella row, no WC, and a professional
  liability row in the OTHER slot. Found a real bug: the professional liability row's dates were
  assigned to the empty umbrella row (would show a phantom umbrella expiration). Fixed by
  recognising untracked coverage rows (professional, pollution, inland marine, contractor's
  equipment, E&O, cyber, builder's risk, property, crime, liquor, EPL, D&O) as their own section,
  anchored at the start of the row so the "OTHER:" checkbox inside the GL row doesn't trigger it.
  First GL row wins; the second doesn't mix in.
- Tests: 56 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 25: accessibility audit in e2e

- No new input from MC.
- Added an automated accessibility audit to the browser tests: every visible control (including
  inside open dialogs) has an accessible name, buttons/links have text, images have alt, one h1,
  page has lang. Runs on marketing pages, free tools, guides, landing pages, the app (dashboard,
  vendor dialog with review form, chase list, requirements, account), the vendor upload page and
  the report.
- Found and fixed: the hidden file pickers behind "Import CSV" and "Attach PDF" had no accessible
  name.
- Tests: 55 unit/API + e2e (desktop/390px, hostile-data, a11y); all passing.

## 2026-12-12 · Iteration 24: plan and README refresh

- No new input from MC.
- PLAN.md: "Product" rewritten as what's actually built (3 buyer segments, requirements/projects,
  extraction + review, chasing, teams, ops); pricing reflects users; roadmap now lists what's
  gated on MC (real samples → parser, deploy + Stripe, email provider → automatic reminders,
  inbound email, browser-side checker).
- README: segments, links to LAUNCH/DEPLOY, new env var, accurate file layout.

## 2026-12-12 · Iteration 23: commercial landlords segment

- No new input from MC.
- Researched tenant COI tracking: real and documented (Yardi, StrataFolio guides; BiggerPockets
  thread "how do you track tenant insurance policies"; Seyfarth on lease certificates).
- /for/landlords page with sources (certificate holder ≠ additional insured, tenants not
  responding to renewal requests, check entity name and lease requirements).
- Product: records whose type is "Tenant" get lease wording in request / renewal / fix-it emails
  ("Your lease requires a current certificate…"). Trade field relabelled "Trade or type".
- LAUNCH.md: landlords added as segment 4 (willingness to pay marked unverified).
- Fixed a phone overflow on the new page caught by e2e. Tests: 55 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 22: ACORD 25/27/28 guide, short-form limits

- No new input from MC.
- New sourced guide: "ACORD 25 vs 27 vs 28" (liability certificate vs evidence-of-property forms,
  who asks for which, all are evidence not coverage; sources incl. ACORD's certificates FAQ).
  States plainly that CertCheck reads ACORD 25 only. Footer + sitemap. Skipped an ACORD 26 claim
  that only a vendor blog supported.
- Parser: limits like "$1M", "$1.5 MIL", "$500K" are read (only with a $ sign, so stray numbers
  aren't mistaken for limits); "$1,000,000.00" confirmed.
- Tests: 54 unit/API + e2e; all passing.

## 2026-12-12 · Iteration 21: P&NC guide, dash-date parsing

- No new input from MC yet (no real samples, NEEDS-YOU unchanged).
- New sourced guide: "Primary and non-contributory, explained" (what P&NC does, endorsement vs
  certificate, umbrella/excess pitfall, checklist; sources: Insureon glossary, ABA Brief, Insurance
  Journal, Sierra Madre and Sonoma County guidance, Barnes & Thornburg). Footer + sitemap.
- Parser: accepts MM-DD-YYYY dates; date matches must stand alone, so policy numbers like
  CGL-03-11-22 or BA-12-01-19 are no longer at risk of being read as policy dates. New fixture.
- Tests: 53 unit/API + e2e (desktop/390px + hostile-data); all passing.

## 2026-12-12 · Iteration 20: browser XSS review

- Scanned every HTML template interpolation in the app, report, checker, upload and letter pages:
  all user-, vendor- and PDF-derived text goes through `esc()`; the remaining interpolations are
  numbers, ids, fixed labels, or set via textContent/confirm. No bug found.
- Locked it in: an e2e "hostile data" run puts HTML payloads in company, project, vendor name /
  trade / contact / notes, certificate insured / producer / holder fields, and checks the
  dashboard, duplicate chips, vendor dialog, activity, review form, letter, chase list (incl.
  producer nudge), team list, requirements, report, vendor upload page and invite page. Verified
  the test fails if a single `esc()` is removed (mutation check). CSP (script-src 'self') remains
  a second layer.
- Tightened email validation on signup and invites (rejects < > " ' ( ) , ; : \ characters).
- Tests: 52 unit/API + e2e (desktop/390px + hostile-data pass); all passing.

Next
- Code work has hit diminishing returns without real users. Proposal: slow the loop to hourly
  and spend iterations on (a) one sourced SEO page per iteration where a real search gap exists,
  (b) parser variants, (c) responding to anything MC adds in NEEDS-YOU / real samples.

## 2026-12-12 · Iteration 19: security/robustness review

Reviewed src/app.js (auth scoping, input validation, file handling, static serving). Fixed:
- **Malformed cookie → every API call 500.** Any other script on the domain setting a cookie with
  bad percent-encoding would have broken the app for that visitor. Cookie parsing now tolerates it.
- Malformed URL path returned 500; now 400.
- Login timing: unknown emails now cost the same password-hash work, so response time doesn't
  reveal which emails have accounts.
- PDF parsing has a timeout (`EXTRACT_TIMEOUT_MS`, default 15 s) so a pathological upload can't
  tie up a request indefinitely.
Checked and fine: every vendor/cert/doc/project query is scoped by account; path traversal blocked
(403/404); upload tokens never exposed outside authenticated responses; filenames sanitized before
use in Content-Disposition; CSV export neutralises formula injection; owner-only routes enforced.
Known, accepted: PDFs are served inline as application/pdf with nosniff (no sandbox CSP, which can
break browser PDF viewers).
Tests: 52 unit/API + e2e (desktop/390px); all passing.

## 2026-12-12 · Iteration 18: operator stats, property-manager page

Shipped
- Aggregate daily counters (no per-visitor data): signups, free-checker uploads, sample loads,
  vendor-link uploads. `npm run stats [db]` prints accounts, Pro count, users, accounts active in
  30 days, vendors, certificates, vendor-link uploads, signups by week, and 28-day counters.
  This is how MC will see whether the free tools convert once live.
- /for/property-managers: landing page for the second segment (per-property requirements via
  projects, vendor upload links, printable report for owners/boards, team). No legal claims;
  footer + sitemap link.
- Tests: 50 unit/API + e2e (desktop/390px); all passing.

Next
- Mostly waiting on real-user input (LAUNCH.md). Possible small items: /for/general-contractors
  variant of the home page for ads/outreach links; a changelog page; tidy README for a new dev.

## 2026-12-12 · Iteration 17: health check, backups that are proven to restore

Shipped
- `GET /healthz` (checks the database) for uptime monitors.
- `npm run backup` / scripts/backup.mjs: online SQLite backup via node:sqlite (safe while running,
  no sqlite3 CLI needed).
- `npm run verify-backup <file>` / scripts/verify-backup.mjs: restore drill on a temp copy:
  integrity check, row counts, PDF headers intact, app boots on it, /healthz + home page 200.
- Test proves a backup taken while the app is serving restores with all data.
- DEPLOY.md: cron backup, monthly restore drill, how to restore, uptime monitor, logs via journald
  (chose journald over a custom log file: systemd already captures and rotates stderr).
- Tests: 49 unit/API + e2e (desktop/390px); all passing.

Next
- Reliability is in place for a first deployment. Remaining code work is low-value until MC talks
  to users (LAUNCH.md). Candidate small items: a `/status` page for customers, an in-app
  "What's new" note, per-account usage stats for MC (vendors, certificates, uploads per week).

## 2026-12-12 · Iteration 16: duplicate suggestions, keyboard shortcuts

Shipped
- Dashboard suggests likely duplicate vendors (same name after dropping punctuation and suffixes
  like LLC / Inc / Co, or same contact email) with one-click "Merge into …" (keeps the one with a
  certificate) or "Not a duplicate" (remembered in the browser). Sample vendors are ignored.
- Shortcuts on the dashboard: "/" search, "n" new vendor, "c" chase list (ignored while typing or
  with a dialog open).
- Tests: 48 unit/API (new duplicate-matching tests) + e2e (desktop/390px) incl. suggest + merge.

Next
- The product covers the core job end to end. Until real users weigh in (LAUNCH.md), favour
  reliability and distribution over new features:
  - Backup/restore drill: script that restores a backup into a temp DB and runs smoke checks.
  - Error logging to a file with rotation, plus a /healthz endpoint for uptime monitors.
  - One more sourced SEO page only if a credible source supports it.

## 2026-12-12 · Iteration 15: bulk actions, vendor merge

Shipped
- Dashboard selection: a checkbox per vendor plus "Select all" (works on phones too). Bulk bar:
  assign to a project (or back to company default), copy request emails for the selected
  vendors that need one (marks them requested), delete, clear.
- Merge duplicates: in a vendor's dialog, pick the duplicate; its certificates, documents and
  activity move over, missing contact/email/trade/project are filled, notes combined, duplicate
  deleted, "Merged duplicate" logged. Useful after CSV imports.
- Tests: 46 unit/API + e2e (desktop/390px) incl. select-all and bulk copy; all passing.

Next
- Suggest likely duplicates automatically (same normalized name / email) with a one-click merge.
- Keyboard shortcuts on the dashboard ("/" search, "n" new vendor) — small polish.
- Real ACORD 25 samples (NEEDS-YOU #1); outreach plan in LAUNCH.md. Product is feature-complete
  enough for first users; the bottleneck is MC's outreach, not code.

## 2026-12-12 · Iteration 14: data retention, structured data, fresh screenshots

Shipped
- Retention setting (Account → "Keep old certificate PDFs": forever / 1–10 years, owner only, with
  confirm). Deletes only the PDF of *replaced* certificates older than the setting; each vendor's
  current certificate and all extracted details/history are kept. Runs on save and every 6 hours.
  Privacy-friendly and keeps storage bounded.
- Landing page: SoftwareApplication JSON-LD (Free $0 / Pro $29 per month). Skipped FAQ markup:
  Google limits FAQ rich results to authoritative government/health sites (my understanding, not
  re-checked this iteration), so low value.
- Landing screenshots regenerated (current UI; onboarding card hidden in the marketing shot).
- Tests: 45 unit/API + e2e (desktop/390px); all passing.

Next
- Bulk actions on the dashboard (select vendors → assign project / copy requests / delete).
- Vendor merge (duplicate vendor names from imports).
- Real ACORD 25 samples (NEEDS-YOU #1); outreach plan in LAUNCH.md.

## 2026-12-12 · Iteration 13: vendor endorsement uploads, repeat-request nudges

Shipped
- Vendor upload page: "Also have endorsements?" section lets the sub or their agent upload
  additional insured / waiver / primary & non-contributory PDFs on the same link (same 10/day
  limit). Logged as "uploaded by the vendor"; the owner's AI/WOS notes update automatically.
- Chase list: vendors asked on 2+ different days since their last certificate get a nudge to call,
  or to contact their agent directly (producer name taken from the certificate).
- Tests: 44 unit/API + e2e (desktop/390px) incl. vendor endorsement upload; all passing.

Next
- Regenerate landing screenshots (UI changed: activity, team) — `npm run screenshots`.
- Data retention setting: auto-delete certificate PDFs older than N years (privacy + storage).
- Small win for SEO: add FAQ structured data (JSON-LD) to guides — CSP allows it as a data block.
- Real ACORD 25 samples (NEEDS-YOU #1); outreach plan in LAUNCH.md.

## 2026-12-12 · Iteration 12: activity log, owner transfer, expiration-tracking guide

Shipped
- Per-vendor activity log (vendor dialog → Activity): added, certificate uploaded / entered /
  imported, vendor upload, reviewed, requested, upload link created/replaced, endorsement
  attached/removed, each with who did it. Repeat "requested" clicks the same day are collapsed.
- Owner transfer: owner can make a teammate the owner (password confirm); they swap roles and the
  account's login email follows the new owner.
- New guide: "How to track certificate of insurance expiration dates" (what to record, a suggested
  30/14/0-day renewal routine labelled as a suggestion, mid-job lapse steps deferring to the
  contract and counsel). Sitemap + footer.
- Tests: 43 unit/API + e2e (desktop/390px); all passing.

Next
- Show activity-based nudges: "requested 2× with no response" on the chase list.
- Vendor self-service: let the vendor's upload page also accept endorsement PDFs (AI/WOS).
- Import from an email forward? (needs inbound email provider; park in NEEDS-YOU).
- Real ACORD 25 samples (NEEDS-YOU #1) still the top unknown; LAUNCH.md has the outreach plan.

## 2026-12-12 · Launch kit

- LAUNCH.md for MC: who pays and why $29, where to find the first ten without ads (network,
  insurance agents, associations, permit lists, communities), three message drafts, a five-question
  ten-minute interview, go/change/stop criteria. Unverified assumptions are marked. Linked from
  NEEDS-YOU.md.

## 2026-12-12 · Iteration 11: multi-user accounts

Shipped
- Users per account (owner / member) per docs/multi-user.md. Automatic migration: every existing
  account gets an owner user with the same email + password hash; existing sessions keep working
  (tested against a hand-built legacy database).
- Owner invites a teammate from Account: gets a 7-day, single-use link to send themselves (no email
  provider). The link opens "Join <company>" with the email fixed; the teammate picks a password.
- Members can do everything with vendors, certificates, chase list, reports and export. Owner-only:
  requirements/projects, billing, invites/removal, company name, account deletion (403 otherwise;
  UI shows requirements read-only, hides billing and deletion).
- Removing a member signs them out at once; their uploads stay, attribution cleared.
- Certificate history shows who uploaded (teammate email, or "by the vendor").
- Plans: free = 1 user, Pro = 3 users (no limit in free mode without Stripe). Landing + privacy
  draft updated.
- Tests: 42 unit/API + e2e (desktop/390px) incl. invite, join, member restrictions.

Next
- Activity log per vendor (requested, uploaded, reviewed, by whom) — now possible with users.
- Owner transfer (make a member the owner) — small, needed when office managers take over.
- SEO page targeting "certificate of insurance expiration tracking" (product-led explainer).
- Real ACORD 25 samples (NEEDS-YOU #1) still the top unknown.

## 2026-12-11 · Iteration 10: stale/future certificates, decoy-proof parsing, multi-user design

Shipped
- Checks: a certificate issued over a year ago gets a "likely renewed, ask for a current one" note;
  a policy whose effective date is in the future marks the vendor "expiring" with an explanation.
- Review form: "Open the PDF to compare" link and "Not found on the PDF" placeholders.
- Parser: new adversarial fixture (shuffled drawing order + ACORD-101-style remarks page full of
  decoy dates/limits). Hardened: once "Description of Operations" is reached, nothing later can be
  read as coverage (previously a later "GENERAL LIABILITY" mention could re-open that section and
  fill a blank limit with a decoy).
- docs/multi-user.md: design for owner/member users, invites by link, audit, migration plan.
- Tests: 39 unit/API + e2e (desktop/390px); all passing.

Next
- Build multi-user per docs/multi-user.md (owner/member, invite link) — Pro differentiator.
- Real ACORD 25 samples remain the top unknown (NEEDS-YOU #1).
- SEO: consider a "COI expiration reminder" explainer page targeting "certificate of insurance
  expiration tracking" (no legal claims needed; product-led).

## 2026-12-11 · Iteration 9: parser robustness, deploy guide, printable report

Shipped
- Parser: two new harder synthetic layouts (amounts on the line under the label, mixed case,
  2-digit years, X marks, shifted table, no $ signs, holder on page 2). Found and fixed a real
  bug: with stacked amounts, GL each occurrence silently took the *next* limit ($300,000 damage to
  premises) and auto CSL was missed. Next-line amounts are now taken only from the very next line,
  under the label, and never when another label sits there: a missing value beats a wrong one.
- DEPLOY.md + deploy/ (systemd unit, Caddyfile, env example): Ubuntu VPS with automatic HTTPS,
  Stripe webhook setup, SQLite online backups, updates, Docker alternative.
- Printable status report (/app/report.html, "Report" button): needs action / expiring in 30 days
  / compliant, print or save as PDF for owners and lenders.
- Tests: 36 unit/API + e2e (desktop/390px) incl. report; all passing.

Next
- Still the biggest unknown: real ACORD 25 PDFs (NEEDS-YOU #1). Until then, keep adding
  adversarial synthetic layouts (scanned-looking text order, ACORD 101 additional remarks page).
- Show extraction confidence in the review form (which fields came from where) and warn when
  certificate date is older than 12 months.
- Multi-user accounts (office manager + owner) — likely needed for Pro value; design first.

## 2026-12-11 · Iteration 8: security limits, real screenshots, onboarding

Shipped
- Login rate limit (10 failures per email / 30 per IP per 15 min, locks even the right password),
  signup limit (10/hour per IP), sessions expire after 60 days with periodic cleanup.
  `TRUST_PROXY=1` makes limits use X-Forwarded-For behind a proxy (documented in README).
- Landing page now shows real product screenshots (dashboard, chase list, vendor upload on a
  phone), generated from sample data by `node scripts/screenshots.mjs`. Fixed: .jpg was served as
  octet-stream (would have broken images under nosniff); e2e now checks images load.
- Onboarding checklist on the dashboard (requirements, first certificate, first request) with
  links to each step; hides when done or dismissed.
- Tests: 34 unit/API + e2e (desktop/390px); all passing.

Next
- Real-world parser robustness: generate more varied synthetic layouts (two-column limits,
  multi-page, limits like "1,000,000" on next line, dates with 2-digit years) and harden.
- Weekly digest page (printable/emailable summary) for owners who want a Monday report.
- More SEO: state-agnostic "what to put in your subcontract insurance clause" only with a credible
  public source (e.g. public agency templates), else skip.
- Deployment doc for a $5 VPS (systemd + Caddy) so MC can go live in an hour.

## 2026-12-11 · Iteration 7: sample data, Stripe cancel-on-delete, draft legal pages

Shipped
- "Explore with sample vendors" on the empty dashboard: 6 sample vendors covering every status
  (expired, short limits, missing, expiring, compliant), dated relative to today. They don't count
  toward the free limit and can be removed in one click.
- Account deletion now cancels the customer's Stripe subscriptions via the API first; if Stripe
  fails, deletion is refused with instructions (tested with a mocked Stripe).
- Draft privacy policy and terms (noindex, big DRAFT banner, placeholders for company/contact/
  liability) describing exactly what the software stores, incl. the optional AI provider.
  Linked from the footer as drafts. NEEDS-YOU #8 still applies: get them reviewed.
- Tests: 33 unit/API + e2e (desktop/390px) incl. sample data load/remove.

Next
- Onboarding nudge after signup: 3-step checklist (set requirements, add first vendor, send first
  request) shown until done.
- Landing page: real product screenshots (generated from the sample dashboard) instead of text-only.
- Parser hardening with real ACORD 25 samples (NEEDS-YOU #1).
- Rate limiting on login/signup (brute force) and cleanup of old sessions.

## 2026-12-11 · Iteration 6: account settings, attention chips, keyboard access

Shipped
- Account dialog: change password (signs out other sessions), download all data (CSV), delete
  account with password confirmation; deletion cascades vendors, certificates, endorsements,
  projects, sessions and kills upload links. Blocked while a paid Pro subscription is active
  (cancel in Billing first) so nobody is billed for a deleted account.
- Dashboard "needs attention" chips: new vendor uploads to review, expired in the last 7 days,
  requested over a week ago and still waiting, expiring soon. Clicking filters the list.
- Accessibility: file pickers are keyboard-reachable (visually hidden instead of display:none),
  visible focus rings, dialogs labelled. e2e now tabs to the picker.
- Tests: 32 unit/API + e2e (desktop/390px) incl. password change and account deletion.

Next
- Stripe: on account deletion with a customer id, cancel via API automatically (needs keys to test).
- Privacy/terms page drafts marked "draft, needs review" (MC to get reviewed; NEEDS-YOU #8).
- Demo mode: "Try with sample data" button that loads 6 sample vendors so visitors see a full
  dashboard immediately (conversion).
- Parser hardening with real ACORD 25 samples (NEEDS-YOU #1).

## 2026-12-11 · Iteration 5: projects, endorsements, CSP

Shipped
- Projects: named requirement sets (e.g. "Hospital" with a $10M umbrella). Assign a vendor to a
  project and it is checked against that project's limits; the vendor upload page and email drafts
  use the same requirements. Dashboard filter by project. Deleting a project returns its vendors to
  the company default.
- Endorsement documents: attach additional insured / waiver of subrogation / primary &
  non-contributory / other PDFs per vendor. With an AI endorsement on file the "ask for the
  endorsement" note changes to "on file, read it to confirm scope"; same for waiver.
- Security: Content-Security-Policy on all HTML (inline scripts moved to files, script-src 'self').
- App surfaces load errors instead of failing silently (caught a real bug in this iteration).
- Tests: 30 unit/API + e2e (desktop/390px) incl. projects and endorsement upload; all passing.

Next
- Accessibility pass on dialogs (focus, labels), keyboard checks in e2e.
- Weekly "what changed" summary card on the dashboard (new uploads, newly expired, requested
  and still waiting > 7 days).
- Account settings: change password, delete account + data (needed before taking money).
- Parser hardening with real ACORD 25 samples (NEEDS-YOU #1).
- SEO: "COI requirements for subcontractors: what limits do GCs typically ask for?" only if a
  credible public source with numbers exists (e.g. public agency contract requirements).

## 2026-12-11 · Iteration 4: chase list, dialog layout, waiver guide

Shipped
- Chase list: one screen with every expired / missing / non-compliant / expiring vendor, each with
  a ready email (issues + upload link), "Open email", "Copy", and "Copy all emails". Sending or
  copying records a "Requested <date>" shown on the dashboard. Button shows the count.
- Vendor dialog: certificate status and actions first; vendor details collapse for existing vendors.
- New sourced guide: "Waiver of subrogation" (SUBR WVD, GL vs WC waivers, state variation).
- Tests: 27 unit/API + e2e (desktop/390px) incl. the chase list; all passing.

Next
- Emailed expiration digest once MC picks an email provider (see NEEDS-YOU). Meanwhile: an
  in-app "what changed this week" summary on the dashboard.
- Per-project requirements (different limits per job) + vendor-project assignment.
- Endorsement attachments (store AI/WOS endorsement PDFs alongside the certificate).
- Parser hardening with real ACORD 25 samples (NEEDS-YOU #1).
- Accessibility pass (focus order in dialogs, labels on icon-less buttons), basic security
  headers review (CSP).

## 2026-12-11 · Iteration 3: CSV import + spreadsheet template page

Shipped
- Import vendors from CSV (dashboard button). Flexible headers ("Vendor"/"Subcontractor"/"Company",
  "E-mail", "Expiration Date", "Additional Insured"...), dedupes by name, respects the free-plan
  limit, reports bad dates per row. Imported certificate details are tagged "Needs review".
- CSV export and import round-trip (same column names).
- New SEO page: free COI tracking spreadsheet template (CSV download) with Excel/Sheets formulas
  for days-left and EXPIRED/EXPIRING status, and an import CTA. Linked in nav, footer, sitemap.
- Tests: 26 unit/API (new CSV parser + import tests) + e2e at desktop/390px incl. CSV import.

Next
- "Expiring soon" digest view: one screen listing all expired/expiring vendors with bulk
  "copy all request emails"; later an emailed digest once MC picks an email provider.
- Per-project requirements; endorsement attachments.
- Parser hardening against real ACORD 25 variants (needs real samples; see NEEDS-YOU #1).
- Vendor dialog: certificate section above the vendor form for existing vendors.
- More sourced SEO: "waiver of subrogation explained for contractors".

## 2026-12-11 · Iteration 2: vendor upload link + second guide

Shipped
- Vendor upload link (`/u/<token>`): a sub or their agent uploads a renewed certificate with no
  account. The page shows the company's requirements; after upload it tells the vendor what looks
  short so they can go straight back to their agent. Rate limited (10/day per link), regenerable
  (old link dies), the token is never exposed in API output. The owner sees "New upload: review".
- Email drafts automatically include the vendor's upload link.
- New sourced guide: "Certificate holder vs additional insured" (sitemap + footer links).
- Landing page mentions the upload link. Tests: 23 unit/API + e2e (desktop + 390px) incl. the
  vendor upload flow, all passing.

Next
- Expiration digest: owner-facing email/summary of what expires in the next N days (needs an email
  provider; build the digest + "copy all requests" view first).
- Bulk import vendors from CSV (people already have a spreadsheet); downloadable COI tracking
  spreadsheet template as an SEO page.
- Per-project requirements; endorsement attachments.
- Parser hardening against real ACORD 25 variants (needs real samples; see NEEDS-YOU #1).
- Vendor dialog: put the certificate section above the vendor form for existing vendors.

## 2026-12-11 · Iteration 1: plan + working MVP

Shipped
- PLAN.md: problem, competitors with sourced prices (TrustLayer free <=50 vendors, Certificial
  $49, Certo $29, myCOI quote-only), $0 / $29 pricing, no-sales-call distribution, risks, roadmap.
- MVP app (Node 22 + built-in SQLite + pdfjs): signup/login, requirements, vendors, PDF upload with
  extraction from text layer and fillable-form fields, human review form, compliance status
  (expired / non-compliant / expiring / compliant / missing) with reasons, renewal / deficiency /
  request email drafts (mailto + copy), certificate history + PDF download, CSV export.
- Optional AI extraction behind `ANTHROPIC_API_KEY` + `AI_MODEL`; falls back silently.
- Stripe Checkout + billing portal + signed webhook; free mode (all unlocked) without keys.
- SEO pages: free COI checker (upload PDF, no signup), COI request letter generator, "How to read
  an ACORD 25" guide with sources; sitemap, robots, canonical.
- Tests: 22 unit/API tests (`npm test`), Playwright e2e at 1280px and 390px (`npm run e2e`), all pass.

Next
- Vendor upload link (no-login page where a sub uploads their renewed COI).
- Expiration digest email (needs an email provider; draft-only until MC sets one up).
- Per-project requirements; endorsement attachments.
- More SEO: COI tracking spreadsheet template (CSV download), "additional insured vs certificate
  holder" explainer, "waiver of subrogation" explainer (sourced only).
- Harden parser against real ACORD 25 variants (multi-line rows, limits in thousands, page 2).
- Move vendor dialog's certificate section above the vendor form for existing vendors.
