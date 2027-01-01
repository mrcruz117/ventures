import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseGame } from './src/engine/index.ts';
import { pigeonPanic } from './src/games/pigeon-panic.ts';

const ROOT = import.meta.dirname;
const OUT = process.env['ROMP_OUT'] ?? path.join(ROOT, 'dist');

const out = await build({
  absWorkingDir: ROOT,
  entryPoints: ['src/play/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
  logLevel: 'error',
});
const js = out.outputFiles[0]?.text ?? '';
const css = await readFile(path.join(ROOT, 'src/play/styles.css'), 'utf8');
const html = await readFile(path.join(ROOT, 'src/play/index.html'), 'utf8');
const game = JSON.stringify(parseGame(pigeonPanic)).replaceAll('<', '\\u003c');
const page = html
  .replace('/*CSS*/', () => css)
  .replace('/*GAME*/', () => game)
  .replace('/*JS*/', () => js.replaceAll('</script', '<\\/script'));
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'index.html'), page);
console.log(`romp: ${path.join(OUT, 'index.html')} ${(page.length / 1024).toFixed(1)} KB`);
