import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countChairStands, LIMITS } from '../src/chair/counter.ts';
import type { PoseFrame } from '../src/pose/pose.ts';
import { fixtureNames, readFixture } from './fixture.ts';

const names = fixtureNames();

test('there are at least 5 fixtures, real ones among them, and a messy one', () => {
  assert.ok(names.length >= 5);
  assert.ok(names.some((n) => n.startsWith('real-')));
  assert.ok(names.some((n) => n.includes('messy')));
});

for (const name of names) {
  test(`${name}: count is within 1 of the human count, with the right verdict`, () => {
    const f = readFixture(name);
    const got = countChairStands(f.frames, f.window);
    assert.equal(got.verdict, f.expect.verdict);
    if (got.verdict === 'clear' && f.expect.verdict === 'clear') assert.ok(Math.abs(got.reps - f.expect.reps) <= 1, `counted ${got.reps}, expected ${f.expect.reps}`);
  });
}

test('half-stands are never counted', () => {
  const f = readFixture('synthetic-half-stands-10');
  const got = countChairStands(f.frames, f.window);
  assert.deepEqual(got, { verdict: 'clear', reps: 10 });
});

test('a long tracking gap gives no number even if the reps before it were clear', () => {
  const f = readFixture('synthetic-steady-14');
  const gapped = f.frames.filter((fr) => fr.t < 10000 || fr.t > 10000 + LIMITS.maxGapMs + 200);
  assert.deepEqual(countChairStands(gapped, f.window), { verdict: 'unclear' });
});

test('short blips under the gap limit keep the result', () => {
  const f = readFixture('synthetic-steady-14');
  const blipped: PoseFrame[] = f.frames.map((fr) => (fr.t > 10000 && fr.t < 10500 ? { ...fr, joints: null } : fr));
  assert.equal(countChairStands(blipped, f.window).verdict, 'clear');
});

test('nobody in view gives no number', () => {
  const frames: PoseFrame[] = Array.from({ length: 300 }, (_, i) => ({ t: i * 100, aspect: 0.5625, joints: null }));
  assert.deepEqual(countChairStands(frames, { start: 0, end: 30000 }), { verdict: 'unclear' });
});

test('frames outside the 30-second window are ignored', () => {
  const f = readFixture('synthetic-steady-14');
  const late = f.frames.map((fr) => ({ ...fr, t: fr.t + 30000 }));
  const got = countChairStands([...f.frames, ...late], f.window);
  assert.deepEqual(got, countChairStands(f.frames, f.window));
});
