# Needs you (food-safety-logs / TempLog)

Things only MC can do. Ordered by unblock value.

1. **Start with LAUNCH.md.** It has the target buyer, where to find them, message drafts (EN/ES), the
   interview script and go/stop criteria. Then: **show it to two kitchen people (15 min each).** A food-truck owner and a small-restaurant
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
5. **Terms + privacy reviewed by a lawyer** (or a reputable template service). Drafts are live at
   `/terms` and `/privacy` (`src/legal.js`), clearly marked as drafts.
8. **QR code on the kitchen poster: your call.** Adding the MIT-licensed `qrcode-generator` library
   (by Kazuhiko Arase) to the repo was blocked by a permission check, so the poster shows the link as text.
   Options: (a) allow me to add that library under `src/vendor/` with its license header,
   (b) load it from cdnjs on the poster page, or (c) I write a small QR encoder myself (slower, more to test).
   I'd pick (a).
6. **Search Console + Bing Webmaster** once live; submit `/sitemap.xml`.
7. **Community posts (no pitching):** share the free printable logs in r/KitchenConfidential,
   r/foodtrucks, food-truck association Facebook groups, local restaurant association newsletters.
9. **Email provider (for alerts).** Code is built for Postmark (free developer tier). Create a server,
   verify the sending domain, then set `POSTMARK_TOKEN`, `EMAIL_FROM` (e.g. alerts@yourdomain) and
   `BASE_URL` on the host. Nothing sends until both are set. (Prefer Resend or SES? Say so; it's a small swap.)
10. **Spanish check (10 min).** Ask a Spanish-speaking cook to tap through the kitchen pages in Español
    (toggle at top right) and flag anything that reads oddly. Kitchen Spanish varies by region.
11. **2026 Food Code check.** FDA published a new edition in Sept 2026. I couldn't read it (fda.gov is
    blocked here). Either allow `www.fda.gov` in this cloud environment's network settings so I can verify
    it, or skim FDA's "Summary of Changes in the 2026 FDA Food Code" and tell me if any holding, cooking,
    cooling, reheating or sanitizer numbers changed. Until then the app cites 2022 with a note.
