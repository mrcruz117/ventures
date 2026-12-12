// Tiny zero-dependency server: static files + Stripe Checkout (off until keys are set).
// Env: PORT, STRIPE_SECRET_KEY, STRIPE_PRICE_CREW (a recurring Price id), TOKEN_SECRET, BASE_URL
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { extname, join, normalize, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

export function config(env = process.env) {
  return {
    stripeKey: env.STRIPE_SECRET_KEY || '',
    prices: { crew: env.STRIPE_PRICE_CREW || '' },
    tokenSecret: env.TOKEN_SECRET || '',
    baseUrl: (env.BASE_URL || 'http://localhost:8787').replace(/\/$/, ''),
    paymentsOn: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_CREW && env.TOKEN_SECRET),
  };
}

export function signToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export function verifyToken(token, secret) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const want = createHmac('sha256', secret).update(body).digest();
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
}

async function stripe(cfg, method, path, form, fetchImpl = fetch) {
  const r = await fetchImpl(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${cfg.stripeKey}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `stripe ${r.status}`);
  return j;
}

const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };

async function readBody(req, limit = 10_000) {
  let data = '';
  for await (const chunk of req) { data += chunk; if (data.length > limit) throw new Error('too large'); }
  return data;
}

export function makeHandler(cfg = config(), fetchImpl = fetch) {
  return async function handler(req, res) {
    const url = new URL(req.url, 'http://x');
    try {
      if (url.pathname === '/api/checkout' && req.method === 'POST') {
        if (!cfg.paymentsOn) return json(res, 200, { live: false, error: 'Payments are not live yet. The free plan works now.' });
        const { plan } = JSON.parse((await readBody(req)) || '{}');
        const price = cfg.prices[plan];
        if (!price) return json(res, 400, { error: 'Unknown plan' });
        const s = await stripe(cfg, 'POST', '/checkout/sessions', {
          mode: 'subscription',
          'line_items[0][price]': price,
          'line_items[0][quantity]': '1',
          success_url: `${cfg.baseUrl}/app.html?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${cfg.baseUrl}/#pricing`,
          allow_promotion_codes: 'true',
        }, fetchImpl);
        return json(res, 200, { url: s.url });
      }
      if (url.pathname === '/api/license' && req.method === 'GET') {
        if (!cfg.paymentsOn) return json(res, 503, { error: 'Payments are not live yet.' });
        const id = url.searchParams.get('session_id') || '';
        if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json(res, 400, { error: 'bad session' });
        const s = await stripe(cfg, 'GET', `/checkout/sessions/${id}`, null, fetchImpl);
        if (s.status !== 'complete') return json(res, 402, { error: 'Checkout not complete' });
        return json(res, 200, { token: signToken({ c: s.customer, sub: s.subscription, t: Date.now() }, cfg.tokenSecret) });
      }
      if (url.pathname === '/api/health') return json(res, 200, { ok: true, payments: cfg.paymentsOn });
      if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });

      // Static files
      let rel;
      try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
      if (rel.endsWith('/')) rel += 'index.html';
      const p = normalize(join(WEB, rel));
      if (p !== WEB && !p.startsWith(WEB + sep)) { res.writeHead(403); return res.end(); }
      const st = await stat(p).catch(() => null);
      if (!st || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': extname(p) === '.html' ? 'no-cache' : 'public, max-age=300' });
      res.end(await readFile(p));
    } catch (e) {
      json(res, 500, { error: 'server error' });
      console.error(e);
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.env.PORT || 8787;
  const cfg = config();
  createServer(makeHandler(cfg)).listen(port, () => console.log(`Locate Tracker on http://localhost:${port} (payments ${cfg.paymentsOn ? 'ON' : 'off'})`));
}
