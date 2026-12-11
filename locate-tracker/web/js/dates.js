// Wall-clock date math. Every Date here is a "naive" local time stored in the UTC fields,
// so arithmetic never shifts with the server's or phone's own time zone. A ticket's times
// are always read in the time zone of the state it was filed in.

export function wall(y, m, d, h = 0, min = 0) {
  return new Date(Date.UTC(y, m - 1, d, h, min));
}

// "2026-03-14" or "2026-03-14T09:30" -> wall Date
export function parseWall(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(s || '').trim());
  if (!m) return null;
  const dt = wall(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0));
  return isNaN(dt) ? null : dt;
}

export const ymd = (dt) => dt.toISOString().slice(0, 10);
export const ymdhm = (dt) => dt.toISOString().slice(0, 16);
export const dow = (dt) => dt.getUTCDay(); // 0 Sun .. 6 Sat

export function addDays(dt, n) {
  const r = new Date(dt.getTime());
  r.setUTCDate(r.getUTCDate() + n);
  return r;
}
export function addMinutes(dt, n) {
  return new Date(dt.getTime() + n * 60000);
}
export function startOfDay(dt) {
  return wall(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
export function setTime(dt, h, min = 0) {
  return wall(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), h, min);
}
// Whole calendar days from a to b (by date, ignoring time).
export function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtDate(dt) {
  return `${DAYS[dow(dt)]} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
}
export function fmtDateTime(dt) {
  let h = dt.getUTCHours();
  const m = String(dt.getUTCMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${fmtDate(dt)}, ${h}:${m}${ap}`;
}
