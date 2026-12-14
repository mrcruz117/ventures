import { THEMES, type ThemeKey } from './themes.ts';
import { build, guestCard, list, poisoners, quickWinner, rumor, solution, type Game } from './engine.ts';
import { mysteryPortrait, portrait } from './portrait.ts';
import { ART, CARDS, GLASS, HERO } from './art.ts';
import { Live, type ClassicState, type HostState, type QuickState } from './live.ts';
import { buzz, isMuted, play, toggleMute, unlock } from './sound.ts';
import { here, linkBase } from './links.ts';

type Mode = 'classic' | 'quick';
type View = 'home' | 'mode' | 'theme' | 'guests' | 'build' | 'party';
type Tab = 'guests' | 'night';

interface Host {
  view: View;
  mode: Mode;
  theme: ThemeKey | null;
  names: string[];
  seed: number;
  tab: Tab;
  hs: HostState | null;
}

const SAMPLE = ['Maya', 'Jordan', 'Priya', 'Sam', 'Theo', 'Alex', 'Rosa', 'Kenji'];
const KEY = 'gp3';
const CSTEPS = ['Doors open', 'Round 1 · The body', 'Round 2 · Evidence', 'Round 3 · Secrets', 'Accuse', 'Reveal'] as const;

const $ = <T extends Element = HTMLElement>(s: string): T | null => document.querySelector<T>(s);
const esc = (s: string | number): string => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
const hex = (s: string): string => Array.from(new TextEncoder().encode(s), b => b.toString(16).padStart(2, '0')).join('');
const unhex = (h: string): string => new TextDecoder().decode(new Uint8Array((h.match(/../g) ?? []).map(x => parseInt(x, 16))));
const nm = (g: Game, i: number): string => g.names[i] ?? '';
const title = (g: Game, i: number): string => g.cast[i]?.title ?? '';
const isTheme = (x: unknown): x is ThemeKey => x === 'owl' || x === 'pines' || x === 'star';
const qfresh = (): QuickState => ({ mode: 'quick', phase: 'lobby', round: 0, out: [], log: [] });
const cfresh = (): ClassicState => ({ mode: 'classic', round: 0 });
const quip = (a: readonly string[], n: number): string => a[n % a.length] ?? '';

const VOTED_IN = ['{n} is out. They were innocent. Awkward.', '{n} is out. Innocent. Somebody owes {n} an apology.', '{n} is out, and was innocent. The real poisoner is still smiling.', '{n} is out. Innocent! The room goes very quiet.', '{n} leaves in disgrace. Innocent disgrace, as it turns out.', '{n} is out. Innocent. {n} will be bringing this up for years.'];
const VOTED_BAD = ['{n} is out, and it WAS them. Nice work.', 'Caught! {n} had the poison all along.', '{n} is out. Poisoner. Nobody is surprised.', '{n} is out, and the little bottle in their pocket says it all.'];
const ENDINGS_TOWN = ['The punch bowl is safe. Mostly.', 'Justice is served. So is more punch, carefully.', 'Detectives, every one of you. Except whoever voted wrong.'];
const ENDINGS_POISON = ['The punch wins. It always wins.', 'Nobody suspected a thing. Rude.', 'Lesson learned: bring your own drink.'];

// ---- state ---------------------------------------------------------------

let st: Host = { view: 'home', mode: 'classic', theme: null, names: [], seed: 0, tab: 'guests', hs: null };
try {
  const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (raw && typeof raw === 'object') {
    const s = raw as Partial<Host>;
    st = {
      view: s.view ?? 'home',
      mode: s.mode === 'quick' ? 'quick' : 'classic',
      theme: isTheme(s.theme) ? s.theme : null,
      names: Array.isArray(s.names) ? s.names.filter((x): x is string => typeof x === 'string').slice(0, 12) : [],
      seed: typeof s.seed === 'number' ? s.seed : 0,
      tab: s.tab === 'night' ? 'night' : 'guests',
      hs: s.hs ?? null
    };
  }
} catch { /* fresh start */ }

let game: Game | null = null;
let sheet: number | null = null;
let sheetOpen = false;
let linkText: string | null = null;
let toast: number | null = null;
let cardRevealed = false;
const opened = new Set<number>();

interface Solo { g: Game; i: number; mode: Mode; pid: string }
let solo: Solo | null = null;
{
  const m = /^#(card|play)-(owl|pines|star)-([0-9a-z]+)-(\d+)-([0-9a-fz]+)$/.exec(location.hash);
  if (m) {
    const [, kind, theme, seed36, idx, enc] = m;
    const names = (enc ?? '').split('z').map(unhex);
    const seed = parseInt(seed36 ?? '', 36);
    const i = Number(idx);
    const g = isTheme(theme) && names.length >= 6 && names.length <= 12 ? build(theme, names, seed) : null;
    if (g && i < names.length) solo = { g, i, mode: kind === 'play' ? 'quick' : 'classic', pid: `p${seed36}` };
  }
}

let lastPhase = '';
const live = new Live(fresh => {
  if (!solo && fresh && live.state) st.hs = live.state;
  if (!solo && fresh && !live.state && st.hs) void live.write(st.hs);
  if (solo) {
    const s = live.state;
    const key = s ? (s.mode === 'classic' ? `c${s.round}` : `q${s.phase}${s.round}`) : '';
    if (lastPhase && key !== lastPhase) {
      buzz(120);
      if (s?.mode === 'classic' && s.round === 5) play('reveal');
      else if (s?.mode === 'quick' && s.phase === 'over') play(s.winner === 'town' === !poisoners(solo.g).includes(solo.i) ? 'win' : 'lose');
      else if (s?.mode === 'quick' && s.phase === 'talk' && s.log.some(l => l.how === 'night' && l.r === s.round - 1)) play('drink');
      else play('phase');
    }
    lastPhase = key;
  }
  render();
});

const save = (): void => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...st, view: st.view === 'build' ? 'party' : st.view })); } catch { /* storage unavailable */ }
};
const pid = (): string => `p${st.seed.toString(36)}`;
const code = (i: number): string => `${st.mode === 'quick' ? 'play' : 'card'}-${st.theme}-${st.seed.toString(36)}-${i}-${st.names.map(hex).join('z')}`;

async function push(hs: HostState): Promise<void> {
  st.hs = hs;
  render();
  await live.write(hs);
}

// ---- small pieces --------------------------------------------------------

const face = (g: Game, i: number, cls = 'pf', guilty = false, ghost = false): string =>
  `<span class="${cls}">${portrait(title(g, i), nm(g, i), { theme: g.theme, guilty, ghost })}</span>`;
const art = (g: Game, i: number, guilty = false): string =>
  `<span class="pcard">${portrait(title(g, i), nm(g, i), { theme: g.theme, guilty, full: true })}</span>`;
const stamped = (inner: string, label: string, ok = false): string => `<div class="sw">${inner}<span class="stamp${ok ? ' ok' : ''}">${label}</span></div>`;
const hidden = (full = false): string => `<span class="${full ? 'pcard' : 'pf'}">${mysteryPortrait(full)}</span>`;
const top = (back?: View): string =>
  `<div class="top">${back ? `<button class="back" data-go="${back}">← Back</button>` : '<span></span>'}<span class="logo">Guilty <i>Party</i></span><button class="mute" id="mute" aria-label="${isMuted() ? 'Sound off' : 'Sound on'}">${isMuted() ? 'Sound off' : 'Sound on'}</button></div>`;
const btn = (id: string, label: string): string => `<button class="btn" id="${id}" ${live.busy ? 'disabled' : ''}>${label}</button>`;

// ---- host screens --------------------------------------------------------

function home(): string {
  const demo = ['The Heiress', 'The Magician', 'The Chef', 'The Android Butler', 'The Snowboarder', 'The Heir to a Moon'];
  return `<div class="wrap hero">${top()}
  ${HERO}
  <div class="parade" aria-hidden="true">${demo.map((t, i) => `<span class="pf" style="--d:${i}">${portrait(t, `guest${i}`)}</span>`).join('')}</div>
  <h1>A murder mystery starring your friends</h1>
  <p class="lead">Type your guests' names. Everyone gets a secret role on their phone, and the whole room plays along live. Someone is lying. Possibly you.</p>
  <div class="how">
    <div><b>1</b><span>Pick a game and a setting</span></div>
    <div><b>2</b><span>Type your guests' names</span></div>
    <div><b>3</b><span>Send each guest their private link</span></div>
  </div>
  <button class="btn" data-go="mode">Start a party</button>
  <p class="fine">Every mystery is checked so exactly one guest can be the killer.</p>
  </div>`;
}

function modes(): string {
  return `<div class="wrap">${top('home')}
  <h2>What kind of night?</h2>
  <div class="themes">
    <button class="theme" data-mode="classic">${CARDS}<div><h3>Mystery dinner</h3><p>2 to 3 hours. Characters, costumes, three rounds of clues, then everyone accuses. One provable answer.</p></div></button>
    <button class="theme" data-mode="quick">${GLASS}<div><h3>Poisoned punch</h3><p>15 minutes. A secret poisoner hides among you. Share rumors, vote someone out, try not to drink the punch.</p></div></button>
  </div></div>`;
}

function themes(): string {
  return `<div class="wrap">${top('mode')}
  <h2>Pick a setting</h2>
  <div class="themes">${(Object.keys(THEMES) as ThemeKey[]).map(k => `<button class="theme" data-theme="${k}">${ART[k]}<div><h3>${esc(THEMES[k].name)}</h3><p>${esc(THEMES[k].blurb)}</p></div></button>`).join('')}</div>
  </div>`;
}

function guests(): string {
  const n = st.names.length;
  const full = n >= 12;
  return `<div class="wrap">${top('theme')}
  <h2>Who's coming?</h2>
  <p class="lead">6 to 12 guests. Everyone is a suspect${st.mode === 'quick' ? ', and someone brought poison' : ', and one of them did it'}.</p>
  <form class="add" id="addf"><input id="nm" autocomplete="off" placeholder="Guest's first name" maxlength="16" ${full ? 'disabled' : ''} aria-label="Guest name"><button type="submit" ${full ? 'disabled' : ''}>Add</button></form>
  <div class="chips">${st.names.map((x, i) => `<span class="chip">${esc(x)}<button data-del="${i}" aria-label="Remove ${esc(x)}">×</button></span>`).join('')}</div>
  <div class="count"><span>${n} of 12 guests</span>${n ? '' : '<button class="link" id="sample" type="button">Use sample guests</button>'}</div>
  <div class="meter"><i style="width:${Math.min(100, (n / 12) * 100)}%"></i></div>
  <button class="btn" id="go" ${n < 6 ? 'disabled' : ''}>${n < 6 ? `Add ${6 - n} more to start` : st.mode === 'quick' ? 'Deal the roles' : 'Build my mystery'}</button>
  </div>`;
}

function building(): string {
  const q = st.mode === 'quick';
  return `<div class="wrap">${top()}
  <h2>${q ? 'Mixing the punch' : 'Building your crime'}</h2>
  <p class="lead">${q ? 'Dealing secret roles. Nobody, not even you, knows who got the poison.' : 'Testing every guest as the killer. Only one story can survive.'}</p>
  <div class="lineup">${st.names.map((x, i) => `<div class="sus" id="s${i}">${esc(x)}</div>`).join('')}</div>
  <p class="status" id="stat">${q ? 'Shuffling…' : 'Writing alibis…'}</p>
  </div>`;
}

const pill = (n: number): string => (live.on ? `<div class="pill"><i></i>${live.here().size} of ${n} phones connected</div>` : '');

function guestList(g: Game): string {
  const h = live.here();
  return `<p class="note">Tap Send to copy a guest's private link, then paste it in a message to them.${live.on ? ' A green dot means their phone is connected.' : ''}</p>
  ${g.names.map((x, i) => `<div class="grow"><button class="guest" data-card="${i}">${st.mode === 'quick' ? hidden() : face(g, i)}<span><b>${esc(x)}${h.has(i) ? ' <i class="on" aria-label="connected"></i>' : ''}</b><span>${esc(st.mode === 'quick' ? 'Secret role' : title(g, i))}</span></span></button><button class="send" data-send="${i}">${toast === i ? 'Copied' : 'Send'}</button></div>`).join('')}
  <button class="btn" data-tab="night" style="margin-top:12px">${st.mode === 'quick' ? 'Go to the game' : 'Run the night'}</button>
  <div class="row"><button class="ghost" data-go="guests">Edit guests</button><button class="ghost" id="reroll">${st.mode === 'quick' ? 'Deal again' : 'New mystery'}</button></div>`;
}

function classicNight(g: Game): string {
  const T = THEMES[g.theme];
  const r = st.hs?.mode === 'classic' ? st.hs.round : 0;
  const n = g.names.length;
  const reads = [
    `Welcome to ${esc(T.name)}. Check your phone for who you are tonight. Keep a straight face.`,
    esc(T.open),
    `${esc(T.victim)} died in ${esc(g.room)} at ${esc(T.time)}. Cause: ${esc(g.item.how)}.`,
    'Everyone, share the Round 3 lines on your phone. Secrets come out now. No refunds.',
    'Time to accuse. Everyone picks one name on their phone. Choose wisely, or at least loudly.'
  ];
  const tips = [
    'Guests open their links. Their phones follow along as you move through the night.',
    'Read this, then everyone introduces their character and gives their alibi.',
    'Read this. Guests now see their Round 2 lines.',
    'Let the arguing run. Only one guest fits every clue.',
    'Wait for the votes, then reveal.'
  ];
  let cur: string;
  if (r < 5) {
    const nv = live.votes('accuse').size;
    const label = r === 4 ? 'Reveal the killer' : r === 0 ? 'Start Round 1' : r === 3 ? 'Start the accusations' : `Start Round ${r + 1}`;
    cur = `<div class="now"><div class="kicker">${r === 0 ? 'Before you start' : 'Now'}</div><h3>${CSTEPS[r]}</h3><p>${tips[r]}</p><div class="read"><small>Read aloud</small>${reads[r]}</div>
    ${r === 4 && live.on ? `<p class="votes">${nv} of ${n} have accused someone</p>` : ''}
    ${btn('next', label)}${r > 0 ? '<button class="link" id="prev">Go back a step</button>' : ''}</div>`;
  } else cur = revealBody(g);
  const c = g.counts;
  const rows: [string, number][] = [['Start', n], ['Round 1', c[0]], ['Round 2', c[1]], ['Round 3', c[2]]];
  const bars = `<div class="narrow"><h3>Who could still have done it</h3>
    <div class="bars">${rows.map(([l, v]) => `<div class="bar"><span>${l}</span><div><i style="width:${(v / n) * 100}%"></i></div><b>${v}</b></div>`).join('')}</div>
    <p class="note" style="margin:12px 0 0">The clues are timed so the room narrows it down together.</p></div>`;
  return `${pill(n)}<div class="steps">${CSTEPS.map((s, j) => `<span class="mini${j < r ? ' done' : j === r ? ' cur' : ''}">${s.split(' ·')[0]}</span>`).join('')}</div>${cur}${r < 5 ? bars : ''}`;
}

function revealBody(g: Game): string {
  const T = THEMES[g.theme];
  const s = solution(g);
  const votes = live.votes('accuse');
  const tally = new Map<number, number>();
  votes.forEach(t => tally.set(t, (tally.get(t) ?? 0) + 1));
  const right = [...votes].filter(([, t]) => t === g.K).map(([i]) => nm(g, i));
  const accus = votes.size
    ? `<h3>The accusations</h3><div class="bars tally">${g.names.map((x, i) => { const v = tally.get(i); return v ? `<div class="bar${i === g.K ? ' hit' : ''}"><span>${esc(x)}</span><div><i style="width:${(v / g.names.length) * 100}%"></i></div><b>${v}</b></div>` : ''; }).join('')}</div><p class="note" style="margin-top:10px">${right.length ? `Solved by ${esc(list(right))}. Insufferable now, probably.` : 'Nobody got it. The killer walks free, smugly.'}</p>`
    : '';
  return `<div class="killer reveal">${stamped(art(g, g.K, true), 'Guilty')}<div class="kicker">The killer</div><h2>${esc(s.killer)}, ${esc(s.title.replace(/^The /, 'the '))}</h2><p>In ${esc(s.room)}, at ${esc(T.time)}: ${esc(s.how)}.</p><p>From ${esc(s.killer)}'s card: “${esc(s.motive)}”</p></div>
    ${accus}
    <h3>How to solve it</h3>
    <div class="chain">${s.steps.map(x => `<div>${esc(x)}</div>`).join('')}<div>${esc(s.killer)} lied, had ${esc(g.item.key)}, and nobody puts them anywhere else. Case closed.</div></div>
    <h3>Why everyone else is clear</h3>
    <div class="clear">${s.cleared.map(x => `<div><b>${esc(x.name)}</b><span>${esc(x.why)}</span></div>`).join('')}</div>
    <div class="row"><button class="ghost" id="prev">Hide the answer</button></div>`;
}

const qstate = (): QuickState => (st.hs?.mode === 'quick' ? st.hs : qfresh());

function outLine(g: Game, hs: QuickState, k: number): string {
  const l = hs.log[k];
  if (!l) return '';
  const bad = poisoners(g).includes(l.i);
  const pool = l.how === 'night' ? THEMES[g.theme].deaths : bad ? VOTED_BAD : VOTED_IN;
  const nth = hs.log.slice(0, k).filter(x => x.how === l.how && poisoners(g).includes(x.i) === bad).length;
  return esc(quip(pool, g.seed % pool.length + nth).replaceAll('{n}', nm(g, l.i)));
}

function recap(g: Game, hs: QuickState): string {
  const bad = poisoners(g);
  const town = hs.winner === 'town';
  const two = bad.length === 2;
  return `<div class="ending${town ? ' good' : ''}"><div class="kicker">Game over</div><h2>${town ? 'The guests win' : 'The poison wins'}</h2>
  <div class="culprits">${bad.map(b => `<div class="culprit">${stamped(art(g, b, true), 'Poisoner')}<b>${esc(nm(g, b))}</b></div>`).join('')}</div>
  <p>${two ? 'The poisoners were' : 'The poisoner was'} ${esc(list(bad.map(b => nm(g, b))))}. ${esc(quip(town ? ENDINGS_TOWN : ENDINGS_POISON, g.seed))}</p></div>
  ${hs.log.length ? `<h3>How it went</h3><div class="recap">${hs.log.map((l, k) => `<div>${face(g, l.i, 'pf', false, true)}<span><small>Round ${l.r} · ${l.how === 'vote' ? 'voted out' : 'drank the punch'}</small>${outLine(g, hs, k)}</span></div>`).join('')}</div>` : ''}`;
}

function quickTable(g: Game): string {
  const T = THEMES[g.theme];
  const hs = qstate();
  const n = g.names.length;
  const bad = poisoners(g);
  const two = bad.length === 2;
  const alive = g.names.map((_, i) => i).filter(i => !hs.out.includes(i));
  const tableFaces = `<div class="table">${g.names.map((x, i) => `<div class="seat${hs.out.includes(i) ? ' gone' : ''}${hs.phase === 'over' && bad.includes(i) ? ' bad' : ''}">${face(g, i, 'pf', hs.phase === 'over' && bad.includes(i))}<span>${esc(x)}</span></div>`).join('')}</div>`;
  let cur = '';
  const last = hs.log[hs.log.length - 1];
  if (hs.phase === 'lobby') {
    cur = `<div class="now"><div class="kicker">Before you start</div><h3>Everyone opens their link</h3><p>${two ? 'Two poisoners are' : 'One poisoner is'} hiding among ${n} guests. Each round, every innocent gets a true rumor. Talk, vote someone out, then the poisoner strikes.</p><div class="read"><small>Read aloud</small>Someone ${esc(T.at)} has poisoned the punch. Check your phone, keep a straight face, and maybe stick to water.</div>${btn('qnext', 'Start Round 1')}</div>`;
  } else if (hs.phase === 'talk') {
    const news = last && last.how === 'night' && last.r === hs.round - 1 ? `<p class="out">${outLine(g, hs, hs.log.length - 1)}</p>` : hs.round > 1 ? '<p class="out">Nobody drank the punch. Suspicious.</p>' : '';
    cur = `<div class="now"><div class="kicker">Round ${hs.round} · Talk</div>${news}<h3>Share your rumors</h3><p>Every innocent's phone shows a true rumor. Poisoners get a fake one. Two or three minutes, then vote.</p>${btn('qnext', 'Open the vote')}</div>`;
  } else if (hs.phase === 'vote') {
    const v = live.votes(`${hs.round}-vote`);
    const nv = alive.filter(i => v.has(i)).length;
    cur = `<div class="now"><div class="kicker">Round ${hs.round} · Vote</div><h3>Who gets thrown out?</h3><p>Everyone still in votes on their phone. Most votes leaves. A tie means nobody does.</p>${live.on ? `<p class="votes">${nv} of ${alive.length} voted</p>` : ''}${btn('qnext', 'Count the votes')}</div>`;
  } else if (hs.phase === 'night') {
    const k = live.votes(`${hs.round}-night`);
    const chosen = bad.some(b => { const t = k.get(b); return t !== undefined && alive.includes(t) && !bad.includes(t); });
    const news = last && last.r === hs.round && last.how === 'vote' ? `<p class="out">${outLine(g, hs, hs.log.length - 1)}</p>` : '<p class="out">A tie. Nobody leaves. Everyone glares.</p>';
    cur = `<div class="now"><div class="kicker">Round ${hs.round} · Night</div>${news}<h3>Everyone close your eyes</h3><p>The poisoner picks who drinks next, on their phone.</p>${live.on ? `<p class="votes">${chosen ? 'The poisoner has chosen.' : 'Waiting for the poisoner…'}</p>` : ''}${btn('qnext', chosen || !live.on ? 'Open your eyes' : 'Skip, nobody drinks')}</div>`;
  } else {
    cur = `${recap(g, hs)}<button class="btn" id="again">Play again with new roles</button>`;
  }
  return `${pill(n)}${cur}${hs.phase === 'lobby' || hs.phase === 'over' ? '' : tableFaces}`;
}

function advanceQuick(g: Game): void {
  const hs: QuickState = structuredClone(qstate());
  const bad = poisoners(g);
  const alive = (): number[] => g.names.map((_, i) => i).filter(i => !hs.out.includes(i));
  const end = (): boolean => {
    const w = quickWinner(g, hs.out);
    if (!w) return false;
    hs.phase = 'over';
    hs.winner = w;
    return true;
  };
  if (hs.phase === 'lobby') { hs.phase = 'talk'; hs.round = 1; play('phase'); }
  else if (hs.phase === 'talk') { hs.phase = 'vote'; play('phase'); }
  else if (hs.phase === 'vote') {
    const v = live.votes(`${hs.round}-vote`);
    const a = alive();
    const t = new Map<number, number>();
    for (const i of a) { const x = v.get(i); if (x !== undefined && x !== i && a.includes(x)) t.set(x, (t.get(x) ?? 0) + 1); }
    const most = Math.max(0, ...t.values());
    const lead = [...t].filter(([, c]) => c === most).map(([x]) => x);
    const only = lead[0];
    if (most > 0 && lead.length === 1 && only !== undefined) { hs.out.push(only); hs.log.push({ i: only, r: hs.round, how: 'vote' }); }
    const over = end();
    if (!over) hs.phase = 'night';
    play(over ? 'win' : 'phase');
  } else if (hs.phase === 'night') {
    const k = live.votes(`${hs.round}-night`);
    const a = alive();
    const picks = bad.map(b => k.get(b)).filter((t): t is number => t !== undefined && a.includes(t) && !bad.includes(t));
    const x = picks[picks.length - 1];
    if (x !== undefined) { hs.out.push(x); hs.log.push({ i: x, r: hs.round, how: 'night' }); play('drink'); }
    if (!end()) { hs.phase = 'talk'; hs.round++; }
  }
  void push(hs);
}

function party(): string {
  const g = game;
  if (!g || !st.theme) return home();
  const T = THEMES[st.theme];
  const q = st.mode === 'quick';
  const tabs: [Tab, string][] = [['guests', 'Guests'], ['night', q ? 'Play' : 'The night']];
  const body = st.tab === 'guests' ? guestList(g) : q ? quickTable(g) : classicNight(g);
  return `<div class="band"><div class="in">${top('guests')}<div class="kicker">${g.names.length} guests · ${q ? 'Poisoned punch' : `${esc(T.dress.split(':')[0] ?? '')} dress`}</div><h2>${esc(T.name)}</h2>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${st.tab === k}" data-tab="${k}">${l}</button>`).join('')}</div></div></div>
  <div class="wrap">${body}</div>`;
}

// ---- guest card (host preview and the guest's own link) -----------------

function gate(g: Game, i: number, quick: boolean): string {
  return `<div class="gate"><div class="envelope">${quick ? hidden(true) : art(g, i)}<span class="seal">GP</span></div><h2>For ${esc(nm(g, i))} only</h2><p>Your secret role for ${esc(THEMES[g.theme].name)}. Make sure nobody is reading over your shoulder.</p><button class="btn" id="open">I'm ${esc(nm(g, i))}, open it</button></div>`;
}

function voteBox(g: Game, key: string, options: number[], head: string, hint: string): string {
  const mine = live.me.v?.k === key ? live.me.v.t : null;
  return `<div class="vote"><h3>${head}</h3><p>${hint}</p><div class="opts">${options.map(j => `<button class="opt${mine === j ? ' sel' : ''}" data-vote="${key}|${j}">${face(g, j)}<span>${esc(nm(g, j))}</span>${mine === j ? '<em>Your pick</em>' : ''}</button>`).join('')}</div></div>`;
}

function cardHead(g: Game, i: number, role: string, guilty: boolean, stamp: string): string {
  return `<div class="card-top${cardRevealed ? ' deal' : ''}">${stamped(art(g, i, guilty), stamp, !guilty)}<h2>${esc(nm(g, i))}</h2><div class="role">${esc(role)}</div></div>`;
}

function cardSheet(g: Game, i: number, inLink: boolean): string {
  const c = guestCard(g, i);
  const T = THEMES[g.theme];
  const ls = inLink && live.state?.mode === 'classic' ? live.state : null;
  const r = ls ? ls.round : null;
  let lead = '';
  if (ls && r !== null) {
    if (r === 0) lead = `<div class="live"><i></i>You're in. The host will start soon.</div>`;
    else if (r <= 3) lead = `<div class="live"><i></i>Now: ${CSTEPS[r]}</div>`;
    else if (r === 4) lead = voteBox(g, 'accuse', g.names.map((_, j) => j).filter(j => j !== i), 'Who did it?', 'Pick one name. You can change it until the host reveals.');
    else {
      const mine = live.me.v?.k === 'accuse' ? live.me.v.t : null;
      lead = `<div class="killer reveal">${stamped(art(g, g.K, true), 'Guilty')}<div class="kicker">The killer was</div><h2>${esc(nm(g, g.K))}</h2><p>${i === g.K ? 'Did they catch you? Look around the room.' : mine === g.K ? 'You solved it. Act humble. Or don\'t.' : 'Not who you picked. The host has the full solution.'}</p></div>`;
    }
  }
  const rounds = c.rounds.map((rd, j) => {
    if (r !== null && r < j + 1) return `<div class="locked"><b>${esc(rd.t)}</b><span>Opens when the host starts it</span></div>`;
    const op = opened.has(j) || (r !== null ? j + 1 === r : j === 0);
    return `<details data-k="${j}" ${op ? 'open' : ''}><summary>${esc(rd.t)}</summary><ul>${rd.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  }).join('');
  return `${lead}${cardHead(g, i, c.title, c.killer, c.killer ? 'Guilty' : 'Innocent')}
  <div class="brief ${c.killer ? 'k' : ''}">${esc(c.brief)}</div>
  <div class="meta"><span><b>Party:</b> ${esc(T.name)}</span><span><b>Wear:</b> ${esc(c.costume)}</span></div>${rounds}`;
}

function quickSheet(g: Game, i: number, inLink: boolean): string {
  const bad = poisoners(g);
  const isBad = bad.includes(i);
  const hs = inLink ? (live.state?.mode === 'quick' ? live.state : null) : qstate();
  const partner = bad.find(b => b !== i);
  const role = isBad
    ? `<div class="brief k">You poisoned the punch. ${bad.length === 2 && partner !== undefined ? `Your partner in crime is ${esc(nm(g, partner))}. ` : ''}Blend in, look thirsty, and get the others voted out.</div>`
    : `<div class="brief">You're innocent. Find the ${bad.length === 2 ? 'two poisoners' : 'poisoner'} before the punch finds you.</div>`;
  const head = cardHead(g, i, isBad ? 'Poisoner' : 'Innocent guest', isBad, isBad ? 'Poisoner' : 'Innocent') + role;
  const many = bad.length === 2 ? 'At least one poisoner is' : 'The poisoner is';
  const rumorBox = (r: number, alive: number[], label: string): string => {
    const rm = rumor(g, i, r, alive, bad);
    return `<div class="rumor"><small>${label}</small>${many} one of:<div class="rfaces">${rm.map(j => `<span>${face(g, j)}<b>${esc(nm(g, j))}</b></span>`).join('')}</div></div>`;
  };
  if (!hs) return `${head}${rumorBox(1, g.names.map((_, j) => j), isBad ? 'Your fake rumor for round 1' : 'Your rumor for round 1. It is true.')}<p class="note dark">When the host starts the game, this page moves along with it.</p>`;
  const alive = g.names.map((_, j) => j).filter(j => !hs.out.includes(j));
  let main = '';
  if (hs.phase === 'over') {
    const won = (hs.winner === 'town') !== isBad;
    main = `<div class="live${won ? '' : ' dead'}">${won ? 'You win!' : 'You lose.'}</div>${recap(g, hs)}`;
  } else if (hs.out.includes(i)) {
    const how = hs.log.find(l => l.i === i);
    main = `<div class="live dead">${how?.how === 'night' ? 'You drank the punch. You are now a ghost. Ghosts don\'t talk.' : 'You were voted out. Sit back and enjoy the chaos.'}</div>`;
  } else if (hs.phase === 'lobby') main = `<div class="live"><i></i>You're in. The host will start soon.</div>`;
  else if (hs.phase === 'talk') main = `<div class="live"><i></i>Round ${hs.round} · Talk</div>${rumorBox(hs.round, alive, isBad ? 'A fake rumor you can use' : 'Your rumor. It is true.')}`;
  else if (hs.phase === 'vote') main = `<div class="live"><i></i>Round ${hs.round} · Vote</div>${voteBox(g, `${hs.round}-vote`, alive.filter(j => j !== i), 'Vote someone out', 'Most votes leaves the party. You can change your vote until the host counts.')}`;
  else main = `<div class="live"><i></i>Round ${hs.round} · Night</div>${isBad
    ? voteBox(g, `${hs.round}-night`, alive.filter(j => !bad.includes(j)), 'Who drinks the punch?', 'Pick quietly, then keep your eyes down.')
    : '<div class="rumor"><small>Eyes closed</small>The poisoner is choosing. Keep your head down and your glass empty.</div>'}`;
  return `${main}${head}`;
}

const sheetWrap = (inner: string, back: boolean): string =>
  `<div class="sheet"><div class="wrap"><div class="top">${back ? '<button class="back" id="close">← Back</button>' : '<span></span>'}<span class="logo">Guilty <i>Party</i></span><button class="mute" id="mute">${isMuted() ? 'Sound off' : 'Sound on'}</button></div>${inner}</div></div>`;

// ---- render --------------------------------------------------------------

let lastHtml = '';
function paint(app: HTMLElement, html: string): boolean {
  if (html === lastHtml) return false;
  lastHtml = html;
  app.innerHTML = html;
  return true;
}

function render(): void {
  const app = $('#app');
  if (!app) return;
  if (solo) {
    const s = solo;
    const sc = $('.sheet')?.scrollTop ?? 0;
    if (paint(app, sheetWrap(sheetOpen ? (s.mode === 'quick' ? quickSheet(s.g, s.i, true) : cardSheet(s.g, s.i, true)) : gate(s.g, s.i, s.mode === 'quick'), false))) {
      const sh = $('.sheet');
      if (sh) sh.scrollTop = sc;
    }
    cardRevealed = false;
    document.title = 'Your Guilty Party card';
    return;
  }
  if (st.view === 'party' && !game && st.theme) game = build(st.theme, st.names, st.seed);
  const views: Record<View, () => string> = { home, mode: modes, theme: themes, guests, build: building, party };
  let html = views[st.view]();
  if (sheet !== null && game) html += sheetWrap(sheetOpen ? (st.mode === 'quick' ? quickSheet(game, sheet, false) : cardSheet(game, sheet, false)) : gate(game, sheet, st.mode === 'quick'), true);
  if (linkText) html += `<div class="sheet"><div class="wrap"><div class="top"><button class="back" id="linkx">← Back</button><span></span></div><h2>Copy this invite</h2><p style="margin:12px 0">Select it all, copy, and paste it in a message to your guest.</p><textarea id="lk" readonly rows="7">${esc(linkText)}</textarea></div></div>`;
  const y = window.scrollY;
  if (paint(app, html)) window.scrollTo(0, y);
  cardRevealed = false;
  save();
}

function go(view: View): void {
  st.view = view;
  sheet = null;
  render();
  window.scrollTo(0, 0);
  if (view === 'party' && st.seed) void live.connect(pid());
}

function startBuild(): void {
  if (!st.theme) return;
  st.seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  st.tab = 'guests';
  st.hs = st.mode === 'quick' ? qfresh() : cfresh();
  game = build(st.theme, st.names, st.seed);
  live.reset();
  go('build');
  const g = game;
  if (!g) return;
  const fast = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = fast ? 0 : 240;
  let t = 0;
  if (st.mode === 'classic') {
    const msgs = ['Writing alibis…', 'Hiding the clues…', 'Checking every story…'];
    const order = g.names.map((_, i) => i).filter(i => i !== g.K).sort(() => Math.random() - 0.5);
    order.forEach((p, j) => setTimeout(() => {
      $(`#s${p}`)?.classList.add('out');
      const s = $('#stat');
      if (s) s.textContent = msgs[Math.min(2, Math.floor(j / Math.max(1, order.length / 3)))] ?? '';
      play('tap');
    }, (t += step) + 500));
  } else {
    g.names.forEach((_, p) => setTimeout(() => { const el = $(`#s${p}`); if (el) { el.classList.add('last'); el.textContent = '?'; } }, (t += step / 2) + 500));
  }
  setTimeout(() => {
    const s = $('#stat');
    if (s) s.textContent = st.mode === 'quick' ? 'Roles dealt. Send the links.' : 'One killer. Only the reveal knows who.';
    if (st.mode === 'classic') document.querySelectorAll('.sus:not(.out)').forEach(el => { el.classList.add('last'); el.textContent = '?'; });
    play('reveal');
  }, t + step * 3 + 600);
  setTimeout(() => { if (st.view === 'build') go('party'); }, t + step * 3 + (fast ? 1200 : 2600));
}

function addName(raw: string): void {
  const v = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  if (!v || st.names.length >= 12 || st.names.some(x => x.toLowerCase() === v.toLowerCase())) return;
  st.names.push(v);
  game = null;
  render();
  $<HTMLInputElement>('#nm')?.focus();
}

function invite(i: number): void {
  const g = game;
  if (!g || !st.theme) return;
  const T = THEMES[st.theme];
  const msg = st.mode === 'quick'
    ? `${nm(g, i)}, we're playing Poisoned Punch ${T.at}. Your secret role (don't show anyone): ${linkBase(here())}#${code(i)}`
    : `${nm(g, i)}, you're invited to ${T.name}, a murder mystery party. You're ${title(g, i)}. Your secret card (don't show anyone): ${linkBase(here())}#${code(i)}`;
  const done = (): void => { toast = i; render(); setTimeout(() => { if (toast === i) { toast = null; render(); } }, 2500); };
  const fail = (): void => { linkText = msg; render(); };
  try { navigator.clipboard.writeText(msg).then(done, fail); } catch { fail(); }
}

// ---- events --------------------------------------------------------------

document.addEventListener('toggle', e => {
  const d = e.target;
  if (d instanceof HTMLDetailsElement && d.dataset.k) {
    if (d.open) opened.add(Number(d.dataset.k)); else opened.delete(Number(d.dataset.k));
  }
}, true);

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target.closest('button') : null;
  if (!t) return;
  unlock();
  const d = t.dataset;
  if (t.id === 'mute') { toggleMute(); render(); return; }
  if (d.vote) {
    const [k, j] = d.vote.split('|');
    if (k !== undefined && j !== undefined) live.setMe({ v: { k, t: Number(j) } });
    play('tap');
    render();
    return;
  }
  if (t.id === 'open') {
    sheetOpen = true;
    cardRevealed = true;
    play('open');
    buzz(60);
    render();
    const s = $('.sheet');
    if (s) s.scrollTop = 0;
    return;
  }
  if (solo) return;
  if (d.go) { go(d.go as View); return; }
  if (d.mode) { st.mode = d.mode === 'quick' ? 'quick' : 'classic'; game = null; go('theme'); return; }
  if (d.theme && isTheme(d.theme)) { st.theme = d.theme; game = null; go('guests'); return; }
  if (d.del) { st.names.splice(Number(d.del), 1); game = null; render(); return; }
  if (d.tab) { st.tab = d.tab === 'night' ? 'night' : 'guests'; render(); window.scrollTo(0, 0); return; }
  if (d.card) { sheet = Number(d.card); sheetOpen = false; render(); return; }
  if (d.send) { invite(Number(d.send)); return; }
  if (t.id === 'linkx') { linkText = null; render(); return; }
  if (t.id === 'sample') { st.names = SAMPLE.slice(); game = null; render(); return; }
  if (t.id === 'go' || t.id === 'reroll' || t.id === 'again') { startBuild(); return; }
  if (t.id === 'next') {
    const r = Math.min(5, (st.hs?.mode === 'classic' ? st.hs.round : 0) + 1);
    play(r === 5 ? 'reveal' : 'phase');
    window.scrollTo(0, 0);
    void push({ mode: 'classic', round: r });
    return;
  }
  if (t.id === 'prev') { void push({ mode: 'classic', round: Math.max(0, (st.hs?.mode === 'classic' ? st.hs.round : 0) - 1) }); return; }
  if (t.id === 'qnext' && game) { window.scrollTo(0, 0); advanceQuick(game); return; }
  if (t.id === 'close') { sheet = null; sheetOpen = false; render(); }
});

document.addEventListener('submit', e => {
  if (e.target instanceof HTMLFormElement && e.target.id === 'addf') {
    e.preventDefault();
    addName($<HTMLInputElement>('#nm')?.value ?? '');
  }
});

export function start(): void {
  if (solo) {
    live.setMe({ i: solo.i });
    void live.connect(solo.pid);
  } else {
    if (st.view === 'build') st.view = 'party';
    if ((st.view === 'party' || st.view === 'guests') && !st.theme) st.view = 'home';
    if (st.view === 'party' && st.names.length < 6) st.view = 'guests';
    if (st.view === 'party' && st.seed) void live.connect(pid());
  }
  render();
}
