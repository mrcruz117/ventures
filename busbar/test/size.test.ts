import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  BUNDLING_FACTORS,
  CONDUCTORS,
  COPPER_RESISTIVITY_K,
  ENGINE_ROOM_FACTORS,
  FUSE_CONTINUOUS_LOAD_FACTOR,
  STANDARD_FUSE_RATINGS,
  VOLTAGE_DROP_LIMITS,
  sizeCircuit,
} from '../src/index.ts';
import type {
  CircuitCaseFile,
  CircuitInput,
  SystemVoltage,
  WireGauge,
} from '../src/index.ts';

const CASES_PATH = path.join(import.meta.dirname, 'cases.json');
const caseFile = JSON.parse(fs.readFileSync(CASES_PATH, 'utf8')) as CircuitCaseFile;

const GAUGE_ORDER: readonly WireGauge[] = CONDUCTORS.map((c) => c.gauge);
const FUSE_SET = new Set(STANDARD_FUSE_RATINGS.map((f) => f.ratingA));

function gaugeIndex(gauge: WireGauge): number {
  const idx = GAUGE_ORDER.indexOf(gauge);
  assert.ok(idx >= 0, `unknown gauge ${gauge}`);
  return idx;
}

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: got ${actual}, expected ${expected} (±${tolerance})`,
  );
}

test('shared case file meets acceptance coverage requirements', () => {
  assert.equal(caseFile.schemaVersion, 1);
  const validCases = caseFile.cases.filter((c) => c.expected.ok);
  assert.ok(validCases.length >= 30, `expected >= 30 valid cases, got ${validCases.length}`);

  const ids = new Set<string>();
  for (const c of caseFile.cases) {
    assert.ok(c.id.length > 0, 'case id must be non-empty');
    assert.ok(!ids.has(c.id), `duplicate case id: ${c.id}`);
    ids.add(c.id);
    assert.ok(c.checkedAgainst.trim().length > 0, `${c.id}: missing checkedAgainst note`);
  }

  assert.ok(validCases.some((c) => c.input.voltage === 12), 'must cover 12 V');
  assert.ok(validCases.some((c) => c.input.voltage === 24), 'must cover 24 V');
  assert.ok(validCases.some((c) => c.input.critical), 'must cover 3% critical');
  assert.ok(validCases.some((c) => !c.input.critical), 'must cover 10% non-critical');
  assert.ok(validCases.some((c) => c.input.oneWayLengthFt <= 5), 'must cover short runs');
  assert.ok(validCases.some((c) => c.input.oneWayLengthFt >= 30), 'must cover long runs');
  assert.ok(validCases.some((c) => c.input.engineRoom), 'must cover engine room');
  assert.ok(validCases.some((c) => !c.input.engineRoom), 'must cover outside engine room');
  assert.ok(validCases.some((c) => c.input.conductorsInBundle <= 2), 'must cover unbundled');
  assert.ok(validCases.some((c) => c.input.conductorsInBundle === 3), 'must cover 3 bundled');
  assert.ok(
    validCases.some((c) => c.input.conductorsInBundle >= 4 && c.input.conductorsInBundle <= 6),
    'must cover 4-6 bundled',
  );
  assert.ok(
    validCases.some((c) => c.input.conductorsInBundle >= 7 && c.input.conductorsInBundle <= 24),
    'must cover 7-24 bundled',
  );
  assert.ok(validCases.some((c) => c.input.conductorsInBundle >= 25), 'must cover 25+ bundled');
  assert.ok(
    validCases.some((c) => c.expected.ok && c.expected.limitingFactor === 'ampacity'),
    'must cover ampacity decides',
  );
  assert.ok(
    validCases.some((c) => c.expected.ok && c.expected.limitingFactor === 'voltage_drop'),
    'must cover voltage drop decides',
  );
});

test('all hand-checked cases in cases.json match sizeCircuit', () => {
  for (const c of caseFile.cases) {
    const result = sizeCircuit(c.input);
    if (!c.expected.ok) {
      assert.equal(result.ok, false, `${c.id}: expected error, got ${JSON.stringify(result)}`);
      assert.ok(
        result.error.toLowerCase().includes(c.expected.errorContains.toLowerCase()),
        `${c.id}: error "${result.error}" did not include "${c.expected.errorContains}"`,
      );
      continue;
    }

    assert.equal(result.ok, true, `${c.id}: unexpected error "${!result.ok ? result.error : ''}"`);
    assert.equal(result.wireGauge, c.expected.wireGauge, `${c.id}: wireGauge`);
    assert.equal(result.limitingFactor, c.expected.limitingFactor, `${c.id}: limitingFactor`);
    near(result.voltageDropV, c.expected.voltageDropV, 0.0005, `${c.id}: voltageDropV`);
    near(
      result.voltageDropPercent,
      c.expected.voltageDropPercent,
      0.0005,
      `${c.id}: voltageDropPercent`,
    );
    near(result.deratedAmpacityA, c.expected.deratedAmpacityA, 1e-6, `${c.id}: deratedAmpacityA`);
    assert.equal(result.fuseRatingA, c.expected.fuseRatingA, `${c.id}: fuseRatingA`);
    assert.equal(result.roundTripLengthFt, c.input.oneWayLengthFt * 2, `${c.id}: round trip`);
    assert.ok(result.wireReason.length > 10, `${c.id}: wireReason present`);
    assert.ok(result.fuseReason.length > 10, `${c.id}: fuseReason present`);
    assert.ok(result.sources.length >= 8, `${c.id}: table sources reported`);
    for (const s of result.sources) {
      assert.ok(
        s.source.includes('Ancor') || s.source.includes('Blue Sea'),
        `${c.id}: source "${s.source}" must cite Ancor or Blue Sea`,
      );
      assert.ok(!/ABYC/i.test(s.source), `${c.id}: source must not cite ABYC text/tables`);
    }
  }
});

test('all table entries have public Ancor or Blue Sea sources and no ABYC text', () => {
  const allSources: string[] = [
    COPPER_RESISTIVITY_K.source,
    VOLTAGE_DROP_LIMITS.critical.source,
    VOLTAGE_DROP_LIMITS.nonCritical.source,
    ENGINE_ROOM_FACTORS.outside.source,
    ENGINE_ROOM_FACTORS.inside.source,
    FUSE_CONTINUOUS_LOAD_FACTOR.source,
    ...CONDUCTORS.flatMap((c) => [c.circularMilsSource, c.ampacitySource]),
    ...BUNDLING_FACTORS.map((b) => b.source),
    ...STANDARD_FUSE_RATINGS.map((f) => f.source),
  ];

  for (const src of allSources) {
    assert.ok(src.trim().length > 0, 'source must be non-empty');
    assert.ok(
      src.includes('Ancor') || src.includes('Blue Sea'),
      `source must reference Ancor or Blue Sea: ${src}`,
    );
    assert.ok(!/ABYC/i.test(src), `table source must not reference ABYC: ${src}`);
  }
});

test('boundary and invalid inputs return plain-language errors', () => {
  const base: CircuitInput = {
    voltage: 12,
    currentA: 15,
    oneWayLengthFt: 10,
    critical: true,
    engineRoom: false,
    conductorsInBundle: 2,
  };

  const invalidCases: { name: string; input: CircuitInput; expectWord: string }[] = [
    { name: 'zero current', input: { ...base, currentA: 0 }, expectWord: 'current' },
    { name: 'negative current', input: { ...base, currentA: -5 }, expectWord: 'current' },
    { name: 'NaN current', input: { ...base, currentA: Number.NaN }, expectWord: 'current' },
    { name: 'Infinity current', input: { ...base, currentA: Number.POSITIVE_INFINITY }, expectWord: 'current' },
    { name: 'over 500 A', input: { ...base, currentA: 500.1 }, expectWord: '500 A' },
    { name: 'zero length', input: { ...base, oneWayLengthFt: 0 }, expectWord: 'length' },
    { name: 'negative length', input: { ...base, oneWayLengthFt: -2 }, expectWord: 'length' },
    { name: 'over max length', input: { ...base, oneWayLengthFt: 501 }, expectWord: 'length' },
    { name: 'unsupported voltage', input: { ...base, voltage: 48 as unknown as SystemVoltage }, expectWord: '12 V or 24 V' },
    { name: 'zero bundle', input: { ...base, conductorsInBundle: 0 }, expectWord: 'bundle' },
    { name: 'negative bundle', input: { ...base, conductorsInBundle: -3 }, expectWord: 'bundle' },
    { name: 'fractional bundle', input: { ...base, conductorsInBundle: 2.5 }, expectWord: 'bundle' },
    { name: 'excessive bundle', input: { ...base, conductorsInBundle: 101 }, expectWord: 'bundle' },
    { name: '420 A fuse gap at 4/0', input: { ...base, voltage: 24, currentA: 420, oneWayLengthFt: 2, critical: false }, expectWord: 'fuse' },
    { name: '400 A inside engine room exceeds 4/0', input: { ...base, voltage: 24, currentA: 400, oneWayLengthFt: 2, critical: false, engineRoom: true }, expectWord: '4/0 AWG' },
  ];

  for (const tc of invalidCases) {
    const r = sizeCircuit(tc.input);
    assert.equal(r.ok, false, `${tc.name}: expected error`);
    assert.ok(
      r.error.toLowerCase().includes(tc.expectWord.toLowerCase()),
      `${tc.name}: error "${r.error}" should include "${tc.expectWord}"`,
    );
  }
});

test('physics, optimality, and monotonicity invariants hold across 2,000 circuits', () => {
  let seed = 42;
  const rand = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)] as T;

  let sizedCount = 0;
  for (let i = 0; i < 2000; i += 1) {
    const input: CircuitInput = {
      voltage: pick([12, 24] as const),
      currentA: Math.round((0.5 + rand() * 350) * 10) / 10,
      oneWayLengthFt: Math.round((1 + rand() * 80) * 10) / 10,
      critical: rand() < 0.5,
      engineRoom: rand() < 0.4,
      conductorsInBundle: pick([1, 2, 3, 4, 6, 7, 12, 24, 25, 30]),
    };

    const r = sizeCircuit(input);
    if (!r.ok) {
      assert.ok(r.error.length > 10, 'error must be plain-language');
      continue;
    }

    sizedCount += 1;
    assert.equal(r.roundTripLengthFt, Math.round(input.oneWayLengthFt * 2 * 1e6) / 1e6);
    assert.ok(r.voltageDropPercent <= r.maxVoltageDropPercent + 1e-4, 'drop within limit');
    assert.ok(r.deratedAmpacityA >= input.currentA - 1e-9, 'ampacity >= load');
    assert.ok(r.fuseRatingA >= input.currentA - 1e-9, 'fuse >= load');
    assert.ok(r.fuseRatingA <= r.deratedAmpacityA + 1e-9, 'fuse <= derated ampacity');
    assert.ok(FUSE_SET.has(r.fuseRatingA), 'fuse is a standard rating');

    const idx = gaugeIndex(r.wireGauge);
    if (idx > 0) {
      const smaller = CONDUCTORS[idx - 1];
      assert.ok(smaller !== undefined);
      const smallerDropPct =
        ((COPPER_RESISTIVITY_K.value * input.currentA * r.roundTripLengthFt) /
          smaller.circularMils /
          input.voltage) *
        100;
      const smallerDerated =
        Math.round(smaller.ampacity30C * r.engineRoomFactor * r.bundlingFactor * 1000) / 1000;
      const smallerHasValidFuse = STANDARD_FUSE_RATINGS.some(
        (f) => f.ratingA >= input.currentA - 1e-9 && f.ratingA <= smallerDerated + 1e-9,
      );
      const smallerPassesDrop = smallerDropPct <= r.maxVoltageDropPercent + 1e-9;
      const smallerPassesAmpacity = smallerDerated >= input.currentA - 1e-9 && smallerHasValidFuse;
      assert.ok(
        !(smallerPassesDrop && smallerPassesAmpacity),
        `wire ${r.wireGauge} is not minimal for ${JSON.stringify(input)}`,
      );
    }

    const harderVariants: CircuitInput[] = [
      { ...input, currentA: Math.min(500, input.currentA + 5) },
      { ...input, oneWayLengthFt: input.oneWayLengthFt + 5 },
      { ...input, critical: true },
      { ...input, engineRoom: true },
      { ...input, conductorsInBundle: input.conductorsInBundle + 3 },
      { ...input, voltage: 12 },
    ];
    for (const harder of harderVariants) {
      const rHarder = sizeCircuit(harder);
      if (rHarder.ok) {
        assert.ok(
          gaugeIndex(rHarder.wireGauge) >= idx,
          `monotonicity violated: ${r.wireGauge} -> ${rHarder.wireGauge}`,
        );
      }
    }
  }

  assert.ok(sizedCount > 500, `expected > 500 sized sweep cases, got ${sizedCount}`);
});
