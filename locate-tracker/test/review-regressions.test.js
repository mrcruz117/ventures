import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketStatus, computeDeadlines } from '../web/js/engine.js';
import { decodeTicket } from '../web/js/share.js';
import { mergeBackup } from '../web/js/backup.js';
import { buildIcs } from '../web/js/ics.js';
import { ymd } from '../web/js/dates.js';

// Bugs found by an independent review (2026-12-12). Each input is the one that reproduced it.

test('TN: ticket life follows the printed start (was: OK to dig on an expired ticket)', () => {
  const t = { state: 'TN', notifiedAt: '2026-11-09T09:00', printedStart: '2026-11-13T00:00', responses: [{ name: 'g', status: 'clear' }] };
  const s = ticketStatus(t, '2026-11-28T10:00');
  assert.equal(ymd(s.lastValidDay), '2026-11-27');
  assert.equal(s.code, 'expired');
  assert.equal(s.canDig, false);
});

test('life and start windows "from the start" count from the earliest start, not the cautious one', () => {
  // Veterans Day week: the cautious start skips Nov 11; the earliest possible start does not.
  assert.equal(ymd(computeDeadlines('TN', '2026-11-09T09:00').lastValidDay), '2026-11-27'); // earliest start Fri Nov 13 = day 1 of 15 (was Nov 30)
  const wi = computeDeadlines('WI', '2026-11-09T09:00');
  assert.ok(wi.startBy <= new Date(Date.UTC(2026, 10, 22)), ymd(wi.startBy));
});

test('inherited object keys are not accepted as states', () => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  assert.equal(decodeTicket(enc({ state: 'constructor', notifiedAt: '2026-12-01T08:00' })), null);
  const r = mergeBackup([], JSON.stringify({ tickets: [{ id: 'x', state: 'toString', notifiedAt: '2026-12-01' }] }));
  assert.equal(r.added, 0);
  assert.throws(() => computeDeadlines('constructor', '2026-12-01T08:00'), /unsupported state/);
});

test('a printed expiration time is honored', () => {
  const t = { state: 'CA', notifiedAt: '2026-11-20T08:00', printedExpires: '2026-12-12T06:00', responses: [{ name: 'g', status: 'clear' }] };
  assert.equal(ticketStatus(t, '2026-12-12T05:00').canDig, true);
  assert.equal(ticketStatus(t, '2026-12-12T10:00').code, 'expired');
});

test('semicolons are escaped in calendar files', () => {
  const ticket = { id: 'a', ticketNumber: '1', job: 'Smith; phase 2', state: 'CA', notifiedAt: '2026-03-02T10:00', responses: [] };
  const ics = buildIcs([{ ticket, status: ticketStatus(ticket, '2026-03-02T11:00') }]);
  assert.ok(ics.includes('Smith' + String.fromCharCode(92) + '; phase 2'), 'semicolon escaped');
});

test('tickets in split states keep their own time zone', async () => {
  const { ticketZone, ZONES } = await import('../web/js/states.js');
  const { encodeTicket } = await import('../web/js/share.js');
  assert.equal(ticketZone({ state: 'FL' }), 'America/New_York');
  assert.equal(ticketZone({ state: 'FL', tz: 'America/Chicago' }), 'America/Chicago');
  assert.equal(ticketZone({ state: 'FL', tz: 'Europe/Paris' }), 'America/New_York');
  assert.equal(ticketZone({ state: 'CA', tz: 'America/Chicago' }), 'America/Los_Angeles');
  for (const [code, zones] of Object.entries(ZONES)) {
    for (const [id] of zones) assert.doesNotThrow(() => new Intl.DateTimeFormat('en-US', { timeZone: id }), `${code} ${id}`);
  }
  const back = decodeTicket(encodeTicket({ state: 'TN', tz: 'America/New_York', notifiedAt: '2026-11-02T09:00', responses: [] }));
  assert.equal(back.tz, 'America/New_York');
  const bad = decodeTicket(encodeTicket({ state: 'TN', tz: 'Mars/Base', notifiedAt: '2026-11-02T09:00', responses: [] }));
  assert.equal(bad.tz, undefined);
});

test('a malformed backup ticket is skipped, not saved (was: list crashed on every load)', () => {
  for (const bad of [
    { id: 'x', state: 'TX', notifiedAt: 'x' },
    { id: 'y', state: 'TX', notifiedAt: '2026-03-02T10:00', responses: {} },
    { id: 'z', state: 'TX', notifiedAt: '2026-03-02T10:00', responses: [null] },
  ]) {
    const r = mergeBackup([], JSON.stringify({ tickets: [bad] }));
    for (const t of r.list) assert.doesNotThrow(() => ticketStatus(t, '2026-03-05T10:00'), JSON.stringify(bad));
  }
  const r = mergeBackup([], JSON.stringify({ tickets: [{ id: 'x', state: 'TX', notifiedAt: 'x' }] }));
  assert.equal(r.added, 0);
  assert.equal(r.skipped, 1);
  const ok = mergeBackup([], JSON.stringify({ tickets: [{ id: 'k', state: 'TX', notifiedAt: '2026-03-02T10:00', archived: 'done', responses: [{ name: 'gas', status: 'clear' }], evil: '<x>' }] }));
  assert.equal(ok.added, 1);
  assert.equal(ok.list[0].archived, 'done');
  assert.equal(ok.list[0].evil, undefined);
  assert.deepEqual(ok.list[0].responses, [{ name: 'gas', status: 'clear' }]);
});
