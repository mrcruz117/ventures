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
    await page.fill('#job', 'Garcia backyard fence');
    await noHScroll('form');
    if (shots) await page.screenshot({ path: `${shots}/${vp.name}-form.png`, fullPage: true });
    await page.click('button[type=submit]');
    await page.waitForSelector('.ticket');
    check((await page.textContent('.ticket .badge')).includes('Waiting'), `${vp.name}: new ticket is in waiting period`);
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
    await noHScroll('job-site view');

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
