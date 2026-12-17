import { intersect, isConvex, quadArea, type Line, type Point, type Quad } from './geometry.ts';
import type { Rgb } from './image.ts';

export const CARD_ASPECT = 63 / 88;

interface EdgeMap {
  width: number;
  height: number;
  mag: Float32Array;
  angle: Float32Array;
  edge: Uint8Array;
  points: number[];
}

interface HoughLine extends Line {
  votes: number;
  virtual: boolean;
  track?: Track;
}

interface Track {
  hits: Int32Array;
  seen: Int32Array;
  diag: number;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
}

export interface Detection {
  quad: Quad;
  score: number;
  uniform: number;
  agree: boolean;
  cropped: boolean;
}

const MIN_EDGE = 6;
const ACCEPT = 0.42;
const ACCEPT_CROPPED = 0.6;

export function detectCard(img: Rgb): Detection | null {
  const edges = edgeMap(smooth(smooth(img)));
  const lines = houghLines(edges, img);
  if ((globalThis as { DBG?: boolean }).DBG) console.log('lines', lines.map((l) => `${(Math.atan2(l.ny, l.nx) * 180 / Math.PI).toFixed(0)}/${l.c.toFixed(0)}/${l.votes}`).join(' '));
  const { width: W, height: H } = img;
  lines.push(
    { nx: 1, ny: 0, c: 0, votes: 0, virtual: true },
    { nx: 1, ny: 0, c: W - 1, votes: 0, virtual: true },
    { nx: 0, ny: 1, c: 0, votes: 0, virtual: true },
    { nx: 0, ny: 1, c: H - 1, votes: 0, virtual: true },
  );
  for (const l of lines) if (!l.virtual) l.track = track(edges, l);
  const minDim = Math.min(W, H);
  const pairs: [HoughLine, HoughLine][] = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i]!, b = lines[j]!;
      if (a.virtual && b.virtual) continue;
      if (angleBetween(a, b) > 0.5) continue;
      const sep = Math.abs(signedDist(a, W / 2, H / 2) - signedDist(b, W / 2, H / 2) * Math.sign(a.nx * b.nx + a.ny * b.ny));
      if (sep < 0.12 * minDim) continue;
      pairs.push([a, b]);
    }
  }
  const fulls: Detection[] = [];
  let nq = 0, ns = 0, nu = 0;
  let partial: Detection | null = null;
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; j < pairs.length; j++) {
      const [a1, a2] = pairs[i]!, [b1, b2] = pairs[j]!;
      const cross = angleBetween(a1, b1);
      if (cross < Math.PI / 3) continue;
      const nVirtual = +a1.virtual + +a2.virtual + +b1.virtual + +b2.virtual;
      if (nVirtual > 2) continue;
      const sides: HoughLine[] = [a1, b1, a2, b2];
      nq++;
      const quad = corners(sides);
      if (!quad) continue;
      const area = Math.abs(quadArea(quad));
      if (area < 0.03 * W * H) continue;
      const inside = quad.every((p) => p.x >= -1 && p.y >= -1 && p.x <= W && p.y <= H);
      if (nVirtual === 0) {
        if (!quad.every((p) => p.x >= -0.35 * W && p.y >= -0.35 * H && p.x <= 1.35 * W && p.y <= 1.35 * H)) continue;
        const s0 = sideLen(quad, 0), s1 = sideLen(quad, 1), s2 = sideLen(quad, 2), s3 = sideLen(quad, 3);
        const a = (s0 + s2) / 2, b = (s1 + s3) / 2;
        const firstVertical = Math.abs(quad[1].y - quad[0].y) > Math.abs(quad[1].x - quad[0].x);
        const ratio = firstVertical ? b / a : a / b;
        if (ratio < 0.58 || ratio > 0.86) continue;
      } else if (area < 0.1 * W * H || !quad.every((p) => p.x >= -0.35 * W && p.y >= -0.35 * H && p.x <= 1.35 * W && p.y <= 1.35 * H)) continue;
      ns++;
      const q = scoreQuad(img, quad, [1, 2, 3, 0].map((k) => sides[k]!));
      if (q) nu++;
      if ((globalThis as { DBG?: boolean }).DBG && nVirtual > 0) console.log('pq', nVirtual, q ? `${q.support.toFixed(2)} ${q.uniform.toFixed(2)}` : 'null', quad.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' '));
      if (!q) continue;
      const score = q.support * q.uniform * q.uniform;
      if (nVirtual === 0 && inside) {
        if (score >= ACCEPT * 0.6) fulls.push({ quad, score, uniform: q.uniform, agree: q.agree, cropped: false });
      } else if (!partial || q.support * q.strict * q.strict > partial.score) {
        partial = { quad, score: q.support * q.strict * q.strict, uniform: q.strict, agree: q.agree, cropped: true };
      }
    }
  }
  if ((globalThis as { DBG?: boolean }).DBG) for (const f of [...fulls].sort((a, b) => b.score - a.score).slice(0, 12)) console.log(f.score.toFixed(2), f.uniform.toFixed(2), f.agree, Math.round(Math.abs(quadArea(f.quad))), f.quad.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' '));
  if ((globalThis as { DBG?: boolean }).DBG) console.log('counts', lines.length, pairs.length, nq, ns, nu);
  const full = outermost(fulls);
  if (full) return full;
  if ((globalThis as { DBG?: boolean }).DBG) console.log('partial', partial?.score, partial?.quad);
  if (partial && partial.score >= ACCEPT_CROPPED) return partial;
  return null;
}

function smooth(img: Rgb): Rgb {
  const { width: W, height: H } = img;
  const blur = (src: Float32Array): Float32Array => {
    const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const l = src[y * W + Math.max(0, x - 1)]!, c = src[y * W + x]!, r = src[y * W + Math.min(W - 1, x + 1)]!;
        tmp[y * W + x] = (l + 2 * c + r) / 4;
      }
    }
    for (let y = 0; y < H; y++) {
      const u = Math.max(0, y - 1) * W, m = y * W, d = Math.min(H - 1, y + 1) * W;
      for (let x = 0; x < W; x++) out[m + x] = (tmp[u + x]! + 2 * tmp[m + x]! + tmp[d + x]!) / 4;
    }
    return out;
  };
  return { width: W, height: H, r: blur(img.r), g: blur(img.g), b: blur(img.b) };
}

function edgeMap(img: Rgb): EdgeMap {
  const { width: W, height: H } = img;
  const mag = new Float32Array(W * H), angle = new Float32Array(W * H), gxs = new Float32Array(W * H), gys = new Float32Array(W * H);
  const chans = [img.r, img.g, img.b];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      let best = -1, bgx = 0, bgy = 0;
      for (const c of chans) {
        const gx = (c[i - W + 1]! + 2 * c[i + 1]! + c[i + W + 1]! - c[i - W - 1]! - 2 * c[i - 1]! - c[i + W - 1]!) / 4;
        const gy = (c[i + W - 1]! + 2 * c[i + W]! + c[i + W + 1]! - c[i - W - 1]! - 2 * c[i - W]! - c[i - W + 1]!) / 4;
        const m = gx * gx + gy * gy;
        if (m > best) { best = m; bgx = gx; bgy = gy; }
      }
      mag[i] = Math.sqrt(best);
      gxs[i] = bgx; gys[i] = bgy;
      angle[i] = Math.atan2(bgy, bgx);
    }
  }
  const edge = new Uint8Array(W * H);
  const points: number[] = [];
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const i = y * W + x;
      const m = mag[i]!;
      if (m < MIN_EDGE) continue;
      const ax = Math.abs(gxs[i]!), ay = Math.abs(gys[i]!);
      let off: number;
      if (ay < 0.414 * ax) off = 1;
      else if (ax < 0.414 * ay) off = W;
      else off = gxs[i]! * gys[i]! > 0 ? W + 1 : W - 1;
      if (m >= mag[i - off]! && m > mag[i + off]!) {
        edge[i] = 1;
        points.push(i);
      }
    }
  }
  return { width: W, height: H, mag, angle, edge, points };
}

const N_THETA = 180;
const MAX_LINES = 48;

function houghLines(e: EdgeMap, img: Rgb): HoughLine[] {
  const { width: W, height: H } = e;
  const diag = Math.ceil(Math.hypot(W, H));
  const nRho = 2 * diag + 1;
  const acc = new Int32Array(N_THETA * nRho);
  const cos = new Float64Array(N_THETA), sin = new Float64Array(N_THETA);
  for (let t = 0; t < N_THETA; t++) { cos[t] = Math.cos((t * Math.PI) / N_THETA); sin[t] = Math.sin((t * Math.PI) / N_THETA); }
  for (const i of e.points) {
    const x = i % W, y = (i - x) / W;
    let a = e.angle[i]!;
    if (a < 0) a += Math.PI;
    const tc = Math.round((a / Math.PI) * N_THETA);
    for (let dt = -2; dt <= 2; dt++) {
      const t = (((tc + dt) % N_THETA) + N_THETA) % N_THETA;
      const rho = Math.round(x * cos[t]! + y * sin[t]!) + diag;
      acc[t * nRho + rho]!++;
    }
  }
  const minVotes = Math.max(20, 0.12 * Math.min(W, H));
  if ((globalThis as { DBG?: boolean }).DBG) for (let t = 88; t <= 92; t++) console.log('acc', t, Array.from({ length: 12 }, (_, k) => acc[t * nRho + 150 + k + diag]).join(','));
  const peaks: { t: number; r: number; v: number }[] = [];
  for (let t = 0; t < N_THETA; t++) {
    for (let r = 0; r < nRho; r++) {
      const v = acc[t * nRho + r]!;
      if (v < minVotes) continue;
      let isMax = true;
      for (let dt = -2; dt <= 2 && isMax; dt++) {
        const tt = t + dt;
        if (tt < 0 || tt >= N_THETA) continue;
        for (let dr = -2; dr <= 2; dr++) {
          const rr = r + dr;
          if (rr < 0 || rr >= nRho || (dt === 0 && dr === 0)) continue;
          const o = acc[tt * nRho + rr]!;
          if (o > v || (o === v && (dt < 0 || (dt === 0 && dr < 0)))) { isMax = false; break; }
        }
      }
      if (isMax) peaks.push({ t, r, v });
    }
  }
  peaks.sort((a, b) => b.v - a.v);
  const out: HoughLine[] = [];
  const minRun = 0.18 * Math.min(W, H);
  for (const p of peaks) {
    if (out.length >= MAX_LINES) break;
    const l = refineLine(e, { nx: cos[p.t]!, ny: sin[p.t]!, c: p.r - diag, votes: p.v, virtual: false });
    if (uniformRun(img, l) < minRun) continue;
    if (out.some((o) => angleBetween(o, l) < 0.015 && Math.abs(o.c - l.c * Math.sign(o.nx * l.nx + o.ny * l.ny)) < 1.5)) continue;
    out.push(l);
  }
  return out;
}

function refineLine(e: EdgeMap, l: HoughLine): HoughLine {
  const W = e.width;
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, n = 0;
  for (const i of e.points) {
    const x = i % W, y = (i - x) / W;
    if (Math.abs(l.nx * x + l.ny * y - l.c) > 1.5) continue;
    const a = e.angle[i]!;
    if (Math.abs(Math.cos(a) * l.nx + Math.sin(a) * l.ny) < 0.9) continue;
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; n++;
  }
  if (n < 10) return l;
  const mx = sx / n, my = sy / n;
  const cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my;
  const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let nx = -Math.sin(theta), ny = Math.cos(theta);
  if (nx * l.nx + ny * l.ny < 0) { nx = -nx; ny = -ny; }
  return { nx, ny, c: nx * mx + ny * my, votes: l.votes, virtual: false };
}

function angleBetween(a: Line, b: Line): number {
  const d = Math.abs(a.nx * b.nx + a.ny * b.ny);
  return Math.acos(Math.min(1, d));
}

function signedDist(l: Line, x: number, y: number): number {
  return l.nx * x + l.ny * y - l.c;
}

function corners(sides: Line[]): Quad | null {
  const pts: Point[] = [];
  for (let k = 0; k < 4; k++) {
    const p = intersect(sides[k]!, sides[(k + 1) % 4]!);
    if (!p) return null;
    pts.push(p);
  }
  const q = pts as Quad;
  return isConvex(q) ? q : null;
}

function sideLen(q: Quad, k: number): number {
  const a = q[k]!, b = q[(k + 1) % 4]!;
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function sampleChannel(c: Float32Array, W: number, H: number, x: number, y: number): number {
  const x0 = Math.max(0, Math.min(W - 2, Math.floor(x))), y0 = Math.max(0, Math.min(H - 2, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0));
  const i = y0 * W + x0;
  return (c[i]! * (1 - fx) + c[i + 1]! * fx) * (1 - fy) + (c[i + W]! * (1 - fx) + c[i + W + 1]! * fx) * fy;
}

interface Band {
  n: number;
  r: Float64Array;
  g: Float64Array;
  b: Float64Array;
  side: Int8Array;
}

const N_SUPPORT = 8;

function aligned(e: EdgeMap, px: number, py: number, nx: number, ny: number): boolean {
  const W = e.width;
  for (let d = -2; d <= 2; d++) {
    const i = Math.round(py + ny * d) * W + Math.round(px + nx * d);
    if (e.edge[i] && Math.abs(Math.cos(e.angle[i]!) * nx + Math.sin(e.angle[i]!) * ny) > 0.9) return true;
  }
  return false;
}

function track(e: EdgeMap, l: Line): Track {
  const { width: W, height: H } = e;
  const diag = Math.ceil(Math.hypot(W, H));
  const n = 2 * diag + 1;
  const hits = new Int32Array(n + 1), seen = new Int32Array(n + 1);
  const dx = -l.ny, dy = l.nx, x0 = l.nx * l.c, y0 = l.ny * l.c;
  for (let i = 0; i < n; i++) {
    const t = i - diag;
    const px = x0 + dx * t, py = y0 + dy * t;
    const inside = px >= 2 && py >= 2 && px <= W - 3 && py <= H - 3;
    seen[i + 1] = seen[i]! + (inside ? 1 : 0);
    hits[i + 1] = hits[i]! + (inside && aligned(e, px, py, l.nx, l.ny) ? 1 : 0);
  }
  return { hits, seen, diag, x0, y0, dx, dy };
}

function along(tr: Track, a: Point, b: Point, flo: number, fhi: number): { hit: number; seen: number } {
  const ta = (a.x - tr.x0) * tr.dx + (a.y - tr.y0) * tr.dy, tb = (b.x - tr.x0) * tr.dx + (b.y - tr.y0) * tr.dy;
  let lo = ta + (tb - ta) * flo, hi = ta + (tb - ta) * fhi;
  if (lo > hi) [lo, hi] = [hi, lo];
  const n = tr.hits.length - 1;
  const i0 = Math.max(0, Math.min(n, Math.round(lo) + tr.diag)), i1 = Math.max(0, Math.min(n, Math.round(hi) + tr.diag));
  return { hit: tr.hits[i1]! - tr.hits[i0]!, seen: tr.seen[i1]! - tr.seen[i0]! };
}

function scoreQuad(img: Rgb, q: Quad, edgeLines: HoughLine[]): { support: number; uniform: number; agree: boolean; strict: number } | null {
  const { width: W, height: H } = img;
  let supportSum = 0, real = 0;
  for (let k = 0; k < 4; k++) {
    const tr = edgeLines[k]!.track;
    if (!tr) continue;
    const a = q[k]!, b = q[(k + 1) % 4]!;
    const main = along(tr, a, b, 0.12, 0.88);
    const span = Math.hypot(b.x - a.x, b.y - a.y) * 0.76;
    if (main.seen < span / 3 || main.hit / main.seen < 0.35) return null;
    for (const [lo, hi, adjacent] of [[0.06, 0.18, edgeLines[(k + 3) % 4]!.virtual], [0.82, 0.94, edgeLines[(k + 1) % 4]!.virtual]] as const) {
      if (!adjacent) continue;
      const end = along(tr, a, b, lo, hi);
      if (end.seen >= 3 && end.hit / end.seen < 0.6) return null;
    }
    supportSum += main.hit / main.seen;
    real++;
  }
  if (real < 2) return null;
  const support = supportSum / real;
  if (support < 0.5) return null;
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  const short = Math.min(sideLen(q, 0), sideLen(q, 1), sideLen(q, 2), sideLen(q, 3));
  const depth = Math.max(2, Math.min(3.5, 0.009 * short));
  const cap = real * N_SUPPORT;
  const band: Band = { n: 0, r: new Float64Array(cap), g: new Float64Array(cap), b: new Float64Array(cap), side: new Int8Array(cap) };
  for (let k = 0; k < 4; k++) {
    if (edgeLines[k]!.virtual) continue;
    const a = q[k]!, b = q[(k + 1) % 4]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    if ((cx - (a.x + b.x) / 2) * nx + (cy - (a.y + b.y) / 2) * ny < 0) { nx = -nx; ny = -ny; }
    for (let s = 0; s < N_SUPPORT; s++) {
      const f = 0.12 + (0.76 * (s + 0.5)) / N_SUPPORT;
      const px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f;
      if (px < 2 || py < 2 || px > W - 3 || py > H - 3) continue;
      const bx = px + nx * depth, by = py + ny * depth;
      const i = band.n++;
      band.r[i] = sampleChannel(img.r, W, H, bx, by); band.g[i] = sampleChannel(img.g, W, H, bx, by); band.b[i] = sampleChannel(img.b, W, H, bx, by);
      band.side[i] = k;
    }
  }
  return { support, ...uniformity(band) };
}

function median(xs: Float64Array): number {
  const a = xs.slice().sort();
  return a[a.length >> 1]!;
}

function uniformity(band: Band): { uniform: number; strict: number; agree: boolean } {
  const n = band.n;
  if (n === 0) return { uniform: 0, strict: 0, agree: false };
  const cr = new Float64Array(n), cg = new Float64Array(n), l = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const s = band.r[i]! + band.g[i]! + band.b[i]! + 30;
    cr[i] = band.r[i]! / s; cg[i] = band.g[i]! / s; l[i] = s;
  }
  const mr = median(cr), mg = median(cg), ml = median(l);
  let ok = 0, strict = 0;
  for (let i = 0; i < n; i++) {
    const dc = Math.abs(cr[i]! - mr) + Math.abs(cg[i]! - mg);
    const lr = l[i]! / ml;
    if (dc < 0.05 && lr > 1 / 1.65 && lr < 1.65) ok++;
    if (dc < 0.035 && lr > 1 / 1.25 && lr < 1.25) strict++;
  }
  let agree = ok / n >= 0.5;
  for (let k = 0; k < 4 && agree; k++) {
    const idx: number[] = [];
    for (let i = 0; i < n; i++) if (band.side[i] === k) idx.push(i);
    if (idx.length === 0) continue;
    const pick = (src: Float64Array): Float64Array => Float64Array.from(idx, (i) => src[i]!);
    const dc = Math.abs(median(pick(cr)) - mr) + Math.abs(median(pick(cg)) - mg);
    const lr = median(pick(l)) / ml;
    if (dc > 0.05 || lr < 0.65 || lr > 1.55) agree = false;
  }
  return { uniform: ok / n, strict: strict / n, agree };
}

function contains(outer: Quad, p: Point): boolean {
  const orient = Math.sign(quadArea(outer));
  for (let i = 0; i < 4; i++) {
    const a = outer[i]!, b = outer[(i + 1) % 4]!;
    const d = (orient * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))) / Math.hypot(b.x - a.x, b.y - a.y);
    if (d < -2) return false;
  }
  return true;
}

function outermost(cands: Detection[]): Detection | null {
  let cur: Detection | null = null;
  for (const c of cands) if (c.score >= ACCEPT && (!cur || c.score > cur.score)) cur = c;
  while (cur) {
    const inner: Detection = cur;
    const area = Math.abs(quadArea(inner.quad));
    let next: Detection | null = null;
    for (const c of cands) {
      if (c.score < 0.5 * inner.score || !c.agree) continue;
      const ratio = Math.abs(quadArea(c.quad)) / area;
      if (ratio < 1.03 || ratio > 1.45) continue;
      if (!inner.quad.every((p) => contains(c.quad, p))) continue;
      if (!next || c.score > next.score) next = c;
    }
    if (!next) return inner;
    cur = next;
  }
  return null;
}

function uniformRun(img: Rgb, l: Line): number {
  const { width: W, height: H } = img;
  const diag = Math.ceil(Math.hypot(W, H));
  const dx = -l.ny, dy = l.nx, x0 = l.nx * l.c, y0 = l.ny * l.c;
  let best = 0;
  for (const side of [-1.5, 1.5]) {
    let run = 0, rr = 0, rg = 0, rl = 0;
    for (let t = -diag; t <= diag; t++) {
      const x = x0 + dx * t + l.nx * side, y = y0 + dy * t + l.ny * side;
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) { run = 0; continue; }
      const r = sampleChannel(img.r, W, H, x, y), g = sampleChannel(img.g, W, H, x, y), b = sampleChannel(img.b, W, H, x, y);
      const sum = r + g + b + 30, cr = r / sum, cg = g / sum;
      if (run > 0 && Math.abs(cr - rr) + Math.abs(cg - rg) < 0.04 && sum / rl > 0.8 && sum / rl < 1.25) {
        run++;
        rr += (cr - rr) * 0.05; rg += (cg - rg) * 0.05; rl += (sum - rl) * 0.05;
      } else {
        run = 1; rr = cr; rg = cg; rl = sum;
      }
      if (run > best) best = run;
    }
  }
  return best;
}
