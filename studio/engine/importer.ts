// Spreadsheet import: messy CSV in, clean records out, with a row-by-row report.
import { StudioError } from './runtime.ts';
import { dates } from './expr.ts';
import type { App, UserRef } from './runtime.ts';
import type { Field, ImportDef, Row } from './types.ts';

export interface ImportIssue { line: number; level: 'skip' | 'dup' | 'error' | 'fix'; message: string }
export interface ImportReport { entity: string; total: number; created: number; updated: number; skipped: number; duplicates: number; issues: ImportIssue[]; columns: Record<string, string>; unmapped: string[] }

export function parseCSV(text: string): { header: string[]; rows: Record<string, string>[] } {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter((r) => r.some((x) => x.trim() !== ''));
  const header = (clean.shift() || []).map((h) => h.trim());
  return { header, rows: clean.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}

const norm = (s: unknown): string => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const BLANK = new Set(['', 'n/a', 'na', 'none', '-', '--', 'tbd', 'null', '?', 'unknown']);
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

export function parseMoney(v: unknown): number | null | undefined {
  if (v == null) return null; let s = String(v).trim().toLowerCase();
  if (BLANK.has(s)) return null;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-');
  s = s.replace(/[()$,\s-]/g, '').replace(/usd/, '');
  let mult = 1; if (s.endsWith('k')) { mult = 1000; s = s.slice(0, -1); }
  const m = s.match(/-?\d*\.?\d+/); if (!m) return undefined;
  return (neg ? -1 : 1) * Number(m[0]) * mult;
}
export function parseDate(v: unknown, { dmy = false, year = new Date().getFullYear() }: { dmy?: boolean; year?: number } = {}): string | null | undefined {
  if (v == null) return null; const s = String(v).trim();
  if (BLANK.has(s.toLowerCase())) return null;
  let m;
  const pad = (n: number) => String(n).padStart(2, '0');
  const mk = (y: number, mo: number, d: number) => { if (y < 100) y += y + 2000 > year + 10 ? 1900 : 2000; if (mo < 1 || mo > 12 || d < 1 || d > 31) return undefined; return `${y}-${pad(mo)}-${pad(d)}`; };
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return mk(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/))) {
    let a = +m[1], b = +m[2]; const y = m[3] ? +m[3] : year;
    if (a > 12 || (dmy && b <= 12)) [a, b] = [b, a];
    return mk(y, a, b);
  }
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?$/))) { const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] || MONTHS[m[1].slice(0, 3).toLowerCase()]; return mo ? mk(m[3] ? +m[3] : year, mo, +m[2]) : undefined; }
  if ((m = s.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/))) { const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] || MONTHS[m[1].slice(0, 3).toLowerCase()]; return mo ? mk(+m[2], mo, 1) : undefined; }
  if ((m = s.match(/^(\d{1,2})\/(\d{4})$/))) return mk(+m[2], +m[1], 1);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s*(\d{4})?$/))) { const mo = MONTHS[m[2].slice(0, 3).toLowerCase()]; return mo ? mk(m[3] ? +m[3] : year, mo, +m[1]) : undefined; }
  return undefined;
}
export function parseBool(v: unknown): boolean | null | undefined {
  const s = String(v ?? '').trim().toLowerCase();
  if (BLANK.has(s)) return null;
  if (['y', 'yes', 'true', 'x', '1', 'si', 'sí', '✓', 'done'].includes(s)) return true;
  if (['n', 'no', 'false', '0'].includes(s)) return false;
  return undefined;
}

// import definition:
// { id, label, entity, columns: { field: ['Header', 'Alt header'] | {from:[...], when, patterns:[[regex, '$1']], map:{raw:val}, default, person} }, key: [fields], merge: 'fill' (duplicates only fill blanks; default: later rows win), dmy, year, skip_if: expr }
export function runImport(app: App, user: UserRef, def: ImportDef, csvText: string, { dryRun = false } = {}): ImportReport {
  const ent = app.entity(def.entity);
  const { header, rows } = parseCSV(csvText);
  const hmap = new Map(header.map((h) => [norm(h), h]));
  const colFor: Record<string, string> = {};
  for (const f of ent.fields) {
    if (f.formula) continue;
    const spec = def.columns?.[f.id];
    const cands = spec ? (Array.isArray(spec) ? spec : spec.from || []) : [f.label, f.id];
    const hit = cands.map(norm).find((c) => hmap.has(c));
    if (hit) colFor[f.id] = hmap.get(hit)!;
  }
  const report: ImportReport = { entity: ent.id, total: rows.length, created: 0, updated: 0, skipped: 0, duplicates: 0, issues: [], columns: colFor, unmapped: header.filter((h) => !Object.values(colFor).includes(h)) };
  const seenKeys = new Map<string, number>();
  const existingByKey = new Map<string, Row>();
  if (def.key) for (const r of app.store.all(ent.id)) existingByKey.set(def.key.map((k) => norm(r[k])).join('|'), r);
  rows.forEach((raw, i) => {
    const line = i + 2; const vals: Record<string, unknown> = {}; const notes: string[] = [];
    for (const [fid, col] of Object.entries(colFor)) {
      const f = ent.fieldMap[fid]; const spec = def.columns?.[fid];
      let v: unknown = raw[col];
      if (spec && !Array.isArray(spec) && spec.when && !new RegExp(spec.when, 'i').test(String(v || ''))) continue;
      if (spec && !Array.isArray(spec) && spec.patterns && v != null && v !== '') { for (const [re, rep] of spec.patterns) { const mm = new RegExp(re, 'i').exec(String(v)); if (mm) { v = String(rep).replace(/\$(\d)/g, (_, n) => mm[+n] ?? ''); break; } } }
      if (spec && !Array.isArray(spec) && spec.map) { const mk = Object.keys(spec.map).find((k) => norm(k) === norm(v)); if (mk !== undefined) v = spec.map[mk]; }
      if (spec && !Array.isArray(spec) && spec.person && v) v = personName(v);
      const out = coerceLoose(app, f, v, def);
      if (out === undefined) { notes.push(`${f.label}: couldn't read "${v}"`); continue; }
      if (out !== null) vals[fid] = out;
    }
    for (const [fid, spec] of Object.entries(def.columns || {})) if (!Array.isArray(spec) && spec.default !== undefined && vals[fid] == null) vals[fid] = spec.default;
    for (const [fid, v] of Object.entries(def.set || {})) vals[fid] = v;
    if (def.key) {
      const k = def.key.map((x) => norm(vals[x])).join('|');
      if (def.key.some((x) => vals[x] == null)) { report.skipped++; report.issues.push({ line, level: 'skip', message: `Missing ${def.key.map((x) => ent.fieldMap[x].label).join(' / ')}` }); return; }
      if (seenKeys.has(k)) { report.duplicates++; report.issues.push({ line, level: 'dup', message: `Duplicate of line ${seenKeys.get(k)}, merged` }); }
      seenKeys.set(k, seenKeys.get(k) || line);
      const ex = existingByKey.get(k);
      if (ex) {
        if (def.merge === 'fill') for (const k of Object.keys(vals)) if (ex[k] != null && ex[k] !== '') delete vals[k];
        if (!dryRun) { try { app.update(user, ent.id, ex.id, vals, { system: true }); } catch (e) { report.issues.push({ line, level: 'error', message: e instanceof Error ? e.message : String(e) }); return; } }
        report.updated++; notes.forEach((n) => report.issues.push({ line, level: 'fix', message: n })); return;
      }
    }
    if (dryRun) { report.created++; notes.forEach((n) => report.issues.push({ line, level: 'fix', message: n })); return; }
    try {
      const wf = ent.workflow; const status = wf ? vals[wf.field] : null;
      const res = app.create(user, ent.id, vals, { system: true, skipAutomations: true });
      if (def.key) existingByKey.set(def.key.map((x) => norm(vals[x])).join('|'), app.store.get(ent.id, res.record.id)!);
      report.created++;
      void status;
      notes.forEach((n) => report.issues.push({ line, level: 'fix', message: n }));
    } catch (e) {
      report.skipped++; report.issues.push({ line, level: 'error', message: (e instanceof StudioError && e.details?.errors?.map((x) => x.message).join('; ')) || (e instanceof Error ? e.message : String(e)) });
    }
  });
  return report;
}

// 'TORRES, ANA' / 'TORRES, Ana' / 'torres, ana' -> 'Ana Torres'.
export function personName(v: unknown): string {
  let s = String(v).trim().replace(/\s+/g, ' ');
  const m = s.match(/^([^,]+),\s*(.+)$/); if (m) s = `${m[2]} ${m[1]}`;
  const tc = (w: string) => w.toLowerCase().replace(/(^|['-])\p{L}/gu, (c) => c.toUpperCase());
  if (s === s.toLowerCase()) s = s.split(' ').map(tc).join(' ');
  else s = s.split(' ').map((w) => (w.length > 1 && w === w.toUpperCase() && /\p{L}/u.test(w) ? tc(w) : w)).join(' ');
  return s;
}
function coerceLoose(app: App, f: Field, v: unknown, def: ImportDef): unknown {
  if (v == null) return null;
  const s = String(v).trim();
  if (BLANK.has(s.toLowerCase()) && f.type !== 'text' && f.type !== 'longtext') return null;
  if (s === '') return null;
  switch (f.type) {
    case 'money': case 'number': case 'percent': case 'integer': {
      let n = parseMoney(s); if (n == null) return n;
      if (f.type === 'percent' && (s.includes('%') || n > 1)) n = n / 100;
      return f.type === 'integer' ? Math.round(n) : n;
    }
    case 'date': return parseDate(s, def);
    case 'time': return dates.parseTime(s);
    case 'bool': return parseBool(s);
    case 'enum': {
      const n = norm(s);
      const o = f.options!.find((o) => norm(o.id) === n || norm(o.label) === n || (o.aliases || []).some((a) => norm(a) === n))
        || f.options!.find((o) => (o.aliases || []).some((a) => n.includes(norm(a))) || n.startsWith(norm(o.label)));
      return o ? o.id : undefined;
    }
    case 'ref': {
      const target = app.entity(f.ref!); const n = norm(s);
      const all = app.store.all(target.id);
      const keys = (r: Row) => [r.id, app.title(target, r), r.name, ...(target.match || []).map((m) => r[m])].filter(Boolean).map(norm);
      let hit = all.find((r) => keys(r).includes(n));
      if (!hit) { const c = all.filter((r) => keys(r).some((k) => k.length > 2 && n.length > 2 && (k.startsWith(n) || n.startsWith(k)))); if (c.length === 1) hit = c[0]; }
      if (!hit) { const c = all.filter((r) => keys(r).some((k) => lev(k, n) <= Math.min(2, Math.floor(n.length / 5)))); if (c.length === 1) hit = c[0]; }
      if (!hit) {
        const words = (x: unknown) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1);
        const vw = words(s);
        const c = all.filter((r) => [app.title(target, r), r.name].filter(Boolean).some((k) => { const kw = words(k); return vw.length && vw.every((w) => kw.includes(w)); }));
        if (c.length === 1) hit = c[0];
      }
      return hit ? hit.id : undefined;
    }
    case 'multi': return s.split(/\s*[,;/]\s*/).filter(Boolean);
    default: return s;
  }
}
function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export { StudioError };
