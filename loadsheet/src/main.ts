import { jsPDF } from 'jspdf';
import * as E from './engine.ts';
import type { Input, Calculated, Load } from './engine.ts';
import { buildPDF } from './pdf.ts';
import type { Job } from './pdf.ts';
import { byId as $, esc, closestEl } from '../../shared/dom.ts';
import { downloads, errorCode } from '../../shared/claude.ts';
import type { Downloads } from '../../shared/claude.ts';

const fmt=E.fmt0;

type Appliance = [key: string, label: string, va: number];
interface HoAnswers { add: string|null; ev: string|null; tons: string|null; strips: string|null; replace: string|null; svc: string|null; size: string|null; have: Record<string, number> }
interface ProAnswers {
  nec: string|null; bldg: string|null; sys: string|null; svc: string|null; meth: string|null; src: string|null;
  kw: number; days: number; hvadd: number; solar: string|null; sqft: number; sac: number; lau: number; hunits: number;
  have: Record<string, number>; ev: string|null; lim: string|null; lima: number; hp: number; res: number; cool: number; other: number;
  ahj: string|null; hv100: boolean;
}
type Answers = HoAnswers | ProAnswers;
interface State { role: 'ho'|'pro'|null; i: number; ho: HoAnswers; pro: ProAnswers; job: Required<Omit<Job,'date'>> }
type Sub = string | ((a: ProAnswers) => string);
interface Tile { v: string; b: string|number; s?: Sub }
interface BaseStep {
  id: string; q: string; help?: string; key?: string; cls?: string; tiles?: Tile[]; multi?: Tile[];
  form?: 'kw'|'size'|'lim'|'hvac'|'ahj'; va?: number;
}
interface HoStep extends BaseStep { key?: keyof HoAnswers & string; show?: (a: HoAnswers) => boolean }
interface ProStep extends BaseStep { key?: keyof ProAnswers & string; show?: (a: ProAnswers) => boolean }
type AnyStep = HoStep | ProStep;
interface HoLoad extends Load { k: string }

const HO_HAVE: Appliance[]=[['range','Stove or oven',12000],['dry','Clothes dryer',5000],['wh','Water heater, tank',4500],['tank','Water heater, tankless',24000],['heat','Electric furnace or baseboard heat',10000],['cool','Central AC or heat pump',4500],['tub','Hot tub',7200],['pool','Pool pump',1800],['well','Well pump',1500]];
const PRO_HAVE: Appliance[]=[['range','Electric range',12000],['cook','Cooktop',7000],['oven','Wall oven',4000],['dry','Electric dryer',5000],['wh','Water heater',4500],['tank','Tankless water heater',18000],['dw','Dishwasher',1200],['disp','Disposal',900],['mw','Built-in microwave',1500],['tub','Hot tub',7200],['pool','Pool pump',1800],['well','Well pump',1500],['heat','Existing electric heat',10000],['cool','Existing AC or heat pump',5760]];
const HO2PRO: Record<string,string>={range:'range',dry:'dry',wh:'wh',tank:'tank',tub:'tub',pool:'pool',well:'well',heat:'heat',cool:'cool'};
const SIZES: Appliance[]=[['<1000','Under 1,000',800],['1000','1,000–1,500',1250],['1500','1,500–2,000',1750],['2000','2,000–2,500',2250],['2500','2,500–3,500',3000],['3500','Over 3,500',4000]];

const fresh=(): State=>({role:null,i:0,
  ho:{add:null,ev:null,tons:null,strips:null,replace:null,svc:null,size:null,have:{range:1,dry:1,wh:1,cool:1}},
  pro:{nec:null,bldg:null,sys:null,svc:null,meth:null,src:null,kw:7.2,days:30,hvadd:0,solar:null,sqft:1850,sac:2,lau:1,hunits:1,
    have:{range:12000,dry:5000,wh:4500,dw:1200,disp:900,cool:5760},ev:null,lim:null,lima:32,hp:0,res:0,cool:0,other:0,ahj:null,hv100:false},
  job:{address:'',customer:'',jurisdiction:'',permit:'',preparer:'',company:'',license:''}});
let S: State;
try{const s=JSON.parse(localStorage.getItem('loadsheet3')||'null') as State|null;S=s&&s.ho&&s.pro&&s.job?s:fresh()}catch(e){S=fresh()}
const save=()=>{try{localStorage.setItem('loadsheet3',JSON.stringify(S))}catch(e){}};

function hoInput(): Input & { appliances: HoLoad[] }{
  const h=S.ho,has=(k: string): boolean=>!!h.have[k],va=(k: string): number=>HO_HAVE.find(x=>x[0]===k)?.[2]??0;
  const sq=(SIZES.find(x=>x[0]===h.size)??SIZES[2]??['',0,1750])[2];
  const evA=h.add==='hp'?0:(h.ev==='unsure'||!h.ev?48:+h.ev);
  const tons=h.add==='ev'||!h.add?0:(h.tons==='unsure'||!h.tons?3:+h.tons);
  const strips=h.add==='ev'||!h.add?0:(h.strips==='unsure'?10000:+(h.strips||0));
  const replaceAC=h.add&&h.add!=='ev'&&h.replace==='yes';
  return {nec:'2023',method:'83',volts:240,phase:'single',service:h.svc==='unsure'||!h.svc?100:+h.svc,existing:true,units:1,
    sqft:sq,sac:2,laundry:1,
    appliances:[...HO_HAVE.filter(([k])=>k!=='heat'&&k!=='cool'&&has(k)).map(([k,n,v])=>({name:n,va:v,k})),{name:'Dishwasher',va:1200,k:'dw'},{name:'Disposal',va:900,k:'disp'}],
    existHeat:has('heat')?va('heat'):0,existCool:has('cool')&&!replaceAC?va('cool'):0,existHeatUnits:1,
    newHP:tons*1500,newRes:strips,newCool:0,newOther:[],
    ev:{amps:evA,mode:'none',limitA:0},rules:{ev:'pool',hvac100:false},p87:{source:'12mo',kw:0,days:365,solar:false}};
}
function proInput(): Input{
  const p=S.pro;
  return {nec:p.nec||'2023',method:p.meth||'83',volts:p.sys==='208'?208:240,phase:p.sys==='three'?'three':'single',service:Number(p.svc)||0,
    existing:p.bldg!=='new',units:p.bldg==='multi'?2:1,sqft:p.sqft,sac:p.sac,laundry:p.lau,
    appliances:PRO_HAVE.filter(([k])=>k!=='heat'&&k!=='cool'&&p.have[k]!==undefined).map(([k,n])=>({name:n,va:p.have[k]})),
    existHeat:p.have.heat||0,existCool:p.have.cool||0,existHeatUnits:p.have.heat?p.hunits:0,
    newHP:p.hp,newRes:p.res,newCool:p.cool,newHeatUnits:p.res?1:0,newOther:p.other?[{name:'Other new load',va:p.other}]:[],
    ev:{amps:Number(p.ev)||0,mode:Number(p.ev)?(p.lim||'none'):'none',limitA:p.lima},rules:{ev:p.ahj||'pool',hvac100:p.hv100},
    p87:{source:p.src||'12mo',kw:p.kw,days:p.src==='30day'?p.days:365,solar:p.solar==='yes',hvacAdd:p.src==='30day'?p.hvadd:0}};
}
const cur=()=>E.calc(S.role==='ho'?hoInput():proInput());

const T=(v: string,b: string|number,s?: Sub): Tile=>({v,b,s});
const HO: HoStep[]=[
 {id:'add',q:'What are you adding?',key:'add',cls:'one',tiles:[T('ev','EV charger','Level 2, 240 V'),T('hp','Heat pump','Heating and cooling'),T('both','Both')]},
 {id:'ev',show:h=>h.add!=='hp',q:'Which charger?',help:'It says on the box or spec sheet. Most wall chargers are 48 A.',key:'ev',
  tiles:[T('24','24 A','Small or portable'),T('32','32 A','Common plug-in'),T('40','40 A','Wall or plug-in'),T('48','48 A','Most wall chargers'),T('unsure','Not sure','We\'ll assume 48 A')]},
 {id:'tons',show:h=>h.add!=='ev',q:'How big is the heat pump?',help:'Your installer\'s quote gives the size in tons.',key:'tons',
  tiles:[T('2','2 ton','Up to ~1,200 sq ft'),T('3','3 ton','~1,200–1,800 sq ft'),T('4','4 ton','~1,800–2,400 sq ft'),T('5','5 ton','Larger homes'),T('unsure','Not sure','We\'ll assume 3 ton')]},
 {id:'strips',show:h=>h.add!=='ev',q:'Backup electric heat?',help:'Heat strips help in cold snaps and draw a lot of power.',key:'strips',
  tiles:[T('0','None'),T('5000','5 kW'),T('10000','10 kW'),T('15000','15 kW'),T('unsure','Not sure','We\'ll assume 10 kW')]},
 {id:'replace',show:h=>h.add!=='ev',q:'Is it replacing your central AC?',key:'replace',tiles:[T('yes','Yes'),T('no','No')]},
 {id:'svc',q:'What number is on your main breaker?',help:'The big breaker at the top of your electrical panel. It usually says 100, 150 or 200.',key:'svc',cls:'three',
  tiles:[T('60','60'),T('100','100'),T('125','125'),T('150','150'),T('200','200'),T('unsure','Not sure','We\'ll use 100')]},
 {id:'size',q:'How big is your home?',help:'Living area in square feet.',key:'size',tiles:SIZES.map(([v,b])=>T(v,b))},
 {id:'have',q:'What runs on electricity now?',help:'Tap all that apply. Skip anything that runs on gas.',multi:HO_HAVE.map(([v,b])=>T(v,b))},
];
const PRO: ProStep[]=[
 {id:'nec',q:'Which NEC does your inspector enforce?',key:'nec',tiles:[T('2017','2017'),T('2020','2020'),T('2023','2023'),T('2026','2026','Article 120')]},
 {id:'bldg',q:'What kind of building?',key:'bldg',cls:'one',tiles:[T('existing','Existing house, one unit'),T('new','New construction'),T('multi','Two or more units')]},
 {id:'sys',q:'Which service?',key:'sys',cls:'one',tiles:[T('240','120/240 V single-phase'),T('208','208Y/120 V three-wire'),T('three','Three-phase')]},
 {id:'svc',q:'Main breaker rating?',key:'svc',cls:'three',tiles:[60,100,125,150,200,225,320,400,600].map(v=>T(String(v),v+' A'))},
 {id:'meth',q:'How will you size the existing load?',key:'meth',cls:'one',tiles:[T('83','Calculate it',p=>p.nec==='2026'?'120.83':'220.83'),T('87','Measured demand',p=>p.nec==='2026'?'120.87':'220.87, utility or recorder data')]},
 {id:'src',show:p=>p.meth==='87',q:'Where is the demand data from?',key:'src',cls:'one',tiles:[T('12mo','12 months of utility data'),T('30day','A 30-day recording')]},
 {id:'kw',show:p=>p.meth==='87',q:'Highest 15-minute demand?',form:'kw'},
 {id:'solar',show:p=>p.meth==='87',q:'Solar, wind or peak shaving on this service?',key:'solar',tiles:[T('no','No'),T('yes','Yes')]},
 {id:'size',show:p=>p.meth!=='87',q:'Living area and circuits',form:'size'},
 {id:'have',show:p=>p.meth!=='87',q:'What\'s already there?',help:'Tap to add. Change the VA to match the nameplate.',multi:PRO_HAVE.map(([v,b])=>T(v,b)),va:1},
 {id:'ev',q:'Which EV charger?',key:'ev',cls:'three',tiles:[T('0','None'),...E.EV_SIZES.map(v=>T(String(v),v+' A'))]},
 {id:'lim',show:p=>Number(p.ev)>0,q:'Will the charger run at full rating?',key:'lim',cls:'one',form:'lim',tiles:[T('none','Full rating'),T('setting','Dialed down','Restricted-access setting, 625.42'),T('ems','Load manager','Energy management system')]},
 {id:'hvac',q:'Any other new load?',help:'Heat pump, heat strips or AC being added. Leave at 0 if none.',form:'hvac'},
 {id:'ahj',show:p=>p.meth!=='87'&&p.nec!=='2026'&&Number(p.ev)>0,q:'How does your inspector count the charger?',help:'Code text puts it in "all other loads". Some inspectors want it outside the 40% factor.',key:'ahj',cls:'one',form:'ahj',tiles:[T('pool','In other loads','Code text'),T('100','At 100%'),T('125','At 125%')]},
];
const ans=(): Answers=>S.role==='ho'?S.ho:S.pro;
const live=(): AnyStep[]=>S.role==='ho'?HO.filter(s=>!s.show||s.show(S.ho)):PRO.filter(s=>!s.show||s.show(S.pro));
const field=(a: Answers,k: string): unknown=>(a as unknown as Record<string,unknown>)[k];
const setField=(a: Answers,k: string,v: unknown): void=>{(a as unknown as Record<string,unknown>)[k]=v};
const has=(a: Answers,k: string): boolean=>field(a,k)!==null&&field(a,k)!==undefined;

const REF: Record<string,RegExp>={nec:/2026 measured/,bldg:/New construction|dwelling unit/,sys:/Three-phase/,svc:/400 A|service rating/,meth:/120\.87|2026 measured/,solar:/solar/,kw:/demand in kW|30 days/,size:/small-appliance|living area/,have:/Four or more/,lim:/setting or load manager/,hvac:/Four or more/};
function blockers(id: string): string[]|null{
  if(S.role!=='pro')return null;
  const r=cur();const re=REF[id];if(r.ok||!re)return null;
  const hit=r.refusals.filter(x=>re.test(x));return hit.length?hit:null;
}
function stepper(k: string,label: string,v: unknown,step: number): string{return `<label for="n_${k}">${label}</label><div class="step"><button type="button" data-inc="${k}" data-d="-${step}" aria-label="Less">−</button><input id="n_${k}" type="number" inputmode="decimal" data-num="${k}" value="${v}"><button type="button" data-inc="${k}" data-d="${step}" aria-label="More">+</button></div>`}
function liveLine(): string{
  if(S.role!=='pro'||!S.pro.svc)return '';
  const r=cur();return r.ok?`Right now: <b>${Math.round(r.amps)} A of ${S.pro.svc} A</b> · ${r.pass?'fits':'over'}`:'';
}

function render(): void{
  if(!S.role){renderStart();save();return}
  const list=live();
  if(S.i>=list.length){S.i=list.length;renderResult();save();return}
  const st=list[S.i],a=ans(),p=S.pro;
  if(!st)return;
  $('back').hidden=false;$('prog').hidden=false;$('progi').style.width=(S.i/list.length*100)+'%';
  const sub=(t: Tile): string|undefined=>typeof t.s==='function'?t.s(p):t.s;
  let h=`<h1 class="q">${st.q}</h1>${st.help?`<p class="help">${st.help}</p>`:'<div style="height:12px"></div>'}`;
  if(st.tiles)h+=`<div class="tiles ${st.cls||''}" role="group" aria-label="${esc(st.q)}">${st.tiles.map(t=>`<button class="tile" type="button" data-v="${t.v}" aria-pressed="${st.key!==undefined&&String(field(a,st.key))===t.v}"><b>${t.b}</b>${sub(t)?`<span>${sub(t)}</span>`:''}</button>`).join('')}</div>`;
  if(st.multi){
    const on=(k: string): boolean=>S.role==='ho'?!!a.have[k]:a.have[k]!==undefined;
    h+=`<div class="tiles" role="group" aria-label="${esc(st.q)}">${st.multi.map(t=>`<div class="tile multi" role="button" tabindex="0" data-m="${t.v}" aria-pressed="${on(t.v)}"><b style="font-size:19px">${t.b}</b>${st.va&&on(t.v)?`<span class="va"><input type="number" inputmode="numeric" data-va="${t.v}" value="${a.have[t.v]}" aria-label="${esc(t.b)} VA"><small>VA</small></span>`:''}</div>`).join('')}</div>`;
    if(S.role==='pro'&&a.have.heat!==undefined)h+=`<div class="field" style="margin-top:12px">${stepper('hunits','Separately controlled heating units',p.hunits,1)}</div>`;
  }
  if(st.form==='kw'){h+=`<div class="field">${stepper('kw','Kilowatts',p.kw,0.1)}</div>`;
    if(p.src==='30day')h+=`<div class="field">${stepper('days','Recording length, days',p.days,1)}</div><div class="field">${stepper('hvadd','Heating or AC not running during the recording, VA',p.hvadd,500)}</div>`}
  if(st.form==='size')h+=`<div class="field">${stepper('sqft','Living area, sq ft',p.sqft,50)}<div class="chips">${[1000,1500,2000,2500,3000].map(v=>`<button type="button" data-set="sqft" data-val="${v}">${fmt(v)}</button>`).join('')}</div></div><div class="field">${stepper('sac','Small-appliance circuits',p.sac,1)}</div><div class="field">${stepper('lau','Laundry circuits',p.lau,1)}</div>`;
  if(st.form==='lim'&&p.lim&&p.lim!=='none')h+=`<div class="field" style="margin-top:12px">${stepper('lima',p.lim==='ems'?'Load manager limit, A':'Charger setting, A',p.lima,1)}</div>`;
  if(st.form==='hvac')h+=([['hp','Heat pump, VA'],['res','Electric resistance heat, VA'],['cool','Air conditioning only, VA'],['other','Anything else, VA']] as const).map(([k,l])=>`<div class="field">${stepper(k,l,p[k],500)}</div>`).join('');
  if(st.form==='ahj')h+=`<button class="tile multi" type="button" id="hv100" aria-pressed="${p.hv100}" style="width:100%;margin-top:10px"><b style="font-size:19px">Existing heat or AC at 100% too</b></button>`;
  const bl=(!st.key||has(a,st.key))?blockers(st.id):null;
  if(bl)h+=`<div class="refuse" role="alert"><b>Loadsheet won't calculate this</b>${bl.map(esc).join('<br>')}</div>`;
  $('main').innerHTML=h;
  const answered=!st.key||has(a,st.key);
  const autoTiles=st.tiles&&!st.form;
  $('dock').hidden=false;$('go').className='go';$('go').textContent=S.i===list.length-1?'See result':'Next';
  $<HTMLButtonElement>('go').disabled=!!bl||!answered;
  $('go').hidden=!!autoTiles&&!answered;
  $('live').innerHTML=liveLine();
  save();
}

function renderStart(): void{
  $('back').hidden=true;$('prog').hidden=true;$('dock').hidden=true;
  $('main').innerHTML=`<div class="hero">
  <svg viewBox="0 0 360 250" role="img" aria-label="An electrical panel with a new orange breaker feeding an EV charger">
    <rect x="70" y="8" width="220" height="234" rx="10" fill="var(--load)"/><rect x="84" y="22" width="192" height="206" rx="5" fill="var(--panel)"/>
    <rect x="148" y="32" width="64" height="30" rx="4" fill="var(--ink)"/><text x="180" y="53" text-anchor="middle" font-family="Barlow Semi Condensed,sans-serif" font-weight="700" font-size="17" fill="var(--panel)">100</text>
    <rect x="176" y="70" width="8" height="148" fill="var(--rule)"/>
    ${[0,1,2,3,4].map(i=>`<rect x="104" y="${76+i*28}" width="64" height="20" rx="3" fill="var(--ink)"/><rect x="192" y="${76+i*28}" width="64" height="20" rx="3" fill="${i===3?'#ff5a14':'var(--ink)'}"/>`).join('')}
    <text x="224" y="175" text-anchor="middle" font-family="Barlow Semi Condensed,sans-serif" font-weight="700" font-size="13" fill="#111">EV 60</text>
    <path d="M256 170 C300 170 300 120 330 120" fill="none" stroke="#ff5a14" stroke-width="4" stroke-linecap="round"/><circle cx="334" cy="120" r="9" fill="#ff5a14"/>
  </svg>
  <h1>Will the panel take the charger?</h1>
  <p>EV chargers and heat pumps. A few taps, no forms.</p>
  <div class="tiles one">
    <button class="tile" type="button" data-role="ho"><b>I'm the homeowner</b><span>A quick estimate before you call an electrician</span></button>
    <button class="tile" type="button" data-role="pro"><b>I'm an electrician</b><span>NEC worksheet and permit PDF</span></button>
  </div></div>`;
}

const verdictFor=(r: Calculated): string=>r.pass?(r.spare<r.service*0.1?'Likely fits, but it\'s tight':'Your panel can likely handle it'):'Likely needs a fix first';
function gauge(r: Calculated): string{
  const cap=r.service,scale=Math.max(cap,r.amps)*1.08,bA=Math.min(r.before/r.V,cap),tA=r.amps,pc=(v: number): string=>v/scale*100+'%';
  return `<div class="gauge" role="img" aria-label="${Math.round(tA)} amps of ${cap}"><div class="g-base" style="width:${pc(bA)}"></div><div class="g-ev" style="left:${pc(bA)};width:${pc(Math.max(Math.min(tA,cap)-bA,0))}"></div><div class="g-over" style="left:${pc(cap)};width:${r.pass?'0%':pc(tA-cap)}"></div><i style="left:calc(${pc(cap)} - 1px)"></i></div>
  <div class="glab"><span>0 A</span><span style="margin-right:${100-cap/scale*100}%">${cap} A</span></div>`;
}
function renderResult(): void{
  $('back').hidden=false;$('prog').hidden=false;$('progi').style.width='100%';$('dock').hidden=true;
  const inp=S.role==='ho'?hoInput():proInput(),r=E.calc(inp);
  if(!r.ok){$('main').innerHTML=`<h1 class="q">Loadsheet won't calculate this job</h1><div class="refuse">${r.refusals.map(esc).join('<br>')}</div><div style="height:12px"></div>${editList()}`;return}
  const evA=inp.ev.amps,b=r.branch,ho=S.role==='ho',fixes: string[]=[];
  if(!r.pass){
    if(evA&&r.maxCharger&&r.maxCharger<evA)fixes.push(ho?`A ${r.maxCharger} A charger would fit, and still charges most EVs overnight.`:`Drop to a ${r.maxCharger} A charger on a ${E.breakerFor(r.maxCharger)} A breaker.`);
    if(ho&&(inp.newRes??0)>0){const r2=E.calc(Object.assign({},inp,{newRes:0,newHeat:undefined,__n:0}));if(r2.ok&&r2.pass)fixes.push(`Skip the backup heat strips, or pick a cold-climate heat pump that doesn't need them. That alone brings it to about ${Math.round(r2.amps)} A.`)}
    if((r.emsMax??0)>=6)fixes.push(ho?`Keep the ${evA} A charger and add a load manager, which slows charging when the house is busy. Usually far cheaper than a new panel.`:`Keep the ${evA} A charger with a load manager limited to ${r.emsMax} A (625.42).`);
    if(!ho&&inp.method==='83'&&inp.nec!=='2026')fixes.push('Try 220.87 if the utility has 12 months of demand data.');
    const or=fixes.length?'Or u':'U';
    fixes.push(ho?`${or}pgrade the electrical service. An electrician can quote it.`:(r.upgradeTo?`${or}pgrade the service; this load needs at least ${r.upgradeTo} A.`:`${or}pgrade the service.`));
  }
  const fixBox=fixes.length?`<div class="fix"><b>${ho?'Ways to make it work':'Ways to make it pass'}</b><ul>${fixes.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:'';
  let h;
  if(ho){
    const assumed=[S.ho.svc==='unsure'&&'a 100 A main breaker',S.ho.ev==='unsure'&&S.ho.add!=='hp'&&'a 48 A charger',S.ho.tons==='unsure'&&S.ho.add!=='ev'&&'a 3 ton heat pump',S.ho.strips==='unsure'&&S.ho.add!=='ev'&&'10 kW of backup heat'].filter(Boolean);
    h=`<div class="card"><h1 class="verdict">${verdictFor(r)}</h1>
      <div class="big num">${Math.round(r.amps)} <small>A of ${r.service} A</small></div>${gauge(r)}
      <div class="legend"><span style="--c:var(--load)">Your home today</span><span style="--c:var(--acc)">${S.ho.add==='hp'?'Heat pump':S.ho.add==='both'?'Charger and heat pump':'Charger'}</span></div>
      ${fixBox}
      <p class="note">An estimate from typical appliance ratings and the 2023 electrical code. We also count a typical dishwasher and disposal. An electrician confirms it with your actual nameplates and local code.${assumed.length?` We assumed ${assumed.join(', ')}.`:''}</p></div>
      <div class="btns"><button class="go ghost" type="button" id="copyho">Copy summary</button><button class="go" type="button" id="topro">Electrician view</button></div>
      <div style="height:12px"></div>${editList()}`;
  }else{
    h=`<div class="card"><h1 class="verdict">${r.pass?'Within the service rating':'Exceeds the service rating'}</h1>
      <div class="big num">${E.fmt1(r.amps)} <small>A of ${r.service} A</small></div>${gauge(r)}
      <div class="legend"><span style="--c:var(--load)">Existing</span><span style="--c:var(--acc)">New load</span></div>
      <div class="facts"><div><div class="num">${r.maxCharger?r.maxCharger+' A':'None'}</div><p>Largest charger that fits</p></div>
      <div><div class="num">${b?b.ocpd+' A':'—'}</div><p>${b?`Breaker for ${b.amps} A charger`:'Charger breaker'}</p></div>
      <div><div class="num">${b&&b.thhn?b.thhn.awg+' AWG':'—'}</div><p>${b?`Cu THHN${b.nm?', or '+b.nm.awg+' NM-B':''}`:'Wire'}</p></div></div>
      ${fixBox}
      <p class="note">NEC ${inp.nec} ${r.section}.${inp.nec==='2026'?' The 2026 factors come from published summaries of Table 120.83; check them against your code book.':''}</p></div>
      <div class="btns"><button class="go pri" type="button" id="pdf">Permit PDF</button><button class="go ghost" type="button" id="copy">Copy worksheet</button></div>
      <div class="card" style="margin-top:12px"><h2>Worksheet</h2><table><thead><tr><th>Load</th><th>Basis</th><th class="r">VA</th></tr></thead><tbody>${rows(r)}</tbody></table></div>
      ${editList()}
      <footer><p>You sign the sheet as the preparer and stand behind its inputs; your inspector decides whether it's accepted.</p><p>$12 per permit PDF, or $39 a month for unlimited jobs with your logo.</p></footer>`;
  }
  $('main').innerHTML=h;
}
function rows(r: Calculated): string{
  const out=r.L.map(x=>x.t==='sec'?`<tr class="sec"><td colspan="3">${esc(x.label)}</td></tr>`:x.t==='sub'?`<tr class="sub"><td>${esc(x.label)}</td><td></td><td class="r">${fmt(x.va)}</td></tr>`:`<tr><td>${esc(x.label)}${x.isNew?' <span class="new">new</span>':''}</td><td>${esc(x.basis||'')}</td><td class="r">${fmt(x.va)}</td></tr>`);
  out.push(`<tr class="tot"><td>Calculated load</td><td>${fmt(r.total)} VA ÷ ${r.V} V</td><td class="r">${E.fmt1(r.amps)} A</td></tr>`);
  if(r.branch)out.push(`<tr><td>EV branch circuit</td><td>${r.branch.amps} A × 125% (625.41)</td><td class="r">${r.branch.ocpd} A</td></tr>`);
  return out.join('');
}
function editList(): string{
  const a=ans(),p=S.pro,list=live();
  const val=(st: AnyStep): string=>{
    if(st.key){const cur=String(field(a,st.key));const t=(st.tiles||[]).find(t=>t.v===cur);return t?String(t.b):'—'}
    if(st.multi){const n=Object.keys(a.have).filter(k=>S.role==='ho'?a.have[k]:true).length;return n?n+' selected':'None'}
    if(st.form==='size')return `${fmt(p.sqft)} sq ft`;
    if(st.form==='kw')return `${p.kw} kW`;
    if(st.form==='hvac'){const t=p.hp+p.res+p.cool+p.other;return t?fmt(t)+' VA':'None'}
    return '';
  };
  return `<div class="card"><h2>Your answers</h2><ul class="edit">${list.map((st,i)=>`<li><button type="button" data-jump="${i}"><span>${st.q}</span><span>${esc(val(st))}</span></button></li>`).join('')}</ul>
  <button class="go ghost" type="button" id="restart" style="margin-top:14px">Start over</button></div>`;
}

const PRO_NUMS=['kw','days','hvadd','sqft','sac','lau','hunits','lima','hp','res','cool','other'] as const;
type ProNum = typeof PRO_NUMS[number];
const isProNum=(k: string|undefined): k is ProNum=>(PRO_NUMS as readonly string[]).includes(k??'');

function go(i: number): void{S.i=i;render();scrollTo(0,0)}
document.addEventListener('click',e=>{
  const t=closestEl(e.target,'button,[data-m]');if(!t||closestEl(e.target,'.va'))return;
  const d=t.dataset;
  if(d.role==='ho'||d.role==='pro'){S.role=d.role;go(0);return}
  if(t.id==='back'){if(S.i>0)go(Math.min(S.i,live().length)-1);else{S.role=null;render()}return}
  if(t.id==='go'){go(S.i+1);return}
  if(t.id==='restart'){const role=S.role,j=S.job;S=fresh();S.role=role;S.job.preparer=j.preparer;S.job.company=j.company;S.job.license=j.license;go(0);return}
  if(t.id==='topro'){const h=hoInput();
    const have: Record<string,number>={};h.appliances.forEach(x=>{if(x.k)have[HO2PRO[x.k]||x.k]=x.va});if(h.existHeat)have.heat=h.existHeat;if(h.existCool)have.cool=h.existCool;
    S.role='pro';Object.assign(S.pro,{nec:'2023',bldg:'existing',sys:'240',svc:String(h.service),meth:'83',sqft:h.sqft,sac:2,lau:1,ev:String(h.ev.amps),lim:'none',hp:h.newHP??0,res:h.newRes??0,cool:0,other:0,ahj:'pool',hv100:false,have});
    go(live().length);return}
  if(!S.role)return;
  const a=ans(),p=S.pro;
  if(d.jump!==undefined){go(Number(d.jump));return}
  if(t.id==='hv100'){p.hv100=!p.hv100;render();return}
  if(d.set&&isProNum(d.set)){p[d.set]=Number(d.val);render();return}
  if(d.inc&&isProNum(d.inc)){const k=d.inc;p[k]=Math.max(0,Math.round((p[k]+Number(d.d))*10)/10);render();return}
  if(d.m){const k=d.m;
    if(S.role==='ho')a.have[k]=a.have[k]?0:1;else if(a.have[k]!==undefined)delete a.have[k];else a.have[k]=PRO_HAVE.find(x=>x[0]===k)?.[2]??0;
    render();return}
  if(t.classList.contains('tile')&&d.v!==undefined){
    const st=live()[S.i];if(!st||!st.key)return;setField(a,st.key,d.v);render();
    if(!st.form&&!blockers(st.id))setTimeout(()=>go(S.i+1),180);
    return}
  if(t.id==='copyho'||t.id==='copy'){
    const inp=S.role==='ho'?hoInput():proInput(),r=E.calc(inp);
    const txt=S.role==='ho'&&r.ok?`Loadsheet estimate: ${verdictFor(r)}. About ${Math.round(r.amps)} A of a ${r.service} A service after adding ${S.ho.add==='hp'?'a heat pump':S.ho.add==='both'?'a '+inp.ev.amps+' A EV charger and a heat pump':'a '+inp.ev.amps+' A EV charger'}.`
      :[...document.querySelectorAll('table tr')].map(r=>[...(r as HTMLTableRowElement).cells].map(c=>c.textContent).join('\t')).join('\n');
    const lbl=t.textContent;navigator.clipboard.writeText(txt).then(()=>{t.textContent='Copied'},()=>{t.textContent='Copy blocked'});setTimeout(()=>{t.textContent=lbl},1600);return}
  if(t.id==='pdf'){openJob();return}
  if(t.id==='mkpdf'){void makeAndSave();return}
  if(t.id==='closejob'){$('sheet').hidden=true;return}
  if(t.id==='morejob'){more=true;openJob();return}
});
$('sheet').addEventListener('click',e=>{if(e.target instanceof HTMLElement&&e.target.id==='sheet')$('sheet').hidden=true});
document.addEventListener('keydown',e=>{
  const el=e.target;
  if((e.key==='Enter'||e.key===' ')&&el instanceof HTMLElement&&el.dataset.m){e.preventDefault();el.click()}
  if(e.key==='Escape')$('sheet').hidden=true;
});
document.addEventListener('input',e=>{
  const el=e.target;if(!(el instanceof HTMLInputElement))return;
  const d=el.dataset;
  if(S.role&&isProNum(d.num)){S.pro[d.num]=parseFloat(el.value)||0;$('live').innerHTML=liveLine();save()}
  if(S.role&&d.va){ans().have[d.va]=parseFloat(el.value)||0;$('live').innerHTML=liveLine();save()}
  const jk=d.job;
  if(jk&&jk in S.job){S.job[jk as keyof State['job']]=el.value;save()}
});
document.addEventListener('change',e=>{if(e.target instanceof HTMLElement&&e.target.dataset.num)render()});

const dlReady: Promise<Downloads|null>=downloads();
const inViewer=(): boolean=>!!window.claude;
const getDownloads=(): Promise<Downloads|null>=>Promise.race([dlReady,new Promise<null>(r=>setTimeout(()=>r(null),5000))]);
const JOB: [keyof State['job'],string][]=[['address','Site address'],['customer','Owner'],['jurisdiction','Jurisdiction'],['permit','Permit no.'],['preparer','Preparer'],['company','Company'],['license','License no.']];
let more=false;
function openJob(): void{
  const f=([k,l]: [keyof State['job'],string])=>`<div class="field"><label for="j_${k}">${l}</label><input class="txt" id="j_${k}" data-job="${k}" value="${esc(S.job[k]||'')}" autocomplete="off"></div>`;
  const known=[S.job.preparer,S.job.company,S.job.license].filter(Boolean).join(' · ');
  $('sheetin').innerHTML=`<h2>Job details for the PDF</h2><p class="note" style="margin:0 0 12px">Optional. Blanks print as lines to fill by hand.</p>
  ${JOB.slice(0,2).map(f).join('')}
  ${more?JOB.slice(2).map(f).join(''):`<button class="tile" type="button" id="morejob" style="width:100%;min-height:54px;margin-bottom:10px"><b style="font-size:18px">More details</b><span>${known?esc(known):'Jurisdiction, permit no., preparer, company, license'}</span></button>`}
  <p class="note" id="jobmsg" role="status" style="margin:0 0 10px"></p>
  <div class="btns"><button class="go ghost" type="button" id="closejob">Cancel</button><button class="go pri" type="button" id="mkpdf">Make PDF</button></div>`;
  $('sheet').hidden=false;
}
const today=()=>{const d=new Date();return `${d.getMonth()+1}/${d.getDate()}/${d.getFullYear()}`};
const makePDF=(): jsPDF|null=>{const inp=S.role==='ho'?hoInput():proInput(),r=E.calc(inp);if(!r.ok)return null;return buildPDF(jsPDF,inp,r,{...S.job,date:today()})};
declare global { interface Window { makePDF?: () => jsPDF|null } }
window.makePDF=makePDF;
function browserDownload(blob: Blob,name: string): void{
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;a.rel='noopener';a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function makeAndSave(): Promise<void>{
  const m=$('jobmsg'),doc=makePDF();if(!doc)return;
  const name=`load-calc-${(S.job.address||'job').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||'job'}.pdf`;
  const blob=doc.output('blob');
  if(!inViewer()){browserDownload(blob,name);m.textContent='PDF downloaded.';return}
  m.textContent='Saving…';
  const dl=await getDownloads();
  if(!dl){m.textContent='Saving files isn\'t available in this view. Open the page in a browser to save the PDF.';return}
  try{const res=await dl.save({filename:name,data:blob});m.textContent=res&&res.status==='delivered'?'PDF sent.':'PDF saved.'}
  catch(e){const c=errorCode(e);
    m.textContent=c==='host_unavailable'?'This app can\'t save files. Open the page in a browser to save the PDF.':c==='declined'?'Not saved.':c==='rate_limited'?'One moment, then try again.':'The PDF couldn\'t be saved here.'}
}
render();
