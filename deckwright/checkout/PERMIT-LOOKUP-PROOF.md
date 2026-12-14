# Permit lookup proof run, 2026-12-14

Each row is a real deck permit from the city's open data. Its address was fed to the lookup as if it were one of our orders (street address + city, ordered a week before the application). "Found" means the lookup returned that permit and read its status. Permit numbers shown; no owner names exist in these datasets.

## Coverage: honest estimate

- **Wired now:** 5 sources (Seattle, Chicago, Austin, San Francisco, Montgomery County MD). Adding a Socrata city is ~10 lines.
- **Reachable the same way:** Socrata's catalog lists building-permit datasets for about 40 US jurisdictions (LA, NYC, Dallas, Fort Worth, New Orleans, Cincinnati, Mesa, Baton Rouge, Honolulu, Marin, Howard County MD, Maryland statewide, and more). ArcGIS Hub sites add more cities and counties.
- **Not reachable from open data:** most suburbs and small towns, where most decks are built. They run Accela, Tyler EnerGov or similar portals with public search pages but no data feed. Reading those means per-portal scrapers and a terms-of-use check per county; not done.
- **Guess:** the 5 wired sources cover about 1–2% of US homes. Wiring every open-data source we can find might reach 10–15%, skewed to big cities, which build fewer backyard decks than suburbs. Those city-level numbers are enough to say "X of Y sets in Seattle were issued", not a national rate. The one-tap email covers everyone else.
- **What the data can't say:** Chicago's set lists only issued permits (approvals, no pending or refusals). Departments rarely record a denial; a "withdrawn" or "expired" application is the nearest signal. A found permit shows that *a* deck permit was issued at the address after our sale, not that our sheets were the ones submitted.

**Result: 25 of 25 found.**


## Seattle, WA
Recent deck permits sampled: 59. Status mix: issued 40, in_review 15, finaled 2, unknown 2.

| Address (as an order) | Lookup | Status read |
|---|---|---|
| # NW 79TH ST | found 7174739-CN | Issued → issued |
| # KILBOURNE CT SW | found 7138339-CN | Reviews In Process → in_review |
| # NE 57TH ST | found 7174575-CN | Ready for Issuance → issued |
| # NW 78TH ST | found 7170786-CN | Issued → issued |
| # 47TH AVE NE | found 7173880-CN | Issued → issued |

## Chicago, IL
Recent deck permits sampled: 57. Status mix: issued 57.

| Address (as an order) | Lookup | Status read |
|---|---|---|
| # E ERIE ST | found B200522345 | ACTIVE → issued |
| # S PAULINA ST | found B200522334 | ACTIVE → issued |
| # S MICHIGAN AVE | found B200522338 | ACTIVE → issued |
| # S ST LAWRENCE AVE | found B200521460 | ACTIVE → issued |
| # W 60TH PL | found B200520937 | ACTIVE → issued |

## Austin, TX
Recent deck permits sampled: 49. Status mix: issued 43, finaled 6.

| Address (as an order) | Lookup | Status read |
|---|---|---|
| # SOUTHGATE CIR | found 2026-157507 BP | Active → issued |
| # HEDGEWOOD DR | found 2026-156072 BP | Active → issued |
| # KIDNEYWOOD TRL | found 2026-153782 BP | Active → issued |
| # PENDLETON LN | found 2026-148986 BP | Active → issued |
| # PRAIRIE DUNES DR | found 2026-155761 BP | Active → issued |

## San Francisco, CA
Recent deck permits sampled: 58. Status mix: in_review 30, issued 26, unknown 1, finaled 1.

| Address (as an order) | Lookup | Status read |
|---|---|---|
| # Dolores St | found 202612101747 | triage → in_review |
| # 15th Av | found 202612091694 | filed → in_review |
| # Harry St | found 202612081599 | issued → issued |
| # Bemis St | found 202612071561 | issued → issued |
| # Bemis St | found 202612071561 | issued → issued |

## Montgomery County, MD
Recent deck permits sampled: 59. Status mix: in_review 35, issued 21, finaled 3.

| Address (as an order) | Lookup | Status read |
|---|---|---|
| # DESOTO CT | found 1180238 | Open → in_review |
| # BROUGHAM WAY | found 1180179 | Open → in_review |
| # MOORE LN | found 1179964 | Issued → issued |
| # WINDHAM LN | found 1179804 | Issued → issued |
| # WHITEHALL DR | found 1179878 | Open → in_review |

