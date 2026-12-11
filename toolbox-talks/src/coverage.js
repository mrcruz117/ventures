// "Compliance at a glance": for each crew, which of the last N weeks (Monday-start) had a
// meeting, and how many days since the last one. Thresholds reflect the strictest common
// state rules: Washington (weekly, WAC 296-155-110) and California (every 10 working days,
// 8 CCR 1509) — roughly 7 and 14 calendar days.
const DAY = 86_400_000;
const mondayOf = (d) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
const iso = (d) => d.toISOString().slice(0, 10);

export function coverage(meetings, crews, { weeks = 8, today = new Date() } = {}) {
  const thisMonday = mondayOf(today);
  const starts = Array.from({ length: weeks }, (_, i) => new Date(thisMonday.getTime() - (weeks - 1 - i) * 7 * DAY));
  return crews.map((crew) => {
    const mine = meetings.filter((m) => (m.foreman_id ?? null) === crew.id && m.meeting_date <= iso(today));
    const cells = starts.map((s) => {
      const from = iso(s), to = iso(new Date(s.getTime() + 6 * DAY));
      return { week: from, count: mine.filter((m) => m.meeting_date >= from && m.meeting_date <= to).length };
    });
    const last = mine.map((m) => m.meeting_date).sort().at(-1) || null;
    const daysSince = last ? Math.round((Date.parse(iso(today)) - Date.parse(last)) / DAY) : null;
    const status = daysSince === null ? 'none' : daysSince > 14 ? 'late' : daysSince > 7 ? 'due' : 'ok';
    return { crew, cells, last, daysSince, status, covered: cells.filter((c) => c.count > 0).length };
  });
}
