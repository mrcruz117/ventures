import { FIELD_W, FP, Recorder, Rng, createGame, encodeRecording, gameId, type DodgeGame, type Input } from '../src/engine/index.ts';

export type Style = 'idle' | 'wander' | 'dodger';

export interface Play { style: Style; seed: number; recording: string; score: number; ticks: number; trace: number }

export function botPlay(def: DodgeGame, seed: number, style: Style): Play {
  const g = createGame(def, seed);
  const rec = new Recorder(gameId(def), seed);
  const brain = new Rng(seed ^ 0x5bd1e995);
  let target: Input = null;
  while (!g.state.over) {
    const s = g.state;
    if (style === 'wander' && brain.below(20) === 0) target = brain.below(FIELD_W + 1);
    if (style === 'dodger' && s.tick % 4 === 0) {
      const hx = s.heroX / FP;
      let best = hx, bestRisk = Infinity;
      for (let x = 20; x <= FIELD_W - 20; x += 20) {
        let risk = Math.abs(x - hx) * 0.02;
        for (const t of s.things) {
          const kind = def.things[t.kind]!;
          const cx = (t.x + t.size / 2) / FP, cy = (t.y + t.size / 2) / FP;
          if (cy < 250) continue;
          const near = Math.abs(cx - x) < 50;
          if (near) risk += kind.effect === 'hit' ? 10 : -4;
        }
        if (risk < bestRisk) { bestRisk = risk; best = x; }
      }
      target = Math.round(best + brain.below(7) - 3);
    }
    rec.push(target);
    g.step(target);
  }
  const r = rec.finish();
  return { style, seed, recording: encodeRecording(r), score: g.state.score, ticks: g.state.tick, trace: g.trace };
}
