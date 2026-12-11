// Weekly reminder email: this week's suggested talk (seasonal, not had recently), crew
// coverage, and one-click links. Sending is off until RESEND_API_KEY + EMAIL_FROM are set.
import { MONTHS } from './months.js';
import { getTalk } from './talks.js';
import { esc, talkUrl } from './views.js';

export function suggestTalk(company, recentSlugs, today = new Date()) {
  const month = MONTHS[today.getUTCMonth()];
  const fresh = (slug) => !recentSlugs.slice(0, 6).includes(slug);
  const forTrade = (slug) => getTalk(slug).trades.includes(company.trade || 'general');
  const slug = month.slugs.find((s) => fresh(s) && forTrade(s)) || month.slugs.find(fresh) || month.slugs[0];
  return { talk: getTalk(slug), month };
}

export function weeklyEmail({ company, recentSlugs = [], coverage = null, baseUrl, today = new Date(), mailingAddress = '' }) {
  const { talk, month } = suggestTalk(company, recentSlugs, today);
  const late = (coverage || []).filter((r) => r.status === 'late' || r.status === 'none');
  const subject = `This week's toolbox talk: ${talk.en.title} / ${talk.es.title}`;
  const planUrl = `${baseUrl}/app?go=1`;
  const unsubUrl = `${baseUrl}/u/${company.unsub_token}`;
  const text = [
    `${company.name}, here is a talk that fits ${month.en}:`,
    '',
    `${talk.en.title} — ${talk.en.summary}`,
    `${talk.es.title} — ${talk.es.summary}`,
    '',
    `Start the meeting and get your sign-in link: ${planUrl}`,
    `Read or print it first: ${baseUrl}${talkUrl(talk, 'en')}`,
    ...(late.length ? ['', `No meeting in over two weeks: ${late.map((r) => r.crew.name).join(', ')}.`] : []),
    '',
    '—',
    `Stop these emails: ${unsubUrl}`,
    mailingAddress,
  ].join('\n');
  const html = `<!doctype html><html><body style="font-family:system-ui,Segoe UI,Roboto,sans-serif;color:#14202b;max-width:560px;margin:0 auto;padding:16px">
<p style="margin:0 0 12px">${esc(company.name)}, here is a talk that fits ${esc(month.en)}:</p>
<div style="border:1px solid #d9d6cc;border-radius:10px;padding:14px;margin:0 0 16px">
<p style="margin:0;font-weight:700;font-size:18px">${esc(talk.en.title)}</p>
<p style="margin:4px 0 10px;color:#56636f">${esc(talk.en.summary)}</p>
<p style="margin:0;font-weight:700">${esc(talk.es.title)}</p>
<p style="margin:4px 0 0;color:#56636f">${esc(talk.es.summary)}</p>
</div>
<p><a href="${esc(planUrl)}" style="display:inline-block;background:#e8590c;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">Start this week's meeting</a></p>
<p><a href="${esc(baseUrl + talkUrl(talk, 'en'))}">Read or print it first</a> · <a href="${esc(baseUrl + talkUrl(talk, 'es'))}">En español</a></p>
${late.length ? `<p style="background:#ffe3e3;padding:10px;border-radius:8px">No meeting in over two weeks: <strong>${late.map((r) => esc(r.crew.name)).join(', ')}</strong>.</p>` : ''}
<p style="color:#56636f;font-size:12px;margin-top:24px"><a href="${esc(unsubUrl)}" style="color:#56636f">Stop these emails</a>${mailingAddress ? ` · ${esc(mailingAddress)}` : ''}</p>
</body></html>`;
  return { to: company.email, subject, text, html, talk };
}

export const emailEnabled = (env = process.env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

export async function sendEmail(msg, { env = process.env, fetchImpl = fetch } = {}) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) throw new Error(`email send failed: ${res.status}`);
  return true;
}
