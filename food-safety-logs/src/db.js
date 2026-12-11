import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, tz TEXT NOT NULL,
  kitchen_token TEXT UNIQUE NOT NULL, trial_ends INTEGER NOT NULL,
  plan_status TEXT NOT NULL DEFAULT 'trial', stripe_customer TEXT, stripe_subscription TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY, location_id INTEGER NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS cleaning_tasks (
  id INTEGER PRIMARY KEY, location_id INTEGER NOT NULL, name TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY, location_id INTEGER NOT NULL, type TEXT NOT NULL,
  equipment_id INTEGER, item TEXT, category TEXT, temp REAL, data TEXT,
  status TEXT NOT NULL, limit_text TEXT, cite TEXT, message TEXT,
  corrective_action TEXT, note TEXT, initials TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS entries_loc_time ON entries(location_id, created_at);
CREATE TABLE IF NOT EXISTS cooling_batches (
  id INTEGER PRIMARY KEY, location_id INTEGER NOT NULL, item TEXT NOT NULL, ambient INTEGER NOT NULL,
  start_temp REAL NOT NULL, started_at INTEGER NOT NULL, initials TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress', closed_at INTEGER, corrective_action TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  location_id INTEGER NOT NULL, key TEXT NOT NULL, sent_at INTEGER NOT NULL, PRIMARY KEY (location_id, key)
);
CREATE TABLE IF NOT EXISTS cooling_readings (
  id INTEGER PRIMARY KEY, batch_id INTEGER NOT NULL, temp REAL NOT NULL, at INTEGER NOT NULL, initials TEXT NOT NULL
);
`;

export const DEFAULT_EQUIPMENT = [
  ['Walk-in cooler', 'cooler'], ['Reach-in cooler', 'cooler'], ['Freezer', 'freezer'], ['Hot holding / steam table', 'hot_hold'],
];
export const DEFAULT_TASKS = [
  'Food-contact surfaces washed, rinsed, sanitized', 'Sanitizer buckets changed', 'Handwash sinks stocked (soap, towels)',
  'Floors swept and mopped', 'Trash removed', 'Cutting boards washed and sanitized', 'Thermometers sanitized', 'Thermometer calibrated (ice point, 32°F)',
];

export const token = (n = 18) => randomBytes(n).toString('base64url');

// Kitchen codes: 8 chars, no look-alikes (0/O, 1/I/L). 31^8 ≈ 8.5e11 combinations.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function kitchenCode() {
  const b = randomBytes(8);
  return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}
export const formatCode = (c) => (/^[A-Z2-9]{8}$/.test(c) ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

export function hashPassword(pw) {
  const salt = randomBytes(16);
  const h = scryptSync(pw, salt, 32);
  return `${salt.toString('hex')}:${h.toString('hex')}`;
}
export function checkPassword(pw, stored) {
  const [s, h] = String(stored).split(':');
  if (!s || !h) return false;
  const got = scryptSync(pw, Buffer.from(s, 'hex'), 32);
  return timingSafeEqual(got, Buffer.from(h, 'hex'));
}

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  const cols = db.prepare('PRAGMA table_info(locations)').all().map((c) => c.name);
  if (!cols.includes('settings')) db.exec("ALTER TABLE locations ADD COLUMN settings TEXT NOT NULL DEFAULT '{}'");
  const ecols = db.prepare('PRAGMA table_info(entries)').all().map((c) => c.name);
  if (!ecols.includes('client_id')) db.exec('ALTER TABLE entries ADD COLUMN client_id TEXT; ALTER TABLE entries ADD COLUMN synced_at INTEGER;');
  const rcols = db.prepare('PRAGMA table_info(cooling_readings)').all().map((c) => c.name);
  if (!rcols.includes('client_id')) db.exec('ALTER TABLE cooling_readings ADD COLUMN client_id TEXT; ALTER TABLE cooling_readings ADD COLUMN synced_at INTEGER;');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS readings_client ON cooling_readings(batch_id, client_id) WHERE client_id IS NOT NULL');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS entries_client ON entries(location_id, client_id) WHERE client_id IS NOT NULL');
  const q = (sql) => db.prepare(sql);
  const TRIAL_DAYS = 30;

  const api = {
    raw: db,
    createUser(email, password, locName, tz, now = Date.now()) {
      email = String(email).trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email');
      if (String(password).length < 8) throw new Error('Password must be at least 8 characters');
      if (q('SELECT 1 FROM users WHERE email = ?').get(email)) throw new Error('That email already has an account');
      const name = String(locName || '').trim().slice(0, 80) || 'My kitchen';
      if (!isValidTz(tz)) tz = 'America/New_York';
      const u = q('INSERT INTO users (email, pw_hash, created_at) VALUES (?, ?, ?)').run(email, hashPassword(password), now);
      const userId = Number(u.lastInsertRowid);
      const l = q('INSERT INTO locations (user_id, name, tz, kitchen_token, trial_ends, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(userId, name, tz, api.newKitchenCode(), now + TRIAL_DAYS * 86400_000, now);
      const locId = Number(l.lastInsertRowid);
      for (const [n, k] of DEFAULT_EQUIPMENT) api.addEquipment(locId, n, k);
      for (const t of DEFAULT_TASKS) api.addTask(locId, t);
      return { userId, locationId: locId };
    },
    login(email, password) {
      const u = q('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
      if (!u || !checkPassword(String(password), u.pw_hash)) return null;
      return u;
    },
    createSession(userId, now = Date.now()) {
      const t = token(24);
      q('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(t, userId, now + 90 * 86400_000);
      return t;
    },
    sessionUser(t, now = Date.now()) {
      if (!t) return null;
      return q('SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE token = ? AND expires_at > ?').get(t, now) || null;
    },
    deleteSession(t) { q('DELETE FROM sessions WHERE token = ?').run(t); },
    allLocations() { return q('SELECT * FROM locations ORDER BY id').all(); },
    ownerOf(loc) { return q('SELECT * FROM users WHERE id = ?').get(loc.user_id); },
    alertsOn(loc) { try { return JSON.parse(loc.settings || '{}').alerts !== false; } catch { return true; } },
    claimNotification(locId, key, now) {
      try { q('INSERT INTO notifications (location_id, key, sent_at) VALUES (?, ?, ?)').run(locId, key, now); return true; } catch { return false; }
    },
    releaseNotification(locId, key) { q('DELETE FROM notifications WHERE location_id = ? AND key = ?').run(locId, key); },
    locationForUser(userId) { return q('SELECT * FROM locations WHERE user_id = ? ORDER BY id LIMIT 1').get(userId); },
    locationByToken(t) {
      if (!t) return null;
      return q('SELECT * FROM locations WHERE kitchen_token = ?').get(t)
        || q('SELECT * FROM locations WHERE kitchen_token = ?').get(String(t).toUpperCase().replace(/-/g, '')) || null;
    },
    newKitchenCode() {
      for (;;) { const c = kitchenCode(); if (!q('SELECT 1 FROM locations WHERE kitchen_token = ?').get(c)) return c; }
    },
    counts(locId) {
      return {
        entries: q('SELECT COUNT(*) AS n FROM entries WHERE location_id = ?').get(locId).n,
        equipmentChecks: q("SELECT COUNT(*) AS n FROM entries WHERE location_id = ? AND type IN ('cooler', 'freezer')").get(locId).n,
        cooling: q('SELECT COUNT(*) AS n FROM cooling_batches WHERE location_id = ?').get(locId).n,
      };
    },
    markSeen(loc, flag) {
      const st = JSON.parse(loc.settings || '{}');
      if (st.seen?.[flag]) return;
      st.seen = { ...(st.seen || {}), [flag]: true };
      q('UPDATE locations SET settings = ? WHERE id = ?').run(JSON.stringify(st), loc.id);
    },
    limits(loc) { try { return JSON.parse(loc.settings || '{}').limits || {}; } catch { return {}; } },
    locationById(id) { return q('SELECT * FROM locations WHERE id = ?').get(id); },
    locationByCustomer(c) { return q('SELECT * FROM locations WHERE stripe_customer = ?').get(c); },
    updateLocation(id, fields) {
      const allowed = ['name', 'tz', 'plan_status', 'stripe_customer', 'stripe_subscription', 'kitchen_token', 'settings'];
      for (const [k, v] of Object.entries(fields)) {
        if (!allowed.includes(k)) throw new Error(`bad field ${k}`);
        q(`UPDATE locations SET ${k} = ? WHERE id = ?`).run(v, id);
      }
    },
    addEquipment(locId, name, kind) {
      if (!['cooler', 'freezer', 'hot_hold'].includes(kind)) throw new Error('Bad equipment type');
      name = String(name || '').trim().slice(0, 60);
      if (!name) throw new Error('Name required');
      q('INSERT INTO equipment (location_id, name, kind) VALUES (?, ?, ?)').run(locId, name, kind);
    },
    equipment(locId) { return q('SELECT * FROM equipment WHERE location_id = ? AND archived = 0 ORDER BY kind, id').all(locId); },
    archiveEquipment(locId, id) { q('UPDATE equipment SET archived = 1 WHERE id = ? AND location_id = ?').run(id, locId); },
    addTask(locId, name) {
      name = String(name || '').trim().slice(0, 100);
      if (!name) throw new Error('Task required');
      q('INSERT INTO cleaning_tasks (location_id, name) VALUES (?, ?)').run(locId, name);
    },
    tasks(locId) { return q('SELECT * FROM cleaning_tasks WHERE location_id = ? AND archived = 0 ORDER BY id').all(locId); },
    archiveTask(locId, id) { q('UPDATE cleaning_tasks SET archived = 1 WHERE id = ? AND location_id = ?').run(id, locId); },
    addEntry(locId, e, now = Date.now()) {
      const r = q(`INSERT INTO entries (location_id, type, equipment_id, item, category, temp, data, status, limit_text, cite, message,
        corrective_action, note, initials, created_at, client_id, synced_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        locId, e.type, e.equipment_id ?? null, e.item ?? null, e.category ?? null, e.temp ?? null,
        e.data ? JSON.stringify(e.data) : null, e.status, e.limit_text ?? null, e.cite ?? null, e.message ?? null,
        e.corrective_action ?? null, e.note ?? null, e.initials, now, e.client_id ?? null, e.synced_at ?? null);
      return Number(r.lastInsertRowid);
    },
    entryByClientId(locId, cid) { return cid ? q('SELECT * FROM entries WHERE location_id = ? AND client_id = ?').get(locId, cid) : null; },
    entries(locId, from, to) {
      return q(`SELECT entries.*, equipment.name AS equipment_name FROM entries LEFT JOIN equipment ON equipment.id = entries.equipment_id
        WHERE entries.location_id = ? AND entries.created_at >= ? AND entries.created_at < ? ORDER BY entries.created_at`).all(locId, from, to);
    },
    startCooling(locId, { item, ambient, startTemp, initials }, now = Date.now()) {
      const r = q('INSERT INTO cooling_batches (location_id, item, ambient, start_temp, started_at, initials) VALUES (?, ?, ?, ?, ?, ?)')
        .run(locId, item, ambient ? 1 : 0, startTemp, now, initials);
      const id = Number(r.lastInsertRowid);
      q('INSERT INTO cooling_readings (batch_id, temp, at, initials) VALUES (?, ?, ?, ?)').run(id, startTemp, now, initials);
      return id;
    },
    coolingBatch(locId, id) {
      const b = q('SELECT * FROM cooling_batches WHERE id = ? AND location_id = ?').get(id, locId);
      if (!b) return null;
      b.readings = q('SELECT * FROM cooling_readings WHERE batch_id = ? ORDER BY at').all(id);
      return b;
    },
    addCoolingReading(batchId, temp, initials, now = Date.now(), clientId = null, syncedAt = null) {
      q('INSERT INTO cooling_readings (batch_id, temp, at, initials, client_id, synced_at) VALUES (?, ?, ?, ?, ?, ?)').run(batchId, temp, now, initials, clientId, syncedAt);
    },
    readingByClientId(batchId, cid) { return cid ? q('SELECT * FROM cooling_readings WHERE batch_id = ? AND client_id = ?').get(batchId, cid) : null; },
    closeCooling(batchId, status, correctiveAction, note, now = Date.now()) {
      q('UPDATE cooling_batches SET status = ?, closed_at = ?, corrective_action = ?, note = ? WHERE id = ?').run(status, now, correctiveAction ?? null, note ?? null, batchId);
    },
    openCooling(locId) {
      return q("SELECT id FROM cooling_batches WHERE location_id = ? AND status = 'in_progress' ORDER BY started_at").all(locId)
        .map((r) => api.coolingBatch(locId, r.id));
    },
    coolingBatches(locId, from, to) {
      return q('SELECT id FROM cooling_batches WHERE location_id = ? AND started_at >= ? AND started_at < ? ORDER BY started_at').all(locId, from, to)
        .map((r) => api.coolingBatch(locId, r.id));
    },
  };
  return api;
}

export function isValidTz(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return !!tz; } catch { return false; }
}
