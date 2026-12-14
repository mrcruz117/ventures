import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { design } from '../app/engine.ts';
import type { DeckInput } from '../app/engine.ts';
import { sheets } from '../app/sheets.ts';
import { buildApp } from '../app/build.ts';

interface Field { src?: string; text?: string }
interface Jur {
  slug: string; name: string; state: string; stateName: string; region: string; code: string;
  permit: Field & { need?: string };
  frost: Field & { in?: number | null };
  snow: Field & { psf?: number | null; byElevation?: boolean };
  guard: Field & { in: number };
  live?: number; fit: 'ready' | 'with' | 'no'; fitText: string;
  asks?: [string, string, string?][]; notes?: string[]; alt?: string;
  apply: { t: string; url: string }; sources: Record<string, [string, string]>;
}
interface Cfg { domain: string; checked: string; [k: string]: unknown }
interface Preset { frost?: number; snow: number; state: string }
type Sheet = { id: string; svg: string };

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, 'dist');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8')) as Cfg;
const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jurisdictions.json'), 'utf8')) as Jur[];

const IRC_SRC = ['2021 International Residential Code, R312 guards (36 in. minimum) and R507 decks', 'https://codes.iccsafe.org/content/IRC2021P2/chapter-5-floors'];
const FROST_OPTS = [12, 18, 24, 30, 36, 42, 48, 54, 60];
const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c] ?? c);
const where = (j: Jur) => `${j.name}, ${j.state}`;

function validate() {
  const errs: string[] = [];
  const seen = new Set<string>();
  for (const j of J) {
    if (seen.has(j.slug)) errs.push(`${j.slug}: duplicate slug`);
    seen.add(j.slug);
    for (const k of ['permit', 'frost', 'snow', 'guard'] as const) {
      const f: Field & { in?: number | null; psf?: number | null; need?: string } = j[k];
      if (!f) { errs.push(`${j.slug}: missing ${k}`); continue; }
      const val = k === 'frost' || k === 'guard' ? f.in : k === 'snow' ? f.psf : f.need;
      const known = val != null && val !== 'unknown';
      if (known && !f.src) errs.push(`${j.slug}: ${k} has a value but no source`);
      if (f.src && f.src !== 'irc' && !j.sources[f.src]) errs.push(`${j.slug}: ${k} cites unknown source ${f.src}`);
      if (!known && !f.text) errs.push(`${j.slug}: ${k} is unconfirmed and needs a sentence saying so`);
    }
    if (!['ready', 'with', 'no'].includes(j.fit)) errs.push(`${j.slug}: fit must be ready, with or no`);
    for (const a of j.asks || []) if (!['set', 'you', 'pro'].includes(a[1])) errs.push(`${j.slug}: ask "${a[0]}" has bad owner`);
    if (!j.apply || !/^https:\/\//.test(j.apply.url)) errs.push(`${j.slug}: apply link`);
  }
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
}

function prefill(j: Jur): Preset {
  const f = j.frost.in;
  const frost = f == null ? undefined : FROST_OPTS.find((o) => o >= f) ?? 60;
  const s = j.snow.psf ?? 40;
  const snow = s <= 40 ? 40 : s <= 50 ? 50 : s <= 60 ? 60 : s <= 70 ? 70 : 80;
  const state = j.state === 'FL' ? 'FL' : j.state === 'CA' ? 'CA' : j.state === 'WA' ? 'WA' : '';
  return { frost, snow, state };
}

const SAMPLE: DeckInput = { width: 16, depth: 12, height: 48, attach: 'ledger', decking: 'composite', stairs: 'front', species: 'southernPine', soil: 2000, stairPos: 0.72, lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, deckX: 12, street: 'Sample St' } };
function sheetsFor(p: Preset): Sheet[] {
  const r = design({ ...SAMPLE, frost: p.frost, snow: p.snow, state: p.state });
  if (!r.ok) throw new Error('sample deck failed: ' + r.reason);
  return sheets(r, { project: "16' × 12' sample deck", date: 'Sample', preview: false });
}
const crop = (svg: string, vb: string) => svg.replace(/viewBox="[^"]*"/, `viewBox="${vb}"`).replace('class="sheet"', 'class="sheet" role="img" preserveAspectRatio="xMidYMid meet"');
const sectionCrop = (svg: string, f = 42) => crop(svg, `40 160 950 ${f > 48 ? 610 : 535}`);

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Archivo+Narrow:wght@400;700&display=swap" rel="stylesheet">';

function page({ file, title, desc, search, body, ld, bare }: { file: string; title: string; desc: string; search?: string; body: string; ld?: object[]; bare?: boolean }) {
  const depth = file.split('/').length - 1;
  const up = '../'.repeat(depth);
  const canon = cfg.domain + '/' + file.replace(/index\.html$/, '').replace(/\.html$/, '');
  const nav = bare
    ? `<header class="top"><a class="logo" href="${up}index.html">Deckwright</a><span class="tag">Deck plans for your permit</span><a class="cta" href="${up}app/index.html">Start free</a></header>`
    : `<header class="top"><a class="logo" href="${up}index.html">Deckwright</a><nav><a href="${up}permits/index.html">Permit rules by city</a><a href="${up}about-the-plans.html">What the plans are</a></nav><a class="cta" href="${up}app/index.html">Start free</a></header>`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="claude:search" content="${esc(search || desc)}">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canon)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${FONTS}
<link rel="stylesheet" href="${up}assets/site.css">
${(ld || []).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
${nav}
<main>
${body.replace(/\{\{up\}\}/g, up)}
</main>
<footer><div class="wrap"><p><b>Deckwright</b> draws deck plan sets from the deck tables in the 2021 International Residential Code. Your building department reviews them. They are not stamped by an engineer. <a href="${up}about-the-plans.html">What that means</a>.</p><p><a href="${up}permits/index.html">Permit rules by city</a> · <a href="${up}plans.html">Get plans</a> · <a href="${up}about-the-plans.html">What the plans are</a> · <a href="${up}app/sheds.html">Shed plans</a></p></div></footer>
<div id="zoom" hidden><button type="button" aria-label="Close">Close ×</button><div class="zin"></div><p>Drag to look around.</p></div>
<script>{const z=document.getElementById('zoom'),zi=z.querySelector('.zin');document.querySelectorAll('.strip figure svg,.draw figure svg').forEach(function(g){const f=g.closest('figure');f.classList.add('zoomable');f.setAttribute('tabindex','0');f.addEventListener('click',function(){zi.innerHTML='';zi.appendChild(g.cloneNode(true));z.hidden=false;document.body.style.overflow='hidden';zi.scrollLeft=0})});z.querySelector('button').addEventListener('click',function(){z.hidden=true;document.body.style.overflow=''});}</script>
<script>{document.querySelectorAll('a[data-j]').forEach(function(a){a.addEventListener('click',function(){try{localStorage.setItem('dw-j',a.dataset.j)}catch(e){}})});}</script>
</body>
</html>
`;
  write(file, html);
}
function write(file: string, s: string) {
  if (/\.html$/.test(file)) for (const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new vm.Script(m[1]); } catch (e) { throw new Error(`${file}: inline script does not parse: ${e instanceof Error ? e.message : String(e)}`); } }
  const p = path.join(OUT, file); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }

const FIT: Record<Jur['fit'], [string, string]> = {
  ready: ['Yes', 'You can submit a Deckwright set here.'],
  with: ['Mostly', 'A Deckwright set covers the drawings. You add one or two things yourself.'],
  no: ['No', 'A Deckwright set can\'t be submitted here as-is.']
};
const OWN: Record<string, string> = { set: 'In the set', you: 'You add', pro: 'Needs a pro' };
const srcName = (j: Jur, k: string) => k === 'irc' ? IRC_SRC[0] : j.sources[k][0];
const srcUrl = (j: Jur, k: string) => k === 'irc' ? IRC_SRC[1] : j.sources[k][1];
const cite = (j: Jur, k: string | undefined) => k ? `<a class="src" href="${esc(srcUrl(j, k))}" rel="nofollow">${k === 'irc' ? 'IRC' : 'Source'}</a>` : '';

function facts(j: Jur) {
  const live = j.live || 40;
  const items: [string, string, string | undefined, string | undefined][] = [
    [j.frost.in != null ? `${j.frost.in}″` : '?', 'Footing depth below grade', j.frost.src, j.frost.in == null ? j.frost.text : ''],
    [j.snow.psf != null ? `${j.snow.psf}<small> psf</small>` : '?', j.snow.byElevation ? 'Ground snow load, lowest elevations' : 'Ground snow load', j.snow.src, j.snow.psf == null ? j.snow.text : (j.snow.text || '')],
    [`${j.guard.in}″`, 'Guard height, decks over 30″', j.guard.src, ''],
    [`${live}<small> psf</small>`, 'Deck live load', j.live ? j.guard.src : 'irc', '']
  ];
  const isNa = (note: string | undefined) => /^Not (a factor|applicable)/.test(note || '');
  const shown = items.filter(([v, , , note]) => v !== '?' || isNa(note));
  const missing = items.filter(([v, , , note]) => v === '?' && !isNa(note)).map(([, l]) => ({ 'Footing depth below grade': 'footing depth', 'Ground snow load': 'ground snow load' } as Record<string, string>)[l] || l.toLowerCase());
  const tiles = `<div class="facts">${shown.map(([v, l, s, note]) => v === '?' ? `<div><b>n/a</b><span>${esc(l)}</span></div>` : `<div><b>${v}</b><span>${esc(l)}</span>${note ? `<em>${esc(note)}</em>` : ''}${cite(j, s)}</div>`).join('')}</div>`;
  const gap = missing.length ? `<p class="gapnote">${esc(j.name)}'s published rules don't give the ${missing.join(' or ')}. Ask the department, then set ${missing.length > 1 ? 'them' : 'it'} in the tool.</p>` : '';
  return tiles + gap;
}

function preset(j: Jur) {
  const f = j.frost.in != null, sn = j.snow.psf != null;
  if (f && sn) return `Footing depth and snow load are already set for ${esc(where(j))}.`;
  if (f) return `The ${j.frost.in}″ footing depth is already set. Confirm the snow load with ${esc(j.name)}.`;
  if (sn) return `The snow load is already set. Confirm the footing depth with ${esc(j.name)}.`;
  return `Confirm the footing depth and snow load with ${esc(j.name)}, then set them in the tool.`;
}

function cityPage(j: Jur, all: Jur[]) {
  const p = prefill(j);
  const sh = sheetsFor({ ...p, frost: p.frost ?? 24 });
  const sec = sectionCrop(sh.find((s) => s.id === 'S3')!.svg, p.frost);
  const [fv, fs2] = FIT[j.fit];
  const permitWord = ({ yes: 'Yes', unknown: 'Probably', no: 'No' } as Record<string, string>)[j.permit.need ?? ''];
  const others = all.filter((o) => o.slug !== j.slug);
  const near = others.filter((o) => o.region === j.region || o.state === j.state).concat(others.filter((o) => o.region !== j.region && o.state !== j.state)).slice(0, 6);
  const frostLine = j.frost.in != null ? `drawn to ${j.name}'s ${j.frost.in}″ footing depth` : `drawn at the 12″ code minimum until you confirm the local depth`;
  const cta = j.fit === 'no'
    ? (j.state === 'FL'
      ? `<section class="band dark"><div class="wrap"><h2>Not for sale in Florida yet</h2><p>Florida needs plans sealed by a Florida-licensed engineer or architect, and we won't sell a set that can't be submitted. We're looking at a version reviewed and sealed by a Florida-licensed engineer. Until then, the county's own checklist is linked below.</p><a class="btn" href="{{up}}permits/index.html">See where it works</a></div></section>`
      : `<section class="band dark"><div class="wrap"><h2>Not available in ${esc(j.name)} yet</h2><p>We'd rather tell you now than sell you a set the building department would turn away. Its own rules are linked below.</p><a class="btn" href="{{up}}permits/index.html">See where it works</a></div></section>`)
    : `<section class="band dark"><div class="wrap cta2"><div><h2>Start your ${esc(j.name)} plans</h2><p>${preset(j)} Enter your deck's size and height. Preview every sheet free. $79 for the set.</p></div><a class="btn red big" data-j="${j.slug}" href="{{up}}app/index.html?j=${j.slug}">Start my plans</a></div></section>`;
  const faq = [
    [`Do I need a permit for a deck in ${where(j)}?`, j.permit.text],
    [`How deep do deck footings need to be in ${where(j)}?`, j.frost.in != null ? `${j.frost.text} (${srcName(j, j.frost.src ?? '')}).` : j.frost.text],
    [`Can I draw my own deck plans for a permit in ${where(j)}?`, j.fitText]
  ];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Permit rules', 'permits/'], [j.stateName, 'permits/#' + j.state.toLowerCase()], [j.name, 'permits/' + j.slug]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: cfg.domain + '/' + u })) }
  ];
  const body = `
<section class="hero city"><div class="wrap">
  <p class="crumb"><a href="index.html">Permit rules</a> › <a href="index.html#${j.state.toLowerCase()}">${esc(j.stateName)}</a></p>
  <h1>Deck permits in ${esc(where(j))}</h1>
  <div class="answer"><b>Permit needed? ${permitWord}.</b> <span>${esc((j.permit.text ?? '').replace(/^(Yes|No)(?:[.,]\s+|\s+(?=(?:if|for|when|unless|except|on|in)\b))/, '').replace(/^./, (c) => c.toUpperCase()))}</span> ${cite(j, j.permit.src)}</div>
  ${j.state === 'FL' ? '' : facts(j)}
  ${j.fit !== 'no' ? `<div class="row"><a class="btn red big" data-j="${j.slug}" href="{{up}}app/index.html?j=${j.slug}">Draw my deck plans</a></div>` : ''}
</div></section>
${j.fit === 'no' || j.frost.in == null ? '' : `<section class="draw"><div class="wrap">
  <p class="foot"><b>${j.frost.in != null ? j.frost.in + '″' : '12″'}</b> <span>${j.frost.in != null ? 'footing depth in ' + esc(j.name) + ', drawn into every set' : 'code minimum. Confirm the local depth with ' + esc(j.name)}</span></p>
  <figure>${sec}<figcaption>Sample 16′ × 12′ deck, section sheet S3, ${esc(frostLine)}.</figcaption></figure>
</div></section>`}
<section class="band verdict v-${j.fit}"><div class="wrap">
  <p class="kick">Can you submit a Deckwright set here?</p>
  <h2>${fv}.</h2>
  <p>${esc(j.fitText.replace(/^(Yes|Mostly|No|Not yet)[.,] /, '').replace(/^./, (c) => c.toUpperCase()))}</p>
</div></section>
${j.alt ? `<section class="band alt"><div class="wrap"><h2>Check this first</h2><p>${esc(j.alt)}</p></div></section>` : ''}
${(j.asks || []).length || (j.notes || []).length ? `<section class="band"><div class="wrap">
  ${(j.asks || []).length ? `<h2>What ${esc(j.name)} asks for</h2>
  <p class="lead">From the published checklist, and who covers each item.</p>` : '<h2>Good to know</h2>'}
  <ul class="asks">${(j.asks || []).map(([t, o, s]) => `<li class="o-${o}"><span class="t">${esc(t)}</span><span class="o">${OWN[o]}<small>${esc(s)}</small></span></li>`).join('')}</ul>
  ${(j.notes || []).length ? `<ul class="notes">${j.notes!.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
</div></section>` : ''}
${cta}
<section class="band"><div class="wrap two">
  <div><h2>How to apply</h2><p><a class="btn" href="${esc(j.apply.url)}" rel="nofollow">${esc(j.apply.t)}</a></p><p class="small">Code: ${esc(j.code)}.</p></div>
  <div><h2>Sources</h2><ol class="srcs">${Object.values(j.sources).map(([t, u]) => `<li><a href="${esc(u)}" rel="nofollow">${esc(t)}</a></li>`).join('')}<li><a href="${IRC_SRC[1]}" rel="nofollow">${IRC_SRC[0]}</a></li></ol><p class="small">Read from the published pages on ${esc(cfg.checked)}. Where they don't give a number, the page says so. Rules change: confirm with ${esc(j.name)} before you build.</p></div>
</div></section>
<section class="band soft"><div class="wrap"><h2>Other places</h2><div class="chips">${near.map((o) => `<a href="${o.slug}.html">${esc(where(o))}</a>`).join('')}</div></div></section>`;
  page({
    file: `permits/${j.slug}.html`,
    title: `Deck permit in ${where(j)}: footing depth, drawings, rules`,
    desc: `Do you need a permit for a deck in ${where(j)}? ${j.permit.text} Footing depth, snow load, the drawings the ${/County/.test(j.name) ? 'county' : 'city'} asks for, with sources.`,
    search: `Deck permit guide for ${where(j)}: whether a permit is needed, local footing depth and snow load, and the drawings the building department asks for, each with its source. Leads into a deck plan tool with the local values pre-filled.`,
    body, ld
  });
}

const FEATURED = ['minneapolis-mn', 'philadelphia-pa', 'san-antonio-tx', 'columbus-oh', 'madison-wi', 'fort-collins-co'];

function directory() {
  const states = [...new Set(J.map((j) => j.state))].sort((a, b) => J.find((j) => j.state === a)!.stateName.localeCompare(J.find((j) => j.state === b)!.stateName));
  const body = `
<section class="hero"><div class="wrap">
  <h1>Deck permit rules, by city</h1>
  <p class="lead">What each building department asks for, its footing depth and snow load, and whether a Deckwright set can be submitted there. Every number links to the department's own page.</p>
  <label class="find"><span>Find your city or county</span><input id="q" type="search" placeholder="e.g. Minneapolis" autocomplete="off"></label>
</div></section>
<section class="band"><div class="wrap">
<p class="cnt" id="cnt">${J.length} places in ${states.length} states. Tap a state to open it.</p>
${states.map((s) => { const js = J.filter((j) => j.state === s); return `<details class="st" id="${s.toLowerCase()}"><summary><span>${esc(js[0].stateName)}</span><small>${js.length}</small></summary><ul class="dir">${js.map((j) => `<li data-n="${esc((j.name + ' ' + j.stateName + ' ' + j.state + ' ' + j.region).toLowerCase())}"><a href="${j.slug}.html"><b>${esc(j.name)}</b><span>${j.state === 'FL' ? 'Sealed plans required' : j.frost.in != null ? j.frost.in + '″ footings' : 'Footing depth not confirmed'}</span><i class="f-${j.fit}">${j.fit === 'no' ? (j.state === 'FL' ? 'Needs engineer' : 'Not yet') : { ready: 'Works here', with: 'Works, you add items' }[j.fit]}</i></a></li>`).join('')}</ul></details>`; }).join('')}
<p class="small">${J.length} places so far, read from published checklists. More are added from the same data file.</p>
</div></section>
<script>{const q=document.getElementById('q'),c=document.getElementById('cnt'),t=c.textContent;
function run(){const v=q.value.trim().toLowerCase();let n=0;document.querySelectorAll('.dir li').forEach(function(li){const h=v&&li.dataset.n.indexOf(v)<0;li.hidden=h;if(v&&!h)n++});document.querySelectorAll('.st').forEach(function(s){const any=!!s.querySelector('li:not([hidden])');s.hidden=v&&!any;if(v)s.open=any&&n<=40;});c.textContent=v?(n?n+' match'+(n>1?'es':''):'No match yet. Try your county, or check back: we add places every week.'):t;if(!v)document.querySelectorAll('.st').forEach(function(s){s.open=false})}
q.addEventListener('input',run);const h=location.hash.slice(1);if(h){const d=document.getElementById(h);if(d&&d.tagName==='DETAILS'){d.open=true;d.scrollIntoView()}}}</script>`;
  page({ file: 'permits/index.html', title: 'Deck permit rules by city and county', desc: 'Deck permit requirements, footing depths and snow loads for US cities and counties, each from the building department\'s own published pages.', body });
}

function sheetStrip(sh: Sheet[], ids: string[]) {
  const names: Record<string, string> = { A0: 'Site plan', A1: 'Deck plan', A2: 'Elevations', S1: 'Framing', S2: 'Foundation', S3: 'Section', D1: 'Details', D2: 'Schedules', M1: 'Materials', C1: 'Code checks' };
  return `<div class="strip" tabindex="0" aria-label="Sheets in the set">${ids.map((id) => `<figure>${sh.find((s) => s.id === id)!.svg.replace('class="sheet"', 'class="sheet" role="img"')}<figcaption><b>${id}</b> ${names[id]}</figcaption></figure>`).join('')}</div>`;
}

const PRICING = `
<section class="band" id="pricing"><div class="wrap">
  <h2>Pricing</h2>
  <div class="plans">
    <div class="plan"><p class="kick">Homeowner</p><b class="price">$79<small> one deck</small></b><ul class="ticks"><li>The full set for one deck, with your name and address on every sheet</li><li>Materials and cut list</li><li>Free redraw if your building department asks for changes</li></ul><a class="btn" href="{{up}}app/index.html">Start free</a></div>
    <div class="plan pro"><p class="kick">Deck builders</p><b class="price">$149<small> a month</small></b><ul class="ticks"><li>Unlimited sets, one per client, each with that client's name and address</li><li>Materials and cut list with every set</li><li>Free redraws when a department marks one up</li><li>Cancel any month</li></ul><a class="btn red" href="{{up}}app/index.html">Try a set free</a><p class="small">Pays for itself at the second deck in a month.</p></div>
  </div>
</div></section>`;

const HONEST = `
<section class="band honest" id="what"><div class="wrap two">
  <div><p class="kick">What you're buying</p><h2>Code tables, drawn properly. Not an engineer's stamp.</h2></div>
  <div><ul class="ticks">
    <li><b>Sized from the 2021 IRC deck tables.</b> Joists, beams, posts, footings and ledger bolts come from Section R507, the same tables the plan reviewer checks against.</li>
    <li><b>Reviewed by your building department.</b> Like any homeowner plan, it's approved or marked up by the city. If they ask for changes, we redraw free.</li>
    <li><b>No engineer's seal.</b> Most places don't require one for a simple deck. Where they do, like Florida, we say so before you pay.</li>
    <li><b>It refuses what the tables don't cover.</b> Very deep decks, snow over 70 psf: the tool tells you to get an engineer instead of drawing it.</li>
  </ul><a href="{{up}}about-the-plans.html">Read exactly what the plans are</a></div>
</div></section>`;

function home(sh: Sheet[]) {
  const body = `
<section class="hero home"><div class="wrap grid">
  <div class="copy">
    <h1>Deck plans your building department will read.</h1>
    <p class="lead">Enter the size and height. Deckwright sizes every joist, beam and footing from the code tables, set for your city, and draws a 10-sheet permit set. Preview free. $79 to download.</p>
    <div class="row"><a class="btn red big" href="app/index.html">Start my plans</a><a class="btn big" href="permits/index.html">Check my city's rules</a></div>
  </div>
  <figure class="shot"><img src="assets/hero-3d.jpg" alt="3D model of a 16 by 12 foot deck with stairs, built in the Deckwright tool" width="1080" height="756"></figure>
</div></section>
<section class="band"><div class="wrap">
  <h2>Three minutes, ten sheets</h2>
  <ol class="steps"><li><b>Size it</b><span>Width, depth, height, decking, stairs. The 3D model updates as you go.</span></li><li><b>Set your place</b><span>Footing depth and snow load for your city. Our city pages fill them in.</span></li><li><b>Download</b><span>Site plan, framing, footings, section, details, schedules, materials, code checks. 11×17 PDF.</span></li></ol>
  ${sheetStrip(sh, ['S1', 'S3', 'D1', 'A0', 'S2', 'C1'])}
  <p class="small">Real sheets from the tool, for a sample 16′ × 12′ deck. Swipe for more.</p>
</div></section>
<section class="band soft"><div class="wrap">
  <h2>Rules for your city, sourced</h2>
  <p class="lead">Footing depth, snow load, and exactly what the department asks for, with links to their own pages. Where our plans can't be used, the page says so.</p>
  <label class="find"><span>Find your city or county</span><input id="hq" type="search" placeholder="e.g. Minneapolis" autocomplete="off"></label>
  <ul class="dir hits" id="hits"></ul>
  <p><a class="btn" href="permits/index.html">All ${J.length} places, by state</a></p>
<script>{const P=${JSON.stringify(J.map((j) => [where(j), j.slug, j.stateName])).replace(/</g, '\\u003c')};const F=${JSON.stringify(FEATURED)};const q=document.getElementById('hq'),u=document.getElementById('hits');
const esc=function(x){return String(x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function show(L){u.innerHTML=L.map(function(p){return '<li><a href="permits/'+p[1]+'.html"><b>'+esc(p[0])+'</b></a></li>'}).join('')||'<li class="none">No match yet. <a href="permits/index.html">Browse by state</a>.</li>'}
function run(){const v=q.value.trim().toLowerCase();show(v?P.map(function(p){const t=(p[0]+' '+p[2]).toLowerCase();return [t.indexOf(v)===0?0:(' '+t).indexOf(' '+v)>=0?1:t.indexOf(v)>=0?2:9,p]}).filter(function(x){return x[0]<9}).sort(function(a,b){return a[0]-b[0]}).map(function(x){return x[1]}).slice(0,6):P.filter(function(p){return F.indexOf(p[1])>=0}))}
q.addEventListener('input',run);run();}</script>
</div></section>
${HONEST}
${PRICING}
<section class="band"><div class="wrap cta2"><div><p class="kick">Also new</p><h2>Shed plans, $49</h2><p>Same idea for a backyard shed: size it, see it in 3D, get the sheets.</p></div><a class="btn" href="app/sheds.html">Design a shed</a></div></section>
<section class="band dark"><div class="wrap cta2"><div><h2>Try it before you pay</h2><p>Every sheet previews free with a watermark.</p></div><a class="btn red big" href="app/index.html">Start my plans</a></div></section>`;
  page({
    file: 'index.html', title: 'Deckwright: deck plans for your permit application, $79',
    desc: 'Deck permit plans in about three minutes. Joists, beams and footings sized from the 2021 IRC deck tables, set to your city\'s footing depth and snow load. 10 sheets, $79.',
    search: 'Landing page for Deckwright, a tool that turns a deck\'s size and height into a 10-sheet permit plan set. Shows a 3D deck, real plan sheets, links to city permit pages, and plain wording on what the plans are.',
    body
  });
}

function adLanding(sh: Sheet[]) {
  const states = [...new Set(J.map((j) => j.stateName))].sort();
  const stateData: Record<string, { n: string; s: string; f: string; c: string }[]> = {};
  for (const j of J) (stateData[j.stateName] ||= []).push({ n: j.name, s: j.slug, f: j.fit, c: j.state.toLowerCase() });
  const body = `
<section class="hero ad"><div class="wrap grid">
  <div class="copy">
    <h1>Deck plans for your permit. $79, done tonight.</h1>
    <ul class="ticks short"><li>Framing, footings and ledger sized from the 2021 IRC deck tables</li><li>10 sheets the reviewer expects: site plan, framing, section, details</li><li>Free redraw if your city asks for changes</li></ul>
    <a class="btn red big" href="app/index.html">Design my deck free</a>
    <p class="small">Preview every sheet before you pay.</p>
  </div>
  <figure class="shot"><img src="assets/hero-3d.jpg" alt="3D model of a deck in the Deckwright tool" width="1080" height="756"></figure>
</div></section>
<section class="band check"><div class="wrap">
  <h2>Will it work where you live?</h2>
  <label class="find"><span>Your state</span><select id="st"><option value="">Choose a state</option>${states.map((s) => `<option>${esc(s)}</option>`).join('')}<option value="other">Somewhere else</option></select></label>
  <div id="ans" class="ans" aria-live="polite"></div>
</div></section>
<section class="band"><div class="wrap">
  <h2>What you get</h2>
  ${sheetStrip(sh, ['S1', 'S3', 'D1', 'A0', 'A2', 'D2'])}
  <p class="small">Real sheets for a sample 16′ × 12′ deck. Yours carry your size, address and name.</p>
</div></section>
${HONEST}
${PRICING}
<section class="band dark"><div class="wrap cta2"><div><h2>See your deck in 3D, free</h2><p>Pay only when the sheets look right.</p></div><a class="btn red big" href="app/index.html">Design my deck free</a></div></section>
<script>{const D=${JSON.stringify(stateData).replace(/</g, '\\u003c')};const st=document.getElementById('st'),ans=document.getElementById('ans');
const esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
st.addEventListener('change',function(){const v=st.value;if(!v){ans.innerHTML='';return}
if(v==='other'){ans.innerHTML='<p><b>Most likely yes.</b> Most US places use the IRC deck tables these plans are drawn from. A few need an engineer\\'s stamp, like Florida. Set your footing depth and snow load in the tool, and check your building department\\'s deck page.</p><a class="btn red" href="app/index.html">Design my deck free</a>';return}
if(v==='Florida'){ans.innerHTML='<p><b>Not as a permit set.</b> Florida counties require plans sealed by a licensed engineer or architect. We do not sell the set there yet. A version sealed by a Florida-licensed engineer is being looked at.</p>';return}
const L=D[v]||[];const ok=L.some(function(x){return x.f!=='no'});
ans.innerHTML='<p><b>'+(ok?'Likely yes.':'Not yet in '+esc(v)+'.')+'</b> '+(ok?'Places we\\'ve checked in '+esc(v)+':':'Here\\'s why:')+'</p><div class="chips">'+L.slice(0,6).map(function(x){return '<a href="permits/'+x.s+'.html">'+esc(x.n)+'</a>'}).join('')+(L.length>6?'<a href="permits/index.html#'+L[0].c+'">All '+L.length+' in '+esc(v)+'</a>':'')+'</div>'+(ok?'<a class="btn red" href="app/index.html">Design my deck free</a>':'');});}</script>`;
  page({ file: 'plans.html', bare: true, title: 'Deck plans for permit: $79, drawn to code tables', desc: 'Get permit deck plans tonight. Joists, beams and footings sized from the 2021 IRC deck tables. 10 sheets, free preview, $79.', search: 'Ad landing page for Deckwright deck permit plans: headline, 3D deck picture, a state picker that says whether the plans work there, real sample sheets, and what the plans are.', body });
}

function about() {
  const body = `
<section class="hero"><div class="wrap">
  <h1>What Deckwright plans are, and aren't</h1>
  <p class="lead">Plain answers, because these are plans for something people stand on.</p>
</div></section>
<section class="band"><div class="wrap qa">
  <h2>Where the sizes come from</h2>
  <p>Every joist, beam, post and footing size in the set is read from the deck tables of the 2021 International Residential Code, Section R507: joist spans (R507.6), beam spans (R507.5), post heights (R507.4), footing sizes (R507.3) and ledger fastener spacing (R507.9). These are prescriptive tables: the code says a deck built to them is acceptable without an engineer's calculations. Most US building departments use them, and their plan reviewers check deck drawings against them.</p>
  <h2>Who approves them</h2>
  <p>Your building department. You submit the set with your permit application, a plan reviewer checks it, and an inspector checks the build. That's the same path any homeowner-drawn deck plan takes. Approval is theirs to give, not ours to promise. If they mark it up, we redraw it free.</p>
  <h2>What they are not</h2>
  <p>They are not an engineer's design and carry no professional seal. Deckwright is not an engineering firm. When a place requires a seal (all of Florida, hot tubs in many counties, decks bigger or heavier than the tables cover), our city pages and the tool say so before you pay.</p>
  <h2>What the tool refuses to draw</h2>
  <p>Ground snow loads over 70 psf. Decks deeper than one joist span allows. Anything outside the tables. For those it tells you to hire an engineer.</p>
  <h2>What you're responsible for</h2>
  <p>Accurate measurements, your lot lines and setbacks, utilities (call 811 before digging), and building what's drawn. Lumber species and soil bearing must match what you select.</p>
</div></section>`;
  page({ file: 'about-the-plans.html', title: 'What Deckwright deck plans are, and aren\'t', desc: 'Deckwright plan sets are drawn from the 2021 IRC prescriptive deck tables and reviewed by your building department. They are not stamped by an engineer.', body });
}

async function patchApp() {
  const dst = path.join(OUT, 'app');
  await buildApp(dst);
  let html = fs.readFileSync(path.join(dst, 'index.html'), 'utf8');
  if (!html.includes('<script src="main.js"></script>')) throw new Error('app/index.html: main.js tag not found');
  const hdr = html.indexOf('<header>');
  if (hdr < 0) throw new Error('app/index.html: header not found');
  html = html.replace('<script src="main.js"></script>', '<script src="prefill.js"></script>\n<script src="main.js"></script>');
  html = html.replace(/<header><b>Deckwright<\/b>/, '<header><a href="../index.html" style="color:#fff;text-decoration:none"><b>Deckwright</b></a>');
  const FOOT: [RegExp, string] = [/Prototype\. Prices on the materials sheet are sample figures\./g, 'Material prices are rough estimates. Get a quote from your lumber yard.'];
  const CARD: [RegExp, string] = [/<div id="card" class="f"><span>Card<\/span><div class="cardbox">Secure card field loads here from the payment provider<\/div><\/div>/g, ''];
  const TEST: [RegExp, string] = [/Test mode\. No card is charged\./g, "You won't be charged in this preview."];
  html = html.replace(...FOOT).replace(...CARD).replace(...TEST);
  fs.writeFileSync(path.join(dst, 'index.html'), html);
  const shp = path.join(dst, 'sheds.html');
  if (fs.existsSync(shp)) fs.writeFileSync(shp, fs.readFileSync(shp, 'utf8').replace(...FOOT).replace(...CARD).replace(...TEST));
  const table: Record<string, unknown> = {};
  for (const j of J) {
    const p = prefill(j);
    table[j.slug] = { name: where(j), page: `../permits/${j.slug}.html`, values: p, frost: j.frost.in, snow: j.snow.psf, fit: j.fit };
  }
  write('app/prefill.js', `(function(){var T=${JSON.stringify(table)};var k=null;try{k=new URLSearchParams(location.search).get('j')}catch(e){}
if(!k){try{k=localStorage.getItem('dw-j')}catch(e){}}
var j=k&&T[k];if(!j)return;window.DW_PREFILL=j;
var n=0;(function w(){if(window.Deckwright&&Deckwright.prefill){try{Deckwright.prefill(j.values)}catch(e){}return}if(n++<150)setTimeout(w,100)})();
document.addEventListener('DOMContentLoaded',function(){var h=document.querySelector('header');if(!h)return;var b=document.createElement('div');
b.style.cssText='background:#111;color:#fff;padding:10px max(4vw,16px);font:600 15px/1.4 Archivo,Arial,sans-serif;border-bottom:1px solid #333;display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center';
var t=document.createElement('span');t.textContent='Set for '+j.name+': '+(j.frost!=null?j.frost+'\\u2033 footings':'footing depth not published, set yours')+', '+(j.snow!=null?j.snow+' psf snow':'snow load not published, 40 psf tables')+'.';
var a=document.createElement('a');a.href=j.page;a.textContent='Local rules';a.style.cssText='color:#ff6b81;font-weight:800';
b.appendChild(t);b.appendChild(a);h.insertAdjacentElement('afterend',b);});})();`);
}

function seo() {
  const urls = ['', 'plans', 'about-the-plans', 'permits/'].concat(J.map((j) => 'permits/' + j.slug));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(cfg.domain + '/' + u)}</loc><lastmod>${cfg.checked}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /plans\nSitemap: ${cfg.domain}/sitemap.xml\n`);
}

validate();
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, 'assets', f));
const base = sheetsFor({ frost: 30, snow: 40, state: '' });
home(base); adLanding(base); about(); directory();
for (const j of J) cityPage(j, J);
await patchApp(); seo();
console.log(`built ${J.length} city pages + 4 pages into ${OUT}`);
