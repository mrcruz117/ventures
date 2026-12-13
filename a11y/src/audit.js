import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, rmSync, readFileSync } from 'node:fs';
import { CRITERIA } from './wcag.js';
import { HELPERS } from './inpage.js';
import { axeCheck, keyboardCheck, bypassCheck, reflowCheck, textSpacingCheck, orientationCheck, pageFacts, factFindings, siteFindings, shortcutCheck } from './checks.js';
import { widgetCheck } from './widgets.js';
import { motionCheck } from './motion.js';
import { nonTextContrastCheck, labelInNameCheck, gestureCheck, hoverCheck, flashFinding } from './more.js';

const require = createRequire(import.meta.url);
const PKG = (name) => { try { return JSON.parse(readFileSync(require.resolve(`${name}/package.json`), 'utf8')); } catch { return {}; } };

export const METHOD = {
  '1.1.1': 'axe-core image and control-name rules on every page',
  '1.3.1': 'axe-core structure rules (labels, lists, tables, landmarks)',
  '1.3.4': 'Rendered each page in portrait and landscape; compared the content shown and checked for CSS rotation or rotate-your-device prompts',
  '1.3.5': 'Checked personal-information fields for autocomplete purpose',
  '1.4.3': 'axe-core contrast calculation on all visible text',
  '1.4.4': 'Rendered at the equivalent of 200% zoom and looked for clipped or off-screen content',
  '1.4.10': 'Rendered at 320 CSS px wide (400% zoom) and found every element causing sideways scrolling or cut off by hidden overflow',
  '1.4.12': 'Applied the WCAG text-spacing overrides and looked for clipped text',
  '2.1.1': 'Tabbed through each page and tried to reach every clickable element by keyboard',
  '2.1.2': 'Tabbed through each page watching for focus that cycles without escaping',
  '2.1.4': 'Pressed single letter keys with no modifier and watched for actions',
  '2.4.1': 'Looked for a skip link and activated it to confirm it moves focus; otherwise checked for a main landmark or headings (ARIA11, H69)',
  '2.4.2': 'axe-core document-title rule',
  '2.4.3': 'Compared the keyboard focus order with the visual layout, and opened each dialog by keyboard to check focus moves in, stays in, and returns on close',
  '2.4.7': 'Screenshotted each keyboard stop focused and unfocused and compared the pixels (first 60 stops per page; styles compared after that)',
  '2.4.11': 'Checked whether each focused element is fully covered by other content',
  '2.5.8': 'axe-core target-size rule',
  '3.1.1': 'axe-core html-lang rules',
  '3.2.1': 'Watched for navigation or new windows while moving focus',
  '3.2.3': 'Compared navigation link order across crawled pages',
  '3.2.4': 'Compared names of links to the same destination across pages',
  '3.3.2': 'Looked for fields labelled only by placeholder text',
  '4.1.3': 'Looked for toast and notification containers outside a live region',
  '4.1.2': 'axe-core name, role and value rules on all controls, plus opening each menu, disclosure and dialog by keyboard to check its state and role are announced',
  '1.4.11': 'Measured the contrast of every form field’s border or fill against the page',
  '1.4.13': 'Hovered menus, tooltips and described controls, then pressed Escape and moved onto the revealed content',
  '2.3.1': 'Took rapid screenshots for over a second and measured luminance flashes per screen area against the general flash threshold',
  '2.2.2': 'Watched the page for several seconds for content that moves or updates on its own',
  '2.5.1': 'Read the event listeners on every element looking for touch-gesture handlers',
  '2.5.2': 'Read the event listeners on every element looking for press-to-activate handlers',
  '2.5.3': 'Compared each control’s visible text with its accessible name',
  '2.5.7': 'Read the event listeners on every element looking for drag handlers',
};

const STRONG = new Set(['1.3.4', '1.4.4', '1.4.10', '1.4.12', '2.1.2', '2.4.7', '2.4.11', '2.5.3', '3.1.1', '3.2.1']);
const PAGE_LEVEL = new Set(['1.3.4', '1.4.4', '1.4.10', '2.1.2', '2.4.1', '2.4.2', '3.1.1']);

export function verdict(findings, id, pageUrls = []) {
  const mine = findings.filter((x) => x.c === id);
  const fails = mine.filter((x) => x.outcome === 'fail');
  const passes = mine.filter((x) => x.outcome === 'pass');
  const reviews = mine.filter((x) => x.outcome === 'review');
  const nas = mine.filter((x) => x.outcome === 'na');
  if (fails.length) {
    const failPages = new Set(fails.map((x) => x.url));
    const everywhere = pageUrls.length > 0 && pageUrls.every((u) => failPages.has(u));
    return { status: PAGE_LEVEL.has(id) && everywhere ? 'Does Not Support' : 'Partially Supports', fails, passes, reviews };
  }
  if (reviews.length) return { status: 'Needs review', fails, passes, reviews };
  const naPages = new Set(nas.map((x) => x.url));
  const allNa = nas.length && !passes.length && (pageUrls.length ? pageUrls.every((u) => naPages.has(u)) : true);
  if (allNa) return { status: 'Not Applicable', fails, passes, reviews };
  if (passes.length) return { status: STRONG.has(id) ? 'Supports' : 'No failures found', fails, passes, reviews };
  return { status: 'Not evaluated', fails, passes, reviews };
}

const loginFormVisible = (page) => page.evaluate(() => [...document.querySelectorAll('input[type=password]')].some((pw) => {
  if (!window.__a11y.visible(pw) || pw.autocomplete === 'new-password') return false;
  const box = pw.form || pw.parentElement?.parentElement?.parentElement;
  return !!box && [...box.querySelectorAll('input[type=email],input[type=text],input[autocomplete=username],input:not([type])')].some((u) => window.__a11y.visible(u));
}));

export async function login(context, { url, user, pass }, log = () => {}) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    const pw = page.locator('input[type=password]:visible').first();
    await pw.waitFor({ timeout: 10000 });
    let userField;
    for (const sel of ['input[autocomplete=username]', 'input[type=email]', 'input[name*=email i]', 'input[name*=user i]', 'input[name*=login i]', 'input[type=text]']) {
      const l = page.locator(`${sel}:visible`).first();
      if (await l.count()) { userField = l; break; }
    }
    if (!userField) throw new Error('no username or email field next to the password field');
    await userField.fill(user);
    await pw.fill(pass);
    const before = page.url();
    const submit = page.locator('form:has(input[type=password]) [type=submit]:visible, form:has(input[type=password]) button:not([type=button]):visible').first();
    if (await submit.count()) await submit.click(); else await pw.press('Enter');
    await Promise.race([page.waitForURL((u) => u.href !== before, { timeout: 15000 }), page.locator('input[type=password]:visible').first().waitFor({ state: 'detached', timeout: 15000 })]).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    const stillLogin = await loginFormVisible(page);
    if (stillLogin) throw new Error('still on a login form after submitting');
    log(`Logged in as ${user}`);
  } finally {
    await page.close();
  }
}

export async function audit(startUrl, { maxPages = 8, outDir = 'report', shots = true, viewport = { width: 1280, height: 900 }, log = () => {}, auth, storageState, judge, guard } = {}) {
  mkdirSync(outDir, { recursive: true });
  for (const n of readdirSync(outDir)) if (/^shot-\d+-.*\.png$/.test(n)) rmSync(`${outDir}/${n}`);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const browserVersion = browser.version();
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference', bypassCSP: true, acceptDownloads: false, ...(storageState ? { storageState } : {}) });
  if (guard) {
    const { lookup } = await import('node:dns/promises');
    const verdicts = new Map();
    const blocked = (host) => {
      if (!verdicts.has(host)) verdicts.set(host, lookup(host.replace(/^\[|\]$/g, ''), { all: true }).then((a) => !a.length || a.some((x) => guard(x.address)), () => true));
      return verdicts.get(host);
    };
    await context.route('**/*', async (route) => {
      let host;
      try { const u = new URL(route.request().url()); if (!/^(https?|wss?):$/.test(u.protocol)) return route.continue(); host = u.hostname; } catch { return route.abort(); }
      return (await blocked(host)) ? route.abort('blockedbyclient') : route.continue();
    });
  }
  const failedHosts = new Map();
  context.on('requestfailed', (r) => { try { const h = new URL(r.url()).hostname; failedHosts.set(h, (failedHosts.get(h) || 0) + 1); } catch {} });
  await context.addInitScript({ content: HELPERS });
  await context.addInitScript({ content: "document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html,body,*{scroll-behavior:auto!important}';document.head.appendChild(s)})" });
  let loggedIn = !auth;
  const doLogin = async () => {
    try {
      await login(context, auth, log);
      const check = await context.newPage();
      await check.goto(startUrl, { waitUntil: 'load', timeout: 30000 });
      await check.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      const bounced = await loginFormVisible(check);
      await check.close();
      if (bounced) throw new Error(`login did not stick: ${startUrl} still shows a login form`);
    } catch (e) {
      await browser.close();
      throw new Error(`Could not log in: ${e.message}`);
    }
    loggedIn = true;
  };
  const origin = new URL(startUrl).origin;
  const queue = auth ? [auth.url, startUrl.split('#')[0]] : [startUrl.split('#')[0]];
  const visited = new Set();
  const pages = [];
  const ctx = { outDir, shots, shotCount: 0, maxShots: 60 };
  try {
    while (queue.length && pages.length < maxPages) {
      if (!loggedIn && visited.has(auth.url)) await doLogin();
      const url = queue.shift();
      if (visited.has(url)) continue;
      visited.add(url);
      const page = await context.newPage();
      const started = Date.now();
      try {
        const resp = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
        if (!resp || !resp.ok() || !(resp.headers()['content-type'] || '').includes('html')) { log(`  skipped ${url}: ${resp ? `HTTP ${resp.status()} ${resp.headers()['content-type'] || ''}` : 'no response'}`); await page.close(); continue; }
        await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(300);
        log(`Testing ${url}`);
        ctx.page = {};
        const findings = [];
        const run = async (name, fn) => { try { findings.push(...await fn()); } catch (e) { log(`  ${name} failed: ${e.message.split('\n')[0]}`); } };
        await run('motion', () => motionCheck(page));
        await run('axe', () => axeCheck(page, ctx));
        await run('keyboard', () => keyboardCheck(page, ctx));
        await run('bypass', () => bypassCheck(page, ctx));
        await run('reflow', () => reflowCheck(page, ctx));
        await run('spacing', () => textSpacingCheck(page));
        await run('orientation', () => orientationCheck(page));
        await run('shortcuts', () => shortcutCheck(page));
        await run('non-text contrast', () => nonTextContrastCheck(page));
        await run('label in name', () => labelInNameCheck(page));
        await run('gestures', () => gestureCheck(page));
        await run('hover', () => hoverCheck(page));
        await run('widgets', () => widgetCheck(page));
        if (judge) await run('judgement', () => judge(page, url));
        const facts = await pageFacts(page);
        findings.push(...factFindings(facts), ...flashFinding(facts));
        for (const x of findings) x.url = url;
        pages.push({ url, title: facts.title, facts, findings, ms: Date.now() - started });
        for (const l of facts.links) {
          const u = new URL(l.href);
          if (u.origin === origin && !visited.has(u.href) && !queue.includes(u.href) && !/\.(pdf|zip|png|jpe?g|gif|webp|svg|xml|txt|json|js|mjs|css|webmanifest|ico|woff2?)$/i.test(u.pathname) && !/logout|log-out|signout|sign-out|delete|remove|unsubscribe|export|download|\/api\//i.test(u.href)) queue.push(u.href);
        }
      } catch (e) {
        log(`  could not load ${url}: ${e.message.split('\n')[0]}`);
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await browser.close();
  }
  const site = siteFindings(pages);
  for (const x of site) x.url = x.url || startUrl;
  const all = [...pages.flatMap((p) => p.findings), ...site];
  const judgedMethod = 'A vision-language model reviewed the screenshot and every image, link, heading and field in context';
  const criteria = CRITERIA.map((c) => {
    const judgedHere = judge && all.some((x) => x.c === c.id && x.judged);
    const method = [METHOD[c.id], judgedHere ? judgedMethod : ''].filter(Boolean).join('; ');
    return { ...c, method, na: all.find((x) => x.c === c.id && x.outcome === 'na')?.what, ...verdict(all, c.id, pages.map((p) => p.url)) };
  });
  const tools = { chromium: browserVersion, axe: PKG('axe-core').version, playwright: PKG('playwright').version, engine: JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, judged: !!judge };
  const failedRequests = [...failedHosts].sort((a, b) => b[1] - a[1]).map(([host, count]) => ({ host, count }));
  return { startUrl, testedAt: new Date().toISOString(), tools, failedRequests, pages: pages.map(({ url, title, ms }) => ({ url, title, ms })), criteria, findings: all };
}
