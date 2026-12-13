import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { audit } from '../src/audit.js';

const CSP = { 'content-security-policy': "script-src 'self'; default-src 'self'", 'content-type': 'text/html' };
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><main>${body}</main></body></html>`;
let server, base;

before(async () => {
  server = createServer((req, res) => {
    const authed = (req.headers.cookie || '').includes('sid=ok');
    if (req.method === 'POST' && req.url === '/login') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const p = new URLSearchParams(body);
        if (p.get('email') === 'qa@example.com' && p.get('password') === 'pw-123456') res.writeHead(303, { 'set-cookie': 'sid=ok; Path=/', location: '/app' }).end();
        else res.writeHead(200, CSP).end(page('Log in', '<p>Wrong password</p>'));
      });
      return;
    }
    if (req.url === '/login') return res.writeHead(200, CSP).end(page('Log in', '<form method="post" action="/login"><label>Company <input name="company"></label><label>Email <input type="email" name="email" autocomplete="username"></label><label>Password <input type="password" name="password" autocomplete="current-password"></label><button>Log in</button></form>'));
    if (!authed) return res.writeHead(302, { location: '/login' }).end();
    if (req.url === '/app') return res.writeHead(200, CSP).end(page('Dashboard', '<h1>Dashboard</h1><img src="/x.gif"><a href="/app/settings">Settings</a> <a href="/logout">Log out</a> <a href="/api/export.csv">Export</a>'));
    if (req.url === '/app/settings') return res.writeHead(200, CSP).end(page('Settings', '<h1>Settings</h1><a href="/app">Dashboard</a>'));
    if (req.url === '/logout') { res.writeHead(302, { 'set-cookie': 'sid=; Max-Age=0; Path=/', location: '/login' }).end(); return; }
    res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('logs in, audits pages behind the login despite a strict CSP, and never follows logout or export', async () => {
  const out = mkdtempSync(join(tmpdir(), 'a11y-login-'));
  const r = await audit(`${base}/app`, { auth: { url: `${base}/login`, user: 'qa@example.com', pass: 'pw-123456' }, outDir: out, shots: false, maxPages: 5 });
  assert.deepEqual(r.pages.map((p) => new URL(p.url).pathname).sort(), ['/app', '/app/settings', '/login']);
  assert.notEqual(r.criteria.find((c) => c.id === '3.3.8').status, 'Not Applicable', 'the login page was audited');
  assert.match(r.criteria.find((c) => c.id === '1.1.1').status, /Support/, 'axe ran under CSP and found the missing alt');
  assert.notEqual(r.criteria.find((c) => c.id === '1.1.1').status, 'Supports');
});

test('a wrong password stops the audit with a clear error', async () => {
  const out = mkdtempSync(join(tmpdir(), 'a11y-login-'));
  await assert.rejects(audit(`${base}/app`, { auth: { url: `${base}/login`, user: 'qa@example.com', pass: 'nope' }, outDir: out, shots: false }), /login form/);
});
