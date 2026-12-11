// Holiday calendars. Each state's rules name which holidays its one-call law excludes
// and how weekend holidays are observed; this file only knows how to compute the dates.
import { wall, addDays, dow, ymd } from './dates.js';

function nthWeekday(y, month, weekday, n) {
  // n >= 1: nth weekday of month; n = -1: last
  if (n > 0) {
    const first = wall(y, month, 1);
    const off = (weekday - dow(first) + 7) % 7;
    return addDays(first, off + (n - 1) * 7);
  }
  const last = wall(y, month + 1, 0 + 1);
  const lastDay = addDays(last, -1);
  const off = (dow(lastDay) - weekday + 7) % 7;
  return addDays(lastDay, -off);
}

// Each entry returns the actual (unshifted) date for year y.
export const HOLIDAY_DEFS = {
  newYearsDay: (y) => wall(y, 1, 1),
  mlkDay: (y) => nthWeekday(y, 1, 1, 3),
  presidentsDay: (y) => nthWeekday(y, 2, 1, 3),
  memorialDay: (y) => nthWeekday(y, 5, 1, -1),
  juneteenth: (y) => wall(y, 6, 19),
  independenceDay: (y) => wall(y, 7, 4),
  laborDay: (y) => nthWeekday(y, 9, 1, 1),
  columbusDay: (y) => nthWeekday(y, 10, 1, 2),
  veteransDay: (y) => wall(y, 11, 11),
  thanksgiving: (y) => nthWeekday(y, 11, 4, 4),
  dayAfterThanksgiving: (y) => addDays(nthWeekday(y, 11, 4, 4), 1),
  christmasEve: (y) => wall(y, 12, 24),
  christmasDay: (y) => wall(y, 12, 25),
  dayAfterChristmas: (y) => wall(y, 12, 26),
};

export const HOLIDAY_NAMES = {
  newYearsDay: "New Year's Day",
  mlkDay: 'Martin Luther King Jr. Day',
  presidentsDay: "Presidents' Day",
  memorialDay: 'Memorial Day',
  juneteenth: 'Juneteenth',
  independenceDay: 'Independence Day',
  laborDay: 'Labor Day',
  columbusDay: 'Columbus Day',
  veteransDay: 'Veterans Day',
  thanksgiving: 'Thanksgiving Day',
  dayAfterThanksgiving: 'Day after Thanksgiving',
  christmasEve: 'Christmas Eve',
  christmasDay: 'Christmas Day',
  dayAfterChristmas: 'Day after Christmas',
};

// observe: 'none' (only the actual date), 'federal' (Sat -> Fri, Sun -> Mon),
// 'sundayToMonday' (only Sunday shifts).
function observed(dt, observe) {
  if (observe === 'federal') {
    if (dow(dt) === 6) return addDays(dt, -1);
    if (dow(dt) === 0) return addDays(dt, 1);
  }
  if (observe === 'sundayToMonday' && dow(dt) === 0) return addDays(dt, 1);
  return dt;
}

// Returns a Set of 'YYYY-MM-DD' strings for the given calendar over years [y0, y1].
// calendar = { names: [...], observe, extra: ['2026-12-24', ...] }
export function holidaySet(calendar, y0, y1) {
  const out = new Set();
  for (let y = y0; y <= y1; y++) {
    for (const name of calendar.names || []) {
      const def = HOLIDAY_DEFS[name];
      if (!def) throw new Error(`unknown holiday ${name}`);
      out.add(ymd(observed(def(y), calendar.observe || 'none')));
    }
  }
  for (const d of calendar.extra || []) out.add(d);
  return out;
}

export function holidayList(calendar, y) {
  return (calendar.names || []).map((name) => ({
    name: HOLIDAY_NAMES[name],
    date: observed(HOLIDAY_DEFS[name](y), calendar.observe || 'none'),
  })).sort((a, b) => a.date - b.date);
}
