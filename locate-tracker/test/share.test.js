import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeTicket, decodeTicket } from '../web/js/share.js';

const t = {
  id: 'x1', state: 'TX', ticketNumber: '2612345678', job: 'Garcia fence — façade', address: '1200 Main St, Austin',
  notifiedAt: '2026-03-02T10:30', printedExpires: '2026-03-16', workStarted: false,
  responses: [{ name: 'Atmos Energy', status: 'marked' }, { name: 'AT&T', status: 'pending' }],
};

test('round trip keeps fields (including non-ASCII) and drops the local id', () => {
  const back = decodeTicket(encodeTicket(t));
  assert.equal(back.ticketNumber, '2612345678');
  assert.equal(back.job, 'Garcia fence — façade');
  assert.equal(back.printedExpires, '2026-03-16');
  assert.deepEqual(back.responses, t.responses);
  assert.equal(back.id, undefined);
  assert.match(encodeTicket(t), /^[A-Za-z0-9_-]+$/);
});

test('rejects junk and unknown states, sanitizes statuses and dates', () => {
  assert.equal(decodeTicket('!!!'), null);
  assert.equal(decodeTicket(''), null);
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  assert.equal(decodeTicket(enc({ state: 'ZZ', notifiedAt: '2026-03-02' })), null);
  assert.equal(decodeTicket(enc({ state: 'TX' })), null);
  const odd = decodeTicket(enc({ state: 'TX', notifiedAt: '2026-03-02', printedStart: '<script>', responses: [['Gas', 'hacked'], [5, 'clear'], 'x'] }));
  assert.equal(odd.printedStart, undefined);
  assert.deepEqual(odd.responses, [{ name: 'Gas', status: 'pending' }]);
});
