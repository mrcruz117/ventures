import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { backupDb } from '../scripts/backup.mjs';
import { verifyBackup } from '../scripts/verify-backup.mjs';

test('online backup of a live database restores and passes smoke checks', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coi-bk-'));
  const dbPath = path.join(dir, 'live.db');
  const db = openDb(dbPath);
  const server = http.createServer(createApp({ db }));
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const su = await fetch(base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gc@example.com', password: 'longenough' }) });
    const cookie = su.headers.get('set-cookie').split(';')[0];
    const v = await (await fetch(base + '/api/vendors', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Backed Up' }) })).json();
    await fetch(`${base}/api/vendors/${v.id}/certs`, { method: 'POST', headers: { cookie, 'content-type': 'application/pdf' }, body: fs.readFileSync(new URL('./fixtures/good.pdf', import.meta.url)) });
    assert.deepEqual(await (await fetch(base + '/healthz')).json(), { ok: true });
    const file = await backupDb(dbPath, path.join(dir, 'backups'));   // while the app is running
    const r = await verifyBackup(file);
    assert.equal(r.ok, true);
    assert.deepEqual([r.integrity, r.accounts, r.users, r.vendors, r.certs, r.pdfsReadable], ['ok', 1, 1, 1, 1, 1]);
  } finally { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
