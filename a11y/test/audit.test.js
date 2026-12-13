import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { audit } from '../src/audit.js';

const root = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
let server, base, bad, good;

before(async () => {
  server = createServer(async (req, res) => {
    try {
      const body = await readFile(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
      res.writeHead(200, { 'content-type': 'text/html' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const out = mkdtempSync(join(tmpdir(), 'a11y-'));
  [bad, good] = await Promise.all([
    audit(`${base}/bad/index.html`, { outDir: join(out, 'bad'), shots: false }),
    audit(`${base}/good/index.html`, { outDir: join(out, 'good'), shots: false }),
  ]);
});
after(() => server.close());

const status = (r, id) => r.criteria.find((c) => c.id === id).status;
const failing = (r, id) => ['Does Not Support', 'Partially Supports'].includes(status(r, id));

const planted = {
  '1.1.1': 'image with no alt text',
  '1.3.5': 'email field without autocomplete',
  '1.4.3': 'light grey text on white',
  '1.4.10': '900px fixed-width block at 320px',
  '1.4.12': 'fixed-height box clips text when spacing grows',
  '2.1.1': 'div with onclick that keyboard users cannot reach',
  '2.1.2': 'script that traps Tab between two buttons',
  '2.4.1': 'no skip link and no main landmark',
  '2.4.7': 'outline:none on links and buttons',
  '3.1.1': 'html element has no lang',
  '3.2.3': 'navigation links in a different order on page 2',
  '1.4.11': 'search box with a #eee border on white',
  '1.4.13': 'tooltip that Escape cannot close',
  '2.5.3': 'button showing "Cancel" named "Close dialog"',
};

for (const [id, bug] of Object.entries(planted)) {
  test(`catches ${id}: ${bug}`, () => assert.ok(failing(bad, id), `${id} was ${status(bad, id)}`));
  test(`does not flag ${id} on the fixed page`, () => assert.ok(!failing(good, id), `${id} was ${status(good, id)}`));
}

test('crawls both pages of each site', () => {
  assert.equal(bad.pages.length, 2);
  assert.equal(good.pages.length, 2);
});

test('the fixed page fails nothing at all', () => {
  const bads = good.criteria.filter((c) => failing(good, c.id)).map((c) => c.id);
  assert.deepEqual(bads, []);
});

test('every failure names where it is', () => {
  for (const f of bad.findings.filter((x) => x.outcome === 'fail')) assert.ok(f.where || f.detail || f.c === '3.1.1' || f.c === '3.2.3' || f.c === '2.4.1', JSON.stringify(f));
});

test('flags a mouse-drag widget for review and passes the page without one', () => {
  assert.equal(status(bad, '2.5.7'), 'Needs review');
  assert.ok(['Supports', 'No failures found'].includes(status(good, '2.5.7')), status(good, '2.5.7'));
});

test('a tooltip that closes on Escape passes', () => {
  assert.ok(good.findings.some((x) => x.c === '1.4.13' && x.outcome === 'pass'));
});

const said = (r, c, re) => r.findings.some((x) => x.c === c && x.outcome === 'fail' && re.test(x.what));
test('operates widgets: catches a disclosure with no aria-expanded', () => assert.ok(said(bad, '4.1.2', /Filters.*aria-expanded/)));
test('operates widgets: catches a dialog that leaves focus behind', () => assert.ok(said(bad, '2.4.3', /Invite.*leaves keyboard focus behind/)));
test('operates widgets: catches a dialog with no role', () => assert.ok(said(bad, '4.1.2', /Invite.*no dialog role/)));
test('operates widgets: catches focus dropped on close', () => assert.ok(said(bad, '2.4.3', /Closing the "Invite".*drops focus/)));
test('a native modal dialog and a proper disclosure pass', () => {
  assert.ok(good.findings.some((x) => x.c === '2.4.3' && x.outcome === 'pass' && /returns focus/.test(x.what)));
  assert.ok(good.findings.some((x) => x.c === '4.1.2' && x.outcome === 'pass' && /Filters/.test(x.what)));
});
