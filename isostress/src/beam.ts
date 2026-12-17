import type { ValidatedElement } from './validate.ts';

export interface PipeSection {
  area: number;
  momentOfInertia: number;
  torsionalConstant: number;
  shearModulus: number;
}

export interface ElementModel {
  length: number;
  eaOverL: number;
  gjOverL: number;
  eiOverL: number;
  rotation: Float64Array;
  localEquivalentLoad: Float64Array;
}

export interface ElementAssembly extends ElementModel {
  globalStiffness: Float64Array;
  globalEquivalentLoad: Float64Array;
}

export function pipeSection(od: number, wall: number, E: number, nu: number): PipeSection {
  const id = od - 2 * wall;
  const od2 = od * od;
  const id2 = id * id;
  const area = (Math.PI / 4) * (od2 - id2);
  const momentOfInertia = (Math.PI / 64) * (od2 * od2 - id2 * id2);
  const torsionalConstant = 2 * momentOfInertia;
  const shearModulus = E / (2 * (1 + nu));
  return { area, momentOfInertia, torsionalConstant, shearModulus };
}

export function elementRotationMatrix(
  dx: number,
  dy: number,
  dz: number,
  length: number,
): Float64Array {
  const cx = dx / length;
  const cy = dy / length;
  const cz = dz / length;

  let refX: number;
  let refY: number;
  let refZ: number;
  if (Math.abs(cy) < 1 - 1e-10) {
    refX = 0;
    refY = 1;
    refZ = 0;
  } else {
    refX = cy >= 0 ? -1 : 1;
    refY = 0;
    refZ = 0;
  }

  let zx = cy * refZ - cz * refY;
  let zy = cz * refX - cx * refZ;
  let zz = cx * refY - cy * refX;
  const zLen = Math.hypot(zx, zy, zz);
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  const yx = zy * cz - zz * cy;
  const yy = zz * cx - zx * cz;
  const yz = zx * cy - zy * cx;

  const R = new Float64Array(9);
  R[0] = cx;
  R[1] = cy;
  R[2] = cz;
  R[3] = yx;
  R[4] = yy;
  R[5] = yz;
  R[6] = zx;
  R[7] = zy;
  R[8] = zz;
  return R;
}

export function localStiffnessMatrix(
  length: number,
  eaOverL: number,
  gjOverL: number,
  eiOverL: number,
): Float64Array {
  const K = new Float64Array(144);
  const L = length;
  const k12 = (12 * eiOverL) / (L * L);
  const k6 = (6 * eiOverL) / L;
  const k4 = 4 * eiOverL;
  const k2 = 2 * eiOverL;

  const set = (r: number, c: number, v: number): void => {
    K[r * 12 + c] = v;
  };

  set(0, 0, eaOverL);
  set(0, 6, -eaOverL);
  set(6, 0, -eaOverL);
  set(6, 6, eaOverL);

  set(3, 3, gjOverL);
  set(3, 9, -gjOverL);
  set(9, 3, -gjOverL);
  set(9, 9, gjOverL);

  set(1, 1, k12);
  set(1, 5, k6);
  set(1, 7, -k12);
  set(1, 11, k6);
  set(5, 1, k6);
  set(5, 5, k4);
  set(5, 7, -k6);
  set(5, 11, k2);
  set(7, 1, -k12);
  set(7, 5, -k6);
  set(7, 7, k12);
  set(7, 11, -k6);
  set(11, 1, k6);
  set(11, 5, k2);
  set(11, 7, -k6);
  set(11, 11, k4);

  set(2, 2, k12);
  set(2, 4, -k6);
  set(2, 8, -k12);
  set(2, 10, -k6);
  set(4, 2, -k6);
  set(4, 4, k4);
  set(4, 8, k6);
  set(4, 10, k2);
  set(8, 2, -k12);
  set(8, 4, k6);
  set(8, 8, k12);
  set(8, 10, k6);
  set(10, 2, -k6);
  set(10, 4, k2);
  set(10, 8, k6);
  set(10, 10, k4);

  return K;
}

export function transformStiffnessToGlobal(
  KLocal: Float64Array,
  R: Float64Array,
): Float64Array {
  const KGlobal = new Float64Array(144);
  const tmp = new Float64Array(9);

  for (let br = 0; br < 4; br++) {
    const r0 = br * 3;
    for (let bc = 0; bc <= br; bc++) {
      const c0 = bc * 3;
      for (let i = 0; i < 3; i++) {
        const kRow = (r0 + i) * 12 + c0;
        const k0 = KLocal[kRow]!;
        const k1 = KLocal[kRow + 1]!;
        const k2 = KLocal[kRow + 2]!;
        for (let j = 0; j < 3; j++) {
          tmp[i * 3 + j] = k0 * R[j]! + k1 * R[3 + j]! + k2 * R[6 + j]!;
        }
      }

      for (let i = 0; i < 3; i++) {
        const r0i = R[i]!;
        const r1i = R[3 + i]!;
        const r2i = R[6 + i]!;
        for (let j = 0; j < 3; j++) {
          const val = r0i * tmp[j]! + r1i * tmp[3 + j]! + r2i * tmp[6 + j]!;
          KGlobal[(r0 + i) * 12 + (c0 + j)] = val;
          if (br !== bc) {
            KGlobal[(c0 + j) * 12 + (r0 + i)] = val;
          }
        }
      }
    }
  }

  return KGlobal;
}

export function transformVectorToGlobal(
  R: Float64Array,
  vLocal: Float64Array,
  out: Float64Array,
): Float64Array {
  const r0 = R[0]!;
  const r1 = R[1]!;
  const r2 = R[2]!;
  const r3 = R[3]!;
  const r4 = R[4]!;
  const r5 = R[5]!;
  const r6 = R[6]!;
  const r7 = R[7]!;
  const r8 = R[8]!;

  for (let b = 0; b < 12; b += 3) {
    const vx = vLocal[b]!;
    const vy = vLocal[b + 1]!;
    const vz = vLocal[b + 2]!;
    out[b] = r0 * vx + r3 * vy + r6 * vz;
    out[b + 1] = r1 * vx + r4 * vy + r7 * vz;
    out[b + 2] = r2 * vx + r5 * vy + r8 * vz;
  }
  return out;
}

export function buildElementAssembly(
  element: ValidatedElement,
  gravity: boolean,
  gravityAcceleration: number,
): ElementAssembly {
  const section = pipeSection(element.od, element.wall, element.E, element.nu);
  const L = element.length;
  const eaOverL = (element.E * section.area) / L;
  const gjOverL = (section.shearModulus * section.torsionalConstant) / L;
  const eiOverL = (element.E * section.momentOfInertia) / L;

  const rotation = elementRotationMatrix(element.dx, element.dy, element.dz, L);
  const localStiffness = localStiffnessMatrix(L, eaOverL, gjOverL, eiOverL);
  const globalStiffness = transformStiffnessToGlobal(localStiffness, rotation);

  const localEquivalentLoad = new Float64Array(12);

  if (gravity) {
    const weightPerLength =
      element.density * section.area * gravityAcceleration +
      element.fluidWeightPerLength +
      element.insulationWeightPerLength;
    if (weightPerLength !== 0) {
      const qx = -rotation[1]! * weightPerLength;
      const qy = -rotation[4]! * weightPerLength;
      const qz = -rotation[7]! * weightPerLength;
      const halfL = L / 2;
      const l2Over12 = (L * L) / 12;

      localEquivalentLoad[0] = qx * halfL;
      localEquivalentLoad[6] = qx * halfL;

      localEquivalentLoad[1] = qy * halfL;
      localEquivalentLoad[5] = qy * l2Over12;
      localEquivalentLoad[7] = qy * halfL;
      localEquivalentLoad[11] = -qy * l2Over12;

      localEquivalentLoad[2] = qz * halfL;
      localEquivalentLoad[4] = -qz * l2Over12;
      localEquivalentLoad[8] = qz * halfL;
      localEquivalentLoad[10] = qz * l2Over12;
    }
  }

  if (element.deltaT !== 0 && element.thermalExpansion !== 0) {
    const thermalForce =
      element.E * section.area * element.thermalExpansion * element.deltaT;
    localEquivalentLoad[0] = localEquivalentLoad[0]! - thermalForce;
    localEquivalentLoad[6] = localEquivalentLoad[6]! + thermalForce;
  }

  const globalEquivalentLoad = transformVectorToGlobal(
    rotation,
    localEquivalentLoad,
    new Float64Array(12),
  );

  return {
    length: L,
    eaOverL,
    gjOverL,
    eiOverL,
    rotation,
    localEquivalentLoad,
    globalStiffness,
    globalEquivalentLoad,
  };
}

export function recoverLocalEndForces(
  model: ElementModel,
  uGlobal: Float64Array,
  fLocalOut: Float64Array,
): Float64Array {
  const R = model.rotation;
  const r0 = R[0]!;
  const r1 = R[1]!;
  const r2 = R[2]!;
  const r3 = R[3]!;
  const r4 = R[4]!;
  const r5 = R[5]!;
  const r6 = R[6]!;
  const r7 = R[7]!;
  const r8 = R[8]!;

  const dux = uGlobal[6]! - uGlobal[0]!;
  const duy = uGlobal[7]! - uGlobal[1]!;
  const duz = uGlobal[8]! - uGlobal[2]!;
  const duLocal = r0 * dux + r1 * duy + r2 * duz;
  const dvLocal = r3 * dux + r4 * duy + r5 * duz;
  const dwLocal = r6 * dux + r7 * duy + r8 * duz;

  const rx1 = uGlobal[3]!;
  const ry1 = uGlobal[4]!;
  const rz1 = uGlobal[5]!;
  const tx1 = r0 * rx1 + r1 * ry1 + r2 * rz1;
  const ty1 = r3 * rx1 + r4 * ry1 + r5 * rz1;
  const tz1 = r6 * rx1 + r7 * ry1 + r8 * rz1;

  const rx2 = uGlobal[9]!;
  const ry2 = uGlobal[10]!;
  const rz2 = uGlobal[11]!;
  const tx2 = r0 * rx2 + r1 * ry2 + r2 * rz2;
  const ty2 = r3 * rx2 + r4 * ry2 + r5 * rz2;
  const tz2 = r6 * rx2 + r7 * ry2 + r8 * rz2;

  const { length: L, eaOverL, gjOverL, eiOverL, localEquivalentLoad: feq } = model;

  const fx2 = eaOverL * duLocal;
  const mx2 = gjOverL * (tx2 - tx1);

  const gammaZ = 0.5 * (tz1 + tz2) - dvLocal / L;
  const kappaZ = tz2 - tz1;
  const fy1 = ((12 * eiOverL) / L) * gammaZ;
  const mzCommon = 6 * eiOverL * gammaZ;
  const mzDiff = eiOverL * kappaZ;

  const gammaY = 0.5 * (ty1 + ty2) + dwLocal / L;
  const kappaY = ty2 - ty1;
  const fz1 = -((12 * eiOverL) / L) * gammaY;
  const myCommon = 6 * eiOverL * gammaY;
  const myDiff = eiOverL * kappaY;

  fLocalOut[0] = -fx2 - feq[0]!;
  fLocalOut[1] = fy1 - feq[1]!;
  fLocalOut[2] = fz1 - feq[2]!;
  fLocalOut[3] = -mx2 - feq[3]!;
  fLocalOut[4] = myCommon - myDiff - feq[4]!;
  fLocalOut[5] = mzCommon - mzDiff - feq[5]!;

  fLocalOut[6] = fx2 - feq[6]!;
  fLocalOut[7] = -fy1 - feq[7]!;
  fLocalOut[8] = -fz1 - feq[8]!;
  fLocalOut[9] = mx2 - feq[9]!;
  fLocalOut[10] = myCommon + myDiff - feq[10]!;
  fLocalOut[11] = mzCommon + mzDiff - feq[11]!;

  return fLocalOut;
}
