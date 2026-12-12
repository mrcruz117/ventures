import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDeadlines, ticketStatus } from '../web/js/engine.js';
import { ymd, ymdhm } from '../web/js/dates.js';
import { STATES } from '../web/js/states.js';
import { holidaySet } from '../web/js/holidays.js';

const d = (state, at) => computeDeadlines(state, at);

test('every rule has a status and sources unless unverified', () => {
  for (const s of Object.values(STATES)) {
    for (const key of ['wait', 'maxAdvance', 'life', 'renew', 'positiveResponse', 'tolerance']) {
      const r = s[key];
      assert.ok(r, `${s.code}.${key} missing`);
      assert.ok(['excerpt', 'official', 'conflict', 'unverified'].includes(r.status), `${s.code}.${key} status`);
      assert.ok(r.text, `${s.code}.${key} text`);
      if (r.status !== 'unverified') assert.ok(r.sources.length > 0, `${s.code}.${key} needs a source`);
      for (const src of r.sources) assert.match(src.url, /^https:\/\//);
    }
    if (s.centerUrl !== null) assert.match(s.centerUrl, /^https:\/\//);
    for (const c of s.conflicts) assert.ok(c.length > 20, `${s.code} conflict explained`);
  }
});

test('holidays: federal observance shifts', () => {
  const h = holidaySet({ names: ['independenceDay', 'christmasDay', 'thanksgiving', 'memorialDay'], observe: 'federal' }, 2026, 2027);
  assert.ok(h.has('2026-07-03')); // July 4 2026 is a Saturday
  assert.ok(h.has('2027-07-05')); // July 4 2027 is a Sunday
  assert.ok(h.has('2026-11-26'));
  assert.ok(h.has('2026-05-25'));
  assert.ok(h.has('2027-12-24')); // Christmas 2027 is Saturday
});

test('CA: 2 working days, notice day excluded', () => {
  // Mon Mar 2 2026 notice -> Tue, Wed count -> earliest Thu Mar 5
  assert.equal(ymdhm(d('CA', '2026-03-02T15:00').start), '2026-03-05T00:00');
  // Thu notice -> Fri, Mon -> Tue
  assert.equal(ymd(d('CA', '2026-03-05T09:00').start), '2026-03-10');
  // Fri notice -> Mon, Tue -> Wed
  assert.equal(ymd(d('CA', '2026-03-06T09:00').start), '2026-03-11');
});

test('CA: 28-day life read conservatively (notice day = day 1)', () => {
  const r = d('CA', '2026-03-02T15:00');
  assert.equal(ymd(r.lastValidDay), '2026-03-29');
  assert.equal(ymd(r.renewBy), '2026-03-29');
});

test('FL: 2 full business days, skips holidays', () => {
  // Wed Nov 25 2026: Thanksgiving Thu 26 and day after Fri 27 skipped -> Mon 30, Tue Dec 1 -> Wed Dec 2
  assert.equal(ymd(d('FL', '2026-11-25T10:00').start), '2026-12-02');
  assert.equal(ymd(d('FL', '2026-11-25T10:00').lastValidDay), '2026-12-24');
});

test('waiting period rolls past a weekend to a working day', () => {
  // FL Wed notice -> Thu, Fri counted -> next working day is Mon, not Sat
  assert.equal(ymd(d('FL', '2026-03-04T10:00').start), '2026-03-09');
});

test('TX: 48 hours excluding weekends', () => {
  assert.equal(ymdhm(d('TX', '2026-03-02T10:30').start), '2026-03-04T10:30'); // Mon -> Wed
  assert.equal(ymdhm(d('TX', '2026-03-06T15:00').start), '2026-03-10T15:00'); // Fri -> Tue
  assert.equal(ymdhm(d('TX', '2026-03-07T11:00').start), '2026-03-11T00:00'); // Sat notice -> clock starts Mon
  assert.equal(ymd(d('TX', '2026-03-02T10:30').lastValidDay), '2026-03-15');
});

test('GA: 3 business days wait, renew 3 business days before expiry', () => {
  const r = d('GA', '2026-03-02T08:00'); // Mon
  assert.equal(ymd(r.start), '2026-03-06'); // Tue Wed Thu -> Fri
  assert.equal(ymd(r.lastValidDay), '2026-03-31');
  assert.equal(ymd(r.renewBy), '2026-03-26'); // Tue 31 -> Mon 30, Fri 27, Thu 26
});

test('NC: 28 calendar days, update 3 working days before the 28th day', () => {
  const r = d('NC', '2026-03-02T08:00');
  assert.equal(ymd(r.start), '2026-03-06');
  assert.equal(ymd(r.lastValidDay), '2026-03-29'); // Sun
  assert.equal(ymd(r.renewBy), '2026-03-25'); // Fri 27, Thu 26, Wed 25
});

test('OH: 2 working days, must start within 16 calendar days, then no fixed expiry', () => {
  const r = d('OH', '2026-03-02T08:00');
  assert.equal(ymd(r.start), '2026-03-05');
  assert.equal(r.lastValidDay, null);
  assert.equal(ymd(r.startBy), '2026-03-17');
  const t = { state: 'OH', notifiedAt: '2026-03-02T08:00', responses: [{ name: 'gas', status: 'clear' }] };
  assert.equal(ticketStatus(t, '2026-03-10T08:00').code, 'clear');
  assert.equal(ticketStatus(t, '2026-03-18T08:00').code, 'startwindow');
  t.workStarted = true;
  assert.equal(ticketStatus(t, '2026-04-30T08:00').code, 'clear');
});

test('AZ: 15 working days counted with weekends only (earliest reading), renew 2 working days before', () => {
  const r = d('AZ', '2026-05-20T08:00'); // Wed; Memorial Day May 25 is NOT skipped for the life
  assert.equal(ymd(r.lastValidDay), '2026-06-10');
  assert.equal(ymd(r.renewBy), '2026-06-08');
  assert.equal(ymd(r.start), '2026-05-26'); // Thu, Fri counted; Mon 25 is Memorial Day -> Tue
});

test('PA: 3 business days, no fixed ticket life', () => {
  const r = d('PA', '2026-03-02T08:00');
  assert.equal(ymd(r.start), '2026-03-06');
  assert.equal(r.lastValidDay, null);
  const t = { state: 'PA', notifiedAt: '2026-03-02T08:00', responses: [{ name: 'PPL', status: 'marked' }] };
  assert.equal(ticketStatus(t, '2026-06-01T08:00').code, 'clear');
});

test('ticketStatus walks through the life of a ticket', () => {
  const t = { state: 'CA', notifiedAt: '2026-03-02T15:00', responses: [{ name: 'PG&E', status: 'pending' }, { name: 'AT&T', status: 'clear' }] };
  assert.equal(ticketStatus(t, '2026-03-03T08:00').code, 'waiting');
  assert.equal(ticketStatus(t, '2026-03-05T08:00').code, 'pending');
  t.responses[0].status = 'marked';
  assert.equal(ticketStatus(t, '2026-03-05T08:00').code, 'clear');
  assert.equal(ticketStatus(t, '2026-03-05T08:00').canDig, true);
  assert.equal(ticketStatus(t, '2026-03-29T08:00').code, 'renew');
  assert.equal(ticketStatus(t, '2026-03-30T08:00').code, 'expired');
  t.responses[1].status = 'conflict';
  assert.equal(ticketStatus(t, '2026-03-05T08:00').code, 'conflict');
});

test('printed ticket dates override estimates', () => {
  const t = { state: 'TX', notifiedAt: '2026-03-02T10:30', printedStart: '2026-03-05T07:00', printedExpires: '2026-03-20', responses: [{ name: 'x', status: 'clear' }] };
  const s = ticketStatus(t, '2026-03-04T12:00');
  assert.equal(s.code, 'waiting');
  assert.equal(s.startSource, 'ticket');
  assert.equal(ymd(s.lastValidDay), '2026-03-20');
  assert.equal(s.expirySource, 'ticket');
  assert.equal(ticketStatus(t, '2026-03-18T12:00').code, 'clear');
  assert.equal(ticketStatus(t, '2026-03-21T00:01').code, 'expired');
});

test('no responses recorded means "check", not clear', () => {
  const s = ticketStatus({ state: 'FL', notifiedAt: '2026-03-02T10:00', responses: [] }, '2026-03-10T10:00');
  assert.equal(s.code, 'check');
  assert.equal(s.canDig, false);
});

test('IL: start within 14 days AND 28-day life', () => {
  const r = d('IL', '2026-03-02T10:00');
  assert.equal(ymdhm(r.start), '2026-03-04T10:00');
  assert.equal(ymd(r.startBy), '2026-03-15');
  assert.equal(ymd(r.lastValidDay), '2026-03-29');
  const t = { state: 'IL', notifiedAt: '2026-03-02T10:00', responses: [{ name: 'ComEd', status: 'clear' }] };
  assert.equal(ticketStatus(t, '2026-03-16T08:00').code, 'startwindow');
  t.workStarted = true;
  assert.equal(ticketStatus(t, '2026-03-16T08:00').code, 'clear');
  assert.equal(ticketStatus(t, '2026-03-30T08:00').code, 'expired');
});

test('NY: start within 10 working days, then no fixed expiry while marks are maintained', () => {
  const r = d('NY', '2026-03-02T10:00');
  assert.equal(ymd(r.start), '2026-03-05');
  assert.equal(ymd(r.startBy), '2026-03-16');
  assert.equal(r.lastValidDay, null);
  const t = { state: 'NY', notifiedAt: '2026-03-02T10:00', workStarted: true, responses: [{ name: 'Con Ed', status: 'clear' }] };
  assert.equal(ticketStatus(t, '2026-03-20T08:00').code, 'clear');
  assert.equal(ticketStatus({ state: 'CT', notifiedAt: '2026-03-02T10:00', responses: [{ name: 'x', status: 'clear' }] }, '2026-03-20T08:00').code, 'noexpiry');
});

test('MI: 72 business hours, 21-day life; VA 15 working days; WA 45 days', () => {
  assert.equal(ymdhm(d('MI', '2026-03-06T14:00').start), '2026-03-11T14:00'); // Fri 2pm -> Wed 2pm
  assert.equal(ymd(d('MI', '2026-03-02T10:00').lastValidDay), '2026-03-22');
  assert.equal(ymd(d('VA', '2026-03-02T10:00').lastValidDay), '2026-03-23'); // 15 weekdays after Mon Mar 2
  assert.equal(ymd(d('WA', '2026-03-02T10:00').lastValidDay), '2026-04-15');
});

test('IN: start at 7:00 a.m. after 2 full working days; expires 20 days AFTER notice date', () => {
  const r = d('IN', '2026-03-02T15:00'); // Mon
  assert.equal(ymdhm(r.start), '2026-03-05T07:00'); // Tue, Wed counted -> Thu 7am
  assert.equal(ymd(r.lastValidDay), '2026-03-22');
});

test('TN: 15-day life counted from the legal start date; renew 3 working days before', () => {
  const r = d('TN', '2026-03-02T10:00'); // Mon -> Tue Wed Thu -> start Fri Mar 6
  assert.equal(ymd(r.start), '2026-03-06');
  assert.equal(ymd(r.lastValidDay), '2026-03-20');
  assert.equal(ymd(r.renewBy), '2026-03-17');
});

test('NJ, CO, MO basics', () => {
  const nj = d('NJ', '2026-03-02T10:00');
  assert.equal(ymd(nj.start), '2026-03-06');
  assert.equal(ymd(nj.startBy), '2026-03-16');
  assert.equal(ymd(nj.lastValidDay), '2026-05-04'); // 45 weekdays after Mar 2
  assert.equal(ymd(d('CO', '2026-03-02T10:00').lastValidDay), '2026-03-31');
  const mo = d('MO', '2026-03-02T10:00');
  assert.equal(mo.lastValidDay, null);
  assert.equal(ymd(mo.startBy), '2026-03-16');
});

test('MN, WI, MA, MD, SC', () => {
  const mn = d('MN', '2026-03-02T15:00'); // Mon -> Tue, Wed -> Thu
  assert.equal(ymd(mn.start), '2026-03-05');
  assert.equal(ymd(mn.lastValidDay), '2026-03-18'); // 14 days from Thu Mar 5, day 1
  assert.equal(ymd(mn.renewBy), '2026-03-16');
  const wi = d('WI', '2026-03-02T10:00');
  assert.equal(ymd(wi.startBy), '2026-03-15'); // from legal start Fri Mar 6
  assert.equal(wi.lastValidDay, null);
  assert.equal(ymdhm(d('MA', '2026-03-06T09:00').start), '2026-03-11T09:00'); // Fri 9am + 72 business hours
  const md = d('MD', '2026-03-02T10:00'); // start Fri Mar 6; +12 weekdays
  assert.equal(ymd(md.start), '2026-03-06');
  assert.equal(ymd(md.lastValidDay), '2026-03-24');
  const sc = d('SC', '2026-03-02T10:00'); // start Fri Mar 6 = day 1 -> 15th working day
  assert.equal(ymd(sc.lastValidDay), '2026-03-26');
});

test('AL, LA, KY, OK, OR', () => {
  const al = d('AL', '2026-03-02T10:00'); // start Thu Mar 5 = day 1, 20 working days
  assert.equal(ymd(al.start), '2026-03-05');
  assert.equal(ymd(al.lastValidDay), '2026-04-01');
  const la = d('LA', '2026-03-02T10:00');
  assert.equal(ymdhm(la.start), '2026-03-04T10:00');
  assert.equal(ymd(la.startBy), '2026-03-08'); // from legal start Wed Mar 4
  assert.equal(ymd(d('KY', '2026-03-02T10:00').lastValidDay), '2026-03-22');
  const ok = d('OK', '2026-03-02T10:00');
  assert.equal(ymd(ok.lastValidDay), '2026-03-17'); // start Wed Mar 4 10:00 -> day 1
  assert.equal(ymd(d('OR', '2026-03-02T10:00').lastValidDay), '2026-03-31');
});

test('IA, KS', () => {
  assert.equal(ymdhm(d('IA', '2026-03-06T15:00').start), '2026-03-10T15:00');
  assert.equal(ymd(d('IA', '2026-03-02T10:00').lastValidDay), '2026-03-21');
  assert.equal(ymd(d('KS', '2026-03-02T10:00').start), '2026-03-05');
  assert.equal(ymd(d('KS', '2026-03-02T10:00').lastValidDay), '2026-03-16');
});

test('UT, NV, AR, MS, CT', () => {
  const ut = d('UT', '2026-03-02T10:00'); // start Fri Mar 6, 14 days with day 1
  assert.equal(ymd(ut.start), '2026-03-06');
  assert.equal(ymd(ut.lastValidDay), '2026-03-19');
  assert.equal(ymd(ut.renewBy), '2026-03-16');
  assert.equal(ymd(d('NV', '2026-03-02T10:00').lastValidDay), '2026-03-29');
  assert.equal(ymd(d('AR', '2026-03-02T10:00').lastValidDay), '2026-03-30'); // 20 weekdays after Mar 2
  const ms = d('MS', '2026-03-02T10:00');
  assert.equal(ymd(ms.lastValidDay), '2026-03-21');
  assert.equal(ymd(ms.renewBy), '2026-03-18');
  assert.equal(d('CT', '2026-03-02T10:00').lastValidDay, null);
});

test('NM, NE, ID, WV, NH', () => {
  const nm = d('NM', '2026-03-02T10:00'); // start Thu Mar 5 = day 1, 10 working days
  assert.equal(ymd(nm.lastValidDay), '2026-03-18');
  const ne = d('NE', '2026-03-02T10:00'); // start Thu Mar 5 + 17
  assert.equal(ymd(ne.lastValidDay), '2026-03-22');
  assert.equal(ymdhm(d('ID', '2026-03-02T10:00').start), '2026-03-05T17:00');
  assert.equal(d('ID', '2026-03-02T10:00').lastValidDay, null);
  const wv = d('WV', '2026-03-02T10:00');
  assert.equal(ymd(wv.lastValidDay), '2026-03-16');
  assert.equal(ymd(wv.renewBy), '2026-03-12');
  assert.equal(ymdhm(d('NH', '2026-03-06T09:00').start), '2026-03-11T09:00');
});

test('MT, ME, VT, RI, DE', () => {
  const mt = d('MT', '2026-03-02T10:00');
  assert.equal(ymd(mt.startBy), '2026-04-03'); // from legal start Thu Mar 5
  assert.equal(mt.lastValidDay, null);
  const me = d('ME', '2026-03-02T10:00');
  assert.equal(ymd(me.startBy), '2026-03-31');
  assert.equal(ymd(me.lastValidDay), '2026-04-30');
  assert.equal(ymdhm(d('VT', '2026-03-06T15:00').start), '2026-03-10T15:00');
  assert.equal(ymd(d('RI', '2026-03-02T10:00').startBy), '2026-03-31');
  const de = d('DE', '2026-03-02T10:00');
  assert.equal(ymd(de.start), '2026-03-05');
  assert.equal(ymd(de.startBy), '2026-03-11');
});

test('SD, ND, WY, AK, HI, DC', () => {
  assert.equal(ymd(d('SD', '2026-03-02T10:00').lastValidDay), '2026-03-25'); // start Thu Mar 5 + 20
  const nd = d('ND', '2026-03-02T10:00');
  assert.equal(ymdhm(nd.start), '2026-03-04T10:00');
  assert.equal(ymd(nd.lastValidDay), '2026-03-24');
  assert.equal(ymd(d('WY', '2026-03-02T10:00').lastValidDay), '2026-03-20');
  const ak = d('AK', '2026-03-02T10:00');
  assert.equal(ymdhm(ak.start), '2026-03-05T08:00');
  assert.equal(ymd(ak.startBy), '2026-03-23');
  assert.equal(ymd(d('HI', '2026-03-02T10:00').start), '2026-03-10');
  const dc = d('DC', '2026-03-02T10:00');
  assert.equal(ymdhm(dc.start), '2026-03-06T10:00');
  assert.equal(ymd(dc.lastValidDay), '2026-03-16');
  assert.equal(Object.keys(STATES).length, 51);
});

test('IN renew 2 working days before expiry', () => {
  const r = d('IN', '2026-03-02T15:00'); // expires Sun Mar 22
  assert.equal(ymd(r.renewBy), '2026-03-19'); // Fri 20, Thu 19
});

test('recent changes reference known states with sources', async () => {
  const { RECENT_CHANGES } = await import('../web/js/states.js');
  for (const c of RECENT_CHANGES) {
    assert.ok(STATES[c.state], c.state);
    assert.match(c.source.url, /^https:\/\//);
    assert.match(c.date, /^\d{4}(-\d{2}-\d{2})?$/);
  }
});

test('VA renew 3 working days before the 15th working day', () => {
  const r = d('VA', '2026-03-02T10:00'); // last day Mon Mar 23
  assert.equal(ymd(r.renewBy), '2026-03-18'); // Fri 20, Thu 19, Wed 18
});

test('daysToDue counts to the start-by date until work starts, then to renew-by', () => {
  const oh = { state: 'OH', notifiedAt: '2026-03-02T10:00', responses: [{ name: 'g', status: 'clear' }] };
  assert.equal(ticketStatus(oh, '2026-03-12T08:00').daysToDue, 5); // start by Tue Mar 17
  assert.equal(ticketStatus({ ...oh, workStarted: true }, '2026-03-12T08:00').daysToDue, null); // no fixed expiry
  const ca = { state: 'CA', notifiedAt: '2026-03-02T10:00', responses: [] };
  assert.equal(ticketStatus(ca, '2026-03-20T08:00').daysToDue, 9); // renew by Sun Mar 29
});
