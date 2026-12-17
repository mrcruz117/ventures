#!/usr/bin/env node
// Static half of the site for Cloudflare: the built public/ folder with the same rewrites the
// server applies (domain, legal links), written to static/. Run after scripts/build.ts.
import fs from 'node:fs';
import path from 'node:path';

interface DeploySiteConfig {
  url: string;
  supportEmail: string;
}

const HERE = path.join(import.meta.dirname, '..');
const site = JSON.parse(fs.readFileSync(path.join(HERE, 'deploy/site.json'), 'utf8')) as DeploySiteConfig;
process.env.PUBLIC_URL = process.env.PUBLIC_URL || site.url;
process.env.SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || site.supportEmail;
const { rewrite } = await import('../src/static.ts');
const SRC = path.join(HERE, 'public');
const OUT = path.join(HERE, 'static');
fs.rmSync(OUT, { recursive: true, force: true });
let n = 0;
(function walk(d: string): void {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const o = path.join(OUT, path.relative(SRC, p));
    if (fs.statSync(p).isDirectory()) { walk(p); continue; }
    fs.mkdirSync(path.dirname(o), { recursive: true });
    if (/\.(html|xml|txt)$/.test(f)) fs.writeFileSync(o, rewrite(fs.readFileSync(p, 'utf8')));
    else fs.copyFileSync(p, o);
    n++;
  }
})(SRC);
console.log(`static: ${n} files in ${OUT}`);
