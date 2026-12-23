import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { promisify } from 'node:util';
import type { Browser, Page } from 'playwright';
import { launchChromium, serveDir, stubExternalAssets } from '../../shared/browser.ts';
import { JSPDF_CDN } from '../../shared/jspdf-cdn.ts';

const execFileAsync = promisify(execFile);
const ROOT = path.join(import.meta.dirname, '..');
const JSPDF = path.join(ROOT, '../node_modules/jspdf/dist/jspdf.umd.min.js');
let browser: Browser | undefined;
let staticSrv: { url: string; close(): Promise<void> } | undefined;

async function toDone(mobile: boolean): Promise<{ page: Page; errors: string[] }> {
  assert.ok(browser);
  assert.ok(staticSrv);
  const ctx = await browser.newContext({ viewport: { width: mobile ? 390 : 1280, height: 844 }, isMobile: mobile, hasTouch: mobile, acceptDownloads: true });
  try {
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await stubExternalAssets(page);
    await page.route(JSPDF_CDN, (r) => r.fulfill({ path: JSPDF, contentType: 'text/javascript' }));
    await page.goto(staticSrv.url + '/index.html');
    await page.click('[data-go=sample]');
    await page.click('[data-go=begin]');
    const tap = (t: string) => page.click(`button.opt:has-text("${t}")`);
    const amt = async (v: string) => { await page.fill('#amt', v); await page.click('#amtGo'); };
    await tap('Yes, I bought them'); await amt('31900'); await tap('Yes, more than a year');
    await tap('Friends or roommates');
    await tap('Yes, I bought them'); await amt('7120'); await tap('No, a year or less');
    await tap('Yes, I had costs'); await amt('600');
    await tap('No, I missed it');
    await page.waitForSelector('#pdfBtn');
    await page.fill('#name', 'Jordan Reyes');
    return { page, errors };
  } catch (err) {
    await ctx.close();
    throw err;
  }
}

function assertPdf(bytes: Buffer): void {
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  const pages = (bytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  assert.ok(pages >= 3, `expected at least 3 pages, got ${pages}`);
}

describe('basis UI', { concurrency: true }, () => {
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
  });
  after(async () => {
    try {
      await browser?.close();
    } finally {
      await staticSrv?.close();
    }
  });

  for (const mobile of [true, false]) {
    test(`reply PDF downloads in a plain ${mobile ? 'phone' : 'desktop'} browser`, async () => {
      const { page, errors } = await toDone(mobile);
      try {
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#pdfBtn')]);
        assert.equal(dl.suggestedFilename(), 'IRS-reply-2024-Jordan-Reyes.pdf');
        const file = await dl.path();
        assertPdf(fs.readFileSync(file));
        await page.waitForFunction(() => document.getElementById('pdfSt')?.textContent?.startsWith('Downloaded'));
        assert.deepEqual(errors, []);
      } finally {
        await page.context().close();
      }
    });
  }

  test('reply PDF goes through the Claude downloads capability when present', async () => {
    const { page } = await toDone(true);
    try {
      await page.evaluate(() => {
        const w = window as unknown as { __saved: { filename: string; size: number } | null; claude: unknown };
        w.__saved = null;
        w.claude = { use: async (n: string) => n === 'downloads' ? { save: async ({ filename, data }: { filename: string; data: Blob }) => { w.__saved = { filename, size: data.size }; return { status: 'saved' }; } } : null };
      });
      let downloaded = false;
      page.on('download', () => { downloaded = true; });
      await page.click('#pdfBtn');
      await page.waitForFunction(() => document.getElementById('pdfSt')?.textContent?.startsWith('Saved'), null, { timeout: 20000 });
      const saved = await page.evaluate(() => (window as unknown as { __saved: { filename: string; size: number } | null }).__saved);
      assert.equal(saved?.filename, 'IRS-reply-2024-Jordan-Reyes.pdf');
      assert.ok((saved?.size ?? 0) > 5000);
      assert.equal(downloaded, false);
    } finally {
      await page.context().close();
    }
  });
});
