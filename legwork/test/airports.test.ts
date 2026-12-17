import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AIRPORT_DATASET_SOURCE,
  AIRPORTS,
  lookupAirport,
  lookupAirports,
  primaryAirportCode,
  resolveAirport,
} from '../src/index.ts';

describe('OurAirports trimmed dataset and lookup', () => {
  it('loads thousands of charter-capable airports with source metadata and >= 3,500 ft paved runways', () => {
    assert.ok(AIRPORT_DATASET_SOURCE.includes('OurAirports'));
    assert.ok(AIRPORTS.length > 5000);
    for (const a of AIRPORTS) {
      assert.ok(a.longestRunwayFt >= 3500, `${a.codes.ident} runway ${a.longestRunwayFt} < 3500`);
      assert.ok(a.use === 'public' || a.use === 'private');
      assert.ok(Number.isFinite(a.lat) && a.lat >= -90 && a.lat <= 90);
      assert.ok(Number.isFinite(a.lon) && a.lon >= -180 && a.lon <= 180);
      assert.ok(Number.isFinite(a.elevationFt));
    }
  });

  it('resolves unambiguous airports by ICAO, IATA, and FAA codes case-insensitively with whitespace', () => {
    const tebIcao = lookupAirport('KTEB');
    const tebFaa = lookupAirport('teb');
    const tebTrim = lookupAirport('  Kteb  ');
    assert.ok(tebIcao);
    assert.deepEqual(tebFaa, tebIcao);
    assert.deepEqual(tebTrim, tebIcao);
    assert.equal(tebIcao.codes.icao, 'KTEB');
    assert.equal(tebIcao.codes.iata, 'TEB');
    assert.equal(tebIcao.codes.faa, 'TEB');
    assert.equal(tebIcao.city, 'Teterboro');
    assert.equal(tebIcao.use, 'public');
    assert.ok(tebIcao.longestRunwayFt >= 6900);
    assert.equal(tebIcao.elevationFt, 9);

    const sdlByIata = lookupAirport('SCF');
    const sdlByIcao = lookupAirport('KSDL');
    assert.ok(sdlByIcao);
    assert.deepEqual(sdlByIata, sdlByIcao);
    assert.equal(sdlByIcao.codes.icao, 'KSDL');
    assert.equal(sdlByIcao.codes.faa, 'SDL');

    const sundsvall = lookupAirport('ESNN');
    assert.ok(sundsvall);
    assert.equal(sundsvall.codes.icao, 'ESNN');
    assert.equal(sundsvall.country, 'SE');

    const farnboroughByIata = lookupAirport('FAB');
    const farnboroughByIcao = lookupAirport('EGLF');
    assert.ok(farnboroughByIcao);
    assert.deepEqual(farnboroughByIata, farnboroughByIcao);

    const heathrow = lookupAirport('LHR');
    assert.ok(heathrow);
    assert.equal(heathrow.codes.icao, 'EGLL');

    const dublinByIcao = lookupAirport('EIDW');
    assert.ok(dublinByIcao);
    assert.equal(dublinByIcao.codes.icao, 'EIDW');

    const duboisByIcao = lookupAirport('KDUB');
    assert.ok(duboisByIcao);
    assert.equal(duboisByIcao.codes.icao, 'KDUB');

    const pbi = lookupAirport('PBI');
    const kpbi = lookupAirport('KPBI');
    assert.ok(pbi);
    assert.deepEqual(pbi, kpbi);
    assert.equal(pbi.city, 'West Palm Beach');
  });

  it('reports colliding IATA/FAA codes as ambiguous instead of silently picking the wrong airport', () => {
    const dubRes = resolveAirport('DUB');
    assert.equal(dubRes.ok, false);
    if (!dubRes.ok) {
      assert.equal(dubRes.kind, 'ambiguous');
      if (dubRes.kind === 'ambiguous') {
        assert.deepEqual(
          dubRes.matches.map(m => m.airport.codes.icao),
          ['EIDW', 'KDUB'],
        );
        assert.ok(dubRes.reason.includes('EIDW'));
        assert.ok(dubRes.reason.includes('KDUB'));
      }
    }
    assert.equal(lookupAirport('DUB'), null);
    assert.equal(lookupAirport('DUB', 'iata')?.codes.icao, 'EIDW');
    assert.equal(lookupAirport('DUB', 'faa')?.codes.icao, 'KDUB');
    assert.deepEqual(
      lookupAirports('DUB').map(a => a.codes.icao),
      ['EIDW', 'KDUB'],
    );

    const sdlRes = resolveAirport('SDL');
    assert.equal(sdlRes.ok, false);
    if (!sdlRes.ok) {
      assert.equal(sdlRes.kind, 'ambiguous');
      if (sdlRes.kind === 'ambiguous') {
        assert.deepEqual(
          sdlRes.matches.map(m => m.airport.codes.icao),
          ['ESNN', 'KSDL'],
        );
      }
    }
    assert.equal(lookupAirport('SDL'), null);
    assert.equal(lookupAirport('SDL', 'faa')?.codes.icao, 'KSDL');
    assert.equal(lookupAirport('SDL', 'iata')?.codes.icao, 'ESNN');

    for (const code of ['HND', 'TRK', 'MAN', 'CPT', 'BFK']) {
      const res = resolveAirport(code);
      assert.equal(res.ok, false, `expected ${code} to be ambiguous`);
      if (!res.ok) assert.equal(res.kind, 'ambiguous');
      assert.equal(lookupAirport(code), null);
      assert.equal(lookupAirports(code).length, 2);
    }
  });

  it('enforces dataset-wide IATA and FAA lookup invariants without silent shadowing', () => {
    const byIata = new Map<string, string>();
    const byFaa = new Map<string, string>();
    for (const a of AIRPORTS) {
      if (a.codes.iata) {
        byIata.set(a.codes.iata, a.codes.ident);
        assert.equal(lookupAirport(a.codes.iata, 'iata')?.codes.ident, a.codes.ident);
      }
      if (a.codes.faa) {
        byFaa.set(a.codes.faa, a.codes.ident);
        assert.equal(lookupAirport(a.codes.faa, 'faa')?.codes.ident, a.codes.ident);
      }
    }

    let ambiguousCount = 0;
    let unambiguousCount = 0;
    const allCodes = new Set([...byIata.keys(), ...byFaa.keys()]);
    for (const code of allCodes) {
      const iataIdent = byIata.get(code);
      const faaIdent = byFaa.get(code);
      const res = resolveAirport(code);
      if (iataIdent && faaIdent && iataIdent !== faaIdent) {
        ambiguousCount++;
        assert.equal(res.ok, false, `expected colliding code ${code} to be ambiguous`);
        if (!res.ok) {
          assert.equal(res.kind, 'ambiguous');
          if (res.kind === 'ambiguous') {
            assert.equal(res.matches.length, 2);
            for (const m of res.matches) {
              const id = m.airport.codes.icao ?? m.airport.codes.ident;
              assert.equal(
                lookupAirport(id)?.codes.ident,
                m.airport.codes.ident,
                `expected disambiguated identifier ${id} to resolve back to ${m.airport.codes.ident}`,
              );
            }
          }
        }
        assert.equal(lookupAirport(code), null);
      } else {
        unambiguousCount++;
        const expectedIdent = iataIdent ?? faaIdent;
        assert.equal(res.ok, true, `expected non-colliding code ${code} to resolve`);
        if (res.ok) assert.equal(res.airport.codes.ident, expectedIdent);
        assert.equal(lookupAirport(code)?.codes.ident, expectedIdent);
      }
    }
    assert.ok(ambiguousCount > 200);
    assert.ok(unambiguousCount > 7000);
  });

  it('flags private-use and military-only airports separately from public-use airports', () => {
    const oceanReef = lookupAirport('07FA');
    assert.ok(oceanReef);
    assert.equal(oceanReef.use, 'private');
    assert.equal(oceanReef.codes.faa, '07FA');
    assert.ok(oceanReef.longestRunwayFt >= 3500);

    const ranch = lookupAirport('04TT');
    assert.ok(ranch);
    assert.equal(ranch.use, 'private');

    for (const militaryCode of ['KBIF', 'KVBG', 'KADW', 'KSVN', 'KTNX', 'EGDR', 'LERT']) {
      const military = lookupAirport(militaryCode);
      assert.ok(military, `expected ${militaryCode} to exist`);
      assert.equal(military.use, 'private', `expected ${militaryCode} (${military.name}) to be private`);
    }

    for (const publicCode of ['KBED', 'KELP', 'KSCX', 'KCAO', 'LIMC']) {
      const pub = lookupAirport(publicCode);
      assert.ok(pub, `expected ${publicCode} to exist`);
      assert.equal(pub.use, 'public', `expected ${publicCode} (${pub.name}) to be public`);
    }
  });

  it('excludes airports without a paved runway >= 3,500 ft and rejects unknown codes', () => {
    assert.equal(lookupAirport('KPAO'), null);
    assert.equal(lookupAirport('KAVX'), null);
    assert.equal(lookupAirport('ZZZZ'), null);
    assert.equal(lookupAirport(''), null);
    assert.equal(lookupAirport('   '), null);
    const missing = resolveAirport('ZZZZ');
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.kind, 'not_found');
  });

  it('round-trips primaryAirportCode back to the exact airport for every dataset row', () => {
    for (const a of AIRPORTS) {
      const code = primaryAirportCode(a);
      const res = resolveAirport(code);
      assert.equal(res.ok, true, `expected primary code ${code} for ${a.codes.ident} to resolve`);
      if (res.ok) {
        assert.equal(
          res.airport.codes.ident,
          a.codes.ident,
          `primary code ${code} resolved to ${res.airport.codes.ident} instead of ${a.codes.ident}`,
        );
      }
    }
    const bahregan = lookupAirport('OI20');
    assert.ok(bahregan);
    assert.equal(primaryAirportCode(bahregan), 'OI20');
    const bastak = lookupAirport('OIBH');
    assert.ok(bastak);
    assert.equal(primaryAirportCode(bastak), 'OIBH');
  });

  it('resolves IATA and FAA codes without interference from foreign local codes', () => {
    for (const [code, expectedIcao] of [
      ['BWI', 'KBWI'],
      ['BDR', 'KBDR'],
      ['SJU', 'TJSJ'],
      ['SIN', 'WSSS'],
      ['FCO', 'LIRF'],
      ['PSP', 'KPSP'],
      ['SAN', 'KSAN'],
    ] as const) {
      const hit = lookupAirport(code);
      assert.ok(hit, `expected ${code} to resolve`);
      assert.equal(hit.codes.icao, expectedIcao);
    }
  });
});
