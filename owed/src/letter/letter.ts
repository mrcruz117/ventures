import { badLegOf, band } from '../rules/geo.ts';
import { REASONS } from '../rules/eu261.ts';
import { money } from '../rules/evaluate.ts';
import type { Claim, Reason, Verdict } from '../rules/types.ts';

export interface Details {
  names: string;
  bookingRef: string;
  flightNumber: string;
}

const REASON_TEXT: Record<Reason, string> = {
  tech: 'a technical problem',
  crew: 'a crew or staff shortage',
  strike: 'a strike by airline staff',
  knock: 'the aircraft arriving late from an earlier flight',
  weather: 'bad weather',
  atc: 'air traffic control or airport restrictions',
  other: 'a bird strike, medical or security event',
  passenger: 'a disruptive passenger',
  none: ''
};

const LAW = {
  EU: 'Regulation (EC) No 261/2004',
  UK: 'Regulation (EC) No 261/2004 as it applies in UK law (UK 261)',
  CA: 'the Air Passenger Protection Regulations (SOR/2019-150)',
  US: '14 CFR Part 250'
} as const;

export function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function payByText(v: Verdict): string {
  if (v.payBy.kind === 'same-day') return 'now, as the rule requires payment on the day of denied boarding';
  if (v.payBy.kind === 'hours') return `within ${v.payBy.hours} hours, as the regulations require`;
  return `within ${v.payBy.days} days`;
}

export function nextStepText(v: Verdict): string {
  if (v.payBy.kind === 'same-day') return 'Ask to be paid on the spot: the law says the same day.';
  if (v.payBy.kind === 'hours') return `They must pay within ${v.payBy.hours} hours.`;
  return v.refund && !v.total ? `Give them ${v.payBy.days} days to refund you.` : `Give them ${v.payBy.days} days to pay.`;
}

export function letter(c: Claim, v: Verdict, d: Details): { subject: string; body: string } {
  const leg = badLegOf(c);
  const date = formatDate(c.date);
  const ref = d.bookingRef.trim().toUpperCase() || '[booking reference]';
  const fn = d.flightNumber.trim().toUpperCase().replace(/\s+/g, '') || '[flight number]';
  const names = d.names.trim() || '[your names]';
  const first = names.startsWith('[') ? '[your name]' : (names.split(',')[0] ?? names).trim();
  const arr = band(c.arrival);
  const got = !arr || arr.band === 'never' ? 'did not travel' : `reached ${c.destination.city} ${arr.letter} late`;
  const via = c.stops.length ? `, changing planes in ${c.stops.map(s => s.city).join(' and ')}` : '';
  const notice = c.notice === 'lt7' ? ' less than 7 days before departure' : c.notice === '7to13' ? ' 7 to 13 days before departure' : '';
  const what = {
    delayed: `was delayed. As a result we ${got}`,
    cancelled: `was cancelled${notice}. In the end we ${got}`,
    bumped: `left without us, as we were denied boarding against our will. In the end we ${got}`
  }[c.what];
  const refundOnly = v.refund && v.total === 0;
  const reason = c.what !== 'bumped' && c.reason && c.reason !== 'none' ? REASON_TEXT[c.reason] : '';
  const each = money(v, v.perPerson);
  const sum = money(v, v.total);
  const law = v.regime === 'US' && refundOnly ? '14 CFR 260.6' : LAW[v.regime];

  const p: string[] = [];
  p.push(`Dear ${c.airline.name || 'airline'} customer relations,`);
  p.push(`I am writing for the passengers on booking ${ref}: ${names}.`);
  p.push(`We were booked from ${c.origin.city} (${c.origin.code}) to ${c.destination.city} (${c.destination.code}) on ${date}${via}. Flight ${fn}, from ${leg.from.city} to ${leg.to.city}, ${what}.`);
  if (reason) p.push(`The reason we were given: ${reason}.`);
  p.push(v.grounds.join(' '));
  if (refundOnly) {
    p.push(`Please refund the full ticket price for ${c.passengers > 1 ? `all ${c.passengers} passengers` : 'this booking'} to the original form of payment ${payByText(v)}.`);
  } else {
    const amount = v.capOnly ? `the percentage of the one-way fare set out above, up to ${each}` : each;
    const dist = v.distanceKm ? `, as the trip from ${c.origin.city} to ${c.destination.city} is ${v.distanceKm.toLocaleString('en-US')} km` : '';
    const method = v.regime === 'US' ? 'by check or to my card' : 'by bank transfer';
    p.push(`Under ${law}, each passenger is owed ${amount}${dist}. Please pay ${v.capOnly ? 'this' : `${sum} in total`} ${payByText(v)}, in money, ${method}. We do not accept vouchers instead.`);
    if (v.refundToo) p.push('As we did not travel, please also refund the full ticket price to the original form of payment.');
    const strong = c.reason ? REASONS[c.reason].strength !== 'longshot' : true;
    if ((v.regime === 'EU' || v.regime === 'UK') && c.what !== 'bumped' && strong) {
      p.push(
        `If you believe extraordinary circumstances apply, please send specific evidence of what happened and of the reasonable measures you took to avoid the ${c.what === 'cancelled' ? 'cancellation' : 'delay'}, as Article 5(3) requires.`
      );
    }
  }
  p.push(`Legal basis: ${v.citations.map(x => x.label).join('; ')}.`);
  const settle = v.payBy.kind === 'same-day' ? 'promptly' : v.payBy.kind === 'hours' ? `within ${v.payBy.hours} hours` : `within ${v.payBy.days} days`;
  p.push(`If this is not settled ${settle}, I will refer the claim to ${v.escalateTo}.`);
  p.push(`Kind regards,\n${first}`);
  return {
    subject: `${refundOnly ? 'Refund request' : 'Compensation claim'}, flight ${fn} on ${date}, booking ${ref}`,
    body: p.join('\n\n')
  };
}

export function letterText(c: Claim, v: Verdict, d: Details): string {
  const l = letter(c, v, d);
  return `Subject: ${l.subject}\n\n${l.body}`;
}
