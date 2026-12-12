import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractPdf, fieldsFromItems } from '../src/extract.js';
import { normalize, merge } from '../src/ai.js';
import { evaluate } from '../web/js/compliance.js';

const fx = n => fs.readFileSync(new URL('./fixtures/' + n, import.meta.url));

test('text certificate: all key fields', async () => {
  const r = await extractPdf(fx('good.pdf'));
  assert.equal(r.method, 'text');
  const f = r.fields;
  assert.equal(f.insured, 'Bright Line Electric LLC');
  assert.equal(f.producer, 'Springfield Insurance Agency');
  assert.equal(f.holder, 'Rivera Builders Inc');
  assert.equal(f.issued, '2026-11-15');
  assert.deepEqual([f.gl_eff, f.gl_exp, f.gl_occ, f.gl_agg, f.gl_addl, f.gl_subr], ['2026-03-01', '2027-03-01', 1e6, 2e6, true, true]);
  assert.deepEqual([f.auto_exp, f.auto_csl], ['2027-03-01', 1e6]);
  assert.deepEqual([f.umb_exp, f.umb_occ], ['2027-03-01', 5e6]);
  assert.deepEqual([f.wc_exp, f.wc_el, f.wc_subr], ['2027-03-01', 1e6, true]);
  assert.deepEqual(r.missingCore, []);
  assert.equal(evaluate(f, {}, '2026-12-11').status, 'ok');
});

test('fillable-form certificate reads field values', async () => {
  const r = await extractPdf(fx('good-form.pdf'));
  assert.equal(r.method, 'form');
  assert.equal(r.fields.gl_occ, 1e6);
  assert.equal(r.fields.wc_exp, '2027-03-01');
  assert.equal(r.fields.gl_addl, true);
});

test('low limits / blank boxes / no umbrella', async () => {
  const { fields: f } = await extractPdf(fx('low-limits.pdf'));
  assert.equal(f.gl_occ, 500000);
  assert.equal(f.gl_addl, false);
  assert.equal(f.umb_occ, undefined);
  assert.equal(f.umb_exp, undefined);
  assert.equal(evaluate(f, {}, '2026-12-11').status, 'noncompliant');
});

test('expired certificate', async () => {
  const { fields } = await extractPdf(fx('expired.pdf'));
  assert.equal(fields.gl_exp, '2026-01-01');
  assert.equal(evaluate(fields, {}, '2026-12-11').status, 'expired');
});

test('image-only PDF yields nothing and reports missing core fields', async () => {
  const r = await extractPdf(fx('blank.pdf'));
  assert.equal(r.found, 0);
  assert.deepEqual(r.missingCore, ['insured', 'gl_exp', 'gl_occ', 'gl_agg']);
});

test('garbage input does not throw', async () => {
  const r = await extractPdf(Buffer.from('%PDF-1.4 not really'));
  assert.equal(r.method, 'none');
});

test('pending label does not steal a neighbouring limit', () => {
  const items = [
    { s: 'COMMERCIAL GENERAL LIABILITY', x: 70, y: 556 }, { s: 'EACH OCCURRENCE', x: 475, y: 556 },
    { s: 'DAMAGE TO RENTED PREMISES', x: 475, y: 544 }, { s: '$ 100,000', x: 545, y: 544 },
  ];
  assert.equal(fieldsFromItems(items).gl_occ, undefined);
});

test('AI output normalization and merge', () => {
  const ai = normalize({ insured: 'Acme', gl_exp: '3/1/27', gl_occ: '1,000,000', gl_addl: true, bogus: 1, wc_el: null });
  assert.deepEqual(ai, { insured: 'Acme', gl_exp: '2027-03-01', gl_occ: 1e6, gl_addl: true });
  const m = merge({ gl_exp: '2027-04-01', gl_addl: false }, ai);
  assert.equal(m.gl_exp, '2027-04-01');
  assert.equal(m.gl_addl, true);
  assert.equal(m.insured, 'Acme');
});

test('variant: stacked amounts, mixed case, 2-digit years, X marks', async () => {
  const { fields: f } = await extractPdf(fx('variant-stacked.pdf'));
  assert.deepEqual(
    [f.insured, f.producer, f.holder, f.issued, f.gl_exp, f.gl_occ, f.gl_agg, f.gl_addl, f.gl_subr, f.auto_exp, f.auto_csl, f.wc_exp, f.wc_el, f.wc_subr],
    ['Ridgeback Concrete Inc.', 'Lakeside Risk Advisors', 'Rivera Builders Inc', '2026-09-05', '2027-07-01', 1e6, 2e6, true, false, '2027-07-01', 1e6, '2027-07-01', 5e5, true]);
});

test('variant: shifted table, no $ signs, umbrella, holder on page 2', async () => {
  const { fields: f } = await extractPdf(fx('variant-two-page.pdf'));
  assert.deepEqual(
    [f.insured, f.holder, f.gl_occ, f.gl_agg, f.gl_addl, f.gl_subr, f.umb_exp, f.umb_occ, f.auto_exp, f.wc_exp],
    ['Greenway Landscaping LLC', 'Harbor View HOA', 2e6, 4e6, true, true, '2027-04-15', 5e6, undefined, undefined]);
});

test('variant: shuffled drawing order + decoy remarks page', async () => {
  const { fields: f } = await extractPdf(fx('variant-shuffled-remarks.pdf'));
  assert.deepEqual([f.insured, f.issued, f.gl_exp, f.gl_occ, f.gl_agg, f.gl_addl, f.wc_exp, f.wc_el, f.wc_subr, f.holder],
    ['Atlas Steel Erectors', '2026-08-20', '2027-02-01', 1e6, 2e6, true, '2027-02-01', 1e6, true, 'Rivera Builders Inc']);
});

test('nothing after Description of Operations is read as coverage', () => {
  const items = [
    { s: 'COMMERCIAL GENERAL LIABILITY', x: 70, y: 556 }, { s: 'EACH OCCURRENCE', x: 475, y: 556 },
    { s: 'DESCRIPTION OF OPERATIONS', x: 40, y: 440 },
    { s: 'Prior GENERAL LIABILITY 01/01/2020 01/01/2021 EACH OCCURRENCE $ 500,000', x: 40, y: 420 },
  ];
  const f = fieldsFromItems(items);
  assert.equal(f.gl_occ, undefined);
  assert.equal(f.gl_exp, undefined);
});

test('withTimeout rejects a hung parse and passes through a fast one', async () => {
  const { withTimeout } = await import('../src/extract.js');
  await assert.rejects(withTimeout(new Promise(() => {}), 20), /timeout/);
  assert.equal(await withTimeout(Promise.resolve(7), 20), 7);
});

test('variant: dash-separated dates; date-like policy numbers are ignored', async () => {
  const { fields: f } = await extractPdf(fx('variant-dash-dates.pdf'));
  assert.deepEqual([f.issued, f.gl_eff, f.gl_exp, f.gl_occ, f.gl_agg, f.auto_eff, f.auto_exp, f.auto_csl, f.insured],
    ['2026-11-02', '2026-05-01', '2027-05-01', 1e6, 2e6, '2026-05-01', '2027-05-01', 1e6, 'Northgate Framing LLC']);
});

test('limits written as $1,000,000.00, $1M, $1.5 MIL, $500K', () => {
  const items = [
    { s: 'COMMERCIAL GENERAL LIABILITY', x: 70, y: 556 }, { s: 'EACH OCCURRENCE', x: 475, y: 556 }, { s: '$1,000,000.00', x: 545, y: 556 },
    { s: 'GENERAL AGGREGATE', x: 475, y: 544 }, { s: '$2M', x: 545, y: 544 },
    { s: 'AUTOMOBILE LIABILITY', x: 70, y: 500 }, { s: 'COMBINED SINGLE LIMIT', x: 475, y: 500 }, { s: '$1.5 MIL', x: 545, y: 500 },
    { s: 'WORKERS COMPENSATION', x: 70, y: 450 }, { s: 'E.L. EACH ACCIDENT', x: 475, y: 450 }, { s: '$500K', x: 545, y: 450 },
    { s: 'UMBRELLA LIAB', x: 70, y: 420 }, { s: 'EACH OCCURRENCE', x: 475, y: 420 }, { s: '5M', x: 545, y: 420 },
  ];
  const f = fieldsFromItems(items);
  assert.deepEqual([f.gl_occ, f.gl_agg, f.auto_csl, f.wc_el, f.umb_occ], [1e6, 2e6, 1.5e6, 5e5, undefined]);
});

test('variant: second GL row, empty umbrella, professional liability in OTHER: nothing mixed', async () => {
  const { fields: f } = await extractPdf(fx('variant-other-rows.pdf'));
  assert.deepEqual([f.gl_eff, f.gl_exp, f.gl_occ, f.gl_agg, f.gl_addl], ['2026-09-01', '2027-09-01', 1e6, 2e6, true]);
  assert.equal(f.umb_exp, undefined, 'professional liability dates must not land in the umbrella row');
  assert.equal(f.umb_occ, undefined);
  assert.equal(f.wc_exp, undefined);
  assert.ok(!Object.keys(f).some(k => k.startsWith('other')));
});

test('variant: umbrella retention is not a limit; WC box wording does not end parsing', async () => {
  const { fields: f } = await extractPdf(fx('variant-wc-retention.pdf'));
  assert.deepEqual([f.umb_exp, f.umb_occ, f.wc_exp, f.wc_el, f.wc_subr, f.gl_occ, f.gl_subr], ['2027-06-01', 5e6, '2027-06-01', 1e6, true, 1e6, true]);
});

test('variant: full form with every section, disclaimers, contact block and NAIC column', async () => {
  const r = await extractPdf(fx('variant-full-form.pdf'));
  assert.deepEqual(r.fields, {
    gl_eff: '2026-10-01', gl_exp: '2027-10-01', gl_addl: true, gl_subr: true, gl_occ: 1e6, gl_agg: 2e6,
    auto_eff: '2026-10-01', auto_exp: '2027-10-01', auto_csl: 1e6,
    umb_eff: '2026-10-01', umb_exp: '2027-10-01', umb_occ: 4e6,
    wc_eff: '2026-10-01', wc_exp: '2027-10-01', wc_subr: true, wc_el: 1e6,
    insured: 'Harbor Masonry & Stone, Inc.', producer: 'Summit Insurance Services', holder: 'Rivera Builders Inc', issued: '2026-12-01',
  });
});
