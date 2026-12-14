// Runs the scenario tests embedded in a spec. Each test gets a fresh app.
//
// { name, today?, steps: [
//   { as: 'user_id' },
//   { find: 'entity', where: 'expr', save: 'q1' },   // pick an existing (e.g. imported) record
//   { create: 'entity', values: {...}, save: 'q1', expect_error?: 'substring' },
//   any step + quiet: true  → drop the notifications it produced (setup only)
//   { update: 'q1', values: {...}, expect_error? },
//   { do: 'transition_id', on: 'q1', input?: {...}, expect_error? },
//   { expect: 'q1', is: { field: value } },          // field values (computed included)
//   { check: 'expr', on: 'q1' },                     // expression must be true
//   { can: 'transition_id', on: 'q1', expect: false },
//   { sees: 'entity', count: n } | { sees: 'q1', expect: false },
//   { hidden: 'field', on: 'entity' },                // current user can't see field
//   { daily: true, today?: 'YYYY-MM-DD' },
//   { inbox: 'user_id', contains: 'text' },
//   { doc: 'doc_id', on: 'q1', contains: 'text' },
//   { today: 'YYYY-MM-DD' }
// ]}
import { App } from './runtime.ts';
import { MemoryStore } from './store.ts';
import type { Snapshot } from './store.ts';
import type { Spec, Step, SpecInput } from './types.ts';
import { normalizeSpec } from './spec.ts';

type Saved = { e: string; id: string };
export interface StepRunner { user: string | undefined; saved: Record<string, Saved>; run(st: Step): void }
export interface TestResult { name: string; ok: boolean; steps: number; error?: string; failedStep?: number }
const errMsg = (e: unknown): string => e instanceof Error ? e.message : String(e);

export function stepRunner(app: App, user: string | undefined): StepRunner {
  const saved: Record<string, Saved> = {};
  const st8: StepRunner = { user, saved, run: () => {} };
  const ref = (k: string): Saved => { const s = saved[k]; if (!s) throw new Error(`Nothing saved as '${k}'`); return s; };
  const resolveVals = (vals: Record<string, unknown> | undefined) => Object.fromEntries(Object.entries(vals || {}).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('@') ? ref(v.slice(1)).id : v]));
  st8.run = (st: Step) => {
    const n0 = app.notifications.length;
    try { return step(st); } finally { if (st.quiet) app.notifications.length = n0; }
  };
  const step = (st: Step): void => {
    let user = st8.user!;
    const expectErr = (fn: () => void) => {
      if (st.expect_error === undefined) return fn();
      try { fn(); } catch (e) { if (!errMsg(e).toLowerCase().includes(String(st.expect_error).toLowerCase())) throw new Error(`Expected error containing "${st.expect_error}", got "${errMsg(e)}"`); return; }
      throw new Error(`Expected error containing "${st.expect_error}", but it succeeded`);
    };
    if (st.as) user = st8.user = st.as;
    if (st.today) app.fixedToday = st.today;
    if (st.find) {
      const ent = app.entity(st.find);
      const hits = app.store.all(ent.id).filter((r) => app.test(st.where, ent, r, { user: app.user(user) }));
      if (!hits.length) throw new Error(`No ${st.find} where ${st.where}`);
      if (st.save) saved[st.save] = { e: ent.id, id: hits[0].id };
    }
    else if (st.create) expectErr(() => { const res = app.create(user, st.create!, resolveVals(st.values)); if (st.save) saved[st.save] = { e: st.create!, id: res.record.id }; });
    else if (st.update) expectErr(() => { const s = ref(st.update!); app.update(user, s.e, s.id, resolveVals(st.values)); });
    else if (st.do) expectErr(() => { const s = ref(st.on!); app.transition(user, s.e, s.id, st.do!, st.input || {}); });
    else if (st.expect) {
      const s = ref(st.expect as string); const ent = app.entity(s.e); const row = app.store.get(s.e, s.id);
      for (const [k, v] of Object.entries(st.is || {})) {
        const got = app.fieldValue(ent, row, k);
        const okv = typeof v === 'number' && typeof got === 'number' ? Math.abs(got - v) < 0.005 : JSON.stringify(got) === JSON.stringify(v);
        if (!okv) throw new Error(`${s.e}.${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(got)}`);
      }
    } else if (st.check) {
      const s = ref(st.on!); const ent = app.entity(s.e);
      if (!app.test(st.check, ent, app.store.get(s.e, s.id), { user: app.user(user) })) throw new Error(`Check failed: ${st.check}`);
    } else if (st.can) {
      const s = ref(st.on!); const ent = app.entity(s.e);
      const tr = app.transitionsFor(app.user(user), ent, app.store.get(s.e, s.id)!).find((x) => x.id === st.can);
      const allowed = !!(tr && tr.allowed);
      if (allowed !== (st.expect !== false)) throw new Error(`Expected ${st.can} to be ${st.expect === false ? 'blocked' : 'allowed'} for ${user}${tr?.reasons?.length ? ` (reasons: ${tr.reasons.map((x) => x.message).join('; ')})` : ''}`);
    } else if (st.sees) {
      if (saved[st.sees]) {
        const s = saved[st.sees]; let ok = true;
        try { app.get(user, s.e, s.id); } catch { ok = false; }
        if (ok !== (st.expect !== false)) throw new Error(`Expected ${user} ${st.expect === false ? 'not ' : ''}to see ${st.sees}`);
      } else {
        let n: number; try { n = app.rows(user, st.sees).length; } catch { n = 0; }
        if (st.count !== undefined && n !== st.count) throw new Error(`Expected ${user} to see ${st.count} ${st.sees}, saw ${n}`);
      }
    } else if (st.hidden) {
      const h = app.hiddenFields(app.user(user), app.entity(st.on!));
      if (!h.has(st.hidden)) throw new Error(`Expected ${st.on}.${st.hidden} hidden from ${user}`);
    } else if (st.daily) app.runDaily();
    else if (st.inbox) {
      const items = app.inbox(st.inbox);
      if (!items.some((n) => n.message.toLowerCase().includes(String(st.contains).toLowerCase()))) throw new Error(`Inbox of ${st.inbox} has no "${st.contains}" (has: ${items.map((n) => n.message).join(' | ') || 'nothing'})`);
    } else if (st.doc) {
      const s = ref(st.on!); const d = app.document(user, st.doc, s.id);
      const text = d.html.replace(/<[^>]+>/g, ' ');
      for (const c of ([] as string[]).concat(st.contains ?? [])) if (!text.includes(c)) throw new Error(`Document ${st.doc} missing "${c}"`);
    }
  };
  return st8;
}

// Post-import setup: spec.setup is a list of the same steps, run once after
// seed + imports to put live, in-flight work on top of the client's history.
export function runSetup(app: App): { ran: number } {
  const steps = app.spec.setup || [];
  if (!steps.length) return { ran: 0 };
  const r = stepRunner(app, app.spec.users[0]?.id);
  const keep = app.fixedToday;
  steps.forEach((st, i) => { try { r.run(st); } catch (e) { throw new Error(`setup step ${i + 1}: ${errMsg(e)}`); } });
  app.fixedToday = keep;
  return { ran: steps.length };
}

export function runTests(input: SpecInput | Spec, { fixtures, only }: { fixtures?: () => Snapshot; only?: string } = {}): { passed: number; failed: number; results: TestResult[] } {
  const spec = normalizeSpec(input);
  const results: TestResult[] = [];
  for (const t of spec.tests || []) {
    if (only && !t.name.includes(only)) continue;
    const store = new MemoryStore(fixtures ? fixtures() : undefined);
    const app = new App(spec, { store, today: t.today || spec.settings?.test_today || '2026-12-14' }).seed();
    const runner = stepRunner(app, t.as || spec.users[0]?.id);
    const r: TestResult = { name: t.name, ok: true, steps: 0 };
    try {
      for (const st of t.steps) { r.steps++; runner.run(st); }
    } catch (e) { r.ok = false; r.error = errMsg(e); r.failedStep = r.steps; }
    results.push(r);
  }
  return { passed: results.filter((x) => x.ok).length, failed: results.filter((x) => !x.ok).length, results };
}
