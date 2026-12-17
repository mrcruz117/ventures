import {
  buildElementAssembly,
  recoverLocalEndForces,
  transformVectorToGlobal,
  type ElementModel,
} from './beam.ts';
import {
  createSkylineMatrix,
  orderFreeNodesRcm,
  solveSkylineCholesky,
} from './skyline.ts';
import {
  IsostressError,
  type DofVector,
  type ElementEndForces,
  type ForceVector,
  type LoadSet,
  type PipeModel,
  type SolveResult,
} from './types.ts';
import { validateInputs, type ValidatedProblem } from './validate.ts';

function cleanZero(value: number): number {
  return value === 0 ? 0 : value;
}

function toDofVector(arr: Float64Array, offset: number): DofVector {
  return {
    dx: cleanZero(arr[offset]!),
    dy: cleanZero(arr[offset + 1]!),
    dz: cleanZero(arr[offset + 2]!),
    rx: cleanZero(arr[offset + 3]!),
    ry: cleanZero(arr[offset + 4]!),
    rz: cleanZero(arr[offset + 5]!),
  };
}

function toForceVector(arr: Float64Array, offset: number): ForceVector {
  return {
    fx: cleanZero(arr[offset]!),
    fy: cleanZero(arr[offset + 1]!),
    fz: cleanZero(arr[offset + 2]!),
    mx: cleanZero(arr[offset + 3]!),
    my: cleanZero(arr[offset + 4]!),
    mz: cleanZero(arr[offset + 5]!),
  };
}

function assertRestrained(problem: ValidatedProblem): void {
  const { nodes, elements, anchorNodeIndices } = problem;
  if (anchorNodeIndices.length === 0) {
    throw new IsostressError(
      'MECHANISM',
      'model has no anchors (unrestrained mechanism)',
    );
  }

  const adj: number[][] = Array.from({ length: nodes.length }, () => []);
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]!;
    adj[el.startNodeIndex]!.push(el.endNodeIndex);
    adj[el.endNodeIndex]!.push(el.startNodeIndex);
  }

  const visited = new Uint8Array(nodes.length);
  const queue = new Int32Array(nodes.length);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < anchorNodeIndices.length; i++) {
    const idx = anchorNodeIndices[i]!;
    if (visited[idx] === 0) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  }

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

  if (tail < nodes.length) {
    const unrestrained: string[] = [];
    for (let i = 0; i < nodes.length; i++) {
      if (visited[i] === 0) {
        unrestrained.push(nodes[i]!.id);
        if (unrestrained.length >= 5) break;
      }
    }
    const suffix = nodes.length - tail > unrestrained.length ? ', ...' : '';
    throw new IsostressError(
      'MECHANISM',
      `unrestrained nodes not connected to any anchor: ${unrestrained.join(', ')}${suffix}`,
    );
  }
}

export function solve(model: PipeModel, loadSet: LoadSet): SolveResult {
  const problem = validateInputs(model, loadSet);
  assertRestrained(problem);

  const {
    nodes,
    elements,
    anchorNodeIndices,
    imposedByNodeIndex,
    nodalLoads,
    gravity,
    gravityAcceleration,
  } = problem;

  const numNodes = nodes.length;
  const nodeToFreeIndex = new Int32Array(numNodes).fill(-1);
  let numFreeNodes = 0;
  for (let i = 0; i < numNodes; i++) {
    if (!nodes[i]!.isAnchor) {
      nodeToFreeIndex[i] = numFreeNodes++;
    }
  }

  const touchesAnchor = new Uint8Array(numFreeNodes);
  const freeEdges: [number, number][] = [];
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]!;
    const fa = nodeToFreeIndex[el.startNodeIndex]!;
    const fb = nodeToFreeIndex[el.endNodeIndex]!;
    if (fa >= 0 && fb >= 0) {
      freeEdges.push([fa, fb]);
    } else if (fa >= 0) {
      touchesAnchor[fa] = 1;
    } else if (fb >= 0) {
      touchesAnchor[fb] = 1;
    }
  }

  const freeNodeToOrdered = orderFreeNodesRcm(numFreeNodes, freeEdges, touchesAnchor);
  const nodeDofStart = new Int32Array(numNodes).fill(-1);
  for (let i = 0; i < numNodes; i++) {
    const freeIdx = nodeToFreeIndex[i]!;
    if (freeIdx >= 0) {
      nodeDofStart[i] = freeNodeToOrdered[freeIdx]! * 6;
    }
  }

  const numFreeDofs = numFreeNodes * 6;
  const firstCol = new Int32Array(numFreeDofs);
  for (let i = 0; i < numFreeDofs; i++) {
    firstCol[i] = i;
  }

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]!;
    const dofA = nodeDofStart[el.startNodeIndex]!;
    const dofB = nodeDofStart[el.endNodeIndex]!;
    if (dofA >= 0) {
      for (let r = 0; r < 6; r++) {
        if (dofA < firstCol[dofA + r]!) firstCol[dofA + r] = dofA;
      }
    }
    if (dofB >= 0) {
      for (let r = 0; r < 6; r++) {
        if (dofB < firstCol[dofB + r]!) firstCol[dofB + r] = dofB;
      }
    }
    if (dofA >= 0 && dofB >= 0) {
      const minDof = dofA < dofB ? dofA : dofB;
      const maxDof = dofA < dofB ? dofB : dofA;
      for (let r = 0; r < 6; r++) {
        if (minDof < firstCol[maxDof + r]!) firstCol[maxDof + r] = minDof;
      }
    }
  }

  const matrix = createSkylineMatrix(numFreeDofs, firstCol);
  const rhs = new Float64Array(numFreeDofs);

  for (let i = 0; i < numNodes; i++) {
    const dofStart = nodeDofStart[i]!;
    if (dofStart < 0) continue;
    const base = i * 6;
    for (let d = 0; d < 6; d++) {
      rhs[dofStart + d] = rhs[dofStart + d]! + nodalLoads[base + d]!;
    }
  }

  const elementModels: ElementModel[] = new Array(elements.length);
  const dofMap = new Int32Array(12);
  const uFixed = new Float64Array(12);
  const { rowPtr, values } = matrix;

  for (let e = 0; e < elements.length; e++) {
    const el = elements[e]!;
    const assembly = buildElementAssembly(el, gravity, gravityAcceleration);
    elementModels[e] = {
      length: assembly.length,
      eaOverL: assembly.eaOverL,
      gjOverL: assembly.gjOverL,
      eiOverL: assembly.eiOverL,
      rotation: assembly.rotation,
      localEquivalentLoad: assembly.localEquivalentLoad,
    };

    const dofA = nodeDofStart[el.startNodeIndex]!;
    const dofB = nodeDofStart[el.endNodeIndex]!;
    const imposedA = dofA < 0 ? imposedByNodeIndex.get(el.startNodeIndex)! : undefined;
    const imposedB = dofB < 0 ? imposedByNodeIndex.get(el.endNodeIndex)! : undefined;

    for (let d = 0; d < 6; d++) {
      dofMap[d] = dofA >= 0 ? dofA + d : -1;
      dofMap[6 + d] = dofB >= 0 ? dofB + d : -1;
      uFixed[d] = imposedA !== undefined ? imposedA[d]! : 0;
      uFixed[6 + d] = imposedB !== undefined ? imposedB[d]! : 0;
    }

    const Ke = assembly.globalStiffness;
    const feq = assembly.globalEquivalentLoad;

    for (let p = 0; p < 12; p++) {
      const row = dofMap[p]!;
      if (row < 0) continue;
      let rhsVal = rhs[row]! + feq[p]!;
      const kRow = p * 12;
      const rowStart = rowPtr[row]!;
      const rowFirstCol = firstCol[row]!;

      for (let q = 0; q < 12; q++) {
        const col = dofMap[q]!;
        const kVal = Ke[kRow + q]!;
        if (col < 0) {
          rhsVal -= kVal * uFixed[q]!;
        } else if (col <= row) {
          const idx = rowStart + (col - rowFirstCol);
          values[idx] = values[idx]! + kVal;
        }
      }
      rhs[row] = rhsVal;
    }
  }

  const uAll = new Float64Array(numNodes * 6);
  for (let i = 0; i < anchorNodeIndices.length; i++) {
    const nodeIdx = anchorNodeIndices[i]!;
    const base = nodeIdx * 6;
    const imposed = imposedByNodeIndex.get(nodeIdx)!;
    for (let d = 0; d < 6; d++) {
      uAll[base + d] = imposed[d]!;
    }
  }

  const uElemScratch = new Float64Array(12);
  const fLocalScratch = new Float64Array(12);
  const fGlobalScratch = new Float64Array(12);

  const evaluateElementResidual = (
    uFreeCurrent: Float64Array,
    residualOut: Float64Array,
  ): void => {
    residualOut.fill(0);
    for (let i = 0; i < numNodes; i++) {
      const dofStart = nodeDofStart[i]!;
      if (dofStart < 0) continue;
      const base = i * 6;
      for (let d = 0; d < 6; d++) {
        uAll[base + d] = uFreeCurrent[dofStart + d]!;
        residualOut[dofStart + d] = nodalLoads[base + d]!;
      }
    }

    for (let e = 0; e < elements.length; e++) {
      const el = elements[e]!;
      const elModel = elementModels[e]!;
      const baseA = el.startNodeIndex * 6;
      const baseB = el.endNodeIndex * 6;
      for (let d = 0; d < 6; d++) {
        uElemScratch[d] = uAll[baseA + d]!;
        uElemScratch[6 + d] = uAll[baseB + d]!;
      }
      recoverLocalEndForces(elModel, uElemScratch, fLocalScratch);
      transformVectorToGlobal(elModel.rotation, fLocalScratch, fGlobalScratch);

      const dofA = nodeDofStart[el.startNodeIndex]!;
      if (dofA >= 0) {
        for (let d = 0; d < 6; d++) {
          residualOut[dofA + d] = residualOut[dofA + d]! - fGlobalScratch[d]!;
        }
      }
      const dofB = nodeDofStart[el.endNodeIndex]!;
      if (dofB >= 0) {
        for (let d = 0; d < 6; d++) {
          residualOut[dofB + d] = residualOut[dofB + d]! - fGlobalScratch[6 + d]!;
        }
      }
    }
  };

  const uFree = solveSkylineCholesky(matrix, rhs, evaluateElementResidual);

  for (let i = 0; i < numNodes; i++) {
    const dofStart = nodeDofStart[i]!;
    if (dofStart >= 0) {
      const base = i * 6;
      for (let d = 0; d < 6; d++) {
        uAll[base + d] = uFree[dofStart + d]!;
      }
    }
  }

  const reactionAccum = new Float64Array(numNodes * 6);
  const elementForces: Record<string, ElementEndForces> = {};

  for (let e = 0; e < elements.length; e++) {
    const el = elements[e]!;
    const elModel = elementModels[e]!;
    const baseA = el.startNodeIndex * 6;
    const baseB = el.endNodeIndex * 6;
    for (let d = 0; d < 6; d++) {
      uElemScratch[d] = uAll[baseA + d]!;
      uElemScratch[6 + d] = uAll[baseB + d]!;
    }

    recoverLocalEndForces(elModel, uElemScratch, fLocalScratch);
    transformVectorToGlobal(elModel.rotation, fLocalScratch, fGlobalScratch);

    for (let d = 0; d < 12; d++) {
      if (!Number.isFinite(fLocalScratch[d]!) || !Number.isFinite(fGlobalScratch[d]!)) {
        throw new IsostressError(
          'SOLVER_ERROR',
          `non-finite end force computed on element "${el.id}"`,
        );
      }
    }

    if (nodes[el.startNodeIndex]!.isAnchor) {
      for (let d = 0; d < 6; d++) {
        reactionAccum[baseA + d] = reactionAccum[baseA + d]! + fGlobalScratch[d]!;
      }
    }
    if (nodes[el.endNodeIndex]!.isAnchor) {
      for (let d = 0; d < 6; d++) {
        reactionAccum[baseB + d] = reactionAccum[baseB + d]! + fGlobalScratch[6 + d]!;
      }
    }

    elementForces[el.id] = {
      elementId: el.id,
      startNodeId: el.startNodeId,
      endNodeId: el.endNodeId,
      start: toForceVector(fGlobalScratch, 0),
      end: toForceVector(fGlobalScratch, 6),
      localStart: toForceVector(fLocalScratch, 0),
      localEnd: toForceVector(fLocalScratch, 6),
    };
  }

  const displacements: Record<string, DofVector> = {};
  for (let i = 0; i < numNodes; i++) {
    displacements[nodes[i]!.id] = toDofVector(uAll, i * 6);
  }

  const reactions: Record<string, ForceVector> = {};
  for (let i = 0; i < anchorNodeIndices.length; i++) {
    const nodeIdx = anchorNodeIndices[i]!;
    const base = nodeIdx * 6;
    for (let d = 0; d < 6; d++) {
      reactionAccum[base + d] = reactionAccum[base + d]! - nodalLoads[base + d]!;
    }
    reactions[nodes[nodeIdx]!.id] = toForceVector(reactionAccum, base);
  }

  return { displacements, elementForces, reactions };
}
