# Ventures

Monorepo for every product we build. One folder per product, each with its source, tests and build.
Read [ENGINEERING.md](ENGINEERING.md) first: strict TypeScript, Go for services, Vite + React + TanStack Router/Query for app UIs.
Run all tests and builds from the root with `npm test` (Node 22, Go; about four minutes, most of it the Deckwright sweep).

## Products

| Folder | What it is | Tests | Build the demo |
|---|---|---|---|
| [deckwright/](deckwright/) | Deck permit plan sets from a few answers. `app/` is the deck tool (engine, IRC tables, drawing sheets, PDF; `node deckwright/app/build.ts` bundles it), `sheds/app/` the shed plans, `qc/` + `sweep.ts` the engine sweeps. | `node deckwright/sweep.ts` (all sizes, heights, species, snow loads; writes `qc/sweep-results.json`) | Ships inside the site build below |
| [deckwright/site/](deckwright/site/) | Marketing site and the city permit pages, generated from `data/jurisdictions.json` (sourced in `research/`). Bundles the tool into `dist/app/`. | Build succeeds | `node deckwright/site/build.ts` → publish `deckwright/site/dist/` |
| [scout/](scout/) | Scout (was Runway), the launch kit: tracker snippet, event collector, report, ad autopilot, phone board. See its README. | `node --test scout/test/*.test.ts` | `node scout/demo/build.ts` (needs the Deckwright site built first) → publish `scout/demo/out/` |
| [loadsheet/](loadsheet/) | NEC load calculation for adding an EV charger (or other load) to an existing home, with a permit-ready PDF. | `node loadsheet/src/test/test.ts`, then the Go oracle: `cd loadsheet/oracle && go run . ../src/test/cases.json` | `node loadsheet/build.ts` → publish `loadsheet/dist/` |
| [basis/](basis/) | Answers an IRS CP2000 underreported-income notice line by line and builds the response packet. | `node --test basis/tests/*.test.ts` | `node basis/build.ts` → publish `basis/dist/` |
| [studio/](studio/) | The AI dev shop: `intake/` runs the client interview into a spec, `engine/` turns a spec into a working business system, `clients/` holds three sample clients end to end, `businesses/` raw interviews for the next ones. | `node studio/tools/test.ts studio/clients/<client>` | `node studio/ui/build.ts studio/clients/<client> studio/dist/<client>/index.html`; intake page: `node studio/intake/app/build.ts` |
| [claimback/](claimback/) | Finds Amazon FBA units Amazon lost, damaged or refunded without a return, and writes each claim. Phone page plus a Go billing service (Stripe). See its README. | `node --test claimback/test/*.test.ts` and `go test` in `claimback/server` | `node claimback/build.ts` → publish `claimback/dist/index.html` |
| [batchmark/](batchmark/) | Turns a handmade soap or skincare recipe into an FDA-compliant label. One question per screen. | Typecheck | `node batchmark/build.ts` → publish `batchmark/dist/index.html` |
| [guilty-party/](guilty-party/) | Murder mystery party written around your own guests, checked so exactly one can be the killer. See its README. | `npx tsc -p guilty-party`, `node --test guilty-party/test/*.test.ts` | `node guilty-party/build.ts` → publish `guilty-party/dist/index.html` |
| [owed/](owed/) | Flight delay compensation checker (EU, UK, Canada, US) with the claim letter and search pages for airlines and routes. See its README. | `npx tsc -p owed`, `node --test owed/test/*.test.ts` | `node owed/build.ts` → publish `owed/dist/site/` |
| [squire-labs/](squire-labs/) | One-page site for Squire Labs, the studio behind these products. | `npx tsc -p squire-labs`, `node --test squire-labs/test/*.test.ts` | `node squire-labs/build.ts` → publish `squire-labs/dist/` |
| [legwork/](legwork/) | Charter aviation leg distance and block-time engine (OurAirports dataset, seasonal winds, fuel-stop routing). See its README. | `npx tsc -p legwork`, `node --test --no-warnings legwork/test/*.test.ts` | Pure engine (no UI yet) |
| [shared/](shared/) | Code used by more than one product. | | |

Built output (`dist/`, `demo/out/`), videos and review screenshots stay out of git. Publish demos from the build folders above.

## Earlier ventures

Side businesses aimed at replacing a day job. Five bets run in parallel, each in its own folder and
its own cloud session/branch; the strongest gets doubled down on once real users or a pro weigh in.

| Venture | Folder | Session branch | One line |
|---|---|---|---|
| ConePlan | [coneplan/](coneplan/) | claude/modest-shannon-k9urhr | Traffic control plans for permits, for contractors who aren't traffic engineers |
| COI tracker | coi-tracker/ | its session's branch | Subcontractor insurance certificates checked and chased, for small GCs and property managers |
| Toolbox talks | toolbox-talks/ | its session's branch | Bilingual weekly safety talks with a signed crew log |
| Locate tracker | locate-tracker/ | its session's branch | 811 dig tickets tracked against each state's rules |
| Food-safety logs | food-safety-logs/ | its session's branch | Inspection-ready temperature and cleaning logs on a phone |
| Scout (separate repo) | — | — | Rebuilt website + Meta ads for local businesses, $299/mo; built, unsold |

Each venture keeps PLAN.md, LOG.md (what shipped, what's next) and NEEDS-YOU.md (money, accounts,
talking to people: the owner's part).

To choose between them, read `COMPARE.md`; to start selling one, its `LAUNCH.md`.
