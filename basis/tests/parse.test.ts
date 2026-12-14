import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as P from '../app/parse.ts';
const fx = (f: string): string => fs.readFileSync(path.join(import.meta.dirname, 'fixtures', f), 'utf8');

test('sample notice PDF text: header, summary and all five lines', () => {
  const r = P.parseNotice(fx('sample-notice.txt'));
  assert.equal(r.kind, 'CP2000'); assert.equal(r.year, 2024);
  assert.equal(r.noticeDate, '2026-11-30'); assert.equal(r.dueDate, '2026-12-30'); assert.equal(r.ssnLast4, '4471');
  assert.deepEqual(r.proposed, { tax: 11528, penalty: 2306, interest: 1719.66, total: 15553.66 });
  assert.equal(r.status, 'single'); assert.equal(r.name, 'Jordan Reyes');
  assert.deepEqual(r.returnFigures, { agi: 72040, ti: 57440, tax: 7651 });
  assert.deepEqual(r.items.map(i => [i.form, i.payer, i.amount, i.term]), [
    ['B', 'HARBOR BROKERAGE LLC', 38250, 'long'], ['K', 'PAYLINK PAYMENTS INC', 9840, ''],
    ['B', 'HARBOR BROKERAGE LLC', 6480, 'short'], ['NEC', 'LAKESIDE DESIGN CO', 4200, ''], ['INT', 'NORTH SHORE SAVINGS BANK', 418, '']]);
});

test('different layout: one-line rows, W-2 withholding, early 1099-R, qualified dividends, SSA-1099', () => {
  const r = P.parseNotice(fx('variant-notice.txt'));
  assert.equal(r.year, 2023); assert.equal(r.noticeDate, '2026-03-03'); assert.equal(r.dueDate, '2026-04-02'); assert.equal(r.ssnLast4, '0912');
  assert.equal(r.proposed.total, 6402); assert.equal(r.proposed.tax, 5880); assert.equal(r.proposed.interest, 522);
  const by = Object.fromEntries(r.items.map(i => [i.form, i]));
  assert.equal(by.W2.amount, 12300); assert.equal(by.W2.withheld, 1107); assert.equal(by.W2.payer, 'ACME LOGISTICS INC');
  assert.equal(by.R.amount, 8000); assert.equal(by.R.early, true);
  assert.equal(by.DIV.amount, 1250); assert.equal(by.DIV.qualified, 1100);
  assert.equal(by.SSA.amount, 14400);
  assert.equal(r.items.length, 4);
});

test('pdf.js text items are rebuilt into lines in reading order', () => {
  const items = [
    { str: '$38,250.00', transform: [1, 0, 0, 1, 500, 600], width: 50 },
    { str: 'Gross proceeds', transform: [1, 0, 0, 1, 70, 600.5], width: 70 },
    { str: 'Form 1099-B', transform: [1, 0, 0, 1, 54, 620], width: 60 },
    { str: 'HARBOR BROKERAGE LLC', transform: [1, 0, 0, 1, 130, 620], width: 120 },
  ];
  const t = P.linesFromPdfItems(items);
  assert.equal(t.split('\n')[0], 'Form 1099-B   HARBOR BROKERAGE LLC');
  assert.match(t.split('\n')[1], /^Gross proceeds\s+\$38,250\.00$/);
});

test('vision JSON is cleaned and typed', () => {
  const r = P.fromVisionJSON({ year: '2024', ssnLast4: 'XXX-XX-4471', proposed: { tax: '11528', total: null }, items: [{ form: '1099-B', payer: 'Harbor', amount: '38250', term: 'long' }, { form: 'bogus', amount: 1 }, { form: 'W-2', payer: 'Acme', amount: 100, withheld: 10 }] });
  assert.equal(r.year, 2024); assert.equal(r.ssnLast4, '4471'); assert.deepEqual(r.proposed, { tax: 11528 });
  assert.deepEqual(r.items.map(i => i.form), ['B', 'W2']); assert.equal(r.items[1].withheld, 10);
});
