import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import * as E from '../engine.ts';
import type { Input, Calculated, Result, Conductor } from '../engine.ts';

const C=(o: Input): Calculated=>{const r=E.calc(o);if(!r.ok)throw new Error('refused: '+r.refusals.join('; '));return r};
let n=0;const ok=(c: unknown,m: string): void=>{n++;assert.ok(c,m)};
const near=(a: number,b: number,m: string,t=0.01): void=>ok(Math.abs(a-b)<=t,`${m}: got ${a}, want ${b}`);

const base=(o: Partial<Input>={}): Input=>Object.assign({nec:'2023',method:'83',volts:240,service:100,existing:true,units:1,phase:'single',
  sqft:1800,sac:2,laundry:1,appliances:[],existHeat:0,existCool:0,existHeatUnits:0,newCool:0,newHeatUnits:0,newOther:[],
  ev:{amps:0,mode:'none',limitA:0},rules:{ev:'pool',hvac100:false},p87:{source:'12mo',kw:0,days:365,solar:false,hvacAdd:0}} as Input,o);

// Worked example: ChargeRight guide, Example 1 (EV and existing AC at 100% outside the 40% pool; no 220.57 floor)
{const r=C(base({nec:'2017',service:200,sqft:2000,appliances:[{name:'Range',va:8000},{name:'Dryer',va:5000}],existCool:3600,ev:{amps:48,mode:'none'},rules:{ev:'100',hvac100:true}}));
 near(r.total,29320,'CR ex1 VA');near(r.amps,122.17,'CR ex1 A');ok(r.pass,'CR ex1 passes 200 A')}
// ChargeRight Example 2 and its charger ladder
{const mk=(a: number)=>C(base({nec:'2017',service:100,sqft:1500,appliances:[{name:'Range',va:8000},{name:'Dryer',va:5000}],existCool:3000,ev:{amps:a,mode:'none'},rules:{ev:'100',hvac100:true}}));
 near(mk(48).amps,117.17,'CR ex2 48A');near(mk(40).amps,109.17,'CR ex2 40A');near(mk(32).amps,101.17,'CR ex2 32A');near(mk(24).amps,93.17,'CR ex2 24A');
 ok(!mk(32).pass&&mk(24).pass,'CR ex2 ladder');ok(mk(48).maxCharger===24,'CR ex2 max charger 24 A');
 const r23=C(base({nec:'2023',service:100,sqft:1500,appliances:[{name:'Range',va:8000},{name:'Dryer',va:5000}],existCool:3000,ev:{amps:24,mode:'none'},rules:{ev:'100',hvac100:true}}));
 near(r23.total,23800,'2023 applies 7,200 VA floor at 24 A');}
// TrueLoad guide: 220.83(B) with new 7.2 kVA heat pump
{const ap=[{name:'Range',va:12000},{name:'Dryer',va:5000},{name:'Water heater',va:4500},{name:'Dishwasher',va:1200},{name:'Disposal',va:900}];
 const r=C(base({appliances:ap,newHeat:7200}));near(r.poolSum??NaN,33500,'TL other loads');near(r.total,25400,'TL 220.83(B) VA');near(r.amps,105.83,'TL A');ok(!r.pass&&r.section==='220.83(B)','TL fails 100 A under (B)');
 const p=C(base({method:'87',newHeat:7200,p87:{source:'12mo',kw:9.7,days:365,solar:false}}));near(p.total,19325,'TL 220.87 VA');near(p.amps,80.52,'TL 220.87 A');ok(p.pass,'TL 220.87 passes');}
// NEC Mastery: 44,280 VA connected, existing dwelling
{const r=C(base({sqft:1000,appliances:[{name:'x',va:44280-7500}]}));near(r.total,22512,'NM 22,512 VA');near(r.amps,93.8,'NM 94 A',0.05)}
// Riverside / Orange County worksheet table (CEC 220.83(A)): total connected watts -> minimum service
for(const [w,svc] of [[48000,100],[63000,125],[78000,150],[108000,200],[123000,225]]){
  const mk=(W: number,s: number)=>C(base({service:s,sqft:1000,appliances:[{name:'x',va:W-7500}]}));
  ok(mk(w,svc).pass,`table ${w} W passes ${svc} A`);ok(!mk(w+1,svc).pass,`table ${w+1} W fails ${svc} A`);
}
// Branch circuits vs Buena Park table (THHN 75 C) and Table 310.16
for(const [cont,ocpd,thhn,nm] of [[16,20,12,12],[24,30,10,10],[32,40,8,8],[40,50,8,6],[48,60,6,4],[56,70,4,4],[64,80,4,3],[80,100,3,1]]){
  const b=E.breakerFor(cont);ok(b===ocpd,`${cont} A -> ${ocpd} A breaker, got ${b}`);
  const t=E.conductorFor(E.CU75,cont,b),m=E.conductorFor(E.CU60,cont,b);
  ok(t&&t.awg===thhn,`${cont} A THHN ${thhn}, got ${t&&t.awg}`);ok(m&&m.awg===nm,`${cont} A NM ${nm}, got ${m&&m.awg}`);
}
// 2026 Table 120.83: TrueLoad guide example (1,800 sq ft, new 7.2 kVA heat pump at 50%)
{const ap=[{name:'Range',va:12000},{name:'Dryer',va:5000},{name:'Water heater',va:4500},{name:'Dishwasher',va:1200},{name:'Disposal',va:900}];
 const r=C(base({nec:'2026',appliances:ap,newHP:7200}));near(r.poolSum??NaN,31700,'TL 2026 existing');near(r.total,21080,'TL 2026 VA');near(r.amps,87.83,'TL 2026 A');ok(r.pass,'TL 2026 passes 100 A');
// VoltageLab: existing calculated load 14,000 VA + 48 A charger at 80% = 23,216 VA, 96.7 A
 const v=C(base({nec:'2026',sqft:1000,sac:2,laundry:1,appliances:[{name:'x',va:23000-6500}],ev:{amps:48,mode:'none'}}));near(v.before,14000,'VL existing demand');near(v.total,23216,'VL VA');near(v.amps,96.73,'VL A');
// Tsai Electro: same house, 10 kW resistance furnace vs 7.2 kVA charger differ by 2,240 VA (80% of each)
 const a=C(base({nec:'2026',appliances:ap,ev:{amps:30,mode:'none'}})),b=C(base({nec:'2026',appliances:ap,newRes:10000}));near(b.total-a.total,2240,'TE furnace vs EVSE');
// 2026 drops the 7,200 VA floor (120.57 nameplate)
 near(C(base({nec:'2026',ev:{amps:16,mode:'none'},appliances:ap})).ev.va,3840,'2026 16 A = 3,840 VA');
// small house: new load fills the first 8 kVA at 100%
 const t=C(base({nec:'2026',sqft:500,sac:2,laundry:0,ev:{amps:32,mode:'none'}}));near(t.total,8000+(7680-4000)*0.8,'2026 first 8 kVA filled by new load');}
// Refusals
const R=(o: Partial<Input>): Result=>E.calc(base(o));
ok(!R({nec:'2026',method:'87',p87:{source:'12mo',kw:5}}).ok,'refuse 2026 measured');ok(R({nec:'2026'}).ok,'2026 calculated runs');ok(!R({existing:false}).ok,'refuse new construction');ok(!R({units:2}).ok,'refuse multifamily');
ok(!R({phase:'three'}).ok,'refuse 3-phase');ok(!R({service:600}).ok,'refuse >400 A');ok(!R({sac:1}).ok,'refuse <2 SA circuits');
ok(!R({method:'87',p87:{source:'12mo',kw:5,solar:true}}).ok,'refuse 220.87 with solar');ok(!R({method:'87',p87:{source:'30day',kw:5,days:20}}).ok,'refuse short recording');
ok(!R({newHeat:5000,existHeat:3000,existHeatUnits:3,newHeatUnits:1}).ok,'refuse 4+ heat units under (B)');ok(R({existHeat:3000,existHeatUnits:6}).ok,'6 units fine under (A)');
ok(!R({ev:{amps:96,mode:'none'}}).ok,'refuse >80 A charger');ok(!R({ev:{amps:48,mode:'ems'}}).ok,'ems needs limit');

// Sweeps
const CU75_PREFIX = E.CU75.map((_, i) => E.CU75.slice(0, i));
const CU60_PREFIX = E.CU60.map((_, i) => E.CU60.slice(0, i));
const EXTRA_APP = { name: 'z', va: 500 };

function checkConductor(tbl: [number, number][], prefixes: [number, number][][], c: Conductor | null, amps: number, ocpd: number): void {
  assert.ok(c && c.ampacity >= amps * 1.25, 'conductor >= 125%');
  n++;
  ok(c.ampacity >= ocpd || c.nextUp, 'conductor protected (240.4)');
  let i = -1;
  for (let k = 0; k < tbl.length; k++) if (tbl[k][0] === c.awg) { i = k; break; }
  if (i > 0) ok(!E.conductorFor(prefixes[i], amps, ocpd), 'conductor is the smallest that works');
}

function runSweep(): void {
  let seed = 7;
  const rnd = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const cases: { o: Input; total: number }[] = [];
  const NONE_LIMIT = { mode: 'none' } as const;
  const NECS: E.Edition[] = ['2017', '2020', '2023', '2026'];
  const VOLTS = [240, 240, 208];
  const SERVICES = [60, 100, 125, 150, 200, 225, 320, 400];
  const EV_MODES: ('none' | 'setting' | 'ems')[] = ['none', 'none', 'setting', 'ems'];
  const EV_LIMITS = [12, 16, 24, 32, 40];
  const EV_RULES: ('pool' | '100' | '125')[] = ['pool', '100', '125'];
  const P87_SOURCES: ('12mo' | '30day')[] = ['12mo', '30day'];
  const makeAppliances = (): { name: string; va: number }[] => {
    const appCount = Math.floor(rnd() * 7);
    const arr = new Array<{ name: string; va: number }>(appCount);
    for (let k = 0; k < appCount; k++) arr[k] = { name: 'a' + k, va: Math.round(rnd() * 12000) };
    return arr;
  };
  for (let i = 0; i < 40000; i++) {
    const o = base({
      nec: pick(NECS), method: rnd() < 0.2 ? '87' : '83', volts: pick(VOLTS), service: pick(SERVICES),
      sqft: Math.round(300 + rnd() * 6000), sac: 2 + Math.floor(rnd() * 3), laundry: Math.floor(rnd() * 2),
      appliances: makeAppliances(),
      existHeat: rnd() < 0.3 ? Math.round(rnd() * 15000) : 0, existCool: rnd() < 0.6 ? Math.round(rnd() * 7000) : 0, existHeatUnits: Math.floor(rnd() * 3),
      newHP: rnd() < 0.2 ? Math.round(rnd() * 8000) : 0, newRes: rnd() < 0.15 ? Math.round(rnd() * 15000) : 0, newCool: rnd() < 0.2 ? Math.round(rnd() * 7000) : 0, newHeatUnits: rnd() < 0.5 ? 1 : 0,
      newOther: rnd() < 0.2 ? [{ name: 'o', va: Math.round(rnd() * 5000) }] : [],
      ev: { amps: rnd() < 0.85 ? pick(E.EV_SIZES) : 0, mode: pick(EV_MODES), limitA: pick(EV_LIMITS) },
      rules: { ev: pick(EV_RULES), hvac100: rnd() < 0.3 },
      p87: { source: pick(P87_SOURCES), kw: Math.round(rnd() * 300) / 10, days: 30 + Math.floor(rnd() * 335), solar: false, hvacAdd: rnd() < 0.3 ? Math.round(rnd() * 6000) : 0 }
    });
    const r = E.calc(o);
    if (!r.ok) { ok(r.refusals.length > 0, 'refusal has reason'); continue; }
    near(r.amps * r.V, r.total, 'amps = VA / V', 1e-6);
    let allFinite = true, si = -1, poolSum = 0, lineSum = 0;
    for (let li = 0; li < r.L.length; li++) {
      const x = r.L[li];
      if (x.t === 'sec') continue;
      if (!Number.isFinite(x.va) || x.va < 0) allFinite = false;
      if (si === -1 && x.t === 'sub') { si = li; continue; }
      if (E.isRow(x)) {
        if (si === -1) poolSum += x.va;
        else lineSum += x.va;
      }
    }
    ok(allFinite, 'every line finite');
    if (si === -1) lineSum = poolSum;
    const sub = si >= 0 ? r.L[si] : undefined;
    if (sub && sub.t === 'sub') near(poolSum, sub.va, 'pool lines add to subtotal', 1e-6);
    near(lineSum, r.total, 'worksheet lines add to total', 1e-6);
    ok(r.pass === (r.amps <= o.service + 1e-9), 'pass flag');
    if (r.maxCharger) { ok(E.core(o, r.maxCharger, NONE_LIMIT).amps <= o.service + 1e-9, 'max charger fits'); }
    let nxt: number | undefined;
    for (let k = 0; k < E.EV_SIZES.length; k++) if (E.EV_SIZES[k] > r.maxCharger) { nxt = E.EV_SIZES[k]; break; }
    if (nxt) ok(E.core(o, nxt, NONE_LIMIT).amps > o.service, 'next charger up does not fit');
    const ev = o.ev;
    if (ev && ev.amps) {
      const more = E.core(o, ev.amps, NONE_LIMIT), less = E.core(o, Math.max(6, ev.amps - 8), NONE_LIMIT);
      ok(more.total >= less.total - 1e-9, 'bigger charger never lowers load');
      const evRules: E.Rules = { ...o.rules, ev: '100' };
      const evInput: Input = { ...o, rules: evRules };
      const t100 = E.core(evInput, ev.amps);
      evRules.ev = '125';
      const t125 = E.core(evInput, ev.amps);
      evRules.ev = 'pool';
      const tp = E.core(evInput, ev.amps);
      ok(t125.total >= t100.total - 1e-9 && t100.total >= tp.total - 1e-9, '125% >= 100% >= pool');
      const b = r.branch;
      assert.ok(b && b.ocpd !== null, 'branch circuit sized');
      const ocpd = b.ocpd;
      const bi = E.BRK.indexOf(ocpd);
      ok(ocpd >= b.amps * 1.25 - 1e-9 && bi >= 0, 'breaker >= 125%');
      const prev = bi > 0 ? E.BRK[bi - 1] : undefined;
      ok(!prev || prev < b.amps * 1.25, 'breaker is the smallest that works');
      checkConductor(E.CU75, CU75_PREFIX, b.thhn, b.amps, ocpd);
      checkConductor(E.CU60, CU60_PREFIX, b.nm, b.amps, ocpd);
      if (ev.mode === 'none' && !r.pass && r.emsMax) { ok(E.core(o, ev.amps, { mode: 'ems', limitA: r.emsMax }).amps <= o.service + 1e-9, 'ems setpoint fits'); }
    }
    const bigger = C({ ...o, appliances: [...(o.appliances || []), EXTRA_APP] });
    ok(o.method === '87' || bigger.total >= r.total, 'more load never lowers total');
    if (cases.length < 3000) cases.push({ o, total: r.total });
  }
  fs.writeFileSync(path.join(import.meta.dirname, 'cases.json'), JSON.stringify(cases));
  console.log(`${n} checks passed; ${cases.length} cases written for the independent check`);
}

runSweep();
