import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../app/engine.ts';
import TT from './fixtures/taxtable2024.json' with { type: 'json' };
import EIC from './fixtures/eic2024.json' with { type: 'json' };

const ttLookup = (ti: number, col: number): number => { const v = TT.find(r => ti >= (r[0] ?? 0) && ti < (r[1] ?? 0))?.[col]; if (v === undefined) throw new Error(`no tax table row for ${ti}`); return v; };

test('2024 Tax Table: every row, every filing status (IRS 1040 instructions pp. 64-75)', () => {
  const cols = { single: 2, mfj: 3, mfs: 4, hoh: 5, qss: 3 };
  let checked = 0;
  for (const row of TT) for (const [st, c] of Object.entries(cols) as [E.Status, number][]) {
    for (const ti of [row[0], row[1] - 1]) {
      assert.equal(E.taxTT(ti, st), row[c], `${st} ${ti}`);
      checked++;
    }
  }
  assert.ok(checked > 20000);
});

test('Tax Computation Worksheet sections A-D, $100,000 and up', () => {
  const cases: [E.Status, number, number, number][] = [
    ['single', 150000, .24, 6957.5], ['single', 200000, .32, 22313.5], ['single', 700000, .37, 41812.25],
    ['mfj', 250000, .24, 13915], ['mfj', 450000, .32, 44627], ['mfj', 800000, .37, 73874.5],
    ['mfs', 300000, .35, 29625.25], ['mfs', 400000, .37, 36937.25],
    ['hoh', 100400, .22, 6641], ['hoh', 150000, .24, 8651], ['hoh', 620000, .37, 43505],
  ];
  for (const [st, ti, r, sub] of cases) assert.equal(E.taxTT(ti, st), Math.round(ti * r - sub), `${st} ${ti}`);
});

test('2024 EIC Table: every printed row, 0-3 children, single and joint (Pub 596)', () => {
  let checked = 0;
  for (const row of EIC) {
    const [lo, hi] = row;
    for (const x of [lo, hi - 1]) for (let k = 0; k < 4; k++) {
      assert.equal(E.eicAt(x, k, 'single'), row[2 + k], `single k${k} ${x}`);
      assert.equal(E.eicAt(x, k, 'mfj'), row[6 + k], `mfj k${k} ${x}`);
      checked += 2;
    }
  }
  assert.ok(checked > 10000);
});

test('Pub 596 Example 2, Cameron and Jordan Grey: EIC $6,131', () => {
  const c = E.computeReturn({ status: 'mfj', wages: 33030, taxableInt: 525, claimEIC: true, eicKids: 2, ctcKids: 2 });
  assert.equal(c.lines.agi, 33555);
  assert.equal(c.lines.eic, 6131);
});

test('Pub 596 Example 1, Jamie Smith: no EIC above $18,591', () => {
  const c = E.computeReturn({ status: 'single', wages: 17000, pensionTaxable: 7400, ssBenefits: 7000, claimEIC: true, eicKids: 0, age65: 0 });
  assert.equal(c.lines.eic, 0);
});

test('Pub 915 filled-in Worksheet 1, Examples 1-4', () => {
  assert.equal(E.ssTaxable({ benefits: 5980, otherIncome: 28990, status: 'single' }), 2990);
  assert.equal(E.ssTaxable({ benefits: 5600, otherIncome: 29750, adjustments: 1000, status: 'mfj' }), 0);
  assert.equal(E.ssTaxable({ benefits: 10000, otherIncome: 40500, status: 'mfj' }), 6275);
  assert.equal(E.ssTaxable({ benefits: 4000, otherIncome: 8000, status: 'mfs' }), 3400);
});

test('Pub 915 Example 1 through the full return: line 6b $2,990', () => {
  const c = E.computeReturn({ status: 'single', pensionTaxable: 18600, wages: 9400, taxableInt: 990, ssBenefits: 5980 });
  assert.equal(c.lines.ssTaxable, 2990);
  assert.equal(c.lines.agi, 31980);
});

test('Form 8959 instructions, Examples 1-5 and Kathleen and Liam', () => {
  assert.equal(E.addlMedicare({ medWages: 0, seEarnings: 130000, status: 'single' }), 0);
  assert.equal(E.addlMedicare({ medWages: 0, seEarnings: 220000, status: 'single' }), 180);
  assert.equal(E.addlMedicare({ medWages: 130000, seEarnings: 145000, status: 'single' }), 675);
  assert.equal(E.addlMedicare({ medWages: 200000, seEarnings: 150000, status: 'mfs' }), 2025);
  assert.equal(E.addlMedicare({ medWages: 325000, seEarnings: 0, status: 'mfj' }), 675);
  assert.equal(E.addlMedicare({ medWages: 130000, seEarnings: 140000, status: 'mfj' }), 180);
});

test('Form 8960: 3.8% of the smaller of NII or MAGI over threshold', () => {
  assert.equal(E.niit({ nii: 80000, magi: 260000, status: 'single' }), 2280);
  assert.equal(E.niit({ nii: 30000, magi: 400000, status: 'mfj' }), 1140);
  assert.equal(E.niit({ nii: 30000, magi: 240000, status: 'mfj' }), 0);
  assert.equal(E.niit({ nii: 50000, magi: 150000, status: 'mfs' }), 950);
});

test('Schedule SE: 92.35%, wage base, half deduction', () => {
  assert.deepEqual(E.seTax({ net: 50000, ssWages: 0 }), { earnings: 46175, tax: 7065, half: 3533 });
  assert.equal(E.seTax({ net: 50000, ssWages: 160000 }).tax, 1066 + 1339);
  assert.equal(E.seTax({ net: 420, ssWages: 0 }).tax, 0);
});

test('QDCG worksheet, worked by hand with Tax Table values', () => {
  const a = 1800 + ttLookup(48000, 2);
  assert.equal(E.qdcg({ ti: 60000, qualDiv: 2000, l3: 10000, status: 'single' }), Math.round(Math.min(a, ttLookup(60000, 2))));
  const b = 5950 * .15 + ttLookup(60000, 3);
  assert.equal(E.qdcg({ ti: 100000, qualDiv: 0, l3: 40000, status: 'mfj' }), Math.round(Math.min(b, 100000 * .22 - 9894)));
  const hi = 600000 - 0;
  const c = (518900 - 100000) * .15 + (hi - 518900) * .2 + E.taxTT(100000, 'single');
  assert.equal(E.qdcg({ ti: 600000, qualDiv: 0, l3: 500000, status: 'single' }), Math.round(c));
});

test('Schedule 8812: phaseout, credit limit, refundable part', () => {
  const a = E.computeReturn({ status: 'mfj', wages: 410500, ctcKids: 2 });
  assert.equal(a.lines.ctc, 3450);
  const b = E.computeReturn({ status: 'hoh', wages: 20000, ctcKids: 2 });
  assert.equal(b.lines.ctc, 0);
  assert.equal(b.lines.actc, 2625);
});

test('Form 8863 phaseout and 40% refundable AOTC', () => {
  const c = E.computeReturn({ status: 'single', wages: 85000, aotc: [4000] });
  assert.equal(c.lines.aotcRefund, 500);
  assert.equal(c.lines.otherCredits, 750);
});

test('Student loan interest phaseout', () => {
  const c = E.computeReturn({ status: 'single', wages: 87500, studentLoanInt: 3000 });
  assert.equal(c.lines.sli, 1250);
});

test('Capital loss limited to $3,000 ($1,500 MFS)', () => {
  assert.equal(E.computeReturn({ status: 'single', wages: 50000, capST: -9000 }).lines.capGain, -3000);
  assert.equal(E.computeReturn({ status: 'mfs', wages: 50000, capST: -9000 }).lines.capGain, -1500);
});

test('Interest: daily compounding by quarter, 7% then 6%', () => {
  const x = E.interest(1000, [2025, 4, 15], [2025, 7, 15]).interest;
  assert.equal(x, Math.round(1000 * ((1 + .07 / 365) ** 91 - 1) * 100) / 100);
  const y = E.interest(1000, [2026, 3, 31], [2026, 4, 2]).interest;
  assert.equal(y, Math.round(1000 * ((1 + .07 / 365) * (1 + .06 / 365) - 1) * 100) / 100);
});

test('CP2000: no changes means nothing due; zero-basis sale vs real basis', () => {
  const ret: E.ReturnPatch = { status: 'single', wages: 71400, ordDiv: 640, qualDiv: 640 };
  const none = E.cp2000(ret, [], {});
  assert.equal(none.irs.total, 0);
  const items: E.NoticeItem[] = [{ id: 'a', form: 'B', amount: 38250, term: 'long' }];
  const r = E.cp2000(ret, items, { a: { mode: 'basis', basis: 31900, term: 'long' } });
  assert.equal(r.irs.increase, Math.round(38250 * .15));
  assert.equal(r.you.increase, Math.round(6350 * .15));
  assert.equal(r.irs.penalty, Math.round(r.irs.increase * .2));
  assert.equal(r.you.penalty, 0);
});

test('CP2000: missing W-2 credits its withholding; reported item is removed', () => {
  const ret: E.ReturnPatch = { status: 'single', wages: 40000 };
  const items: E.NoticeItem[] = [{ id: 'w', form: 'W2', amount: 10000, withheld: 1500 }, { id: 'i', form: 'INT', amount: 500 }];
  const r = E.cp2000(ret, items, { w: { mode: 'agree' }, i: { mode: 'reported' } });
  assert.equal(r.you.addWithheld, 1500);
  assert.equal(r.you.increase, 1200);
  assert.equal(r.irs.increase, 1260);
  assert.equal(r.you.total, -300);
});

test('CP2000: early IRA distribution adds the 10% tax unless an exception applies', () => {
  const ret: E.ReturnPatch = { status: 'single', wages: 60000 };
  const items: E.NoticeItem[] = [{ id: 'r', form: 'R', amount: 10000, early: true }];
  const a = E.cp2000(ret, items, {});
  const b = E.cp2000(ret, items, { r: { mode: 'exception' } });
  assert.equal(a.irs.increase - b.you.increase, 1000);
  const c = E.cp2000(ret, items, { r: { mode: 'rollover' } });
  assert.equal(c.you.increase, 0);
});

test('Base rebuilt from the notice alone reproduces the notice', () => {
  const items: E.NoticeItem[] = [{ id: 'a', form: 'B', amount: 38250, term: 'long' }, { id: 'b', form: 'K', amount: 9840 }, { id: 'c', form: 'B', amount: 6480, term: 'short' }, { id: 'd', form: 'NEC', amount: 4200 }, { id: 'e', form: 'INT', amount: 418 }];
  const ret = E.baseFromNotice({ status: 'single', agi: 72040, ti: 57440, tax: 7651, items, proposedTax: 11528 });
  assert.equal(E.computeReturn(ret).lines.tax, 7651);
  const r = E.cp2000(ret, items, {});
  assert.ok(Math.abs(r.irs.increase - 11528) <= 2, String(r.irs.increase));
  const plain = E.baseFromNotice({ status: 'single', agi: 50000, ti: 35400, tax: 4019 });
  assert.equal(E.computeReturn(plain).lines.tax, 4019);
});
