# Deploying CertCheck on a small VPS

One Node process + one SQLite file. A 1 vCPU / 1 GB VPS is plenty to start. These steps assume
Ubuntu 24.04 and a domain whose DNS A record points at the server. Commands run as root (or sudo).

## 1. Install Node 22, Caddy and sqlite3

```sh
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs sqlite3 git
# Caddy: follow https://caddyserver.com/docs/install#debian-ubuntu-raspbian
```

## 2. Get the code and a user

```sh
useradd --system --home /var/lib/certcheck --create-home certcheck
git clone <this repo> /opt/certcheck
cd /opt/certcheck/coi-tracker && npm ci --omit=dev
```

## 3. Configure

```sh
cp deploy/certcheck.env.example /etc/certcheck.env   # then edit: domain, Stripe keys, AI key
chmod 600 /etc/certcheck.env
cp deploy/certcheck.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now certcheck
curl -s localhost:8080/api/config     # {"billing":false,...}
```

## 4. HTTPS

Put your domain in `deploy/Caddyfile`, copy it to `/etc/caddy/Caddyfile`, then `systemctl reload caddy`.
Caddy fetches the certificate itself. `BASE_URL` must be the https URL (it turns on Secure cookies
and is used in canonical links, upload links and Stripe redirects).

## 5. Stripe (when ready to charge)

1. Create a product with a $29/month recurring price; put its id in `STRIPE_PRICE_ID`.
2. Add a webhook endpoint `https://<domain>/api/stripe/webhook` for `checkout.session.completed`,
   `customer.subscription.updated`, `customer.subscription.deleted`; put its signing secret in
   `STRIPE_WEBHOOK_SECRET`.
3. Turn on the customer portal in Stripe's billing settings (used by the Billing link).
4. `systemctl restart certcheck`.

## 6. Backups

SQLite runs in WAL mode; use the online backup command rather than copying the file:

```sh
# /etc/cron.daily/certcheck-backup
#!/bin/sh
sqlite3 /var/lib/certcheck/coi.db ".backup /var/lib/certcheck/backup-$(date +%F).db"
find /var/lib/certcheck -name 'backup-*.db' -mtime +14 -delete
```

Copy backups off the server too (they contain customers' certificate PDFs; encrypt them).

## 7. Update

```sh
cd /opt/certcheck && git pull && cd coi-tracker && npm ci --omit=dev && systemctl restart certcheck
```

Schema changes are applied automatically at startup (additive migrations in `src/db.js`).

## Alternative: Docker

`docker build -t certcheck . && docker run -d -p 8080:8080 -v certcheck-data:/data --env-file /etc/certcheck.env certcheck`
(set `DB_PATH=/data/coi.db` in the env file when using Docker; the volume keeps it).
