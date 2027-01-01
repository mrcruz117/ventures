import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DefinitionError, loadGame, parseGame } from '../src/engine/index.ts';
import { pigeonPanic } from '../src/games/pigeon-panic.ts';

type Json = Record<string, unknown>;
const base = (): Json => JSON.parse(JSON.stringify(pigeonPanic)) as Json;

function rejects(mutate: (g: Json) => void, field: string, problem: RegExp): void {
  const g = base();
  mutate(g);
  const r = loadGame(g);
  assert.equal(r.ok, false, `expected ${field} to be rejected`);
  if (r.ok) return;
  assert.ok(r.error instanceof DefinitionError);
  assert.equal(r.error.field, field);
  assert.ok(r.error.message.startsWith(`${field}: `), r.error.message);
  assert.match(r.error.message, problem);
}

test('the built-in dodge game loads', () => {
  const g = parseGame(pigeonPanic);
  assert.equal(g.romp, 1);
  assert.equal(g.type, 'dodge');
  assert.equal(g.things.length, 3);
  assert.deepEqual(parseGame(JSON.parse(JSON.stringify(g))), g);
});

test('a wrong field is rejected with a message naming it', () => {
  const rules = (g: Json): Json => g['rules'] as Json;
  const things = (g: Json): Json[] => g['things'] as Json[];
  const sprites = (g: Json): Record<string, { rows: string[] }> => g['sprites'] as Record<string, { rows: string[] }>;
  rejects((g) => { rules(g)['lives'] = 0; }, 'rules.lives', /whole number from 1 to 9/);
  rejects((g) => { rules(g)['seconds'] = 12.5; }, 'rules.seconds', /whole number/);
  rejects((g) => { rules(g)['seconds'] = '30'; }, 'rules.seconds', /whole number/);
  rejects((g) => { delete rules(g)['spawnEveryMs']; }, 'rules.spawnEveryMs', /missing/);
  rejects((g) => { things(g)[1]!['effect'] = 'explode'; }, 'things[1].effect', /"hit", "point"/);
  rejects((g) => { things(g)[2]!['sprite'] = 'toast'; }, 'things[2].sprite', /"toast"/);
  rejects((g) => { things(g)[0]!['colour'] = 'red'; }, 'things[0].colour', /not a known field/);
  rejects((g) => { delete things(g)[2]!['points']; }, 'things[2].points', /missing/);
  rejects((g) => { g['things'] = Array.from({ length: 13 }, () => things(g)[0]); }, 'things', /1 to 12/);
  rejects((g) => { g['things'] = things(g).filter((t) => t['effect'] !== 'hit'); }, 'things', /"hit"/);
  rejects((g) => { (g['hero'] as Json)['speed'] = -5; }, 'hero.speed', /whole number/);
  rejects((g) => { sprites(g)['kid']!.rows[3] = 'short'; }, 'sprites.kid.rows[3]', /16 pixels wide/);
  rejects((g) => { sprites(g)['bread']!.rows[2] = '...0bbbbbbbbz...'; }, 'sprites.bread.rows[2]', /"z"/);
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    rejects((g) => { (g['hero'] as Json)['sprite'] = name; }, 'hero.sprite', /is not in sprites/);
    rejects((g) => { things(g)[0]!['sprite'] = name; }, 'things[0].sprite', /is not in sprites/);
  }
  rejects((g) => { (g['palette'] as string[])[4] = 'purple'; }, 'palette[4]', /colour/);
  rejects((g) => { g['title'] = ''; }, 'title', /1 to 40/);
  rejects((g) => { g['type'] = 'maze'; }, 'type', /"dodge"/);
  rejects((g) => { g['romp'] = 2; }, 'romp', /version 2 is not supported/);
  rejects((g) => { g['cheats'] = true; }, 'cheats', /not a known field/);
});

test('non-objects are rejected, not crashed on', () => {
  for (const v of [null, 42, 'dodge', [], undefined]) {
    const r = loadGame(v);
    assert.equal(r.ok, false);
  }
});
