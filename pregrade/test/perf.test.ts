import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

const ROOT = path.join(import.meta.dirname, '..');
const LIMIT_MS = 500;
const PHONE_CPU_SLOWDOWN = 4;

test('measures each photo in under 500 ms on a mid-range phone CPU profile', { timeout: 600_000 }, async () => {
  execFileSync(process.execPath, [path.join(ROOT, 'build.ts')], { stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8'));
    const n = await page.evaluate(() => (window as unknown as { pregradeBench: { prepare(n: number): Promise<number> } }).pregradeBench.prepare(1000));
    assert.ok(n >= 60);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: PHONE_CPU_SLOWDOWN });
    const ms = await page.evaluate(() => (window as unknown as { pregradeBench: { run(): number[] } }).pregradeBench.run());
    const sorted = [...ms].sort((a, b) => a - b);
    const max = sorted[sorted.length - 1] ?? Infinity;
    console.log(JSON.stringify({ event: 'pregrade.perf', photos: ms.length, cpuSlowdown: PHONE_CPU_SLOWDOWN, medianMs: Math.round(sorted[sorted.length >> 1] ?? 0), maxMs: Math.round(max) }));
    assert.ok(max < LIMIT_MS, `slowest photo took ${Math.round(max)} ms`);
  } finally {
    await browser.close();
  }
});
