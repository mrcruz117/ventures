import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGES, bandFor, rate, SIXTY_PLUS, UNDER_60, type Sex } from '../src/chair/norms.ts';

test('every age the picker offers has exactly one band, for both sexes', () => {
  for (const sex of ['female', 'male'] as Sex[]) {
    const all = [...UNDER_60.bands[sex], ...SIXTY_PLUS.bands[sex]];
    for (let age = AGES.min; age <= AGES.max; age++) assert.equal(all.filter((b) => age >= b.from && age <= b.to).length, 1, `${sex} ${age}`);
  }
});

test('labels follow the published middle-50% range', () => {
  const b = bandFor(62, 'female');
  assert.deepEqual([b.low, b.high], [12, 17]);
  assert.equal(rate(11, b), 'below');
  assert.equal(rate(12, b), 'average');
  assert.equal(rate(17, b), 'average');
  assert.equal(rate(18, b), 'above');
});

test('men and women get their own norms', () => {
  assert.deepEqual(bandFor(66, 'male'), { from: 65, to: 69, low: 12, high: 18 });
  assert.deepEqual(bandFor(66, 'female'), { from: 65, to: 69, low: 11, high: 16 });
  assert.deepEqual(bandFor(35, 'male'), { from: 30, to: 39, low: 15, high: 21 });
});

test('the same count reads better as you get older', () => {
  assert.equal(rate(13, bandFor(45, 'male')), 'below');
  assert.equal(rate(13, bandFor(80, 'male')), 'average');
  assert.equal(rate(13, bandFor(92, 'male')), 'above');
});

test('each table carries its citation', () => {
  assert.match(UNDER_60.citation, /doi:10\.1093\/ptj\/pzab299/);
  assert.match(SIXTY_PLUS.citation, /Rikli RE, Jones CJ/);
});
