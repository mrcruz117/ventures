import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createTwoFilesPatch } from 'diff';
import { scanSite, summarize } from './scan.mjs';

const VISION_PY = '/home/user/a11y/vision/.venv/bin/python';
const VISION = '/home/user/a11y/vision/caption.py';

const hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
const toHex = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const rgb2hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
const hsl2rgb = ([h, s, l]) => { if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = (t + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };

const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const delin = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const toOklab = rgb => { const [r, g, b] = rgb.map(lin); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const fromOklab = ([L, A, B]) => { const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
const inGamut = c => c.every(v => v >= -1e-4 && v <= 1 + 1e-4);
function oklchColor(L, A, B) { let k = 1; for (let i = 0; i < 40; i++) { const c = fromOklab([L, A * k, B * k]); if (inGamut(c)) return toHex(c.map(v => delin(Math.max(0, Math.min(1, v))))); k *= 0.95; } return toHex(fromOklab([L, 0, 0]).map(v => delin(Math.max(0, Math.min(1, v))))); }

function adjust(color, against, need) {
  const [L, A, B] = toOklab(hex(color));
  let best = null;
  for (const dir of [-1, 1]) {
    for (let step = 1; step <= 200; step++) {
      const l = L + dir * step / 200;
      if (l < 0 || l > 1) break;
      const c = oklchColor(l, A, B);
      if (ratio(hex(c), hex(against)) >= need) { if (!best || step < best.step) best = { color: c, step }; break; }
    }
  }
  return best && best.color;
}

const lineOf = (src, off) => src.slice(0, off).split('\n').length;
const lineText = (src, line) => src.split('\n')[line - 1];
const offsetOfLC = (src, line, col) => { const ls = src.split('\n'); let o = 0; for (let i = 0; i < line; i++) o += ls[i].length + 1; return o + col; };
const attrEsc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const titleCase = s => s.split(/[-_ ]/).map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(s.includes('-') ? '-' : ' ');
const ICON_WORDS = { facebook: 'Facebook', twitter: 'Twitter', instagram: 'Instagram', youtube: 'YouTube', linkedin: 'LinkedIn', pinterest: 'Pinterest', search: 'Search', 'shopping-cart': 'Cart', 'shopping-bag': 'Cart', cart: 'Cart', heart: 'Wishlist', user: 'Account', bars: 'Menu', close: 'Close', times: 'Close', envelope: 'Email', phone: 'Phone', 'chevron-left': 'Previous', 'chevron-right': 'Next', 'angle-left': 'Previous', 'angle-right': 'Next', 'arrow-up': 'Back to top', 'long-arrow-alt-left': 'Previous page', 'long-arrow-alt-right': 'Next page', 'arrow-left': 'Previous', 'arrow-right': 'Next' };

let SITE = null;
function siteName(title) { return SITE || (title || 'Store').split(/[|\-–—:]/)[0].trim(); }
function pickSiteName(titles) {
  const parts = titles.flatMap(t => [...new Set((t || '').split(/\s+[|\-–—:]\s+/).map(x => x.trim()).filter(Boolean))]);
  const cnt = {}; for (const x of parts) (cnt[x.toLowerCase()] ||= []).push(x);
  const best = Object.values(cnt).sort((a, b) => b.length - a.length)[0];
  if (!best) return null;
  return best.find(x => /[a-z][A-Z]/.test(x)) || best[0];
}

function lookupAlt(n) {
  const f = path.basename(n.src || '').toLowerCase();
  if (/cart|bag|basket/.test(f)) return { alt: 'Cart', how: 'Recognized as the cart icon' };
  if (/^(menu|hamburger|burger)\b/.test(f)) return { alt: 'Menu', how: 'Recognized as the menu icon' };
  if (/^logo(-white|-dark|-light)?\.\w+$/.test(f)) return { alt: `${siteName(n.title)} logo`, how: 'Your logo, named from your store' };
  const brand = f.match(/^logo-([a-z0-9-]+)\.\w+$/);
  if (brand) return { alt: `${titleCase(brand[1])} logo`, how: 'Partner logo, named from the file' };
  if (/app-?store/.test(f)) return { alt: 'Download on the App Store', how: 'Store badge' };
  if (/play-?store|google-?play/.test(f)) return { alt: 'Get it on Google Play', how: 'Store badge' };
  return null;
}

function iconName(n) {
  for (const ic of n.icons || []) for (const [k, v] of Object.entries(ICON_WORDS)) if (new RegExp(`fa-${k}\\b`).test(ic)) return v;
  try { const h = new URL(n.href, 'http://x').hostname.replace(/^www\./, ''); if (h && h !== 'x') return titleCase(h.split('.')[0]); } catch {}
  return null;
}

function fieldName(n) {
  if (n.colHeader) return { name: n.colHeader, how: 'Taken from the table column it sits in' };
  if (n.options && n.options.length) {
    const first = n.options[0];
    if (/^(select|choose|pick)\s+/i.test(first)) return { name: first.replace(/^(select|choose|pick)\s+/i, '').replace(/^./, c => c.toUpperCase()), how: `Taken from its first option, "${first}"` };
    if (n.options.some(o => /sort|short by/i.test(o))) return { name: 'Sort products', how: 'Its options are sort orders' };
  }
  if (n.placeholder) return { name: n.placeholder, how: 'Taken from its placeholder' };
  if (n.type === 'number' && n.btnNear.some(b => /cart|buy/i.test(b))) return { name: 'Quantity', how: 'Number box next to "Add to Cart"' };
  if (n.type === 'email' || /mail/i.test(n.name || '')) return { name: 'Email address', how: 'Email field' };
  return null;
}

export async function fixSite(root, pages, outDir) {
  root = path.resolve(root);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();
  const before = await scanSite(root, pages, { shots: path.join(outDir, 'shots/before') });
  const tScan = Date.now() - t0;
  const src = {};
  const read = f => (src[f] ??= fs.readFileSync(path.join(root, f), 'utf8'));
  const edits = new Map();
  const fixes = [];
  const review = [];
  const addEdit = (file, start, end, text) => { const k = `${file}:${start}:${end}`; if (!edits.has(k)) edits.set(k, { file, start, end, text }); return k; };
  const insertAttr = (n, name, value) => {
    const [file, off] = n.loc.split(/:(?=\d+$)/); const s = read(file); const o = +off;
    const tagEnd = o + 1 + n.tag.length;
    addEdit(file, tagEnd, tagEnd, ` ${name}="${attrEsc(value)}"`);
    return { file, line: lineOf(s, o), offset: o };
  };

  const nodes = [];
  for (const p of before) for (const v of p.violations) for (const n of v.nodes) nodes.push({ ...n, rule: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, page: p.page, wcag: v.tags.filter(t => /^wcag\d{3,}$/.test(t)).map(t => t.slice(4).split('').join('.')) });

  SITE = pickSiteName(before.map(p => (p.violations.flatMap(v => v.nodes)[0] || {}).title));
  const needVision = new Set();
  const altPlan = new Map();
  const groups = new Map();
  for (const n of nodes.filter(n => n.rule === 'image-alt' && n.loc)) {
    const lk = lookupAlt(n);
    if (lk) { altPlan.set(n.loc, { alt: lk.alt, how: lk.how, kind: 'icon' }); continue; }
    if (n.cardTitle && n.cardLevel && n.cardLevel !== 'h1' && !n.inHeader) { altPlan.set(n.loc, { alt: n.cardTitle, how: n.insideLink ? 'Product photo, named from its product title' : 'Named from the heading it belongs to', kind: 'product' }); continue; }
    if (n.linkTitle && !n.inHeader) { altPlan.set(n.loc, { alt: n.linkTitle, how: 'Product photo, named from its product title', kind: 'product' }); continue; }
    if (n.cellTitle && !n.inHeader) { altPlan.set(n.loc, { alt: n.cellTitle, how: 'Product photo, named from the product next to it', kind: 'product' }); continue; }
    if (n.h1Near) { const g = `${n.page}|${n.h1Near}`; (groups.get(g) || groups.set(g, []).get(g)).push(n); continue; }
    needVision.add(path.join(root, decodeURIComponent(n.src)));
    altPlan.set(n.loc, { vision: path.join(root, decodeURIComponent(n.src)), kind: 'photo' });
  }
  for (const [g, list] of groups) {
    const name = g.split('|')[1];
    list.forEach((n, i) => altPlan.set(n.loc, { alt: list.length > 1 && i > 0 ? `${name}, view ${i + 1}` : name, how: 'Product page photo, named from the product', kind: 'product' }));
  }
  let captions = {};
  if (needVision.size) {
    const out = execFileSync(VISION_PY, ['-I', VISION, ...needVision], { encoding: 'utf8', maxBuffer: 1e7, stdio: ['ignore', 'pipe', 'ignore'] });
    captions = JSON.parse(out);
  }
  for (const [loc, p] of altPlan) if (p.vision) { p.alt = captions[p.vision] || null; if (p.alt && p.alt.split(' ').length > 10) { const i = p.alt.indexOf(' with ', p.alt.split(' ').slice(0, 3).join(' ').length); if (i > 0) p.alt = p.alt.slice(0, i); } p.how = 'Described by looking at the photo'; }

  const fixedLinks = new Set();
  for (const n of nodes) {
    const base = { rule: n.rule, impact: n.impact, help: n.help, wcag: n.wcag, page: n.page, html: n.html };
    if (n.rule === 'image-alt') {
      const p = altPlan.get(n.loc);
      if (!p || !p.alt) { review.push({ ...base, why: 'Could not describe this image' }); continue; }
      const at = insertAttr(n, 'alt', p.alt);
      fixes.push({ ...base, ...at, kind: p.kind, value: p.alt, how: p.how, title: 'Image has no description' });
    } else if (n.rule === 'link-name' || n.rule === 'button-name') {
      const imgs = (n.icons || []).filter(i => i.startsWith('img:'));
      if (imgs.length && imgs.length === (n.icons || []).length) { fixes.push({ ...base, kind: 'link', via: 'image', how: 'Fixed by describing the image inside it', title: 'Link has no name', ...(() => { const [file, off] = n.loc.split(/:(?=\d+$)/); return { file, line: lineOf(read(file), +off), offset: +off }; })() }); continue; }
      const name = iconName(n);
      if (!name) { review.push({ ...base, why: 'No clue what this control does' }); continue; }
      const at = insertAttr(n, 'aria-label', name);
      fixes.push({ ...base, ...at, kind: 'link', value: name, how: 'Named from its icon', title: n.rule === 'link-name' ? 'Icon link has no name' : 'Icon button has no name' });
    } else if (n.rule === 'html-has-lang') {
      const at = insertAttr(n, 'lang', 'en');
      fixes.push({ ...base, ...at, kind: 'page', value: 'en', how: 'Page text is English', title: 'Page language not set' });
    } else if (['label', 'select-name', 'aria-input-field-name'].includes(n.rule)) {
      const f = fieldName(n);
      if (!f) { review.push({ ...base, why: 'Could not tell what this field is for' }); continue; }
      const at = insertAttr(n, 'aria-label', f.name);
      fixes.push({ ...base, ...at, kind: 'form', value: f.name, how: f.how, title: 'Form field has no label' });
    } else if (n.rule === 'meta-viewport') {
      const [file, off] = n.loc.split(/:(?=\d+$)/); const s = read(file); const o = +off;
      const end = s.indexOf('>', o); const tag = s.slice(o, end);
      const m = tag.match(/content\s*=\s*(["'])(.*?)\1/i);
      if (!m) { review.push({ ...base, why: 'Unusual viewport tag' }); continue; }
      const cleaned = m[2].split(',').map(x => x.trim()).filter(x => !/^(user-scalable\s*=\s*(no|0)|maximum-scale\s*=)/i.test(x)).join(', ');
      const vs = o + tag.indexOf(m[0]) + m[0].indexOf(m[2]);
      addEdit(file, vs, vs + m[2].length, cleaned);
      fixes.push({ ...base, file, line: lineOf(s, o), offset: o, kind: 'page', value: cleaned, how: 'Lets people pinch to zoom again', title: 'Zoom is blocked' });
    } else if (n.rule === 'color-contrast') {
      const d = n.data || {}; const need = parseFloat(d.expectedContrastRatio) + 0.05;
      if (!d.fgColor || !d.bgColor) { review.push({ ...base, why: 'Text over an image or gradient: needs a human eye' }); continue; }
      const fgNew = adjust(d.fgColor, d.bgColor, need);
      const bgNew = adjust(d.bgColor, d.fgColor, need);
      const dist = (a, b) => { const x = hex(a), y = hex(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
      const cands = [];
      if (fgNew && n.cssSource && n.cssSource.file && !n.cssSource.inline) cands.push({ which: 'text', from: d.fgColor, to: fgNew, src: n.cssSource, cost: dist(d.fgColor, fgNew) });
      if (bgNew && n.bgSource && n.bgSource.file && !n.bgSource.inline) cands.push({ which: 'background', from: d.bgColor, to: bgNew, src: n.bgSource, cost: dist(d.bgColor, bgNew) });
      cands.sort((a, b) => a.cost - b.cost);
      const c = cands[0];
      if (!c) { review.push({ ...base, why: 'Color is set somewhere we could not trace' }); continue; }
      const s = read(c.src.file);
      const st = offsetOfLC(s, c.src.range.startLine, c.src.range.startColumn), en = offsetOfLC(s, c.src.range.endLine, c.src.range.endColumn);
      const decl = s.slice(st, en);
      const re = new RegExp(c.src.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const vi = decl.search(re);
      if (vi < 0) { review.push({ ...base, why: 'Could not edit this CSS safely' }); continue; }
      const oldVal = c.src.value;
      const newVal = oldVal.replace(/#[0-9a-f]{3,6}\b|rgba?\([^)]*\)|\b(white|black)\b/i, c.to);
      addEdit(c.src.file, st + vi, st + vi + oldVal.length, newVal);
      const [hf, ho] = n.loc.split(/:(?=\d+$)/);
      fixes.push({ ...base, file: c.src.file, line: c.src.range.startLine + 1, cssRule: c.src.selector, kind: 'color', which: c.which, value: c.to, from: c.from, oldRatio: d.contrastRatio, newRatio: +ratio(hex(c.which === 'text' ? c.to : d.fgColor), hex(c.which === 'background' ? c.to : d.bgColor)).toFixed(2), need: d.expectedContrastRatio, how: `Smallest ${c.which} color change that passes`, title: 'Text is hard to read', element: { file: hf, line: lineOf(read(hf), +ho) } });
    } else if (n.rule === 'aria-progressbar-name' && n.rowLabel) {
      const star = (n.rowIcons || []).some(c => /fa-star/.test(c)) && /^\d$/.test(n.rowLabel);
      const name = star ? `${n.rowLabel}-star reviews` : n.rowLabel;
      const at = insertAttr(n, 'aria-label', name);
      fixes.push({ ...base, ...at, kind: 'form', value: name, how: 'Named from the label beside the bar', title: 'Rating bar has no name' });
    } else {
      review.push({ ...base, why: n.help });
    }
  }

  const fixedRoot = path.join(outDir, 'site');
  fs.cpSync(root, fixedRoot, { recursive: true, filter: s => !/[\\/]\.git([\\/]|$)/.test(s) });
  const byFile = {};
  for (const e of edits.values()) (byFile[e.file] ||= []).push(e);
  const patches = [];
  const after = {};
  for (const [file, list] of Object.entries(byFile)) {
    list.sort((a, b) => b.start - a.start);
    let s = read(file);
    for (const e of list) s = s.slice(0, e.start) + e.text + s.slice(e.end);
    after[file] = s;
    fs.writeFileSync(path.join(fixedRoot, file), s);
    patches.push({ file, patch: createTwoFilesPatch('a/' + file, 'b/' + file, read(file), s, '', '', { context: 1 }), edits: list.length });
  }
  for (const f of fixes) {
    if (!f.file || f.line == null) continue;
    f.beforeLine = lineText(read(f.file), f.line).trim();
    const delta = (after[f.file] ? after[f.file].split('\n').length : 0) - read(f.file).split('\n').length;
    f.afterLine = after[f.file] && delta === 0 ? lineText(after[f.file], f.line).trim() : f.beforeLine;
  }
  fs.writeFileSync(path.join(outDir, 'fix.patch'), patches.map(p => p.patch).join('\n'));

  const t1 = Date.now();
  const afterScan = await scanSite(fixedRoot, pages, { shots: path.join(outDir, 'shots/after') });
  const report = {
    site: siteName(nodes[0]?.title), root, totalMs: Date.now() - t0, pages, scanMs: tScan, rescanMs: Date.now() - t1,
    before: summarize(before), after: summarize(afterScan),
    remaining: afterScan.flatMap(p => p.violations.flatMap(v => v.nodes.map(n => ({ page: p.page, rule: v.id, html: n.html })))),
    fixes, review, patches: patches.map(p => ({ file: p.file, edits: p.edits, lines: p.patch.split('\n').length })),
  };
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  return report;
}

if (process.argv[1] && process.argv[1].endsWith('fix.mjs')) {
  const [root, out, ...pages] = process.argv.slice(2);
  const r = await fixSite(root, pages, out);
  console.log(JSON.stringify({ before: r.before, after: r.after, fixes: r.fixes.length, review: r.review.length, patches: r.patches, scanMs: r.scanMs }, null, 1));
}
