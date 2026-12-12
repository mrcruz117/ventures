// Stripe Checkout without the SDK. Billing is off (everything unlocked) until
// STRIPE_SECRET_KEY and STRIPE_PRICE_ID are set.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const billingEnabled = (env = process.env) => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID);

export async function createCheckout(company, baseUrl, { env = process.env, fetchImpl = fetch } = {}) {
  const body = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': env.STRIPE_PRICE_ID,
    'line_items[0][quantity]': '1',
    client_reference_id: String(company.id),
    success_url: `${baseUrl}/app?upgraded=1`,
    cancel_url: `${baseUrl}/app`,
    allow_promotion_codes: 'true',
  });
  if (company.email) body.set('customer_email', company.email);
  const res = await fetchImpl('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json();
  if (!res.ok || !data.url) throw new Error(data?.error?.message || 'Stripe checkout failed');
  return data.url;
}

// Stripe-hosted billing portal, where a paying customer updates their card or cancels.
export async function createPortal(company, baseUrl, { env = process.env, fetchImpl = fetch } = {}) {
  const res = await fetchImpl('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ customer: company.stripe_customer, return_url: `${baseUrl}/app` }),
  });
  const data = await res.json();
  if (!res.ok || !data.url) throw new Error(data?.error?.message || 'Stripe portal failed');
  return data.url;
}

// Verify a Stripe-Signature header (t=...,v1=...) against the raw body.
export function verifyWebhook(raw, header, secret, { toleranceSec = 300, now = Date.now() } = {}) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > toleranceSec) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

// Map a verified event to a plan change: { companyId?, customer?, plan } or null.
export function planChange(event) {
  const o = event?.data?.object || {};
  switch (event?.type) {
    case 'checkout.session.completed':
      return o.client_reference_id ? { companyId: Number(o.client_reference_id), customer: o.customer, plan: 'pro' } : null;
    case 'customer.subscription.deleted':
      return o.customer ? { customer: o.customer, plan: 'free' } : null;
    case 'customer.subscription.updated':
      if (!o.customer) return null;
      return { customer: o.customer, plan: ['active', 'trialing', 'past_due'].includes(o.status) ? 'pro' : 'free' };
    default:
      return null;
  }
}
