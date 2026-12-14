import { report, trackedUrl, META_URL_PARAMS } from './core/report.js';
import { rehearse } from './core/sim.js';
import { weekly } from './core/weekly.js';
import { siteCss, siteBody, sitePage, validLaunch } from './core/site.js';
import { PRODUCTS, TRACKER } from './data.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n, d = 0) => n == null ? '—' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x) => Math.round(x * 100) + '%';
const store = {
  get(k, d) { try { const v = localStorage.getItem('runway:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('runway:' + k, JSON.stringify(v)); } catch {} },
};

const made = store.get('made', []);
let all = [...PRODUCTS, ...made];
let P = all[0], mode = 'reh', world = null;
const cache = {};
const B = () => P.brief;
const adById = () => Object.fromEntries(B().ads.map((a) => [a.id, a]));

function rehearsal() {
  const k = P.id + ':' + world;
  if (!cache[k]) {
    const x = rehearse(B(), P.worlds[world].data, { days: 90, seed: 7 });
    cache[k] = { ...x, spendByDay: x.log.map((l) => ({ t: l.t, amount: l.ads.reduce((a, b) => a + b.budget, 0) })) };
  }
  return cache[k];
}
const liveKey = () => 'live:' + P.id;
const liveEvents = () => store.get(liveKey(), []);
function addLive(ev) { const l = liveEvents(); l.push(ev); store.set(liveKey(), l.slice(-2000)); }

function pick(id) {
  P = all.find((p) => p.id === id) || all[0];
  world = P.worlds ? Object.keys(P.worlds)[0] : null;
  mode = P.worlds ? 'reh' : 'live';
  render();
}

function render() {
  $('#prod').innerHTML = all.map((p) => `<option value="${esc(p.id)}"${p === P ? ' selected' : ''}>${esc(p.brief.name)}</option>`).join('');
  $('#seg').style.display = P.worlds ? '' : 'none';
  $('#m-reh').setAttribute('aria-pressed', mode === 'reh');
  $('#m-live').setAttribute('aria-pressed', mode === 'live');
  $('#worlds').style.display = mode === 'reh' ? '' : 'none';
  $('#worlds').innerHTML = P.worlds ? Object.entries(P.worlds).map(([k, w]) => `<button data-w="${k}" aria-pressed="${k === world}">${esc(w.label)}</button>`).join('') : '';
  let rep, sim = null, wk = null;
  if (mode === 'reh') {
    sim = rehearsal();
    rep = report(sim.events, B(), { now: sim.end, days: 90, spend: sim.spend });
    wk = weekly(sim.events, B(), { now: sim.end, spendByDay: sim.spendByDay, log: sim.log, stopped: sim.stopped, names: Object.fromEntries(B().ads.map((a) => [a.id, a.headline])) });
    $('#srcnote').innerHTML = `<b>Rehearsal.</b> 90 simulated days of ${esc(P.worlds[world].label.toLowerCase())}, run through the real tracker, funnel and autopilot. Made-up rates, not results.`;
  } else {
    rep = report(liveEvents(), B(), { now: Date.now(), days: 30 });
    $('#srcnote').innerHTML = `<b>Live.</b> Real events from the tracker on the ${esc(B().name)} site. Only your own taps so far: the site isn't public and no ads run yet.`;
  }
  hero(rep, sim);
  pilot(sim);
  weekCard(wk, rep);
  funnel(rep);
  tables(rep);
  ads(rep, sim);
  staticParts();
}

function hero(r, sim) {
  const paidGoals = r.ads.reduce((a, x) => a + x.goals, 0);
  const goalWord = B().goalWord || 'sales';
  let line;
  if (!r.visitors) line = `No visitors yet. Tap an ad below and be the first.`;
  else if (sim && sim.stopped) line = `Ads <em>stopped</em> after ${money(r.spend)}. They couldn't sell at a profit.`;
  else if (r.spend && paidGoals) line = `${r.goals} plans sold. Ads cost <em>${money(r.spend / paidGoals)}</em> a sale against a ${money(B().price)} price.`;
  else line = `${r.visitors} ${r.visitors === 1 ? 'visitor' : 'visitors'}, ${r.goals} ${r.goals === 1 ? goalWord.replace(/s$/, '') : goalWord}.`;
  $('#find').innerHTML = line;
  const paidRev = r.ads.reduce((a, x) => a + x.value, 0);
  const last = r.funnel[r.funnel.length - 1].label;
  const figs = r.spend ? [['Ad spend', money(r.spend)], ['Sold from ads', paidGoals], ['Sold, all sources', r.goals], ['Back per $1 of ads', money(paidRev / r.spend, 2), true]] : [['Visitors', r.visitors], [last, r.goals], ['Revenue', money(r.revenue)], ['Ad spend', money(0), true]];
  $('#figs').innerHTML = figs.map(([k, v, hot]) => `<div class="${hot ? 'hot' : ''}"><span>${esc(k)}</span><strong>${v}</strong></div>`).join('');
  const s = r.series.slice(-90);
  const max = Math.max(1, ...s.map((d) => d.goals));
  const w = 100 / s.length;
  $('#chart').innerHTML = s.length && r.goals ? `<svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${esc(last)} per day">${s.map((d, i) => `<rect x="${(i * w + w * 0.15).toFixed(2)}" y="${(40 - (d.goals / max) * 38).toFixed(2)}" width="${(w * 0.7).toFixed(2)}" height="${((d.goals / max) * 38).toFixed(2)}" fill="var(--mag)"/>`).join('')}</svg><div class="cap"><span>${esc(s[0].day)}</span><span>${esc(last)} per day, up to ${max}</span><span>${esc(s[s.length - 1].day)}</span></div>` : '';
}

function pilot(sim) {
  const el = $('#pilot');
  const b = B();
  if (!sim) {
    el.innerHTML = `<div class="empty"><p style="margin:0 0 6px"><b>Off.</b> Real ad spend stays off until you say go.</p><p class="note" style="margin:0">When it's on: ${money(b.monthlyCap)} a month cap, split daily between the ads by what sells, losers paused, and the product's ads stopped if no ad can beat the ${money(b.price)} price${b.priceNote ? ` (${esc(b.priceNote)})` : ''}.</p></div>`;
    return;
  }
  const names = adById();
  const last = sim.log[sim.log.length - 1];
  const stopIx = sim.log.findIndex((l) => l.stopped);
  const spentMonth = last.monthSpent + last.ads.reduce((a, x) => a + x.budget, 0);
  const stopNote = sim.stopped ? `<div class="stop">${esc(sim.stopped)}<br><span style="font-weight:400">Stopped on day ${stopIx + 1}. You'd get this as a message.</span></div>` : '';
  const total = Object.values(sim.spend).reduce((a, x) => a + x, 0);
  const capLine = sim.stopped ? `<p class="cap"><b>${money(total)}</b> spent in all, then stopped. Cap was ${money(b.monthlyCap)} a month.</p><div class="bar"><i style="width:${Math.min(100, (total / b.monthlyCap) * 100)}%"></i></div>` : `<p class="cap"><b>${money(spentMonth)}</b> of the ${money(b.monthlyCap)} monthly cap spent, day ${(sim.log.length - 1) % 30 + 1} of 30</p><div class="bar"><i style="width:${Math.min(100, (spentMonth / b.monthlyCap) * 100)}%"></i></div>`;
  el.innerHTML = `${stopNote}${capLine}
  <p class="note" style="margin-top:14px">${sim.stopped ? 'Where each ad ended up' : `Today's ${money(last.daily, 2)}, split by what sells`}</p>
  <ul class="alloc">${(sim.stopped ? sim.log[Math.max(0, stopIx - 1)].ads : last.ads).map((a) => `<li><span class="nm">${esc(names[a.ad]?.headline || a.ad)}<span class="chip ${a.state}">${a.state}</span></span><span class="amt">${sim.stopped ? '' : money(a.budget, 2)}</span><span class="bar"><i style="width:${sim.stopped ? 0 : Math.round(a.share * 100)}%"></i></span><span class="why">${esc(a.why)}</span></li>`).join('')}</ul>`;
}

function weekCard(wk, r) {
  const el = $('#week');
  if (!wk) {
    el.innerHTML = `<div class="week"><p class="from">Every Monday, to you</p><p>${r.visitors ? `${r.visitors} ${r.visitors === 1 ? 'visit' : 'visits'} so far. Not enough for a weekly result yet.` : 'Nothing to report yet. The first result comes the Monday after ads go live.'}</p></div>`;
    return;
  }
  el.innerHTML = `<div class="week"><p class="from">Monday, Dec 14 · ${esc(B().name)}</p>${wk.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
}

function funnel(r) {
  const top = r.funnel[0].n || 1;
  const leak = r.moves.find((m) => m.kind === 'leak');
  $('#fun').innerHTML = r.funnel.map((s, i) => `<div class="row ${leak && leak.step === s.event ? 'leak' : ''}"><span class="lab">${esc(s.label)}</span><span class="n">${s.n.toLocaleString('en-US')}</span><span class="bar"><i style="width:${(s.n / top) * 100}%"></i></span>${i ? `<span class="rate">${r.funnel[i - 1].n ? pct(s.rate) + ' of the step before' : 'none yet'}${leak && leak.step === s.event ? ': the biggest leak' : ''}</span>` : ''}</div>`).join('');
}

function tables(r) {
  const goal = r.funnel.length - 1;
  const nm = (k) => k === 'meta' ? 'Meta ads' : k === 'direct' ? 'Direct' : k === 'google' ? 'Google search' : k;
  $('#src').innerHTML = `<tr><th>Source</th><th class="num">Visitors</th><th class="num">Goal</th><th class="num">Rate</th></tr>` + (r.sources.length ? r.sources.map((s) => `<tr><td>${esc(nm(s.key))}</td><td class="num">${s.visitors}</td><td class="num">${s.steps[goal]}</td><td class="num">${s.visitors ? (s.steps[goal] / s.visitors * 100).toFixed(1) + '%' : ''}</td></tr>`).join('') : `<tr><td colspan="4">None yet</td></tr>`);
  $('#pages').innerHTML = `<tr><th>First page</th><th class="num">Visits</th><th class="num">Goal</th></tr>` + (r.pages.length ? r.pages.slice(0, 6).map((p) => `<tr><td>${esc(p.page)}</td><td class="num">${p.sessions}</td><td class="num">${p.goals}</td></tr>`).join('') : `<tr><td colspan="3">None yet</td></tr>`);
}

function adMedia(a) {
  const src = a.image ? `ads/${a.image}.jpg` : P.adImg || '';
  if (src) return `<img src="${esc(src)}" alt="${esc(B().name)} ad picture" loading="lazy">`;
  return `<div class="tcard" style="background:${esc(P.brief.site?.brand?.color || '#1d4ed8')}"><b>${esc(a.headline)}</b><span>${esc(B().name)}</span></div>`;
}

function ads(r, sim) {
  const last = sim ? (sim.stopped ? null : sim.log[sim.log.length - 1]) : null;
  const ini = B().name.slice(0, 1).toUpperCase();
  $('#ads').innerHTML = B().ads.map((a) => {
    const x = r.ads.find((y) => y.ad === a.id) || { visitors: 0, goals: 0, spend: null, cpa: null };
    const st = sim ? (sim.stopped ? 'stopped' : last.ads.find((y) => y.ad === a.id)?.state) : 'draft';
    return `<article class="ad"><div class="fb"><div class="hd"><span class="lg">${esc(ini)}</span><div><b>${esc(B().name)}</b><small>Sponsored</small></div></div><p class="tx">${esc(a.primary)}</p>${adMedia(a)}<div class="ft"><div><small>${esc(B().name.toLowerCase())}</small><b>${esc(a.headline)}</b><small>${esc(a.description || '')}</small></div><span>${esc(a.cta || 'Learn more')}</span></div></div>
    <div class="res"><p class="angle">${esc(a.angle || '')}<span class="chip ${st === 'draft' ? 'learning' : st}">${st}</span></p><div class="k"><span><b>${x.visitors}</b>clicks</span><span><b>${x.goals}</b>${x.goals === 1 ? 'goal' : 'goals'}</span><span><b>${money(x.spend)}</b>spent</span><span><b>${money(x.cpa)}</b>each</span></div><button class="try" data-ad="${esc(a.id)}">Tap this ad</button></div></article>`;
  }).join('');
}

function staticParts() {
  const b = B();
  $('#iby').textContent = b.interviewBy || '';
  $('#qa').innerHTML = b.interview.map((x) => `<div><b>${esc(x.q)}</b>${esc(x.a)}</div>`).join('');
  const snip = `<script>window.RW=${JSON.stringify({ product: b.id, endpoint: 'https://YOUR-COLLECTOR/e', hooks: b.hooks || [] })}</script>\n<script src="https://YOUR-COLLECTOR/rw.js" async></script>`;
  $('#setup').innerHTML = `
  <div><p class="note"><b>Tracking</b>${P.kind === 'site' ? `, already on all ${P.pages} pages of the site and app` : ', built into the generated site'}. Paste into any other page's head.</p><div class="code"><pre id="snip">${esc(snip)}</pre></div><button class="btn" data-copy="snip" style="margin-top:8px">Copy snippet</button></div>
  ${P.kind === 'made' ? `<div><p class="note"><b>The site</b>, one page with tracking in it, ready to put on a domain.</p><button class="btn" id="copyhtml">Copy the page's HTML</button></div>` : ''}
  <div><p class="note"><b>Ad link parameters</b> for every Meta ad. Each click carries the ad's name to the board.</p><div class="code"><pre id="urlp">${esc(META_URL_PARAMS)}</pre></div><button class="btn" data-copy="urlp" style="margin-top:8px">Copy</button></div>
  <div><p class="note"><b>Tracked links</b>, one per ad</p><div class="code"><pre id="links">${esc(b.ads.map((a) => trackedUrl('https://' + b.id + '.example', b, a)).join('\n'))}</pre></div></div>`;
}

// ---------- the sheet: the product's site as a customer sees it ----------
const stepChips = () => B().funnel.map((s) => `<span data-e="${esc(s.event)}">${esc(s.label)}</span>`).join('');
let visit = null;
function openAd(id) {
  const a = adById()[id];
  $('#sheetT').textContent = `From “${a.headline}”`;
  $('#steps').innerHTML = stepChips();
  const touch = { src: 'meta', med: 'paid', cmp: B().campaign, ad: id };
  if (P.kind === 'site') {
    const q = new URLSearchParams({ utm_source: 'meta', utm_medium: 'paid', utm_campaign: B().campaign, utm_content: id }).toString();
    $('#frame').hidden = false; $('#made').hidden = true;
    $('#frame').src = `site${a.landing || B().landing}?${q}#${q}`;
  } else {
    $('#frame').hidden = true; $('#made').hidden = false;
    const v = store.get('vid:' + P.id, null) || Math.random().toString(36).slice(2, 10);
    store.set('vid:' + P.id, v);
    visit = { v, s: Math.random().toString(36).slice(2, 10), touch };
    const root = $('#made').shadowRoot || $('#made').attachShadow({ mode: 'open' });
    root.innerHTML = `<style>:host{display:block}${siteCss(B().site.brand)}.lk .note{position:sticky;bottom:0;background:#111;color:#fff;padding:12px 16px;font-size:15px;display:none}</style>${siteBody(B().site, { img: P.siteImg || '', imgSquare: P.adImg || '' })}`;
    if (!root.__wired) {
      root.__wired = true;
      root.addEventListener('click', (e) => {
        const t = e.target.closest('a');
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
function record({ e, u, val }) {
  if (!visit) return;
  const ev = { p: P.id, v: visit.v, s: visit.s, e, t: Date.now(), u, touch: visit.touch };
  if (val != null) ev.val = val;
  addLive(ev);
  lightStep(ev);
}
function lightStep(ev) {
  const step = B().funnel.find((s) => s.event === ev.e);
  const chip = step && document.querySelector(`#steps span[data-e="${CSS.escape(ev.e)}"]`);
  if (chip) chip.classList.add('on');
}
function closeSheet() {
  $('#sheet').classList.remove('on');
  $('#frame').src = 'about:blank';
  visit = null;
  mode = 'live';
  render();
  $('#find').scrollIntoView({ block: 'center' });
}

window.addEventListener('message', (m) => {
  const ev = m.data && m.data.rw;
  if (!ev || ev.p !== P.id || typeof ev.e !== 'string') return;
  const clean = { p: ev.p, v: String(ev.v), s: String(ev.s), e: ev.e.slice(0, 40), t: Date.now(), u: String(ev.u || '').slice(0, 200), touch: ev.touch || null };
  if (Number.isFinite(ev.val)) clean.val = ev.val;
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
let draft = store.get('draft', { about: '', link: '', answers: QUESTIONS.map(() => ''), img: '' });
let sample = null;

function openNew() {
  $('#newv').hidden = false;
  $('#main').hidden = true;
  $('#about').value = draft.about;
  $('#plink').value = draft.link;
  $('#qs').innerHTML = QUESTIONS.map((q, i) => `<label class="q"><b>${esc(q)}</b><textarea id="a${i}" rows="2">${esc(draft.answers[i] || '')}</textarea></label>`).join('');
  $('#shotprev').innerHTML = draft.img ? `<img src="${draft.img}" alt="Product screenshot">` : '';
  newState();
  scrollTo(0, 0);
}
function closeNew() { $('#newv').hidden = true; $('#main').hidden = false; }
function readDraft() {
  draft.about = $('#about').value;
  draft.link = $('#plink').value;
  draft.answers = QUESTIONS.map((_, i) => $('#a' + i).value);
  store.set('draft', draft);
}
function newState(msg = '') {
  const ok = !!sample;
  $('#drafta').disabled = !ok; $('#makeit').disabled = !ok;
  $('#nmsg').textContent = msg || (ok ? '' : 'Claude is not reachable from this view, so drafting is off. Tractline shows what a finished launch looks like.');
}

async function ask(prompt) {
  try { return await sample.json(prompt, { modelTier: 'default' }); }
  catch (e) {
    if (e && e.code) throw e;
    const r = await sample(prompt, { modelTier: 'default' });
    const t = r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1);
    return JSON.parse(t);
  }
}

async function draftAnswers() {
  readDraft();
  if (!draft.about.trim()) { newState('Describe the product first, or paste its page text.'); return; }
  newState('Drafting answers…');
  $('#drafta').disabled = true;
  try {
    const x = await ask(`You help launch a software product we built. From the product description below, draft short answers (one or two sentences each, plain words, no hype, no invented facts or numbers) to these questions. Where the description doesn't say, write your best guess and end it with "(guess)". For the ad cap, answer "$300 a month (placeholder)".\n\nQuestions:\n${QUESTIONS.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nProduct description:\n"""${draft.about.slice(0, 6000)}"""\n\nReply with JSON only: {"answers": ["...", "...", "...", "...", "...", "..."]}`);
    if (!Array.isArray(x.answers) || x.answers.length !== 6) throw new Error('bad shape');
    draft.answers = x.answers.map((a) => String(a).slice(0, 400));
    store.set('draft', draft);
    QUESTIONS.forEach((_, i) => ($('#a' + i).value = draft.answers[i]));
    newState('Drafted. Edit anything, then make the launch.');
  } catch (e) {
    newState(e && e.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : e && e.code === 'not_granted' ? 'Claude was not allowed for this page.' : 'Drafting failed. Try again.');
  }
}

async function makeLaunch() {
  readDraft();
  if (draft.answers.filter((a) => a.trim()).length < 4) { newState('Answer at least four questions first.'); return; }
  newState('Writing the site and three ads…');
  $('#makeit').disabled = true;
  const shape = `{"name":"product name","goalLabel":"short past-tense label for the one action, like 'Plotted a deed'","price":number or null,"site":{"title":"","brand":{"name":"","color":"#rrggbb, a saturated brand colour that reads with white text","ink":"#rrggbb dark"},"hero":{"headline":"under 70 chars","sub":"under 200 chars","cta":"2-4 words","note":"short reassurance"},"how":{"title":"","steps":[{"title":"","text":""},{"title":"","text":""},{"title":"","text":""}]},"proof":{"title":"What you get","points":["","",""]},"faq":[{"q":"","a":""},{"q":"","a":""},{"q":"","a":""}],"close":{"headline":""},"footer":"one honest line"},"ads":[{"id":"kebab-case","angle":"","primary":"under 300 chars","headline":"under 40 chars","description":"under 40 chars","cta":"Learn more"}, two more]}`;
  try {
    let x, errs = [];
    for (let i = 0; i < 2; i++) {
      x = await ask(`Write a one-page marketing site and three Meta ads for a product we built. Use only facts from the interview; never invent numbers, customers, testimonials, awards or guarantees. Plain, specific words a buyer uses. Each ad takes a different angle (a moment of pain, the result, the switch from the old way).\n\nProduct link: ${draft.link || 'none'}\nDescription:\n"""${draft.about.slice(0, 4000)}"""\n\nInterview:\n${QUESTIONS.map((q, j) => `Q: ${q}\nA: ${draft.answers[j]}`).join('\n')}\n${errs.length ? `\nYour last answer was missing or wrong at: ${errs.join(', ')}. Fix those.` : ''}\nReply with JSON only, exactly this shape: ${shape}`);
      errs = validLaunch(x);
      if (!errs.length) break;
    }
    if (errs.length) throw new Error('shape: ' + errs.join(', '));
    const id = (x.name || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Date.now().toString(36).slice(-4);
    const cap = Number((draft.answers[5].match(/\$?\s*([\d,]+)/) || [])[1]?.replace(/,/g, '')) || 300;
    const p = {
      id, kind: 'made', adImg: draft.img || '', siteImg: draft.img || '',
      brief: {
        id, name: x.site.brand.name, interview: QUESTIONS.map((q, j) => ({ q, a: draft.answers[j] })), interviewBy: 'Your answers, drafted with Claude.',
        price: Number(x.price) || null, monthlyCap: cap, campaign: id, landing: '/', goalWord: 'goals',
        funnel: [{ event: 'view', label: 'Landed' }, { event: 'start', label: `Clicked “${x.site.hero.cta}”` }, { event: 'goal', label: String(x.goalLabel || 'Did the one action').slice(0, 40) }],
        site: { ...x.site, productUrl: draft.link || '#' }, ads: x.ads.map((a) => ({ ...a, image: undefined })),
      },
    };
    made.push(p); store.set('made', made);
    all = [...PRODUCTS, ...made];
    closeNew();
    pick(id);
    toast(`Launch made for ${p.brief.name}`);
  } catch (e) {
    newState(e && e.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'That launch did not come out right. Try again.');
  }
}

let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => (el.style.display = 'none'), 2600); }

document.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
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
  else if (t.id === 'copyhtml') {
    const head = `<script>window.RW=${JSON.stringify({ product: P.id, endpoint: 'https://YOUR-COLLECTOR/e' })}</script><script>${TRACKER}</script>`;
    try { await navigator.clipboard.writeText(sitePage(B().site, { head })); t.textContent = 'Copied'; } catch { t.textContent = 'Copy refused here'; }
  } else if (t.dataset.copy) { try { await navigator.clipboard.writeText($('#' + t.dataset.copy).textContent); t.textContent = 'Copied'; } catch { t.textContent = 'Select and copy'; } }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'prod') pick(e.target.value);
  if (e.target.id === 'shot' && e.target.files[0]) {
    const f = e.target.files[0];
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      draft.img = c.toDataURL('image/jpeg', 0.82);
      store.set('draft', draft);
      $('#shotprev').innerHTML = `<img src="${draft.img}" alt="Product screenshot">`;
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  }
});
document.addEventListener('input', (e) => { if (e.target.closest('#newv')) readDraft(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#sheet').classList.contains('on')) closeSheet(); });

pick(P.id);
window.claude?.use?.('sample').then((s) => { sample = s; if (!$('#newv').hidden) newState(); }).catch(() => {});
