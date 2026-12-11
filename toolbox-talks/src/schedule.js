import { TALKS } from './talks.js';

// A 52-week toolbox talk rotation for one trade. Seasonal talks land in their season
// (calendar year starting with week 1 in January); everything else rotates, trade-specific
// talks first. Deterministic, so the public page is stable.
const FIXED = [
  { week: 1, slug: 'emergency-plan-and-first-aid' },
  { week: 3, slug: 'cold-stress' },
  { week: 19, slug: 'heat-illness-prevention' },
  { week: 28, slug: 'heat-illness-prevention' },
  { week: 36, slug: 'heat-illness-prevention' },
  { week: 46, slug: 'cold-stress' },
];

export function weekStart(year, week) {
  // Monday of ISO week `week`.
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (week - 1) * 7);
  return monday.toISOString().slice(0, 10);
}

export function yearSchedule(trade, talks = TALKS) {
  const pool = talks.filter((t) => t.trades.includes(trade));
  const fixedSlugs = new Set(FIXED.map((f) => f.slug));
  const rotation = pool
    .filter((t) => !fixedSlugs.has(t.slug))
    .sort((a, b) => a.trades.length - b.trades.length || a.slug.localeCompare(b.slug));
  const weeks = [];
  let i = 0;
  for (let w = 1; w <= 52; w++) {
    const fixed = FIXED.find((f) => f.week === w && pool.some((t) => t.slug === f.slug));
    let talk = fixed ? talks.find((t) => t.slug === fixed.slug) : rotation[i++ % rotation.length];
    // Avoid the same talk two weeks in a row when the rotation wraps next to a fixed slot.
    if (weeks.length && weeks.at(-1).talk.slug === talk.slug && !fixed) talk = rotation[i++ % rotation.length];
    weeks.push({ week: w, talk, seasonal: Boolean(fixed) });
  }
  return weeks;
}
