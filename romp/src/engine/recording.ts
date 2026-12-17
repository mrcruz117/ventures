import { FIELD_W } from './schema.ts';

export type Input = number | null;

export const normalizeInput = (x: Input): Input =>
  x === null || !Number.isFinite(x) ? null : Math.min(FIELD_W, Math.max(0, Math.round(x)));

export interface Recording {
  v: 1;
  game: number;
  seed: number;
  ticks: number;
  moves: Array<[tick: number, x: Input]>;
}

export class Recorder {
  private readonly moves: Array<[number, Input]> = [];
  private last: Input = null;
  private tick = 0;
  private readonly game: number;
  private readonly seed: number;
  constructor(game: number, seed: number) {
    this.game = game;
    this.seed = seed;
  }

  push(raw: Input): void {
    const x = normalizeInput(raw);
    if (x !== this.last) {
      this.moves.push([this.tick, x]);
      this.last = x;
    }
    this.tick++;
  }

  finish(): Recording {
    return { v: 1, game: this.game, seed: this.seed, ticks: this.tick, moves: this.moves.map(([t, x]) => [t, x]) };
  }
}

export function* inputs(r: Recording): Generator<Input> {
  let x: Input = null;
  let i = 0;
  for (let t = 0; t < r.ticks; t++) {
    const m = r.moves[i];
    if (m && m[0] === t) {
      x = m[1];
      i++;
    }
    yield x;
  }
}

function putVarint(out: number[], n: number): void {
  let v = n;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toB64(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0, b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    if (b !== undefined) s += B64[(n >> 6) & 63]!;
    if (c !== undefined) s += B64[n & 63]!;
  }
  return s;
}

function fromB64(s: string): number[] {
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('recording: bad character');
    buf = ((buf << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

export function encodeRecording(r: Recording): string {
  const bytes: number[] = [];
  putVarint(bytes, r.game >>> 0);
  putVarint(bytes, r.seed >>> 0);
  putVarint(bytes, r.ticks);
  putVarint(bytes, r.moves.length);
  let prev = 0;
  for (const [t, x] of r.moves) {
    putVarint(bytes, t - prev);
    putVarint(bytes, x === null ? 0 : x + 1);
    prev = t;
  }
  return 'r1.' + toB64(bytes);
}

export function decodeRecording(s: string): Recording {
  if (!s.startsWith('r1.')) throw new Error('recording: unknown version');
  const bytes = fromB64(s.slice(3));
  let i = 0;
  const read = (): number => {
    let n = 0, mul = 1;
    for (;;) {
      const b = bytes[i++];
      if (b === undefined) throw new Error('recording: truncated');
      n += (b & 0x7f) * mul;
      if (b < 0x80) return n;
      mul *= 128;
      if (mul > 2 ** 35) throw new Error('recording: number too long');
    }
  };
  const game = read(), seed = read(), ticks = read(), count = read();
  if (count > ticks) throw new Error('recording: more moves than ticks');
  const moves: Array<[number, Input]> = [];
  let t = 0;
  for (let k = 0; k < count; k++) {
    const dt = read();
    if (k > 0 && dt === 0) throw new Error('recording: moves out of order');
    t += dt;
    if (t >= ticks) throw new Error('recording: move after the end');
    const x = read();
    moves.push([t, x === 0 ? null : x - 1]);
  }
  if (i !== bytes.length) throw new Error('recording: trailing data');
  return { v: 1, game, seed, ticks, moves };
}
