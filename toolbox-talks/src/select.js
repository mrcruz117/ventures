import { TALKS } from './talks.js';

// Rank talks for this week's work. Activity matches dominate; trade match breaks ties;
// talks the crew had recently are pushed down (most recent = biggest penalty).
// `seasonal`: slugs to nudge up (this month's picks), mainly for when no work is selected yet.
export function recommend({ trade, activities = [], recentSlugs = [], seasonal = [] } = {}, talks = TALKS) {
  const acts = new Set(activities);
  return talks
    .map((t) => {
      const actHits = t.activities.filter((a) => acts.has(a)).length;
      const tradeHit = trade && t.trades.includes(trade) ? 1 : 0;
      const idx = recentSlugs.indexOf(t.slug);
      const recency = idx === -1 ? 0 : Math.max(1, 8 - idx);
      const seasonHit = seasonal.includes(t.slug) ? 1 : 0;
      const score = actHits * 10 + tradeHit * 3 + seasonHit * 2 - recency * 2;
      return { talk: t, score, actHits, tradeHit, recent: idx !== -1 };
    })
    .sort((a, b) => b.score - a.score || a.talk.slug.localeCompare(b.talk.slug));
}
