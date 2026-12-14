import { report } from '../core/report.ts';
import type { Report } from '../core/report.ts';
import { rehearse } from '../core/sim.ts';
import type { Rehearsal, World } from '../core/sim.ts';
import { weekly } from '../core/weekly.ts';
import type { Weekly } from '../core/weekly.ts';
import { siteCss, siteBody, validLaunch } from '../core/site.ts';
import type { Site } from '../core/site.ts';
import type { Ad, Brief, ReportBrief, Touch, TrackEvent } from '../core/types.ts';
import type { Sample } from '../../shared/claude.ts';
import { errorCode } from '../../shared/claude.ts';

export type BoardBrief = ReportBrief & { price: number | null; monthlyCap: number; site?: Site };
export interface Product {
  id: string; kind: 'site' | 'made'; pages?: number; siteImg?: string; adImg?: string;
  worlds?: Record<string, { label: string; data: World }>;
  brief: BoardBrief;
}
declare const PRODUCTS: Product[];

interface Launch {
  name?: string; goalLabel?: string; price?: unknown;
  site: Site; ads: Ad[];
}
interface Draft { about: string; link: string; answers: string[]; img: string }
type SimView = Rehearsal & { spendByDay: { t: number; amount: number }[] };

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const val = (s: string): string => $<HTMLInputElement | HTMLTextAreaElement>(s).value;
const setVal = (s: string, v: string) => { $<HTMLInputElement | HTMLTextAreaElement>(s).value = v; };
const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c] ?? c);
const money = (n: number | null | undefined, d = 0): string => n == null ? '—' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x: number) => Math.round(x * 100) + '%';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fday = (d: string) => { const [, m, dd] = d.split('-'); return `${MON[+m - 1]} ${+dd}`; };
const pageName = (u: string) => u === '/' || u === '/index.html' ? 'Home' : /plans/.test(u) ? 'Plans page' : /permits\/index/.test(u) ? 'City permit list' : /permits\//.test(u) ? 'A city permit page' : /app\//.test(u) ? 'The designer' : u;
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('runway:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem('runway:' + k, JSON.stringify(v)); } catch {} },
};

const made = store.get<Product[]>('made', []);
let all: Product[] = [...PRODUCTS, ...made];
let P: Product = all[0]!;
let mode: 'reh' | 'live' = 'reh';
let world: string | null = null;
const cache: Record<string, SimView> = {};
const B = (): BoardBrief => P.brief;
const adById = (): Record<string, Ad> => Object.fromEntries(B().ads.map((a) => [a.id, a]));
const runBrief = (): Brief => ({ ...B(), price: B().price ?? 0 });

function rehearsal(): SimView {
  const k = P.id + ':' + world;
  if (!cache[k]) {
    const x = rehearse(runBrief(), P.worlds![world!]!.data, { days: 90, seed: 7 });
    cache[k] = { ...x, spendByDay: x.log.map((l) => ({ t: l.t, amount: l.ads.reduce((a, b) => a + b.budget, 0) })) };
  }
  return cache[k]!;
}
const liveKey = () => 'live:' + P.id;
const liveEvents = (): TrackEvent[] => store.get<TrackEvent[]>(liveKey(), []);
function addLive(ev: TrackEvent) { const l = liveEvents(); l.push(ev); store.set(liveKey(), l.slice(-2000)); }

function pick(id: string) {
  P = all.find((p) => p.id === id) || all[0]!;
  world = P.worlds ? Object.keys(P.worlds)[0] ?? null : null;
  mode = P.worlds ? 'reh' : 'live';
  render();
}

function render() {
  $('#prod').innerHTML = all.map((p) => `<option value="${esc(p.id)}"${p === P ? ' selected' : ''}>${esc(p.brief.name)}</option>`).join('');
  $('#seg').hidden = !P.worlds;
  $('#m-reh').setAttribute('aria-pressed', String(mode === 'reh'));
  $('#m-live').setAttribute('aria-pressed', String(mode === 'live'));
  $('#worlds').hidden = mode !== 'reh';
  $('#worlds').innerHTML = P.worlds ? Object.entries(P.worlds).map(([k, w]) => `<button data-w="${k}" aria-pressed="${k === world}">${esc(w.label)}</button>`).join('') : '';
  let rep: Report, sim: SimView | null = null, wk: Weekly | null = null;
  if (mode === 'reh') {
    sim = rehearsal();
    rep = report(sim.events, B(), { now: sim.end, days: 90, spend: sim.spend });
    wk = weekly(sim.events, B(), { now: sim.end, spendByDay: sim.spendByDay, log: sim.log, stopped: sim.stopped, names: Object.fromEntries(B().ads.map((a) => [a.id, a.headline])) });
    $('#srcnote').innerHTML = `<b>Rehearsal:</b> 90 simulated days, made-up rates, run through the real autopilot.`;
  } else {
    rep = report(liveEvents(), B(), { now: Date.now(), days: 30 });
    $('#srcnote').innerHTML = `<b>Live:</b> real visits. Only your own taps so far, since the site isn't public yet.`;
  }
  hero(rep, sim);
  pilot(sim);
  weekCard(wk, rep);
  funnel(rep);
  tables(rep);
  ads(rep, sim);
  staticParts();
}

function hero(r: Report, sim: SimView | null) {
  const paidGoals = r.ads.reduce((a, x) => a + x.goals, 0);
  const goalWord = B().goalWord || 'sales';
  let line;
  if (!r.visitors) line = `No visitors yet. Tap an ad below and be the first.`;
  else if (sim && sim.stopped) line = `Ads <em>stopped</em> after ${money(r.spend)}. They couldn't sell at a profit.`;
  else if (r.spend && paidGoals) line = `${r.goals} plans sold. Ads cost <em>${money(r.spend / paidGoals)}</em> a sale against a ${money(B().price)} price.`;
  else line = `${r.visitors} ${r.visitors === 1 ? 'visitor' : 'visitors'}, ${r.goals} ${r.goals === 1 ? goalWord.replace(/s$/, '') : goalWord}.`;
  $('#find').innerHTML = line;
  const paidRev = r.ads.reduce((a, x) => a + x.value, 0);
  const last = r.funnel[r.funnel.length - 1]!.label;
  const figs: [string, string | number, boolean?][] = r.spend ? [['Ad spend', money(r.spend)], ['Sold from ads', paidGoals], ['Sold, all sources', r.goals], ['Back per $1 of ads', money(paidRev / r.spend, 2), true]] : [['Visitors', r.visitors], [last, r.goals, true]];
  $('#figs').classList.toggle('two', figs.length === 2);
  $('#figs').innerHTML = figs.map(([k, v, hot]) => `<div class="${hot ? 'hot' : ''}"><span>${esc(k)}</span><strong>${v}</strong></div>`).join('');
  const s = r.series.slice(-90);
  const max = Math.max(1, ...s.map((d) => d.goals));
  const w = 100 / s.length;
  $('#chart').hidden = !(s.length && r.goals);
  $('#chart').innerHTML = s.length && r.goals ? `<svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${esc(last)} per day">${s.map((d, i) => `<rect x="${(i * w + w * 0.15).toFixed(2)}" y="${(40 - (d.goals / max) * 38).toFixed(2)}" width="${(w * 0.7).toFixed(2)}" height="${((d.goals / max) * 38).toFixed(2)}" fill="var(--accent)"/>`).join('')}</svg><div class="cap"><span>${fday(s[0]!.day)}</span><span>${esc(last)} per day</span><span>${fday(s[s.length - 1]!.day)}</span></div>` : '';
}

function pilot(sim: SimView | null) {
  const el = $('#pilot');
  const b = B();
  if (!sim) {
    el.innerHTML = `<div class="empty"><p style="margin:0 0 6px"><b>Off.</b> No ads run until you say go.</p><p class="note" style="margin:0">When it's on: ${money(b.monthlyCap)} a month cap, split daily between the ads by what sells, losers paused, and all ads stopped if none can pay back ${b.priceNote ? 'the price, once it is set' : `the ${money(b.price)} price`}.</p></div>`;
    return;
  }
  const names = adById();
  const last = sim.log[sim.log.length - 1]!;
  const stopIx = sim.log.findIndex((l) => l.stopped);
  const spentMonth = last.monthSpent + last.ads.reduce((a, x) => a + x.budget, 0);
  const stopNote = sim.stopped ? `<div class="stop">${esc(sim.stopped)}<span>Stopped on day ${stopIx + 1}. You'd get this as a message.</span></div>` : '';
  const total = Object.values(sim.spend).reduce((a, x) => a + x, 0);
  const capLine = sim.stopped ? `<p class="cap"><b>${money(total)}</b> spent in all, then stopped. Cap was ${money(b.monthlyCap)} a month.</p><div class="bar"><i style="width:${Math.min(100, (total / b.monthlyCap) * 100)}%"></i></div>` : `<p class="cap"><b>${money(spentMonth)}</b> of the ${money(b.monthlyCap)} monthly cap spent, day ${(sim.log.length - 1) % 30 + 1} of 30</p><div class="bar"><i style="width:${Math.min(100, (spentMonth / b.monthlyCap) * 100)}%"></i></div>`;
  el.innerHTML = `${stopNote}${capLine}
  <p class="note" style="margin-top:14px">${sim.stopped ? 'Where each ad ended up' : `Today's ${money(last.daily, 2)}, split by what sells`}</p>
  <ul class="alloc">${(sim.stopped ? sim.log[Math.max(0, stopIx - 1)]!.ads : last.ads).map((a) => `<li><span class="nm">${esc(names[a.ad]?.headline || a.ad)}<span class="chip ${a.state}">${a.state}</span></span><span class="amt">${sim.stopped ? '' : money(a.budget, 2)}</span><span class="bar"><i style="width:${sim.stopped ? 0 : Math.round(a.share * 100)}%"></i></span><span class="why">${esc(a.why)}</span></li>`).join('')}</ul>`;
}

function weekCard(wk: Weekly | null, r: Report) {
  const el = $('#week');
  if (!wk) {
    el.innerHTML = `<div class="week"><p class="from">Every Monday, to you</p><p>${r.visitors ? `${r.visitors} ${r.visitors === 1 ? 'visit' : 'visits'} so far. Not enough for a weekly result yet.` : 'Nothing to report yet. The first result comes the Monday after ads go live.'}</p></div>`;
    return;
  }
  el.innerHTML = `<div class="week"><p class="from">Monday, Dec 14 · ${esc(B().name)}</p>${wk.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
}

function funnel(r: Report) {
  const top = r.funnel[0]!.n || 1;
  const leak = r.moves.find((m) => m.kind === 'leak');
  $('#fun').innerHTML = r.funnel.map((s, i) => `<div class="row ${leak && leak.step === s.event ? 'leak' : ''}"><span class="lab">${esc(s.label)}</span><span class="n">${s.n.toLocaleString('en-US')}</span><span class="bar"><i style="width:${(s.n / top) * 100}%"></i></span>${i ? `<span class="rate">${r.funnel[i - 1]!.n ? pct(s.rate) + ' of the step before' : 'none yet'}${leak && leak.step === s.event ? ': the biggest leak' : ''}</span>` : ''}</div>`).join('');
}

function tables(r: Report) {
  const goal = r.funnel.length - 1;
  const nm = (k: string) => k === 'meta' ? 'Meta ads' : k === 'direct' ? 'Direct' : k === 'google' ? 'Google search' : k;
  $('#src').innerHTML = `<tr><th>Source</th><th class="num">Visitors</th><th class="num">${esc(B().goalShort || 'Goal')}</th><th class="num">Rate</th></tr>` + (r.sources.length ? r.sources.map((s) => `<tr><td>${esc(nm(s.key))}</td><td class="num">${s.visitors}</td><td class="num">${s.steps[goal]}</td><td class="num">${s.visitors ? (s.steps[goal] / s.visitors * 100).toFixed(1) + '%' : ''}</td></tr>`).join('') : `<tr><td colspan="4">None yet</td></tr>`);
  $('#pages').innerHTML = `<tr><th>First page</th><th class="num">Visits</th><th class="num">${esc(B().goalShort || 'Goal')}</th></tr>` + (r.pages.length ? r.pages.slice(0, 6).map((p) => `<tr><td>${esc(pageName(p.page))}</td><td class="num">${p.sessions}</td><td class="num">${p.goals}</td></tr>`).join('') : `<tr><td colspan="3">None yet</td></tr>`);
}

function adMedia(a: Ad) {
  const src = a.image ? `ads/${a.image}.jpg` : P.adImg || '';
  if (src) return `<img src="${esc(src)}" alt="${esc(B().name)} ad picture" loading="lazy">`;
  return `<div class="tcard" style="background:${esc(P.brief.site?.brand?.color || '#1d4ed8')}"><b>${esc(a.headline)}</b><span>${esc(B().name)}</span></div>`;
}

function ads(r: Report, sim: SimView | null) {
  const last = sim ? (sim.stopped ? null : sim.log[sim.log.length - 1]!) : null;
  const ini = B().name.slice(0, 1).toUpperCase();
  $('#ads').innerHTML = B().ads.map((a) => {
    const x: { visitors: number; goals: number; spend: number | null; cpa: number | null } = r.ads.find((y) => y.ad === a.id) || { visitors: 0, goals: 0, spend: null, cpa: null };
    const st = sim ? (sim.stopped ? 'stopped' : last!.ads.find((y) => y.ad === a.id)?.state) : 'draft';
    return `<article class="ad card"><div class="fb"><div class="hd"><span class="lg">${esc(ini)}</span><div><b>${esc(B().name)}</b><small>Sponsored</small></div></div><p class="tx">${esc(a.primary)}</p>${adMedia(a)}<div class="ft"><div><small>${esc(B().name.toLowerCase())}</small><b>${esc(a.headline)}</b><small>${esc(a.description || '')}</small></div><span>${esc(a.cta || 'Learn more')}</span></div></div>
    <div class="res"><p class="angle">${esc(a.angle || '')}<span class="chip ${st === 'draft' ? 'learning' : st}">${st}</span></p><div class="k"><span><b>${x.visitors}</b>clicks</span><span><b>${x.goals}</b>${esc((B().goalShort || 'goals').toLowerCase())}</span><span><b>${money(x.spend)}</b>spent</span><span><b>${money(x.cpa)}</b>${esc(B().eachWord || 'each')}</span></div><button class="try" data-ad="${esc(a.id)}">Tap this ad</button></div></article>`;
  }).join('');
}

function staticParts() {
  const b = B();
  const site = P.kind === 'site';
  const items: [string, string, string][] = [
    ['ok', site ? 'Site built' : 'Site written', site ? `${P.pages} pages: home, plans page, city permit pages and the designer` : 'One page, from the interview'],
    ['ok', 'Tracking on', `Counts ${b.funnel.slice(1).map((f) => f.label.toLowerCase()).join(', ')}`],
    ['ok', 'Three ads written', 'Each tests a different reason to buy'],
    ['wait', 'Needs a domain', 'The site goes public once it has one'],
    ['wait', 'Needs an ad account', `Autopilot starts once there's one, capped at ${money(b.monthlyCap)} a month for now`],
  ];
  $('#ready').innerHTML = items.map(([k, t, d]) => `<li><i class="${k}"></i><b>${esc(t)}</b><small>${esc(d)}</small></li>`).join('');
  $('#qa').innerHTML = `<summary>Interview</summary>${(b.interview || []).map((x) => `<div class="it"><b>${esc(x.q)}</b><p>${esc(x.a)}</p></div>`).join('')}`;
}

// ---------- the sheet: the product's site as a customer sees it ----------
const stepChips = () => B().funnel.map((s) => `<span data-e="${esc(s.event)}">${esc(s.label)}</span>`).join('');
let visit: { v: string; s: string; touch: Touch } | null = null;
function openAd(id: string) {
  const a = adById()[id]!;
  $('#sheetT').textContent = `From “${a.headline}”`;
  $('#steps').innerHTML = stepChips();
  const touch: Touch = { src: 'meta', med: 'paid', cmp: B().campaign ?? '', ad: id };
  if (P.kind === 'site') {
    const q = new URLSearchParams({ utm_source: 'meta', utm_medium: 'paid', utm_campaign: String(B().campaign), utm_content: id }).toString();
    $('#frame').hidden = false; $('#made').hidden = true;
    $<HTMLIFrameElement>('#frame').src = `site${a.landing || B().landing}?${q}#${q}`;
  } else {
    $('#frame').hidden = true; $('#made').hidden = false;
    const v = store.get<string | null>('vid:' + P.id, null) || Math.random().toString(36).slice(2, 10);
    store.set('vid:' + P.id, v);
    visit = { v, s: Math.random().toString(36).slice(2, 10), touch };
    const site = B().site!;
    const root: ShadowRoot & { __wired?: boolean } = $('#made').shadowRoot || $('#made').attachShadow({ mode: 'open' });
    root.innerHTML = `<style>:host{display:block}${siteCss(site.brand)}.lk .note{position:sticky;bottom:0;background:#111;color:#fff;padding:12px 16px;font-size:15px;display:none}</style>${siteBody(site, { img: P.siteImg || '', imgSquare: P.adImg || '' })}`;
    if (!root.__wired) {
      root.__wired = true;
      root.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target.closest('a') : null;
        if (!t) return;
        e.preventDefault();
        if (t.dataset.rw) { record({ e: t.dataset.rw, u: '/' }); t.textContent = 'This opens ' + B().name; }
      });
    }
    record({ e: 'view', u: '/' });
  }
  $('#sheet').classList.add('on');
  $('#close').focus();
}
function record({ e, u, val }: { e: string; u: string; val?: number }) {
  if (!visit) return;
  const ev: TrackEvent = { p: P.id, v: visit.v, s: visit.s, e, t: Date.now(), u, touch: visit.touch };
  if (val != null) ev.val = val;
  addLive(ev);
  lightStep(ev);
}
function lightStep(ev: TrackEvent) {
  const step = B().funnel.find((s) => s.event === ev.e);
  const chip = step && document.querySelector(`#steps span[data-e="${CSS.escape(ev.e)}"]`);
  if (chip) chip.classList.add('on');
}
function closeSheet() {
  $('#sheet').classList.remove('on');
  $<HTMLIFrameElement>('#frame').src = 'about:blank';
  visit = null;
  mode = 'live';
  render();
  $('#find').scrollIntoView({ block: 'center' });
}

window.addEventListener('message', (m: MessageEvent<{ rw?: Partial<TrackEvent> & { e?: unknown } } | null>) => {
  const ev = m.data && m.data.rw;
  if (!ev || ev.p !== P.id || typeof ev.e !== 'string') return;
  const clean: TrackEvent = { p: ev.p, v: String(ev.v), s: String(ev.s), e: ev.e.slice(0, 40), t: Date.now(), u: String(ev.u || '').slice(0, 200), touch: ev.touch || null };
  if (typeof ev.val === 'number' && Number.isFinite(ev.val)) clean.val = ev.val;
  addLive(clean);
  lightStep(clean);
});

// ---------- new launch: interview, then site and ads ----------
const QUESTIONS = [
  'What does it do, in one sentence a customer would say?',
  'Who pays, and what are they doing the week they find you?',
  'What does it replace, and what does that cost them?',
  "What's the one action that counts?",
  'What would stop them?',
  'Monthly ad cap?',
];
let draft = store.get<Draft>('draft', { about: '', link: '', answers: QUESTIONS.map(() => ''), img: '' });
let sample: Sample | null = null;

function openNew() {
  $('#newv').hidden = false;
  $('#main').hidden = true;
  setVal('#about', draft.about);
  setVal('#plink', draft.link);
  $('#qs').innerHTML = QUESTIONS.map((q, i) => `<label class="q"><b>${esc(q)}</b><textarea id="a${i}" rows="2">${esc(draft.answers[i] || '')}</textarea></label>`).join('');
  $('#shotprev').innerHTML = draft.img ? `<img src="${draft.img}" alt="Product screenshot">` : '';
  newState();
  scrollTo(0, 0);
}
function closeNew() { $('#newv').hidden = true; $('#main').hidden = false; }
function readDraft() {
  draft.about = val('#about');
  draft.link = val('#plink');
  draft.answers = QUESTIONS.map((_, i) => val('#a' + i));
  store.set('draft', draft);
}
function newState(msg = '') {
  const ok = !!sample;
  $<HTMLButtonElement>('#drafta').disabled = !ok; $<HTMLButtonElement>('#makeit').disabled = !ok;
  $('#nmsg').textContent = msg || (ok ? '' : 'Claude is not reachable from this view, so drafting is off. Tractline shows what a finished launch looks like.');
}

async function ask<T>(prompt: string): Promise<T> {
  const smp = sample!;
  try { return await smp.json(prompt, { modelTier: 'default' }) as T; }
  catch (e) {
    if (errorCode(e)) throw e;
    const r = await smp(prompt, { modelTier: 'default' });
    const t = r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1);
    return JSON.parse(t) as T;
  }
}

async function draftAnswers() {
  readDraft();
  if (!draft.about.trim()) { newState('Describe the product first, or paste its page text.'); return; }
  newState('Drafting answers…');
  $<HTMLButtonElement>('#drafta').disabled = true;
  try {
    const x = await ask<{ answers?: unknown }>(`You help launch a software product we built. From the product description below, draft short answers (one or two sentences each, plain words, no hype, no invented facts or numbers) to these questions. Where the description doesn't say, write your best guess and end it with "(guess)". For the ad cap, answer "$300 a month (placeholder)".\n\nQuestions:\n${QUESTIONS.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nProduct description:\n"""${draft.about.slice(0, 6000)}"""\n\nReply with JSON only: {"answers": ["...", "...", "...", "...", "...", "..."]}`);
    if (!Array.isArray(x.answers) || x.answers.length !== 6) throw new Error('bad shape');
    draft.answers = x.answers.map((a: unknown) => String(a).slice(0, 400));
    store.set('draft', draft);
    QUESTIONS.forEach((_, i) => setVal('#a' + i, draft.answers[i]!));
    newState('Drafted. Edit anything, then make the launch.');
  } catch (e) {
    newState(errorCode(e) === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : errorCode(e) === 'not_granted' ? 'Claude was not allowed for this page.' : 'Drafting failed. Try again.');
  }
}

async function makeLaunch() {
  readDraft();
  if (draft.answers.filter((a) => a.trim()).length < 4) { newState('Answer at least four questions first.'); return; }
  newState('Writing the site and three ads…');
  $<HTMLButtonElement>('#makeit').disabled = true;
  const shape = `{"name":"product name","goalLabel":"short past-tense label for the one action, like 'Plotted a deed'","price":number or null,"site":{"title":"","brand":{"name":"","color":"#rrggbb, a saturated brand colour that reads with white text","ink":"#rrggbb dark"},"hero":{"headline":"under 70 chars","sub":"under 200 chars","cta":"2-4 words","note":"short reassurance"},"how":{"title":"","steps":[{"title":"","text":""},{"title":"","text":""},{"title":"","text":""}]},"proof":{"title":"What you get","points":["","",""]},"faq":[{"q":"","a":""},{"q":"","a":""},{"q":"","a":""}],"close":{"headline":""},"footer":"one honest line"},"ads":[{"id":"kebab-case","angle":"","primary":"under 300 chars","headline":"under 40 chars","description":"under 40 chars","cta":"Learn more"}, two more]}`;
  try {
    let x: Launch | undefined, errs: string[] = [];
    for (let i = 0; i < 2; i++) {
      x = await ask<Launch>(`Write a one-page marketing site and three Meta ads for a product we built. Use only facts from the interview; never invent numbers, customers, testimonials, awards or guarantees. Plain, specific words a buyer uses. Each ad takes a different angle (a moment of pain, the result, the switch from the old way).\n\nProduct link: ${draft.link || 'none'}\nDescription:\n"""${draft.about.slice(0, 4000)}"""\n\nInterview:\n${QUESTIONS.map((q, j) => `Q: ${q}\nA: ${draft.answers[j]}`).join('\n')}\n${errs.length ? `\nYour last answer was missing or wrong at: ${errs.join(', ')}. Fix those.` : ''}\nReply with JSON only, exactly this shape: ${shape}`);
      errs = validLaunch(x);
      if (!errs.length) break;
    }
    if (errs.length || !x) throw new Error('shape: ' + errs.join(', '));
    const id = (x.name || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Date.now().toString(36).slice(-4);
    const cap = Number((draft.answers[5]!.match(/\$?\s*([\d,]+)/) || [])[1]?.replace(/,/g, '')) || 300;
    const p: Product = {
      id, kind: 'made', adImg: draft.img || '', siteImg: draft.img || '',
      brief: {
        id, name: x.site.brand.name, interview: QUESTIONS.map((q, j) => ({ q, a: draft.answers[j] })), interviewBy: 'Your answers, drafted with Claude.',
        price: Number(x.price) || null, monthlyCap: cap, campaign: id, landing: '/', goalWord: 'goals',
        goalShort: 'Goal', funnel: [{ event: 'view', label: 'Landed' }, { event: 'start', label: `Clicked “${x.site.hero.cta}”` }, { event: 'goal', label: String(x.goalLabel || 'Did the one action').slice(0, 40) }],
        site: { ...x.site, productUrl: draft.link || '#' }, ads: x.ads.map((a) => ({ ...a, image: undefined })),
      },
    };
    made.push(p); store.set('made', made);
    all = [...PRODUCTS, ...made];
    closeNew();
    pick(id);
    toast(`Launch made for ${p.brief.name}`);
  } catch (e) {
    newState(errorCode(e) === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'That launch did not come out right. Try again.');
  }
}

let toastT: ReturnType<typeof setTimeout> | undefined;
function toast(t: string) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => (el.style.display = 'none'), 2600); }

document.addEventListener('click', async (e) => {
  const t = e.target instanceof Element ? e.target.closest('button') : null;
  if (!t) return;
  if (t.id === 'm-reh') { mode = 'reh'; render(); }
  else if (t.id === 'm-live') { mode = 'live'; render(); }
  else if (t.dataset.w) { world = t.dataset.w; render(); }
  else if (t.dataset.ad) openAd(t.dataset.ad);
  else if (t.id === 'close') closeSheet();
  else if (t.id === 'newbtn') openNew();
  else if (t.id === 'newx') closeNew();
  else if (t.id === 'drafta') draftAnswers();
  else if (t.id === 'makeit') makeLaunch();

});
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'prod') pick(el.value);
  const f = el.id === 'shot' ? el.files?.[0] : undefined;
  if (f) {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      draft.img = c.toDataURL('image/jpeg', 0.82);
      store.set('draft', draft);
      $('#shotprev').innerHTML = `<img src="${draft.img}" alt="Product screenshot">`;
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  }
});
document.addEventListener('input', (e) => { if (e.target instanceof Element && e.target.closest('#newv')) readDraft(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#sheet').classList.contains('on')) closeSheet(); });

pick(P.id);
window.claude?.use?.('sample').then((s) => { sample = s; if (!$('#newv').hidden) newState(); }).catch(() => {});
