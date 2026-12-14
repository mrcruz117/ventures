import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDelimited } from '../src/engine/csv.ts';
import { dayOf, detectOrder, parseDay } from '../src/engine/dates.ts';
import { parseAmount } from '../src/engine/money.ts';
import { analyze } from '../src/engine/analyze.ts';
import { detectKind, emptyReports, readReport } from '../src/engine/reports.ts';
import { letter } from '../src/engine/letters.ts';
import { sampleReports } from '../src/engine/sample.ts';
import { scanFiles } from '../src/engine/index.ts';
import type { Claim, Day, Reports } from '../src/engine/types.ts';

const D = (y: number, m: number, d: number): Day => {
  const v = dayOf(y, m, d);
  if (v === null) throw new Error('bad date');
  return v;
};
const TODAY = D(2026, 12, 14);
const mdy = (day: Day): string => {
  const t = new Date(day * 86_400_000);
  return `${String(t.getUTCMonth() + 1).padStart(2, '0')}/${String(t.getUTCDate()).padStart(2, '0')}/${t.getUTCFullYear()}`;
};
const iso = (day: Day): string => new Date(day * 86_400_000).toISOString().slice(0, 10);

const LEDGER_HEAD = 'Date,FNSKU,ASIN,MSKU,Title,Event Type,Reference ID,Quantity,Fulfillment Center,Disposition,Reason,Country,Reconciled Quantity,Unreconciled Quantity';
const REIMB_HEAD = 'approval-date\treimbursement-id\tcase-id\tamazon-order-id\treason\tsku\tfnsku\tasin\tproduct-name\tcondition\tcurrency-unit\tamount-per-unit\tamount-total\tquantity-reimbursed-cash\tquantity-reimbursed-inventory\tquantity-reimbursed-total\toriginal-reimbursement-id\toriginal-reimbursement-type';
const RET_HEAD = 'return-date\torder-id\tsku\tasin\tfnsku\tproduct-name\tquantity\tfulfillment-center-id\tdetailed-disposition\treason\tstatus\tlicense-plate-number\tcustomer-comments';
const TX_HEAD = '"date/time","settlement id","type","order id","sku","description","quantity","marketplace","fulfillment","product sales","total"';
const RM_HEAD = 'request-date\torder-id\torder-type\torder-status\tlast-updated-date\tsku\tfnsku\tdisposition\trequested-quantity\tcancelled-quantity\tdisposed-quantity\tshipped-quantity\tin-process-quantity\tremoval-fee\tcurrency';

type LedgerRow = { day: Day; fnsku?: string; sku?: string; type?: string; qty: number; reason?: string; unrec?: number | ''; ref?: string; fc?: string };
const ledger = (rows: LedgerRow[]): string =>
  [LEDGER_HEAD, ...rows.map((r) => [mdy(r.day), r.fnsku ?? 'X001', 'B001', r.sku ?? 'SKU-1', 'Pour-over kettle', r.type ?? 'Adjustments', r.ref ?? '123', r.qty, r.fc ?? 'PHX7', 'SELLABLE', r.reason ?? '', 'US', '', r.unrec ?? ''].join(','))].join('\n');
const reimb = (rows: { day: Day; reason: string; qty: number; per?: number; fnsku?: string; order?: string }[]): string =>
  [REIMB_HEAD, ...rows.map((r) => [`${iso(r.day)}T08:00:00+00:00`, '1', '', r.order ?? '', r.reason, 'SKU-1', r.fnsku ?? 'X001', 'B001', 'Pour-over kettle', 'Sellable', 'USD', (r.per ?? 20).toFixed(2), ((r.per ?? 20) * r.qty).toFixed(2), r.qty, 0, r.qty, '', ''].join('\t'))].join('\n');
const returns = (rows: { day: Day; order: string; disp?: string; qty?: number }[]): string =>
  [RET_HEAD, ...rows.map((r) => [`${iso(r.day)}T10:00:00+00:00`, r.order, 'SKU-1', 'B001', 'X001', 'Pour-over kettle', r.qty ?? 1, 'ONT8', r.disp ?? 'SELLABLE', 'UNWANTED_ITEM', 'Unit returned to inventory', 'LPN1', ''].join('\t'))].join('\n');
const tx = (rows: { day: Day; order: string; qty?: number; type?: string; sales?: string }[]): string =>
  ['"Includes Amazon Marketplace transactions"', '"All amounts in USD, unless specified"', TX_HEAD,
    ...rows.map((r) => [`"${new Date(r.day * 86_400_000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} 3:12:44 PM PST"`, '"1"', `"${r.type ?? 'Refund'}"`, `"${r.order}"`, '"SKU-1"', '"Pour-over kettle"', `"${r.qty ?? 1}"`, '"amazon.com"', '"Amazon"', `"${r.sales ?? '-50.00'}"`, '"-47.90"'].join(','))].join('\n');

function run(files: Record<string, string>, today = TODAY): ReturnType<typeof analyze> {
  const R: Reports = emptyReports();
  for (const [name, text] of Object.entries(files)) readReport(name, text, R);
  return analyze(R, today);
}
const all = (s: ReturnType<typeof analyze>): Claim[] => [...s.open, ...s.early, ...s.expired];

test('csv: quotes, embedded commas and newlines, BOM, CRLF, preamble', () => {
  const text = '﻿"note line"\r\n"a","b","c"\r\n"1,5","line\r\nbreak","x""y"\r\n\r\n2,3,4\r\n';
  const t = parseDelimited(text, (k) => k.includes('a') && k.includes('c'));
  assert.ok(t);
  assert.deepEqual(t.keys, ['a', 'b', 'c']);
  assert.deepEqual(t.rows, [['1,5', 'line\nbreak', 'x"y'], ['2', '3', '4']]);
});

test('csv: semicolon and tab delimiters', () => {
  assert.deepEqual(parseDelimited('a;b\n1;2', (k) => k.includes('a'))?.rows, [['1', '2']]);
  assert.deepEqual(parseDelimited('a\tb\n1,5\t2', (k) => k.includes('a'))?.rows, [['1,5', '2']]);
});

test('dates: formats Amazon uses across marketplaces', () => {
  const oct1 = D(2026, 10, 1);
  assert.equal(parseDay('2026-10-01T08:14:22+00:00'), oct1);
  assert.equal(parseDay('10/01/2026'), oct1);
  assert.equal(parseDay('01/10/2026', 'dmy'), oct1);
  assert.equal(parseDay('Oct 1, 2026 3:12:44 PM PDT'), oct1);
  assert.equal(parseDay('1 Oct 2026 01:23:45 UTC'), oct1);
  assert.equal(parseDay('01.10.2026 01:23:45 UTC', 'dmy'), oct1);
  assert.equal(parseDay('1. Okt. 2026'), oct1);
  assert.equal(parseDay('1 oct. 2026'), oct1);
  assert.equal(parseDay('1 déc. 2026'), D(2026, 12, 1));
  assert.equal(parseDay('1 mar 2026'), D(2026, 3, 1));
  assert.equal(parseDay('02/30/2026'), null);
  assert.equal(parseDay(''), null);
});

test('dates: column order is detected from the data', () => {
  assert.equal(detectOrder(['10/01/2026', '10/25/2026']), 'mdy');
  assert.equal(detectOrder(['01/10/2026', '25/10/2026']), 'dmy');
  assert.equal(detectOrder(['01.10.2026']), 'dmy');
  assert.equal(detectOrder(['01/02/2026']), 'mdy');
});

test('amounts: US, EU and accounting formats', () => {
  assert.equal(parseAmount('$1,234.56'), 1234.56);
  assert.equal(parseAmount('1.234,56 €'), 1234.56);
  assert.equal(parseAmount('-12,50'), -12.5);
  assert.equal(parseAmount('(12.50)'), -12.5);
  assert.equal(parseAmount('£7.90'), 7.9);
  assert.equal(parseAmount('1,234'), 1234);
  assert.equal(parseAmount(''), 0);
});

test('report detection: every report type and a German transaction report', () => {
  const keys = (h: string, d = ','): string[] => h.split(d).map((x) => x.toLowerCase().replace(/[^a-z0-9]/g, ''));
  assert.equal(detectKind(keys(LEDGER_HEAD)), 'ledger');
  assert.equal(detectKind(keys(REIMB_HEAD, '\t')), 'reimbursements');
  assert.equal(detectKind(keys(RET_HEAD, '\t')), 'returns');
  assert.equal(detectKind(keys(TX_HEAD)), 'transactions');
  assert.equal(detectKind(keys(RM_HEAD, '\t')), 'removals');
  assert.equal(detectKind(keys('Shipment ID,Merchant SKU,FNSKU,Units expected,Units received')), 'inbound');
  assert.equal(detectKind(keys('name,email,phone')), null);
  const R = emptyReports();
  const de = '"Datum/Uhrzeit";"Abrechnungsnummer";"Typ";"Bestellnummer";"SKU";"Beschreibung";"Menge";"Umsätze";"Gesamt"\n"01.10.2026 01:23:45 UTC";"1";"Erstattung";"302-1234567-1234567";"SKU-1";"Kessel";"1";"-49,90";"-47,10"\n"02.10.2026 01:23:45 UTC";"1";"Bestellung";"302-1";"SKU-1";"Kessel";"1";"49,90";"40,00"';
  const p = readReport('de.csv', de, R);
  assert.equal(p.kind, 'transactions');
  assert.equal(R.refunds.length, 1);
  assert.equal(R.refunds[0]?.day, D(2026, 10, 1));
  assert.equal(R.refunds[0]?.productAmount, 49.9);
});

test('ledger: SP-API style lowercase headers and day-first dates', () => {
  const R = emptyReports();
  const text = 'date\tfnsku\tasin\tmsku\ttitle\tevent_type\treference_id\tquantity\tfulfillment_center\tdisposition\treason\tcountry\n25/10/2026\tX9\tB9\tS9\tMug\tAdjustments\t1\t-2\tLTN1\tSELLABLE\tM\tGB';
  readReport('uk.txt', text, R);
  assert.equal(R.ledger[0]?.day, D(2026, 10, 25));
  assert.equal(R.ledger[0]?.eventType, 'adjustments');
});

test('lost: found units and lost reimbursements offset first in, first out', () => {
  const s = run({
    l: ledger([
      { day: TODAY - 40, qty: -5, reason: 'M', ref: 'a' },
      { day: TODAY - 30, qty: -3, reason: 'M', ref: 'b' },
      { day: TODAY - 20, qty: 2, reason: 'F' },
    ]),
    r: reimb([{ day: TODAY - 10, reason: 'Lost_Warehouse', qty: 1 }]),
  });
  const lost = all(s).filter((c) => c.kind === 'lost');
  assert.deepEqual(lost.map((c) => [c.ref, c.units]), [['a', 2], ['b', 3]]);
  assert.equal(lost[0]?.value, 40);
});

test('lost: Amazon’s unreconciled quantity wins when the column is filled', () => {
  const s = run({ l: ledger([{ day: TODAY - 20, qty: -6, reason: 'M', unrec: 2 }, { day: TODAY - 25, qty: -4, reason: 'M', unrec: 0 }]) });
  assert.deepEqual(all(s).map((c) => c.units), [2]);
});

test('lost: 60-day window is inclusive and a fresh loss waits a week', () => {
  const s = run({ l: ledger([
    { day: TODAY - 60, qty: -1, reason: 'M', ref: 'edge' },
    { day: TODAY - 61, qty: -1, reason: 'M', ref: 'gone' },
    { day: TODAY - 3, qty: -1, reason: '5', ref: 'fresh' },
  ]) });
  assert.deepEqual(s.open.map((c) => [c.ref, c.daysLeft]), [['edge', 0]]);
  assert.deepEqual(s.expired.map((c) => c.ref), ['gone']);
  assert.deepEqual(s.early.map((c) => c.ref), ['fresh']);
});

test('damaged: only warehouse damage codes count, and damaged reimbursements offset', () => {
  const s = run({
    l: ledger([
      { day: TODAY - 10, qty: -3, reason: 'E' },
      { day: TODAY - 11, qty: -2, reason: '6' },
      { day: TODAY - 12, qty: -4, reason: 'H' },
      { day: TODAY - 13, qty: -4, reason: 'Q' },
    ]),
    r: reimb([{ day: TODAY - 5, reason: 'Damaged_Warehouse', qty: 2 }]),
  });
  assert.deepEqual(all(s).filter((c) => c.kind === 'damaged').map((c) => c.units), [3]);
});

test('refunds: the 45 to 105 day window, returns, partial returns, and reimbursed orders', () => {
  const s = run({
    t: tx([
      { day: TODAY - 44, order: 'early' },
      { day: TODAY - 45, order: 'opens' },
      { day: TODAY - 105, order: 'last' },
      { day: TODAY - 106, order: 'gone' },
      { day: TODAY - 60, order: 'back' },
      { day: TODAY - 60, order: 'half', qty: 3 },
      { day: TODAY - 60, order: 'paid' },
      { day: TODAY - 60, order: 'sale', type: 'Order' },
    ]),
    r: returns([{ day: TODAY - 50, order: 'back' }, { day: TODAY - 50, order: 'half' }]),
    m: reimb([{ day: TODAY - 1, reason: 'CustomerReturn', qty: 1, order: 'paid' }]),
  });
  assert.deepEqual(s.early.map((c) => c.orderId), ['early']);
  assert.deepEqual(s.open.map((c) => [c.orderId, c.units]).sort(), [['half', 2], ['last', 1], ['opens', 1]]);
  assert.deepEqual(s.expired.map((c) => c.orderId), ['gone']);
  const opens = s.open.find((c) => c.orderId === 'opens');
  assert.equal(opens?.estimated, false);
  assert.equal(opens?.unitValue, 20);
});

test('refunds: nothing is claimed without return data to check against', () => {
  const s = run({ t: tx([{ day: TODAY - 60, order: 'x' }]) });
  assert.equal(all(s).length, 0);
});

test('carrier-damaged returns are claimed unless already reimbursed', () => {
  const s = run({
    r: returns([{ day: TODAY - 10, order: 'c1', disp: 'CARRIER_DAMAGED' }, { day: TODAY - 10, order: 'c2', disp: 'CARRIER_DAMAGED' }, { day: TODAY - 10, order: 'c3', disp: 'CUSTOMER_DAMAGED' }]),
    m: reimb([{ day: TODAY - 1, reason: 'CustomerReturn', qty: 1, order: 'c2' }]),
  });
  assert.deepEqual(all(s).map((c) => [c.kind, c.orderId]), [['carrier', 'c1']]);
});

test('removals: completed orders with units unaccounted for', () => {
  const rm = [RM_HEAD,
    [`${iso(TODAY - 40)}T00:00:00Z`, 'R1', 'Return', 'Completed', '', 'SKU-1', 'X001', 'Unsellable', 10, 1, 2, 5, 0, '1', 'USD'].join('\t'),
    [`${iso(TODAY - 40)}T00:00:00Z`, 'R2', 'Return', 'Pending', '', 'SKU-1', 'X001', 'Unsellable', 10, 0, 0, 0, 10, '1', 'USD'].join('\t'),
    [`${iso(TODAY - 40)}T00:00:00Z`, 'R3', 'Return', 'Completed', '', 'SKU-1', 'X001', 'Unsellable', 4, 0, 0, 2, 0, '1', 'USD'].join('\t'),
    [`${iso(TODAY - 5)}T00:00:00Z`, 'R4', 'Return', 'Completed', '', 'SKU-1', 'X001', 'Unsellable', 4, 0, 0, 2, 0, '1', 'USD'].join('\t'),
  ].join('\n');
  const s = run({ rm, m: reimb([{ day: TODAY - 1, reason: 'Removal_Order_Lost', qty: 2, order: 'R3' }]) });
  assert.deepEqual(s.open.map((c) => [c.orderId, c.units, c.daysLeft]), [['R1', 2, 95]]);
  assert.deepEqual(s.early.map((c) => c.orderId), ['R4']);
});

test('inbound: shortfalls use ledger receipts, wait 30 days, and net Lost_Inbound pay', () => {
  const inb = 'Shipment ID,Merchant SKU,FNSKU,Title,Units expected,Units received\nFBA1,SKU-1,X001,Kettle,100,0\nFBA2,SKU-1,X001,Kettle,50,50\nFBA3,SKU-1,X001,Kettle,10,0';
  const s = run({
    inb,
    l: ledger([
      { day: TODAY - 90, type: 'Receipts', qty: 90, ref: 'FBA1' },
      { day: TODAY - 80, type: 'Receipts', qty: 4, ref: 'FBA1' },
      { day: TODAY - 10, type: 'Receipts', qty: 8, ref: 'FBA3' },
    ]),
    r: reimb([{ day: TODAY - 2, reason: 'Lost_Inbound', qty: 1 }]),
  });
  const one = s.open.find((c) => c.shipmentId === 'FBA1');
  assert.equal(one?.units, 5);
  assert.equal(one?.closes, TODAY - 90 + 270);
  assert.deepEqual(s.early.map((c) => [c.shipmentId, c.units]), [['FBA3', 2]]);
  assert.equal(all(s).some((c) => c.shipmentId === 'FBA2'), false);
});

test('unit value: recent reimbursements, then 40% of refunded price, then the store median', () => {
  const s = run({
    l: ledger([{ day: TODAY - 12, qty: -1, reason: 'M', fnsku: 'X001' }, { day: TODAY - 12, qty: -1, reason: 'M', fnsku: 'X777', sku: 'SKU-7' }, { day: TODAY - 12, qty: -1, reason: 'M', fnsku: 'X888', sku: 'SKU-8' }]),
    r: reimb([{ day: TODAY - 100, reason: 'CustomerServiceIssue', qty: 1, per: 10, order: 'o1' }, { day: TODAY - 50, reason: 'CustomerServiceIssue', qty: 1, per: 14, order: 'o2' }]),
    t: [TX_HEAD.replace('"sku"', '"sku"'), `"Oct 1, 2026 1:00:00 PM PST","1","Refund","o9","SKU-8","Mug","2","amazon.com","Amazon","-60.00","-55.00"`].join('\n'),
  });
  const priced = s.open.find((c) => c.fnsku === 'X888');
  assert.equal(priced?.unitValue, 12);
  assert.equal(priced?.estimated, true);
  const known = s.open.find((c) => c.fnsku === 'X001');
  const other = s.open.find((c) => c.fnsku === 'X777');
  assert.equal(known?.unitValue, 12);
  assert.equal(known?.estimated, false);
  assert.equal(other?.estimated, true);
  assert.equal(other?.unitValue, 12);
});

test('sample store: every report is recognised and every claim gets a clean letter', () => {
  const r = scanFiles(sampleReports(TODAY), TODAY);
  assert.equal(r.have.size, 6);
  assert.ok(r.files.every((f) => f.kind !== null));
  const kinds = new Set(r.scan.open.map((c) => c.kind));
  assert.deepEqual([...kinds].sort(), ['carrier', 'damaged', 'inbound', 'lost', 'refund', 'removal']);
  assert.ok(r.scan.totals.open > 1000);
  for (const c of [...r.scan.open, ...r.scan.expired]) {
    const t = letter(c, TODAY);
    assert.doesNotMatch(t, /undefined|NaN|null/);
    assert.ok(t.includes(c.name));
    if (c.orderId) assert.ok(t.includes(c.orderId));
    if (c.shipmentId) assert.ok(t.includes(c.shipmentId));
  }
  const ids = new Set([...r.scan.open, ...r.scan.early, ...r.scan.expired].map((c) => c.id));
  assert.equal(ids.size, r.scan.open.length + r.scan.early.length + r.scan.expired.length);
});
