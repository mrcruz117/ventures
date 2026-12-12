// Weekly owner digest: what's expired, expiring, short or waiting. Sent only to the account owner.
// Sending uses Postmark's single-email API (POST https://api.postmarkapp.com/email with the
// X-Postmark-Server-Token header; fields From, To, Subject, HtmlBody, per Postmark's developer docs)
// and is off unless POSTMARK_TOKEN and DIGEST_FROM are set.
import { STATUS_LABEL, fmtDate } from '../web/js/compliance.js';

export const digestEnabled = () => Boolean(process.env.POSTMARK_TOKEN && process.env.DIGEST_FROM);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** vendors: vendorView results; inboxCount: number. Returns { subject, html, text, total }. */
export function buildDigest({ company, vendors, inboxCount = 0, baseUrl, today }) {
  const real = vendors.filter(v => !v.is_sample);
  const in30 = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10);
  const groups = [
    ['Expired', real.filter(v => v.status === 'expired')],
    ['Missing or not meeting requirements', real.filter(v => v.status === 'noncompliant' || v.status === 'missing')],
    ['Expiring in the next 30 days', real.filter(v => v.status === 'expiring' || (v.status === 'ok' && v.nextExpiry && v.nextExpiry <= in30))],
    ['New uploads to review', real.filter(v => v.cert && !v.cert.reviewed && (v.cert.source === 'vendor' || v.cert.source === 'email'))],
  ];
  const total = groups.reduce((n, [, l]) => n + l.length, 0) + inboxCount;
  const who = company || 'Your company';
  const subject = total ? `${who}: ${total} insurance certificate item${total === 1 ? '' : 's'} need attention` : `${who}: all vendor certificates in order`;
  const line = v => `${v.name}: ${STATUS_LABEL[v.status]}${v.nextExpiry ? `, next expiration ${fmtDate(v.nextExpiry)}` : ''}`;
  const text = [`Weekly certificate summary for ${who} (${fmtDate(today)})`, ''];
  let html = `<p>Weekly certificate summary for <strong>${esc(who)}</strong> (${esc(fmtDate(today))})</p>`;
  for (const [title, list] of groups) {
    if (!list.length) continue;
    text.push(`${title} (${list.length}):`, ...list.slice(0, 25).map(v => '- ' + line(v)), list.length > 25 ? `- and ${list.length - 25} more` : '', '');
    html += `<h3>${esc(title)} (${list.length})</h3><ul>${list.slice(0, 25).map(v => `<li>${esc(line(v))}</li>`).join('')}${list.length > 25 ? `<li>and ${list.length - 25} more</li>` : ''}</ul>`;
  }
  if (inboxCount) { text.push(`${inboxCount} emailed certificate(s) waiting to be assigned.`, ''); html += `<p>${inboxCount} emailed certificate(s) waiting to be assigned.</p>`; }
  if (!total) { text.push('Nothing needs attention this week.', ''); html += '<p>Nothing needs attention this week.</p>'; }
  text.push(`Open the chase list: ${baseUrl}/app/`, '', 'You get this weekly because you own this CertCheck account. Turn it off under Account.');
  html += `<p><a href="${esc(baseUrl)}/app/">Open CertCheck</a> to send requests from the chase list.</p><p style="color:#666;font-size:12px">You get this weekly because you own this CertCheck account. Turn it off under Account.</p>`;
  return { subject, html, text: text.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n'), total };
}

export async function sendDigestEmail(to, { subject, html }) {
  const res = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Postmark-Server-Token': process.env.POSTMARK_TOKEN },
    body: JSON.stringify({ From: process.env.DIGEST_FROM, To: to, Subject: subject, HtmlBody: html }),
  });
  if (!res.ok) throw new Error(`Postmark ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}
