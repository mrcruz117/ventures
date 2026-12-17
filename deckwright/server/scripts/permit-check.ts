#!/usr/bin/env node
// Daily job: for paid orders 3 weeks to 18 months old, in a city we can read, look the site address up in that
// city's public permit data. Stores one row per order. Prints city-level counts only (never addresses).
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { config } from '../src/config.ts';
import { open } from '../src/db.ts';
import type { OrderRecord } from '../src/db.ts';
import * as mail from '../src/email.ts';
import * as pages from '../src/pages.ts';
import * as P from '../src/permits.ts';
import type { FetchLike } from '../src/permits.ts';

const DAY = 86400000;

interface OrderWithPermitCheck extends OrderRecord {
  last: number | null;
  prev: string | null;
}

export interface PermitSummaryRow {
  city: string | null;
  checked: number;
  found: number | null;
  approved: number | null;
  in_review: number | null;
  dead: number | null;
}

export interface RunOptions {
  fetchImpl?: FetchLike;
  now?: number;
}

export async function run(db: DatabaseSync, { fetchImpl = fetch, now = Date.now() }: RunOptions = {}): Promise<number> {
  const orders = db.prepare("SELECT o.*, c.checked AS last, c.outcome AS prev FROM orders o LEFT JOIN permit_checks c ON c.order_id = o.id WHERE o.status IN ('paid','issued') AND o.created < ? AND o.created > ?").all(now - 21 * DAY, now - 548 * DAY) as unknown as OrderWithPermitCheck[];
  const up = db.prepare('INSERT INTO permit_checks (order_id, source, city, found, permit, raw_status, outcome, checked) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET found=excluded.found, permit=excluded.permit, raw_status=excluded.raw_status, outcome=excluded.outcome, checked=excluded.checked, checks=checks+1');
  let n = 0;
  for (const o of orders) {
    if (!P.sourceForZip(o.zip)) continue;
    if (o.prev === 'finaled' || o.prev === 'dead') continue;
    if (o.last && now - o.last < 7 * DAY) continue;
    try {
      const r = await P.lookup({ addr: o.addr, zip: o.zip, kind: o.kind, sinceMs: o.created }, fetchImpl);
      if (!r.covered) continue;
      up.run(
        o.id,
        r.source,
        'city' in r ? r.city : null,
        r.found ? 1 : 0,
        r.found ? (r.permit.permit ?? null) : null,
        r.found ? (r.permit.status ?? null) : null,
        r.found ? r.permit.outcome : 'none',
        now,
      );
      n++;
    } catch (e: unknown) {
      console.error('[permits]', o.id, e instanceof Error ? e.message : String(e));
    }
  }
  await ask(db, { now });
  return n;
}

export async function ask(db: DatabaseSync, { now = Date.now() }: { now?: number } = {}): Promise<number> {
  const rows = db.prepare("SELECT o.* FROM orders o LEFT JOIN outcomes x ON x.order_id = o.id LEFT JOIN permit_checks c ON c.order_id = o.id WHERE o.status = 'paid' AND o.pro_id IS NULL AND o.email IS NOT NULL AND x.order_id IS NULL AND (c.found IS NULL OR c.found = 0) AND o.created < ? AND o.created > ?").all(now - 42 * DAY, now - 120 * DAY) as unknown as OrderRecord[];
  const mark = db.prepare('INSERT OR IGNORE INTO outcomes (order_id, asked) VALUES (?, ?)');
  for (const o of rows) {
    if (!o.email) continue;
    const r = await mail.send({ to: o.email, ...pages.outcomeEmail(o, `${config.publicUrl}/order/${o.token}/outcome`) });
    if (r.ok) mark.run(o.id, now);
  }
  return rows.length;
}

export function summary(db: DatabaseSync): PermitSummaryRow[] {
  return db.prepare("SELECT city, COUNT(*) AS checked, SUM(found) AS found, SUM(outcome IN ('issued','finaled')) AS approved, SUM(outcome = 'in_review') AS in_review, SUM(outcome = 'dead') AS dead FROM permit_checks GROUP BY city ORDER BY checked DESC").all() as unknown as PermitSummaryRow[];
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const db = open(config.dataDir);
  const n = await run(db);
  console.log(`checked ${n} orders`);
  console.table(summary(db));
}
