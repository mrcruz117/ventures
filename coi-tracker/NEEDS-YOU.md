# Needs you (COI tracker / CertCheck)

Things only MC can do. Ordered by unblock value.

0. **GO-LIVE.md** is the one-page checklist (every setting, order, smoke test).
   **Read LAUNCH.md** (who pays, where to find the first ten, message drafts, interview script,
   go/change/stop criteria).
1. **Show it to 3 real users.** A GC office manager, a property manager, a remodeler. Ask them to
   upload two real certificates from their files into the free checker (`npm start`, then
   /tools/coi-checker) and tell us what it got wrong. Real ACORD 25 PDFs are the biggest unknown:
   our fixtures are synthetic. If they'll share a redacted PDF, drop it in
   `coi-tracker/test/fixtures/real/` (gitignored is fine) and I'll tune the parser.
2. **Pick a name + domain.** "CertCheck" is a placeholder and was not checked for trademarks or
   availability. Candidates: certcheck.app, coiready.com, subcoi.com (unchecked). ~$12/yr.
3. **Stripe.** Create a $29/mo recurring price; set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`,
   `STRIPE_WEBHOOK_SECRET`, `BASE_URL`. Enable the customer billing portal in Stripe settings.
4. **Hosting.** A $5 VPS is enough. Step-by-step in `coi-tracker/DEPLOY.md` (systemd + Caddy,
   backups, Stripe webhook). Dockerfile also provided.
5. **Optional AI key.** `ANTHROPIC_API_KEY` + `AI_MODEL` (a current Claude model id) to enable
   AI reading of scanned/odd certificates for Pro accounts. Cost is per upload; only runs when
   parsing misses core fields.
6. **Search Console + directory listings** once live: Google Search Console, then free listings on
   Capterra / GetApp / G2 / AlternativeTo (buyers compare COI tools there).
7. **Email provider (later).** Also unlocks forward-by-email intake (already built, off until
   configured): pick an inbound-email service that can POST parsed messages with base64 attachments
   to a webhook, point an MX for a subdomain (e.g. in.<domain>) at it, and set `INBOUND_DOMAIN` +
   `INBOUND_SECRET`; the provider's payload may need a small field mapping (README has the shape).
   For sending: the weekly owner digest is built for Postmark (create a server, verify a sender
   address/domain, then set `POSTMARK_TOKEN` and `DIGEST_FROM`). Vendor emails stay
   draft-and-send-from-your-own-mailbox by design.
8. **Legal pages.** Drafts exist at /privacy and /terms (marked DRAFT, with placeholders for company
   name, contact, refunds, liability). Have someone qualified review and complete them before taking
   money (we store customers' vendors' insurance PDFs).
9. **Spanish review.** Vendor emails, the vendor upload page and the letter generator have a Spanish
   option (written by me, not a native speaker). Have a native Spanish speaker who knows
   construction/insurance read `web/js/letters.js` (draftEmailEs), `web/js/compliance.js` (MSG.es,
   LINE_LABELS.es) and `web/js/upload.js` (T.es), plus the Spanish guide `web/_src/guias/certificado-de-seguro-para-subcontratistas.html`,
   before relying on it with real subs.

