const keyOf = (f) => {
  let p = f.url;
  try { p = new URL(f.url).pathname; } catch {}
  return f.where ? `${f.c}|${f.rule || ''}|${f.where}|${p}` : `${f.c}|${f.rule || f.what.replace(/\d+(\.\d+)?/g, '#')}|${p}`;
};

export function compare(prev, cur) {
  const fails = (r) => new Map(r.findings.filter((f) => f.outcome === 'fail').map((f) => [keyOf(f), f]));
  const a = fails(prev), b = fails(cur);
  const added = [...b].filter(([k]) => !a.has(k)).map(([, f]) => f);
  const fixed = [...a].filter(([k]) => !b.has(k)).map(([, f]) => f);
  const status = (r) => Object.fromEntries(r.criteria.map((c) => [c.id, c.status]));
  const sa = status(prev), sb = status(cur);
  const changed = cur.criteria.filter((c) => sa[c.id] && sa[c.id] !== sb[c.id]).map((c) => ({ id: c.id, name: c.name, from: sa[c.id], to: sb[c.id] }));
  return { since: prev.testedAt, added, fixed, changed };
}
