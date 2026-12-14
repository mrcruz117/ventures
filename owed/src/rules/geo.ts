import type { Airport, Claim, DelayBand, Leg } from './types.ts';

const EU = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH RE GP MQ GF YT MF'.split(' ')
);
const US = new Set(['US', 'PR', 'VI', 'GU', 'MP', 'AS']);

export const inEU = (c: string): boolean => EU.has(c);
export const inUK = (c: string): boolean => c === 'GB';
export const inCA = (c: string): boolean => c === 'CA';
export const inUS = (c: string): boolean => US.has(c);

export function greatCircleKm(a: Pick<Airport, 'lat' | 'lon'>, b: Pick<Airport, 'lat' | 'lon'>): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

export function legsOf(c: Pick<Claim, 'origin' | 'destination' | 'stops'>): Leg[] {
  const pts = [c.origin, ...c.stops, c.destination];
  const out: Leg[] = [];
  for (let i = 1; i < pts.length; i++) {
    const from = pts[i - 1];
    const to = pts[i];
    if (from && to) out.push({ from, to });
  }
  return out;
}

export function badLegOf(c: Claim): Leg {
  const legs = legsOf(c);
  const leg = legs[c.badLeg] ?? legs[0];
  if (!leg) throw new Error('trip has no legs');
  return leg;
}

export interface BandInfo {
  band: DelayBand;
  label: string;
  letter: string;
  lo: number;
  hi: number;
}

export const BANDS: readonly BandInfo[] = [
  { band: 'lt1', label: 'Under 1 hour', letter: 'less than an hour', lo: 0, hi: 1 },
  { band: '1to2', label: '1 to 2 hours', letter: 'more than an hour', lo: 1, hi: 2 },
  { band: '2to3', label: '2 to 3 hours', letter: 'more than 2 hours', lo: 2, hi: 3 },
  { band: '3to4', label: '3 to 4 hours', letter: 'more than 3 hours', lo: 3, hi: 4 },
  { band: '4to6', label: '4 to 6 hours', letter: 'more than 4 hours', lo: 4, hi: 6 },
  { band: '6to9', label: '6 to 9 hours', letter: 'more than 6 hours', lo: 6, hi: 9 },
  { band: '9plus', label: '9 hours or more', letter: '9 hours or more', lo: 9, hi: Infinity },
  { band: 'never', label: 'I never got there', letter: '', lo: Infinity, hi: Infinity }
];

export function band(b: DelayBand | undefined): BandInfo | null {
  return BANDS.find(x => x.band === b) ?? null;
}
