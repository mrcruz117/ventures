import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRAMING, framing, unsteady, watchFraming } from '../src/chair/framing.ts';
import type { PoseFrame } from '../src/pose/pose.ts';
import { readFixture } from './fixture.ts';

const share = (frames: PoseFrame[], want: string): number => frames.filter((f) => framing(f) === want).length / frames.length;

test('a side-on body fully in view is good framing', () => {
  assert.ok(share(readFixture('synthetic-steady-14').frames, 'good') > 0.95);
});

test('a real person facing the camera is told to turn side-on', () => {
  assert.ok(share(readFixture('real-goblet-squats-3').frames, 'facing') > 0.9);
});

test('a real person with feet cropped out is not well framed', () => {
  assert.equal(share(readFixture('real-armchair-feet-cropped').frames, 'good'), 0);
});

test('ready only after good framing holds steadily', () => {
  const frames = readFixture('synthetic-steady-14').frames.filter((f) => f.t < 3000);
  let s = unsteady;
  const readyAt: number[] = [];
  for (const f of frames) {
    s = watchFraming(s, f);
    if (s.ready) readyAt.push(f.t);
  }
  assert.ok((readyAt[0] ?? Infinity) >= FRAMING.steadyMs);
  const broken = watchFraming(s, { t: 3000, aspect: 0.5625, joints: null });
  assert.deepEqual(broken, { framing: 'nobody', goodSince: null, ready: false });
});
