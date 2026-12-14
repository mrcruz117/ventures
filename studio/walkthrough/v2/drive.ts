import { chromium } from 'playwright';
import fs from 'node:fs';
import type { Frame, FrameLocator } from 'playwright';
import type { Segment } from '../stage.ts';
const D='/tmp/t2';
const T: Segment[] = JSON.parse(fs.readFileSync(D+'/timing.json', 'utf8'));
const seg = Object.fromEntries(T.map(s => [s.id, s]));
fs.rmSync(D+'/frames', { recursive: true, force: true }); fs.mkdirSync(D+'/frames');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text()); });
await p.goto('file://'+D+'/stage.html');
await p.evaluate(() => { (document.getElementById('f') as HTMLIFrameElement).src='file:///home/user/intake-tool/index.html'; (document.getElementById('g') as HTMLIFrameElement).src='file:///home/user/studio/dist/marea/index.html'; });
await p.waitForTimeout(2500);
const F = p.frameLocator('#f'), G = p.frameLocator('#g');
const cdp = await p.context().newCDPSession(p);
const frames: number[] = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const n = frames.length; fs.writeFileSync(`${D}/frames/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
  frames.push(metadata.timestamp!); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const sleep = (ms: number) => p.waitForTimeout(ms);
const starts: Record<string, number> = {}; let t0 = 0;
function sents(text: string, dur: number): [string, number][] {
  const ss = text.match(/[^.?!]+[.?!]+/g)!.map(s => s.trim());
  const total = ss.reduce((a, s) => a + s.length, 0);
  return ss.map((s): [string, number] => [s, Math.round((dur - 0.45) * 1000 * s.length / total)]);
}
async function begin(id: string): Promise<number> {
  starts[id] = (Date.now() - t0) / 1000;
  await p.evaluate((x) => window.caption(x), sents(seg[id].text, seg[id].dur));
  return Date.now() + seg[id].dur * 1000;
}
async function until(end: number) { const w = end - Date.now(); if (w > 0) await sleep(w); }
async function tap(fr: FrameLocator | Frame, sel: string) {
  const loc = fr.locator(sel).first();
  await loc.evaluate(el => el.scrollIntoView({block:'nearest'}));
  await sleep(120);
  const bb = await loc.boundingBox();
  if (bb) await p.evaluate(([x, y]) => window.tapAt(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]);
  await sleep(200);
  await loc.evaluate(el => (el as HTMLElement).click());
}
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
t0 = Date.now();
// INTRO
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>Tell us how<br>you work.<br><span>Get your software.</span></h1><p>We handle everything in between.</p>`, '#ffb400'));
let end = await begin('intro'); await until(end);
// INTAKE
await p.evaluate(() => window.setStep('talk'));
await p.evaluate(() => window.hideCard());
end = await begin('intake');
await sleep(900); await tap(F, '#h-smp');
await sleep(4200);
for (let i = 0; i < 10; i++) { await sleep(520); await F.locator('#chat').evaluate(el => (el as HTMLElement).click()); }
await until(end);
// BEHIND
await p.evaluate(() => { window.setStep('plan'); window.bc(true); });
await tap(F, '#rp-s');
end = await begin('behind');
await sleep(1300); await tap(F, '[data-go="rules"]');
await sleep(1100); await tap(F, '#r-all');
await sleep(900); await tap(F, '#d-ap');
await sleep(700); await tap(F, '#ap-y');
await sleep(700); await tap(F, '#d-tk');
await sleep(3300); await until(end);
// HOME
await p.evaluate(() => { window.setStep('app'); window.bc(false); window.showG(); });
end = await begin('home');
await sleep(2500);
await G.locator('#main').evaluate(el => el.scrollTo({ top: 300, behavior: 'smooth' }));
await until(end);
// APPROVE
end = await begin('approve');
await sleep(900);
await G.locator('#main').evaluate(el => el.scrollTo({ top: 420, behavior: 'smooth' }));
await sleep(1600); await tap(G, '[data-act="approve_size"]');
await until(end + 500);
// CHEF
await tap(G, '#whoBtn');
end = await begin('chef');
await sleep(700); await tap(G, '[data-user="tomas"]');
await sleep(2200); await tap(G, 'button.mini:not(.locked)[data-act="sign_beo"]');
await sleep(1500); await tap(G, '[data-tab="dish"]');
await until(end + 300);
// DATA
await tap(G, '#whoBtn');
end = await begin('data');
await sleep(500); await tap(G, '[data-user="elena"]');
await sleep(900); await tap(G, '[data-tab="more"]');
await sleep(500); await tap(G, '[data-view="imports"]');
await sleep(1200);
await G.locator('#main').evaluate(el => el.scrollTo({ top: 350, behavior: 'smooth' }));
await until(end);
// END
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>They talk.<br><span>They get software.</span></h1><p>Changes? They just ask.</p><p style="margin-top:56px;font-size:17px">Marea sample: 63-turn talk → 34 rules → 28 tickets → 24/24 tests. All on our side.</p>`, '#00a05a'));
end = await begin('end'); await until(end + 700);
await cdp.send('Page.stopScreencast');
const total = (Date.now() - t0) / 1000;
fs.writeFileSync(D+'/rec.json', JSON.stringify({ frames, starts, total }));
console.log('frames', frames.length, 'total', total, starts);
await b.close();
