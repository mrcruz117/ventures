export const JOINTS = ['nose', 'lShoulder', 'rShoulder', 'lHip', 'rHip', 'lKnee', 'rKnee', 'lAnkle', 'rAnkle'] as const;
export type Joint = (typeof JOINTS)[number];

export const MEDIAPIPE_INDEX: Record<Joint, number> = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28
};

export interface Point {
  x: number;
  y: number;
  v: number;
}

export interface PoseFrame {
  t: number;
  aspect: number;
  joints: Record<Joint, Point> | null;
}

export interface PoseSource {
  start(onFrame: (frame: PoseFrame) => void): Promise<void>;
  stop(): void;
}

export interface RawLandmark {
  x: number;
  y: number;
  visibility: number;
}

export function toPoseFrame(t: number, aspect: number, landmarks: readonly RawLandmark[] | undefined): PoseFrame {
  if (!landmarks || landmarks.length < 33) return { t, aspect, joints: null };
  const joints = {} as Record<Joint, Point>;
  for (const j of JOINTS) {
    const l = landmarks[MEDIAPIPE_INDEX[j]];
    joints[j] = l ? { x: l.x, y: l.y, v: l.visibility } : { x: 0, y: 0, v: 0 };
  }
  return { t, aspect, joints };
}

export type Side = 'l' | 'r';

export interface Leg {
  shoulder: Point;
  hip: Point;
  knee: Point;
  ankle: Point;
}

export function leg(joints: Record<Joint, Point>, side: Side): Leg {
  return side === 'l'
    ? { shoulder: joints.lShoulder, hip: joints.lHip, knee: joints.lKnee, ankle: joints.lAnkle }
    : { shoulder: joints.rShoulder, hip: joints.rHip, knee: joints.rKnee, ankle: joints.rAnkle };
}

const legVisibility = (l: Leg): number => Math.min(l.shoulder.v, l.hip.v, l.knee.v, l.ankle.v);

export function clearestLeg(joints: Record<Joint, Point>): { leg: Leg; visibility: number } {
  const l = leg(joints, 'l');
  const r = leg(joints, 'r');
  const lv = legVisibility(l);
  const rv = legVisibility(r);
  return lv >= rv ? { leg: l, visibility: lv } : { leg: r, visibility: rv };
}

export function distance(a: Point, b: Point, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}
