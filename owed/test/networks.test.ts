import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIRLINES } from '../src/data/airlines.ts';
import { AIRPORTS } from '../src/data/airports.ts';
import { NETWORKS } from '../src/data/networks.ts';

test('every airline has example routes on known airports', () => {
  const codes = new Set(AIRPORTS.map(a => a.code));
  for (const a of AIRLINES) {
    const routes = NETWORKS[a.code];
    assert.ok(routes && routes.length > 0, a.code);
    for (const r of routes) {
      const [f, t] = r.split('-');
      assert.ok(f && t && f !== t && codes.has(f) && codes.has(t), `${a.code} ${r}`);
    }
  }
});
