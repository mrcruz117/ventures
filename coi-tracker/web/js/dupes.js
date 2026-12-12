// Find likely duplicate vendors (same normalized name or same email). Shared by app and tests.
const SUFFIX = /\b(llc|l l c|inc|incorporated|co|corp|corporation|company|ltd|limited|lp|llp|pllc|pc|the)\b/g;
export function normName(s) {
  return String(s || '').toLowerCase().replace(/^sample:\s*/, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim();
}
/** Returns [{ keep, drop, reason }] pairs; keep is the one with a certificate, else the older. */
export function findDuplicates(vendors) {
  const pairs = [];
  const seen = new Set();
  const groups = new Map();
  for (const v of vendors) {
    const keys = [];
    const n = normName(v.name);
    if (n) keys.push('n:' + n);
    if (v.email && v.email.includes('@') && !/@example\.com$/i.test(v.email)) keys.push('e:' + v.email.trim().toLowerCase());
    for (const k of keys) { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(v); }
  }
  for (const [k, list] of groups) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => (!!b.cert - !!a.cert) || a.id - b.id);
    for (const drop of sorted.slice(1)) {
      const id = [sorted[0].id, drop.id].sort().join('-');
      if (seen.has(id)) continue;
      seen.add(id);
      pairs.push({ keep: sorted[0], drop, reason: k.startsWith('e:') ? 'same email' : 'same name' });
    }
  }
  return pairs;
}
