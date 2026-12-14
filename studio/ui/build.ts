// Bundle a client's system into one self-contained HTML file.
import fs from 'node:fs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import type { Spec } from '../engine/types.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const [dir, out] = process.argv.slice(2);
const spec: Spec = JSON.parse(fs.readFileSync(dir + '/system.json', 'utf8'));
const files: Record<string, string> = {}; for (const im of spec.imports) files[im.file] = fs.readFileSync(dir + '/files/' + im.file, 'utf8');
const r = await build({ entryPoints: [ROOT + 'ui/app.ts'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' });
const js = r.outputFiles[0].text;
const shade = (hex: string, f: number) => '#' + hex.slice(1).match(/../g)!.map((x) => Math.round(parseInt(x, 16) * f).toString(16).padStart(2, '0')).join('');
const css = fs.readFileSync(ROOT + 'ui/style.css', 'utf8') + `:root{--brand:${spec.app.brand};--brand2:${shade(spec.app.brand!, 0.8)};--acc:${spec.app.accent}}`;
const LOGOS: Record<string, string> = {
  tooth: `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="#fff"/><path d="M9.6 7.5c-1.9 0-3.1 1.5-3.1 3.4 0 2.3 1.2 3.4 1.5 5.7.3 2 .8 4.4 2 4.4 1.4 0 1.2-3.6 3.4-3.6s2 3.6 3.4 3.6c1.2 0 1.7-2.4 2-4.4.3-2.3 1.5-3.4 1.5-5.7 0-1.9-1.2-3.4-3.1-3.4-1.5 0-2.3.8-3.8.8s-2.3-.8-3.8-.8z" fill="${spec.app.brand}"/><path d="M16.5 10.2c1 .2 1.6.9 1.7 1.9" stroke="${spec.app.accent}" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
};
const logo = LOGOS[spec.app.logo ?? ''] || `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="#fff"/><path d="M5 16c3-3 6-3 9 0s6 3 9 0" stroke="${spec.app.brand}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M7 11c2.3-2 4.7-2 7 0s4.7 2 7 0" stroke="${spec.app.accent}" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;
const intake: { rules: { id: string; rule: string; said_by: string }[] } = JSON.parse(fs.readFileSync(dir + '/intake-spec.json', 'utf8'));
const tickets: unknown[] = JSON.parse(fs.readFileSync(dir + '/tickets.json', 'utf8'));
const replay: unknown[] = JSON.parse(fs.readFileSync(dir + '/intake-replay.json', 'utf8'));
const tests: { results: { name: string; ok: boolean }[] } = JSON.parse(fs.readFileSync(dir + '/test-results.json', 'utf8'));
const trace = { turns: replay.length, rules: intake.rules.map((r) => ({ id: r.id, rule: r.rule, by: r.said_by })), tickets: tickets.length, tests: tests.results.map((t) => ({ name: t.name, ok: t.ok })) };
const boot = { trace, spec, files, today: process.env.TODAY || '2026-12-14', version: Date.now() % 100000 | 0, logo, startUser: spec.users[0].id };
const json = JSON.stringify(boot).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${spec.app.name}</title>
<meta name="claude:search" content="${(spec.app.description || 'A working sample business system built by Studio for a made-up Miami restaurant group: catering events with deposits, approvals and kitchen sign-off, menu food-cost tracking, inventory par levels and transfers, with a different view for each role. Imported from the restaurant\'s own messy spreadsheets.').replace(/"/g, '&quot;')}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap">
<style>${css}${spec.app.brand_dark ? `:root{--brand2:${spec.app.brand_dark}}` : ''}</style></head><body><div id="dev"><header id="hdr"></header><main id="main"></main><nav id="tabs"></nav><div id="sheet" class="sheet"></div><div id="toast" class="toast" role="status"></div></div>
<script>window.__STUDIO__=${json}</script><script>${js}</script></body></html>`;
fs.mkdirSync(out.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(0) + ' KB');
