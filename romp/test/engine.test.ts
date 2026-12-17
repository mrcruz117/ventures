import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { FIELD_W, FP, Recorder, createGame, decodeRecording, encodeRecording, gameId, parseGame, replay } from '../src/engine/index.ts';
import { pigeonPanic } from '../src/games/pigeon-panic.ts';
import { botPlay, type Play } from './bot.ts';

const def = parseGame(pigeonPanic);
const fixture = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/plays.json'), 'utf8')) as { game: number; plays: Play[] };

test('the fixture is for this exact game definition', () => {
  assert.equal(fixture.game, gameId(def));
  assert.equal(fixture.plays.length, 100);
});

test('replaying 100 recorded plays reproduces every score and frame trace exactly', () => {
  for (const p of fixture.plays) {
    const r = replay(def, decodeRecording(p.recording));
    assert.ok(r.ok, `seed ${p.seed}: ${r.ok ? '' : r.problem}`);
    assert.deepEqual({ score: r.score, ticks: r.ticks, trace: r.trace }, { score: p.score, ticks: p.ticks, trace: p.trace }, `seed ${p.seed}`);
  }
});

test('same game, seed and inputs give the same state on every frame', () => {
  const a = createGame(def, 99), b = createGame(def, 99);
  for (let t = 0; !a.state.over; t++) {
    const x = (t * 37) % (FIELD_W + 1);
    a.step(x);
    b.step(x);
    assert.equal(a.trace, b.trace, `tick ${t}`);
  }
  assert.deepEqual(a.state, b.state);
});

test('every engine number stays a whole number', () => {
  const g = createGame(def, 7);
  for (let t = 0; !g.state.over; t++) {
    g.step(t % 90 < 45 ? 40 : 320);
    const s = g.state;
    for (const n of [s.heroX, s.heroY, s.score, s.lives, ...s.things.flatMap((th) => [th.x, th.y, th.vy])]) assert.ok(Number.isSafeInteger(n), `tick ${t}: ${n}`);
  }
});

test('a different seed plays out differently', () => {
  assert.notEqual(botPlay(def, 1, 'idle').trace, botPlay(def, 2, 'idle').trace);
});

test('the game ends when lives run out or time is up', () => {
  const quick = parseGame({ ...pigeonPanic, rules: { ...pigeonPanic.rules, seconds: 5 } });
  const g = createGame(quick, 3);
  const ends: string[] = [];
  while (!g.state.over) for (const e of g.step(null)) if (e.type === 'end') ends.push(e.reason);
  assert.ok(g.state.tick <= 5 * 60);
  assert.equal(ends.length, 1);
  assert.equal(g.step(10).length, 0, 'a finished game ignores input');
  const idle = fixture.plays.filter((p) => p.style === 'idle');
  assert.ok(idle.some((p) => replay(def, decodeRecording(p.recording)).ok && p.ticks < 1800), 'some idle play loses all lives');
});

test('dragging moves the hero toward the finger, never off the field', () => {
  const g = createGame(def, 5);
  const start = g.state.heroX;
  g.step(FIELD_W);
  assert.ok(g.state.heroX > start);
  for (let i = 0; i < 120; i++) g.step(FIELD_W + 500);
  assert.equal(g.state.heroX, FIELD_W * FP - (def.hero.size * FP) / 2);
});

test('fractional or out-of-range drag input records and replays exactly', () => {
  const g = createGame(def, 34);
  const rec = new Recorder(gameId(def), 34);
  for (let t = 0; !g.state.over; t++) {
    const x = [180.5, 12.4999, -40, 9999, Number.NaN, null][t % 6]!;
    rec.push(x);
    g.step(x);
  }
  const r = replay(def, decodeRecording(encodeRecording(rec.finish())));
  assert.ok(r.ok, r.ok ? '' : r.problem);
  assert.deepEqual({ score: r.score, trace: r.trace }, { score: g.state.score, trace: g.trace });
});

test('a tampered recording does not reproduce the claimed score', () => {
  const p = fixture.plays.find((x) => x.style === 'dodger')!;
  const rec = decodeRecording(p.recording);
  const moves = rec.moves.map(([t, x]): [number, number | null] => [t, x === null ? null : FIELD_W - x]);
  const r = replay(def, { ...rec, moves });
  assert.ok(!r.ok || r.score !== p.score || r.trace !== p.trace);
  assert.equal(replay(def, { ...rec, ticks: rec.ticks + 1 }).ok, false);
  assert.equal(replay(def, { ...rec, ticks: rec.ticks - 1 }).ok, false);
  assert.equal(replay(def, { ...rec, game: rec.game ^ 1 }).ok, false);
  assert.equal(decodeRecording(encodeRecording(rec)).ticks, p.ticks);
});
