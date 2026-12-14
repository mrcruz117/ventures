import { airlineByCode } from '../data/airlines.ts';
import { airport } from '../data/airports.ts';
import type { Airline, Claim, DelayBand, Disruption, Earlier, Notice, Reason, Zone } from '../rules/types.ts';

export interface WireClaim {
  route: string[];
  badLeg: number;
  airline: { code: string; zone: Zone };
  date: string;
  what: Disruption;
  volunteered?: boolean;
  notice?: Notice;
  arrival?: DelayBand;
  earlierBy?: Earlier;
  reason?: Reason;
  passengers: number;
  fareUsd?: number;
}

const DISRUPTIONS: readonly Disruption[] = ['delayed', 'cancelled', 'bumped'];
const NOTICES: readonly Notice[] = ['lt7', '7to13', '14plus'];
const BANDS: readonly DelayBand[] = ['lt1', '1to2', '2to3', '3to4', '4to6', '6to9', '9plus', 'never'];
const REASONS: readonly Reason[] = ['tech', 'crew', 'strike', 'knock', 'weather', 'atc', 'other', 'passenger', 'none'];
const ZONES: readonly Zone[] = ['EU', 'UK', 'CA', 'US', 'X'];

export function toWire(c: Claim): WireClaim {
  const w: WireClaim = {
    route: [c.origin, ...c.stops, c.destination].map(a => a.code),
    badLeg: c.badLeg,
    airline: { code: c.airline.code, zone: c.airline.zone },
    date: c.date,
    what: c.what,
    passengers: c.passengers
  };
  if (c.volunteered !== undefined) w.volunteered = c.volunteered;
  if (c.notice) w.notice = c.notice;
  if (c.arrival) w.arrival = c.arrival;
  if (c.earlierBy !== undefined) w.earlierBy = c.earlierBy;
  if (c.reason) w.reason = c.reason;
  if (c.fareUsd) w.fareUsd = c.fareUsd;
  return w;
}

function oneOf<T extends string>(v: unknown, list: readonly T[]): T | undefined {
  return typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined;
}

export function fromWire(input: unknown): Claim {
  if (typeof input !== 'object' || input === null) throw new Error('claim missing');
  const w = input as Record<string, unknown>;
  const route = w['route'];
  if (!Array.isArray(route) || route.length < 2 || route.length > 5 || !route.every(x => typeof x === 'string')) throw new Error('bad route');
  const pts = (route as string[]).map(airport);
  const origin = pts[0];
  const destination = pts[pts.length - 1];
  if (!origin || !destination) throw new Error('bad route');
  const al = w['airline'] as { code?: unknown; zone?: unknown } | undefined;
  const code = typeof al?.code === 'string' ? al.code : '';
  const known = code ? airlineByCode(code) : undefined;
  const zone = oneOf(al?.zone, ZONES) ?? 'X';
  const airline: Airline = known ?? { code: '', name: '', zone, slug: 'other' };
  const what = oneOf(w['what'], DISRUPTIONS);
  if (!what) throw new Error('bad disruption');
  const date = typeof w['date'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w['date']) ? w['date'] : null;
  if (!date) throw new Error('bad date');
  const passengers = Number(w['passengers']);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 9) throw new Error('bad passengers');
  const badLeg = Number(w['badLeg']);
  if (!Number.isInteger(badLeg) || badLeg < 0 || badLeg >= pts.length - 1) throw new Error('bad leg');
  const c: Claim = { origin, destination, stops: pts.slice(1, -1), badLeg, airline, date, what, passengers };
  if (typeof w['volunteered'] === 'boolean') c.volunteered = w['volunteered'];
  const notice = oneOf(w['notice'], NOTICES);
  if (notice) c.notice = notice;
  const arrival = oneOf(w['arrival'], BANDS);
  if (arrival) c.arrival = arrival;
  const e = Number(w['earlierBy']);
  if (e === 0 || e === 1 || e === 2 || e === 3) c.earlierBy = e;
  const reason = oneOf(w['reason'], REASONS);
  if (reason) c.reason = reason;
  const fare = Number(w['fareUsd']);
  if (Number.isFinite(fare) && fare > 0 && fare < 100000) c.fareUsd = fare;
  return c;
}
