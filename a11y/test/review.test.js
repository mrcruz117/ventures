import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { audit } from '../src/audit.js';

const root = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'review');
let server, base;
const results = {};
const PAGES = ['trap', 'flash', 'shortcut', 'drag', 'reactroot', 'clip', 'customcheck', 'headings', 'media', 'form', 'divbtn', 'orient', 'carousel', 'nonmodal', 'leaky'];

before(async () => {
  server = createServer(async (req, res) => {
    try { res.writeHead(200, { 'content-type': 'text/html' }).end(await readFile(join(root, new URL(req.url, 'http://x').pathname))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const out = mkdtempSync(join(tmpdir(), 'a11y-review-'));
  const q = [...PAGES];
  await Promise.all([1, 2, 3].map(async () => { for (let p; (p = q.shift());) results[p] = await audit(`${base}/${p}.html`, { maxPages: 1, outDir: join(out, p), shots: false }); }));
});
after(() => server.close());

const st = (p, id) => results[p].criteria.find((c) => c.id === id).status;
const FAILING = ['Does Not Support', 'Partially Supports'];
const failing = (p, id) => assert.ok(FAILING.includes(st(p, id)), `${p} ${id} was ${st(p, id)}`);
const notFailing = (p, id) => assert.ok(!FAILING.includes(st(p, id)), `${p} ${id} was ${st(p, id)}`);
const notSupports = (p, id) => assert.ok(!['Supports', 'No failures found', 'Not Applicable'].includes(st(p, id)), `${p} ${id} was ${st(p, id)}`);
const isReview = (p, id) => assert.equal(st(p, id), 'Needs review', `${p} ${id}`);

test('a five-button tab trap fails 2.1.2', () => failing('trap', '2.1.2'));
test('a JavaScript flash every 80ms fails 2.3.1', () => failing('flash', '2.3.1'));
test('a page with global key handlers is never "Supports" for 2.1.4', () => notSupports('shortcut', '2.1.4'));
test('drag via pointerdown plus document pointermove needs review for 2.5.7', () => isReview('drag', '2.5.7'));
test('a React-style root listener does not trigger 2.5.1 or 2.5.7 review', () => { notSupports('drag', '2.5.7'); assert.notEqual(st('reactroot', '2.5.7'), 'Needs review'); assert.notEqual(st('reactroot', '2.5.1'), 'Needs review'); });
test('overflow-x:hidden clipping fails 1.4.10', () => failing('clip', '1.4.10'));
test('a transparent outline fails 2.4.7; a focus style on a sibling does not', () => {
  failing('customcheck', '2.4.7');
  const fails = results.customcheck.findings.filter((f) => f.c === '2.4.7' && f.outcome === 'fail');
  assert.ok(fails.every((f) => !/checkbox|input/.test(f.where || '') && !/receipts|reminders/i.test(f.what)), JSON.stringify(fails));
});
test('headings satisfy 2.4.1 without a skip link', () => notFailing('headings', '2.4.1'));
test('a YouTube embed is not failed for missing <track>', () => notFailing('media', '1.2.2'));
test('a static "Notification preferences" section is not an unannounced toast', () => notFailing('media', '4.1.3'));
test('a page with a form is not Not Applicable for error criteria', () => { for (const id of ['3.3.1', '3.3.4', '3.2.2']) notSupports('form', id); });
test('a focusable div with only a click handler fails 2.1.1', () => failing('divbtn', '2.1.1'));
test('a page rotated to landscape in portrait fails 1.3.4', () => failing('orient', '1.3.4'));
test('an auto-advancing text carousel needs review for 2.2.2', () => notSupports('carousel', '2.2.2'));
test('2.4.2 is never "Supports" from a title merely existing', () => assert.notEqual(st('headings', '2.4.2'), 'Supports'));
test('tabbing out of a non-modal dialog is not a 2.4.3 failure', () => {
  const fails = results.nonmodal.findings.filter((f) => f.rule === 'dialog-focus-escape');
  assert.equal(fails.length, 0, JSON.stringify(fails));
});
test('tabbing out of an open modal dialog fails 2.4.3', () => {
  assert.ok(results.leaky.findings.some((f) => f.rule === 'dialog-focus-escape'), JSON.stringify(results.leaky.findings.filter((f) => f.c === '2.4.3')));
});
