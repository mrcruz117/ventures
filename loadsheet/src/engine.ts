export type Edition = '2017' | '2020' | '2023' | '2026';
export type Method = '83' | '87';
export type EvMode = 'none' | 'setting' | 'ems';
export type EvRule = 'pool' | '100' | '125';

export interface Load { name: string; va: number; k?: string }
export interface EvSpec { amps: number; mode: EvMode | string; limitA?: number }
export interface EvLimit { mode: EvMode | string; limitA?: number }
export interface Measured { source: '12mo' | '30day' | string; kw: number; days?: number; solar?: boolean; hvacAdd?: number }
export interface Rules { ev: EvRule | string; hvac100: boolean }

export interface Input {
  nec: Edition | string;
  method: Method | string;
  volts: number;
  phase: 'single' | 'three' | string;
  service: number;
  existing: boolean;
  units: number;
  sqft: number;
  sac: number;
  laundry: number;
  appliances: Load[];
  existHeat: number;
  existCool: number;
  existHeatUnits: number;
  newHeat?: number;
  newHP?: number;
  newRes?: number;
  newCool: number;
  newHeatUnits?: number;
  newOther: Load[];
  ev: EvSpec;
  rules: Rules;
  p87: Measured;
  __n?: number;
}

export interface Section { t: 'sec'; label: string }
export interface Subtotal { t: 'sub'; label: string; va: number }
export interface Row { t?: undefined; label: string; basis: string; va: number; ref: string; isNew?: number }
export type Line = Section | Subtotal | Row;
export const isRow = (x: Line): x is Row => !x.t;

export interface EvLoad { va: number; basis: string; amps: number }
export interface Conductor { awg: number; ampacity: number; nextUp?: boolean }
export interface Branch { amps: number; ocpd: number | null; thhn: Conductor | null; nm: Conductor | null }

export interface CoreResult {
  L: Line[];
  total: number;
  before: number;
  amps: number;
  V: number;
  ev: EvLoad;
  section: string;
  poolSum?: number;
}

export interface Refused { ok: false; refusals: string[] }
export interface Calculated extends CoreResult {
  ok: true;
  service: number;
  pass: boolean;
  spare: number;
  maxCharger: number;
  branch?: Branch;
  emsMax?: number;
  upgradeTo: number | null;
}
export type Result = Refused | Calculated;

export type Norm = Input & { __n: number; newHeat: number };

export const BRK = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150];
export const CU60: [number, number][] = [[14, 15], [12, 20], [10, 30], [8, 40], [6, 55], [4, 70], [3, 85], [2, 95], [1, 110]];
export const CU75: [number, number][] = [[14, 20], [12, 25], [10, 35], [8, 50], [6, 65], [4, 85], [3, 100], [2, 115], [1, 130]];
const SMALL: Record<number, number> = { 14: 15, 12: 20, 10: 30 };
export const EV_SIZES = [16, 24, 32, 40, 48, 64, 80];
const SERVICES = [100, 125, 150, 200, 225, 400];
const EDITIONS = ['2017', '2020', '2023', '2026'];

const num = (n: number | undefined): number => n || 0;
const pos = (n: number | undefined): boolean => num(n) > 0;

export function breakerFor(contA: number): number | null {
  const need = contA * 1.25;
  return BRK.find((b) => b >= need - 1e-9) || null;
}

export function conductorFor(table: [number, number][], contA: number, ocpd: number | null): Conductor | null {
  const need = contA * 1.25;
  const o = ocpd ?? 0;
  for (const [g, amp] of table) {
    if (amp < need - 1e-9) continue;
    const small = SMALL[g];
    if (small && o > small) continue;
    if (o <= amp) return { awg: g, ampacity: amp };
    const up = BRK.find((b) => b > amp);
    if (!BRK.includes(amp) && up !== undefined && up >= o && o <= 800) return { awg: g, ampacity: amp, nextUp: true };
  }
  return null;
}

function evLoadVa(inp: Input, amps: number, limitOverride?: EvLimit): number {
  if (!amps) return 0;
  const v = inp.volts || 240;
  const lim = limitOverride !== undefined ? limitOverride : inp.ev;
  const limitA = lim?.limitA;
  const below = limitA !== undefined && limitA < amps;
  const emsLimited = !!lim && lim.mode === 'ems' && below;
  let a = amps;
  if (lim && lim.mode === 'setting' && limitA !== undefined && below) a = limitA;
  if (emsLimited && limitA !== undefined) a = limitA;
  let va = a * v;
  if ((inp.nec === '2020' || inp.nec === '2023') && !emsLimited && va < 7200) va = 7200;
  return va;
}

export function evLoad(inp: Input, amps: number, limitOverride?: EvLimit): EvLoad {
  const v = inp.volts || 240;
  const lim = limitOverride !== undefined ? limitOverride : inp.ev;
  if (!amps) return { va: 0, basis: '', amps: 0 };
  const limitA = lim?.limitA;
  const below = limitA !== undefined && limitA < amps;
  const emsLimited = !!lim && lim.mode === 'ems' && below;
  let a = amps, how = '';
  if (lim && lim.mode === 'setting' && limitA !== undefined && below) { a = limitA; how = `set to ${a} A, restricted access (625.42)`; }
  if (emsLimited && limitA !== undefined) { a = limitA; how = `limited to ${a} A by energy management system (${inp.nec === '2023' ? '220.70, ' : ''}625.42)`; }
  let va = a * v;
  let basis = `${a} A × ${v} V`;
  if (how) basis = `${amps} A charger ${how}; ${basis}`;
  if ((inp.nec === '2020' || inp.nec === '2023') && !emsLimited && va < 7200) { va = 7200; basis += ', 7,200 VA minimum (220.57)'; }
  return { va, basis, amps: a };
}

interface HeatFields { newHeat: number; newHP: number; newRes: number }

function resolveHeat(inp: Input): HeatFields {
  const newHeat = inp.newHeat === undefined || inp.newHeat === null ? num(inp.newHP) + num(inp.newRes) : inp.newHeat;
  if (inp.newHP === undefined && inp.newRes === undefined) return { newHeat, newHP: 0, newRes: newHeat || 0 };
  return { newHeat, newHP: num(inp.newHP), newRes: num(inp.newRes) };
}

function checkRefusals(inp: Input, newHeat: number): string[] {
  const r: string[] = [];
  if (inp.nec === '2026' && inp.method === '87') r.push('The 2026 measured-demand method (120.87) isn\'t supported yet. Use the 120.83 calculation.');
  if (!EDITIONS.includes(inp.nec)) r.push('Pick the NEC edition your inspector enforces.');
  if (!inp.existing) r.push('New construction is sized with the standard calculation (Part III) or 220.82, not the existing-dwelling methods.');
  if (inp.units > 1) r.push('More than one dwelling unit on this service: that is a multifamily calculation (220.84), outside this tool.');
  if (inp.phase === 'three') r.push('Three-phase services are outside 220.83, which covers 120/240 V or 208Y/120 V three-wire services.');
  if (!(inp.service > 0)) r.push('Enter the service rating.');
  else if (inp.service > 400) r.push('Services above 400 A are outside this tool.');
  if (inp.ev && inp.ev.amps > 80) r.push('Chargers above 80 A are outside this tool.');
  if (inp.ev && (inp.ev.mode === 'setting' || inp.ev.mode === 'ems') && inp.ev.amps > 0 && !pos(inp.ev.limitA)) r.push('Enter the charger setting or load manager limit.');
  if (inp.method === '87') {
    const p: Partial<Measured> = inp.p87 || {};
    if (p.solar) r.push('220.87 cannot be used when the service has solar, wind or peak load shaving. Use 220.83.');
    if (p.source === '30day' && !(num(p.days) >= 30)) r.push('The 220.87 recording must run at least 30 days.');
    if (!pos(p.kw)) r.push('Enter the highest 15-minute demand in kW.');
  } else {
    if (!(inp.sqft > 0)) r.push('Enter the living area.');
    if (inp.sac < 2) r.push('A dwelling needs at least two small-appliance circuits (210.11(C)(1)).');
    const newHvac = newHeat > 0 || pos(inp.newCool);
    const heatUnits = num(inp.existHeatUnits) + num(inp.newHeatUnits);
    if (inp.nec !== '2026' && newHvac && heatUnits >= 4 && (pos(inp.existHeat) || newHeat > 0)) r.push('Four or more separately controlled electric heating units: 220.83(B) gives no factor for that case. Use the standard calculation.');
  }
  return r;
}

export function refusals(inp: Input): string[] {
  return checkRefusals(inp, num(inp.newHeat));
}

export function norm(inp: Input): Norm {
  if (inp.__n) return inp as Norm;
  const o = Object.assign({}, inp, { __n: 1 }) as Norm;
  if (inp.newHeat === undefined || inp.newHeat === null) o.newHeat = num(o.newHP) + num(o.newRes);
  if (o.newHP === undefined && o.newRes === undefined) { o.newHP = 0; o.newRes = o.newHeat || 0; }
  return o;
}

function coreWithHeat(inp: Input, heat: HeatFields, evAmps: number, limitOverride?: EvLimit): CoreResult {
  if (inp.nec === '2026' && inp.method !== '87') return core26(inp, heat, evAmps, limitOverride);
  const V = inp.volts || 240;
  const rules: Rules = inp.rules || { ev: 'pool', hvac100: false };
  const ev = evLoad(inp, evAmps, limitOverride);
  const evFac = rules.ev === '125' ? 1.25 : 1;
  const L: Line[] = [];
  if (inp.method === '87') {
    const p: Measured = inp.p87 || { source: '12mo', kw: 0 };
    const base = p.kw * 1000 * 1.25;
    L.push({ t: 'sec', label: 'Existing load, measured (220.87)' });
    L.push({ label: p.source === '30day' ? `Highest 15-minute demand, ${p.days}-day recording` : 'Highest demand, past 12 months', basis: `${fmt1(p.kw)} kW × 125%`, va: base, ref: '220.87' });
    let add = 0;
    if (p.source === '30day' && pos(p.hvacAdd)) { add = num(p.hvacAdd); L.push({ label: 'Heating or cooling not running during recording', basis: 'larger of the two, by calculation', va: add, ref: '220.87 Exc.' }); }
    L.push({ t: 'sec', label: 'New load' });
    let neu = 0;
    if (ev.va) { const v = ev.va * evFac; neu += v; L.push({ label: 'EV charger', basis: ev.basis + (evFac > 1 ? ', × 125% per inspector' : ''), va: v, ref: '220.57', isNew: 1 }); }
    const hv = Math.max(heat.newHeat || 0, num(inp.newCool));
    if (hv) { neu += hv; L.push({ label: 'New heating or cooling', basis: 'larger of the two (220.60)', va: hv, ref: '220.60', isNew: 1 }); }
    for (const o of inp.newOther || []) if (o.va > 0) { neu += o.va; L.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, ref: '220.87', isNew: 1 }); }
    const before = base + add;
    const total = before + neu;
    return { L, total, before, amps: total / V, V, ev, section: '220.87' };
  }
  const newHvac = heat.newHeat > 0 || pos(inp.newCool);
  const pool: Row[] = [];
  pool.push({ label: 'General lighting and receptacles', basis: `${fmt0(inp.sqft)} sq ft × 3 VA`, va: inp.sqft * 3, ref: '220.83' });
  pool.push({ label: 'Small-appliance circuits', basis: `${inp.sac} × 1,500 VA`, va: inp.sac * 1500, ref: '220.83' });
  if (inp.laundry > 0) pool.push({ label: 'Laundry circuit', basis: `${inp.laundry} × 1,500 VA`, va: inp.laundry * 1500, ref: '220.83' });
  for (const a of inp.appliances || []) if (a.va > 0) pool.push({ label: a.name, basis: 'nameplate', va: a.va, ref: '220.83' });
  const exH = num(inp.existHeat), exC = num(inp.existCool);
  let hvac100 = 0, hvLine: Row | null = null;
  if (newHvac) {
    const h = exH + (heat.newHeat || 0), c = exC + num(inp.newCool);
    hvac100 = Math.max(h, c);
    hvLine = { label: h >= c ? 'Electric space heating, existing and new' : 'Air conditioning, existing and new', basis: `larger of heating ${fmt0(h)} or cooling ${fmt0(c)} VA, at 100%`, va: hvac100, ref: '220.83(B)', isNew: 1 };
  } else if (exH || exC) {
    const x = Math.max(exH, exC);
    const lbl = exH >= exC ? 'Existing electric heat' : 'Existing air conditioning';
    if (rules.hvac100) { hvac100 = x; hvLine = { label: lbl, basis: 'larger of heating or cooling, at 100% per inspector', va: x, ref: '220.60' }; }
    else pool.push({ label: lbl, basis: 'nameplate, larger of heating or cooling (220.60)', va: x, ref: '220.83(A)' });
  }
  for (const o of inp.newOther || []) if (o.va > 0) pool.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, ref: '220.83', isNew: 1 });
  let evOut = 0;
  if (ev.va) {
    if (rules.ev === 'pool') pool.push({ label: 'EV charger', basis: ev.basis, va: ev.va, ref: '220.57', isNew: 1 });
    else evOut = ev.va * evFac;
  }
  let sum = 0, newInPool = 0;
  for (let i = 0; i < pool.length; i++) {
    const x = pool[i];
    sum += x.va;
    if (x.isNew) newInPool += x.va;
  }
  const first = Math.min(sum, 8000), rest = Math.max(sum - 8000, 0) * 0.4;
  L.push({ t: 'sec', label: newHvac ? '220.83(B): heating or air conditioning being added' : '220.83(A): no heating or air conditioning added' });
  for (let i = 0; i < pool.length; i++) L.push(pool[i]);
  L.push({ t: 'sub', label: 'All other loads', va: sum });
  L.push({ label: 'First 8,000 VA', basis: 'at 100%', va: first, ref: newHvac ? '220.83(B)' : '220.83(A)' });
  L.push({ label: 'Remainder', basis: `${fmt0(sum - first)} VA × 40%`, va: rest, ref: newHvac ? '220.83(B)' : '220.83(A)' });
  if (hvLine) L.push(hvLine);
  if (evOut) L.push({ label: 'EV charger, outside demand factor', basis: `${ev.basis}, at ${rules.ev}% per inspector`, va: evOut, ref: '220.57', isNew: 1 });
  const total = first + rest + hvac100 + evOut;
  const sumOld = sum - newInPool;
  const before = Math.min(sumOld, 8000) + Math.max(sumOld - 8000, 0) * 0.4 + (newHvac ? Math.max(exH, exC) : (rules.hvac100 ? Math.max(exH, exC) : 0));
  return { L, total, before: Math.min(before, total), amps: total / V, V, ev, section: newHvac ? '220.83(B)' : '220.83(A)', poolSum: sum };
}

export function core(input: Input, evAmps: number, limitOverride?: EvLimit): CoreResult {
  return coreWithHeat(input, resolveHeat(input), evAmps, limitOverride);
}

interface NewLoad { label: string; basis: string; va: number; f: number; hv?: number; first?: number }

function core26(inp: Input, heat: HeatFields, evAmps: number, lim?: EvLimit): CoreResult {
  const V = inp.volts || 240, L: Line[] = [];
  const ev = evLoad(inp, evAmps, lim);
  const ex: Row[] = [];
  ex.push({ label: 'General lighting and receptacles', basis: `${fmt0(inp.sqft)} sq ft × 2 VA`, va: inp.sqft * 2, ref: '120.41' });
  ex.push({ label: 'Small-appliance circuits', basis: `${inp.sac} × 1,500 VA`, va: inp.sac * 1500, ref: '120.83' });
  if (inp.laundry > 0) ex.push({ label: 'Laundry circuit', basis: `${inp.laundry} × 1,500 VA`, va: inp.laundry * 1500, ref: '120.83' });
  for (const a of inp.appliances || []) if (a.va > 0) ex.push({ label: a.name, basis: 'nameplate', va: a.va, ref: '120.83' });
  const exH = num(inp.existHeat), exC = num(inp.existCool);
  if (exH || exC) ex.push({ label: exH >= exC ? 'Existing electric heat' : 'Existing air conditioning', basis: 'nameplate, larger of heating or cooling (120.60)', va: Math.max(exH, exC), ref: '120.83' });
  let E = 0;
  for (let i = 0; i < ex.length; i++) E += ex[i].va;
  const nw: NewLoad[] = [];
  if (ev.va) nw.push({ label: 'EV charger', basis: ev.basis, va: ev.va, f: 0.8 });
  const heatSide = heat.newHP * 0.5 + heat.newRes * 0.8, coolSide = num(inp.newCool) * 0.5;
  if (heatSide || coolSide) {
    if (heatSide >= coolSide) {
      if (heat.newHP > 0) nw.push({ label: 'Heat pump', basis: 'nameplate', va: heat.newHP, f: 0.5, hv: 1 });
      if (heat.newRes > 0) nw.push({ label: 'Electric resistance heat', basis: 'nameplate', va: heat.newRes, f: 0.8, hv: 1 });
    } else nw.push({ label: 'Air conditioning', basis: 'nameplate', va: num(inp.newCool), f: 0.5, hv: 1 });
  }
  for (const o of inp.newOther || []) if (o.va > 0) nw.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, f: 0.5 });
  L.push({ t: 'sec', label: 'Existing load (120.83)' });
  for (let i = 0; i < ex.length; i++) L.push(ex[i]);
  L.push({ t: 'sub', label: 'Existing load', va: E });
  let gap = Math.max(8000 - E, 0);
  if (gap > 0 && nw.length > 0) {
    for (const n of [...nw].sort((a, b) => a.f - b.f)) { const take = Math.min(gap, n.va); n.first = take; gap -= take; }
  }
  const firstNew = nw.reduce((t, n) => t + (n.first || 0), 0);
  L.push({ label: 'First 8,000 VA', basis: firstNew ? `existing ${fmt0(Math.min(E, 8000))} + new ${fmt0(firstNew)} VA, at 100%` : 'at 100%', va: Math.min(E, 8000) + firstNew, ref: 'Table 120.83' });
  const rest = Math.max(E - 8000, 0) * 0.4;
  L.push({ label: 'Existing load, remainder', basis: `${fmt0(Math.max(E - 8000, 0))} VA × 40%`, va: rest, ref: 'Table 120.83' });
  L.push({ t: 'sec', label: 'New load (Table 120.83)' });
  let newD = 0;
  for (const n of nw) {
    const rem = n.va - (n.first || 0);
    const d = rem * n.f;
    newD += d;
    L.push({ label: n.label, basis: `${n.basis}; ${fmt0(rem)} VA × ${Math.round(n.f * 100)}%${n.first ? ` (${fmt0(n.first)} VA counted in first 8,000)` : ''}${n.hv ? ' · larger of heating or cooling (120.60)' : ''}`, va: d, ref: n.label === 'EV charger' ? '120.57' : 'Table 120.83', isNew: 1 });
  }
  const before = Math.min(E, 8000) + rest;
  const total = before + firstNew + newD;
  return { L, total, before, amps: total / V, V, ev, section: '120.83', poolSum: E };
}

function makeAmpsEval(inp: Input, heat: HeatFields): (evAmps: number, limitOverride?: EvLimit) => number {
  const V = inp.volts || 240;
  if (inp.method === '87') {
    const p: Measured = inp.p87 || { source: '12mo', kw: 0 };
    const rules: Rules = inp.rules || { ev: 'pool', hvac100: false };
    const evFac = rules.ev === '125' ? 1.25 : 1;
    const base = p.kw * 1000 * 1.25;
    const add = p.source === '30day' && pos(p.hvacAdd) ? num(p.hvacAdd) : 0;
    let otherNew = Math.max(heat.newHeat || 0, num(inp.newCool));
    for (const o of inp.newOther || []) if (o.va > 0) otherNew += o.va;
    const before = base + add;
    return (evAmps, limitOverride) => {
      const evVa = evLoadVa(inp, evAmps, limitOverride);
      const neu = (evVa ? evVa * evFac : 0) + otherNew;
      return (before + neu) / V;
    };
  }
  if (inp.nec === '2026') {
    let E = inp.sqft * 2 + inp.sac * 1500 + (inp.laundry > 0 ? inp.laundry * 1500 : 0);
    for (const a of inp.appliances || []) if (a.va > 0) E += a.va;
    const exH = num(inp.existHeat), exC = num(inp.existCool);
    if (exH || exC) E += Math.max(exH, exC);
    const before = Math.min(E, 8000) + Math.max(E - 8000, 0) * 0.4;
    const nwBase: { va: number; f: number }[] = [];
    const heatSide = heat.newHP * 0.5 + heat.newRes * 0.8, coolSide = num(inp.newCool) * 0.5;
    if (heatSide || coolSide) {
      if (heatSide >= coolSide) {
        if (heat.newHP > 0) nwBase.push({ va: heat.newHP, f: 0.5 });
        if (heat.newRes > 0) nwBase.push({ va: heat.newRes, f: 0.8 });
      } else nwBase.push({ va: num(inp.newCool), f: 0.5 });
    }
    for (const o of inp.newOther || []) if (o.va > 0) nwBase.push({ va: o.va, f: 0.5 });
    const baseGap = Math.max(8000 - E, 0);
    if (baseGap === 0) {
      let baseNewD = 0;
      for (let i = 0; i < nwBase.length; i++) baseNewD += nwBase[i].va * nwBase[i].f;
      return (evAmps, limitOverride) => {
        const evVa = evLoadVa(inp, evAmps, limitOverride);
        const newD = (evVa ? evVa * 0.8 : 0) + baseNewD;
        return (before + newD) / V;
      };
    }
    return (evAmps, limitOverride) => {
      const evVa = evLoadVa(inp, evAmps, limitOverride);
      const nw = evVa ? [{ va: evVa, f: 0.8, first: 0 }, ...nwBase.map((n) => ({ va: n.va, f: n.f, first: 0 }))] : nwBase.map((n) => ({ va: n.va, f: n.f, first: 0 }));
      let gap = baseGap;
      for (const n of [...nw].sort((a, b) => a.f - b.f)) { const take = Math.min(gap, n.va); n.first = take; gap -= take; }
      let firstNew = 0, newD = 0;
      for (let i = 0; i < nw.length; i++) {
        firstNew += nw[i].first;
        newD += (nw[i].va - nw[i].first) * nw[i].f;
      }
      return (before + firstNew + newD) / V;
    };
  }
  const rules: Rules = inp.rules || { ev: 'pool', hvac100: false };
  const evFac = rules.ev === '125' ? 1.25 : 1;
  const evInPool = rules.ev === 'pool';
  const newHvac = heat.newHeat > 0 || pos(inp.newCool);
  let poolBase = inp.sqft * 3 + inp.sac * 1500 + (inp.laundry > 0 ? inp.laundry * 1500 : 0);
  for (const a of inp.appliances || []) if (a.va > 0) poolBase += a.va;
  const exH = num(inp.existHeat), exC = num(inp.existCool);
  let hvac100 = 0;
  if (newHvac) hvac100 = Math.max(exH + (heat.newHeat || 0), exC + num(inp.newCool));
  else if (exH || exC) {
    const x = Math.max(exH, exC);
    if (rules.hvac100) hvac100 = x;
    else poolBase += x;
  }
  for (const o of inp.newOther || []) if (o.va > 0) poolBase += o.va;
  return (evAmps, limitOverride) => {
    const evVa = evLoadVa(inp, evAmps, limitOverride);
    const sum = evInPool ? poolBase + evVa : poolBase;
    const evOut = evInPool ? 0 : evVa * evFac;
    const first = Math.min(sum, 8000), rest = Math.max(sum - 8000, 0) * 0.4;
    return (first + rest + hvac100 + evOut) / V;
  };
}

export function calc(input: Input): Result {
  const heat = resolveHeat(input);
  const ref = checkRefusals(input, heat.newHeat);
  if (ref.length) return { ok: false, refusals: ref };
  const c = coreWithHeat(input, heat, input.ev ? input.ev.amps : 0);
  const cap = input.service;
  const evalAmps = makeAmpsEval(input, heat);
  const fits = (a: number): boolean => evalAmps(a, { mode: 'none' }) <= cap + 1e-9;
  const pass = c.amps <= cap + 1e-9;
  let maxCharger = 0;
  for (let lo = 0, hi = EV_SIZES.length - 1; lo <= hi;) {
    const mid = (lo + hi) >> 1;
    if (fits(EV_SIZES[mid])) { maxCharger = EV_SIZES[mid]; lo = mid + 1; }
    else hi = mid - 1;
  }
  const r: Calculated = { ...c, ok: true, service: cap, pass, spare: cap - c.amps, maxCharger, upgradeTo: null };
  const ev = input.ev;
  if (ev && ev.amps) {
    const bcA = ev.mode === 'setting' && ev.limitA !== undefined && ev.limitA < ev.amps ? ev.limitA : ev.amps;
    const ocpd = breakerFor(bcA);
    r.branch = { amps: bcA, ocpd, thhn: conductorFor(CU75, bcA, ocpd), nm: conductorFor(CU60, bcA, ocpd) };
    if (!pass && ev.mode !== 'ems') {
      let lo = 6, hi = Math.floor(ev.amps), best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (evalAmps(ev.amps, { mode: 'ems', limitA: mid }) <= cap + 1e-9) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      r.emsMax = best;
    }
  }
  r.upgradeTo = pass ? null : (SERVICES.find((s) => s >= c.amps) || null);
  return r;
}

export function fmt0(n: number): string {
  const r = Math.round(n);
  if (!Number.isFinite(r) || r >= 1e15 || r <= -1e15) return r.toLocaleString('en-US');
  if (r === 0) return Object.is(r, -0) ? '-0' : '0';
  if (r > -1000 && r < 1000) return String(r);
  const neg = r < 0;
  const s = String(neg ? -r : r);
  let i = s.length % 3 || 3;
  let out = s.slice(0, i);
  for (; i < s.length; i += 3) out += ',' + s.slice(i, i + 3);
  return neg ? '-' + out : out;
}
export function fmt1(n: number): string { return (Math.round(n * 10) / 10).toFixed(1); }
