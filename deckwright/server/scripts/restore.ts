#!/usr/bin/env node
import path from 'node:path';
import { restoreSnapshot } from '../src/backup.ts';

function usage(): never {
  console.error('Usage: node --no-warnings scripts/restore.ts <snapshot-file|backup-dir|latest> <target-data-dir>');
  process.exit(2);
}

export function runCli(argv: string[]): void {
  if (argv.length !== 2 || argv[0].startsWith('-') || argv[1].startsWith('-')) usage();
  const [source, targetDir] = argv;
  restoreSnapshot(source, targetDir);
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    runCli(process.argv.slice(2));
  } catch (e: unknown) {
    console.error('[backup] restore failed:', e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
