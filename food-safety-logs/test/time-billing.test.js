import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { localDate, startOfLocalDay, addDays } from '../src/time.js';
import { verifyWebhook, applyEvent, canLog, billingConfig, createCheckout } from '../src/billing.js';
import { openDb } from '../src/db.js';

test('time zone day bounds', () => {
  assert.equal(startOfLocalDay('2026-07-04', 'America/New_York'), Date.UTC(2026, 6, 4, 4));
  assert.equal(startOfLocalDay('2026-01-15', 'America/Los_Angeles'), Date.UTC(2026, 0, 15, 8));
  // DST start day in the US: midnight is still EST
  assert.equal(startOfLocalDay('2026-03-08', 'America/New_York'), Date.UTC(2026, 2, 8, 5));
  assert.equal(localDate(Date.UTC(2026, 6, 4, 3), 'America/New_York'), '2026-07-03');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('billing off by default; trial gating when on', () => {
  assert.equal(billingConfig({}).enabled, false);
  const on = billingConfig({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_x' });
  assert.equal(on.enabled, true);
  assert.equal(canLog({ plan_status: 'trial', trial_ends: 0 }, billingConfig({}), 10), true);
  assert.equal(canLog({ plan_status: 'trial', trial_ends: 100 }, on, 50), true);
  assert.equal(canLog({ plan_status: 'trial', trial_ends: 100 }, on, 150), false);
  assert.equal(canLog({ plan_status: 'active', trial_ends: 100 }, on, 150), true);
});

test('webhook signature verification', () => {
  const secret = 'whsec_test';
  const body = '{"type":"x"}';
  const t = 1_700_000_000;
  const sig = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  assert.equal(verifyWebhook(body, `t=${t},v1=${sig}`, secret, t * 1000), true);
  assert.equal(verifyWebhook(body + ' ', `t=${t},v1=${sig}`, secret, t * 1000), false);
  assert.equal(verifyWebhook(body, `t=${t},v1=${sig}`, secret, (t + 1000) * 1000), false);
  assert.equal(verifyWebhook(body, `t=${t},v1=${sig}`, undefined, t * 1000), false);
});

test('webhook events update plan status', () => {
  const db = openDb();
  const { locationId } = db.createUser('a@b.co', 'password1', 'Test', 'America/Chicago');
  applyEvent(db, { type: 'checkout.session.completed', data: { object: { client_reference_id: String(locationId), customer: 'cus_1', subscription: 'sub_1' } } });
  assert.equal(db.locationById(locationId).plan_status, 'active');
  applyEvent(db, { type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1', status: 'canceled' } } });
  assert.equal(db.locationById(locationId).plan_status, 'canceled');
});

test('checkout request is form-encoded with price and location', async () => {
  let captured;
  const fake = async (url, opts) => { captured = { url, opts }; return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/x' }) }; };
  const cfg = billingConfig({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_x' });
  const s = await createCheckout(cfg, { location: { id: 7 }, email: 'a@b.co', baseUrl: 'https://ex.com' }, fake);
  assert.equal(s.url, 'https://checkout.stripe.com/x');
  assert.equal(captured.url, 'https://api.stripe.com/v1/checkout/sessions');
  const p = new URLSearchParams(captured.opts.body);
  assert.equal(p.get('line_items[0][price]'), 'price_x');
  assert.equal(p.get('client_reference_id'), '7');
  assert.equal(p.get('mode'), 'subscription');
  assert.equal(captured.opts.headers.Authorization, 'Bearer sk_test_x');
});

test('accounts: validation and login', () => {
  const db = openDb();
  assert.throws(() => db.createUser('bad', 'password1'), /valid email/);
  assert.throws(() => db.createUser('x@y.co', 'short'), /8 characters/);
  db.createUser('X@Y.co', 'password1', '', 'Not/AZone');
  assert.throws(() => db.createUser('x@y.co', 'password1'), /already/);
  const u = db.login('x@y.co', 'password1');
  assert.ok(u);
  assert.equal(db.login('x@y.co', 'wrong-pass'), null);
  const loc = db.locationForUser(u.id);
  assert.equal(loc.tz, 'America/New_York');
  assert.equal(loc.name, 'My kitchen');
  assert.ok(db.equipment(loc.id).length >= 3);
});
