import { AIRPORTS, resolveAirport } from './data/airports.ts';
import { SEASONAL_WIND_TABLE, lookupSeasonalWind } from './data/winds.ts';
import { greatCircleDistanceNm, midpointBearingDeg, sphericalDistanceNm } from './geo.ts';
import type {
  AircraftType,
  Airport,
  AmbiguousAirportCode,
  FuelStopSuggestion,
  LegComponent,
  LegEstimateInput,
  LegResult,
  Month,
  WindAllowanceEntry,
} from './types.ts';

export const DEFAULT_BILLING_INCREMENT_HOURS = 0.1;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundToIncrement(hours: number, increment: number): number {
  const steps = Math.max(1, Math.round(hours / increment));
  return Number((steps * increment).toFixed(6));
}

function airportCodeLabel(airport: Airport): string {
  return airport.codes.icao ?? airport.codes.ident;
}

function formatNm(nm: number): string {
  return nm.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function effectiveAirDistanceNm(
  distanceNm: number,
  cruiseSpeedKt: number,
  windComponentKt: number,
): number {
  if (windComponentKt >= 0) return distanceNm;
  const groundSpeedKt = cruiseSpeedKt + windComponentKt;
  return distanceNm * (cruiseSpeedKt / groundSpeedKt);
}

function isValidMonth(month: number): month is Month {
  return Number.isInteger(month) && month >= 1 && month <= 12;
}

function validateAircraft(aircraft: AircraftType): string | null {
  if (!Number.isFinite(aircraft.cruiseSpeedKt) || aircraft.cruiseSpeedKt <= 0) {
    return `Invalid aircraft planning cruise speed for ${aircraft.name}: must be greater than 0 kt.`;
  }
  if (!Number.isFinite(aircraft.rangeNm) || aircraft.rangeNm <= 0) {
    return `Invalid aircraft planning range for ${aircraft.name}: must be greater than 0 nm.`;
  }
  if (
    !Number.isFinite(aircraft.taxiOutMin) ||
    aircraft.taxiOutMin < 0 ||
    !Number.isFinite(aircraft.taxiInMin) ||
    aircraft.taxiInMin < 0 ||
    !Number.isFinite(aircraft.climbDescentAllowanceMin) ||
    aircraft.climbDescentAllowanceMin < 0 ||
    !Number.isFinite(aircraft.minRunwayFt) ||
    aircraft.minRunwayFt < 0
  ) {
    return `Invalid non-negative aircraft allowance values for ${aircraft.name}.`;
  }
  return null;
}

function findFuelStopPass(
  from: Airport,
  to: Airport,
  aircraft: AircraftType,
  month: Month,
  directDistanceNm: number,
  minRunwayFt: number,
): FuelStopSuggestion | null {
  const maxDetourNm = Math.max(300, directDistanceNm * 0.25);
  const prefilterRangeNm = aircraft.rangeNm * 1.03;

  let best: {
    airport: Airport;
    leg1: number;
    leg2: number;
    detour: number;
    score: number;
  } | null = null;

  for (const candidate of AIRPORTS) {
    if (candidate.use !== 'public') continue;
    if (!candidate.codes.icao) continue;
    if (candidate.longestRunwayFt < minRunwayFt) continue;
    if (
      candidate.codes.ident === from.codes.ident ||
      candidate.codes.ident === to.codes.ident
    ) {
      continue;
    }

    const s1 = sphericalDistanceNm(from, candidate);
    if (s1 < 50 || s1 > prefilterRangeNm) continue;
    const s2 = sphericalDistanceNm(candidate, to);
    if (s2 < 50 || s2 > prefilterRangeNm) continue;
    if (s1 + s2 - directDistanceNm > maxDetourNm) continue;

    const leg1 = greatCircleDistanceNm(from, candidate);
    const leg2 = greatCircleDistanceNm(candidate, to);
    const wind1 = lookupSeasonalWind(midpointBearingDeg(from, candidate), month);
    const wind2 = lookupSeasonalWind(midpointBearingDeg(candidate, to), month);
    const gs1 = aircraft.cruiseSpeedKt + wind1.windComponentKt;
    const gs2 = aircraft.cruiseSpeedKt + wind2.windComponentKt;
    if (gs1 <= 0 || gs2 <= 0) continue;

    const air1 = effectiveAirDistanceNm(leg1, aircraft.cruiseSpeedKt, wind1.windComponentKt);
    const air2 = effectiveAirDistanceNm(leg2, aircraft.cruiseSpeedKt, wind2.windComponentKt);
    if (air1 > aircraft.rangeNm || air2 > aircraft.rangeNm) continue;

    const detour = Math.max(0, leg1 + leg2 - directDistanceNm);
    const imbalance = Math.abs(leg1 - leg2);
    const runwayBonus =
      candidate.longestRunwayFt >= 7000 ? 15 : candidate.longestRunwayFt >= 6000 ? 8 : 0;
    const tightMarginPenalty =
      air1 > aircraft.rangeNm * 0.9 || air2 > aircraft.rangeNm * 0.9 ? 40 : 0;
    const score = detour + 0.04 * imbalance + tightMarginPenalty - runwayBonus;

    if (!best || score < best.score) {
      best = { airport: candidate, leg1, leg2, detour, score };
    }
  }

  if (!best) return null;

  const leg1DistanceNm = round1(best.leg1);
  const leg2DistanceNm = round1(best.leg2);
  const totalDistanceNm = round1(best.leg1 + best.leg2);
  const detourNm = round1(best.detour);
  const code = airportCodeLabel(best.airport);

  return {
    airport: best.airport,
    leg1DistanceNm,
    leg2DistanceNm,
    totalDistanceNm,
    detourNm,
    reason: `Public airport ${code} (${best.airport.name}, ${best.airport.city}; ${best.airport.longestRunwayFt.toLocaleString('en-US')} ft paved runway) splits the route into ${formatNm(leg1DistanceNm)} nm + ${formatNm(leg2DistanceNm)} nm (${formatNm(detourNm)} nm detour), keeping both legs within the ${aircraft.name} ${aircraft.rangeNm.toLocaleString('en-US')} nm planning range.`,
  };
}

function suggestFuelStop(
  from: Airport,
  to: Airport,
  aircraft: AircraftType,
  month: Month,
  directDistanceNm: number,
): FuelStopSuggestion | null {
  const preferredRunway = Math.max(aircraft.minRunwayFt, 5000);
  return (
    findFuelStopPass(from, to, aircraft, month, directDistanceNm, preferredRunway) ??
    findFuelStopPass(from, to, aircraft, month, directDistanceNm, aircraft.minRunwayFt)
  );
}

function describeWindReason(
  wind: WindAllowanceEntry,
  cruiseSpeedKt: number,
  groundSpeedKt: number,
): string {
  const seasonName = wind.season.charAt(0).toUpperCase() + wind.season.slice(1);
  const seasonLabel = `${seasonName} (${wind.monthRange})`;
  if (wind.windComponentKt < 0) {
    return `${seasonLabel} ${wind.directionBand} headwind of ${Math.abs(wind.windComponentKt)} kt reduces planning groundspeed from ${cruiseSpeedKt} kt to ${groundSpeedKt} kt (${SEASONAL_WIND_TABLE.source}).`;
  }
  if (wind.windComponentKt > 0) {
    return `${seasonLabel} ${wind.directionBand} tailwind of ${wind.windComponentKt} kt increases planning groundspeed from ${cruiseSpeedKt} kt to ${groundSpeedKt} kt (${SEASONAL_WIND_TABLE.source}).`;
  }
  return `${seasonLabel} ${wind.directionBand} seasonal wind is neutral (0 kt; ${SEASONAL_WIND_TABLE.source}).`;
}

export function estimateLeg(input: LegEstimateInput): LegResult {
  const { from, to, aircraft, month } = input;
  const billingIncrementHours = input.billingIncrementHours ?? DEFAULT_BILLING_INCREMENT_HOURS;

  if (!isValidMonth(month)) {
    return {
      ok: false,
      kind: 'invalid_month',
      reason: `Invalid month "${String(month)}": expected an integer from 1 (January) through 12 (December).`,
    };
  }

  if (!Number.isFinite(billingIncrementHours) || billingIncrementHours <= 0 || billingIncrementHours > 1) {
    return {
      ok: false,
      kind: 'invalid_billing_increment',
      reason: `Invalid billing increment "${String(billingIncrementHours)}": expected a number greater than 0 and at most 1 hour (default ${DEFAULT_BILLING_INCREMENT_HOURS} h).`,
    };
  }

  const aircraftError = validateAircraft(aircraft);
  if (aircraftError) {
    return {
      ok: false,
      kind: 'invalid_aircraft',
      reason: aircraftError,
    };
  }

  const fromResult = resolveAirport(from);
  const toResult = resolveAirport(to);
  const unknownCodes: string[] = [];
  if (!fromResult.ok && fromResult.kind === 'not_found') unknownCodes.push(fromResult.code);
  if (!toResult.ok && toResult.kind === 'not_found') unknownCodes.push(toResult.code);

  if (unknownCodes.length > 0) {
    const label = unknownCodes.length === 1 ? 'Unknown airport code' : 'Unknown airport codes';
    return {
      ok: false,
      kind: 'unknown_airport',
      reason: `${label}: ${unknownCodes.join(', ')}. Use a valid ICAO, IATA, or FAA code for an open airport with a paved runway of at least 3,500 ft.`,
      unknownCodes,
    };
  }

  const ambiguousCodes: AmbiguousAirportCode[] = [];
  const ambiguousReasons: string[] = [];
  if (!fromResult.ok && fromResult.kind === 'ambiguous') {
    ambiguousCodes.push({ code: fromResult.code, matches: fromResult.matches });
    ambiguousReasons.push(fromResult.reason);
  }
  if (!toResult.ok && toResult.kind === 'ambiguous') {
    if (!ambiguousCodes.some(c => c.code === toResult.code)) {
      ambiguousCodes.push({ code: toResult.code, matches: toResult.matches });
      ambiguousReasons.push(toResult.reason);
    }
  }

  if (ambiguousCodes.length > 0 || !fromResult.ok || !toResult.ok) {
    return {
      ok: false,
      kind: 'ambiguous_airport',
      reason: ambiguousReasons.join(' '),
      ambiguousCodes,
    };
  }

  const fromAirport = fromResult.airport;
  const toAirport = toResult.airport;

  if (fromAirport.codes.ident === toAirport.codes.ident) {
    const code = airportCodeLabel(fromAirport);
    return {
      ok: false,
      kind: 'same_airport',
      reason: `Origin and destination are the same airport: ${code} (${fromAirport.name}). Enter two different airports.`,
    };
  }

  const rawDistanceNm = greatCircleDistanceNm(fromAirport, toAirport);
  const rawBearingDeg = midpointBearingDeg(fromAirport, toAirport);
  const bearingDeg = round1(rawBearingDeg) % 360;
  const windEntry = lookupSeasonalWind(rawBearingDeg, month);
  const effectiveGroundSpeedKt = aircraft.cruiseSpeedKt + windEntry.windComponentKt;

  if (effectiveGroundSpeedKt <= 0) {
    return {
      ok: false,
      kind: 'invalid_aircraft',
      reason: `${aircraft.name} cruise speed (${aircraft.cruiseSpeedKt} kt) cannot overcome the ${Math.abs(windEntry.windComponentKt)} kt ${windEntry.season} ${windEntry.directionBand} headwind.`,
    };
  }

  const airDistanceNm = effectiveAirDistanceNm(
    rawDistanceNm,
    aircraft.cruiseSpeedKt,
    windEntry.windComponentKt,
  );

  if (airDistanceNm > aircraft.rangeNm) {
    const fromCode = airportCodeLabel(fromAirport);
    const toCode = airportCodeLabel(toAirport);
    const fuelStop = suggestFuelStop(fromAirport, toAirport, aircraft, month, rawDistanceNm);
    const rangeClause =
      rawDistanceNm > aircraft.rangeNm
        ? `${fromCode} to ${toCode} is ${formatNm(rawDistanceNm)} nm, which exceeds the ${aircraft.name} planning range of ${aircraft.rangeNm.toLocaleString('en-US')} nm.`
        : `${fromCode} to ${toCode} is ${formatNm(rawDistanceNm)} nm (${formatNm(airDistanceNm)} nm equivalent air distance against a ${Math.abs(windEntry.windComponentKt)} kt ${windEntry.season} ${windEntry.directionBand} headwind), which exceeds the ${aircraft.name} planning range of ${aircraft.rangeNm.toLocaleString('en-US')} nm.`;

    const stopClause = fuelStop
      ? ` Suggested fuel stop: ${airportCodeLabel(fuelStop.airport)} (${fuelStop.airport.name}, ${fuelStop.airport.city}) — ${formatNm(fuelStop.leg1DistanceNm)} nm + ${formatNm(fuelStop.leg2DistanceNm)} nm (${formatNm(fuelStop.detourNm)} nm detour).`
      : ` No single en-route public fuel stop keeps both sub-legs within the ${aircraft.rangeNm.toLocaleString('en-US')} nm planning range; plan multiple stops or a longer-range aircraft.`;

    return fuelStop
      ? { ok: false, kind: 'over_range', reason: `${rangeClause}${stopClause}`, fuelStop }
      : { ok: false, kind: 'over_range', reason: `${rangeClause}${stopClause}` };
  }

  const distanceNm = round1(rawDistanceNm);
  const stillAirCruiseMin = (rawDistanceNm / aircraft.cruiseSpeedKt) * 60;
  const windCruiseMin = (rawDistanceNm / effectiveGroundSpeedKt) * 60;
  const windAllowanceMin = windCruiseMin - stillAirCruiseMin;

  const flightTimeExactMin = stillAirCruiseMin + aircraft.climbDescentAllowanceMin + windAllowanceMin;
  const rawBlockTimeExactMin = aircraft.taxiOutMin + flightTimeExactMin + aircraft.taxiInMin;
  const rawBlockTimeExactHours = rawBlockTimeExactMin / 60;

  const blockTimeHours = roundToIncrement(rawBlockTimeExactHours, billingIncrementHours);
  const blockTimeMin = round1(blockTimeHours * 60);
  const flightTimeMin = round1(flightTimeExactMin);
  const flightTimeHours = round2(flightTimeExactMin / 60);
  const rawBlockTimeMin = round1(rawBlockTimeExactMin);
  const rawBlockTimeHours = round2(rawBlockTimeExactHours);
  const roundingDeltaMin = round1(blockTimeMin - rawBlockTimeMin);

  const components: LegComponent[] = [
    {
      kind: 'taxi_out',
      label: 'Taxi-out',
      minutes: aircraft.taxiOutMin,
      reason: `Per-type taxi-out allowance for ${aircraft.name} (${aircraft.taxiOutMin} min).`,
    },
    {
      kind: 'cruise',
      label: 'Still-air cruise',
      minutes: round1(stillAirCruiseMin),
      reason: `${formatNm(distanceNm)} nm great-circle distance at ${aircraft.cruiseSpeedKt} kt ${aircraft.name} planning cruise speed.`,
    },
    {
      kind: 'climb_descent',
      label: 'Climb & descent allowance',
      minutes: aircraft.climbDescentAllowanceMin,
      reason: `Per-type climb and descent speed-loss allowance for ${aircraft.name} (${aircraft.climbDescentAllowanceMin} min).`,
    },
    {
      kind: 'wind',
      label: 'Seasonal wind allowance',
      minutes: round1(windAllowanceMin),
      reason: describeWindReason(windEntry, aircraft.cruiseSpeedKt, effectiveGroundSpeedKt),
    },
    {
      kind: 'taxi_in',
      label: 'Taxi-in',
      minutes: aircraft.taxiInMin,
      reason: `Per-type taxi-in allowance for ${aircraft.name} (${aircraft.taxiInMin} min).`,
    },
    {
      kind: 'billing_rounding',
      label: 'Billing increment rounding',
      minutes: roundingDeltaMin,
      reason: `Rounded ${rawBlockTimeHours.toFixed(2)} h (${rawBlockTimeMin.toFixed(1)} min) raw block time to the operator's ${billingIncrementHours} h billing increment (${blockTimeHours} h / ${blockTimeMin.toFixed(1)} min).`,
    },
  ];

  const warnings: string[] = [];
  if (fromAirport.use === 'private') {
    warnings.push(
      `${airportCodeLabel(fromAirport)} (${fromAirport.name}) is flagged as a private-use airport; prior permission required (PPR).`,
    );
  }
  if (toAirport.use === 'private') {
    warnings.push(
      `${airportCodeLabel(toAirport)} (${toAirport.name}) is flagged as a private-use airport; prior permission required (PPR).`,
    );
  }
  if (fromAirport.longestRunwayFt < aircraft.minRunwayFt) {
    warnings.push(
      `${airportCodeLabel(fromAirport)} longest paved runway (${fromAirport.longestRunwayFt.toLocaleString('en-US')} ft) is below the ${aircraft.name} planning minimum (${aircraft.minRunwayFt.toLocaleString('en-US')} ft); verify runway performance.`,
    );
  }
  if (toAirport.longestRunwayFt < aircraft.minRunwayFt) {
    warnings.push(
      `${airportCodeLabel(toAirport)} longest paved runway (${toAirport.longestRunwayFt.toLocaleString('en-US')} ft) is below the ${aircraft.name} planning minimum (${aircraft.minRunwayFt.toLocaleString('en-US')} ft); verify runway performance.`,
    );
  }
  if (airDistanceNm >= aircraft.rangeNm * 0.85) {
    const pct = Math.round((airDistanceNm / aircraft.rangeNm) * 100);
    warnings.push(
      `Leg uses ${pct}% of the ${aircraft.name} ${aircraft.rangeNm.toLocaleString('en-US')} nm planning range; verify actual winds aloft and payload before dispatch.`,
    );
  }

  return {
    ok: true,
    from: fromAirport,
    to: toAirport,
    aircraft,
    month,
    distanceNm,
    bearingDeg,
    wind: {
      season: windEntry.season,
      monthRange: windEntry.monthRange,
      directionBand: windEntry.directionBand,
      windComponentKt: windEntry.windComponentKt,
      source: SEASONAL_WIND_TABLE.source,
      description: windEntry.description,
    },
    effectiveGroundSpeedKt,
    flightTimeMin,
    flightTimeHours,
    rawBlockTimeMin,
    rawBlockTimeHours,
    blockTimeHours,
    blockTimeMin,
    billingIncrementHours,
    components,
    warnings,
  };
}
