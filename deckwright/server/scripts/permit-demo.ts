#!/usr/bin/env node
// Proof run: take real recent deck permits from each open-data source, treat each one's address as if it were
// one of our orders, and check that the lookup finds it and reads its status. Prints a markdown report.
import * as P from '../src/permits.ts';
import type { LookupResult, PermitOutcome, PermitRow, SourceKey } from '../src/permits.ts';

const DAY = 86400000;
const DESC: Record<SourceKey, string> = { seattle: 'description', chicago: 'work_description', austin: 'description', sanfrancisco: 'description', montgomerymd: 'usecode' };
const PRE: Partial<Record<SourceKey, string>> = { austin: "permittype = 'BP' AND ", seattle: '' };

async function recentDecks(key: SourceKey, n: number): Promise<PermitRow[]> {
  const s = P.SOURCES[key];
  const since = new Date(Date.now() - 150 * DAY).toISOString().slice(0, 19);
  const like = key === 'montgomerymd' ? "usecode = 'DECK'" : `upper(${DESC[key]}) like '%DECK%' AND upper(${DESC[key]}) not like '%ROOF%'`;
  const where = `${PRE[key] || ''}${like} AND ${s.date} >= '${since}'`;
  const url = `https://${s.host}/resource/${s.id}.json?$limit=${n}&$order=${s.date} DESC&$where=${encodeURIComponent(where)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(key + ' ' + r.status);
  const raw = (await r.json()) as Record<string, unknown>[];
  return raw.map(s.map).filter((x) => Boolean(x.addr && /^\d/.test(x.addr) && P.DECKISH.test(x.desc || '')));
}

const out = [`# Permit lookup proof run, ${new Date().toISOString().slice(0, 10)}`, '', 'Each row is a real deck permit from the city\'s open data. Its address was fed to the lookup as if it were one of our orders (street address + city, ordered a week before the application). "Found" means the lookup returned that permit and read its status. Permit numbers shown; no owner names exist in these datasets.', ''];
let tot = 0;
let hit = 0;
for (const key of Object.keys(P.SOURCES) as SourceKey[]) {
  const s = P.SOURCES[key];
  let rows: PermitRow[];
  try { rows = await recentDecks(key, 60); } catch (e: unknown) { out.push(`## ${s.city}`, `Source error: ${e instanceof Error ? e.message : String(e)}`, ''); continue; }
  const counts: Partial<Record<PermitOutcome, number>> = {};
  for (const r of rows) { const o = P.normalize(r.status); counts[o] = (counts[o] || 0) + 1; }
  out.push(`## ${s.city}`, `Recent deck permits sampled: ${rows.length}. Status mix: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '', '| Address (as an order) | Lookup | Status read |', '|---|---|---|');
  for (const r of rows.slice(0, 5)) {
    tot++;
    const addrText = r.addr ?? '';
    const addr = `${addrText}, ${s.city}`;
    const t = Date.parse(r.applied || '') - 7 * DAY;
    let res: LookupResult | { error: string };
    try { res = await P.lookup({ addr, zip: r.zip || '', kind: 'deck', sinceMs: t, source: key }); } catch (e: unknown) { res = { error: e instanceof Error ? e.message : String(e) }; }
    const matched = !('error' in res) && res.covered && res.found ? res.permit : null;
    const ok = matched !== null && matched.permit === r.permit;
    if (ok) hit++;
    const lookupCol = 'error' in res
      ? 'error ' + res.error
      : ok
        ? 'found ' + r.permit
        : matched
          ? 'found other ' + matched.permit
          : 'not found';
    const statusCol = ok && matched ? `${matched.status} → ${matched.outcome}` : '';
    out.push(`| ${addrText.replace(/^\d+/, '#')} | ${lookupCol} | ${statusCol} |`);
  }
  out.push('');
}
out.splice(3, 0, `**Result: ${hit} of ${tot} found.**`, '');
console.log(out.join('\n'));
