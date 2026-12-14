import { ftin, DEPTH } from './shed-engine.ts';
import type { ShedDesign, WallSeg } from './shed-engine.ts';
import { T, L, R, TW, frame, callout, dim, dimChain, textW, pickScale, SCALES, SITE_SCALES, hatch, scaleBar, north, stackDown, setObst, setLegs, getObst, getLegs } from './shed-core.ts';
import type { Box, Item, LOpt, ShedMeta, ShedSheetOpts, XY } from './shed-core.ts';
import * as B from './shed-sheets-b.ts';
const WOOD = '#e9dcc0', WOOD2 = '#d8c29a', PT = '#cfd8c4', CONC = '#ececec', RED = '#e4002b', ROOF = '#9aa3ab';
const poly = (pts: XY[], o: LOpt = {}) => `<path d="M${pts.map((p: XY) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')} Z" fill="${o.f || 'none'}" stroke="${o.c || '#111'}" stroke-width="${o.w || 1.2}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`;
const head = (x: number, y: number, t: string, sub: string) => T(x, y, t, { s: 20, w: 800 }) + (sub ? T(x, y + 20, sub, { s: 13, f: '#555' }) : '');
const sz = (s: string) => s.replace('x', '×');
const TT = 4;

const WALL_IX: Record<string, number> = { front: 0, back: 1, left: 2, right: 3 };
function opsOf(d: ShedDesign, wall: string) { const w = d.walls[WALL_IX[wall]]; return w.ops; }

function sheetSite(d: ShedDesign, meta: ShedMeta): string {
  const lot = Object.assign({ lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, shedRear: 10, shedLeft: 8, street: '' }, d.inp.lot || {});
  const LW = lot.lotW * 12, LD = lot.lotD * 12, W = d.W, Lg = d.L;
  const { k, label } = pickScale(LW, LD, 1100, 860, SITE_SCALES);
  const ox = 60 + (1100 - LW * k) / 2 + 40, oy = 120;
  const X = (x: number) => ox + x * k, Y = (y: number) => oy + y * k;
  setObst([]); setLegs(null);
  let s = head(48, 56, 'SITE PLAN', `Scale ${label}. Owner to verify lot lines and setbacks with the zoning office.`);
  s += R(X(0), Y(0), LW * k, LD * k, { w: 2, d: '14 6 3 6' });
  const hx = lot.houseL * 12, hy = LD - lot.front * 12 - lot.houseD * 12;
  s += hatch(X(hx), Y(hy), lot.houseW * 12 * k, lot.houseD * 12 * k) + TW(X(hx + lot.houseW * 6), Y(hy + lot.houseD * 6) + 5, 'EXISTING HOUSE', { a: 'middle', s: 14, w: 700 });
  const sx = lot.shedLeft * 12, sy = lot.shedRear * 12;
  s += R(X(sx), Y(sy), W * k, Lg * k, { f: '#fff', w: 2.6 }) + L(X(sx + W / 2), Y(sy), X(sx + W / 2), Y(sy + Lg), { w: 1, d: '8 5' });
  const shedName = `NEW SHED ${W / 12}' × ${Lg / 12}'`;
  if (W * k > textW(shedName, 13) + 6) s += TW(X(sx + W / 2), Y(sy + Lg / 2) + 5, shedName, { a: 'middle', s: 13, w: 700 });
  else s += callout(X(sx + W), Y(sy + Lg / 2), X(sx + W) + 40, Y(sy + Lg / 2) - 30, [shedName], { a: 'start', s: 13, bg: true });
  const doorY = d.door.side ? null : sy + Lg;
  if (doorY != null) s += L(X(sx + W / 2 - d.door.w / 2), Y(doorY) + 3, X(sx + W / 2 + d.door.w / 2), Y(doorY) + 3, { w: 4, c: RED });
  else s += L(X(sx + W) + 3, Y(sy + Lg / 2 - d.door.w / 2), X(sx + W) + 3, Y(sy + Lg / 2 + d.door.w / 2), { w: 4, c: RED });
  const tick = (x: number, y: number) => L(x - 5, y + 5, x + 5, y - 5, { w: 1.8 });
  const vx = X(sx + W / 2);
  s += L(vx, Y(0), vx, Y(sy), { w: 0.9 }) + tick(vx, Y(0)) + tick(vx, Y(sy)) + TW(vx + 8, (Y(0) + Y(sy)) / 2 + 5, `${lot.shedRear}'-0" REAR`, { s: 13 });
  const hy2 = Y(sy + Lg / 2);
  s += L(X(0), hy2, X(sx), hy2, { w: 0.9 }) + tick(X(0), hy2) + tick(X(sx), hy2) + (sx * k > 60 ? TW((X(0) + X(sx)) / 2, hy2 - 8, `${lot.shedLeft}'-0"`, { s: 13, a: 'middle' }) : TW(X(0) - 8, hy2 + 5, `${lot.shedLeft}'-0" SIDE`, { s: 13, a: 'end' }));
  const gap = hy - (sy + Lg);
  if (gap > 0) s += dim(X(sx + W + 20), Y(sy + Lg), X(sx + W + 20), Y(hy), 30, ftin(gap));
  s += dim(X(0), Y(LD), X(LW), Y(LD), 40, `${lot.lotW}'-0"`) + dim(X(LW), Y(0), X(LW), Y(LD), 40, `${lot.lotD}'-0"`);
  s += T(X(LW / 2), Y(LD) + 80, lot.street ? lot.street.toUpperCase() : 'STREET', { a: 'middle', s: 15, w: 700 });
  s += north(1310, 120) + T(1310, 170, 'Owner to orient', { a: 'middle', s: 12, f: '#555' }) + scaleBar(1120, 990, k);
  const notes = ['Detached, one-story, unheated accessory storage building.', `Footprint ${(W * Lg / 144).toFixed(0)} sq ft. Many jurisdictions exempt one-story detached`, 'accessory buildings of 200 sq ft or less from a building permit (IRC R105.2);', 'zoning setbacks and easements still apply. Check locally.', 'Red bar marks the door. Dashed line is the ridge.'];
  notes.forEach((t, i) => { s += T(60, 990 + i * 17, t, { s: 13 }); });
  return frame(d, 'A0', 'Site plan', label, s, meta);
}

function planGeo(d: ShedDesign, aw: number, ah: number, x0: number, y0: number) {
  const { k, label } = pickScale(d.W + 60, d.L + 40, aw, ah, [[0.75, '3/4"'], ...SCALES]);
  const ox = x0 + (aw - d.W * k) / 2, oy = y0 + (ah - d.L * k) / 2;
  return { k, label, X: (x: number) => ox + x * k, Y: (y: number) => oy + (d.L - y) * k };
}

const lPtsN = (d: ShedDesign) => opsOf(d, 'left').length * 2 + 2, rPtsN = (d: ShedDesign) => opsOf(d, 'right').length * 2 + 2;
function sheetPlan(d: ShedDesign, meta: ShedMeta): string {
  const W = d.W, Lg = d.L, g = planGeo(d, 760, 800, 120, 130), { X, Y, k } = g;
  setObst([]); setLegs(null);
  let s = head(48, 56, 'FLOOR AND FOUNDATION PLAN', `Scale ${g.label}`);
  s += R(X(0), Y(Lg), W * k, Lg * k, { f: CONC, w: 2.4 });
  const fw = d.footW;
  s += R(X(fw), Y(Lg - fw), (W - 2 * fw) * k, (Lg - 2 * fw) * k, { w: 1, d: '7 5' });
  const wall = (x0: number, y0: number, x1: number, y1: number) => R(X(Math.min(x0, x1)), Y(Math.max(y0, y1)), Math.abs(x1 - x0) * k, Math.abs(y1 - y0) * k, { f: '#fff', w: 1.6 });
  const cut = (wallName: string, _along?: unknown) => { const ops = opsOf(d, wallName); return ops.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o] as const); };
  const run = (wallName: string) => { const len = wallName === 'front' || wallName === 'back' ? W : Lg; const pts = [0]; for (const [a, b] of cut(wallName)) pts.push(a, b); pts.push(len); const out = []; for (let i = 0; i < pts.length; i += 2) out.push([pts[i], pts[i + 1]]); return out; };
  for (const [a, b] of run('front')) s += wall(a, 0, b, TT);
  for (const [a, b] of run('back')) s += wall(a, Lg - TT, b, Lg);
  for (const [a, b] of run('left')) s += wall(0, Math.max(a, TT), TT, Math.min(b, Lg - TT));
  for (const [a, b] of run('right')) s += wall(W - TT, Math.max(a, TT), W, Math.min(b, Lg - TT));
  const bolt = (x: number, y: number) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="3.4" fill="#111"/>`;
  d.bolts.front.forEach((x) => s += bolt(x, TT / 2)); d.bolts.back.forEach((x) => s += bolt(x, Lg - TT / 2));
  d.bolts.left.forEach((y) => s += bolt(TT / 2, y)); d.bolts.right.forEach((y) => s += bolt(W - TT / 2, y));
  for (const [a, b, o] of cut('front')) { if (o.kind === 'door') { const h = (b - a) / (d.door.w > 48 ? 2 : 1); s += `<path d="M${X(a + h)} ${Y(TT)} A ${h * k} ${h * k} 0 0 0 ${X(a)} ${Y(TT + h)}" fill="none" stroke="#111" stroke-width="0.8"/>` + L(X(a), Y(TT), X(a), Y(TT + h), { w: 1.4 }); if (d.door.w > 48) s += `<path d="M${X(b - h)} ${Y(TT)} A ${h * k} ${h * k} 0 0 1 ${X(b)} ${Y(TT + h)}" fill="none" stroke="#111" stroke-width="0.8"/>` + L(X(b), Y(TT), X(b), Y(TT + h), { w: 1.4 }); } }
  for (const side of ['left', 'right']) for (const [a, b, o] of cut(side)) {
    const x = side === 'left' ? 0 : W - TT;
    if (o.kind === 'win') s += R(X(x), Y(b), TT * k, (b - a) * k, { f: '#fff', w: 1 }) + L(X(x + TT / 2), Y(b), X(x + TT / 2), Y(a), { w: 1 });
    else { const h = (b - a) / (d.door.w > 48 ? 2 : 1); s += `<path d="M${X(W - TT)} ${Y(a + h)} A ${h * k} ${h * k} 0 0 0 ${X(W - TT - h)} ${Y(a)}" fill="none" stroke="#111" stroke-width="0.8"/>` + L(X(W - TT), Y(a), X(W - TT - h), Y(a), { w: 1.4 }); if (d.door.w > 48) s += `<path d="M${X(W - TT)} ${Y(b - h)} A ${h * k} ${h * k} 0 0 1 ${X(W - TT - h)} ${Y(b)}" fill="none" stroke="#111" stroke-width="0.8"/>` + L(X(W - TT), Y(b), X(W - TT - h), Y(b), { w: 1.4 }); }
  }
  s += L(X(W / 2), Y(Lg) - 30, X(W / 2), Y(0) + 30, { w: 0.8, d: '16 5 3 5' }) + T(X(W / 2), Y(Lg) - 36, 'RIDGE ABOVE', { a: 'middle', s: 12, f: '#555' });
  const sy = Lg * 0.62;
  const bx0 = X(0) - (lPtsN(d) > 2 ? 90 : 40) - 30, bx1 = X(W) + (rPtsN(d) > 2 ? 130 : 80) + 10;
  s += L(bx0, Y(sy), X(0) - 4, Y(sy), { w: 1.6, d: '20 6' }) + L(X(W) + 4, Y(sy), bx1, Y(sy), { w: 1.6, d: '20 6' });
  for (const x of [bx0, bx1]) s += `<circle cx="${x}" cy="${Y(sy)}" r="15" fill="#111"/>` + T(x, Y(sy) + 5, 'A', { a: 'middle', s: 15, w: 800, f: '#fff' });
  const fPts = [0, ...cut('front').flatMap(([a, b]) => [a, b]), W];
  if (fPts.length > 2) s += dimChain(fPts.map(X), Y(0), 40, fPts.slice(1).map((p, i) => ftin(p - fPts[i])), {});
  s += dim(X(0), Y(0), X(W), Y(0), fPts.length > 2 ? 90 : 40, ftin(W));
  const rPts = [0, ...cut('right').flatMap(([a, b]) => [a, b]), Lg];
  const rp = rPts.map((p) => Y(p)).reverse(), rl = rPts.slice(1).map((p, i) => ftin(p - rPts[i])).reverse();
  if (rPts.length > 2) s += dimChain(rp, X(W), 40, rl, { vert: true });
  s += dim(X(W), Y(Lg), X(W), Y(0), rPts.length > 2 ? 90 : 40, ftin(Lg));
  const lPts = [0, ...cut('left').flatMap(([a, b]) => [a, b]), Lg];
  if (lPts.length > 2) s += dimChain(lPts.map((p) => Y(p)).reverse(), X(0), -40, lPts.slice(1).map((p, i) => ftin(p - lPts[i])).reverse(), { vert: true });
  const cx = X(W) + (rPts.length > 2 ? 190 : 140);
  const items = [
    { y: Y(Lg * 0.8), x: X(W * 0.3), lines: ['4" CONCRETE SLAB', '3,500 psi air-entrained, 4" gravel base'] },
    { y: Y(Lg - fw / 2) + 40, x: X(W - fw / 2), lines: [`THICKENED EDGE ${d.footW}" WIDE`, '12" below grade, (2) #4 cont.'] },
    { y: Y(d.bolts.right[1] || Lg / 2), x: X(W - TT / 2), lines: [`½" ANCHOR BOLTS (${d.nBolts})`, `≤ 6' o.c., 9" from plate ends${d.sdcD ? ', plate washers' : ''}`] },
    { y: Y(Lg * 0.35), x: X(W - TT), lines: ['2×4 STUD WALLS @ 16" O.C.', 'PT sole plate, 7/16" OSB sheathing'] }
  ];
  if (d.win.n) items.push({ y: Y(d.win.xs[0]) + 0, x: X(W - TT / 2), lines: [`${d.win.n * (d.door.side ? 1 : 2)} WINDOW${d.win.n * (d.door.side ? 1 : 2) > 1 ? 'S' : ''} 3'-0" × 2'-0"`, `R.O. 3'-1 1/2" × 2'-1 1/2", head ${ftin(d.win.head)}`] });
  items.push({ y: d.door.side ? Y(Lg / 2) : Y(TT), x: d.door.side ? X(W - TT) : X(W / 2 + d.door.ro / 2), lines: [`${d.door.w > 48 ? 'DOUBLE' : 'SINGLE'} DOOR ${ftin(d.door.w)} × 6'-8"`, `R.O. ${ftin(d.door.ro)} × 6'-10 1/2"`] });
  s += stackDown(items, Math.min(cx, 1020), 150);
  s += T(60, 1030, `Slab top 6" above finished grade. Slope grade away. Sole plates preservative-treated (R317.1). Vapor retarder not required for an unheated accessory building (R506.2.3 Exc. 1).`, { s: 13 });
  s += T(60, 1050, `Frost protection not required: light-frame accessory building ≤ 600 sq ft, eave ≤ 10 ft (R403.1.4.1 Exc. 1). Section A on S3.`, { s: 13 });
  return frame(d, 'A1', 'Floor plan', g.label, s, meta);
}

function elevGeo(d: ShedDesign, aw: number, ah: number) {
  const tall = d.ridgeTop + d.slabUp + 20, wide = Math.max(d.W, d.L) + 2 * d.overhang + 20;
  return pickScale(wide, tall, aw, ah);
}
function roofY(d: ShedDesign, x: number) { return d.wallH + Math.max(0, d.W / 2 - Math.abs(x - d.W / 2)) * d.pitch / 12; }
function elevation(d: ShedDesign, view: string, x0: number, y0: number, k: number, title: string) {
  const isGable = view === 'front' || view === 'back', len = isGable ? d.W : d.L;
  const gy = y0, X = (x: number) => x0 + x * k, Y = (z: number) => gy - (z + d.slabUp) * k;
  let s = '';
  s += L(X(-d.overhang - 40), Y(-d.slabUp), X(len + d.overhang + 40), Y(-d.slabUp), { w: 1.6 });
  for (let x = -d.overhang - 36; x < len + d.overhang + 36; x += 14) s += L(X(x), Y(-d.slabUp), X(x - 8), Y(-d.slabUp) + 8, { w: 0.6 });
  s += R(X(0), Y(0), len * k, d.slabUp * k, { f: CONC, w: 1.2 });
  const ov = d.overhang, hh = d.heelH;
  if (isGable) {
    const eaveZ = d.wallH - ov * d.pitch / 12;
    s += poly([[X(0), Y(0)], [X(0), Y(d.wallH)], [X(d.W / 2), Y(roofY(d, d.W / 2))], [X(d.W), Y(d.wallH)], [X(d.W), Y(0)]], { f: '#f7f4ee', w: 2 });
    for (let x = 16; x < d.W; x += 16) { const top = roofY(d, x); s += L(X(x), Y(0), X(x), Y(top), { w: 0.4, c: '#bbb' }); }
    s += poly([[X(-ov), Y(eaveZ)], [X(d.W / 2), Y(d.ridgeTop)], [X(d.W + ov), Y(eaveZ)], [X(d.W + ov), Y(eaveZ + hh * 0.75)], [X(d.W / 2), Y(d.ridgeTop + hh * 0.75)], [X(-ov), Y(eaveZ + hh * 0.75)]].map((p, i): XY => p as XY), { f: ROOF, w: 1.6 });
  } else {
    const eaveZ = d.wallH - ov * d.pitch / 12;
    s += R(X(0), Y(d.wallH), len * k, d.wallH * k, { f: '#f7f4ee', w: 2 });
    for (let x = 16; x < len; x += 16) s += L(X(x), Y(0), X(x), Y(d.wallH), { w: 0.4, c: '#bbb' });
    s += poly([[X(0), Y(eaveZ)], [X(len), Y(eaveZ)], [X(len), Y(d.ridgeTop + hh * 0.75)], [X(0), Y(d.ridgeTop + hh * 0.75)]], { f: ROOF, w: 1.6 });
    for (let i = 1; i < 5; i++) { const z = eaveZ + (d.ridgeTop - eaveZ) * i / 5; s += L(X(0), Y(z), X(len), Y(z), { w: 0.5, c: '#6d757c' }); }
    s += R(X(0), Y(eaveZ), len * k, 5 * k, { f: '#fff', w: 1.2 });
  }
  const opsHere = view === 'front' ? opsOf(d, 'front') : view === 'back' ? [] : view === 'right' ? opsOf(d, 'right') : opsOf(d, 'left');
  for (const o of opsHere) {
    const c = view === 'left' ? d.L - o.c : o.c;
    if (o.kind === 'door') { const w = d.door.w; s += R(X(c - w / 2), Y(80), w * k, 80 * k, { f: '#5b6670', w: 1.4 }); if (w > 48) s += L(X(c), Y(80), X(c), Y(0), { w: 1.2, c: '#fff' }); s += `<circle cx="${X(c + (w > 48 ? -4 : w / 2 - 5))}" cy="${Y(38)}" r="2.6" fill="#fff"/>`; }
    else s += R(X(c - 18), Y(d.win.head - 1.5), 36 * k, 24 * k, { f: '#9fb4c3', w: 1.4 }) + L(X(c), Y(d.win.head - 1.5), X(c), Y(d.win.head - 25.5), { w: 1 });
  }
  s += T(X(len / 2), gy + (isGable ? 36 : 70), title, { a: 'middle', s: 16, w: 800 });
  return { s, X, Y, len };
}
function sheetElev(d: ShedDesign, meta: ShedMeta): string {
  setObst([]); setLegs(null);
  const { k, label } = elevGeo(d, 560, 320);
  let s = head(48, 56, 'EXTERIOR ELEVATIONS', `Scale ${label}`);
  const cells: [string, string, number, number][] = [['front', 'FRONT', 70, 460], ['right', 'RIGHT SIDE', 730, 460], ['back', 'BACK', 70, 930], ['left', 'LEFT SIDE', 730, 930]];
  for (const [v, t, x, y] of cells) {
    const len = v === 'front' || v === 'back' ? d.W : d.L;
    const x0 = x + 50 + (560 - len * k) / 2;
    const e = elevation(d, v, x0, y, k, `${t} ELEVATION`);
    s += e.s;
    if (v === 'front' || v === 'back') {
      s += dim(e.X(d.W), e.Y(0), e.X(d.W), e.Y(d.wallH), 50, ftin(d.wallH)) + dim(e.X(0), e.Y(-d.slabUp), e.X(0), e.Y(d.ridgeTop), -50, ftin(d.ridgeTop + d.slabUp));
      const px = e.X(d.W * 0.72), py = e.Y(roofY(d, d.W * 0.72) + d.heelH) - 30;
      s += L(px, py, px + 36, py, { w: 1 }) + L(px + 36, py, px + 36, py - 36 * d.pitch / 12, { w: 1 }) + T(px + 18, py + 15, '12', { a: 'middle', s: 12 }) + T(px + 42, py - 18 * d.pitch / 12 + 4, String(d.pitch), { s: 12 });
    } else s += dim(e.X(0), e.Y(-d.slabUp), e.X(d.L), e.Y(-d.slabUp), 34, ftin(d.L));
  }
  s += T(60, 1048, 'Siding over 7/16" OSB wall sheathing, owner choice. Asphalt shingles over underlayment (R905.2), drip edge at eaves and rakes. Heights from finished grade; slab 6" above grade.', { s: 13 });
  return frame(d, 'A2', 'Elevations', label, s, meta);
}

function sheetRoof(d: ShedDesign, meta: ShedMeta): string {
  const W = d.W, Lg = d.L, ov = d.overhang;
  const { k, label } = pickScale(W + 2 * ov + 80, Lg + 80, 820, 800);
  const ox = 120 + (820 - (W + 2 * ov) * k) / 2 + ov * k, oy = 140 + (800 - Lg * k) / 2;
  const X = (x: number) => ox + x * k, Y = (y: number) => oy + (Lg - y) * k;
  setObst([]); setLegs(null);
  let s = head(48, 56, 'ROOF FRAMING PLAN', `Scale ${label}`);
  s += R(X(-ov), Y(Lg), (W + 2 * ov) * k, Lg * k, { w: 1.6, d: '10 5' });
  s += R(X(0), Y(Lg), W * k, Lg * k, { w: 1.4 });
  const rd = 1.5;
  s += R(X(W / 2 - 0.75), Y(Lg), rd * k, Lg * k, { f: WOOD2, w: 1.2 });
  for (const y of d.rafter.ys) {
    s += R(X(-ov), Y(y + 0.75), (W / 2 + ov - 0.75) * k, 1.5 * k, { f: WOOD, w: 0.8 }) + R(X(W / 2 + 0.75), Y(y + 0.75), (W / 2 + ov - 0.75) * k, 1.5 * k, { f: WOOD, w: 0.8 });
    s += L(X(0), Y(y) + 1.5 * k + 1, X(W), Y(y) + 1.5 * k + 1, { w: 0.8, c: '#7a5c2e', d: '6 3' });
    s += `<rect x="${X(-2)}" y="${Y(y) - 3}" width="5" height="6" fill="${RED}"/><rect x="${X(W) - 3}" y="${Y(y) - 3}" width="5" height="6" fill="${RED}"/>`;
  }
  s += L(X(-ov), Y(0), X(W + ov), Y(0), { w: 2 }) + L(X(-ov), Y(Lg), X(W + ov), Y(Lg), { w: 2 });
  const ys = d.rafter.ys.map((y) => Y(y)).reverse();
  if (ys.length < 30) s += dimChain(ys.slice(0, 3), X(-ov), -40, ['16"', '16"'], { vert: true });
  s += dim(X(-ov), Y(0), X(W + ov), Y(0), 46, ftin(W + 2 * ov)) + dim(X(0), Y(0), X(W), Y(0), 86, ftin(W));
  s += dim(X(-ov), Y(Lg), X(-ov), Y(0), -90, ftin(Lg));
  const cx = X(W + ov) + 110;
  const midY = d.rafter.ys[Math.floor(d.rafter.ys.length / 2)];
  const items = [
    { y: Y(d.rafter.ys[1]) - 6, x: X(W * 0.25), lines: [`${sz(d.rafter.size)} RAFTERS @ 16" O.C.`, `No. 2, ${ftin(d.run)} horiz. span, ${ftin(d.rafter.allow)} allowed`] },
    { y: Y(Lg * 0.3), x: X(W / 2), lines: [`${sz(d.ridge)} RIDGE BOARD`, 'Rafters opposite each other (R802.3)'] },
    { y: Y(midY) + 1.5 * k + 1, x: X(W * 0.8), lines: ['2×4 RAFTER TIE AT EVERY RAFTER PAIR', `At plate, ${d.heelNails}-16d common each heel (R802.5.2)`] },
    { y: Y(d.rafter.ys[d.rafter.ys.length - 2]), x: X(W) + 1, lines: [`UPLIFT TIE EACH RAFTER, ≥ ${d.up.rafter} LB`, 'Rafter to top plate (R802.11)'] },
    { y: Y(Lg * 0.12), x: X(W + ov * 0.5), lines: [`${ov}" EAVE OVERHANG`, 'Fascia and drip edge; rakes flush'] }
  ];
  s += stackDown(items, cx, 150);
  s += T(60, 1010, `Roof sheathing: 7/16" OSB 24/16, long edge across rafters, staggered joints. 8d common (2½" × 0.131") @ 6" edges, 6" field${d.nail4 ? '; 4" at gable ends and within 48" of edges and ridge' : ''} (R602.3(1) item 31).`, { s: 13 });
  s += T(60, 1030, `Rafter span from Table R802.4.1(${{ LL20: 1, S30: 3, S50: 5, S70: 7 }[d.load]}), ceiling not attached, 10 psf dead load. Ties at the top plate, so no tie-height adjustment (R802.4.1(9)).`, { s: 13 });
  s += T(60, 1050, 'Red marks: uplift tie at each rafter, both walls. Dashed: rafter tie below.', { s: 13 });
  return frame(d, 'S1', 'Roof framing', label, s, meta);
}

function wallFrame(d: ShedDesign, wall: string, x0: number, y0: number, k: number, title: string) {
  const isGable = wall === 'front' || wall === 'back', len = isGable ? d.W : d.L, w = d.walls[WALL_IX[wall]];
  const X = (x: number) => x0 + x * k, Y = (z: number) => y0 - z * k;
  const ops = w.ops.map((o) => wall === 'left' ? { ...o, c: d.L - o.c } : o);
  let s = '';
  const top = (x: number) => isGable ? roofY(d, x) - 1 : d.wallH;
  for (const g of w.segs) { const a = wall === 'left' ? d.L - g.b : g.a, b = wall === 'left' ? d.L - g.a : g.b; if (b - a < 1) continue; const pts: XY[] = [[X(a), Y(0)], [X(b), Y(0)]]; for (let x = b; x >= a - 0.01; x -= Math.max(1, (b - a) / 20)) pts.push([X(x), Y(top(x))]); s += poly(pts, { f: '#fde8ec', c: 'none' }); }
  s += R(X(0), Y(PLATE), len * k, PLATE * k, { f: PT, w: 1 });
  if (!isGable) s += R(X(0), Y(d.wallH), len * k, 3 * k, { f: WOOD2, w: 1 });
  const inOp = (x: number) => ops.find((o) => x > o.c - o.w / 2 - 0.5 && x < o.c + o.w / 2 + 0.5);
  const studs = [];
  for (let x = 0.75; x < len - 1; x += 16) studs.push(x); studs.push(len - 0.75);
  if (!isGable) { studs.push(2.25, len - 2.25); }
  for (const x of studs) { if (inOp(x)) continue; s += R(X(x - 0.75), Y(top(x) - (isGable ? 0 : 3)), 1.5 * k, (top(x) - (isGable ? 0 : 3) - PLATE) * k, { f: WOOD, w: 0.6 }); }
  for (const o of ops) {
    const a = o.c - o.w / 2, b = o.c + o.w / 2, isDoor = o.kind === 'door';
    const kings = isDoor ? d.door.kings : d.win.kings, jacks = isDoor ? (d.door.side ? d.door.jacks : 1) : d.win.jacks;
    const hdrD = isDoor ? (d.door.side ? DEPTH['2x' + d.door.hdr.split('x')[1]] : 5.5) : DEPTH['2x' + d.win.hdr!.split('x')[1]];
    const headZ = isDoor ? o.h : d.win.head;
    for (let i = 0; i < jacks; i++) for (const [xx, sg] of [[a - 0.75 - i * 1.5, -1], [b + 0.75 + i * 1.5, 1]]) s += R(X(xx - 0.75), Y(headZ), 1.5 * k, (headZ - PLATE) * k, { f: WOOD2, w: 0.6 });
    for (let i = 0; i < kings; i++) for (const xx of [a - 0.75 - (jacks + i) * 1.5, b + 0.75 + (jacks + i) * 1.5]) s += R(X(xx - 0.75), Y(top(xx) - (isGable ? 0 : 3)), 1.5 * k, (top(xx) - (isGable ? 0 : 3) - PLATE) * k, { f: WOOD, w: 0.6 });
    const ha = a - jacks * 1.5, hb = b + jacks * 1.5;
    s += R(X(ha), Y(headZ + hdrD), (hb - ha) * k, hdrD * k, { f: WOOD2, w: 1 });
    for (let x = Math.ceil((a + 0.75) / 16) * 16 + 0.75; x < b; x += 16) { const tt = top(x) - (isGable ? 0 : 3); if (tt > headZ + hdrD + 1) s += R(X(x - 0.75), Y(tt), 1.5 * k, (tt - headZ - hdrD) * k, { f: WOOD, w: 0.6 }); }
    if (!isDoor) { s += R(X(a), Y(headZ - o.h), o.w * k, 1.5 * k, { f: WOOD2, w: 0.8 }); for (let x = Math.ceil((a + 0.75) / 16) * 16 + 0.75; x < b; x += 16) s += R(X(x - 0.75), Y(headZ - o.h - 1.5), 1.5 * k, (headZ - o.h - 1.5 - PLATE) * k, { f: WOOD, w: 0.6 }); }
    s += R(X(a), Y(headZ), o.w * k, (headZ - (isDoor ? 0 : headZ - o.h)) * k, { c: '#777', w: 0.8, d: '4 3' });
  }
  if (isGable) { s += L(X(0), Y(d.wallH), X(len / 2), Y(roofY(d, len / 2)), { w: 1.6 }) + L(X(len / 2), Y(roofY(d, len / 2)), X(len), Y(d.wallH), { w: 1.6 }); }
  s += L(X(0), Y(0), X(len), Y(0), { w: 1.6 });
  for (const xb of (d.bolts[wall as keyof typeof d.bolts] || [])) { const xx = wall === 'left' ? d.L - xb : xb; s += L(X(xx), Y(0) + 8, X(xx), Y(PLATE) - 2, { w: 1.6, c: '#111' }); }
  const pts = [0]; for (const g of w.segs) { const a = wall === 'left' ? d.L - g.b : g.a, b = wall === 'left' ? d.L - g.a : g.b; pts.push(a, b); }
  const P = [...new Set(pts.concat([len]).map((p) => Math.round(p * 8) / 8))].sort((p, q) => p - q);
  const labs = P.slice(1).map((p, i) => { const mid = (p + P[i]) / 2; const g = w.segs.find((g2: WallSeg) => { const a = wall === 'left' ? d.L - g2.b : g2.a, b = wall === 'left' ? d.L - g2.a : g2.b; return mid > a && mid < b; }); return g ? ftin(g.len) : ''; });
  s += dimChain(P.map(X), Y(0), 34, labs, { s: 13 });
  s += T(X(len / 2), Y(0) + 76, title, { a: 'middle', s: 15, w: 800 }) + T(X(len / 2), Y(0) + 94, `Braced: ${w.prov.toFixed(1)}' provided, ${w.req.toFixed(1)}' required`, { a: 'middle', s: 13 });
  return s;
}
function sheetWalls(d: ShedDesign, meta: ShedMeta): string {
  setObst([]); setLegs(null);
  const { k, label } = pickScale(Math.max(d.W, d.L) + 30, d.ridgeTop + 10, 600, 300);
  let s = head(48, 56, 'WALL FRAMING ELEVATIONS', `Scale ${label}. Viewed from outside. Pink: braced wall panels (CS-WSP).`);
  const cells: [string, string, number, number][] = [['front', 'FRONT WALL', 50, 410], ['right', 'RIGHT SIDE WALL', 720, 410], ['back', 'BACK WALL', 50, 870], ['left', 'LEFT SIDE WALL', 720, 870]];
  for (const [w, t, x, y] of cells) { const len = w === 'front' || w === 'back' ? d.W : d.L; s += wallFrame(d, w, x + (620 - len * k) / 2, y, k, t); }
  s += T(60, 1010, `Studs 2×4 @ 16" o.c., eave walls ${ftin(d.studLen)} precut; gable studs ${sz(d.gStud)} @ 16" full height to the end rafter (nonbearing, Table R602.3(5)). PT sole plate, double top plate on eave walls.`, { s: 13 });
  s += T(60, 1030, `Sheathe every wall full height incl. gable ends, above and below openings, 7/16" OSB 24/16, 8d @ 6" edges / 12" field; block all horizontal joints (R602.10.4.2, R602.10.4.4).`, { s: 13 });
  s += T(60, 1050, `${d.up.studTies ? `Stud-to-plate ties at every stud, top and bottom, rated ≥ ${d.up.studTieLb} lb (R602.3.5).` : 'Plate-to-stud nailing per Table R602.3(1) (uplift ≤ 100 plf, R602.3.5).'} Anchor bolts shown at the sole plate.`, { s: 13 });
  return frame(d, 'S2', 'Wall framing', label, s, meta);
}

function sheetSection(d: ShedDesign, meta: ShedMeta): string {
  setObst([]); setLegs(null);
  const W = d.W, ov = d.overhang;
  const tall = d.ridgeTop + d.slabUp + 30;
  const { k, label } = pickScale(W + 2 * ov + 10, tall, 800, 760);
  const ox = 90 + (800 - W * k) / 2, gy = 140 + (760 + tall * k) / 2;
  const X = (x: number) => ox + x * k, Y = (z: number) => gy - (z + d.slabUp) * k;
  let s = head(48, 56, 'BUILDING SECTION A', `Scale ${label}. Cut across the width, looking toward the back wall.`);
  const fw = d.footW, fd = 12 + d.slabUp;
  s += poly([[X(0), Y(0)], [X(W), Y(0)], [X(W), Y(-fd)], [X(W - fw), Y(-fd)], [X(W - fw - 6), Y(-4)], [X(fw + 6), Y(-4)], [X(fw), Y(-fd)], [X(0), Y(-fd)]], { f: CONC, w: 1.6 });
  s += R(X(fw + 6), Y(-4), (W - 2 * fw - 12) * k, 4 * k, { f: '#f3efe6', c: '#999', w: 0.6 });
  s += L(X(-ov - 50), Y(-d.slabUp), X(0), Y(-d.slabUp), { w: 1.6 }) + L(X(W), Y(-d.slabUp), X(W + ov + 16), Y(-d.slabUp), { w: 1.6 });
  for (const [a, b] of [[-ov - 50, 0], [W, W + ov + 16]]) for (let x = a + 4; x < b; x += 14) s += L(X(x), Y(-d.slabUp), X(x - 8), Y(-d.slabUp) + 8, { w: 0.6 });
  for (const x0 of [0, W - 3.5]) {
    s += R(X(x0), Y(PLATE), 3.5 * k, PLATE * k, { f: PT, w: 1 }) + R(X(x0), Y(d.wallH - 3), 3.5 * k, (d.wallH - 3 - PLATE) * k, { f: WOOD, w: 1 }) + R(X(x0), Y(d.wallH), 3.5 * k, 3 * k, { f: WOOD2, w: 1 });
    s += L(X(x0 + 1.75), Y(-7), X(x0 + 1.75), Y(PLATE) - 3, { w: 2 });
  }
  s += R(X(-0.4375), Y(d.wallH + 4), 0.4375 * k, (d.wallH + 4) * k, { f: '#c9a66b', w: 0.6 }) + R(X(W), Y(d.wallH + 4), 0.4375 * k, (d.wallH + 4) * k, { f: '#c9a66b', w: 0.6 });
  const dep = DEPTH[d.rafter.size], sl = d.slope, p = d.pitch / 12;
  const rz = (x: number) => d.wallH + (x <= W / 2 ? x : W - x) * p;
  const rafter = (side: number) => { const xs = side < 0 ? [-ov, W / 2 - 0.75] : [W / 2 + 0.75, W + ov]; const z0 = rz(Math.max(0, Math.min(W, xs[0]))) + (xs[0] < 0 ? xs[0] * p : 0), z1 = rz(Math.min(W, xs[1])) + (xs[1] > W ? -(xs[1] - W) * p : 0); return poly([[X(xs[0]), Y(z0)], [X(xs[1]), Y(z1)], [X(xs[1]), Y(z1 + dep * sl)], [X(xs[0]), Y(z0 + dep * sl)]], { f: WOOD, w: 1.2 }); };
  s += rafter(-1) + rafter(1);
  s += R(X(W / 2 - 0.75), Y(d.ridgeTop + 0.5), 1.5 * k, DEPTH[d.ridge] * k, { f: WOOD2, w: 1.2 });
  s += R(X(0), Y(d.wallH + 3.5), W * k, 3.5 * k, { f: WOOD2, w: 1 });
  const sh = 0.4375 * sl;
  s += L(X(-ov), Y(d.wallH - ov * p + dep * sl + sh), X(W / 2), Y(d.wallH + W / 2 * p + dep * sl + sh), { w: 3, c: '#333' }) + L(X(W / 2), Y(d.wallH + W / 2 * p + dep * sl + sh), X(W + ov), Y(d.wallH - ov * p + dep * sl + sh), { w: 3, c: '#333' });
  s += `<rect x="${X(3.5) - 2}" y="${Y(d.wallH + 2.5)}" width="5" height="${2.5 * k + 4}" fill="${RED}"/><rect x="${X(W - 3.5) - 3}" y="${Y(d.wallH + 2.5)}" width="5" height="${2.5 * k + 4}" fill="${RED}"/>`;
  s += dim(X(-ov), Y(0), X(-ov), Y(d.wallH), -22, `${ftin(d.wallH)} PLATE`);
  s += dim(X(-ov), Y(-d.slabUp), X(-ov), Y(d.ridgeTop + dep * 0), -70, `${ftin(d.ridgeTop + d.slabUp)} TO RIDGE`);
  s += dim(X(0), Y(-fd) + 0, X(W), Y(-fd), 50, ftin(W));
  const cx = X(W + ov) + 140;
  const items = [
    { y: Y(d.ridgeTop - 2), x: X(W / 2), lines: [`${sz(d.ridge)} RIDGE BOARD`, 'R802.3'] },
    { y: Y(rz(W * 0.75) + dep * sl + sh), x: X(W * 0.75), lines: ['ASPHALT SHINGLES ON UNDERLAYMENT', '7/16" OSB 24/16 roof sheathing'] },
    { y: Y(rz(W * 0.82) + dep * sl / 2), x: X(W * 0.82), lines: [`${sz(d.rafter.size)} RAFTERS @ 16" O.C.`, `${d.pitch}:12, ${ov}" overhang`] },
    { y: Y(d.wallH + 1.75), x: X(W * 0.62), lines: ['2×4 RAFTER TIE EACH PAIR', `${d.heelNails}-16d each heel (Table R802.5.2(1))`] },
    { y: Y(d.wallH + 1), x: X(W - 3.5), lines: [`UPLIFT TIE ≥ ${d.up.rafter} LB`, 'Each rafter to plate (R802.11)'] },
    { y: Y(d.wallH * 0.55), x: X(W - 1.75), lines: ['2×4 STUDS @ 16" O.C.', '7/16" OSB sheathing, siding'] },
    { y: Y(0.75), x: X(W - 1.75), lines: ['PT 2×4 SOLE PLATE', `½" anchor bolt, 7" embed${d.sdcD ? ', plate washer' : ''}`] },
    { y: Y(-2), x: X(W * 0.65), lines: ['4" SLAB, 3,500 PSI', 'On 4" gravel base'] },
    { y: Y(-fd + 4), x: X(W - fw / 2), lines: [`THICKENED EDGE ${fw}" × 12" BELOW GRADE`, '(2) #4 continuous, 3" cover'] }
  ];
  s += stackDown(items, cx, 140);
  return frame(d, 'S3', 'Section', label, s, meta);
}
const PLATE = 1.5;
export function sheets(d: ShedDesign, opts: ShedSheetOpts): { id: string; svg: string }[] {
  const list: [string, (d: ShedDesign, meta: ShedMeta) => string][] = [['A0', sheetSite], ['A1', sheetPlan], ['A2', sheetElev], ['S1', sheetRoof], ['S2', sheetWalls], ['S3', sheetSection], ['D1', B.sheetDetails], ['M1', B.sheetMaterials], ['C1', B.sheetCode]];
  return list.map(([id, fn], i) => ({ id, svg: fn(d, { ...opts, idx: i + 1, total: list.length }) }));
}
export const NAMES: Record<string, string> = { A0: 'Site', A1: 'Plan', A2: 'Elevations', S1: 'Roof', S2: 'Walls', S3: 'Section', D1: 'Details', M1: 'Materials', C1: 'Code' };
