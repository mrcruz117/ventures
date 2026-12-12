import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { makeHandler, config, signToken, verifyToken } from '../server/server.js';

async function withServer(cfg, fetchImpl, fn) {
  const srv = createServer(makeHandler(cfg, fetchImpl));
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try { await fn(base); } finally { srv.close(); }
}

test('payments are off without keys', async () => {
  await withServer(config({}), fetch, async (base) => {
    const r = await fetch(`${base}/api/checkout`, { method: 'POST', body: '{"plan":"crew"}' });
    const j = await r.json();
    assert.equal(j.live, false);
    assert.match(j.error, /not live/);
    assert.equal((await fetch(`${base}/api/health`).then((x) => x.json())).payments, false);
  });
});

test('serves static pages and blocks traversal', async () => {
  await withServer(config({}), fetch, async (base) => {
    const r = await fetch(`${base}/app.html`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/html/);
    assert.equal((await fetch(`${base}/js/engine.js`)).status, 200);
    assert.equal((await fetch(`${base}/nope.html`)).status, 404);
    assert.notEqual((await fetch(`${base}/..%2fpackage.json`)).status, 200);
  });
});

test('checkout and license with a fake Stripe', async () => {
  const cfg = config({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_CREW: 'price_1', TOKEN_SECRET: 's3cret', BASE_URL: 'https://lt.test' });
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, opts });
    if (opts.method === 'POST') return new Response(JSON.stringify({ url: 'https://checkout.stripe.test/c' }), { status: 200 });
    return new Response(JSON.stringify({ status: 'complete', customer: 'cus_1', subscription: 'sub_1' }), { status: 200 });
  };
  await withServer(cfg, fakeFetch, async (base) => {
    const r = await fetch(`${base}/api/checkout`, { method: 'POST', body: '{"plan":"crew"}' });
    assert.deepEqual(await r.json(), { url: 'https://checkout.stripe.test/c' });
    const body = new URLSearchParams(calls[0].opts.body);
    assert.equal(body.get('mode'), 'subscription');
    assert.equal(body.get('line_items[0][price]'), 'price_1');
    assert.equal(body.get('success_url'), 'https://lt.test/app.html?session_id={CHECKOUT_SESSION_ID}');
    assert.equal((await fetch(`${base}/api/checkout`, { method: 'POST', body: '{"plan":"gold"}' })).status, 400);
    const lic = await fetch(`${base}/api/license?session_id=cs_test_123`).then((x) => x.json());
    assert.equal(verifyToken(lic.token, 's3cret').c, 'cus_1');
    assert.equal((await fetch(`${base}/api/license?session_id=bad'id`)).status, 400);
  });
});

test('tokens reject tampering', () => {
  const t = signToken({ c: 'cus_1' }, 'k');
  assert.equal(verifyToken(t, 'k').c, 'cus_1');
  assert.equal(verifyToken(t, 'other'), null);
  assert.equal(verifyToken(t.replace(/^./, 'x'), 'k'), null);
  assert.equal(verifyToken('junk', 'k'), null);
});

test('malformed paths get 400, not a 500 with a stack trace', async () => {
  await withServer(config({}), fetch, async (base) => {
    assert.equal((await fetch(`${base}/%E0`)).status, 400);
  });
});
