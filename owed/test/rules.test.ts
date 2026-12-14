import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/rules/evaluate.ts';
import { greatCircleKm } from '../src/rules/geo.ts';
import { airport } from '../src/data/airports.ts';
import type { Regime, Strength } from '../src/rules/types.ts';
import { claim, type Spec } from './helpers.ts';

interface Expect {
  regime?: Regime;
  strength?: Strength;
  perPerson?: number;
  total?: number;
  refund?: boolean;
  refundToo?: boolean;
  halved?: boolean;
  contested?: boolean;
  cites?: string;
  escalate?: string;
  also?: Regime[];
  none?: Regime[];
  empty?: boolean;
  payBy?: string;
  capOnly?: boolean;
}

interface Case {
  name: string;
  source: string;
  spec: Spec;
  expect: Expect;
}

const CASES: Case[] = [
  // EU 261: settled case law
  { name: 'Long delay of 3h+ pays like a cancellation', source: 'CJEU C-402/07 Sturgeon (Frankfurt–Toronto, 25h late)',
    spec: { route: 'FRA-YYZ', airline: 'LH', what: 'delayed', arrival: '9plus', reason: 'tech' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 600, also: ['CA'], cites: 'Sturgeon' } },
  { name: 'Connecting trip: delay counted at final destination', source: 'CJEU C-11/11 Folkerts (Bremen–Paris–São Paulo)',
    spec: { route: 'BRE-CDG-GRU', airline: 'AF', badLeg: 0, what: 'delayed', arrival: '9plus', reason: 'none' },
    expect: { regime: 'EU', strength: 'likely', perPerson: 600, cites: 'Folkerts' } },
  { name: 'Distance is straight line origin to final destination, not miles flown', source: 'CJEU C-559/16 Bossen (Rome–Brussels–Hamburg)',
    spec: { route: 'FCO-BRU-HAM', airline: 'SN', badLeg: 1, what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'EU', perPerson: 250 } },
  { name: 'Technical fault is not extraordinary', source: 'CJEU C-549/07 Wallentin-Hermann (Vienna–Brindisi cancelled)',
    spec: { route: 'VIE-BDS', airline: 'OS', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'tech' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 250, refundToo: true, cites: 'Wallentin-Hermann' } },
  { name: 'Inbound to EU on an EU airline is covered', source: 'CJEU C-257/14 van der Lans (Quito–Amsterdam, KLM)',
    spec: { route: 'UIO-AMS', airline: 'KL', what: 'delayed', arrival: '9plus', reason: 'tech' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 600, contested: false } },
  { name: 'Bird strike usually excuses the airline', source: 'CJEU C-315/15 Pešková (Burgas–Ostrava)',
    spec: { route: 'BOJ-OSR', airline: 'EU', what: 'delayed', arrival: '4to6', reason: 'other' },
    expect: { regime: 'EU', strength: 'longshot', perPerson: 250, cites: 'Pešková' } },
  { name: 'Wildcat strike by own staff is not extraordinary', source: 'CJEU C-195/17 Krüsemann (TUIfly)',
    spec: { route: 'DUS-PMI', airline: 'X3', what: 'delayed', arrival: '4to6', reason: 'strike' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 250, cites: 'Krüsemann' } },
  { name: 'Union strike by own pilots is not extraordinary', source: 'CJEU C-28/20 Airhelp v SAS',
    spec: { route: 'ARN-CPH', airline: 'SK', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'strike' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 250, cites: 'Airhelp v SAS' } },
  { name: 'Disruptive passenger can excuse the airline', source: 'CJEU C-74/19 LE v TAP (Fortaleza–Lisbon–Oslo)',
    spec: { route: 'FOR-LIS-OSL', airline: 'TP', badLeg: 0, what: 'delayed', arrival: '9plus', reason: 'passenger' },
    expect: { regime: 'EU', strength: 'longshot', perPerson: 600, contested: false } },
  { name: 'Single booking from the EU is covered on a non-EU leg', source: 'CJEU C-537/17 Wegener (Berlin–Casablanca–Agadir)',
    spec: { route: 'BER-CMN-AGA', airline: 'AT', badLeg: 1, what: 'bumped', arrival: 'never' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 400 } },
  { name: 'Non-EU airline on a later leg of a trip from the EU is covered', source: 'CJEU C-502/18 České aerolinie (Prague–Abu Dhabi–Bangkok)',
    spec: { route: 'PRG-AUH-BKK', airline: 'EY', badLeg: 1, what: 'delayed', arrival: '6to9', reason: 'none' },
    expect: { regime: 'EU', strength: 'likely', perPerson: 600 } },
  { name: 'Return leg from outside the EU on a non-EU airline is not covered', source: 'CJEU C-173/07 Emirates (Manila–Dubai–Düsseldorf)',
    spec: { route: 'MNL-DXB-DUS', airline: 'EK', badLeg: 1, what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'tech' },
    expect: { empty: true } },
  { name: 'Intra-EU trips over 1,500 km pay €400 even beyond 3,500 km', source: 'Reg. 261/2004 art. 7(1)(b) (Paris–Réunion)',
    spec: { route: 'CDG-RUN', airline: 'AF', what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'EU', perPerson: 400 } },
  { name: 'Long-haul 3 to 4 hours late pays half', source: 'Reg. 261/2004 art. 7(2)(c); Sturgeon para. 63',
    spec: { route: 'MAD-JFK', airline: 'IB', what: 'delayed', arrival: '3to4', reason: 'tech' },
    expect: { regime: 'EU', perPerson: 300, halved: true } },
  { name: 'Under 3 hours late pays nothing', source: 'CJEU C-402/07 Sturgeon; C-452/13 Germanwings',
    spec: { route: 'MAD-BCN', airline: 'VY', what: 'delayed', arrival: '2to3', reason: 'tech' },
    expect: { regime: 'EU', strength: 'none', total: 0 } },
  { name: '7 to 13 days notice with a close reroute pays nothing', source: 'Reg. 261/2004 art. 5(1)(c)(ii)',
    spec: { route: 'FRA-LIS', airline: 'LH', what: 'cancelled', notice: '7to13', arrival: '2to3', earlierBy: 2, reason: 'tech' },
    expect: { regime: 'EU', strength: 'none', total: 0 } },
  { name: '7 to 13 days notice, reroute left over 2 hours early, pays', source: 'Reg. 261/2004 art. 5(1)(c)(ii)',
    spec: { route: 'FRA-LIS', airline: 'LH', what: 'cancelled', notice: '7to13', arrival: '2to3', earlierBy: 3, reason: 'tech' },
    expect: { regime: 'EU', perPerson: 200, halved: true } },
  { name: 'Under 7 days notice, reroute under 2 hours late, pays nothing', source: 'Reg. 261/2004 art. 5(1)(c)(iii)',
    spec: { route: 'MAD-CDG', airline: 'AF', what: 'cancelled', notice: 'lt7', arrival: '1to2', earlierBy: 0, reason: 'crew' },
    expect: { regime: 'EU', strength: 'none', total: 0 } },
  { name: 'Under 7 days notice, short-haul reroute over 2 hours late pays in full', source: 'Reg. 261/2004 art. 5 and 7(2)(a)',
    spec: { route: 'MAD-CDG', airline: 'AF', what: 'cancelled', notice: 'lt7', arrival: '2to3', reason: 'crew' },
    expect: { regime: 'EU', perPerson: 250, halved: false } },
  { name: 'Medium-haul reroute within 3 hours pays half', source: 'Reg. 261/2004 art. 7(2)(b)',
    spec: { route: 'FRA-LIS', airline: 'LH', what: 'cancelled', notice: 'lt7', arrival: '2to3', reason: 'tech' },
    expect: { regime: 'EU', perPerson: 200, halved: true } },
  { name: '14 days notice pays nothing', source: 'Reg. 261/2004 art. 5(1)(c)(i)',
    spec: { route: 'FRA-LIS', airline: 'LH', what: 'cancelled', notice: '14plus', arrival: 'never', reason: 'tech' },
    expect: { regime: 'EU', strength: 'none', total: 0 } },
  { name: 'Denied boarding pays whatever the reason', source: 'CJEU C-22/11 Finnair (Barcelona–Helsinki)',
    spec: { route: 'BCN-HEL', airline: 'AY', what: 'bumped', arrival: '9plus' },
    expect: { regime: 'EU', strength: 'strong', perPerson: 400, cites: 'Finnair' } },
  { name: 'Volunteers get what they agreed, not compensation', source: 'Reg. 261/2004 art. 4(1)',
    spec: { route: 'MAD-JFK', airline: 'IB', what: 'bumped', volunteered: true },
    expect: { regime: 'EU', strength: 'none', total: 0 } },
  { name: 'Denied boarding, reroute within 3 hours, pays half', source: 'Reg. 261/2004 art. 7(2)(b)',
    spec: { route: 'BCN-HEL', airline: 'AY', what: 'bumped', arrival: '2to3' },
    expect: { regime: 'EU', perPerson: 200, halved: true } },
  { name: 'Gave up after a 5 hour delay: refund within 7 days', source: 'Reg. 261/2004 art. 6(1)(iii) and 8(1)(a)',
    spec: { route: 'BCN-FCO', airline: 'VY', what: 'delayed', arrival: 'never', reason: 'tech' },
    expect: { regime: 'EU', refund: true, total: 0, payBy: 'days:7' } },
  { name: 'Weather is a long shot', source: 'Reg. 261/2004 recital 14',
    spec: { route: 'DUB-LIS', airline: 'FR', what: 'delayed', arrival: '4to6', reason: 'weather' },
    expect: { regime: 'EU', strength: 'longshot', perPerson: 400 } },
  { name: 'Trip from outside on a non-EU airline, bad leg inside the EU, is contested', source: 'CJEU C-537/17 Wegener (single-journey reasoning)',
    spec: { route: 'BKK-FRA-FCO', airline: 'TG', badLeg: 1, what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'EU', strength: 'longshot', contested: true } },
  { name: 'Inbound to the EU on a non-EU airline is not covered', source: 'Reg. 261/2004 art. 3(1)(b)',
    spec: { route: 'GRU-CDG', airline: 'LA', what: 'delayed', arrival: '6to9', reason: 'crew' },
    expect: { empty: true } },
  { name: 'Inbound EU flight: escalate to the arrival country', source: 'Reg. 261/2004 art. 16(1)',
    spec: { route: 'JFK-CDG', airline: 'AF', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'tech', passengers: 2 },
    expect: { regime: 'EU', perPerson: 600, total: 1200, refundToo: true, escalate: 'France', also: ['US'] } },
  // UK 261
  { name: 'UK long-haul delay', source: 'UK 261 art. 7; Jet2.com v Huzar [2014] EWCA Civ 791',
    spec: { route: 'LHR-JFK', airline: 'BA', what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'UK', strength: 'strong', perPerson: 520, cites: 'Huzar' } },
  { name: 'UK crew illness', source: 'Lipton v BA City Flyer [2021] EWCA Civ 454',
    spec: { route: 'EDI-LHR', airline: 'BA', what: 'delayed', arrival: '3to4', reason: 'crew' },
    expect: { regime: 'UK', strength: 'strong', perPerson: 220, cites: 'Lipton' } },
  { name: 'Inbound to the UK on a UK airline is covered', source: 'UK 261 art. 3(1)(b)',
    spec: { route: 'JFK-LHR', airline: 'VS', what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'UK', perPerson: 520, also: ['US'] } },
  { name: 'Inbound to the UK on a US airline is not covered', source: 'UK 261 art. 3(1)(b)',
    spec: { route: 'JFK-LHR', airline: 'DL', what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'US', none: ['UK', 'EU'] } },
  { name: 'UK to EU on an EU airline: both regimes apply', source: 'UK 261 art. 3(1)(a); Reg. 261/2004 art. 3(1)(b)',
    spec: { route: 'LHR-CDG', airline: 'AF', what: 'delayed', arrival: '4to6', reason: 'tech' },
    expect: { regime: 'UK', perPerson: 220, also: ['EU'] } },
  // Canada APPR
  { name: 'Large carrier, 6 to 9 hours, crew shortage', source: 'APPR s. 19(1)(a)(ii)',
    spec: { route: 'YYZ-YVR', airline: 'AC', what: 'delayed', arrival: '6to9', reason: 'crew' },
    expect: { regime: 'CA', strength: 'strong', perPerson: 700 } },
  { name: 'Large carrier, 9 hours plus', source: 'APPR s. 19(1)(a)(iii)',
    spec: { route: 'YYZ-YVR', airline: 'WS', what: 'delayed', arrival: '9plus', reason: 'crew', passengers: 4 },
    expect: { regime: 'CA', perPerson: 1000, total: 4000 } },
  { name: 'Small carrier, 3 to 6 hours', source: 'APPR s. 19(1)(b)(i)',
    spec: { route: 'YWG-YYC', airline: 'MO', what: 'delayed', arrival: '3to4', reason: 'crew' },
    expect: { regime: 'CA', perPerson: 125 } },
  { name: 'Weather is outside the airline’s control', source: 'APPR s. 10(1)',
    spec: { route: 'YYZ-YVR', airline: 'AC', what: 'delayed', arrival: '9plus', reason: 'weather' },
    expect: { regime: 'CA', strength: 'none', total: 0 } },
  { name: 'Airline staff strike is outside control in Canada', source: 'APPR s. 10(1)(h)',
    spec: { route: 'YUL-YYC', airline: 'AC', what: 'cancelled', notice: 'lt7', arrival: '9plus', reason: 'strike' },
    expect: { regime: 'CA', strength: 'none', total: 0 } },
  { name: 'Denied boarding 6 to 9 hours late, paid within 48 hours', source: 'APPR s. 20(1)(b)',
    spec: { route: 'YYZ-YVR', airline: 'AC', what: 'bumped', arrival: '6to9' },
    expect: { regime: 'CA', perPerson: 1800, payBy: 'hours:48' } },
  { name: 'Cancelled, took a refund: refund plus $400', source: 'APPR s. 19(2)',
    spec: { route: 'YYZ-YVR', airline: 'AC', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'crew' },
    expect: { regime: 'CA', perPerson: 400, refundToo: true } },
  { name: 'Under 3 hours pays nothing in Canada', source: 'APPR s. 19(1)',
    spec: { route: 'YYZ-YVR', airline: 'AC', what: 'delayed', arrival: '2to3', reason: 'crew' },
    expect: { regime: 'CA', strength: 'none', total: 0 } },
  { name: 'EU departure to Canada: both regimes, EU stronger here', source: 'Reg. 261/2004 art. 3; APPR s. 1',
    spec: { route: 'CDG-YUL', airline: 'AC', what: 'delayed', arrival: '9plus', reason: 'tech' },
    expect: { regime: 'EU', perPerson: 600, also: ['CA'] } },
  // US DOT
  { name: 'Domestic bump, 1 to 2 hours late: 200% of fare', source: '14 CFR 250.5(a)(1)',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'bumped', arrival: '1to2', fareUsd: 300 },
    expect: { regime: 'US', perPerson: 600, payBy: 'same-day' } },
  { name: 'Domestic bump, over 2 hours late: 400% of fare', source: '14 CFR 250.5(a)(2)',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'bumped', arrival: '2to3', fareUsd: 300 },
    expect: { regime: 'US', perPerson: 1200 } },
  { name: 'Domestic bump is capped at $2,150', source: '14 CFR 250.5(a)(2); 89 FR 84815 (2024)',
    spec: { route: 'ORD-LAX', airline: 'UA', what: 'bumped', arrival: '4to6', fareUsd: 800 },
    expect: { regime: 'US', perPerson: 2150 } },
  { name: 'International bump, 2 to 3 hours late: 200% of fare', source: '14 CFR 250.5(a)(1)',
    spec: { route: 'JFK-MEX', airline: 'DL', what: 'bumped', arrival: '2to3', fareUsd: 300 },
    expect: { regime: 'US', perPerson: 600 } },
  { name: 'International bump, 200% tier capped at $1,075', source: '14 CFR 250.5(a)(1); 89 FR 84815 (2024)',
    spec: { route: 'JFK-MEX', airline: 'DL', what: 'bumped', arrival: '3to4', fareUsd: 900 },
    expect: { regime: 'US', perPerson: 1075 } },
  { name: 'Bump within an hour pays nothing', source: '14 CFR 250.5(b)',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'bumped', arrival: 'lt1', fareUsd: 300 },
    expect: { regime: 'US', strength: 'none', total: 0 } },
  { name: 'Unknown fare shows the cap only', source: '14 CFR 250.5',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'bumped', arrival: 'never' },
    expect: { regime: 'US', perPerson: 2150, capOnly: true } },
  { name: 'US volunteer gets no compensation', source: '14 CFR 250.2b',
    spec: { route: 'JFK-LAX', airline: 'DL', what: 'bumped', volunteered: true },
    expect: { regime: 'US', strength: 'none', total: 0, refund: false } },
  { name: 'Cancelled and didn’t fly: cash refund', source: '14 CFR 260.6',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'weather' },
    expect: { regime: 'US', strength: 'strong', refund: true, payBy: 'days:7' } },
  { name: 'International delay refund depends on reaching 6 hours', source: '14 CFR 260.2 (significant change)',
    spec: { route: 'JFK-MEX', airline: 'DL', what: 'delayed', arrival: 'never', reason: 'tech' },
    expect: { regime: 'US', strength: 'likely', refund: true } },
  { name: 'US delay where you still flew: no cash', source: 'DOT: no federal delay compensation',
    spec: { route: 'ORD-LAX', airline: 'AA', what: 'delayed', arrival: '6to9', reason: 'tech' },
    expect: { regime: 'US', strength: 'none', total: 0 } }
];

for (const k of CASES) {
  test(`${k.name} [${k.source}]`, () => {
    const out = evaluate(claim(k.spec));
    const e = k.expect;
    if (e.empty) {
      assert.equal(out.length, 0, `expected no regime, got ${out.map(v => v.regime).join(',')}`);
      return;
    }
    const v = out[0];
    assert.ok(v, 'no verdict');
    if (e.regime) assert.equal(v.regime, e.regime);
    if (e.strength) assert.equal(v.strength, e.strength);
    if (e.perPerson !== undefined) assert.equal(v.perPerson, e.perPerson);
    if (e.total !== undefined) assert.equal(v.total, e.total);
    if (e.refund !== undefined) assert.equal(v.refund, e.refund);
    if (e.refundToo !== undefined) assert.equal(v.refundToo, e.refundToo);
    if (e.halved !== undefined) assert.equal(v.halved, e.halved);
    if (e.contested !== undefined) assert.equal(v.contested, e.contested);
    if (e.capOnly !== undefined) assert.equal(v.capOnly, e.capOnly);
    if (e.cites) assert.ok(v.citations.some(c => c.label.includes(e.cites ?? '')), `missing citation ${e.cites}`);
    if (e.escalate) assert.ok(v.escalateTo.includes(e.escalate), v.escalateTo);
    if (e.payBy) {
      const p = v.payBy;
      assert.equal(p.kind === 'days' ? `days:${p.days}` : p.kind === 'hours' ? `hours:${p.hours}` : 'same-day', e.payBy);
    }
    for (const r of e.also ?? []) assert.ok(out.some(x => x.regime === r), `expected ${r} too`);
    for (const r of e.none ?? []) assert.ok(!out.some(x => x.regime === r), `did not expect ${r}`);
  });
}

test('great-circle distances match published figures within 1%', () => {
  const pairs: [string, string, number][] = [
    ['LHR', 'JFK', 5555],
    ['CDG', 'RUN', 9370],
    ['SYD', 'LAX', 12051]
  ];
  for (const [a, b, km] of pairs) {
    const d = greatCircleKm(airport(a), airport(b));
    assert.ok(Math.abs(d - km) / km < 0.01, `${a}-${b} ${d} vs ${km}`);
  }
});
