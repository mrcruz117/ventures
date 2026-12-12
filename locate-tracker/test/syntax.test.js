import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

// Browser-only modules (app.js, calc.js) can't be imported in Node, so at least parse them all.
test('every browser module parses', () => {
  const dir = new URL('../web/js/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', new URL(f, dir).pathname], { stdio: 'pipe' }), f);
  }
});
