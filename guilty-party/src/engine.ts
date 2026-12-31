import { THEMES, type Item, type ThemeKey } from './themes.ts';

export type Rng = () => number;

export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: Rng, a: readonly T[]): T {
  const v = a[Math.floor(r() * a.length)];
  if (v === undefined) throw new Error('pick from empty list');
  return v;
}

export function shuffle<T>(r: Rng, src: readonly T[]): T[] {
  const a = src.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = a[i] as T;
    a[i] = a[j] as T;
    a[j] = t;
  }
  return a;
}

export const list = (a: readonly string[]): string =>
  a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

const at = <T>(a: readonly T[], i: number): T => {
  const v = a[i];
  if (v === undefined) throw new Error(`index ${i} out of range`);
  return v;
};

export type Stmt =
  | { k: 'self'; by: number; L: number; round: number }
  | { k: 'saw'; by: number; x: number; L: number; round: number; lie?: boolean }
  | { k: 'only'; by: number; L: number; S: number[]; round: number }
  | { k: 'guard'; by: number; S: number[]; round: number }
  | { k: 'key'; by: number; S: number[]; round: number };

type Check =
  | { ok: true }
  | { ok: false; type: 'contra'; p: number }
  | { ok: false; type: 'loc'; s: Stmt | null }
  | { ok: false; type: 'key'; s: Stmt };

let domBuf = new Int32Array(16);

function checkLarge(n: number, nRooms: number, stmts: readonly Stmt[], R: number, hyp: number): Check {
  const dom = Array.from({ length: n }, () => new Set(Array.from({ length: nRooms }, (_, i) => i)));
  const why: (Stmt | null)[] = Array(n).fill(null);
  let access: Stmt | null = null;
  const cut = (p: number, keep: (r: number) => boolean, s: Stmt) => {
    const d = at(dom, p);
    for (const r of [...d]) if (!keep(r)) { d.delete(r); if (r === R && !why[p]) why[p] = s; }
  };
  for (const s of stmts) {
    if (s.by === hyp) continue;
    if (s.k === 'self') cut(s.by, r => r === s.L, s);
    else if (s.k === 'saw') { cut(s.by, r => r === s.L, s); cut(s.x, r => r === s.L, s); }
    else if (s.k === 'only') for (let p = 0; p < n; p++) s.S.includes(p) ? cut(p, r => r === s.L, s) : cut(p, r => r !== s.L, s);
    else if (s.k === 'guard') { for (let p = 0; p < n; p++) if (!s.S.includes(p)) cut(p, r => r !== R, s); }
    else access = s;
  }
  const broken = dom.findIndex(d => d.size === 0);
  if (broken >= 0) return { ok: false, type: 'contra', p: broken };
  if (!at(dom, hyp).has(R)) return { ok: false, type: 'loc', s: why[hyp] ?? null };
  const acc = access as Stmt | null;
  if (acc && 'S' in acc && !acc.S.includes(hyp)) return { ok: false, type: 'key', s: acc };
  return { ok: true };
}

/** Tests one hypothesis: "suspect `hyp` did it, everyone else told the truth". */
export function check(n: number, nRooms: number, stmts: readonly Stmt[], R: number, hyp: number): Check {
  if (nRooms > 30 || !Number.isInteger(nRooms) || !Number.isInteger(n) || n < 0) return checkLarge(n, nRooms, stmts, R, hyp);
  const len = n;
  if (domBuf.length < len) domBuf = new Int32Array(len);
  const dom = domBuf;
  const full = nRooms > 0 ? (1 << nRooms) - 1 : 0;
  dom.fill(full, 0, len);
  const rBit = (R | 0) === R && R >= 0 && R < nRooms ? 1 << R : 0;
  let whyHyp: Stmt | null = null;
  let access: Stmt | null = null;
  const keepOnly = (p: number, L: number, s: Stmt) => {
    if ((p | 0) !== p || p < 0 || p >= len) throw new Error(`index ${p} out of range`);
    const mask = (L | 0) === L && L >= 0 && L < nRooms ? 1 << L : 0;
    const cur = dom[p]!;
    if (p === hyp && (cur & rBit) && !(mask & rBit) && !whyHyp) whyHyp = s;
    dom[p] = cur & mask;
  };
  const dropRoom = (p: number, bit: number, s: Stmt) => {
    const cur = dom[p]!;
    if (cur & bit) {
      dom[p] = cur & ~bit;
      if (p === hyp && bit === rBit && !whyHyp) whyHyp = s;
    }
  };
  for (let i = 0; i < stmts.length; i++) {
    const s = stmts[i]!;
    if (s.by === hyp) continue;
    if (s.k === 'self') keepOnly(s.by, s.L, s);
    else if (s.k === 'saw') { keepOnly(s.by, s.L, s); keepOnly(s.x, s.L, s); }
    else if (s.k === 'only') {
      const bit = (s.L | 0) === s.L && s.L >= 0 && s.L < nRooms ? 1 << s.L : 0;
      if (len <= 30) {
        let sMask = 0;
        for (let j = 0; j < s.S.length; j++) {
          const m = s.S[j]!;
          if ((m | 0) === m && m >= 0 && m < len) sMask |= 1 << m;
        }
        for (let p = 0; p < len; p++) {
          if (sMask & (1 << p)) keepOnly(p, s.L, s);
          else if (bit) dropRoom(p, bit, s);
        }
      } else {
        for (let p = 0; p < len; p++) {
          if (s.S.includes(p)) keepOnly(p, s.L, s);
          else if (bit) dropRoom(p, bit, s);
        }
      }
    } else if (s.k === 'guard') {
      if (rBit) {
        if (len <= 30) {
          let sMask = 0;
          for (let j = 0; j < s.S.length; j++) {
            const m = s.S[j]!;
            if ((m | 0) === m && m >= 0 && m < len) sMask |= 1 << m;
          }
          for (let p = 0; p < len; p++) {
            if (!(sMask & (1 << p))) dropRoom(p, rBit, s);
          }
        } else {
          for (let p = 0; p < len; p++) {
            if (!s.S.includes(p)) dropRoom(p, rBit, s);
          }
        }
      }
    } else access = s;
  }
  for (let p = 0; p < len; p++) if (dom[p] === 0) return { ok: false, type: 'contra', p };
  if ((hyp | 0) !== hyp || hyp < 0 || hyp >= len) throw new Error(`index ${hyp} out of range`);
  if (!(dom[hyp]! & rBit)) return { ok: false, type: 'loc', s: whyHyp };
  const acc = access as Stmt | null;
  if (acc && 'S' in acc && !acc.S.includes(hyp)) return { ok: false, type: 'key', s: acc };
  return { ok: true };
}

export interface CastMember { title: string; costume: string; motive: string; secret: string }

export interface Game {
  theme: ThemeKey;
  names: string[];
  seed: number;
  R: number;
  W: number;
  K: number;
  loc: number[];
  C: number;
  holders: number[];
  keeper: number;
  stmts: Stmt[];
  counts: [number, number, number];
  cast: CastMember[];
  item: Item;
  room: string;
}

type Draft = Omit<Game, 'seed' | 'cast' | 'item' | 'room'>;

function attempt(r: Rng, theme: ThemeKey, names: string[]): Draft | null {
  const n = names.length;
  const T = THEMES[theme];
  const rooms = T.rooms;
  const R = Math.floor(r() * rooms.length);
  const W = Math.floor(r() * T.items.length);
  const order = shuffle(r, names.map((_, i) => i));
  const K = at(order, 0);
  const inn = order.slice(1);
  const others = shuffle(r, rooms.map((_, i) => i).filter(i => i !== R));
  const k = Math.max(2, Math.min(4, Math.floor(inn.length / 2)));
  const used = others.slice(0, k);
  const loc: number[] = Array(n).fill(-1);
  inn.forEach((p, i) => { loc[p] = at(used, i % k); });
  loc[K] = R;
  const occ = (rm: number) => inn.filter(p => loc[p] === rm);
  const C = pick(r, used);
  const late = shuffle(r, inn).slice(0, 1 + Math.floor(r() * 3));
  const isLate = (p: number) => late.includes(p);
  const tellers = new Map<number, number>();
  for (const rm of used) {
    const cand = occ(rm).filter(p => !isLate(p));
    if (!cand.length) return null;
    tellers.set(rm, pick(r, cand));
  }
  const holders = [K, ...shuffle(r, inn).slice(0, 1 + Math.floor(r() * 2))];
  const keeper = pick(r, inn);
  const guard = pick(r, inn.filter(p => p !== keeper));
  const decoy = pick(r, inn.filter(p => p !== guard));
  const stmts: Stmt[] = [];
  for (let p = 0; p < n; p++) stmts.push({ k: 'self', by: p, L: p === K ? C : at(loc, p), round: 1 });
  const r1End = stmts.length;
  for (const p of inn) {
    const mates = occ(at(loc, p)).filter(q => q !== p && !isLate(q));
    if (mates.length) stmts.push({ k: 'saw', by: p, x: pick(r, mates), L: at(loc, p), round: 2 });
  }
  const cMates = occ(C).filter(q => !isLate(q));
  stmts.push({ k: 'saw', by: K, x: pick(r, cMates.length ? cMates : occ(C)), L: C, round: 2, lie: true });
  const r2End = stmts.length;
  for (const rm of used) stmts.push({ k: 'only', by: tellers.get(rm) as number, L: rm, S: occ(rm), round: 3 });
  stmts.push({ k: 'key', by: keeper, S: holders, round: 3 });
  if (r() < 0.6) stmts.push({ k: 'guard', by: guard, S: shuffle(r, [K, decoy]), round: 3 });
  const nRooms = rooms.length;
  if (!check(n, nRooms, stmts, R, K).ok) return null;
  for (let h = 0; h < n; h++) if (h !== K && check(n, nRooms, stmts, R, h).ok) return null;
  const maxR2 = Math.max(3, Math.ceil(n / 2));
  const sub2 = stmts.slice(0, r2End);
  let c2 = 0;
  for (let h = 0; h < n; h++) {
    if (check(n, nRooms, sub2, R, h).ok && ++c2 > maxR2) return null;
  }
  if (c2 < 2) return null;
  const sub1 = stmts.slice(0, r1End);
  for (let h = 0; h < n; h++) if (!check(n, nRooms, sub1, R, h).ok) return null;
  const counts: [number, number, number] = [n, c2, 1];
  return { theme, names, R, W, K, loc, C, holders, keeper, stmts, counts };
}

/** Builds a mystery with exactly one provable killer, or null if none was found. */
export function build(theme: ThemeKey, names: string[], seed: number): Game | null {
  const r = rng(seed);
  const T = THEMES[theme];
  for (let i = 0; i < 500; i++) {
    const d = attempt(r, theme, names);
    if (!d) continue;
    const cast = shuffle(r, T.cast).slice(0, names.length).map(([title, costume, motive, secret]) => ({ title, costume, motive, secret }));
    const g: Game = { ...d, seed, cast, item: at(T.items, d.W), room: at(T.rooms, d.R) };
    if (!solution(g).weak) return g;
  }
  return null;
}

export function say(g: Game, s: Stmt): string {
  const T = THEMES[g.theme];
  const rm = (i: number) => at(T.rooms, i);
  const N = (p: number) => at(g.names, p);
  switch (s.k) {
    case 'self': return `At ${T.time} I was in ${rm(s.L)}.`;
    case 'saw': return `I was in ${rm(s.L)} at ${T.time}. I saw ${N(s.x)} in there.`;
    case 'only': {
      const o = s.S.filter(p => p !== s.by).map(N);
      return o.length
        ? `I was in ${rm(s.L)} at ${T.time}. The only other ${o.length > 1 ? 'people' : 'person'} in there with me: ${list(o)}. Nobody else.`
        : `I was alone in ${rm(s.L)} at ${T.time}. Nobody else came in.`;
    }
    case 'guard': return `I could see the door to ${rm(g.R)} from where I stood all evening. Only ${list(s.S.map(N))} went through it.`;
    case 'key': return `${g.item.where} Only ${list(s.S.map(p => (p === s.by ? 'me' : N(p))))} had ${g.item.key}.`;
  }
}

export interface Round { t: string; lines: string[] }
export interface GuestCard extends CastMember { name: string; killer: boolean; brief: string; rounds: Round[] }

export function guestCard(g: Game, p: number): GuestCard {
  const T = THEMES[g.theme];
  const c = at(g.cast, p);
  const mine = (rd: number) => g.stmts.filter(s => s.by === p && s.round === rd).map(s => say(g, s));
  const killer = p === g.K;
  const r2 = mine(2);
  const rounds: Round[] = [
    { t: 'Round 1 · Introductions', lines: [`Introduce yourself as ${c.title}. Stay in character. Accents encouraged.`, ...mine(1).map(x => `Say: “${x}”`)] },
    { t: 'Round 2 · Evidence', lines: r2.length ? r2.map(x => `Share this: “${x}”`) : ['Listen hard. Ask who was with whom. Look suspicious anyway.'] },
    { t: 'Round 3 · Secrets come out', lines: [...mine(3).map(x => `Share this: “${x}”`), `Your motive, if anyone digs: ${c.motive}`, `Your secret. Protect it, but admit it if someone guesses: ${c.secret}`] }
  ];
  let brief: string;
  if (killer) {
    const teller = g.stmts.find(s => s.k === 'only' && s.L === g.C);
    if (teller) at(rounds, 2).lines.push(`${at(g.names, teller.by)} will say you weren't in ${at(T.rooms, g.C)}. Say they must have missed you. Look wounded.`);
    brief = `You did it. At ${T.time} you slipped into ${g.room} and used ${g.item.n}. Everyone else tells the truth. You may lie. Please lie.`;
  } else {
    brief = `You did not kill ${T.victim}. Tell the truth, find the liar, and try not to look guilty.`;
  }
  return { name: at(g.names, p), ...c, killer, brief, rounds };
}

export interface Solution {
  killer: string;
  title: string;
  how: string;
  room: string;
  motive: string;
  steps: string[];
  cleared: { name: string; why: string }[];
  weak: boolean;
}

export function solution(g: Game): Solution {
  const T = THEMES[g.theme];
  const N = (p: number) => at(g.names, p);
  const k = g.K;
  const teller = g.stmts.find(s => s.k === 'only' && s.L === g.C);
  const steps = [
    `${N(k)} said they were in ${at(T.rooms, g.C)}. But ${teller ? N(teller.by) : 'someone'} was in there and named everyone present. ${N(k)} wasn't one of them. ${N(k)} lied.`,
    `${g.item.where} Only ${list(g.holders.map(N))} had ${g.item.key}, ${N(g.keeper)} said.`
  ];
  const cleared: { name: string; why: string }[] = [];
  let weak = false;
  g.names.forEach((_, p) => {
    if (p === k) return;
    const w = g.stmts.find(s => s.by !== k && s.by !== p && ((s.k === 'saw' && s.x === p) || (s.k === 'only' && s.S.includes(p))));
    const gd = g.stmts.find(s => s.k === 'guard' && s.by !== p && !s.S.includes(p));
    let why: string | null = null;
    if (w) why = `${N(w.by)} places them in ${at(T.rooms, at(g.loc, p))}`;
    else if (!g.holders.includes(p)) why = `never had ${g.item.key}`;
    else if (gd) why = `${N(gd.by)} never saw them go into ${g.room}`;
    if (!why) weak = true;
    cleared.push({ name: N(p), why: why ?? 'their story holds up' });
  });
  const c = at(g.cast, k);
  return { killer: N(k), title: c.title, how: g.item.how, room: g.room, motive: c.motive, steps, cleared, weak };
}

export function poisoners(g: Pick<Game, 'seed' | 'names'>): number[] {
  const r = rng((g.seed ^ 0x5bd1e995) >>> 0);
  return shuffle(r, g.names.map((_, i) => i)).slice(0, g.names.length >= 9 ? 2 : 1);
}

/** A rumor naming a set of guests. True for innocents (it contains a poisoner), fake for poisoners. */
export function rumor(g: Pick<Game, 'seed'>, i: number, round: number, alive: readonly number[], bad: readonly number[]): number[] {
  const r = rng((g.seed + round * 7919 + i * 104729) >>> 0);
  const others = alive.filter(x => x !== i);
  const size = Math.max(2, Math.ceil(others.length / 2));
  if (bad.includes(i)) return shuffle(r, others.filter(x => !bad.includes(x))).slice(0, size);
  const badAlive = others.filter(x => bad.includes(x));
  if (!badAlive.length) return [];
  const anchor = pick(r, badAlive);
  return shuffle(r, [anchor, ...shuffle(r, others.filter(x => x !== anchor)).slice(0, size - 1)]);
}

export type Winner = 'town' | 'poison';

export function quickWinner(g: Pick<Game, 'seed' | 'names'>, out: readonly number[]): Winner | null {
  const bad = poisoners(g);
  const alive = g.names.map((_, i) => i).filter(i => !out.includes(i));
  const b = alive.filter(i => bad.includes(i)).length;
  if (!b) return 'town';
  if (b >= alive.length - b) return 'poison';
  return null;
}
