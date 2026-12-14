// Screenshots the intake tool through a full sample run and reports overflow.
// Usage: node intake/app/shots.ts <width> <height> <light|dark> <tag> [out dir]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const url=pathToFileURL(path.join(import.meta.dirname,'index.html')).href;
const [W,H,scheme,tag,dir='/tmp/intake-shots']=process.argv.slice(2);
fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:+W,height:+H},colorScheme:scheme as 'light'|'dark',deviceScaleFactor:2});
const errs: string[]=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const shot=async (n: string)=>{await p.screenshot({path:`${dir}/${tag}-${n}.png`});};
const over=async (n: string)=>{const o=await p.evaluate(()=>{const w=innerWidth;const bad: string[]=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();if(r.width&&r.right>w+1&&getComputedStyle(e).position!=='fixed'){let a: Element|null=e,clipped=false;while(a=a.parentElement){const s=getComputedStyle(a);if(s.overflowX!=='visible'&&a.getBoundingClientRect().right<=w+1){clipped=true;break}}if(!clipped)bad.push(e.tagName+'.'+e.className+' '+Math.round(r.right))}}return bad.slice(0,8)});if(o.length)console.log('OVERFLOW',n,o)};
await p.goto(url);await p.waitForTimeout(800);await shot('1-home');await over('home');
await p.click('#h-new');await p.waitForTimeout(400);await shot('2-new');await over('new');
await p.goto(url+'#sample');await p.waitForTimeout(400);
// timing
const t: number[]=[];let last=0;for(let i=0;i<6;i++){const s=Date.now();await p.waitForFunction(n=>document.querySelectorAll('.msg').length>n,last,{timeout:6000});last=await p.evaluate(()=>document.querySelectorAll('.msg').length);t.push(Date.now()-s)}
console.log('turn gaps ms',t.join(','));
await p.waitForTimeout(3000);await shot('3-replay');await over('replay');
for(let i=0;i<30;i++){await p.click('#rp-x');await p.waitForTimeout(60)}
await p.waitForTimeout(900);await shot('4-replay-mid');
if(+W<900){await p.click('#tray');await p.waitForTimeout(500);await shot('5-captured-sheet');await p.keyboard.press('Escape');}
for(let i=0;i<40;i++){if(await p.$('.endcard'))break;await p.click('#rp-x');await p.waitForTimeout(40)}
await p.waitForTimeout(800);await shot('6-replay-end');
await p.click('#rp-go');await p.waitForTimeout(800);await shot('7-spec-top');await over('spec');
const secs=['s-oq','s-wf','s-rules','s-roles','s-things','s-pains'];
for(const s of secs){await p.evaluate(id=>{const e=document.getElementById(id)!;document.querySelector('main')!.scrollTop=e.offsetTop-60+ (e.closest('.spec')?0:0)},s);await p.waitForTimeout(300);await shot('8-'+s)}
// confirm + edit a rule
await p.evaluate(()=>document.querySelector('#s-rules')!.scrollIntoView());await p.waitForTimeout(200);
await p.click('.rule [data-act=cfm]');await p.click('.rule:nth-child(2) [data-act=edit]');await p.waitForTimeout(200);
await p.evaluate(()=>{const e=document.querySelector('.rule:nth-child(2)')!;document.querySelector('main')!.scrollTop+=e.getBoundingClientRect().top-120});await p.waitForTimeout(200);
await shot('9-rule-edit');
await p.fill('#re-t','Deposit is 50% of the quote total, tax and service charge included.');await p.click('[data-act=save]');
await p.click('#r-all');await p.waitForTimeout(300);await shot('10-confirmall');
await p.click('#d-ap');await p.waitForTimeout(400);await shot('11-approve-sheet');await p.click('#ap-y');await p.waitForTimeout(300);
await p.click('#d-tk');await p.waitForTimeout(700);await shot('12-generating');await p.waitForTimeout(1600);
await shot('13-tickets');await over('tickets');
await p.click('.tkt details:last-of-type summary');await p.waitForTimeout(200);
await p.evaluate(()=>{document.querySelector('main')!.scrollTop=700});await p.waitForTimeout(300);await shot('14-tickets-scroll');
await p.click('#tk-copy');await p.waitForTimeout(500);await shot('15-copy');
console.log('errors',errs);
await b.close();
