import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import * as P from '../src/permits.ts';
import type { FetchLike } from '../src/permits.ts';

interface OutboxMail {
  to: string;
  subject: string;
  text: string;
}

const prevDataDir = process.env.DATA_DIR;
let dataDir: string | undefined;

function ensureDataDir(): string {
  if (!dataDir) {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-p-'));
    process.env.DATA_DIR = dataDir;
  }
  return dataDir;
}

after(() => {
  if (prevDataDir === undefined) delete process.env.DATA_DIR;
  else process.env.DATA_DIR = prevDataDir;
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

test('address parsing keeps the house number and the street core', () => {
  assert.deepEqual(P.parseAddress('1515 11th Ave, San Francisco, CA'), { number: '1515', street: '11' });
  assert.deepEqual(P.parseAddress('7 N Kilbourne Ct SW'), { number: '7', street: 'Kilbourne' });
  assert.equal(P.parseAddress('Lot 4, Hill Rd'), null);
});

test('ZIPs route to the right city source; others are not covered', () => {
  assert.equal(P.sourceForZip('98107'), 'seattle');
  assert.equal(P.sourceForZip('60614'), 'chicago');
  assert.equal(P.sourceForZip('20814'), 'montgomerymd');
  assert.equal(P.sourceForZip('43004'), null);
});

test('status words normalize', () => {
  assert.equal(P.normalize('Issued'), 'issued');
  assert.equal(P.normalize('Reviews In Process'), 'in_review');
  assert.equal(P.normalize('Finaled'), 'finaled');
  assert.equal(P.normalize('Withdrawn'), 'dead');
});

test('job checks eligible orders and reports city counts only', async () => {
  const dir = ensureDataDir();
  const { open } = await import('../src/db.ts');
  const job = await import('../scripts/permit-check.ts');
  const db = open(dir);
  try {
    const old = Date.now() - 40 * 86400000;
    const ins = db.prepare('INSERT INTO orders (id, token, kind, status, email, name, addr, zip, design, amount, created) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    ins.run('DW-1', 't1', 'deck', 'paid', 'a@x', 'A', '3724 N Bosworth Ave', '60613', '{}', 7900, old);
    ins.run('DW-2', 't2', 'deck', 'paid', 'b@x', 'B', '1 Main St', '43004', '{}', 7900, old);
    ins.run('DW-3', 't3', 'deck', 'paid', 'c@x', 'C', '9 Elm St', '60614', '{}', 7900, Date.now());
    const urls: string[] = [];
    const fake: FetchLike = async (u) => {
      urls.push(decodeURIComponent(u));
      return { ok: true, json: async () => [{ permit_: 'B1', work_description: 'NEW REAR WOOD DECK', permit_status: 'ACTIVE', street_number: '3724', street_name: 'BOSWORTH' }] };
    };
    assert.equal(await job.run(db, { fetchImpl: fake }), 1);
    assert.match(urls[0], /data\.cityofchicago\.org/);
    assert.match(urls[0], /street_number = '3724'/);
    const s = job.summary(db);
    assert.deepEqual(s.map((r) => [r.city, r.checked, r.approved]), [['Chicago, IL', 1, 1]]);
    assert.equal(await job.run(db, { fetchImpl: fake }), 0, 'waits a week before re-checking');
  } finally {
    db.close();
  }
});

test('orders the open data can’t cover get a one-tap question at six weeks, once', async () => {
  const dir = ensureDataDir();
  const { open } = await import('../src/db.ts');
  const job = await import('../scripts/permit-check.ts');
  const db = open(dir);
  try {
    db.prepare('INSERT INTO orders (id, token, kind, status, email, name, addr, zip, design, amount, created) VALUES (\'DW-9\',\'t9\',\'deck\',\'paid\',\'z@x\',\'Z\',\'5 Oak Ln\',\'43004\',\'{"width":12,"depth":10}\',7900,?)').run(Date.now() - 50 * 86400000);
    assert.equal(await job.ask(db), 1);
    assert.equal(await job.ask(db), 0);
    const out = fs.readdirSync(path.join(dir, 'outbox')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, 'outbox', f), 'utf8')) as OutboxMail);
    assert.ok(out.some((m) => m.to === 'z@x' && /order\/t9\/outcome\?r=approved/.test(m.text)));
  } finally {
    db.close();
  }
});
