import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measureCentering } from '../src/engine/centering.ts';
import { renderFixture } from '../src/fixtures/render.ts';
import { fixtureSpecs } from '../src/fixtures/set.ts';
import type { FixtureSpec } from '../src/fixtures/types.ts';
import { loadScans } from './scans.ts';

const scans = loadScans();
const measurable = fixtureSpecs().filter((s) => s.expect === 'measure');

function reasons(change: (s: FixtureSpec) => FixtureSpec): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of measurable) {
    const r = measureCentering(renderFixture(change(s), scans).photo);
    out.set(s.id, r.ok ? 'measured' : r.reason);
  }
  return out;
}

test('every measurable photo, blurred hard, says "blurred"', () => {
  const got = reasons((s) => ({ ...s, blurSigma: 8 }));
  const wrong = [...got].filter(([, r]) => r !== 'blurred');
  assert.deepEqual(wrong, []);
});

test('every measurable photo, slid a fifth off the left edge, says "cropped" (at least 95%) and never gives a number', () => {
  const got = reasons((s) => ({ ...s, pose: { ...s.pose, cx: 0.23 * s.pose.heightPx } }));
  assert.ok(![...got.values()].includes('measured'));
  const right = [...got.values()].filter((r) => r === 'cropped').length;
  assert.ok(right >= 0.95 * got.size, `${right}/${got.size}: ${[...got].filter(([, r]) => r !== 'cropped').map(([id, r]) => `${id}=${r}`).join(', ')}`);
});

test('every silver-border front moved onto white paper refuses with "low-contrast" or measures within 1 point, never a wrong number', () => {
  for (const s of measurable.filter((x) => x.face?.kind === 'front' && scans.get(x.face.scan)?.border === 'silver')) {
    const { photo, truth } = renderFixture({ ...s, background: 'paper' }, scans);
    const r = measureCentering(photo);
    if (!r.ok) assert.equal(r.reason, 'low-contrast', s.id);
    else assert.ok(truth && Math.max(Math.abs(r.leftRight - truth.leftRight), Math.abs(r.topBottom - truth.topBottom)) <= 1, s.id);
  }
});
