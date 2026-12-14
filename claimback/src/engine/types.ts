export type Day = number;

export type ReportKind = 'ledger' | 'reimbursements' | 'returns' | 'transactions' | 'removals' | 'inbound';

export type ClaimKind = 'lost' | 'damaged' | 'refund' | 'carrier' | 'removal' | 'inbound';

export type ClaimStatus = 'open' | 'early' | 'expired';

export interface LedgerEvent {
  day: Day;
  fnsku: string;
  asin: string;
  sku: string;
  title: string;
  eventType: string;
  ref: string;
  qty: number;
  fc: string;
  disposition: string;
  reason: string;
  unreconciled: number | null;
}

export interface Reimbursement {
  day: Day;
  id: string;
  caseId: string;
  orderId: string;
  reason: string;
  sku: string;
  fnsku: string;
  asin: string;
  name: string;
  currency: string;
  perUnit: number;
  total: number;
  qtyCash: number;
  qtyInventory: number;
  qty: number;
}

export interface CustomerReturn {
  day: Day;
  orderId: string;
  sku: string;
  asin: string;
  fnsku: string;
  name: string;
  qty: number;
  fc: string;
  disposition: string;
  reason: string;
  status: string;
  lpn: string;
}

export interface Refund {
  day: Day;
  orderId: string;
  sku: string;
  name: string;
  qty: number;
  productAmount: number;
  currency: string;
}

export interface RemovalOrder {
  day: Day;
  orderId: string;
  status: string;
  sku: string;
  fnsku: string;
  disposition: string;
  requested: number;
  cancelled: number;
  disposed: number;
  shipped: number;
  inProcess: number;
}

export interface InboundLine {
  shipmentId: string;
  sku: string;
  fnsku: string;
  name: string;
  shipped: number;
  received: number;
  day: Day | null;
}

export interface Reports {
  ledger: LedgerEvent[];
  reimbursements: Reimbursement[];
  returns: CustomerReturn[];
  refunds: Refund[];
  removals: RemovalOrder[];
  inbound: InboundLine[];
}

export interface Claim {
  id: string;
  kind: ClaimKind;
  fnsku: string;
  sku: string;
  asin: string;
  name: string;
  units: number;
  unitValue: number;
  value: number;
  estimated: boolean;
  event: Day;
  opens: Day;
  closes: Day;
  status: ClaimStatus;
  daysLeft: number;
  fc: string;
  ref: string;
  orderId: string;
  lpn: string;
  shipmentId: string;
}

export interface Scan {
  today: Day;
  currency: string;
  open: Claim[];
  early: Claim[];
  expired: Claim[];
  totals: { open: number; early: number; expired: number };
}
