import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FAILURE_MESSAGES } from '../src/engine/centering.ts';
import { run } from './harness.ts';

const outcomes = run((s) => s.expect !== 'measure');

for (const reason of ['no-card', 'cropped', 'blurred', 'low-contrast'] as const) {
  test(`a ${reason} photo returns "${reason}" and no number`, () => {
    const mine = outcomes.filter((o) => o.spec.expect === reason);
    assert.ok(mine.length >= 4);
    for (const o of mine) {
      assert.equal(o.result.ok, false, `${o.spec.id} measured a number`);
      if (!o.result.ok) {
        assert.equal(o.result.reason, reason, o.spec.id);
        assert.equal(o.result.message, FAILURE_MESSAGES[reason]);
      }
    }
  });
}
