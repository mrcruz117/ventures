import { FP, Hash, Rng, idiv, perTick, toFixed } from './det.ts';
import { normalizeInput, type Input } from './recording.ts';
import { FIELD_H, FIELD_W, TICKS_PER_SECOND, type DodgeGame } from './schema.ts';

export const HERO_FLOOR = 64;
export const HURT_TICKS = 60;
const MIN_SPAWN_TICKS = 10;

export interface Thing {
  id: number;
  kind: number;
  x: number;
  y: number;
  vy: number;
  size: number;
}

export type EndReason = 'lives' | 'time';

export interface DodgeState {
  tick: number;
  heroX: number;
  heroY: number;
  heroSize: number;
  lives: number;
  score: number;
  hurtUntil: number;
  things: Thing[];
  nextSpawn: number;
  nextId: number;
  over: EndReason | null;
}

export type GameEvent =
  | { type: 'hit'; x: number; y: number }
  | { type: 'point'; points: number; x: number; y: number }
  | { type: 'dodge' }
  | { type: 'end'; reason: EndReason };

export interface Game {
  readonly def: DodgeGame;
  readonly seed: number;
  readonly state: Readonly<DodgeState>;
  readonly trace: number;
  step(input: Input): GameEvent[];
}

const overlap = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 && b0 < a1;

export function createDodge(def: DodgeGame, seed: number): Game {
  const rng = new Rng(seed);
  const hash = new Hash();
  const W = toFixed(FIELD_W);
  const heroSize = toFixed(def.hero.size);
  const heroSpeed = perTick(def.hero.speed, TICKS_PER_SECOND);
  const endTick = def.rules.seconds * TICKS_PER_SECOND;
  const baseSpawn = Math.max(MIN_SPAWN_TICKS, idiv(def.rules.spawnEveryMs * TICKS_PER_SECOND, 1000));
  const totalWeight = def.things.reduce((s, t) => s + t.weight, 0);
  const s: DodgeState = {
    tick: 0,
    heroX: idiv(W, 2),
    heroY: toFixed(FIELD_H - HERO_FLOOR) - idiv(heroSize, 2),
    heroSize,
    lives: def.rules.lives,
    score: 0,
    hurtUntil: 0,
    things: [],
    nextSpawn: 30,
    nextId: 1,
    over: null,
  };

  const factor = (): number => 1000 + idiv(def.rules.speedUpPercent * 10 * s.tick, 10 * TICKS_PER_SECOND);

  const pickKind = (): number => {
    let r = rng.below(totalWeight);
    for (let k = 0; k < def.things.length; k++) {
      r -= def.things[k]!.weight;
      if (r < 0) return k;
    }
    return 0;
  };

  const record = (): void => {
    hash.add(s.tick);
    hash.add(s.heroX);
    hash.add(s.lives);
    hash.add(s.score);
    hash.add(s.things.length);
    for (const t of s.things) {
      hash.add(t.id);
      hash.add(t.x);
      hash.add(t.y);
    }
    hash.add(rng.state);
  };

  const step = (raw: Input): GameEvent[] => {
    const input = normalizeInput(raw);
    if (s.over) return [];
    const events: GameEvent[] = [];
    s.tick++;

    const half = idiv(heroSize, 2);
    if (input !== null) {
      const target = Math.min(W - half, Math.max(half, toFixed(input)));
      const d = target - s.heroX;
      s.heroX += Math.max(-heroSpeed, Math.min(heroSpeed, d));
    }

    const f = factor();
    if (s.tick >= s.nextSpawn) {
      const kind = pickKind();
      const k = def.things[kind]!;
      const size = toFixed(k.size);
      s.things.push({ id: s.nextId++, kind, size, x: rng.below(W - size + 1), y: -size, vy: Math.max(1, idiv(perTick(k.fall, TICKS_PER_SECOND) * f, 1000)) });
      s.nextSpawn = s.tick + Math.max(MIN_SPAWN_TICKS, idiv(baseSpawn * 1000, f));
    }

    const inH = idiv(heroSize, 5);
    const hx0 = s.heroX - half + inH, hx1 = s.heroX + half - inH;
    const hy0 = s.heroY - half + inH, hy1 = s.heroY + half - inH;
    const floor = toFixed(FIELD_H);
    const kept: Thing[] = [];
    for (const t of s.things) {
      t.y += t.vy;
      const k = def.things[t.kind]!;
      const inT = idiv(t.size, 5);
      const touching = overlap(t.x + inT, t.x + t.size - inT, hx0, hx1) && overlap(t.y + inT, t.y + t.size - inT, hy0, hy1);
      if (touching && k.effect === 'point') {
        s.score += k.points;
        events.push({ type: 'point', points: k.points, x: t.x + idiv(t.size, 2), y: t.y + idiv(t.size, 2) });
        continue;
      }
      if (touching && k.effect === 'hit' && s.tick >= s.hurtUntil) {
        s.lives--;
        s.hurtUntil = s.tick + HURT_TICKS;
        events.push({ type: 'hit', x: t.x + idiv(t.size, 2), y: t.y + idiv(t.size, 2) });
        continue;
      }
      if (t.y >= floor) {
        if (k.effect === 'hit') {
          s.score++;
          events.push({ type: 'dodge' });
        }
        continue;
      }
      kept.push(t);
    }
    s.things = kept;

    if (s.lives <= 0) s.over = 'lives';
    else if (s.tick >= endTick) s.over = 'time';
    if (s.over) events.push({ type: 'end', reason: s.over });
    record();
    return events;
  };

  return {
    def,
    seed,
    state: s,
    get trace() {
      return hash.value;
    },
    step,
  };
}

export { FP };
