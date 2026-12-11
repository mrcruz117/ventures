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
