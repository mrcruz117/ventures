import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import type { Page } from 'playwright';
import type {} from '../../app/page.ts';

const dur: Record<string, number> = {};for(const l of fs.readFileSync('durs.txt','utf8').trim().split('\n')){const[k,v]=l.split(' ');dur[k]=+v}
const S='http://localhost:8822/';const W=390,H=844;const PAD=0.5;
const sleep=(ms: number)=>new Promise<void>(r=>setTimeout(r,ms));
async function smooth(p: Page,y: number,ms: number){await p.evaluate(([y,ms])=>new Promise<void>(r=>{const s=scrollY,t0=performance.now();function f(t: number){const k=Math.min(1,(t-t0)/ms);const e=k<.5?2*k*k:1-((-2*k+2)**2)/2;scrollTo(0,s+(y-s)*e);k<1?requestAnimationFrame(f):r()}requestAnimationFrame(f)}),[y,ms])}
const yOf=(p: Page,sel: string)=>p.evaluate(s=>{const e=document.querySelector(s)!;return e.getBoundingClientRect().top+scrollY-70},sel);
interface Scene { url: string; pre?: (p: Page) => Promise<unknown>; run: (p: Page, d: number) => Promise<void> }
const scenes: Record<string, Scene>={
 intro:{url:'file:///tmp/v/card.html',pre:async p=>p.evaluate(()=>{document.getElementById('b')!.innerHTML='<p>Deckwright · getting found</p><h1>A homeowner in Minneapolis needs deck plans.</h1><p>Here\'s the path from a search to a plan set.</p>'}),run:async()=>{}},
 search:{url:'file:///tmp/v/search.html',run:async(p,d)=>{const q='deck permit minneapolis';for(const c of q){await p.evaluate(c=>document.getElementById('q')!.textContent+=c,c);await sleep(85)}await sleep(500);await p.evaluate(()=>{document.getElementById('r1')!.classList.add('on');document.getElementById('r2')!.classList.add('on')});await sleep(d-q.length*85-500)}},
 land:{url:S+'permits/minneapolis-mn.html',run:async(p,d)=>{await sleep(3000);await smooth(p,210,1600);await sleep(d-4600)}},
 verdict:{url:S+'permits/minneapolis-mn.html',pre:async p=>p.evaluate(()=>scrollTo(0,640)),run:async(p,d)=>{await sleep(1200);await smooth(p,await yOf(p,'.verdict'),1800);await sleep(d-3000)}},
 asks:{url:S+'permits/minneapolis-mn.html',pre:async p=>{const y=await yOf(p,'.asks');await p.evaluate(y=>scrollTo(0,y-160),y)},run:async(p,d)=>{await sleep(600);const y=await yOf(p,'.asks');await smooth(p,y+520,d*0.75);await sleep(d*0.25-600)}},
 tap:{url:S+'permits/minneapolis-mn.html',pre:async p=>{},run:async(p,d)=>{await sleep(900);const b=(await p.$('.hero a.btn.red'))!;const bb=(await b.boundingBox())!;await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await b.evaluate(e=>{(e as HTMLElement).style.filter='brightness(.8)'});await sleep(300);await b.click();await sleep(d-1200)}},
 enter:{url:S+'app/index.html?j=minneapolis-mn',pre:async p=>{await sleep(2500)},run:async(p,d)=>{const up=(await p.$('.num[data-k=width] button:last-child'))!;await sleep(700);await up.click();await sleep(900);await p.evaluate(()=>window.deck3d&&window.deck3d!.auto(true));await sleep(d-1600)}},
 sheets:{url:S+'app/index.html?j=minneapolis-mn',pre:async p=>{await sleep(2500);await p.evaluate(()=>{window.deckApp&&window.deckApp!.set('width',16);});await p.evaluate(()=>document.querySelector('#plans')!.scrollIntoView())},run:async(p,d)=>{await sleep(900);await p.click('#tabs button[data-id=S2]');await sleep(800);await p.click('#zoom');await p.evaluate(()=>{const w=document.querySelector('#sheetwrap')!;w.scrollLeft=0});await sleep(d-1700)}},
 pay:{url:S+'app/index.html?j=minneapolis-mn',pre:async p=>{await sleep(2500);await p.evaluate(()=>{window.deckApp!.set('width',16);window.deck3d&&window.deck3d!.auto(false);document.querySelector('#buy')!.scrollIntoView()});await p.click('#pay');await p.fill('#c-name','Sample Owner');await p.fill('#c-addr','100 Sample St, Minneapolis');await p.fill('#c-email','owner@example.com');await sleep(500)},run:async(p,d)=>{await sleep(1000);await p.click('#paynow');await sleep(Math.max(500,d-1000))}},
 end:{url:'file:///tmp/v/card.html',pre:async p=>p.evaluate(()=>{document.getElementById('b')!.innerHTML='<div class="k">13</div><p>places live, each from the department\'s own pages</p><div class="k">1</div><p>data file. Add a row, get a new page</p><h1 style="margin-top:20px">Search finds it. Nobody sells.</h1>'}),run:async()=>{}}
};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
fs.mkdirSync('clips',{recursive:true});
const only=process.argv.slice(2);for(const [k,sc] of Object.entries(scenes)){if(only.length&&!only.includes(k))continue;const d=(dur[k]+PAD)*1000;
 const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,recordVideo:{dir:"raw/"+k,size:{width:W,height:H}},isMobile:true,hasTouch:true});
 await ctx.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
 const t0=Date.now();const p=await ctx.newPage();await p.goto(sc.url);await sleep(1200);if(sc.pre)await sc.pre(p);await sleep(300);
 const start=(Date.now()-t0)/1000;await sc.run(p,d);await sleep(150);
 const vp=await p.video()!.path();await ctx.close();
 execSync(`ffmpeg -y -v error -ss ${start.toFixed(2)} -i ${vp} -i ${k}.wav -t ${(d/1000).toFixed(2)} -filter_complex "[0:v]fps=30,scale=780:1688:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=12[v];[1:a]apad,atrim=0:${(d/1000).toFixed(2)},aresample=44100[a]" -map "[v]" -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 22 -c:a aac -ar 44100 -ac 1 clips/${k}.mp4`);
 console.log(k,start.toFixed(2),d)}
await b.close();
const order=Object.keys(scenes);fs.writeFileSync('clips/list.txt',order.map(k=>`file '${k}.mp4'`).join('\n'));
execSync('ffmpeg -y -v error -f concat -safe 0 -i clips/list.txt -c copy deckwright-found-by-search.mp4');console.log('done')})();
