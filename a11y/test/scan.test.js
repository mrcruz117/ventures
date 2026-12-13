import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

process.env.SCAN_DATA = mkdtempSync(join(tmpdir(), 'scan-'));
process.env.ALLOW_PRIVATE = '1';
const { handler, privateAddress } = await import('../server/scan.mjs');
const fixtures = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'bad');
let site, app, fx, base;

before(async () => {
  site = createServer(async (req, res) => { try { res.writeHead(200, { 'content-type': 'text/html' }).end(await readFile(join(fixtures, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')))); } catch { res.writeHead(404).end(); } });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  fx = `http://127.0.0.1:${site.address().port}/`;
  app = createServer(handler);
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.address().port}`;
});
after(() => { site.closeAllConnections(); app.closeAllConnections(); site.close(); app.close(); });

test('private and loopback addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(privateAddress(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1']) assert.ok(!privateAddress(ip), ip);
});

test('serves the landing page', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Scan free/);
});

test('rejects non-web addresses', async () => {
  const r = await fetch(base + '/api/scan', { method: 'POST', body: JSON.stringify({ url: 'file:///etc/passwd' }) });
  assert.equal(r.status, 400);
});

test('a scan returns the top problems with screenshots', async () => {
  const r = await fetch(base + '/api/scan', { method: 'POST', body: JSON.stringify({ url: fx }) });
  assert.equal(r.status, 202);
  const { id } = await r.json();
  let j;
  for (let i = 0; i < 120; i++) { j = await (await fetch(`${base}/api/scan/${id}`)).json(); if (j.status === 'done' || j.status === 'error') break; await new Promise((ok) => setTimeout(ok, 1000)); }
  assert.equal(j.status, 'done', j.error);
  assert.ok(j.result.failing > 3);
  assert.equal(j.result.issues.length, 5);
  const shot = j.result.issues.flatMap((i) => i.shots)[0];
  assert.ok(shot, 'has a screenshot');
  assert.equal((await fetch(base + shot)).headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${base}/scans/${id}/../../package.json`)).status, 404);
});
