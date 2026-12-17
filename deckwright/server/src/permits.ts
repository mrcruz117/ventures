// Looks up a sold plan set's site address in public building-permit open data.
// Reads public datasets only. Results are used in aggregate (city-level counts); addresses are never published.
import type { PlanKind } from './db.ts';

export type SourceKey = 'seattle' | 'chicago' | 'austin' | 'sanfrancisco' | 'montgomerymd';
export type PermitOutcome = 'finaled' | 'dead' | 'issued' | 'in_review' | 'unknown';

export interface ParsedAddress {
  number: string;
  street: string;
}

export interface PermitRow {
  permit?: string;
  desc?: string;
  status?: string;
  milestone?: string;
  applied?: string;
  issued?: string;
  completed?: string;
  addr?: string;
  zip?: string;
  link?: string;
}

export interface MatchedPermit extends PermitRow {
  outcome: PermitOutcome;
}

export type LookupResult =
  | { covered: false }
  | { covered: true; source: SourceKey; found: false; reason: string }
  | { covered: true; source: SourceKey; city: string; found: false; permit: null; otherPermitsAtAddress: number }
  | { covered: true; source: SourceKey; city: string; found: true; permit: MatchedPermit; otherPermitsAtAddress: number };

export interface FetchResponseLike {
  ok: boolean;
  status?: number;
  json(): Promise<unknown>;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<FetchResponseLike>;

interface SocrataLink {
  url?: string;
}

type RawPermitRow = Record<string, unknown>;

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const linkUrl = (v: unknown): string | undefined =>
  v !== null && typeof v === 'object' && 'url' in v && typeof (v as SocrataLink).url === 'string'
    ? (v as SocrataLink).url
    : undefined;

export interface PermitSource {
  city: string;
  host: string;
  id: string;
  zips: readonly (readonly [number, number])[];
  where: (n: string, st: string) => string;
  date: string;
  map: (r: RawPermitRow) => PermitRow;
}

const DAY = 86400000;
const soql = (s: string): string => String(s).replace(/'/g, "''").toUpperCase();
export const DECKISH = /\bDECKS?\b|\bPORCH\b|\bPERGOLA\b/i;
export const SHEDISH = /\bSHEDS?\b|ACCESSORY (STRUCTURE|BUILDING)|STORAGE (BUILDING|STRUCTURE)/i;

export const SOURCES: Record<SourceKey, PermitSource> = {
  seattle: {
    city: 'Seattle, WA', host: 'data.seattle.gov', id: '76t5-zqzr', zips: [[980, 981]],
    where: (n, st) => `originaladdress1 like '${soql(n)} %${soql(st)}%'`,
    date: 'applieddate',
    map: (r) => ({ permit: str(r.permitnum), desc: str(r.description), status: str(r.statuscurrent), applied: str(r.applieddate), issued: str(r.issueddate), addr: str(r.originaladdress1), zip: str(r.originalzip), link: linkUrl(r.link) }),
  },
  chicago: {
    city: 'Chicago, IL', host: 'data.cityofchicago.org', id: 'ydr8-5enu', zips: [[606, 608]],
    where: (n, st) => `street_number = '${soql(n)}' AND upper(street_name) like '%${soql(st)}%'`,
    date: 'application_start_date',
    map: (r) => ({ permit: str(r.permit_), desc: str(r.work_description), status: str(r.permit_status), milestone: str(r.permit_milestone), applied: str(r.application_start_date), issued: str(r.issue_date), addr: [str(r.street_number), str(r.street_direction), str(r.street_name)].filter(Boolean).join(' ') }),
  },
  austin: {
    city: 'Austin, TX', host: 'data.austintexas.gov', id: '3syk-w9eu', zips: [[786, 787]],
    where: (n, st) => `permittype = 'BP' AND upper(original_address1) like '${soql(n)} %${soql(st)}%'`,
    date: 'applieddate',
    map: (r) => ({ permit: str(r.permit_number), desc: str(r.description), status: str(r.status_current), applied: str(r.applieddate), issued: str(r.issue_date), addr: str(r.original_address1), zip: str(r.original_zip), link: linkUrl(r.link) }),
  },
  sanfrancisco: {
    city: 'San Francisco, CA', host: 'data.sf.gov', id: 'i98e-djp9', zips: [[941, 941]],
    where: (n, st) => `street_number = '${soql(n)}' AND upper(street_name) like '%${soql(st)}%'`,
    date: 'permit_creation_date',
    map: (r) => ({ permit: str(r.permit_number), desc: str(r.description), status: str(r.status), applied: str(r.permit_creation_date), issued: str(r.issued_date), completed: str(r.completed_date), addr: [str(r.street_number), str(r.street_name), str(r.street_suffix)].filter(Boolean).join(' '), zip: str(r.zipcode) }),
  },
  montgomerymd: {
    city: 'Montgomery County, MD', host: 'data.montgomerycountymd.gov', id: 'm88u-pqki', zips: [[208, 209]],
    where: (n, st) => `stno = '${soql(n)}' AND upper(stname) like '%${soql(st)}%'`,
    date: 'addeddate',
    map: (r) => ({ permit: str(r.permitno), desc: `${str(r.usecode) || ''}: ${str(r.description) || ''}`, status: str(r.status), applied: str(r.addeddate), issued: str(r.issueddate), completed: str(r.finaleddate), addr: [str(r.stno), str(r.stname), str(r.suffix)].filter(Boolean).join(' '), zip: str(r.zip) }),
  },
};

const SUFFIX = /^(st|street|ave|av|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|boulevard|way|pl|place|ter|terrace|cir|circle|pkwy|parkway|hwy|trl|trail)\.?$/i;
const DIR = /^(n|s|e|w|ne|nw|se|sw|north|south|east|west)\.?$/i;

export function parseAddress(addr: string | null | undefined): ParsedAddress | null {
  const first = String(addr || '').split(',')[0].trim();
  const m = first.match(/^(\d+[A-Z]?)\s+(.+)$/i);
  if (!m) return null;
  const words = m[2].split(/\s+/).filter((w) => !DIR.test(w));
  while (words.length > 1 && SUFFIX.test(words[words.length - 1])) words.pop();
  const core = words.sort((a, b) => b.length - a.length)[0];
  if (!core) return null;
  return { number: m[1].toUpperCase(), street: core.replace(/(\d+)(st|nd|rd|th)$/i, '$1') };
}

export function sourceForZip(zip: string | null | undefined): SourceKey | null {
  const p = +String(zip).slice(0, 3);
  const hit = (Object.entries(SOURCES) as [SourceKey, PermitSource][]).find(([, s]) => s.zips.some(([a, b]) => p >= a && p <= b));
  return hit ? hit[0] : null;
}

export function normalize(raw: string | null | undefined): PermitOutcome {
  const s = String(raw || '').toLowerCase();
  if (/final|complete|closed|c of o|certificate/.test(s)) return 'finaled';
  if (/withdrawn|cancel|void|denied|expired|revoked/.test(s)) return 'dead';
  if (/issued|active|inspection|approved|ready for issu/.test(s)) return 'issued';
  if (/triage|filed|review|applied|application|submitted|pending|intake|plan check|corrections|reviewing|accepted|open/.test(s)) return 'in_review';
  return 'unknown';
}

export async function query(srcKey: SourceKey, { number, street }: ParsedAddress, sinceMs: number, fetchImpl: FetchLike = fetch): Promise<PermitRow[]> {
  const s = SOURCES[srcKey];
  const since = new Date(sinceMs).toISOString().slice(0, 19);
  const where = `${s.where(number, street)} AND ${s.date} >= '${since}'`;
  const url = `https://${s.host}/resource/${s.id}.json?$limit=50&$order=${s.date} DESC&$where=${encodeURIComponent(where)}`;
  const res = await fetchImpl(url, { headers: { Accept: 'application/json', 'User-Agent': 'permit-lookup/1.0' } });
  if (!res.ok) throw new Error(`${srcKey} ${res.status}`);
  const rows = (await res.json()) as RawPermitRow[];
  return rows.map(s.map);
}

export interface LookupParams {
  addr: string;
  zip: string;
  kind?: PlanKind;
  sinceMs: number;
  source?: SourceKey;
}

export async function lookup({ addr, zip, kind = 'deck', sinceMs, source }: LookupParams, fetchImpl: FetchLike = fetch): Promise<LookupResult> {
  const src = source || sourceForZip(zip);
  if (!src) return { covered: false };
  const a = parseAddress(addr);
  if (!a) return { covered: true, source: src, found: false, reason: 'address not parsed' };
  const rows = await query(src, a, sinceMs - 14 * DAY, fetchImpl);
  const want = kind === 'shed' ? SHEDISH : DECKISH;
  const match = rows.filter((r) => want.test(r.desc || ''));
  const best = match[0] || null;
  if (!best) return { covered: true, source: src, city: SOURCES[src].city, found: false, permit: null, otherPermitsAtAddress: rows.length };
  return { covered: true, source: src, city: SOURCES[src].city, found: true, permit: { ...best, outcome: normalize(best.status) }, otherPermitsAtAddress: rows.length - match.length };
}
