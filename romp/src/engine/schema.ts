export const FIELD_W = 360;
export const FIELD_H = 600;
export const TICKS_PER_SECOND = 60;
export const MAX_KINDS = 12;

export interface Sprite {
  rows: string[];
}

export type Effect = 'hit' | 'point';

export interface ThingKind {
  name: string;
  sprite: string;
  effect: Effect;
  size: number;
  fall: number;
  weight: number;
  points: number;
}

export interface DodgeRules {
  lives: number;
  seconds: number;
  spawnEveryMs: number;
  speedUpPercent: number;
}

export interface DodgeGame {
  romp: 1;
  type: 'dodge';
  title: string;
  palette: string[];
  sprites: Record<string, Sprite>;
  hero: { sprite: string; size: number; speed: number };
  things: ThingKind[];
  rules: DodgeRules;
}

export type GameDefinition = DodgeGame;

export class DefinitionError extends Error {
  readonly field: string;
  constructor(field: string, problem: string) {
    super(`${field || 'game'}: ${problem}`);
    this.field = field;
  }
}

export type LoadResult = { ok: true; game: GameDefinition } | { ok: false; error: DefinitionError };

type Obj = Record<string, unknown>;

const at = (base: string, key: string | number): string =>
  typeof key === 'number' ? `${base}[${key}]` : base ? `${base}.${key}` : key;

function object(v: unknown, path: string, keys: readonly string[] | null): Obj {
  if (v === undefined) throw new DefinitionError(path, 'is missing');
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new DefinitionError(path, 'must be an object');
  const o = v as Obj;
  if (keys) for (const k of Object.keys(o)) if (!keys.includes(k)) throw new DefinitionError(at(path, k), 'is not a known field');
  return o;
}

function int(o: Obj, path: string, key: string, min: number, max: number): number {
  const v = o[key];
  const p = at(path, key);
  if (v === undefined) throw new DefinitionError(p, 'is missing');
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    throw new DefinitionError(p, `must be a whole number from ${min} to ${max}`);
  return v;
}

function str(o: Obj, path: string, key: string, min: number, max: number): string {
  const v = o[key];
  const p = at(path, key);
  if (v === undefined) throw new DefinitionError(p, 'is missing');
  if (typeof v !== 'string' || v.trim().length < min || v.length > max)
    throw new DefinitionError(p, `must be text of ${min} to ${max} characters`);
  return v;
}

function oneOf<T extends string>(o: Obj, path: string, key: string, options: readonly T[]): T {
  const v = o[key];
  const p = at(path, key);
  if (v === undefined) throw new DefinitionError(p, 'is missing');
  const hit = options.find((x) => x === v);
  if (hit === undefined) throw new DefinitionError(p, `must be one of ${options.map((x) => `"${x}"`).join(', ')}`);
  return hit;
}

function list(o: Obj, path: string, key: string, min: number, max: number): unknown[] {
  const v = o[key];
  const p = at(path, key);
  if (v === undefined) throw new DefinitionError(p, 'is missing');
  if (!Array.isArray(v) || v.length < min || v.length > max)
    throw new DefinitionError(p, `must be a list of ${min} to ${max} items`);
  return v;
}

const COLOR = /^#[0-9a-f]{6}$/;
const SPRITE_ID = /^[a-z][a-z0-9-]{0,23}$/;
const PIXEL = '.0123456789abcdef';

function palette(o: Obj): string[] {
  return list(o, '', 'palette', 1, 16).map((c, i) => {
    if (typeof c !== 'string' || !COLOR.test(c)) throw new DefinitionError(at('palette', i), 'must be a colour like "#a1b2c3"');
    return c;
  });
}

function sprite(v: unknown, path: string, colors: number): Sprite {
  const o = object(v, path, ['rows']);
  const rows = list(o, path, 'rows', 8, 32);
  const n = rows.length;
  return {
    rows: rows.map((r, y) => {
      const p = at(at(path, 'rows'), y);
      if (typeof r !== 'string' || r.length !== n) throw new DefinitionError(p, `must be ${n} pixels wide to keep the sprite square`);
      for (const ch of r) {
        const idx = PIXEL.indexOf(ch);
        if (idx < 0 || idx > colors) throw new DefinitionError(p, `uses "${ch}", which is not "." or a palette colour 0–${(colors - 1).toString(16)}`);
      }
      return r;
    }),
  };
}

function sprites(o: Obj, colors: number): Record<string, Sprite> {
  const s = object(o['sprites'], 'sprites', null);
  const ids = Object.keys(s);
  if (ids.length < 1 || ids.length > MAX_KINDS + 1) throw new DefinitionError('sprites', `must have 1 to ${MAX_KINDS + 1} sprites`);
  const out: Record<string, Sprite> = {};
  for (const id of ids) {
    if (!SPRITE_ID.test(id)) throw new DefinitionError(at('sprites', id), 'name must be lowercase letters, digits or dashes');
    out[id] = sprite(s[id], at('sprites', id), colors);
  }
  return out;
}

function spriteRef(o: Obj, path: string, known: Record<string, Sprite>): string {
  const id = str(o, path, 'sprite', 1, 24);
  if (!Object.hasOwn(known, id)) throw new DefinitionError(at(path, 'sprite'), `names a sprite "${id}" that is not in sprites`);
  return id;
}

function thing(v: unknown, path: string, known: Record<string, Sprite>): ThingKind {
  const o = object(v, path, ['name', 'sprite', 'effect', 'size', 'fall', 'weight', 'points']);
  const effect = oneOf(o, path, 'effect', ['hit', 'point'] as const);
  return {
    name: str(o, path, 'name', 1, 24),
    sprite: spriteRef(o, path, known),
    effect,
    size: int(o, path, 'size', 12, 96),
    fall: int(o, path, 'fall', 20, 1200),
    weight: int(o, path, 'weight', 1, 20),
    points: effect === 'point' ? int(o, path, 'points', 1, 100) : o['points'] === undefined ? 0 : int(o, path, 'points', 0, 0),
  };
}

function dodge(o: Obj): DodgeGame {
  const colors = palette(o);
  const known = sprites(o, colors.length);
  const h = object(o['hero'], 'hero', ['sprite', 'size', 'speed']);
  const r = object(o['rules'], 'rules', ['lives', 'seconds', 'spawnEveryMs', 'speedUpPercent']);
  const things = list(o, '', 'things', 1, MAX_KINDS).map((t, i) => thing(t, at('things', i), known));
  if (!things.some((t) => t.effect === 'hit')) throw new DefinitionError('things', 'needs at least one thing with effect "hit" to dodge');
  return {
    romp: 1,
    type: 'dodge',
    title: str(o, '', 'title', 1, 40),
    palette: colors,
    sprites: known,
    hero: { sprite: spriteRef(h, 'hero', known), size: int(h, 'hero', 'size', 16, 96), speed: int(h, 'hero', 'speed', 60, 2400) },
    things,
    rules: {
      lives: int(r, 'rules', 'lives', 1, 9),
      seconds: int(r, 'rules', 'seconds', 5, 60),
      spawnEveryMs: int(r, 'rules', 'spawnEveryMs', 150, 3000),
      speedUpPercent: int(r, 'rules', 'speedUpPercent', 0, 200),
    },
  };
}

export function parseGame(v: unknown): GameDefinition {
  const o = object(v, '', ['romp', 'type', 'title', 'palette', 'sprites', 'hero', 'things', 'rules']);
  if (o['romp'] === undefined) throw new DefinitionError('romp', 'is missing');
  if (o['romp'] !== 1) throw new DefinitionError('romp', `version ${JSON.stringify(o['romp'])} is not supported; this player reads version 1`);
  const type = oneOf(o, '', 'type', ['dodge'] as const);
  switch (type) {
    case 'dodge':
      return dodge(o);
  }
}

export function loadGame(v: unknown): LoadResult {
  try {
    return { ok: true, game: parseGame(v) };
  } catch (e) {
    if (e instanceof DefinitionError) return { ok: false, error: e };
    throw e;
  }
}
