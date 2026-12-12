// Generates the landing page, per-state rule pages (SEO), the state index and sitemap from
// web/js/states.js, so every page shows exactly the rules and sources the app uses.
// Usage: BASE_URL=https://yourdomain node scripts/build-pages.js
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_LIST, CHECKED_DATE, STATES, RECENT_CHANGES } from '../web/js/states.js';
import { computeDeadlines, lifeSummary } from '../web/js/engine.js';
import { holidayList } from '../web/js/holidays.js';
import { fmtDate, fmtDateTime } from '../web/js/dates.js';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const BASE = (process.env.BASE_URL || 'https://locatetracker.example').replace(/\/$/, '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STATUS_LABEL = {
  excerpt: 'Search excerpt, pending official text',
  official: 'Official text checked',
  conflict: 'Sources disagree',
  unverified: 'Not verified yet',
};

function page({ title, description, path, body, scripts = '', head = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${BASE}${path}">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css">
${head}
</head>
<body>
<header class="top"><a class="logo" href="/">Locate<span>Tracker</span></a><nav><a href="/states/">State rules</a><a class="hide-sm" href="/#pricing">Pricing</a><a class="btn small primary" href="/app.html#/">Open tracker</a></nav></header>
<main>
${body}
</main>
<footer>Locate Tracker is not affiliated with any one-call center or 811 call center. Not legal advice: the dates on your ticket and your state's one-call center are the authority. Rules last checked ${CHECKED_DATE}.</footer>
${scripts}
</body>
</html>
`;
}

function ruleRow(label, rule) {
  const srcs = rule.sources.length
    ? rule.sources.map((s) => `<a href="${esc(s.url)}" rel="nofollow noopener" target="_blank">${esc(s.title)}</a>`).join(' · ')
    : 'No source yet';
  return `<tr><th>${esc(label)}</th><td>${esc(rule.text)}${rule.caveat ? `<br><span class="note">${esc(rule.caveat)}</span>` : ''}
    <div class="src"><span class="tag ${rule.status}">${STATUS_LABEL[rule.status]}</span> ${srcs}</div></td></tr>`;
}

// A worked example: notice given on a Monday at 10am in the first full week of next month.
function example(st) {
  const now = new Date();
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 10));
  while (d.getUTCDay() !== 1) d = new Date(d.getTime() + 86400000);
  const iso = d.toISOString().slice(0, 16);
  const r = computeDeadlines(st.code, iso);
  const fdt = (x) => (x.getUTCHours() || x.getUTCMinutes() ? fmtDateTime(x) : fmtDate(x));
  return `<p>Example: you submit a ticket on <b>${fmtDateTime(d)}</b>.
    ${r.start ? `The earliest you could dig is <b>${fdt(r.start)}</b>` : 'The waiting period is not verified yet'}${r.lastValidDay ? `, and the ticket's last valid day is <b>${fmtDate(r.lastValidDay)}</b>` : r.startBy ? `, and you must start digging by <b>${fmtDate(r.startBy)}</b> or notify again` : st.life.kind === 'none' ? `; the ticket has no fixed expiry, but re-notify if the marks are lost` : `; use the expiration printed on your ticket`}${r.renewBy && r.lastValidDay && +r.renewBy !== +r.lastValidDay ? `. Renew by <b>${fmtDate(r.renewBy)}</b>` : ''}.</p>`;
}

// FAQ built only from rules that have a source; unverified ones say so plainly.
export function stateFaq(st) {
  const qa = [];
  const ok = (r) => r && r.status !== 'unverified';
  const note = (r) => (r.status === 'conflict' ? ' Sources disagree on this; check your ticket.' : '');
  qa.push({
    q: `How long is an 811 ticket good for in ${st.name}?`,
    a: ok(st.life) ? `${st.life.text}${note(st.life)}` : `We have not verified ${st.name}'s ticket life yet. Use the expiration printed on your ticket.`,
  });
  qa.push({
    q: `How long do I have to wait after calling 811 in ${st.name}?`,
    a: ok(st.wait) ? `${st.wait.text}${note(st.wait)}` : 'Not verified yet.',
  });
  if (st.startWindow) qa.push({ q: `How soon do I have to start digging after calling 811 in ${st.name}?`, a: st.startWindow.text });
  if (ok(st.renew)) qa.push({ q: `How do I renew an 811 ticket in ${st.name}?`, a: st.renew.text });
  if (ok(st.positiveResponse)) qa.push({ q: `How do I know every utility has responded in ${st.name}?`, a: st.positiveResponse.text });
  if (ok(st.tolerance)) qa.push({ q: `What is the tolerance zone in ${st.name}?`, a: `${st.tolerance.text}${note(st.tolerance)}` });
  return qa;
}

function statePage(st) {
  const lifeShort = lifeSummary(st);
  const title = `How long is an 811 ticket good for in ${st.name}? Expiration & wait time`;
  const description = `${st.name} 811 rules with sources: wait time before digging, ticket life (${lifeShort}), renewal, positive response and tolerance zone. Free calculator.`;
  const hol = holidayList(st.holidays, new Date().getUTCFullYear());
  const body = `
<p class="note"><a href="/states/">All states</a> › ${esc(st.name)}</p>
<h1>${esc(st.name)} 811 ticket rules: wait time, expiration and renewal</h1>
<p class="lede">How long you wait before digging, how long a ${esc(st.name)} locate ticket lasts, and when to renew, each with the source we checked it against.</p>
${st.conflicts.length ? `<div class="warnbox"><b>Sources disagree for ${esc(st.name)}.</b><ul>${st.conflicts.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>Always go by the dates printed on your ticket.</div>` : ''}
<section class="card" id="calc" data-state="${st.code}">
  <h2 style="margin-top:0">${esc(st.name)} ticket date calculator</h2>
  <label for="calc-at">When did you call 811 or submit the ticket?</label>
  <input type="datetime-local" id="calc-at">
  <output></output>
</section>
${example(st)}
<h2>The rules</h2>
<table class="rules">
${ruleRow('Wait before digging', st.wait)}
${ruleRow('How early you can call', st.maxAdvance)}
${st.startWindow ? ruleRow('Must start digging within', st.startWindow) : ''}
${ruleRow('Ticket life / expiration', st.life)}
${ruleRow('Renewal', st.renew)}
${ruleRow('Positive response', st.positiveResponse)}
${ruleRow('Tolerance zone', st.tolerance)}
</table>
<p class="note">One-call center: ${st.centerUrl ? `<a href="${esc(st.centerUrl)}" rel="nofollow noopener" target="_blank">${esc(st.center)}</a>` : esc(st.center)}. Times are local ${esc(st.name)} time.</p>
<h2>Holidays and the waiting period</h2>
<p>${esc(st.holidays.note)}</p>
<p class="note">Days treated as holidays in ${new Date().getUTCFullYear()}: ${hol.map((h) => `${esc(h.name)} (${fmtDate(h.date)})`).join(', ')}.</p>
<h2>How we read these rules</h2>
<ul>
  <li><b>Waiting period:</b> the day you call doesn't count. We count full working days after it and start you at the beginning of the next working day, never on a weekend.</li>
  <li><b>Ticket life:</b> "valid N days" is counted with the day you call as day 1. That gives the earlier of the two possible readings, so you renew a day early rather than dig a day late.</li>
  <li><b>Where sources disagree,</b> we use the more cautious value and say so.</li>
</ul>
<div class="card okbox">
  <h2 style="margin-top:0">Stop tracking tickets on paper</h2>
  <p>Paste your ticket email, see when you can dig, which utilities still haven't responded, and get calendar reminders before it expires. Free for up to 3 active tickets.</p>
  <a class="btn primary" href="/app.html#/new">Track a ${esc(st.name)} ticket</a>
</div>`;
  const faq = stateFaq(st);
  const faqHtml = `<h2>Common questions</h2>${faq.map((x) => `<details class="card"><summary><b>${esc(x.q)}</b></summary><p>${esc(x.a)}</p></details>`).join('')}`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) };
  const head = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  return page({ title, description, path: `/states/${st.slug}.html`, body: body + faqHtml, head, scripts: '<script type="module" src="/js/calc.js"></script>' });
}

function statesIndex() {
  const rows = STATE_LIST.map((st) => `<tr><th><a href="/states/${st.slug}.html">${esc(st.name)}</a></th>
    <td>${esc(st.wait.status === 'unverified' ? 'Not verified' : st.wait.kind === 'businessHours' ? `${st.wait.n} hours (excl. weekends/holidays)` : `${st.wait.n} full working days`)}</td>
    <td>${esc(st.startWindow ? `${st.startWindow.n} ${st.startWindow.kind === 'workingDays' ? 'working' : 'calendar'} days` : '—')}</td>
    <td>${esc(st.life.kind === 'none' ? 'No fixed expiry' : lifeSummary(st))}${st.conflicts.length ? ' <span class="tag conflict">disputed</span>' : ''}</td></tr>`).join('');
  const body = `
<h1>811 ticket rules by state</h1>
<p class="lede">Wait times and ticket expiration for each state, with the source for every rule. All 50 states and DC.</p>
<table class="rules cmp"><tr><th>State</th><th>Wait before digging</th><th>Must start within</th><th>Ticket life</th></tr>${rows}</table>
<p><a href="/states/tolerance-zones.html">Compare tolerance zones by state →</a><br><a href="/states/positive-response.html">Positive response rules by state →</a><br><a href="/states/changes.html">Recent 811 law changes →</a></p>
<p class="note">Rules checked ${CHECKED_DATE}. Most are confirmed from search excerpts of the statute or one-call center pages, and are being re-checked against the full official text. Each state page shows the status of every rule.</p>`;
  return page({ title: '811 ticket expiration and wait times by state', description: 'How long an 811 locate ticket is good for, and how long to wait before digging, state by state, with sources.', path: '/states/', body });
}

function compareRows(key) {
  return STATE_LIST.map((st) => `<tr><th><a href="/states/${st.slug}.html">${esc(st.name)}</a></th><td>${esc(st[key].text)}
    <div class="src"><span class="tag ${st[key].status}">${STATUS_LABEL[st[key].status]}</span> ${st[key].sources.map((x) => `<a href="${esc(x.url)}" rel="nofollow noopener" target="_blank">${esc(x.title)}</a>`).join(' · ') || 'No source yet'}</div></td></tr>`).join('');
}

function positiveResponsePage() {
  const body = `
<p class="note"><a href="/states/">All states</a> › Positive response</p>
<h1>811 positive response: how to know every utility has answered before you dig</h1>
<p class="lede">After you call 811, each utility on your ticket posts a response: marked, clear (no lines in your area), or a problem. "Positive response" is the system that lets you see those answers. In most states you shouldn't dig until every utility on the ticket has responded.</p>
<h2>What to check before the first shovel</h2>
<ol>
  <li>Your waiting period is over (see your state's page).</li>
  <li>Every utility listed on the ticket has a response. "No response" is not the same as "clear".</li>
  <li>Marks on the ground match the responses. A utility that says "marked" but left no paint or flags needs a call.</li>
  <li>If a utility hasn't responded, follow your state's procedure (often: contact the center or the operator) instead of digging.</li>
</ol>
<h2>Positive response by state</h2>
<table class="rules"><tr><th>State</th><th>What the rules say</th></tr>${compareRows('positiveResponse')}</table>
<div class="card okbox"><p>Locate Tracker keeps a checklist of every utility on each ticket and shows STOP until they've all responded.</p><a class="btn primary" href="/app.html#/new">Track a ticket free</a></div>`;
  return page({ title: '811 positive response by state: check every utility before you dig', description: 'What 811 positive response is, how to check it, and what each state requires before you dig, with sources.', path: '/states/positive-response.html', body });
}

function tolerancePage() {
  const rows = compareRows('tolerance');
  const body = `
<p class="note"><a href="/states/">All states</a> › Tolerance zones</p>
<h1>Tolerance zone by state: how close can you dig to a marked line?</h1>
<p class="lede">The tolerance zone is the strip on each side of a utility mark where you must expose the line by hand (or soft-dig/vacuum) before using power equipment. Its width is set by state law and differs between states.</p>
<table class="rules"><tr><th>State</th><th>Tolerance zone</th></tr>${rows}</table>
<h2>What the zone means on site</h2>
<ul>
  <li>Measure from the <b>outside edge</b> of the mark (or of the facility, depending on the state's wording), on <b>both sides</b>.</li>
  <li>Inside the zone, find the line with hand tools, potholing or vacuum excavation before any machine digging.</li>
  <li>Marks only show where the line is horizontally. They tell you nothing about depth.</li>
</ul>
<div class="card okbox"><p>Keep each ticket's tolerance zone, utility responses and expiration on your phone.</p><a class="btn primary" href="/app.html#/new">Track a ticket free</a></div>`;
  return page({ title: 'Tolerance zone by state: 811 marking tolerance (18 vs 24 inches)', description: 'How wide the 811 tolerance zone is in each state, with the source for each rule, and what you must do inside it.', path: '/states/tolerance-zones.html', body });
}

function changesPage() {
  const rows = RECENT_CHANGES.map((c) => `<tr><th>${esc(c.date)}<br><a href="/states/${STATES[c.state].slug}.html">${esc(STATES[c.state].name)}</a></th>
    <td>${esc(c.text)}<div class="src"><a href="${esc(c.source.url)}" rel="nofollow noopener" target="_blank">${esc(c.source.title)}</a></div></td></tr>`).join('');
  const body = `
<p class="note"><a href="/states/">All states</a> › Recent changes</p>
<h1>811 law changes, 2023–2026: what's different now</h1>
<p class="lede">Several states changed their call-before-you-dig rules recently. Guides, crew habits and old handouts may still show the old numbers.</p>
<table class="rules"><tr><th>When / state</th><th>What changed</th></tr>${rows}</table>
<p class="note">Effective dates come from the sources linked; where only a year is known, only the year is shown. Rules checked ${CHECKED_DATE}, from search excerpts pending a check against the official text.</p>
<div class="card okbox"><p>Locate Tracker uses the current rules for each state and shows the source.</p><a class="btn primary" href="/app.html#/new">Track a ticket free</a></div>`;
  return page({ title: '811 law changes 2023-2026 by state: new dig rules', description: 'Recent changes to 811 call-before-you-dig laws: Ohio HB 227, Washington positive response, Minnesota, Illinois, Indiana, Mississippi, Oregon, Louisiana.', path: '/states/changes.html', body });
}

function landing() {
  const body = `
<h1>Never dig on an expired 811 ticket again.</h1>
<p class="lede">Locate Tracker is a ticket tracker for small excavation, fence, irrigation, landscape, pool and plumbing crews. Paste your 811 ticket. We know your state's rules, show when you can dig, which utilities haven't responded, and remind you before it expires.</p>
<div class="row"><a class="btn primary" href="/app.html#/new">Track a ticket free</a><a class="btn" href="/states/">Look up your state's rules</a></div>
<div class="grid2" style="margin-top:24px">
  <div class="card"><h2 style="margin-top:0">Paste, don't type</h2><p>Forwarded the 811 confirmation email to your phone? Paste it in. Ticket number, dates, address and the list of utilities fill in.</p></div>
  <div class="card"><h2 style="margin-top:0">Knows your state</h2><p>Wait time, ticket life and renewal timing for each state, with the source shown. Dates printed on your ticket always win.</p></div>
  <div class="card"><h2 style="margin-top:0">Job-site view</h2><p>One big STOP or OK on the phone: ticket number, utilities still pending, tolerance zone, and a button to call 811. Text the ticket to your crew as a link; no app or account needed to open it.</p></div>
  <div class="card"><h2 style="margin-top:0">Reminders on your phone</h2><p>Add start, renew-by and last-day dates to your phone's calendar with alarms, in one tap.</p></div>
</div>
<h2>All 50 states and DC</h2>
<p>${STATE_LIST.map((st) => `<a href="/states/${st.slug}.html">${esc(st.name)}</a>`).join(' · ')}.</p>
<h2 id="pricing">Pricing</h2>
<div class="grid2">
  <div class="card"><h3>Free</h3><div class="price">$0</div><p>Up to 3 active tickets (finished jobs don't count), on one device. Photos of marks, crew share links, every state rule and calculator.</p><a class="btn" href="/app.html#/new">Start free</a></div>
  <div class="card"><h3>Crew</h3><div class="price">$19<small style="font-size:16px">/mo</small></div><p>Unlimited tickets, calendar reminders for every ticket, job-site view for the whole crew.</p><button class="btn primary" data-plan="crew">Upgrade</button></div>
</div>
<p class="note" id="paymsg"></p>
<h2>Why it matters</h2>
<p>Digging before the waiting period ends, before every utility responds, or after a ticket expires can mean fines, repair bills and a damaged line. Small crews juggle tickets in text messages and on clipboards. Locate Tracker keeps every ticket's dates and responses in one place.</p>`;
  const script = `<script type="module">
for (const b of document.querySelectorAll('[data-plan]')) b.onclick = async () => {
  const msg = document.getElementById('paymsg');
  try {
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: b.dataset.plan }) });
    const j = await r.json();
    if (j.url) location.href = j.url; else msg.textContent = j.error || 'Payments are not live yet. The free plan works now.';
  } catch { msg.textContent = 'Payments are not live yet. The free plan works now.'; }
};
</script>`;
  return page({ title: 'Locate Tracker: 811 ticket tracker for small crews', description: 'Track 811 locate tickets: when you can dig, which utilities responded, and when to renew. State rules with sources. Free for 3 tickets.', path: '/', body, scripts: script });
}

function write(rel, content) {
  const p = join(WEB, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

write('index.html', landing());
write('states/index.html', statesIndex());
for (const st of STATE_LIST) write(`states/${st.slug}.html`, statePage(st));
write('states/tolerance-zones.html', tolerancePage());
write('states/positive-response.html', positiveResponsePage());
write('states/changes.html', changesPage());
const urls = ['/', '/states/', '/states/tolerance-zones.html', '/states/positive-response.html', '/states/changes.html', ...STATE_LIST.map((s) => `/states/${s.slug}.html`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${BASE}${u}</loc><lastmod>${CHECKED_DATE}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /app.html\nSitemap: ${BASE}/sitemap.xml\n`);
console.log(`built ${urls.length} pages for ${BASE}`);

// Service worker: caches the app shell so the tracker and job-site view open with no signal.
// The cache name carries a hash of the shell files, so every change ships a fresh cache.
const SHELL = ['/app.html', '/style.css', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon.svg',
  ...readdirSync(join(WEB, 'js')).filter((f) => f.endsWith('.js')).sort().map((f) => `/js/${f}`)];
const hash = createHash('sha256');
for (const f of SHELL) hash.update(readFileSync(join(WEB, f)));
const version = hash.digest('hex').slice(0, 12);
write('sw.js', `// Generated by scripts/build-pages.js. Network first, cache fallback: online users always get
// the latest files; offline users get the last copy they loaded.
const CACHE = 'lt-${version}';
const SHELL = ${JSON.stringify(SHELL)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('/app.html'))));
});
`);
console.log(`service worker ${version}`);
