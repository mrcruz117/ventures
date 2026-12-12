import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { getTalk } from './talks.js';

export const token = (n = 24) => randomBytes(n).toString('base64url');
const code = () => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(8);
  return [...b].map((x) => abc[x % abc.length]).join('');
};

export function openDb(file = process.env.DB_FILE || 'data/crewtalk.db') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, trade TEXT,
      admin_token TEXT UNIQUE NOT NULL, plan TEXT NOT NULL DEFAULT 'free',
      stripe_customer TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id),
      talk_slug TEXT NOT NULL, meeting_date TEXT NOT NULL, site TEXT, leader TEXT,
      tailoring TEXT, sign_code TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS signatures (
      id INTEGER PRIMARY KEY, meeting_id INTEGER NOT NULL REFERENCES meetings(id),
      name TEXT NOT NULL, lang TEXT NOT NULL, signature TEXT NOT NULL,
      signed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
    CREATE INDEX IF NOT EXISTS meetings_company ON meetings(company_id, meeting_date);
    CREATE INDEX IF NOT EXISTS sigs_meeting ON signatures(meeting_id);
    CREATE TABLE IF NOT EXISTS photos (
      id INTEGER PRIMARY KEY, meeting_id INTEGER NOT NULL REFERENCES meetings(id),
      data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS photos_meeting ON photos(meeting_id);
    CREATE TABLE IF NOT EXISTS foremen (
      id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id),
      name TEXT NOT NULL, token TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
  `);
  // Migrations for databases created before a column existed.
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (!cols('meetings').includes('foreman_id')) db.exec('ALTER TABLE meetings ADD COLUMN foreman_id INTEGER');
  if (!cols('companies').includes('unsub_token')) {
    db.exec('ALTER TABLE companies ADD COLUMN unsub_token TEXT');
    db.exec('ALTER TABLE companies ADD COLUMN email_opt_out INTEGER NOT NULL DEFAULT 0');
  }
  if (!cols('meetings').includes('talk_snapshot')) db.exec('ALTER TABLE meetings ADD COLUMN talk_snapshot TEXT');
  if (!cols('meetings').includes('edited_at')) db.exec('ALTER TABLE meetings ADD COLUMN edited_at TEXT');
  if (!cols('companies').includes('is_demo')) db.exec('ALTER TABLE companies ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0');
  for (const c of db.prepare('SELECT id FROM companies WHERE unsub_token IS NULL').all()) db.prepare('UPDATE companies SET unsub_token = ? WHERE id = ?').run(token(16), c.id);

  const q = (sql) => db.prepare(sql);
  return {
    raw: db,
    createCompany({ name, email, trade, isDemo = false }) {
      const admin_token = token();
      const r = q('INSERT INTO companies (name, email, trade, admin_token, unsub_token, is_demo) VALUES (?,?,?,?,?,?)').run(name, email || null, trade || null, admin_token, token(16), isDemo ? 1 : 0);
      return this.companyById(Number(r.lastInsertRowid));
    },
    companyById: (id) => q('SELECT * FROM companies WHERE id = ?').get(id) || null,
    reminderRecipients: () => q("SELECT * FROM companies WHERE email IS NOT NULL AND email != '' AND email_opt_out = 0 AND is_demo = 0 ORDER BY id").all(),
    // Delete demo companies older than `hours`, with everything that hangs off them.
    purgeDemos(hours = 24) {
      const ids = q(`SELECT id FROM companies WHERE is_demo = 1 AND created_at < datetime('now', ?)`).all(`-${hours} hours`).map((r) => r.id);
      for (const id of ids) this.deleteCompany(id);
      return ids.length;
    },
    // Permanently delete a company and everything that hangs off it.
    deleteCompany(id) {
      db.exec('BEGIN');
      try {
        const mids = q('SELECT id FROM meetings WHERE company_id = ?').all(id).map((r) => r.id);
        for (const m of mids) { q('DELETE FROM signatures WHERE meeting_id = ?').run(m); q('DELETE FROM photos WHERE meeting_id = ?').run(m); }
        q('DELETE FROM meetings WHERE company_id = ?').run(id);
        q('DELETE FROM foremen WHERE company_id = ?').run(id);
        q('DELETE FROM companies WHERE id = ?').run(id);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    unsubscribe: (t) => (t ? q('UPDATE companies SET email_opt_out = 1 WHERE unsub_token = ?').run(t).changes : 0),
    companyByToken: (t) => (t ? q('SELECT * FROM companies WHERE admin_token = ?').get(t) || null : null),
    setPlan: (id, plan, customer) => q('UPDATE companies SET plan = ?, stripe_customer = COALESCE(?, stripe_customer) WHERE id = ?').run(plan, customer || null, id),
    setPlanByCustomer: (customer, plan) => q('UPDATE companies SET plan = ? WHERE stripe_customer = ?').run(plan, customer),
    createMeeting({ companyId, talkSlug, date, site, leader, tailoring, foremanId = null }) {
      const sign_code = code();
      // Snapshot the talk as presented, so later library edits never change an old record.
      const snapshot = getTalk(talkSlug);
      const r = q('INSERT INTO meetings (company_id, talk_slug, meeting_date, site, leader, tailoring, sign_code, foreman_id, talk_snapshot) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(companyId, talkSlug, date, site || null, leader || null, tailoring ? JSON.stringify(tailoring) : null, sign_code, foremanId, snapshot ? JSON.stringify(snapshot) : null);
      return this.meeting(Number(r.lastInsertRowid));
    },
    meeting(id) {
      const m = q('SELECT * FROM meetings WHERE id = ?').get(id);
      return m ? hydrate(m) : null;
    },
    meetingByCode(c) {
      const m = q('SELECT * FROM meetings WHERE sign_code = ?').get(String(c || '').toUpperCase());
      return m ? hydrate(m) : null;
    },
    meetings: (companyId, limit = 1000, foremanId = null) =>
      q(`SELECT m.*, f.name AS foreman_name, (SELECT COUNT(*) FROM signatures s WHERE s.meeting_id = m.id) AS signed
         FROM meetings m LEFT JOIN foremen f ON f.id = m.foreman_id
         WHERE m.company_id = ? AND (? IS NULL OR m.foreman_id = ?)
         ORDER BY meeting_date DESC, m.id DESC LIMIT ?`).all(companyId, foremanId, foremanId, limit).map(hydrate),
    addForeman: (companyId, name) => {
      const r = q('INSERT INTO foremen (company_id, name, token) VALUES (?,?,?)').run(companyId, name, token());
      return q('SELECT * FROM foremen WHERE id = ?').get(Number(r.lastInsertRowid));
    },
    foremen: (companyId) => q('SELECT * FROM foremen WHERE company_id = ? ORDER BY name').all(companyId),
    foremanByToken: (t) => (t ? q('SELECT * FROM foremen WHERE token = ?').get(t) || null : null),
    removeForeman: (companyId, id) => q('DELETE FROM foremen WHERE company_id = ? AND id = ?').run(companyId, id),
    // Only date, site and leader can change after creation; the talk and signatures never do.
    editMeeting: (id, { date, site, leader }) => q("UPDATE meetings SET meeting_date = ?, site = ?, leader = ?, edited_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").run(date, site || null, leader || null, id),
    hasSigned: (meetingId, name) => Boolean(q('SELECT 1 FROM signatures WHERE meeting_id = ? AND lower(trim(name)) = lower(trim(?))').get(meetingId, name)),
    addSignature: ({ meetingId, name, lang, signature }) =>
      q('INSERT INTO signatures (meeting_id, name, lang, signature) VALUES (?,?,?,?)').run(meetingId, name, lang, signature),
    addPhoto: ({ meetingId, data }) => q('INSERT INTO photos (meeting_id, data) VALUES (?,?)').run(meetingId, data),
    photos: (meetingId) => q('SELECT * FROM photos WHERE meeting_id = ? ORDER BY id').all(meetingId),
    photoCount: (meetingId) => q('SELECT COUNT(*) AS n FROM photos WHERE meeting_id = ?').get(meetingId).n,
    signatures: (meetingId) => q('SELECT * FROM signatures WHERE meeting_id = ? ORDER BY id').all(meetingId),
    exportRows: (companyId) =>
      q(`SELECT m.meeting_date, m.site, m.leader, m.talk_slug, s.name, s.lang, s.signed_at
         FROM meetings m JOIN signatures s ON s.meeting_id = m.id
         WHERE m.company_id = ? ORDER BY m.meeting_date, m.id, s.id`).all(companyId),
  };
}

function hydrate(m) {
  return { ...m, tailoring: m.tailoring ? JSON.parse(m.tailoring) : null, talk_snapshot: m.talk_snapshot ? JSON.parse(m.talk_snapshot) : null };
}
