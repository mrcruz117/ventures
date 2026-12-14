// Studio runtime: turns a spec + a store into a working application.
// Everything a user can do goes through here, so access control, validation,
// workflow guards and automations are enforced in one place, identically in
// the browser demo, the Node server and the test runner.

import { evaluate, truthy, renderTemplate, dates } from './expr.js';
import { MemoryStore } from './store.js';
import { normalizeSpec } from './spec.js';

export class StudioError extends Error {
  constructor(code, message, details) { super(message); this.code = code; this.details = details; }
}

const META = new Set(['id', '_e', 'created_at', 'updated_at', 'created_by', 'updated_by']);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class App {
  constructor(spec, { store, today, clock } = {}) {
    this.spec = normalizeSpec(spec);
    this.store = store || new MemoryStore();
    this.fixedToday = today || null;
    this.clock = clock || null;
    this.audit = [];
    this.notifications = [];
    this._idx = null; this._idxVersion = -1;
    this._memo = new WeakMap(); this._memoVersion = -1;
    this.depth = 0;
  }

  seed() {
    for (const [eid, rows] of Object.entries(this.spec.seed || {})) {
      if (this.store.all(eid).length) continue;
      for (const r of rows) this.create({ id: 'system', name: 'Setup', role: '__system' }, eid, r, { system: true, skipAutomations: true });
    }
    return this;
  }
  // ---------- spec helpers ----------
  entity(id) {
    const e = this.spec.entityMap[id];
    if (!e) throw new StudioError('unknown_entity', `Unknown entity '${id}'`);
    return e;
  }
  field(ent, name) { return ent.fieldMap[name]; }
  today() { return this.fixedToday || new Date().toISOString().slice(0, 10); }
  now() { return this.clock ? this.clock() : (this.fixedToday ? this.fixedToday + 'T12:00:00Z' : new Date().toISOString()); }
  user(userOrId) {
    if (userOrId && typeof userOrId === 'object') return userOrId;
    const u = this.spec.users.find((x) => x.id === userOrId);
    if (!u) throw new StudioError('unknown_user', `Unknown user '${userOrId}'`);
    return u;
  }
  role(u) { return this.spec.roleMap[u.role] || { id: u.role, default: 'none' }; }

  // ---------- indexes / memo ----------
  children(entityId, via, parentId) {
    if (this._idxVersion !== this.store.version) { this._idx = new Map(); this._idxVersion = this.store.version; }
    const key = entityId + '|' + via;
    let m = this._idx.get(key);
    if (!m) {
      m = new Map();
      for (const r of this.store.all(entityId)) { const k = r[via]; if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
      this._idx.set(key, m);
    }
    return m.get(parentId) || [];
  }
  memo(row) {
    const mv = this.store.version + '|' + this.today();
    if (this._memoVersion !== mv) { this._memo = new WeakMap(); this._memoVersion = mv; }
    let m = this._memo.get(row); if (!m) { m = new Map(); this._memo.set(row, m); } return m;
  }

  // ---------- expression context ----------
  ctx(ent, row, vars = {}) {
    const app = this;
    const self = {
      today: () => app.today(),
      now: () => app.now(),
      holidays: app.spec.settings?.holidays || [],
      get(path) { return app.resolve(ent, row, path, vars); },
      label(name) { const f = ent?.fieldMap[name]; const v = row?.[name]; if (!f) return v ?? ''; if (f.type === 'enum') return f.options.find((o) => o.id === v)?.label ?? v ?? ''; if (ent.workflow && name === ent.workflow.field) return ent.workflow.stateMap[v]?.label ?? v; return v ?? ''; },
      scope(r, extra = {}) {
        const e = r && r._e ? app.entity(r._e) : ent;
        return app.ctx(e, r, { ...vars, ...extra, parent: row, _parentEnt: ent });
      },
    };
    return self;
  }
  eval(src, ent, row, vars) { return evaluate(src, this.ctx(ent, row, vars)); }
  test(src, ent, row, vars) { if (src === undefined || src === null || src === true) return true; if (src === false) return false; return truthy(this.eval(src, ent, row, vars)); }

  resolve(ent, row, path, vars) {
    const [head, ...rest] = path;
    let val, curEnt = ent;
    if (head in vars && !(row && ent?.fieldMap[head])) {
      val = vars[head];
      curEnt = head === 'old' ? ent : head === 'parent' ? vars._parentEnt : (val && val._e ? this.entity(val._e) : null);
      if (head === 'user' || head === 'settings' || head === 'input') curEnt = null;
    } else if (head === 'settings') { val = this.spec.settings || {}; curEnt = null; }
    else if (head === 'user' && vars.user) { val = vars.user; curEnt = null; }
    else if (head === 'rows' && vars.rows) { val = vars.rows; curEnt = null; }
    else {
      val = this.fieldValue(ent, row, head, rest.length > 0);
      const hf = ent?.fieldMap[head];
      curEnt = hf?.type === 'ref' ? this.entity(hf.ref) : ent?.collectionMap[head] ? this.entity(ent.collectionMap[head].entity) : ent;
    }
    for (let i = 0; i < rest.length; i++) {
      if (val == null) return null;
      const seg = rest[i];
      if (curEnt && val && typeof val === 'object' && !Array.isArray(val)) {
        val = this.fieldValue(curEnt, val, seg, i < rest.length - 1);
        const f = curEnt.fieldMap[seg];
        curEnt = f && f.type === 'ref' ? this.entity(f.ref) : (curEnt.collectionMap[seg] ? this.entity(curEnt.collectionMap[seg].entity) : null);
        if (f && f.type === 'ref' && i < rest.length - 1) { /* already dereferenced by fieldValue */ }
      } else if (typeof val === 'object') {
        const v = val[seg];
        if (v && typeof v === 'object' && v._e) curEnt = this.entity(v._e);
        val = v;
      } else return null;
    }
    return val === undefined ? null : val;
  }

  // Returns a field's value. For ref fields, `deref` returns the referenced record.
  fieldValue(ent, row, name, deref = false) {
    if (!row) return null;
    if (META.has(name)) return row[name] ?? null;
    const coll = ent.collectionMap[name];
    if (coll) {
      const ce = this.entity(coll.entity);
      const base = coll.via ? this.children(coll.entity, coll.via, row.id) : this.store.all(coll.entity).filter((r) => r.id !== row.id);
      const cond = coll.where || coll.match;
      return cond ? base.filter((r) => this.test(cond, ce, r, { parent: row, _parentEnt: ent })) : base;
    }
    const f = ent.fieldMap[name];
    if (!f) {
      if (name in row) return row[name];
      throw new StudioError('unknown_field', `Unknown field '${name}' on ${ent.id}`);
    }
    if (f.formula) {
      const m = this.memo(row);
      if (m.has(name)) { const hv = m.get(name); return f.type === 'ref' && deref && hv != null ? this.store.get(f.ref, hv) : hv; }
      if (++this.depth > 60) { this.depth = 0; throw new StudioError('cycle', `Formula cycle at ${ent.id}.${name}`); }
      let v;
      try { v = this.eval(f.formula, ent, row, {}); } finally { this.depth--; }
      if (typeof v === 'number' && (f.type === 'money')) v = Math.round(v * 100) / 100;
      m.set(name, v);
      return f.type === 'ref' && deref ? this.store.get(f.ref, v) : v;
    }
    const v = row[name] ?? null;
    if (f.type === 'ref' && deref) return v == null ? null : this.store.get(f.ref, v);
    return v;
  }

  // ---------- access control ----------
  access(u, ent) {
    const role = this.role(u);
    const rule = ent.access?.[u.role];
    const base = role.default || 'none';
    const def = base === 'all' ? { read: true, create: true, update: true, delete: true }
      : base === 'read' ? { read: true, create: false, update: false, delete: false }
      : { read: false, create: false, update: false, delete: false };
    if (rule === undefined) return { ...def, hide: [], readonly: [] };
    if (rule === 'all') return { read: true, create: true, update: true, delete: true, hide: [], readonly: [] };
    if (rule === 'read') return { read: true, create: false, update: false, delete: false, hide: [], readonly: [] };
    if (rule === 'none') return { read: false, create: false, update: false, delete: false, hide: [], readonly: [] };
    return { read: rule.read ?? def.read, create: rule.create ?? def.create, update: rule.update ?? def.update, delete: rule.delete ?? def.delete, hide: rule.hide || [], readonly: rule.readonly || [] };
  }
  can(u, action, ent, row) {
    u = this.user(u); ent = typeof ent === 'string' ? this.entity(ent) : ent;
    const a = this.access(u, ent)[action];
    if (a === true || a === false) return a;
    if (row === undefined) return a != null; // some rows possibly
    return this.test(a, ent, row, { user: u });
  }
  hiddenFields(u, ent) {
    u = this.user(u);
    const role = this.role(u);
    const hidden = new Set(this.access(u, ent).hide);
    for (const f of ent.fields) {
      if ((role.hide_types || []).includes(f.type)) hidden.add(f.id);
      if ((role.hide_fields || []).includes(`${ent.id}.${f.id}`) || (role.hide_fields || []).includes(`*.${f.id}`)) hidden.add(f.id);
      if (f.hidden_from && f.hidden_from.includes(u.role)) hidden.add(f.id);
      if (f.visible_to && !f.visible_to.includes(u.role)) hidden.add(f.id);
    }
    return hidden;
  }

  // ---------- reads ----------
  view(u, entId, row) {
    u = this.user(u); const ent = this.entity(entId);
    const hidden = this.hiddenFields(u, ent);
    const out = { id: row.id, _e: ent.id };
    for (const f of ent.fields) {
      if (hidden.has(f.id)) continue;
      let v = this.fieldValue(ent, row, f.id);
      out[f.id] = v;
    }
    out._title = this.title(ent, row);
    out._subtitle = ent.subtitle ? safe(() => this.eval(ent.subtitle, ent, row, { user: u })) : null;
    out._alerts = this.alerts(u, ent, row);
    out._meta = { created_at: row.created_at, updated_at: row.updated_at, created_by: row.created_by };
    return out;
  }
  title(ent, row) {
    if (!row) return '';
    if (ent.title && ent.fieldMap[ent.title]) {
      const v = this.fieldValue(ent, row, ent.title);
      const f = ent.fieldMap[ent.title];
      if (f.type === 'ref') { const r = this.store.get(f.ref, v); return r ? this.title(this.entity(f.ref), r) : row.id; }
      return v == null || v === '' ? row.id : String(v);
    }
    if (ent.title) { const v = safe(() => this.eval(ent.title, ent, row, {})); return v == null || v === '' ? row.id : String(v); }
    return row.id;
  }
  alerts(u, ent, row) {
    return (ent.alerts || []).filter((a) => (!a.roles || a.roles.includes(u.role)) && safe(() => this.test(a.when, ent, row, { user: u }), false))
      .map((a) => ({ id: a.id, tone: a.tone || 'warn', message: a.message.includes('{{') ? renderTemplate(a.message, this.ctx(ent, row, { user: u })) : a.message }));
  }
  rows(u, entId, { where, search, sort, limit } = {}) {
    u = this.user(u); const ent = this.entity(entId);
    const acc = this.access(u, ent);
    if (acc.read === false) throw new StudioError('forbidden', `${u.name} cannot see ${ent.plural}`);
    let rows = this.store.all(ent.id);
    if (acc.read !== true) rows = rows.filter((r) => this.test(acc.read, ent, r, { user: u }));
    if (where) rows = rows.filter((r) => this.test(where, ent, r, { user: u }));
    if (search) {
      const q = search.toLowerCase();
      const fields = ent.search || ent.fields.filter((f) => ['text', 'email', 'phone', 'enum'].includes(f.type)).map((f) => f.id);
      rows = rows.filter((r) => r.id.toLowerCase().includes(q) || this.title(ent, r).toLowerCase().includes(q) || fields.some((f) => String(r[f] ?? '').toLowerCase().includes(q)));
    }
    const s = sort || ent.list?.sort;
    if (s) {
      const [fieldExpr, dir] = typeof s === 'string' ? s.split(/\s+/) : [s.field, s.dir];
      const k = (r) => safe(() => this.eval(fieldExpr, ent, r, { user: u }));
      const d = (dir || 'asc').toLowerCase() === 'desc' ? -1 : 1;
      rows = rows.map((r) => [k(r), r]).sort((a, b) => (a[0] == null) - (b[0] == null) || (a[0] < b[0] ? -d : a[0] > b[0] ? d : 0)).map((x) => x[1]);
    }
    if (limit) rows = rows.slice(0, limit);
    return rows;
  }
  list(u, entId, opts) { const rows = this.rows(u, entId, opts); return rows.map((r) => this.view(u, entId, r)); }
  get(u, entId, id) {
    u = this.user(u); const ent = this.entity(entId);
    const row = this.store.get(ent.id, id);
    if (!row) throw new StudioError('not_found', `${ent.label} ${id} not found`);
    if (!this.can(u, 'read', ent, row)) throw new StudioError('forbidden', `${u.name} cannot see ${ent.label} ${id}`);
    return this.view(u, ent.id, row);
  }
  // Full record page: fields, workflow, related collections, documents.
  page(u, entId, id) {
    u = this.user(u); const ent = this.entity(entId);
    const row = this.store.get(ent.id, id);
    const rec = this.get(u, entId, id);
    const related = [];
    for (const c of ent.collections) {
      const ce = this.entity(c.entity);
      if (c.hidden || !this.can(u, 'read', ce)) continue;
      const kids = this.fieldValue(ent, row, c.id).filter((r) => this.can(u, 'read', ce, r));
      related.push({ id: c.id, label: c.label, entity: c.entity, via: c.via, layout: c.layout || null, first: !!c.first, canCreate: this.can(u, 'create', ce), columns: (c.columns || ce.list?.columns || ce.fields.slice(0, 4).map((f) => f.id)).filter((f) => !this.hiddenFields(u, ce).has(f)), rows: kids.map((k) => this.view(u, ce.id, k)) });
    }
    return {
      record: rec,
      entity: ent.id,
      canUpdate: this.can(u, 'update', ent, row),
      canDelete: this.can(u, 'delete', ent, row),
      readonly: [...this.readonlyFields(u, ent, row)],
      transitions: this.transitionsFor(u, ent, row),
      related,
      documents: this.spec.documents.filter((d) => d.entity === ent.id && (!d.roles || d.roles.includes(u.role)) && safe(() => this.test(d.when, ent, row, { user: u }), false)).map((d) => ({ id: d.id, label: d.label })),
      history: this.audit.filter((a) => a.entity === ent.id && a.id === id).slice(-20).reverse(),
    };
  }
  readonlyFields(u, ent, row) {
    const s = new Set(this.access(u, ent).readonly);
    for (const f of ent.fields) {
      if (f.formula || f.readonly === true) s.add(f.id);
      if (ent.workflow && f.id === ent.workflow.field) s.add(f.id);
      if (typeof f.readonly === 'string' && row && safe(() => this.test(f.readonly, ent, row, { user: u }), false)) s.add(f.id);
      if (f.editable_by && !f.editable_by.includes(u.role)) s.add(f.id);
    }
    if (ent.workflow && row) {
      const st = ent.workflow.stateMap[row[ent.workflow.field]];
      if (st?.locked) for (const f of ent.fields) if (!(st.editable || []).includes(f.id)) s.add(f.id);
    }
    return s;
  }

  // ---------- writes ----------
  coerce(f, v) {
    if (v === undefined) return undefined;
    if (v === '' || v === null) return null;
    switch (f.type) {
      case 'number': case 'money': case 'percent': case 'integer': {
        const n = typeof v === 'number' ? v : Number(String(v).replace(/[$,%\s]/g, ''));
        if (Number.isNaN(n)) throw new StudioError('invalid', `${f.label} must be a number`, { field: f.id });
        return f.type === 'integer' ? Math.round(n) : f.type === 'money' ? Math.round(n * 100) / 100 : n;
      }
      case 'bool': return v === true || v === 'true' || v === 1 || v === 'yes';
      case 'date': {
        const s = String(v).slice(0, 10);
        if (!dates.isDate(s)) throw new StudioError('invalid', `${f.label} must be a date (YYYY-MM-DD)`, { field: f.id });
        return s;
      }
      case 'time': {
        const t = dates.parseTime(v);
        if (!t) throw new StudioError('invalid', `${f.label} must be a time (like 9:30am)`, { field: f.id });
        return t;
      }
      case 'enum': {
        const opt = f.options.find((o) => o.id === v || o.label === v);
        if (!opt) throw new StudioError('invalid', `${f.label}: '${v}' is not one of ${f.options.map((o) => o.label).join(', ')}`, { field: f.id });
        return opt.id;
      }
      case 'ref': {
        const id = typeof v === 'object' ? v.id : String(v);
        if (!this.store.get(f.ref, id)) throw new StudioError('invalid', `${f.label}: ${id} does not exist`, { field: f.id });
        return id;
      }
      case 'multi': return Array.isArray(v) ? v : String(v).split(/\s*[,;]\s*/).filter(Boolean);
      default: return String(v);
    }
  }

  validate(u, ent, row, op, old) {
    const errors = [], warnings = [];
    for (const f of ent.fields) {
      if (f.formula) continue;
      const req = f.required === true || (typeof f.required === 'string' && safe(() => this.test(f.required, ent, row, { user: u, old }), false));
      if (req && (row[f.id] === null || row[f.id] === undefined || row[f.id] === '')) errors.push({ field: f.id, message: `${f.label} is required` });
      if (f.unique && row[f.id] != null && this.store.all(ent.id).some((r) => r.id !== row.id && String(r[f.id]).toLowerCase() === String(row[f.id]).toLowerCase()))
        errors.push({ field: f.id, message: `${f.label} '${row[f.id]}' already exists` });
      if (row[f.id] != null && f.min != null && Number(row[f.id]) < f.min) errors.push({ field: f.id, message: `${f.label} must be at least ${f.min}` });
      if (row[f.id] != null && f.max != null && Number(row[f.id]) > f.max) errors.push({ field: f.id, message: `${f.label} must be at most ${f.max}` });
    }
    for (const r of ent.rules) {
      if (r.on && !r.on.includes(op)) continue;
      const vars = { user: u, old };
      if (r.when && !safe(() => this.test(r.when, ent, row, vars), false)) continue;
      let ok;
      try { ok = this.test(r.check, ent, row, vars); } catch (e) { ok = false; }
      if (!ok) (r.severity === 'warning' ? warnings : errors).push({ rule: r.id, field: r.field, message: this.msg(r.message, ent, row, vars) });
    }
    return { errors, warnings };
  }
  msg(m, ent, row, vars) { return m && m.includes('{{') ? renderTemplate(m, this.ctx(ent, row, vars)) : m; }

  create(u, entId, values = {}, { system = false, skipAutomations = false } = {}) {
    u = this.user(u); const ent = this.entity(entId);
    if (!system && !this.can(u, 'create', ent)) throw new StudioError('forbidden', `${u.name} (${this.role(u).label}) cannot create ${ent.plural}`);
    const row = { id: values.id || this.store.nextId(ent.id, ent.prefix), _e: ent.id };
    const hidden = system ? new Set() : this.hiddenFields(u, ent);
    for (const f of ent.fields) {
      if (f.formula) continue;
      if (values[f.id] !== undefined && !system && hidden.has(f.id)) throw new StudioError('forbidden', `${u.name} cannot set ${f.label}`);
      if (values[f.id] !== undefined) row[f.id] = this.coerce(f, values[f.id]);
    }
    if (ent.workflow) {
      const wf = ent.workflow;
      if (row[wf.field] != null && !system) throw new StudioError('invalid', `${wf.label || 'Status'} is set by the workflow`);
      if (row[wf.field] == null) row[wf.field] = wf.initial;
    }
    for (const f of ent.fields) if (row[f.id] == null && !f.formula) {
      if (f.defaultExpr) row[f.id] = this.coerce(f, this.eval(f.defaultExpr, ent, row, { user: u }));
      else if (f.defaultValue !== undefined) row[f.id] = this.coerce(f, f.defaultValue);
    }
    row.created_at = this.now(); row.created_by = u.id; row.updated_at = row.created_at;
    if (!system && !this.can(u, 'create', ent, row)) throw new StudioError('forbidden', `${u.name} cannot create this ${ent.label.toLowerCase()} (outside their access)`);
    const { errors, warnings } = this.validate(u, ent, row, 'create');
    if (errors.length) throw new StudioError('validation', errors.map((e) => e.message.replace(/[.!?]?$/, (m) => m || '.')).join(' '), { errors, warnings });
    this.store.insert(ent.id, row);
    this.log(u, 'create', ent, row.id, null, row);
    if (!skipAutomations) {
      this.runAutomations(u, ent, row, 'create', null);
      if (ent.workflow) this.runAutomations(u, ent, this.store.get(ent.id, row.id), `enter:${row[ent.workflow.field]}`, null);
      this.touchParents(u, ent, this.store.get(ent.id, row.id), null);
    }
    return { record: this.view(u, ent.id, this.store.get(ent.id, row.id)), warnings };
  }

  update(u, entId, id, values = {}, { system = false } = {}) {
    u = this.user(u); const ent = this.entity(entId);
    const old = this.store.get(ent.id, id);
    if (!old) throw new StudioError('not_found', `${ent.label} ${id} not found`);
    if (!system && !this.can(u, 'update', ent, old)) throw new StudioError('forbidden', `${u.name} (${this.role(u).label}) cannot edit this ${ent.label.toLowerCase()}`);
    const row = { ...old };
    const ro = system ? new Set() : this.readonlyFields(u, ent, old);
    const hidden = system ? new Set() : this.hiddenFields(u, ent);
    for (const [k, v] of Object.entries(values)) {
      const f = ent.fieldMap[k];
      if (!f) throw new StudioError('invalid', `Unknown field '${k}'`);
      if (f.formula) continue;
      if (!system && (ro.has(k) || hidden.has(k))) {
        if (JSON.stringify(this.coerce(f, v)) === JSON.stringify(old[k] ?? null)) continue;
        throw new StudioError('forbidden', `${f.label} can't be changed by ${u.name} here`);
      }
      row[k] = this.coerce(f, v);
    }
    row.updated_at = this.now(); row.updated_by = u.id;
    if (!system && !this.can(u, 'update', ent, row)) throw new StudioError('forbidden', `That change would move this ${ent.label.toLowerCase()} outside ${u.name}'s access`);
    const { errors, warnings } = this.validate(u, ent, row, 'update', old);
    if (errors.length) throw new StudioError('validation', errors.map((e) => e.message.replace(/[.!?]?$/, (m) => m || '.')).join(' '), { errors, warnings });
    this.store.update(ent.id, id, row);
    this.log(u, 'update', ent, id, old, row);
    this.runAutomations(u, ent, row, 'update', old);
    this.touchParents(u, ent, this.store.get(ent.id, id), old);
    return { record: this.view(u, ent.id, this.store.get(ent.id, id)), warnings };
  }

  remove(u, entId, id) {
    u = this.user(u); const ent = this.entity(entId);
    const old = this.store.get(ent.id, id);
    if (!old) throw new StudioError('not_found', `${ent.label} ${id} not found`);
    if (!this.can(u, 'delete', ent, old)) throw new StudioError('forbidden', `${u.name} cannot delete this ${ent.label.toLowerCase()}`);
    for (const other of this.spec.entities) for (const f of other.fields) if (f.type === 'ref' && f.ref === ent.id && !f.formula) {
      if (this.store.all(other.id).some((r) => r[f.id] === id)) {
        if (f.on_delete === 'cascade') { for (const r of this.store.all(other.id).filter((r) => r[f.id] === id)) this.remove({ ...u, role: '__system' in u ? u.role : u.role }, other.id, r.id); }
        else throw new StudioError('in_use', `Can't delete: ${other.plural} still point to this ${ent.label.toLowerCase()}`);
      }
    }
    this.store.remove(ent.id, id);
    this.log(u, 'delete', ent, id, old, null);
    this.touchParents(u, ent, null, old);
  }

  // Re-run automations on parents when a child changes (e.g. quote lines → quote margin check).
  touchParents(u, ent, row, old) {
    for (const f of ent.fields) if (f.type === 'ref' && f.touch_parent) {
      const pid = (row || old)[f.id]; if (!pid) continue;
      const pe = this.entity(f.ref); const prow = this.store.get(pe.id, pid); if (!prow) continue;
      this.runAutomations(u, pe, prow, 'child_change', prow);
    }
  }

  // ---------- workflow ----------
  transitionsFor(u, ent, row) {
    const acts = (ent.actions || []).filter((a) => !a.when || safe(() => this.test(a.when, ent, row, { user: u }), false)).map((t) => {
      const blocked = this.transitionBlocks(u, ent, row, t, {}, true);
      return { id: t.id, label: t.label, to: null, tone: t.tone || null, inputs: t.inputs || [], allowed: blocked.length === 0, reasons: blocked, action: true };
    }).filter((t) => !t.reasons.some((r) => r.kind === 'role'));
    if (!ent.workflow) return acts;
    const cur = row[ent.workflow.field];
    return [...ent.workflow.transitions.filter((t) => (!t.from || t.from.includes(cur) || t.from.includes('*')) && t.to !== cur || (t.from && t.from.includes(cur) && t.to === cur))
      .filter((t) => !t.hidden_when || !safe(() => this.test(t.hidden_when, ent, row, { user: u }), false))
      .map((t) => {
        const blocked = this.transitionBlocks(u, ent, row, t, {}, true);
        return { id: t.id, label: t.label, to: t.to, tone: t.tone || null, inputs: t.inputs || [], allowed: blocked.length === 0, reasons: blocked };
      })
      .filter((t) => !(t.reasons.some((r) => r.kind === 'role') && ent.workflow.hide_unpermitted !== false)), ...acts];
  }
  transitionBlocks(u, ent, row, t, input, preview = false) {
    const out = [];
    if (t.roles && !t.roles.includes(u.role)) out.push({ kind: 'role', message: `Only ${t.roles.map((r) => this.spec.roleMap[r]?.label || r).join(' or ')} can ${t.label.toLowerCase()}` });
    if (!this.can(u, 'update', ent, row) && !t.roles) out.push({ kind: 'role', message: `${u.name} cannot change this ${ent.label.toLowerCase()}` });
    for (const g of t.guards || []) {
      if (g.unless_role && g.unless_role.includes(u.role)) continue;
      let ok; try { ok = this.test(g.check, ent, row, { user: u, input }); } catch (e) { ok = false; }
      if (!ok) out.push({ kind: 'guard', message: this.msg(g.message, ent, row, { user: u, input }) });
    }
    for (const fid of t.require || []) {
      const v = row[fid];
      if (v == null || v === '') out.push({ kind: 'require', field: fid, message: `${ent.fieldMap[fid]?.label || fid} is required to ${t.label.toLowerCase()}` });
    }
    if (!preview) for (const i of t.inputs || []) if (i.required && (input[i.id] == null || input[i.id] === '')) out.push({ kind: 'input', message: `${i.label} is required` });
    return out;
  }
  transition(u, entId, id, tid, input = {}, { system = false } = {}) {
    u = this.user(u); const ent = this.entity(entId);
    const wf = ent.workflow;
    const action = (ent.actions || []).find((a) => a.id === tid);
    const t = action || wf?.transitionMap[tid]; if (!t) throw new StudioError('invalid', `Unknown action '${tid}'`);
    const old = this.store.get(ent.id, id);
    if (!old) throw new StudioError('not_found', `${ent.label} ${id} not found`);
    if (!system && !this.can(u, 'read', ent, old)) throw new StudioError('forbidden', `${u.name} cannot see this ${ent.label.toLowerCase()}`);
    const cur = wf ? old[wf.field] : null;
    if (action && action.when && !this.test(action.when, ent, old, { user: u })) throw new StudioError('invalid', `${t.label} isn't available right now`);
    if (!action && t.from && !t.from.includes(cur) && !t.from.includes('*')) throw new StudioError('invalid', `Can't ${t.label.toLowerCase()} from ${wf.stateMap[cur]?.label || cur}`);
    const pre = { ...old };
    for (const i of t.inputs || []) if (i.field && input[i.id] !== undefined && input[i.id] !== '') pre[i.field] = this.coerce(ent.fieldMap[i.field], input[i.id]);
    const blocks = system ? [] : this.transitionBlocks(u, ent, pre, t, input);
    if (blocks.length) throw new StudioError('blocked', blocks.map((b) => b.message).join('; '), { reasons: blocks });
    const row = { ...old, updated_at: this.now(), updated_by: u.id };
    if (!action) row[wf.field] = t.to;
    const vars = { user: u, old, input };
    for (const [k, expr] of Object.entries(t.set || {})) row[k] = this.coerce(ent.fieldMap[k], this.eval(expr, ent, row, vars));
    for (const i of t.inputs || []) if (i.field && input[i.id] !== undefined) row[i.field] = this.coerce(ent.fieldMap[i.field], input[i.id]);
    const { errors, warnings } = this.validate(u, ent, row, 'update', old);
    if (errors.length) throw new StudioError('validation', errors.map((e) => e.message.replace(/[.!?]?$/, (m) => m || '.')).join(' '), { errors, warnings });
    this.store.update(ent.id, id, row);
    this.log(u, action ? 'action' : 'transition', ent, id, old, row, { transition: t.id, label: t.label, from: cur, to: action ? cur : t.to, input });
    const after = this.store.get(ent.id, id);
    this.runActions(u, ent, after, t.effects || [], { old, input });
    this.runAutomations(u, ent, this.store.get(ent.id, id), `transition:${t.id}`, old, { input });
    if (!action && cur !== t.to) this.runAutomations(u, ent, this.store.get(ent.id, id), `enter:${t.to}`, old, { input });
    this.runAutomations(u, ent, this.store.get(ent.id, id), 'update', old);
    this.touchParents(u, ent, this.store.get(ent.id, id), old);
    return { record: this.view(u, ent.id, this.store.get(ent.id, id)), warnings };
  }

  // ---------- automations ----------
  runAutomations(u, ent, row, event, old, extra = {}) {
    if (!row) return;
    if (this.depth > 20) throw new StudioError('cycle', `Automation loop on ${ent.id} (${event})`);
    for (const a of ent.automations) {
      const ons = Array.isArray(a.on) ? a.on : [a.on];
      const matches = ons.some((o) => o === event || (o === 'save' && (event === 'create' || event === 'update')) || (o === 'change' && ['create', 'update', 'child_change'].includes(event)));
      if (!matches) continue;
      const cur = this.store.get(ent.id, row.id) || row;
      const vars = { user: u, old, ...extra };
      if (a.when && !safe(() => this.test(a.when, ent, cur, vars), false)) continue;
      if (a.once) { const key = `_auto_${a.id}`; if (cur[key]) continue; this.store.update(ent.id, cur.id, { ...cur, [key]: this.today() }); }
      this.depth++;
      try { this.runActions(u, ent, this.store.get(ent.id, cur.id) || cur, a.do, vars, a); } finally { this.depth--; }
    }
  }
  runActions(u, ent, row, actions, vars, auto) {
    const sys = { id: 'system', name: auto ? `Automation: ${auto.label || auto.id}` : 'System', role: '__system' };
    for (const act of actions || []) {
      const cur = this.store.get(ent.id, row.id) || row;
      const v = { user: u, ...vars };
      if (act.set) {
        const patch = {};
        for (const [k, e] of Object.entries(act.set)) patch[k] = this.eval(e, ent, cur, v);
        const changed = Object.entries(patch).some(([k, val]) => JSON.stringify(this.coerce(ent.fieldMap[k], val)) !== JSON.stringify(cur[k] ?? null));
        if (changed) this.update(sys, ent.id, cur.id, patch, { system: true });
      }
      if (act.create) {
        const ce = this.entity(act.create.entity);
        const vals = {};
        for (const [k, e] of Object.entries(act.create.values || {})) vals[k] = this.eval(e, ent, cur, v);
        if (act.create.unless_exists) {
          const exists = this.store.all(ce.id).some((r) => this.test(act.create.unless_exists, ce, r, { ...v, parent: cur, _parentEnt: ent }));
          if (exists) continue;
        }
        this.create(sys, ce.id, vals, { system: true });
      }
      if (act.update_related) {
        const pth = act.update_related.path.split('.');
        let target = this.resolve(ent, cur, pth, {});
        if (typeof target === 'string') { const lf = ent.fieldMap[pth[0]]; if (pth.length === 1 && lf?.type === 'ref') target = this.store.get(lf.ref, target); }
        const list = Array.isArray(target) ? target : target ? [target] : [];
        for (const t of list) {
          const te = this.entity(t._e);
          const patch = {};
          for (const [k, e] of Object.entries(act.update_related.set)) patch[k] = this.eval(e, te, t, { ...v, parent: cur, _parentEnt: ent });
          this.update(sys, te.id, t.id, patch, { system: true });
        }
      }
      if (act.transition) {
        const t = ent.workflow.transitionMap[act.transition];
        if (t && (!t.from || t.from.includes(cur[ent.workflow.field]))) this.transition(sys, ent.id, cur.id, act.transition, {}, { system: true });
      }
      if (act.notify) {
        const n = act.notify;
        this.notifications.push({
          id: `N-${(parseInt(String(this.notifications[this.notifications.length - 1]?.id || 'N-0').slice(2), 10) || 0) + 1}`, at: this.now(), entity: ent.id, record: cur.id, title: this.title(ent, cur),
          to_role: n.to_role || null, to_user: n.to_user ? this.eval(n.to_user, ent, cur, v) : null,
          message: renderTemplate(n.message, this.ctx(ent, cur, v)), tone: n.tone || 'info', done: false, source: auto?.id,
        });
      }
    }
  }
  // Daily scheduler: runs `on: daily` automations against every record.
  runDaily() {
    const sys = { id: 'system', name: 'Daily run', role: '__system' };
    let fired = 0; const before = this.notifications.length;
    for (const ent of this.spec.entities) {
      const daily = ent.automations.filter((a) => (Array.isArray(a.on) ? a.on : [a.on]).includes('daily'));
      if (!daily.length) continue;
      for (const row of this.store.all(ent.id)) {
        for (const a of daily) {
          const cur = this.store.get(ent.id, row.id); if (!cur) continue;
          if (a.when && !safe(() => this.test(a.when, ent, cur, { user: sys }), false)) continue;
          const key = `_auto_${a.id}`;
          if (a.once !== false && cur[key]) continue; // daily automations fire once per record unless once:false
          if (a.once !== false) this.store.update(ent.id, cur.id, { ...cur, [key]: this.today() });
          this.runActions(sys, ent, this.store.get(ent.id, cur.id), a.do, { user: sys }, a); fired++;
        }
      }
    }
    return { fired, notifications: this.notifications.length - before };
  }
  inbox(u) {
    u = this.user(u);
    return this.notifications.filter((n) => !n.done && (n.to_role === u.role || n.to_user === u.id || (n.to_role === '*')) && safe(() => this.can(u, 'read', n.entity, this.store.get(n.entity, n.record)), false)).reverse();
  }

  log(u, op, ent, id, before, after, extra = {}) {
    const changes = {};
    if (before && after) for (const k of Object.keys({ ...before, ...after })) if (!k.startsWith('_') && !['updated_at', 'updated_by'].includes(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k])) changes[k] = [before[k] ?? null, after[k] ?? null];
    this.audit.push({ at: this.now(), user: u.id, user_name: u.name, op, entity: ent.id, id, changes, ...extra });
    if (this.audit.length > 5000) this.audit.splice(0, 1000);
  }

  // ---------- dashboards ----------
  dashboards(u) { u = this.user(u); return this.spec.dashboards.filter((d) => !d.roles || d.roles.includes(u.role)).map((d) => ({ id: d.id, label: d.label })); }
  dashboard(u, id) {
    u = this.user(u);
    const d = this.spec.dashboards.find((x) => x.id === id);
    if (!d) throw new StudioError('not_found', `Dashboard ${id} not found`);
    if (d.roles && !d.roles.includes(u.role)) throw new StudioError('forbidden', `${u.name} cannot open ${d.label}`);
    return { id: d.id, label: d.label, widgets: d.widgets.filter((w) => !w.roles || w.roles.includes(u.role)).map((w) => { try { return this.widget(u, w); } catch (e) { return { ...pick(w, ['id', 'type', 'label']), error: e.message }; } }) };
  }
  widget(u, w) {
    const ent = this.entity(w.entity);
    if (!this.can(u, 'read', ent)) return { ...pick(w, ['id', 'type', 'label']), hidden: true };
    const rows = w.type === 'schedule' ? [] : this.rows(u, ent.id, { where: w.where });
    const agg = (rs) => evaluate(w.value || 'count(rows)', { ...this.ctx(ent, null, { user: u, rows: rs }), get: (p) => (p[0] === 'rows' ? rs : this.resolve(ent, null, p, { user: u, rows: rs })), scope: (r) => this.ctx(this.entity(r._e), r, { user: u }) });
    const base = { id: w.id, type: w.type, label: w.label, format: w.format, entity: ent.id, help: w.help };
    if (w.type === 'metric') {
      const v = agg(rows);
      const tone = w.alert_when ? (truthy(evaluate(w.alert_when, { get: (p) => (p[0] === 'value' ? v : null), today: () => this.today(), scope: () => null })) ? 'alert' : 'ok') : null;
      return { ...base, value: v, tone, count: rows.length };
    }
    if (w.type === 'bar' || w.type === 'trend') {
      const groups = new Map();
      for (const r of rows) {
        let k = safe(() => this.eval(w.group, ent, r, { user: u }));
        if (k && typeof k === 'object') k = this.title(this.entity(k._e), k);
        const f = typeof w.group === 'string' && ent.fieldMap[w.group];
        if (f?.type === 'ref' && k) k = this.title(this.entity(f.ref), this.store.get(f.ref, k));
        if (f?.type === 'enum') k = f.options.find((o) => o.id === k)?.label || k;
        if (ent.workflow && w.group === ent.workflow.field) k = ent.workflow.stateMap[k]?.label || k;
        k = k ?? '(none)';
        if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r);
      }
      let out = [...groups.entries()].map(([k, rs]) => ({ key: String(k), value: agg(rs), count: rs.length }));
      if (w.type === 'trend') out.sort((a, b) => (a.key < b.key ? -1 : 1));
      else out.sort((a, b) => (w.sort === 'key' ? (a.key < b.key ? -1 : 1) : (b.value ?? 0) - (a.value ?? 0)));
      if (w.limit) out = w.type === 'trend' ? out.slice(-w.limit) : out.slice(0, w.limit);
      return { ...base, groups: out, target: w.target ?? null };
    }
    if (w.type === 'table' || w.type === 'queue') {
      let rs = w.sort ? this.rows(u, ent.id, { where: w.where, sort: w.sort }) : rows;
      const total = rs.length;
      if (w.limit) rs = rs.slice(0, w.limit);
      const hidden = this.hiddenFields(u, ent);
      const columns = (w.columns || ent.list?.columns || []).filter((c) => !hidden.has(c));
      return { ...base, total, columns, rows: rs.map((r) => ({ ...this.view(u, ent.id, r), _actions: (w.actions || []).map((a) => this.transitionsFor(u, ent, r).find((t) => t.id === a)).filter(Boolean) })) };
    }
    if (w.type === 'schedule') {
      const day = w.day ? this.eval(w.day, ent, null, { user: u }) : this.today();
      return { ...base, schedule: this.schedule(u, ent.id, day, { where: w.where, onlyUsedLanes: !!w.only_used_lanes }) };
    }
    throw new StudioError('invalid', `Unknown widget type ${w.type}`);
  }

  // ---------- schedule (day grid by lane, e.g. appointments by chair) ----------
  // entity.schedule: { date, start, end, lane, hours: ['07:00','18:00'], lane_order, tone_by }
  schedule(u, entId, day, { where, onlyUsedLanes = false } = {}) {
    u = this.user(u); const ent = this.entity(entId); const sc = ent.schedule;
    if (!sc) throw new StudioError('invalid', `${ent.plural} have no schedule`);
    day = day || this.today();
    const rows = this.rows(u, ent.id, { where: `${sc.date} == '${day}'` + (where ? ` and (${where})` : ''), sort: sc.start });
    const laneF = ent.fieldMap[sc.lane]; const laneEnt = laneF?.type === 'ref' ? this.entity(laneF.ref) : null;
    let lanes = laneEnt ? this.store.all(laneEnt.id).map((r) => ({ id: r.id, title: this.title(laneEnt, r), sub: laneEnt.subtitle ? safe(() => this.eval(laneEnt.subtitle, laneEnt, r, { user: u })) : null, row: r }))
      : (laneF?.options || []).map((o) => ({ id: o.id, title: o.label }));
    if (sc.lane_order && laneEnt) lanes.sort((a, b) => (safe(() => this.eval(sc.lane_order, laneEnt, a.row, {})) ?? 0) - (safe(() => this.eval(sc.lane_order, laneEnt, b.row, {})) ?? 0));
    const toneF = sc.tone_by ? ent.fieldMap[sc.tone_by] : null;
    const items = rows.map((r) => {
      const v = this.view(u, ent.id, r);
      const st = ent.workflow?.stateMap[r[ent.workflow.field]];
      const opt = toneF?.options?.find((o) => o.id === r[sc.tone_by]);
      return { id: r.id, lane: r[sc.lane] ?? null, start: this.fieldValue(ent, r, sc.start), end: this.fieldValue(ent, r, sc.end), title: v._title, subtitle: v._subtitle, state: st ? { id: st.id, label: st.label, tone: st.tone || 'neutral' } : null, kind: opt ? { id: opt.id, label: opt.label, color: opt.color || null } : null, alerts: v._alerts };
    }).filter((i) => i.start);
    if (onlyUsedLanes) { const used = new Set(items.map((i) => i.lane)); lanes = lanes.filter((l) => used.has(l.id)); }
    const [from, to] = sc.hours || ['07:00', '18:00'];
    return { entity: ent.id, date: day, from, to, lanes: lanes.map(({ row, ...l }) => l), items, canCreate: this.can(u, 'create', ent), fields: { date: sc.date, start: sc.start, lane: sc.lane } };
  }

  // ---------- documents ----------
  document(u, docId, recordId) {
    u = this.user(u);
    const d = this.spec.documents.find((x) => x.id === docId);
    if (!d) throw new StudioError('not_found', `Document ${docId} not found`);
    if (d.roles && !d.roles.includes(u.role)) throw new StudioError('forbidden', `${u.name} cannot generate ${d.label}`);
    const ent = this.entity(d.entity);
    const row = this.store.get(ent.id, recordId);
    if (!row || !this.can(u, 'read', ent, row)) throw new StudioError('forbidden', `${u.name} cannot see that record`);
    const ctx = this.ctx(ent, row, { user: u, settings: this.spec.settings || {} });
    const body = renderTemplate(d.template, ctx, esc);
    return { id: d.id, label: d.label, title: `${d.label} · ${this.title(ent, row)}`, html: body };
  }

  // ---------- meta for UI ----------
  describeFor(u) {
    u = this.user(u);
    const nav = this.spec.entities.filter((e) => !e.hidden && (!e.nav_roles || e.nav_roles.includes(u.role)) && this.can(u, 'read', e)).map((e) => ({ id: e.id, label: e.plural, group: e.group || null, canCreate: this.can(u, 'create', e) }));
    return { app: this.spec.app, user: u, role: this.role(u), nav, dashboards: this.dashboards(u), users: this.spec.users.map((x) => ({ id: x.id, name: x.name, role: x.role, roleLabel: this.spec.roleMap[x.role]?.label || x.role })), imports: this.spec.imports.filter((i) => !i.roles || i.roles.includes(u.role)).map((i) => ({ id: i.id, label: i.label, entity: i.entity })) };
  }
  schemaFor(u, entId) {
    u = this.user(u); const ent = this.entity(entId); const hidden = this.hiddenFields(u, ent);
    return {
      id: ent.id, label: ent.label, plural: ent.plural,
      fields: ent.fields.filter((f) => !hidden.has(f.id)).map((f) => ({ ...pick(f, ['id', 'label', 'type', 'ref', 'options', 'required', 'help', 'section', 'formula', 'multiline']), required: f.required === true, computed: !!f.formula })),
      workflow: ent.workflow ? { field: ent.workflow.field, states: ent.workflow.states } : null,
      list: { columns: (ent.list?.columns || ent.fields.slice(0, 5).map((f) => f.id)).filter((c) => !hidden.has(c)), filters: ent.list?.filters || [] },
      canCreate: this.can(u, 'create', ent),
      createFields: ent.fields.filter((f) => !f.formula && !hidden.has(f.id) && f.id !== ent.workflow?.field && !f.readonly && (!f.editable_by || f.editable_by.includes(u.role))).map((f) => f.id),
    };
  }
}

function safe(fn, fallback = null) { try { return fn(); } catch { return fallback; } }
function pick(o, ks) { const r = {}; for (const k of ks) if (o[k] !== undefined) r[k] = o[k]; return r; }
