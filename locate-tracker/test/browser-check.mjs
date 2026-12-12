// Browser check: drives the real app in Chromium at desktop and 390px phone width.
// Run: node test/browser-check.mjs [screenshotDir]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { makeHandler, config } from '../server/server.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const shots = process.argv[2];
const NOW = '2026-03-03T09:00';

const PASTE = `TEXAS811 LOCATE REQUEST
Ticket Number: 2612345678
Taken Date: 03/02/2026 10:30 AM
Work to Begin: 03/04/2026 10:30 AM
Expiration Date: 03/16/2026
Address: 1200 Main St
City: Austin
Members Notified:
ATMOS  Atmos Energy
ATT01  AT&T Texas
`;

// Every form control, button and image on the page has an accessible name.
async function unlabeled(page) {
  return page.evaluate(() => {
    const out = [];
    const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent) || el.closest('label')?.textContent || el.textContent || '').trim();
    for (const el of document.querySelectorAll('input:not([type=hidden]):not(.hidden), select, textarea, button')) if (!name(el)) out.push(el.outerHTML.slice(0, 80));
    for (const img of document.querySelectorAll('img')) if (!img.getAttribute('alt')) out.push(img.outerHTML.slice(0, 80));
    return out;
  });
}

function check(cond, msg) { if (!cond) throw new Error(`FAIL: ${msg}`); console.log(`ok - ${msg}`); }

const srv = createServer(makeHandler(config({})));
await new Promise((r) => srv.listen(0, r));
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
let failed = false;
try {
  for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const noHScroll = async (what) => check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${vp.name}: no horizontal scroll on ${what}`);

    await page.goto(`${base}/`);
    check((await page.textContent('h1')).includes('expired 811 ticket'), `${vp.name}: landing renders`);
    await noHScroll('landing');
    await page.click('[data-plan="crew"]');
    await page.waitForFunction(() => document.getElementById('paymsg').textContent.length > 0);
    check((await page.textContent('#paymsg')).includes('not live'), `${vp.name}: upgrade says payments off`);
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-landing.png`, fullPage: true });

    await page.goto(`${base}/states/texas.html`);
    await page.fill('#calc-at', '2026-03-06T15:00');
    await page.waitForFunction(() => document.querySelector('#calc output').textContent.includes('Tue Mar 10'));
    check(true, `${vp.name}: TX calculator gives Tue Mar 10 start for Fri 3pm notice`);
    check((await page.textContent('.warnbox')).includes('Sources disagree'), `${vp.name}: TX conflict shown`);
    await noHScroll('state page');
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-texas.png`, fullPage: true });

    await page.goto(`${base}/states/ohio.html`);
    await page.fill('#calc-at', '2026-03-02T08:00');
    await page.waitForFunction(() => document.querySelector('#calc output').textContent.includes('Start digging by'));
    check((await page.textContent('#calc output')).includes('Tue Mar 17, 2026'), `${vp.name}: OH calculator shows 16-day start-by`);
    await page.goto(`${base}/states/pennsylvania.html`);
    await page.waitForFunction(() => document.querySelector('#calc output').textContent.includes('No fixed expiry'));
    check(true, `${vp.name}: PA calculator shows no fixed expiry`);
    await page.goto(`${base}/states/illinois.html`);
    await page.fill('#calc-at', '2026-03-02T10:00');
    await page.waitForFunction(() => document.querySelector('#calc output').textContent.includes('Sun Mar 29'));
    check((await page.textContent('#calc output')).includes('Start digging by'), `${vp.name}: IL calculator shows start-by and last valid day`);
    await page.goto(`${base}/states/`);
    await noHScroll('state index');
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-states.png`, fullPage: true });
    await page.goto(`${base}/states/positive-response.html`);
    check((await page.textContent('h1')).includes('positive response'), `${vp.name}: positive response page renders`);
    await noHScroll('positive response page');
    await page.goto(`${base}/states/changes.html`);
    check((await page.textContent('h1')).includes('811 law changes'), `${vp.name}: law changes page renders`);
    await noHScroll('law changes page');
    await page.goto(`${base}/states/tolerance-zones.html`);
    check((await page.textContent('h1')).includes('Tolerance zone'), `${vp.name}: tolerance zone page renders`);
    await noHScroll('tolerance zone page');

    await page.goto(`${base}/app.html?now=${NOW}#/`);
    await page.waitForSelector('.empty');
    await page.click('.empty a.btn');
    await page.fill('#paste', PASTE);
    await page.click('#fill');
    check((await page.textContent('#fillmsg')).includes('2 utilities'), `${vp.name}: paste filled utilities`);
    check(await page.inputValue('#ticketNumber') === '2612345678', `${vp.name}: paste filled ticket number`);
    check(await page.inputValue('#state') === 'TX', `${vp.name}: paste picked Texas`);
    check(await page.inputValue('#tz') === 'America/Chicago', `${vp.name}: Texas shows a time-zone picker (Central default)`);
    await page.fill('#job', 'Garcia backyard fence');
    check(await page.inputValue('#printedExpiresTime') === '', `${vp.name}: date-only expiry leaves the time empty`);
    await noHScroll('form');
    check((await unlabeled(page)).length === 0, `${vp.name}: form controls all labeled ${await unlabeled(page)}`);
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-form.png`, fullPage: true });
    await page.click('button[type=submit]');
    await page.waitForSelector('.ticket');
    check((await page.textContent('.ticket .badge')).includes('Waiting'), `${vp.name}: new ticket is in waiting period`);
    check((await page.textContent('.today')).includes('not yet'), `${vp.name}: today summary shows the blocked ticket`);
    await page.click('#lang-btn');
    await page.waitForFunction(() => document.querySelector('.today').textContent.includes('Hoy'));
    check((await page.textContent('.ticket .badge')).includes('Periodo de espera'), `${vp.name}: ticket list switches to Spanish`);
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-list-es.png`, fullPage: true });
    await page.click('#lang-btn');
    await page.waitForFunction(() => document.querySelector('.today').textContent.includes('Today'));
    check((await page.textContent('.ticket')).includes('from ticket'), `${vp.name}: printed dates used`);
    await noHScroll('list');
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-list.png`, fullPage: true });

    // Two days later: past the start, responses pending -> mark both, becomes clear.
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    await page.click('.ticket a.btn.primary');
    await page.waitForSelector('.site .big');
    check((await page.textContent('.site .big')).includes('2 responses still pending'), `${vp.name}: site view shows pending`);
    await page.selectOption('#site-resps select[data-i="0"]', 'marked');
    await page.selectOption('#site-resps select[data-i="1"]', 'clear');
    await page.waitForFunction(() => document.querySelector('.site .big').textContent.includes('All clear'));
    check(true, `${vp.name}: all responses in -> All clear to dig`);
    await page.click('#lang-btn');
    await page.waitForFunction(() => document.querySelector('.site .big').textContent.includes('Todo listo'));
    check((await page.textContent('.site .badge')).includes('SÍ') && (await page.textContent('.site')).includes('Excavar desde'), `${vp.name}: job-site view switches to Spanish`);
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-site-es.png`, fullPage: true });
    await page.click('#lang-btn');
    await page.waitForFunction(() => document.querySelector('.site .big').textContent.includes('All clear'));
    await noHScroll('job-site view');
    check((await unlabeled(page)).length === 0, `${vp.name}: job-site controls all labeled ${await unlabeled(page)}`);

    // Share with crew: the link opens in a fresh browser (a crew member's phone).
    await page.evaluate(() => { delete Navigator.prototype.share; });
    await page.click('#share-btn');
    await page.waitForFunction(() => document.getElementById('share-msg').textContent.includes('copied'));
    const link = await page.evaluate(() => navigator.clipboard.readText());
    check(/\/app\.html#\/shared\/[A-Za-z0-9_-]+$/.test(link), `${vp.name}: share link copied`);
    const crew = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const cp = await crew.newPage();
    cp.on('pageerror', (e) => errors.push(e.message));
    await cp.goto(link.replace(/^https?:\/\/[^/]+/, base).replace('/app.html#', '/app.html?now=2026-03-05T08:00#'));
    await cp.waitForSelector('.site .big');
    check((await cp.textContent('.site .big')).includes('All clear') && (await cp.textContent('.tnum')).includes('2612345678'), `${vp.name}: crew sees shared ticket`);
    await cp.click('#save-shared');
    await cp.waitForSelector('#share-btn');
    await cp.click('a.note');
    await cp.waitForSelector('.ticket');
    check((await cp.$$('.ticket')).length === 1, `${vp.name}: crew saved shared ticket`);
    await crew.close();
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-site.png`, fullPage: true });

    await page.goto(`${base}/app.html?now=2026-03-17T08:00#/`);
    await page.waitForSelector('.ticket');
    check((await page.textContent('.ticket .badge')).includes('Expired'), `${vp.name}: expired after printed expiration`);

    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ics-btn')]);
    check(dl.suggestedFilename() === '811-tickets.ics', `${vp.name}: calendar export downloads`);

    // Printable sheet: print styles hide buttons and show response labels with checkboxes
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    await page.click('.ticket a.btn.primary');
    await page.waitForSelector('#print-btn');
    await page.emulateMedia({ media: 'print' });
    check(await page.$eval('#print-btn', (b) => getComputedStyle(b).display === 'none'), `${vp.name}: print hides buttons`);
    check(await page.$eval('#site-resps .print-only', (e) => getComputedStyle(e).display !== 'none' && e.textContent.includes('Marked')), `${vp.name}: print shows response labels`);
    if (shots && vp.name === 'desktop') await page.pdf({ path: `${shots}/ticket-sheet.pdf`, format: 'Letter' });
    await page.emulateMedia({ media: 'screen' });

    // Photo of the marks (stored in IndexedDB on the device)
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    await page.click('.ticket a.btn.primary');
    await page.waitForSelector('#photo-in', { state: 'attached' });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMAAAA0FAQH4Gk/tAAAAAElFTkSuQmCC', 'base64');
    await page.setInputFiles('#photo-in', { name: 'marks.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector('#photos img');
    check(true, `${vp.name}: photo of marks saved and shown`);
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-site-photo.png`, fullPage: true });

    // Backup, then restore into an empty browser
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    const [bk] = await Promise.all([page.waitForEvent('download'), page.click('#backup-btn')]);
    const bkPath = await bk.path();
    const fresh = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const fp = await fresh.newPage();
    await fp.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    await fp.waitForSelector('.empty');
    await fp.setInputFiles('#restore', bkPath);
    await fp.waitForSelector('.ticket');
    check((await fp.textContent('#backup-msg')).includes('1 new ticket'), `${vp.name}: backup restores into a fresh browser`);
    await fresh.close();

    // Renew: new ticket for the same job, utilities reset, old one moves to the archive
    await page.click('.ticket a.btn.primary');
    await page.click('text=Renew (new ticket)');
    await page.waitForSelector('#tform');
    check(await page.inputValue('#job') === 'Garcia backyard fence', `${vp.name}: renewal keeps the job`);
    check((await page.$$eval('#resps select', (els) => els.map((e) => e.value))).every((v) => v === 'pending'), `${vp.name}: renewal resets utilities to pending`);
    await page.fill('#ticketNumber', '2612349999');
    await page.fill('#notifiedAt', '2026-03-05T08:00');
    await page.click('button[type=submit]');
    await page.waitForSelector('.ticket');
    check((await page.$$('.ticket')).length === 1 && (await page.textContent('.ticket')).includes('2612349999'), `${vp.name}: renewed ticket replaces the old one`);
    check((await page.textContent('a[href="#/archive"]')).includes('(1)'), `${vp.name}: old ticket archived`);

    // Job done moves it to the archive too
    await page.click('.ticket a.btn.primary');
    await page.click('#done-btn');
    await page.waitForSelector('a[href="#/archive"]');
    check((await page.textContent('a[href="#/archive"]')).includes('(2)'), `${vp.name}: job done archives the ticket`);
    await noHScroll('list with archive');

    // Offline: after one online visit, the app and job-site view still open with no network.
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await ctx.setOffline(true);
    await page.goto(`${base}/app.html?now=2026-03-05T08:00#/archive`);
    await page.waitForSelector('h1');
    check((await page.textContent('h1')).includes('Finished'), `${vp.name}: app opens offline`);
    await ctx.setOffline(false);

    check(errors.length === 0, `${vp.name}: no console errors ${errors.join(' | ')}`);
    await ctx.close();
  }
} catch (e) {
  failed = true;
  console.error(e.message);
} finally {
  await browser.close();
  srv.close();
}
process.exit(failed ? 1 : 0);
