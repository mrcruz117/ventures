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

    const sdlByFaa = lookupAirport('SDL');
    const sdlByIata = lookupAirport('SCF');
    const sdlByIcao = lookupAirport('KSDL');
    assert.ok(sdlByIcao);
    assert.deepEqual(sdlByFaa, sdlByIcao);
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

    const duboisByFaa = lookupAirport('DUB');
    assert.ok(duboisByFaa);
    assert.equal(duboisByFaa.codes.icao, 'KDUB');

    const pbi = lookupAirport('PBI');
    const kpbi = lookupAirport('KPBI');
    assert.ok(pbi);
    assert.deepEqual(pbi, kpbi);
    assert.equal(pbi.city, 'West Palm Beach');
  });

  it('resolves every US airport by its FAA code ahead of colliding foreign IATA codes', () => {
    const sdl = lookupAirport('SDL');
    assert.ok(sdl);
    assert.equal(sdl.codes.icao, 'KSDL');

    const hnd = lookupAirport('HND');
    assert.ok(hnd);
    assert.equal(hnd.codes.icao, 'KHND');

    const trk = lookupAirport('TRK');
    assert.ok(trk);
    assert.equal(trk.codes.icao, 'KTRK');

    let checked = 0;
    for (const a of AIRPORTS) {
      if (a.country === 'US' && a.codes.faa) {
        checked++;
        const resolved = lookupAirport(a.codes.faa);
        assert.equal(
          resolved?.codes.ident,
          a.codes.ident,
          `FAA code ${a.codes.faa} resolved to ${resolved?.codes.ident} instead of ${a.codes.ident}`,
        );
      }
    }
    assert.ok(checked > 3000);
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
