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
let base;
const server = http.createServer((req, res) => app(req, res));
await new Promise(r => server.listen(0, r));
base = `http://127.0.0.1:${server.address().port}`;
const app = createApp({ db: openDb(':memory:'), today: () => '2026-12-11', baseUrl: base });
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

  for (const p of ['/', '/guides/how-to-read-an-acord-25', '/guides/certificate-holder-vs-additional-insured', '/tools/coi-tracking-spreadsheet', '/guides/waiver-of-subrogation', '/guides/coi-expiration-tracking', '/guides/primary-and-non-contributory', '/guides/acord-25-vs-27-vs-28', '/guias/certificado-de-seguro-para-subcontratistas', '/for/property-managers', '/for/landlords']) {
    await page.goto(base + p); await noHScroll(p);
    if (p === '/') { await page.waitForLoadState('load'); check(await page.$$eval('img.shot', imgs => imgs.every(i => i.complete && i.naturalWidth > 0)), `${label}: landing screenshots load`); } await shot(p === '/' ? 'home' : 'guide');
  }

  // Free checker: upload a short-limits certificate (read in the browser; no request to /api/extract)
  let serverExtract = 0;
  page.on('request', r => { if (r.url().endsWith('/api/extract')) serverExtract++; });
  await page.goto(base + '/tools/coi-checker');
  await page.setInputFiles('#file', fx('low-limits.pdf'));
  await page.waitForSelector('#out .pill');
  check((await page.textContent('#out .pill')).includes('Non-compliant'), `${label}: checker flags low limits`);
  check((await page.textContent('#upMsg')).includes('in your browser'), `${label}: checker read the PDF locally`);
  check((await page.textContent('#out')).includes('$500,000; you require $1,000,000'), `${label}: checker explains shortfall`);
  check(await page.isVisible('#letter'), `${label}: checker drafts email`);
  check(serverExtract === 0, `${label}: checker did not upload the PDF`);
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
  check(await page.waitForSelector('#empty:not(.hidden)', { timeout: 5000 }).then(() => true, () => false), `${label}: empty state shown`);
  check((await page.textContent('#onboard')).includes('0 of 3'), `${label}: onboarding checklist shown`);
  await page.click('#loadSample');
  await page.waitForSelector('#sampleBar .warn-box');
  check((await page.$$('#vbody tr')).length === 6, `${label}: sample vendors loaded`);
  check((await page.textContent('#stats')).includes('Expired'), `${label}: sample dashboard has stats`);
  await shot('sample');
  await page.click('#clearSample');
  await page.waitForSelector('#empty:not(.hidden)');
  check(true, `${label}: sample data removed`);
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
  await page.waitForSelector('#letterDlg[open]');
  check((await page.inputValue('#l_subject')).includes('Updated certificate'), `${label}: renewal draft opened`);
  check((await page.getAttribute('#l_mailto', 'href')).startsWith('mailto:office%40example.com'), `${label}: mailto addressed to vendor`);
  check((await page.inputValue('#l_body')).includes('/u/'), `${label}: draft includes vendor upload link`);
  await shot('letter-dialog');
  await page.click('#letterDlg [data-close]');
  await page.click('#linkBtn');
  const link = await page.inputValue('#linkInput');
  const vp = await ctx.newPage();
  await vp.goto(link);
  await vp.waitForSelector('#content:not(.hidden)');
  check((await vp.textContent('#intro')).includes('Rivera Builders'), `${label}: upload page names the company`);
  await vp.setInputFiles('#file', fx('low-limits.pdf'));
  await vp.waitForSelector('#msg .pill');
  check((await vp.textContent('#msg')).includes('$500,000'), `${label}: vendor sees what to fix`);
  await vp.click('#endBox summary');
  await vp.setInputFiles('#docFile', fx('good.pdf'));
  await vp.waitForSelector('#docMsg .pill');
  check(true, `${label}: vendor uploads an endorsement`);
  check(await vp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no horizontal scroll on upload page`);
  if (shots) await vp.screenshot({ path: path.join(shots, `${label}-vendor-upload.png`), fullPage: true });
  await vp.click('[data-lang="es"]');
  check((await vp.textContent('h1')).includes('Suba su certificado de seguro') && (await vp.getAttribute('html', 'lang')) === 'es', `${label}: upload page switches to Spanish`);
  check((await vp.textContent('#reqs')).includes('Responsabilidad civil general'), `${label}: Spanish requirement list`);
  check(await vp.isVisible('#guideLink'), `${label}: Spanish guide linked from upload page`);
  await vp.click('[data-lang="en"]');
  await vp.close();
  // owner's latest certificate is now the vendor upload; re-open the owner's expired one for the rest of the flow
  await page.click('#vendorDlg [data-close]');
  await page.waitForSelector('#vbody tr');
  check((await page.textContent('#vbody')).includes('New upload: review'), `${label}: dashboard flags vendor upload`);
  await page.click('[data-open]');
  await page.waitForSelector('#certSection:not(.hidden)');
  await page.click('#editCert');
  // Fix the dates as if a renewal arrived
  for (const k of ['gl_exp', 'auto_exp', 'wc_exp']) await page.fill('#rf_' + k, '2027-06-01');
  for (const k of ['gl_occ', 'auto_csl', 'wc_el']) await page.fill('#rf_' + k, '1000000');
  await page.fill('#rf_gl_agg', '2000000');
  await page.check('[name=gl_addl]');
  await page.click('#reviewSave');
  await page.waitForFunction(() => document.querySelector('#vStatus')?.textContent.includes('Compliant'));
  check(true, `${label}: corrected certificate becomes compliant`);
  await page.click('#vendorDlg [data-close]');
  await page.waitForSelector('#vbody tr');
  check((await page.textContent('#vbody')).includes('Delta Plumbing'), `${label}: vendor in dashboard`);
  await page.setInputFiles('#csvFile', path.join(here, '..', 'web', 'downloads', 'coi-tracking-template.csv'));
  await page.waitForSelector('#banner .notice');
  check((await page.textContent('#banner')).includes('Added 2 vendors'), `${label}: CSV import adds vendors`);
  await page.waitForFunction(() => document.querySelectorAll('#vbody tr').length === 3);
  check(true, `${label}: imported vendors listed`);
  // duplicate suggestion: add a near-duplicate of an imported vendor
  await page.keyboard.press('n');
  await page.waitForSelector('#vendorDlg[open]');
  await page.fill('#v_name', 'Example Electric, L.L.C.');
  await page.click('#vSave');
  await page.waitForSelector('#certSection:not(.hidden)');
  await page.click('#vendorDlg [data-close]');
  await page.waitForSelector('#dupes [data-merge]');
  check((await page.textContent('#dupes')).includes('Possible duplicate'), `${label}: duplicate suggested`);
  await page.click('#dupes [data-merge]');
  await page.waitForFunction(() => !document.querySelector('#dupes [data-merge]'));
  check((await page.$$('#vbody tr')).length === 3, `${label}: duplicate merged`);
  await page.keyboard.press('/');
  check(await page.evaluate(() => document.activeElement.id === 'search'), `${label}: "/" focuses search`);
  await page.locator('#search').blur();
  await page.check('#selAll');
  await page.waitForSelector('#bulkBar:not(.hidden)');
  check((await page.textContent('#bulkCount')).includes('3 selected'), `${label}: select all selects visible vendors`);
  await page.click('#bulkCopy');
  await page.waitForFunction(() => /Copied \d email/.test(document.querySelector('#bulkMsg')?.textContent || '') || document.querySelectorAll('#vbody tr').length);
  await page.click('#bulkClear');
  check(await page.isHidden('#bulkBar'), `${label}: bulk bar clears`);
  await noHScroll('dashboard'); await shot('dashboard');
  await page.click('#openChase');
  await page.waitForSelector('#chaseDlg[open]');
  check((await page.textContent('#chaseList')).includes('Example Plumbing Inc'), `${label}: chase list shows non-compliant vendor`);
  check((await page.getAttribute('#chaseList [data-mail]', 'href')).includes('%2Fu%2F'), `${label}: chase email has upload link`);
  await page.click('#chaseList [data-copy]').catch(() => {});
  await page.waitForFunction(() => /requested/.test(document.querySelector('#chaseList .card').textContent));
  check(true, `${label}: copying marks vendor requested`);
  await noHScroll('chase list'); await shot('chase');
  await page.click('#chaseDlg [data-close]');
  // project with stricter requirements
  await page.click('#openReqs');
  await page.selectOption('#r_scope', 'new');
  await page.fill('#r_name', 'Hospital');
  await page.fill('#r_umb_occ', '10000000');
  await page.click('#reqForm button.btn:not(.danger)');
  await page.waitForSelector('#projFilter:not(.hidden)');
  await page.click('[data-open]');
  await page.waitForSelector('#certSection:not(.hidden)');
  const delta = await page.$$eval('[data-open]', b => b.length);
  await page.click('#vendorDlg [data-close]');
  await page.fill('#search', 'Delta');
  await page.click('[data-open]');
  await page.waitForSelector('#certSection:not(.hidden)');
  await page.click('#vDetails summary');
  await page.selectOption('#v_project', { label: 'Hospital' });
  await page.click('#vSave');
  await page.waitForFunction(() => document.querySelector('#vStatus').textContent.includes('Umbrella'));
  check((await page.textContent('#vStatus')).includes('Non-compliant'), `${label}: project requirements applied (${delta} vendors)`);
  await page.selectOption('#docKind', 'ai');
  await page.setInputFiles('#docFile', fx('good.pdf'));
  await page.waitForFunction(() => document.querySelector('#docs').textContent.includes('Additional insured endorsement'));
  check((await page.textContent('#vStatus')).includes('endorsement on file'), `${label}: endorsement attached and noted`);
  await page.click('#activityBox summary');
  check((await page.textContent('#activity')).includes('Document attached'), `${label}: activity log shows endorsement`);
  await noHScroll('vendor dialog'); await shot('vendor-project');
  await page.click('#vendorDlg [data-close]');
  await page.goto(base + '/app/report.html');
  await page.waitForSelector('#out table');
  check((await page.textContent('#out')).includes('Needs action now'), `${label}: printable report renders`);
  await noHScroll('report'); await shot('report');
  // keyboard: the PDF picker on the checker is reachable by Tab
  await page.goto(base + '/tools/coi-checker');
  let reached = false;
  for (let i = 0; i < 20 && !reached; i++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.id === 'file'); }
  check(reached, `${label}: file picker reachable by keyboard`);
  // account: change password, then delete the account
  await page.goto(base + '/app/');
  await page.waitForSelector('#account');
  await page.click('#account');
  await page.waitForSelector('#digestRow:not(.hidden)');
  await page.click('#digestPreview');
  check((await page.textContent('#digestText')).includes('Weekly certificate summary'), `${label}: digest preview`);
  await page.fill('#pw_current', 'longenough'); await page.fill('#pw_next', 'evenlonger1');
  await page.click('#pwForm button');
  await page.waitForFunction(() => document.querySelector('#pwMsg').textContent.includes('Password changed'));
  check(true, `${label}: password changed`);
  await page.fill('#inv_email', `office-${label}@example.com`);
  await page.click('#inviteForm button');
  await page.waitForSelector('#invLink');
  const invite = await page.inputValue('#invLink');
  await shot('account');
  {
    const mctx = await browser.newContext({ viewport });
    const mp = await mctx.newPage();
    mp.on('pageerror', e => errors.push('member: ' + e.message));
    await mp.goto(invite.replace(/^https?:\/\/[^/]+/, base));
    await mp.waitForFunction(() => document.querySelector('#authTitle').textContent.startsWith('Join'));
    check((await mp.inputValue('#email')) === `office-${label}@example.com`, `${label}: invite prefills email`);
    await mp.fill('#password', 'memberpass1');
    await mp.click('#authBtn');
    await mp.waitForSelector('#vbody tr');
    check((await mp.textContent('#vbody')).includes('Delta Plumbing'), `${label}: member sees the team's vendors`);
    check(!(await mp.$('#onboard .onboard')), `${label}: no owner onboarding for member`);
    await mp.click('#openReqs');
    check(await mp.isVisible('#r_memberNote') && await mp.isDisabled('#r_gl_occ'), `${label}: member requirements are read-only`);
    await mctx.close();
  }
  await page.click('#acctDlg [data-close]'); await page.click('#account');
  await page.waitForFunction(() => document.querySelector('#team').textContent.includes('member'));
  check(true, `${label}: owner sees member in team list`);
  await page.click('#acctDlg details summary');
  await page.fill('#del_pw', 'evenlonger1');
  await page.click('#delForm button');
  await page.waitForURL(u => u.pathname === '/');
  check(true, `${label}: account deleted`);
  check(errors.length === 0, `${label}: no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
// Forward-by-email intake (enabled just for this block)
{
  process.env.INBOUND_DOMAIN = 'in.example.com'; process.env.INBOUND_SECRET = 'e2e-secret';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('dialog', d => d.accept());
  await page.goto(base + '/app/');
  await page.fill('#company', 'Mail Co'); await page.fill('#email', 'mail@example.com'); await page.fill('#password', 'longenough');
  await page.click('#authBtn'); await page.waitForSelector('#dash:not(.hidden)');
  await page.evaluate(() => fetch('/api/vendors', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Quick Paint' }) }));
  await page.click('#account'); await page.waitForSelector('#inboundRow:not(.hidden)');
  const address = await page.inputValue('#inboundAddr');
  check(/^certs\+[a-f0-9]+@in\.example\.com$/.test(address), 'email intake: address shown in Account');
  await page.click('#acctDlg [data-close]');
  const res = await fetch(base + '/api/inbound', { method: 'POST', headers: { 'content-type': 'application/json', 'x-inbound-secret': 'e2e-secret' }, body: JSON.stringify({ to: address, from: 'agent@insure.example', subject: 'COI', attachments: [{ filename: 'qp.pdf', content: fs.readFileSync(fx('low-limits.pdf')).toString('base64') }] }) });
  check((await res.json()).unmatched === 1, 'email intake: unmatched sender goes to inbox');
  await page.reload(); await page.waitForSelector('#weekly button');
  check((await page.textContent('#weekly')).includes('1 emailed certificate to assign'), 'email intake: dashboard chip');
  await page.click('#weekly button'); await page.waitForSelector('#inboxDlg[open] [data-assign]');
  await page.click('#inboxDlg [data-assign]');
  await page.waitForFunction(() => document.querySelector('#inboxList').textContent.includes('Nothing waiting'));
  await page.click('#inboxDlg [data-close]');
  await page.waitForFunction(() => document.querySelector('#vbody').textContent.includes('New upload: review'));
  check(true, 'email intake: assigned certificate shows on the vendor');
  await page.click('#openChase'); await page.waitForSelector('#chaseDlg[open]');
  check((await page.textContent('#chaseList')).includes('waiting for your review') && !(await page.$('#chaseList [data-mail]')), 'email intake: chase list shows pending upload instead of an email');
  await page.click('#chaseDlg [data-close]');
  await page.click('[data-open]'); await page.waitForSelector('#reviewPending');
  check((await page.textContent('#vStatus')).includes('No certificate'), 'email intake: pending upload does not count yet');
  await page.click('#reviewPending'); await page.click('#reviewSave');
  await page.waitForFunction(() => !document.querySelector('#reviewPending') && document.querySelector('#vStatus').textContent.includes('Non-compliant'));
  check(true, 'email intake: reviewed upload now counts');
  await page.click('#vendorDlg [data-close]');
  await ctx.close();
  delete process.env.INBOUND_DOMAIN; delete process.env.INBOUND_SECRET;
}

// No-signup demo from the landing page
for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(base + '/');
  await page.click('a[href="/app/?demo=1"]');
  await page.waitForSelector('#sampleBar .warn-box');
  check((await page.textContent('#sampleBar')).includes('This is a demo'), `demo ${viewport.width}: banner shown`);
  check((await page.$$('#vbody tr')).length === 6, `demo ${viewport.width}: sample vendors loaded`);
  check(!(await page.$('#onboard .onboard')), `demo ${viewport.width}: no onboarding checklist`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `demo ${viewport.width}: no horizontal scroll`);
  await page.click('#demoSignup');
  await page.waitForSelector('#auth:not(.hidden)');
  check((await page.textContent('#authTitle')).includes('Create your free account'), `demo ${viewport.width}: CTA leads to signup`);
  check(errs.length === 0, `demo ${viewport.width}: no page errors ${errs.join(' | ')}`);
  await ctx.close();
}

// Hostile data: HTML in every user-, vendor- and PDF-derived field must render as text everywhere.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const evil = n => `<img id="pwn${n}" src=x onerror="window.pwned=1">`;
  await page.goto(base + '/app/');
  await page.fill('#company', evil(1)); await page.fill('#email', 'xss@example.com'); await page.fill('#password', 'longenough');
  await page.click('#authBtn');
  await page.waitForSelector('#dash:not(.hidden)');
  const post = (path, body) => page.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json(), [path, body]);
  const proj = await post('/api/projects', { name: evil(2) });
  const v = await post('/api/vendors', { name: evil(3), trade: evil(4), contact: evil(5), email: 'x@example.org', notes: evil(6), project_id: proj.id });
  await post(`/api/vendors/${v.id}/certs/manual`, { fields: { insured: evil(7), producer: evil(8), holder: evil(9), gl_exp: '2026-01-01', gl_occ: 1000 } });
  await post(`/api/vendors/${v.id}/requested`, {});
  await post(`/api/vendors/${v.id}/requested`, {});
  const v2 = await post('/api/vendors', { name: evil(3) + ' LLC', email: 'x@example.org' });
  const bad = await post('/api/team/invites', { email: '"><img/id=pwn10/src=x>@example.org' });
  check(/valid email/.test(bad.error || ''), 'xss: email with HTML characters rejected');
  const inv = await post('/api/team/invites', { email: 'office@example.org' });
  const pwned = () => page.evaluate(() => !!document.querySelector('[id^="pwn"]') || !!window.pwned);
  await page.reload(); await page.waitForSelector('#vbody tr');
  check(!(await pwned()), 'xss: dashboard (vendors, project filter, duplicates, chips)');
  await page.click(`[data-open="${v.id}"]`); await page.waitForSelector('#certSection:not(.hidden)');
  await page.click('#activityBox summary');
  check(!(await pwned()), 'xss: vendor dialog (status, history, activity, merge list)');
  await page.click('#editCert'); check(!(await pwned()), 'xss: review form');
  await page.click('#draftBtn'); await page.waitForSelector('#letterDlg[open]');
  check(!(await pwned()), 'xss: letter dialog');
  await page.click('#letterDlg [data-close]'); await page.click('#vendorDlg [data-close]');
  await page.click('#openChase'); await page.waitForSelector('#chaseDlg[open]');
  check(!(await pwned()), 'xss: chase list (incl. producer nudge)');
  await page.click('#chaseDlg [data-close]');
  await page.click('#account'); await page.waitForFunction(() => document.querySelector('#team li'));
  check(!(await pwned()), 'xss: account / team list');
  await page.click('#acctDlg [data-close]');
  await page.click('#openReqs'); check(!(await pwned()), 'xss: requirements scopes');
  await page.goto(base + '/app/report.html'); await page.waitForSelector('#out table');
  check(!(await pwned()), 'xss: printable report');
  const link = await page.evaluate(async id => (await (await fetch(`/api/vendors/${id}/upload-link`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json()).url, v.id);
  await page.goto(base + new URL(link).pathname); await page.waitForSelector('#content:not(.hidden)');
  check(!(await pwned()), 'xss: vendor upload page');
  if (inv.url) { await page.goto(base + new URL(inv.url).pathname + new URL(inv.url).search); await page.waitForTimeout(300); check(!(await pwned()), 'xss: invite join page'); }
  check(errors.length === 0, `xss: no page errors ${errors.join(' | ')}`);
  check(!!v2.id, 'xss: setup ok');
  await ctx.close();
}
// Accessibility audit: every visible control has an accessible name, images have alt, one h1.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('dialog', d => d.accept());
  const audit = () => page.evaluate(() => {
    const problems = [];
    const visible = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length > 0 || el.classList.contains('sr-only'); };
    const nameOf = el => {
      if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
      const lb = el.getAttribute('aria-labelledby'); if (lb) return lb.split(' ').map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
      if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return l.textContent.trim(); }
      const wrap = el.closest('label'); if (wrap) return wrap.textContent.trim();
      return '';
    };
    for (const el of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
      if (!visible(el) && !el.closest('dialog[open]')) continue;
      if (el.closest('dialog') && !el.closest('dialog[open]')) continue;
      if (!nameOf(el)) problems.push(`unlabeled ${el.tagName.toLowerCase()}#${el.id || '?'}`);
    }
    for (const el of document.querySelectorAll('button, a[href]')) {
      if (!visible(el) || (el.closest('dialog') && !el.closest('dialog[open]'))) continue;
      if (!(el.textContent.trim() || el.getAttribute('aria-label') || el.querySelector('img[alt]:not([alt=""])'))) problems.push(`nameless ${el.tagName.toLowerCase()} ${el.outerHTML.slice(0, 60)}`);
    }
    for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) problems.push(`img without alt ${img.src}`);
    const h1 = [...document.querySelectorAll('h1')].filter(visible).length;
    if (h1 > 1) problems.push(`${h1} visible h1`);
    if (!document.documentElement.lang) problems.push('no lang');
    return problems;
  });
  for (const p of ['/', '/tools/coi-checker', '/tools/coi-request-letter', '/tools/coi-tracking-spreadsheet', '/guides/how-to-read-an-acord-25', '/for/property-managers', '/for/landlords', '/app/']) {
    await page.goto(base + p);
    const probs = await audit();
    check(!probs.length, `a11y: ${p} ${probs.join('; ')}`);
  }
  await page.fill('#company', 'A11y Co'); await page.fill('#email', 'a11y@example.com'); await page.fill('#password', 'longenough');
  await page.click('#authBtn'); await page.waitForSelector('#loadSample'); await page.click('#loadSample'); await page.waitForSelector('#vbody tr');
  check(!(await audit()).length, `a11y: dashboard ${(await audit()).join('; ')}`);
  await page.click('[data-open]'); await page.waitForSelector('#certSection:not(.hidden)'); await page.click('#editCert');
  await page.click('#vDetails summary');
  check(!(await audit()).length, `a11y: vendor dialog ${(await audit()).join('; ')}`);
  await page.click('#vendorDlg [data-close]');
  for (const [btn, dlg] of [['#openChase', '#chaseDlg'], ['#openReqs', '#reqDlg'], ['#account', '#acctDlg']]) {
    await page.click(btn); await page.waitForSelector(dlg + '[open]');
    const probs = await audit();
    check(!probs.length, `a11y: ${dlg} ${probs.join('; ')}`);
    await page.click(dlg + ' [data-close]');
  }
  const link = await page.evaluate(async () => (await (await fetch('/api/chase')).json()).vendors[0].uploadUrl);
  await page.goto(base + new URL(link).pathname); await page.waitForSelector('#content:not(.hidden)');
  check(!(await audit()).length, `a11y: vendor upload page ${(await audit()).join('; ')}`);
  await page.goto(base + '/app/report.html'); await page.waitForSelector('#out table');
  check(!(await audit()).length, `a11y: report ${(await audit()).join('; ')}`);
  await ctx.close();
}
await browser.close();
server.close();
if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all browser checks passed');
