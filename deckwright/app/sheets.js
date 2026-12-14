(function (root) {
const { ftin, DEPTH } = root.Deck;
const SW = 1700, SH = 1100, TB = 1390;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SCALES = [[0.5, '1/2"'], [0.375, '3/8"'], [0.25, '1/4"'], [0.1875, '3/16"'], [0.125, '1/8"']];
const SITE_SCALES = [[0.125, '1/8"'], [0.09375, '3/32"'], [0.0625, '1/16"'], [0.05, '1" = 20\''], [0.0333, '1" = 30\'']];
function pickScale(wIn, hIn, aw, ah, list = SCALES) {
  for (const [s, n] of list) { const k = s * 100 / 12; if (wIn * k <= aw && hIn * k <= ah) return { k, label: `${n} = 1'-0"` }; }
  const [s, n] = list[list.length - 1]; return { k: s * 100 / 12, label: `${n} = 1'-0"` };
}
const T = (x, y, t, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.s || 15}" ${o.a ? `text-anchor="${o.a}"` : ''} ${o.w ? `font-weight="${o.w}"` : ''} ${o.r ? `transform="rotate(${o.r} ${x.toFixed(1)} ${y.toFixed(1)})"` : ''} fill="${o.f || '#111'}">${esc(t)}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.c || '#111'}" stroke-width="${o.w || 1.2}" ${o.d ? `stroke-dasharray="${o.d}"` : ''}/>`;
const R = (x, y, w, h, o = {}) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${o.f || 'none'}" stroke="${o.c || '#111'}" stroke-width="${o.w ?? 1.2}" ${o.d ? `stroke-dasharray="${o.d}"` : ''}/>`;
const textW = (t, sz) => String(t).length * sz * 0.56 + 6;
let OBST = null, LEGS = null;
function segHits(x1, y1, x2, y2, b, pad = 4) { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2); for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; if (x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + pad) return true; } return false; }
function segX(a, b) { const d = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); const d1 = d(b[0], b[1], a[0]), d2 = d(b[0], b[1], a[1]), d3 = d(a[0], a[1], b[0]), d4 = d(a[0], a[1], b[1]); return d1 * d2 < 0 && d3 * d4 < 0; }
function dimChain(pts, base, off, labels, o = {}) {
  const sz = o.s || 15, sg = off >= 0 ? 1 : -1, v = !!o.vert, at = (Array.isArray(base) ? base[0] : base) + off;
  const bs = Array.isArray(base) ? base : pts.map(() => base);
  const P = (a, b) => v ? [b, a] : [a, b];
  const ln = (a1, b1, a2, b2, w) => { const [x1, y1] = P(a1, b1), [x2, y2] = P(a2, b2); return L(x1, y1, x2, y2, { w }); };
  let s = '';
  pts.forEach((q, i) => { const b0 = bs[i]; if (Math.abs(at - b0) > 8) s += ln(q, b0 + sg * 6, q, at + sg * 6, 0.8); s += v ? L(at - 5, q + 5, at + 5, q - 5, { w: 1.8 }) : L(q - 5, at + 5, q + 5, at - 5, { w: 1.8 }); });
  s += ln(pts[0], at, pts[pts.length - 1], at, 0.9);
  const tiers = [[]];
  const free = (t, a, b) => (tiers[t] || []).every(([c, d2]) => b < c - 4 || a > d2 + 4);
  const segs = [];
  const clr = (c, wl) => { const [x, y] = P(c, at - sz * 0.6), hw = v ? sz * 0.575 : wl / 2, hh = v ? wl / 2 : sz * 0.575; if (LEGS && LEGS.some((l) => segHits(l[0], l[1], l[2], l[3], [x - hw, y - hh, x + hw, y + hh], 3))) return false; if (!OBST) return true; return OBST.every((b) => x + hw + 3 < b[0] || x - hw - 3 > b[2] || y + hh + 3 < b[1] || y - hh - 3 > b[3]); };
  for (let i = 0; i < pts.length - 1; i++) { const lab = labels[i]; if (lab == null || lab === '') continue; const a = Math.min(pts[i], pts[i + 1]), b = Math.max(pts[i], pts[i + 1]); segs.push({ lab, a, b, m: (a + b) / 2, w: textW(lab, sz), i }); }
  for (const g of segs) if (g.b - g.a >= g.w + 8) { g.t = 0; tiers[0].push([g.m - g.w / 2, g.m + g.w / 2]); }
  const last = segs.length - 1;
  for (const g of segs) { if (g.t != null) continue; const ends = []; if (g.i === 0) ends.push(pts[0] <= pts[1] ? 'a' : 'b'); if (g.i === pts.length - 2) ends.push(pts[pts.length - 1] >= pts[pts.length - 2] ? 'b' : 'a'); for (const e of ends) { const out = e === 'b' ? g.b + 10 : g.a - 10 - g.w; if (free(0, out, out + g.w) && clr(out + g.w / 2, g.w)) { g.t = 0; g.out = out; tiers[0].push([out, out + g.w]); break; } } }
  for (const g of segs) if (g.t == null) { let t = 1, lo = g.m - g.w / 2, hi = g.m + g.w / 2; while (!free(t, lo, hi)) t++; g.t = t; (tiers[t] = tiers[t] || []).push([lo, hi]); }
  for (const g of segs) {
    const bg = (cx, cy) => { const [x, y] = P(cx, cy), w = v ? sz * 1.15 : g.w, h = v ? g.w : sz * 1.15; if (OBST) OBST.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); return `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#fff"/>`; };
    if (g.t === 0 && g.out != null) { const c = g.out + g.w / 2; s += ln(g.out < g.a ? g.out + g.w : g.b, at, g.out < g.a ? g.a : g.out, at, 0.9) + bg(c, at - sz * 0.6) + (v ? T(at - 7, c, g.lab, { a: 'middle', s: sz, r: -90 }) : T(c, at - 6, g.lab, { a: 'middle', s: sz })); continue; }
    if (g.t === 0 && LEGS) { const fits = (m) => { const [x, y] = P(m, at - sz * 0.6), hw = v ? sz * 0.6 : g.w / 2, hh = v ? g.w / 2 : sz * 0.6; return !LEGS.some((l) => segHits(l[0], l[1], l[2], l[3], [x - hw, y - hh, x + hw, y + hh], 3)); }; if (!fits(g.m)) { let bm = null; for (let m = g.a + g.w / 2 + 4; m <= g.b - g.w / 2 - 4; m += 2) if (fits(m) && (bm == null || Math.abs(m - g.m) < Math.abs(bm - g.m))) bm = m; if (bm != null) g.m = bm; } }
    if (g.t === 0) { s += bg(g.m, at - sz * 0.6) + (v ? T(at - 7, g.m, g.lab, { a: 'middle', s: sz, r: -90 }) : T(g.m, at - 6, g.lab, { a: 'middle', s: sz })); continue; }
    const d0 = sg * (6 + (g.t - 1) * (sz + 6)), tc = at + d0 + sg * (sz * 0.5 + 2);
    s += ln(g.m, at, g.m, at + d0 + sg * 2, 0.7) + bg(g.m, tc);
    s += v ? T(tc + 5, g.m, g.lab, { a: 'middle', s: sz, r: -90 }) : T(g.m, tc + sz * 0.36, g.lab, { a: 'middle', s: sz });
  }
  return s;
}
function dim(x1, y1, x2, y2, off, label, o = {}) {
  const horiz = Math.abs(y2 - y1) < 0.01;
  return horiz ? dimChain([x1, x2], y1, off, [label], o) : dimChain([y1, y2], x1, off, [label], { ...o, vert: true });
}
function callout(x, y, tx, ty, lines, o = {}) {
  const a = o.a || (tx < x ? 'end' : 'start');
  const sh = a === 'end' ? 10 : -10;
  let s = L(x, y, tx + sh, ty, { w: 0.9 }) + L(tx + sh, ty, tx, ty, { w: 0.9 }) + `<circle cx="${x}" cy="${y}" r="3" fill="#111"/>`;
  const dx = a === 'end' ? -4 : 4;
  lines.forEach((t, i) => { const yy = ty + 5 + i * (o.s ? o.s + 3 : 18), sz = o.s || 14.5; if (o.bg) { const w = textW(t, sz) + (i ? 0 : 8); s += `<rect x="${a === 'end' ? tx + dx - w : tx + dx - 2}" y="${yy - sz}" width="${w}" height="${sz + 4}" fill="#fff"/>`; } s += T(tx + dx, yy, t, { a, s: sz, w: i ? 400 : 700 }); });
  return s;
}
function stackDown(items, x0, minY) {
  items.sort((a, b) => a.y - b.y);
  let last = minY, o = '';
  for (const it of items) { const ty = Math.max(it.ty ?? it.y, last); if (LEGS) LEGS.push([it.x, it.y, x0 - 10, ty]); o += callout(it.x, it.y, x0, ty, it.lines, { a: 'start' }); last = ty + it.lines.length * 18 + 20; }
  return o;
}
function stack(items, x0, minY, obst) {
  const clearH = (c) => !(obst || []).some((b) => segHits(c[0], c[1], x0 - 10, c[1], b));
  const H = (it) => it.lines.length * 18 + 20;
  const placed = items.filter((it) => !it.cands);
  for (const it of items.filter((q) => q.cands)) {
    const ys = [...new Set(it.cands.filter(clearH).map((c) => c[1]))];
    const cost = (y) => Math.abs(y - it.y) + (placed.some((f) => y < f.y + H(f) && f.y < y + H(it)) ? 1000 : 0);
    if (ys.length) it.y = ys.reduce((m, y) => cost(y) < cost(m) ? y : m);
    placed.push(it);
  }
  items.sort((a, b) => a.y - b.y);
  const cl = [];
  for (const it of items) {
    cl.push({ its: [it], top: it.y, h: H(it) });
    while (cl.length > 1) {
      const b = cl[cl.length - 1], a = cl[cl.length - 2];
      if (a.top + a.h <= b.top) break;
      const its = a.its.concat(b.its); let off = 0, sum = 0;
      for (const q of its) { sum += q.y - off; off += H(q); }
      cl.splice(cl.length - 2, 2, { its, top: sum / its.length, h: off });
    }
    for (let i = 0; i < cl.length; i++) { const c = cl[i], lim = i ? cl[i - 1].top + cl[i - 1].h : minY; if (c.top < lim) c.top = lim; }
  }
  for (let i = 0; i < cl.length; i++) { const c = cl[i], lim = i ? cl[i - 1].top + cl[i - 1].h : minY; if (c.top < lim) c.top = lim; let off = 0; for (const q of c.its) { q._ty = c.top + off; off += H(q); } }
  let o = '', prevEnd = minY;
  const legs = [];
  for (const [ii, it] of items.entries()) {
    const nx = items[ii + 1], lo = Math.max(prevEnd, it._ty - 120), hi = Math.max(lo, nx ? nx._ty - H(it) : it._ty + 120);
    const cands = it.cands || (it.xs || [it.x]).map((x) => [x, it.y]);
    const ok = (c, ty) => { const sg = [c, [x0 - 10, ty]]; return !(obst || []).some((b) => segHits(c[0], c[1], x0 - 10, ty, b)) && !legs.some((l) => segX(sg, l)) && !legs.some((l) => segHits(c[0], c[1], x0 - 10, ty, [l[0][0], l[0][1], l[0][0], l[0][1]], 6)); };
    let best = null;
    for (let ty = lo; ty <= hi; ty += 4) for (const c of cands) {
      const dt = ty - it._ty, cost = Math.abs(ty - c[1]) * 3 + Math.abs(dt) * 2 + (x0 - c[0]) * 0.02;
      if ((!best || cost < best.cost) && ok(c, ty)) best = { c, ty, cost };
    }
    const c = best ? best.c : cands[0], ty = best ? best.ty : Math.min(Math.max(it._ty, lo), hi);
    prevEnd = ty + H(it);
    legs.push([c, [x0 - 10, ty]]);
    o += callout(c[0], c[1], x0, ty, it.lines, { a: 'start' });
  }
  return o;
}
function fitLines(v) {
  v = String(v);
  if (v.length <= 30) return [[v, 16, 24]];
  let cut = -1;
  for (let i = 1; i < v.length - 1; i++) if (v[i] === ' ' && (cut < 0 || Math.abs(i - v.length / 2) < Math.abs(cut - v.length / 2))) cut = i;
  const a = cut < 0 ? v.slice(0, Math.ceil(v.length / 2)) : v.slice(0, cut), b = cut < 0 ? v.slice(a.length) : v.slice(cut + 1);
  const n = Math.max(a.length, b.length), sz = n <= 38 ? 13 : Math.max(9, Math.floor(13 * 38 / n));
  return [[a, sz, 18], [b, sz, 18 + sz + 2]];
}
function frame(d, num, title, scale, body, meta) {
  const date = meta.date;
  const rows = [
    ['PROJECT', meta.project], ['SITE ADDRESS', '________________________'], ['OWNER', '________________________'],
    ['DESIGN BASIS', '2021 IRC R507, prescriptive'], ['LOADS', d.load === '40' ? '40 psf live, 10 psf dead' : `${d.load} psf snow, 10 psf dead`], ['LUMBER', `No. 2 PT ${d.species}`],
    ['DATE', date], ['SCALE', scale || 'As noted']
  ];
  if (meta.owner) rows[2][1] = meta.owner;
  if (meta.address) rows[1][1] = meta.address;
  let tb = R(TB, 20, SW - TB - 20, SH - 40, { w: 2.4 });
  tb += `<rect x="${TB}" y="20" width="${SW - TB - 20}" height="96" fill="#111"/>`;
  tb += T(TB + 20, 64, 'DECKWRIGHT', { s: 30, w: 800, f: '#fff' }) + T(TB + 20, 94, 'Deck plan set', { s: 15, f: '#fff' });
  rows.forEach(([k, v], i) => { const y = 150 + i * 64; tb += T(TB + 20, y, k, { s: 12, f: '#666', w: 700 }) + fitLines(v).map(([t, sz, dy]) => T(TB + 20, y + dy, t, { s: sz })).join('') + L(TB, y + 40, SW - 20, y + 40, { w: 0.6 }); });
  ['Prescriptive design per IRC R507', 'from owner-supplied inputs.', 'Not engineered. Not sealed.'].forEach((t, i) => { tb += T(TB + 20, 792 + i * 17, t, { s: 13, f: '#111', w: i === 2 ? 700 : 400 }); });
  tb += T(TB + 20, 720, 'SHEET', { s: 12, f: '#666', w: 700 }) + T(TB + 20, 750, title, { s: 20, w: 700 });
  tb += `<rect x="${TB}" y="${SH - 250}" width="${SW - TB - 20}" height="230" fill="#e4002b"/>`;
  tb += T(TB + 20, SH - 120, num, { s: 120, w: 800, f: '#fff' }) + T(TB + 24, SH - 60, `${meta.idx} of ${meta.total}`, { s: 18, f: '#fff' });
  const wm = meta.preview ? `<g opacity="0.06" font-family="Archivo, sans-serif" font-weight="800">${T(700, 620, 'PREVIEW', { s: 200, a: 'middle', r: -24, f: '#e4002b' })}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" font-family="'Archivo Narrow', 'Archivo', Arial, sans-serif" class="sheet"><rect width="${SW}" height="${SH}" fill="#fff"/>${R(20, 20, SW - 40, SH - 40, { w: 2.4 })}${body}${tb}${wm}</svg>`;
}
function hatch(x, y, w, h) {
  let s = R(x, y, w, h, { f: '#f2f2f2', w: 1.6 });
  const step = 14;
  s += `<clipPath id="hc${Math.round(x)}${Math.round(y)}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#hc${Math.round(x)}${Math.round(y)})">`;
  for (let t = -h; t < w; t += step) s += L(x + t, y + h, x + t + h, y, { w: 0.6, c: '#777' });
  return s + '</g>';
}

function TW(x, y, str, o = {}) {
  const sz = o.s || 14, w = String(str).length * sz * (o.w >= 700 ? 0.6 : 0.52) + 8, x0 = o.a === 'middle' ? x - w / 2 : o.a === 'end' ? x - w : x - 4;
  return `<rect x="${x0}" y="${y - sz * 0.95}" width="${w}" height="${sz * 1.3}" fill="#fff"/>` + T(x, y, str, o);
}
function ledg(d) {
  const zs = zonesOf(d), m = zs.find((z) => z.tag === 'Main') || zs[0], w = zs.find((z) => z.tag === 'Wing');
  const sz = (z) => (z.ledgerSize || (z.joist.size === '2x6' ? '2x8' : z.joist.size)).replace('x', '×');
  const r = { size: sz(m), sp: m.ledgerSpacing, wsize: null, wsp: null };
  if (w && w.ledgerSpacing) { if (sz(w) !== r.size) r.wsize = sz(w); if (w.ledgerSpacing !== r.sp) r.wsp = w.ledgerSpacing; }
  return r;
}
function zonesOf(d) { return (d.zones && d.zones.length > 1) ? d.zones : [Object.assign(d, { ox: 0 })]; }
function outlinePts(d) {
  const zs = zonesOf(d);
  if (zs.length < 2) return [[0, 0], [d.W, 0], [d.W, d.D], [0, d.D]];
  const [a, b] = zs;
  return [[0, 0], [d.W, 0], [d.W, b.D], [b.ox, b.D], [b.ox, a.D], [0, a.D]];
}
function outline(d, g, o) { return `<path d="M${outlinePts(d).map(([x, y]) => `${g.X(x)} ${g.Y(y)}`).join(' L')} Z" fill="${(o && o.f) || 'none'}" stroke="#111" stroke-width="${(o && o.w) || 2.6}"${o && o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`; }
function planGeom(d, area, noStairs) {
  const extra = d.stairs && !noStairs ? (d.stairs.totalRun + 36) : 0;
  const wIn = d.W + (d.stairs && d.stairs.side !== 'front' ? extra : 0) + (noStairs ? 110 : 60);
  const hIn = d.D + (d.stairs && d.stairs.side === 'front' ? extra : 0) + 100;
  const sc = pickScale(wIn, hIn, area.w, area.h);
  const ox = noStairs ? area.x + 140 : area.x + (area.w - d.W * sc.k) / 2 - (d.stairs && d.stairs.side === 'left' ? -extra * sc.k / 2 : d.stairs && d.stairs.side === 'right' ? extra * sc.k / 2 : 0);
  const oy = area.y + 70 + 30 * sc.k;
  return { sc, X: (x) => ox + x * sc.k, Y: (y) => oy + y * sc.k, k: sc.k };
}
function stairsPlan(d, g) {
  const st = d.stairs; if (!st) return '';
  let s = '';
  const k = g.k;
  if (st.side === 'front') {
    const x = g.X(st.x0), y = g.Y(st.fy ?? d.D), w = st.width * k, h = st.totalRun * k;
    s += R(x, y, w, h, { w: 1.6 });
    for (let i = 1; i < st.treads; i++) s += L(x, y + i * st.run * k, x + w, y + i * st.run * k, { w: 0.8 });
    s += L(x + w / 2, y + 8, x + w / 2, y + h - 12, { w: 1 }) + `<path d="M${x + w / 2 - 6} ${y + h - 20} L${x + w / 2} ${y + h - 8} L${x + w / 2 + 6} ${y + h - 20}" fill="none" stroke="#111"/>` + TW(x + w / 2 + 8, y + Math.max(st.run * k * 1.5, 20) + 5, 'DN', { s: 13, w: 700 });
  } else {
    const left = st.side === 'left';
    const y = g.Y(st.x0), h = st.width * k, w = st.totalRun * k, x = left ? g.X(0) - w : g.X(d.W);
    s += R(x, y, w, h, { w: 1.6 });
    for (let i = 1; i < st.treads; i++) { const xx = left ? g.X(0) - i * st.run * k : g.X(d.W) + i * st.run * k; s += L(xx, y, xx, y + h, { w: 0.8 }); }
    s += TW(x + w / 2, y + h / 2 + 5, 'DN', { s: 13, w: 700, a: 'middle' });
  }
  return s;
}

function sheetPlan(d, meta) {
  const LEG = [{ nx: 1290, ny: 150, bx: 1110, by: 230, r: [1090, 100, 1360, 270] }, { nx: 1290, ny: 880, bx: 1110, by: 960, r: [1090, 830, 1360, 1000] }];
  const bbox = (g) => { const st = d.stairs, rk = st ? st.totalRun * g.k + 6 : 0; return [g.X(0) - (st && st.side === 'left' ? rk : 0) - 70, g.Y(0) - 30 * g.k - 60, g.X(d.W) + (st && st.side === 'right' ? rk : 0) + 70, g.Y(d.D) + (st && st.side === 'front' ? rk : 0) + 80]; };
  const clear = (b, r) => b[2] < r[0] || b[0] > r[2] || b[3] < r[1] || b[1] > r[3];
  let g = planGeom(d, { x: 60, y: 40, w: 1280, h: 900 }), leg = LEG.find((l) => clear(bbox(g), l.r));
  if (!leg) { g = planGeom(d, { x: 60, y: 40, w: 1010, h: 900 }); leg = LEG[0]; }
  let s = T(60, 70, 'DECK PLAN', { s: 24, w: 800 }) + T(60, 92, `Scale ${g.sc.label}`, { s: 14, f: '#555' });
  s += hatch(g.X(-24), g.Y(-30), (d.W + 48) * g.k, 30 * g.k) + T(g.X(d.W / 2), g.Y(-30) + 30 * g.k / 2 + 5, 'EXISTING HOUSE', { a: 'middle', s: 14, w: 700 });
  if (!d.attached) s += T(g.X(d.W / 2), g.Y(-30) - 10, 'Freestanding: no attachment to house', { a: 'middle', s: 13, f: '#555' });
  for (const z of zonesOf(d)) for (let r = 1; r < z.rows; r++) { const y = g.Y(r * z.pitch); if (y < g.Y(z.D)) s += L(g.X(z.ox), y, g.X(z.ox + z.W), y, { w: 0.35, c: '#888' }); }
  s += outline(d, g);
  for (const gd of d.guards) s += L(g.X(gd.a[0]) + (gd.a[0] === 0 && gd.b[0] === 0 ? 3 : gd.a[0] === gd.b[0] ? -3 : 0), g.Y(gd.a[1]) + (gd.a[1] === gd.b[1] ? -3 : 0), g.X(gd.b[0]) + (gd.a[0] === 0 && gd.b[0] === 0 ? 3 : gd.a[0] === gd.b[0] ? -3 : 0), g.Y(gd.b[1]) + (gd.a[1] === gd.b[1] ? -3 : 0), { w: 5, c: '#e4002b' });
  s += stairsPlan(d, g);
  s += dim(g.X(0), g.Y(0), g.X(d.W), g.Y(0), -(30 * g.k + 28), ftin(d.W), { s: 17 });
  { const zs = zonesOf(d), zr = zs[zs.length - 1], zl = zs[0];
    const sr = d.stairs && d.stairs.side === 'right' ? d.stairs.totalRun * g.k + 6 : 0, sl = d.stairs && d.stairs.side === 'left' ? d.stairs.totalRun * g.k + 6 : 0, sf = d.stairs && d.stairs.side === 'front' ? d.stairs.totalRun * g.k + 6 : 0;
    s += dimChain([g.Y(0), g.Y(zr.D)], g.X(d.W) + sr, 40, [ftin(zr.D)], { s: 17, vert: true });
    if (zs.length > 1) { s += dimChain([g.Y(0), g.Y(zl.D)], g.X(0) - sl, -40, [ftin(zl.D)], { s: 17, vert: true }); const xs = [0, ...zs.map((z) => z.ox + z.W)]; s += dimChain(xs.map((x) => g.X(x)), g.Y(d.D) + sf, 50, zs.map((z) => ftin(z.W)), { s: 15 }); } }
  s += north(leg.nx, leg.ny) + scaleBar(leg.bx, leg.by, g.k);
  { const zs = zonesOf(d), zb = zs.reduce((a, z) => z.W > a.W ? z : a), cx = zb.ox + zb.W / 2, cy = zb.D / 2;
  s += TW(g.X(cx), g.Y(cy) - 8, `${Math.round(d.area)} SF DECK`, { a: 'middle', s: 22, w: 800 });
  s += TW(g.X(cx), g.Y(cy) + 16, `${d.dk.name}, boards across joists`, { a: 'middle', s: 14 });
  s += TW(g.X(cx), g.Y(cy) + 36, `Top of deck ${ftin(d.H)} above grade`, { a: 'middle', s: 14 }); }
  const notes = [
    `${d.attached ? 'Attached to house with ledger; see S1 for fastening.' : 'Freestanding; diagonal knee braces at each post.'}`,
    d.guardReq ? 'Red line: 36" guard. Required, deck is more than 30" above grade.' : 'No guard required: deck is 30" or less above grade.',
    d.stairs ? `Stair: ${d.stairs.risers} risers at ${d.stairs.riser.toFixed(2)}", ${d.stairs.treads} treads at ${d.stairs.run}", ${d.stairs.width}" wide.` : 'No stair.',
    'Verify utilities, setbacks and easements before digging.'
  ];
  s += T(60, 980, 'NOTES', { s: 14, w: 800 });
  notes.forEach((n, i) => { s += T(60, 1004 + i * 20, `${i + 1}. ${n}`, { s: 14 }); });
  return frame(d, 'A1', 'Deck plan', g.sc.label, s, meta);
}

function sheetFraming(d, meta) {
  const area = { x: 60, y: 40, w: 940, h: 860 };
  const g = planGeom(d, area, true);
  const k = g.k;
  let s = T(60, 70, 'FRAMING PLAN', { s: 24, w: 800 }) + T(60, 92, `Scale ${g.sc.label}`, { s: 14, f: '#555' });
  s += hatch(g.X(-24), g.Y(-30), (d.W + 48) * k, 30 * k);
  if (d.attached) s += R(g.X(0), g.Y(0), d.W * k, 1.5 * k, { f: '#111' });
  for (const z of zonesOf(d)) {
    for (const x of z.joistXs) s += R(g.X(z.ox + x - 0.75), g.Y(d.attached ? 1.5 : 0), 1.5 * k, (z.D - (d.attached ? 1.5 : 0) - 1.5) * k, { f: '#f4ead8', w: 0.9 });
    s += R(g.X(z.ox), g.Y(z.D - 1.5), z.W * k, 1.5 * k, { f: '#f4ead8', w: 1.4 });
  }
  for (const bm of d.beams) {
    const bw = bm.spec.plies * 1.5, x0 = bm.x0 ?? 0, x1 = bm.x1 ?? d.W;
    s += R(g.X(x0), g.Y(bm.y - bw / 2), (x1 - x0) * k, bw * k, { d: '10 6', w: 1.6 });
  }
  for (const p of d.posts) { const ps = DEPTH[p.size === '6x6' ? '2x6' : '2x4']; s += R(g.X(p.x - ps / 2), g.Y(p.y - ps / 2), ps * k, ps * k, { f: '#111' }); }
  const zs = zonesOf(d), zm = zs.find((z) => z.tag !== 'Wing') || zs[0], zw = zs.find((z) => z.tag === 'Wing');
  const by = zm.beams[zm.beams.length - 1].y;
  const mid = zm.ox + zm.joistXs[Math.max(0, zm.joistXs.length - 3)], rx = (z, a) => g.X(z.ox + Math.max(z.W * 0.6, z.W - a));
  const along = (z, a) => [z.W - a, z.W - a - 20, z.W * 0.75, z.W * 0.6, z.W * 0.45, z.W * 0.3].map((q) => g.X(z.ox + Math.max(z.W * 0.2, q)));
  const jc = (z) => z.joistXs.slice(-4).flatMap((jx) => [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8].map((f) => [g.X(z.ox + jx), g.Y(z.D * f)]));
  const cs = [{ x: g.X(mid), y: g.Y(zm.D * 0.4), cands: jc(zm), lines: [`${d.joist.size.replace('x', '×')} JOISTS @ ${d.spacing}" O.C.`, `PT ${d.species}`, d.attached ? 'Face-mount hangers at ledger' : d.beams.some((q) => q.spec.flush) ? 'Hangers at flush beams' : 'Hurricane ties at beams'] },
    { x: rx(zm, 10), xs: along(zm, 10), y: g.Y(by), lines: [`${zm.beams.length > 1 ? zm.beams[zm.beams.length - 1].id + ': ' : ''}(${d.beam.plies}) ${d.beam.size.replace('x', '×')} BEAM`, 'Plies: 2 rows 10d @ 16" o.c.', 'Splices over posts only'] },
    ...(zm.beams[zm.beams.length - 1].spec.flush ? [] : [{ x: rx(zm, 30), xs: along(zm, 30), y: g.Y(zm.D - 0.75), lines: ['RIM JOIST', `${d.joist.size.replace('x', '×')}, 3 screws per joist end`] }])];
  if (zm.beams[zm.beams.length - 1].spec.flush) cs[1].lines[1] = 'Flush: joists in hangers, beam is rim';
  if (zw) { const wb = zw.beams[zw.beams.length - 1]; cs.push({ x: g.X(zw.ox + zw.joistXs[Math.max(0, zw.joistXs.length - 3)]), y: g.Y(zw.D * 0.45), cands: jc(zw), lines: [`WING: ${zw.joist.size.replace('x', '×')} JOISTS @ ${zw.spacing}" O.C.`, `W-beam (${wb.spec.plies}) ${wb.spec.size.replace('x', '×')}, ${zw.beams.length} line${zw.beams.length > 1 ? 's' : ''}`, 'Doubled joist at seam'] }); }
  if (d.attached) cs.push({ x: g.X(d.W - 4), y: g.Y(0.75), lines: (() => { const l = ledg(d); return [`${l.size} LEDGER${l.wsize ? `, ${l.wsize} AT WING` : ''}`, `½" HDG lags @ ${l.sp}" o.c.${l.wsp ? `, ${l.wsp}" at wing` : ''}, staggered`, 'Flashing over ledger; no veneer']; })() });
  for (const bm of zm.beams.slice(0, -1)) {
    if (bm.kind === 'mid') { const tw = zm.beams.find((q) => q !== bm && q.kind === 'mid' && q.pair === bm.pair); if (tw.y < bm.y) continue; cs.push({ x: rx(zm, 14), y: g.Y(bm.y), lines: [`${bm.id}/${tw.id}: (${bm.spec.plies}) ${bm.spec.size.replace('x', '×')} BEAM PAIR`, `${ftin(tw.y - bm.y)} apart, one per span`, `Joists end ${bm.ov}" past own beam, blocked`] }); }
    else cs.push({ x: rx(zm, 14), y: g.Y(bm.y), lines: [`${bm.id}: (${bm.spec.plies}) ${bm.spec.size.replace('x', '×')} BEAM${bm.spec.flush ? ', FLUSH' : ''}`, bm.spec.flush ? 'Joists in face-mount hangers' : 'House-side beam, 6" off wall'] });
  }
  const sOut = s; s = ''; OBST = [[g.X(-24), g.Y(-30), g.X(d.W + 24), g.Y(0)]];
  { const D2 = Math.max(...zs.map((q) => q.D)), pts = [];
    zs.forEach((z) => { const zb = z.beams[z.beams.length - 1]; pts.push([z.ox, z.D]); for (const p of z.posts.filter((q) => q.y === zb.y)) pts.push([z.ox + p.x, zb.y]); pts.push([z.ox + z.W, z.D]); });
    const u = pts.sort((a, b) => a[0] - b[0]).filter((q, i, a) => !i || q[0] - a[i - 1][0] > 0.01);
    s += dimChain(u.map((q) => g.X(q[0])), u.map((q) => g.Y(q[1])), g.Y(D2) - g.Y(u[0][1]) + 60, u.slice(1).map((q, i) => ftin(q[0] - u[i][0])), { s: 15 }); }
  zs.forEach((z, zi) => {
    const sx = zi === 0 ? 0 : z.ox + z.W, off = zi === 0 ? -46 : 36;
    const ys = [d.attached ? 1.5 : 0, ...z.beams.map((b2) => b2.y), z.D].filter((q, i, a) => !i || q - a[i - 1] > 0.5);
    s += dimChain(ys.map((q) => g.Y(q)), g.X(sx), off, ys.slice(1).map((q, i) => (q - ys[i] > 36 && i < ys.length - 2 ? 'SPAN ' : '') + ftin(q - ys[i])), { s: 14, vert: true });
  });
  { const dimS = s, ob = OBST; OBST = null; s = sOut + stack(cs, g.X(d.W) + Math.max(zs.length > 1 ? 150 : 110, 24 * k + 24), 60, ob.slice(1)) + dimS; }
  s += scaleBar(1110, 960, k);
  if (d.attached) for (const xx of zs.flatMap((z) => [z.ox + Math.min(24, z.W / 4), z.ox + z.W - Math.min(24, z.W / 4)])) s += `<rect x="${g.X(xx) - 9}" y="${g.Y(10) - 9}" width="18" height="18" fill="#e4002b"/>` + TW(g.X(xx), g.Y(10) + 26, 'H5', { a: 'middle', s: 12, w: 800, f: '#e4002b' });
  s += T(60, 1000, `Dashed: beam below joists. Solid squares: posts. Red squares: H5 lateral hold-downs. Connectors per D2. Dropped beam.`, { s: 14 });
  s += T(60, 1022, `Lateral restraint at beam: blocking between joists or rim joist per R507.6.2.`, { s: 14 });
  return frame(d, 'S1', 'Framing plan', g.sc.label, s, meta);
}

function sheetFoundation(d, meta) {
  const area = { x: 60, y: 40, w: 1250, h: 680 };
  const g = planGeom(d, area, true);
  const k = g.k;
  let s = T(60, 70, 'FOUNDATION PLAN', { s: 24, w: 800 }) + T(60, 92, `Scale ${g.sc.label}`, { s: 14, f: '#555' });
  s += hatch(g.X(-24), g.Y(-30), (d.W + 48) * k, 30 * k);
  s += outline(d, g, { d: '4 6', w: 1 });
  for (const f of d.footings) {
    s += `<circle cx="${g.X(f.x)}" cy="${g.Y(f.y)}" r="${f.dia / 2 * k}" fill="#e9e9e9" stroke="#111" stroke-width="1.6"/>`;
    const ps = f.dia > 0 ? 5.5 : 3.5;
    s += R(g.X(f.x - ps / 2), g.Y(f.y - ps / 2), ps * k, ps * k, { f: '#111' });
  }
  { const segs = []; const op = outlinePts(d).map(([x, y]) => [g.X(x), g.Y(y)]); op.forEach((q, i) => segs.push([q, op[(i + 1) % op.length]]));
    const boxes = d.footings.map((f) => { const r = f.dia / 2 * k; return [g.X(f.x) - r, g.Y(f.y) - r, g.X(f.x) + r, g.Y(f.y) + r]; });
    for (const f of d.footings) segs.push([[g.X(f.x), g.Y(f.y) + f.dia / 2 * k], [g.X(f.x), g.Y(d.D) + 80]]);
    const hit = (b) => boxes.some((c) => !(b[2] < c[0] || b[0] > c[2] || b[3] < c[1] || b[1] > c[3])) || segs.some(([[x1, y1], [x2, y2]]) => !(Math.max(x1, x2) < b[0] || Math.min(x1, x2) > b[2] || Math.max(y1, y2) < b[1] || Math.min(y1, y2) > b[3]));
    for (const f of d.footings) {
      const r = f.dia / 2 * k, cx = g.X(f.x), cy = g.Y(f.y), w = textW(f.id, 14) + 4, h = 18;
      const cand = [[cx + r + 5, cy - h / 2], [cx - r - 5 - w, cy - h / 2], [cx - w / 2, cy + r + 4], [cx - w / 2, cy - r - 4 - h], [cx + r + 3, cy + r], [cx - r - 3 - w, cy + r]];
      const pick = cand.find(([x, y]) => !hit([x, y, x + w, y + h])) || cand[0];
      s += `<rect x="${pick[0]}" y="${pick[1]}" width="${w}" height="${h}" fill="#fff"/>` + T(pick[0] + 3, pick[1] + 14, f.id, { s: 14, w: 800 });
      boxes.push([pick[0], pick[1], pick[0] + w, pick[1] + h]);
    } }
  { const zs = zonesOf(d), pts = [];
    zs.forEach((z) => { const by = z.beams[z.beams.length - 1].y; pts.push([z.ox, z.D]); for (const f of z.footings.filter((q) => q.y === by)) pts.push([z.ox + f.x, by + f.dia / 2]); pts.push([z.ox + z.W, z.D]); });
    const u = pts.sort((a, b) => a[0] - b[0]).filter((q, i, a) => !i || q[0] - a[i - 1][0] > 0.01);
    s += dimChain(u.map((q) => g.X(q[0])), u.map((q) => g.Y(q[1])), g.Y(d.D) - g.Y(u[0][1]) + 50, u.slice(1).map((q, i) => ftin(q[0] - u[i][0])), { s: 15 }); }
  zonesOf(d).forEach((z, zi, zs) => {
    const by = z.beams[z.beams.length - 1].y;
    const sx = zi === 0 && zs.length > 1 ? 0 : z.ox + z.W; s += dim(g.X(sx), g.Y(0), g.X(sx), g.Y(by), zi === 0 && zs.length > 1 ? -44 : 44, `${ftin(by)} TO C/L`, { s: 15 });
  });
  const bottom = g.Y(d.D) + 110, right = g.X(d.W) + 110;
  const side = bottom > 760 && right < 820;
  const groups = [];
  for (const f of d.footings) { const key = `${f.dia}|${f.thick}|${f.depth}|${f.bags}`; let gr = groups.find((q) => q.key === key); if (!gr) { gr = { key, f, ids: [], trib: 0 }; groups.push(gr); } gr.ids.push(+f.id.slice(1)); gr.trib = Math.max(gr.trib, f.trib); }
  groups.sort((a, b) => b.f.dia - a.f.dia);
  const runs = (ids) => { const o = []; ids.sort((a, b) => a - b).forEach((n) => { const l = o[o.length - 1]; if (l && n === l[1] + 1) l[1] = n; else o.push([n, n]); }); return o.map(([a, b]) => a === b ? `F${a}` : b === a + 1 ? `F${a}, F${b}` : `F${a}–F${b}`).join(', '); };
  const wrap = (t, n) => { const w = t.split(', '), out = ['']; for (const x of w) { const c = out[out.length - 1]; if (c && (c + ', ' + x).length > n) out.push(x); else out[out.length - 1] = c ? c + ', ' + x : x; } return out; };
  const cols = side ? ['TYPE', 'SIZE', 'DEPTH', 'CONC.'] : ['TYPE', 'FOOTINGS', 'MAX TRIB.', 'SIZE', 'BOTTOM', 'CONCRETE EACH'];
  const xs = side ? [right, right + 70, right + 210, right + 290] : [60, 130, 560, 700, 860, 1040];
  let y = side ? 150 : Math.max(800, Math.min(bottom, 860));
  s += T(xs[0], y - 22, 'FOOTING SCHEDULE', { s: 16, w: 800 }) + L(xs[0], y + 8, 1340, y + 8, { w: 1.6 });
  cols.forEach((c, i) => { s += T(xs[i], y, c, { s: 13, w: 700 }); });
  let yy = y + 30;
  groups.forEach((gr, gi) => {
    const f = gr.f, tp = String.fromCharCode(65 + gi), marks = wrap(runs(gr.ids), side ? 34 : 52);
    const vals = side ? [tp, `${f.dia}" × ${f.thick}"`, `${f.depth}"`, `${f.bags} bags`] : [tp, marks[0], `${Math.round(gr.trib)} sf`, `${f.dia}" round × ${f.thick}"`, `${f.depth}" below grade`, `${f.bags} × 60 lb`];
    vals.forEach((v, i) => { s += T(xs[i], yy, v, { s: 14, w: i ? 400 : 700 }); });
    const extra = side ? marks : marks.slice(1);
    extra.forEach((m, k) => { s += T(xs[1], yy + 18 * (k + 1), m, { s: 13, f: '#444' }); });
    yy += 24 + 18 * extra.length;
  });
  s += T(xs[0], yy + 6, `${d.post.size.replace('x', '×')} posts on standoff bases (H4). ${d.footings.length} footings total.`, { s: 13 });
  s += T(60, 1040, `Footings on undisturbed soil, ${d.inp.soil} psf presumed bearing. Bottom at or below frost line and 12" min (R403.1.4).`, { s: 14 });
  return frame(d, 'S2', 'Foundation plan', g.sc.label, s, meta);
}

function sheetSection(d0, meta) {
  const d = d0.deep || d0;
  const jd = DEPTH[d.joist.size], bd = DEPTH[d.beam.size];
  const guardTop = d.guardReq ? 36 : 0;
  const hTot = d.H + guardTop + 60 + d.footings[0].depth;
  const sc = pickScale(d.D + 80, hTot, 820, 860);
  const k = sc.k;
  const gy = 150 + (d.H + Math.max(guardTop, 60) + 10) * k;
  const X = (y) => 140 + y * k, Y = (z) => gy - z * k;
  let s = T(60, 70, 'TYPICAL SECTION', { s: 24, w: 800 }) + T(60, 92, `Scale ${sc.label}`, { s: 14, f: '#555' });
  s += L(60, gy, 760, gy, { w: 2 });
  for (let x = 60; x < 760; x += 18) s += L(x, gy, x - 10, gy + 10, { w: 0.6 });
  s += hatch(X(-30), Y(d.H + 60), 30 * k, (d.H + 60) * k);
  const top = d.H, jTop = top - d.dk.t, jBot = jTop - jd, bTop = jBot, bBot = bTop - bd;
  s += R(X(0), Y(top), d.D * k, d.dk.t * k, { f: '#c9a978' });
  s += R(X(d.attached ? 1.5 : 0), Y(jTop), (d.D - (d.attached ? 3 : 1.5)) * k, jd * k, { f: '#f4ead8' });
  s += R(X(d.D - 1.5), Y(jTop), 1.5 * k, jd * k, { f: '#e2d3b5' });
  if (d.attached) s += R(X(0), Y(jTop), 1.5 * k, (jd + 0.75) * k, { f: '#111' });
  for (const bm of d.beams) {
    const ps = 5.5;
    const bdd = DEPTH[bm.spec.size], bt = bm.spec.flush ? jTop : bTop; s += R(X(bm.y - bm.spec.plies * 0.75), Y(bt), bm.spec.plies * 1.5 * k, bdd * k, { f: '#e2d3b5', w: 1.4 });
    s += R(X(bm.y - ps / 2), Y(bt - bdd), ps * k, (bt - bdd - 2) * k, { f: '#ddd' });
    const f = d.footings.find(q => q.y === bm.y);
    s += R(X(bm.y - 5), Y(2), 10 * k, (f.depth - f.thick + 2) * k, { f: '#eee', d: '3 3' });
    s += R(X(bm.y - f.dia / 2), Y(-f.depth + f.thick), f.dia * k, f.thick * k, { f: '#ccc', w: 1.6 });
  }
  if (d.guardReq) {
    s += R(X(d.D - 3.5), Y(top + 36), 3.5 * k, (36 + d.dk.t + jd) * k, { f: '#fff', w: 1.4 });
    s += R(X(d.D - 5), Y(top + 37.5), 6 * k, 1.5 * k, { f: '#c9a978' });
  }
  const f0 = d.footings[d.footings.length - 1];
  const bx = d.beams[d.beams.length - 1].y;
  const cs = [
    { x: X(d.D * 0.4), y: Y(top - 0.5), lines: [d.dk.name.toUpperCase(), 'Screws per manufacturer'] },
    { x: X(d.D * 0.55), y: Y(jTop - jd / 2), lines: [`${d.joist.size.replace('x', '×')} @ ${d.spacing}" O.C.`, d.beams.every((q) => q.spec.flush) ? 'Hangers at flush beam' : 'Hurricane tie at beam'] },
    { x: X(bx), y: Y((d.beams[d.beams.length - 1].spec.flush ? jTop : bTop) - bd / 2), lines: [`(${d.beam.plies}) ${d.beam.size.replace('x', '×')} BEAM${d.beams[d.beams.length - 1].spec.flush ? ', FLUSH' : ''}`, d.beams[d.beams.length - 1].spec.flush ? 'Joists in face-mount hangers' : 'Post-beam cap connector'] },
    { x: X(bx), y: Y(d.post.h / 2 + 2), lines: [`${d.post.size.replace('x', '×')} PT POST`, `${ftin(d.post.h)}, max ${ftin(d.post.allow || 168)} per R507.4`] },
    { x: X(bx + f0.dia / 2 - 1), y: Y(-f0.depth + f0.thick / 2), lines: [`${f0.dia}" × ${f0.thick}" FOOTING`, '10" pier tube, standoff base'] }];
  if (d.guardReq) cs.push({ x: X(d.D - 1.7), y: Y(top + 35), lines: ['36" GUARD', '4×4 posts ≤ 6\' o.c., 2×2 @ 5⅜"'] });
  LEGS = [];
  s += stackDown(cs, Math.max(X(d.D) + 130, 800), 110);
  { const fx = Math.min(...d.beams.map((b2) => b2.y)); const tl = textW(`${ftin(top)} TO GRADE`, 15) + 12 < top * k ? `${ftin(top)} TO GRADE` : ftin(top); s += X(fx) - X(0) > 70 ? dim(X(0), Y(0), X(0), Y(top), 30, tl) : dim(X(d.D), Y(0), X(d.D), Y(top), 60, tl); }
  if (d.guardReq) s += dim(X(d.D), Y(top), X(d.D), Y(top + 36), 60, textW('36" MIN', 13) + 10 < 36 * k ? '36" MIN' : '36"', { s: 13 });
  s += dim(X(bx), Y(0), X(bx), Y(-f0.depth), -70, `${f0.depth}"`, { force: true, s: 13 });
  { const ys = [d.attached ? 1.5 : 0, ...d.beams.map((b2) => b2.y), d.D].filter((q, i, a) => !i || q - a[i - 1] > 0.5); s += dimChain(ys.map((q) => X(q)), Y(top), -(d.guardReq ? 50 : 16) * k - 10, ys.slice(1).map((q, i) => (q - ys[i] > 36 && i < ys.length - 2 ? 'SPAN ' : '') + ftin(q - ys[i])), { s: 14 }); }
  LEGS = null;
  if (d.attached) s += callout(X(0.75), Y(jTop - jd / 2), X(0) + 60, Y(top) - 34, ['LEDGER + FLASHING', `½" lags @ ${d.ledgerSpacing}" o.c.`], { bg: true, a: 'start' });
  return frame(d0, 'S3', d0.deep ? 'Section, deeper part' : 'Section', sc.label, s, meta);
}

function sheetMaterials(d, meta) {
  let s = T(60, 70, 'MATERIALS & CUT LIST', { s: 24, w: 800 }) + T(60, 92, `${d.mats.length} line items. Sample prices; your yard's quote replaces them.`, { s: 14, f: '#555' });
  let y = 130;
  s += L(60, y + 8, 700, y + 8, { w: 1.6 }) + T(60, y, 'QTY', { s: 13, w: 700 }) + T(120, y, 'ITEM', { s: 13, w: 700 }) + T(700, y, 'EST.', { s: 13, w: 700, a: 'end' });
  let cat = '';
  for (const m of d.mats) {
    if (m.cat !== cat) { y += 30; cat = m.cat; s += T(60, y, cat.toUpperCase(), { s: 12, w: 800, f: '#e4002b' }); }
    y += 19; s += T(60, y, String(m.qty), { s: 14 }) + T(120, y, m.item, { s: 14 }) + T(700, y, `$${Math.round(m.cost).toLocaleString()}`, { s: 14, a: 'end' });
  }
  y += 34; s += L(60, y - 22, 700, y - 22, { w: 1.6 }) + T(60, y, 'ESTIMATED MATERIALS', { s: 15, w: 800 }) + T(700, y, `$${Math.round(d.total).toLocaleString()}`, { s: 18, w: 800, a: 'end' });
  let cy = 130;
  const bar = (bins, title) => {
    let o = T(780, cy, title, { s: 15, w: 800 }); cy += 14;
    const scale = 470 / 240;
    const groups = {};
    for (const b of bins) { const key = b.stock + '|' + b.cuts.map(c => Math.round(c.len)).join(','); (groups[key] ||= { b, n: 0, labels: [] }).n++; groups[key].labels.push(b.cuts.map(c => c.label).join(' ')); }
    for (const gk of Object.values(groups).slice(0, 7)) {
      const b = gk.b;
      o += R(780, cy, b.stock * scale, 18, { f: '#f4ead8', w: 0.8 });
      let x = 780;
      for (const c of b.cuts) { o += R(x, cy, c.len * scale, 18, { f: '#c9a978', w: 0.8 }); if (c.len * scale > 46) o += T(x + c.len * scale / 2, cy + 13.5, ftin(c.len), { s: 11.5, a: 'middle' }); x += (c.len + 0.125) * scale; }
      o += T(780 + 480, cy + 14, `${b.stock / 12}' × ${gk.n}`, { s: 13, w: 700 });
      cy += 24;
    }
    cy += 22;
    return o;
  };
  s += bar(d.cut.joist, `JOISTS, RIM${d.attached && d.ledgerSize === d.joist.size ? ", LEDGER" : ""}: ${d.cut.joist.length} boards`);
  s += bar(d.cut.beam, `BEAM PLIES: ${d.cut.beam.length} boards`);
  s += bar(d.cut.deck, `DECKING: ${d.cut.deck.length} boards, joints staggered on joists`);
  s += bar(d.cut.post, `POSTS: cut from ${d.cut.post.length} × 6×6`);
  const waste = (bins) => { const st = bins.reduce((a, b) => a + b.stock, 0), u = bins.reduce((a, b) => a + b.cuts.reduce((x, c) => x + c.len, 0), 0); return 100 * (1 - u / st); };
  s += T(780, cy + 6, `Cut-optimized: ${waste(d.cut.deck).toFixed(1)}% decking waste, ${waste(d.cut.joist).toFixed(1)}% framing waste.`, { s: 14, w: 700 });
  return frame(d, 'M1', 'Materials & cut list', null, s, meta);
}

function sheetCode(d, meta) {
  let s = T(60, 70, 'CODE COMPLIANCE', { s: 24, w: 800 }) + T(60, 92, 'Every member checked against 2021 IRC Section R507 prescriptive tables.', { s: 14, f: '#555' });
  let y = 140;
  const xs = [60, 190, 640, 920, 1180];
  ['SECTION', 'CHECK', 'REQUIRED', 'PROVIDED', ''].forEach((c, i) => { s += T(xs[i], y, c, { s: 13, w: 700 }); });
  s += L(60, y + 10, 1340, y + 10, { w: 1.6 });
  const rh = Math.max(19, Math.min(34, (1030 - 140 - 70 - 28 - 6 * 22 - 10) / d.checks.length)), fs = rh < 26 ? 12.5 : 14;
  for (const c of d.checks) {
    y += rh;
    s += T(xs[0], y, c.ref, { s: fs, w: 700 }) + T(xs[1], y, c.what, { s: Math.min(fs, fs * (xs[2] - xs[1] - 14) / textW(c.what, fs)) }) + T(xs[2], y, c.req, { s: fs }) + T(xs[3], y, c.got, { s: fs });
    s += `<rect x="${xs[4]}" y="${y - rh * 0.5 - 2}" width="110" height="${rh - 6}" fill="${c.ok ? '#111' : '#e4002b'}"/>` + T(xs[4] + 55, y + 1, c.ok ? 'PASS' : 'FAIL', { s: Math.min(13, fs), w: 800, a: 'middle', f: '#fff' });
    s += L(60, y + rh * 0.35, 1340, y + rh * 0.35, { w: 0.4, c: '#999' });
  }
  y += Math.min(70, 1030 - y - 6 * 22 - 28);
  const gn = [
    'Lumber No. 2 or better, pressure-treated for ground contact where within 6" of grade. Hardware hot-dip galvanized or stainless (R507.2.3).',
    d.load === '40' ? 'Design loads 40 psf live, 10 psf dead. Ground snow load 40 psf or less. Single-level deck; beams carry joists from one side only.' : `Design for ${d.load} psf ground snow load (snow tables of R507), 10 psf dead. Single-level deck; beams carry joists from one side only.`,
    d.attached ? 'Ledger to 2x band joist only; not to brick, stone or veneer. Flash per R703.4. Lateral load connection per R507.9.2.' : 'Freestanding: provide diagonal bracing at posts; no connection to the house.',
    'Exterior stair lit at top landing by a light switched from inside (R303.8).',
    'Inspections: footing holes before pour, framing before decking, final.',
    'Owner-builder plan. Local amendments may apply; the building department has final say.'
  ];
  s += T(60, y, 'GENERAL NOTES', { s: 15, w: 800 });
  gn.forEach((n, i) => { s += T(60, y + 26 + i * 22, `${i + 1}. ${n}`, { s: 13.5 }); });
  return frame(d, 'C1', 'Code compliance', null, s, meta);
}


function scaleBar(x, y, k) {
  let o = ''; const ft = [20, 10, 5, 2, 1].find((f) => 4 * f * 12 * k <= 220) || 1;
  for (let i = 0; i < 4; i++) o += R(x + i * ft * 12 * k, y, ft * 12 * k, 8, { f: i % 2 ? '#fff' : '#111', w: 1 });
  o += T(x, y + 26, '0', { s: 12 }) + T(x + 2 * ft * 12 * k, y + 26, `${2 * ft}'`, { s: 12, a: 'middle' }) + T(x + 4 * ft * 12 * k, y + 26, `${4 * ft}'`, { s: 12, a: 'middle' });
  return o;
}
function north(x, y) {
  return `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="#111" stroke-width="1.6"/><path d="M${x} ${y - 22} L${x + 10} ${y + 12} L${x} ${y + 4} L${x - 10} ${y + 12} Z" fill="#111"/>` + T(x, y - 32, 'N', { s: 16, w: 800, a: 'middle' });
}
function sheetSite(d, meta) {
  const LT = d.inp.lot || {};
  const lw = (LT.lotW || 60) * 12, ld = (LT.lotD || 120) * 12, hw = (LT.houseW || 40) * 12, hd = (LT.houseD || 36) * 12, hl = (LT.houseL || 10) * 12, hf = (LT.front || 25) * 12, dx = (LT.deckX ?? 12) * 12;
  const sc = pickScale(lw + 200, ld + 160, 1000, 860, SITE_SCALES); const k = sc.k;
  const ox = 140 + (1000 - lw * k) / 2, oy = 120;
  const X = (x) => ox + x * k, Y = (y) => oy + (ld - y) * k;
  let s = T(60, 70, 'SITE PLAN', { s: 24, w: 800 }) + T(60, 92, `Scale ${sc.label}`, { s: 14, f: '#555' });
  s += `<rect x="${X(0)}" y="${Y(ld)}" width="${lw * k}" height="${ld * k}" fill="none" stroke="#111" stroke-width="2" stroke-dasharray="22 6 4 6"/>`;
  s += T(X(lw / 2), Y(0) + 40, (LT.street || 'STREET NAME').toUpperCase(), { a: 'middle', s: 16, w: 800 }) + L(X(0) - 30, Y(0) + 14, X(lw) + 30, Y(0) + 14, { w: 1 });
  const hy0 = hf, hy1 = hf + hd;
  s += hatch(X(hl), Y(hy1), hw * k, hd * k) + T(X(hl + hw / 2), Y(hy0 + hd / 2) + 5, 'EXISTING HOUSE', { a: 'middle', s: 14, w: 800 });
  const dx0 = hl + dx, dy0 = hy1, dy1 = hy1 + d.D;
  for (const z of zonesOf(d)) s += R(X(dx0 + z.ox), Y(dy0 + z.D), z.W * k, z.D * k, { f: '#e4002b', w: 2 });
  { const zs = zonesOf(d), zb = zs.reduce((a, z) => z.W > a.W ? z : a); if (textW('NEW DECK', 13) + 6 < zb.W * k && zb.D * k > 22) s += T(X(dx0 + zb.ox + zb.W / 2), Y(dy0 + zb.D / 2) + 5, 'NEW DECK', { a: 'middle', s: 13, w: 800, f: '#fff' }); else s += TW(X(dx0) - 8, Y(dy1) - 6, 'NEW DECK', { a: 'end', s: 13, w: 800, f: '#e4002b' }); }
  let rearEdge = dy1;
  if (d.stairs && d.stairs.side === 'front') { rearEdge = dy1 + d.stairs.totalRun; s += R(X(dx0 + d.stairs.x0), Y(rearEdge), d.stairs.width * k, d.stairs.totalRun * k, { f: '#fff', w: 1.4 }); }
  const sideDim = (x1, x2, y, t) => Math.abs(x2 - x1) > textW(t, 14) + 14 ? dim(x1, y, x2, y, 0, t, { force: true, s: 14 }) : dim(x1, y, x2, y, 0, '', { force: true, s: 14 }) + (t.startsWith('-') ? TW(Math.max(x1, x2) + 8, y + 5, t, { a: 'start', s: 14, f: '#e4002b' }) : TW((x1 + x2) / 2, y - 9, t, { a: 'middle', s: 14 }));
  const sst = d.stairs && d.stairs.side !== 'front' ? d.stairs : null;
  if (sst) s += R(sst.side === 'left' ? X(dx0 - sst.totalRun) : X(dx0 + d.W), Y(dy0 + sst.x0 + sst.width), sst.totalRun * k, sst.width * k, { f: '#fff', w: 1.4 });
  const yMid = Math.min(...zonesOf(d).map((z) => z.D)) / 2, yL = sst && sst.side === 'left' ? sst.x0 + sst.width / 2 : yMid, yR = sst && sst.side === 'right' ? sst.x0 + sst.width / 2 : yMid;
  const leftEdge = d.stairs && d.stairs.side === 'left' ? dx0 - d.stairs.totalRun : dx0;
  const rightEdge = d.stairs && d.stairs.side === 'right' ? dx0 + d.W + d.stairs.totalRun : dx0 + d.W;
  const rear = ld - rearEdge, left = leftEdge, right = lw - rightEdge;
  s += dim(X(dx0 + d.W / 2), Y(rearEdge), X(dx0 + d.W / 2), Y(ld), 0, ftin(rear), { force: true, s: 14 });
  s += sideDim(X(0), X(leftEdge), Y(dy0 + yL), ftin(left));
  s += sideDim(X(rightEdge), X(lw), Y(dy0 + yR), ftin(right));
  s += dim(X(0), Y(ld), X(lw), Y(ld), -30, `LOT ${ftin(lw)}`, { s: 14 });
  s += dim(X(lw), Y(0), X(lw), Y(ld), 40, `LOT ${ftin(ld)}`, { s: 14 });
  s += north(1290, 150) + scaleBar(1110, 230, k);
  const rr = (LT.rearReq || 0) * 12, sr = (LT.sideReq || 0) * 12;
  const rows = [['Rear lot line', rr, rear], ['Left side', sr, left], ['Right side', sr, right]];
  let ty = 300; s += T(1100, ty, 'SETBACKS', { s: 15, w: 800 }) + L(1100, ty + 8, 1350, ty + 8, { w: 1.4 });
  s += T(1100, ty + 30, 'Line', { s: 12, w: 700 }) + T(1230, ty + 30, 'Req.', { s: 12, w: 700 }) + T(1290, ty + 30, 'Prov.', { s: 12, w: 700 });
  rows.forEach(([n, rq, pv], i) => { const yy = ty + 56 + i * 24; s += T(1100, yy, n, { s: 13 }) + T(1230, yy, rq ? ftin(rq) : 'verify', { s: 13 }) + T(1290, yy, ftin(pv), { s: 13, w: 700, f: (rq && pv < rq) || pv < 0 ? '#e4002b' : '#111' }); });
  if (rear < 0 || left < 0 || right < 0) s += T(1100, ty + 140, 'Deck crosses a lot line as drawn.', { s: 13, w: 700, f: '#e4002b' }) + T(1100, ty + 158, 'Check lot and house position.', { s: 13, f: '#e4002b' });
  s += T(60, 1010, 'Property lines per owner survey or house location plat. Verify easements, utilities, septic and wells before digging.', { s: 14 });
  s += T(60, 1032, `${d.zones && d.zones.length > 1 ? `L-shaped deck, ${ftin(d.W)} wide, up to ${ftin(d.D)} deep` : `Deck ${ftin(d.W)} × ${ftin(d.D)}`} at rear of house, ${ftin(dx)} from house corner. No part of the deck crosses an easement.`, { s: 14 });
  return frame(d, 'A0', 'Site plan', sc.label, s, meta);
}
function sheetElev(d, meta) {
  const jd = DEPTH[d.joist.size], bd = DEPTH[d.beam.size];
  const gH = d.guardReq ? 38 : 0, hh = d.H + 110;
  const st = d.stairs;
  const sc = pickScale(Math.max(d.W + (st && st.side !== 'front' ? st.totalRun : 0), d.D + (st && st.side === 'front' ? st.totalRun : 0)) + 120, hh, 1200, 360);
  const k = sc.k;
  let s = T(60, 70, 'ELEVATIONS', { s: 24, w: 800 }) + T(60, 92, `Scale ${sc.label}`, { s: 14, f: '#555' });
  const draw = (oy, title, len, side) => {
    const gy = oy + hh * k, ox = 140 + (st && st.side === 'left' && !side ? st.totalRun * k : 0);
    const X = (x) => ox + x * k, Y = (z) => gy - z * k;
    let o = T(60, oy - 6, title, { s: 16, w: 800 });
    o += L(60, gy, 1360, gy, { w: 2 }); for (let x = 60; x < 1360; x += 18) o += L(x, gy, x - 10, gy + 10, { w: 0.5 });
    if (!side) { const ext = Math.min(60, (ox - 60) / k), extR = Math.min(60, (1360 - X(len)) / k); o += R(X(-ext), Y(hh), (len + ext + extR) * k, hh * k, { f: '#f6f6f6', w: 1 }); o += R(X(len / 2 - 36), Y(d.H + 82), 72 * k, 82 * k, { f: '#fff' }) + T(X(len / 2), Y(d.H + 90), 'EXIST. DOOR', { a: 'middle', s: 12 }); }
    else o += hatch(X(-30), Y(hh), 30 * k, hh * k);
    const fb = d.beams[d.beams.length - 1], tj = d.H - d.dk.t, bb = tj - (fb.spec.flush ? 0 : jd) - bd;
    o += R(X(0), Y(d.H), len * k, (d.dk.t + jd) * k, { f: '#e2d3b5' });
    const dz = d.deep || d, postsX = side ? dz.beams.map((b) => b.y) : zonesOf(d).flatMap((z) => z.posts.filter((p) => p.y === z.beams[z.beams.length - 1].y).map((p) => p.x + z.ox));
    if (!side) o += R(X(0), Y(bb + bd), len * k, bd * k, { f: '#c9a978' });
    else for (const b of dz.beams) o += R(X(b.y - b.spec.plies * 0.75), Y(tj - (b.spec.flush ? 0 : jd)), b.spec.plies * 1.5 * k, DEPTH[b.spec.size] * k, { f: '#c9a978' });
    for (const px of postsX) { const b = side ? dz.beams.find((q) => q.y === px) : fb, pb = tj - (b.spec.flush ? 0 : jd) - DEPTH[b.spec.size]; o += R(X(px - 2.75), Y(pb), 5.5 * k, pb * k, { f: '#ddd' }); }
    if (d.guardReq) {
      o += R(X(0), Y(d.H + 37.5), len * k, 1.5 * k, { f: '#fff' }) + R(X(0), Y(d.H + 5.5), len * k, 3.5 * k, { f: '#fff', w: 0.8 });
      for (let x = 0; x <= len; x += 5.375) o += L(X(x), Y(d.H + 5.5), X(x), Y(d.H + 36), { w: 0.5 });
      for (let x = 0; x <= len; x += Math.min(72, len)) o += R(X(x - 1.75), Y(d.H + 36), 3.5 * k, 36 * k, { f: '#fff' });
    }
    if (st) {
      const along = side ? st.side === 'front' : st.side !== 'front';
      if (side && st.side !== 'front') { o += R(X(st.x0), Y(d.H), st.width * k, d.H * k, { f: '#fff', w: 1.4 }); for (let i = 1; i < st.risers; i++) o += L(X(st.x0), Y(d.H - i * st.riser), X(st.x0 + st.width), Y(d.H - i * st.riser), { w: 0.8 }); }
      if (!side && st.side === 'front') { o += R(X(st.x0), Y(d.H), st.width * k, d.H * k, { f: '#fff', w: 1.4 }); for (let i = 1; i < st.risers; i++) o += L(X(st.x0), Y(d.H - i * st.riser), X(st.x0 + st.width), Y(d.H - i * st.riser), { w: 0.8 }); }
      if (along) {
        const x0 = side ? d.D : (st.side === 'left' ? 0 : d.W), dir = !side && st.side === 'left' ? -1 : 1;
        let path = `M${X(x0)} ${Y(d.H)}`;
        for (let i = 1; i <= st.risers; i++) { path += ` L${X(x0 + dir * (i - 1) * st.run)} ${Y(d.H - i * st.riser)} L${X(x0 + dir * Math.min(i, st.treads) * st.run)} ${Y(d.H - i * st.riser)}`; }
        o += `<path d="${path}" fill="none" stroke="#111" stroke-width="1.6"/>`;
        if (st.handrail) o += L(X(x0), Y(d.H + 36), X(x0 + dir * st.totalRun), Y(36), { w: 2 }) + L(X(x0 + dir * st.totalRun), Y(0), X(x0 + dir * st.totalRun), Y(36), { w: 1.6 }) + (d.guardReq ? '' : L(X(x0), Y(d.H), X(x0), Y(d.H + 36), { w: 1.6 }));
      }
    }
    const runR = st && ((side && st.side === 'front') || (!side && st.side === 'right')) ? st.totalRun * k : 0, runL = st && !side && st.side === 'left' ? st.totalRun * k : 0;
    o += dim(X(len), Y(0), X(len), Y(d.H), 44 + runR, `${ftin(d.H)}`, { force: true, s: 13 });
    o += dim(X(0), Y(0), X(0), Y(d.H), -40 - runL, `${ftin(d.H)}`, { force: true, s: 13 });
    if (d.guardReq) o += dim(X(len), Y(d.H), X(len), Y(d.H + 36), 44 + runR, '36"', { force: true, s: 13 });
    o += T(Math.max(X(len / 2), 70 + textW('EXISTING GRADE, ASSUMED LEVEL. VERIFY HEIGHT AT EACH CORNER.', 12) / 2), gy + 30, 'EXISTING GRADE, ASSUMED LEVEL. VERIFY HEIGHT AT EACH CORNER.', { a: 'middle', s: 12, f: '#555' });
    return o;
  };
  s += draw(130, 'FRONT ELEVATION (FROM YARD)', d.W, false);
  s += draw(130 + hh * k + 120, 'SIDE ELEVATION', d.D, true);
  return frame(d, 'A2', 'Elevations', sc.label, s, meta);
}
function panel(x, y, w, h, n, title, body) {
  return R(x, y, w, h, { w: 1 }) + `<circle cx="${x + 26}" cy="${y + h - 26}" r="16" fill="#111"/>` + T(x + 26, y + h - 20, String(n), { a: 'middle', s: 15, w: 800, f: '#fff' }) + T(x + 52, y + h - 20, title, { s: 15, w: 800 }) + body;
}
function sheetDetails(d, meta) {
  const jd = DEPTH[d.joist.size], bd = DEPTH[d.beam.size];
  const PW = 425, PH = 470, gx = 60, gy = 40;
  const P = (i) => [gx + (i % 3) * (PW + 15), gy + Math.floor(i / 3) * (PH + 15)];
  let s = '';
  const k = 5.2;
  { // 1 ledger
    const [x, y] = P(0); let b = '';
    const lx = x + 160, ly = y + 70, lh = 7.25 * k * 1.3;
    b += hatch(x + 40, y + 40, 60, 300) + T(x + 70, y + 360, 'HOUSE', { a: 'middle', s: 12, w: 700 });
    b += R(x + 100, ly - 10, 1.5 * k * 1.3, (jd + 1) * k * 1.3 + 20, { f: '#e2d3b5' }) + R(x + 100 + 1.5 * k * 1.3, ly, 1.5 * k * 1.3, lh, { f: '#c9a978' });
    b += `<path d="M${x + 96} ${ly - 30} L${x + 96} ${ly - 4} L${x + 100 + 3 * k * 1.3 + 6} ${ly - 4} L${x + 100 + 3 * k * 1.3 + 6} ${ly + 8}" fill="none" stroke="#e4002b" stroke-width="2.4"/>`;
    for (const yy of [ly + 2 * k * 1.3, ly + lh - 2 * k * 1.3]) b += L(x + 104, yy, x + 100 + 3 * k * 1.3 + 14, yy, { w: 2.4 });
    b += R(x + 100 + 3 * k * 1.3, ly, 105, jd * k * 1.3, { f: '#f4ead8' });
    b += callout(x + 120, ly - 4, x + 252, y + 60, ['Z-FLASHING', 'Under siding, over ledger'], { a: 'start', s: 13 });
    b += callout(x + 108, ly + 2 * k * 1.3, x + 252, y + 120, [`½" HDG LAGS @ ${ledg(d).sp || '—'}" O.C.`, ...(ledg(d).wsp ? [`Wing: ${ledg(d).wsp}" o.c.`] : []), 'Staggered, 2" from edges', '4 per end, 2–5" from end'], { a: 'start', s: 13 });
    b += callout(x + 150, ly + jd * k * 0.7, x + 252, y + 210, [`${ledg(d).size} PT LEDGER`, ...(ledg(d).wsize ? [`Wing: ${ledg(d).wsize}`] : []), 'To 2× band joist only', 'Not to veneer or cantilever'], { a: 'start', s: 13 });
    b += callout(x + 190, ly + jd * k * 1.3 - 6, x + 252, y + 300, ['H1 JOIST HANGER', `${d.joist.size.replace('x', '×')} @ ${d.spacing}" o.c.`], { a: 'start', s: 13 });
    s += panel(x, y, PW, PH, 1, 'LEDGER CONNECTION', d.attached ? b : T(x + 40, y + 80, 'Freestanding deck: no ledger.', { s: 15 }) + T(x + 40, y + 104, 'Second beam at house side, 6" off wall.', { s: 14 }));
  }
  { // 2 guard post
    const [x, y] = P(1); let b = ''; const kk = 4.2;
    const rx = x + 120, top = y + 60, deckY = top + 36 * kk;
    b += R(rx - 3.5 * kk, top, 3.5 * kk, (36 + 1 + jd) * kk, { f: '#fff', w: 1.4 });
    b += R(rx, deckY, 1.5 * kk, jd * kk, { f: '#e2d3b5' }) + R(rx - 120, deckY, 120 - 3.5 * kk, 1 * kk, { f: '#c9a978' });
    b += R(rx - 3.5 * kk - 1.5 * kk, deckY + 1 * kk, 1.5 * kk, jd * kk - 1 * kk, { f: '#f4ead8', w: 0.8 });
    for (const yy of [deckY + 2 * kk, deckY + (jd - 2) * kk]) b += L(rx - 3.5 * kk - 6, yy, rx + 1.5 * kk + 8, yy, { w: 2.4 });
    b += R(rx - 3.5 * kk - 1.5 * kk - 14, deckY + 6, 10, jd * kk - 12, { f: '#888', w: 0.6 });
    b += dim(rx - 3.5 * kk, top, rx - 3.5 * kk, deckY, -30, '36" MIN', { force: true, s: 12 });
    b += callout(rx - 1.75 * kk, top + 30, x + 200, top + 10, ['4×4 PT POST, NOT NOTCHED', 'Max 6\' o.c.'], { a: 'start', s: 13 });
    b += callout(rx + 1.5 * kk + 4, deckY + 2 * kk, x + 200, top + 80, ['(2) ½" THRU-BOLTS', 'With washers'], { a: 'start', s: 13 });
    b += callout(rx - 3.5 * kk - 9, deckY + jd * kk / 2, x + 200, top + 140, ['H6 HOLD-DOWN, 1,800 LB', 'Into full-depth blocking'], { a: 'start', s: 13 });
    b += callout(rx - 40, top + 80, x + 200, top + 200, ['2×2 BALUSTERS', '4" sphere max opening'], { a: 'start', s: 13 });
    s += panel(x, y, PW, PH, 2, 'GUARD POST', d.guardReq ? b : T(x + 40, y + 80, 'Deck 30" or less above grade.', { s: 15 }) + T(x + 40, y + 104, 'Guard not required (R312.1.1).', { s: 14 }));
  }
  { // 3 joist to beam
    const [x, y] = P(2); let b = ''; const kk = 4.4;
    const bx = x + 140, bt = y + 150;
    b += R(bx, bt, d.beam.plies * 1.5 * kk, bd * kk, { f: '#c9a978' });
    b += R(x + 40, bt - jd * kk, 300, jd * kk, { f: '#f4ead8' });
    b += `<path d="M${bx - 6} ${bt - jd * kk + 10} L${bx - 6} ${bt + 20} L${bx + 4} ${bt + 20}" fill="none" stroke="#555" stroke-width="3"/>`;
    b += R(bx + d.beam.plies * 1.5 * kk / 2 - 2.75 * kk, bt + bd * kk, 5.5 * kk, 90, { f: '#ddd' }) + R(bx + d.beam.plies * 1.5 * kk / 2 - 2.75 * kk - 4, bt + bd * kk - 10, 5.5 * kk + 8, 18, { f: 'none', w: 2.2, c: '#555' });
    b += callout(bx - 6, bt, x + 236, y + 40, ['H2 HURRICANE TIE', 'Each joist at beam'], { a: 'start', s: 13 });
    b += callout(bx + 10, bt + bd * kk / 2, x + 236, y + 230, [`(${d.beam.plies}) ${d.beam.size.replace('x', '×')} BEAM`, '10d @ 16" o.c., 2 rows'], { a: 'start', s: 13 });
    b += callout(bx + 2, bt + bd * kk, x + 236, y + 300, ['H3 POST CAP', 'Full bearing each ply'], { a: 'start', s: 13 });
    b += T(x + 40, y + 380, 'Joist bearing 1½" min on wood.', { s: 13 }) + T(x + 40, y + 398, 'Block between joists at beam.', { s: 13 });
    s += panel(x, y, PW, PH, 3, 'JOIST TO BEAM', b);
  }
  { // 4 footing
    const [x, y] = P(3); let b = ''; const f = d.footings[d.footings.length - 1]; const kk = 3.4;
    const cx = x + 130, gyy = y + 150;
    b += L(x + 30, gyy, x + 236, gyy, { w: 2 });
    b += R(cx - 2.75 * kk, y + 40, 5.5 * kk, gyy - y - 40 - 4, { f: '#ddd' });
    b += R(cx - 5 * kk, gyy - 2 * kk, 10 * kk, (f.depth - f.thick + 2) * kk, { f: '#eee', d: '3 3' });
    b += R(cx - f.dia / 2 * kk, gyy + (f.depth - f.thick) * kk, f.dia * kk, f.thick * kk, { f: '#ccc', w: 1.6 });
    b += dim(cx + f.dia / 2 * kk, gyy, cx + f.dia / 2 * kk, gyy + f.depth * kk, 24, `${f.depth}"`, { force: true, s: 12 });
    b += callout(cx, gyy - 8, x + 236, y + 60, ['H4 POST BASE', '1" standoff, ½" anchor'], { a: 'start', s: 13 });
    b += callout(cx + 5 * kk, gyy + 30, x + 236, y + 150, ['10" PIER TUBE', 'Concrete, 2,500 psi min'], { a: 'start', s: 13 });
    b += callout(cx + f.dia / 2 * kk - 4, gyy + (f.depth - f.thick / 2) * kk, x + 236, y + 240, [`${f.dia}" × ${f.thick}" FOOTING`, 'Undisturbed soil, below frost'], { a: 'start', s: 13 });
    if (d.knee) b += T(x + 30, y + 400, 'Posts over 30": 2×6 knee braces at 45°,', { s: 13 }) + T(x + 30, y + 418, '2\' legs, ½" lag + (2) 20d each end.', { s: 13 });
    s += panel(x, y, PW, PH, 4, 'FOOTING AND POST', b);
  }
  { // 5 lateral
    const [x, y] = P(4); let b = '';
    if (d.attached) {
      b += hatch(x + 40, y + 60, 120, 90) + T(x + 100, y + 50, 'HOUSE FLOOR JOIST', { a: 'middle', s: 11, w: 700 });
      b += R(x + 160, y + 60, 14, 90, { f: '#e2d3b5' }) + R(x + 174, y + 70, 14, 70, { f: '#c9a978' }) + R(x + 188, y + 70, 180, 70, { f: '#f4ead8' });
      b += L(x + 60, y + 105, x + 330, y + 105, { w: 2.6, c: '#e4002b' });
      b += R(x + 64, y + 92, 18, 26, { f: '#555', w: 0.5 }) + R(x + 300, y + 92, 18, 26, { f: '#555', w: 0.5 });
      b += callout(x + 310, y + 118, x + 230, y + 230, ['H5 HOLD-DOWN, 1,500 LB', 'Each end of deck,', 'within 24" of the end'], { a: 'start', s: 13 });
      b += callout(x + 220, y + 105, x + 60, y + 230, ['½" THREADED ROD', 'Through band and ledger'], { a: 'start', s: 13 });
    } else b += T(x + 40, y + 80, 'Freestanding: diagonal knee braces', { s: 15 }) + T(x + 40, y + 104, 'both directions at each post.', { s: 15 });
    s += panel(x, y, PW, PH, 5, 'LATERAL LOAD, R507.9.2', b);
  }
  { // 6 stair
    const [x, y] = P(5); let b = ''; const st = d.stairs;
    if (st) {
      const kk = Math.min(140 / (st.totalRun + 40), 300 / (d.H + 50));
      const x0 = x + 70, y0 = y + 40 + 40 * kk;
      b += R(x + 20, y0, x0 - x - 20, 6, { f: '#c9a978' }) + R(x + 20, y0 + 6, x0 - x - 20, 7.25 * kk, { f: '#f4ead8' }) + T(x + 24, y0 - 8, 'DECK', { s: 11, w: 700 });
      let path = `M${x0} ${y0}`;
      for (let i = 1; i <= st.risers; i++) path += ` L${x0 + (i - 1) * st.run * kk} ${y0 + i * st.riser * kk} L${x0 + Math.min(i, st.treads) * st.run * kk + (i === st.risers ? 0 : 0)} ${y0 + i * st.riser * kk}`;
      b += `<path d="${path}" fill="none" stroke="#111" stroke-width="2"/>`;
      b += L(x0, y0 + 9 * kk, x0 + (st.totalRun + 2) * kk, y0 + d.H * kk + 4, { w: 1.2, d: '6 4' });
      b += R(x0 + st.totalRun * kk - 4, y0 + d.H * kk, 36 * kk, 8, { f: '#ccc' });
      if (st.handrail) { const ex = x0 + (st.treads - 1) * st.run * kk, ey = y0 + (d.H - st.riser - 36) * kk; b += L(x0 + 2, y0 - 36 * kk, ex, ey, { w: 2.4 }) + L(x0 + 2, y0 - 36 * kk, x0 + 2, y0, { w: 1.6 }) + L(ex, ey, ex, y0 + (d.H - st.riser) * kk, { w: 1.6 }); }
      b += callout(x0 + st.run * kk * 1.5, y0 + st.riser * kk * 2, x + 236, y + 60, [`${st.risers} RISERS @ ${st.riser.toFixed(2)}"`, `${st.treads} treads @ ${st.run}"`, `${st.width}" wide`], { a: 'start', s: 13 });
      b += callout(x0 + st.totalRun * kk * 0.6, y0 + d.H * kk * 0.7, x + 236, y + 170, [`(${st.stringers}) 2×12 STRINGERS`, `${(st.width / (st.stringers - 1)).toFixed(0)}" o.c., 5" min throat`, 'H7 at rim'], { a: 'start', s: 13 });
      b += callout(x0 + st.totalRun * kk + 20, y0 + d.H * kk + 4, x + 236, y + 280, ['36" × 36" CONCRETE PAD', '4" thick, not bare ground'], { a: 'start', s: 13 });
      if (st.handrail) b += T(x + 24, y + 400, 'Handrail 34–38", graspable 1¼–2" round.', { s: 13 });
      b += T(x + 24, y + 418, 'Light at top landing, switched inside (R303.8).', { s: 13 });
    } else b += T(x + 40, y + 80, 'No stair.', { s: 15 });
    s += panel(x, y, PW, PH, 6, 'STAIR SECTION', b);
  }
  return frame(d, 'D1', 'Details', 'NTS', s, meta);
}
function sheetSchedules(d, meta) {
  let s = T(60, 70, 'SCHEDULES', { s: 24, w: 800 });
  let y = 120;
  const table = (title, cols, xs, rows) => {
    let o = T(60, y, title, { s: 16, w: 800 }); y += 30;
    cols.forEach((c, i) => { o += T(xs[i], y, c, { s: 12, w: 700 }); }); o += L(60, y + 8, 1340, y + 8, { w: 1.4 });
    rows.forEach((r) => { y += 26; r.forEach((v, i) => { o += T(xs[i], y, String(v), { s: 14, w: i ? 400 : 700 }); }); o += L(60, y + 9, 1340, y + 9, { w: 0.3, c: '#999' }); });
    y += 50; return o;
  };
  s += table('CONNECTOR SCHEDULE', ['MARK', 'LOCATION', 'MODEL (OR APPROVED EQUAL WITH ESR)', 'FASTENERS', 'QTY'], [60, 140, 420, 900, 1200], d.connectors);
  const pt = d.species.startsWith('Southern') ? 'SYP' : d.species.startsWith('Doug') ? 'DF-L / HF / SPF' : 'Redwood / cedar';
  s += table('LUMBER SCHEDULE', ['MEMBER', 'SIZE', 'SPECIES AND GRADE', 'TREATMENT'], [60, 300, 520, 900], [
    ['Posts', d.post.size.replace('x', '×'), `${pt} No. 2`, 'PT, UC4B ground contact'],
    ...d.beams.map((bm) => [`Beam ${bm.id}`, `(${bm.spec.plies}) ${bm.spec.size.replace('x', '×')}`, `${pt} No. 2`, 'PT, UC4A']),
    ['Joists, rim', `${d.joist.size.replace('x', '×')} @ ${d.spacing}"`, `${pt} No. 2`, 'PT, UC4A'],
    ...(d.attached ? [['Ledger', `${ledg(d).size}${ledg(d).wsize ? `; wing ${ledg(d).wsize}` : ''}`, `${pt} No. 2`, 'PT, UC4A']] : []),
    ...(d.stairs ? [['Stringers', '2×12', `${pt} No. 2`, 'PT, UC4A']] : []),
    ...(d.guardReq ? [['Guard posts', '4×4', `${pt} No. 2`, 'PT, UC4A']] : [])
  ]);
  const comp = d.inp.decking === 'composite';
  s += table('DECKING AND FASTENING', ['ITEM', 'SPEC'], [60, 300], [
    ['Decking', comp ? `Composite, brand: ________________  ICC-ES ESR-______` : d.dk.name],
    ['Fastening', comp ? 'Per manufacturer ESR; hidden clips or screws at each joist' : '(2) #10 × 3" coated deck screws per joist; ⅛" gap'],
    ['Span', `Joists at ${d.spacing}" o.c.; each board over 3 joists min; joints over joists`],
    ['Hardware', 'Hot-dip galvanized G185 (ZMAX) or stainless, matching connectors']
  ]);
  return frame(d, 'D2', 'Schedules', null, s, meta);
}

function sheets(d, opts) {
  const list = [['A0', sheetSite], ['A1', sheetPlan], ['A2', sheetElev], ['S1', sheetFraming], ['S2', sheetFoundation], ['S3', sheetSection], ['D1', sheetDetails], ['D2', sheetSchedules], ['M1', sheetMaterials], ['C1', sheetCode]];
  return list.map(([id, fn], i) => ({ id, svg: fn(d, { ...opts, idx: i + 1, total: list.length }) }));
}
root.Sheets = { sheets };
})(typeof window !== 'undefined' ? window : globalThis);
