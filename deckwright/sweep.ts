// Independent invariant sweep for Deckwright app/engine.ts against irc.json (own lookups only).
// Usage: node deckwright/sweep.ts [--random N] [--out file.json]
import fs from 'node:fs';
import path from 'node:path';
import { design, IRC } from './app/engine.ts';
import type { DeckInput, Design, Table, Decking, StairSide } from './app/engine.ts';

const T = IRC;
const args = process.argv.slice(2);
const RANDOM_N = +(args[args.indexOf('--random') + 1] || 20000) || 0;
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(import.meta.dirname, 'qc/sweep-results.json');

const DEPTH: Record<string, number> = { '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 };
const DECK_T: Record<Decking, number> = { wood54: 1, wood2x: 1.5, composite: 0.94 };
const DECK_MAX: Record<Decking, number> = { wood54: 16, wood2x: 24, composite: 16 };
const SPECIES = ['southernPine', 'douglasFirLarch_hemFir_sprucePineFir', 'redwood_westernCedars_ponderosaPine_redPine'];
const DECKS: Decking[] = ['wood54', 'wood2x', 'composite'];
const SOILS = [1500, 2000, 3000];
const STAIRS: StairSide[] = ['none', 'front', 'left', 'right'];
const EPS = 1e-6;

function loadKey(snow: DeckInput['snow']): string | null { const s = Number(snow) || 40; return s <= 40 ? '40' : s <= 50 ? '50' : s <= 60 ? '60' : s <= 70 ? '70' : null; }
interface CachedTable<V> { ks: number[]; vals: V[] }
const tableCache = new WeakMap<Record<string, unknown>, CachedTable<unknown>>();
function cachedTable<V>(tab: Record<string, V>): CachedTable<V> {
  let ct = tableCache.get(tab) as CachedTable<V> | undefined;
  if (!ct) {
    const ks = Object.keys(tab).map(Number).sort((a, b) => a - b);
    const vals = ks.map((k) => tab[k]);
    ct = { ks, vals };
    tableCache.set(tab, ct);
  }
  return ct;
}
function interp(tab: Table, x: number, clampLow = false): number | null | undefined {
  const { ks, vals } = cachedTable(tab);
  if (x < ks[0] - EPS) return clampLow ? vals[0] : undefined;
  for (let i = 0; i < ks.length; i++) {
    if (Math.abs(x - ks[i]) < EPS) return vals[i];
    if (i > 0 && x < ks[i]) {
      const a = vals[i - 1], b = vals[i];
      if (a == null || b == null) return null;
      return a + (b - a) * (x - ks[i - 1]) / (ks[i] - ks[i - 1]);
    }
  }
  return undefined;
}
function ceilRow<V>(tab: Record<string, V>, x: number): V | undefined {
  const { ks, vals } = cachedTable(tab);
  for (let i = 0; i < ks.length; i++) if (x <= ks[i] + EPS) return vals[i];
  return undefined;
}
const FACT = [[0, 0.66], [1 / 12, 0.72], [1 / 10, 0.80], [1 / 8, 0.84], [1 / 6, 0.90], [1 / 4, 1.0]];
function factorStep(r: number): number | undefined {
  for (let i = 0; i < FACT.length; i++) if (r <= FACT[i][0] + EPS) return FACT[i][1];
  return undefined;
}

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
  for (let bi = 0; bi < r.beams.length; bi++) {
    const q = r.beams[bi];
    if (q.kind === 'back' && q.spec.flush && allowJ != null && J + backGap > allowJ + EPS) {
      bad('R507.6', `flush back beam: span ${J + backGap} > ${allowJ}`);
      break;
    }
  }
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
  let nBack = 0, nMid = 0, nFront = 0;
  const footingTab = T.footings.data[LK][String(inp.soil)];
  const postTabBySize = T.postHeights.byLoad[LK][sp];
  const frostMin = Math.max(12, inp.frost || 0);
  const allPosts = r.posts;
  const allFootings = r.footings;
  const sortedXs: number[] = [];
  for (let bi = 0; bi < r.beams.length; bi++) {
    const b = r.beams[bi];
    if (b.kind === 'back') nBack++;
    else if (b.kind === 'mid') nMid++;
    else nFront++;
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
      let twinCount = 0;
      for (let ti = 0; ti < r.beams.length; ti++) {
        const q2 = r.beams[ti];
        if (q2.kind === 'mid' && q2.pair === b.pair) twinCount++;
      }
      if (twinCount !== 2) bad('midBeam', 'mid beams not paired');
      let fd = -Infinity;
      for (let fi = 0; fi < allFootings.length; fi++) {
        const f = allFootings[fi];
        if (Math.abs(f.y - b.y) < 0.01 && f.dia > fd) fd = f.dia;
      }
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
    sortedXs.length = 0;
    let firstPostIdx = -1;
    let inOrder = true;
    for (let pi = 0; pi < allPosts.length; pi++) {
      const p = allPosts[pi];
      if (Math.abs(p.y - b.y) < 0.01) {
        if (firstPostIdx === -1) firstPostIdx = pi;
        const len = sortedXs.length;
        if (len > 0 && p.x < sortedXs[len - 1]) inOrder = false;
        sortedXs.push(p.x);
      }
    }
    const postCount = sortedXs.length;
    if (postCount !== q.n) bad('posts', `${b.id} ${postCount} posts vs n=${q.n}`);
    if (!inOrder) sortedXs.sort((a, z) => a - z);
    const postTab = postTabBySize[q.post.size];
    for (let i = 0; i < postCount; i++) {
      const x = sortedXs[i];
      const left = i === 0 ? x : x - sortedXs[i - 1];
      const right = i === postCount - 1 ? W - x : sortedXs[i + 1] - x;
      const tw = (i === 0 ? left : left / 2) + (i === postCount - 1 ? right : right / 2);
      const area = tw * depthTrib / 144;
      if (area > 160 + EPS) bad('trib>160', `${b.id} post ${i} trib ${area.toFixed(1)} sf`);
      const allowP = interp(postTab, area, true);
      if (allowP == null || postH > allowP + 0.01) bad('R507.4', `${b.id} post ${i} ${q.post.size} h=${postH.toFixed(1)} > ${allowP} at ${area.toFixed(1)} sf`);
      let f = firstPostIdx >= 0 && firstPostIdx + i < allFootings.length ? allFootings[firstPostIdx + i] : undefined;
      if (!f || Math.abs(f.x - x) >= 0.01 || Math.abs(f.y - b.y) >= 0.01) {
        f = undefined;
        for (let fi = 0; fi < allFootings.length; fi++) {
          const ff = allFootings[fi];
          if (Math.abs(ff.x - x) < 0.01 && Math.abs(ff.y - b.y) < 0.01) { f = ff; break; }
        }
      }
      if (!f) { bad('footing', `${b.id} post ${i} no footing`); continue; }
      const row = ceilRow(footingTab, area);
      if (!row) bad('R507.3.1', `trib ${area.toFixed(1)} beyond table`);
      else {
        if (f.dia < row.roundDiameter_in) bad('R507.3.1', `${b.id} post ${i} dia ${f.dia} < ${row.roundDiameter_in} at ${area.toFixed(1)} sf/${inp.soil} (engine trib ${f.trib.toFixed(1)})`, row.roundDiameter_in / f.dia);
        if (f.thick < row.thickness_in) bad('R507.3.1', `${b.id} post ${i} thick ${f.thick} < ${row.thickness_in}`);
      }
      if (f.depth < frostMin) bad('R507.3.2', `footing depth ${f.depth}`);
    }
  }
  if (attached && nBack) bad('beams', 'attached deck with back beam');
  if (!attached && !nBack) bad('beams', 'free deck without back beam');
  if (nFront !== 1) bad('beams', 'front beam count');
  if (nMid !== 2 * (nSpan - 1)) bad('beams', 'mid beam count');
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
      let glen = 0;
      for (let gi = 0; gi < r.guards.length; gi++) {
        const g = r.guards[gi];
        glen += Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
      }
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

const cases = gridCases().concat(randomCases(RANDOM_N));
const stats: { cases: number; designs: number; refusals: number; throws: number; casesWithViolations: number; violationsByCode: Record<string, number>; warningsByCode: Record<string, number>; refusalReasons: Record<string, number>; throwMsgs: Record<string, number>; seconds?: number } = { cases: 0, designs: 0, refusals: 0, throws: 0, casesWithViolations: 0, violationsByCode: {}, warningsByCode: {}, refusalReasons: {}, throwMsgs: {} };
type Example = { inp: DeckInput; msg: string };
const examples: Record<string, Example[]> = {}, warnExamples: Record<string, Example[]> = {}, throwExamples: { inp: DeckInput; err: string }[] = [], worst: Record<string, { ratio: number; msg: string; inp: DeckInput }> = {};
const errMsg = (e: unknown) => e instanceof Error ? e.message : String(e);
const track = (k: string, x: Finding, inp: DeckInput) => { if (x.ratio != null && (!worst[k] || x.ratio > worst[k].ratio)) worst[k] = { ratio: x.ratio, msg: x.msg, inp }; };
const t0 = Date.now();
for (let ci = 0; ci < cases.length; ci++) {
  const inp = cases[ci];
  stats.cases++;
  let r;
  try { r = design(inp); } catch (e) {
    stats.throws++;
    const m = errMsg(e).replace(/: \w+$/, '');
    stats.throwMsgs[m] = (stats.throwMsgs[m] || 0) + 1;
    if (throwExamples.length < 15) throwExamples.push({ inp, err: errMsg(e) });
    continue;
  }
  if (!r.ok) {
    stats.refusals++;
    if (!r.reason) { stats.violationsByCode['refusalWithoutReason'] = (stats.violationsByCode['refusalWithoutReason'] || 0) + 1; }
    stats.refusalReasons[r.reason] = (stats.refusalReasons[r.reason] || 0) + 1;
    continue;
  }
  stats.designs++;
  const { v, warn } = check(inp, r);
  if (v.length) stats.casesWithViolations++;
  if (v.length || warn.length) {
    const seen = new Set<string>();
    for (const x of v) { track('V ' + x.code, x, inp); if (seen.has('v' + x.code)) continue; seen.add('v' + x.code); stats.violationsByCode[x.code] = (stats.violationsByCode[x.code] || 0) + 1; (examples[x.code] = examples[x.code] || []).length < 5 && examples[x.code].push({ inp, msg: x.msg }); }
    for (const x of warn) { track('W ' + x.code, x, inp); if (seen.has('w' + x.code)) continue; seen.add('w' + x.code); stats.warningsByCode[x.code] = (stats.warningsByCode[x.code] || 0) + 1; (warnExamples[x.code] = warnExamples[x.code] || []).length < 5 && warnExamples[x.code].push({ inp, msg: x.msg }); }
  }
}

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
