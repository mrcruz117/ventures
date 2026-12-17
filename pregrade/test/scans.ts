import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { SCANS } from '../src/fixtures/scans.ts';
import type { CardScan } from '../src/fixtures/types.ts';

export const SCAN_DIR = path.join(import.meta.dirname, '../fixtures/scans');

export function loadScans(): Map<string, CardScan> {
  const out = new Map<string, CardScan>();
  for (const s of SCANS) {
    const img = jpeg.decode(fs.readFileSync(path.join(SCAN_DIR, `${s.id}.jpg`)), { useTArray: true, formatAsRGBA: true });
    out.set(s.id, { ...s, image: { width: img.width, height: img.height, data: img.data } });
  }
  return out;
}
