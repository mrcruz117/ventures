// Browser check: desktop and 390px phone. Run: npm run e2e  (SHOTS=dir to save screenshots)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_PRICE_ID', 'ANTHROPIC_API_KEY', 'AI_MODEL']) delete process.env[k];
const server = http.createServer(createApp({ db: openDb(':memory:'), today: () => '2026-12-11' }));
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const fx = n => path.join(here, 'fixtures', n);
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error('FAIL:', msg); } else console.log('ok -', msg); };

const browser = await chromium.launch();
for (const [label, viewport] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('status of 401')) errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  const noHScroll = async name => check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no horizontal scroll on ${name}`);
  const shot = async name => { if (shots) await page.screenshot({ path: path.join(shots, `${label}-${name}.png`), fullPage: true }); };

  for (const p of ['/', '/guides/how-to-read-an-acord-25']) {
    await page.goto(base + p); await noHScroll(p); await shot(p === '/' ? 'home' : 'guide');
  }

  // Free checker: upload a short-limits certificate
  await page.goto(base + '/tools/coi-checker');
  await page.setInputFiles('#file', fx('low-limits.pdf'));
  await page.waitForSelector('#out .pill');
  check((await page.textContent('#out .pill')).includes('Non-compliant'), `${label}: checker flags low limits`);
  check((await page.textContent('#out')).includes('$500,000; you require $1,000,000'), `${label}: checker explains shortfall`);
  check(await page.isVisible('#letter'), `${label}: checker drafts email`);
  await noHScroll('checker'); await shot('checker');

  // Letter generator
  await page.goto(base + '/tools/coi-request-letter');
  await page.fill('#vendor', 'Delta Plumbing');
  await page.selectOption('#kind', 'renewal');
  check((await page.inputValue('#subject')).includes('Delta Plumbing'), `${label}: letter subject updates`);
  check((await page.inputValue('#body')).includes('expired or is about to expire'), `${label}: renewal wording`);
  await noHScroll('letter'); await shot('letter');

  // App: sign up, add vendor, upload, review, draft
  await page.goto(base + '/app/');
  await page.fill('#company', 'Rivera Builders');
  await page.fill('#email', `gc-${label}@example.com`);
  await page.fill('#password', 'longenough');
  await page.click('#authBtn');
  await page.waitForSelector('#dash:not(.hidden)');
  check(await page.isVisible('#empty'), `${label}: empty state shown`);
  await noHScroll('empty dashboard');
  await page.click('#addVendor2');
  await page.fill('#v_name', 'Delta Plumbing');
  await page.fill('#v_email', 'office@example.com');
  await page.click('#vSave');
  await page.waitForSelector('#certSection:not(.hidden)');
  await page.setInputFiles('#file', fx('expired.pdf'));
  await page.waitForSelector('#reviewForm:not(.hidden)');
  check((await page.inputValue('#rf_gl_exp')) === '2026-01-01', `${label}: review form prefilled with GL expiration`);
  check((await page.textContent('#vStatus')).includes('Expired'), `${label}: vendor shows expired`);
  await shot('review');
  await page.click('#draftBtn');
  check((await page.inputValue('#l_subject')).includes('Updated certificate'), `${label}: renewal draft opened`);
  check((await page.getAttribute('#l_mailto', 'href')).startsWith('mailto:office%40example.com'), `${label}: mailto addressed to vendor`);
  await shot('letter-dialog');
  await page.click('#letterDlg [data-close]');
  // Fix the dates as if a renewal arrived
  for (const k of ['gl_exp', 'auto_exp', 'wc_exp']) await page.fill('#rf_' + k, '2027-06-01');
  await page.click('#reviewSave');
  await page.waitForFunction(() => document.querySelector('#vStatus')?.textContent.includes('Compliant'));
  check(true, `${label}: corrected certificate becomes compliant`);
  await page.click('#vendorDlg [data-close]');
  await page.waitForSelector('#vbody tr');
  check((await page.textContent('#vbody')).includes('Delta Plumbing'), `${label}: vendor in dashboard`);
  await noHScroll('dashboard'); await shot('dashboard');
  check(errors.length === 0, `${label}: no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
await browser.close();
server.close();
if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all browser checks passed');
