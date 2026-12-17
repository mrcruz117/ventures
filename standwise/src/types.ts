declare const ACRES_BRAND: unique symbol;

export type Acres = number & { readonly [ACRES_BRAND]: true };

export const BAF_OPTIONS = [5, 10, 15, 20, 30, 40] as const;
export type Baf = (typeof BAF_OPTIONS)[number];

export const SPECIES_GROUPS = ['pine', 'oak', 'soft_hardwood', 'other_hardwood'] as const;
export type SpeciesGroup = (typeof SPECIES_GROUPS)[number];

export const PRODUCTS = ['pulpwood', 'chip_n_saw', 'sawtimber'] as const;
export type Product = (typeof PRODUCTS)[number];

export const DBH_CLASSES = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36] as const;
export type DbhClass = (typeof DBH_CLASSES)[number];

export const LOG_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;
export type MerchantableLogs = (typeof LOG_STEPS)[number];

export const LOG_RULE = 'International 1/4-inch (Form Class 78)' as const;
export type LogRule = typeof LOG_RULE;

export function acres(value: number): Acres {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`acres must be a finite positive number, received ${String(value)}`);
  }
  return value as Acres;
}

export function isBaf(value: number): value is Baf {
  return BAF_OPTIONS.some((option) => option === value);
}

export function isSpeciesGroup(value: string): value is SpeciesGroup {
  return SPECIES_GROUPS.some((group) => group === value);
}

export function isDbhClass(value: number): value is DbhClass {
  return DBH_CLASSES.some((dbh) => dbh === value);
}

export function isMerchantableLogs(value: number): value is MerchantableLogs {
  return LOG_STEPS.some((step) => step === value);
}

export interface TallyTree {
  readonly species: SpeciesGroup;
  readonly dbh: DbhClass;
  readonly logs: MerchantableLogs;
}

export interface CruisePoint {
  readonly id?: string;
  readonly trees: readonly TallyTree[];
}

export interface Cruise {
  readonly baf: Baf;
  readonly acres: Acres;
  readonly points: readonly CruisePoint[];
}

export interface ProductRule {
  readonly product: Product;
  readonly minDbh: DbhClass;
  readonly maxDbh: DbhClass | null;
}

export type ProductRulesTable = Readonly<Record<SpeciesGroup, readonly ProductRule[]>>;

export type LogVolumeRow = Readonly<Record<MerchantableLogs, number>>;

export interface SpeciesWeightConversions {
  readonly tonsPerCordPulpwood: number;
  readonly tonsPerMbfChipNSaw: number;
  readonly tonsPerMbfSawtimber: number;
}

export interface VolumeWeightTable {
  readonly logRule: LogRule;
  readonly boardFeetByDbhAndLogs: Readonly<Record<DbhClass, LogVolumeRow>>;
  readonly pulpwoodCordsByDbhAndLogs: Readonly<Record<DbhClass, LogVolumeRow>>;
  readonly weightConversions: Readonly<Record<SpeciesGroup, SpeciesWeightConversions>>;
}

export interface CruiseOptions {
  readonly productRules?: ProductRulesTable;
  readonly volumeWeightTable?: VolumeWeightTable;
}

export interface TreeVolume {
  readonly product: Product;
  readonly boardFeet: number;
  readonly tons: number;
}

export interface VolumeMetrics {
  readonly basalArea: number;
  readonly trees: number;
  readonly tons: number;
  readonly boardFeet: number;
}

export interface ScaledMetrics {
  readonly perAcre: VolumeMetrics;
  readonly stand: VolumeMetrics;
}

export interface SpeciesSummary extends ScaledMetrics {
  readonly byProduct: Readonly<Record<Product, ScaledMetrics>>;
}

export interface PointSummary {
  readonly index: number;
  readonly id?: string;
  readonly treeCount: number;
  readonly perAcre: VolumeMetrics;
}

export interface ConfidenceInterval {
  readonly low: number;
  readonly high: number;
}

export type ConfidenceMetrics =
  | {
      readonly status: 'not_enough_points';
      readonly standardError: 0;
      readonly marginOfError: 0;
      readonly interval95: { readonly low: 0; readonly high: 0 };
      readonly samplingErrorPercent: 0;
      readonly tValue: 0;
    }
  | {
      readonly status: 'ok';
      readonly standardError: number;
      readonly marginOfError: number;
      readonly interval95: ConfidenceInterval;
      readonly samplingErrorPercent: number;
      readonly tValue: number;
    };

export type SampleSizeAdvice =
  | {
      readonly status: 'not_enough_points';
      readonly reason: 'fewer_than_two_points' | 'no_trees_tallied';
      readonly targetErrorPercent: 20;
      readonly confidenceLevel: 0.95;
      readonly currentPoints: number;
      readonly pointsNeeded: null;
      readonly additionalPointsNeeded: null;
      readonly coefficientOfVariation: null;
      readonly meetsTarget: false;
    }
  | {
      readonly status: 'ok';
      readonly targetErrorPercent: 20;
      readonly confidenceLevel: 0.95;
      readonly currentPoints: number;
      readonly pointsNeeded: number;
      readonly additionalPointsNeeded: number;
      readonly coefficientOfVariation: number;
      readonly meetsTarget: boolean;
    };

export interface StandSummary {
  readonly baf: Baf;
  readonly acres: Acres;
  readonly logRule: LogRule;
  readonly pointCount: number;
  readonly emptyPointCount: number;
  readonly treeCount: number;
  readonly notEnoughPoints: boolean;
  readonly perAcre: VolumeMetrics;
  readonly stand: VolumeMetrics;
  readonly bySpecies: Readonly<Record<SpeciesGroup, SpeciesSummary>>;
  readonly byProduct: Readonly<Record<Product, ScaledMetrics>>;
  readonly points: readonly PointSummary[];
  readonly confidence: {
    readonly tonsPerAcre: ConfidenceMetrics;
    readonly standTons: ConfidenceMetrics;
    readonly boardFeetPerAcre: ConfidenceMetrics;
    readonly standBoardFeet: ConfidenceMetrics;
    readonly basalAreaPerAcre: ConfidenceMetrics;
  };
  readonly sampleSize: SampleSizeAdvice;
}
