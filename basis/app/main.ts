import * as E from './engine.ts';
import type { Mode, Money, NumKey, ReturnPatch, Response, Status, Cp2000 } from './engine.ts';
import * as PR from './parse.ts';
import type { Parsed, ParsedItem, PdfTextItem, VisionNotice } from './parse.ts';
import * as PK from './packet.ts';
import type { PacketCtx } from './packet.ts';
import { loadScript } from '../../shared/dom.ts';
import { loadJsPDF } from '../../shared/jspdf-cdn.ts';
import { errorCode } from '../../shared/claude.ts';

declare const SAMPLE_TEXT: string;

type Screen = 'start' | 'reading' | 'found' | 'status' | 'income' | 'q' | 'done';
type StepKey = 'basis' | 'basisInh' | 'term' | 'exp' | 'repaid' | 'exc';
interface Resp extends Response { choice?: number; then?: StepKey[]; pending?: boolean; repaid?: Money }
interface Notice extends Parsed { dueDate: string }
interface State {
  v: 3; screen: Screen; source?: string; notice?: Notice; items: ParsedItem[]; resp: Record<string, Resp | undefined>;
  status: Status | ''; income: number | ''; name: string; i: number; step: number; hist: [number, number][];
  exact: boolean; ret: Partial<Record<NumKey, string>>; returnTo?: string; readNote?: string;
}
interface FlowOpt { l: string; r: Resp; then?: StepKey[] }
interface Flow { say: string; why: string; ask: string; opts: FlowOpt[] }
interface StepOpt { l: string; r: Partial<Resp> }
interface StepDef { ask: string; hint?: string; key?: 'basis' | 'exp' | 'repaid'; later?: boolean; opts?: StepOpt[] }
interface PdfViewport { width: number; height: number }
interface PdfPage {
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  getViewport(o: { scale: number }): PdfViewport;
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }): { promise: Promise<void> };
}
interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(o: { data: Uint8Array; disableWorker?: boolean }): { promise: Promise<{ numPages: number; getPage(i: number): Promise<PdfPage> }> };
}
declare global { interface Window { pdfjsLib?: PdfJsLib } }
class CodeError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }

const blank = (): State => ({ v: 3, screen: 'start', items: [], resp: {}, status: '', income: '', name: '', i: 0, step: 0, hist: [], exact: false, ret: {} });
const KEY='basis-cp2000-v3';
const appEl=document.getElementById('app');
if(!appEl)throw new Error('#app missing');
const app: HTMLElement=appEl;
const byId=<T extends HTMLElement>(id: string): T|null=>document.getElementById(id) as T|null;
const ENT: Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=(s: unknown): string=>String(s??'').replace(/[&<>"']/g,c=>ENT[c]??c);
const num=(v: unknown): number=>{const x=parseFloat(String(v??'').replace(/[^0-9.\-]/g,''));return isFinite(x)?x:0};
const $$=(v: number): string=>(v<0?'-$':'$')+Math.round(Math.abs(v)).toLocaleString('en-US');
const ymd=(iso: string): [number,number,number]=>{const[y=0,m=1,d=1]=iso.split('-').map(Number);return[y,m,d]};
const longDate=(iso: string): string=>{if(!iso)return'';const[y,m,d]=ymd(iso);return new Date(y,m-1,d).toLocaleDateString('en-US',{month:'long',day:'numeric'})};
const addDays=(iso: string,k: number): string=>{const[y,m,d]=ymd(iso);const t=new Date(y,m-1,d+k);return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
const KEEP: Record<string,string>={LLC:'LLC',LP:'LP',NA:'NA',USA:'USA',IRA:'IRA'};
const nice=(v: unknown): string=>{const s=String(v||'');if(s!==s.toUpperCase())return s;return s.toLowerCase().replace(/[a-z][a-z'&.]*/g,w=>KEEP[w.toUpperCase().replace(/\./g,'')]||w.charAt(0).toUpperCase()+w.slice(1))};
const daysLeft=(iso: string): number|null=>{if(!iso)return null;const[y,m,d]=ymd(iso);const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(y,m-1,d).getTime()-t.getTime())/864e5)};
const KIND: Record<string,string>={B:'Investment sale',K:'Payment app',NEC:'Freelance pay',MISC:'Other payment',INT:'Bank interest',DIV:'Dividends',W2:'Paycheck',R:'Retirement payout',G:'Unemployment',SSA:'Social Security'};
const EXC=['Left my job in or after the year I turned 55','A permanent disability','Big medical bills','College costs (IRA only)','Buying my first home (IRA only, up to $10,000)','A birth or adoption (up to $5,000)'];

const FLOW: Record<string,(it: ParsedItem)=>Flow>={
 B:it=>({say:`${it.payer} told the IRS you sold investments for ${$$(num(it.amount))}.`,why:it.basisReported?'The IRS used the cost your broker reported.':'They didn’t say what you paid, so the IRS counted all of it as profit.',ask:'Did you pay for what you sold?',opts:[
  {l:'Yes, I bought them',r:{mode:'basis'},then:['basis','term']},
  {l:'I inherited them',r:{mode:'basis',term:'long',inherited:true},then:['basisInh']},
  {l:'It’s already on my tax return',r:{mode:'reported'}},
  {l:'The IRS has it right',r:{mode:'agree'}}]}),
 K:it=>({say:`${it.payer} told the IRS you received ${$$(num(it.amount))} through their app.`,why:'The IRS treated every dollar as business income and added self-employment tax.',ask:'What was that money, mostly?',opts:[
  {l:'Friends or roommates paying me back',r:{mode:'notincome',why:0}},
  {l:'Gifts from family or friends',r:{mode:'notincome',why:1}},
  {l:'Selling my own used things',r:{mode:'notincome',why:2}},
  {l:'Moving my own money around',r:{mode:'notincome',why:3}},
  {l:'Pay for work, or things I sold for profit',r:{mode:'biz'},then:['exp']},
  {l:'It’s already on my tax return',r:{mode:'reported'}}]}),
 NEC:it=>({say:`${it.payer} told the IRS they paid you ${$$(num(it.amount))} for work.`,why:'The IRS taxed all of it, with nothing taken off for what the work cost you.',ask:'Did that work cost you anything?',opts:[
  {l:'Yes, I had costs',r:{mode:'biz'},then:['exp']},
  {l:'No costs',r:{mode:'agree'}},
  {l:'It’s already on my tax return',r:{mode:'reported'}}]}),
 INT:it=>({say:`${it.payer} told the IRS they paid you ${$$(num(it.amount))} in interest.`,why:'Small amounts like this are easy to miss.',ask:'Was it on your tax return?',opts:[{l:'No, I missed it',r:{mode:'agree'}},{l:'Yes, it’s there',r:{mode:'reported'}}]}),
 DIV:it=>({say:`${it.payer} told the IRS they paid you ${$$(num(it.amount))} in dividends.`,why:'Small amounts like this are easy to miss.',ask:'Was it on your tax return?',opts:[{l:'No, I missed it',r:{mode:'agree'}},{l:'Yes, it’s there',r:{mode:'reported'}}]}),
 W2:it=>({say:`${it.payer} told the IRS they paid you ${$$(num(it.amount))} in wages${num(it.withheld)?` and held back ${$$(num(it.withheld))} for tax`:''}.`,why:num(it.withheld)?'The tax they held back counts in your favor either way.':'',ask:'Was this job on your tax return?',opts:[{l:'No, I left it off',r:{mode:'agree'}},{l:'Yes, it’s there',r:{mode:'reported'}},{l:'It’s the same job listed twice',r:{mode:'duplicate'}}]}),
 R:it=>({say:`${it.payer} told the IRS they paid you ${$$(num(it.amount))} from a retirement account.`,why:it.early?'The IRS added income tax plus a 10% early withdrawal charge.':'The IRS added it as income.',ask:'What did you do with that money?',opts:[
  {l:'Moved it into another retirement account',r:{mode:'rollover'}},
  {l:'Kept it',r:{mode:'agree'},then:it.early?['exc']:[]},
  {l:'It’s already on my tax return',r:{mode:'reported'}}]}),
 G:it=>({say:`The state told the IRS it paid you ${$$(num(it.amount))} in unemployment.`,why:'',ask:'Did you pay any of it back?',opts:[{l:'Yes, some of it',r:{mode:'partial'},then:['repaid']},{l:'No',r:{mode:'agree'}},{l:'It’s already on my tax return',r:{mode:'reported'}}]}),
 SSA:it=>({say:`Social Security told the IRS it paid you ${$$(num(it.amount))}.`,why:'',ask:'Were these benefits on your tax return?',opts:[{l:'No, I left them off',r:{mode:'agree'}},{l:'Yes, they’re there',r:{mode:'reported'}}]}),
};
FLOW.MISC=FLOW.NEC;
const flowOf=(it: ParsedItem): Flow|undefined=>FLOW[it.form]?.(it);
const STEP: Record<StepKey,StepDef>={
 basis:{ask:'About how much did you pay for them, in total?',hint:'Your broker’s app or year-end statement calls this “cost basis”. A close figure is fine for now.',key:'basis',later:true},
 basisInh:{ask:'What were they worth when you inherited them?',hint:'The estate paperwork or the broker can tell you.',key:'basis',later:true},
 term:{ask:'Did you own them for more than a year before selling?',opts:[{l:'Yes, more than a year',r:{term:'long'}},{l:'No, a year or less',r:{term:'short'}}]},
 exp:{ask:'Roughly how much did that work cost you?',hint:'Supplies, tools, software, phone, mileage, fees. You’ll want receipts.',key:'exp',later:true},
 repaid:{ask:'How much did you pay back?',key:'repaid'},
 exc:{ask:'Did any of these apply when you took it out?',opts:[...EXC.map((l,i)=>({l,r:{mode:'exception' as const,exc:i}})),{l:'None of these',r:{mode:'agree'}}]},
};

let S: State=blank();
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null') as Partial<State>|null;if(saved&&saved.v)S={...blank(),...saved}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};

function startNotice(parsed: Parsed,source: string): void{
  S={...blank(),screen:'found',source,notice:Object.assign({},parsed,{dueDate:parsed.dueDate||(parsed.noticeDate?addDays(parsed.noticeDate,30):'')}),items:parsed.items.map((it,i)=>Object.assign({},it,{id:'n'+(i+1),payer:nice(it.payer)})),resp:{},status:parsed.status||'',income:'',name:parsed.name||'',i:0,step:0,hist:[],exact:false,ret:{}};
  rebase();
}
let baseCache: ReturnPatch|null=null;
function rebase(): void{
  baseCache=null;
  if(!S.notice)return;
  const f=S.notice.returnFigures||{};
  const status: Status=S.status||'single';
  if(S.exact){const r: ReturnPatch={year:2024,status};for(const[k]of EXF){const v=S.ret[k];if(v!==''&&v!=null)r[k]=num(v)}baseCache=r;return}
  if(f.agi!=null)baseCache=E.baseFromNotice({status,agi:f.agi,ti:f.ti,tax:f.tax,items:S.items,proposedTax:S.notice.proposed?.tax});
  else if(S.income!=='')baseCache={year:2024,status,wages:num(S.income)};
}
function calc(): {c: Cp2000; resp: Record<string,Response>}{
  if(!baseCache)rebase();
  const base: ReturnPatch=baseCache||{year:2024,status:S.status||'single',wages:0};
  const resp: Record<string,Response>={};for(const it of S.items){const r=S.resp[it.id];resp[it.id]=r?Object.assign({},r,r.mode==='partial'&&it.form==='G'?{taxable:num(it.amount)-num(r.repaid)}:{}):{mode:'agree'}}
  const due=S.notice?.dueDate||addDays(today(),30);const[y,m,d]=ymd(due);
  return{c:E.cp2000(base,S.items,resp,{through:[y,m,d]}),resp};
}
function today(): string{const t=new Date();return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`}
const needs=(): ParsedItem[]=>S.items.filter(it=>{const r=S.resp[it.id];return r&&r.pending});

const SCREENS: Record<Screen,()=>string>={start,reading,found,status:askStatus,income:askIncome,q:question,done};
function render(): void{
  const f=SCREENS[S.screen]||start;
  app.innerHTML=f();
  window.scrollTo(0,0);
  const a=app.querySelector<HTMLElement>('[autofocus]');if(a)a.focus({preventScroll:true});
  save();
}
const top=(right=''): string=>`<div class="top"><div class="logo"><i></i>Basis</div>${right}</div>`;

function start(): string{
  return`${top('<span class="sm mute">IRS letter helper</span>')}<section class="hero pad">
   <h1>Got an IRS letter saying you owe more?</h1>
   <p style="margin-top:12px;font-size:18px">Snap a photo of it. We’ll find what the IRS got wrong and write your reply.</p>
   <div class="letter" aria-hidden="true"><b>CP2000 · PROPOSED CHANGES</b><i class="m"></i><i class="s"></i><i></i><i class="m"></i><span class="hl"><span>Amount due</span><span>$15,554</span></span><i class="s"></i><i class="m"></i><span class="x">Reply ✓</span></div>
   <label class="file"><span class="big" style="display:block">Take a photo or upload it</span><input type="file" id="file" accept="image/*,application/pdf" multiple aria-label="Take a photo or upload your IRS letter"></label>
   <div style="text-align:center;margin-top:6px"><button class="link" data-go="sample">Or try it with a sample letter</button></div>
  </section>
  <section class="pad">
   <div class="ticks"><span>About five minutes, one question at a time</span><span>No tax forms to fill in</span><span>You sign and send the reply yourself</span></div>
   <p class="fine">Basis is self-help software, not a tax preparer or lawyer. It doesn’t represent you before the IRS and can’t promise how the IRS will decide. Checking is free; the reply packet is $79.</p>
   <p class="note" id="err" hidden></p>
  </section>`;
}
let stages: string[]=[];
function reading(): string{
  return`${top()}<section class="pad"><h2>Reading your letter</h2><div class="stage">${['Reading the pages','Finding what the IRS added','Checking the IRS’s math'].map((t,i)=>`<div class="${stages[i]==='ok'?'on ok':stages[i]?'on':''}"><i>${stages[i]==='ok'?'✓':''}</i>${t}</div>`).join('')}</div><p class="mute sm" style="margin-top:22px" id="rd">${esc(S.readNote||'')}</p></section>`;
}
function found(): string{
  const N=S.notice;if(!N)return start();
  const p=N.proposed||{},{c}=calc();
  const total=p.total!=null?p.total:c.irs.total;
  const left=daysLeft(N.dueDate);
  const check=p.tax!=null&&baseCache?Math.abs(c.irs.increase-p.tax):null;
  return`${top()}<section class="pad">
   <p class="mute">The IRS wants</p><div class="num">${$$(total)}</div>
   <p style="margin-top:8px">They say ${S.items.length} thing${S.items.length===1?'':'s'} ${S.items.length===1?'was':'were'} missing from your ${N.year||2024} taxes.</p>
   <div class="rows">${S.items.map(it=>`<div><span>${esc(it.payer)}<small>${KIND[it.form]??''}</small></span><b>${$$(num(it.amount))}</b></div>`).join('')}</div>
   ${check!=null?(check<=25?`<div class="note"><i>✓</i><span>We redid the IRS’s math from your letter and got the same answer${check>2?`, within ${$$(check)}`:''}. So we can tell you exactly what each answer saves.</span></div>`:`<div class="note"><i>!</i><span>Our version of the IRS’s math is ${$$(check)} off from your letter. Your answers still work; at the end you can add a few numbers from your tax return to make it exact.</span></div>`):''}
   ${left!=null?`<p style="margin-top:16px"><b>Reply by ${longDate(N.dueDate)}</b> <span class="mute">· ${left>=0?`${left} day${left===1?'':'s'} left`:'late, reply anyway'}</span></p>`:''}
   <p class="mute" style="margin-top:16px">${S.source==='sample'?'This is a sample letter for a made-up person. ':''}Next, a quick question about each one.</p>
  </section><div class="foot"><button class="big" data-go="begin">Go through them</button></div>`;
}
function askStatus(): string{
  return`${qbar()}<section class="pad"><p class="kind">One thing first</p><h2 class="ask" style="margin-top:4px">How did you file your 2024 taxes?</h2>
   ${[['single','On my own'],['mfj','Married, together'],['mfs','Married, separately'],['hoh','Head of household (single parent or caregiver)']].map(([k,l])=>`<button class="opt" data-status="${k}">${l}</button>`).join('')}</section>`;
}
function askIncome(): string{
  return`${qbar()}<section class="pad"><p class="kind">One more thing</p><h2 class="ask" style="margin-top:4px">Roughly what was your total income on your 2024 return?</h2>
   <p class="hint">Your letter didn’t show it. A round number is fine; it sets your tax bracket.</p>
   <label class="money"><span>$</span><input id="amt" inputmode="decimal" autocomplete="off" value="${esc(S.income)}" autofocus aria-label="Total income"></label></section>
   <div class="foot"><button class="big" data-go="income">Continue</button></div>`;
}
function qbar(): string{
  const n=S.items.length,i=Math.min(S.i,n);
  const {c}=calc();const keep=Math.max(0,c.irs.total-c.you.total);
  return`<div class="qbar"><button class="back" data-go="back" aria-label="Back">←</button><div class="prog"><span>${S.screen==='q'?`${i+1} of ${n}`:'Getting started'}</span><div class="dots">${S.items.map((_,k)=>`<i class="${k<i||(k===i&&S.step>0)?'d':''}"></i>`).join('')}</div></div><div class="keep" id="keep"><small>You keep</small>${keep>0?$$(keep):'so far $0'}</div></div>`;
}
function question(): string{
  const it=S.items[S.i];const F=it&&flowOf(it);if(!it||!F)return done();
  const r: Partial<Resp>=S.resp[it.id]||{};
  if(S.step===0){
    return`${qbar()}<section class="pad"><p class="kind">${KIND[it.form]??''}</p><p class="say">${esc(F.say)}</p>${F.why?`<p class="why">${esc(F.why)}</p>`:''}
     <h2 class="ask">${F.ask}</h2>${F.opts.map((o,k)=>`<button class="opt" data-opt="${k}" aria-pressed="${r.choice===k}">${o.l}</button>`).join('')}</section>`;
  }
  const sk=r.then?.[S.step-1];const st=sk&&STEP[sk];if(!st)return done();
  if(st.opts)return`${qbar()}<section class="pad"><p class="kind">${KIND[it.form]??''} · ${esc(it.payer)}</p><h2 class="ask" style="margin-top:4px">${st.ask}</h2>${st.opts.map((o,k)=>`<button class="opt" data-sopt="${k}">${o.l}</button>`).join('')}</section>`;
  const v=st.key?r[st.key]??'':'';
  return`${qbar()}<section class="pad"><p class="kind">${KIND[it.form]??''} · ${esc(it.payer)}</p><h2 class="ask" style="margin-top:4px">${st.ask}</h2>${st.hint?`<p class="hint">${st.hint}</p>`:''}
   <label class="money"><span>$</span><input id="amt" inputmode="decimal" autocomplete="off" value="${esc(v)}" autofocus aria-label="Amount"></label></section>
   <div class="foot"><button class="big" data-go="amt" id="amtGo"${v===''?' disabled':''}>Continue</button>${st.later?`<button class="link" data-go="later">I’ll look it up later</button>`:''}</div>`;
}
const EXF: [NumKey,string][]=[['wages','Wages (line 1z)'],['taxableInt','Taxable interest (2b)'],['ordDiv','Dividends (3b)'],['qualDiv','Qualified dividends (3a)'],['iraTaxable','IRA, taxable (4b)'],['pensionTaxable','Pensions, taxable (5b)'],['ssBenefits','Social Security (6a)'],['capST','Short-term gains (Sch. D 7)'],['capLT','Long-term gains (Sch. D 15)'],['schC','Business profit (Sch. C 31)'],['otherIncome','Other income (Sch. 1)'],['adjustments','Adjustments (Sch. 1 26)'],['ctcKids','Children under 17'],['otherDeps','Other dependents']];
function done(): string{
  const {c}=calc(),N=S.notice;if(!N)return start();
  const keep=Math.max(0,c.irs.total-c.you.total),left=daysLeft(N.dueDate);
  const p=PK.build(ctx(c));
  const pend=needs();
  const owe=c.you.total;
  return`${top('<button class="link" data-go="restart">Start over</button>')}<section class="pad">
   <h2>Your reply is ready.</h2>
   ${pend.length?`<button class="note warn" style="width:100%;border:0;text-align:left;font:inherit;cursor:pointer" data-edit="${S.items.indexOf(pend[0])}"><i>!</i><span>${pend.length} answer${pend.length===1?' still needs a number':'s still need a number'}. Tap to add it.</span></button>`:''}
   <div class="compare"><div><span class="sm mute">IRS asked for</span><b><s>${$$(c.irs.total)}</s></b></div><div><span class="sm mute">You owe about</span><b>${owe<0?$$(-owe)+' back':$$(owe)}</b></div></div>
   <div class="yel"><span>You keep</span><b>${$$(keep)}</b></div>
   <p class="sm" style="margin-top:12px">${brk('The IRS asked for',c.irs)}</p><p class="sm" style="margin-top:4px">${brk('You owe',c.you)}</p>
   <p class="sm mute" style="margin-top:4px">Your letter talks only about the extra tax. Penalty and interest follow from it.</p>
   ${c.irs.penalty&&!c.you.penalty?`<p class="sm mute" style="margin-top:10px">That includes dropping the IRS’s ${$$(c.irs.penalty)} penalty.</p>`:''}
   ${left!=null?`<p style="margin-top:14px"><b>Send it by ${longDate(N.dueDate)}</b> <span class="mute">· ${left>=0?`${left} days left`:'late, send it anyway and call the number on your letter'}</span></p>`:''}
  </section>
  <section class="pad" style="padding-top:0">
   <h3>What to do now</h3>
   <div class="steps">
    <div><div><b>Save and print your reply.</b><p class="mute sm">A short letter in your words, plus the math.</p>
      <label class="field">Your name, for the letter<input id="name" value="${esc(S.name)}" autocomplete="name"></label>
      <button class="big" style="margin-top:12px" data-go="pdf" id="pdfBtn">Save my reply (PDF)</button><p class="sm" id="pdfSt" role="status" style="margin-top:6px"></p></div></div>
    <div><div><b>On the IRS letter’s reply page, tick “${p.anyNo?'I do not agree with some or all of the proposed changes':'I agree with all of the proposed changes'}” and sign it.</b>${S.status==='mfj'?'<p class="mute sm">Both of you sign.</p>':''}</div></div>
    <div><div><b>Sign our letter and add these papers:</b><ul>${p.docs.filter(d=>!/response page|full notice/.test(d)).map(d=>`<li>${esc(d)}</li>`).join('')}<li>A copy of the IRS letter</li></ul></div></div>
    <div><div><b>Mail or fax it all to the address on your IRS letter.</b><p class="mute sm">Some letters also let you upload online. Keep a copy and proof of sending.</p></div></div>
   </div>
   <h3 style="margin-top:28px">Your answers</h3>
   <div class="ans">${S.items.map((it,k)=>{const r: Partial<Resp>=S.resp[it.id]||{};const o=r.choice===undefined?undefined:flowOf(it)?.opts[r.choice];return`<button data-edit="${k}"><span>${esc(it.payer)}<small>${esc(o?o.l:'Not answered')}${r.basis!=null&&r.basis!==''?' · paid '+$$(num(r.basis)):''}${num(r.exp)?' · costs '+$$(num(r.exp)):''}</small></span><u>Change</u></button>`}).join('')}</div>
   <details><summary>Read the letter</summary><div class="lt">${esc(PK.letterText(p))}</div><button class="link" data-go="copy">Copy the letter</button></details>
   <details${S.exact?' open':''}><summary>Make it exact with your tax return (optional)</summary>${exactForm()}</details>
   <p class="fine">Figures follow 2024 IRS rules and tables; interest is an estimate at IRS rates to your reply date. Basis is self-help software, not a tax preparer or lawyer. It doesn’t represent you and can’t promise the IRS’s decision. You review, sign and send the reply yourself.</p>
  </section>`;
}
function brk(lead: string,o: Cp2000['irs']): string{const parts=[`${$$(o.increase)} extra tax`];if(o.penalty)parts.push(`${$$(o.penalty)} penalty`);if(o.interest>=1)parts.push(`about ${$$(o.interest)} interest`);let t=`${lead} ${parts.join(' + ')}`;if(o.addWithheld)t+=`, minus ${$$(o.addWithheld)} already withheld`;return t+'.'}
function exactForm(): string{
  return`<p class="sm mute" style="margin-bottom:10px">Only if you want the last few dollars right. Copy from your 2024 Form 1040; leave blank what doesn’t apply.</p><div class="grid2">${EXF.map(([k,l])=>`<label>${l}<input id="x-${k}" data-x="${k}" inputmode="decimal" value="${esc(S.ret[k]??'')}"></label>`).join('')}</div>
  <label class="field" style="display:flex;gap:10px;align-items:center;color:var(--ink)"><input type="checkbox" id="useExact" ${S.exact?'checked':''} style="width:22px;height:22px;min-height:0;accent-color:var(--ink)">Use these numbers instead of the letter’s totals</label>`;
}
function ctx(c: Cp2000): PacketCtx{const N=S.notice;return{name:S.name,status:S.status||'single',year:N?.year||2024,noticeDate:N?.noticeDate??'',dueDate:N?.dueDate??'',ssnLast4:N?.ssnLast4,items:S.items,resp:calc().resp,res:c,approx:!S.exact}}

function next(): void{
  const it=S.items[S.i],r=it&&S.resp[it.id];
  if(r&&r.then&&S.step<r.then.length){S.step++;return render()}
  if(S.returnTo==='done'){S.returnTo='';S.screen='done';return render()}
  S.i++;S.step=0;
  if(S.i>=S.items.length){S.screen='done';S.i=S.items.length}
  render();
}
function choose(it: ParsedItem|undefined,k: number): void{
  const o=it&&flowOf(it)?.opts[k];if(!it||!o)return;
  const prev: Partial<Resp>=S.resp[it.id]||{};
  S.resp[it.id]=Object.assign({},o.r,{choice:k,then:o.then||[]},prev.choice===k?{basis:prev.basis,exp:prev.exp,repaid:prev.repaid,term:o.r.term||prev.term,pending:prev.pending}:{});
  S.hist.push([S.i,S.step]);
  next();
}

const curStep=(): {r: Resp; st: StepDef}|null=>{const it=S.items[S.i];const r=it&&S.resp[it.id];const sk=r&&r.then?.[S.step-1];const st=sk&&STEP[sk];return r&&st?{r,st}:null};
const amtValue=(): string=>byId<HTMLInputElement>('amt')?.value??'';

app.addEventListener('click',async e=>{
  const b=e.target instanceof Element?e.target.closest('button'):null;if(!b)return;
  const g=b.dataset.go;
  if(g==='sample'){startNotice(PR.parseNotice(SAMPLE_TEXT),'sample');return render()}
  if(g==='begin'){S.hist=[];S.i=0;S.step=0;S.screen=!S.status?'status':(!baseCache?'income':'q');return render()}
  if(b.dataset.status){S.status=b.dataset.status as Status;rebase();S.screen=baseCache?'q':'income';return render()}
  if(g==='income'){const v=amtValue();if(!v)return;S.income=num(v);rebase();S.screen='q';return render()}
  if(g==='back'){
    if(S.screen!=='q'||!S.hist.length){S.screen=S.returnTo==='done'?'done':'found';S.returnTo='';return render()}
    const h=S.hist.pop();if(h){S.i=h[0];S.step=h[1]}S.screen='q';return render();
  }
  if(b.dataset.opt!=null){choose(S.items[S.i],+b.dataset.opt);return}
  if(b.dataset.sopt!=null){const cs=curStep();const o=cs?.st.opts?.[+b.dataset.sopt];if(cs&&o)Object.assign(cs.r,o.r);S.hist.push([S.i,S.step]);return next()}
  if(g==='amt'){const cs=curStep();if(cs){if(cs.st.key)cs.r[cs.st.key]=amtValue();delete cs.r.pending}S.hist.push([S.i,S.step]);return next()}
  if(g==='later'){const it=S.items[S.i],r=it&&S.resp[it.id];if(r)r.pending=true;S.hist.push([S.i,S.step]);return next()}
  if(b.dataset.edit!=null){S.screen='q';S.i=+b.dataset.edit;S.step=0;S.hist=[];S.returnTo='done';return render()}
  if(g==='restart'){S=blank();return render()}
  if(g==='copy'){try{await navigator.clipboard.writeText(PK.letterText(PK.build(ctx(calc().c))));b.textContent='Copied'}catch(x){b.textContent='Couldn’t copy. Select the text instead.'}return}
  if(g==='pdf'){return makePdf(b)}
  return undefined;
});
app.addEventListener('input',e=>{
  const t=e.target;if(!(t instanceof HTMLInputElement))return;
  if(t.id==='amt'){const go=byId<HTMLButtonElement>('amtGo');if(go)go.disabled=!t.value;liveAmt(t.value);return}
  if(t.id==='name'){S.name=t.value;save();return}
  if(t.dataset.x){S.ret[t.dataset.x as NumKey]=t.value;if(S.exact){rebase();refreshDone()}save();return}
  if(t.id==='useExact'){S.exact=t.checked;rebase();refreshDone();return}
});
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target instanceof HTMLElement&&e.target.id==='amt'){const go=byId<HTMLButtonElement>('amtGo')||app.querySelector<HTMLButtonElement>('[data-go=income]');if(go&&!go.disabled)go.click()}});
function liveAmt(v: string): void{
  const it=S.items[S.i];if(!it||S.screen!=='q')return;
  const cs=curStep();if(!cs)return;const {r,st}=cs;const key=st.key;
  const old=key?r[key]:undefined;if(key)r[key]=v;
  const {c}=calc();if(key)r[key]=old;
  const k=byId('keep');if(k){const v=Math.max(0,c.irs.total-c.you.total);k.innerHTML=`<small>You keep</small>${v>0?$$(v):'so far $0'}`}
}
function refreshDone(): void{const y=window.scrollY;const open=[...app.querySelectorAll('details')].map(d=>d.open);const f=document.activeElement&&document.activeElement.id;app.innerHTML=done();[...app.querySelectorAll('details')].forEach((d,i)=>d.open=!!open[i]);window.scrollTo(0,y);if(f){const el=document.getElementById(f);if(el){el.focus({preventScroll:true});if(el instanceof HTMLInputElement&&el.type!=='checkbox'){const l=el.value.length;el.setSelectionRange(l,l)}}}save()}

const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
function stage(i: number,v: string): void{stages[i]=v;if(S.screen==='reading')app.innerHTML=reading()}
async function vision(blobs: Blob[]): Promise<Parsed>{
  const sample=window.claude?await window.claude.use('sample'):null;
  if(!sample)throw new CodeError('none');
  const lim=await sample.limits().catch(()=>null);
  if(!lim||!lim.images)throw new CodeError('none');
  const out=await sample.json(PR.VISION_PROMPT,{images:blobs.slice(0,lim.images.maxCount),modelTier:'default'});
  return PR.fromVisionJSON(typeof out==='object'&&out!==null?out as VisionNotice:{});
}
async function handleFiles(list: FileList): Promise<void>{
  const files=[...list];if(!files.length)return;
  stages=['on'];S={...blank(),screen:'reading'};S.readNote='';app.innerHTML=reading();
  try{
    let parsed: Parsed,source='upload';
    const pdf=files.find(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name));
    if(pdf){
      await loadScript(PDFJS+'pdf.min.js');await loadScript(PDFJS+'pdf.worker.min.js');
      const lib=window.pdfjsLib;if(!lib)throw new CodeError('load');lib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';
      const doc=await lib.getDocument({data:new Uint8Array(await pdf.arrayBuffer()),disableWorker:true}).promise;
      let text='';const pgs: PdfPage[]=[];
      for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);text+=PR.linesFromPdfItems((await pg.getTextContent()).items)+'\n';if(i<=6)pgs.push(pg)}
      stage(0,'ok');stage(1,'on');
      parsed=PR.parseNotice(text);
      if(!parsed.items.length){
        const blobs: Blob[]=[];for(const pg of pgs){const v=pg.getViewport({scale:1.6});const cv=document.createElement('canvas');cv.width=v.width;cv.height=v.height;const cx=cv.getContext('2d');if(!cx)continue;await pg.render({canvasContext:cx,viewport:v}).promise;const bl=await new Promise<Blob|null>(r=>cv.toBlob(r,'image/jpeg',.85));if(bl)blobs.push(bl)}
        parsed=await vision(blobs);source='vision';
      }
    }else{
      stage(0,'ok');stage(1,'on');
      S.readNote='Claude is reading your photo. This can take up to a minute.';const el=document.getElementById('rd');if(el)el.textContent=S.readNote;
      parsed=await vision(files.filter(f=>/^image\//.test(f.type)));source='vision';
    }
    if(!parsed.items.length)throw new CodeError('empty');
    stage(1,'ok');stage(2,'on');
    startNotice(parsed,source);S.screen='reading';
    await new Promise(r=>setTimeout(r,500));stage(2,'ok');await new Promise(r=>setTimeout(r,350));
    S.screen='found';render();
  }catch(err){
    S=blank();render();
    const MSG: Record<string,string>={none:'Reading photos needs the Claude app, which this view doesn’t have. Try the PDF of your letter, or the sample.',not_granted:'Photo reading wasn’t allowed. Try the PDF of your letter instead.',rate_limited:'Too many tries just now. Wait a minute and try again.',empty:'We couldn’t find the list of changes on that letter. Try a clearer photo that shows every page, flat and well lit.'};const m=MSG[errorCode(err)??'']||'That file couldn’t be read. Try a clearer photo or the PDF of your letter.';
    const n=byId('err');if(!n)return;n.hidden=false;n.textContent=m;n.scrollIntoView({behavior:'smooth',block:'center'});
  }
}
app.addEventListener('change',e=>{const t=e.target;if(t instanceof HTMLInputElement&&t.id==='file'&&t.files){void handleFiles(t.files);t.value=''}});
async function makePdf(b: HTMLButtonElement): Promise<void>{
  const st=byId('pdfSt');if(!st)return;b.disabled=true;st.textContent='Making your PDF…';
  try{
    const doc=PK.pdf(await loadJsPDF(),ctx(calc().c));
    const dl=window.claude?await window.claude.use('downloads'):null;
    if(!dl){st.textContent='Saving files needs the Claude app. Open this page in Claude to save the PDF.';return}
    const name=`IRS-reply-${S.notice?.year||2024}${S.name?'-'+S.name.replace(/[^A-Za-z]+/g,'-'):''}.pdf`;
    await dl.save({filename:name,data:doc.output('arraybuffer')});
    st.textContent='Saved. Print it, sign it, and send it with your papers.';
  }catch(e){st.textContent=errorCode(e)==='declined'?'Not saved.':'Couldn’t save the PDF. Try again.'}
  finally{b.disabled=false}
}
if(S.screen==='reading')S.screen=S.notice?'found':'start';
if(S.notice)rebase();
render();
