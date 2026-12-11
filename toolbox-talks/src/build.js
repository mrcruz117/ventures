// Write the public library (landing, talk pages EN/ES, print pages, sitemap) as static
// HTML to dist/, for free static hosting of the SEO pages. The app itself needs the server.
import { mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TALKS, TRADES } from './talks.js';
import * as V from './views.js';
import { MONTHS } from './months.js';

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
for (const k of Object.keys(TRADES)) {
  write(V.tradeUrl(k, 'en').slice(1), V.tradePage(k, 'en', { baseUrl }));
  write(V.tradeUrl(k, 'es').slice(1), V.tradePage(k, 'es', { baseUrl }));
  write(V.scheduleUrl(k, 'en').slice(1), V.schedulePage(k, 'en', { baseUrl, year: V.scheduleYear() }));
  write(V.scheduleUrl(k, 'es').slice(1), V.schedulePage(k, 'es', { baseUrl, year: V.scheduleYear() }));
}
for (const m of MONTHS) {
  write(V.monthUrl(m, 'en').slice(1), V.monthPage(m, 'en', { baseUrl }));
  write(V.monthUrl(m, 'es').slice(1), V.monthPage(m, 'es', { baseUrl }));
}
write(V.guideUrl('en').slice(1), V.guidePage('en', { baseUrl }));
write(V.guideUrl('es').slice(1), V.guidePage('es', { baseUrl }));
writeFileSync(join(out, 'sitemap.xml'), V.sitemapXml(baseUrl));
cpSync(join(ROOT, 'public'), join(out, 'static'), { recursive: true });
console.log(`wrote ${3 + TALKS.length * 3 + Object.keys(TRADES).length * 4 + MONTHS.length * 2 + 2} pages to ${out}`);
