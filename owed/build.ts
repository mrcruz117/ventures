import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { sitePages, sitemap, type SiteOptions } from './src/seo/render.ts';

process.chdir(import.meta.dirname);

const OUT = 'dist/site';
const checkoutMode = process.env['CHECKOUT'] === 'stripe' ? 'stripe' : 'free';
const siteUrl = process.env['SITE_URL'] ?? 'https://owed.example';

async function put(path: string, text: string): Promise<void> {
  const full = join(OUT, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, text);
}

await rm('dist', { recursive: true, force: true });

const app = await build({
  absWorkingDir: import.meta.dirname,
  entryPoints: ['src/app/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  write: false,
  define: { __CHECKOUT__: JSON.stringify(checkoutMode), __API__: JSON.stringify('/api') }
});
const js = app.outputFiles[0]?.text ?? '';
const css = await readFile('src/app/styles.css', 'utf8');
const shell = await readFile('src/app/index.html', 'utf8');

const appFooter = (prefix: string): string =>
  `<footer class="foot app-foot"><p><a href="${prefix}rules/index.html">Guides</a> · <a href="${prefix}airlines/index.html">Airlines</a> · <a href="${prefix}routes/index.html">Routes</a></p><p>Not legal advice. We help you write your own claim.</p></footer>`;

const appPage = (prefix: string): string =>
  shell
    .replace('/*CSS*/', () => css)
    .replace('/*HOME*/', () => `${prefix}index.html`)
    .replace('</main>', () => `</main>${appFooter(prefix)}`)
    .replace('/*JS*/', () => `{${js.replaceAll('</script', '<\\/script')}}`);

await put('index.html', appPage(''));
await put('check/index.html', appPage('../'));

const opts: SiteOptions = { css, siteUrl, checkedOn: 'December 2026' };
const pages = sitePages(opts);
for (const p of pages) await put(p.path, p.html);
await put('sitemap.xml', sitemap(opts, pages));
await put('robots.txt', `User-agent: *\nAllow: /\nDisallow: /check/\nSitemap: ${siteUrl.replace(/\/$/, '')}/sitemap.xml\n`);

for (const [entry, out, platform] of [
  ['src/checkout/node.ts', 'dist/server.mjs', 'node'],
  ['src/checkout/worker.ts', 'dist/worker.js', 'neutral']
] as const) {
  await build({ absWorkingDir: import.meta.dirname, entryPoints: [entry], bundle: true, format: 'esm', platform, target: 'es2022', outfile: out, minify: false });
}

console.log(`${pages.length + 2} pages in ${OUT} (checkout: ${checkoutMode}), app ${(js.length / 1024).toFixed(0)} KB`);
