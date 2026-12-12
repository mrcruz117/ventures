// Online backup of the live SQLite database (safe while the app runs; WAL-aware).
// Usage: node scripts/backup.mjs [db path] [backup dir]   (defaults: $DB_PATH, ./backups)
import { DatabaseSync, backup } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export async function backupDb(dbPath, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `coi-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  const src = new DatabaseSync(dbPath, { readOnly: true });
  try { await backup(src, out); } finally { src.close(); }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dbPath = process.argv[2] || process.env.DB_PATH || 'data/coi.db';
  const dir = process.argv[3] || 'backups';
  console.log(await backupDb(dbPath, dir));
}
