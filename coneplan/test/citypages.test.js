import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { citySections, cityPage } from '../scripts/gen-city-pages.mjs';

const web = new URL('../web/', import.meta.url);
const hub = readFileSync(new URL('traffic-control-plan-permit-requirements.html', web), 'utf8');

test('every city on the hub has an up-to-date page of its own', () => {
  const cities = citySections(hub);
  assert.equal(cities.length, 13);
  for (const c of cities) {
    const onDisk = readFileSync(new URL(`traffic-control-plan-${c.id}.html`, web), 'utf8');
    assert.equal(onDisk, cityPage(hub, c), `${c.id} is stale: run npm run gen`);
    assert.ok(hub.includes(`href="traffic-control-plan-${c.id}.html"`), `hub links ${c.id}`);
  }
});
