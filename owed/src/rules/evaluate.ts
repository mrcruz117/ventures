import { evaluateAPPR } from './appr.ts';
import { evaluateEUStyle } from './eu261.ts';
import { evaluateUS } from './usdot.ts';
import type { Claim, Strength, Verdict } from './types.ts';

const RANK: Record<Strength, number> = { strong: 3, likely: 2, longshot: 1, none: 0 };
export const USD_RATE = { EUR: 1.1, GBP: 1.3, CAD: 0.73, USD: 1 } as const;

export function evaluate(c: Claim): Verdict[] {
  const all = [evaluateEUStyle(c, 'UK'), evaluateEUStyle(c, 'EU'), evaluateAPPR(c), evaluateUS(c)];
  return all
    .filter((v): v is Verdict => v !== null)
    .sort(
      (a, b) =>
        Number(b.total > 0) - Number(a.total > 0) ||
        RANK[b.strength] - RANK[a.strength] ||
        b.total * USD_RATE[b.currency] - a.total * USD_RATE[a.currency] ||
        Number(b.refund) - Number(a.refund)
    );
}

export const SYMBOL = { EUR: '€', GBP: '£', CAD: 'CA$', USD: '$' } as const;

export function money(v: Pick<Verdict, 'currency'>, n: number): string {
  return SYMBOL[v.currency] + Math.round(n).toLocaleString('en-US');
}
