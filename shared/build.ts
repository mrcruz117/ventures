import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

export interface BundleOptions {
  entry: string;
  outFile: string;
  minify?: boolean;
  globalName?: string;
  define?: Record<string, string>;
}

export async function bundle(o: BundleOptions): Promise<string> {
  const r = await build({
    entryPoints: [o.entry],
    bundle: true,
    format: 'iife',
    globalName: o.globalName,
    define: o.define,
    target: 'es2020',
    minify: o.minify ?? false,
    write: false,
    external: ['html2canvas', 'dompurify', 'canvg'],
    logLevel: 'error',
  });
  const out = r.outputFiles[0];
  if (!out) throw new Error(`no output for ${o.entry}`);
  fs.mkdirSync(path.dirname(o.outFile), { recursive: true });
  fs.writeFileSync(o.outFile, out.text);
  return out.text;
}

export async function bundleText(entry: string, minify = false): Promise<string> {
  const r = await build({ entryPoints: [entry], bundle: true, format: 'iife', target: 'es2020', minify, write: false, external: ['html2canvas', 'dompurify', 'canvg'], logLevel: 'error' });
  const out = r.outputFiles[0];
  if (!out) throw new Error(`no output for ${entry}`);
  return out.text;
}

export function inlineScript(js: string): string {
  return `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`;
}

export function copyFiles(fromDir: string, toDir: string, names: string[]): void {
  fs.mkdirSync(toDir, { recursive: true });
  for (const n of names) fs.copyFileSync(path.join(fromDir, n), path.join(toDir, n));
}

export function emptyDir(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}
