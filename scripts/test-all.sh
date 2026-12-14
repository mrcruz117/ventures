#!/usr/bin/env bash
# Runs every product's tests and builds from the repo root. Exits non-zero on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."
step() { printf '\n== %s\n' "$1"; }

step "deckwright: engine invariant sweep"
node deckwright/sweep.js --random "${SWEEP_RANDOM:-2000}" --out /tmp/deckwright-sweep.json > /dev/null
node -e 'const s=require("/tmp/deckwright-sweep.json"),t=s.stats,bad=t.throws+t.casesWithViolations+s.outOfTable.filter(p=>!p.pass).length;console.log(t.cases,"cases,",bad,"problems");process.exit(bad?1:0)'
step "deckwright/site: build"
node deckwright/site/build.js
step "deckwright/server: build + tests"
(cd deckwright/server && { [ -d node_modules ] || npm ci --silent; } && node scripts/build.js > /dev/null && node --test test/*.test.js)
step "runway: tests + demo build"
(cd runway && node --test test/*.test.mjs)
node runway/demo/build.mjs
step "loadsheet: engine tests + independent oracle + build"
node loadsheet/src/test/test.js
python3 loadsheet/src/test/oracle.py loadsheet/src/test/cases.json
node loadsheet/build.js
step "basis: tests + build"
node --test basis/tests/*.test.js
node basis/build.js
step "studio: sample client tests"
for c in studio/clients/*/; do node studio/tools/test.mjs "${c%/}"; done
printf '\nall green\n'
