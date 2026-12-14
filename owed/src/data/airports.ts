import type { Airport } from '../rules/types.ts';
import raw from './airports.json' with { type: 'json' };

type Row = [string, string, string, string, number, number, number, string];

export const AIRPORTS: readonly Airport[] = (raw as Row[]).map(([code, name, city, country, lat, lon, rank, kw]) => ({
  code, name, city, country, lat, lon, rank, kw
}));

const byCode = new Map(AIRPORTS.map(a => [a.code, a]));

export function airport(code: string): Airport {
  const a = byCode.get(code.toUpperCase());
  if (!a) throw new Error(`unknown airport ${code}`);
  return a;
}

const norm = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function searchAirports(query: string, limit = 6): Airport[] {
  const q = norm(query.trim());
  if (!q) return [];
  const scored: [number, Airport][] = [];
  for (const a of AIRPORTS) {
    const c = norm(a.city);
    const n = norm(a.name);
    let s = 0;
    if (a.code.toLowerCase() === q) s = 100;
    else if (c.startsWith(q)) s = 50;
    else if (n.startsWith(q)) s = 40;
    else if (q.length > 2 && `${c} ${n} ${norm(a.kw)}`.includes(q)) s = 20;
    if (s) scored.push([s + a.rank * 5, a]);
  }
  return scored.sort((x, y) => y[0] - x[0]).slice(0, limit).map(x => x[1]);
}
