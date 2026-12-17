export const GRAVITY = 9.80665;
export const DEFAULT_POISSON_RATIO = 0.3;

export type IsostressErrorCode =
  | 'INVALID_MODEL'
  | 'INVALID_LOAD_SET'
  | 'MECHANISM'
  | 'SOLVER_ERROR';

export class IsostressError extends Error {
  readonly code: IsostressErrorCode;

  constructor(code: IsostressErrorCode, message: string) {
    super(message);
    this.name = 'IsostressError';
    this.code = code;
  }
}

export interface DofVector {
  dx: number;
  dy: number;
  dz: number;
  rx: number;
  ry: number;
  rz: number;
}

export interface ForceVector {
  fx: number;
  fy: number;
  fz: number;
  mx: number;
  my: number;
  mz: number;
}

export interface PipeNode {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface PipeElement {
  id: string;
  startNodeId: string;
  endNodeId: string;
  od: number;
  wall: number;
  E: number;
  nu?: number;
  density: number;
  thermalExpansion: number;
  fluidWeightPerLength?: number;
  insulationWeightPerLength?: number;
}

export interface Anchor {
  nodeId: string;
  imposedDisplacement?: Partial<DofVector>;
}

export interface PipeModel {
  nodes: PipeNode[];
  elements: PipeElement[];
  anchors: Anchor[];
}

export interface ImposedDisplacement {
  nodeId: string;
  dx?: number;
  dy?: number;
  dz?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

export interface NodalLoad {
  nodeId: string;
  fx?: number;
  fy?: number;
  fz?: number;
  mx?: number;
  my?: number;
  mz?: number;
}

export interface LoadSet {
  gravity?: boolean;
  gravityAcceleration?: number;
  deltaT?: number;
  elementDeltaT?: Record<string, number>;
  imposedDisplacements?: ImposedDisplacement[];
  nodalLoads?: NodalLoad[];
}

export interface ElementEndForces {
  elementId: string;
  startNodeId: string;
  endNodeId: string;
  start: ForceVector;
  end: ForceVector;
  localStart: ForceVector;
  localEnd: ForceVector;
}

export interface SolveResult {
  displacements: Record<string, DofVector>;
  elementForces: Record<string, ElementEndForces>;
  reactions: Record<string, ForceVector>;
}
