import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTicket, parseLooseDate } from '../web/js/parse.js';
import { buildIcs } from '../web/js/ics.js';
import { ticketStatus } from '../web/js/engine.js';

// These samples are made up to resemble common ticket email layouts. They are not real
// tickets and not any center's exact format.
const SAMPLE_A = `TEXAS811 LOCATE REQUEST
Ticket Number: 2612345678
Taken Date: 03/02/2026 10:30 AM
Work to Begin: 03/04/2026 10:30 AM
Expiration Date: 03/16/2026
Address: 1200 Main St
City: Austin
Members Notified:
ATMOS  Atmos Energy
ATT01  AT&T Texas
COA    City of Austin Water

Remarks: mark entire front yard`;

const SAMPLE_B = `Ticket #: A260610123-00A
Created On: Jan 5, 2026 2:15 pm
Legal Start: Jan 8, 2026 7:00 am
Dig site address: 55 Oak Ave, Fresno
USA North 811`;

test('parseLooseDate formats', () => {
  assert.equal(parseLooseDate('03/02/2026 10:30 AM'), '2026-03-02T10:30');
  assert.equal(parseLooseDate('3/2/26'), '2026-03-02');
  assert.equal(parseLooseDate('Jan 5, 2026 2:15 pm'), '2026-01-05T14:15');
  assert.equal(parseLooseDate('2026-12-24 12:05am'), '2026-12-24T00:05');
  assert.equal(parseLooseDate('September 9, 2026'), '2026-09-09');
  assert.equal(parseLooseDate('whenever'), null);
});

test('parse sample A', () => {
  const p = parseTicket(SAMPLE_A);
  assert.equal(p.ticketNumber, '2612345678');
  assert.equal(p.state, 'TX');
  assert.equal(p.notifiedAt, '2026-03-02T10:30');
  assert.equal(p.printedStart, '2026-03-04T10:30');
  assert.equal(p.printedExpires, '2026-03-16');
  assert.equal(p.address, '1200 Main St, Austin');
  assert.equal(p.responses.length, 3);
  assert.match(p.responses[1].name, /AT&T/);
});

test('parse sample B', () => {
  const p = parseTicket(SAMPLE_B);
  assert.equal(p.ticketNumber, 'A260610123-00A');
  assert.equal(p.state, 'CA');
  assert.equal(p.notifiedAt, '2026-01-05T14:15');
  assert.equal(p.printedStart, '2026-01-08T07:00');
  assert.equal(p.address, '55 Oak Ave, Fresno');
});

test('parse garbage returns nothing invented', () => {
  assert.deepEqual(parseTicket('hello there, call me tomorrow'), {});
  assert.deepEqual(parseTicket(''), {});
});

test('ics has events and alarms', () => {
  const ticket = { id: 'abc', ticketNumber: '123', job: 'Smith fence', state: 'CA', notifiedAt: '2026-03-02T15:00', responses: [] };
  const ics = buildIcs([{ ticket, status: ticketStatus(ticket, '2026-03-02T16:00') }], new Date('2026-03-02T00:00:00Z'));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.match(ics, /DTSTART;VALUE=DATE:20260305/);
  assert.match(ics, /DTSTART;VALUE=DATE:20260329/);
  assert.match(ics, /TRIGGER:-P1DT17H/);
  assert.match(ics, /SUMMARY:811 renew: 123 - Smith fence/);
  for (const line of ics.split('\r\n')) assert.ok(line.length <= 75, line);
});

test('ics includes the start-by deadline for start-window states, until work starts', () => {
  const ticket = { id: 'oh1', ticketNumber: '9', state: 'OH', notifiedAt: '2026-03-02T10:00', responses: [] };
  const ics = buildIcs([{ ticket, status: ticketStatus(ticket, '2026-03-02T11:00') }], new Date('2026-03-02T00:00:00Z'));
  assert.match(ics, /SUMMARY:811 start digging by: 9/);
  assert.match(ics, /DTSTART;VALUE=DATE:20260317/);
  const started = { ...ticket, workStarted: true };
  const ics2 = buildIcs([{ ticket: started, status: ticketStatus(started, '2026-03-02T11:00') }], new Date('2026-03-02T00:00:00Z'));
  assert.doesNotMatch(ics2, /start digging by/);
});

test('paste keeps an expiration time when the ticket shows one', () => {
  const p = parseTicket('Ticket Number: 2612345678\nExpiration Date: 03/16/2026 06:00 AM\nTexas811');
  assert.equal(p.printedExpires, '2026-03-16T06:00');
});
