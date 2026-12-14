import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import type {} from '../app/page.ts';
const dur: Record<string, number> = {}; for (const l of fs.readFileSync('durs.txt','utf8').trim().split('\n')) { const [k,v]=l.split(' '); dur[k]=+v; }
const FONT = `font-family:Archivo,Arial,sans-serif;font-stretch:112%`;
const cards = {
  city: `<div style="position:absolute;inset:0;background:#e9e6df;display:grid;place-items:center;padding:24px">
    <div style="background:#fff;width:100%;padding:26px 22px 30px;box-shadow:0 18px 40px #0003;transform:rotate(-2deg);position:relative;font-family:Arial,sans-serif;color:#111">
      <div style="font:800 14px Arial;color:#555">CITY BUILDING DEPARTMENT</div>
      <div style="font:800 26px/1.1 Arial;margin:6px 0 18px">Residential deck permit</div>
      ${['Site plan','Framing plan, joist and beam sizes','Footing size and depth','Ledger attachment to house','Guard and stair details'].map(t=>`<div style="display:flex;gap:12px;align-items:center;border-top:1px solid #ddd;padding:12px 0;font-size:18px"><span style="width:22px;height:22px;border:2px solid #111;flex:none"></span>${t}</div>`).join('')}
      <div style="position:absolute;right:14px;bottom:-26px;transform:rotate(-10deg);border:5px solid #e4002b;color:#e4002b;font:800 26px/1 Arial;padding:10px 14px;background:#fff">DRAWINGS<br>REQUIRED</div>
    </div></div>`,
  cost: `<div style="position:absolute;inset:0;background:#111;color:#fff;padding:40px 26px;display:flex;flex-direction:column;justify-content:center;gap:26px;${FONT}">
    <div><div style="font:600 18px Archivo;color:#aaa">Drafter, online</div><div style="font:800 58px/1 Archivo;font-stretch:112%">$200–600</div></div>
    <div><div style="font:600 18px Archivo;color:#aaa">Engineer</div><div style="font:800 58px/1 Archivo;font-stretch:112%">~$2,000</div></div>
    <div><div style="font:600 18px Archivo;color:#aaa">Then</div><div style="font:800 58px/1 Archivo;font-stretch:112%">you wait</div></div></div>`,
  end: `<div style="position:absolute;inset:0;background:#111;color:#fff;padding:40px 26px;display:flex;flex-direction:column;justify-content:center;gap:14px;border-top:14px solid #e4002b">
    <div style="font:800 54px/1 Archivo;font-stretch:112%">Deckwright</div>
    <div style="font:500 22px/1.35 Archivo;color:#ddd">Your deck's permit drawings.</div>
    <div style="display:flex;gap:22px;margin-top:22px;flex-wrap:nowrap"><div><div style="font:800 64px/1 Archivo;font-stretch:112%;color:#e4002b">$79</div><div style="color:#aaa;font-size:17px">by card</div></div><div><div style="font:800 64px/1 Archivo;font-stretch:112%;white-space:nowrap">3 min</div><div style="color:#aaa;font-size:17px">no drafter</div></div></div></div>`
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 780, height: 1688 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(() => { Object.defineProperty(window, 'devicePixelRatio', { get: () => 2 }); document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = '2'; const st = document.createElement('style'); st.textContent = '#view{height:470px!important}'; document.head.appendChild(st); }); try{localStorage.clear(); localStorage.setItem('deckwright', JSON.stringify({width:12,depth:10,height:36}))}catch(e){}; addEventListener('pointerdown', (e) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:${e.clientX/2-22}px;top:${e.clientY/2-22}px;width:44px;height:44px;border-radius:50%;background:rgba(228,0,43,.45);border:3px solid #e4002b;pointer-events:none;z-index:999;transition:transform .5s,opacity .5s`; document.body.appendChild(d); requestAnimationFrame(()=>{d.style.transform='scale(1.6)';d.style.opacity='0'}); setTimeout(()=>d.remove(),600); }, true); });
  const p = await ctx.newPage();
  fs.mkdirSync('frames', { recursive: true });
  const cdp = await ctx.newCDPSession(p);
  const frames: [string, number | undefined][] = []; let fi = 0;
  cdp.on('Page.screencastFrame', async (f) => { const n = `frames/${String(fi++).padStart(6,'0')}.jpg`; fs.writeFileSync(n, Buffer.from(f.data, 'base64')); frames.push([n, f.metadata.timestamp]); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) {} });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
  const t0 = Date.now(); const marks: [string, number][] = [];
  const w = (ms: number) => p.waitForTimeout(ms);
  const scene = async (k: string, fn: () => Promise<void>) => { const s = Date.now(); marks.push([k, (s - t0) / 1000]); await fn(); const left = dur[k] * 1000 + 450 - (Date.now() - s); if (left > 0) await w(left); };
  const tap = async (sel: string, n = 1, gap = 420) => { for (let i = 0; i < n; i++) { await p.locator(sel).first().click(); await w(gap); } };
  const scrollTo = (sel: string, block: ScrollLogicalPosition = 'start') => p.evaluate(([s, b]) => document.querySelector(s)!.scrollIntoView({ behavior: 'smooth', block: b as ScrollLogicalPosition }), [sel, block]);
  const card = (html: string) => p.evaluate((h) => { let d = document.getElementById('storycard'); if (!d) { d = document.createElement('div'); d.id = 'storycard'; d.style.cssText = 'position:fixed;inset:0;z-index:300'; document.body.appendChild(d); } d.innerHTML = h; }, html);
  const uncard = () => p.evaluate(() => { const d = document.getElementById('storycard'); if (d) d.remove(); });
  const cap = (t: string) => p.evaluate((t) => { let d = document.getElementById('cap'); if (!d) { d = document.createElement('div'); d.id = 'cap'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:250;background:#111;color:#fff;border-top:6px solid #e4002b;padding:18px 20px 26px;font:800 30px/1.1 Archivo;font-stretch:112%'; document.body.appendChild(d); } d.style.display = t ? 'block' : 'none'; d.textContent = t || ''; }, t);
  const showSheet = async (id: string, s: number, from: [number, number], to: [number, number], ms: number) => {
    await p.evaluate(([id, s, from]: [string, number, [number, number]]) => {
      let o = document.getElementById('sv');
      if (!o) { o = document.createElement('div'); o.id = 'sv'; o.style.cssText = 'position:fixed;inset:0;z-index:90;background:#fff;overflow:hidden'; document.body.appendChild(o); }
      window.deckApp!.tab(id);
      const svg = document.querySelector('#sheetwrap svg')!.outerHTML;
      o.innerHTML = `<div id="svi" style="position:absolute;left:0;top:0;width:${1700*s}px;transform:translate(${-from[0]*s}px,${-from[1]*s}px)">${svg}</div>`;
      o.querySelector('svg')!.style.width = '100%'; o.querySelector('svg')!.style.height = 'auto';
    }, [id, s, from] as [string, number, [number, number]]);
    await w(250);
    await p.evaluate(([s, to, ms]: [number, [number, number], number]) => { const e = document.getElementById('svi')!; e.style.transition = `transform ${ms}ms ease-in-out`; e.style.transform = `translate(${-to[0]*s}px,${-to[1]*s}px)`; }, [s, to, ms] as [number, [number, number], number]);
    await w(ms + 100);
  };
  await p.goto('http://localhost:8765/index.html'); await w(2000);
  await p.evaluate(() => { window.scrollTo(0,0); window.deckApp!.set('width', 15); window.deckApp!.set('depth', 12); window.deckApp!.set('height', 48); window.deck3d!.setView(-0.75, 0.38); window.deck3d!.auto(true); });
  await w(1200);
  const start = (Date.now() - t0) / 1000;
  await scene('want', async () => { await cap('I want a deck.'); });
  await scene('city', async () => { await cap(''); await card(cards.city); await w(400); await cap('The city wants drawings first.'); });
  await scene('cost', async () => { await cap(''); await card(cards.cost); });
  await scene('enter', async () => {
    await p.evaluate(() => { window.deckApp!.set('width', 12); window.deckApp!.set('depth', 10); window.deckApp!.set('height', 36); window.scrollTo(0, 0); });
    await uncard(); await cap('Or: type in your deck.'); await w(600);
    await p.evaluate(() => document.querySelector('aside')!.scrollIntoView({ block: 'start' }));
    await cap(''); await w(300);
    await tap('.num[data-k=width] button:last-child', 3, 380);
    await tap('.num[data-k=depth] button:last-child', 2, 380);
    await tap('.num[data-k=height] button:last-child', 2, 380);
  });
  await scene('math', async () => {
    await p.evaluate(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); window.deck3d!.setView(-0.7, 0.5, 40); window.deckApp!.showStep(0, false); });
    await cap('Sized to code. Built in 3D.'); await w(500);
    for (let i = 1; i <= 6; i++) { await p.evaluate((i) => window.deckApp!.showStep(i, true), i); await w(650); }
    await p.evaluate(() => window.deck3d!.auto(true));
  });
  await scene('sheets', async () => {
    await cap('');
    await showSheet('A1', 0.7, [150, 0], [520, 0], 1100);
    await showSheet('S1', 0.7, [60, 0], [700, 0], 1300);
    await showSheet('S2', 0.7, [30, 0], [560, 0], 1100);
    await showSheet('S3', 0.7, [30, 0], [560, 0], 1200);
    await showSheet('C1', 0.7, [30, 0], [760, 0], 1700);
    await p.evaluate(() => document.getElementById('sv')!.remove());
  });
  await scene('pay', async () => {
    await p.evaluate(() => document.querySelector('#buy')!.scrollIntoView({ block: 'start' }));
    await w(400); await tap('#pay', 1, 500);
    for (const [sel, txt] of [['#c-name', 'Jordan Lee'], ['#c-addr', '418 Palm Ave'], ['#c-email', 'jordan@example.com']]) { await p.fill(sel, txt); await w(260); }
    await w(250); await tap('#paynow', 1, 2200);
    await p.evaluate(() => window.scrollTo(0, 0)); await w(900);
  });
  let pages: string[] = [];
  await scene('pdf', async () => {
    await p.evaluate(() => document.querySelector('#plans')!.scrollIntoView({ block: 'start' })); await w(500);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.locator('#pdf').click()]);
    await dl.saveAs('/tmp/story.pdf');
    execSync('rm -f /tmp/sp-*.png; pdftoppm -r 60 -png /tmp/story.pdf /tmp/sp');
    pages = fs.readdirSync('/tmp').filter(f => f.startsWith('sp-')).sort().map(f => 'data:image/png;base64,' + fs.readFileSync('/tmp/' + f).toString('base64'));
    await p.evaluate((pages) => {
      const o = document.createElement('div'); o.id = 'pv'; o.style.cssText = 'position:fixed;inset:0;z-index:200;background:#3a3a3a;overflow:hidden';
      o.innerHTML = `<div style="height:52px;background:#222;color:#fff;display:flex;align-items:center;padding:0 14px;font:700 16px Arial">deck-plans-15x12.pdf<span style="margin-left:auto;color:#aaa">6 pages</span></div><div id="pvs" style="padding:12px;display:grid;gap:12px;transition:transform 3.6s ease-in-out">${pages.map(s => `<img src="${s}" style="width:100%;display:block;box-shadow:0 4px 14px #0008">`).join('')}</div>`;
      document.body.appendChild(o);
    }, pages);
    await cap('Print-ready PDF.'); await w(500);
    await p.evaluate(() => { document.getElementById('pvs')!.style.transform = 'translateY(-760px)'; });
    await w(3600);
  });
  await scene('end', async () => { await cap(''); await card(cards.end); });
  await w(700);
  await cdp.send('Page.stopScreencast');
  fs.writeFileSync('marks.json', JSON.stringify({ start, marks, t0: t0 / 1000 }));
  fs.writeFileSync('frames.json', JSON.stringify(frames));
  await ctx.close(); await b.close();
})();
