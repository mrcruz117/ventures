import { rng, plan } from './autopilot.js';
import { report } from './report.js';

const DAY = 864e5;

export function rehearse(brief, world, { days = 28, seed = 7, end = Date.UTC(2026, 11, 14) } = {}) {
  const r = rng(seed);
  const start = end - days * DAY;
  const events = [];
  const spend = {};
  const log = [];
  const monthSpend = {};
  let stopped = null;
  let vid = 0;
  const steps = brief.funnel.map((s) => s.event);
  const poisson = (lam) => { let L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };

  function visitor(t0, touch, probs) {
    const v = 'sim' + (++vid), s = v + 's';
    let t = t0 + Math.floor(r() * DAY * 0.9);
    const land = touch && touch.ad ? brief.landing : r() < 0.5 ? '/' : '/permits/index.html';
    for (let i = 0; i < steps.length; i++) {
      if (i > 0 && r() > probs[i - 1]) break;
      t += 20e3 + Math.floor(r() * 240e3);
      const e = { p: brief.id, v, s, e: steps[i], t, u: i < 2 ? land : '/app/index.html', touch, sim: true };
      if (i === steps.length - 1) e.val = brief.price;
      events.push(e);
    }
  }

  for (let d = 0; d < days; d++) {
    const t0 = start + d * DAY;
    const rep = report(events, brief, { now: t0, days: 365, spend });
    const stats = brief.ads.map((a) => {
      const x = rep.ads.find((y) => y.ad === a.id);
      return { ad: a.id, visitors: x ? x.visitors : 0, goals: x ? x.goals : 0, spend: spend[a.id] || 0 };
    });
    const m0 = d - (d % 30);
    const spent = (monthSpend[m0] ||= 0);
    const p = plan(stats, { stopped, monthlyCap: brief.monthlyCap, spentThisMonth: spent, daysLeft: Math.min(30, days - m0) - (d - m0), price: brief.price, targetCpa: brief.targetCpa }, r);
    if (p.stopped) stopped = p.stopped;
    log.push({ t: t0, day: new Date(t0).toISOString().slice(0, 10), monthSpent: spent, ...p });
    for (const a of p.ads) {
      if (!a.budget) continue;
      const w = world.ads[a.ad];
      const clicks = poisson(a.budget / w.cpc);
      spend[a.ad] = Math.round(((spend[a.ad] || 0) + a.budget) * 100) / 100;
      monthSpend[m0] += a.budget;
      for (let i = 0; i < clicks; i++) visitor(t0, { src: 'meta', med: 'paid', cmp: brief.campaign, ad: a.ad }, w.steps);
    }
    for (const o of world.organic) {
      const n = poisson(o.perDay);
      for (let i = 0; i < n; i++) visitor(t0, o.src === 'direct' ? null : { src: o.src, med: o.med || 'organic', cmp: '', ad: '' }, o.steps);
    }
  }
  return { events, spend, log, start, end, stopped };
}
