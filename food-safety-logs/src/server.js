import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { openDb, formatCode } from './db.js';
import { evaluate, coolingStatus, cleanOverrides, toF, showT } from './rules.js';
import { billingConfig, canLog, createCheckout, createPortal, verifyWebhook, applyEvent } from './billing.js';
import { localDate, startOfLocalDay, addDays } from './time.js';
import * as V from './views.js';
import { termsPage, privacyPage } from './legal.js';
import { tr } from './i18n.js';
import { emailConfig, postmarkSender, runAlerts } from './alerts.js';
import { freeLogsIndex, guidesIndex, logPage, guidePage, sitemap } from './seo.js';
import { page, html } from './html.js';

const here = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(here, '..', 'public');
const MIME = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

function parseCookies(h = '') {
  return Object.fromEntries(h.split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

async function readBody(req, limit = 100_000) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('Body too large'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

function formObj(raw) {
  const out = {};
  for (const [k, v] of new URLSearchParams(raw)) {
    if (k in out) out[k] = [].concat(out[k], v); else out[k] = v;
  }
  return out;
}

export function parseEmails(raw) {
  const list = String(raw || '').split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  const bad = list.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (bad) throw new Error(`Not a valid email: ${bad}`);
  if (list.length > 3) throw new Error('Up to 3 extra alert emails');
  return [...new Set(list)];
}

const cleanInitials = (s) => String(s || '').trim().toUpperCase().replace(/[^A-Z0-9.\- ]/g, '').slice(0, 4);

export function createApp({ dbPath = ':memory:', env = process.env, now = () => Date.now(), fetchImpl } = {}) {
  const db = openDb(dbPath);
  const billing = billingConfig(env);
  const email = emailConfig(env);
  // Without BASE_URL, fall back to the Host header, but only if it looks like a host (it ends up in links).
  const baseUrlFor = (req) => env.BASE_URL || `http://${/^[a-z0-9.-]+(:\d{1,5})?$/i.test(req.headers.host || '') ? req.headers.host : 'localhost'}`;
  const secure = String(env.BASE_URL || '').startsWith('https');

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...headers });
    res.end(body);
  }
  const redirect = (res, to, headers = {}) => send(res, 303, '', { Location: to, ...headers });
  const notFound = (res) => send(res, 404, page({ title: 'Not found', body: '<h1>Not found</h1><p><a href="/">Home</a></p>' }));
  const cookie = (name, value, maxAge) => `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  const flashCookie = (text, kind = 'ok') => cookie('flash', JSON.stringify({ text, kind }), 60);
  function takeFlash(req, res) {
    const c = parseCookies(req.headers.cookie).flash;
    if (!c) return null;
    res.setHeader('Set-Cookie', cookie('flash', '', 0));
    try { return JSON.parse(c); } catch { return null; }
  }
  // Client IP for rate limits. With TRUST_PROXY=1 (only behind a proxy you control), use the last
  // address the proxy appended to X-Forwarded-For; otherwise the socket address.
  const clientIp = (req) => {
    if (env.TRUST_PROXY === '1') {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (xff.length) return xff[xff.length - 1];
    }
    return req.socket.remoteAddress || '';
  };
  // Password guessing guard: 10 failed logins per IP per 15 minutes.
  const loginFails = new Map();
  const tooManyLogins = (ip, t) => { const m = loginFails.get(ip); return !!m && t - m.since < 900_000 && m.n >= 10; };
  const recordLoginFail = (ip, t) => {
    const m = loginFails.get(ip);
    if (!m || t - m.since >= 900_000) loginFails.set(ip, { since: t, n: 1 }); else m.n++;
    if (loginFails.size > 10_000) loginFails.clear();
  };
  // Brute-force guard for kitchen codes: 30 unknown-code hits per IP per 10 minutes.
  const misses = new Map();
  const tooManyMisses = (ip, t) => { const m = misses.get(ip); return !!m && t - m.since < 600_000 && m.n >= 30; };
  const recordMiss = (ip, t) => {
    const m = misses.get(ip);
    if (!m || t - m.since >= 600_000) misses.set(ip, { since: t, n: 1 }); else m.n++;
    if (misses.size > 10_000) misses.clear();
  };
  // Offline sync (header from public/offline.js): JSON in/out, client id for dedupe,
  // and the time the reading was taken (accepted up to 12 h back, never in the future).
  function syncCtx(req, res, f, t) {
    const sync = req.headers['x-templog-sync'] === '1';
    const json = (status, obj, headers = {}) => send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json', ...headers });
    const clientId = /^[\w-]{8,64}$/.test(f.client_id || '') ? f.client_id : null;
    let createdAt = t; let syncedAt = null; let tooOld = null;
    const rec = Number(f.recorded_at);
    if (sync && Number.isFinite(rec) && rec < t - 60_000) {
      if (rec < t - 12 * 3600_000) tooOld = 'Entry is more than 12 hours old; enter it again with a note.';
      else { createdAt = rec; syncedAt = t; }
    }
    return { sync, json, clientId, createdAt, syncedAt, tooOld };
  }
  const dayBounds = (loc, t) => { const d = localDate(t, loc.tz); return [startOfLocalDay(d, loc.tz), startOfLocalDay(addDays(d, 1), loc.tz)]; };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method;
    const cookies = parseCookies(req.headers.cookie);
    const base = baseUrlFor(req);
    const t = now();

    // Static
    if (method === 'GET' && /^\/[\w.-]+\.(css|js|svg|png|ico|webmanifest)$/.test(path)) {
      try {
        const file = path === '/rules.js' ? join(here, 'rules.js') : join(PUBLIC, path.slice(1));
        const body = await readFile(file);
        return send(res, 200, body, { 'Content-Type': MIME[extname(path)], 'Cache-Control': 'public, max-age=300' });
      } catch { return notFound(res); }
    }

    // Public / SEO
    if (method === 'GET') {
      if (path === '/') return send(res, 200, V.landing(base, billing.enabled));
      if (path === '/free-logs') return send(res, 200, freeLogsIndex(base));
      if (path === '/guides') return send(res, 200, guidesIndex(base));
      let m;
      if ((m = /^\/logs\/([\w-]+)$/.exec(path))) { const p = logPage(m[1], base); return p ? send(res, 200, p) : notFound(res); }
      if ((m = /^\/guides\/([\w-]+)$/.exec(path))) { const p = guidePage(m[1], base); return p ? send(res, 200, p) : notFound(res); }
      if (path === '/sitemap.xml') return send(res, 200, sitemap(base), { 'Content-Type': 'application/xml' });
      if (path === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /k/\nDisallow: /app\nSitemap: ${base}/sitemap.xml\n`, { 'Content-Type': 'text/plain' });
      if (path === '/terms') return send(res, 200, termsPage(base));
      if (path === '/privacy') return send(res, 200, privacyPage(base));
      if (path === '/healthz') return send(res, 200, 'ok', { 'Content-Type': 'text/plain' });
      if (path === '/signup' || path === '/login') return send(res, 200, V.authPage(path.slice(1)));
    }

    // Stripe webhook
    if (method === 'POST' && path === '/stripe/webhook') {
      const raw = await readBody(req, 1_000_000);
      if (!verifyWebhook(raw, req.headers['stripe-signature'], billing.webhookSecret, t)) return send(res, 400, 'bad signature', { 'Content-Type': 'text/plain' });
      const result = applyEvent(db, JSON.parse(raw));
      return send(res, 200, JSON.stringify({ received: true, result }), { 'Content-Type': 'application/json' });
    }

    // Auth
    if (method === 'POST' && (path === '/signup' || path === '/login')) {
      const f = formObj(await readBody(req));
      try {
        let userId;
        if (path === '/signup' && f.agree !== '1') throw new Error('Please accept the terms to continue');
        if (path === '/signup') userId = db.createUser(f.email, f.password, f.name, f.tz, t).userId;
        else {
          const ip = clientIp(req);
          if (tooManyLogins(ip, t)) throw new Error('Too many attempts. Try again in 15 minutes.');
          const u = db.login(f.email, f.password);
          if (!u) { recordLoginFail(ip, t); throw new Error('Wrong email or password'); }
          userId = u.id;
        }
        return redirect(res, '/app', { 'Set-Cookie': cookie('sid', db.createSession(userId, t), 90 * 86400) });
      } catch (e) {
        return send(res, 400, V.authPage(path.slice(1), { error: e.message, values: { email: f.email, name: f.name } }));
      }
    }
    if (method === 'POST' && path === '/logout') {
      db.deleteSession(cookies.sid);
      return redirect(res, '/', { 'Set-Cookie': cookie('sid', '', 0) });
    }

    // Owner area
    if (path === '/app' || path.startsWith('/app/')) {
      const user = db.sessionUser(cookies.sid, t);
      if (!user) return redirect(res, '/login');
      const loc = db.locationForUser(user.id);
      if (method === 'GET' && path === '/app') {
        const [a, b] = dayBounds(loc, t);
        const flash = takeFlash(req, res) || (url.searchParams.get('billing') === 'success' ? { text: 'Subscribed. Thanks!' } : null);
        return send(res, 200, V.ownerDash({
          loc, user, base, todayEntries: db.entries(loc.id, a, b), cooling: db.openCooling(loc.id), equipment: db.equipment(loc.id),
          tasks: db.tasks(loc.id), counts: db.counts(loc.id), emailEnabled: email.enabled, billing, canLogNow: canLog(loc, billing, t), flash, now: t,
        }));
      }
      if (method === 'GET' && path === '/app/poster') db.markSeen(loc, 'poster');
      if (method === 'GET' && path === '/app/report') db.markSeen(loc, 'report');
      if (method === 'GET' && path === '/app/poster') return send(res, 200, V.posterPage({ loc, kurl: `${base}/k/${formatCode(loc.kitchen_token)}` }));
      if (method === 'GET' && path === '/app/week') {
        const today = localDate(t, loc.tz);
        let start = url.searchParams.get('start');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '')) start = addDays(today, -6);
        const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
        const a = startOfLocalDay(days[0], loc.tz); const b = startOfLocalDay(addDays(days[6], 1), loc.tz);
        const batches = db.coolingBatches(loc.id, a, b).map((x) => ({ ...x, _status: x.status !== 'in_progress' ? x.status : coolingStatus({ startedAt: x.started_at, ambient: !!x.ambient, readings: x.readings }, t).status }));
        return send(res, 200, V.weekPage({ loc, days, equipment: db.equipment(loc.id), entries: db.entries(loc.id, a, b), batches, prev: addDays(start, -7), next: addDays(start, 7) }));
      }
      if (method === 'GET' && (path === '/app/report' || path === '/app/report.csv')) {
        const today = localDate(t, loc.tz);
        let from = url.searchParams.get('from') || today; let to = url.searchParams.get('to') || from;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return send(res, 400, 'Bad date');
        if (to < from) [from, to] = [to, from];
        const a = startOfLocalDay(from, loc.tz); const b = startOfLocalDay(addDays(to, 1), loc.tz);
        const entries = db.entries(loc.id, a, b);
        const batches = db.coolingBatches(loc.id, a, b).map((x) => ({ ...x, _status: x.status !== 'in_progress' ? x.status : coolingStatus({ startedAt: x.started_at, ambient: !!x.ambient, readings: x.readings }, t).status }));
        if (path.endsWith('.csv')) return send(res, 200, toCsv(entries, batches, loc), { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="food-safety-${from}-to-${to}.csv"` });
        return send(res, 200, V.reportPage({ loc, from, to, entries, batches, generatedAt: t, equipment: db.equipment(loc.id), today }));
      }
      if (method === 'POST') {
        const f = formObj(await readBody(req));
        let m;
        try {
          if (path === '/app/equipment') db.addEquipment(loc.id, f.name, f.kind);
          else if ((m = /^\/app\/equipment\/(\d+)\/archive$/.exec(path))) db.archiveEquipment(loc.id, Number(m[1]));
          else if (path === '/app/tasks') db.addTask(loc.id, f.name);
          else if ((m = /^\/app\/tasks\/(\d+)\/archive$/.exec(path))) db.archiveTask(loc.id, Number(m[1]));
          else if (path === '/app/reset-link') db.updateLocation(loc.id, { kitchen_token: db.newKitchenCode() });
          else if (path === '/app/limits') {
            const limits = f.reset ? {} : cleanOverrides(f);
            db.updateLocation(loc.id, { settings: JSON.stringify({ ...JSON.parse(loc.settings || '{}'), limits }) });
          }
          else if (path === '/app/settings') {
            const fields = {};
            if (f.name && f.name.trim()) fields.name = f.name.trim().slice(0, 80);
            if (f.tz) { try { new Intl.DateTimeFormat('en', { timeZone: f.tz }); fields.tz = f.tz; } catch { throw new Error('Unknown time zone (use e.g. America/Chicago)'); } }
            if (f.units === 'C' || f.units === 'F') fields.settings = JSON.stringify({ ...JSON.parse(loc.settings || '{}'), units: f.units, alerts: f.alerts === '1', alertEmails: parseEmails(f.alert_emails) });
            db.updateLocation(loc.id, fields);
          } else if (path === '/app/billing/checkout') {
            if (!billing.enabled) throw new Error('Billing is not enabled on this server');
            const s = await createCheckout(billing, { location: loc, email: user.email, baseUrl: base }, fetchImpl);
            return redirect(res, s.url);
          } else if (path === '/app/billing/portal') {
            if (!billing.enabled || !loc.stripe_customer) throw new Error('No billing account yet');
            const s = await createPortal(billing, { location: loc, baseUrl: base }, fetchImpl);
            return redirect(res, s.url);
          } else return notFound(res);
          return redirect(res, '/app', { 'Set-Cookie': flashCookie('Saved') });
        } catch (e) {
          return redirect(res, '/app', { 'Set-Cookie': flashCookie(e.message, 'fail') });
        }
      }
      return notFound(res);
    }

    // Kitchen (staff) area: /k/:token/...
    let km;
    if ((km = /^\/k\/([\w-]+)(\/.*)?$/.exec(path))) {
      const ip = clientIp(req);
      if (tooManyMisses(ip, t)) return send(res, 429, 'Too many attempts. Try again in a few minutes.', { 'Content-Type': 'text/plain' });
      let loc = db.locationByToken(km[1]);
      if (!loc) { recordMiss(ip, t); return notFound(res); }
      loc = { ...loc, _lang: cookies.lang === 'es' ? 'es' : 'en' };
      const T = tr(loc);
      const k = formatCode(loc.kitchen_token);
      const sub = km[2] || '/';
      if (method === 'GET' && sub === '/lang') {
        const to = url.searchParams.get('to') === 'es' ? 'es' : 'en';
        const back = url.searchParams.get('back') || '';
        const safe = /^(\/[\w-]+)*$/.test(back) ? back : '';
        return redirect(res, `/k/${k}${safe}`, { 'Set-Cookie': cookie('lang', to, 365 * 86400) });
      }
      const allowed = canLog(loc, billing, t);
      const remember = (initials) => cookie('initials', initials, 180 * 86400);
      if (method === 'GET' && sub === '/') {
        const [a, b] = dayBounds(loc, t);
        return send(res, 200, V.kitchenHome({ loc, k, equipment: db.equipment(loc.id), todayEntries: db.entries(loc.id, a, b), cooling: db.openCooling(loc.id), flash: takeFlash(req, res), locked: !allowed, now: t }));
      }
      if (method === 'GET' && sub === '/today') {
        const [a, b] = dayBounds(loc, t);
        return send(res, 200, V.todayPage({ loc, k, entries: db.entries(loc.id, a, b).reverse() }));
      }
      if (method === 'POST' && !allowed) return send(res, 402, V.lockedPage(k));
      const defaults = { initials: cookies.initials || '' };

      let m;
      if ((m = /^\/log\/(\w+)$/.exec(sub)) && V.LOG_TYPES[m[1]]) {
        const type = m[1];
        const equipment = db.equipment(loc.id);
        if (method === 'GET') return send(res, 200, V.logForm({ loc, k, type, equipment, values: { ...defaults, equipment_id: url.searchParams.get('unit') } }));
        if (method === 'POST') {
          const f = formObj(await readBody(req));
          const values = { ...f, _posted: true };
          // Offline sync (header from public/offline.js): JSON in/out, client id for dedupe,
          // and the time the reading was taken (accepted up to 12 h back, never in the future).
          const { sync, json, clientId, createdAt, syncedAt, tooOld } = syncCtx(req, res, f, t);
          if (clientId && db.entryByClientId(loc.id, clientId)) {
            return sync ? json(200, { ok: true, duplicate: true, redirect: `/k/${k}` }) : redirect(res, `/k/${k}`);
          }
          if (tooOld) return json(422, { error: tooOld });
          try {
            const initials = cleanInitials(f.initials);
            if (!initials) throw new Error('Enter your initials');
            let entryType = type; let eq = null;
            if (type === 'equipment') {
              eq = equipment.find((e) => String(e.id) === String(f.equipment_id));
              if (!eq || eq.kind === 'hot_hold') throw new Error('Choose a cooler or freezer');
              entryType = eq.kind;
            } else if (type !== 'sanitizer' && !String(f.item || '').trim()) throw new Error('Enter the food item');
            const u = V.unitsOf(loc);
            f.temp = toF(f.temp, u); f.waterTemp = toF(f.waterTemp, u);
            const input = { temp: f.temp, category: f.category, roast: f.roast === '1', intact: f.intact === '1', chemical: f.chemical, ppm: f.ppm, waterTemp: f.waterTemp, labelMin: f.labelMin, labelMax: f.labelMax };
            const r = evaluate(entryType, input, db.limits(loc));
            let ca = f.corrective_action === 'other' ? '' : String(f.corrective_action || '').trim();
            const note = String(f.note || '').trim().slice(0, 300);
            if (f.corrective_action === 'other') ca = note ? 'Other' : '';
            if (r.status === 'fail' && !ca) {
              if (sync) return json(422, { error: T('Out of range: record a corrective action before saving.') });
              return send(res, 422, V.logForm({ loc, k, type, equipment, values, error: 'Out of range: record a corrective action before saving.', result: r }));
            }
            db.addEntry(loc.id, {
              type: entryType, equipment_id: eq?.id, item: type === 'equipment' ? null : String(f.item || '').trim().slice(0, 80) || null,
              category: f.category || null, temp: type === 'sanitizer' ? null : Number(f.temp),
              data: type === 'sanitizer' ? { chemical: f.chemical, ppm: Number(f.ppm), waterTemp: f.waterTemp === '' ? null : Number(f.waterTemp) } : type === 'receive' ? { supplier: String(f.supplier || '').trim().slice(0, 60) || undefined, intact: f.intact === '1' } : (f.roast === '1' ? { roast: true } : null),
              status: r.status, limit_text: r.limit, cite: r.cite, message: r.message, corrective_action: ca || null, note: note || null, initials,
              client_id: clientId, synced_at: syncedAt,
            }, createdAt);
            const what = eq ? eq.name : (f.item || V.LOG_TYPES[type].label);
            const reading = type === 'sanitizer' ? `${f.ppm} ppm` : showT(f.temp, u);
            const msg = `${T('Saved')}: ${what} ${reading} ${T(r.status === 'ok' ? '(OK)' : r.status === 'warn' ? '(check)' : '(out of range, action recorded)')}`;
            const cookies2 = [remember(initials), flashCookie(msg, r.status)];
            if (sync) return json(200, { ok: true, status: r.status, message: msg, redirect: `/k/${k}` }, { 'Set-Cookie': cookies2 });
            return redirect(res, `/k/${k}`, { 'Set-Cookie': cookies2 });
          } catch (e) {
            if (sync) return json(400, { error: T(e.message) });
            return send(res, 400, V.logForm({ loc, k, type, equipment, values, error: e.message }));
          }
        }
      }
      if (sub === '/cleaning') {
        const [a, b] = dayBounds(loc, t);
        const doneToday = new Map(db.entries(loc.id, a, b).filter((e) => e.type === 'cleaning').map((e) => [e.item, e]));
        const tasks = db.tasks(loc.id);
        if (method === 'GET') return send(res, 200, V.cleaningForm({ loc, k, tasks, doneToday, values: defaults }));
        const f = formObj(await readBody(req));
        const { sync, json, clientId, createdAt, syncedAt, tooOld } = syncCtx(req, res, f, t);
        if (tooOld) return json(422, { error: tooOld });
        const initials = cleanInitials(f.initials);
        const picked = [].concat(f.task || []).filter((n) => tasks.some((x) => x.name === n));
        if (!initials || !picked.length) {
          const error = !initials ? 'Enter your initials' : 'Check at least one task';
          return sync ? json(400, { error }) : send(res, 400, V.cleaningForm({ loc, k, tasks, doneToday, values: f, error }));
        }
        let saved = 0;
        picked.forEach((n, i) => {
          const cid = clientId ? `${clientId}-${i}` : null;
          if (cid && db.entryByClientId(loc.id, cid)) return;
          db.addEntry(loc.id, { type: 'cleaning', item: n, status: 'ok', initials, client_id: cid, synced_at: syncedAt }, createdAt);
          saved++;
        });
        const cookies2 = [remember(initials), flashCookie(loc._lang === 'es' ? `${picked.length} ${T('cleaning task(s) saved')}` : `Saved ${picked.length} cleaning task(s)`)];
        if (sync) return json(200, { ok: true, duplicate: saved === 0, redirect: `/k/${k}` }, { 'Set-Cookie': cookies2 });
        return redirect(res, `/k/${k}`, { 'Set-Cookie': cookies2 });
      }
      if (sub === '/cooling/new') {
        if (method === 'GET') return send(res, 200, V.coolingNew({ loc, k, values: defaults }));
        const f = formObj(await readBody(req));
        const initials = cleanInitials(f.initials); const temp = Number(toF(f.temp, V.unitsOf(loc))); const item = String(f.item || '').trim().slice(0, 80);
        const err = !item ? 'Enter the food item' : !initials ? 'Enter your initials' : (f.temp === '' || !Number.isFinite(temp) || temp < -60 || temp > 500) ? 'Enter the starting temperature' : null;
        if (err) return send(res, 400, V.coolingNew({ loc, k, values: f, error: err }));
        const id = db.startCooling(loc.id, { item, ambient: f.ambient === '1', startTemp: temp, initials }, t);
        return redirect(res, `/k/${k}/cooling/${id}`, { 'Set-Cookie': remember(initials) });
      }
      if ((m = /^\/cooling\/(\d+)(\/close)?$/.exec(sub))) {
        const b = db.coolingBatch(loc.id, Number(m[1]));
        if (!b) return notFound(res);
        const stOf = (batch) => coolingStatus({ startedAt: batch.started_at, startTemp: batch.start_temp, ambient: !!batch.ambient, readings: batch.readings }, now());
        if (method === 'GET') return send(res, 200, V.coolingView({ loc, k, b, st: stOf(b), values: defaults, now: t }));
        const f = formObj(await readBody(req));
        const { sync, json, clientId, createdAt, syncedAt, tooOld } = syncCtx(req, res, f, t);
        if (clientId && db.readingByClientId(b.id, clientId)) return sync ? json(200, { ok: true, duplicate: true, redirect: `/k/${k}` }) : redirect(res, `/k/${k}/cooling/${b.id}`);
        if (b.status !== 'in_progress') return sync ? json(409, { error: `Cooling batch "${b.item}" was already closed` }) : redirect(res, `/k/${k}/cooling/${b.id}`);
        if (tooOld) return json(422, { error: tooOld });
        const initials = cleanInitials(f.initials);
        if (m[2]) {
          const ca = f.corrective_action === 'other' ? (f.note ? 'Other' : '') : String(f.corrective_action || '');
          if (!ca || !initials) return send(res, 400, V.coolingView({ loc, k, b, st: stOf(b), values: f, error: 'Choose a corrective action and enter initials', now: t }));
          db.closeCooling(b.id, 'fail', ca, String(f.note || '').slice(0, 300), t);
          return redirect(res, `/k/${k}`, { 'Set-Cookie': flashCookie(`Cooling batch closed: ${b.item}`, 'fail') });
        }
        const temp = Number(toF(f.temp, V.unitsOf(loc)));
        if (!initials || f.temp === '' || !Number.isFinite(temp)) {
          return sync ? json(400, { error: 'Enter temperature and initials' }) : send(res, 400, V.coolingView({ loc, k, b, st: stOf(b), values: f, error: 'Enter temperature and initials', now: t }));
        }
        if (createdAt < b.started_at) return json(422, { error: 'Reading is earlier than the batch start' });
        db.addCoolingReading(b.id, temp, initials, createdAt, clientId, syncedAt);
        const nb = db.coolingBatch(loc.id, b.id);
        const st = stOf(nb);
        let to = `/k/${k}/cooling/${b.id}`; let cookies2 = [remember(initials)];
        if (st.status === 'done') {
          db.closeCooling(b.id, 'done', null, null, t);
          to = `/k/${k}`; cookies2 = [remember(initials), flashCookie(`${T('Cooling done')}: ${b.item} ${T('reached 41°F in time')}`)];
        }
        if (sync) return json(200, { ok: true, redirect: to }, { 'Set-Cookie': cookies2 });
        return redirect(res, to, { 'Set-Cookie': cookies2 });
      }
      return notFound(res);
    }
    return notFound(res);
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      console.error(e);
      if (!res.headersSent) send(res, 500, page({ title: 'Error', body: String(html`<h1>Something went wrong</h1><p>${e.message}</p>`) }));
    });
  });
  // Alerts loop: every 5 minutes when email is configured.
  const alertTick = (send) => runAlerts(db, { now: now(), send, baseUrl: email.baseUrl });
  let timer = null;
  if (email.enabled && env.ALERTS_LOOP !== '0') {
    const send = postmarkSender(email, fetchImpl);
    timer = setInterval(() => alertTick(send).catch((e) => console.error(e)), 5 * 60_000);
    timer.unref();
  }
  server.on('close', () => timer && clearInterval(timer));
  return { server, db, alertTick };
}

// Neutralise spreadsheet formulas (=, +, @, or - not followed by a digit) so a food name can't run in Excel.
function csvCell(v) { let s = String(v ?? ''); if (/^[=+@\t\r]|^-(?!\d)/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
export function toCsv(entries, batches, loc) {
  const iso = (ms) => new Date(ms).toISOString();
  const rows = [['timestamp_utc', 'log', 'what', 'reading', 'status', 'limit', 'source', 'corrective_action', 'note', 'initials']];
  for (const e of entries) rows.push([iso(e.created_at), V.TYPE_LABEL[e.type] || e.type, V.entryWhat(e), V.entryValue(e, V.unitsOf(loc)), e.status, e.limit_text, e.cite, e.corrective_action, e.note, e.initials]);
  for (const b of batches) for (const r of b.readings) rows.push([iso(r.at), 'Cooling', b.item, showT(r.temp, V.unitsOf(loc)), b._status || b.status, b.ambient ? '41°F within 4 h' : '70°F within 2 h; 41°F within 6 h', 'FDA Food Code 2022 §3-501.14', b.corrective_action, b.note, r.initials]);
  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8787);
  const { server } = createApp({ dbPath: process.env.DB_PATH || join(here, '..', 'data.sqlite') });
  server.listen(port, () => console.log(`listening on http://localhost:${port}`));
}
