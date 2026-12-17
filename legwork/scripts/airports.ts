import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AIRPORTS_URL = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
const RUNWAYS_URL = 'https://davidmegginson.github.io/ourairports-data/runways.csv';
const FAA_AIRPORTS_URL =
  'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/US_Airport/FeatureServer/0/query';
const MIN_RUNWAY_FT = 3500;

const PAVED_SURFACE_RE =
  /\b(ASP|ASPH|ASPHALT|CON|CONC|CONCRETE|PEM|BIT|BITUMEN|BITUMINOUS|TARMAC|PAVED|PAV|MAC|MACADAM|COP|PER|APC|AC)\b|^ASPH|^CONC|^ASP[-/]|^CON[-/]|^BIT[-/]/i;

const PRIVATE_NAME_RE =
  /\b(private|ranch|airpark|fly-in|country\s+club|club\s+airport|private\s+strip|estate|fazenda|estancia|hacienda|resort\s+airport)\b/i;

const MILITARY_HOME_LINK_RE =
  /\.(?:mil|mod\.uk)(?:[/.]|$)|\/\/[^/]*(?:airforce|defense\.gouv|defensa\.gob|fuerzaaerea|armada\.|ejercito\.)|gob\.mx\/semar/i;

const MILITARY_NAME_RE =
  /(?<!former\s)\b(?:air\s*force\s*(?:base|station|aux(?:iliary)?|academy)?|afb|afs|naval\s+(?:air\s+)?(?:station|base|support\s+facility|outlying\s+field|auxiliary|weapons)|nas|naws|naf|nolf|nalf|army\s+air\s*field|army\s+air\s*base|army\s+airport|aaf|marine\s+corps\s+air\s+station|mcas|space\s+force\s+(?:base|station)|space\s+base|sfb|sfs|coast\s+guard\s+air\s+station|cgas|air\s+reserve\s+base|air\s+national\s+guard\s+base|joint\s+(?:reserve\s+)?base|military\s+(?:air\s*base|air\s*field|airport|base|aviation)|air\s*base|proving\s+ground|test\s+range|base\s+a[eé]rea|base\s+a[eé]rienne|base\s+a[eé]ronavale|base\s+naval|estaci[oó]n\s+aeronaval|fliegerhorst|vliegbasis|flyvestation|flygflottilj|luchtmachtbasis|aeroporto\s+militare|baza\s+lotnicza)\b|^(?:raf|rnas|rcaf|raaf|rnzaf|cfb|iaf|paf|plaaf)\s/i;

const ALLOWED_TYPES = new Set(['large_airport', 'medium_airport', 'small_airport']);
const FAA_LID_COUNTRIES = new Set(['US', 'PR', 'VI', 'GU', 'MP', 'AS', 'UM']);

interface FaaAirportRecord {
  readonly IDENT: string | null;
  readonly ICAO_ID: string | null;
  readonly MIL_CODE: string | null;
  readonly PRIVATEUSE: number | null;
  readonly OPERSTATUS: string | null;
}

interface FaaQueryResponse {
  readonly features?: readonly { readonly attributes: FaaAirportRecord }[];
  readonly exceededTransferLimit?: boolean;
  readonly error?: { readonly message?: string };
}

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

async function loadFaaAirports(localPath: string | undefined): Promise<readonly FaaAirportRecord[]> {
  if (localPath) {
    return JSON.parse(await readFile(localPath, 'utf8')) as readonly FaaAirportRecord[];
  }
  const records: FaaAirportRecord[] = [];
  let offset = 0;
  for (;;) {
    const url =
      `${FAA_AIRPORTS_URL}?where=TYPE_CODE%3D%27AD%27` +
      '&outFields=IDENT,ICAO_ID,MIL_CODE,PRIVATEUSE,OPERSTATUS' +
      `&returnGeometry=false&resultRecordCount=1000&resultOffset=${offset}` +
      '&orderByFields=OBJECTID&f=json';
    const res = await fetch(url, { headers: { 'User-Agent': 'legwork-airports-sync/1.0' } });
    if (!res.ok) throw new Error(`Failed to fetch FAA US_Airport: HTTP ${res.status}`);
    const payload = (await res.json()) as FaaQueryResponse;
    if (payload.error) {
      throw new Error(`FAA US_Airport query error: ${payload.error.message ?? 'unknown error'}`);
    }
    const features = payload.features ?? [];
    for (const f of features) records.push(f.attributes);
    if (!payload.exceededTransferLimit || features.length === 0) break;
    offset += features.length;
  }
  return records;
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

const [runwaysCsv, airportsCsv, faaRecords] = await Promise.all([
  loadCsv(RUNWAYS_URL, process.env['OURAIRPORTS_RUNWAYS_CSV']),
  loadCsv(AIRPORTS_URL, process.env['OURAIRPORTS_AIRPORTS_CSV']),
  loadFaaAirports(process.env['FAA_AIRPORTS_JSON']),
]);

const faaByIcao = new Map<string, FaaAirportRecord>();
const faaByIdent = new Map<string, FaaAirportRecord>();
for (const rec of faaRecords) {
  const icaoKey = rec.ICAO_ID?.trim().toUpperCase();
  if (icaoKey && /^[A-Z]{4}$/.test(icaoKey) && !faaByIcao.has(icaoKey)) {
    faaByIcao.set(icaoKey, rec);
  }
  const identKey = rec.IDENT?.trim().toUpperCase();
  if (identKey) {
    if (!faaByIdent.has(identKey)) faaByIdent.set(identKey, rec);
    if (!icaoKey && /^[A-Z]{4}$/.test(identKey) && !faaByIcao.has(identKey)) {
      faaByIcao.set(identKey, rec);
    }
  }
}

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
  homeLink: aCol('home_link'),
  keywords: aCol('keywords'),
};

function lookupFaaRecord(
  ident: string,
  icao: string,
  faa: string,
  country: string,
): FaaAirportRecord | undefined {
  const byIcao = (icao ? faaByIcao.get(icao) : undefined) ?? faaByIcao.get(ident);
  if (byIcao) return byIcao;
  if (!FAA_LID_COUNTRIES.has(country)) return undefined;
  return (
    (faa ? faaByIdent.get(faa) : undefined) ??
    faaByIdent.get(ident) ??
    (country === 'US' && /^K[A-Z0-9]{3}$/.test(ident)
      ? faaByIdent.get(ident.slice(1))
      : undefined)
  );
}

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
  const elevationFt =
    elevRaw !== '' && Number.isFinite(Number(elevRaw)) ? Math.round(Number(elevRaw)) : 0;
  const scheduled = (a[AI.scheduled] ?? '') === 'yes';
  const homeLink = a[AI.homeLink] ?? '';
  const keywords = a[AI.keywords] ?? '';

  const faaRecord = lookupFaaRecord(ident, icao, faa, country);
  let isPrivate: boolean;
  if (country === 'US') {
    isPrivate = faaRecord
      ? faaRecord.OPERSTATUS !== 'OPERATIONAL' ||
        faaRecord.PRIVATEUSE === 1 ||
        faaRecord.MIL_CODE === 'MIL'
      : !scheduled;
  } else if (faaRecord) {
    isPrivate =
      faaRecord.OPERSTATUS !== 'OPERATIONAL' ||
      faaRecord.PRIVATEUSE === 1 ||
      (faaRecord.MIL_CODE === 'MIL' && !scheduled);
  } else {
    isPrivate =
      (!scheduled && (MILITARY_HOME_LINK_RE.test(homeLink) || MILITARY_NAME_RE.test(name))) ||
      (!scheduled && type === 'small_airport' && PRIVATE_NAME_RE.test(`${name} ${keywords}`));
  }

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
