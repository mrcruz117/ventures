import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyWebhook, planChange, billingEnabled, createCheckout } from '../src/stripe.js';

const secret = 'whsec_test';
const sign = (body, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

test('webhook signature: valid, tampered, stale, missing', () => {
  const body = '{"a":1}';
  assert.equal(verifyWebhook(body, sign(body), secret), true);
  assert.equal(verifyWebhook(body + ' ', sign(body), secret), false);
  assert.equal(verifyWebhook(body, sign(body, Math.floor(Date.now() / 1000) - 3600), secret), false);
  assert.equal(verifyWebhook(body, undefined, secret), false);
  assert.equal(verifyWebhook(body, sign(body), undefined), false);
});

test('plan changes from events', () => {
  assert.deepEqual(planChange({ type: 'checkout.session.completed', data: { object: { client_reference_id: '7', customer: 'cus_1' } } }), { companyId: 7, customer: 'cus_1', plan: 'pro' });
  assert.deepEqual(planChange({ type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1' } } }), { customer: 'cus_1', plan: 'free' });
  assert.equal(planChange({ type: 'customer.subscription.updated', data: { object: { customer: 'c', status: 'canceled' } } }).plan, 'free');
  assert.equal(planChange({ type: 'invoice.paid', data: { object: {} } }), null);
});

test('billing is off without keys; checkout posts form to Stripe', async () => {
  assert.equal(billingEnabled({}), false);
  let seen;
  const url = await createCheckout({ id: 3, email: 'a@b.co' }, 'https://x.test', {
    env: { STRIPE_SECRET_KEY: 'sk_test', STRIPE_PRICE_ID: 'price_1' },
    fetchImpl: async (u, opts) => { seen = { u, opts }; return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/1' }) }; },
  });
  assert.equal(url, 'https://checkout.stripe.com/c/1');
  assert.equal(seen.opts.body.get('client_reference_id'), '3');
  assert.equal(seen.opts.body.get('mode'), 'subscription');
  assert.match(seen.opts.headers.authorization, /^Bearer sk_test$/);
});
