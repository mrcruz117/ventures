import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketStatus } from '../web/js/engine.js';
import { STATES } from '../web/js/states.js';

// A crew with a long history should still get an instant list. Budget is generous for CI noise;
// phones are slower than this machine, which is why it matters.
test('1000 tickets compute their status in well under a second', () => {
  const codes = Object.keys(STATES);
  const tickets = Array.from({ length: 1000 }, (_, i) => ({ state: codes[i % codes.length], notifiedAt: `2026-0${1 + (i % 9)}-1${i % 9}T10:00`, responses: [{ name: 'g', status: 'clear' }] }));
  ticketStatus(tickets[0], '2026-06-01T10:00');
  const t0 = performance.now();
  for (const t of tickets) ticketStatus(t, '2026-06-01T10:00');
  const ms = performance.now() - t0;
  assert.ok(ms < 300, `${ms.toFixed(0)} ms`);
});
