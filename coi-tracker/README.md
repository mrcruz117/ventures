# CertCheck (COI tracker)

Certificate-of-insurance tracking for small general contractors, property managers and landlords.
Upload a subcontractor's ACORD 25 PDF (or let them upload it through a link, or forward it by email),
check it against your requirements, see who is expired / expiring / short, and draft the renewal
email in English or Spanish. PLAN.md "Product" lists everything that's built. See [PLAN.md](PLAN.md) for the business plan,
[LOG.md](LOG.md) for progress, [NEEDS-YOU.md](NEEDS-YOU.md) for owner actions,
[LAUNCH.md](LAUNCH.md) for the outreach kit, [GO-LIVE.md](GO-LIVE.md) and [DEPLOY.md](DEPLOY.md) to go live.

## Run

```sh
cd coi-tracker
npm install
npm start            # http://localhost:8080  (data in data/coi.db)
```

Node 22.13+ (uses built-in `node:sqlite`). One dependency for parsing (pdfjs-dist), plus the
Anthropic SDK which is only loaded when AI extraction is configured.

## Configuration (all optional)

| Variable | Effect |
|---|---|
| `TRUST_PROXY` | Set to `1` behind a reverse proxy so rate limits use the client IP from `X-Forwarded-For` |
| `INBOUND_DOMAIN`, `INBOUND_SECRET` | Turn on forward-by-email intake: each account gets `certs+<token>@INBOUND_DOMAIN`; your inbound-email provider POSTs JSON `{to, from, subject, attachments:[{filename, content(base64)}]}` to `/api/inbound` with header `X-Inbound-Secret`. |
| `POSTMARK_TOKEN`, `DIGEST_FROM` | Turn on the weekly owner digest email (Postmark single-email API; `DIGEST_FROM` must be a sender address verified in Postmark). Owners can opt out under Account; vendors are never emailed automatically. |
| `EXTRACT_TIMEOUT_MS` | Give up parsing a PDF after this long (default 15000) |
| `PORT`, `DB_PATH`, `BASE_URL` | Server port, SQLite file, public URL (used for canonical links, Stripe redirects, Secure cookies when https) |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | Turn on billing: free plan limited to 5 vendors and 1 user, Pro unlocks unlimited vendors, 3 users and AI. Without these the app runs fully unlocked ("free mode"). Webhook endpoint: `/api/stripe/webhook` (events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`). |
| `ANTHROPIC_API_KEY`, `AI_MODEL` | Turn on AI-assisted extraction when parsing misses core fields. Both required; set `AI_MODEL` to a current Claude model id from Anthropic's docs. Failures fall back silently to parsed fields + manual review. |

## Test

```sh
npm test         # unit + API tests (node:test)
npm run e2e      # Playwright browser checks at 1280px and 390px (needs Chromium + playwright)
npm run fixtures # regenerate synthetic certificate PDFs (python3 + reportlab)
```

Static pages are written in `web/_src/` and built with `python3 scripts/partials.py` (adds shared
header/footer). The built files in `web/` are committed.

## Operating

- `npm run stats [db]`: business stats (accounts, usage, signups by week).
- `npm run backup` / `npm run verify-backup <file>`: online backup and restore drill. See DEPLOY.md.
- `GET /healthz`: uptime check.

## Layout

- `src/app.js`: HTTP routes (accounts/users/invites, vendors, certificates, documents, projects,
  chase list, upload links, Stripe), rate limits, static serving with CSP
- `src/db.js`: SQLite schema + additive migrations (run at startup)
- `web/js/fields.js`: PDF text layer + form fields -> positioned lines -> certificate fields (shared
  by server and browser); `src/extract.js` (server) and `web/js/pdf-browser.js` (free checker) open PDFs
- `src/ai.js`: optional AI extraction (structured output), normalization and merge
- `src/csv.js`: CSV parsing and vendor import mapping
- `src/stripe.js`: Checkout, billing portal, webhook signature, cancel on delete
- `web/js/compliance.js`: requirement checks, shared by server, app and the free checker
- `web/js/letters.js`: request / renewal / deficiency email drafts
- `web/js/dupes.js`: duplicate-vendor matching
- `web/app/`: the signed-in app; `web/upload.html`: vendor upload page; `web/_src/`: marketing
  pages and guides (built with `python3 scripts/partials.py`)
- `scripts/`: fixtures, screenshots, backup/restore drill, stats
- `docs/multi-user.md`: design notes for teams
