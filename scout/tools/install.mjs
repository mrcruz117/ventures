import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function snippet(brief, { endpoint = '/e', send = '' } = {}) {
  const cfg = JSON.stringify({ product: brief.id, endpoint, hooks: brief.hooks || [] }).replace(/</g, '\\u003c');
  const tracker = fs.readFileSync(path.join(ROOT, 'tracker/rw.js'), 'utf8');
  return `<script>window.RW=${cfg};${send ? `window.RW.send=${send};` : ''}</script><script>${tracker}</script>`;
}

export function install(siteDir, outDir, brief, opts = {}) {
  const tag = snippet(brief, opts);
  let n = 0;
  const walk = (src, dst) => {
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      const a = path.join(src, f), b = path.join(dst, f);
      if (fs.statSync(a).isDirectory()) walk(a, b);
      else if (f.endsWith('.html')) {
        let h = fs.readFileSync(a, 'utf8').replace(/<script>window\.RW=[\s\S]*?<\/script><script>\(function \(w, d\)[\s\S]*?<\/script>/, '');
        if (!/<\/head>/i.test(h)) throw new Error(`${a}: no </head>`);
        h = h.replace(/<\/head>/i, tag + '</head>');
        fs.writeFileSync(b, h);
        n++;
      } else fs.copyFileSync(a, b);
    }
  };
  walk(siteDir, outDir);
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [site, out, product, endpoint] = process.argv.slice(2);
  if (!site || !out || !product) { console.error('usage: node tools/install.mjs <site dir> <out dir> <product> [collector url]'); process.exit(2); }
  const brief = JSON.parse(fs.readFileSync(path.join(ROOT, 'products', product, 'brief.json'), 'utf8'));
  const n = install(site, out, brief, { endpoint: endpoint ? endpoint.replace(/\/$/, '') + '/e' : '/e' });
  console.log(`tracked ${n} pages into ${out}`);
}
