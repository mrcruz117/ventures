#!/usr/bin/env node
'use strict';
// Proof run: take real recent deck permits from each open-data source, treat each one's address as if it were
// one of our orders, and check that the lookup finds it and reads its status. Prints a markdown report.
const P = require('../src/permits');
const DAY = 86400000;
const DESC = { seattle: 'description', chicago: 'work_description', austin: 'description', sanfrancisco: 'description', montgomerymd: 'usecode' };
const PRE = { austin: "permittype = 'BP' AND ", seattle: '' };

async function recentDecks(key, n) {
  const s = P.SOURCES[key];
  const since = new Date(Date.now() - 150 * DAY).toISOString().slice(0, 19);
  const like = key === 'montgomerymd' ? "usecode = 'DECK'" : `upper(${DESC[key]}) like '%DECK%' AND upper(${DESC[key]}) not like '%ROOF%'`;
  const where = `${PRE[key] || ''}${like} AND ${s.date} >= '${since}'`;
  const url = `https://${s.host}/resource/${s.id}.json?$limit=${n}&$order=${s.date} DESC&$where=${encodeURIComponent(where)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(key + ' ' + r.status);
  return (await r.json()).map(s.map).filter((x) => x.addr && /^\d/.test(x.addr) && P.DECKISH.test(x.desc || ''));
}

(async () => {
  const out = [`# Permit lookup proof run, ${new Date().toISOString().slice(0, 10)}`, '', 'Each row is a real deck permit from the city\'s open data. Its address was fed to the lookup as if it were one of our orders (street address + city, ordered a week before the application). "Found" means the lookup returned that permit and read its status. Permit numbers shown; no owner names exist in these datasets.', ''];
  let tot = 0, hit = 0;
  for (const key of Object.keys(P.SOURCES)) {
    const s = P.SOURCES[key];
    let rows;
    try { rows = await recentDecks(key, 60); } catch (e) { out.push(`## ${s.city}`, `Source error: ${e.message}`, ''); continue; }
    const counts = {};
    for (const r of rows) { const o = P.normalize(r.status); counts[o] = (counts[o] || 0) + 1; }
    out.push(`## ${s.city}`, `Recent deck permits sampled: ${rows.length}. Status mix: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '', '| Address (as an order) | Lookup | Status read |', '|---|---|---|');
    for (const r of rows.slice(0, 5)) {
      tot++;
      const addr = `${r.addr}, ${s.city}`;
      const t = Date.parse(r.applied) - 7 * DAY;
      let res;
      try { res = await P.lookup({ addr, zip: r.zip || '', kind: 'deck', sinceMs: t, source: key }); } catch (e) { res = { error: e.message }; }
      const ok = res.found && res.permit.permit === r.permit;
      if (ok) hit++;
      out.push(`| ${r.addr.replace(/^\d+/, '#')} | ${res.error ? 'error ' + res.error : ok ? 'found ' + r.permit : res.found ? 'found other ' + res.permit.permit : 'not found'} | ${ok ? `${res.permit.status} → ${res.permit.outcome}` : ''} |`);
    }
    out.push('');
  }
  out.splice(3, 0, `**Result: ${hit} of ${tot} found.**`, '');
  console.log(out.join('\n'));
})();
