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
