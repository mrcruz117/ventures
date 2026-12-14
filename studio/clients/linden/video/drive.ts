// Records the Linden walkthrough: intake tool + app in a phone frame, captions timed to the narration.
import { chromium } from 'playwright';
import fs from 'node:fs';
import type { Frame, FrameLocator } from 'playwright';
import type { Segment, StudioHandle } from '../../../walkthrough/stage.ts';
const D = process.argv[2] || '/tmp/lv';
const T: Segment[] = JSON.parse(fs.readFileSync(D + '/timing.json', 'utf8'));
const seg = Object.fromEntries(T.map((s) => [s.id, s]));
fs.rmSync(D + '/frames', { recursive: true, force: true }); fs.mkdirSync(D + '/frames');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('file://' + D + '/stage.html');
await p.evaluate(() => { localStorage.clear(); (document.getElementById('f') as HTMLIFrameElement).src = 'file:///home/user/studio/dist/linden/intake.html'; (document.getElementById('g') as HTMLIFrameElement).src = 'file:///home/user/studio/dist/linden/index.html'; });
await p.waitForTimeout(2500);
const F = p.frameLocator('#f'), G = p.frameLocator('#g');
const gf = p.frames().find((f) => f.url().includes('linden/index.html'))!;
await gf.evaluate(() => { localStorage.clear(); });
const cdp = await p.context().newCDPSession(p);
const frames: number[] = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const n = frames.length; fs.writeFileSync(`${D}/frames/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
  frames.push(metadata.timestamp!); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const sleep = (ms: number) => p.waitForTimeout(ms);
const starts: Record<string, number> = {}; let t0 = 0;
const sents = (text: string, dur: number): [string, number][] => { const ss = text.match(/[^.?!]+[.?!]+/g)!.map((s) => s.trim()); const tot = ss.reduce((a, s) => a + s.length, 0); return ss.map((s): [string, number] => [s, Math.round((dur - 0.45) * 1000 * s.length / tot)]); };
async function begin(id: string): Promise<number> { starts[id] = (Date.now() - t0) / 1000; await p.evaluate((x) => window.caption(x), sents(seg[id].text, seg[id].dur)); return Date.now() + seg[id].dur * 1000; }
async function until(end: number) { const w = end - Date.now(); if (w > 0) await sleep(w); }
async function tap(fr: FrameLocator | Frame, sel: string) {
  const loc = fr.locator(sel).first();
  await loc.evaluate((el) => el.scrollIntoView({ block: 'nearest' })); await sleep(120);
  const bb = await loc.boundingBox();
  if (bb) await p.evaluate(([x, y]) => window.tapAt(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]);
  await sleep(200); await loc.evaluate((el) => (el as HTMLElement).click());
}
const scrollG = (top: number) => G.locator('#main').evaluate((el, t) => el.scrollTo({ top: t, behavior: 'smooth' }), top);
const S = <R>(fn: () => R) => gf.evaluate(fn);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
t0 = Date.now();
// INTRO
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>Client #2:<br><span>a dental office.</span></h1><p>Different business. Same pipeline.</p>`, '#3fb8a0'));
let end = await begin('intro'); await until(end);
// INTAKE
await p.evaluate(() => { window.setStep('talk'); window.hideCard(); });
end = await begin('intake');
await sleep(900); await tap(F, '#h-smp');
await sleep(2200);
for (let i = 0; i < 40; i++) { await sleep(170); await F.locator('#chat').evaluate((el) => (el as HTMLElement).click()); }
await until(end);
// BEHIND
await p.evaluate(() => { window.setStep('plan'); window.bc(true); });
await tap(F, '#rp-s');
end = await begin('behind');
await sleep(1100); await tap(F, '[data-go="rules"]');
await sleep(1100); await tap(F, '#r-all');
await sleep(800); await tap(F, '#d-ap');
await sleep(600); await tap(F, '#ap-y');
await sleep(500); await tap(F, '#d-tk');
await until(end);
// DESK
await p.evaluate(() => { window.setStep('app'); window.bc(false); window.showG(); });
end = await begin('desk');
await sleep(2600); await scrollG(250);
await sleep(2200); await tap(G, '[data-tab="appointment"]');
await until(end);
// BOOK: tap Op 3 at 12:00, try 10:00 (taken), then 12:00
end = await begin('book');
await sleep(300);
await G.locator('#main').evaluate((el) => el.scrollTo({ top: 330, behavior: 'smooth' })); await sleep(900);
const lane = G.locator('.lane[data-slot="OP-3"]');
const bb = (await lane.boundingBox())!;
const yIn = await lane.evaluate((el) => (720 - +(el as HTMLElement).dataset.from!) * +(el as HTMLElement).dataset.px! + 6);
const sc = 0.865;
await p.evaluate(([x, y]) => window.tapAt(x, y), [bb.x + bb.width / 2, bb.y + yIn * sc]);
await sleep(200);
await lane.evaluate((el, yy) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 10, clientY: r.top + yy })); }, yIn);
await sleep(900);
const pid = await S(() => { const st = (window.__studio as StudioHandle).app.store; return st.all('patient').find((r) => r.name === 'Wesley Yoon')?.id || st.all('patient')[3].id; });
const setv = async (name: string, v: string) => { await G.locator(`#form [name="${name}"]`).evaluate((el, v) => { (el as HTMLInputElement).value = v; }, v); await sleep(450); };
await setv('patient', pid);
await G.locator('#form .seg, #form [name="kind"]').first().evaluate(() => {});
await setv('kind', 'cleaning'); await setv('provider', 'ST-3'); await setv('start', '10:00');
await tap(G, '#form button[type=submit]');
await sleep(300); await G.locator('.panel').evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }));
await until(end);
end = await begin('booked');
await setv('start', '12:00');
await tap(G, '#form button[type=submit]');
await sleep(1500); await tap(G, '[data-back]');
await sleep(300); await G.locator('#main').evaluate((el) => el.scrollTo({ top: 330 }));
await until(end + 300);
// HYGIENIST
await tap(G, '#whoBtn'); await sleep(500);
end = await begin('hyg');
await tap(G, '[data-user="luis"]');
await sleep(2400); await scrollG(260);
await sleep(2200); await scrollG(900);
await until(end);
// CARMEN
await tap(G, '#whoBtn'); await sleep(400);
end = await begin('carmen');
await tap(G, '[data-user="carmen"]');
await sleep(3600); await scrollG(420);
await sleep(2600);
await until(end);
// ESTIMATE
end = await begin('estimate');
await S(() => (window.__studio as StudioHandle).go({ v: 'rec', e: 'treatment', id: 'TX-1001' })); await sleep(1400);
await tap(G, '[data-doc="estimate"]');
await sleep(2600); await G.locator('.panel').evaluate((el) => el.scrollTo({ top: 180, behavior: 'smooth' }));
await until(end + 400);
// END
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>Restaurant yesterday.<br><span>Dentist today.</span></h1><p>Same engine. Their rules in, their software out.</p><p style="margin-top:48px;font-size:17px">Linden sample: 79-turn interview → 18 rules → 18 tickets → 18/18 tests pass.</p>`, '#3fb8a0'));
end = await begin('end'); await until(end + 700);
await cdp.send('Page.stopScreencast');
const total = (Date.now() - t0) / 1000;
fs.writeFileSync(D + '/rec.json', JSON.stringify({ frames, starts, total }));
console.log('frames', frames.length, 'total', total.toFixed(1));
await b.close();
