const EUC=new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH RE GP MQ GF YT MF'.split(' '));
const isEU=c=>EUC.has(c),isUK=c=>c==='GB',isCA=c=>c==='CA',isUS=c=>c==='US'||c==='PR'||c==='VI'||c==='GU';

const AIRLINES=`FR Ryanair EU|U2 easyJet EU|W6 Wizz Air EU|W4 Wizz Air Malta EU|LH Lufthansa EU|LX Swiss EU|OS Austrian Airlines EU|SN Brussels Airlines EU|EW Eurowings EU|4Y Discover Airlines EU|DE Condor EU|AF Air France EU|KL KLM EU|HV Transavia EU|TO Transavia France EU|IB Iberia EU|I2 Iberia Express EU|VY Vueling EU|UX Air Europa EU|V7 Volotea EU|NT Binter EU|YW Air Nostrum EU|TP TAP Air Portugal EU|S4 Azores Airlines EU|AZ ITA Airways EU|EN Air Dolomiti EU|EI Aer Lingus EU|SK SAS EU|AY Finnair EU|DY Norwegian EU|D8 Norwegian EU|WF Widerøe EU|BT airBaltic EU|LO LOT Polish Airlines EU|OK Czech Airlines EU|RO TAROM EU|FB Bulgaria Air EU|A3 Aegean Airlines EU|OA Olympic Air EU|CY Cyprus Airways EU|KM KM Malta Airlines EU|LG Luxair EU|X3 TUI fly Germany EU|OR TUI fly Netherlands EU|TB TUI fly Belgium EU|6B TUI fly Nordic EU|FI Icelandair EU|WK Edelweiss EU|DS easyJet Switzerland EU|2L Helvetic Airways EU|SS Corsair EU|TX Air Caraïbes EU|BF French bee EU|XK Air Corsica EU|
BA British Airways UK|VS Virgin Atlantic UK|LS Jet2 UK|BY TUI Airways UK|LM Loganair UK|W9 Wizz Air UK UK|
AC Air Canada CA|WS WestJet CA|PD Porter Airlines CA|TS Air Transat CA|F8 Flair Airlines CA|QK Air Canada Jazz CA|MO Calm Air CAs|4N Air North CAs|PB PAL Airlines CAs|
AA American Airlines US|DL Delta Air Lines US|UA United Airlines US|WN Southwest Airlines US|B6 JetBlue US|AS Alaska Airlines US|NK Spirit Airlines US|F9 Frontier Airlines US|G4 Allegiant Air US|HA Hawaiian Airlines US|SY Sun Country US|MX Breeze Airways US|OO SkyWest US|YX Republic Airways US|9E Endeavor Air US|MQ Envoy Air US|QX Horizon Air US|
EK Emirates X|QR Qatar Airways X|EY Etihad X|TK Turkish Airlines X|PC Pegasus X|XQ SunExpress X|SQ Singapore Airlines X|CX Cathay Pacific X|QF Qantas X|NZ Air New Zealand X|JL Japan Airlines X|NH ANA X|KE Korean Air X|OZ Asiana X|CI China Airlines X|BR EVA Air X|AI Air India X|6E IndiGo X|ET Ethiopian Airlines X|MS EgyptAir X|RJ Royal Jordanian X|LY El Al X|SV Saudia X|WY Oman Air X|GF Gulf Air X|KQ Kenya Airways X|SA South African Airways X|AT Royal Air Maroc X|TU Tunisair X|AH Air Algérie X|LA LATAM X|AV Avianca X|CM Copa Airlines X|AM Aeroméxico X|Y4 Volaris X|VB Viva Aerobus X|AR Aerolíneas Argentinas X|G3 Gol X|AD Azul X|MU China Eastern X|CA Air China X|CZ China Southern X|HU Hainan Airlines X|VN Vietnam Airlines X|TG Thai Airways X|MH Malaysia Airlines X|GA Garuda Indonesia X|PR Philippine Airlines X|5J Cebu Pacific X|AK AirAsia X|VA Virgin Australia X|JQ Jetstar X|FZ flydubai X|G9 Air Arabia X|JU Air Serbia X|PS Ukraine International X|KC Air Astana X|UL SriLankan Airlines X|PK PIA X`
  .split('|').map(s=>s.trim()).filter(Boolean).map(s=>{const p=s.split(' ');const z=p.pop();return{code:p[0],name:p.slice(1).join(' '),zone:z.replace('s',''),small:z==='CAs'}});

function km(a,b){const R=6371,r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r;
  const h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}

const DELAYS=[{k:'0',t:'Under 1 hour',h:.5},{k:'1',t:'1 to 2 hours',h:1.5},{k:'2',t:'2 to 3 hours',h:2.5},{k:'3',t:'3 to 4 hours',h:3.5},{k:'4',t:'4 to 6 hours',h:5},{k:'6',t:'6 to 9 hours',h:7.5},{k:'9',t:'9 hours or more',h:10},{k:'x',t:'I never got there',h:null}];
const REASONS=[{k:'tech',t:'Technical problem'},{k:'crew',t:'Crew or staff shortage'},{k:'strike',t:'Strike by the airline’s own staff'},{k:'knock',t:'The plane was late from an earlier flight'},{k:'weather',t:'Bad weather'},{k:'atc',t:'Air traffic control or airport problem'},{k:'other',t:'Bird strike, medical or security'},{k:'none',t:'They didn’t say'}];

const EU_REASON={
  tech:['strong','Technical faults are the airline’s own problem, not an “extraordinary circumstance”.','CJEU C-549/07 Wallentin-Hermann; C-257/14 van der Lans'],
  crew:['strong','Crew shortages and crew illness are part of running an airline.','CJEU C-156/22 TAP Portugal'],
  strike:['strong','A strike by the airline’s own staff does not excuse it.','CJEU C-28/20 Airhelp v SAS; C-195/17 Krüsemann'],
  knock:['likely','A late plane only excuses the airline if the earlier flight was hit by something truly outside its control.','CJEU C-74/19 LE v TAP'],
  weather:['longshot','Bad weather usually excuses the airline. Worth a try only if other flights left on time.','Regulation 261/2004, recital 14'],
  atc:['longshot','Air traffic control limits and airport closures usually excuse the airline.','Regulation 261/2004, recital 14'],
  other:['longshot','Bird strikes, medical and security events usually excuse the airline.','CJEU C-315/15 Pešková'],
  none:['likely','The airline has to prove the cause was outside its control. Silence doesn’t do that.','Regulation 261/2004, art. 5(3)']};
const UK_CASE={knock:'UK 261, art. 5(3)',none:'UK 261, art. 5(3)',tech:'Jet2.com v Huzar [2014] EWCA Civ 791',crew:'Lipton v BA City Flyer [2021] EWCA Civ 454',strike:'Krüsemann (C-195/17), retained case law'};
const CA_REASON={
  tech:['likely','Mechanical problems are within the airline’s control, though airlines sometimes call them a safety issue.'],
  crew:['strong','Crew shortages are within the airline’s control.'],
  strike:['none','Under Canadian rules, a strike at the airline counts as outside its control.'],
  knock:['likely','A late plane counts against the airline unless the first delay was outside its control.'],
  weather:['none','Weather is outside the airline’s control under Canadian rules.'],
  atc:['none','Air traffic and airport problems are outside the airline’s control.'],
  other:['none','These count as outside the airline’s control.'],
  none:['likely','The airline must tell you the reason. If it can’t show it was outside its control, it owes you.']};

const RANK={strong:3,likely:2,longshot:1,none:0};

function evalEUUK(s,reg){
  const d=s.dist,intra=reg==='EU'&&isEU(s.from.c)&&isEU(s.to.c);
  let full,thr;
  const T=reg==='EU'?[250,400,600]:[220,350,520];
  if(d<=1500){full=T[0];thr=2}else if(intra||d<=3500){full=T[1];thr=3}else{full=T[2];thr=4}
  const r={reg,cur:reg==='EU'?'€':'£',band:full,dist:d,why:[],cites:[],care:true};
  const h=s.delay?.h;
  if(s.what==='bumped'){
    if(s.vol){r.level='none';r.amt=0;r.why.push('You gave up your seat by choice, so you get whatever you agreed with the airline instead.');return r}
    r.level='strong';r.amt=(h!=null&&h<=thr)?full/2:full;
    r.why.push('You were refused boarding against your will. That pays out whatever the reason.');
    if(r.amt<full)r.why.push(`Their replacement got you there within ${thr} hours of plan, so the law lets them halve it.`);
    r.cites.push(reg==='EU'?'Regulation (EC) 261/2004, art. 4 and 7':'UK Regulation 261/2004 (as retained), art. 4 and 7');return r}
  const [lv,txt,cite]=EU_REASON[s.reason];
  let amt=full,base;
  if(s.what==='delayed'){
    if(h==null){r.level='none';r.amt=0;r.refund=true;r.why.push('You gave up after a delay of 5 hours or more, so you’re owed a full refund of your ticket instead of cash compensation.');r.cites.push((reg==='EU'?'Regulation (EC) 261/2004':'UK 261')+', art. 6(1)(iii)');return r}
    if(h<3){r.level='none';r.amt=0;r.why.push('Cash is owed from 3 hours late at your final stop. Check the time the doors opened: a few minutes can change it.');r.cites.push('CJEU C-452/13 Germanwings');return r}
    if(h<4&&full===T[2])amt=full/2;
    base='You reached your final stop 3 hours or more late, which counts like a cancellation.';r.cites.push((reg==='EU'?'Regulation (EC) 261/2004':'UK 261')+', art. 6 and 7','CJEU C-402/07 Sturgeon; C-11/11 Folkerts');
  }else{
    if(s.notice==='14'){r.level='none';r.amt=0;r.why.push('They told you 14 days or more ahead, so no cash is owed. You can still pick a refund or another flight.');return r}
    const early=s.early||0;
    const ok7=s.notice==='7'?(early<=2&&h!=null&&h<4):(early<=1&&h!=null&&h<2);
    if(ok7){r.level='none';r.amt=0;r.why.push('Their new flight got you there close enough to the original times, so no cash is owed.');r.cites.push('Art. 5(1)(c)');return r}
    if(h!=null&&h<=thr)amt=full/2;
    if(h==null)r.refundToo=true;
    base='Your flight was cancelled less than 14 days out, without a close enough replacement.';r.cites.push('Regulation 261/2004, art. 5 and 7');
  }
  r.level=lv;r.amt=amt;r.why.push(base);
  if(amt<full)r.why.push(s.what==='delayed'?'On trips over 3,500 km, arriving 3 to 4 hours late pays half.':`Their replacement got you there within ${thr} hours of plan, so the law lets them halve it.`);
  r.why.push(txt);
  r.cites.push(reg==='UK'&&UK_CASE[s.reason]?UK_CASE[s.reason]:cite);
  return r}

function evalCA(s){
  const small=s.air?.small;const r={reg:'CA',cur:'CA$',why:[],cites:['Air Passenger Protection Regulations, SOR/2019-150'],care:true};const h=s.delay?.h;
  if(s.what==='bumped'){
    if(s.vol){r.level='none';r.amt=0;r.why.push('You gave up your seat by choice.');return r}
    r.level='strong';r.amt=h==null||h>=9?2400:h>=6?1800:900;r.atLeast=h==null;
    r.why.push('You were refused boarding for reasons within the airline’s control.');r.cites.push('APPR s. 20');return r}
  const [lv,txt]=CA_REASON[s.reason];
  if(lv==='none'){r.level='none';r.amt=0;r.why.push(txt+' You’re still owed a new flight or, in many cases, a refund.');return r}
  if(s.what==='cancelled'&&s.notice==='14'){r.level='none';r.amt=0;r.why.push('Notice of 14 days or more means no cash is owed.');return r}
  if(h==null){r.amt=small?125:400;r.refundToo=true;r.why.push('You didn’t travel, so you’re owed a refund plus this payment.')}
  else if(h<3){r.level='none';r.amt=0;r.why.push('Cash is owed from 3 hours late at your final stop.');return r}
  else r.amt=small?(h>=9?500:h>=6?250:125):(h>=9?1000:h>=6?700:400);
  r.level=lv;r.why.push(h==null?'Your flight was cancelled.':`You arrived ${h>=9?'9 hours or more':h>=6?'6 to 9 hours':'3 to 6 hours'} late.`,txt);
  r.cites.push('APPR s. 19');return r}

function evalUS(s){
  const r={reg:'US',cur:'$',why:[],cites:[]};const h=s.delay?.h;const dom=isUS(s.from.c)&&isUS(s.to.c);
  if(s.what==='bumped'&&s.vol){r.level='none';r.amt=0;r.why.push('You gave up your seat by choice, so you get whatever you agreed with the airline.');return r}
  if(s.what==='bumped'){
    const pct=h==null?4:dom?(h<1?0:h<2?2:4):(h<1?0:h<4?2:4);
    if(!pct){r.level='none';r.amt=0;r.why.push('They got you there within an hour of plan, so nothing is owed.');return r}
    const cap=pct===2?1075:2150;r.amt=s.fare?Math.min(cap,Math.round(pct*s.fare)):cap;r.capOnly=!s.fare;
    r.level='strong';r.why.push(`You were bumped and ${h==null?'never got there':pct===2?'arrived late':'arrived very late'}, so you’re owed ${pct*100}% of your one-way fare, up to $${cap.toLocaleString()}.`,'They must pay this the same day, in cash or by check if you ask.');
    r.cites.push('14 CFR 250.5');return r}
  const big=s.what==='cancelled'||(h==null)||(dom?h>=3:h>=6);
  if(big&&h==null){r.level='strong';r.amt=0;r.refund=true;r.why.push('Your flight was cancelled or badly changed and you didn’t fly, so you’re owed a full cash refund, even on a non-refundable ticket.');r.cites.push('14 CFR 260.6');return r}
  r.level='none';r.amt=0;r.why.push('US law doesn’t pay cash for delays when you still flew. Ask the airline for meal or hotel vouchers.');return r}

function evaluate(s){
  const leg=s.legs[s.bad||0],out=[];s.dist=Math.round(km(s.from,s.to));
  const z=s.air?.zone;
  const euS=isEU(s.from.c)||(z==='EU'&&(isEU(leg.b.c)||isEU(s.to.c))),euW=!euS&&isEU(leg.a.c);
  const ukS=isUK(s.from.c)||((z==='UK'||z==='EU')&&(isUK(leg.b.c)||isUK(s.to.c))),ukW=!ukS&&isUK(leg.a.c);
  const weak=r=>{if(r.level!=='none'){r.level='longshot';r.why.push('Your trip started outside '+(r.reg==='EU'?'Europe':'the UK')+' on an airline from elsewhere, so the airline may argue these rules don’t cover it.')}return r};
  if(ukS)out.push(evalEUUK(s,'UK'));else if(ukW)out.push(weak(evalEUUK(s,'UK')));
  if(euS)out.push(evalEUUK(s,'EU'));else if(euW)out.push(weak(evalEUUK(s,'EU')));
  if([s.from,s.to,leg.a,leg.b].some(p=>isCA(p.c)))out.push(evalCA(s));
  if(isUS(leg.a.c))out.push(evalUS(s));
  out.forEach(r=>{r.total=(r.amt||0)*s.pax});
  const usd={EU:1.1,UK:1.3,CA:.73,US:1};
  out.sort((a,b)=>(b.total>0)-(a.total>0)||RANK[b.level]-RANK[a.level]||b.total*usd[b.reg]-a.total*usd[a.reg]||(b.refund?1:0)-(a.refund?1:0));
  return out}

if(typeof module!=='undefined')module.exports={evaluate,km,AIRLINES,DELAYS,REASONS};
