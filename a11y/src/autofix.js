import { parseDocument } from 'htmlparser2';
import { selectAll, selectOne } from 'css-select';
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { join, relative, extname, dirname, posix } from 'node:path';
import { contrastColors, shift, ratio } from './fixes.js';
import { iconLabel } from './icons.js';
import { reflowCss } from './reflowfix.js';

const FOCUS_CSS = `
/* tabstop: visible keyboard focus (WCAG 2.4.7) */
:focus-visible{outline:2px solid #1d4ed8!important;outline-offset:2px!important;box-shadow:0 0 0 4px #fff!important}
`;
const RESET_CSS = `
/* tabstop: neutral styles for elements converted to real links and buttons (WCAG 2.1.1) */
@layer tabstop-reset{button.tabstop-btn{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;cursor:pointer;width:auto}a.tabstop-link{display:block;color:inherit;text-decoration:none}}
`;
const DIALOG_JS = `/* tabstop: keyboard focus for dialogs (WCAG 2.4.3) */
(() => {
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const shown = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  const items = (d) => [...d.querySelectorAll(FOCUSABLE)].filter(shown);
  const state = new Map();
  const sync = () => {
    for (const d of document.querySelectorAll('[data-tabstop-dialog]')) {
      const open = shown(d);
      if (open && !state.get(d)) {
        state.set(d, document.activeElement);
        const first = items(d)[0] || d.querySelector('h1,h2,h3,h4,[role=heading]') || d;
        if (!first.matches(FOCUSABLE)) first.setAttribute('tabindex', '-1');
        first.focus();
      } else if (!open && state.get(d)) {
        const back = state.get(d);
        state.set(d, null);
        const a = document.activeElement;
        if (back && back.isConnected && (!a || a === document.body || d.contains(a))) back.focus();
      }
    }
  };
  new MutationObserver(() => requestAnimationFrame(sync)).observe(document.documentElement, { attributes: true, subtree: true, childList: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const d = [...document.querySelectorAll('[data-tabstop-dialog]')].find((x) => state.get(x));
    if (!d) return;
    const list = items(d);
    if (!list.length) { e.preventDefault(); return; }
    const i = list.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === list.length - 1)) { e.preventDefault(); list[0].focus(); }
  });
})();
`;
const AUTOCOMPLETE = [
  [/e-?mail/i, 'email'], [/phone|mobile|tel\b/i, 'tel'], [/zip|postal|post ?code/i, 'postal-code'], [/first name|given name/i, 'given-name'],
  [/last name|surname|family name/i, 'family-name'], [/\bcity\b/i, 'address-level2'], [/\bstate\b|province|region/i, 'address-level1'],
  [/address|street/i, 'street-address'], [/country/i, 'country-name'], [/organi[sz]ation|company/i, 'organization'], [/full name|your name|^name$/i, 'name'],
];

function htmlFiles(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (!/^(node_modules|\.git)$/.test(n)) out.push(...htmlFiles(p)); } else if (/\.html?$/i.test(n)) out.push(p);
  }
  return out;
}

function fileFor(root, url) {
  let p;
  try { p = decodeURIComponent(new URL(url).pathname); } catch { return null; }
  if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  if (existsSync(f) && statSync(f).isFile()) return f;
  if (existsSync(f + '.html')) return f + '.html';
  return null;
}

function startTagEnd(src, start) {
  let q = null;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') return i;
  }
  return -1;
}

class Doc {
  constructor(file) {
    this.file = file;
    this.src = readFileSync(file, 'utf8');
    this.dom = parseDocument(this.src, { withStartIndices: true, withEndIndices: true });
    this.edits = [];
  }
  find(sel) { try { return selectAll(sel, this.dom); } catch { return []; } }
  one(sel) { try { return selectOne(sel, this.dom); } catch { return null; } }
  tag(el) { const end = startTagEnd(this.src, el.startIndex); return { start: el.startIndex, end, text: this.src.slice(el.startIndex, end + 1) }; }
  setAttr(el, name, value) {
    const t = this.tag(el);
    const esc = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const re = new RegExp(`(\\s${name}\\s*=\\s*)("[^"]*"|'[^']*'|[^\\s>]+)`, 'i');
    if (re.test(t.text)) {
      const m = t.text.match(re);
      const at = t.start + m.index + m[1].length;
      this.edits.push({ at, del: m[2].length, ins: `"${esc}"` });
    } else {
      const close = t.text.endsWith('/>') ? t.end - 1 : t.end;
      this.edits.push({ at: close, del: 0, ins: ` ${name}="${esc}"` });
    }
  }
  rename(el, to, extraAttrs = '') {
    const from = el.name;
    this.edits.push({ at: el.startIndex + 1, del: from.length, ins: to + extraAttrs });
    const closeLen = from.length + 3;
    const endTag = this.src.slice(el.endIndex - closeLen + 1, el.endIndex + 1);
    if (endTag.toLowerCase() === `</${from}>`) this.edits.push({ at: el.endIndex - closeLen + 1, del: closeLen, ins: `</${to}>` });
  }
  insertBefore(el, text) { this.edits.push({ at: el.startIndex, del: 0, ins: text }); }
  save() {
    if (!this.edits.length) return false;
    const seen = new Set();
    const edits = this.edits.filter((e) => { const k = `${e.at}|${e.del}|${e.ins}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.at - a.at || b.del - a.del);
    let s = this.src;
    for (const e of edits) s = s.slice(0, e.at) + e.ins + s.slice(e.at + e.del);
    writeFileSync(this.file, s);
    return true;
  }
}

const attr = (el, n) => el.attribs?.[n];
export function targetSelector(where) {
  if (!where || /,|::?(before|after|hover|focus)/.test(where)) return null;
  const sel = where.trim().replace(/\[[^\]]*\]/g, '').replace(/:nth-(child|of-type)\([^)]*\)/g, '').replace(/\s+/g, ' ');
  if (/["'\\{};<]/.test(sel)) return null;
  return /[.#][A-Za-z_]/.test(sel) ? sel : null;
}
const textOf = (el) => (el.children || []).map((c) => (c.type === 'text' ? c.data : textOf(c))).join('').replace(/\s+/g, ' ').trim();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'field';

export function autofix(audit, srcDir, outDir, opts = {}) {
  const touched = opts.touched || new Set();
  mkdirSync(outDir, { recursive: true });
  if (srcDir !== outDir) cpSync(srcDir, outDir, { recursive: true });
  const docs = new Map();
  const doc = (f) => { if (!docs.has(f)) docs.set(f, new Doc(f)); return docs.get(f); };
  const applied = [];
  const left = [];
  const css = new Set();
  const cssEdits = [];
  const did = (f, what, file, n = 1) => applied.push({ c: f.c, rule: f.rule, what, file: relative(outDir, file), count: n });
  const fails = audit.findings.filter((f) => f.outcome === 'fail');
  const files = htmlFiles(outDir);
  const handled = new Set();

  const sheets = (d) => d.find('link[rel~=stylesheet][href]').map((l) => attr(l, 'href')).filter((h) => !/^(https?:)?\/\//.test(h))
    .map((h) => join(dirname(d.file), h.split(/[?#]/)[0])).filter((p) => existsSync(p));
  const VENDOR = /(^|[\/])(vendor|vendors|lib|libs|node_modules|third[-_]?party)[\/]|(bootstrap|fontawesome|font-awesome|all|normalize|reset)(\.min)?\.css$/i;
  const stylesheet = (d) => { const all = sheets(d); return [...all].reverse().find((p) => !VENDOR.test(relative(outDir, p))) || all[all.length - 1] || null; };
  const allSheets = new Set();

  for (const f of fails) {
    const file = fileFor(outDir, f.url);
    const key = `${f.c}|${f.rule || ''}|${f.where || ''}|${file}`;
    if (handled.has(key)) continue;
    handled.add(key);
    const d = file && doc(file);
    const el = d && f.where ? d.one(f.where) : null;
    if (d) for (const p of sheets(d)) allSheets.add(p);

    if (f.rule === 'html-has-lang' || f.rule === 'html-lang-valid') {
      if (handled.has('lang')) continue; handled.add('lang');
      for (const fl of files) { const x = doc(fl); const h = x.one('html'); if (h && !attr(h, 'lang')) { x.setAttr(h, 'lang', 'en'); did(f, 'Declared the page language (lang="en")', fl); } }
      continue;
    }
    if (f.rule === 'meta-viewport' || f.rule === 'meta-viewport-large') {
      if (handled.has('viewport')) continue; handled.add('viewport');
      for (const fl of files) {
        const x = doc(fl); const m = x.one('meta[name=viewport]');
        const c = m && attr(m, 'content');
        if (c && /maximum-scale|user-scalable\s*=\s*(no|0)/i.test(c)) { x.setAttr(m, 'content', c.split(',').map((p) => p.trim()).filter((p) => !/^(maximum-scale|user-scalable)/i.test(p)).join(', ')); did(f, 'Allowed pinch-zoom (removed maximum-scale and user-scalable=no)', fl); }
      }
      continue;
    }
    if (f.c === '2.4.7' && !f.rule) {
      const sheet = d && stylesheet(d);
      if (sheet && !css.has(`${sheet}|focus`)) { css.add(`${sheet}|focus`); cssEdits.push({ file: sheet, add: FOCUS_CSS }); did(f, 'Added a visible :focus-visible outline for every focusable element', sheet); }
      else if (!sheet) left.push(f);
      continue;
    }
    if (f.c === '2.1.1' && !f.rule && el && el.name !== 'a' && el.name !== 'button') {
      const href = attr(el, 'data-href') || attr(el, 'data-url') || attr(el, 'routerlink');
      const sheet = stylesheet(d);
      if (sheet && !css.has(`${sheet}|reset`)) { css.add(`${sheet}|reset`); cssEdits.push({ file: sheet, add: RESET_CSS, prepend: true }); }
      const cls = attr(el, 'class');
      if (href) {
        d.rename(el, 'a', ` href="${href}"`);
        d.setAttr(el, 'class', `${cls ? cls + ' ' : ''}tabstop-link`);
        did(f, `Turned the clickable <${el.name}> "${textOf(el).slice(0, 30)}" into a real link`, file);
      } else {
        d.rename(el, 'button', ' type="button"');
        d.setAttr(el, 'class', `${cls ? cls + ' ' : ''}tabstop-btn`);
        did(f, `Turned the clickable <${el.name}> "${textOf(el).slice(0, 30)}" into a real button`, file);
      }
      continue;
    }
    if (f.c === '4.1.3' && !f.rule && el) {
      d.setAttr(el, 'role', 'status');
      did(f, `Made "${textOf(el).slice(0, 30)}" a live region (role="status") so screen readers announce it`, file);
      continue;
    }
    if ((f.c === '3.3.2' || f.c === '1.3.5') && !f.rule && el && el.name === 'input') {
      const ph = attr(el, 'placeholder') || '';
      if (f.c === '1.3.5') {
        const hit = AUTOCOMPLETE.find(([re]) => re.test(`${ph} ${attr(el, 'name') || ''} ${attr(el, 'id') || ''} ${attr(el, 'type') || ''}`));
        if (hit && !attr(el, 'autocomplete')) { d.setAttr(el, 'autocomplete', hit[1]); did(f, `Added autocomplete="${hit[1]}" to "${ph || attr(el, 'name')}"`, file); continue; }
        left.push(f); continue;
      }
      const search = attr(el, 'type') === 'search' || /search|find/i.test(`${ph} ${attr(el, 'name') || ''}`);
      if (search) {
        if (!attr(el, 'aria-label')) d.setAttr(el, 'aria-label', ph.replace(/[….]+$/, ''));
        if (attr(el, 'type') !== 'search') d.setAttr(el, 'type', 'search');
        did(f, `Named the search field "${ph}" (aria-label, type="search"); a person should confirm the search icon makes its purpose clear`, file);
        continue;
      }
      const id = attr(el, 'id') || `f-${slug(ph)}`;
      if (!attr(el, 'id')) d.setAttr(el, 'id', id);
      const model = d.find('label').find((l) => !(attr(l, 'class') || '').includes('tabstop-label') && textOf(l));
      const look = model ? ['class', 'style'].filter((k) => attr(model, k)).map((k) => ` ${k}="${attr(model, k).replace(/"/g, '&quot;')}"`).join('') : '';
      d.insertBefore(el, `<label for="${id}"${look || ' class="tabstop-label"'}>${ph.replace(/[<&]/g, '')}</label>`);
      const sheet = stylesheet(d);
      if (sheet && !css.has(`${sheet}|label`)) { css.add(`${sheet}|label`); cssEdits.push({ file: sheet, add: '\n/* tabstop: visible field labels (WCAG 3.3.2) */\n.tabstop-label{display:block;font-size:.875em;font-weight:600;margin:0 0 4px}\n' }); }
      did(f, `Added a visible label "${ph}" to a field that only had placeholder text`, file);
      continue;
    }
    if ((f.rule === 'button-name' || f.rule === 'link-name') && el && !textOf(el)) {
      const hit = iconLabel(el);
      if (hit) {
        d.setAttr(el, 'aria-label', hit.label);
        for (const svg of selectAll('svg', el)) if (!attr(svg, 'aria-hidden')) d.setAttr(svg, 'aria-hidden', 'true');
        did(f, `Named an icon-only ${el.name === 'a' ? 'link' : 'button'} "${hit.label}" (from ${hit.how}); a person should confirm the name matches what it does`, file);
        continue;
      }
    }
    if ((f.rule === 'label' || f.rule === 'select-name') && el && ['input', 'select', 'textarea'].includes(el.name)) {
      const sibs = (el.parent?.children || []).filter((c) => c.type === 'tag');
      const prev = sibs[sibs.indexOf(el) - 1];
      if (prev && prev.name === 'label' && !attr(prev, 'for') && !selectOne('input,select,textarea', prev) && textOf(prev)) {
        const id = attr(el, 'id') || `f-${slug(textOf(prev))}`;
        if (!attr(el, 'id')) d.setAttr(el, 'id', id);
        d.setAttr(prev, 'for', id);
        did(f, `Connected the label "${textOf(prev).slice(0, 30)}" to its field (for="${id}")`, file);
        continue;
      }
    }
    if (f.rule === 'image-alt' && el && el.name === 'img' && !attr(el, 'alt')) {
      let p = el.parent;
      while (p && p.type === 'tag' && !['a', 'button', 'label', 'figure', 'li', 'td'].includes(p.name)) p = p.parent;
      const words = p && p.type === 'tag' && textOf(p);
      if (words && words.length > 1) {
        d.setAttr(el, 'alt', '');
        did(f, `Marked an image beside the text "${words.slice(0, 30)}" as decorative (alt="") so it isn't read twice`, file);
        continue;
      }
    }
    if (f.rule === 'aria-progressbar-name' && el) {
      let node = el, label = '';
      for (let up = 0; up < 4 && node && !label; up++) {
        const sibs = (node.parent?.children || []).filter((c) => c.type === 'tag');
        const prev = sibs[sibs.indexOf(node) - 1];
        const t = prev ? textOf(prev).replace(/\s*\d+(\.\d+)?\s*%\s*$/, '').trim() : '';
        if (t && /[a-z]/i.test(t) && t.length <= 60) label = t;
        node = node.parent;
      }
      if (label) { d.setAttr(el, 'aria-label', label); did(f, `Named a progress bar "${label}" from the text before it`, file); continue; }
    }
    if (f.rule === 'link-in-text-block') {
      const sheet = d && stylesheet(d);
      if (sheet) {
        if (!css.has(`${sheet}|underline`)) { css.add(`${sheet}|underline`); cssEdits.push({ file: sheet, add: '\n/* tabstop: links inside text are underlined, not just coloured (WCAG 1.4.1) */\np a:not([class]),li > p a:not([class]),td a:not([class]){text-decoration:underline}\n' }); did(f, 'Underlined links that sit inside sentences so they don’t rely on colour alone', sheet); }
        continue;
      }
    }
    if ((f.c === '1.4.10' || f.c === '1.4.4') && !f.rule && opts.reflow) {
      const sheet = d && stylesheet(d);
      if (sheet && opts.reflow.length) {
        if (!css.has(`${sheet}|reflow`)) {
          css.add(`${sheet}|reflow`);
          cssEdits.push({ file: sheet, add: reflowCss(opts.reflow) });
          did(f, `Made ${opts.reflow.length} layout container${opts.reflow.length > 1 ? 's' : ''} reflow on narrow screens (${[...new Set(opts.reflow.flatMap((r) => r.why))].join(', ')})`, sheet);
        }
        continue;
      }
    }
    if (f.rule === 'dialog-role' && el) {
      d.setAttr(el, 'role', 'dialog');
      d.setAttr(el, 'aria-modal', 'true');
      const h = !attr(el, 'aria-label') && !attr(el, 'aria-labelledby') && selectOne('h1,h2,h3,h4,h5,h6', el);
      if (h) { const hid = attr(h, 'id') || `${attr(el, 'id') || 'dialog'}-title`; if (!attr(h, 'id')) d.setAttr(h, 'id', hid); d.setAttr(el, 'aria-labelledby', hid); }
      did(f, `Marked "${h ? textOf(h) : attr(el, 'id') || 'the popup'}" as a dialog (role="dialog", aria-modal="true"${h ? ', named by its heading' : ''})`, file);
      continue;
    }
    if (f.rule === 'dialog-focus-in' && el) {
      d.setAttr(el, 'data-tabstop-dialog', '');
      const body = d.one('body');
      const script = join(outDir, 'tabstop-dialogs.js');
      if (body && !css.has(`${file}|dialogjs`)) {
        css.add(`${file}|dialogjs`);
        if (!existsSync(script)) writeFileSync(script, DIALOG_JS);
        const rel = relative(dirname(file), script).split('\\').join('/');
        const close = d.src.slice(body.endIndex - 6, body.endIndex + 1).toLowerCase() === '</body>' ? body.endIndex - 6 : body.endIndex + 1;
        d.edits.push({ at: close, del: 0, ins: `<script src="${rel}"></script>\n` });
      }
      did(f, 'Dialogs now move keyboard focus inside when they open, keep Tab inside, and return focus when they close', file);
      continue;
    }
    if (f.c === '1.4.11' && el) {
      const m = (f.what || '').match(/border (#[0-9a-f]{3,6}) on (#[0-9a-f]{3,6})/i);
      const to = m && shift(m[1], m[2], 3.05);
      const sheet = stylesheet(d);
      if (to && sheet) {
        d.setAttr(el, 'class', `${attr(el, 'class') ? attr(el, 'class') + ' ' : ''}tabstop-field`);
        if (!css.has(`${sheet}|field`)) { css.add(`${sheet}|field`); cssEdits.push({ file: sheet, add: `\n/* tabstop: visible form field boundaries (WCAG 1.4.11) */\n.tabstop-field{border-color:${to}!important}\n` }); }
        did(f, `Darkened a field border ${m[1]} → ${to} so its boundary meets 3:1`, file);
        continue;
      }
      left.push(f); continue;
    }
    if (f.rule === 'color-contrast') {
      const c = contrastColors(f.detail);
      const sheet = d && stylesheet(d);
      if (c && sheet) {
        let anchor = null;
        if (el && !targetSelector(f.where)) {
          for (let p = el.parent; p && p.type === 'tag'; p = p.parent) {
            const id = attr(p, 'id'), cls = (attr(p, 'class') || '').split(/\s+/).filter((x) => /^[A-Za-z_][\w-]*$/.test(x));
            if (id && /^[A-Za-z][\w-]*$/.test(id)) { anchor = `#${id} ${el.name}`; break; }
            if (cls.length) { anchor = `.${cls.join('.')} ${el.name}`; break; }
          }
        }
        cssEdits.push({ file: sheet, contrast: c, f, anchor });
        continue;
      }
      left.push(f); continue;
    }
    left.push(f);
  }

  const cssFiles = new Map();
  const recolored = new Set();
  const load = (f) => { if (!cssFiles.has(f)) cssFiles.set(f, readFileSync(f, 'utf8')); return cssFiles.get(f); };
  const colorRe = (hex) => new RegExp(`${hex}(?![0-9a-f])`, 'gi');
  const PROP = { fg: '(?<![-\\w])color', bg: 'background(?:-color)?' };
  const recolor = (from, to, f, label, which) => {
    const k = `${which}|${from.toLowerCase()}`;
    if (recolored.has(k)) return true;
    if (/^#(fff|ffffff|000|000000)$/i.test(from) || touched.has(k)) return false;
    const targets = [...new Set([...allSheets, ...cssEdits.filter((e) => e.file).map((e) => e.file), ...files])];
    const re = (inStyle) => new RegExp(`(${inStyle ? 'style="[^"]*?' : ''}${PROP[which]}\\s*:[^;}"]*?)${from}(?![0-9a-f])`, 'gi');
    let n = 0;
    for (const t of targets) {
      const body = load(t);
      const r = re(!t.endsWith('.css'));
      const hits = (body.match(r) || []).length;
      if (!hits) continue;
      n += hits;
      cssFiles.set(t, body.replace(r, `$1${to}`));
    }
    if (!n) return false;
    recolored.add(k);
    touched.add(`fg|${to.toLowerCase()}`); touched.add(`bg|${to.toLowerCase()}`);
    did(f, `${label} ${from} → ${to} so text meets the contrast minimum (${n} place${n > 1 ? 's' : ''})`, targets[0]);
    return true;
  };
  for (const d of docs.values()) d.save();
  docs.clear();
  for (const e of cssEdits) {
    if (e.add) { const s = load(e.file); cssFiles.set(e.file, e.prepend ? e.add.trimStart() + s : s + e.add); }
  }
  const DARK = '#1f2328';
  touched.add(`fg|${DARK}`);
  const flips = new Map();
  const pins = new Map();
  const contrastEdits = cssEdits.filter((x) => x.contrast);
  const flipped = new Set();
  for (const e of contrastEdits) {
    const c = e.contrast;
    const light = ratio(c.fg, '#ffffff') < 1.25;
    const bigShift = !c.newFg || ratio(c.newFg, c.fg) > 1.8;
    if (light && bigShift && c.newBg && ratio(c.newBg, c.bg) > 1.6 && ratio(DARK, c.bg) >= c.need + 0.05 && e.f.where) {
      const sheet = [...allSheets].find((p) => !VENDOR.test(relative(outDir, p))) || e.file;
      if (!flips.has(sheet)) flips.set(sheet, new Map());
      flips.get(sheet).set(e.f.where, e.f);
      touched.add(`bg|${c.bg.toLowerCase()}`);
      flipped.add(e);
    }
  }
  for (const e of contrastEdits) {
    if (flipped.has(e)) continue;
    const c = e.contrast;
    const ok = (c.newFg && recolor(c.fg, c.newFg, e.f, 'Changed text colour', 'fg')) || (c.newBg && recolor(c.bg, c.newBg, e.f, 'Changed background colour', 'bg'));
    if (ok) continue;
    const sel = targetSelector(e.f.where) || e.anchor;
    if (sel && c.newFg && !touched.has(`pin|${sel}`)) {
      const sheet = [...allSheets].find((p) => !VENDOR.test(relative(outDir, p))) || e.file;
      if (!pins.has(sheet)) pins.set(sheet, new Map());
      const m = pins.get(sheet);
      if (!m.has(sel)) m.set(sel, { color: c.newFg, fs: [] });
      m.get(sel).fs.push(e.f);
      continue;
    }
    left.push(e.f);
  }
  for (const [sheet, m] of pins) {
    cssFiles.set(sheet, load(sheet) + `\n/* tabstop: text colours that meet contrast where the original colour is computed (e.g. semi-transparent) (WCAG 1.4.3) */\n${[...m].map(([sel, v]) => `${sel}{color:${v.color}!important}`).join('\n')}\n`);
    for (const [sel, v] of m) { touched.add(`pin|${sel}`); did(v.fs[0], `Set the text colour of ${sel} to ${v.color} (was ${contrastColors(v.fs[0].detail).fg} on ${contrastColors(v.fs[0].detail).bg})`, sheet, v.fs.length); }
  }
  for (const [sheet, sels] of flips) {
    const list = [...sels.keys()];
    cssFiles.set(sheet, load(sheet) + `\n/* tabstop: dark text where white text on a light colour fails contrast (WCAG 1.4.3) */\n${list.join(',')}{color:${DARK}!important}\n`);
    for (const f of sels.values()) did(f, `Switched white text on ${contrastColors(f.detail).bg} to dark text instead of darkening the colour`, sheet);
  }
  for (const [f, s] of cssFiles) writeFileSync(f, s);
  for (const d of docs.values()) d.save();
  const merged = [];
  for (const a of applied) { const m = merged.find((x) => x.what === a.what && x.file === a.file); if (m) m.count += a.count; else merged.push({ ...a }); }
  return { applied: merged, left };
}
