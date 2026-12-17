import { invert, project, type Homography, type Quad } from '../engine/geometry.ts';
import { sampleRgb, type Photo } from '../engine/image.ts';
import { fbm, hash2, rng, valueNoise } from './rng.ts';
import type { Background, CardScan, FixtureSpec, Truth } from './types.ts';

export const FRONT_BORDER_TOTAL = { lr: 5.8, tb: 6.0 } as const;
export const BACK_BORDER_TOTAL = { lr: 7.0, tb: 7.4 } as const;
const CARD_W = 63, CARD_H = 88, RADIUS = 3;

type Face = (u: number, v: number, out: Float64Array) => void;

interface Body {
  w: number;
  h: number;
  radius: number;
  face: Face;
  seam?: (u: number, v: number) => number;
}

export function poseHomography(spec: Pick<FixtureSpec, 'size' | 'pose'>, objW = CARD_W, objH = CARD_H): Homography {
  const { width: W, height: H } = spec.size;
  const { cx, cy, heightPx, roll, tiltX, tiltY } = spec.pose;
  const f = 0.75 * Math.max(W, H);
  const rad = Math.PI / 180;
  const [cr, sr] = [Math.cos(roll * rad), Math.sin(roll * rad)];
  const [cx_, sx_] = [Math.cos(tiltX * rad), Math.sin(tiltX * rad)];
  const [cy_, sy_] = [Math.cos(tiltY * rad), Math.sin(tiltY * rad)];
  const Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
  const Rx = [[1, 0, 0], [0, cx_, -sx_], [0, sx_, cx_]];
  const Ry = [[cy_, 0, sy_], [0, 1, 0], [-sy_, 0, cy_]];
  const R = mul(Rz, mul(Rx, Ry));
  const Z = (f * CARD_H) / heightPx;
  const T = [((cx - W / 2) * Z) / f, ((cy - H / 2) * Z) / f, Z];
  const r1 = [R[0]![0]!, R[1]![0]!, R[2]![0]!], r2 = [R[0]![1]!, R[1]![1]!, R[2]![1]!];
  const t = [0, 1, 2].map((i) => T[i]! - (objW / 2) * r1[i]! - (objH / 2) * r2[i]!);
  const K = [[f, 0, W / 2 - 0.5], [0, f, H / 2 - 0.5], [0, 0, 1]];
  const M = mul(K, [[r1[0]!, r2[0]!, t[0]!], [r1[1]!, r2[1]!, t[1]!], [r1[2]!, r2[2]!, t[2]!]]);
  const s = M[2]![2]!;
  return [M[0]![0]! / s, M[0]![1]! / s, M[0]![2]! / s, M[1]![0]! / s, M[1]![1]! / s, M[1]![2]! / s, M[2]![0]! / s, M[2]![1]! / s, 1];
}

function mul(a: number[][], b: number[][]): number[][] {
  return a.map((row) => b[0]!.map((_, j) => row.reduce((s, v, k) => s + v * b[k]![j]!, 0)));
}

export function cardOutline(H: Homography): Quad {
  return [project(H, 0, 0), project(H, CARD_W, 0), project(H, CARD_W, CARD_H), project(H, 0, CARD_H)];
}

export function bordersFor(spec: FixtureSpec): { left: number; right: number; top: number; bottom: number } {
  const total = spec.face?.kind === 'back' ? BACK_BORDER_TOTAL : FRONT_BORDER_TOTAL;
  const left = (total.lr * spec.ratio.leftRight) / 100, top = (total.tb * spec.ratio.topBottom) / 100;
  return { left, right: total.lr - left, top, bottom: total.tb - top };
}

function frontFace(scan: CardScan, b: ReturnType<typeof bordersFor>, seed: number): Face {
  const pw = CARD_W - b.left - b.right, ph = CARD_H - b.top - b.bottom;
  const { l, t, r, b: bi } = scan.inset;
  const sw = scan.image.width - l - r, sh = scan.image.height - t - bi;
  const color = scan.border === 'yellow' ? [252, 222, 92] : [208, 210, 214];
  const tmp = new Float64Array(3);
  return (u, v, out) => {
    if (u >= b.left && u < CARD_W - b.right && v >= b.top && v < CARD_H - b.bottom) {
      const sx = l + ((u - b.left) / pw) * sw - 0.5, sy = t + ((v - b.top) / ph) * sh - 0.5;
      sampleRgb(scan.image, Math.max(0, Math.min(scan.image.width - 1, sx)), Math.max(0, Math.min(scan.image.height - 1, sy)), tmp);
      out[0] = tmp[0]!; out[1] = tmp[1]!; out[2] = tmp[2]!;
      return;
    }
    const n = (valueNoise(u * 3, v * 3, seed) - 0.5) * 6;
    out[0] = color[0]! + n; out[1] = color[1]! + n; out[2] = color[2]! + n;
  };
}

function backFace(b: ReturnType<typeof bordersFor>, seed: number): Face {
  return (u, v, out) => {
    if (u >= b.left && u < CARD_W - b.right && v >= b.top && v < CARD_H - b.bottom) {
      const x = u - CARD_W / 2, y = v - CARD_H / 2;
      const r = Math.hypot(x, y * 0.8);
      const a = Math.atan2(y, x);
      const swirl = 0.5 + 0.5 * Math.sin(5 * a + r * 0.32 + fbm(u * 0.15, v * 0.15, seed, 3) * 4);
      const k = 0.55 + 0.45 * swirl * Math.min(1, r / 12);
      if (r < 9) {
        const top = y < -0.8 ? [214, 48, 52] : y > 0.8 ? [236, 236, 236] : [30, 30, 36];
        const ring = r > 8 ? 0.3 : r < 2.6 && r > 1.8 ? 0.15 : 1;
        out[0] = top[0]! * ring; out[1] = top[1]! * ring; out[2] = top[2]! * ring;
        return;
      }
      const edge = Math.min(u - b.left, CARD_W - b.right - u, v - b.top, CARD_H - b.bottom - v);
      const rim = edge < 1.2 ? 0.55 : 1;
      out[0] = (10 + 26 * k) * rim; out[1] = (24 + 52 * k) * rim; out[2] = (70 + 80 * k) * rim;
      return;
    }
    const n = (valueNoise(u * 3, v * 3, seed) - 0.5) * 6;
    out[0] = 52 + n; out[1] = 118 + n; out[2] = 204 + n;
  };
}

function decoyFace(kind: 'square' | 'phone', seed: number): Body {
  if (kind === 'square') {
    return {
      w: 90, h: 90, radius: 4,
      face: (u, v, out) => { const n = fbm(u * 0.8, v * 0.8, seed, 3) * 50; out[0] = 150 + n; out[1] = 110 + n * 0.8; out[2] = 70 + n * 0.5; },
    };
  }
  return {
    w: 71, h: 147, radius: 9,
    face: (u, v, out) => {
      const screen = u > 4 && u < 67 && v > 6 && v < 141;
      const g = screen ? 12 + 20 * fbm(u * 0.05, v * 0.05, seed, 2) : 30;
      out[0] = g; out[1] = g; out[2] = g + (screen ? 8 : 0);
    },
  };
}

function background(kind: Background, seed: number, W: number, H: number): (x: number, y: number, out: Float64Array) => void {
  const r = rng(seed);
  const s = Math.max(W, H) / 1000;
  switch (kind) {
    case 'wood': {
      const base = [r.range(110, 170), r.range(70, 105), r.range(40, 65)];
      const ang = r.range(-0.4, 0.4), ca = Math.cos(ang), sa = Math.sin(ang);
      return (x, y, out) => {
        const a = (x * ca + y * sa) / s, b = (-x * sa + y * ca) / s;
        const ring = Math.sin(b * 0.09 + fbm(a * 0.004, b * 0.02, seed, 4) * 9);
        const plank = Math.floor(b / 140);
        const k = 0.82 + 0.12 * ring + 0.06 * (hash2(plank, 0, seed) - 0.5) + 0.05 * (fbm(a * 0.08, b * 0.6, seed + 9, 2) - 0.5);
        out[0] = base[0]! * k; out[1] = base[1]! * k; out[2] = base[2]! * k;
      };
    }
    case 'felt': {
      const base = r.pick([[24, 92, 58], [28, 40, 86], [32, 32, 34], [120, 28, 36]]);
      return (x, y, out) => {
        const n = (hash2(x, y, seed) - 0.5) * 16 + (fbm(x / s / 60, y / s / 60, seed, 3) - 0.5) * 20;
        out[0] = base[0]! + n; out[1] = base[1]! + n; out[2] = base[2]! + n;
      };
    }
    case 'paper':
      return (x, y, out) => {
        const n = (fbm(x / s / 300, y / s / 300, seed, 3) - 0.5) * 18 + (hash2(x, y, seed) - 0.5) * 6;
        out[0] = 236 + n; out[1] = 234 + n; out[2] = 228 + n;
      };
    case 'playmat': {
      const pal = [[r.range(20, 220), r.range(20, 220), r.range(20, 220)], [r.range(20, 220), r.range(20, 220), r.range(20, 220)], [r.range(10, 80), r.range(10, 80), r.range(40, 120)]];
      return (x, y, out) => {
        const a = fbm(x / s / 180, y / s / 180, seed, 4), b = fbm(x / s / 90, y / s / 90, seed + 3, 3);
        for (let c = 0; c < 3; c++) out[c] = pal[0]![c]! * a + pal[1]![c]! * (1 - a) * b + pal[2]![c]! * (1 - b) * 0.6;
      };
    }
    case 'granite':
      return (x, y, out) => {
        const h = hash2(Math.floor(x / (2 * s)), Math.floor(y / (2 * s)), seed);
        const v = h > 0.92 ? 40 : h < 0.1 ? 200 : 128 + (fbm(x / s / 20, y / s / 20, seed, 2) - 0.5) * 50;
        out[0] = v + 6; out[1] = v; out[2] = v - 4;
      };
    case 'gingham': {
      const c = r.pick([[200, 40, 50], [40, 80, 170], [30, 120, 70]]);
      const cell = r.range(28, 46) * s;
      const ang = r.range(-0.5, 0.5), ca = Math.cos(ang), sa = Math.sin(ang);
      return (x, y, out) => {
        const a = x * ca + y * sa, b = -x * sa + y * ca;
        const k = (Math.floor(a / cell) & 1) + (Math.floor(b / cell) & 1);
        const w = [1, 0.55, 0.15][k]!;
        for (let i = 0; i < 3; i++) out[i] = 240 * (1 - w) + c[i]! * w;
      };
    }
    case 'gradient': {
      const a = [r.range(30, 230), r.range(30, 230), r.range(30, 230)], b = [r.range(30, 230), r.range(30, 230), r.range(30, 230)];
      return (x, y, out) => {
        const t = Math.max(0, Math.min(1, (x / W) * 0.6 + (y / H) * 0.4));
        for (let i = 0; i < 3; i++) out[i] = a[i]! * (1 - t) + b[i]! * t;
      };
    }
    case 'desk':
      return (x, y, out) => {
        const v = 92 + (fbm(x / s / 40, y / s / 40, seed, 3) - 0.5) * 22 + (hash2(x, y, seed) - 0.5) * 10;
        out[0] = v; out[1] = v + 2; out[2] = v + 6;
      };
  }
}

function roundedSd(u: number, v: number, w: number, h: number, rad: number): number {
  const qx = Math.abs(u - w / 2) - (w / 2 - rad), qy = Math.abs(v - h / 2) - (h / 2 - rad);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
}

export function renderFixture(spec: FixtureSpec, scans: ReadonlyMap<string, CardScan>): { photo: Photo; truth: Truth | null } {
  const { width: W, height: H } = spec.size;
  let body: Body | null = null;
  let truth: Truth | null = null;
  let Hm: Homography | null = null;
  if (spec.face) {
    const b = bordersFor(spec);
    let face: Face;
    if (spec.face.kind === 'front') {
      const scan = scans.get(spec.face.scan);
      if (!scan) throw new Error(`missing scan ${spec.face.scan}`);
      face = frontFace(scan, b, spec.seed);
    } else face = backFace(b, spec.seed);
    body = {
      w: CARD_W, h: CARD_H, radius: RADIUS, face,
      seam: (u, v) => Math.min(Math.abs(u - b.left), Math.abs(u - CARD_W + b.right), Math.abs(v - b.top), Math.abs(v - CARD_H + b.bottom)),
    };
    Hm = poseHomography(spec);
    truth = {
      leftRight: (100 * b.left) / (b.left + b.right),
      topBottom: (100 * b.top) / (b.top + b.bottom),
      bordersMm: b,
      outline: cardOutline(Hm),
    };
  } else if (spec.decoy) {
    body = decoyFace(spec.decoy, spec.seed);
    Hm = poseHomography(spec, body.w, body.h);
  }
  const inv = Hm ? invert(Hm) : null;
  const bg = background(spec.background, spec.seed, W, H);
  const red = new Float32Array(W * H), grn = new Float32Array(W * H), blu = new Float32Array(W * H);
  const bgc = new Float64Array(3), fc = new Float64Array(3);
  const L = spec.light;
  const sub = [-1 / 3, 0, 1 / 3];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      let cover = 0;
      let done = false;
      if (inv && body) {
        const w0 = inv[6] * x + inv[7] * y + inv[8];
        const u = (inv[0] * x + inv[1] * y + inv[2]) / w0, v = (inv[3] * x + inv[4] * y + inv[5]) / w0;
        const sd = roundedSd(u, v, body.w, body.h, body.radius);
        if (sd < -0.6 && (!body.seam || body.seam(u, v) > 0.4)) {
          body.face(u, v, fc);
          r = fc[0]!; g = fc[1]!; b = fc[2]!; cover = 9; done = true;
        }
      }
      if (!done) {
        bg(x, y, bgc);
        r = bgc[0]!; g = bgc[1]!; b = bgc[2]!;
      }
      if (!done && inv && body) {
        const w0 = inv[6] * x + inv[7] * y + inv[8];
        const u = (inv[0] * x + inv[1] * y + inv[2]) / w0, v = (inv[3] * x + inv[4] * y + inv[5]) / w0;
        const sd = roundedSd(u, v, body.w, body.h, body.radius);
        const sh = roundedSd(u - 0.3, v - 0.5, body.w, body.h, body.radius);
        const shade = 1 - 0.28 * (1 - smoothstep(-0.5, 0.5, sh));
        r *= shade; g *= shade; b *= shade;
        if (sd < 1.5) {
          let sr = 0, sg = 0, sb = 0;
          for (const oy of sub) {
            for (const ox of sub) {
              const xx = x + ox, yy = y + oy;
              const w1 = inv[6] * xx + inv[7] * yy + inv[8];
              const uu = (inv[0] * xx + inv[1] * yy + inv[2]) / w1, vv = (inv[3] * xx + inv[4] * yy + inv[5]) / w1;
              if (roundedSd(uu, vv, body.w, body.h, body.radius) <= 0) {
                body.face(uu, vv, fc);
                sr += fc[0]!; sg += fc[1]!; sb += fc[2]!; cover++;
              } else { sr += r; sg += g; sb += b; }
            }
          }
          r = sr / 9; g = sg / 9; b = sb / 9;
        }
      }
      const nx = x / W - 0.5, ny = y / H - 0.5;
      const lit = L.gain * (1 + L.gx * nx + L.gy * ny) * (1 - L.vignette * (nx * nx + ny * ny));
      let glare = 0;
      if (L.glare && cover > 0) {
        const d2 = ((x - L.glare.x) ** 2 + (y - L.glare.y) ** 2) / (L.glare.radius * L.glare.radius);
        glare = (L.glare.strength * Math.exp(-d2 / 2) * cover) / 9;
      }
      const o = y * W + x;
      red[o] = r * lit * L.tint[0] + glare; grn[o] = g * lit * L.tint[1] + glare; blu[o] = b * lit * L.tint[2] + glare;
    }
  }
  if (spec.blurSigma > 0) for (const ch of [red, grn, blu]) gaussian(ch, W, H, spec.blurSigma);
  const noise = rng(spec.seed ^ 0x9e3779b9);
  const table = new Float32Array(8192);
  for (let i = 0; i < table.length; i++) table[i] = noise.normal() * spec.noise;
  const data = new Uint8ClampedArray(W * H * 4);
  let k = (noise.next() * 8192) | 0;
  const hop = 1 + 2 * ((noise.next() * 2000) | 0);
  for (let o = 0; o < W * H; o++) {
    data[o * 4] = red[o]! + table[k]!; k = (k + hop) & 8191;
    data[o * 4 + 1] = grn[o]! + table[k]!; k = (k + hop) & 8191;
    data[o * 4 + 2] = blu[o]! + table[(k ^ (o & 4095))]!; k = (k + hop) & 8191;
    data[o * 4 + 3] = 255;
  }
  return { photo: { width: W, height: H, data }, truth };
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function gaussian(ch: Float32Array, W: number, H: number, sigma: number): void {
  if (sigma > 2) {
    const r = Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
    for (let pass = 0; pass < 3; pass++) boxBlur(ch, W, H, r);
    return;
  }
  const rad = Math.ceil(sigma * 3);
  const k = new Float64Array(2 * rad + 1);
  let s = 0;
  for (let i = -rad; i <= rad; i++) { k[i + rad] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + rad]!; }
  for (let i = 0; i < k.length; i++) k[i]! /= s;
  const line = new Float32Array(W + 2 * rad);
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let i = 0; i < W + 2 * rad; i++) line[i] = ch[o + Math.max(0, Math.min(W - 1, i - rad))]!;
    for (let i = 0; i < W; i++) {
      let a = 0;
      for (let j = 0; j < k.length; j++) a += line[i + j]! * k[j]!;
      ch[o + i] = a;
    }
  }
  const src = ch.slice();
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let x = 0; x < W; x++) ch[o + x] = 0;
    for (let j = 0; j < k.length; j++) {
      const r = Math.max(0, Math.min(H - 1, y + j - rad)) * W, w = k[j]!;
      for (let x = 0; x < W; x++) ch[o + x]! += src[r + x]! * w;
    }
  }
}

function boxBlur(ch: Float32Array, W: number, H: number, r: number): void {
  const line = new Float32Array(Math.max(W, H));
  const pass = (n: number, get: (i: number) => number, set: (i: number, v: number) => void): void => {
    for (let i = 0; i < n; i++) line[i] = get(i);
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += line[Math.max(0, Math.min(n - 1, i))]!;
    for (let i = 0; i < n; i++) {
      set(i, acc / (2 * r + 1));
      acc += line[Math.min(n - 1, i + r + 1)]! - line[Math.max(0, i - r)]!;
    }
  };
  for (let y = 0; y < H; y++) pass(W, (i) => ch[y * W + i]!, (i, v) => { ch[y * W + i] = v; });
  for (let x = 0; x < W; x++) pass(H, (i) => ch[i * W + x]!, (i, v) => { ch[i * W + x] = v; });
}
