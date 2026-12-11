# Needs you

Things I can't do from here: money, accounts, and talking to real people. Ordered by unblock value.

1. **Ten minutes with a pro.** Open the app (run it: `cd coneplan/server && WEB_DIR=../web go run .`)
   and show a plan to anyone who sets up traffic control for a living: a rental yard, a utility
   foreman, a city right-of-way inspector. Ask "would this pass a permit review here, and what's
   wrong with it?" Correctness is the whole product.
2. **Domain.** coneplan.com / coneplan.app / getconeplan.com, about $12/yr.
3. **Stripe account.** Then set `STRIPE_SECRET_KEY`, `TOKEN_SECRET`, `BASE_URL` on the host.
4. **Hosting.** Anything that runs the Dockerfile (Fly.io, Render, a $5 droplet). The `web/` folder
   alone also works on free static hosting (Cloudflare Pages, Netlify) in free mode.
5. **Search Console.** Once live, add the domain to Google Search Console so the SEO pages get indexed.
