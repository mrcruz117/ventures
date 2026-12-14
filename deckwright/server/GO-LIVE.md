# Deckwright go-live: what only you can do

Everything else is built and tested. Each step below needs your name, card or signature. About 2 hours plus waiting on the lawyer.

## 1. Company (before money moves)
- [ ] Form the LLC; get the EIN; open a business bank account.
- [ ] Insurance quote: general liability + tech E&O / professional. Ask the broker the exact question: "does it cover a software product that draws deck plans from code tables, or is that excluded as engineering?"

## 2. Lawyer (send them 4 files + the research)
- [ ] `server/legal/terms-of-sale.md`, `refund-and-redraw-policy.md`, `plan-disclaimer.md`, `privacy-policy.md`, and `deckwright/legal-risk/license-and-liability-research.md` (its section 8 is the question list).
- [ ] Open items marked `[Lawyer: …]` in the drafts: excluded states beyond Florida, liability cap, arbitration, auto-renewal rules for the $149 plan, the permit-records clause.
- [ ] When approved: set `LEGAL_FINAL=1` (removes the "Draft" banner).

## 3. Domain
- [ ] Buy the domain. You'll point it at Render in step 5.

## 4. Stripe (≈20 min)
- [ ] Create the account under the LLC, finish identity and bank verification.
- [ ] Settings → Public details: business name "Deckwright", support email, your domain. Statement descriptor: `DECKWRIGHT`.
- [ ] Settings → Billing → Customer portal: turn on "Cancel subscription" and "Update payment method".
- [ ] Developers → Webhooks → Add endpoint `https://YOUR-DOMAIN/api/stripe/webhook`, events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`. Copy the signing secret.
- [ ] Copy the **test** secret key first (`sk_test_…`). Switch to live keys after step 7.
- [ ] Sales tax on digital goods: ask your accountant. If needed, turn on Stripe Tax; tell me and I'll switch checkout to collect it (one line).

## 5. Hosting: Render (≈15 min, about $7–8/month)
- [ ] Sign up at render.com with GitHub, give it access to `mrcruz117/ventures`.
- [ ] New → Blueprint → pick the repo. It reads `render.yaml` and creates the `deckwright` service with a 1 GB disk.
- [ ] Fill the env vars it asks for (see `server/.env.example`): `PUBLIC_URL`, the two Stripe values, `SUPPORT_EMAIL`, `OWNER_EMAIL`, business name/state/mailing address.
- [ ] Settings → Custom domain → add yours, then add the DNS record Render shows at your registrar.
- [ ] The Blueprint deploys from the branch you choose. Pick the repo's main branch once this PR is merged.

## 6. Email: Resend (≈10 min, free up to 3,000/month)
- [ ] Sign up, add your domain, add the 3 DNS records it shows, wait for "verified".
- [ ] API key → Render env `RESEND_API_KEY`; set `MAIL_FROM` to `Deckwright <plans@YOUR-DOMAIN>`.
- [ ] Until this is set, emails are saved on the server, not sent. Buyers still get their plans on the order page.

## 7. One test purchase in test mode (≈10 min)
- [ ] On your phone: design a deck → Buy → card `4242 4242 4242 4242`, any future date, any CVC.
- [ ] You land on the order page; Download works; the email arrives; you get the new-order notice.
- [ ] Try ZIP `33139`: it must refuse (Florida).
- [ ] Builder plan: subscribe with the test card, make one client set, open Billing and cancel.
- [ ] Stripe → refund the test payment; the order page should say refunded.

## 8. Go live
- [ ] Swap `STRIPE_SECRET_KEY` to `sk_live_…`, add a **live** webhook endpoint (same URL and events) and use its secret.
- [ ] Buy one real set with your own card and refund it.

That's it. Redraw requests and new orders go to `OWNER_EMAIL`.
