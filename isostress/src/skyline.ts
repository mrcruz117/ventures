import { IsostressError } from './types.ts';

const SCALED_PIVOT_TOLERANCE = 1e-13;
const MAX_REFINEMENT_ITERATIONS = 4;
const REFINEMENT_REL_TOL = 1e-14;

export interface SkylineMatrix {
  readonly size: number;
  readonly firstCol: Int32Array;
  readonly rowPtr: Int32Array;
  readonly values: Float64Array;
}

export type ResidualEvaluator = (x: Float64Array, residualOut: Float64Array) => void;

export function orderFreeNodesRcm(
  numFreeNodes: number,
  freeEdges: readonly [number, number][],
  touchesAnchor: Uint8Array,
): Int32Array {
  const adj: number[][] = Array.from({ length: numFreeNodes }, () => []);
  for (let i = 0; i < freeEdges.length; i++) {
    const edge = freeEdges[i]!;
    const a = edge[0];
    const b = edge[1];
    if (a === b) continue;
    const listA = adj[a]!;
    if (!listA.includes(b)) listA.push(b);
    const listB = adj[b]!;
    if (!listB.includes(a)) listB.push(a);
  }

  for (let i = 0; i < numFreeNodes; i++) {
    adj[i]!.sort((u, v) => adj[u]!.length - adj[v]!.length);
  }

  const visited = new Uint8Array(numFreeNodes);
  const freeNodeToOrdered = new Int32Array(numFreeNodes);
  let nextOrdered = 0;

  const seeds: number[] = [];
  for (let i = 0; i < numFreeNodes; i++) {
    if (touchesAnchor[i] === 1) seeds.push(i);
  }
  seeds.sort((u, v) => adj[u]!.length - adj[v]!.length);
  for (let i = 0; i < numFreeNodes; i++) {
    if (touchesAnchor[i] !== 1) seeds.push(i);
  }

  const queue = new Int32Array(numFreeNodes);

  for (let s = 0; s < seeds.length; s++) {
    const start = seeds[s]!;
    if (visited[start] === 1) continue;

    let head = 0;
    let tail = 0;
    visited[start] = 1;
    queue[tail++] = start;

    while (head < tail) {
      const current = queue[head++]!;
      const neighbors = adj[current]!;
      for (let i = 0; i < neighbors.length; i++) {
        const nb = neighbors[i]!;
        if (visited[nb] === 0) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
    }

    for (let k = tail - 1; k >= 0; k--) {
      freeNodeToOrdered[queue[k]!] = nextOrdered++;
    }
  }

  return freeNodeToOrdered;
}

export function createSkylineMatrix(size: number, firstCol: Int32Array): SkylineMatrix {
  const rowPtr = new Int32Array(size + 1);
  rowPtr[0] = 0;
  for (let i = 0; i < size; i++) {
    rowPtr[i + 1] = rowPtr[i]! + (i - firstCol[i]! + 1);
  }
  const values = new Float64Array(rowPtr[size]!);
  return { size, firstCol, rowPtr, values };
}

function solveFactoredInPlace(
  n: number,
  firstCol: Int32Array,
  rowPtr: Int32Array,
  factor: Float64Array,
  vec: Float64Array,
): void {
  for (let i = 0; i < n; i++) {
    const ci = firstCol[i]!;
    const pi = rowPtr[i]!;
    const diagPos = rowPtr[i + 1]! - 1;
    let sum = vec[i]!;
    let j = ci;
    for (let idx = pi; idx < diagPos; idx++, j++) {
      sum -= factor[idx]! * vec[j]!;
    }
    vec[i] = sum / factor[diagPos]!;
  }

  for (let i = n - 1; i >= 0; i--) {
    const ci = firstCol[i]!;
    const pi = rowPtr[i]!;
    const diagPos = rowPtr[i + 1]! - 1;
    const ui = vec[i]! / factor[diagPos]!;
    vec[i] = ui;
    let j = ci;
    for (let idx = pi; idx < diagPos; idx++, j++) {
      vec[j] = vec[j]! - factor[idx]! * ui;
    }
  }
}

export function solveSkylineCholesky(
  matrix: SkylineMatrix,
  rhs: Float64Array,
  evaluateResidual?: ResidualEvaluator,
): Float64Array {
  const { size: n, firstCol, rowPtr, values } = matrix;
  if (n === 0) {
    return new Float64Array(0);
  }

  const scale = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const diag = values[rowPtr[i + 1]! - 1]!;
    if (!Number.isFinite(diag) || diag <= 0) {
      throw new IsostressError(
        'MECHANISM',
        `non-positive stiffness diagonal at DOF ${i} (unrestrained mechanism)`,
      );
    }
    scale[i] = 1 / Math.sqrt(diag);
  }

  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const si = scale[i]!;
    x[i] = rhs[i]! * si;
    const ci = firstCol[i]!;
    const pi = rowPtr[i]!;
    const end = rowPtr[i + 1]!;
    let j = ci;
    for (let idx = pi; idx < end; idx++, j++) {
      values[idx] = values[idx]! * si * scale[j]!;
    }
  }

  for (let i = 0; i < n; i++) {
    const ci = firstCol[i]!;
    const pi = rowPtr[i]!;
    const diagPos = rowPtr[i + 1]! - 1;

    for (let j = ci; j < i; j++) {
      const cj = firstCol[j]!;
      const pj = rowPtr[j]!;
      const kStart = ci > cj ? ci : cj;
      let sum = values[pi + (j - ci)]!;
      let idxI = pi + (kStart - ci);
      let idxJ = pj + (kStart - cj);
      const endJ = pj + (j - cj);
      while (idxJ < endJ) {
        sum -= values[idxI++]! * values[idxJ++]!;
      }
      values[pi + (j - ci)] = sum / values[endJ]!;
    }

    let diag = values[diagPos]!;
    for (let idx = pi; idx < diagPos; idx++) {
      const v = values[idx]!;
      diag -= v * v;
    }
    if (!Number.isFinite(diag) || diag <= SCALED_PIVOT_TOLERANCE) {
      throw new IsostressError(
        'MECHANISM',
        `singular stiffness matrix detected at DOF ${i} (model is unrestrained or contains a mechanism)`,
      );
    }
    values[diagPos] = Math.sqrt(diag);
  }

  solveFactoredInPlace(n, firstCol, rowPtr, values, x);
  for (let i = 0; i < n; i++) {
    x[i] = x[i]! * scale[i]!;
  }

  if (evaluateResidual !== undefined) {
    const residual = new Float64Array(n);
    for (let iter = 0; iter < MAX_REFINEMENT_ITERATIONS; iter++) {
      evaluateResidual(x, residual);
      for (let i = 0; i < n; i++) {
        residual[i] = residual[i]! * scale[i]!;
      }
      solveFactoredInPlace(n, firstCol, rowPtr, values, residual);

      let maxDx = 0;
      let maxX = 0;
      for (let i = 0; i < n; i++) {
        const dx = residual[i]! * scale[i]!;
        if (!Number.isFinite(dx)) break;
        const updated = x[i]! + dx;
        x[i] = updated;
        const absDx = Math.abs(dx);
        const absX = Math.abs(updated);
        if (absDx > maxDx) maxDx = absDx;
        if (absX > maxX) maxX = absX;
      }
      if (maxDx <= REFINEMENT_REL_TOL * Math.max(maxX, 1)) {
        break;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(x[i]!)) {
      throw new IsostressError(
        'MECHANISM',
        `non-finite displacement computed at DOF ${i} (ill-conditioned or unrestrained model)`,
      );
    }
  }

  return x;
}
