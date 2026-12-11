import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverage } from '../src/coverage.js';

const today = new Date('2026-12-11T15:00:00Z'); // Friday
const crews = [{ id: null, name: 'Owner' }, { id: 7, name: 'Luis' }];

test('weekly cells, days since, and status per crew', () => {
  const meetings = [
    { meeting_date: '2026-12-07', foreman_id: null }, // this week (Mon)
    { meeting_date: '2026-11-30', foreman_id: null },
    { meeting_date: '2026-11-20', foreman_id: 7 },
    { meeting_date: '2026-12-25', foreman_id: 7 }, // future, ignored
  ];
  const [owner, luis] = coverage(meetings, crews, { today });
  assert.equal(owner.cells.length, 8);
  assert.equal(owner.cells.at(-1).week, '2026-12-07');
  assert.equal(owner.cells.at(-1).count, 1);
  assert.equal(owner.covered, 2);
  assert.equal(owner.daysSince, 4);
  assert.equal(owner.status, 'ok');
  assert.equal(luis.daysSince, 21);
  assert.equal(luis.status, 'late');
  assert.equal(luis.last, '2026-11-20');
});

test('crew with no meetings', () => {
  const [, luis] = coverage([], crews, { today });
  assert.equal(luis.status, 'none');
  assert.equal(luis.covered, 0);
});

test('due between 8 and 14 days', () => {
  const [o] = coverage([{ meeting_date: '2026-12-01', foreman_id: null }], crews, { today });
  assert.equal(o.status, 'due');
});
