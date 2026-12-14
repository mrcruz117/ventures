import type { Day } from './types.ts';

const MS = 86_400_000;

export function dayOf(y: number, m: number, d: number): Day | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2200) return null;
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCMonth() !== m - 1) return null;
  return Math.round(t / MS);
}

export function localToday(now: Date = new Date()): Day {
  return dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate()) ?? 0;
}

export function toDate(day: Day): Date {
  return new Date(day * MS);
}

export function isoDay(day: Day): string {
  return toDate(day).toISOString().slice(0, 10);
}

export function fmtDay(day: Day, withYear = true): string {
  return toDate(day).toLocaleDateString('en-US', withYear ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const MONTHS: Record<string, number> = {
  jan: 1, ene: 1, gen: 1, jän: 1, jaen: 1, janv: 1,
  feb: 2, fev: 2, fév: 2, févr: 2, fevr: 2,
  mar: 3, mär: 3, maer: 3, mrz: 3,
  apr: 4, abr: 4, avr: 4,
  may: 5, mai: 5, mag: 5, mayo: 5,
  jun: 6, giu: 6, juin: 6,
  jul: 7, lug: 7, juil: 7,
  aug: 8, ago: 8, aou: 8, aoû: 8, août: 8,
  sep: 9, set: 9, sept: 9,
  oct: 10, okt: 10, ott: 10,
  nov: 11,
  dec: 12, dez: 12, dic: 12, déc: 12,
};

function monthFromWord(w: string): number | null {
  const s = w.toLowerCase().replace(/\.$/, '');
  for (const len of [5, 4, 3]) {
    const v = MONTHS[s.slice(0, len)];
    if (v && (len === 3 || s.length >= len)) return v;
  }
  return null;
}

export type DateOrder = 'mdy' | 'dmy';

interface Parts { a: number; b: number; y: number; sep: string }

function numericParts(v: string): Parts | null {
  const m = v.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})\b/);
  if (!m) return null;
  const yRaw = Number(m[4]);
  return { a: Number(m[1]), b: Number(m[3]), y: yRaw < 100 ? 2000 + yRaw : yRaw, sep: m[2] ?? '/' };
}

export function detectOrder(values: Iterable<string>): DateOrder {
  let dotted = 0;
  for (const raw of values) {
    const p = numericParts(raw.trim());
    if (!p) continue;
    if (p.a > 12) return 'dmy';
    if (p.b > 12) return 'mdy';
    if (p.sep === '.') dotted++;
  }
  return dotted > 0 ? 'dmy' : 'mdy';
}

export function parseDay(raw: string, order: DateOrder = 'mdy'): Day | null {
  const v = raw.trim();
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return dayOf(Number(m[1]), Number(m[2]), Number(m[3]));
  const p = numericParts(v);
  if (p) return order === 'dmy' ? dayOf(p.y, p.b, p.a) : dayOf(p.y, p.a, p.b);
  m = v.match(/^([A-Za-zÀ-ÿ]+\.?)\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) {
    const mo = monthFromWord(m[1] ?? '');
    if (mo) return dayOf(Number(m[3]), mo, Number(m[2]));
  }
  m = v.match(/^(\d{1,2})\.?\s+([A-Za-zÀ-ÿ]+\.?)\s+(\d{4})/);
  if (m) {
    const mo = monthFromWord(m[2] ?? '');
    if (mo) return dayOf(Number(m[3]), mo, Number(m[1]));
  }
  return null;
}
