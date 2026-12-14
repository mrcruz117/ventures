import { badLegOf, band, inCA } from './geo.ts';
import type { Citation, Claim, Reason, Strength, Verdict } from './types.ts';

const APPR: Citation = {
  label: 'Air Passenger Protection Regulations, SOR/2019-150',
  url: 'https://laws-lois.justice.gc.ca/eng/regulations/SOR-2019-150/'
};

const CONTROL: Record<Reason, [Strength, string]> = {
  tech: ['likely', 'Mechanical problems are within the airline’s control, though airlines sometimes call them a safety issue.'],
  crew: ['strong', 'Crew shortages are within the airline’s control.'],
  strike: ['none', 'Under Canadian rules, a strike at the airline counts as outside its control.'],
  knock: ['likely', 'A late plane counts against the airline unless the first delay was outside its control.'],
  weather: ['none', 'Weather is outside the airline’s control under Canadian rules.'],
  atc: ['none', 'Air traffic and airport problems are outside the airline’s control.'],
  other: ['none', 'These count as outside the airline’s control.'],
  passenger: ['none', 'A disruptive passenger counts as outside the airline’s control.'],
  none: ['likely', 'The airline must tell you the reason. If it can’t show it was outside its control, it owes you.']
};

export function covered(c: Claim): boolean {
  const leg = badLegOf(c);
  return [c.origin, c.destination, leg.from, leg.to].some(p => inCA(p.country));
}

export function evaluateAPPR(c: Claim): Verdict | null {
  if (!covered(c)) return null;
  const small = c.airline.small === true;
  const arr = band(c.arrival);
  const v: Verdict = {
    regime: 'CA',
    currency: 'CAD',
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
    citations: [APPR],
    payBy: { kind: 'days', days: 30 },
    escalateTo: 'the Canadian Transportation Agency',
    claimWindow: 'Claim within 1 year of the flight.',
    care: 'Food and drink after a 2 hour wait, and a hotel if you’re stuck overnight, when the cause was in the airline’s control.'
  };
  const done = (): Verdict => {
    v.total = v.perPerson * c.passengers;
    return v;
  };

  if (c.what === 'bumped') {
    if (c.volunteered) {
      v.why.push('You gave up your seat by choice.');
      v.care = null;
      return done();
    }
    v.strength = 'strong';
    v.payBy = { kind: 'hours', hours: 48 };
    if (!arr || arr.band === 'never') {
      v.perPerson = 900;
      v.atLeast = true;
    } else v.perPerson = arr.lo >= 9 ? 2400 : arr.lo >= 6 ? 1800 : 900;
    v.why.push('You were refused boarding for a reason within the airline’s control.');
    v.grounds.push('We were denied boarding for a reason within your control, which gives a right to compensation under section 20, payable within 48 hours.');
    v.citations.push({ label: 'APPR s. 20' });
    return done();
  }
  const [strength, why] = CONTROL[c.reason ?? 'none'];
  if (strength === 'none') {
    v.why.push(`${why} You’re still owed a new flight or, in many cases, a refund.`);
    return done();
  }
  if (c.what === 'cancelled' && c.notice === '14plus') {
    v.why.push('Notice of 14 days or more means no cash is owed.');
    return done();
  }
  if (!arr || arr.band === 'never') {
    v.perPerson = small ? 125 : 400;
    v.refundToo = true;
    v.why.push('You didn’t travel, so you’re owed a refund plus this payment.');
    v.grounds.push('The disruption was within your control and we did not travel. This gives a right to a refund and to compensation under section 19(2).');
  } else if (arr.lo < 3) {
    v.why.push('Cash is owed from 3 hours late at your final stop.');
    return done();
  } else {
    v.perPerson = small ? (arr.lo >= 9 ? 500 : arr.lo >= 6 ? 250 : 125) : arr.lo >= 9 ? 1000 : arr.lo >= 6 ? 700 : 400;
    v.why.push(`You arrived ${arr.lo >= 9 ? '9 hours or more' : arr.lo >= 6 ? '6 to 9 hours' : '3 to 6 hours'} late.`);
    v.grounds.push(`The disruption was within your control, and we arrived ${arr.letter} late. This gives a right to compensation under section 19.`);
  }
  v.strength = strength;
  v.why.push(why);
  v.citations.push({ label: 'APPR s. 19' });
  return done();
}
