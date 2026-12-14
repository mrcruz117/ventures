#!/usr/bin/env bash
# Runs every product's tests and builds from the repo root. Exits non-zero on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm ci
step() { printf '\n== %s\n' "$1"; }

step "typecheck"
npx tsc -p .

step "deckwright: engine invariant sweep"
node deckwright/sweep.js --random "${SWEEP_RANDOM:-2000}" --out /tmp/deckwright-sweep.json > /dev/null
node -e 'const s=require("/tmp/deckwright-sweep.json"),t=s.stats,bad=t.throws+t.casesWithViolations+s.outOfTable.filter(p=>!p.pass).length;console.log(t.cases,"cases,",bad,"problems");process.exit(bad?1:0)'
step "deckwright/site: build"
node deckwright/site/build.js
step "scout: tests + demo build"
(cd scout && node --test test/*.test.mjs)
node scout/demo/build.mjs
step "loadsheet: engine tests + independent Go oracle + build"
node loadsheet/src/test/test.ts
(cd loadsheet/oracle && go run . ../src/test/cases.json)
node loadsheet/build.ts
step "basis: tests + build"
node --test basis/tests/*.test.ts
node basis/build.ts
step "studio: sample client tests"
for c in studio/clients/*/; do node studio/tools/test.mjs "${c%/}"; done
printf '\nall green\n'
