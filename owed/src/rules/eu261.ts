import { badLegOf, band, greatCircleKm, inEU, inUK } from './geo.ts';
import type { Citation, Claim, Reason, Strength, Verdict } from './types.ts';

type Style = 'EU' | 'UK';

const CJEU = (c: string, name: string): Citation => ({
  label: `CJEU ${c} ${name}`,
  url: `https://curia.europa.eu/juris/liste.jsf?num=${c}`
});
const REG: Record<Style, Citation> = {
  EU: { label: 'Regulation (EC) No 261/2004', url: 'https://eur-lex.europa.eu/eli/reg/2004/261/oj' },
  UK: { label: 'Regulation (EC) No 261/2004 as retained in UK law (UK 261)', url: 'https://www.legislation.gov.uk/eur/2004/261/contents' }
};

interface ReasonRule {
  strength: Strength;
  why: string;
  ground: string;
  eu: Citation[];
  uk: Citation[];
}

const LONGSHOT_GROUND =
  'This event only excuses the airline if it was the direct cause of the disruption to our flight and the airline took every reasonable measure to avoid it. We ask for evidence of both.';

export const REASONS: Record<Reason, ReasonRule> = {
  tech: {
    strength: 'strong',
    why: 'Technical faults are the airline’s own problem, not an “extraordinary circumstance”.',
    ground: 'Technical problems are part of the normal running of an airline and are not extraordinary circumstances.',
    eu: [CJEU('C-549/07', 'Wallentin-Hermann'), CJEU('C-257/14', 'van der Lans')],
    uk: [{ label: 'Jet2.com v Huzar [2014] EWCA Civ 791' }]
  },
  crew: {
    strength: 'strong',
    why: 'Crew shortages and crew illness are part of running an airline.',
    ground: 'Crew shortages and crew illness are part of the normal running of an airline and are not extraordinary circumstances.',
    eu: [CJEU('C-156/22', 'TAP Portugal')],
    uk: [{ label: 'Lipton v BA City Flyer [2021] EWCA Civ 454' }]
  },
  strike: {
    strength: 'strong',
    why: 'A strike by the airline’s own staff does not excuse it.',
    ground: 'A strike by the airline’s own staff is not an extraordinary circumstance.',
    eu: [CJEU('C-28/20', 'Airhelp v SAS'), CJEU('C-195/17', 'Krüsemann')],
    uk: [CJEU('C-195/17', 'Krüsemann')]
  },
  knock: {
    strength: 'likely',
    why: 'A late plane only excuses the airline if the earlier flight was hit by something truly outside its control.',
    ground:
      'A delay carried over from an earlier flight only counts as extraordinary if that earlier flight was itself directly hit by an extraordinary circumstance. The burden of proof is on the airline.',
    eu: [CJEU('C-74/19', 'LE v TAP')],
    uk: []
  },
  weather: {
    strength: 'longshot',
    why: 'Bad weather usually excuses the airline. Worth trying only if other flights left on time.',
    ground: LONGSHOT_GROUND,
    eu: [],
    uk: []
  },
  atc: {
    strength: 'longshot',
    why: 'Air traffic control limits and airport closures usually excuse the airline.',
    ground: LONGSHOT_GROUND,
    eu: [],
    uk: []
  },
  other: {
    strength: 'longshot',
    why: 'Bird strikes, medical and security events usually excuse the airline.',
    ground: LONGSHOT_GROUND,
    eu: [CJEU('C-315/15', 'Pešková')],
    uk: [CJEU('C-315/15', 'Pešková')]
  },
  passenger: {
    strength: 'longshot',
    why: 'A disruptive passenger can excuse the airline, unless its own staff caused or could have prevented it.',
    ground: LONGSHOT_GROUND,
    eu: [CJEU('C-74/19', 'LE v TAP')],
    uk: []
  },
  none: {
    strength: 'likely',
    why: 'The airline has to prove the cause was outside its control. Silence doesn’t do that.',
    ground: 'No cause was given. The burden of proving extraordinary circumstances is on the airline.',
    eu: [],
    uk: []
  }
};

const RATES: Record<Style, [number, number, number]> = { EU: [250, 400, 600], UK: [220, 350, 520] };

export function coverage(c: Claim, style: Style): 'full' | 'contested' | null {
  const inZone = style === 'EU' ? inEU : inUK;
  const carriers = style === 'EU' ? ['EU'] : ['UK', 'EU'];
  const leg = badLegOf(c);
  if (inZone(c.origin.country)) return 'full';
  if (carriers.includes(c.airline.zone) && (inZone(leg.to.country) || inZone(c.destination.country))) return 'full';
  if (inZone(leg.from.country)) return 'contested';
  return null;
}

export function bandFor(c: Claim, style: Style): { full: number; threshold: number; km: number } {
  const km = greatCircleKm(c.origin, c.destination);
  const inZone = style === 'EU' ? inEU : inUK;
  const domestic = inZone(c.origin.country) && inZone(c.destination.country);
  const [a, b, d] = RATES[style];
  if (km <= 1500) return { full: a, threshold: 2, km };
  if (domestic || km <= 3500) return { full: b, threshold: 3, km };
  return { full: d, threshold: 4, km };
}

function escalation(c: Claim, style: Style): string {
  if (style === 'UK') return 'the airline’s dispute resolution scheme, or the UK Civil Aviation Authority';
  const leg = badLegOf(c);
  const country = inEU(leg.from.country) ? leg.from.country : leg.to.country;
  return `the national enforcement body in ${countryName(country)}`;
}

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function evaluateEUStyle(c: Claim, style: Style): Verdict | null {
  const cov = coverage(c, style);
  if (!cov) return null;
  const { full, threshold, km } = bandFor(c, style);
  const reg = REG[style];
  const arr = band(c.arrival);
  const v: Verdict = {
    regime: style,
    currency: style === 'EU' ? 'EUR' : 'GBP',
    strength: 'none',
    perPerson: 0,
    total: 0,
    halved: false,
    refund: false,
    refundToo: false,
    capOnly: false,
    atLeast: false,
    contested: cov === 'contested',
    distanceKm: km,
    why: [],
    grounds: [],
    citations: [reg],
    payBy: { kind: 'days', days: 14 },
    escalateTo: escalation(c, style),
    claimWindow: style === 'UK' ? 'You have 6 years to claim, or 5 in Scotland.' : 'Don’t wait. Depending on the country, you have between 1 and 6 years to claim.',
    care: 'Meals and drinks while you wait, and a hotel and transfers if you’re stuck overnight. Keep your receipts: these must be paid back even when the cause was outside the airline’s control.'
  };
  const pay = (amount: number, strength: Strength): void => {
    v.perPerson = amount;
    v.halved = amount < full;
    v.strength = strength;
  };

  if (c.what === 'bumped') {
    if (c.volunteered) {
      v.why.push('You gave up your seat by choice, so you get whatever you agreed with the airline instead.');
      v.care = null;
      return finish(v, c);
    }
    const half = arr !== null && arr.hi <= threshold;
    pay(half ? full / 2 : full, 'strong');
    v.why.push('You were refused boarding against your will. That pays out whatever the reason.');
    v.grounds.push('We were denied boarding against our will, which gives a right to compensation under Article 4(3).');
    if (half) {
      v.why.push(`Their replacement got you there within ${threshold} hours of plan, so the law lets them halve it.`);
      v.grounds.push('We accept the 50% reduction in Article 7(2) given our arrival time.');
    }
    v.citations.push({ label: 'Articles 4 and 7' }, CJEU('C-22/11', 'Finnair'));
    return finish(v, c);
  }

  const rule = REASONS[c.reason ?? 'none'];
  if (c.what === 'delayed') {
    if (!arr || arr.band === 'never') {
      v.refund = true;
      v.strength = 'strong';
      v.payBy = { kind: 'days', days: 7 };
      v.why.push('You gave up after a delay of 5 hours or more, so you’re owed a full refund of your ticket instead of cash compensation.');
      v.grounds.push(
        `The flight was delayed by five hours or more and we chose not to travel. Under Articles 6(1)(iii) and 8(1)(a), a full refund of the ticket is due within seven days.`
      );
      v.citations.push({ label: 'Articles 6(1)(iii) and 8(1)(a)' });
      return finish(v, c);
    }
    if (arr.lo < 3) {
      v.why.push('Cash is owed from 3 hours late at your final stop. Check when the doors opened: a few minutes can change it.');
      v.citations.push(CJEU('C-452/13', 'Germanwings'));
      return finish(v, c);
    }
    const half = full === RATES[style][2] && arr.hi <= 4;
    pay(half ? full / 2 : full, rule.strength);
    v.why.push('You reached your final stop 3 hours or more late, which counts like a cancellation.');
    v.grounds.push('We arrived at our final destination three hours or more late, which gives the same right to compensation as a cancellation.');
    if (half) {
      v.why.push('On trips over 3,500 km, arriving 3 to 4 hours late pays half.');
      v.grounds.push('We accept the 50% reduction in Article 7(2) given our arrival time.');
    }
    v.citations.push({ label: 'Articles 6 and 7' }, CJEU('C-402/07', 'Sturgeon'), CJEU('C-11/11', 'Folkerts'));
  } else {
    if (c.notice === '14plus') {
      v.why.push('They told you 14 days or more ahead, so no cash is owed. You can still pick a refund or another flight.');
      return finish(v, c);
    }
    const early = c.earlierBy ?? 0;
    const close = arr !== null && arr.band !== 'never' && (c.notice === '7to13' ? early <= 2 && arr.hi <= 4 : early <= 1 && arr.hi <= 2);
    if (close) {
      v.why.push('Their new flight got you there close enough to the original times, so no cash is owed.');
      v.citations.push({ label: 'Article 5(1)(c)' });
      return finish(v, c);
    }
    const never = !arr || arr.band === 'never';
    const half = !never && arr.hi <= threshold;
    pay(half ? full / 2 : full, rule.strength);
    v.refundToo = never;
    v.why.push('Your flight was cancelled less than 14 days out, without a close enough replacement.');
    v.grounds.push('The flight was cancelled less than 14 days before departure, and no replacement within the limits of Article 5(1)(c) was offered.');
    if (half) {
      v.why.push(`Their replacement got you there within ${threshold} hours of plan, so the law lets them halve it.`);
      v.grounds.push('We accept the 50% reduction in Article 7(2) given our arrival time.');
    }
    v.citations.push({ label: 'Articles 5 and 7' });
  }
  v.why.push(rule.why);
  v.grounds.push(rule.ground);
  v.citations.push(...(style === 'EU' ? rule.eu : rule.uk));
  return finish(v, c);
}

function finish(v: Verdict, c: Claim): Verdict {
  if (v.contested && v.strength !== 'none') {
    v.strength = 'longshot';
    v.why.push(
      `Your trip started outside ${v.regime === 'EU' ? 'Europe' : 'the UK'} on an airline from elsewhere, so the airline may argue these rules don’t cover it.`
    );
  }
  v.total = v.perPerson * c.passengers;
  return v;
}
