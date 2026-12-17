import type { WireGauge } from './types.ts';

export interface SourcedNumber {
  readonly value: number;
  readonly unit: string;
  readonly source: string;
}

export interface ConductorEntry {
  readonly gauge: WireGauge;
  readonly circularMils: number;
  readonly circularMilsSource: string;
  readonly ampacity30C: number;
  readonly ampacitySource: string;
}

export interface BundlingFactorEntry {
  readonly minConductors: number;
  readonly maxConductors: number | null;
  readonly factor: number;
  readonly label: string;
  readonly source: string;
}

export interface FuseRatingEntry {
  readonly ratingA: number;
  readonly source: string;
}

const ANCOR_TABLE_C_CM_SOURCE =
  'Ancor Wire & Cable Technical Data, Table C: Conductor Sizes (Type 3 stranded marine wire circular mil area)';

const ANCOR_TABLE_C_AMPACITY_SOURCE =
  'Ancor Wire & Cable Technical Data, Table C & Table E: 105°C insulation ampacity outside engine space (30°C ambient)';

const ANCOR_TABLE_E_BUNDLING_SOURCE =
  'Ancor Wire & Cable Technical Data, Table E: Bundled current-carrying conductor ampacity correction factors (105°C)';

const BLUE_SEA_FUSE_RATINGS_SOURCE =
  'Blue Sea Systems Marine Fuse & Circuit Breaker Catalog (ATO/ATC, MIDI/AMI, MRBF, ANL, Class T, 187/285 standard ratings)';

export const INPUT_BOUNDS = {
  maxCurrentA: 500,
  maxOneWayLengthFt: 500,
  maxConductorsInBundle: 100,
} as const;

export const COPPER_RESISTIVITY_K: SourcedNumber = {
  value: 10.75,
  unit: 'ohm*CM/ft',
  source:
    'Ancor Wire & Cable Technical Data, Voltage Drop Formula (CM = K * I * L / E, copper constant K = 10.75)',
};

export const VOLTAGE_DROP_LIMITS: {
  readonly critical: SourcedNumber;
  readonly nonCritical: SourcedNumber;
} = {
  critical: {
    value: 3,
    unit: '%',
    source:
      'Blue Sea Systems, Part 1: Choosing the Correct Wire Size for a DC Circuit (3% maximum voltage drop for critical circuits)',
  },
  nonCritical: {
    value: 10,
    unit: '%',
    source:
      'Blue Sea Systems, Part 1: Choosing the Correct Wire Size for a DC Circuit (10% maximum voltage drop for non-critical circuits)',
  },
};

export const ENGINE_ROOM_FACTORS: {
  readonly outside: SourcedNumber;
  readonly inside: SourcedNumber;
} = {
  outside: {
    value: 1,
    unit: 'multiplier',
    source:
      'Ancor Wire & Cable Technical Data, Table E: 30°C (86°F) ambient outside engine space (factor 1.00)',
  },
  inside: {
    value: 0.85,
    unit: 'multiplier',
    source:
      'Ancor Wire & Cable Technical Data, Table E Note 1: 50°C (122°F) ambient inside engine space for 105°C wire (factor 0.85)',
  },
};

export const FUSE_CONTINUOUS_LOAD_FACTOR: SourcedNumber = {
  value: 1.25,
  unit: 'multiplier',
  source:
    'Blue Sea Systems, Part 2: Select a Fuse and Fuse Holder For Your DC Product Installation (minimum fuse = 125% of load current)',
};

export const CONDUCTORS: readonly ConductorEntry[] = [
  {
    gauge: '18',
    circularMils: 1600,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 20,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '16',
    circularMils: 2600,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 25,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '14',
    circularMils: 4100,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 35,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '12',
    circularMils: 6500,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 45,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '10',
    circularMils: 10500,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 60,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '8',
    circularMils: 16800,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 80,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '6',
    circularMils: 26600,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 120,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '4',
    circularMils: 42000,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 160,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '2',
    circularMils: 66500,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 210,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '1',
    circularMils: 83690,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 245,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '1/0',
    circularMils: 105600,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 285,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '2/0',
    circularMils: 133100,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 330,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '3/0',
    circularMils: 167800,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 385,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
  {
    gauge: '4/0',
    circularMils: 211600,
    circularMilsSource: ANCOR_TABLE_C_CM_SOURCE,
    ampacity30C: 445,
    ampacitySource: ANCOR_TABLE_C_AMPACITY_SOURCE,
  },
];

export const BUNDLING_FACTORS: readonly BundlingFactorEntry[] = [
  {
    minConductors: 1,
    maxConductors: 2,
    factor: 1,
    label: '1-2 current-carrying conductors',
    source: ANCOR_TABLE_E_BUNDLING_SOURCE,
  },
  {
    minConductors: 3,
    maxConductors: 3,
    factor: 0.7,
    label: '3 current-carrying conductors',
    source: ANCOR_TABLE_E_BUNDLING_SOURCE,
  },
  {
    minConductors: 4,
    maxConductors: 6,
    factor: 0.6,
    label: '4-6 current-carrying conductors',
    source: ANCOR_TABLE_E_BUNDLING_SOURCE,
  },
  {
    minConductors: 7,
    maxConductors: 24,
    factor: 0.5,
    label: '7-24 current-carrying conductors',
    source: ANCOR_TABLE_E_BUNDLING_SOURCE,
  },
  {
    minConductors: 25,
    maxConductors: null,
    factor: 0.4,
    label: '25 or more current-carrying conductors',
    source: ANCOR_TABLE_E_BUNDLING_SOURCE,
  },
];

export const STANDARD_FUSE_RATINGS: readonly FuseRatingEntry[] = [
  1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200,
  225, 250, 300, 350, 400, 500,
].map((ratingA) => ({
  ratingA,
  source: BLUE_SEA_FUSE_RATINGS_SOURCE,
}));
