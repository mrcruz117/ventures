# Deploy CrewTalk (checklist for MC)

From a fresh clone to a live site with Stripe in **test mode**. Roughly an hour. Every step that
creates an account or costs money is yours to do; nothing here has been done.

Not verified from this container: I could not run Docker or the Fly CLI here, so the Dockerfile and
`fly.toml` are written to Fly's documented format but untested on Fly. The app itself is tested
(`npm test`, `npm run e2e`).

## 0. Run it locally (5 min)

```sh
git clone <repo> && cd ventures/toolbox-talks
npm install
npm test && npm run e2e
npm start            # http://localhost:8080 — free mode, everything unlocked
```

Click "Try a demo", then sign in on your phone with the QR code (same Wi-Fi: use your
computer's LAN IP, e.g. `BASE_URL=http://192.168.1.20:8080 npm start`).

## 1. Domain (~$12/yr)

Pick the name first (NEEDS-YOU #3). Point DNS at Fly after step 2.

## 2. Hosting on Fly.io (~$2–5/mo at this size)

```sh
fly auth signup            # or: fly auth login
fly launch --no-deploy --copy-config --name <your-app-name>   # keeps fly.toml; pick a region near your users
fly volumes create crewtalk_data --size 1 --region <same region>
fly secrets set BASE_URL=https://<your-domain>
fly deploy
fly scale count 1          # SQLite: one machine only
fly certs add <your-domain>   # then add the DNS records it prints
```

Check: `https://<your-domain>/healthz` says `ok`; `/talks` loads; the demo works on your phone.

Backups: the database is one file at `/data/crewtalk.db`. Fly takes daily volume snapshots
(confirm retention in your Fly dashboard). For a second copy, run
`fly ssh sftp get /data/crewtalk.db ./backup-$(date +%F).db` weekly.

## 3. Stripe in test mode

1. Create a Stripe account. Stay in **Test mode**.
2. Products → add "CrewTalk Crew", recurring **$24/month**. Copy the **price ID** (`price_...`).
3. Developers → API keys → copy the **secret key** (`sk_test_...`).
4. Developers → Webhooks → add endpoint `https://<your-domain>/stripe/webhook` with events
   `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
   Copy the **signing secret** (`whsec_...`).
5. Settings → Billing → Customer portal: turn it on and allow cancel + card updates.
6. `fly secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_PRICE_ID=price_... STRIPE_WEBHOOK_SECRET=whsec_...`
7. Test: sign up, create 5 meetings (free plan shows only 4), click Upgrade, pay with card
   `4242 4242 4242 4242`, any future date, any CVC. Back on the dashboard, CSV export should work.
   Account → Manage billing → cancel; after the webhook, the plan returns to free.
8. When it all works, repeat 2–6 in **Live mode** with live keys.

## 4. Email reminders (optional at launch)

Resend account → verify your domain → API key. Then
`fly secrets set RESEND_API_KEY=... EMAIL_FROM="CrewTalk <hello@<your-domain>>" MAILING_ADDRESS="<postal address>"`.
Schedule the weekly job (a Fly scheduled machine or any cron that can run
`fly ssh console -C "node --no-warnings src/reminders.js"` on Monday mornings). Try
`--dry-run` first.

## 5. Search

Google Search Console → add the domain → submit `https://<your-domain>/sitemap.xml`.

## 6. Before the first real customer

- Safety review of the talks and Spanish review (NEEDS-YOU #1–2).
- Terms and privacy reviewed by a lawyer (LAUNCH.md, last section).
- Talk to ten owners first (LAUNCH.md). Deploying is cheap; building for the wrong buyer isn't.
