// Browser checks for the plan builder. Run: npm run e2e
// Uses the Playwright + Chromium already on the machine; serves web/ with python3 on a random port.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const web = fileURLToPath(new URL('../web/', import.meta.url));
const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}/`;
const VIS = '.phase-page:not(.print-only)';

const server = spawn('python3', ['-m', 'http.server', '-b', '127.0.0.1', '-d', web, String(port)], { stdio: 'ignore' });
let failures = 0;
const results = [];

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('static server did not start');
}

async function check(name, fn) {
  try { await fn(); results.push(`ok - ${name}`); }
  catch (e) { failures++; results.push(`not ok - ${name}\n  ${String(e.message).split('\n').join('\n  ')}`); }
}

async function open(browser, hash, width = 1300) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(`${base}#${hash}`);
  await page.waitForSelector('#sheet > *', { state: 'attached' });
  return page;
}

const pdfPages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const TITLE = 'company=Acme%20Traffic&location=Main%20St%20%26%201st&dates=Dec%2014-16&permit=ROW-123&phone=555-0100';
const LAYOUTS = {
  'TA-33': 'road=multilane&closure=lane&speed=35&setting=urban-low&side=right&laneWidth=12&workLength=100',
  'TA-33 55 mph night': 'road=multilane&closure=lane&speed=55&setting=rural&side=right&laneWidth=12&workLength=500&night=1',
  'TA-10 pilot car': 'road=two-lane&closure=lane&speed=45&setting=rural&laneWidth=12&workLength=900&pilotCar=1',
  'TA-18': 'road=two-lane&closure=lane&speed=25&setting=urban-low&laneWidth=12&workLength=100&minorStreet=1',
  'TA-3': 'road=multilane&closure=shoulder&speed=45&setting=urban-high&side=right&laneWidth=12&shoulderWidth=8&workLength=200',
  'TA-6': 'road=two-lane&closure=shoulder&speed=35&setting=urban-low&side=right&laneWidth=12&shoulderWidth=4&workLength=100&encroach=2',
  'TA-28': 'closure=sidewalk&speed=30&setting=urban-low&side=right&detour=walkway&walkwayInRoad=1',
};

try {
  await waitForServer();
  const browser = await chromium.launch();

  await check('phases: add, name, switch, reload from link, remove', async () => {
    const p = await open(browser, LAYOUTS['TA-33']);
    await p.click('#phasetabs button.add');
    await p.fill('input[name=label]', 'West half');
    await p.check('input[name=side][value=left]');
    await p.click('#phasetabs button.tab[data-k="0"]');
    assert.equal(await p.inputValue('input[name=label]'), '');
    const eyebrows = await p.$$eval('.phase-page .eyebrow', (es) => es.map((e) => e.textContent));
    assert.equal(eyebrows.length, 2);
    assert.match(eyebrows[1], /^Phase 2 of 2: West half/);
    assert.equal(await p.locator('.phase-page').nth(1).locator('.changes').textContent(), 'Changes from phase 1: left side instead of right.');
    assert.equal(await p.locator('.phase-page').nth(0).locator('.changes').count(), 0);
    const q = await open(browser, new URL(p.url()).hash.slice(1));
    assert.equal(await q.locator('#phasetabs .tab').count(), 2);
    assert.match(await q.locator(`${VIS} .eyebrow`).textContent(), /^Phase 1 of 2/);
    await q.click('#phasetabs button.remove');
    assert.equal(await q.locator('#phasetabs .tab').count(), 0);
    assert.deepEqual([...p.errors, ...q.errors], []);
    await p.close(); await q.close();
  });

  await check('print: one sheet per phase, page breaks between them', async () => {
    const p = await open(browser, LAYOUTS['TA-33']);
    await p.click('#phasetabs button.add');
    await p.check('input[name=closure][value=shoulder]');
    await p.emulateMedia({ media: 'print' });
    const shown = await p.$$eval('.phase-page', (es) => es.filter((e) => getComputedStyle(e).display !== 'none').length);
    assert.equal(shown, 2);
    assert.equal(pdfPages(await p.pdf({ preferCSSPageSize: true, printBackground: true })), 2);
    await p.close();
  });

  await check('worst-case phase sheets (long change line, longest notes, Spanish) still print one page each', async () => {
    const ph = [LAYOUTS['TA-33'], `${LAYOUTS['TA-10 pilot car'].replace('workLength=900', 'workLength=1200')}&night=1&label=${encodeURIComponent('Night 2, east approach')}`];
    const p = await open(browser, `spanish=1&${TITLE}&state=WA&${ph[1]}&ph=${encodeURIComponent(ph.join('|'))}&cur=1`);
    assert.match(await p.locator(`${VIS} .changes`).textContent(), /^Changes from phase 1: .*pilot car added; night work\.$/);
    await p.emulateMedia({ media: 'print' });
    assert.equal(pdfPages(await p.pdf({ preferCSSPageSize: true, printBackground: true })), 2);
    await p.close();
  });

  await check('an invalid phase locks the print/buy button', async () => {
    const p = await open(browser, LAYOUTS['TA-33']);
    await p.click('#phasetabs button.add');
    await p.fill('input[name=workLength]', '5');
    await p.click('#phasetabs button.tab[data-k="0"]');
    const btn = p.locator(`${VIS} button.print`);
    assert.equal(await btn.isDisabled(), true);
    assert.equal(await btn.textContent(), 'Fix phase 2 first');
    await p.click('#phasetabs button.tab[data-k="1"]');
    await p.fill('input[name=workLength]', '50');
    assert.equal(await p.locator(`${VIS} button.print`).isDisabled(), false);
    await p.close();
  });

  const hostile = [
    'speed=abc&closure=%3Cimg%20src%3Dx%20onerror%3Dwindow.__x%3D1%3E',
    'state=ZZ&company=%3Cscript%3Ewindow.__x%3D1%3C%2Fscript%3E&location=%22%27%3E%3Csvg%20onload%3Dwindow.__x%3D1%3E',
    'ph=garbage&cur=99',
    'ph=speed%3D35%7Cspeed%3D45&cur=-3',
    `ph=${encodeURIComponent(Array(12).fill('speed=35&closure=lane&label=%3Cb%3Ex').join('|'))}&cur=11`,
    `label=${encodeURIComponent('"><img src=x onerror=window.__x=1>')}&ph=${encodeURIComponent(`label=${encodeURIComponent('<img src=x onerror=window.__x=1>')}|speed=45`)}`,
    'workLength=1e9&laneWidth=-5&road=__proto__&closure=constructor',
  ];
  await check('hostile links inject nothing and throw nothing', async () => {
    for (const h of hostile) {
      const p = await open(browser, h);
      const r = await p.evaluate(() => ({ x: window.__x, bad: document.querySelectorAll('#sheet img, #sheet script, #sheet svg[onload], #phasetabs img, #phasetabs b').length, tabs: document.querySelectorAll('#phasetabs .tab').length }));
      assert.equal(r.x, undefined, h);
      assert.equal(r.bad, 0, h);
      assert.ok(r.tabs <= 4, h);
      assert.deepEqual(p.errors, [], h);
      await p.close();
    }
  });

  await check('phone width: no sideways scroll, Spanish summary fits', async () => {
    const p = await open(browser, `${LAYOUTS['TA-33']}&spanish=1`, 390);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    const clipped = await p.$$eval('.es-rows b', (bs) => bs.filter((b) => b.getBoundingClientRect().right > b.closest('.sheet').getBoundingClientRect().right).length);
    assert.equal(clipped, 0);
    await p.close();
  });

  await check('phone width: no table text runs past the sheet edge in any layout', async () => {
    const over = [];
    for (const [name, q] of Object.entries(LAYOUTS)) {
      const p = await open(browser, `${q}&state=WA`, 390);
      const bad = await p.$$eval(`${VIS} .cols th, ${VIS} .cols td, ${VIS} .cols li`, (els) => {
        const r = (e) => e.closest('.sheet').getBoundingClientRect().right;
        return els.filter((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return range.getBoundingClientRect().right > r(e) + 0.5;
        }).map((e) => e.textContent.trim().slice(0, 30));
      });
      if (bad.length) over.push(`${name}: ${bad.join(' | ')}`);
      await p.close();
    }
    assert.deepEqual(over, []);
  });

  await check('every layout prints on one page with the longest state notes, with and without Spanish', async () => {
    const p = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    const over = [];
    for (const extra of ['', 'spanish=1&']) {
      for (const st of ['WA', 'CA', 'AZ', 'MO', 'MA', 'MD']) {
        for (const [name, q] of Object.entries(LAYOUTS)) {
          await p.emulateMedia({ media: 'screen' });
          await p.goto('about:blank');
          await p.goto(`${base}#${extra}${TITLE}&state=${st}&${q}`);
          await p.waitForSelector(`${VIS} h2`);
          await p.emulateMedia({ media: 'print' });
          const n = pdfPages(await p.pdf({ preferCSSPageSize: true, printBackground: true }));
          if (n !== 1) over.push(`${extra ? 'es ' : ''}${st} ${name}: ${n} pages`);
        }
      }
    }
    assert.deepEqual(over, []);
    await p.close();
  });

  await browser.close();
} catch (e) {
  failures++;
  results.push(`not ok - setup\n  ${e.message}`);
} finally {
  server.kill();
}

console.log(results.join('\n'));
console.log(`\n${results.length - failures} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
