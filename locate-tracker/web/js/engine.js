// Ticket deadline engine. Pure functions, shared by the browser app, the state pages and tests.
// All times are wall-clock times in the ticket's state (see dates.js).
import { addDays, addMinutes, startOfDay, setTime, ymd, dow, parseWall, daysBetween } from './dates.js';
import { holidaySet } from './holidays.js';
import { STATES } from './states.js';

// Holiday sets are the same for every ticket in a state and year, so build each one once.
const HOLIDAY_CACHE = new Map();
function cachedHolidays(state, y) {
  const key = `${state.code}:${y}`;
  let hol = HOLIDAY_CACHE.get(key);
  if (!hol) {
    hol = holidaySet(state.holidays, y - 1, y + 2);
    HOLIDAY_CACHE.set(key, hol);
  }
  return hol;
}

export function makeCalendar(state, fromDate) {
  const y = fromDate.getUTCFullYear();
  const hol = state.code ? cachedHolidays(state, y) : holidaySet(state.holidays, y - 1, y + 2);
  return {
    isWorkingDay: (dt) => dow(dt) !== 0 && dow(dt) !== 6 && !hol.has(ymd(dt)),
    isHoliday: (dt) => hol.has(ymd(dt)),
  };
}

function nextWorkingDay(dt, cal) {
  let d = startOfDay(dt);
  while (!cal.isWorkingDay(d)) d = addDays(d, 1);
  return d;
}

// Earliest legal start, or null when the state's wait rule is not verified.
export function legalStart(state, notifiedAt, { earliest = false } = {}) {
  const w = state.wait;
  if (!w || w.status === 'unverified') return null;
  // earliest: weekends only, no holidays, no rolling, no start time. Used as the base for ticket
  // lives and start windows "counted from the start", which must never come out late.
  const cal = earliest
    ? { isWorkingDay: (dt) => dow(dt) !== 0 && dow(dt) !== 6 }
    : makeCalendar(state, notifiedAt);
  if (w.kind === 'fullWorkingDays') {
    // Count n full working days after the notice day, then start at the beginning of the
    // next working day (rolling past weekends/holidays keeps the estimate on the safe side).
    let d = startOfDay(notifiedAt);
    let counted = 0;
    while (counted < w.n) {
      d = addDays(d, 1);
      if (cal.isWorkingDay(d)) counted++;
    }
    if (earliest) return addDays(d, 1);
    const day = nextWorkingDay(addDays(d, 1), cal);
    if (w.startTime) {
      const [h, m] = w.startTime.split(':').map(Number);
      return setTime(day, h, m);
    }
    return day;
  }
  if (w.kind === 'businessHours') {
    // Count only minutes that fall on working days.
    let t = notifiedAt;
    let left = w.n * 60;
    while (left > 0) {
      if (!cal.isWorkingDay(t)) { t = startOfDay(addDays(t, 1)); continue; }
      const endOfDay = startOfDay(addDays(t, 1));
      const avail = (endOfDay - t) / 60000;
      if (avail >= left) { t = addMinutes(t, left); left = 0; }
      else { left -= avail; t = endOfDay; }
    }
    return t;
  }
  throw new Error(`unknown wait kind ${w.kind}`);
}

// Last day the ticket is valid (a date; valid through the end of that day), or null if the
// state's ticket life is not verified. "Valid N days from notice" is read with the notice day
// as day 1, which gives the earlier of the two possible readings.
// Base date for rules counted "from the start": the start printed on the ticket if there is one,
// otherwise the earliest possible legal start (so the deadline can only come out early).
function startBase(state, notifiedAt, printedStart) {
  return printedStart || legalStart(state, notifiedAt, { earliest: true }) || notifiedAt;
}

export function lastValidDay(state, notifiedAt, printedStart = null) {
  const l = state.life;
  if (!l || l.kind === 'unverified' || l.status === 'unverified') return null;
  const base = l.from === 'legalStart' ? startBase(state, notifiedAt, printedStart) : notifiedAt;
  // life.lastDay 'nthDayAfter': the rule says "N days after" the date, so the last day is base + N.
  // Otherwise the base day counts as day 1 (base + N - 1), the earlier reading.
  if (l.kind === 'calendarDays') return addDays(startOfDay(base), l.lastDay === 'nthDayAfter' ? l.n : l.n - 1);
  if (l.kind === 'workingDays') {
    // Count weekdays after the notice day, ignoring holidays: fewer non-working days gives the
    // earliest possible expiry, which is the safe direction for a ticket life.
    let d = startOfDay(base);
    let counted = 0;
    // countBaseDay: "valid N working days from the start" with the start day as day 1 (earlier).
    const n = l.countBaseDay ? l.n - 1 : l.n;
    while (counted < n) {
      d = addDays(d, 1);
      if (dow(d) !== 0 && dow(d) !== 6) counted++;
    }
    return d;
  }
  if (l.kind === 'none') return null;
  throw new Error(`unknown life kind ${l.kind}`);
}

// Some states require digging to START within a window after notice (state.startWindow), e.g.
// Ohio 16 calendar days, New York 10 working days, Illinois 14 calendar days. Notice day counts as
// day 1 for calendar days; working days are counted on weekdays only. Both give the earliest date.
export function startBy(state, notifiedAt, printedStart = null) {
  const w = state.startWindow;
  if (!w || w.status === 'unverified') return null;
  // from 'legalStart': the rule counts from the scheduled start / mark-by time (printed start,
  // else the earliest possible start). Counting from the call could put it before digging is allowed.
  const base = w.from === 'legalStart' ? startBase(state, notifiedAt, printedStart) : notifiedAt;
  if (w.kind === 'calendarDays') return addDays(startOfDay(base), w.n - 1);
  if (w.kind === 'workingDays') {
    let d = startOfDay(base);
    let counted = 0;
    while (counted < w.n) {
      d = addDays(d, 1);
      if (dow(d) !== 0 && dow(d) !== 6) counted++;
    }
    return d;
  }
  throw new Error(`unknown start window kind ${w.kind}`);
}

// The date by which the crew should renew to avoid a gap. Uses the state's rule when it has
// one; otherwise the last valid day itself.
export function renewBy(state, lastDay, notifiedAt) {
  if (!lastDay) return null;
  const r = state.renew || {};
  if (r.kind === 'businessDaysBefore') {
    const cal = makeCalendar(state, notifiedAt || lastDay);
    let d = lastDay;
    let counted = 0;
    while (counted < r.n) {
      d = addDays(d, -1);
      if (cal.isWorkingDay(d)) counted++;
    }
    return d;
  }
  return lastDay;
}

export function computeDeadlines(stateCode, notifiedAtStr) {
  const state = Object.hasOwn(STATES, stateCode) ? STATES[stateCode] : null;
  if (!state) throw new Error(`unsupported state ${stateCode}`);
  const notifiedAt = typeof notifiedAtStr === 'string' ? parseWall(notifiedAtStr) : notifiedAtStr;
  if (!notifiedAt) throw new Error('bad notice date');
  const start = legalStart(state, notifiedAt);
  const last = lastValidDay(state, notifiedAt);
  const renew = renewBy(state, last, notifiedAt);
  let sb = startBy(state, notifiedAt);
  // Never ask a crew to start before they are allowed to (can only happen in holiday weeks).
  if (sb && start && sb < startOfDay(start)) sb = startOfDay(start);
  return { state, notifiedAt, start, lastValidDay: last, renewBy: renew, startBy: sb };
}

// Start-by date for a ticket. Windows counted from the legal start follow a printed start date if
// the ticket has one; and a start-by date is never earlier than the start itself.
function windowEnd(est, printedStart) {
  if (!est.startBy) return null;
  const end = printedStart ? startBy(est.state, est.notifiedAt, printedStart) : est.startBy;
  const startDay = startOfDay(printedStart || est.start || est.notifiedAt);
  return end < startDay ? startDay : end;
}

// Ticket status for the tracker. Dates printed on the ticket override computed estimates.
// ticket: { state, notifiedAt, printedStart?, printedExpires?, responses: [{name, status}] }
// response status: 'pending' | 'clear' | 'marked' | 'conflict'
export function ticketStatus(ticket, nowStr) {
  const now = typeof nowStr === 'string' ? parseWall(nowStr) : nowStr;
  const est = computeDeadlines(ticket.state, ticket.notifiedAt);
  const printedStart = parseWall(ticket.printedStart);
  const printedExp = parseWall(ticket.printedExpires);
  const start = printedStart || est.start;
  const lastDay = printedExp ? startOfDay(printedExp)
    : printedStart ? lastValidDay(est.state, est.notifiedAt, printedStart) : est.lastValidDay;
  // A printed expiry with a time (e.g. 06:00) ends at that time, not at midnight.
  const expiredByTime = printedExp && (printedExp.getUTCHours() || printedExp.getUTCMinutes()) && now >= printedExp;
  const renew = (printedExp || printedStart) ? renewBy(est.state, lastDay, est.notifiedAt) : est.renewBy;
  const responses = ticket.responses || [];
  const pending = responses.filter((r) => r.status === 'pending' || !r.status);
  const conflicts = responses.filter((r) => r.status === 'conflict');

  const out = {
    start, startSource: printedStart ? 'ticket' : start ? 'estimate' : null,
    lastValidDay: lastDay, expirySource: printedExp ? 'ticket' : lastDay ? 'estimate' : null,
    renewBy: renew,
    startBy: windowEnd(est, printedStart),
    workStarted: Boolean(ticket.workStarted),
    noExpiryRule: !printedExp && est.state.life.kind === 'none',
    daysLeft: lastDay ? daysBetween(now, lastDay) : null,
    // Days until the next thing the crew must do: start digging (if not started) or renew.
    daysToDue: null,
    pending: pending.length, conflicts: conflicts.length, responses: responses.length,
  };

  const due = (!ticket.workStarted && out.startBy) || renew;
  if (due) out.daysToDue = daysBetween(now, due);
  if ((lastDay && startOfDay(now) > lastDay) || expiredByTime) return { ...out, code: 'expired', label: 'Expired - do not dig', canDig: false };
  if (out.startBy && !ticket.workStarted && start && now >= start && startOfDay(now) > out.startBy) return { ...out, code: 'startwindow', label: 'Start window passed - notify 811 again', canDig: false };
  if (!start) return { ...out, code: 'unknown', label: 'Enter the start date from your ticket', canDig: false };
  if (now < start) return { ...out, code: 'waiting', label: 'Waiting period - do not dig yet', canDig: false };
  if (conflicts.length) return { ...out, code: 'conflict', label: 'Problem with a response - call the operator', canDig: false };
  if (!responses.length) return { ...out, code: 'check', label: 'Check positive responses before digging', canDig: false };
  if (pending.length) return { ...out, code: 'pending', label: `${pending.length} response${pending.length > 1 ? 's' : ''} still pending`, canDig: false };
  if (!lastDay && out.noExpiryRule) return { ...out, code: 'clear', label: 'All clear to dig', canDig: true };
  if (!lastDay) return { ...out, code: 'noexpiry', label: 'Clear - enter expiration from your ticket', canDig: true };
  if (renew && startOfDay(now) >= renew) return { ...out, code: 'renew', label: 'Renew now', canDig: true };
  return { ...out, code: 'clear', label: 'All clear to dig', canDig: true };
}

// Short human description of a state's ticket life, for tables and page titles.
export function lifeSummary(state) {
  const l = state.life;
  if (!l || l.status === 'unverified' || l.kind === 'unverified') return 'see your ticket';
  if (l.kind === 'calendarDays') return `${l.n} calendar days`;
  if (l.kind === 'workingDays') return `${l.n} working days${l.from === 'marked' ? ' from marking' : ''}`;
  if (l.kind === 'none') return state.startWindow ? `start within ${state.startWindow.n} ${state.startWindow.kind === 'workingDays' ? 'working' : 'calendar'} days` : 'no fixed expiry';
  return 'see your ticket';
}

// The third date a crew cares about: last valid day, or start-by, or none.
export function endDate(s) {
  if (s.startBy && !s.workStarted && (!s.lastValidDay || s.startBy < s.lastValidDay)) return { label: 'Start digging by', date: s.startBy, source: 'estimate' };
  if (s.lastValidDay) return { label: 'Last valid day', date: s.lastValidDay, source: s.expirySource };
  if (s.startBy && !s.workStarted) return { label: 'Start digging by', date: s.startBy, source: 'estimate' };
  if (s.noExpiryRule) return { label: 'Expires', text: 'No fixed expiry' };
  return { label: 'Last valid day', text: 'Enter from ticket' };
}
