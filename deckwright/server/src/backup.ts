import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.ts';
import type { BackupConfig, OffsiteBackupConfig } from './config.ts';

export type SnapshotTier = 'daily' | 'weekly';

export interface SnapshotFile {
  tier: SnapshotTier;
  name: string;
  path: string;
  size: number;
  mtimeMs: number;
}

export interface BackupStatus {
  lastSnapshotAt: string | null;
  lastSnapshotAgeSeconds: number | null;
  dailyCount: number;
  weeklyCount: number;
  offsite: boolean;
}

export interface OffsiteUploadOutcome {
  enabled: boolean;
  uploadedKeys: string[];
  errors: string[];
}

export interface SnapshotResult {
  dailyPath: string | null;
  weeklyPath: string | null;
  weeklyCreated: boolean;
  dailyCount: number;
  weeklyCount: number;
  prunedDaily: string[];
  prunedWeekly: string[];
  takenAt: string;
  offsite: OffsiteUploadOutcome;
}

export interface RestoreResult {
  snapshotPath: string;
  targetDir: string;
  dbPath: string;
  orders: number;
  pros: number;
  redraws: number;
}

export interface TakeSnapshotOptions {
  dir?: string;
  keepDaily?: number;
  keepWeekly?: number;
  offsite?: OffsiteBackupConfig | null;
  now?: number;
  fetchImpl?: typeof fetch;
}

export interface RestoreOptions {
  backupDir?: string;
}

export interface BackupSchedulerOptions {
  backup?: BackupConfig;
  now?: () => number;
  fetchImpl?: typeof fetch;
}

export interface BackupSchedulerHandle {
  stop: () => void;
  runNow: () => Promise<SnapshotResult | null>;
}

const DAILY_RE = /^deckwright-\d{4}-\d{2}-\d{2}\.db$/;
const WEEKLY_RE = /^deckwright-\d{4}-W\d{2}\.db$/;
const REQUIRED_TABLES = ['orders', 'pros', 'redraws'] as const;

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

function rmIfExists(p: string): void {
  try {
    fs.rmSync(p, { force: true });
  } catch {
  }
}

export function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function listTier(dir: string, tier: SnapshotTier, pattern: RegExp): SnapshotFile[] {
  const tierDir = path.join(dir, tier);
  if (!fs.existsSync(tierDir)) return [];
  const entries = fs.readdirSync(tierDir).filter((name) => pattern.test(name)).sort();
  const files: SnapshotFile[] = [];
  for (const name of entries) {
    const filePath = path.join(tierDir, name);
    try {
      const st = fs.statSync(filePath);
      if (st.isFile()) {
        files.push({ tier, name, path: filePath, size: st.size, mtimeMs: st.mtimeMs });
      }
    } catch {
    }
  }
  return files;
}

export function listSnapshots(dir: string = config.backup.dir): { daily: SnapshotFile[]; weekly: SnapshotFile[] } {
  return {
    daily: listTier(dir, 'daily', DAILY_RE),
    weekly: listTier(dir, 'weekly', WEEKLY_RE),
  };
}

export function latestSnapshot(dir: string = config.backup.dir): SnapshotFile | null {
  const { daily, weekly } = listSnapshots(dir);
  const all = [...daily, ...weekly];
  if (all.length === 0) return null;
  all.sort((a, b) => b.mtimeMs - a.mtimeMs || (a.tier === b.tier ? 0 : a.tier === 'daily' ? -1 : 1) || b.name.localeCompare(a.name));
  return all[0];
}

export function backupStatus(
  dir: string = config.backup.dir,
  { nowMs = Date.now(), offsite = config.backup.offsite !== null }: { nowMs?: number; offsite?: boolean } = {},
): BackupStatus {
  const { daily, weekly } = listSnapshots(dir);
  const all = [...daily, ...weekly];
  if (all.length === 0) {
    return {
      lastSnapshotAt: null,
      lastSnapshotAgeSeconds: null,
      dailyCount: 0,
      weeklyCount: 0,
      offsite,
    };
  }
  all.sort((a, b) => b.mtimeMs - a.mtimeMs || (a.tier === b.tier ? 0 : a.tier === 'daily' ? -1 : 1) || b.name.localeCompare(a.name));
  const newest = all[0];
  return {
    lastSnapshotAt: new Date(newest.mtimeMs).toISOString(),
    lastSnapshotAgeSeconds: Math.max(0, Math.floor((nowMs - newest.mtimeMs) / 1000)),
    dailyCount: daily.length,
    weeklyCount: weekly.length,
    offsite,
  };
}

function pruneTier(dir: string, tier: SnapshotTier, pattern: RegExp, keep: number): { kept: SnapshotFile[]; pruned: string[] } {
  const files = listTier(dir, tier, pattern);
  const toDrop = keep <= 0 ? files : files.slice(0, Math.max(0, files.length - keep));
  const pruned: string[] = [];
  for (const f of toDrop) {
    rmIfExists(f.path);
    pruned.push(f.path);
  }
  const kept = keep <= 0 ? [] : files.slice(Math.max(0, files.length - keep));
  return { kept, pruned };
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function formatAmzDate(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function encodeUriSegment(seg: string): string {
  return encodeURIComponent(seg).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

export function buildOffsiteKey(prefix: string, tier: SnapshotTier, filename: string): string {
  const clean = prefix.replace(/^\/+|\/+$/g, '');
  return clean ? `${clean}/${tier}/${filename}` : `${tier}/${filename}`;
}

export async function uploadOffsite(
  filePath: string,
  key: string,
  offsite: OffsiteBackupConfig,
  { nowMs = Date.now(), fetchImpl = fetch }: { nowMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<void> {
  const body = fs.readFileSync(filePath);
  const segments = [offsite.bucket, ...key.split('/').filter(Boolean)].map(encodeUriSegment);
  const url = new URL(`${offsite.endpoint}/${segments.join('/')}`);
  const amzDate = formatAmzDate(new Date(nowMs));
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);
  const contentType = 'application/x-sqlite3';
  const canonicalHeaders = `content-type:${contentType}\nhost:${url.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = ['PUT', url.pathname, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${offsite.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
  const kDate = hmac(`AWS4${offsite.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, offsite.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, stringToSign).toString('hex');
  const authorization = `AWS4-HMAC-SHA256 Credential=${offsite.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetchImpl(url.toString(), {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`);
  }
}

export async function takeSnapshot(db: DatabaseSync, opts: TakeSnapshotOptions = {}): Promise<SnapshotResult> {
  const dir = opts.dir ?? config.backup.dir;
  const keepDaily = opts.keepDaily ?? config.backup.keepDaily;
  const keepWeekly = opts.keepWeekly ?? config.backup.keepWeekly;
  const offsite = opts.offsite !== undefined ? opts.offsite : config.backup.offsite;
  const nowMs = opts.now ?? Date.now();
  const date = new Date(nowMs);
  const fetchImpl = opts.fetchImpl ?? fetch;

  const dailyDir = path.join(dir, 'daily');
  const weeklyDir = path.join(dir, 'weekly');
  fs.mkdirSync(dailyDir, { recursive: true });
  fs.mkdirSync(weeklyDir, { recursive: true });

  const dailyName = `deckwright-${formatUtcDate(date)}.db`;
  const dailyPath = path.join(dailyDir, dailyName);
  const tmpDaily = path.join(dailyDir, `.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}.db`);

  try {
    db.prepare('VACUUM INTO ?').run(tmpDaily);
    fs.utimesSync(tmpDaily, date, date);
    fs.renameSync(tmpDaily, dailyPath);
  } catch (e: unknown) {
    rmIfExists(tmpDaily);
    throw e;
  }

  const weeklyName = `deckwright-${isoWeek(date)}.db`;
  const weeklyPath = path.join(weeklyDir, weeklyName);
  let weeklyCreated = false;
  if (keepWeekly > 0 && !fs.existsSync(weeklyPath)) {
    const tmpWeekly = path.join(weeklyDir, `.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}.db`);
    try {
      fs.copyFileSync(dailyPath, tmpWeekly);
      fs.utimesSync(tmpWeekly, date, date);
      fs.renameSync(tmpWeekly, weeklyPath);
      weeklyCreated = true;
    } catch (e: unknown) {
      rmIfExists(tmpWeekly);
      throw e;
    }
  }

  const dailyPrune = pruneTier(dir, 'daily', DAILY_RE, keepDaily);
  const weeklyPrune = pruneTier(dir, 'weekly', WEEKLY_RE, keepWeekly);
  const keptDailyPath = keepDaily > 0 ? dailyPath : null;
  const keptWeeklyPath = keepWeekly > 0 && fs.existsSync(weeklyPath) ? weeklyPath : null;

  const offsiteOutcome: OffsiteUploadOutcome = {
    enabled: offsite !== null,
    uploadedKeys: [],
    errors: [],
  };

  if (offsite) {
    const uploads: Array<{ filePath: string; key: string }> = [];
    if (keptDailyPath) uploads.push({ filePath: keptDailyPath, key: buildOffsiteKey(offsite.prefix, 'daily', dailyName) });
    if (weeklyCreated && keptWeeklyPath) uploads.push({ filePath: keptWeeklyPath, key: buildOffsiteKey(offsite.prefix, 'weekly', weeklyName) });
    for (const u of uploads) {
      try {
        await uploadOffsite(u.filePath, u.key, offsite, { nowMs, fetchImpl });
        offsiteOutcome.uploadedKeys.push(u.key);
      } catch (e: unknown) {
        const msg = `${u.key}: ${errMsg(e)}`;
        offsiteOutcome.errors.push(msg);
        console.error('[backup] offsite upload failed', msg);
      }
    }
  }

  const offsiteLog = offsite
    ? `, offsite=${offsiteOutcome.errors.length === 0 ? `uploaded(${offsiteOutcome.uploadedKeys.length})` : `errors(${offsiteOutcome.errors.length})`}`
    : '';
  console.log(`[backup] snapshot ${dailyName} (daily=${dailyPrune.kept.length}, weekly=${weeklyPrune.kept.length}${weeklyCreated ? `, weekly=${weeklyName}` : ''}${offsiteLog})`);

  return {
    dailyPath: keptDailyPath,
    weeklyPath: keptWeeklyPath,
    weeklyCreated,
    dailyCount: dailyPrune.kept.length,
    weeklyCount: weeklyPrune.kept.length,
    prunedDaily: dailyPrune.pruned,
    prunedWeekly: weeklyPrune.pruned,
    takenAt: date.toISOString(),
    offsite: offsiteOutcome,
  };
}

function resolveSnapshotSource(source: string, backupDir: string): string {
  if (source === 'latest') {
    const newest = latestSnapshot(backupDir);
    if (!newest) throw new Error(`No snapshots found in ${backupDir}`);
    return newest.path;
  }
  if (!fs.existsSync(source)) throw new Error(`Snapshot not found: ${source}`);
  const st = fs.statSync(source);
  if (st.isDirectory()) {
    const newest = latestSnapshot(source);
    if (!newest) throw new Error(`No snapshots found in ${source}`);
    return newest.path;
  }
  if (!st.isFile()) throw new Error(`Snapshot is not a file: ${source}`);
  return source;
}

function verifySnapshotFile(filePath: string): { orders: number; pros: number; redraws: number } {
  const db = new DatabaseSync(filePath, { readOnly: true });
  try {
    const ic = db.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
    if (ic?.integrity_check !== 'ok') {
      throw new Error(`Snapshot failed integrity check: ${ic?.integrity_check ?? 'unknown'}`);
    }
    const tables = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((r) => r.name),
    );
    const missing = REQUIRED_TABLES.filter((t) => !tables.has(t));
    if (missing.length > 0) {
      throw new Error(`Snapshot is missing required tables: ${missing.join(', ')}`);
    }
    const orders = (db.prepare('SELECT COUNT(*) AS n FROM orders').get() as { n: number }).n;
    const pros = (db.prepare('SELECT COUNT(*) AS n FROM pros').get() as { n: number }).n;
    const redraws = (db.prepare('SELECT COUNT(*) AS n FROM redraws').get() as { n: number }).n;
    return { orders, pros, redraws };
  } finally {
    db.close();
  }
}

export function restoreSnapshot(source: string, targetDataDir: string, opts: RestoreOptions = {}): RestoreResult {
  const snapshotPath = path.resolve(resolveSnapshotSource(source, opts.backupDir ?? config.backup.dir));
  const targetDir = path.resolve(targetDataDir);
  const destDb = path.join(targetDir, 'deckwright.db');
  const existed = fs.existsSync(targetDir);

  if (existed) {
    const st = fs.statSync(targetDir);
    if (!st.isDirectory()) {
      throw new Error(`Target data path is not a directory: ${targetDir}`);
    }
    if (fs.readdirSync(targetDir).length > 0) {
      throw new Error(`Target data folder must be empty: ${targetDir}`);
    }
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const tmpDb = path.join(targetDir, `.restore-${process.pid}-${crypto.randomBytes(6).toString('hex')}.db`);

  try {
    fs.copyFileSync(snapshotPath, tmpDb);
    const counts = verifySnapshotFile(tmpDb);
    rmIfExists(tmpDb + '-wal');
    rmIfExists(tmpDb + '-shm');
    fs.linkSync(tmpDb, destDb);
    rmIfExists(tmpDb);
    console.log(`[backup] restored ${snapshotPath} -> ${destDb} (orders=${counts.orders}, pros=${counts.pros}, redraws=${counts.redraws})`);
    return {
      snapshotPath,
      targetDir,
      dbPath: destDb,
      orders: counts.orders,
      pros: counts.pros,
      redraws: counts.redraws,
    };
  } catch (e: unknown) {
    rmIfExists(tmpDb);
    rmIfExists(tmpDb + '-wal');
    rmIfExists(tmpDb + '-shm');
    if (!existed) {
      try {
        fs.rmdirSync(targetDir);
      } catch {
      }
    }
    throw e;
  }
}

export function startBackupScheduler(db: DatabaseSync, opts: BackupSchedulerOptions = {}): BackupSchedulerHandle {
  const backupCfg = opts.backup ?? config.backup;
  const now = opts.now ?? Date.now;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let stopped = false;

  const runNow = async (): Promise<SnapshotResult | null> => {
    if (running || stopped) return null;
    running = true;
    try {
      return await takeSnapshot(db, {
        dir: backupCfg.dir,
        keepDaily: backupCfg.keepDaily,
        keepWeekly: backupCfg.keepWeekly,
        offsite: backupCfg.offsite,
        now: now(),
        fetchImpl: opts.fetchImpl,
      });
    } catch (e: unknown) {
      console.error('[backup] snapshot failed', errMsg(e));
      return null;
    } finally {
      running = false;
    }
  };

  const scheduleNext = (delayMs: number): void => {
    if (stopped) return;
    timer = setTimeout(() => {
      timer = null;
      void runNow().finally(() => scheduleNext(backupCfg.intervalMs));
    }, Math.max(0, delayMs));
    timer.unref();
  };

  const newest = latestSnapshot(backupCfg.dir);
  const ageMs = newest ? Math.max(0, now() - newest.mtimeMs) : Infinity;
  const initialDelayMs = ageMs >= backupCfg.intervalMs ? 0 : backupCfg.intervalMs - ageMs;
  scheduleNext(initialDelayMs);

  return {
    stop: () => {
      stopped = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
    runNow,
  };
}
