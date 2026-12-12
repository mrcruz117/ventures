import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openDb } from '../src/db.js';
import { runBackup } from '../src/backup.js';

test('backup copies a live database, restores, and keeps the newest N', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'templog-bk-'));
  try {
    const dbPath = join(dir, 'live.sqlite');
    const db = openDb(dbPath);
    const { locationId } = db.createUser('a@b.co', 'secret123', 'Rosa', 'America/Chicago');
    db.addEntry(locationId, { type: 'cold_hold', item: 'Salsa', temp: 38, status: 'ok', initials: 'A' });
    const out = join(dir, 'bk');
    let file;
    for (let i = 0; i < 4; i++) file = await runBackup(dbPath, out, 3, new Date(Date.UTC(2026, 11, 12, i)));
    assert.equal(readdirSync(out).length, 3);
    const restored = openDb(file);
    assert.equal(restored.entries(locationId, 0, Date.now() + 1).length, 1);
    assert.ok(restored.login('a@b.co', 'secret123'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
