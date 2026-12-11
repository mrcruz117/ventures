# TempLog (food-safety-logs)

Phone-first food-safety logs for small kitchens. See [PLAN.md](PLAN.md), [LOG.md](LOG.md), [NEEDS-YOU.md](NEEDS-YOU.md).

## Run

Needs Node 22.5+ (uses built-in `node:sqlite`; no npm dependencies).

```sh
npm start            # http://localhost:8787, data in ./data.sqlite
npm test             # unit + HTTP integration tests
npm run e2e          # Playwright browser check, desktop + 390px phone (needs playwright installed)
```

Env vars: `PORT`, `DB_PATH`, `BASE_URL` (e.g. https://templog.example; enables Secure cookies),
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`, `POSTMARK_TOKEN`, `EMAIL_FROM` (owner alerts; off until both set), `ALERTS_LOOP=0` to disable the alert loop. Billing stays off (everything free)
until both `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` are set. Webhook endpoint: `POST /stripe/webhook`
(events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`).

## Layout

- `src/rules.js`: every limit, with FDA Food Code 2022 section. Also served to the browser for the live pass/fail preview.
- `src/server.js`: routes (owner `/app`, staff `/k/:token`, SEO `/logs/*`, `/guides/*`).
- `src/db.js`: SQLite schema and queries. `src/billing.js`: Stripe via REST. `src/seo.js`: printable logs and guides.
- `src/views.js`, `src/html.js`: server-rendered HTML (escaped by default). `public/`: CSS and the form script.
