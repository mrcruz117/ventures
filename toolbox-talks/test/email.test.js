import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeklyEmail, suggestTalk, sendEmail, emailEnabled } from '../src/email.js';
import { runReminders } from '../src/reminders.js';
import { openDb } from '../src/db.js';

const dec = new Date('2026-12-07T12:00:00Z');
const company = { id: 1, name: 'Ramos <Roofing>', trade: 'roofing', email: 'a@example.com', unsub_token: 'u1' };

test('suggests a seasonal talk the crew has not had recently', () => {
  assert.equal(suggestTalk(company, [], dec).talk.slug, 'cold-stress');
  assert.notEqual(suggestTalk(company, ['cold-stress'], dec).talk.slug, 'cold-stress');
  assert.equal(suggestTalk(company, [], new Date('2026-07-06T00:00:00Z')).talk.slug, 'heat-illness-prevention');
});

test('email content: both languages, plan link, unsubscribe, escaped, late crews', () => {
  const m = weeklyEmail({ company, baseUrl: 'https://x.test', today: dec, mailingAddress: 'PO Box 1',
    coverage: [{ crew: { name: 'Luis' }, status: 'late' }, { crew: { name: 'Ana' }, status: 'ok' }] });
  assert.match(m.subject, /Cold Stress.*Estrés por frío/);
  assert.match(m.html, /Ramos &lt;Roofing&gt;/);
  assert.match(m.html, /https:\/\/x\.test\/app\?go=1/);
  assert.match(m.html, /https:\/\/x\.test\/u\/u1/);
  assert.match(m.text, /No meeting in over two weeks: Luis\./);
  assert.doesNotMatch(m.text, /Ana/);
  assert.match(m.text, /PO Box 1/);
});

test('sending is off without keys; Resend request shape when on', async () => {
  assert.equal(emailEnabled({}), false);
  let seen;
  await sendEmail({ to: 'a@b.co', subject: 's', html: 'h', text: 't' }, { env: { RESEND_API_KEY: 'k', EMAIL_FROM: 'CrewTalk <hi@x.test>' }, fetchImpl: async (u, o) => { seen = { u, o }; return { ok: true }; } });
  assert.equal(seen.u, 'https://api.resend.com/emails');
  assert.deepEqual(JSON.parse(seen.o.body).to, ['a@b.co']);
});

test('reminder job skips opted-out and email-less companies', async () => {
  const db = openDb(':memory:');
  const a = db.createCompany({ name: 'A', email: 'a@example.com', trade: 'roofing' });
  db.createCompany({ name: 'B', email: '', trade: 'roofing' });
  const c = db.createCompany({ name: 'C', email: 'c@example.com', trade: 'concrete' });
  assert.equal(db.unsubscribe(c.unsub_token), 1);
  const logs = [];
  const r = await runReminders({ db, env: {}, today: dec, log: (l) => logs.push(l) });
  assert.equal(r.built, 1);
  assert.equal(r.sent, 0);
  assert.match(logs[0], /to=a@example.com/);
  let sent = 0;
  const r2 = await runReminders({ db, env: { RESEND_API_KEY: 'k', EMAIL_FROM: 'f@x.test' }, today: dec, fetchImpl: async () => { sent++; return { ok: true }; } });
  assert.equal(r2.sent, 1);
  assert.equal(sent, 1);
  assert.ok(a.unsub_token);
});
