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
  assert.equal(manualFor('GA').kind, 'national');
  assert.match(manualFor('AZ').extra, /Barricade Manual/);
  assert.match(manualFor('WA').extra, /sign spacing/);
  assert.equal(manualFor('TN').kind, 'national');
  assert.match(manualFor('FL').extra, /Index 102/);
  assert.equal(manualFor('MA').kind, 'supplement');
  assert.match(manualFor('MD').manual, /2011/);
  assert.match(manualFor('NJ').manual, /16:27/);
  assert.match(manualFor('SC').manual, /ED-19/);
  assert.equal(manualFor('MO').kind, 'supplement');
  const g = manualFor('NC');
  assert.equal(g.kind, 'unknown');
  assert.match(g.line, /North Carolina/);
  assert.equal(manualFor('XX'), null);
  assert.equal(manualFor(''), null);
});
