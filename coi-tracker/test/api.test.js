import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { verifyWebhook } from '../src/stripe.js';

async function start(env = {}) {
  for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_PRICE_ID', 'STRIPE_WEBHOOK_SECRET', 'ANTHROPIC_API_KEY', 'AI_MODEL', 'INBOUND_DOMAIN', 'INBOUND_SECRET', 'POSTMARK_TOKEN', 'DIGEST_FROM']) delete process.env[k];
  Object.assign(process.env, env);
  const db = openDb(':memory:');
  const app = createApp({ db, today: () => '2026-12-11' });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const h = { ...headers }; if (cookie) h.cookie = cookie;
    let b = body;
    if (body && !(body instanceof Buffer) && typeof body !== 'string') { b = JSON.stringify(body); h['content-type'] = 'application/json'; }
    const res = await fetch(base + path, { method, headers: h, body: b });
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, json, headers: res.headers };
  };
  return { server, db, app, call, close: () => server.close() };
}
const pdf = n => fs.readFileSync(new URL('./fixtures/' + n, import.meta.url));

test('full flow in free mode (no Stripe keys)', async () => {
  const { call, close } = await start();
  try {
    assert.equal((await call('GET', '/api/me')).status, 401);
    assert.equal((await call('POST', '/api/signup', { email: 'bad', password: 'x' })).status, 400);
    assert.equal((await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough', company: 'Rivera Builders' })).status, 200);
    assert.equal((await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' })).status, 409);
    const me = (await call('GET', '/api/me')).json;
    assert.equal(me.limits.vendors, null);
    assert.equal(me.requirements.gl_occ, 1000000);

    const v1 = (await call('POST', '/api/vendors', { name: 'Bright Line Electric', email: 'sam@example.com' })).json;
    assert.equal(v1.status, 'missing');
    const up = await call('POST', `/api/vendors/${v1.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf', 'x-filename': 'bright.pdf' });
    assert.equal(up.status, 200);
    assert.equal(up.json.vendor.status, 'ok');
    assert.equal((await call('POST', `/api/vendors/${v1.id}/certs`, Buffer.from('hello'), { 'content-type': 'application/pdf' })).status, 400);

    const v2 = (await call('POST', '/api/vendors', { name: 'Delta Plumbing' })).json;
    const up2 = await call('POST', `/api/vendors/${v2.id}/certs`, pdf('expired.pdf'), { 'content-type': 'application/pdf' });
    assert.equal(up2.json.vendor.status, 'expired');
    // user corrects the dates in review
    const fixed = { ...up2.json.fields, gl_exp: '2027-06-01', auto_exp: '2027-06-01', wc_exp: '2027-06-01' };
    assert.equal((await call('PUT', `/api/certs/${up2.json.certId}`, { fields: fixed })).json.vendor.status, 'ok');

    const v3 = (await call('POST', '/api/vendors', { name: 'Quick Paint' })).json;
    await call('POST', `/api/vendors/${v3.id}/certs/manual`, { fields: { insured: 'Quick Paint', gl_exp: '12/20/2026', gl_occ: '1,000,000', gl_agg: 2000000, gl_addl: true, auto_exp: '2027-06-01', auto_csl: 1e6, wc_exp: '2027-06-01', wc_el: 1e6 } });
    const list = (await call('GET', '/api/vendors')).json;
    assert.deepEqual(list.counts, { ok: 2, expiring: 1, expired: 0, noncompliant: 0, missing: 0 });

    // stricter requirements flip vendors to non-compliant
    await call('PUT', '/api/requirements', { gl_occ: 2000000, gl_agg: 2000000, auto_csl: 0, umb_occ: 0, wc_el: 0, expiring_days: 5, require_addl: true });
    const list2 = (await call('GET', '/api/vendors')).json;
    assert.equal(list2.counts.noncompliant, 3);

    const detail = (await call('GET', `/api/vendors/${v1.id}`)).json;
    assert.equal(detail.history.length, 1);
    assert.equal(detail.history[0].has_pdf, true);
    const pdfRes = await call('GET', `/api/certs/${detail.history[0].id}/pdf`);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');

    const csv = await call('GET', '/api/export.csv');
    assert.match(csv.json, /Bright Line Electric/);
    assert.equal(csv.json.trim().split('\n').length, 4);

    assert.equal((await call('DELETE', `/api/vendors/${v3.id}`)).status, 200);
    assert.equal((await call('GET', `/api/vendors/${v3.id}`)).status, 404);
    await call('POST', '/api/logout');
    assert.equal((await call('GET', '/api/vendors')).status, 401);
    assert.equal((await call('POST', '/api/login', { email: 'gc@example.com', password: 'wrongpass' })).status, 401);
    assert.equal((await call('POST', '/api/login', { email: 'GC@example.com', password: 'longenough' })).status, 200);
  } finally { close(); }
});

test('accounts cannot see each other', async () => {
  const a = await start();
  try {
    await a.call('POST', '/api/signup', { email: 'a@example.com', password: 'longenough' });
    const v = (await a.call('POST', '/api/vendors', { name: 'Secret Sub' })).json;
    const up = (await a.call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' })).json;
    await a.call('POST', '/api/logout');
    await a.call('POST', '/api/signup', { email: 'b@example.com', password: 'longenough' });
    assert.equal((await a.call('GET', `/api/vendors/${v.id}`)).status, 404);
    assert.equal((await a.call('GET', `/api/certs/${up.certId}/pdf`)).status, 404);
    assert.equal((await a.call('PUT', `/api/certs/${up.certId}`, { fields: {} })).status, 404);
    assert.equal((await a.call('GET', '/api/vendors')).json.vendors.length, 0);
  } finally { a.close(); }
});

test('billing mode: free limit, webhook upgrade and downgrade', async () => {
  const secret = 'whsec_test';
  const { call, db, close } = await start({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_x', STRIPE_WEBHOOK_SECRET: secret });
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/vendors', { name: 'V' + i })).status, 200);
    const blocked = await call('POST', '/api/vendors', { name: 'V6' });
    assert.equal(blocked.status, 402);

    const id = db.prepare('SELECT id FROM accounts').get().id;
    const send = async (ev, sig) => {
      const raw = JSON.stringify(ev);
      const t = Math.floor(Date.now() / 1000);
      const s = sig || crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
      return call('POST', '/api/stripe/webhook', raw, { 'stripe-signature': `t=${t},v1=${s}`, 'content-type': 'application/json' });
    };
    assert.equal((await send({ type: 'checkout.session.completed', data: { object: { client_reference_id: String(id), customer: 'cus_1' } } }, 'bad')).status, 400);
    assert.equal((await send({ type: 'checkout.session.completed', data: { object: { client_reference_id: String(id), customer: 'cus_1' } } })).status, 200);
    assert.equal((await call('GET', '/api/me')).json.plan, 'pro');
    assert.equal((await call('POST', '/api/vendors', { name: 'V6' })).status, 200);
    await send({ type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1' } } });
    assert.equal((await call('GET', '/api/me')).json.plan, 'free');
  } finally { close(); }
});

test('webhook signature rejects stale timestamps', () => {
  const raw = '{"a":1}', secret = 's';
  const t = Math.floor(Date.now() / 1000) - 1000;
  const sig = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  assert.equal(verifyWebhook(raw, `t=${t},v1=${sig}`, secret), null);
  assert.deepEqual(verifyWebhook(raw, `t=${t},v1=${sig}`, secret, 300, (t + 10) * 1000), { a: 1 });
});

test('public pages, extract endpoint and static safety', async () => {
  const { call, close } = await start();
  try {
    for (const p of ['/', '/tools/coi-checker', '/tools/coi-request-letter', '/tools/coi-tracking-spreadsheet', '/downloads/coi-tracking-template.csv', '/guides/how-to-read-an-acord-25', '/guides/certificate-holder-vs-additional-insured', '/guides/waiver-of-subrogation', '/guides/coi-expiration-tracking', '/guides/primary-and-non-contributory', '/guides/acord-25-vs-27-vs-28', '/guias/certificado-de-seguro-para-subcontratistas', '/for/property-managers', '/for/landlords', '/privacy', '/terms', '/img/dashboard.jpg', '/app/', '/sitemap.xml', '/robots.txt']) {
      assert.equal((await call('GET', p)).status, 200, p);
    }
    assert.equal((await call('GET', '/img/dashboard.jpg')).headers.get('content-type'), 'image/jpeg');
    assert.equal((await call('GET', '/nope')).status, 404);
    assert.equal((await call('GET', '/_src/index.html')).status, 403);
    const r = await call('POST', '/api/extract', pdf('low-limits.pdf'), { 'content-type': 'application/pdf' });
    assert.equal(r.json.fields.gl_occ, 500000);
    assert.equal((await call('POST', '/api/extract', Buffer.from('not a pdf'), { 'content-type': 'application/pdf' })).status, 400);
  } finally { close(); }
});

test('vendor upload link: no-login upload, isolation, regenerate', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough', company: 'Rivera Builders' });
    const v = (await call('POST', '/api/vendors', { name: 'Quick Paint' })).json;
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    const token = url.split('/u/')[1];
    assert.ok(token.length >= 20);
    assert.equal((await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json.url, url, 'stable unless regenerated');
    const detail = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.equal(detail.uploadUrl, url);
    assert.equal(detail.upload_token, undefined);
    await call('POST', '/api/logout');

    // anonymous vendor
    assert.equal((await call('GET', '/u/' + token)).status, 200);
    const info = (await call('GET', '/api/upload/' + token)).json;
    assert.deepEqual([info.company, info.vendor], ['Rivera Builders', 'Quick Paint']);
    assert.equal(info.requirements.gl_occ, 1000000);
    assert.equal((await call('GET', '/api/upload/not-a-real-token-xxxxxxxx')).status, 404);
    assert.equal((await call('POST', '/api/upload/' + token, Buffer.from('nope'), { 'content-type': 'application/pdf' })).status, 400);
    const up = (await call('POST', '/api/upload/' + token, pdf('low-limits.pdf'), { 'content-type': 'application/pdf', 'x-filename': 'paint.pdf' })).json;
    assert.equal(up.received, true);
    assert.equal(up.status, 'noncompliant');
    assert.ok(up.issues.some(i => /\$500,000/.test(i)));
    const blank = (await call('POST', '/api/upload/' + token, pdf('blank.pdf'), { 'content-type': 'application/pdf' })).json;
    assert.equal(blank.status, 'unreadable');

    // owner sees it as an unreviewed vendor upload
    await call('POST', '/api/login', { email: 'gc@example.com', password: 'longenough' });
    const d2 = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.equal(d2.history.length, 2);
    assert.equal(d2.history[0].source, 'vendor');
    assert.equal(d2.cert, null, 'vendor uploads do not count until reviewed');
    assert.equal(d2.status, 'missing');
    assert.equal(d2.pending.source, 'vendor');
    // owner reviews the pending upload -> it now counts
    const rev = (await call('PUT', `/api/certs/${d2.pending.id}`, { fields: d2.pending.fields })).json.vendor;
    assert.equal(rev.status, 'noncompliant');
    assert.equal(rev.pending, null);
    const fresh = (await call('POST', `/api/vendors/${v.id}/upload-link`, { regenerate: true })).json.url;
    assert.notEqual(fresh, url);
    assert.equal((await call('GET', '/api/upload/' + token)).status, 404, 'old link dead');
  } finally { close(); }
});

test('CSV import: template, round trip from export, dedupe, free limit', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const tpl = fs.readFileSync(new URL('../web/downloads/coi-tracking-template.csv', import.meta.url), 'utf8');
    const r = (await call('POST', '/api/vendors/import', tpl, { 'content-type': 'text/csv' })).json;
    assert.deepEqual([r.added, r.certs, r.skipped], [2, 2, 0]);
    const list = (await call('GET', '/api/vendors')).json.vendors;
    const elec = list.find(v => v.name === 'Example Electric LLC');
    assert.equal(elec.email, 'sam@example.com');
    assert.equal(elec.cert.fields.gl_exp, '2027-03-01');
    assert.equal(elec.cert.fields.gl_addl, true);
    assert.equal(elec.cert.method, 'import');
    assert.equal(elec.status, 'ok');
    const plumb = list.find(v => v.name === 'Example Plumbing Inc');
    assert.equal(plumb.status, 'noncompliant'); // no ADDL INSD
    // re-import skips duplicates
    assert.equal((await call('POST', '/api/vendors/import', tpl, { 'content-type': 'text/csv' })).json.skipped, 2);
    // export -> import into a fresh account round-trips
    const csv = (await call('GET', '/api/export.csv')).json;
    await call('POST', '/api/logout');
    await call('POST', '/api/signup', { email: 'b@example.com', password: 'longenough' });
    const r2 = (await call('POST', '/api/vendors/import', csv, { 'content-type': 'text/csv' })).json;
    assert.equal(r2.added, 2);
    assert.match(csv, /,Language,/);
    const again = (await call('GET', '/api/vendors')).json.vendors.find(v => v.name === 'Example Electric LLC');
    assert.equal(again.cert.fields.gl_occ, 1000000);
    assert.equal(again.cert.fields.wc_exp, '2027-03-01');
    // bad input
    assert.match((await call('POST', '/api/vendors/import', 'foo,bar\n1,2', { 'content-type': 'text/csv' })).json.errors[0], /vendor name column/);
  } finally { close(); }
  const b = await start({ STRIPE_SECRET_KEY: 'sk', STRIPE_PRICE_ID: 'p' });
  try {
    await b.call('POST', '/api/signup', { email: 'c@example.com', password: 'longenough' });
    const rows = ['Vendor,Email', ...Array.from({ length: 7 }, (_, i) => `Sub ${i},s${i}@example.com`)].join('\n');
    const r = (await b.call('POST', '/api/vendors/import', rows, { 'content-type': 'text/csv' })).json;
    assert.deepEqual([r.added, r.overLimit], [5, 2]);
  } finally { b.close(); }
});

test('chase list: non-compliant vendors with upload links, requested date', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const good = (await call('POST', '/api/vendors', { name: 'Good Co' })).json;
    await call('POST', `/api/vendors/${good.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    const exp = (await call('POST', '/api/vendors', { name: 'Old Co' })).json;
    await call('POST', `/api/vendors/${exp.id}/certs`, pdf('expired.pdf'), { 'content-type': 'application/pdf' });
    await call('POST', '/api/vendors', { name: 'Nothing Yet' });
    const c = (await call('GET', '/api/chase')).json.vendors;
    assert.deepEqual(c.map(v => [v.name, v.status]), [['Old Co', 'expired'], ['Nothing Yet', 'missing']]);
    assert.ok(c.every(v => /\/u\/[\w-]{20,}$/.test(v.uploadUrl)));
    assert.equal((await call('GET', '/api/chase')).json.vendors[0].uploadUrl, c[0].uploadUrl, 'links are stable');
    assert.equal((await call('POST', `/api/vendors/${exp.id}/requested`)).json.last_requested, '2026-12-11');
    assert.equal((await call('GET', `/api/vendors/${exp.id}`)).json.last_requested, '2026-12-11');
  } finally { close(); }
});

test('projects: per-project requirements change a vendor status', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const other = await start();
    const v = (await call('POST', '/api/vendors', { name: 'Quick Paint' })).json;
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    assert.equal((await call('GET', `/api/vendors/${v.id}`)).json.status, 'ok');
    const proj = (await call('POST', '/api/projects', { name: 'Hospital', requirements: { gl_occ: 2000000, gl_agg: 4000000, umb_occ: 10000000, require_addl: true } })).json;
    assert.equal(proj.requirements.umb_occ, 10000000);
    assert.equal((await call('POST', '/api/projects', { name: '' })).status, 400);
    const upd = (await call('PUT', `/api/vendors/${v.id}`, { name: 'Quick Paint', project_id: proj.id })).json;
    assert.equal(upd.project, 'Hospital');
    assert.equal(upd.status, 'noncompliant');
    assert.ok(upd.issues.some(i => /Umbrella.*\$5,000,000; you require \$10,000,000/.test(i.msg)));
    assert.equal(upd.requirements.gl_occ, 2000000);
    // upload page shows project requirements
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    assert.equal((await call('GET', '/api/upload/' + url.split('/u/')[1])).json.requirements.umb_occ, 10000000);
    // unknown project rejected
    assert.equal((await call('PUT', `/api/vendors/${v.id}`, { name: 'Quick Paint', project_id: 999 })).status, 400);
    // delete project -> back to default
    await call('DELETE', `/api/projects/${proj.id}`);
    const after = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.equal(after.project_id, null);
    assert.equal(after.status, 'ok');
    other.close();
  } finally { close(); }
});

test('endorsement documents: attach, note changes, isolation, delete', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const v = (await call('POST', '/api/vendors', { name: 'Bright Line' })).json;
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    assert.ok((await call('GET', `/api/vendors/${v.id}`)).json.issues.some(i => /ask for the additional insured endorsement/.test(i.msg)));
    assert.equal((await call('POST', `/api/vendors/${v.id}/docs?kind=bogus`, pdf('good.pdf'), { 'content-type': 'application/pdf' })).status, 400);
    const d = (await call('POST', `/api/vendors/${v.id}/docs?kind=ai`, pdf('good.pdf'), { 'content-type': 'application/pdf', 'x-filename': 'ai-endorsement.pdf' })).json;
    assert.ok(d.vendor.issues.some(i => /Additional insured endorsement on file/.test(i.msg)));
    const detail = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.deepEqual(detail.docs.map(x => [x.kind, x.filename]), [['ai', 'ai-endorsement.pdf']]);
    assert.equal((await call('GET', `/api/docs/${d.id}/pdf`)).headers.get('content-type'), 'application/pdf');
    await call('POST', '/api/logout');
    await call('POST', '/api/signup', { email: 'b@example.com', password: 'longenough' });
    assert.equal((await call('GET', `/api/docs/${d.id}/pdf`)).status, 404);
    assert.equal((await call('DELETE', `/api/docs/${d.id}`)).status, 404);
    await call('POST', '/api/login', { email: 'gc@example.com', password: 'longenough' });
    assert.equal((await call('DELETE', `/api/docs/${d.id}`)).status, 200);
    assert.equal((await call('GET', `/api/vendors/${v.id}`)).json.docs.length, 0);
  } finally { close(); }
});

test('HTML pages send a CSP header', async () => {
  const { call, close } = await start();
  try {
    const r = await call('GET', '/tools/coi-checker');
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  } finally { close(); }
});

test('account: change password signs out other sessions; delete removes everything', async () => {
  const a = await start();
  const b = await start();
  try {
    await a.call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    // second session for the same account in the same db
    const login2 = await fetch(a.server.address ? `http://127.0.0.1:${a.server.address().port}/api/login` : '', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gc@example.com', password: 'longenough' }) });
    const sid2 = login2.headers.get('set-cookie').split(';')[0];
    assert.equal((await a.call('PUT', '/api/account/password', { current: 'nope', next: 'newpassword' })).status, 403);
    assert.equal((await a.call('PUT', '/api/account/password', { current: 'longenough', next: 'short' })).status, 400);
    assert.equal((await a.call('PUT', '/api/account/password', { current: 'longenough', next: 'newpassword' })).status, 200);
    assert.equal((await a.call('GET', '/api/me')).status, 200, 'current session kept');
    const other = await fetch(`http://127.0.0.1:${a.server.address().port}/api/me`, { headers: { cookie: sid2 } });
    assert.equal(other.status, 401, 'other session revoked');

    const v = (await a.call('POST', '/api/vendors', { name: 'Gone Co' })).json;
    await a.call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    await a.call('POST', `/api/vendors/${v.id}/docs?kind=ai`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    await a.call('POST', '/api/projects', { name: 'P' });
    const { url } = (await a.call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    assert.equal((await a.call('POST', '/api/account/delete', { password: 'longenough' })).status, 403);
    assert.equal((await a.call('POST', '/api/account/delete', { password: 'newpassword' })).status, 200);
    for (const t of ['accounts', 'vendors', 'certs', 'docs', 'projects', 'sessions']) assert.equal(a.db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n, 0, t);
    assert.equal((await a.call('GET', '/api/upload/' + url.split('/u/')[1])).status, 404);
    assert.equal((await a.call('POST', '/api/login', { email: 'gc@example.com', password: 'newpassword' })).status, 401);
  } finally { a.close(); b.close(); }
});

test('account delete cancels Stripe subscriptions first, refuses if that fails', async () => {
  const { call, db, close } = await start({ STRIPE_SECRET_KEY: 'sk', STRIPE_PRICE_ID: 'p' });
  const realFetch = globalThis.fetch;
  const stripeCalls = [];
  let fail = true;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://api.stripe.com/')) return realFetch(url, init);
    stripeCalls.push(`${init.method} ${String(url).replace('https://api.stripe.com/v1/', '')}`);
    if (fail) return new Response(JSON.stringify({ error: { message: 'boom' } }), { status: 500 });
    if (init.method === 'GET') return new Response(JSON.stringify({ data: [{ id: 'sub_1', status: 'active' }, { id: 'sub_old', status: 'canceled' }] }));
    return new Response(JSON.stringify({ id: 'sub_1', status: 'canceled' }));
  };
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    db.prepare("UPDATE accounts SET plan = 'pro', stripe_customer = 'cus_1'").run();
    assert.equal((await call('POST', '/api/account/delete', { password: 'longenough' })).status, 409);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM accounts').get().n, 1);
    fail = false; stripeCalls.length = 0;
    assert.equal((await call('POST', '/api/account/delete', { password: 'longenough' })).status, 200);
    assert.deepEqual(stripeCalls, ['GET subscriptions?customer=cus_1&status=all&limit=100', 'DELETE subscriptions/sub_1']);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM accounts').get().n, 0);
  } finally { globalThis.fetch = realFetch; close(); }
});

test('sample data: loads once, excluded from free limit, removable', async () => {
  const { call, close } = await start({ STRIPE_SECRET_KEY: 'sk', STRIPE_PRICE_ID: 'p' });
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    assert.equal((await call('POST', '/api/sample')).json.added, 6);
    assert.equal((await call('POST', '/api/sample')).json.added, 0);
    const d = (await call('GET', '/api/vendors')).json;
    assert.deepEqual(d.counts, { ok: 2, expiring: 1, expired: 1, noncompliant: 1, missing: 1 });
    for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/vendors', { name: 'Real ' + i })).status, 200);
    assert.equal((await call('POST', '/api/vendors', { name: 'Real 6' })).status, 402);
    assert.equal((await call('DELETE', '/api/sample')).json.removed, 6);
    assert.equal((await call('GET', '/api/vendors')).json.vendors.length, 5);
  } finally { close(); }
});

test('login brute force is rate limited; old sessions expire', async () => {
  const { call, db, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    await call('POST', '/api/logout');
    for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/api/login', { email: 'gc@example.com', password: 'wrong-' + i })).status, 401);
    assert.equal((await call('POST', '/api/login', { email: 'gc@example.com', password: 'longenough' })).status, 429, 'locked even with right password');
    assert.equal((await call('POST', '/api/login', { email: 'other@example.com', password: 'x' })).status, 401, 'other emails unaffected');

    const fresh = await start();
    await fresh.call('POST', '/api/signup', { email: 'a@example.com', password: 'longenough' });
    assert.equal((await fresh.call('GET', '/api/me')).status, 200);
    fresh.db.prepare("UPDATE sessions SET created = datetime('now', '-61 days')").run();
    assert.equal((await fresh.call('GET', '/api/me')).status, 401);
    fresh.close();
  } finally { close(); }
});

test('team: owner invites member by link; member roles enforced; removal kills sessions', async () => {
  const { call, server, db, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  const as = cookie => async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  try {
    await call('POST', '/api/signup', { email: 'owner@example.com', password: 'longenough', company: 'Rivera Builders' });
    const inv = (await call('POST', '/api/team/invites', { email: 'Office@Example.com' })).json;
    assert.match(inv.url, /\/app\/\?invite=[\w-]+$/);
    assert.equal((await call('POST', '/api/team/invites', { email: 'owner@example.com' })).status, 409);
    const token = inv.url.split('invite=')[1];
    assert.deepEqual((await fetch(`${base}/api/invites/${token}`).then(r => r.json())), { email: 'office@example.com', company: 'Rivera Builders' });
    const short = await fetch(`${base}/api/invites/${token}/accept`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'x' }) });
    assert.equal(short.status, 400);
    const acc = await fetch(`${base}/api/invites/${token}/accept`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'memberpass' }) });
    assert.equal(acc.status, 200);
    const member = as(acc.headers.get('set-cookie').split(';')[0]);
    assert.equal((await fetch(`${base}/api/invites/${token}`)).status, 404, 'invite single-use');

    const me = (await member('GET', '/api/me')).json;
    assert.deepEqual([me.email, me.role, me.company], ['office@example.com', 'member', 'Rivera Builders']);
    // member can work vendors; uploads are attributed
    const v = (await member('POST', '/api/vendors', { name: 'Shared Sub' })).json;
    const up = await fetch(`${base}/api/vendors/${v.id}/certs`, { method: 'POST', headers: { cookie: (await acc.headers.get('set-cookie')).split(';')[0], 'content-type': 'application/pdf' }, body: pdf('good.pdf') });
    assert.equal(up.status, 200);
    const hist = (await call('GET', `/api/vendors/${v.id}`)).json.history;
    assert.equal(hist[0].by_email, 'office@example.com');
    // owner-only routes
    for (const [m, p, b] of [['PUT', '/api/requirements', {}], ['POST', '/api/projects', { name: 'X' }], ['POST', '/api/team/invites', { email: 'z@example.com' }], ['POST', '/api/account/delete', { password: 'memberpass' }], ['PUT', '/api/me', { company: 'Hacked' }], ['POST', '/api/billing/checkout']]) {
      assert.equal((await member(m, p, b)).status, 403, `${m} ${p}`);
    }
    // member login works and lockout is per email
    assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'office@example.com', password: 'memberpass' }) })).status, 200);
    // team list
    const team = (await call('GET', '/api/team')).json;
    assert.deepEqual(team.users.map(u => [u.email, u.role]), [['owner@example.com', 'owner'], ['office@example.com', 'member']]);
    const memberId = team.users[1].id;
    assert.equal((await call('DELETE', `/api/team/users/${team.users[0].id}`)).status, 400, 'owner not removable');
    assert.equal((await call('DELETE', `/api/team/users/${memberId}`)).status, 200);
    assert.equal((await member('GET', '/api/me')).status, 401, 'removed member signed out');
    assert.equal(db.prepare('SELECT COUNT(*) n FROM certs WHERE by_user IS NULL').get().n, 1, 'history kept, attribution cleared');
  } finally { close(); }
});

test('team: free plan cannot invite; Pro allows 3 users total', async () => {
  const { call, db, close } = await start({ STRIPE_SECRET_KEY: 'sk', STRIPE_PRICE_ID: 'p' });
  try {
    await call('POST', '/api/signup', { email: 'owner@example.com', password: 'longenough' });
    assert.equal((await call('POST', '/api/team/invites', { email: 'a@example.com' })).status, 402);
    db.prepare("UPDATE accounts SET plan = 'pro'").run();
    assert.equal((await call('POST', '/api/team/invites', { email: 'a@example.com' })).status, 200);
    assert.equal((await call('POST', '/api/team/invites', { email: 'b@example.com' })).status, 200);
    assert.equal((await call('POST', '/api/team/invites', { email: 'c@example.com' })).status, 402);
    assert.equal((await call('POST', '/api/team/invites', { email: 'a@example.com' })).status, 200, 're-inviting replaces the old link');
  } finally { close(); }
});

test('migration: legacy single-user accounts and sessions keep working', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const os = await import('node:os');
  const path = await import('node:path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'coi-')), 'legacy.db');
  const legacy = new DatabaseSync(file);
  legacy.exec(`CREATE TABLE accounts (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', plan TEXT NOT NULL DEFAULT 'free', stripe_customer TEXT, requirements TEXT, created TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE sessions (token TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, created TEXT NOT NULL DEFAULT (datetime('now')));`);
  const salt = 'abcd';
  const h = salt + ':' + crypto.scryptSync('longenough', salt, 32).toString('hex');
  legacy.prepare('INSERT INTO accounts (email, pw_hash, company) VALUES (?, ?, ?)').run('old@example.com', h, 'Old Co');
  legacy.prepare('INSERT INTO sessions (token, account_id) VALUES (?, 1)').run('legacysid');
  legacy.close();
  const db = openDb(file);
  const server = http.createServer(createApp({ db }));
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const me = await (await fetch(base + '/api/me', { headers: { cookie: 'sid=legacysid' } })).json();
    assert.deepEqual([me.email, me.role, me.company], ['old@example.com', 'owner', 'Old Co']);
    assert.equal((await fetch(base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'old@example.com', password: 'longenough' }) })).status, 200);
    openDb(file); // idempotent
    assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n, 1);
  } finally { server.close(); }
});

test('activity log and owner transfer', async () => {
  const { call, server, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/signup', { email: 'owner@example.com', password: 'longenough', company: 'Rivera' });
    const v = (await call('POST', '/api/vendors', { name: 'Logged Sub' })).json;
    const up = (await call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf', 'x-filename': 'a.pdf' })).json;
    await call('PUT', `/api/certs/${up.certId}`, { fields: up.fields });
    await call('POST', `/api/vendors/${v.id}/requested`); await call('POST', `/api/vendors/${v.id}/requested`);
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    await fetch(base + '/api/upload/' + url.split('/u/')[1], { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf('low-limits.pdf') });
    const d = (await call('POST', `/api/vendors/${v.id}/docs?kind=ai`, pdf('good.pdf'), { 'content-type': 'application/pdf' })).json;
    await call('DELETE', `/api/docs/${d.id}`);
    const act = (await call('GET', `/api/vendors/${v.id}`)).json.activity;
    assert.deepEqual(act.map(a => a.kind).reverse(), ['created', 'cert_upload', 'reviewed', 'requested', 'link', 'vendor_upload', 'doc_added', 'doc_removed']);
    assert.equal(act.find(a => a.kind === 'vendor_upload').by_email, null);
    assert.equal(act.find(a => a.kind === 'created').by_email, 'owner@example.com');

    // owner transfer
    const inv = (await call('POST', '/api/team/invites', { email: 'pm@example.com' })).json;
    const acc = await fetch(`${base}/api/invites/${inv.url.split('invite=')[1]}/accept`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'pmpassword' }) });
    const pmCookie = acc.headers.get('set-cookie').split(';')[0];
    const team = (await call('GET', '/api/team')).json;
    const pm = team.users.find(u => u.email === 'pm@example.com');
    assert.equal((await call('POST', '/api/team/transfer', { user_id: pm.id, password: 'nope' })).status, 403);
    assert.equal((await call('POST', '/api/team/transfer', { user_id: pm.id, password: 'longenough' })).json.owner, 'pm@example.com');
    assert.equal((await call('GET', '/api/me')).json.role, 'member');
    assert.equal((await call('PUT', '/api/requirements', {})).status, 403);
    const pmMe = await (await fetch(base + '/api/me', { headers: { cookie: pmCookie } })).json();
    assert.equal(pmMe.role, 'owner');
  } finally { close(); }
});

test('vendor can upload endorsements via link; chase list nudges repeat requests', async () => {
  const { call, db, server, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const v = (await call('POST', '/api/vendors', { name: 'Slow Sub' })).json;
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('expired.pdf'), { 'content-type': 'application/pdf' });
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    const t = url.split('/u/')[1];
    assert.equal((await fetch(`${base}/api/upload/${t}/docs?kind=nope`, { method: 'POST', body: pdf('good.pdf') })).status, 400);
    assert.equal((await fetch(`${base}/api/upload/${t}/docs?kind=ai`, { method: 'POST', headers: { 'x-filename': 'ai.pdf' }, body: pdf('good.pdf') })).status, 200);
    const d = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.deepEqual(d.docs.map(x => [x.kind, x.filename, x.by_email]), [['ai', 'ai.pdf', null]]);
    assert.ok(d.activity.some(a => /uploaded by the vendor/.test(a.detail)));
    // two requests on different days after the cert -> nudge data
    const cert = db.prepare('SELECT uploaded FROM certs WHERE vendor_id = ?').get(v.id).uploaded;
    db.prepare("INSERT INTO activity (account_id, vendor_id, kind, at) VALUES (1, ?, 'requested', datetime(?, '+1 day')), (1, ?, 'requested', datetime(?, '+8 days'))").run(v.id, cert, v.id, cert);
    const c = (await call('GET', '/api/chase')).json.vendors[0];
    assert.equal(c.asks, 2);
    assert.equal(c.producer, 'Harbor Risk Partners');
  } finally { close(); }
});

test('retention: superseded PDFs older than the setting are dropped, current kept', async () => {
  const { call, db, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const v = (await call('POST', '/api/vendors', { name: 'Old Docs' })).json;
    for (const f of ['expired.pdf', 'low-limits.pdf', 'good.pdf']) await call('POST', `/api/vendors/${v.id}/certs`, pdf(f), { 'content-type': 'application/pdf' });
    db.prepare("UPDATE certs SET uploaded = datetime('now', '-4 years') WHERE id IN (SELECT id FROM certs ORDER BY id LIMIT 1)").run();
    db.prepare("UPDATE certs SET uploaded = datetime('now', '-1 years') WHERE id = (SELECT id FROM certs ORDER BY id LIMIT 1 OFFSET 1)").run();
    db.prepare("UPDATE certs SET uploaded = datetime('now', '-5 years') WHERE id = (SELECT MAX(id) FROM certs)").run(); // current one, old but kept
    assert.equal((await call('PUT', '/api/account/retention', { years: 0 })).status, 400);
    const r = (await call('PUT', '/api/account/retention', { years: 3 })).json;
    assert.deepEqual(r, { years: 3, removed: 1 });
    const hist = (await call('GET', `/api/vendors/${v.id}`)).json.history;
    assert.deepEqual(hist.map(h => h.has_pdf), [true, true, false]);
    assert.equal(hist[2].fields.gl_exp, '2026-01-01', 'fields kept');
    assert.equal((await call('GET', '/api/me')).json.retentionYears, 3);
    assert.deepEqual((await call('PUT', '/api/account/retention', { years: null })).json, { years: null, removed: 0 });
  } finally { close(); }
});

test('bulk actions and vendor merge', async () => {
  const { call, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const a = (await call('POST', '/api/vendors', { name: 'Acme Electric' })).json;
    const b = (await call('POST', '/api/vendors', { name: 'ACME Electric LLC', email: 'acme@example.com', trade: 'Electrical' })).json;
    const c = (await call('POST', '/api/vendors', { name: 'Other' })).json;
    await call('POST', `/api/vendors/${b.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    const proj = (await call('POST', '/api/projects', { name: 'Tower', requirements: { umb_occ: 10000000 } })).json;
    assert.equal((await call('POST', '/api/vendors/bulk', { ids: [a.id, c.id, 99999], action: 'project', project_id: proj.id })).json.changed, 2);
    assert.equal((await call('GET', `/api/vendors/${c.id}`)).json.project, 'Tower');
    assert.equal((await call('POST', '/api/vendors/bulk', { ids: [a.id], action: 'nuke' })).status, 400);
    // merge b into a: certificate, contact and trade move over
    const m = (await call('POST', `/api/vendors/${a.id}/merge`, { from_id: b.id })).json;
    assert.equal(m.email, 'acme@example.com');
    assert.equal(m.trade, 'Electrical');
    assert.equal(m.cert.fields.insured, 'Bright Line Electric LLC');
    assert.equal(m.project, 'Tower');
    assert.equal((await call('GET', `/api/vendors/${b.id}`)).status, 404);
    const act = (await call('GET', `/api/vendors/${a.id}`)).json.activity;
    assert.ok(act.some(x => x.kind === 'merged' && x.detail === 'ACME Electric LLC'));
    assert.ok(act.some(x => x.kind === 'cert_upload'), 'history moved');
    assert.equal((await call('POST', `/api/vendors/${a.id}/merge`, { from_id: a.id })).status, 400);
    // bulk delete
    assert.equal((await call('POST', '/api/vendors/bulk', { ids: [a.id, c.id], action: 'delete' })).json.changed, 2);
    assert.equal((await call('GET', '/api/vendors')).json.vendors.length, 0);
  } finally { close(); }
});

test('robustness: malformed cookies and URLs do not break requests', async () => {
  const { call, server, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const sid = (await call('GET', '/api/me')).status === 200;
    assert.ok(sid);
    // a third-party cookie with a bad percent-encoding must not cause a 500
    const r = await fetch(base + '/api/config', { headers: { cookie: 'tracker=%E0%A4%A; other=1' } });
    assert.equal(r.status, 200);
    const me = await fetch(base + '/api/me', { headers: { cookie: 'tracker=%E0%A4%A' } });
    assert.equal(me.status, 401);
    assert.equal((await fetch(base + '/%E0%A4%A')).status, 400);
    assert.equal((await fetch(base + '/..%2f..%2fpackage.json')).status, 403);
  } finally { close(); }
});

test('pdf.js browser build is served from our origin, nothing else from node_modules', async () => {
  const { call, close } = await start();
  try {
    const r = await call('GET', '/vendor/pdfjs/pdf.min.mjs');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /javascript/);
    assert.equal((await call('GET', '/vendor/pdfjs/pdf.worker.min.mjs')).status, 200);
    assert.equal((await call('GET', '/vendor/pdfjs/../package.json')).status, 404);
    assert.equal((await call('GET', '/vendor/pdfjs/pdf.mjs.map')).status, 404);
    assert.equal((await call('POST', '/api/ping/checker-local')).status, 200);
  } finally { close(); }
});

test('vendor language: saved, used by upload page info and upload results', async () => {
  const { call, server, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough', company: 'Rivera Builders' });
    const v = (await call('POST', '/api/vendors', { name: 'Pintura Rápida', lang: 'es' })).json;
    assert.equal(v.lang, 'es');
    assert.equal((await call('PUT', `/api/vendors/${v.id}`, { name: 'Pintura Rápida', lang: 'xx' })).json.lang, 'en', 'unknown language falls back to English');
    await call('PUT', `/api/vendors/${v.id}`, { name: 'Pintura Rápida', lang: 'es' });
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    const tok = url.split('/u/')[1];
    assert.equal((await (await fetch(`${base}/api/upload/${tok}`)).json()).lang, 'es');
    const es = await (await fetch(`${base}/api/upload/${tok}?lang=es`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf('low-limits.pdf') })).json();
    assert.ok(es.issues.some(i => /se requiere/.test(i)));
    const en = await (await fetch(`${base}/api/upload/${tok}`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf('low-limits.pdf') })).json();
    assert.ok(en.issues.some(i => /you require/.test(i)));
    // CSV round trip keeps the language
    const csv = (await call('GET', '/api/export.csv')).json;
    assert.match(csv, /Pintura Rápida,,,,Spanish,/);
    await call('POST', '/api/logout');
    await call('POST', '/api/signup', { email: 'other@example.com', password: 'longenough' });
    await call('POST', '/api/vendors/import', csv, { 'content-type': 'text/csv' });
    assert.equal((await call('GET', '/api/vendors')).json.vendors[0].lang, 'es');
  } finally { close(); }
});

test('demo: no-signup account with samples, restricted, excluded from stats, expires', async () => {
  const { call, db, close } = await start();
  try {
    const r = await call('POST', '/api/demo');
    assert.equal(r.status, 200);
    const me = (await call('GET', '/api/me')).json;
    assert.equal(me.isDemo, true);
    assert.equal(me.company, 'Demo Builders');
    assert.equal((await call('GET', '/api/vendors')).json.vendors.length, 6);
    // can use the product
    assert.equal((await call('POST', '/api/vendors', { name: 'Demo Sub' })).status, 200);
    // cannot create logins, pay or change credentials
    assert.equal((await call('POST', '/api/team/invites', { email: 'x@example.com' })).status, 403);
    assert.equal((await call('POST', '/api/billing/checkout')).status, 403);
    assert.equal((await call('PUT', '/api/account/password', { current: 'x', next: 'yyyyyyyy' })).status, 403);
    const { stats } = await import('../scripts/stats.mjs');
    const s = stats(db);
    assert.deepEqual([s.accounts, s.demoAccountsLive, s.vendors, s.last28Days.demo], [0, 1, 0, 1]);
    // expires after 24h (cleanup runs on startup and periodically)
    db.prepare("UPDATE accounts SET created = datetime('now', '-25 hours') WHERE is_demo = 1").run();
    createApp({ db });
    assert.equal(db.prepare('SELECT COUNT(*) n FROM accounts').get().n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM vendors').get().n, 0);
    // rate limit
    for (let i = 0; i < 9; i++) await call('POST', '/api/demo');
    assert.equal((await call('POST', '/api/demo')).status, 429);
  } finally { close(); }
});

test('demo limits: storage cap on uploads (owner and vendor link), vendor cap', async () => {
  const { call, server, db, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/demo');
    const v = (await call('POST', '/api/vendors', { name: 'Big Files' })).json;
    // pretend 19.99 MB already stored
    db.prepare("UPDATE certs SET pdf = zeroblob(20 * 1024 * 1024 - 1000) WHERE id = (SELECT MIN(id) FROM certs)").run();
    const up = await call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });
    assert.equal(up.status, 413);
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    const pub = await fetch(`${base}/api/upload/${url.split('/u/')[1]}`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf('good.pdf') });
    assert.equal(pub.status, 413);
    db.prepare('UPDATE certs SET pdf = NULL').run();
    for (let i = 1; i < 30; i++) await call('POST', '/api/vendors', { name: 'V' + i });
    const over = await call('POST', '/api/vendors', { name: 'One too many' });
    assert.equal(over.status, 402);
    assert.match(over.json.error, /demo holds up to 30/);
  } finally { close(); }
});

test('scale: 1,000 vendors / 3,000 certificates stay fast', async () => {
  const { call, db, close } = await start();
  try {
    await call('POST', '/api/signup', { email: 'big@example.com', password: 'longenough' });
    const ins = db.prepare('INSERT INTO vendors (account_id, name, email) VALUES (1, ?, ?)');
    const cert = db.prepare("INSERT INTO certs (vendor_id, account_id, fields, method, reviewed) VALUES (?, 1, ?, 'manual', 1)");
    db.exec('BEGIN');
    for (let i = 0; i < 1000; i++) {
      const id = Number(ins.run('Vendor ' + i, `v${i}@example.org`).lastInsertRowid);
      for (let j = 0; j < 3; j++) cert.run(id, JSON.stringify({ gl_exp: '2027-01-15', gl_occ: 1e6, gl_agg: 2e6, gl_addl: i % 2 === 0, auto_exp: '2027-05-01', auto_csl: 1e6, wc_exp: '2027-05-01', wc_el: 1e6 }));
    }
    db.exec('COMMIT');
    for (const p of ['/api/vendors', '/api/chase', '/api/export.csv']) {
      const t = performance.now();
      const r = await call('GET', p);
      const ms = performance.now() - t;
      assert.equal(r.status, 200);
      assert.ok(ms < 2000, `${p} took ${Math.round(ms)} ms`);
    }
    assert.equal((await call('GET', '/api/vendors')).json.vendors.length, 1000);
  } finally { close(); }
});

test('email intake: off by default; matched sender attaches, unmatched goes to inbox', async () => {
  const off = await start();
  try {
    await off.call('POST', '/api/signup', { email: 'a@example.com', password: 'longenough' });
    assert.equal((await off.call('GET', '/api/me')).json.inboundAddress, null);
    assert.equal((await off.call('POST', '/api/inbound', '{}', { 'content-type': 'application/json' })).status, 404);
  } finally { off.close(); }

  const { call, close } = await start({ INBOUND_DOMAIN: 'in.example.com', INBOUND_SECRET: 's3cret-value' });
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const address = (await call('GET', '/api/me')).json.inboundAddress;
    assert.match(address, /^certs\+[a-f0-9]{18}@in\.example\.com$/);
    const v = (await call('POST', '/api/vendors', { name: 'Bright Line', email: 'Sam@BrightLine.example' })).json;
    const b64 = n => pdf(n).toString('base64');
    const post = (body, secret = 's3cret-value') => call('POST', '/api/inbound', JSON.stringify(body), { 'content-type': 'application/json', 'x-inbound-secret': secret });
    assert.equal((await post({ to: address }, 'wrong')).status, 401);
    const r1 = (await post({ to: `CertCheck <${address}>`, from: 'Sam <sam@brightline.example>', subject: 'COI', attachments: [{ filename: 'coi.pdf', content: b64('good.pdf') }, { filename: 'notes.txt', content: Buffer.from('hi').toString('base64') }] })).json;
    assert.deepEqual([r1.matched, r1.unmatched], [1, 0]);
    const d = (await call('GET', `/api/vendors/${v.id}`)).json;
    assert.equal(d.status, 'missing', 'emailed certificates wait for review (sender addresses can be spoofed)');
    assert.equal(d.pending.source, 'email');
    assert.equal(d.history[0].source, 'email');
    assert.equal((await call('PUT', `/api/certs/${d.pending.id}`, { fields: d.pending.fields })).json.vendor.status, 'ok');
    assert.ok(d.activity.some(a => a.kind === 'email_upload'));
    const r2 = (await post({ to: [address], from: 'agent@insure.example', subject: 'Certificate for Quick Paint', attachments: [{ filename: 'qp.pdf', base64: b64('low-limits.pdf') }] })).json;
    assert.deepEqual([r2.matched, r2.unmatched], [0, 1]);
    assert.equal((await call('GET', '/api/me')).json.inboxCount, 1);
    const inbox = (await call('GET', '/api/inbox')).json.items;
    assert.equal(inbox[0].fields.insured, 'Quick Paint Co');
    assert.equal((await call('GET', `/api/inbox/${inbox[0].id}/pdf`)).headers.get('content-type'), 'application/pdf');
    const qp = (await call('POST', '/api/vendors', { name: 'Quick Paint' })).json;
    const assigned = (await call('POST', `/api/inbox/${inbox[0].id}/assign`, { vendor_id: qp.id, remember_email: true })).json;
    assert.equal(assigned.status, 'missing');
    assert.equal(assigned.pending.fields.gl_occ, 500000);
    assert.equal(assigned.email, 'agent@insure.example');
    assert.equal((await call('GET', '/api/inbox')).json.items.length, 0);
    assert.equal((await post({ to: 'certs+ffffffffffffffffff@in.example.com', attachments: [{ content: b64('good.pdf') }] })).json.stored, 0);
  } finally { close(); }
});

test('weekly digest: preview without a key, owner-only sending via Postmark when configured, opt-out', async () => {
  const { call, app, db, close } = await start();
  const realFetch = globalThis.fetch;
  const sent = [];
  try {
    await call('POST', '/api/signup', { email: 'owner@example.com', password: 'longenough', company: 'Rivera Builders' });
    const v = (await call('POST', '/api/vendors', { name: 'Old Co' })).json;
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('expired.pdf'), { 'content-type': 'application/pdf' });
    await call('POST', '/api/vendors', { name: 'Nothing Yet' });
    const p = (await call('GET', '/api/digest/preview')).json;
    assert.equal(p.enabled, false);
    assert.match(p.subject, /Rivera Builders: 2 insurance certificate items need attention/);
    assert.match(p.text, /Expired \(1\):\n- Old Co: Expired/);
    assert.match(p.text, /Missing or not meeting requirements \(1\):\n- Nothing Yet: No certificate/);
    assert.equal(await app.runDigests(), 0, 'nothing sent without a key');

    process.env.POSTMARK_TOKEN = 'test-token'; process.env.DIGEST_FROM = 'alerts@certcheck.example';
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith('https://api.postmarkapp.com/')) return realFetch(url, init);
      sent.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ErrorCode: 0, Message: 'OK' }));
    };
    assert.equal(await app.runDigests(), 1);
    assert.equal(sent[0].url, 'https://api.postmarkapp.com/email');
    assert.equal(sent[0].headers['X-Postmark-Server-Token'], 'test-token');
    assert.deepEqual([sent[0].body.From, sent[0].body.To], ['alerts@certcheck.example', 'owner@example.com']);
    assert.match(sent[0].body.HtmlBody, /Old Co/);
    assert.equal(await app.runDigests(), 0, 'at most once a week');
    db.prepare("UPDATE accounts SET last_digest = '2026-12-01'").run();
    await call('PUT', '/api/account/digest', { optOut: true });
    assert.equal(await app.runDigests(), 0, 'opted out');
    assert.equal(sent.length, 1);
  } finally { globalThis.fetch = realFetch; delete process.env.POSTMARK_TOKEN; delete process.env.DIGEST_FROM; close(); }
});

test('retention never strips the current trusted certificate or a pending upload', async () => {
  const { call, db, server, close } = await start();
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', '/api/signup', { email: 'gc@example.com', password: 'longenough' });
    const v = (await call('POST', '/api/vendors', { name: 'Keep Me' })).json;
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('expired.pdf'), { 'content-type': 'application/pdf' }); // old, superseded
    await call('POST', `/api/vendors/${v.id}/certs`, pdf('good.pdf'), { 'content-type': 'application/pdf' });    // current trusted
    const { url } = (await call('POST', `/api/vendors/${v.id}/upload-link`, {})).json;
    await fetch(`${base}/api/upload/${url.split('/u/')[1]}`, { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf('low-limits.pdf') }); // pending
    db.prepare("UPDATE certs SET uploaded = datetime('now', '-6 years')").run();
    assert.equal((await call('PUT', '/api/account/retention', { years: 1 })).json.removed, 1);
    const h = (await call('GET', `/api/vendors/${v.id}`)).json.history;
    assert.deepEqual(h.map(c => [c.source, c.has_pdf]), [['vendor', true], ['owner', true], ['owner', false]]);
  } finally { close(); }
});
