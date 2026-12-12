# TempLog (food-safety-logs)

**Start with [STATUS.md](STATUS.md).** Phone-first food-safety logs for small kitchens. See [PLAN.md](PLAN.md), [LOG.md](LOG.md), [NEEDS-YOU.md](NEEDS-YOU.md).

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

## Production checklist

1. Host the Docker image with a persistent volume at `/data` (SQLite lives at `/data/data.sqlite`).
   One small instance is enough; run a single instance (SQLite + in-process alert loop).
2. Set `BASE_URL=https://<domain>` (turns on Secure cookies, correct links in emails and sitemap).
3. Backups: `npm run backup` (or `node src/backup.js $DB_PATH /data/backups`) makes a consistent copy
   while the server runs and keeps the newest 14. Run it nightly (cron) and copy the folder off the box,
   or stream with Litestream → S3/R2. Restore = stop the app, replace `data.sqlite` with a backup, start.
4. Stripe: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`; webhook at `/stripe/webhook`.
5. Email alerts: `POSTMARK_TOKEN`, `EMAIL_FROM` (verified sender domain).
6. Health check: `GET /healthz` returns `ok`.
7. Submit `/sitemap.xml` to Google Search Console and Bing Webmaster Tools.
8. Get `/terms` and `/privacy` reviewed before taking payments.
9. Behind a reverse proxy you control (Fly, Render, nginx), set `TRUST_PROXY=1` so rate limits use the
   client IP from `X-Forwarded-For`. Don't set it when the app is exposed directly.
