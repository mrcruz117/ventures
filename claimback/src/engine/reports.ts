import { parseDelimited, type RawTable } from './csv.ts';
import { detectOrder, parseDay, type DateOrder } from './dates.ts';
import { parseAmount, parseQty } from './money.ts';
import type { CustomerReturn, InboundLine, LedgerEvent, Refund, Reimbursement, RemovalOrder, ReportKind, Reports } from './types.ts';

type Field = readonly string[];

const F = {
  date: ['date', 'datetime', 'dateandtime', 'approvaldate', 'returndate', 'requestdate', 'datumuhrzeit', 'dateheure', 'fechahora', 'dataora', 'datum'],
  fnsku: ['fnsku'],
  asin: ['asin'],
  sku: ['msku', 'sku', 'merchantsku', 'sellersku'],
  title: ['title', 'producttitle', 'productname', 'description', 'name', 'beschreibung'],
  eventType: ['eventtype'],
  ref: ['referenceid'],
  qty: ['quantity', 'qty', 'menge', 'quantite', 'cantidad', 'quantita'],
  fc: ['fulfillmentcenter', 'fulfillmentcenterid', 'fc'],
  disposition: ['disposition', 'detaileddisposition'],
  reason: ['reason'],
  unreconciled: ['unreconciledquantity'],
  reimbId: ['reimbursementid'],
  caseId: ['caseid'],
  orderId: ['amazonorderid', 'orderid', 'bestellnummer', 'numerodecommande', 'numerodepedido', 'numerodellordine', 'idordine', 'idpedido'],
  currency: ['currencyunit', 'currency'],
  perUnit: ['amountperunit'],
  total: ['amounttotal'],
  qtyCash: ['quantityreimbursedcash'],
  qtyInv: ['quantityreimbursedinventory'],
  qtyTotal: ['quantityreimbursedtotal'],
  status: ['status', 'orderstatus'],
  lpn: ['licenseplatenumber'],
  txType: ['type', 'typ', 'tipo'],
  productSales: ['productsales', 'umsatze', 'ventesdeproduits', 'ventasdeproductos', 'vendite'],
  requested: ['requestedquantity'],
  cancelled: ['cancelledquantity'],
  disposed: ['disposedquantity'],
  shipped: ['shippedquantity', 'quantityshipped', 'unitsshipped', 'shipped', 'unitsexpected', 'expected', 'expectedquantity'],
  received: ['receivedquantity', 'quantityreceived', 'unitsreceived', 'received'],
  inProcess: ['inprocessquantity'],
  shipmentId: ['shipmentid', 'fbashipmentid'],
  removalType: ['ordertype', 'removalordertype'],
} as const satisfies Record<string, Field>;

const has = (keys: string[], f: Field): boolean => f.some((k) => keys.includes(k));

const SIGNATURES: [ReportKind, (k: string[]) => boolean][] = [
  ['reimbursements', (k) => k.includes('reimbursementid')],
  ['returns', (k) => k.includes('licenseplatenumber') || k.includes('detaileddisposition')],
  ['removals', (k) => k.includes('requestedquantity') && k.includes('disposedquantity')],
  ['ledger', (k) => k.includes('eventtype') && k.includes('fnsku')],
  ['inbound', (k) => has(k, F.shipmentId) && has(k, F.shipped) && has(k, F.received)],
  ['transactions', (k) => has(k, ['datetime', 'datumuhrzeit', 'dateheure', 'fechahora', 'dataora']) && has(k, F.txType) && has(k, F.orderId)],
];

export function detectKind(keys: string[]): ReportKind | null {
  for (const [kind, test] of SIGNATURES) if (test(keys)) return kind;
  return null;
}

class Accessor {
  private idx = new Map<string, number>();
  private orders = new Map<string, DateOrder>();
  private t: RawTable;
  constructor(t: RawTable) {
    this.t = t;
    t.keys.forEach((k, i) => { if (!this.idx.has(k)) this.idx.set(k, i); });
  }
  col(f: Field): number {
    for (const k of f) {
      const i = this.idx.get(k);
      if (i !== undefined) return i;
    }
    return -1;
  }
  has(f: Field): boolean {
    return this.col(f) >= 0;
  }
  str(r: string[], f: Field): string {
    const i = this.col(f);
    return i < 0 ? '' : (r[i] ?? '').trim();
  }
  num(r: string[], f: Field): number {
    return parseAmount(this.str(r, f));
  }
  qty(r: string[], f: Field): number {
    return parseQty(this.str(r, f));
  }
  day(r: string[], f: Field): number | null {
    const i = this.col(f);
    if (i < 0) return null;
    const key = String(i);
    let order = this.orders.get(key);
    if (!order) {
      order = detectOrder(this.t.rows.map((row) => row[i] ?? ''));
      this.orders.set(key, order);
    }
    return parseDay(r[i] ?? '', order);
  }
}

export interface ParsedFile {
  name: string;
  kind: ReportKind | null;
  rows: number;
  skipped: number;
}

export function emptyReports(): Reports {
  return { ledger: [], reimbursements: [], returns: [], refunds: [], removals: [], inbound: [] };
}

const REFUND_WORDS = /^(refund|erstattung|remboursement|reembolso|rimborso|terugbetaling|zwrot|återbetalning)/i;

export function readReport(name: string, text: string, into: Reports): ParsedFile {
  const t = parseDelimited(text, (k) => detectKind(k) !== null);
  if (!t) return { name, kind: null, rows: 0, skipped: 0 };
  const kind = detectKind(t.keys);
  const a = new Accessor(t);
  let rows = 0;
  let skipped = 0;
  const ok = (): void => { rows++; };
  const skip = (): void => { skipped++; };
  for (const r of t.rows) {
    switch (kind) {
      case 'ledger': {
        const day = a.day(r, F.date);
        const fnsku = a.str(r, F.fnsku);
        if (day === null || !fnsku) { skip(); break; }
        const unrec = a.str(r, F.unreconciled);
        const e: LedgerEvent = {
          day, fnsku, asin: a.str(r, F.asin), sku: a.str(r, F.sku), title: a.str(r, F.title),
          eventType: a.str(r, F.eventType).toLowerCase().replace(/[^a-z]/g, ''),
          ref: a.str(r, F.ref), qty: a.qty(r, F.qty), fc: a.str(r, F.fc),
          disposition: a.str(r, F.disposition).toUpperCase(), reason: a.str(r, F.reason).toUpperCase(),
          unreconciled: unrec === '' ? null : parseQty(unrec),
        };
        into.ledger.push(e); ok(); break;
      }
      case 'reimbursements': {
        const day = a.day(r, F.date);
        if (day === null) { skip(); break; }
        const qtyCash = a.qty(r, F.qtyCash);
        const qtyInventory = a.qty(r, F.qtyInv);
        const e: Reimbursement = {
          day, id: a.str(r, F.reimbId), caseId: a.str(r, F.caseId), orderId: a.str(r, F.orderId),
          reason: a.str(r, F.reason), sku: a.str(r, F.sku), fnsku: a.str(r, F.fnsku), asin: a.str(r, F.asin),
          name: a.str(r, F.title), currency: a.str(r, F.currency).toUpperCase() || 'USD',
          perUnit: a.num(r, F.perUnit), total: a.num(r, F.total), qtyCash, qtyInventory,
          qty: a.has(F.qtyTotal) ? a.qty(r, F.qtyTotal) : qtyCash + qtyInventory,
        };
        into.reimbursements.push(e); ok(); break;
      }
      case 'returns': {
        const day = a.day(r, F.date);
        if (day === null) { skip(); break; }
        const e: CustomerReturn = {
          day, orderId: a.str(r, F.orderId), sku: a.str(r, F.sku), asin: a.str(r, F.asin), fnsku: a.str(r, F.fnsku),
          name: a.str(r, F.title), qty: a.qty(r, F.qty) || 1, fc: a.str(r, F.fc),
          disposition: a.str(r, ['detaileddisposition', 'disposition']).toUpperCase(),
          reason: a.str(r, F.reason).toUpperCase(), status: a.str(r, F.status), lpn: a.str(r, F.lpn),
        };
        into.returns.push(e); ok(); break;
      }
      case 'transactions': {
        if (!REFUND_WORDS.test(a.str(r, F.txType))) { skip(); break; }
        const day = a.day(r, F.date);
        const orderId = a.str(r, F.orderId);
        if (day === null || !orderId) { skip(); break; }
        const e: Refund = {
          day, orderId, sku: a.str(r, F.sku), name: a.str(r, F.title), qty: Math.abs(a.qty(r, F.qty)) || 1,
          productAmount: Math.abs(a.num(r, F.productSales)), currency: '',
        };
        into.refunds.push(e); ok(); break;
      }
      case 'removals': {
        const day = a.day(r, F.date);
        if (day === null) { skip(); break; }
        const e: RemovalOrder = {
          day, orderId: a.str(r, F.orderId), status: a.str(r, F.status).toLowerCase(), sku: a.str(r, F.sku),
          fnsku: a.str(r, F.fnsku), disposition: a.str(r, F.disposition), requested: a.qty(r, F.requested),
          cancelled: a.qty(r, F.cancelled), disposed: a.qty(r, F.disposed), shipped: a.qty(r, F.shipped),
          inProcess: a.qty(r, F.inProcess),
        };
        into.removals.push(e); ok(); break;
      }
      case 'inbound': {
        const shipmentId = a.str(r, F.shipmentId);
        if (!shipmentId) { skip(); break; }
        const e: InboundLine = {
          shipmentId, sku: a.str(r, F.sku), fnsku: a.str(r, F.fnsku), name: a.str(r, F.title),
          shipped: a.qty(r, F.shipped), received: a.qty(r, F.received), day: a.day(r, F.date),
        };
        into.inbound.push(e); ok(); break;
      }
      default: skip();
    }
  }
  return { name, kind, rows, skipped };
}
