'use strict';
const fs = require('fs');
const path = require('path');
const config = require('./config');

async function send({ to, subject, text, html }) {
  if (!to) return { ok: false };
  if (!config.resendKey) {
    const dir = path.join(config.dataDir, 'outbox');
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `${Date.now()}-${String(to).replace(/[^a-z0-9@.]/gi, '_')}.json`);
    fs.writeFileSync(f, JSON.stringify({ to, subject, text, html }, null, 2));
    console.log(`[mail] outbox: ${subject} -> ${to}`);
    return { ok: true, outbox: f };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: config.mailFrom, to: [to], subject, text, html, reply_to: config.supportEmail }),
  });
  if (!res.ok) console.error('[mail] resend failed', res.status, await res.text().catch(() => ''));
  return { ok: res.ok };
}
module.exports = { send };
