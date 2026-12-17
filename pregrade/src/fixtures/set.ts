import { cardOutline, poseHomography } from './render.ts';
import { rng, type Rng } from './rng.ts';
import { SCANS } from './scans.ts';
import type { Background, FixtureSpec, Light } from './types.ts';

const BACKGROUNDS: readonly Background[] = ['wood', 'felt', 'paper', 'playmat', 'granite', 'gingham', 'gradient', 'desk'];
const SIZES = [{ width: 960, height: 1280 }, { width: 960, height: 1280 }, { width: 1080, height: 1440 }, { width: 1280, height: 960 }];

export const FRONT_COUNT = 64;
const FIRST_FRONTS = 50;
export const BACK_COUNT = 16;

function light(r: Rng, size: { width: number; height: number }, glare: boolean): Light {
  const warm = r.range(-0.08, 0.08);
  return {
    gain: r.range(0.78, 1.08),
    gx: r.range(-0.3, 0.3),
    gy: r.range(-0.3, 0.3),
    vignette: r.range(0, 0.5),
    tint: [1 + warm, 1, 1 - warm],
    glare: glare ? { x: r.range(0.3, 0.7) * size.width, y: r.range(0.3, 0.7) * size.height, radius: r.range(40, 120), strength: r.range(25, 60) } : null,
  };
}

function pose(r: Rng, size: { width: number; height: number }, mode: 'inside' | 'cropped'): FixtureSpec['pose'] {
  for (let attempt = 0; ; attempt++) {
    const tilt = r.range(0, 20), dir = r.range(0, 2 * Math.PI);
    const p = {
      cx: size.width * r.range(0.35, 0.65),
      cy: size.height * r.range(0.35, 0.65),
      heightPx: size.height * (size.height > size.width ? r.range(0.5, 0.8) : r.range(0.6, 0.85)),
      roll: r.range(-20, 20),
      tiltX: tilt * Math.cos(dir),
      tiltY: tilt * Math.sin(dir),
    };
    if (mode === 'cropped') {
      const side = r.int(0, 3);
      const out = r.range(0.2, 0.4);
      if (side === 0) p.cx = 0.716 * p.heightPx * (0.5 - out);
      if (side === 1) p.cx = size.width - 0.716 * p.heightPx * (0.5 - out);
      if (side === 2) p.cy = p.heightPx * (0.5 - out);
      if (side === 3) p.cy = size.height - p.heightPx * (0.5 - out);
      return p;
    }
    const q = cardOutline(poseHomography({ size, pose: p }));
    const m = 0.03 * Math.min(size.width, size.height);
    if (q.every((c) => c.x > m && c.y > m && c.x < size.width - m && c.y < size.height - m)) return p;
    if (attempt > 200) throw new Error('pose search failed');
  }
}

function base(r: Rng, id: string, seed: number): Omit<FixtureSpec, 'expect' | 'face' | 'ratio' | 'pose'> {
  const size = r.pick(SIZES);
  return {
    id,
    size,
    background: r.pick(BACKGROUNDS),
    seed,
    light: light(r, size, r.next() < 0.25),
    blurSigma: r.range(0.3, 1.1),
    noise: r.range(1.5, 5),
  };
}

export function fixtureSpecs(): FixtureSpec[] {
  const specs: FixtureSpec[] = [];
  const r = rng(114);
  const front = (i: number): void => {
    const scan = SCANS[i % SCANS.length]!;
    const b = base(r, `front-${String(i + 1).padStart(2, '0')}-${scan.id}`, 1000 + i);
    if (scan.border === 'silver' && b.background === 'paper') b.background = 'desk';
    specs.push({ ...b, expect: 'measure', face: { kind: 'front', scan: scan.id }, ratio: { leftRight: r.range(30, 70), topBottom: r.range(30, 70) }, pose: pose(r, b.size, 'inside') });
  };
  for (let i = 0; i < FIRST_FRONTS; i++) front(i);
  for (let i = 0; i < BACK_COUNT; i++) {
    const b = base(r, `back-${String(i + 1).padStart(2, '0')}`, 2000 + i);
    specs.push({ ...b, expect: 'measure', face: { kind: 'back' }, ratio: { leftRight: r.range(15, 85), topBottom: r.range(15, 85) }, pose: pose(r, b.size, 'inside') });
  }
  for (let i = 0; i < 4; i++) {
    const b = base(r, `blurred-${i + 1}`, 3000 + i);
    specs.push({ ...b, blurSigma: r.range(5, 10), expect: 'blurred', face: { kind: 'front', scan: SCANS[(i * 3) % SCANS.length]!.id }, ratio: { leftRight: 50, topBottom: 50 }, pose: pose(r, b.size, 'inside') });
  }
  for (let i = 0; i < 4; i++) {
    const b = base(r, `cropped-${i + 1}`, 4000 + i);
    specs.push({ ...b, expect: 'cropped', face: i === 3 ? { kind: 'back' } : { kind: 'front', scan: SCANS[(i * 4 + 1) % SCANS.length]!.id }, ratio: { leftRight: 50, topBottom: 50 }, pose: pose(r, b.size, 'cropped') });
  }
  const decoys = [undefined, undefined, 'square', 'phone'] as const;
  for (let i = 0; i < 4; i++) {
    const b = base(r, `no-card-${i + 1}`, 5000 + i);
    const decoy = decoys[i];
    const p = { cx: b.size.width / 2, cy: b.size.height / 2, heightPx: Math.min(b.size.width, b.size.height) * 0.45, roll: r.range(-15, 15), tiltX: 5, tiltY: -4 };
    specs.push({ ...b, expect: 'no-card', face: null, ...(decoy ? { decoy } : {}), ratio: { leftRight: 50, topBottom: 50 }, pose: p });
  }
  for (let i = FIRST_FRONTS; i < FRONT_COUNT; i++) front(i);
  const silver = SCANS.filter((s) => s.border === 'silver');
  for (let i = 0; i < 4; i++) {
    const b = base(r, `low-contrast-${i + 1}`, 6000 + i);
    specs.push({ ...b, background: 'paper', expect: 'low-contrast', face: { kind: 'front', scan: silver[i % silver.length]!.id }, ratio: { leftRight: r.range(30, 70), topBottom: r.range(30, 70) }, pose: pose(r, b.size, 'inside') });
  }
  return specs;
}
