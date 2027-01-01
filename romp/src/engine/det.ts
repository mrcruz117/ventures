export const FP = 256;

export const toFixed = (px: number): number => px * FP;

export const perTick = (pxPerSecond: number, ticksPerSecond: number): number => Math.trunc((pxPerSecond * FP) / ticksPerSecond);

export const idiv = (a: number, b: number): number => Math.trunc(a / b);

export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  get state(): number {
    return this.s;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  below(n: number): number {
    return this.next() % n;
  }
}

export class Hash {
  private h = 0x811c9dc5;
  add(n: number): void {
    let v = n | 0;
    for (let i = 0; i < 4; i++) {
      this.h = Math.imul(this.h ^ (v & 0xff), 0x01000193);
      v >>>= 8;
    }
  }
  get value(): number {
    return this.h >>> 0;
  }
}

export function hashText(s: string): number {
  const h = new Hash();
  for (let i = 0; i < s.length; i++) h.add(s.charCodeAt(i));
  return h.value;
}
