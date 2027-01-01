import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { MEDIAPIPE } from '../src/pose/mediapipe.ts';
import { JOINTS, MEDIAPIPE_INDEX } from '../src/pose/pose.ts';
import { readFixture } from './fixture.ts';

const ROOT = path.join(import.meta.dirname, '..');
const SHOTS = process.env['SPRY_SHOTS'];
const ORIGIN = 'https://spry.test';
let browser: Browser;
let html = '';

function fakeMediaPipe(fixture: string): string {
  const f = readFixture(fixture);
  const frames = f.frames.map(({ t, joints }) => [t, joints && JOINTS.map((j) => [MEDIAPIPE_INDEX[j], joints[j].x, joints[j].y, joints[j].v])]);
  return `
const FRAMES = ${JSON.stringify(frames)};
const LOOP = ${f.window.end};
const ASPECT = ${f.aspect};
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const PoseLandmarker = {
  createFromOptions: async () => {
    let t0 = null;
    return {
      detectForVideo(video, t) {
        const squeeze = ASPECT / (video.videoWidth / video.videoHeight);
        t0 ??= t;
        const k = (t - t0) % LOOP;
        let fr = FRAMES[0];
        for (const x of FRAMES) { if (x[0] > k) break; fr = x; }
        if (!fr[1]) return { landmarks: [] };
        const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
        for (const [i, x, y, v] of fr[1]) lm[i] = { x: 0.5 + (x - 0.5) * squeeze, y, z: 0, visibility: v };
        return { landmarks: [lm] };
      }
    };
  }
};`;
}

async function phone(fixture: string, scheme: 'light' | 'dark' = 'light'): Promise<{ page: Page; errors: string[] }> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, permissions: ['camera'], colorScheme: scheme });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(`${ORIGIN}/`, (r) => r.fulfill({ contentType: 'text/html', body: html }));
  await page.route(MEDIAPIPE.bundle, (r) => r.fulfill({ contentType: 'text/javascript', body: fakeMediaPipe(fixture), headers: { 'access-control-allow-origin': '*' } }));
  if (!SHOTS) await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(`${ORIGIN}/`);
  return { page, errors };
}

async function shot(page: Page, name: string): Promise<void> {
  const scheme = await page.evaluate(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${scheme}.png`) });
}

async function checkScreen(page: Page): Promise<void> {
  const facts = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    fields: document.querySelectorAll('input, textarea, select, [contenteditable]').length,
    text: document.body.innerText
  }));
  assert.ok(facts.width <= 390, `page is ${facts.width}px wide`);
  assert.equal(facts.fields, 0, 'no typing anywhere');
  assert.doesNotMatch(facts.text, /\d\.\d|confidence|visibility|landmark|undefined|NaN|null|\[object/i, 'no raw values or debug text');
}

async function startTest(page: Page, ageSteps: number, tapAge?: number): Promise<void> {
  await page.getByRole('heading', { name: 'How old are you?' }).waitFor();
  for (let i = 0; i < ageSteps; i++) await page.click('#older');
  await page.waitForTimeout(400);
  if (tapAge) {
    await page.click(`[data-age="${tapAge}"]`);
    await page.waitForTimeout(600);
    assert.equal(await page.locator('.wheel .on').textContent(), String(tapAge));
  }
  await checkScreen(page);
  await shot(page, '1-profile');
  await page.getByRole('button', { name: 'A woman' }).click();
  await page.getByRole('heading', { name: 'Chair stands' }).waitFor();
  await page.waitForTimeout(700);
  await checkScreen(page);
  await shot(page, '2-howto');
  await page.getByRole('button', { name: 'Set up the camera' }).click();
}

before(async () => {
  execFileSync(process.execPath, [path.join(ROOT, 'build.ts')], { stdio: 'ignore' });
  html = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
});
after(async () => browser.close());

test('phone flows', { concurrency: true }, async (t) => {
  await Promise.all([
    t.test('a 62-year-old woman counts her stands and gets her age band label', async () => {
      const { page, errors } = await phone('synthetic-steady-14');
      await startTest(page, 11, 62);
      await page.locator('#hint').filter({ hasText: 'Hold still' }).waitFor({ timeout: 15_000 });
      await checkScreen(page);
      await shot(page, '3-setup');
      await page.locator('#hint.ready').waitFor();
      await shot(page, '4-ready');
      await page.locator('.say.big').waitFor({ timeout: 10_000 });
      await shot(page, '5-countdown');
      await page.locator('#count').waitFor({ timeout: 10_000 });
      await page.waitForFunction(() => Number(document.querySelector('#count')?.textContent) >= 6, null, { timeout: 20_000 });
      await checkScreen(page);
      await shot(page, '6-counting');
      await page.locator('.score').waitFor({ timeout: 30_000 });
      const reps = Number(await page.locator('.score').textContent());
      assert.ok(reps >= 13 && reps <= 15, `counted ${reps}`);
      assert.match((await page.locator('.rating').textContent()) ?? '', /^(Average|Above average)$/);
      assert.match(await page.locator('.result').innerText(), /Average for women 60–64: 12 to 17\./);
      await checkScreen(page);
      assert.equal(await page.evaluate(() => (document.querySelector('video') as HTMLVideoElement).srcObject), null, 'camera is off on the result');
      await shot(page, '7-result');
      assert.deepEqual(errors, []);
    }),

    t.test('stepping out of view gives a redo, never a number', async () => {
      const { page, errors } = await phone('synthetic-walked-out', 'dark');
      await startTest(page, 0);
      await page.getByRole('heading', { name: 'Couldn’t see you clearly' }).waitFor({ timeout: 60_000 });
      assert.equal(await page.locator('.score').count(), 0);
      await checkScreen(page);
      await shot(page, '8-unclear');
      await page.getByRole('button', { name: 'Try again' }).click();
      await page.locator('#hint').waitFor();
      assert.deepEqual(errors, []);
    }),

    t.test('someone facing the camera is told to turn side-on', async () => {
      const { page, errors } = await phone('real-goblet-squats-3');
      await startTest(page, 0);
      await page.locator('#hint').filter({ hasText: 'Turn side-on to the phone' }).waitFor({ timeout: 15_000 });
      await page.waitForTimeout(2500);
      assert.equal(await page.locator('#hint.ready').count(), 0);
      await checkScreen(page);
      await shot(page, '9-turn-side-on');
      await page.goBack();
      await page.getByRole('heading', { name: 'Chair stands' }).waitFor();
      assert.equal(await page.evaluate(() => (document.querySelector('video') as HTMLVideoElement).srcObject), null, 'camera is off after going back');
      await page.goBack();
      await page.getByRole('heading', { name: 'How old are you?' }).waitFor();
      assert.deepEqual(errors, []);
    })
  ]);
});
