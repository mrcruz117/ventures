// Browser check: full owner + staff flow at desktop and 390px phone width.
// Run: npm run e2e   (screenshots go to $SHOT_DIR or ./screenshots)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createApp } from '../src/server.js';

// Playwright is preinstalled globally (NODE_PATH); require() finds it, ESM import does not.
const { chromium } = createRequire(import.meta.url)('playwright');

const SHOTS = process.env.SHOT_DIR || new URL('../screenshots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const app = createApp({});
await new Promise((r) => app.server.listen(0, r));
const base = `http://127.0.0.1:${app.server.address().port}`;
const browser = await chromium.launch();
const errors = [];

async function noHorizontalScroll(page, label) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw <= cw + 1, `${label}: horizontal scroll (${sw} > ${cw})`);
}

async function run(name, viewport, email) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_INTERNET_DISCONNECTED')) errors.push(`${name}: ${m.text()}`); });

  for (const p of ['/', '/free-logs', '/logs/cooling-log', '/guides/sanitizer-concentration']) {
    await page.goto(base + p);
    await noHorizontalScroll(page, `${name} ${p}`);
  }
  await page.goto(base + '/');
  await page.screenshot({ path: `${SHOTS}/${name}-landing.png`, fullPage: true });
  await page.goto(base + '/logs/cooling-log');
  await page.screenshot({ path: `${SHOTS}/${name}-cooling-log.png`, fullPage: true });

  // Owner signup
  await page.goto(base + '/signup');
  await page.fill('input[name=name]', 'Rosa Tacos');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', 'secret123');
  await page.check('input[name=agree]');
  await page.click('button[type=submit]');
  await page.waitForURL(/\/app$/);
  await noHorizontalScroll(page, `${name} dashboard`);
  await page.screenshot({ path: `${SHOTS}/${name}-dashboard.png`, fullPage: true });
  const kurl = await page.inputValue('#kurl');

  // Staff: cooler check out of range -> live verdict -> corrective action required
  await page.goto(kurl);
  await noHorizontalScroll(page, `${name} kitchen`);
  await page.screenshot({ path: `${SHOTS}/${name}-kitchen.png`, fullPage: true });
  await page.click('text=Cooler / freezer check');
  await page.fill('#temp', '46');
  await page.waitForSelector('#verdict.fail');
  assert.match(await page.textContent('#verdict'), /OUT OF RANGE/);
  assert.ok(await page.isVisible('#ca'), 'corrective action shown');
  await page.fill('input[name=initials]', 'mc');
  await page.screenshot({ path: `${SHOTS}/${name}-log-fail.png`, fullPage: true });
  if (viewport.width < 500) {
    const over = await page.evaluate(() => [...document.querySelectorAll('#logform *')].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length);
    assert.equal(over, 0, 'log form elements overflow the phone screen');
  }
  await page.click('button[type=submit]');
  // browser validation blocks submit: still on form
  assert.match(page.url(), /\/log\/equipment$/);
  await page.selectOption('#ca_select', { index: 1 });
  await page.click('button[type=submit]');
  await page.waitForURL(new RegExp(`${kurl.replace(/[/.]/g, '\\$&')}$`));
  assert.match(await page.textContent('.flash'), /out of range, action recorded/);

  // OK reading hides corrective action
  await page.click('text=Cooking temp');
  await page.fill('input[name=item]', 'Chicken thighs');
  await page.selectOption('select[name=category]', 'poultry');
  await page.fill('#temp', '171');
  await page.waitForSelector('#verdict.ok');
  assert.ok(!(await page.isVisible('#ca')));
  await page.click('button[type=submit]');
  await page.waitForSelector('.flash');

  // Cooling batch
  await page.click('text=Start cooling');
  await page.fill('input[name=item]', 'Chili');
  await page.fill('input[name=temp]', '140');
  await page.click('button[type=submit]');
  await page.waitForSelector('text=Stage 1: ≤ 70°F by');
  await noHorizontalScroll(page, `${name} cooling`);
  await page.screenshot({ path: `${SHOTS}/${name}-cooling.png`, fullPage: true });

  // Report
  await page.goto(base + '/app');
  await page.click('text=View report');
  await page.waitForSelector('h1:has-text("food safety records")');
  assert.match(await page.textContent('.summary'), /2 log entries · 1 out of range · 1 with corrective action recorded · 1 cooling batches/);
  await page.screenshot({ path: `${SHOTS}/${name}-report.png`, fullPage: true });
  await noHorizontalScroll(page, `${name} report`);
  if (name === 'desktop') {
    // Print check: letter landscape, every table fits the printable width.
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: 1000, height: 700 }); // ≈ 11in minus 12mm margins at 96dpi
    const overflow = await page.evaluate(() => [...document.querySelectorAll('table')].filter((t) => t.scrollWidth > t.parentElement.clientWidth + 1).length);
    assert.equal(overflow, 0, 'report tables overflow the printed page');
    await page.pdf({ path: `${SHOTS}/report.pdf`, format: 'Letter', landscape: true, printBackground: true });
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize(viewport);
  }
  await page.goto(base + '/app/week');
  await noHorizontalScroll(page, `${name} week`);
  await page.screenshot({ path: `${SHOTS}/${name}-week.png`, fullPage: true });
  await page.goto(base + '/app/poster');
  await noHorizontalScroll(page, `${name} poster`);
  await page.screenshot({ path: `${SHOTS}/${name}-poster.png`, fullPage: true });
  await page.goto(kurl + '/log/receive');
  await page.fill('input[name=item]', 'Milk');
  await page.selectOption('select[name=category]', 'milk_shellfish');
  await page.fill('#temp', '44');
  await page.waitForSelector('#verdict.ok');
  await page.uncheck('input[name=intact]');
  await page.waitForSelector('#verdict.fail');
  await noHorizontalScroll(page, `${name} receive`);
  await page.screenshot({ path: `${SHOTS}/${name}-receive.png`, fullPage: true });
  // Spanish
  await page.goto(kurl);
  await page.click('a.lang');
  await page.waitForSelector('html[lang=es]');
  await page.click('text=Mantener frío (comida)');
  await page.fill('input[name=item]', 'Salsa');
  await page.fill('#temp', '45');
  await page.waitForSelector('#verdict.fail');
  assert.match(await page.textContent('#verdict'), /FUERA DE RANGO/);
  await noHorizontalScroll(page, `${name} spanish form`);
  await page.screenshot({ path: `${SHOTS}/${name}-es-form.png`, fullPage: true });
  await page.click('a.lang');
  await page.waitForSelector('html[lang=en]');

  // Offline: entry is queued on the phone, then synced when the connection returns.
  await page.goto(kurl);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500); // let the precache finish
  await page.goto(kurl + '/log/cold_hold');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await page.fill('input[name=item]', 'Offline salsa');
  await page.fill('#temp', '38');
  await page.click('button[type=submit]');
  await page.waitForSelector('#offline-status .flash.warn');
  assert.match(await page.textContent('#offline-status'), /1 entry saved on this phone/);
  await page.screenshot({ path: `${SHOTS}/${name}-offline.png`, fullPage: true });
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => document.getElementById('offline-status').hidden === true);
  await page.goto(kurl + '/today');
  assert.match(await page.textContent('table.report'), /Offline salsa/);
  await ctx.close();
  console.log(`ok ${name}`);
}

try {
  await run('desktop', { width: 1280, height: 900 }, 'desk@example.com');
  await run('phone', { width: 390, height: 844 }, 'phone@example.com');
  assert.deepEqual(errors, [], 'browser console errors');
  console.log('e2e passed');
} finally {
  await browser.close();
  app.server.closeAllConnections();
  app.server.close();
}
