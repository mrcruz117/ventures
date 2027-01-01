import type { FailureReason } from '../engine/centering.ts';
import type { Quad } from '../engine/geometry.ts';
import type { Photo } from '../engine/image.ts';

export type Background = 'wood' | 'felt' | 'paper' | 'playmat' | 'granite' | 'gingham' | 'gradient' | 'desk';

export interface ScanInfo {
  id: string;
  name: string;
  border: 'yellow' | 'silver';
  inset: { l: number; t: number; r: number; b: number };
}

export interface CardScan extends ScanInfo {
  image: Photo;
}

export interface Light {
  gain: number;
  gx: number;
  gy: number;
  vignette: number;
  tint: [number, number, number];
  glare: { x: number; y: number; radius: number; strength: number } | null;
}

export interface FixtureSpec {
  id: string;
  expect: 'measure' | FailureReason;
  face: { kind: 'front'; scan: string } | { kind: 'back' } | null;
  decoy?: 'square' | 'phone';
  size: { width: number; height: number };
  ratio: { leftRight: number; topBottom: number };
  pose: { cx: number; cy: number; heightPx: number; roll: number; tiltX: number; tiltY: number };
  background: Background;
  seed: number;
  light: Light;
  blurSigma: number;
  noise: number;
}

export interface Truth {
  leftRight: number;
  topBottom: number;
  bordersMm: { left: number; right: number; top: number; bottom: number };
  outline: Quad;
}
