'use strict';
// A stand-in for Stripe's API and hosted Checkout page, for local runs and tests.
// The real stripe SDK talks to it (STRIPE_API_BASE), and it signs webhooks the way Stripe does.
const http = require('http');
const crypto = require('crypto');
const Stripe = require('stripe');

function parseForm(s) {
  const out = {};
  for (const [k, v] of new URLSearchParams(s)) {
    const parts = k.replace(/\]/g, '').split('[');
    let o = out;
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      const nextIsIdx = !last && /^\d+$/.test(parts[i + 1]);
      if (last) o[p] = v; else o = o[p] = o[p] || (nextIsIdx ? [] : {});
    });
  }
  return out;
}

function start({ port = 0, webhookUrl, webhookSecret }) {
  const sessions = new Map(), subs = new Map(), calls = [];
  const signer = new Stripe('sk_test_fake');
  let evn = 0;
  async function emit(type, object) {
    const payload = JSON.stringify({ id: 'evt_' + (++evn) + crypto.randomBytes(4).toString('hex'), object: 'event', type, data: { object } });
    const header = signer.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    const r = await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': header }, body: payload });
    return { status: r.status, payload };
  }
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks).toString();
    const url = new URL(req.url, 'http://x');
    const send = (code, obj, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type === 'text/html' ? 'text/html; charset=utf-8' : type }); res.end(type === 'application/json' ? JSON.stringify(obj) : obj); };
    const base = `http://localhost:${server.address().port}`;
    calls.push({ method: req.method, path: url.pathname, body: body ? parseForm(body) : null, auth: req.headers.authorization });
    if (!/^Bearer sk_test_/.test(req.headers.authorization || '') && url.pathname.startsWith('/v1/')) return send(401, { error: { message: 'bad key' } });
    let m;
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      const p = parseForm(body);
      if (!p.mode || !p.success_url || !p.line_items) return send(400, { error: { message: 'missing params' } });
      const id = 'cs_test_' + crypto.randomBytes(8).toString('hex');
      const s = { id, object: 'checkout.session', mode: p.mode, status: 'open', payment_status: 'unpaid', customer_email: p.customer_email, metadata: p.metadata || {}, client_reference_id: p.client_reference_id || null, success_url: p.success_url, cancel_url: p.cancel_url, amount_total: +p.line_items[0].price_data.unit_amount, url: `${base}/pay/${id}`, customer: null, subscription: null, payment_intent: null, line_items: p.line_items };
      sessions.set(id, s);
      return send(200, s);
    }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)$/))) { const s = sessions.get(m[1]); return s ? send(200, s) : send(404, { error: { message: 'no such session' } }); }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/subscriptions\/([^/]+)$/))) { const s = subs.get(m[1]); return s ? send(200, s) : send(404, { error: { message: 'no such sub' } }); }
    if (req.method === 'POST' && url.pathname === '/v1/billing_portal/sessions') { const p = parseForm(body); return send(200, { id: 'bps_1', url: `${base}/portal?customer=${p.customer}&return=${encodeURIComponent(p.return_url)}` }); }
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
        const sub = { id: 'sub_' + crypto.randomBytes(6).toString('hex'), object: 'subscription', status: 'active', customer: s.customer, current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 };
        subs.set(sub.id, sub); s.subscription = sub.id; s.payment_status = 'paid';
      } else { s.payment_status = 'paid'; s.payment_intent = 'pi_' + crypto.randomBytes(6).toString('hex'); }
      if (url.searchParams.get('nowebhook') !== '1') await emit('checkout.session.completed', s);
      res.writeHead(303, { Location: s.success_url.replace('{CHECKOUT_SESSION_ID}', s.id) });
      return res.end();
    }
    send(404, { error: { message: 'not faked: ' + req.method + ' ' + url.pathname } });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, port: server.address().port, sessions, subs, calls, emit })));
}

module.exports = { start };

if (require.main === module) {
  start({ port: +(process.env.FAKE_STRIPE_PORT || 12111), webhookUrl: process.env.WEBHOOK_URL || 'http://localhost:8080/api/stripe/webhook', webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test' })
    .then(({ port }) => console.log('fake stripe on', port));
}
