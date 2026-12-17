import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './harness.ts';

test('fronts: measured within 1 point on at least 90% of photos and within 2 points on all', () => {
  const outcomes = run((s) => s.expect === 'measure' && s.face?.kind === 'front');
  assert.ok(outcomes.length >= 60);
  for (const o of outcomes) {
    assert.ok(o.result.ok, `${o.spec.id}: ${o.result.ok ? '' : o.result.reason}`);
    assert.ok(o.error !== null && o.error <= 2, `${o.spec.id}: off by ${o.error}`);
    if (o.error !== null && o.error <= 0.5) assert.ok(o.result.confidence >= 0.4, `${o.spec.id}: accurate reading but confidence ${o.result.confidence}`);
  }
  const within1 = outcomes.filter((o) => o.error !== null && o.error <= 1).length;
  assert.ok(within1 >= 0.9 * outcomes.length, `${within1}/${outcomes.length} within 1 point`);
});
