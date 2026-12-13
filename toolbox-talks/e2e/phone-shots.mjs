// Phone screenshots for the ventures overview: docs/phone/1-3.jpg (390x844 @2x, JPEG 80).
//   node --no-warnings e2e/phone-shots.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/server.js';
import { openDb } from '../src/db.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = fileURLToPath(new URL('../docs/phone/', import.meta.url));
const db = openDb(':memory:');
const server = http.createServer(createApp({ db, env: {} }));
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const company = db.createCompany({ name: 'Ramos Roofing LLC', trade: 'roofing' });
const m = db.createMeeting({ companyId: company.id, talkSlug: 'roofing-fall-protection', date: '2026-12-14', site: '412 Oak St reroof', leader: 'Luis Ramos' });

const browser = await chromium.launch();
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true };
const shot = (p, n) => p.screenshot({ path: `${out}${n}.jpg`, type: 'jpeg', quality: 80 });

// 1. A crew member's phone: the talk in Spanish.
const crew = await browser.newContext({ ...phone, locale: 'es-MX' });
const p1 = await crew.newPage();
await p1.goto(`${base}/s/${m.sign_code}`);
await shot(p1, 1);

// 2. Same phone: name typed, signed with a finger, ready to submit.
await p1.fill('input[name=name]', 'José Pérez');
await p1.locator('#pad').scrollIntoViewIfNeeded();
const box = await p1.locator('#pad').boundingBox();
await p1.mouse.move(box.x + 20, box.y + 110);
await p1.mouse.down();
for (let i = 1; i <= 40; i++) await p1.mouse.move(box.x + 20 + i * 7, box.y + 95 + Math.sin(i / 2.2) * 30 - (i % 9 === 0 ? 25 : 0));
await p1.mouse.up();
await p1.evaluate(() => document.getElementById('sign-form').scrollIntoView({ block: 'start' }));
await shot(p1, 2);
await p1.click('#sign-form button[type=submit]');
await p1.waitForSelector('#done:not([hidden])');
for (const [name, lang] of [['Mike Daley', 'en'], ['Hugo Martínez', 'es']]) {
  const c = await browser.newContext({ ...phone });
  const p = await c.newPage();
  await p.goto(`${base}/s/${m.sign_code}?lang=${lang}`);
  await p.fill('input[name=name]', name);
  await p.locator('#pad').scrollIntoViewIfNeeded();
  const b = await p.locator('#pad').boundingBox();
  await p.mouse.move(b.x + 20, b.y + 100); await p.mouse.down();
  for (let i = 1; i <= 30; i++) await p.mouse.move(b.x + 20 + i * 9, b.y + 90 + Math.cos(i / 1.7 + name.length) * 28);
  await p.mouse.up();
  await p.click('#sign-form button[type=submit]');
  await p.waitForSelector('#done:not([hidden])');
  await c.close();
}

// 3. The foreman's phone: signed attendance record.
const boss = await browser.newContext(phone);
await boss.addCookies([{ name: 'ct_admin', value: company.admin_token, url: base }]);
const p3 = await boss.newPage();
await p3.goto(`${base}/app/meetings/${m.id}/record`);
await p3.evaluate(() => document.querySelector('h2.pb').scrollIntoView({ block: 'start' }));
await shot(p3, 3);

await browser.close();
server.close();
console.log('wrote docs/phone/1.jpg 2.jpg 3.jpg');
