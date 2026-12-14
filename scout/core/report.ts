import type { Brief, ReportBrief, FunnelStep, Spend, Touch, TrackEvent } from './types.ts';

const DAY = 864e5;
const PAID = /^(paid|cpc|ppc|paid[-_]social|paidsocial|cpm)$/i;

export function touchKey(t: Touch | null | undefined): string {
  if (!t || !t.src) return 'direct';
  return t.src.toLowerCase();
}

export function isPaid(t: Touch | null | undefined): boolean {
  return !!t && (PAID.test(t.med || '') || !!t.ad);
}

function bump<K, V>(map: Map<K, V>, key: K, init: () => V): V {
  let v = map.get(key);
  if (!v) { v = init(); map.set(key, v); }
  return v;
}

interface Visitor { id: string; did: Set<string>; touch: Touch | null; value: number; first: number; sim: boolean }
interface SessionRow { land: string; v: string; goal: boolean }
interface DayRow { day: string; visitors: Set<string>; goals: number }
export interface SourceRow { key: string; paid: boolean; visitors: number; steps: number[]; value: number }
interface AdAcc { ad: string; campaign: string; visitors: number; steps: number[]; value: number }
export interface AdRow extends AdAcc { spend: number | null; goals: number; cpa: number | null; cpv: number | null; roas: number | null }
export interface PageRow { page: string; sessions: number; goals: number }
export interface FunnelRow { event: string; label: string; n: number; rate: number }
export interface Move { kind: 'start' | 'leak' | 'pause' | 'scale' | 'cut' | 'ok' | 'over'; text: string; step?: string; ad?: string }
export interface Report {
  product: string; days: number; visitors: number; goals: number; revenue: number; spend: number; cpa: number | null;
  funnel: FunnelRow[]; sources: SourceRow[]; ads: AdRow[]; pages: PageRow[]; series: { day: string; visitors: number; goals: number }[];
  moves: Move[];
}
export interface ReportOpts { now?: number; days?: number; spend?: Spend }

export function report(events: TrackEvent[], brief: ReportBrief, opts: ReportOpts = {}): Report {
  const now = opts.now ?? Date.now();
  const days = opts.days ?? 30;
  const from = now - days * DAY;
  const spend: Spend = opts.spend || {};
  const steps = brief.funnel;
  const goal = steps[steps.length - 1]?.event;
  const stepIx = new Map(steps.map((s, i) => [s.event, i]));
  const visitors = new Map<string, Visitor>();
  const sessions = new Map<string, SessionRow>();
  const daily = new Map<string, DayRow>();

  for (const e of events) {
    if (e.t < from || e.t > now) continue;
    const v = bump(visitors, e.v, () => ({ id: e.v, did: new Set<string>(), touch: null, value: 0, first: e.t, sim: !!e.sim }));
    if (e.touch && e.touch.src) v.touch = e.touch;
    else if (!v.touch && e.touch) v.touch = e.touch;
    v.did.add(e.e);
    if (e.e === goal) v.value += Number(e.val) || 0;
    const s = bump(sessions, e.s, () => ({ land: e.u || '/', v: e.v, goal: false }));
    if (e.e === goal) s.goal = true;
    const d = new Date(e.t).toISOString().slice(0, 10);
    const dd = bump(daily, d, () => ({ day: d, visitors: new Set<string>(), goals: 0 }));
    dd.visitors.add(e.v);
    if (e.e === goal) dd.goals++;
  }

  const reached = (v: Visitor, i: number): boolean => {
    for (const s of steps.slice(i)) if (v.did.has(s.event)) return true;
    return false;
  };

  const funnel: (FunnelStep & { n: number })[] = steps.map((s) => ({ ...s, n: 0 }));
  const bySrc = new Map<string, SourceRow>();
  const byAd = new Map<string, AdAcc>();
  let revenue = 0;

  for (const v of visitors.values()) {
    const t = v.touch;
    const k = touchKey(t);
    const row = bump(bySrc, k, () => ({ key: k, paid: false, visitors: 0, steps: steps.map(() => 0), value: 0 }));
    row.paid ||= isPaid(t);
    row.visitors++;
    row.value += v.value;
    revenue += v.value;
    funnel.forEach((f, i) => {
      if (reached(v, i)) { f.n++; row.steps[i] = (row.steps[i] ?? 0) + 1; }
    });
    if (t && isPaid(t) && t.ad) {
      const adId = t.ad;
      const a = bump(byAd, adId, () => ({ ad: adId, campaign: t.cmp || '', visitors: 0, steps: steps.map(() => 0), value: 0 }));
      a.visitors++;
      a.value += v.value;
      steps.forEach((_, i) => { if (reached(v, i)) a.steps[i] = (a.steps[i] ?? 0) + 1; });
    }
  }

  for (const id of Object.keys(spend)) bump(byAd, id, () => ({ ad: id, campaign: '', visitors: 0, steps: steps.map(() => 0), value: 0 }));
  const ads: AdRow[] = [...byAd.values()].map((a) => {
    const cost = spend[a.ad] ?? null;
    const goals = a.steps[steps.length - 1] ?? 0;
    return { ...a, spend: cost, goals, cpa: cost != null && goals ? cost / goals : null, cpv: cost != null && a.visitors ? cost / a.visitors : null, roas: cost ? a.value / cost : null };
  }).sort((x, y) => (y.goals - x.goals) || (y.visitors - x.visitors));

  const pages = new Map<string, PageRow>();
  for (const s of sessions.values()) {
    const p = bump(pages, s.land, () => ({ page: s.land, sessions: 0, goals: 0 }));
    p.sessions++;
    if (s.goal) p.goals++;
  }

  const totalSpend = Object.values(spend).reduce((a, b) => a + (Number(b) || 0), 0);
  const goals = funnel[steps.length - 1]?.n ?? 0;
  const series: Report['series'] = [];
  for (let t = from + DAY; t <= now + 1; t += DAY) {
    const d = new Date(t).toISOString().slice(0, 10);
    const x = daily.get(d);
    series.push({ day: d, visitors: x ? x.visitors.size : 0, goals: x ? x.goals : 0 });
  }

  const base: Omit<Report, 'moves'> = {
    product: brief.id,
    days,
    visitors: visitors.size,
    goals,
    revenue,
    spend: totalSpend,
    cpa: totalSpend && goals ? totalSpend / goals : null,
    funnel: funnel.map((s, i) => { const prevN = funnel[i - 1]?.n ?? 0; return { event: s.event, label: s.label, n: s.n, rate: i ? (prevN ? s.n / prevN : 0) : 1 }; }),
    sources: [...bySrc.values()].sort((a, b) => b.visitors - a.visitors),
    ads,
    pages: [...pages.values()].sort((a, b) => b.sessions - a.sessions),
    series,
  };
  return { ...base, moves: moves(base, brief) };
}

export function moves(r: Omit<Report, 'moves'>, brief: ReportBrief): Move[] {
  const out: Move[] = [];
  const target = brief.targetCpa;
  const minSpend = target ? target * 2 : 100;
  if (!r.visitors) {
    out.push({ kind: 'start', text: 'No visits yet. Put the tracked link in an ad or a post.' });
    return out;
  }
  let worst: (FunnelRow & { prev: FunnelRow }) | null = null;
  for (let i = 1; i < r.funnel.length; i++) {
    const s = r.funnel[i], prev = r.funnel[i - 1];
    if (s && prev && prev.n >= 20 && (!worst || s.rate < worst.rate)) worst = { ...s, prev };
  }
  if (worst) out.push({ kind: 'leak', text: `Biggest leak is between “${worst.prev.label}” and “${worst.label}”: ${pct(worst.rate)} make it.`, step: worst.event });
  for (const a of r.ads) {
    if (a.spend == null) continue;
    if (a.goals === 0 && a.spend >= minSpend) out.push({ kind: 'pause', ad: a.ad, text: `Pause “${a.ad}”: $${Math.round(a.spend)} spent, no sales.` });
    else if (target && a.cpa != null && a.goals >= 3 && a.cpa <= target * 0.75) out.push({ kind: 'scale', ad: a.ad, text: `Scale “${a.ad}”: $${a.cpa.toFixed(0)} a sale against a $${target} target.` });
    else if (target && a.cpa != null && a.goals >= 3 && a.cpa > target * 1.5) out.push({ kind: 'cut', ad: a.ad, text: `Cut “${a.ad}”: $${a.cpa.toFixed(0)} a sale, over the $${target} target.` });
  }
  if (target && r.cpa != null) out.push({ kind: r.cpa <= target ? 'ok' : 'over', text: r.cpa <= target ? `Overall $${r.cpa.toFixed(0)} a sale, under the $${target} target.` : `Overall $${r.cpa.toFixed(0)} a sale, over the $${target} target.` });
  return out;
}

const pct = (x: number): string => `${Math.round(x * 100)}%`;

export function parseSpendCsv(text: string): Spend {
  const rows = text.trim().split(/\r?\n/).map(splitCsv);
  const head = (rows.shift() ?? []).map((h) => h.toLowerCase());
  const ai = head.findIndex((h) => h === 'ad name' || h === 'ad' || h === 'utm_content');
  const si = head.findIndex((h) => h.startsWith('amount spent') || h === 'spend' || h === 'cost');
  if (ai < 0 || si < 0) throw new Error('need an "Ad name" column and an "Amount spent" column');
  const out: Spend = {};
  for (const r of rows) {
    const k = (r[ai] || '').trim();
    const n = Number(String(r[si] || '').replace(/[$,]/g, ''));
    if (k && Number.isFinite(n)) out[k] = (out[k] || 0) + n;
  }
  return out;
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function trackedUrl(base: string, brief: ReportBrief, ad: { id: string; landing?: string }): string {
  const u = new URL(ad.landing || brief.landing || '/', base);
  u.searchParams.set('utm_source', 'meta');
  u.searchParams.set('utm_medium', 'paid');
  u.searchParams.set('utm_campaign', brief.campaign || brief.id);
  u.searchParams.set('utm_content', ad.id);
  return u.toString();
}

export const META_URL_PARAMS = 'utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}';
