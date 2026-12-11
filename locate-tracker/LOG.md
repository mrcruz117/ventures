# Locate Tracker: log (newest first)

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
