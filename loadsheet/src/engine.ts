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
  const need = contA * 1.25 - 1e-9;
  for (let i = 0; i < BRK.length; i++) if (BRK[i] >= need) return BRK[i];
  return null;
}

export function conductorFor(table: [number, number][], contA: number, ocpd: number | null): Conductor | null {
  const need = contA * 1.25 - 1e-9;
  const o = ocpd ?? 0;
  for (let ti = 0; ti < table.length; ti++) {
    const row = table[ti];
    const g = row[0], amp = row[1];
    if (amp < need) continue;
    const small = SMALL[g];
    if (small && o > small) continue;
    if (o <= amp) return { awg: g, ampacity: amp };
    let exact = false;
    let up: number | undefined;
    for (let bi = 0; bi < BRK.length; bi++) {
      const b = BRK[bi];
      if (b === amp) exact = true;
      else if (b > amp && up === undefined) up = b;
    }
    if (!exact && up !== undefined && up >= o && o <= 800) return { awg: g, ampacity: amp, nextUp: true };
  }
  return null;
}

function evLoadVaDirect(v: number, hasFloor: boolean, amps: number, isEms: boolean, limitA: number): number {
  if (!amps) return 0;
  const emsLimited = isEms && limitA < amps;
  const a = emsLimited ? limitA : amps;
  let va = a * v;
  if (hasFloor && !emsLimited && va < 7200) va = 7200;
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

interface AmpsMeta {
  kind: 0 | 1 | 2;
  V: number;
  hasFloor: boolean;
  evFac: number;
  evInPool: boolean;
  baseA: number;
  baseB: number;
  baseGap: number;
  nwBase: { va: number; f: number }[];
}

function evalAmpsMeta(m: AmpsMeta, evAmps: number, isEms: boolean, limitA: number): number {
  const evVa = evLoadVaDirect(m.V, m.hasFloor, evAmps, isEms, limitA);
  if (m.kind === 0) {
    const neu = (evVa ? evVa * m.evFac : 0) + m.baseB;
    return (m.baseA + neu) / m.V;
  }
  if (m.kind === 1) {
    const sum = m.evInPool ? m.baseA + evVa : m.baseA;
    const evOut = m.evInPool ? 0 : evVa * m.evFac;
    const first = Math.min(sum, 8000), rest = Math.max(sum - 8000, 0) * 0.4;
    return (first + rest + m.baseB + evOut) / m.V;
  }
  if (m.baseGap === 0) {
    const newD = (evVa ? evVa * 0.8 : 0) + m.baseB;
    return (m.baseA + newD) / m.V;
  }
  const nwBase = m.nwBase;
  let gap = m.baseGap;
  let firstNew = 0;
  let newD = 0;
  let gapAfter50 = gap;
  for (let i = 0; i < nwBase.length; i++) {
    const n = nwBase[i];
    if (n.f === 0.5) gapAfter50 -= Math.min(gapAfter50, n.va);
  }
  let gap80 = gapAfter50;
  if (evVa) {
    const takeEv = Math.min(gap80, evVa);
    gap80 -= takeEv;
    firstNew += takeEv;
    newD += (evVa - takeEv) * 0.8;
  }
  for (let i = 0; i < nwBase.length; i++) {
    const n = nwBase[i];
    let take: number;
    if (n.f === 0.5) {
      take = Math.min(gap, n.va);
      gap -= take;
    } else {
      take = Math.min(gap80, n.va);
      gap80 -= take;
    }
    firstNew += take;
    newD += (n.va - take) * n.f;
  }
  return (m.baseA + firstNew + newD) / m.V;
}

function coreWithHeat(inp: Input, heat: HeatFields, evAmps: number, limitOverride?: EvLimit, metaOut?: AmpsMeta): CoreResult {
  if (inp.nec === '2026' && inp.method !== '87') return core26(inp, heat, evAmps, limitOverride, metaOut);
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
    let otherNew = 0;
    if (ev.va) { const v = ev.va * evFac; neu += v; L.push({ label: 'EV charger', basis: ev.basis + (evFac > 1 ? ', × 125% per inspector' : ''), va: v, ref: '220.57', isNew: 1 }); }
    const hv = Math.max(heat.newHeat || 0, num(inp.newCool));
    if (hv) { neu += hv; otherNew += hv; L.push({ label: 'New heating or cooling', basis: 'larger of the two (220.60)', va: hv, ref: '220.60', isNew: 1 }); }
    const newOther = inp.newOther;
    if (newOther) {
      for (let i = 0; i < newOther.length; i++) {
        const o = newOther[i];
        if (o.va > 0) { neu += o.va; otherNew += o.va; L.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, ref: '220.87', isNew: 1 }); }
      }
    }
    const before = base + add;
    const total = before + neu;
    if (metaOut) {
      metaOut.kind = 0; metaOut.V = V; metaOut.hasFloor = inp.nec === '2020' || inp.nec === '2023';
      metaOut.evFac = evFac; metaOut.evInPool = false; metaOut.baseA = before; metaOut.baseB = otherNew;
      metaOut.baseGap = 0; metaOut.nwBase.length = 0;
    }
    return { L, total, before, amps: total / V, V, ev, section: '220.87' };
  }
  const newHvac = heat.newHeat > 0 || pos(inp.newCool);
  L.push({ t: 'sec', label: newHvac ? '220.83(B): heating or air conditioning being added' : '220.83(A): no heating or air conditioning added' });
  const litVa = inp.sqft * 3;
  const sacVa = inp.sac * 1500;
  L.push({ label: 'General lighting and receptacles', basis: `${fmt0(inp.sqft)} sq ft × 3 VA`, va: litVa, ref: '220.83' });
  L.push({ label: 'Small-appliance circuits', basis: `${inp.sac} × 1,500 VA`, va: sacVa, ref: '220.83' });
  let sum = litVa + sacVa;
  let newInPool = 0;
  if (inp.laundry > 0) {
    const lVa = inp.laundry * 1500;
    sum += lVa;
    L.push({ label: 'Laundry circuit', basis: `${inp.laundry} × 1,500 VA`, va: lVa, ref: '220.83' });
  }
  const apps = inp.appliances;
  if (apps) {
    for (let i = 0; i < apps.length; i++) {
      const a = apps[i];
      if (a.va > 0) { sum += a.va; L.push({ label: a.name, basis: 'nameplate', va: a.va, ref: '220.83' }); }
    }
  }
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
    else { sum += x; L.push({ label: lbl, basis: 'nameplate, larger of heating or cooling (220.60)', va: x, ref: '220.83(A)' }); }
  }
  const newOther = inp.newOther;
  if (newOther) {
    for (let i = 0; i < newOther.length; i++) {
      const o = newOther[i];
      if (o.va > 0) { sum += o.va; newInPool += o.va; L.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, ref: '220.83', isNew: 1 }); }
    }
  }
  const poolBase = sum;
  const evInPool = rules.ev === 'pool';
  let evOut = 0;
  if (ev.va) {
    if (evInPool) { sum += ev.va; newInPool += ev.va; L.push({ label: 'EV charger', basis: ev.basis, va: ev.va, ref: '220.57', isNew: 1 }); }
    else evOut = ev.va * evFac;
  }
  const first = Math.min(sum, 8000), rest = Math.max(sum - 8000, 0) * 0.4;
  const secRef = newHvac ? '220.83(B)' : '220.83(A)';
  L.push({ t: 'sub', label: 'All other loads', va: sum });
  L.push({ label: 'First 8,000 VA', basis: 'at 100%', va: first, ref: secRef });
  L.push({ label: 'Remainder', basis: `${fmt0(sum - first)} VA × 40%`, va: rest, ref: secRef });
  if (hvLine) L.push(hvLine);
  if (evOut) L.push({ label: 'EV charger, outside demand factor', basis: `${ev.basis}, at ${rules.ev}% per inspector`, va: evOut, ref: '220.57', isNew: 1 });
  const total = first + rest + hvac100 + evOut;
  const sumOld = sum - newInPool;
  const before = Math.min(sumOld, 8000) + Math.max(sumOld - 8000, 0) * 0.4 + (newHvac ? Math.max(exH, exC) : (rules.hvac100 ? Math.max(exH, exC) : 0));
  if (metaOut) {
    metaOut.kind = 1; metaOut.V = V; metaOut.hasFloor = inp.nec === '2020' || inp.nec === '2023';
    metaOut.evFac = evFac; metaOut.evInPool = evInPool; metaOut.baseA = poolBase; metaOut.baseB = hvac100;
    metaOut.baseGap = 0; metaOut.nwBase.length = 0;
  }
  return { L, total, before: Math.min(before, total), amps: total / V, V, ev, section: secRef, poolSum: sum };
}

export function core(input: Input, evAmps: number, limitOverride?: EvLimit): CoreResult {
  return coreWithHeat(input, resolveHeat(input), evAmps, limitOverride);
}

interface NewLoad { label: string; basis: string; va: number; f: number; hv?: number; first?: number }

function core26(inp: Input, heat: HeatFields, evAmps: number, lim?: EvLimit, metaOut?: AmpsMeta): CoreResult {
  const V = inp.volts || 240, L: Line[] = [];
  const ev = evLoad(inp, evAmps, lim);
  L.push({ t: 'sec', label: 'Existing load (120.83)' });
  const litVa = inp.sqft * 2;
  const sacVa = inp.sac * 1500;
  L.push({ label: 'General lighting and receptacles', basis: `${fmt0(inp.sqft)} sq ft × 2 VA`, va: litVa, ref: '120.41' });
  L.push({ label: 'Small-appliance circuits', basis: `${inp.sac} × 1,500 VA`, va: sacVa, ref: '120.83' });
  let E = litVa + sacVa;
  if (inp.laundry > 0) {
    const lVa = inp.laundry * 1500;
    E += lVa;
    L.push({ label: 'Laundry circuit', basis: `${inp.laundry} × 1,500 VA`, va: lVa, ref: '120.83' });
  }
  const apps = inp.appliances;
  if (apps) {
    for (let i = 0; i < apps.length; i++) {
      const a = apps[i];
      if (a.va > 0) { E += a.va; L.push({ label: a.name, basis: 'nameplate', va: a.va, ref: '120.83' }); }
    }
  }
  const exH = num(inp.existHeat), exC = num(inp.existCool);
  if (exH || exC) {
    const x = Math.max(exH, exC);
    E += x;
    L.push({ label: exH >= exC ? 'Existing electric heat' : 'Existing air conditioning', basis: 'nameplate, larger of heating or cooling (120.60)', va: x, ref: '120.83' });
  }
  const nw: NewLoad[] = [];
  const hasEv = ev.va > 0;
  if (hasEv) nw.push({ label: 'EV charger', basis: ev.basis, va: ev.va, f: 0.8 });
  const heatSide = heat.newHP * 0.5 + heat.newRes * 0.8, coolSide = num(inp.newCool) * 0.5;
  if (heatSide || coolSide) {
    if (heatSide >= coolSide) {
      if (heat.newHP > 0) nw.push({ label: 'Heat pump', basis: 'nameplate', va: heat.newHP, f: 0.5, hv: 1 });
      if (heat.newRes > 0) nw.push({ label: 'Electric resistance heat', basis: 'nameplate', va: heat.newRes, f: 0.8, hv: 1 });
    } else nw.push({ label: 'Air conditioning', basis: 'nameplate', va: num(inp.newCool), f: 0.5, hv: 1 });
  }
  const newOther = inp.newOther;
  if (newOther) {
    for (let i = 0; i < newOther.length; i++) {
      const o = newOther[i];
      if (o.va > 0) nw.push({ label: o.name || 'Other new load', basis: 'nameplate', va: o.va, f: 0.5 });
    }
  }
  L.push({ t: 'sub', label: 'Existing load', va: E });
  const baseGap = Math.max(8000 - E, 0);
  let gap = baseGap;
  if (gap > 0 && nw.length > 0) {
    for (let i = 0; i < nw.length; i++) {
      const n = nw[i];
      if (n.f === 0.5) {
        const take = Math.min(gap, n.va);
        n.first = take;
        gap -= take;
      }
    }
    if (gap > 0) {
      for (let i = 0; i < nw.length; i++) {
        const n = nw[i];
        if (n.f !== 0.5) {
          const take = Math.min(gap, n.va);
          n.first = take;
          gap -= take;
        }
      }
    }
  }
  let firstNew = 0;
  for (let i = 0; i < nw.length; i++) firstNew += nw[i].first || 0;
  L.push({ label: 'First 8,000 VA', basis: firstNew ? `existing ${fmt0(Math.min(E, 8000))} + new ${fmt0(firstNew)} VA, at 100%` : 'at 100%', va: Math.min(E, 8000) + firstNew, ref: 'Table 120.83' });
  const rest = Math.max(E - 8000, 0) * 0.4;
  L.push({ label: 'Existing load, remainder', basis: `${fmt0(Math.max(E - 8000, 0))} VA × 40%`, va: rest, ref: 'Table 120.83' });
  L.push({ t: 'sec', label: 'New load (Table 120.83)' });
  let newD = 0;
  for (let i = 0; i < nw.length; i++) {
    const n = nw[i];
    const rem = n.va - (n.first || 0);
    const d = rem * n.f;
    newD += d;
    L.push({ label: n.label, basis: `${n.basis}; ${fmt0(rem)} VA × ${Math.round(n.f * 100)}%${n.first ? ` (${fmt0(n.first)} VA counted in first 8,000)` : ''}${n.hv ? ' · larger of heating or cooling (120.60)' : ''}`, va: d, ref: n.label === 'EV charger' ? '120.57' : 'Table 120.83', isNew: 1 });
  }
  const before = Math.min(E, 8000) + rest;
  const total = before + firstNew + newD;
  if (metaOut) {
    metaOut.kind = 2; metaOut.V = V; metaOut.hasFloor = false;
    metaOut.evFac = 0.8; metaOut.evInPool = false; metaOut.baseA = before; metaOut.baseGap = baseGap;
    metaOut.nwBase.length = 0;
    const startIdx = hasEv ? 1 : 0;
    if (baseGap === 0) {
      let baseNewD = 0;
      for (let i = startIdx; i < nw.length; i++) baseNewD += nw[i].va * nw[i].f;
      metaOut.baseB = baseNewD;
    } else {
      metaOut.baseB = 0;
      for (let i = startIdx; i < nw.length; i++) metaOut.nwBase.push({ va: nw[i].va, f: nw[i].f });
    }
  }
  return { L, total, before, amps: total / V, V, ev, section: '120.83', poolSum: E };
}

const META_SCRATCH: AmpsMeta = { kind: 0, V: 240, hasFloor: false, evFac: 1, evInPool: false, baseA: 0, baseB: 0, baseGap: 0, nwBase: [] };

export function calc(input: Input): Result {
  const heat = resolveHeat(input);
  const ref = checkRefusals(input, heat.newHeat);
  if (ref.length) return { ok: false, refusals: ref };
  const c = coreWithHeat(input, heat, input.ev ? input.ev.amps : 0, undefined, META_SCRATCH);
  const cap = input.service;
  const capEps = cap + 1e-9;
  const pass = c.amps <= capEps;
  let maxCharger = 0;
  for (let lo = 0, hi = EV_SIZES.length - 1; lo <= hi;) {
    const mid = (lo + hi) >> 1;
    if (evalAmpsMeta(META_SCRATCH, EV_SIZES[mid], false, 0) <= capEps) { maxCharger = EV_SIZES[mid]; lo = mid + 1; }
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
        if (evalAmpsMeta(META_SCRATCH, ev.amps, true, mid) <= capEps) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      r.emsMax = best;
    }
  }
  if (!pass) {
    for (let i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i] >= c.amps) { r.upgradeTo = SERVICES[i]; break; }
    }
  }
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
