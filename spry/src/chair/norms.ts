export type Sex = 'female' | 'male';
export type Rating = 'below' | 'average' | 'above';

export interface Band {
  from: number;
  to: number;
  low: number;
  high: number;
}

export interface NormTable {
  citation: string;
  note: string;
  bands: Record<Sex, readonly Band[]>;
}

export const UNDER_60: NormTable = {
  citation: 'Warden SJ, Liu Z, Moe SM. Sex- and age-specific centile curves and downloadable calculator for clinical muscle strength tests to identify probable sarcopenia. Phys Ther. 2022;102(3):pzab299. doi:10.1093/ptj/pzab299 (Tables 1 and 2).',
  note: '30-second sit-to-stand, 45 cm chair, arms folded. low and high are the published 25th and 75th percentiles (interquartile range) per decade.',
  bands: {
    female: [
      { from: 18, to: 29, low: 14, high: 20 },
      { from: 30, to: 39, low: 13, high: 19 },
      { from: 40, to: 49, low: 13, high: 19 },
      { from: 50, to: 59, low: 12, high: 18 }
    ],
    male: [
      { from: 18, to: 29, low: 15, high: 19 },
      { from: 30, to: 39, low: 15, high: 21 },
      { from: 40, to: 49, low: 14, high: 18 },
      { from: 50, to: 59, low: 12, high: 18 }
    ]
  }
};

export const SIXTY_PLUS: NormTable = {
  citation: 'Rikli RE, Jones CJ. Functional fitness normative scores for community-residing older adults, ages 60-94. J Aging Phys Act. 1999;7(2):162-181; as tabulated in Jones CJ, Rikli RE. Measuring functional fitness of older adults. J Active Aging. 2002;Mar-Apr:24-30.',
  note: '30-second chair stand, 43 cm chair, arms crossed. low and high bound the published normal range (middle 50%, 25th to 75th percentile).',
  bands: {
    female: [
      { from: 60, to: 64, low: 12, high: 17 },
      { from: 65, to: 69, low: 11, high: 16 },
      { from: 70, to: 74, low: 10, high: 15 },
      { from: 75, to: 79, low: 10, high: 15 },
      { from: 80, to: 84, low: 9, high: 14 },
      { from: 85, to: 89, low: 8, high: 13 },
      { from: 90, to: 94, low: 4, high: 11 }
    ],
    male: [
      { from: 60, to: 64, low: 14, high: 19 },
      { from: 65, to: 69, low: 12, high: 18 },
      { from: 70, to: 74, low: 12, high: 17 },
      { from: 75, to: 79, low: 11, high: 17 },
      { from: 80, to: 84, low: 10, high: 15 },
      { from: 85, to: 89, low: 8, high: 14 },
      { from: 90, to: 94, low: 7, high: 12 }
    ]
  }
};

export const AGES = { min: 18, max: 94 } as const;

export function bandFor(age: number, sex: Sex): Band {
  const all = [...UNDER_60.bands[sex], ...SIXTY_PLUS.bands[sex]];
  const clamped = Math.min(AGES.max, Math.max(AGES.min, Math.round(age)));
  const band = all.find((b) => clamped >= b.from && clamped <= b.to);
  if (!band) throw new Error(`no chair-stand norm for age ${age}`);
  return band;
}

export function rate(reps: number, band: Band): Rating {
  if (reps < band.low) return 'below';
  if (reps > band.high) return 'above';
  return 'average';
}
