#!/bin/sh
# One time: write the droplet's /srv/deckwright/.env from values you paste. Re-run to change one.
#   SSH="ssh root@HOST" sh deckwright/server/deploy/env.sh
set -eu
SSH=${SSH:?set SSH, e.g. SSH="ssh root@HOST"}
ask() { printf '%s: ' "$1" >&2; read -r v </dev/tty; printf '%s=%s\n' "$2" "$v"; }
ask_opt() { printf '%s: ' "$1" >&2; read -r v </dev/tty; [ -z "$v" ] || printf '%s=%s\n' "$2" "$v"; }
{
  ask_opt "Domain (blank to use deckwright/site.json), e.g. deckwright.com" DECKWRIGHT_DOMAIN
  ask "Stripe secret key (sk_test_... first, sk_live_... at launch)" STRIPE_SECRET_KEY
  ask "Stripe webhook signing secret (whsec_...)" STRIPE_WEBHOOK_SECRET
  ask "Cloudflare Tunnel token" CLOUDFLARE_TUNNEL_TOKEN
  ask "Resend API key (blank = save emails on the server)" RESEND_API_KEY
  ask "Your email for new orders and redraws" OWNER_EMAIL
  printf 'BUSINESS_NAME=Squire Labs LLC\nBUSINESS_STATE=Florida\n'
  ask "Fictitious-name registration number" BUSINESS_FICTITIOUS_NAME_REG
  ask "Business mailing address" BUSINESS_ADDRESS
  ask "Launch date for legal pages (e.g. June 1, 2026)" BUSINESS_LAUNCH_DATE
  printf 'LEGAL_FINAL=0\n'
} | $SSH "mkdir -p /srv/deckwright && umask 077 && cat > /srv/deckwright/.env"
echo "written to /srv/deckwright/.env"
