import { TALKS } from './talks.js';

// Rank talks for this week's work. Activity matches dominate; trade match breaks ties;
// talks the crew had recently are pushed down (most recent = biggest penalty).
export function recommend({ trade, activities = [], recentSlugs = [] } = {}, talks = TALKS) {
  const acts = new Set(activities);
  return talks
    .map((t) => {
      const actHits = t.activities.filter((a) => acts.has(a)).length;
      const tradeHit = trade && t.trades.includes(trade) ? 1 : 0;
      const idx = recentSlugs.indexOf(t.slug);
      const recency = idx === -1 ? 0 : Math.max(1, 8 - idx);
      const score = actHits * 10 + tradeHit * 3 - recency * 2;
      return { talk: t, score, actHits, tradeHit, recent: idx !== -1 };
    })
    .sort((a, b) => b.score - a.score || a.talk.slug.localeCompare(b.talk.slug));
}
