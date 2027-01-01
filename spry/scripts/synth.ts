import { chairStandFigure, FAR_SIDE, NEAR_SIDE, type Figure } from '../src/figure.ts';
import type { Joint, Point, PoseFrame } from '../src/pose/pose.ts';
import { writeFixture } from '../test/fixture.ts';

type Segment = [ms: number, rise: number];
type Dropout = { from: number; to: number; kind: 'gone' | 'nearHidden' };

interface Plan {
  name: string;
  about: string;
  reps: number;
  visible: boolean;
  fps: number;
  aspect: number;
  noise: number;
  seed: number;
  dropouts: Dropout[];
  moves: Segment[];
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rep = (rise: number, hold: number, down: number, rest: number): Segment[] => [[rise, 1], [hold, 1], [down, 0], [rest, 0]];
const half = (rise: number, peak: number, down: number, rest: number): Segment[] => [[rise, peak], [down, 0], [rest, 0]];
const times = (n: number, f: (i: number) => Segment[]): Segment[] => Array.from({ length: n }, (_, i) => f(i)).flat();

function riseAt(moves: Segment[], t: number): number {
  let at = 0;
  let from = 0;
  for (const [ms, to] of moves) {
    if (t < at + ms) {
      const k = (t - at) / ms;
      return from + (to - from) * k * k * (3 - 2 * k);
    }
    at += ms;
    from = to;
  }
  return from;
}

function render(plan: Plan): PoseFrame[] {
  const rand = rng(plan.seed);
  const gauss = (): number => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const scale = plan.aspect < 1 ? 0.15 : 0.2;
  const origin = { x: 0.5, y: 0.9 };
  const frames: PoseFrame[] = [];
  for (let t = 0; t <= 30000; t += 1000 / plan.fps) {
    const ts = Math.round(t + gauss() * 6);
    const drop = plan.dropouts.find((d) => ts >= d.from && ts < d.to);
    if (drop?.kind === 'gone') {
      frames.push({ t: ts, aspect: plan.aspect, joints: null });
      continue;
    }
    const fig = chairStandFigure(riseAt(plan.moves, ts));
    const sway = 0.04 * Math.sin(ts / 1700);
    const place = (x: number, y: number, v: number): Point => ({
      x: origin.x + ((x + sway) * scale) / plan.aspect + gauss() * plan.noise,
      y: origin.y - y * scale + gauss() * plan.noise,
      v: Math.min(1, Math.max(0, v + gauss() * 0.03))
    });
    const nearV = drop?.kind === 'nearHidden' ? 0.3 : 0.95;
    const joints = {} as Record<Joint, Point>;
    for (const k of Object.keys(NEAR_SIDE) as (keyof Figure)[]) joints[NEAR_SIDE[k]] = place(fig[k].x, fig[k].y, k === 'nose' ? 0.98 : nearV);
    for (const k of Object.keys(FAR_SIDE) as (keyof typeof FAR_SIDE)[]) joints[FAR_SIDE[k]] = place(fig[k].x + 0.04, fig[k].y + 0.02, 0.7);
    frames.push({ t: ts, aspect: plan.aspect, joints });
  }
  return frames;
}

const PORTRAIT = 9 / 16;
const plans: Plan[] = [
  { name: 'synthetic-steady-14', about: 'Even pace, 14 full stands, portrait phone.', reps: 14, visible: true, fps: 15, aspect: PORTRAIT, noise: 0.004, seed: 1, dropouts: [], moves: [[800, 0], ...times(14, () => rep(750, 300, 700, 300))] },
  { name: 'synthetic-fast-21', about: 'Fast and fit, 21 stands at 20 fps.', reps: 21, visible: true, fps: 20, aspect: PORTRAIT, noise: 0.004, seed: 2, dropouts: [], moves: [[400, 0], ...times(21, () => rep(500, 150, 500, 250))] },
  { name: 'synthetic-tiring-9', about: 'Starts quick, slows down as the legs tire: 9 stands.', reps: 9, visible: true, fps: 15, aspect: PORTRAIT, noise: 0.005, seed: 3, dropouts: [], moves: [[600, 0], ...times(9, (i) => rep(900 + i * 140, 250, 800 + i * 60, 300 + i * 80))] },
  {
    name: 'synthetic-half-stands-10',
    about: '10 full stands with 3 half-stands mixed in, which must not count.',
    reps: 10,
    visible: true,
    fps: 15,
    aspect: PORTRAIT,
    noise: 0.005,
    seed: 4,
    dropouts: [],
    moves: [[500, 0], ...times(4, () => rep(800, 250, 750, 300)), ...half(700, 0.42, 600, 400), ...times(3, () => rep(800, 250, 750, 300)), ...half(600, 0.35, 600, 300), ...half(700, 0.45, 700, 400), ...times(3, () => rep(850, 250, 750, 300))]
  },
  {
    name: 'synthetic-messy-12',
    about: 'Messy: landscape phone, heavy jitter, four short tracking blips, near leg hidden for 3 s, a 2 s rest standing up. 12 stands.',
    reps: 12,
    visible: true,
    fps: 12,
    aspect: 16 / 9,
    noise: 0.01,
    seed: 5,
    dropouts: [
      { from: 3000, to: 3400, kind: 'gone' },
      { from: 7200, to: 7800, kind: 'gone' },
      { from: 11000, to: 14000, kind: 'nearHidden' },
      { from: 19000, to: 19500, kind: 'gone' },
      { from: 24600, to: 25200, kind: 'gone' }
    ],
    moves: [[700, 0], ...times(6, () => rep(800, 300, 800, 350)), [800, 1], [2000, 1], [800, 0], [300, 0], ...times(5, () => rep(850, 300, 800, 400))]
  },
  {
    name: 'synthetic-walked-out',
    about: 'Steps out of view for 3 s mid-test: the result must be "couldn\'t see you", not a number.',
    reps: 13,
    visible: false,
    fps: 15,
    aspect: PORTRAIT,
    noise: 0.004,
    seed: 6,
    dropouts: [{ from: 15000, to: 18000, kind: 'gone' }],
    moves: [[500, 0], ...times(13, () => rep(800, 300, 750, 350))]
  },
  { name: 'synthetic-starts-standing-11', about: 'Still standing at "go"; sits, then 11 full stands.', reps: 11, visible: true, fps: 15, aspect: PORTRAIT, noise: 0.004, seed: 7, dropouts: [], moves: [[0, 1], [300, 1], [900, 0], [300, 0], ...times(11, () => rep(850, 300, 800, 350))] }
];

for (const p of plans) {
  writeFixture({
    name: p.name,
    about: p.about,
    source: 'Synthetic: generated by spry/scripts/synth.ts from the side-on figure model, with landmark jitter, visibility noise and dropouts.',
    countedBy: 'By construction: the script places each full stand.',
    counted: p.reps,
    expect: p.visible ? { verdict: 'clear', reps: p.reps } : { verdict: 'unclear' },
    window: { start: 0, end: 30000 },
    aspect: p.aspect,
    frames: render(p)
  });
  const total = p.moves.reduce((a, [ms]) => a + ms, 0);
  console.log(`${p.name}: moves last ${(total / 1000).toFixed(1)} s`);
}
