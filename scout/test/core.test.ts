import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { report, parseSpendCsv, trackedUrl } from '../core/report.ts';
import { plan, rng } from '../core/autopilot.ts';
import { rehearse } from '../core/sim.ts';
import type { World } from '../core/sim.ts';
import type { Brief, Touch, TrackEvent } from '../core/types.ts';
import type { AddressInfo } from 'node:net';
import { createServer } from '../collector/server.ts';

const brief = JSON.parse(fs.readFileSync(new URL('../products/deckwright/brief.json', import.meta.url), 'utf8')) as Brief;
const world = (f: string) => JSON.parse(fs.readFileSync(new URL(`../products/deckwright/${f}.json`, import.meta.url), 'utf8')) as World;
const NOW = Date.UTC(2026, 11, 14);
const ev = (v: string, e: string, touch: Touch | null, extra: Partial<TrackEvent> = {}): TrackEvent => ({ p: 'deckwright', v, s: v + 's', e, t: NOW - 3600e3, u: '/plans.html', touch, ...extra });
const ad = (id: string): Touch => ({ src: 'meta', med: 'paid', cmp: 'c', ad: id });

test('funnel counts a visitor at every step up to the furthest one reached', () => {
  const r = report([ev('a', 'view', ad('x')), ev('a', 'purchase', null, { val: 79 }), ev('b', 'view', null), ev('b', 'start', null)], brief, { now: NOW });
  assert.deepEqual(r.funnel.map((f) => f.n), [2, 2, 1, 1, 1]);
  assert.equal(r.revenue, 79);
});

test('a later direct visit keeps the ad that brought the visitor', () => {
  const r = report([ev('a', 'view', ad('x')), ev('a', 'purchase', null, { val: 79 })], brief, { now: NOW, spend: { x: 50 } });
  assert.equal(r.ads[0]?.ad, 'x');
  assert.equal(r.ads[0]?.goals, 1);
  assert.equal(r.ads[0]?.cpa, 50);
});

test('spend CSV from an ads export reads ad name and amount spent', () => {
  const s = parseSpendCsv('Campaign name,Ad name,"Amount spent (USD)"\nc,permit-tonight,"1,204.50"\nc,see-it-3d,12\nc,see-it-3d,3');
  assert.deepEqual(s, { 'permit-tonight': 1204.5, 'see-it-3d': 15 });
});

test('tracked link carries the ad id', () => {
  const u = new URL(trackedUrl('https://deckwright.example', brief, brief.ads[0]!));
  assert.equal(u.pathname, '/plans.html');
  assert.equal(u.searchParams.get('utm_content'), 'permit-tonight');
});

test('autopilot spends within the monthly cap', () => {
  const p = plan(brief.ads.map((a) => ({ ad: a.id, visitors: 0, goals: 0, spend: 0 })), { monthlyCap: 600, spentThisMonth: 300, daysLeft: 10, price: 79, targetCpa: 40 }, rng(1));
  assert.equal(p.daily, 30);
  assert.ok(Math.abs(p.ads.reduce((a, x) => a + x.budget, 0) - 30) < 0.05);
});

test('autopilot pauses a clearly losing ad and keeps the winner', () => {
  const p = plan([{ ad: 'good', visitors: 400, goals: 16, spend: 500 }, { ad: 'bad', visitors: 300, goals: 0, spend: 450 }], { monthlyCap: 600, daysLeft: 20, price: 79, targetCpa: 40 }, rng(2));
  assert.equal(p.ads.find((a) => a.ad === 'bad')?.state, 'paused');
  assert.ok((p.ads.find((a) => a.ad === 'good')?.budget ?? 0) > 0);
});

test('rehearsal: ads that can pay keep running in 20 of 20 worlds, ads that cannot are stopped in 20 of 20 within $900', () => {
  let good = 0, bad = 0, worst = 0;
  for (let seed = 1; seed <= 20; seed++) {
    if (!rehearse(brief, world('rehearsal'), { days: 90, seed }).stopped) good++;
    const x = rehearse(brief, world('rehearsal-losing'), { days: 90, seed });
    if (x.stopped) bad++;
    worst = Math.max(worst, Object.values(x.spend).reduce((a, b) => a + b, 0));
  }
  assert.equal(good, 20);
  assert.equal(bad, 20);
  assert.ok(worst <= 900, `a losing product spent $${worst} before stopping`);
});

test('collector stores valid events, rejects unknown products, serves a report', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-'));
  let srv: ReturnType<typeof createServer> | undefined;
  try {
    srv = createServer({ dataDir: dir, token: 'k' }).listen(0);
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const post = (b: object) => fetch(base + '/e', { method: 'POST', body: JSON.stringify(b) });
    assert.equal((await post({ p: 'deckwright', v: 'a', s: 'b', e: 'view', touch: ad('permit-tonight') })).status, 204);
    assert.equal((await post({ p: 'deckwright', v: 'a', s: 'b', e: 'purchase', val: 79 })).status, 204);
    assert.equal((await post({ p: 'nope', v: 'a', s: 'b', e: 'view' })).status, 400);
    assert.equal((await fetch(base + '/api/report?product=deckwright')).status, 401);
    assert.equal((await fetch(base + '/api/spend?product=deckwright&key=k', { method: 'POST', body: 'Ad name,Amount spent (USD)\npermit-tonight,40' })).status, 200);
    const { report: r } = await (await fetch(base + '/api/report?product=deckwright&key=k')).json() as { report: { goals: number; ads: { cpa: number }[] } };
    assert.equal(r.goals, 1);
    assert.equal(r.ads[0]?.cpa, 40);
  } finally {
    if (srv) {
      const s = srv;
      await new Promise<void>((r) => {
        s.close(() => r());
        s.closeAllConnections();
      });
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
