#!/usr/bin/env node
import path from 'node:path';
import { takeSnapshot } from '../src/backup.ts';
import { config } from '../src/config.ts';
import { open } from '../src/db.ts';

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const db = open(config.dataDir);
  try {
    await takeSnapshot(db);
  } catch (e: unknown) {
    console.error('[backup] snapshot failed:', e instanceof Error ? e.message : String(e));
    process.exit(1);
  } finally {
    db.close();
  }
}
