import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeBackup } from '../web/js/backup.js';

const a = { id: 'a', state: 'TX', notifiedAt: '2026-03-02T10:00', job: 'old' };
const b = { id: 'b', state: 'CA', notifiedAt: '2026-03-03T10:00' };

test('merge adds new tickets and updates matching ids', () => {
  const file = JSON.stringify({ app: 'locate-tracker', version: 1, tickets: [{ ...a, job: 'new' }, b] });
  const r = mergeBackup([a], file);
  assert.equal(r.added, 1);
  assert.equal(r.list.length, 2);
  assert.equal(r.list.find((t) => t.id === 'a').job, 'new');
});

test('rejects non-backups and skips invalid tickets', () => {
  assert.equal(mergeBackup([a], 'not json').error, 'Not a backup file.');
  assert.equal(mergeBackup([a], '{"x":1}').error, 'Not a backup file.');
  const r = mergeBackup([], JSON.stringify({ tickets: [{ id: 'z', state: 'ZZ', notifiedAt: 'x' }, null, b] }));
  assert.equal(r.added, 1);
});
