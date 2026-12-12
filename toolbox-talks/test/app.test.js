import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { createApp, FREE_MEETING_LIMIT } from '../src/server.js';
import { openDb } from '../src/db.js';
import { TALKS, TRADES } from '../src/talks.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function serve(opts) {
  const db = openDb(':memory:');
  const server = http.createServer(createApp({ db, ...opts }));
  return new Promise((r) => server.listen(0, () => r({ server, db, base: `http://127.0.0.1:${server.address().port}` })));
}
const req = (base, path, { method = 'GET', body, cookie, headers = {} } = {}) =>
  fetch(base + path, { method, body, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...headers } });
const form = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) [].concat(v).forEach((x) => p.append(k, x));
  return { body: p.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } };
};

async function signup(base, name = 'Ramos Roofing') {
  const r = await req(base, '/start', { method: 'POST', ...form({ name, email: 'x@example.com', trade: 'roofing' }) });
  assert.equal(r.status, 303);
  return r.headers.get('set-cookie').split(';')[0];
}
async function newMeeting(base, cookie, extra = {}) {
  const r = await req(base, '/app/meetings', { method: 'POST', cookie, ...form({ talk: 'roofing-fall-protection', date: '2026-12-14', site: '412 Oak St', leader: 'Luis', trade: 'roofing', activities: ['heights'], ...extra }) });
  assert.equal(r.status, 303);
  const id = r.headers.get('location').split('/').pop();
  const page = await (await req(base, `/app/meetings/${id}`, { cookie })).text();
  const code = page.match(/\/s\/([A-Z0-9]{8})/)[1];
  return { id, code, page };
}

let ctx;
before(async () => { ctx = await serve({ env: {} }); });
after(() => ctx.server.close());

test('public library pages render in both languages with hreflang + sitemap', async () => {
  for (const t of TALKS) {
    const en = await (await req(ctx.base, `/talks/${t.slug}`)).text();
    assert.ok(en.includes(t.en.title.replace(/&/g, '&amp;').replace(/'/g, '&#39;')), t.slug);
    assert.match(en, /hreflang="es"/);
    const es = await req(ctx.base, `/es/charlas/${t.slugEs}`);
    assert.equal(es.status, 200);
  }
  const sm = await (await req(ctx.base, '/sitemap.xml')).text();
  assert.equal((sm.match(/<loc>/g) || []).length, 3 + TALKS.length * 2 + Object.keys(TRADES).length * 4 + 24 + 2);
  assert.match(await (await req(ctx.base, '/guide/how-to-run-a-toolbox-talk')).text(), /1926\.21\(b\)\(2\)/);
  assert.match(await (await req(ctx.base, '/es/guia/como-dar-una-charla-de-seguridad')).text(), /cada 10 días hábiles/);
  assert.match(await (await req(ctx.base, '/talks/month/december')).text(), /Toolbox talks for December/);
  assert.equal((await req(ctx.base, '/es/charlas/mes/diciembre')).status, 200);
  assert.equal((await req(ctx.base, '/talks/month/smarch')).status, 404);
  for (const k of Object.keys(TRADES)) {
    const en = await (await req(ctx.base, `/talks/for/${k}`)).text();
    assert.match(en, new RegExp(`Toolbox talks for ${TRADES[k].who.en}`));
    const es = await req(ctx.base, `/es/charlas/oficio/${TRADES[k].slugEs}`);
    assert.equal(es.status, 200, k);
  }
  const sched = await (await req(ctx.base, '/talks/for/roofing/schedule')).text();
  assert.equal((sched.match(/<tr><td>\d+<\/td>/g) || []).length, 52);
  assert.equal((await req(ctx.base, '/es/charlas/oficio/techado/calendario')).status, 200);
  assert.equal((await req(ctx.base, '/talks/for/plumbing/schedule')).status, 404);
  const roof = await (await req(ctx.base, '/talks/for/roofing')).text();
  assert.ok(roof.indexOf('Roof Work') < roof.indexOf('Heat Illness'), 'trade-specific talks listed first');
  assert.equal((await req(ctx.base, '/talks/nope')).status, 404);
  const print = await (await req(ctx.base, '/talks/ladder-safety/print')).text();
  assert.match(print, /Seguridad con escaleras/);
  assert.match(print, /Attendance \/ Asistencia/);
});

test('app requires login', async () => {
  const r = await req(ctx.base, '/app');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/start');
});

test('full flow: signup → recommend → meeting → crew signs → record + CSV', async () => {
  const cookie = await signup(ctx.base);
  const dash = await (await req(ctx.base, '/app?trade=roofing&a=heights&a=ladders&go=1', { cookie })).text();
  assert.match(dash, /value="roofing-fall-protection" checked/);
  assert.match(dash, /\/a\/[A-Za-z0-9_-]+/); // login link shown

  const { id, code, page } = await newMeeting(ctx.base, cookie);
  assert.match(page, /<svg/); // QR code
  const printed = await (await req(ctx.base, `/app/meetings/${id}/print`, { cookie })).text();
  assert.match(printed, /class="print-qr"/);
  assert.ok(printed.includes(`/s/${code}`));
  assert.match(printed, /412 Oak St/);

  const signPage = await (await req(ctx.base, `/s/${code}`, { headers: { 'accept-language': 'es-MX,es;q=0.9' } })).text();
  assert.match(signPage, /lang-es/);
  assert.match(signPage, /Techos inclinados/);

  const post = (b) => req(ctx.base, `/s/${code}`, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
  assert.equal((await post({ name: 'José Pérez', lang: 'es', signature: PNG })).status, 201);
  assert.equal((await post({ name: 'Mike', lang: 'en', signature: PNG })).status, 201);
  assert.equal((await post({ name: '', lang: 'en', signature: PNG })).status, 400);
  assert.equal((await post({ name: 'Evil', lang: 'en', signature: 'javascript:alert(1)' })).status, 400);
  assert.equal((await post({ name: 'Big', lang: 'en', signature: 'data:image/png;base64,' + 'A'.repeat(400_000) })).status, 413);

  const record = await (await req(ctx.base, `/app/meetings/${id}/record`, { cookie })).text();
  assert.match(record, /José Pérez/);
  assert.match(record, /412 Oak St/);
  assert.equal((record.match(/class="sig"/g) || []).length, 2);

  const csv = await req(ctx.base, '/app/export.csv', { cookie });
  assert.equal(csv.status, 200);
  const text = await csv.text();
  assert.match(text, /"2026-12-14","412 Oak St","Luis","Roof Work: Edges, Skylights and Slopes","José Pérez","es"/);
});

test('another company cannot see your meeting', async () => {
  const a = await signup(ctx.base, 'A Co');
  const b = await signup(ctx.base, 'B Co');
  const { id } = await newMeeting(ctx.base, a);
  assert.equal((await req(ctx.base, `/app/meetings/${id}`, { cookie: b })).status, 404);
  assert.equal((await req(ctx.base, `/app/meetings/${id}/record`, { cookie: b })).status, 404);
});

test('login link restores the session', async () => {
  const cookie = await signup(ctx.base, 'Link Co');
  const dash = await (await req(ctx.base, '/app', { cookie })).text();
  const link = dash.match(/\/a\/([A-Za-z0-9_-]+)/)[0];
  const r = await req(ctx.base, link);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('set-cookie').split(';')[0], cookie);
  assert.equal((await req(ctx.base, '/a/notreal')).status, 404);
});

test('CSV escapes formula injection', async () => {
  const cookie = await signup(ctx.base, 'CSV Co');
  const { code } = await newMeeting(ctx.base, cookie);
  await req(ctx.base, `/s/${code}`, { method: 'POST', body: JSON.stringify({ name: '=HYPERLINK("x")', lang: 'en', signature: PNG }), headers: { 'content-type': 'application/json' } });
  const text = await (await req(ctx.base, '/app/export.csv', { cookie })).text();
  assert.match(text, /"'=HYPERLINK\(""x""\)"/);
});

test('with billing on: free plan limits history and CSV; webhook upgrades', async () => {
  const secret = 'whsec_x';
  const env = { STRIPE_SECRET_KEY: 'sk_test', STRIPE_PRICE_ID: 'price_1', STRIPE_WEBHOOK_SECRET: secret };
  const s = await serve({ env, fetchImpl: async () => ({ ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/x' }) }) });
  try {
    const cookie = await signup(s.base, 'Paying Co');
    const ids = [];
    for (let i = 0; i < FREE_MEETING_LIMIT + 1; i++) ids.push((await newMeeting(s.base, cookie, { date: `2026-12-0${i + 1}` })).id);
    assert.equal((await req(s.base, `/app/meetings/${ids[0]}/record`, { cookie })).status, 402);
    assert.equal((await req(s.base, `/app/meetings/${ids.at(-1)}/record`, { cookie })).status, 200);
    assert.equal((await req(s.base, '/app/export.csv', { cookie })).status, 402);
    const dash = await (await req(s.base, '/app', { cookie })).text();
    assert.match(dash, /Upgrade with Stripe/);

    const co = await req(s.base, '/app/billing/checkout', { method: 'POST', cookie });
    assert.equal(co.headers.get('location'), 'https://checkout.stripe.com/c/x');

    const company = s.db.raw.prepare("SELECT id FROM companies WHERE name='Paying Co'").get();
    const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: { client_reference_id: String(company.id), customer: 'cus_9' } } });
    const t = Math.floor(Date.now() / 1000);
    const sig = `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
    assert.equal((await req(s.base, '/stripe/webhook', { method: 'POST', body, headers: { 'stripe-signature': 't=1,v1=bad' } })).status, 400);
    assert.equal((await req(s.base, '/stripe/webhook', { method: 'POST', body, headers: { 'stripe-signature': sig } })).status, 200);
    assert.equal((await req(s.base, '/app/export.csv', { cookie })).status, 200);
    assert.equal((await req(s.base, `/app/meetings/${ids[0]}/record`, { cookie })).status, 200);
    // Paying customers must cancel before deleting; the portal goes to Stripe.
    assert.equal((await req(s.base, '/app/account/delete', { method: 'POST', cookie, ...form({ confirm: 'Paying Co' }) })).status, 409);
    const portal = await req(s.base, '/app/billing/portal', { method: 'POST', cookie });
    assert.equal(portal.headers.get('location'), 'https://checkout.stripe.com/c/x');
  } finally { s.server.close(); }
});

test('AI tailoring is added when configured, and meeting still works when it fails', async () => {
  const tailored = { intro: { en: 'Oak St has an 8/12 pitch.', es: 'Oak St tiene pendiente 8/12.' }, questions: { en: ['Who checks anchors?'], es: ['¿Quién revisa anclajes?'] } };
  let mode = 'ok';
  const fetchImpl = async () => mode === 'ok'
    ? { ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(tailored) }] }) }
    : { ok: false, json: async () => ({}) };
  const s = await serve({ env: { ANTHROPIC_API_KEY: 'k', AI_MODEL: 'm' }, fetchImpl });
  try {
    const cookie = await signup(s.base, 'AI Co');
    const dash = await (await req(s.base, '/app?a=heights', { cookie })).text();
    assert.match(dash, /name="tailor"/);
    const { code } = await newMeeting(s.base, cookie, { tailor: '1', notes: '8/12 pitch' });
    const page = await (await req(s.base, `/s/${code}?lang=en`)).text();
    assert.match(page, /This week on our job/);
    assert.match(page, /Oak St has an 8\/12 pitch/);
    mode = 'fail';
    const m2 = await newMeeting(s.base, cookie, { tailor: '1' });
    const page2 = await (await req(s.base, `/s/${m2.code}?lang=en`)).text();
    assert.doesNotMatch(page2, /This week on our job/);
    assert.match(page2, /1926\.501\(b\)\(11\)/);
  } finally { s.server.close(); }
});

test('paper sheet photos attach to the record; live signer list', async () => {
  const cookie = await signup(ctx.base, 'Paper Co');
  const other = await signup(ctx.base, 'Other Co');
  const { id, code } = await newMeeting(ctx.base, cookie);
  const JPG = 'data:image/jpeg;base64,' + Buffer.from('fakejpeg').toString('base64');
  const up = (b, c = cookie) => req(ctx.base, `/app/meetings/${id}/photos`, { method: 'POST', cookie: c, body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
  assert.equal((await up({ image: JPG }, other)).status, 404);
  assert.equal((await up({ image: 'data:text/html;base64,PGI+' })).status, 400);
  const r = await up({ image: JPG });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).count, 1);
  for (let i = 0; i < 4; i++) await up({ image: JPG });
  assert.equal((await up({ image: JPG })).status, 400); // max 5
  const record = await (await req(ctx.base, `/app/meetings/${id}/record`, { cookie })).text();
  assert.equal((record.match(/class="paper"/g) || []).length, 5);

  await req(ctx.base, `/s/${code}`, { method: 'POST', body: JSON.stringify({ name: 'Ana', lang: 'es', signature: PNG }), headers: { 'content-type': 'application/json' } });
  const live = await (await req(ctx.base, `/app/meetings/${id}/signers.json`, { cookie })).json();
  assert.deepEqual(live.map((s) => s.name), ['Ana']);
  assert.equal(live[0].signature, undefined);
  assert.equal((await req(ctx.base, `/app/meetings/${id}/signers.json`, { cookie: other })).status, 404);
});

test('foreman links: own meetings only, no owner powers, owner sees all, link can be turned off', async () => {
  const owner = await signup(ctx.base, 'Multi Crew Co');
  const r = await req(ctx.base, '/app/foremen', { method: 'POST', cookie: owner, ...form({ name: 'Luis' }) });
  assert.equal(r.status, 303);
  await req(ctx.base, '/app/foremen', { method: 'POST', cookie: owner, ...form({ name: 'Ana' }) });
  const dash = await (await req(ctx.base, '/app', { cookie: owner })).text();
  const links = [...dash.matchAll(/\/f\/([A-Za-z0-9_-]+)/g)].map((m) => m[0]);
  assert.equal(links.length, 2);
  // Ana first (sorted by name), then Luis.
  const asForeman = async (link) => {
    const res = await req(ctx.base, link);
    assert.equal(res.status, 303);
    const sc = res.headers.getSetCookie();
    assert.ok(sc.some((c) => c.startsWith('ct_admin=;')), 'clears owner cookie');
    return sc.find((c) => c.startsWith('ct_foreman=')).split(';')[0];
  };
  const ana = await asForeman(links[0]);
  const luis = await asForeman(links[1]);

  const ownerMeeting = await newMeeting(ctx.base, owner);
  const luisMeeting = await newMeeting(ctx.base, luis);
  assert.equal((await req(ctx.base, `/app/meetings/${luisMeeting.id}`, { cookie: ana })).status, 404);
  assert.equal((await req(ctx.base, `/app/meetings/${ownerMeeting.id}`, { cookie: luis })).status, 404);
  assert.equal((await req(ctx.base, `/app/meetings/${luisMeeting.id}/record`, { cookie: luis })).status, 200);
  assert.equal((await req(ctx.base, `/app/meetings/${luisMeeting.id}`, { cookie: owner })).status, 200);

  const luisDash = await (await req(ctx.base, '/app', { cookie: luis })).text();
  assert.match(luisDash, /Signed in as foreman <strong>Luis/);
  assert.doesNotMatch(luisDash, /\/a\/[A-Za-z0-9_-]{20,}/, 'no owner login link for foremen');
  assert.doesNotMatch(luisDash, /export\.csv/);
  assert.equal((luisDash.match(/href="\/app\/meetings\/\d+"/g) || []).length, 1);
  assert.equal((await req(ctx.base, '/app/export.csv', { cookie: luis })).status, 403);
  assert.equal((await req(ctx.base, '/app/foremen', { method: 'POST', cookie: luis, ...form({ name: 'X' }) })).status, 403);

  const ownerDash = await (await req(ctx.base, '/app', { cookie: owner })).text();
  assert.match(ownerDash, /<td>Luis<\/td>/);
  assert.match(ownerDash, /Last 8 weeks by crew/);
  assert.doesNotMatch(luisDash, /Last 8 weeks by crew/);
  assert.match(ownerDash, /<td>Owner<\/td>/);

  // Turn off Luis's link: he is locked out, his meeting stays in the owner's records.
  const luisId = ownerDash.match(/\/app\/foremen\/(\d+)\/remove/g).map((x) => x.match(/\d+/)[0])[1];
  await req(ctx.base, `/app/foremen/${luisId}/remove`, { method: 'POST', cookie: owner });
  assert.equal((await req(ctx.base, '/app', { cookie: luis })).status, 303);
  assert.match(await (await req(ctx.base, '/app', { cookie: owner })).text(), /\(removed\)/);
  // Another company cannot remove or see these foremen.
  const stranger = await signup(ctx.base, 'Stranger Co');
  assert.doesNotMatch(await (await req(ctx.base, '/app', { cookie: stranger })).text(), /\/f\//);
});

test('old databases get the foreman column added', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const file = mkdtempSync(tmpdir() + '/ct-') + '/old.db';
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE meetings (id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL, talk_slug TEXT NOT NULL, meeting_date TEXT NOT NULL,
    site TEXT, leader TEXT, tailoring TEXT, sign_code TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  old.close();
  const db = openDb(file);
  assert.ok(db.raw.prepare('PRAGMA table_info(meetings)').all().some((c) => c.name === 'foreman_id'));
  db.raw.close();
});

test('landing FAQ has valid FAQPage JSON-LD; unsubscribe and email preview', async () => {
  const home = await (await req(ctx.base, '/')).text();
  const ld = JSON.parse(home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(ld['@type'], 'FAQPage');
  assert.ok(ld.mainEntity.length >= 5);
  assert.doesNotMatch(ld.mainEntity.map((q) => q.acceptedAnswer.text).join(' '), /<a /);
  const cookie = await signup(ctx.base, 'Mail Co');
  const prev = await req(ctx.base, '/app/email-preview', { cookie });
  assert.equal(prev.status, 200);
  const html = await prev.text();
  const unsub = html.match(/\/u\/([A-Za-z0-9_-]+)/)[0];
  assert.equal((await req(ctx.base, unsub)).status, 200);
  assert.equal((await req(ctx.base, '/u/nope')).status, 404);
  assert.equal((await req(ctx.base, '/app/email-preview')).status, 303);
});

test('demo: sample account with signatures, no signup, excluded from emails, purged after a day', async () => {
  const r = await req(ctx.base, '/demo');
  assert.equal(r.status, 303);
  const cookie = r.headers.getSetCookie().find((c) => c.startsWith('ct_admin=')).split(';')[0];
  const page = await (await req(ctx.base, r.headers.get('location'), { cookie })).text();
  assert.match(page, /sample account/);
  assert.match(page, /José Pérez/);
  const record = await (await req(ctx.base, r.headers.get('location') + '/record', { cookie })).text();
  assert.equal((record.match(/class="sig"/g) || []).length, 3);
  const dash = await (await req(ctx.base, '/app', { cookie })).text();
  assert.match(dash, /Last 8 weeks by crew/);
  assert.ok(!ctx.db.reminderRecipients().some((c) => c.is_demo));
  ctx.db.raw.exec("UPDATE companies SET created_at = datetime('now', '-2 days') WHERE is_demo = 1");
  assert.ok(ctx.db.purgeDemos(24) >= 1);
  assert.equal((await req(ctx.base, '/app', { cookie })).status, 303);
  assert.equal(ctx.db.raw.prepare('SELECT COUNT(*) n FROM companies WHERE is_demo = 1').get().n, 0);
});

test('a meeting keeps the talk as presented; duplicate sign-ins are ignored', async () => {
  const cookie = await signup(ctx.base, 'Snapshot Co');
  const { id, code } = await newMeeting(ctx.base, cookie);
  const m = ctx.db.meeting(Number(id));
  assert.equal(m.talk_snapshot.slug, 'roofing-fall-protection');
  // Simulate a later library edit: the stored snapshot is what the record shows.
  const edited = { ...m.talk_snapshot, en: { ...m.talk_snapshot.en, title: 'Roof Work (OLD WORDING)' } };
  ctx.db.raw.prepare('UPDATE meetings SET talk_snapshot = ? WHERE id = ?').run(JSON.stringify(edited), m.id);
  const record = await (await req(ctx.base, `/app/meetings/${id}/record`, { cookie })).text();
  assert.match(record, /Roof Work \(OLD WORDING\)/);
  assert.match(record, /Talk content version [0-9a-f]{10}, saved with this meeting/);
  const sign = (name) => req(ctx.base, `/s/${code}`, { method: 'POST', body: JSON.stringify({ name, lang: 'en', signature: PNG }), headers: { 'content-type': 'application/json' } });
  assert.equal((await sign('Ana Ruiz')).status, 201);
  const again = await sign('  ana ruiz ');
  assert.equal(again.status, 200);
  assert.equal((await again.json()).already, true);
  assert.equal(ctx.db.signatures(m.id).length, 1);
});

test('meeting details can be corrected; the record notes the edit; others cannot edit', async () => {
  const cookie = await signup(ctx.base, 'Typo Co');
  const other = await signup(ctx.base, 'Not Mine Co');
  const { id } = await newMeeting(ctx.base, cookie);
  const edit = (c, body) => req(ctx.base, `/app/meetings/${id}/edit`, { method: 'POST', cookie: c, ...form(body) });
  assert.equal((await edit(other, { date: '2026-12-15', site: 'X', leader: 'Y' })).status, 404);
  assert.equal((await edit(cookie, { date: 'garbage', site: '414 Oak St', leader: 'Luis R.' })).status, 303);
  const m = ctx.db.meeting(Number(id));
  assert.equal(m.site, '414 Oak St');
  assert.equal(m.meeting_date, '2026-12-14'); // bad date keeps the old one
  assert.ok(m.edited_at);
  const record = await (await req(ctx.base, `/app/meetings/${id}/record`, { cookie })).text();
  assert.match(record, /Date, site or leader edited/);
});

test('signup lands on recommendations', async () => {
  const r = await req(ctx.base, '/start', { method: 'POST', ...form({ name: 'Funnel Co', trade: 'landscaping' }) });
  assert.match(r.headers.get('location'), /go=1/);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const dash = await (await req(ctx.base, r.headers.get('location'), { cookie })).text();
  assert.match(dash, /Recommended talks for this week/);
});

test('account deletion removes everything; needs exact name; foremen cannot', async () => {
  const cookie = await signup(ctx.base, 'Gone Co');
  await req(ctx.base, '/app/foremen', { method: 'POST', cookie, ...form({ name: 'Ana' }) });
  const { id, code } = await newMeeting(ctx.base, cookie);
  await req(ctx.base, `/s/${code}`, { method: 'POST', body: JSON.stringify({ name: 'Pat', lang: 'en', signature: PNG }), headers: { 'content-type': 'application/json' } });
  const dash = await (await req(ctx.base, '/app', { cookie })).text();
  const flink = dash.match(/\/f\/[A-Za-z0-9_-]+/)[0];
  const fcookie = (await req(ctx.base, flink)).headers.getSetCookie().find((c) => c.startsWith('ct_foreman=')).split(';')[0];
  assert.equal((await req(ctx.base, '/app/account', { cookie: fcookie })).status, 403);
  assert.equal((await req(ctx.base, '/app/account/delete', { method: 'POST', cookie: fcookie, ...form({ confirm: 'Gone Co' }) })).status, 403);
  assert.equal((await req(ctx.base, '/app/account/delete', { method: 'POST', cookie, ...form({ confirm: 'Wrong' }) })).status, 400);
  const r = await req(ctx.base, '/app/account/delete', { method: 'POST', cookie, ...form({ confirm: ' gone co ' }) });
  assert.equal(r.status, 200);
  assert.ok(r.headers.get('set-cookie').startsWith('ct_admin=;'));
  assert.equal(ctx.db.meeting(Number(id)), null);
  assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) n FROM signatures s LEFT JOIN meetings m ON m.id = s.meeting_id WHERE m.id IS NULL").get().n, 0);
  assert.equal((await req(ctx.base, '/app', { cookie })).status, 303);
  assert.equal((await req(ctx.base, `/s/${code}`)).status, 404);
});

test('terms and privacy are marked DRAFT and noindex; sign page has a privacy notice', async () => {
  for (const p of ['/terms', '/privacy']) {
    const html = await (await req(ctx.base, p)).text();
    assert.match(html, /DRAFT for legal review/);
    assert.match(html, /noindex/);
  }
  const cookie = await signup(ctx.base, 'Privacy Co');
  const { code } = await newMeeting(ctx.base, cookie);
  const sign = await (await req(ctx.base, `/s/${code}`)).text();
  assert.match(sign, /saved for Privacy Co's safety records/);
  assert.match(sign, /se guardan en los registros de seguridad de Privacy Co/);
});

test('flyer has a QR to /go; /go sends to this month in the reader\'s language', async () => {
  const html = await (await req(ctx.base, '/flyer')).text();
  assert.match(html, /<svg/);
  assert.match(html, /\/go</);
  const en = await req(ctx.base, '/go');
  assert.match(en.headers.get('location'), /^\/talks\/month\/[a-z]+$/);
  const es = await req(ctx.base, '/go', { headers: { 'accept-language': 'es-MX' } });
  assert.match(es.headers.get('location'), /^\/es\/charlas\/mes\/[a-z]+$/);
});
