// Stripe Checkout + webhook, using the REST API directly (no SDK).
// Off unless STRIPE_SECRET_KEY and STRIPE_PRICE_ID are set. When off, logging is free and unlimited.
import { createHmac, timingSafeEqual } from 'node:crypto';

export function billingConfig(env = process.env) {
  return {
    enabled: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID),
    secretKey: env.STRIPE_SECRET_KEY,
    priceId: env.STRIPE_PRICE_ID,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET,
  };
}

export function canLog(location, cfg, now = Date.now()) {
  if (!cfg.enabled) return true;
  if (location.plan_status === 'active') return true;
  return now < location.trial_ends;
}

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v != null && typeof v === 'object') form(v, key, out);
    else if (v != null) out.append(key, String(v));
  }
  return out;
}

async function stripe(cfg, path, params, fetchImpl = fetch) {
  const r = await fetchImpl(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form(params).toString(),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `Stripe error ${r.status}`);
  return j;
}

export function createCheckout(cfg, { location, email, baseUrl }, fetchImpl) {
  return stripe(cfg, 'checkout/sessions', {
    mode: 'subscription',
    line_items: { 0: { price: cfg.priceId, quantity: 1 } },
    success_url: `${baseUrl}/app?billing=success`,
    cancel_url: `${baseUrl}/app?billing=cancel`,
    client_reference_id: location.id,
    ...(location.stripe_customer ? { customer: location.stripe_customer } : { customer_email: email }),
    metadata: { location_id: location.id },
    subscription_data: { metadata: { location_id: location.id } },
    allow_promotion_codes: true,
  }, fetchImpl);
}

export function createPortal(cfg, { location, baseUrl }, fetchImpl) {
  return stripe(cfg, 'billing_portal/sessions', { customer: location.stripe_customer, return_url: `${baseUrl}/app` }, fetchImpl);
}

export function verifyWebhook(rawBody, header, secret, now = Date.now(), toleranceSec = 300) {
  if (!secret || !header) return false;
  const items = Object.fromEntries(String(header).split(',').map((kv) => kv.split('=').map((s) => s.trim())));
  const t = Number(items.t);
  const sigs = String(header).split(',').filter((kv) => kv.trim().startsWith('v1=')).map((kv) => kv.trim().slice(3));
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > toleranceSec) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

// Apply a verified Stripe event to our DB. Returns a short description for logs.
export function applyEvent(db, event) {
  const o = event?.data?.object || {};
  if (event.type === 'checkout.session.completed') {
    const loc = db.locationById(Number(o.client_reference_id || o.metadata?.location_id));
    if (!loc) return 'no location';
    db.updateLocation(loc.id, { plan_status: 'active', stripe_customer: o.customer || null, stripe_subscription: o.subscription || null });
    return `activated ${loc.id}`;
  }
  if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const loc = db.locationByCustomer(o.customer);
    if (!loc) return 'no location';
    const active = event.type !== 'customer.subscription.deleted' && ['active', 'trialing', 'past_due'].includes(o.status);
    db.updateLocation(loc.id, { plan_status: active ? 'active' : 'canceled' });
    return `${loc.id} -> ${active ? 'active' : 'canceled'}`;
  }
  return 'ignored';
}
