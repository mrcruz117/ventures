// Optional AI extraction. Enabled only when ANTHROPIC_API_KEY and AI_MODEL are both set.
// Any failure returns null so the app falls back to parsed fields + manual review.
import { parseDate, parseMoney } from '../web/js/compliance.js';

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.AI_MODEL);
}

const S = { anyOf: [{ type: 'string' }, { type: 'null' }] };
const N = { anyOf: [{ type: 'number' }, { type: 'null' }] };
const B = { anyOf: [{ type: 'boolean' }, { type: 'null' }] };
const PROPS = {
  insured: S, producer: S, holder: S, issued: S,
  gl_eff: S, gl_exp: S, gl_occ: N, gl_agg: N, gl_addl: B, gl_subr: B,
  auto_exp: S, auto_csl: N, umb_exp: S, umb_occ: N, wc_exp: S, wc_el: N, wc_subr: B,
};
const SCHEMA = { type: 'object', properties: PROPS, required: Object.keys(PROPS), additionalProperties: false };

const PROMPT = `This PDF is a certificate of liability insurance (usually an ACORD 25).
Extract these fields. Use null for anything not shown. Dates as MM/DD/YYYY. Limits as plain dollar numbers.
- insured, producer (agent/broker), holder (certificate holder name), issued (certificate date)
- gl_*: commercial general liability: effective, expiration, each occurrence, general aggregate,
  gl_addl = ADDL INSD box marked for the GL row, gl_subr = SUBR WVD box marked for the GL row
- auto_exp, auto_csl: automobile liability expiration and combined single limit
- umb_exp, umb_occ: umbrella/excess expiration and each occurrence
- wc_exp, wc_el, wc_subr: workers compensation expiration, E.L. each accident, SUBR WVD marked
Only report what the certificate actually shows; do not infer coverage.`;

export function normalize(raw) {
  const f = {};
  if (!raw || typeof raw !== 'object') return f;
  for (const k of Object.keys(PROPS)) {
    const v = raw[k];
    if (v == null || v === '') continue;
    if (PROPS[k] === S) {
      if (/_exp$|_eff$|^issued$/.test(k)) { const d = parseDate(v); if (d) f[k] = d; }
      else f[k] = String(v).trim().slice(0, 200);
    } else if (PROPS[k] === N) { const n = parseMoney(v); if (n != null) f[k] = n; }
    else if (typeof v === 'boolean') f[k] = v;
  }
  return f;
}

/** Returns normalized fields or null. Never throws. */
export async function aiExtract(pdfBuf) {
  if (!aiEnabled()) return null;
  try {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
    const res = await client.messages.create({
      model: process.env.AI_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(pdfBuf).toString('base64') } },
          { type: 'text', text: PROMPT },
        ],
      }],
    });
    if (res.stop_reason === 'refusal') return null;
    const text = res.content.find(b => b.type === 'text')?.text;
    if (!text) return null;
    return normalize(JSON.parse(text));
  } catch (e) {
    console.error('AI extraction failed:', e?.status || '', e?.message || e);
    return null;
  }
}

/** Parsed fields win where present; AI fills gaps. Booleans: true from either source wins. */
export function merge(parsed, ai) {
  if (!ai) return parsed;
  const out = { ...ai, ...parsed };
  for (const k of ['gl_addl', 'gl_subr', 'wc_subr']) if (parsed[k] === true || ai[k] === true) out[k] = true;
  return out;
}
