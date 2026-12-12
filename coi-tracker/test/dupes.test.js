import test from 'node:test';
import assert from 'node:assert/strict';
import { normName, findDuplicates } from '../web/js/dupes.js';

test('normName strips punctuation and company suffixes', () => {
  assert.equal(normName('ACME Electric, LLC'), 'acme electric');
  assert.equal(normName('Acme Electric Inc.'), 'acme electric');
  assert.equal(normName('Smith & Sons Co'), 'smith and sons');
  assert.notEqual(normName('Acme Electric'), normName('Acme Plumbing'));
});

test('findDuplicates pairs by name or email, keeps the vendor with a certificate', () => {
  const vs = [
    { id: 1, name: 'Acme Electric', email: '' },
    { id: 2, name: 'ACME Electric LLC', email: 'a@acme.co', cert: {} },
    { id: 3, name: 'Totally Different', email: 'A@acme.co' },
    { id: 4, name: 'Delta', email: 'office@example.com' },
    { id: 5, name: 'Gamma', email: 'office@example.com' },
  ];
  const p = findDuplicates(vs).map(x => [x.keep.id, x.drop.id, x.reason]);
  assert.deepEqual(p, [[2, 1, 'same name'], [2, 3, 'same email']]);
});
