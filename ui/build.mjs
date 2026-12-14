// Bundle a client's system into one self-contained HTML file.
import fs from 'fs';
import { build } from 'esbuild';
const dir = process.argv[2]; const out = process.argv[3];
const spec = JSON.parse(fs.readFileSync(dir + '/system.json', 'utf8'));
const files = {}; for (const im of spec.imports) files[im.file] = fs.readFileSync(dir + '/files/' + im.file, 'utf8');
const r = await build({ entryPoints: ['/home/user/studio/ui/app.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' });
const js = r.outputFiles[0].text;
const css = fs.readFileSync('/home/user/studio/ui/style.css', 'utf8');
const logo = `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="#fff"/><path d="M5 16c3-3 6-3 9 0s6 3 9 0" stroke="${spec.app.brand}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M7 11c2.3-2 4.7-2 7 0s4.7 2 7 0" stroke="${spec.app.accent}" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;
const intake = JSON.parse(fs.readFileSync(dir + '/intake-spec.json', 'utf8'));
const tickets = JSON.parse(fs.readFileSync(dir + '/tickets.json', 'utf8'));
const replay = JSON.parse(fs.readFileSync(dir + '/intake-replay.json', 'utf8'));
const tests = JSON.parse(fs.readFileSync(dir + '/test-results.json', 'utf8'));
const trace = { turns: replay.length, rules: intake.rules.map((r) => ({ id: r.id, rule: r.rule, by: r.said_by })), tickets: tickets.length, tests: tests.results.map((t) => ({ name: t.name, ok: t.ok })) };
const boot = { trace, spec, files, today: process.env.TODAY || '2026-12-14', version: Date.now() % 100000 | 0, logo, startUser: spec.users[0].id };
const json = JSON.stringify(boot).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${spec.app.name}</title>
<meta name="claude:search" content="A working sample business system built by Studio for a made-up Miami restaurant group: catering events with deposits, approvals and kitchen sign-off, menu food-cost tracking, inventory par levels and transfers, with a different view for each role. Imported from the restaurant's own messy spreadsheets.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap">
<style>${css}</style></head><body><div id="dev"><header id="hdr"></header><main id="main"></main><nav id="tabs"></nav><div id="sheet" class="sheet"></div><div id="toast" class="toast" role="status"></div></div>
<script>window.__STUDIO__=${json}</script><script>${js}</script></body></html>`;
fs.mkdirSync(out.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(0) + ' KB');
