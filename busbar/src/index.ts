export { sizeCircuit } from './size.ts';
export {
  BUNDLING_FACTORS,
  CONDUCTORS,
  COPPER_RESISTIVITY_K,
  ENGINE_ROOM_FACTORS,
  FUSE_CONTINUOUS_LOAD_FACTOR,
  INPUT_BOUNDS,
  STANDARD_FUSE_RATINGS,
  VOLTAGE_DROP_LIMITS,
} from './tables.ts';
export type {
  BundlingFactorEntry,
  ConductorEntry,
  FuseRatingEntry,
  SourcedNumber,
} from './tables.ts';
export type {
  CircuitCase,
  CircuitCaseFile,
  CircuitInput,
  ExpectedSizingError,
  ExpectedSizingResult,
  ExpectedSizingSuccess,
  LimitingFactor,
  SizingError,
  SizingResult,
  SizingSuccess,
  SystemVoltage,
  TableValueUsed,
  WireGauge,
} from './types.ts';
