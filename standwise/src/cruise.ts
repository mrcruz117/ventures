import {
  computeConfidence,
  computeSampleSizeAdvice,
  scaleConfidence,
} from './stats.ts';
import { PRODUCT_RULES, VOLUME_WEIGHT_TABLE } from './tables.ts';
import type {
  Baf,
  Cruise,
  CruiseOptions,
  CruisePoint,
  DbhClass,
  PointSummary,
  Product,
  ProductRulesTable,
  ScaledMetrics,
  SpeciesGroup,
  SpeciesSummary,
  StandSummary,
  TallyTree,
  TreeVolume,
  VolumeMetrics,
  VolumeWeightTable,
} from './types.ts';

export const BASAL_AREA_CONSTANT = Math.PI / 576;

interface MutableMetrics {
  basalArea: number;
  trees: number;
  tons: number;
  boardFeet: number;
}

function zeroMetrics(): MutableMetrics {
  return { basalArea: 0, trees: 0, tons: 0, boardFeet: 0 };
}

function makeByProduct<T>(create: (product: Product) => T): Record<Product, T> {
  return {
    pulpwood: create('pulpwood'),
    chip_n_saw: create('chip_n_saw'),
    sawtimber: create('sawtimber'),
  };
}

function makeBySpecies<T>(create: (species: SpeciesGroup) => T): Record<SpeciesGroup, T> {
  return {
    pine: create('pine'),
    oak: create('oak'),
    soft_hardwood: create('soft_hardwood'),
    other_hardwood: create('other_hardwood'),
  };
}

function addMetrics(target: MutableMetrics, delta: VolumeMetrics): void {
  target.basalArea += delta.basalArea;
  target.trees += delta.trees;
  target.tons += delta.tons;
  target.boardFeet += delta.boardFeet;
}

function divideMetrics(totals: VolumeMetrics, divisor: number): VolumeMetrics {
  if (divisor === 0) return zeroMetrics();
  return {
    basalArea: totals.basalArea / divisor,
    trees: totals.trees / divisor,
    tons: totals.tons / divisor,
    boardFeet: totals.boardFeet / divisor,
  };
}

function scaleMetrics(perAcre: VolumeMetrics, factor: number): VolumeMetrics {
  return {
    basalArea: perAcre.basalArea * factor,
    trees: perAcre.trees * factor,
    tons: perAcre.tons * factor,
    boardFeet: perAcre.boardFeet * factor,
  };
}

function toScaledMetrics(sumAcrossPoints: VolumeMetrics, pointCount: number, standAcres: number): ScaledMetrics {
  const perAcre = divideMetrics(sumAcrossPoints, pointCount);
  return {
    perAcre,
    stand: scaleMetrics(perAcre, standAcres),
  };
}

export function treeBasalArea(dbh: DbhClass): number {
  return BASAL_AREA_CONSTANT * dbh * dbh;
}

export function treeExpansionFactor(baf: Baf, dbh: DbhClass): number {
  return baf / treeBasalArea(dbh);
}

export function classifyProduct(
  species: SpeciesGroup,
  dbh: DbhClass,
  productRules: ProductRulesTable = PRODUCT_RULES,
): Product {
  const rules = productRules[species];
  for (const rule of rules) {
    const meetsMin = dbh >= rule.minDbh;
    const meetsMax = rule.maxDbh === null || dbh <= rule.maxDbh;
    if (meetsMin && meetsMax) {
      return rule.product;
    }
  }
  throw new RangeError(`No product rule matched species=${species} dbh=${String(dbh)}`);
}

export function treeVolume(
  tree: TallyTree,
  productRules: ProductRulesTable = PRODUCT_RULES,
  volumeWeightTable: VolumeWeightTable = VOLUME_WEIGHT_TABLE,
): TreeVolume {
  const product = classifyProduct(tree.species, tree.dbh, productRules);
  const conversions = volumeWeightTable.weightConversions[tree.species];
  if (product === 'pulpwood') {
    const cords = volumeWeightTable.pulpwoodCordsByDbhAndLogs[tree.dbh][tree.logs];
    return {
      product,
      boardFeet: 0,
      tons: cords * conversions.tonsPerCordPulpwood,
    };
  }
  const boardFeet = volumeWeightTable.boardFeetByDbhAndLogs[tree.dbh][tree.logs];
  const tonsPerMbf =
    product === 'chip_n_saw' ? conversions.tonsPerMbfChipNSaw : conversions.tonsPerMbfSawtimber;
  return {
    product,
    boardFeet,
    tons: (boardFeet / 1000) * tonsPerMbf,
  };
}

export function summarizePoint(
  point: CruisePoint,
  index: number,
  baf: Baf,
  options: CruiseOptions = {},
): PointSummary {
  const productRules = options.productRules ?? PRODUCT_RULES;
  const volumeWeightTable = options.volumeWeightTable ?? VOLUME_WEIGHT_TABLE;
  const perAcre = zeroMetrics();
  for (const tree of point.trees) {
    const tf = treeExpansionFactor(baf, tree.dbh);
    const vol = treeVolume(tree, productRules, volumeWeightTable);
    perAcre.basalArea += baf;
    perAcre.trees += tf;
    perAcre.tons += vol.tons * tf;
    perAcre.boardFeet += vol.boardFeet * tf;
  }
  const base: PointSummary = {
    index,
    treeCount: point.trees.length,
    perAcre,
  };
  return point.id !== undefined ? { ...base, id: point.id } : base;
}

export function summarizeCruise(cruise: Cruise, options: CruiseOptions = {}): StandSummary {
  if (!Number.isFinite(cruise.acres) || cruise.acres <= 0) {
    throw new RangeError(`cruise.acres must be a finite positive number, received ${String(cruise.acres)}`);
  }

  const productRules = options.productRules ?? PRODUCT_RULES;
  const volumeWeightTable = options.volumeWeightTable ?? VOLUME_WEIGHT_TABLE;

  const overallSum = zeroMetrics();
  const productSums = makeByProduct(() => zeroMetrics());
  const speciesSums = makeBySpecies(() => zeroMetrics());
  const cellSums = makeBySpecies(() => makeByProduct(() => zeroMetrics()));

  const pointSummaries: PointSummary[] = [];
  const pointTons: number[] = [];
  const pointBoardFeet: number[] = [];
  const pointBasalArea: number[] = [];
  let emptyPointCount = 0;
  let treeCount = 0;

  for (let i = 0; i < cruise.points.length; i += 1) {
    const point = cruise.points[i];
    if (point === undefined) continue;
    const perAcre = zeroMetrics();
    if (point.trees.length === 0) {
      emptyPointCount += 1;
    }
    for (const tree of point.trees) {
      treeCount += 1;
      const tf = treeExpansionFactor(cruise.baf, tree.dbh);
      const vol = treeVolume(tree, productRules, volumeWeightTable);
      const contribution: VolumeMetrics = {
        basalArea: cruise.baf,
        trees: tf,
        tons: vol.tons * tf,
        boardFeet: vol.boardFeet * tf,
      };
      addMetrics(perAcre, contribution);
      addMetrics(overallSum, contribution);
      addMetrics(speciesSums[tree.species], contribution);
      addMetrics(productSums[vol.product], contribution);
      addMetrics(cellSums[tree.species][vol.product], contribution);
    }
    const pointSummary: PointSummary =
      point.id !== undefined
        ? { index: i, id: point.id, treeCount: point.trees.length, perAcre }
        : { index: i, treeCount: point.trees.length, perAcre };
    pointSummaries.push(pointSummary);
    pointTons.push(perAcre.tons);
    pointBoardFeet.push(perAcre.boardFeet);
    pointBasalArea.push(perAcre.basalArea);
  }

  const pointCount = cruise.points.length;
  const hasTalliedTrees = treeCount > 0;
  const overall = toScaledMetrics(overallSum, pointCount, cruise.acres);
  const byProduct = makeByProduct((product) => toScaledMetrics(productSums[product], pointCount, cruise.acres));
  const bySpecies: Record<SpeciesGroup, SpeciesSummary> = makeBySpecies((species) => {
    const scaledSpecies = toScaledMetrics(speciesSums[species], pointCount, cruise.acres);
    return {
      perAcre: scaledSpecies.perAcre,
      stand: scaledSpecies.stand,
      byProduct: makeByProduct((product) =>
        toScaledMetrics(cellSums[species][product], pointCount, cruise.acres),
      ),
    };
  });

  const tonsPerAcreConfidence = computeConfidence(pointTons, hasTalliedTrees);
  const boardFeetPerAcreConfidence = computeConfidence(pointBoardFeet, hasTalliedTrees);
  const basalAreaPerAcreConfidence = computeConfidence(pointBasalArea, hasTalliedTrees);
  const sampleSize = computeSampleSizeAdvice(pointTons, hasTalliedTrees);

  return {
    baf: cruise.baf,
    acres: cruise.acres,
    logRule: volumeWeightTable.logRule,
    pointCount,
    emptyPointCount,
    treeCount,
    notEnoughPoints: sampleSize.status === 'not_enough_points',
    perAcre: overall.perAcre,
    stand: overall.stand,
    bySpecies,
    byProduct,
    points: pointSummaries,
    confidence: {
      tonsPerAcre: tonsPerAcreConfidence,
      standTons: scaleConfidence(tonsPerAcreConfidence, cruise.acres),
      boardFeetPerAcre: boardFeetPerAcreConfidence,
      standBoardFeet: scaleConfidence(boardFeetPerAcreConfidence, cruise.acres),
      basalAreaPerAcre: basalAreaPerAcreConfidence,
    },
    sampleSize,
  };
}
