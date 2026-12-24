import IRC_JSON from './irc.json' with { type: 'json' };

export type Table = Record<string, number | null>;
export type LoadKey = '40' | '50' | '60' | '70';
export type Lumber = '2x4' | '2x6' | '2x8' | '2x10' | '2x12';
export interface FootingRow { roundDiameter_in: number; squareSide_in: number; thickness_in: number }
export interface JoistRow { span_in: Record<string, number>; maxCantilever_in_byBackspanFt: Table }
export interface Irc {
  joistSpans: { byLoad: Record<string, Record<string, Record<string, JoistRow>>> };
  postHeights: { byLoad: Record<string, Record<string, Record<string, Table>>> };
  beamSpans: {
    byLoad: Record<string, Record<string, Record<string, Table>>>;
    suspect?: { species: string; beam: string; corrected?: Table }[];
    illegible?: { load: string; species: string; beam: string; effectiveJoistSpanFt: number | string }[];
  };
  footings: { data: Record<string, Record<string, Record<string, FootingRow>>> };
  ledger: { data: Record<string, Record<string, Table>> };
}
export const IRC = IRC_JSON as unknown as Irc;

export type Decking = 'wood54' | 'wood2x' | 'composite';
export type StairSide = 'none' | 'front' | 'left' | 'right';
export interface DeckInput {
  shape?: 'rect' | 'L'; width: number; depth: number; height: number;
  wingSide?: 'left' | 'right'; wingW?: number | string; wingD?: number | string;
  species: string; decking: Decking; spacing?: number; attach: 'ledger' | 'free' | string;
  snow?: number | string; soil?: number | string; frost?: number;
  stairs?: StairSide; stairWidth?: number; stairPos?: number;
  noGuard?: { left?: boolean; right?: boolean };
  lot?: Lot;
  [k: string]: unknown;
}
export interface Lot { lotW?: number | null; lotD?: number | null; houseW?: number | null; houseD?: number | null; houseL?: number | null; front?: number | null; deckX?: number | null; street?: string; rearReq?: number | null; sideReq?: number | null }
export type Pt = [number, number];
export interface Seg { a: Pt; b: Pt }
export interface Piece { len: number; label: string; row?: number; x0?: number; ledger?: boolean; size?: string; kind?: string }
export interface Bin { stock: number; used: number; cuts: Piece[]; size?: string }
export interface BeamSpec {
  flush: boolean; fdia: number; bs: string; plies: number; size: Lumber; allow: number; Jeff: number; n: number; e: number; s: number;
  postH: number; post: { size: string; allow: number }; tribEnd: number; tribMid: number; tribMax: number; cost: number;
}
interface Line { y: number; Jeff: number; trib: number; kind: 'back' | 'mid' | 'front'; pair?: number; ov?: number; spec?: BeamSpec }
interface Cand {
  spc: number; js: Lumber; c: number; J: number; nSpan: number; allowJ: number; f: number; lines: (Line & { spec: BeamSpec })[]; pieceLens: number[]; cost: number;
  Jeff?: number; bs?: string; plies?: number; bsz?: Lumber; allowB?: number; n?: number; e?: number; s?: number; postH?: number;
  post?: { size: string; allow: number }; tribEnd?: number; tribMid?: number; tribMax?: number;
}
type Best = Cand & Required<Pick<Cand, 'Jeff' | 'bs' | 'plies' | 'bsz' | 'allowB' | 'n' | 'e' | 's' | 'postH' | 'post' | 'tribEnd' | 'tribMid' | 'tribMax'>>;
export interface Beam { y: number; id: string; kind: Line['kind']; spec: BeamSpec; trib: number; pair?: number; ov?: number; x0?: number; x1?: number }
export interface Post { x: number; y: number; size: string; h: number; fid: string }
export interface Footing { id: string; x: number; y: number; trib: number; dia: number; sq: number; thick: number; depth: number; bags?: number }
export interface Stairs {
  side: Exclude<StairSide, 'none'>; x0: number; width: number; risers: number; riser: number; treads: number; run: number; totalRun: number;
  stringers: number; stringerLen: number; handrail: boolean; fy: number; ex: number;
}
export interface Mat { cat: string; item: string; qty: number; unit: number; cost: number; note: string }
export interface Check { ref: string; what: string; req: string; got: string; ok: boolean }
export type Connector = [string, string, string, string, number];
export interface Pieces { joist: Piece[]; rim: Piece[]; beam: Piece[]; post: Piece[]; deck: Piece[]; guard: Piece[]; stair: Piece[]; ledger: Piece[] }
export interface Cut { joist: Bin[]; ledger: Bin[]; beam: Bin[]; deck: Bin[]; post: Bin[] }
export interface Zone {
  ok: true; ox: number; inp: DeckInput; W: number; D: number; H: number; dk: typeof DECKING[Decking]; spacing: number; attached: boolean;
  beams: Beam[]; joistXs: number[]; posts: Post[]; footings: Footing[]; guards: Seg[]; stairs: Stairs | null; rows: number; pitch: number;
  breaksPerRow: number[][]; deckLen: number; ledgerSize: string | null;
  joist: { size: Lumber; len: number; J: number; c: number; allow: number; nSpan: number };
  beam: { plies: number; size: Lumber; s: number; e: number; n: number; allow: number; Jeff: number };
  post: { size: string; h: number; allow: number }; ledgerSpacing: number | null; pieces: Pieces; cut: Cut; mats: Mat[]; total: number;
  checks: Check[]; area: number; guardReq: boolean; species: string; load: LoadKey; connectors: Connector[]; knee: boolean; gpPosts: number; snow: number;
  zones?: Zone[]; tag?: string;
}
export interface Design extends Zone { zones: Zone[]; shape?: 'L'; wingSide?: 'left' | 'right'; deep?: Zone }
export interface Refusal { ok: false; reason: string }
export type Result = Design | Refusal;

export const DEPTH: Record<string, number> = { '2x4': 3.5, '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 };
const SIZES: Lumber[] = ['2x6', '2x8', '2x10', '2x12'];
const STOCK = [96, 120, 144, 168, 192, 240];
const PRICE: Record<string, number> = {
  '2x4': 1.05, '2x6': 1.4, '2x8': 1.85, '2x10': 2.45, '2x12': 3.15, '4x4': 1.75, '6x6': 4.6, '2x2': 0.6,
  wood54: 1.55, wood2x: 1.4, composite: 3.9,
  hanger: 2.9, lag: 1.35, bolt: 3.4, bag: 6.8, tube: 22, base: 19, cap: 24, flashing: 32, screwsPer100sf: 48,
  railAnchor: 9, stairAngle: 7, digPerFooting: 45
};
export const DECKING = {
  wood54: { name: '5/4×6 pressure-treated', t: 1, max: 16 },
  wood2x: { name: '2×6 pressure-treated', t: 1.5, max: 24 },
  composite: { name: '5.5" composite board', t: 0.94, max: 16 }
} satisfies Record<Decking, { name: string; t: number; max: number }>;
export const SPECIES: Record<string, string> = {
  southernPine: 'Southern pine',
  douglasFirLarch_hemFir_sprucePineFir: 'Douglas fir-larch / hem-fir / SPF',
  redwood_westernCedars_ponderosaPine_redPine: 'Redwood / western cedar'
};

interface SortedTable<T> { ks: number[]; vals: T[] }
const sortedTableCache = new WeakMap<object, SortedTable<unknown>>();
function sortedTable<T>(tab: Record<string, T>): SortedTable<T> {
  let st = sortedTableCache.get(tab) as SortedTable<T> | undefined;
  if (!st) {
    const ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
    const vals = ks.map((k) => tab[k]);
    st = { ks, vals };
    sortedTableCache.set(tab, st);
  }
  return st;
}
function lerpSorted(st: SortedTable<number | null>, x: number): number | null {
  const { ks, vals } = st;
  if (x <= ks[0]) return vals[0];
  for (let i = 1; i < ks.length; i++) {
    if (x <= ks[i] + 1e-9) {
      const a = vals[i - 1], b = vals[i];
      if (a == null || b == null) return null;
      return a + (b - a) * (x - ks[i - 1]) / (ks[i] - ks[i - 1]);
    }
  }
  return null;
}
function lerp(tab: Table, x: number): number | null {
  return lerpSorted(sortedTable(tab), x);
}
function ceilSorted<T>(st: SortedTable<T>, x: number): T | null {
  const { ks, vals } = st;
  for (let i = 0; i < ks.length; i++) if (x <= ks[i] + 1e-9) return vals[i];
  return null;
}
function ceilKey<T>(tab: Record<string, T>, x: number): T | null {
  return ceilSorted(sortedTable(tab), x);
}
const EFF_FACTOR: Record<string, number> = { 0: 0.66, [1 / 12]: 0.72, [1 / 10]: 0.8, [1 / 8]: 0.84, [1 / 6]: 0.9, [1 / 4]: 1 };
const EFF_FACTOR_SORTED = sortedTable(EFF_FACTOR);
function effFactor(ratio: number): number | null {
  if (ratio > 0.25 + 1e-9) return null;
  return ceilSorted(EFF_FACTOR_SORTED, ratio);
}
export function stockFor(len: number): number | null {
  return len <= 96 ? 96 : len <= 120 ? 120 : len <= 144 ? 144 : len <= 168 ? 168 : len <= 192 ? 192 : len <= 240 ? 240 : null;
}
export const ftin = (inch: number): string => { const r = Math.round(inch); const f = Math.floor(r / 12), i = r % 12; return i ? `${f}'-${i}"` : `${f}'-0"`; };

function packCuts(pieces: Piece[], kerf = 0.125): Bin[] {
  const n = pieces.length;
  if (n === 0) return [];
  const firstLen = pieces[0].len;
  let sorted = true;
  let uniform = true;
  for (let i = 1; i < n; i++) {
    const cur = pieces[i].len;
    if (cur > pieces[i - 1].len) sorted = false;
    if (cur !== firstLen) uniform = false;
  }
  if (uniform && firstLen > 0) {
    if (!(firstLen <= 240)) throw new Error('piece too long: ' + pieces[0].label);
    const bins: Bin[] = [];
    if (firstLen * 2 + kerf > 240) {
      const stock = stockFor(firstLen)!;
      for (let i = 0; i < n; i++) bins.push({ stock, used: firstLen, cuts: [pieces[i]] });
      return bins;
    }
    let perBin = 1;
    let fullUsed = firstLen;
    while (240 - fullUsed - kerf >= firstLen) {
      fullUsed += kerf + firstLen;
      perBin++;
    }
    const fullStock = stockFor(fullUsed)!;
    for (let i = 0; i < n; i += perBin) {
      const end = Math.min(i + perBin, n);
      const cuts = pieces.slice(i, end);
      if (end - i === perBin) {
        bins.push({ stock: fullStock, used: fullUsed, cuts });
      } else {
        let used = firstLen;
        for (let j = 1; j < cuts.length; j++) used += kerf + firstLen;
        bins.push({ stock: stockFor(used)!, used, cuts });
      }
    }
    return bins;
  }
  const ps = sorted ? pieces : pieces.slice().sort((a, b) => b.len - a.len);
  const bins: Bin[] = [];
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    let best: Bin | null = null;
    if (p.len * 2 + kerf <= 240) {
      for (let j = 0; j < bins.length; j++) {
        const b = bins[j];
        const rem = 240 - b.used - kerf;
        if (rem >= p.len && (!best || rem < 240 - best.used)) best = b;
      }
    }
    if (!best) {
      if (!(p.len <= 240)) throw new Error('piece too long: ' + p.label);
      bins.push({ stock: 240, used: p.len, cuts: [p] });
    } else {
      best.used += kerf + p.len;
      best.cuts.push(p);
    }
  }
  for (let i = 0; i < bins.length; i++) bins[i].stock = stockFor(bins[i].used)!;
  return bins;
}

interface BeamEntry { bs: string; plies: number; size: Lumber; depth: number; price: number; table: SortedTable<number | null> }
function buildBeamEntries(LK: LoadKey): Record<string, BeamEntry[]> {
  const BT = JSON.parse(JSON.stringify(IRC.beamSpans.byLoad[LK])) as Record<string, Record<string, Table>>;
  if (LK === '40') for (const sx of IRC.beamSpans.suspect || []) if (sx.corrected && BT[sx.species] && BT[sx.species][sx.beam]) Object.assign(BT[sx.species][sx.beam], sx.corrected);
  for (const il of IRC.beamSpans.illegible || []) if (il.load === LK) { const row = BT[il.species][il.beam]; const nk = String(+il.effectiveJoistSpanFt + 2); if (row[nk] != null) row[il.effectiveJoistSpanFt] = row[nk]; }
  const out: Record<string, BeamEntry[]> = {};
  for (const sp of Object.keys(BT)) {
    const entries: BeamEntry[] = [];
    for (const bs of Object.keys(BT[sp])) {
      const [pliesStr, bsz] = bs.split('-') as [string, Lumber];
      const plies = +pliesStr;
      if (plies < 2) continue;
      entries.push({ bs, plies, size: bsz, depth: DEPTH[bsz], price: PRICE[bsz], table: sortedTable(BT[sp][bs]) });
    }
    out[sp] = entries;
  }
  return out;
}
const BEAM_ENTRIES: Record<LoadKey, Record<string, BeamEntry[]>> = {
  '40': buildBeamEntries('40'),
  '50': buildBeamEntries('50'),
  '60': buildBeamEntries('60'),
  '70': buildBeamEntries('70'),
};

function designRect(inp: DeckInput): Zone | Refusal {
  const irc = IRC;
  const sp = inp.species;
  const snow = Number(inp.snow) || 40;
  const LK0: LoadKey | null = snow <= 40 ? '40' : snow <= 50 ? '50' : snow <= 60 ? '60' : snow <= 70 ? '70' : null;
  if (!LK0) return { ok: false, reason: 'Ground snow load over 70 psf is outside the prescriptive deck tables. This deck needs an engineer.' };
  const LK: LoadKey = LK0;
  const JT = irc.joistSpans.byLoad[LK], PT = irc.postHeights.byLoad[LK];
  const beamEntries = BEAM_ENTRIES[LK][sp];
  const postSorted = sortedTable(PT[sp]['6x6']);
  const W = inp.width * 12, D = inp.depth * 12, H = inp.height;
  const dk = DECKING[inp.decking];
  const spacing = Math.min(dk.max, inp.spacing || 16);
  const attached = inp.attach === 'ledger';
  const backGap = attached ? 1.5 : 6;
  const sv = Number(inp.soil) || 2000;
  if (sv < 1500) return { ok: false, reason: 'Soil bearing under 1,500 psf is outside the prescriptive footing tables. This site needs a soils report and an engineer.' };
  const soil = sv >= 3000 ? '3000' : sv >= 2000 ? '2000' : '1500';
  const footingSorted = sortedTable(irc.footings.data[LK][soil]);
  const pierTop = 2;
  const frost = Math.max(12, inp.frost || 12);
  let best: Cand | null = null;
  const ftCost = PRICE.digPerFooting + 8 * PRICE.bag + PRICE.base + PRICE.cap;
  const hangerCost = W / 16 * PRICE.hanger;
  function pickBeam(Jeff: number, tribDepth: number, js: Lumber, canFlush: boolean): BeamSpec | null {
    let bb: BeamSpec | null = null;
    const jsDepth = DEPTH[js];
    const jeffFt = Math.max(6, Jeff / 12);
    const basePostH = H - dk.t - jsDepth - pierTop;
    const flushBasePostH = H - dk.t - pierTop;
    for (let ei = 0; ei < beamEntries.length; ei++) {
      const entry = beamEntries[ei];
      let flush = false, postH = basePostH - entry.depth;
      if (postH < 6) {
        if (!canFlush || entry.depth < jsDepth) continue;
        flush = true; postH = flushBasePostH - entry.depth;
        if (postH < 6) continue;
      }
      const lumberCost = entry.plies * W / 12 * entry.price * 1.1;
      const postUnit = ftCost + Math.max(postH, 12) / 12 * PRICE['6x6'];
      const flushCost = flush ? hangerCost : 0;
      if (bb && lumberCost + 2 * postUnit + flushCost >= bb.cost) continue;
      const allowB = lerpSorted(entry.table, jeffFt);
      if (!allowB) continue;
      const allowB1 = allowB + 1e-6;
      let n = allowB1 <= 96 ? Math.floor(W / allowB1 + 0.5) : Math.floor((W - 48) / allowB1 + 1);
      if (n < 2) n = 2;
      if (bb && lumberCost + n * postUnit + flushCost >= bb.cost) continue;
      for (; n <= 12; n++) {
        let s2 = W / (n - 0.5), e = s2 / 4;
        if (e > 24) { e = 24; s2 = (W - 48) / (n - 1); }
        if (s2 > allowB1) continue;
        const tribEnd = (s2 / 2 + e) * tribDepth / 144, tribMid = s2 * tribDepth / 144;
        const tribMax = n > 2 ? Math.max(tribMid, tribEnd) : tribEnd;
        if (tribMax > 160) break;
        const cost = lumberCost + n * postUnit + flushCost;
        if (bb && cost >= bb.cost) break;
        const allowP = lerpSorted(postSorted, tribMax);
        if (!allowP || postH > allowP) break;
        const fdia = ceilSorted(footingSorted, tribMax)!.roundDiameter_in;
        bb = { flush, fdia, bs: entry.bs, plies: entry.plies, size: entry.size, allow: allowB, Jeff: Jeff / 12, n, e, s: s2, postH, post: { size: '6x6', allow: allowP }, tribEnd, tribMid, tribMax, cost };
        break;
      }
    }
    return bb;
  }
  const spacings = spacing === 12 ? [12] : [12, spacing];
  const bests: (Cand | null)[] = spacings.map(() => null);
  const njs = spacings.map((spc) => Math.ceil(W / spc) + 1);
  for (const js of SIZES) {
    const jRow = JT[sp][js];
    const allowJs = spacings.map((spc) => jRow.span_in[String(spc)]);
    const maxAllowJ = spacings.length === 1 ? allowJs[0] : Math.max(allowJs[0], allowJs[1]);
    const cantSorted = sortedTable(jRow.maxCantilever_in_byBackspanFt);
    const jsPrice = PRICE[js];
    for (const nSpan of [1, 2, 3]) {
      const midPenalty = (nSpan - 1) * 60;
      for (let c = 0; c <= 48; c += 6) {
        const tot = D - backGap - c;
        const Jn = tot / nSpan;
        if (Jn < 36 || Jn > maxAllowJ) continue;
        let stockSum = 0;
        let pieceLens: number[];
        if (nSpan === 1) {
          const l0 = tot + c + (attached ? 0 : 6);
          const s0 = stockFor(l0);
          if (!s0) continue;
          stockSum = s0;
          pieceLens = [l0];
        } else {
          const lFirst = Jn - 0.25 + (attached ? 0 : 6);
          const lMid = Jn - 0.25;
          const lLast = Jn - 0.25 + c;
          const sFirst = stockFor(lFirst);
          const sMid = nSpan > 2 ? stockFor(lMid) : 0;
          const sLast = stockFor(lLast);
          if (!sFirst || !sLast || (nSpan > 2 && !sMid)) continue;
          stockSum = sFirst + (nSpan > 2 ? sMid! : 0) + sLast;
          pieceLens = nSpan === 2 ? [lFirst, lLast] : [lFirst, lMid, lLast];
        }
        if (c > 0) {
          const mc = lerpSorted(cantSorted, Jn / 12);
          if (mc == null || c > mc) continue;
        }
        const f = effFactor(c / Jn);
        if (f == null) continue;
        let fb: number | null = null;
        if (!attached) {
          fb = effFactor(backGap / Jn);
          if (fb == null) continue;
        }
        let anyAlive = false;
        for (let si = 0; si < spacings.length; si++) {
          if (Jn <= allowJs[si]) {
            const jCost = njs[si] * stockSum / 12 * jsPrice + midPenalty;
            if (!bests[si] || jCost < bests[si]!.cost) { anyAlive = true; break; }
          }
        }
        if (!anyAlive) continue;
        let mid: { ov: number; Jeff: number; trib: number; spec: BeamSpec } | null = null;
        if (nSpan > 1) {
          for (let ov = 6; ov <= 24; ov += 6) {
            const mc = lerpSorted(cantSorted, Math.max(4, (Jn - ov) / 12));
            const fm = effFactor(ov / Jn);
            if (mc == null || ov > mc || fm == null) break;
            const Jeff = Jn * fm, trib = Jn / 2 + ov;
            const sA = pickBeam(Jeff, trib, js, false);
            if (!sA || sA.fdia + 3 > 2 * ov) continue;
            mid = { ov, Jeff, trib, spec: sA };
            break;
          }
          if (!mid) continue;
        }
        const frontSpec = pickBeam(Jn * f, Jn / 2 + c, js, c === 0);
        if (!frontSpec) continue;
        let backSpecNoFlush: BeamSpec | null | undefined;
        let backSpecFlush: BeamSpec | null | undefined;
        const midCost = mid ? (nSpan - 1) * 2 * mid.spec.cost : 0;
        for (let si = 0; si < spacings.length; si++) {
          const allowJ = allowJs[si];
          if (Jn > allowJ) continue;
          const prevBest = bests[si];
          const jCost = njs[si] * stockSum / 12 * jsPrice + midPenalty;
          if (prevBest && midCost + frontSpec.cost + jCost >= prevBest.cost) continue;
          let backSpec: BeamSpec | null = null;
          if (!attached) {
            const canFlush = nSpan === 1 && Jn + backGap <= allowJ;
            if (canFlush) {
              if (backSpecFlush === undefined) backSpecFlush = pickBeam(Jn * fb!, Jn / 2 + backGap, js, true);
              backSpec = backSpecFlush;
            } else {
              if (backSpecNoFlush === undefined) backSpecNoFlush = pickBeam(Jn * fb!, Jn / 2 + backGap, js, false);
              backSpec = backSpecNoFlush;
            }
            if (!backSpec) continue;
          }
          let cost = backSpec ? backSpec.cost : 0;
          if (mid) for (let i = 1; i < nSpan; i++) cost += 2 * mid.spec.cost;
          cost += frontSpec.cost;
          cost += jCost;
          if (prevBest && cost >= prevBest.cost) continue;
          const lines: (Line & { spec: BeamSpec })[] = [];
          if (backSpec) {
            lines.push({ y: backSpec.flush ? backSpec.plies * 0.75 : backGap, Jeff: Jn * fb!, trib: Jn / 2 + backGap, kind: 'back', spec: backSpec });
          }
          if (mid) {
            for (let i = 1; i < nSpan; i++) {
              const Y = backGap + i * Jn;
              lines.push(
                { y: Y - mid.ov, Jeff: mid.Jeff, trib: mid.trib, kind: 'mid', pair: i, ov: mid.ov, spec: mid.spec },
                { y: Y + mid.ov, Jeff: mid.Jeff, trib: mid.trib, kind: 'mid', pair: i, ov: mid.ov, spec: mid.spec }
              );
            }
          }
          lines.push({ y: D - c, Jeff: Jn * f, trib: Jn / 2 + c, kind: 'front', spec: frontSpec });
          bests[si] = { spc: spacings[si], js, c, J: Jn, nSpan, allowJ, f, lines, pieceLens, cost };
        }
      }
    }
  }
  for (const b of bests) if (b && (!best || b.cost < best.cost)) best = b;
  if (!best && H < 30) return { ok: false, reason: `At ${H}" high there is no room for a beam under the joists, and a deck this deep needs one. Try 30" or higher, or a shallower deck.` };
  if (!best) return { ok: false, reason: 'No prescriptive design fits this size, height and load. Try a lower deck, a lighter load or southern pine.' };
  const b0 = best.lines[0];
  if (b0.kind === 'back' && b0.spec.flush) best.pieceLens = best.pieceLens.map((l, i) => i === 0 ? l - 6 + b0.spec.plies * 1.5 : l);
  const fl = best.lines[best.lines.length - 1].spec;
  const done: Best = Object.assign(best, { Jeff: fl.Jeff, bs: fl.bs, plies: fl.plies, bsz: fl.size, allowB: fl.allow, n: fl.n, e: fl.e, s: fl.s, postH: fl.postH, post: fl.post, tribEnd: fl.tribEnd, tribMid: fl.tribMid, tribMax: fl.tribMax });
  return build(done, inp, { W, D, H, dk, spacing: done.spc, attached, soil, pierTop, frost, backGap, irc, sp, LK, JT });
}

export function design(inp: DeckInput): Result {
  if (inp.shape !== 'L') { const r = designRect(inp); if (!r.ok) return r; const d: Design = Object.assign(r, { zones: [r] }); for (const b of d.beams) { b.x0 = 0; b.x1 = d.W; } return d; }
  const side = inp.wingSide === 'left' ? 'left' : 'right';
  const wW = Math.max(4, Number(inp.wingW) || 10), wD = Math.max(4, Number(inp.wingD) || 8);
  const main: DeckInput = { ...inp, shape: 'rect', noGuard: { [side]: true } };
  const wing: DeckInput = { ...inp, shape: 'rect', width: wW, depth: wD, noGuard: { [side === 'right' ? 'left' : 'right']: true } };
  if (inp.stairs === side) { main.stairs = 'none'; } else { wing.stairs = 'none'; }
  const zm = designRect(main), zw = designRect(wing);
  if (!zm.ok) return zm;
  if (!zw.ok) return { ok: false, reason: 'Wing: ' + zw.reason };
  const left = side === 'left' ? zw : zm, right = side === 'left' ? zm : zw;
  left.ox = 0; right.ox = left.W;
  zw.tag = 'Wing'; zm.tag = 'Main';
  const zones = [left, right];
  const r: Design = { ...zm, zones, W: left.W + right.W, D: Math.max(zm.D, zw.D), area: zm.area + zw.area, shape: 'L', wingSide: side };
  r.posts = []; r.footings = []; r.beams = []; r.guards = [];
  for (const z of zones) {
    const idmap: Record<string, string> = {};
    for (const f of z.footings) { const id = `F${r.footings.length + 1}`; idmap[f.id] = id; r.footings.push({ ...f, id, x: f.x + z.ox }); }
    for (const p of z.posts) r.posts.push({ ...p, x: p.x + z.ox, fid: idmap[p.fid] });
    for (const b of z.beams) r.beams.push({ ...b, id: z === zw ? b.id.replace('B', 'W') : b.id, x0: z.ox, x1: z.ox + z.W });
    for (const g of z.guards) r.guards.push({ a: [g.a[0] + z.ox, g.a[1]], b: [g.b[0] + z.ox, g.b[1]] });
    if (z.stairs) r.stairs = { ...z.stairs, x0: z.stairs.side === 'front' ? z.stairs.x0 + z.ox : z.stairs.x0, ex: z.stairs.ex + z.ox };
    for (const b of z.beams) { b.x0 = 0; b.x1 = z.W; }
  }
  if (!zm.stairs && !zw.stairs) r.stairs = null;
  if (r.H > 30 && zm.D !== zw.D) r.guards.push({ a: [left.W, Math.min(zm.D, zw.D)], b: [left.W, Math.max(zm.D, zw.D)] });
  const mats: Mat[] = [];
  for (const z of zones) for (const m of z.mats) { const e = mats.find((q) => q.item === m.item); if (e) { e.qty += m.qty; e.cost += m.cost; } else mats.push({ ...m }); }
  mats.sort((a, b) => ['Framing', 'Foundation', 'Hardware', 'Decking', 'Guards', 'Stairs'].indexOf(a.cat) - ['Framing', 'Foundation', 'Hardware', 'Decking', 'Guards', 'Stairs'].indexOf(b.cat));
  r.mats = mats; r.total = mats.reduce((a, m) => a + m.cost, 0);
  const cut: Partial<Cut> = {}; for (const k of Object.keys(zm.cut) as (keyof Cut)[]) cut[k] = zones.flatMap((z) => z.cut[k]);
  r.cut = cut as Cut;
  const con: Record<string, Connector> = {}; for (const z of zones) for (const c of z.connectors) { if (con[c[0]]) con[c[0]][4] += c[4]; else con[c[0]] = [...c]; }
  r.connectors = Object.values(con).sort((a, b) => a[0].localeCompare(b[0]));
  r.checks = [...zm.checks.map((c) => ({ ...c, what: 'Main: ' + c.what })), ...zw.checks.filter((c) => !/^R31[12]/.test(c.ref)).map((c) => ({ ...c, what: 'Wing: ' + c.what }))];
  r.knee = zm.knee || zw.knee; r.gpPosts = zm.gpPosts + zw.gpPosts;
  r.deep = zm.D >= zw.D ? zm : zw;
  return r;
}

interface Geo { W: number; D: number; H: number; dk: typeof DECKING[Decking]; spacing: number; attached: boolean; soil: string; pierTop: number; frost: number; backGap: number; irc: Irc; sp: string; LK: LoadKey; JT: Record<string, Record<string, JoistRow>> }

function build(b: Best, inp: DeckInput, g: Geo): Zone {
  const { W, D, H, dk, spacing, attached, irc, sp, LK, JT } = g;
  const beams: Beam[] = b.lines.map((ln, i) => ({ y: ln.y, id: `B${i + 1}`, kind: ln.kind, spec: ln.spec, trib: ln.trib, pair: ln.pair, ov: ln.ov }));
  const joistXs: number[] = [];
  for (let x = 0.75; x < W - 0.75 - 0.01; x += spacing) joistXs.push(x);
  joistXs.push(W - 0.75);
  const posts: Post[] = [];
  const footings: Footing[] = [];
  for (const bm of beams) {
    const sp2 = bm.spec;
    for (let i = 0; i < sp2.n; i++) {
      const x = sp2.e + i * sp2.s;
      const tribUse = (i === 0 || i === sp2.n - 1) ? sp2.tribEnd : sp2.tribMid;
      const ft = irc.footings.data[LK][g.soil];
      const fk = ceilKey(ft, tribUse)!;
      const id = `F${footings.length + 1}`;
      footings.push({ id, x, y: bm.y, trib: tribUse, dia: fk.roundDiameter_in, sq: fk.squareSide_in, thick: fk.thickness_in, depth: g.frost });
      posts.push({ x, y: bm.y, size: sp2.post.size, h: sp2.postH, fid: id });
    }
  }
  const ledgerKey = 'lag_0.5in_max0.5inSheathing';
  const ledgerSpacing = attached ? ceilKey(irc.ledger.data[LK][ledgerKey], b.J / 12) : null;

  const guardReq = H > 30;
  const stairs = makeStairs(inp, W, D, H, dk);
  const guards: Seg[] = [];
  if (guardReq) {
    const ng = inp.noGuard || {};
    const sides = ([!ng.left && { a: [0, 0], b: [0, D] }, { a: [0, D], b: [W, D] }, !ng.right && { a: [W, D], b: [W, 0] }] as (Seg | false)[]).filter((x): x is Seg => Boolean(x));
    if (!attached) sides.push({ a: [W, 0], b: [0, 0] });
    for (const s of sides) {
      const segs = cutOpening(s, stairs);
      for (const sg of segs) guards.push(sg);
    }
  }
  const dkW = 5.5, gap = 0.1875, pitch = dkW + gap;
  const rows = Math.ceil((D + 1) / pitch);
  const deckLen = W + 2;
  const deckPieces: Piece[] = [];
  const segN = Math.ceil((deckLen + 2.5 * spacing + 2) / 240);
  const breaksPerRow: number[][] = [];
  if (segN === 1) {
    for (let r = 0; r < rows; r++) {
      deckPieces.push({ len: deckLen, label: `D${r + 1}`, row: r, x0: -1 });
      breaksPerRow.push([]);
    }
  } else {
    const nearestJoist = (t: number): number => {
      let bestX = joistXs[0], bestD = Math.abs(bestX - t);
      for (let i = 1; i < joistXs.length; i++) {
        const d = Math.abs(joistXs[i] - t);
        if (d < bestD) { bestD = d; bestX = joistXs[i]; }
      }
      return bestX;
    };
    const shifts = [0, -2, 2];
    const patterns: { br: number[]; lens: number[]; x0s: number[] }[] = [];
    for (let m = 0; m < 3; m++) {
      const br: number[] = [];
      const shift = shifts[m] * spacing;
      for (let k = 1; k < segN; k++) br.push(nearestJoist(k * deckLen / segN + shift) + 1);
      let pts = [0, ...br, deckLen];
      if (pts.some((p, i) => i && p - pts[i - 1] > 240)) {
        br.length = 0;
        for (let k = 1; k < segN; k++) br.push(nearestJoist(k * deckLen / segN) + 1);
        pts = [0, ...br, deckLen];
      }
      const lens: number[] = [];
      const x0s: number[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        lens.push(pts[i + 1] - pts[i]);
        x0s.push(pts[i] - 1);
      }
      patterns.push({ br, lens, x0s });
    }
    for (let r = 0; r < rows; r++) {
      const pat = patterns[r % 3];
      for (let i = 0; i < pat.lens.length; i++) {
        deckPieces.push({ len: pat.lens[i], label: `D${r + 1}${String.fromCharCode(97 + i)}`, row: r, x0: pat.x0s[i] });
      }
      breaksPerRow.push(pat.br.slice());
    }
  }
  const jLen = b.pieceLens[b.pieceLens.length - 1];
  const joistPieces: Piece[] = [];
  const multiJoist = b.pieceLens.length > 1;
  for (let i = 0; i < joistXs.length; i++) {
    for (let k = 0; k < b.pieceLens.length; k++) {
      joistPieces.push({ len: b.pieceLens[k], label: `J${i + 1}${multiJoist ? String.fromCharCode(97 + k) : ''}` });
    }
  }
  const pieces = {
    joist: joistPieces,
    rim: [], beam: [], post: [], deck: deckPieces, guard: [], stair: [], ledger: []
  } as Pieces;
  const frontFlush = beams.some((bm) => bm.kind === 'front' && bm.spec.flush);
  for (const [k, L] of (frontFlush ? [] : [['R1', W] as const])) {
    const n = Math.ceil(L / 240);
    for (let i = 0; i < n; i++) pieces.rim.push({ len: L / n, label: n > 1 ? `${k}${String.fromCharCode(97 + i)}` : k });
  }
  const ledgerSize = DEPTH[b.js] < DEPTH['2x8'] ? '2x8' : b.js;
  if (attached) { const n = Math.ceil(W / 240); for (let i = 0; i < n; i++) pieces.ledger.push({ len: W / n, label: n > 1 ? `L1${String.fromCharCode(97 + i)}` : 'L1', ledger: true, size: ledgerSize }); }
  for (const bm of beams) {
    for (let p = 0; p < bm.spec.plies; p++) {
      if (W <= 240) pieces.beam.push({ len: W, label: `${bm.id}-${p + 1}`, size: bm.spec.size });
      else {
        const px = posts.filter(q => q.y === bm.y).map(q => q.x).slice(1, -1);
        let st = 0, k = 0;
        while (W - st > 240) {
          const ok = px.filter(x => x > st + 1 && x - st <= 240);
          if (!ok.length) break;
          const cut = (p % 2 && ok.length > 1 && W - ok[ok.length - 2] <= 240 * 3) ? ok[ok.length - 2] : ok[ok.length - 1];
          pieces.beam.push({ len: cut - st, label: `${bm.id}-${p + 1}${String.fromCharCode(97 + k++)}`, size: bm.spec.size }); st = cut;
        }
        pieces.beam.push({ len: Math.min(240, W - st), label: `${bm.id}-${p + 1}${String.fromCharCode(97 + k)}`, size: bm.spec.size });
      }
    }
  }
  posts.forEach((p, i) => { const bm = beams.find((q) => q.y === p.y)!; pieces.post.push({ len: Math.ceil(p.h + DEPTH[bm.spec.size] + 2), label: `P${i + 1}` }); });
  const gp = { posts: 0, rail: [] as number[], bal: 0 };
  for (const s of guards) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const nb = Math.max(1, Math.ceil(L / 72));
    gp.posts += nb + 1;
    for (let i = 0; i < nb; i++) gp.rail.push(L / nb);
    gp.bal += Math.ceil(L / 5.375);
  }
  const guardPostLen = 36 + DEPTH[b.js] + dk.t;
  for (let i = 0; i < gp.posts; i++) pieces.guard.push({ len: guardPostLen, label: `GP${i + 1}`, kind: '4x4' });
  gp.rail.forEach((L, i) => { pieces.guard.push({ len: L, label: `TR${i + 1}`, kind: '2x4' }, { len: L, label: `BR${i + 1}`, kind: '2x4' }, { len: L, label: `C${i + 1}`, kind: '2x6' }); });
  if (stairs) for (let i = 0; i < stairs.stringers; i++) pieces.stair.push({ len: stairs.stringerLen, label: `S${i + 1}`, kind: '2x12' });

  const cut: Cut = {
    joist: packCuts(pieces.joist.concat(pieces.rim, ledgerSize === b.js ? pieces.ledger : [])),
    ledger: ledgerSize === b.js ? [] : packCuts(pieces.ledger),
    beam: [...new Set(pieces.beam.map((q) => q.size))].flatMap((sz) => packCuts(pieces.beam.filter((q) => q.size === sz)).map((bn) => ({ ...bn, size: sz }))),
    deck: packCuts(pieces.deck),
    post: packCuts(pieces.post.map(p => ({ ...p })).filter(p => p.len <= 240))
  };
  const area = W * D / 144;
  const mats: Mat[] = [];
  const matByItem = new Map<string, Mat>();
  const add = (cat: string, item: string, qty: number, unit: number, note?: string) => {
    if (!(qty > 0)) return;
    const m = matByItem.get(item);
    if (m) { m.qty += qty; m.cost += qty * unit; return; }
    const entry: Mat = { cat, item, qty, unit, cost: qty * unit, note: note || '' };
    matByItem.set(item, entry);
    mats.push(entry);
  };
  const countStocks = (bins: Bin[]): number[] => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < bins.length; i++) {
      const s = bins[i].stock;
      const idx = s === 96 ? 0 : s === 120 ? 1 : s === 144 ? 2 : s === 168 ? 3 : s === 192 ? 4 : 5;
      counts[idx]++;
    }
    return counts;
  };
  const groupStock = (bins: Bin[], size: string, cat: string, note: string) => {
    const counts = countStocks(bins);
    const labelSize = size.replace('x', '×');
    const unitPrice = PRICE[size];
    for (let i = 0; i < STOCK.length; i++) {
      const q = counts[i];
      if (!q) continue;
      const L = STOCK[i];
      add(cat, `${labelSize} × ${L / 12}' PT`, q, unitPrice * L / 12, note);
    }
  };
  groupStock(cut.joist, b.js, 'Framing', ledgerSize === b.js && attached ? 'joists, rim, ledger' : 'joists, rim');
  if (cut.ledger.length) groupStock(cut.ledger, ledgerSize, 'Framing', 'ledger (2×8 minimum)');
  for (const sz of [...new Set(cut.beam.map((q) => q.size))]) groupStock(cut.beam.filter((q) => q.size === sz), sz!, 'Framing', 'beams');
  const postCounts = countStocks(cut.post);
  const postLabelSize = b.post.size.replace('x', '×');
  for (let i = 0; i < STOCK.length; i++) {
    const q = postCounts[i];
    if (!q) continue;
    const L = STOCK[i];
    add('Foundation', `${postLabelSize} × ${L / 12}' PT post`, q, PRICE[b.post.size] * L / 12);
  }
  let bags = 0;
  for (const f of footings) {
    const pad = Math.PI * (f.dia / 2) ** 2 * f.thick;
    const tube = Math.PI * 5 ** 2 * (f.depth - f.thick + g.pierTop);
    f.bags = Math.ceil((pad + tube) / 1728 / 0.45);
    bags += f.bags;
  }
  add('Foundation', 'Concrete mix, 60 lb bag', bags, PRICE.bag);
  add('Foundation', '10" form tube × 4\'', footings.length, PRICE.tube);
  add('Foundation', 'Post base, standoff', posts.length, PRICE.base);
  add('Hardware', `${b.post.size === '6x6' ? '6×6 post-beam cap' : 'Post cap'}`, posts.length, PRICE.cap);
  const nFlush = beams.filter((bm) => bm.spec.flush).length;
  add('Hardware', `Joist hanger, ${b.js.replace('x', '×')}`, (attached ? joistXs.length : 0) + nFlush * joistXs.length, PRICE.hanger);
  add('Hardware', 'Hurricane tie at beam', joistXs.length * (beams.length - nFlush), 1.6);
  if (attached) {
    add('Hardware', '½" × 4" HDG lag screw + washer', Math.ceil(W / ledgerSpacing!) + 1, PRICE.lag);
    add('Hardware', 'Ledger flashing, 20\'', Math.ceil(W / 240), PRICE.flashing);
  }
  const deckCounts = countStocks(cut.deck);
  for (let i = 0; i < STOCK.length; i++) {
    const q = deckCounts[i];
    if (!q) continue;
    const L = STOCK[i];
    add('Decking', `${dk.name}, ${L / 12}'`, q, PRICE[inp.decking] * L / 12);
  }
  add('Decking', 'Deck screws / hidden fasteners, per 100 sf', Math.ceil(area / 100), PRICE.screwsPer100sf);
  if (guards.length) {
    add('Guards', `4×4 × ${Math.ceil(guardPostLen / 12)}' guard post`, gp.posts, PRICE['4x4'] * Math.ceil(guardPostLen / 12));
    add('Guards', 'Guard post anchor kit', gp.posts, PRICE.railAnchor);
    const railFt = gp.rail.reduce((a, c) => a + c, 0) / 12;
    add('Guards', '2×4 rail, per ft', Math.ceil(railFt * 2), PRICE['2x4']);
    add('Guards', '2×6 rail cap, per ft', Math.ceil(railFt), PRICE['2x6']);
    add('Guards', '2×2 × 36" baluster', gp.bal, PRICE['2x2'] * 3);
  }
  if (stairs) {
    { const sl = stockFor(stairs.stringerLen) || Math.ceil(stairs.stringerLen / 24) * 24; add('Stairs', `2×12 × ${sl / 12}' stringer stock`, stairs.stringers, PRICE['2x12'] * sl / 12); }
    add('Stairs', `Treads, ${dk.name}, per ft`, Math.ceil(stairs.treads * 2 * stairs.width / 12), PRICE[inp.decking]);
    add('Stairs', 'Stringer hanger', stairs.stringers, PRICE.stairAngle);
    add('Stairs', 'Concrete landing pad, 36"×' + Math.round(stairs.width) + '"', 1, 85);
  }
  const knee = b.postH > 30;
  if (attached) add('Hardware', 'Lateral load hold-down, 1,500 lb (DTT2Z), with rod', 2, 34);
  if (guards.length) add('Hardware', 'Guard post hold-down, 1,800 lb (DTT2Z)', gp.posts * 2, 14);
  if (knee) add('Framing', '2×6 × 8\' PT knee brace stock', Math.ceil(posts.length / 2), PRICE['2x6'] * 8);
  if (stairs) add('Hardware', 'Stair stringer hanger (LSCZ)', 0, 0);
  const total = mats.reduce((a, m) => a + m.cost, 0);
  const hs = b.js.slice(2);
  const plies = b.plies, post = b.post.size;
  const connectors = ([
    attached && ['H1', 'Joist to ledger', `LUS2${hs}Z face-mount hanger`, '10d HDG / per mfr', joistXs.length],
    beams.length > nFlush && ['H2', 'Joist to beam', 'H2.5AZ hurricane tie', '(5) 8d each side', joistXs.length * (beams.length - nFlush)],
    nFlush && ['H8', 'Joist to flush beam', `LUS2${hs}Z face-mount hanger`, '10d HDG / per mfr', joistXs.length * nFlush],
    ['H3', 'Beam to post', `${post === '6x6' ? (plies === 3 ? 'CCQ46SDSZ' : 'BCS2-3/6Z') : 'BC4Z'} post cap`, 'Per mfr', posts.length],
    ['H4', 'Post to footing', `${post === '6x6' ? 'ABU66Z' : 'ABU44Z'} standoff base`, '½" anchor, 7" embed', posts.length],
    attached && ['H5', 'Lateral load, R507.9.2', 'DTT2Z hold-down + ½" threaded rod', '(8) SDS ¼×1½', 2],
    guards.length && ['H6', 'Guard post, R507.10', 'DTT2Z hold-down to blocking, 2 per post', '(2) ½" thru-bolts', gp.posts],
    stairs && ['H7', 'Stringer to rim', 'LSCZ stair stringer connector', 'Per mfr', stairs.stringers]
  ] as (Connector | false | 0 | null)[]).filter((x): x is Connector => Boolean(x));

  const checks: Check[] = [];
  const chk = (ref: string, what: string, req: string, got: string, ok: boolean) => checks.push({ ref, what, req, got, ok });
  const jChk = b.J + (beams.some((bm) => bm.kind === 'back' && bm.spec.flush) ? g.backGap : 0);
  chk('R507.6', `Joist span, ${b.js} @ ${spacing}" o.c.`, `≤ ${ftin(b.allowJ)}`, ftin(jChk), jChk <= b.allowJ);
  if (b.c) chk('R507.6', 'Joist cantilever', `≤ ${ftin(lerp(JT[sp][b.js].maxCantilever_in_byBackspanFt, b.J / 12)!)}`, ftin(b.c), true);
  chk('R507.7', `Joist spacing for ${dk.name}`, `≤ ${dk.max}" o.c.`, `${spacing}" o.c.`, spacing <= dk.max);
  if (b.nSpan > 1) chk('R507.6', `Joists over ${b.nSpan} spans, each ${ftin(b.J)}`, `≤ ${ftin(b.allowJ)} each`, `${b.nSpan} × ${ftin(b.J)}`, b.J <= b.allowJ);
  for (const bm of beams) {
    const q = bm.spec, nm = { back: 'House-side beam', mid: 'Middle beam', front: 'Outer beam' }[bm.kind] + (q.flush ? ' (flush, joists hung)' : '');
    chk(`R507.5(${{ 40: 1, 50: 2, 60: 3, 70: 4 }[LK]})`, `${nm} ${bm.id}, ${q.plies}-${q.size}, eff. span ${q.Jeff.toFixed(1)}'`, `≤ ${ftin(q.allow)}`, ftin(q.s), q.s <= q.allow);
    chk('R507.4', `${bm.id} posts, 6x6 at ${Math.round(q.tribMax)} sf`, `≤ ${ftin(q.post.allow)}`, ftin(q.postH), q.postH <= q.post.allow);
  }
  chk('R507.5', 'Beam end overhang', `≤ ¼ span`, ftin(b.e), beams.every((bm) => bm.spec.e <= bm.spec.s / 4 + 0.01));
  const fmax = footings.reduce((a, f) => f.trib > a.trib ? f : a);
  chk('R507.3.1', `Footing, ${Math.round(fmax.trib)} sf on ${g.soil} psf soil`, `≥ ${fmax.dia}" round × ${fmax.thick}"`, `${fmax.dia}" × ${fmax.thick}"`, true);
  chk('R403.1.4', 'Footing depth below grade', `≥ 12" and frost line`, `${g.frost}"`, true);
  if (b.nSpan > 1) chk('R507.5', 'Middle beam pairs, one span each', 'single-span joists', `${b.lines.filter((l) => l.kind === 'mid').map((l) => l.ov + '"').filter((v, i, a) => a.indexOf(v) === i).join(', ')} overhang`, true);
  if (attached) chk('R507.9.1.1', 'Ledger size', '≥ 2×8, ≥ joist depth', ledgerSize.replace('x', '×'), DEPTH[ledgerSize] >= DEPTH[b.js] && DEPTH[ledgerSize] >= DEPTH['2x8']);
  if (attached) chk('R507.9.1.3', `Ledger: ½" lags for ${ftin(b.J)} joists`, `≤ ${ledgerSpacing}" o.c.`, `${ledgerSpacing}" o.c., staggered`, true);
  chk('R312.1.1', `Guard (deck ${H}" above grade)`, H > 30 ? 'required, 36" min' : 'not required ≤ 30"', H > 30 ? '36" guard, 2×2 @ 5⅜" o.c.' : 'none', true);
  chk('R312.1.3', 'Guard openings', '< 4" sphere', H > 30 ? '3⅞" clear' : 'n/a', true);
  if (stairs) {
    chk('R311.7.5.1', 'Stair riser', '≤ 7¾"', `${stairs.riser.toFixed(2)}"`, stairs.riser <= 7.75);
    chk('R311.7.5.2', 'Stair tread', '≥ 10"', `${stairs.run}"`, stairs.run >= 10);
    chk('R311.7.8', 'Handrail', stairs.risers >= 4 ? 'required, 34–38"' : 'not required < 4 risers', stairs.risers >= 4 ? '36" graspable' : 'none', true);
  }

  return {
    ok: true, ox: 0, inp, W, D, H, dk, spacing, attached, beams, joistXs, posts, footings, guards, stairs, rows, pitch, breaksPerRow, deckLen,
    ledgerSize: attached ? ledgerSize : null,
    joist: { size: b.js, len: jLen, J: b.J, c: b.c, allow: b.allowJ, nSpan: b.nSpan },
    beam: { plies: b.plies, size: b.bsz, s: b.s, e: b.e, n: b.n, allow: b.allowB, Jeff: b.Jeff },
    post: { size: b.post.size, h: b.postH, allow: b.post.allow }, ledgerSpacing, pieces, cut, mats, total, checks, area, guardReq,
    species: SPECIES[sp], load: LK, connectors, knee, gpPosts: gp.posts, snow: Number(inp.snow) || 40
  };
}

function makeStairs(inp: DeckInput, W: number, D: number, H: number, _dk: unknown): Stairs | null {
  if (!inp.stairs || inp.stairs === 'none') return null;
  const risers = Math.ceil(H / 7.75);
  const riser = H / risers;
  const treads = risers - 1, run = 10.5;
  const width = inp.stairWidth || 48;
  const totalRun = treads * run;
  const stringers = Math.ceil(width / 16) + 1;
  const stringerLen = Math.ceil(Math.hypot(totalRun + run, H) + 6);
  const side = inp.stairs;
  let x0: number;
  if (side === 'front') x0 = Math.min(Math.max(0, (inp.stairPos ?? 0.5) * W - width / 2), W - width);
  else x0 = Math.min(Math.max(0, (inp.stairPos ?? 0.5) * D - width / 2), D - width);
  return { side, x0, width, risers, riser, treads, run, totalRun, stringers, stringerLen, handrail: risers >= 4, fy: D, ex: side === 'left' ? 0 : W };
}
function cutOpening(s: Seg, st: Stairs | null): Seg[] {
  if (!st) return [s];
  let open: ['x' | 'y', number, number] | null = null;
  const [ax, ay] = s.a, [bx, by] = s.b;
  if (st.side === 'front' && ay === by && ay > 0) open = ['x', st.x0, st.x0 + st.width];
  if (st.side === 'left' && ax === 0 && bx === 0) open = ['y', st.x0, st.x0 + st.width];
  if (st.side === 'right' && ax > 0 && ax === bx) open = ['y', st.x0, st.x0 + st.width];
  if (!open) return [s];
  const [ax2, lo, hi] = open;
  const i = ax2 === 'x' ? 0 : 1;
  const mn = Math.min(s.a[i], s.b[i]), mx = Math.max(s.a[i], s.b[i]);
  const mk = (p: number, q: number): Seg => { const a = s.a.slice() as Pt, b = s.b.slice() as Pt; a[i] = p; b[i] = q; return { a, b }; };
  const out: Seg[] = [];
  if (lo - mn > 6) out.push(mk(mn, lo));
  if (mx - hi > 6) out.push(mk(hi, mx));
  return out;
}

