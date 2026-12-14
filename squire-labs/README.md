# Squire Labs site

One-page static site for Squire Labs, the umbrella studio. Prebuilt HTML, no client JS.

- `src/products.ts` — the product list (add `url` when a product launches; its row becomes a link marked "Open")
- `src/page.ts` — renders the page
- `npm run check` — typecheck, tests, then writes `dist/index.html`

Deploy: upload `dist/` to Cloudflare Pages as a static site. Domain (e.g. squirelabs.dev) not bought yet.
