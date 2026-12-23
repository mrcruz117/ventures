# Deckwright go-live: full reference (for agents)

The owner reads only GO-LIVE.md. Walk them through each step from here when they get to it.

Setup: Cloudflare serves the site, the city pages and the tools. The existing droplet runs only checkout, order pages and the builder plan, and it connects to Cloudflare through a tunnel. That means no ports, no certificates and no changes to Scout. Agents do the rest: they set the domain in config, deploy, and run the test purchase.

## 1. Company
- [ ] Form **Squire Labs LLC** in Florida (Sunbiz), get an EIN, and open a business bank account.
- [ ] Register **Deckwright** as a Florida fictitious name for the LLC (Sunbiz, about $50).
- [ ] Get an insurance quote for general liability plus tech E&O. Ask the broker: "does it cover software that draws deck plans from code tables, or is that excluded as engineering?"

## 2. Lawyer
- [ ] Send them the 4 drafts in `server/legal/` and `deckwright/legal-risk/license-and-liability-research.md`. Section 8 of that file has the questions. Each `[Lawyer: …]` mark in the drafts is an open item.
- [ ] When they approve, tell an agent. It removes the "Draft" banner.

## 3. Cloudflare (about 10 minutes, all in the dashboard)
- [ ] **Domain:** Domain Registration → Register → buy it. Tell an agent the name.
- [ ] **Tunnel:** Zero Trust → Networks → Tunnels → Create → Cloudflared → name it `deckwright` → copy the token. On the next screen add public hostname `origin` + your domain, service `http://app:8080` → Save.
- [ ] **Site:** Workers & Pages → Create → Import a repository → `ventures` → root directory `deckwright/server`, build command `cd ../.. && npm ci && cd deckwright/server && npm ci && npm run build:static` → Deploy. (Agents set `"domain"` in `deckwright/site.json` first; `npm run build:static` generates `static/` and `wrangler.toml` from it.)

## 4. Stripe (about 20 minutes)
- [ ] Create the account as Squire Labs LLC, doing business as Deckwright. Finish identity and bank verification.
- [ ] Settings → Public details: name "Deckwright", support email, your domain. Statement descriptor `DECKWRIGHT`.
- [ ] Settings → Billing → Customer portal: turn on "Cancel subscription" and "Update payment method".
- [ ] Developers → Webhooks → Add endpoint `https://YOUR-DOMAIN/api/stripe/webhook`. Pick the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted` and `charge.refunded`. Copy the signing secret.
- [ ] Copy the **test** secret key (`sk_test_…`).
- [ ] Ask your accountant about sales tax on digital goods. If it applies, tell an agent and checkout will collect it through Stripe Tax.

## 5. Email: Resend (about 10 minutes, free up to 3,000 a month)
- [ ] Sign up and add your domain. Resend can add its DNS records to Cloudflare for you with one click. Copy an API key.

## 6. Paste the secrets onto the droplet (about 3 minutes)
- [ ] From your Mac, in the ventures folder: `SSH="sh ../scout/deploy/ssh.sh" sh deckwright/server/deploy/env.sh` (or ask an agent to start it). Paste each value when it asks: the Stripe key and webhook secret, the tunnel token, the Resend key and your emails. They are stored only on the droplet.

## 7. Test and launch
- [ ] An agent deploys and makes a test purchase with card `4242 4242 4242 4242`. Then you try one on your phone and check that ZIP `33139` is refused.
- [ ] Go live: run `env.sh` again with `sk_live_…`, add the same webhook in live mode, and use its secret. Then buy one real set with your own card and refund it.

New orders and redraw requests come to the email you gave in step 6.
