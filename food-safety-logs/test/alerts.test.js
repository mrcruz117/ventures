import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { runAlerts, dueAlerts, emailConfig, postmarkSender } from '../src/alerts.js';

const H = 3600_000;
// Signed up the day before; Chicago is UTC-6 in December.
const created = Date.UTC(2026, 11, 10, 15);
const at = (h) => Date.UTC(2026, 11, 11, h + 6); // local Chicago hour on Dec 11

function setup() {
  const db = openDb();
  const { locationId } = db.createUser('owner@example.com', 'secret123', 'Rosa', 'America/Chicago', created);
  return { db, locId: locationId };
}

test('email is off without config', () => {
  assert.equal(emailConfig({}).enabled, false);
  assert.equal(emailConfig({ POSTMARK_TOKEN: 'x', EMAIL_FROM: 'a@b.co' }).enabled, true);
});

test('missed-check alert only after 2pm local, once per day, only for unchecked units', async () => {
  const { db, locId } = setup();
  const loc = () => db.locationById(locId);
  assert.equal(dueAlerts(db, loc(), at(13)).length, 0);
  const cooler = db.equipment(locId).find((e) => e.kind === 'cooler');
  db.addEntry(locId, { type: 'cooler', equipment_id: cooler.id, temp: 38, status: 'ok', initials: 'A' }, at(9));
  const sent = [];
  const send = async (m) => { sent.push(m); };
  await runAlerts(db, { now: at(14), send });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'owner@example.com');
  assert.doesNotMatch(sent[0].subject, /Walk-in cooler/);
  assert.match(sent[0].subject, /Reach-in cooler, Freezer/);
  await runAlerts(db, { now: at(16), send });
  assert.equal(sent.length, 1, 'not repeated the same day');
});

test('cooling failure alert once per batch; respects owner opt-out; retries after send failure', async () => {
  const { db, locId } = setup();
  for (const e of db.equipment(locId)) db.addEntry(locId, { type: e.kind, equipment_id: e.id, temp: 30, status: 'ok', initials: 'A' }, at(8));
  db.startCooling(locId, { item: 'Chili', ambient: false, startTemp: 140, initials: 'A' }, at(9));
  let fail = true;
  const sent = [];
  const send = async (m) => { if (fail) throw new Error('down'); sent.push(m); };
  const orig = console.error; console.error = () => {};
  await runAlerts(db, { now: at(12), send });
  console.error = orig;
  assert.equal(sent.length, 0);
  fail = false;
  await runAlerts(db, { now: at(12), send });
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /Cooling missed a deadline: Chili/);
  await runAlerts(db, { now: at(13), send });
  assert.equal(sent.length, 1);
  db.startCooling(locId, { item: 'Rice', ambient: false, startTemp: 140, initials: 'A' }, at(13));
  db.updateLocation(locId, { settings: JSON.stringify({ alerts: false }) });
  await runAlerts(db, { now: at(16), send });
  assert.equal(sent.length, 1, 'opted out');
});

test('postmark sender request shape', async () => {
  let cap;
  const send = postmarkSender({ token: 'tok', from: 'alerts@x.co' }, async (url, opts) => { cap = { url, opts }; return { ok: true }; });
  await send({ to: 'o@x.co', subject: 'S', text: 'T' });
  assert.equal(cap.url, 'https://api.postmarkapp.com/email');
  assert.equal(cap.opts.headers['X-Postmark-Server-Token'], 'tok');
  assert.deepEqual(JSON.parse(cap.opts.body), { From: 'alerts@x.co', To: 'o@x.co', Subject: 'S', TextBody: 'T', MessageStream: 'outbound' });
});

test('alerts go to owner plus extra recipients', async () => {
  const { db, locId } = setup();
  db.updateLocation(locId, { settings: JSON.stringify({ alertEmails: ['chef@example.com'] }) });
  const sent = [];
  await runAlerts(db, { now: at(15), send: async (m) => sent.push(m) });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'owner@example.com, chef@example.com');
});
