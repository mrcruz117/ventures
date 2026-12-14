'use strict';
// Looks up a sold plan set's site address in public building-permit open data.
// Reads public datasets only. Results are used in aggregate (city-level counts); addresses are never published.

const DAY = 86400000;
const soql = (s) => String(s).replace(/'/g, "''").toUpperCase();
const DECKISH = /\bDECKS?\b|\bPORCH\b|\bPERGOLA\b/i;
const SHEDISH = /\bSHEDS?\b|ACCESSORY (STRUCTURE|BUILDING)|STORAGE (BUILDING|STRUCTURE)/i;

const SOURCES = {
  seattle: {
    city: 'Seattle, WA', host: 'data.seattle.gov', id: '76t5-zqzr', zips: [[980, 981]],
    where: (n, st) => `originaladdress1 like '${soql(n)} %${soql(st)}%'`,
    date: 'applieddate',
    map: (r) => ({ permit: r.permitnum, desc: r.description, status: r.statuscurrent, applied: r.applieddate, issued: r.issueddate, addr: r.originaladdress1, zip: r.originalzip, link: r.link && r.link.url }),
  },
  chicago: {
    city: 'Chicago, IL', host: 'data.cityofchicago.org', id: 'ydr8-5enu', zips: [[606, 608]],
    where: (n, st) => `street_number = '${soql(n)}' AND upper(street_name) like '%${soql(st)}%'`,
    date: 'application_start_date',
    map: (r) => ({ permit: r.permit_, desc: r.work_description, status: r.permit_status, milestone: r.permit_milestone, applied: r.application_start_date, issued: r.issue_date, addr: [r.street_number, r.street_direction, r.street_name].filter(Boolean).join(' ') }),
  },
  austin: {
    city: 'Austin, TX', host: 'data.austintexas.gov', id: '3syk-w9eu', zips: [[786, 787]],
    where: (n, st) => `permittype = 'BP' AND upper(original_address1) like '${soql(n)} %${soql(st)}%'`,
    date: 'applieddate',
    map: (r) => ({ permit: r.permit_number, desc: r.description, status: r.status_current, applied: r.applieddate, issued: r.issue_date, addr: r.original_address1, zip: r.original_zip, link: r.link && r.link.url }),
  },
  sanfrancisco: {
    city: 'San Francisco, CA', host: 'data.sf.gov', id: 'i98e-djp9', zips: [[941, 941]],
    where: (n, st) => `street_number = '${soql(n)}' AND upper(street_name) like '%${soql(st)}%'`,
    date: 'permit_creation_date',
    map: (r) => ({ permit: r.permit_number, desc: r.description, status: r.status, applied: r.permit_creation_date, issued: r.issued_date, completed: r.completed_date, addr: [r.street_number, r.street_name, r.street_suffix].filter(Boolean).join(' '), zip: r.zipcode }),
  },
  montgomerymd: {
    city: 'Montgomery County, MD', host: 'data.montgomerycountymd.gov', id: 'm88u-pqki', zips: [[208, 209]],
    where: (n, st) => `stno = '${soql(n)}' AND upper(stname) like '%${soql(st)}%'`,
    date: 'addeddate',
    map: (r) => ({ permit: r.permitno, desc: `${r.usecode || ''}: ${r.description || ''}`, status: r.status, applied: r.addeddate, issued: r.issueddate, completed: r.finaleddate, addr: [r.stno, r.stname, r.suffix].filter(Boolean).join(' '), zip: r.zip }),
  },
};

const SUFFIX = /^(st|street|ave|av|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|boulevard|way|pl|place|ter|terrace|cir|circle|pkwy|parkway|hwy|trl|trail)\.?$/i;
const DIR = /^(n|s|e|w|ne|nw|se|sw|north|south|east|west)\.?$/i;
function parseAddress(addr) {
  const first = String(addr || '').split(',')[0].trim();
  const m = first.match(/^(\d+[A-Z]?)\s+(.+)$/i);
  if (!m) return null;
  const words = m[2].split(/\s+/).filter((w) => !DIR.test(w));
  while (words.length > 1 && SUFFIX.test(words[words.length - 1])) words.pop();
  const core = words.sort((a, b) => b.length - a.length)[0];
  if (!core) return null;
  return { number: m[1].toUpperCase(), street: core.replace(/(\d+)(st|nd|rd|th)$/i, '$1') };
}

function sourceForZip(zip) {
  const p = +String(zip).slice(0, 3);
  return Object.entries(SOURCES).find(([, s]) => s.zips.some(([a, b]) => p >= a && p <= b))?.[0] || null;
}

function normalize(raw) {
  const s = String(raw || '').toLowerCase();
  if (/final|complete|closed|c of o|certificate/.test(s)) return 'finaled';
  if (/withdrawn|cancel|void|denied|expired|revoked/.test(s)) return 'dead';
  if (/issued|active|inspection|approved|ready for issu/.test(s)) return 'issued';
  if (/triage|filed|review|applied|application|submitted|pending|intake|plan check|corrections|reviewing|accepted|open/.test(s)) return 'in_review';
  return 'unknown';
}

async function query(srcKey, { number, street }, sinceMs, fetchImpl = fetch) {
  const s = SOURCES[srcKey];
  const since = new Date(sinceMs).toISOString().slice(0, 19);
  const where = `${s.where(number, street)} AND ${s.date} >= '${since}'`;
  const url = `https://${s.host}/resource/${s.id}.json?$limit=50&$order=${s.date} DESC&$where=${encodeURIComponent(where)}`;
  const res = await fetchImpl(url, { headers: { Accept: 'application/json', 'User-Agent': 'permit-lookup/1.0' } });
  if (!res.ok) throw new Error(`${srcKey} ${res.status}`);
  return (await res.json()).map(s.map);
}

async function lookup({ addr, zip, kind = 'deck', sinceMs, source }, fetchImpl = fetch) {
  const src = source || sourceForZip(zip);
  if (!src) return { covered: false };
  const a = parseAddress(addr);
  if (!a) return { covered: true, source: src, found: false, reason: 'address not parsed' };
  const rows = await query(src, a, sinceMs - 14 * DAY, fetchImpl);
  const want = kind === 'shed' ? SHEDISH : DECKISH;
  const match = rows.filter((r) => want.test(r.desc || ''));
  const best = match[0] || null;
  return { covered: true, source: src, city: SOURCES[src].city, found: !!best, permit: best && { ...best, outcome: normalize(best.status) }, otherPermitsAtAddress: rows.length - match.length };
}

module.exports = { DECKISH, SHEDISH, SOURCES, parseAddress, sourceForZip, normalize, query, lookup };
