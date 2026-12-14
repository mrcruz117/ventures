import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { parse } from 'parse5';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };

export function walk(node, fn) {
  fn(node);
  for (const c of node.childNodes || []) walk(c, fn);
  if (node.content) walk(node.content, fn);
}

export function annotate(src, file) {
  const doc = parse(src, { sourceCodeLocationInfo: true });
  const ins = [];
  walk(doc, n => {
    const loc = n.sourceCodeLocation;
    if (!n.tagName || !loc || !loc.startTag) return;
    ins.push([loc.startTag.startOffset + 1 + n.tagName.length, ` data-a11y-src="${file}:${loc.startTag.startOffset}"`]);
  });
  ins.sort((a, b) => b[0] - a[0]);
  let out = src;
  for (const [o, t] of ins) out = out.slice(0, o) + t + out.slice(o);
  return out;
}

function serve(root, annotated) {
  return new Promise(res => {
    const srv = http.createServer((req, resp) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      if (annotated[rel] !== undefined) { resp.writeHead(200, { 'content-type': 'text/html' }); return resp.end(annotated[rel]); }
      const p = path.join(root, rel);
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { resp.writeHead(404); return resp.end(); }
      resp.writeHead(200, { 'content-type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(resp);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

async function contrastSource(cdp, selector, sheets, propNames = ['color'], inherit = true) {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  if (!nodeId) return null;
  const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  if (!inherit) m.inherited = [];
  const pick = (rules) => {
    for (let i = rules.length - 1; i >= 0; i--) {
      const r = rules[i].rule;
      if (r.origin !== 'regular' || !r.styleSheetId) continue;
      if (r.selectorList.selectors.every(x => /:(hover|focus|active|visited)/.test(x.text))) continue;
      const prop = r.style.cssProperties.find(p => propNames.includes(p.name) && p.range && !p.disabled);
      if (prop) return { sheet: sheets[r.styleSheetId], selector: r.selectorList.text, range: prop.range, value: prop.value, ruleRange: r.style.range };
    }
    return null;
  };
  if (m.inlineStyle && m.inlineStyle.cssProperties.some(p => propNames.includes(p.name) && p.range)) return { inline: true };
  let hit = pick(m.matchedCSSRules || []);
  if (hit) return { ...hit, inherited: false };
  for (const inh of m.inherited || []) {
    if (inh.inlineStyle && inh.inlineStyle.cssProperties.some(p => propNames.includes(p.name) && p.range)) return { inline: true, inherited: true };
    hit = pick(inh.matchedCSSRules || []);
    if (hit) return { ...hit, inherited: true };
  }
  return null;
}

export async function scanSite(root, pages, { shots = null, viewport = { width: 1280, height: 900 } } = {}) {
  root = path.resolve(root);
  const annotated = {};
  for (const p of pages) annotated[p] = annotate(fs.readFileSync(path.join(root, p), 'utf8'), p);
  const srv = await serve(root, annotated);
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const pg of pages) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
      const sheets = {};
      cdp.on('CSS.styleSheetAdded', e => { sheets[e.header.styleSheetId] = e.header.sourceURL; });
      await page.goto(base + pg, { waitUntil: 'load', timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(800);
      await cdp.send('CSS.enable');
      await page.addScriptTag({ content: AXE });
      const r = await page.evaluate(async (tags) => {
        const res = await axe.run(document, { runOnly: { type: 'tag', values: tags } });
        const ctx = (el) => {
          if (!el) return {};
          const clean = t => t.trim().replace(/\s+/g, ' ');
          const inHeader = !!el.closest('header,.header,nav');
          const cardH = (() => { let a = el; for (let i = 0; i < 4 && a.parentElement; i++) { a = a.parentElement; const h = a.querySelectorAll('h1,h2,h3,h4,h5,h6'); if (h.length === 1) return h[0]; if (h.length > 1) return null; } return null; })();
          const card = cardH ? clean(cardH.textContent) : null;
          const cardLevel = cardH ? cardH.tagName.toLowerCase() : null;
          const h1Near = (() => { if (inHeader) return null; let a = el; for (let i = 0; i < 4 && a.parentElement && a.parentElement !== document.body; i++) { a = a.parentElement; const h = [...a.querySelectorAll('h1')].filter(x => !x.closest('header,.header')); if (h.length === 1) return clean(h[0].textContent); if (h.length > 1) return null; } return null; })();
          const linkTitle = (() => { const a0 = el.closest('a[href]'); if (!a0) return null; let a = a0; for (let i = 0; i < 4 && a.parentElement; i++) { a = a.parentElement; const o = [...a.querySelectorAll('a[href]')].find(x => x !== a0 && x.getAttribute('href') === a0.getAttribute('href') && clean(x.textContent)); if (o) return clean(o.textContent); } return null; })();
          const rowLabel = (() => { const li = el.closest('li,tr'); if (!li) return null; const t = [...li.querySelectorAll('*')].filter(x => !x.contains(el) && !el.contains(x) && x.children.length === 0 || x.querySelector('i')).map(x => clean(x.textContent)).filter(Boolean)[0]; return t || null; })();
          const cellTitle = (() => { const td = el.closest('td,li'); if (!td) return null; const p = td.querySelector('p,h4,h5,strong'); return p ? clean(p.textContent) : null; })();
          const colHeader = (() => { const td = el.closest('td'); if (!td) return null; const tbl = td.closest('table'); const th = tbl && tbl.querySelectorAll('tr th')[td.cellIndex]; return th ? clean(th.textContent) : null; })();
          const options = el.tagName === 'SELECT' ? [...el.options].map(o => clean(o.textContent)) : null;
          const btnNear = el.parentElement ? [...el.parentElement.querySelectorAll('a.btn,button')].map(b => clean(b.textContent)).filter(Boolean) : [];
          const imgIndex = el.tagName === 'IMG' && el.parentElement ? [...el.closest('div,section').querySelectorAll('img')].indexOf(el) : -1;
          const icons = [...el.querySelectorAll('i[class*="fa-"],svg,img')].map(i => i.tagName === 'IMG' ? 'img:' + (i.getAttribute('src') || '') : (i.getAttribute('class') || 'svg'));
          return { tag: el.tagName.toLowerCase(), src: el.getAttribute('src'), href: el.getAttribute('href'), cls: el.getAttribute('class'), cardTitle: card, icons, text: el.textContent.trim().slice(0, 80), insideLink: !!el.closest('a[href]'), title: document.title, loc: el.getAttribute('data-a11y-src'), type: el.getAttribute('type'), placeholder: el.getAttribute('placeholder'), id: el.id, role: el.getAttribute('role'), inHeader, cardLevel, cellTitle, linkTitle, rowLabel, valueNow: el.getAttribute('aria-valuenow'), rowIcons: (el.closest('li,tr') ? [...el.closest('li,tr').querySelectorAll('i[class]')].map(i => i.className) : []), h1Near, colHeader, options, btnNear, content: el.getAttribute('content'), name: el.getAttribute('name') };
        };
        return res.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, tags: v.tags, helpUrl: v.helpUrl, nodes: v.nodes.map(n => {
          const sel = n.target[n.target.length - 1];
          const el = typeof sel === 'string' ? document.querySelector(sel) : null;
          const data = (n.any.concat(n.all, n.none).find(c => c.data && typeof c.data === 'object') || {}).data || null;
          return { target: n.target, html: n.html.replace(/ data-a11y-src="[^"]*"/g, ''), data, ...ctx(el) };
        }) }));
      }, TAGS);
      for (const v of r) for (const n of v.nodes) {
        if (v.id === 'color-contrast' && typeof n.target[n.target.length - 1] === 'string') {
          const cs = await contrastSource(cdp, n.target[n.target.length - 1], sheets).catch(e => ({ error: e.message }));
          if (cs && cs.sheet) cs.file = cs.sheet.startsWith(base) ? decodeURIComponent(cs.sheet.slice(base.length)) : null;
          n.cssSource = cs;
          const marked = await page.evaluate((sel) => {
            let el = document.querySelector(sel);
            while (el) { const c = getComputedStyle(el).backgroundColor; if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) break; el = el.parentElement; }
            if (!el) return false; el.setAttribute('data-a11y-bg', '1'); return true;
          }, n.target[n.target.length - 1]);
          if (marked) {
            const bs = await contrastSource(cdp, '[data-a11y-bg]', sheets, ['background', 'background-color'], false).catch(e => ({ error: e.message }));
            if (bs && bs.sheet) bs.file = bs.sheet.startsWith(base) ? decodeURIComponent(bs.sheet.slice(base.length)) : null;
            n.bgSource = bs;
            await page.evaluate(() => document.querySelector('[data-a11y-bg]').removeAttribute('data-a11y-bg'));
          }
        }
      }
      if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, pg.replace(/\.html$/, '.png')), fullPage: true }); }
      results.push({ page: pg, violations: r });
      await page.close();
    }
  } finally { await browser.close(); srv.close(); }
  return results;
}

export function summarize(results) {
  const by = {}; let total = 0;
  for (const p of results) for (const v of p.violations) { by[v.id] = (by[v.id] || 0) + v.nodes.length; total += v.nodes.length; }
  return { total, by };
}

if (process.argv[1] && process.argv[1].endsWith('scan.mjs')) {
  const [root, ...pages] = process.argv.slice(2);
  const res = await scanSite(root, pages);
  console.log(JSON.stringify(summarize(res)));
  fs.writeFileSync('/tmp/scan.json', JSON.stringify(res, null, 1));
}
