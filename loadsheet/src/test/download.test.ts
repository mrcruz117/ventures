import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { promisify } from 'node:util';
import type { Browser, Page } from 'playwright';
import { launchChromium, serveDir, stubExternalAssets } from '../../../shared/browser.ts';

const execFileAsync = promisify(execFile);
const ROOT = path.join(import.meta.dirname, '..', '..');
let browser: Browser | undefined;
let staticSrv: { url: string; close(): Promise<void> } | undefined;
let pageUrl: string;

async function phone(): Promise<{ page: Page; errors: string[] }> {
  assert.ok(browser);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  await page.clock.install();
  await stubExternalAssets(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { page, errors };
}

async function tap(page: Page, text: string): Promise<void> {
  await page.locator('.tile', { hasText: text }).first().click();
  await page.clock.runFor(200);
}

async function homeownerToPermitSheet(page: Page): Promise<void> {
  await page.goto(pageUrl);
  await tap(page, "I'm the homeowner");
  await tap(page, 'EV charger');
  await tap(page, '32 A');
  await tap(page, '200');
  await tap(page, '1,500–2,000');
  await page.locator('#go', { hasText: 'See result' }).click();
  await page.click('#topro');
  await page.click('#pdf');
  await page.fill('#j_address', '1418 Alder St.');
}

describe('loadsheet PDF download', { concurrency: true }, () => {
  before(async () => {
    const [buildRes, browserRes] = await Promise.allSettled([
      execFileAsync(process.execPath, [path.join(ROOT, 'build.ts')]),
      launchChromium(),
    ]);
    if (browserRes.status === 'fulfilled') browser = browserRes.value;
    if (buildRes.status === 'rejected') {
      await browser?.close();
      browser = undefined;
      throw buildRes.reason;
    }
    if (browserRes.status === 'rejected') throw browserRes.reason;
    try {
      staticSrv = await serveDir(path.join(ROOT, 'dist'));
    } catch (err) {
      await browser?.close();
      browser = undefined;
      throw err;
    }
    pageUrl = staticSrv.url + '/index.html';
  });
  after(async () => {
    try {
      await browser?.close();
    } finally {
      await staticSrv?.close();
    }
  });

  test('Make PDF downloads a real PDF in an ordinary browser', async () => {
    const { page, errors } = await phone();
    try {
      await homeownerToPermitSheet(page);
      const amps = (await page.textContent('.big'))?.match(/[\d.]+/)?.[0];
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.click('#mkpdf')]);
      assert.equal(dl.suggestedFilename(), 'load-calc-1418-alder-st.pdf');
      const file = await dl.path();
      const bytes = fs.readFileSync(file);
      assert.equal(bytes.subarray(0, 5).toString('latin1'), '%PDF-');
      const text = bytes.toString('latin1');
      assert.match(text, /\/Type \/Page\b/);
      assert.ok(amps && text.includes(`${amps} A`), `PDF shows the calculated ${amps} A`);
      assert.ok(text.includes('1418 Alder St.'), 'PDF carries the site address');
      assert.equal(await page.textContent('#jobmsg'), 'PDF downloaded.');
      assert.deepEqual(errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('inside the Claude viewer the PDF goes through the downloads capability', async () => {
    const { page, errors } = await phone();
    try {
      await page.addInitScript(() => {
        const saved: { filename: string; type: string; size: number }[] = [];
        Object.assign(window, { __saved: saved, claude: { use: async () => ({ save: async (f: { filename: string; data: Blob }) => { saved.push({ filename: f.filename, type: f.data.type, size: f.data.size }); return { status: 'saved' }; } }) } });
      });
      let browserDownloads = 0;
      page.on('download', () => { browserDownloads++; });
      await homeownerToPermitSheet(page);
      await page.click('#mkpdf');
      await page.waitForFunction(() => document.getElementById('jobmsg')?.textContent === 'PDF saved.');
      const saved = await page.evaluate(() => (window as unknown as { __saved: { filename: string; type: string; size: number }[] }).__saved);
      assert.equal(saved.length, 1);
      assert.equal(saved[0]?.filename, 'load-calc-1418-alder-st.pdf');
      assert.ok((saved[0]?.size ?? 0) > 2000);
      assert.equal(browserDownloads, 0);
      assert.deepEqual(errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('a viewer without the downloads capability says so instead of claiming a download', async () => {
    const { page } = await phone();
    try {
      await page.addInitScript(() => { Object.assign(window, { claude: { use: async () => { throw new Error('unavailable'); } } }); });
      await homeownerToPermitSheet(page);
      await page.click('#mkpdf');
      await page.waitForFunction(() => /isn't available in this view/.test(document.getElementById('jobmsg')?.textContent ?? ''));
    } finally {
      await page.context().close();
    }
  });
});
