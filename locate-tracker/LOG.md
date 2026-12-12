# Locate Tracker: log (newest first)

## 2026-12-12: iteration 37, icon matches the new brand color
- App icon (SVG + 180/192/512 PNG) re-rendered in #c2410c to match the darker brand from iteration 36.
- State of the venture: the product is feature-complete for a first test with crews. What moves it
  forward now is MC's part: verify rules against official text (NEEDS-YOU #1), collect real ticket
  emails, and run the 10 crew conversations (LAUNCH.md). Loop iterations from here are maintenance.

## 2026-12-12: iteration 36, outdoor readability and labels
- Contrast audit of every theme color pair. White on the orange primary buttons ("Call 811", "Add
  ticket") was 3.7:1, under the 4.5:1 guideline; brand darkened #e2571e → #c2410c (5.2:1). "OK" green
  on its badge 4.7 → 6.1:1 (#17663a). All other pairs already ≥5:1 (dark theme ≥6.7:1).
- Browser check now asserts every input, select, button and image on the form and job-site view has
  an accessible name (all did).
- Tests: 66 unit/server/page, Playwright check passing (`npm run check`).

## 2026-12-12: iteration 35, speed with many tickets
- Status for 1,000 tickets took 121 ms here (likely ~0.5-1 s on a phone, on every list render)
  because holiday calendars were rebuilt several times per ticket. Cached per state and year:
  21 ms. A perf test keeps 1,000 tickets under 300 ms.
- Tests: 66 unit/server/page, Playwright check passing (`npm run check`).

## 2026-12-12: iteration 34, parser check against Gopher State's sample
- Gopher State One Call's excavator copy shows "Legal Start Date and Time: 01/12/2023 9:30 AM"; test
  added, parser already handled it. Texas811 and others publish no sample text that search can reach.
- Parser tuning is now blocked on real ticket emails (LAUNCH.md asks MC to collect one).
- Tests: 65 unit/server/page.

## 2026-12-12: iteration 33, paste parser vs a real published format
Shipped:
- MISS DIG 811 publishes a plain-text ticket sample ("TICKET NO= ...", "REQUEST DATE= 2026-03-09T15:20:59-04:00",
  "WORK TO BEGIN DATE= ..."). The parser now accepts "=" separators and "Request Date", and a test
  models that layout (made-up values).
- State detection: "City, ST 12345" in the address wins; then one-call center names for ~37 single-
  state centers (was 5); "USA North" is CA unless the text says Nevada/NV (it serves both). Dig Safe
  and Miss Utility serve several states, so they don't decide alone.
- Fixed: "State: constructor" in pasted text resolved to a JS built-in (same inherited-key class as
  iteration 30); now an own-property check.
- Tests: 64 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Real ticket emails from crews remain the best parser input (LAUNCH.md asks for one).
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 32, security review of the app layer
A fresh reviewer probed share links, backups, paste, photos, URL params and the server.
- **Confirmed and fixed:** a malformed backup file (bad date, `responses: {}` or `[null]`) was saved
  and then crashed the ticket list on every load, hiding the restore button; the only way out was
  wiping all tickets. Now backup tickets go through the same whitelist as share links
  (`sanitizeTicket` in share.js); bad ones are skipped and counted ("1 unreadable ticket skipped").
  Backstop: one ticket whose status can't be computed shows "This ticket has a problem - edit or
  delete it" instead of taking down the list. Reviewer's proof-of-concept now renders normally.
- **Hardening from the same review:** malformed URL paths get 400 (was a 500 with a logged stack);
  static path check requires the path separator; .ics text escapes lone CR.
- **Checked OK by the reviewer:** every untrusted field reaching innerHTML is escaped; no javascript:
  URLs; no prototype pollution; no traversal; no third-party leaks.
- Tests: 62 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 31, expiry time in the form
Shipped:
- The form now has an optional time next to "Expiration on ticket"; a time pasted from the ticket
  email is kept, so a ticket that expires at 06:00 stops being diggable at 06:00 (engine fix from
  iteration 30 now reachable from the UI).
- "Filled:" message after pasting uses plain words (call time, start date) instead of field names.
- Tests: 60 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 30, independent review: 5 bugs fixed
An independent reviewer (fresh agent, no access to my conclusions) tried concrete inputs against the
engine and confirmed five bugs. All fixed, each with a regression test (test/review-regressions.test.js):
1. **Late expiry / wrong "OK to dig".** Lives and start windows counted "from the start" used the
   cautious (late) legal-start estimate and ignored a printed start. TN example: printed start Nov 13
   gave last day Nov 30 and "renew, can dig" on Nov 28; correct is Nov 27 and expired. Now they count
   from the printed start, else the earliest possible start (weekends only, no holidays). Affected:
   TN MN OK UT ND MD SC AL NM NE SD (life), MI WI LA MT (start window).
2. **Crash from inherited keys.** A share link or backup with state "constructor"/"toString" was
   accepted; a bad backup bricked the list. Now `Object.hasOwn(STATES, ...)` everywhere.
3. **One time zone per state.** Split states (FL panhandle, east TN, El Paso, western KY, IN corners,
   MI UP, north ID, Malheur OR, western KS/NE/SD/ND, Aleutians, Navajo Nation) read "now" on the wrong
   clock, so OK/expired could flip an hour early or late. Tickets in those 14 states now have a
   time-zone picker; the zone travels in share links.
4. **Printed expiry time ignored.** "Expires 06:00" stayed diggable all day. Engine now honors a time
   when one is present (the form still takes a date only; paste can supply the time).
5. **Calendar escaping.** Semicolons weren't escaped in .ics text.
- Tests: 59 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Let the form keep a printed expiry time (datetime input).
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 29, start-by deadlines in reminders
Shipped:
- Calendar export now includes a "start digging by" event (alarms 2 days before and on the day) for
  states with a start window (OH, IL, NY, WI, NJ, MI, LA, MT, ME, RI, DE, AK, MO), until the ticket
  is marked "digging has started". Before this, the most important date in those states had no reminder.
- New `daysToDue` (days to start-by if not started, else to renew-by). The Today card's "renew or start
  this week" now uses it, so start deadlines in states without a fixed expiry show up there too.
- Tests: 53 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 28, ticket status sweep, second start-window bug
Shipped:
- Status sweep: 51 states × 40 random tickets (with/without printed start up to 11 days after the
  estimate, printed expiry, a pending response) × every day for 45 days. Checks the app never says
  "dig" before the start, after expiry or with responses open, and never says "start window passed"
  during the waiting period.
- Bug it found: a ticket whose printed start date is later than our estimate (excavator chose a later
  start) could show "Start window passed" while still in the waiting period, because the start-by date
  came from our estimate and that check ran before the waiting check. Now start-by follows the printed
  start for windows counted from the start, is never before the start, and the window check only
  applies once the start has passed.
- First version of the sweep missed it (weak test RNG with correlated low bits); switched to
  mulberry32 and confirmed the sweep fails on the old engine and passes on the new.
- Tests: 51 unit/server/page, Playwright check passing (`npm run check`).

Next:
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 27, invariant sweep caught a real bug
Shipped:
- New sweep test: every state × every day of 2026-2027 × 3 times of day (~111k cases) checks that
  start > notice, last day ≥ start, renew-by ≤ last day and ≥ notice, start-by ≥ notice and ≥ legal start.
- Bug it found: in WI and LA, near holidays the "start digging by" date fell before the legal start
  date, because I counted those start windows from the call date as a "cautious" shortcut. Their rules
  (and MI's and MT's) count from the scheduled start / mark-by / marking date. Start windows can now be
  counted from the legal start (`startWindow.from: 'legalStart'`); WI, LA, MI, MT use it.
- Tests: 50 unit/server/page incl. the sweep, Playwright check passing (`npm run check`).

Next:
- Same kind of sweep for printed-date overrides and ticketStatus transitions.
- Polish; rule research only where search still helps.

## 2026-12-12: iteration 26, docs and hosting prep
Shipped:
- README rewritten to match the product as it is now; PLAN.md gets a "where it stands" section.
- Dockerfile (node:22-alpine, non-root, port 8080) + .dockerignore. Untested: no Docker daemon here.
- `npm run check` runs build + unit tests + browser check in one go.

Next:
- Polish: Spanish for the add-ticket form (if interviews say crews add tickets).
- Rule research only where search still helps.

## 2026-12-12: iteration 25, VA and WA renewal, VT positive response
Shipped:
- VA renewal: request an Update ticket 3 working days before expiry; extends another 15 working days
  (may get a new ticket number); expired-ticket digging is a violation; Remark for faded marks.
- WA renewal: marks maintained up to 45 days, then a new locate (additional notice) before more digging.
- VT positive response: inspect site; if unmarked, call Dig Safe for a remark before digging.
- NJ and SC renewal, and Dig Safe's positive response for MA/NH/ME/RI: searches found nothing usable.
- Tests: 49 unit/server/page, 92 Playwright checks, all passing.

Next:
- The remaining gaps are mostly small states where search excerpts come up empty; these need the
  official text (NEEDS-YOU #1). Reduce iteration cadence on rule research; keep polishing product.

## 2026-12-12: iteration 24, Spanish ticket list
Shipped:
- Ticket list and "Today" card in Spanish (status badges, days left, dates, buttons) with the same
  EN/ES toggle; the choice carries over to the job-site view.
- Not translated yet: add/edit ticket form, backup card, free-plan note, archive (office-side screens).
- Tests: 48 unit/server/page, 92 Playwright checks, all passing.

Next:
- Remaining rule gaps one state at a time (renewal 27 states, positive response 24 states unverified).
- Spanish for the form if crews (not just offices) add tickets; ask in interviews.

## 2026-12-12: iteration 23, Spanish job-site view
Shipped:
- EN/ES toggle on the job-site view (status, dates, buttons, utility responses, photos, print sheet).
  Choice is remembered; share links made in Spanish open in Spanish (?lang=es).
- State rule texts stay in English, labeled "Texto de la regla en inglés, de la fuente:", because they
  restate legal sources and an unverified translation would add risk.
- Spanish copy is my own translation: MC should have a native speaker from the trade read it
  (added to NEEDS-YOU).
- Caught and fixed a template-quoting bug the browser check exposed; added a test that parses every
  browser module so this can't ship again.
- Tests: 48 unit/server/page, 90 Playwright checks, all passing.

Next:
- Spanish for the ticket list and add-ticket form.
- Remaining rule gaps one state at a time.

## 2026-12-12: iteration 22, state-page FAQs + structured data
Shipped:
- Every state page now ends with "Common questions" (how long a ticket is good for, wait time, start
  window, renewal, positive response, tolerance zone), built only from sourced rules; unverified ones
  say "use the date on your ticket"; disputed ones say sources disagree.
- Matching schema.org FAQPage JSON-LD in each state page's head, for search results.
- New test checks every generated state page has valid FAQ JSON-LD.
- Tests: 44 unit/server/page, 88 Playwright checks, all passing.

Next:
- Product polish: per-state "share this page" / print-friendly rule card for the truck;
  Spanish-language versions of the job-site view (many crews are Spanish-speaking).
- Remaining rule gaps one state at a time.

## 2026-12-12: iteration 21, center links
Shipped:
- Center links for AK (811ak.com), AR (arkonecall.com), MT (montana811.org), NE (nebraska811.com),
  NM (nm811.org), SD (sdonecall.com), HI (digsafelyhawaii.com), taken from search results citing
  Kansas 811's directory of other state one-call centers. Marked in code as such.
- Still no confirmed link: AL (alabama811.com seen only as a guess), WV (wv811.com vs Miss Utility
  of WV; sources conflict).
- Positive-response search for KY/LA/IA/KS returned nothing state-specific.
- Tests: 43 unit/server, 88 Playwright checks, all passing.

Next:
- Rule research is close to what search excerpts can give. Highest value now is MC's part:
  official-text verification (NEEDS-YOU #1) and real-crew conversations (LAUNCH.md).
- Meanwhile: positive response / renewal for remaining states one at a time; product polish.

## 2026-12-12: iteration 20, MD SC OK NV
Shipped:
- MD renewal: expired tickets are locked (no updates or discrepancy reports); new ticket before 12
  business days end.
- SC positive response: must check it before beginning work.
- OK: positive response mandatory (Code 9 = no response); no digging after day 14 without an update;
  code 14 "Extend" if marks still visible. Caveat: May 2026 proposal to go to 30 days, not adopted.
- NV positive response: EPR codes changed Jan 1, 2026; "001 Clear" only when no facilities.
- Coverage now: positive response sourced in 27 of 51 states, renewal in 24 of 51.
- Tests: 43 unit/server, 88 Playwright checks, all passing.

Next:
- Positive response / renewal for the rest (KY, OR, AL, LA, IA, CT, UT, KS, AR, NE, NM, WV ...).
- Center URLs still unconfirmed: AR, NM, NE, WV, MT, SD, AK, HI.

## 2026-12-12: iteration 19, law-changes page, TX/GA sources, WI/MO positive response
Shipped:
- New SEO page /states/changes.html: "811 law changes, 2023–2026" (MN, OH HB 227, OR, WA, IL, MS,
  IN HB 1122, LA HB 292), each with its source. Data in `RECENT_CHANGES` in states.js; tested.
- Texas: added a 2022 PUC filing citing RRC rule 18.1 = 14 working days. Still disputed against
  Texas Gas Service's 2026 "14 calendar days"; the calculator keeps the earlier (calendar) date.
- Georgia: added the 2026 Excavator Guide (3 business days). Still disputed against older statute text
  (48 hours / 2 business days); calculator keeps 3.
- WI positive response: voluntary program; "Not Participating/No Response" isn't clear.
- MO positive response: call again if an operator hasn't responded (2017 summary).
- Tests: 43 unit/server, 88 Playwright checks, all passing.

Next:
- Positive response / renewal for MD, SC, KY, OK, OR, AL, LA, IA, CT, UT, NV.
- Remaining disputes: TX, GA, CO, MO, MA, KY, IA, UT, NM, DE, SD, DC (need official text; see NEEDS-YOU #1).
- Center URLs still unconfirmed: AR, NM, NE, WV, MT, SD, AK, HI.

## 2026-12-12: iteration 18, positive response for AZ CO TN MN; IN renewal
Shipped:
- AZ: no excavating until all facilities are marked or you're told marking is unnecessary; interactive
  positive response system; fines up to $5,000 (AZ Corporation Commission).
- CO: dig only after the online ticket shows Positive Response and marks are verified; tolerance zone
  now sourced (18 in, hand dig only).
- TN: dig once all utilities responded or the legal start arrives; 2nd Notice legally required if
  responses are missing after 3 working days or lines look unmarked.
- MN: electronic positive response mandatory since Aug 1, 2026; check GSOC's PR site.
- IN: extensions/remarks at least 2 full working days before expiry (renew-by now computed).
- Tests: 42 unit/server, 84 Playwright checks, all passing.

Next:
- Positive response / renewal for MO, WI, MD, SC, KY, OK, OR, AL, LA, IA.
- Remaining disputes: TX, GA, CO (notice), MO, MA, KY, IA, UT, NM, DE, SD, DC.
- Center URLs still unconfirmed: AR, NM, NE, WV, MT, SD, AK, HI.

## 2026-12-12: iteration 17, three disputes resolved
Shipped:
- Alabama ticket life: 20 working days from the proposed start (Ala. Code 37-15-4(d), in effect since
  Jan 1, 2020; the 2017 summary's 10 days predates it). No longer disputed.
- Mississippi ticket life: 20 calendar days (MS811's GeoCall system states it; 2025 HB 1191).
  No longer disputed.
- Oregon ticket life: 30 days (OUNC says the OAR 952-001-0010(23) amendment took effect in 2026).
  No longer disputed.
- Kansas center link: kansas811.com (KCC news release, Apr 2026).
- Tests: 41 unit/server, 84 Playwright checks, all passing.

Next:
- Renewal + positive response for AZ, CO, TN, IN, MO, MN, WI, MD, SC.
- Remaining disputes: TX, GA, OH (law change, not a dispute), CO, MO, MA, KY, IA, UT, NM, DE, SD, DC.
- Center URLs still unconfirmed: AR, NM, NE, WV, MT, SD, AK, HI.

## 2026-12-12: iteration 16, renewal + positive response for the biggest states
Shipped:
- The 10 biggest states now all have renewal guidance and a positive-response rule with sources:
  - FL renewal: no statutory lead time found; Sunshine 811 notes renewals are common and asks
    excavators not to over-renew. Renew before day 30.
  - NY: once started, maintain marks (753-3.5), no fixed expiry found; new request if the start is
    postponed more than 10 working days after marking.
  - PA positive response: KARL system, 7 response codes, check any time at 1-800-222-6470; "999"
    means no response (owner violation), not clear.
  - MI renewal: no extension; new ticket before day 21 (or a Project 180-Day ticket).
- Also: VA (must "review and heed" positive response before digging, § 56-265.24(A); SCC line),
  WA (since Jan 1, 2026 no digging until every operator gives positive response; white-lining
  required), NJ (operators respond electronically within 3 business days).
- Tests: 41 unit/server, 84 Playwright checks, all passing.

Next:
- Renewal + positive response for the next tier: AZ, CO, TN, IN, MO, MN, WI, MD, SC, AL.
- Confirm missing center URLs (AL KS AR NM NE WV MT SD AK HI).
- Resolve disputes with newer sources (MS 2025 effective date, OR 2025 rule, AL 2022 code).

## 2026-12-12: iteration 15, all 50 states + DC
Shipped:
- Added South Dakota, North Dakota, Wyoming, Alaska, Hawaii, District of Columbia. Coverage is now
  all 50 states and DC (51 rule sets, 55 generated pages). Landing/index copy updated.
  - SD: 2 working days; 21-day life (working vs calendar disputed, uses calendar from start).
  - ND: 48 business hours; 21 calendar days from the start; 24-inch zone.
  - WY: 2-14 business days; 14 business days' life; 24-inch zone.
  - AK: 2-15 working days (remote 10-20); begin within 15 working days; life unverified.
  - HI: 5 working days; life unverified; 30-inch zone (2017 summary).
  - DC: 48 h (code) vs 96 h (Miss Utility), uses 96; valid 15 days; 18-inch zone.
- Verification status across all 51 (every non-unverified rule is a search excerpt, none official yet):
  - waiting period: 46 excerpt, 5 disputed
  - ticket life: 38 excerpt, 8 disputed, 5 unverified (app asks for the ticket's date)
  - renewal timing: 18 excerpt, 33 unverified
  - positive response: 14 excerpt, 37 unverified
  - tolerance zone: 40 excerpt, 1 disputed, 10 unverified
  - disputed somewhere: TX GA OH CO MO MA AL KY OR IA UT MS NM DE SD DC
  - no confirmed center link: AL KS AR NM NE WV MT SD AK HI
- Tests: 41 unit/server, 84 Playwright checks, all passing.

Next:
- Fill renewal timing and positive response for the biggest states first (by contractor count):
  CA, TX, FL, NY, PA, IL, OH, GA, NC, MI.
- Confirm missing center URLs.
- Resolve disputes where a newer official source exists (e.g. MS 2025 amendment effective date,
  OR 2025 rulemaking, AL 2022 code).

## 2026-12-12: iteration 14, 45 states
Shipped:
- Added Montana, Maine, Vermont, Rhode Island, Delaware (45 states), all "search excerpt, pending
  official text".
  - MT: 2 business days; dig within 30 days of marking or re-request; 18-inch zone.
  - ME: 72 business hours, max 30 days; start within 30 days; 60-day life (2017 summary).
  - VT: 48 working hours, max 30 days; premark; valid 30 days or until marks fade.
  - RI: 72 business hours, max 30 days; start within 30 days; no expiry while marks are maintained.
  - DE: 2-10 working days (call day not counted); start within 10 days (calendar vs working
    disputed, uses calendar); no expiry while work is continuous; 24-inch zone.
- Tests: 40 unit/server, 84 Playwright checks, all passing.

Next:
- Remaining: SD, ND, WY, AK, HI, DC.
- Center URLs unconfirmed: AL, KS, AR, NM, NE, WV, MT.
- Then: a pass over open rule items (renewal timing, positive response, tolerance zones, holidays).

## 2026-12-12: iteration 13, 40 states
Shipped:
- Added New Mexico, Nebraska, Idaho, West Virginia, New Hampshire (40 states), all "search excerpt,
  pending official text".
  - NM: 2 working days; life 15 vs 10 working days disputed (uses 10 from start); width + 18 in.
  - NE: 2-10 business days; expires 17 calendar days after the start date (14 for a refresh).
  - ID: 2-10 business days + 8 business hours for utilities (start estimate set to 5 p.m.); life
    unverified; 24-inch zone; white-line pre-marking.
  - WV: 48 hours / 2 working days, max 10 days; update past 15 days; extend 48 h before expiry.
  - NH: 72 business hours; premark required; 30-day ticket; 18-inch zone.
- Tests: 39 unit/server, 84 Playwright checks, all passing.

Next:
- Remaining: MT, ME, VT, RI, DE, SD, ND, WY, AK, HI, DC.
- Center URLs unconfirmed: AL, KS, AR, NM, NE, WV.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).

## 2026-12-12: iteration 12, 35 states
Shipped:
- Added Utah, Nevada, Arkansas, Mississippi, Connecticut (35 states), all "search excerpt, pending
  official text".
  - UT: 3 business days (Blue Stakes) vs 2 (2017 summary), uses 3; ticket good 14 days from the
    legal dig date; update 3 business days (not sooner than 7 days) before "Good Thru".
  - NV: 2 working days to 28 calendar days; valid 28 days (NAC 455.165), up to two 28-day extensions.
  - AR: 2-10 full working days; effective 20 working days from notice; 18-inch zone.
  - MS: 2-10 working days; life 14 → 20 days per 2025 amendments (effective date unconfirmed; uses 14);
    renew 2-3 working days before expiry.
  - CT: two full days (excl. weekends/holidays) to 30 days; mark-out validity unverified (asks for
    the ticket's date); 18-inch zone; white-lining required.
- Tests: 38 unit/server, 84 Playwright checks, all passing.

Next:
- Remaining states: NM, NE, ID, MT, NH, ME, VT, RI, DE, WV, SD, ND, WY, AK, HI (+ DC).
- Open rule items (renewal timing, positive response, tolerance zones, holidays).
- Center URLs still unconfirmed: AL, KS, AR.

## 2026-12-12: iteration 11, 30 states, center links
Shipped:
- Center web addresses confirmed from search sources: Louisiana laonecall.com (LA Secretary of
  State page), Kentucky kentucky811.org (KYTC card), Missouri mo1call.com, New Jersey nj1-call.org,
  Illinois illinois1call.com (one-call directories). Alabama and Kansas still have no link (unconfirmed).
- Added Iowa (48 business hours; life 20 vs 25 days disputed, uses 20; 18-inch zone) and Kansas
  (2 full working days to 15 calendar days; 15-day life; from a 2017 federal summary only).
- Utah and Nevada searches returned nothing usable; not added yet.
- Tests: 37 unit/server, 84 Playwright checks, all passing.

Next:
- Utah, Nevada (retry with other queries), AR, MS, CT, NM, NE, ID, MT, NH, ME, VT, RI, DE, WV,
  SD, ND, WY, AK, HI.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).

## 2026-12-12: launch kit
- Wrote LAUNCH.md for MC: who pays (fence, irrigation, pool, small plumbing/excavation crews with
  several open tickets), where to find the first ten without ads, three message drafts, a five-question
  interview, and go / change / stop criteria. Nothing sent; unverified claims marked.

## 2026-12-12: iteration 10, 28 states
Shipped:
- Added Alabama, Louisiana, Kentucky, Oklahoma, Oregon (28 states), all "search excerpt, pending
  official text".
  - AL: 2 full working days; life is disputed (2022 code text: 20 working days from the start;
    2017 summary: 10; directories: 14 calendar), so the calculator uses 10 working days until verified.
  - LA: 48-120 hours (excl. weekends/holidays); since Aug 2023 work must start within 120 hours of
    the mark-by time; 20-day life per 2017 summary (may have changed); holiday list removed in 2023.
  - KY: 2-10 working days; valid 21 calendar days; tolerance zone disputed (width + 18 in vs a 4-ft
    strip in the PSC's 2024 text).
  - OK: 48 business hours, max 10 days; expires 14 calendar days after the start date (OKIE811 2026).
  - OR: 2-10 business days; life 45 → 30 days per a 2025 rulemaking (adoption unconfirmed; uses 30).
- States can now have no center link (AL, LA, KY web addresses unconfirmed), rather than a guess.
- Tests: 36 unit/server, 84 Playwright checks, all passing.

Next:
- Find official center URLs for AL, LA, KY, NJ, IL, WA, MO.
- More states: UT, NV, IA, KS, AR, MS, CT, NM, NE, ID, MT, NH, ME, VT, RI, DE, WV, SD, ND, WY, AK, HI.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).
- Emergency-ticket note per state.

## 2026-12-11: iteration 9, printable ticket sheet
Shipped:
- "Print for the truck" on the job-site view: print styles turn it into a one-page sheet (ticket #,
  job, address, dig-from / renew-by / last-day, each utility's response with a checkbox, the state's
  tolerance zone / positive response / renewal rules with their source status, photos if any) and a
  "printed at ... check again before digging" line. Buttons and controls are hidden on paper.
- Tests: 35 unit/server, 84 Playwright checks (incl. print-media emulation), all passing.

Next:
- More states: AL, LA, KY, OK, OR, UT, NV, IA, KS, AR, MS, CT.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).
- Emergency-ticket note per state.

## 2026-12-11: iteration 8, 23 states
Shipped:
- Added Minnesota, Wisconsin, Massachusetts, Maryland, South Carolina (23 states), all "search
  excerpt, pending official text" with sources.
  - MN: 48 hours excl. notice day/weekends/holidays; 14-day life from the stated start; new notice
    48 business hours before expiry; "Meet" ticket for jobs 1 mile+ (since Aug 2024).
  - WI: 3 working days; start within 10 calendar days; re-notify if work stops >10 days; 18-inch zone.
  - MA: 72 business hours; ticket 30 days (conflict: 2017 federal summary says no expiry while
    digging continues; uses 30); 18-inch zone.
  - MD: start date 3-12 business days after the ticket; valid 12 business days after the start date
    (2026 statute text); owners respond within 2 business days.
  - SC: 3 full working days; valid 15 working days from start; zone = half diameter + 24 in (2012 Act).
- Engine: `countBaseDay` for working-day lives that count the start day as day 1 (SC).
- Tests: 35 unit/server, 80 Playwright checks, all passing.

Next:
- More states: AL, LA, KY, OK, OR, UT, NV, IA, KS, AR, MS, CT.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).
- Printable one-page ticket sheet for the truck; emergency-ticket note per state.

## 2026-12-11: iteration 7, works offline, installable, today summary
Shipped:
- **Offline / installable (PWA):** manifest, app icon (SVG + 180/192/512 PNG), and a service worker
  generated by the build with a content hash. Network-first with cache fallback: online users always
  get the latest; with no signal on a job site, the tracker and job-site view still open from the
  last copy. "Add to Home Screen" gives an app icon.
- **Today card** at the top of the ticket list: OK to dig, not yet, renew/start this week, expired,
  with job names.
- Tests: 34 unit/server, 80 Playwright checks (incl. reload with the network off), all passing.

Next:
- More states: MN, WI, MA, MD, SC, AL, LA, KY, OK, OR, UT, NV.
- Open rule items (renewal timing, positive response, tolerance zones, holidays).
- Consider an "emergency ticket" note per state and a printable one-page ticket sheet for the truck.

## 2026-12-11: iteration 6, renew, job done, photos, backup
Shipped:
- **Renew (new ticket):** one tap from the job-site view starts a new ticket for the same job and
  address with the call time set to now and every utility reset to pending. On save the old ticket
  moves to the archive as "renewed".
- **Job done:** archives the ticket. Archived tickets don't count toward the free limit and live
  under "Finished and renewed tickets" (move back or delete).
- **Photos of the marks:** take or attach photos per ticket; shrunk to ~1600px JPEG and kept in
  IndexedDB on the phone (never uploaded). Deleted with the ticket.
- **Backup/restore:** save all tickets as a JSON file and restore on another phone (merge by id).
  Mitigates the "lost phone loses tickets" risk until there's sync.
- Tests: 34 unit/server, 76 Playwright checks (photo, backup→restore in a fresh browser, renew,
  job done), all passing.

Next:
- More states: MN, WI, MA, MD, SC, AL, LA, KY, OK, OR, UT, NV.
- Open rule items (see iteration 5 list).
- Product: a "today" summary at the top of the list (what can be dug today, what needs renewing
  this week); PWA manifest + offline cache so the job-site view works with no signal.

## 2026-12-11: iteration 5, 18 states
Shipped:
- Added Colorado, New Jersey, Indiana, Tennessee, Missouri (18 states). All "search excerpt,
  pending official text", each with source and check date.
  - CO: statute 2 business days vs Colorado 811 "3 business days" (conflict, uses 3); marks valid
    30 days; update 2 business days before.
  - NJ: 3-10 business days' notice; must start within 10 business days; valid 45 business days
    (older rule: 30); 24-inch zone.
  - IN: 2 full working days, deadline 7:00 a.m. next working day; may start earlier if all operators
    positively respond (since Jan 2025); ticket expires 20 calendar days AFTER the notice date
    (170 IAC 5-5-1.3); zone = facility width + 2 ft each side (HB 1122).
  - TN: 3 working days; ticket valid 15 calendar days from the legal start date; update 3 working
    days before expiry; zone = width + 24 in each side.
  - MO: 3 working days (MOCS manual) vs 2 (2017 federal summary) (conflict, uses 3); must begin within
    10 working days or relocate; no fixed ticket life in statute.
- Engine: optional start time on the waiting period (Indiana 7:00 a.m.), ticket life counted from
  the legal start date (Tennessee), and "N days after" wording handled exactly (Indiana).
- Tests: 32 unit/server, 60 Playwright checks, all passing.

Next:
- Unconfirmed center URLs: nj1-call.org (NJ), illinois1call.com (IL); MO and WA link to state pages.
- Still open: renewal timing (FL, MI, VA, WA, NJ, IN), positive response (AZ, PA, VA, WA, CO, NJ, TN,
  MO), tolerance zone (IL, WA, CO), max advance (several), holiday lists.
- More states: MN, WI, MA, MD, SC, AL, LA, KY, OK, OR, UT, NV.
- Product: photo of the marks per ticket (on device); "copy ticket for renewal" button.

## 2026-12-11: iteration 4, crew share links, positive response
Shipped:
- **Share with crew:** the job-site view has a "Share with crew" button that texts or copies a link.
  The ticket rides inside the link's #fragment, so the crew member needs no app, account or server.
  They see the same STOP/OK view and can save the ticket to their own phone. Shared links are
  treated as untrusted: fields are whitelisted and capped, and bad links show a friendly error.
- Positive response rules added or sourced: IL (since Jan 1, 2026, excavators must confirm in JULIE's
  system that every utility posted a status; "no show/incomplete" request otherwise), NY (Ticket Check
  if no email/fax), OH (OHIO811 positive response page), plus extra sources for CA and FL.
- New SEO page: "811 positive response by state" with a pre-dig checklist.
- Washington link now goes to the state utility commission page (811 web address unconfirmed:
  digsafewashington.com vs callbeforeyoudig.com).
- Tests: 29 unit/server, 60 Playwright checks (incl. share → open in a fresh browser → save), all pass.

Next:
- Still open: illinois1call.com unconfirmed; renewal timing (FL, MI, VA, WA); positive response
  (AZ, PA, VA, WA); tolerance zone (IL, WA); NY ticket life after start; holiday lists.
- More states: CO, NJ, IN, TN, MO, MN, WI, MA, MD, SC, AL, LA.
- Consider: per-ticket photo of marks (stored on the device), and "days until expiry" push via
  calendar already works; email reminders need hosting (NEEDS-YOU).

## 2026-12-11: iteration 3, 13 states, start windows as their own rule
Shipped:
- Added Illinois, New York, Michigan, Virginia, Washington (13 states now). Every rule is still
  "search excerpt, pending official text", with source and check date.
  - IL: 48 hours' notice (counted on working days only, the cautious reading), must start within
    14 days, 28-day life.
  - NY: 2-10 working days' notice, must start within 10 working days. Ticket life after work starts
    is unverified, so the app asks for the date on the ticket.
  - MI: 72 hours' notice, start within 14 days of the ticket's start date, 21-day life (180 days for
    long jobs), 48-inch "caution zone".
  - VA: 3 working days (VA811 guidance), 15 working days' life (Va. Code 56-265.17), 24-inch zone.
  - WA: 2-10 business days' notice, marks expire 45 calendar days after notice (RCW 19.122.030).
- "Must start within N days" is now its own rule (`startWindow`), alongside the ticket life. Ohio
  now uses it too. The app shows "Start digging by" until "Digging has started" is ticked.
- FL: added Sunshine 811 HPSI page as a second source for the 30-day life. Renewal timing is still
  unverified; I found no official Sunshine 811 renewal guidance.
- The state index is now a 4-column comparison table that stays readable at 390px.
- Tests: 27 unit/server, 50 Playwright checks, all passing.

Next:
- Check the center URLs I haven't confirmed: illinois1call.com (JULIE), washington811.com.
- Still open: renewal timing (FL, MI, VA, WA), positive response (OH, AZ, PA, IL, NY, VA, WA),
  tolerance zone (IL, WA), NY ticket life after start, per-state holiday lists.
- More states: CO, NJ, IN, TN, MO, MN, WI, MA, MD, SC, AL, LA.
- "What is positive response" explainer page; per-state FAQ blocks for long-tail queries.

## 2026-12-11: iteration 2, three more states, NC ticket life, start windows
Shipped:
- Added Ohio, Arizona, Pennsylvania (8 states now). All rules still "search excerpt, pending
  official text", each with source and check date.
  - Ohio uses the HB 227 rules (effective June 9, 2026): 2 working days, and work must start within 16
    calendar days; once started the ticket lasts while the marks do. Flagged that older guides differ.
  - Arizona: 2 working days for operators to mark; marks valid 15 working days from marking (we count
    from the call date, weekends only, so the date is never late); renew 2 working days before.
  - Pennsylvania: 3-10 business days notice; no fixed ticket life (re-notify if marks are lost).
- North Carolina ticket life now set: 28 calendar days per NC811's July 2026 guide (older guides: 15
  working days); update 3 full working days before day 28.
- Texas tolerance zone: RRC pipeline rule (half diameter + 18 in) and Texas811's note that the one-call
  law sets none.
- Engine: working-day ticket lives, "start within N days" windows, "no fixed expiry"; app gets a
  "Digging has started" checkbox and a "Start window passed - notify 811 again" status.
- New SEO page: tolerance zone by state. Phone header layout fixed.
- Tests: 24 unit/server, 46 Playwright checks (desktop + 390px), all passing.

Next:
- Still open: FL renewal timing, max advance notice (FL, TX, NC, AZ), positive response (OH, AZ, PA),
  the holiday list for each state.
- More states: IL, NY, MI, VA, WA, CO, NJ, IN, TN, MO.
- "What is positive response" explainer; a ticket-life comparison page across all states.
- Design email-forward intake (needs hosting + email provider; see NEEDS-YOU).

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
