import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, vendorsFromCsv } from '../src/csv.js';

test('parseCsv handles quotes, commas, newlines, CRLF and BOM', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","he said ""hi"""\n"multi\nline",z\n'), [['a', 'b'], ['x, y', 'he said "hi"'], ['multi\nline', 'z']]);
});

test('vendorsFromCsv maps common header spellings and reports bad dates', () => {
  const { vendors, errors } = vendorsFromCsv('Subcontractor,E-mail,Expiration Date,Additional Insured\nAcme,a@b.co,13/45/2026,yes\nBeta,,6/1/27,no\n,x@y.z,,\n');
  assert.equal(vendors.length, 2);
  assert.equal(vendors[0].email, 'a@b.co');
  assert.equal(vendors[0].fields.gl_addl, true);
  assert.equal(vendors[0].fields.gl_exp, undefined);
  assert.equal(vendors[1].fields.gl_exp, '2027-06-01');
  assert.ok(errors.some(e => /not a date/.test(e)));
  assert.ok(errors.some(e => /Row 4: no vendor name/.test(e)));
});

test('language column: Spanish/Español/es map to es, anything else to en', () => {
  const { vendors } = vendorsFromCsv('Vendor,Language\nA,Spanish\nB,Español\nC,es\nD,English\nE,\n');
  assert.deepEqual(vendors.map(v => v.lang), ['es', 'es', 'es', 'en', 'en']);
});
