// Regenerates the product screenshots on the landing page (public/shot-*.jpg)
// from the real app with sample data. Run: node --no-warnings e2e/marketing-shots.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/server.js';
import { openDb } from '../src/db.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const pub = fileURLToPath(new URL('../public/', import.meta.url));
const db = openDb(':memory:');
const server = http.createServer(createApp({ db, env: {} }));
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;

const company = db.createCompany({ name: 'Ramos Roofing LLC', trade: 'roofing' });
const m = db.createMeeting({ companyId: company.id, talkSlug: 'roofing-fall-protection', date: '2026-12-14', site: '412 Oak St reroof', leader: 'Luis Ramos' });
const browser = await chromium.launch();

// Draw a few signatures through a real canvas so they look real.
const sigPage = await browser.newPage();
const signatures = await sigPage.evaluate(() => {
  const draw = (seed) => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 90;
    const x = c.getContext('2d'); x.lineWidth = 2.2; x.lineCap = 'round'; x.strokeStyle = '#111'; x.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, px = 15 + t * 260;
      const py = 50 + Math.sin(t * (9 + seed) + seed) * (18 - seed * 2) * Math.cos(t * 3);
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke(); return c.toDataURL('image/png');
  };
  return [draw(1), draw(2), draw(3)];
});
[['José Pérez', 'es'], ['Mike Daley', 'en'], ['Hugo Martínez', 'es']].forEach(([name, lang], i) => db.addSignature({ meetingId: m.id, name, lang, signature: signatures[i] }));

// Crew phone screen, in Spanish.
const phone = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 });
const p = await phone.newPage();
await p.goto(`${base}/s/${m.sign_code}?lang=es`);
await p.evaluate(() => window.scrollTo(0, 0));
await p.screenshot({ path: pub + 'shot-phone.jpg', type: 'jpeg', quality: 72 });

// Printed record: attendance table.
const desk = await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
await desk.addCookies([{ name: 'ct_admin', value: company.admin_token, url: base }]);
const d = await desk.newPage();
await d.goto(`${base}/app/meetings/${m.id}/record`);
const h = await d.locator('h2.pb').first().boundingBox();
const tbl = await d.locator('table.signs').boundingBox();
await d.screenshot({ path: pub + 'shot-record.jpg', type: 'jpeg', quality: 72, fullPage: true, clip: { x: tbl.x - 12, y: h.y - 12, width: tbl.width + 24, height: tbl.y + tbl.height - h.y + 24 } });

await browser.close();
server.close();
console.log('wrote public/shot-phone.jpg and public/shot-record.jpg');
