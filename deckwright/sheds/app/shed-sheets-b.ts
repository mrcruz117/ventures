import { ftin, DEPTH, SPECIES } from './shed-engine.ts';
import type { ShedDesign, WallSeg } from './shed-engine.ts';
import { T, L, R, TW, panel, frame, callout, dim, textW, esc, setObst, setLegs } from './shed-core.ts';
import type { LOpt, ShedMeta, XY } from './shed-core.ts';
const WOOD = '#e9dcc0', WOOD2 = '#d8c29a', PT = '#cfd8c4', CONC = '#ececec', RED = '#e4002b';
const fit = (t: string, sz: number, w: number) => Math.max(12, Math.min(sz, sz * w / textW(t, sz)));
function wrap(t: string, sz: number, w: number) {
  const words = String(t).replace(/(\d) (\d\/\d)/g, '$1\u00a0$2').split(' '), out = []; let cur = '';
  for (const wd of words) { const n = cur ? cur + ' ' + wd : wd; if (textW(n, sz) > w && cur) { out.push(cur); cur = wd; } else cur = n; }
  if (cur) out.push(cur); return out;
}
const poly = (pts: XY[], o: LOpt = {}) => `<path d="M${pts.map((p: XY) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')} Z" fill="${o.f || 'none'}" stroke="${o.c || '#111'}" stroke-width="${o.w || 1.2}"/>`;
const dot = (x: number, y: number, r = 2.6, f = '#111') => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${f}"/>`;
const sz = (s: string) => s.replace('x', '×');
function gravel(x: number, y: number, w: number, h: number) {
  let o = R(x, y, w, h, { f: '#f6f3ea', w: 0.8 });
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < w * h / 70; i++) o += `<circle cx="${(x + 2 + rnd() * (w - 4)).toFixed(1)}" cy="${(y + 2 + rnd() * (h - 4)).toFixed(1)}" r="${(0.8 + rnd() * 1.4).toFixed(1)}" fill="none" stroke="#888" stroke-width="0.6"/>`;
  return o;
}
function earth(x1: number, y: number, x2: number, h: number) {
  let o = ''; for (let x = x1; x < x2 - 6; x += 14) o += L(x, y + 2, x + 8, y + 10, { w: 0.6, c: '#777' });
  return o + L(x1, y, x2, y, { w: 1.6 });
}
function note(x: number, y: number, lines: string[], s = 12.5) { return lines.map((t, i) => T(x, y + i * (s + 4), t, { s, w: i === 0 ? 700 : 400 })).join(''); }
function lead(x1: number, y1: number, x2: number, y2: number) { return L(x1, y1, x2, y2, { w: 0.8 }) + dot(x1, y1, 2.4); }

function sheetDetails(d: ShedDesign, meta: ShedMeta): string {
  setObst(null); setLegs(null);
  const PW = 430, PH = 495, gx = 50, gy = 35;
  const P = (i: number) => [gx + (i % 3) * (PW + 12), gy + Math.floor(i / 3) * (PH + 12)];
  let s = '';
  { // 1 slab edge
    const [x, y] = P(0); let b = ''; const k = 6.2;
    const fw = d.footW, xo = x + 112, grade = y + 250, top = grade - 6 * k, bot = grade + 12 * k, sb = top + 4 * k;
    const xr = x + 286;
    b += earth(x + 18, grade, xo, 0) + T(x + 22, grade + 26, 'GRADE', { s: 12, w: 700 });
    b += gravel(xo + (fw + 4) * k, sb, xr - xo - (fw + 4) * k, 4 * k);
    b += poly([[xo, top], [xr, top], [xr, sb], [xo + (fw + 4) * k, sb], [xo + fw * k, sb + 4 * k], [xo + fw * k, bot], [xo, bot]], { f: CONC, w: 1.6 });
    b += L(xr, top - 4, xr, sb + 4 * k + 4, { w: 1, d: '6 4' });
    for (const yy of [top + 3 * k, bot - 3 * k]) b += dot(xo + fw * k / 2, yy, 3.6);
    const sx = xo, plH = 1.5 * k, plW = 3.5 * k;
    b += R(sx, top - plH, plW, plH, { f: PT, w: 1.2 });
    b += R(sx, y + 40, plW, top - plH - (y + 40), { f: WOOD, w: 1.2 });
    b += R(sx - 0.44 * k, y + 40, 0.44 * k, top - y - 40 + 1.0 * k, { f: '#bfa77d', w: 0.8 });
    const bx = sx + plW / 2;
    b += L(bx, top - plH - 0.8 * k, bx, top + 6.4 * k, { w: 2.6 }) + L(bx, top + 6.4 * k, bx + 2.2 * k, top + 6.4 * k, { w: 2.6 });
    b += R(bx - (d.sdcD ? 1.5 : 0.7) * k, top - plH - 0.5 * k, (d.sdcD ? 3 : 1.4) * k, 0.4 * k, { f: '#111' });
    b += R(bx - 0.5 * k, top - plH - 1.1 * k, 1 * k, 0.6 * k, { f: '#555', w: 0.6 });
    b += dim(xo, bot, xo + fw * k, bot, 26, `${fw}"`, { s: 12.5 });
    b += dim(xo, grade, xo, bot, -30, '12"', { s: 12.5 });
    b += dim(xo, top, xo, grade, -30, '6"', { s: 12.5 });
    const cx = x + 300;
    b += lead(bx, top - plH - 1.2 * k, cx - 6, y + 46) + note(cx, y + 42, d.sdcD ? ['½" × 10" BOLT', '7" embed, ≤ 6\' o.c.', '3"×3"×0.229"', 'plate washer'] : ['½" × 10" BOLT', '7" embed, ≤ 6\' o.c.', 'nut and washer']);
    b += lead(sx + plW - 2, top - plH / 2, cx - 6, y + 132) + note(cx, y + 128, ['PT 2×4 SOLE', 'PLATE (R317.1)']);
    b += lead(xr - 24, top + 2 * k, cx - 6, y + 196) + note(cx, y + 192, ['4" SLAB', '3,500 psi, air-', 'entrained 5–7%']);
    b += lead(xr - 24, sb + 2 * k, cx - 6, y + 276) + note(cx, y + 272, ['4" GRAVEL', 'BASE. No vapor', 'retarder req\'d', '(R506.2.3 Exc. 1)']);
    b += lead(xo + fw * k / 2 + 4, bot - 3 * k, cx - 6, y + 370) + note(cx, y + 366, ['(2) #4 CONT.', '1 top, 1 bottom', '3" cover']);
    b += T(x + 18, y + 430, `Edge ${fw}" wide, 12" below undisturbed grade. No frost`, { s: 12 }) + T(x + 18, y + 446, 'protection required (R403.1.4.1 Exc. 1).', { s: 12 });
    s += panel(x, y, PW, PH, 1, 'THICKENED SLAB EDGE', b);
  }
  { // 2 heel joint
    const [x, y] = P(1); let b = '';
    const t = d.pitch / 12, Dv = DEPTH[d.rafter.size] * Math.hypot(12, d.pitch) / 12;
    const k = 5;
    const xo = x + 150, xi = xo + 3.5 * k, yp = y + 250, xL = xo - 12 * k - 0.44 * k;
    const xR = Math.min(x + PW - 12, xi + (yp - y - 34 - Dv * k) / t);
    const yb = (X: number) => yp - (X - xi) * t;
    b += R(xo, yp, 3.5 * k, 3 * k, { f: WOOD2 }) + L(xo, yp + 1.5 * k, xi, yp + 1.5 * k, { w: 0.8 });
    b += R(xo, yp + 3 * k, 3.5 * k, y + 440 - yp - 3 * k, { f: WOOD });
    b += R(xo - 0.44 * k, yp - 0.2 * k, 0.44 * k, y + 440 - yp + 0.2 * k, { f: '#bfa77d', w: 0.8 });
    b += R(xo, yp - 3.5 * k, x + PW - 12 - xo, 3.5 * k, { f: '#f4ead8', w: 1 });
    b += poly([[xL, yb(xL) - Dv * k], [xR, yb(xR) - Dv * k], [xR, yb(xR)], [xi, yp], [xo, yp], [xo, yb(xo)], [xL, yb(xL)]], { f: WOOD, w: 1.4 });
    b += L(xL, yb(xL) - Dv * k - 2, xR, yb(xR) - Dv * k - 2, { w: 2 });
    for (let i = 0; i < Math.min(d.heelNails, 10); i++) b += dot(xi + 14 + (i % 5) * 9, yp - 1.1 * k - Math.floor(i / 5) * 8, 1.8);
    b += `<path d="M${xi + 2} ${yp + 2.2 * k} L${xi + 2} ${yp - 0.2} L${xi + 8} ${yp - 0.2 - 6 * t - 2} L${xi + 8} ${yp - 0.2 - 22}" fill="none" stroke="${RED}" stroke-width="2.6"/>`;
    b += dim(xL, yb(xL) + 20, xo - 0.44 * k, yb(xL) + 20, 26, '12"', { s: 12.5 });
    const rm = xi + (xR - xi) * 0.35;
    b += lead(rm, yb(rm) - Dv * k / 2, x + 150, y + 82) + note(x + 22, y + 46, [`${sz(d.rafter.size)} RAFTER @ 16" o.c.`, `${d.pitch}:12, birdsmouth. 7/16" OSB,`, 'shingles per R905.2']);
    const ty = y + 274, cx = xi + 56;
    b += lead(xi + 70, yp - 1.75 * k, cx + 30, ty) + note(cx + 36, ty + 4, ['2×4 RAFTER TIE', `${d.heelNails}-16d common per heel`, 'Table R802.5.2(1)']);
    b += lead(xi + 3, yp + 1.6 * k, cx + 30, ty + 66) + note(cx + 36, ty + 70, ['UPLIFT TIE AT EACH', `rafter, rated ≥ ${d.up.rafter} lb`, 'R802.11']);
    b += lead(xo + 1.75 * k, yp + 1.5 * k, cx + 30, ty + 124) + note(cx + 36, ty + 128, d.up.studTies ? ['DOUBLE 2×4 TOP PLATE', 'Stud ties top & bottom', `≥ ${d.up.studTieLb} lb (R602.3.5)`] : ['DOUBLE 2×4 TOP PLATE', 'Nailed per R602.3(1);', `uplift ${Math.round(d.up.plf)} plf ≤ 100`]);
    s += panel(x, y, PW, PH, 2, 'HEEL JOINT AND UPLIFT', b);
  }
  { // 3 ridge
    const [x, y] = P(2); let b = '';
    const t = d.pitch / 12, Dr = DEPTH[d.rafter.size], Dv = Dr * Math.hypot(12, d.pitch) / 12, Rd = DEPTH[d.ridge];
    const k = Math.min(9.5, 250 / (Math.max(Rd, Dv + 20 * t)));
    const cx = x + PW / 2, ytop = y + 50, half = 0.75 * k, w = 20 * k;
    b += R(cx - half, ytop, 1.5 * k, Rd * k, { f: WOOD2, w: 1.4 });
    for (const sg of [-1, 1]) {
      const xa = cx + sg * half, xb = cx + sg * (half + w);
      const ya = ytop + 0.3 * k, yb = ya + w * t;
      b += poly([[xa, ya], [xb, yb], [xb, yb + Dv * k], [xa, ya + Dv * k]], { f: WOOD, w: 1.4 });
      b += L(xa, ya - 2, xb, yb - 2, { w: 2 });
    }
    const yl = y + 330;
    b += lead(cx, ytop + Math.max(Rd * k - 12, Rd * k * 0.75), x + 110, yl - 14) + note(x + 22, yl, [`${sz(d.ridge)} RIDGE BOARD`, 'Not less than rafter', 'plumb cut, R802.3']);
    const ax = cx + half + w * 0.7;
    b += lead(ax, ytop + w * 0.7 * t + Dv * k * 0.5, x + PW - 120, yl - 14) + note(x + PW - 190, yl, [`${sz(d.rafter.size)} RAFTERS`, 'Opposite each other', 'at the ridge']);
    b += note(x + 22, y + 398, ['FASTENING, R602.3(1) ITEM 7'], 13);
    b += T(x + 22, y + 420, 'Toe nail 4-16d box (3½"×0.135") or 3-10d common (3"×0.148"),', { s: 12 }) + T(x + 22, y + 436, 'or end nail 2-16d common (3½"×0.162") or 3-16d box.', { s: 12 });
    s += panel(x, y, PW, PH, 3, 'RIDGE', b);
  }
  { // 4 corner plan
    const [x, y] = P(3); let b = ''; const k = 5.6, len = 50;
    const ox = x + 90, oy = y + 92;
    const brk = (x1: number, y1: number, vert: boolean) => vert ? `<path d="M${x1 - 8} ${y1} L${x1 + 3.5 * k + 8} ${y1}" stroke="#111" stroke-width="0.8" stroke-dasharray="4 3"/>` : `<path d="M${x1} ${y1 - 8} L${x1} ${y1 + 3.5 * k + 8}" stroke="#111" stroke-width="0.8" stroke-dasharray="4 3"/>`;
    b += R(ox, oy, len * k, 3.5 * k, { f: '#fbf6ec', w: 0.8 }) + R(ox, oy, 3.5 * k, len * k, { f: '#fbf6ec', w: 0.8 });
    const stud = (sx: number, sy: number, w: number, h: number) => R(sx, sy, w * k, h * k, { f: WOOD2, w: 1 });
    b += stud(ox, oy, 3.5, 1.5) + stud(ox, oy + 1.5 * k, 1.5, 3.5) + stud(ox + 3.5 * k, oy, 1.5, 3.5);
    for (let i = 1; i * 16 < len - 2; i++) b += stud(ox + (i * 16) * k, oy, 1.5, 3.5) + stud(ox, oy + (i * 16) * k, 3.5, 1.5);
    b += brk(ox + len * k, oy, false) + brk(ox, oy + len * k, true);
    b += L(ox - 0.44 * k, oy - 0.44 * k, ox + len * k, oy - 0.44 * k, { w: 2.6, c: RED }) + L(ox - 0.44 * k, oy - 0.44 * k, ox - 0.44 * k, oy + len * k, { w: 2.6, c: RED });
    b += dim(ox, oy, ox + 24 * k, oy, -34, '24" MIN', { s: 12.5 }) + dim(ox, oy, ox, oy + 24 * k, -34, '24" MIN', { s: 12.5 });
    const ax = ox + 34 * k;
    b += lead(ax, oy - 0.44 * k, ax + 6, oy + 60) + note(ax + 12, oy + 64, ['7/16" OSB 24/16', 'Continuous, wraps', 'corner. 8d @ 6"/12"', 'Table R602.3(3)']);
    b += lead(ox + 2.5 * k, oy + 3 * k, ox + 80, oy + 150) + note(ox + 86, oy + 154, ['CORNER: 3 STUDS', '16d common @ 16"', 'or 16d box @ 12"']);
    b += note(x + 22, y + 396, ['CS-WSP END CONDITION, R602.10.7'], 13);
    b += T(x + 22, y + 418, 'Full-height panel ≥ 24" each side of every corner. Sheathe', { s: 12 }) + T(x + 22, y + 434, 'all walls, gable ends, above and below openings. Block', { s: 12 }) + T(x + 22, y + 450, 'all horizontal panel joints.', { s: 12 });
    s += panel(x, y, PW, PH, 4, 'CORNER BRACING (PLAN)', b);
  }
  { // 5 openings
    const [x, y] = P(4); let b = ''; const k = 2.45;
    const H = d.wallH || 97.125, base = y + 330;
    const frameE = (x0: number, ro: number, roh: number, sill: number, hdrD: number, jacks: number, kings: number, nb?: number) => {
      let o = '', w = ro + 2 * 1.5 * (jacks + kings);
      o += R(x0, base - 1.5 * k, w * k, 1.5 * k, { f: PT, w: 0.8 });
      o += R(x0, base - H * k, w * k, 1.5 * k, { f: WOOD2, w: 0.8 }) + R(x0, base - (H - 1.5) * k, w * k, 1.5 * k, { f: WOOD2, w: 0.8 });
      let xx = x0;
      for (let i = 0; i < kings; i++) { o += R(xx, base - (H - 3) * k, 1.5 * k, (H - 4.5) * k, { f: WOOD, w: 0.8 }); xx += 1.5 * k; }
      const jl = xx; for (let i = 0; i < jacks; i++) { o += R(xx, base - (roh + 1.5) * k, 1.5 * k, (roh) * k, { f: WOOD2, w: 0.8 }); xx += 1.5 * k; }
      const rx = xx; xx += ro * k;
      const xr2 = x0 + w * k;
      let xk = xr2; for (let i = 0; i < kings; i++) { xk -= 1.5 * k; o += R(xk, base - (H - 3) * k, 1.5 * k, (H - 4.5) * k, { f: WOOD, w: 0.8 }); }
      for (let i = 0; i < jacks; i++) { xk -= 1.5 * k; o += R(xk, base - (roh + 1.5) * k, 1.5 * k, roh * k, { f: WOOD2, w: 0.8 }); }
      const hy = base - (roh + 1.5 + hdrD) * k;
      o += R(jl, hy, xk + jacks * 1.5 * k - jl, hdrD * k, { f: '#c9a978', w: 1.2 });
      const top = base - (H - 3) * k;
      for (let cxp = rx + 12 * k; cxp < rx + ro * k - 6; cxp += 16 * k) if (hy - top > 4) o += R(cxp, top, 1.5 * k, hy - top, { f: WOOD, w: 0.6 });
      if (sill) { const sy = base - (roh - sill + 1.5) * k - (roh - sill) * 0; const syy = base - (sill + 1.5) * k; o += R(rx, syy, ro * k, 1.5 * k, { f: WOOD2, w: 0.8 }); for (let cxp = rx + 12 * k; cxp < rx + ro * k - 6; cxp += 16 * k) o += R(cxp, base - (sill) * k, 1.5 * k, (sill - 1.5) * k, { f: WOOD, w: 0.6 }); }
      return { o, w, hy, jl, xr2 };
    };
    const dH = d.door.side ? DEPTH['2x' + d.door.hdr.split('x')[1]] : 5.5;
    const dW = (d.door.ro + 3 * (d.door.jacks + d.door.kings)) * k, dx0 = d.win.n > 0 ? x + 24 : x + (PW - dW) / 2;
    const door = frameE(dx0, d.door.ro, d.door.roh, 0, dH, d.door.jacks, d.door.kings);
    b += door.o + T(dx0 + door.w * k / 2, base + 22, `DOOR, ${ftin(d.door.ro)} R.O.`, { s: 12.5, w: 700, a: 'middle' });
    let wx = dx0 + door.w * k + 26;
    if (d.win.n > 0) {
      const wH = DEPTH['2x' + d.win.hdr!.split('x')[1]];
      const win = frameE(wx, d.win.ro[0], d.win.head, d.win.head - d.win.ro[1], wH, d.win.jacks, d.win.kings);
      b += win.o + T(wx + win.w * k / 2, base + 22, `WINDOW, ${ftin(d.win.ro[0])} R.O.`, { s: 12.5, w: 700, a: 'middle' });
    }
    const ny = base + 50;
    b += note(x + 22, ny, d.door.side
      ? [`DOOR HEADER ${sz(d.door.hdr)}, bearing wall`, `${d.door.jacks} jack + ${d.door.kings} king stud${d.door.kings > 1 ? 's' : ''} each end. Table R602.7(1), R602.7.5`]
      : [`DOOR HEADER 2-2×6 on edge, nonbearing gable wall`, `(R602.7.4 allows flat 2×4). ${d.door.kings} king stud${d.door.kings > 1 ? 's' : ''} + 1 jack each end, R602.7.5`]);
    if (d.win.n > 0) b += note(x + 22, ny + 42, [`WINDOW HEADER ${sz(d.win.hdr!)}, bearing wall`, `${d.win.jacks} jack + ${d.win.kings} king stud${d.win.kings > 1 ? 's' : ''} each end. Table R602.7(1), R602.7.5`]);
    else b += T(x + 22, ny + 42, 'No windows.', { s: 12.5 });
    s += panel(x, y, PW, PH, 5, 'OPENING FRAMING', b);
  }
  { // 6 fastening schedule
    const [x, y] = P(5); let b = '';
    const rows = [
      ['Rafter to plate (item 6)', '3-10d common or 3-16d box toe nails; 2 one side, 1 opposite'],
      ['Rafter to ridge (item 7)', 'Toe 3-10d common or 4-16d box; or end 2-16d common'],
      ['Rafter tie at heel', `${d.heelNails}-16d common, Table R802.5.2(1)`],
      ['Corner studs (item 9)', '16d common @ 16" o.c. or 16d box @ 12" o.c.'],
      ['Top plates (item 13)', '16d common @ 16" o.c. or 10d box @ 12" o.c.'],
      ['Plate splice (item 14)', '8-16d common each side of joint, 24" lap'],
      ['Plate to stud (item 17)', 'End 2-16d common, or toe 4-8d common'],
      ['Plate laps (item 18)', '2-16d common face nail at corners'],
      ['Roof sheathing (item 31)', `8d common @ 6" edge, 6" field${d.nail4 ? '; 4" at gable ends and within 48" of edges and ridge' : ''}`],
      ['Wall sheathing, R602.3(3)', '8d common @ 6" edges, 12" field']
    ];
    const c1 = x + 16, c2 = x + 166, cw = PW - 166 - 12;
    let yy = y + 34;
    b += T(c1, yy, 'CONNECTION', { s: 12, w: 800 }) + T(c2, yy, 'FASTENERS, TABLE R602.3(1)', { s: 12, w: 800 }) + L(x + 12, yy + 7, x + PW - 12, yy + 7, { w: 1.4 });
    yy += 24;
    for (const [a, f] of rows) {
      const la = wrap(a, 12, 146), lf = wrap(f, 12, cw);
      const n = Math.max(la.length, lf.length);
      la.forEach((t, i) => { b += T(c1, yy + i * 14, t, { s: 12, w: 700 }); });
      lf.forEach((t, i) => { b += T(c2, yy + i * 14, t, { s: 12 }); });
      yy += (n - 1) * 14 + 9; b += L(x + 12, yy, x + PW - 12, yy, { w: 0.4, c: '#999' }); yy += 16;
    }
    b += T(c1, yy + 2, 'Common: 8d 2½"×0.131", 10d 3"×0.148", 16d 3½"×0.162".', { s: 12, f: '#444' }) + T(c1, yy + 17, 'Box: 16d 3½"×0.135". Hot-dip galvanized at PT lumber.', { s: 12, f: '#444' });
    s += panel(x, y, PW, PH, 6, 'KEY FASTENING SCHEDULE', b);
  }
  return frame(d, 'D1', 'Details', 'Not to scale', s, meta);
}

function sheetMaterials(d: ShedDesign, meta: ShedMeta): string {
  setObst(null); setLegs(null);
  let s = T(60, 70, 'MATERIALS', { s: 24, w: 800 }) + T(60, 94, `${d.mats.length} line items for a ${d.W / 12}' × ${d.L / 12}' shed. Sample prices. Check your local yard.`, { s: 14, f: '#555' });
  const x0 = 60, xQ = 110, xU = 120, xI = 190, xP = 800, xE = 880;
  let y = 140;
  s += T(xQ, y, 'QTY', { s: 13, w: 700, a: 'end' }) + T(xU, y, 'UNIT', { s: 13, w: 700 }) + T(xI, y, 'ITEM', { s: 13, w: 700 }) + T(xP, y, 'UNIT $', { s: 13, w: 700, a: 'end' }) + T(xE, y, 'EXT. $', { s: 13, w: 700, a: 'end' });
  s += L(x0, y + 9, xE, y + 9, { w: 1.6 });
  const rh = Math.min(30, (900 - 140) / (d.mats.length + 2));
  for (const m of d.mats) {
    y += rh;
    const ext = m.n * m.price;
    s += T(xQ, y, String(m.n), { s: 14, a: 'end' }) + T(xU, y, m.unit, { s: 13, f: '#555' }) + T(xI, y, m.label, { s: fit(m.label, 14, xP - 70 - xI) });
    s += T(xP, y, m.price ? m.price.toFixed(2) : '—', { s: 14, a: 'end' }) + T(xE, y, m.price ? Math.round(ext).toLocaleString() : '—', { s: 14, a: 'end' });
    s += L(x0, y + rh * 0.35, xE, y + rh * 0.35, { w: 0.4, c: '#bbb' });
  }
  y += rh + 14;
  s += L(x0, y - 18, xE, y - 18, { w: 1.6 }) + T(xI, y + 4, 'ESTIMATED MATERIALS (SAMPLE PRICES)', { s: 15, w: 800 }) + T(xE, y + 4, `$${Math.round(d.total).toLocaleString()}`, { s: 20, w: 800, a: 'end' });
  // cut list
  const cx = 940, bw = 400; let cy = 140;
  s += T(cx, cy - 10, 'CUT LIST', { s: 18, w: 800 }); cy += 18;
  const tieStock = d.tie.stock || 216;
  const items: [string, number | null, number, number, string][] = [
    [`RAFTERS ${sz(d.rafter.size)}`, 2 * d.rafter.ys.length, d.rafter.stock, d.rafter.len, 'Plumb cut at ridge, birdsmouth, 12" tail'],
    ['RAFTER TIES 2×4', d.rafter.ys.length, tieStock, d.W, 'Full width, face-nailed to each rafter pair'],
    [`RIDGE ${sz(d.ridge)}`, d.L > 192 ? 2 : 1, d.L > 192 ? 192 : Math.max(96, [96, 120, 144, 168, 192].find((q) => q >= d.L) || 192), d.L > 192 ? d.L / 2 : d.L, d.L > 192 ? 'Two pieces, splice over a rafter pair' : 'One piece'],
    ['EAVE-WALL STUDS 2×4', null, 96, d.studLen, 'Precut 92⅝" studs'],
    [`GABLE STUDS ${sz(d.gStud)}`, null, [96, 120, 144, 168, 192, 240].find((q) => q >= d.gableMax + 6) || 240, d.gableMax, 'Longest at ridge; cut each to rake']
  ];
  const sc = bw / 240;
  for (const [t, n, st, cut, nt] of items) {
    s += T(cx, cy + 14, t, { s: 14, w: 800 }) + T(cx + bw + 10, cy + 14, n ? `× ${n}` : '', { s: 14, w: 700, a: 'end' });
    cy += 24;
    s += R(cx, cy, st * sc, 20, { f: '#f4ead8', w: 0.8 }) + R(cx, cy, Math.min(cut, st) * sc, 20, { f: '#c9a978', w: 0.8 });
    s += T(cx + Math.min(cut, st) * sc / 2, cy + 15, ftin(cut), { s: 12.5, a: 'middle', w: 700 });
    s += T(cx, cy + 40, `${st / 12}' stock. ${nt}.`, { s: 12.5, f: '#444' });
    cy += 66;
  }
  s += T(cx, cy + 6, 'Bars drawn to one scale, 20 ft full width.', { s: 12.5, f: '#555' });
  return frame(d, 'M1', 'Materials', null, s, meta);
}

function sheetCode(d: ShedDesign, meta: ShedMeta): string {
  setObst(null); setLegs(null);
  let s = T(60, 66, 'CODE COMPLIANCE', { s: 24, w: 800 }) + T(60, 90, 'Every member and connection checked against 2021 IRC prescriptive tables, from the inputs on this sheet.', { s: 14, f: '#555' });
  const xs = [60, 124, 780, 1030, 1215], ws = [60, 650, 248, 183, 135];
  let y = 124;
  ['', 'CHECK', 'CODE', 'VALUE', 'LIMIT'].forEach((c, i) => { s += T(xs[i], y, c, { s: 13, w: 700 }); });
  s += L(60, y + 9, 1350, y + 9, { w: 1.6 });
  y += 10;
  const fs = 12.5;
  for (const c of d.checks) {
    const cell = (t: string, w: number): [string[], number] => { const f = fit(t, fs, w); return textW(t, f) <= w ? [[t], f] : [wrap(t, 12, w), 12]; };
    const cs = [cell(c.label, ws[1] - 10), cell(c.ref, ws[2] - 10), cell(String(c.val), ws[3] - 10), cell(String(c.lim), ws[4] - 6)];
    const n = Math.max(...cs.map((q) => q[0].length)), rh = 5 + n * 13.5;
    const by = y + 3;
    s += `<rect x="${xs[0]}" y="${by}" width="50" height="15" fill="${c.ok ? '#111' : RED}"/>` + T(xs[0] + 25, by + 12, c.ok ? 'PASS' : 'FAIL', { s: 12, w: 800, a: 'middle', f: '#fff' });
    cs.forEach(([lines, f], i) => lines.forEach((t: string, j: number) => { s += T(xs[i + 1], y + 15 + j * 13.5, t, { s: f, w: i === 1 ? 700 : 400 }); }));
    y += rh + 3;
    s += L(60, y, 1350, y, { w: 0.4, c: '#aaa' });
  }
  y += 30;
  const by0 = y;
  s += T(60, y, 'WALL BRACING, METHOD CS-WSP', { s: 15, w: 800 });
  y += 24;
  const bx = [60, 250, 340, 430, 520, 610];
  ['WALL LINE', 'WIND', 'SEISMIC', 'REQ\'D', 'PROVIDED', 'PANELS'].forEach((c, i) => { s += T(bx[i], y, c, { s: 12, w: 700 }); });
  s += L(60, y + 7, 680, y + 7, { w: 1.2 });
  for (const w of d.walls) {
    y += 18;
    s += T(bx[0], y, w.name, { s: fit(w.name, 13, 180) }) + T(bx[1], y, `${w.reqWind.toFixed(1)}'`, { s: 13 }) + T(bx[2], y, w.reqSeis ? `${w.reqSeis.toFixed(1)}'` : '—', { s: 13 }) + T(bx[3], y, `${w.req.toFixed(1)}'`, { s: 13, w: 700 }) + T(bx[4], y, `${w.prov.toFixed(1)}'`, { s: 13, w: 700 }) + T(bx[5], y, String(w.nPanels), { s: 13 });
  }
  y += 22;
  const fl = [`Wind factor ${d.fW.toFixed(3)}: exposure ${d.exp} ${(d.fW / (d.fER * 0.9 * 1.4)).toFixed(2)} × eave-to-ridge ${d.fER.toFixed(2)} × 8' story 0.90 × no interior gypsum 1.40.`, d.seis ? `Seismic factor ${d.fS.toFixed(2)}: no interior gypsum 1.5. Tables R602.10.3(1)–(4).` : 'SDC A–C detached: wind bracing governs. Tables R602.10.3(1), (2).'];
  for (const t of fl) for (const ln of wrap(t, 12, 620)) { s += T(60, y, ln, { s: 12, f: '#333' }); y += 15; }
  let ny = by0;
  const nx = 720, nw = 620;
  s += T(nx, ny, 'GENERAL NOTES', { s: 15, w: 800 }); ny += 22;
  const notes = [
    'Prescriptive design per 2021 IRC from owner-supplied inputs. Not engineered. Not sealed.',
    'Owner confirms ground snow, wind speed, exposure and seismic category with the building department before building.',
    'Unheated accessory storage building. No habitable use, no plumbing.',
    'Many jurisdictions exempt one-story detached accessory buildings of 200 sq ft or less from a building permit (IRC R105.2). Zoning setbacks still apply. Check locally.',
    'Roof covering: asphalt shingles over underlayment per R905.2, roof dead load 10 psf max.',
    'Sole plates and any wood within 6" of grade: pressure-treated (R317.1). Hardware galvanized for PT contact.',
    'Lumber No. 2 or better, ' + SPECIES[d.species] + '. Walls sheathed on all exterior faces, gable ends included.'
  ];
  notes.forEach((t, i) => { const ls = wrap(`${i + 1}. ${t}`, 12, nw); ls.forEach((ln, j) => { s += T(nx + (j ? 16 : 0), ny, ln, { s: 12, w: i === 0 ? 700 : 400 }); ny += 15; }); ny += 3; });
  return frame(d, 'C1', 'Code compliance', null, s, meta);
}
export { sheetDetails, sheetMaterials, sheetCode };
