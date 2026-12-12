# Locate Tracker: plan

## Problem
Small excavation, fence, irrigation, landscape, pool and plumbing crews (2-10 people) must call 811
before digging. Each state's one-call law sets a waiting period, a ticket life, renewal timing,
positive-response checks and a tolerance zone, and they all differ (CA: 2 working days / 28 days;
FL: 2 full business days / 30 calendar days; GA: 3 business days / 30 days; TX: 48 hours / 14 days,
with sources disagreeing on calendar vs working days). Crews track tickets in texts and on clipboards
and end up digging before every utility responds, or on an expired ticket. That means fines and line
strikes.

## Product
- Paste the 811 confirmation email: ticket #, dates, address and utility list fill in.
- Per-state rules engine: earliest legal start, last valid day, renew-by date. **Dates printed on the
  ticket always override our estimates.** Where sources conflict we use the cautious value and say so.
  Where a rule isn't verified (e.g. NC ticket life) we compute nothing and ask for the ticket's date.
- Status per ticket: Waiting / Responses pending / All clear / Renew now / Expired.
- Job-site view on a phone: big STOP/OK, ticket #, utility responses, tolerance zone, Call 811.
- Reminders: one-tap calendar export (.ics with alarms), so reminders work with no server cost.
- Free SEO pages: one per state ("how long is an 811 ticket good for in X") with a calculator and a
  source for every rule.

## Competition (research 2026-12-11, from search excerpts)
- Free: every one-call center's portal (Exactix, PRIS, etc.) shows its own tickets and positive
  responses; some send "all responded" emails. None found that sends expiry reminders; each covers one
  state.
- Irth 811spotter: free Starter; Plus ~$100/mo + $1/ticket; Advanced ~$200/mo + $2/ticket.
- DiG LOGiX: free core. BOSS811: ~$2,500+/yr, utility/locator-focused. KorTerra, UtiliSphere,
  UtiliSync: operator side, quote-only.
- dig811guide.pages.dev: an independent per-state info site (SEO competitor, thin, no sources).
- Gap: nothing self-serve between $0 and ~$100/mo for small crews.

## Pricing
- Free: 3 active tickets, one device, all state pages and calculators.
- Crew $19/mo: unlimited tickets, calendar reminders for all tickets. Later: sync across the crew's
  phones and email/SMS reminders, which justify a $39/mo tier.
Stripe Checkout is coded; it stays off until `STRIPE_SECRET_KEY`, `STRIPE_PRICE_CREW` and
`TOKEN_SECRET` are set.

## Distribution (no sales calls)
1. SEO: per-state rule pages + calculators, each with sources. Official answers are scattered and
   conflict (Texas especially); a cited comparison is a real gap.
2. "811 ticket expiration calculator" and "tolerance zone" pages as link bait.
3. Later: forward-to-email ticket intake (forward the one-call email to a unique address), which is
   also the sticky habit.
4. Equipment rental yards and supply houses could link the free calculators (no outreach from us
   until MC chooses to).

## Risks
- **Legal accuracy.** Wrong dates could cause a strike. Mitigations: printed ticket dates override;
  cautious readings; every rule shows its source and status; unverified rules compute nothing;
  "not legal advice" everywhere. Rules must be re-checked against full official statute text (blocked
  in the build environment; see NEEDS-YOU.md).
- Free portals and 811spotter Starter are "good enough" for many crews.
- Holiday lists are not verified per state; we count a broad set (only ever delays the start estimate).
- Local-only storage: a lost phone loses tickets. Sync is the first paid feature to build.

## Where it stands (2026-12-12)
- Built and tested: everything in README.md. 51 rule sets; none verified against official text yet
  (the build environment can't open statute sites). Sources disagree in about a dozen states; the app
  uses the cautious value and says so.
- Not built (needs MC): hosting, domain, Stripe, email/SMS reminders, crew sync. See NEEDS-YOU.md.
- Next decision is MC's: the ten crew conversations in LAUNCH.md decide go / change / stop.

## Roadmap
1. (done) MVP: 5 states (CA, FL, GA, NC, TX), paste parser, tracker, job-site view, .ics, state pages.
   (done) OH, AZ, PA, IL, NY, MI, VA, WA; tolerance-zone and positive-response pages;
   crew share links (no server).
   (done) all 50 states + DC (search-excerpt sourced; official verification pending).
2. Verify all rules against official text; add Ohio, Arizona, Pennsylvania, Illinois, New York, etc.
3. Email forwarding intake + server-side reminders (paid).
4. Crew sync (shared tickets), photo of marks per ticket.
5. Multi-state comparison pages, holiday calendars per state.
