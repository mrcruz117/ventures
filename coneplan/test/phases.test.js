import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inputFrom, planKey, combinedKey, encodePhases, decodePhases, MAX_PHASES, PHASE_FIELDS } from '../web/phases.js';

const base = { setting: 'urban-low', speed: '35', road: 'multilane', closure: 'lane', detour: 'other-side', walkwayInRoad: false, minorStreet: false, pilotCar: false, encroach: '0', side: 'right', laneWidth: '12', shoulderWidth: '8', workLength: '100', night: false };

test('phases survive the round trip through the link', () => {
  const ph = [base, { ...base, closure: 'shoulder', side: 'left', night: true }, { ...base, closure: 'sidewalk', walkwayInRoad: true }];
  const back = decodePhases(encodePhases(ph));
  assert.equal(back.length, 3);
  for (const [k, p] of back.entries()) {
    for (const f of PHASE_FIELDS) assert.equal(Boolean(p[f]) ? p[f] : '', Boolean(ph[k][f]) ? ph[k][f] : '', `${k}.${f}`);
  }
  assert.deepEqual(decodePhases(''), []);
  assert.equal(decodePhases(Array(10).fill('speed=35').join('|')).length, MAX_PHASES);
});

test('options that only apply to some layouts are dropped elsewhere', () => {
  const i = inputFrom({ ...base, pilotCar: true, minorStreet: true, encroach: '4' });
  assert.equal(i.pilotCar, false);
  assert.equal(i.minorStreet, false);
  assert.equal(i.encroach, 0);
  const two = inputFrom({ ...base, road: 'two-lane', pilotCar: true });
  assert.equal(two.pilotCar, true);
});

test('one phase keeps the old unlock key; many phases fit the server key rules', () => {
  const one = inputFrom(base);
  assert.equal(combinedKey([one]), planKey(one));
  const worst = inputFrom({ ...base, setting: 'freeway', speed: '70', closure: 'sidewalk', detour: 'other-side', walkwayInRoad: true, workLength: '99999', night: true });
  const k = combinedKey(Array(MAX_PHASES).fill(worst));
  assert.ok(k.length <= 300, `key length ${k.length}`);
  assert.match(k, /^[a-z0-9._~-]+$/);
});

test('a phase name travels with the link but does not change the unlock key', () => {
  const a = inputFrom({ ...base, label: 'East half' });
  const b = inputFrom({ ...base, label: 'West half' });
  assert.equal(planKey(a), planKey(b));
  assert.equal(decodePhases(encodePhases([{ ...base, label: 'East half & ramp' }, base]))[0].label, 'East half & ramp');
  assert.equal(inputFrom({ ...base, label: 'x'.repeat(80) }).label.length, 40);
});
