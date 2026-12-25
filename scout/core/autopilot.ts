export type Rand = () => number;
export interface AdStats { ad: string; visitors: number; goals: number; spend: number; value?: number }
export type AdState = 'running' | 'learning' | 'paused' | 'stopped';
export interface AdPlan { ad: string; budget: number; share: number; state: AdState; why: string }
export interface Plan { daily: number; ads: AdPlan[]; stopped?: string }
export interface PlanConfig { monthlyCap: number; spentThisMonth?: number; daysLeft: number; price: number; targetCpa?: number; testBudget?: number; stopped?: string | null }

export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TWO_PI = 2 * Math.PI;

function gammaCore(d: number, c: number, r: Rand): number {
  for (;;) {
    let x: number, v: number;
    do {
      const u1 = r(), u2 = r();
      x = Math.sqrt(-2 * Math.log(u1 || 1e-12)) * Math.cos(TWO_PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = r();
    const x2 = x * x;
    if (u < 1 - 0.0331 * x2 * x2 || Math.log(u) < 0.5 * x2 + d * (1 - v + Math.log(v))) return d * v;
  }
}

function gammaDraw(d: number, c: number, invK: number, r: Rand): number {
  const g = gammaCore(d, c, r);
  return invK ? g * r() ** invK : g;
}

export const LEARNING_CLICKS = 150;
const graduated = (s: AdStats, target: number): boolean => s.visitors >= LEARNING_CLICKS || s.spend >= target * 3;

export function plan(stats: AdStats[], cfg: PlanConfig, r: Rand = Math.random): Plan {
  const { monthlyCap, spentThisMonth = 0, daysLeft, price, targetCpa } = cfg;
  const daily = Math.max(0, (monthlyCap - spentThisMonth) / Math.max(1, daysLeft));
  const pooledClicks = stats.reduce((a, s) => a + s.visitors, 0);
  const pooledSpend = stats.reduce((a, s) => a + s.spend, 0);
  const pooledGoals = stats.reduce((a, s) => a + s.goals, 0);
  const cpc0 = pooledClicks ? pooledSpend / pooledClicks : 1.5;
  const cr0 = (pooledGoals + 1) / (pooledClicks + 60);

  const testBudget = cfg.testBudget ?? price * 5;
  if (cfg.stopped) return { daily: 0, ads: stats.map((s): AdPlan => ({ ad: s.ad, budget: 0, share: 0, state: 'stopped', why: 'product stopped' })), stopped: cfg.stopped };
  if (pooledSpend >= testBudget) {
    const pProfit = Math.max(...stats.map((s) => probCpaUnder(s, price, 0.02, cpc0, r, 400, 50)));
    if (pProfit < 0.1) {
      const cpa = pooledGoals ? `$${Math.round(pooledSpend / pooledGoals)} a sale` : 'no sales';
      const why = `Stopped ads after $${Math.round(pooledSpend)}: ${cpa} against a $${price} price, and no ad is on track to beat it. Search pages keep running.`;
      return { daily: 0, ads: stats.map((s): AdPlan => ({ ad: s.ad, budget: 0, share: 0, state: 'stopped', why: 'product stopped' })), stopped: why };
    }
  }
  const out: AdPlan[] = [];
  const live: AdStats[] = [];
  for (const s of stats) {
    const target = targetCpa || price;
    const pGood = graduated(s, targetCpa || price) ? probCpaUnder(s, target * 1.25, cr0, cpc0, r) : 1;
    if (pGood < 0.1) {
      out.push({ ad: s.ad, budget: 0, share: 0, state: 'paused', why: `unlikely to reach $${Math.round(target * 1.25)} a sale` });
    } else live.push(s);
  }
  if (!live.length) {
    const best = stats.map((s) => ({ s, p: probCpaUnder(s, price, 0.02, cpc0, r, 400, 50) })).sort((a, b) => b.p - a.p)[0];
    if (best && best.p >= 0.1) {
      live.push(best.s);
      const i = out.findIndex((o) => o.ad === best.s.ad);
      out.splice(i, 1);
    }
  }
  if (!live.length) {
    const cpa = pooledGoals ? `$${Math.round(pooledSpend / pooledGoals)} a sale` : 'no sales';
    return { daily: 0, ads: stats.map((s): AdPlan => ({ ad: s.ad, budget: 0, share: 0, state: 'stopped', why: 'product stopped' })), stopped: `Stopped ads after $${Math.round(pooledSpend)}: ${cpa} against a $${price} price, and no ad is on track to beat it. Search pages keep running.` };
  }

  const N = 400;
  const m = live.length;
  const wins = new Int32Array(m);
  const prior = 20;
  const da = new Float64Array(m), ca = new Float64Array(m), invA = new Float64Array(m);
  const db = new Float64Array(m), cb = new Float64Array(m), invB = new Float64Array(m);
  const cpcArr = new Float64Array(m);
  for (let j = 0; j < m; j++) {
    const s = live[j]!;
    const a = s.goals + cr0 * prior;
    const b = Math.max(0.5, s.visitors - s.goals) + (1 - cr0) * prior;
    const ka = a < 1 ? a + 1 : a;
    da[j] = ka - 1 / 3;
    ca[j] = 1 / Math.sqrt(9 * da[j]!);
    invA[j] = a < 1 ? 1 / a : 0;
    const kb = b < 1 ? b + 1 : b;
    db[j] = kb - 1 / 3;
    cb[j] = 1 / Math.sqrt(9 * db[j]!);
    invB[j] = b < 1 ? 1 / b : 0;
    cpcArr[j] = (s.spend + cpc0 * 10) / (s.visitors + 10);
  }
  for (let i = 0; i < N; i++) {
    let bestIdx = -1, bestV = -1;
    for (let j = 0; j < m; j++) {
      const x = gammaDraw(da[j]!, ca[j]!, invA[j]!, r);
      const y = gammaDraw(db[j]!, cb[j]!, invB[j]!, r);
      const v = ((x / (x + y)) * price) / cpcArr[j]!;
      if (v > bestV) { bestV = v; bestIdx = j; }
    }
    if (bestIdx >= 0) wins[bestIdx] = wins[bestIdx]! + 1;
  }
  const learning = live.filter((s) => !graduated(s, targetCpa || price));
  const floor = learning.length ? Math.min(0.15, 0.5 / live.length) : 0;
  let raw = live.map((s, j) => ({ s, w: (wins[j] ?? 0) / N }));
  raw = raw.map((x) => ({ ...x, w: !graduated(x.s, targetCpa || price) ? Math.max(x.w, floor) : x.w }));
  const sum = raw.reduce((a, x) => a + x.w, 0) || 1;
  for (const { s, w } of raw) {
    const share = w / sum;
    const cpa = s.goals ? s.spend / s.goals : null;
    const g = graduated(s, targetCpa || price);
    const why = !g ? `learning: ${s.visitors} of ${LEARNING_CLICKS} clicks` : cpa != null ? `$${cpa.toFixed(0)} a sale` : `${s.visitors} clicks, no sale yet`;
    out.push({ ad: s.ad, share, budget: Math.round(daily * share * 100) / 100, state: g ? 'running' : 'learning', why });
  }
  return { daily: Math.round(daily * 100) / 100, ads: out };
}

export function statsFromReport(rep: { ads: { ad: string; visitors: number; goals: number; value: number }[] }, spend: Record<string, number>): AdStats[] {
  return rep.ads.map((a) => ({ ad: a.ad, visitors: a.visitors, goals: a.goals, value: a.value, spend: spend[a.ad] || 0 }));
}

function probCpaUnder(s: AdStats, cpa: number, cr0: number, cpc0: number, r: Rand, n = 300, prior = 20): number {
  const cpc = (s.spend + cpc0 * 10) / (s.visitors + 10);
  const a = s.goals + cr0 * prior;
  const b = Math.max(0.5, s.visitors - s.goals) + (1 - cr0) * prior;
  const ka = a < 1 ? a + 1 : a;
  const da = ka - 1 / 3, ca = 1 / Math.sqrt(9 * da), invA = a < 1 ? 1 / a : 0;
  const kb = b < 1 ? b + 1 : b;
  const db = kb - 1 / 3, cb = 1 / Math.sqrt(9 * db), invB = b < 1 ? 1 / b : 0;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    const x = gammaDraw(da, ca, invA, r);
    const cr = x / (x + gammaDraw(db, cb, invB, r));
    if (cpc / cr <= cpa) hit++;
  }
  return hit / n;
}
