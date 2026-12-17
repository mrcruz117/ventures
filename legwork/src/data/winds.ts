import type { DirectionBand, Month, WindAllowanceEntry, WindSeason, WindTable } from '../types.ts';

const WINTER_MONTHS: readonly Month[] = [11, 12, 1, 2, 3];
const SHOULDER_MONTHS: readonly Month[] = [4, 5, 9, 10];
const SUMMER_MONTHS: readonly Month[] = [6, 7, 8];

export const SEASONAL_WIND_TABLE: WindTable = {
  source:
    'NOAA/NCEP Reanalysis 250 hPa mid-latitude climatology & NBAA seasonal winds-aloft planning reference (FL300-FL410)',
  entries: [
    {
      season: 'winter',
      monthRange: 'Nov-Mar',
      months: WINTER_MONTHS,
      directionBand: 'westbound',
      bearingRangeDeg: [225, 315],
      windComponentKt: -45,
      description: 'Winter westbound headwind into strong mid-latitude jet stream',
    },
    {
      season: 'winter',
      monthRange: 'Nov-Mar',
      months: WINTER_MONTHS,
      directionBand: 'eastbound',
      bearingRangeDeg: [45, 135],
      windComponentKt: 35,
      description: 'Winter eastbound tailwind with conservative dispatch credit',
    },
    {
      season: 'winter',
      monthRange: 'Nov-Mar',
      months: WINTER_MONTHS,
      directionBand: 'northbound',
      bearingRangeDeg: [315, 45],
      windComponentKt: -5,
      description: 'Winter northbound crosswind crab allowance',
    },
    {
      season: 'winter',
      monthRange: 'Nov-Mar',
      months: WINTER_MONTHS,
      directionBand: 'southbound',
      bearingRangeDeg: [135, 225],
      windComponentKt: -5,
      description: 'Winter southbound crosswind crab allowance',
    },
    {
      season: 'shoulder',
      monthRange: 'Apr-May, Sep-Oct',
      months: SHOULDER_MONTHS,
      directionBand: 'westbound',
      bearingRangeDeg: [225, 315],
      windComponentKt: -25,
      description: 'Shoulder-season westbound headwind',
    },
    {
      season: 'shoulder',
      monthRange: 'Apr-May, Sep-Oct',
      months: SHOULDER_MONTHS,
      directionBand: 'eastbound',
      bearingRangeDeg: [45, 135],
      windComponentKt: 20,
      description: 'Shoulder-season eastbound tailwind',
    },
    {
      season: 'shoulder',
      monthRange: 'Apr-May, Sep-Oct',
      months: SHOULDER_MONTHS,
      directionBand: 'northbound',
      bearingRangeDeg: [315, 45],
      windComponentKt: 0,
      description: 'Shoulder-season northbound neutral wind',
    },
    {
      season: 'shoulder',
      monthRange: 'Apr-May, Sep-Oct',
      months: SHOULDER_MONTHS,
      directionBand: 'southbound',
      bearingRangeDeg: [135, 225],
      windComponentKt: 0,
      description: 'Shoulder-season southbound neutral wind',
    },
    {
      season: 'summer',
      monthRange: 'Jun-Aug',
      months: SUMMER_MONTHS,
      directionBand: 'westbound',
      bearingRangeDeg: [225, 315],
      windComponentKt: -15,
      description: 'Summer westbound light headwind',
    },
    {
      season: 'summer',
      monthRange: 'Jun-Aug',
      months: SUMMER_MONTHS,
      directionBand: 'eastbound',
      bearingRangeDeg: [45, 135],
      windComponentKt: 10,
      description: 'Summer eastbound light tailwind',
    },
    {
      season: 'summer',
      monthRange: 'Jun-Aug',
      months: SUMMER_MONTHS,
      directionBand: 'northbound',
      bearingRangeDeg: [315, 45],
      windComponentKt: 0,
      description: 'Summer northbound neutral wind',
    },
    {
      season: 'summer',
      monthRange: 'Jun-Aug',
      months: SUMMER_MONTHS,
      directionBand: 'southbound',
      bearingRangeDeg: [135, 225],
      windComponentKt: 0,
      description: 'Summer southbound neutral wind',
    },
  ],
};

export function directionBandForBearing(bearingDeg: number): DirectionBand {
  const b = ((bearingDeg % 360) + 360) % 360;
  if (b >= 45 && b < 135) return 'eastbound';
  if (b >= 135 && b < 225) return 'southbound';
  if (b >= 225 && b < 315) return 'westbound';
  return 'northbound';
}

export function seasonForMonth(month: Month): WindSeason {
  if (WINTER_MONTHS.includes(month)) return 'winter';
  if (SUMMER_MONTHS.includes(month)) return 'summer';
  return 'shoulder';
}

const bySeasonAndBand = new Map<string, WindAllowanceEntry>(
  SEASONAL_WIND_TABLE.entries.map(e => [`${e.season}:${e.directionBand}`, e]),
);

export function lookupSeasonalWind(bearingDeg: number, month: Month): WindAllowanceEntry {
  const season = seasonForMonth(month);
  const band = directionBandForBearing(bearingDeg);
  const entry = bySeasonAndBand.get(`${season}:${band}`);
  if (!entry) throw new Error(`Missing seasonal wind entry for ${season}:${band}`);
  return entry;
}
