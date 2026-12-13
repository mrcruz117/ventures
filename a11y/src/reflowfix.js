import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const MEASURE = (width) => {
  const W = document.documentElement.clientWidth;
  const sel = (el) => {
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) return `#${el.id}`;
    const cls = [...el.classList].filter((c) => /^[A-Za-z_][\w-]*$/.test(c) && !/^(active|open|show|on|is-|has-)/.test(c)).slice(0, 2);
    if (cls.length) return `${el.tagName.toLowerCase()}.${cls.join('.')}`;
    return null;
  };
  const rules = new Map();
  const add = (el, decl, why) => {
    const s = sel(el);
    if (!s) return false;
    const r = rules.get(s) || { decls: new Set(), why: new Set() };
    r.decls.add(decl); r.why.add(why); rules.set(s, r);
    return true;
  };
  const over = [...document.querySelectorAll('body *')].filter((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= W + 1) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return false;
    }
    return true;
  });
  const fixed = new Set();
  for (const el of over) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (fixed.has(n)) break;
      const cs = getComputedStyle(n);
      const parent = n.parentElement && getComputedStyle(n.parentElement);
      const box = n.getBoundingClientRect();
      if (cs.display.includes('flex') && cs.flexDirection.startsWith('row') && cs.flexWrap === 'nowrap' && n.scrollWidth > box.width + 1 && n.children.length > 1) {
        if (add(n, 'flex-wrap:wrap', 'a row of items that never wraps')) { fixed.add(n); break; }
      }
      if (cs.display.includes('grid') && cs.gridTemplateColumns.split(' ').length > 1 && n.scrollWidth > box.width + 1) {
        if (add(n, 'grid-template-columns:minmax(0,1fr)', 'a grid with fixed columns')) { fixed.add(n); break; }
      }
      const w = parseFloat(cs.width), mw = parseFloat(cs.minWidth);
      if ((mw > W) || (box.width > W && !cs.display.includes('inline') && parent && !parent.display.includes('flex') && cs.width.endsWith('px') && w > W)) {
        if (add(n, 'min-width:0;max-width:100%', 'a fixed width wider than the screen')) { fixed.add(n); break; }
      }
      if (cs.whiteSpace === 'nowrap' && n.scrollWidth > W && !n.children.length) {
        if (add(n, 'white-space:normal', 'text that is not allowed to wrap')) { fixed.add(n); break; }
      }
      if (parent && parent.display.includes('flex') && parseFloat(cs.flexShrink) === 0 && box.width > W / 2) {
        if (add(n, 'flex-shrink:1;min-width:0', 'an item that refuses to shrink')) { fixed.add(n); break; }
      }
    }
  }
  return [...rules].map(([s, r]) => ({ selector: s, decls: [...r.decls], why: [...r.why] }));
};

export async function reflowFixes(urls, { width = 320 } = {}) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const all = new Map();
  try {
    for (const url of urls) {
      const page = await browser.newPage({ viewport: { width, height: 640 } });
      await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
      await page.goto(url, { waitUntil: 'load' }).catch(() => {});
      await page.waitForTimeout(300);
      for (let pass = 0; pass < 4; pass++) {
        const found = (await page.evaluate(MEASURE, width)).filter((r) => !all.has(r.selector) || r.decls.some((d) => !all.get(r.selector).decls.includes(d)));
        if (!found.length) break;
        for (const r of found) {
          const prev = all.get(r.selector);
          all.set(r.selector, prev ? { ...prev, decls: [...new Set([...prev.decls, ...r.decls])], why: [...new Set([...prev.why, ...r.why])] } : r);
        }
        await page.addStyleTag({ content: `@media (max-width:640px){${found.map((r) => `${r.selector}{${r.decls.map((d) => d.replace(/;/g, '!important;') + '!important').join(';')}}`).join('')}}` });
        await page.waitForTimeout(100);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return [...all.values()];
}

export function reflowCss(rules) {
  if (!rules.length) return '';
  const body = rules.map((r) => `  ${r.selector}{${r.decls.map((d) => d.split(';').map((x) => `${x}!important`).join(';')).join(';')}} /* ${r.why.join('; ')} */`).join('\n');
  return `\n/* tabstop: content reflows at 320px wide / 400% zoom instead of scrolling sideways (WCAG 1.4.10) */\n@media (max-width:640px){\n${body}\n}\n`;
}
