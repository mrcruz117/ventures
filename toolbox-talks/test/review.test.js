import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewMarkdown } from '../src/review-sheet.js';
import { TALKS } from '../src/talks.js';

test('review sheet covers every talk and point, and the committed copy is current', () => {
  const md = reviewMarkdown();
  for (const t of TALKS) {
    assert.ok(md.includes(`. ${t.en.title}\n`), t.slug);
    for (const p of t.en.points) assert.ok(md.includes(`- [ ] ${p}`), `${t.slug}: missing point`);
  }
  const committed = readFileSync(new URL('../REVIEW.md', import.meta.url), 'utf8');
  assert.equal(committed, md, 'REVIEW.md is stale: run node --no-warnings src/review-sheet.js');
});
