export interface Photo {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

export interface Rgb {
  width: number;
  height: number;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

export function downscale(photo: Photo, maxSide: number): { img: Rgb; scale: number } {
  const factor = Math.max(1, Math.max(photo.width, photo.height) / maxSide);
  const width = Math.max(1, Math.round(photo.width / factor));
  const height = Math.max(1, Math.round(photo.height / factor));
  const sx = photo.width / width;
  const sy = photo.height / height;
  const r = new Float32Array(width * height);
  const g = new Float32Array(width * height);
  const b = new Float32Array(width * height);
  const d = photo.data;
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) {
        let i = (yy * photo.width + x0) * 4;
        for (let xx = x0; xx < x1; xx++, i += 4) {
          sr += d[i]!; sg += d[i + 1]!; sb += d[i + 2]!; n++;
        }
      }
      const o = y * width + x;
      r[o] = sr / n; g[o] = sg / n; b[o] = sb / n;
    }
  }
  return { img: { width, height, r, g, b }, scale: factor };
}

export function sampleRgb(photo: Photo, x: number, y: number, out: Float64Array): boolean {
  const w = photo.width, h = photo.height;
  if (!(x >= 0 && y >= 0 && x <= w - 1 && y <= h - 1)) return false;
  const x0 = Math.min(Math.floor(x), w - 2), y0 = Math.min(Math.floor(y), h - 2);
  const fx = x - x0, fy = y - y0;
  const d = photo.data;
  const i00 = (y0 * w + x0) * 4, i10 = i00 + 4, i01 = i00 + w * 4, i11 = i01 + 4;
  const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  for (let c = 0; c < 3; c++) out[c] = d[i00 + c]! * w00 + d[i10 + c]! * w10 + d[i01 + c]! * w01 + d[i11 + c]! * w11;
  return true;
}

const SHARP_FINE_SIDE = 640;
const SHARP_COARSE_SIDE = 160;
const MIN_STEP = 15;
const BLURRY_RATIO = 0.42;

export function blurryPhoto(photo: Photo): boolean {
  const coarse = strongestGradient(downscale(photo, SHARP_COARSE_SIDE).img);
  if (coarse < MIN_STEP) return false;
  return strongestGradient(downscale(photo, SHARP_FINE_SIDE).img) < BLURRY_RATIO * coarse;
}

function strongestGradient(img: Rgb): number {
  const { width: W, height: H, r, g, b } = img;
  const vals = new Float32Array(Math.max(0, (W - 2) * (H - 2)));
  let k = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = r[i + 1]! + g[i + 1]! + b[i + 1]! - r[i - 1]! - g[i - 1]! - b[i - 1]!;
      const gy = r[i + W]! + g[i + W]! + b[i + W]! - r[i - W]! - g[i - W]! - b[i - W]!;
      vals[k++] = Math.hypot(gx, gy) / 6;
    }
  }
  vals.sort();
  return vals[Math.floor(k * 0.995)] ?? 0;
}
