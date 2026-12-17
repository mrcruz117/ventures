import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';
import type { BuilderRecord, OrderRecord, RedrawRecord } from './db.ts';
import * as render from './render.ts';
import type { CleanDeckDesign, CleanDesign, CleanShedDesign } from './render.ts';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
const fmtDate = (t: number): string => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" rel="stylesheet">';

const CSS = `
.pg{padding-top:clamp(22px,5vw,48px);padding-bottom:40px}
.pg h1{font-size:clamp(30px,6vw,48px)}
.dark{background:#111;color:#fff;border-bottom:6px solid var(--red)}
.dark .lead,.dark .kick{color:#cfcfcf}
.dw-card{border:3px solid var(--line);padding:18px;margin:18px 0}
.dw-card h2{font-size:24px}
.dw-facts{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 16px;margin:0}
.dw-facts dt{color:var(--mut);font-weight:700;font-size:14px;padding-top:2px}
.dw-facts dd{margin:0;overflow-wrap:anywhere}
.dw-steps{counter-reset:s;list-style:none;padding:0;margin:0;display:grid;gap:12px}
.dw-steps li{counter-increment:s;display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;align-items:start}
.dw-steps li::before{content:counter(s);background:var(--red);color:#fff;font:800 18px/36px Archivo;text-align:center;height:36px}
.dw-sheet{border:2px solid var(--line);background:#fff;margin:16px 0 4px}
.dw-sheet svg{display:block;width:100%;height:auto}
.btn.full{width:100%}
.form{display:grid;gap:12px;max-width:520px}
.form label{display:grid;gap:4px;font-weight:700;font-size:14px;color:var(--mut)}
.form input,.form textarea{font:16px Archivo,Arial,sans-serif;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:10px;width:100%}
.form input{height:48px}
.form textarea{min-height:140px}
.err{color:var(--red);font-weight:700}
.okmsg{border-left:6px solid var(--ok,#0b6b3a);padding:8px 12px;background:var(--soft);font-weight:600}
.pill{display:inline-block;font-weight:800;font-size:13px;padding:3px 8px;background:var(--red);color:#fff;letter-spacing:.02em}
.pill.ok{background:#0b6b3a}
.dw-list{list-style:none;padding:0;margin:0;border-top:2px solid var(--line)}
.dw-list li{border-bottom:1px solid var(--line)}
.dw-list a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;padding:12px 0;text-decoration:none}
.dw-list b{overflow-wrap:anywhere}.dw-list span{color:var(--mut);font-size:14px}
.dw-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.price-big{font:800 clamp(48px,10vw,72px)/1 Archivo;font-stretch:112%}
.ticks{padding-left:20px;margin:10px 0}.ticks li{margin:4px 0}
.draft{background:#fff3c4;color:#111;border:3px solid #111;padding:12px 14px;font-weight:700;margin:0 0 18px}
.legal-doc{max-width:72ch}.legal-doc h2{font-size:24px;margin-top:28px}.legal-doc h3{font-size:19px;margin:20px 0 8px}
.legal-doc li{margin:6px 0}
.note{font-size:14px;color:var(--mut)}
@media(max-width:520px){.dw-two{grid-template-columns:1fr}}
.pg h1{overflow-wrap:anywhere}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--line:#3a3a3a;--soft:#1b1b1b}
:root:not([data-theme=light]) .dark{background:#161616}
:root:not([data-theme=light]) .dw-card{background:#141414;border:1px solid #333}
:root:not([data-theme=light]) .dw-sheet{border:8px solid #1e1e1e;outline:1px solid #3a3a3a}
:root:not([data-theme=light]) .btn:not(.red),:root:not([data-theme=light]) .form input,:root:not([data-theme=light]) .form textarea{border-color:#4a4a4a}
:root:not([data-theme=light]) .draft{background:#3a3000;color:#ffe9a6;border-color:#6b5a00}}
`;

interface ShellOptions {
  title: string;
  body: string;
  head?: string;
  desc?: string;
  keepRevise?: boolean;
}

function shell({ title, body, head = '', desc = '', keepRevise = false }: ShellOptions): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>${desc ? `<meta name="description" content="${esc(desc)}">` : ''}<meta name="robots" content="noindex">
${FONTS}<link rel="stylesheet" href="/assets/site.css"><style>${CSS}</style>${head}</head>
<body><header class="top"><a class="logo" href="/">Deckwright</a><nav><a href="/app/index.html">Deck plans</a><a href="/app/sheds.html">Shed plans</a><a href="/pro">For builders</a></nav></header>
${body}
${keepRevise ? '' : "<script>try{sessionStorage.removeItem('dw-revise')}catch(e){}</script>"}
<footer><div class="wrap"><p><b>Deckwright</b> draws deck and shed plan sets from the prescriptive tables in the 2021 International Residential Code. They are drawn to the code tables, not engineered, and not sealed by an engineer or architect. Your building department decides whether to approve them.</p>
<p class="dw-legal" style="font-size:14px"><a href="/terms">Terms of sale</a> · <a href="/refunds">Refunds and redraws</a> · <a href="/plan-disclaimer">What the plans are not</a> · <a href="/privacy">Privacy</a> · <a href="mailto:${esc(config.supportEmail)}">${esc(config.supportEmail)}</a></p></div></footer>
</body></html>`;
}

function describe(o: OrderRecord): { title: string; line: string; sheets: number } {
  if (o.kind === 'shed') {
    const d = JSON.parse(o.design) as CleanShedDesign;
    return { title: render.ftName('shed', d), line: `${d.pitch}:12 roof, ${d.door}" door`, sheets: 9 };
  }
  const d = JSON.parse(o.design) as CleanDeckDesign;
  return { title: render.ftName('deck', d), line: `${d.height}" high, ${d.attach === 'free' ? 'freestanding' : 'attached to the house'}, ${d.stairs === 'none' ? 'no stairs' : 'stairs'}`, sheets: 10 };
}

function thumb(o: OrderRecord): string {
  try {
    const d = JSON.parse(o.design) as CleanDesign;
    const list = render.sheets(o.kind, d, { project: render.ftName(o.kind, d), date: fmtDate(o.paid_at || o.created), preview: false, owner: o.name, address: o.addr });
    const s = list.find((x) => x.id === 'A1') || list[0];
    return s ? s.svg.replace(/<svg /, '<svg role="img" aria-label="Plan sheet preview" ') : '';
  } catch { return ''; }
}

export interface OrderPageOptions {
  sent: boolean;
  revised: boolean;
  redraws?: RedrawRecord[];
  pro: BuilderRecord | null | undefined;
}

export function order(o: OrderRecord, { sent, revised, redraws = [], pro }: OrderPageOptions): string {
  const d = describe(o);
  const ok = o.status === 'paid' || o.status === 'issued';
  const editable = ok && o.edit_until !== null && o.edit_until > Date.now();
  if (o.status === 'pending') {
    return shell({ title: `Order ${o.id}`, head: '<meta http-equiv="refresh" content="4">', body: `<section class="dark"><div class="wrap pg"><p class="kick">Order ${esc(o.id)}</p><h1>Confirming your payment…</h1><p class="lead">This takes a few seconds. The page refreshes by itself. If you closed the payment page without paying, nothing was charged.</p><div class="row"><a class="btn" style="background:transparent;color:#fff;border-color:#fff" href="/app/${o.kind === 'shed' ? 'sheds' : 'index'}.html">Back to my design</a></div></div></section>` });
  }
  if (!ok) {
    return shell({ title: `Order ${o.id}`, body: `<section class="wrap pg"><p class="kick">Order ${esc(o.id)}</p><h1>This order was refunded</h1><p class="lead">The plan set for this order is no longer available. Questions? <a href="mailto:${esc(config.supportEmail)}">${esc(config.supportEmail)}</a></p></section>` });
  }
  const until = editable && o.edit_until !== null ? fmtDate(o.edit_until) : null;
  const who = o.pro_id ? 'Client set' : `Order ${o.id}`;
  return shell({ title: `${d.title}: your plan set`, body: `
<section class="dark"><div class="wrap pg">
  <p class="kick">${esc(who)}${o.revision > 1 ? ` · revision ${o.revision}` : ''}</p>
  <h1>${revised ? 'Updated. ' : ''}Your ${o.kind === 'shed' ? 'shed' : 'deck'} plan set is ready</h1>
  <p class="lead">${esc(d.title)}, ${esc(d.line)}. ${d.sheets} sheets, 11×17, with ${esc(o.name)} and the site address on every sheet.</p>
  <div class="row"><a class="btn red big full" href="/order/${esc(o.token)}/plans.pdf" download>Download plan set (PDF)</a></div>
  ${o.email && !o.pro_id ? `<p class="small" style="color:#cfcfcf;margin-top:10px">We also emailed the link to ${esc(o.email)}. Keep it: this page is your copy.</p>` : ''}
  ${pro ? `<p class="small" style="margin-top:10px"><a style="color:#fff" href="/pro">Back to my builder dashboard</a></p>` : ''}
</div></section>
<section class="wrap" style="padding-top:8px">
  <div class="dw-sheet">${thumb(o)}</div>
  <p class="note">Sheet A1. Every sheet says it is drawn to the code tables, not engineered, not sealed.</p>
  <div class="dw-card"><h2>Next</h2><ol class="dw-steps">
    <li><span>Print at full size, 11×17, or attach the PDF to an online permit application.</span></li>
    <li><span>Submit it with your building department’s application form and fee. They review it and decide.</span></li>
    <li><span>If they ask for changes, send us their comments below. We redraw free.</span></li>
  </ol></div>
  <div class="dw-card"><h2>Order</h2><dl class="dw-facts">
    <dt>Plan</dt><dd>${esc(d.title)}</dd>
    <dt>Owner</dt><dd>${esc(o.name)}</dd>
    <dt>Site</dt><dd>${esc(o.addr)} ${esc(o.zip)}</dd>
    <dt>${o.pro_id ? 'Made' : 'Paid'}</dt><dd>${fmtDate(o.paid_at || o.created)}${o.pro_id ? ', included in the builder plan' : `, $${(o.amount / 100).toFixed(2)}`}</dd>
    <dt>Order</dt><dd>${esc(o.id)}</dd>
  </dl><p class="note" style="margin-top:10px">Name or address wrong? Email <a href="mailto:${esc(config.supportEmail)}?subject=${encodeURIComponent('Fix ' + o.id)}">${esc(config.supportEmail)}</a>.</p></div>
  ${editable ? `<div class="dw-card"><h2>Change the design</h2><p>Free until ${until}. Change the size, height, stairs or anything else, and get a fresh set for the same site.</p><a class="btn full" href="/order/${esc(o.token)}/edit">Edit my design</a></div>` : ''}
  <div class="dw-card" id="redraw"><h2>Building department asked for changes?</h2>
  ${sent ? `<p class="okmsg">Got it. We’ll reply within two business days${o.email && !o.pro_id ? ` at ${esc(o.email)}` : ''}.</p>` : ''}
  ${redraws.length ? `<p class="note">${redraws.length} request${redraws.length > 1 ? 's' : ''} sent, last on ${fmtDate(redraws[redraws.length - 1].created)}.</p>` : ''}
  <form class="form" method="post" action="/order/${esc(o.token)}/redraw"><label>Paste their comments, or describe what they asked for<textarea name="note" required maxlength="4000"></textarea></label><button class="btn red" type="submit">Request a free redraw</button></form>
  <p class="note" style="margin-top:10px">How redraws work: <a href="/refunds">refunds and redraws</a>.</p></div>
</section>` });
}

export function editHandoff(o: OrderRecord): string {
  const key = o.kind === 'shed' ? 'deckwright-shed' : 'deckwright';
  const app = o.kind === 'shed' ? '/app/sheds.html' : '/app/index.html';
  const ctx = { at: Date.now(), token: o.token, id: o.id, kind: o.kind, name: o.name, addr: o.addr, zip: o.zip, email: o.email || '', until: o.edit_until, pro: !!o.pro_id };
  return shell({ title: 'Opening your design', keepRevise: true, body: `<section class="wrap pg"><h1>Opening your design…</h1><p><a href="${app}">Continue</a></p></section>
<script>try{localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(o.design)});sessionStorage.setItem('dw-revise',${JSON.stringify(JSON.stringify(ctx))});}catch(e){}location.replace(${JSON.stringify(app)});</script>` });
}

export interface ProLandingOptions {
  error?: string;
  email?: string;
  name?: string | null;
  company?: string | null;
  stripe: boolean;
}

export function proLanding({ error, email = '', name = '', company = '', stripe }: ProLandingOptions): string {
  return shell({ title: 'Deckwright for deck builders: $149 a month', desc: 'Unlimited deck and shed plan sets for your clients. $149 a month. Cancel any month.', body: `
<section class="dark"><div class="wrap pg">
  <p class="kick">For deck builders</p>
  <h1>Plan sets for every client. $149 a month.</h1>
  <p class="lead">Draw the deck on your phone at the client’s house. Get the 10-sheet set with their name and address before you leave.</p>
</div></section>
<section class="wrap pg">
  <div class="dw-card"><div class="price-big">$149<small style="font-size:20px"> a month</small></div>
  <ul class="ticks"><li>Unlimited deck and shed sets, one per client project</li><li>Client’s name and site address on every sheet</li><li>Materials and cut list with every set</li><li>Free redraws when a department marks one up</li><li>Cancel any month, from your dashboard</li></ul>
  <p class="note">Pays for itself at the second deck in a month. Not for Florida projects: Florida needs sealed plans.</p></div>
  <div class="dw-card"><h2>Start</h2>
  ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
  <form class="form" method="post" action="/api/pro/subscribe">
    <label>Work email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
    <label>Company name, optional<input name="company" autocomplete="organization" value="${esc(company)}"></label>
    <input type="hidden" name="name" value="${esc(name)}">
    <button class="btn red big" type="submit"${stripe ? '' : ' disabled'}>Continue to payment</button>
    <p class="note">You pay on Stripe’s secure page. By continuing you agree to the <a href="/terms">terms of sale</a>.</p>
  </form></div>
  <p>Already a member? <a href="/pro/login">Email me a sign-in link</a></p>
</section>` });
}

export function proLogin({ error }: { error?: string }): string {
  return shell({ title: 'Sign in: Deckwright builder plan', body: `<section class="wrap pg"><h1>Sign in</h1><p class="lead">We’ll email you a link. No password.</p>
  ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
  <form class="form" method="post" action="/pro/login"><label>Email on your builder plan<input name="email" type="email" autocomplete="email" required></label><button class="btn red big" type="submit">Email me a sign-in link</button></form>
  <p style="margin-top:18px">Not a member? <a href="/pro">See the builder plan</a></p></section>` });
}

export function checkEmail(email: string, existing: boolean): string {
  return shell({ title: 'Check your email', body: `<section class="wrap pg"><h1>Check your email</h1><p class="lead">${existing ? 'You already have a builder plan. ' : ''}If ${esc(email)} has a builder plan, a sign-in link is on its way. It works once, for 30 minutes.</p><p><a href="/pro/login">Send another</a></p></section>` });
}

export function proDashboard(p: BuilderRecord, orders: OrderRecord[], active: boolean): string {
  const label = p.company || p.name || p.email;
  return shell({ title: 'Builder dashboard: Deckwright', body: `
<section class="dark"><div class="wrap pg">
  <p class="kick">Builder plan · <span class="pill ${active ? 'ok' : ''}">${active ? 'ACTIVE' : String(p.status).toUpperCase()}</span></p>
  <h1>${esc(label)}</h1>
  ${active ? `<p class="lead">Draw the client’s deck, then tap “Make client set”. It’s included.</p>
  <div class="dw-two" style="margin-top:16px"><a class="btn red big" href="/app/index.html">New deck set</a><a class="btn big" style="background:transparent;color:#fff;border-color:#fff" href="/app/sheds.html">New shed set</a></div>`
    : `<p class="lead">Your plan isn’t active, so new sets are paused. Your past sets still download.</p><form method="post" action="/pro/billing" class="row"><button class="btn red big" type="submit">Fix billing</button></form>`}
</div></section>
<section class="wrap pg">
  <h2>Client sets</h2>
  ${orders.length ? `<ul class="dw-list">${orders.map((o) => { const d = describe(o); return `<li><a href="/order/${esc(o.token)}"><b>${esc(o.name)}</b><span>${fmtDate(o.created)}</span><span>${esc(o.addr)}</span><span>${esc(d.title)}</span></a></li>`; }).join('')}</ul>` : '<p class="note">None yet. Your first one takes about three minutes.</p>'}
  <div class="row" style="margin-top:28px"><form method="post" action="/pro/billing"><button class="btn" type="submit">Billing and cancel</button></form><form method="post" action="/pro/logout"><button class="btn" type="submit">Sign out</button></form></div>
</section>` });
}

export function message(title: string, text: string): string {
  return shell({ title, body: `<section class="wrap pg"><h1>${esc(title)}</h1><p class="lead">${esc(text)}</p><p><a href="/">Deckwright home</a></p></section>` });
}

export const notFound = (): string => message('Not found', 'That link doesn’t match an order. Check the link in your email.');

export const LEGAL = {
  terms: 'terms-of-sale.md',
  refunds: 'refund-and-redraw-policy.md',
  'plan-disclaimer': 'plan-disclaimer.md',
  privacy: 'privacy-policy.md',
} as const;

function md(src: string): string {
  const inline = (s: string) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  const out: string[] = [];
  let list: { t: 'ol' | 'ul'; items: string[] } | null = null;
  let para: string[] = [];
  const flush = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
    if (list) { out.push(`<${list.t}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.t}>`); list = null; }
  };
  for (const line of src.split('\n')) {
    let m: RegExpMatchArray | null;
    if (/^<!--/.test(line)) continue;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) { flush(); const n = m[1].length; out.push(n === 1 ? `<h1>${inline(m[2])}</h1>` : `<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^\s*[-*]\s+(.*)/)) || (m = line.match(/^\s*\d+\.\s+(.*)/))) {
      const t = /^\s*\d/.test(line) ? 'ol' : 'ul';
      if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
      if (!list || list.t !== t) { flush(); list = { t, items: [] }; }
      list.items.push(m[1]);
      continue;
    }
    if (list && /^\s{2,}/.test(line)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

export function legal(_slug: string, file: string): string {
  const b = config.business;
  const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'legal', file), 'utf8')
    .replace(/\{\{COMPANY\}\}/g, b.name).replace(/\{\{STATE\}\}/g, b.state).replace(/\{\{ADDRESS\}\}/g, b.address)
    .replace(/\{\{EMAIL\}\}/g, config.supportEmail).replace(/\{\{SITE\}\}/g, config.publicUrl);
  const title = (src.match(/^#\s+(.*)/m) || [, 'Deckwright'])[1] ?? 'Deckwright';
  const banner = config.legalFinal ? '' : '<p class="draft">Draft for attorney review. Not yet final.</p>';
  return shell({ title: `${title}: Deckwright`, body: `<section class="wrap pg legal-doc">${banner}${md(src)}</section>` });
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export function orderEmail(o: OrderRecord, link: string): RenderedEmail {
  const d = describe(o);
  const editUntil = o.edit_until ?? o.created;
  const text = `Your ${o.kind} plan set is ready.

${d.title}, for ${o.name}, ${o.addr} ${o.zip}
Order ${o.id}

Download it any time: ${link}

Next:
1. Print at 11x17, or attach the PDF to an online permit application.
2. Submit it with your building department's application. They review it and decide.
3. If they ask for changes, send their comments from the order page. We redraw free.

Free design edits until ${fmtDate(editUntil)}.

These plans are drawn to the prescriptive tables of the 2021 IRC. They are not engineered and not sealed by an engineer or architect. Your building department decides on approval.

Questions: reply to this email or write ${config.supportEmail}.
Deckwright`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#111;max-width:560px">
<p style="font:800 22px Arial;margin:0 0 4px">Your ${o.kind} plan set is ready</p>
<p style="margin:0 0 16px;color:#555">${esc(d.title)} · ${esc(o.name)} · ${esc(o.addr)} ${esc(o.zip)} · ${esc(o.id)}</p>
<p><a href="${esc(link)}" style="display:inline-block;background:#e4002b;color:#fff;font-weight:800;padding:14px 22px;text-decoration:none">Open my plan set</a></p>
<ol><li>Print at 11×17, or attach the PDF to an online permit application.</li><li>Submit it with your building department’s application. They review it and decide.</li><li>If they ask for changes, send their comments from the order page. We redraw free.</li></ol>
<p>Free design edits until ${fmtDate(editUntil)}.</p>
<p style="font-size:13px;color:#555">Drawn to the prescriptive tables of the 2021 IRC. Not engineered. Not sealed by an engineer or architect. Your building department decides on approval.</p></div>`;
  return { subject: `Your Deckwright plan set (${o.id})`, text, html };
}

export function outcomeEmail(o: OrderRecord, base: string): RenderedEmail {
  const d = describe(o);
  const opts: [string, string][] = [['approved', 'Approved'], ['changes', 'They asked for changes'], ['denied', 'Turned down'], ['notyet', 'Haven’t applied yet']];
  const text = `Quick question about your ${d.title} plans (${o.id}): did your building department approve them? Tap one:\n\n${opts.map(([k, l]) => `${l}: ${base}?r=${k}`).join('\n')}\n\nOne tap, no form. If they asked for changes, we redraw free.\nDeckwright`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#111;max-width:560px"><p style="font:800 20px Arial">Did your permit go through?</p><p>${esc(d.title)}, order ${esc(o.id)}. One tap:</p>${opts.map(([k, l]) => `<p><a href="${esc(base)}?r=${k}" style="display:inline-block;border:2px solid #111;color:#111;font-weight:700;padding:10px 16px;text-decoration:none;min-width:240px">${l}</a></p>`).join('')}<p style="color:#555;font-size:14px">If they asked for changes, we redraw free.</p></div>`;
  return { subject: `Did your permit go through? (${o.id})`, text, html };
}

export function loginEmail(_p: BuilderRecord, link: string, welcome: boolean): RenderedEmail {
  const text = `${welcome ? 'Welcome to the Deckwright builder plan.\n\n' : ''}Sign in: ${link}\n\nThe link works once, for 30 minutes.\n\nDeckwright`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#111;max-width:560px">${welcome ? '<p style="font:800 22px Arial">Welcome to the builder plan</p>' : ''}<p><a href="${esc(link)}" style="display:inline-block;background:#e4002b;color:#fff;font-weight:800;padding:14px 22px;text-decoration:none">Sign in to Deckwright</a></p><p style="color:#555;font-size:14px">The link works once, for 30 minutes.</p></div>`;
  return { subject: welcome ? 'Welcome to Deckwright for builders' : 'Your Deckwright sign-in link', text, html };
}
