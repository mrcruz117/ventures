// Studio expression language.
// Small, safe, side-effect-free. Used for computed fields, rules, guards,
// access filters, defaults, dashboard filters and document templates.
//
//   total > 10000 and status == 'draft'
//   sum(lines, qty * unit_price)
//   count(visits, status == 'arrived' and date >= today() - 30)
//   customer.tier in ['A', 'B']
//   if(payer.name == 'Medicare', 10, 0)
//   days_between(notice_date, today())

import type { Expr } from './types.ts';

export type Node =
  | { k: 'lit'; v: unknown }
  | { k: 'list'; items: Node[] }
  | { k: 'ref'; path: string[] }
  | { k: 'not' | 'neg'; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; fn: string; args: Node[] };

export interface Ctx {
  get(path: string[]): unknown;
  today(): string;
  now?(): string;
  holidays?: string[];
  label?(name: string): unknown;
  scope(r: unknown, extra?: Record<string, unknown>): Ctx | null;
}

interface Token { t: string; v?: unknown }

const OPS: Record<string, number> = {
  or: 1, and: 2,
  '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, in: 4, 'not in': 4,
  '+': 5, '-': 5, '*': 6, '/': 6, '%': 6,
};

export class ExprError extends Error {
  src?: string;
  constructor(msg: string, src?: string) { super(src ? `${msg} in: ${src}` : msg); this.src = src; }
}

function tokenize(src: string): Token[] {
  const toks: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      let j = i; while (j < src.length && /[0-9._]/.test(src[j])) j++;
      toks.push({ t: 'num', v: Number(src.slice(i, j).replace(/_/g, '')) }); i = j; continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      while (j < src.length && src[j] !== c) { if (src[j] === '\\') { j++; } s += src[j]; j++; }
      if (j >= src.length) throw new ExprError('Unterminated string', src);
      toks.push({ t: 'str', v: s }); i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j++;
      const w = src.slice(i, j);
      if (w === 'not' && /^\s+in\b/.test(src.slice(j))) {
        const m = src.slice(j).match(/^\s+in\b/)!; toks.push({ t: 'op', v: 'not in' }); i = j + m[0].length; continue;
      }
      if (w === 'and' || w === 'or' || w === 'in') toks.push({ t: 'op', v: w });
      else if (w === 'not') toks.push({ t: 'not' });
      else if (w === 'true' || w === 'false') toks.push({ t: 'lit', v: w === 'true' });
      else if (w === 'null') toks.push({ t: 'lit', v: null });
      else toks.push({ t: 'id', v: w });
      i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      toks.push({ t: 'op', v: two === '&&' ? 'and' : two === '||' ? 'or' : two }); i += 2; continue;
    }
    if ('<>+-*/%'.includes(c)) { toks.push({ t: 'op', v: c }); i++; continue; }
    if (c === '!') { toks.push({ t: 'not' }); i++; continue; }
    if ('()[],.?:'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw new ExprError(`Unexpected character '${c}'`, src);
  }
  toks.push({ t: 'eof' });
  return toks;
}

export function parse(src: unknown): Node {
  if (typeof src !== 'string') throw new ExprError('Expression must be a string');
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const expect = (t: string): Token => { const k = next(); if (k.t !== t) throw new ExprError(`Expected '${t}'`, src); return k; };

  function primary(): Node {
    const k = next();
    if (k.t === 'num' || k.t === 'str' || k.t === 'lit') return { k: 'lit', v: k.v };
    if (k.t === 'not') return { k: 'not', a: unaryOperand() };
    if (k.t === 'op' && k.v === '-') return { k: 'neg', a: unaryOperand() };
    if (k.t === '(') { const e = expr(0); expect(')'); return e; }
    if (k.t === '[') {
      const items: Node[] = [];
      if (peek().t !== ']') { do { items.push(expr(0)); } while (peek().t === ',' && next()); }
      expect(']'); return { k: 'list', items };
    }
    if (k.t === 'id') {
      if (peek().t === '(') {
        next(); const args: Node[] = [];
        if (peek().t !== ')') { do { args.push(expr(0)); } while (peek().t === ',' && next()); }
        expect(')'); return { k: 'call', fn: k.v as string, args };
      }
      const path = [k.v as string];
      while (peek().t === '.') { next(); path.push(expect('id').v as string); }
      return { k: 'ref', path };
    }
    throw new ExprError(`Unexpected token ${k.t === 'eof' ? 'end of expression' : JSON.stringify(k.v ?? k.t)}`, src as string);
  }
  function unaryOperand(): Node { return primary(); }
  function expr(minPrec: number): Node {
    let left = primary();
    for (;;) {
      const k = peek();
      if (k.t === '?' && minPrec === 0) {
        next(); const a = expr(0); expect(':'); const b = expr(0);
        left = { k: 'call', fn: 'if', args: [left, a, b] }; continue;
      }
      if (k.t !== 'op') break;
      const prec = OPS[k.v as string];
      if (prec === undefined || prec <= minPrec - 1 || prec < minPrec) break;
      next();
      const right = expr(prec + 1);
      left = { k: 'bin', op: k.v as string, a: left, b: right };
    }
    return left;
  }
  const ast = expr(0);
  if (peek().t !== 'eof') throw new ExprError(`Unexpected '${peek().v ?? peek().t}'`, src);
  return ast;
}

const cache = new Map<string, Node>();
export function compile(src: Expr): Node {
  if (src === true || src === false || src == null) return { k: 'lit', v: src ?? null };
  if (typeof src === 'number') return { k: 'lit', v: src };
  let ast = cache.get(src);
  if (!ast) { ast = parse(src); cache.set(src, ast); }
  return ast;
}

// ---------- dates ----------
// Dates are ISO strings 'YYYY-MM-DD'. Arithmetic on dates: date + n days.
const DAY = 86400000;
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(v);
const toMs = (d: string): number => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromMs = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
export const dates = {
  addDays: (d: string, n: number): string => fromMs(toMs(d) + Math.round(n) * DAY),
  between: (a: string, b: string): number => Math.round((toMs(b) - toMs(a)) / DAY),
  addMonths(d: string, n: number): string {
    const dt = new Date(toMs(d)); const day = dt.getUTCDate();
    dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() + n);
    const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(day, last)); return fromMs(dt.getTime());
  },
  weekday: (d: string): number => new Date(toMs(d)).getUTCDay(),
  isDate,
  // Times of day are 'HH:MM' strings, so plain string comparison orders them.
  parseTime(v: unknown): string | null | undefined {
    if (v == null) return null; const s = String(v).trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    const m = s.match(/^(\d{1,2})(?::?(\d{2}))?(a|p|am|pm)?$/); if (!m) return undefined;
    let h = +m[1]; const mi = m[2] ? +m[2] : 0;
    if (m[3]) { if (h < 1 || h > 12) return undefined; h = (h % 12) + (m[3][0] === 'p' ? 12 : 0); }
    if (h > 23 || mi > 59) return undefined;
    return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
  },
  minutes: (t: unknown): number => { const [h, m] = String(t).split(':'); return +h * 60 + +m; },
  fromMinutes: (n: number): string => { n = ((Math.round(n) % 1440) + 1440) % 1440; return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); },
  fmtTime(t: unknown): string { if (!t) return ''; const n = dates.minutes(t); const h = Math.floor(n / 60), m = n % 60; return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; },
};

// ---------- evaluation ----------
// ctx: { get(path[]) -> value, related(name) -> rows[] , scope(row) -> ctx, today, user }
function truthy(v: unknown): boolean { return !(v === null || v === undefined || v === false || v === 0 || v === '' || (Array.isArray(v) && v.length === 0)); }
function num(v: unknown): number { return v === null || v === undefined || v === '' ? 0 : Number(v); }

function cmp(op: string, a: unknown, b: unknown): boolean | undefined {
  if (a === undefined) a = null; if (b === undefined) b = null;
  if (op === '==') return a === b || (a != null && b != null && String(a) === String(b) && typeof a !== 'boolean' && typeof b !== 'boolean');
  if (op === '!=') return !cmp('==', a, b);
  if (a === null || b === null) return false;
  if (typeof a === 'number' || typeof b === 'number') { a = Number(a); b = Number(b); }
  const x = a as number, y = b as number;
  switch (op) { case '<': return x < y; case '<=': return x <= y; case '>': return x > y; case '>=': return x >= y; }
}

type Fn = (ctx: Ctx, ...args: never[]) => unknown;
const FNS: Record<string, Fn | null> = {
  if: null, // lazy, handled in evalNode
  coalesce: null,
  today: (ctx: Ctx) => ctx.today(),
  now: (ctx: Ctx) => ctx.now ? ctx.now() : new Date().toISOString(),
  days: (_ctx: Ctx, n: unknown) => num(n),
  add_days: (_ctx: Ctx, d: string, n: unknown) => (d ? dates.addDays(d, num(n)) : null),
  add_months: (_ctx: Ctx, d: string, n: unknown) => (d ? dates.addMonths(d, num(n)) : null),
  days_between: (_ctx: Ctx, a: string, b: string) => (a && b ? dates.between(a, b) : null),
  days_until: (ctx: Ctx, d: string) => (d ? dates.between(ctx.today(), d) : null),
  days_since: (ctx: Ctx, d: string) => (d ? dates.between(d, ctx.today()) : null),
  business_day_before: (ctx: Ctx, d: string) => { if (!d) return null; let x = d; while ([0, 6].includes(dates.weekday(x)) || (ctx.holidays || []).includes(x)) x = dates.addDays(x, -1); return x; },
  year: (_ctx: Ctx, d: unknown) => (d ? +String(d).slice(0, 4) : null),
  month: (_ctx: Ctx, d: unknown) => (d ? String(d).slice(0, 7) : null),
  week: (_ctx: Ctx, d: string) => { if (!d) return null; const ms = toMs(d); const wd = (new Date(ms).getUTCDay() + 6) % 7; return fromMs(ms - wd * DAY); },
  round: (_ctx: Ctx, v: unknown, n: unknown = 0) => { const f = 10 ** num(n); return Math.round(num(v) * f) / f; },
  floor: (_ctx: Ctx, v: unknown) => Math.floor(num(v)),
  ceil: (_ctx: Ctx, v: unknown) => Math.ceil(num(v)),
  abs: (_ctx: Ctx, v: unknown) => Math.abs(num(v)),
  min: null, max: null, // overloaded: aggregate or scalar
  lower: (_ctx: Ctx, s: unknown) => (s == null ? '' : String(s).toLowerCase()),
  upper: (_ctx: Ctx, s: unknown) => (s == null ? '' : String(s).toUpperCase()),
  concat: (_ctx: Ctx, ...a: unknown[]) => a.map((x) => (x == null ? '' : x)).join(''),
  contains: (_ctx: Ctx, s: unknown, sub: unknown) => (s == null ? false : String(s).toLowerCase().includes(String(sub).toLowerCase())),
  starts_with: (_ctx: Ctx, s: unknown, sub: unknown) => (s == null ? false : String(s).toLowerCase().startsWith(String(sub).toLowerCase())),
  len: (_ctx: Ctx, s: unknown) => (s == null ? 0 : Array.isArray(s) ? s.length : String(s).length),
  is_blank: (_ctx: Ctx, v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0),
  money: (_ctx: Ctx, v: unknown) => (v == null ? '' : '$' + num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })),
  pct: (_ctx: Ctx, v: unknown, n: unknown = 0) => (v == null ? '' : (num(v) * 100).toFixed(num(n)) + '%'),
  fmt_date: (_ctx: Ctx, d: unknown) => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-'); return `${+m}/${+dd}/${y}`; },
  add_minutes: (_ctx: Ctx, t: unknown, n: unknown) => (t ? dates.fromMinutes(dates.minutes(t) + num(n)) : null),
  minutes_between: (_ctx: Ctx, a: unknown, b: unknown) => (a && b ? dates.minutes(b) - dates.minutes(a) : null),
  fmt_time: (_ctx: Ctx, t: unknown) => dates.fmtTime(t),
  label: (ctx: Ctx, field: string) => ctx.label ? ctx.label(field) : field,
};
// Aggregates take (collection, perRowExpr?) where perRowExpr is evaluated in each row's scope.
const AGG = new Set(['count', 'sum', 'avg', 'min', 'max', 'any', 'all', 'first', 'last', 'filter', 'pluck', 'count_distinct']);

function evalNode(n: Node, ctx: Ctx): unknown {
  switch (n.k) {
    case 'lit': return n.v;
    case 'list': return n.items.map((x) => evalNode(x, ctx));
    case 'ref': return ctx.get(n.path);
    case 'not': return !truthy(evalNode(n.a, ctx));
    case 'neg': return -num(evalNode(n.a, ctx));
    case 'bin': {
      if (n.op === 'and') return truthy(evalNode(n.a, ctx)) && truthy(evalNode(n.b, ctx));
      if (n.op === 'or') { const a = evalNode(n.a, ctx); return truthy(a) ? true : truthy(evalNode(n.b, ctx)); }
      const a = evalNode(n.a, ctx), b = evalNode(n.b, ctx);
      switch (n.op) {
        case '+':
          if (isDate(a) && typeof b === 'number') return dates.addDays(a, b);
          if (typeof a === 'string' && typeof b === 'string' && !isDate(a)) return a + b;
          return num(a) + num(b);
        case '-':
          if (isDate(a) && typeof b === 'number') return dates.addDays(a, -b);
          if (isDate(a) && isDate(b)) return dates.between(b, a);
          return num(a) - num(b);
        case '*': return num(a) * num(b);
        case '/': return num(b) === 0 ? null : num(a) / num(b);
        case '%': return num(b) === 0 ? null : num(a) % num(b);
        case 'in': return Array.isArray(b) ? b.some((x) => cmp('==', a, x)) : typeof b === 'string' ? b.includes(a as string) : false;
        case 'not in': return !(Array.isArray(b) ? b.some((x) => cmp('==', a, x)) : false);
        default: return cmp(n.op, a, b);
      }
    }
    case 'call': {
      const { fn, args } = n;
      if (fn === 'if') {
        for (let i = 0; i + 1 < args.length; i += 2) if (truthy(evalNode(args[i], ctx))) return evalNode(args[i + 1], ctx);
        return args.length % 2 ? evalNode(args[args.length - 1], ctx) : null;
      }
      if (fn === 'coalesce') { for (const a of args) { const v = evalNode(a, ctx); if (v !== null && v !== undefined && v !== '') return v; } return null; }
      if (AGG.has(fn) && args.length >= 1 && (args[0].k === 'ref' || args[0].k === 'call') && (fn !== 'min' && fn !== 'max' || args.length <= 3)) {
        const coll = evalNode(args[0], ctx);
        if (Array.isArray(coll) && (args[0].k === 'ref' || coll.every((r) => r && typeof r === 'object'))) {
          return aggregate(fn, coll as object[], args[1], args[2], ctx);
        }
        if (fn === 'min' || fn === 'max') { const vals = args.map((a) => evalNode(a, ctx)).filter((v) => v != null) as number[]; return vals.length ? vals.reduce((x, y) => (fn === 'min' ? (y < x ? y : x) : (y > x ? y : x))) : null; }
        if (fn === 'count' && coll == null) return 0;
      }
      if (fn === 'min' || fn === 'max') {
        const vals = args.map((a) => evalNode(a, ctx)).filter((v) => v != null) as number[];
        if (!vals.length) return null;
        return vals.reduce((x, y) => (fn === 'min' ? (y < x ? y : x) : (y > x ? y : x)));
      }
      const f = FNS[fn];
      if (!f) throw new ExprError(`Unknown function ${fn}()`);
      return (f as (ctx: Ctx, ...a: unknown[]) => unknown)(ctx, ...args.map((a) => evalNode(a, ctx)));
    }
  }
  throw new ExprError('Bad node ' + (n as Node).k);
}

function aggregate(fn: string, rows: object[], perRow: Node | undefined, perRow2: Node | undefined, ctx: Ctx): unknown {
  const scoped = (r: object, e: Node) => evalNode(e, ctx.scope(r)!);
  switch (fn) {
    case 'count': return perRow ? rows.filter((r) => truthy(scoped(r, perRow))).length : rows.length;
    case 'filter': return perRow ? rows.filter((r) => truthy(scoped(r, perRow))) : rows;
    case 'any': return perRow ? rows.some((r) => truthy(scoped(r, perRow))) : rows.length > 0;
    case 'all': return perRow ? rows.every((r) => truthy(scoped(r, perRow))) : true;
    case 'first': case 'last': {
      const list = fn === 'last' ? [...rows].reverse() : rows;
      const hit = perRow ? list.find((r) => truthy(scoped(r, perRow))) : list[0];
      return hit === undefined ? null : perRow2 ? scoped(hit, perRow2) : hit;
    }
    case 'pluck': return rows.map((r) => scoped(r, perRow!));
    case 'count_distinct': return new Set(rows.map((r) => scoped(r, perRow!))).size;
    default: {
      // sum/avg/min/max(coll, valueExpr, whereExpr?)
      let list = rows;
      if (perRow2) list = list.filter((r) => truthy(scoped(r, perRow2)));
      const vals = list.map((r) => (perRow ? scoped(r, perRow) : r)).filter((v) => v !== null && v !== undefined && v !== '') as number[];
      if (fn === 'sum') return vals.reduce((s, v) => s + num(v), 0);
      if (!vals.length) return null;
      if (fn === 'avg') return vals.reduce((s, v) => s + num(v), 0) / vals.length;
      return vals.reduce((x, y) => (fn === 'min' ? (y < x ? y : x) : (y > x ? y : x)));
    }
  }
}

export function evaluate(src: Expr, ctx: Ctx): unknown {
  try { return evalNode(compile(src), ctx); }
  catch (e) { if (e instanceof ExprError && !e.src && typeof src === 'string') throw new ExprError(e.message, src); throw e; }
}
export { truthy };

// Static analysis: collect identifier paths and function names used.
export interface PathRef { path: string[]; scoped: string[] | null; collection?: boolean }
export function refs(src: Expr): { paths: PathRef[]; fns: string[]; aggregates: string[][] } {
  const out: { paths: PathRef[]; fns: string[]; aggregates: string[][] } = { paths: [], fns: [], aggregates: [] };
  const walk = (n: Node | undefined, inAgg: string[] | null): void => {
    if (!n) return;
    if (n.k === 'ref') out.paths.push({ path: n.path, scoped: inAgg || null });
    else if (n.k === 'call') {
      out.fns.push(n.fn);
      if (AGG.has(n.fn) && n.args[0]?.k === 'ref') {
        out.paths.push({ path: n.args[0].path, collection: true, scoped: inAgg || null });
        const coll = n.args[0].path;
        n.args.slice(1).forEach((a) => walk(a, coll));
        out.aggregates.push(coll);
      } else n.args.forEach((a) => walk(a, inAgg));
    } else if (n.k === 'bin') { walk(n.a, inAgg); walk(n.b, inAgg); }
    else if (n.k === 'not' || n.k === 'neg') walk(n.a, inAgg);
    else if (n.k === 'list') n.items.forEach((x) => walk(x, inAgg));
  };
  walk(compile(src), null);
  return out;
}
export const KNOWN_FUNCTIONS = new Set([...Object.keys(FNS), ...AGG]);

// Template rendering: "Dear {{patient.first_name}}," and blocks:
//   {{#each lines}} ... {{/each}}   {{#if expr}} ... {{else}} ... {{/if}}
type TNode = { kind: 'root' | 'each' | 'if'; expr?: string; children: TNode[]; alt?: null } | { kind: 'text'; v: string } | { kind: 'else' } | { kind: 'expr'; expr: string };
type Block = Extract<TNode, { children: TNode[] }>;
export function renderTemplate(tpl: string, ctx: Ctx, escape: (s: string) => string = (s) => s): string {
  const re = /\{\{\s*(#each|#if|\/each|\/if|else)?\s*([^}]*?)\s*\}\}/g;
  // build tree
  const root: Block = { kind: 'root', children: [] }; const stack: Block[] = [root]; let last = 0, m;
  while ((m = re.exec(tpl))) {
    const top = stack[stack.length - 1];
    if (m.index > last) top.children.push({ kind: 'text', v: tpl.slice(last, m.index) });
    last = re.lastIndex;
    const [, tag, body] = m;
    if (tag === '#each' || tag === '#if') { const node: Block = { kind: tag === '#each' ? 'each' : 'if', expr: body, children: [], alt: null }; top.children.push(node); stack.push(node); }
    else if (tag === 'else') top.children.push({ kind: 'else' });
    else if (tag === '/each' || tag === '/if') stack.pop();
    else top.children.push({ kind: 'expr', expr: body });
  }
  if (last < tpl.length) root.children.push({ kind: 'text', v: tpl.slice(last) });
  const render = (nodes: TNode[], c: Ctx): string => nodes.map((n) => {
    if (n.kind === 'text') return n.v;
    if (n.kind === 'expr') { const v = evaluate(n.expr, c); return escape(v == null ? '' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v)); }
    if (n.kind === 'each') { const rows = (evaluate(n.expr, c) || []) as unknown[]; return rows.map((r, i) => render(n.children, c.scope(r, { index: i + 1 })!)).join(''); }
    if (n.kind === 'if') { const [yes, no] = splitElse(n); return truthy(evaluate(n.expr, c)) ? render(yes, c) : render(no, c); }
    return '';
  }).join('');
  return render(root.children, ctx);
}
function splitElse(n: Block): [TNode[], TNode[]] {
  const i = n.children.findIndex((c) => c.kind === 'else');
  return i < 0 ? [n.children, []] : [n.children.slice(0, i), n.children.slice(i + 1)];
}
