import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { project } from '../src/engine/geometry.ts';
import { BACK_BORDER_TOTAL, FRONT_BORDER_TOTAL, bordersFor, poseHomography, renderFixture } from '../src/fixtures/render.ts';
import { fixtureSpecs } from '../src/fixtures/set.ts';
import { loadScans } from './scans.ts';

const specs = fixtureSpecs();

test('the fixture set has at least 60 measurable photos rendered from real scans, plus backs and every failure', () => {
  assert.ok(specs.filter((s) => s.expect === 'measure' && s.face?.kind === 'front').length >= 60);
  assert.ok(specs.some((s) => s.face?.kind === 'back' && s.expect === 'measure'));
  for (const r of ['no-card', 'cropped', 'blurred', 'low-contrast']) assert.ok(specs.some((s) => s.expect === r), r);
  assert.equal(new Set(specs.map((s) => s.id)).size, specs.length);
});

test('truth borders add up to the card and match the chosen ratio', () => {
  for (const s of specs.filter((x) => x.face)) {
    const b = bordersFor(s);
    const total = s.face?.kind === 'back' ? BACK_BORDER_TOTAL : FRONT_BORDER_TOTAL;
    assert.ok(Math.abs(b.left + b.right - total.lr) < 1e-9);
    assert.ok(Math.abs(b.top + b.bottom - total.tb) < 1e-9);
    assert.ok(Math.abs((100 * b.left) / total.lr - s.ratio.leftRight) < 1e-9);
  }
});

test('poses stay within 20° of tilt and keep measurable cards fully in frame', () => {
  for (const s of specs.filter((x) => x.expect === 'measure')) {
    assert.ok(Math.hypot(s.pose.tiltX, s.pose.tiltY) <= 20 + 1e-9, s.id);
    const H = poseHomography(s);
    for (const [u, v] of [[0, 0], [63, 0], [63, 88], [0, 88]] as const) {
      const p = project(H, u, v);
      assert.ok(p.x > 0 && p.y > 0 && p.x < s.size.width && p.y < s.size.height, s.id);
    }
  }
});

test('rendering is deterministic and puts the card where the truth outline says', () => {
  const scans = loadScans();
  const spec = specs.find((s) => s.expect === 'measure' && s.face?.kind === 'front')!;
  const a = renderFixture(spec, scans), b = renderFixture(spec, scans);
  const hash = (d: Uint8ClampedArray | Uint8Array): string => createHash('sha256').update(d).digest('hex');
  assert.equal(hash(a.photo.data), hash(b.photo.data));
  const H = poseHomography(spec);
  const centre = project(H, 31.5, 44);
  const inside = project(H, 31.5, 1.0);
  const outside = project(H, 31.5, -3);
  const at = (p: { x: number; y: number }): number[] => { const i = (Math.round(p.y) * spec.size.width + Math.round(p.x)) * 4; return [a.photo.data[i]!, a.photo.data[i + 1]!, a.photo.data[i + 2]!]; };
  assert.ok(centre.x > 0 && centre.y > 0);
  const border = at(inside), bg = at(outside);
  assert.ok(Math.hypot(border[0]! - bg[0]!, border[1]! - bg[1]!, border[2]! - bg[2]!) > 20);
});
