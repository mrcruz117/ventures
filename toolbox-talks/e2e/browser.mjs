// Browser check at desktop and 390px phone width: public pages, signup, meeting,
// crew signs with a finger-drawn signature, record shows it. No horizontal scroll.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // globally preinstalled
import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { createApp } from '../src/server.js';
import { openDb } from '../src/db.js';

const shots = new URL('./shots/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const server = http.createServer(createApp({ db: openDb(':memory:'), env: {} }));
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.error('FAIL', msg); } else console.log('ok  ', msg); };

async function noHScroll(page, label) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  check(sw <= cw, `${label}: no horizontal scroll (${sw} <= ${cw})`);
}

for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.name === 'phone' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const path of ['/', '/talks', '/es/charlas', '/talks/ladder-safety', '/es/charlas/zanjas-y-excavaciones', '/talks/for/roofing', '/talks/for/landscaping/schedule', '/es/charlas/mes/diciembre', '/guide/how-to-run-a-toolbox-talk', '/es/guia/como-dar-una-charla-de-seguridad', '/flyer', '/es/charlas/oficio/concreto', '/talks/heat-illness-prevention/print']) {
    await page.goto(base + path);
    await noHScroll(page, `${vp.name} ${path}`);
  }
  await page.goto(base + '/');
  await page.screenshot({ path: `${shots}${vp.name}-home.png`, fullPage: true });
  // Demo from the landing page, no signup.
  const dctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const dp = await dctx.newPage();
  await dp.goto(base + '/');
  await dp.click('a[href="/demo"]');
  await dp.waitForURL(/\/app\/meetings\/\d+$/);
  check((await dp.locator('#signed li').count()) === 3, `${vp.name}: demo meeting has 3 sample signatures`);
  await noHScroll(dp, `${vp.name} demo meeting`);
  await dp.goto(base + '/app');
  check(await dp.locator('.more-acts').count() === 1, `${vp.name}: extra activities collapsed`);
  await noHScroll(dp, `${vp.name} demo dashboard`);
  await dctx.close();

  // Foreman: sign up and plan the week.
  await page.goto(base + '/start');
  await page.fill('input[name=name]', `Ramos Roofing ${vp.name}`);
  await page.selectOption('select[name=trade]', 'roofing');
  await page.click('button[type=submit]');
  await page.waitForURL(/\/app/);
  await page.check('input[name=a][value=heights]');
  await page.check('input[name=a][value=ladders]');
  await page.click('button[name=go]');
  check(await page.isChecked('input[name=talk][value=roofing-fall-protection]'), `${vp.name}: roof talk recommended first`);
  await page.fill('input[name=site]', '412 Oak St reroof');
  await page.fill('input[name=leader]', 'Luis');
  await noHScroll(page, `${vp.name} dashboard`);
  await page.click('form[action="/app/meetings"] button[type=submit]');
  await page.waitForURL(/\/app\/meetings\/\d+$/);
  check(await page.locator('.qr svg').count() === 1, `${vp.name}: QR code shown`);
  await noHScroll(page, `${vp.name} meeting page`);
  await page.screenshot({ path: `${shots}${vp.name}-meeting.png`, fullPage: true });
  const signUrl = await page.locator('.code a').getAttribute('href');

  // Crew member on a phone: switch to Spanish, sign with a finger.
  const crew = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'en-US' });
  const p2 = await crew.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(signUrl);
  check(await p2.locator('article[data-lang=en]').isVisible(), 'crew: English shown by default for en-US');
  await p2.click('[data-set-lang=es]');
  check(await p2.locator('article[data-lang=es]').isVisible() && !(await p2.locator('article[data-lang=en]').isVisible()), 'crew: toggled to Spanish');
  await p2.click('button[type=submit]');
  check((await p2.locator('#err').textContent()).includes('Escriba'), 'crew: Spanish validation message');
  await p2.fill('input[name=name]', `José Pérez ${vp.name}`);
  const box = await p2.locator('#pad').boundingBox();
  await p2.mouse.move(box.x + 20, box.y + 100);
  await p2.mouse.down();
  for (let i = 1; i <= 20; i++) await p2.mouse.move(box.x + 20 + i * 12, box.y + 100 + Math.sin(i) * 40);
  await p2.mouse.up();
  await noHScroll(p2, 'crew sign page');
  await p2.screenshot({ path: `${shots}crew-sign-${vp.name}.png`, fullPage: false });
  await p2.click('button[type=submit]');
  await p2.waitForSelector('#done:not([hidden])');
  check(true, 'crew: signature submitted');
  await p2.goto(signUrl);
  check((await p2.inputValue('input[name=name]')).startsWith('José Pérez'), 'crew: name remembered on this phone');
  check(await p2.locator('article[data-lang=es]').isVisible(), 'crew: Spanish remembered on this phone');
  await crew.close();

  // Foreman sees it appear without reloading.
  await page.waitForFunction(() => document.getElementById('signed').textContent.includes('José Pérez'), null, { timeout: 8000 }).catch(() => {});
  check((await page.locator('#signed').textContent()).includes('José Pérez'), `${vp.name}: signer appears live`);
  // Attach a photo of a paper sheet (a generated PNG stands in for the camera).
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('#photo', { name: 'sheet.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction(() => document.getElementById('photo-count').textContent.startsWith('1 photo'), null, { timeout: 8000 }).catch(() => {});
  check((await page.locator('#photo-count').textContent()).startsWith('1 photo'), `${vp.name}: paper photo uploaded`);
  await page.click('text=Print record with signatures');
  check(await page.locator('img.sig').count() === 1, `${vp.name}: record shows signature image`);
  check(await page.locator('img.paper').count() === 1, `${vp.name}: record shows paper sheet photo`);
  await noHScroll(page, `${vp.name} record`);
  await page.screenshot({ path: `${shots}${vp.name}-record.png`, fullPage: true });
  // Owner creates a foreman link; the foreman opens it on their own phone.
  await page.goto(base + '/app#crews');
  await page.fill('#crews input[name=name]', 'Ana');
  await page.click('#crews button[type=submit]:has-text("Create foreman link")');
  const flink = await page.locator('.foremen input').first().inputValue();
  await noHScroll(page, `${vp.name} dashboard with crews`);
  const fctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const fp = await fctx.newPage();
  await fp.goto(flink);
  check((await fp.locator('main').textContent()).includes('Signed in as foreman Ana'), `${vp.name}: foreman link signs in as Ana`);
  check(!(await fp.locator('a[href="/app/meetings/1"], .list a').count()), `${vp.name}: foreman sees no other meetings`);
  await fctx.close();
  check(errors.length === 0, `${vp.name}: no page errors ${errors.join('; ')}`);
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} failure(s)` : '\nall browser checks passed');
process.exit(failures ? 1 : 0);
