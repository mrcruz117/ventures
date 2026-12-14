import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, check, poisoners, quickWinner, rumor, solution } from '../src/engine.ts';
import type { ThemeKey } from '../src/themes.ts';

const NAMES = ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'];
const THEMES: ThemeKey[] = ['owl', 'pines', 'star'];

test('every mystery has exactly one provable killer, and a real reason for everyone else', () => {
  for (const theme of THEMES) for (let n = 6; n <= 12; n++) for (let s = 1; s <= 30; s++) {
    const g = build(theme, NAMES.slice(0, n), s * 7919 + n);
    assert.ok(g, `no mystery for ${theme} n=${n} s=${s}`);
    const fits = g.names.filter((_, h) => check(n, 6, g.stmts, g.R, h).ok);
    assert.equal(fits.length, 1);
    assert.equal(fits[0], g.names[g.K]);
    assert.deepEqual(g.counts.slice(0, 1), [n]);
    assert.equal(g.counts[2], 1);
    assert.equal(solution(g).weak, false);
  }
});

test('the same seed rebuilds the same mystery on every phone', () => {
  const a = build('owl', NAMES.slice(0, 8), 42);
  const b = build('owl', NAMES.slice(0, 8), 42);
  assert.deepEqual(a, b);
});

test('innocent rumors always include a poisoner; poisoner rumors never do', () => {
  for (let s = 1; s <= 200; s++) {
    const g = { seed: s, names: NAMES.slice(0, 6 + (s % 7)) };
    const bad = poisoners(g);
    const alive = g.names.map((_, i) => i);
    alive.forEach(i => {
      const r = rumor(g, i, 1 + (s % 4), alive, bad);
      assert.ok(!r.includes(i));
      if (bad.includes(i)) assert.ok(r.every(x => !bad.includes(x)));
      else assert.ok(r.some(x => bad.includes(x)));
    });
  }
});

test('quick game ends when poisoners are caught or outnumber the rest', () => {
  const g = { seed: 5, names: NAMES.slice(0, 8) };
  const bad = poisoners(g);
  assert.equal(quickWinner(g, []), null);
  assert.equal(quickWinner(g, bad), 'town');
  const innocents = g.names.map((_, i) => i).filter(i => !bad.includes(i));
  assert.equal(quickWinner(g, innocents.slice(0, innocents.length - 1)), 'poison');
});
