import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MONTHS } from '../src/months.js';
import { TALKS } from '../src/talks.js';

test('12 months, every slug exists, no heat talk in winter, no cold talk in summer', () => {
  assert.equal(MONTHS.length, 12);
  MONTHS.forEach((m, i) => {
    assert.equal(new Set(m.slugs).size, m.slugs.length, m.key);
    for (const s of m.slugs) assert.ok(TALKS.some((t) => t.slug === s), `${m.key}: ${s}`);
    if ([0, 1, 10, 11].includes(i)) assert.ok(!m.slugs.includes('heat-illness-prevention'), m.key);
    if (i >= 4 && i <= 8) assert.ok(!m.slugs.includes('cold-stress'), m.key);
    assert.ok(m.note.en && m.note.es);
  });
});
