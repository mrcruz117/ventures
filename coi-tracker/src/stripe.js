// Minimal Stripe Checkout + webhook handling over fetch. Off unless STRIPE_SECRET_KEY is set.
import crypto from 'node:crypto';

export const stripeEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);

async function call(pathname, params, method = 'POST') {
  const res = await fetch('https://api.stripe.com/v1/' + pathname, {
    method,
    headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : new URLSearchParams(params).toString(),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || 'Stripe error');
  return json;
}

export function checkoutSession(account, baseUrl) {
  const p = {
    mode: 'subscription',
    'line_items[0][price]': process.env.STRIPE_PRICE_ID,
    'line_items[0][quantity]': '1',
    client_reference_id: String(account.id),
    success_url: baseUrl + '/app/?upgraded=1',
    cancel_url: baseUrl + '/app/',
    allow_promotion_codes: 'true',
  };
  if (account.stripe_customer) p.customer = account.stripe_customer;
  else p.customer_email = account.email;
  return call('checkout/sessions', p);
}

export function portalSession(account, baseUrl) {
  return call('billing_portal/sessions', { customer: account.stripe_customer, return_url: baseUrl + '/app/' });
}

/** Verify a Stripe-Signature header. Returns the parsed event or null. */
export function verifyWebhook(rawBody, header, secret, toleranceSec = 300, now = Date.now()) {
  if (!header || !secret) return null;
  const parts = Object.fromEntries(header.split(',').map(kv => kv.split('=')).filter(a => a.length === 2 && a[0] !== 'v1'));
  const sigs = header.split(',').filter(s => s.startsWith('v1=')).map(s => s.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > toleranceSec) return null;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  const ok = sigs.some(s => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
  if (!ok) return null;
  try { return JSON.parse(rawBody); } catch { return null; }
}

/** Cancel every active/trialing/past_due subscription for a customer immediately. Throws on failure. */
export async function cancelSubscriptions(customer) {
  const list = await call('subscriptions?' + new URLSearchParams({ customer, status: 'all', limit: '100' }), null, 'GET');
  const live = (list.data || []).filter(s => ['active', 'trialing', 'past_due', 'unpaid', 'incomplete'].includes(s.status));
  for (const sub of live) await call('subscriptions/' + encodeURIComponent(sub.id), {}, 'DELETE');
  return live.length;
}
