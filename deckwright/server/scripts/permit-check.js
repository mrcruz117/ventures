#!/usr/bin/env node
'use strict';
// Daily job: for paid orders 3 weeks to 18 months old, in a city we can read, look the site address up in that
// city's public permit data. Stores one row per order. Prints city-level counts only (never addresses).
const config = require('../src/config');
const { open } = require('../src/db');
const P = require('../src/permits');
const DAY = 86400000;

async function run(db, { fetchImpl = fetch, now = Date.now() } = {}) {
  const orders = db.prepare("SELECT o.*, c.checked AS last, c.outcome AS prev FROM orders o LEFT JOIN permit_checks c ON c.order_id = o.id WHERE o.status IN ('paid','issued') AND o.created < ? AND o.created > ?").all(now - 21 * DAY, now - 548 * DAY);
  const up = db.prepare('INSERT INTO permit_checks (order_id, source, city, found, permit, raw_status, outcome, checked) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET found=excluded.found, permit=excluded.permit, raw_status=excluded.raw_status, outcome=excluded.outcome, checked=excluded.checked, checks=checks+1');
  let n = 0;
  for (const o of orders) {
    if (!P.sourceForZip(o.zip)) continue;
    if (o.prev === 'finaled' || o.prev === 'dead') continue;
    if (o.last && now - o.last < 7 * DAY) continue;
    try {
      const r = await P.lookup({ addr: o.addr, zip: o.zip, kind: o.kind, sinceMs: o.created }, fetchImpl);
      up.run(o.id, r.source, r.city || null, r.found ? 1 : 0, r.found ? r.permit.permit : null, r.found ? r.permit.status : null, r.found ? r.permit.outcome : 'none', now);
      n++;
    } catch (e) { console.error('[permits]', o.id, e.message); }
  }
  await ask(db, { now });
  return n;
}

async function ask(db, { now = Date.now() } = {}) {
  const mail = require('../src/email');
  const pages = require('../src/pages');
  const rows = db.prepare("SELECT o.* FROM orders o LEFT JOIN outcomes x ON x.order_id = o.id LEFT JOIN permit_checks c ON c.order_id = o.id WHERE o.status = 'paid' AND o.pro_id IS NULL AND o.email IS NOT NULL AND x.order_id IS NULL AND (c.found IS NULL OR c.found = 0) AND o.created < ? AND o.created > ?").all(now - 42 * DAY, now - 120 * DAY);
  const mark = db.prepare('INSERT OR IGNORE INTO outcomes (order_id, asked) VALUES (?, ?)');
  for (const o of rows) {
    const r = await mail.send({ to: o.email, ...pages.outcomeEmail(o, `${config.publicUrl}/order/${o.token}/outcome`) });
    if (r.ok) mark.run(o.id, now);
  }
  return rows.length;
}

function summary(db) {
  return db.prepare("SELECT city, COUNT(*) AS checked, SUM(found) AS found, SUM(outcome IN ('issued','finaled')) AS approved, SUM(outcome = 'in_review') AS in_review, SUM(outcome = 'dead') AS dead FROM permit_checks GROUP BY city ORDER BY checked DESC").all();
}

module.exports = { run, ask, summary };

if (require.main === module) {
  const db = open(config.dataDir);
  run(db).then((n) => { console.log(`checked ${n} orders`); console.table(summary(db)); });
}
