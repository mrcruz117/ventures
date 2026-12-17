import assert from 'node:assert';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Browser, BrowserType } from 'playwright';

let chromium: BrowserType | null = null;
try { ({ chromium } = await import('playwright')); } catch { chromium = null; }

let srv: ChildProcess | undefined;
let browser: Browser | undefined;
let base: string;

before(async () => {
  if (!chromium) return;
  const port = 8300 + Math.floor(Math.random() * 500);
  base = `http://localhost:${port}`;
  srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: { ...process.env, DECKWRIGHT_DOMAIN: '', PORT: String(port), DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'dwui-')), PERMIT_CHECKS: '0', STRIPE_SECRET_KEY: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base + '/healthz')).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();
});
after(async () => { if (browser) await browser.close(); if (srv) srv.kill(); });

interface RefusedResult {
  res: string;
  plans: string;
  buy: string;
  err: string;
}

async function refusedPage(file: string, key: string, state: Record<string, unknown>): Promise<RefusedResult> {
  assert.ok(browser);
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.addInitScript(([k, v]: [string, string]) => localStorage.setItem(k, v), [key, JSON.stringify(state)] as [string, string]);
  await p.goto(base + '/app/' + file);
  await p.waitForSelector('#res .no');
  const r = await p.evaluate(() => ({
    res: document.querySelector('#res')?.textContent ?? '',
    plans: getComputedStyle(document.querySelector('#plans')!).display,
    buy: getComputedStyle(document.querySelector('#buy')!).display,
    err: document.querySelector('#err')?.textContent ?? '',
  }));
  await p.close();
  return r;
}

const CASES: [string, string, string, Record<string, unknown>][] = [
  ['shed', 'sheds.html', 'deckwright-shed', { exposure: 'D' }],
  ['deck', 'index.html', 'deckwright', { snow: 100 }],
];

for (const [name, file, key, state] of CASES) {
  test(`refused ${name} design shows no passing check and no plans`, { skip: !chromium && 'playwright not installed' }, async () => {
    const r = await refusedPage(file, key, state);
    assert.match(r.res, /No plan set/);
    assert.doesNotMatch(r.res, /pass|\d+\/\d+/i);
    assert.equal(r.err, 'Outside the code tables. See why below.');
    assert.equal(r.plans, 'none');
    assert.equal(r.buy, 'none');
  });
}

test('refused setting is shown, and fixing it brings the plans back', { skip: !chromium && 'playwright not installed' }, async () => {
  assert.ok(browser);
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => localStorage.setItem('deckwright-shed', JSON.stringify({ exposure: 'D' })));
  await p.goto(base + '/app/sheds.html');
  await p.waitForSelector('#res .no');
  assert.ok(await p.locator('#exposure').isVisible());
  const e = await p.locator('#err').boundingBox();
  const h = await p.locator('#hud').boundingBox();
  assert.ok(e && h);
  assert.ok(e.y + e.height <= h.y, 'refusal banner clears the Build bar');
  await p.selectOption('#exposure', 'B');
  await p.waitForSelector('#res .ok');
  assert.match((await p.locator('#res').textContent()) || '', /\d+\/\d+Code checks pass/);
  assert.ok(await p.locator('#plans').isVisible());
  await p.close();
});
