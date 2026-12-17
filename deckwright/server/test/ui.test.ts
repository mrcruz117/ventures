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
    env: { ...process.env, PORT: String(port), DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'dwui-')), PERMIT_CHECKS: '0', STRIPE_SECRET_KEY: '' },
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

test('home page has no element wider than the viewport at 390px', { skip: !chromium && 'playwright not installed' }, async () => {
  assert.ok(browser);
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(base + '/');
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => {
    const vw = window.innerWidth;
    const wide: { tag: string; cls: string; width: number }[] = [];
    for (const el of document.querySelectorAll('*')) {
      const b = el.getBoundingClientRect();
      if (b.width > vw + 0.5) wide.push({ tag: el.tagName, cls: String(el.className), width: Math.round(b.width * 10) / 10 });
    }
    return { scrollWidth: document.documentElement.scrollWidth, wide };
  });
  await p.close();
  assert.ok(r.scrollWidth <= 390, `horizontal scroll: scrollWidth=${r.scrollWidth}`);
  assert.deepEqual(r.wide, []);
});

test('site footer legal row matches footer padding and wraps inside the screen', { skip: !chromium && 'playwright not installed' }, async () => {
  assert.ok(browser);
  for (const width of [390, 320]) {
    for (const url of ['/', '/plans', '/builders', '/permits/minneapolis-mn']) {
      const p = await browser.newPage({ viewport: { width, height: 844 } });
      await p.goto(base + url);
      await p.evaluate(() => document.fonts.ready);
      const r = await p.evaluate(() => {
        const firstP = document.querySelector('footer .wrap > p');
        const legal = document.querySelector('footer .dw-legal');
        if (!firstP || !legal) return null;
        const fp = firstP.getBoundingClientRect();
        const lg = legal.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(legal);
        const rects = [...range.getClientRects()].map((x) => ({ left: x.left, right: x.right }));
        return {
          scrollWidth: document.documentElement.scrollWidth,
          inWrap: Boolean(legal.closest('footer .wrap')),
          fpLeft: fp.left,
          fpRight: fp.right,
          lgLeft: lg.left,
          lgRight: lg.right,
          lgScrollWidth: legal.scrollWidth,
          lgClientWidth: legal.clientWidth,
          rects,
        };
      });
      await p.close();
      assert.ok(r, `${url} at ${width}px: footer .wrap > p and .dw-legal exist`);
      assert.ok(r.scrollWidth <= width, `${url} at ${width}px: horizontal scroll ${r.scrollWidth} > ${width}`);
      assert.equal(r.inWrap, true, `${url} at ${width}px: .dw-legal is inside footer .wrap`);
      assert.ok(Math.abs(r.lgLeft - r.fpLeft) <= 0.5, `${url} at ${width}px: legal left ${r.lgLeft} != footer text left ${r.fpLeft}`);
      assert.ok(Math.abs(r.lgRight - r.fpRight) <= 0.5, `${url} at ${width}px: legal right ${r.lgRight} != footer text right ${r.fpRight}`);
      assert.ok(r.lgLeft >= 16, `${url} at ${width}px: legal left ${r.lgLeft} lacks side padding`);
      assert.ok(r.lgRight <= width - 16, `${url} at ${width}px: legal right ${r.lgRight} lacks side padding`);
      assert.ok(r.lgScrollWidth <= r.lgClientWidth + 0.5, `${url} at ${width}px: legal row overflows its box`);
      for (const rect of r.rects) {
        assert.ok(rect.left >= r.fpLeft - 0.5 && rect.right <= r.fpRight + 0.5, `${url} at ${width}px: legal text rect [${rect.left}, ${rect.right}] outside [${r.fpLeft}, ${r.fpRight}]`);
      }
    }
  }
});
