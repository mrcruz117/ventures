import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  acres,
  BASAL_AREA_CONSTANT,
  classifyProduct,
  DBH_CLASSES,
  isBaf,
  isDbhClass,
  isMerchantableLogs,
  isSpeciesGroup,
  LOG_RULE,
  LOG_STEPS,
  PRODUCT_RULES,
  PRODUCTS,
  SPECIES_GROUPS,
  summarizeCruise,
  tCritical95,
  treeExpansionFactor,
  treeVolume,
  VOLUME_WEIGHT_TABLE,
  type Cruise,
  type CruisePoint,
  type DbhClass,
  type ProductRulesTable,
  type TallyTree,
} from '../src/index.ts';

function assertClose(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

function assertNoNaN(value: unknown, path = 'root'): void {
  if (typeof value === 'number') {
    assert.ok(!Number.isNaN(value), `NaN found at ${path}`);
    assert.ok(Number.isFinite(value), `Non-finite number found at ${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoNaN(item, `${path}[${index}]`));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      assertNoNaN(entry, `${path}.${key}`);
    }
  }
}

test('hand-worked 3-point mixed-tree cruise matches engine to rounding', () => {
  const workedExample = {
    description: '3-point BAF 10 cruise on 40 acres across all 4 species groups and all 3 products',
    baf: 10 as const,
    standAcres: 40,
    constants: {
      k: Math.PI / 576,
      tCriticalDf2: 4.302653,
    },
    points: [
      {
        id: 'P1',
        trees: [
          {
            tree: { species: 'pine', dbh: 16, logs: 3 } as TallyTree,
            product: 'sawtimber',
            tf: 7.161972,
            bfPerTree: 241,
            tonsPerTree: 1.3255,
            bfPerAcre: 1726.04,
            tonsPerAcre: 9.4932,
          },
          {
            tree: { species: 'pine', dbh: 12, logs: 2 } as TallyTree,
            product: 'chip_n_saw',
            tf: 12.732395,
            bfPerTree: 92,
            tonsPerTree: 0.5727,
            bfPerAcre: 1171.38,
            tonsPerAcre: 7.2918,
          },
          {
            tree: { species: 'pine', dbh: 8, logs: 1.5 } as TallyTree,
            product: 'pulpwood',
            tf: 28.64789,
            bfPerTree: 0,
            tonsPerTree: 0.1608,
            bfPerAcre: 0,
            tonsPerAcre: 4.6066,
          },
        ],
        expectedPoint: { basalArea: 30, trees: 48.54, boardFeet: 2897.42, tons: 21.39 },
      },
      {
        id: 'P2',
        trees: [
          {
            tree: { species: 'oak', dbh: 18, logs: 2.5 } as TallyTree,
            product: 'sawtimber',
            tf: 5.658842,
            bfPerTree: 274,
            tonsPerTree: 1.781,
            bfPerAcre: 1550.52,
            tonsPerAcre: 10.0784,
          },
          {
            tree: { species: 'soft_hardwood', dbh: 10, logs: 2 } as TallyTree,
            product: 'pulpwood',
            tf: 18.334649,
            bfPerTree: 0,
            tonsPerTree: 0.324,
            bfPerAcre: 0,
            tonsPerAcre: 5.9404,
          },
        ],
        expectedPoint: { basalArea: 20, trees: 23.99, boardFeet: 1550.52, tons: 16.02 },
      },
      {
        id: 'P3',
        trees: [
          {
            tree: { species: 'pine', dbh: 14, logs: 2.5 } as TallyTree,
            product: 'sawtimber',
            tf: 9.354413,
            bfPerTree: 153,
            tonsPerTree: 0.8415,
            bfPerAcre: 1431.23,
            tonsPerAcre: 7.8717,
          },
          {
            tree: { species: 'other_hardwood', dbh: 12, logs: 1.5 } as TallyTree,
            product: 'sawtimber',
            tf: 12.732395,
            bfPerTree: 74,
            tonsPerTree: 0.4662,
            bfPerAcre: 942.2,
            tonsPerAcre: 5.9358,
          },
          {
            tree: { species: 'oak', dbh: 6, logs: 1 } as TallyTree,
            product: 'pulpwood',
            tf: 50.929582,
            bfPerTree: 0,
            tonsPerTree: 0.087,
            bfPerAcre: 0,
            tonsPerAcre: 4.4309,
          },
        ],
        expectedPoint: { basalArea: 30, trees: 73.02, boardFeet: 2373.42, tons: 18.24 },
      },
    ],
    expectedPerAcre: {
      basalArea: 26.67,
      trees: 48.52,
      boardFeet: 2273.79,
      tons: 18.55,
    },
    expectedStand: {
      basalArea: 1066.67,
      trees: 1940.7,
      boardFeet: 90951.48,
      tons: 741.99,
    },
    expectedTonsConfidence: {
      standardErrorPerAcre: 1.56,
      marginOfErrorPerAcre: 6.71,
      lowPerAcre: 11.84,
      highPerAcre: 25.26,
      samplingErrorPercent: 36.16,
      standardErrorStand: 62.35,
      lowStand: 473.71,
      highStand: 1010.26,
    },
    expectedSampleSize: {
      cv: 0.1455,
      pointsNeeded: 5,
      additionalPointsNeeded: 2,
      meetsTarget: false,
    },
  };

  for (const point of workedExample.points) {
    for (const row of point.trees) {
      assertClose(treeExpansionFactor(workedExample.baf, row.tree.dbh), row.tf, 1e-5, `TF ${row.tree.dbh}"`);
      const vol = treeVolume(row.tree);
      assert.equal(vol.product, row.product);
      assert.equal(vol.boardFeet, row.bfPerTree);
      assertClose(vol.tons, row.tonsPerTree, 1e-6, `tons/tree ${row.tree.species} ${row.tree.dbh}"`);
    }
  }

  const cruise: Cruise = {
    baf: workedExample.baf,
    acres: acres(workedExample.standAcres),
    points: workedExample.points.map((p) => ({
      id: p.id,
      trees: p.trees.map((entry) => entry.tree),
    })),
  };

  const summary = summarizeCruise(cruise);
  assertNoNaN(summary);
  assert.equal(summary.logRule, LOG_RULE);
  assert.equal(summary.pointCount, 3);
  assert.equal(summary.emptyPointCount, 0);
  assert.equal(summary.treeCount, 8);
  assert.equal(summary.notEnoughPoints, false);

  workedExample.points.forEach((pt, idx) => {
    const actual = summary.points[idx];
    assert.ok(actual);
    assert.equal(actual.id, pt.id);
    assertClose(actual.perAcre.basalArea, pt.expectedPoint.basalArea, 0.01, `${pt.id} BA`);
    assertClose(actual.perAcre.trees, pt.expectedPoint.trees, 0.01, `${pt.id} TPA`);
    assertClose(actual.perAcre.boardFeet, pt.expectedPoint.boardFeet, 0.01, `${pt.id} BF`);
    assertClose(actual.perAcre.tons, pt.expectedPoint.tons, 0.01, `${pt.id} tons`);
  });

  assertClose(summary.perAcre.basalArea, workedExample.expectedPerAcre.basalArea, 0.01, 'mean BA/ac');
  assertClose(summary.perAcre.trees, workedExample.expectedPerAcre.trees, 0.01, 'mean TPA');
  assertClose(summary.perAcre.boardFeet, workedExample.expectedPerAcre.boardFeet, 0.01, 'mean BF/ac');
  assertClose(summary.perAcre.tons, workedExample.expectedPerAcre.tons, 0.01, 'mean tons/ac');

  assertClose(summary.stand.basalArea, workedExample.expectedStand.basalArea, 0.02, 'stand BA');
  assertClose(summary.stand.trees, workedExample.expectedStand.trees, 0.05, 'stand trees');
  assertClose(summary.stand.boardFeet, workedExample.expectedStand.boardFeet, 0.05, 'stand BF');
  assertClose(summary.stand.tons, workedExample.expectedStand.tons, 0.02, 'stand tons');

  assert.equal(summary.confidence.tonsPerAcre.status, 'ok');
  assertClose(
    summary.confidence.tonsPerAcre.standardError,
    workedExample.expectedTonsConfidence.standardErrorPerAcre,
    0.01,
    'SE tons/ac',
  );
  assertClose(
    summary.confidence.tonsPerAcre.marginOfError,
    workedExample.expectedTonsConfidence.marginOfErrorPerAcre,
    0.01,
    'margin tons/ac',
  );
  assertClose(
    summary.confidence.tonsPerAcre.interval95.low,
    workedExample.expectedTonsConfidence.lowPerAcre,
    0.01,
    'CI low tons/ac',
  );
  assertClose(
    summary.confidence.tonsPerAcre.interval95.high,
    workedExample.expectedTonsConfidence.highPerAcre,
    0.01,
    'CI high tons/ac',
  );
  assertClose(
    summary.confidence.tonsPerAcre.samplingErrorPercent,
    workedExample.expectedTonsConfidence.samplingErrorPercent,
    0.02,
    'sampling error %',
  );

  assert.equal(summary.confidence.standTons.status, 'ok');
  assertClose(
    summary.confidence.standTons.standardError,
    workedExample.expectedTonsConfidence.standardErrorStand,
    0.02,
    'SE stand tons',
  );
  assertClose(
    summary.confidence.standTons.interval95.low,
    workedExample.expectedTonsConfidence.lowStand,
    0.02,
    'CI low stand tons',
  );
  assertClose(
    summary.confidence.standTons.interval95.high,
    workedExample.expectedTonsConfidence.highStand,
    0.02,
    'CI high stand tons',
  );

  assert.equal(summary.sampleSize.status, 'ok');
  assertClose(
    summary.sampleSize.coefficientOfVariation,
    workedExample.expectedSampleSize.cv,
    0.001,
    'CV',
  );
  assert.equal(summary.sampleSize.pointsNeeded, workedExample.expectedSampleSize.pointsNeeded);
  assert.equal(
    summary.sampleSize.additionalPointsNeeded,
    workedExample.expectedSampleSize.additionalPointsNeeded,
  );
  assert.equal(summary.sampleSize.meetsTarget, workedExample.expectedSampleSize.meetsTarget);

  assertClose(summary.bySpecies.pine.byProduct.sawtimber.perAcre.boardFeet, (1726.0354 + 1431.2252) / 3, 0.02, 'pine sawtimber BF/ac');
  assertClose(summary.bySpecies.pine.byProduct.chip_n_saw.perAcre.boardFeet, 1171.3804 / 3, 0.02, 'pine CNS BF/ac');
  assert.equal(summary.bySpecies.pine.byProduct.pulpwood.perAcre.boardFeet, 0);
  assertClose(summary.bySpecies.pine.byProduct.pulpwood.perAcre.tons, 4.60658 / 3, 0.01, 'pine pulp tons/ac');
  assert.equal(summary.bySpecies.oak.byProduct.chip_n_saw.perAcre.trees, 0);
  assertClose(summary.bySpecies.oak.byProduct.sawtimber.perAcre.boardFeet, 1550.5228 / 3, 0.02, 'oak sawtimber BF/ac');
  assertClose(summary.bySpecies.soft_hardwood.byProduct.pulpwood.perAcre.tons, 5.9404 / 3, 0.01, 'soft hardwood pulp tons/ac');
  assertClose(summary.bySpecies.other_hardwood.byProduct.sawtimber.perAcre.boardFeet, 942.1973 / 3, 0.02, 'other hardwood sawtimber BF/ac');
});

test('extension-published BAF 10 example (MSU Extension Bulletin E-1757, Marty 1999, Table 1) reproduces TPA and basal area', () => {
  const citation = {
    source: 'Marty, Robert (1999). Point Sampling. Michigan State University Extension Bulletin E-1757, Revised August 1999, Figure 1 (p. 1) & Table 1 (p. 4).',
    url: 'https://msaf.forest.mtu.edu/ForestInfo/MSUElibrary/E1757_PointSampling.PDF',
    baf: 10 as const,
    samplePoints: 48,
    talliesByDbh: [
      { dbh: 10 as DbhClass, count: 40, publishedTpa: 15.2 },
      { dbh: 12 as DbhClass, count: 111, publishedTpa: 29.4 },
      { dbh: 14 as DbhClass, count: 123, publishedTpa: 24.1 },
      { dbh: 16 as DbhClass, count: 63, publishedTpa: 9.4 },
      { dbh: 18 as DbhClass, count: 15, publishedTpa: 1.8 },
      { dbh: 20 as DbhClass, count: 7, publishedTpa: 0.7 },
    ],
    publishedTotalTrees: 359,
    publishedBasalAreaPerAcre: 74.8,
    publishedTreesPerAcre: 80.6,
  };

  assertClose(treeExpansionFactor(10, 10), 18.33, 0.01, 'E-1757 Fig 1: one 10" tree TPA');
  assertClose(treeExpansionFactor(10, 20), 4.58, 0.01, 'E-1757 Fig 1: one 20" tree TPA');

  const points: CruisePoint[] = Array.from({ length: citation.samplePoints }, (_, index) => ({
    id: `PT-${index + 1}`,
    trees: [],
  }));
  const mutableBuckets: TallyTree[][] = points.map(() => []);
  let cursor = 0;
  for (const row of citation.talliesByDbh) {
    for (let i = 0; i < row.count; i += 1) {
      const bucket = mutableBuckets[cursor % citation.samplePoints];
      assert.ok(bucket);
      bucket.push({ species: 'pine', dbh: row.dbh, logs: 2 });
      cursor += 1;
    }
  }
  assert.equal(cursor, citation.publishedTotalTrees);

  const cruise: Cruise = {
    baf: citation.baf,
    acres: acres(100),
    points: mutableBuckets.map((trees, index) => ({ id: `PT-${index + 1}`, trees })),
  };
  const summary = summarizeCruise(cruise);
  assertNoNaN(summary);
  assert.equal(summary.treeCount, citation.publishedTotalTrees);
  assert.ok(citation.url.startsWith('https://'));
  for (const row of citation.talliesByDbh) {
    const classTpa = (row.count / citation.samplePoints) * treeExpansionFactor(citation.baf, row.dbh);
    assertClose(classTpa, row.publishedTpa, 0.15, `E-1757 Table 1 ${row.dbh}" TPA`);
  }
  assertClose(summary.perAcre.basalArea, citation.publishedBasalAreaPerAcre, 0.05, 'E-1757 Table 1 BA/ac');
  assertClose(summary.perAcre.trees, citation.publishedTreesPerAcre, 0.1, 'E-1757 Table 1 TPA');
});

test('extension-published BAF 10 example (Clemson Cooperative Extension LGP 1193, 2024) reproduces basal area', () => {
  const citation = 'Timilsina N, Hiesl P, Awasthi K (2024). How to Conduct a Timber Cruise. Clemson Cooperative Extension, LGP 1193 (https://lgpress.clemson.edu/journal/how-to-conduct-a-timber-cruise/).';
  const treesPerPoint = [8, 8, 8, 8, 8];
  const cruise: Cruise = {
    baf: 10,
    acres: acres(5),
    points: treesPerPoint.map((count, idx) => ({
      id: `C-${idx + 1}`,
      trees: Array.from({ length: count }, (): TallyTree => ({ species: 'pine', dbh: 12, logs: 2 })),
    })),
  };
  const summary = summarizeCruise(cruise);
  assert.equal(summary.treeCount, 40, citation);
  assertClose(summary.perAcre.basalArea, 80, 1e-9, `${citation} BA/ac`);
  assertClose(summary.stand.basalArea, 400, 1e-9, `${citation} stand BA`);
});

test('all-empty cruise returns zeros and clear notEnoughPoints flag with no NaN', () => {
  const zeroPointCruise: Cruise = {
    baf: 10,
    acres: acres(25),
    points: [],
  };
  const zeroPointSummary = summarizeCruise(zeroPointCruise);
  assertNoNaN(zeroPointSummary);
  assert.equal(zeroPointSummary.notEnoughPoints, true);
  assert.equal(zeroPointSummary.pointCount, 0);
  assert.equal(zeroPointSummary.emptyPointCount, 0);
  assert.equal(zeroPointSummary.treeCount, 0);
  assert.deepEqual(zeroPointSummary.perAcre, { basalArea: 0, trees: 0, tons: 0, boardFeet: 0 });
  assert.deepEqual(zeroPointSummary.stand, { basalArea: 0, trees: 0, tons: 0, boardFeet: 0 });
  assert.equal(zeroPointSummary.confidence.tonsPerAcre.status, 'not_enough_points');
  assert.equal(zeroPointSummary.confidence.standTons.status, 'not_enough_points');
  assert.equal(zeroPointSummary.confidence.boardFeetPerAcre.status, 'not_enough_points');
  assert.equal(zeroPointSummary.confidence.basalAreaPerAcre.status, 'not_enough_points');
  assert.equal(zeroPointSummary.sampleSize.status, 'not_enough_points');
  assert.equal(zeroPointSummary.sampleSize.reason, 'fewer_than_two_points');
  assert.equal(zeroPointSummary.sampleSize.pointsNeeded, null);

  const emptyPointsCruise: Cruise = {
    baf: 10,
    acres: acres(25),
    points: [{ trees: [] }, { trees: [] }, { trees: [] }],
  };
  const emptyPointsSummary = summarizeCruise(emptyPointsCruise);
  assertNoNaN(emptyPointsSummary);
  assert.equal(emptyPointsSummary.notEnoughPoints, true);
  assert.equal(emptyPointsSummary.pointCount, 3);
  assert.equal(emptyPointsSummary.emptyPointCount, 3);
  assert.equal(emptyPointsSummary.treeCount, 0);
  assert.deepEqual(emptyPointsSummary.perAcre, { basalArea: 0, trees: 0, tons: 0, boardFeet: 0 });
  assert.deepEqual(emptyPointsSummary.stand, { basalArea: 0, trees: 0, tons: 0, boardFeet: 0 });
  assert.equal(emptyPointsSummary.confidence.tonsPerAcre.status, 'not_enough_points');
  assert.equal(emptyPointsSummary.sampleSize.status, 'not_enough_points');
  assert.equal(emptyPointsSummary.sampleSize.reason, 'no_trees_tallied');
  assert.equal(emptyPointsSummary.sampleSize.pointsNeeded, null);
});

test('single-point cruise returns point estimates and notEnoughPoints flag with no NaN', () => {
  const cruise: Cruise = {
    baf: 10,
    acres: acres(10),
    points: [
      {
        trees: [
          { species: 'pine', dbh: 16, logs: 2.5 },
          { species: 'oak', dbh: 14, logs: 2 },
        ],
      },
    ],
  };
  const summary = summarizeCruise(cruise);
  assertNoNaN(summary);
  assert.equal(summary.notEnoughPoints, true);
  assert.equal(summary.perAcre.basalArea, 20);
  assert.equal(summary.stand.basalArea, 200);
  assert.equal(summary.confidence.tonsPerAcre.status, 'not_enough_points');
  assert.equal(summary.sampleSize.status, 'not_enough_points');
  assert.equal(summary.sampleSize.reason, 'fewer_than_two_points');
});

test('zero-tree points count as zero rather than being skipped', () => {
  const populatedPoints: CruisePoint[] = [
    { trees: [{ species: 'pine', dbh: 14, logs: 2 }, { species: 'pine', dbh: 16, logs: 2.5 }] },
    { trees: [{ species: 'oak', dbh: 16, logs: 2 }, { species: 'oak', dbh: 18, logs: 2 }] },
  ];
  const dense = summarizeCruise({ baf: 10, acres: acres(20), points: populatedPoints });
  const withZeros = summarizeCruise({
    baf: 10,
    acres: acres(20),
    points: [...populatedPoints, { trees: [] }, { trees: [] }],
  });

  assertNoNaN(withZeros);
  assert.equal(withZeros.pointCount, 4);
  assert.equal(withZeros.emptyPointCount, 2);
  assert.equal(withZeros.notEnoughPoints, false);
  assertClose(withZeros.perAcre.basalArea, dense.perAcre.basalArea / 2, 1e-9, 'BA halved with 2 empty points');
  assertClose(withZeros.perAcre.trees, dense.perAcre.trees / 2, 1e-9, 'TPA halved with 2 empty points');
  assertClose(withZeros.perAcre.tons, dense.perAcre.tons / 2, 1e-9, 'tons/ac halved with 2 empty points');
  assertClose(withZeros.perAcre.boardFeet, dense.perAcre.boardFeet / 2, 1e-9, 'BF/ac halved with 2 empty points');
  assert.equal(dense.sampleSize.status, 'ok');
  assert.equal(withZeros.sampleSize.status, 'ok');
  assert.ok(withZeros.sampleSize.coefficientOfVariation > dense.sampleSize.coefficientOfVariation);
  assert.ok(withZeros.sampleSize.pointsNeeded > dense.sampleSize.pointsNeeded);
});

test('product rules match Southern conventions and can be swapped via the single table', () => {
  for (const dbh of DBH_CLASSES) {
    const pineProduct = classifyProduct('pine', dbh);
    if (dbh <= 8) assert.equal(pineProduct, 'pulpwood');
    else if (dbh <= 12) assert.equal(pineProduct, 'chip_n_saw');
    else assert.equal(pineProduct, 'sawtimber');

    for (const hardwood of ['oak', 'soft_hardwood', 'other_hardwood'] as const) {
      const hwProduct = classifyProduct(hardwood, dbh);
      if (dbh <= 10) assert.equal(hwProduct, 'pulpwood');
      else assert.equal(hwProduct, 'sawtimber');
    }
  }

  const customRules: ProductRulesTable = {
    ...PRODUCT_RULES,
    pine: [
      { product: 'pulpwood', minDbh: 6, maxDbh: 8 },
      { product: 'chip_n_saw', minDbh: 10, maxDbh: 10 },
      { product: 'sawtimber', minDbh: 12, maxDbh: null },
    ],
  };
  const cruise: Cruise = {
    baf: 10,
    acres: acres(10),
    points: [
      { trees: [{ species: 'pine', dbh: 12, logs: 2 }] },
      { trees: [{ species: 'pine', dbh: 12, logs: 2.5 }] },
    ],
  };
  const defaultSummary = summarizeCruise(cruise);
  const customSummary = summarizeCruise(cruise, { productRules: customRules });
  assert.ok(defaultSummary.byProduct.chip_n_saw.perAcre.tons > 0);
  assert.equal(defaultSummary.byProduct.sawtimber.perAcre.tons, 0);
  assert.equal(customSummary.byProduct.chip_n_saw.perAcre.tons, 0);
  assert.ok(customSummary.byProduct.sawtimber.perAcre.tons > 0);
});

test('pulpwood-only and identical-point cruises handle zero board feet and zero variance without NaN', () => {
  const pulpOnly = summarizeCruise({
    baf: 10,
    acres: acres(30),
    points: [
      { trees: [{ species: 'pine', dbh: 6, logs: 1.5 }, { species: 'pine', dbh: 8, logs: 2 }] },
      { trees: [{ species: 'pine', dbh: 8, logs: 1.5 }] },
      { trees: [{ species: 'oak', dbh: 10, logs: 2 }] },
    ],
  });
  assertNoNaN(pulpOnly);
  assert.equal(pulpOnly.perAcre.boardFeet, 0);
  assert.ok(pulpOnly.perAcre.tons > 0);
  assert.equal(pulpOnly.confidence.boardFeetPerAcre.status, 'ok');
  assert.equal(pulpOnly.confidence.boardFeetPerAcre.samplingErrorPercent, 0);
  assert.equal(pulpOnly.sampleSize.status, 'ok');

  const identical = summarizeCruise({
    baf: 20,
    acres: acres(15),
    points: [
      { trees: [{ species: 'pine', dbh: 16, logs: 3 }] },
      { trees: [{ species: 'pine', dbh: 16, logs: 3 }] },
      { trees: [{ species: 'pine', dbh: 16, logs: 3 }] },
    ],
  });
  assertNoNaN(identical);
  assert.equal(identical.confidence.tonsPerAcre.status, 'ok');
  assert.equal(identical.confidence.tonsPerAcre.standardError, 0);
  assert.equal(identical.confidence.tonsPerAcre.interval95.low, identical.perAcre.tons);
  assert.equal(identical.confidence.tonsPerAcre.interval95.high, identical.perAcre.tons);
  assert.equal(identical.sampleSize.status, 'ok');
  assert.equal(identical.sampleSize.coefficientOfVariation, 0);
  assert.equal(identical.sampleSize.pointsNeeded, 2);
  assert.equal(identical.sampleSize.additionalPointsNeeded, 0);
  assert.equal(identical.sampleSize.meetsTarget, true);
});

test('stand totals, species/product rollups, sample-size exactness, table monotonicity, and boundary validators hold', () => {
  const cruise: Cruise = {
    baf: 20,
    acres: acres(62.5),
    points: [
      { trees: [{ species: 'pine', dbh: 10, logs: 2 }, { species: 'oak', dbh: 22, logs: 3.5 }] },
      { trees: [{ species: 'soft_hardwood', dbh: 14, logs: 2 }, { species: 'other_hardwood', dbh: 8, logs: 1.5 }] },
      { trees: [] },
      { trees: [{ species: 'pine', dbh: 18, logs: 3 }, { species: 'pine', dbh: 6, logs: 1 }] },
      { trees: [{ species: 'oak', dbh: 12, logs: 1.5 }] },
    ],
  };
  const summary = summarizeCruise(cruise);
  assertNoNaN(summary);

  for (const key of ['basalArea', 'trees', 'tons', 'boardFeet'] as const) {
    assertClose(summary.stand[key], summary.perAcre[key] * summary.acres, 1e-9, `stand.${key}`);
    const speciesSum = SPECIES_GROUPS.reduce((sum, s) => sum + summary.bySpecies[s].perAcre[key], 0);
    assertClose(speciesSum, summary.perAcre[key], 1e-9, `species sum ${key}`);
    const productSum = PRODUCTS.reduce((sum, p) => sum + summary.byProduct[p].perAcre[key], 0);
    assertClose(productSum, summary.perAcre[key], 1e-9, `product sum ${key}`);
    let cellSum = 0;
    for (const s of SPECIES_GROUPS) {
      for (const p of PRODUCTS) {
        cellSum += summary.bySpecies[s].byProduct[p].perAcre[key];
        assertClose(
          summary.bySpecies[s].byProduct[p].stand[key],
          summary.bySpecies[s].byProduct[p].perAcre[key] * summary.acres,
          1e-9,
          `${s}.${p}.stand.${key}`,
        );
      }
    }
    assertClose(cellSum, summary.perAcre[key], 1e-9, `cell sum ${key}`);
  }

  assert.equal(summary.sampleSize.status, 'ok');
  const n = summary.sampleSize.pointsNeeded;
  const cv = summary.sampleSize.coefficientOfVariation;
  assert.ok((tCritical95(n - 1) * cv) / Math.sqrt(n) <= 0.2);
  if (n > 2) {
    assert.ok((tCritical95(n - 2) * cv) / Math.sqrt(n - 1) > 0.2);
  }

  for (const [dIdx, dbh] of DBH_CLASSES.entries()) {
    const prevDbh = dIdx > 0 ? DBH_CLASSES[dIdx - 1] : undefined;
    for (const [lIdx, logs] of LOG_STEPS.entries()) {
      const prevLogs = lIdx > 0 ? LOG_STEPS[lIdx - 1] : undefined;
      const bf = VOLUME_WEIGHT_TABLE.boardFeetByDbhAndLogs[dbh][logs];
      const cords = VOLUME_WEIGHT_TABLE.pulpwoodCordsByDbhAndLogs[dbh][logs];
      assert.ok(bf >= 0 && cords > 0);
      if (prevLogs !== undefined) {
        if (dbh >= 10) {
          assert.ok(
            bf > VOLUME_WEIGHT_TABLE.boardFeetByDbhAndLogs[dbh][prevLogs],
            `board feet must strictly increase for dbh=${dbh} from ${prevLogs} to ${logs} logs`,
          );
        } else {
          assert.equal(bf, 0);
        }
        assert.ok(
          cords > VOLUME_WEIGHT_TABLE.pulpwoodCordsByDbhAndLogs[dbh][prevLogs],
          `pulpwood cords must strictly increase for dbh=${dbh} from ${prevLogs} to ${logs} logs`,
        );
      }
      if (prevDbh !== undefined) {
        if (dbh >= 10) {
          assert.ok(
            bf > VOLUME_WEIGHT_TABLE.boardFeetByDbhAndLogs[prevDbh][logs],
            `board feet must strictly increase from dbh=${prevDbh} to ${dbh} at ${logs} logs`,
          );
        }
        assert.ok(
          cords > VOLUME_WEIGHT_TABLE.pulpwoodCordsByDbhAndLogs[prevDbh][logs],
          `pulpwood cords must strictly increase from dbh=${prevDbh} to ${dbh} at ${logs} logs`,
        );
      }
    }
  }

  assertClose(BASAL_AREA_CONSTANT, 0.0054541539, 1e-9, 'foresters constant');
  assert.throws(() => acres(0), RangeError);
  assert.throws(() => acres(-10), RangeError);
  assert.throws(() => acres(Number.NaN), RangeError);
  assert.throws(() => acres(Number.POSITIVE_INFINITY), RangeError);

  assert.equal(isBaf(10), true);
  assert.equal(isBaf(12), false);
  assert.equal(isSpeciesGroup('pine'), true);
  assert.equal(isSpeciesGroup('maple'), false);
  assert.equal(isDbhClass(14), true);
  assert.equal(isDbhClass(13), false);
  assert.equal(isMerchantableLogs(2.5), true);
  assert.equal(isMerchantableLogs(2.25), false);
});

test('every additional merchantable half-log strictly increases treeVolume across all species and DBH classes', () => {
  const pine18At4 = treeVolume({ species: 'pine', dbh: 18, logs: 4 });
  const pine18At45 = treeVolume({ species: 'pine', dbh: 18, logs: 4.5 });
  const pine18At5 = treeVolume({ species: 'pine', dbh: 18, logs: 5 });
  assert.equal(pine18At4.boardFeet, 374);
  assert.equal(pine18At45.boardFeet, 402);
  assert.equal(pine18At5.boardFeet, 427);
  assertClose(pine18At4.tons, 2.057, 1e-6, '18" pine 4 logs tons');
  assertClose(pine18At45.tons, 2.211, 1e-6, '18" pine 4.5 logs tons');
  assertClose(pine18At5.tons, 2.3485, 1e-6, '18" pine 5 logs tons');

  for (const species of SPECIES_GROUPS) {
    for (const dbh of DBH_CLASSES) {
      let prev = treeVolume({ species, dbh, logs: LOG_STEPS[0] });
      for (let i = 1; i < LOG_STEPS.length; i += 1) {
        const logs = LOG_STEPS[i];
        assert.ok(logs !== undefined);
        const current = treeVolume({ species, dbh, logs });
        assert.ok(
          current.tons > prev.tons,
          `${species} ${dbh}" tons must strictly increase at ${logs} logs (${prev.tons} -> ${current.tons})`,
        );
        if (current.product !== 'pulpwood') {
          assert.ok(
            current.boardFeet > prev.boardFeet,
            `${species} ${dbh}" board feet must strictly increase at ${logs} logs (${prev.boardFeet} -> ${current.boardFeet})`,
          );
        }
        prev = current;
      }
    }
  }
});

test('illegal cruise states are rejected at compile time by TypeScript', () => {
  const verifyCompileTimeErrors = (): void => {
    const badDbh: TallyTree = {
      species: 'pine',
      // @ts-expect-error odd DBH is not an allowed 2-inch DBH class
      dbh: 7,
      logs: 2,
    };
    const badLogs: TallyTree = {
      species: 'pine',
      dbh: 14,
      // @ts-expect-error quarter-log step is not allowed
      logs: 1.25,
    };
    const badSpecies: TallyTree = {
      // @ts-expect-error species must be one of the four groups
      species: 'maple',
      dbh: 14,
      logs: 2,
    };
    const badCruise: Cruise = {
      // @ts-expect-error zero is not a valid BAF
      baf: 0,
      // @ts-expect-error unvalidated raw number cannot be passed as Acres
      acres: 40,
      points: [{ trees: [badDbh, badLogs, badSpecies] }],
    };
    void badCruise;
  };
  assert.equal(typeof verifyCompileTimeErrors, 'function');
});
