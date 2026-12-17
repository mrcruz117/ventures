import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AIRCRAFT_TYPES,
  SEASONAL_WIND_TABLE,
  estimateLeg,
  lookupAircraftType,
} from '../src/index.ts';
import type { AircraftType, DirectionBand, Month } from '../src/index.ts';

function requireAircraft(id: string): AircraftType {
  const aircraft = lookupAircraftType(id);
  assert.ok(aircraft, `expected aircraft ${id} to exist`);
  return aircraft;
}

interface LegFixture {
  readonly label: string;
  readonly from: string;
  readonly to: string;
  readonly aircraftId: string;
  readonly month: Month;
  readonly publishedDistanceNm: number;
  readonly expectedDirection: DirectionBand;
  readonly expectedWindKt: number;
  readonly handCalcBlockMin: number;
  readonly handCalcNote: string;
}

const LEG_FIXTURES: readonly LegFixture[] = [
  {
    label: 'KTEB-KVNY super-midsize winter westbound',
    from: 'KTEB',
    to: 'KVNY',
    aircraftId: 'challenger-350',
    month: 1,
    publishedDistanceNm: 2134,
    expectedDirection: 'westbound',
    expectedWindKt: -45,
    handCalcBlockMin: 355.3,
    handCalcNote: '2134 / (455 - 45) * 60 + 18 + 15 + 10 = 355.3 min',
  },
  {
    label: 'KVNY-KTEB super-midsize winter eastbound',
    from: 'KVNY',
    to: 'KTEB',
    aircraftId: 'challenger-350',
    month: 1,
    publishedDistanceNm: 2134,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 304.3,
    handCalcNote: '2134 / (455 + 35) * 60 + 18 + 15 + 10 = 304.3 min',
  },
  {
    label: 'TEB-VNY heavy summer westbound via FAA codes',
    from: 'TEB',
    to: 'VNY',
    aircraftId: 'gulfstream-g450',
    month: 7,
    publishedDistanceNm: 2134,
    expectedDirection: 'westbound',
    expectedWindKt: -15,
    handCalcBlockMin: 324.3,
    handCalcNote: '2134 / (475 - 15) * 60 + 20 + 16 + 10 = 324.3 min',
  },
  {
    label: 'KTEB-KMIA light jet winter southbound',
    from: 'KTEB',
    to: 'KMIA',
    aircraftId: 'phenom-300',
    month: 1,
    publishedDistanceNm: 954,
    expectedDirection: 'southbound',
    expectedWindKt: -5,
    handCalcBlockMin: 168.7,
    handCalcNote: '954 / (430 - 5) * 60 + 14 + 12 + 8 = 168.7 min',
  },
  {
    label: 'KTEB-KOPF light jet summer southbound',
    from: 'KTEB',
    to: 'KOPF',
    aircraftId: 'citation-cj3',
    month: 7,
    publishedDistanceNm: 947,
    expectedDirection: 'southbound',
    expectedWindKt: 0,
    handCalcBlockMin: 175.1,
    handCalcNote: '947 / 400 * 60 + 14 + 12 + 7 = 175.1 min',
  },
  {
    label: 'KMIA-KORD midsize spring northbound',
    from: 'KMIA',
    to: 'KORD',
    aircraftId: 'citation-xls',
    month: 4,
    publishedDistanceNm: 1040,
    expectedDirection: 'northbound',
    expectedWindKt: 0,
    handCalcBlockMin: 183.8,
    handCalcNote: '1040 / 425 * 60 + 15 + 14 + 8 = 183.8 min',
  },
  {
    label: 'KMIA-KLGA light jet fall northbound',
    from: 'KMIA',
    to: 'KLGA',
    aircraftId: 'phenom-300',
    month: 10,
    publishedDistanceNm: 953,
    expectedDirection: 'northbound',
    expectedWindKt: 0,
    handCalcBlockMin: 167.0,
    handCalcNote: '953 / 430 * 60 + 14 + 12 + 8 = 167.0 min',
  },
  {
    label: 'KMIA-CYYZ midsize winter northbound',
    from: 'KMIA',
    to: 'CYYZ',
    aircraftId: 'hawker-850xp',
    month: 2,
    publishedDistanceNm: 1072,
    expectedDirection: 'northbound',
    expectedWindKt: -5,
    handCalcBlockMin: 189.3,
    handCalcNote: '1072 / (430 - 5) * 60 + 16 + 14 + 8 = 189.3 min',
  },
  {
    label: 'KJFK-EGLL heavy winter eastbound transatlantic',
    from: 'KJFK',
    to: 'EGLL',
    aircraftId: 'gulfstream-g450',
    month: 1,
    publishedDistanceNm: 2999,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 398.8,
    handCalcNote: '2999 / (475 + 35) * 60 + 20 + 16 + 10 = 398.8 min',
  },
  {
    label: 'EGLL-KJFK heavy winter westbound transatlantic',
    from: 'EGLL',
    to: 'KJFK',
    aircraftId: 'gulfstream-g450',
    month: 1,
    publishedDistanceNm: 2999,
    expectedDirection: 'westbound',
    expectedWindKt: -45,
    handCalcBlockMin: 464.5,
    handCalcNote: '2999 / (475 - 45) * 60 + 20 + 16 + 10 = 464.5 min',
  },
  {
    label: 'KLAX-PHNL super-midsize summer westbound overwater',
    from: 'KLAX',
    to: 'PHNL',
    aircraftId: 'challenger-350',
    month: 7,
    publishedDistanceNm: 2221,
    expectedDirection: 'westbound',
    expectedWindKt: -15,
    handCalcBlockMin: 345.9,
    handCalcNote: '2221 / (455 - 15) * 60 + 18 + 15 + 10 = 345.9 min',
  },
  {
    label: 'KTEB-KASE midsize December westbound ski route',
    from: 'KTEB',
    to: 'KASE',
    aircraftId: 'hawker-850xp',
    month: 12,
    publishedDistanceNm: 1506,
    expectedDirection: 'westbound',
    expectedWindKt: -45,
    handCalcBlockMin: 272.7,
    handCalcNote: '1506 / (430 - 45) * 60 + 16 + 14 + 8 = 272.7 min',
  },
  {
    label: 'KVNY-KASE light jet December eastbound ski route',
    from: 'KVNY',
    to: 'KASE',
    aircraftId: 'citation-cj3',
    month: 12,
    publishedDistanceNm: 635,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 120.6,
    handCalcNote: '635 / (400 + 35) * 60 + 14 + 12 + 7 = 120.6 min',
  },
  {
    label: 'KTEB-KORD light jet January westbound',
    from: 'KTEB',
    to: 'KORD',
    aircraftId: 'citation-cj3',
    month: 1,
    publishedDistanceNm: 628,
    expectedDirection: 'westbound',
    expectedWindKt: -45,
    handCalcBlockMin: 139.1,
    handCalcNote: '628 / (400 - 45) * 60 + 14 + 12 + 7 = 139.1 min',
  },
  {
    label: 'KTEB-KBOS turboprop summer eastbound shuttle',
    from: 'KTEB',
    to: 'KBOS',
    aircraftId: 'pc12',
    month: 7,
    publishedDistanceNm: 165,
    expectedDirection: 'eastbound',
    expectedWindKt: 10,
    handCalcBlockMin: 56.4,
    handCalcNote: '165 / (270 + 10) * 60 + 8 + 8 + 5 = 56.4 min',
  },
  {
    label: 'KDEN-KSEA light jet January westbound',
    from: 'KDEN',
    to: 'KSEA',
    aircraftId: 'phenom-300',
    month: 1,
    publishedDistanceNm: 890,
    expectedDirection: 'westbound',
    expectedWindKt: -45,
    handCalcBlockMin: 172.7,
    handCalcNote: '890 / (430 - 45) * 60 + 14 + 12 + 8 = 172.7 min',
  },
  {
    label: 'KATL-KDFW very light jet April westbound',
    from: 'KATL',
    to: 'KDFW',
    aircraftId: 'citation-m2',
    month: 4,
    publishedDistanceNm: 636,
    expectedDirection: 'westbound',
    expectedWindKt: -25,
    handCalcBlockMin: 134.0,
    handCalcNote: '636 / (385 - 25) * 60 + 12 + 10 + 6 = 134.0 min',
  },
  {
    label: 'KTEB-LFPB heavy June eastbound to Le Bourget',
    from: 'KTEB',
    to: 'LFPB',
    aircraftId: 'gulfstream-g450',
    month: 6,
    publishedDistanceNm: 3158,
    expectedDirection: 'eastbound',
    expectedWindKt: 10,
    handCalcBlockMin: 436.7,
    handCalcNote: '3158 / (475 + 10) * 60 + 20 + 16 + 10 = 436.7 min',
  },
  {
    label: 'TEB-FAB heavy November eastbound via IATA codes',
    from: 'TEB',
    to: 'FAB',
    aircraftId: 'gulfstream-g450',
    month: 11,
    publishedDistanceNm: 2994,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 398.2,
    handCalcNote: '2994 / (475 + 35) * 60 + 20 + 16 + 10 = 398.2 min',
  },
  {
    label: 'KTEB-LSGG ultra-long-range February eastbound to Geneva',
    from: 'KTEB',
    to: 'LSGG',
    aircraftId: 'global-6500',
    month: 2,
    publishedDistanceNm: 3361,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 436.1,
    handCalcNote: '3361 / (490 + 35) * 60 + 22 + 18 + 12 = 436.1 min',
  },
  {
    label: 'KTEB-PBI light jet January southbound',
    from: 'KTEB',
    to: 'PBI',
    aircraftId: 'citation-cj3',
    month: 1,
    publishedDistanceNm: 900,
    expectedDirection: 'southbound',
    expectedWindKt: -5,
    handCalcBlockMin: 169.7,
    handCalcNote: '900 / (400 - 5) * 60 + 14 + 12 + 7 = 169.7 min',
  },
  {
    label: 'VNY-KSDL turboprop May eastbound to Scottsdale',
    from: 'VNY',
    to: 'KSDL',
    aircraftId: 'king-air-350',
    month: 5,
    publishedDistanceNm: 330,
    expectedDirection: 'eastbound',
    expectedWindKt: 20,
    handCalcBlockMin: 88.9,
    handCalcNote: '330 / (295 + 20) * 60 + 10 + 10 + 6 = 88.9 min',
  },
  {
    label: 'KBED-KACK turboprop July southbound to Nantucket',
    from: 'KBED',
    to: 'KACK',
    aircraftId: 'pc12',
    month: 7,
    publishedDistanceNm: 91,
    expectedDirection: 'southbound',
    expectedWindKt: 0,
    handCalcBlockMin: 41.2,
    handCalcNote: '91 / 270 * 60 + 8 + 8 + 5 = 41.2 min',
  },
  {
    label: 'KTEB-MYNN light jet March southbound to Nassau',
    from: 'KTEB',
    to: 'MYNN',
    aircraftId: 'phenom-300',
    month: 3,
    publishedDistanceNm: 962,
    expectedDirection: 'southbound',
    expectedWindKt: -5,
    handCalcBlockMin: 169.8,
    handCalcNote: '962 / (430 - 5) * 60 + 14 + 12 + 8 = 169.8 min',
  },
  {
    label: 'KOPF-TNCM midsize December eastbound to St. Maarten',
    from: 'KOPF',
    to: 'TNCM',
    aircraftId: 'hawker-850xp',
    month: 12,
    publishedDistanceNm: 1065,
    expectedDirection: 'eastbound',
    expectedWindKt: 35,
    handCalcBlockMin: 175.4,
    handCalcNote: '1065 / (430 + 35) * 60 + 16 + 14 + 8 = 175.4 min',
  },
  {
    label: 'KVNY-MMSL midsize November southbound to Cabo San Lucas',
    from: 'KVNY',
    to: 'MMSL',
    aircraftId: 'citation-xls',
    month: 11,
    publishedDistanceNm: 810,
    expectedDirection: 'southbound',
    expectedWindKt: -5,
    handCalcBlockMin: 152.7,
    handCalcNote: '810 / (425 - 5) * 60 + 15 + 14 + 8 = 152.7 min',
  },
  {
    label: 'KSFO-KSEA turboprop August northbound Pacific Northwest',
    from: 'KSFO',
    to: 'KSEA',
    aircraftId: 'king-air-350',
    month: 8,
    publishedDistanceNm: 590,
    expectedDirection: 'northbound',
    expectedWindKt: 0,
    handCalcBlockMin: 146.0,
    handCalcNote: '590 / 295 * 60 + 10 + 10 + 6 = 146.0 min',
  },
  {
    label: 'KDAL-KHOU turboprop September southbound Texas shuttle',
    from: 'KDAL',
    to: 'KHOU',
    aircraftId: 'pc12',
    month: 9,
    publishedDistanceNm: 208,
    expectedDirection: 'southbound',
    expectedWindKt: 0,
    handCalcBlockMin: 67.2,
    handCalcNote: '208 / 270 * 60 + 8 + 8 + 5 = 67.2 min',
  },
];

describe('Leg distance and block time acceptance suite (28 cases)', () => {
  it('has at least 25 distinct leg test cases', () => {
    assert.ok(LEG_FIXTURES.length >= 25);
  });

  for (const fixture of LEG_FIXTURES) {
    it(`${fixture.label} (${fixture.handCalcNote})`, () => {
      const aircraft = requireAircraft(fixture.aircraftId);
      const result = estimateLeg({
        from: fixture.from,
        to: fixture.to,
        aircraft,
        month: fixture.month,
      });

      assert.equal(result.ok, true, result.ok ? '' : result.reason);
      if (!result.ok) return;

      const distErr = Math.abs(result.distanceNm - fixture.publishedDistanceNm);
      assert.ok(
        distErr <= 1.0,
        `${fixture.label}: distance ${result.distanceNm} nm differed from published ${fixture.publishedDistanceNm} nm by ${distErr.toFixed(2)} nm`,
      );

      assert.equal(result.wind.directionBand, fixture.expectedDirection);
      assert.equal(result.wind.windComponentKt, fixture.expectedWindKt);
      assert.equal(result.effectiveGroundSpeedKt, aircraft.cruiseSpeedKt + fixture.expectedWindKt);

      const blockErr = Math.abs(result.blockTimeMin - fixture.handCalcBlockMin);
      assert.ok(
        blockErr <= 6.0,
        `${fixture.label}: billed block ${result.blockTimeMin} min differed from hand calc ${fixture.handCalcBlockMin} min by ${blockErr.toFixed(2)} min`,
      );

      const rawErr = Math.abs(result.rawBlockTimeMin - fixture.handCalcBlockMin);
      assert.ok(
        rawErr <= 1.0,
        `${fixture.label}: raw block ${result.rawBlockTimeMin} min differed from hand calc ${fixture.handCalcBlockMin} min by ${rawErr.toFixed(2)} min`,
      );

      const componentKinds = result.components.map(c => c.kind);
      assert.deepEqual(componentKinds, [
        'taxi_out',
        'cruise',
        'climb_descent',
        'wind',
        'taxi_in',
        'billing_rounding',
      ]);
      for (const component of result.components) {
        assert.ok(component.reason.length > 10, `expected plain-language reason for ${component.kind}`);
      }

      const componentSumMin = result.components.reduce((acc, c) => acc + c.minutes, 0);
      assert.ok(
        Math.abs(componentSumMin - result.blockTimeMin) <= 0.2,
        `${fixture.label}: components sum ${componentSumMin} min != blockTimeMin ${result.blockTimeMin} min`,
      );
    });
  }
});

describe('Over-range detection and fuel-stop suggestions', () => {
  it('returns plain-language reason and en-route fuel stop for light jet KTEB-KVNY', () => {
    for (const lightJetId of ['phenom-300', 'citation-cj3']) {
      const lightJet = requireAircraft(lightJetId);
      for (const month of [1, 7] as const) {
        const result = estimateLeg({ from: 'KTEB', to: 'KVNY', aircraft: lightJet, month });
        assert.equal(result.ok, false);
        if (result.ok) continue;

        assert.equal(result.kind, 'over_range');
        assert.equal('distanceNm' in result, false);
        assert.equal('blockTimeHours' in result, false);
        assert.ok(result.reason.includes('exceeds'));
        assert.ok(result.reason.includes('Suggested fuel stop:'));
        assert.ok(result.fuelStop, `expected fuel stop for ${lightJetId} in month ${month}`);

        const stop = result.fuelStop;
        assert.equal(stop.airport.use, 'public');
        assert.ok(stop.airport.codes.icao);
        assert.ok(stop.airport.longestRunwayFt >= lightJet.minRunwayFt);
        assert.ok(stop.detourNm < 50, `expected low detour, got ${stop.detourNm} nm`);
        assert.ok(stop.leg1DistanceNm < lightJet.rangeNm);
        assert.ok(stop.leg2DistanceNm < lightJet.rangeNm);

        const leg1 = estimateLeg({
          from: 'KTEB',
          to: stop.airport.codes.icao,
          aircraft: lightJet,
          month,
        });
        const leg2 = estimateLeg({
          from: stop.airport.codes.icao,
          to: 'KVNY',
          aircraft: lightJet,
          month,
        });
        assert.equal(leg1.ok, true, leg1.ok ? '' : leg1.reason);
        assert.equal(leg2.ok, true, leg2.ok ? '' : leg2.reason);
      }
    }
  });

  it('catches winter headwind pushing equivalent air distance beyond planning range', () => {
    const phenom = requireAircraft('phenom-300');
    const winterWest = estimateLeg({ from: 'KTEB', to: 'KAPA', aircraft: phenom, month: 1 });
    const summerWest = estimateLeg({ from: 'KTEB', to: 'KAPA', aircraft: phenom, month: 7 });
    assert.equal(summerWest.ok, true);
    assert.equal(winterWest.ok, true);

    const shortRangeJet: AircraftType = {
      ...phenom,
      id: 'short-light-jet',
      name: 'Short-Range Light Jet',
      rangeNm: 1500,
    };
    const winterBlocked = estimateLeg({
      from: 'KTEB',
      to: 'KAPA',
      aircraft: shortRangeJet,
      month: 1,
    });
    const summerAllowed = estimateLeg({
      from: 'KTEB',
      to: 'KAPA',
      aircraft: shortRangeJet,
      month: 7,
    });
    assert.equal(summerAllowed.ok, true);
    assert.equal(winterBlocked.ok, false);
    if (!winterBlocked.ok) {
      assert.equal(winterBlocked.kind, 'over_range');
      assert.ok(winterBlocked.reason.includes('equivalent air distance'));
      assert.ok(winterBlocked.fuelStop);
    }
  });

  it('avoids military-only bases when recommending public fuel stops (MMMX-KBOI Citation M2 July)', () => {
    const m2 = requireAircraft('citation-m2');
    const result = estimateLeg({ from: 'MMMX', to: 'KBOI', aircraft: m2, month: 7 });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.kind, 'over_range');
    assert.ok(result.fuelStop);
    assert.equal(result.fuelStop.airport.use, 'public');
    assert.notEqual(result.fuelStop.airport.codes.icao, 'KBIF');
    assert.equal(result.fuelStop.airport.codes.icao, 'KELP');

    const leg1 = estimateLeg({ from: 'MMMX', to: result.fuelStop.airport.codes.icao, aircraft: m2, month: 7 });
    const leg2 = estimateLeg({ from: result.fuelStop.airport.codes.icao, to: 'KBOI', aircraft: m2, month: 7 });
    assert.equal(leg1.ok, true, leg1.ok ? '' : leg1.reason);
    assert.equal(leg2.ok, true, leg2.ok ? '' : leg2.reason);
  });

  it('selects wind band from unrounded midpoint bearing (KIAG-KHBV King Air 350 January)', () => {
    const ka350 = requireAircraft('king-air-350');
    const result = estimateLeg({ from: 'KIAG', to: 'KHBV', aircraft: ka350, month: 1 });
    assert.equal(result.ok, true, result.ok ? '' : result.reason);
    if (!result.ok) return;
    assert.equal(result.wind.directionBand, 'southbound');
    assert.equal(result.wind.windComponentKt, -5);
    assert.equal(result.effectiveGroundSpeedKt, ka350.cruiseSpeedKt - 5);
    assert.ok(Math.abs(result.distanceNm - 1348.8) <= 0.2);
  });

  it('explains when no single fuel stop can cover an ultra-long over-range request', () => {
    const pc12 = requireAircraft('pc12');
    const result = estimateLeg({ from: 'KTEB', to: 'LFPB', aircraft: pc12, month: 6 });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.kind, 'over_range');
    assert.equal(result.fuelStop, undefined);
    assert.ok(result.reason.includes('No single en-route public fuel stop'));
  });
});

describe('Error handling, seasonal winds, billing increments, warnings, and purity', () => {
  it('returns plain-language errors for unknown codes, same airport, and invalid inputs', () => {
    const cj3 = requireAircraft('citation-cj3');

    const unknownOrigin = estimateLeg({ from: 'ZZZZ', to: 'KTEB', aircraft: cj3, month: 6 });
    assert.equal(unknownOrigin.ok, false);
    if (!unknownOrigin.ok) {
      assert.equal(unknownOrigin.kind, 'unknown_airport');
      assert.deepEqual(unknownOrigin.unknownCodes, ['ZZZZ']);
      assert.ok(unknownOrigin.reason.includes('ZZZZ'));
    }

    const unknownBoth = estimateLeg({ from: 'XXXX', to: 'KPAO', aircraft: cj3, month: 6 });
    assert.equal(unknownBoth.ok, false);
    if (!unknownBoth.ok) {
      assert.equal(unknownBoth.kind, 'unknown_airport');
      assert.deepEqual(unknownBoth.unknownCodes, ['XXXX', 'KPAO']);
    }

    const sameExact = estimateLeg({ from: 'KTEB', to: 'KTEB', aircraft: cj3, month: 6 });
    assert.equal(sameExact.ok, false);
    if (!sameExact.ok) {
      assert.equal(sameExact.kind, 'same_airport');
      assert.ok(sameExact.reason.includes('same airport'));
    }

    const sameAlias = estimateLeg({ from: 'KTEB', to: 'TEB', aircraft: cj3, month: 6 });
    assert.equal(sameAlias.ok, false);
    if (!sameAlias.ok) {
      assert.equal(sameAlias.kind, 'same_airport');
    }

    const badMonth = estimateLeg({
      from: 'KTEB',
      to: 'KMIA',
      aircraft: cj3,
      month: 13 as Month,
    });
    assert.equal(badMonth.ok, false);
    if (!badMonth.ok) assert.equal(badMonth.kind, 'invalid_month');

    const badIncrement = estimateLeg({
      from: 'KTEB',
      to: 'KMIA',
      aircraft: cj3,
      month: 6,
      billingIncrementHours: 0,
    });
    assert.equal(badIncrement.ok, false);
    if (!badIncrement.ok) assert.equal(badIncrement.kind, 'invalid_billing_increment');

    const badAircraft = estimateLeg({
      from: 'KTEB',
      to: 'KMIA',
      aircraft: { ...cj3, cruiseSpeedKt: 0 },
      month: 6,
    });
    assert.equal(badAircraft.ok, false);
    if (!badAircraft.ok) assert.equal(badAircraft.kind, 'invalid_aircraft');
  });

  it('returns a plain-language ambiguous_airport error on colliding IATA/FAA codes instead of quoting the wrong continent', () => {
    const m2 = requireAircraft('citation-m2');

    const lhrDub = estimateLeg({ from: 'LHR', to: 'DUB', aircraft: m2, month: 7 });
    assert.equal(lhrDub.ok, false);
    if (!lhrDub.ok) {
      assert.equal(lhrDub.kind, 'ambiguous_airport');
      assert.ok(lhrDub.reason.includes('EIDW'));
      assert.ok(lhrDub.reason.includes('KDUB'));
      assert.equal(lhrDub.ambiguousCodes?.length, 1);
      assert.equal(lhrDub.ambiguousCodes?.[0]?.code, 'DUB');
    }

    const lhrEidw = estimateLeg({ from: 'LHR', to: 'EIDW', aircraft: m2, month: 7 });
    assert.equal(lhrEidw.ok, true, lhrEidw.ok ? '' : lhrEidw.reason);
    if (lhrEidw.ok) {
      assert.equal(lhrEidw.from.codes.icao, 'EGLL');
      assert.equal(lhrEidw.to.codes.icao, 'EIDW');
      assert.ok(Math.abs(lhrEidw.distanceNm - 243.2) <= 0.5);
    }

    const tebSdl = estimateLeg({ from: 'KTEB', to: 'SDL', aircraft: m2, month: 7 });
    assert.equal(tebSdl.ok, false);
    if (!tebSdl.ok) {
      assert.equal(tebSdl.kind, 'ambiguous_airport');
      assert.ok(tebSdl.reason.includes('KSDL'));
      assert.ok(tebSdl.reason.includes('ESNN'));
    }

    const tebKsdl = estimateLeg({ from: 'KTEB', to: 'KSDL', aircraft: requireAircraft('challenger-350'), month: 7 });
    const tebScf = estimateLeg({ from: 'KTEB', to: 'SCF', aircraft: requireAircraft('challenger-350'), month: 7 });
    assert.equal(tebKsdl.ok, true);
    assert.equal(tebScf.ok, true);
    assert.deepEqual(tebKsdl, tebScf);

    const bothAmbiguous = estimateLeg({ from: 'SDL', to: 'DUB', aircraft: m2, month: 7 });
    assert.equal(bothAmbiguous.ok, false);
    if (!bothAmbiguous.ok) {
      assert.equal(bothAmbiguous.kind, 'ambiguous_airport');
      assert.deepEqual(bothAmbiguous.ambiguousCodes?.map(c => c.code), ['SDL', 'DUB']);
    }
  });

  it('uses a single seasonal wind table covering all 12 months and 4 direction bands with source metadata', () => {
    assert.ok(SEASONAL_WIND_TABLE.source.length > 20);
    const coveredMonths = new Set<Month>();
    for (const entry of SEASONAL_WIND_TABLE.entries) {
      assert.ok(entry.monthRange.length > 0);
      for (const m of entry.months) coveredMonths.add(m);
    }
    assert.equal(coveredMonths.size, 12);

    const cl35 = requireAircraft('challenger-350');
    const winterWest = estimateLeg({ from: 'KTEB', to: 'KVNY', aircraft: cl35, month: 1 });
    const summerWest = estimateLeg({ from: 'KTEB', to: 'KVNY', aircraft: cl35, month: 7 });
    const winterEast = estimateLeg({ from: 'KVNY', to: 'KTEB', aircraft: cl35, month: 1 });
    assert.equal(winterWest.ok, true);
    assert.equal(summerWest.ok, true);
    assert.equal(winterEast.ok, true);
    if (winterWest.ok && summerWest.ok && winterEast.ok) {
      assert.ok(winterWest.flightTimeMin > summerWest.flightTimeMin);
      assert.ok(summerWest.flightTimeMin > winterEast.flightTimeMin);
    }
  });

  it('rounds block time to the operator billing increment (default 0.1 h and custom increments)', () => {
    const phenom = requireAircraft('phenom-300');
    const def = estimateLeg({ from: 'KTEB', to: 'KMIA', aircraft: phenom, month: 7 });
    const quarter = estimateLeg({
      from: 'KTEB',
      to: 'KMIA',
      aircraft: phenom,
      month: 7,
      billingIncrementHours: 0.25,
    });
    assert.equal(def.ok, true);
    assert.equal(quarter.ok, true);
    if (def.ok && quarter.ok) {
      assert.equal(def.billingIncrementHours, 0.1);
      assert.equal(def.blockTimeHours, 2.8);
      assert.equal(quarter.billingIncrementHours, 0.25);
      assert.equal(quarter.blockTimeHours, 2.75);
      assert.equal(quarter.blockTimeMin, 165);
    }
  });

  it('emits operational warnings for private airports, short runways vs planning minimum, and near-range legs', () => {
    const cl35 = requireAircraft('challenger-350');
    const toPrivate = estimateLeg({ from: 'KTEB', to: '07FA', aircraft: cl35, month: 7 });
    assert.equal(toPrivate.ok, true);
    if (toPrivate.ok) {
      assert.ok(toPrivate.warnings.some(w => w.includes('private-use')));
      assert.ok(toPrivate.warnings.some(w => w.includes('planning minimum')));
    }

    const toShortRwy = estimateLeg({ from: 'KTEB', to: 'KSMO', aircraft: cl35, month: 7 });
    assert.equal(toShortRwy.ok, true);
    if (toShortRwy.ok) {
      assert.ok(toShortRwy.warnings.some(w => w.includes('3,500 ft')));
    }

    const phenom = requireAircraft('phenom-300');
    const nearRange = estimateLeg({ from: 'KTEB', to: 'KASE', aircraft: phenom, month: 7 });
    assert.equal(nearRange.ok, true);
    if (nearRange.ok) {
      assert.ok(nearRange.warnings.some(w => w.includes('planning range')));
    }
  });

  it('uses per-type aircraft allowances rather than constants and is pure/deterministic', () => {
    assert.ok(AIRCRAFT_TYPES.length >= 8);
    const customFast: AircraftType = {
      id: 'custom-fast',
      icaoType: 'CFST',
      name: 'Custom Fast Jet',
      category: 'heavy_jet',
      cruiseSpeedKt: 500,
      rangeNm: 5000,
      taxiOutMin: 20,
      taxiInMin: 15,
      climbDescentAllowanceMin: 25,
      minRunwayFt: 5000,
    };
    const a = estimateLeg({ from: 'KTEB', to: 'KMIA', aircraft: customFast, month: 7 });
    const b = estimateLeg({ from: 'KTEB', to: 'KMIA', aircraft: customFast, month: 7 });
    assert.deepEqual(a, b);
    assert.equal(a.ok, true);
    if (a.ok) {
      assert.equal(a.components.find(c => c.kind === 'taxi_out')?.minutes, 20);
      assert.equal(a.components.find(c => c.kind === 'taxi_in')?.minutes, 15);
      assert.equal(a.components.find(c => c.kind === 'climb_descent')?.minutes, 25);
    }
  });
});
