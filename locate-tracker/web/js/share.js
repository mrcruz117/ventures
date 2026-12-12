// Share a ticket with the crew as a link. The ticket travels inside the link's #fragment, which
// browsers never send to the server, so sharing needs no account and no backend.
import { STATES, ZONES } from './states.js';

const FIELDS = ['state', 'tz', 'ticketNumber', 'job', 'address', 'notifiedAt', 'printedStart', 'printedExpires', 'notes', 'workStarted'];
const STATUSES = new Set(['pending', 'marked', 'clear', 'conflict']);

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeTicket(t) {
  const o = {};
  for (const k of FIELDS) if (t[k] !== undefined && t[k] !== '' && t[k] !== false) o[k] = t[k];
  o.responses = (t.responses || []).map((r) => [r.name, r.status]);
  return b64urlEncode(JSON.stringify(o));
}

// Returns a clean ticket or null. Shared links are untrusted input: whitelist and cap everything.
export function decodeTicket(s) {
  let o;
  try { o = JSON.parse(b64urlDecode(String(s || ''))); } catch { return null; }
  if (o && Array.isArray(o.responses)) o.responses = o.responses.map((r) => (Array.isArray(r) ? { name: r[0], status: r[1] } : r));
  return sanitizeTicket(o);
}

// Whitelist, type-check and cap every field of an untrusted ticket (share link or backup file).
// Returns a clean ticket or null; anything that would later make the engine throw is rejected here.
export function sanitizeTicket(o) {
  if (!o || typeof o !== 'object' || !Object.hasOwn(STATES, o.state)) return null;
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  const date = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v) ? v : undefined);
  const t = {
    state: o.state,
    ticketNumber: str(o.ticketNumber, 40),
    job: str(o.job, 120),
    address: str(o.address, 200),
    notifiedAt: date(o.notifiedAt),
    printedStart: date(o.printedStart),
    printedExpires: date(o.printedExpires),
    notes: str(o.notes, 500),
    workStarted: o.workStarted === true,
    tz: ZONES[o.state] && ZONES[o.state].some(([id]) => id === o.tz) ? o.tz : undefined,
    responses: Array.isArray(o.responses)
      ? o.responses.slice(0, 40).filter((r) => r && typeof r === 'object' && typeof r.name === 'string')
        .map((r) => ({ name: r.name.slice(0, 80), status: STATUSES.has(r.status) ? r.status : 'pending' }))
      : [],
  };
  if (!t.notifiedAt) return null;
  return t;
}
