import { byId, closestEl, esc } from '../../shared/dom.ts';
import { Billing } from './billing.ts';
import {
  KIND_NAMES, POLICY_NOTE, WHERE_TO_FILE, fmtDay, letter, localToday, money, money0, restatus, sampleReports, scanFiles,
  type Claim, type ClaimKind, type InputFile, type ReportKind, type Scan,
} from './engine/index.ts';

const COLORS: Record<ClaimKind, { bar: string; fg: string; bg: string }> = {
  lost: { bar: 'var(--blue)', fg: 'light-dark(#1d2bd8,#c3c8ff)', bg: 'light-dark(#e6e8ff,#20234d)' },
  damaged: { bar: '#e08a00', fg: 'light-dark(#7a4a00,#ffd9a0)', bg: 'light-dark(#fff1d6,#3a2a0c)' },
  refund: { bar: '#c0267a', fg: 'light-dark(#9a1a5f,#ffc4e3)', bg: 'light-dark(#fde3f1,#3a1129)' },
  carrier: { bar: '#0f8f8a', fg: 'light-dark(#0a615d,#a6efe9)', bg: 'light-dark(#d9f5f3,#0e2e2d)' },
  removal: { bar: '#6b4fd8', fg: 'light-dark(#4a33a8,#d6ccff)', bg: 'light-dark(#ece8ff,#241c4a)' },
  inbound: { bar: '#5a6b7d', fg: 'light-dark(#34404d,#d3dce6)', bg: 'light-dark(#e6ebf0,#222a33)' },
};
const ORDER: ClaimKind[] = ['lost', 'inbound', 'damaged', 'refund', 'carrier', 'removal'];

const REPORTS: { k: ReportKind; name: string; path: string; note?: string }[] = [
  { k: 'ledger', name: 'Inventory Ledger', path: 'Reports › Fulfillment › Inventory Ledger › Detailed view, last 18 months' },
  { k: 'reimbursements', name: 'Reimbursements', path: 'Reports › Fulfillment › Reimbursements' },
  { k: 'returns', name: 'Customer returns', path: 'Reports › Fulfillment › Customer returns' },
  { k: 'transactions', name: 'Transactions', path: 'Reports › Payments › Date range reports › Transaction', note: 'finds refunds never returned' },
  { k: 'removals', name: 'Removal orders', path: 'Reports › Fulfillment › Removal order detail', note: 'finds lost removals' },
  { k: 'inbound', name: 'Shipment contents', path: 'Shipments › open a shipment › Contents › Download', note: 'finds short shipments' },
];

interface Saved { label: string; scan: Scan }
const SCAN_KEY = 'claimback.scan';
const FILED_KEY = 'claimback.filed';

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage blocked */ }
}

const apiMeta = document.querySelector<HTMLMetaElement>('meta[name="claimback-api"]');
const billing = new Billing(apiMeta?.content ?? '');
const filed: Record<string, boolean> = load(FILED_KEY, {});
let today = localToday();
let scan: Scan | null = null;
let label = '';
let files = new Map<ReportKind, { name: string; rows: number }>();
let pending: InputFile[] = [];
let showAll = false;
let goneAll = false;

const $ = byId;
const cur = (): string => scan?.currency ?? 'USD';
const m = (n: number): string => money(n, cur());
const units = (n: number): string => `${n} unit${n === 1 ? '' : 's'}`;

function show(v: 'home' | 'files' | 'scan' | 'res'): void {
  document.querySelectorAll('.view').forEach((x) => x.classList.toggle('on', x.id === 'v-' + v));
  $('back').hidden = v === 'home';
  window.scrollTo(0, 0);
}

function tag(k: ClaimKind): string {
  const c = COLORS[k];
  return `<span class="tag" style="background:${c.bg};color:${c.fg}">${KIND_NAMES[k]}</span>`;
}

function renderHero(): void {
  const s = scanFiles(sampleReports(today), today).scan;
  const by = new Map<ClaimKind, Claim[]>();
  for (const c of s.open) by.set(c.kind, [...(by.get(c.kind) ?? []), c]);
  const top = ORDER.filter((k) => by.has(k)).map((k) => {
    const cs = by.get(k) ?? [];
    return { k, v: cs.reduce((a, c) => a + c.value, 0), u: cs.reduce((a, c) => a + c.units, 0), d: Math.min(...cs.map((c) => c.daysLeft)) };
  }).sort((a, b) => b.v - a.v);
  const shown = top.slice(0, 3);
  const rest = top.slice(3);
  const rows = shown.map((r) => `<div class="rl"><b>${KIND_NAMES[r.k]}</b><span>${units(r.u)} · next closes in ${r.d} days</span><em>${money(r.v)}</em></div>`);
  if (rest.length) rows.push(`<div class="rl"><b>${rest.length} more kinds of claim</b><span>${rest.map((r) => KIND_NAMES[r.k].toLowerCase()).join(', ')}</span><em>${money(rest.reduce((a, r) => a + r.v, 0))}</em></div>`);
  $('rlines').innerHTML = rows.join('');
  $('hero-total').textContent = money(s.totals.open);
  $('policy').textContent = POLICY_NOTE;
}

function renderReps(): void {
  $('reps').innerHTML = REPORTS.map((r) => {
    const f = files.get(r.k);
    return `<div class="rep${f ? ' got' : ''}"><span class="dot">✓</span><div><b>${r.name}${r.note ? `<span class="opt">${r.note}</span>` : ''}</b><div class="path">${f ? esc(f.name) + ' · ' + f.rows.toLocaleString() + ' rows' : r.path}</div></div></div>`;
  }).join('');
  ($('run') as HTMLButtonElement).disabled = files.size === 0;
}

async function addFiles(list: File[]): Promise<void> {
  const bad: string[] = [];
  for (const f of list) {
    let text = '';
    try { text = await f.text(); } catch { bad.push(f.name); continue; }
    const probe = scanFiles([{ name: f.name, text }], today).files[0];
    if (!probe?.kind) { bad.push(f.name); continue; }
    pending = pending.filter((p) => scanFiles([p], today).files[0]?.kind !== probe.kind);
    pending.push({ name: f.name, text });
    files.set(probe.kind, { name: f.name, rows: probe.rows + probe.skipped });
  }
  const err = $('err');
  err.hidden = bad.length === 0;
  err.textContent = bad.length ? `We couldn't read ${bad.join(', ')}. Add one of the reports above, downloaded as a text or CSV file.` : '';
  renderReps();
}

function run(input: InputFile[], name: string): void {
  label = name;
  showAll = false;
  goneAll = false;
  show('scan');
  const msgs = ['Matching every lost unit to a found or paid one', 'Checking shipments and removals', 'Checking refunds against returns', 'Writing your case letters'];
  const bar = $('scan-bar');
  bar.style.width = '0';
  scan = scanFiles(input, today).scan;
  save(SCAN_KEY, { label, scan } satisfies Saved);
  let i = 0;
  const step = (): void => {
    i++;
    bar.style.width = `${i * 25}%`;
    const msg = msgs[i - 1];
    if (msg) $('scan-t').textContent = msg;
    if (i < msgs.length) setTimeout(step, 420); else setTimeout(results, 450);
  };
  setTimeout(step, 100);
}

function row(c: Claim, past = false): string {
  const done = filed[c.id] === true;
  const when = past ? `closed ${fmtDay(c.closes, false)}` : done ? 'filed' : c.daysLeft === 0 ? 'last day' : c.daysLeft === 1 ? '1 day left' : `${c.daysLeft} days left`;
  const hint = c.orderId ? '#' + c.orderId.slice(-4) : c.shipmentId ? c.shipmentId : fmtDay(c.event, false);
  const urgent = !past && !done && c.daysLeft <= 14;
  return `<button class="claim${done && !past ? ' done' : ''}" data-id="${esc(c.id)}"${past ? ' disabled' : ''}><span class="t">${esc(c.name)}</span><span class="s">${tag(c.kind)}<span class="nw">${units(c.units)} · ${esc(hint)}</span></span><span class="a">${m(c.value)}<small class="${urgent ? 'urgent' : 'mute'}">${when}</small></span></button>`;
}

function renderList(): void {
  if (!scan) return;
  const o = scan.open;
  const n = showAll ? o.length : Math.min(6, o.length);
  $('list').innerHTML = o.slice(0, n).map((c) => row(c)).join('') + (n < o.length ? `<button class="btn line" id="more" style="margin-top:14px">Show all ${o.length} claims</button>` : '');
  $('upsell').hidden = billing.unlocked() || o.length < 2;
  $('manage-wrap').hidden = !(billing.unlocked() && billing.canManage());
}

function renderGone(): void {
  const el = document.getElementById('gone');
  if (!el || !scan) return;
  const g = scan.expired;
  const n = goneAll ? g.length : Math.min(5, g.length);
  el.innerHTML = g.slice(0, n).map((c) => row(c, true)).join('') + (n < g.length ? `<button class="btn line" id="gmore" style="margin-top:14px">Show all ${g.length} missed</button>` : '');
}

function results(): void {
  if (!scan) return;
  const { open, early, expired, totals } = scan;
  $('res-store').textContent = label ? `Amazon owes ${label}` : 'Amazon owes you';
  $('res-total').textContent = m(totals.open);
  const u = open.reduce((a, c) => a + c.units, 0);
  const soon = open.filter((c) => c.daysLeft <= 14).length;
  $('res-sub').innerHTML = open.length
    ? `${open.length} claim${open.length === 1 ? '' : 's'}, ${units(u)}.${soon ? ` <b class="urgent">${soon} close within 2 weeks.</b>` : ''}`
    : 'Nothing to claim right now. Scan again when new reports come in.';
  const byK = new Map<ClaimKind, number>();
  for (const c of open) byK.set(c.kind, (byK.get(c.kind) ?? 0) + c.value);
  const ks = ORDER.filter((k) => byK.has(k)).sort((a, b) => (byK.get(b) ?? 0) - (byK.get(a) ?? 0));
  $('split').innerHTML = ks.map((k) => `<i style="width:${((byK.get(k) ?? 0) / Math.max(totals.open, 0.01)) * 100}%;background:${COLORS[k].bar}"></i>`).join('');
  $('split').hidden = totals.open === 0;
  $('legend').innerHTML = ks.map((k) => `<span><i style="background:${COLORS[k].bar}"></i>${KIND_NAMES[k]} ${money0(byK.get(k) ?? 0, cur())}</span>`).join('');
  $('missed').innerHTML = expired.length ? `<div class="missed">Already too late: <b>${m(totals.expired)}</b> from ${expired.length} claim${expired.length === 1 ? '' : 's'} whose window closed before anyone filed.</div>` : '';
  $('cnt').textContent = open.length ? 'by deadline' : '';
  $('agency').textContent = money0(totals.open * 0.25, cur());
  $('early-wrap').innerHTML = early.length
    ? `<div class="early"><b>${m(totals.early)}</b> more opens soon: ${early.length} claim${early.length === 1 ? '' : 's'} Amazon still has time to fix on its own. The first opens ${fmtDay(early[0]?.opens ?? today, false)}. Scan again then.</div>`
    : '';
  $('exp-wrap').innerHTML = expired.length ? '<div class="sec"><h3>Missed windows</h3></div><div class="list" id="gone"></div>' : '';
  renderGone();
  renderList();
  show('res');
}

function toast(msg: string): void {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  window.setTimeout(() => t.classList.remove('on'), 1800);
}

function closeSheet(): void {
  $('sheet').classList.remove('on');
  document.body.style.overflow = '';
}

async function unlock(): Promise<boolean> {
  const err = $('pay-err');
  err.hidden = true;
  try {
    const r = await billing.unlock();
    if (r === 'done') { renderList(); toast('All letters unlocked'); return true; }
  } catch (e) {
    err.textContent = e instanceof Error ? e.message : 'Checkout is unavailable right now';
    err.hidden = false;
  }
  return false;
}

function openClaim(id: string): void {
  if (!scan) return;
  const c = scan.open.find((x) => x.id === id);
  if (!c) return;
  const locked = !billing.unlocked() && scan.open[0]?.id !== c.id;
  const done = filed[c.id] === true;
  const txt = letter(c, today);
  const facts: [string, string][] = [
    ['Worth', m(c.value) + (c.estimated ? ' (estimate)' : '')],
    ['Units', `${c.units} × ${m(c.unitValue)}`],
    [c.kind === 'refund' ? 'Refunded' : c.kind === 'removal' ? 'Requested' : c.kind === 'inbound' ? 'Received' : 'Happened', fmtDay(c.event)],
  ];
  if (c.fc) facts.push(['Warehouse', c.fc]);
  if (c.orderId) facts.push([c.kind === 'removal' ? 'Removal order' : 'Order', c.orderId]);
  if (c.shipmentId) facts.push(['Shipment', c.shipmentId]);
  $('panel').innerHTML = `<div class="grab"></div><div class="ph">${tag(c.kind)}<button class="x" id="close" aria-label="Close">×</button></div>
<h3 id="c-title" style="margin-top:10px;font-size:26px">${esc(c.name)}</h3>
<div class="clock"><div><b class="${c.daysLeft <= 14 ? 'urgent' : ''}">${c.daysLeft}</b></div><div class="small">${c.daysLeft === 1 ? "day" : "days"} left to claim<br><span class="mute">Window closes ${fmtDay(c.closes)}</span></div></div>
<dl class="kv">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
<h3 style="font-size:20px">Your case letter</h3>
<div class="letter${locked ? ' lock' : ''}"><div class="lt">${esc(txt)}</div>${locked ? `<div class="lk"><div><b>Your first letter is free</b><p class="small mute" style="margin:6px 0 12px">Unlock every letter for $29 a month.</p><button class="btn" id="unlock2" style="min-height:46px;font-size:16px">Unlock all letters</button></div></div>` : ''}</div>
${locked ? '' : `<div class="row2"><button class="btn" id="copy">Copy letter</button><button class="btn ${done ? 'ghost' : 'line'}" id="filed">${done ? 'Filed ✓' : 'Mark as filed'}</button></div>
<ol class="steps">${WHERE_TO_FILE[c.kind].map((s) => `<li>${s}</li>`).join('')}</ol>`}`;
  $('sheet').classList.add('on');
  document.body.style.overflow = 'hidden';
  $('close').onclick = closeSheet;
  if (locked) {
    $('unlock2').onclick = async () => { if (await unlock()) openClaim(id); };
  } else {
    $('copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(txt);
        toast('Letter copied');
      } catch {
        const node = document.querySelector('.letter .lt');
        const sel = getSelection();
        if (node && sel) { const r = document.createRange(); r.selectNodeContents(node); sel.removeAllRanges(); sel.addRange(r); }
        toast('Selected. Tap copy.');
      }
    };
    $('filed').onclick = () => {
      if (filed[c.id]) delete filed[c.id]; else filed[c.id] = true;
      save(FILED_KEY, filed);
      renderList();
      openClaim(id);
      if (filed[c.id]) toast('Marked as filed');
    };
  }
  $('close').focus();
}

function sample(): InputFile[] { return sampleReports(today); }

function wire(): void {
  $('go-files').onclick = () => { files = new Map(); pending = []; renderReps(); $('err').hidden = true; show('files'); };
  $('go-sample').onclick = () => run(sample(), 'this sample store');
  $('use-sample').onclick = () => run(sample(), 'this sample store');
  const home = (): void => { closeSheet(); show('home'); };
  $('home-btn').onclick = home;
  $('back').onclick = home;
  const input = $('file') as HTMLInputElement;
  input.onchange = () => { void addFiles([...(input.files ?? [])]); input.value = ''; };
  const dz = $('drop');
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); void addFiles([...(e.dataTransfer?.files ?? [])]); };
  $('run').onclick = () => run(pending, '');
  $('unlock').onclick = () => { void unlock(); };
  $('manage').onclick = () => { void billing.manage(); };
  $('list').onclick = (e) => {
    const t = e.target;
    if (t instanceof HTMLElement && t.id === 'more') { showAll = true; renderList(); return; }
    const b = closestEl(t, '.claim');
    if (b?.dataset.id) openClaim(b.dataset.id);
  };
  $('exp-wrap').onclick = (e) => { if (e.target instanceof HTMLElement && e.target.id === 'gmore') { goneAll = true; renderGone(); } };
  $('sheet').onclick = (e) => { if (e.target instanceof HTMLElement && e.target.id === 'sheet') closeSheet(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
}

async function start(): Promise<void> {
  today = localToday();
  renderHero();
  wire();
  const returning = new URLSearchParams(location.search).has('session_id');
  await billing.init();
  const saved = load<Saved | null>(SCAN_KEY, null);
  if (returning && saved?.scan) {
    label = saved.label;
    scan = restatus(saved.scan, today);
    results();
    if (billing.unlocked()) toast('All letters unlocked');
  }
}

void start();
