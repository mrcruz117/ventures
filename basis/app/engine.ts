export type Status = 'single' | 'mfj' | 'mfs' | 'hoh' | 'qss';
type ByStatus = Record<Status, number>;
type Bracket = [number, number];
interface EicPhase { rate: number; earn: number; max: number; poRate: number; po: number; poJ: number }
export interface YearTable {
  std: ByStatus; stdAddl: ByStatus;
  brackets: Record<'single' | 'mfj' | 'mfs' | 'hoh', Bracket[]>;
  cg0: ByStatus; cg15: ByStatus; ssBase: number;
  addlMedThr: ByStatus; niitThr: ByStatus; qbiThr: ByStatus; qbiRange: ByStatus; capLossLimit: ByStatus; saltCap: ByStatus;
  sli: { max: number; lo: number; hi: number; loJ: number; hiJ: number };
  edu: { lo: number; hi: number; loJ: number; hiJ: number };
  ctc: { perChild: number; refundMax: number; odc: number; thr: number; thrJ: number; earnedFloor: number };
  eic: { invLimit: number; p: [EicPhase, EicPhase, EicPhase, EicPhase] };
}
export type Money = number | string | null | undefined;

export interface ReturnInput {
  year: number; status: Status; livedApart: boolean; age65: number; blind: number;
  wages: number; medWages: number | null; ssWages: number | null; ssWithheld: number | null; medWithheld: number | null; withheld: number;
  taxExemptInt: number; taxableInt: number; ordDiv: number; qualDiv: number; iraTaxable: number; pensionTaxable: number;
  ssBenefits: number; capST: number; capLT: number; schC: number; otherIncome: number;
  adjustments: number; studentLoanInt: number;
  itemize: boolean; medical: number; salt: number; mortgageInt: number; charity: number; otherItemized: number;
  ctcKids: number; otherDeps: number; claimEIC: boolean; eicKids: number; aotc: Money[]; llcExpenses: number;
  otherCredits: number; otherTaxes: number; earlyDist: number;
}
export type ReturnPatch = Partial<ReturnInput>;

export type FormCode = 'W2' | 'B' | 'K' | 'NEC' | 'MISC' | 'INT' | 'DIV' | 'R' | 'G' | 'SSA';
export interface NoticeItem {
  id: string; form: string; amount: Money; withheld?: Money; basisReported?: Money; term?: string;
  qualified?: Money; early?: boolean; payer?: string;
}
export type Mode = 'agree' | 'reported' | 'notincome' | 'duplicate' | 'basis' | 'biz' | 'partial' | 'rollover' | 'exception';
export interface Response {
  mode: Mode; basis?: Money; term?: string; exp?: Money; taxable?: Money;
  where?: string; dupOf?: string; inherited?: boolean; desc?: string; why?: Money; exc?: Money; acq?: string; sold?: string;
}
export type Responses = Record<string, Response | undefined>;

export interface Lines {
  wages: number; taxableInt: number; ordDiv: number; qualDiv: number; ira: number; pension: number;
  ssBenefits: number; ssTaxable: number; capGain: number; sch1Add: number; totalIncome: number; adjustments: number; sli: number; agi: number;
  deduction: number; itemized: boolean; qbi: number; ti: number; tax: number; ctc: number; otherCredits: number; seTax: number; addlMedicare: number;
  niit: number; earlyDist: number; otherTaxes: number; totalTax: number; eic: number; actc: number; aotcRefund: number; refundable: number; withheld: number;
}
export interface Computed { lines: Lines; liability: number; notes: string[] }
export interface Scenario { calc: Computed; increase: number; addWithheld: number; substantial: boolean; penalty: number; interest: number; rateAssumed: boolean; total: number }
export interface Cp2000 { base: Computed; irs: Scenario; you: Scenario }
export type Ymd = [number, number, number];
export type NumKey = { [K in keyof ReturnInput]: ReturnInput[K] extends number | null ? K : never }[keyof ReturnInput];
type Delta = Partial<Record<NumKey, number>>;

const Y2024: YearTable = {
    std: { single: 14600, mfj: 29200, mfs: 14600, hoh: 21900, qss: 29200 },
    stdAddl: { single: 1950, hoh: 1950, mfj: 1550, mfs: 1550, qss: 1550 },
    brackets: {
      single: [[11600, .10], [47150, .12], [100525, .22], [191950, .24], [243725, .32], [609350, .35], [Infinity, .37]],
      mfj: [[23200, .10], [94300, .12], [201050, .22], [383900, .24], [487450, .32], [731200, .35], [Infinity, .37]],
      mfs: [[11600, .10], [47150, .12], [100525, .22], [191950, .24], [243725, .32], [365600, .35], [Infinity, .37]],
      hoh: [[16550, .10], [63100, .12], [100500, .22], [191950, .24], [243700, .32], [609350, .35], [Infinity, .37]],
    },
    cg0: { single: 47025, mfs: 47025, mfj: 94050, qss: 94050, hoh: 63000 },
    cg15: { single: 518900, mfs: 291850, mfj: 583750, qss: 583750, hoh: 551350 },
    ssBase: 168600,
    addlMedThr: { single: 200000, hoh: 200000, qss: 200000, mfj: 250000, mfs: 125000 },
    niitThr: { single: 200000, hoh: 200000, qss: 250000, mfj: 250000, mfs: 125000 },
    qbiThr: { single: 191950, hoh: 191950, qss: 191950, mfs: 191950, mfj: 383900 },
    qbiRange: { single: 50000, hoh: 50000, qss: 50000, mfs: 50000, mfj: 100000 },
    capLossLimit: { single: 3000, hoh: 3000, qss: 3000, mfj: 3000, mfs: 1500 },
    saltCap: { single: 10000, hoh: 10000, qss: 10000, mfj: 10000, mfs: 5000 },
    sli: { max: 2500, lo: 80000, hi: 95000, loJ: 165000, hiJ: 195000 },
    edu: { lo: 80000, hi: 90000, loJ: 160000, hiJ: 180000 },
    ctc: { perChild: 2000, refundMax: 1700, odc: 500, thr: 200000, thrJ: 400000, earnedFloor: 2500 },
    eic: {
      invLimit: 11600,
      p: [
        { rate: .0765, earn: 8260, max: 632, poRate: .0765, po: 10330, poJ: 17250 },
        { rate: .34, earn: 12390, max: 4213, poRate: .1598, po: 22720, poJ: 29640 },
        { rate: .40, earn: 17400, max: 6960, poRate: .2106, po: 22720, poJ: 29640 },
        { rate: .45, earn: 17400, max: 7830, poRate: .2106, po: 22720, poJ: 29640 },
      ],
    },
};
export const YEARS: Record<number, YearTable> = { 2024: Y2024 };

export const RATES: Record<string, number> = { '2025-2': 7, '2025-3': 7, '2025-4': 7, '2026-1': 7, '2026-2': 6, '2026-3': 7, '2026-4': 7 };
const RATE_ASSUMED = 7;

export const round = (x: number): number => (x < 0 ? -Math.round(-x) : Math.round(x));
const n = (v: Money): number => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(x) ? x : 0; };
const P = (y: number): YearTable => YEARS[y] ?? Y2024;
const brk = (s: Status): 'single' | 'mfj' | 'mfs' | 'hoh' => (s === 'qss' ? 'mfj' : s);
const joint = (s: Status): boolean => s === 'mfj';

export function bracketTax(ti: number, status: Status, year: number): number {
  let t = 0, lo = 0;
  for (const [hi, r] of P(year).brackets[brk(status)]) { if (ti > lo) t += (Math.min(ti, hi) - lo) * r; lo = hi; }
  return t;
}

export function taxTT(tiIn: number, status: Status, year = 2024): number {
  const ti = Math.max(0, tiIn);
  if (ti >= 100000) return round(bracketTax(ti, status, year));
  let mid: number;
  if (ti < 5) return 0;
  if (ti < 15) mid = 10;
  else if (ti < 25) mid = 20;
  else if (ti < 3000) mid = Math.floor(ti / 25) * 25 + 12.5;
  else mid = Math.floor(ti / 50) * 50 + 25;
  return round(bracketTax(mid, status, year));
}

export function eicAt(x: number, kids: number, status: Status, year = 2024): number {
  if (x < 1) return 0;
  const p = P(year).eic.p[Math.min(3, Math.max(0, kids | 0)) as 0 | 1 | 2 | 3];
  const lo = x < 50 ? 0 : Math.floor(x / 50) * 50, hi = lo + 50, mid = lo + 25;
  const po = joint(status) ? p.poJ : p.po;
  let c = hi > p.earn ? p.max : mid * p.rate;
  if (lo >= po) c = Math.min(c, p.max - (mid - po) * p.poRate);
  return Math.max(0, round(c));
}

export function ssTaxable({ benefits, otherIncome, taxExempt = 0, adjustments = 0, status, livedApart = false }: { benefits: Money; otherIncome: Money; taxExempt?: Money; adjustments?: Money; status: Status; livedApart?: boolean }): number {
  const l1 = n(benefits); if (l1 <= 0) return 0;
  const l2 = l1 * .5;
  const l6 = l2 + n(otherIncome) + n(taxExempt);
  const l7 = n(adjustments);
  if (l7 >= l6) return 0;
  const l8 = l6 - l7;
  const l18 = l1 * .85;
  if (status === 'mfs' && !livedApart) return round(Math.min(l8 * .85, l18));
  const l9 = joint(status) ? 32000 : 25000;
  if (l9 >= l8) return 0;
  const l10 = l8 - l9, l11 = joint(status) ? 12000 : 9000;
  const l12 = Math.max(0, l10 - l11), l13 = Math.min(l10, l11);
  const l15 = Math.min(l2, l13 * .5), l16 = l12 * .85;
  return round(Math.min(l15 + l16, l18));
}

export function addlMedicare({ medWages, seEarnings, status, year = 2024 }: { medWages: Money; seEarnings: Money; status: Status; year?: number }): number {
  const thr = P(year).addlMedThr[status];
  const p1 = round(Math.max(0, n(medWages) - thr) * .009);
  const se = Math.max(0, n(seEarnings));
  const p2 = round(Math.max(0, se - Math.max(0, thr - n(medWages))) * .009);
  return p1 + p2;
}

export function niit({ nii, magi, status, year = 2024 }: { nii: number; magi: number; status: Status; year?: number }): number {
  const thr = P(year).niitThr[status];
  return round(Math.max(0, Math.min(Math.max(0, nii), Math.max(0, magi - thr))) * .038);
}

export function seTax({ net: netIn, ssWages, year = 2024 }: { net: Money; ssWages: Money; year?: number }): { earnings: number; tax: number; half: number } {
  const net = n(netIn);
  const l4a = net > 0 ? net * .9235 : net;
  if (l4a < 400) return { earnings: Math.max(0, round(l4a)), tax: 0, half: 0 };
  const l6 = round(l4a);
  const room = Math.max(0, P(year).ssBase - n(ssWages));
  const tax = round(Math.min(l6, room) * .124) + round(l6 * .029);
  return { earnings: l6, tax, half: round(tax * .5) };
}

export function qdcg({ ti, qualDiv, l3, status, year = 2024 }: { ti: number; qualDiv: number; l3: number; status: Status; year?: number }): number {
  const p = P(year);
  const l1 = ti, l2 = Math.max(0, qualDiv), l4 = l2 + Math.max(0, l3);
  const l5 = Math.max(0, l1 - l4), l6 = p.cg0[status], l7 = Math.min(l1, l6), l8 = Math.min(l5, l7), l9 = l7 - l8;
  const l10 = Math.min(l1, l4), l12 = l10 - l9, l13 = p.cg15[status], l14 = Math.min(l1, l13);
  const l16 = Math.max(0, l14 - (l5 + l9)), l17 = Math.min(l12, l16), l18 = l17 * .15;
  const l20 = l10 - (l9 + l17), l21 = l20 * .2, l22 = taxTT(l5, status, year);
  const l23 = l18 + l21 + l22, l24 = taxTT(l1, status, year);
  return round(Math.min(l23, l24));
}

function phaseFactor(magi: number, lo: number, hi: number): number {
  if (magi <= lo) return 1;
  if (magi >= hi) return 0;
  return Math.round(((hi - magi) / (hi - lo)) * 1000) / 1000;
}

export const BLANK: ReturnInput = {
  year: 2024, status: 'single', livedApart: false, age65: 0, blind: 0,
  wages: 0, medWages: null, ssWages: null, ssWithheld: null, medWithheld: null, withheld: 0,
  taxExemptInt: 0, taxableInt: 0, ordDiv: 0, qualDiv: 0, iraTaxable: 0, pensionTaxable: 0,
  ssBenefits: 0, capST: 0, capLT: 0, schC: 0, otherIncome: 0,
  adjustments: 0, studentLoanInt: 0,
  itemize: false, medical: 0, salt: 0, mortgageInt: 0, charity: 0, otherItemized: 0,
  ctcKids: 0, otherDeps: 0, claimEIC: false, eicKids: 0, aotc: [], llcExpenses: 0,
  otherCredits: 0, otherTaxes: 0, earlyDist: 0,
};

export function computeReturn(input: ReturnPatch): Computed {
  const R: ReturnInput = Object.assign({}, BLANK, input);
  const p = P(R.year), st = R.status, notes: string[] = [];
  const wages = n(R.wages), medWages = R.medWages == null ? wages : n(R.medWages), ssWages = R.ssWages == null ? wages : n(R.ssWages);
  const se = seTax({ net: R.schC, ssWages, year: R.year });
  const capNet = n(R.capST) + n(R.capLT);
  const lim = p.capLossLimit[st];
  const line7 = capNet < 0 ? Math.max(capNet, -lim) : capNet;
  const sch1Add = n(R.schC) + n(R.otherIncome);
  const preSS = wages + n(R.taxableInt) + n(R.ordDiv) + n(R.iraTaxable) + n(R.pensionTaxable) + line7 + sch1Add;
  const adjPreSLI = se.half + n(R.adjustments);
  const ssTax = ssTaxable({ benefits: R.ssBenefits, otherIncome: preSS, taxExempt: R.taxExemptInt, adjustments: adjPreSLI, status: st, livedApart: R.livedApart });
  const totalIncome = preSS + ssTax;
  let sli = 0;
  if (st !== 'mfs' && n(R.studentLoanInt) > 0) {
    const magi = totalIncome - adjPreSLI;
    const f = joint(st) ? phaseFactor(magi, p.sli.loJ, p.sli.hiJ) : phaseFactor(magi, p.sli.lo, p.sli.hi);
    sli = round(Math.min(p.sli.max, n(R.studentLoanInt)) * f);
  }
  const agi = totalIncome - adjPreSLI - sli;
  const std = p.std[st] + p.stdAddl[st] * (n(R.age65) + n(R.blind));
  let itemized = 0;
  if (R.itemize) {
    itemized = Math.max(0, n(R.medical) - round(agi * .075)) + Math.min(n(R.salt), p.saltCap[st]) + n(R.mortgageInt) + n(R.charity) + n(R.otherItemized);
  }
  const deduction = R.itemize ? itemized : std;
  const preQBI = Math.max(0, agi - deduction);
  const ltNet = n(R.capLT);
  const l3 = ltNet > 0 && capNet > 0 ? Math.min(ltNet, capNet) : 0;
  const qualDiv = Math.min(n(R.qualDiv), n(R.ordDiv) || n(R.qualDiv));
  let qbi = 0;
  const qbiBase = Math.max(0, n(R.schC) - se.half);
  if (qbiBase > 0) {
    let comp = qbiBase * .2;
    const thr = p.qbiThr[st];
    if (preQBI > thr) {
      const pct = Math.min(1, (preQBI - thr) / p.qbiRange[st]);
      comp = comp * (1 - pct);
      notes.push('qbi_above_threshold');
    }
    qbi = round(Math.min(comp, .2 * Math.max(0, preQBI - (qualDiv + l3))));
  }
  const ti = Math.max(0, preQBI - qbi);
  const tax16 = qualDiv > 0 || l3 > 0 ? qdcg({ ti, qualDiv, l3, status: st, year: R.year }) : taxTT(ti, st, R.year);
  const line18 = tax16;

  const other = n(R.otherCredits);
  let eduNR = 0, aotcRefund = 0;
  const students = (R.aotc || []).map(n).filter(x => x > 0);
  if (st !== 'mfs' && (students.length || n(R.llcExpenses) > 0)) {
    const f = joint(st) ? phaseFactor(agi, p.edu.loJ, p.edu.hiJ) : phaseFactor(agi, p.edu.lo, p.edu.hi);
    const aotcT = students.reduce((s, e) => s + Math.min(2000, e) + .25 * Math.min(2000, Math.max(0, e - 2000)), 0);
    const aotc = round(aotcT * f);
    aotcRefund = round(aotc * .4);
    const llc = round(.2 * Math.min(10000, n(R.llcExpenses)) * f);
    eduNR = Math.min(aotc - aotcRefund + llc, Math.max(0, line18 - other));
  }

  const kids = n(R.ctcKids), odc = n(R.otherDeps);
  const l8 = kids * p.ctc.perChild + odc * p.ctc.odc;
  const thr = joint(st) ? p.ctc.thrJ : p.ctc.thr;
  const l10 = agi > thr ? Math.ceil((agi - thr) / 1000) * 1000 : 0;
  const l12 = Math.max(0, l8 - l10 * .05);
  const l13 = Math.max(0, line18 - other - eduNR);
  const ctcNR = Math.min(l12, l13);

  const addl = addlMedicare({ medWages, seEarnings: se.earnings, status: st, year: R.year });
  const nii = n(R.taxableInt) + n(R.ordDiv) + line7;
  const niitTax = niit({ nii, magi: agi, status: st, year: R.year });
  const earlyTax = round(n(R.earlyDist) * .1);
  const otherTaxes = se.tax + addl + niitTax + earlyTax + n(R.otherTaxes);
  const line22 = Math.max(0, line18 - ctcNR - other - eduNR);
  const line24 = line22 + otherTaxes;

  const earned = wages + n(R.schC) - se.half;
  let eic = 0;
  if (R.claimEIC && st !== 'mfs') {
    const inv = n(R.taxableInt) + n(R.taxExemptInt) + n(R.ordDiv) + Math.max(0, capNet);
    if (inv <= p.eic.invLimit) {
      const k = Math.min(3, n(R.eicKids)) as 0 | 1 | 2 | 3;
      const e1 = eicAt(earned, k, st, R.year);
      const pp = p.eic.p[k];
      const po = joint(st) ? pp.poJ : pp.po;
      eic = agi !== earned && agi >= po ? Math.min(e1, eicAt(agi, k, st, R.year)) : e1;
    }
  }

  let actc = 0;
  if (kids > 0) {
    const l16a = l12 - ctcNR, l17 = Math.min(l16a, kids * p.ctc.refundMax);
    const l20 = round(Math.max(0, earned - p.ctc.earnedFloor) * .15);
    let l24 = l20;
    if (kids >= 3 && l20 < l17) {
      const ssW = R.ssWithheld == null ? round(Math.min(ssWages, p.ssBase) * .062) : n(R.ssWithheld);
      const mW = R.medWithheld == null ? round(medWages * .0145) : n(R.medWithheld);
      const l23 = Math.max(0, ssW + mW + se.half - eic);
      l24 = Math.max(l20, l23);
    }
    actc = Math.max(0, Math.min(l17, l24));
  }
  const refundable = eic + actc + aotcRefund;
  return {
    lines: {
      wages, taxableInt: n(R.taxableInt), ordDiv: n(R.ordDiv), qualDiv, ira: n(R.iraTaxable), pension: n(R.pensionTaxable),
      ssBenefits: n(R.ssBenefits), ssTaxable: ssTax, capGain: line7, sch1Add, totalIncome, adjustments: adjPreSLI + sli, sli, agi,
      deduction, itemized: R.itemize, qbi, ti, tax: tax16, ctc: ctcNR, otherCredits: other + eduNR, seTax: se.tax, addlMedicare: addl,
      niit: niitTax, earlyDist: earlyTax, otherTaxes, totalTax: line24, eic, actc, aotcRefund, refundable, withheld: n(R.withheld),
    },
    liability: line24 - refundable,
    notes,
  };
}

export const FORM_LABEL: Record<FormCode, string> = { W2: 'W-2', B: '1099-B', K: '1099-K', NEC: '1099-NEC', MISC: '1099-MISC', INT: '1099-INT', DIV: '1099-DIV', R: '1099-R', G: '1099-G', SSA: 'SSA-1099' };

export function itemDelta(it: NoticeItem, r: Response): Delta {
  const d: Delta = {};
  const a = n(it.amount);
  const add = (k: keyof Delta, v: number): void => { d[k] = (d[k] || 0) + v; };
  if (n(it.withheld)) add('withheld', n(it.withheld));
  const m = r.mode;
  if (m === 'reported' || m === 'notincome' || m === 'duplicate') return d;
  switch (it.form) {
    case 'W2': add('wages', a); add('medWages', a); add('ssWages', Math.min(a, P(2024).ssBase)); break;
    case 'B': {
      const basis = m === 'basis' ? n(r.basis) : n(it.basisReported);
      const term = (m === 'basis' && r.term) || it.term || 'short';
      add(term === 'long' ? 'capLT' : 'capST', a - basis); break;
    }
    case 'K': case 'NEC': add('schC', a - (m === 'biz' ? n(r.exp) : 0)); break;
    case 'MISC': if (m === 'biz') add('schC', a - n(r.exp)); else add('otherIncome', a); break;
    case 'INT': add('taxableInt', a); break;
    case 'DIV': add('ordDiv', a); add('qualDiv', n(it.qualified)); break;
    case 'R': {
      const taxable = m === 'partial' ? n(r.taxable) : m === 'rollover' ? 0 : a;
      add('pensionTaxable', taxable);
      if (it.early && m !== 'exception') add('earlyDist', taxable);
      break;
    }
    case 'G': add('otherIncome', m === 'partial' ? n(r.taxable) : a); break;
    case 'SSA': add('ssBenefits', a); break;
    default: add('otherIncome', a);
  }
  return d;
}

export function applyItems(ret: ReturnPatch, items: NoticeItem[], responses: Responses, irs: boolean): { ret: ReturnInput; addWithheld: number } {
  const out: ReturnInput = Object.assign({}, BLANK, ret);
  const w = n(out.wages);
  if (out.medWages == null) out.medWages = w;
  if (out.ssWages == null) out.ssWages = w;
  let addWithheld = 0;
  for (const it of items) {
    const r: Response = irs ? { mode: 'agree' } : (responses[it.id] || { mode: 'agree' });
    const d = itemDelta(it, r);
    for (const [k, v] of Object.entries(d) as [keyof Delta, number][]) {
      if (k === 'withheld') { addWithheld += v; continue; }
      out[k] = n(out[k]) + v;
    }
  }
  return { ret: out, addWithheld };
}

function quarterKey(d: Date): string { return d.getUTCFullYear() + '-' + (Math.floor(d.getUTCMonth() / 3) + 1); }

export function interest(amountIn: Money, from: Ymd, to: Ymd): { interest: number; assumed: boolean } {
  const amount = n(amountIn);
  if (amount <= 0) return { interest: 0, assumed: false };
  const f = new Date(Date.UTC(from[0], from[1] - 1, from[2])), t = new Date(Date.UTC(to[0], to[1] - 1, to[2]));
  let bal = amount, assumed = false;
  for (let d = new Date(f); d < t; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = quarterKey(d);
    let rate = RATES[k];
    if (rate == null) { rate = RATE_ASSUMED; assumed = true; }
    const y = d.getUTCFullYear(), days = (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 366 : 365;
    bal *= 1 + rate / 100 / days;
  }
  return { interest: Math.round((bal - amount) * 100) / 100, assumed };
}

export function cp2000(ret: ReturnPatch, items: NoticeItem[], responses: Responses, opts: { through?: Ymd } = {}): Cp2000 {
  const base = computeReturn(ret);
  const run = (irs: boolean): Scenario => {
    const { ret: r2, addWithheld } = applyItems(ret, items, responses, irs);
    const c = computeReturn(r2);
    const increase = c.liability - base.liability;
    const required = Math.max(0, c.liability);
    const understatement = Math.max(0, increase);
    const substantial = understatement > Math.max(5000, .1 * required);
    const penalty = substantial ? round(understatement * .2) : 0;
    const unpaid = Math.max(0, increase - addWithheld);
    const due: Ymd = ret.year ? [ret.year + 1, 4, 15] : [2025, 4, 15];
    const to: Ymd = opts.through || [2026, 12, 30];
    const it = interest(unpaid, due, to), ip = interest(penalty, due, to);
    const int = Math.round((it.interest + ip.interest) * 100) / 100;
    return { calc: c, increase, addWithheld, substantial, penalty, interest: int, rateAssumed: it.assumed || ip.assumed, total: increase - addWithheld + penalty + int };
  };
  return { base, irs: run(true), you: run(false) };
}

export function baseFromNotice({ status = 'single', agi: agiIn, ti, tax, year = 2024, items = [], proposedTax = null }: { status?: Status; agi: Money; ti?: Money; tax?: Money; year?: number; items?: NoticeItem[]; proposedTax?: Money }): ReturnPatch {
  const agi = n(agiIn);
  const ret: ReturnPatch = { year, status, wages: agi };
  if (ti != null && ti !== '') {
    const ded = agi - n(ti);
    if (Math.abs(ded - P(year).std[status]) > 1 && ded > 0) { ret.itemize = true; ret.otherItemized = ded; }
  }
  if (tax == null || tax === '') return ret;
  const mk = (q: number): ReturnPatch => Object.assign({}, ret, { wages: agi - q, ordDiv: q, qualDiv: q });
  if (computeReturn(mk(0)).lines.tax <= n(tax) + 1) return mk(0);
  const step = Math.max(1, Math.round(agi / 200000));
  const cands: { q: number; miss: number; fit?: number }[] = [];
  for (let q = 0; q <= agi; q += step) {
    const bt = computeReturn(mk(q)).lines.tax;
    cands.push({ q, miss: Math.abs(bt - n(tax)) });
    if (bt < n(tax) - 60) break;
  }
  const min = Math.min(...cands.map(c => c.miss));
  const pool = cands.filter(c => c.miss === min);
  if (proposedTax != null && items.length) {
    pool.forEach(c => { c.fit = Math.abs(cp2000(mk(c.q), items, {}).irs.increase - n(proposedTax)); });
    pool.sort((a, b) => (a.fit ?? 0) - (b.fit ?? 0));
  }
  return mk(pool[0]?.q ?? 0);
}

