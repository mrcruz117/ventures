# Deploying ConePlan

One Go binary that serves the site and talks to Stripe. No database. A $5/month VPS (1 vCPU,
512 MB–1 GB) is plenty. These steps assume Ubuntu 24.04 and a domain whose DNS A record points at
the server. Everything here is for MC to run; nothing has been bought or set up.

## 1. Build the binary (on your laptop or the server)

```sh
cd coneplan/server
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o coneplan .
```

## 2. Put it on the server

```sh
useradd --system --no-create-home coneplan
mkdir -p /opt/coneplan/bin
scp coneplan root@SERVER:/opt/coneplan/bin/          # the binary from step 1
scp -r ../web root@SERVER:/opt/coneplan/web           # the site
```

## 3. Configure and start

```sh
cp deploy/coneplan.env.example /etc/coneplan.env      # set BASE_URL and TOKEN_SECRET
chmod 600 /etc/coneplan.env
cp deploy/coneplan.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now coneplan
curl -s localhost:8080/healthz                       # ok
curl -s localhost:8080/api/config                    # {"paid":false,...} until Stripe is set
```

## 4. HTTPS with Caddy

Install Caddy (https://caddyserver.com/docs/install#debian-ubuntu-raspbian), put your domain in
`deploy/Caddyfile`, copy it to `/etc/caddy/Caddyfile`, then `systemctl reload caddy`. Caddy gets
the certificate by itself.

## 5. Turn on payments (when you're ready)

1. In Stripe, copy the secret key (start with `sk_test_` to try it).
2. Put it in `/etc/coneplan.env` as `STRIPE_SECRET_KEY`, then `systemctl restart coneplan`.
3. Make a plan, press "Get the clean PDF · $29", pay with Stripe's test card 4242 4242 4242 4242, and check the
   plan unlocks and prints without the PREVIEW watermark.
4. Swap in the `sk_live_` key.

No webhook is needed: the server checks the Checkout session with Stripe when the buyer comes back.
The price is $29, set in `server/main.go` (`PriceCents`).

## 6. Tell search engines

- `https://YOURDOMAIN/sitemap.xml` and `/robots.txt` are served automatically from `BASE_URL`.
- Add the site to Google Search Console and submit the sitemap (needs a Google account: your call).

## Alternative: Docker

```sh
docker build -t coneplan .
docker run -d -p 8080:8080 --env-file /etc/coneplan.env -e WEB_DIR=/web coneplan
```

## Updating

Build a new binary, copy it and `web/` over, `systemctl restart coneplan`.
