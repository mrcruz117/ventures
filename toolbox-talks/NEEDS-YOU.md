# Needs you (CrewTalk / toolbox-talks)

Ordered by unblock value. I can't do these from here.

1. **Safety review of the 14 talks.** Ask anyone with a CHST/CSP or a construction safety manager (an insurer's loss-control rep is free) to skim `npm start` → /talks (25 talks now; the newest 11 are in `src/talks-more.js`). Monthly picks are in `src/months.js`. Correctness is the product.
2. **Spanish review.** A native Spanish speaker who works construction should read 3–4 talks on a phone (`/es/charlas`). Wording like "mayordomo", "cimbra", "varilla" varies by region.
3. **Name + domain.** "CrewTalk" is a placeholder. Check availability (crewtalk.app, toolboxtalk.crew, charlasdeseguridad.com for the Spanish SEO side), ~$12/yr.
4. **Stripe.** Create a $24/mo product, then set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` on the host and point a webhook at `/stripe/webhook`.
5. **Hosting.** The Dockerfile runs on Fly.io/Render with a small volume at `/data` (SQLite). The SEO pages alone can go on free static hosting via `npm run build:static`.
6. **Optional AI tailoring.** Set `ANTHROPIC_API_KEY` and `AI_MODEL` on the host. Off by default; costs pennies per meeting.
7. **Network for source checks (nice to have).** This container can't reach osha.gov. Allowing `www.osha.gov` in the environment's network settings would let me verify every citation link automatically.
8. **Later: Search Console** once the domain is live, so the talk pages get indexed.
