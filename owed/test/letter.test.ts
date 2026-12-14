import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/rules/evaluate.ts';
import { letter, nextStepText } from '../src/letter/letter.ts';
import { claim, type Spec } from './helpers.ts';

const D = { names: 'Ana Ruiz, Tom Ruiz', bookingRef: 'k7pq2m', flightNumber: 'tp 203' };

function make(spec: Spec): { subject: string; body: string; next: string } {
  const c = claim(spec);
  const v = evaluate(c)[0];
  if (!v) throw new Error('no verdict');
  return { ...letter(c, v, D), next: nextStepText(v) };
}

test('compensation letter states facts, amount, law and deadline', () => {
  const l = make({ route: 'MAD-LIS-JFK', airline: 'TP', badLeg: 1, what: 'delayed', arrival: '4to6', reason: 'tech', passengers: 2 });
  assert.match(l.subject, /^Compensation claim, flight TP203 on 20 November 2026, booking K7PQ2M$/);
  assert.match(l.body, /changing planes in Lisbon/);
  assert.match(l.body, /reached New York more than 4 hours late/);
  assert.match(l.body, /€600, as the trip from Madrid to New York is 5,761 km/);
  assert.match(l.body, /Please pay €1,200 in total within 14 days/);
  assert.match(l.body, /Article 5\(3\)/);
  assert.match(l.body, /national enforcement body in Portugal/);
  assert.match(l.body, /Kind regards,\nAna Ruiz$/);
  assert.equal(l.next, 'Give them 14 days to pay.');
});

test('denied boarding letter never invites an extraordinary-circumstances defence', () => {
  const l = make({ route: 'FRA-LIS', airline: 'LH', what: 'bumped', arrival: '9plus' });
  assert.doesNotMatch(l.body, /Article 5\(3\)/);
  assert.match(l.body, /Article 4\(3\)/);
});

test('refund-only letter is a refund request with a 7 day deadline', () => {
  const l = make({ route: 'BCN-FCO', airline: 'VY', what: 'delayed', arrival: 'never', reason: 'tech' });
  assert.match(l.subject, /^Refund request/);
  assert.match(l.body, /within 7 days/);
  assert.doesNotMatch(l.body, /Article 5\(3\)/);
  assert.doesNotMatch(l.body, /14 days/);
  assert.equal(l.next, 'Give them 7 days to refund you.');
});

test('long-shot reasons ask for evidence once', () => {
  const l = make({ route: 'DUB-LIS', airline: 'FR', what: 'delayed', arrival: '4to6', reason: 'weather' });
  assert.equal(l.body.match(/evidence/g)?.length, 1);
});

test('US bump asks for same-day payment and the fare percentage when fare unknown', () => {
  const l = make({ route: 'ORD-LAX', airline: 'AA', what: 'bumped', arrival: 'never' });
  assert.match(l.body, /400% of the one-way fare/);
  assert.match(l.body, /up to \$2,150/);
  assert.match(l.body, /on the day of denied boarding/);
  assert.match(l.body, /settled promptly/);
  assert.equal(l.next, 'Ask to be paid on the spot: the law says the same day.');
});

test('Canadian bump letter asks for payment within 48 hours', () => {
  const l = make({ route: 'YYZ-YVR', airline: 'AC', what: 'bumped', arrival: '6to9' });
  assert.match(l.body, /CA\$1,800 in total within 48 hours/);
  assert.match(l.body, /settled within 48 hours/);
});

test('Canadian delay letter gives 30 days and names the CTA', () => {
  const l = make({ route: 'YYZ-YVR', airline: 'AC', what: 'delayed', arrival: '6to9', reason: 'crew' });
  assert.match(l.body, /within 30 days/);
  assert.match(l.body, /Canadian Transportation Agency/);
});

test('cancelled and did not travel asks for refund too', () => {
  const l = make({ route: 'JFK-CDG', airline: 'AF', what: 'cancelled', notice: 'lt7', arrival: 'never', reason: 'tech' });
  assert.match(l.body, /also refund the full ticket price/);
  assert.match(l.body, /national enforcement body in France/);
});

test('blank details show clear placeholders', () => {
  const c = claim({ route: 'MAD-BCN', airline: 'VY', what: 'delayed', arrival: '4to6', reason: 'tech' });
  const v = evaluate(c)[0];
  assert.ok(v);
  const l = letter(c, v, { names: '', bookingRef: '', flightNumber: '' });
  assert.match(l.subject, /\[flight number\].*\[booking reference\]/);
  assert.match(l.body, /\[your name\]$/);
});
