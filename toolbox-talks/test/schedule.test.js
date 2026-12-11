import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearSchedule, weekStart } from '../src/schedule.js';
import { TRADES } from '../src/talks.js';

for (const trade of Object.keys(TRADES)) {
  test(`52-week schedule for ${trade}`, () => {
    const s = yearSchedule(trade);
    assert.equal(s.length, 52);
    for (const w of s) assert.ok(w.talk.trades.includes(trade), `${w.talk.slug} not for ${trade}`);
    for (let i = 1; i < s.length; i++) assert.notEqual(s[i].talk.slug, s[i - 1].talk.slug, `repeat at week ${i + 1}`);
    // Heat talk only in warm months, cold talk only in cold months.
    for (const w of s) {
      if (w.talk.slug === 'heat-illness-prevention') assert.ok(w.week >= 18 && w.week <= 38, `heat in week ${w.week}`);
      if (w.talk.slug === 'cold-stress') assert.ok(w.week <= 9 || w.week >= 44, `cold in week ${w.week}`);
    }
    assert.ok(new Set(s.map((w) => w.talk.slug)).size >= 10, 'enough variety');
  });
}

test('week start dates are Mondays', () => {
  assert.equal(weekStart(2027, 1), '2027-01-04');
  assert.equal(new Date(weekStart(2027, 30) + 'T00:00:00Z').getUTCDay(), 1);
});
