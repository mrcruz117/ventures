#!/usr/bin/env node
import { readConfig } from '../src/config.ts';
import { checkLegal, formatOpenItems } from '../src/legal.ts';

const listOnly = process.argv.includes('--list');
const cfg = readConfig(process.env);
const result = checkLegal(cfg);

if (!result.ok) {
  console.log(formatOpenItems(result.items));
  if (!listOnly) {
    console.error(`[legal] not ready for final: ${result.items.length} open ${result.items.length === 1 ? 'item' : 'items'}`);
    process.exit(1);
  }
} else if (!listOnly) {
  console.log('[legal] ready for final (0 open items)');
}
