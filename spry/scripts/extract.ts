import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { MEDIAPIPE } from '../src/pose/mediapipe.ts';
import type { PoseFrame } from '../src/pose/pose.ts';
import { writeFixture } from '../test/fixture.ts';

const [video, name, counted, verdict, source, about] = process.argv.slice(2);
if (!video || !name || !counted || (verdict !== 'clear' && verdict !== 'unclear') || !source || !about) {
  console.error('usage: node spry/scripts/extract.ts <video> <fixture-name> <stands counted by eye> <clear|unclear> <source> <about>');
  process.exit(1);
}
const fps = 15;
const ROOT = path.join(import.meta.dirname, '..', '..');
const TASKS = path.join(ROOT, 'node_modules/@mediapipe/tasks-vision');
const MODEL_CACHE = path.join(process.env['TMPDIR'] ?? '/tmp', 'spry-pose_landmarker_lite.task');

if (!fs.existsSync(MODEL_CACHE)) fs.writeFileSync(MODEL_CACHE, Buffer.from(await (await fetch(MEDIAPIPE.model)).arrayBuffer()));

const FRAMES = fs.mkdtempSync(path.join(os.tmpdir(), 'spry-frames-'));
execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps},scale=640:-2`, '-q:v', '3', path.join(FRAMES, '%d.jpg')]);
const count = fs.readdirSync(FRAMES).length;
const js = (await build({ entryPoints: [path.join(import.meta.dirname, 'extract-page.ts')], bundle: true, format: 'iife', write: false, logLevel: 'error' })).outputFiles[0]?.text ?? '';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.route(MEDIAPIPE.bundle, (r) => r.fulfill({ path: path.join(TASKS, 'vision_bundle.mjs'), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await page.route(`${MEDIAPIPE.wasm}/**`, (r) => r.fulfill({ path: path.join(TASKS, 'wasm', path.basename(new URL(r.request().url()).pathname)), headers: { 'access-control-allow-origin': '*' } }));
await page.route(MEDIAPIPE.model, (r) => r.fulfill({ path: MODEL_CACHE, headers: { 'access-control-allow-origin': '*' } }));
await page.route('https://spry.test/**', (r) => {
  const p = new URL(r.request().url()).pathname;
  if (p.startsWith('/frame/')) return r.fulfill({ path: path.join(FRAMES, `${Number(p.slice(7)) + 1}.jpg`), contentType: 'image/jpeg' });
  return r.fulfill({ contentType: 'text/html', body: `<!doctype html><body><script>${js}</script>` });
});
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
await page.goto('https://spry.test/');
const frames = await page.evaluate(async ([n, f]) => (window as unknown as { extract(count: number, fps: number): Promise<PoseFrame[]> }).extract(n, f), [count, fps] as const);
await browser.close();
fs.rmSync(FRAMES, { recursive: true, force: true });

const end = Math.round(((count - 1) * 1000) / fps);
writeFixture({
  name,
  about,
  source: `MediaPipe Pose Landmarker lite (VIDEO mode) run on ${source}, sampled at ${fps} fps by spry/scripts/extract.ts.`,
  countedBy: 'Counted by eye from the video.',
  counted: Number(counted),
  expect: verdict === 'unclear' ? { verdict: 'unclear' } : { verdict: 'clear', reps: Number(counted) },
  window: { start: 0, end },
  aspect: Math.round((frames[0]?.aspect ?? 1) * 1000) / 1000,
  frames
});
console.log(`${name}: ${frames.length} frames, ${frames.filter((f) => f.joints).length} with a pose`);
