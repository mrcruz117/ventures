import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handle, type Env } from './server.ts';

const ROOT = process.argv[2] ?? 'dist/site';
const PORT = Number(process.env['PORT'] ?? 8787);
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };

const env: Env = {};
for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'SITE_URL', 'PRICE_CENTS'] as const) {
  const v = process.env[k];
  if (v) env[k] = v;
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const init: RequestInit = { method: req.method ?? 'GET', headers: req.headers as Record<string, string> };
    if (chunks.length) init.body = Buffer.concat(chunks);
    const out = await handle(new Request(url, init), env);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(await out.text());
    return;
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, () => console.log(`owed on http://localhost:${PORT} (${env.STRIPE_SECRET_KEY ? 'payments on' : 'payments off'})`));
