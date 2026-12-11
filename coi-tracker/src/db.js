import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '', plan TEXT NOT NULL DEFAULT 'free',
      stripe_customer TEXT, requirements TEXT, created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
      trade TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
      created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS certs (
      id INTEGER PRIMARY KEY, vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      fields TEXT NOT NULL, method TEXT NOT NULL DEFAULT 'manual', filename TEXT, pdf BLOB,
      reviewed INTEGER NOT NULL DEFAULT 0, uploaded TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS certs_vendor ON certs(vendor_id, id);
    CREATE TABLE IF NOT EXISTS docs (
      id INTEGER PRIMARY KEY, vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, filename TEXT, pdf BLOB NOT NULL, uploaded TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL, requirements TEXT NOT NULL, created TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  const cols = db.prepare('PRAGMA table_info(vendors)').all().map(c => c.name);
  if (!cols.includes('upload_token')) {
    db.exec('ALTER TABLE vendors ADD COLUMN upload_token TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS vendors_token ON vendors(upload_token)');
  }
  if (!cols.includes('project_id')) db.exec('ALTER TABLE vendors ADD COLUMN project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL');
  if (!cols.includes('is_sample')) db.exec('ALTER TABLE vendors ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('last_requested')) db.exec('ALTER TABLE vendors ADD COLUMN last_requested TEXT');
  const ccols = db.prepare('PRAGMA table_info(certs)').all().map(c => c.name);
  if (!ccols.includes('source')) db.exec("ALTER TABLE certs ADD COLUMN source TEXT NOT NULL DEFAULT 'owner'");
  return db;
}
