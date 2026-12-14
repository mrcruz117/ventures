'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Stripe = require('stripe');
const config = require('./config');
const render = require('./render');
const fl = require('./florida');
const mail = require('./email');
const pages = require('./pages');
const { serveStatic } = require('./static');

const now = () => Date.now();
const rid = (n = 24) => crypto.randomBytes(n).toString('base64url');
const orderId = (kind) => (kind === 'shed' ? 'DS-' : 'DW-') + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
const DAY = 86400000;

function makeStripe() {
  if (!config.stripeKey) return null;
  const opts = { maxNetworkRetries: 2 };
  if (config.stripeApiBase) {
    const u = new URL(config.stripeApiBase);
    Object.assign(opts, { host: u.hostname, port: +u.port || (u.protocol === 'https:' ? 443 : 80), protocol: u.protocol.replace(':', '') });
  }
  return new Stripe(config.stripeKey, opts);
}

async function create({ db, stripe = makeStripe() } = {}) {
  await render.load(config.srcDir);

  const send = (res, code, body, headers = {}) => {
    res.writeHead(code, { 'Cache-Control': 'no-store', ...headers });
    res.end(body);
  };
  const json = (res, code, obj) => send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json' });
  const html = (res, code, body, headers) => send(res, code, body, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  const redirect = (res, to, headers = {}) => send(res, 303, '', { Location: to, ...headers });

  const readBody = (req, limit = 256 * 1024) => new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
  const parse = (req, raw) => {
    const t = req.headers['content-type'] || '';
    const s = raw.toString('utf8');
    if (t.includes('application/json')) { try { return JSON.parse(s || '{}'); } catch { return null; } }
    return Object.fromEntries(new URLSearchParams(s));
  };
  const sameOrigin = (req) => {
    const o = req.headers.origin || req.headers.referer;
    if (!o) return true;
    try { const u = new URL(o); return u.host === req.headers.host || u.host === req.headers['x-forwarded-host'] || u.origin === config.publicUrl; } catch { return false; }
  };
  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
  const secure = config.publicUrl.startsWith('https:');
  const setSid = (sid, maxAge) => `dw_sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

  const hits = new Map();
  const limited = (key, max, windowMs) => {
    const t = now(); const a = (hits.get(key) || []).filter((x) => t - x < windowMs); a.push(t); hits.set(key, a);
    if (hits.size > 5000) hits.clear();
    return a.length > max;
  };
  const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  const q = {
    order: db.prepare('SELECT * FROM orders WHERE token = ?'),
    orderById: db.prepare('SELECT * FROM orders WHERE id = ?'),
    orderBySession: db.prepare('SELECT * FROM orders WHERE stripe_session = ?'),
    orderByPayment: db.prepare('SELECT * FROM orders WHERE stripe_payment = ?'),
    insertOrder: db.prepare('INSERT INTO orders (id, token, kind, status, email, name, addr, zip, design, amount, pro_id, created, paid_at, edit_until) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'),
    setSession: db.prepare('UPDATE orders SET stripe_session = ? WHERE id = ?'),
    markPaid: db.prepare("UPDATE orders SET status = 'paid', paid_at = ?, edit_until = ?, stripe_payment = ?, email = COALESCE(email, ?) WHERE id = ? AND status = 'pending'"),
    markEmailed: db.prepare('UPDATE orders SET emailed = 1 WHERE id = ?'),
    refund: db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?"),
    revise: db.prepare('UPDATE orders SET design = ?, revision = revision + 1 WHERE id = ?'),
    proOrders: db.prepare('SELECT * FROM orders WHERE pro_id = ? ORDER BY created DESC LIMIT 200'),
    pro: db.prepare('SELECT * FROM pros WHERE id = ?'),
    proByEmail: db.prepare('SELECT * FROM pros WHERE email = ?'),
    proBySub: db.prepare('SELECT * FROM pros WHERE stripe_sub = ?'),
    insertPro: db.prepare('INSERT INTO pros (id, email, name, company, stripe_customer, stripe_sub, status, period_end, created) VALUES (?,?,?,?,?,?,?,?,?)'),
    updatePro: db.prepare('UPDATE pros SET stripe_customer = ?, stripe_sub = ?, status = ?, period_end = ?, name = COALESCE(?, name), company = COALESCE(?, company) WHERE id = ?'),
    proStatus: db.prepare('UPDATE pros SET status = ?, period_end = ? WHERE id = ?'),
    pendingPro: db.prepare('INSERT OR REPLACE INTO pending_pros (session, email, name, company, created) VALUES (?,?,?,?,?)'),
    getPendingPro: db.prepare('SELECT * FROM pending_pros WHERE session = ?'),
    insertLogin: db.prepare('INSERT INTO logins (token, pro_id, expires) VALUES (?,?,?)'),
    login: db.prepare('SELECT * FROM logins WHERE token = ?'),
    useLogin: db.prepare('UPDATE logins SET used = 1 WHERE token = ? AND used = 0'),
    insertSession: db.prepare('INSERT INTO sessions (sid, pro_id, expires) VALUES (?,?,?)'),
    session: db.prepare('SELECT * FROM sessions WHERE sid = ? AND expires > ?'),
    dropSession: db.prepare('DELETE FROM sessions WHERE sid = ?'),
    insertRedraw: db.prepare('INSERT INTO redraws (order_id, note, created) VALUES (?,?,?)'),
    redraws: db.prepare('SELECT * FROM redraws WHERE order_id = ? ORDER BY created'),
    seenEvent: db.prepare('SELECT 1 FROM events WHERE id = ?'),
    addEvent: db.prepare('INSERT OR IGNORE INTO events (id, type, created) VALUES (?,?,?)'),
  };

  const proFrom = (req) => {
    const sid = cookies(req).dw_sid;
    if (!sid) return null;
    const s = q.session.get(sid, now());
    return s ? q.pro.get(s.pro_id) : null;
  };
  const proActive = (p) => p && (p.status === 'active' || p.status === 'trialing' || (p.status === 'past_due' && p.period_end && p.period_end * 1000 + 7 * DAY > now()));
  const startSession = (proId) => { const sid = rid(); q.insertSession.run(sid, proId, now() + 60 * DAY); return setSid(sid, 60 * 86400); };

  function validateOrderInput(body, { needEmail = true } = {}) {
    const kind = body.kind === 'shed' ? 'shed' : 'deck';
    const name = String(body.name || '').trim().slice(0, 60);
    const addr = String(body.addr || '').trim().slice(0, 90);
    const zip = String(body.zip || '').trim().slice(0, 10);
    const email = String(body.email || '').trim().slice(0, 200);
    if (!name || !addr) return { error: 'Add the owner name and the site address.' };
    if (!fl.validZip(zip)) return { error: 'Add the 5-digit ZIP code of the site.' };
    if (needEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Add a valid email for the PDF and receipt.' };
    const design = render.cleanDesign(kind, body.design || body.S);
    if (fl.blocked({ design, zip, addr })) return { error: 'Florida needs plans sealed by a licensed engineer or architect. This set isn’t, so we can’t sell it for a Florida site. Nothing was charged.', florida: true };
    const r = render.design(kind, design);
    if (!r.ok) return { error: r.reason || 'This design is outside the code tables. Change it and try again.' };
    return { kind, name, addr, zip, email, design };
  }

  function newOrder(v, { status, proId = null }) {
    const id = orderId(v.kind), token = rid();
    const t = now();
    const paid = status === 'issued' ? t : null;
    q.insertOrder.run(id, token, v.kind, status, v.email || null, v.name, v.addr, v.zip, JSON.stringify(v.design), status === 'issued' ? 0 : config.prices[v.kind], proId, t, paid, paid ? t + config.editDays * DAY : null);
    return q.orderById.get(id);
  }

  const orderUrl = (o) => `${config.publicUrl}/order/${o.token}`;
  const pdfName = (o) => `${o.kind === 'shed' ? 'shed' : 'deck'}-plans-${o.id}${o.revision > 1 ? '-r' + o.revision : ''}.pdf`;

  async function orderPdf(o) {
    const dir = path.join(config.dataDir, 'pdf');
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `${o.id}-r${o.revision}.pdf`);
    if (fs.existsSync(f)) return fs.readFileSync(f);
    const d = JSON.parse(o.design);
    const date = new Date(o.paid_at || o.created).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
    const address = /\d{5}/.test(o.addr) ? o.addr : `${o.addr} ${o.zip}`;
    const buf = await render.pdf(o.kind, d, { project: render.ftName(o.kind, d), date: o.revision > 1 ? `${date}, rev ${o.revision}` : date, preview: false, owner: o.name, address });
    fs.writeFileSync(f, buf);
    return buf;
  }

  async function deliver(o) {
    if (!o || o.emailed || !o.email) return;
    const m = pages.orderEmail(o, orderUrl(o));
    const r = await mail.send({ to: o.email, ...m });
    if (r.ok) q.markEmailed.run(o.id);
    if (config.ownerEmail) await mail.send({ to: config.ownerEmail, subject: `New order ${o.id}, $${(o.amount / 100).toFixed(0)}`, text: `${o.id} ${o.kind} for ${o.name}, ${o.addr} ${o.zip}\n${orderUrl(o)}` });
  }

  function markPaid(o, session) {
    const t = now();
    q.markPaid.run(t, t + config.editDays * DAY, String(session.payment_intent || ''), (session.customer_details && session.customer_details.email) || session.customer_email || null, o.id);
    return q.orderById.get(o.id);
  }

  async function activatePro(session) {
    let pending = q.getPendingPro.get(session.id);
    const email = ((session.customer_details && session.customer_details.email) || session.customer_email || (pending && pending.email) || '').toLowerCase();
    if (!email) return null;
    let periodEnd = null, status = 'active';
    if (session.subscription && stripe) {
      try {
        const sub = await stripe.subscriptions.retrieve(String(session.subscription));
        status = sub.status; periodEnd = sub.current_period_end || (sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].current_period_end) || null;
      } catch (e) { console.error('[stripe] subscription lookup failed', e.message); }
    }
    let p = q.proByEmail.get(email);
    if (p) q.updatePro.run(String(session.customer || p.stripe_customer || ''), String(session.subscription || p.stripe_sub || ''), status, periodEnd, pending && pending.name, pending && pending.company, p.id);
    else q.insertPro.run('P-' + rid(6), email, pending && pending.name, pending && pending.company, String(session.customer || ''), String(session.subscription || ''), status, periodEnd, now());
    p = q.proByEmail.get(email);
    return p;
  }

  async function sendLogin(p, welcome) {
    const t = rid();
    q.insertLogin.run(t, p.id, now() + 30 * 60000);
    const link = `${config.publicUrl}/pro/auth?t=${t}`;
    await mail.send({ to: p.email, ...pages.loginEmail(p, link, welcome) });
  }

  async function handleWebhook(req, res) {
    const raw = await readBody(req, 1024 * 1024);
    if (!stripe || !config.stripeWebhookSecret) return json(res, 503, { error: 'stripe not configured' });
    let ev;
    try { ev = stripe.webhooks.constructEvent(raw, req.headers['stripe-signature'], config.stripeWebhookSecret); }
    catch (e) { return json(res, 400, { error: 'bad signature' }); }
    if (q.seenEvent.get(ev.id)) return json(res, 200, { ok: true, duplicate: true });
    const obj = ev.data.object;
    try {
      if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
        if (obj.mode === 'subscription') {
          if (obj.status === 'complete') { const p = await activatePro(obj); if (p) await sendLogin(p, true); }
        } else if (obj.payment_status === 'paid') {
          const o = q.orderBySession.get(obj.id) || (obj.metadata && obj.metadata.order_id && q.orderById.get(obj.metadata.order_id));
          if (o && o.status === 'pending') await deliver(markPaid(o, obj));
        }
      } else if (ev.type === 'customer.subscription.updated' || ev.type === 'customer.subscription.deleted') {
        const p = q.proBySub.get(obj.id);
        const end = obj.current_period_end || (obj.items && obj.items.data && obj.items.data[0] && obj.items.data[0].current_period_end) || null;
        if (p) q.proStatus.run(ev.type.endsWith('deleted') ? 'canceled' : obj.status, end, p.id);
      } else if (ev.type === 'charge.refunded') {
        if (obj.refunded) { const o = q.orderByPayment.get(String(obj.payment_intent || '')); if (o) q.refund.run(o.id); }
      }
    } catch (e) {
      console.error('[webhook]', ev.type, e);
      return json(res, 500, { error: 'handler failed' });
    }
    q.addEvent.run(ev.id, ev.type, now());
    return json(res, 200, { ok: true });
  }

  async function confirmFromSession(o, sessionId) {
    if (!stripe || o.status !== 'pending' || !sessionId || sessionId !== o.stripe_session) return o;
    try {
      const s = await stripe.checkout.sessions.retrieve(sessionId);
      if (s.payment_status === 'paid') { const p = markPaid(o, s); await deliver(p); return q.orderById.get(o.id); }
    } catch (e) { console.error('[stripe] retrieve failed', e.message); }
    return o;
  }

  const routes = [];
  const on = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

  on('GET', '/healthz', (req, res) => json(res, 200, { ok: true, stripe: !!stripe, mail: !!config.resendKey }));

  on('POST', '/api/checkout', async (req, res) => {
    if (!sameOrigin(req)) return json(res, 403, { error: 'Bad origin.' });
    if (limited('co:' + ip(req), 20, 600000)) return json(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    const body = parse(req, await readBody(req));
    if (!body) return json(res, 400, { error: 'Bad request.' });
    const v = validateOrderInput(body);
    if (v.error) return json(res, 400, { error: v.error, florida: !!v.florida });
    if (!stripe) return json(res, 503, { error: 'Checkout isn’t switched on yet. Nothing was charged.' });
    const o = newOrder(v, { status: 'pending' });
    const label = v.kind === 'shed' ? 'Shed plan set' : 'Deck plan set';
    const back = v.kind === 'shed' ? '/app/sheds.html' : '/app/index.html';
    try {
      const s = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: v.email,
        client_reference_id: o.id,
        metadata: { order_id: o.id, kind: v.kind },
        payment_intent_data: { metadata: { order_id: o.id }, description: `${label} ${o.id}` },
        line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: config.prices[v.kind], product_data: { name: `${label}: ${render.ftName(v.kind, v.design)}`, description: `11×17 PDF, owner and site address on every sheet. Drawn to the 2021 IRC prescriptive tables. Not engineered, not sealed.` } } }],
        success_url: `${config.publicUrl}/order/${o.token}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${config.publicUrl}${back}`,
        custom_text: { submit: { message: `By paying you agree to the Terms of Sale at ${config.publicUrl}/terms. Plans are drawn to the code tables, not engineered or sealed. Your building department decides on approval.` } },
      }, { idempotencyKey: 'co-' + o.id });
      q.setSession.run(s.id, o.id);
      return json(res, 200, { ok: true, redirect: s.url });
    } catch (e) {
      console.error('[stripe] create session failed', e.message);
      return json(res, 502, { error: 'Payment page didn’t open. Nothing was charged. Try again.' });
    }
  });

  on('GET', '/order/:token', async (req, res, p, url) => {
    let o = q.order.get(p.token);
    if (!o) return html(res, 404, pages.notFound());
    o = await confirmFromSession(o, url.searchParams.get('session_id'));
    return html(res, 200, pages.order(o, { sent: url.searchParams.has('sent'), revised: url.searchParams.has('revised'), redraws: q.redraws.all(o.id), pro: o.pro_id ? q.pro.get(o.pro_id) : null }));
  });

  on('GET', '/order/:token/plans.pdf', async (req, res, p) => {
    const o = q.order.get(p.token);
    if (!o || !['paid', 'issued'].includes(o.status)) return html(res, 404, pages.notFound());
    try {
      const buf = await orderPdf(o);
      return send(res, 200, buf, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${pdfName(o)}"`, 'Cache-Control': 'private, no-store' });
    } catch (e) {
      console.error('[pdf]', o.id, e);
      return html(res, 500, pages.message('The PDF didn’t draw', `Something went wrong drawing order ${o.id}. Email ${config.supportEmail} and we’ll send it by hand.`));
    }
  });

  on('GET', '/order/:token/edit', (req, res, p) => {
    const o = q.order.get(p.token);
    if (!o || !['paid', 'issued'].includes(o.status)) return html(res, 404, pages.notFound());
    if (!o.edit_until || o.edit_until < now()) return redirect(res, `/order/${o.token}`);
    return html(res, 200, pages.editHandoff(o));
  });

  on('GET', '/api/orders/:token', (req, res, p) => {
    const o = q.order.get(p.token);
    if (!o) return json(res, 404, { error: 'Not found' });
    return json(res, 200, { id: o.id, kind: o.kind, status: o.status, name: o.name, addr: o.addr, zip: o.zip, email: o.email, design: JSON.parse(o.design), editable: ['paid', 'issued'].includes(o.status) && o.edit_until > now(), editUntil: o.edit_until });
  });

  on('POST', '/api/orders/:token/revise', async (req, res, p) => {
    if (!sameOrigin(req)) return json(res, 403, { error: 'Bad origin.' });
    const o = q.order.get(p.token);
    if (!o || !['paid', 'issued'].includes(o.status)) return json(res, 404, { error: 'Order not found.' });
    if (!o.edit_until || o.edit_until < now()) return json(res, 400, { error: 'The 30-day edit window for this order has closed.' });
    const body = parse(req, await readBody(req)) || {};
    const design = render.cleanDesign(o.kind, body.design || body.S);
    if (design.state === 'FL') return json(res, 400, { error: 'Florida needs sealed plans, so this set can’t be drawn for Florida.' });
    const r = render.design(o.kind, design);
    if (!r.ok) return json(res, 400, { error: r.reason });
    if (o.revision >= 25) return json(res, 400, { error: `That’s a lot of changes. Email ${config.supportEmail} and we’ll help.` });
    q.revise.run(JSON.stringify(design), o.id);
    return json(res, 200, { ok: true, redirect: `/order/${o.token}?revised=1` });
  });

  on('POST', '/order/:token/redraw', async (req, res, p) => {
    if (!sameOrigin(req)) return html(res, 403, pages.message('Not allowed', 'Open the order page and try again.'));
    const o = q.order.get(p.token);
    if (!o || !['paid', 'issued'].includes(o.status)) return html(res, 404, pages.notFound());
    const body = parse(req, await readBody(req, 32 * 1024)) || {};
    const note = String(body.note || '').trim().slice(0, 4000);
    if (!note) return redirect(res, `/order/${o.token}#redraw`);
    if (limited('rd:' + o.id, 5, DAY)) return redirect(res, `/order/${o.token}?sent=1#redraw`);
    q.insertRedraw.run(o.id, note, now());
    const to = config.ownerEmail || config.supportEmail;
    await mail.send({ to, subject: `Redraw request ${o.id}`, text: `${o.id} (${o.kind}) for ${o.name}, ${o.addr} ${o.zip}\nBuyer: ${o.email || '(builder plan)'}\n\n${note}\n\n${orderUrl(o)}` });
    if (o.email) await mail.send({ to: o.email, subject: `We got your redraw request (${o.id})`, text: `Thanks. We’ll read your building department’s comments and reply within two business days.\n\nWhat you sent:\n${note}\n\nYour order: ${orderUrl(o)}` });
    return redirect(res, `/order/${o.token}?sent=1#redraw`);
  });

  on('GET', '/order/:token/outcome', (req, res, p, url) => {
    const o = q.order.get(p.token);
    const r = url.searchParams.get('r');
    if (!o || !['approved', 'changes', 'denied', 'notyet'].includes(r)) return html(res, 404, pages.notFound());
    db.prepare('INSERT INTO outcomes (order_id, answer, answered) VALUES (?,?,?) ON CONFLICT(order_id) DO UPDATE SET answer = excluded.answer, answered = excluded.answered').run(o.id, r, now());
    const msg = { approved: ['Congratulations', 'Thanks for telling us. Enjoy the deck.'], changes: ['We’ll redraw it free', 'Send us their comments from your order page.'], denied: ['Sorry to hear it', `Reply with what they said, or email ${config.supportEmail}. If it needs an engineer, you get a refund.`], notyet: ['Thanks', 'We’ll leave you be. Your order page has everything when you’re ready.'] }[r];
    return r === 'changes' ? redirect(res, `/order/${o.token}#redraw`) : html(res, 200, pages.message(msg[0], msg[1]));
  });

  on('GET', '/pro', (req, res) => {
    const pro = proFrom(req);
    if (pro) return html(res, 200, pages.proDashboard(pro, q.proOrders.all(pro.id), proActive(pro)));
    return html(res, 200, pages.proLanding({ stripe: !!stripe }));
  });

  on('POST', '/api/pro/subscribe', async (req, res) => {
    if (!sameOrigin(req)) return html(res, 403, pages.message('Not allowed', 'Open the builder page and try again.'));
    if (limited('sub:' + ip(req), 10, 600000)) return html(res, 429, pages.message('Too many tries', 'Wait a few minutes and try again.'));
    const body = parse(req, await readBody(req)) || {};
    const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
    const name = String(body.name || '').trim().slice(0, 80) || null;
    const company = String(body.company || '').trim().slice(0, 80) || null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return html(res, 400, pages.proLanding({ stripe: !!stripe, error: 'Add a valid email.', email, name, company }));
    const existing = q.proByEmail.get(email);
    if (existing && proActive(existing)) { await sendLogin(existing, false); return html(res, 200, pages.checkEmail(email, true)); }
    if (!stripe) return html(res, 503, pages.proLanding({ stripe: false, error: 'Sign-up isn’t switched on yet.', email, name, company }));
    try {
      const s = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer_email: email,
        line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: config.prices.pro, recurring: { interval: 'month' }, product_data: { name: 'Deckwright Builder plan', description: 'Unlimited deck and shed plan sets, one per client project. Cancel any month.' } } }],
        subscription_data: { metadata: { plan: 'builder', company: company || '' } },
        success_url: `${config.publicUrl}/pro/welcome?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${config.publicUrl}/pro`,
        custom_text: { submit: { message: `By subscribing you agree to the Terms of Sale at ${config.publicUrl}/terms, including the Builder plan terms. Renews monthly until you cancel.` } },
      });
      q.pendingPro.run(s.id, email, name, company, now());
      return redirect(res, s.url);
    } catch (e) {
      console.error('[stripe] subscription session failed', e.message);
      return html(res, 502, pages.proLanding({ stripe: true, error: 'The payment page didn’t open. Nothing was charged. Try again.', email, name, company }));
    }
  });

  on('GET', '/pro/welcome', async (req, res, p, url) => {
    const sid = url.searchParams.get('session_id');
    if (!stripe || !sid) return redirect(res, '/pro');
    try {
      const s = await stripe.checkout.sessions.retrieve(sid);
      if (s.mode !== 'subscription' || s.status !== 'complete') return redirect(res, '/pro');
      const pro = await activatePro(s);
      if (!pro) return redirect(res, '/pro');
      return redirect(res, '/pro?welcome=1', { 'Set-Cookie': startSession(pro.id) });
    } catch (e) {
      console.error('[stripe] welcome failed', e.message);
      return html(res, 502, pages.message('Almost there', 'Your payment went through, but we couldn’t sign you in yet. Use “Email me a sign-in link” on the builder page.'));
    }
  });

  on('GET', '/pro/login', (req, res) => html(res, 200, pages.proLogin({})));
  on('POST', '/pro/login', async (req, res) => {
    if (!sameOrigin(req)) return html(res, 403, pages.message('Not allowed', 'Open the sign-in page and try again.'));
    const body = parse(req, await readBody(req)) || {};
    const email = String(body.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return html(res, 400, pages.proLogin({ error: 'Add a valid email.' }));
    if (!limited('login:' + email, 5, 3600000) && !limited('loginip:' + ip(req), 20, 3600000)) {
      const pro = q.proByEmail.get(email);
      if (pro) await sendLogin(pro, false);
    }
    return html(res, 200, pages.checkEmail(email, false));
  });
  on('GET', '/pro/auth', (req, res, p, url) => {
    const t = url.searchParams.get('t') || '';
    const l = q.login.get(t);
    if (!l || l.expires < now() || !q.useLogin.run(t).changes) return html(res, 400, pages.proLogin({ error: 'That sign-in link has expired or was already used. Get a new one.' }));
    return redirect(res, '/pro', { 'Set-Cookie': startSession(l.pro_id) });
  });
  on('POST', '/pro/logout', (req, res) => {
    const sid = cookies(req).dw_sid; if (sid) q.dropSession.run(sid);
    return redirect(res, '/pro', { 'Set-Cookie': setSid('', 0) });
  });
  on('POST', '/pro/billing', async (req, res) => {
    if (!sameOrigin(req)) return html(res, 403, pages.message('Not allowed', 'Open the builder page and try again.'));
    const pro = proFrom(req);
    if (!pro) return redirect(res, '/pro/login');
    if (!stripe || !pro.stripe_customer) return html(res, 400, pages.message('Billing', `Email ${config.supportEmail} and we’ll change or cancel your plan.`));
    try {
      const s = await stripe.billingPortal.sessions.create({ customer: pro.stripe_customer, return_url: `${config.publicUrl}/pro` });
      return redirect(res, s.url);
    } catch (e) {
      console.error('[stripe] portal failed', e.message);
      return html(res, 502, pages.message('Billing page didn’t open', `Try again, or email ${config.supportEmail}.`));
    }
  });

  on('GET', '/api/me', (req, res) => {
    const pro = proFrom(req);
    return json(res, 200, { pro: pro ? { email: pro.email, name: pro.name, company: pro.company, active: !!proActive(pro) } : null });
  });

  on('POST', '/api/pro/issue', async (req, res) => {
    if (!sameOrigin(req)) return json(res, 403, { error: 'Bad origin.' });
    const pro = proFrom(req);
    if (!pro) return json(res, 401, { error: 'Sign in to your builder plan first.' });
    if (!proActive(pro)) return json(res, 402, { error: 'Your builder plan isn’t active. Update billing on your dashboard.' });
    if (limited('issue:' + pro.id, 30, DAY)) return json(res, 429, { error: `That’s a lot of sets today. Email ${config.supportEmail} if you need more.` });
    const body = parse(req, await readBody(req));
    if (!body) return json(res, 400, { error: 'Bad request.' });
    const v = validateOrderInput({ ...body, email: pro.email }, { needEmail: false });
    if (v.error) return json(res, 400, { error: v.error, florida: !!v.florida });
    v.email = pro.email;
    const o = newOrder(v, { status: 'issued', proId: pro.id });
    q.markEmailed.run(o.id);
    return json(res, 200, { ok: true, redirect: `/order/${o.token}` });
  });

  on('POST', '/api/stripe/webhook', handleWebhook);

  for (const [slug, file] of Object.entries(pages.LEGAL)) on('GET', '/' + slug, (req, res) => html(res, 200, pages.legal(slug, file)));

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      for (const r of routes) {
        if (r.method !== req.method && !(r.method === 'GET' && req.method === 'HEAD')) continue;
        const m = url.pathname.match(r.re);
        if (m) return await r.fn(req, res, m.groups || {}, url);
      }
      if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, url);
      return json(res, 404, { error: 'Not found' });
    } catch (e) {
      if (e.code === 413) return json(res, 413, { error: 'Too large.' });
      console.error('[server]', req.method, url.pathname, e);
      if (!res.headersSent) json(res, 500, { error: 'Server error.' });
    }
  });
  return { server, stripe, db, q };
}

module.exports = { create };

if (require.main === module) {
  const { open } = require('./db');
  const db = open(config.dataDir);
  create({ db }).then(({ server, stripe }) => {
    if (process.env.PERMIT_CHECKS !== '0') {
      const permits = require('../scripts/permit-check');
      const tick = () => permits.run(db).then((n) => n && console.log(`[permits] checked ${n} orders`)).catch((e) => console.error('[permits]', e.message));
      setTimeout(tick, 60000).unref();
      setInterval(tick, 86400000).unref();
    }
    server.listen(config.port, () => console.log(`Deckwright on ${config.publicUrl} (port ${config.port}); stripe ${stripe ? 'on' : 'off'}; mail ${config.resendKey ? 'resend' : 'outbox'}`));
  });
}
