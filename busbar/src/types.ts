export type SystemVoltage = 12 | 24;

export type WireGauge =
  | '18'
  | '16'
  | '14'
  | '12'
  | '10'
  | '8'
  | '6'
  | '4'
  | '2'
  | '1'
  | '1/0'
  | '2/0'
  | '3/0'
  | '4/0';

export type LimitingFactor = 'ampacity' | 'voltage_drop';

export interface CircuitInput {
  voltage: SystemVoltage;
  currentA: number;
  oneWayLengthFt: number;
  critical: boolean;
  engineRoom: boolean;
  conductorsInBundle: number;
}

export interface TableValueUsed {
  key: string;
  label: string;
  value: number;
  unit: string;
  source: string;
}

export interface SizingSuccess {
  ok: true;
  wireGauge: WireGauge;
  limitingFactor: LimitingFactor;
  wireReason: string;
  ampacityGauge: WireGauge;
  voltageDropGauge: WireGauge;
  roundTripLengthFt: number;
  maxVoltageDropPercent: 3 | 10;
  voltageDropV: number;
  voltageDropPercent: number;
  baseAmpacityA: number;
  engineRoomFactor: number;
  bundlingFactor: number;
  deratedAmpacityA: number;
  fuseRatingA: number;
  fuseReason: string;
  sources: TableValueUsed[];
}

export interface SizingError {
  ok: false;
  error: string;
}

export type SizingResult = SizingSuccess | SizingError;

export interface ExpectedSizingSuccess {
  ok: true;
  wireGauge: WireGauge;
  limitingFactor: LimitingFactor;
  voltageDropV: number;
  voltageDropPercent: number;
  deratedAmpacityA: number;
  fuseRatingA: number;
}

export interface ExpectedSizingError {
  ok: false;
  errorContains: string;
}

export type ExpectedSizingResult = ExpectedSizingSuccess | ExpectedSizingError;

export interface CircuitCase {
  id: string;
  description: string;
  checkedAgainst: string;
  input: CircuitInput;
  expected: ExpectedSizingResult;
}

export interface CircuitCaseFile {
  schemaVersion: 1;
  description: string;
  cases: CircuitCase[];
}
