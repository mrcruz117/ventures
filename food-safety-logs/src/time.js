// Time-zone helpers. All timestamps are stored as UTC milliseconds.

function parts(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
}

// "YYYY-MM-DD" of the instant in the given zone.
export function localDate(ms, tz) {
  const p = parts(ms, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

// UTC ms of local midnight starting the given "YYYY-MM-DD" in tz.
export function startOfLocalDay(dateStr, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr));
  if (!m) throw new Error('Bad date');
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  // offset = local wall time - UTC, evaluated near the guess; iterate twice to settle DST edges
  let t = guess;
  for (let i = 0; i < 2; i++) {
    const p = parts(t, tz);
    const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    t = guess - (wall - t);
  }
  return t;
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function fmtTime(ms, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}
export function fmtDateTime(ms, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}
