import { clearestLeg, distance, type PoseFrame } from '../pose/pose.ts';

export const LIMITS = {
  minVisibility: 0.5,
  standAt: 1.85,
  sitAt: 1.35,
  maxGapMs: 1000,
  maxLostShare: 0.2,
  frameSlackMs: 250
} as const;

export type Phase = 'unknown' | 'down' | 'up';

export interface CounterState {
  start: number;
  phase: Phase;
  reps: number;
  height: number | null;
  shins: readonly number[];
  heights: readonly number[];
  lastSeen: number;
  maxGapMs: number;
  lostMs: number;
}

export type ChairStandResult = { verdict: 'clear'; reps: number } | { verdict: 'unclear' };

export function startCounter(start: number): CounterState {
  return { start, phase: 'unknown', reps: 0, height: null, shins: [], heights: [], lastSeen: start, maxGapMs: 0, lostMs: 0 };
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

const keepLast = (xs: readonly number[], x: number, n: number): number[] => [...xs, x].slice(-n);

function seen(s: CounterState, t: number): Pick<CounterState, 'lastSeen' | 'maxGapMs' | 'lostMs'> {
  const gap = Math.max(0, t - s.lastSeen);
  return { lastSeen: t, maxGapMs: Math.max(s.maxGapMs, gap), lostMs: s.lostMs + Math.max(0, gap - LIMITS.frameSlackMs) };
}

export function hipHeight(frame: PoseFrame): { height: number; shin: number } | null {
  if (!frame.joints) return null;
  const { leg, visibility } = clearestLeg(frame.joints);
  if (visibility < LIMITS.minVisibility) return null;
  const shin = distance(leg.knee, leg.ankle, frame.aspect);
  if (shin <= 0) return null;
  return { height: leg.ankle.y - leg.hip.y, shin };
}

export function step(s: CounterState, frame: PoseFrame): CounterState {
  const m = hipHeight(frame);
  if (!m) return s;
  const shins = keepLast(s.shins, m.shin, 15);
  const heights = keepLast(s.heights, m.height / median(shins), 3);
  const height = median(heights);
  const base = { ...s, ...seen(s, frame.t), shins, heights, height };
  if (s.phase === 'unknown') return { ...base, phase: height >= LIMITS.standAt ? 'up' : 'down' };
  if (s.phase === 'down' && height >= LIMITS.standAt) return { ...base, phase: 'up', reps: s.reps + 1 };
  if (s.phase === 'up' && height <= LIMITS.sitAt) return { ...base, phase: 'down' };
  return base;
}

export function finish(s: CounterState, end: number): ChairStandResult {
  const { maxGapMs, lostMs } = seen(s, end);
  const span = Math.max(1, end - s.start);
  const clear = maxGapMs <= LIMITS.maxGapMs && lostMs / span <= LIMITS.maxLostShare;
  return clear ? { verdict: 'clear', reps: s.reps } : { verdict: 'unclear' };
}

export function countChairStands(frames: readonly PoseFrame[], window: { start: number; end: number }): ChairStandResult {
  const inside = frames.filter((f) => f.t >= window.start && f.t <= window.end);
  return finish(inside.reduce(step, startCounter(window.start)), window.end);
}
