import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackerJs } from '../tracker/bundle.ts';
import type { Brief } from '../core/types.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

export interface SnippetOpts { endpoint?: string; send?: string }

export function snippet(brief: Pick<Brief, 'id' | 'hooks'>, { endpoint = '/e', send = '' }: SnippetOpts = {}): string {
  const cfg = JSON.stringify({ product: brief.id, endpoint, hooks: brief.hooks || [] }).replace(/</g, '\\u003c');
  return `<script>window.RW=${cfg};${send ? `window.RW.send=${send};` : ''}</script><script>${trackerJs().replace(/<\/script/gi, '<\\/script')}</script>`;
}

export function install(siteDir: string, outDir: string, brief: Pick<Brief, 'id' | 'hooks'>, opts: SnippetOpts = {}): number {
  const tag = snippet(brief, opts);
  let n = 0;
  const walk = (src: string, dst: string) => {
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      const a = path.join(src, f), b = path.join(dst, f);
      if (fs.statSync(a).isDirectory()) walk(a, b);
      else if (f.endsWith('.html')) {
        let h = fs.readFileSync(a, 'utf8').replace(/<script>window\.RW=[\s\S]*?<\/script><script>[\s\S]*?<\/script>/, '');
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
  if (!site || !out || !product) { console.error('usage: node tools/install.ts <site dir> <out dir> <product> [collector url]'); process.exit(2); }
  const brief = JSON.parse(fs.readFileSync(path.join(ROOT, 'products', product, 'brief.json'), 'utf8')) as Brief;
  const n = install(site, out, brief, { endpoint: endpoint ? endpoint.replace(/\/$/, '') + '/e' : '/e' });
  console.log(`tracked ${n} pages into ${out}`);
}
