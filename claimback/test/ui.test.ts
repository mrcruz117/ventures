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
const LOCAL_DIR = path.join(TMP, 'local');
const LIVE_DIR = path.join(TMP, 'live');
const SERVER_BIN = path.join(TMP, 'claimback-server');
let browser: Browser | undefined;

async function build(out: string, api: string): Promise<string> {
  await execFileAsync(process.execPath, [path.join(ROOT, 'build.ts')], { env: { ...process.env, CLAIMBACK_OUT: out, CLAIMBACK_API: api } });
  return path.join(out, 'index.html');
}

async function phone(scheme: 'light' | 'dark' = 'light'): Promise<{ page: Page; errors: string[] }> {
  assert.ok(browser);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await page.clock.install();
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

async function waitForScanResult(page: Page): Promise<void> {
  const budgetMs = 3000;
  const deadline = performance.now() + budgetMs;
  const run = page.clock.runFor(2000);
  run.catch(() => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`scan exceeded 5000ms total budget (2000ms clock advance + ${budgetMs}ms wall time)`)), budgetMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
  const remaining = deadline - performance.now();
  assert.ok(remaining > 0, `scan exceeded 5000ms total budget (2000ms clock advance + ${Math.round(budgetMs - remaining)}ms wall time)`);
  await page.waitForSelector('#v-res.on', { timeout: remaining });
}

describe('claimback UI', { concurrency: true }, () => {
  before(async () => {
    const [browserRes, localRes, liveRes, goRes] = await Promise.allSettled([
      launchChromium(),
      build(LOCAL_DIR, ''),
      build(LIVE_DIR, 'self'),
      execFileAsync('go', ['build', '-o', SERVER_BIN, '.'], { cwd: path.join(ROOT, 'server') }),
    ]);
    if (browserRes.status === 'fulfilled') browser = browserRes.value;
    for (const res of [localRes, liveRes, goRes, browserRes]) {
      if (res.status === 'rejected') {
        await browser?.close();
        browser = undefined;
        throw res.reason;
      }
    }
  });
  after(async () => {
    try {
      await browser?.close();
    } finally {
      fs.rmSync(TMP, { recursive: true, force: true });
    }
  });

  test('a seller adds their own report files and works through the claims', async () => {
    const dir = path.join(TMP, 'reports');
    fs.mkdirSync(dir, { recursive: true });
    const today = localToday();
    const reports = sampleReports(today);
    for (const r of reports) fs.writeFileSync(path.join(dir, r.name), r.text);
    fs.writeFileSync(path.join(dir, 'notes.csv'), 'name,email\nA,b');
    const expected = scanFiles(reports, today).scan;
    const staticSrv = await serveDir(LOCAL_DIR);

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
          await waitForScanResult(page);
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
    await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
    let srv: ChildProcess | undefined;
    try {
      const fakePort = (fake.address() as AddressInfo).port;
      let port = 18000 + Math.floor(Math.random() * 1000);
      while (port === fakePort) port = 18000 + Math.floor(Math.random() * 1000);
      srv = spawn(SERVER_BIN, [], {
        env: { ...process.env, PORT: String(port), STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_1', TOKEN_SECRET: 't', STRIPE_API_BASE: `http://127.0.0.1:${fakePort}`, PUBLIC_URL: `http://127.0.0.1:${port}`, STATIC_DIR: LIVE_DIR, DATA_DIR: path.join(TMP, 'data') },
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
        await waitForScanResult(page);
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
