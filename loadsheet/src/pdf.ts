import type { jsPDF as JsPDF } from 'jspdf';
import * as E from './engine.ts';
import type { Input, Norm, Calculated } from './engine.ts';

type RGB = [number, number, number];
export interface Job { address?: string; customer?: string; jurisdiction?: string; permit?: string; preparer?: string; company?: string; license?: string; date?: string }

export function buildPDF(jsPDF: typeof JsPDF, input: Input, r: Calculated, job: Job): JsPDF {
  const inp=E.norm(input);
  const doc=new jsPDF({unit:'pt',format:'letter'});
  const W=612,H=792,M=48,CW=W-2*M;
  const ink: RGB=[17,19,18],mute: RGB=[95,100,95],rule: RGB=[200,203,198],acc: RGB=[230,80,20];
  let y=M;
  const f=(sz: number,st='normal',c: RGB=ink): void=>{doc.setFont('helvetica',st);doc.setFontSize(sz);doc.setTextColor(...c)};
  const line=(x1: number,y1: number,x2: number,y2: number,w=0.6,c: RGB=rule): void=>{doc.setDrawColor(...c);doc.setLineWidth(w);doc.line(x1,y1,x2,y2)};
  const fmt=E.fmt0;
  const need=(h: number): void=>{if(y+h>H-52){doc.addPage();y=M;header(true)}};
  function header(cont: boolean): void{
    f(9,'bold',mute);doc.text('RESIDENTIAL LOAD CALCULATION · EXISTING DWELLING',M,y);
    f(9,'normal',mute);doc.text(`NEC ${inp.nec} ${r.section}`,W-M,y,{align:'right'});
    y+=8;line(M,y,W-M,y,1.4,ink);y+=cont?18:22;
  }
  header(false);
  if(job.address){f(22,'bold');doc.text(job.address,M,y)}else{line(M,y+2,M+CW*0.6,y+2,0.8,ink);f(8.5,'normal',mute);doc.text('Site address',M,y+13);y+=6}y+=18;
  f(10.5,'normal',mute);doc.text([job.customer&&`Owner: ${job.customer}`,job.jurisdiction&&`Jurisdiction: ${job.jurisdiction}`,job.permit&&`Permit: ${job.permit}`].filter(Boolean).join('   ·   '),M,y);y+=22;

  // facts grid
  const facts: [string,string][]=[
    ['Service',`${inp.service} A, ${inp.volts===208?'208Y/120 V three-wire':'120/240 V single-phase'}`],
    ['Method',r.section==='220.87'?'220.87 measured demand':r.section==='120.83'?'120.83 existing dwelling':`${r.section} existing dwelling (optional)`],
    ['Code edition',`NFPA 70 (NEC) ${inp.nec}`],
    ['Scope of work',scope(inp,r)]
  ];
  const colW=CW/2;
  facts.forEach((fct,i)=>{const x=M+(i%2)*colW;const yy=y+Math.floor(i/2)*34;f(8.5,'normal',mute);doc.text(fct[0],x,yy);f(10.5,'bold');doc.text(doc.splitTextToSize(fct[1],colW-14)[0],x,yy+13)});
  y+=70;

  // result band
  const pass=r.pass;
  doc.setFillColor(...(pass?ink:acc));doc.rect(M,y,CW,64,'F');
  f(30,'bold',[255,255,255]);doc.text(`${E.fmt1(r.amps)} A`,M+16,y+38);
  f(9.5,'normal',[255,255,255]);doc.text(`calculated load on a ${inp.service} A service`,M+16,y+53);
  f(15,'bold',[255,255,255]);doc.text(pass?'WITHIN SERVICE RATING':'EXCEEDS SERVICE RATING',W-M-16,y+33,{align:'right'});
  f(9.5,'normal',[255,255,255]);doc.text(pass?`${E.fmt1(r.spare)} A remaining`:`over by ${E.fmt1(-r.spare)} A`,W-M-16,y+50,{align:'right'});
  y+=86;

  // table
  const cx=[M,M+180,W-M-112,W-M];
  const th=(): void=>{f(8.5,'bold',mute);doc.text('Load',cx[0],y);doc.text('Basis',cx[1],y);doc.text('Code',cx[2],y);doc.text('VA',cx[3],y,{align:'right'});y+=5;line(M,y,W-M,y,1,ink);y+=13};
  th();
  for(const x of r.L){
    if(x.t==='sec'){need(30);y+=6;f(10.5,'bold');doc.text(x.label,M,y);y+=5;line(M,y,W-M,y,0.8,ink);y+=13;continue}
    if(x.t==='sub'){need(22);f(10,'bold');doc.text(x.label,M,y);doc.text(fmt(x.va),cx[3],y,{align:'right'});y+=5;line(M,y,W-M,y,1,ink);y+=13;continue}
    const basis=doc.splitTextToSize(x.basis||'',cx[2]-cx[1]-10);
    const lab=doc.splitTextToSize(x.label+(x.isNew?'  (new)':''),cx[1]-cx[0]-10);
    const h=Math.max(basis.length,lab.length)*12;
    need(h+8);
    f(10,'normal');doc.text(lab,cx[0],y);
    f(9,'normal',mute);doc.text(basis,cx[1],y);doc.text(x.ref||'',cx[2],y);
    f(10,'normal');doc.text(fmt(x.va),cx[3],y,{align:'right'});
    y+=h-5;line(M,y,W-M,y);y+=12;
  }
  need(56);
  y+=2;f(12,'bold');doc.text('Calculated load',M,y);f(10,'normal',mute);doc.text(`${fmt(r.total)} VA ÷ ${r.V} V`,cx[1],y);f(12,'bold');doc.text(`${E.fmt1(r.amps)} A`,cx[3],y,{align:'right'});
  y+=6;line(M,y,W-M,y,1.6,ink);y+=15;
  f(10,'normal');doc.text('Service rating',M,y);f(9,'normal',mute);doc.text(r.section==='220.87'?'220.87(2): 125% of demand + new load':`${r.section}: load vs. rating`,cx[1],y);f(10,'normal');doc.text(`${inp.service} A`,cx[3],y,{align:'right'});y+=24;

  // branch circuit
  if(r.branch){
    need(110);
    f(12,'bold');doc.text('EV branch circuit',M,y);y+=6;line(M,y,W-M,y,1,ink);y+=15;
    const b=r.branch;
    const rows: [string,string][]=[
      ['Charger current',`${b.amps} A continuous${inp.ev.mode==='setting'&&(inp.ev.limitA??Infinity)<inp.ev.amps?` (adjusted setting, restricted access, 625.42)`:''}`],
      ['Overcurrent protection',`${b.ocpd} A, 2-pole · not less than 125% of ${b.amps} A (625.41)`],
      ['Conductors',`${b.thhn?b.thhn.awg+' AWG Cu THHN/THWN-2 (75 °C column)':'—'}${b.nm?`, or ${b.nm.awg} AWG Cu NM-B (60 °C column)`:''} · 210.19(A), Table 310.16${(b.thhn&&b.thhn.nextUp)||(b.nm&&b.nm.nextUp)?', 240.4(B)':''}`],
      ['Assumptions','Copper, 75 °C terminations, ambient 30 °C or less, no more than three current-carrying conductors; adjust for other conditions']
    ];
    for(const [k,v] of rows){const t=doc.splitTextToSize(v,CW-150);need(t.length*12+8);f(9,'normal',mute);doc.text(k,M,y);f(10,'normal');doc.text(t,M+150,y);y+=t.length*12+6}
    y+=10;
  }

  // notes
  const notes: string[]=[];
  if(inp.ev&&inp.ev.amps){
    if(inp.nec==='2026')notes.push('New loads taken at the Table 120.83 factors; EV charger at its rating (120.57).');
    else if(inp.method==='83')notes.push(inp.rules.ev==='pool'?'EV charger included in "all other loads" per 220.83.':`EV charger counted outside the demand factor at ${inp.rules.ev}% at the inspector's direction.`);
    else if(inp.rules.ev==='125')notes.push('EV charger counted at 125% at the inspector\'s direction.');
    if(inp.nec==='2020'||inp.nec==='2023')notes.push('EV charger load taken as the larger of 7,200 VA or its rating (220.57).');
    if(inp.ev.mode==='ems'&&(inp.ev.limitA??Infinity)<inp.ev.amps)notes.push(`An energy management system limits the charger to ${inp.ev.limitA} A; its setting is used as the load (${inp.nec==='2023'?'220.70, ':''}625.42(A)).`);
  }
  if(inp.rules.hvac100&&inp.method==='83'&&inp.nec!=='2026')notes.push('Existing heating or cooling counted at 100% at the inspector\'s direction.');
  if(inp.method==='87'){notes.push(inp.p87.source==='30day'?`Maximum demand from a ${inp.p87.days}-day recording on the highest-loaded phase (220.87 Exception).`:'Maximum demand from 12 months of utility data (220.87(1)).');
    notes.push('The service has no solar, wind or peak load shaving, and has overload protection per 230.90 (220.87(3)).');}
  notes.push('Appliance values are nameplate ratings verified on site by the preparer.');
  need(30+notes.length*14);
  f(12,'bold');doc.text('Notes',M,y);y+=6;line(M,y,W-M,y,1,ink);y+=15;
  for(const n of notes){const t=doc.splitTextToSize(n,CW-14);need(t.length*12+6);f(9.5,'normal');doc.text('•',M,y);doc.text(t,M+12,y);y+=t.length*12+4}
  y+=8;

  // signature
  need(80);
  f(9.5,'normal',mute);
  const st=doc.splitTextToSize('I prepared this calculation from loads I verified at the site. It shows the calculated load under the NEC section named above. The authority having jurisdiction decides whether it is accepted.',CW);
  doc.text(st,M,y);y+=st.length*11+22;
  const sw=(CW-30)/3;
  ([['Preparer',job.preparer],['Company and license no.',[job.company,job.license].filter(Boolean).join(' · ')],['Date',job.date]] as [string,string|undefined][]).forEach(([k,v],i)=>{const x=M+i*(sw+15);f(10.5,'normal');doc.text(v||'',x,y-6);line(x,y,x+sw,y,0.8,ink);f(8.5,'normal',mute);doc.text(k,x,y+11)});
  y+=24;
  f(8.5,'normal',mute);doc.text('Signature',M,y+16);line(M,y+5,M+sw*1.6,y+5,0.8,ink);

  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){doc.setPage(i);line(M,H-40,W-M,H-40);f(8,'normal',mute);doc.text('Prepared with Loadsheet, a calculation aid. Inputs and signature are the preparer\'s.',M,H-28);doc.text(`Page ${i} of ${pages}`,W-M,H-28,{align:'right'})}
  return doc;
}
function scope(inp: Norm,r: Calculated): string{
  const s: string[]=[];
  if(inp.ev&&inp.ev.amps)s.push(`Add ${inp.ev.mode==='setting'&&(inp.ev.limitA??Infinity)<inp.ev.amps?inp.ev.limitA:inp.ev.amps} A EV charger${r.branch?` on ${r.branch.ocpd} A circuit`:''}`);
  if(inp.newHeat>0||inp.newCool>0)s.push('add heating or cooling');
  if((inp.newOther||[]).some(o=>o.va>0))s.push('add other load');
  return s.join('; ')||'Existing load check';
}
