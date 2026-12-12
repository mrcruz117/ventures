// Restore drill: copy a backup to a temp file, open it with the app, and run smoke checks.
// Usage: node scripts/verify-backup.mjs <backup.db>   Exits non-zero on any failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

export async function verifyBackup(file) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'coi-restore-')), 'restore.db');
  fs.copyFileSync(file, tmp);
  const db = openDb(tmp);
  const report = {};
  report.integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
  for (const t of ['accounts', 'users', 'vendors', 'certs', 'docs']) report[t] = db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
  report.pdfsReadable = db.prepare('SELECT COUNT(*) n FROM certs WHERE pdf IS NOT NULL AND substr(pdf, 1, 5) = CAST(\'%PDF-\' AS BLOB)').get().n;
  const server = http.createServer(createApp({ db }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    report.healthz = (await fetch(base + '/healthz')).status;
    report.home = (await fetch(base + '/')).status;
  } finally { server.close(); db.close(); fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); }
  report.ok = report.integrity === 'ok' && report.healthz === 200 && report.home === 200;
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!process.argv[2]) { console.error('usage: node scripts/verify-backup.mjs <backup.db>'); process.exit(2); }
  const r = await verifyBackup(process.argv[2]);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.ok ? 0 : 1);
}
