import { report } from './report.ts';
import type { Report } from './report.ts';
import type { LogEntry } from './sim.ts';
import type { Brief, ReportBrief, TrackEvent } from './types.ts';

const DAY = 864e5;
const money = (n: number): string => '$' + Math.round(n).toLocaleString('en-US');

export interface Weekly { week: Report; spend: number; spendPrev: number; lines: string[] }

export function weekly(events: TrackEvent[], brief: ReportBrief, { now, spendByDay = [], log = [], stopped = null, names = {} }: { now: number; spendByDay?: { t: number; amount: number }[]; log?: LogEntry[]; stopped?: string | null; names?: Record<string, string | undefined> }): Weekly {
  const nm = (id: string): string => names[id] || id;
  const sum = (from: number, to: number): number => spendByDay.filter((d) => d.t >= from && d.t < to).reduce((a, d) => a + d.amount, 0);
  const wk = report(events, brief, { now, days: 7 });
  const prev = report(events, brief, { now: now - 7 * DAY, days: 7 });
  const spend = sum(now - 7 * DAY, now), spendPrev = sum(now - 14 * DAY, now - 7 * DAY);
  const paidGoals = wk.ads.reduce((a, x) => a + x.goals, 0);
  const cpa = paidGoals ? spend / paidGoals : null;
  const lines: string[] = [];
  const delta = wk.goals - prev.goals;
  lines.push(`${wk.goals} ${wk.goals === 1 ? 'sale' : 'sales'} this week (${delta >= 0 ? '+' : ''}${delta} on last week), ${money(wk.revenue)} in.`);
  if (spend) lines.push(`${money(spend)} on ads${cpa != null ? `, ${money(cpa)} a sale from ads` : ', no sales from ads yet'}${brief.targetCpa ? ` (target ${money(brief.targetCpa)})` : ''}.`);
  const recent = log.filter((l) => l.t >= now - 7 * DAY && l.t < now);
  const changes: string[] = [];
  for (let i = 1; i < recent.length; i++) {
    for (const a of recent[i]?.ads ?? []) {
      const before = recent[i - 1]?.ads.find((b) => b.ad === a.ad);
      if (before && before.state !== a.state) changes.push(`“${nm(a.ad)}” went from ${before.state} to ${a.state} (${a.why})`);
    }
  }
  const last = recent[recent.length - 1];
  if (last) {
    const top = [...last.ads].sort((a, b) => b.budget - a.budget)[0];
    if (top && top.budget) lines.push(`Autopilot now gives ${Math.round(top.share * 100)}% of the daily ${money(last.daily)} to “${nm(top.ad)}” (${top.why}).`);
  }
  for (const c of changes.slice(0, 3)) lines.push(`Changed: ${c}.`);
  if (stopped) lines.push(stopped);
  const leak = wk.moves.find((m) => m.kind === 'leak');
  if (leak) lines.push(leak.text);
  return { week: wk, spend, spendPrev, lines };
}
