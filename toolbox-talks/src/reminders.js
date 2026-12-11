// Weekly reminder job. Run from a scheduler (e.g. cron, Monday 6am local):
//   node --no-warnings src/reminders.js            # sends if RESEND_API_KEY + EMAIL_FROM are set
//   node --no-warnings src/reminders.js --dry-run  # prints what would be sent
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { coverage } from './coverage.js';
import { weeklyEmail, emailEnabled, sendEmail } from './email.js';

export async function runReminders({ db, env = process.env, dryRun = false, today = new Date(), fetchImpl = fetch, log = console.log }) {
  const baseUrl = env.BASE_URL || 'http://localhost:8080';
  const send = !dryRun && emailEnabled(env);
  const out = [];
  for (const company of db.reminderRecipients()) {
    const meetings = db.meetings(company.id);
    const crews = [{ id: null, name: 'Owner' }, ...db.foremen(company.id)];
    const msg = weeklyEmail({ company, recentSlugs: meetings.map((m) => m.talk_slug), coverage: meetings.length ? coverage(meetings, crews, { today }) : null, baseUrl, today, mailingAddress: env.MAILING_ADDRESS || '' });
    if (send) await sendEmail(msg, { env, fetchImpl });
    else log(`[dry-run] to=${msg.to} subject="${msg.subject}"`);
    out.push(msg);
  }
  return { sent: send ? out.length : 0, built: out.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await runReminders({ db: openDb(), dryRun: process.argv.includes('--dry-run') || !emailEnabled() });
  console.log(`reminders: built ${r.built}, sent ${r.sent}${emailEnabled() ? '' : ' (email not configured)'}`);
}
