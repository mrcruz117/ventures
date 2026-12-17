import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AIRPORT_DATASET_SOURCE, AIRPORTS, lookupAirport } from '../src/index.ts';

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

  it('resolves airports by ICAO, IATA, and FAA codes case-insensitively with whitespace', () => {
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

    const farnboroughByIata = lookupAirport('FAB');
    const farnboroughByIcao = lookupAirport('EGLF');
    assert.ok(farnboroughByIcao);
    assert.deepEqual(farnboroughByIata, farnboroughByIcao);

    const dublin = lookupAirport('DUB');
    assert.ok(dublin);
    assert.equal(dublin.codes.icao, 'EIDW');

    const pbi = lookupAirport('PBI');
    const kpbi = lookupAirport('KPBI');
    assert.ok(pbi);
    assert.deepEqual(pbi, kpbi);
    assert.equal(pbi.city, 'West Palm Beach');
  });

  it('flags private-use airports separately from public-use airports', () => {
    const oceanReef = lookupAirport('07FA');
    assert.ok(oceanReef);
    assert.equal(oceanReef.use, 'private');
    assert.equal(oceanReef.codes.faa, '07FA');
    assert.ok(oceanReef.longestRunwayFt >= 3500);

    const ranch = lookupAirport('04TT');
    assert.ok(ranch);
    assert.equal(ranch.use, 'private');

    const hanscom = lookupAirport('KBED');
    assert.ok(hanscom);
    assert.equal(hanscom.use, 'public');
  });

  it('excludes airports without a paved runway >= 3,500 ft and rejects unknown codes', () => {
    assert.equal(lookupAirport('KPAO'), null);
    assert.equal(lookupAirport('KAVX'), null);
    assert.equal(lookupAirport('ZZZZ'), null);
    assert.equal(lookupAirport(''), null);
    assert.equal(lookupAirport('   '), null);
  });

  it('prefers US public airports over colliding foreign local codes', () => {
    const bwi = lookupAirport('BWI');
    assert.ok(bwi);
    assert.equal(bwi.codes.icao, 'KBWI');

    const bdr = lookupAirport('BDR');
    assert.ok(bdr);
    assert.equal(bdr.codes.icao, 'KBDR');
  });
});
