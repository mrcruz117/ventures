export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

interface Snapshot { exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
interface DocRef { set(d: Record<string, unknown>): Promise<void>; onSnapshot(next: (s: Snapshot) => void, err?: (e: { code: string }) => void): () => void }
interface Db { doc(path: string): DocRef }
export interface Peer { peer: string; isMe: boolean; presence: Readonly<Record<string, unknown>> }
interface NamedRoom {
  presence(p: Record<string, Json>): Promise<void>;
  onPeers(fn: (c: { peers: readonly Peer[] }) => void): () => void;
  leave(): Promise<void>;
}
interface Room { join(name: string): Promise<NamedRoom> }
interface ClaudeHost { use(name: 'db'): Promise<Db | null>; use(name: 'room'): Promise<Room | null> }

declare global { interface Window { claude?: ClaudeHost } }

export type ClassicState = { mode: 'classic'; round: number };
export type QuickLog = { i: number; r: number; how: 'vote' | 'night' };
export type QuickState = { mode: 'quick'; phase: 'lobby' | 'talk' | 'vote' | 'night' | 'over'; round: number; out: number[]; log: QuickLog[]; winner?: 'town' | 'poison' };
export type HostState = ClassicState | QuickState;
export type Vote = { k: string; t: number };

const isInt = (x: unknown): x is number => Number.isInteger(x);

function asState(d: Record<string, unknown> | undefined): HostState | null {
  if (!d) return null;
  if (d.mode === 'classic' && isInt(d.round)) return { mode: 'classic', round: d.round };
  if (d.mode === 'quick' && typeof d.phase === 'string' && isInt(d.round) && Array.isArray(d.out) && Array.isArray(d.log)) {
    const phase = (['lobby', 'talk', 'vote', 'night', 'over'] as const).find(p => p === d.phase);
    if (!phase) return null;
    const log = d.log.filter((l): l is QuickLog => !!l && typeof l === 'object' && isInt((l as QuickLog).i) && isInt((l as QuickLog).r) && ((l as QuickLog).how === 'vote' || (l as QuickLog).how === 'night'));
    const winner = d.winner === 'town' || d.winner === 'poison' ? d.winner : undefined;
    return { mode: 'quick', phase, round: d.round, out: d.out.filter(isInt), log, ...(winner ? { winner } : {}) };
  }
  return null;
}

/** Shared party state (db) and who is here with their votes (room presence). Everything degrades to a single-phone page. */
export class Live {
  state: HostState | null = null;
  on = false;
  peers: readonly Peer[] = [];
  me: { i?: number; v?: Vote } = {};
  private ref: DocRef | null = null;
  private room: NamedRoom | null = null;
  private id: string | null = null;
  private writing = false;
  constructor(private onChange: (fresh: boolean) => void) {}

  get busy(): boolean { return this.writing; }

  async connect(id: string): Promise<void> {
    const c = window.claude;
    if (!c || this.id === id) return;
    this.id = id;
    try {
      const db = await c.use('db');
      if (db && this.id === id) {
        this.ref = db.doc(`live/${id}`);
        this.ref.onSnapshot(s => {
          this.state = s.exists ? asState(s.data()) : null;
          this.on = true;
          this.onChange(!s.metadata.hasPendingWrites && !s.metadata.fromCache);
        }, () => { this.on = false; this.onChange(false); });
      }
    } catch { /* single-phone mode */ }
    try {
      const room = await c.use('room');
      if (room && this.id === id) {
        this.room = await room.join(`gp-${id}`);
        this.room.onPeers(ch => { this.peers = ch.peers; this.onChange(false); });
        if (Object.keys(this.me).length) void this.room.presence(this.me).catch(() => undefined);
      }
    } catch { /* single-phone mode */ }
  }

  reset(): void {
    if (this.room) void this.room.leave().catch(() => undefined);
    this.room = null; this.ref = null; this.id = null; this.state = null; this.on = false; this.peers = [];
  }

  async write(s: HostState): Promise<void> {
    if (!this.ref || this.writing) return;
    this.writing = true;
    try { await this.ref.set({ ...s }); } catch { /* keep local state */ }
    this.writing = false;
    this.onChange(false);
  }

  setMe(p: { i?: number; v?: Vote }): void {
    Object.assign(this.me, p);
    if (this.room) void this.room.presence(this.me as Record<string, Json>).catch(() => undefined);
  }

  votes(key: string): Map<number, number> {
    const out = new Map<number, number>();
    for (const p of this.peers) {
      const v = p.presence.v as Partial<Vote> | undefined;
      const i = p.presence.i;
      if (v && v.k === key && isInt(i) && isInt(v.t)) out.set(i, v.t);
    }
    return out;
  }

  here(): Set<number> {
    return new Set(this.peers.map(p => p.presence.i).filter(isInt));
  }
}
