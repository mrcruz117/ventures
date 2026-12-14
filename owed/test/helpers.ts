import { airport } from '../src/data/airports.ts';
import { airlineByCode } from '../src/data/airlines.ts';
import type { Airline, Claim } from '../src/rules/types.ts';

export type Spec = Omit<Claim, 'origin' | 'destination' | 'stops' | 'airline' | 'date' | 'passengers' | 'badLeg'> & {
  route: string;
  airline: string;
  badLeg?: number;
  passengers?: number;
  date?: string;
};

export function claim(s: Spec): Claim {
  const codes = s.route.split('-');
  const pts = codes.map(airport);
  const origin = pts[0];
  const destination = pts[pts.length - 1];
  if (!origin || !destination) throw new Error('bad route');
  const airline: Airline =
    airlineByCode(s.airline) ?? { code: '', name: 'Other airline', zone: s.airline as Airline['zone'], slug: 'other' };
  const { route: _r, airline: _a, badLeg, passengers, date, ...rest } = s;
  return {
    ...rest,
    origin,
    destination,
    stops: pts.slice(1, -1),
    badLeg: badLeg ?? 0,
    airline,
    date: date ?? '2026-11-20',
    passengers: passengers ?? 1
  };
}
