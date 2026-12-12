# ConePlan

Traffic control plans for permits: six questions in, a MUTCD-based layout, distances,
equipment list and a one-page printable plan out. See [PLAN.md](PLAN.md) for the business.

## Run

    npm test                          # engine tests (node, no deps)
    npm run e2e                       # browser checks: phases, hostile links, phone width, one-page print (needs playwright + python3)
    (cd server && go test ./...)      # server tests, fake Stripe
    cd server && WEB_DIR=../web go run .   # http://localhost:8080, free mode

## Payments

Free mode (no watermark, no checkout) unless `STRIPE_SECRET_KEY` is set. Then each plan shows a
watermark until bought for $29 through Stripe Checkout; the paid session is exchanged for an
HMAC token bound to the plan's engineering answers (title block edits stay unlocked).

| Env | Meaning |
|---|---|
| `STRIPE_SECRET_KEY` | turns on paid mode |
| `BASE_URL` | public URL, used for Stripe return links |
| `TOKEN_SECRET` | any long random string; keep it stable so unlocks survive restarts |
| `PORT`, `WEB_DIR` | defaults 8080, `web` |

## Deploy

`docker build -t coneplan . && docker run -p 8080:8080 -e ... coneplan`, or the static `web/`
folder alone on any static host (free mode).

## Layout

- `web/engine.js`: all MUTCD logic, pure functions, tested in `test/`
- `web/app.js`: form, SVG drawing, sheet, buy/unlock flow, URL state
- `server/`: Go stdlib server, Stripe Checkout over plain HTTP
