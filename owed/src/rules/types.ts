export type Zone = 'EU' | 'UK' | 'CA' | 'US' | 'X';
export type Regime = 'EU' | 'UK' | 'CA' | 'US';
export type Currency = 'EUR' | 'GBP' | 'CAD' | 'USD';

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  rank: number;
  kw: string;
}

export interface Airline {
  code: string;
  name: string;
  zone: Zone;
  small?: boolean;
  slug: string;
}

export type Disruption = 'delayed' | 'cancelled' | 'bumped';
export type Notice = 'lt7' | '7to13' | '14plus';
export type DelayBand = 'lt1' | '1to2' | '2to3' | '3to4' | '4to6' | '6to9' | '9plus' | 'never';
export type Reason = 'tech' | 'crew' | 'strike' | 'knock' | 'weather' | 'atc' | 'other' | 'passenger' | 'none';
export type Earlier = 0 | 1 | 2 | 3;

export interface Claim {
  origin: Airport;
  destination: Airport;
  stops: Airport[];
  badLeg: number;
  airline: Airline;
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

export type Strength = 'strong' | 'likely' | 'longshot' | 'none';

export interface Citation {
  label: string;
  url?: string;
}

export type PayBy = { kind: 'days'; days: number } | { kind: 'hours'; hours: number } | { kind: 'same-day' };

export interface Verdict {
  regime: Regime;
  currency: Currency;
  strength: Strength;
  perPerson: number;
  total: number;
  halved: boolean;
  refund: boolean;
  refundToo: boolean;
  capOnly: boolean;
  atLeast: boolean;
  contested: boolean;
  distanceKm: number | null;
  why: string[];
  grounds: string[];
  citations: Citation[];
  payBy: PayBy;
  escalateTo: string;
  claimWindow: string | null;
  care: string | null;
}

export interface Leg {
  from: Airport;
  to: Airport;
}
