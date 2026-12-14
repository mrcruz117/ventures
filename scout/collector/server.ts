import http from 'node:http';
import type { IncomingMessage } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { report, parseSpendCsv } from '../core/report.ts';
import { trackerJs } from '../tracker/bundle.ts';
import type { Brief, Spend, Touch, TrackEvent } from '../core/types.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const MAX_BODY = 4096;

export interface ServerOpts { dataDir: string; productsDir?: string; boardDir?: string; token?: string }
type Incoming = { p?: unknown; v?: unknown; s?: unknown; e?: unknown; u?: unknown; val?: unknown; touch?: Partial<Record<keyof Touch, unknown>> | null };

export function createServer({ dataDir, productsDir = path.join(ROOT, 'products'), boardDir = path.join(ROOT, 'demo/out'), token = '' }: ServerOpts): http.Server {
  fs.mkdirSync(dataDir, { recursive: true });
  const briefs = (): Record<string, Brief> => Object.fromEntries(fs.readdirSync(productsDir).filter((d) => fs.existsSync(path.join(productsDir, d, 'brief.json'))).map((d) => [d, JSON.parse(fs.readFileSync(path.join(productsDir, d, 'brief.json'), 'utf8')) as Brief]));
  const file = (p: string, kind: string) => path.join(dataDir, `${p}.${kind}`);
  const readEvents = (p: string): TrackEvent[] => fs.existsSync(file(p, 'jsonl')) ? fs.readFileSync(file(p, 'jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as TrackEvent) : [];
  const readSpend = (p: string): Spend => fs.existsSync(file(p, 'spend.json')) ? JSON.parse(fs.readFileSync(file(p, 'spend.json'), 'utf8')) as Spend : {};
  const authed = (req: IncomingMessage) => !token || req.headers.authorization === `Bearer ${token}` || new URL(req.url ?? '/', 'http://x').searchParams.get('key') === token;

  return http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const send = (code: number, body: unknown, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
      res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    const body = (limit: number, cb: (raw: string) => void) => {
      let buf = '';
      req.on('data', (c: Buffer) => { buf += c; if (buf.length > limit) req.destroy(); });
      req.on('end', () => cb(buf));
    };

    if (req.method === 'OPTIONS') return send(204, '');
    if (req.method === 'POST' && url.pathname === '/e') {
      return body(MAX_BODY, (raw) => {
        let ev: Incoming | null;
        try { ev = JSON.parse(raw) as Incoming | null; } catch { return send(400, { error: 'bad json' }); }
        const all = briefs();
        if (!ev || typeof ev.p !== 'string' || !all[ev.p]) return send(400, { error: 'unknown product' });
        if (typeof ev.v !== 'string' || typeof ev.s !== 'string' || typeof ev.e !== 'string') return send(400, { error: 'bad event' });
        const t: Touch | null = ev.touch && typeof ev.touch === 'object' ? { src: str(ev.touch.src), med: str(ev.touch.med), cmp: str(ev.touch.cmp), ad: str(ev.touch.ad) } : null;
        const clean: TrackEvent = { p: ev.p, v: str(ev.v), s: str(ev.s), e: str(ev.e), t: Date.now(), u: str(ev.u, 200), touch: t };
        if (typeof ev.val === 'number' && Number.isFinite(ev.val)) clean.val = ev.val;
        fs.appendFileSync(file(ev.p, 'jsonl'), JSON.stringify(clean) + '\n');
        send(204, '');
      });
    }
    if (url.pathname === '/rw.js') return send(200, trackerJs(), 'text/javascript');
    if (url.pathname.startsWith('/api/')) {
      if (!authed(req)) return send(401, { error: 'key required' });
      const all = briefs();
      if (url.pathname === '/api/products') return send(200, Object.values(all).map((b) => ({ id: b.id, name: b.name, url: b.url })));
      const p = url.searchParams.get('product') ?? '';
      const brief = all[p];
      if (!brief) return send(404, { error: 'unknown product' });
      if (req.method === 'GET' && url.pathname === '/api/report') {
        const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
        return send(200, { brief, report: report(readEvents(p), brief, { days, spend: readSpend(p) }) });
      }
      if (req.method === 'POST' && url.pathname === '/api/spend') {
        return body(1 << 20, (raw) => {
          try {
            const spend = parseSpendCsv(raw);
            fs.writeFileSync(file(p, 'spend.json'), JSON.stringify(spend));
            send(200, { ads: Object.keys(spend).length });
          } catch (e) { send(400, { error: e instanceof Error ? e.message : String(e) }); }
        });
      }
      return send(404, { error: 'not found' });
    }
    if (req.method === 'GET') {
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const f = path.join(boardDir, rel);
      if (f.startsWith(boardDir) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(200, fs.readFileSync(f), TYPES[path.extname(f)] || 'application/octet-stream');
    }
    send(404, { error: 'not found' });
  });
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const str = (x: unknown, n = 80): string => typeof x === 'string' ? x.slice(0, n) : '';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8787;
  createServer({ dataDir: process.env.RUNWAY_DATA || path.join(ROOT, 'data'), token: process.env.RUNWAY_KEY || '' }).listen(port, () => console.log(`runway on :${port}`));
}
