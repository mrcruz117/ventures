(function(root){
'use strict';
const BRK=[15,20,25,30,35,40,45,50,60,70,80,90,100,110,125,150];
const CU60=[[14,15],[12,20],[10,30],[8,40],[6,55],[4,70],[3,85],[2,95],[1,110]];
const CU75=[[14,20],[12,25],[10,35],[8,50],[6,65],[4,85],[3,100],[2,115],[1,130]];
const SMALL={14:15,12:20,10:30};
const EV_SIZES=[16,24,32,40,48,64,80];
const SERVICES=[100,125,150,200,225,400];
const EDITIONS=['2017','2020','2023','2026'];

function breakerFor(contA){const need=contA*1.25;return BRK.find(b=>b>=need-1e-9)||null}
function conductorFor(table,contA,ocpd){
  const need=contA*1.25;
  for(const [g,amp] of table){
    if(amp<need-1e-9)continue;
    if(SMALL[g]&&ocpd>SMALL[g])continue;
    if(ocpd<=amp)return {awg:g,ampacity:amp};
    if(!BRK.includes(amp)&&BRK.find(b=>b>amp)>=ocpd&&ocpd<=800)return {awg:g,ampacity:amp,nextUp:true};
  }
  return null;
}
function evLoad(inp,amps,limitOverride){
  const v=inp.volts||240;
  const lim=limitOverride!==undefined?limitOverride:inp.ev;
  if(!amps)return {va:0,basis:'',amps:0};
  let a=amps,how='';
  if(lim&&lim.mode==='setting'&&lim.limitA<amps){a=lim.limitA;how=`set to ${a} A, restricted access (625.42)`}
  if(lim&&lim.mode==='ems'&&lim.limitA<amps){a=lim.limitA;how=`limited to ${a} A by energy management system (${inp.nec==='2023'?'220.70, ':''}625.42)`}
  let va=a*v;
  let basis=`${a} A × ${v} V`;
  if(how)basis=`${amps} A charger ${how}; ${basis}`;
  if((inp.nec==='2020'||inp.nec==='2023')&&!(lim&&lim.mode==='ems'&&lim.limitA<amps)&&va<7200){va=7200;basis+=', 7,200 VA minimum (220.57)'}
  return {va,basis,amps:a};
}

function refusals(inp){
  const r=[];
  if(inp.nec==='2026'&&inp.method==='87')r.push('The 2026 measured-demand method (120.87) isn\'t supported yet. Use the 120.83 calculation.');
  if(!EDITIONS.includes(inp.nec))r.push('Pick the NEC edition your inspector enforces.');
  if(!inp.existing)r.push('New construction is sized with the standard calculation (Part III) or 220.82, not the existing-dwelling methods.');
  if(inp.units>1)r.push('More than one dwelling unit on this service: that is a multifamily calculation (220.84), outside this tool.');
  if(inp.phase==='three')r.push('Three-phase services are outside 220.83, which covers 120/240 V or 208Y/120 V three-wire services.');
  if(!(inp.service>0))r.push('Enter the service rating.');
  else if(inp.service>400)r.push('Services above 400 A are outside this tool.');
  if(inp.ev&&inp.ev.amps>80)r.push('Chargers above 80 A are outside this tool.');
  if(inp.ev&&(inp.ev.mode==='setting'||inp.ev.mode==='ems')&&inp.ev.amps>0&&!(inp.ev.limitA>0))r.push('Enter the charger setting or load manager limit.');
  if(inp.method==='87'){
    const p=inp.p87||{};
    if(p.solar)r.push('220.87 cannot be used when the service has solar, wind or peak load shaving. Use 220.83.');
    if(p.source==='30day'&&!(p.days>=30))r.push('The 220.87 recording must run at least 30 days.');
    if(!(p.kw>0))r.push('Enter the highest 15-minute demand in kW.');
  }else{
    if(!(inp.sqft>0))r.push('Enter the living area.');
    if(inp.sac<2)r.push('A dwelling needs at least two small-appliance circuits (210.11(C)(1)).');
    const newHvac=(inp.newHeat>0)||(inp.newCool>0);
    const heatUnits=(inp.existHeatUnits||0)+(inp.newHeatUnits||0);
    if(inp.nec!=='2026'&&newHvac&&heatUnits>=4&&(inp.existHeat>0||inp.newHeat>0))r.push('Four or more separately controlled electric heating units: 220.83(B) gives no factor for that case. Use the standard calculation.');
  }
  return r;
}

function core(inp,evAmps,limitOverride){
  inp=norm(inp);
  if(inp.nec==='2026'&&inp.method!=='87')return core26(inp,evAmps,limitOverride);
  const V=inp.volts||240;
  const rules=inp.rules||{ev:'pool',hvac100:false};
  const ev=evLoad(inp,evAmps,limitOverride);
  const evFac=rules.ev==='125'?1.25:1;
  const L=[];
  let total=0,before=0;
  if(inp.method==='87'){
    const p=inp.p87;
    const base=p.kw*1000*1.25;
    L.push({t:'sec',label:'Existing load, measured (220.87)'});
    L.push({label:p.source==='30day'?`Highest 15-minute demand, ${p.days}-day recording`:'Highest demand, past 12 months',basis:`${fmt1(p.kw)} kW × 125%`,va:base,ref:'220.87'});
    let add=0;
    if(p.source==='30day'&&p.hvacAdd>0){add=p.hvacAdd;L.push({label:'Heating or cooling not running during recording',basis:'larger of the two, by calculation',va:add,ref:'220.87 Exc.'})}
    L.push({t:'sec',label:'New load'});
    let neu=0;
    if(ev.va){const v=ev.va*evFac;neu+=v;L.push({label:'EV charger',basis:ev.basis+(evFac>1?', × 125% per inspector':''),va:v,ref:'220.57',isNew:1})}
    const hv=Math.max(inp.newHeat||0,inp.newCool||0);
    if(hv){neu+=hv;L.push({label:'New heating or cooling',basis:'larger of the two (220.60)',va:hv,ref:'220.60',isNew:1})}
    for(const o of inp.newOther||[])if(o.va>0){neu+=o.va;L.push({label:o.name||'Other new load',basis:'nameplate',va:o.va,ref:'220.87',isNew:1})}
    before=base+add;total=before+neu;
    return {L,total,before,amps:total/V,V,ev,section:'220.87'};
  }
  const newHvac=(inp.newHeat>0)||(inp.newCool>0);
  const pool=[];
  pool.push({label:'General lighting and receptacles',basis:`${fmt0(inp.sqft)} sq ft × 3 VA`,va:inp.sqft*3,ref:'220.83'});
  pool.push({label:'Small-appliance circuits',basis:`${inp.sac} × 1,500 VA`,va:inp.sac*1500,ref:'220.83'});
  if(inp.laundry>0)pool.push({label:'Laundry circuit',basis:`${inp.laundry} × 1,500 VA`,va:inp.laundry*1500,ref:'220.83'});
  for(const a of inp.appliances||[])if(a.va>0)pool.push({label:a.name,basis:'nameplate',va:a.va,ref:'220.83'});
  const exH=inp.existHeat||0,exC=inp.existCool||0;
  let hvac100=0,hvLine=null;
  if(newHvac){
    const h=exH+(inp.newHeat||0),c=exC+(inp.newCool||0);
    hvac100=Math.max(h,c);
    hvLine={label:h>=c?'Electric space heating, existing and new':'Air conditioning, existing and new',basis:`larger of heating ${fmt0(h)} or cooling ${fmt0(c)} VA, at 100%`,va:hvac100,ref:'220.83(B)',isNew:1};
  }else if(exH||exC){
    const x=Math.max(exH,exC);
    const lbl=exH>=exC?'Existing electric heat':'Existing air conditioning';
    if(rules.hvac100){hvac100=x;hvLine={label:lbl,basis:'larger of heating or cooling, at 100% per inspector',va:x,ref:'220.60'}}
    else pool.push({label:lbl,basis:'nameplate, larger of heating or cooling (220.60)',va:x,ref:'220.83(A)'});
  }
  for(const o of inp.newOther||[])if(o.va>0)pool.push({label:o.name||'Other new load',basis:'nameplate',va:o.va,ref:'220.83',isNew:1});
  let evOut=0;
  if(ev.va){
    if(rules.ev==='pool')pool.push({label:'EV charger',basis:ev.basis,va:ev.va,ref:'220.57',isNew:1});
    else evOut=ev.va*evFac;
  }
  const sum=pool.reduce((t,x)=>t+x.va,0);
  const first=Math.min(sum,8000),rest=Math.max(sum-8000,0)*0.4;
  L.push({t:'sec',label:newHvac?'220.83(B): heating or air conditioning being added':'220.83(A): no heating or air conditioning added'});
  pool.forEach(x=>L.push(x));
  L.push({t:'sub',label:'All other loads',va:sum});
  L.push({label:'First 8,000 VA',basis:'at 100%',va:first,ref:newHvac?'220.83(B)':'220.83(A)'});
  L.push({label:'Remainder',basis:`${fmt0(sum-first)} VA × 40%`,va:rest,ref:newHvac?'220.83(B)':'220.83(A)'});
  if(hvLine)L.push(hvLine);
  if(evOut)L.push({label:'EV charger, outside demand factor',basis:`${ev.basis}, at ${rules.ev}% per inspector`,va:evOut,ref:'220.57',isNew:1});
  total=first+rest+hvac100+evOut;
  const sumOld=sum-pool.filter(x=>x.isNew).reduce((t,x)=>t+x.va,0);
  before=Math.min(sumOld,8000)+Math.max(sumOld-8000,0)*0.4+(newHvac?Math.max(exH,exC):(rules.hvac100?Math.max(exH,exC):0));
  return {L,total,before:Math.min(before,total),amps:total/V,V,ev,section:newHvac?'220.83(B)':'220.83(A)',poolSum:sum};
}

function norm(inp){
  if(inp.__n)return inp;
  const o=Object.assign({},inp,{__n:1});
  if(o.newHeat===undefined||o.newHeat===null)o.newHeat=(o.newHP||0)+(o.newRes||0);
  if(o.newHP===undefined&&o.newRes===undefined){o.newHP=0;o.newRes=o.newHeat||0}
  return o;
}
function core26(inp,evAmps,lim){
  const V=inp.volts||240,L=[];
  const ev=evLoad(inp,evAmps,lim);
  const ex=[];
  ex.push({label:'General lighting and receptacles',basis:`${fmt0(inp.sqft)} sq ft × 2 VA`,va:inp.sqft*2,ref:'120.41'});
  ex.push({label:'Small-appliance circuits',basis:`${inp.sac} × 1,500 VA`,va:inp.sac*1500,ref:'120.83'});
  if(inp.laundry>0)ex.push({label:'Laundry circuit',basis:`${inp.laundry} × 1,500 VA`,va:inp.laundry*1500,ref:'120.83'});
  for(const a of inp.appliances||[])if(a.va>0)ex.push({label:a.name,basis:'nameplate',va:a.va,ref:'120.83'});
  const exH=inp.existHeat||0,exC=inp.existCool||0;
  if(exH||exC)ex.push({label:exH>=exC?'Existing electric heat':'Existing air conditioning',basis:'nameplate, larger of heating or cooling (120.60)',va:Math.max(exH,exC),ref:'120.83'});
  const E=ex.reduce((t,x)=>t+x.va,0);
  const nw=[];
  if(ev.va)nw.push({label:'EV charger',basis:ev.basis,va:ev.va,f:0.8});
  const heatSide=(inp.newHP||0)*0.5+(inp.newRes||0)*0.8,coolSide=(inp.newCool||0)*0.5;
  if(heatSide||coolSide){
    if(heatSide>=coolSide){
      if(inp.newHP>0)nw.push({label:'Heat pump',basis:'nameplate',va:inp.newHP,f:0.5,hv:1});
      if(inp.newRes>0)nw.push({label:'Electric resistance heat',basis:'nameplate',va:inp.newRes,f:0.8,hv:1});
    }else nw.push({label:'Air conditioning',basis:'nameplate',va:inp.newCool,f:0.5,hv:1});
  }
  for(const o of inp.newOther||[])if(o.va>0)nw.push({label:o.name||'Other new load',basis:'nameplate',va:o.va,f:0.5});
  L.push({t:'sec',label:'Existing load (120.83)'});
  ex.forEach(x=>L.push(x));
  L.push({t:'sub',label:'Existing load',va:E});
  let gap=Math.max(8000-E,0);
  const inFirst=[];
  for(const n of [...nw].sort((a,b)=>a.f-b.f)){const take=Math.min(gap,n.va);n.first=take;gap-=take;if(take)inFirst.push(n)}
  const firstNew=nw.reduce((t,n)=>t+(n.first||0),0);
  L.push({label:'First 8,000 VA',basis:firstNew?`existing ${fmt0(Math.min(E,8000))} + new ${fmt0(firstNew)} VA, at 100%`:'at 100%',va:Math.min(E,8000)+firstNew,ref:'Table 120.83'});
  const rest=Math.max(E-8000,0)*0.4;
  L.push({label:'Existing load, remainder',basis:`${fmt0(Math.max(E-8000,0))} VA × 40%`,va:rest,ref:'Table 120.83'});
  L.push({t:'sec',label:'New load (Table 120.83)'});
  let newD=0;
  for(const n of nw){const rem=n.va-(n.first||0);const d=rem*n.f;newD+=d;
    L.push({label:n.label,basis:`${n.basis}; ${fmt0(rem)} VA × ${Math.round(n.f*100)}%${n.first?` (${fmt0(n.first)} VA counted in first 8,000)`:''}${n.hv?' · larger of heating or cooling (120.60)':''}`,va:d,ref:n.label==='EV charger'?'120.57':'Table 120.83',isNew:1})}
  const before=Math.min(E,8000)+rest;
  const total=before+firstNew+newD;
  return {L,total,before,amps:total/V,V,ev,section:'120.83',poolSum:E};
}
function calc(inp){
  inp=norm(inp);
  const ref=refusals(inp);
  if(ref.length)return {ok:false,refusals:ref};
  const r=core(inp,inp.ev?inp.ev.amps:0);
  const cap=inp.service;
  r.ok=true;r.service=cap;r.pass=r.amps<=cap+1e-9;r.spare=cap-r.amps;
  const fits=a=>core(inp,a,{mode:'none'}).amps<=cap+1e-9;
  r.maxCharger=EV_SIZES.filter(fits).pop()||0;
  if(inp.ev&&inp.ev.amps){
    const bcA=inp.ev.mode==='setting'&&inp.ev.limitA<inp.ev.amps?inp.ev.limitA:inp.ev.amps;
    const ocpd=breakerFor(bcA);
    r.branch={amps:bcA,ocpd,thhn:conductorFor(CU75,bcA,ocpd),nm:conductorFor(CU60,bcA,ocpd)};
    if(!r.pass&&inp.ev.mode!=='ems'){
      let best=0;
      for(let a=6;a<=inp.ev.amps;a++)if(core(inp,inp.ev.amps,{mode:'ems',limitA:a}).amps<=cap+1e-9)best=a;
      r.emsMax=best;
    }
  }
  r.upgradeTo=r.pass?null:(SERVICES.find(s=>s>=r.amps)||null);
  return r;
}
function fmt0(n){return Math.round(n).toLocaleString('en-US')}
function fmt1(n){return (Math.round(n*10)/10).toFixed(1)}
const api={calc,norm,core,refusals,breakerFor,conductorFor,evLoad,CU60,CU75,BRK,EV_SIZES,fmt0,fmt1};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Loadsheet=api;
})(typeof self!=='undefined'?self:this);
