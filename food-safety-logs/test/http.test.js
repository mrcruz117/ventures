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
  for (const p of ['/', '/free-logs', '/guides', '/logs/cooling-log', '/logs/food-temperature-log', '/guides/safe-holding-temperatures', '/sitemap.xml', '/robots.txt', '/terms', '/privacy', '/manifest.webmanifest', '/icon.svg', '/logs/receiving-log', '/guides/thermometer-calibration', '/guides/time-as-public-health-control', '/guides/food-truck-health-inspection-checklist', '/guides/date-marking-7-day-rule', '/guides/catering-food-transport-temperatures', '/style.css', '/rules.js', '/form.js']) {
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
  await s.req('/app/limits', { method: 'POST', form: { coldMax: '45', hotMin: '135', freezerMax: '0' } });
  let dash = await s.req('/app');
  assert.match(dash.text, /Reset to Food Code defaults/);
  assert.match(dash.text, /Not checked yet today: Walk-in cooler, Reach-in cooler, Freezer/);
  const unit = /<option value="(\d+)" data-kind="cooler"/.exec((await s.req(`/k/${k}/log/equipment`)).text)[1];
  let r = await s.req(`/k/${k}/log/equipment`, { method: 'POST', form: { equipment_id: unit, temp: '44', initials: 'A' } });
  assert.equal(r.status, 303, '44°F accepted under local 45°F limit');
  const rep = await s.req('/app/report');
  assert.match(rep.text, /Local limit set by owner/);
  r = await s.req('/app/limits', { method: 'POST', form: { coldMax: '60' } });
  assert.equal(r.status, 303);
  dash = await s.req('/app');
  assert.match(dash.text, /between 32 and 45/);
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
