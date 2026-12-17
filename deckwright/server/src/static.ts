import fs from 'node:fs';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import path from 'node:path';
import { DEFAULT_LOCAL_ORIGIN } from '../../domain.ts';
import { config, type Config } from './config.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};
const TEXT = new Set(['.html', '.xml', '.txt']);
const cache = new Map<string, Buffer>();

function legalLinks(supportEmail: string): string {
  const e = supportEmail.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  return `<p class="dw-legal" style="font-size:14px;margin-top:10px;overflow-wrap:anywhere"><a href="/terms">Terms of sale</a> · <a href="/refunds">Refunds and redraws</a> · <a href="/plan-disclaimer">What the plans are not</a> · <a href="/privacy">Privacy</a> · <a href="/pro">For deck builders</a> · <a href="mailto:${e}">${e}</a></p>`;
}

export function rewrite(s: string, cfg: Pick<Config, 'publicUrl' | 'supportEmail'> = config): string {
  if (cfg.publicUrl !== DEFAULT_LOCAL_ORIGIN) {
    s = s.split(DEFAULT_LOCAL_ORIGIN).join(cfg.publicUrl);
  }
  if (/<\/footer>/.test(s) && !s.includes('dw-legal')) {
    const i = s.lastIndexOf('<footer');
    const tail = i >= 0 ? s.slice(i) : s;
    const anchor = /^<footer\b[^>]*>\s*<div class="wrap">/.test(tail) ? /<\/div>\s*<\/footer>/ : /<\/footer>/;
    s = (i >= 0 ? s.slice(0, i) : '') + tail.replace(anchor, (m) => legalLinks(cfg.supportEmail) + m);
  }
  s = s.replace(/<p class="small">Pays for itself at the second deck in a month\. Monthly billing opens at launch\.<\/p>/, '<p class="small">Pays for itself at the second deck in a month.</p>');
  s = s.replace(/<a class="btn red" href="[^"]*">Try a set free<\/a>/, '<a class="btn red" href="/pro">Start the builder plan</a>');
  return s;
}

function resolve(urlPath: string): { f: string; st: fs.Stats } | null {
  let p: string;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes('\0')) return null;
  const root = config.publicDir;
  let f = path.normalize(path.join(root, p));
  if (!f.startsWith(root)) return null;
  try {
    let st = fs.statSync(f);
    if (st.isDirectory()) { f = path.join(f, 'index.html'); st = fs.statSync(f); }
    return { f, st };
  } catch {}
  try { const g = f + '.html'; const st = fs.statSync(g); if (st.isFile()) return { f: g, st }; } catch {}
  return null;
}

export function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const hit = resolve(url.pathname);
  if (!hit || path.basename(hit.f).startsWith('.')) {
    const nf = resolve('/404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(nf ? fs.readFileSync(nf.f) : '<h1>Not found</h1><p><a href="/">Deckwright home</a></p>');
    return;
  }
  const ext = path.extname(hit.f).toLowerCase();
  const headers: OutgoingHttpHeaders = {
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  };
  let body: Buffer | undefined;
  if (TEXT.has(ext)) {
    const k = hit.f + ':' + hit.st.mtimeMs;
    body = cache.get(k);
    if (!body) { body = Buffer.from(rewrite(fs.readFileSync(hit.f, 'utf8'))); cache.set(k, body); }
  } else body = fs.readFileSync(hit.f);
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
