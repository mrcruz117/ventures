import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

const servers = [];
after(() => servers.forEach((a) => { a.server.closeAllConnections(); a.server.close(); }));

async function start(opts = {}) {
  let clock = opts.start ?? Date.UTC(2026, 11, 11, 15);
  const app = createApp({ now: () => clock, ...opts });
  servers.push(app);
  await new Promise((r) => app.server.listen(0, r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  let jar = {};
  const req = async (path, { method = 'GET', form } = {}) => {
    const r = await fetch(base + path, {
      method, redirect: 'manual',
      headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); jar[k] = v; }
    return { status: r.status, location: r.headers.get('location'), text: await r.text() };
  };
  return { app, req, base, advance: (ms) => { clock += ms; }, close: () => { app.server.closeAllConnections(); app.server.close(); } };
}

async function signup(s) {
  const r = await s.req('/signup', { method: 'POST', form: { name: 'Rosa Tacos', email: 'rosa@example.com', password: 'secret123', tz: 'America/Chicago', agree: '1' } });
  assert.equal(r.status, 303);
  const dash = await s.req('/app');
  const k = /\/k\/([\w-]+)"/.exec(dash.text)[1];
  return { dash, k };
}

test('public pages render', async () => {
  const s = await start();
  for (const p of ['/', '/free-logs', '/guides', '/logs/cooling-log', '/logs/food-temperature-log', '/guides/safe-holding-temperatures', '/sitemap.xml', '/robots.txt', '/terms', '/privacy', '/manifest.webmanifest', '/icon.svg', '/logs/receiving-log', '/guides/thermometer-calibration', '/guides/time-as-public-health-control', '/guides/food-truck-health-inspection-checklist', '/guides/date-marking-7-day-rule', '/guides/catering-food-transport-temperatures', '/guides/what-inspectors-look-for-in-temperature-logs', '/logs/registro-temperatura-alimentos', '/logs/registro-temperatura-refrigerador', '/logs/registro-enfriamiento', '/guides/handwashing-sink-requirements', '/style.css', '/rules.js', '/form.js']) {
    const r = await s.req(p);
    assert.equal(r.status, 200, p);
  }
  assert.equal((await s.req('/logs/nope')).status, 404);
  assert.equal((await s.req('/app')).location, '/login');
  s.close();
});

test('owner signs up, staff logs, out-of-range needs corrective action, report shows it', async () => {
  const s = await start();
  const { dash, k } = await signup(s);
  assert.match(dash.text, /Rosa Tacos/);
  const home = await s.req(`/k/${k}`);
  assert.match(home.text, /Walk-in cooler/);
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];

  let r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '38', initials: 'mc' } });
  assert.equal(r.status, 303);
  r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '47', initials: 'MC' } });
  assert.equal(r.status, 422);
  assert.match(r.text, /corrective action/i);
  r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '47', initials: 'MC', corrective_action: 'Moved food to a working unit' } });
  assert.equal(r.status, 303);
  r = await s.req(`/k/${k}/log/cook`, { method: 'POST', form: { item: 'Chicken <b>', category: 'poultry', temp: '168', initials: 'JD' } });
  assert.equal(r.status, 303);
  r = await s.req(`/k/${k}/log/sanitizer`, { method: 'POST', form: { item: 'Bucket', chemical: 'chlorine', ppm: '100', waterTemp: '70', initials: 'JD' } });
  assert.equal(r.status, 303);
  r = await s.req(`/k/${k}/cleaning`);
  const task = /name="task" value="([^"]+)"/.exec(r.text)[1];
  r = await s.req(`/k/${k}/cleaning`, { method: 'POST', form: { task, initials: 'JD' } });
  assert.equal(r.status, 303);

  const rep = await s.req('/app/report?from=2026-12-11&to=2026-12-11');
  assert.equal(rep.status, 200);
  assert.match(rep.text, /5 log entries · 1 out of range · 1 with corrective action/);
  assert.match(rep.text, /Chicken &lt;b&gt;/); // escaped
  assert.match(rep.text, /§3-401\.11\(A\)\(3\)/);
  const csv = await s.req('/app/report.csv?from=2026-12-11&to=2026-12-11');
  assert.match(csv.text, /^timestamp_utc,log,what/);
  assert.match(csv.text, /Moved food to a working unit/);
  assert.equal(csv.text.trim().split('\n').length, 6);
  s.close();
});

test('cooling batch: deadlines, completion and missed-deadline corrective action', async () => {
  const s = await start();
  const { k } = await signup(s);
  let r = await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Chili', temp: '140', initials: 'AB' } });
  assert.equal(r.status, 303);
  const path = r.location;
  r = await s.req(path);
  assert.match(r.text, /Stage 1: ≤ 70°F by/);
  assert.match(r.text, /11:00\s?AM/); // 9:00 AM Chicago start + 2 h
  s.advance(90 * 60_000);
  await s.req(path, { method: 'POST', form: { temp: '68', initials: 'AB' } });
  s.advance(3 * 3600_000);
  r = await s.req(path, { method: 'POST', form: { temp: '40', initials: 'AB' } });
  assert.match(decodeURIComponent(r.location), new RegExp(`/k/${k}$`));
  r = await s.req(path);
  assert.match(r.text, /DONE/);

  // second batch misses stage 1
  r = await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Rice', temp: '150', initials: 'AB' } });
  const p2 = r.location;
  s.advance(2 * 3600_000 + 60_000);
  r = await s.req(`/k/${k}`);
  assert.match(r.text, /Rice/);
  assert.match(r.text, /OUT OF RANGE/);
  r = await s.req(p2);
  assert.match(r.text, /Cooling deadline missed/);
  r = await s.req(`${p2}/close`, { method: 'POST', form: { initials: 'AB' } });
  assert.equal(r.status, 400);
  r = await s.req(`${p2}/close`, { method: 'POST', form: { initials: 'AB', corrective_action: 'Discarded' } });
  assert.equal(r.status, 303);
  const rep = await s.req('/app/report?from=2026-12-11&to=2026-12-11');
  assert.match(rep.text, /2 cooling batches/);
  assert.match(rep.text, /Discarded/);
  s.close();
});

test('billing on: trial gates logging after 30 days, data still readable', async () => {
  const s = await start({ env: { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PRICE_ID: 'price_x', STRIPE_WEBHOOK_SECRET: 'whsec' } });
  const { k } = await signup(s);
  let r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '39', initials: 'A' } });
  assert.equal(r.status, 303);
  s.advance(31 * 86400_000);
  r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '39', initials: 'A' } });
  assert.equal(r.status, 402);
  assert.equal((await s.req(`/k/${k}`)).status, 200);
  r = await s.req('/login', { method: 'POST', form: { email: 'rosa@example.com', password: 'secret123' } });
  r = await s.req('/app');
  assert.match(r.text, /trial has ended/);
  r = await s.req('/stripe/webhook', { method: 'POST', form: { a: 'b' } });
  assert.equal(r.status, 400);
  s.close();
});

test('kitchen link reset invalidates old link; login/logout', async () => {
  const s = await start();
  const { k } = await signup(s);
  await s.req('/app/reset-link', { method: 'POST', form: {} });
  assert.equal((await s.req(`/k/${k}`)).status, 404);
  await s.req('/logout', { method: 'POST', form: {} });
  assert.equal((await s.req('/app')).status, 303);
  let r = await s.req('/login', { method: 'POST', form: { email: 'rosa@example.com', password: 'nope-nope' } });
  assert.equal(r.status, 400);
  r = await s.req('/login', { method: 'POST', form: { email: 'rosa@example.com', password: 'secret123' } });
  assert.equal(r.location, '/app');
  s.close();
});

test('signup requires accepting terms; poster and receiving log', async () => {
  const s = await start();
  let r = await s.req('/signup', { method: 'POST', form: { name: 'X', email: 'x@example.com', password: 'secret123' } });
  assert.equal(r.status, 400);
  assert.match(r.text, /accept the terms/);
  const { k } = await signup(s);
  r = await s.req('/app/poster');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes(`/k/${k}`));
  r = await s.req(`/k/${k}/log/receive`, { method: 'POST', form: { item: 'Chicken', supplier: 'Sysco', category: 'cold', temp: '44', intact: '1', initials: 'A' } });
  assert.equal(r.status, 422);
  r = await s.req(`/k/${k}/log/receive`, { method: 'POST', form: { item: 'Chicken', supplier: 'Sysco', category: 'cold', temp: '38', initials: 'A' } });
  assert.equal(r.status, 422, 'damaged packaging needs corrective action');
  assert.doesNotMatch(r.text, /name="intact" value="1" checked/, 'unchecked box stays unchecked');
  r = await s.req(`/k/${k}/log/receive`, { method: 'POST', form: { item: 'Chicken', supplier: 'Sysco', category: 'cold', temp: '38', intact: '1', initials: 'A' } });
  assert.equal(r.status, 303);
  const rep = await s.req('/app/report?from=2026-12-11&to=2026-12-11');
  assert.match(rep.text, /from Sysco/);
  assert.match(rep.text, /§3-202\.11\(A\)/);
});

test('short kitchen codes: case/hyphen insensitive; local limits; brute-force guard', async () => {
  const s = await start();
  const { k } = await signup(s);
  assert.match(k, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal((await s.req(`/k/${k.replace('-', '').toLowerCase()}`)).status, 200);
  await s.req('/app/limits', { method: 'POST', form: { coldMax: '38', hotMin: '135', freezerMax: '0' } });
  let dash = await s.req('/app');
  assert.match(dash.text, /Reset to Food Code defaults/);
  assert.match(dash.text, /Not checked yet today: Walk-in cooler, Reach-in cooler, Freezer/);
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  let r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '40', initials: 'A' } });
  assert.equal(r.status, 422, '40°F fails a stricter local 38°F limit');
  r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '40', initials: 'A', corrective_action: 'Called for repair' } });
  assert.equal(r.status, 303);
  const rep = await s.req('/app/report');
  assert.match(rep.text, /Local limit set by owner/);
  r = await s.req('/app/limits', { method: 'POST', form: { coldMax: '45' } });
  assert.equal(r.status, 303);
  dash = await s.req('/app');
  assert.match(dash.text, /between 32 and 41/, 'owners cannot loosen limits');
  for (let i = 0; i < 30; i++) await s.req(`/k/WRONG${i}`);
  assert.equal((await s.req('/k/WRONGXX')).status, 429);
});

test('Celsius mode: entries in °C are converted, checked and shown in °C', async () => {
  const s = await start();
  const { k } = await signup(s);
  await s.req('/app/settings', { method: 'POST', form: { units: 'C' } });
  let r = await s.req(`/k/${k}/log/cold_hold`);
  assert.match(r.text, /Temperature °C/);
  assert.match(r.text, /data-units="C"/);
  r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '4', initials: 'A' } });
  assert.equal(r.status, 303, '4°C (39.2°F) is fine');
  r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '7', initials: 'A' } });
  assert.equal(r.status, 422, '7°C (44.6°F) is out of range');
  assert.match(r.text, /value="7"/, 'form keeps what the user typed');
  r = await s.req(`/k/${k}/log/cook`, { method: 'POST', form: { item: 'Chicken', category: 'poultry', temp: '74', initials: 'A' } });
  assert.equal(r.status, 303, '74°C = 165.2°F meets 165°F');
  r = await s.req(`/k/${k}/log/cook`, { method: 'POST', form: { item: 'Chicken', category: 'poultry', temp: '73', initials: 'A' } });
  assert.equal(r.status, 422, '73°C = 163.4°F is under 165°F');
  const rep = await s.req('/app/report');
  assert.match(rep.text, /<td>4°C<\/td>/);
  assert.match(rep.text, /<td>74°C<\/td>/);
});

test('onboarding checklist tracks progress and disappears when done', async () => {
  const s = await start();
  const { k, dash } = await signup(s);
  assert.match(dash.text, /Get set up \(0\/4\)/);
  await s.req('/app/poster');
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '38', initials: 'A' } });
  assert.match((await s.req('/app')).text, /Get set up \(2\/4\)/);
  await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Soup', temp: '140', initials: 'A' } });
  await s.req('/app/report');
  assert.doesNotMatch((await s.req('/app')).text, /Get set up/);
});

test('offline sync: JSON responses, dedupe by client id, backdated time, 12-hour cap', async () => {
  const s = await start();
  const { k } = await signup(s);
  const syncPost = async (form) => {
    const r = await fetch(s.base + `/k/${k}/log/cold_hold`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-templog-sync': '1' }, body: new URLSearchParams(form).toString() });
    return { status: r.status, body: await r.json() };
  };
  const now = Date.UTC(2026, 11, 11, 15);
  let r = await syncPost({ item: 'Salsa', temp: '39', initials: 'A', client_id: 'abc12345-xyz', recorded_at: String(now - 3 * 3600_000) });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  r = await syncPost({ item: 'Salsa', temp: '39', initials: 'A', client_id: 'abc12345-xyz', recorded_at: String(now - 3 * 3600_000) });
  assert.equal(r.body.duplicate, true);
  r = await syncPost({ item: 'Salsa', temp: '50', initials: 'A', client_id: 'abc12345-two' });
  assert.equal(r.status, 422);
  assert.match(r.body.error, /corrective action/);
  r = await syncPost({ item: 'Salsa', temp: '39', initials: 'A', client_id: 'abc12345-old', recorded_at: String(now - 13 * 3600_000) });
  assert.equal(r.status, 422);
  r = await syncPost({ item: '', temp: '39', initials: 'A', client_id: 'abc12345-bad' });
  assert.equal(r.status, 400);
  // normal (non-sync) double submit with the same client id saves once
  await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Rice', temp: '38', initials: 'B', client_id: 'dbl-click-1' } });
  await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Rice', temp: '38', initials: 'B', client_id: 'dbl-click-1' } });
  const rep = await s.req('/app/report');
  assert.match(rep.text, /2 log entries/);
  assert.match(rep.text, /offline, synced/);
  assert.match(rep.text, /Dec 11, 6:00\s?AM/); // taken 3 h before 9:00 AM Chicago
});

test('week at a glance grid', async () => {
  const s = await start();
  const { k } = await signup(s);
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '38', initials: 'A' } });
  await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '50', initials: 'A', corrective_action: 'Called for repair' } });
  const r = await s.req('/app/week');
  assert.equal(r.status, 200);
  assert.match(r.text, /Week at a glance/);
  assert.match(r.text, /<td class="cell fail">2<\/td>/);
  assert.match(r.text, /<td class="cell missing">0<\/td>/);
  assert.match(r.text, /start=2026-11-28/); // previous week link (week ending today Dec 11)
});

test('offline sync for cooling readings and cleaning', async () => {
  const s = await start();
  const { k } = await signup(s);
  const now = Date.UTC(2026, 11, 11, 15);
  const sp = async (path, form) => {
    const r = await fetch(s.base + path, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-templog-sync': '1' }, body: new URLSearchParams(form).toString() });
    return { status: r.status, body: await r.json() };
  };
  // batch started 3 h ago (clock moved forward)
  let r = await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Stock', temp: '150', initials: 'A' } });
  const path = r.location;
  s.advance(3 * 3600_000);
  // offline reading taken 1.5 h after start: stage 1 met in time even though it syncs later
  r = await sp(path, { temp: '65', initials: 'A', client_id: 'cool-read-1', recorded_at: String(now + 1.5 * 3600_000) });
  assert.equal(r.status, 200);
  r = await sp(path, { temp: '65', initials: 'A', client_id: 'cool-read-1', recorded_at: String(now + 1.5 * 3600_000) });
  assert.equal(r.body.duplicate, true);
  r = await sp(path, { temp: '60', initials: 'A', client_id: 'cool-read-0', recorded_at: String(now - 3600_000) });
  assert.equal(r.status, 422, 'before batch start');
  r = await sp(path, { temp: '40', initials: 'A', client_id: 'cool-read-2', recorded_at: String(now + 2.9 * 3600_000) });
  assert.equal(r.status, 200);
  assert.match(r.body.redirect, new RegExp(`/k/${k}$`), 'batch done');
  r = await sp(path, { temp: '39', initials: 'A', client_id: 'cool-read-3' });
  assert.equal(r.status, 409, 'closed batch');
  let page = await s.req(path);
  assert.match(page.text, /DONE/);
  // cleaning: two tasks, replayed twice, saved once each
  const cl = await s.req(`/k/${k}/cleaning`);
  const tasks = [...cl.text.matchAll(/name="task" value="([^"]+)"/g)].slice(0, 2).map((m) => m[1]);
  const body = new URLSearchParams([['task', tasks[0]], ['task', tasks[1]], ['initials', 'B'], ['client_id', 'clean-abc-1'], ['recorded_at', String(now + 3600_000)]]).toString();
  for (let i = 0; i < 2; i++) {
    const x = await fetch(s.base + `/k/${k}/cleaning`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-templog-sync': '1' }, body });
    assert.equal(x.status, 200);
  }
  const rep = await s.req('/app/report');
  assert.match(rep.text, /2 log entries/);
});

test('settings: extra alert emails validated', async () => {
  const s = await start();
  await signup(s);
  await s.req('/app/settings', { method: 'POST', form: { units: 'F', alerts: '1', alert_emails: 'Chef@Example.com, sous@example.com' } });
  let dash = await s.req('/app');
  assert.match(dash.text, /value="chef@example.com, sous@example.com"/);
  await s.req('/app/settings', { method: 'POST', form: { units: 'F', alerts: '1', alert_emails: 'nope' } });
  dash = await s.req('/app');
  assert.match(dash.text, /Not a valid email: nope/);
});

test('report has per-unit summary; kitchen home shows next cooling reading; OG tags', async () => {
  const s = await start();
  const { k } = await signup(s);
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  for (const temp of ['36', '39', '44']) await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp, initials: 'A', corrective_action: 'Called for repair' } });
  const rep = await s.req('/app/report');
  assert.match(rep.text, /<td>Walk-in cooler<\/td><td>3<\/td><td>36°F<\/td><td>44°F<\/td><td>1 \(1 with corrective action\)<\/td>/);
  await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Beans', temp: '140', initials: 'A' } });
  let home = await s.req(`/k/${k}`);
  assert.match(home.text, /Next reading by <b>10:00\s?AM<\/b>/);
  s.advance(61 * 60_000);
  home = await s.req(`/k/${k}`);
  assert.match(home.text, /Reading due now/);
  const land = await s.req('/');
  assert.match(land.text, /property="og:title"/);
});

test('Spanish staff pages: toggle, labels, translated errors; records stay English', async () => {
  const s = await start();
  const { k } = await signup(s);
  let r = await s.req(`/k/${k}/lang?to=es&back=/log/cold_hold`);
  assert.equal(r.status, 303);
  assert.match(r.location, new RegExp(`/k/${k}/log/cold_hold$`));
  r = await s.req(`/k/${k}`);
  assert.match(r.text, /<html lang="es">/);
  assert.match(r.text, /Empezar enfriamiento/);
  assert.match(r.text, /SIN REVISAR/);
  assert.match(r.text, />English</);
  r = await s.req(`/k/${k}/log/cold_hold`);
  assert.match(r.text, /Tus iniciales/);
  assert.match(r.text, /data-lang="es"/);
  r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '50', initials: 'A' } });
  assert.equal(r.status, 422);
  assert.match(r.text, /Fuera de rango: anota una acción correctiva/);
  assert.match(r.text, /<option value="Discarded" >La tiré<\/option>|<option value="Discarded">La tiré<\/option>/);
  r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '50', initials: 'A', corrective_action: 'Discarded' } });
  assert.equal(r.status, 303);
  const rep = await s.req('/app/report');
  assert.match(rep.text, /<td>Discarded/);
  assert.match(rep.text, /Above 41°F cold holding limit|OUT OF RANGE/);
  // open redirect guard
  r = await s.req(`/k/${k}/lang?to=en&back=//evil.example`);
  assert.match(r.location, new RegExp(`/k/${k}$`));
});

test('report lists days with no cooler/freezer reading (from signup up to today only)', async () => {
  const s = await start();
  const { k } = await signup(s);
  const form = (await s.req(`/k/${k}/log/equipment`)).text;
  const ids = [...form.matchAll(/<option value="(\d+)" data-kind="(cooler|freezer)"/g)].map((m) => m[1]);
  for (const id of ids) await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: id, temp: '30', initials: 'A' } });
  let rep = await s.req('/app/report');
  assert.match(rep.text, /Every cooler and freezer has at least one reading/);
  s.advance(2 * 86400_000); // Dec 13; Dec 12 skipped, Dec 13 only one unit checked
  await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: ids[0], temp: '38', initials: 'A' } });
  rep = await s.req('/app/report?from=2026-12-01&to=2026-12-31');
  assert.match(rep.text, /Days with no reading/);
  assert.match(rep.text, /<td>2026-12-12<\/td><td>Walk-in cooler, Reach-in cooler, Freezer<\/td>/);
  assert.match(rep.text, /<td>2026-12-13<\/td><td>Reach-in cooler, Freezer<\/td>/);
  assert.doesNotMatch(rep.text, /2026-12-10|2026-12-14/);
});

test('Spanish printable logs: lang, hreflang, sitemap, index', async () => {
  const s = await start();
  const r = await s.req('/logs/registro-enfriamiento');
  assert.match(r.text, /<html lang="es">/);
  assert.match(r.text, /hreflang="en" href="[^"]+\/logs\/cooling-log"/);
  assert.match(r.text, /135°F → 70°F en 2 horas/);
  assert.match((await s.req('/sitemap.xml')).text, /registro-temperatura-alimentos/);
  assert.match((await s.req('/free-logs')).text, /En español/);
});

test('hardening: bad Host header, CSV formulas, login attempts limited', async () => {
  const s = await start();
  const { k } = await signup(s);
  // Host header with markup is not reflected
  const http = await import('node:http');
  const body = await new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port: s.app.server.address().port, path: '/logs/registro-enfriamiento', headers: { host: 'x"><script>alert(1)</script>' } }, (res) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve(d)); });
    r.end();
  });
  assert.doesNotMatch(body, /<script>alert/);
  // CSV formula neutralised, negative temps untouched
  await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: '=HYPERLINK("http://x")', temp: '38', initials: 'A' } });
  const fz = /<option value="(\d+)" data-kind="freezer"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: fz, temp: '-5', initials: 'A' } });
  const csv = (await s.req('/app/report.csv')).text;
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.match(csv, /,-5°F,/);
  // login limit
  await s.req('/logout', { method: 'POST', form: {} });
  for (let i = 0; i < 10; i++) await s.req('/login', { method: 'POST', form: { email: 'rosa@example.com', password: 'wrong-pass' } });
  const r = await s.req('/login', { method: 'POST', form: { email: 'rosa@example.com', password: 'secret123' } });
  assert.equal(r.status, 400);
  assert.match(r.text, /Too many attempts/);
});

test('TRUST_PROXY: rate limit keys on forwarded client IP', async () => {
  const s = await start({ env: { TRUST_PROXY: '1' } });
  const hit = (ip) => fetch(`${s.base}/k/NOPE0000`, { headers: { 'x-forwarded-for': `9.9.9.9, ${ip}` } }).then((r) => r.status);
  for (let i = 0; i < 30; i++) await hit('1.1.1.1');
  assert.equal(await hit('1.1.1.1'), 429);
  assert.equal(await hit('2.2.2.2'), 404, 'other clients behind the same proxy are not blocked');
});

test('review fixes over HTTP: whitespace temps rejected, cooling reading range, ambient hot food refused', async () => {
  const s = await start();
  const { k } = await signup(s);
  let r = await s.req(`/k/${k}/log/cold_hold`, { method: 'POST', form: { item: 'Salsa', temp: '   ', initials: 'A' } });
  assert.equal(r.status, 400);
  r = await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Soup', temp: '180', ambient: '1', initials: 'A' } });
  assert.equal(r.status, 400);
  assert.match(r.text, /Room-temperature mode/);
  r = await s.req(`/k/${k}/cooling/new`, { method: 'POST', form: { item: 'Soup', temp: '180', initials: 'A' } });
  const path = r.location;
  for (const temp of [' ', '-1000', '0x10']) {
    r = await s.req(path, { method: 'POST', form: { temp, initials: 'A' } });
    assert.equal(r.status, 400, temp);
  }
  assert.match((await s.req(path)).text, /COOLING/, 'batch still open');
});
