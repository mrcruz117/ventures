import assert from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { start as startFakeStripe } from './fake-stripe.ts';
import type { FakeStripeHandle } from './fake-stripe.ts';

interface CheckoutApiResponse {
  ok?: boolean;
  redirect?: string;
}

interface HealthResponse {
  ok: boolean;
  stripe: boolean;
  mail: boolean;
  backup: {
    lastSnapshotAt: string | null;
    lastSnapshotAgeSeconds: number | null;
    dailyCount: number;
    weeklyCount: number;
    offsite: boolean;
  };
}

const DECK = {
  shape: 'rect', width: 16, depth: 12, height: 48, attach: 'ledger',
  decking: 'composite', stairs: 'front', species: 'southernPine',
  soil: 2000, frost: 36, snow: 40, state: '', lot: { street: 'Elm St' },
};
const SHED = {
  width: 10, length: 12, pitch: '6', door: '48', load: 'S30',
  wind: '115', exposure: 'B', sdc: 'B', species: 'SPF', state: '',
};
const DAY = 86400000;
const tmpDirs: string[] = [];

function mkTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

const pdfPages = (buf: Buffer): number => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

async function freePort(): Promise<number> {
  return new Promise<number>((resolve) => {
    const s = http.createServer();
    s.listen(0, () => {
      const p = (s.address() as AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
}

async function pay(url: string): Promise<string> {
  const r = await fetch(url, { method: 'POST', redirect: 'manual' });
  assert.equal(r.status, 303);
  const loc = r.headers.get('location');
  assert.ok(loc);
  return loc;
}

let livePort: number;
let liveBase: string;
let fake: FakeStripeHandle;
let backupMod: typeof import('../src/backup.ts');
let configMod: typeof import('../src/config.ts');
let dbMod: typeof import('../src/db.ts');
let serverMod: typeof import('../src/server.ts');

before(async () => {
  livePort = await freePort();
  liveBase = `http://localhost:${livePort}`;
  const webhookSecret = 'whsec_backup_test';
  fake = await startFakeStripe({ webhookUrl: `${liveBase}/api/stripe/webhook`, webhookSecret });
  process.env.DATA_DIR = mkTmp('dw-init-data-');
  process.env.BACKUP_DIR = mkTmp('dw-init-bak-');
  process.env.PUBLIC_URL = liveBase;
  process.env.STRIPE_SECRET_KEY = 'sk_test_backup';
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;
  process.env.STRIPE_API_BASE = `http://localhost:${fake.port}`;
  process.env.SUPPORT_EMAIL = 'help@example.com';

  configMod = await import('../src/config.ts');
  dbMod = await import('../src/db.ts');
  backupMod = await import('../src/backup.ts');
  serverMod = await import('../src/server.ts');
});

after(() => {
  fake.server.close();
  for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
});

test('config defaults keep 14 daily, 8 weekly, 24h schedule, and offsite off', () => {
  const cfg = configMod.readConfig({});
  assert.equal(cfg.backup.enabled, true);
  assert.equal(cfg.backup.intervalMs, DAY);
  assert.equal(cfg.backup.keepDaily, 14);
  assert.equal(cfg.backup.keepWeekly, 8);
  assert.equal(cfg.backup.offsite, null);

  assert.throws(() => configMod.readConfig({ BACKUP_OFFSITE_ENDPOINT: 'https://r2.example.com' }), /Incomplete offsite backup config/);
  assert.throws(() => configMod.readConfig({ BACKUP_INTERVAL_HOURS: '0' }), /positive number/);
  assert.throws(() => configMod.readConfig({ BACKUP_KEEP_DAILY: '-1' }), /non-negative integer/);

  const custom = configMod.readConfig({
    BACKUP_DIR: '/var/backups/dw',
    BACKUP_INTERVAL_HOURS: '12',
    BACKUP_KEEP_DAILY: '7',
    BACKUP_KEEP_WEEKLY: '4',
    BACKUP_OFFSITE_ENDPOINT: 'https://acct.r2.cloudflarestorage.com/',
    BACKUP_OFFSITE_BUCKET: 'dw-bucket',
    BACKUP_OFFSITE_ACCESS_KEY_ID: 'ak',
    BACKUP_OFFSITE_SECRET_ACCESS_KEY: 'sk',
    BACKUP_OFFSITE_PREFIX: '/prod/',
  });
  assert.equal(custom.backup.dir, '/var/backups/dw');
  assert.equal(custom.backup.intervalMs, 12 * 3600000);
  assert.equal(custom.backup.keepDaily, 7);
  assert.equal(custom.backup.keepWeekly, 4);
  assert.deepEqual(custom.backup.offsite, {
    endpoint: 'https://acct.r2.cloudflarestorage.com',
    bucket: 'dw-bucket',
    region: 'auto',
    accessKeyId: 'ak',
    secretAccessKey: 'sk',
    prefix: 'prod',
  });
});

test('retention keeps strictly 14 daily and 8 weekly snapshots across 75 days', async () => {
  const dataDir = mkTmp('dw-ret-data-');
  const backupDir = mkTmp('dw-ret-bak-');
  const db = dbMod.open(dataDir);
  try {
    const startMs = Date.UTC(2026, 0, 5, 3, 0, 0);
    for (let i = 0; i < 75; i++) {
      await backupMod.takeSnapshot(db, { dir: backupDir, keepDaily: 14, keepWeekly: 8, offsite: null, now: startMs + i * DAY });
    }
    const { daily, weekly } = backupMod.listSnapshots(backupDir);
    assert.equal(daily.length, 14);
    assert.equal(weekly.length, 8);
    assert.equal(daily[0].name, 'deckwright-2026-03-07.db');
    assert.equal(daily[13].name, 'deckwright-2026-03-20.db');
    assert.equal(weekly[0].name, 'deckwright-2026-W05.db');
    assert.equal(weekly[7].name, 'deckwright-2026-W12.db');

    const sameDay = await backupMod.takeSnapshot(db, {
      dir: backupDir,
      keepDaily: 14,
      keepWeekly: 8,
      offsite: null,
      now: startMs + 74 * DAY + 3600000,
    });
    assert.equal(sameDay.dailyCount, 14);
    assert.equal(sameDay.weeklyCount, 8);
    assert.equal(sameDay.weeklyCreated, false);
    assert.equal(backupMod.listSnapshots(backupDir).daily.length, 14);
    assert.equal(backupMod.listSnapshots(backupDir).weekly.length, 8);
  } finally {
    db.close();
  }
});

test('snapshot taken during live writes restores into empty folder with working order pages and redrawn PDFs', async () => {
  const liveDataDir = mkTmp('dw-live-data-');
  const backupDir = mkTmp('dw-live-bak-');
  const restoredDataDir = mkTmp('dw-restored-data-');
  const restoredBackupDir = mkTmp('dw-restored-bak-');

  const liveDb = dbMod.open(liveDataDir);
  let clockMs = Date.UTC(2026, 11, 17, 12, 0, 0);
  const liveApp = await serverMod.create({ db: liveDb, dataDir: liveDataDir, backupDir, offsiteBackup: false, now: () => clockMs });
  await new Promise<void>((r) => liveApp.server.listen(livePort, () => r()));

  let restoredApp: Awaited<ReturnType<typeof serverMod.create>> | undefined;
  let restoredDb: DatabaseSync | undefined;

  try {
    const healthBefore = (await (await fetch(`${liveBase}/healthz`)).json()) as HealthResponse;
    assert.equal(healthBefore.ok, true);
    assert.equal(healthBefore.backup.lastSnapshotAt, null);
    assert.equal(healthBefore.backup.lastSnapshotAgeSeconds, null);
    assert.equal(healthBefore.backup.offsite, false);

    const deckCheckout = await fetch(`${liveBase}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'deck', name: 'Mina Park', addr: '44 Cedar Ave, Columbus, OH', zip: '43004', email: 'mina@example.com', design: DECK }),
    });
    assert.equal(deckCheckout.status, 200);
    const deckBack = await pay(((await deckCheckout.json()) as CheckoutApiResponse).redirect!);
    const deckToken = deckBack.match(/\/order\/([\w-]+)/)![1];
    await fetch(deckBack);

    const revRes = await fetch(`${liveBase}/api/orders/${deckToken}/revise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ design: { ...DECK, width: 18 } }),
    });
    assert.equal(revRes.status, 200);

    const redrawRes = await fetch(`${liveBase}/order/${deckToken}/redraw`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ note: 'Add joist hanger callout on sheet S2.' }).toString(),
    });
    assert.equal(redrawRes.status, 303);

    const shedCheckout = await fetch(`${liveBase}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'shed', name: 'Owen Grant', addr: '88 Maple Ln, Portland, OR', zip: '97201', email: 'owen@example.com', design: SHED }),
    });
    assert.equal(shedCheckout.status, 200);
    const shedBack = await pay(((await shedCheckout.json()) as CheckoutApiResponse).redirect!);
    const shedToken = shedBack.match(/\/order\/([\w-]+)/)![1];
    await fetch(shedBack);

    const subRes = await fetch(`${liveBase}/api/pro/subscribe`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email: 'builder@ridge.test', company: 'Ridge Builders' }).toString(),
    });
    assert.equal(subRes.status, 303);
    const welcomeUrl = await pay(subRes.headers.get('location')!);
    const welcomeRes = await fetch(welcomeUrl, { redirect: 'manual' });
    const proCookie = welcomeRes.headers.get('set-cookie')!.split(';')[0];

    const liveDeckPage = await (await fetch(`${liveBase}/order/${deckToken}`)).text();
    const liveShedPage = await (await fetch(`${liveBase}/order/${shedToken}`)).text();
    const liveDeckPdf = Buffer.from(await (await fetch(`${liveBase}/order/${deckToken}/plans.pdf`)).arrayBuffer());
    const liveShedPdf = Buffer.from(await (await fetch(`${liveBase}/order/${shedToken}/plans.pdf`)).arrayBuffer());
    assert.equal(pdfPages(liveDeckPdf), 10);
    assert.equal(pdfPages(liveShedPdf), 9);

    const liveDbPath = path.join(liveDataDir, 'deckwright.db');
    const SNAP_ACTIVE = 0;
    const STOP = 1;
    const COMMITTED_BATCHES = 2;
    const OVERLAP_COMMITS = 3;
    const BATCH_SIZE = 5;
    const PRE_BATCHES = 2;
    const sab = new SharedArrayBuffer(16);
    const ctrl = new Int32Array(sab);
    const writer = new Worker(
      `
      const { parentPort, workerData } = require('node:worker_threads');
      const { DatabaseSync } = require('node:sqlite');
      const ctrl = new Int32Array(workerData.sab);
      const db = new DatabaseSync(workerData.dbPath);
      try {
        db.exec('PRAGMA busy_timeout = 5000;');
        const ins = db.prepare('INSERT INTO orders (id, token, kind, status, email, name, addr, zip, design, amount, created) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
        const padDesign = JSON.stringify({ pad: 'x'.repeat(4096) });
        db.exec('BEGIN IMMEDIATE');
        for (let i = 0; i < 500; i++) {
          ins.run('DW-SEED-' + i, 'tok-seed-' + i, 'deck', 'pending', 'w@example.com', 'Seed ' + i, '1 Main St', '43004', padDesign, 7900, Date.now());
        }
        db.exec('COMMIT');

        let batch = 0;
        const insertRow = (b, i) => {
          ins.run('DW-W-' + b + '-' + i, 'tok-w-' + b + '-' + i, 'deck', 'pending', 'w@example.com', 'Writer ' + b + '-' + i, '1 Main St', '43004', '{}', 7900, Date.now());
        };

        for (let b = 0; b < workerData.preBatches; b++) {
          batch++;
          db.exec('BEGIN IMMEDIATE');
          for (let i = 0; i < workerData.batchSize; i++) insertRow(batch, i);
          db.exec('COMMIT');
          Atomics.store(ctrl, 2, batch);
        }

        batch++;
        db.exec('BEGIN IMMEDIATE');
        for (let i = 0; i < 3; i++) insertRow(batch, i);
        parentPort.postMessage({ type: 'ready' });

        Atomics.wait(ctrl, 0, 0);

        for (let i = 3; i < workerData.batchSize; i++) insertRow(batch, i);
        db.exec('COMMIT');
        Atomics.add(ctrl, 3, 1);
        Atomics.store(ctrl, 2, batch);

        while (Atomics.load(ctrl, 1) === 0) {
          batch++;
          const activeBefore = Atomics.load(ctrl, 0) === 1;
          db.exec('BEGIN IMMEDIATE');
          for (let i = 0; i < workerData.batchSize; i++) insertRow(batch, i);
          db.exec('COMMIT');
          if (activeBefore || Atomics.load(ctrl, 0) === 1) Atomics.add(ctrl, 3, 1);
          Atomics.store(ctrl, 2, batch);
        }

        parentPort.postMessage({ type: 'done', batches: batch });
      } finally {
        db.close();
      }
      `,
      { eval: true, workerData: { dbPath: liveDbPath, sab, preBatches: PRE_BATCHES, batchSize: BATCH_SIZE } },
    );

    const writerReady = new Promise<void>((resolve, reject) => {
      const onMessage = (msg: { type?: string }) => {
        if (msg?.type === 'ready') {
          writer.off('message', onMessage);
          resolve();
        }
      };
      writer.on('message', onMessage);
      writer.on('error', reject);
    });
    const writerDone = new Promise<number>((resolve, reject) => {
      writer.on('message', (msg: { type?: string; batches?: number }) => {
        if (msg?.type === 'done') resolve(msg.batches ?? 0);
      });
      writer.on('error', reject);
    });

    let totalBatches = 0;
    let beforeBatches = 0;
    let afterBatches = 0;
    let overlapCommits = 0;
    let snap: Awaited<ReturnType<typeof backupMod.takeSnapshot>>;
    try {
      await writerReady;
      beforeBatches = Atomics.load(ctrl, COMMITTED_BATCHES);
      Atomics.store(ctrl, SNAP_ACTIVE, 1);
      Atomics.notify(ctrl, SNAP_ACTIVE);
      snap = await backupMod.takeSnapshot(liveDb, { dir: backupDir, offsite: null, now: clockMs });
      Atomics.store(ctrl, SNAP_ACTIVE, 0);
      afterBatches = Atomics.load(ctrl, COMMITTED_BATCHES);
      overlapCommits = Atomics.load(ctrl, OVERLAP_COMMITS);

      const postTarget = afterBatches + 1;
      for (let i = 0; i < 200 && Atomics.load(ctrl, COMMITTED_BATCHES) < postTarget; i++) {
        await new Promise((r) => setTimeout(r, 5));
      }
      Atomics.store(ctrl, STOP, 1);
      totalBatches = await writerDone;
    } finally {
      Atomics.store(ctrl, SNAP_ACTIVE, 1);
      Atomics.notify(ctrl, SNAP_ACTIVE);
      Atomics.store(ctrl, STOP, 1);
      await writer.terminate();
    }

    assert.equal(beforeBatches, PRE_BATCHES, 'writer committed pre-snapshot batches before snapshot began');
    assert.ok(afterBatches > beforeBatches, 'writer committed transactions while snapshot ran');
    assert.ok(overlapCommits > 0, 'write transactions overlapped snapshot execution');
    assert.ok(totalBatches > afterBatches, 'writer kept committing after snapshot finished');
    assert.ok(snap.dailyPath && fs.existsSync(snap.dailyPath));
    assert.ok(snap.weeklyPath && fs.existsSync(snap.weeklyPath));

    clockMs += 125_000;
    const healthAfter = (await (await fetch(`${liveBase}/healthz`)).json()) as HealthResponse;
    assert.equal(healthAfter.ok, true);
    assert.equal(healthAfter.backup.lastSnapshotAt, new Date(clockMs - 125_000).toISOString());
    assert.equal(healthAfter.backup.lastSnapshotAgeSeconds, 125);
    assert.equal(healthAfter.backup.dailyCount, 1);
    assert.equal(healthAfter.backup.weeklyCount, 1);

    assert.deepEqual(fs.readdirSync(restoredDataDir), []);
    const restoreScript = path.join(import.meta.dirname, '..', 'scripts', 'restore.ts');
    execFileSync(process.execPath, ['--no-warnings', restoreScript, backupDir, restoredDataDir], {
      cwd: path.join(import.meta.dirname, '..'),
      stdio: 'pipe',
    });
    assert.ok(fs.existsSync(path.join(restoredDataDir, 'deckwright.db')));
    assert.equal(fs.existsSync(path.join(restoredDataDir, 'pdf')), false, 'restored folder starts with no cached PDFs');

    restoredDb = dbMod.open(restoredDataDir);
    const restoredWriterRows = (restoredDb.prepare("SELECT COUNT(*) AS n FROM orders WHERE id LIKE 'DW-W-%'").get() as { n: number }).n;
    assert.ok(restoredWriterRows >= beforeBatches * BATCH_SIZE, 'restored snapshot contains writer orders committed before snapshot');
    assert.equal(restoredWriterRows % BATCH_SIZE, 0, 'restored snapshot contains only complete atomic write batches');
    assert.ok(restoredWriterRows < totalBatches * BATCH_SIZE, 'restored snapshot is a consistent cut before later writes');
    const restoredPort = await freePort();
    const restoredBase = `http://localhost:${restoredPort}`;
    restoredApp = await serverMod.create({ db: restoredDb, stripe: null, dataDir: restoredDataDir, backupDir: restoredBackupDir });
    await new Promise<void>((r) => restoredApp!.server.listen(restoredPort, () => r()));

    const restoredDeckPage = await (await fetch(`${restoredBase}/order/${deckToken}`)).text();
    const restoredShedPage = await (await fetch(`${restoredBase}/order/${shedToken}`)).text();
    assert.equal(restoredDeckPage, liveDeckPage);
    assert.equal(restoredShedPage, liveShedPage);
    assert.match(restoredDeckPage, /Mina Park/);
    assert.match(restoredDeckPage, /1 request sent/);
    const restoredRedraws = restoredDb.prepare('SELECT note FROM redraws').all() as Array<{ note: string }>;
    assert.deepEqual(restoredRedraws.map((r) => r.note), ['Add joist hanger callout on sheet S2.']);
    assert.match(restoredShedPage, /Owen Grant/);

    const restoredPro = await (await fetch(`${restoredBase}/pro`, { headers: { cookie: proCookie } })).text();
    assert.match(restoredPro, /Ridge Builders/);

    const restoredDeckPdfRes = await fetch(`${restoredBase}/order/${deckToken}/plans.pdf`);
    assert.equal(restoredDeckPdfRes.status, 200);
    assert.equal(restoredDeckPdfRes.headers.get('content-type'), 'application/pdf');
    assert.match(restoredDeckPdfRes.headers.get('content-disposition') || '', /-r2\.pdf/);
    const restoredDeckPdf = Buffer.from(await restoredDeckPdfRes.arrayBuffer());
    assert.equal(restoredDeckPdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(pdfPages(restoredDeckPdf), pdfPages(liveDeckPdf));

    const restoredShedPdfRes = await fetch(`${restoredBase}/order/${shedToken}/plans.pdf`);
    assert.equal(restoredShedPdfRes.status, 200);
    const restoredShedPdf = Buffer.from(await restoredShedPdfRes.arrayBuffer());
    assert.equal(restoredShedPdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(pdfPages(restoredShedPdf), pdfPages(liveShedPdf));
    assert.equal(fs.readdirSync(path.join(restoredDataDir, 'pdf')).length, 2, 'PDFs were redrawn into restored folder');
  } finally {
    if (restoredApp) restoredApp.server.close();
    if (restoredDb) restoredDb.close();
    liveApp.server.close();
    liveDb.close();
  }
});

test('offsite target is off by default and signs S3 PUT uploads when configured', async () => {
  const dataDir = mkTmp('dw-off-data-');
  const backupDir = mkTmp('dw-off-bak-');
  const db = dbMod.open(dataDir);

  const received: Array<{ method: string; path: string; auth: string; sha256: string; amzDate: string; body: Buffer }> = [];
  let failNext = false;
  const mockS3 = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      if (failNext) {
        res.writeHead(500);
        res.end('boom');
        return;
      }
      received.push({
        method: req.method || '',
        path: req.url || '',
        auth: String(req.headers.authorization || ''),
        sha256: String(req.headers['x-amz-content-sha256'] || ''),
        amzDate: String(req.headers['x-amz-date'] || ''),
        body,
      });
      res.writeHead(200);
      res.end();
    });
  });
  await new Promise<void>((r) => mockS3.listen(0, '127.0.0.1', () => r()));
  const s3Port = (mockS3.address() as AddressInfo).port;

  try {
    const nowMs = Date.UTC(2026, 11, 17, 15, 30, 0);
    const localOnly = await backupMod.takeSnapshot(db, { dir: backupDir, offsite: null, now: nowMs });
    assert.equal(localOnly.offsite.enabled, false);
    assert.equal(received.length, 0);

    const offsiteDir = mkTmp('dw-off-bak2-');
    const offsite = {
      endpoint: `http://127.0.0.1:${s3Port}`,
      bucket: 'deckwright-bak',
      region: 'auto',
      accessKeyId: 'test-key-id',
      secretAccessKey: 'test-secret-key',
      prefix: 'deckwright',
    };
    const res = await backupMod.takeSnapshot(db, { dir: offsiteDir, offsite, now: nowMs });
    assert.equal(res.offsite.enabled, true);
    assert.deepEqual(res.offsite.errors, []);
    assert.deepEqual(res.offsite.uploadedKeys, [
      'deckwright/daily/deckwright-2026-12-17.db',
      'deckwright/weekly/deckwright-2026-W51.db',
    ]);
    assert.equal(received.length, 2);
    assert.equal(received[0].method, 'PUT');
    assert.equal(received[0].path, '/deckwright-bak/deckwright/daily/deckwright-2026-12-17.db');
    assert.match(received[0].auth, /^AWS4-HMAC-SHA256 Credential=test-key-id\/20261217\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/);
    assert.equal(received[0].amzDate, '20261217T153000Z');
    const localBytes = fs.readFileSync(res.dailyPath!);
    assert.equal(received[0].sha256, crypto.createHash('sha256').update(localBytes).digest('hex'));
    assert.ok(received[0].body.equals(localBytes));

    failNext = true;
    const failedRes = await backupMod.takeSnapshot(db, { dir: offsiteDir, offsite, now: nowMs + DAY });
    assert.equal(failedRes.offsite.errors.length, 1);
    assert.ok(failedRes.dailyPath && fs.existsSync(failedRes.dailyPath), 'local snapshot still saved when offsite fails');
  } finally {
    mockS3.close();
    db.close();
  }
});

test('restore requires an empty target folder and rejects --force and corrupt files', async () => {
  const dataDir = mkTmp('dw-safe-data-');
  const backupDir = mkTmp('dw-safe-bak-');
  const targetDir = mkTmp('dw-safe-dst-');
  const freshNewDir = path.join(mkTmp('dw-safe-new-'), 'fresh-data');
  const nonEmptyDir = mkTmp('dw-safe-nonempty-');
  const restoreScript = path.join(import.meta.dirname, '..', 'scripts', 'restore.ts');
  const db = dbMod.open(dataDir);
  try {
    const snap = await backupMod.takeSnapshot(db, { dir: backupDir, offsite: null });
    assert.ok(snap.dailyPath);

    db.prepare('INSERT INTO redraws (order_id, note, created) VALUES (?,?,?)').run('DW-NEW1', 'Post-backup redraw', Date.now());

    const restoredEmpty = backupMod.restoreSnapshot(snap.dailyPath, targetDir);
    assert.equal(restoredEmpty.snapshotPath, path.resolve(snap.dailyPath));
    const restoredNew = backupMod.restoreSnapshot('latest', freshNewDir, { backupDir });
    assert.equal(restoredNew.snapshotPath, path.resolve(snap.dailyPath));

    assert.throws(() => backupMod.restoreSnapshot(snap.dailyPath!, targetDir), /Target data folder must be empty/);
    assert.throws(() => backupMod.restoreSnapshot('latest', dataDir, { backupDir }), /Target data folder must be empty/);

    const cliForce = spawnSync(process.execPath, ['--no-warnings', restoreScript, 'latest', dataDir, '--force'], {
      cwd: path.join(import.meta.dirname, '..'),
      env: { ...process.env, BACKUP_DIR: backupDir },
      encoding: 'utf8',
    });
    assert.equal(cliForce.status, 2);

    const cliExisting = spawnSync(process.execPath, ['--no-warnings', restoreScript, 'latest', dataDir], {
      cwd: path.join(import.meta.dirname, '..'),
      env: { ...process.env, BACKUP_DIR: backupDir },
      encoding: 'utf8',
    });
    assert.equal(cliExisting.status, 1);
    assert.match(cliExisting.stderr, /Target data folder must be empty/);

    const redrawCount = (db.prepare('SELECT COUNT(*) AS n FROM redraws').get() as { n: number }).n;
    assert.equal(redrawCount, 1, 'newer record in existing data folder is preserved');

    fs.writeFileSync(path.join(nonEmptyDir, 'stale.txt'), 'existing');
    assert.throws(() => backupMod.restoreSnapshot(snap.dailyPath!, nonEmptyDir), /Target data folder must be empty/);
    assert.equal(fs.existsSync(path.join(nonEmptyDir, 'deckwright.db')), false);

    const corruptFile = path.join(mkTmp('dw-corrupt-'), 'bad.db');
    fs.writeFileSync(corruptFile, 'not a sqlite file');
    const freshTarget = mkTmp('dw-corrupt-dst-');
    assert.throws(() => backupMod.restoreSnapshot(corruptFile, freshTarget));
    assert.equal(fs.existsSync(path.join(freshTarget, 'deckwright.db')), false);
  } finally {
    db.close();
  }
});

test('scheduler takes an initial snapshot when none exists and reports age', async () => {
  const dataDir = mkTmp('dw-sched-data-');
  const backupDir = mkTmp('dw-sched-bak-');
  const db = dbMod.open(dataDir);
  const scheduler = backupMod.startBackupScheduler(db, {
    backup: {
      enabled: true,
      dir: backupDir,
      intervalMs: DAY,
      keepDaily: 14,
      keepWeekly: 8,
      offsite: null,
    },
  });
  try {
    for (let i = 0; i < 40; i++) {
      if (backupMod.backupStatus(backupDir).lastSnapshotAgeSeconds !== null) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    const st = backupMod.backupStatus(backupDir);
    assert.notEqual(st.lastSnapshotAgeSeconds, null);
    assert.ok(st.lastSnapshotAgeSeconds! >= 0 && st.lastSnapshotAgeSeconds! < 30);
    assert.equal(st.dailyCount, 1);
    assert.equal(st.weeklyCount, 1);
  } finally {
    scheduler.stop();
    db.close();
  }
});

test('real server process schedules initial backup and reports snapshot age on /healthz', async () => {
  const { spawn } = await import('node:child_process');
  const dataDir = mkTmp('dw-proc-data-');
  const backupDir = mkTmp('dw-proc-bak-');
  const port = await freePort();
  const base = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      PUBLIC_URL: base,
      DATA_DIR: dataDir,
      BACKUP_DIR: backupDir,
      PERMIT_CHECKS: '0',
      STRIPE_SECRET_KEY: '',
      BACKUP_OFFSITE_ENDPOINT: '',
      BACKUP_OFFSITE_BUCKET: '',
      BACKUP_OFFSITE_ACCESS_KEY_ID: '',
      BACKUP_OFFSITE_SECRET_ACCESS_KEY: '',
    },
    stdio: 'ignore',
  });
  try {
    let health: HealthResponse | null = null;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`${base}/healthz`);
        if (res.ok) {
          const j = (await res.json()) as HealthResponse;
          if (j.backup.lastSnapshotAgeSeconds !== null) {
            health = j;
            break;
          }
        }
      } catch {
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(health, 'server started and took initial snapshot');
    assert.equal(health.ok, true);
    assert.equal(health.backup.offsite, false);
    assert.equal(health.backup.dailyCount, 1);
    assert.equal(health.backup.weeklyCount, 1);
    assert.ok(health.backup.lastSnapshotAgeSeconds !== null && health.backup.lastSnapshotAgeSeconds >= 0 && health.backup.lastSnapshotAgeSeconds < 30);

    execFileSync(process.execPath, ['--no-warnings', 'scripts/backup.ts'], {
      cwd: path.join(import.meta.dirname, '..'),
      env: {
        ...process.env,
        DATA_DIR: dataDir,
        BACKUP_DIR: backupDir,
        BACKUP_OFFSITE_ENDPOINT: '',
        BACKUP_OFFSITE_BUCKET: '',
        BACKUP_OFFSITE_ACCESS_KEY_ID: '',
        BACKUP_OFFSITE_SECRET_ACCESS_KEY: '',
      },
      stdio: 'pipe',
    });
    assert.equal(backupMod.listSnapshots(backupDir).daily.length, 1);
  } finally {
    srv.kill();
  }
});
