import { detectCard, type Detection } from './detect.ts';
import { distance, fitLine, homographyFrom, intersect, project, quadArea, type Homography, type Line, type Point, type Quad } from './geometry.ts';
import { blurryPhoto, downscale, sampleRgb, type Photo } from './image.ts';

export const CARD_MM = { width: 63, height: 88 } as const;

export type FailureReason = 'no-card' | 'cropped' | 'blurred' | 'low-contrast' | 'no-frame';

export interface Borders {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface CenteringResult {
  ok: true;
  leftRight: number;
  topBottom: number;
  confidence: number;
  outline: Quad;
  frame: Quad;
  bordersMm: Borders;
}

export interface CenteringFailure {
  ok: false;
  reason: FailureReason;
  message: string;
  outline?: Quad;
}

export type Centering = CenteringResult | CenteringFailure;

const WORK_SIDE = 360;
const BLUR_LIMIT_MM = 0.3;
const AGREE_MM = 0.15;

export const FAILURE_MESSAGES: Record<FailureReason, string> = {
  'no-card': 'No card found. Lay the card flat with some table showing around it.',
  cropped: 'Part of the card is outside the photo. Step back so all four edges show.',
  blurred: 'The photo is too blurry to measure. Hold still and let the camera focus.',
  'low-contrast': 'The card edge blends into the table. Put the card on a darker surface.',
  'no-frame': 'The printed frame inside the border could not be found.',
};

function fail(reason: FailureReason, outline?: Quad): CenteringFailure {
  return outline ? { ok: false, reason, message: FAILURE_MESSAGES[reason], outline } : { ok: false, reason, message: FAILURE_MESSAGES[reason] };
}

export function measureCentering(photo: Photo): Centering {
  const { img, scale } = downscale(photo, WORK_SIDE);
  const det: Detection | null = detectCard(img);
  if (!det) return fail(blurryPhoto(photo) ? 'blurred' : 'no-card');
  const coarse = toPhoto(det.quad, scale);
  if (det.cropped) return fail('cropped', coarse);
  const margin = 0.004 * Math.min(photo.width, photo.height);
  if (coarse.some((p) => p.x < margin || p.y < margin || p.x > photo.width - 1 - margin || p.y > photo.height - 1 - margin)) return fail('cropped', coarse);

  const first = refineOutline(photo, coarse, { out: 12, in: 4 });
  if (!first) return fail(blurryPhoto(photo) ? 'blurred' : 'low-contrast', coarse);
  let refined: Refined = first;
  for (let it = 0; it < 3; it++) {
    const again = refineOutline(photo, refined.quad, { out: 2, in: 1.5 });
    if (!again) break;
    const moved = Math.max(...again.quad.map((p, i) => distance(p, refined.quad[i]!)));
    refined = again;
    if (moved < 0.5) break;
  }
  const polished = refineOutline(photo, refined.quad, { out: 2, in: 1.5 }, true);
  if (polished) refined = polished;
  const outline = upright(refined.quad);
  const pxPerMm = (distance(outline[0], outline[1]) + distance(outline[3], outline[2])) / 2 / CARD_MM.width;
  if (refined.blurPx / pxPerMm > BLUR_LIMIT_MM) return fail('blurred', outline);
  if (!refined.matched) return fail('low-contrast', outline);

  const H = homographyFrom(
    [{ x: 0, y: 0 }, { x: CARD_MM.width, y: 0 }, { x: CARD_MM.width, y: CARD_MM.height }, { x: 0, y: CARD_MM.height }],
    outline,
  );
  const sides = (['left', 'right', 'top', 'bottom'] as const).map((s) => measureBorder(photo, H, s));
  const [l, r, t, b] = sides;
  if (!l || !r || !t || !b) return fail('no-frame', outline);
  const bordersMm: Borders = { left: l.mm, right: r.mm, top: t.mm, bottom: b.mm };
  const devs = sides.flatMap((s) => s!.devs);
  const agreeing = devs.filter((d) => d <= AGREE_MM);
  const agreement = devs.length ? agreeing.length / devs.length : 0;
  const meanDev = agreeing.length ? agreeing.reduce((a, d) => a + d, 0) / agreeing.length : AGREE_MM;
  const confidence = det.score * Math.exp(-refined.rms / 1.5) * agreement * agreement * Math.exp(-meanDev / 0.1);
  const frame: Quad = [
    project(H, l.mm, t.mm),
    project(H, CARD_MM.width - r.mm, t.mm),
    project(H, CARD_MM.width - r.mm, CARD_MM.height - b.mm),
    project(H, l.mm, CARD_MM.height - b.mm),
  ];
  return {
    ok: true,
    leftRight: round1((100 * l.mm) / (l.mm + r.mm)),
    topBottom: round1((100 * t.mm) / (t.mm + b.mm)),
    confidence: Math.round(Math.max(0, Math.min(1, confidence)) * 100) / 100,
    outline,
    frame,
    bordersMm,
  };
}

function toPhoto(q: Quad, scale: number): Quad {
  return q.map((p) => ({ x: (p.x + 0.5) * scale - 0.5, y: (p.y + 0.5) * scale - 0.5 })) as Quad;
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

interface Refined {
  quad: Quad;
  rms: number;
  blurPx: number;
  matched: boolean;
}

type Rgb3 = [number, number, number];

interface Candidate {
  i: number;
  g: number;
  inside: Rgb3;
  outside: Rgb3;
}

interface Profile {
  px: number;
  py: number;
  prof: Float64Array;
}

interface Strip {
  profiles: Profile[];
  mean: Float64Array;
  candidates: Candidate[];
}

interface SideScan {
  nx: number;
  ny: number;
  whole: Strip;
  parts: Strip[];
}

const SEGMENTS = 3;
const PER_SEGMENT = 16;

function refineOutline(photo: Photo, q: Quad, reachMm: { out: number; in: number }, polish = false): Refined | null {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  const pxPerMm = Math.sqrt(Math.abs(quadArea(q)) / (CARD_MM.width * CARD_MM.height));
  const out = Math.max(10, reachMm.out * pxPerMm), inn = Math.max(10, reachMm.in * pxPerMm);
  const step = 0.5;
  const n = Math.round((out + inn) / step) + 1;
  const near = Math.round((0.25 * pxPerMm) / step), far = Math.max(near + 1, Math.round((0.6 * pxPerMm) / step));
  const c = new Float64Array(3);
  const scans: SideScan[] = [];
  for (let k = 0; k < 4; k++) {
    const a = q[k]!, b = q[(k + 1) % 4]!;
    const len = distance(a, b);
    const tx = (b.x - a.x) / len, ty = (b.y - a.y) / len;
    let nx = -ty, ny = tx;
    if ((cx - (a.x + b.x) / 2) * nx + (cy - (a.y + b.y) / 2) * ny < 0) { nx = -nx; ny = -ny; }
    const M = SEGMENTS * PER_SEGMENT;
    const profiles: Profile[] = [];
    for (let s = 0; s < M; s++) {
      const f = 0.16 + (0.68 * (s + 0.5)) / M;
      const px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f;
      const prof = new Float64Array(n * 3).fill(NaN);
      for (let i = 0; i < n; i++) {
        const t = -out + i * step;
        if (!sampleRgb(photo, px + nx * t, py + ny * t, c)) continue;
        prof[i * 3] = c[0]!; prof[i * 3 + 1] = c[1]!; prof[i * 3 + 2] = c[2]!;
      }
      profiles.push({ px, py, prof });
    }
    const whole = strip(profiles, n, near, far);
    if (!whole || whole.candidates.length === 0) return null;
    const parts: Strip[] = [];
    for (let g = 0; g < SEGMENTS; g++) {
      const part = strip(profiles.slice(g * PER_SEGMENT, (g + 1) * PER_SEGMENT), n, near, far);
      if (part) parts.push(part);
    }
    scans.push({ nx, ny, whole, parts });
  }
  const border = borderColor(scans.map((s) => s.whole.candidates));
  if (!border) return null;
  let matched = true;
  const lines: Line[] = [];
  const widths: number[] = [];
  let sq = 0, cnt = 0;
  for (const s of scans) {
    const found = pick(s.whole.candidates, border);
    if (!found && !s.whole.candidates.some((c) => sameColor(c.inside, border, 0.1, 2))) matched = false;
    const sideLock = (found ?? nearest(s.whole.candidates, out / step)).i;
    const meanEdge = edgeNear(s.whole.mean, n, sideLock, 0);
    if (meanEdge) widths.push(meanEdge.fwhm * step);
    const xs: number[] = [], ys: number[] = [];
    for (const part of s.parts) {
      const own = pick(part.candidates, border);
      const lock = own && Math.abs(own.i - sideLock) * step < 1.5 * pxPerMm ? own.i : sideLock;
      const G = 4;
      for (let g0 = 0; g0 + G <= part.profiles.length; g0 += G) {
        const grp = part.profiles.slice(g0, g0 + G);
        const prof = new Float64Array(n * 3);
        for (const p of grp) for (let i = 0; i < n * 3; i++) prof[i]! += p.prof[i]! / G;
        const peak = edgeNear(prof, n, lock, 5);
        if (!peak) continue;
        const cross = polish && edgeCross(prof, n, Math.round(peak.at), 0, near, far, border);
        const edge = polish && cross && Math.abs(cross.at - peak.at) * step <= 0.8 * pxPerMm ? cross : peak;
        const t = -out + edge.at * step;
        const px = grp.reduce((v, p) => v + p.px, 0) / G, py = grp.reduce((v, p) => v + p.py, 0) / G;
        xs.push(px + s.nx * t); ys.push(py + s.ny * t);
      }
    }
    if (xs.length < 6) return null;
    let line = fitLine(xs, ys);
    for (let round = 0; round < 2; round++) {
      const res = xs.map((x, i) => Math.abs(line.nx * x + line.ny * ys[i]! - line.c));
      const sorted = [...res].sort((u, v) => u - v);
      const mad = sorted[sorted.length >> 1]!;
      const lim = Math.max(0.75, 3 * mad);
      const kx: number[] = [], ky: number[] = [];
      res.forEach((r, i) => { if (r <= lim) { kx.push(xs[i]!); ky.push(ys[i]!); } });
      if (kx.length < 5) break;
      line = fitLine(kx, ky);
      if (round === 1) for (let i = 0; i < kx.length; i++) { const r = line.nx * kx[i]! + line.ny * ky[i]! - line.c; sq += r * r; cnt++; }
    }
    lines.push(line);
  }
  const pts: Point[] = [];
  for (let k = 0; k < 4; k++) {
    const p = intersect(lines[(k + 3) % 4]!, lines[k]!);
    if (!p) return null;
    pts.push(p);
  }
  widths.sort((u, v) => u - v);
  const blurPx = (widths[widths.length >> 1] ?? 0) / 2.355;
  return { quad: pts as Quad, rms: cnt ? Math.sqrt(sq / cnt) : 0, blurPx, matched };
}

function strip(profiles: Profile[], n: number, near: number, far: number): Strip | null {
  const sum = new Float64Array(n * 3);
  const counts = new Int32Array(n);
  for (const { prof } of profiles) {
    for (let i = 0; i < n; i++) {
      if (Number.isNaN(prof[i * 3]!)) continue;
      sum[i * 3]! += prof[i * 3]!; sum[i * 3 + 1]! += prof[i * 3 + 1]!; sum[i * 3 + 2]! += prof[i * 3 + 2]!; counts[i]!++;
    }
  }
  const minCount = Math.max(4, profiles.length / 3);
  let first = 0;
  while (first < n && counts[first]! < minCount) first++;
  let last = n - 1;
  while (last > first && counts[last]! < minCount) last--;
  if (last - first < 2 * far + 4) return null;
  const mean = new Float64Array(n * 3).fill(NaN);
  for (let i = first; i <= last; i++) for (let ch = 0; ch < 3; ch++) mean[i * 3 + ch] = sum[i * 3 + ch]! / counts[i]!;
  const g = gradient(mean, n);
  let top = 0;
  for (let i = 1; i < n - 1; i++) if (g[i]! > top) top = g[i]!;
  const candidates: Candidate[] = [];
  for (let i = first + far + 1; i < last - far; i++) {
    if (g[i]! < Math.max(5, 0.06 * top) || g[i]! < g[i - 1]! || g[i]! < g[i + 1]!) continue;
    const inside = avg(mean, i + near, i + far), outside = avg(mean, i - far, i - near);
    if (contrast({ inside, outside }) < 12) continue;
    candidates.push({ i, g: g[i]!, inside, outside });
  }
  return { profiles, mean, candidates: cluster(candidates, far, mean) };
}

function cluster(cands: Candidate[], gap: number, mean: Float64Array): Candidate[] {
  const out: Candidate[] = [];
  let run: Candidate[] = [];
  const flush = (): void => {
    if (run.length === 0) return;
    const strongest = run.reduce((p, x) => (x.g > p.g ? x : p));
    const lum = (v: Rgb3): number => v[0] + v[1] + v[2];
    const ringLum = (from: number, to: number): number => {
      let m = Infinity;
      for (let i = from; i <= to; i++) m = Math.min(m, mean[i * 3]! + mean[i * 3 + 1]! + mean[i * 3 + 2]!);
      return m;
    };
    const pastRing = run.findLast((x) => x.i > strongest.i && x.g >= 0.35 * strongest.g && ringLum(strongest.i, x.i) < 0.97 * Math.min(lum(x.inside), lum(strongest.outside)));
    const peak = pastRing ?? strongest;
    out.push({ i: peak.i, g: strongest.g, inside: run[run.length - 1]!.inside, outside: run[0]!.outside });
    run = [];
  };
  for (const c of cands) {
    if (run.length > 0 && c.i - run[run.length - 1]!.i > gap) flush();
    run.push(c);
  }
  flush();
  return out;
}

function contrast(c: { inside: Rgb3; outside: Rgb3 }): number {
  return Math.hypot(c.inside[0] - c.outside[0], c.inside[1] - c.outside[1], c.inside[2] - c.outside[2]);
}

function exposed(all: Candidate[], c: Candidate): boolean {
  const strongest = Math.max(...all.map(contrast));
  return all.every((x) => x.i >= c.i || x.g < 0.35 * c.g || contrast(x) < 0.3 * strongest);
}

function pick(all: Candidate[], border: Rgb3): Candidate | undefined {
  const matches = all.filter((x) => sameColor(x.inside, border) && exposed(all, x));
  const strongest = Math.max(0, ...matches.map((x) => x.g));
  return matches.find((x) => x.g >= 0.5 * strongest) ?? all.find((x) => sameColor(x.inside, border));
}

function borderColor(sides: Candidate[][]): Rgb3 | null {
  let border: Rgb3 | null = null;
  let bestVotes = -1, bestStrength = -Infinity;
  for (const side of sides) {
    for (const cand of side) {
      if (!exposed(side, cand)) continue;
      let votes = 0, strength = 0;
      for (const other of sides) {
        const m = other.find((x) => sameColor(x.inside, cand.inside) && exposed(other, x));
        if (m) { votes++; strength += m.g; }
      }
      if (votes > bestVotes || (votes === bestVotes && strength > bestStrength)) { bestVotes = votes; bestStrength = strength; border = cand.inside; }
    }
  }
  if (!border || bestVotes < 3) return null;
  for (let hop = 0; hop < 2; hop++) {
    const b: Rgb3 = border;
    let votes = 0;
    let ring: Rgb3 | null = null;
    for (const side of sides) {
      const mine = side.find((x) => sameColor(x.inside, b));
      if (!mine) continue;
      const outer = side.find((x) => x.i < mine.i && x.g >= 0.3 * mine.g && contrast(x) >= 0.4 * contrast(mine) && sameColor(x.inside, mine.outside) && !sameColor(x.outside, x.inside));
      if (outer) { votes++; ring ??= outer.inside; }
    }
    if (!ring || votes < 3) break;
    border = ring;
  }
  return border;
}

function avg(prof: Float64Array, from: number, to: number): Rgb3 {
  const o: Rgb3 = [0, 0, 0];
  for (let i = from; i <= to; i++) { o[0] += prof[i * 3]!; o[1] += prof[i * 3 + 1]!; o[2] += prof[i * 3 + 2]!; }
  const k = to - from + 1;
  return [o[0] / k, o[1] / k, o[2] / k];
}

function sameColor(a: Rgb3, b: Rgb3, chroma = 0.06, lum = 1.55): boolean {
  const sa = a[0] + a[1] + a[2] + 30, sb = b[0] + b[1] + b[2] + 30;
  const dc = Math.abs(a[0] / sa - b[0] / sb) + Math.abs(a[1] / sa - b[1] / sb) + Math.abs(a[2] / sa - b[2] / sb);
  const lr = sa / sb;
  return dc < chroma && lr > 1 / lum && lr < lum;
}

function gradient(prof: Float64Array, n: number): Float64Array {
  const g = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    if (Number.isNaN(prof[(i - 1) * 3]!) || Number.isNaN(prof[(i + 1) * 3]!)) continue;
    g[i] = Math.hypot(prof[(i + 1) * 3]! - prof[(i - 1) * 3]!, prof[(i + 1) * 3 + 1]! - prof[(i - 1) * 3 + 1]!, prof[(i + 1) * 3 + 2]! - prof[(i - 1) * 3 + 2]!);
  }
  return g;
}


function edgeCross(prof: Float64Array, n: number, centre: number, radius: number, near: number, far: number, border: Rgb3): { at: number } | null {
  const from = Math.min(n - 1, centre + far), to = Math.min(n - 1, centre + 2 * far);
  if (to <= from) return null;
  const ref = avg(prof, from, to);
  if (!sameColor(ref, border)) return null;
  const d = (i: number): number => Math.hypot(prof[i * 3]! - ref[0], prof[i * 3 + 1]! - ref[1], prof[i * 3 + 2]! - ref[2]);
  const f = (i: number): number => d(i) - 0.5 * d(i - near);
  const lo = Math.max(near + 1, centre - radius - far);
  for (let i = from - 1; i >= lo; i--) {
    const fi = f(i), fn = f(i + 1);
    if (fi >= 0 && fn < 0 && d(i - near) >= 8) return { at: i + fi / (fi - fn) };
  }
  return null;
}

function edgeNear(prof: Float64Array, n: number, centre: number, radius: number): { at: number; fwhm: number } | null {
  const g = gradient(prof, n);
  let at = -1, max = 0;
  for (let i = Math.max(1, centre - radius); i <= Math.min(n - 2, centre + radius); i++) if (g[i]! > max) { max = g[i]!; at = i; }
  if (at < 1 || max < 4) return null;
  const den = g[at - 1]! - 2 * max + g[at + 1]!;
  const off = den < 0 ? (0.5 * (g[at - 1]! - g[at + 1]!)) / den : 0;
  let lo = at, hi = at;
  while (lo > 0 && g[lo]! > max / 2) lo--;
  while (hi < n - 1 && g[hi]! > max / 2) hi++;
  return { at: at + Math.max(-0.5, Math.min(0.5, off)), fwhm: hi - lo };
}

function nearest(all: Candidate[], at: number): Candidate {
  return all.reduce((p, x) => (Math.abs(x.i - at) < Math.abs(p.i - at) ? x : p));
}

function upright(q: Quad): Quad {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  const sorted = [...q].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let best: Quad | null = null;
  let bestTilt = Infinity;
  for (let s = 0; s < 4; s++) {
    const c = [0, 1, 2, 3].map((i) => sorted[(i + s) % 4]!) as Quad;
    const top = distance(c[0], c[1]) + distance(c[3], c[2]);
    const side = distance(c[0], c[3]) + distance(c[1], c[2]);
    if (top > side) continue;
    const tilt = Math.abs(Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x));
    if (tilt < bestTilt) { bestTilt = tilt; best = c; }
  }
  return best ?? (sorted as Quad);
}

interface BorderMeasure {
  mm: number;
  devs: number[];
}

const STEP_MM = 0.04;
const START_MM = 0.4;

function measureBorder(photo: Photo, H: Homography, side: 'left' | 'right' | 'top' | 'bottom'): BorderMeasure | null {
  const vertical = side === 'left' || side === 'right';
  const along = vertical ? CARD_MM.height : CARD_MM.width;
  const across = vertical ? CARD_MM.width : CARD_MM.height;
  const maxDepth = 0.17 * across;
  const n = Math.floor(maxDepth / STEP_MM);
  const L = 96;
  const groups = 4;
  const sums = Array.from({ length: groups }, () => new Float64Array(n * 3));
  const counts = new Int32Array(groups);
  const c = new Float64Array(3);
  for (let j = 0; j < L; j++) {
    const a = along * (0.15 + (0.7 * (j + 0.5)) / L);
    const grp = Math.floor((j * groups) / L);
    const buf = new Float64Array(n * 3);
    let ok = true;
    for (let i = 0; i < n; i++) {
      const depth = i * STEP_MM;
      const u = side === 'left' ? depth : side === 'right' ? CARD_MM.width - depth : a;
      const v = side === 'top' ? depth : side === 'bottom' ? CARD_MM.height - depth : a;
      const p = project(H, u, v);
      if (!sampleRgb(photo, p.x, p.y, c)) { ok = false; break; }
      buf[i * 3] = c[0]!; buf[i * 3 + 1] = c[1]!; buf[i * 3 + 2] = c[2]!;
    }
    if (!ok) continue;
    const s = sums[grp]!;
    for (let i = 0; i < n * 3; i++) s[i]! += buf[i]!;
    counts[grp]!++;
  }
  const total = new Float64Array(n * 3);
  let tc = 0;
  for (let gi = 0; gi < groups; gi++) { for (let i = 0; i < n * 3; i++) total[i]! += sums[gi]![i]!; tc += counts[gi]!; }
  if (tc < L / 2) return null;
  const main = frameEdge(total, tc, n);
  if (main === null) return null;
  const parts: number[] = [];
  for (let gi = 0; gi < groups; gi++) {
    if (counts[gi]! < 4) continue;
    const e = frameEdge(sums[gi]!, counts[gi]!, n);
    parts.push(e === null ? Infinity : e);
  }
  return { mm: main, devs: parts.map((p) => Math.abs(p - main)) };
}

function frameEdge(sum: Float64Array, count: number, n: number): number | null {
  const h = 2;
  const g = new Float64Array(n);
  let max = 0;
  const start = Math.ceil(START_MM / STEP_MM);
  for (let i = Math.max(h, start - 1); i < n - h; i++) {
    const dr = (sum[(i + h) * 3]! - sum[(i - h) * 3]!) / count;
    const dg = (sum[(i + h) * 3 + 1]! - sum[(i - h) * 3 + 1]!) / count;
    const db = (sum[(i + h) * 3 + 2]! - sum[(i - h) * 3 + 2]!) / count;
    g[i] = Math.hypot(dr, dg, db);
    if (i >= start && g[i]! > max) max = g[i]!;
  }
  if (max < 10) return null;
  const thr = Math.max(8, 0.25 * max);
  for (let i = start; i < n - h - 1; i++) {
    const v = g[i]!;
    if (v < thr || v < g[i - 1]! || v < g[i + 1]!) continue;
    const den = g[i - 1]! - 2 * v + g[i + 1]!;
    const off = den < 0 ? (0.5 * (g[i - 1]! - g[i + 1]!)) / den : 0;
    return (i + Math.max(-0.5, Math.min(0.5, off))) * STEP_MM;
  }
  return null;
}
