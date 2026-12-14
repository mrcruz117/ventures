import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOSTED, linkBase } from '../src/links.ts';

test('guest links use the page they were made on', () => {
  assert.equal(linkBase({ href: 'https://ventures.example.com/guilty-party/#card-owl-x-1-ab', framed: false, parent: '' }), 'https://ventures.example.com/guilty-party/');
  assert.equal(linkBase({ href: 'http://localhost:5173/?x=1', framed: false, parent: '' }), 'http://localhost:5173/?x=1');
  assert.equal(linkBase({ href: 'https://games.example.org/gp', framed: true, parent: 'https://portal.example.org' }), 'https://games.example.org/gp');
});

test('inside the claude.ai artifact frame, links use the shareable artifact page', () => {
  assert.equal(linkBase({ href: 'https://sandbox.example/abc', framed: true, parent: 'https://claude.ai' }), HOSTED);
});
