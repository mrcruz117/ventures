// Write the public library (landing, talk pages EN/ES, print pages, sitemap) as static
// HTML to dist/, for free static hosting of the SEO pages. The app itself needs the server.
import { mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TALKS } from './talks.js';
import * as V from './views.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT_DIR || join(ROOT, 'dist');
const baseUrl = process.env.BASE_URL || 'https://example.com';
const write = (p, html) => { const f = join(out, p, 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); };

write('', V.landing({ baseUrl }));
write('talks', V.libraryIndex('en', { baseUrl }));
write('es/charlas', V.libraryIndex('es', { baseUrl }));
for (const t of TALKS) {
  write(`talks/${t.slug}`, V.talkPage(t, 'en', { baseUrl }));
  write(`es/charlas/${t.slugEs}`, V.talkPage(t, 'es', { baseUrl }));
  write(`talks/${t.slug}/print`, V.printTalk(t));
}
const urls = ['/', '/talks', '/es/charlas', ...TALKS.flatMap((t) => [V.talkUrl(t, 'en'), V.talkUrl(t, 'es')])];
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${baseUrl}${u}</loc></url>`).join('')}</urlset>`);
cpSync(join(ROOT, 'public'), join(out, 'static'), { recursive: true });
console.log(`wrote ${3 + TALKS.length * 3} pages to ${out}`);
