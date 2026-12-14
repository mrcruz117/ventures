import fs from 'node:fs';
import { runTests } from '../engine/testkit.ts';
import { validateSpec } from '../engine/spec.ts';
import type { SpecInput } from '../engine/types.ts';
const spec: SpecInput = JSON.parse(fs.readFileSync(process.argv[2] + '/system.json', 'utf8'));
const probs = validateSpec(spec); if (probs.length) { console.log('SPEC PROBLEMS'); probs.forEach((p) => console.log(' ', p.where, p.message)); }
const r = runTests(spec, { only: process.argv[3] });
for (const t of r.results) console.log(t.ok ? '  ✓' : '  ✗', t.name, t.ok ? '' : `\n      step ${t.failedStep}: ${t.error}`);
console.log(`\n${r.passed} passed, ${r.failed} failed`);
fs.writeFileSync(process.argv[2] + '/test-results.json', JSON.stringify(r, null, 1));
process.exit(r.failed ? 1 : 0);
