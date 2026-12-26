import { clearestLeg, distance, type PoseFrame, type Point } from '../pose/pose.ts';

export type Framing = 'nobody' | 'partly' | 'facing' | 'good';

export const FRAMING = { minVisibility: 0.6, margin: 0.02, maxShoulderSpread: 0.45, steadyMs: 1500 } as const;

const inView = (p: Point): boolean => p.v >= FRAMING.minVisibility && p.x >= FRAMING.margin && p.x <= 1 - FRAMING.margin && p.y >= FRAMING.margin && p.y <= 1 - FRAMING.margin;

export function framing(frame: PoseFrame): Framing {
  const j = frame.joints;
  if (!j) return 'nobody';
  const { leg } = clearestLeg(j);
  if (![j.nose, leg.shoulder, leg.hip, leg.knee, leg.ankle].every(inView)) return 'partly';
  const torso = distance(leg.shoulder, leg.hip, frame.aspect);
  const spread = Math.abs(j.lShoulder.x - j.rShoulder.x) * frame.aspect;
  return spread > FRAMING.maxShoulderSpread * torso ? 'facing' : 'good';
}

export interface Steadiness {
  framing: Framing;
  goodSince: number | null;
  ready: boolean;
}

export const unsteady: Steadiness = { framing: 'nobody', goodSince: null, ready: false };

export function watchFraming(s: Steadiness, frame: PoseFrame): Steadiness {
  const now = framing(frame);
  if (now !== 'good') return { framing: now, goodSince: null, ready: false };
  const goodSince = s.goodSince ?? frame.t;
  return { framing: now, goodSince, ready: frame.t - goodSince >= FRAMING.steadyMs };
}
