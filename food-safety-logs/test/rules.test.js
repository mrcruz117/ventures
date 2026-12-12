import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, evaluateSanitizer, coolingStatus, fToC, referenceRows } from '../src/rules.js';

test('cold holding / cooler: 41°F limit (3-501.16(A)(2))', () => {
  assert.equal(evaluate('cooler', { temp: 41 }).status, 'ok');
  assert.equal(evaluate('cooler', { temp: 41.5 }).status, 'fail');
  assert.equal(evaluate('cold_hold', { temp: 38 }).status, 'ok');
  assert.match(evaluate('cooler', { temp: 45 }).cite, /FDA Food Code 2022 §3-501\.16\(A\)\(2\)/);
});

test('hot holding: 135°F, roasts 130°F (3-501.16(A)(1))', () => {
  assert.equal(evaluate('hot_hold', { temp: 135 }).status, 'ok');
  assert.equal(evaluate('hot_hold', { temp: 134 }).status, 'fail');
  assert.equal(evaluate('hot_hold', { temp: 131, roast: true }).status, 'ok');
  assert.equal(evaluate('hot_hold', { temp: 129, roast: true }).status, 'fail');
});

test('freezer: above 32 fail, above 0 warn', () => {
  assert.equal(evaluate('freezer', { temp: -5 }).status, 'ok');
  assert.equal(evaluate('freezer', { temp: 0 }).status, 'ok');
  assert.equal(evaluate('freezer', { temp: 10 }).status, 'warn');
  assert.equal(evaluate('freezer', { temp: 35 }).status, 'fail');
});

test('cooking minimums (3-401.11)', () => {
  const cases = [['poultry', 165], ['ground', 155], ['whole', 145], ['microwave', 165], ['plant', 135]];
  for (const [category, min] of cases) {
    assert.equal(evaluate('cook', { temp: min, category }).status, 'ok', category);
    assert.equal(evaluate('cook', { temp: min - 1, category }).status, 'fail', category);
  }
  assert.match(evaluate('cook', { temp: 170, category: 'poultry' }).cite, /3-401\.11\(A\)\(3\)/);
});

test('reheating (3-403.11)', () => {
  assert.equal(evaluate('reheat', { temp: 165, category: 'leftovers' }).status, 'ok');
  assert.equal(evaluate('reheat', { temp: 160, category: 'leftovers' }).status, 'fail');
  assert.equal(evaluate('reheat', { temp: 135, category: 'commercial' }).status, 'ok');
});

test('input validation', () => {
  assert.throws(() => evaluate('cooler', { temp: '' }), /required/);
  assert.throws(() => evaluate('cooler', { temp: 'abc' }), /required/);
  assert.throws(() => evaluate('cooler', { temp: 9000 }), /looks wrong/);
  assert.throws(() => evaluate('cook', { temp: 170 }), /category/);
  assert.throws(() => evaluate('nope', { temp: 1 }), /Unknown/);
});

test('chlorine sanitizer table (4-501.114(A))', () => {
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 50, waterTemp: 100 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 50, waterTemp: 80 }).status, 'warn'); // OK only at pH<=8
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 50, waterTemp: 70 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 100, waterTemp: 55 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 30, waterTemp: 110 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 30, waterTemp: 120 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 20, waterTemp: 120 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 250, waterTemp: 70 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 100 }).status, 'warn');
});

test('quat and iodine', () => {
  assert.equal(evaluateSanitizer({ chemical: 'quat', ppm: 200, waterTemp: 80 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'quat', ppm: 200 }).status, 'warn', 'no water temp');
  assert.equal(evaluateSanitizer({ chemical: 'quat', ppm: 150, waterTemp: 80 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'quat', ppm: 150, labelMin: 150, labelMax: 400, waterTemp: 80 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'quat', ppm: 200, waterTemp: 60 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'iodine', ppm: 12.5, waterTemp: 70 }).status, 'ok');
  assert.equal(evaluateSanitizer({ chemical: 'iodine', ppm: 30 }).status, 'fail');
  assert.throws(() => evaluateSanitizer({ chemical: 'chlorine', ppm: '' }));
  assert.throws(() => evaluateSanitizer({ chemical: 'x', ppm: 5 }));
});

const H = 3600_000;
test('cooling: 2-stage deadlines (3-501.14(A))', () => {
  const s = 1_000_000_000_000;
  const base = { startedAt: s, startTemp: 140, readings: [{ at: s, temp: 140 }] };
  let st = coolingStatus(base, s + H);
  assert.equal(st.status, 'in_progress');
  assert.equal(st.stage1Deadline, s + 2 * H);
  assert.equal(st.finalDeadline, s + 6 * H);
  // Missed stage 1
  assert.equal(coolingStatus(base, s + 2 * H + 1).status, 'fail');
  assert.equal(coolingStatus({ ...base, readings: [...base.readings, { at: s + 2.5 * H, temp: 65 }] }, s + 2.5 * H).status, 'fail');
  // Stage 1 met, still cooling at hour 5
  const r1 = [...base.readings, { at: s + 1.5 * H, temp: 68 }];
  assert.equal(coolingStatus({ ...base, readings: r1 }, s + 5 * H).status, 'in_progress');
  // Done in time
  assert.equal(coolingStatus({ ...base, readings: [...r1, { at: s + 5 * H, temp: 40 }] }, s + 5 * H).status, 'done');
  // Missed final
  assert.equal(coolingStatus({ ...base, readings: r1 }, s + 6 * H + 1).status, 'fail');
  assert.equal(coolingStatus({ ...base, readings: [...r1, { at: s + 6.5 * H, temp: 40 }] }, s + 6.5 * H).status, 'fail');
});

test('cooling: room-temperature ingredients, 41°F within 4 h (3-501.14(B))', () => {
  const s = 0;
  const b = { startedAt: s, startTemp: 72, ambient: true, readings: [{ at: s, temp: 72 }] };
  assert.equal(coolingStatus(b, 3 * H).status, 'in_progress');
  assert.equal(coolingStatus(b, 3 * H).stage1Deadline, null);
  assert.equal(coolingStatus({ ...b, readings: [...b.readings, { at: 3 * H, temp: 40 }] }, 3 * H).status, 'done');
  assert.equal(coolingStatus(b, 4 * H + 1).status, 'fail');
});

test('conversions and reference table', () => {
  assert.equal(fToC(41), 5);
  assert.equal(fToC(135), 57.2);
  const rows = referenceRows();
  assert.ok(rows.length > 10);
  for (const r of rows) assert.ok(r[2], `missing citation for ${r[0]}`);
});

test('receiving (3-202.11)', () => {
  assert.equal(evaluate('receive', { temp: 41, category: 'cold', intact: true }).status, 'ok');
  assert.equal(evaluate('receive', { temp: 42, category: 'cold', intact: true }).status, 'fail');
  assert.equal(evaluate('receive', { temp: 45, category: 'eggs', intact: true }).status, 'ok');
  assert.equal(evaluate('receive', { temp: 45, category: 'milk_shellfish', intact: true }).status, 'ok');
  assert.equal(evaluate('receive', { temp: 134, category: 'hot', intact: true }).status, 'fail');
  assert.equal(evaluate('receive', { temp: 140, category: 'hot', intact: true }).status, 'ok');
  assert.equal(evaluate('receive', { temp: 10, category: 'frozen', intact: true }).status, 'ok');
  assert.equal(evaluate('receive', { temp: 35, category: 'frozen', intact: true }).status, 'fail');
  assert.equal(evaluate('receive', { temp: 35, category: 'cold', intact: false }).status, 'fail');
  assert.throws(() => evaluate('receive', { temp: 35, intact: true }), /category/);
});

test('local overrides change the limit and label the citation', async () => {
  const { cleanOverrides } = await import('../src/rules.js');
  const lim = cleanOverrides({ coldMax: '38', hotMin: '140', freezerMax: '0' });
  assert.deepEqual(lim, { coldMax: 38, hotMin: 140 });
  const r = evaluate('cooler', { temp: 39 }, lim);
  assert.equal(r.status, 'fail');
  assert.match(r.cite, /Local limit set by owner \(FDA Food Code 2022 §3-501\.16\(A\)\(2\): 41°F\)/);
  assert.equal(evaluate('hot_hold', { temp: 138 }, lim).status, 'fail');
  assert.equal(evaluate('hot_hold', { temp: 132, roast: true }, lim).status, 'fail', 'stricter local limit applies to roasts');
  assert.equal(evaluate('cooler', { temp: 39 }).status, 'ok'); // default unchanged
  assert.throws(() => cleanOverrides({ coldMax: 45 }), /between 32 and 41/, 'cannot loosen');
  assert.throws(() => cleanOverrides({ hotMin: 130 }), /between 135 and 165/, 'cannot loosen');
  assert.throws(() => cleanOverrides({ hotMin: 'x' }), /between/);
});

test('next cooling check: hourly, but 15 min before the next deadline', async () => {
  const { nextCoolingCheck } = await import('../src/rules.js');
  const H = 3600_000; const M = 60_000;
  const b = { startedAt: 0, readings: [{ at: 0, temp: 140 }] };
  let n = nextCoolingCheck(b, 10 * M);
  assert.equal(n.due, H); assert.equal(n.stage, 1); assert.equal(n.overdue, false);
  const b2 = { startedAt: 0, readings: [{ at: 0, temp: 140 }, { at: 1.5 * H, temp: 90 }] };
  n = nextCoolingCheck(b2, 1.6 * H);
  assert.equal(n.due, 2 * H - 15 * M, 'capped before the 2 h deadline');
  assert.equal(nextCoolingCheck(b2, 1.8 * H).overdue, true);
  const b3 = { startedAt: 0, readings: [{ at: 0, temp: 140 }, { at: 1.5 * H, temp: 65 }] };
  n = nextCoolingCheck(b3, 1.6 * H);
  assert.equal(n.stage, 2); assert.equal(n.due, 2.5 * H);
  assert.equal(nextCoolingCheck(b, 2 * H + 1), null, 'failed batch: no hint');
});

test('independent review fixes: strict parsing, chlorine gaps, °C rounding, ambient start', async () => {
  const { parseNum, toF, checkCoolingStart } = await import('../src/rules.js');
  for (const bad of ['  ', ' ', '0x20', '1e1', 'abc', '', null, undefined, '41°']) {
    assert.throws(() => evaluate('cooler', { temp: bad }), /required/, JSON.stringify(bad));
  }
  assert.equal(parseNum('38,5'), 38.5, 'comma decimal from Spanish phones');
  assert.equal(parseNum(' 40 '), 40);
  assert.ok(Number.isNaN(toF(' ', 'C')), 'whitespace in °C is not 32°F');
  // °C not rounded into a pass
  assert.equal(evaluate('cooler', { temp: toF('5.02', 'C') }).status, 'fail');
  assert.equal(evaluate('hot_hold', { temp: toF('57.2', 'C') }).status, 'fail');
  // chlorine between rows doesn't crash and uses the lower row
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 49.5, waterTemp: 110 }).status, 'fail');
  assert.equal(evaluateSanitizer({ chemical: 'chlorine', ppm: 99.5, waterTemp: 100 }).status, 'ok');
  // quat label range sanity
  assert.throws(() => evaluateSanitizer({ chemical: 'quat', ppm: 5, labelMin: 1, labelMax: 10 }), /label range/);
  assert.throws(() => evaluateSanitizer({ chemical: 'quat', ppm: 300, labelMin: 400, labelMax: 200 }), /label range/);
  // iodine without water temp warns
  assert.equal(evaluateSanitizer({ chemical: 'iodine', ppm: 20 }).status, 'warn');
  // ambient mode only for food starting near room temperature
  assert.match(checkCoolingStart({ ambient: true, startTemp: 180 }), /Room-temperature mode/);
  assert.equal(checkCoolingStart({ ambient: true, startTemp: 75 }), null);
  assert.equal(checkCoolingStart({ ambient: false, startTemp: 180 }), null);
  assert.match(checkCoolingStart({ ambient: false, startTemp: NaN }), /starting temperature/);
});

test('cooling: temperature rising again after 70°F is flagged, not hidden', () => {
  const H = 3600_000;
  const b = { startedAt: 0, readings: [{ at: 0, temp: 140 }, { at: H, temp: 68 }, { at: 2.5 * H, temp: 75 }] };
  const st = coolingStatus(b, 3 * H);
  assert.equal(st.status, 'in_progress');
  assert.equal(st.rose, true);
  assert.match(st.message, /went back above 70°F/);
  assert.equal(coolingStatus({ startedAt: 0, readings: [{ at: 0, temp: 140 }, { at: H, temp: 68 }] }, 2 * H).rose, false);
});
