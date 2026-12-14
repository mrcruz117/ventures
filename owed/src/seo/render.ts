import { AIRLINES, servesEurope } from '../data/airlines.ts';
import { airport } from '../data/airports.ts';
import { networkOf } from '../data/networks.ts';
import { REASONS } from '../rules/eu261.ts';
import { evaluate, money, USD_RATE } from '../rules/evaluate.ts';
import { greatCircleKm, inCA, inEU, inUK, inUS } from '../rules/geo.ts';
import type { Airline, Airport, Claim, Reason, Verdict, Zone } from '../rules/types.ts';
import { GUIDES, type Guide } from './guides.ts';
import { ROUTES } from './routes.ts';

export interface Page {
  path: string;
  html: string;
  title: string;
}

export interface SiteOptions {
  css: string;
  siteUrl: string;
  checkedOn: string;
}

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

const REGIME = { EU: 'EU 261', UK: 'UK 261', CA: 'Canada’s APPR', US: 'US DOT rules' } as const;
const ZONE_LABEL: Record<Zone, string> = {
  EU: 'a European airline',
  UK: 'a UK airline',
  CA: 'a Canadian airline',
  US: 'a US airline',
  X: 'any other airline'
};
const ZONE_EXAMPLES: Record<Zone, string[]> = { EU: ['LH', 'AF', 'FR'], UK: ['BA', 'VS', 'LS'], CA: ['AC', 'WS'], US: ['UA', 'DL', 'AA'], X: ['EK', 'QR', 'TK'] };

const depthOf = (path: string): number => path.split('/').filter(Boolean).length;
const rel = (from: string, to: string): string => `${'../'.repeat(depthOf(from))}${to}`;

function shell(o: SiteOptions, path: string, title: string, description: string, body: string, jsonld: object[] = []): Page {
  const canonical = `${o.siteUrl.replace(/\/$/, '')}/${path}`;
  const ld = jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replaceAll('<', '\\u003c')}</script>`).join('');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="claude:search" content="${esc(`${description} Part of Owed, a calm, minimal flight delay compensation checker.`)}">
<meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="article">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&display=swap" rel="stylesheet">
<style>${o.css}</style>${ld}</head><body><main>
<nav class="top"><a class="logo" href="${rel(path, 'index.html')}">Owed</a><a class="lk" href="${rel(path, 'rules/index.html')}">Your rights</a></nav>
${body}
</main>${footer(path)}</body></html>`;
  return { path: `${path}index.html`, html, title };
}

function footer(path: string): string {
  return `<footer class="foot"><p><a href="${rel(path, 'rules/index.html')}">Guides</a> · <a href="${rel(path, 'airlines/index.html')}">Airlines</a> · <a href="${rel(path, 'routes/index.html')}">Routes</a></p><p>Not legal advice. We help you write your own claim.</p></footer>`;
}

const cta = (path: string, hash: string, label = 'Check my flight'): string =>
  `<a class="b go" href="${rel(path, 'index.html')}${hash ? `#${hash}` : ''}">${esc(label)}</a>`;

function sample(origin: Airport, destination: Airport, airline: Airline, extra: Partial<Claim>): Verdict | undefined {
  const c: Claim = { origin, destination, stops: [], badLeg: 0, airline, date: '2026-11-20', what: 'delayed', arrival: '4to6', reason: 'tech', passengers: 1, ...extra };
  return evaluate(c)[0];
}

function cls(v: Verdict | undefined): string {
  if (!v || (v.total === 0 && !v.refund)) return 'amt no';
  if (v.total === 0) return 'amt ink';
  return 'amt';
}

function outcome(v: Verdict | undefined): string {
  if (!v || (v.total === 0 && !v.refund)) return 'No cash';
  if (v.total === 0) return 'Refund';
  return `${v.capOnly ? 'up to ' : ''}${money(v, v.perPerson)}`;
}

const repAirline = (z: Zone): Airline => {
  const code = ZONE_EXAMPLES[z][0] ?? '';
  return AIRLINES.find(a => a.code === code) ?? { code: '', name: 'Other', zone: z, slug: 'other' };
};

function homeZone(a: Airport): Zone {
  if (inEU(a.country)) return 'EU';
  if (inUK(a.country)) return 'UK';
  if (inCA(a.country)) return 'CA';
  if (inUS(a.country)) return 'US';
  return 'X';
}

export function routePage(o: SiteOptions, code: string): Page {
  const [f, t] = code.split('-');
  const from = airport(f ?? '');
  const to = airport(t ?? '');
  const path = `routes/${code.toLowerCase()}/`;
  const km = greatCircleKm(from, to);
  const groups = new Map<string, Zone[]>();
  const byZone = new Map<Zone, Verdict | undefined>();
  for (const z of ['EU', 'UK', 'CA', 'US', 'X'] as Zone[]) {
    const v = sample(from, to, repAirline(z), {});
    byZone.set(z, v);
    const key = v && v.total > 0 ? `${v.regime}|${v.perPerson}` : 'none';
    groups.set(key, [...(groups.get(key) ?? []), z]);
  }
  const rows = [...groups.entries()].map(([key, zones]) => {
    const v = byZone.get(zones[0] ?? 'X');
    const names = zones.length === 5 ? 'any airline' : zones.map(z => ZONE_LABEL[z]).join(', ').replace(/, ([^,]*)$/, ' or $1');
    return `<tr><td>On ${esc(names)}</td><td class="amt${key === 'none' ? ' no' : ''}">${key === 'none' ? 'Not covered' : esc(outcome(v))}</td><td>${key === 'none' ? '' : esc(v ? REGIME[v.regime] : '')}</td></tr>`;
  });
  const home = repAirline(homeZone(from) === 'X' ? homeZone(to) : homeZone(from));
  const sit: [string, Partial<Claim>][] = [
    ['3 to 4 hours late', { arrival: '3to4' }],
    ['4 hours or more late', { arrival: '4to6' }],
    ['Cancelled, you chose not to fly', { what: 'cancelled', notice: 'lt7', arrival: 'never' }],
    ['Bumped, arrived the next day', { what: 'bumped', arrival: '9plus' }]
  ];
  const sitRows = sit.map(([label, x]) => `<tr><td>${esc(label)}</td><td class="${cls(sample(from, to, home, x))}">${esc(outcome(sample(from, to, home, x)))}</td></tr>`).join('');
  const best = [...byZone.values()].filter((v): v is Verdict => !!v && v.total > 0).sort((a, b) => b.perPerson - a.perPerson)[0];
  const bump = best ? undefined : sample(from, to, home, { what: 'bumped', arrival: '9plus' });
  const heroCard = best
    ? `<div class="card hero"><div class="big"><span class="pre">up to</span>${esc(money(best, best.perPerson))}</div><p style="color:var(--soft);margin:0">per passenger for a 4+ hour delay</p></div>`
    : bump && bump.total > 0
      ? `<div class="card hero"><div class="big"><span class="pre">up to</span>${esc(money(bump, bump.perPerson))}</div><p style="color:var(--soft);margin:0">per passenger if you’re bumped. Delays pay no cash on this route, but a cancellation you don’t fly gets a full refund.</p></div>`
      : '';
  const usOnly = !best && homeZone(from) === 'US';
  const notes = usOnly
    ? ['US law pays no cash for delays, but if your flight is cancelled or 3+ hours late and you choose not to fly, you get a full cash refund.', 'Bumped against your will? You’re owed up to 400% of your one-way fare, the same day.', 'Many large US airlines promise meals and hotels when the delay is their fault. Ask at the desk.']
    : ['The delay that counts is how late you reached your final stop, when the doors opened.', `Connecting through a hub? The distance is still ${from.city} to your final stop, in a straight line.`, 'Bad weather or air traffic limits usually cancel the cash, but meals and a hotel are still owed in Europe and the UK.'];
  const title = `${from.city} to ${to.city} flight delayed or cancelled? Compensation`;
  const description = `${from.city} (${from.code}) to ${to.city} (${to.code}) is ${km.toLocaleString('en-US')} km. ${best ? `A delay of 3+ hours can pay up to ${money(best, best.perPerson)} per passenger.` : 'See which passenger rules cover it.'} Check your flight in 2 minutes.`;
  const body = `<h1>${esc(from.city)} to ${esc(to.city)}: late, cancelled or bumped?</h1>
${heroCard}
<p class="lede">${esc(from.code)} to ${esc(to.code)} is ${km.toLocaleString('en-US')} km in a straight line. ${groups.size > 1 ? 'What a 4+ hour delay pays per passenger depends on the airline:' : 'What a 4+ hour delay pays per passenger:'}</p>
<div class="card"><div class="scroll"><table class="t">${rows.join('')}</table></div></div>
${cta(path, `from-${from.code}-to-${to.code}`, `Check my ${from.code} to ${to.code} flight`)}
<h2>Example: ${esc(ZONE_LABEL[home.zone])} (${esc(home.name)})</h2><div class="card"><table class="t">${sitRows}</table><p class="law">Assumes a technical fault, which doesn’t excuse the airline. Per passenger.</p></div>
<h2>Good to know</h2><div class="card"><ul class="why">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
<p class="law">Rules checked ${esc(o.checkedOn)}. ${usOnly ? `<a href="${rel(path, 'rules/us-flight-refund-rules/index.html')}">US refund rules</a>` : `<a href="${rel(path, 'rules/flight-distance-bands/index.html')}">How distance sets the amount</a>`}</p></div>`;
  return shell(o, path, title, description, body, [faqLd([[`How much compensation for a delayed ${from.city} to ${to.city} flight?`, description]])]);
}

const STRENGTH_TEXT = { strong: 'Strong claim', likely: 'Good chance', longshot: 'Long shot', none: 'No cash' } as const;

export function airlinePage(o: SiteOptions, a: Airline): Page {
  const path = `airlines/${a.slug}/`;
  const europe = servesEurope(a);
  const network = networkOf(a.code);
  const usFlight = network.find(r => inUS(airport(r.slice(0, 3)).country));
  const usOnly = !europe && a.zone !== 'CA';
  const noCover = usOnly && !usFlight;
  const verdicts = (usOnly ? [] : network).map(r => {
    const [f, t] = r.split('-');
    const from = airport(f ?? '');
    const to = airport(t ?? '');
    return { from, to, v: sample(from, to, a, {}) };
  });
  const paying = verdicts.map(x => x.v).filter((v): v is Verdict => !!v && v.total > 0);
  let top = [...paying].sort((x, y) => y.perPerson * USD_RATE[y.currency] - x.perPerson * USD_RATE[x.currency])[0];
  let heroCaption = `per passenger when ${/^[AEIOU]/i.test(a.name) ? 'an' : 'a'} ${esc(a.name)} flight is 4+ hours late`;
  const rows = verdicts
    .map(({ from, to, v }) => `<tr><td>${esc(from.city)} to ${esc(to.city)}</td><td class="${cls(v)}">${esc(v && v.total > 0 ? outcome(v) : 'Not covered')}</td><td>${esc(v && v.total > 0 ? REGIME[v.regime] : '')}</td></tr>`)
    .join('');
  let table = `<div class="card"><h3>Per passenger, for a 4+ hour delay</h3><div class="scroll"><table class="t">${rows}</table></div><p class="law">Assumes a technical fault. Rules checked ${esc(o.checkedOn)}.</p></div>`;
  if (usOnly && !usFlight) table = '';
  if (usOnly && usFlight) {
    const from = airport(usFlight.slice(0, 3));
    const to = airport(usFlight.slice(4));
    const sit: [string, Partial<Claim>][] = [
      ['4+ hours late, you still flew', {}],
      ['Cancelled, you chose not to fly', { what: 'cancelled', notice: 'lt7', arrival: 'never' }],
      ['Bumped, arrived the next day', { what: 'bumped', arrival: '9plus' }]
    ];
    const r2 = sit.map(([label, x]) => {
      const v = sample(from, to, a, x);
      return `<tr><td>${esc(label)}</td><td class="${cls(v)}">${esc(outcome(v))}</td></tr>`;
    }).join('');
    const bump = sample(from, to, a, { what: 'bumped', arrival: '9plus' });
    top = bump && bump.total > 0 ? bump : undefined;
    heroCaption = `per passenger if ${esc(a.name)} bumps you from a US flight`;
    table = `<div class="card"><h3>${esc(from.city)} to ${esc(to.city)}, from the US</h3><table class="t">${r2}</table><p class="law">US rules. Rules checked ${esc(o.checkedOn)}.</p></div>`;
  }
  const where: Record<Zone, string[]> = {
    EU: [`Every ${a.name} flight leaving the EU, Norway, Iceland or Switzerland.`, `Every ${a.name} flight into those countries from anywhere.`, `${a.name} flights leaving the UK, under UK 261.`],
    UK: [`Every ${a.name} flight leaving the UK, under UK 261.`, `Every ${a.name} flight into the UK from anywhere.`, `${a.name} flights leaving the EU, under EU 261.`],
    CA: europe
      ? [`Every ${a.name} flight to, from or within Canada, under the APPR.`, `${a.name} flights leaving the EU or UK, under EU 261 or UK 261.`]
      : [`Every ${a.name} flight to, from or within Canada, under the APPR.`, 'Delays pay only when the cause was within the airline’s control.'],
    US: europe
      ? [`${a.name} flights leaving the EU or UK, under EU 261 or UK 261.`, `Not ${a.name} flights from the US into Europe: those aren’t covered.`, 'Bumping and refunds on US flights, under DOT rules.']
      : [`${a.name} doesn’t fly to Europe, so EU and UK rules don’t come into play.`, 'Bumped against your will from a US flight: up to 400% of your one-way fare, capped at $2,150, the same day.', 'Cancelled or badly delayed and you choose not to fly: a full cash refund.'],
    X: europe
      ? [`${a.name} flights leaving the EU or UK, under EU 261 or UK 261.`, `Not ${a.name} flights into Europe from elsewhere.`, 'Flights to or from Canada, under the APPR.']
      : usFlight
        ? [`${a.name} doesn’t fly to Europe, so EU and UK rules don’t come into play.`, `${a.name} flights from the US: bumped against your will, up to $2,150, the same day.`, 'Cancelled or badly delayed from the US and you choose not to fly: a full cash refund.']
        : ['Leaving the EU, the UK or the US, or to or from Canada: covered. The checker works out what you’re owed.', `Most other ${a.name} flights: not covered by the rules we track.`, `Booked ${a.name} but flown by another airline? Check that airline instead.`]
  };
  const reasons: [Reason, string][] = [['tech', 'Technical problem'], ['crew', 'Crew shortage'], ['strike', 'Own staff strike'], ['knock', 'Late from an earlier flight'], ['weather', 'Bad weather'], ['atc', 'Air traffic control']];
  const reasonRows = reasons.map(([k, l]) => `<tr><td>${esc(l)}</td><td class="amt${REASONS[k].strength === 'longshot' || REASONS[k].strength === 'none' ? ' no' : ''}">${STRENGTH_TEXT[REASONS[k].strength]}</td></tr>`).join('');
  const regimes = usOnly && !usFlight ? 'the rules we cover' : a.zone === 'CA' ? (europe ? 'Canada’s APPR, EU 261 and UK 261' : 'Canada’s APPR') : !europe ? 'US rules' : a.zone === 'US' ? 'EU 261, UK 261 and US rules' : 'EU 261 and UK 261';
  const title = `${a.name} delayed or cancelled flight compensation`;
  const description = `${a.name} flight late, cancelled or overbooked? See what ${a.name} owes you under ${regimes}, and get your claim letter.`;
  const body = `<h1>${esc(a.name)} delayed or cancelled?</h1>
<p class="lede">${noCover ? `${esc(a.name)} is a non-European airline. Only its flights leaving the EU, the UK or the US, or flying to or from Canada, are covered.` : `What ${esc(a.name)} owes you depends on where the flight left from. ${esc(a.name)} is ${esc(ZONE_LABEL[a.zone].replace('any other', 'a non-European'))}.`}</p>
${top ? `<div class="card hero"><div class="big"><span class="pre">up to</span>${esc(money(top, top.perPerson))}</div><p style="color:var(--soft);margin:0">${heroCaption}</p></div>` : ''}
${usOnly && !top ? '' : table}
${cta(path, `airline-${a.code}`, `Check my ${a.name} flight`)}
<h2>Which ${esc(a.name)} flights are covered</h2><div class="card"><ul class="why">${where[a.zone].map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
${europe ? `<h2>The reason ${esc(a.name)} gave</h2><div class="card"><table class="t">${reasonRows}</table><p class="law">How European and UK courts treat each reason. <a href="${rel(path, 'rules/technical-problem-delay/index.html')}">Why technical faults don’t count</a></p></div>` : ''}`;
  return shell(o, path, title, description, body);
}

function faqLd(faq: [string, string][]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  };
}

export function guidePage(o: SiteOptions, g: Guide): Page {
  const path = `rules/${g.slug}/`;
  const body = `<h1>${esc(g.h1)}</h1>
<div class="card hero"><div class="big">${esc(g.figure.value)}</div><p style="color:var(--soft);margin:0">${esc(g.figure.caption)}</p></div>
<div class="card"><ul class="why">${g.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
${cta(path, '')}
<h2>Questions</h2>${g.faq.map(([q, a]) => `<div class="card faq"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('')}
<p class="src">Sources: ${g.sources.map(s => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(' · ')}. Checked ${esc(o.checkedOn)}.</p>`;
  return shell(o, path, g.title, g.description, body, [faqLd(g.faq)]);
}

function indexPage(o: SiteOptions, path: string, title: string, h1: string, description: string, links: [string, string, string][]): Page {
  const body = `<h1>${esc(h1)}</h1><p class="lede">${esc(description)}</p><div class="links">${links
    .map(([href, label, sub]) => `<a class="b" href="${rel(path, href)}">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</a>`)
    .join('')}</div>`;
  return shell(o, path, title, description, body);
}

export function sitePages(o: SiteOptions): Page[] {
  const routes = ROUTES.map(r => routePage(o, r));
  const airlines = AIRLINES.map(a => airlinePage(o, a));
  const guides = GUIDES.map(g => guidePage(o, g));
  const idx = [
    indexPage(o, 'rules/', 'Flight passenger rights guides', 'Your rights when a flight goes wrong', 'Plain answers on EU 261, UK 261, Canada’s APPR and US rules.', GUIDES.map(g => [`rules/${g.slug}/index.html`, g.h1, ''])),
    indexPage(o, 'airlines/', 'Flight compensation by airline', 'What your airline owes you', 'Pick your airline to see which of its flights are covered and what they pay.',
      [...AIRLINES].sort((a, b) => a.name.localeCompare(b.name)).map(a => [`airlines/${a.slug}/index.html`, a.name, ''])),
    indexPage(o, 'routes/', 'Flight compensation by route', 'Popular routes', 'What a late, cancelled or overbooked flight pays on busy routes.',
      ROUTES.map(r => {
        const [f, t] = r.split('-');
        const from = airport(f ?? '');
        const to = airport(t ?? '');
        return [`routes/${r.toLowerCase()}/index.html`, `${from.city} to ${to.city}`, `${from.code} → ${to.code}`];
      }))
  ];
  return [...guides, ...airlines, ...routes, ...idx];
}

export function sitemap(o: SiteOptions, pages: Page[]): string {
  const base = o.siteUrl.replace(/\/$/, '');
  const urls = ['', ...pages.map(p => p.path.replace(/index\.html$/, ''))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${esc(`${base}/${u}`)}</loc></url>`).join('\n')}\n</urlset>\n`;
}
