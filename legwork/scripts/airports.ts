import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AIRPORTS_URL = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
const RUNWAYS_URL = 'https://davidmegginson.github.io/ourairports-data/runways.csv';
const MIN_RUNWAY_FT = 3500;

const PAVED_SURFACE_RE =
  /\b(ASP|ASPH|ASPHALT|CON|CONC|CONCRETE|PEM|BIT|BITUMEN|BITUMINOUS|TARMAC|PAVED|PAV|MAC|MACADAM|COP|PER|APC|AC)\b|^ASPH|^CONC|^ASP[-/]|^CON[-/]|^BIT[-/]/i;

const US_PRIVATE_IDENT_RE =
  /^(?:\d{2}[A-Z]{2}|[A-Z]{2}\d{2}|\d[A-Z]{2}\d|[A-Z]\d{2}[A-Z])$/;

const PRIVATE_NAME_RE =
  /\b(private|ranch|airpark|fly-in|country club|club airport|private strip|estate)\b/i;

const MILITARY_NAME_RE =
  /\b(air force base|afb|naval air station|nas|army airfield|marine corps air station|mcas|air reserve base|air national guard base|military air base|air base)\b|^raf\s|^cfb\s/i;

const ALLOWED_TYPES = new Set(['large_airport', 'medium_airport', 'small_airport']);

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

async function loadCsv(url: string, localPath: string | undefined): Promise<string> {
  if (localPath) return readFile(localPath, 'utf8');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  return res.text();
}

type CompactAirportRow = [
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

const runwaysCsv = await loadCsv(RUNWAYS_URL, process.env['OURAIRPORTS_RUNWAYS_CSV']);
const [rHead, ...rRows] = parseCsv(runwaysCsv);
if (!rHead) throw new Error('Empty runways.csv');
const rCol = (name: string): number => {
  const idx = rHead.indexOf(name);
  if (idx < 0) throw new Error(`Missing runways.csv column: ${name}`);
  return idx;
};
const RI = {
  ident: rCol('airport_ident'),
  length: rCol('length_ft'),
  surface: rCol('surface'),
  closed: rCol('closed'),
};

const longestPavedByIdent = new Map<string, number>();
for (const r of rRows) {
  if ((r[RI.closed] ?? '') === '1') continue;
  const lengthFt = Math.round(Number(r[RI.length] ?? ''));
  if (!Number.isFinite(lengthFt) || lengthFt < MIN_RUNWAY_FT) continue;
  const surface = (r[RI.surface] ?? '').trim();
  if (!PAVED_SURFACE_RE.test(surface)) continue;
  const ident = (r[RI.ident] ?? '').trim().toUpperCase();
  if (!ident) continue;
  const prev = longestPavedByIdent.get(ident) ?? 0;
  if (lengthFt > prev) longestPavedByIdent.set(ident, lengthFt);
}

const airportsCsv = await loadCsv(AIRPORTS_URL, process.env['OURAIRPORTS_AIRPORTS_CSV']);
const [aHead, ...aRows] = parseCsv(airportsCsv);
if (!aHead) throw new Error('Empty airports.csv');
const aCol = (name: string): number => {
  const idx = aHead.indexOf(name);
  if (idx < 0) throw new Error(`Missing airports.csv column: ${name}`);
  return idx;
};
const AI = {
  ident: aCol('ident'),
  type: aCol('type'),
  name: aCol('name'),
  lat: aCol('latitude_deg'),
  lon: aCol('longitude_deg'),
  elev: aCol('elevation_ft'),
  country: aCol('iso_country'),
  city: aCol('municipality'),
  scheduled: aCol('scheduled_service'),
  icao: aCol('icao_code'),
  iata: aCol('iata_code'),
  gps: aCol('gps_code'),
  local: aCol('local_code'),
  keywords: aCol('keywords'),
};

const out: CompactAirportRow[] = [];
for (const a of aRows) {
  const type = a[AI.type] ?? '';
  if (!ALLOWED_TYPES.has(type)) continue;
  const ident = (a[AI.ident] ?? '').trim().toUpperCase();
  const longestRunwayFt = longestPavedByIdent.get(ident);
  if (!longestRunwayFt) continue;

  const lat = Number(a[AI.lat] ?? '');
  const lon = Number(a[AI.lon] ?? '');
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

  const country = (a[AI.country] ?? '').trim().toUpperCase();
  const rawIcao = (a[AI.icao] ?? '').trim().toUpperCase();
  const gps = (a[AI.gps] ?? '').trim().toUpperCase();
  const icao =
    rawIcao ||
    (/^[A-Z]{4}$/.test(ident) ? ident : /^[A-Z]{4}$/.test(gps) ? gps : '');
  const iata = (a[AI.iata] ?? '').trim().toUpperCase();
  const faa = (a[AI.local] ?? '').trim().toUpperCase();
  const name = (a[AI.name] ?? '').trim();
  const city = (a[AI.city] ?? '').trim() || name;
  const elevRaw = (a[AI.elev] ?? '').trim();
  const elevationFt = elevRaw !== '' && Number.isFinite(Number(elevRaw)) ? Math.round(Number(elevRaw)) : 0;
  const scheduled = (a[AI.scheduled] ?? '') === 'yes';
  const keywords = a[AI.keywords] ?? '';

  const isPrivate =
    (country === 'US' && !icao && US_PRIVATE_IDENT_RE.test(ident)) ||
    (!scheduled && type === 'small_airport' && PRIVATE_NAME_RE.test(`${name} ${keywords}`)) ||
    (!scheduled && MILITARY_NAME_RE.test(name));

  out.push([
    ident,
    icao,
    iata,
    faa,
    name,
    city,
    country,
    Math.round(lat * 1e5) / 1e5,
    Math.round(lon * 1e5) / 1e5,
    longestRunwayFt,
    elevationFt,
    isPrivate ? 0 : 1,
  ]);
}

out.sort((a, b) => b[9] - a[9] || a[0].localeCompare(b[0]));

const outPath = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/airports.json');
await writeFile(outPath, JSON.stringify(out));
const publicCount = out.filter(r => r[11] === 1).length;
console.log(
  `Wrote ${out.length} charter-capable airports (${publicCount} public, ${out.length - publicCount} private) to ${outPath}`,
);
