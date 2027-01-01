import type { Joint } from './pose/pose.ts';

export type Vec = { x: number; y: number };
export type Figure = Record<'ankle' | 'knee' | 'hip' | 'shoulder' | 'nose', Vec>;

export const SEGMENTS = { shin: 1, thigh: 1.05, torso: 1.25 } as const;

const deg = Math.PI / 180;
const ease = (p: number): number => p * p * (3 - 2 * p);

export function chairStandFigure(rise: number): Figure {
  const p = Math.min(1, Math.max(0, rise));
  const shinTilt = (15 * Math.sin(Math.PI * p) + 3 * p) * deg;
  const thighTilt = 85 * (1 - ease(p)) * deg;
  const trunkLean = (10 * (1 - p) + 35 * Math.sin(Math.PI * p)) * deg;
  const ankle = { x: 0, y: 0 };
  const knee = { x: ankle.x + SEGMENTS.shin * Math.sin(shinTilt), y: ankle.y + SEGMENTS.shin * Math.cos(shinTilt) };
  const hip = { x: knee.x - SEGMENTS.thigh * Math.sin(thighTilt), y: knee.y + SEGMENTS.thigh * Math.cos(thighTilt) };
  const shoulder = { x: hip.x + SEGMENTS.torso * Math.sin(trunkLean), y: hip.y + SEGMENTS.torso * Math.cos(trunkLean) };
  const nose = { x: shoulder.x + 0.3 + 0.2 * Math.sin(trunkLean), y: shoulder.y + 0.42 };
  return { ankle, knee, hip, shoulder, nose };
}

export const NEAR_SIDE: Record<keyof Figure, Joint> = { ankle: 'lAnkle', knee: 'lKnee', hip: 'lHip', shoulder: 'lShoulder', nose: 'nose' };
export const FAR_SIDE: Record<Exclude<keyof Figure, 'nose'>, Joint> = { ankle: 'rAnkle', knee: 'rKnee', hip: 'rHip', shoulder: 'rShoulder' };
