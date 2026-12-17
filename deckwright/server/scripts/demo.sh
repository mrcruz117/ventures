#!/usr/bin/env bash
# Local end-to-end demo with a Stripe stand-in: http://localhost:8095
# Card page, webhooks and the billing portal are faked; everything else is the real server.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm ci
[ -d public ] || node scripts/build.ts
export STRIPE_WEBHOOK_SECRET=whsec_demo DATA_DIR="${DATA_DIR:-/tmp/deckwright-demo}" PUBLIC_URL=http://localhost:8095 PORT=8095 \
  STRIPE_SECRET_KEY=sk_test_demo STRIPE_API_BASE=http://localhost:12111 SUPPORT_EMAIL=help@deckwright.example PERMIT_CHECKS=0
FAKE_STRIPE_PORT=12111 WEBHOOK_URL=http://localhost:8095/api/stripe/webhook node test/fake-stripe.ts &
trap 'kill $!' EXIT
node --no-warnings src/server.ts
