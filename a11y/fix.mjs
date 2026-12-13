#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { writeFileSync, mkdirSync, rmSync, existsSync, cpSync, renameSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { audit } from './src/audit.js';
import { autofix } from './src/autofix.js';
import { reflowFixes } from './src/reflowfix.js';
import { renderReport } from './src/report.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const srcArg = opt('--src');
const src = srcArg ? resolve(srcArg) : '';
const out = resolve(opt('--out', 'fixed'));
const pages = Number(opt('--pages', 8));
const rounds = Number(opt('--rounds', 3));
const name = opt('--name');
const useAgent = args.includes('--agent');
if (!src || !existsSync(src)) { console.error('usage: node fix.mjs --src ./static-site [--out fixed] [--pages 8] [--rounds 3] [--name Product] [--agent]'); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
function serve(dir) {
  const s = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(dir, p);
    try { if (!f.startsWith(dir) || !(await stat(f)).isFile()) throw 0; res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => { s.closeAllConnections(); s.close(); } })));
}
const failing = (r) => r.criteria.filter((c) => /Does Not|Partially/.test(c.status));
const quiet = () => {};

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'before'), { recursive: true });
let site = await serve(src);
const before = await audit(site.url, { maxPages: pages, outDir: join(out, 'before'), log: quiet });
site.close();
writeFileSync(join(out, 'before', 'audit.json'), JSON.stringify(before, null, 2));
writeFileSync(join(out, 'before', 'index.html'), renderReport(before, { product: name }));
console.log(`Before: ${failing(before).length} criteria failing`);

const code = join(out, 'site');
const applied = [];
let last = before, left = [];
const touched = new Set();
let reflowed = false;
const score = (a) => [failing(a).length, a.findings.filter((f) => f.outcome === 'fail').length];
const worse = (a, b) => { const [x, y] = [score(a), score(b)]; return x[0] > y[0] || (x[0] === y[0] && x[1] > y[1]); };
const reaudit = async () => { const s = await serve(code); try { mkdirSync(join(out, 'after'), { recursive: true }); return await audit(s.url, { maxPages: pages, outDir: join(out, 'after'), log: quiet }); } finally { s.close(); } };
for (let r = 1; r <= rounds; r++) {
  const snap = `${code}.prev`;
  if (r > 1) { rmSync(snap, { recursive: true, force: true }); cpSync(code, snap, { recursive: true }); }
  const prevLeft = left;
  let reflow = null;
  const narrow = [...new Set(last.findings.filter((f) => f.outcome === 'fail' && (f.c === '1.4.10' || f.c === '1.4.4')).map((f) => f.url))];
  if (narrow.length && !reflowed) {
    const s = await serve(r === 1 ? src : code);
    try { reflow = await reflowFixes(narrow.map((u) => new URL(new URL(u).pathname, s.url).href)); } finally { s.close(); }
    reflowed = true;
  }
  const res = autofix(last, r === 1 ? src : code, code, { touched, reflow });
  left = res.left;
  console.log(`Round ${r}: ${res.applied.length} fixes`);
  if (!res.applied.length) break;
  const next = await reaudit();
  console.log(`  re-audit: ${failing(next).length} criteria failing`);
  if (r > 1 && worse(next, last)) {
    rmSync(code, { recursive: true, force: true });
    renameSync(snap, code);
    console.log(`  round ${r} made things worse; undone`);
    left = prevLeft;
    last = await reaudit();
    break;
  }
  applied.push(...res.applied.map((a) => ({ ...a, round: r })));
  last = next;
}
rmSync(`${code}.prev`, { recursive: true, force: true });
let agent;
if (useAgent && failing(last).length) {
  const { fixWithAgent } = await import('./src/fixagent.js');
  console.log('Agent pass: handing the remaining failures to the coding agent');
    agent = await fixWithAgent({ root: code, audit: last, reaudit, log: console.log });
  last = await reaudit();
  console.log(`  after agent: ${failing(last).length} criteria failing`);
  if (agent.summary) console.log(agent.summary.split('\n').map((l) => `  ${l}`).join('\n'));
}
writeFileSync(join(out, 'after', 'audit.json'), JSON.stringify(last, null, 2));
writeFileSync(join(out, 'after', 'index.html'), renderReport(last, { product: name }));
let patch = '';
try { execFileSync('git', ['diff', '--no-index', '--no-color', src, code], { encoding: 'utf8', maxBuffer: 64e6 }); } catch (e) { patch = e.stdout || ''; }
patch = patch.split(src).join('a').split(code).join('b');
writeFileSync(join(out, 'fixes.patch'), patch);
writeFileSync(join(out, 'fixes.json'), JSON.stringify({ before: failing(before).map((c) => c.id), after: failing(last).map((c) => c.id), applied, left, agent: agent ? { summary: agent.summary, edits: agent.edits } : undefined }, null, 2));
const gone = failing(before).filter((c) => !failing(last).some((x) => x.id === c.id));
console.log(`After: ${failing(last).length} criteria failing (was ${failing(before).length}). Now passing or to confirm: ${gone.map((c) => c.id).join(', ') || 'none'}`);
console.log(`Patch: ${join(out, 'fixes.patch')} (${patch.split('\n').filter((l) => /^[+-][^+-]/.test(l)).length} changed lines)`);
