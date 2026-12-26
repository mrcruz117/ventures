import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { build } from 'esbuild';
import { chromium, webkit, type Browser, type BrowserType, type Page } from 'playwright';
import { decodeRecording, parseGame, replay, type DodgeGame } from '../src/engine/index.ts';
import { pigeonPanic } from '../src/games/pigeon-panic.ts';
import type { Play } from './bot.ts';

const ROOT = path.join(import.meta.dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'romp-page-'));
const def = parseGame(pigeonPanic);
const quick = parseGame({ ...pigeonPanic, rules: { ...pigeonPanic.rules, seconds: 6 } });
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/plays.json'), 'utf8')) as { plays: Play[] };

let page0 = '';
let replayer = '';
const browsers = new Map<string, Browser | string>();

function pageWith(name: string, gameJson: string): string {
  const file = path.join(TMP, `${name}.html`);
  fs.writeFileSync(file, page0.replace(/(<script type="application\/json" id="romp-game">)[\s\S]*?(<\/script>)/, (_, a: string, b: string) => a + gameJson.replaceAll('<', '\\u003c') + b));
  return 'file://' + file;
}

before(async () => {
  execFileSync(process.execPath, [path.join(ROOT, 'build.ts')], { env: { ...process.env, ROMP_OUT: TMP }, stdio: 'ignore' });
  page0 = fs.readFileSync(path.join(TMP, 'index.html'), 'utf8');
  const r = await build({ stdin: { contents: `import { decodeRecording, replay } from './src/engine/index.ts'; Object.assign(globalThis, { rompReplay: (d: Parameters<typeof replay>[0], recs: string[]) => recs.map((s) => replay(d, decodeRecording(s))) });`, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  replayer = r.outputFiles[0]!.text;
  for (const [name, type] of [['chromium', chromium], ['webkit', webkit]] as Array<[string, BrowserType]>) {
    try {
      browsers.set(name, await type.launch());
    } catch (e) {
      browsers.set(name, String(e).split('\n')[0] ?? 'launch failed');
    }
  }
});

after(async () => {
  for (const b of browsers.values()) if (typeof b !== 'string') await b.close();
  fs.rmSync(TMP, { recursive: true, force: true });
});

function need(kind: string): Browser {
  const b = browsers.get(kind);
  if (typeof b !== 'object') assert.fail(`${kind} could not launch (${b}). Install it: npx playwright install-deps ${kind} && npx playwright install ${kind}`);
  return b;
}

async function phone(b: Browser, scheme: 'light' | 'dark'): Promise<{ page: Page; errors: string[] }> {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true, isMobile: b.browserType().name() === 'chromium' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { page, errors };
}

async function touchDrag(page: Page, kind: string, fromX: number, toX: number, y: number): Promise<void> {
  if (kind === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fromX + ((toX - fromX) * i) / 12, y }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  await page.evaluate(async ([a, b, yy]) => {
    const el = document.getElementById('game')!;
    const fire = (type: string, x: number): void => {
      el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: yy, bubbles: true, cancelable: true }));
    };
    fire('pointerdown', a);
    for (let i = 1; i <= 12; i++) {
      fire('pointermove', a + ((b - a) * i) / 12);
      await new Promise((r) => setTimeout(r, 16));
    }
    fire('pointerup', b);
  }, [fromX, toX, y] as const);
}

for (const kind of ['chromium', 'webkit']) {
  test(`${kind}: a phone player drags the hero, plays to the end, and the score replays exactly`, async () => {
    const b = need(kind);
    for (const scheme of ['light', 'dark'] as const) {
      const { page, errors } = await phone(b, scheme);
      await page.goto(pageWith(`quick-${kind}-${scheme}`, JSON.stringify(quick)));
      await page.waitForSelector('#start.on');
      assert.equal(await page.textContent('#title'), 'Pigeon Panic');
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'no sideways scroll on start');
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.equal(bg, scheme === 'light' ? 'rgb(246, 241, 231)' : 'rgb(22, 20, 29)');
      await page.tap('#play');
      await page.waitForSelector('#game.on');
      const frames = page.evaluate(() => new Promise<number[]>((done) => {
        const ts: number[] = [];
        const tick = (n: number): void => { ts.push(n); if (ts.length < 90) requestAnimationFrame(tick); else done(ts.slice(1).map((v, i) => v - ts[i]!)); };
        requestAnimationFrame(tick);
      }));
      const box = (await page.locator('#field').boundingBox())!;
      assert.ok(box.width >= 340 && box.width <= 390, `field is ${box.width}px wide`);
      const y = box.y + box.height * 0.6;
      await touchDrag(page, kind, box.x + box.width / 2, box.x + box.width * 0.9, y);
      await touchDrag(page, kind, box.x + box.width * 0.95, box.x + box.width * 0.05, y);
      const gaps = (await frames).sort((p, q) => p - q);
      const p90 = gaps[Math.floor(gaps.length * 0.9)]!;
      assert.ok(p90 < 40, `90th percentile frame gap ${p90.toFixed(1)}ms`);
      await page.waitForSelector('#end.on', { timeout: 15000 });
      const shown = Number(await page.textContent('#end-score'));
      const encoded = (await page.getAttribute('#end', 'data-recording'))!;
      const rec = decodeRecording(encoded);
      const xs = rec.moves.map(([, x]) => x).filter((x): x is number => x !== null);
      assert.ok(xs.some((x) => x > 300), `drag right reached ${Math.max(...xs)}`);
      assert.ok(xs.some((x) => x < 120), `drag left reached ${Math.min(...xs)}`);
      const r = replay(quick, rec);
      assert.ok(r.ok, r.ok ? '' : r.problem);
      assert.equal(r.score, shown, 'Node replay of the page recording matches the score on screen');
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'no sideways scroll on end');
      await page.tap('#again');
      await page.waitForSelector('#game.on');
      assert.deepEqual(errors, []);
      await page.context().close();
    }
  });

  test(`${kind}: replaying the 100 recorded plays in the browser reproduces every score`, async () => {
    const b = need(kind);
    const page = await b.newPage();
    await page.addScriptTag({ content: replayer });
    const results = await page.evaluate(([d, recs]) => (globalThis as unknown as { rompReplay: (d: DodgeGame, r: string[]) => Array<{ ok: boolean; score?: number; trace?: number; ticks?: number }> }).rompReplay(d, recs), [def, fixture.plays.map((p) => p.recording)] as const);
    assert.equal(results.length, 100);
    fixture.plays.forEach((p, i) => {
      const r = results[i]!;
      assert.deepEqual({ ok: r.ok, score: r.score, ticks: r.ticks, trace: r.trace }, { ok: true, score: p.score, ticks: p.ticks, trace: p.trace }, `play ${i}`);
    });
    await page.close();
  });

  test(`${kind}: a broken game shows a clear message naming the field`, async () => {
    const b = need(kind);
    const { page } = await phone(b, 'light');
    await page.goto(pageWith(`broken-${kind}`, JSON.stringify({ ...pigeonPanic, rules: { ...pigeonPanic.rules, lives: 99 } })));
    await page.waitForSelector('#broken.on');
    assert.match((await page.textContent('#broken-why')) ?? '', /^rules\.lives: must be a whole number from 1 to 9$/);
    assert.equal(await page.isVisible('#play'), false);
    await page.goto(pageWith(`notjson-${kind}`, '{oops'));
    await page.waitForSelector('#broken.on');
    await page.goto(pageWith(`inherited-${kind}`, JSON.stringify({ ...pigeonPanic, hero: { ...pigeonPanic.hero, sprite: 'constructor' } })));
    await page.waitForSelector('#broken.on');
    assert.match((await page.textContent('#broken-why')) ?? '', /^hero\.sprite: /);
    await page.context().close();
  });
}

for (const kind of ['chromium', 'webkit']) {
  test(`${kind}: a play still ends on the score screen when storage is blocked`, async () => {
    const b = need(kind);
    const { page, errors } = await phone(b, 'light');
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
      crypto.getRandomValues = <T extends ArrayBufferView | null>(a: T): T => { if (a instanceof Uint32Array) a[0] = 143; return a; };
    });
    await page.goto(pageWith(`nostorage-${kind}`, JSON.stringify({ ...quick, rules: { ...quick.rules, seconds: 5 } })));
    await page.tap('#play');
    await page.waitForSelector('#end.on', { timeout: 15000 });
    const rec = decodeRecording((await page.getAttribute('#end', 'data-recording'))!);
    assert.equal(rec.ticks > 0, true);
    const shown = Number(await page.textContent('#end-score'));
    assert.equal(rec.seed, 143);
    const r = replay(parseGame({ ...quick, rules: { ...quick.rules, seconds: 5 } }), rec);
    assert.ok(r.ok && r.score === shown);
    assert.equal(shown, 0, 'seed 143 with no input scores 0, the case that once showed "Best 0"');
    assert.equal(await page.textContent('#end-best'), shown > 0 ? 'First score on the board' : '');
    assert.deepEqual(errors, []);
    await page.context().close();
  });
}

test('the built page carries the built-in game', () => {
  assert.ok(page0.includes('"title":"Pigeon Panic"'));
  assert.ok(page0.length < 64 * 1024, `page is ${page0.length} bytes`);
});
