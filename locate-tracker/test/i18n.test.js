import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translator, statusText, fmtDateEs } from '../web/js/i18n.js';
import { ticketStatus } from '../web/js/engine.js';

test('spanish status labels cover every status code', () => {
  const codes = ['expired', 'startwindow', 'unknown', 'waiting', 'conflict', 'check', 'pending', 'noexpiry', 'renew', 'clear'];
  for (const code of codes) {
    const es = statusText({ code, label: 'EN', pending: 2 }, 'es');
    assert.notEqual(es, 'EN', code);
  }
  assert.equal(statusText({ code: 'pending', pending: 1, label: 'x' }, 'es'), '1 respuesta pendiente');
  assert.equal(statusText({ code: 'clear', label: 'All clear to dig' }, 'en'), 'All clear to dig');
});

test('translator falls back to English and formats dates', () => {
  const x = translator('es');
  assert.equal(x('Dig from'), 'Excavar desde');
  assert.equal(x('Something new'), 'Something new');
  assert.equal(translator('en')('Dig from'), 'Dig from');
  assert.equal(fmtDateEs(new Date(Date.UTC(2026, 2, 5))), 'jue 5 mar 2026');
});

test('every end-date label has a spanish translation', () => {
  const x = translator('es');
  for (const l of ['Last valid day', 'Start digging by', 'Expires', 'No fixed expiry', 'Enter from ticket', 'Pending', 'Marked', 'Clear', 'Problem']) {
    assert.notEqual(x(l), l, l);
  }
  assert.ok(ticketStatus);
});
