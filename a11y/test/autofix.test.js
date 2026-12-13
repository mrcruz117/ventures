import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { audit } from '../src/audit.js';
import { autofix } from '../src/autofix.js';

const here = dirname(fileURLToPath(import.meta.url));
const ledgerly = join(here, '..', 'demo', 'ledgerly');
const serve = (dir) => new Promise((ok) => {
  const s = createServer(async (req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html'; try { res.writeHead(200, { 'content-type': p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(await readFile(join(dir, p))); } catch { res.writeHead(404).end(); } });
  s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => { s.closeAllConnections(); s.close(); } }));
});
const failing = (r) => r.criteria.filter((c) => /Does Not|Partially/.test(c.status)).map((c) => c.id);
let beforeRes, afterRes, fixed, result;

before(async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'autofix-'));
  let s = await serve(ledgerly);
  beforeRes = await audit(s.url, { maxPages: 5, outDir: join(tmp, 'before'), shots: false });
  s.close();
  fixed = join(tmp, 'site');
  result = autofix(beforeRes, ledgerly, fixed);
  s = await serve(fixed);
  afterRes = await audit(s.url, { maxPages: 5, outDir: join(tmp, 'after'), shots: false });
  s.close();
});

test('auto-fix removes the mechanical failures', () => {
  const now = failing(afterRes);
  for (const id of ['3.1.1', '2.4.7', '2.1.1', '3.3.2', '1.3.5', '4.1.3', '2.4.3', '1.4.11']) assert.ok(!now.includes(id), `${id} still failing`);
  assert.ok(now.length < failing(beforeRes).length - 4, `${failing(beforeRes)} -> ${now}`);
});

test('auto-fix keeps every page loading and links working', () => {
  assert.equal(afterRes.pages.length, beforeRes.pages.length);
  const html = readFileSync(join(fixed, 'index.html'), 'utf8');
  assert.match(html, /<a href="invoices.html"[^>]*class="nav-item tabstop-link"[^>]*>Invoices<\/a>/);
  assert.equal((html.match(/<div/g) || []).length, (html.match(/<\/div>/g) || []).length, 'balanced divs');
  assert.match(html, /<html lang="en">/);
  assert.ok(!/maximum-scale/.test(html));
});

test('auto-fix leaves what it cannot fix safely for the agent', () => {
  assert.ok(result.left.some((f) => f.c === '1.4.10'));
  assert.ok(readdirSync(fixed).includes('style.css'));
});

test('auto-fix makes the popup a real dialog that takes focus', () => {
  const html = readFileSync(join(fixed, 'index.html'), 'utf8');
  assert.match(html, /id="new-invoice"[^>]*role="dialog"/);
  assert.match(html, /aria-labelledby="new-invoice-title"/);
  assert.match(html, /<h3 id="new-invoice-title">New invoice<\/h3>/);
  assert.match(html, /<script src="tabstop-dialogs.js"><\/script>\n<\/body>/);
  assert.ok(readdirSync(fixed).includes('tabstop-dialogs.js'));
  assert.match(readFileSync(join(fixed, 'style.css'), 'utf8'), /\.tabstop-field\{border-color:#[0-9a-f]{6}!important\}/);
});

test('auto-fix names icon-only buttons it recognises', () => {
  const html = readFileSync(join(fixed, 'index.html'), 'utf8');
  assert.match(html, /<button class="icon" aria-label="Help"><svg[^>]*aria-hidden="true"/);
  assert.match(html, /<button class="icon" aria-label="Notifications">/);
});

test('auto-fix connects a stray label to its field', () => {
  const html = readFileSync(join(fixed, 'settings.html'), 'utf8');
  assert.match(html, /<label style="font-weight:600" for="f-business-name">Business name<\/label><input value="Jordan Design Co\."[^>]*id="f-business-name"/);
});

test('contrast fallback selectors stay anchored and safe', async () => {
  const { targetSelector } = await import('../src/autofix.js');
  assert.equal(targetSelector('.menu-heading:nth-child(1)'), '.menu-heading');
  assert.equal(targetSelector('#nav .link:nth-child(2) > a[href="#"]'), '#nav .link > a');
  assert.equal(targetSelector('div > div:nth-of-type(1) > select'), null);
  assert.equal(targetSelector('.a, .b'), null);
});
