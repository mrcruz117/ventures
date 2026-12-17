import type { Airport } from '../types.ts';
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

export const AIRPORT_DATASET_SOURCE =
  'OurAirports public-domain dataset (airports.csv + runways.csv) with FAA ADDS US_Airport public-domain use/military flags, trimmed to open land airports with a paved runway >= 3,500 ft.';

export const AIRPORTS: readonly Airport[] = (raw as unknown as readonly CompactAirportRow[]).map(
  ([ident, icao, iata, faa, name, city, country, lat, lon, longestRunwayFt, elevationFt, publicUse]) => ({
    codes: {
      ident,
      icao: icao || null,
      iata: iata || null,
      faa: faa || null,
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

const byCode = new Map<string, Airport>();

function register(code: string | null, airport: Airport): void {
  if (code && !byCode.has(code)) byCode.set(code, airport);
}

for (const a of AIRPORTS) {
  if (a.codes.icao && a.codes.ident === a.codes.icao) register(a.codes.icao, a);
}
for (const a of AIRPORTS) register(a.codes.icao, a);
for (const a of AIRPORTS) {
  if (a.country === 'US' && a.use === 'public') register(a.codes.faa, a);
}
for (const a of AIRPORTS) {
  if (a.country === 'US') register(a.codes.faa, a);
}
for (const a of AIRPORTS) register(a.codes.ident, a);
for (const a of AIRPORTS) register(a.codes.iata, a);
for (const a of AIRPORTS) {
  if (a.country !== 'US') register(a.codes.faa, a);
}
for (const a of AIRPORTS) {
  if (
    a.country === 'US' &&
    /^K[A-Z]{3}$/.test(a.codes.ident) &&
    a.codes.ident !== a.codes.icao
  ) {
    register(a.codes.ident.slice(1), a);
  }
}

export function lookupAirport(code: string): Airport | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  return byCode.get(normalized) ?? null;
}
