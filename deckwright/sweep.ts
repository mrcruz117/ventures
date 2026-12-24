// Independent invariant sweep for Deckwright app/engine.ts against irc.json (own lookups only).
// Usage: node deckwright/sweep.ts [--random N] [--out file.json]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { design, IRC } from './app/engine.ts';
import type { DeckInput, Design, Table, Decking, StairSide } from './app/engine.ts';

const T = IRC;

const DEPTH: Record<string, number> = { '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 };
const DECK_T: Record<Decking, number> = { wood54: 1, wood2x: 1.5, composite: 0.94 };
const DECK_MAX: Record<Decking, number> = { wood54: 16, wood2x: 24, composite: 16 };
const SPECIES = ['southernPine', 'douglasFirLarch_hemFir_sprucePineFir', 'redwood_westernCedars_ponderosaPine_redPine'];
const DECKS: Decking[] = ['wood54', 'wood2x', 'composite'];
const SOILS = [1500, 2000, 3000];
const STAIRS: StairSide[] = ['none', 'front', 'left', 'right'];
const EPS = 1e-6;

function loadKey(snow: DeckInput['snow']): string | null { const s = Number(snow) || 40; return s <= 40 ? '40' : s <= 50 ? '50' : s <= 60 ? '60' : s <= 70 ? '70' : null; }
const keysCache = new WeakMap<Record<string, unknown>, number[]>();
function keys(tab: Record<string, unknown>): number[] {
  let ks = keysCache.get(tab);
  if (!ks) {
    ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
    keysCache.set(tab, ks);
  }
  return ks;
}
function interp(tab: Table, x: number, { clampLow = false } = {}): number | null | undefined {
  const ks = keys(tab);
  if (x < ks[0] - EPS) return clampLow ? tab[ks[0]] : undefined;
  for (let i = 0; i < ks.length; i++) {
    if (Math.abs(x - ks[i]) < EPS) return tab[ks[i]];
    if (i > 0 && x < ks[i]) {
      const a = tab[ks[i - 1]], b = tab[ks[i]];
      if (a == null || b == null) return null;
      return a + (b - a) * (x - ks[i - 1]) / (ks[i] - ks[i - 1]);
    }
  }
  return undefined;
}
function ceilRow<V>(tab: Record<string, V>, x: number): V | undefined { for (const k of keys(tab)) if (x <= k + EPS) return tab[k]; return undefined; }
const FACT = [[0, 0.66], [1 / 12, 0.72], [1 / 10, 0.80], [1 / 8, 0.84], [1 / 6, 0.90], [1 / 4, 1.0]];
function factorStep(r: number): number | undefined { for (const [x, y] of FACT) if (r <= x + EPS) return y; return undefined; }

function beamTable(LK: string): Record<string, Record<string, Table>> {
  const BT: Record<string, Record<string, Table>> = JSON.parse(JSON.stringify(T.beamSpans.byLoad[LK]));
  // illegible printed cells: use the next-longer joist span column (conservative), independent of irc.json value_in
  for (const il of T.beamSpans.illegible || []) if (il.load === LK) BT[il.species][il.beam][il.effectiveJoistSpanFt] = BT[il.species][il.beam][String(+il.effectiveJoistSpanFt + 2)];
  return BT;
}
const BTS: Record<string, Record<string, Record<string, Table>>> = { 40: beamTable('40'), 50: beamTable('50'), 60: beamTable('60'), 70: beamTable('70') };
function beamAllow(LK: string, sp: string, bs: string, JeffFt: number): number | null | undefined {
  const row = BTS[LK][sp][bs];
  if (JeffFt > 18 + EPS) return undefined;
  return interp(row, Math.max(6, JeffFt));
}

interface Finding { code: string; msg: string; ratio?: number }
function check(inp: DeckInput, r: Design): { v: Finding[]; warn: Finding[] } {
  const v: Finding[] = [];
  const warn: Finding[] = [];
  const bad = (code: string, msg: string, ratio?: number) => v.push({ code, msg, ratio });
  const w = (code: string, msg: string, ratio?: number) => warn.push({ code, msg, ratio });
  const LK = loadKey(inp.snow) ?? '';
  const sp = inp.species;
  const W = inp.width * 12, D = inp.depth * 12, H = inp.height;
  const attached = inp.attach === 'ledger';
  const backGap = attached ? 1.5 : 6;
  if (r.load !== LK) bad('load', `engine load ${r.load} vs ${LK}`);
  const js = r.joist.size, J = r.joist.J, c = r.joist.c || 0, nSpan = r.joist.nSpan, spc = r.spacing;
  // decking R507.7
  if (spc > DECK_MAX[inp.decking]) bad('R507.7', `spacing ${spc} > ${DECK_MAX[inp.decking]}`);
  // joist span R507.6
  const jt = T.joistSpans.byLoad[LK][sp][js];
  const allowJ = jt.span_in[String(spc)];
  if (allowJ == null) bad('R507.6', `no span for spacing ${spc}`);
  else if (J > allowJ + EPS) bad('R507.6', `joist ${js}@${spc} J=${J.toFixed(1)} > ${allowJ}`);
  if (r.beams.some((q) => q.kind === 'back' && q.spec.flush) && allowJ != null && J + backGap > allowJ + EPS) bad('R507.6', `flush back beam: span ${J + backGap} > ${allowJ}`);
  if (Math.abs(backGap + nSpan * J + c - D) > 0.01) bad('geom', `backGap+nSpan*J+c=${backGap + nSpan * J + c} != D=${D}`);
  // cantilever
  if (c > 0) {
    const ct = jt.maxCantilever_in_byBackspanFt;
    const bsFt = J / 12;
    let mc = interp(ct, bsFt);
    if (mc === undefined && bsFt < 4) { mc = ct['4']; w('cantBelow4ft', `backspan ${bsFt.toFixed(2)} ft < 4 ft table minimum; 4 ft row used`); }
    if (mc == null) bad('R507.6cant', `cantilever ${c} with backspan ${bsFt.toFixed(2)} ft: NP/outside table`);
    else if (c > mc + EPS) bad('R507.6cant', `cantilever ${c} > ${mc.toFixed(1)}`);
    if (c / J > 0.25 + EPS) bad('R507.5(5)', `C/J ${(c / J).toFixed(3)} > 1/4`);
  }
  // beams
  const beamsByKind: Record<string, number> = { back: 0, mid: 0, front: 0 };
  for (const b of r.beams) {
    beamsByKind[b.kind]++;
    const q = b.spec;
    const bs = `${q.plies}-${q.size}`;
    if (q.plies < 2) w('singlePly', bs);
    let JeffFt: number, depthTrib: number;
    if (b.kind === 'front') {
      const ratio = c / J;
      JeffFt = J * factorStep(ratio)! / 12;
      depthTrib = J / 2 + c;
    } else if (b.kind === 'back') {
      JeffFt = J * factorStep(backGap / J)! / 12;
      depthTrib = J / 2 + backGap;
    } else {
      const ov = b.ov ?? 0;
      if (!(ov > 0)) bad('midBeam', 'mid beam without single-side overhang');
      JeffFt = J * factorStep(ov / J)! / 12;
      depthTrib = J / 2 + ov;
      const mc = interp(jt.maxCantilever_in_byBackspanFt, Math.max(4, (J - ov) / 12));
      if (mc == null || ov > mc + EPS) bad('R507.6cant', `mid overhang ${ov} > ${mc}`);
      const twin = r.beams.filter((q2) => q2.kind === 'mid' && q2.pair === b.pair);
      if (twin.length !== 2) bad('midBeam', 'mid beams not paired');
      const fd = Math.max(...r.footings.filter((f) => Math.abs(f.y - b.y) < 0.01).map((f) => f.dia));
      if (fd > 2 * ov) bad('footingClash', `mid pair footings ${fd}" dia, beams ${2 * ov}" apart`);
    }
    if (Math.abs(JeffFt - q.Jeff) > 0.01) bad('Jeff', `${b.id} ${b.kind} engine Jeff ${q.Jeff.toFixed(2)} vs mine ${JeffFt.toFixed(2)}`);
    const allowB = beamAllow(LK, sp, bs, JeffFt);
    if (allowB == null) bad('R507.5', `${b.id} ${bs} Jeff ${JeffFt.toFixed(2)} ft outside table/NP`);
    else if (q.s > allowB + 0.01) bad('R507.5', `${b.id} ${b.kind} ${bs} s=${q.s.toFixed(1)} > ${allowB.toFixed(1)} at Jeff ${JeffFt.toFixed(2)}`);
    // overhang
    if (q.e > q.s / 4 + 0.01) bad('R507.5 fn f', `${b.id} overhang ${q.e.toFixed(1)} > s/4 ${(q.s / 4).toFixed(1)}`);
    { const right = W - q.e - (q.n - 1) * q.s; if (right > q.s / 4 + 0.01) bad('R507.5 fn f (right end)', `${b.id} right-end overhang ${right.toFixed(2)} > s/4 ${(q.s / 4).toFixed(2)}`, right - q.s / 4); }
    // posts and footings
    if (q.flush && (DEPTH[q.size] < DEPTH[js] || (b.kind === 'front' && c > 0) || b.kind === 'mid')) bad('flush', `${b.id} flush beam invalid`);
    const postH = H - DECK_T[inp.decking] - (q.flush ? 0 : DEPTH[js]) - DEPTH[q.size] - 2;
    if (Math.abs(postH - q.postH) > 0.01) bad('postH', `${b.id} engine postH ${q.postH} vs mine ${postH}`);
    if (postH < 6) bad('postH<=0', `${b.id} post height ${postH.toFixed(2)} in: joist+beam deeper than deck height`, -postH);
    const posts = r.posts.filter((p) => Math.abs(p.y - b.y) < 0.01);
    if (posts.length !== q.n) bad('posts', `${b.id} ${posts.length} posts vs n=${q.n}`);
    const sorted = posts.map((p) => p.x).sort((a, z) => a - z);
    sorted.forEach((x, i) => {
      const left = i === 0 ? x : x - sorted[i - 1];
      const right = i === sorted.length - 1 ? W - x : sorted[i + 1] - x;
      const tw = (i === 0 ? left : left / 2) + (i === sorted.length - 1 ? right : right / 2);
      const area = tw * depthTrib / 144;
      if (area > 160 + EPS) bad('trib>160', `${b.id} post ${i} trib ${area.toFixed(1)} sf`);
      const allowP = interp(T.postHeights.byLoad[LK][sp][q.post.size], area, { clampLow: true });
      if (allowP == null || postH > allowP + 0.01) bad('R507.4', `${b.id} post ${i} ${q.post.size} h=${postH.toFixed(1)} > ${allowP} at ${area.toFixed(1)} sf`);
      const f = r.footings.find((ff) => Math.abs(ff.x - x) < 0.01 && Math.abs(ff.y - b.y) < 0.01);
      if (!f) { bad('footing', `${b.id} post ${i} no footing`); return; }
      const row = ceilRow(T.footings.data[LK][String(inp.soil)], area);
      if (!row) bad('R507.3.1', `trib ${area.toFixed(1)} beyond table`);
      else {
        if (f.dia < row.roundDiameter_in) bad('R507.3.1', `${b.id} post ${i} dia ${f.dia} < ${row.roundDiameter_in} at ${area.toFixed(1)} sf/${inp.soil} (engine trib ${f.trib.toFixed(1)})`, row.roundDiameter_in / f.dia);
        if (f.thick < row.thickness_in) bad('R507.3.1', `${b.id} post ${i} thick ${f.thick} < ${row.thickness_in}`);
      }
      if (f.depth < Math.max(12, inp.frost || 0)) bad('R507.3.2', `footing depth ${f.depth}`);
    });
  }
  if (attached && beamsByKind.back) bad('beams', 'attached deck with back beam');
  if (!attached && !beamsByKind.back) bad('beams', 'free deck without back beam');
  if (beamsByKind.front !== 1) bad('beams', 'front beam count');
  if (beamsByKind.mid !== 2 * (nSpan - 1)) bad('beams', 'mid beam count');
  // ledger
  if (attached) {
    const row = ceilRow(T.ledger.data[LK]['lag_0.5in_max0.5inSheathing'], J / 12);
    if (row == null) bad('R507.9.1.3', `joist span ${(J / 12).toFixed(2)} beyond ledger table`);
    else if (!((r.ledgerSpacing as number) <= row)) bad('R507.9.1.3', `ledger ${r.ledgerSpacing} > ${row}`);
    if (!r.ledgerSize || DEPTH[r.ledgerSize] < Math.max(DEPTH['2x8'], DEPTH[js])) bad('R507.9.1.1', `ledger ${r.ledgerSize} with ${js} joists`);
  }
  // stairs
  if (inp.stairs && inp.stairs !== 'none') {
    const s = r.stairs;
    if (!s) bad('stairs', 'missing');
    else {
      if (s.riser > 7.75 + EPS) bad('R311.7.5.1', `riser ${s.riser}`);
      if (s.run < 10) bad('R311.7.5.2', `tread ${s.run}`);
      if (Math.abs(s.riser * s.risers - H) > 0.01) bad('stairs', 'risers do not sum to height');
      if (s.risers >= 4 && !s.handrail) bad('R311.7.8', 'handrail');
      if (s.width < 36) bad('R311.7.1', `stair width ${s.width}`);
    }
  }
  // guards
  if (H > 30) {
    if (!r.guardReq || !r.guards.length) bad('R312.1.1', 'no guard above 30 in');
    else {
      const glen = r.guards.reduce((a, g) => a + Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]), 0);
      const perim = (attached ? W + 2 * D : 2 * W + 2 * D) - (r.stairs ? r.stairs.width : 0);
      if (glen < perim - 12.01) bad('R312.1.1', `guard length ${glen.toFixed(0)} < open perimeter ${perim.toFixed(0)} (allowing 6in end gaps)`);
    }
  }
  return { v, warn };
}

function gridCases(): DeckInput[] {
  const out: DeckInput[] = [];
  let k = 0;
  const heights = [18, 24, 30, 31, 36, 48, 60, 72, 96, 120, 144];
  for (let wd = 6; wd <= 40; wd += 2) for (let dp = 6; dp <= 32; dp += 2) for (const h of heights) for (const at of ['ledger', 'free']) for (const sp of SPECIES) for (const sn of [40, 50, 60, 70]) {
    out.push({ width: wd, depth: dp, height: h, attach: at, species: sp, decking: DECKS[k % 3], soil: SOILS[Math.floor(k / 3) % 3], frost: [12, 24, 36, 48][k % 4], stairs: STAIRS[Math.floor(k / 9) % 4], snow: sn, shape: 'rect' });
    k++;
  }
  return out;
}
function rng(seed: number): () => number { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function randomCases(n: number): DeckInput[] {
  const R = rng(12345), pick = <V>(a: V[]): V => a[Math.floor(R() * a.length)], out: DeckInput[] = [];
  for (let i = 0; i < n; i++) out.push({ width: 6 + Math.floor(R() * 35), depth: 6 + Math.floor(R() * 27), height: 18 + Math.floor(R() * 127), attach: pick(['ledger', 'free']), species: pick(SPECIES), decking: pick(DECKS), soil: pick(SOILS), frost: pick([12, 18, 24, 30, 36, 42, 48]), stairs: pick(STAIRS), snow: pick([0, 20, 30, 40, 45, 50, 55, 60, 65, 70]), shape: 'rect' });
  return out;
}

interface Stats {
  cases: number;
  designs: number;
  refusals: number;
  throws: number;
  casesWithViolations: number;
  violationsByCode: Record<string, number>;
  warningsByCode: Record<string, number>;
  refusalReasons: Record<string, number>;
  throwMsgs: Record<string, number>;
  seconds?: number;
}
type Example = { inp: DeckInput; msg: string };
type IndexedExample = { idx: number; inp: DeckInput; msg: string };
type IndexedThrow = { idx: number; inp: DeckInput; err: string };
type IndexedWorst = { idx: number; ratio: number; msg: string; inp: DeckInput };
interface ChunkResult {
  stats: Stats;
  examples: Record<string, IndexedExample[]>;
  warnExamples: Record<string, IndexedExample[]>;
  throwExamples: IndexedThrow[];
  worst: Record<string, IndexedWorst>;
  firstOrder: {
    violationsByCode: Record<string, number>;
    warningsByCode: Record<string, number>;
    refusalReasons: Record<string, number>;
    throwMsgs: Record<string, number>;
  };
}

const errMsg = (e: unknown) => e instanceof Error ? e.message : String(e);

function runSlice(cases: DeckInput[], workerIndex: number, workerCount: number): ChunkResult {
  const stats: Stats = { cases: 0, designs: 0, refusals: 0, throws: 0, casesWithViolations: 0, violationsByCode: {}, warningsByCode: {}, refusalReasons: {}, throwMsgs: {} };
  const examples: Record<string, IndexedExample[]> = {}, warnExamples: Record<string, IndexedExample[]> = {}, throwExamples: IndexedThrow[] = [], worst: Record<string, IndexedWorst> = {};
  const firstOrder = {
    violationsByCode: {} as Record<string, number>,
    warningsByCode: {} as Record<string, number>,
    refusalReasons: {} as Record<string, number>,
    throwMsgs: {} as Record<string, number>,
  };
  const bump = (counts: Record<string, number>, order: Record<string, number>, key: string, idx: number) => {
    if (order[key] === undefined) order[key] = idx;
    counts[key] = (counts[key] || 0) + 1;
  };
  const track = (k: string, x: Finding, inp: DeckInput, idx: number) => {
    if (x.ratio != null && (!worst[k] || x.ratio > worst[k].ratio)) worst[k] = { idx, ratio: x.ratio, msg: x.msg, inp };
  };
  for (let idx = workerIndex; idx < cases.length; idx += workerCount) {
    const inp = cases[idx];
    stats.cases++;
    let r;
    try { r = design(inp); } catch (e) {
      stats.throws++;
      const m = errMsg(e).replace(/: \w+$/, '');
      bump(stats.throwMsgs, firstOrder.throwMsgs, m, idx);
      if (throwExamples.length < 15) throwExamples.push({ idx, inp, err: errMsg(e) });
      continue;
    }
    if (!r.ok) {
      stats.refusals++;
      if (!r.reason) bump(stats.violationsByCode, firstOrder.violationsByCode, 'refusalWithoutReason', idx);
      bump(stats.refusalReasons, firstOrder.refusalReasons, r.reason, idx);
      continue;
    }
    stats.designs++;
    const { v, warn } = check(inp, r);
    if (v.length) stats.casesWithViolations++;
    if (v.length || warn.length) {
      const seen = new Set<string>();
      for (const x of v) {
        track('V ' + x.code, x, inp, idx);
        if (seen.has('v' + x.code)) continue;
        seen.add('v' + x.code);
        bump(stats.violationsByCode, firstOrder.violationsByCode, x.code, idx);
        const arr = examples[x.code] || (examples[x.code] = []);
        if (arr.length < 5) arr.push({ idx, inp, msg: x.msg });
      }
      for (const x of warn) {
        track('W ' + x.code, x, inp, idx);
        if (seen.has('w' + x.code)) continue;
        seen.add('w' + x.code);
        bump(stats.warningsByCode, firstOrder.warningsByCode, x.code, idx);
        const arr = warnExamples[x.code] || (warnExamples[x.code] = []);
        if (arr.length < 5) arr.push({ idx, inp, msg: x.msg });
      }
    }
  }
  return { stats, examples, warnExamples, throwExamples, worst, firstOrder };
}

function mergeSlices(chunks: ChunkResult[]) {
  const mergeCountMap = (field: 'violationsByCode' | 'warningsByCode' | 'refusalReasons' | 'throwMsgs'): Record<string, number> => {
    const totals = new Map<string, number>();
    const first = new Map<string, number>();
    for (const ch of chunks) {
      for (const [k, v] of Object.entries(ch.stats[field])) totals.set(k, (totals.get(k) || 0) + v);
      for (const [k, idx] of Object.entries(ch.firstOrder[field])) {
        const prev = first.get(k);
        if (prev === undefined || idx < prev) first.set(k, idx);
      }
    }
    const out: Record<string, number> = {};
    for (const [k] of [...first.entries()].sort((a, b) => a[1] - b[1])) out[k] = totals.get(k)!;
    return out;
  };
  const mergeExampleMap = (field: 'examples' | 'warnExamples', limit: number): Record<string, Example[]> => {
    const grouped = new Map<string, IndexedExample[]>();
    for (const ch of chunks) {
      for (const [k, list] of Object.entries(ch[field])) {
        const arr = grouped.get(k) || [];
        arr.push(...list);
        grouped.set(k, arr);
      }
    }
    const out: Record<string, Example[]> = {};
    for (const [k, list] of [...grouped.entries()].sort((a, b) => Math.min(...a[1].map((x) => x.idx)) - Math.min(...b[1].map((x) => x.idx)))) {
      list.sort((a, b) => a.idx - b.idx);
      out[k] = list.slice(0, limit).map(({ inp, msg }) => ({ inp, msg }));
    }
    return out;
  };
  const stats: Stats = {
    cases: 0, designs: 0, refusals: 0, throws: 0, casesWithViolations: 0,
    violationsByCode: mergeCountMap('violationsByCode'),
    warningsByCode: mergeCountMap('warningsByCode'),
    refusalReasons: mergeCountMap('refusalReasons'),
    throwMsgs: mergeCountMap('throwMsgs'),
  };
  const allThrows: IndexedThrow[] = [];
  const worstIdx: Record<string, IndexedWorst> = {};
  const worstFirst: Record<string, number> = {};
  for (const ch of chunks) {
    stats.cases += ch.stats.cases;
    stats.designs += ch.stats.designs;
    stats.refusals += ch.stats.refusals;
    stats.throws += ch.stats.throws;
    stats.casesWithViolations += ch.stats.casesWithViolations;
    allThrows.push(...ch.throwExamples);
    for (const [k, w] of Object.entries(ch.worst)) {
      if (worstFirst[k] === undefined || w.idx < worstFirst[k]) worstFirst[k] = w.idx;
      const cur = worstIdx[k];
      if (!cur || w.ratio > cur.ratio || (w.ratio === cur.ratio && w.idx < cur.idx)) worstIdx[k] = w;
    }
  }
  allThrows.sort((a, b) => a.idx - b.idx);
  const throwExamples = allThrows.slice(0, 15).map(({ inp, err }) => ({ inp, err }));
  const worst: Record<string, { ratio: number; msg: string; inp: DeckInput }> = {};
  for (const [k, w] of Object.entries(worstIdx).sort((a, b) => worstFirst[a[0]] - worstFirst[b[0]])) worst[k] = { ratio: w.ratio, msg: w.msg, inp: w.inp };
  return { stats, examples: mergeExampleMap('examples', 5), warnExamples: mergeExampleMap('warnExamples', 5), throwExamples, worst };
}

interface WorkerPayload { randomN: number; workerIndex: number; workerCount: number }

async function runAll(randomN: number) {
  const cases = gridCases().concat(randomCases(randomN));
  const workerCount = cases.length >= 2000 ? Math.min(4, Math.max(1, Math.ceil(os.availableParallelism() / 2))) : 1;
  if (workerCount <= 1) return mergeSlices([runSlice(cases, 0, 1)]);
  const scriptUrl = new URL(import.meta.url);
  const workers: Worker[] = [];
  try {
    const promises: Promise<ChunkResult>[] = [];
    for (let wi = 1; wi < workerCount; wi++) {
      promises.push(new Promise<ChunkResult>((resolve, reject) => {
        const w = new Worker(scriptUrl, { workerData: { randomN, workerIndex: wi, workerCount } satisfies WorkerPayload });
        workers.push(w);
        let settled = false;
        w.on('message', (msg: ChunkResult) => { settled = true; resolve(msg); });
        w.on('error', (err) => { if (!settled) { settled = true; reject(err); } });
        w.on('exit', (code) => { if (!settled) { settled = true; reject(new Error(`sweep worker exited with code ${code}`)); } });
      }));
    }
    const first = runSlice(cases, 0, workerCount);
    const rest = await Promise.all(promises);
    return mergeSlices([first, ...rest]);
  } finally {
    await Promise.allSettled(workers.map((w) => w.terminate()));
  }
}

if (!isMainThread) {
  const { randomN, workerIndex, workerCount } = workerData as WorkerPayload;
  const cases = gridCases().concat(randomCases(randomN));
  parentPort!.postMessage(runSlice(cases, workerIndex, workerCount));
} else {
  const args = process.argv.slice(2);
  const RANDOM_N = +(args[args.indexOf('--random') + 1] || 20000) || 0;
  const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(import.meta.dirname, 'qc/sweep-results.json');
  const t0 = Date.now();
  const { stats, examples, warnExamples, throwExamples, worst } = await runAll(RANDOM_N);

  // Out-of-table refusals
  const base: DeckInput = { width: 16, depth: 12, height: 48, attach: 'ledger', species: 'southernPine', decking: 'wood54', soil: 2000, frost: 24, stairs: 'none', snow: 40, shape: 'rect' };
  const oot: { label: string; inp: Partial<DeckInput>; result: string; pass: boolean }[] = [];
  const probe = (label: string, inp: DeckInput, expectRefuse: boolean) => {
    let r, err: string | null = null;
    try { r = design(inp); } catch (e) { err = errMsg(e); }
    const ok = err || !r ? false : (expectRefuse ? (r.ok === false && !!r.reason) : r.ok === true);
    oot.push({ label, inp: Object.fromEntries(Object.entries(inp).filter(([k, x]) => base[k] !== x)), result: err || !r ? 'THROW: ' + err : r.ok ? 'design' : 'refused: ' + r.reason, pass: ok });
  };
  for (const s of [71, 80, 100, 150]) probe(`snow ${s} psf`, { ...base, snow: s }, true);
  probe('soil 2500 psf (uses 2000 column, conservative)', { ...base, soil: 2500 }, false);
  probe('soil 1000 psf (below table)', { ...base, soil: 1000 }, true);
  probe('deck 40x32 ft at 144 in, redwood, 70 psf (legit: many posts)', { ...base, width: 40, depth: 32, height: 144, species: 'redwood_westernCedars_ponderosaPine_redPine', snow: 70 }, false);
  probe('height 200 in (posts beyond 14 ft)', { ...base, height: 200 }, true);
  probe('height 240 in', { ...base, height: 240 }, true);
  probe('depth 60 ft', { ...base, depth: 60 }, true);
  probe('width 60 ft (legit: many posts)', { ...base, width: 60 }, false);
  probe('height 12 in (framing deeper than height)', { ...base, height: 12 }, true);

  stats.seconds = (Date.now() - t0) / 1000;
  const out = { stats, worst, violationExamples: examples, warningExamples: warnExamples, throwExamples, outOfTable: oot };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(stats, null, 1));
  console.log('worst:', JSON.stringify(worst, null, 1));
  console.log('out-of-table probes:'); for (const p of oot) console.log(p.pass ? 'PASS' : 'FAIL', p.label, '->', p.result);
}
