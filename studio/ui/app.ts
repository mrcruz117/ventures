const BACKSTAGE = /[?&#]studio\b/.test(location.search + location.hash);
// Studio app shell: renders any spec as a phone-first business app.
import { App, StudioError } from '../engine/runtime.ts';
import { MemoryStore } from '../engine/store.ts';
import { runImport } from '../engine/importer.ts';
import { runSetup } from '../engine/testkit.ts';
import type { ImportReport } from '../engine/importer.ts';
import type { RecordView, TransitionView, WidgetView, ScheduleView, AuditEntry, Notification, Vars } from '../engine/runtime.ts';
import type { Entity, Field, Option, SpecInput } from '../engine/types.ts';
import type { Snapshot } from '../engine/store.ts';

interface Trace { turns: number; rules: { id: string; rule: string; by: string }[]; tickets: number; tests: { name: string; ok: boolean }[] }
interface Boot { trace?: Trace; spec: SpecInput; files: Record<string, string>; today: string; version: number; logo: string; startUser?: string; noPersist?: boolean }
type ImportRow = ImportReport & { id: string; label: string; file: string; entity: string };
type ViewKind = 'home' | 'list' | 'rec' | 'more' | 'imports' | 'activity' | 'trace';
interface View { v: ViewKind; e?: string; id?: string; day?: string; asList?: boolean; where?: string | null; label?: string | null; filter?: string | null; q?: string }
interface Sheet {
  k: 'who' | 'inbox' | 'doc' | 'form' | 'nightly';
  doc?: string; id?: string; e?: string;
  mode?: 'new' | 'edit' | 'act'; t?: TransitionView; suggest?: number | null;
  values?: Record<string, unknown>; fixed?: Record<string, string> | null; error?: string;
  res?: { fired: number; notifications: number };
}
type FieldLike = Pick<Field, 'type'> & Partial<Pick<Field, 'options' | 'ref' | 'id' | 'required'>>;
type Tabs = { main: NavItem[]; rest: NavItem[]; dash?: { id: string; label: string } };
type NavItem = { id: string; label: string; group: string | null; canCreate: boolean };

declare global {
  interface Window { __STUDIO__: Boot; __studio: unknown }
}

const BOOT = window.__STUDIO__;
const KEY = 'studio:' + BOOT.spec.app!.name + ':v' + BOOT.version;
const SYS = { id: 'system', name: 'Import', role: '__system' };

// ---------- boot ----------
let app: App, importReports: ImportRow[] = [], nightly: { fired: number; notifications: number } | null = null;
function fresh() {
  app = new App(BOOT.spec, { store: new MemoryStore(), today: BOOT.today }).seed();
  importReports = app.spec.imports.map((im) => ({ ...runImport(app, SYS, im, BOOT.files[im.file] || ''), id: im.id, label: im.label, file: im.file, entity: im.entity }));
  app.audit = []; app.notifications = [];
  runSetup(app);
  nightly = app.runDaily();
}
function restore() {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return false;
    const s: { store: Snapshot; audit?: AuditEntry[]; notifications?: Notification[]; imports?: ImportRow[]; nightly?: typeof nightly } = JSON.parse(raw);
    app = new App(BOOT.spec, { store: new MemoryStore(s.store), today: BOOT.today });
    app.audit = s.audit || []; app.notifications = s.notifications || []; importReports = s.imports || []; nightly = s.nightly || null;
    return true;
  } catch { return false; }
}
let saveT: ReturnType<typeof setTimeout> | undefined;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ store: app.store.snapshot(), audit: app.audit.slice(-400), notifications: app.notifications.slice(-200), imports: importReports, nightly })); } catch {} }, 300); }
if (BOOT.noPersist || !restore()) fresh();

// ---------- helpers ----------
const $ = <E extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): E | null => r.querySelector<E>(s);
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fdate = (d: unknown, long?: boolean): string => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-'); const cy = BOOT.today.slice(0, 4); return `${MON[+m - 1]} ${+dd}${long || y !== cy ? ', ' + y : ''}`; };
const money = (v: number | null | undefined, cents = false): string => v == null ? '' : (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
const ftime = (t: unknown): string => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`; };
const short$ = (v: number | null | undefined): string => v == null ? '' : Math.abs(v) >= 10000 ? '$' + (v / 1000).toFixed(v >= 100000 ? 0 : 1) + 'k' : money(v);
const ini = (n: unknown): string => String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
const AV = ['#0d5c63', '#e07a2f', '#5b5ea6', '#c2185b', '#2e7d32', '#8d6e63', '#00838f', '#6d4c41'];
const avc = (s: unknown): string => AV[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
function fmt(ent: Entity | null, f: FieldLike | undefined, v: unknown, { cents = false } = {}): string {
  if (v == null || v === '') return '';
  switch (f?.type) {
    case 'money': return money(v as number, cents);
    case 'percent': return ((v as number) * 100).toFixed(1) + '%';
    case 'date': return fdate(v);
    case 'time': return ftime(v);
    case 'bool': return v ? 'Yes' : 'No';
    case 'number': return Number.isInteger(v) ? String(v) : String(Math.round((v as number) * 100) / 100);
    case 'enum': return f.options!.find((o) => o.id === v)?.label || String(v);
    case 'ref': { const re = app.entity(f.ref!); const r = app.store.get(f.ref!, v); return r ? app.title(re, r) : String(v); }
    default: return String(v);
  }
}
const stateOf = (ent: Entity, v: unknown) => ent.workflow?.stateMap[v as string];
const pill = (ent: Entity, v: unknown): string => { const s = stateOf(ent, v); return s ? `<span class="pill t-${s.tone || 'neutral'}">${esc(s.label)}</span>` : ''; };

// ---------- icons ----------
const P: Record<string, string> = {
  boat: '<path d="M3 15h18l-2.5 4.5h-13z"/><path d="M12 3v12M12 4l6 9h-6"/>', wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/>', repeat: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  dish: '<path d="M3 14h18"/><path d="M5 14a7 7 0 0 1 14 0"/><path d="M12 7V5M4 18h16"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', truck: '<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>', more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', check: '<path d="M5 12l5 5L20 7"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', chev: '<path d="M9 5l7 7-7 7"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', moon: '<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  tooth: '<path d="M7 3c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 7.5.4 2.6 1 6 2.6 6 1.8 0 1.6-5 4.4-5s2.6 5 4.4 5c1.6 0 2.2-3.4 2.6-6 .5-3 2-4.5 2-7.5C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  chair: '<path d="M7 4v9h10M5 13h14l-1 4H6zM8 17l-1 4M16 17l1 4"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
};
const ic = (k: string, cls = ''): string => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[k] || P.grid}</svg>`;

// ---------- state ----------
const S: { user: string; stack: View[]; sheet: Sheet | null; toast: { msg: string; tone: string } | null } = { user: BOOT.startUser || BOOT.spec.users![0].id, stack: [{ v: 'home' }], sheet: null, toast: null };
const top = () => S.stack[S.stack.length - 1];
function go(view: View, push = true): void { if (push) S.stack.push(view); else S.stack = [view]; render(); $('#main')!.scrollTop = 0; }
function back() { if (S.stack.length > 1) S.stack.pop(); render(); }
let toastT: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string, tone = ''): void { S.toast = { msg, tone }; clearTimeout(toastT); renderToast(); toastT = setTimeout(() => { S.toast = null; renderToast(); }, 2600); }
function renderToast() { const t = $('#toast')!; t.className = 'toast ' + (S.toast ? 'on ' + S.toast.tone : ''); t.textContent = S.toast?.msg || ''; }
function openSheet(s: Sheet): void { S.sheet = s; renderSheet(); }
function closeSheet() { S.sheet = null; renderSheet(); }
const me = () => app.user(S.user);
function tabsFor(): Tabs {
  const d = app.describeFor(S.user);
  const order = app.spec.app.tabs || ['event', 'dish', 'inventory_item', 'client', 'vendor', 'transfer'];
  const nav = d.nav.slice().sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99);
  return { main: nav.slice(0, 3), rest: nav.slice(3), dash: d.dashboards[0] };
}

// ---------- render ----------
function render() {
  const v = top(); const u = me(); const role = app.role(u);
  const inbox = app.inbox(u.id);
  $('#hdr')!.innerHTML = `<div class="brand"><span class="logo" aria-hidden="true">${BOOT.logo}</span><b>${esc(app.spec.app.name)}</b></div>
    <button class="bell" id="bellBtn" aria-label="Inbox">${ic('bell')}${inbox.length ? `<i>${inbox.length}</i>` : ''}</button>
    <button class="who" id="whoBtn" aria-label="Switch person"><span class="av" style="background:${avc(u.name)}">${ini(u.name)}</span><span>${esc(role.label)}</span></button>`;
  const T = tabsFor();
  const tabs = [{ id: 'home', label: 'Home', icon: 'home' }, ...T.main.map((n) => ({ id: n.id, label: n.label, icon: app.entity(n.id).icon || 'grid' })), { id: 'more', label: 'More', icon: 'more' }];
  const cur = S.stack[0].v === 'list' ? S.stack[0].e : S.stack[0].v;
  $('#tabs')!.innerHTML = tabs.map((t) => `<button data-tab="${t.id}" class="${cur === t.id ? 'on' : ''}">${ic(t.icon)}<span>${esc(t.label)}</span></button>`).join('');
  const m = $('#main')!;
  try {
    if (v.v === 'home') m.innerHTML = viewHome(T);
    else if (v.v === 'list') m.innerHTML = viewList(v);
    else if (v.v === 'rec') m.innerHTML = viewRecord(v);
    else if (v.v === 'more') m.innerHTML = viewMore(T);
    else if (v.v === 'imports') m.innerHTML = viewImports();
    else if (v.v === 'activity') m.innerHTML = viewActivity();
    else if (v.v === 'trace') m.innerHTML = viewTrace();
  } catch (e) {
    m.innerHTML = `<div class="empty"><b>Can't open this</b><p>${esc(e instanceof Error ? e.message : e)}</p><button class="btn" data-home>Go home</button></div>`;
  }
  renderSheet(); persist();
}

function greet() { const h = 9; return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
function viewHome(T: Tabs): string {
  const u = me();
  const db: { widgets: WidgetView[] } = T.dash ? app.dashboard(u.id, T.dash.id) : { widgets: [] };
  const nw = u.name.split(' '); const first = /\.$/.test(nw[0]) && nw.length > 1 ? `${nw[0]} ${nw[nw.length - 1]}` : nw[0];
  const metrics = db.widgets.filter((w) => w.type === 'metric');
  const rest = db.widgets.filter((w) => w.type !== 'metric');
  return `<section class="hero"><p class="date">${fdate(BOOT.today, true)}</p><h1>${greet()}, ${esc(first)}</h1>${u.subtitle ? `<p class="loc">${esc(u.subtitle)}</p>` : u.location && app.spec.entityMap.location ? `<p class="loc">${esc(fmt(null, { type: 'ref', ref: 'location' }, u.location))}</p>` : `<p class="loc">${esc(app.role(u).label)}</p>`}</section>
    ${metrics.length ? `<div class="metrics n${Math.min(metrics.length, 3)}">${metrics.map(wMetric).join('')}</div>` : ''}
    ${rest.map((w) => w.type === 'bar' ? wBar(w) : w.type === 'schedule' ? wSchedule(w) : wQueue(w)).join('')}`;
}
function wMetric(w: WidgetView): string {
  const v = w.format === 'money' ? short$(w.value as number) : w.format === 'pct' ? ((w.value as number) * 100).toFixed(1) + '%' : w.value;
  return `<button class="metric ${w.tone === 'alert' ? 'alert' : ''}" data-open-list="${esc(w.entity)}" data-where-w="${esc(w.id)}"><b>${esc(v)}</b><span>${esc(w.label)}</span><small>${w.count} ${w.count === 1 ? 'item' : 'items'}</small></button>`;
}
function wQueue(w: WidgetView): string {
  const ent = app.entity(w.entity!);
  if (w.hidden) return '';
  const wRows = w.rows || [], wTotal = w.total || 0;
  return `<section class="card"><header><h2>${esc(w.label)}</h2><span class="count ${w.total ? '' : 'zero'}">${w.total}</span></header>
    ${wRows.length ? wRows.map((r) => {
      const cols = (w.columns || []).filter((c) => c !== 'status').map((c) => fmt(ent, ent.fieldMap[c], r[c])).filter(Boolean).join(' · ');
      const acts = (r._actions || []).map((a) => `<button class="mini ${a.allowed ? '' : 'locked'}" data-act="${esc(a.id)}" data-e="${ent.id}" data-id="${esc(r.id)}">${a.allowed ? '' : ic('lock')}${esc(a.label)}</button>`).join('');
      return `<div class="row" data-rec="${ent.id}" data-id="${esc(r.id)}" role="button" tabindex="0"><span class="av sm" style="background:${avc(r._title)}">${ini(r._title)}</span><div class="rt"><b>${esc(r._title)}</b><small>${esc(cols)}</small>${r._alerts?.length ? `<em class="al t-${r._alerts[0].tone}">${esc(r._alerts[0].message)}</em>` : ''}</div>${acts || (ent.workflow && r.status ? pill(ent, r.status) : '')}</div>`;
    }).join('') : `<p class="none">${ic('check')}All clear</p>`}
    ${wTotal > wRows.length ? `<button class="more-link" data-open-list="${ent.id}">See all ${w.total}</button>` : ''}</section>`;
}
function wBar(w: WidgetView): string {
  if (w.hidden || !w.groups) return '';
  const vals = w.groups.map((g) => (g.value as number) || 0); const max = Math.max(...vals, w.target || 0) || 1;
  const f = (v: number) => w.format === 'money' ? short$(v) : w.format === 'pct' ? (v * 100).toFixed(1) + '%' : (Math.round(v * 10) / 10);
  return `<section class="card"><header><h2>${esc(w.label)}</h2></header><div class="bars">${w.groups.map((g) => {
    const val = (g.value as number) || 0;
    const over = w.target != null && val > w.target;
    return `<div class="bar ${over ? 'over' : ''}"><span class="bl">${esc(g.key)}</span><span class="bt"><i style="width:${Math.max(2, val / max * 100)}%"></i>${w.target != null ? `<s style="left:${w.target / max * 100}%"></s>` : ''}</span><b>${esc(f(val))}</b></div>`;
  }).join('')}</div>${w.target != null ? `<p class="legend"><s></s>${w.format === 'pct' ? (w.target * 100).toFixed(0) + '% flag line' : 'Target'}</p>` : ''}</section>`;
}

function viewList(v: View): string {
  const ent = app.entity(v.e!); const sch = app.schemaFor(S.user, ent.id);
  if (ent.schedule && !v.asList && !v.where && !v.q) return viewSchedule(v, ent);
  const filters = sch.list.filters;
  const where = v.where || filters.find((f) => f.id === v.filter)?.where;
  const rows = app.list(S.user, ent.id, { where, search: v.q || '' });
  const cols = sch.list.columns;
  const titleCols = new Set([ent.title, 'name', 'client', ent.workflow?.field]);
  const moneyCol = cols.find((c) => ['money', 'percent'].includes(ent.fieldMap[c]?.type));
  const detail = cols.filter((c) => !titleCols.has(c) && c !== moneyCol);
  return `<section class="lh"><h1>${esc(ent.plural)}</h1><p>${rows.length} ${rows.length === 1 ? ent.label.toLowerCase() : ent.plural.toLowerCase()}${v.label ? ' · ' + esc(v.label) : ''}</p></section>
    <div class="tools"><label class="search">${ic('search')}<input id="q" type="search" placeholder="Search ${esc(ent.plural.toLowerCase())}" value="${esc(v.q || '')}" autocomplete="off"></label></div>
    ${filters.length ? `<div class="chips" role="tablist"><button class="${!v.filter && !v.where ? 'on' : ''}" data-filter="">All</button>${filters.map((f) => `<button class="${v.filter === f.id ? 'on' : ''}" data-filter="${f.id}">${esc(f.label)}</button>`).join('')}</div>` : ''}
    <div class="list">${rows.length ? rows.map((r) => {
      const sub = r._subtitle || detail.map((c) => fmt(ent, ent.fieldMap[c], r[c])).filter(Boolean).join(' · ');
      const right = moneyCol && r[moneyCol] != null ? `<b class="num ${ent.fieldMap[moneyCol].type === 'percent' && (r[moneyCol] as number) > (ent.fieldMap[moneyCol].flag_above ?? (app.spec.settings.food_cost_flag as number | undefined) ?? 9) ? 'bad' : ''}">${esc(fmt(ent, ent.fieldMap[moneyCol], r[moneyCol]))}</b>` : '';
      const al = r._alerts?.find((a) => a.tone === 'bad') || r._alerts?.[0];
      return `<div class="row" data-rec="${ent.id}" data-id="${esc(r.id)}" role="button" tabindex="0"><div class="rt"><b>${esc(r._title)}</b><small>${esc(sub)}</small>${al ? `<em class="al t-${al.tone}">${esc(al.message)}</em>` : ''}</div><div class="rr">${right}${ent.workflow ? pill(ent, r[ent.workflow.field]) : ''}</div></div>`;
    }).join('') : `<div class="empty"><b>Nothing here</b><p>${v.q ? 'No matches for “' + esc(v.q) + '”.' : 'Nothing matches this filter.'}</p></div>`}</div>
    ${sch.canCreate ? `<button class="fab" data-new="${ent.id}" aria-label="New ${esc(ent.label)}">${ic('plus')}</button>` : ''}`;
}

// ---------- schedule (day grid by lane) ----------
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const addDays = (d: string, n: number): string => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = (d: string): string => DOW[new Date(d + 'T12:00:00Z').getUTCDay()];
const mins = (t: unknown): number => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
function schedGrid(sc: ScheduleView, { compact = false } = {}): string {
  if (!sc.lanes.length) return `<p class="none">${ic('check')}Nothing booked</p>`;
  let from = mins(sc.from), to = mins(sc.to);
  if (compact && sc.items.length) { from = Math.min(...sc.items.map((i) => mins(i.start))); to = Math.max(...sc.items.map((i) => mins(i.end || i.start) )); from = Math.floor(from / 60) * 60; to = Math.ceil(to / 60) * 60; }
  const PX = 1.25; const H = (to - from) * PX;
  const hours: number[] = []; for (let m = from; m <= to; m += 60) hours.push(m);
  const now = sc.date === BOOT.today && app.spec.app.demo_now ? mins(app.spec.app.demo_now) : null;
  const lanes = sc.lanes.map((l) => {
    const its = sc.items.filter((i) => i.lane === l.id).map((i) => {
      const top = (mins(i.start) - from) * PX, h = Math.max(18, (mins(i.end || i.start) - mins(i.start)) * PX - 2);
      const st = i.state?.id || ''; const col = i.kind?.color || 'var(--brand)';
      const bad = i.alerts?.find((a) => a.tone === 'bad'); const warn = i.alerts?.find((a) => a.tone === 'warn');
      const nm = String(i.title).split(' '); const short = nm.length > 1 ? `${nm[0]} ${nm[nm.length - 1][0]}.` : i.title;
      return `<div class="blk s-${st} ${h < 34 ? 'tiny' : ''}" style="top:${top}px;height:${h}px;--k:${col}" data-rec="${sc.entity}" data-id="${esc(i.id)}" role="button" tabindex="0" aria-label="${esc(i.title)} ${esc(i.start)}">
        ${bad || warn ? `<i class="flag ${bad ? 'bad' : 'warn'}"></i>` : ''}<small>${esc(ftime(i.start))}</small><b>${esc(short)}</b>${h >= 50 ? `<span>${esc(i.kind?.label || '')}</span>` : ''}</div>`;
    }).join('');
    return `<div class="lane" ${sc.canCreate && !compact ? `data-slot="${esc(l.id)}" data-from="${from}" data-px="${PX}"` : ''} style="height:${H}px">${hours.map((m) => `<s style="top:${(m - from) * PX}px"></s>`).join('')}${its}</div>`;
  }).join('');
  return `<div class="sched" style="--n:${sc.lanes.length}"><div class="lh2"><span></span>${sc.lanes.map((l) => `<b>${esc(l.title)}</b>`).join('')}</div>
    <div class="sg"><div class="gut" style="height:${H}px">${hours.map((m) => `<span style="top:${(m - from) * PX}px">${m / 60 > 12 ? m / 60 - 12 : m / 60}${m < 720 ? 'a' : 'p'}</span>`).join('')}</div>${lanes}
    ${now != null && now >= from && now <= to ? `<div class="now" style="top:${(now - from) * PX}px"></div>` : ''}</div></div>`;
}
function wSchedule(w: WidgetView): string {
  if (w.hidden || !w.schedule) return '';
  const sc = w.schedule; const left = sc.items.filter((i) => !['completed', 'cancelled', 'no_show'].includes(i.state?.id ?? '')).length;
  return `<section class="card sc"><header><h2>${esc(w.label)}</h2><span class="count">${left} to go</span></header>${schedGrid(sc, { compact: true })}
    <button class="more-link" data-open-list="${esc(sc.entity)}">Open full schedule</button></section>`;
}
function viewSchedule(v: View, ent: Entity): string {
  const day = v.day || BOOT.today;
  const sc = app.schedule(S.user, ent.id, day);
  const n = sc.items.filter((i) => !['cancelled'].includes(i.state?.id ?? '')).length;
  return `<section class="lh"><h1>${esc(ent.plural)}</h1><p>${n} ${n === 1 ? 'visit' : 'visits'} · ${sc.lanes.length} chairs${sc.canCreate ? ' · tap an empty slot to book' : ''}</p></section>
    <div class="daynav"><button data-day="${addDays(day, -1)}" aria-label="Previous day">${ic('back')}</button><b>${dow(day)}, ${fdate(day, true)}</b><button data-day="${addDays(day, 1)}" aria-label="Next day">${ic('chev')}</button>
      ${day !== BOOT.today ? `<button class="today" data-day="${BOOT.today}">Today</button>` : ''}</div>
    <div class="chips"><button class="on">Day</button><button data-aslist>List</button></div>
    ${sc.items.length ? schedGrid(sc) : `<div class="empty"><b>Nothing booked</b><p>${['Sat', 'Sun'].includes(dow(day)) ? 'Office closed.' : 'Open day.'}</p></div>`}
    ${sc.canCreate ? `<button class="fab" data-new="${ent.id}" aria-label="New ${esc(ent.label)}">${ic('plus')}</button>` : ''}`;
}

function viewRecord(v: View): string {
  const ent = app.entity(v.e!); const pg = app.page(S.user, ent.id, v.id!); const r = pg.record;
  const sch = app.schemaFor(S.user, ent.id);
  const wf = ent.workflow;
  let metro = '';
  if (wf) {
    const cur = r[wf.field] as string; const curS = wf.stateMap[cur];
    const main = wf.states.filter((s) => (s.tone !== 'bad' && !s.minor) || s.id === cur);
    const idx = main.findIndex((s) => s.id === cur);
    metro = `<div class="metro ${curS?.tone === 'bad' ? 'dead' : ''}">${main.map((s, i) => `<div class="st ${i < idx ? 'done' : i === idx ? 'cur' : ''}"><i></i><span>${esc(s.short || s.label)}</span></div>`).join('')}</div>`;
  }
  const trs = pg.transitions.slice().sort((a, b) => Number(a.tone === 'danger') - Number(b.tone === 'danger'));
  const allowed = trs.filter((t) => t.allowed); const blocked = trs.filter((t) => !t.allowed);
  const sections: Record<string, typeof sch.fields> = {};
  for (const f of sch.fields) { if (f.id === wf?.field) continue; const sec = f.section || 'Details'; (sections[sec] ||= []).push(f); }
  const secHtml = Object.entries(sections).map(([name, fs]) => {
    const rows = fs.map((f) => { const val = fmt(ent, ent.fieldMap[f.id], r[f.id], { cents: true }); if (val === '' && (f.computed || ent.hide_blank)) return ''; if (ent.hide_blank && f.type === 'bool' && !r[f.id]) return ''; return `<div class="kv ${f.computed ? 'calc' : ''}"><span>${esc(f.label)}</span><b ${f.type === 'ref' && r[f.id] ? `data-rec="${f.ref}" data-id="${esc(r[f.id])}" class="link"` : ''}>${val === '' ? '<i class="blank">—</i>' : esc(val)}</b></div>`; }).join('');
    return rows ? `<section class="card"><header><h2>${esc(name)}</h2></header>${rows}</section>` : '';
  }).join('');
  const relHtml = (c: (typeof pg.related)[number]): string => { const ce = app.entity(c.entity); if (!c.rows.length && !c.canCreate) return ''; return `<section class="card"><header><h2>${esc(c.label)}</h2><span class="count ${c.rows.length ? '' : 'zero'}">${c.rows.length}</span></header>
      ${c.layout === 'line' ? c.rows.map((k) => { const mc = c.columns.find((x) => ['money'].includes(ce.fieldMap[x]?.type)); const sub = c.columns.slice(1).filter((x) => x !== mc).map((x) => fmt(ce, ce.fieldMap[x], k[x])).filter(Boolean).join(' · ');
        return `<div class="row"><div class="rt"><b>${esc(fmt(ce, ce.fieldMap[c.columns[0]], k[c.columns[0]]) || k._title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div><div class="rr">${mc && k[mc] != null ? `<b class="num">${esc(fmt(ce, ce.fieldMap[mc], k[mc], { cents: true }))}</b>` : ''}${ce.workflow ? pill(ce, k[ce.workflow.field]) : ''}</div></div>`; }).join('') || '<p class="none">None yet</p>' : c.rows.map((k) => `<div class="row" ${ce.hidden ? '' : `data-rec="${ce.id}" data-id="${esc(k.id)}" role="button" tabindex="0"`}><div class="rt"><b>${esc(ce.hidden ? c.columns.slice(0, 2).map((x) => fmt(ce, ce.fieldMap[x], k[x])).filter(Boolean).join(' × ') || k._title : k._title)}</b><small>${esc(c.columns.slice(ce.hidden ? 2 : 0).map((x) => fmt(ce, ce.fieldMap[x], k[x])).filter(Boolean).join(' · '))}</small></div>${ce.workflow ? pill(ce, k[ce.workflow.field]) : ''}</div>`).join('') || '<p class="none">None yet</p>'}
      ${c.canCreate && c.via ? `<button class="more-link" data-new="${ce.id}" data-via="${c.via}" data-pid="${esc(r.id)}">${ic('plus')} Add ${esc(ce.label.toLowerCase())}</button>` : ''}</section>`; };
  const relFirst = pg.related.filter((c) => c.first).map(relHtml).join('');
  const rel = pg.related.filter((c) => !c.first).map(relHtml).join('');
  const hist = pg.history.slice(0, 6);
  return `<section class="rh"><button class="bk" data-back aria-label="Back">${ic('back')}</button>
      <div class="rht"><p>${esc(ent.label)} · ${esc(r.id)}</p><h1>${esc(r._title)}</h1>${r._subtitle ? `<p class="sub">${esc(r._subtitle)}</p>` : ''}</div>
      ${pg.canUpdate ? `<button class="bk" data-edit aria-label="Edit">${ic('edit')}</button>` : ''}</section>
    ${metro}
    ${r._alerts.length ? `<div class="alerts">${r._alerts.map((a) => `<div class="alert t-${a.tone}">${esc(a.message)}</div>`).join('')}</div>` : ''}
    ${trs.length ? `<div class="acts">${allowed.map((t, i) => `<button class="btn ${i === 0 && t.tone !== 'danger' ? 'pri' : ''} ${t.tone === 'danger' ? 'danger' : ''}" data-act="${esc(t.id)}" data-e="${ent.id}" data-id="${esc(r.id)}">${esc(t.label)}</button>`).join('')}
      ${blocked.map((t) => `<button class="btn locked" data-act="${esc(t.id)}" data-e="${ent.id}" data-id="${esc(r.id)}">${ic('lock')}<span>${esc(t.label)}<small>${esc(t.reasons[0]?.message || '')}</small></span></button>`).join('')}</div>` : ''}
    ${pg.documents.length ? `<div class="docs">${pg.documents.map((d) => `<button data-doc="${esc(d.id)}" data-id="${esc(r.id)}">${ic('doc')}<span>${esc(d.label)}</span></button>`).join('')}</div>` : ''}
    ${relFirst}${secHtml}${rel}
    ${hist.length ? `<section class="card"><header><h2>Activity</h2></header>${hist.map((h) => `<div class="hist"><span class="av xs" style="background:${avc(h.user_name)}">${ini(h.user_name)}</span><div><b>${esc(h.user_name)}</b> ${esc(histText(ent, h))}<small>${esc(h.at.slice(11, 16))}</small></div></div>`).join('')}</section>` : ''}`;
}
function histText(ent: Entity, h: AuditEntry): string {
  if (h.op === 'transition' || h.op === 'action') return h.label ? String(h.label).toLowerCase() : String(h.transition);
  if (h.op === 'create') return 'created it';
  const ks = Object.keys(h.changes || {}).filter((k) => ent.fieldMap[k]);
  return ks.length ? 'changed ' + ks.map((k) => ent.fieldMap[k].label.toLowerCase()).join(', ') : 'updated it';
}

function viewMore(T: Tabs): string {
  const u = me();
  return `<section class="lh"><h1>More</h1></section>
    <div class="list">${T.rest.map((n) => `<div class="row" data-open-list="${n.id}" role="button" tabindex="0"><span class="ib">${ic(app.entity(n.id).icon || 'grid')}</span><div class="rt"><b>${esc(n.label)}</b></div>${ic('chev', 'chev')}</div>`).join('')}
      ${(app.spec.app.admin_roles || ['owner', 'gm']).includes(u.role) ? `<div class="row" data-view="imports" role="button" tabindex="0"><span class="ib">${ic('upload')}</span><div class="rt"><b>Your spreadsheets</b><small>${importReports.reduce((a, r) => a + r.created + r.updated, 0)} rows brought in · ${importReports.reduce((a, r) => a + r.duplicates, 0)} duplicates merged</small></div>${ic('chev', 'chev')}</div>` : ''}
      ${BOOT.trace && BACKSTAGE ? `<div class="row" data-view="trace" role="button" tabindex="0"><span class="ib">${ic('check')}</span><div class="rt"><b>How this was built</b><small>${BOOT.trace.rules.length} rules from your intake · ${BOOT.trace.tests.filter((t) => t.ok).length} tests passing</small></div>${ic('chev', 'chev')}</div>` : ''}
      <div class="row" data-view="activity" role="button" tabindex="0"><span class="ib">${ic('history')}</span><div class="rt"><b>Activity</b><small>Who did what</small></div>${ic('chev', 'chev')}</div>
      ${u.role === 'owner' && BACKSTAGE ? `<div class="row" data-nightly role="button" tabindex="0"><span class="ib">${ic('calendar')}</span><div class="rt"><b>Run tonight's checks now</b><small>${esc(app.spec.app.nightly_label || 'Locks headcounts, expires quotes, sends reminders')}</small></div>${ic('chev', 'chev')}</div>` : ''}
      <div class="row" data-reset role="button" tabindex="0"><span class="ib">${ic('x')}</span><div class="rt"><b>Reset sample data</b><small>Start over from the imported spreadsheets</small></div></div>
    </div>
    <p class="foot">Built by Studio for ${esc(app.spec.app.client || app.spec.app.name)} · sample data</p>`;
}
function viewImports(): string {
  return `<section class="rh"><button class="bk" data-back aria-label="Back">${ic('back')}</button><div class="rht"><p>Data</p><h1>Your spreadsheets</h1></div></section>
    <p class="lead">What we brought in from the files you sent, and what we had to fix.</p>
    ${importReports.map((r) => { const fixes = r.issues.filter((i) => i.level === 'fix'); const errs = r.issues.filter((i) => i.level !== 'fix');
      return `<section class="card"><header><h2>${esc(r.file)}</h2><span class="count">${r.created + r.updated}</span></header>
        <div class="kv"><span>Became</span><b>${esc(app.entity(r.entity).plural)}</b></div>
        <div class="kv"><span>Rows</span><b>${r.total} read · ${r.created} new${r.updated ? ' · ' + r.updated + ' merged' : ''}${r.skipped ? ' · ' + r.skipped + ' skipped' : ''}</b></div>
        ${fixes.length || errs.length ? `<details><summary>${fixes.length + errs.length} ${fixes.length + errs.length === 1 ? 'thing' : 'things'} to look at</summary>${[...errs, ...fixes].slice(0, 30).map((i) => `<p class="iss"><b>Row ${i.line}</b> ${esc(i.message)}</p>`).join('')}</details>` : '<p class="none">' + ic('check') + 'Clean</p>'}
      </section>`; }).join('')}
    <section class="card"><header><h2>Bring in another file</h2></header><label class="upl">${ic('upload')}<span>Choose a CSV</span><input type="file" id="csvIn" accept=".csv,text/csv"></label>
      <select id="impSel">${app.spec.imports.map((i) => `<option value="${i.id}">${esc(i.label)}</option>`).join('')}</select></section>`;
}
function viewTrace(): string {
  const t = BOOT.trace!; const tested = (id: string) => t.tests.filter((x) => new RegExp('\\b' + id + '\\b').test(x.name));
  const steps = [['Intake', t.turns + ' turns'], ['Rules', t.rules.length + ' found'], ['Tickets', t.tickets + ' built'], ['Tests', t.tests.filter((x) => x.ok).length + '/' + t.tests.length + ' pass']];
  return `<section class="rh"><button class="bk" data-back aria-label="Back">${ic('back')}</button><div class="rht"><p>Studio</p><h1>How this was built</h1></div></section>
    <div class="metro trace">${steps.map(([a, b]) => `<div class="st done"><i></i><span>${a}<br><b>${b}</b></span></div>`).join('')}</div>
    <p class="lead">Every rule you told us, and the automated test that proves the system follows it.</p>
    <section class="card">${t.rules.map((r) => { const ts = tested(r.id); const ok = ts.length && ts.every((x) => x.ok);
      return `<div class="trow"><span class="tid ${ok ? 'ok' : ''}">${esc(r.id)}</span><div><b>${esc(r.rule)}</b><small>${esc(r.by)} · ${ts.length ? (ok ? ts.length + ' test' + (ts.length > 1 ? 's' : '') + ' passing' : 'test failing') : 'covered by screens, no test yet'}</small></div></div>`; }).join('')}</section>`;
}
function viewActivity(): string {
  const a = app.audit.slice().reverse().slice(0, 60);
  return `<section class="rh"><button class="bk" data-back aria-label="Back">${ic('back')}</button><div class="rht"><p>Log</p><h1>Activity</h1></div></section>
    <section class="card">${a.length ? a.map((h) => { const ent = app.entity(h.entity); const row = app.store.get(h.entity, h.id); return `<div class="hist" ${row ? `data-rec="${h.entity}" data-id="${esc(h.id)}" role="button"` : ''}><span class="av xs" style="background:${avc(h.user_name)}">${ini(h.user_name)}</span><div><b>${esc(h.user_name)}</b> ${esc(histText(ent, h))} · ${esc(row ? app.title(ent, row) : h.id)}<small>${esc(h.at.slice(11, 16))}</small></div></div>`; }).join('') : '<p class="none">Nothing yet today</p>'}</section>`;
}

// ---------- sheets ----------
function renderSheet(): void {
  const el = $('#sheet')!; const s = S.sheet;
  if (!s) { el.className = 'sheet'; el.innerHTML = ''; return; }
  el.className = 'sheet on';
  let body = '';
  if (s.k === 'who') {
    body = `<h2>Switch person</h2><p class="lead">Everyone sees a different app. Same data.</p><div class="list">${app.spec.users.map((u) => `<div class="row ${u.id === S.user ? 'sel' : ''}" data-user="${u.id}" role="button" tabindex="0"><span class="av" style="background:${avc(u.name)}">${ini(u.name)}</span><div class="rt"><b>${esc(u.name)}</b><small>${esc(app.role(u).label)}${u.subtitle ? ' · ' + esc(u.subtitle) : u.location && app.spec.entityMap.location ? ' · ' + esc(fmt(null, { type: 'ref', ref: 'location' }, u.location)) : ''}</small></div>${u.id === S.user ? ic('check', 'chev') : ''}</div>`).join('')}</div>`;
  } else if (s.k === 'inbox') {
    const items = app.inbox(S.user);
    body = `<h2>Inbox</h2>${items.length ? `<div class="list">${items.map((n) => `<div class="row" data-note="${n.id}" role="button" tabindex="0"><span class="dot t-${n.tone}"></span><div class="rt"><b>${esc(n.message)}</b><small>${esc(n.title)}</small></div></div>`).join('')}</div>` : '<p class="none">' + ic('check') + 'Nothing waiting for you</p>'}`;
  } else if (s.k === 'doc') {
    let d: { label: string; html: string }; try { d = app.document(S.user, s.doc!, s.id!); } catch (e) { d = { label: 'Document', html: `<p>${esc(e instanceof Error ? e.message : e)}</p>` }; }
    body = `<h2>${esc(d.label)}</h2><div class="paper">${d.html}</div><button class="btn pri wide" data-copydoc>Copy text</button>`;
  } else if (s.k === 'form') body = formHtml(s);
  else if (s.k === 'nightly') {
    const res = s.res!;
    body = `<h2>Tonight's checks</h2><p class="lead">${res.fired} automatic ${res.fired === 1 ? 'action' : 'actions'} ran · ${res.notifications} ${res.notifications === 1 ? 'message' : 'messages'} sent.</p><button class="btn pri wide" data-close>Done</button>`;
  }
  el.innerHTML = `<div class="scrim" data-close></div><div class="panel" role="dialog" aria-modal="true"><div class="grip"></div><button class="x" data-close aria-label="Close">${ic('x')}</button>${body}</div>`;
}
function inputFor(f: FieldLike & { id: string }, val: unknown, ent: Entity): string {
  const id = 'f_' + f.id; const v = val ?? '';
  const req = f.required === true ? 'required' : '';
  if (f.type === 'enum') {
    const options: Option[] = f.options || [];
    if (options.length <= 3) return `<div class="seg" data-seg="${f.id}">${options.map((o) => `<button type="button" class="${v === o.id ? 'on' : ''}" data-val="${esc(o.id)}">${esc(o.label)}</button>`).join('')}<input type="hidden" id="${id}" name="${f.id}" value="${esc(v)}"></div>`;
    return `<select id="${id}" name="${f.id}" ${req}><option value="">Choose…</option>${options.map((o) => `<option value="${esc(o.id)}" ${v === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  }
  if (f.type === 'ref') {
    let opts: [string, string][] = []; try { opts = app.rows(S.user, f.ref!).map((r): [string, string] => [r.id, app.title(app.entity(f.ref!), r)]); } catch {}
    opts.sort((a, b) => a[1].localeCompare(b[1]));
    return `<select id="${id}" name="${f.id}" ${req}><option value="">Choose…</option>${opts.map(([i, t]) => `<option value="${esc(i)}" ${v === i ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  }
  if (f.type === 'longtext') return `<textarea id="${id}" name="${f.id}" rows="3">${esc(v)}</textarea>`;
  if (f.type === 'bool') return `<label class="tog"><input type="checkbox" id="${id}" name="${f.id}" ${v ? 'checked' : ''}><span></span></label>`;
  const t = ({ money: 'number', number: 'number', integer: 'number', percent: 'number', date: 'date', time: 'time', email: 'email', phone: 'tel' } as Record<string, string>)[f.type] || 'text';
  const step = f.type === 'money' ? '0.01' : f.type === 'integer' ? '1' : 'any';
  return `<input id="${id}" name="${f.id}" type="${t}" ${t === 'number' ? `step="${step}" inputmode="decimal"` : ''} value="${esc(v)}" ${req}>`;
}
function formHtml(s: Sheet): string {
  const ent = app.entity(s.e!);
  if (s.mode === 'act') {
    const t = s.t!;
    return `<h2>${esc(t.label)}</h2><form id="form">${t.inputs.map((i) => `<label class="fl"><span>${esc(i.label)}</span>${inputFor({ ...i, type: i.type || 'text', id: i.id }, s.values?.[i.id] ?? (i.type === 'money' && s.suggest != null ? s.suggest : ''), ent)}</label>`).join('')}
      ${s.error ? `<div class="alert t-bad">${esc(s.error)}</div>` : ''}<button class="btn pri wide" type="submit">${esc(t.label)}</button></form>`;
  }
  const sch = app.schemaFor(S.user, ent.id);
  const editable = s.mode === 'new' ? sch.createFields : sch.fields.filter((f) => !f.computed && f.id !== ent.workflow?.field && !app.readonlyFields(me(), ent, app.store.get(ent.id, s.id)).has(f.id)).map((f) => f.id);
  const cur: Record<string, unknown> | null = s.mode === 'edit' ? app.store.get(ent.id, s.id) : (s.values || {});
  const groups: Record<string, Field[]> = {};
  for (const fid of editable) { const f = ent.fieldMap[fid]; if (s.fixed && fid in s.fixed) continue; (groups[f.section || 'Details'] ||= []).push(f); }
  return `<h2>${s.mode === 'new' ? 'New ' + esc(ent.label.toLowerCase()) : 'Edit ' + esc(ent.label.toLowerCase())}</h2><form id="form">
    ${Object.entries(groups).map(([g, fs]) => `<fieldset><legend>${esc(g)}</legend>${fs.map((f) => `<label class="fl"><span>${esc(f.label)}${f.required === true ? ' *' : ''}</span>${inputFor(f, (s.values && s.values[f.id] !== undefined) ? s.values[f.id] : cur?.[f.id], ent)}${f.help ? `<small>${esc(f.help)}</small>` : ''}</label>`).join('')}</fieldset>`).join('')}
    ${s.error ? `<div class="alert t-bad">${esc(s.error)}</div>` : ''}<button class="btn pri wide" type="submit">${s.mode === 'new' ? 'Create' : 'Save'}</button></form>`;
}
function readForm(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const el of $('#form')!.querySelectorAll<HTMLInputElement>('[name]')) {
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else out[el.name] = el.value === '' ? null : el.value;
  }
  return out;
}

// ---------- actions ----------
function doAct(eid: string, id: string, tid: string): void {
  const ent = app.entity(eid); const row = app.store.get(eid, id)!;
  const t = app.transitionsFor(me(), ent, row).find((x) => x.id === tid);
  if (!t) return;
  if (!t.allowed) { toast(t.reasons.map((r) => r.message).join(' '), 'bad'); return; }
  if (t.inputs?.length) {
    const sp = t.inputs.find((i) => i.suggest);
    const sug = (sp ? (() => { try { return app.eval(sp.suggest, ent, row, { user: me() }); } catch { return null; } })() : t.inputs[0].field === 'deposit_paid' ? app.fieldValue(ent, row, 'deposit_due') : t.inputs[0].field === 'final_paid' ? app.fieldValue(ent, row, 'balance') : null) as number | null;
    openSheet({ k: 'form', mode: 'act', e: eid, id, t, suggest: sug != null ? Math.round(sug * 100) / 100 : null }); return;
  }
  run(() => app.transition(S.user, eid, id, tid), `${t.label} · done`);
}
function run(fn: () => { warnings?: { message: string }[] } | void, ok: string): boolean {
  try { const r = fn(); closeSheet(); render(); toast(ok + (r?.warnings?.length ? ' · ' + r.warnings[0].message : ''), 'good'); return true; }
  catch (e) { const msg = e instanceof StudioError && e.details?.reasons ? e.details.reasons.map((x) => x.message).join(' ') : e instanceof Error ? e.message : String(e); if (S.sheet) { S.sheet.error = msg; renderSheet(); } else toast(msg, 'bad'); return false; }
}
document.addEventListener('click', (e) => {
  const q = (sel: string) => (e.target as Element).closest<HTMLElement>(sel);
  let el: HTMLElement | null;
  if ((el = q('[data-close]'))) { closeSheet(); return; }
  if ((el = q('.seg button'))) { const seg = el.closest('.seg')!; const btn = el; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn)); seg.querySelector('input')!.value = el.dataset.val!; return; }
  if ((el = q('[data-act]'))) { e.stopPropagation(); doAct(el.dataset.e!, el.dataset.id!, el.dataset.act!); return; }
  if ((el = q('[data-tab]'))) { const t = el.dataset.tab!; closeSheet(); if (t === 'home') go({ v: 'home' }, false); else if (t === 'more') go({ v: 'more' }, false); else go({ v: 'list', e: t }, false); return; }
  if ((el = q('[data-day]'))) { top().day = el.dataset.day; render(); return; }
  if ((el = q('[data-aslist]'))) { go({ v: 'list', e: top().e, asList: true }); return; }
  if ((el = q('[data-rec]'))) { const sh = S.sheet; closeSheet(); if (sh?.k === 'doc') return; go({ v: 'rec', e: el.dataset.rec, id: el.dataset.id }); return; }
  if ((el = q('[data-slot]'))) {
    const r = el.getBoundingClientRect(); const m = +el.dataset.from! + Math.floor((e.clientY - r.top) / +el.dataset.px! / 15) * 15;
    const ent = app.entity(top().e!); const sc = ent.schedule!; const hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    openSheet({ k: 'form', mode: 'new', e: ent.id, values: { [sc.date]: top().day || BOOT.today, [sc.start]: hh, [sc.lane]: el.dataset.slot } }); return;
  }
  if ((el = q('[data-open-list]'))) {
    const v: View = { v: 'list', e: el.dataset.openList };
    const whereW = el.dataset.whereW;
    if (whereW) { const T = tabsFor(); const w = app.spec.dashboards.find((d) => d.id === T.dash?.id)?.widgets.find((x) => x.id === whereW); if (w) { v.where = w.where; v.label = w.label; } }
    go(v); return;
  }
  if ((el = q('[data-back]'))) { back(); return; }
  if ((el = q('[data-home]'))) { go({ v: 'home' }, false); return; }
  if ((el = q('[data-filter]'))) { const v = top(); v.filter = el.dataset.filter || null; v.where = null; v.label = null; render(); return; }
  if ((el = q('[data-new]'))) { const fixed = el.dataset.via ? { [el.dataset.via]: el.dataset.pid! } : null; openSheet({ k: 'form', mode: 'new', e: el.dataset.new, fixed, values: fixed || {} }); return; }
  if ((el = q('[data-edit]'))) { const v = top(); openSheet({ k: 'form', mode: 'edit', e: v.e, id: v.id }); return; }
  if ((el = q('[data-doc]'))) { openSheet({ k: 'doc', doc: el.dataset.doc, id: el.dataset.id }); return; }
  if ((el = q('#whoBtn'))) { openSheet({ k: 'who' }); return; }
  if ((el = q('#bellBtn'))) { openSheet({ k: 'inbox' }); return; }
  if ((el = q('[data-user]'))) { S.user = el.dataset.user!; S.stack = [{ v: 'home' }]; closeSheet(); render(); toast(`Now seeing what ${me().name.split(' ')[0]} sees`); return; }
  if ((el = q('[data-note]'))) { const note = el.dataset.note; const n = app.notifications.find((x) => x.id === note); if (n) { n.done = true; closeSheet(); let e = n.entity, id = n.record; const ne = app.entity(e); const pf = ne.hidden ? ne.fields.find((f) => f.touch_parent && f.type === 'ref') : undefined; const row = pf && app.store.get(e, id); if (pf && row && row[pf.id]) { e = pf.ref!; id = row[pf.id] as string; } go({ v: 'rec', e, id }); } return; }
  if ((el = q('[data-view]'))) { go({ v: el.dataset.view as ViewKind }); return; }
  if ((el = q('[data-nightly]'))) { const res = app.runDaily(); render(); openSheet({ k: 'nightly', res }); return; }
  if ((el = q('[data-reset]'))) { try { localStorage.removeItem(KEY); } catch {} fresh(); S.stack = [{ v: 'home' }]; render(); toast('Back to the imported data'); return; }
  if ((el = q('[data-copydoc]'))) { const t = $('.paper')?.innerText || ''; navigator.clipboard?.writeText(t).then(() => toast('Copied', 'good'), () => toast('Copy blocked here')); return; }
});
document.addEventListener('keydown', (e) => { const tg = e.target as HTMLElement; if (e.key === 'Enter' && tg.matches('.row[role=button]')) tg.click(); if (e.key === 'Escape' && S.sheet) closeSheet(); });
document.addEventListener('input', (e) => { const tg = e.target as HTMLInputElement; if (tg.id === 'q') { const v = top(); v.q = tg.value; const pos = tg.selectionStart; render(); const q = $<HTMLInputElement>('#q')!; q.focus(); q.setSelectionRange(pos, pos); } });
document.addEventListener('submit', (e) => {
  e.preventDefault(); const s = S.sheet; if (!s) return;
  const vals = readForm(); s.values = vals;
  if (s.mode === 'act') run(() => app.transition(S.user, s.e!, s.id!, s.t!.id, vals), `${s.t!.label} · done`);
  else if (s.mode === 'new') { const all = { ...(s.fixed || {}), ...Object.fromEntries(Object.entries(vals).filter(([, v]) => v !== null)) }; let id: string | undefined; const ok = run(() => { const r = app.create(S.user, s.e!, all); id = r.record.id; return r; }, `${app.entity(s.e!).label} created`); if (ok && !s.fixed) go({ v: 'rec', e: s.e, id }); }
  else run(() => app.update(S.user, s.e!, s.id!, vals), 'Saved');
});
document.addEventListener('change', (e) => {
  const tg = e.target as HTMLInputElement;
  const file = tg.files?.[0];
  if (tg.id === 'csvIn' && file) {
    const def = app.spec.imports.find((i) => i.id === $<HTMLSelectElement>('#impSel')!.value)!;
    file.text().then((txt) => { const r = runImport(app, SYS, def, txt); importReports.unshift({ ...r, id: def.id + '-' + Date.now(), label: def.label, file: file.name, entity: def.entity }); render(); toast(`${r.created} new, ${r.updated} merged from ${file.name}`, 'good'); });
  }
});
window.__studio = { get app() { return app; }, go, S, render, openSheet, closeSheet, doAct, toast };
render();
