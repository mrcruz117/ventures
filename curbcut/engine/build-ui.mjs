import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [outDir, uiDir] = process.argv.slice(2);
const r = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
const CAT = { 'image-alt': 'Images with no description', 'link-name': 'Links with no name', 'button-name': 'Buttons with no name', 'color-contrast': 'Text too faint to read', label: 'Form fields with no label', 'select-name': 'Form fields with no label', 'aria-input-field-name': 'Form fields with no label', 'aria-progressbar-name': 'Charts with no name', 'aria-required-children': 'Broken screen reader roles', 'html-has-lang': 'Page language not set', 'meta-viewport': 'Zoom is blocked' };
const cats = {};
for (const [k, v] of Object.entries(r.before.by)) cats[CAT[k] || k] = (cats[CAT[k] || k] || 0) + v;
const perPage = {};
for (const f of [...r.fixes, ...r.review]) perPage[f.page] = (perPage[f.page] || 0) + 1;

const cards = [];
const seen = new Set();
const colorGroups = {};
for (const f of r.fixes) {
  if (f.rule === 'color-contrast') {
    const k = `${f.from}>${f.value}`;
    const g = colorGroups[k] ||= { type: 'color', from: f.from, to: f.value, which: f.which, oldRatio: f.oldRatio, newRatio: f.newRatio, need: f.need, rules: new Set(), count: 0, file: f.file, before: [], after: [] };
    g.count++;
    if (!g.rules.has(f.cssRule)) { g.rules.add(f.cssRule); g.before.push(`${f.cssRule} { ${f.beforeLine} }`); g.after.push(`${f.cssRule} { ${f.afterLine} }`); }
    continue;
  }
  if (f.via === 'image') continue;
  const k = `${f.file}:${f.line}:${f.value}`;
  if (seen.has(k)) continue; seen.add(k);
  const m = (f.html || '').match(/src="([^"]+)"/);
  cards.push({ type: f.rule === 'image-alt' ? 'image' : 'code', title: f.title, file: f.file, line: f.line, before: f.beforeLine, after: f.afterLine, how: f.how, value: f.value, img: f.rule === 'image-alt' && m ? 'store/' + m[1] : null, check: f.kind === 'photo' });
}
const color = Object.values(colorGroups).map(g => ({ ...g, rules: [...g.rules] })).sort((a, b) => b.count - a.count);
const order = c => (c.check ? 0 : c.type === 'image' ? 1 : 2);
cards.sort((a, b) => order(a) - order(b));
const linkVia = r.fixes.filter(f => f.via === 'image').length;

fs.rmSync(uiDir, { recursive: true, force: true });
fs.mkdirSync(path.join(uiDir, 'shots'), { recursive: true });
fs.cpSync(path.join(r.root, 'images'), path.join(uiDir, 'store/images'), { recursive: true });

const browser = await chromium.launch();
for (const [name, root] of [['before', r.root], ['after', path.join(outDir, 'site')]]) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(root, 'index.html'), { waitUntil: 'load' }).catch(() => {});
  await p.waitForTimeout(800);
  await p.screenshot({ path: path.join(uiDir, `shots/${name}.jpg`), quality: 80, clip: { x: 0, y: 0, width: 1280, height: 800 } });
  await p.close();
}
await browser.close();

const data = {
  site: r.site, pages: r.pages, perPage, total: r.before.total, left: r.after.total, review: r.review.length,
  cats: Object.entries(cats).sort((a, b) => b[1] - a[1]), cards, color, linkVia,
  files: r.patches, edits: r.patches.reduce((a, p) => a + p.edits, 0), scanMs: r.scanMs, totalMs: r.totalMs, rescanMs: r.rescanMs,
  checks: cards.filter(c => c.check).length,
};
fs.writeFileSync(path.join(uiDir, 'data.js'), 'window.DATA=' + JSON.stringify(data) + ';');
fs.copyFileSync(new URL('./ui.html', import.meta.url), path.join(uiDir, 'index.html'));
console.log(JSON.stringify({ cards: cards.length, color: color.length, checks: data.checks, edits: data.edits, cats: data.cats }));
