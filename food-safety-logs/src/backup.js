// Online backup of the SQLite database (safe while the server is running).
// Usage: node src/backup.js [dbPath] [outDir]   (defaults: $DB_PATH or ./data.sqlite, ./backups)
// Keeps the newest 14 backups in outDir. Copy outDir off the machine (object storage, another host).
import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function runBackup(dbPath, outDir, keep = 14, now = new Date()) {
  mkdirSync(outDir, { recursive: true });
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const out = join(outDir, `templog-${stamp}.sqlite`);
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try { await backup(db, out); } finally { db.close(); }
  const old = readdirSync(outDir).filter((f) => /^templog-.*\.sqlite$/.test(f)).sort().reverse().slice(keep);
  for (const f of old) rmSync(join(outDir, f));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dbPath = process.argv[2] || process.env.DB_PATH || 'data.sqlite';
  const outDir = process.argv[3] || 'backups';
  runBackup(dbPath, outDir).then((f) => console.log(`backup written: ${f}`), (e) => { console.error(e.message); process.exit(1); });
}
