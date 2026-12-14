# Runway: launch kit for our products

Point it at a product we built. A short interview, then it makes the site, the ads and the tracking, and one board shows how it's doing. Autopilot spends inside a monthly cap per product and stops a product's ads when no ad can beat its price.

- `tracker/rw.js`: 3.7 KB snippet. Pageviews, first/last ad touch (utm_*, fbclid), `data-rw` clicks and per-product hooks (click, input, change, submit, appears).
- `collector/server.mjs`: zero-dependency Node server. `POST /e` events (JSONL per product), `GET /api/report`, `POST /api/spend` (Meta export CSV), serves the board. `RUNWAY_KEY` guards the API.
- `core/report.js`: funnel, sources, per-ad cost per sale, landing pages, next moves.
- `core/autopilot.js`: Thompson-sampling budget split under a monthly cap; pauses losing ads; stops the product's ads when no ad can beat the price.
- `core/sim.js`: rehearsal worlds that drive the real autopilot with made-up rates.
- `core/site.js`: one-page site template from a launch spec, with validation of Claude's output.
- `tools/install.mjs <site dir> <out dir> <product> [collector url]`: puts the tracker into every page of a static site.
- `board/`: the phone board and the New launch interview.
- `demo/build.mjs`: builds the published artifact (Deckwright site in an iframe, events by postMessage).

Run: `node --test test/*.test.mjs` · `RUNWAY_DATA=./data node collector/server.mjs` · `node demo/build.mjs`.
