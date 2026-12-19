import assert from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { Browser, BrowserType } from 'playwright';
import { launchChromiumWith, stubExternalAssets } from '../../../shared/browser.ts';
import { readConfig } from '../src/config.ts';
import { open } from '../src/db.ts';
import {
  BUSINESS_FACTS,
  checkLegal,
  formatOpenItems,
  LEGAL_PAGES,
  LegalNotFinalError,
  renderLegalMarkdown,
  scanLegalPage,
  type LegalSlug,
} from '../src/legal.ts';
import * as pages from '../src/pages.ts';
import { create } from '../src/server.ts';

let chromium: BrowserType | null = null;
try { ({ chromium } = await import('playwright')); } catch { chromium = null; }

const SERVER_ROOT = path.join(import.meta.dirname, '..');
const REAL_LEGAL_DIR = path.join(SERVER_ROOT, 'legal');

const FULL_FACTS: Record<string, string> = {
  BUSINESS_NAME: 'Squire Labs LLC',
  BUSINESS_FICTITIOUS_NAME_REG: 'G26000012345',
  BUSINESS_ADDRESS: '123 Main St, Tampa, FL 33602',
  BUSINESS_STATE: 'Delaware',
  BUSINESS_LAUNCH_DATE: 'June 1, 2026',
  SUPPORT_EMAIL: 'help@deckwright.example',
  PUBLIC_URL: 'https://deckwright.example',
};

const CLEAN_FIXTURE: Record<LegalSlug, string> = {
  terms: [
    '<!-- DRAFT FIXTURE -->',
    '# Terms of Sale',
    '',
    'Last updated: {{LAUNCH_DATE}}',
    '',
    'Agreement between you and {{COMPANY}}, a {{STATE}} LLC (registration no. {{FICTITIOUS_NAME_REG}}), on {{SITE}}.',
    '',
    '## Refunds and Privacy',
    '',
    'See the [refund policy]({{SITE}}/refunds) and [privacy policy]({{SITE}}/privacy).',
    '',
    '## Contact',
    '',
    'Contact: {{EMAIL}}, {{COMPANY}}, {{ADDRESS}}.',
  ].join('\n'),
  refunds: [
    '<!-- DRAFT FIXTURE -->',
    '# Refunds and redraws',
    '',
    '## Refunds',
    '',
    'Full refund within **90 days** of purchase. Email {{EMAIL}}.',
  ].join('\n'),
  'plan-disclaimer': [
    '<!-- DRAFT FIXTURE -->',
    '# Plan disclaimer',
    '',
    'Not engineered. Questions: {{EMAIL}}.',
  ].join('\n'),
  privacy: [
    '<!-- DRAFT FIXTURE -->',
    '# Privacy policy',
    '',
    'Last updated: {{LAUNCH_DATE}}',
    '',
    '{{COMPANY}} runs {{SITE}}. Contact: {{EMAIL}}, {{ADDRESS}}.',
  ].join('\n'),
};

const DRAFT_FIXTURE: Record<LegalSlug, string> = {
  terms: [
    '<!-- DRAFT FIXTURE -->',
    '# Terms of Sale',
    '',
    'Last updated: {{LAUNCH_DATE}}',
    '',
    'Agreement between you and {{COMPANY}}, a {{STATE}} LLC (registration no. {{FICTITIOUS_NAME_REG}}) [[Lawyer: confirm entity name]], on {{SITE}}.',
    '',
    '## 1. Limits',
    '',
    '- Limit [[30]] sets per day.',
    '- [[Sales tax: confirm with accountant.]]',
    '- See the [refund policy]({{SITE}}/refunds).',
    '',
    '## 2. Disputes',
    '',
    '[[Lawyer: confirm venue for {{STATE}}.',
    '',
    'Owner: check small-claims carve-out.]]',
    '',
    'Contact: {{EMAIL}}, {{COMPANY}}, {{ADDRESS}}.',
  ].join('\n'),
  refunds: [
    '<!-- DRAFT FIXTURE -->',
    '# Refunds and redraws',
    '',
    '## Refunds',
    '',
    'You get a full refund within **[[90]] days** of purchase.',
    '',
    'No mind-change refunds. [[Owner: decide on 7-day grace window.]]',
  ].join('\n'),
  'plan-disclaimer': CLEAN_FIXTURE['plan-disclaimer'],
  privacy: [
    '<!-- DRAFT FIXTURE -->',
    '# Privacy policy',
    '',
    'Last updated: {{LAUNCH_DATE}}',
    '',
    '{{COMPANY}} keeps records for [[7]] years. [[Lawyer: confirm state privacy thresholds.]]',
    '',
    'Contact: {{EMAIL}}, {{ADDRESS}}.',
  ].join('\n'),
};

function makeFixtureLegalDir(
  overrides: Partial<Record<LegalSlug, string>> = {},
  base: Record<LegalSlug, string> = CLEAN_FIXTURE,
): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-legal-fixture-'));
  for (const [slug, file] of Object.entries(LEGAL_PAGES) as [LegalSlug, string][]) {
    fs.writeFileSync(path.join(dir, file), overrides[slug] ?? base[slug]);
  }
  return dir;
}

function makeResolvedLegalDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-legal-resolved-'));
  for (const file of Object.values(LEGAL_PAGES)) {
    const src = fs.readFileSync(path.join(REAL_LEGAL_DIR, file), 'utf8');
    const resolved = src
      .replace(/\[\[(\d+|THREE)\]\]/g, '$1')
      .replace(/^\s*-\s*\[\[[\s\S]*?\]\]\s*\n/gm, '')
      .replace(/[ \t]*\[\[[\s\S]*?\]\][ \t]*/g, ' ')
      .replace(/[ \t]+([,.;:])/g, '$1')
      .replace(/^[ \t]+|[ \t]+$/gm, '');
    fs.writeFileSync(path.join(dir, file), resolved);
  }
  return dir;
}

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = http.createServer();
    s.listen(0, () => {
      const p = (s.address() as AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
}

function stripTags(html: string): string {
  return html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
}

test('repository legal files have no unmarked bracketed notes', () => {
  for (const [slug, file] of Object.entries(LEGAL_PAGES) as [LegalSlug, string][]) {
    const src = fs.readFileSync(path.join(REAL_LEGAL_DIR, file), 'utf8');
    const nonComments = src.split('\n').filter((l) => !/^<!--/.test(l)).join('\n');
    const withoutNotes = nonComments.replace(/\[\[[\s\S]*?\]\]/g, '');
    const withoutLinks = withoutNotes.replace(/\[[^\[\]\n]+\]\([^)\s]+\)/g, '');
    assert.doesNotMatch(withoutLinks, /[\[\]]/, `stray bracket left in ${slug} (${file})`);
  }
});

test('business facts fill in everywhere they appear and escape HTML safely', () => {
  const dir = makeFixtureLegalDir({}, DRAFT_FIXTURE);
  try {
    const cfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '0' });
    const termsHtml = pages.legal('terms', LEGAL_PAGES.terms, cfg);
    const privacyHtml = pages.legal('privacy', LEGAL_PAGES.privacy, cfg);

    assert.match(termsHtml, /Last updated: June 1, 2026/);
    assert.match(termsHtml, /Squire Labs LLC/);
    assert.match(termsHtml, /Delaware LLC/);
    assert.match(termsHtml, /G26000012345/);
    assert.match(termsHtml, /123 Main St, Tampa, FL 33602/);
    assert.match(termsHtml, /confirm venue for Delaware\./);
    assert.match(termsHtml, /<a href="https:\/\/deckwright\.example\/refunds">refund policy<\/a>/);
    assert.doesNotMatch(termsHtml, /\{\{[A-Z_]+\}\}/);

    assert.match(privacyHtml, /Last updated: June 1, 2026/);
    assert.match(privacyHtml, /Squire Labs LLC/);
    assert.match(privacyHtml, /123 Main St, Tampa, FL 33602/);
    assert.doesNotMatch(privacyHtml, /\{\{[A-Z_]+\}\}/);

    const specialCfg = readConfig({
      ...FULL_FACTS,
      LEGAL_DIR: dir,
      BUSINESS_NAME: 'Smith & <Sons> [[LLC]] [FL]',
      LEGAL_FINAL: '0',
    });
    const escaped = pages.legal('privacy', LEGAL_PAGES.privacy, specialCfg);
    assert.match(escaped, /Smith &amp; &lt;Sons&gt; \[\[LLC\]\] \[FL\]/);
    assert.doesNotMatch(escaped, /<mark class="review-note">LLC<\/mark>/);
    assert.doesNotMatch(escaped, /<mark class="review-note">FL<\/mark>/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('draft mode highlights single, legacy, and multi-paragraph notes and missing facts; final mode strips all notes', () => {
  const dir = makeFixtureLegalDir({}, DRAFT_FIXTURE);
  try {
    const draftCfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '0' });
    const termsDraft = pages.legal('terms', LEGAL_PAGES.terms, draftCfg);
    assert.match(termsDraft, /class="draft"/);
    assert.match(termsDraft, /<mark class="review-note">Lawyer: confirm entity name<\/mark>/);
    assert.match(termsDraft, /<mark class="review-note">30<\/mark>/);
    assert.match(termsDraft, /<p><mark class="review-note">Lawyer: confirm venue for Delaware\.<\/mark><\/p>/);
    assert.match(termsDraft, /<p><mark class="review-note">Owner: check small-claims carve-out\.<\/mark><\/p>/);
    assert.doesNotMatch(stripTags(termsDraft), /[\[\]]/);

    const refundsDraft = pages.legal('refunds', LEGAL_PAGES.refunds, draftCfg);
    assert.match(refundsDraft, /<b><mark class="review-note">90<\/mark> days<\/b>/);
    assert.match(refundsDraft, /<mark class="review-note">Owner: decide on 7-day grace window\.<\/mark>/);

    const missingCfg = readConfig({ LEGAL_DIR: dir, LEGAL_FINAL: '0' });
    const missingTerms = pages.legal('terms', LEGAL_PAGES.terms, missingCfg);
    assert.match(missingTerms, /<mark class="review-note review-missing">Missing: LLC name<\/mark>/);
    assert.match(missingTerms, /<mark class="review-note review-missing">Missing: launch date<\/mark>/);
    assert.doesNotMatch(missingTerms, /\[Squire Labs LLC\]/);

    const multiParagraph = '[[Lawyer: confirm venue.\n\nOwner: check state.]]';
    const multiItems = scanLegalPage('terms', multiParagraph, draftCfg);
    assert.equal(multiItems.length, 1);
    const multiRendered = renderLegalMarkdown(multiParagraph, draftCfg);
    assert.equal(
      multiRendered.html,
      '<p><mark class="review-note">Lawyer: confirm venue.</mark></p>\n<p><mark class="review-note">Owner: check state.</mark></p>',
    );

    const legacyMulti = '[Lawyer: confirm venue.\n\nOwner: check state.]';
    assert.equal(scanLegalPage('terms', legacyMulti, draftCfg).length, 1);
    assert.equal(
      renderLegalMarkdown(legacyMulti, draftCfg).html,
      '<p><mark class="review-note">Lawyer: confirm venue.</mark></p>\n<p><mark class="review-note">Owner: check state.</mark></p>',
    );

    const finalCfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '1' });
    const sample = [
      '# Sample Terms',
      '',
      '- Keep this item.',
      '- [[Lawyer: remove this whole bullet.]]',
      '- [Legacy: remove this bullet too.]',
      'No refunds [[lawyer: check auto-renewal]]. Limit [[30]] per day. See [refunds]({{SITE}}/refunds).',
      'Venue [Lawyer: confirm venue].',
      '[[Multi-para note part 1.',
      '',
      'Multi-para note part 2.]]',
      'Within **[[90]] days** of purchase.',
    ].join('\n');
    const renderedFinal = renderLegalMarkdown(sample, finalCfg);
    assert.doesNotMatch(renderedFinal.html, /review-note/);
    assert.doesNotMatch(renderedFinal.html, /remove this whole bullet/);
    assert.doesNotMatch(renderedFinal.html, /remove this bullet too/);
    assert.doesNotMatch(renderedFinal.html, /check auto-renewal/);
    assert.doesNotMatch(renderedFinal.html, /confirm venue/);
    assert.doesNotMatch(renderedFinal.html, /Multi-para note/);
    assert.doesNotMatch(renderedFinal.html, /<li>\s*<\/li>/);
    assert.match(renderedFinal.html, /No refunds\./);
    assert.match(renderedFinal.html, /<a href="https:\/\/deckwright\.example\/refunds">refunds<\/a>/);
    assert.doesNotMatch(stripTags(renderedFinal.html), /[\[\]]/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('final mode refuses to start while any reviewer note remains and names page and note', async () => {
  const dir = makeFixtureLegalDir({}, DRAFT_FIXTURE);
  try {
    const cfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '1' });
    const check = checkLegal(cfg);
    assert.equal(check.ok, false);
    assert.equal(check.items.length, 8);
    const listing = formatOpenItems(check.items);
    assert.match(listing, /^terms:\d+ .*Lawyer: confirm entity name/m);
    assert.match(listing, /^terms:\d+ .*note: 30$/m);
    assert.match(listing, /^terms:\d+ .*Lawyer: confirm venue for Delaware\. Owner: check small-claims carve-out\./m);
    assert.match(listing, /^refunds:\d+ .*Owner: decide on 7-day grace window\./m);
    assert.match(listing, /^privacy:\d+ .*Lawyer: confirm state privacy thresholds\./m);

    const db = open(fs.mkdtempSync(path.join(os.tmpdir(), 'dw-db-')));
    await assert.rejects(
      () => create({ db, config: cfg, stripe: null }),
      (err: unknown) => {
        assert.ok(err instanceof LegalNotFinalError);
        assert.match(err.message, /LEGAL_FINAL=1/);
        assert.match(err.message, /terms:/);
        assert.match(err.message, /refunds:/);
        assert.match(err.message, /privacy:/);
        assert.match(err.message, /Sales tax: confirm with accountant/);
        return true;
      },
    );
    db.close();

    const port = await freePort();
    const proc = spawnSync(process.execPath, ['--no-warnings', 'src/server.ts'], {
      cwd: SERVER_ROOT,
      env: {
        ...process.env,
        ...FULL_FACTS,
        LEGAL_DIR: dir,
        PORT: String(port),
        DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'dw-srv-refuse-')),
        PERMIT_CHECKS: '0',
        STRIPE_SECRET_KEY: '',
        LEGAL_FINAL: '1',
      },
      encoding: 'utf8',
      timeout: 15000,
    });
    assert.notEqual(proc.status, 0);
    assert.match(proc.stderr, /Cannot start with LEGAL_FINAL=1/);
    assert.match(proc.stderr, /terms:\d+.*Sales tax: confirm with accountant/);
    assert.match(proc.stderr, /refunds:\d+.*Owner: decide on 7-day grace window/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('final mode refuses legacy single-bracket reviewer notes in check and server startup', async () => {
  const dir = makeFixtureLegalDir({
    terms: `${CLEAN_FIXTURE.terms}\n\n[Lawyer: confirm venue]\n`,
  });
  try {
    const cfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '1' });
    const check = checkLegal(cfg);
    assert.equal(check.ok, false);
    assert.equal(check.items.length, 1);
    assert.match(formatOpenItems(check.items), /^terms:\d+ .*note: Lawyer: confirm venue$/);

    const cliCheck = spawnSync(process.execPath, ['scripts/legal-check.ts'], {
      cwd: SERVER_ROOT,
      env: { ...process.env, ...FULL_FACTS, LEGAL_DIR: dir },
      encoding: 'utf8',
    });
    assert.equal(cliCheck.status, 1);
    assert.match(cliCheck.stdout, /terms:\d+ .*note: Lawyer: confirm venue/);

    const db = open(fs.mkdtempSync(path.join(os.tmpdir(), 'dw-db-legacy-')));
    await assert.rejects(() => create({ db, config: cfg, stripe: null }), LegalNotFinalError);
    db.close();

    const port = await freePort();
    const srv = spawnSync(process.execPath, ['--no-warnings', 'src/server.ts'], {
      cwd: SERVER_ROOT,
      env: {
        ...process.env,
        ...FULL_FACTS,
        LEGAL_DIR: dir,
        PORT: String(port),
        DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'dw-srv-legacy-')),
        PERMIT_CHECKS: '0',
        STRIPE_SECRET_KEY: '',
        LEGAL_FINAL: '1',
      },
      encoding: 'utf8',
      timeout: 15000,
    });
    assert.notEqual(srv.status, 0);
    assert.match(srv.stderr, /terms:\d+.*Lawyer: confirm venue/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('final mode refuses when any single business fact is empty', async () => {
  const cleanDir = makeFixtureLegalDir();
  try {
    for (const fact of BUSINESS_FACTS) {
      const env: Record<string, string> = {
        ...FULL_FACTS,
        LEGAL_DIR: cleanDir,
        LEGAL_FINAL: '1',
        [fact.envVar]: '',
      };
      const cfg = readConfig(env);
      const check = checkLegal(cfg);
      assert.equal(check.ok, false, `expected failure when ${fact.envVar} is empty`);
      const text = formatOpenItems(check.items);
      assert.match(text, new RegExp(`terms:\\d+ .*missing business fact: ${fact.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(${fact.envVar}\\)`));

      const db = open(fs.mkdtempSync(path.join(os.tmpdir(), 'dw-db-fact-')));
      await assert.rejects(() => create({ db, config: cfg, stripe: null }), LegalNotFinalError);
      db.close();
    }
  } finally {
    fs.rmSync(cleanDir, { recursive: true, force: true });
  }
});

test('final mode with resolved notes and all business facts serves clean pages with no brackets or banner', async () => {
  const resolvedDir = makeResolvedLegalDir();
  const port = await freePort();
  const base = `http://localhost:${port}`;
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-srv-final-'));

  const env: Record<string, string> = {
    ...FULL_FACTS,
    LEGAL_DIR: resolvedDir,
    LEGAL_FINAL: '1',
    PORT: String(port),
    PUBLIC_URL: base,
    DATA_DIR: dataDir,
    PERMIT_CHECKS: '0',
    STRIPE_SECRET_KEY: '',
  };

  const check = checkLegal(readConfig(env));
  assert.equal(check.ok, true);
  assert.equal(check.items.length, 0);

  const cliPass = spawnSync(process.execPath, ['scripts/legal-check.ts'], {
    cwd: SERVER_ROOT,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  assert.equal(cliPass.status, 0);
  assert.match(cliPass.stdout, /ready for final/);

  const srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: SERVER_ROOT,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    let healthy = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + '/healthz')).ok) { healthy = true; break; }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(healthy, 'final-mode server should start cleanly');

    for (const slug of Object.keys(LEGAL_PAGES) as LegalSlug[]) {
      const res = await fetch(`${base}/${slug}`);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.doesNotMatch(html, /class="draft"/, `${slug} should have no draft banner`);
      assert.doesNotMatch(html, /Draft for attorney review/, `${slug} should have no draft copy`);
      assert.doesNotMatch(html, /class="review-note/, `${slug} should have no review notes`);
      const visible = stripTags(html);
      assert.doesNotMatch(visible, /[\[\]]/, `${slug} should have no square brackets in visible text`);
      assert.doesNotMatch(visible, /\{\{/, `${slug} should have no unresolved placeholders`);
    }

    const termsHtml = await (await fetch(`${base}/terms`)).text();
    assert.match(termsHtml, /June 1, 2026/);
    assert.match(termsHtml, /Squire Labs LLC/);
    assert.match(termsHtml, /G26000012345/);
    assert.match(termsHtml, /123 Main St, Tampa, FL 33602/);
    assert.match(termsHtml, /Delaware/);

    const privacyHtml = await (await fetch(`${base}/privacy`)).text();
    assert.match(privacyHtml, /June 1, 2026/);
    assert.match(privacyHtml, /Squire Labs LLC/);
    assert.match(privacyHtml, /123 Main St, Tampa, FL 33602/);
  } finally {
    srv.kill();
    fs.rmSync(resolvedDir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('legal-check CLI lists open items one line each and exits 0 with --list, 1 without', () => {
  const dir = makeFixtureLegalDir({}, DRAFT_FIXTURE);
  try {
    const env = { ...process.env, ...FULL_FACTS, LEGAL_DIR: dir };
    const listRun = spawnSync(process.execPath, ['scripts/legal-check.ts', '--list'], {
      cwd: SERVER_ROOT,
      env,
      encoding: 'utf8',
    });
    assert.equal(listRun.status, 0);
    const lines = listRun.stdout.trim().split('\n');
    assert.equal(lines.length, 8);
    assert.ok(lines.every((l) => /^(terms|refunds|plan-disclaimer|privacy):\d+ /.test(l)));

    const checkRun = spawnSync(process.execPath, ['scripts/legal-check.ts'], {
      cwd: SERVER_ROOT,
      env,
      encoding: 'utf8',
    });
    assert.equal(checkRun.status, 1);
    assert.equal(checkRun.stdout.trim().split('\n').length, 8);
    assert.match(checkRun.stderr, /not ready for final: 8 open items/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('draft mode at 390px renders highlighted notes and filled business facts with no overflow', { skip: !chromium && 'playwright not installed' }, async () => {
  assert.ok(chromium);
  const dir = makeFixtureLegalDir({}, DRAFT_FIXTURE);
  const port = await freePort();
  const base = `http://localhost:${port}`;
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-ui-legal-'));
  const srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: SERVER_ROOT,
    env: {
      ...process.env,
      ...FULL_FACTS,
      LEGAL_DIR: dir,
      PORT: String(port),
      PUBLIC_URL: base,
      DATA_DIR: dataDir,
      PERMIT_CHECKS: '0',
      STRIPE_SECRET_KEY: '',
      LEGAL_FINAL: '0',
    },
    stdio: 'ignore',
  });
  let browser: Browser | null = null;
  try {
    browser = await launchChromiumWith(chromium);
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch(base + '/healthz')).ok) break; } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await stubExternalAssets(page);
    await page.goto(base + '/terms');
    const info = await page.evaluate(() => {
      const notes = [...document.querySelectorAll('.review-note')];
      const firstBg = notes[0] ? getComputedStyle(notes[0]).backgroundColor : '';
      return {
        draftVisible: !!document.querySelector('.draft'),
        noteCount: notes.length,
        noteTexts: notes.map((n) => n.textContent ?? ''),
        firstBg,
        text: document.querySelector('.legal-doc')?.textContent ?? '',
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    assert.equal(info.draftVisible, true);
    assert.equal(info.noteCount, 5);
    assert.ok(info.noteTexts.some((t) => t.includes('confirm venue for Delaware.')));
    assert.ok(info.noteTexts.some((t) => t.includes('check small-claims carve-out.')));
    assert.ok(info.firstBg && info.firstBg !== 'rgba(0, 0, 0, 0)', `expected highlighted background, got ${info.firstBg}`);
    assert.match(info.text, /June 1, 2026/);
    assert.match(info.text, /Squire Labs LLC/);
    assert.match(info.text, /G26000012345/);
    assert.match(info.text, /123 Main St, Tampa, FL 33602/);
    assert.doesNotMatch(info.text, /[\[\]]/);
    assert.equal(info.overflow, false, 'terms page should not overflow horizontally at 390px');
    await page.close();
  } finally {
    if (browser) await browser.close();
    srv.kill();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('unclosed reviewer notes and stray brackets are caught and refused in final mode', () => {
  const cases = [
    { suffix: '\n[[Lawyer: unclosed double bracket\n', pattern: /terms:\d+ .*unclosed reviewer note/ },
    { suffix: '\n[Lawyer: unclosed single bracket\n', pattern: /terms:\d+ .*unclosed reviewer note/ },
    { suffix: '\nStray closing bracket]\n', pattern: /terms:\d+ .*unmatched closing bracket/ },
  ];
  for (const { suffix, pattern } of cases) {
    const dir = makeFixtureLegalDir({ terms: `${CLEAN_FIXTURE.terms}${suffix}` });
    try {
      const cfg = readConfig({ ...FULL_FACTS, LEGAL_DIR: dir, LEGAL_FINAL: '1' });
      const check = checkLegal(cfg);
      assert.equal(check.ok, false);
      assert.match(formatOpenItems(check.items), pattern);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});
