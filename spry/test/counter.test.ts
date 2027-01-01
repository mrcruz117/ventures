import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alreadyLost, countChairStands, LIMITS, startCounter, step } from '../src/chair/counter.ts';
import type { PoseFrame } from '../src/pose/pose.ts';
import { fixtureNames, readFixture } from './fixture.ts';

const names = fixtureNames();

test('at least 5 real recordings with counted stands, and messy ones among the fixtures', () => {
  assert.ok(names.filter((n) => n.startsWith('real-')).length >= 5);
  assert.ok(names.filter((n) => n.includes('messy')).length >= 2);
});

for (const name of names) {
  test(`${name}: count is within 1 of the human count, with the right verdict`, () => {
    const f = readFixture(name);
    const got = countChairStands(f.frames, f.window);
    assert.equal(got.verdict, f.expect.verdict);
    if (got.verdict === 'clear') assert.ok(Math.abs(got.reps - f.counted) <= 1, `counted ${got.reps}, a person counted ${f.counted}`);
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

test('a short blind spot at the start never stops the live test early', () => {
  const f = readFixture('synthetic-steady-14');
  const late = f.frames.filter((fr) => fr.t >= 400);
  let s = startCounter(f.window);
  for (const fr of late) {
    s = step(s, fr);
    assert.equal(alreadyLost(s, fr.t), false, `stopped at ${fr.t} ms`);
  }
  assert.deepEqual(countChairStands(late, f.window), { verdict: 'clear', reps: 14 });
});

test('the live test stops as soon as the run can no longer count', () => {
  const f = readFixture('synthetic-walked-out');
  let s = startCounter(f.window);
  let stoppedAt: number | null = null;
  for (const fr of f.frames) {
    s = step(s, fr);
    if (stoppedAt === null && alreadyLost(s, fr.t)) stoppedAt = fr.t;
  }
  assert.ok(stoppedAt !== null && stoppedAt > 15000 + LIMITS.maxGapMs - 100 && stoppedAt < 15000 + LIMITS.maxGapMs + 300, `stopped at ${stoppedAt}`);
});

test('a stand that finishes after the 30-second mark does not count, live or after', () => {
  const f = readFixture('synthetic-steady-14');
  const window = { start: 0, end: 27700 };
  const live = f.frames.reduce(step, startCounter(window));
  const after = countChairStands(f.frames, window);
  assert.equal(live.reps, 13);
  assert.deepEqual(after, { verdict: 'clear', reps: 13 });
});
