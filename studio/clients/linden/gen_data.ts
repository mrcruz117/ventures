// Sample exports for Linden Family Dental, as messy as the real thing: old practice software CSVs,
// Carmen's preauth spreadsheet and the lab log binder typed up. Deterministic.
import fs from 'node:fs';
import path from 'node:path';
import { PyRandom } from '../../tools/pyrandom.ts';

type Row = Record<string, string | number>;
const R = new PyRandom(14);
const OUT = path.join(import.meta.dirname, 'files');
fs.mkdirSync(OUT, { recursive: true });

const DAY = 86400000;
class D {
  readonly ms: number;
  constructor(ms: number) { this.ms = ms; }
  static of(y: number, m: number, d: number): D { return new D(Date.UTC(y, m - 1, d)); }
  add(days: number): D { return new D(this.ms + days * DAY); }
  minus(o: D): number { return Math.round((this.ms - o.ms) / DAY); }
  get y(): number { return new Date(this.ms).getUTCFullYear(); }
  get m(): number { return new Date(this.ms).getUTCMonth() + 1; }
  get d(): number { return new Date(this.ms).getUTCDate(); }
  iso(): string { return new Date(this.ms).toISOString().slice(0, 10); }
  fmt(f: string): string {
    const p2 = (n: number) => String(n).padStart(2, '0');
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return f.replace(/%(-?)([mdYyb])/g, (_, dash: string, c: string) => {
      switch (c) {
        case 'm': return dash ? String(this.m) : p2(this.m);
        case 'd': return dash ? String(this.d) : p2(this.d);
        case 'Y': return String(this.y);
        case 'y': return p2(this.y % 100);
        default: return MON[this.m - 1];
      }
    });
  }
}
const TODAY = D.of(2026, 12, 14);

function writeCsv(file: string, rows: Row[]): void {
  const cols = Object.keys(rows[0]);
  const cell = (v: string | number | undefined) => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  fs.writeFileSync(path.join(OUT, file), [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',') + '\r\n').join(''));
}
const title = (s: string) => s.replace(/[A-Za-z]+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

const first = ["Ana", "Marisol", "Derek", "Keisha", "Tom", "Priscilla", "Omar", "Jenna", "Ravi", "Lucia", "Grant", "Hailey", "Victor", "Nadia", "Curtis", "Elaine", "Mateo", "Brooke",
         "Samuel", "Yvonne", "Kenji", "Rosa", "Andre", "Tiffany", "Wesley", "Gloria", "Hector", "Paige", "Darnell", "Irene", "Felipe", "Courtney", "Malik", "Joan", "Trevor",
         "Linh", "Ruth", "Bianca", "Leon", "Stacy", "Desmond", "Carla", "Neil", "Sofia", "Gordon", "Imani", "Pablo", "Wendy", "Rashad", "Tara", "Jorge", "Megan", "Alvin", "Denise", "Quinn", "Esther"]
const last = ["Torres", "Whitfield", "Okafor", "Brennan", "Castillo", "Huang", "Delgado", "Pruitt", "Iyer", "Marchetti", "Sloane", "Abernathy", "Quintero", "Farouk", "Lindqvist", "Mbeki",
        "Navarro", "Holloway", "Petrakis", "Galloway", "Tanaka", "Esposito", "Fairbanks", "Oyelaran", "Kowalski", "Reyes", "Montague", "Duarte", "Vasquez", "Ellery", "Santangelo",
        "Hargrove", "Nakamura", "Bustamante", "Calloway", "Pham", "Strickland", "Moreau", "Gutierrez", "Ashby", "Rivas", "Kingsley", "Obi", "Varga", "Lockhart", "Mensah", "Ferreira",
        "Whitaker", "Coleman", "Sorensen", "Ibarra", "Tolliver", "Yoon", "Batista", "Crowe", "Adair"]
R.shuffle(last);
const patients = first.map((f, i) => `${f} ${last[i]}`);
const plans = ["Sunbelt Dental PPO", "SUNBELT DENTAL", "Sunbelt PPO", "Keystone", "Keystone Dental Basic", "atlas premier", "Atlas Dental Premier", "Harborline HMO", "Self Pay", "self-pay", ""]
const alerts = ["", "", "", "", "", "", "", "PCN allergy", "Eliquis (blood thinner)", "Latex allergy", "Diabetic type 2", "Pregnant, 2nd trimester", "Hip replacement 2023", "Codeine allergy"]

const fmtDob = (d: D, i: number) => [d.fmt('%m/%d/%Y'), d.fmt('%-m/%-d/%y'), d.iso(), d.fmt('%b %-d %Y')][i % 4];
function fmtPhone(i: number): string {
  const n = `407555${String(1000 + i * 37 % 9000).padStart(4, '0')}`;
  return [`(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}`, `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}`, n, `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`][i % 4];
}

const P: Record<string, { i: number; plan: string; perio: boolean; premed: boolean }> = {};
const rows: Row[] = [];
patients.forEach((name, i) => {
  const [f, l] = name.split(' ');
  const plan = plans[i % plans.length];
  const perio = i % 7 === 3;
  const premed = name === 'Elaine Lindqvist' || i % 17 === 5;
  let lastH = TODAY.add(-R.randint(60, 300));
  if (i % 4 === 0) lastH = TODAY.add(-R.randint(165, 420));
  P[name] = { i, plan, perio, premed };
  const disp = [`${l.toUpperCase()}, ${f}`, `${l}, ${f}`, `${f} ${l}`, `${l.toUpperCase()}, ${f.toUpperCase()}`][i % 4];
  const used = plan.toLowerCase().startsWith('self') || plan === '' ? '' : R.choice(['0', '$0.00', '220', '$480.00', '1,100.00', '$1,385', '760', '95']);
  const bal = R.choice(['0', '0.00', '0', '$45.00', '120', '0', '-', '$312.50', '0']);
  const pl = plan.toLowerCase();
  rows.push({ 'Patient Name': disp, 'Birthdate': fmtDob(D.of(1950 + i % 55, 1 + i % 12, 1 + i * 3 % 28), i), 'Home/Cell': fmtPhone(i),
    'E-Mail': i % 5 ? `${f.toLowerCase()}.${l.toLowerCase()}@example.com` : '', 'Primary Ins': plan,
    'Subscriber ID': plan && !pl.startsWith('self') ? `${pl.includes('un') ? 'SBX' : pl.includes('key') ? 'KY' : pl.includes('atl') ? 'AT' : 'HB'}${100000 + i * 7919 % 899999}` : '',
    'Ins Used YTD': used, 'Pat Bal': bal, 'Last Prophy': i % 3 ? lastH.fmt('%m/%d/%Y') : lastH.iso(),
    'Perio?': perio ? (i % 2 ? 'Y' : 'yes') : (i % 3 ? 'N' : ''), 'Premed': premed ? 'Y' : '', 'Med Alert': alerts[i % alerts.length] });
});
// duplicates the old software never merged
rows.splice(12, 0, { ...rows[4], 'Patient Name': title(String(rows[4]['Patient Name'])), 'Home/Cell': '' });
rows.push({ ...rows[20], 'E-Mail': '' });
rows.push({ 'Patient Name': '', 'Birthdate': '', 'Home/Cell': '', 'E-Mail': '', 'Primary Ins': '', 'Subscriber ID': '', 'Ins Used YTD': '', 'Pat Bal': '', 'Last Prophy': '', 'Perio?': '', 'Premed': '', 'Med Alert': '' });
rows[rows.length - 1]['Patient Name'] = 'TEST, PATIENT DO NOT USE';
writeCsv('patients.csv', rows);

// ---------------- appointment book ----------------
const hygPeople = patients.filter((n) => P[n].i % 4 || [0, 8].includes(P[n].i));
const bookedPool = [...hygPeople];
R.shuffle(hygPeople);
const appts: Row[] = [];
const add = (p: string, d: D, t: string, ln: number, op: string, prov: string, reason: string, status: string) =>
  appts.push({ 'Patient': p, 'Appt Date': d.fmt('%m/%d/%Y'), 'Time': t, 'Len': ln, 'Op': op, 'Prov': prov, 'Reason': reason, 'Status': status });
const tm = (m: number) => { const h = Math.floor(m / 60), mi = m % 60; return `${(h - 1) % 12 + 1}:${String(mi).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const usedP = new Set<string>();
const pick = (pool: string[]): string | null => { for (const p of pool) if (!usedP.has(p)) { usedP.add(p); return p; } return null; };
const week = [...range(0, 5), ...range(7, 12)].map((k) => TODAY.add(k));
const NOW = 10 * 60 + 40;
for (const d of week) {
  const today = d.ms === TODAY.ms;
  const st = (start: number): string => {
    if (!today) return d.minus(TODAY) <= 2 && R.random() < 0.6 ? 'Conf' : 'Unconf';
    if (start + 60 <= NOW) return 'Complete';
    if (start <= NOW) return 'Seated';
    if (start <= NOW + 20) return 'Here';
    return R.random() < 0.7 ? 'Conf' : 'Unconf';
  };
  // hygiene: Op 3 Tasha, Op 4 Luis, 8-12, 13-17 hourly
  for (const [op, prov] of [['Op3', 'Greene'], ['Op4', 'Ortega']]) {
    for (const start of [480, 540, 600, 660, 780, 840, 900, 960]) {
      if (!today && R.random() < 0.22) continue;
      const p = pick(hygPeople);
      if (p === null) continue;
      const kind = P[p].perio ? 'Perio maint' : R.choice(['Prophy', 'Adult Prophy', 'cleaning/exam', 'Recall']);
      add(p, d, tm(start), 60, op, prov, kind, st(start));
    }
  }
  const busy: Record<string, Set<number>> = { Raman: new Set(), Bell: new Set() };
  for (const [start, kind, ln, prov] of [[540, 'NP', 90, 'Raman'], [840, 'Emerg', 30, 'Bell']] as const) {
    if (!today && R.random() < 0.4) continue;
    add(R.choice(bookedPool), d, tm(start), ln, 'Op5', prov, kind, st(start));
    for (const x of range(start, start + ln)) busy[prov].add(x);
  }
  // restorative
  for (const [op, prov] of [['Op1', 'Raman'], ['Op2', 'Bell']]) {
    let m = 480;
    while (m < 1020) {
      if (m === 720) { m = 780; continue; }
      if (R.random() < (today ? 0.15 : 0.3)) { m += 30; continue; }
      const [kind, ln] = R.choice([['Fill', 60], ['MOD composite', 60], ['Cr prep', 90], ['Seat', 30], ['Fill', 60]] as const);
      if (m + ln > 1020 || (m < 720 && 720 < m + ln) || range(m, m + ln).some((x) => busy[prov].has(x))) { m += 30; continue; }
      const p = R.choice(bookedPool);
      add(p, d, tm(m), ln, op, prov, kind, st(m)); m += ln;
    }
  }
}
// the October-style double booking the old software allowed: emergency squeezed into Op 2 over a seat
add('Derek ' + last[2], TODAY.add(2), '10:15 AM', 30, 'Op2', 'Bell', 'toothache', 'Unconf');
// history: no-shows and earlier cleanings
for (const p of [patients[6], patients[31]]) {
  add(p, D.of(2026, 3, 18), '8:00 AM', 60, 'Op3', 'Greene', 'Prophy', 'Broken');
  add(p, D.of(2026, 9, 22), '3:00 PM', 60, 'Op4', 'Ortega', 'Prophy', 'Broken');
}
add(patients[10], D.of(2026, 2, 3), '9:00 AM', 60, 'Op3', 'Greene', 'Prophy', 'Complete');
add(patients[10], D.of(2026, 8, 4), '9:00 AM', 60, 'Op3', 'Greene', 'Prophy', 'Complete');
add(patients[10], TODAY.add(3), '7:00 AM', 60, 'Op5', 'Ortega', 'Prophy', 'Unconf');
writeCsv('appointments.csv', appts);

// ---------------- treatment plans ----------------
const CODES: Record<string, [string, number][]> = { crown: [['D2950', 285], ['D2740', 1250]], rct_crown: [['D3330', 1100], ['D2950', 285], ['D2740', 1250]], implant: [['D6010', 2100], ['D6065', 1450]],
  fillings: [['D2392', 235], ['D2393', 285], ['D2391', 185]], srp: Array.from({ length: 4 }, (): [string, number] => ['D4341', 260]), bridge: [['D2740', 1250], ['D6240', 1150], ['D2740', 1250]], guard: [['D9944', 450]] };
const mix = ['crown', 'implant', 'rct_crown', 'crown', 'fillings', 'bridge', 'srp', 'crown', 'implant', 'fillings', 'rct_crown', 'crown', 'guard', 'implant', 'bridge', 'srp',
  'crown', 'rct_crown', 'implant', 'crown', 'bridge', 'crown', 'rct_crown', 'implant', 'fillings', 'crown', 'implant', 'crown', 'fillings', 'guard', 'crown', 'rct_crown'];
const stages = [...Array(24).fill('Accepted'), ...Array(2).fill('Proposed'), ...Array(4).fill('Presented'), ...Array(2).fill('Sched')] as string[];
const tp: Row[] = [], tl: Row[] = [];
const pool = patients.filter((p) => p !== 'Elaine Lindqvist');
R.shuffle(pool);
const money2 = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
for (let k = 0; k < Math.min(mix.length, stages.length); k++) {
  const m = mix[k], stg = stages[k];
  const no = `TP-${2207 + k * 3}`;
  const p = pool[k];
  const pres = stg === 'Proposed' ? '' : TODAY.add(-R.randint(9, 260)).fmt('%m/%d/%y');
  tp.push({ 'Plan #': no, 'Patient': p, 'Dr': k % 3 ? 'Raman' : 'Bell', 'Stage': stg, 'Presented': pres });
  const tooth = String(R.choice([3, 14, 15, 18, 19, 30, 31, 2, 12, 13]));
  for (const [code, fee] of CODES[m])
    tl.push({ 'Plan #': no, 'Code': code, 'Th': m !== 'srp' ? tooth : ['UR', 'UL', 'LL', 'LR'][tl.filter((x) => x['Plan #'] === no).length], 'Fee': k % 2 ? `$${money2(fee)}` : String(fee) });
}
writeCsv('treatment_plans.csv', tp);
writeCsv('treatment_lines.csv', tl);

// ---------------- Carmen's preauth tracker ----------------
const ins = (p: string) => !!P[p].plan && !P[p].plan.toLowerCase().startsWith('self');
const pa: Row[] = [];
for (const t of tp) {
  if (t['Stage'] !== 'Accepted' || !ins(String(t['Patient']))) continue;
  const lines = tl.filter((x) => x['Plan #'] === t['Plan #']);
  if (!lines.some((x) => ['D2740', 'D6010', 'D6065', 'D6240', 'D3330', 'D2950'].includes(String(x['Code'])))) continue;
  const n = pa.length;
  if (n % 3 === 0) pa.push({ 'Plan': t['Plan #'], 'Pt': t['Patient'], 'Sent': TODAY.add(-[21, 17, 6, 9][n % 4]).fmt('%m/%d'), 'Status': ['pending', 'waiting', 'pending', 'Pending'][n % 4], 'Approved $': '', 'Answer': '', 'Ref #': '', 'Notes': ['called 12/2 - in review', '', 'portal says received', ''][n % 4] });
  else if (n % 3 === 1) pa.push({ 'Plan': t['Plan #'], 'Pt': t['Patient'], 'Sent': TODAY.add(-40).fmt('%m/%d'), 'Status': 'approved', 'Approved $': '$' + String(R.choice([400, 625, 712.5, 380])), 'Answer': TODAY.add(-12).fmt('%m/%d/%Y'), 'Ref #': `PD${R.randint(10000, 99999)}`, 'Notes': '' });
  else pa.push({ 'Plan': t['Plan #'], 'Pt': t['Patient'], 'Sent': '', 'Status': 'not sent', 'Approved $': '', 'Answer': '', 'Ref #': '', 'Notes': 'need narrative from Dr' });
}
writeCsv('preauth_tracker.csv', pa);

// ---------------- lab log binder ----------------
const seats = appts.filter((a) => a['Reason'] === 'Seat' && a['Status'] !== 'Broken');
const labs: Row[] = [];
seats.slice(0, 9).forEach((a, k) => {
  const ad = String(a['Appt Date']);
  const d = D.of(Number(ad.slice(6)), Number(ad.slice(0, 2)), Number(ad.slice(3, 5)));
  const lab = k % 3 ? 'Bayshore' : 'Precision Ceramics';
  const turn = lab === 'Bayshore' ? 10 : 14;
  let sent: D | null, back: string;
  if (k === 1) { sent = d.add(-(turn + 1)); back = ''; } // due the day before the seat: cutting it close
  else if (k === 2) { sent = d.add(-(turn + 4)); back = ''; } // late
  else { sent = d.add(-(turn + R.randint(3, 8))); back = d.add(-(turn + 3)).ms <= TODAY.ms ? 'yes' : ''; }
  if (sent.add(turn).ms <= TODAY.ms && k !== 2) back = 'yes';
  if (sent.ms > TODAY.ms) { sent = null; back = 'not sent'; }
  labs.push({ 'Pt': a['Patient'], 'Item': R.choice(['Crown', 'PFM crown', 'zirconia', 'e.max']), 'Tooth': String(R.choice([3, 14, 19, 30])), 'Shade': R.choice(['A2', 'A3', 'B1', 'A3.5']),
    'Lab': lab, 'Sent': sent ? sent.fmt('%m/%d') : '', 'Back?': back });
});
labs.push({ 'Pt': patients[22], 'Item': 'NG', 'Tooth': '', 'Shade': '', 'Lab': 'Bayshore', 'Sent': TODAY.add(-4).fmt('%m/%d'), 'Back?': '' });
writeCsv('lab_log.csv', labs);
console.log(rows.length, 'patients rows,', appts.length, 'appts,', tp.length, 'plans,', tl.length, 'lines,', pa.length, 'preauths,', labs.length, 'lab cases');
