import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../web/engine.js';
import { crewSummaryEs } from '../web/es.js';

const road = { setting: 'urban-low', speed: 35, road: 'multilane', closure: 'lane', side: 'right', laneWidth: 12, shoulderWidth: 8, workLength: 100 };

test('Spanish crew summary repeats the plan numbers exactly', () => {
  for (const input of [road, { ...road, road: 'two-lane', speed: 45, setting: 'rural', workLength: 900, pilotCar: true }, { ...road, closure: 'shoulder' }]) {
    const p = plan(input);
    const es = crewSummaryEs(p);
    for (const [k, v] of es.rows) assert.doesNotMatch(`${k} ${v}`, /NaN|undefined/, k);
    const taper = p.measurements.find((m) => m.label === 'Taper (L)').value;
    assert.ok(es.rows.some(([k, v]) => k.startsWith('Transición (') && v === `${Math.round(taper).toLocaleString('en-US')} pies`));
    assert.equal(es.signs.length, p.signs.length);
    assert.deepEqual(es.signs.map((s) => s[0]), p.signs.map((s) => s.code));
  }
  const fl = crewSummaryEs(plan({ ...road, road: 'two-lane' }));
  assert.ok(fl.rows.some(([k]) => k.startsWith('Abanderados')));
});

test('sidewalk plans get the pedestrian version', () => {
  const p = plan({ ...road, closure: 'sidewalk', detour: 'walkway', walkwayInRoad: true });
  const es = crewSummaryEs(p);
  assert.ok(es.rows[0][0].startsWith('Acera cerrada'));
  for (const [k, v] of es.rows) assert.doesNotMatch(`${k} ${v}`, /NaN|undefined/);
});
