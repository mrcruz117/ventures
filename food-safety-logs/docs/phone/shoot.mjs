// Phone screenshots for the overview page: seeds a fictional kitchen with sample data and captures
// 390x844 @2x JPEGs. Run: node --disable-warning=ExperimentalWarning food-safety-logs/docs/phone/shoot.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createApp } from '../../src/server.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = dirname(fileURLToPath(import.meta.url));
const H = 3600_000, M = 60_000;
let clock = Date.UTC(2026, 11, 11, 13, 0); // 7:00 AM Chicago, Fri Dec 11
const app = createApp({ now: () => clock });
await new Promise((r) => app.server.listen(0, r));
const base = `http://127.0.0.1:${app.server.address().port}`;
const db = app.db;

const { locationId } = db.createUser('owner@example.com', 'samplepass1', "Rosa's Taquería (sample)", 'America/Chicago', clock - 14 * 86400_000);
const loc = db.locationById(locationId);
const eq = Object.fromEntries(db.equipment(locationId).map((e) => [e.name, e]));
const add = (minsFrom7, e) => db.addEntry(locationId, { status: 'ok', ...e }, clock + minsFrom7 * M);
const cool = (t) => ({ status: t <= 41 ? 'ok' : 'fail', limit_text: '≤ 41°F (5°C)', cite: 'FDA Food Code 2022 §3-501.16(A)(2)' });
add(0, { type: 'cooler', equipment_id: eq['Walk-in cooler'].id, temp: 37, initials: 'JR', ...cool(37) });
add(2, { type: 'cooler', equipment_id: eq['Reach-in cooler'].id, temp: 44, initials: 'JR', ...cool(44), corrective_action: 'Door was open / just restocked, rechecked' });
add(32, { type: 'cooler', equipment_id: eq['Reach-in cooler'].id, temp: 39, initials: 'JR', ...cool(39) });
add(4, { type: 'freezer', equipment_id: eq.Freezer.id, temp: -2, initials: 'JR', limit_text: '≤ 0°F (-18°C) recommended', cite: 'FDA Food Code 2022 §3-501.11' });
add(45, { type: 'receive', item: 'Chicken thighs, 2 cases', category: 'cold', temp: 38, data: { supplier: 'Valley Foods' }, initials: 'MA', limit_text: '≤ 41°F (5°C)', cite: 'FDA Food Code 2022 §3-202.11(A)' });
add(60, { type: 'sanitizer', item: 'Bucket at prep line', data: { chemical: 'chlorine', ppm: 100, waterTemp: 72 }, initials: 'MA', limit_text: '50–200 ppm', cite: 'FDA Food Code 2022 §4-501.114(A)' });
add(150, { type: 'cook', item: 'Pollo asado', category: 'poultry', temp: 171, initials: 'LG', limit_text: '≥ 165°F (74°C), <1 second', cite: 'FDA Food Code 2022 §3-401.11(A)(3)' });
add(165, { type: 'hot_hold', item: 'Frijoles charros', temp: 152, initials: 'LG', limit_text: '≥ 135°F (57°C)', cite: 'FDA Food Code 2022 §3-501.16(A)(1)' });
add(170, { type: 'cold_hold', item: 'Pico de gallo', temp: 39, initials: 'LG', limit_text: '≤ 41°F (5°C)', cite: 'FDA Food Code 2022 §3-501.16(A)(2)' });
// Cooling batch started 11:00, readings at 11:45 and 12:20 (now 12:40, stage 1 due 1:00 PM)
const b = db.startCooling(locationId, { item: 'Consomé, 4-in hotel pan', ambient: false, startTemp: 148, initials: 'LG' }, clock + 240 * M);
db.addCoolingReading(b, 104, 'LG', clock + 285 * M);
db.addCoolingReading(b, 82, 'MA', clock + 320 * M);
clock += 340 * M; // 12:40 PM

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const k = `${base}/k/${loc.kitchen_token}`;
const shot = (n) => page.screenshot({ path: join(out, `${n}.jpg`), type: 'jpeg', quality: 80 });

// 1. Staff home on the kitchen phone
await page.goto(k);
await shot(1);

// 2. Logging a cooler reading that's out of range
await page.goto(`${k}/log/equipment`);
await page.selectOption('#unit', String(eq['Walk-in cooler'].id));
await page.fill('#temp', '45');
await page.fill('input[name=initials]', 'MA');
await page.waitForSelector('#verdict.fail');
await page.selectOption('#ca_select', 'Moved food to a working unit');
await page.evaluate(() => document.activeElement?.blur());
await shot(2);

// 3. Owner's inspection report
await ctx.addCookies([{ name: 'sid', value: db.createSession(loc.user_id, clock), url: base }]);
await page.goto(`${base}/app/report?from=2026-12-11&to=2026-12-11`);
await shot(3);

await browser.close();
app.server.closeAllConnections(); app.server.close();
console.log('saved 1.jpg 2.jpg 3.jpg in', out);
