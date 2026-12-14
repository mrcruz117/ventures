'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

function open(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'deckwright.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL,
      email TEXT, name TEXT NOT NULL, addr TEXT NOT NULL, zip TEXT NOT NULL, design TEXT NOT NULL,
      amount INTEGER NOT NULL, pro_id TEXT, stripe_session TEXT, stripe_payment TEXT,
      revision INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, paid_at INTEGER, edit_until INTEGER, emailed INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS orders_session ON orders(stripe_session);
    CREATE INDEX IF NOT EXISTS orders_payment ON orders(stripe_payment);
    CREATE INDEX IF NOT EXISTS orders_pro ON orders(pro_id);
    CREATE TABLE IF NOT EXISTS pros (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, company TEXT,
      stripe_customer TEXT, stripe_sub TEXT, status TEXT NOT NULL, period_end INTEGER, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS logins (token TEXT PRIMARY KEY, pro_id TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, pro_id TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS redraws (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, note TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, type TEXT, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS permit_checks (order_id TEXT PRIMARY KEY, source TEXT, city TEXT, found INTEGER, permit TEXT, raw_status TEXT, outcome TEXT, checked INTEGER NOT NULL, checks INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS outcomes (order_id TEXT PRIMARY KEY, asked INTEGER, answer TEXT, answered INTEGER);
    CREATE TABLE IF NOT EXISTS pending_pros (session TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, company TEXT, created INTEGER NOT NULL);
  `);
  return db;
}
module.exports = { open };
