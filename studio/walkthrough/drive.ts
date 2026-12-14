import { chromium } from 'playwright';
import fs from 'node:fs';
import type { Frame, FrameLocator } from 'playwright';
import type { Segment } from './stage.ts';
const T: Segment[] = JSON.parse(fs.readFileSync('/tmp/tour/timing.json', 'utf8'));
const seg = Object.fromEntries(T.map(s => [s.id, s]));
fs.rmSync('/tmp/tour/frames', { recursive: true, force: true }); fs.mkdirSync('/tmp/tour/frames');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file:///tmp/tour/stage.html'); await p.waitForTimeout(1500);
const f = p.frameLocator('#f');
const cdp = await p.context().newCDPSession(p);
const frames: number[] = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const n = frames.length; fs.writeFileSync(`/tmp/tour/frames/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
  frames.push(metadata.timestamp!); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const sleep = (ms: number) => p.waitForTimeout(ms);
const starts: Record<string, number> = {};
let t0 = 0;
// sentences split proportional
function sents(text: string, dur: number): [string, number][] {
  const ss = text.match(/[^.?!]+[.?!]+/g)!.map(s => s.trim());
  const total = ss.reduce((a, s) => a + s.length, 0);
  return ss.map((s): [string, number] => [s, Math.round((dur - 0.45) * 1000 * s.length / total)]);
}
async function begin(id: string): Promise<number> {
  starts[id] = (Date.now() - t0) / 1000;
  const s = seg[id];
  await p.evaluate((x) => window.caption(x), sents(s.text, s.dur));
  return Date.now() + s.dur * 1000;
}
async function until(end: number) { const w = end - Date.now(); if (w > 0) await sleep(w); }
async function tap(sel: string) {
  const loc = f.locator(sel).first();
  const bb = await loc.boundingBox();
  if (bb) await p.evaluate(([x, y]) => window.tapAt(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]);
  await sleep(180);
  await loc.evaluate(el => (el as HTMLElement).click());
}
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
t0 = Date.now();
// INTRO
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>An AI-powered<br><span>software contractor.</span></h1><p>We build and run custom software for local businesses. Days, not months.</p>`, '#ffb400'));
let end = await begin('intro'); await until(end);
// WHO
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>Who pays</h1><p>Miami businesses that outgrew spreadsheets.</p><div class="pill" id="pl"><span>Clinics</span><span>Distributors</span><span>Law firms</span><span>Contractors</span></div><h1 style="margin-top:44px">Setup fee<br><span>+ monthly retainer</span></h1><p>Upkeep and changes included</p>`, '#00a05a'));
await sleep(300); await p.evaluate(() => document.getElementById('pl')!.classList.add('show'));
end = await begin('who'); await until(end);
// TALK
await p.evaluate(() => window.setStep('talk'));
await tap('.tb button[data-tab="talk"]');
await p.evaluate(() => window.hideCard());
end = await begin('talk');
for (let i = 0; i < 8; i++) { await sleep(1150); await f.locator('#orbw').evaluate(el => (el as HTMLElement).click()); }
await until(end);
// BLUEPRINT
await p.evaluate(() => window.setStep('plan'));
await tap('#build');
end = await begin('blueprint');
await sleep(1800); await tap('[data-stn="4"]');
await sleep(1200);
await f.locator('#s-plan').evaluate(el => el.scrollTo({ top: 420, behavior: 'smooth' }));
await sleep(1500); await tap('[data-r="3"]');
await sleep(1100);
await f.locator('#s-plan').evaluate(el => el.scrollTo({ top: 2000, behavior: 'smooth' }));
await until(end - 900);
await sleep(900);
// BUILD
await tap('#approve');
end = await begin('build');
await until(end);
// APP
await p.evaluate(() => window.setStep('app'));
end = await begin('app');
await until(end);
// PATIENT
end = await begin('patient');
await tap('[data-list="Medicare at visit 9"]'); await sleep(1100);
await tap('[data-pt]'); await sleep(1600);
await tap('.act.lock[data-toast]');
await sleep(1400);
await tap('#me'); await sleep(500); await tap('#me'); await sleep(1300);
await tap('.act[data-toast]');
await until(end);
// SIGN
await tap('#me'); 
end = await begin('sign');
await sleep(500); await tap('[data-note]'); await sleep(900);
await tap('#signNote'); await sleep(900); await tap('[data-book]');
await until(end + 400);
// CHANGE
await p.evaluate(() => window.setStep('chg'));
await tap('.tb button[data-tab="chg"]');
end = await begin('change');
await sleep(300); await tap('.send'); await sleep(5600);
await tap('#apply'); await sleep(1900);
await tap('[data-rb]');
await until(end);
// END
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>We own the client.<br><span>Agents do the building.</span></h1><p>Every change tested before it ships.</p><div class="metro"><i class="on"></i><em></em><i class="on"></i><em></em><i></i><em></em><i></i><em></em><i></i></div><div class="ml"><span>Plan</span><span>Mock</span><span>Engine</span><span>3 built</span><span>Pilot</span></div><p style="color:#fff;font-weight:700">Next: 3 real systems in one week.</p>`, '#00a05a'));
end = await begin('end'); await until(end + 600);
await cdp.send('Page.stopScreencast');
const total = (Date.now() - t0) / 1000;
fs.writeFileSync('/tmp/tour/rec.json', JSON.stringify({ frames, starts, total }));
console.log('frames', frames.length, 'total', total, starts);
await b.close();
