import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { openDb } from './db.js';
import { TALKS, ACTIVITIES, TRADES, getTalk } from './talks.js';
import { recommend } from './select.js';
import { tailor, aiEnabled } from './ai.js';
import { billingEnabled, createCheckout, createPortal, verifyWebhook, planChange } from './stripe.js';
import * as V from './views.js';
import { MONTHS } from './months.js';
import { coverage } from './coverage.js';
import { weeklyEmail } from './email.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FREE_MEETING_LIMIT = 4;
const MAX_SIGNATURE_BYTES = 300_000;
const MAX_PHOTO_BYTES = 3_000_000;
const MAX_PHOTOS_PER_MEETING = 5;
const STATIC_TYPES = { '.jpg': 'image/jpeg', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2).map(([k, v]) => [k, decodeURIComponent(v)]));

async function readBody(req, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const today = () => new Date().toISOString().slice(0, 10);
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

export function createApp({ db = openDb(), env = process.env, fetchImpl = fetch } = {}) {
  const baseUrlOf = (req) => env.BASE_URL || `http://${req.headers.host}`;
  const flagsFor = (company) => {
    const billing = billingEnabled(env);
    const pro = !billing || company.plan === 'pro';
    return { billing, pro, ai: pro && aiEnabled(env), csv: pro, limited: !pro, freeLimit: FREE_MEETING_LIMIT };
  };

  function send(res, status, body, type = 'text/html; charset=utf-8', headers = {}) {
    res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', ...headers });
    res.end(body);
  }
  const redirect = (res, to, headers = {}) => { res.writeHead(303, { location: to, ...headers }); res.end(); };
  const notFound = (res) => send(res, 404, V.simplePage('Not found', 'That page does not exist.'));

  const routes = [];
  const on = (method, pattern, fn) => routes.push({ method, re: new RegExp(`^${pattern}$`), fn });

  // ---------- public pages ----------
  on('GET', '/', (req, res) => send(res, 200, V.landing({ baseUrl: baseUrlOf(req) })));
  on('GET', '/talks/?', (req, res) => send(res, 200, V.libraryIndex('en', { baseUrl: baseUrlOf(req) })));
  on('GET', '/es/charlas/?', (req, res) => send(res, 200, V.libraryIndex('es', { baseUrl: baseUrlOf(req) })));
  on('GET', '/talks/([a-z0-9-]+)', (req, res, [slug]) => {
    const talk = TALKS.find((x) => x.slug === slug);
    return talk ? send(res, 200, V.talkPage(talk, 'en', { baseUrl: baseUrlOf(req) })) : notFound(res);
  });
  on('GET', '/es/charlas/([a-z0-9-]+)', (req, res, [slug]) => {
    const talk = TALKS.find((x) => x.slugEs === slug);
    return talk ? send(res, 200, V.talkPage(talk, 'es', { baseUrl: baseUrlOf(req) })) : notFound(res);
  });
  on('GET', '/talks/for/([a-z]+)', (req, res, [k]) => (TRADES[k] ? send(res, 200, V.tradePage(k, 'en', { baseUrl: baseUrlOf(req) })) : notFound(res)));
  on('GET', '/es/charlas/oficio/([a-z-]+)', (req, res, [slug]) => {
    const k = Object.keys(TRADES).find((x) => TRADES[x].slugEs === slug);
    return k ? send(res, 200, V.tradePage(k, 'es', { baseUrl: baseUrlOf(req) })) : notFound(res);
  });
  on('GET', '/talks/for/([a-z]+)/schedule', (req, res, [k]) => (TRADES[k] ? send(res, 200, V.schedulePage(k, 'en', { baseUrl: baseUrlOf(req), year: V.scheduleYear() })) : notFound(res)));
  on('GET', '/es/charlas/oficio/([a-z-]+)/calendario', (req, res, [slug]) => {
    const k = Object.keys(TRADES).find((x) => TRADES[x].slugEs === slug);
    return k ? send(res, 200, V.schedulePage(k, 'es', { baseUrl: baseUrlOf(req), year: V.scheduleYear() })) : notFound(res);
  });
  on('GET', '/guide/how-to-run-a-toolbox-talk', (req, res) => send(res, 200, V.guidePage('en', { baseUrl: baseUrlOf(req) })));
  on('GET', '/es/guia/como-dar-una-charla-de-seguridad', (req, res) => send(res, 200, V.guidePage('es', { baseUrl: baseUrlOf(req) })));
  on('GET', '/talks/month/([a-z]+)', (req, res, [k]) => {
    const m = MONTHS.find((x) => x.key === k);
    return m ? send(res, 200, V.monthPage(m, 'en', { baseUrl: baseUrlOf(req) })) : notFound(res);
  });
  on('GET', '/es/charlas/mes/([a-z]+)', (req, res, [k]) => {
    const m = MONTHS.find((x) => x.es === k);
    return m ? send(res, 200, V.monthPage(m, 'es', { baseUrl: baseUrlOf(req) })) : notFound(res);
  });
  on('GET', '/talks/([a-z0-9-]+)/print', (req, res, [slug]) => {
    const talk = TALKS.find((x) => x.slug === slug);
    return talk ? send(res, 200, V.printTalk(talk)) : notFound(res);
  });
  on('GET', '/sitemap.xml', (req, res) => send(res, 200, V.sitemapXml(baseUrlOf(req)), 'application/xml'));
  on('GET', '/robots.txt', (req, res) => send(res, 200, `User-agent: *\nDisallow: /app\nDisallow: /s/\nDisallow: /a/\nDisallow: /f/\nDisallow: /u/\nDisallow: /demo\nSitemap: ${baseUrlOf(req)}/sitemap.xml\n`, 'text/plain'));
  // Stable short link for printed material: this month's talks, in the reader's language.
  on('GET', '/go', (req, res) => {
    const m = MONTHS[new Date().getUTCMonth()];
    const es = /^es\b/i.test(req.headers['accept-language'] || '');
    redirect(res, V.monthUrl(m, es ? 'es' : 'en'));
  });
  on('GET', '/flyer', async (req, res) => {
    const shortUrl = `${baseUrlOf(req)}/go`;
    send(res, 200, V.flyerPage({ shortUrl, qrSvg: await QRCode.toString(shortUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) }));
  });
  on('GET', '/terms', (req, res) => send(res, 200, V.legalPage(V.TERMS, { final: env.LEGAL_FINAL === '1' })));
  on('GET', '/privacy', (req, res) => send(res, 200, V.legalPage(V.PRIVACY, { final: env.LEGAL_FINAL === '1' })));
  on('GET', '/healthz', (req, res) => send(res, 200, 'ok', 'text/plain'));

  // ---------- account ----------
  const cookieFor = (req, token) => `ct_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${baseUrlOf(req).startsWith('https') ? '; Secure' : ''}`;
  on('GET', '/start', (req, res) => send(res, 200, V.startPage()));
  on('POST', '/start', async (req, res) => {
    const f = new URLSearchParams(await readBody(req, 10_000));
    const name = clean(f.get('name'), 100);
    if (!name) return send(res, 400, V.startPage({ error: 'Company name is required.' }));
    const trade = TRADES[f.get('trade')] ? f.get('trade') : 'general';
    const c = db.createCompany({ name, email: clean(f.get('email'), 200), trade });
    redirect(res, `/app?trade=${trade}&welcome=1&go=1`, { 'set-cookie': cookieFor(req, c.admin_token) });
  });
  on('GET', '/a/([A-Za-z0-9_-]+)', (req, res, [tok]) => {
    const c = db.companyByToken(tok);
    if (!c) return notFound(res);
    redirect(res, '/app', { 'set-cookie': cookieFor(req, tok) });
  });

  // Owner (admin cookie) sees everything. A foreman (foreman cookie, from a link the owner
  // shares) can run meetings and see only their own; no billing, export or crew management.
  const foremanCookie = (req, tok) => `ct_foreman=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${baseUrlOf(req).startsWith('https') ? '; Secure' : ''}`;
  const authed = (fn, { ownerOnly = false } = {}) => (req, res, params) => {
    const cookies = parseCookies(req.headers.cookie);
    let company = db.companyByToken(cookies.ct_admin);
    req.who = { role: 'owner', foreman: null };
    if (!company) {
      const foreman = db.foremanByToken(cookies.ct_foreman);
      if (foreman) { company = db.companyById(foreman.company_id); req.who = { role: 'foreman', foreman }; }
    }
    if (!company) return redirect(res, '/start');
    if (ownerOnly && req.who.role !== 'owner') return send(res, 403, V.simplePage('Owner only', 'Ask the account owner to do this.'));
    return fn(req, res, params, company);
  };
  const ownerOnly = (fn) => authed(fn, { ownerOnly: true });
  const foremanIdOf = (req) => req.who.foreman?.id ?? null;

  // Demo: a throwaway company with a sample meeting and signatures, no signup. Purged after a day.
  const demoSig = (seed) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="90"><path d="M15 55 ${Array.from({ length: 24 }, (_, i) => `L${15 + i * 11} ${50 + Math.round(Math.sin(i * (0.7 + seed * 0.15) + seed) * (16 - seed * 2))}`).join(' ')}" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/></svg>`).toString('base64');
  on('GET', '/demo', (req, res) => {
    db.purgeDemos(24);
    const c = db.createCompany({ name: 'Demo Roofing (sample)', trade: 'roofing', isDemo: true });
    const f = db.addForeman(c.id, 'Ana');
    const d = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    db.createMeeting({ companyId: c.id, talkSlug: 'ladder-safety', date: d(14), site: '88 Pine Ave', leader: 'Ana', foremanId: f.id });
    db.createMeeting({ companyId: c.id, talkSlug: 'cold-stress', date: d(7), site: '412 Oak St reroof', leader: 'Luis' });
    const m = db.createMeeting({ companyId: c.id, talkSlug: 'roofing-fall-protection', date: d(0), site: '412 Oak St reroof', leader: 'Luis' });
    [['José Pérez', 'es'], ['Mike Daley', 'en'], ['Hugo Martínez', 'es']].forEach(([name, lang], i) => db.addSignature({ meetingId: m.id, name, lang, signature: demoSig(i + 1) }));
    redirect(res, `/app/meetings/${m.id}`, { 'set-cookie': [cookieFor(req, c.admin_token), 'ct_foreman=; Path=/; Max-Age=0'] });
  });

  on('GET', '/u/([A-Za-z0-9_-]+)', (req, res, [tok]) => {
    const ok = db.unsubscribe(tok);
    send(res, ok ? 200 : 404, V.simplePage(ok ? 'Unsubscribed' : 'Link not found', ok ? 'You will not get weekly reminder emails anymore. Your account and records are unchanged.' : 'This unsubscribe link is not valid.'));
  });
  on('GET', '/app/email-preview', ownerOnly((req, res, _p, company) => {
    const meetings = db.meetings(company.id);
    const crews = [{ id: null, name: 'Owner' }, ...db.foremen(company.id)];
    const msg = weeklyEmail({ company, recentSlugs: meetings.map((m) => m.talk_slug), coverage: meetings.length ? coverage(meetings, crews) : null, baseUrl: baseUrlOf(req), mailingAddress: env.MAILING_ADDRESS || '' });
    send(res, 200, msg.html);
  }));
  on('GET', '/f/([A-Za-z0-9_-]+)', (req, res, [tok]) => {
    const f = db.foremanByToken(tok);
    if (!f) return notFound(res);
    // Opening a foreman link on a device switches it to that foreman.
    redirect(res, '/app', { 'set-cookie': [foremanCookie(req, tok), 'ct_admin=; Path=/; Max-Age=0'] });
  });

  on('POST', '/app/foremen', ownerOnly(async (req, res, _p, company) => {
    if (!flagsFor(company).pro) return send(res, 402, V.simplePage('Upgrade for more crews', 'Foreman links are part of the Crew plan.'));
    const name = clean(new URLSearchParams(await readBody(req, 5_000)).get('name'), 60);
    if (name && db.foremen(company.id).length < 50) db.addForeman(company.id, name);
    redirect(res, '/app#crews');
  }));
  on('POST', '/app/foremen/(\\d+)/remove', ownerOnly((req, res, [id], company) => {
    db.removeForeman(company.id, Number(id));
    redirect(res, '/app#crews');
  }));

  on('GET', '/app', authed((req, res, _p, company) => {
    const u = new URL(req.url, 'http://x');
    const flags = flagsFor(company);
    const all = db.meetings(company.id, 1000, foremanIdOf(req));
    const trade = TRADES[u.searchParams.get('trade')] ? u.searchParams.get('trade') : company.trade || 'general';
    const activities = u.searchParams.getAll('a').filter((a) => ACTIVITIES[a]);
    const wantRecs = u.searchParams.has('go') || activities.length > 0;
    const recs = wantRecs ? recommend({ trade, activities, recentSlugs: all.map((m) => m.talk_slug), seasonal: MONTHS[new Date().getUTCMonth()].slugs }) : null;
    const last = all[0];
    const notice = u.searchParams.has('welcome') ? 'Account created. Save your login link below, then pick this week\'s talk and create your first meeting.' : u.searchParams.has('upgraded') ? 'Thanks! Your plan will update as soon as Stripe confirms payment.' : '';
    send(res, 200, V.dashboard({
      company, flags, notice,
      meetings: flags.limited ? all.slice(0, FREE_MEETING_LIMIT) : all,
      recs,
      form: { trade, activities, date: today(), site: last?.site || '', leader: last?.leader || req.who.foreman?.name || '' },
      adminUrl: `${baseUrlOf(req)}/a/${company.admin_token}`,
      who: req.who,
      foremen: req.who.role === 'owner' ? db.foremen(company.id).map((f) => ({ ...f, url: `${baseUrlOf(req)}/f/${f.token}` })) : [],
      coverage: req.who.role === 'owner' && all.length ? coverage(all, [{ id: null, name: 'Owner (you)' }, ...db.foremen(company.id)]) : null,
    }));
  }));

  on('POST', '/app/meetings', authed(async (req, res, _p, company) => {
    const f = new URLSearchParams(await readBody(req, 20_000));
    const talk = TALKS.find((x) => x.slug === f.get('talk'));
    if (!talk) return send(res, 400, V.simplePage('Pick a talk', 'Choose one of the recommended talks.'));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(f.get('date') || '') ? f.get('date') : today();
    const flags = flagsFor(company);
    let tailoring = null;
    if (flags.ai && f.get('tailor')) {
      tailoring = await tailor(talk, {
        trade: f.get('trade'), activities: f.getAll('activities').filter((a) => ACTIVITIES[a]).map((a) => ACTIVITIES[a].en),
        site: clean(f.get('site'), 120), notes: clean(f.get('notes'), 500),
      }, { env, fetchImpl });
    }
    const m = db.createMeeting({ companyId: company.id, talkSlug: talk.slug, date, site: clean(f.get('site'), 120), leader: clean(f.get('leader'), 80), tailoring, foremanId: foremanIdOf(req) });
    redirect(res, `/app/meetings/${m.id}`);
  }));

  const talkOf = (m) => m.talk_snapshot || getTalk(m.talk_slug);

  const ownMeeting = (company, id, req) => {
    const m = db.meeting(Number(id));
    if (!m || m.company_id !== company.id) return null;
    if (req.who.role === 'foreman' && m.foreman_id !== req.who.foreman.id) return null;
    return m;
  };

  on('GET', '/app/meetings/(\\d+)', authed(async (req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return notFound(res);
    const signUrl = `${baseUrlOf(req)}/s/${m.sign_code}`;
    const qrSvg = await QRCode.toString(signUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    send(res, 200, V.meetingPage({ meeting: m, talk: talkOf(m), signatures: db.signatures(m.id), signUrl, qrSvg, photos: db.photoCount(m.id), company }));
  }));

  on('POST', '/app/meetings/(\\d+)/edit', authed(async (req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return notFound(res);
    const f = new URLSearchParams(await readBody(req, 5_000));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(f.get('date') || '') ? f.get('date') : m.meeting_date;
    db.editMeeting(m.id, { date, site: clean(f.get('site'), 120), leader: clean(f.get('leader'), 80) });
    redirect(res, `/app/meetings/${m.id}`);
  }));

  on('GET', '/app/meetings/(\\d+)/print', authed(async (req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return notFound(res);
    const signUrl = `${baseUrlOf(req)}/s/${m.sign_code}`;
    const qrSvg = await QRCode.toString(signUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    send(res, 200, V.printTalk(talkOf(m), { meeting: m, company, tailoring: m.tailoring, qrSvg, signUrl }));
  }));

  on('GET', '/app/meetings/(\\d+)/signers.json', authed((req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return send(res, 404, '{}', 'application/json');
    send(res, 200, JSON.stringify(db.signatures(m.id).map((s) => ({ name: s.name, lang: s.lang, signed_at: s.signed_at }))), 'application/json', { 'cache-control': 'no-store' });
  }));

  on('POST', '/app/meetings/(\\d+)/photos', authed(async (req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return send(res, 404, '{"error":"not_found"}', 'application/json');
    if (db.photoCount(m.id) >= MAX_PHOTOS_PER_MEETING) return send(res, 400, '{"error":"too_many"}', 'application/json');
    let data;
    try { data = JSON.parse(await readBody(req, MAX_PHOTO_BYTES + 5_000)); } catch (e) { return send(res, e.status || 400, '{"error":"bad_request"}', 'application/json'); }
    const img = String(data.image || '');
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img) || img.length > MAX_PHOTO_BYTES) return send(res, 400, '{"error":"image"}', 'application/json');
    db.addPhoto({ meetingId: m.id, data: img });
    send(res, 201, JSON.stringify({ ok: true, count: db.photoCount(m.id) }), 'application/json');
  }));

  on('GET', '/app/meetings/(\\d+)/record', authed((req, res, [id], company) => {
    const m = ownMeeting(company, id, req);
    if (!m) return notFound(res);
    const flags = flagsFor(company);
    if (flags.limited) {
      const visible = db.meetings(company.id, FREE_MEETING_LIMIT, foremanIdOf(req)).map((x) => x.id);
      if (!visible.includes(m.id)) return send(res, 402, V.simplePage('Upgrade to see older records', `The free plan keeps your last ${FREE_MEETING_LIMIT} meetings visible. Upgrade to see your full history.`));
    }
    send(res, 200, V.printTalk(talkOf(m), { meeting: m, company, signatures: db.signatures(m.id), tailoring: m.tailoring, photos: db.photos(m.id) }));
  }));

  on('GET', '/app/export.csv', ownerOnly((req, res, _p, company) => {
    if (!flagsFor(company).csv) return send(res, 402, V.simplePage('Upgrade for CSV export', 'CSV export is part of the Crew plan.'));
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@\t\r])/, "'$1")}"`;
    const rows = db.exportRows(company.id).map((r) => [r.meeting_date, r.site, r.leader, getTalk(r.talk_slug)?.en.title || r.talk_slug, r.name, r.lang, r.signed_at].map(q).join(','));
    send(res, 200, ['date,site,leader,talk,attendee,language,signed_at_utc', ...rows].join('\r\n') + '\r\n', 'text/csv; charset=utf-8', { 'content-disposition': 'attachment; filename="toolbox-talk-records.csv"' });
  }));

  on('POST', '/app/billing/portal', ownerOnly(async (req, res, _p, company) => {
    if (!billingEnabled(env) || !company.stripe_customer) return redirect(res, '/app');
    try { redirect(res, await createPortal(company, baseUrlOf(req), { env, fetchImpl })); }
    catch { send(res, 502, V.simplePage('Billing unavailable', 'We could not reach the billing page. Try again in a minute.')); }
  }));

  on('GET', '/app/account', ownerOnly((req, res, _p, company) => send(res, 200, V.accountPage({ company, flags: flagsFor(company) }))));
  on('POST', '/app/account/delete', ownerOnly(async (req, res, _p, company) => {
    const f = new URLSearchParams(await readBody(req, 5_000));
    const flags = flagsFor(company);
    if (flags.billing && company.plan === 'pro') return send(res, 409, V.accountPage({ company, flags, error: 'Cancel your Crew subscription in Manage billing first, then delete.' }));
    if (clean(f.get('confirm'), 100).toLowerCase() !== company.name.trim().toLowerCase()) return send(res, 400, V.accountPage({ company, flags, error: 'Type the company name exactly to confirm.' }));
    db.deleteCompany(company.id);
    send(res, 200, V.simplePage('Account deleted', 'Your company, meetings, signatures, photos and foreman links have been permanently deleted.'), 'text/html; charset=utf-8', { 'set-cookie': 'ct_admin=; Path=/; Max-Age=0' });
  }));

  on('POST', '/app/billing/checkout', ownerOnly(async (req, res, _p, company) => {
    if (!billingEnabled(env)) return redirect(res, '/app');
    try {
      redirect(res, await createCheckout(company, baseUrlOf(req), { env, fetchImpl }));
    } catch (e) {
      send(res, 502, V.simplePage('Checkout unavailable', 'We could not reach the payment page. Try again in a minute.'));
    }
  }));

  on('POST', '/stripe/webhook', async (req, res) => {
    const raw = await readBody(req, 500_000);
    if (!verifyWebhook(raw, req.headers['stripe-signature'], env.STRIPE_WEBHOOK_SECRET)) return send(res, 400, 'bad signature', 'text/plain');
    const ch = planChange(JSON.parse(raw));
    if (ch?.companyId) db.setPlan(ch.companyId, ch.plan, ch.customer);
    else if (ch?.customer) db.setPlanByCustomer(ch.customer, ch.plan);
    send(res, 200, '{"received":true}', 'application/json');
  });

  // ---------- crew sign-in ----------
  on('GET', '/s/([A-Za-z0-9]+)', (req, res, [c]) => {
    const m = db.meetingByCode(c);
    if (!m) return send(res, 404, V.simplePage('Meeting not found / Reunión no encontrada', 'Check the code with your foreman. / Verifique el código con su mayordomo.'));
    const u = new URL(req.url, 'http://x');
    const qLang = u.searchParams.get('lang');
    const lang = qLang === 'es' || qLang === 'en' ? qLang : /^es\b/i.test(req.headers['accept-language'] || '') ? 'es' : 'en';
    send(res, 200, V.signPage({ meeting: m, talk: talkOf(m), company: db.companyById(m.company_id), lang }));
  });
  on('POST', '/s/([A-Za-z0-9]+)', async (req, res, [c]) => {
    const m = db.meetingByCode(c);
    if (!m) return send(res, 404, '{"error":"not_found"}', 'application/json');
    let data;
    try { data = JSON.parse(await readBody(req, MAX_SIGNATURE_BYTES + 5_000)); } catch (e) { return send(res, e.status || 400, '{"error":"bad_request"}', 'application/json'); }
    const name = clean(data.name, 80);
    const lang = data.lang === 'es' ? 'es' : 'en';
    const sig = String(data.signature || '');
    if (!name) return send(res, 400, '{"error":"name"}', 'application/json');
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length > MAX_SIGNATURE_BYTES) return send(res, 400, '{"error":"signature"}', 'application/json');
    if (db.hasSigned(m.id, name)) return send(res, 200, '{"ok":true,"already":true}', 'application/json');
    db.addSignature({ meetingId: m.id, name, lang, signature: sig });
    send(res, 201, '{"ok":true}', 'application/json');
  });

  // ---------- static ----------
  on('GET', '/static/([a-z0-9.-]+)', async (req, res, [file]) => {
    const ext = file.slice(file.lastIndexOf('.'));
    if (!STATIC_TYPES[ext]) return notFound(res);
    try { send(res, 200, await readFile(join(ROOT, 'public', file)), STATIC_TYPES[ext], { 'cache-control': 'public, max-age=3600' }); } catch { notFound(res); }
  });

  return async function handler(req, res) {
    const path = new URL(req.url, 'http://x').pathname;
    try {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = path.match(r.re);
        if (m) return await r.fn(req, res, m.slice(1));
      }
      notFound(res);
    } catch (e) {
      if (!res.headersSent) send(res, e.status || 500, V.simplePage('Something went wrong', 'Please try again.'));
      if (!e.status) console.error(e);
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  http.createServer(createApp()).listen(port, () => {
    console.log(`CrewTalk on http://localhost:${port}  billing=${billingEnabled() ? 'on' : 'off (free mode)'}  ai=${aiEnabled() ? 'on' : 'off (curated library)'}`);
  });
}
