# Needs you (food-safety-logs / TempLog)

Things only MC can do. Ordered by unblock value.

1. **Show it to two kitchen people (15 min each).** A food-truck owner and a small-restaurant
   chef/manager. Run `npm start`, open the kitchen link on your phone, log a cooler temp and start a
   cooling batch. Ask: "Would your crew actually do this instead of the clipboard? What would your
   inspector want to see that's missing?" Also ask which state/county they're in and whether their
   inspector has ever asked for a cooling log.
2. **Name + domain check.** "TempLog" is a working name and is probably taken in some form.
   Check trademark (USPTO TESS) and pick a domain (~$12/yr). Candidates: templog.app, kitchenlog.app,
   coolinglog.com, linechecks.com. Tell me the name and I'll rebrand (one constant in `src/html.js`).
3. **Stripe.** Create a product "TempLog, per location" with a $19/month price (optionally $190/yr).
   Set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` and `BASE_URL` on the host.
   Add webhook endpoint `https://<domain>/stripe/webhook` for `checkout.session.completed`,
   `customer.subscription.updated`, `customer.subscription.deleted`. Turn on the customer portal.
4. **Hosting.** Anything that runs the Dockerfile with a persistent volume at `/data`
   (Fly.io with a 1 GB volume, Render disk, or a $5 VPS). SQLite file = the whole database; back it up
   (e.g. Litestream to S3/R2, a few cents/month).
5. **Terms + privacy page reviewed by a lawyer** (or a reputable template service): it must say this is a
   record-keeping tool, not food-safety or legal advice. I'll draft one next iteration for review.
6. **Search Console + Bing Webmaster** once live; submit `/sitemap.xml`.
7. **Community posts (no pitching):** share the free printable logs in r/KitchenConfidential,
   r/foodtrucks, food-truck association Facebook groups, local restaurant association newsletters.
