import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractPdf } from './extract.js';
import { vendorsFromCsv } from './csv.js';
import { digestEnabled, buildDigest, sendDigestEmail } from './digest.js';
import { aiEnabled, aiExtract, merge, normalize } from './ai.js';
import { stripeEnabled, checkoutSession, portalSession, verifyWebhook, cancelSubscriptions } from './stripe.js';
import { evaluate, DEFAULT_REQUIREMENTS, FIELD_LABELS, STATUS_LABEL, fmtDate } from '../web/js/compliance.js';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const FREE_VENDORS = 5;
const MAX_PDF = 8 * 1024 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.ico': 'image/x-icon', '.json': 'application/json' };

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
}
const EMAIL_RE = /^[^@\s<>"'(),;:\\]+@[^@\s<>"'(),;:\\]+\.[^@\s<>"'(),;:\\]+$/;
// Demo accounts can explore everything except things that create real logins, cost money or change credentials.
const DEMO_BLOCKED = /^(POST \/api\/team\/|POST \/api\/billing\/|PUT \/api\/account\/password|PUT \/api\/account\/retention)/;
const DUMMY_HASH = hashPw('not-a-real-password');
function checkPw(pw, stored) {
  const [salt, h] = stored.split(':');
  const a = Buffer.from(hashPw(pw, salt).split(':')[1], 'hex');
  return crypto.timingSafeEqual(a, Buffer.from(h, 'hex'));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(new HttpError(413, 'File too large (max 8 MB).')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const b = await readBody(req, 256 * 1024);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { throw new HttpError(400, 'Bad JSON'); }
}
function cookies(req) {
  const dec = s => { try { return decodeURIComponent(s); } catch { return s; } };
  return Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(a => a[0]).map(([k, ...v]) => [k, dec(v.join('='))]));
}
const isPdf = buf => buf.length > 8 && buf.subarray(0, 1024).toString('latin1').includes('%PDF-');

export function createApp({ db, today = () => new Date().toISOString().slice(0, 10), baseUrl = process.env.BASE_URL || 'http://localhost:8080' } = {}) {
  const secureCookie = baseUrl.startsWith('https');
  const rate = new Map(); // ip -> [timestamps] for the public extract endpoint
  const limiter = new Map();
  const clientIp = req => (process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress;
  function tooMany(key, max, windowMs) {
    const now = Date.now();
    const hits = (limiter.get(key) || []).filter(t => now - t < windowMs);
    limiter.set(key, hits);
    return hits.length >= max;
  }
  function hitLimit(key) { (limiter.get(key) || limiter.set(key, []).get(key)).push(Date.now()); }
  const SESSION_DAYS = 60;
  // Retention: for accounts that set it, drop the PDF of superseded certificates older than N years.
  // The extracted fields and history stay; the current certificate per vendor is never touched.
  const applyRetention = (accountId = null) => db.prepare(`UPDATE certs SET pdf = NULL
    WHERE pdf IS NOT NULL AND id IN (
      SELECT c.id FROM certs c JOIN accounts a ON a.id = c.account_id
      WHERE a.retention_years IS NOT NULL AND (? IS NULL OR a.id = ?)
        AND c.uploaded < datetime('now', '-' || a.retention_years || ' years')
        -- never the vendor's current trusted certificate, and never an upload still waiting for review
        AND c.id < (SELECT MAX(id) FROM certs c2 WHERE c2.vendor_id = c.vendor_id AND (c2.reviewed = 1 OR c2.source NOT IN ('vendor', 'email')))
        AND NOT (c.reviewed = 0 AND c.source IN ('vendor', 'email')))`).run(accountId, accountId).changes;
  const cleanup = () => {
    db.prepare(`DELETE FROM sessions WHERE created < datetime('now', '-${SESSION_DAYS} days')`).run();
    db.prepare("DELETE FROM accounts WHERE is_demo = 1 AND created < datetime('now', '-1 day')").run();
    applyRetention();
  };
  cleanup();
  setInterval(() => {
    cleanup();
    runDigests().catch(e => console.error('digests', e.message));
    const now = Date.now();
    for (const m of [limiter, rate]) for (const [k, v] of m) if (!v.some(t => now - t < 3600_000)) m.delete(k);
  }, 3600_000).unref();

  const q = {
    accountByEmail: db.prepare('SELECT * FROM accounts WHERE email = ?'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    accountById: db.prepare('SELECT * FROM accounts WHERE id = ?'),
    session: db.prepare(`SELECT a.*, u.id AS user_id, u.email AS user_email, u.role AS user_role, u.pw_hash AS user_pw_hash
      FROM sessions s JOIN users u ON u.id = s.user_id JOIN accounts a ON a.id = u.account_id
      WHERE s.token = ? AND s.created >= datetime('now', '-60 days')`),
    vendors: db.prepare('SELECT * FROM vendors WHERE account_id = ? ORDER BY name COLLATE NOCASE'),
    vendor: db.prepare('SELECT * FROM vendors WHERE id = ? AND account_id = ?'),
    // Certificates from outside (vendor upload link, email) only count once someone on the account reviews them;
    // until then they're "pending" and the previous trusted certificate keeps deciding the status.
    latestCert: db.prepare("SELECT id, vendor_id, fields, method, filename, reviewed, uploaded, source FROM certs WHERE vendor_id = ? AND (reviewed = 1 OR source NOT IN ('vendor', 'email')) ORDER BY id DESC LIMIT 1"),
    pendingCert: db.prepare("SELECT id, fields, method, filename, uploaded, source FROM certs WHERE vendor_id = ? AND reviewed = 0 AND source IN ('vendor', 'email') AND id > ? ORDER BY id DESC LIMIT 1"),
    certs: db.prepare('SELECT c.id, c.vendor_id, c.fields, c.method, c.filename, c.reviewed, c.uploaded, c.source, c.pdf IS NOT NULL AS has_pdf, u.email AS by_email FROM certs c LEFT JOIN users u ON u.id = c.by_user WHERE c.vendor_id = ? ORDER BY c.id DESC'),
    cert: db.prepare('SELECT * FROM certs WHERE id = ? AND account_id = ?'),
    vendorCount: db.prepare('SELECT COUNT(*) AS n FROM vendors WHERE account_id = ? AND is_sample = 0'),
  };

  // Demo accounts are throwaway; keep them small so they can't be used to park files.
  const DEMO_MAX_BYTES = 20 * 1024 * 1024, DEMO_MAX_VENDORS = 30;
  function demoStorageGuard(acct, incoming) {
    if (!acct?.is_demo) return;
    const used = db.prepare('SELECT COALESCE(SUM(LENGTH(pdf)), 0) n FROM certs WHERE account_id = ?').get(acct.id).n
      + db.prepare('SELECT COALESCE(SUM(LENGTH(pdf)), 0) n FROM docs WHERE account_id = ?').get(acct.id).n;
    if (used + incoming > DEMO_MAX_BYTES) throw new HttpError(413, 'The demo has a 20 MB storage limit. Create a free account to keep going.');
  }
  const limitsFor = acct => {
    if (acct.is_demo) return { vendors: DEMO_MAX_VENDORS, ai: false, billing: false };
    if (!stripeEnabled()) return { vendors: null, ai: aiEnabled(), billing: false };
    const pro = acct.plan === 'pro';
    return { vendors: pro ? null : FREE_VENDORS, ai: pro && aiEnabled(), billing: true };
  };
  const reqsFor = acct => ({ ...DEFAULT_REQUIREMENTS, ...(acct.requirements ? JSON.parse(acct.requirements) : {}) });

  function startSession(res, user) {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, account_id, user_id) VALUES (?, ?, ?)').run(token, user.account_id, user.id);
    res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 60}${secureCookie ? '; Secure' : ''}`);
  }

  const docKinds = db.prepare('SELECT DISTINCT kind FROM docs WHERE vendor_id = ?');
  const projectReqs = db.prepare('SELECT * FROM projects WHERE id = ? AND account_id = ?');
  function reqsForVendor(v, acct) {
    const p = v.project_id ? projectReqs.get(v.project_id, acct.id) : null;
    return p ? { ...DEFAULT_REQUIREMENTS, ...JSON.parse(p.requirements) } : reqsFor(acct);
  }
  function vendorView(v, acct) {
    const c = q.latestCert.get(v.id);
    const fields = c ? JSON.parse(c.fields) : null;
    const pc = q.pendingCert.get(v.id, c ? c.id : 0);
    const pending = pc ? { id: pc.id, fields: JSON.parse(pc.fields), method: pc.method, filename: pc.filename, uploaded: pc.uploaded, source: pc.source } : null;
    const kinds = new Set(docKinds.all(v.id).map(r => r.kind));
    const reqs = reqsForVendor(v, acct);
    const ev = evaluate(fields, reqs, today(), { ai: kinds.has('ai'), wos: kinds.has('wos') });
    return { ...v, cert: c ? { id: c.id, fields, method: c.method, filename: c.filename, reviewed: !!c.reviewed, uploaded: c.uploaded, source: c.source } : null, pending, ...ev, upload_token: undefined, requirements: reqs, project: v.project_id ? projectReqs.get(v.project_id, acct.id)?.name || null : null, uploadUrl: v.upload_token ? `${baseUrl}/u/${v.upload_token}` : null };
  }

  // Aggregate daily counters only (no per-visitor data): how the free tools and signups are doing.
  const bump = key => db.prepare("INSERT INTO metrics (day, key, n) VALUES (date('now'), ?, 1) ON CONFLICT(day, key) DO UPDATE SET n = n + 1").run(key);
  const lastAct = db.prepare('SELECT kind, user_id, date(at) AS d FROM activity WHERE vendor_id = ? ORDER BY id DESC LIMIT 1');
  function logAct(acct, vendorId, kind, detail = '') {
    const last = lastAct.get(vendorId);
    const uid = acct.user_id || null;
    if (last && last.kind === kind && last.user_id === uid && last.d === new Date().toISOString().slice(0, 10) && ['requested', 'link'].includes(kind)) return;
    db.prepare('INSERT INTO activity (account_id, vendor_id, user_id, kind, detail) VALUES (?, ?, ?, ?, ?)').run(acct.id, vendorId, uid, kind, String(detail).slice(0, 300));
  }
  function saveCert(acct, vendorId, fields, method, filename, pdf, source = 'owner') {
    const r = db.prepare('INSERT INTO certs (vendor_id, account_id, fields, method, filename, pdf, source, by_user) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(vendorId, acct.id, JSON.stringify(fields), method, filename || null, pdf || null, source, acct.user_id || null);
    logAct(acct, vendorId, source === 'vendor' ? 'vendor_upload' : source === 'email' ? 'email_upload' : method === 'manual' ? 'cert_manual' : method === 'import' ? 'cert_import' : method === 'sample' ? 'cert_sample' : 'cert_upload', filename || '');
    return Number(r.lastInsertRowid);
  }

  async function extractWithAi(buf, allowAi) {
    const r = await extractPdf(buf);
    if (allowAi && (r.missingCore.length || r.found < 8)) {
      const ai = await aiExtract(buf);
      if (ai && Object.keys(ai).length) {
        r.fields = merge(r.fields, ai);
        r.method = r.method + '+ai';
        r.missingCore = ['insured', 'gl_exp', 'gl_occ', 'gl_agg'].filter(k => r.fields[k] == null);
      }
    }
    return r;
  }

  function cleanReqs(b) {
    const r = {};
    for (const k of ['gl_occ', 'gl_agg', 'auto_csl', 'umb_occ', 'wc_el', 'expiring_days']) {
      const n = Number(b[k]);
      r[k] = Number.isFinite(n) && n >= 0 ? Math.round(n) : DEFAULT_REQUIREMENTS[k];
    }
    r.expiring_days = Math.min(r.expiring_days, 365);
    r.require_addl = !!b.require_addl; r.require_subr = !!b.require_subr;
    return r;
  }

  const routes = [];
  // auth: false (public), true (any signed-in user), 'owner' (account owner only)
  const route = (method, pattern, auth, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn });

  route('GET', '/healthz', false, () => {
    const ok = db.prepare('SELECT 1 AS ok').get().ok === 1;
    if (!ok) throw new HttpError(503, 'database unavailable');
    return { ok: true };
  });
  route('POST', '/api/ping/checker-local', false, () => { bump('checker_local'); return { ok: true }; });
  route('GET', '/api/config', false, () => ({ billing: stripeEnabled(), ai: aiEnabled(), freeVendors: FREE_VENDORS }));

  route('POST', '/api/signup', false, async (req, res) => {
    const ipKey = 'signup:' + clientIp(req);
    if (tooMany(ipKey, 10, 3600_000)) throw new HttpError(429, 'Too many sign-ups from this address. Try again later.');
    const { email, password, company } = await readJson(req);
    const e = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(e)) throw new HttpError(400, 'Enter a valid email.');
    if (String(password || '').length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    if (q.accountByEmail.get(e) || q.userByEmail.get(e)) throw new HttpError(409, 'An account with that email already exists. Log in instead.');
    hitLimit(ipKey);
    const h = hashPw(String(password));
    const r = db.prepare('INSERT INTO accounts (email, pw_hash, company) VALUES (?, ?, ?)').run(e, h, String(company || '').slice(0, 120));
    const u = db.prepare("INSERT INTO users (account_id, email, pw_hash, role) VALUES (?, ?, ?, 'owner')").run(Number(r.lastInsertRowid), e, h);
    startSession(res, { id: Number(u.lastInsertRowid), account_id: Number(r.lastInsertRowid) });
    bump('signup');
    return { ok: true };
  });

  route('POST', '/api/login', false, async (req, res) => {
    const { email, password } = await readJson(req);
    const e = String(email || '').trim().toLowerCase();
    const keys = ['login-ip:' + clientIp(req), 'login-email:' + e];
    if (tooMany(keys[0], 30, 15 * 60_000) || tooMany(keys[1], 10, 15 * 60_000)) throw new HttpError(429, 'Too many failed attempts. Wait 15 minutes and try again.');
    const u = q.userByEmail.get(e);
    // Same work whether or not the email exists, so response time doesn't reveal accounts.
    if (!u) checkPw(String(password || ''), DUMMY_HASH);
    if (!u || !checkPw(String(password || ''), u.pw_hash)) { keys.forEach(hitLimit); throw new HttpError(401, 'Wrong email or password.'); }
    startSession(res, u);
    return { ok: true };
  });

  route('POST', '/api/logout', false, async (req, res) => {
    const sid = cookies(req).sid;
    if (sid) db.prepare('DELETE FROM sessions WHERE token = ?').run(sid);
    res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return { ok: true };
  });

  // Public: used by the free COI checker. No AI, no storage, rate limited.
  route('POST', '/api/extract', false, async (req) => {
    const ip = clientIp(req);
    const now = Date.now();
    const hits = (rate.get(ip) || []).filter(t => now - t < 3600_000);
    if (hits.length >= 30) throw new HttpError(429, 'Too many uploads from this address. Try again in an hour, or create a free account.');
    hits.push(now); rate.set(ip, hits);
    const buf = await readBody(req, MAX_PDF);
    if (!isPdf(buf)) throw new HttpError(400, 'That file is not a PDF.');
    const r = await extractPdf(buf);
    bump('checker_upload');
    return { fields: r.fields, method: r.method, found: r.found, missingCore: r.missingCore, error: r.error };
  });


  // ---- account settings ----
  route('PUT', '/api/account/password', true, async (req, res, acct) => {
    const { current, next } = await readJson(req);
    if (!checkPw(String(current || ''), acct.user_pw_hash)) throw new HttpError(403, 'Current password is wrong.');
    if (String(next || '').length < 8) throw new HttpError(400, 'New password must be at least 8 characters.');
    const h = hashPw(String(next));
    db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').run(h, acct.user_id);
    if (acct.user_role === 'owner') db.prepare('UPDATE accounts SET pw_hash = ? WHERE id = ?').run(h, acct.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(acct.user_id, cookies(req).sid);
    return { ok: true };
  });
  route('POST', '/api/account/delete', 'owner', async (req, res, acct) => {
    const { password } = await readJson(req);
    if (!checkPw(String(password || ''), acct.user_pw_hash)) throw new HttpError(403, 'Password is wrong.');
    if (stripeEnabled() && acct.stripe_customer) {
      try { await cancelSubscriptions(acct.stripe_customer); }
      catch (e) { console.error('Stripe cancel failed:', e.message); throw new HttpError(409, 'We could not cancel your subscription automatically. Cancel it under Billing, then delete the account.'); }
    }
    db.prepare('DELETE FROM accounts WHERE id = ?').run(acct.id);
    res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return { ok: true };
  });


  // ---- team: owner invites members by link ----
  const INVITE_DAYS = 7;
  const userLimit = acct => !stripeEnabled() ? null : acct.plan === 'pro' ? 3 : 1;
  const userCount = acct => db.prepare('SELECT COUNT(*) n FROM users WHERE account_id = ?').get(acct.id).n + db.prepare(`SELECT COUNT(*) n FROM invites WHERE account_id = ? AND created >= datetime('now', '-${INVITE_DAYS} days')`).get(acct.id).n;
  route('GET', '/api/team', true, (req, res, acct) => ({
    users: db.prepare('SELECT id, email, role, created FROM users WHERE account_id = ? ORDER BY role DESC, email').all(acct.id),
    invites: acct.user_role === 'owner' ? db.prepare(`SELECT token, email, created FROM invites WHERE account_id = ? AND created >= datetime('now', '-${INVITE_DAYS} days') ORDER BY created DESC`).all(acct.id).map(i => ({ ...i, url: `${baseUrl}/app/?invite=${i.token}` })) : [],
    limit: userLimit(acct),
  }));
  route('POST', '/api/team/invites', 'owner', async (req, res, acct) => {
    const e = String((await readJson(req)).email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(e)) throw new HttpError(400, 'Enter a valid email.');
    if (q.userByEmail.get(e) || q.accountByEmail.get(e)) throw new HttpError(409, 'That email already has a CertCheck login.');
    const lim = userLimit(acct);
    const existing = db.prepare(`SELECT COUNT(*) n FROM invites WHERE account_id = ? AND email = ? AND created >= datetime('now', '-${INVITE_DAYS} days')`).get(acct.id, e).n;
    if (lim != null && userCount(acct) - existing >= lim) throw new HttpError(402, lim === 1 ? 'Team members are part of Pro. Upgrade to invite up to 2 teammates.' : `Pro includes ${lim} users. Remove someone to invite another.`);
    db.prepare('DELETE FROM invites WHERE account_id = ? AND email = ?').run(acct.id, e);
    const token = crypto.randomBytes(24).toString('base64url');
    db.prepare('INSERT INTO invites (token, account_id, email) VALUES (?, ?, ?)').run(token, acct.id, e);
    return { url: `${baseUrl}/app/?invite=${token}`, email: e };
  });
  route('DELETE', '/api/team/invites/:token', 'owner', (req, res, acct, p) => {
    db.prepare('DELETE FROM invites WHERE token = ? AND account_id = ?').run(p.token, acct.id);
    return { ok: true };
  });
  route('DELETE', '/api/team/users/:id', 'owner', (req, res, acct, p) => {
    const u = db.prepare('SELECT * FROM users WHERE id = ? AND account_id = ?').get(Number(p.id), acct.id);
    if (!u) throw new HttpError(404, 'User not found.');
    if (u.role === 'owner') throw new HttpError(400, 'The owner cannot be removed.');
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
    return { ok: true };
  });
  route('POST', '/api/team/transfer', 'owner', async (req, res, acct) => {
    const { user_id, password } = await readJson(req);
    if (!checkPw(String(password || ''), acct.user_pw_hash)) throw new HttpError(403, 'Password is wrong.');
    const u = db.prepare("SELECT * FROM users WHERE id = ? AND account_id = ? AND role = 'member'").get(Number(user_id), acct.id);
    if (!u) throw new HttpError(404, 'Teammate not found.');
    db.exec('BEGIN');
    try {
      db.prepare("UPDATE users SET role = 'member' WHERE id = ?").run(acct.user_id);
      db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").run(u.id);
      db.prepare('UPDATE accounts SET email = ?, pw_hash = ? WHERE id = ?').run(u.email, u.pw_hash, acct.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { ok: true, owner: u.email };
  });
  const getInvite = token => {
    const i = /^[\w-]{20,64}$/.test(token) ? db.prepare(`SELECT i.*, a.company FROM invites i JOIN accounts a ON a.id = i.account_id WHERE i.token = ? AND i.created >= datetime('now', '-${INVITE_DAYS} days')`).get(token) : null;
    if (!i) throw new HttpError(404, 'This invite link is not valid or has expired. Ask for a new one.');
    return i;
  };
  route('GET', '/api/invites/:token', false, (req, res, _a, p) => { const i = getInvite(p.token); return { email: i.email, company: i.company || 'your team' }; });
  route('POST', '/api/invites/:token/accept', false, async (req, res, _a, p) => {
    const i = getInvite(p.token);
    const { password } = await readJson(req);
    if (String(password || '').length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    if (q.userByEmail.get(i.email)) throw new HttpError(409, 'That email already has a login.');
    const r = db.prepare("INSERT INTO users (account_id, email, pw_hash, role) VALUES (?, ?, ?, 'member')").run(i.account_id, i.email, hashPw(String(password)));
    db.prepare('DELETE FROM invites WHERE token = ?').run(i.token);
    startSession(res, { id: Number(r.lastInsertRowid), account_id: i.account_id });
    return { ok: true };
  });

  route('PUT', '/api/account/retention', 'owner', async (req, res, acct) => {
    const { years } = await readJson(req);
    const y = years == null || years === '' ? null : Number(years);
    if (y != null && !(Number.isInteger(y) && y >= 1 && y <= 10)) throw new HttpError(400, 'Choose between 1 and 10 years, or keep forever.');
    db.prepare('UPDATE accounts SET retention_years = ? WHERE id = ?').run(y, acct.id);
    return { years: y, removed: y == null ? 0 : applyRetention(acct.id) };
  });
  // ---- forward-by-email intake (off unless INBOUND_DOMAIN and INBOUND_SECRET are set) ----
  const inboundEnabled = () => Boolean(process.env.INBOUND_DOMAIN && process.env.INBOUND_SECRET);
  const inboundAddress = acct => {
    if (!inboundEnabled() || acct.is_demo) return null;
    let token = acct.inbound_token;
    if (!token) {
      token = crypto.randomBytes(9).toString('hex');
      db.prepare('UPDATE accounts SET inbound_token = ? WHERE id = ?').run(token, acct.id);
    }
    return `certs+${token}@${process.env.INBOUND_DOMAIN}`;
  };
  const addr = s => { const m = String(s || '').match(/<([^>]+)>/); return (m ? m[1] : String(s || '')).trim().toLowerCase(); };
  // Provider-agnostic JSON: { to, from, subject, attachments: [{ filename, contentType, content|base64 }] }.
  // Most inbound-email services can post this shape directly or through a small mapping.
  route('POST', '/api/inbound', false, async (req) => {
    if (!inboundEnabled()) throw new HttpError(404, 'Not found');
    const given = String(req.headers['x-inbound-secret'] || new URL(req.url, 'http://x').searchParams.get('secret') || '');
    const want = process.env.INBOUND_SECRET;
    if (given.length !== want.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(want))) throw new HttpError(401, 'Bad secret');
    const raw = await readBody(req, 40 * 1024 * 1024);
    let msg; try { msg = JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400, 'Bad JSON'); }
    const tos = [].concat(msg.to || [], msg.cc || []).join(' ');
    const token = (tos.match(/certs\+([a-f0-9]{8,40})@/i) || [])[1];
    const acct = token ? db.prepare('SELECT * FROM accounts WHERE inbound_token = ? AND is_demo = 0').get(token.toLowerCase()) : null;
    if (!acct) return { stored: 0, reason: 'no matching account' };
    const from = addr(msg.from);
    const vendor = from ? db.prepare('SELECT * FROM vendors WHERE account_id = ? AND lower(email) = ? ORDER BY id LIMIT 1').get(acct.id, from) : null;
    let matched = 0, unmatched = 0;
    for (const a of (Array.isArray(msg.attachments) ? msg.attachments : []).slice(0, 10)) {
      const buf = Buffer.from(String(a.content || a.base64 || ''), 'base64');
      if (!isPdf(buf) || buf.length > MAX_PDF) continue;
      const name = String(a.filename || 'certificate.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120);
      const r = await extractWithAi(buf, limitsFor(acct).ai);
      if (vendor) { saveCert(acct, vendor.id, r.fields, r.method, name, buf, 'email'); matched++; }
      else {
        db.prepare('INSERT INTO inbox (account_id, from_addr, subject, filename, pdf, fields, method) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(acct.id, from.slice(0, 200), String(msg.subject || '').slice(0, 300), name, buf, JSON.stringify(r.fields), r.method);
        unmatched++;
      }
    }
    if (matched + unmatched) bump('email_intake');
    return { stored: matched + unmatched, matched, unmatched };
  });
  route('GET', '/api/inbox', true, (req, res, acct) => ({
    items: db.prepare('SELECT id, from_addr, subject, filename, fields, received FROM inbox WHERE account_id = ? ORDER BY id DESC').all(acct.id).map(i => ({ ...i, fields: JSON.parse(i.fields) })),
  }));
  const inboxItem = (id, acct) => { const i = db.prepare('SELECT * FROM inbox WHERE id = ? AND account_id = ?').get(Number(id), acct.id); if (!i) throw new HttpError(404, 'Not found.'); return i; };
  route('GET', '/api/inbox/:id/pdf', true, (req, res, acct, p) => {
    const i = inboxItem(p.id, acct);
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${i.filename || 'certificate.pdf'}"` });
    res.end(Buffer.from(i.pdf));
    return undefined;
  });
  route('POST', '/api/inbox/:id/assign', true, async (req, res, acct, p) => {
    const i = inboxItem(p.id, acct);
    const { vendor_id, remember_email } = await readJson(req);
    const v = getVendor(vendor_id, acct);
    saveCert(acct, v.id, JSON.parse(i.fields), i.method, i.filename, Buffer.from(i.pdf), 'email');
    if (remember_email && i.from_addr && !v.email) db.prepare('UPDATE vendors SET email = ? WHERE id = ?').run(i.from_addr, v.id);
    db.prepare('DELETE FROM inbox WHERE id = ?').run(i.id);
    return vendorView(getVendor(v.id, acct), acct);
  });
  route('DELETE', '/api/inbox/:id', true, (req, res, acct, p) => { db.prepare('DELETE FROM inbox WHERE id = ?').run(inboxItem(p.id, acct).id); return { ok: true }; });

  // ---- weekly owner digest ----
  function digestFor(acct) {
    const vendors = q.vendors.all(acct.id).map(v => vendorView(v, acct));
    const inboxCount = db.prepare('SELECT COUNT(*) n FROM inbox WHERE account_id = ?').get(acct.id).n;
    return buildDigest({ company: acct.company, vendors, inboxCount, baseUrl, today: today() });
  }
  // Sends at most once every 7 days per account, only to the owner, only when sending is configured.
  async function runDigests() {
    if (!digestEnabled()) return 0;
    const due = db.prepare(`SELECT a.*, u.email AS owner_email FROM accounts a JOIN users u ON u.account_id = a.id AND u.role = 'owner'
      WHERE a.is_demo = 0 AND a.digest_opt_out = 0 AND (a.last_digest IS NULL OR a.last_digest <= date(?, '-7 days'))`).all(today());
    let sent = 0;
    for (const acct of due) {
      if (!q.vendorCount.get(acct.id).n) continue;
      try {
        await sendDigestEmail(acct.owner_email, digestFor(acct));
        db.prepare('UPDATE accounts SET last_digest = ? WHERE id = ?').run(today(), acct.id);
        sent++;
      } catch (e) { console.error('digest failed for account', acct.id, e.message); }
    }
    if (sent) bump('digest_sent');
    return sent;
  }
  route('GET', '/api/digest/preview', 'owner', (req, res, acct) => ({ ...digestFor(acct), enabled: digestEnabled(), optOut: !!acct.digest_opt_out }));
  route('PUT', '/api/account/digest', 'owner', async (req, res, acct) => {
    const { optOut } = await readJson(req);
    db.prepare('UPDATE accounts SET digest_opt_out = ? WHERE id = ?').run(optOut ? 1 : 0, acct.id);
    return { optOut: !!optOut };
  });

  route('GET', '/api/me', true, (req, res, acct) => ({
    email: acct.user_email, role: acct.user_role, company: acct.company, plan: acct.plan, limits: limitsFor(acct), requirements: reqsFor(acct), requirementsSet: !!acct.requirements, isDemo: !!acct.is_demo, inboundAddress: inboundAddress(acct),
    inboxCount: db.prepare('SELECT COUNT(*) n FROM inbox WHERE account_id = ?').get(acct.id).n, retentionYears: acct.retention_years ?? null,
    hasCustomer: !!acct.stripe_customer,
  }));
  route('PUT', '/api/me', 'owner', async (req, res, acct) => {
    const { company } = await readJson(req);
    db.prepare('UPDATE accounts SET company = ? WHERE id = ?').run(String(company || '').slice(0, 120), acct.id);
    return { ok: true };
  });
  route('PUT', '/api/requirements', 'owner', async (req, res, acct) => {
    const r = cleanReqs(await readJson(req));
    db.prepare('UPDATE accounts SET requirements = ? WHERE id = ?').run(JSON.stringify(r), acct.id);
    return r;
  });

  route('GET', '/api/vendors', true, (req, res, acct) => {
    const list = q.vendors.all(acct.id).map(v => vendorView(v, acct));
    const counts = { ok: 0, expiring: 0, expired: 0, noncompliant: 0, missing: 0 };
    for (const v of list) counts[v.status]++;
    return { vendors: list, counts, limits: limitsFor(acct) };
  });

  const vendorFields = b => ({
    name: String(b.name || '').trim().slice(0, 120), contact: String(b.contact || '').trim().slice(0, 120),
    email: String(b.email || '').trim().slice(0, 200), trade: String(b.trade || '').trim().slice(0, 80), notes: String(b.notes || '').slice(0, 2000),
    project_id: b.project_id ? Number(b.project_id) : null,
    lang: b.lang === 'es' ? 'es' : 'en',
  });
  const checkProject = (v, acct) => { if (v.project_id && !projectReqs.get(v.project_id, acct.id)) throw new HttpError(400, 'Unknown project.'); };
  route('POST', '/api/vendors', true, async (req, res, acct) => {
    const v = vendorFields(await readJson(req));
    if (!v.name) throw new HttpError(400, 'Vendor name is required.');
    const lim = limitsFor(acct).vendors;
    if (lim != null && q.vendorCount.get(acct.id).n >= lim) throw new HttpError(402, acct.is_demo ? `The demo holds up to ${lim} vendors. Create a free account to keep going.` : `The free plan tracks up to ${lim} vendors. Upgrade to Pro for unlimited vendors.`);
    checkProject(v, acct);
    const r = db.prepare('INSERT INTO vendors (account_id, name, contact, email, trade, notes, project_id, lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(acct.id, v.name, v.contact, v.email, v.trade, v.notes, v.project_id, v.lang);
    logAct(acct, Number(r.lastInsertRowid), 'created');
    return vendorView(q.vendor.get(Number(r.lastInsertRowid), acct.id), acct);
  });

  route('POST', '/api/vendors/import', true, async (req, res, acct) => {
    const text = (await readBody(req, 2 * 1024 * 1024)).toString('utf8');
    const { vendors: rows, errors } = vendorsFromCsv(text);
    const existing = new Set(q.vendors.all(acct.id).map(v => v.name.toLowerCase()));
    const lim = limitsFor(acct).vendors;
    let count = q.vendorCount.get(acct.id).n, added = 0, skipped = 0, certs = 0, overLimit = 0;
    const ins = db.prepare('INSERT INTO vendors (account_id, name, contact, email, trade, notes, lang) VALUES (?, ?, ?, ?, ?, ?, ?)');
    db.exec('BEGIN');
    try {
      for (const r of rows) {
        if (existing.has(r.name.toLowerCase())) { skipped++; continue; }
        if (lim != null && count >= lim) { overLimit++; continue; }
        const id = Number(ins.run(acct.id, r.name.slice(0, 120), r.contact.slice(0, 120), r.email.slice(0, 200), r.trade.slice(0, 80), r.notes.slice(0, 2000), r.lang).lastInsertRowid);
        existing.add(r.name.toLowerCase()); count++; added++;
        if (r.fields) { saveCert(acct, id, r.fields, 'import', null, null); certs++; }
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    if (overLimit) errors.push(`${overLimit} vendor(s) not added: the free plan tracks up to ${lim} vendors. Upgrade to Pro for unlimited.`);
    return { added, skipped, certs, overLimit, errors: errors.slice(0, 20) };
  });
  const getVendor = (id, acct) => { const v = q.vendor.get(Number(id), acct.id); if (!v) throw new HttpError(404, 'Vendor not found.'); return v; };
  route('GET', '/api/vendors/:id', true, (req, res, acct, p) => {
    const v = getVendor(p.id, acct);
    const history = q.certs.all(v.id).map(c => ({ ...c, fields: JSON.parse(c.fields), has_pdf: !!c.has_pdf, reviewed: !!c.reviewed }));
    const docs = db.prepare('SELECT d.id, d.kind, d.filename, d.uploaded, u.email AS by_email FROM docs d LEFT JOIN users u ON u.id = d.by_user WHERE d.vendor_id = ? ORDER BY d.id DESC').all(v.id).map(d => ({ ...d, label: DOC_KINDS[d.kind] }));
    const activity = db.prepare('SELECT a.kind, a.detail, a.at, u.email AS by_email FROM activity a LEFT JOIN users u ON u.id = a.user_id WHERE a.vendor_id = ? ORDER BY a.id DESC LIMIT 30').all(v.id);
    return { ...vendorView(v, acct), history, docs, activity };
  });
  route('PUT', '/api/vendors/:id', true, async (req, res, acct, p) => {
    getVendor(p.id, acct);
    const v = vendorFields(await readJson(req));
    if (!v.name) throw new HttpError(400, 'Vendor name is required.');
    checkProject(v, acct);
    db.prepare('UPDATE vendors SET name=?, contact=?, email=?, trade=?, notes=?, project_id=?, lang=? WHERE id=?').run(v.name, v.contact, v.email, v.trade, v.notes, v.project_id, v.lang, Number(p.id));
    return vendorView(getVendor(p.id, acct), acct);
  });
  route('POST', '/api/vendors/bulk', true, async (req, res, acct) => {
    const { ids, action, project_id } = await readJson(req);
    const list = (Array.isArray(ids) ? ids : []).slice(0, 1000).map(Number).filter(Number.isInteger);
    const mine = list.filter(id => q.vendor.get(id, acct.id));
    if (!mine.length) throw new HttpError(400, 'No vendors selected.');
    db.exec('BEGIN');
    try {
      if (action === 'delete') for (const id of mine) db.prepare('DELETE FROM vendors WHERE id = ?').run(id);
      else if (action === 'project') {
        const pid = project_id ? Number(project_id) : null;
        if (pid && !projectReqs.get(pid, acct.id)) throw new HttpError(400, 'Unknown project.');
        for (const id of mine) db.prepare('UPDATE vendors SET project_id = ? WHERE id = ?').run(pid, id);
      } else throw new HttpError(400, 'Unknown action.');
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { changed: mine.length };
  });
  route('POST', '/api/vendors/:id/merge', true, async (req, res, acct, p) => {
    const into = getVendor(p.id, acct);
    const { from_id } = await readJson(req);
    const from = getVendor(from_id, acct);
    if (from.id === into.id) throw new HttpError(400, 'Pick a different vendor to merge.');
    db.exec('BEGIN');
    try {
      for (const t of ['certs', 'docs', 'activity']) db.prepare(`UPDATE ${t} SET vendor_id = ? WHERE vendor_id = ?`).run(into.id, from.id);
      const fill = {};
      for (const k of ['contact', 'email', 'trade']) if (!into[k] && from[k]) fill[k] = from[k];
      const notes = [into.notes, from.notes].filter(Boolean).join('\n');
      db.prepare('UPDATE vendors SET contact = ?, email = ?, trade = ?, notes = ?, project_id = COALESCE(project_id, ?), last_requested = MAX(COALESCE(last_requested, \'\'), COALESCE(?, \'\')) WHERE id = ?')
        .run(fill.contact ?? into.contact, fill.email ?? into.email, fill.trade ?? into.trade, notes.slice(0, 2000), from.project_id, from.last_requested, into.id);
      db.prepare("UPDATE vendors SET last_requested = NULL WHERE id = ? AND last_requested = ''").run(into.id);
      db.prepare('DELETE FROM vendors WHERE id = ?').run(from.id);
      logAct(acct, into.id, 'merged', from.name);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return vendorView(getVendor(into.id, acct), acct);
  });
  route('DELETE', '/api/vendors/:id', true, (req, res, acct, p) => {
    getVendor(p.id, acct);
    db.prepare('DELETE FROM vendors WHERE id = ?').run(Number(p.id));
    return { ok: true };
  });

  route('POST', '/api/vendors/:id/certs', true, async (req, res, acct, p) => {
    const v = getVendor(p.id, acct);
    const buf = await readBody(req, MAX_PDF);
    demoStorageGuard(acct, buf.length);
    if (!isPdf(buf)) throw new HttpError(400, 'That file is not a PDF.');
    const r = await extractWithAi(buf, limitsFor(acct).ai);
    const name = String(req.headers['x-filename'] || 'certificate.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120);
    const id = saveCert(acct, v.id, r.fields, r.method, name, buf);
    return { certId: id, fields: r.fields, method: r.method, found: r.found, missingCore: r.missingCore, error: r.error, vendor: vendorView(v, acct) };
  });
  route('POST', '/api/vendors/:id/certs/manual', true, async (req, res, acct, p) => {
    const v = getVendor(p.id, acct);
    const { fields } = await readJson(req);
    const id = saveCert(acct, v.id, normalize(fields), 'manual', null, null);
    db.prepare('UPDATE certs SET reviewed = 1 WHERE id = ?').run(id);
    return { certId: id, vendor: vendorView(v, acct) };
  });
  route('PUT', '/api/certs/:id', true, async (req, res, acct, p) => {
    const c = q.cert.get(Number(p.id), acct.id);
    if (!c) throw new HttpError(404, 'Certificate not found.');
    const { fields } = await readJson(req);
    db.prepare('UPDATE certs SET fields = ?, reviewed = 1 WHERE id = ?').run(JSON.stringify(normalize(fields)), c.id);
    logAct(acct, c.vendor_id, 'reviewed', c.filename || '');
    return { ok: true, vendor: vendorView(getVendor(c.vendor_id, acct), acct) };
  });
  route('DELETE', '/api/certs/:id', true, (req, res, acct, p) => {
    const c = q.cert.get(Number(p.id), acct.id);
    if (!c) throw new HttpError(404, 'Certificate not found.');
    db.prepare('DELETE FROM certs WHERE id = ?').run(c.id);
    return { ok: true };
  });
  route('GET', '/api/certs/:id/pdf', true, (req, res, acct, p) => {
    const c = q.cert.get(Number(p.id), acct.id);
    if (!c || !c.pdf) throw new HttpError(404, 'No PDF stored for this certificate.');
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${c.filename || 'certificate.pdf'}"` });
    res.end(Buffer.from(c.pdf));
    return undefined;
  });





  // ---- projects: named requirement sets that vendors can be assigned to ----
  const projectView = p => ({ id: p.id, name: p.name, requirements: { ...DEFAULT_REQUIREMENTS, ...JSON.parse(p.requirements) } });
  route('GET', '/api/projects', true, (req, res, acct) => ({ projects: db.prepare('SELECT * FROM projects WHERE account_id = ? ORDER BY name COLLATE NOCASE').all(acct.id).map(projectView) }));
  route('POST', '/api/projects', 'owner', async (req, res, acct) => {
    const b = await readJson(req);
    const name = String(b.name || '').trim().slice(0, 120);
    if (!name) throw new HttpError(400, 'Project name is required.');
    const r = db.prepare('INSERT INTO projects (account_id, name, requirements) VALUES (?, ?, ?)').run(acct.id, name, JSON.stringify(cleanReqs(b.requirements || reqsFor(acct))));
    return projectView(projectReqs.get(Number(r.lastInsertRowid), acct.id));
  });
  route('PUT', '/api/projects/:id', 'owner', async (req, res, acct, p) => {
    const cur = projectReqs.get(Number(p.id), acct.id);
    if (!cur) throw new HttpError(404, 'Project not found.');
    const b = await readJson(req);
    const name = String(b.name || cur.name).trim().slice(0, 120);
    db.prepare('UPDATE projects SET name = ?, requirements = ? WHERE id = ?').run(name, JSON.stringify(cleanReqs(b.requirements || {})), cur.id);
    return projectView(projectReqs.get(cur.id, acct.id));
  });
  route('DELETE', '/api/projects/:id', 'owner', (req, res, acct, p) => {
    const r = db.prepare('DELETE FROM projects WHERE id = ? AND account_id = ?').run(Number(p.id), acct.id);
    if (!r.changes) throw new HttpError(404, 'Project not found.');
    return { ok: true };
  });

  // ---- endorsement / supporting documents ----
  const DOC_KINDS = { ai: 'Additional insured endorsement', wos: 'Waiver of subrogation endorsement', pnc: 'Primary & non-contributory endorsement', other: 'Other document' };
  route('POST', '/api/vendors/:id/docs', true, async (req, res, acct, p) => {
    const v = getVendor(p.id, acct);
    const kind = new URL(req.url, 'http://x').searchParams.get('kind');
    if (!DOC_KINDS[kind]) throw new HttpError(400, 'Unknown document type.');
    const buf = await readBody(req, MAX_PDF);
    demoStorageGuard(acct, buf.length);
    if (!isPdf(buf)) throw new HttpError(400, 'That file is not a PDF.');
    const name = String(req.headers['x-filename'] || 'endorsement.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120);
    const r = db.prepare('INSERT INTO docs (vendor_id, account_id, kind, filename, pdf, by_user) VALUES (?, ?, ?, ?, ?, ?)').run(v.id, acct.id, kind, name, buf, acct.user_id);
    logAct(acct, v.id, 'doc_added', DOC_KINDS[kind]);
    return { id: Number(r.lastInsertRowid), vendor: vendorView(v, acct) };
  });
  route('GET', '/api/docs/:id/pdf', true, (req, res, acct, p) => {
    const d = db.prepare('SELECT * FROM docs WHERE id = ? AND account_id = ?').get(Number(p.id), acct.id);
    if (!d) throw new HttpError(404, 'Document not found.');
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${d.filename || 'document.pdf'}"` });
    res.end(Buffer.from(d.pdf));
    return undefined;
  });
  route('DELETE', '/api/docs/:id', true, (req, res, acct, p) => {
    const d = db.prepare('SELECT vendor_id, kind FROM docs WHERE id = ? AND account_id = ?').get(Number(p.id), acct.id);
    if (!d) throw new HttpError(404, 'Document not found.');
    db.prepare('DELETE FROM docs WHERE id = ?').run(Number(p.id));
    logAct(acct, d.vendor_id, 'doc_removed', DOC_KINDS[d.kind]);
    return { ok: true };
  });


  // ---- sample data so a new visitor sees a full dashboard ----
  function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  route('POST', '/api/sample', true, (req, res, acct) => { bump('sample_loaded'); return loadSample(acct); });
  function loadSample(acct) {
    const t = today();
    const base = { gl_occ: 1000000, gl_agg: 2000000, gl_addl: true, gl_subr: true, auto_csl: 1000000, wc_el: 1000000 };
    const exp = n => ({ gl_exp: addDays(t, n), auto_exp: addDays(t, n), wc_exp: addDays(t, n), gl_eff: addDays(t, n - 365) });
    const rows = [
      ['Sample: Bright Line Electric', 'Electrical', { ...base, ...exp(200) }],
      ['Sample: Delta Plumbing', 'Plumbing', { ...base, ...exp(-12) }],
      ['Sample: Quick Paint Co', 'Painting', { ...base, ...exp(150), gl_occ: 500000, gl_addl: false }],
      ['Sample: Summit Roofing', 'Roofing', { ...base, ...exp(18) }],
      ['Sample: Oak Street Drywall', 'Drywall', null],
      ['Sample: Northside HVAC', 'HVAC', { ...base, ...exp(300) }],
    ];
    if (db.prepare('SELECT COUNT(*) n FROM vendors WHERE account_id = ? AND is_sample = 1').get(acct.id).n) return { added: 0 };
    const ins = db.prepare("INSERT INTO vendors (account_id, name, trade, email, is_sample, notes) VALUES (?, ?, ?, 'office@example.com', 1, 'Sample vendor. Remove sample data from the dashboard when you are done exploring.')");
    for (const [name, trade, fields] of rows) {
      const id = Number(ins.run(acct.id, name, trade).lastInsertRowid);
      if (fields) { const cid = saveCert(acct, id, { insured: name.replace('Sample: ', ''), ...fields }, 'sample', null, null); db.prepare('UPDATE certs SET reviewed = 1 WHERE id = ?').run(cid); }
    }
    return { added: rows.length };
  }

  // ---- no-signup demo: throwaway account with sample vendors, deleted after 24 hours ----
  route('POST', '/api/demo', false, async (req, res) => {
    const key = 'demo:' + clientIp(req);
    if (tooMany(key, 10, 3600_000)) throw new HttpError(429, 'Too many demos from this address. Try again later, or create a free account.');
    hitLimit(key);
    const id = crypto.randomBytes(8).toString('hex');
    const h = hashPw(crypto.randomBytes(24).toString('hex')); // nobody knows this password
    const a = db.prepare("INSERT INTO accounts (email, pw_hash, company, is_demo) VALUES (?, ?, 'Demo Builders', 1)").run(`demo-${id}@demo.invalid`, h);
    const accountId = Number(a.lastInsertRowid);
    const u = db.prepare("INSERT INTO users (account_id, email, pw_hash, role) VALUES (?, ?, ?, 'owner')").run(accountId, `demo-${id}@demo.invalid`, h);
    loadSample({ id: accountId, user_id: Number(u.lastInsertRowid) });
    startSession(res, { id: Number(u.lastInsertRowid), account_id: accountId });
    bump('demo');
    return { ok: true };
  });
  route('DELETE', '/api/sample', true, (req, res, acct) => ({ removed: Number(db.prepare('DELETE FROM vendors WHERE account_id = ? AND is_sample = 1').run(acct.id).changes) }));

  // ---- chase list: everyone who needs a request, with upload links ready ----
  const ensureToken = v => {
    if (v.upload_token) return v.upload_token;
    const token = crypto.randomBytes(18).toString('base64url');
    db.prepare('UPDATE vendors SET upload_token = ? WHERE id = ?').run(token, v.id);
    return token;
  };
  route('GET', '/api/chase', true, (req, res, acct) => {
    const rank = { expired: 0, missing: 1, noncompliant: 2, expiring: 3 };
    const list = q.vendors.all(acct.id).map(v => {
      const view = vendorView(v, acct);
      if (view.status === 'ok') return null;
      const sinceCert = view.cert ? view.cert.uploaded : '0000';
      const asks = db.prepare("SELECT COUNT(*) n, MIN(date(at)) first FROM activity WHERE vendor_id = ? AND kind = 'requested' AND at > ?").get(v.id, sinceCert);
      return { ...view, uploadUrl: `${baseUrl}/u/${ensureToken(v)}`, asks: asks.n, firstAsk: asks.first, producer: view.cert?.fields?.producer || null };
    }).filter(Boolean).sort((a, b) => rank[a.status] - rank[b.status] || (a.nextExpiry || '9').localeCompare(b.nextExpiry || '9'));
    return { vendors: list };
  });
  route('POST', '/api/vendors/:id/requested', true, (req, res, acct, p) => {
    getVendor(p.id, acct);
    const d = today();
    db.prepare('UPDATE vendors SET last_requested = ? WHERE id = ?').run(d, Number(p.id));
    logAct(acct, Number(p.id), 'requested');
    return { last_requested: d };
  });

  // ---- vendor upload links: a sub (or their agent) uploads a renewed certificate without an account ----
  const uploadRate = new Map();
  route('POST', '/api/vendors/:id/upload-link', true, async (req, res, acct, p) => {
    const v = getVendor(p.id, acct);
    const { regenerate } = await readJson(req);
    let token = v.upload_token;
    if (!token || regenerate) {
      token = crypto.randomBytes(18).toString('base64url');
      db.prepare('UPDATE vendors SET upload_token = ? WHERE id = ?').run(token, v.id);
      logAct(acct, v.id, 'link', regenerate ? 'replaced; old link disabled' : 'created');
    }
    return { url: `${baseUrl}/u/${token}` };
  });
  const byToken = token => {
    const v = /^[\w-]{20,40}$/.test(token) ? db.prepare('SELECT * FROM vendors WHERE upload_token = ?').get(token) : null;
    if (!v) throw new HttpError(404, 'This upload link is not valid. Ask the company that sent it for a new one.');
    return { v, acct: q.accountById.get(v.account_id) };
  };
  route('GET', '/api/upload/:token', false, (req, res, _a, p) => {
    const { v, acct } = byToken(p.token);
    return { company: acct.company || '', vendor: v.name, requirements: reqsForVendor(v, acct), lang: v.lang || 'en', lease: /tenant/i.test(v.trade || '') };
  });
  route('POST', '/api/upload/:token/docs', false, async (req, res, _a, p) => {
    const { v, acct } = byToken(p.token);
    const kind = new URL(req.url, 'http://x').searchParams.get('kind');
    if (!DOC_KINDS[kind]) throw new HttpError(400, 'Unknown document type.');
    const now = Date.now();
    const hits = (uploadRate.get(v.id) || []).filter(t => now - t < 86400_000);
    if (hits.length >= 10) throw new HttpError(429, 'Too many uploads today for this link. Try again tomorrow.');
    hits.push(now); uploadRate.set(v.id, hits);
    const buf = await readBody(req, MAX_PDF);
    demoStorageGuard(acct, buf.length);
    if (!isPdf(buf)) throw new HttpError(400, 'That file is not a PDF.');
    const name = String(req.headers['x-filename'] || 'endorsement.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120);
    db.prepare('INSERT INTO docs (vendor_id, account_id, kind, filename, pdf) VALUES (?, ?, ?, ?, ?)').run(v.id, acct.id, kind, name, buf);
    logAct(acct, v.id, 'doc_added', `${DOC_KINDS[kind]} (uploaded by the vendor)`);
    return { received: true };
  });
  route('POST', '/api/upload/:token', false, async (req, res, _a, p) => {
    const { v, acct } = byToken(p.token);
    const now = Date.now();
    const hits = (uploadRate.get(v.id) || []).filter(t => now - t < 86400_000);
    if (hits.length >= 10) throw new HttpError(429, 'Too many uploads today for this link. Try again tomorrow.');
    hits.push(now); uploadRate.set(v.id, hits);
    const buf = await readBody(req, MAX_PDF);
    demoStorageGuard(acct, buf.length);
    if (!isPdf(buf)) throw new HttpError(400, 'That file is not a PDF. Please upload the certificate as a PDF.');
    const r = await extractWithAi(buf, limitsFor(acct).ai);
    const name = String(req.headers['x-filename'] || 'certificate.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120);
    saveCert(acct, v.id, r.fields, r.method, name, buf, 'vendor');
    bump('vendor_link_upload');
    const lang = new URL(req.url, 'http://x').searchParams.get('lang') === 'es' ? 'es' : 'en';
    const ev = evaluate(r.missingCore.length >= 3 ? null : r.fields, reqsForVendor(v, acct), today(), {}, lang);
    // Tell the uploader what we could see, without exposing anything else in the account.
    return { received: true, readable: r.missingCore.length < 3, status: r.missingCore.length >= 3 ? 'unreadable' : ev.status, issues: ev.issues.filter(i => i.level !== 'note').map(i => i.msg) };
  });

  route('GET', '/api/export.csv', true, (req, res, acct) => {
    const cols = ['insured', 'gl_exp', 'gl_occ', 'gl_agg', 'gl_addl', 'gl_subr', 'auto_exp', 'auto_csl', 'umb_exp', 'umb_occ', 'wc_exp', 'wc_el'];
    const esc = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s; };
    const rows = [['Vendor', 'Contact', 'Email', 'Trade', 'Language', 'Status', 'Next expiration', 'Issues', ...cols.map(c => FIELD_LABELS[c])]];
    for (const v of q.vendors.all(acct.id).map(v => vendorView(v, acct))) {
      const f = v.cert?.fields || {};
      rows.push([v.name, v.contact, v.email, v.trade, v.lang === 'es' ? 'Spanish' : 'English', STATUS_LABEL[v.status], fmtDate(v.nextExpiry), v.issues.filter(i => i.level !== 'note').map(i => i.msg).join(' | '), ...cols.map(c => f[c])]);
    }
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="coi-status.csv"' });
    res.end(rows.map(r => r.map(esc).join(',')).join('\n') + '\n');
    return undefined;
  });

  route('POST', '/api/billing/checkout', 'owner', async (req, res, acct) => {
    if (!stripeEnabled()) throw new HttpError(400, 'Billing is not configured on this server; everything is already unlocked.');
    const s = await checkoutSession(acct, baseUrl);
    return { url: s.url };
  });
  route('POST', '/api/billing/portal', 'owner', async (req, res, acct) => {
    if (!stripeEnabled() || !acct.stripe_customer) throw new HttpError(400, 'No subscription found.');
    const s = await portalSession(acct, baseUrl);
    return { url: s.url };
  });
  route('POST', '/api/stripe/webhook', false, async (req) => {
    const raw = (await readBody(req, 512 * 1024)).toString('utf8');
    const ev = verifyWebhook(raw, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
    if (!ev) throw new HttpError(400, 'Bad signature');
    const o = ev.data?.object || {};
    if (ev.type === 'checkout.session.completed' && o.client_reference_id) {
      db.prepare("UPDATE accounts SET plan = 'pro', stripe_customer = COALESCE(?, stripe_customer) WHERE id = ?").run(o.customer || null, Number(o.client_reference_id));
    } else if (ev.type === 'customer.subscription.deleted' && o.customer) {
      db.prepare("UPDATE accounts SET plan = 'free' WHERE stripe_customer = ?").run(o.customer);
    } else if (ev.type === 'customer.subscription.updated' && o.customer) {
      const active = ['active', 'trialing', 'past_due'].includes(o.status);
      db.prepare('UPDATE accounts SET plan = ? WHERE stripe_customer = ?').run(active ? 'pro' : 'free', o.customer);
    }
    return { received: true };
  });

  // pdf.js browser build for in-browser PDF reading (free checker), served from our own origin.
  const PDFJS_DIR = path.resolve(WEB, '..', 'node_modules', 'pdfjs-dist', 'build');
  const PDFJS_FILES = new Set(['pdf.min.mjs', 'pdf.worker.min.mjs']);
  function servePdfjs(res, name) {
    if (!PDFJS_FILES.has(name) || !fs.existsSync(path.join(PDFJS_DIR, name))) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
    fs.createReadStream(path.join(PDFJS_DIR, name)).pipe(res);
  }
  function serveStatic(req, res, pathname) {
    if (pathname.startsWith('/vendor/pdfjs/')) return servePdfjs(res, pathname.slice('/vendor/pdfjs/'.length));
    let p;
    try { p = decodeURIComponent(pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
    if (/^\/u\/[\w-]+$/.test(p)) p = '/upload.html';
    if (p.endsWith('/')) p += 'index.html';
    const file = path.resolve(WEB, '.' + p);
    if (!file.startsWith(WEB + path.sep) || file.startsWith(path.join(WEB, '_src'))) { res.writeHead(403); return res.end('Forbidden'); }
    let target = file;
    if (!fs.existsSync(target) && fs.existsSync(file + '.html')) target = file + '.html';
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      if (fs.existsSync(path.join(file, 'index.html'))) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(WEB, '404.html')));
    }
    const ext = path.extname(target);
    if (ext === '.html') res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' });
    if (['.html', '.xml', '.txt'].includes(ext)) return res.end(fs.readFileSync(target, 'utf8').replaceAll('{{BASE}}', baseUrl));
    fs.createReadStream(target).pipe(res);
  }

  const handler = async function handler(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    const url = new URL(req.url, 'http://x');
    try {
      if (!url.pathname.startsWith('/api/') && url.pathname !== '/healthz') {
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
        return serveStatic(req, res, url.pathname);
      }
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(url.pathname);
        if (!m) continue;
        let acct = null;
        if (r.auth) {
          const sid = cookies(req).sid;
          acct = sid ? q.session.get(sid) : null;
          if (!acct) throw new HttpError(401, 'Please log in.');
          if (r.auth === 'owner' && acct.user_role !== 'owner') throw new HttpError(403, 'Only the account owner can do that.');
          if (acct.is_demo && DEMO_BLOCKED.test(`${req.method} ${url.pathname}`)) throw new HttpError(403, 'Not available in the demo. Create a free account to use this.');
        }
        const out = await r.fn(req, res, acct, m.groups || {});
        if (out !== undefined) { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(out)); }
        return;
      }
      throw new HttpError(404, 'Not found');
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: status === 500 ? 'Something went wrong.' : e.message }));
    }
  };
  handler.runDigests = runDigests; // exposed for tests and ops scripts
  return handler;
}
