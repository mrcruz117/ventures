#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { audit } from './src/audit.js';
import { renderReport } from './src/report.js';
import { compare } from './src/compare.js';
import { readFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const out = opt('--out', 'report');
const pages = Number(opt('--pages', 8));
const product = opt('--name');
const version = opt('--product-version');
const contact = opt('--contact');
const description = opt('--description');
const loginUrl = opt('--login');
const user = opt('--user', process.env.AUDIT_USER);
const pass = opt('--pass', process.env.AUDIT_PASS);
const storageState = opt('--storage');
const baseline = opt('--baseline');
const failOnNew = args.includes('--fail-on-new') ? (args.splice(args.indexOf('--fail-on-new'), 1), true) : false;
const useJudge = args.includes('--judge') ? (args.splice(args.indexOf('--judge'), 1), true) : false;
const judge = useJudge ? (await import('./src/judge.js')).makeJudge() : undefined;
const auth = loginUrl ? { url: loginUrl, user, pass } : undefined;
const [url] = args;
if (!url) { console.error('usage: a11y-audit <url> [--out dir] [--pages n] [--name "Product" --product-version V --contact C --description D] [--login URL --user U --pass P | --storage state.json] [--judge] [--baseline old/audit.json [--fail-on-new]]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const res = await audit(url, { outDir: out, maxPages: pages, auth, storageState, judge, log: (m) => console.error(m) });
if (!res.pages.length) { console.error('No pages could be tested.'); process.exit(1); }
const diff = baseline && existsSync(baseline) ? compare(JSON.parse(readFileSync(baseline, 'utf8')), res) : undefined;
writeFileSync(join(out, 'audit.json'), JSON.stringify(res, null, 2));
writeFileSync(join(out, 'index.html'), renderReport(res, { product, version, contact, description, diff }));
const n = (s) => res.criteria.filter((c) => c.status === s).length;
console.log(`${n('Does Not Support') + n('Partially Supports')} failing · ${n('Supports')} supported · ${n('Needs review') + n('Not evaluated') + n('No failures found')} to confirm · ${n('Not Applicable')} n/a`);
console.log(`Report: ${join(out, 'index.html')}`);
if (diff) {
  console.log(`Since ${diff.since.slice(0, 10)}: ${diff.added.length} new failure${diff.added.length === 1 ? '' : 's'}, ${diff.fixed.length} fixed.`);
  for (const f of diff.added.slice(0, 20)) console.log(`  NEW ${f.c} ${f.what}${f.where ? ` (${f.where})` : ''}`);
  if (failOnNew && diff.added.length) process.exit(1);
}
