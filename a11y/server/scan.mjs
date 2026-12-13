#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { audit } from '../src/audit.js';
import { groupIssues } from '../src/report.js';
import { fixFor, RULE_TITLE, CHECK_TITLE } from '../src/fixes.js';

const here = dirname(fileURLToPath(import.meta.url));
const SITE = join(here, '..', 'site');
const DATA = process.env.SCAN_DATA || join(here, '..', '.scans');
const PORT = Number(process.env.PORT || 8088);
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE === '1';
const CONCURRENCY = Number(process.env.SCAN_CONCURRENCY || 2);
const PER_IP_PER_HOUR = Number(process.env.SCAN_PER_IP || 3);
const KEEP_MS = 24 * 3600e3;

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const jobs = new Map();
const queue = [];
const hits = new Map();
let running = 0;

export function privateAddress(ip) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
    const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return m ? privateAddress(m[1]) : false;
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

export async function checkTarget(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return { error: 'That doesn’t look like a web address.' }; }
  if (!['http:', 'https:'].includes(u.protocol)) return { error: 'Only http and https addresses can be scanned.' };
  if (u.username || u.password) return { error: 'Remove the username and password from the address.' };
  if (ALLOW_PRIVATE) return { url: u.href };
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(u.hostname)) return { error: 'That address isn’t reachable from the internet.' };
  let addrs;
  try { addrs = await lookup(u.hostname.replace(/^\[|\]$/g, ''), { all: true }); } catch { return { error: 'We couldn’t find that site. Check the address.' }; }
  if (!addrs.length || addrs.some((x) => privateAddress(x.address))) return { error: 'That address isn’t reachable from the internet.' };
  return { url: u.href };
}

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  hits.set(ip, list);
  if (list.length >= PER_IP_PER_HOUR) return true;
  list.push(now);
  return false;
}

export function summarize(res, id) {
  const issues = groupIssues(res.criteria).slice(0, 5).map((g) => {
    const shots = g.items.filter((f) => f.shot).slice(0, 2).map((f) => `/scans/${id}/${f.shot}`);
    const uniq = new Set(g.items.map((f) => f.where || f.what)).size;
    return {
      title: g.rule ? (RULE_TITLE[g.rule] || g.what) : g.items.length > 1 ? (CHECK_TITLE[g.c.id] || g.items[0].what) : g.items[0].what,
      criterion: `${g.c.id} ${g.c.name}`,
      level: g.c.level,
      count: uniq,
      fix: [...new Set(g.items.map(fixFor).filter(Boolean))].slice(0, 2).join(' '),
      ai: g.items.every((f) => f.judged),
      shots,
    };
  });
  const n = (s) => res.criteria.filter((c) => c.status === s).length;
  return {
    url: res.startUrl,
    failing: n('Does Not Support') + n('Partially Supports'),
    confirm: n('Needs review') + n('Not evaluated') + n('No failures found'),
    supports: n('Supports'),
    total: groupIssues(res.criteria).length,
    issues,
  };
}

async function pump() {
  while (running < CONCURRENCY && queue.length) {
    const job = queue.shift();
    running++;
    job.status = 'running';
    job.started = Date.now();
    const out = join(DATA, job.id);
    (async () => {
      try {
        await mkdir(out, { recursive: true });
        const res = await Promise.race([
          audit(job.url, { maxPages: 1, outDir: out, guard: ALLOW_PRIVATE ? undefined : privateAddress }),
          new Promise((_, no) => setTimeout(() => no(new Error('The scan took too long.')), 180e3)),
        ]);
        if (!res.pages.length) throw new Error('The page couldn’t be loaded. It may block automated browsers.');
        job.result = summarize(res, job.id);
        job.status = 'done';
      } catch (e) {
        job.status = 'error';
        job.error = /couldn|too long|blocked/.test(e.message) ? e.message : 'The page couldn’t be scanned. It may block automated browsers.';
      } finally {
        job.finished = Date.now();
        running--;
        pump();
      }
    })();
  }
}

function sweep() {
  const now = Date.now();
  for (const [id, j] of jobs) if (j.finished && now - j.finished > KEEP_MS) { jobs.delete(id); rm(join(DATA, id), { recursive: true, force: true }).catch(() => {}); }
}

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

async function readBody(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 4096) throw new Error('too large'); }
  return s;
}

export function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
  (async () => {
    if (req.method === 'POST' && u.pathname === '/api/scan') {
      let body;
      try { body = JSON.parse(await readBody(req) || '{}'); } catch { return send(res, 400, { error: 'Bad request.' }); }
      const t = await checkTarget(body.url);
      if (t.error) return send(res, 400, { error: t.error });
      if (limited(ip)) return send(res, 429, { error: 'You’ve run a few scans in the last hour. Try again later, or ask us for a full audit.' });
      if (queue.length >= 20) return send(res, 503, { error: 'Lots of scans are running. Try again in a few minutes.' });
      const id = randomBytes(9).toString('base64url');
      const job = { id, url: t.url, status: 'queued', created: Date.now() };
      jobs.set(id, job);
      queue.push(job);
      pump();
      return send(res, 202, { id });
    }
    let m = u.pathname.match(/^\/api\/scan\/([\w-]{12})$/);
    if (req.method === 'GET' && m) {
      const j = jobs.get(m[1]);
      if (!j) return send(res, 404, { error: 'Scan not found.' });
      return send(res, 200, { status: j.status, ahead: j.status === 'queued' ? queue.indexOf(j) : 0, error: j.error, result: j.result });
    }
    m = u.pathname.match(/^\/scans\/([\w-]{12})\/(shot-\d+-[\w-]+\.png)$/);
    if (req.method === 'GET' && m) {
      const f = join(DATA, m[1], m[2]);
      return existsSync(f) ? send(res, 200, await readFile(f), 'image/png') : send(res, 404, 'Not found', 'text/plain');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    let p = normalize(decodeURIComponent(u.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p.endsWith('/')) p += 'index.html';
    const f = join(SITE, p);
    if (!f.startsWith(SITE) || !existsSync(f)) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, await readFile(f), TYPES[extname(f)] || 'application/octet-stream');
  })().catch(() => send(res, 500, { error: 'Something went wrong.' }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(DATA, { recursive: true });
  setInterval(sweep, 600e3).unref();
  createServer(handler).listen(PORT, () => console.log(`Tabstop scan server on http://localhost:${PORT}`));
}
