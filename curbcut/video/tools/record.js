#!/usr/bin/env node
// Usage: node record.js steps.json out.mp4
// steps.json: { "url": "https://...", "steps": [ {"goto": "url"}, {"click": "selector"}, {"type": ["selector", "text"]},
//   {"hover": "selector"}, {"scroll": 600} | {"scroll": "selector"}, {"wait": 1500} ] }
// Pages lay out as a 405x720 CSS-px phone (meta viewport forced) and record sharp at 1080x1920.
// Leading blank frames before the first page load are trimmed off.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

async function main() {
  const [specPath, outPath] = process.argv.slice(2);
  if (!specPath || !outPath) { console.error('usage: node record.js steps.json out.mp4'); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const steps = spec.steps || [];
  if (spec.url) steps.unshift({ goto: spec.url });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir, size: { width: 1080, height: 1920 } },
  });
  await context.addInitScript(() => {
    const W = 'width=405, initial-scale=2.6667, minimum-scale=2.6667, maximum-scale=2.6667, user-scalable=no';
    const fix = () => {
      let m = document.querySelector('meta[name=viewport]');
      if (!m) {
        if (!document.head) return;
        m = document.createElement('meta');
        m.name = 'viewport';
        document.head.prepend(m);
      }
      if (m.content !== W) m.content = W;
    };
    new MutationObserver(fix).observe(document, { childList: true, subtree: true, attributes: true });
  });
  const page = await context.newPage();
  const t0 = Date.now();
  let startOffset = null;
  for (const s of steps) {
    if (s.goto) {
      await page.goto(s.goto, { waitUntil: 'networkidle' });
      if (startOffset === null) startOffset = (Date.now() - t0) / 1000;
    } else if (s.click) {
      await page.locator(s.click).first().scrollIntoViewIfNeeded();
      await page.locator(s.click).first().click();
    } else if (s.type) {
      await page.locator(s.type[0]).first().pressSequentially(s.type[1], { delay: 60 });
    } else if (s.hover) {
      await page.locator(s.hover).first().hover();
    } else if (s.scroll !== undefined) {
      if (typeof s.scroll === 'number') {
        await page.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), s.scroll);
      } else {
        await page.locator(s.scroll).first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      }
      await page.waitForTimeout(s.settle ?? 800);
    } else if (s.wait !== undefined) {
      await page.waitForTimeout(s.wait);
    } else {
      throw new Error('unknown step: ' + JSON.stringify(s));
    }
  }
  const video = page.video();
  await context.close();
  await browser.close();
  const raw = await video.path();
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(startOffset ?? 0), '-i', raw,
    '-vf', 'scale=1080:1920,fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-an', outPath]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(outPath);
}

main().catch((e) => { console.error(e); process.exit(1); });
