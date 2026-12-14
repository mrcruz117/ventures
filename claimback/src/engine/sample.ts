import { isoDay, toDate } from './dates.ts';
import type { Day } from './types.ts';

export interface SampleFile { name: string; text: string }

type Product = readonly [fnsku: string, asin: string, sku: string, title: string, cost: number];

const PRODUCTS: readonly Product[] = [
  ['X002KTL01A', 'B0CK1PKETL', 'KETTLE-GN-1L', 'Gooseneck pour-over kettle 1L', 24.5],
  ['X002BRD03C', 'B0CB4MBOO3', 'BOARD-BAM-3PC', 'Bamboo cutting board set of 3', 14.8],
  ['X002MAT02B', 'B0CMATSIL2', 'MAT-SIL-2PK', 'Silicone baking mats, 2 pack', 7.9],
  ['X002SCR01D', 'B0CSCRUB01', 'SCRUB-CI-CHAIN', 'Cast iron chainmail scrubber', 5.6],
  ['X002GRN07E', 'B0CGRIND07', 'GRIND-BURR-MAN', 'Manual burr coffee grinder', 21.4],
  ['X002JAR12F', 'B0CJARS012', 'JAR-SET-12', 'Glass spice jars, set of 12', 12.6],
];

const FCS = ['PHX7', 'ONT8', 'MDW2', 'TPA3', 'SCK4'];

function mdy(d: Day): string {
  const t = toDate(d);
  return `${String(t.getUTCMonth() + 1).padStart(2, '0')}/${String(t.getUTCDate()).padStart(2, '0')}/${t.getUTCFullYear()}`;
}

function usLong(d: Day): string {
  return toDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

const csvCell = (v: string | number): string => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = (rows: (string | number)[][]): string => rows.map((r) => r.map(csvCell).join(',')).join('\n');
const tsv = (rows: (string | number)[][]): string => rows.map((r) => r.join('\t')).join('\n');

export function sampleReports(today: Day): SampleFile[] {
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)] as T;
  const p = (i: number): Product => PRODUCTS[i] as Product;
  const oid = (): string => `11${Math.floor(rnd() * 9) + 1}-${String(Math.floor(rnd() * 1e7)).padStart(7, '0')}-${String(Math.floor(rnd() * 1e7)).padStart(7, '0')}`;
  const ref = (): string => String(Math.floor(rnd() * 9e9) + 1e9);

  const L: (string | number)[][] = [['Date', 'FNSKU', 'ASIN', 'MSKU', 'Title', 'Event Type', 'Reference ID', 'Quantity', 'Fulfillment Center', 'Disposition', 'Reason', 'Country', 'Reconciled Quantity', 'Unreconciled Quantity', 'Date and Time']];
  const RB: (string | number)[][] = [['approval-date', 'reimbursement-id', 'case-id', 'amazon-order-id', 'reason', 'sku', 'fnsku', 'asin', 'product-name', 'condition', 'currency-unit', 'amount-per-unit', 'amount-total', 'quantity-reimbursed-cash', 'quantity-reimbursed-inventory', 'quantity-reimbursed-total', 'original-reimbursement-id', 'original-reimbursement-type']];
  const RT: (string | number)[][] = [['return-date', 'order-id', 'sku', 'asin', 'fnsku', 'product-name', 'quantity', 'fulfillment-center-id', 'detailed-disposition', 'reason', 'status', 'license-plate-number', 'customer-comments']];
  const TX: (string | number)[][] = [['date/time', 'settlement id', 'type', 'order id', 'sku', 'description', 'quantity', 'marketplace', 'fulfillment', 'order city', 'order state', 'order postal', 'tax collection model', 'product sales', 'product sales tax', 'shipping credits', 'selling fees', 'fba fees', 'other transaction fees', 'other', 'total']];
  const RM: (string | number)[][] = [['request-date', 'order-id', 'order-type', 'order-status', 'last-updated-date', 'sku', 'fnsku', 'disposition', 'requested-quantity', 'cancelled-quantity', 'disposed-quantity', 'shipped-quantity', 'in-process-quantity', 'removal-fee', 'currency']];
  const IN: (string | number)[][] = [['Shipment ID', 'Shipment name', 'Merchant SKU', 'FNSKU', 'Title', 'Units expected', 'Units received', 'Created']];

  let rid = 8100000000;
  const ledger = (d: Day, pr: Product, type: string, qty: number, reason: string, fc: string, unrec: number | '', refId = ref()): void => {
    L.push([mdy(d), pr[0], pr[1], pr[2], pr[3], type, refId, qty, fc, 'SELLABLE', reason, 'US', unrec === '' ? '' : Math.abs(qty) - unrec, unrec, `${isoDay(d)}T09:12:44-07:00`]);
  };
  const reimb = (d: Day, reason: string, pr: Product, q: number, order = ''): void => {
    RB.push([`${isoDay(d)}T08:14:22+00:00`, String(rid++), '', order, reason, pr[2], pr[0], pr[1], pr[3], 'Sellable', 'USD', pr[4].toFixed(2), (pr[4] * q).toFixed(2), q, 0, q, '', '']);
  };

  for (const pr of PRODUCTS) reimb(today - (200 + Math.floor(rnd() * 150)), 'Lost_Warehouse', pr, 1);

  const lost: [number, number, number][] = [[0, 12, 22], [1, 8, 41], [3, 15, 9], [4, 6, 33], [2, 10, 51], [5, 4, 118], [0, 5, 140], [4, 7, 95], [1, 6, 14], [5, 9, 37], [2, 6, 3]];
  for (const [i, q, ago] of lost) ledger(today - ago, p(i), 'Adjustments', -q, 'M', pick(FCS), q);
  const settled: [number, number, number, 'found' | 'paid'][] = [[1, 2, 70, 'found'], [2, 3, 80, 'paid'], [3, 1, 100, 'found']];
  for (const [i, q, ago, how] of settled) {
    const d = today - ago;
    const fc = pick(FCS);
    ledger(d, p(i), 'Adjustments', -q, 'M', fc, 0);
    if (how === 'found') ledger(d + 12, p(i), 'Adjustments', q, 'F', fc, '');
    else reimb(d + 30, 'Lost_Warehouse', p(i), q);
  }
  const dmg: [number, number, number][] = [[2, 9, 48], [4, 4, 19], [5, 6, 131], [1, 5, 27], [0, 3, 55]];
  for (const [i, q, ago] of dmg) ledger(today - ago, p(i), 'Adjustments', -q, 'E', pick(FCS), q);
  for (let i = 0; i < 40; i++) ledger(today - Math.floor(rnd() * 160), pick(PRODUCTS), 'Shipments', -1, '', pick(FCS), '', oid());

  for (let i = 0; i < 26; i++) {
    const pr = pick(PRODUCTS);
    const d = today - (46 + Math.floor(rnd() * 90));
    TX.push([`${usLong(d)} 3:12:44 PM PST`, '19203847561', 'Refund', oid(), pr[2], pr[3], 1, 'amazon.com', 'Amazon', '', '', '', 'MarketplaceFacilitator', (-pr[4] * 2.3).toFixed(2), '0', '0', '2.10', '0', '0', '0', (-pr[4] * 2.3 + 2.1).toFixed(2)]);
  }
  for (let i = 0; i < 9; i++) {
    const pr = pick(PRODUCTS);
    const o = oid();
    const d = today - (50 + Math.floor(rnd() * 60));
    TX.push([`${usLong(d)} 9:40:02 AM PST`, '19203847561', 'Refund', o, pr[2], pr[3], 1, 'amazon.com', 'Amazon', '', '', '', 'MarketplaceFacilitator', (-pr[4] * 2.3).toFixed(2), '0', '0', '2.10', '0', '0', '0', '0']);
    RT.push([`${isoDay(d + 9)}T10:22:00+00:00`, o, pr[2], pr[1], pr[0], pr[3], 1, pick(FCS), 'SELLABLE', 'UNWANTED_ITEM', 'Unit returned to inventory', 'LPN' + ref(), '']);
  }
  for (const [i, ago] of [[0, 26], [4, 44], [1, 12], [5, 51]] as const) {
    const pr = p(i);
    RT.push([`${isoDay(today - ago)}T14:05:00+00:00`, oid(), pr[2], pr[1], pr[0], pr[3], 1, pick(FCS), 'CARRIER_DAMAGED', 'DAMAGED_BY_CARRIER', 'Unit returned to inventory', 'LPN' + ref(), '']);
  }
  for (let i = 0; i < 20; i++) {
    const pr = pick(PRODUCTS);
    TX.push([`${usLong(today - Math.floor(rnd() * 120))} 11:02:10 AM PST`, '19203847561', 'Order', oid(), pr[2], pr[3], 1, 'amazon.com', 'Amazon', '', '', '', 'MarketplaceFacilitator', (pr[4] * 2.3).toFixed(2), '0', '0', '-4.10', '-5.20', '0', '0', (pr[4] * 2.3 - 9.3).toFixed(2)]);
  }

  const removal = (ago: number, i: number, req: number, shipped: number, disposed: number, status: string): void => {
    const d = today - ago;
    RM.push([`${isoDay(d)}T16:00:00+00:00`, 'RMV' + ref().slice(0, 7), 'Return', status, `${isoDay(d + 20)}T16:00:00+00:00`, p(i)[2], p(i)[0], 'Unsellable', req, 0, disposed, shipped, 0, (req * 1.04).toFixed(2), 'USD']);
  };
  removal(64, 2, 14, 10, 0, 'Completed');
  removal(90, 5, 8, 8, 0, 'Completed');
  removal(30, 0, 6, 0, 0, 'Pending');
  removal(41, 3, 20, 12, 5, 'Completed');

  const shipment = (ago: number, lines: [number, number, number][]): void => {
    const id = 'FBA' + ref().slice(0, 9);
    const d = today - ago;
    for (const [i, sent, got] of lines) {
      const pr = p(i);
      IN.push([id, `Restock ${usLong(d - 6)}`, pr[2], pr[0], pr[3], sent, got, `${mdy(d - 6)}`]);
      ledger(d, pr, 'Receipts', got, '', pick(FCS), '', id);
    }
  };
  shipment(58, [[0, 120, 114], [4, 60, 60], [1, 80, 80]]);
  shipment(96, [[2, 200, 188], [5, 48, 48]]);
  shipment(11, [[3, 150, 141]]);

  const pre = '"Includes Amazon Marketplace, Fulfillment by Amazon (FBA), and Amazon Webstore transactions"\n"All amounts in USD, unless specified"\n"Fulfillment Center (FC) fees and other details"\n';
  return [
    { name: 'Inventory Ledger.csv', text: csv(L) },
    { name: 'Reimbursements.txt', text: tsv(RB) },
    { name: 'Customer returns.txt', text: tsv(RT) },
    { name: 'Transactions.csv', text: pre + csv(TX) },
    { name: 'Removal orders.txt', text: tsv(RM) },
    { name: 'Shipments.csv', text: csv(IN) },
  ];
}
