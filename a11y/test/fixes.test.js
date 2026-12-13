import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastFix, ratio } from '../src/fixes.js';

test('contrast ratio matches WCAG reference values', () => {
  assert.equal(ratio('#000', '#fff').toFixed(1), '21.0');
  assert.equal(ratio('#777', '#fff').toFixed(2), '4.48');
});

test('suggested colours actually pass', () => {
  const s = contrastFix('Element has insufficient color contrast of 3.06 (foreground color: #ffffff, background color: #f26a1b, font size: 11.3pt (15px), font weight: normal). Expected contrast ratio of 4.5:1');
  const bg = s.match(/→ (#[0-9a-f]{6})/)[1];
  assert.ok(ratio('#ffffff', bg) >= 4.5, s);
});

test('unparseable detail gives no suggestion', () => assert.equal(contrastFix('something else'), ''));
