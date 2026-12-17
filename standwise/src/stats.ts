import type { ConfidenceMetrics, SampleSizeAdvice } from './types.ts';

const Z_95 = 1.959963984540054;
const TARGET_ALLOWABLE_ERROR = 0.2;

const T_CRITICAL_95_TABLE: readonly number[] = [
  0,
  12.706205, 4.302653, 3.182446, 2.776445, 2.570582,
  2.446912, 2.364624, 2.306004, 2.262157, 2.228139,
  2.200985, 2.178813, 2.160369, 2.144787, 2.13145,
  2.119905, 2.109816, 2.100922, 2.093024, 2.085963,
  2.079614, 2.073873, 2.068658, 2.063899, 2.059539,
  2.055529, 2.051831, 2.048407, 2.04523, 2.042272,
];

export function tCritical95(degreesOfFreedom: number): number {
  if (!Number.isInteger(degreesOfFreedom) || degreesOfFreedom < 1) {
    throw new RangeError(`degreesOfFreedom must be a positive integer, received ${String(degreesOfFreedom)}`);
  }
  const exact = T_CRITICAL_95_TABLE[degreesOfFreedom];
  if (exact !== undefined) return exact;
  const g1 = (Z_95 ** 3 + Z_95) / 4;
  const g2 = (5 * Z_95 ** 5 + 16 * Z_95 ** 3 + 3 * Z_95) / 96;
  const g3 = (3 * Z_95 ** 7 + 19 * Z_95 ** 5 + 17 * Z_95 ** 3 - 15 * Z_95) / 384;
  const g4 = (79 * Z_95 ** 9 + 776 * Z_95 ** 7 + 1482 * Z_95 ** 5 - 1920 * Z_95 ** 3 - 945 * Z_95) / 92160;
  return (
    Z_95 +
    g1 / degreesOfFreedom +
    g2 / degreesOfFreedom ** 2 +
    g3 / degreesOfFreedom ** 3 +
    g4 / degreesOfFreedom ** 4
  );
}

export function arithmeticMean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

export function sampleStandardDeviation(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const mean = arithmeticMean(values);
  let sumSquaredDiffs = 0;
  for (const value of values) {
    const diff = value - mean;
    sumSquaredDiffs += diff * diff;
  }
  return Math.sqrt(sumSquaredDiffs / (values.length - 1));
}

export const NOT_ENOUGH_POINTS_CONFIDENCE: ConfidenceMetrics = {
  status: 'not_enough_points',
  standardError: 0,
  marginOfError: 0,
  interval95: { low: 0, high: 0 },
  samplingErrorPercent: 0,
  tValue: 0,
};

export function computeConfidence(values: readonly number[], hasTalliedTrees: boolean): ConfidenceMetrics {
  if (values.length < 2 || !hasTalliedTrees) {
    return NOT_ENOUGH_POINTS_CONFIDENCE;
  }
  const mean = arithmeticMean(values);
  const sd = sampleStandardDeviation(values);
  const standardError = sd / Math.sqrt(values.length);
  const tValue = tCritical95(values.length - 1);
  const marginOfError = tValue * standardError;
  const low = Math.max(0, mean - marginOfError);
  const high = mean + marginOfError;
  const samplingErrorPercent = mean > 0 ? (marginOfError / mean) * 100 : 0;
  return {
    status: 'ok',
    standardError,
    marginOfError,
    interval95: { low, high },
    samplingErrorPercent,
    tValue,
  };
}

export function scaleConfidence(confidence: ConfidenceMetrics, factor: number): ConfidenceMetrics {
  if (confidence.status === 'not_enough_points') {
    return NOT_ENOUGH_POINTS_CONFIDENCE;
  }
  return {
    status: 'ok',
    standardError: confidence.standardError * factor,
    marginOfError: confidence.marginOfError * factor,
    interval95: {
      low: confidence.interval95.low * factor,
      high: confidence.interval95.high * factor,
    },
    samplingErrorPercent: confidence.samplingErrorPercent,
    tValue: confidence.tValue,
  };
}

export function computePointsNeededForTarget(coefficientOfVariation: number): number {
  if (coefficientOfVariation <= 0) return 2;
  let n = Math.max(2, Math.ceil(((Z_95 * coefficientOfVariation) / TARGET_ALLOWABLE_ERROR) ** 2));
  while ((tCritical95(n - 1) * coefficientOfVariation) / Math.sqrt(n) > TARGET_ALLOWABLE_ERROR) {
    n += 1;
  }
  return n;
}

export function computeSampleSizeAdvice(values: readonly number[], hasTalliedTrees: boolean): SampleSizeAdvice {
  const currentPoints = values.length;
  if (currentPoints < 2) {
    return {
      status: 'not_enough_points',
      reason: 'fewer_than_two_points',
      targetErrorPercent: 20,
      confidenceLevel: 0.95,
      currentPoints,
      pointsNeeded: null,
      additionalPointsNeeded: null,
      coefficientOfVariation: null,
      meetsTarget: false,
    };
  }
  const mean = arithmeticMean(values);
  if (!hasTalliedTrees || mean <= 0) {
    return {
      status: 'not_enough_points',
      reason: 'no_trees_tallied',
      targetErrorPercent: 20,
      confidenceLevel: 0.95,
      currentPoints,
      pointsNeeded: null,
      additionalPointsNeeded: null,
      coefficientOfVariation: null,
      meetsTarget: false,
    };
  }
  const sd = sampleStandardDeviation(values);
  const coefficientOfVariation = sd / mean;
  const pointsNeeded = computePointsNeededForTarget(coefficientOfVariation);
  const additionalPointsNeeded = Math.max(0, pointsNeeded - currentPoints);
  return {
    status: 'ok',
    targetErrorPercent: 20,
    confidenceLevel: 0.95,
    currentPoints,
    pointsNeeded,
    additionalPointsNeeded,
    coefficientOfVariation,
    meetsTarget: currentPoints >= pointsNeeded,
  };
}
