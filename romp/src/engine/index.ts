import { hashText } from './det.ts';
import { createDodge, type EndReason, type Game } from './dodge.ts';
import { inputs, type Recording } from './recording.ts';
import type { GameDefinition } from './schema.ts';

export * from './schema.ts';
export * from './recording.ts';
export { Rng, hashText } from './det.ts';
export { createDodge, FP, HERO_FLOOR, HURT_TICKS } from './dodge.ts';
export type { DodgeState, EndReason, Game, GameEvent, Thing } from './dodge.ts';

export function createGame(def: GameDefinition, seed: number): Game {
  switch (def.type) {
    case 'dodge':
      return createDodge(def, seed >>> 0);
  }
}

export const gameId = (def: GameDefinition): number => hashText(JSON.stringify(def));

export type Replay =
  | { ok: true; score: number; ticks: number; trace: number; end: EndReason }
  | { ok: false; problem: string };

export function replay(def: GameDefinition, rec: Recording): Replay {
  if (rec.game !== gameId(def)) return { ok: false, problem: 'recording is for a different game' };
  const g = createGame(def, rec.seed);
  for (const x of inputs(rec)) {
    if (g.state.over) return { ok: false, problem: 'recording runs past the end of the game' };
    g.step(x);
  }
  const end = g.state.over;
  if (!end) return { ok: false, problem: 'recording stops before the game ends' };
  return { ok: true, score: g.state.score, ticks: g.state.tick, trace: g.trace, end };
}
