import {
  BUNDLING_FACTORS,
  CONDUCTORS,
  COPPER_RESISTIVITY_K,
  ENGINE_ROOM_FACTORS,
  FUSE_CONTINUOUS_LOAD_FACTOR,
  INPUT_BOUNDS,
  STANDARD_FUSE_RATINGS,
  VOLTAGE_DROP_LIMITS,
} from './tables.ts';
import type { BundlingFactorEntry, ConductorEntry, FuseRatingEntry } from './tables.ts';
import type {
  CircuitInput,
  LimitingFactor,
  SizingResult,
  TableValueUsed,
} from './types.ts';

const EPS = 1e-9;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function validateInput(input: CircuitInput): string | null {
  const voltage: number = input.voltage;
  if (voltage !== 12 && voltage !== 24) {
    return `System voltage must be 12 V or 24 V (received ${String(voltage)}).`;
  }
  if (!Number.isFinite(input.currentA) || input.currentA <= 0) {
    return 'Load current must be a positive number greater than 0 A.';
  }
  if (input.currentA > INPUT_BOUNDS.maxCurrentA) {
    return `Load current of ${input.currentA} A exceeds the ${INPUT_BOUNDS.maxCurrentA} A maximum for a single DC circuit.`;
  }
  if (!Number.isFinite(input.oneWayLengthFt) || input.oneWayLengthFt <= 0) {
    return 'One-way run length must be a positive number greater than 0 ft.';
  }
  if (input.oneWayLengthFt > INPUT_BOUNDS.maxOneWayLengthFt) {
    return `One-way run length of ${input.oneWayLengthFt} ft exceeds the ${INPUT_BOUNDS.maxOneWayLengthFt} ft maximum for a single DC circuit.`;
  }
  if (typeof input.critical !== 'boolean') {
    return 'Critical circuit flag must be true or false.';
  }
  if (typeof input.engineRoom !== 'boolean') {
    return 'Engine-room routing flag must be true or false.';
  }
  if (
    !Number.isInteger(input.conductorsInBundle) ||
    input.conductorsInBundle < 1 ||
    input.conductorsInBundle > INPUT_BOUNDS.maxConductorsInBundle
  ) {
    return `Conductors in bundle must be a whole number between 1 and ${INPUT_BOUNDS.maxConductorsInBundle}.`;
  }
  return null;
}

function findBundlingEntry(conductorsInBundle: number): BundlingFactorEntry {
  let matched = BUNDLING_FACTORS[0];
  for (const entry of BUNDLING_FACTORS) {
    matched = entry;
    const withinMin = conductorsInBundle >= entry.minConductors;
    const withinMax = entry.maxConductors === null || conductorsInBundle <= entry.maxConductors;
    if (withinMin && withinMax) {
      return entry;
    }
  }
  return matched;
}

function deratedAmpacityFor(
  conductor: ConductorEntry,
  engineRoomFactor: number,
  bundlingFactor: number,
): number {
  return roundTo(conductor.ampacity30C * engineRoomFactor * bundlingFactor, 3);
}

interface FuseSelection {
  readonly entry: FuseRatingEntry;
  readonly usedContinuousTarget: boolean;
}

function selectFuse(currentA: number, deratedAmpacityA: number): FuseSelection | null {
  const targetA = currentA * FUSE_CONTINUOUS_LOAD_FACTOR.value;
  for (const entry of STANDARD_FUSE_RATINGS) {
    if (entry.ratingA >= targetA - EPS && entry.ratingA <= deratedAmpacityA + EPS) {
      return { entry, usedContinuousTarget: true };
    }
  }
  let fallback: FuseRatingEntry | null = null;
  for (const entry of STANDARD_FUSE_RATINGS) {
    if (entry.ratingA >= currentA - EPS && entry.ratingA <= deratedAmpacityA + EPS) {
      fallback = entry;
    }
  }
  if (fallback !== null) {
    return { entry: fallback, usedContinuousTarget: false };
  }
  return null;
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(roundTo(n, 2));
}

function buildWireReason(params: {
  chosen: ConductorEntry;
  limitingFactor: LimitingFactor;
  ampacityConductor: ConductorEntry;
  dropConductor: ConductorEntry;
  upsizedForFuseGap: boolean;
  currentA: number;
  deratedAmpacityA: number;
  voltageDropV: number;
  voltageDropPercent: number;
  maxDropPercent: 3 | 10;
  roundTripLengthFt: number;
  engineRoom: boolean;
  conductorsInBundle: number;
}): string {
  const {
    chosen,
    limitingFactor,
    ampacityConductor,
    dropConductor,
    upsizedForFuseGap,
    currentA,
    deratedAmpacityA,
    voltageDropV,
    voltageDropPercent,
    maxDropPercent,
    roundTripLengthFt,
    engineRoom,
    conductorsInBundle,
  } = params;

  const conditionParts: string[] = ['105°C wire'];
  if (engineRoom) conditionParts.push('engine room ×0.85');
  if (conductorsInBundle >= 3) conditionParts.push(`${conductorsInBundle} bundled`);
  const conditionText = conditionParts.join(', ');

  if (ampacityConductor.gauge === dropConductor.gauge) {
    return `${chosen.gauge} AWG satisfies both ampacity (${formatNumber(deratedAmpacityA)} A derated >= ${formatNumber(currentA)} A with ${conditionText}) and ${maxDropPercent}% drop (${formatNumber(voltageDropPercent)}% / ${formatNumber(voltageDropV)} V over ${formatNumber(roundTripLengthFt)} ft round trip); ${limitingFactor === 'ampacity' ? 'ampacity' : 'voltage drop'} has the tighter margin.`;
  }

  if (limitingFactor === 'voltage_drop') {
    return `Voltage drop decides: ${chosen.gauge} AWG holds drop to ${formatNumber(voltageDropPercent)}% (${formatNumber(voltageDropV)} V) over ${formatNumber(roundTripLengthFt)} ft round trip (<= ${maxDropPercent}% limit), larger than the ${ampacityConductor.gauge} AWG ampacity minimum.`;
  }

  if (upsizedForFuseGap) {
    return `Ampacity decides: ${chosen.gauge} AWG (${formatNumber(deratedAmpacityA)} A derated with ${conditionText}) is required so a standard fuse can carry ${formatNumber(currentA)} A without exceeding wire ampacity; voltage drop alone needed ${dropConductor.gauge} AWG.`;
  }

  return `Ampacity decides: ${chosen.gauge} AWG (${formatNumber(deratedAmpacityA)} A derated >= ${formatNumber(currentA)} A with ${conditionText}) is larger than the ${dropConductor.gauge} AWG minimum for ${maxDropPercent}% voltage drop (${formatNumber(voltageDropPercent)}% / ${formatNumber(voltageDropV)} V).`;
}

function buildFuseReason(params: {
  fuseRatingA: number;
  usedContinuousTarget: boolean;
  currentA: number;
  chosenGauge: string;
  deratedAmpacityA: number;
}): string {
  const { fuseRatingA, usedContinuousTarget, currentA, chosenGauge, deratedAmpacityA } = params;
  const targetA = roundTo(currentA * FUSE_CONTINUOUS_LOAD_FACTOR.value, 2);
  if (usedContinuousTarget) {
    return `${fuseRatingA} A fuse is the smallest standard marine rating at or above 125% of load (${formatNumber(targetA)} A) and within ${chosenGauge} AWG's ${formatNumber(deratedAmpacityA)} A derated ampacity.`;
  }
  return `${fuseRatingA} A fuse is the largest standard marine rating within ${chosenGauge} AWG's ${formatNumber(deratedAmpacityA)} A derated ampacity while staying at or above the ${formatNumber(currentA)} A load (125% target of ${formatNumber(targetA)} A exceeds wire ampacity).`;
}

interface IndexedConductor {
  readonly index: number;
  readonly entry: ConductorEntry;
}

export function sizeCircuit(input: CircuitInput): SizingResult {
  const validationError = validateInput(input);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }

  const roundTripLengthFt = roundTo(input.oneWayLengthFt * 2, 6);
  const maxVoltageDropPercent: 3 | 10 = input.critical ? 3 : 10;
  const dropLimitEntry = input.critical
    ? VOLTAGE_DROP_LIMITS.critical
    : VOLTAGE_DROP_LIMITS.nonCritical;
  const maxDropV = input.voltage * (maxVoltageDropPercent / 100);
  const requiredCircularMils =
    (COPPER_RESISTIVITY_K.value * input.currentA * roundTripLengthFt) / maxDropV;

  const engineRoomEntry = input.engineRoom
    ? ENGINE_ROOM_FACTORS.inside
    : ENGINE_ROOM_FACTORS.outside;
  const bundlingEntry = findBundlingEntry(input.conductorsInBundle);

  const largestConductor = CONDUCTORS[CONDUCTORS.length - 1];
  const maxDeratedAmpacity = deratedAmpacityFor(
    largestConductor,
    engineRoomEntry.value,
    bundlingEntry.factor,
  );

  let rawAmpacityMatch: IndexedConductor | null = null;
  let ampacityMatch: IndexedConductor | null = null;
  for (let i = 0; i < CONDUCTORS.length; i += 1) {
    const conductor = CONDUCTORS[i];
    const derated = deratedAmpacityFor(conductor, engineRoomEntry.value, bundlingEntry.factor);
    if (derated >= input.currentA - EPS) {
      if (rawAmpacityMatch === null) {
        rawAmpacityMatch = { index: i, entry: conductor };
      }
      if (ampacityMatch === null && selectFuse(input.currentA, derated) !== null) {
        ampacityMatch = { index: i, entry: conductor };
      }
    }
  }

  if (rawAmpacityMatch === null) {
    return {
      ok: false,
      error: `Load current of ${formatNumber(input.currentA)} A exceeds the ${formatNumber(maxDeratedAmpacity)} A derated ampacity of 4/0 AWG under these installation conditions; reduce bundling, reroute out of the engine room, or split the circuit.`,
    };
  }

  if (ampacityMatch === null) {
    return {
      ok: false,
      error: `No standard fuse rating sits between the ${formatNumber(input.currentA)} A load and 4/0 AWG's ${formatNumber(maxDeratedAmpacity)} A derated ampacity; split the circuit or reduce derating.`,
    };
  }

  let dropMatch: IndexedConductor | null = null;
  for (let i = 0; i < CONDUCTORS.length; i += 1) {
    const conductor = CONDUCTORS[i];
    if (conductor.circularMils >= requiredCircularMils - EPS) {
      dropMatch = { index: i, entry: conductor };
      break;
    }
  }

  if (dropMatch === null) {
    return {
      ok: false,
      error: `Circuit requires ${Math.ceil(requiredCircularMils)} circular mils for a ${maxVoltageDropPercent}% drop over ${formatNumber(roundTripLengthFt)} ft round trip, which exceeds 4/0 AWG (${largestConductor.circularMils} CM); shorten the run, use a 24 V system, or use parallel conductors.`,
    };
  }

  const chosenMatch = ampacityMatch.index >= dropMatch.index ? ampacityMatch : dropMatch;
  const chosen = chosenMatch.entry;

  const deratedAmpacityA = deratedAmpacityFor(chosen, engineRoomEntry.value, bundlingEntry.factor);
  const fuseSelection = selectFuse(input.currentA, deratedAmpacityA);
  if (fuseSelection === null) {
    return {
      ok: false,
      error: `No standard fuse rating protects ${chosen.gauge} AWG (${formatNumber(deratedAmpacityA)} A derated) for a ${formatNumber(input.currentA)} A load.`,
    };
  }

  const rawDropV =
    (COPPER_RESISTIVITY_K.value * input.currentA * roundTripLengthFt) / chosen.circularMils;
  const rawDropPercent = (rawDropV / input.voltage) * 100;
  const voltageDropV = roundTo(rawDropV, 4);
  const voltageDropPercent = roundTo(rawDropPercent, 4);

  let limitingFactor: LimitingFactor;
  if (ampacityMatch.index > dropMatch.index) {
    limitingFactor = 'ampacity';
  } else if (dropMatch.index > ampacityMatch.index) {
    limitingFactor = 'voltage_drop';
  } else {
    const ampacityUtilization = input.currentA / deratedAmpacityA;
    const dropUtilization = rawDropPercent / maxVoltageDropPercent;
    limitingFactor = ampacityUtilization >= dropUtilization ? 'ampacity' : 'voltage_drop';
  }

  const upsizedForFuseGap =
    ampacityMatch.index > rawAmpacityMatch.index && chosenMatch.index === ampacityMatch.index;
  const wireReason = buildWireReason({
    chosen,
    limitingFactor,
    ampacityConductor: ampacityMatch.entry,
    dropConductor: dropMatch.entry,
    upsizedForFuseGap,
    currentA: input.currentA,
    deratedAmpacityA,
    voltageDropV,
    voltageDropPercent,
    maxDropPercent: maxVoltageDropPercent,
    roundTripLengthFt,
    engineRoom: input.engineRoom,
    conductorsInBundle: input.conductorsInBundle,
  });

  const fuseReason = buildFuseReason({
    fuseRatingA: fuseSelection.entry.ratingA,
    usedContinuousTarget: fuseSelection.usedContinuousTarget,
    currentA: input.currentA,
    chosenGauge: chosen.gauge,
    deratedAmpacityA,
  });

  const sources: TableValueUsed[] = [
    {
      key: 'copper_resistivity_k',
      label: 'Copper mil-foot resistivity constant (K)',
      value: COPPER_RESISTIVITY_K.value,
      unit: COPPER_RESISTIVITY_K.unit,
      source: COPPER_RESISTIVITY_K.source,
    },
    {
      key: 'max_voltage_drop_percent',
      label: input.critical
        ? 'Critical circuit voltage drop limit'
        : 'Non-critical circuit voltage drop limit',
      value: dropLimitEntry.value,
      unit: dropLimitEntry.unit,
      source: dropLimitEntry.source,
    },
    {
      key: 'conductor_circular_mils',
      label: `${chosen.gauge} AWG circular mil area`,
      value: chosen.circularMils,
      unit: 'CM',
      source: chosen.circularMilsSource,
    },
    {
      key: 'conductor_ampacity_30c',
      label: `${chosen.gauge} AWG 105°C ampacity outside engine space`,
      value: chosen.ampacity30C,
      unit: 'A',
      source: chosen.ampacitySource,
    },
    {
      key: 'engine_room_factor',
      label: input.engineRoom
        ? 'Inside engine space (50°C) derating factor'
        : 'Outside engine space (30°C) factor',
      value: engineRoomEntry.value,
      unit: engineRoomEntry.unit,
      source: engineRoomEntry.source,
    },
    {
      key: 'bundling_factor',
      label: `Bundling derating factor (${bundlingEntry.label})`,
      value: bundlingEntry.factor,
      unit: 'multiplier',
      source: bundlingEntry.source,
    },
    {
      key: 'fuse_continuous_load_factor',
      label: 'Minimum fuse multiplier for continuous load',
      value: FUSE_CONTINUOUS_LOAD_FACTOR.value,
      unit: FUSE_CONTINUOUS_LOAD_FACTOR.unit,
      source: FUSE_CONTINUOUS_LOAD_FACTOR.source,
    },
    {
      key: 'standard_fuse_rating',
      label: 'Selected standard marine fuse/breaker rating',
      value: fuseSelection.entry.ratingA,
      unit: 'A',
      source: fuseSelection.entry.source,
    },
  ];

  return {
    ok: true,
    wireGauge: chosen.gauge,
    limitingFactor,
    wireReason,
    ampacityGauge: ampacityMatch.entry.gauge,
    voltageDropGauge: dropMatch.entry.gauge,
    roundTripLengthFt,
    maxVoltageDropPercent,
    voltageDropV,
    voltageDropPercent,
    baseAmpacityA: chosen.ampacity30C,
    engineRoomFactor: engineRoomEntry.value,
    bundlingFactor: bundlingEntry.factor,
    deratedAmpacityA,
    fuseRatingA: fuseSelection.entry.ratingA,
    fuseReason,
    sources,
  };
}
