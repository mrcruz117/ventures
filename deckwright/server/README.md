# Deckwright server

The sellable Deckwright: marketing site, deck and shed tools, Stripe checkout, server-drawn paid plan sets, the $149/month builder plan, the Florida block, draft legal pages and a public permit-records lookup. One Node process, SQLite on a disk.

**Owner's steps: [GO-LIVE.md](GO-LIVE.md). Details for agents: [GO-LIVE-REFERENCE.md](GO-LIVE-REFERENCE.md).**

## How a sale works
1. Buyer designs in `/app/index.html` (deck) or `/app/sheds.html` (shed), previews every sheet free with a watermark.
2. Buy → name, site address, ZIP, email → `POST /api/checkout` re-runs the sizing engine on the server, refuses Florida (design state, ZIP 320–349 except 340, or "FL/Florida" in the address), creates a Stripe Checkout session ($79 / $49) and redirects.
3. Stripe → `/order/<token>`. The webhook (or, if it's late, a direct session check) marks the order paid, emails the link, notifies the owner.
4. `/order/<token>/plans.pdf` draws the clean 11×17 set on the server (same engine and sheet code as the tool, PDFKit), owner and address on every sheet. Cached per revision.
5. For 30 days the buyer can **Edit my design** (same site) and get a new revision; **Request a free redraw** sends the department's comments to the owner.
6. `charge.refunded` turns off the download.

Builder plan: `/pro` → Stripe subscription → signed in (cookie; later sign-ins by emailed one-time link). In the tools, Buy becomes "Make client set", no charge, stored under the builder. Billing and cancel via the Stripe customer portal. Lapsed subscriptions can't make new sets.

The tools themselves are not edited: `scripts/build.ts` builds `../site` with `../app` and `../sheds/app`, then patches four anchors per tool (payment hook, checkout call, error/redirect, no client-side unlock) and adds `client/shop.ts`. If someone changes those lines the build fails loudly.

## Permit outcomes without asking buyers
`src/permits.ts` reads public permit open data for Seattle, Chicago, Austin, San Francisco and Montgomery County MD. A daily in-process job checks paid orders 3 weeks to 18 months old in those areas, stores what it finds, and reports **city-level counts only**. Elsewhere, at 6 weeks a one-tap email asks "Did your permit go through?". Proof run on real permits: [PERMIT-LOOKUP-PROOF.md](PERMIT-LOOKUP-PROOF.md).

## Run
```
npm ci              (also once at the repo root: the site build uses its toolchain)
npm run build        # builds public/ from ../site, ../app, ../sheds/app
npm test             # 18 end-to-end and unit tests against a Stripe stand-in
scripts/demo.sh      # full local demo at http://localhost:8095 with a fake Stripe page
npm start            # real server; settings in .env.example
npm run backup       # take a consistent SQLite snapshot now
npm run restore -- <snapshot|backup-dir|latest> <target-data-dir>   # restore into a fresh data folder
```
Deploy, two halves:
- **Cloudflare** (`wrangler.toml`, `worker/index.ts`): Workers Builds runs `npm run build:static` and serves `static/` (site, city pages, tools) from the edge; the Worker forwards `/api/*`, `/order/*`, `/pro*`, the legal pages and `/healthz` to `ORIGIN`. Domain lives in `../site.json` (or `DECKWRIGHT_DOMAIN`); `npm run build:static` generates `static/` and `wrangler.toml` from it and fails if no domain is set or any placeholder would ship.
- **Droplet** (`deploy/compose.yaml`): the server plus `cloudflared`, in `/srv/deckwright`, no open ports, separate from Scout. `deploy/env.sh` writes the secrets once; `deploy/ship.sh` sends the source, builds on the droplet, restarts and checks `/healthz`.

## Files
- `src/server.ts` routes, checkout, webhook, orders, builder plan
- `src/render.ts` loads the tool's engines in a sandbox, cleans inputs, draws PDFs
- `src/pages.ts` order, builder, legal pages and emails
- `src/backup.ts` daily SQLite snapshots (14 daily, 8 weekly), optional off-site S3 upload, restore, and `/healthz` age
- `src/florida.ts`, `src/permits.ts`, `src/email.ts` (Resend, or an on-disk outbox when no key)
- `src/legal.ts` business-fact substitution, `[[...]]` reviewer notes, final-mode startup gate and open-item listing (`npm run legal:list`, `npm run legal:check`)
- `legal/` drafts for the attorney (shown with a "Draft" banner and highlighted notes until `LEGAL_FINAL=1`; server refuses `LEGAL_FINAL=1` while any note or empty business fact remains)
- `test/fake-stripe.ts` Stripe API + hosted page + signed webhooks, used by tests and the demo
