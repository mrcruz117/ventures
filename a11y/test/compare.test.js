import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../src/compare.js';
import { renderReport } from '../src/report.js';

const crit = (s) => [{ id: '1.1.1', name: 'Non-text Content', level: 'A', status: s, fails: [], passes: [], reviews: [] }];
const fail = (c, where, url = 'https://a.test/x') => ({ c, outcome: 'fail', what: `Bad ${c}`, where, url, rule: 'r' + c });

test('new and fixed failures are matched by criterion, rule, element and page path', () => {
  const prev = { testedAt: '2026-11-01T00:00:00Z', criteria: crit('Does Not Support'), findings: [fail('1.1.1', 'img.logo'), fail('2.4.7', 'a.nav')] };
  const cur = { testedAt: '2026-12-01T00:00:00Z', criteria: crit('Supports'), findings: [fail('2.4.7', 'a.nav', 'https://staging.a.test/x'), fail('1.4.3', 'p.muted')] };
  const d = compare(prev, cur);
  assert.deepEqual(d.added.map((f) => f.c), ['1.4.3']);
  assert.deepEqual(d.fixed.map((f) => f.c), ['1.1.1']);
  assert.deepEqual(d.changed, [{ id: '1.1.1', name: 'Non-text Content', from: 'Does Not Support', to: 'Supports' }]);
  const html = renderReport({ ...cur, startUrl: 'https://a.test/', pages: [] }, { diff: d });
  assert.match(html, /Since the last audit/);
  assert.match(html, /<b>1<\/b> new problem/);
});
