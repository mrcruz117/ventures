import {
  DEFAULT_POISSON_RATIO,
  GRAVITY,
  IsostressError,
  type DofVector,
  type LoadSet,
  type PipeModel,
} from './types.ts';

const MIN_ELEMENT_LENGTH = 1e-9;

export interface ValidatedNode {
  index: number;
  id: string;
  x: number;
  y: number;
  z: number;
  isAnchor: boolean;
}

export interface ValidatedElement {
  index: number;
  id: string;
  startNodeIndex: number;
  endNodeIndex: number;
  startNodeId: string;
  endNodeId: string;
  dx: number;
  dy: number;
  dz: number;
  length: number;
  od: number;
  wall: number;
  E: number;
  nu: number;
  density: number;
  thermalExpansion: number;
  fluidWeightPerLength: number;
  insulationWeightPerLength: number;
  deltaT: number;
}

export interface ValidatedProblem {
  nodes: ValidatedNode[];
  elements: ValidatedElement[];
  anchorNodeIndices: number[];
  imposedByNodeIndex: Map<number, Float64Array>;
  nodalLoads: Float64Array;
  gravity: boolean;
  gravityAcceleration: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireNonEmptyString(
  value: unknown,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new IsostressError(code, `${label} must be a non-empty string`);
  }
  return value;
}

function requireFiniteNumber(
  value: unknown,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new IsostressError(code, `${label} must be a finite number`);
  }
  return value;
}

function optionalFiniteNumber(
  value: unknown,
  fallback: number,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): number {
  if (value === undefined) return fallback;
  return requireFiniteNumber(value, label, code);
}

function requirePositive(
  value: unknown,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): number {
  const num = requireFiniteNumber(value, label, code);
  if (num <= 0) {
    throw new IsostressError(code, `${label} must be > 0`);
  }
  return num;
}

function requireNonNegative(
  value: unknown,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): number {
  const num = requireFiniteNumber(value, label, code);
  if (num < 0) {
    throw new IsostressError(code, `${label} must be >= 0`);
  }
  return num;
}

function optionalNonNegative(
  value: unknown,
  fallback: number,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): number {
  if (value === undefined) return fallback;
  return requireNonNegative(value, label, code);
}

function readDofVector(
  raw: unknown,
  label: string,
  code: 'INVALID_MODEL' | 'INVALID_LOAD_SET',
): Float64Array {
  if (!isPlainObject(raw)) {
    throw new IsostressError(code, `${label} must be an object`);
  }
  const keys: (keyof DofVector)[] = ['dx', 'dy', 'dz', 'rx', 'ry', 'rz'];
  const vec = new Float64Array(6);
  for (let i = 0; i < 6; i++) {
    const key = keys[i]!;
    vec[i] = optionalFiniteNumber(raw[key], 0, `${label}.${key}`, code);
  }
  return vec;
}

export function validateInputs(model: PipeModel, loadSet: LoadSet): ValidatedProblem {
  if (!isPlainObject(model)) {
    throw new IsostressError('INVALID_MODEL', 'model must be an object');
  }
  if (!Array.isArray(model.nodes)) {
    throw new IsostressError('INVALID_MODEL', 'model.nodes must be an array');
  }
  if (!Array.isArray(model.elements)) {
    throw new IsostressError('INVALID_MODEL', 'model.elements must be an array');
  }
  if (!Array.isArray(model.anchors)) {
    throw new IsostressError('INVALID_MODEL', 'model.anchors must be an array');
  }
  if (model.nodes.length === 0) {
    throw new IsostressError('INVALID_MODEL', 'model.nodes must not be empty');
  }

  if (!isPlainObject(loadSet)) {
    throw new IsostressError('INVALID_LOAD_SET', 'loadSet must be an object');
  }

  const nodes: ValidatedNode[] = [];
  const nodeIndexById = new Map<string, number>();

  for (let i = 0; i < model.nodes.length; i++) {
    const raw = model.nodes[i];
    if (!isPlainObject(raw)) {
      throw new IsostressError('INVALID_MODEL', `model.nodes[${i}] must be an object`);
    }
    const id = requireNonEmptyString(raw['id'], `model.nodes[${i}].id`, 'INVALID_MODEL');
    if (nodeIndexById.has(id)) {
      throw new IsostressError('INVALID_MODEL', `duplicate node id "${id}"`);
    }
    const x = requireFiniteNumber(raw['x'], `node "${id}".x`, 'INVALID_MODEL');
    const y = requireFiniteNumber(raw['y'], `node "${id}".y`, 'INVALID_MODEL');
    const z = requireFiniteNumber(raw['z'], `node "${id}".z`, 'INVALID_MODEL');
    nodeIndexById.set(id, i);
    nodes.push({ index: i, id, x, y, z, isAnchor: false });
  }

  const anchorNodeIndices: number[] = [];
  const imposedByNodeIndex = new Map<number, Float64Array>();

  for (let i = 0; i < model.anchors.length; i++) {
    const raw = model.anchors[i];
    if (!isPlainObject(raw)) {
      throw new IsostressError('INVALID_MODEL', `model.anchors[${i}] must be an object`);
    }
    const nodeId = requireNonEmptyString(
      raw['nodeId'],
      `model.anchors[${i}].nodeId`,
      'INVALID_MODEL',
    );
    const nodeIndex = nodeIndexById.get(nodeId);
    if (nodeIndex === undefined) {
      throw new IsostressError(
        'INVALID_MODEL',
        `anchor at index ${i} references missing node "${nodeId}"`,
      );
    }
    const node = nodes[nodeIndex]!;
    if (node.isAnchor) {
      throw new IsostressError('INVALID_MODEL', `duplicate anchor on node "${nodeId}"`);
    }
    node.isAnchor = true;
    anchorNodeIndices.push(nodeIndex);
    const baseImposed =
      raw['imposedDisplacement'] !== undefined
        ? readDofVector(
            raw['imposedDisplacement'],
            `anchor "${nodeId}".imposedDisplacement`,
            'INVALID_MODEL',
          )
        : new Float64Array(6);
    imposedByNodeIndex.set(nodeIndex, baseImposed);
  }

  if (loadSet.gravity !== undefined && typeof loadSet.gravity !== 'boolean') {
    throw new IsostressError('INVALID_LOAD_SET', 'loadSet.gravity must be a boolean');
  }
  const gravity = loadSet.gravity ?? false;
  const gravityAcceleration = optionalNonNegative(
    loadSet.gravityAcceleration,
    GRAVITY,
    'loadSet.gravityAcceleration',
    'INVALID_LOAD_SET',
  );
  const globalDeltaT = optionalFiniteNumber(
    loadSet.deltaT,
    0,
    'loadSet.deltaT',
    'INVALID_LOAD_SET',
  );

  const elementDeltaTMap = new Map<string, number>();
  if (loadSet.elementDeltaT !== undefined) {
    if (!isPlainObject(loadSet.elementDeltaT)) {
      throw new IsostressError(
        'INVALID_LOAD_SET',
        'loadSet.elementDeltaT must be a plain object',
      );
    }
    for (const [elemId, value] of Object.entries(loadSet.elementDeltaT)) {
      const dt = requireFiniteNumber(
        value,
        `loadSet.elementDeltaT["${elemId}"]`,
        'INVALID_LOAD_SET',
      );
      elementDeltaTMap.set(elemId, dt);
    }
  }

  const elements: ValidatedElement[] = [];
  const elementIds = new Set<string>();

  for (let i = 0; i < model.elements.length; i++) {
    const raw = model.elements[i];
    if (!isPlainObject(raw)) {
      throw new IsostressError('INVALID_MODEL', `model.elements[${i}] must be an object`);
    }
    const id = requireNonEmptyString(raw['id'], `model.elements[${i}].id`, 'INVALID_MODEL');
    if (elementIds.has(id)) {
      throw new IsostressError('INVALID_MODEL', `duplicate element id "${id}"`);
    }
    elementIds.add(id);

    const startNodeId = requireNonEmptyString(
      raw['startNodeId'],
      `element "${id}".startNodeId`,
      'INVALID_MODEL',
    );
    const endNodeId = requireNonEmptyString(
      raw['endNodeId'],
      `element "${id}".endNodeId`,
      'INVALID_MODEL',
    );
    const startNodeIndex = nodeIndexById.get(startNodeId);
    if (startNodeIndex === undefined) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}" references missing startNodeId "${startNodeId}"`,
      );
    }
    const endNodeIndex = nodeIndexById.get(endNodeId);
    if (endNodeIndex === undefined) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}" references missing endNodeId "${endNodeId}"`,
      );
    }
    if (startNodeIndex === endNodeIndex) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}" has identical start and end node "${startNodeId}"`,
      );
    }

    const startNode = nodes[startNodeIndex]!;
    const endNode = nodes[endNodeIndex]!;
    const dx = endNode.x - startNode.x;
    const dy = endNode.y - startNode.y;
    const dz = endNode.z - startNode.z;
    const length = Math.hypot(dx, dy, dz);
    if (length <= MIN_ELEMENT_LENGTH) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}" has zero length between nodes "${startNodeId}" and "${endNodeId}"`,
      );
    }

    const od = requirePositive(raw['od'], `element "${id}".od`, 'INVALID_MODEL');
    const wall = requirePositive(raw['wall'], `element "${id}".wall`, 'INVALID_MODEL');
    if (wall >= od / 2) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}".wall (${wall}) must be < od / 2 (${od / 2})`,
      );
    }
    const E = requirePositive(raw['E'], `element "${id}".E`, 'INVALID_MODEL');
    const nu = optionalFiniteNumber(
      raw['nu'],
      DEFAULT_POISSON_RATIO,
      `element "${id}".nu`,
      'INVALID_MODEL',
    );
    if (nu < 0 || nu >= 0.5) {
      throw new IsostressError(
        'INVALID_MODEL',
        `element "${id}".nu (${nu}) must be in [0, 0.5)`,
      );
    }
    const density = requireNonNegative(
      raw['density'],
      `element "${id}".density`,
      'INVALID_MODEL',
    );
    const thermalExpansion = requireNonNegative(
      raw['thermalExpansion'],
      `element "${id}".thermalExpansion`,
      'INVALID_MODEL',
    );
    const fluidWeightPerLength = optionalNonNegative(
      raw['fluidWeightPerLength'],
      0,
      `element "${id}".fluidWeightPerLength`,
      'INVALID_MODEL',
    );
    const insulationWeightPerLength = optionalNonNegative(
      raw['insulationWeightPerLength'],
      0,
      `element "${id}".insulationWeightPerLength`,
      'INVALID_MODEL',
    );
    const deltaT = elementDeltaTMap.get(id) ?? globalDeltaT;

    elements.push({
      index: i,
      id,
      startNodeIndex,
      endNodeIndex,
      startNodeId,
      endNodeId,
      dx,
      dy,
      dz,
      length,
      od,
      wall,
      E,
      nu,
      density,
      thermalExpansion,
      fluidWeightPerLength,
      insulationWeightPerLength,
      deltaT,
    });
  }

  for (const elemId of elementDeltaTMap.keys()) {
    if (!elementIds.has(elemId)) {
      throw new IsostressError(
        'INVALID_LOAD_SET',
        `loadSet.elementDeltaT references missing element "${elemId}"`,
      );
    }
  }

  if (loadSet.imposedDisplacements !== undefined) {
    if (!Array.isArray(loadSet.imposedDisplacements)) {
      throw new IsostressError(
        'INVALID_LOAD_SET',
        'loadSet.imposedDisplacements must be an array',
      );
    }
    const seenImposed = new Set<number>();
    for (let i = 0; i < loadSet.imposedDisplacements.length; i++) {
      const raw = loadSet.imposedDisplacements[i];
      if (!isPlainObject(raw)) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `loadSet.imposedDisplacements[${i}] must be an object`,
        );
      }
      const nodeId = requireNonEmptyString(
        raw['nodeId'],
        `loadSet.imposedDisplacements[${i}].nodeId`,
        'INVALID_LOAD_SET',
      );
      const nodeIndex = nodeIndexById.get(nodeId);
      if (nodeIndex === undefined) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `loadSet.imposedDisplacements[${i}] references missing node "${nodeId}"`,
        );
      }
      const imposed = imposedByNodeIndex.get(nodeIndex);
      if (imposed === undefined) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `imposed displacement on node "${nodeId}" requires an anchor at that node`,
        );
      }
      if (seenImposed.has(nodeIndex)) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `duplicate imposed displacement on node "${nodeId}"`,
        );
      }
      seenImposed.add(nodeIndex);
      const delta = readDofVector(
        raw,
        `loadSet.imposedDisplacements[${i}]`,
        'INVALID_LOAD_SET',
      );
      for (let d = 0; d < 6; d++) {
        imposed[d] = imposed[d]! + delta[d]!;
      }
    }
  }

  const nodalLoads = new Float64Array(nodes.length * 6);
  if (loadSet.nodalLoads !== undefined) {
    if (!Array.isArray(loadSet.nodalLoads)) {
      throw new IsostressError('INVALID_LOAD_SET', 'loadSet.nodalLoads must be an array');
    }
    const keys = ['fx', 'fy', 'fz', 'mx', 'my', 'mz'] as const;
    for (let i = 0; i < loadSet.nodalLoads.length; i++) {
      const raw = loadSet.nodalLoads[i];
      if (!isPlainObject(raw)) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `loadSet.nodalLoads[${i}] must be an object`,
        );
      }
      const nodeId = requireNonEmptyString(
        raw['nodeId'],
        `loadSet.nodalLoads[${i}].nodeId`,
        'INVALID_LOAD_SET',
      );
      const nodeIndex = nodeIndexById.get(nodeId);
      if (nodeIndex === undefined) {
        throw new IsostressError(
          'INVALID_LOAD_SET',
          `loadSet.nodalLoads[${i}] references missing node "${nodeId}"`,
        );
      }
      const base = nodeIndex * 6;
      for (let d = 0; d < 6; d++) {
        const key = keys[d]!;
        const val = optionalFiniteNumber(
          raw[key],
          0,
          `loadSet.nodalLoads[${i}].${key}`,
          'INVALID_LOAD_SET',
        );
        nodalLoads[base + d] = nodalLoads[base + d]! + val;
      }
    }
  }

  return {
    nodes,
    elements,
    anchorNodeIndices,
    imposedByNodeIndex,
    nodalLoads,
    gravity,
    gravityAcceleration,
  };
}
