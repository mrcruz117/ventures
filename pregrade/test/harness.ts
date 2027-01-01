import { measureCentering, type Centering } from '../src/engine/centering.ts';
import { renderFixture } from '../src/fixtures/render.ts';
import { fixtureSpecs } from '../src/fixtures/set.ts';
import type { FixtureSpec, Truth } from '../src/fixtures/types.ts';
import { loadScans } from './scans.ts';

export interface Outcome {
  spec: FixtureSpec;
  truth: Truth | null;
  result: Centering;
  ms: number;
  error: number | null;
}

export function run(filter: (s: FixtureSpec) => boolean): Outcome[] {
  const scans = loadScans();
  return fixtureSpecs().filter(filter).map((spec) => {
    const { photo, truth } = renderFixture(spec, scans);
    const t = performance.now();
    const result = measureCentering(photo);
    const ms = performance.now() - t;
    const error = result.ok && truth ? Math.max(Math.abs(result.leftRight - truth.leftRight), Math.abs(result.topBottom - truth.topBottom)) : null;
    console.log(JSON.stringify({ event: 'pregrade.fixture', id: spec.id, expect: spec.expect, outcome: result.ok ? 'measured' : result.reason, error: error === null ? null : Number(error.toFixed(2)), confidence: result.ok ? result.confidence : null, ms: Math.round(ms) }));
    return { spec, truth, result, ms, error };
  });
}
