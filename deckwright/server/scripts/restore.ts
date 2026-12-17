#!/usr/bin/env node
import path from 'node:path';
import { restoreSnapshot } from '../src/backup.ts';

function usage(): never {
  console.error('Usage: node --no-warnings scripts/restore.ts <snapshot-file|backup-dir|latest> <target-data-dir> [--force]');
  process.exit(2);
}

export function runCli(argv: string[]): void {
  const args = argv.filter((a) => a !== '--force');
  const force = argv.includes('--force');
  if (args.length !== 2) usage();
  const [source, targetDir] = args;
  restoreSnapshot(source, targetDir, { force });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    runCli(process.argv.slice(2));
  } catch (e: unknown) {
    console.error('[backup] restore failed:', e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
