import type { ClaimKind } from './types.ts';

export interface Window {
  opensAfter: number;
  closesAfter: number;
  from: string;
}

export const WINDOWS: Record<ClaimKind, Window> = {
  lost: { opensAfter: 0, closesAfter: 60, from: 'the day the ledger marked the units missing' },
  damaged: { opensAfter: 0, closesAfter: 60, from: 'the day the ledger marked the units damaged' },
  refund: { opensAfter: 45, closesAfter: 105, from: 'the refund date' },
  carrier: { opensAfter: 0, closesAfter: 60, from: 'the day the return was received' },
  removal: { opensAfter: 15, closesAfter: 135, from: 'the removal request date' },
  inbound: { opensAfter: 0, closesAfter: 270, from: 'the first day units from the shipment were received' },
};

export const POLICY_NOTE = 'Windows follow Amazon’s FBA reimbursement claim windows effective Oct 15, 2025.';

export const LOST_CODES = new Set(['M', '5']);
export const FOUND_CODES = new Set(['F', 'N']);
export const WAREHOUSE_DAMAGE_CODES = new Set(['E', '6']);

export const INBOUND_SETTLE_DAYS = 30;
export const LOST_SETTLE_DAYS = 7;

export function reasonBucket(reason: string): 'lost' | 'damaged' | 'inbound' | 'removal' | 'order' | 'reversal' | 'other' {
  const r = reason.toLowerCase();
  if (r.includes('reversal')) return 'reversal';
  if (r.includes('removal')) return 'removal';
  if (r.includes('inbound')) return 'inbound';
  if (r.includes('damaged')) return 'damaged';
  if (r.includes('lost') || r.includes('missing')) return 'lost';
  if (r.includes('customer') || r.includes('refund') || r.includes('return')) return 'order';
  return 'other';
}
