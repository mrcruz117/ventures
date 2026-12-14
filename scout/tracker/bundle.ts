import path from 'node:path';
import { buildSync } from 'esbuild';

let cached: string | null = null;

export function trackerJs(): string {
  if (cached === null) {
    const r = buildSync({ entryPoints: [path.join(import.meta.dirname, 'rw.ts')], bundle: true, format: 'iife', target: 'es2017', minify: true, write: false, logLevel: 'error' });
    const out = r.outputFiles[0];
    if (!out) throw new Error('tracker build produced nothing');
    cached = out.text.trim();
  }
  return cached;
}
