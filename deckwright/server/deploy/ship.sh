#!/bin/sh
# Deploy Deckwright's server to the droplet. Runs from any machine that can ssh to it.
#
#   SSH="sh ~/code/scout/deploy/ssh.sh" sh deckwright/server/deploy/ship.sh     # reuse Scout's ssh
#   SSH="ssh root@1.2.3.4" sh deckwright/server/deploy/ship.sh
#
# Builds the site and tools here (needs `npm ci` at the repo root), sends deckwright/{app,sheds,server,site.json,domain.ts}
# with the built public/ and resolved site.json, builds the image on the droplet, restarts, checks /healthz.
# The droplet's /srv/deckwright/.env (secrets) is written once by deploy/env.sh, never by this.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
dw=$(CDPATH= cd -- "$here/../.." && pwd)
SSH=${SSH:?set SSH to the command that reaches the droplet, e.g. SSH="ssh root@HOST"}
root=${DW_ROOT:-/srv/deckwright}

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

(cd "$dw/server" && { [ -d node_modules ] || npm ci --silent; } && PUBLIC_DIR="$stage/server/public" node scripts/build.ts --deploy --site-out "$stage/site.json" > /dev/null)
$SSH "mkdir -p $root/data $root/backups && test -f $root/.env" || { echo "no $root/.env on the droplet: run deploy/env.sh first" >&2; exit 1; }
tar -C "$dw" --exclude=node_modules --exclude=server/public --exclude=server/static --exclude=server/wrangler.toml --exclude=server/data --exclude=server/backups --exclude=dist \
  --exclude='*.mp4' --exclude=video-src -cf - app sheds server domain.ts \
  | tar -C "$stage" -xf -
tar -C "$stage" -czf - app sheds server site.json domain.ts \
  | $SSH "set -e; cd $root; rm -rf src.new; mkdir src.new; tar -xzf - -C src.new; rm -rf src.old; [ ! -d src ] || mv src src.old; mv src.new src; cp src/server/deploy/compose.yaml compose.yaml"
$SSH "cd $root && docker compose build -q app && docker compose up -d && sleep 3 && docker compose exec -T app node -e \"fetch('http://localhost:8080/healthz').then(r=>r.json()).then(j=>{console.log(JSON.stringify(j));process.exit(j.ok?0:1)})\""
echo shipped
