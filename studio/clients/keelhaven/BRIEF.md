# Keelhaven Marine: client brief (fictional, source of truth for all keelhaven files)

Fictional. Never use real businesses, real people, real phone numbers (use 305-555-01xx), real emails (use *.example).
Today is Monday 2026-12-14.

## Business
Keelhaven Marine. Family boat yard on the Miami River (since 2009): 50-ton travelift, yard for ~30 boats on stands.
Plus two mobile crews that service yachts where they sit (Coconut Grove, Miami Beach Marina, Key Biscayne, Fort Lauderdale is out of range).
~11 people. Customers: private owners of 28-80 ft boats, many with a hired captain who is the real day-to-day contact.
Today: work orders on a whiteboard + a Google Sheet, estimates typed in QuickBooks, approvals by text message to captains ("ok go ahead" screenshots),
parts in an Excel nobody trusts, service reminders in Luis's head and a paper calendar.

## People (role id in brackets)
- Marisol Ocampo, owner [owner]. Sees everything, money, margins. Overrides launch holds.
- Luis Ferro, service manager [service]. Writes estimates, schedules crews, talks to captains. Biggest user.
- Gwen Albury, parts & office [parts]. Parts, ordering, invoices, collections. Sees cost.
- Tito Reyes, lead mechanic, Crew A "Mechanical" [tech]. Sees only jobs assigned to his crew. No prices, no costs.
- Andre Baptiste, lead, Crew B "Hull & detail" [tech]. Same.
- Customers' side [captain]: Capt. Rick Hale runs M/Y "Second Wind" (Hatteras 64) for owner Peter Lindqvist. Captains see only their own boats' work orders and approve or decline work from their phone.

## Things
customers, vessels (name, make/model, LOA ft, year, engines (count, make), engine hours, home marina/slip, captain), work orders, work order lines (labor / part / service-menu item), parts (sku, cost, on hand, reorder point, bin), crews, service plans (recurring), service menu (per-foot and flat prices).

## Work order flow
estimate -> sent to customer -> approved (by captain/owner, with name + time) -> scheduled (crew + date) -> in progress -> (waiting on parts) -> done -> invoiced -> paid -> released (boat launched / leaves).
Also: declined, cancelled.

## Rules (IDs are fixed; use them everywhere)
- R1 Labor $145/hr. Mobile jobs (at the customer's marina) add a $95 trip charge per visit.
- R2 Parts sold at cost + 35%. Crews never see cost or price; captains see sell price only, never cost.
- R3 Service menu priced per foot of LOA: haul & block $24/ft, bottom paint $38/ft, wash & wax $14/ft, monthly wash $4/ft; 100-hour engine service $650 per engine (flat).
- R4 No work starts without a customer-approved estimate. Exception: service-plan members pre-authorize up to $750 per job.
  (Interview contradiction: Luis says pre-auth is $500; Marisol corrects: it went to $750 in the new plan contracts this year. $750 wins.)
- R5 Discovered work ("while we were in there") is added as proposed lines and needs the captain's/owner's approval before the crew does it. No surprise bills. Today it is texts and screenshots; a captain disputed a $3,800 shaft-seal job in August.
- R6 Special-order parts over $1,000: 50% deposit collected before ordering.
- R7 Sales tax 7% on parts only, labor not taxed. Marked "to confirm with accountant".
- R8 A boat is not released (launched / leaves the yard) while it owes money, unless Marisol overrides with a reason.
- R9 Engine service due every 100 engine hours or 12 months, whichever first. Plan visits: monthly wash, quarterly bottom clean. The system opens the next plan work order 14 days before it is due.
- R10 Yard storage: 7 free days after a yard job is done, then $2.10/ft/day until released.
- R11 Using a part on a work order takes it out of stock. Below its reorder point it's flagged for Gwen.
- R12 Comeback: same vessel back within 30 days for the same system = warranty, no-charge labor, and Marisol is told.

## Pains
Captains disputing surprise work (lost $3,800 + a customer in Aug). Plan customers' services slipping (Luis forgets). Boats leaving the yard unpaid (two in 2026, $11k chased). Parts counts wrong; double-ordering impellers. Crews calling the office for "what's next".

## Contradiction / correction moments in the interview
- Pre-auth $500 (Luis) vs $750 (Marisol): $750.
- Gwen says markup on special-order parts was 40% "for a while"; Marisol: 35% across the board.

## Open questions
- Sales tax on labor: confirm with accountant.
- QuickBooks: keep for accounting, export invoices nightly (later).
- Hurricane-season haul-out priority for plan members: Marisol wants it, rules not set yet.

## Sample records (use these names consistently)
Vessels: "Second Wind" Hatteras 64 (Lindqvist / Capt. Rick Hale, Miami Beach Marina, plan member, twin CAT C18, ~1,180 hrs);
"Mojito Hour" Boston Whaler 32 Outrage (Yesenia Paredes, owner-operated, yard customer); "Salt Ledger" Viking 52 (Halvorsen Capital LLC, Capt. Dion Marsh, plan member);
"Pura Vida" Grady-White 36 (Tomás & Inés Cárdenas); "Lucky Lucia" Sea Ray 40 Sundancer (Frank DeLuca); "Blue Heron" Sabre 42 (Margaret Ostrowski); "Halcyon" Azimut 60 (Okafor family, Capt. Jo Pereira, plan member).
Work in progress on 2026-12-14: Second Wind 100-hr service at the slip (Crew A) where Tito found a weeping shaft seal -> proposed line awaiting Capt. Hale's approval ($1,420); Mojito Hour hauled, bottom paint done, owes $2,960, wants to launch Friday (launch hold demo); Salt Ledger monthly wash plan visit due; impeller stock below reorder.
