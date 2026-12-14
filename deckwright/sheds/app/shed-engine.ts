import SHED_IRC_JSON from './shed-irc.json' with { type: 'json' };

type Row = number[];
export interface ShedIrc {
  rafters: { tables: Record<string, Record<string, Record<string, { dl10: Record<string, string> }>>> };
  heel: { slopes: number[]; spans: number[] } & Record<string, Record<string, Record<string, number[]>>>;
  uplift: { spans: number[]; speeds: number[] } & Record<string, Record<string, Record<string, Row[]>>>;
  wallSheathing: { max: Record<string, number> };
  studs: { nonbearing: Record<string, number> };
  headers: { rows: Record<string, [string, number][]> };
  kings: { n: number[]; spans: number[] };
  csPanel: { h8: [number, number][] };
  braceWind: { groups: [number, number, number][] };
  windFactors: { eaveRidge: [number, number][]; exposure: Record<string, number>; storyHeight8: number; twoLines: number; gypOmitted: number };
  braceSeismic: Record<string, [number, number]>;
  seismicFactors: { storyLE10: number; wallDL8to15: number; roofDLle15: number; gypOmitted: number };
  footing: { w: Record<string, number> };
}
export const SHED_IRC = SHED_IRC_JSON as unknown as ShedIrc;

export interface ShedInput {
  width: number; length: number; pitch: number | string; door: number | string; doorWall: string; windows: number | string;
  load: string; wind: number | string; exposure: string; sdc: string; species: string; state?: string; hill?: boolean;
  lot?: Record<string, number | string | null>;
  [k: string]: unknown;
}
export interface ShedCheck { ok: boolean; label: string; ref: string; val: string; lim: string }
export interface Opening { w: number; h: number; kind: 'door' | 'win'; c: number }
export interface WallSeg { a: number; b: number; hL: number; hR: number; len: number; min: number; ok: boolean }
export interface Wall {
  name: string; len: number; ops: Opening[]; segs: WallSeg[]; spacing: number; lineLen: number;
  reqWind: number; reqSeis: number; req: number; prov: number; nPanels: number;
}
export interface Lumber { k: string; n: number; label: string; unit: string; price: number }
export interface ShedRefusal { ok: false; reason: string; field: string }
export const DEPTH: Record<string, number> = { '2x4': 3.5, '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 };
const RSIZES = ['2x4', '2x6', '2x8', '2x10', '2x12'];
export const SPECIES: Record<string, string> = { SP: 'Southern pine', DFL: 'Douglas fir-larch', HF: 'Hem-fir', SPF: 'Spruce-pine-fir' };
export const LOADS: Record<string, string> = { LL20: 'Roof live load 20 psf (ground snow 20 psf or less)', S30: 'Ground snow 30 psf', S50: 'Ground snow 50 psf', S70: 'Ground snow 70 psf' };
export const PITCHES = [4, 5, 6, 8, 10, 12];
export const DOORS: Record<number, string> = { 36: 'Single 3\'-0"', 48: 'Single 4\'-0"', 60: 'Double 5\'-0"', 72: 'Double 6\'-0"' };
const STUD_LEN = 92.625, PLATE = 1.5, WALL_H = STUD_LEN + 3 * PLATE, SLAB_UP = 6, OVERHANG = 12;
const WIN = { w: 36, h: 24, ro: [37.5, 25.5], head: 82.5 };
const PRICE: Record<string, number> = { '2x4x8': 4.2, '2x4x10': 6.1, '2x4x12': 7.4, '2x4x14': 8.9, '2x4x16': 10.2, '2x4x18': 12.4, '2x4x20': 14.1, '2x6x8': 7.1, '2x6x10': 9.4, '2x6x12': 11.2, '2x6x14': 13.6, '2x6x16': 15.4, '2x8x10': 13.1, '2x8x12': 15.6, '2x8x14': 18.4, '2x8x16': 21.2, '2x10x12': 20.9, '2x10x14': 24.6, '2x10x16': 28.1, '2x12x12': 26.4, '2x12x16': 35.9, 'pt2x4x8': 6.2, 'pt2x4x10': 7.8, 'pt2x4x12': 9.3, 'pt2x4x16': 12.6, osb: 17.9, conc: 165, gravel: 48, rebar: 9.6, bolt: 2.3, washer: 0.9, tie: 1.6, stud_tie: 1.4, shingle: 38, felt: 32, drip: 9.8, nails8: 42, nails16: 48, door: 0 };
export const ftin = (inch: number): string => { const r = Math.round(inch * 8) / 8; let f = Math.floor(r / 12), i = r - f * 12; const whole = Math.floor(i), fr = i - whole; const fs = fr ? ({ 0.125: ' 1/8', 0.25: ' 1/4', 0.375: ' 3/8', 0.5: ' 1/2', 0.625: ' 5/8', 0.75: ' 3/4', 0.875: ' 7/8' } as Record<number, string>)[fr] || '' : ''; return `${f}'-${whole}${fs}"`; };
const ft = (s: string | undefined): number => { if (!s || s === 'Note b') return 26 * 12 + 0.01; const [a, b] = s.split('-').map(Number); return a * 12 + b; };
function interp(xs: number[], ys: number[], x: number): number | null { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return null; }
const stockFor = (len: number): number | null => [96, 120, 144, 168, 192, 216, 240].find((s) => s >= len) || null;

function refuse(reason: string, field: string): ShedRefusal { return { ok: false, reason, field }; }

export function design(inp: ShedInput) {
  const J = SHED_IRC;
  const W = Math.round(inp.width) * 12, Lg = Math.round(inp.length) * 12, pitch = Number(inp.pitch);
  const load = inp.load, sp = inp.species, V = Number(inp.wind), exp = inp.exposure, sdc = inp.sdc;
  if (inp.state === 'FL') return refuse('Florida requires plans sealed by a licensed design professional. Not available here.', 'state');
  if (load === 'over') return refuse('Ground snow over 70 psf is outside the IRC rafter tables. An engineer is needed.', 'load');
  if (!LOADS[load]) return refuse('Pick a snow load.', 'load');
  if (!(V > 0) || V >= 140) return refuse('Wind 140 mph or more is outside IRC prescriptive bracing (R602.10). An engineer is needed.', 'wind');
  if (exp === 'D') return refuse('Exposure D is outside the IRC header-stud table (R602.7.5). An engineer is needed.', 'exposure');
  if (exp === 'C' && V >= 130) return refuse('Exposure C at 130 mph or more is outside the IRC header-stud table (R602.7.5). An engineer is needed.', 'wind');
  if (sdc === 'E') return refuse('Seismic Design Category E is outside the IRC. An engineer is needed.', 'sdc');
  if (inp.hill) return refuse('Hilltop, ridge or escarpment sites need a wind speed-up check (R301.2.1.5). An engineer is needed.', 'hill');
  if (W < 72 || W > 192) return refuse('Width must be 6 to 16 ft.', 'width');
  if (Lg < 72 || Lg > 240) return refuse('Length must be 6 to 20 ft.', 'length');
  if (!PITCHES.includes(pitch)) return refuse('Pick a roof pitch.', 'pitch');
  if (!SPECIES[sp]) return refuse('Pick a lumber species.', 'species');
  const checks: ShedCheck[] = [];
  const chk = (ok: unknown, label: string, ref: string, val: string, lim: string) => checks.push({ ok: !!ok, label, ref, val, lim });

  const sp_ = 16;
  const run = W / 2 - 0.75;
  const tab = J.rafters.tables[load]['16'][sp].dl10;
  const rSize = RSIZES.find((s) => ft(tab[s]) >= run);
  if (!rSize) return refuse('No rafter size in the IRC table spans this width at this load. Narrow the shed.', 'width');
  const rAllow = ft(tab[rSize]);
  chk(rAllow >= run, `Rafter ${rSize.replace('x', '×')} No. 2 ${SPECIES[sp]} @ 16" o.c., horizontal span`, 'Table R802.4.1(' + ({ LL20: 1, S30: 3, S50: 5, S70: 7 } as Record<string, number>)[load] + ')', ftin(run), ftin(rAllow));
  const ridgeIdx = RSIZES.indexOf(rSize) + 1;
  const slope = Math.hypot(12, pitch) / 12;
  const plumb = DEPTH[rSize] * slope;
  const ridge = RSIZES.slice(ridgeIdx).find((s) => DEPTH[s] >= plumb);
  if (!ridge) return refuse('Ridge board would need to be deeper than a 2×12 at this pitch. Lower the pitch or narrow the shed.', 'pitch');
  chk(DEPTH[ridge] >= plumb, `Ridge board ${ridge.replace('x', '×')} not less than rafter plumb cut`, 'R802.3', `${plumb.toFixed(1)}"`, `${DEPTH[ridge]}"`);
  const rise = (W / 2) * pitch / 12;
  const heelH = DEPTH[rSize] * slope - 0;
  const ridgeTop = WALL_H + rise + heelH;
  const rafterLen = (run + OVERHANG) * slope + 2;
  const rStock = rafterLen <= 192 ? stockFor(rafterLen) : null;
  if (!rStock) return refuse('Rafters would be longer than 16 ft. Lower the pitch or narrow the shed.', 'pitch');

  const heelRows = J.heel.slopes, hs = String([...heelRows].reverse().find((s: number) => s <= pitch));
  const spanCol = J.heel.spans.findIndex((s: number) => W / 12 <= s);
  const heelNails = J.heel['16'][load][hs][spanCol];
  chk(true, `Rafter tie 2×4 @ 16" o.c. at plate, ${heelNails}-16d common per heel joint`, 'R802.5.2.2, Table R802.5.2(1)', `${hs}:12 row, ${J.heel.spans[spanCol]}' span`, `${heelNails} nails`);
  const tieStock = stockFor(W + 2);

  const uExp = J.uplift[exp] ? exp : 'C';
  const pk = pitch >= 5 ? 'ge5' : 'lt5';
  const uSpans: number[] = J.uplift.spans, uSpeeds: number[] = J.uplift.speeds;
  const vEff = Math.max(110, V);
  const at = (sp2: string): number => { const rows = J.uplift[uExp][sp2][pk]; const bySpan = rows.map((r) => interp(uSpeeds, r, vEff)!); return interp(uSpans, bySpan, Math.max(12, W / 12))!; };
  const upRafter = Math.ceil(at('16') / 5) * 5, upPlf = at('12');
  chk(true, `Rafter-to-plate uplift tie at every rafter, rated ${upRafter} lb or more`, 'R802.11, Table R802.11', `${upRafter} lb`, 'rated tie');
  const studTies = upPlf > 100;
  chk(true, studTies ? `Wall uplift ${Math.round(upPlf)} plf > 100: stud-to-plate ties top and bottom at every stud` : `Wall uplift ${Math.round(upPlf)} plf ≤ 100: nailing per Table R602.3(1)`, 'R602.3.5', `${Math.round(upPlf)} plf`, '100 plf');
  const studTieLb = studTies ? Math.ceil(upPlf * 16 / 12 / 5) * 5 : 0;

  chk(V <= J.wallSheathing.max[exp], 'Wall sheathing 7/16" OSB 24/16, 8d @ 6"/12", studs 16" o.c.', 'Table R602.3(3)', `${V} mph, Exp ${exp}`, `${J.wallSheathing.max[exp]} mph`);
  chk(true, 'Eave-wall studs 2×4 @ 16" o.c., bearing, roof only', 'Table R602.3(5)', ftin(STUD_LEN), "10'-0\"");
  const gableMax = WALL_H - 3 + rise;
  const gStud = gableMax <= J.studs.nonbearing['2x4'] * 12 ? '2x4' : gableMax <= J.studs.nonbearing['2x6'] * 12 ? '2x6' : null;
  if (!gStud) return refuse('Gable-end studs would be over 20 ft. Lower the pitch.', 'pitch');
  chk(true, `Gable-end studs ${gStud.replace('x', '×')} @ 16" o.c., full height to rake, nonbearing`, 'Table R602.3(5)', ftin(gableMax), gStud === '2x4' ? "14'-0\"" : "20'-0\"");

  const door = Number(inp.door), doorRO = door + 2, doorROH = 82.5;
  if (!DOORS[door]) return refuse('Pick a door.', 'door');
  const nWin = Math.max(0, Math.min(2, Number(inp.windows) || 0));
  const hCol = (W / 12 <= 12 ? 0 : 1) + ({ LL20: 0, S30: 0, S50: 3, S70: 6 } as Record<string, number>)[load];
  const hdrSizes = Object.keys(J.headers.rows);
  const winHdr = nWin ? hdrSizes.find((s) => ft(J.headers.rows[s][hCol][0]) >= WIN.ro[0]) ?? null : null;
  const winJacks = winHdr ? J.headers.rows[winHdr][hCol][1] : 0;
  if (nWin && !winHdr) return refuse('No header in the IRC table spans the window at this load.', 'windows');
  if (nWin && winHdr) chk(true, `Window header ${winHdr.replace('x', '×')}, ${winJacks} jack stud each end`, 'Table R602.7(1)', ftin(WIN.ro[0]), J.headers.rows[winHdr][hCol][0].replace('-', "'-") + '"');
  const kingN = (span: number): number => J.kings.n[J.kings.spans.findIndex((s) => span / 12 <= s)];
  const winKings = nWin ? kingN(WIN.ro[0]) : 0, doorKings = kingN(doorRO);
  const doorSide = inp.doorWall === 'side';
  let doorHdr = '2-2x6', doorJacks = 1;
  if (doorSide) { const dh = hdrSizes.find((s) => ft(J.headers.rows[s][hCol][0]) >= doorRO); if (!dh) return refuse('No header in the IRC table spans this door in a side wall at this load. Pick a narrower door.', 'door'); doorHdr = dh; doorJacks = J.headers.rows[doorHdr][hCol][1]; }
  if (doorSide) chk(true, `Door header ${doorHdr.replace('x', '×')} (bearing wall), ${doorJacks} jack, ${doorKings} full-height stud${doorKings > 1 ? 's' : ''} each end`, 'Table R602.7(1), Table R602.7.5', ftin(doorRO), J.headers.rows[doorHdr][hCol][0].replace('-', "'-") + '"');
  else chk(true, `Door header 2-2×6 on edge (nonbearing wall), ${doorKings} full-height stud${doorKings > 1 ? 's' : ''} each end`, 'R602.7.4, Table R602.7.5', ftin(doorRO), "flat 2×4 permitted");

  const panelMin = (h: number) => interp(J.csPanel.h8.map((r) => r[0]), J.csPanel.h8.map((r) => r[1]), h)!;
  const walls: Wall[] = [];
  const winXs: number[] = [];
  if (nWin) { const g = (Lg - nWin * WIN.ro[0]) / (nWin + 1); for (let i = 0; i < nWin; i++) winXs.push(Math.round(g * (i + 1) + WIN.ro[0] * (i + 0.5))); }
  const mkWall = (name: string, len: number, ops: Opening[], spacing: number, lineLen: number): Wall => {
    const segs: WallSeg[] = []; let x = 0, prevH = 0;
    const sorted = ops.slice().sort((a, b) => a.c - b.c);
    for (const o of sorted) { const a = o.c - o.w / 2; segs.push({ a: x, b: a, hL: prevH, hR: o.h } as WallSeg); x = a + o.w; prevH = o.h; }
    segs.push({ a: x, b: len, hL: prevH, hR: 0 } as WallSeg);
    for (const s of segs) { s.len = s.b - s.a; s.min = Math.max(24, panelMin(Math.max(s.hL, s.hR))); s.ok = s.len >= s.min; }
    return { name, len, ops: sorted, segs, spacing, lineLen } as Wall;
  };
  const dOp = { w: doorRO, h: doorROH, kind: 'door' as const };
  const front = mkWall(doorSide ? 'Front wall' : 'Front (door) wall', W, doorSide ? [] : [{ ...dOp, c: W / 2 }], Lg, W);
  const back = mkWall('Back wall', W, [], Lg, W);
  const wOps = winXs.map((c): Opening => ({ c, w: WIN.ro[0], h: WIN.ro[1], kind: 'win' }));
  const left = mkWall('Left side wall', Lg, wOps, W, Lg);
  const right = mkWall(doorSide ? 'Right side (door) wall' : 'Right side wall', Lg, doorSide ? [{ ...dOp, c: Lg / 2 }] : wOps, W, Lg);
  walls.push(front, back, left, right);
  const grp = J.braceWind.groups.find((g) => V <= g[0]);
  const vgrp = (V <= 115 ? J.braceWind.groups.find((g) => g[0] === 115) : grp)!;
  const riseFt = (ridgeTop - WALL_H) / 12;
  const fER = interp(J.windFactors.eaveRidge.map((r) => r[0]), J.windFactors.eaveRidge.map((r) => r[1]), riseFt)!;
  const fW = J.windFactors.exposure[exp] * fER * J.windFactors.storyHeight8 * J.windFactors.twoLines * J.windFactors.gypOmitted;
  const seis = ['D0', 'D1', 'D2'].includes(sdc) ? J.braceSeismic[sdc] : null;
  const fS = J.seismicFactors.storyLE10 * J.seismicFactors.wallDL8to15 * J.seismicFactors.roofDLle15 * J.seismicFactors.gypOmitted;
  for (const w of walls) {
    const sFt = Math.max(10, w.spacing / 12);
    w.reqWind = interp([10, 20], [vgrp[1], vgrp[2]], sFt)! * fW;
    w.reqSeis = seis ? interp([10, 20], seis, Math.max(10, w.lineLen / 12))! * fS : 0;
    w.req = Math.max(w.reqWind, w.reqSeis);
    w.prov = w.segs.filter((s) => s.ok).reduce((a, s) => a + s.len, 0) / 12;
    w.nPanels = w.segs.filter((s) => s.ok).length;
    const cornersOk = w.segs[0].ok && w.segs[w.segs.length - 1].ok;
    chk(w.prov >= w.req, `${w.name}: braced length (CS-WSP)`, 'R602.10.3, Tables R602.10.3(1)–(4)', `${w.prov.toFixed(1)}' provided`, `${w.req.toFixed(1)}' required`);
    chk(w.segs.every((s) => s.ok || s.len <= 0) && cornersOk, `${w.name}: every sheathed segment meets minimum panel length, panel at each corner`, 'Table R602.10.5, R602.10.7', w.segs.map((s) => `${Math.round(s.len)}"`).join(' / '), w.segs.map((s) => `${Math.round(s.min)}"`).join(' / '));
    chk(w.len / 12 <= 16 ? (w.nPanels >= 2 || w.prov >= 4) : w.nPanels >= 2, `${w.name}: number of braced wall panels`, 'R602.10.2.3', `${w.nPanels}`, w.len / 12 <= 16 ? '2, or 1 at 48"+' : '2');
  }
  for (const w of walls) {
    const segOk = w.segs.every((s) => s.ok), lenOk = w.prov >= w.req, nOk = w.len / 12 <= 16 ? (w.nPanels >= 2 || w.prov >= 4) : w.nPanels >= 2;
    if (segOk && lenOk && nOk) continue;
    const need = Math.ceil(Math.max(...w.segs.map((s) => s.min)));
    if (w === right && doorSide) return refuse(`The ${Lg / 12}' side wall can't fit a ${door / 12}' door plus a ${need}" braced panel on each side (R602.10.5). Pick a narrower door or a longer shed.`, 'door');
    if (w === front) return refuse(`The ${W / 12}' front wall can't fit a ${door / 12}' door plus a ${need}" braced panel on each side (R602.10.5). Pick a narrower door, a wider shed, or put the door in a side wall.`, 'door');
    if (!nOk && nWin === 0) return refuse(`Side walls over 16 ft need two braced panels (R602.10.2.3). Add a window to each side, or shorten the shed.`, 'windows');
    return refuse(`The ${Lg / 12}' side walls are too short for ${nWin} window${nWin > 1 ? 's' : ''} and the braced panels between them (R602.10.5). Use fewer windows or a longer shed.`, 'windows');
  }
  const fW_ = J.footing.w[load];
  chk(true, `Thickened slab edge ${fW_}" wide, 12" below undisturbed grade`, 'Table R403.1(1), R403.1.4', `${fW_}"`, `${fW_}" min`);
  chk(W * Lg / 144 <= 600 && (SLAB_UP + WALL_H) <= 120, 'Frost protection not required: light-frame accessory structure ≤ 600 sq ft, eave ≤ 10 ft', 'R403.1.4.1 Exc. 1', `${(W * Lg / 144).toFixed(0)} sq ft, eave ${ftin(SLAB_UP + WALL_H)}`, "600 sq ft, 10'-0\"");
  chk(true, 'Slab 4" (3-1/2" min), 3,500 psi air-entrained, on 4" gravel base', 'R506.1, R506.2.2, Table R402.2', '4"', '3-1/2"');
  const sdcD = !!seis;
  const boltsWall = (len: number, ops: Opening[]) => { const segs: [number, number][] = []; let x = 0; for (const o of ops.filter((q) => q.kind === 'door')) { segs.push([x, o.c - o.w / 2]); x = o.c + o.w / 2; } segs.push([x, len]); const out: number[] = []; for (const [a, b] of segs) { const n = Math.max(2, Math.ceil((b - a - 24) / 72) + 1); for (let i = 0; i < n; i++) out.push(a + 9 + (b - a - 18) * i / (n - 1)); } return out; };
  const bolts = { front: boltsWall(W, front.ops), back: boltsWall(W, []), left: boltsWall(Lg, []), right: boltsWall(Lg, right.ops) };
  const nBolts = Object.values(bolts).reduce((a, b) => a + b.length, 0);
  chk(true, `${nBolts} anchor bolts ½" × 10", 7" embed, ≤ 6' o.c., 2 per plate piece, 9" from ends${sdcD ? ', 3"×3"×0.229" plate washers' : ''}`, sdcD ? 'R403.1.6, R403.1.6.1, R602.11.1' : 'R403.1.6', '6\'-0" max', '6\'-0"');
  const nail4 = (exp === 'B' && V > 130) || (exp === 'C' && V > 110);
  chk(true, `Roof sheathing 7/16" OSB 24/16 at 16" o.c., 8d @ 6" edge / 6" field${nail4 ? ', 4" at gable ends and within 4\' of edges and ridge' : ''}`, 'Table R503.2.1.1(1), Table R602.3(1) item 31', '100 psf allowable', 'roof load');

  const nRafPairs = Math.floor(Lg / 16) + 1;
  const rafterYs = Array.from({ length: nRafPairs }, (_, i) => Math.min(i * 16, Lg - 0.75));
  if (Lg - rafterYs[rafterYs.length - 1] > 1.5) rafterYs.push(Lg - 0.75);
  rafterYs[0] = 0.75;
  const studXs = (len: number) => { const a: number[] = []; for (let x = 0.75; x < len - 1; x += 16) a.push(x); a.push(len - 0.75); return a; };

  const lumber: Lumber[] = [];
  const add = (k: string, n: number, label: string, unit?: string) => { if (n > 0) lumber.push({ k, n, label, unit: unit || 'ea', price: PRICE[k] || 0 }); };
  const studsEave = 2 * (studXs(Lg).length + 2 + nWin * (2 * winKings + 2 * winJacks + 3)), studsGable = 2 * Math.ceil(W / 16 + 3) + 2 * doorKings + 2;
  add('2x4x8', studsEave + (gStud === '2x4' ? 0 : 0), '2×4×8 studs (eave walls, jacks, kings)');
  const gLen = stockFor(gableMax + 6) || 192;
  add(`${gStud}x${gLen / 12}`, studsGable, `${gStud.replace('x', '×')}×${gLen / 12} gable-end studs (cut to rake)`);
  add('pt2x4x16', Math.ceil(2 * (W + Lg) / 192) + 1, 'PT 2×4×16 sole plates (ground-contact rated)');
  add(Lg > 192 ? '2x4x12' : `2x4x${stockFor(Lg)! / 12}`, Lg > 192 ? 8 : 4, `2×4×${Lg > 192 ? 12 : stockFor(Lg)! / 12} double top plates, eave walls${Lg > 192 ? ' (splices lapped 24" min, R602.3(1) item 14)' : ''}`);
  add(`${rSize}x${rStock / 12}`, rafterYs.length * 2, `${rSize.replace('x', '×')}×${rStock / 12} rafters`);
  add(`${ridge}x${Math.min(16, stockFor(Lg + 2 * 0)! / 12 || 16)}`, Lg > 192 ? 2 : 1, `${ridge.replace('x', '×')} ridge board`);
  add(`2x4x${tieStock! / 12}`, rafterYs.length, `2×4×${tieStock! / 12} rafter ties`);
  if (winHdr) add(`2x${winHdr.split('x')[1]}x8`, nWin * 2, `${winHdr.replace('x', '×')} window headers (2 per window)`);
  add(`2x${doorHdr.split('x')[1]}x8`, 2, `${doorHdr.replace('x', '×')} door header (2 pieces)`);
  add('2x4x16', 2 + 2, '2×4 fascia nailers / sub-fascia, blocking');
  const wallArea = 2 * (W + Lg) * WALL_H / 144 + 2 * (W * rise / 2) / 144;
  const roofArea = 2 * ((run + OVERHANG + 0.75) * slope) * (Lg + 2) / 144;
  add('osb', Math.ceil(wallArea / 32 * 1.1), '7/16" OSB 24/16 wall sheathing, 4×8');
  add('osb', Math.ceil(roofArea / 32 * 1.1), '7/16" OSB 24/16 roof sheathing, 4×8');
  const conc = ((W * Lg / 144) * (4 / 12) + 2 * (W + Lg) / 12 * (fW_ / 12) * ((12 + SLAB_UP - 4) / 12)) / 27;
  add('conc', Math.ceil(conc * 1.1 * 4) / 4, 'Ready-mix concrete, 3,500 psi air-entrained, cu yd (incl. 10% waste)', 'cu yd');
  add('gravel', Math.ceil(W * Lg / 144 * (4 / 12) / 27 * 1.15 * 4) / 4, 'Gravel base, crushed stone, 4" deep (incl. 15% compaction)', 'cu yd');
  add('rebar', Math.ceil(2 * 2 * (W + Lg) / 12 / 20 * 1.15), '#4 rebar, 20 ft (2 bars around the edge)');
  add('bolt', nBolts, '½" × 10" anchor bolts, nut and washer');
  if (sdcD) add('washer', nBolts, '3" × 3" × 0.229" plate washers');
  add('tie', rafterYs.length * 2, `Rafter-to-plate uplift ties, rated ≥ ${upRafter} lb`);
  if (studTies) add('stud_tie', 2 * (studXs(Lg).length * 2 + studXs(W).length * 2), `Stud-to-plate ties, rated ≥ ${studTieLb} lb`);
  add('shingle', Math.ceil(roofArea / 33.3 * 1.1), 'Asphalt shingles, bundles');
  add('felt', Math.ceil(roofArea / 400) + 0, 'Underlayment roll, 400 sq ft');
  add('drip', Math.ceil(2 * (Lg + 2 * run) / 120), 'Drip edge, 10 ft');
  add('nails8', 1, '8d common nails 2½" × 0.131", 30 lb box', 'box');
  add('nails16', 1, '16d common nails 3½" × 0.162", 30 lb box', 'box');
  const total = lumber.reduce((a, m) => a + m.n * m.price, 0);

  return {
    ok: true as const, inp, W, L: Lg, pitch, rise, run, slope, load, species: sp, V, exp, sdc, sdcD,
    rafter: { size: rSize, allow: rAllow, stock: rStock, len: rafterLen, ys: rafterYs }, ridge, heelNails, heelRow: hs,
    tie: { stock: tieStock }, up: { rafter: upRafter, plf: upPlf, studTies, studTieLb }, gStud, gableMax,
    door: { w: door, ro: doorRO, roh: doorROH, kings: doorKings, side: doorSide, hdr: doorHdr, jacks: doorJacks }, win: { n: nWin, xs: winXs, hdr: winHdr, jacks: winJacks, kings: winKings, ...WIN },
    walls, wallH: WALL_H, studLen: STUD_LEN, slabUp: SLAB_UP, overhang: OVERHANG, ridgeTop, heelH, footW: fW_, bolts, nBolts, nail4,
    studXs, fW, fS, fER, vgrp, seis, mats: lumber, total, checks
  };
}
export type ShedDesign = Exclude<ReturnType<typeof design>, ShedRefusal>;
