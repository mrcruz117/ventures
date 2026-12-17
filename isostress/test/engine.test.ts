import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GRAVITY,
  IsostressError,
  solve,
  type LoadSet,
  type PipeElement,
  type PipeModel,
  type PipeNode,
} from '../src/index.ts';

const STEEL_E = 200e9;
const STEEL_NU = 0.3;
const STEEL_DENSITY = 7850;
const STEEL_ALPHA = 1.2e-5;
const NPS6_OD = 0.168275;
const NPS6_WALL = 0.007112;

function sectionProps(od: number, wall: number): { A: number; I: number; J: number } {
  const id = od - 2 * wall;
  const A = (Math.PI / 4) * (od * od - id * id);
  const I = (Math.PI / 64) * (od ** 4 - id ** 4);
  return { A, I, J: 2 * I };
}

function makePipe(
  id: string,
  startNodeId: string,
  endNodeId: string,
  overrides: Partial<PipeElement> = {},
): PipeElement {
  return {
    id,
    startNodeId,
    endNodeId,
    od: NPS6_OD,
    wall: NPS6_WALL,
    E: STEEL_E,
    nu: STEEL_NU,
    density: STEEL_DENSITY,
    thermalExpansion: STEEL_ALPHA,
    fluidWeightPerLength: 0,
    insulationWeightPerLength: 0,
    ...overrides,
  };
}

function assertRelClose(
  actual: number,
  expected: number,
  relTol: number,
  label: string,
): void {
  const denom = Math.max(Math.abs(expected), 1e-15);
  const relErr = Math.abs(actual - expected) / denom;
  assert.ok(
    relErr <= relTol,
    `${label}: expected ${expected}, got ${actual} (relErr=${relErr.toExponential(3)} > ${relTol})`,
  );
}

function makeStraightRun(
  numNodes: number,
  totalLength: number,
  anchorIndices: number[],
  overrides: Partial<PipeElement> = {},
): PipeModel {
  const dx = totalLength / (numNodes - 1);
  const nodes: PipeNode[] = [];
  const elements: PipeElement[] = [];
  for (let i = 0; i < numNodes; i++) {
    nodes.push({ id: `N${i}`, x: i * dx, y: 0, z: 0 });
  }
  for (let i = 0; i < numNodes - 1; i++) {
    elements.push(makePipe(`E${i}`, `N${i}`, `N${i + 1}`, overrides));
  }
  const anchors = anchorIndices.map((idx) => ({ nodeId: `N${idx}` }));
  return { nodes, elements, anchors };
}

test('closed form: cantilever with end load (PL^3 / 3EI)', () => {
  const L = 5;
  const P = 10_000;
  const { I } = sectionProps(NPS6_OD, NPS6_WALL);
  const expectedDefl = (P * L ** 3) / (3 * STEEL_E * I);
  const expectedSlope = (P * L ** 2) / (2 * STEEL_E * I);

  for (const numNodes of [2, 11]) {
    const model = makeStraightRun(numNodes, L, [0]);
    const tipId = `N${numNodes - 1}`;
    const res = solve(model, {
      gravity: false,
      nodalLoads: [{ nodeId: tipId, fy: -P }],
    });

    assertRelClose(res.displacements[tipId]!.dy, -expectedDefl, 1e-6, `tip dy (${numNodes} nodes)`);
    assertRelClose(res.displacements[tipId]!.rz, -expectedSlope, 1e-6, `tip rz (${numNodes} nodes)`);
    assertRelClose(res.reactions['N0']!.fy, P, 1e-6, 'anchor fy');
    assertRelClose(res.reactions['N0']!.mz, P * L, 1e-6, 'anchor mz');
  }

  const zModel = makeStraightRun(6, L, [0]);
  const zRes = solve(zModel, {
    gravity: false,
    nodalLoads: [{ nodeId: 'N5', fz: P }],
  });
  assertRelClose(zRes.displacements['N5']!.dz, expectedDefl, 1e-6, 'tip dz in x-z plane');
  assertRelClose(zRes.displacements['N5']!.ry, -expectedSlope, 1e-6, 'tip ry in x-z plane');
  assertRelClose(zRes.reactions['N0']!.fz, -P, 1e-6, 'anchor fz');
  assertRelClose(zRes.reactions['N0']!.my, P * L, 1e-6, 'anchor my');

  const verticalModel: PipeModel = {
    nodes: [
      { id: 'base', x: 0, y: 0, z: 0 },
      { id: 'top', x: 0, y: L, z: 0 },
    ],
    elements: [makePipe('riser', 'base', 'top')],
    anchors: [{ nodeId: 'base' }],
  };
  const vRes = solve(verticalModel, {
    gravity: false,
    nodalLoads: [{ nodeId: 'top', fx: P }],
  });
  assertRelClose(vRes.displacements['top']!.dx, expectedDefl, 1e-6, 'vertical cantilever dx');
  assertRelClose(vRes.reactions['base']!.fx, -P, 1e-6, 'vertical cantilever anchor fx');
  assertRelClose(vRes.reactions['base']!.mz, P * L, 1e-6, 'vertical cantilever anchor mz');
});

test('closed form: cantilever torsion and axial load', () => {
  const L = 4;
  const P = 50_000;
  const T = 8_000;
  const { A, J } = sectionProps(NPS6_OD, NPS6_WALL);
  const G = STEEL_E / (2 * (1 + STEEL_NU));

  const model = makeStraightRun(5, L, [0]);
  const res = solve(model, {
    nodalLoads: [{ nodeId: 'N4', fx: P, mx: T }],
  });

  assertRelClose(res.displacements['N4']!.dx, (P * L) / (STEEL_E * A), 1e-6, 'axial extension');
  assertRelClose(res.displacements['N4']!.rx, (T * L) / (G * J), 1e-6, 'torsion twist');
  assertRelClose(res.reactions['N0']!.fx, -P, 1e-6, 'axial anchor reaction');
  assertRelClose(res.reactions['N0']!.mx, -T, 1e-6, 'torsion anchor reaction');
});

test('closed form: cantilever under self weight + contents (wL^4 / 8EI)', () => {
  const L = 6;
  const fluidWeight = 180;
  const insulationWeight = 65;
  const { A, I } = sectionProps(NPS6_OD, NPS6_WALL);
  const w = STEEL_DENSITY * A * GRAVITY + fluidWeight + insulationWeight;
  const expectedDefl = (w * L ** 4) / (8 * STEEL_E * I);
  const expectedSlope = (w * L ** 3) / (6 * STEEL_E * I);

  for (const numNodes of [2, 21]) {
    const model = makeStraightRun(numNodes, L, [0], {
      fluidWeightPerLength: fluidWeight,
      insulationWeightPerLength: insulationWeight,
    });
    const tipId = `N${numNodes - 1}`;
    const res = solve(model, { gravity: true });

    assertRelClose(res.displacements[tipId]!.dy, -expectedDefl, 1e-6, `tip dy (${numNodes} nodes)`);
    assertRelClose(res.displacements[tipId]!.rz, -expectedSlope, 1e-6, `tip rz (${numNodes} nodes)`);
    assertRelClose(res.reactions['N0']!.fy, w * L, 1e-6, 'anchor fy');
    assertRelClose(res.reactions['N0']!.mz, (w * L * L) / 2, 1e-6, 'anchor mz');
  }
});

test('closed form: straight pipe between two anchors heated (EA alpha deltaT)', () => {
  const L = 12;
  const deltaT = 150;
  const { A } = sectionProps(NPS6_OD, NPS6_WALL);
  const expectedForce = STEEL_E * A * STEEL_ALPHA * deltaT;

  for (const numNodes of [2, 11]) {
    const model = makeStraightRun(numNodes, L, [0, numNodes - 1]);
    const res = solve(model, { gravity: false, deltaT });

    assertRelClose(res.reactions['N0']!.fx, expectedForce, 1e-6, `start anchor fx (${numNodes} nodes)`);
    assertRelClose(
      res.reactions[`N${numNodes - 1}`]!.fx,
      -expectedForce,
      1e-6,
      `end anchor fx (${numNodes} nodes)`,
    );
    assertRelClose(res.elementForces['E0']!.localStart.fx, expectedForce, 1e-6, 'element localStart fx');
    assertRelClose(res.elementForces['E0']!.localEnd.fx, -expectedForce, 1e-6, 'element localEnd fx');
    for (let i = 0; i < numNodes; i++) {
      assert.ok(Math.abs(res.displacements[`N${i}`]!.dx) < 1e-12);
    }
  }

  const coolRes = solve(makeStraightRun(2, L, [0, 1]), { deltaT: -50 });
  const expectedTension = STEEL_E * A * STEEL_ALPHA * 50;
  assertRelClose(coolRes.reactions['N0']!.fx, -expectedTension, 1e-6, 'cooling tension start');
  assertRelClose(coolRes.reactions['N1']!.fx, expectedTension, 1e-6, 'cooling tension end');

  const dx = 3;
  const dy = 4;
  const dz = 5;
  const len3d = Math.hypot(dx, dy, dz);
  const inclinedModel: PipeModel = {
    nodes: [
      { id: 'A', x: 0, y: 0, z: 0 },
      { id: 'B', x: dx, y: dy, z: dz },
    ],
    elements: [makePipe('P1', 'A', 'B')],
    anchors: [{ nodeId: 'A' }, { nodeId: 'B' }],
  };
  const inclinedRes = solve(inclinedModel, { deltaT });
  assertRelClose(inclinedRes.elementForces['P1']!.localStart.fx, expectedForce, 1e-6, '3D local axial');
  assertRelClose(inclinedRes.reactions['A']!.fx, (expectedForce * dx) / len3d, 1e-6, '3D anchor fx');
  assertRelClose(inclinedRes.reactions['A']!.fy, (expectedForce * dy) / len3d, 1e-6, '3D anchor fy');
  assertRelClose(inclinedRes.reactions['A']!.fz, (expectedForce * dz) / len3d, 1e-6, '3D anchor fz');

  const freeThermalRes = solve(makeStraightRun(5, L, [0]), { deltaT });
  assertRelClose(
    freeThermalRes.displacements['N4']!.dx,
    STEEL_ALPHA * deltaT * L,
    1e-6,
    'free thermal growth',
  );
  assert.ok(Math.abs(freeThermalRes.reactions['N0']!.fx) < 1e-6);
});

test('closed form: guided cantilever under thermal offset (M = 6EI Delta / L^2)', () => {
  const L = 4;
  const headerLength = 25;
  const headerDeltaT = 120;
  const delta = STEEL_ALPHA * headerDeltaT * headerLength;
  const { I } = sectionProps(NPS6_OD, NPS6_WALL);
  const expectedMoment = (6 * STEEL_E * I * delta) / (L * L);
  const expectedShear = (12 * STEEL_E * I * delta) / (L * L * L);

  for (const numNodes of [2, 11]) {
    const model = makeStraightRun(numNodes, L, [0, numNodes - 1]);
    const endId = `N${numNodes - 1}`;
    const res = solve(model, {
      imposedDisplacements: [{ nodeId: endId, dy: delta }],
    });

    assertRelClose(Math.abs(res.reactions['N0']!.mz), expectedMoment, 1e-6, `start Mz (${numNodes} nodes)`);
    assertRelClose(Math.abs(res.reactions[endId]!.mz), expectedMoment, 1e-6, `end Mz (${numNodes} nodes)`);
    assertRelClose(res.reactions['N0']!.fy, -expectedShear, 1e-6, `start Vy (${numNodes} nodes)`);
    assertRelClose(res.reactions[endId]!.fy, expectedShear, 1e-6, `end Vy (${numNodes} nodes)`);
  }

  const zOffsetRes = solve(makeStraightRun(6, L, [0, 5]), {
    imposedDisplacements: [{ nodeId: 'N5', dz: delta }],
  });
  assertRelClose(Math.abs(zOffsetRes.reactions['N0']!.my), expectedMoment, 1e-6, 'guided cantilever My (Z offset)');
  assertRelClose(Math.abs(zOffsetRes.reactions['N5']!.my), expectedMoment, 1e-6, 'guided cantilever end My (Z offset)');

  const anchorImposedModel: PipeModel = {
    nodes: [
      { id: 'A', x: 0, y: 0, z: 0 },
      { id: 'B', x: L, y: 0, z: 0 },
    ],
    elements: [makePipe('P1', 'A', 'B')],
    anchors: [
      { nodeId: 'A' },
      { nodeId: 'B', imposedDisplacement: { dy: delta * 0.4 } },
    ],
  };
  const combinedRes = solve(anchorImposedModel, {
    imposedDisplacements: [{ nodeId: 'B', dy: delta * 0.6 }],
  });
  assertRelClose(
    Math.abs(combinedRes.reactions['A']!.mz),
    expectedMoment,
    1e-6,
    'superposed anchor + loadSet imposed displacement moment',
  );
});

test('performance: 2,000-node straight run solves in under 500 ms with closed-form accuracy', () => {
  const numNodes = 2000;
  const L = 100;
  const deltaT = 80;
  const fluidWeight = 150;
  const insulationWeight = 50;
  const { A, I } = sectionProps(NPS6_OD, NPS6_WALL);
  const w = STEEL_DENSITY * A * GRAVITY + fluidWeight + insulationWeight;

  const model = makeStraightRun(numNodes, L, [0, numNodes - 1], {
    fluidWeightPerLength: fluidWeight,
    insulationWeightPerLength: insulationWeight,
  });

  const t0 = performance.now();
  const res = solve(model, { gravity: true, deltaT });
  const elapsedMs = performance.now() - t0;

  assert.ok(elapsedMs < 500, `2,000-node solve took ${elapsedMs.toFixed(1)} ms (limit 500 ms)`);

  const midId = `N${Math.floor(numNodes / 2)}`;
  const expectedMidDefl = -(w * L ** 4) / (384 * STEEL_E * I);
  const expectedEndMoment = (w * L * L) / 12;
  const expectedAxial = STEEL_E * A * STEEL_ALPHA * deltaT;
  const totalWeight = w * L;
  const sumRy = res.reactions['N0']!.fy + res.reactions[`N${numNodes - 1}`]!.fy;

  assertRelClose(res.displacements[midId]!.dy, expectedMidDefl, 1e-3, '2000-node fixed-fixed midspan dy');
  assertRelClose(res.reactions['N0']!.mz, expectedEndMoment, 1e-3, '2000-node fixed-fixed start Mz');
  assertRelClose(res.reactions['N0']!.fx, expectedAxial, 1e-6, '2000-node axial thermal force');
  assertRelClose(sumRy, totalWeight, 1e-6, '2000-node vertical equilibrium');

  const shuffledNodes = [...model.nodes];
  for (let i = shuffledNodes.length - 1; i > 0; i--) {
    const j = (i * 7919) % (i + 1);
    const tmp = shuffledNodes[i]!;
    shuffledNodes[i] = shuffledNodes[j]!;
    shuffledNodes[j] = tmp;
  }
  const shuffledModel: PipeModel = {
    nodes: shuffledNodes,
    elements: model.elements,
    anchors: model.anchors,
  };
  const t1 = performance.now();
  const shuffledRes = solve(shuffledModel, { gravity: true, deltaT });
  const shuffledMs = performance.now() - t1;
  assert.ok(shuffledMs < 500, `shuffled 2,000-node solve took ${shuffledMs.toFixed(1)} ms`);
  assertRelClose(shuffledRes.displacements[midId]!.dy, expectedMidDefl, 1e-3, 'shuffled 2000-node midspan dy');

  const cantileverModel = makeStraightRun(numNodes, 20, [0]);
  const t2 = performance.now();
  const cantRes = solve(cantileverModel, { gravity: true });
  const cantMs = performance.now() - t2;
  const wBare = STEEL_DENSITY * A * GRAVITY;
  assert.ok(cantMs < 500, `2,000-node cantilever solve took ${cantMs.toFixed(1)} ms`);
  assertRelClose(cantRes.reactions['N0']!.fy, wBare * 20, 1e-6, '2000-node cantilever vertical equilibrium');
  assertRelClose(
    cantRes.displacements[`N${numNodes - 1}`]!.dy,
    -(wBare * 20 ** 4) / (8 * STEEL_E * I),
    1e-4,
    '2000-node cantilever tip deflection',
  );
});

test('equilibrium: 3D multi-branch piping system force and moment balance to 1e-6', () => {
  const model: PipeModel = {
    nodes: [
      { id: 'A1', x: 0, y: 0, z: 0 },
      { id: 'J1', x: 4, y: 0, z: 0 },
      { id: 'J2', x: 4, y: 3, z: 0 },
      { id: 'J3', x: 4, y: 3, z: 5 },
      { id: 'A2', x: 9, y: 3, z: 5 },
      { id: 'B1', x: 6, y: 1.5, z: -3 },
      { id: 'A3', x: 6, y: 0, z: -3 },
    ],
    elements: [
      makePipe('P1', 'A1', 'J1', { fluidWeightPerLength: 210, insulationWeightPerLength: 40 }),
      makePipe('P2', 'J1', 'J2', { fluidWeightPerLength: 210, insulationWeightPerLength: 40 }),
      makePipe('P3', 'J2', 'J3', { fluidWeightPerLength: 210, insulationWeightPerLength: 40 }),
      makePipe('P4', 'J3', 'A2', { fluidWeightPerLength: 210, insulationWeightPerLength: 40 }),
      makePipe('P5', 'J1', 'B1', {
        od: 0.1143,
        wall: 0.00602,
        fluidWeightPerLength: 95,
        insulationWeightPerLength: 25,
      }),
      makePipe('P6', 'B1', 'A3', {
        od: 0.1143,
        wall: 0.00602,
        fluidWeightPerLength: 95,
        insulationWeightPerLength: 25,
      }),
    ],
    anchors: [{ nodeId: 'A1' }, { nodeId: 'A2' }, { nodeId: 'A3' }],
  };

  const loadSet: LoadSet = {
    gravity: true,
    deltaT: 110,
    elementDeltaT: { P5: 40, P6: 40 },
    imposedDisplacements: [{ nodeId: 'A2', dx: 0.004, dy: -0.002, dz: 0.003 }],
    nodalLoads: [{ nodeId: 'J2', fx: 1200, fy: -3500, fz: -800, mx: 250, my: -150, mz: 400 }],
  };

  const res = solve(model, loadSet);

  const nodeById = new Map(model.nodes.map((n) => [n.id, n]));
  let totalWeight = 0;
  let extMx = 0;
  let extMy = 0;
  let extMz = 0;

  for (const el of model.elements) {
    const a = nodeById.get(el.startNodeId)!;
    const b = nodeById.get(el.endNodeId)!;
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const { A } = sectionProps(el.od, el.wall);
    const w =
      el.density * A * GRAVITY +
      (el.fluidWeightPerLength ?? 0) +
      (el.insulationWeightPerLength ?? 0);
    const W = w * L;
    totalWeight += W;

    const midX = (a.x + b.x) / 2;
    const midZ = (a.z + b.z) / 2;
    extMx += midZ * W;
    extMz += -midX * W;
  }

  let extFx = 0;
  let extFy = -totalWeight;
  let extFz = 0;
  for (const nl of loadSet.nodalLoads!) {
    const p = nodeById.get(nl.nodeId)!;
    const fx = nl.fx ?? 0;
    const fy = nl.fy ?? 0;
    const fz = nl.fz ?? 0;
    extFx += fx;
    extFy += fy;
    extFz += fz;
    extMx += (nl.mx ?? 0) + p.y * fz - p.z * fy;
    extMy += (nl.my ?? 0) + p.z * fx - p.x * fz;
    extMz += (nl.mz ?? 0) + p.x * fy - p.y * fx;
  }

  let rx = 0;
  let ry = 0;
  let rz = 0;
  let rmx = 0;
  let rmy = 0;
  let rmz = 0;
  for (const anchor of model.anchors) {
    const p = nodeById.get(anchor.nodeId)!;
    const r = res.reactions[anchor.nodeId]!;
    rx += r.fx;
    ry += r.fy;
    rz += r.fz;
    rmx += r.mx + p.y * r.fz - p.z * r.fy;
    rmy += r.my + p.z * r.fx - p.x * r.fz;
    rmz += r.mz + p.x * r.fy - p.y * r.fx;
  }

  const forceScale = Math.hypot(extFx, extFy, extFz);
  const momentScale = Math.hypot(extMx, extMy, extMz);
  assert.ok(Math.abs(rx + extFx) / forceScale < 1e-6, `Fx imbalance: ${rx + extFx}`);
  assert.ok(Math.abs(ry + extFy) / forceScale < 1e-6, `Fy imbalance: ${ry + extFy}`);
  assert.ok(Math.abs(rz + extFz) / forceScale < 1e-6, `Fz imbalance: ${rz + extFz}`);
  assert.ok(Math.abs(rmx + extMx) / momentScale < 1e-6, `Mx imbalance: ${rmx + extMx}`);
  assert.ok(Math.abs(rmy + extMy) / momentScale < 1e-6, `My imbalance: ${rmy + extMy}`);
  assert.ok(Math.abs(rmz + extMz) / momentScale < 1e-6, `Mz imbalance: ${rmz + extMz}`);

  const weightOnly = solve(model, { gravity: true });
  const weightSumRy = model.anchors.reduce(
    (sum, a) => sum + weightOnly.reactions[a.nodeId]!.fy,
    0,
  );
  assertRelClose(weightSumRy, totalWeight, 1e-6, 'gravity-only reaction sum equals applied weight');
});

test('mechanisms: unrestrained models throw clear MECHANISM error instead of NaN', () => {
  const noAnchors = makeStraightRun(3, 5, []);
  assert.throws(
    () => solve(noAnchors, { gravity: true }),
    (err: unknown) =>
      err instanceof IsostressError &&
      err.code === 'MECHANISM' &&
      /no anchors/i.test(err.message),
  );

  const disconnected: PipeModel = {
    nodes: [
      { id: 'A', x: 0, y: 0, z: 0 },
      { id: 'B', x: 2, y: 0, z: 0 },
      { id: 'C', x: 5, y: 0, z: 0 },
      { id: 'D', x: 7, y: 0, z: 0 },
    ],
    elements: [makePipe('E1', 'A', 'B'), makePipe('E2', 'C', 'D')],
    anchors: [{ nodeId: 'A' }],
  };
  assert.throws(
    () => solve(disconnected, { gravity: true }),
    (err: unknown) =>
      err instanceof IsostressError &&
      err.code === 'MECHANISM' &&
      err.message.includes('C'),
  );

  const isolatedNode: PipeModel = {
    nodes: [
      { id: 'A', x: 0, y: 0, z: 0 },
      { id: 'B', x: 2, y: 0, z: 0 },
      { id: 'LONELY', x: 10, y: 0, z: 0 },
    ],
    elements: [makePipe('E1', 'A', 'B')],
    anchors: [{ nodeId: 'A' }],
  };
  assert.throws(
    () => solve(isolatedNode, { gravity: true }),
    (err: unknown) =>
      err instanceof IsostressError &&
      err.code === 'MECHANISM' &&
      err.message.includes('LONELY'),
  );
});

test('boundary validation: illegal models and load sets are rejected cleanly', () => {
  const missingNodeModel: PipeModel = {
    nodes: [{ id: 'A', x: 0, y: 0, z: 0 }],
    elements: [makePipe('E1', 'A', 'MISSING')],
    anchors: [{ nodeId: 'A' }],
  };
  assert.throws(
    () => solve(missingNodeModel, {}),
    (err: unknown) =>
      err instanceof IsostressError &&
      err.code === 'INVALID_MODEL' &&
      err.message.includes('MISSING'),
  );

  const zeroLengthCoincident: PipeModel = {
    nodes: [
      { id: 'A', x: 1, y: 2, z: 3 },
      { id: 'B', x: 1, y: 2, z: 3 },
    ],
    elements: [makePipe('E1', 'A', 'B')],
    anchors: [{ nodeId: 'A' }],
  };
  assert.throws(
    () => solve(zeroLengthCoincident, {}),
    (err: unknown) =>
      err instanceof IsostressError &&
      err.code === 'INVALID_MODEL' &&
      /zero length/i.test(err.message),
  );

  const selfLoop: PipeModel = {
    nodes: [{ id: 'A', x: 0, y: 0, z: 0 }],
    elements: [makePipe('E1', 'A', 'A')],
    anchors: [{ nodeId: 'A' }],
  };
  assert.throws(
    () => solve(selfLoop, {}),
    (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_MODEL',
  );

  const invalidCases: PipeModel[] = [
    { nodes: [], elements: [], anchors: [] },
    {
      nodes: [
        { id: 'A', x: 0, y: 0, z: 0 },
        { id: 'A', x: 1, y: 0, z: 0 },
      ],
      elements: [],
      anchors: [{ nodeId: 'A' }],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { wall: NPS6_OD / 2 })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { od: -0.1 })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { E: 0 })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { nu: 0.5 })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { density: -1 })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      elements: [makePipe('E0', 'N0', 'N1', { fluidWeightPerLength: Number.NaN })],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      anchors: [{ nodeId: 'N0' }, { nodeId: 'N0' }],
    },
    {
      ...makeStraightRun(2, 5, [0]),
      anchors: [{ nodeId: 'GHOST' }],
    },
  ];

  for (const badModel of invalidCases) {
    assert.throws(
      () => solve(badModel, {}),
      (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_MODEL',
    );
  }

  const validModel = makeStraightRun(3, 4, [0]);
  const badLoads: LoadSet[] = [
    { imposedDisplacements: [{ nodeId: 'N1', dy: 0.01 }] },
    {
      imposedDisplacements: [
        { nodeId: 'N0', dy: 0.01 },
        { nodeId: 'N0', dy: 0.02 },
      ],
    },
    { elementDeltaT: { NO_SUCH_ELEMENT: 100 } },
    { nodalLoads: [{ nodeId: 'NO_SUCH_NODE', fy: -100 }] },
    { deltaT: Number.POSITIVE_INFINITY },
    { gravityAcceleration: -9.81 },
  ];

  for (const badLoad of badLoads) {
    assert.throws(
      () => solve(validModel, badLoad),
      (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_LOAD_SET',
    );
  }
});

test('JSON serialisability: plain JSON model and result round-trip cleanly', () => {
  const model = makeStraightRun(4, 6, [0, 3], {
    fluidWeightPerLength: 100,
    insulationWeightPerLength: 30,
  });
  const loadSet: LoadSet = {
    gravity: true,
    deltaT: 90,
    imposedDisplacements: [{ nodeId: 'N3', dy: 0.005 }],
    nodalLoads: [{ nodeId: 'N1', fz: -500 }],
  };

  const parsedModel = JSON.parse(JSON.stringify(model)) as PipeModel;
  const parsedLoad = JSON.parse(JSON.stringify(loadSet)) as LoadSet;
  const res = solve(parsedModel, parsedLoad);
  const roundTripped = JSON.parse(JSON.stringify(res));
  assert.deepEqual(roundTripped, res);
});

test('vertical pipe under self weight: axial compression wL^2 / 2EA and reaction wL', () => {
  const L = 10;
  const numNodes = 21;
  const dy = L / (numNodes - 1);
  const { A } = sectionProps(NPS6_OD, NPS6_WALL);
  const w = STEEL_DENSITY * A * GRAVITY + 120;

  const nodes: PipeNode[] = Array.from({ length: numNodes }, (_, i) => ({
    id: `V${i}`,
    x: 0,
    y: i * dy,
    z: 0,
  }));
  const elements: PipeElement[] = Array.from({ length: numNodes - 1 }, (_, i) =>
    makePipe(`VE${i}`, `V${i}`, `V${i + 1}`, { fluidWeightPerLength: 120 }),
  );
  const res = solve({ nodes, elements, anchors: [{ nodeId: 'V0' }] }, { gravity: true });

  assertRelClose(res.reactions['V0']!.fy, w * L, 1e-6, 'vertical column reaction fy');
  assertRelClose(
    res.displacements[`V${numNodes - 1}`]!.dy,
    -(w * L * L) / (2 * STEEL_E * A),
    1e-6,
    'vertical column top axial compression',
  );
});

test('edge cases: zero loads, omitted optional fields, load directly on anchor, runtime malformed JSON', () => {
  const minimalModel: PipeModel = {
    nodes: [
      { id: 'A', x: 0, y: 0, z: 0 },
      { id: 'B', x: 3, y: 0, z: 0 },
    ],
    elements: [
      {
        id: 'P1',
        startNodeId: 'A',
        endNodeId: 'B',
        od: NPS6_OD,
        wall: NPS6_WALL,
        E: STEEL_E,
        density: STEEL_DENSITY,
        thermalExpansion: STEEL_ALPHA,
      },
    ],
    anchors: [{ nodeId: 'A' }],
  };

  const zeroRes = solve(minimalModel, {});
  assert.deepEqual(zeroRes.displacements['B'], { dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, rz: 0 });
  assert.deepEqual(zeroRes.reactions['A'], { fx: 0, fy: 0, fz: 0, mx: 0, my: 0, mz: 0 });

  const allAnchored: PipeModel = {
    ...minimalModel,
    anchors: [{ nodeId: 'A' }, { nodeId: 'B' }],
  };
  const directLoadRes = solve(allAnchored, {
    nodalLoads: [{ nodeId: 'A', fy: -2500, mz: 300 }],
  });
  assertRelClose(directLoadRes.reactions['A']!.fy, 2500, 1e-9, 'direct load on anchor fy');
  assertRelClose(directLoadRes.reactions['A']!.mz, -300, 1e-9, 'direct load on anchor mz');

  assert.throws(
    () => solve(null as unknown as PipeModel, {}),
    (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_MODEL',
  );
  assert.throws(
    () => solve(minimalModel, null as unknown as LoadSet),
    (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_LOAD_SET',
  );
  assert.throws(
    () =>
      solve(
        {
          nodes: [{ id: 'A', x: '0' as unknown as number, y: 0, z: 0 }],
          elements: [],
          anchors: [{ nodeId: 'A' }],
        },
        {},
      ),
    (err: unknown) => err instanceof IsostressError && err.code === 'INVALID_MODEL',
  );
});

test('pure library: bundles cleanly for the browser with zero Node or DOM imports', async () => {
  const esbuild = await import('esbuild');
  const out = await esbuild.build({
    entryPoints: ['isostress/src/index.ts'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
  });
  assert.equal(out.errors.length, 0);
  assert.equal(out.outputFiles.length, 1);
  const code = out.outputFiles[0]!.text;
  assert.ok(!code.includes('node:'), 'browser bundle must not reference node: modules');
  assert.ok(!/\b(window|document)\b/.test(code), 'pure library must not reference DOM globals');
});
