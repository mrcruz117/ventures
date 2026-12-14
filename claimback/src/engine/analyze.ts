import { round2 } from './money.ts';
import { FOUND_CODES, INBOUND_SETTLE_DAYS, LOST_CODES, LOST_SETTLE_DAYS, WAREHOUSE_DAMAGE_CODES, WINDOWS, reasonBucket } from './rules.ts';
import type { Claim, ClaimKind, Day, LedgerEvent, Reports, Scan } from './types.ts';

const COST_SHARE_OF_PRICE = 0.4;
const FALLBACK_UNIT_VALUE = 10;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? null) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const a = m.get(k);
  if (a) a.push(v); else m.set(k, [v]);
}

class Catalog {
  names = new Map<string, string>();
  skuOf = new Map<string, string>();
  fnskuOf = new Map<string, string>();
  asinOf = new Map<string, string>();
  private paidUnit = new Map<string, { day: Day; v: number }[]>();
  private price = new Map<string, number[]>();
  private global: number;
  private priceGlobal: number | null;

  constructor(R: Reports) {
    const learn = (fnsku: string, sku: string, asin: string, name: string): void => {
      if (fnsku && sku) { if (!this.skuOf.has(fnsku)) this.skuOf.set(fnsku, sku); if (!this.fnskuOf.has(sku)) this.fnskuOf.set(sku, fnsku); }
      const key = fnsku || sku;
      if (key && name && !this.names.has(key)) this.names.set(key, name);
      if (sku && name && !this.names.has(sku)) this.names.set(sku, name);
      if (fnsku && asin && !this.asinOf.has(fnsku)) this.asinOf.set(fnsku, asin);
    };
    for (const e of R.ledger) learn(e.fnsku, e.sku, e.asin, e.title);
    for (const e of R.reimbursements) learn(e.fnsku, e.sku, e.asin, e.name);
    for (const e of R.returns) learn(e.fnsku, e.sku, e.asin, e.name);
    for (const e of R.removals) learn(e.fnsku, e.sku, '', '');
    for (const e of R.inbound) learn(e.fnsku, e.sku, '', e.name);
    for (const e of R.refunds) learn('', e.sku, '', e.name);
    const all: number[] = [];
    for (const r of R.reimbursements) {
      if (r.perUnit <= 0 || reasonBucket(r.reason) === 'reversal') continue;
      all.push(r.perUnit);
      for (const k of [r.fnsku, r.sku]) if (k) push(this.paidUnit, k, { day: r.day, v: r.perUnit });
    }
    const prices: number[] = [];
    for (const f of R.refunds) {
      if (f.productAmount <= 0 || !f.sku) continue;
      const p = f.productAmount / Math.max(1, f.qty);
      prices.push(p);
      push(this.price, f.sku, p);
    }
    this.global = median(all) ?? FALLBACK_UNIT_VALUE;
    this.priceGlobal = median(prices);
    if (!all.length && this.priceGlobal !== null) this.global = this.priceGlobal * COST_SHARE_OF_PRICE;
  }

  sku(fnsku: string): string { return this.skuOf.get(fnsku) ?? ''; }
  fnsku(sku: string): string { return this.fnskuOf.get(sku) ?? ''; }
  name(fnsku: string, sku: string): string { return this.names.get(fnsku) ?? this.names.get(sku) ?? (sku || fnsku); }

  value(fnsku: string, sku: string): { v: number; est: boolean } {
    for (const k of [fnsku, sku || this.sku(fnsku)]) {
      const xs = k ? this.paidUnit.get(k) : undefined;
      if (xs?.length) {
        const recent = [...xs].sort((a, b) => b.day - a.day).slice(0, 5);
        return { v: round2(recent.reduce((s, x) => s + x.v, 0) / recent.length), est: false };
      }
    }
    const ps = this.price.get(sku || this.sku(fnsku));
    const p = ps ? median(ps) : null;
    if (p !== null) return { v: round2(p * COST_SHARE_OF_PRICE), est: true };
    return { v: round2(this.global), est: true };
  }
}

interface Draft {
  kind: ClaimKind;
  fnsku: string;
  sku: string;
  units: number;
  event: Day;
  opensAt?: Day;
  fc?: string;
  ref?: string;
  orderId?: string;
  lpn?: string;
  shipmentId?: string;
}

function drain(pool: Map<string, number>, key: string, want: number): number {
  const have = pool.get(key) ?? 0;
  const take = Math.min(have, want);
  if (take > 0) pool.set(key, have - take);
  return want - take;
}

function lostAndDamaged(R: Reports, paid: Map<string, number>): Draft[] {
  const out: Draft[] = [];
  const byF = new Map<string, LedgerEvent[]>();
  for (const e of R.ledger) if (e.eventType.startsWith('adjust')) push(byF, e.fnsku, e);
  for (const [fnsku, evs] of byF) {
    evs.sort((a, b) => a.day - b.day);
    const found = new Map<string, number>([['lost', evs.filter((e) => FOUND_CODES.has(e.reason) && e.qty > 0).reduce((s, e) => s + e.qty, 0)]]);
    for (const e of evs) {
      const isLost = LOST_CODES.has(e.reason) && e.qty < 0;
      const isDmg = WAREHOUSE_DAMAGE_CODES.has(e.reason) && e.qty < 0;
      if (!isLost && !isDmg) continue;
      const kind: ClaimKind = isLost ? 'lost' : 'damaged';
      let units: number;
      if (e.unreconciled !== null) {
        units = Math.min(-e.qty, Math.max(0, e.unreconciled));
      } else {
        units = -e.qty;
        if (isLost) units = drain(found, 'lost', units);
        units = drain(paid, fnsku + '|' + kind, units);
      }
      if (units > 0) out.push({ kind, fnsku, sku: e.sku, units, event: e.day, opensAt: isLost ? e.day + LOST_SETTLE_DAYS : e.day, fc: e.fc, ref: e.ref });
    }
  }
  return out;
}

function refunds(R: Reports, paidOrders: Set<string>, cat: Catalog): Draft[] {
  const returned = new Map<string, number>();
  for (const r of R.returns) returned.set(r.orderId, (returned.get(r.orderId) ?? 0) + r.qty);
  for (const e of R.ledger) if (e.eventType.startsWith('customerreturn') && e.ref && e.qty > 0) returned.set(e.ref, (returned.get(e.ref) ?? 0) + e.qty);
  const knowsReturns = R.returns.length > 0 || R.ledger.some((e) => e.eventType.startsWith('customerreturn'));
  if (!knowsReturns) return [];
  const byOrder = new Map<string, { day: Day; sku: string; qty: number }>();
  for (const f of R.refunds) {
    const k = f.orderId + '|' + f.sku;
    const prev = byOrder.get(k);
    if (prev) { prev.qty += f.qty; prev.day = Math.min(prev.day, f.day); } else byOrder.set(k, { day: f.day, sku: f.sku, qty: f.qty });
  }
  const out: Draft[] = [];
  for (const [k, f] of byOrder) {
    const orderId = k.split('|')[0] ?? '';
    if (paidOrders.has(orderId)) continue;
    const back = returned.get(orderId) ?? 0;
    const missing = f.qty - back;
    if (back > 0) returned.set(orderId, Math.max(0, back - f.qty));
    if (missing <= 0) continue;
    out.push({ kind: 'refund', fnsku: cat.fnsku(f.sku), sku: f.sku, units: missing, event: f.day, orderId });
  }
  return out;
}

function carrierDamaged(R: Reports, paidOrders: Set<string>): Draft[] {
  return R.returns
    .filter((r) => r.disposition === 'CARRIER_DAMAGED' && !paidOrders.has(r.orderId) && !/reimburs/i.test(r.status))
    .map((r) => ({ kind: 'carrier' as const, fnsku: r.fnsku, sku: r.sku, units: r.qty, event: r.day, fc: r.fc, orderId: r.orderId, lpn: r.lpn }));
}

function removals(R: Reports, paidOrders: Set<string>, cat: Catalog): Draft[] {
  const out: Draft[] = [];
  for (const o of R.removals) {
    if (!o.status.startsWith('complete')) continue;
    if (paidOrders.has(o.orderId)) continue;
    const missing = o.requested - o.cancelled - o.disposed - o.shipped - o.inProcess;
    if (missing > 0) out.push({ kind: 'removal', fnsku: o.fnsku || cat.fnsku(o.sku), sku: o.sku, units: missing, event: o.day, orderId: o.orderId });
  }
  return out;
}

function inbound(R: Reports, paid: Map<string, number>, cat: Catalog): Draft[] {
  const receipts = new Map<string, { qty: number; first: Day; last: Day }>();
  for (const e of R.ledger) {
    if (!e.eventType.startsWith('receipt') || !e.ref) continue;
    const k = e.ref + '|' + e.fnsku;
    const r = receipts.get(k);
    if (r) { r.qty += e.qty; r.first = Math.min(r.first, e.day); r.last = Math.max(r.last, e.day); } else receipts.set(k, { qty: e.qty, first: e.day, last: e.day });
    const sk = e.ref + '|*';
    const s = receipts.get(sk);
    if (s) { s.first = Math.min(s.first, e.day); s.last = Math.max(s.last, e.day); } else receipts.set(sk, { qty: 0, first: e.day, last: e.day });
  }
  const lines = new Map<string, { shipmentId: string; fnsku: string; sku: string; shipped: number; received: number | null; day: Day | null }>();
  for (const l of R.inbound) {
    const fnsku = l.fnsku || cat.fnsku(l.sku);
    const k = l.shipmentId + '|' + (fnsku || l.sku);
    const prev = lines.get(k);
    if (prev) { prev.shipped += l.shipped; prev.received = (prev.received ?? 0) + l.received; } else lines.set(k, { shipmentId: l.shipmentId, fnsku, sku: l.sku, shipped: l.shipped, received: l.received, day: l.day });
  }
  const out: Draft[] = [];
  for (const l of lines.values()) {
    const rec = receipts.get(l.shipmentId + '|' + l.fnsku);
    const ship = receipts.get(l.shipmentId + '|*');
    const received = Math.max(l.received ?? 0, rec?.qty ?? 0);
    let units = l.shipped - received;
    if (units <= 0) continue;
    const event = rec?.first ?? ship?.first ?? l.day;
    if (event === null || event === undefined) continue;
    const settled = (rec?.last ?? ship?.last ?? event) + INBOUND_SETTLE_DAYS;
    units = drain(paid, l.fnsku + '|inbound', units);
    if (units > 0) out.push({ kind: 'inbound', fnsku: l.fnsku, sku: l.sku, units, event, opensAt: Math.max(settled, event), shipmentId: l.shipmentId });
  }
  return out;
}

export function analyze(R: Reports, today: Day): Scan {
  const cat = new Catalog(R);
  const paid = new Map<string, number>();
  const paidOrders = new Set<string>();
  const currencies = new Map<string, number>();
  for (const r of R.reimbursements) {
    const b = reasonBucket(r.reason);
    if (r.currency) currencies.set(r.currency, (currencies.get(r.currency) ?? 0) + 1);
    if (b === 'order' || b === 'removal') { if (r.orderId) paidOrders.add(r.orderId); continue; }
    if (b === 'lost' || b === 'damaged' || b === 'inbound') {
      const k = (r.fnsku || cat.fnsku(r.sku)) + '|' + b;
      paid.set(k, (paid.get(k) ?? 0) + Math.max(0, r.qty));
    }
  }
  const drafts = [
    ...lostAndDamaged(R, paid),
    ...inbound(R, paid, cat),
    ...refunds(R, paidOrders, cat),
    ...carrierDamaged(R, paidOrders),
    ...removals(R, paidOrders, cat),
  ];
  const claims: Claim[] = drafts.map((d) => {
    const w = WINDOWS[d.kind];
    const sku = d.sku || cat.sku(d.fnsku);
    const { v, est } = cat.value(d.fnsku, sku);
    const opens = Math.max(d.opensAt ?? d.event, d.event + w.opensAfter);
    const closes = d.event + w.closesAfter;
    const status = today < opens ? 'early' : today > closes ? 'expired' : 'open';
    const tail = d.orderId || d.ref || d.shipmentId || '';
    return {
      id: [d.kind, d.fnsku || sku, d.event, tail].join(':'),
      kind: d.kind, fnsku: d.fnsku, sku, asin: cat.asinOf.get(d.fnsku) ?? '', name: cat.name(d.fnsku, sku),
      units: d.units, unitValue: v, value: round2(v * d.units), estimated: est,
      event: d.event, opens, closes, status, daysLeft: closes - today,
      fc: d.fc ?? '', ref: d.ref ?? '', orderId: d.orderId ?? '', lpn: d.lpn ?? '', shipmentId: d.shipmentId ?? '',
    };
  });
  const seen = new Set<string>();
  const unique = claims.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  const currency = [...currencies.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'USD';
  return restatus({ today, currency, open: unique, early: [], expired: [], totals: { open: 0, early: 0, expired: 0 } }, today);
}

export function restatus(prev: Scan, today: Day): Scan {
  const all = [...prev.open, ...prev.early, ...prev.expired].map((c): Claim => ({
    ...c,
    status: today < c.opens ? 'early' : today > c.closes ? 'expired' : 'open',
    daysLeft: c.closes - today,
  }));
  const open = all.filter((c) => c.status === 'open').sort((a, b) => a.closes - b.closes || b.value - a.value);
  const early = all.filter((c) => c.status === 'early').sort((a, b) => a.opens - b.opens);
  const expired = all.filter((c) => c.status === 'expired').sort((a, b) => b.closes - a.closes);
  const sum = (xs: Claim[]): number => round2(xs.reduce((s, c) => s + c.value, 0));
  return { today, currency: prev.currency, open, early, expired, totals: { open: sum(open), early: sum(early), expired: sum(expired) } };
}
