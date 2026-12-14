import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { canonical, handle, verifyStripeSignature, type Env } from '../src/checkout/server.ts';
import { toWire } from '../src/checkout/wire.ts';
import { claim } from './helpers.ts';

const ENV: Env = { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', SITE_URL: 'https://owed.example' };
const good = toWire(claim({ route: 'MAD-JFK', airline: 'IB', what: 'delayed', arrival: '4to6', reason: 'tech', passengers: 2 }));
const nothing = toWire(claim({ route: 'MAD-BCN', airline: 'VY', what: 'delayed', arrival: '1to2', reason: 'tech' }));

const post = (path: string, body: unknown, headers: Record<string, string> = {}): Request =>
  new Request(`https://owed.example${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

interface Call { url: string; init: RequestInit | undefined }
function stripe(reply: (url: string, init?: RequestInit) => unknown, status = 200): { calls: Call[]; f: (u: string, i?: RequestInit) => Promise<Response> } {
  const calls: Call[] = [];
  return {
    calls,
    f: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(reply(url, init)), { status });
    }
  };
}

test('checkout without keys says payments are not set up', async () => {
  const res = await handle(post('/api/checkout', { claim: good }), {});
  assert.equal(res.status, 503);
});

test('checkout creates a $9 Stripe session carrying the claim', async () => {
  const s = stripe(() => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' }));
  const res = await handle(post('/api/checkout', { claim: good }), ENV, s.f);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
  const call = s.calls[0];
  assert.ok(call);
  assert.equal(call.url, 'https://api.stripe.com/v1/checkout/sessions');
  const body = new URLSearchParams(String(call.init?.body));
  assert.equal(body.get('mode'), 'payment');
  assert.equal(body.get('line_items[0][price_data][unit_amount]'), '900');
  assert.equal(body.get('success_url'), 'https://owed.example/check/?paid={CHECKOUT_SESSION_ID}');
  assert.equal(body.get('metadata[claim]'), canonical(good));
  assert.equal((call.init?.headers as Record<string, string>)['authorization'], 'Bearer sk_test_x');
});

test('checkout refuses to charge when nothing is owed', async () => {
  const s = stripe(() => ({}));
  const res = await handle(post('/api/checkout', { claim: nothing }), ENV, s.f);
  assert.equal(res.status, 422);
  assert.equal(s.calls.length, 0);
});

test('checkout rejects malformed claims', async () => {
  const res = await handle(post('/api/checkout', { claim: { ...good, route: ['ZZZ', 'JFK'] } }), ENV, stripe(() => ({})).f);
  assert.equal(res.status, 400);
});

test('paid session unlocks the letter for that claim', async () => {
  const s = stripe(() => ({ payment_status: 'paid', metadata: { claim: canonical(good) } }));
  const res = await handle(post('/api/letter', { sessionId: 'cs_test_1', claim: good, details: { names: 'Ana Ruiz', bookingRef: 'abc123', flightNumber: 'ib6251' } }), ENV, s.f);
  assert.equal(res.status, 200);
  const { letter } = (await res.json()) as { letter: string };
  assert.match(letter, /Compensation claim, flight IB6251/);
  assert.match(letter, /€1,200 in total/);
  assert.equal(s.calls[0]?.url, 'https://api.stripe.com/v1/checkout/sessions/cs_test_1');
});

test('unpaid session does not unlock', async () => {
  const s = stripe(() => ({ payment_status: 'unpaid', metadata: { claim: canonical(good) } }));
  const res = await handle(post('/api/letter', { sessionId: 'cs_test_1', claim: good }), ENV, s.f);
  assert.equal(res.status, 402);
});

test('a payment cannot be reused for a different flight', async () => {
  const other = { ...good, passengers: 5 };
  const s = stripe(() => ({ payment_status: 'paid', metadata: { claim: canonical(good) } }));
  const res = await handle(post('/api/letter', { sessionId: 'cs_test_1', claim: other }), ENV, s.f);
  assert.equal(res.status, 403);
});

test('session ids are validated before calling Stripe', async () => {
  const s = stripe(() => ({}));
  const res = await handle(post('/api/letter', { sessionId: '../../v1/customers', claim: good }), ENV, s.f);
  assert.equal(res.status, 400);
  assert.equal(s.calls.length, 0);
});

test('webhook signature: valid, tampered and stale', async () => {
  const payload = '{"type":"checkout.session.completed"}';
  const t = 1_800_000_000;
  const sig = createHmac('sha256', 'whsec_x').update(`${t}.${payload}`).digest('hex');
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, 'whsec_x', t + 10), true);
  assert.equal(await verifyStripeSignature(payload.replace('completed', 'expired'), `t=${t},v1=${sig}`, 'whsec_x', t + 10), false);
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, 'whsec_x', t + 1000), false);
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, 'wrong', t), false);
});

test('webhook endpoint rejects unsigned events', async () => {
  const res = await handle(post('/api/stripe-webhook', '{}', { 'stripe-signature': 't=1,v1=00' }), ENV);
  assert.equal(res.status, 400);
});
