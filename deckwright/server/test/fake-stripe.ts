// A stand-in for Stripe's API and hosted Checkout page, for local runs and tests.
// The real stripe SDK talks to it (STRIPE_API_BASE), and it signs webhooks the way Stripe does.
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import Stripe from 'stripe';

export type FormValue = string | FormObject | FormValue[];
export interface FormObject {
  [key: string]: FormValue;
}

export interface FakeLineItem {
  price_data: {
    unit_amount: string;
    recurring?: { interval: string };
    product_data: { name: string };
  };
}

export interface FakeSession {
  id: string;
  object: 'checkout.session';
  mode: string;
  status: string;
  payment_status: string;
  customer_email?: string;
  customer_details?: { email?: string };
  metadata: FormObject;
  client_reference_id: string | null;
  success_url: string;
  cancel_url?: string;
  amount_total: number;
  url: string;
  customer: string | null;
  subscription: string | null;
  payment_intent: string | null;
  line_items: FakeLineItem[];
}

export interface FakeSubscription {
  id: string;
  object: 'subscription';
  status: string;
  customer: string;
  current_period_end: number;
}

export interface FakeCall {
  method: string | undefined;
  path: string;
  body: FormObject | null;
  auth: string | undefined;
}

export interface FakeStripeOptions {
  port?: number;
  webhookUrl: string;
  webhookSecret: string;
}

export interface FakeStripeHandle {
  server: http.Server;
  port: number;
  sessions: Map<string, FakeSession>;
  subs: Map<string, FakeSubscription>;
  calls: FakeCall[];
  emit: (type: string, object: object) => Promise<{ status: number; payload: string }>;
}

function parseForm(s: string): FormObject {
  const out: FormObject = {};
  for (const [k, v] of new URLSearchParams(s)) {
    const parts = k.replace(/\]/g, '').split('[');
    let o: FormObject | FormValue[] = out;
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      const nextIsIdx = !last && /^\d+$/.test(parts[i + 1]);
      if (Array.isArray(o)) {
        const idx = Number(p);
        if (last) o[idx] = v;
        else {
          const next = o[idx] ?? (nextIsIdx ? [] : {});
          o[idx] = next;
          o = next as FormObject | FormValue[];
        }
      } else {
        if (last) o[p] = v;
        else {
          const next = o[p] ?? (nextIsIdx ? [] : {});
          o[p] = next;
          o = next as FormObject | FormValue[];
        }
      }
    });
  }
  return out;
}

export function start({ port = 0, webhookUrl, webhookSecret }: FakeStripeOptions): Promise<FakeStripeHandle> {
  const sessions = new Map<string, FakeSession>();
  const subs = new Map<string, FakeSubscription>();
  const calls: FakeCall[] = [];
  const signer = new Stripe('sk_test_fake');
  let evn = 0;

  async function emit(type: string, object: object): Promise<{ status: number; payload: string }> {
    const payload = JSON.stringify({ id: 'evt_' + (++evn) + crypto.randomBytes(4).toString('hex'), object: 'event', type, data: { object } });
    const header = signer.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    const r = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': header }, body: payload });
    return { status: r.status, payload };
  }

  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : (c as Buffer));
    const body = Buffer.concat(chunks).toString();
    const url = new URL(req.url ?? '/', 'http://x');
    const send = (code: number, obj: unknown, type = 'application/json'): void => {
      res.writeHead(code, { 'Content-Type': type === 'text/html' ? 'text/html; charset=utf-8' : type });
      res.end(type === 'application/json' ? JSON.stringify(obj) : String(obj));
    };
    const addr = server.address() as AddressInfo;
    const base = `http://localhost:${addr.port}`;
    calls.push({ method: req.method, path: url.pathname, body: body ? parseForm(body) : null, auth: req.headers.authorization });
    if (!/^Bearer sk_test_/.test(req.headers.authorization || '') && url.pathname.startsWith('/v1/')) return send(401, { error: { message: 'bad key' } });
    let m: RegExpMatchArray | null;
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      const p = parseForm(body);
      const mode = typeof p.mode === 'string' ? p.mode : '';
      const successUrl = typeof p.success_url === 'string' ? p.success_url : '';
      const lineItems = Array.isArray(p.line_items) ? (p.line_items as unknown as FakeLineItem[]) : null;
      if (!mode || !successUrl || !lineItems) return send(400, { error: { message: 'missing params' } });
      const id = 'cs_test_' + crypto.randomBytes(8).toString('hex');
      const s: FakeSession = {
        id,
        object: 'checkout.session',
        mode,
        status: 'open',
        payment_status: 'unpaid',
        customer_email: typeof p.customer_email === 'string' ? p.customer_email : undefined,
        metadata: (p.metadata && typeof p.metadata === 'object' && !Array.isArray(p.metadata) ? p.metadata : {}),
        client_reference_id: typeof p.client_reference_id === 'string' ? p.client_reference_id : null,
        success_url: successUrl,
        cancel_url: typeof p.cancel_url === 'string' ? p.cancel_url : undefined,
        amount_total: +lineItems[0].price_data.unit_amount,
        url: `${base}/pay/${id}`,
        customer: null,
        subscription: null,
        payment_intent: null,
        line_items: lineItems,
      };
      sessions.set(id, s);
      return send(200, s);
    }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)$/))) { const s = sessions.get(m[1]); return s ? send(200, s) : send(404, { error: { message: 'no such session' } }); }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/subscriptions\/([^/]+)$/))) { const s = subs.get(m[1]); return s ? send(200, s) : send(404, { error: { message: 'no such sub' } }); }
    if (req.method === 'POST' && url.pathname === '/v1/billing_portal/sessions') {
      const p = parseForm(body);
      return send(200, { id: 'bps_1', url: `${base}/portal?customer=${String(p.customer || '')}&return=${encodeURIComponent(String(p.return_url || ''))}` });
    }
    if (req.method === 'GET' && url.pathname === '/portal') return send(200, `<!doctype html><meta name=viewport content="width=device-width"><h1>Stripe test billing portal</h1><p>Customer ${url.searchParams.get('customer')}</p><a href="${url.searchParams.get('return')}">Return</a>`, 'text/html');
    if ((m = url.pathname.match(/^\/pay\/([^/]+)$/))) {
      const s = sessions.get(m[1]);
      if (!s) return send(404, 'no session', 'text/plain');
      if (req.method === 'GET') {
        const li = s.line_items[0].price_data;
        return send(200, `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Stripe test checkout</title><body style="font:16px system-ui;max-width:420px;margin:24px auto;padding:0 16px"><p style="background:#635bff;color:#fff;padding:6px 10px;font-weight:700">TEST MODE · stand-in for Stripe Checkout</p><h2>${li.product_data.name}</h2><p style="font-size:32px;font-weight:800">$${(+li.unit_amount / 100).toFixed(2)}${s.mode === 'subscription' ? ' / month' : ''}</p><p>${s.customer_email || ''}</p><form method=post><input value="4242 4242 4242 4242" style="width:100%;font:18px system-ui;padding:10px" readonly><button style="margin-top:12px;width:100%;font:700 18px system-ui;padding:14px;background:#635bff;color:#fff;border:0">Pay</button></form><p><a href="${s.cancel_url}">Back</a></p></body>`, 'text/html');
      }
      s.status = 'complete';
      s.customer = 'cus_' + crypto.randomBytes(5).toString('hex');
      s.customer_details = { email: s.customer_email };
      if (s.mode === 'subscription') {
        const sub: FakeSubscription = { id: 'sub_' + crypto.randomBytes(6).toString('hex'), object: 'subscription', status: 'active', customer: s.customer, current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 };
        subs.set(sub.id, sub);
        s.subscription = sub.id;
        s.payment_status = 'paid';
      } else {
        s.payment_status = 'paid';
        s.payment_intent = 'pi_' + crypto.randomBytes(6).toString('hex');
      }
      if (url.searchParams.get('nowebhook') !== '1') await emit('checkout.session.completed', s);
      res.writeHead(303, { Location: s.success_url.replace('{CHECKOUT_SESSION_ID}', s.id) });
      res.end();
      return;
    }
    send(404, { error: { message: 'not faked: ' + req.method + ' ' + url.pathname } });
  });

  return new Promise((resolve) => server.listen(port, () => resolve({ server, port: (server.address() as AddressInfo).port, sessions, subs, calls, emit })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const { port } = await start({
    port: +(process.env.FAKE_STRIPE_PORT || 12111),
    webhookUrl: process.env.WEBHOOK_URL || 'http://localhost:8080/api/stripe/webhook',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test',
  });
  console.log('fake stripe on', port);
}
