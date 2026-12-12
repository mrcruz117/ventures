# Go-live checklist (CertCheck)

One page, in order. Details for each step are in DEPLOY.md. Everything below is optional except
steps 1–3; each feature stays off until its settings are present.

## 1. Before anything is public
- [ ] Pick the name and domain (NEEDS-YOU #2). "CertCheck" is a placeholder.
- [ ] Have the draft `/privacy` and `/terms` reviewed and completed (NEEDS-YOU #8); remove the DRAFT
      banners in `web/_src/privacy.html` and `web/_src/terms.html`, then `python3 scripts/partials.py`.
- [ ] If you'll use the Spanish vendor emails/upload page, get the Spanish reviewed (NEEDS-YOU #9).

## 2. Server (required)
| Setting | Value | Switches on |
|---|---|---|
| `BASE_URL` | `https://<domain>` | Secure cookies, correct links in emails, upload links, Stripe redirects, canonical URLs |
| `DB_PATH` | `/var/lib/certcheck/coi.db` | Where data lives (back it up) |
| `PORT` | `8080` | Port behind Caddy |
| `TRUST_PROXY` | `1` | Rate limits use the real client IP behind Caddy |

Then: systemd unit, Caddy HTTPS, daily backup cron, run `npm run verify-backup` once (DEPLOY.md §1–6).

## 3. Smoke test right after deploy
- [ ] `https://<domain>/healthz` returns `{"ok":true}`; add it to a free uptime monitor.
- [ ] Home page, free checker (drop a PDF: message says "in your browser"), letter generator, a guide.
- [ ] `/app/?demo=1` opens the demo with 6 sample vendors.
- [ ] Sign up with a real address, set requirements, add a vendor, upload a certificate, open the
      chase list, open the vendor upload link in a private window and upload there.
- [ ] Export CSV; Account → download data.
- [ ] `npm run stats` on the server shows your account.

## 4. Billing (when ready to charge)
| Setting | Switches on |
|---|---|
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | Free plan limits (5 vendors, 1 user), Upgrade button, Checkout, billing portal, webhook plan changes, subscription cancel on account deletion |

Test with Stripe test-mode keys first: upgrade, see Pro, cancel in the portal, see Free.

## 5. Optional features
| Setting | Switches on | Then |
|---|---|---|
| `ANTHROPIC_API_KEY`, `AI_MODEL` | AI reading for Pro when the parser misses core fields | Upload a scanned certificate as a Pro account |
| `POSTMARK_TOKEN`, `DIGEST_FROM` | Weekly summary email to account owners | Account → preview; wait for the next hourly run or restart |
| `INBOUND_DOMAIN`, `INBOUND_SECRET` | Forward-by-email intake address per account | Forward a PDF from a vendor's email address; check the vendor and the inbox |
| `EXTRACT_TIMEOUT_MS` | Override the 15 s PDF parsing limit | — |

Once a feature is on, it's fair to mention it on the landing page. Ready-to-paste lines:
- Weekly summary: "Once a week, a short email tells you who's expired, expiring or missing."
- Email intake: "Forward certificates to your private CertCheck address; they're filed to the right vendor."

## 6. After launch
- [ ] Google Search Console with the sitemap (`/sitemap.xml`).
- [ ] Outreach from LAUNCH.md; track replies against its go / change / stop criteria.
- [ ] Monthly: `npm run verify-backup <latest backup>`.
