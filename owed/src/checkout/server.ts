import { letterText, type Details } from '../letter/letter.ts';
import { evaluate } from '../rules/evaluate.ts';
import { fromWire, toWire } from './wire.ts';

export interface Env {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  SITE_URL?: string;
  PRICE_CENTS?: string;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const STRIPE = 'https://api.stripe.com/v1';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function form(data: Record<string, string>): string {
  return Object.entries(data)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

export function canonical(input: unknown): string {
  return JSON.stringify(toWire(fromWire(input)));
}

export async function handle(req: Request, env: Env, doFetch: Fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  try {
    if (url.pathname === '/api/checkout') return await createCheckout(req, env, doFetch);
    if (url.pathname === '/api/letter') return await paidLetter(req, env, doFetch);
    if (url.pathname === '/api/stripe-webhook') return await webhook(req, env);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Bad request' }, 400);
  }
  return json({ error: 'Not found' }, 404);
}

async function createCheckout(req: Request, env: Env, doFetch: Fetch): Promise<Response> {
  if (!env.STRIPE_SECRET_KEY || !env.SITE_URL) return json({ error: 'Payments are not set up yet.' }, 503);
  const body = (await req.json()) as { claim?: unknown };
  const claim = fromWire(body.claim);
  const top = evaluate(claim)[0];
  if (!top || (top.total <= 0 && !top.refund)) return json({ error: 'There’s nothing to claim on this flight, so we won’t charge you.' }, 422);
  const meta = canonical(body.claim);
  if (meta.length > 500) return json({ error: 'Trip details are too long.' }, 400);
  const page = `${env.SITE_URL.replace(/\/$/, '')}/check/`;
  const res = await doFetch(`${STRIPE}/checkout/sessions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: form({
      mode: 'payment',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': env.PRICE_CENTS ?? '900',
      'line_items[0][price_data][product_data][name]': 'Flight compensation claim letter',
      success_url: `${page}?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: page,
      'metadata[claim]': meta,
      'payment_intent_data[description]': `Owed claim letter: ${claim.origin.code} to ${claim.destination.code}`
    })
  });
  const s = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !s.url) return json({ error: 'Checkout is unavailable right now. Try again in a minute.' }, 502);
  return json({ url: s.url });
}

async function paidLetter(req: Request, env: Env, doFetch: Fetch): Promise<Response> {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Payments are not set up yet.' }, 503);
  const body = (await req.json()) as { sessionId?: unknown; claim?: unknown; details?: Partial<Details> };
  const id = typeof body.sessionId === 'string' && /^cs_[A-Za-z0-9_]+$/.test(body.sessionId) ? body.sessionId : null;
  if (!id) return json({ error: 'Payment not found.' }, 400);
  const res = await doFetch(`${STRIPE}/checkout/sessions/${id}`, { headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
  const s = (await res.json()) as { payment_status?: string; metadata?: { claim?: string } };
  if (!res.ok || s.payment_status !== 'paid') return json({ error: 'Payment not completed.' }, 402);
  if (s.metadata?.claim !== canonical(body.claim)) return json({ error: 'This payment was for a different flight.' }, 403);
  const claim = fromWire(body.claim);
  const top = evaluate(claim)[0];
  if (!top) return json({ error: 'Nothing to claim.' }, 422);
  const d = body.details ?? {};
  const str = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 300) : '');
  return json({ letter: letterText(claim, top, { names: str(d.names), bookingRef: str(d.bookingRef), flightNumber: str(d.flightNumber) }) });
}

export async function verifyStripeSignature(payload: string, header: string, secret: string, nowSec: number, tolerance = 300): Promise<boolean> {
  const parts = new Map<string, string[]>();
  for (const kv of header.split(',')) {
    const [k, v] = kv.split('=');
    if (k && v) parts.set(k.trim(), [...(parts.get(k.trim()) ?? []), v.trim()]);
  }
  const t = parts.get('t')?.[0];
  const sigs = parts.get('v1') ?? [];
  if (!t || !sigs.length || Math.abs(nowSec - Number(t)) > tolerance) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)));
  const hex = Array.from(mac, b => b.toString(16).padStart(2, '0')).join('');
  return sigs.some(s => timingSafeEqual(s, hex));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function webhook(req: Request, env: Env): Promise<Response> {
  if (!env.STRIPE_WEBHOOK_SECRET) return json({ error: 'Webhook not configured.' }, 503);
  const payload = await req.text();
  const ok = await verifyStripeSignature(payload, req.headers.get('stripe-signature') ?? '', env.STRIPE_WEBHOOK_SECRET, Math.floor(Date.now() / 1000));
  if (!ok) return json({ error: 'Bad signature' }, 400);
  const event = JSON.parse(payload) as { type?: string };
  return json({ received: true, type: event.type ?? null });
}
