# Squire Labs site

One-page static site for Squire Labs, the umbrella studio. Prebuilt HTML, no client JS. Engraved crest and tool marks are drawn in code (src/crest.ts); each tool has a heraldic tincture, hatched the traditional way, and a blazon.

- `src/products.ts` — the product list (add `url` when a product launches; its row becomes a link marked "Open")
- `src/page.ts` — renders the page
- From the repo root: `npx tsc -p squire-labs`, `node --test squire-labs/test/*.test.ts`, `node squire-labs/build.ts` (writes `squire-labs/dist/index.html`)

Deploy: upload `dist/` to Cloudflare Pages as a static site. Domain (e.g. squirelabs.dev) not bought yet.
