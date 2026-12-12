import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topActivities } from '../src/views.js';
import { TRADES, ACTIVITIES } from '../src/talks.js';

test('top activities per trade are relevant and capped', () => {
  for (const t of Object.keys(TRADES)) {
    const top = topActivities(t);
    assert.ok(top.length >= 4 && top.length <= 8, t);
    for (const a of top) assert.ok(ACTIVITIES[a], `${t}: unknown activity ${a}`);
  }
  assert.ok(topActivities('roofing').includes('heights'));
  assert.ok(topActivities('landscaping').includes('mowing'));
  assert.ok(topActivities('excavation').includes('trenching'));
  assert.ok(topActivities('painting').includes('old_paint'));
  assert.ok(topActivities('roofing', new Date('2026-07-01')).includes('heat'));
  assert.ok(topActivities('roofing', new Date('2026-12-01')).includes('cold'));
  assert.ok(!topActivities('roofing', new Date('2026-04-01')).includes('heat'));
});
