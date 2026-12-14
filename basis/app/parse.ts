import type { Status } from './engine.ts';

export type Figure = 'tax' | 'penalty' | 'interest' | 'total';
export interface ParsedItem {
  id: string; form: string; payer: string; amount: number | null; term: string; withheld: number;
  basisReported?: number | null; qualified?: number | null; early?: boolean;
}
export interface Parsed {
  kind: string; year: number | null; noticeDate: string; dueDate: string; ssnLast4: string;
  proposed: Partial<Record<Figure, number>>; items: ParsedItem[];
  status?: Status; name?: string; returnFigures?: { agi?: number; ti?: number; tax?: number };
}
type Draft = Omit<ParsedItem, 'id'> & { id?: string; fallback?: number };
export interface PdfTextItem { str: string; transform: number[]; width?: number }
export type VisionNotice = Record<string, unknown> & { proposed?: Record<string, unknown>; items?: Record<string, unknown>[] };

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const FORM_RE = /\b(W-?2|1099-?(?:B|K|NEC|MISC|INT|DIV|R|G|OID)|SSA-?1099|RRB-?1099)\b/i;
const DATE_RE = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})/i;

function toISO(m: string[] | null): string {
  if (!m) return '';
  const mo = MONTHS.indexOf((m[1] ?? '').toLowerCase()) + 1;
  return `${m[3]}-${String(mo).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
}

export function money(s: string): number[] {
  const out: number[] = [];
  const re = /\$\s?(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{2}))?|(?<![\d\-\/])(\d{1,3}(?:,\d{3})+)\.(\d{2})(?!\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const whole = (m[1] || m[3] || '').replace(/,/g, '');
    out.push(parseFloat(whole + '.' + (m[2] || m[4] || '00')));
  }
  return out;
}

function formKey(tok: string): string | null {
  const t = tok.toUpperCase().replace(/\s/g, '');
  if (/^W-?2$/.test(t)) return 'W2';
  if (/SSA|RRB/.test(t)) return 'SSA';
  const m = t.match(/1099-?([A-Z]+)/);
  if (!m) return null;
  const k = m[1] ?? '';
  return k === 'OID' ? 'INT' : k;
}

const LABEL_AMOUNT = /(proceeds|gross|compensation|interest income|interest|dividends|wages|distribution|benefits|payments|unemployment|other income|amount reported|reported to (the )?irs)/i;

function cleanPayer(s: string): string {
  return s
    .replace(FORM_RE, '')
    .replace(/^\s*form\b/i, '')
    .replace(/payer('s)?\s*(id|tin)[\s:#]*[X\d\-\*]+/ig, '')
    .replace(/account[\s:#]*[X\d\-\*]+/ig, '')
    .replace(/\$.*$/, '')
    .replace(/\b(wages|gross|total|net benefits|nonemployee|interest income|proceeds|distribution|ordinary dividends|unemployment)\b.*$/i, '')
    .replace(/\b(payer|from)\s*:/ig, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s:,\-–]+|[\s:,\-–]+$/g, '')
    .trim();
}

export function parseNotice(text: unknown): Parsed {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/ /g, ' ').trimEnd());
  const all = lines.join('\n');
  const out: Parsed = { kind: '', year: null, noticeDate: '', dueDate: '', ssnLast4: '', proposed: {}, items: [] };
  if (/CP\s?2000/i.test(all)) out.kind = 'CP2000';
  else if (/CP\s?2501/i.test(all)) out.kind = 'CP2501';
  const y = all.match(/tax\s+year[:\s]*(20\d\d)/i) || all.match(/(20\d\d)\s+(?:form\s+)?1040/i);
  if (y) out.year = Number(y[1]);
  const nd = all.match(new RegExp('notice\\s+date[:\\s]*' + DATE_RE.source, 'i'));
  if (nd) out.noticeDate = toISO(nd.slice(0));
  const dd = all.match(new RegExp('(?:respond\\s+by|response\\s+due(?:\\s+date)?|amount\\s+due\\s+by|reply\\s+by)[:\\s]*' + DATE_RE.source, 'i'));
  if (dd) out.dueDate = toISO(dd.slice(0));
  const ssn = all.match(/(?:XXX|\*\*\*)-?(?:XX|\*\*)-?(\d{4})/i);
  if (ssn) out.ssnLast4 = ssn[1] ?? '';

  const fs = all.match(/filing\s+status[:\s]+(single|married\s+filing\s+jointly|married\s+filing\s+separately|head\s+of\s+household|qualifying\s+(?:surviving\s+spouse|widow))/i);
  if (fs) { const t = (fs[1] ?? '').toLowerCase(); out.status = /jointly/.test(t) ? 'mfj' : /separately/.test(t) ? 'mfs' : /head/.test(t) ? 'hoh' : /qualifying/.test(t) ? 'qss' : 'single'; }
  const tl = lines.map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < tl.length - 1; i++) {
    const a = tl[i] ?? '', b = tl[i + 1] ?? '';
    if (/^[A-Z][A-Z'.\-]+(?: [A-Z][A-Z'.\-]*){1,3}$/.test(a) && /^\d+\s+\S/.test(b) && !/NOTICE|IRS|SAMPLE|TAX/.test(a)) { out.name = a.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()); break; }
  }
  const rf: NonNullable<Parsed['returnFigures']> = out.returnFigures = {};
  for (const l of lines) {
    const amts = money(l);
    const a0 = amts[0], v = amts[amts.length - 1];
    if (a0 === undefined || v === undefined) continue;
    if (/adjusted\s+gross\s+income/i.test(l) && rf.agi == null) rf.agi = a0;
    if (/^\s*taxable\s+income/i.test(l) && rf.ti == null && amts.length > 1) rf.ti = a0;
    if (/^\s*tax\s+(shown|per)/i.test(l) && rf.tax == null && amts.length > 1) rf.tax = a0;
    if (/increase\s+in\s+tax|proposed\s+tax\s+(increase|change)|tax\s+increase/i.test(l) && out.proposed.tax == null) out.proposed.tax = v;
    else if (/penalt/i.test(l) && !/interest/i.test(l) && out.proposed.penalty == null && !FORM_RE.test(l)) out.proposed.penalty = v;
    else if (/^\s*interest\b(?!\s+income)/i.test(l) && out.proposed.interest == null) out.proposed.interest = v;
    else if (/(proposed\s+)?amount\s+(you\s+)?(owe|due)/i.test(l) && out.proposed.total == null) out.proposed.total = v;
  }

  let cur: Draft | null = null;
  const flush = (): void => {
    if (!cur) return;
    if (cur.amount == null && cur.fallback != null) cur.amount = cur.fallback;
    delete cur.fallback;
    if (cur.amount != null) out.items.push({ ...cur, id: '' });
    cur = null;
  };
  const stop = /^(changes to your|tax computation|how we|what you need|summary|if you agree|if you don.t agree|page \d)/i;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    const fm = l.match(FORM_RE);
    const fk = fm ? formKey(fm[0]) : null;
    if (fm && !/1040/.test(fm[0]) && fk) {
      flush();
      cur = { form: fk, payer: cleanPayer(l), amount: null, term: '', withheld: 0 };
      scanLine(cur, l, true);
      continue;
    }
    if (!cur) continue;
    if (stop.test(l)) { flush(); continue; }
    if (!cur.payer) { const p = cleanPayer(l); if (p && !money(l).length) { cur.payer = p; continue; } }
    scanLine(cur, l, false);
  }
  flush();
  out.items.forEach((it, i) => { it.id = 'n' + (i + 1); if (!it.payer) it.payer = 'Payer ' + (i + 1); });
  return out;
}

function scanLine(cur: Draft, l: string, first: boolean): void {
  if (/long[\s-]?term/i.test(l)) cur.term = 'long';
  else if (/short[\s-]?term/i.test(l)) cur.term = 'short';
  if (cur.form === 'R' && /(early|code\s*1\b)/i.test(l)) cur.early = true;
  const re = /\$\s?(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{2}))?|(?<![\d\-\/])(\d{1,3}(?:,\d{3})+)\.(\d{2})(?!\d)/g;
  let m: RegExpExecArray | null, prev = 0;
  while ((m = re.exec(l))) {
    const v = parseFloat((m[1] || m[3] || '').replace(/,/g, '') + '.' + (m[2] || m[4] || '00'));
    const label = l.slice(prev, m.index);
    prev = m.index + m[0].length;
    if (/withh?eld/i.test(label)) { cur.withheld = v; continue; }
    if (/qualified\s+dividends/i.test(label)) { cur.qualified = v; continue; }
    const lb = label.replace(/cost basis not reported( to (the )?irs)?/i, '');
    if (/(cost|basis)/i.test(lb) && !/proceeds/i.test(lb)) { cur.basisReported = v; continue; }
    if (/(shown on (your )?return|you reported|difference|per return)/i.test(label)) continue;
    if (cur.amount == null && (LABEL_AMOUNT.test(label) || first)) { cur.amount = v; continue; }
    if (cur.amount == null && cur.fallback == null) cur.fallback = v;
  }
}

export function linesFromPdfItems(items: PdfTextItem[]): string {
  const rows: { y: number; parts: { x: number; s: string; w: number }[] }[] = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const x = it.transform[4] ?? 0, y = it.transform[5] ?? 0;
    let r = rows.find(r => Math.abs(r.y - y) < 3);
    if (!r) { r = { y, parts: [] }; rows.push(r); }
    r.parts.push({ x, s: it.str, w: it.width || 0 });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => {
    r.parts.sort((a, b) => a.x - b.x);
    let s = '', end: number | null = null;
    for (const p of r.parts) { if (end != null) s += p.x - end > 8 ? '   ' : (p.x - end > 1 ? ' ' : ''); s += p.s; end = p.x + p.w; }
    return s;
  }).join('\n');
}

export const VISION_PROMPT = `You are reading an IRS notice (usually a CP2000, "proposed changes to your tax return"). Read every page image and return ONLY a JSON object, no prose, with this shape:
{"kind":"CP2000","year":2024,"name":"Taxpayer Name","status":"single|mfj|mfs|hoh|qss","returnAGI":0,"returnTaxableIncome":0,"returnTax":0,"noticeDate":"YYYY-MM-DD","dueDate":"YYYY-MM-DD","ssnLast4":"1234",
 "proposed":{"tax":0,"penalty":0,"interest":0,"total":0},
 "items":[{"form":"B|K|NEC|MISC|INT|DIV|R|G|SSA|W2","payer":"name","amount":0,"term":"long|short|","basisReported":null,"withheld":0,"qualified":null,"early":false}]}
Rules: one item per information return the IRS lists as not matching the return. amount is the amount reported to the IRS (gross proceeds for 1099-B, gross amount for 1099-K, wages for W-2, gross or taxable distribution for 1099-R, benefits for SSA-1099). withheld is federal income tax withheld on that form, else 0. Use null or "" when a value is not printed. returnAGI, returnTaxableIncome and returnTax are the amounts the notice shows as on the original return (per return / shown on return). Numbers are plain numbers without $ or commas. Never invent values.`;

const STATUSES: Status[] = ['single', 'mfj', 'mfs', 'hoh', 'qss'];
const isStatus = (x: unknown): x is Status => STATUSES.includes(x as Status);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');

export function fromVisionJSON(v: VisionNotice): Parsed {
  const out: Parsed = { status: isStatus(v.status) ? v.status : undefined, name: typeof v.name === 'string' ? v.name.slice(0, 80) : '', returnFigures: { agi: v.returnAGI == null ? undefined : +v.returnAGI, ti: v.returnTaxableIncome == null ? undefined : +v.returnTaxableIncome, tax: v.returnTax == null ? undefined : +v.returnTax }, kind: str(v.kind) || 'CP2000', year: Number(v.year) || null, noticeDate: str(v.noticeDate), dueDate: str(v.dueDate), ssnLast4: String(v.ssnLast4 || '').replace(/\D/g, '').slice(-4), proposed: {}, items: [] };
  const num = (x: unknown): number | null => (x == null || x === '' ? null : (isFinite(Number(x)) ? Number(x) : null));
  for (const k of ['tax', 'penalty', 'interest', 'total'] as const) { const x = num(v.proposed && v.proposed[k]); if (x != null) out.proposed[k] = x; }
  const ok = new Set(['B', 'K', 'NEC', 'MISC', 'INT', 'DIV', 'R', 'G', 'SSA', 'W2']);
  (v.items || []).forEach((it, i) => {
    const f = String(it.form || '').toUpperCase().replace(/^1099-?/, '').replace(/^W-2$/, 'W2');
    if (!ok.has(f) || num(it.amount) == null) return;
    const o: ParsedItem = { id: 'n' + (i + 1), form: f, payer: String(it.payer || 'Payer ' + (i + 1)).slice(0, 80), amount: num(it.amount), term: it.term === 'long' || it.term === 'short' ? it.term : '', withheld: num(it.withheld) || 0 };
    if (num(it.basisReported) != null) o.basisReported = num(it.basisReported);
    if (num(it.qualified) != null) o.qualified = num(it.qualified);
    if (it.early) o.early = true;
    out.items.push(o);
  });
  return out;
}

