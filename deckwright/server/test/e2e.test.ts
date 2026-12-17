import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { BuilderRecord, OrderRecord } from '../src/db.ts';
import type { create as createServer } from '../src/server.ts';
import type { FakeLineItem, FakeStripeHandle } from './fake-stripe.ts';

interface OutboxMail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface CheckoutApiResponse {
  ok?: boolean;
  redirect?: string;
  error?: string;
  florida?: boolean;
}

interface OrderInfoResponse {
  editable: boolean;
}

interface MeResponse {
  pro: { email: string; name: string | null; company: string | null; active: boolean } | null;
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-test-'));
let fake: FakeStripeHandle;
let app: Awaited<ReturnType<typeof createServer>>;
let base: string;

const DECK = { shape: 'rect', width: 16, depth: 12, height: 48, attach: 'ledger', decking: 'composite', stairs: 'front', species: 'southernPine', soil: 2000, frost: 36, snow: 40, state: '', lot: { street: 'Elm St' } };
const SHED = { width: 10, length: 12, pitch: '6', door: '48', load: 'S30', wind: '115', exposure: 'B', sdc: 'B', species: 'SPF', state: '' };

const post = (p: string, body: unknown, headers: Record<string, string> = {}) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const form = (p: string, body: Record<string, string>, headers: Record<string, string> = {}) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(body).toString() });
const outbox = (): OutboxMail[] => { const d = path.join(dataDir, 'outbox'); return fs.existsSync(d) ? fs.readdirSync(d).sort().map((f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')) as OutboxMail) : []; };
const pages = (buf: Buffer): number => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

async function pay(url: string, opts = ''): Promise<string> {
  const r = await fetch(url + opts, { method: 'POST', redirect: 'manual' });
  assert.equal(r.status, 303);
  const loc = r.headers.get('location');
  assert.ok(loc);
  return loc;
}

before(async () => {
  process.env.DECKWRIGHT_DOMAIN = '';
  process.env.DATA_DIR = dataDir;
  process.env.STRIPE_SECRET_KEY = 'sk_test_123';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_abc';
  process.env.OWNER_EMAIL = 'owner@example.com';
  const { open } = await import('../src/db.ts');
  const { start } = await import('./fake-stripe.ts');
  const port = await new Promise<number>((r) => { const s = http.createServer(); s.listen(0, () => { const p = (s.address() as AddressInfo).port; s.close(() => r(p)); }); });
  process.env.PORT = String(port);
  base = `http://localhost:${port}`;
  fake = await start({ webhookUrl: base + '/api/stripe/webhook', webhookSecret: process.env.STRIPE_WEBHOOK_SECRET });
  process.env.STRIPE_API_BASE = `http://localhost:${fake.port}`;
  const { create } = await import('../src/server.ts');
  app = await create({ db: open(dataDir) });
  await new Promise<void>((r) => app.server.listen(port, () => r()));
});
after(() => { app.server.close(); fake.server.close(); });

test('Florida is blocked by ZIP, by address and by the design', async () => {
  for (const b of [{ zip: '33101', addr: '1 Bay Rd' }, { zip: '43004', addr: '1 Bay Rd, Tampa, FL' }, { zip: '43004', addr: '1 Bay Rd', design: { ...DECK, state: 'FL' } }]) {
    const r = await post('/api/checkout', { kind: 'deck', name: 'Ann', email: 'a@x.co', design: DECK, ...b });
    assert.equal(r.status, 400);
    const j = (await r.json()) as CheckoutApiResponse;
    assert.equal(j.florida, true);
    assert.match(j.error || '', /Florida/);
  }
  assert.equal(fake.calls.filter((c) => c.path === '/v1/checkout/sessions').length, 0);
});

test('bad input is refused before Stripe', async () => {
  assert.equal((await post('/api/checkout', { kind: 'deck', name: 'Ann', addr: '1 Main', zip: 'abc', email: 'a@x.co', design: DECK })).status, 400);
  assert.equal((await post('/api/checkout', { kind: 'deck', name: 'Ann', addr: '1 Main', zip: '43004', email: 'nope', design: DECK })).status, 400);
  const r = await post('/api/checkout', { kind: 'deck', name: 'Ann', addr: '1 Main', zip: '43004', email: 'a@x.co', design: { ...DECK, height: 400 } });
  assert.equal(r.status, 400);
  assert.equal((await post('/api/checkout', { kind: 'deck' }, { Origin: 'https://evil.example' })).status, 403);
});

let deckOrder: string;
test('deck: checkout, pay, webhook, order page, server PDF, email', async () => {
  const r = await post('/api/checkout', { kind: 'deck', name: 'Ann Lee', addr: '12 Elm St, Columbus, OH', zip: '43004', email: 'ann@example.com', design: DECK });
  assert.equal(r.status, 200);
  const j = (await r.json()) as CheckoutApiResponse;
  const call = fake.calls.findLast((c) => c.path === '/v1/checkout/sessions');
  assert.ok(call?.body);
  assert.equal(call.body.mode, 'payment');
  const li = call.body.line_items as unknown as FakeLineItem[];
  assert.equal(li[0].price_data.unit_amount, '7900');
  assert.equal(call.body.customer_email, 'ann@example.com');
  assert.ok(j.redirect);
  const back = await pay(j.redirect);
  assert.match(back, /\/order\/[\w-]+\?session_id=cs_test_/);
  const m = back.match(/\/order\/([\w-]+)/);
  assert.ok(m);
  deckOrder = m[1];
  const page = await (await fetch(back)).text();
  assert.match(page, /Your deck plan set is ready/);
  assert.match(page, /Ann Lee/);
  assert.match(page, /\$79\.00/);
  const pdf = await fetch(`${base}/order/${deckOrder}/plans.pdf`);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  const buf = Buffer.from(await pdf.arrayBuffer());
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(pages(buf), 10);
  const mails = outbox();
  assert.ok(mails.some((m) => m.to === 'ann@example.com' && m.subject.includes('plan set') && m.text.includes(`/order/${deckOrder}`)));
  assert.ok(mails.some((m) => m.to === 'owner@example.com' && /New order DW-/.test(m.subject)));
  const again = outbox().length;
  await fetch(back);
  assert.equal(outbox().length, again, 'no second email on reload');
});

test('paid order page works even if the webhook is late', async () => {
  const r = await post('/api/checkout', { kind: 'deck', name: 'Bo', addr: '3 Oak Ave', zip: '55401', email: 'bo@example.com', design: DECK });
  const j = (await r.json()) as CheckoutApiResponse;
  assert.ok(j.redirect);
  const back = await pay(j.redirect, '?nowebhook=1');
  const page = await (await fetch(back)).text();
  assert.match(page, /plan set is ready/);
});

test('webhook rejects a bad signature and ignores repeats', async () => {
  const bad = await fetch(base + '/api/stripe/webhook', { method: 'POST', headers: { 'Stripe-Signature': 't=1,v1=00' }, body: '{}' });
  assert.equal(bad.status, 400);
  const s = [...fake.sessions.values()].find((x) => x.mode === 'payment' && x.status === 'complete');
  assert.ok(s);
  const a = await fake.emit('checkout.session.completed', s);
  assert.equal(a.status, 200);
});

test('unpaid order shows a waiting page and no PDF', async () => {
  const r = await post('/api/checkout', { kind: 'deck', name: 'Cy', addr: '9 Pine', zip: '80202', email: 'cy@example.com', design: DECK });
  await r.json();
  const o = app.db.prepare("SELECT * FROM orders WHERE name = 'Cy'").get() as unknown as OrderRecord;
  assert.match(await (await fetch(`${base}/order/${o.token}`)).text(), /Confirming your payment/);
  assert.equal((await fetch(`${base}/order/${o.token}/plans.pdf`)).status, 404);
});

test('shed: $49 checkout and a 9-sheet PDF', async () => {
  const r = await post('/api/checkout', { kind: 'shed', name: 'Dee', addr: '4 Birch Ln', zip: '97201', email: 'dee@example.com', design: SHED });
  assert.equal(r.status, 200);
  const call = fake.calls.findLast((c) => c.path === '/v1/checkout/sessions');
  assert.ok(call?.body);
  const li = call.body.line_items as unknown as FakeLineItem[];
  assert.equal(li[0].price_data.unit_amount, '4900');
  const j = (await r.json()) as CheckoutApiResponse;
  assert.ok(j.redirect);
  const back = await pay(j.redirect);
  const tok = back.match(/\/order\/([\w-]+)/)?.[1];
  assert.ok(tok);
  assert.match(await (await fetch(back)).text(), /Your shed plan set is ready/);
  const buf = Buffer.from(await (await fetch(`${base}/order/${tok}/plans.pdf`)).arrayBuffer());
  assert.equal(pages(buf), 9);
});

test('edit within 30 days makes a new revision; Florida edit refused', async () => {
  const info = (await (await fetch(`${base}/api/orders/${deckOrder}`)).json()) as OrderInfoResponse;
  assert.equal(info.editable, true);
  const edit = await fetch(`${base}/order/${deckOrder}/edit`);
  assert.match(await edit.text(), /dw-revise/);
  const r = await post(`/api/orders/${deckOrder}/revise`, { design: { ...DECK, width: 20 } });
  assert.equal(r.status, 200);
  const o = app.db.prepare('SELECT * FROM orders WHERE token = ?').get(deckOrder) as unknown as OrderRecord;
  assert.equal(o.revision, 2);
  assert.equal((JSON.parse(o.design) as { width: number }).width, 20);
  const pdf = await fetch(`${base}/order/${deckOrder}/plans.pdf`);
  assert.match(pdf.headers.get('content-disposition') || '', /-r2\.pdf/);
  assert.equal((await post(`/api/orders/${deckOrder}/revise`, { design: { ...DECK, state: 'FL' } })).status, 400);
  app.db.prepare('UPDATE orders SET edit_until = 1 WHERE token = ?').run(deckOrder);
  assert.equal((await post(`/api/orders/${deckOrder}/revise`, { design: DECK })).status, 400);
});

test('redraw request is stored and sent', async () => {
  const r = await form(`/order/${deckOrder}/redraw`, { note: 'Reviewer wants ledger flashing detail called out.' });
  assert.equal(r.status, 303);
  const loc = r.headers.get('location');
  assert.ok(loc);
  const page = await (await fetch(base + loc)).text();
  assert.match(page, /Got it/);
  assert.ok(outbox().some((m) => m.subject.startsWith('Redraw request DW-') && m.text.includes('ledger flashing')));
});

test('one-tap permit outcome is recorded', async () => {
  const r = await fetch(`${base}/order/${deckOrder}/outcome?r=approved`);
  assert.match(await r.text(), /Congratulations/);
  const row = app.db.prepare('SELECT answer FROM outcomes').get() as { answer: string } | undefined;
  assert.equal(row?.answer, 'approved');
  assert.equal((await fetch(`${base}/order/${deckOrder}/outcome?r=bogus`)).status, 404);
});

test('refund turns off the download', async () => {
  const o = app.db.prepare('SELECT * FROM orders WHERE token = ?').get(deckOrder) as unknown as OrderRecord;
  const res = await fake.emit('charge.refunded', { id: 'ch_1', object: 'charge', refunded: true, payment_intent: o.stripe_payment });
  assert.equal(res.status, 200);
  assert.equal((await fetch(`${base}/order/${deckOrder}/plans.pdf`)).status, 404);
  assert.match(await (await fetch(`${base}/order/${deckOrder}`)).text(), /refunded/);
});

test('builder plan: subscribe, sign in, make client sets, lapse, sign in by email', async () => {
  const r = await form('/api/pro/subscribe', { email: 'Crew@Builder.com', company: 'Ridge Decks' });
  assert.equal(r.status, 303);
  const call = fake.calls.findLast((c) => c.path === '/v1/checkout/sessions');
  assert.ok(call?.body);
  assert.equal(call.body.mode, 'subscription');
  const li = call.body.line_items as unknown as FakeLineItem[];
  assert.equal(li[0].price_data.unit_amount, '14900');
  assert.equal(li[0].price_data.recurring?.interval, 'month');
  const subLoc = r.headers.get('location');
  assert.ok(subLoc);
  const welcome = await pay(subLoc);
  const w = await fetch(welcome, { redirect: 'manual' });
  assert.equal(w.status, 303);
  const setCookie = w.headers.get('set-cookie');
  assert.ok(setCookie);
  const cookie = setCookie.split(';')[0];
  const me = (await (await fetch(base + '/api/me', { headers: { cookie } })).json()) as MeResponse;
  assert.equal(me.pro?.active, true);
  assert.equal(me.pro?.company, 'Ridge Decks');
  assert.match(await (await fetch(base + '/pro', { headers: { cookie } })).text(), /Ridge Decks/);
  const before = fake.calls.length;
  const issue = await post('/api/pro/issue', { kind: 'deck', name: 'Client One', addr: '77 Hill Rd', zip: '15213', design: DECK }, { cookie });
  assert.equal(issue.status, 200);
  const ij = (await issue.json()) as CheckoutApiResponse;
  assert.equal(fake.calls.length, before, 'no Stripe call for an included set');
  assert.ok(ij.redirect);
  assert.match(await (await fetch(base + ij.redirect)).text(), /Client One/);
  assert.equal((await post('/api/pro/issue', { kind: 'shed', name: 'C2', addr: '1 Gulf Blvd', zip: '33139', design: SHED }, { cookie })).status, 400);
  assert.equal((await post('/api/pro/issue', { kind: 'deck', name: 'C3', addr: 'x', zip: '15213', design: DECK })).status, 401);
  const portal = await fetch(base + '/pro/billing', { method: 'POST', redirect: 'manual', headers: { cookie } });
  assert.match(portal.headers.get('location') || '', /\/portal\?customer=cus_/);
  assert.ok(outbox().some((m) => m.to === 'crew@builder.com' && /Welcome/.test(m.subject)));
  const pro = app.db.prepare("SELECT * FROM pros WHERE email = 'crew@builder.com'").get() as unknown as BuilderRecord;
  await fake.emit('customer.subscription.deleted', { id: pro.stripe_sub, object: 'subscription', status: 'canceled' });
  assert.equal((await post('/api/pro/issue', { kind: 'deck', name: 'C4', addr: '1 A St', zip: '15213', design: DECK }, { cookie })).status, 402);
  app.db.prepare("UPDATE pros SET status = 'active' WHERE id = ?").run(pro.id);
  await form('/pro/login', { email: 'crew@builder.com' });
  const lastMail = outbox().findLast((m) => m.to === 'crew@builder.com');
  const link = lastMail?.text.match(/https?:\S+\/pro\/auth\?t=[\w-]+/)?.[0];
  assert.ok(link);
  const a = await fetch(link, { redirect: 'manual' });
  assert.equal(a.status, 303);
  assert.match(a.headers.get('set-cookie') || '', /dw_sid=/);
  assert.equal((await fetch(link, { redirect: 'manual' })).status, 400, 'link works once');
});

test('site pages get the real domain and legal links; apps are wired to the server', async () => {
  const home = await (await fetch(base + '/')).text();
  assert.ok(!home.includes('YOUR-DOMAIN'));
  assert.ok(home.includes(base + '/'));
  assert.match(home, /href="\/terms"/);
  assert.match(home, /<footer><div class="wrap">[\s\S]*class="dw-legal"[\s\S]*<\/div><\/footer>/);
  const sitemap = await (await fetch(base + '/sitemap.xml')).text();
  assert.ok(!sitemap.includes('YOUR-DOMAIN'));
  assert.ok(sitemap.includes(`<loc>${base}/</loc>`));
  const robots = await (await fetch(base + '/robots.txt')).text();
  assert.ok(!robots.includes('YOUR-DOMAIN'));
  assert.ok(robots.includes(`Sitemap: ${base}/sitemap.xml`));
  const appHtml = await (await fetch(base + '/app/index.html')).text();
  assert.match(appHtml, /<script src="shop.js"><\/script>/);
  assert.match(appHtml, /<footer>[\s\S]*class="dw-legal"[\s\S]*<\/footer>/);
  assert.ok(!/Prototype/.test(appHtml));
  assert.match(await (await fetch(base + '/app/sheds.html')).text(), /<script src="shop.js"><\/script>/);
  assert.match(await (await fetch(base + '/app/main.js')).text(), /DeckwrightPayments/);
  assert.match(await (await fetch(base + '/app/sheds.js')).text(), /DeckwrightPayments/);
  for (const p of ['/terms', '/refunds', '/plan-disclaimer', '/privacy']) assert.equal((await fetch(base + p)).status, 200);
  assert.equal((await fetch(base + '/../package.json')).status, 404);
});
