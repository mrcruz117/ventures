// Email alerts to the owner. Off unless POSTMARK_TOKEN and EMAIL_FROM are set.
// Each alert is sent at most once (keyed in the notifications table).
import { coolingStatus } from './rules.js';
import { localDate, startOfLocalDay, addDays, fmtTime } from './time.js';

export function emailConfig(env = process.env) {
  return { enabled: Boolean(env.POSTMARK_TOKEN && env.EMAIL_FROM), token: env.POSTMARK_TOKEN, from: env.EMAIL_FROM, baseUrl: env.BASE_URL || '' };
}

export function postmarkSender(cfg, fetchImpl = fetch) {
  return async ({ to, subject, text }) => {
    const r = await fetchImpl('https://api.postmarkapp.com/email', {
      method: 'POST',
      headers: { 'X-Postmark-Server-Token': cfg.token, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ From: cfg.from, To: to, Subject: subject, TextBody: text, MessageStream: 'outbound' }),
    });
    if (!r.ok) throw new Error(`Email failed: ${r.status}`);
  };
}

const MISSED_CHECK_HOUR = 14; // local time: by 2pm, every cooler/freezer should have been checked once

function localHour(ms, tz) {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date(ms)));
}

// Work out which alerts are due for one location. Pure apart from db reads; returns [{key, subject, text}].
export function dueAlerts(db, loc, now, baseUrl = '') {
  const out = [];
  const link = baseUrl ? `\n\nOpen TempLog: ${baseUrl}/app` : '';
  for (const b of db.openCooling(loc.id)) {
    const st = coolingStatus({ startedAt: b.started_at, ambient: !!b.ambient, readings: b.readings }, now);
    if (st.status === 'fail') {
      out.push({
        key: `cooling-fail:${b.id}`,
        subject: `Cooling missed a deadline: ${b.item}`,
        text: `${b.item} (started ${fmtTime(b.started_at, loc.tz)} by ${b.initials}) did not cool in time: ${st.message}.\n\nUsual corrective action: reheat to 165°F and restart cooling, or discard. Ask staff to record what they did on the batch in TempLog.${link}`,
      });
    }
  }
  if (localHour(now, loc.tz) >= MISSED_CHECK_HOUR) {
    const day = localDate(now, loc.tz);
    const a = startOfLocalDay(day, loc.tz);
    const b = startOfLocalDay(addDays(day, 1), loc.tz);
    if (loc.created_at < a) {
      const checked = new Set(db.entries(loc.id, a, b).filter((e) => e.equipment_id).map((e) => e.equipment_id));
      const missing = db.equipment(loc.id).filter((e) => e.kind !== 'hot_hold' && !checked.has(e.id));
      if (missing.length) {
        out.push({
          key: `missed:${day}`,
          subject: `Not checked yet today: ${missing.map((m) => m.name).join(', ')}`,
          text: `As of ${fmtTime(now, loc.tz)}, nobody has logged a temperature today for: ${missing.map((m) => m.name).join(', ')}.${link}`,
        });
      }
    }
  }
  return out;
}

// Run one pass over all locations. `send` is injected (tests use a fake).
export async function runAlerts(db, { now = Date.now(), send, baseUrl = '' } = {}) {
  const sent = [];
  for (const loc of db.allLocations()) {
    if (!db.alertsOn(loc)) continue;
    const owner = db.ownerOf(loc);
    if (!owner) continue;
    let extra = [];
    try { extra = JSON.parse(loc.settings || '{}').alertEmails || []; } catch {}
    const to = [owner.email, ...extra].join(', ');
    for (const a of dueAlerts(db, loc, now, baseUrl)) {
      if (!db.claimNotification(loc.id, a.key, now)) continue; // already sent
      try {
        await send({ to, subject: `[TempLog] ${a.subject}`, text: a.text });
        sent.push({ loc: loc.id, key: a.key });
      } catch (e) {
        db.releaseNotification(loc.id, a.key);
        console.error('alert send failed', e.message);
      }
    }
  }
  return sent;
}
