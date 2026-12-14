(function (root) {
const { ftin, DEPTH } = root.Shed;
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
    ['DESIGN BASIS', '2021 IRC, prescriptive'], ['ROOF LOAD', d.load === 'LL20' ? '20 psf roof live load' : `${d.load.slice(1)} psf ground snow`], ['WIND / SEISMIC', `${d.V} mph, Exp ${d.exp}, SDC ${d.sdc}`], ['LUMBER', `No. 2 ${root.Shed.SPECIES[d.species]}`],
    ['DATE', date], ['SCALE', scale || 'As noted']
  ];
  if (meta.owner) rows[2][1] = meta.owner;
  if (meta.address) rows[1][1] = meta.address;
  let tb = R(TB, 20, SW - TB - 20, SH - 40, { w: 2.4 });
  tb += `<rect x="${TB}" y="20" width="${SW - TB - 20}" height="96" fill="#111"/>`;
  tb += T(TB + 20, 64, 'DECKWRIGHT', { s: 30, w: 800, f: '#fff' }) + T(TB + 20, 94, 'Shed plan set', { s: 15, f: '#fff' });
  rows.forEach(([k, v], i) => { const y = 146 + i * 60; tb += T(TB + 20, y, k, { s: 12, f: '#666', w: 700 }) + fitLines(v).map(([t, sz, dy]) => T(TB + 20, y + dy, t, { s: sz })).join('') + L(TB, y + 40, SW - 20, y + 40, { w: 0.6 }); });
  ['Prescriptive design per 2021 IRC', 'from owner-supplied inputs.', 'Not engineered. Not sealed.'].forEach((t, i) => { tb += T(TB + 20, 792 + i * 17, t, { s: 13, f: '#111', w: i === 2 ? 700 : 400 }); });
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
function scaleBar(x, y, k) {
  let o = ''; const ft = [20, 10, 5, 2, 1].find((f) => 4 * f * 12 * k <= 220) || 1;
  for (let i = 0; i < 4; i++) o += R(x + i * ft * 12 * k, y, ft * 12 * k, 8, { f: i % 2 ? '#fff' : '#111', w: 1 });
  o += T(x, y + 26, '0', { s: 12 }) + T(x + 2 * ft * 12 * k, y + 26, `${2 * ft}'`, { s: 12, a: 'middle' }) + T(x + 4 * ft * 12 * k, y + 26, `${4 * ft}'`, { s: 12, a: 'middle' });
  return o;
}
function north(x, y) {
  return `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="#111" stroke-width="1.6"/><path d="M${x} ${y - 22} L${x + 10} ${y + 12} L${x} ${y + 4} L${x - 10} ${y + 12} Z" fill="#111"/>` + T(x, y - 32, 'N', { s: 16, w: 800, a: 'middle' });
}
function panel(x, y, w, h, n, title, body) {
  return R(x, y, w, h, { w: 1 }) + `<circle cx="${x + 26}" cy="${y + h - 26}" r="16" fill="#111"/>` + T(x + 26, y + h - 20, String(n), { a: 'middle', s: 15, w: 800, f: '#fff' }) + T(x + 52, y + h - 20, title, { s: 15, w: 800 }) + body;
}
const SK = { SW, SH, TB, esc, pickScale, SCALES, SITE_SCALES, T, L, R, textW, segHits, segX, dimChain, dim, callout, stackDown, stack, frame, hatch, TW, scaleBar, north, panel,
  setObst: (o) => { OBST = o; }, getObst: () => OBST, setLegs: (l) => { LEGS = l; }, getLegs: () => LEGS };
root.SK = SK;
})(typeof window !== 'undefined' ? window : globalThis);
