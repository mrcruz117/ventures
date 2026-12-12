import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../src/', import.meta.url);
const audit = readFileSync(new URL('../CITATIONS.md', import.meta.url), 'utf8');

test('every cited Food Code section appears in CITATIONS.md', () => {
  const cited = new Set();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/(?:§|')\s?([2-8]-\d{3}\.\d{2,3})/g)) cited.add(m[1]);
  }
  assert.ok(cited.size > 20);
  const missing = [...cited].filter((s) => !audit.includes(s));
  assert.deepEqual(missing, [], `not in CITATIONS.md: ${missing.join(', ')}`);
});

test('corrected citations stay corrected', () => {
  const seo = readFileSync(new URL('seo.js', dir), 'utf8');
  assert.doesNotMatch(seo, /±3°F[^<]*<\/strong> \(§4-203\.11/);
  assert.doesNotMatch(seo, /within 2 hours \(§3-403\.11\(A\)\)/);
});
