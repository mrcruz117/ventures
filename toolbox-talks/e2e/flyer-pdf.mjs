// Render the counter flyer to a one-page PDF for printing.
//   BASE_URL=https://yourdomain node --no-warnings e2e/flyer-pdf.mjs   -> dist/flyer.pdf
import { createRequire } from 'node:module';
import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/server.js';
import { openDb } from '../src/db.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = fileURLToPath(new URL('../dist/', import.meta.url));
mkdirSync(out, { recursive: true });
const server = http.createServer(createApp({ db: openDb(':memory:'), env: { BASE_URL: process.env.BASE_URL || 'https://example.com' } }));
await new Promise((r) => server.listen(0, r));
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${server.address().port}/flyer`);
await p.pdf({ path: out + 'flyer.pdf', format: 'Letter', printBackground: true, margin: { top: '0.5in', bottom: '0.5in', left: '0.6in', right: '0.6in' } });
await b.close(); server.close();
console.log('wrote dist/flyer.pdf');
