import { toWire } from '../checkout/wire.ts';
import type { Details } from '../letter/letter.ts';
import type { Claim } from '../rules/types.ts';

declare const __CHECKOUT__: 'free' | 'stripe';
declare const __API__: string;

export const MODE: 'free' | 'stripe' = typeof __CHECKOUT__ === 'undefined' ? 'free' : __CHECKOUT__;
const API = typeof __API__ === 'undefined' ? '/api' : __API__;
export const PRICE_LABEL = '$9';

export async function checkout(c: Claim): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${API}/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ claim: toWire(c), returnTo: location.origin + location.pathname })
    });
    const body = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !body.url) return { ok: false, message: body.error ?? 'Checkout is unavailable right now. Try again in a minute.' };
    location.assign(body.url);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Couldn’t reach checkout. Check your connection and try again.' };
  }
}

export async function fetchLetter(c: Claim, d: Details): Promise<string | null> {
  const sessionId = new URLSearchParams(location.search).get('paid');
  if (!sessionId) return null;
  try {
    const res = await fetch(`${API}/letter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, claim: toWire(c), details: d })
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { letter?: string };
    return body.letter ?? null;
  } catch {
    return null;
  }
}
