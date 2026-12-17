export type AirportUse = 'public' | 'private';

export type AirportCodeSystem = 'icao' | 'iata' | 'faa';

export type AirportMatchKind = AirportCodeSystem | 'ident' | 'local';

export interface AirportCodes {
  readonly ident: string;
  readonly icao: string | null;
  readonly iata: string | null;
  readonly faa: string | null;
}

export interface Airport {
  readonly codes: AirportCodes;
  readonly name: string;
  readonly city: string;
  readonly country: string;
  readonly lat: number;
  readonly lon: number;
  readonly longestRunwayFt: number;
  readonly elevationFt: number;
  readonly use: AirportUse;
}

export interface AirportCodeMatch {
  readonly airport: Airport;
  readonly matchedBy: readonly AirportMatchKind[];
}

export type AirportLookupResult =
  | {
      readonly ok: true;
      readonly airport: Airport;
      readonly matchedBy: readonly AirportMatchKind[];
    }
  | {
      readonly ok: false;
      readonly kind: 'not_found';
      readonly code: string;
      readonly reason: string;
    }
  | {
      readonly ok: false;
      readonly kind: 'ambiguous';
      readonly code: string;
      readonly matches: readonly AirportCodeMatch[];
      readonly reason: string;
    };

export type AircraftCategory =
  | 'turboprop'
  | 'very_light_jet'
  | 'light_jet'
  | 'midsize_jet'
  | 'super_midsize_jet'
  | 'heavy_jet'
  | 'ultra_long_range';

export interface AircraftType {
  readonly id: string;
  readonly icaoType: string;
  readonly name: string;
  readonly category: AircraftCategory;
  readonly cruiseSpeedKt: number;
  readonly rangeNm: number;
  readonly taxiOutMin: number;
  readonly taxiInMin: number;
  readonly climbDescentAllowanceMin: number;
  readonly minRunwayFt: number;
}

export type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type WindSeason = 'winter' | 'shoulder' | 'summer';

export type DirectionBand = 'northbound' | 'eastbound' | 'southbound' | 'westbound';

export interface WindAllowanceEntry {
  readonly season: WindSeason;
  readonly monthRange: string;
  readonly months: readonly Month[];
  readonly directionBand: DirectionBand;
  readonly bearingRangeDeg: readonly [number, number];
  readonly windComponentKt: number;
  readonly description: string;
}

export interface WindTable {
  readonly source: string;
  readonly entries: readonly WindAllowanceEntry[];
}

export type LegComponentKind =
  | 'taxi_out'
  | 'cruise'
  | 'climb_descent'
  | 'wind'
  | 'taxi_in'
  | 'billing_rounding';

export interface LegComponent {
  readonly kind: LegComponentKind;
  readonly label: string;
  readonly minutes: number;
  readonly reason: string;
}

export interface WindAdjustment {
  readonly season: WindSeason;
  readonly monthRange: string;
  readonly directionBand: DirectionBand;
  readonly windComponentKt: number;
  readonly source: string;
  readonly description: string;
}

export interface LegEstimateInput {
  readonly from: string;
  readonly to: string;
  readonly aircraft: AircraftType;
  readonly month: Month;
  readonly billingIncrementHours?: number;
}

export interface LegEstimate {
  readonly ok: true;
  readonly from: Airport;
  readonly to: Airport;
  readonly aircraft: AircraftType;
  readonly month: Month;
  readonly distanceNm: number;
  readonly bearingDeg: number;
  readonly wind: WindAdjustment;
  readonly effectiveGroundSpeedKt: number;
  readonly flightTimeMin: number;
  readonly flightTimeHours: number;
  readonly rawBlockTimeMin: number;
  readonly rawBlockTimeHours: number;
  readonly blockTimeHours: number;
  readonly blockTimeMin: number;
  readonly billingIncrementHours: number;
  readonly components: readonly LegComponent[];
  readonly warnings: readonly string[];
}

export type LegErrorKind =
  | 'unknown_airport'
  | 'ambiguous_airport'
  | 'same_airport'
  | 'invalid_month'
  | 'invalid_billing_increment'
  | 'invalid_aircraft'
  | 'over_range';

export interface AmbiguousAirportCode {
  readonly code: string;
  readonly matches: readonly AirportCodeMatch[];
}

export interface FuelStopSuggestion {
  readonly airport: Airport;
  readonly leg1DistanceNm: number;
  readonly leg2DistanceNm: number;
  readonly totalDistanceNm: number;
  readonly detourNm: number;
  readonly reason: string;
}

export interface LegError {
  readonly ok: false;
  readonly kind: LegErrorKind;
  readonly reason: string;
  readonly unknownCodes?: readonly string[];
  readonly ambiguousCodes?: readonly AmbiguousAirportCode[];
  readonly fuelStop?: FuelStopSuggestion;
}

export type LegResult = LegEstimate | LegError;
