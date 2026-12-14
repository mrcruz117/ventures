const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }

let srv, browser, base;
before(async () => {
  if (!chromium) return;
  const port = 8300 + Math.floor(Math.random() * 500);
  base = `http://localhost:${port}`;
  srv = spawn(process.execPath, ['--no-warnings', 'src/server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(port), DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'dwui-')), PERMIT_CHECKS: '0', STRIPE_SECRET_KEY: '' }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { if (browser) await browser.close(); if (srv) srv.kill(); });

async function refusedPage(file, key, state) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(state)]);
  await p.goto(base + '/app/' + file);
  await p.waitForSelector('#res .no');
  const r = await p.evaluate(() => ({ res: document.querySelector('#res').textContent, plans: getComputedStyle(document.querySelector('#plans')).display, buy: getComputedStyle(document.querySelector('#buy')).display, err: document.querySelector('#err').textContent }));
  await p.close();
  return r;
}

for (const [name, file, key, state] of [
  ['shed', 'sheds.html', 'deckwright-shed', { exposure: 'D' }],
  ['deck', 'index.html', 'deckwright', { snow: 100 }]
]) {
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
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => localStorage.setItem('deckwright-shed', JSON.stringify({ exposure: 'D' })));
  await p.goto(base + '/app/sheds.html');
  await p.waitForSelector('#res .no');
  assert.ok(await p.locator('#exposure').isVisible());
  const e = await p.locator('#err').boundingBox(), h = await p.locator('#hud').boundingBox();
  assert.ok(e.y + e.height <= h.y, 'refusal banner clears the Build bar');
  await p.selectOption('#exposure', 'B');
  await p.waitForSelector('#res .ok');
  assert.match(await p.locator('#res').textContent(), /\d+\/\d+Code checks pass/);
  assert.ok(await p.locator('#plans').isVisible());
  await p.close();
});
