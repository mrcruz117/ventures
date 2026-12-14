import { fmtDay } from './dates.ts';
import type { Claim, ClaimKind, Day } from './types.ts';

export const KIND_NAMES: Record<ClaimKind, string> = {
  lost: 'Lost in warehouse',
  damaged: 'Damaged by Amazon',
  refund: 'Refunded, never returned',
  carrier: 'Broken on the way back',
  removal: 'Missing from a removal',
  inbound: 'Short on a shipment in',
};

export const WHERE_TO_FILE: Record<ClaimKind, string[]> = {
  lost: ['In Seller Central, open Reports, then Fulfillment, then Inventory Ledger.', 'Find the row for this item and date, and choose Lost or damaged claim. If there is no button, use Help, Get support, Fulfillment by Amazon, Lost and damaged inventory.', 'Paste the letter and send.'],
  damaged: ['In Seller Central, open Reports, then Fulfillment, then Inventory Ledger.', 'Find the row for this item and date, and choose Lost or damaged claim. If there is no button, use Help, Get support, Fulfillment by Amazon, Lost and damaged inventory.', 'Paste the letter and send.'],
  refund: ['In Seller Central, open Help, then Get support.', 'Choose Fulfillment by Amazon, then Customer return not received.', 'Paste the letter with the order number and send.'],
  carrier: ['In Seller Central, open Help, then Get support.', 'Choose Fulfillment by Amazon, then Customer returns.', 'Paste the letter and send.'],
  removal: ['In Seller Central, open Help, then Get support.', 'Choose Fulfillment by Amazon, then Removal order issues.', 'Paste the letter with the removal order number and send.'],
  inbound: ['In Seller Central, open Shipments and find this shipment.', 'Open Reconcile and choose Research for the item, or use Help, Get support, Inbound shipment problems.', 'Paste the letter and attach your proof of delivery and packing list.'],
};

function product(c: Claim): string {
  const ids = [c.sku && `SKU ${c.sku}`, c.fnsku && c.fnsku !== c.sku && `FNSKU ${c.fnsku}`].filter(Boolean).join(', ');
  return c.name + (ids ? ` (${ids})` : '');
}

export function letter(c: Claim, today: Day): string {
  const u = `${c.units} unit${c.units === 1 ? '' : 's'}`;
  const p = product(c);
  const asOf = fmtDay(today);
  const thanks = 'Thank you.';
  const pay = `Please reimburse ${c.units === 1 ? 'this unit' : 'these units'} under the FBA inventory reimbursement policy.`;
  switch (c.kind) {
    case 'lost':
      return `Hello,\n\nI am requesting reimbursement for ${u} of ${p}.\n\nThe Inventory Ledger shows ${u} marked as missing (reason code M) at fulfillment center ${c.fc || 'shown in the ledger'} on ${fmtDay(c.event)}${c.ref ? `, reference ${c.ref}` : ''}. As of ${asOf}, no found adjustment and no reimbursement has posted for ${c.units === 1 ? 'it' : 'them'}.\n\n${pay} ${thanks}`;
    case 'damaged':
      return `Hello,\n\nI am requesting reimbursement for ${u} of ${p}.\n\nThe Inventory Ledger shows ${u} damaged at Amazon fulfillment center ${c.fc || 'shown in the ledger'} on ${fmtDay(c.event)}${c.ref ? `, reference ${c.ref}` : ''}. The damage happened while the inventory was in Amazon's care, and no reimbursement has posted as of ${asOf}.\n\n${pay} ${thanks}`;
    case 'carrier':
      return `Hello,\n\nI am requesting reimbursement for ${u} of ${p} from order ${c.orderId}.\n\nThe return was received at ${c.fc || 'the fulfillment center'} on ${fmtDay(c.event)} with disposition CARRIER_DAMAGED${c.lpn ? ` (license plate ${c.lpn})` : ''}. The damage happened in transit on the return, and no reimbursement has posted as of ${asOf}.\n\n${pay} ${thanks}`;
    case 'refund':
      return `Hello,\n\nI am requesting reimbursement for order ${c.orderId}, ${u} of ${p}.\n\nThe customer was refunded on ${fmtDay(c.event)}. The Customer Returns report shows no return received for ${c.units === 1 ? 'this unit' : 'these units'} as of ${asOf}, and no reimbursement has posted.\n\nPlease either charge the customer for the unreturned item or reimburse me under the FBA customer returns policy. ${thanks}`;
    case 'removal':
      return `Hello,\n\nI am requesting reimbursement for removal order ${c.orderId}, ${u} of ${p}.\n\nThe order was requested on ${fmtDay(c.event)} and shows as completed, but ${u} ${c.units === 1 ? 'was' : 'were'} neither shipped, disposed of nor cancelled. No reimbursement has posted as of ${asOf}.\n\nPlease locate the ${c.units === 1 ? 'unit' : 'units'} or reimburse me under the FBA removal order policy. ${thanks}`;
    case 'inbound':
      return `Hello,\n\nI am requesting a reconciliation of shipment ${c.shipmentId} for ${p}.\n\nMy shipment contents show more units than Amazon received: ${u} ${c.units === 1 ? 'is' : 'are'} missing. Receiving started on ${fmtDay(c.event)} and the count has not changed since. I have attached proof of delivery and the packing list.\n\nPlease investigate and reimburse the missing ${c.units === 1 ? 'unit' : 'units'} under the FBA inbound shipment policy. ${thanks}`;
  }
}
