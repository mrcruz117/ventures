import assert from 'node:assert/strict';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { promisify } from 'node:util';
import type { Browser, Page } from 'playwright';
import { launchChromium, serveDir, stubExternalAssets } from '../../shared/browser.ts';
import { localToday, sampleReports, scanFiles, money } from '../src/engine/index.ts';

const execFileAsync = promisify(execFile);
const ROOT = path.join(import.meta.dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'claimback-ui-'));
let browser: Browser | undefined;

async function build(out: string, api: string): Promise<string> {
  await execFileAsync(process.execPath, [path.join(ROOT, 'build.ts')], { env: { ...process.env, CLAIMBACK_OUT: out, CLAIMBACK_API: api } });
  return path.join(out, 'index.html');
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as AddressInfo).port;
      srv.close(() => resolve(port));
    });
  });
}

async function phone(scheme: 'light' | 'dark' = 'light'): Promise<{ page: Page; errors: string[] }> {
  assert.ok(browser);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await stubExternalAssets(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  return { page, errors };
}

async function noSideScroll(page: Page): Promise<void> {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(w <= 390, `page is ${w}px wide`);
}

describe('claimback UI', { concurrency: true }, () => {
  before(async () => { browser = await launchChromium(); });
  after(async () => {
    try {
      await browser?.close();
    } finally {
      fs.rmSync(TMP, { recursive: true, force: true });
    }
  });

  test('a seller adds their own report files and works through the claims', async () => {
    const localDir = path.join(TMP, 'local');
    await build(localDir, '');
    const dir = path.join(TMP, 'reports');
    fs.mkdirSync(dir, { recursive: true });
    const today = localToday();
    const reports = sampleReports(today);
    for (const r of reports) fs.writeFileSync(path.join(dir, r.name), r.text);
    fs.writeFileSync(path.join(dir, 'notes.csv'), 'name,email\nA,b');
    const expected = scanFiles(reports, today).scan;
    const staticSrv = await serveDir(localDir);

    try {
      await Promise.all((['light', 'dark'] as const).map(async (scheme) => {
        const { page, errors } = await phone(scheme);
        try {
          await page.goto(staticSrv.url + '/index.html');
          assert.match((await page.textContent('#hero-total')) ?? '', /^\$[\d,]+\.\d\d$/);
          await page.click('#go-files');
          assert.equal(await page.isDisabled('#run'), true);
          await page.setInputFiles('#file', [...reports.map((r) => path.join(dir, r.name)), path.join(dir, 'notes.csv')]);
          await page.waitForSelector('.rep.got >> nth=5');
          assert.match((await page.textContent('#err')) ?? '', /notes\.csv/);
          await page.click('#run');
          await page.waitForSelector('#v-res.on', { timeout: 5000 });
          assert.equal(await page.textContent('#res-total'), money(expected.totals.open));
          assert.equal(await page.locator('#list .claim').count(), 6);
          await page.click('#more');
          assert.equal(await page.locator('#list .claim').count(), expected.open.length);
          await page.click('#mline');
          assert.equal(await page.locator('#gone .claim').count(), expected.expired.length);
          await noSideScroll(page);

          await page.locator('#list .claim').first().click();
          assert.ok(await page.isVisible('#copy'));
          assert.match((await page.textContent('.letter .lt')) ?? '', /^Hello,/);
          await page.click('#filed');
          assert.equal((await page.textContent('#filed'))?.trim(), 'Filed ✓');
          await page.click('#close');

          await page.locator('#list .claim').nth(1).click();
          assert.ok(await page.isVisible('#unlock2'));
          await page.click('#unlock2');
          assert.ok(await page.isVisible('#copy'));
          await page.click('#close');
          assert.equal(await page.isHidden('#upsell'), true);
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      }));
    } finally {
      await staticSrv.close();
    }
  });

  test('checkout round trip: pay, come back, letters unlocked and the scan restored', async () => {
    const dist = path.join(TMP, 'live');
    const bin = path.join(TMP, 'claimback-server');
    const fake = http.createServer((req, res) => {
      const u = new URL(req.url ?? '/', 'http://x');
      let body = '';
      req.on('data', (c: Buffer) => { body += c.toString(); });
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'POST' && u.pathname === '/v1/checkout/sessions') {
          const success = new URLSearchParams(body).get('success_url') ?? '';
          const port = (fake.address() as AddressInfo).port;
          res.end(JSON.stringify({ id: 'cs_test_9', url: `http://127.0.0.1:${port}/pay?next=${encodeURIComponent(success.replace('{CHECKOUT_SESSION_ID}', 'cs_test_9'))}` }));
        } else if (u.pathname === '/pay') {
          res.writeHead(302, { Location: u.searchParams.get('next') ?? '/' }).end();
        } else if (u.pathname === '/v1/checkout/sessions/cs_test_9') {
          res.end(JSON.stringify({ id: 'cs_test_9', status: 'complete', payment_status: 'paid', customer: 'cus_9', customer_details: { email: 's@x.test' }, subscription: { id: 'sub_9', customer: 'cus_9', status: 'active' } }));
        } else {
          res.statusCode = 404;
          res.end('{"error":{"message":"no route"}}');
        }
      });
    });
    const [, , port] = await Promise.all([
      build(dist, 'self'),
      execFileAsync('go', ['build', '-o', bin, '.'], { cwd: path.join(ROOT, 'server') }),
      freePort(),
    ]);
    await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
    let srv: ChildProcess | undefined;
    try {
      const fakePort = (fake.address() as AddressInfo).port;
      srv = spawn(bin, [], {
        env: { ...process.env, PORT: String(port), STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_1', TOKEN_SECRET: 't', STRIPE_API_BASE: `http://127.0.0.1:${fakePort}`, PUBLIC_URL: `http://127.0.0.1:${port}`, STATIC_DIR: dist, DATA_DIR: path.join(TMP, 'data') },
        stdio: 'ignore',
      });
      for (let i = 0; i < 200; i++) {
        try { const r = await fetch(`http://127.0.0.1:${port}/api/health`); if (r.ok) break; } catch {}
        await new Promise((r) => setTimeout(r, 25));
      }
      const { page, errors } = await phone();
      try {
        await page.goto(`http://127.0.0.1:${port}/`);
        await page.click('#go-sample');
        await page.waitForSelector('#v-res.on', { timeout: 5000 });
        const total = await page.textContent('#res-total');
        await page.locator('#list .claim').nth(1).click();
        await page.evaluate(() => document.documentElement.setAttribute('data-before', '1'));
        await page.click('#unlock2');
        await page.waitForFunction(() => !document.documentElement.hasAttribute('data-before') && location.search === '' && document.querySelector('#v-res.on') !== null, undefined, { timeout: 8000 });
        assert.equal(await page.textContent('#res-total'), total);
        assert.equal(await page.isHidden('#upsell'), true);
        assert.equal(await page.isVisible('#manage'), true);
        await page.locator('#list .claim').nth(1).click();
        assert.ok(await page.isVisible('#copy'));
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    } finally {
      srv?.kill();
      fake.close();
    }
  });
});
