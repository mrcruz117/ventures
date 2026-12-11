import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manualFor, STATE_NAMES } from '../web/states.js';

test('every state and DC is listed', () => {
  assert.equal(Object.keys(STATE_NAMES).length, 51);
});

test('own-manual states say so, supplements say so, the rest get a generic line', () => {
  assert.equal(manualFor('TX').kind, 'state');
  assert.match(manualFor('CA').extra, /WATCH/);
  assert.equal(manualFor('CO').kind, 'supplement');
  const g = manualFor('GA');
  assert.equal(g.kind, 'unknown');
  assert.match(g.line, /Georgia/);
  assert.equal(manualFor('XX'), null);
  assert.equal(manualFor(''), null);
});
