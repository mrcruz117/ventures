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

export interface Window {
  start: number;
  end: number;
}

export interface CounterState {
  start: number;
  end: number;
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

export function startCounter({ start, end }: Window): CounterState {
  return { start, end, phase: 'unknown', reps: 0, height: null, shins: [], heights: [], lastSeen: start, maxGapMs: 0, lostMs: 0 };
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
  if (frame.t < s.start || frame.t > s.end) return s;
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

const tooMuchLost = (s: CounterState, at: number): boolean => {
  const { maxGapMs, lostMs } = seen(s, at);
  return maxGapMs > LIMITS.maxGapMs || lostMs > LIMITS.maxLostShare * Math.max(1, s.end - s.start);
};

export function alreadyLost(s: CounterState, now: number): boolean {
  return tooMuchLost(s, Math.min(now, s.end));
}

export function finish(s: CounterState): ChairStandResult {
  return tooMuchLost(s, s.end) ? { verdict: 'unclear' } : { verdict: 'clear', reps: s.reps };
}

export function countChairStands(frames: readonly PoseFrame[], window: Window): ChairStandResult {
  return finish(frames.reduce(step, startCounter(window)));
}
