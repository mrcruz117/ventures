// Storage. MemoryStore is the reference implementation (used in the browser
// and in tests). FileStore (node only, see server/filestore.js) adds an
// append-only journal + periodic snapshots on top of it.

export class MemoryStore {
  constructor(data) {
    this.tables = {};
    this.seq = {};
    this.version = 0;
    this.listeners = [];
    if (data) this.restore(data);
  }
  table(e) { return (this.tables[e] ||= new Map()); }
  all(e) { return [...this.table(e).values()]; }
  get(e, id) { return this.table(e).get(id) || null; }
  nextId(e, prefix) {
    const n = (this.seq[e] = (this.seq[e] || 1000) + 1);
    return `${prefix || e.slice(0, 3).toUpperCase()}-${n}`;
  }
  bumpSeq(e, id) {
    const m = /-(\d+)$/.exec(id || '');
    if (m && +m[1] > (this.seq[e] || 1000)) this.seq[e] = +m[1];
  }
  insert(e, row) {
    if (this.table(e).has(row.id)) throw new Error(`Duplicate id ${row.id}`);
    this.table(e).set(row.id, row); this.bumpSeq(e, row.id); this.touch({ op: 'insert', e, id: row.id, row });
    return row;
  }
  update(e, id, row) { this.table(e).set(id, row); this.touch({ op: 'update', e, id, row }); return row; }
  remove(e, id) { this.table(e).delete(id); this.touch({ op: 'remove', e, id }); }
  touch(evt) { this.version++; for (const l of this.listeners) l(evt); }
  snapshot() {
    const tables = {};
    for (const [e, m] of Object.entries(this.tables)) tables[e] = [...m.values()].map((r) => ({ ...r }));
    return { tables, seq: { ...this.seq } };
  }
  restore(snap) {
    this.tables = {};
    for (const [e, rows] of Object.entries(snap.tables || {})) this.tables[e] = new Map(rows.map((r) => [r.id, { ...r }]));
    this.seq = { ...(snap.seq || {}) };
    this.version++;
    for (const l of this.listeners) l({ op: 'restore' });
  }
  fork() { return new MemoryStore(this.snapshot()); }
}
