import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Recorder, decodeRecording, encodeRecording, inputs } from '../src/engine/index.ts';

test('a recording keeps only changes and round-trips through its compact string', () => {
  const rec = new Recorder(0xdeadbeef, 4294967295);
  const xs = [null, null, 10, 10, 10, 359, 360, 0, 0, null, 200];
  for (const x of xs) rec.push(x);
  const r = rec.finish();
  assert.equal(r.ticks, xs.length);
  assert.equal(r.moves.length, 6);
  const s = encodeRecording(r);
  assert.match(s, /^r1\.[A-Za-z0-9_-]+$/);
  const back = decodeRecording(s);
  assert.deepEqual(back, r);
  assert.deepEqual([...inputs(back)], xs);
});

test('a broken recording string is refused', () => {
  const rec = new Recorder(1, 2);
  for (let i = 0; i < 50; i++) rec.push(i % 7);
  const s = encodeRecording(rec.finish());
  assert.throws(() => decodeRecording('r2.' + s.slice(3)), /version/);
  assert.throws(() => decodeRecording(s.slice(0, -6)), /recording/);
  assert.throws(() => decodeRecording(s + 'AAAA'), /recording/);
  assert.throws(() => decodeRecording('r1.!!'), /bad character/);
});
