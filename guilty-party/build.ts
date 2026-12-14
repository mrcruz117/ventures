import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

process.chdir(import.meta.dirname);

const out = await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  write: false
});
const js = out.outputFiles[0]?.text ?? '';
const css = await readFile('src/styles.css', 'utf8');
const html = await readFile('src/index.html', 'utf8');
const page = html
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => `{${js.replaceAll('</script', '<\\/script')}}`);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', page);
console.log(`dist/index.html ${(page.length / 1024).toFixed(1)} KB`);
