// Storage. MemoryStore is the reference implementation (used in the browser
// and in tests). FileStore (node only, see server/filestore.js) adds an
// append-only journal + periodic snapshots on top of it.

import type { Row } from './types.ts';

export type StoreEvent = { op: 'insert' | 'update'; e: string; id: string; row: Row } | { op: 'remove'; e: string; id: string } | { op: 'restore' };
export interface Snapshot { tables?: Record<string, Row[]>; seq?: Record<string, number> }

export class MemoryStore {
  tables: Record<string, Map<string, Row>>;
  seq: Record<string, number>;
  version: number;
  listeners: ((evt: StoreEvent) => void)[];
  constructor(data?: Snapshot) {
    this.tables = {};
    this.seq = {};
    this.version = 0;
    this.listeners = [];
    if (data) this.restore(data);
  }
  table(e: string): Map<string, Row> { return (this.tables[e] ||= new Map()); }
  all(e: string): Row[] { return [...this.table(e).values()]; }
  get(e: string, id: unknown): Row | null { return this.table(e).get(id as string) || null; }
  nextId(e: string, prefix?: string): string {
    const n = (this.seq[e] = (this.seq[e] || 1000) + 1);
    return `${prefix || e.slice(0, 3).toUpperCase()}-${n}`;
  }
  bumpSeq(e: string, id: string): void {
    const m = /-(\d+)$/.exec(id || '');
    if (m && +m[1] > (this.seq[e] || 1000)) this.seq[e] = +m[1];
  }
  insert(e: string, row: Row): Row {
    if (this.table(e).has(row.id)) throw new Error(`Duplicate id ${row.id}`);
    this.table(e).set(row.id, row); this.bumpSeq(e, row.id); this.touch({ op: 'insert', e, id: row.id, row });
    return row;
  }
  update(e: string, id: string, row: Row): Row { this.table(e).set(id, row); this.touch({ op: 'update', e, id, row }); return row; }
  remove(e: string, id: string): void { this.table(e).delete(id); this.touch({ op: 'remove', e, id }); }
  touch(evt: StoreEvent): void { this.version++; for (const l of this.listeners) l(evt); }
  snapshot(): Required<Snapshot> {
    const tables: Record<string, Row[]> = {};
    for (const [e, m] of Object.entries(this.tables)) tables[e] = [...m.values()].map((r) => ({ ...r }));
    return { tables, seq: { ...this.seq } };
  }
  restore(snap: Snapshot): void {
    this.tables = {};
    for (const [e, rows] of Object.entries(snap.tables || {})) this.tables[e] = new Map(rows.map((r) => [r.id, { ...r }]));
    this.seq = { ...(snap.seq || {}) };
    this.version++;
    for (const l of this.listeners) l({ op: 'restore' });
  }
  fork(): MemoryStore { return new MemoryStore(this.snapshot()); }
}
