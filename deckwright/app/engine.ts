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
}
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

interface SortedTable<T> { ks: number[]; vals: T[]; step: number; invStep: number }
interface NumericTable { ks: Float64Array; vals: Float64Array; k0: number; kLast: number; step: number; invStep: number; len: number }
const sortedTableCache = new WeakMap<object, SortedTable<unknown>>();
const numericTableCache = new WeakMap<object, NumericTable>();
function sortedTable<T>(tab: Record<string, T>): SortedTable<T> {
  let st = sortedTableCache.get(tab) as SortedTable<T> | undefined;
  if (!st) {
    const ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
    const vals = ks.map((k) => tab[k]);
    let step = 0;
    if (ks.length >= 2) {
      const s = ks[1] - ks[0];
      if (s > 0) {
        let uniform = true;
        for (let i = 2; i < ks.length; i++) {
          if (Math.abs((ks[i] - ks[i - 1]) - s) > 1e-12) { uniform = false; break; }
        }
        if (uniform) step = s;
      }
    }
    st = { ks, vals, step, invStep: step ? 1 / step : 0 };
    sortedTableCache.set(tab, st);
  }
  return st;
}
function numericTable(tab: Table): NumericTable {
  let nt = numericTableCache.get(tab);
  if (!nt) {
    const st = sortedTable(tab);
    const len = st.ks.length;
    const ks = new Float64Array(len);
    const vals = new Float64Array(len);
    for (let i = 0; i < len; i++) {
      ks[i] = st.ks[i];
      const v = st.vals[i];
      vals[i] = v == null ? NaN : v;
    }
    nt = { ks, vals, k0: ks[0], kLast: ks[len - 1], step: st.step, invStep: st.invStep, len };
    numericTableCache.set(tab, nt);
  }
  return nt;
}
function lerpNum(nt: NumericTable, x: number): number {
  const { ks, vals, k0, kLast, step, invStep, len } = nt;
  if (x <= k0) return vals[0];
  if (step) {
    if (x > kLast + 1e-9) return NaN;
    let i = Math.ceil((x - k0 - 1e-9) * invStep);
    if (i < 1) i = 1;
    else if (i >= len) i = len - 1;
    while (i > 1 && x <= ks[i - 1] + 1e-9) i--;
    while (i < len && x > ks[i] + 1e-9) i++;
    if (i >= len) return NaN;
    const a = vals[i - 1], b = vals[i];
    return a + (b - a) * (x - ks[i - 1]) / step;
  }
  for (let i = 1; i < len; i++) {
    if (x <= ks[i] + 1e-9) {
      const a = vals[i - 1], b = vals[i];
      return a + (b - a) * (x - ks[i - 1]) / (ks[i] - ks[i - 1]);
    }
  }
  return NaN;
}
function ceilSorted<T>(st: SortedTable<T>, x: number): T | null {
  const { ks, vals, step, invStep } = st;
  const len = ks.length;
  if (step) {
    if (x <= ks[0] + 1e-9) return vals[0];
    if (x > ks[len - 1] + 1e-9) return null;
    let i = Math.ceil((x - ks[0] - 1e-9) * invStep);
    if (i < 0) i = 0;
    else if (i >= len) i = len - 1;
    while (i > 0 && x <= ks[i - 1] + 1e-9) i--;
    while (i < len && x > ks[i] + 1e-9) i++;
    return i < len ? vals[i] : null;
  }
  for (let i = 0; i < len; i++) if (x <= ks[i] + 1e-9) return vals[i];
  return null;
}
const EF_1_12 = 1 / 12 + 1e-9;
const EF_1_10 = 1 / 10 + 1e-9;
const EF_1_8 = 1 / 8 + 1e-9;
const EF_1_6 = 1 / 6 + 1e-9;
const EF_1_4 = 1 / 4 + 1e-9;
function effFactor(ratio: number): number {
  if (ratio <= 1e-9) return 0.66;
  if (ratio <= EF_1_12) return 0.72;
  if (ratio <= EF_1_10) return 0.8;
  if (ratio <= EF_1_8) return 0.84;
  if (ratio <= EF_1_6) return 0.9;
  if (ratio <= EF_1_4) return 1;
  return NaN;
}
export function stockFor(len: number): number | null {
  return len <= 96 ? 96 : len <= 120 ? 120 : len <= 144 ? 144 : len <= 168 ? 168 : len <= 192 ? 192 : len <= 240 ? 240 : null;
}
const FTIN_CACHE: string[] = Array.from({ length: 601 }, (_, r) => {
  const f = Math.floor(r / 12), i = r % 12;
  return i ? `${f}'-${i}"` : `${f}'-0"`;
});
export const ftin = (inch: number): string => {
  const r = Math.round(inch);
  if (r >= 0 && r < FTIN_CACHE.length) return FTIN_CACHE[r];
  const f = Math.floor(r / 12), i = r % 12;
  return i ? `${f}'-${i}"` : `${f}'-0"`;
};

const SORT_UNIQ = new Float64Array(16);
const SORT_CNT = new Int32Array(16);
const SORT_OFF = new Int32Array(16);
function sortPiecesDesc(pieces: Piece[]): Piece[] {
  const n = pieces.length;
  let u = 0;
  for (let i = 0; i < n; i++) {
    const len = pieces[i].len;
    let idx = -1;
    for (let j = 0; j < u; j++) {
      if (SORT_UNIQ[j] === len) { idx = j; break; }
    }
    if (idx === -1) {
      if (u >= 16) return pieces.slice().sort((a, b) => b.len - a.len);
      let pos = u;
      while (pos > 0 && SORT_UNIQ[pos - 1] < len) {
        SORT_UNIQ[pos] = SORT_UNIQ[pos - 1];
        SORT_CNT[pos] = SORT_CNT[pos - 1];
        pos--;
      }
      SORT_UNIQ[pos] = len;
      SORT_CNT[pos] = 1;
      u++;
    } else {
      SORT_CNT[idx]++;
    }
  }
  const out: Piece[] = new Array(n);
  if (u === 2) {
    const u0 = SORT_UNIQ[0];
    let o0 = 0, o1 = SORT_CNT[0];
    for (let i = 0; i < n; i++) {
      const p = pieces[i];
      out[p.len === u0 ? o0++ : o1++] = p;
    }
    return out;
  }
  if (u === 3) {
    const u0 = SORT_UNIQ[0], u1 = SORT_UNIQ[1];
    let o0 = 0, o1 = SORT_CNT[0], o2 = o1 + SORT_CNT[1];
    for (let i = 0; i < n; i++) {
      const p = pieces[i];
      const len = p.len;
      out[len === u0 ? o0++ : len === u1 ? o1++ : o2++] = p;
    }
    return out;
  }
  let off = 0;
  for (let j = 0; j < u; j++) {
    SORT_OFF[j] = off;
    off += SORT_CNT[j];
  }
  for (let i = 0; i < n; i++) {
    const p = pieces[i];
    const len = p.len;
    for (let j = 0; j < u; j++) {
      if (SORT_UNIQ[j] === len) {
        out[SORT_OFF[j]++] = p;
        break;
      }
    }
  }
  return out;
}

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
  const ps = sorted ? pieces : (n > 12 ? sortPiecesDesc(pieces) : pieces.slice().sort((a, b) => b.len - a.len));
  const minLen = ps[ps.length - 1].len;
  const bins: Bin[] = [];
  const openBins: Bin[] = [];
  let maxOpenRem = -1;
  let openUniformUsed = -2;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const plen = p.len;
    let best: Bin | null = null;
    let bestOpenIdx = -1;
    if (plen * 2 + kerf <= 240 && plen <= maxOpenRem) {
      const maxUsed = 240 - kerf - plen;
      if (openUniformUsed >= 0 && kerf > 0) {
        if (openUniformUsed <= maxUsed) {
          bestOpenIdx = openBins.length - 1;
          best = openBins[bestOpenIdx];
        }
      } else {
        let bestRem = Infinity;
        for (let j = 0; j < openBins.length; j++) {
          const b = openBins[j];
          if (b.used <= maxUsed) {
            const rem = 240 - b.used - kerf;
            if (!best || rem < bestRem) {
              best = b;
              bestOpenIdx = j;
              bestRem = 240 - b.used;
            }
          }
        }
      }
    }
    if (!best) {
      if (!(plen <= 240)) throw new Error('piece too long: ' + p.label);
      const nb: Bin = { stock: 240, used: plen, cuts: [p] };
      bins.push(nb);
      const rem = 240 - plen - kerf;
      if (rem >= minLen) {
        if (openBins.length === 0) openUniformUsed = plen;
        else if (openUniformUsed !== plen) openUniformUsed = -1;
        openBins.push(nb);
        if (rem > maxOpenRem) maxOpenRem = rem;
      }
    } else {
      const oldRem = 240 - best.used - kerf;
      best.used += kerf + plen;
      best.cuts.push(p);
      const newRem = 240 - best.used - kerf;
      if (newRem < minLen) {
        if (bestOpenIdx === openBins.length - 1) openBins.pop();
        else openBins.splice(bestOpenIdx, 1);
        if (openBins.length === 0) openUniformUsed = -2;
      } else {
        if (openBins.length === 1) openUniformUsed = best.used;
        else if (openUniformUsed !== best.used) openUniformUsed = -1;
      }
      if (oldRem === maxOpenRem) {
        if (openBins.length === 0) {
          maxOpenRem = -1;
        } else if (openUniformUsed >= 0) {
          maxOpenRem = 240 - openUniformUsed - kerf;
        } else {
          maxOpenRem = -1;
          for (let j = 0; j < openBins.length; j++) {
            const r = 240 - openBins[j].used - kerf;
            if (r > maxOpenRem) maxOpenRem = r;
          }
        }
      }
    }
  }
  for (let i = 0; i < bins.length; i++) bins[i].stock = stockFor(bins[i].used)!;
  return bins;
}

const BEAM_KS = new Float64Array([6, 8, 10, 12, 14, 16, 18]);
interface BeamEntry { bs: string; plies: number; size: Lumber; depth: number; price: number; vals: Float64Array }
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
      const nt = numericTable(BT[sp][bs]);
      if (nt.k0 !== 6 || nt.step !== 2 || nt.len !== BEAM_KS.length) throw new Error(`unexpected beam span keys for ${LK}/${sp}/${bs}`);
      entries.push({ bs, plies, size: bsz, depth: DEPTH[bsz], price: PRICE[bsz], vals: nt.vals });
    }
    out[sp] = entries;
  }
  return out;
}
const LOAD_KEYS: LoadKey[] = ['40', '50', '60', '70'];
const BEAM_ENTRIES: Record<LoadKey, Record<string, BeamEntry[]>> = {
  '40': buildBeamEntries('40'),
  '50': buildBeamEntries('50'),
  '60': buildBeamEntries('60'),
  '70': buildBeamEntries('70'),
};
const POST_TABLES = {} as Record<LoadKey, Record<string, NumericTable>>;
const FOOTING_TABLES = {} as Record<LoadKey, Record<string, SortedTable<FootingRow>>>;
const CANT_TABLES = {} as Record<LoadKey, Record<string, Record<Lumber, NumericTable>>>;
const LEDGER_TABLES = {} as Record<LoadKey, SortedTable<number | null>>;
const LEDGER_KEY = 'lag_0.5in_max0.5inSheathing';
for (const LK of LOAD_KEYS) {
  POST_TABLES[LK] = {};
  for (const sp of Object.keys(IRC.postHeights.byLoad[LK])) {
    POST_TABLES[LK][sp] = numericTable(IRC.postHeights.byLoad[LK][sp]['6x6']);
  }
  FOOTING_TABLES[LK] = {};
  for (const soil of Object.keys(IRC.footings.data[LK])) {
    FOOTING_TABLES[LK][soil] = sortedTable(IRC.footings.data[LK][soil]);
  }
  CANT_TABLES[LK] = {};
  for (const sp of Object.keys(IRC.joistSpans.byLoad[LK])) {
    CANT_TABLES[LK][sp] = {} as Record<Lumber, NumericTable>;
    for (const js of SIZES) {
      CANT_TABLES[LK][sp][js] = numericTable(IRC.joistSpans.byLoad[LK][sp][js].maxCantilever_in_byBackspanFt);
    }
  }
  LEDGER_TABLES[LK] = sortedTable(IRC.ledger.data[LK][LEDGER_KEY]);
}

interface PreparedBeamEntry {
  entry: BeamEntry;
  order: number;
  flush: boolean;
  postH: number;
  lumberCost: number;
  postUnit: number;
  flushCost: number;
  min2Cost: number;
}

function insertPreparedByMinCost(arr: PreparedBeamEntry[], item: PreparedBeamEntry): void {
  let i = arr.length;
  arr.push(item);
  while (i > 0) {
    const prev = arr[i - 1];
    if (prev.min2Cost < item.min2Cost || (prev.min2Cost === item.min2Cost && prev.order < item.order)) break;
    arr[i] = prev;
    i--;
  }
  arr[i] = item;
}

function designRect(inp: DeckInput): Zone | Refusal {
  const sp = inp.species;
  const snow = Number(inp.snow) || 40;
  const LK0: LoadKey | null = snow <= 40 ? '40' : snow <= 50 ? '50' : snow <= 60 ? '60' : snow <= 70 ? '70' : null;
  if (!LK0) return { ok: false, reason: 'Ground snow load over 70 psf is outside the prescriptive deck tables. This deck needs an engineer.' };
  const LK: LoadKey = LK0;
  const JT = IRC.joistSpans.byLoad[LK];
  const beamEntries = BEAM_ENTRIES[LK][sp];
  const postTable = POST_TABLES[LK][sp];
  const W = inp.width * 12, D = inp.depth * 12, H = inp.height;
  const dk = DECKING[inp.decking];
  const spacing = Math.min(dk.max, inp.spacing || 16);
  const attached = inp.attach === 'ledger';
  const backGap = attached ? 1.5 : 6;
  const sv = Number(inp.soil) || 2000;
  if (sv < 1500) return { ok: false, reason: 'Soil bearing under 1,500 psf is outside the prescriptive footing tables. This site needs a soils report and an engineer.' };
  const soil = sv >= 3000 ? '3000' : sv >= 2000 ? '2000' : '1500';
  const footingSorted = FOOTING_TABLES[LK][soil];
  const cantByJs = CANT_TABLES[LK][sp];
  const pierTop = 2;
  const frost = Math.max(12, inp.frost || 12);
  let best: Cand | null = null;
  let bestCost = Infinity;
  let bestKey = 1e9;
  const ftCost = PRICE.digPerFooting + 8 * PRICE.bag + PRICE.base + PRICE.cap;
  const hangerCost = W / 16 * PRICE.hanger;
  const flushBasePostH = H - dk.t - pierTop;
  const lumberCosts = new Array<number>(beamEntries.length);
  for (let ei = 0; ei < beamEntries.length; ei++) {
    const entry = beamEntries[ei];
    lumberCosts[ei] = entry.plies * W / 12 * entry.price * 1.1;
  }

  function pickBeamPrepared(Jeff: number, tribDepth: number, prepared: PreparedBeamEntry[], costLimit: number): BeamSpec | null {
    const jeffFt = Math.max(6, Jeff / 12);
    if (jeffFt > 18 + 1e-9) return null;
    let bi = 0;
    let bDx = 0;
    if (jeffFt > 6) {
      bi = Math.ceil((jeffFt - 6 - 1e-9) * 0.5);
      if (bi < 1) bi = 1;
      else if (bi > 6) bi = 6;
      while (bi > 1 && jeffFt <= BEAM_KS[bi - 1] + 1e-9) bi--;
      while (bi < 7 && jeffFt > BEAM_KS[bi] + 1e-9) bi++;
      if (bi >= 7) return null;
      bDx = (jeffFt - BEAM_KS[bi - 1]) * 0.5;
    }
    let localBestCost = costLimit;
    let bestOrder = 1e9;
    let bestPrepared: PreparedBeamEntry | null = null;
    let bestAllowB = 0, bestN = 0, bestE = 0, bestS = 0, bestAllowP = 0, bestTribEnd = 0, bestTribMid = 0, bestTribMax = 0;
    for (let ei = 0; ei < prepared.length; ei++) {
      const p = prepared[ei];
      if (p.min2Cost > localBestCost || (p.min2Cost === localBestCost && p.order >= bestOrder)) break;
      const vals = p.entry.vals;
      const allowB = bi === 0 ? vals[0] : vals[bi - 1] + (vals[bi] - vals[bi - 1]) * bDx;
      if (!(allowB > 0)) continue;
      const allowB1 = allowB + 1e-6;
      let n = Math.ceil((allowB1 <= 96 ? W / allowB1 + 0.5 : (W - 48) / allowB1 + 1) - 1e-12);
      if (n < 2) n = 2;
      if (n > 12) continue;
      const minCost = p.lumberCost + n * p.postUnit + p.flushCost;
      if (minCost > localBestCost || (minCost === localBestCost && p.order >= bestOrder)) continue;
      for (; n <= 12; n++) {
        let s2 = W / (n - 0.5), e = s2 / 4;
        if (e > 24) { e = 24; s2 = (W - 48) / (n - 1); }
        if (s2 > allowB1) continue;
        const tribEnd = (s2 / 2 + e) * tribDepth / 144, tribMid = s2 * tribDepth / 144;
        const tribMax = n > 2 && tribMid > tribEnd ? tribMid : tribEnd;
        if (tribMax > 160) break;
        const cost = p.lumberCost + n * p.postUnit + p.flushCost;
        if (cost > localBestCost || (cost === localBestCost && p.order >= bestOrder)) break;
        const allowP = lerpNum(postTable, tribMax);
        if (!(allowP > 0) || p.postH > allowP) break;
        localBestCost = cost;
        bestOrder = p.order;
        bestPrepared = p;
        bestAllowB = allowB;
        bestN = n;
        bestE = e;
        bestS = s2;
        bestAllowP = allowP;
        bestTribEnd = tribEnd;
        bestTribMid = tribMid;
        bestTribMax = tribMax;
        break;
      }
    }
    if (!bestPrepared) return null;
    const fdia = ceilSorted(footingSorted, bestTribMax)!.roundDiameter_in;
    const entry = bestPrepared.entry;
    return {
      flush: bestPrepared.flush, fdia, bs: entry.bs, plies: entry.plies, size: entry.size,
      allow: bestAllowB, Jeff: Jeff / 12, n: bestN, e: bestE, s: bestS, postH: bestPrepared.postH,
      post: { size: '6x6', allow: bestAllowP }, tribEnd: bestTribEnd, tribMid: bestTribMid, tribMax: bestTribMax, cost: localBestCost
    };
  }

  const spacings = spacing === 12 ? [12] : [12, spacing];
  const njs = spacings.length === 1 ? [Math.ceil(W / 12) + 1] : [Math.ceil(W / 12) + 1, Math.ceil(W / spacing) + 1];
  const l0Single = D - backGap + (attached ? 0 : 6);
  const s0Single = stockFor(l0Single);
  const pieceLensSingle = [l0Single];

  interface JoistPrep {
    jsi: number;
    js: Lumber;
    prepNoFlush: PreparedBeamEntry[];
    prepFlushUse: PreparedBeamEntry[];
    minNoFlushCost: number;
    minFlushCost: number;
    allowJ0: number;
    allowJ1: number;
    maxAllowJ: number;
    cantTable: NumericTable;
    jsPrice: number;
  }
  const joistPreps: JoistPrep[] = [];
  for (let jsi = 0; jsi < SIZES.length; jsi++) {
    const js = SIZES[jsi];
    const jsDepth = DEPTH[js];
    const basePostH = H - dk.t - jsDepth - pierTop;
    const prepNoFlush: PreparedBeamEntry[] = [];
    let prepFlush: PreparedBeamEntry[] | null = null;
    for (let ei = 0; ei < beamEntries.length; ei++) {
      const entry = beamEntries[ei];
      const lumberCost = lumberCosts[ei];
      const postH = basePostH - entry.depth;
      if (postH >= 6) {
        const postUnit = ftCost + Math.max(postH, 12) / 12 * PRICE['6x6'];
        const min2Cost = lumberCost + 2 * postUnit;
        const item: PreparedBeamEntry = { entry, order: ei, flush: false, postH, lumberCost, postUnit, flushCost: 0, min2Cost };
        insertPreparedByMinCost(prepNoFlush, item);
        if (prepFlush) insertPreparedByMinCost(prepFlush, item);
      } else if (entry.depth >= jsDepth) {
        const fPostH = flushBasePostH - entry.depth;
        if (fPostH >= 6) {
          if (!prepFlush) prepFlush = prepNoFlush.slice();
          const postUnit = ftCost + Math.max(fPostH, 12) / 12 * PRICE['6x6'];
          const min2Cost = lumberCost + 2 * postUnit + hangerCost;
          insertPreparedByMinCost(prepFlush, { entry, order: ei, flush: true, postH: fPostH, lumberCost, postUnit, flushCost: hangerCost, min2Cost });
        }
      }
    }
    const prepFlushUse = prepFlush ?? prepNoFlush;
    if (prepFlushUse.length === 0) continue;
    const jRow = JT[sp][js];
    const allowJ0 = jRow.span_in[String(spacings[0])];
    const allowJ1 = spacings.length > 1 ? jRow.span_in[String(spacings[1])] : 0;
    joistPreps.push({
      jsi,
      js,
      prepNoFlush,
      prepFlushUse,
      minNoFlushCost: prepNoFlush.length > 0 ? prepNoFlush[0].min2Cost : Infinity,
      minFlushCost: prepFlushUse[0].min2Cost,
      allowJ0,
      allowJ1,
      maxAllowJ: spacings.length === 1 || allowJ0 >= allowJ1 ? allowJ0 : allowJ1,
      cantTable: cantByJs[js],
      jsPrice: PRICE[js],
    });
  }

  for (let nSpan = 1; nSpan <= 3; nSpan++) {
    if (nSpan === 1 && !s0Single) continue;
    const midPenalty = (nSpan - 1) * 60;
    for (let pi = 0; pi < joistPreps.length; pi++) {
      const jp = joistPreps[pi];
      const { jsi, js, prepNoFlush, prepFlushUse, minNoFlushCost, minFlushCost, allowJ0, allowJ1, maxAllowJ, cantTable, jsPrice } = jp;
      if (nSpan > 1 && prepNoFlush.length === 0) continue;
      const minMidCost = nSpan > 1 ? (nSpan - 1) * 2 * minNoFlushCost : 0;
      for (let c = 0; c <= 48; c += 6) {
        if (c > 0 && prepNoFlush.length === 0) continue;
        const tot = D - backGap - c;
        const Jn = tot / nSpan;
        if (Jn < 36 || Jn > maxAllowJ) continue;
        let stockSum = 0;
        let lFirst = 0, lMid = 0, lLast = 0;
        if (nSpan === 1) {
          stockSum = s0Single!;
        } else {
          lFirst = Jn - 0.25 + (attached ? 0 : 6);
          lMid = Jn - 0.25;
          lLast = Jn - 0.25 + c;
          const sFirst = stockFor(lFirst);
          const sMid = nSpan > 2 ? stockFor(lMid) : 0;
          const sLast = stockFor(lLast);
          if (!sFirst || !sLast || (nSpan > 2 && !sMid)) continue;
          stockSum = sFirst + (nSpan > 2 ? sMid! : 0) + sLast;
        }
        if (c > 0) {
          const mc = lerpNum(cantTable, Jn / 12);
          if (!(c <= mc)) continue;
        }
        const f = effFactor(c / Jn);
        if (!(f > 0)) continue;
        let fb = 0;
        if (!attached) {
          fb = effFactor(backGap / Jn);
          if (!(fb > 0)) continue;
        }
        const minFrontCost = c === 0 ? minFlushCost : minNoFlushCost;
        let anyAlive = false;
        let maxRemAfterJ = -Infinity;
        for (let si = 0; si < spacings.length; si++) {
          const allowJ = si === 0 ? allowJ0 : allowJ1;
          if (Jn <= allowJ) {
            const jCost = njs[si] * stockSum / 12 * jsPrice + midPenalty;
            const minBackCost = attached ? 0 : ((nSpan === 1 && Jn + backGap <= allowJ) ? minFlushCost : minNoFlushCost);
            if (!isFinite(minBackCost)) continue;
            if (bestCost === Infinity) {
              anyAlive = true;
              maxRemAfterJ = Infinity;
            } else if (jCost + minMidCost + minFrontCost + minBackCost < bestCost + 1e-9) {
              anyAlive = true;
              const rem = bestCost - jCost - minBackCost;
              if (rem > maxRemAfterJ) maxRemAfterJ = rem;
            }
          }
        }
        if (!anyAlive) continue;
        let mid: { ov: number; Jeff: number; trib: number; spec: BeamSpec } | null = null;
        if (nSpan > 1) {
          const midLimit = isFinite(maxRemAfterJ) ? (maxRemAfterJ - minFrontCost) / (2 * (nSpan - 1)) + 1e-9 : Infinity;
          if (midLimit <= minNoFlushCost - 1e-9) continue;
          for (let ov = 6; ov <= 24; ov += 6) {
            const mc = lerpNum(cantTable, Math.max(4, (Jn - ov) / 12));
            const fm = effFactor(ov / Jn);
            if (!(ov <= mc) || !(fm > 0)) break;
            const Jeff = Jn * fm, trib = Jn / 2 + ov;
            const sA = pickBeamPrepared(Jeff, trib, prepNoFlush, midLimit);
            if (!sA) break;
            if (sA.fdia + 3 > 2 * ov) continue;
            mid = { ov, Jeff, trib, spec: sA };
            break;
          }
          if (!mid) continue;
        }
        const midCost = mid ? (nSpan - 1) * 2 * mid.spec.cost : 0;
        const frontLimit = isFinite(maxRemAfterJ) ? maxRemAfterJ - midCost + 1e-9 : Infinity;
        if (frontLimit <= minFrontCost - 1e-9) continue;
        const frontSpec = pickBeamPrepared(Jn * f, Jn / 2 + c, c === 0 ? prepFlushUse : prepNoFlush, frontLimit);
        if (!frontSpec) continue;
        let backSpecNoFlush: BeamSpec | null | undefined;
        let backSpecFlush: BeamSpec | null | undefined;
        let maxBackRem = -Infinity;
        if (!attached) {
          if (bestCost === Infinity) {
            maxBackRem = Infinity;
          } else {
            for (let si = 0; si < spacings.length; si++) {
              const allowJ = si === 0 ? allowJ0 : allowJ1;
              if (Jn > allowJ) continue;
              const jCost = njs[si] * stockSum / 12 * jsPrice + midPenalty;
              const rem = bestCost - midCost - frontSpec.cost - jCost;
              if (rem > maxBackRem) maxBackRem = rem;
            }
            if (maxBackRem < 0) continue;
          }
        }
        const backLimit = isFinite(maxBackRem) ? maxBackRem + 1e-9 : Infinity;
        const cKeyBase = (jsi << 8) | (nSpan << 4) | (c / 6);
        for (let si = spacings.length - 1; si >= 0; si--) {
          const allowJ = si === 0 ? allowJ0 : allowJ1;
          if (Jn > allowJ) continue;
          const jCost = njs[si] * stockSum / 12 * jsPrice + midPenalty;
          const candKey = (si << 12) | cKeyBase;
          const baseCost = midCost + frontSpec.cost + jCost;
          if (best && (baseCost > bestCost || (baseCost === bestCost && candKey >= bestKey))) continue;
          let backSpec: BeamSpec | null = null;
          if (!attached) {
            const canFlush = nSpan === 1 && Jn + backGap <= allowJ;
            if (canFlush) {
              if (backSpecFlush === undefined) backSpecFlush = pickBeamPrepared(Jn * fb, Jn / 2 + backGap, prepFlushUse, backLimit);
              backSpec = backSpecFlush;
            } else {
              if (backSpecNoFlush === undefined) backSpecNoFlush = pickBeamPrepared(Jn * fb, Jn / 2 + backGap, prepNoFlush, backLimit);
              backSpec = backSpecNoFlush;
            }
            if (!backSpec) continue;
          }
          let cost = backSpec ? backSpec.cost : 0;
          if (mid) for (let i = 1; i < nSpan; i++) cost += 2 * mid.spec.cost;
          cost += frontSpec.cost;
          cost += jCost;
          if (best && (cost > bestCost || (cost === bestCost && candKey >= bestKey))) continue;
          const lines: (Line & { spec: BeamSpec })[] = [];
          if (backSpec) {
            lines.push({ y: backSpec.flush ? backSpec.plies * 0.75 : backGap, Jeff: Jn * fb, trib: Jn / 2 + backGap, kind: 'back', spec: backSpec });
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
          const pieceLens = nSpan === 1 ? pieceLensSingle : nSpan === 2 ? [lFirst, lLast] : [lFirst, lMid, lLast];
          best = { spc: spacings[si], js, c, J: Jn, nSpan, allowJ, f, lines, pieceLens, cost };
          bestCost = cost;
          bestKey = candKey;
        }
      }
    }
  }
  if (!best && H < 30) return { ok: false, reason: `At ${H}" high there is no room for a beam under the joists, and a deck this deep needs one. Try 30" or higher, or a shallower deck.` };
  if (!best) return { ok: false, reason: 'No prescriptive design fits this size, height and load. Try a lower deck, a lighter load or southern pine.' };
  const b0 = best.lines[0];
  if (b0.kind === 'back' && b0.spec.flush) best.pieceLens = best.pieceLens.map((l, i) => i === 0 ? l - 6 + b0.spec.plies * 1.5 : l);
  const fl = best.lines[best.lines.length - 1].spec;
  return build(best, fl, inp, W, D, H, dk, best.spc, attached, soil, pierTop, frost, backGap, sp, LK, footingSorted, cantByJs[best.js]);
}

export function design(inp: DeckInput): Result {
  if (inp.shape !== 'L') {
    const r = designRect(inp);
    if (!r.ok) return r;
    const d = r as Design;
    d.zones = [r];
    for (let i = 0; i < d.beams.length; i++) {
      d.beams[i].x0 = 0;
      d.beams[i].x1 = d.W;
    }
    return d;
  }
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

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const BEAM_KIND_NAME: Record<Line['kind'], string> = { back: 'House-side beam', mid: 'Middle beam', front: 'Outer beam' };
const LOAD_TABLE_NUM: Record<LoadKey, number> = { '40': 1, '50': 2, '60': 3, '70': 4 };
const X_LABEL: Record<string, string> = { '2x4': '2×4', '2x6': '2×6', '2x8': '2×8', '2x10': '2×10', '2x12': '2×12', '4x4': '4×4', '6x6': '6×6' };
const STOCK_PT_LABELS: Record<string, string[]> = {};
const STOCK_POST_LABELS: Record<string, string[]> = {};
for (const sz of ['2x4', '2x6', '2x8', '2x10', '2x12', '4x4', '6x6']) {
  const lx = X_LABEL[sz];
  STOCK_PT_LABELS[sz] = STOCK.map((L) => `${lx} × ${L / 12}' PT`);
  STOCK_POST_LABELS[sz] = STOCK.map((L) => `${lx} × ${L / 12}' PT post`);
}
const STOCK_DECK_LABELS: Record<Decking, string[]> = {
  wood54: STOCK.map((L) => `${DECKING.wood54.name}, ${L / 12}'`),
  wood2x: STOCK.map((L) => `${DECKING.wood2x.name}, ${L / 12}'`),
  composite: STOCK.map((L) => `${DECKING.composite.name}, ${L / 12}'`),
};
const LABEL_CAP = 128;
const B_LABELS: string[] = Array.from({ length: 16 }, (_, i) => `B${i + 1}`);
const F_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `F${i + 1}`);
const P_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `P${i + 1}`);
const D_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `D${i + 1}`);
const D_SEG_LABELS: string[][] = Array.from({ length: LABEL_CAP }, (_, r) => LETTERS.map((l) => `D${r + 1}${l}`));
const J_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `J${i + 1}`);
const J_SEG_LABELS: string[][] = Array.from({ length: LABEL_CAP }, (_, i) => LETTERS.slice(0, 4).map((l) => `J${i + 1}${l}`));
const GP_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `GP${i + 1}`);
const TR_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `TR${i + 1}`);
const BR_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `BR${i + 1}`);
const C_LABELS: string[] = Array.from({ length: LABEL_CAP }, (_, i) => `C${i + 1}`);

const STOCK_COUNTS = new Int32Array(6);
function countStocks(bins: Bin[]): Int32Array {
  STOCK_COUNTS[0] = 0; STOCK_COUNTS[1] = 0; STOCK_COUNTS[2] = 0;
  STOCK_COUNTS[3] = 0; STOCK_COUNTS[4] = 0; STOCK_COUNTS[5] = 0;
  for (let i = 0; i < bins.length; i++) {
    const s = bins[i].stock;
    const idx = s === 96 ? 0 : s === 120 ? 1 : s === 144 ? 2 : s === 168 ? 3 : s === 192 ? 4 : 5;
    STOCK_COUNTS[idx]++;
  }
  return STOCK_COUNTS;
}

function addMatNew(mats: Mat[], cat: string, item: string, qty: number, unit: number, note = ''): void {
  if (!(qty > 0)) return;
  mats.push({ cat, item, qty, unit, cost: qty * unit, note });
}

function addMatMerge(mats: Mat[], cat: string, item: string, qty: number, unit: number, note = ''): void {
  if (!(qty > 0)) return;
  for (let i = 0; i < mats.length; i++) {
    if (mats[i].item === item) {
      mats[i].qty += qty;
      mats[i].cost += qty * unit;
      return;
    }
  }
  mats.push({ cat, item, qty, unit, cost: qty * unit, note });
}

function groupStockMats(mats: Mat[], bins: Bin[], size: string, cat: string, note: string, merge: boolean): void {
  const counts = countStocks(bins);
  const labels = STOCK_PT_LABELS[size];
  const unitPrice = PRICE[size];
  for (let i = 0; i < STOCK.length; i++) {
    const q = counts[i];
    if (!q) continue;
    const L = STOCK[i];
    const item = labels ? labels[i] : `${size.replace('x', '×')} × ${L / 12}' PT`;
    if (merge) addMatMerge(mats, cat, item, q, unitPrice * L / 12, note);
    else addMatNew(mats, cat, item, q, unitPrice * L / 12, note);
  }
}

function addCheck(checks: Check[], ref: string, what: string, req: string, got: string, ok: boolean): void {
  checks.push({ ref, what, req, got, ok });
}

function build(
  b: Cand,
  fl: BeamSpec,
  inp: DeckInput,
  W: number,
  D: number,
  H: number,
  dk: typeof DECKING[Decking],
  spacing: number,
  attached: boolean,
  soil: string,
  pierTop: number,
  frost: number,
  backGap: number,
  sp: string,
  LK: LoadKey,
  footingSorted: SortedTable<FootingRow>,
  cantTable: NumericTable,
): Zone {
  const beams: Beam[] = new Array(b.lines.length);
  for (let i = 0; i < b.lines.length; i++) {
    const ln = b.lines[i];
    beams[i] = { y: ln.y, id: i < B_LABELS.length ? B_LABELS[i] : `B${i + 1}`, kind: ln.kind, spec: ln.spec, trib: ln.trib, pair: ln.pair, ov: ln.ov };
  }
  const joistXs: number[] = [];
  for (let x = 0.75; x < W - 0.75 - 0.01; x += spacing) joistXs.push(x);
  joistXs.push(W - 0.75);
  const posts: Post[] = [];
  const footings: Footing[] = [];
  const postPieces: Piece[] = [];
  let fmax: Footing | null = null;
  let bags = 0;
  for (let bi = 0; bi < beams.length; bi++) {
    const bm = beams[bi];
    const sp2 = bm.spec;
    const fkEnd = ceilSorted(footingSorted, sp2.tribEnd)!;
    const fkMid = sp2.n > 2 ? ceilSorted(footingSorted, sp2.tribMid)! : fkEnd;
    const bagsEnd = Math.ceil((Math.PI * (fkEnd.roundDiameter_in / 2) ** 2 * fkEnd.thickness_in + Math.PI * 25 * (frost - fkEnd.thickness_in + pierTop)) / 1728 / 0.45);
    const bagsMid = fkMid === fkEnd ? bagsEnd : Math.ceil((Math.PI * (fkMid.roundDiameter_in / 2) ** 2 * fkMid.thickness_in + Math.PI * 25 * (frost - fkMid.thickness_in + pierTop)) / 1728 / 0.45);
    const postLen = Math.ceil(sp2.postH + DEPTH[sp2.size] + 2);
    for (let i = 0; i < sp2.n; i++) {
      const x = sp2.e + i * sp2.s;
      const isEnd = i === 0 || i === sp2.n - 1;
      const tribUse = isEnd ? sp2.tribEnd : sp2.tribMid;
      const fk = isEnd ? fkEnd : fkMid;
      const fBags = isEnd ? bagsEnd : bagsMid;
      const fIdx = footings.length;
      const id = fIdx < LABEL_CAP ? F_LABELS[fIdx] : `F${fIdx + 1}`;
      const f: Footing = { id, x, y: bm.y, trib: tribUse, dia: fk.roundDiameter_in, sq: fk.squareSide_in, thick: fk.thickness_in, depth: frost, bags: fBags };
      footings.push(f);
      bags += fBags;
      if (!fmax || f.trib > fmax.trib) fmax = f;
      posts.push({ x, y: bm.y, size: sp2.post.size, h: sp2.postH, fid: id });
      postPieces.push({ len: postLen, label: fIdx < LABEL_CAP ? P_LABELS[fIdx] : `P${fIdx + 1}` });
    }
  }
  const ledgerSpacing = attached ? ceilSorted(LEDGER_TABLES[LK], b.J / 12) : null;

  const guardReq = H > 30;
  const stairs = makeStairs(inp, W, D, H, dk);
  const guards: Seg[] = [];
  if (guardReq) {
    const ng = inp.noGuard || {};
    const sides: Seg[] = [];
    if (!ng.left) sides.push({ a: [0, 0], b: [0, D] });
    sides.push({ a: [0, D], b: [W, D] });
    if (!ng.right) sides.push({ a: [W, D], b: [W, 0] });
    if (!attached) sides.push({ a: [W, 0], b: [0, 0] });
    for (let i = 0; i < sides.length; i++) {
      const segs = cutOpening(sides[i], stairs);
      for (let j = 0; j < segs.length; j++) guards.push(segs[j]);
    }
  }
  const dkW = 5.5, gap = 0.1875, pitch = dkW + gap;
  const rows = Math.ceil((D + 1) / pitch);
  const deckLen = W + 2;
  const segN = Math.ceil((deckLen + 2.5 * spacing + 2) / 240);
  const breaksPerRow: number[][] = new Array(rows);
  let deckPieces: Piece[];
  if (segN === 1) {
    deckPieces = new Array(rows);
    for (let r = 0; r < rows; r++) {
      deckPieces[r] = { len: deckLen, label: r < LABEL_CAP ? D_LABELS[r] : `D${r + 1}`, row: r, x0: -1 };
      breaksPerRow[r] = [];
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
    deckPieces = new Array(rows * segN);
    let dpi = 0;
    for (let r = 0; r < rows; r++) {
      const pat = patterns[r % 3];
      const segLabels = r < LABEL_CAP ? D_SEG_LABELS[r] : null;
      const plen = pat.lens.length;
      for (let i = 0; i < plen; i++) {
        const label = segLabels && i < LETTERS.length
          ? segLabels[i]
          : `D${r + 1}${LETTERS[i] ?? String.fromCharCode(97 + i)}`;
        deckPieces[dpi++] = { len: pat.lens[i], label, row: r, x0: pat.x0s[i] };
      }
      breaksPerRow[r] = pat.br.slice();
    }
    if (dpi !== deckPieces.length) deckPieces.length = dpi;
  }
  const jLen = b.pieceLens[b.pieceLens.length - 1];
  const jpCount = b.pieceLens.length;
  const joistPieces: Piece[] = new Array(joistXs.length * jpCount);
  const multiJoist = jpCount > 1;
  let jpi = 0;
  for (let i = 0; i < joistXs.length; i++) {
    if (!multiJoist) {
      joistPieces[jpi++] = { len: b.pieceLens[0], label: i < LABEL_CAP ? J_LABELS[i] : `J${i + 1}` };
    } else {
      const jSeg = i < LABEL_CAP ? J_SEG_LABELS[i] : null;
      for (let k = 0; k < jpCount; k++) {
        joistPieces[jpi++] = { len: b.pieceLens[k], label: jSeg && k < 4 ? jSeg[k] : `J${i + 1}${LETTERS[k]}` };
      }
    }
  }
  const pieces = {
    joist: joistPieces,
    rim: [], beam: [], post: postPieces, deck: deckPieces, guard: [], stair: [], ledger: []
  } as Pieces;
  let frontFlush = false;
  let backFlush = false;
  let nFlush = 0;
  for (let bi = 0; bi < beams.length; bi++) {
    const bm = beams[bi];
    if (bm.spec.flush) {
      nFlush++;
      if (bm.kind === 'front') frontFlush = true;
      else if (bm.kind === 'back') backFlush = true;
    }
  }
  if (!frontFlush) {
    const n = Math.ceil(W / 240);
    for (let i = 0; i < n; i++) pieces.rim.push({ len: W / n, label: n > 1 ? `R1${LETTERS[i]}` : 'R1' });
  }
  const ledgerSize = DEPTH[b.js] < DEPTH['2x8'] ? '2x8' : b.js;
  if (attached) {
    const n = Math.ceil(W / 240);
    for (let i = 0; i < n; i++) pieces.ledger.push({ len: W / n, label: n > 1 ? `L1${LETTERS[i]}` : 'L1', ledger: true, size: ledgerSize });
  }
  for (let bi = 0; bi < beams.length; bi++) {
    const bm = beams[bi];
    const sp2 = bm.spec;
    for (let p = 0; p < sp2.plies; p++) {
      if (W <= 240) {
        pieces.beam.push({ len: W, label: `${bm.id}-${p + 1}`, size: sp2.size });
      } else {
        let st = 0, k = 0;
        while (W - st > 240) {
          let okCount = 0;
          let prevOk = 0;
          let lastOk = 0;
          for (let pi = 1; pi < sp2.n - 1; pi++) {
            const x = sp2.e + pi * sp2.s;
            if (x > st + 1 && x - st <= 240) {
              prevOk = lastOk;
              lastOk = x;
              okCount++;
            }
          }
          if (okCount === 0) break;
          const cutPos = (p % 2 && okCount > 1 && W - prevOk <= 240 * 3) ? prevOk : lastOk;
          pieces.beam.push({ len: cutPos - st, label: `${bm.id}-${p + 1}${LETTERS[k++] ?? String.fromCharCode(97 + k - 1)}`, size: sp2.size });
          st = cutPos;
        }
        pieces.beam.push({ len: Math.min(240, W - st), label: `${bm.id}-${p + 1}${LETTERS[k] ?? String.fromCharCode(97 + k)}`, size: sp2.size });
      }
    }
  }
  const gp = { posts: 0, rail: [] as number[], bal: 0 };
  let railSum = 0;
  for (let i = 0; i < guards.length; i++) {
    const s = guards[i];
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const nb = Math.max(1, Math.ceil(L / 72));
    gp.posts += nb + 1;
    const segLen = L / nb;
    for (let j = 0; j < nb; j++) { gp.rail.push(segLen); railSum += segLen; }
    gp.bal += Math.ceil(L / 5.375);
  }
  const guardPostLen = 36 + DEPTH[b.js] + dk.t;
  for (let i = 0; i < gp.posts; i++) pieces.guard.push({ len: guardPostLen, label: i < LABEL_CAP ? GP_LABELS[i] : `GP${i + 1}`, kind: '4x4' });
  for (let i = 0; i < gp.rail.length; i++) {
    const L = gp.rail[i];
    pieces.guard.push(
      { len: L, label: i < LABEL_CAP ? TR_LABELS[i] : `TR${i + 1}`, kind: '2x4' },
      { len: L, label: i < LABEL_CAP ? BR_LABELS[i] : `BR${i + 1}`, kind: '2x4' },
      { len: L, label: i < LABEL_CAP ? C_LABELS[i] : `C${i + 1}`, kind: '2x6' }
    );
  }
  if (stairs) for (let i = 0; i < stairs.stringers; i++) pieces.stair.push({ len: stairs.stringerLen, label: `S${i + 1}`, kind: '2x12' });

  const beamSizes: string[] = [];
  for (let i = 0; i < pieces.beam.length; i++) {
    const sz = pieces.beam[i].size!;
    if (!beamSizes.includes(sz)) beamSizes.push(sz);
  }
  const beamCut: Bin[] = [];
  const beamCutBySize: Bin[][] = [];
  if (beamSizes.length === 1) {
    const sz = beamSizes[0];
    const packed = packCuts(pieces.beam);
    for (let i = 0; i < packed.length; i++) {
      packed[i].size = sz;
      beamCut.push(packed[i]);
    }
    beamCutBySize.push(packed);
  } else {
    for (let si = 0; si < beamSizes.length; si++) {
      const sz = beamSizes[si];
      const sub: Piece[] = [];
      for (let i = 0; i < pieces.beam.length; i++) if (pieces.beam[i].size === sz) sub.push(pieces.beam[i]);
      const packed = packCuts(sub);
      for (let i = 0; i < packed.length; i++) {
        packed[i].size = sz;
        beamCut.push(packed[i]);
      }
      beamCutBySize.push(packed);
    }
  }
  const fitPosts: Piece[] = [];
  for (let i = 0; i < pieces.post.length; i++) if (pieces.post[i].len <= 240) fitPosts.push(pieces.post[i]);
  const addLedger = ledgerSize === b.js ? pieces.ledger : null;
  let joistAll: Piece[];
  if (pieces.rim.length === 0 && (!addLedger || addLedger.length === 0)) {
    joistAll = pieces.joist;
  } else {
    const totalJ = pieces.joist.length + pieces.rim.length + (addLedger ? addLedger.length : 0);
    joistAll = new Array(totalJ);
    let ji = 0;
    for (let i = 0; i < pieces.joist.length; i++) joistAll[ji++] = pieces.joist[i];
    for (let i = 0; i < pieces.rim.length; i++) joistAll[ji++] = pieces.rim[i];
    if (addLedger) for (let i = 0; i < addLedger.length; i++) joistAll[ji++] = addLedger[i];
  }
  const cut: Cut = {
    joist: packCuts(joistAll),
    ledger: ledgerSize === b.js ? [] : packCuts(pieces.ledger),
    beam: beamCut,
    deck: packCuts(pieces.deck),
    post: packCuts(fitPosts)
  };
  const area = W * D / 144;
  const mats: Mat[] = [];
  groupStockMats(mats, cut.joist, b.js, 'Framing', ledgerSize === b.js && attached ? 'joists, rim, ledger' : 'joists, rim', false);
  if (cut.ledger.length) groupStockMats(mats, cut.ledger, ledgerSize, 'Framing', 'ledger (2×8 minimum)', false);
  for (let si = 0; si < beamSizes.length; si++) groupStockMats(mats, beamCutBySize[si], beamSizes[si], 'Framing', 'beams', true);
  const postCounts = countStocks(cut.post);
  const postLabels = STOCK_POST_LABELS[fl.post.size];
  const postUnitPrice = PRICE[fl.post.size];
  for (let i = 0; i < STOCK.length; i++) {
    const q = postCounts[i];
    if (!q) continue;
    const L = STOCK[i];
    addMatNew(mats, 'Foundation', postLabels ? postLabels[i] : `${fl.post.size.replace('x', '×')} × ${L / 12}' PT post`, q, postUnitPrice * L / 12);
  }
  addMatNew(mats, 'Foundation', 'Concrete mix, 60 lb bag', bags, PRICE.bag);
  addMatNew(mats, 'Foundation', '10" form tube × 4\'', footings.length, PRICE.tube);
  addMatNew(mats, 'Foundation', 'Post base, standoff', posts.length, PRICE.base);
  addMatNew(mats, 'Hardware', fl.post.size === '6x6' ? '6×6 post-beam cap' : 'Post cap', posts.length, PRICE.cap);
  addMatNew(mats, 'Hardware', `Joist hanger, ${X_LABEL[b.js] ?? b.js.replace('x', '×')}`, (attached ? joistXs.length : 0) + nFlush * joistXs.length, PRICE.hanger);
  addMatNew(mats, 'Hardware', 'Hurricane tie at beam', joistXs.length * (beams.length - nFlush), 1.6);
  if (attached) {
    addMatNew(mats, 'Hardware', '½" × 4" HDG lag screw + washer', Math.ceil(W / ledgerSpacing!) + 1, PRICE.lag);
    addMatNew(mats, 'Hardware', 'Ledger flashing, 20\'', Math.ceil(W / 240), PRICE.flashing);
  }
  const deckCounts = countStocks(cut.deck);
  const deckLabels = STOCK_DECK_LABELS[inp.decking];
  const deckPrice = PRICE[inp.decking];
  for (let i = 0; i < STOCK.length; i++) {
    const q = deckCounts[i];
    if (!q) continue;
    addMatNew(mats, 'Decking', deckLabels[i], q, deckPrice * STOCK[i] / 12);
  }
  addMatNew(mats, 'Decking', 'Deck screws / hidden fasteners, per 100 sf', Math.ceil(area / 100), PRICE.screwsPer100sf);
  if (guards.length) {
    const gpFt = Math.ceil(guardPostLen / 12);
    addMatNew(mats, 'Guards', `4×4 × ${gpFt}' guard post`, gp.posts, PRICE['4x4'] * gpFt);
    addMatNew(mats, 'Guards', 'Guard post anchor kit', gp.posts, PRICE.railAnchor);
    const railFt = railSum / 12;
    addMatNew(mats, 'Guards', '2×4 rail, per ft', Math.ceil(railFt * 2), PRICE['2x4']);
    addMatNew(mats, 'Guards', '2×6 rail cap, per ft', Math.ceil(railFt), PRICE['2x6']);
    addMatNew(mats, 'Guards', '2×2 × 36" baluster', gp.bal, PRICE['2x2'] * 3);
  }
  if (stairs) {
    const sl = stockFor(stairs.stringerLen) || Math.ceil(stairs.stringerLen / 24) * 24;
    addMatNew(mats, 'Stairs', `2×12 × ${sl / 12}' stringer stock`, stairs.stringers, PRICE['2x12'] * sl / 12);
    addMatNew(mats, 'Stairs', `Treads, ${dk.name}, per ft`, Math.ceil(stairs.treads * 2 * stairs.width / 12), deckPrice);
    addMatNew(mats, 'Stairs', 'Stringer hanger', stairs.stringers, PRICE.stairAngle);
    addMatNew(mats, 'Stairs', 'Concrete landing pad, 36"×' + Math.round(stairs.width) + '"', 1, 85);
  }
  const knee = fl.postH > 30;
  if (attached) addMatNew(mats, 'Hardware', 'Lateral load hold-down, 1,500 lb (DTT2Z), with rod', 2, 34);
  if (guards.length) addMatNew(mats, 'Hardware', 'Guard post hold-down, 1,800 lb (DTT2Z)', gp.posts * 2, 14);
  if (knee) addMatNew(mats, 'Framing', '2×6 × 8\' PT knee brace stock', Math.ceil(posts.length / 2), PRICE['2x6'] * 8);
  let total = 0;
  for (let i = 0; i < mats.length; i++) total += mats[i].cost;
  const hs = b.js.slice(2);
  const plies = fl.plies, post = fl.post.size;
  const connectors: Connector[] = [];
  if (attached) connectors.push(['H1', 'Joist to ledger', `LUS2${hs}Z face-mount hanger`, '10d HDG / per mfr', joistXs.length]);
  if (beams.length > nFlush) connectors.push(['H2', 'Joist to beam', 'H2.5AZ hurricane tie', '(5) 8d each side', joistXs.length * (beams.length - nFlush)]);
  if (nFlush) connectors.push(['H8', 'Joist to flush beam', `LUS2${hs}Z face-mount hanger`, '10d HDG / per mfr', joistXs.length * nFlush]);
  connectors.push(
    ['H3', 'Beam to post', `${post === '6x6' ? (plies === 3 ? 'CCQ46SDSZ' : 'BCS2-3/6Z') : 'BC4Z'} post cap`, 'Per mfr', posts.length],
    ['H4', 'Post to footing', `${post === '6x6' ? 'ABU66Z' : 'ABU44Z'} standoff base`, '½" anchor, 7" embed', posts.length]
  );
  if (attached) connectors.push(['H5', 'Lateral load, R507.9.2', 'DTT2Z hold-down + ½" threaded rod', '(8) SDS ¼×1½', 2]);
  if (guards.length) connectors.push(['H6', 'Guard post, R507.10', 'DTT2Z hold-down to blocking, 2 per post', '(2) ½" thru-bolts', gp.posts]);
  if (stairs) connectors.push(['H7', 'Stringer to rim', 'LSCZ stair stringer connector', 'Per mfr', stairs.stringers]);

  const checks: Check[] = [];
  const jChk = b.J + (backFlush ? backGap : 0);
  addCheck(checks, 'R507.6', `Joist span, ${b.js} @ ${spacing}" o.c.`, `≤ ${ftin(b.allowJ)}`, ftin(jChk), jChk <= b.allowJ);
  if (b.c) addCheck(checks, 'R507.6', 'Joist cantilever', `≤ ${ftin(lerpNum(cantTable, b.J / 12))}`, ftin(b.c), true);
  addCheck(checks, 'R507.7', `Joist spacing for ${dk.name}`, `≤ ${dk.max}" o.c.`, `${spacing}" o.c.`, spacing <= dk.max);
  if (b.nSpan > 1) addCheck(checks, 'R507.6', `Joists over ${b.nSpan} spans, each ${ftin(b.J)}`, `≤ ${ftin(b.allowJ)} each`, `${b.nSpan} × ${ftin(b.J)}`, b.J <= b.allowJ);
  const beamRef = `R507.5(${LOAD_TABLE_NUM[LK]})`;
  let overhangOk = true;
  for (let bi = 0; bi < beams.length; bi++) {
    const bm = beams[bi];
    const q = bm.spec;
    if (q.e > q.s / 4 + 0.01) overhangOk = false;
    const nm = BEAM_KIND_NAME[bm.kind] + (q.flush ? ' (flush, joists hung)' : '');
    addCheck(checks, beamRef, `${nm} ${bm.id}, ${q.plies}-${q.size}, eff. span ${q.Jeff.toFixed(1)}'`, `≤ ${ftin(q.allow)}`, ftin(q.s), q.s <= q.allow);
    addCheck(checks, 'R507.4', `${bm.id} posts, 6x6 at ${Math.round(q.tribMax)} sf`, `≤ ${ftin(q.post.allow)}`, ftin(q.postH), q.postH <= q.post.allow);
  }
  addCheck(checks, 'R507.5', 'Beam end overhang', `≤ ¼ span`, ftin(fl.e), overhangOk);
  addCheck(checks, 'R507.3.1', `Footing, ${Math.round(fmax!.trib)} sf on ${soil} psf soil`, `≥ ${fmax!.dia}" round × ${fmax!.thick}"`, `${fmax!.dia}" × ${fmax!.thick}"`, true);
  addCheck(checks, 'R403.1.4', 'Footing depth below grade', `≥ 12" and frost line`, `${frost}"`, true);
  if (b.nSpan > 1) {
    const midOvs: string[] = [];
    for (let i = 0; i < b.lines.length; i++) {
      const l = b.lines[i];
      if (l.kind === 'mid') {
        const s = `${l.ov}"`;
        if (!midOvs.includes(s)) midOvs.push(s);
      }
    }
    addCheck(checks, 'R507.5', 'Middle beam pairs, one span each', 'single-span joists', `${midOvs.join(', ')} overhang`, true);
  }
  if (attached) addCheck(checks, 'R507.9.1.1', 'Ledger size', '≥ 2×8, ≥ joist depth', X_LABEL[ledgerSize] ?? ledgerSize.replace('x', '×'), DEPTH[ledgerSize] >= DEPTH[b.js] && DEPTH[ledgerSize] >= DEPTH['2x8']);
  if (attached) addCheck(checks, 'R507.9.1.3', `Ledger: ½" lags for ${ftin(b.J)} joists`, `≤ ${ledgerSpacing}" o.c.`, `${ledgerSpacing}" o.c., staggered`, true);
  addCheck(checks, 'R312.1.1', `Guard (deck ${H}" above grade)`, H > 30 ? 'required, 36" min' : 'not required ≤ 30"', H > 30 ? '36" guard, 2×2 @ 5⅜" o.c.' : 'none', true);
  addCheck(checks, 'R312.1.3', 'Guard openings', '< 4" sphere', H > 30 ? '3⅞" clear' : 'n/a', true);
  if (stairs) {
    addCheck(checks, 'R311.7.5.1', 'Stair riser', '≤ 7¾"', `${stairs.riser.toFixed(2)}"`, stairs.riser <= 7.75);
    addCheck(checks, 'R311.7.5.2', 'Stair tread', '≥ 10"', `${stairs.run}"`, stairs.run >= 10);
    addCheck(checks, 'R311.7.8', 'Handrail', stairs.risers >= 4 ? 'required, 34–38"' : 'not required < 4 risers', stairs.risers >= 4 ? '36" graspable' : 'none', true);
  }

  return {
    ok: true, ox: 0, inp, W, D, H, dk, spacing, attached, beams, joistXs, posts, footings, guards, stairs, rows, pitch, breaksPerRow, deckLen,
    ledgerSize: attached ? ledgerSize : null,
    joist: { size: b.js, len: jLen, J: b.J, c: b.c, allow: b.allowJ, nSpan: b.nSpan },
    beam: { plies: fl.plies, size: fl.size, s: fl.s, e: fl.e, n: fl.n, allow: fl.allow, Jeff: fl.Jeff },
    post: { size: fl.post.size, h: fl.postH, allow: fl.post.allow }, ledgerSpacing, pieces, cut, mats, total, checks, area, guardReq,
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

