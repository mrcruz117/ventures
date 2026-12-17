# Legwork

Charter aviation leg distance and block-time engine.

## What it does

- **Airport lookup** (`lookupAirport`, `resolveAirport`, `lookupAirports`): resolves ICAO (`KTEB`), IATA (`TEB`, `FAB`, `LHR`), and FAA (`TEB`, `07FA`) codes from the public-domain OurAirports dataset, trimmed to open land airports with a paved runway of at least 3,500 ft and flagged for public or private use. Codes shared by different airports across IATA and FAA (such as `DUB` for `EIDW` vs `KDUB`, or `SDL` for `ESNN` vs `KSDL`) are explicitly reported as ambiguous rather than silently guessing, and can be disambiguated by 4-letter ICAO code or explicit code system (`'icao' | 'iata' | 'faa'`).
- **Leg estimate** (`estimateLeg`): pure, zero-I/O function returning WGS-84 great-circle distance (nautical miles), seasonal wind-adjusted flight time, billed block time rounded to the operator's billing increment (default `0.1` h), itemized components with plain-language reasons, and operational warnings.
- **Over-range fuel stop**: legs beyond the aircraft type's planning range (including winter headwind air distance) return a plain-language reason and suggest a public en-route fuel stop airport.
- **Aircraft types** (`AircraftType`, `AIRCRAFT_TYPES`, `lookupAircraftType`): exported per-type planning parameters (cruise speed, range, taxi-out/in, climb/descent allowance, minimum planning runway) shared with downstream engines.

## Data refresh

```bash
node legwork/scripts/airports.ts
```

## Checks

```bash
npx tsc -p legwork
node --test --no-warnings legwork/test/*.test.ts
```
