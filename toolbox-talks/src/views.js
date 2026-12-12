import { ACTIVITIES, TRADES, TALKS } from './talks.js';
import { yearSchedule, weekStart } from './schedule.js';
import { MONTHS } from './months.js';
import { TERMS, PRIVACY } from './legal.js';
import { createHash } from 'node:crypto';
const versionOf = (talk) => createHash('sha256').update(JSON.stringify(talk)).digest('hex').slice(0, 10);

export const BRAND = 'CrewTalk';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const T = {
  en: {
    keyPoints: 'Key points', discuss: 'Talk it over', why: 'Why it matters', sources: 'Sources',
    thisWeek: 'This week on our job', print: 'Print (English + Spanish)', other: 'Ver en español',
    disclaimer: 'This talk supplements, and does not replace, the training your employer must provide, your site-specific safety plan, or the direction of your competent person. Check your state plan for stricter rules.',
    library: 'Toolbox talk library',
  },
  es: {
    keyPoints: 'Puntos clave', discuss: 'Para platicar', why: 'Por qué es importante', sources: 'Fuentes',
    thisWeek: 'Esta semana en nuestra obra', print: 'Imprimir (inglés + español)', other: 'View in English',
    disclaimer: 'Esta charla complementa, pero no reemplaza, la capacitación que su empleador debe dar, el plan de seguridad de la obra ni las indicaciones de la persona competente. Revise si su estado tiene reglas más estrictas.',
    library: 'Biblioteca de charlas de seguridad',
  },
};
export const t = (lang, k) => (T[lang] || T.en)[k];

export const talkUrl = (talk, lang) => (lang === 'es' ? `/es/charlas/${talk.slugEs}` : `/talks/${talk.slug}`);
export const tradeUrl = (k, lang) => (lang === 'es' ? `/es/charlas/oficio/${TRADES[k].slugEs}` : `/talks/for/${k}`);
export const scheduleUrl = (k, lang) => `${tradeUrl(k, lang)}/${lang === 'es' ? 'calendario' : 'schedule'}`;
export const monthUrl = (m, lang) => (lang === 'es' ? `/es/charlas/mes/${m.es}` : `/talks/month/${m.key}`);
export const guideUrl = (lang) => (lang === 'es' ? '/es/guia/como-dar-una-charla-de-seguridad' : '/guide/how-to-run-a-toolbox-talk');
export const publicPaths = () => ['/', '/talks', '/es/charlas', guideUrl('en'), guideUrl('es'),
  ...MONTHS.flatMap((m) => [monthUrl(m, 'en'), monthUrl(m, 'es')]),
  ...Object.keys(TRADES).flatMap((k) => [tradeUrl(k, 'en'), tradeUrl(k, 'es'), scheduleUrl(k, 'en'), scheduleUrl(k, 'es')]),
  ...TALKS.flatMap((x) => [talkUrl(x, 'en'), talkUrl(x, 'es')])];
export const sitemapXml = (baseUrl) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${publicPaths().map((u) => `<url><loc>${baseUrl}${u}</loc></url>`).join('')}</urlset>`;

export function layout({ title, desc = '', lang = 'en', body, canonical, alternates = [], noindex = false, bodyClass = '', scripts = [] }) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
${alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${esc(a.href)}">`).join('\n')}
${noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="stylesheet" href="/static/style.css">
</head>
<body class="${bodyClass}">
<header class="top"><a class="brand" href="/">${BRAND}</a>
<nav><a href="/talks">Talks</a><a href="/es/charlas">Español</a><a href="/app">My crew</a></nav></header>
<main>${body}</main>
<footer class="foot"><p>${BRAND} · Toolbox talks in English and Spanish, with a phone sign-in log. Talks cite OSHA sources; they are not legal advice. <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p></footer>
${scripts.map((s) => `<script src="${s}" defer></script>`).join('')}
</body>
</html>`;
}

export function talkArticle(talk, lang, tailoring = null, { headingTag = 'h1' } = {}) {
  const c = talk[lang];
  const intro = tailoring?.intro?.[lang];
  const extraQ = tailoring?.questions?.[lang] || [];
  return `<article class="talk" lang="${lang}" data-lang="${lang}">
<${headingTag} class="talk-title">${esc(c.title)}</${headingTag}>
<p class="lede">${esc(c.summary)}</p>
${intro ? `<section class="tailored"><h2>${t(lang, 'thisWeek')}</h2><p>${esc(intro)}</p></section>` : ''}
<section><h2>${t(lang, 'why')}</h2><p>${esc(c.why)}</p></section>
<section><h2>${t(lang, 'keyPoints')}</h2><ol class="points">${c.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></section>
<section><h2>${t(lang, 'discuss')}</h2><ul class="questions">${[...extraQ, ...c.questions].map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>
<section class="sources"><h2>${t(lang, 'sources')}</h2><ul>${talk.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></section>
<p class="disclaimer">${t(lang, 'disclaimer')}</p>
</article>`;
}

const tradeLabel = (k, lang) => TRADES[k]?.[lang] || k;
const actLabel = (k, lang) => ACTIVITIES[k]?.[lang] || k;

const landingFaq = () => [
  { q: 'Does OSHA require toolbox talks?', a: 'Federal OSHA requires construction employers to instruct each worker in recognizing and avoiding unsafe conditions (29 CFR 1926.21(b)(2)), but does not say "toolbox talk". California and Washington require regular crew safety meetings by rule. <a href="/guide/how-to-run-a-toolbox-talk">Read the guide</a>.' },
  { q: 'Do my workers need an app or an account?', a: 'No. They scan a QR code or open a link, read the talk in English or Spanish, type their name and sign with a finger. No download, no password.' },
  { q: 'What if someone has no phone or there is no signal?', a: 'Print the talk and paper sign-in sheet, have the crew sign, and attach a photo of the sheet to the meeting. It goes into the same record.' },
  { q: 'Where do the talks come from?', a: 'Each talk is written from OSHA standards and publications, and every rule it states cites the section it comes from. They supplement, not replace, required training and your competent person.' },
  { q: 'I run more than one crew.', a: 'Give each foreman their own link. They run their own meetings; you see every crew, with a check for each week that had a meeting.' },
  { q: 'Which talks should we do this month?', a: `See the <a href="/talks/month/${MONTHS[new Date().getUTCMonth()].key}">monthly picks</a> or a <a href="/talks/for/roofing/schedule">52-week schedule for your trade</a>.` },
];

export function landing({ baseUrl }) {
  const body = `
<section class="hero">
  <h1>Weekly toolbox talks your whole crew understands. Signed on their phones.</h1>
  <p class="lede">Pick this week's work. Get a talk that fits it, in English and Spanish, with every point cited to OSHA. Your crew signs in with a finger on their phone, and you keep an audit-ready record for OSHA, your insurer, or the GC.</p>
  <p><a class="btn" href="/start">Start free</a> <a class="btn ghost" href="/demo" rel="nofollow">Try a demo</a> <a class="btn ghost" href="/talks">Browse free talks</a></p>
  <p class="small">No app to install. Workers don't need accounts. One flat price per company, not per seat.</p>
</section>
<section class="shots">
  <figure><img src="/static/shot-phone.jpg" width="390" height="760" alt="A crew member's phone showing the roof safety talk in Spanish" loading="lazy"><figcaption>What the crew sees: the talk in their language, then sign with a finger.</figcaption></figure>
  <figure><img src="/static/shot-record.jpg" width="892" height="356" alt="Printed attendance record with names, signatures, times and language" loading="lazy"><figcaption>What you keep: a signed record per meeting, ready to print or export.</figcaption></figure>
</section>
<section class="grid3">
  <div><h2>Fits the week</h2><p>Roofing on a steep pitch? Trenching? Cutting concrete in July? Tell us the work and we pick the talk, skipping ones your crew just had.</p></div>
  <div><h2>Inglés y español</h2><p>Every talk is written in both languages, point for point. Each worker reads it in the language they understand, as OSHA expects.</p></div>
  <div><h2>Proof it happened</h2><p>Names, signatures and times for every meeting. Print a record or export CSV when someone asks.</p></div>
</section>
<section>
  <h2>Why bother?</h2>
  <ul>
    <li>OSHA requires employers to instruct each employee in recognizing and avoiding unsafe conditions (29 CFR 1926.21(b)(2)), in a language and vocabulary they understand.</li>
    <li>California requires toolbox or tailgate meetings at least every 10 working days (8 CCR 1509). Washington requires crew safety meetings at least weekly, with minutes kept a year (WAC 296-155-110).</li>
    <li>GCs and insurers ask for these records. A clipboard in the truck gets lost.</li>
  </ul>
</section>
<section class="faq" id="faq">
  <h2>Questions</h2>
  ${landingFaq().map((f) => `<details><summary>${esc(f.q)}</summary><p>${f.a}</p></details>`).join('')}
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: landingFaq().map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') } })) }).replace(/</g, '\\u003c')}</script>
</section>
<section class="pricing">
  <h2>Pricing</h2>
  <div class="grid2">
    <div class="card"><h3>Free</h3><p class="price">$0</p><ul><li>Full talk library, EN + ES</li><li>Printable talks and paper sign-in sheets</li><li>Phone sign-in, last 4 meetings kept visible</li></ul></div>
    <div class="card hi"><h3>Crew</h3><p class="price">$24<span>/mo per company</span></p><ul><li>Unlimited meetings and job sites</li><li>A link for each foreman; you see every crew</li><li>Full record history, print + CSV export</li><li>Talks tailored to each week's work</li></ul></div>
  </div>
</section>`;
  return layout({ title: `${BRAND} — bilingual toolbox talks with phone sign-in`, desc: 'Weekly construction toolbox talks in English and Spanish, tailored to your trade, with a signed attendance log on your crew\'s phones.', body, canonical: `${baseUrl}/` });
}

export function libraryIndex(lang, { baseUrl }) {
  const byTrade = Object.keys(TRADES).map((k) => ({ k, talks: TALKS.filter((tk) => tk.trades.includes(k)) })).filter((g) => g.talks.length);
  const title = lang === 'es' ? 'Charlas de seguridad en español para la construcción (gratis)' : 'Free toolbox talk topics for construction crews (English & Spanish)';
  const intro = lang === 'es'
    ? 'Charlas de seguridad cortas y gratuitas para equipos de construcción, basadas en las normas de OSHA. Cada una se puede imprimir en inglés y español.'
    : 'Free, short toolbox talks for construction and trade crews, written from OSHA standards and cited. Every talk is in English and Spanish and prints side by side.';
  const body = `<h1>${esc(title)}</h1><p class="lede">${esc(intro)}</p>
<ul class="talk-list">${TALKS.map((tk) => `<li><a href="${talkUrl(tk, lang)}">${esc(tk[lang].title)}</a><span>${esc(tk[lang].summary)}</span></li>`).join('')}</ul>
<p><a href="${guideUrl(lang)}">${lang === 'es' ? 'Cómo dar una charla de seguridad (y si es obligatoria) →' : 'How to run a toolbox talk (and is it required?) →'}</a></p>
<h2>${lang === 'es' ? 'Por mes' : 'By month'}</h2>
<p class="months">${MONTHS.map((m) => `<a href="${monthUrl(m, lang)}">${lang === 'es' ? m.es[0].toUpperCase() + m.es.slice(1) : m.en}</a>`).join(' · ')}</p>
<h2>${lang === 'es' ? 'Por oficio' : 'By trade'}</h2>
${byTrade.map((g) => `<h3><a href="${tradeUrl(g.k, lang)}">${esc(tradeLabel(g.k, lang))}</a></h3><p>${g.talks.map((tk) => `<a href="${talkUrl(tk, lang)}">${esc(tk[lang].title)}</a>`).join(' · ')}</p>`).join('')}
<p class="cta-box">${lang === 'es' ? 'Lleve el registro de asistencia firmado en el celular de cada trabajador.' : 'Keep a signed attendance log on each worker\'s phone.'} <a class="btn" href="/start">${lang === 'es' ? 'Empezar gratis' : 'Start free'}</a></p>`;
  const self = lang === 'es' ? '/es/charlas' : '/talks';
  return layout({ title, desc: intro, lang, body, canonical: baseUrl + self, alternates: [{ lang: 'en', href: `${baseUrl}/talks` }, { lang: 'es', href: `${baseUrl}/es/charlas` }] });
}

export function tradePage(k, lang, { baseUrl }) {
  const tr = TRADES[k];
  const who = tr.who[lang];
  // Trade-specific talks first (fewest trades listed), then the general ones.
  const talks = TALKS.filter((x) => x.trades.includes(k)).sort((a, b) => a.trades.length - b.trades.length || a.slug.localeCompare(b.slug));
  const title = lang === 'es' ? `Charlas de seguridad para ${who} (en español e inglés)` : `Toolbox talks for ${who} (English & Spanish, free)`;
  const intro = lang === 'es'
    ? `${talks.length} charlas de seguridad gratuitas para ${who}, basadas en las normas de OSHA y citadas. Cada una se imprime en inglés y español, con hoja de asistencia.`
    : `${talks.length} free toolbox talks for ${who}, written from OSHA standards and cited. Each one prints in English and Spanish with a sign-in sheet.`;
  const body = `<p class="crumbs"><a href="${lang === 'es' ? '/es/charlas' : '/talks'}">${t(lang, 'library')}</a></p>
<h1>${esc(title)}</h1><p class="lede">${esc(intro)}</p>
<ol class="talk-list">${talks.map((x) => `<li><a href="${talkUrl(x, lang)}">${esc(x[lang].title)}</a><span>${esc(x[lang].summary)}</span></li>`).join('')}</ol>
<p class="cta-box">${lang === 'es'
    ? `Elija el trabajo de la semana y le sugerimos la charla. Su equipo firma en el celular y usted guarda el registro.`
    : `Pick this week's work and we suggest the talk. Your crew signs in on their phones and you keep the record.`} <a class="btn" href="/start">${lang === 'es' ? 'Empezar gratis' : 'Start free'}</a></p>
<p><a class="btn ghost" href="${scheduleUrl(k, lang)}">${lang === 'es' ? 'Calendario de 52 semanas' : '52-week talk schedule'}</a></p>
<p><a href="${tradeUrl(k, lang === 'es' ? 'en' : 'es')}" hreflang="${lang === 'es' ? 'en' : 'es'}">${t(lang, 'other')}</a></p>`;
  return layout({ title, desc: intro, lang, body, canonical: baseUrl + tradeUrl(k, lang),
    alternates: [{ lang: 'en', href: baseUrl + tradeUrl(k, 'en') }, { lang: 'es', href: baseUrl + tradeUrl(k, 'es') }] });
}

export function talkPage(talk, lang, { baseUrl }) {
  const other = lang === 'es' ? 'en' : 'es';
  const title = lang === 'es' ? `Charla de seguridad: ${talk.es.title} (en español)` : `Toolbox Talk: ${talk.en.title} (English & Spanish)`;
  const body = `<p class="crumbs"><a href="${lang === 'es' ? '/es/charlas' : '/talks'}">${t(lang, 'library')}</a></p>
${talkArticle(talk, lang)}
<p class="actions"><a class="btn" href="/talks/${talk.slug}/print">${t(lang, 'print')}</a> <a class="btn ghost" href="${talkUrl(talk, other)}" hreflang="${other}">${t(lang, 'other')}</a></p>
<p class="cta-box">${lang === 'es' ? 'Haga esta charla con su equipo y que cada quien firme en su celular.' : 'Run this talk with your crew and have everyone sign in on their phone.'} <a class="btn" href="/start">${lang === 'es' ? 'Empezar gratis' : 'Start free'}</a></p>`;
  return layout({
    title, desc: talk[lang].summary, lang, body,
    canonical: baseUrl + talkUrl(talk, lang),
    alternates: [{ lang: 'en', href: baseUrl + talkUrl(talk, 'en') }, { lang: 'es', href: baseUrl + talkUrl(talk, 'es') }],
  });
}

function signSheetRows(n) {
  return Array.from({ length: n }, (_, i) => `<tr><td>${i + 1}</td><td></td><td></td><td></td></tr>`).join('');
}

export function printTalk(talk, { meeting = null, company = null, signatures = null, tailoring = null, photos = [], qrSvg = '', signUrl = '' } = {}) {
  const header = meeting
    ? `<table class="meta"><tr><th>Company / Empresa</th><td>${esc(company?.name)}</td><th>Date / Fecha</th><td>${esc(meeting.meeting_date)}</td></tr>
       <tr><th>Job site / Obra</th><td>${esc(meeting.site)}</td><th>Led by / Dirigida por</th><td>${esc(meeting.leader)}</td></tr></table>`
    : `<table class="meta"><tr><th>Company / Empresa</th><td></td><th>Date / Fecha</th><td></td></tr><tr><th>Job site / Obra</th><td></td><th>Led by / Dirigida por</th><td></td></tr></table>`;
  const sigTable = signatures
    ? `<table class="signs"><thead><tr><th>#</th><th>Name / Nombre</th><th>Signature / Firma</th><th>Signed (UTC) / Lang</th></tr></thead><tbody>
       ${signatures.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td><img class="sig" alt="signature of ${esc(s.name)}" src="${esc(s.signature)}"></td><td>${esc(s.signed_at)} · ${esc(s.lang.toUpperCase())}</td></tr>`).join('')}
       ${signatures.length ? '' : '<tr><td colspan="4">No signatures yet / Sin firmas todavía</td></tr>'}</tbody></table>`
    : `<table class="signs"><thead><tr><th>#</th><th>Name / Nombre</th><th>Signature / Firma</th><th>Time / Hora</th></tr></thead><tbody>${signSheetRows(15)}</tbody></table>`;
  const body = `<div class="print-wrap">
<p class="noprint"><button class="btn" onclick="window.print()">Print / Imprimir</button></p>
<h1 class="print-h">Toolbox Talk / Charla de seguridad: ${esc(talk.en.title)} / ${esc(talk.es.title)}</h1>
${header}
<div class="side-by-side">${talkArticle(talk, 'en', tailoring, { headingTag: 'h2' })}${talkArticle(talk, 'es', tailoring, { headingTag: 'h2' })}</div>
<h2 class="pb">Attendance / Asistencia — ${esc(talk.en.title)}</h2>
${header}
${qrSvg ? `<div class="print-qr"><div class="qr">${qrSvg}</div><p><strong>Sign on your phone: scan this code.</strong><br>Firme en su celular: escanee este código.<br><span class="small">${esc(signUrl)}</span></p></div>` : ''}
${sigTable}
<p class="small">By signing, I confirm I attended this safety talk and understood it. / Al firmar, confirmo que asistí a esta charla de seguridad y la entendí.</p>
${meeting ? `<p class="small">Talk content version ${versionOf(talk)}${meeting.talk_snapshot ? ', saved with this meeting' : ''}. Meeting created ${esc(meeting.created_at)} UTC.${meeting.edited_at ? ` Date, site or leader edited ${esc(meeting.edited_at)}.` : ''}</p>` : ''}
${photos.map((p, i) => `<h2 class="pb">Paper sign-in sheet ${i + 1} / Hoja de firmas en papel</h2><p class="small">Uploaded ${esc(p.created_at)} UTC</p><img class="paper" alt="Paper sign-in sheet ${i + 1}" src="${esc(p.data)}">`).join('')}
</div>`;
  return layout({ title: `Print: ${talk.en.title}`, body, noindex: true, bodyClass: 'print' });
}

export function startPage({ error = '' } = {}) {
  const body = `<h1>Start free</h1>
<p class="lede">Set up your company in 20 seconds. No credit card.</p>
${error ? `<p class="error">${esc(error)}</p>` : ''}
<form method="post" action="/start" class="form">
<label>Company name <input name="name" required maxlength="100" autocomplete="organization"></label>
<label>Email (for your login link and receipts) <input name="email" type="email" maxlength="200" autocomplete="email"></label>
<label>Main trade <select name="trade">${Object.entries(TRADES).map(([k, v]) => `<option value="${k}">${esc(v.en)}</option>`).join('')}</select></label>
<button class="btn" type="submit">Create my crew account</button>
</form>`;
  return layout({ title: `Start free — ${BRAND}`, body, noindex: true });
}

// Activities shown first for each trade (hand-picked), plus the weather item for the season;
// the rest sit behind "More kinds of work". Anything already checked stays visible.
const TRADE_ACTIVITIES = {
  general: ['heights', 'ladders', 'scaffold', 'power_tools', 'electrical', 'equipment', 'housekeeping'],
  roofing: ['heights', 'ladders', 'power_tools', 'lifting', 'hot_work', 'powerlines', 'housekeeping'],
  electrical: ['electrical', 'ladders', 'lifts', 'powerlines', 'power_tools', 'confined', 'trenching'],
  landscaping: ['mowing', 'trenching', 'equipment', 'chemicals', 'lifting', 'noise_dust', 'powerlines'],
  concrete: ['concrete_pour', 'concrete_cutting', 'trenching', 'equipment', 'lifting', 'chemicals', 'scaffold'],
  framing: ['power_tools', 'heights', 'ladders', 'scaffold', 'lifting', 'housekeeping', 'forklifts'],
  painting: ['ladders', 'scaffold', 'old_paint', 'lifts', 'chemicals', 'heights', 'housekeeping'],
  excavation: ['trenching', 'equipment', 'powerlines', 'concrete_cutting', 'forklifts', 'noise_dust', 'new_site'],
};
export function topActivities(trade, now = new Date()) {
  const m = now.getUTCMonth();
  const season = m >= 4 && m <= 8 ? 'heat' : m >= 10 || m <= 2 ? 'cold' : null;
  return [...(TRADE_ACTIVITIES[trade] || TRADE_ACTIVITIES.general), ...(season ? [season] : [])];
}
function activityPicker(form) {
  const top = topActivities(form.trade);
  const shown = Object.keys(ACTIVITIES).filter((k) => top.includes(k) || form.activities.includes(k));
  const rest = Object.keys(ACTIVITIES).filter((k) => !shown.includes(k));
  const box = (k) => `<label class="inline"><input type="checkbox" name="a" value="${k}" ${form.activities.includes(k) ? 'checked' : ''}> ${esc(ACTIVITIES[k].en)}</label>`;
  return `<div class="acts">${shown.map(box).join('')}</div>${rest.length ? `<details class="more-acts"><summary>More kinds of work (${rest.length})</summary><div class="acts">${rest.map(box).join('')}</div></details>` : ''}`;
}

export function dashboard({ company, meetings, recs, form, flags, adminUrl, notice = '', who = { role: 'owner' }, foremen = [], coverage = null }) {
  const owner = who.role === 'owner';
  const visibleNote = flags.limited ? `<p class="small">Free plan shows your last ${flags.freeLimit} meetings. <a href="#upgrade">Upgrade</a> to keep your full history.</p>` : '';
  const recList = recs
    ? `<h2>Recommended talks for this week</h2>
<form method="post" action="/app/meetings" class="form">
<input type="hidden" name="trade" value="${esc(form.trade)}">
${form.activities.map((a) => `<input type="hidden" name="activities" value="${esc(a)}">`).join('')}
<fieldset class="choices">${recs.slice(0, 5).map((r, i) => `<label class="choice"><input type="radio" name="talk" value="${r.talk.slug}" ${i === 0 ? 'checked' : ''}>
<strong>${esc(r.talk.en.title)}</strong> <span class="es">${esc(r.talk.es.title)}</span>${r.recent ? ' <em class="tag">had recently</em>' : ''}${r.actHits ? ' <em class="tag ok">matches your work</em>' : ''}</label>`).join('')}</fieldset>
<label>Date <input type="date" name="date" value="${esc(form.date)}" required></label>
<label>Job site <input name="site" maxlength="120" value="${esc(form.site)}" placeholder="e.g. 412 Oak St reroof"></label>
<label>Led by <input name="leader" maxlength="80" value="${esc(form.leader)}" placeholder="Foreman name"></label>
${flags.ai ? `<label>Notes for tailoring (optional) <textarea name="notes" maxlength="500" placeholder="e.g. 8/12 pitch, two new guys, power line on the north side"></textarea></label>
<label class="inline"><input type="checkbox" name="tailor" value="1" checked> Add a "this week on our job" intro and questions (EN + ES)</label>` : ''}
<button class="btn" type="submit">Create meeting and sign-in link</button>
</form>`
    : '';
  const body = `${demoBanner(company)}${notice ? `<p class="notice">${esc(notice)}</p>` : ''}
<h1>${esc(company.name)}</h1>
${owner ? `<details class="login"><summary>Your login link (save it)</summary><p class="small">Open this link on any device to get back to your account. Keep it private.</p><input readonly value="${esc(adminUrl)}" onclick="this.select()"></details>` : `<p class="small">Signed in as foreman <strong>${esc(who.foreman.name)}</strong>. You see your own meetings.</p>`}
<section class="card" id="plan">
<h2>Plan this week's talk</h2>
<form method="get" action="/app" class="form">
<label>Trade <select name="trade">${Object.entries(TRADES).map(([k, v]) => `<option value="${k}" ${form.trade === k ? 'selected' : ''}>${esc(v.en)}</option>`).join('')}</select></label>
<fieldset><legend>What's the crew doing this week?</legend>${activityPicker(form)}</fieldset>
<button class="btn" type="submit" name="go" value="1">Recommend a talk</button>
</form>
${recList}
</section>
${coverage ? `<section class="card" id="coverage">
<h2>Last 8 weeks by crew</h2>
<p class="small">Washington requires crew safety meetings at least weekly; California at least every 10 working days. Check your state's rule.</p>
<div class="cov-wrap"><table class="list cov"><thead><tr><th>Crew</th>${coverage[0].cells.map((c) => `<th title="Week of ${esc(c.week)}">${esc(c.week.slice(5))}</th>`).join('')}<th>Last</th></tr></thead><tbody>
${coverage.map((r) => `<tr><td>${esc(r.crew.name)}</td>${r.cells.map((c) => `<td class="${c.count ? 'yes' : 'no'}">${c.count ? '✓' : '–'}</td>`).join('')}<td><span class="st st-${r.status}">${r.daysSince === null ? 'never' : r.daysSince === 0 ? 'today' : `${r.daysSince}d ago`}</span></td></tr>`).join('')}
</tbody></table></div>
</section>` : ''}
<section>
<h2>Meetings</h2>
${meetings.length ? `<table class="list"><thead><tr><th>Date</th><th>Talk</th><th>Site</th>${owner ? '<th>Crew</th>' : ''}<th>Signed</th></tr></thead><tbody>
${meetings.map((m) => `<tr><td>${esc(m.meeting_date)}</td><td><a href="/app/meetings/${m.id}">${esc(TALKS.find((x) => x.slug === m.talk_slug)?.en.title || m.talk_slug)}</a></td><td>${esc(m.site)}</td>${owner ? `<td>${m.foreman_id ? esc(m.foreman_name || '(removed)') : 'Owner'}</td>` : ''}<td>${m.signed}</td></tr>`).join('')}
</tbody></table>` : '<p>No meetings yet. Pick this week\'s work above to start one.</p>'}
${visibleNote}
<p class="small">${owner ? 'Weekly reminder: <a href="/app/email-preview">preview the Monday email</a> · <a href="/app/account">Account, billing and data</a>' : ''}</p>
<p>${owner && flags.csv ? '<a class="btn ghost" href="/app/export.csv">Export all records (CSV)</a>' : ''}</p>
</section>
${owner ? `<section class="card" id="crews">
<h2>Crews and foremen</h2>
<p>Give each foreman their own link. They run meetings for their crew and see only their own; you see everything here.</p>
${foremen.length ? `<ul class="foremen">${foremen.map((f) => `<li><strong>${esc(f.name)}</strong><input readonly value="${esc(f.url)}" onclick="this.select()" aria-label="Link for ${esc(f.name)}"><form method="post" action="/app/foremen/${f.id}/remove" onsubmit="return confirm('Turn off this foreman link? Their meetings stay in your records.')"><button class="btn ghost small-btn" type="submit">Turn off link</button></form></li>`).join('')}</ul>` : ''}
${flags.pro ? `<form method="post" action="/app/foremen" class="form inline-form"><label>Foreman name <input name="name" required maxlength="60" placeholder="e.g. Luis"></label><button class="btn" type="submit">Create foreman link</button></form>` : '<p class="small">Foreman links are part of the Crew plan.</p>'}
</section>` : ''}
${owner && flags.billing && company.plan !== 'pro' ? `<section id="upgrade" class="card hi"><h2>Upgrade to Crew — $24/mo</h2><p>Unlimited meetings and history, CSV export, and talks tailored to each week.</p><form method="post" action="/app/billing/checkout"><button class="btn" type="submit">Upgrade with Stripe</button></form></section>` : ''}
${!flags.billing ? '<p class="small">Billing is not configured on this server, so every feature is unlocked.</p>' : ''}`;
  return layout({ title: `${company.name} — ${BRAND}`, body, noindex: true });
}

export const demoBanner = (company) => (company?.is_demo ? `<p class="demo-banner">This is a sample account. Try signing in on your phone with the QR code. <a href="/start">Start your own free →</a></p>` : '');

export function meetingPage({ meeting, talk, signatures, signUrl, qrSvg, photos = 0, company = null }) {
  const body = `${demoBanner(company)}<p class="crumbs"><a href="/app">← Meetings</a></p>
<h1>${esc(talk.en.title)}</h1>
<p>${esc(meeting.meeting_date)} · ${esc(meeting.site || 'No site')} · ${esc(meeting.leader || '')}</p>
<section class="card signin">
<h2>Crew sign-in / Firma del equipo</h2>
<div class="qr">${qrSvg}</div>
<p>Scan with the phone camera, or open: / Escanee con la cámara del celular, o abra:</p>
<p class="code"><a href="${esc(signUrl)}">${esc(signUrl)}</a></p>
<p>Code / Código: <strong class="big">${esc(meeting.sign_code)}</strong></p>
</section>
<section>
<h2>Signed (<span id="count">${signatures.length}</span>)</h2>
<p class="small noprint" id="live">This list updates on its own while the crew signs.</p>
<ul class="signed" id="signed" data-src="/app/meetings/${meeting.id}/signers.json">${signatures.map((s) => `<li>${esc(s.name)} <span class="small">${esc(s.signed_at)} · ${esc(s.lang.toUpperCase())}</span></li>`).join('')}</ul>
<p><a class="btn" href="/app/meetings/${meeting.id}/record">Print record with signatures</a> <a class="btn ghost" href="/app/meetings/${meeting.id}/print">Print talk + sign-in sheet with QR</a> <a class="btn ghost" href="/app?go=1#plan">Plan next week's talk</a></p>
</section>
<section class="card">
<h2>Paper sign-in sheet</h2>
<p>No phones or no signal? Print the <a href="/app/meetings/${meeting.id}/print">talk and sign-in sheet</a>, have the crew sign it, then take a photo of it here. It is attached to this meeting's record.</p>
<p class="small" id="photo-count">${photos} photo${photos === 1 ? '' : 's'} attached.</p>
<form id="photo-form" data-action="/app/meetings/${meeting.id}/photos"><label class="btn ghost">Take or choose photo<input type="file" accept="image/*" capture="environment" id="photo" hidden></label></form>
<p class="error" id="photo-err" hidden></p>
</section>
<details class="edit"><summary>Fix date, site or leader</summary>
<form method="post" action="/app/meetings/${meeting.id}/edit" class="form">
<label>Date <input type="date" name="date" value="${esc(meeting.meeting_date)}" required></label>
<label>Job site <input name="site" maxlength="120" value="${esc(meeting.site)}"></label>
<label>Led by <input name="leader" maxlength="80" value="${esc(meeting.leader)}"></label>
<p class="small">The talk and signatures can't be changed. The record notes when details were edited.</p>
<button class="btn" type="submit">Save</button></form></details>
<details><summary>Preview the talk</summary>${talkArticle(talk, 'en', meeting.tailoring, { headingTag: 'h2' })}</details>`;
  return layout({ title: `Meeting — ${talk.en.title}`, body, noindex: true, scripts: ['/static/meeting.js'] });
}

export function signPage({ meeting, talk, company, lang }) {
  const body = `<div class="sign-wrap">
<div class="lang-toggle" role="group" aria-label="Language"><button type="button" data-set-lang="en" class="${lang === 'en' ? 'on' : ''}">English</button><button type="button" data-set-lang="es" class="${lang === 'es' ? 'on' : ''}">Español</button></div>
<p class="small">${esc(company.name)} · ${esc(meeting.meeting_date)}${meeting.site ? ` · ${esc(meeting.site)}` : ''}</p>
<div class="both" data-current="${lang}">${talkArticle(talk, 'en', meeting.tailoring)}${talkArticle(talk, 'es', meeting.tailoring)}</div>
<form id="sign-form" class="form card" novalidate data-code="${esc(meeting.sign_code)}">
<h2><span data-l="en">Sign in</span><span data-l="es">Firme aquí</span></h2>
<label><span data-l="en">Your full name</span><span data-l="es">Su nombre completo</span><input name="name" required maxlength="80" autocomplete="name"></label>
<p class="small"><span data-l="en">Sign with your finger:</span><span data-l="es">Firme con el dedo:</span></p>
<canvas id="pad" class="pad" width="600" height="200" aria-label="Signature pad"></canvas>
<p><button type="button" class="btn ghost" id="clear"><span data-l="en">Clear</span><span data-l="es">Borrar</span></button></p>
<p class="small"><span data-l="en">By signing, I confirm I attended this safety talk and understood it.</span><span data-l="es">Al firmar, confirmo que asistí a esta charla de seguridad y la entendí.</span></p>
<p class="small"><span data-l="en">Your name and signature are saved for ${esc(company.name)}'s safety records. <a href="/privacy">Privacy</a></span><span data-l="es">Su nombre y firma se guardan en los registros de seguridad de ${esc(company.name)}. <a href="/privacy">Privacidad</a></span></p>
<p class="error" id="err" hidden></p>
<button class="btn" type="submit"><span data-l="en">Submit signature</span><span data-l="es">Enviar firma</span></button>
</form>
<div id="done" class="card ok" hidden><h2><span data-l="en">Thanks, you're signed in.</span><span data-l="es">Gracias, ya quedó registrado.</span></h2></div>
</div>`;
  return layout({ title: `${talk[lang].title} — ${company.name}`, lang, body, noindex: true, bodyClass: `signing lang-${lang}`, scripts: ['/static/sign.js'] });
}

export function simplePage(title, msg, status = '') {
  return layout({ title, body: `<h1>${esc(title)}</h1><p>${esc(msg)}</p>${status}`, noindex: true });
}

export function schedulePage(k, lang, { baseUrl, year }) {
  const tr = TRADES[k];
  const who = tr.who[lang];
  const weeks = yearSchedule(k);
  const title = lang === 'es'
    ? `Calendario de charlas de seguridad de 52 semanas para ${who} (${year})`
    : `52-week toolbox talk schedule for ${who} (${year})`;
  const intro = lang === 'es'
    ? `Una charla por semana durante todo ${year}, con las charlas de calor en verano y de frío en invierno. Cada charla es gratis, se imprime en inglés y español, y cita la norma de OSHA.`
    : `One talk a week for all of ${year}, with heat talks in summer and cold talks in winter. Every talk is free, prints in English and Spanish, and cites the OSHA standard.`;
  const body = `<p class="crumbs"><a href="${tradeUrl(k, lang)}">${esc(lang === 'es' ? `Charlas para ${who}` : `Talks for ${who}`)}</a></p>
<h1>${esc(title)}</h1><p class="lede">${esc(intro)}</p>
<table class="list sched"><thead><tr><th>${lang === 'es' ? 'Semana' : 'Week'}</th><th>${lang === 'es' ? 'Lunes' : 'Monday'}</th><th>${lang === 'es' ? 'Charla' : 'Talk'}</th></tr></thead><tbody>
${weeks.map((w) => `<tr><td>${w.week}</td><td>${weekStart(year, w.week)}</td><td><a href="${talkUrl(w.talk, lang)}">${esc(w.talk[lang].title)}</a>${w.seasonal ? ` <em class="tag">${lang === 'es' ? 'temporada' : 'seasonal'}</em>` : ''}</td></tr>`).join('')}
</tbody></table>
<p class="cta-box">${lang === 'es'
    ? 'CrewTalk le sugiere la charla según el trabajo real de cada semana, no solo el calendario, y guarda las firmas de su equipo.'
    : 'CrewTalk picks each week\'s talk from the work you are actually doing, not just the calendar, and keeps your crew\'s signatures.'} <a class="btn" href="/start">${lang === 'es' ? 'Empezar gratis' : 'Start free'}</a></p>
<p><a href="${scheduleUrl(k, lang === 'es' ? 'en' : 'es')}" hreflang="${lang === 'es' ? 'en' : 'es'}">${t(lang, 'other')}</a></p>`;
  return layout({ title, desc: intro, lang, body, canonical: baseUrl + scheduleUrl(k, lang),
    alternates: [{ lang: 'en', href: baseUrl + scheduleUrl(k, 'en') }, { lang: 'es', href: baseUrl + scheduleUrl(k, 'es') }] });
}

// The schedule year shown on public pages: next year from November on.
export const scheduleYear = (d = new Date()) => (d.getUTCMonth() >= 10 ? d.getUTCFullYear() + 1 : d.getUTCFullYear());

export function monthPage(m, lang, { baseUrl }) {
  const name = lang === 'es' ? m.es : m.en;
  const talks = m.slugs.map((s) => TALKS.find((x) => x.slug === s));
  const title = lang === 'es' ? `Charlas de seguridad para ${name} (construcción, en español)` : `Toolbox talks for ${name} (construction, English & Spanish)`;
  const idx = MONTHS.indexOf(m);
  const prev = MONTHS[(idx + 11) % 12], next = MONTHS[(idx + 1) % 12];
  const label = (x) => (lang === 'es' ? x.es : x.en);
  const body = `<p class="crumbs"><a href="${lang === 'es' ? '/es/charlas' : '/talks'}">${t(lang, 'library')}</a></p>
<h1>${esc(title)}</h1><p class="lede">${esc(m.note[lang])}</p>
<ol class="talk-list">${talks.map((x) => `<li><a href="${talkUrl(x, lang)}">${esc(x[lang].title)}</a><span>${esc(x[lang].summary)}</span></li>`).join('')}</ol>
<p class="cta-box">${lang === 'es' ? 'Haga la charla de esta semana y que su equipo firme en el celular.' : 'Run this week\'s talk and have your crew sign in on their phones.'} <a class="btn" href="/start">${lang === 'es' ? 'Empezar gratis' : 'Start free'}</a></p>
<p>← <a href="${monthUrl(prev, lang)}">${esc(label(prev))}</a> · <a href="${monthUrl(next, lang)}">${esc(label(next))}</a> → · <a href="${monthUrl(m, lang === 'es' ? 'en' : 'es')}" hreflang="${lang === 'es' ? 'en' : 'es'}">${t(lang, 'other')}</a></p>`;
  return layout({ title, desc: m.note[lang], lang, body, canonical: baseUrl + monthUrl(m, lang),
    alternates: [{ lang: 'en', href: baseUrl + monthUrl(m, 'en') }, { lang: 'es', href: baseUrl + monthUrl(m, 'es') }] });
}

const GUIDE = {
  en: {
    title: 'How to run a toolbox talk (and is it required?)',
    desc: 'A 10-minute recipe for a toolbox talk your crew will actually listen to, what OSHA and state rules require, and how to keep a record that holds up.',
    steps: [
      ['Pick a topic that matches this week\'s work.', 'A ladder talk the week you are trenching teaches nothing. Look at the schedule: what is the riskiest thing the crew will do in the next few days?'],
      ['Keep it short: 10 to 15 minutes.', 'Cal/OSHA describes tailgate meetings as 10–15 minute on-the-job meetings. Short and frequent beats long and rare.'],
      ['Hold it at the work area, at the start of the shift.', 'Point at the real hazards: the open edge, the trench, the cord running through the doorway.'],
      ['Use a language everyone understands.', 'OSHA expects training to be given in a language and vocabulary workers understand. If half your crew is more comfortable in Spanish, give the talk in Spanish too.'],
      ['Make it a conversation.', 'Ask the discussion questions. Ask who has seen a close call. The crew knows where the hazards are; let them say it.'],
      ['Record it: date, topic, site, leader, and who attended.', 'Have each person sign. Washington requires minutes of crew safety meetings to be kept for at least one year. GCs and insurers ask for these records.'],
      ['Follow up.', 'If someone raised a problem (a broken ladder, a missing guardrail), fix it and say so at the next talk.'],
    ],
    faqTitle: 'Are toolbox talks required?',
    faq: [
      'Federal OSHA does not use the words "toolbox talk", but it does require construction employers to instruct each employee in recognizing and avoiding unsafe conditions and the regulations that apply to their work (29 CFR 1926.21(b)(2)). Many standards also require specific training (fall protection, scaffolds, ladders, silica and more).',
      'Some states require regular safety meetings by rule. California requires supervisors to hold "toolbox" or "tailgate" safety meetings with their crews at least every 10 working days (8 CCR 1509). Washington requires crew leader–crew safety meetings at the start of each job and at least weekly after that, with minutes kept for one year (WAC 296-155-110).',
      'A toolbox talk is not a substitute for required training or a competent person, but a signed record of regular talks is good evidence that instruction happened.',
    ],
    cta: 'CrewTalk picks the talk for your week, shows it in English and Spanish, and collects signatures on each worker\'s phone.',
    start: 'Start free', browse: 'Browse the free talks', other: 'Ver en español', sources: 'Sources',
  },
  es: {
    title: 'Cómo dar una charla de seguridad (y si es obligatoria)',
    desc: 'Una receta de 10 minutos para una charla de seguridad que su equipo sí escuche, qué piden OSHA y los estados, y cómo guardar un registro que sirva.',
    steps: [
      ['Escoja un tema que vaya con el trabajo de esta semana.', 'Una charla de escaleras la semana que van a excavar zanjas no enseña nada. Vea el plan: ¿qué es lo más peligroso que hará el equipo en los próximos días?'],
      ['Que sea corta: de 10 a 15 minutos.', 'Cal/OSHA describe las juntas de seguridad como reuniones de 10 a 15 minutos en la obra. Cortas y seguidas es mejor que largas y de vez en cuando.'],
      ['Hágala en el área de trabajo, al empezar el turno.', 'Señale los peligros reales: el borde abierto, la zanja, el cable que pasa por la puerta.'],
      ['Use un idioma que todos entiendan.', 'OSHA espera que la capacitación se dé en un idioma y vocabulario que los trabajadores entiendan. Si parte del equipo se siente más cómodo en inglés y parte en español, use los dos.'],
      ['Que sea una plática.', 'Haga las preguntas de discusión. Pregunte quién ha visto un casi-accidente. El equipo sabe dónde están los peligros; deje que lo digan.'],
      ['Regístrela: fecha, tema, obra, quién la dio y quiénes asistieron.', 'Que cada persona firme. Washington pide guardar las minutas de las juntas de seguridad por lo menos un año. Los contratistas generales y las aseguradoras piden estos registros.'],
      ['Dé seguimiento.', 'Si alguien mencionó un problema (una escalera rota, un barandal que falta), arréglelo y dígalo en la siguiente charla.'],
    ],
    faqTitle: '¿Son obligatorias las charlas de seguridad?',
    faq: [
      'OSHA federal no usa las palabras "charla de seguridad", pero sí exige que los empleadores de la construcción instruyan a cada empleado para reconocer y evitar condiciones inseguras y las reglas que aplican a su trabajo (29 CFR 1926.21(b)(2)). Muchas normas también exigen capacitación específica (protección contra caídas, andamios, escaleras, sílice y más).',
      'Algunos estados exigen juntas de seguridad por reglamento. California exige que los supervisores tengan juntas de seguridad ("toolbox" o "tailgate") con su equipo al menos cada 10 días hábiles (8 CCR 1509). Washington exige juntas de seguridad del jefe de cuadrilla con su equipo al inicio de cada trabajo y por lo menos cada semana, y guardar las minutas un año (WAC 296-155-110).',
      'Una charla de seguridad no reemplaza la capacitación obligatoria ni a la persona competente, pero un registro firmado de charlas frecuentes es buena prueba de que sí se dio la instrucción.',
    ],
    cta: 'CrewTalk escoge la charla de su semana, la muestra en inglés y español, y junta las firmas en el celular de cada trabajador.',
    start: 'Empezar gratis', browse: 'Ver las charlas gratis', other: 'View in English', sources: 'Fuentes',
  },
};
const GUIDE_SOURCES = [
  { label: '29 CFR 1926.21 — Safety training and education', url: 'https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.21' },
  { label: 'OSHA policy memo (Apr 28, 2010): training in a language employees understand', url: 'https://www.osha.gov/laws-regs/standardinterpretations/2010-04-28' },
  { label: 'Cal/OSHA: 8 CCR 1509 Injury and Illness Prevention Program (construction)', url: 'https://www.dir.ca.gov/title8/1509.html' },
  { label: 'Cal/OSHA: Tailgate/Toolbox Topics', url: 'https://www.dir.ca.gov/dosh/dosh_publications/Tailgate-Toolbox-Topics.pdf' },
  { label: 'Washington: WAC 296-155-110 Accident prevention program', url: 'https://app.leg.wa.gov/wac/default.aspx?cite=296-155-110' },
];
export { GUIDE_SOURCES };

export function guidePage(lang, { baseUrl }) {
  const g = GUIDE[lang];
  const body = `<h1>${esc(g.title)}</h1><p class="lede">${esc(g.desc)}</p>
<ol class="steps">${g.steps.map(([h, p]) => `<li><strong>${esc(h)}</strong><br>${esc(p)}</li>`).join('')}</ol>
<h2>${esc(g.faqTitle)}</h2>${g.faq.map((p) => `<p>${esc(p)}</p>`).join('')}
<section class="sources"><h2>${g.sources}</h2><ul>${GUIDE_SOURCES.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></section>
<p class="cta-box">${esc(g.cta)} <a class="btn" href="/start">${g.start}</a></p>
<p><a href="${lang === 'es' ? '/es/charlas' : '/talks'}">${g.browse}</a> · <a href="${guideUrl(lang === 'es' ? 'en' : 'es')}" hreflang="${lang === 'es' ? 'en' : 'es'}">${g.other}</a></p>
<p class="disclaimer">${t(lang, 'disclaimer')}</p>`;
  return layout({ title: g.title, desc: g.desc, lang, body, canonical: baseUrl + guideUrl(lang),
    alternates: [{ lang: 'en', href: baseUrl + guideUrl('en') }, { lang: 'es', href: baseUrl + guideUrl('es') }] });
}

export function accountPage({ company, flags, error = '' }) {
  const body = `<p class="crumbs"><a href="/app">← Back</a></p>
<h1>Account</h1>
${error ? `<p class="error">${esc(error)}</p>` : ''}
<section class="card"><h2>Plan</h2>
<p>${!flags.billing ? 'Billing is not configured on this server; every feature is unlocked.' : company.plan === 'pro' ? 'Crew plan ($24/mo).' : 'Free plan.'}</p>
${flags.billing && company.plan === 'pro' && company.stripe_customer ? '<form method="post" action="/app/billing/portal"><button class="btn ghost" type="submit">Manage billing (card, invoices, cancel)</button></form>' : ''}
${flags.billing && company.plan !== 'pro' ? '<form method="post" action="/app/billing/checkout"><button class="btn" type="submit">Upgrade to Crew — $24/mo</button></form>' : ''}
</section>
<section class="card"><h2>Your data</h2>
<p>${flags.csv ? '<a class="btn ghost" href="/app/export.csv">Download all records (CSV)</a>' : 'CSV export is part of the Crew plan. Printed records are available from each meeting.'}</p>
</section>
<section class="card"><h2>Delete account</h2>
<p>Permanently deletes your company, all meetings, signatures, paper sheet photos and foreman links. This cannot be undone. Download your records first.</p>
<form method="post" action="/app/account/delete" class="form">
<label>Type <strong>${esc(company.name)}</strong> to confirm <input name="confirm" required maxlength="100" autocomplete="off"></label>
<button class="btn danger" type="submit">Delete everything</button>
</form></section>`;
  return layout({ title: `Account — ${company.name}`, body, noindex: true });
}

export function legalPage(doc, { final = false } = {}) {
  const body = `${final ? '' : '<p class="demo-banner">DRAFT for legal review. Not yet in effect.</p>'}
<h1>${esc(doc.title)}</h1>
${doc.sections.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join('')}`;
  return layout({ title: `${doc.title} — ${BRAND}`, body, noindex: !final });
}
export { TERMS, PRIVACY };

// One-page counter flyer (letter size), EN + ES, QR to /go (this month's free talks).
export function flyerPage({ qrSvg, shortUrl }) {
  const body = `<div class="flyer">
<p class="noprint"><button class="btn" onclick="window.print()">Print / Imprimir</button> <span class="small">Letter size, one page. Print a stack for the counter.</span></p>
<h1>Free safety talks for your crew<br><span>Charlas de seguridad gratis para su equipo</span></h1>
<div class="flyer-grid">
<div>
<p class="big-line">English + Español, side by side.</p>
<ul>
<li>A 10-minute talk for this week's work: roofs, ladders, trenches, heat, cold, concrete…<br><span>Una charla de 10 minutos para el trabajo de la semana.</span></li>
<li>Every point cites the OSHA rule it comes from.<br><span>Cada punto cita la norma de OSHA.</span></li>
<li>Print it, or have the crew sign in on their phones.<br><span>Imprímala, o que el equipo firme en el celular.</span></li>
</ul>
<p class="big-line">${TALKS.length} talks, including / ${TALKS.length} charlas, entre ellas:</p>
<p class="topics">${['ladder-safety', 'fall-protection', 'trenching-and-excavation', 'heat-illness-prevention', 'cold-stress', 'silica-dust-cutting-concrete', 'electrical-safety-cords-and-gfci', 'struck-by-vehicles-and-equipment'].map((s) => { const x = TALKS.find((y) => y.slug === s); return `${esc(x.en.title)} / <span>${esc(x.es.title)}</span>`; }).join('<br>')}</p>
</div>
<div class="flyer-qr"><div class="qr">${qrSvg}</div><p><strong>Scan for this month's free talks</strong><br>Escanee para las charlas gratis del mes</p><p class="small">${esc(shortUrl)}</p></div>
</div>
<p class="small flyer-foot">${BRAND} · Talks supplement, not replace, required training. · Las charlas complementan, no reemplazan, la capacitación obligatoria.</p>
</div>`;
  return layout({ title: `${BRAND} flyer`, body, noindex: true, bodyClass: 'print' });
}
