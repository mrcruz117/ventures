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

## 6. Backups (and prove they restore)

SQLite runs in WAL mode, so don't copy the file while the app runs. Use the built-in online
backup script (no sqlite3 CLI needed):

```sh
# /etc/cron.daily/certcheck-backup
#!/bin/sh
cd /opt/certcheck/coi-tracker
sudo -u certcheck node scripts/backup.mjs /var/lib/certcheck/coi.db /var/lib/certcheck/backups
find /var/lib/certcheck/backups -name 'coi-*.db' -mtime +14 -delete
```

Restore drill (run it monthly, and once right after setting up backups):

```sh
node scripts/verify-backup.mjs /var/lib/certcheck/backups/<latest>.db
```

It copies the backup to a temp file, runs SQLite's integrity check, counts accounts, vendors and
certificates, checks stored PDFs are intact, starts the app on the copy and hits `/healthz` and
the home page. Exit code 0 means the backup is usable. To actually restore: stop the service,
copy the backup over `coi.db` (remove any `coi.db-wal` / `coi.db-shm`), start the service.

Copy backups off the server too (they contain customers' certificate PDFs; encrypt them).

## Monitoring

- `GET /healthz` returns `{"ok":true}` when the app and database respond. Point any free uptime
  monitor at `https://<domain>/healthz`.
- Logs: `journalctl -u certcheck -f` (systemd keeps and rotates them; errors are logged there).

## 7. Update

```sh
cd /opt/certcheck && git pull && cd coi-tracker && npm ci --omit=dev && systemctl restart certcheck
```

Schema changes are applied automatically at startup (additive migrations in `src/db.js`).

## Alternative: Docker

`docker build -t certcheck . && docker run -d -p 8080:8080 -v certcheck-data:/data --env-file /etc/certcheck.env certcheck`
(set `DB_PATH=/data/coi.db` in the env file when using Docker; the volume keeps it).
