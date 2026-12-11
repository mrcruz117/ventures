import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taperLengthL, bufferLength, plan, validate } from '../web/engine.js';

const base = { speed: 35, setting: 'urban-low', road: 'multilane', closure: 'lane', laneWidth: 12, workLength: 100, shoulderWidth: 8, side: 'right' };

test('taper formula switches at 45 mph', () => {
  assert.equal(taperLengthL(12, 40), 320);   // 12*1600/60
  assert.equal(taperLengthL(12, 45), 540);   // 12*45
  assert.equal(taperLengthL(12, 25), 125);
});

test('buffer matches Table 6C-2', () => {
  assert.equal(bufferLength(25), 155);
  assert.equal(bufferLength(45), 360);
  assert.equal(bufferLength(65), 645);
  assert.throws(() => bufferLength(33));
});

test('multilane lane closure at 35 mph urban', () => {
  const p = plan(base);
  assert.equal(p.ta, 'TA-33');
  assert.equal(p.upstreamTaper, 245); // 12*35^2/60 = 245
  assert.equal(p.buffer, 250);
  assert.deepEqual(p.signs.map((s) => s.code), ['W20-1', 'W20-5R', 'W4-2R']);
  assert.deepEqual(p.signs.map((s) => s.distanceBeforeTaper), [300, 200, 100]);
  assert.equal(p.arrowBoard, 'none');
});

test('freeway left lane closure requires arrow board and long sign spacing', () => {
  const p = plan({ ...base, speed: 65, setting: 'freeway', side: 'left' });
  assert.equal(p.upstreamTaper, 780);
  assert.equal(p.arrowBoard, 'required');
  assert.deepEqual(p.signs.map((s) => s.distanceBeforeTaper), [5140, 2500, 1000]);
  assert.equal(p.signs[1].code, 'W20-5L');
});

test('two-lane closure uses flaggers and a short taper', () => {
  const p = plan({ ...base, road: 'two-lane', speed: 45, setting: 'urban-high' });
  assert.equal(p.ta, 'TA-10');
  assert.equal(p.upstreamTaper, 100);
  assert.equal(p.flaggers, 2);
  assert.deepEqual(p.signs.map((s) => s.code), ['W20-1', 'W20-4', 'W20-7']);
});

test('shoulder closure uses L/3 of the shoulder width', () => {
  const p = plan({ ...base, closure: 'shoulder', speed: 55, setting: 'rural', shoulderWidth: 8 });
  assert.equal(p.ta, 'TA-3');
  assert.equal(p.upstreamTaper, 150); // 8*55=440, /3=146.7 -> 150
});

test('device count is positive and doubles for two-way flagging', () => {
  const one = plan(base);
  const two = plan({ ...base, road: 'two-lane' });
  assert.ok(one.devices > 10);
  assert.equal(two.devices % 2, 0);
});

test('rejects inconsistent inputs', () => {
  assert.ok(validate({ ...base, setting: 'freeway', road: 'two-lane', speed: 65 }).length);
  assert.ok(validate({ ...base, speed: 55 }).length); // urban-low with 55
  assert.ok(plan({ ...base, laneWidth: 30 }).errors);
});

test('sidewalk closure to the other side uses pedestrian signs and detectable barricades', () => {
  const p = plan({ ...base, closure: 'sidewalk', detour: 'other-side' });
  assert.equal(p.kind, 'sidewalk');
  assert.equal(p.ta, 'TA-28');
  assert.deepEqual(p.signs.map((s) => s.code), ['R9-11a', 'R9-9']);
  assert.ok(p.equipment.some((e) => /Detectable/.test(e.item)));
});

test('sidewalk walkway in the road asks for a lane closure too', () => {
  const p = plan({ ...base, closure: 'sidewalk', detour: 'walkway', walkwayInRoad: true });
  assert.match(p.ta, /lane or parking closure/);
  assert.ok(p.notes.some((n) => /lane-closure plan/.test(n)));
});

test('sidewalk closure needs a detour choice', () => {
  assert.ok(plan({ ...base, closure: 'sidewalk' }).errors);
});

test('shoulder work reaching into the lane uses TA-6 with signs both ways', () => {
  const p = plan({ ...base, road: 'two-lane', closure: 'shoulder', speed: 30, shoulderWidth: 6, laneWidth: 12, encroach: 2 });
  assert.equal(p.ta, 'TA-6');
  assert.equal(p.upstreamTaper, 40); // L = 8*30^2/60 = 120, L/3 = 40
  assert.deepEqual(p.signs.map((s) => s.code), ['W20-1']);
  assert.equal(p.signCount, 3);
  assert.ok(p.notes.some((n) => /10 ft/.test(n)));
});

test('TA-6 refuses to leave less than 10 ft of lane, or run on fast or multilane roads', () => {
  const two = { ...base, road: 'two-lane', closure: 'shoulder', speed: 30 };
  assert.ok(plan({ ...two, laneWidth: 11, encroach: 2 }).errors[0].match(/close the lane/));
  assert.ok(plan({ ...two, speed: 45, setting: 'urban-high', encroach: 2 }).errors);
  assert.ok(plan({ ...two, road: 'multilane', encroach: 2 }).errors);
  assert.equal(plan({ ...two, encroach: 0 }).ta, 'TA-3');
});

test('minor street lane closure uses TA-18 without flaggers', () => {
  const p = plan({ ...base, road: 'two-lane', speed: 25, minorStreet: true });
  assert.equal(p.ta, 'TA-18');
  assert.equal(p.flaggers, 0);
  assert.equal(p.upstreamTaper, 100);
  assert.equal(p.signCount, 3);
  assert.ok(!p.equipment.some((e) => /Flagger/.test(e.item)));
  assert.ok(plan({ ...base, road: 'two-lane', speed: 35, minorStreet: true }).errors);
});

test('pilot car adds the G20-4 car, radios and coordination notes to a flagger plan', () => {
  const p = plan({ ...base, road: 'two-lane', speed: 45, setting: 'rural', workLength: 1500, pilotCar: true });
  assert.equal(p.ta, 'TA-10');
  assert.match(p.title, /pilot car/);
  assert.ok(p.equipment.some((e) => /G20-4/.test(e.item)));
  assert.ok(p.notes.some((n) => /G20-4/.test(n)));
  const noPilot = plan({ ...base, road: 'two-lane', speed: 45, setting: 'rural', workLength: 1500 });
  assert.ok(noPilot.notes.some((n) => /pilot car/.test(n)));
  assert.ok(!noPilot.equipment.some((e) => /G20-4/.test(e.item)));
});
