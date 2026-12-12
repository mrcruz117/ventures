import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDeadlines } from '../web/js/engine.js';
import { STATES } from '../web/js/states.js';
import { wall, addDays, startOfDay, ymd, ymdhm } from '../web/js/dates.js';

// Every state, every day of 2026-2027, three times of day: deadlines must be internally consistent.
test('deadline invariants hold for every state and notice date', () => {
  const problems = [];
  for (const st of Object.values(STATES)) {
    for (let d = wall(2026, 1, 1); d < wall(2028, 1, 1); d = addDays(d, 1)) {
      for (const h of [7, 13, 23]) {
        const at = new Date(d.getTime() + h * 3600000);
        const r = computeDeadlines(st.code, at);
        const tag = `${st.code} ${ymdhm(at)}`;
        if (r.start && !(r.start > at)) problems.push(`${tag}: start ${ymdhm(r.start)} not after notice`);
        if (r.start && r.lastValidDay && r.lastValidDay < startOfDay(r.start)) problems.push(`${tag}: last day ${ymd(r.lastValidDay)} before start ${ymd(r.start)}`);
        if (r.renewBy && r.lastValidDay && r.renewBy > r.lastValidDay) problems.push(`${tag}: renew-by after last day`);
        if (r.renewBy && r.renewBy < startOfDay(at)) problems.push(`${tag}: renew-by ${ymd(r.renewBy)} before notice`);
        if (r.startBy && r.startBy < startOfDay(at)) problems.push(`${tag}: start-by before notice`);
        if (r.startBy && r.start && r.startBy < startOfDay(r.start)) problems.push(`${tag}: start-by ${ymd(r.startBy)} before legal start ${ymd(r.start)}`);
        if (problems.length > 20) break;
      }
    }
  }
  assert.deepEqual(problems.slice(0, 20), []);
});

import { ticketStatus } from '../web/js/engine.js';

// Tickets with and without printed dates, checked every day for 45 days after the call.
test('ticket status never says dig before the start, after expiry, or with responses open', () => {
  // mulberry32: small, deterministic, and without the correlated low bits of a plain LCG.
  let seed = 7;
  const rnd = (n) => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (((x ^ (x >>> 14)) >>> 0) % n);
  };
  const problems = [];
  for (const st of Object.values(STATES)) {
    for (let i = 0; i < 40; i++) {
      const notice = new Date(wall(2026, 1, 1).getTime() + rnd(700) * 86400000 + (7 + rnd(14)) * 3600000);
      const est = computeDeadlines(st.code, notice);
      const t = { state: st.code, notifiedAt: ymdhm(notice), responses: [{ name: 'gas', status: 'clear' }] };
      if (rnd(2) && est.start) t.printedStart = ymdhm(addDays(est.start, rnd(12)));
      if (rnd(3) === 0) t.printedExpires = ymd(addDays(notice, 10 + rnd(30)));
      if (rnd(4) === 0) t.responses.push({ name: 'power', status: 'pending' });
      for (let k = 0; k <= 45; k++) {
        const now = new Date(startOfDay(notice).getTime() + k * 86400000 + 12 * 3600000);
        const s = ticketStatus(t, now);
        const tag = `${st.code} notice ${ymdhm(notice)} now ${ymdhm(now)} ${s.code}`;
        if (s.canDig) {
          if (!s.start || now < s.start) problems.push(`${tag}: can dig before start`);
          if (s.lastValidDay && startOfDay(now) > s.lastValidDay) problems.push(`${tag}: can dig after expiry`);
          if (s.pending || s.conflicts) problems.push(`${tag}: can dig with responses open`);
        }
        if (s.code === 'startwindow' && s.start && now < s.start) problems.push(`${tag}: start window passed before start`);
        if (s.startBy && s.start && s.startBy < startOfDay(s.start)) problems.push(`${tag}: start-by before start`);
      }
      if (problems.length > 20) break;
    }
  }
  assert.deepEqual(problems.slice(0, 20), []);
});
