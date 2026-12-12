# Needs you (CrewTalk / toolbox-talks)

Ordered by unblock value. I can't do these from here. **Start with [LAUNCH.md](LAUNCH.md): ten conversations before any spending.**

1. **Safety review of the 29 talks.** Hand the reviewer [REVIEW.md](REVIEW.md): a tick-box checklist with 11 open questions at the top. Ask anyone with a CHST/CSP or a construction safety manager (an insurer's loss-control rep is free) to skim `npm start` → /talks (29 talks now; the newest 15 are in `src/talks-more.js`). Monthly picks are in `src/months.js`. Correctness is the product.
2. **Spanish review.** A native Spanish speaker who works construction should read 3–4 talks on a phone (`/es/charlas`). Wording like "mayordomo", "cimbra", "varilla" varies by region.
3. **Name + domain.** "CrewTalk" is a placeholder. Check availability (crewtalk.app, toolboxtalk.crew, charlasdeseguridad.com for the Spanish SEO side), ~$12/yr.
4. **Stripe.** Create a $24/mo product, then set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` on the host and point a webhook at `/stripe/webhook`.
5. **Hosting.** Step-by-step in [DEPLOY.md](DEPLOY.md) (Fly.io, ~$2–5/mo, Stripe test mode walk-through). The SEO pages alone can go on free static hosting via `npm run build:static`.
6. **Lawyer pass on terms and privacy.** Drafts are live at `/terms` and `/privacy` with a DRAFT banner (text in `src/legal.js`). Add a support email for the privacy contact line; set `LEGAL_FINAL=1` once reviewed.
7. **Email for weekly reminders.** Pick a sender (I coded for Resend: free tier covers early use), verify the domain, then set `RESEND_API_KEY`, `EMAIL_FROM` and `MAILING_ADDRESS` (a postal address in the footer is required for commercial email under CAN-SPAM). Schedule `node --no-warnings src/reminders.js` for Monday mornings.
8. **Optional AI tailoring.** Set `ANTHROPIC_API_KEY` and `AI_MODEL` on the host. Off by default; costs pennies per meeting.
9. **Network for source checks (nice to have).** This container can't reach osha.gov. Allowing `www.osha.gov` in the environment's network settings would let me verify every citation link automatically.
10. **Later: Search Console** once the domain is live, so the talk pages get indexed.
