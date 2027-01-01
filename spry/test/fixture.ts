import fs from 'node:fs';
import path from 'node:path';
import { JOINTS, type Joint, type Point, type PoseFrame } from '../src/pose/pose.ts';
import type { ChairStandResult } from '../src/chair/counter.ts';

export interface Fixture {
  name: string;
  about: string;
  source: string;
  countedBy: string;
  counted: number;
  expect: ChairStandResult;
  window: { start: number; end: number };
  aspect: number;
  frames: PoseFrame[];
}

type Packed = Omit<Fixture, 'frames'> & { frames: [number, number[] | null][] };

const DIR = path.join(import.meta.dirname, 'fixtures');
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

const pack = (joints: Record<Joint, Point> | null): number[] | null => joints && JOINTS.flatMap((j) => [r3(joints[j].x), r3(joints[j].y), r3(joints[j].v)]);

export function writeFixture({ frames, ...head }: Fixture): void {
  const lines = [
    '{',
    ...Object.entries(head).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)},`),
    '"frames": [',
    frames.map((fr) => JSON.stringify([Math.round(fr.t), pack(fr.joints)])).join(',\n'),
    ']}'
  ];
  fs.writeFileSync(path.join(DIR, `${head.name}.json`), lines.join('\n') + '\n');
}

export function readFixture(name: string): Fixture {
  const p = JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), 'utf8')) as Packed;
  return {
    ...p,
    frames: p.frames.map(([t, flat]) => ({
      t,
      aspect: p.aspect,
      joints: flat && (Object.fromEntries(JOINTS.map((j, i) => [j, { x: flat[i * 3] ?? 0, y: flat[i * 3 + 1] ?? 0, v: flat[i * 3 + 2] ?? 0 }])) as Record<Joint, Point>)
    }))
  };
}

export const fixtureNames = (): string[] => fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
