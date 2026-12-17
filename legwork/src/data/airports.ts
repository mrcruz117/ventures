import type {
  Airport,
  AirportCodeMatch,
  AirportCodeSystem,
  AirportLookupResult,
} from '../types.ts';
import raw from './airports.json' with { type: 'json' };

type CompactAirportRow = readonly [
  ident: string,
  icao: string,
  iata: string,
  faa: string,
  name: string,
  city: string,
  country: string,
  lat: number,
  lon: number,
  longestRunwayFt: number,
  elevationFt: number,
  publicUse: 0 | 1,
];

const FAA_JURISDICTION_COUNTRIES = new Set(['US', 'PR', 'VI', 'GU', 'MP', 'AS', 'UM']);

export const AIRPORT_DATASET_SOURCE =
  'OurAirports public-domain dataset (airports.csv + runways.csv) with FAA ADDS US_Airport public-domain use/military flags, trimmed to open land airports with a paved runway >= 3,500 ft.';

const rawRows = raw as unknown as readonly CompactAirportRow[];

export const AIRPORTS: readonly Airport[] = rawRows.map(
  ([ident, icao, iata, faa, name, city, country, lat, lon, longestRunwayFt, elevationFt, publicUse]) => ({
    codes: {
      ident,
      icao: icao || null,
      iata: iata || null,
      faa: FAA_JURISDICTION_COUNTRIES.has(country) ? faa || null : null,
    },
    name,
    city,
    country,
    lat,
    lon,
    longestRunwayFt,
    elevationFt,
    use: publicUse === 1 ? 'public' : 'private',
  }),
);

const byIcao = new Map<string, Airport>();
const byIata = new Map<string, Airport>();
const byFaa = new Map<string, Airport>();
const byIdent = new Map<string, Airport>();
const byLegacyUsShortCode = new Map<string, Airport>();
const byOtherLocal = new Map<string, Airport[]>();

function registerFirst(map: Map<string, Airport>, code: string | null, airport: Airport): void {
  if (code && !map.has(code)) map.set(code, airport);
}

for (const a of AIRPORTS) {
  if (a.codes.icao && a.codes.ident === a.codes.icao) registerFirst(byIcao, a.codes.icao, a);
}
for (let i = 0; i < AIRPORTS.length; i++) {
  const a = AIRPORTS[i]!;
  const rawLocal = rawRows[i]![3];
  registerFirst(byIcao, a.codes.icao, a);
  registerFirst(byIata, a.codes.iata, a);
  registerFirst(byFaa, a.codes.faa, a);
  registerFirst(byIdent, a.codes.ident, a);
  if (
    a.country === 'US' &&
    /^K[A-Z]{3}$/.test(a.codes.ident) &&
    a.codes.ident !== a.codes.icao
  ) {
    registerFirst(byLegacyUsShortCode, a.codes.ident.slice(1), a);
  }
  if (!FAA_JURISDICTION_COUNTRIES.has(a.country) && rawLocal) {
    const existing = byOtherLocal.get(rawLocal);
    if (existing) {
      if (!existing.some(e => e.codes.ident === a.codes.ident)) existing.push(a);
    } else {
      byOtherLocal.set(rawLocal, [a]);
    }
  }
}

export function primaryAirportCode(airport: Airport): string {
  if (airport.codes.icao && byIcao.get(airport.codes.icao)?.codes.ident === airport.codes.ident) {
    return airport.codes.icao;
  }
  return airport.codes.ident;
}

function formatMatchSummary(code: string, match: AirportCodeMatch): string {
  const id = primaryAirportCode(match.airport);
  const systems = match.matchedBy.map(m => m.toUpperCase()).join('/');
  return `${id} (${match.airport.name}, ${match.airport.city}, ${match.airport.country}; ${systems} ${code})`;
}

function formatAmbiguousReason(code: string, matches: readonly AirportCodeMatch[]): string {
  const summaries = matches.map(m => formatMatchSummary(code, m)).join(' and ');
  const identifiers = matches.map(m => primaryAirportCode(m.airport)).join(' or ');
  return `Ambiguous airport code "${code}": matches ${summaries}. Specify an unambiguous airport identifier (${identifiers}).`;
}

function formatUnknownReason(code: string, system?: AirportCodeSystem): string {
  if (system) {
    return `Unknown ${system.toUpperCase()} airport code: ${code}. Use a valid ${system.toUpperCase()} code for an open airport with a paved runway of at least 3,500 ft.`;
  }
  return `Unknown airport code: ${code}. Use a valid ICAO, IATA, or FAA code for an open airport with a paved runway of at least 3,500 ft.`;
}

export function resolveAirport(code: string, system?: AirportCodeSystem): AirportLookupResult {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return {
      ok: false,
      kind: 'not_found',
      code: '(empty)',
      reason: formatUnknownReason('(empty)', system),
    };
  }

  if (system !== undefined) {
    const map = system === 'icao' ? byIcao : system === 'iata' ? byIata : byFaa;
    const hit = map.get(normalized);
    if (hit) return { ok: true, airport: hit, matchedBy: [system] };
    return {
      ok: false,
      kind: 'not_found',
      code: normalized,
      reason: formatUnknownReason(normalized, system),
    };
  }

  const icaoHit = byIcao.get(normalized);
  if (icaoHit) return { ok: true, airport: icaoHit, matchedBy: ['icao'] };

  const iataHit = byIata.get(normalized);
  const faaHit = byFaa.get(normalized);
  if (iataHit && faaHit) {
    if (iataHit.codes.ident === faaHit.codes.ident) {
      return { ok: true, airport: iataHit, matchedBy: ['iata', 'faa'] };
    }
    const matches: readonly AirportCodeMatch[] = [
      { airport: iataHit, matchedBy: ['iata'] },
      { airport: faaHit, matchedBy: ['faa'] },
    ];
    return {
      ok: false,
      kind: 'ambiguous',
      code: normalized,
      matches,
      reason: formatAmbiguousReason(normalized, matches),
    };
  }
  if (iataHit) return { ok: true, airport: iataHit, matchedBy: ['iata'] };
  if (faaHit) return { ok: true, airport: faaHit, matchedBy: ['faa'] };

  const identHit = byIdent.get(normalized);
  if (identHit) return { ok: true, airport: identHit, matchedBy: ['ident'] };

  const legacyHit = byLegacyUsShortCode.get(normalized);
  if (legacyHit) return { ok: true, airport: legacyHit, matchedBy: ['ident'] };

  const otherLocalHits = byOtherLocal.get(normalized);
  if (otherLocalHits && otherLocalHits.length === 1 && otherLocalHits[0]) {
    return { ok: true, airport: otherLocalHits[0], matchedBy: ['local'] };
  }
  if (otherLocalHits && otherLocalHits.length > 1) {
    const matches: readonly AirportCodeMatch[] = otherLocalHits.map(airport => ({
      airport,
      matchedBy: ['local'],
    }));
    return {
      ok: false,
      kind: 'ambiguous',
      code: normalized,
      matches,
      reason: formatAmbiguousReason(normalized, matches),
    };
  }

  return {
    ok: false,
    kind: 'not_found',
    code: normalized,
    reason: formatUnknownReason(normalized),
  };
}

export function lookupAirport(code: string, system?: AirportCodeSystem): Airport | null {
  const result = resolveAirport(code, system);
  return result.ok ? result.airport : null;
}

export function lookupAirports(code: string, system?: AirportCodeSystem): readonly Airport[] {
  const result = resolveAirport(code, system);
  if (result.ok) return [result.airport];
  if (result.kind === 'ambiguous') return result.matches.map(m => m.airport);
  return [];
}
