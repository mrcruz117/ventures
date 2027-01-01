#!/usr/bin/env bash
# Runs every product's tests and builds from the repo root. Exits non-zero on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm ci
[ -d deckwright/server/node_modules ] || (cd deckwright/server && npm ci --silent)
step() { printf '\n== %s\n' "$1"; }

step "typecheck"
npx tsc -p .

step "deckwright: engine invariant sweep"
node deckwright/sweep.ts --random "${SWEEP_RANDOM:-2000}" --out /tmp/deckwright-sweep.json > /dev/null
node -e 'const s=require("/tmp/deckwright-sweep.json"),t=s.stats,bad=t.throws+t.casesWithViolations+s.outOfTable.filter(p=>!p.pass).length;console.log(t.cases,"cases,",bad,"problems");process.exit(bad?1:0)'
step "deckwright/site: build"
node deckwright/site/build.ts
step "deckwright/server: build + tests"
(cd deckwright/server && { [ -d node_modules ] || npm ci --silent; } && node scripts/build.ts > /dev/null && node --test test/*.test.ts)
step "scout: tests + demo build"
node --test scout/test/*.test.ts
node scout/demo/build.ts
step "loadsheet: engine tests + independent Go oracle + build"
node loadsheet/src/test/test.ts
node --test loadsheet/src/test/download.test.ts
(cd loadsheet/oracle && go run . ../src/test/cases.json)
node loadsheet/build.ts
step "basis: tests + build"
node --test basis/tests/*.test.ts
node basis/build.ts
step "claimback: engine + phone UI tests, Go server, build"
node --test claimback/test/engine.test.ts claimback/test/ui.test.ts
(cd claimback/server && go vet ./... && go test ./...)
node claimback/build.ts
step "studio: sample client tests"
for c in studio/clients/*/; do node studio/tools/test.ts "${c%/}"; done
step "batchmark: build"
node batchmark/build.ts
step "guilty-party: typecheck, tests, build"
npx tsc -p guilty-party
node --test guilty-party/test/*.test.ts
node guilty-party/build.ts
step "owed: typecheck, tests, build"
npx tsc -p owed
node --test --no-warnings owed/test/*.test.ts
node owed/build.ts
step "squire-labs: typecheck, tests, build"
npx tsc -p squire-labs
node --test squire-labs/test/*.test.ts
node squire-labs/build.ts
step "partbook: typecheck, tests, build"
(cd partbook && { [ -d node_modules ] || npm ci --silent; } && npx tsc -p . && npx vitest run && npx vite build --logLevel warn)
printf '\nall green\n'
