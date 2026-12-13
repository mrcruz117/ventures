# Build log

Newest first. Each loop iteration: what shipped, what's next.

## 2026-12-13 — iteration 31
Shipped
- Phone fix: on a 390px phone the Distances table cut off its numbers at the right edge (long labels
  were set to nowrap) and the Signs table squeezed sign names into one-word lines. Labels now wrap and
  each sign's distance sits under its name. Print layout unchanged.
- New e2e check: at 390px, no table cell or note runs past the sheet edge in any of the 7 layouts
  (fails on the old CSS, passes now). e2e 8/8, npm test 26/26.
- Found while taking phone screenshots for MC's overview page.

## 2026-12-12 — iteration 30 (check only)
- Searched Utah and Connecticut: neither confirmed from an official source (Utah: only third-party trackers
  saying "state supplement"; Connecticut: no 11th-edition adoption notice found). Not added.
- State searches are now mostly coming back unconfirmed; the remaining 27 need the official sites, which
  this environment blocks. Next ticks: stop spending searches on states unless a new lead appears.
- Siblings all green: COI 64, CrewTalk 83, TempLog 50, Locate 64. All four have a next run booked.

## 2026-12-12 — iteration 29
Shipped
- Print check now also covers Missouri, Massachusetts and Maryland (the longest state notes):
  7 layouts x 6 states x plain/Spanish = 84 plans, all one page. e2e 7/7, npm test 26/26, go test ok.

Not added (sources not good enough yet)
- Kentucky: amendment to 603 KAR 5:050 adopting the newest MUTCD found only as proposed; no final effective date.
- Louisiana: DOTD manuals page lists an "Authorization For 11th Edition MUTCD" letter, but its contents
  (national vs. supplement) weren't readable; third-party tracker says state supplement.

Siblings all green: COI 62, CrewTalk 83, TempLog 50, Locate 60. All four have a next run booked.

## 2026-12-12 — iteration 28
Shipped
- State picker: South Carolina (national 11th ed., SCDOT ED-19, effective Jan 1, 2026) and Missouri
  (11th ed. as modified by MoDOT's Engineering Policy Guide; EPG controls on MoDOT right of way).
  24 of 51 named; landing copy updated. VERIFY.md rows added.
- npm test 26/26, e2e 7/7, go test ok.
- Siblings all green: COI 59, CrewTalk 83, TempLog 50, Locate 53.

## 2026-12-12 — iteration 27
Shipped
- State picker: Maryland (own manual, MdMUTCD 2011; SHA reviewing it against the 11th edition,
  plan says to check for an update) and New Jersey (national MUTCD by reference in N.J.A.C. 16:27;
  edition not named since none is confirmed). 22 of 51 named; landing copy updated.
- npm test 26/26, e2e 7/7.
- Siblings all green: COI 58, CrewTalk 83, TempLog 50, Locate 51.

## 2026-12-12 — iteration 26
Shipped
- Landing page "What you get" section under the builder: one printed page, work that moves
  (phases), your state's manual (20 states named from cited sources, the rest get a reminder),
  Spanish crew summary (beta), and the price line ($29 per plan, preview free). Hidden in print;
  no sideways scroll at 390px. Copy checked against what's built.
- npm test 26/26, e2e 7/7, go test ok.
- Siblings all green: COI 56, CrewTalk 83, TempLog 50, Locate 49.

## 2026-12-12 — iteration 25
Shipped
- Phase sheets 2+ say what changed from the phase before ("Changes from phase 1: left side instead
  of right; work area 300 ft instead of 100 ft; night work." or "Same setup as phase 1.").
  phaseChanges() in phases.js + unit test; e2e asserts the line and that phase 1 has none.
- Fixed a real bug found by the new e2e check: reopening a shared multi-phase link, a phase whose
  "night work"/"pilot car" box was off (or had no name) inherited the value from the phase on
  screen, because unchecked boxes aren't written to the link. Unset options now decode as off,
  and phases share only state + title block. Unit test added.
- New e2e check: worst-case phase sheet (long change line, WA notes, pilot car, night, Spanish)
  prints one page per phase. e2e now 7/7; npm test 26/26.
- Siblings all green: COI 55, CrewTalk 83, TempLog 50, Locate 49.

## 2026-12-12 — iteration 24
Shipped
- `npm run e2e` (e2e/run.mjs): serves web/ on a random port and runs 6 browser checks with the
  machine's Playwright: phases add/name/switch/reload/remove; one printed sheet per phase; invalid
  phase locks the button; 7 hostile links inject nothing and throw nothing; phone width with the
  Spanish summary; every layout × WA/CA/AZ prints on one page, plain and with Spanish (PDF page
  objects counted, no pdfinfo needed). ~35 s. Kept out of `npm test` (node --test) on purpose.
- Siblings all green: COI 55, CrewTalk 83, TempLog 50, Locate 48.

## 2026-12-12 — iteration 23
Self-review of app.js
- Hostile links: 11 crafted hashes (script/img/svg in title-block fields and phase names, garbage
  phase lists, 12 phases, cur out of range, __proto__ values, huge/negative numbers). No injected
  elements, no script errors; bad values fall back to validation messages; phases capped at 4.
- Fixed: typing in a field and then clicking a phase tab lost the click (the blur's change event
  rebuilt the tab buttons between mousedown and mouseup). Tabs now re-render only when their markup
  changes, with one delegated click handler.
- Fixed: with an invalid phase other than the one on screen, the buy/print button still worked and
  that sheet was silently missing from the PDF. The button now reads "Fix phase N first" and is
  disabled until every phase is valid.
- Re-ran phases, labels, print page counts (plain + Spanish): all pass.
- Siblings all green: COI 55, CrewTalk 83, TempLog 50, Locate 48.

Next
- Put the browser checks (scratchpad fuzz/phases/print-count scripts) into the repo as `npm run e2e`.

## 2026-12-12 — iteration 22
Shipped
- Spanish crew summary (beta): "Add a Spanish summary for the crew" checkbox prints "Resumen para
  la cuadrilla" with taper, buffer, work area, downstream taper, cone spacing, cone/drum count and
  flaggers, plus sign order by code with distances; sidewalk plans get a pedestrian version. Each
  row keeps the English term in parentheses. web/es.js + 2 tests (numbers and sign codes match the
  English plan exactly). Not in the unlock key.
- Print: with the summary on, it's a full-width four-column band and the diagram prints a little
  smaller; all 7 layouts × WA/CA/AZ print on one page with and without it (PDF page counts).
  Phone layout fixed so long values don't clip.
- Wording not reviewed by a native speaker (official glossaries are blocked here); listed in
  VERIFY.md with a 5-minute review ask.
- Siblings all green: COI 54, CrewTalk 83, TempLog 50, Locate 43.

Next
- More product depth: arrow board / night lighting details, or a "what changed" note per phase.
- Item 1 (MC's conversations) remains the real next step.

## 2026-12-12 — iteration 21
Shipped
- Phase names: with 2+ phases, an optional "Name of this phase" field (40 chars, e.g. "East half",
  "Night 2") shows on the tab and the printed sheet ("Phase 1 of 2: East half"). Carried in the
  link, not in the unlock key, so renaming after paying keeps the plan unlocked. New phases start
  unnamed with the cursor in the name field. Escaped everywhere (checked with "<b>" in a name).
- Print still one page per layout × WA/CA/AZ.
- Siblings all green: COI 53, CrewTalk 83, TempLog 50, Locate 43.

Next
- Spanish crew summary on the printed plan (numbers + sign order).

## 2026-12-12 — iteration 20
Shipped
- Phases: "+ Add a second phase" under the form, for work that moves. Up to 4 phases, each with
  its own layout answers; state and title block are shared. Tabs switch phases; the link carries
  all of them. Print gives one landscape sheet per phase ("Phase 2 of 3"). One payment unlocks the
  whole set (key = phase keys joined by "~", still within the server's 300-char rule and Stripe's
  500-char metadata limit); adding a phase after paying locks it again. web/phases.js + 3 tests.
- Fixed a real print bug: with a state picked, most layouts spilled onto a second page (the state
  notes pushed the footer over). Print now puts Distances and Bring side by side and notes in a
  three-column band; every layout × WA/CA/AZ (the longest notes) prints on one page (checked by PDF
  page count). Single-plan print had been checked only without a state.
- Paid end-to-end against the fake Stripe with 2 phases: watermark on both → checkout → both clean;
  adding a third re-locks.
- Siblings all green: COI 52, CrewTalk 83, TempLog 50, Locate 43.

Next
- Spanish crew summary on the printed plan (numbers + sign order).
- Optional phase label ("east half", "night 2") on each sheet.

## 2026-12-12 — iteration 19
Shipped
- State picker: Tennessee (national 11th ed.; TDOT memos), Florida (national 11th ed. by Rule
  14-15.010, plus FDOT Index 102 note) and Massachusetts (11th ed. + MA Amendments, P-26-003).
  20 of 51 listed. Nashville, Boston and Jacksonville plan buttons now land on real state notes.
- Siblings all green: COI 52, CrewTalk 83, TempLog 50, Locate 42.

Next (product depth, now that cities are at 19)
- Phases: several plan sheets in one PDF for work that moves.
- Spanish crew summary on the printed plan (numbers + sign order; legends stay as printed).

## 2026-12-12 — iteration 18
Shipped
- Three more cities: Nashville (NDOT permit; TCP with the application for <7-day closures, 7+ days
  goes to the closure committee), Boston (street occupancy permit; traffic plan + police detail;
  BTD reviews TMPs) and Jacksonville (approved MOT plan; FDOT Index 102 standards). 19 total.
  Checked at 1300px and 390px; plan buttons preselect TN/MA/FL.
- Siblings all green: COI 50, CrewTalk 83, TempLog 50, Locate 41.

Skipped
- Indianapolis: no city page on what DPW wants in a TCP turned up (only Indiana's 2025 IMUTCD,
  effective Jan 16, 2026, which states.js already has). North Carolina: still no source for an
  NCDOT adoption or supplement.

## 2026-12-12 — iteration 17
Shipped
- Three more cities: Fort Worth (TCP with every street use permit; sealed site-specific plan may be
  required), Columbus (MOT plan to city standard drawings + Ohio MUTCD) and Charlotte (Right-of-Way
  Use Permit; CDOT WATCH handbook). 16 total, each with its own page; plan buttons preselect TX/OH/NC.
  Checked at 1300px and 390px.
- Siblings all green: COI 49, CrewTalk 83, TempLog 49, Locate 41.

Blocked
- Washington's sign spacing values: the official hosts (app.leg.wa.gov, lawfilesext.leg.wa.gov,
  wsdot.wa.gov) are blocked here, and search excerpts disagree (1,000 vs 1,500 ft for freeways
  across versions). Not building it until the current table is read from the source.

## 2026-12-12 — iteration 16
Shipped
- State picker: Washington (WAC 468-95, with its own temporary sign spacing table flagged on the
  plan) and Pennsylvania (67 Pa. Code Ch. 212; Pub 213 for work zones), both from official sources.
  17 of 51 listed. Seattle's plan button now lands on a real Washington note.
- COMPARE.md refreshed (Locate tracker covers all 50 states + DC; ConePlan has 13 city pages).
- Siblings all green: COI 48, CrewTalk 82, TempLog 47, Locate 41.

Learned
- Washington changes the temporary sign spacing table. Worth reading WAC 468-95-300 and offering
  Washington's distances in the engine when the state is WA (next to verify, then build).

## 2026-12-12 — iteration 15
Shipped
- Four more cities: Seattle, Denver, Philadelphia, San Jose (13 total, each with its own page;
  40 links to the cities' own pages on the hub).
- Siblings all green: COI 46, CrewTalk 81, TempLog 47, Locate 40.

## 2026-12-12 — iteration 14
Shipped
- One page per city (9), generated from the hub page by `npm run gen` (scripts/gen-city-pages.mjs);
  each has its own title and description, a "Build a plan" button with the state preselected, and
  sources. The hub's city list links to them; the sitemap picks them up automatically. A test fails
  if a city page is stale.
- Siblings all green: COI 45, CrewTalk 80, TempLog 46, Locate 39.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6 and the FHWA state info page; close VERIFY.md.
1. Whatever MC's first conversations say is missing (see LAUNCH.md).
2. More cities (Jacksonville, Fort Worth, Columbus, Charlotte, Indianapolis, Boston, Nashville).
3. More states in the picker as sources turn up.
4. Map mode: place the layout on the real street.

## 2026-12-12 — iteration 13
Shipped
- State picker: Georgia (national as is), Ohio, Illinois, Arizona (supplements; Phoenix barricade
  manual note). Florida left generic because sources conflict; NC, PA, WA not found. 15 of 51 listed.
- Siblings all green: COI 44, CrewTalk 78, TempLog 45, Locate 38.

## 2026-12-12 — iteration 12
Shipped
- LAUNCH.md for MC: buyers, first-ten channels, message drafts, interview script, go/stop rules.
  The four other ventures wrote theirs; top-level COMPARE.md recommends ConePlan + COI tracker first.
- DEPLOY.md with deploy/ (systemd unit, env example, Caddyfile). Dry run here: built the linux
  binary as the guide says, ran it with the example env (healthz, config, robots, sitemap with 9
  pages, absolute og:image, traversal 404), and the full paid flow against a fake Stripe.
- Siblings all green: COI 43, CrewTalk 77, TempLog 44, Locate 37.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6 and the FHWA state info page; close VERIFY.md.
1. Whatever MC's first conversations say is missing (see LAUNCH.md).
2. Fill the state list (one sourced state DOT page per state) and flag known Part 6 differences.
3. Split the city page into one page per city once each has enough to say.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 11
Shipped
- Pilot car option for two-lane flagger plans: G20-4 car, radios, coordination notes; long zones
  without it now point to the option. 1 new test (17 total). Source in VERIFY.md.
- Buffer space table page (20–75 mph: buffer, merging and shoulder tapers, cone spacing), static
  HTML generated from the engine so it can't drift. All content pages share one footer now.
- Siblings all green: COI 39, CrewTalk 73, TempLog 42, Locate 35.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6 and the FHWA state info page; close VERIFY.md.
1. Fill the state list (one sourced state DOT page per state) and flag known Part 6 differences.
2. Split the city page into one page per city once each has enough to say.
3. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 10
Shipped
- City permit page now covers nine cities: added New York City, San Diego, Austin, Dallas,
  San Antonio (30 links to the cities' own pages). Fixed a phone overflow in its city list.
- State picker: New York (national MUTCD + NY State Supplement; NYC OCMC note).
- Siblings all green: COI 36, CrewTalk 72, TempLog 40, Locate 35.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6 and the FHWA state info page; close VERIFY.md.
1. Fill the state list (one sourced state DOT page per state) and flag known Part 6 differences.
2. Buffer space table page; pilot car option for long TA-10 zones.
3. Split the city page into one page per city once each has enough to say.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 9
Shipped
- State picker: the plan names your state's manual (own edition or supplement) in its notes and
  footer, for the 10 states with a source; every other state gets a "check your state DOT" line,
  never a guess. California adds the WATCH note for Los Angeles. 2 new tests (16 total).
- Plan links pasted into an open tab now load (hashchange listener); found while testing.
- Siblings all green: COI 34, CrewTalk 70, TempLog 39, Locate 34.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6 and the FHWA state info page; close VERIFY.md.
1. More cities: NYC, San Antonio, Dallas, San Diego, Austin.
2. Fill the state list (one sourced state DOT page per state) and flag known Part 6 differences.
3. Buffer space table page; pilot car option for long TA-10 zones.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 8
Shipped
- "Traffic control plan requirements by city" page: Los Angeles, Houston, Phoenix, Chicago. When a
  TCP is required, which manual, when a stamp is needed, and where ConePlan honestly fits; 14 links
  to the cities' own pages. Linked from every footer and the sitemap.
- Siblings all green: COI 33, CrewTalk 69, TempLog 37, Locate 34.

Learned
- Big cities often require a local manual, not only the federal MUTCD: LA uses WATCH + CA MUTCD,
  Phoenix its own Traffic Barricade Manual. A plan that follows the federal MUTCD may not satisfy
  them as is. "Pick your manual" (federal / CA MUTCD / Texas MUTCD) is a real feature and a moat.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Manual picker: show which state MUTCD supplement applies by state, and flag known differences
   (start with CA MUTCD and Texas MUTCD, sourced).
2. More cities: NYC, San Antonio, Dallas, San Diego, Austin.
3. Buffer space table page; pilot car option for long TA-10 zones.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 7
Shipped
- Landing pages for the searches contractors make: lane closure plan (TA-33), flagger traffic
  control plan (TA-10 / TA-18), shoulder work plan (TA-3 / TA-6). Each card opens a prefilled plan
  (checked in the browser: each lands on the right TA). Every number in the copy checked against the engine.
- Sitemap and footers link all seven public pages.
- Siblings all green: COI 32, CrewTalk 64, TempLog 34, Locate 32.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. City pages: what each big city's ROW permit asks for in a TCP, with sources (start: LA, Houston, Phoenix, Chicago, NYC).
2. Buffer space table page.
3. Plan quality: two-lane flagger plan option for a pilot car (TA-10 long zones).
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 6
Shipped
- Cone spacing calculator page (cone count, taper/tangent spacing, buffer) built on the plan engine,
  so its numbers always match a full plan; links into a prefilled plan.
- Social preview image (og.png, 1200x630) and og/twitter tags on every page. The server rewrites
  og:image to an absolute URL from BASE_URL. HTML is now served by our own handler (traversal test added).
- Sitemap includes the new page. Siblings all green: COI 30, CrewTalk 61, TempLog 30, Locate 29.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Landing pages for flagger plans (TA-10), shoulder work (TA-3/TA-6), lane closures (TA-33).
2. City pages: what each big city's ROW permit asks for in a TCP, with sources.
3. Buffer space calculator / table page.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 5
Shipped
- TA-6 (shoulder work reaching into the lane, low-speed two-lane roads): refuses if under 10 ft of
  lane would be left; taper over shoulder + encroachment; signs both ways; drawing shows the encroachment.
- TA-18 (lane closure on a minor street, no flaggers): opt-in checkbox, capped at 30 mph urban;
  worker sign both ways. 3 new tests (14 total). Sources in VERIFY.md.
- Sibling ventures all green: COI 27, CrewTalk 59, TempLog 28, Locate 27.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Social preview image; buffer and cone-spacing calculator pages.
2. Landing pages for TA-6/TA-18/flagger plans (search terms contractors use).
3. City pages: what each big city's ROW permit asks for in a TCP, with sources.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 4
Shipped
- robots.txt and sitemap.xml served by the Go server (test added).
- "Sidewalk closure plan" landing page with links straight into a prefilled sidewalk plan; footer links.
- Checked the four sibling ventures: all suites green (COI 26, CrewTalk 56, TempLog 26, Locate 24).

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Lane closure on a minor/low-speed street (TA-18) and shoulder work with minor encroachment (TA-6).
2. Social preview image; buffer and cone-spacing calculator pages.
3. City pages: what each big city's ROW permit asks for in a TCP, with sources.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 3
Shipped
- Sidewalk closures (TA-28): detour to the other side via existing crossings, or a temporary
  walkway (on the sidewalk or in the parking lane/road, which adds a vehicle-closure note). Own
  drawing, pedestrian signs, detectable barricades, accessibility notes. 3 new tests (11 total).
- Sources for the pedestrian rules added to VERIFY.md.
- Checked the four sibling ventures: all test suites green; each has its next iteration queued.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Lane closure on a minor/low-speed street (TA-18) and shoulder work with minor encroachment (TA-6).
2. sitemap.xml, robots.txt, social preview image, buffer/cone-spacing calculator pages,
   a "sidewalk closure plan" landing page.
3. City pages: what each big city's ROW permit asks for in a TCP, with sources.
4. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 2
Shipped
- Cross-checked engine values through search (official MUTCD site is blocked here). Found the 11th
  edition (Dec 2023, Rev. 1 effective Mar 2026) renumbered the Part 6 tables to 6B-x and moved
  channelizing devices to Ch. 6K. Plans and the calculator now cite both editions.
- VERIFY.md: per-value status. Formulas and device spacing confirmed; buffer, sign spacing values,
  taper criteria and TA sign sets still need the official text.

Next (in order)
0. Once mutcd.fhwa.dot.gov is reachable: read Part 6, close every open line in VERIFY.md.
1. Sidewalk closure + pedestrian detour (TA-28/29): the most common small-contractor job.
2. Lane closure on a minor/low-speed street (TA-18) and shoulder work with minor encroachment (TA-6).
3. sitemap.xml, robots.txt, social preview image, buffer/cone-spacing calculator pages.
4. City pages: what each big city's ROW permit asks for in a TCP, with sources.
5. Map mode: place the layout on the real street.

## 2026-12-11 — iteration 1
Shipped
- Engine: TA-3 (shoulder), TA-10 (two-lane flagger), TA-33 (multilane lane closure); taper, buffer,
  sign spacing, device spacing and counts from MUTCD tables. 8 tests.
- Web app: six questions → drawing, distances, sign order, equipment, notes; one-page landscape PDF
  via print; works at phone width; shareable plan links.
- Go server: Stripe Checkout $29/plan, HMAC unlock bound to the plan; free mode without keys. 3 tests
  against a fake Stripe; browser end-to-end of buy → return → unlock.
- SEO: taper length calculator page.

Next (in order)
0. Check every table value and sign code in engine.js against the MUTCD text itself (mutcd.fhwa.dot.gov),
   including what changed in the 11th edition; the v0 numbers were written from memory.
1. Sidewalk closure + pedestrian detour (TA-28/29): the most common small-contractor job.
2. Lane closure on a minor/low-speed street (TA-18) and shoulder work with minor encroachment (TA-6).
3. sitemap.xml, robots.txt, social preview image, buffer/cone-spacing calculator pages.
4. City pages: what each big city's ROW permit asks for in a TCP, with sources.
5. Map mode: place the layout on the real street.
