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
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member',
      created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS invites (
      token TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      email TEXT NOT NULL, created TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      kind TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS activity_vendor ON activity(vendor_id, id);
    CREATE TABLE IF NOT EXISTS metrics (
      day TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, key)
    );
    CREATE TABLE IF NOT EXISTS inbox (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      from_addr TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', filename TEXT,
      pdf BLOB NOT NULL, fields TEXT NOT NULL, method TEXT NOT NULL, received TEXT NOT NULL DEFAULT (datetime('now'))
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
  const acols = db.prepare('PRAGMA table_info(accounts)').all().map(c => c.name);
  if (!acols.includes('is_demo')) db.exec('ALTER TABLE accounts ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
  if (!acols.includes('inbound_token')) {
    db.exec('ALTER TABLE accounts ADD COLUMN inbound_token TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS accounts_inbound ON accounts(inbound_token)');
  }
  if (!acols.includes('digest_opt_out')) db.exec('ALTER TABLE accounts ADD COLUMN digest_opt_out INTEGER NOT NULL DEFAULT 0');
  if (!acols.includes('last_digest')) db.exec('ALTER TABLE accounts ADD COLUMN last_digest TEXT');
  if (!acols.includes('retention_years')) db.exec('ALTER TABLE accounts ADD COLUMN retention_years INTEGER');
  if (!cols.includes('lang')) db.exec("ALTER TABLE vendors ADD COLUMN lang TEXT NOT NULL DEFAULT 'en'");
  if (!cols.includes('is_sample')) db.exec('ALTER TABLE vendors ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('last_requested')) db.exec('ALTER TABLE vendors ADD COLUMN last_requested TEXT');
  // multi-user migration: every account gets an owner user; sessions point at users
  db.exec(`INSERT INTO users (account_id, email, pw_hash, role)
    SELECT a.id, a.email, a.pw_hash, 'owner' FROM accounts a WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.account_id = a.id AND u.role = 'owner')`);
  const scols = db.prepare('PRAGMA table_info(sessions)').all().map(c => c.name);
  if (!scols.includes('user_id')) db.exec('ALTER TABLE sessions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
  db.exec(`UPDATE sessions SET user_id = (SELECT id FROM users u WHERE u.account_id = sessions.account_id AND u.role = 'owner') WHERE user_id IS NULL`);
  const ccols = db.prepare('PRAGMA table_info(certs)').all().map(c => c.name);
  if (!ccols.includes('source')) db.exec("ALTER TABLE certs ADD COLUMN source TEXT NOT NULL DEFAULT 'owner'");
  if (!ccols.includes('by_user')) db.exec('ALTER TABLE certs ADD COLUMN by_user INTEGER REFERENCES users(id) ON DELETE SET NULL');
  const dcols = db.prepare('PRAGMA table_info(docs)').all().map(c => c.name);
  if (!dcols.includes('by_user')) db.exec('ALTER TABLE docs ADD COLUMN by_user INTEGER REFERENCES users(id) ON DELETE SET NULL');
  db.exec(`
    CREATE INDEX IF NOT EXISTS vendors_account ON vendors(account_id);
    CREATE INDEX IF NOT EXISTS docs_vendor ON docs(vendor_id);
    CREATE INDEX IF NOT EXISTS users_account ON users(account_id);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  `);
  return db;
}
