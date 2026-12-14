// Spec normalization + static validation.
// A spec is plain JSON. normalizeSpec fills defaults and builds lookup maps;
// validateSpec catches mistakes (unknown fields in formulas, bad refs, dead
// workflow states) before anything touches data. Every change request must
// pass validateSpec before it can be previewed.

import { refs, compile, KNOWN_FUNCTIONS } from './expr.ts';
import type { Spec, Role, Entity, Field, Option, State, Expr, Effect } from './types.ts';

const TYPES = new Set(['text', 'longtext', 'number', 'integer', 'money', 'percent', 'date', 'time', 'datetime', 'bool', 'enum', 'ref', 'email', 'phone', 'multi']);
const titleCase = (s: string): string => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export function normalizeSpec(input: unknown): Spec {
  if (input && (input as Spec).__normalized) return input as Spec;
  const spec: Spec = JSON.parse(JSON.stringify(input));
  spec.app ||= { name: 'App' };
  spec.settings ||= {};
  spec.roles ||= [];
  spec.users ||= [];
  spec.entities ||= [];
  spec.documents ||= [];
  spec.dashboards ||= [];
  spec.imports ||= [];
  spec.tests ||= [];
  spec.roleMap = Object.fromEntries(spec.roles.map((r) => [r.id, { label: titleCase(r.id), default: 'none', ...(r as Partial<Role> & { id: string }) }]));
  spec.roleMap.__system = { id: '__system', label: 'System', default: 'all' };
  for (const e of spec.entities) {
    e.label ||= titleCase(e.id);
    e.plural ||= e.label + 's';
    e.fields ||= [];
    e.collections ||= [];
    e.rules ||= [];
    e.alerts ||= [];
    e.automations ||= [];
    e.actions ||= [];
    for (const a of e.actions) a.label ||= titleCase(a.id);
    e.access ||= {};
    for (const f of e.fields) {
      f.label ||= titleCase(f.id);
      f.type ||= f.ref ? 'ref' : f.options ? 'enum' : 'text';
      if (f.type === 'enum' || f.type === 'multi') f.options = ((f.options || []) as (string | Option)[]).map((o) => (typeof o === 'string' ? { id: o, label: titleCase(o) } : { label: titleCase(o.id), ...(o as Partial<Option> & { id: string }) }));
      if (f.default !== undefined) {
        if (typeof f.default === 'string' && f.default.startsWith('=')) f.defaultExpr = f.default.slice(1);
        else if (typeof f.default === 'string' && !['text', 'longtext', 'enum', 'email', 'phone', 'multi'].includes(f.type)) f.defaultExpr = f.default;
        else f.defaultValue = f.default;
      }
    }
    e.fieldMap = Object.fromEntries(e.fields.map((f) => [f.id, f]));
    for (const c of e.collections) { c.label ||= titleCase(c.id); }
    e.collectionMap = Object.fromEntries(e.collections.map((c) => [c.id, c]));
    if (e.workflow) {
      const wf = e.workflow;
      wf.field ||= 'status';
      wf.states = ((wf.states || []) as (string | State)[]).map((s) => (typeof s === 'string' ? { id: s, label: titleCase(s) } : { label: titleCase(s.id), ...(s as Partial<State> & { id: string }) }));
      wf.initial ||= wf.states[0]?.id;
      wf.stateMap = Object.fromEntries(wf.states.map((s) => [s.id, s]));
      wf.transitions ||= [];
      for (const t of wf.transitions) { t.label ||= titleCase(t.id); if (typeof t.from === 'string') t.from = [t.from as string]; }
      wf.transitionMap = Object.fromEntries(wf.transitions.map((t) => [t.id, t]));
      if (!e.fieldMap[wf.field]) {
        const f: Field = { id: wf.field, label: wf.label || 'Status', type: 'enum', options: wf.states.map((s) => ({ id: s.id, label: s.label })), readonly: true };
        e.fields.unshift(f); e.fieldMap[f.id] = f;
      }
    }
  }
  spec.entityMap = Object.fromEntries(spec.entities.map((e) => [e.id, e]));
  Object.defineProperty(spec, '__normalized', { value: true, enumerable: false });
  for (const k of ['roleMap', 'entityMap'] as const) Object.defineProperty(spec, k, { value: spec[k], enumerable: false });
  for (const e of spec.entities) {
    for (const k of ['fieldMap', 'collectionMap'] as const) Object.defineProperty(e, k, { value: e[k], enumerable: false });
    if (e.workflow) for (const k of ['stateMap', 'transitionMap'] as const) Object.defineProperty(e.workflow, k, { value: e.workflow[k], enumerable: false });
  }
  return spec;
}

// Strip derived maps so a spec can be stored/diffed.
export function cleanSpec(spec: Spec): Spec { return JSON.parse(JSON.stringify(spec)); }

export interface Problem { where: string; message: string }
type Walk = { kind: 'coll' | 'rows'; entity: Entity | null } | { error: string } | null;
type Roots = Record<string, unknown> & { __rowsEntity?: Entity };
const errText = (e: unknown) => e instanceof Error ? e.message : String(e);

export function validateSpec(input: unknown): Problem[] {
  const problems: Problem[] = [];
  let spec: Spec;
  try { spec = normalizeSpec(input); } catch (e) { return [{ where: 'spec', message: errText(e) }]; }
  const P = (where: string, message: string) => problems.push({ where, message });
  const ids = new Set();
  for (const e of spec.entities) {
    if (ids.has(e.id)) P(e.id, 'duplicate entity id'); ids.add(e.id);
    if (!/^[a-z][a-z0-9_]*$/.test(e.id)) P(e.id, 'entity ids must be snake_case');
  }
  const roleIds = new Set(spec.roles.map((r) => r.id));
  const checkRoles = (where: string, list: string[] | undefined) => (list || []).forEach((r) => { if (!roleIds.has(r)) P(where, `unknown role '${r}'`); });

  // Expression checker: walks identifier paths against the schema.
  const checkExpr = (where: string, src: Expr, ent: Entity, extraRoots: Roots = {}, outerEnt: Entity | null = null) => {
    if (src === true || src === false || src == null || typeof src === 'number') return;
    let r;
    try { compile(src); r = refs(src); } catch (e) { P(where, `bad expression: ${errText(e)}`); return; }
    for (const fn of r.fns) if (!KNOWN_FUNCTIONS.has(fn)) P(where, `unknown function ${fn}() in: ${src}`);
    for (const { path, scoped } of r.paths) {
      let base: Entity | null = ent;
      if (scoped) {
        // resolve the collection's entity
        const ce = walk(ent, scoped, extraRoots);
        if (ce && 'kind' in ce) base = ce.entity;
      }
      const res = walk(base, path, extraRoots, scoped ? ent : outerEnt);
      if (res && 'error' in res) P(where, `${res.error} in: ${src}`);
    }
  };
  const walk = (ent: Entity | null, path: string[], extraRoots: Roots, outer?: Entity | null): Walk => {
    const [head, ...rest] = path;
    const roots: Record<string, unknown> = { user: 'any', old: 'self', input: 'any', settings: 'settings', parent: 'parent', index: 'any', rows: 'rows', value: 'any', ...extraRoots };
    let cur = ent;
    if (!(ent && ent.fieldMap[head]) && !(ent && ent.collectionMap[head]) && head in roots) {
      const r = roots[head];
      if (r === 'any') return null;
      if (r === 'settings') { if (rest.length && !(rest[0] in spec.settings)) return { error: `unknown setting '${rest[0]}'` }; return null; }
      if (r === 'self') { cur = ent; }
      else if (r === 'parent') { cur = outer || null; if (!cur) return null; }
      else if (r === 'rows') return { kind: 'rows', entity: extraRoots.__rowsEntity || ent };
      else if (typeof r === 'object') { cur = r as Entity; }
      if (!rest.length) return null;
      return walkFrom(cur, rest);
    }
    if (['id', 'created_at', 'updated_at', 'created_by'].includes(head)) return null;
    return walkFrom(cur, path);
  };
  const walkFrom = (ent: Entity | null, path: string[]): Walk => {
    let cur = ent;
    for (let i = 0; i < path.length; i++) {
      const seg = path[i];
      if (!cur) return null;
      if (['id', 'created_at', 'updated_at', 'created_by'].includes(seg)) return null;
      const f = cur.fieldMap[seg];
      const c = cur.collectionMap[seg];
      if (!f && !c) return { error: `unknown field '${seg}' on ${cur.id}` };
      if (c) { const ce = spec.entityMap[c.entity]; if (i === path.length - 1) return { kind: 'coll', entity: ce }; cur = ce; continue; }
      if (f.type === 'ref') { cur = spec.entityMap[f.ref!]; continue; }
      if (i < path.length - 1) return { error: `'${seg}' is not a reference, can't read '${path[i + 1]}'` };
    }
    return null;
  };

  for (const e of spec.entities) {
    const fids = new Set();
    for (const f of e.fields) {
      const w = `${e.id}.${f.id}`;
      if (fids.has(f.id)) P(w, 'duplicate field'); fids.add(f.id);
      if (!TYPES.has(f.type)) P(w, `unknown type '${f.type}'`);
      if (f.type === 'ref' && !spec.entityMap[f.ref!]) P(w, `references unknown entity '${f.ref}'`);
      if (f.type === 'enum' && !f.options!.length && !f.formula) P(w, 'enum without options');
      if (f.formula) checkExpr(w + ' formula', f.formula, e);
      if (f.defaultExpr) checkExpr(w + ' default', f.defaultExpr, e);
      if (typeof f.required === 'string') checkExpr(w + ' required', f.required, e);
      if (typeof f.readonly === 'string') checkExpr(w + ' readonly', f.readonly, e);
      checkRoles(w, f.hidden_from); checkRoles(w, f.visible_to); checkRoles(w, f.editable_by);
    }
    for (const c of e.collections) {
      const ce = spec.entityMap[c.entity];
      if (!ce) { P(`${e.id}.${c.id}`, `collection of unknown entity '${c.entity}'`); continue; }
      if (fids.has(c.id)) P(`${e.id}.${c.id}`, 'collection id clashes with a field');
      if (c.via) { const vf = ce.fieldMap[c.via]; if (!vf || vf.type !== 'ref' || vf.ref !== e.id) P(`${e.id}.${c.id}`, `via '${c.via}' must be a ref on ${c.entity} pointing to ${e.id}`); }
      else if (!c.match) P(`${e.id}.${c.id}`, 'collection needs via or match');
      if (c.where) checkExpr(`${e.id}.${c.id} where`, c.where, ce, {}, e);
      if (c.match) checkExpr(`${e.id}.${c.id} match`, c.match, ce, {}, e);
    }
    if (e.title && !e.fieldMap[e.title]) checkExpr(`${e.id} title`, e.title, e);
    if (e.subtitle) checkExpr(`${e.id} subtitle`, e.subtitle, e);
    for (const r of e.rules) { if (r.when) checkExpr(`${e.id} rule ${r.id}`, r.when, e); checkExpr(`${e.id} rule ${r.id}`, r.check, e); if (!r.message) P(`${e.id} rule ${r.id}`, 'rule needs a message'); }
    for (const a of e.alerts) checkExpr(`${e.id} alert ${a.id}`, a.when, e);
    for (const [role, a] of Object.entries(e.access)) {
      if (!roleIds.has(role)) P(`${e.id} access`, `unknown role '${role}'`);
      if (a && typeof a === 'object') {
        for (const k of ['read', 'create', 'update', 'delete'] as const) if (typeof a[k] === 'string') checkExpr(`${e.id} access ${role}.${k}`, a[k], e);
        for (const h of [...(a.hide || []), ...(a.readonly || [])]) if (!e.fieldMap[h]) P(`${e.id} access ${role}`, `unknown field '${h}'`);
      }
    }
    if (e.workflow) {
      const wf = e.workflow;
      const reach = new Set([wf.initial]);
      if (!wf.stateMap[wf.initial]) P(`${e.id} workflow`, `initial state '${wf.initial}' not defined`);
      for (const t of wf.transitions) {
        const w = `${e.id} transition ${t.id}`;
        if (!wf.stateMap[t.to!]) P(w, `target state '${t.to}' not defined`);
        for (const f of t.from || []) if (f !== '*' && !wf.stateMap[f]) P(w, `from state '${f}' not defined`);
        checkRoles(w, t.roles);
        for (const g of t.guards || []) { checkExpr(w, g.check, e); checkRoles(w, g.unless_role); }
        if (t.hidden_when) checkExpr(w, t.hidden_when, e);
        for (const [k, x] of Object.entries(t.set || {})) { if (!e.fieldMap[k]) P(w, `sets unknown field '${k}'`); checkExpr(w, x, e); }
        for (const k of t.require || []) if (!e.fieldMap[k]) P(w, `requires unknown field '${k}'`);
        for (const i of t.inputs || []) if (i.field && !e.fieldMap[i.field]) P(w, `input writes unknown field '${i.field}'`);
        checkActions(w, t.effects, e);
      }
      // reachability
      let grew = true;
      while (grew) { grew = false; for (const t of wf.transitions) if ((!t.from || t.from.includes('*') || t.from.some((f) => reach.has(f))) && !reach.has(t.to!)) { reach.add(t.to!); grew = true; } }
      for (const s of wf.states) if (!reach.has(s.id) && !s.legacy) P(`${e.id} workflow`, `state '${s.id}' can never be reached`);
    }
    for (const t of e.actions || []) {
      const w = `${e.id} action ${t.id}`;
      checkRoles(w, t.roles);
      if (t.when) checkExpr(w, t.when, e);
      for (const g of t.guards || []) checkExpr(w, g.check, e);
      for (const [k, x] of Object.entries(t.set || {})) { if (!e.fieldMap[k]) P(w, `sets unknown field '${k}'`); checkExpr(w, x, e); }
      for (const i of t.inputs || []) if (i.field && !e.fieldMap[i.field]) P(w, `input writes unknown field '${i.field}'`);
    }
    for (const a of e.automations) {
      const w = `${e.id} automation ${a.id}`;
      const ons = Array.isArray(a.on) ? a.on : [a.on];
      for (const o of ons) {
        if (o.startsWith('transition:') && !e.workflow?.transitionMap[o.slice(11)]) P(w, `unknown transition in on: ${o}`);
        else if (o.startsWith('enter:') && !e.workflow?.stateMap[o.slice(6)]) P(w, `unknown state in on: ${o}`);
        else if (!o.startsWith('transition:') && !o.startsWith('enter:') && !['create', 'update', 'save', 'change', 'child_change', 'daily'].includes(o)) P(w, `unknown trigger '${o}'`);
      }
      if (a.when) checkExpr(w, a.when, e);
      checkActions(w, a.do, e);
    }
  }
  function checkActions(w: string, actions: Effect[] | undefined, e: Entity) {
    for (const act of actions || []) {
      if (act.set) for (const [k, x] of Object.entries(act.set)) { if (!e.fieldMap[k]) P(w, `sets unknown field '${k}'`); checkExpr(w, x, e); }
      if (act.create) {
        const ce = spec.entityMap[act.create.entity];
        if (!ce) P(w, `creates unknown entity '${act.create.entity}'`);
        else for (const [k, x] of Object.entries(act.create.values || {})) { if (!ce.fieldMap[k]) P(w, `sets unknown field '${k}' on ${ce.id}`); checkExpr(w, x, e); }
      }
      if (act.update_related) {
        const res = walkFrom(e, act.update_related.path.split('.'));
        if (res && 'error' in res) P(w, `update_related: ${res.error}`);
        else {
          const f = e.fieldMap[act.update_related.path.split('.')[0]];
          const te = res && 'kind' in res && res.kind === 'coll' ? res.entity : (f?.type === 'ref' && !act.update_related.path.includes('.') ? spec.entityMap[f.ref!] : null);
          if (!te) P(w, `update_related path '${act.update_related.path}' must be a ref or a collection`);
          else for (const [k, x] of Object.entries(act.update_related.set || {})) { if (!te.fieldMap[k]) P(w, `sets unknown field '${k}' on ${te.id}`); checkExpr(w, x, te, {}, e); }
        }
      }
      if (act.transition && !e.workflow?.transitionMap[act.transition]) P(w, `unknown transition '${act.transition}'`);
      if (act.notify) { if (act.notify.to_role && act.notify.to_role !== '*' && !roleIds.has(act.notify.to_role)) P(w, `notify unknown role '${act.notify.to_role}'`); if (!act.notify.message) P(w, 'notify needs a message'); }
    }
  }
  for (const d of spec.documents) {
    const e = spec.entityMap[d.entity];
    if (!e) { P(`document ${d.id}`, `unknown entity '${d.entity}'`); continue; }
    checkRoles(`document ${d.id}`, d.roles);
    // check template expressions
    const stack: (Entity | null)[] = [e];
    const tokens = [...d.template.matchAll(/\{\{\s*(#each|#if|\/each|\/if|else)?\s*([^}]*?)\s*\}\}/g)];
    for (const t of tokens) {
      const [, tag, body] = t; const cur = stack[stack.length - 1];
      if (tag === '/each') { stack.pop(); continue; }
      if (tag === '/if' || tag === 'else') continue;
      if (!body) continue;
      if (cur) checkExpr(`document ${d.id}`, body, cur, { index: 'any' });
      if (tag === '#each') {
        let r; try { r = refs(body); } catch { continue; }
        const p = r.paths[0]?.path; const res = p ? walk(cur, p, {}) : null;
        stack.push(res && 'kind' in res && res.kind === 'coll' ? res.entity : null);
      }
    }
  }
  for (const db of spec.dashboards) {
    checkRoles(`dashboard ${db.id}`, db.roles);
    for (const wd of db.widgets || []) {
      const e = spec.entityMap[wd.entity];
      const w = `dashboard ${db.id}.${wd.id || wd.label}`;
      if (!e) { P(w, `unknown entity '${wd.entity}'`); continue; }
      if (wd.where) checkExpr(w, wd.where, e);
      if (wd.group) checkExpr(w, wd.group, e);
      if (wd.value) checkExpr(w, wd.value, e, { __rowsEntity: e });
      for (const c of wd.columns || []) if (!e.fieldMap[c]) P(w, `unknown column '${c}'`);
      for (const a of wd.actions || []) if (!e.workflow?.transitionMap[a] && !(e.actions || []).some((x) => x.id === a)) P(w, `unknown action '${a}'`);
    }
  }
  for (const e of spec.entities) if (e.schedule) {
    const sc = e.schedule;
    for (const k of ['date', 'start', 'end', 'lane'] as const) if (!sc[k] || !e.fieldMap[sc[k]]) P(`${e.id} schedule`, `schedule.${k} must name a field`);
    if (sc.date && e.fieldMap[sc.date] && e.fieldMap[sc.date].type !== 'date') P(`${e.id} schedule`, 'schedule.date must be a date field');
    for (const k of ['start', 'end'] as const) if (sc[k] && e.fieldMap[sc[k]] && e.fieldMap[sc[k]].type !== 'time') P(`${e.id} schedule`, `schedule.${k} must be a time field`);
    if (sc.tone_by && !e.fieldMap[sc.tone_by]) P(`${e.id} schedule`, `unknown tone_by field '${sc.tone_by}'`);
  }
  for (const im of spec.imports) {
    const e = spec.entityMap[im.entity];
    if (!e) { P(`import ${im.id}`, `unknown entity '${im.entity}'`); continue; }
    for (const k of Object.keys(im.columns || {})) if (!e.fieldMap[k]) P(`import ${im.id}`, `maps unknown field '${k}'`);
    for (const k of im.key || []) if (!e.fieldMap[k]) P(`import ${im.id}`, `key uses unknown field '${k}'`);
  }
  for (const u of spec.users) if (!roleIds.has(u.role)) P(`user ${u.id}`, `unknown role '${u.role}'`);
  for (const e of spec.entities) for (const l of e.list?.columns || []) if (!e.fieldMap[l]) P(`${e.id} list`, `unknown column '${l}'`);
  return problems;
}
