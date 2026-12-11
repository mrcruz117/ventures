# CrewTalk (toolbox-talks)

Weekly safety toolbox talks for small construction and trade crews, in English and Spanish,
picked for the week's work, with a phone sign-in (typed name + finger signature) that produces
an audit record. See [PLAN.md](PLAN.md) for the business, [LOG.md](LOG.md) for progress,
[NEEDS-YOU.md](NEEDS-YOU.md) for owner-only tasks.

## Run

```sh
npm install
npm start              # http://localhost:8080 (free mode: billing off, AI off)
npm test               # unit + HTTP flow tests
npm run e2e            # Playwright: desktop + 390px phone, full sign-in flow (screenshots in e2e/shots/)
npm run build:static   # SEO library as static HTML in dist/ (BASE_URL=https://yourdomain)
```

Node 22.5+ (uses built-in `node:sqlite`). One dependency (`qrcode`).

## Config (all optional)

| Env | Effect |
|---|---|
| `PORT`, `DB_FILE`, `BASE_URL` | server port, SQLite path (default `data/crewtalk.db`), public URL for links/QR |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | turns billing on. Free plan then limits history to 4 meetings and hides CSV. Webhook: `POST /stripe/webhook` (events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `MAILING_ADDRESS` | turns on the Monday reminder email. Run `node --no-warnings src/reminders.js` weekly from cron; `--dry-run` prints instead. Owners can preview at `/app/email-preview`; every email has a one-click unsubscribe (`/u/<token>`) |
| `ANTHROPIC_API_KEY` + `AI_MODEL` | turns on tailoring: a short "this week on our job" intro + questions (EN/ES) around the curated talk. Without both, the curated talk is used as-is |

## How it works

- `src/talks.js` — the curated library: 14 talks, each EN + ES point for point, every rule cited to 29 CFR 1926 or OSHA/state pages. Tests enforce bilingual parity, citation parity and official-source URLs.
- `src/select.js` — recommends talks from trade + this week's activities, demoting recent ones.
- `src/server.js` — plain `node:http`. Public library (`/talks`, `/es/charlas`, print pages, sitemap), account via secret login link (`/a/<token>`, cookie), meetings with QR sign-in (`/s/<code>`), printable record, CSV export.
- Auth is a secret link, no passwords or email yet.
