import { badLegOf, band, inUS } from './geo.ts';
import type { Citation, Claim, Verdict } from './types.ts';

export const DBC_CAPS = { low: 1075, high: 2150 } as const;
const PART250: Citation = {
  label: '14 CFR 250.5',
  url: 'https://www.ecfr.gov/current/title-14/chapter-II/subchapter-A/part-250/section-250.5'
};
const PART260: Citation = {
  label: '14 CFR 260.6',
  url: 'https://www.ecfr.gov/current/title-14/chapter-II/subchapter-A/part-260/section-260.6'
};

export function evaluateUS(c: Claim): Verdict | null {
  const leg = badLegOf(c);
  const fromUS = inUS(leg.from.country);
  if (!fromUS && !inUS(leg.to.country)) return null;
  const domestic = inUS(leg.from.country) && inUS(c.destination.country);
  const arr = band(c.arrival);
  const v: Verdict = {
    regime: 'US',
    currency: 'USD',
    strength: 'none',
    perPerson: 0,
    total: 0,
    halved: false,
    refund: false,
    refundToo: false,
    capOnly: false,
    atLeast: false,
    contested: false,
    distanceKm: null,
    why: [],
    grounds: [],
    citations: [],
    payBy: { kind: 'days', days: 14 },
    escalateTo: 'the US Department of Transportation',
    claimWindow: null,
    care: null
  };
  const done = (): Verdict => {
    v.total = v.perPerson * c.passengers;
    return v;
  };

  if (c.what === 'bumped') {
    if (!fromUS) return null;
    if (c.volunteered) {
      v.why.push('You gave up your seat by choice, so you get whatever you agreed with the airline.');
      return done();
    }
    const never = !arr || arr.band === 'never';
    const lo = arr && !never ? arr.lo : Infinity;
    const pct = lo < 1 ? 0 : domestic ? (lo < 2 ? 2 : 4) : lo < 4 ? 2 : 4;
    if (!pct) {
      v.why.push('They got you there within an hour of plan, so nothing is owed.');
      return done();
    }
    const cap = pct === 2 ? DBC_CAPS.low : DBC_CAPS.high;
    v.perPerson = c.fareUsd ? Math.min(cap, Math.round(pct * c.fareUsd)) : cap;
    v.capOnly = !c.fareUsd;
    v.strength = 'strong';
    v.payBy = { kind: 'same-day' };
    v.why.push(
      `You were bumped and ${never ? 'never got there' : pct === 2 ? 'arrived late' : 'arrived very late'}, so you’re owed ${pct * 100}% of your one-way fare, up to $${cap.toLocaleString('en-US')}.`,
      'They must pay this the same day, in cash or by check if you ask.'
    );
    v.grounds.push(
      `We were involuntarily denied boarding and ${arr && !never ? `arrived ${arr.letter} late` : 'were given no alternative flight'}, so denied boarding compensation of ${pct * 100}% of the one-way fare is due under 14 CFR 250.5, on the day of denied boarding.`
    );
    v.citations.push(PART250);
    return done();
  }
  if (!arr || arr.band === 'never') {
    const sure = c.what === 'cancelled' || domestic;
    v.refund = true;
    v.strength = sure ? 'strong' : 'likely';
    v.payBy = { kind: 'days', days: 7 };
    v.why.push(
      c.what === 'cancelled'
        ? 'Your flight was cancelled and you didn’t fly, so you’re owed a full cash refund, even on a non-refundable ticket.'
        : domestic
          ? 'A domestic delay of 3 hours or more counts as a significant change. You didn’t fly, so you’re owed a full cash refund.'
          : 'An international delay counts as a significant change from 6 hours. If yours reached that, you’re owed a full cash refund.'
    );
    v.grounds.push('The flight was cancelled or significantly changed and we did not accept the alternative offered, so a full refund is due under 14 CFR 260.6.');
    v.citations.push(PART260);
    return done();
  }
  v.why.push('US law doesn’t pay cash for delays or cancellations when you still flew. Ask the airline for meal or hotel vouchers.');
  return done();
}
