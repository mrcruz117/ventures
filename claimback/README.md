# Claimback

Finds money Amazon owes an FBA seller. The seller adds standard Seller Central reports on their phone; the page matches every lost, damaged, short-received, removal and refunded-but-never-returned unit against what Amazon already found or paid, shows each claim's deadline, and writes the case letter. Reports never leave the device. First letter free, then $29/month.

## Layout
- `src/engine/` – report parsing and claim matching, no DOM. `index.ts` is the entry (`scanFiles`).
  - `csv.ts` delimiter and header sniffing (comma, tab, semicolon; preamble lines; quoted newlines)
  - `reports.ts` report detection and header aliases (US and EU marketplaces, SP-API style headers)
  - `dates.ts`, `money.ts` US/EU dates and amounts, column-level day/month order detection
  - `analyze.ts` the six claim types and their offsets; `rules.ts` claim windows (Amazon, Oct 15 2025)
  - `letters.ts` case letters and where to file; `sample.ts` the sample store
- `src/main.ts`, `src/index.html` – the phone UI. `src/billing.ts` – unlock: local when no API, Stripe via the server otherwise.
- `server/` – Go service: Stripe Checkout, checkout confirmation, signed unlock tokens, webhooks, billing portal, optional static hosting.
- `test/engine.test.ts` engine; `test/ui.test.ts` phone-width runs, including the pay-and-return loop against the Go server and a fake Stripe.

## Commands (from the repo root)
```
node claimback/build.ts                              # dist/index.html, local unlock (artifact demo)
CLAIMBACK_API=self node claimback/build.ts           # same-origin API, for the Go server
node --test claimback/test/engine.test.ts claimback/test/ui.test.ts
(cd claimback/server && go vet ./... && go test ./...)
```

## Going live (only keys are missing)
Run `server/` with `STATIC_DIR` pointing at a `CLAIMBACK_API=self` build, and set:
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` ($29/month recurring price), `STRIPE_WEBHOOK_SECRET` (endpoint `/api/webhook`, events `customer.subscription.*`), `TOKEN_SECRET` (random 32+ bytes), `PUBLIC_URL`, `DATA_DIR`, `PORT`. Enable the Stripe customer portal. `GET /api/health` reports whether payments are configured.
