import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/select.js';

test('trenching work recommends the trenching talk first', () => {
  assert.equal(recommend({ trade: 'excavation', activities: ['trenching'] })[0].talk.slug, 'trenching-and-excavation');
});

test('roofers on a roof get roof fall protection first', () => {
  assert.equal(recommend({ trade: 'roofing', activities: ['heights', 'ladders'] })[0].talk.slug, 'roofing-fall-protection');
});

test('recently-held talks drop below fresh matches', () => {
  const first = recommend({ trade: 'roofing', activities: ['heights', 'ladders'], recentSlugs: ['roofing-fall-protection'] });
  assert.notEqual(first[0].talk.slug, 'roofing-fall-protection');
  assert.ok(first.find((r) => r.talk.slug === 'roofing-fall-protection').recent);
});

test('no activities still returns trade-relevant talks', () => {
  const r = recommend({ trade: 'landscaping' });
  assert.ok(r[0].tradeHit);
});

test('deterministic order', () => {
  const a = recommend({ trade: 'general', activities: [] }).map((r) => r.talk.slug);
  const b = recommend({ trade: 'general', activities: [] }).map((r) => r.talk.slug);
  assert.deepEqual(a, b);
});

test('with no work selected, this month\'s picks for the trade lead', () => {
  const r = recommend({ trade: 'roofing', seasonal: ['cold-stress', 'ladder-safety'] });
  assert.ok(['cold-stress', 'ladder-safety'].includes(r[0].talk.slug));
  // Matching this week's work still beats the seasonal nudge.
  assert.equal(recommend({ trade: 'excavation', activities: ['trenching'], seasonal: ['cold-stress'] })[0].talk.slug, 'trenching-and-excavation');
});
