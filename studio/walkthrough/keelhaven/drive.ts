import { chromium } from 'playwright';
import fs from 'node:fs';
import type { Frame, FrameLocator } from 'playwright';
import type { Segment } from '../stage.ts';
const D='/tmp/t3';
const T: Segment[] = JSON.parse(fs.readFileSync(D+'/timing.json', 'utf8'));
const seg = Object.fromEntries(T.map(s => [s.id, s]));
fs.rmSync(D+'/frames', { recursive: true, force: true }); fs.mkdirSync(D+'/frames');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text()); });
await p.goto('file://'+D+'/stage.html');
await p.evaluate(() => { (document.getElementById('f') as HTMLIFrameElement).src='file:///home/user/studio/dist/keelhaven/intake.html'; (document.getElementById('g') as HTMLIFrameElement).src='file:///home/user/studio/dist/keelhaven/index.html'; });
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
const gx = (js: string) => p.frame({ url: /keelhaven\/index\.html/ })!.evaluate(js);
// prep: Tito hasn't found the seal yet in this take
await gx(`(() => { const a = __studio.app; const l = a.store.all('wo_line').find(r => r.description && r.description.startsWith('Replace stbd')); a.store.remove('wo_line', l.id); a.notifications = a.notifications.filter(n => !/Replace stbd/.test(n.message)); __studio.S.user = 'tito'; __studio.go({ v: 'home' }, false); })()`);
const SW = await gx(`__studio.app.store.all('work_order').find(r => r.wo_no == '26-047').id`);
const MH = await gx(`__studio.app.store.all('work_order').find(r => r.wo_no == '26-044').id`);
const scrollG = (top: number) => G.locator('#main').evaluate((el, t) => el.scrollTo({ top: t, behavior: 'smooth' }), top);
const scrollToSel = (sel: string) => G.locator(sel).first().evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
t0 = Date.now();
// INTRO
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>Client #2<br><span>A boat yard.</span></h1><p>Keelhaven Marine · Miami River · 2 mobile crews. Same pipeline as Marea, same engine.</p>`, '#e8a33d'));
let end = await begin('intro'); await until(end);
// INTAKE
await p.evaluate(() => window.setStep('talk'));
await p.evaluate(() => window.hideCard());
end = await begin('intake');
await sleep(900); await tap(F, '#h-smp');
await sleep(3600);
for (let i = 0; i < 9; i++) { await sleep(520); await F.locator('#chat').evaluate(el => (el as HTMLElement).click()); }
await until(end);
// BEHIND
await p.evaluate(() => { window.setStep('plan'); window.bc(true); });
await tap(F, '#rp-s');
end = await begin('behind');
await sleep(1100); await tap(F, '[data-go="rules"]');
await sleep(1000); await tap(F, '#r-all');
await sleep(800); await tap(F, '#d-ap');
await sleep(600); await tap(F, '#ap-y');
await sleep(600); await tap(F, '#d-tk');
await until(end);
// CREW
await p.evaluate(() => { window.setStep('app'); window.bc(false); window.showG(); });
end = await begin('crew');
await sleep(1400); await tap(G, `.row[data-id="${SW}"]`);
await sleep(900); await scrollToSel('[data-new="wo_line"]');
await sleep(800); await tap(G, '[data-new="wo_line"]');
await sleep(500); await G.locator('#f_kind').selectOption('labor');
await sleep(300); await G.locator('#f_description').pressSequentially('Replace stbd shaft seal (leaking)', { delay: 28 });
await sleep(200); await G.locator('#f_hours').pressSequentially('7', { delay: 60 });
await sleep(400); await tap(G, '#form button[type=submit]');
await sleep(700); await scrollToSel('.card .row:has-text("Replace stbd")');
await until(end);
// LOCKED
end = await begin('locked');
await scrollG(0); await sleep(900); await tap(G, '.btn.locked[data-act="complete"]');
await until(end + 300);
// CAPTAIN
await tap(G, '#whoBtn');
end = await begin('captain');
await sleep(500); await tap(G, '[data-user="rick"]');
await sleep(1100); await tap(G, '#bellBtn');
await sleep(1300); await tap(G, '[data-note]');
await sleep(1500); await tap(G, '[data-act="approve_added"]');
await sleep(800); await scrollToSel('.card .row:has-text("Replace stbd")');
await until(end + 300);
// OWNER
await tap(G, '#whoBtn');
end = await begin('owner');
await sleep(400); await tap(G, '[data-user="marisol"]');
await sleep(1700); await tap(G, `.row[data-id="${MH}"]`);
await sleep(1200); await tap(G, '.btn.locked[data-act="release"]');
await until(end + 300);
// PLANS
await tap(G, '#whoBtn');
end = await begin('plans');
await sleep(400); await tap(G, '[data-user="luis"]');
await sleep(1300); await tap(G, '#bellBtn');
await until(end + 400);
// END
await p.evaluate(() => window.card(`<div class="logo"><i></i>Studio</div><h1>A restaurant.<br><span>Now a boat yard.</span></h1><p>Same engine. They talk, they get software.</p><p style="margin-top:56px;font-size:17px">Keelhaven sample: 64-turn talk → 14 rules → 21 tickets → 19/19 tests. All on our side.</p>`, '#e8a33d'));
end = await begin('end'); await until(end + 700);
await cdp.send('Page.stopScreencast');
const total = (Date.now() - t0) / 1000;
fs.writeFileSync(D + '/rec.json', JSON.stringify({ frames, starts, total }));
console.log('frames', frames.length, 'total', total, starts);
await b.close();
