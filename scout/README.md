# Scout: launch kit for our products

Point it at a product we built. A short interview, then it makes the site, the ads and the tracking, and one board shows how it's doing. Autopilot spends inside a monthly cap per product and stops a product's ads when no ad can beat its price.

- `tracker/rw.ts`: the tracking snippet, bundled and minified to about 2.5 KB. Pageviews, first/last ad touch (utm_*, fbclid), `data-rw` clicks and per-product hooks (click, input, change, submit, appears).
- `collector/server.ts`: zero-dependency Node server. `POST /e` events (JSONL per product), `GET /api/report`, `POST /api/spend` (Meta export CSV), serves the built board and `/rw.js`. `RUNWAY_KEY` guards the API. Moves to Go at real deployment.
- `core/report.ts`: funnel, sources, per-ad cost per sale, landing pages, next moves.
- `core/autopilot.ts`: Thompson-sampling budget split under a monthly cap; pauses losing ads; stops the product's ads when no ad can beat the price.
- `core/sim.ts`: rehearsal worlds that drive the real autopilot with made-up rates.
- `core/site.ts`: one-page site template from a launch spec, with validation of Claude's output.
- `core/weekly.ts`: the Monday result.
- `tools/install.ts <site dir> <out dir> <product> [collector url]`: puts the tracker into every page of a static site.
- `board/`: the phone board and the New launch interview (`main.ts`, bundled by the demo build).
- `demo/build.ts`: builds the published artifact into `demo/out/` (Deckwright site in an iframe, events by postMessage).

Run: `node --test scout/test/*.test.ts` · `node scout/demo/build.ts` (needs the Deckwright site built) · `RUNWAY_DATA=./data node scout/collector/server.ts`.
